import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import {
  DEFAULT_AGENCIES,
  CANONICAL_SYNERGY_DOMAINS,
  flattenCanonicalTopics,
  buildProvinceHighlightForTopic,
  buildEnrichedTopicApiPayload
} from './synergyOpenApiCatalog.mjs';
import {
  buildInternalDatasetsCatalog,
  resolveInternalDatasetPayload
} from './mdcInternalDatasetsApi.mjs';
import {
  PLATFORM_LOGS_DDL_PG,
  PLATFORM_LOGS_DDL_SQLITE,
  createPlatformLogEngine,
  generateTraceId,
  getClientIp
} from './platformLogEngine.mjs';
import {
  AI_GOVERNANCE_DDL_PG,
  AI_GOVERNANCE_DDL_SQLITE,
  createAiGatewayEngine
} from './aiGatewayEngine.mjs';
import { createAgenticOrchestrator } from './agenticOrchestrator.mjs';
import { createUnstructuredTransformEngine } from './unstructuredTransformEngine.mjs';

let pgPool = null;
let pgMdcPool = null;
let pgMdcStatus = 'disabled';

function getAdminPgConfig() {
  let adminConfig = {
    host: process.env.PGHOST || 'localhost',
    port: Number(process.env.PGPORT || 5432),
    user: process.env.PGUSER || 'postgres',
    password: process.env.PGPASSWORD || '',
  };
  if (process.env.DATABASE_URL) {
    try {
      const u = new URL(process.env.DATABASE_URL);
      adminConfig = {
        host: u.hostname,
        port: Number(u.port || 5432),
        user: decodeURIComponent(u.username || 'postgres'),
        password: decodeURIComponent(u.password || ''),
      };
    } catch (e) {
      console.warn('[PostgreSQL] Could not parse DATABASE_URL:', e.message);
    }
  }
  return adminConfig;
}

function getMdcPoolConfig() {
  const adminConfig = getAdminPgConfig();
  if (process.env.DATABASE_URL) {
    try {
      const u = new URL(process.env.DATABASE_URL);
      u.pathname = '/DB-MDC';
      return {
        connectionString: u.toString(),
        connectionTimeoutMillis: 5000,
        idleTimeoutMillis: 30000,
        max: 20,
      };
    } catch {}
  }
  return {
    ...adminConfig,
    database: 'DB-MDC',
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30000,
    max: 20,
  };
}

async function ensurePostgresDatabase(pgModule, targetDbName) {
  const { Client } = pgModule.default || pgModule;
  const adminConfig = getAdminPgConfig();
  const candidateDbs = ['postgres', 'mdc_synergy', 'template1'];
  let client = null;

  for (const candidate of candidateDbs) {
    try {
      client = new Client({
        ...adminConfig,
        database: candidate,
        connectionTimeoutMillis: 5000,
      });
      await client.connect();
      console.log(`[PostgreSQL] Connected to maintenance database "${candidate}"`);
      break;
    } catch (err) {
      if (client) {
        try { await client.end(); } catch {}
        client = null;
      }
    }
  }

  if (!client) {
    console.warn(`[PostgreSQL] Could not connect to any maintenance DB (${candidateDbs.join(', ')}) to verify/create "${targetDbName}"`);
    return false;
  }

  try {
    const res = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [targetDbName]);
    if (res.rows.length === 0) {
      console.log(`[PostgreSQL] Database "${targetDbName}" does not exist. Creating database "${targetDbName}"...`);
      const safeDbName = targetDbName.replace(/"/g, '""');
      await client.query(`CREATE DATABASE "${safeDbName}"`);
      console.log(`[PostgreSQL] Successfully created database "${targetDbName}"!`);
    } else {
      console.log(`[PostgreSQL] Database "${targetDbName}" already exists.`);
    }
    return true;
  } catch (err) {
    console.warn(`[PostgreSQL] Error in ensurePostgresDatabase for "${targetDbName}":`, err.message);
    return false;
  } finally {
    try {
      await client.end();
    } catch {}
  }
}

const PILOT_DEFAULT_PROVINCES = ['พระนครศรีอยุธยา', 'อุดรธานี', 'ลำปาง', 'สุราษฎร์ธานี'];

const DEFAULT_COFFEE_GROUPS = [
  { key: 'mocha', name: 'กลุ่มมอคค่า', bg_image: '/theme/coffee_mocha_bg.jpg', theme_color: '#78350f', accent_bg: '#fef3c7', is_custom: 0, order_index: 1 },
  { key: 'cappuccino', name: 'กลุ่มคาปูชิโน', bg_image: '/theme/coffee_cappuccino_bg.jpg', theme_color: '#92400e', accent_bg: '#ffedd5', is_custom: 0, order_index: 2 },
  { key: 'americano', name: 'กลุ่มอเมริกาโน', bg_image: '/theme/coffee_americano_bg.jpg', theme_color: '#1c1917', accent_bg: '#f5f5f4', is_custom: 0, order_index: 3 },
  { key: 'espresso', name: 'กลุ่มเอสเพรสโซ', bg_image: '/theme/coffee_preset_05_espresso.jpg', theme_color: '#451a03', accent_bg: '#fef2f2', is_custom: 0, order_index: 4 },
  { key: 'latte', name: 'กลุ่มลาเต้', bg_image: '/theme/coffee_preset_06_latte.jpg', theme_color: '#b45309', accent_bg: '#fffbeb', is_custom: 0, order_index: 5 }
];

function normalizeActivityProvince(raw) {
  const p = String(raw || '').trim();
  if (!p) return '';
  if (p === 'อยุธยา' || p === 'พระนครศรีอยุธยา') return 'พระนครศรีอยุธยา';
  return p;
}

function getProvinceMatchList(raw) {
  const p = String(raw || '').trim();
  if (!p) return [];
  if (p === 'อยุธยา' || p === 'พระนครศรีอยุธยา') return ['อยุธยา', 'พระนครศรีอยุธยา'];
  return [p];
}

async function ensureCoffeeGroupsForProvincePg(pool, rawProvince) {
  const normProv = normalizeActivityProvince(rawProvince) || 'พระนครศรีอยุธยา';
  const countRes = await pool.query('SELECT COUNT(*) as cnt FROM pilot_coffee_groups WHERE province = $1', [normProv]);
  if (Number(countRes.rows[0]?.cnt || 0) === 0) {
    const now = new Date().toISOString();
    for (const g of DEFAULT_COFFEE_GROUPS) {
      await pool.query(
        `INSERT INTO pilot_coffee_groups (province, key, name, bg_image, theme_color, accent_bg, is_custom, order_index, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (province, key) DO NOTHING`,
        [normProv, g.key, g.name, g.bg_image, g.theme_color, g.accent_bg, g.is_custom, g.order_index, now, now]
      );
    }
  }
  return normProv;
}

async function initMdcTables(pool) {
  console.log('[PostgreSQL] Initializing activity tables in "DB-MDC"...');
  await pool.query(`
    CREATE TABLE IF NOT EXISTS pilot_agency_registrations (
      id TEXT PRIMARY KEY,
      province TEXT NOT NULL,
      region TEXT NOT NULL,
      agency_name TEXT NOT NULL,
      agency_type TEXT NOT NULL,
      first_name TEXT,
      last_name TEXT,
      position TEXT,
      participant_level TEXT,
      coordinator_name TEXT,
      participant_role TEXT,
      district TEXT,
      subdistrict TEXT,
      phone TEXT,
      email TEXT,
      contact_info TEXT,
      coffee_group TEXT,
      trial_project_name TEXT,
      trial_project_summary TEXT,
      activity_date TEXT NOT NULL,
      synergy_topic TEXT,
      uploaded_files_json TEXT,
      extracted_data_preview TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pilot_lessons_and_policies (
      id TEXT PRIMARY KEY,
      province TEXT NOT NULL,
      region TEXT NOT NULL,
      activity_date TEXT NOT NULL,
      selected_project_ids_json TEXT,
      selected_project_names_json TEXT,
      summary_file_name TEXT,
      raw_activity_summary TEXT,
      lesson_learned_text TEXT NOT NULL,
      lesson_structured_json TEXT,
      policy_prompt TEXT,
      generated_policy_text TEXT,
      policy_structured_json TEXT,
      saved_file_path TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pilot_hackathon_criteria (
      id TEXT PRIMARY KEY,
      province TEXT NOT NULL DEFAULT 'ส่วนกลาง',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      source_files_json TEXT,
      ai_agent_skill_text TEXT,
      rubric_json TEXT,
      prompt_skill TEXT,
      prompt_rubric TEXT,
      is_active INTEGER DEFAULT 1
    );
    CREATE INDEX IF NOT EXISTS idx_hackathon_criteria_prov ON pilot_hackathon_criteria (province);
    CREATE INDEX IF NOT EXISTS idx_hackathon_criteria_active ON pilot_hackathon_criteria (is_active);

    CREATE TABLE IF NOT EXISTS pilot_criteria_selected_virtues (
      province TEXT PRIMARY KEY,
      selected_virtues_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pilot_hackathon_projects (
      id TEXT PRIMARY KEY,
      province TEXT NOT NULL,
      group_key TEXT NOT NULL,
      group_name TEXT NOT NULL,
      project_name TEXT NOT NULL,
      target_moral_virtue TEXT,
      target_audience TEXT,
      target_area TEXT,
      proposal_details TEXT,
      activity_plan TEXT,
      behavioral_kpi TEXT,
      proposer_name TEXT,
      proposer_agency TEXT,
      proposer_position TEXT,
      proposer_level TEXT,
      challenge_topic TEXT,
      evaluated_criteria_virtues_json TEXT,
      ai_score REAL NOT NULL,
      ai_score_breakdown_json TEXT,
      ai_recommendations TEXT,
      community_votes INTEGER DEFAULT 0,
      is_precheck INTEGER DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_hackathon_proj_prov ON pilot_hackathon_projects (province);
    CREATE INDEX IF NOT EXISTS idx_hackathon_proj_score ON pilot_hackathon_projects (ai_score);

    CREATE TABLE IF NOT EXISTS pilot_ai_config (
      id TEXT PRIMARY KEY,
      api_key TEXT NOT NULL,
      model TEXT NOT NULL,
      system_prompt TEXT,
      generator_prompt TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pilot_coffee_groups (
      province TEXT NOT NULL DEFAULT 'พระนครศรีอยุธยา',
      key TEXT NOT NULL,
      name TEXT NOT NULL,
      bg_image TEXT,
      theme_color TEXT,
      accent_bg TEXT,
      is_custom INTEGER DEFAULT 0,
      order_index INTEGER DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (province, key)
    );

    CREATE TABLE IF NOT EXISTS central_dataset_pool (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT DEFAULT 'external_agency',
      domain_id TEXT DEFAULT 'moral-index',
      source_type TEXT DEFAULT 'CSV/Excel',
      source_agency TEXT DEFAULT 'หน่วยงานภายนอก',
      source_website TEXT DEFAULT '',
      row_count INTEGER DEFAULT 0,
      column_count INTEGER DEFAULT 0,
      columns_json TEXT,
      raw_data_json TEXT,
      cleansed_data_json TEXT,
      synergy_domains_json TEXT DEFAULT NULL,
      quality_profile_json TEXT DEFAULT NULL,
      is_cleansed INTEGER DEFAULT 0,
      is_ready_for_synergy INTEGER DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS api_sync_schedules (
      id TEXT PRIMARY KEY,
      dataset_id TEXT NOT NULL,
      dataset_name TEXT NOT NULL,
      endpoint_url TEXT NOT NULL,
      http_method TEXT DEFAULT 'GET',
      headers_json TEXT,
      schedule_type TEXT DEFAULT 'daily',
      schedule_time TEXT DEFAULT '02:00',
      schedule_days_json TEXT DEFAULT '["monday","thursday"]',
      custom_dates_json TEXT DEFAULT '[]',
      is_active INTEGER DEFAULT 1,
      last_run_at TEXT,
      last_status TEXT DEFAULT 'pending',
      last_message TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS dataset_transformation_logs (
      id TEXT PRIMARY KEY,
      dataset_id TEXT NOT NULL,
      dataset_name TEXT,
      timestamp TEXT NOT NULL,
      triggered_by TEXT DEFAULT 'manual_action',
      province_normalization_count INTEGER DEFAULT 0,
      year_alignment_info TEXT,
      sanitized_values_count INTEGER DEFAULT 0,
      deduplicated_rows_count INTEGER DEFAULT 0,
      log_summary_json TEXT,
      status TEXT DEFAULT 'completed'
    );

    CREATE TABLE IF NOT EXISTS synergy_initiatives_registry (
      id TEXT PRIMARY KEY,
      domain_id TEXT NOT NULL,
      dimension_id TEXT NOT NULL,
      title TEXT NOT NULL,
      internal_table_id TEXT,
      external_table_id TEXT,
      compatibility_score REAL DEFAULT 0,
      compatibility_dimensions_json TEXT,
      is_published_to_main INTEGER DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_notification_settings (
      id TEXT PRIMARY KEY,
      line_notify_token TEXT,
      email_recipients TEXT,
      notify_on_api_success INTEGER DEFAULT 1,
      notify_on_api_error INTEGER DEFAULT 1,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mdc_core_topics (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      icon_name TEXT DEFAULT 'FolderKanban',
      color TEXT DEFAULT '#0284c7',
      order_index INTEGER DEFAULT 100,
      is_system INTEGER DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS external_partner_agencies (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      short_name TEXT DEFAULT '',
      website TEXT DEFAULT '',
      description TEXT DEFAULT '',
      is_system INTEGER DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS generated_topic_dashboards (
      topic_id TEXT PRIMARY KEY,
      topic_title TEXT NOT NULL,
      topic_color TEXT DEFAULT '#0284c7',
      topic_icon TEXT DEFAULT 'FolderKanban',
      is_system_topic INTEGER DEFAULT 0,
      prompt TEXT NOT NULL,
      model_used TEXT DEFAULT '',
      ai_engine_mode TEXT DEFAULT 'openrouter',
      dashboard_spec_json TEXT NOT NULL,
      source_summary_json TEXT DEFAULT '{}',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS generated_synergy_dashboards (
      initiative_id TEXT PRIMARY KEY,
      domain_id TEXT NOT NULL,
      domain_title TEXT NOT NULL,
      dimension_id TEXT NOT NULL DEFAULT 'overview',
      dimension_title TEXT DEFAULT 'ภาพรวม',
      topic_title TEXT NOT NULL,
      accent_color TEXT DEFAULT '#0284c7',
      prompt TEXT NOT NULL,
      model_used TEXT DEFAULT '',
      ai_engine_mode TEXT DEFAULT 'openrouter',
      internal_table_ids_json TEXT DEFAULT '[]',
      external_table_ids_json TEXT DEFAULT '[]',
      compatibility_score REAL DEFAULT 0,
      dashboard_spec_json TEXT NOT NULL,
      source_summary_json TEXT DEFAULT '{}',
      status TEXT DEFAULT 'draft',
      is_published INTEGER DEFAULT 0,
      published_at TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_gen_synergy_domain ON generated_synergy_dashboards (domain_id, is_published);

    CREATE TABLE IF NOT EXISTS saved_reports (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      subtitle TEXT DEFAULT '',
      source_page_id TEXT DEFAULT '',
      source_domain_title TEXT DEFAULT '',
      source_topic_title TEXT DEFAULT '',
      user_tier TEXT DEFAULT 'A1',
      aspect_ratio TEXT DEFAULT 'a4-portrait',
      template_id TEXT DEFAULT 'official-policy-brief',
      document_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_saved_reports_updated ON saved_reports (updated_at DESC);

    CREATE TABLE IF NOT EXISTS agency_api_keys (
      agency_code TEXT PRIMARY KEY,
      agency_name TEXT NOT NULL,
      short_menu_label TEXT NOT NULL DEFAULT '',
      ministry TEXT DEFAULT '',
      province TEXT NOT NULL DEFAULT 'เชียงราย',
      api_key TEXT NOT NULL UNIQUE,
      is_active INTEGER NOT NULL DEFAULT 1,
      request_count INTEGER NOT NULL DEFAULT 0,
      last_used_at TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_agency_api_keys_token ON agency_api_keys (api_key);

    CREATE TABLE IF NOT EXISTS synergy_dimensions (
      id TEXT PRIMARY KEY,
      domain_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      icon_name TEXT DEFAULT 'Sparkles',
      color TEXT DEFAULT '#0284c7',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_synergy_dimensions_domain ON synergy_dimensions (domain_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS task_project (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      project_name TEXT NOT NULL,
      province TEXT NOT NULL DEFAULT 'ส่วนกลาง',
      organization TEXT,
      phase_no INTEGER DEFAULT 1,
      phase_name TEXT NOT NULL,
      task_code TEXT NOT NULL,
      task_name TEXT NOT NULL,
      task_description TEXT,
      deliverable TEXT,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      duration_days INTEGER DEFAULT 1,
      status TEXT DEFAULT 'รอเริ่ม',
      progress_percent INTEGER DEFAULT 0,
      responsible_person TEXT,
      dependencies TEXT,
      notes TEXT,
      last_meeting_id TEXT,
      last_meeting_notes TEXT,
      updated_by_meeting_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_task_project_proj ON task_project (project_id);
    CREATE INDEX IF NOT EXISTS idx_task_project_status ON task_project (status);
    ${PLATFORM_LOGS_DDL_PG}
    ${AI_GOVERNANCE_DDL_PG}
  `);
  console.log('[PostgreSQL] Tables in "DB-MDC" are ready!');

  // Ensure source_website column exists on older DBs and upsert central_datasets_seed.json into PostgreSQL
  try {
    await pool.query("ALTER TABLE central_dataset_pool ADD COLUMN IF NOT EXISTS source_website TEXT DEFAULT ''");
    await pool.query("ALTER TABLE central_dataset_pool ADD COLUMN IF NOT EXISTS synergy_domains_json TEXT DEFAULT NULL");
    await pool.query("ALTER TABLE central_dataset_pool ADD COLUMN IF NOT EXISTS quality_profile_json TEXT DEFAULT NULL");
    await pool.query("ALTER TABLE synergy_initiatives_registry ADD COLUMN IF NOT EXISTS internal_table_ids_json TEXT DEFAULT NULL");
    await pool.query("ALTER TABLE synergy_initiatives_registry ADD COLUMN IF NOT EXISTS external_table_ids_json TEXT DEFAULT NULL");
    await pool.query("ALTER TABLE synergy_initiatives_registry ADD COLUMN IF NOT EXISTS description TEXT DEFAULT ''");
    await pool.query("ALTER TABLE generated_synergy_dashboards ADD COLUMN IF NOT EXISTS synergy_prompt TEXT DEFAULT ''");
    await pool.query("ALTER TABLE generated_synergy_dashboards ADD COLUMN IF NOT EXISTS synergy_summary_json TEXT DEFAULT NULL");
    await pool.query("ALTER TABLE api_sync_schedules ADD COLUMN IF NOT EXISTS target_table_name TEXT DEFAULT ''");
    await pool.query("ALTER TABLE api_sync_schedules ADD COLUMN IF NOT EXISTS schema_fields_json TEXT DEFAULT '[]'");
    await pool.query("ALTER TABLE api_sync_schedules ADD COLUMN IF NOT EXISTS sync_mode TEXT DEFAULT 'replacement'");
    await pool.query("ALTER TABLE api_sync_schedules ADD COLUMN IF NOT EXISTS sequence_key_field TEXT DEFAULT ''");
    await pool.query("ALTER TABLE api_sync_schedules ADD COLUMN IF NOT EXISTS last_cursor_value TEXT DEFAULT ''");
    await pool.query("ALTER TABLE api_sync_schedules ADD COLUMN IF NOT EXISTS sql_query_template TEXT DEFAULT ''");
    await pool.query("ALTER TABLE api_sync_schedules ADD COLUMN IF NOT EXISTS source_table_name TEXT DEFAULT ''");
    await pool.query("ALTER TABLE api_sync_schedules ADD COLUMN IF NOT EXISTS sql_delivery_mode TEXT DEFAULT 'post_body'");
    await pool.query("ALTER TABLE api_sync_schedules ADD COLUMN IF NOT EXISTS total_synced_rows INTEGER DEFAULT 0");
    await pool.query("ALTER TABLE api_sync_schedules ADD COLUMN IF NOT EXISTS source_agency TEXT DEFAULT ''");
    await pool.query("ALTER TABLE api_sync_schedules ADD COLUMN IF NOT EXISTS source_website TEXT DEFAULT ''");
  } catch {}
  try {
    const seedCandidates = [
      path.resolve(process.cwd(), 'data_seed/central_datasets_seed.json'),
      path.resolve(process.cwd(), 'data/central_datasets_seed.json')
    ];
    const seedFile = seedCandidates.find((p) => fs.existsSync(p));
    if (seedFile) {
      const rawSeeds = JSON.parse(fs.readFileSync(seedFile, 'utf8'));
      const nowSeed = new Date().toISOString();
      for (const s of rawSeeds) {
        await pool.query(
          `INSERT INTO central_dataset_pool
            (id, name, category, domain_id, source_type, source_agency, source_website, row_count, column_count, columns_json, raw_data_json, cleansed_data_json, is_cleansed, is_ready_for_synergy, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
           ON CONFLICT (id) DO UPDATE SET
            name = EXCLUDED.name,
            category = EXCLUDED.category,
            domain_id = EXCLUDED.domain_id,
            source_type = EXCLUDED.source_type,
            source_agency = EXCLUDED.source_agency,
            source_website = EXCLUDED.source_website,
            row_count = EXCLUDED.row_count,
            column_count = EXCLUDED.column_count,
            columns_json = EXCLUDED.columns_json,
            raw_data_json = EXCLUDED.raw_data_json,
            cleansed_data_json = EXCLUDED.cleansed_data_json,
            is_cleansed = EXCLUDED.is_cleansed,
            is_ready_for_synergy = EXCLUDED.is_ready_for_synergy,
            updated_at = EXCLUDED.updated_at`,
          [
            s.id,
            s.name,
            s.category || 'external_agency',
            s.domain_id || 'moral-index',
            s.source_type || 'API / Open Data',
            s.source_agency || 'หน่วยงานภายนอก',
            s.source_website || '',
            s.row_count || 0,
            s.column_count || 0,
            s.columns_json || '[]',
            s.raw_data_json || '[]',
            s.cleansed_data_json || '[]',
            s.is_cleansed ?? 1,
            s.is_ready_for_synergy ?? 1,
            s.created_at || nowSeed,
            s.updated_at || nowSeed
          ]
        );
      }
      console.log(`[PostgreSQL] Synced ${rawSeeds.length} central external datasets into DB-MDC from ${path.basename(path.dirname(seedFile))}/central_datasets_seed.json`);
    }
  } catch (err) {
    console.warn('[PostgreSQL] Bootstrap central_dataset_pool error:', err.message);
  }

  // Migrate pilot_coffee_groups to composite PRIMARY KEY (province, key) if legacy single-column PK exists
  await pool.query(`ALTER TABLE pilot_coffee_groups ADD COLUMN IF NOT EXISTS province TEXT NOT NULL DEFAULT 'พระนครศรีอยุธยา';`);
  try {
    const pkInfo = await pool.query(`
      SELECT tc.constraint_name, array_agg(kcu.column_name ORDER BY kcu.ordinal_position) AS cols
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu
        ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
      WHERE tc.table_schema = 'public'
        AND tc.table_name = 'pilot_coffee_groups'
        AND tc.constraint_type = 'PRIMARY KEY'
      GROUP BY tc.constraint_name
    `);
    const currentPk = pkInfo.rows[0];
    if (currentPk && (!Array.isArray(currentPk.cols) || currentPk.cols.length !== 2 || currentPk.cols[0] !== 'province' || currentPk.cols[1] !== 'key')) {
      const safeConstraint = currentPk.constraint_name.replace(/"/g, '""');
      await pool.query(`ALTER TABLE pilot_coffee_groups DROP CONSTRAINT "${safeConstraint}"`);
      await pool.query(`ALTER TABLE pilot_coffee_groups ADD PRIMARY KEY (province, key)`);
      console.log('[PostgreSQL] Migrated pilot_coffee_groups PRIMARY KEY to (province, key).');
    } else if (!currentPk) {
      await pool.query(`ALTER TABLE pilot_coffee_groups ADD PRIMARY KEY (province, key)`);
    }
  } catch (pkErr) {
    console.warn('[PostgreSQL] pilot_coffee_groups PK check warning:', pkErr.message);
  }
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_pilot_coffee_groups_prov ON pilot_coffee_groups (province);`);

  // Ensure each of the 4 pilot provinces has default coffee groups seeded in DB-MDC
  for (const pilotProv of PILOT_DEFAULT_PROVINCES) {
    await ensureCoffeeGroupsForProvincePg(pool, pilotProv);
  }

  // Seed AI config if table is empty
  const aiCountRes = await pool.query('SELECT COUNT(*) as cnt FROM pilot_ai_config');
  if (Number(aiCountRes.rows[0]?.cnt || 0) === 0 && fs.existsSync(aiConfigFile)) {
    try {
      const parsedCfg = JSON.parse(fs.readFileSync(aiConfigFile, 'utf8'));
      if (parsedCfg && parsedCfg.apiKey) {
        const now = new Date().toISOString();
        await pool.query(
          `INSERT INTO pilot_ai_config (id, api_key, model, system_prompt, generator_prompt, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (id) DO NOTHING`,
          ['default', parsedCfg.apiKey, parsedCfg.model || 'openai/gpt-4o-mini', parsedCfg.systemPrompt || '', parsedCfg.generatorPrompt || '', now]
        );
      }
    } catch (e) {
      console.warn('[PostgreSQL] Failed seeding ai_config to DB-MDC:', e.message);
    }
  }

  // Seed initial task_project rows into PostgreSQL DB-MDC from JSON seed (only when table is empty)
  try {
    const taskCountRes = await pool.query('SELECT COUNT(*) as cnt FROM task_project');
    if (Number(taskCountRes.rows[0]?.cnt || 0) === 0) {
      const taskSeedCandidates = [
        path.resolve(process.cwd(), 'data_seed/task_project_seed.json'),
        path.resolve(process.cwd(), 'data/task_project_seed.json')
      ];
      const taskSeedFile = taskSeedCandidates.find((p) => fs.existsSync(p));
      if (taskSeedFile) {
        const seedTasks = JSON.parse(fs.readFileSync(taskSeedFile, 'utf8'));
        if (Array.isArray(seedTasks) && seedTasks.length > 0) {
          const nowTaskSeed = new Date().toISOString().replace('T', ' ').slice(0, 16);
          for (const t of seedTasks) {
            await pool.query(
              `INSERT INTO task_project (
                id, project_id, project_name, province, organization,
                phase_no, phase_name, task_code, task_name, task_description, deliverable,
                start_date, end_date, duration_days, status, progress_percent,
                responsible_person, dependencies, notes, last_meeting_id, last_meeting_notes,
                updated_by_meeting_at, created_at, updated_at
              ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)
              ON CONFLICT (id) DO NOTHING`,
              [
                t.id,
                t.project_id,
                t.project_name || 'โครงการ',
                t.province || 'ส่วนกลาง',
                t.organization || '',
                Number(t.phase_no) || 1,
                t.phase_name || 'ระยะที่ 1',
                t.task_code || 'T-1',
                t.task_name || 'กิจกรรม',
                t.task_description || '',
                t.deliverable || '',
                t.start_date || nowTaskSeed.slice(0, 10),
                t.end_date || nowTaskSeed.slice(0, 10),
                Number(t.duration_days) || 1,
                t.status || 'รอเริ่ม',
                Number(t.progress_percent) || 0,
                t.responsible_person || '',
                t.dependencies || '',
                t.notes || '',
                t.last_meeting_id || null,
                t.last_meeting_notes || null,
                t.updated_by_meeting_at || null,
                t.created_at || nowTaskSeed,
                t.updated_at || nowTaskSeed
              ]
            );
          }
          console.log(`[PostgreSQL] Seeded ${seedTasks.length} initial task_project rows into DB-MDC.`);
        }
      }
    }
  } catch (taskSeedErr) {
    console.warn('[PostgreSQL] Bootstrap task_project seed warning:', taskSeedErr.message);
  }

  // Sync initial registrations & projects from legacy SQLite to DB-MDC if DB-MDC is empty
  try {
    const hasSqliteTable = (tbl) => {
      try {
        return Boolean(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(tbl));
      } catch {
        return false;
      }
    };

    const regCountRes = await pool.query('SELECT COUNT(*) as cnt FROM pilot_agency_registrations');
    if (Number(regCountRes.rows[0]?.cnt || 0) === 0 && hasSqliteTable('pilot_agency_registrations')) {
      const sqliteRegs = db.prepare('SELECT * FROM pilot_agency_registrations').all();
      if (sqliteRegs.length > 0) {
        console.log(`[PostgreSQL] Migrating ${sqliteRegs.length} agency registrations from SQLite to DB-MDC...`);
        for (const r of sqliteRegs) {
          await pool.query(`
            INSERT INTO pilot_agency_registrations (
              id, province, region, agency_name, agency_type,
              first_name, last_name, position, participant_level,
              coordinator_name, participant_role, district, subdistrict,
              phone, email, contact_info, coffee_group,
              trial_project_name, trial_project_summary, activity_date, synergy_topic,
              uploaded_files_json, extracted_data_preview, created_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24)
            ON CONFLICT (id) DO NOTHING
          `, [
            r.id, r.province, r.region, r.agency_name, r.agency_type,
            r.first_name, r.last_name, r.position, r.participant_level,
            r.coordinator_name, r.participant_role, r.district, r.subdistrict,
            r.phone, r.email, r.contact_info, r.coffee_group,
            r.trial_project_name, r.trial_project_summary, r.activity_date, r.synergy_topic,
            r.uploaded_files_json, r.extracted_data_preview, r.created_at
          ]);
        }
      }
    }

    const projCountRes = await pool.query('SELECT COUNT(*) as cnt FROM pilot_hackathon_projects');
    if (Number(projCountRes.rows[0]?.cnt || 0) === 0 && hasSqliteTable('pilot_hackathon_projects')) {
      const sqliteProjs = db.prepare('SELECT * FROM pilot_hackathon_projects').all();
      if (sqliteProjs.length > 0) {
        console.log(`[PostgreSQL] Migrating ${sqliteProjs.length} hackathon projects from SQLite to DB-MDC...`);
        for (const p of sqliteProjs) {
          await pool.query(`
            INSERT INTO pilot_hackathon_projects (
              id, province, group_key, group_name, project_name, target_moral_virtue,
              target_audience, target_area, proposal_details, activity_plan, behavioral_kpi,
              proposer_name, proposer_agency, proposer_position, proposer_level, challenge_topic,
              evaluated_criteria_virtues_json, ai_score, ai_score_breakdown_json, ai_recommendations,
              community_votes, is_precheck, created_at, updated_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24)
            ON CONFLICT (id) DO NOTHING
          `, [
            p.id, p.province, p.group_key, p.group_name, p.project_name, p.target_moral_virtue,
            p.target_audience, p.target_area, p.proposal_details, p.activity_plan, p.behavioral_kpi,
            p.proposer_name, p.proposer_agency, p.proposer_position || '', p.proposer_level, p.challenge_topic,
            p.evaluated_criteria_virtues_json, p.ai_score, p.ai_score_breakdown_json, p.ai_recommendations,
            p.community_votes || 0, p.is_precheck || 0, p.created_at, p.updated_at
          ]);
        }
      }
    }

    const critCountRes = await pool.query('SELECT COUNT(*) as cnt FROM pilot_hackathon_criteria');
    if (Number(critCountRes.rows[0]?.cnt || 0) === 0 && hasSqliteTable('pilot_hackathon_criteria')) {
      const sqliteCrits = db.prepare('SELECT * FROM pilot_hackathon_criteria').all();
      for (const c of sqliteCrits) {
        await pool.query(`
          INSERT INTO pilot_hackathon_criteria (id, province, created_at, updated_at, source_files_json, ai_agent_skill_text, rubric_json, prompt_skill, prompt_rubric, is_active)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
          ON CONFLICT (id) DO NOTHING
        `, [c.id, c.province, c.created_at, c.updated_at, c.source_files_json, c.ai_agent_skill_text, c.rubric_json, c.prompt_skill, c.prompt_rubric, c.is_active]);
      }
    }
  } catch (err) {
    console.warn('[PostgreSQL] SQLite to DB-MDC migration notice:', err.message);
  }
}

async function initPostgresMdc() {
  if (!process.env.DATABASE_URL && !process.env.PGHOST) {
    console.log('[PostgreSQL] No DATABASE_URL or PGHOST provided. Activity endpoints will use SQLite fallback.');
    return;
  }

  try {
    const pgModule = await import('pg').catch(() => null);
    if (!pgModule) {
      console.warn('[PostgreSQL] Package "pg" not available; skipping PostgreSQL');
      return;
    }
    const { Pool: PgPool } = pgModule.default || pgModule;

    // 1. Ensure database "DB-MDC" exists on PostgreSQL server
    await ensurePostgresDatabase(pgModule, 'DB-MDC');

    // 2. Initialize connection pool to "DB-MDC"
    const mdcConfig = getMdcPoolConfig();
    pgMdcPool = new PgPool(mdcConfig);
    pgMdcPool.on('error', (err) => {
      console.error('[PostgreSQL] DB-MDC Pool background error:', err.message);
    });

    // 3. Verify connection to "DB-MDC"
    const client = await pgMdcPool.connect();
    const verRes = await client.query('SELECT current_database() as db, NOW() as now');
    client.release();
    const currentDb = verRes.rows[0]?.db;
    pgMdcStatus = `connected (db: ${currentDb})`;
    console.log(`[PostgreSQL] Connected successfully to database "${currentDb}" at ${verRes.rows[0]?.now}`);

    // 4. Create all activity tables and seed DB-MDC
    await initMdcTables(pgMdcPool);
  } catch (err) {
    console.error('[PostgreSQL] Failed to initialize DB-MDC pool:', err.message);
    pgMdcStatus = `error: ${err.message}`;
    pgMdcPool = null;
  }
}

const PORT = Number(process.env.PORT || 3000);
const cwd = process.cwd();
const distDir = path.resolve(cwd, 'dist');
const dataDir = path.resolve(cwd, 'data');
const recordsDir = path.resolve(dataDir, 'pilot_records');
const taskRecordsDir = path.resolve(dataDir, 'task_records');
const aiConfigFile = path.resolve(dataDir, 'ai_config.json');
const coffeeGroupsFile = path.resolve(dataDir, 'coffee_groups.json');
const dbPath = path.resolve(dataDir, 'pilot_activities_4regions.sqlite');

// Auto-seed data directory from data_seed if running in container with fresh volume
const seedDir = path.resolve(cwd, 'data_seed');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}
if (fs.existsSync(seedDir)) {
  if (!fs.existsSync(dbPath) && fs.existsSync(path.resolve(seedDir, 'pilot_activities_4regions.sqlite'))) {
    console.log('[Init] Seeding SQLite database from data_seed...');
    fs.copyFileSync(path.resolve(seedDir, 'pilot_activities_4regions.sqlite'), dbPath);
  }
  if (!fs.existsSync(aiConfigFile) && fs.existsSync(path.resolve(seedDir, 'ai_config.json'))) {
    console.log('[Init] Seeding ai_config.json from data_seed...');
    fs.copyFileSync(path.resolve(seedDir, 'ai_config.json'), aiConfigFile);
  }
  if (!fs.existsSync(coffeeGroupsFile) && fs.existsSync(path.resolve(seedDir, 'coffee_groups.json'))) {
    console.log('[Init] Seeding coffee_groups.json from data_seed...');
    fs.copyFileSync(path.resolve(seedDir, 'coffee_groups.json'), coffeeGroupsFile);
  }
  const seedRecords = path.resolve(seedDir, 'pilot_records');
  if (!fs.existsSync(recordsDir) && fs.existsSync(seedRecords)) {
    fs.cpSync(seedRecords, recordsDir, { recursive: true });
  }
  const seedTasks = path.resolve(seedDir, 'task_records');
  if (!fs.existsSync(taskRecordsDir) && fs.existsSync(seedTasks)) {
    fs.cpSync(seedTasks, taskRecordsDir, { recursive: true });
  }
}

if (!fs.existsSync(recordsDir)) {
  fs.mkdirSync(recordsDir, { recursive: true });
}
if (!fs.existsSync(taskRecordsDir)) {
  fs.mkdirSync(taskRecordsDir, { recursive: true });
}

const CANONICAL_PROJECT_IDS = [
  'proj-1',
  'proj-2',
  'proj-3',
  'proj-4',
  'proj-5',
  'proj-6',
  'proj-7',
  'proj-8',
  'PRJ-2026-001'
];

const db = new DatabaseSync(dbPath);
try {
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA busy_timeout = 5000;');
} catch {
  // ignore pragma error
}

// SQLite is retained EXCLUSIVELY for the PMS subsystem (pms_strategic_plans, pms_projects, pms_kpi_registry, pms_decision_actions, pms_meeting_reports).
// All other modules (Activities, Central Dataset Pool, MDC Core Topics, API Sync, Logs, Synergy, AI Config, Notifications, Task Project) run strictly on PostgreSQL (DB-MDC).
db.exec(`
  CREATE TABLE IF NOT EXISTS pms_strategic_plans (
    id TEXT PRIMARY KEY,
    fiscal_year INTEGER NOT NULL,
    five_year_plan_code TEXT,
    strategy_name TEXT NOT NULL,
    expected_outcome TEXT,
    status TEXT DEFAULT 'อนุมัติแล้ว',
    version INTEGER DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS pms_projects (
    id TEXT PRIMARY KEY,
    strategy_id TEXT,
    project_name TEXT NOT NULL,
    province TEXT NOT NULL,
    region TEXT NOT NULL,
    data_owner_org TEXT NOT NULL,
    coordinator_name TEXT,
    budget_allocated REAL DEFAULT 0,
    budget_spent REAL DEFAULT 0,
    budget_source TEXT,
    budget_cut_off_date TEXT,
    project_state TEXT DEFAULT 'เริ่มต้น',
    overall_progress INTEGER DEFAULT 0,
    start_date TEXT,
    end_date TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS pms_kpi_registry (
    id TEXT PRIMARY KEY,
    project_id TEXT,
    kpi_code TEXT NOT NULL,
    kpi_name TEXT NOT NULL,
    definition TEXT NOT NULL,
    formula TEXT,
    unit TEXT NOT NULL,
    direction TEXT DEFAULT 'HIGHER_BETTER',
    baseline_value REAL DEFAULT 0,
    target_value REAL NOT NULL,
    actual_value REAL DEFAULT 0,
    score REAL DEFAULT 0,
    frequency TEXT DEFAULT 'รายไตรมาส',
    data_source TEXT,
    data_owner TEXT NOT NULL,
    verification_status TEXT DEFAULT 'รอตรวจสอบ',
    reviewer_name TEXT,
    reviewed_at TEXT,
    approver_name TEXT,
    approved_at TEXT,
    rejection_reason TEXT,
    evidence_file_name TEXT,
    ai_confidence_score REAL
  );

  CREATE TABLE IF NOT EXISTS pms_decision_actions (
    id TEXT PRIMARY KEY,
    project_id TEXT,
    project_name TEXT,
    kpi_id TEXT,
    issue_topic TEXT NOT NULL,
    directive_text TEXT NOT NULL,
    reason TEXT,
    responsible_person TEXT NOT NULL,
    due_date TEXT NOT NULL,
    status TEXT DEFAULT 'ระหว่างดำเนินการ',
    follow_up_result TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS pms_meeting_reports (
    id TEXT PRIMARY KEY,
    meeting_id TEXT NOT NULL,
    project_id TEXT NOT NULL,
    project_name TEXT NOT NULL,
    province TEXT NOT NULL,
    meeting_date TEXT NOT NULL,
    meeting_topic TEXT NOT NULL,
    reporting_period TEXT,
    executive_summary TEXT,
    source_file_name TEXT,
    obstacles_and_risks TEXT,
    corrective_solutions TEXT,
    updated_tasks_json TEXT,
    added_tasks_json TEXT,
    directives_json TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  ${PLATFORM_LOGS_DDL_SQLITE}
  ${AI_GOVERNANCE_DDL_SQLITE}
`);

const platformLogEngine = createPlatformLogEngine({
  getPgPool: () => pgMdcPool,
  sqliteDb: db
});

const aiGatewayEngine = createAiGatewayEngine({
  getPgPool: () => pgMdcPool,
  sqliteDb: db,
  platformLogEngine,
  sendAdminAlertNotification: (...args) => sendAdminAlertNotification(...args)
});

const agenticOrchestrator = createAgenticOrchestrator({
  getPgPool: () => pgMdcPool,
  sqliteDb: db,
  aiGatewayEngine,
  platformLogEngine
});

const unstructuredTransformEngine = createUnstructuredTransformEngine({
  aiGatewayEngine,
  platformLogEngine,
  cwd: process.cwd(),
  distDir: path.resolve(process.cwd(), 'dist')
});

const readJsonBody = (req) =>
  new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    req.on('end', () => {
      try {
        const body = chunks.length > 0 ? Buffer.concat(chunks).toString('utf8') : '';
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });

// --------------------------------------------------------------------------
// ADMIN NOTIFICATION HELPER (LINE NOTIFY / WEBHOOK & EMAIL)
// --------------------------------------------------------------------------
async function sendAdminAlertNotification(subject, message) {
  let settings;
  try {
    if (pgMdcPool) {
      settings = (await pgMdcPool.query("SELECT * FROM admin_notification_settings WHERE id = 'default'")).rows[0];
    }
  } catch {}

  const results = { line: null, email: null };
  const lineToken = settings?.line_notify_token?.trim();
  const emailList = settings?.email_recipients?.trim();

  // 1. Send via LINE Notify or LINE Webhook if configured
  if (lineToken) {
    try {
      if (lineToken.startsWith('http://') || lineToken.startsWith('https://')) {
        const lineRes = await fetch(lineToken, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: `[${subject}]\n${message}` })
        });
        results.line = { success: lineRes.ok, status: lineRes.status };
      } else {
        const params = new URLSearchParams();
        params.append('message', `\n${subject}\n${message}`);
        const lineRes = await fetch('https://notify-api.line.me/api/notify', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${lineToken}`,
            'Content-Type': 'application/x-www-form-urlencoded'
          },
          body: params.toString()
        });
        results.line = { success: lineRes.ok, status: lineRes.status };
      }
    } catch (e) {
      results.line = { success: false, error: e.message };
    }
  } else {
    results.line = { simulated: true, note: 'No LINE Token configured; simulation logged to console' };
    console.log(`[Notification: LINE Simulated] ${subject}\n${message}`);
  }

  // 2. Email dispatch simulation / log
  if (emailList) {
    results.email = { success: true, recipients: emailList, simulated: true, note: 'Email dispatch recorded' };
    console.log(`[Notification: Email Dispatch to ${emailList}] ${subject}\n${message}`);
  } else {
    results.email = { simulated: true, note: 'No email recipients configured' };
  }

  return results;
}

// --------------------------------------------------------------------------
// POSTGRESQL / SQLITE DYNAMIC API TABLE HELPERS (INCREMENTAL & REPLACEMENT)
// --------------------------------------------------------------------------
const ALLOWED_PG_TYPES = new Set([
  'BIGINT',
  'NUMERIC',
  'DOUBLE PRECISION',
  'TEXT',
  'TIMESTAMPTZ',
  'DATE',
  'BOOLEAN'
]);

function sanitizePgTableName(raw) {
  let clean = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!clean) clean = `dataset_${Date.now()}`;
  if (!clean.startsWith('api_')) clean = `api_${clean}`;
  return clean.slice(0, 60);
}

function sanitizePgColumnName(raw) {
  const clean = String(raw || '')
    .trim()
    .replace(/["';\-\s]+/g, '_')
    .replace(/[^a-zA-Z0-9_\u0E00-\u0E7F]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  return (clean || 'col_value').slice(0, 60);
}

function normalizePgType(t) {
  const up = String(t || 'TEXT').trim().toUpperCase();
  if (ALLOWED_PG_TYPES.has(up)) return up;
  if (up === 'INT' || up === 'INTEGER' || up === 'SERIAL') return 'BIGINT';
  if (up === 'FLOAT' || up === 'REAL' || up === 'DOUBLE') return 'DOUBLE PRECISION';
  if (up === 'DECIMAL' || up === 'NUMBER') return 'NUMERIC';
  if (up === 'TIMESTAMP' || up === 'DATETIME') return 'TIMESTAMPTZ';
  if (up === 'BOOL') return 'BOOLEAN';
  return 'TEXT';
}

function pgTypeToSqliteType(pgType) {
  const t = normalizePgType(pgType);
  if (t === 'BIGINT' || t === 'BOOLEAN') return 'INTEGER';
  if (t === 'NUMERIC' || t === 'DOUBLE PRECISION') return 'REAL';
  return 'TEXT';
}

function inferPgTypeFromValue(val) {
  if (val === null || val === undefined || val === '') return 'TEXT';
  if (typeof val === 'boolean') return 'BOOLEAN';
  if (typeof val === 'number') return Number.isInteger(val) ? 'BIGINT' : 'DOUBLE PRECISION';
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(s)) return 'TIMESTAMPTZ';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return 'DATE';
  if (/^-?[1-9]\d{0,14}$/.test(s) || s === '0') return 'BIGINT';
  if (/^-?\d+\.\d+$/.test(s)) return 'NUMERIC';
  return 'TEXT';
}

function isNumericPgType(pgType) {
  const t = normalizePgType(pgType);
  return t === 'BIGINT' || t === 'NUMERIC' || t === 'DOUBLE PRECISION';
}

function coerceValueForPgType(val, pgType) {
  if (val === null || val === undefined || val === '') return null;
  const t = normalizePgType(pgType);
  if (t === 'BIGINT') {
    const n = Number(String(val).replace(/,/g, ''));
    return Number.isFinite(n) ? Math.trunc(n) : null;
  }
  if (t === 'NUMERIC' || t === 'DOUBLE PRECISION') {
    const n = Number(String(val).replace(/,/g, ''));
    return Number.isFinite(n) ? n : null;
  }
  if (t === 'BOOLEAN') {
    if (typeof val === 'boolean') return val;
    const low = String(val).toLowerCase();
    return low === 'true' || low === '1' || low === 'yes';
  }
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

function coerceValueForSqlite(val, pgType) {
  const v = coerceValueForPgType(val, pgType);
  if (typeof v === 'boolean') return v ? 1 : 0;
  return v;
}

function compareCursorValues(a, b, pgType) {
  if (b === null || b === undefined || String(b).trim() === '') return true;
  if (a === null || a === undefined || String(a).trim() === '') return false;
  if (isNumericPgType(pgType)) {
    const na = Number(String(a).replace(/,/g, ''));
    const nb = Number(String(b).replace(/,/g, ''));
    if (Number.isFinite(na) && Number.isFinite(nb)) return na > nb;
  }
  return String(a) > String(b);
}

function buildIncrementalSqlQuery(template, sourceTable, keyField, lastKey, pgType) {
  const tpl =
    (template || '').trim() ||
    'SELECT * FROM {{source_table}} WHERE {{key_field}} > {{last_key}} ORDER BY {{key_field}} ASC';
  const safeSrc = (sourceTable || 'source_table').trim();
  const safeKey = (keyField || 'id').trim();
  let formattedLastKey;
  if (lastKey === null || lastKey === undefined || String(lastKey).trim() === '') {
    formattedLastKey = isNumericPgType(pgType) ? '0' : "'1970-01-01'";
  } else {
    formattedLastKey = isNumericPgType(pgType)
      ? String(lastKey).trim()
      : `'${String(lastKey).replace(/'/g, "''")}'`;
  }
  return tpl
    .replace(/\{\{\s*source_table\s*\}\}/gi, safeSrc)
    .replace(/\{\{\s*key_field\s*\}\}/gi, safeKey)
    .replace(/\{\{\s*last_key\s*\}\}/gi, formattedLastKey);
}

async function ensureDynamicTargetTable(tableName, fields, sequenceKeyField) {
  const safeTable = sanitizePgTableName(tableName);
  const cleanFields = (Array.isArray(fields) ? fields : [])
    .filter((f) => f && f.name)
    .map((f) => ({
      name: sanitizePgColumnName(f.name),
      pgType: normalizePgType(f.pgType || f.type),
      isSequenceKey: Boolean(f.isSequenceKey) || sanitizePgColumnName(f.name) === sanitizePgColumnName(sequenceKeyField)
    }));

  if (cleanFields.length === 0) return { safeTable, cleanFields };

  const safeSeqKey = sequenceKeyField ? sanitizePgColumnName(sequenceKeyField) : '';

  if (!pgMdcPool) {
    throw new Error('PostgreSQL (DB-MDC) is not connected — dynamic API target tables require PostgreSQL');
  }

  const colDefs = cleanFields.map((f) => `"${f.name}" ${f.pgType}`).join(', ');
  await pgMdcPool.query(`CREATE TABLE IF NOT EXISTS "${safeTable}" (${colDefs}, "_synced_at" TIMESTAMPTZ DEFAULT NOW())`);
  for (const f of cleanFields) {
    await pgMdcPool.query(`ALTER TABLE "${safeTable}" ADD COLUMN IF NOT EXISTS "${f.name}" ${f.pgType}`);
  }
  await pgMdcPool.query(`ALTER TABLE "${safeTable}" ADD COLUMN IF NOT EXISTS "_synced_at" TIMESTAMPTZ DEFAULT NOW()`);
  if (safeSeqKey && cleanFields.some((f) => f.name === safeSeqKey)) {
    const idxName = `uidx_${safeTable}_${safeSeqKey}`.slice(0, 60);
    await pgMdcPool.query(`CREATE UNIQUE INDEX IF NOT EXISTS "${idxName}" ON "${safeTable}" ("${safeSeqKey}")`);
  }
  return { safeTable, cleanFields };
}

function extractRowsFromApiJson(json) {
  if (Array.isArray(json)) return json;
  if (json && typeof json === 'object') {
    const arrProp = Object.values(json).find((v) => Array.isArray(v));
    if (arrProp) return arrProp;
    return [json];
  }
  return [];
}

// --------------------------------------------------------------------------
// API SCHEDULER SYNC JOB EXECUTOR (POSTGRESQL DB-MDC ONLY)
// --------------------------------------------------------------------------
function stripInternalSyncMetaFromRow(row) {
  if (!row || typeof row !== 'object') return {};
  const cleaned = {};
  for (const [k, v] of Object.entries(row)) {
    if (k === '_synced_at') continue;
    cleaned[k] = v;
  }
  return cleaned;
}

function buildCleansedApiSnapshotRows(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.map((raw) => {
    const src = stripInternalSyncMetaFromRow(raw);
    const out = {};
    for (const [k, v] of Object.entries(src)) {
      const lowerK = k.toLowerCase();
      if (v === null || v === undefined) {
        out[k] = '';
        continue;
      }
      if (typeof v === 'string') {
        let s = v.trim();
        if (lowerK.includes('prov') || k.includes('จังหวัด')) {
          s = s.replace(/^(จังหวัด|จ\.)\s*/g, '').trim();
          if (s === 'กทม' || s === 'กทม.' || s === 'กรุงเทพฯ') s = 'กรุงเทพมหานคร';
        } else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) {
          const parsed = Number(s.replace(/,/g, ''));
          if (Number.isFinite(parsed)) {
            out[k] = parsed;
            continue;
          }
        }
        out[k] = s;
      } else {
        out[k] = v;
      }
    }
    return out;
  });
}

async function executeApiSyncJob(sched, options = {}) {
  const preservePendingOnFail = Boolean(options?.preservePendingOnFail);
  const now = new Date().toISOString();
  if (!pgMdcPool) {
    throw new Error('PostgreSQL (DB-MDC) is not connected — API sync requires PostgreSQL');
  }
  try {
    const syncMode = sched.sync_mode === 'incremental' ? 'incremental' : 'replacement';
    const safeTable = sanitizePgTableName(sched.target_table_name || sched.dataset_id || sched.dataset_name);
    let schemaFields = [];
    try {
      schemaFields = sched.schema_fields_json ? JSON.parse(sched.schema_fields_json) : [];
    } catch {}
    const seqFieldRaw =
      sched.sequence_key_field ||
      (schemaFields.find((f) => f.isSequenceKey)?.name || '');
    const seqField = seqFieldRaw ? sanitizePgColumnName(seqFieldRaw) : '';
    const seqFieldMeta = schemaFields.find((f) => sanitizePgColumnName(f.name) === seqField);
    const seqPgType = seqFieldMeta ? normalizePgType(seqFieldMeta.pgType || seqFieldMeta.type) : 'BIGINT';

    // Determine effective last cursor for Incremental mode (also cross-check MAX in PostgreSQL DB-MDC!)
    let effectiveLastKey = sched.last_cursor_value ? String(sched.last_cursor_value).trim() : '';
    if (syncMode === 'incremental' && seqField && !effectiveLastKey) {
      try {
        const maxRes = await pgMdcPool.query(`SELECT MAX("${seqField}") AS max_val FROM "${safeTable}"`);
        if (maxRes.rows[0]?.max_val !== null && maxRes.rows[0]?.max_val !== undefined) {
          effectiveLastKey = String(maxRes.rows[0].max_val);
        }
      } catch {}
    }

    let renderedSql = '';
    if (syncMode === 'incremental' && seqField) {
      renderedSql = buildIncrementalSqlQuery(
        sched.sql_query_template,
        sched.source_table_name || safeTable,
        seqField,
        effectiveLastKey,
        seqPgType
      );
    }

    console.log(`[API Scheduler] Executing ${syncMode.toUpperCase()} sync for "${sched.dataset_name}" -> ${safeTable} (${sched.endpoint_url})...`);

    let headers = { Accept: 'application/json' };
    if (sched.headers_json) {
      try {
        const parsedH = JSON.parse(sched.headers_json);
        headers = { ...headers, ...parsedH };
      } catch {}
    }

    let fetchUrl = sched.endpoint_url;
    let fetchMethod = (sched.http_method || 'GET').toUpperCase();
    let fetchBody = undefined;

    if (syncMode === 'incremental' && seqField) {
      const deliveryMode = sched.sql_delivery_mode || (fetchMethod === 'POST' ? 'post_body' : 'query_string');
      if (deliveryMode === 'post_body') {
        fetchMethod = 'POST';
        headers['Content-Type'] = headers['Content-Type'] || 'application/json';
        fetchBody = JSON.stringify({
          sql: renderedSql,
          sync_mode: 'incremental',
          key_field: seqField,
          last_key: effectiveLastKey || (isNumericPgType(seqPgType) ? 0 : '')
        });
      } else {
        const u = new URL(fetchUrl);
        u.searchParams.set('sql', renderedSql);
        u.searchParams.set('sync_mode', 'incremental');
        u.searchParams.set('key_field', seqField);
        u.searchParams.set('last_key', effectiveLastKey || (isNumericPgType(seqPgType) ? '0' : ''));
        fetchUrl = u.toString();
      }
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000);

    const apiRes = await fetch(fetchUrl, {
      method: fetchMethod,
      headers,
      body: fetchBody,
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (!apiRes.ok) {
      throw new Error(`HTTP Error: ${apiRes.status} ${apiRes.statusText}`);
    }

    const json = await apiRes.json();
    const fetchedRows = extractRowsFromApiJson(json);

    // Infer schema automatically if admin didn't pre-define columns
    if ((!Array.isArray(schemaFields) || schemaFields.length === 0) && fetchedRows.length > 0 && typeof fetchedRows[0] === 'object' && fetchedRows[0] !== null) {
      schemaFields = Object.keys(fetchedRows[0]).map((k) => ({
        name: sanitizePgColumnName(k),
        pgType: inferPgTypeFromValue(fetchedRows[0][k]),
        isSequenceKey: sanitizePgColumnName(k) === seqField
      }));
    }

    const { cleanFields } = await ensureDynamicTargetTable(safeTable, schemaFields, seqField);
    const colNames = cleanFields.map((f) => f.name);

    // Map each incoming raw row to sanitized column names (keeping raw key lookup fallback)
    const normalizedRows = fetchedRows
      .filter((r) => r && typeof r === 'object')
      .map((rawRow) => {
        const mapped = {};
        const rawEntries = Object.entries(rawRow);
        for (const f of cleanFields) {
          if (Object.prototype.hasOwnProperty.call(rawRow, f.name)) {
            mapped[f.name] = rawRow[f.name];
          } else {
            const found = rawEntries.find(([rk]) => sanitizePgColumnName(rk) === f.name);
            mapped[f.name] = found ? found[1] : null;
          }
        }
        return mapped;
      });

    // Server-side Safety Filter for Incremental mode (in case remote API returned full table)
    let rowsToInsert = normalizedRows;
    if (syncMode === 'incremental' && seqField && effectiveLastKey) {
      rowsToInsert = normalizedRows.filter((r) => compareCursorValues(r[seqField], effectiveLastKey, seqPgType));
    }

    let insertedCount = 0;
    let totalRowsInTable = 0;
    let nextCursorValue = effectiveLastKey;

    if (colNames.length > 0) {
      const client = await pgMdcPool.connect();
      try {
        await client.query('BEGIN');
        if (syncMode === 'replacement') {
          await client.query(`DELETE FROM "${safeTable}"`);
        }
        const quotedCols = colNames.map((c) => `"${c}"`).join(', ');
        const placeholders = colNames.map((_, i) => `$${i + 1}`).join(', ');
        const conflictClause =
          syncMode === 'incremental' && seqField && colNames.includes(seqField)
            ? ` ON CONFLICT ("${seqField}") DO NOTHING`
            : '';
        const insertSql = `INSERT INTO "${safeTable}" (${quotedCols}, "_synced_at") VALUES (${placeholders}, $${colNames.length + 1})${conflictClause}`;

        for (const row of rowsToInsert) {
          const params = cleanFields.map((f) => coerceValueForPgType(row[f.name], f.pgType));
          params.push(now);
          const rIns = await client.query(insertSql, params);
          insertedCount += rIns.rowCount || 0;
          if (syncMode === 'incremental' && seqField && row[seqField] !== null && row[seqField] !== undefined) {
            if (!nextCursorValue || compareCursorValues(row[seqField], nextCursorValue, seqPgType)) {
              nextCursorValue = String(row[seqField]);
            }
          }
        }

        const cntRes = await client.query(`SELECT COUNT(*) AS cnt FROM "${safeTable}"`);
        totalRowsInTable = Number(cntRes.rows[0]?.cnt || 0);
        if (syncMode === 'incremental' && seqField && colNames.includes(seqField)) {
          const maxRes = await client.query(`SELECT MAX("${seqField}") AS max_val FROM "${safeTable}"`);
          if (maxRes.rows[0]?.max_val !== null && maxRes.rows[0]?.max_val !== undefined) {
            nextCursorValue = String(maxRes.rows[0].max_val);
          }
        }
        await client.query('COMMIT');
      } catch (txErr) {
        await client.query('ROLLBACK');
        throw txErr;
      } finally {
        client.release();
      }
    }

    // Mirror latest snapshot into central_dataset_pool so it is immediately ready in Central Pool & Synergy
    const datasetId = sched.dataset_id;
    const datasetName = sched.dataset_name;
    const effectiveAgency = (sched.source_agency || '').trim() || 'API External Ingestion';
    const effectiveWebsite = (sched.source_website || '').trim() || sched.endpoint_url || '';
    const columnsJson = JSON.stringify(cleanFields.map((f) => ({ name: f.name, type: f.pgType })));
    let previewRows = rowsToInsert.slice(0, 300);
    try {
      if (colNames.length > 0) {
        previewRows = (await pgMdcPool.query(`SELECT * FROM "${safeTable}" ORDER BY "_synced_at" DESC LIMIT 300`)).rows;
      }
    } catch {}
    const rawPreviewRows = previewRows.map(stripInternalSyncMetaFromRow);
    const cleansedPreviewRows = buildCleansedApiSnapshotRows(rawPreviewRows);
    const rawDataJson = JSON.stringify(rawPreviewRows);
    const cleansedDataJson = JSON.stringify(cleansedPreviewRows);
    const statusMsg =
      syncMode === 'incremental'
        ? `Incremental: เพิ่มใหม่ +${insertedCount} แถว (รวม ${totalRowsInTable} แถว) • Last Key: ${nextCursorValue || '-'}`
        : `Replacement: ลบของเดิมและนำเข้าใหม่ทั้งหมด ${insertedCount} แถว`;

    await pgMdcPool.query(`
      INSERT INTO central_dataset_pool 
      (id, name, category, domain_id, source_type, source_agency, source_website, row_count, column_count, columns_json, raw_data_json, cleansed_data_json, is_cleansed, is_ready_for_synergy, created_at, updated_at)
      VALUES ($1, $2, 'external_agency', 'unassigned', 'API Service (PostgreSQL)', $3, $4, $5, $6, $7, $8, $9, 1, 1, $10, $11)
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        source_agency = COALESCE(NULLIF(central_dataset_pool.source_agency, ''), EXCLUDED.source_agency),
        source_website = COALESCE(NULLIF(central_dataset_pool.source_website, ''), EXCLUDED.source_website),
        row_count = EXCLUDED.row_count,
        column_count = EXCLUDED.column_count,
        columns_json = EXCLUDED.columns_json,
        raw_data_json = EXCLUDED.raw_data_json,
        cleansed_data_json = EXCLUDED.cleansed_data_json,
        is_cleansed = 1,
        is_ready_for_synergy = 1,
        updated_at = EXCLUDED.updated_at
    `, [datasetId, datasetName, effectiveAgency, effectiveWebsite, totalRowsInTable, colNames.length, columnsJson, rawDataJson, cleansedDataJson, now, now]);

    await pgMdcPool.query(`
      UPDATE api_sync_schedules 
      SET target_table_name = $1, schema_fields_json = $2, last_cursor_value = $3, total_synced_rows = $4, last_run_at = $5, last_status = 'success', last_message = $6, updated_at = $7
      WHERE id = $8
    `, [safeTable, JSON.stringify(cleanFields), nextCursorValue, totalRowsInTable, now, statusMsg, now, sched.id]);

    const logId = `log_${Date.now()}`;
    const logSummary = [
      `ดึงข้อมูลผ่าน API Service (${syncMode.toUpperCase()}) สำเร็จ: ${sched.endpoint_url}`,
      `ตารางปลายทาง PostgreSQL: ${safeTable} (${colNames.length} คอลัมน์)`,
      statusMsg,
      ...(renderedSql ? [`SQL Query ที่ใช้: ${renderedSql}`] : [])
    ];
    await pgMdcPool.query(`
      INSERT INTO dataset_transformation_logs 
      (id, dataset_id, dataset_name, timestamp, triggered_by, log_summary_json, status)
      VALUES ($1, $2, $3, $4, 'api_sync', $5, 'completed')
    `, [logId, datasetId, datasetName, now, JSON.stringify(logSummary)]);

    platformLogEngine.enqueue({
      category: 'etl',
      level: 'INFO',
      action: 'API_SYNC_COMPLETED',
      message: `API Sync (${syncMode.toUpperCase()}) สำเร็จ: ${datasetName} → ตาราง ${safeTable} (${totalRowsInTable} แถว)`,
      actor_id: 'api_scheduler',
      actor_name: 'API Sync Scheduler',
      actor_role: 'system',
      endpoint: sched.endpoint_url || '',
      status_code: 200,
      metadata: { datasetId, datasetName, safeTable, syncMode, insertedCount, totalRowsInTable }
    });

    await sendAdminAlertNotification(
      `🔔 [MDC Dataset Alert] ดึงข้อมูล API (${syncMode}) สำเร็จ: "${datasetName}"`,
      `ตารางปลายทาง: ${safeTable}\n${statusMsg}\nวัน-เวลา: ${now}`
    );

    return {
      success: true,
      targetTableName: safeTable,
      syncMode,
      insertedCount,
      totalRows: totalRowsInTable,
      lastCursorValue: nextCursorValue,
      renderedSql,
      columnCount: colNames.length,
      timestamp: now
    };
  } catch (err) {
    console.error(`[API Scheduler Error] ${sched.dataset_name}:`, err.message);
    platformLogEngine.enqueue({
      category: 'etl',
      level: 'ERROR',
      action: 'API_SYNC_FAILED',
      message: `API Sync ล้มเหลว: ${sched.dataset_name || sched.id} — ${err?.message || err}`,
      actor_id: 'api_scheduler',
      actor_name: 'API Sync Scheduler',
      actor_role: 'system',
      endpoint: sched.endpoint_url || '',
      stack_trace: err?.stack || '',
      metadata: { scheduleId: sched.id, datasetName: sched.dataset_name }
    });
    if (preservePendingOnFail) {
      const pendingMsg = `สร้างตาราง PostgreSQL และ Dataset แล้ว • รอ Sync รอบถัดไป (เชื่อมต่อรอบแรกไม่สำเร็จ: ${err.message})`;
      if (pgMdcPool) {
        await pgMdcPool.query(`
          UPDATE api_sync_schedules 
          SET last_status = 'pending', last_message = $1, updated_at = $2
          WHERE id = $3
        `, [pendingMsg, now, sched.id]);
      }
      return {
        success: false,
        pending: true,
        error: err.message,
        timestamp: now
      };
    }

    const failMsg = `เกิดข้อผิดพลาด: ${err.message}`;
    if (pgMdcPool) {
      await pgMdcPool.query(`
        UPDATE api_sync_schedules 
        SET last_run_at = $1, last_status = 'failed', last_message = $2, updated_at = $3
        WHERE id = $4
      `, [now, failMsg, now, sched.id]);
    }

    await sendAdminAlertNotification(
      `⚠️ [MDC Dataset Alert] ดึงข้อมูล API ล้มเหลว: "${sched.dataset_name}"`,
      `ระบบไม่สามารถดึงข้อมูลตามรอบเวลาได้\nสาเหตุ: ${err.message}\nEndpoint: ${sched.endpoint_url}`
    );

    throw err;
  }
}

// --------------------------------------------------------------------------
// BACKGROUND CRON RUNNER (CHECK SCHEDULES EVERY 60 SECONDS — POSTGRESQL DB-MDC ONLY)
// --------------------------------------------------------------------------
setInterval(async () => {
  try {
    if (!pgMdcPool) return;
    const schedules = (await pgMdcPool.query('SELECT * FROM api_sync_schedules WHERE is_active = 1')).rows;

    if (!schedules || schedules.length === 0) return;

    // Compute current date/time/weekday in Thailand time (Asia/Bangkok, UTC+7)
    const now = new Date();
    const bkkFormatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Bangkok',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'long',
      hour12: false
    });
    const parts = Object.fromEntries(bkkFormatter.formatToParts(now).map((p) => [p.type, p.value]));
    const currentHours = parts.hour === '24' ? '00' : parts.hour;
    const currentMinutes = parts.minute;
    const currentTimeStr = `${currentHours}:${currentMinutes}`;
    const currentDay = (parts.weekday || '').toLowerCase();
    const currentDateStr = `${parts.year}-${parts.month}-${parts.day}`;

    for (const sched of schedules) {
      const schedTime = sched.schedule_time || '02:00';

      if (sched.last_run_at) {
        try {
          const lastRunParts = Object.fromEntries(
            bkkFormatter.formatToParts(new Date(sched.last_run_at)).map((p) => [p.type, p.value])
          );
          const lastDateStr = `${lastRunParts.year}-${lastRunParts.month}-${lastRunParts.day}`;
          const lastTimeStr = `${lastRunParts.hour === '24' ? '00' : lastRunParts.hour}:${lastRunParts.minute}`;
          if (lastDateStr === currentDateStr && lastTimeStr === currentTimeStr) {
            continue;
          }
        } catch {}
      }

      let shouldRun = false;
      if (sched.schedule_type === 'daily') {
        shouldRun = schedTime === currentTimeStr;
      } else if (sched.schedule_type === 'weekly') {
        if (schedTime === currentTimeStr) {
          try {
            const days = JSON.parse(sched.schedule_days_json || '[]');
            if (Array.isArray(days) && days.includes(currentDay)) {
              shouldRun = true;
            }
          } catch {}
        }
      } else if (sched.schedule_type === 'custom_calendar') {
        try {
          const dates = JSON.parse(sched.custom_dates_json || '[]');
          if (Array.isArray(dates)) {
            shouldRun = dates.some((entry) => {
              const str = String(entry || '').trim();
              if (!str.startsWith(currentDateStr)) return false;
              const entryTime =
                str.length >= 16 && (str[10] === 'T' || str[10] === ' ')
                  ? str.slice(11, 16)
                  : schedTime;
              return entryTime === currentTimeStr;
            });
          }
        } catch {}
      }

      if (shouldRun) {
        executeApiSyncJob(sched).catch(() => {});
      }
    }
  } catch (err) {}
}, 60000);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.pdf': 'application/pdf'
};

function requirePostgres(res) {
  if (pgMdcPool) return true;
  res.statusCode = 503;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.end(JSON.stringify({
    ok: false,
    error: 'PostgreSQL (DB-MDC) is not connected. Local SQLite fallback is disabled for 5-step activity data.'
  }));
  return false;
}

const ALLOWED_GRANT_AGENCY_HOSTS = new Set([
  'www.nia.or.th', 'nia.or.th',
  'www.depa.or.th', 'depa.or.th',
  'tedfund.mhesi.go.th',
  'bds.sme.go.th',
  'itap.nstda.or.th',
  'www.thaimediafund.or.th', 'thaimediafund.or.th',
  'www.thaihealth.or.th', 'thaihealth.or.th',
  'www.cea.or.th', 'cea.or.th',
  'ocac.go.th', 'www.ocac.go.th',
  'culturalfund.org', 'www.culturalfund.org',
  'www.eef.or.th', 'eef.or.th',
  'nriis.go.th', 'www.nriis.go.th',
  'www.nrct.go.th', 'nrct.go.th',
  'pmuc.or.th', 'www.pmuc.or.th',
  'pmua.or.th', 'www.pmua.or.th',
  'www.pmu-hr.or.th', 'pmu-hr.or.th',
  'www.arda.or.th', 'arda.or.th',
  'www.tilsna.or.th', 'tilsna.or.th',
  'www.hsri.or.th', 'hsri.or.th',
  'enconfund.go.th', 'www.enconfund.go.th',
  'www.erc.or.th', 'erc.or.th',
  'womenfund.cdd.go.th',
  'www.villagefund.or.th', 'villagefund.or.th'
]);
const GRANT_WEB_CONTEXT_CACHE = new Map();
const GRANT_WEB_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

function extractCleanWebText(html) {
  if (!html || typeof html !== 'string') return { title: '', excerpt: '' };
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const metaDescMatch = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([\s\S]*?)["'][^>]*>/i)
    || html.match(/<meta[^>]+content=["']([\s\S]*?)["'][^>]+name=["']description["'][^>]*>/i);

  const decodeEntities = (str) =>
    str
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/&#(\d+);/g, (_, num) => {
        const code = Number(num);
        return Number.isFinite(code) ? String.fromCharCode(code) : '';
      });

  const title = decodeEntities((titleMatch?.[1] || '').replace(/\s+/g, ' ').trim());
  const metaDesc = decodeEntities((metaDescMatch?.[1] || '').replace(/\s+/g, ' ').trim());

  let bodyText = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|iframe|head)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/(p|div|li|h1|h2|h3|h4|h5|tr|section|article|br)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');

  bodyText = decodeEntities(bodyText)
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length >= 12)
    .join('\n')
    .slice(0, 2800);

  const combined = [
    title ? `หัวข้อเว็บไซต์: ${title}` : '',
    metaDesc ? `คำอธิบายหลักจากเว็บไซต์: ${metaDesc}` : '',
    bodyText ? `เนื้อหาสาระสำคัญจากหน้าเว็บ:\n${bodyText}` : ''
  ]
    .filter(Boolean)
    .join('\n');

  return { title, excerpt: combined.slice(0, 3200) };
}

async function handleApiRequest(req, res, urlObj) {
  const rawPathname = decodeURIComponent(urlObj.pathname);
  const pathname = rawPathname.startsWith('/api/activity/')
    ? rawPathname.replace('/api/activity/', '/api/pilot-postgres/')
    : rawPathname;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  // ==========================================
  // GRANT AGENCY LIVE WEB FETCH ENDPOINT (/api/grant-agency/fetch-context)
  // ==========================================
  if (req.method === 'POST' && pathname === '/api/grant-agency/fetch-context') {
    try {
      const payload = await readJsonBody(req);
      const targetUrlRaw = typeof payload?.url === 'string' ? payload.url.trim() : '';
      let parsedUrl;
      try {
        parsedUrl = new URL(targetUrlRaw);
      } catch {
        res.statusCode = 400;
        res.end(JSON.stringify({ ok: false, fetched: false, error: 'Invalid grant agency URL' }));
        return;
      }

      if (!['http:', 'https:'].includes(parsedUrl.protocol) || !ALLOWED_GRANT_AGENCY_HOSTS.has(parsedUrl.hostname.toLowerCase())) {
        res.statusCode = 403;
        res.end(JSON.stringify({ ok: false, fetched: false, error: 'URL host is not in official grant agency allowlist' }));
        return;
      }

      const cacheKey = parsedUrl.href;
      const cached = GRANT_WEB_CONTEXT_CACHE.get(cacheKey);
      if (cached && Date.now() - cached.cachedAtMs < GRANT_WEB_CACHE_TTL_MS) {
        res.statusCode = 200;
        res.end(JSON.stringify({
          ok: true,
          fetched: true,
          cached: true,
          url: parsedUrl.href,
          title: cached.title,
          excerpt: cached.excerpt,
          fetchedAt: cached.fetchedAt
        }));
        return;
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 7000);
      try {
        const webRes = await fetch(parsedUrl.href, {
          method: 'GET',
          redirect: 'follow',
          signal: controller.signal,
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; MDC-GrantProposalHelper/1.0)',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'th-TH,th;q=0.9,en;q=0.8'
          }
        });
        clearTimeout(timeoutId);

        if (!webRes.ok) {
          res.statusCode = 200;
          res.end(JSON.stringify({
            ok: true,
            fetched: false,
            url: parsedUrl.href,
            reason: `HTTP ${webRes.status}`
          }));
          return;
        }

        const html = await webRes.text();
        const { title, excerpt } = extractCleanWebText(html);
        const looksBlocked = /just a moment|attention required|access denied|enable javascript|cloudflare/i.test(title)
          || excerpt.length < 100;

        if (looksBlocked) {
          res.statusCode = 200;
          res.end(JSON.stringify({
            ok: true,
            fetched: false,
            url: parsedUrl.href,
            reason: 'หน้าเว็บแสดงผลด้วย JavaScript ล้วนหรือจำกัดการเข้าถึงอัตโนมัติ'
          }));
          return;
        }

        const fetchedAt = new Date().toISOString();
        GRANT_WEB_CONTEXT_CACHE.set(cacheKey, {
          title,
          excerpt,
          fetchedAt,
          cachedAtMs: Date.now()
        });

        res.statusCode = 200;
        res.end(JSON.stringify({
          ok: true,
          fetched: true,
          cached: false,
          url: parsedUrl.href,
          title,
          excerpt,
          fetchedAt
        }));
        return;
      } catch (fetchErr) {
        clearTimeout(timeoutId);
        res.statusCode = 200;
        res.end(JSON.stringify({
          ok: true,
          fetched: false,
          url: parsedUrl.href,
          reason: fetchErr?.name === 'AbortError' ? 'หมดเวลาการเชื่อมต่อหน้าเว็บ (timeout)' : (fetchErr?.message || 'ไม่สามารถเชื่อมต่อหน้าเว็บได้')
        }));
        return;
      }
    } catch (err) {
      res.statusCode = 500;
      res.end(JSON.stringify({ ok: false, fetched: false, error: err?.message || 'Internal error' }));
      return;
    }
  }

  // ==========================================
  // TASK PROJECT POSTGRESQL ENDPOINTS (/api/task-project — DB-MDC ONLY)
  // ==========================================
  if (pathname.startsWith('/api/task-project')) {
    if (!requirePostgres(res)) return;

    if (req.method === 'GET' && pathname === '/api/task-project/list') {
      const allRows = (await pgMdcPool.query('SELECT * FROM task_project ORDER BY project_id, phase_no, start_date')).rows;

      const projectMap = {};
      for (const row of allRows) {
        if (!projectMap[row.project_id]) {
          projectMap[row.project_id] = {
            projectId: row.project_id,
            projectName: row.project_name,
            province: row.province,
            organization: row.organization,
            tasks: [],
            totalTasks: 0,
            completedTasks: 0,
            inProgressTasks: 0,
            notStartedTasks: 0,
            overallProgress: 0,
            startDate: row.start_date,
            endDate: row.end_date
          };
        }
        const p = projectMap[row.project_id];
        p.tasks.push(row);
        p.totalTasks++;
        if (row.status === 'เสร็จสิ้น') p.completedTasks++;
        else if (row.status === 'กำลังดำเนินงาน') p.inProgressTasks++;
        else p.notStartedTasks++;

        if (row.start_date < p.startDate) p.startDate = row.start_date;
        if (row.end_date > p.endDate) p.endDate = row.end_date;
      }

      const projects = Object.values(projectMap).map((p) => {
        const sumProg = p.tasks.reduce((sum, t) => sum + (Number(t.progress_percent) || 0), 0);
        p.overallProgress = p.totalTasks > 0 ? Math.round(sumProg / p.totalTasks) : 0;
        return p;
      });

      projects.sort((a, b) => {
        const idxA = CANONICAL_PROJECT_IDS.indexOf(a.projectId);
        const idxB = CANONICAL_PROJECT_IDS.indexOf(b.projectId);
        if (idxA !== -1 && idxB !== -1) return idxA - idxB;
        if (idxA !== -1) return -1;
        if (idxB !== -1) return 1;
        return a.projectName.localeCompare(b.projectName, 'th');
      });

      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, projects, totalTasksCount: allRows.length, dbType: 'postgres', dbName: 'DB-MDC' }));
      return;
    }

    if (req.method === 'GET' && pathname === '/api/task-project/by-project') {
      const projectId = urlObj.searchParams.get('projectId');
      if (!projectId) {
        res.statusCode = 400;
        res.end(JSON.stringify({ ok: false, error: 'Missing projectId' }));
        return;
      }
      const tasks = (
        await pgMdcPool.query('SELECT * FROM task_project WHERE project_id = $1 ORDER BY phase_no, start_date', [projectId])
      ).rows;
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, tasks, dbType: 'postgres', dbName: 'DB-MDC' }));
      return;
    }

    if (req.method === 'POST' && pathname === '/api/task-project/save') {
      const payload = await readJsonBody(req);
      const { projectId, projectName, province, organization, tasks } = payload;
      if (!projectId || !Array.isArray(tasks)) {
        res.statusCode = 400;
        res.end(JSON.stringify({ ok: false, error: 'Invalid payload: missing projectId or tasks' }));
        return;
      }

      const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 16);
      const client = await pgMdcPool.connect();
      try {
        await client.query('BEGIN');
        await client.query('DELETE FROM task_project WHERE project_id = $1', [projectId]);

        for (let i = 0; i < tasks.length; i++) {
          const t = tasks[i];
          const taskId = t.id || `tsk-${projectId}-${i + 1}`;
          await client.query(
            `INSERT INTO task_project (
              id, project_id, project_name, province, organization,
              phase_no, phase_name, task_code, task_name, task_description, deliverable,
              start_date, end_date, duration_days, status, progress_percent,
              responsible_person, dependencies, notes, created_at, updated_at
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)
            ON CONFLICT (id) DO UPDATE SET
              project_name = EXCLUDED.project_name,
              province = EXCLUDED.province,
              organization = EXCLUDED.organization,
              phase_no = EXCLUDED.phase_no,
              phase_name = EXCLUDED.phase_name,
              task_code = EXCLUDED.task_code,
              task_name = EXCLUDED.task_name,
              task_description = EXCLUDED.task_description,
              deliverable = EXCLUDED.deliverable,
              start_date = EXCLUDED.start_date,
              end_date = EXCLUDED.end_date,
              duration_days = EXCLUDED.duration_days,
              status = EXCLUDED.status,
              progress_percent = EXCLUDED.progress_percent,
              responsible_person = EXCLUDED.responsible_person,
              dependencies = EXCLUDED.dependencies,
              notes = EXCLUDED.notes,
              updated_at = EXCLUDED.updated_at`,
            [
              taskId,
              projectId,
              projectName || t.project_name || 'โครงการใหม่',
              province || t.province || 'ส่วนกลาง',
              organization || t.organization || '',
              Number(t.phase_no) || 1,
              t.phase_name || 'ระยะที่ 1',
              t.task_code || `T-${i + 1}`,
              t.task_name || 'กิจกรรม',
              t.task_description || '',
              t.deliverable || '',
              t.start_date || nowStr.slice(0, 10),
              t.end_date || nowStr.slice(0, 10),
              Number(t.duration_days) || 1,
              t.status || 'รอเริ่ม',
              Number(t.progress_percent) || 0,
              t.responsible_person || '',
              t.dependencies || '',
              t.notes || '',
              t.created_at || nowStr,
              nowStr
            ]
          );
        }
        await client.query('COMMIT');
      } catch (txErr) {
        await client.query('ROLLBACK');
        throw txErr;
      } finally {
        client.release();
      }

      try {
        const safeId = projectId.replace(/[^a-zA-Z0-9_-]/g, '_');
        const taskFile = path.resolve(taskRecordsDir, `task_project_${safeId}.json`);
        fs.writeFileSync(
          taskFile,
          JSON.stringify({ projectId, projectName, province, tasks, savedAt: nowStr }, null, 2),
          'utf8'
        );
      } catch {}

      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, projectId, count: tasks.length, dbType: 'postgres', dbName: 'DB-MDC' }));
      return;
    }

    if (req.method === 'POST' && pathname === '/api/task-project/update-progress') {
      const payload = await readJsonBody(req);
      const { updates, meetingId, meetingNotes } = payload;
      if (!Array.isArray(updates)) {
        res.statusCode = 400;
        res.end(JSON.stringify({ ok: false, error: 'Invalid updates array' }));
        return;
      }

      const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 16);
      let count = 0;
      for (const u of updates) {
        if (u.id) {
          await pgMdcPool.query(
            `UPDATE task_project 
             SET status = $1, progress_percent = $2, last_meeting_id = $3, last_meeting_notes = $4, updated_by_meeting_at = $5, updated_at = $6
             WHERE id = $7`,
            [
              u.status || 'กำลังดำเนินงาน',
              Number(u.progress_percent) || 0,
              meetingId || u.last_meeting_id || null,
              meetingNotes || u.last_meeting_notes || null,
              nowStr,
              nowStr,
              u.id
            ]
          );
          count++;
        }
      }

      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, updatedCount: count, dbType: 'postgres', dbName: 'DB-MDC' }));
      return;
    }

    if (req.method === 'POST' && pathname === '/api/task-project/append-tasks') {
      const payload = await readJsonBody(req);
      const { projectId, newTasks, meetingId, meetingNotes } = payload;
      if (!projectId || !Array.isArray(newTasks) || newTasks.length === 0) {
        res.statusCode = 400;
        res.end(JSON.stringify({ ok: false, error: 'Invalid payload: missing projectId or newTasks' }));
        return;
      }

      const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 16);
      let addedCount = 0;
      for (const t of newTasks) {
        const taskId = t.id || `tsk-${projectId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        await pgMdcPool.query(
          `INSERT INTO task_project (
            id, project_id, project_name, province, organization,
            phase_no, phase_name, task_code, task_name, task_description, deliverable,
            start_date, end_date, duration_days, status, progress_percent,
            responsible_person, dependencies, notes, last_meeting_id, last_meeting_notes,
            updated_by_meeting_at, created_at, updated_at
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)
          ON CONFLICT (id) DO NOTHING`,
          [
            taskId,
            projectId,
            t.project_name || 'โครงการ',
            t.province || 'ส่วนกลาง',
            t.organization || '',
            Number(t.phase_no) || 2,
            t.phase_name || `ระยะที่ ${t.phase_no || 2}`,
            t.task_code || `T-${t.phase_no || 2}.x`,
            t.task_name,
            t.task_description || '',
            t.deliverable || 'ผลผลิตตามมติที่ประชุม',
            t.start_date || nowStr.slice(0, 10),
            t.end_date || nowStr.slice(0, 10),
            Number(t.duration_days) || 14,
            t.status || 'รอเริ่ม',
            Number(t.progress_percent) || 0,
            t.responsible_person || 'คณะทำงาน',
            t.dependencies || '-',
            t.notes || (t.reason_added ? `✨ เพิ่มจากมติที่ประชุม: ${t.reason_added}` : '✨ เพิ่มจากมติที่ประชุม'),
            meetingId || null,
            meetingNotes || null,
            nowStr,
            nowStr,
            nowStr
          ]
        );
        addedCount++;
      }

      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, addedCount, dbType: 'postgres', dbName: 'DB-MDC' }));
      return;
    }

    if (req.method === 'DELETE' && pathname === '/api/task-project/delete') {
      const projectId = urlObj.searchParams.get('projectId');
      if (projectId) {
        await pgMdcPool.query('DELETE FROM task_project WHERE project_id = $1', [projectId]);
      }
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, dbType: 'postgres', dbName: 'DB-MDC' }));
      return;
    }
  }

  // ==========================================
  // PMS MEETING REPORT ENDPOINTS (/api/pms-report)
  // ==========================================
  if (pathname.startsWith('/api/pms-report')) {
    if (req.method === 'GET' && pathname === '/api/pms-report/list') {
      const reports = db.prepare('SELECT * FROM pms_meeting_reports ORDER BY meeting_date DESC, created_at DESC').all();
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, reports }));
      return;
    }

    if (req.method === 'GET' && pathname === '/api/pms-report/by-project') {
      const projectId = urlObj.searchParams.get('projectId');
      if (!projectId) {
        res.statusCode = 400;
        res.end(JSON.stringify({ ok: false, error: 'Missing projectId' }));
        return;
      }
      const reports = db.prepare('SELECT * FROM pms_meeting_reports WHERE project_id = ? ORDER BY meeting_date DESC, created_at DESC').all(projectId);
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, reports }));
      return;
    }

    if (req.method === 'POST' && pathname === '/api/pms-report/save') {
      const p = await readJsonBody(req);
      const id = p.id || `REP02-${p.meetingId || Date.now()}`;
      const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 16);

      const stmt = db.prepare(`
        INSERT OR REPLACE INTO pms_meeting_reports (
          id, meeting_id, project_id, project_name, province,
          meeting_date, meeting_topic, reporting_period, executive_summary,
          source_file_name, obstacles_and_risks, corrective_solutions,
          updated_tasks_json, added_tasks_json, directives_json,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      stmt.run(
        id,
        p.meetingId || '',
        p.projectId || '',
        p.projectName || '',
        p.province || '',
        p.meetingDate || nowStr.slice(0, 10),
        p.meetingTopic || '',
        p.reportingPeriod || 'ประจำเดือน',
        p.executiveSummary || '',
        p.sourceFileName || '',
        Array.isArray(p.obstaclesAndRisks) ? JSON.stringify(p.obstaclesAndRisks) : p.obstaclesAndRisks || '[]',
        Array.isArray(p.correctiveSolutions) ? JSON.stringify(p.correctiveSolutions) : p.correctiveSolutions || '[]',
        Array.isArray(p.updatedTasks) ? JSON.stringify(p.updatedTasks) : p.updatedTasks || '[]',
        Array.isArray(p.addedTasks) ? JSON.stringify(p.addedTasks) : p.addedTasks || '[]',
        Array.isArray(p.directives) ? JSON.stringify(p.directives) : p.directives || '[]',
        p.createdAt || nowStr,
        nowStr
      );

      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, id }));
      return;
    }
  }

  // 0. GET /api/activity/sync-status (and /api/pilot-sqlite/sync-status, /api/pilot-postgres/sync-status)
  // Lightweight background sync endpoint strictly backed by PostgreSQL (DB-MDC) with 1:1 province isolation
  if (req.method === 'GET' && (pathname === '/api/pilot-sqlite/sync-status' || pathname === '/api/pilot-postgres/sync-status')) {
    if (!requirePostgres(res)) return;
    const rawProvince = (urlObj.searchParams.get('province') || '').trim();
    const clientProjVer = urlObj.searchParams.get('proj_ver') || '';
    const clientGroupVer = urlObj.searchParams.get('group_ver') || '';
    const clientRegVer = urlObj.searchParams.get('reg_ver') || '';

    const matchProvs = getProvinceMatchList(rawProvince);
    const normCoffeeProv = normalizeActivityProvince(rawProvince);

    try {
      // 1. Projects check (strict 1:1 province)
      let projQuery = "SELECT COUNT(*) AS count, COALESCE(MAX(COALESCE(updated_at, created_at, '')), '') AS max_ts, COALESCE(SUM(community_votes), 0) AS total_votes FROM pilot_hackathon_projects WHERE (is_precheck = 0 OR is_precheck IS NULL) AND id NOT LIKE 'precheck-%'";
      const projParams = [];
      if (matchProvs.length > 0) {
        const pHolders = matchProvs.map((_, i) => `$${i + 1}`).join(', ');
        projQuery += ` AND province IN (${pHolders})`;
        projParams.push(...matchProvs);
      }
      const projVerRes = await pgMdcPool.query(projQuery, projParams);
      const pRow = projVerRes.rows[0] || { count: 0, max_ts: '', total_votes: 0 };
      const serverProjVer = `${pRow.count}_${pRow.max_ts}_${pRow.total_votes}`;

      // 2. Coffee groups check (strict 1:1 province)
      let grpQuery = "SELECT COUNT(*) AS count, COALESCE(MAX(COALESCE(updated_at, created_at, '')), '') AS max_ts, COALESCE(MD5(COALESCE(STRING_AGG(key || ':' || name, '|' ORDER BY order_index, key), '')), '') AS digest FROM pilot_coffee_groups";
      const grpParams = [];
      if (normCoffeeProv) {
        await ensureCoffeeGroupsForProvincePg(pgMdcPool, normCoffeeProv);
        grpQuery += ' WHERE province = $1';
        grpParams.push(normCoffeeProv);
      }
      const groupVerRes = await pgMdcPool.query(grpQuery, grpParams);
      const gRow = groupVerRes.rows[0] || { count: 0, max_ts: '', digest: '' };
      const serverGroupVer = `${gRow.count}_${gRow.max_ts}_${gRow.digest}`;

      // 3. Registrations check (tracks count, latest created_at, and coffee_group assignments via digest)
      let regQuery = "SELECT COUNT(*) AS count, COALESCE(MAX(created_at), '') AS max_ts, COALESCE(MD5(COALESCE(STRING_AGG(id || ':' || COALESCE(coffee_group, ''), '|' ORDER BY id), '')), '') AS digest FROM pilot_agency_registrations";
      const regParams = [];
      if (matchProvs.length > 0) {
        const rHolders = matchProvs.map((_, i) => `$${i + 1}`).join(', ');
        regQuery += ` WHERE province IN (${rHolders})`;
        regParams.push(...matchProvs);
      }
      const regVerRes = await pgMdcPool.query(regQuery, regParams);
      const rRow = regVerRes.rows[0] || { count: 0, max_ts: '', digest: '' };
      const serverRegVer = `${rRow.count}_${rRow.max_ts}_${rRow.digest}`;

      const isProjModified = !clientProjVer || clientProjVer !== serverProjVer;
      const isGroupModified = !clientGroupVer || clientGroupVer !== serverGroupVer;
      const isRegModified = !clientRegVer || clientRegVer !== serverRegVer;

      if (!isProjModified && !isGroupModified && !isRegModified) {
        res.statusCode = 200;
        res.end(JSON.stringify({
          ok: true,
          modified: false,
          serverTime: new Date().toISOString(),
          projVer: serverProjVer,
          groupVer: serverGroupVer,
          regVer: serverRegVer,
          dbType: 'postgres',
          dbName: 'DB-MDC'
        }));
        return;
      }

      const changed = [];
      let projectsData = null;
      let groupsData = null;
      let agenciesData = null;

      if (isProjModified) {
        changed.push('projects');
        let fullPQuery = "SELECT * FROM pilot_hackathon_projects WHERE (is_precheck = 0 OR is_precheck IS NULL) AND id NOT LIKE 'precheck-%'";
        const fullPParams = [];
        if (matchProvs.length > 0) {
          const pHolders = matchProvs.map((_, i) => `$${i + 1}`).join(', ');
          fullPQuery += ` AND province IN (${pHolders})`;
          fullPParams.push(...matchProvs);
        }
        fullPQuery += ' ORDER BY created_at DESC';
        const pFullRes = await pgMdcPool.query(fullPQuery, fullPParams);
        projectsData = pFullRes.rows.map((r) => ({
          id: r.id,
          province: r.province,
          groupKey: r.group_key,
          groupName: r.group_name,
          projectName: r.project_name,
          targetMoralVirtue: r.target_moral_virtue,
          targetAudience: r.target_audience,
          targetArea: r.target_area,
          proposalDetails: r.proposal_details,
          activityPlan: r.activity_plan,
          behavioralKpi: r.behavioral_kpi,
          proposerName: r.proposer_name,
          proposerAgency: r.proposer_agency,
          proposerPosition: r.proposer_position || '',
          proposerLevel: r.proposer_level,
          challengeTopic: r.challenge_topic,
          evaluatedCriteriaVirtues: r.evaluated_criteria_virtues_json ? JSON.parse(r.evaluated_criteria_virtues_json) : [],
          aiScore: Number(r.ai_score),
          aiScoreBreakdown: r.ai_score_breakdown_json ? JSON.parse(r.ai_score_breakdown_json) : { alignment: 0, feasibility: 0, innovation: 0, participation: 0 },
          aiRecommendations: r.ai_recommendations,
          communityVotes: Number(r.community_votes || 0),
          isPrecheck: Boolean(r.is_precheck),
          createdAt: r.created_at
        }));
      }

      if (isGroupModified) {
        changed.push('coffee_groups');
        let gFullQuery = 'SELECT * FROM pilot_coffee_groups';
        const gFullParams = [];
        if (normCoffeeProv) {
          gFullQuery += ' WHERE province = $1';
          gFullParams.push(normCoffeeProv);
        }
        gFullQuery += ' ORDER BY order_index ASC, created_at ASC';
        const gRowsRes = await pgMdcPool.query(gFullQuery, gFullParams);
        groupsData = gRowsRes.rows.map((r) => ({
          province: r.province,
          key: r.key,
          name: r.name,
          bgImage: r.bg_image,
          themeColor: r.theme_color,
          accentBg: r.accent_bg,
          isCustom: Boolean(r.is_custom),
          orderIndex: r.order_index
        }));
      }

      if (isRegModified) {
        changed.push('registrations');
        let fullRQuery = 'SELECT * FROM pilot_agency_registrations';
        const fullRParams = [];
        if (matchProvs.length > 0) {
          const rHolders = matchProvs.map((_, i) => `$${i + 1}`).join(', ');
          fullRQuery += ` WHERE province IN (${rHolders})`;
          fullRParams.push(...matchProvs);
        }
        fullRQuery += ' ORDER BY created_at DESC';
        const rFullRes = await pgMdcPool.query(fullRQuery, fullRParams);
        agenciesData = rFullRes.rows;
      }

      res.statusCode = 200;
      res.end(JSON.stringify({
        ok: true,
        modified: true,
        changed,
        projects: projectsData,
        groups: groupsData,
        agencies: agenciesData,
        serverTime: new Date().toISOString(),
        projVer: serverProjVer,
        groupVer: serverGroupVer,
        regVer: serverRegVer,
        dbType: 'postgres',
        dbName: 'DB-MDC'
      }));
      return;
    } catch (err) {
      console.error('[Sync Status Error]:', err);
      res.statusCode = 500;
      res.end(JSON.stringify({ ok: false, error: err?.message || 'Sync status check failed' }));
      return;
    }
  }

  // 1. GET /api/activity/state (and /api/pilot-sqlite/state, /api/pilot-postgres/state)
  if (req.method === 'GET' && (pathname === '/api/pilot-sqlite/state' || pathname === '/api/pilot-postgres/state')) {
    if (!requirePostgres(res)) return;
    const rawProvince = (urlObj.searchParams.get('province') || '').trim();
    const provList = rawProvince ? getProvinceMatchList(rawProvince) : null;
    const normProv = normalizeActivityProvince(rawProvince) || 'พระนครศรีอยุธยา';

    let agencies = [];
    let lessonsPolicies = [];
    let coffeeGroupsRows = [];
    let projectRows = [];

    await ensureCoffeeGroupsForProvincePg(pgMdcPool, normProv);

    if (provList && provList.length > 0) {
      const pList = provList.map((_, i) => `$${i + 1}`).join(', ');
      const [agRes, lpRes, cgRes, prRes] = await Promise.all([
        pgMdcPool.query(`SELECT * FROM pilot_agency_registrations WHERE province IN (${pList}) ORDER BY created_at DESC`, provList),
        pgMdcPool.query(`SELECT * FROM pilot_lessons_and_policies WHERE province IN (${pList}) ORDER BY updated_at DESC`, provList),
        pgMdcPool.query(`SELECT * FROM pilot_coffee_groups WHERE province = $1 ORDER BY order_index ASC, created_at ASC`, [normProv]),
        pgMdcPool.query(`SELECT * FROM pilot_hackathon_projects WHERE province IN (${pList}) AND (is_precheck = 0 OR is_precheck IS NULL) AND id NOT LIKE 'precheck-%' ORDER BY created_at DESC`, provList)
      ]);
      agencies = agRes.rows;
      lessonsPolicies = lpRes.rows;
      coffeeGroupsRows = cgRes.rows;
      projectRows = prRes.rows;
    } else {
      const [agRes, lpRes, cgRes, prRes] = await Promise.all([
        pgMdcPool.query('SELECT * FROM pilot_agency_registrations ORDER BY created_at DESC'),
        pgMdcPool.query('SELECT * FROM pilot_lessons_and_policies ORDER BY updated_at DESC'),
        pgMdcPool.query('SELECT * FROM pilot_coffee_groups ORDER BY province ASC, order_index ASC, created_at ASC'),
        pgMdcPool.query("SELECT * FROM pilot_hackathon_projects WHERE (is_precheck = 0 OR is_precheck IS NULL) AND id NOT LIKE 'precheck-%' ORDER BY created_at DESC")
      ]);
      agencies = agRes.rows;
      lessonsPolicies = lpRes.rows;
      coffeeGroupsRows = cgRes.rows;
      projectRows = prRes.rows;
    }

    const coffeeGroups = coffeeGroupsRows.map((r) => ({
      province: r.province,
      key: r.key,
      name: r.name,
      bgImage: r.bg_image,
      themeColor: r.theme_color,
      accentBg: r.accent_bg,
      isCustom: Boolean(r.is_custom),
      orderIndex: r.order_index
    }));

    const submittedProjects = projectRows.map((r) => ({
      id: r.id,
      province: r.province,
      groupKey: r.group_key,
      groupName: r.group_name,
      projectName: r.project_name,
      targetMoralVirtue: r.target_moral_virtue,
      targetAudience: r.target_audience,
      targetArea: r.target_area,
      proposalDetails: r.proposal_details,
      activityPlan: r.activity_plan,
      behavioralKpi: r.behavioral_kpi,
      proposerName: r.proposer_name,
      proposerAgency: r.proposer_agency,
      proposerPosition: r.proposer_position || '',
      proposerLevel: r.proposer_level,
      challengeTopic: r.challenge_topic,
      evaluatedCriteriaVirtues: r.evaluated_criteria_virtues_json ? JSON.parse(r.evaluated_criteria_virtues_json) : [],
      aiScore: Number(r.ai_score),
      aiScoreBreakdown: r.ai_score_breakdown_json ? JSON.parse(r.ai_score_breakdown_json) : { alignment: 0, feasibility: 0, innovation: 0, participation: 0 },
      aiRecommendations: r.ai_recommendations,
      communityVotes: Number(r.community_votes || 0),
      isPrecheck: Boolean(r.is_precheck),
      createdAt: r.created_at
    }));

    const agDigest = agencies.map((a) => `${a.id}:${a.coffee_group || ''}`).join(',');
    const cgDigest = coffeeGroupsRows.map((g) => `${g.key}:${g.name}:${g.updated_at || ''}`).join(',');
    const prDigest = projectRows.map((p) => `${p.id}:${p.updated_at || p.created_at || ''}:${p.community_votes || 0}`).join(',');
    const revision = `${agencies.length}|${coffeeGroups.length}|${submittedProjects.length}|${agDigest.slice(0, 120)}|${cgDigest.slice(0, 120)}|${prDigest.slice(0, 120)}`;
    const syncTimestamp = new Date().toISOString();

    res.statusCode = 200;
    res.end(
      JSON.stringify({
        ok: true,
        dbType: 'postgres',
        dbName: 'DB-MDC',
        dbPath: 'PostgreSQL 16 (DB-MDC)',
        recordsDir: 'data/pilot_records/',
        revision,
        syncTimestamp,
        agencies,
        lessonsPolicies,
        coffeeGroups,
        submittedProjects
      })
    );
    return;
  }

  // 2. POST /api/activity/register-agency (PostgreSQL DB-MDC only)
  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/register-agency' || pathname === '/api/pilot-postgres/register-agency')) {
    if (!requirePostgres(res)) return;
    const payload = await readJsonBody(req);
    const id = payload.id || `reg-${Date.now()}`;
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 16);

    const firstName = (payload.first_name || (payload.coordinator_name ? payload.coordinator_name.trim().split(/\s+/)[0] : '')).trim();
    const lastName = (payload.last_name || (payload.coordinator_name ? payload.coordinator_name.trim().split(/\s+/).slice(1).join(' ') : '')).trim();
    const pos = (payload.position || (payload.participant_role ? payload.participant_role.replace(/\(.*\)/, '').trim() : 'ผู้ร่วมกิจกรรม')).trim();
    const level = payload.participant_level || (payload.participant_role?.includes('นโยบาย') ? 'policy' : payload.participant_role?.includes('ประชาชน') ? 'citizen' : 'practitioner');
    const phone = (payload.phone || '').trim();
    const email = (payload.email || '').trim();
    const coffeeGroup = payload.coffee_group || 'mocha';
    const coordName = payload.coordinator_name || [firstName, lastName].filter(Boolean).join(' ');
    const roleStr = payload.participant_role || `${pos} (${level === 'policy' ? 'ระดับนโยบาย' : level === 'practitioner' ? 'ระดับผู้ปฏิบัติการ' : 'ระดับประชาชน'})`;
    const contactStr = payload.contact_info || [phone, email].filter(Boolean).join(' / ');
    const normProv = normalizeActivityProvince(payload.province) || 'พระนครศรีอยุธยา';

    const params = [
      id,
      normProv,
      payload.region || 'ภาคกลาง',
      payload.agency_name || '',
      payload.agency_type || 'ภาครัฐ',
      firstName,
      lastName,
      pos,
      level,
      coordName,
      roleStr,
      payload.district || '',
      payload.subdistrict || '',
      phone,
      email,
      contactStr,
      coffeeGroup,
      payload.trial_project_name || '',
      payload.trial_project_summary || '',
      payload.activity_date || nowStr.slice(0, 10),
      payload.synergy_topic || '',
      JSON.stringify(payload.uploaded_files || []),
      payload.extracted_data_preview || '',
      payload.created_at || nowStr
    ];

    await pgMdcPool.query(`
      INSERT INTO pilot_agency_registrations (
        id, province, region, agency_name, agency_type,
        first_name, last_name, position, participant_level,
        coordinator_name, participant_role, district, subdistrict,
        phone, email, contact_info, coffee_group,
        trial_project_name, trial_project_summary, activity_date, synergy_topic,
        uploaded_files_json, extracted_data_preview, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24)
      ON CONFLICT (id) DO UPDATE SET
        province = EXCLUDED.province,
        region = EXCLUDED.region,
        agency_name = EXCLUDED.agency_name,
        agency_type = EXCLUDED.agency_type,
        first_name = EXCLUDED.first_name,
        last_name = EXCLUDED.last_name,
        position = EXCLUDED.position,
        participant_level = EXCLUDED.participant_level,
        coordinator_name = EXCLUDED.coordinator_name,
        participant_role = EXCLUDED.participant_role,
        district = EXCLUDED.district,
        subdistrict = EXCLUDED.subdistrict,
        phone = EXCLUDED.phone,
        email = EXCLUDED.email,
        contact_info = EXCLUDED.contact_info,
        coffee_group = EXCLUDED.coffee_group,
        trial_project_name = EXCLUDED.trial_project_name,
        trial_project_summary = EXCLUDED.trial_project_summary,
        activity_date = EXCLUDED.activity_date,
        synergy_topic = EXCLUDED.synergy_topic,
        uploaded_files_json = EXCLUDED.uploaded_files_json,
        extracted_data_preview = EXCLUDED.extracted_data_preview,
        created_at = EXCLUDED.created_at
    `, params);

    const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '_');
    const agencyFilePath = path.resolve(recordsDir, `agency_${safeId}.json`);
    try {
      fs.writeFileSync(
        agencyFilePath,
        JSON.stringify({ id, ...payload, province: normProv, savedAt: nowStr, db: 'DB-MDC' }, null, 2),
        'utf8'
      );
    } catch {}

    res.statusCode = 200;
    res.end(
      JSON.stringify({
        ok: true,
        id,
        savedFilePath: `data/pilot_records/agency_${safeId}.json`,
        dbType: 'postgres',
        dbName: 'DB-MDC',
        dbPath: 'PostgreSQL 16 (DB-MDC)'
      })
    );
    return;
  }

  // 2.1 POST /api/activity/update-registration-group (Persist Step 2 coffee group selection to PostgreSQL DB-MDC)
  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/update-registration-group' || pathname === '/api/pilot-postgres/update-registration-group')) {
    if (!requirePostgres(res)) return;
    try {
      const payload = await readJsonBody(req);
      const id = String(payload.id || '').trim();
      const coffeeGroup = String(payload.coffeeGroup || payload.coffee_group || '').trim();
      const rawProvince = String(payload.province || '').trim();
      const fullName = String(payload.fullName || payload.coordinator_name || '').trim();
      const synergyTopic = payload.synergyTopic !== undefined
        ? String(payload.synergyTopic)
        : `กิจกรรม Hackathon คุณธรรม 4 ภาค (กลุ่มกาแฟ: ${coffeeGroup})`;

      if (!coffeeGroup) {
        res.statusCode = 400;
        res.end(JSON.stringify({ ok: false, error: 'Missing coffeeGroup' }));
        return;
      }

      const matchProvs = getProvinceMatchList(rawProvince);
      let updatedId = null;

      if (id) {
        const upRes = await pgMdcPool.query(
          `UPDATE pilot_agency_registrations
           SET coffee_group = $1, synergy_topic = $2
           WHERE id = $3
           RETURNING id`,
          [coffeeGroup, synergyTopic, id]
        );
        updatedId = upRes.rows[0]?.id || null;
      }

      if (!updatedId && fullName && matchProvs.length > 0) {
        const pList = matchProvs.map((_, i) => `$${i + 2}`).join(', ');
        const findRes = await pgMdcPool.query(
          `SELECT id FROM pilot_agency_registrations
           WHERE province IN (${pList})
             AND LOWER(TRIM(COALESCE(coordinator_name, ''))) = LOWER(TRIM($1))
           ORDER BY created_at DESC LIMIT 1`,
          [fullName, ...matchProvs]
        );
        const foundId = findRes.rows[0]?.id;
        if (foundId) {
          await pgMdcPool.query(
            `UPDATE pilot_agency_registrations SET coffee_group = $1, synergy_topic = $2 WHERE id = $3`,
            [coffeeGroup, synergyTopic, foundId]
          );
          updatedId = foundId;
        }
      }

      let agencies = [];
      if (matchProvs.length > 0) {
        const pList = matchProvs.map((_, i) => `$${i + 1}`).join(', ');
        agencies = (await pgMdcPool.query(
          `SELECT * FROM pilot_agency_registrations WHERE province IN (${pList}) ORDER BY created_at DESC`,
          matchProvs
        )).rows;
      }

      res.statusCode = 200;
      res.end(JSON.stringify({
        ok: true,
        updatedId,
        coffeeGroup,
        agencies,
        dbType: 'postgres',
        dbName: 'DB-MDC',
        dbPath: 'PostgreSQL 16 (DB-MDC)'
      }));
      return;
    } catch (err) {
      res.statusCode = 500;
      res.end(JSON.stringify({ ok: false, error: err?.message || 'Failed to update coffee group for participant' }));
      return;
    }
  }

  // 3. POST /api/pilot-sqlite/save-lesson-policy
  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/save-lesson-policy' || pathname === '/api/pilot-postgres/save-lesson-policy')) {
    const payload = await readJsonBody(req);
    const id = payload.id || `lp-${Date.now()}`;
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 16);
    const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '_');
    const relFilePath = `data/pilot_records/pilot_lesson_policy_${safeId}.json`;
    const relMdPath = `data/pilot_records/pilot_lesson_policy_${safeId}.md`;
    const absJsonPath = path.resolve(recordsDir, `pilot_lesson_policy_${safeId}.json`);
    const absMdPath = path.resolve(recordsDir, `pilot_lesson_policy_${safeId}.md`);

    const normProv = normalizeActivityProvince(payload.province) || 'พระนครศรีอยุธยา';
    const params = [
      id,
      normProv,
      payload.region || '',
      payload.activity_date || nowStr.slice(0, 10),
      JSON.stringify(payload.selected_project_ids || []),
      JSON.stringify(payload.selected_project_names || []),
      payload.summary_file_name || '',
      payload.raw_activity_summary || '',
      payload.lesson_learned_text || '',
      JSON.stringify(payload.lesson_structured || {}),
      payload.policy_prompt || '',
      payload.generated_policy_text || '',
      JSON.stringify(payload.policy_structured || {}),
      `${relFilePath} | ${relMdPath}`,
      nowStr
    ];

    if (!requirePostgres(res)) return;

    await pgMdcPool.query(`
      INSERT INTO pilot_lessons_and_policies (
        id, province, region, activity_date, selected_project_ids_json, selected_project_names_json,
        summary_file_name, raw_activity_summary, lesson_learned_text, lesson_structured_json,
        policy_prompt, generated_policy_text, policy_structured_json, saved_file_path, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
      ON CONFLICT (id) DO UPDATE SET
        province = EXCLUDED.province,
        region = EXCLUDED.region,
        activity_date = EXCLUDED.activity_date,
        selected_project_ids_json = EXCLUDED.selected_project_ids_json,
        selected_project_names_json = EXCLUDED.selected_project_names_json,
        summary_file_name = EXCLUDED.summary_file_name,
        raw_activity_summary = EXCLUDED.raw_activity_summary,
        lesson_learned_text = EXCLUDED.lesson_learned_text,
        lesson_structured_json = EXCLUDED.lesson_structured_json,
        policy_prompt = EXCLUDED.policy_prompt,
        generated_policy_text = EXCLUDED.generated_policy_text,
        policy_structured_json = EXCLUDED.policy_structured_json,
        saved_file_path = EXCLUDED.saved_file_path,
        updated_at = EXCLUDED.updated_at
    `, params);

    try {
      const fileRecord = {
        id,
        province: normProv,
        region: payload.region,
        activity_date: payload.activity_date,
        selected_project_names: payload.selected_project_names || [],
        summary_file_name: payload.summary_file_name || '',
        lesson_learned_text: payload.lesson_learned_text || '',
        lesson_structured: payload.lesson_structured || {},
        policy_prompt: payload.policy_prompt || '',
        generated_policy_text: payload.generated_policy_text || '',
        policy_structured: payload.policy_structured || {},
        db: 'DB-MDC',
        updated_at: nowStr
      };
      fs.writeFileSync(absJsonPath, JSON.stringify(fileRecord, null, 2), 'utf8');

      const mdContent = [
        `# รายงานการถอดบทเรียนและข้อเสนอนโยบาย: กิจกรรมนำร่องจังหวัด${normProv || ''}`,
        `- **รหัสรายการ:** ${id}`,
        `- **จังหวัดนำร่อง:** ${normProv || ''} (${payload.region || ''})`,
        `- **วันที่จัดกิจกรรม:** ${payload.activity_date || nowStr.slice(0, 10)}`,
        `- **โครงการที่ทดลองสร้างในกิจกรรม:** ${(payload.selected_project_names || []).join(', ') || '-'}`,
        `- **ไฟล์สรุปกิจกรรม:** ${payload.summary_file_name || '-'}`,
        `- **บันทึกเมื่อ:** ${nowStr}`,
        ``,
        `---`,
        ``,
        `## 1. ผลการถอดบทเรียน (Lesson Learned)`,
        payload.lesson_learned_text || '-',
        ``,
        `---`,
        ``,
        `## 2. Prompt สำหรับสร้างนโยบาย (Policy Generation Prompt)`,
        payload.policy_prompt || '-',
        ``,
        `## 3. ข้อเสนอนโยบายจาก AI (Generated Policy Recommendations)`,
        payload.generated_policy_text || '- (ยังไม่ได้กด Generate นโยบาย)'
      ].join('\n');
      fs.writeFileSync(absMdPath, mdContent, 'utf8');
    } catch {}

    res.statusCode = 200;
    res.end(
      JSON.stringify({
        ok: true,
        id,
        updated_at: nowStr,
        savedFilePath: `${relFilePath} | ${relMdPath}`,
        dbType: 'postgres',
        dbName: 'DB-MDC',
        dbPath: 'PostgreSQL 16 (DB-MDC)'
      })
    );
    return;
  }

  // 4. DELETE /api/activity/agency (PostgreSQL DB-MDC only)
  if (req.method === 'DELETE' && (pathname === '/api/pilot-sqlite/agency' || pathname === '/api/pilot-postgres/agency')) {
    if (!requirePostgres(res)) return;
    const id = urlObj.searchParams.get('id');
    if (id) {
      await pgMdcPool.query('DELETE FROM pilot_agency_registrations WHERE id = $1', [id]);
    }
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, dbType: 'postgres', dbName: 'DB-MDC' }));
    return;
  }

  // 5. DELETE /api/activity/lesson-policy (PostgreSQL DB-MDC only)
  if (req.method === 'DELETE' && (pathname === '/api/pilot-sqlite/lesson-policy' || pathname === '/api/pilot-postgres/lesson-policy')) {
    if (!requirePostgres(res)) return;
    const id = urlObj.searchParams.get('id');
    if (id) {
      await pgMdcPool.query('DELETE FROM pilot_lessons_and_policies WHERE id = $1', [id]);
    }
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, dbType: 'postgres', dbName: 'DB-MDC' }));
    return;
  }

  // 5.1 GET /api/activity/hackathon-criteria (PostgreSQL DB-MDC only)
  if (req.method === 'GET' && (pathname === '/api/pilot-sqlite/hackathon-criteria' || pathname === '/api/pilot-postgres/hackathon-criteria')) {
    if (!requirePostgres(res)) return;
    const rawProv = (urlObj.searchParams.get('province') || '').trim();
    const matchProvs = rawProv ? getProvinceMatchList(rawProv) : [];
    let row = null;
    if (matchProvs.length > 0) {
      const pList = matchProvs.map((_, i) => `$${i + 1}`).join(', ');
      const qRes = await pgMdcPool.query(
        `SELECT * FROM pilot_hackathon_criteria 
         WHERE is_active = 1 AND (province IN (${pList}) OR province = 'ส่วนกลาง') 
         ORDER BY CASE WHEN province IN (${pList}) THEN 0 ELSE 1 END, updated_at DESC LIMIT 1`,
        matchProvs
      );
      row = qRes.rows[0] || null;
    }
    if (!row) {
      const qRes2 = await pgMdcPool.query('SELECT * FROM pilot_hackathon_criteria WHERE is_active = 1 ORDER BY updated_at DESC LIMIT 1');
      row = qRes2.rows[0] || null;
    }
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, data: row || null, dbType: 'postgres', dbName: 'DB-MDC', dbPath: 'PostgreSQL 16 (DB-MDC)' }));
    return;
  }

  // 5.2 POST /api/activity/hackathon-criteria (PostgreSQL DB-MDC only)
  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/hackathon-criteria' || pathname === '/api/pilot-postgres/hackathon-criteria')) {
    if (!requirePostgres(res)) return;
    const body = await readJsonBody(req);
    const id = body.id || `crit-${Date.now()}`;
    const province = normalizeActivityProvince(body.province) || 'ส่วนกลาง';
    const now = new Date().toISOString();
    const sourceFilesJson = typeof body.sourceFilesJson === 'string' ? body.sourceFilesJson : JSON.stringify(body.sourceFiles || []);
    const aiAgentSkillText = body.aiAgentSkillText || '';
    const rubricJson = typeof body.rubricJson === 'string' ? body.rubricJson : JSON.stringify(body.rubric || []);
    const promptSkill = body.promptSkill || '';
    const promptRubric = body.promptRubric || '';

    if (body.setLatestActive !== false) {
      const matchProvs = getProvinceMatchList(province);
      const pList = matchProvs.map((_, i) => `$${i + 1}`).join(', ');
      await pgMdcPool.query(`UPDATE pilot_hackathon_criteria SET is_active = 0 WHERE province IN (${pList})`, matchProvs);
    }
    await pgMdcPool.query(`
      INSERT INTO pilot_hackathon_criteria 
      (id, province, created_at, updated_at, source_files_json, ai_agent_skill_text, rubric_json, prompt_skill, prompt_rubric, is_active)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 1)
      ON CONFLICT (id) DO UPDATE SET
        province = EXCLUDED.province,
        updated_at = EXCLUDED.updated_at,
        source_files_json = EXCLUDED.source_files_json,
        ai_agent_skill_text = EXCLUDED.ai_agent_skill_text,
        rubric_json = EXCLUDED.rubric_json,
        prompt_skill = EXCLUDED.prompt_skill,
        prompt_rubric = EXCLUDED.prompt_rubric,
        is_active = 1
    `, [id, province, body.createdAt || now, now, sourceFilesJson, aiAgentSkillText, rubricJson, promptSkill, promptRubric]);

    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, id, dbType: 'postgres', dbName: 'DB-MDC', dbPath: 'PostgreSQL 16 (DB-MDC)', updatedAt: now }));
    return;
  }

  // 5.2.1 GET /api/activity/criteria-virtues (PostgreSQL DB-MDC only)
  if (req.method === 'GET' && (pathname === '/api/pilot-sqlite/criteria-virtues' || pathname === '/api/pilot-postgres/criteria-virtues')) {
    if (!requirePostgres(res)) return;
    const rawProv = urlObj.searchParams.get('province') || 'ส่วนกลาง';
    const province = normalizeActivityProvince(rawProv) || 'ส่วนกลาง';
    const defaultWeaknessMap = {
      'พระนครศรีอยุธยา': ['พอเพียง'],
      'อยุธยา': ['พอเพียง'],
      'ระยอง': ['พอเพียง'],
      'กาฬสินธุ์': ['สุจริต'],
      'อุดรธานี': ['สุจริต'],
      'หนองคาย': ['สุจริต'],
      'น่าน': ['กตัญญู'],
      'ลำปาง': ['กตัญญู'],
      'สุราษฎร์ธานี': ['จิตอาสา'],
      'พังงา': ['จิตอาสา']
    };

    const matchProvs = getProvinceMatchList(rawProv);
    const pList = matchProvs.map((_, i) => `$${i + 1}`).join(', ');
    let rowRes = await pgMdcPool.query(`SELECT * FROM pilot_criteria_selected_virtues WHERE province IN (${pList}) ORDER BY updated_at DESC LIMIT 1`, matchProvs);
    let row = rowRes.rows[0];
    if (!row) {
      let fallbackRes = await pgMdcPool.query('SELECT * FROM pilot_criteria_selected_virtues WHERE province = $1', ['ส่วนกลาง']);
      row = fallbackRes.rows[0];
    }
    let virtues = defaultWeaknessMap[province] || ['พอเพียง'];
    if (row && row.selected_virtues_json) {
      try {
        const parsed = JSON.parse(row.selected_virtues_json);
        if (Array.isArray(parsed) && parsed.length > 0) virtues = parsed;
      } catch {}
    }
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, province, virtues, dbType: 'postgres', dbName: 'DB-MDC', updatedAt: row?.updated_at || null }));
    return;
  }

  // 5.2.2 POST /api/activity/criteria-virtues (PostgreSQL DB-MDC only)
  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/criteria-virtues' || pathname === '/api/pilot-postgres/criteria-virtues')) {
    if (!requirePostgres(res)) return;
    const body = await readJsonBody(req);
    const province = normalizeActivityProvince(body.province) || 'ส่วนกลาง';
    const defaultWeaknessMap = {
      'พระนครศรีอยุธยา': ['พอเพียง'],
      'อยุธยา': ['พอเพียง'],
      'ระยอง': ['พอเพียง'],
      'กาฬสินธุ์': ['สุจริต'],
      'อุดรธานี': ['สุจริต'],
      'หนองคาย': ['สุจริต'],
      'น่าน': ['กตัญญู'],
      'ลำปาง': ['กตัญญู'],
      'สุราษฎร์ธานี': ['จิตอาสา'],
      'พังงา': ['จิตอาสา']
    };
    const defaultFallback = defaultWeaknessMap[province] || ['พอเพียง'];
    const virtues = Array.isArray(body.virtues) && body.virtues.length > 0
      ? body.virtues
      : defaultFallback;
    const now = new Date().toISOString();

    await pgMdcPool.query(`
      INSERT INTO pilot_criteria_selected_virtues (province, selected_virtues_json, updated_at)
      VALUES ($1, $2, $3)
      ON CONFLICT (province) DO UPDATE SET
        selected_virtues_json = EXCLUDED.selected_virtues_json,
        updated_at = EXCLUDED.updated_at
    `, [province, JSON.stringify(virtues), now]);

    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, province, virtues, dbType: 'postgres', dbName: 'DB-MDC', updatedAt: now }));
    return;
  }

  // 5.2.3 GET /api/pilot-sqlite/ai-config (PostgreSQL DB-MDC ONLY)
  if (req.method === 'GET' && (pathname === '/api/pilot-sqlite/ai-config' || pathname === '/api/pilot-postgres/ai-config')) {
    if (!requirePostgres(res)) return;
    try {
      let row = (await pgMdcPool.query('SELECT * FROM pilot_ai_config WHERE id = $1', ['default'])).rows[0];
        if (!row && fs.existsSync(aiConfigFile)) {
          try {
            const fileData = JSON.parse(fs.readFileSync(aiConfigFile, 'utf8'));
            if (fileData && fileData.apiKey) {
              const now = new Date().toISOString();
              await pgMdcPool.query(`
                INSERT INTO pilot_ai_config (id, api_key, model, system_prompt, generator_prompt, updated_at)
                VALUES ($1, $2, $3, $4, $5, $6)
                ON CONFLICT (id) DO UPDATE SET
                  api_key = EXCLUDED.api_key,
                  model = EXCLUDED.model,
                  system_prompt = EXCLUDED.system_prompt,
                  generator_prompt = EXCLUDED.generator_prompt,
                  updated_at = EXCLUDED.updated_at
              `, ['default', fileData.apiKey, fileData.model || 'openai/gpt-4o-mini', fileData.systemPrompt || '', fileData.generatorPrompt || '', now]);
              row = {
                id: 'default',
                api_key: fileData.apiKey,
                model: fileData.model || 'openai/gpt-4o-mini',
                system_prompt: fileData.systemPrompt || '',
                generator_prompt: fileData.generatorPrompt || '',
                updated_at: now
              };
            }
          } catch {}
        }

        if (row && row.api_key) {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({
            ok: true,
            isConfigured: true,
            apiKey: row.api_key,
            model: row.model || 'openai/gpt-4o-mini',
            systemPrompt: row.system_prompt || '',
            generatorPrompt: row.generator_prompt || '',
            updatedAt: row.updated_at,
            dbType: 'postgres',
            dbName: 'DB-MDC'
          }));
          return;
        }

        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({
          ok: true,
          isConfigured: false,
          apiKey: '',
          model: 'openai/gpt-4o-mini',
          systemPrompt: '',
          generatorPrompt: '',
          updatedAt: null,
          dbType: 'postgres',
          dbName: 'DB-MDC'
        }));
        return;
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err?.message || 'Failed to read AI config' }));
      return;
    }
  }

  // 5.2.4 POST /api/pilot-sqlite/ai-config (PostgreSQL DB-MDC ONLY)
  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/ai-config' || pathname === '/api/pilot-postgres/ai-config')) {
    if (!requirePostgres(res)) return;
    try {
      const body = await readJsonBody(req);
      const apiKey = (body.apiKey || '').trim().replace(/^["']|["']$/g, '');
      const model = (body.model || 'openai/gpt-4o-mini').trim();
      const systemPrompt = (body.systemPrompt || '').trim();
      const generatorPrompt = (body.generatorPrompt || '').trim();
      const now = new Date().toISOString();

      await pgMdcPool.query(`
        INSERT INTO pilot_ai_config (id, api_key, model, system_prompt, generator_prompt, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (id) DO UPDATE SET
          api_key = EXCLUDED.api_key,
          model = EXCLUDED.model,
          system_prompt = EXCLUDED.system_prompt,
          generator_prompt = EXCLUDED.generator_prompt,
          updated_at = EXCLUDED.updated_at
      `, ['default', apiKey, model, systemPrompt, generatorPrompt, now]);

      try {
        fs.writeFileSync(aiConfigFile, JSON.stringify({
          apiKey, model, systemPrompt, generatorPrompt, updatedAt: now
        }, null, 2), 'utf8');
      } catch (err) {
        console.warn('Failed writing ai_config.json:', err);
      }

      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({
        ok: true,
        message: 'บันทึกการตั้งค่า AI ลง PostgreSQL (DB-MDC) เรียบร้อยแล้ว (ทุกเครื่องเชื่อมต่อได้ทันที)',
        isConfigured: Boolean(apiKey),
        apiKey,
        model,
        systemPrompt,
        generatorPrompt,
        updatedAt: now,
        dbType: 'postgres',
        dbName: 'DB-MDC'
      }));
      return;
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err?.message || 'Failed to save AI config' }));
      return;
    }
  }

  // 5.2.5 GET /api/activity/coffee-groups (PostgreSQL DB-MDC only, strict 1:1 per province)
  if (req.method === 'GET' && (pathname === '/api/pilot-sqlite/coffee-groups' || pathname === '/api/pilot-postgres/coffee-groups')) {
    if (!requirePostgres(res)) return;
    try {
      const rawProv = urlObj.searchParams.get('province') || '';
      const normProv = await ensureCoffeeGroupsForProvincePg(pgMdcPool, rawProv);
      const rowsRes = await pgMdcPool.query(
        'SELECT * FROM pilot_coffee_groups WHERE province = $1 ORDER BY order_index ASC, created_at ASC',
        [normProv]
      );
      const groups = rowsRes.rows.map((r) => ({
        province: r.province,
        key: r.key,
        name: r.name,
        bgImage: r.bg_image,
        themeColor: r.theme_color,
        accentBg: r.accent_bg,
        isCustom: Boolean(r.is_custom),
        orderIndex: r.order_index
      }));
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, province: normProv, groups, dbType: 'postgres', dbName: 'DB-MDC' }));
      return;
    } catch (err) {
      res.statusCode = 500;
      res.end(JSON.stringify({ ok: false, error: err?.message || 'Failed to fetch coffee groups' }));
      return;
    }
  }

  // 5.2.6 POST /api/activity/coffee-groups (PostgreSQL DB-MDC only, strict 1:1 per province)
  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/coffee-groups' || pathname === '/api/pilot-postgres/coffee-groups')) {
    if (!requirePostgres(res)) return;
    try {
      const body = await readJsonBody(req);
      const now = new Date().toISOString();
      const grp = body.group || body;
      const rawProv = body.province || grp.province || urlObj.searchParams.get('province') || '';
      const normProv = normalizeActivityProvince(rawProv) || 'พระนครศรีอยุธยา';

      if (body.action === 'reset') {
        await pgMdcPool.query('DELETE FROM pilot_coffee_groups WHERE province = $1', [normProv]);
        await ensureCoffeeGroupsForProvincePg(pgMdcPool, normProv);
      } else {
        await ensureCoffeeGroupsForProvincePg(pgMdcPool, normProv);
        const currentRows = (await pgMdcPool.query('SELECT key FROM pilot_coffee_groups WHERE province = $1', [normProv])).rows;
        const rawKey = (grp.key || `group_${Date.now()}`).toLowerCase().replace(/[^a-z0-9_]/g, '_');
        const originalKey = body.originalKey ? String(body.originalKey) : '';

        if (body.isEdit && originalKey && originalKey !== rawKey) {
          await pgMdcPool.query('DELETE FROM pilot_coffee_groups WHERE province = $1 AND key = $2', [normProv, originalKey]);
        }

        const key = currentRows.some((r) => r.key === rawKey && (!body.isEdit || (originalKey || rawKey) !== r.key))
          ? (body.isEdit ? rawKey : `${rawKey}_${Date.now()}`)
          : rawKey;

        const maxOrderRes = await pgMdcPool.query('SELECT MAX(order_index) as m FROM pilot_coffee_groups WHERE province = $1', [normProv]);
        const maxOrder = maxOrderRes.rows[0]?.m || 0;
        const orderIndex = typeof grp.orderIndex === 'number' ? grp.orderIndex : maxOrder + 1;

        await pgMdcPool.query(`
          INSERT INTO pilot_coffee_groups (province, key, name, bg_image, theme_color, accent_bg, is_custom, order_index, created_at, updated_at)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
          ON CONFLICT (province, key) DO UPDATE SET
            name = EXCLUDED.name,
            bg_image = EXCLUDED.bg_image,
            theme_color = EXCLUDED.theme_color,
            accent_bg = EXCLUDED.accent_bg,
            is_custom = EXCLUDED.is_custom,
            order_index = EXCLUDED.order_index,
            updated_at = EXCLUDED.updated_at
        `, [
          normProv,
          key,
          grp.name || 'กลุ่มกาแฟสร้างสรรค์คุณธรรม',
          grp.bgImage || grp.bg_image || '/theme/coffee_preset_01_beans.jpg',
          grp.themeColor || grp.theme_color || '#78350f',
          grp.accentBg || grp.accent_bg || '#fef3c7',
          grp.isCustom !== undefined ? (grp.isCustom ? 1 : 0) : 1,
          orderIndex,
          now,
          now
        ]);
      }

      const rowsRes = await pgMdcPool.query(
        'SELECT * FROM pilot_coffee_groups WHERE province = $1 ORDER BY order_index ASC, created_at ASC',
        [normProv]
      );
      const groups = rowsRes.rows.map((r) => ({
        province: r.province,
        key: r.key,
        name: r.name,
        bgImage: r.bg_image,
        themeColor: r.theme_color,
        accentBg: r.accent_bg,
        isCustom: Boolean(r.is_custom),
        orderIndex: r.order_index
      }));

      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, province: normProv, groups, dbType: 'postgres', dbName: 'DB-MDC', message: 'บันทึกกลุ่มกาแฟลง PostgreSQL (DB-MDC) เรียบร้อยแล้ว' }));
      return;
    } catch (err) {
      res.statusCode = 500;
      res.end(JSON.stringify({ ok: false, error: err?.message || 'Failed to save coffee group' }));
      return;
    }
  }

  // 5.2.7 DELETE /api/activity/coffee-groups (PostgreSQL DB-MDC only, strict 1:1 per province)
  if (req.method === 'DELETE' && (pathname === '/api/pilot-sqlite/coffee-groups' || pathname === '/api/pilot-postgres/coffee-groups')) {
    if (!requirePostgres(res)) return;
    try {
      const key = urlObj.searchParams.get('key');
      const rawProv = urlObj.searchParams.get('province') || '';
      const normProv = normalizeActivityProvince(rawProv) || 'พระนครศรีอยุธยา';
      if (!key) {
        res.statusCode = 400;
        res.end(JSON.stringify({ ok: false, error: 'Missing key parameter' }));
        return;
      }

      const cRes = await pgMdcPool.query('SELECT COUNT(*) as cnt FROM pilot_coffee_groups WHERE province = $1', [normProv]);
      const count = Number(cRes.rows[0]?.cnt || 0);
      if (count <= 1) {
        res.statusCode = 400;
        res.end(JSON.stringify({ ok: false, error: 'ไม่สามารถลบกลุ่มทั้งหมดได้ ต้องมีอย่างน้อย 1 กลุ่ม' }));
        return;
      }

      await pgMdcPool.query('DELETE FROM pilot_coffee_groups WHERE province = $1 AND key = $2', [normProv, key]);

      const rowsRes = await pgMdcPool.query(
        'SELECT * FROM pilot_coffee_groups WHERE province = $1 ORDER BY order_index ASC, created_at ASC',
        [normProv]
      );
      const groups = rowsRes.rows.map((r) => ({
        province: r.province,
        key: r.key,
        name: r.name,
        bgImage: r.bg_image,
        themeColor: r.theme_color,
        accentBg: r.accent_bg,
        isCustom: Boolean(r.is_custom),
        orderIndex: r.order_index
      }));

      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, province: normProv, groups, dbType: 'postgres', dbName: 'DB-MDC', message: 'ลบกลุ่มกาแฟจาก PostgreSQL (DB-MDC) เรียบร้อยแล้ว' }));
      return;
    } catch (err) {
      res.statusCode = 500;
      res.end(JSON.stringify({ ok: false, error: err?.message || 'Failed to delete coffee group' }));
      return;
    }
  }

  // 5.3 GET /api/activity/hackathon-projects (PostgreSQL DB-MDC only, strict 1:1 province)
  if (req.method === 'GET' && (pathname === '/api/pilot-sqlite/hackathon-projects' || pathname === '/api/pilot-postgres/hackathon-projects')) {
    if (!requirePostgres(res)) return;
    const rawProvince = (urlObj.searchParams.get('province') || '').trim();
    const includePrecheck = urlObj.searchParams.get('include_precheck') === 'true';

    let query = 'SELECT * FROM pilot_hackathon_projects';
    const params = [];
    const whereConditions = [];

    if (!includePrecheck) {
      whereConditions.push("(is_precheck = 0 OR is_precheck IS NULL) AND id NOT LIKE 'precheck-%'");
    }

    if (rawProvince) {
      const matchProvs = getProvinceMatchList(rawProvince);
      const pHolders = matchProvs.map((p) => {
        params.push(p);
        return `$${params.length}`;
      }).join(', ');
      whereConditions.push(`province IN (${pHolders})`);
    }

    if (whereConditions.length > 0) {
      query += ` WHERE ${whereConditions.join(' AND ')}`;
    }
    query += ' ORDER BY created_at DESC';

    const pRes = await pgMdcPool.query(query, params);
    const projects = pRes.rows.map((r) => ({
      id: r.id,
      province: r.province,
      groupKey: r.group_key,
      groupName: r.group_name,
      projectName: r.project_name,
      targetMoralVirtue: r.target_moral_virtue,
      targetAudience: r.target_audience,
      targetArea: r.target_area,
      proposalDetails: r.proposal_details,
      activityPlan: r.activity_plan,
      behavioralKpi: r.behavioral_kpi,
      proposerName: r.proposer_name,
      proposerAgency: r.proposer_agency,
      proposerPosition: r.proposer_position || '',
      proposerLevel: r.proposer_level,
      challengeTopic: r.challenge_topic,
      evaluatedCriteriaVirtues: r.evaluated_criteria_virtues_json ? JSON.parse(r.evaluated_criteria_virtues_json) : [],
      aiScore: Number(r.ai_score),
      aiScoreBreakdown: r.ai_score_breakdown_json ? JSON.parse(r.ai_score_breakdown_json) : { alignment: 0, feasibility: 0, innovation: 0, participation: 0 },
      aiRecommendations: r.ai_recommendations,
      communityVotes: Number(r.community_votes || 0),
      isPrecheck: Boolean(r.is_precheck),
      createdAt: r.created_at
    }));

    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, data: projects, total: projects.length, dbType: 'postgres', dbName: 'DB-MDC', dbPath: 'PostgreSQL 16 (DB-MDC)' }));
    return;
  }

  // 5.4 POST /api/activity/hackathon-projects (PostgreSQL DB-MDC only)
  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/hackathon-projects' || pathname === '/api/pilot-postgres/hackathon-projects')) {
    if (!requirePostgres(res)) return;
    const body = await readJsonBody(req);
    const id = body.id || `proj-${body.groupKey || 'group'}-${Date.now()}`;
    const province = normalizeActivityProvince(body.province) || 'ส่วนกลาง';
    const now = new Date().toISOString();
    const groupKey = body.groupKey || 'mocha';
    const groupName = body.groupName || 'กลุ่มสร้างสรรค์คุณธรรม';
    const projectName = body.projectName || 'โครงการคุณธรรม';
    const targetMoralVirtue = body.targetMoralVirtue || 'คุณธรรม';
    const targetAudience = body.targetAudience || '';
    const targetArea = body.targetArea || '';
    const proposalDetails = body.proposalDetails || '';
    const activityPlan = body.activityPlan || '';
    const behavioralKpi = body.behavioralKpi || '';
    const proposerName = body.proposerName || '';
    const proposerAgency = body.proposerAgency || '';
    const proposerPosition = body.proposerPosition || '';
    const proposerLevel = body.proposerLevel || 'practitioner';
    const challengeTopic = body.challengeTopic || '';
    const evaluatedCriteriaVirtuesJson = typeof body.evaluatedCriteriaVirtues === 'string'
      ? body.evaluatedCriteriaVirtues
      : JSON.stringify(body.evaluatedCriteriaVirtues || []);
    const aiScore = Number(body.aiScore || 80.0);
    const aiScoreBreakdownJson = typeof body.aiScoreBreakdown === 'string'
      ? body.aiScoreBreakdown
      : JSON.stringify(body.aiScoreBreakdown || { alignment: 24, feasibility: 24, innovation: 16, participation: 16 });
    const aiRecommendations = body.aiRecommendations || '';
    const communityVotes = typeof body.communityVotes === 'number'
      ? body.communityVotes
      : (body.communityVotes !== undefined && body.communityVotes !== null && !isNaN(Number(body.communityVotes)))
        ? Number(body.communityVotes)
        : 0;
    const isPrecheck = body.isPrecheck ? 1 : 0;
    const createdAt = body.createdAt || now;

    const params = [
      id, province, groupKey, groupName, projectName, targetMoralVirtue,
      targetAudience, targetArea, proposalDetails, activityPlan, behavioralKpi,
      proposerName, proposerAgency, proposerPosition, proposerLevel, challengeTopic,
      evaluatedCriteriaVirtuesJson, aiScore, aiScoreBreakdownJson, aiRecommendations,
      communityVotes, isPrecheck, createdAt, now
    ];

    await pgMdcPool.query(`
      INSERT INTO pilot_hackathon_projects (
        id, province, group_key, group_name, project_name, target_moral_virtue,
        target_audience, target_area, proposal_details, activity_plan, behavioral_kpi,
        proposer_name, proposer_agency, proposer_position, proposer_level, challenge_topic,
        evaluated_criteria_virtues_json, ai_score, ai_score_breakdown_json, ai_recommendations,
        community_votes, is_precheck, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24)
      ON CONFLICT (id) DO UPDATE SET
        province = EXCLUDED.province,
        group_key = EXCLUDED.group_key,
        group_name = EXCLUDED.group_name,
        project_name = EXCLUDED.project_name,
        target_moral_virtue = EXCLUDED.target_moral_virtue,
        target_audience = EXCLUDED.target_audience,
        target_area = EXCLUDED.target_area,
        proposal_details = EXCLUDED.proposal_details,
        activity_plan = EXCLUDED.activity_plan,
        behavioral_kpi = EXCLUDED.behavioral_kpi,
        proposer_name = EXCLUDED.proposer_name,
        proposer_agency = EXCLUDED.proposer_agency,
        proposer_position = EXCLUDED.proposer_position,
        proposer_level = EXCLUDED.proposer_level,
        challenge_topic = EXCLUDED.challenge_topic,
        evaluated_criteria_virtues_json = EXCLUDED.evaluated_criteria_virtues_json,
        ai_score = EXCLUDED.ai_score,
        ai_score_breakdown_json = EXCLUDED.ai_score_breakdown_json,
        ai_recommendations = EXCLUDED.ai_recommendations,
        community_votes = EXCLUDED.community_votes,
        is_precheck = EXCLUDED.is_precheck,
        updated_at = EXCLUDED.updated_at
    `, params);

    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, id, dbType: 'postgres', dbName: 'DB-MDC', dbPath: 'PostgreSQL 16 (DB-MDC)', aiScore, isPrecheck, updatedAt: now }));
    return;
  }

  // 5.4.1 POST /api/activity/hackathon-vote (PostgreSQL DB-MDC only)
  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/hackathon-vote' || pathname === '/api/pilot-postgres/hackathon-vote')) {
    if (!requirePostgres(res)) return;
    const body = await readJsonBody(req);
    const projectId = body.projectId;
    const newVotes = typeof body.newVoteCount === 'number' ? body.newVoteCount : 1;
    const now = new Date().toISOString();

    if (projectId) {
      await pgMdcPool.query('UPDATE pilot_hackathon_projects SET community_votes = $1, updated_at = $2 WHERE id = $3', [newVotes, now, projectId]);
    }
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, projectId, newVotes, dbType: 'postgres', dbName: 'DB-MDC', updatedAt: now }));
    return;
  }

  // 5.5 POST /api/activity/hackathon-reset (PostgreSQL DB-MDC only)
  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/hackathon-reset' || pathname === '/api/pilot-postgres/hackathon-reset')) {
    if (!requirePostgres(res)) return;
    const body = await readJsonBody(req);
    const province = (body.province || '').trim();

    let delRes;
    if (province) {
      const provList = getProvinceMatchList(province);
      const placeholders = provList.map((_, i) => `$${i + 1}`).join(', ');
      delRes = await pgMdcPool.query(`DELETE FROM pilot_hackathon_projects WHERE province IN (${placeholders})`, provList);
    } else {
      delRes = await pgMdcPool.query('DELETE FROM pilot_hackathon_projects');
    }
    const deletedCount = delRes.rowCount || 0;
    res.statusCode = 200;
    res.end(JSON.stringify({
      ok: true,
      message: `รีเซ็ตฐานข้อมูลโครงการ Hackathon เรียบร้อยแล้ว (ลบ ${deletedCount} โครงการใน PostgreSQL: DB-MDC)`,
      deletedCount,
      dbType: 'postgres',
      dbName: 'DB-MDC',
      dbPath: 'PostgreSQL 16 (DB-MDC)'
    }));
    return;
  }

  // 5.5.0 POST /api/activity/project-delete (PostgreSQL DB-MDC only)
  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/project-delete' || pathname === '/api/pilot-postgres/project-delete')) {
    if (!requirePostgres(res)) return;
    const body = await readJsonBody(req);
    const projectId = body.id || body.projectId || '';
    if (!projectId) {
      res.statusCode = 400;
      res.end(JSON.stringify({ ok: false, error: 'Missing projectId' }));
      return;
    }

    const delRes = await pgMdcPool.query('DELETE FROM pilot_hackathon_projects WHERE id = $1', [projectId]);
    const deletedCount = delRes.rowCount || 0;
    res.statusCode = 200;
    res.end(JSON.stringify({
      ok: true,
      message: `ลบโครงการรหัส ${projectId} เรียบร้อยแล้ว (${deletedCount} แถวใน PostgreSQL: DB-MDC)`,
      deletedCount,
      id: projectId,
      dbType: 'postgres',
      dbName: 'DB-MDC',
      dbPath: 'PostgreSQL 16 (DB-MDC)'
    }));
    return;
  }

  // 5.5.1 POST /api/activity/clear-activity-vote-system (PostgreSQL DB-MDC only)
  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/clear-activity-vote-system' || pathname === '/api/pilot-postgres/clear-activity-vote-system')) {
    if (!requirePostgres(res)) return;
    try {
      const r1 = await pgMdcPool.query('DELETE FROM pilot_hackathon_projects');
      const r2 = await pgMdcPool.query('DELETE FROM pilot_hackathon_criteria');
      const r3 = await pgMdcPool.query('DELETE FROM pilot_agency_registrations');
      const r4 = await pgMdcPool.query('DELETE FROM pilot_lessons_and_policies');
      const delProj = r1.rowCount || 0;
      const delCrit = r2.rowCount || 0;
      const delAgency = r3.rowCount || 0;
      const delLesson = r4.rowCount || 0;
      const totalDeleted = delProj + delCrit + delAgency + delLesson;

      res.statusCode = 200;
      res.end(JSON.stringify({
        ok: true,
        message: `ลบข้อมูลในตารางทั้งหมดของระบบกิจกรรมและการโหวตโครงการเรียบร้อยแล้ว (รวม ${totalDeleted} แถวใน PostgreSQL: DB-MDC)`,
        totalDeleted,
        deletedCounts: {
          pilot_hackathon_projects: delProj,
          pilot_hackathon_criteria: delCrit,
          pilot_agency_registrations: delAgency,
          pilot_lessons_and_policies: delLesson
        },
        dbType: 'postgres',
        dbName: 'DB-MDC',
        dbPath: 'PostgreSQL 16 (DB-MDC)'
      }));
      return;
    } catch (err) {
      res.statusCode = 500;
      res.end(JSON.stringify({ ok: false, error: err?.message || 'Failed to clear activity vote tables' }));
      return;
    }
  }

  // 5.5.2 POST /api/activity/reset-registrations (PostgreSQL DB-MDC only)
  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/reset-registrations' || pathname === '/api/pilot-postgres/reset-registrations')) {
    if (!requirePostgres(res)) return;
    try {
      const province = (urlObj.searchParams.get('province') || '').trim();
      let deletedCount = 0;
      if (province && province !== 'ALL') {
        const provList = getProvinceMatchList(province);
        const placeholders = provList.map((_, i) => `$${i + 1}`).join(', ');
        const delRes = await pgMdcPool.query(`DELETE FROM pilot_agency_registrations WHERE province IN (${placeholders})`, provList);
        deletedCount = delRes.rowCount || 0;
      } else {
        const delRes = await pgMdcPool.query('DELETE FROM pilot_agency_registrations');
        deletedCount = delRes.rowCount || 0;
      }

      res.statusCode = 200;
      res.end(JSON.stringify({
        ok: true,
        message: province && province !== 'ALL'
          ? `ลบข้อมูลผู้ลงทะเบียนจังหวัด ${province} เรียบร้อยแล้ว (ลบ ${deletedCount} แถว ใน PostgreSQL: DB-MDC)`
          : `ลบข้อมูลผู้ลงทะเบียนทั้งหมดเรียบร้อยแล้ว (ลบ ${deletedCount} แถว ใน PostgreSQL: DB-MDC)`,
        deletedCount,
        province: province || 'ALL',
        dbType: 'postgres',
        dbName: 'DB-MDC',
        dbPath: 'PostgreSQL 16 (DB-MDC)'
      }));
      return;
    } catch (err) {
      res.statusCode = 500;
      res.end(JSON.stringify({ ok: false, error: err?.message || 'Failed to reset registrations' }));
      return;
    }
  }

  const PMS_SQLITE_ONLY_TABLES = new Set([
    'pms_strategic_plans',
    'pms_projects',
    'pms_kpi_registry',
    'pms_decision_actions',
    'pms_meeting_reports'
  ]);

  // 5.6 GET /api/activity/tables | /api/pilot-sqlite/tables | /api/pilot-postgres/tables (Live PostgreSQL DB-MDC + SQLite PMS)
  if (
    req.method === 'GET' &&
    (pathname === '/api/pilot-sqlite/tables' ||
      pathname === '/api/pilot-postgres/tables' ||
      pathname === '/api/activity/tables')
  ) {
    if (!requirePostgres(res)) return;
    try {
      const tblRes = await pgMdcPool.query(`
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'public' 
        ORDER BY table_name ASC
      `);
      const tables = [];
      let postgresCount = 0;
      let sqliteCount = 0;

      for (const t of tblRes.rows) {
        const tName = t.table_name;
        let rowCount = 0;
        try {
          const cRes = await pgMdcPool.query(`SELECT COUNT(*) as cnt FROM "${tName}"`);
          rowCount = Number(cRes.rows[0]?.cnt || 0);
        } catch {}
        let columns = [];
        try {
          const colRes = await pgMdcPool.query(
            `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 ORDER BY ordinal_position ASC`,
            [tName]
          );
          columns = colRes.rows.map(r => r.column_name);
        } catch {}
        postgresCount += 1;
        tables.push({
          name: tName,
          rowCount,
          columnCount: columns.length,
          columns,
          engine: 'PostgreSQL',
          dbType: 'postgres',
          dbName: 'DB-MDC'
        });
      }

      // Include the 5 exclusive PMS tables stored in local SQLite
      const seenNames = new Set(tables.map((t) => t.name));
      try {
        const sqliteTblRows = db
          .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name ASC")
          .all();
        for (const st of sqliteTblRows) {
          const tName = st.name;
          if (!PMS_SQLITE_ONLY_TABLES.has(tName) || seenNames.has(tName)) continue;
          let rowCount = 0;
          let columns = [];
          try {
            const c = db.prepare(`SELECT COUNT(*) as cnt FROM "${tName}"`).get();
            rowCount = Number(c?.cnt || 0);
          } catch {}
          try {
            const colInfo = db.prepare(`PRAGMA table_info("${tName}")`).all();
            columns = colInfo.map((ci) => ci.name);
          } catch {}
          sqliteCount += 1;
          tables.push({
            name: tName,
            rowCount,
            columnCount: columns.length,
            columns,
            engine: 'SQLite',
            dbType: 'sqlite',
            dbName: 'PMS SQLite'
          });
        }
      } catch (sqErr) {
        console.warn('[SQLite PMS] Could not inspect PMS SQLite tables:', sqErr?.message);
      }

      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({
        ok: true,
        dbType: 'postgres+sqlite',
        dbName: 'DB-MDC (PostgreSQL 16) + PMS (SQLite)',
        totalTables: tables.length,
        postgresCount,
        sqliteCount,
        tables,
        dbPath: 'PostgreSQL 16 (DB-MDC) + SQLite (PMS)'
      }));
      return;
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err?.message || 'Failed to list database tables' }));
      return;
    }
  }

  // 5.7 GET /api/pilot-sqlite/table-data | /api/pilot-postgres/table-data (PostgreSQL DB-MDC + SQLite PMS)
  if (req.method === 'GET' && (pathname === '/api/pilot-sqlite/table-data' || pathname === '/api/pilot-postgres/table-data')) {
    const tableName = urlObj.searchParams.get('table') || '';
    if (!tableName || !/^[a-zA-Z0-9_]+$/.test(tableName)) {
      res.statusCode = 400;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: 'Invalid or missing table parameter' }));
      return;
    }

    // Route the 5 exclusive PMS tables directly to local SQLite
    if (PMS_SQLITE_ONLY_TABLES.has(tableName)) {
      try {
        const exists = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name = ?").get(tableName);
        if (!exists) {
          res.statusCode = 404;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ ok: false, error: `Table '${tableName}' not found in PMS SQLite` }));
          return;
        }
        const columns = db.prepare(`PRAGMA table_info("${tableName}")`).all();
        const hasCreatedAt = columns.some((c) => c.name === 'created_at');
        const orderClause = hasCreatedAt ? ' ORDER BY created_at DESC' : '';
        const rows = db.prepare(`SELECT * FROM "${tableName}"${orderClause} LIMIT 1000`).all();
        const cntRow = db.prepare(`SELECT COUNT(*) as count FROM "${tableName}"`).get();
        const totalCount = Number(cntRow?.count || 0);

        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({
          ok: true,
          tableName,
          rowCount: totalCount,
          returnedCount: rows.length,
          columns,
          rows,
          engine: 'SQLite',
          dbType: 'sqlite',
          dbName: 'PMS SQLite',
          dbPath: 'data/pilot_activities_4regions.sqlite (PMS)'
        }));
        return;
      } catch (err) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: err?.message || `Failed to read SQLite table ${tableName}` }));
        return;
      }
    }

    if (!requirePostgres(res)) return;
    try {
      const checkRes = await pgMdcPool.query(
        `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name = $1`,
        [tableName]
      );
      if (checkRes.rows.length === 0) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: `Table '${tableName}' not found in PostgreSQL DB-MDC` }));
        return;
      }

      const colRes = await pgMdcPool.query(
        `SELECT column_name, ordinal_position, data_type, is_nullable, column_default 
         FROM information_schema.columns 
         WHERE table_schema = 'public' AND table_name = $1 
         ORDER BY ordinal_position ASC`,
        [tableName]
      );
      const columns = colRes.rows.map(c => ({
        cid: c.ordinal_position,
        name: c.column_name,
        type: c.data_type,
        notnull: c.is_nullable === 'NO' ? 1 : 0,
        dflt_value: c.column_default,
        pk: c.column_name === 'id' || c.column_name === 'key' ? 1 : 0
      }));

      const hasCreatedAt = colRes.rows.some(c => c.column_name === 'created_at');
      const hasSyncedAt = colRes.rows.some(c => c.column_name === '_synced_at');
      const orderClause = hasCreatedAt ? ' ORDER BY created_at DESC' : hasSyncedAt ? ' ORDER BY "_synced_at" DESC' : '';
      const rowsRes = await pgMdcPool.query(`SELECT * FROM "${tableName}"${orderClause} LIMIT 1000`);
      const countRes = await pgMdcPool.query(`SELECT COUNT(*) as count FROM "${tableName}"`);
      const totalCount = Number(countRes.rows[0]?.count || 0);

      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({
        ok: true,
        tableName,
        rowCount: totalCount,
        returnedCount: rowsRes.rows.length,
        columns,
        rows: rowsRes.rows,
        engine: 'PostgreSQL 16',
        dbType: 'postgres',
        dbName: 'DB-MDC',
        dbPath: 'PostgreSQL 16 (DB-MDC)'
      }));
      return;
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err?.message || `Failed to read table ${tableName}` }));
      return;
    }
  }

  // 6. GET /api/duckdb/table?name=...
  if (req.method === 'GET' && pathname === '/api/duckdb/table') {
    const tableName = urlObj.searchParams.get('name') || '';
    const candidates = [
      path.resolve(distDir, 'duckdb_tables', `${tableName}.json`),
      path.resolve(distDir, 'data', 'duckdb_tables', `${tableName}.json`),
      path.resolve(cwd, 'public', 'duckdb_tables', `${tableName}.json`),
      path.resolve(cwd, 'public', 'data', 'duckdb_tables', `${tableName}.json`)
    ];
    const targetPath = candidates.find(p => fs.existsSync(p));

    if (tableName && targetPath) {
      const fileContent = fs.readFileSync(targetPath, 'utf8');
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(fileContent);
      return;
    } else {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: `DuckDB table ${tableName} not found` }));
      return;
    }
  }

  // 7. GET /api/duckdb/tables
  if (req.method === 'GET' && pathname === '/api/duckdb/tables') {
    const candidates = [
      path.resolve(distDir, 'duckdb_tables', 'index.json'),
      path.resolve(distDir, 'data', 'duckdb_tables', 'index.json'),
      path.resolve(cwd, 'public', 'duckdb_tables', 'index.json'),
      path.resolve(cwd, 'public', 'data', 'duckdb_tables', 'index.json')
    ];
    const targetIndex = candidates.find(p => fs.existsSync(p));

    if (targetIndex) {
      const fileContent = fs.readFileSync(targetIndex, 'utf8');
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(fileContent);
      return;
    }
  }

  // --------------------------------------------------------------------------
  // CENTRAL DATASET POOL, API SCHEDULER & SYNERGY REGISTRY ENDPOINTS (POSTGRESQL DB-MDC ONLY)
  // --------------------------------------------------------------------------

  // 8. GET /api/pilot-sqlite/central-datasets
  if (req.method === 'GET' && (pathname === '/api/pilot-sqlite/central-datasets' || pathname === '/api/pilot-postgres/central-datasets')) {
    if (!requirePostgres(res)) return;
    try {
      const resDb = await pgMdcPool.query('SELECT * FROM central_dataset_pool ORDER BY updated_at DESC');
      const rows = resDb.rows.map(r => ({
        id: r.id,
        name: r.name,
        category: r.category,
        domainId: r.domain_id,
        sourceType: r.source_type,
        sourceAgency: r.source_agency,
        sourceWebsite: r.source_website || '',
        rowCount: r.row_count,
        columnCount: r.column_count,
        columns: r.columns_json ? JSON.parse(r.columns_json) : [],
        rawDataSnippet: r.raw_data_json ? JSON.parse(r.raw_data_json).slice(0, 100) : [],
        cleansedDataSnippet: r.cleansed_data_json ? JSON.parse(r.cleansed_data_json).slice(0, 100) : [],
        synergyDomains: r.synergy_domains_json
          ? (() => {
              try {
                const parsed = JSON.parse(r.synergy_domains_json);
                return Array.isArray(parsed) ? parsed : null;
              } catch {
                return null;
              }
            })()
          : null,
        qualityProfile: r.quality_profile_json
          ? (() => {
              try {
                return JSON.parse(r.quality_profile_json);
              } catch {
                return null;
              }
            })()
          : null,
        isCleansed: Boolean(r.is_cleansed),
        isReadyForSynergy: Boolean(r.is_ready_for_synergy),
        createdAt: r.created_at,
        updatedAt: r.updated_at
      }));
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, datasets: rows, dbType: 'postgres', dbName: 'DB-MDC' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // 9. POST /api/pilot-sqlite/central-datasets
  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/central-datasets' || pathname === '/api/pilot-postgres/central-datasets')) {
    if (!requirePostgres(res)) return;
    try {
      const b = await readJsonBody(req);
      const now = new Date().toISOString();
      const id = b.id || `ds_${Date.now()}`;
      const name = b.name || 'ชุดข้อมูลนำเข้า';
      const category = b.category || 'external_agency';
      const domainId = b.domainId || b.domain_id || 'moral-index';
      const sourceType = b.sourceType || b.source_type || 'CSV/Excel';
      const sourceAgency = b.sourceAgency || b.source_agency || 'หน่วยงานภายนอก';
      const sourceWebsite = b.sourceWebsite || b.source_website || '';
      const rowCount = typeof b.rowCount === 'number' ? b.rowCount : (Array.isArray(b.rawData) ? b.rawData.length : 0);
      const columnCount = typeof b.columnCount === 'number' ? b.columnCount : (Array.isArray(b.columns) ? b.columns.length : 0);
      const columnsJson = b.columns ? JSON.stringify(b.columns) : '[]';
      const rawDataJson = b.rawData ? JSON.stringify(b.rawData) : (b.raw_data_json || '[]');
      const cleansedDataJson = b.cleansedData ? JSON.stringify(b.cleansedData) : (b.cleansed_data_json || '[]');
      const synergyDomainsJson = Array.isArray(b.synergyDomains)
        ? JSON.stringify(Array.from(new Set(b.synergyDomains.map((v) => String(v || '').trim()).filter(Boolean))))
        : (typeof b.synergy_domains_json === 'string' ? b.synergy_domains_json : null);
      const qualityProfileJson = b.qualityProfile
        ? JSON.stringify(b.qualityProfile)
        : (typeof b.quality_profile_json === 'string' ? b.quality_profile_json : null);
      const isCleansed = b.isCleansed ? 1 : 0;
      const isReadyForSynergy = b.isReadyForSynergy ? 1 : 0;

      await pgMdcPool.query(`
        INSERT INTO central_dataset_pool 
        (id, name, category, domain_id, source_type, source_agency, source_website, row_count, column_count, columns_json, raw_data_json, cleansed_data_json, synergy_domains_json, quality_profile_json, is_cleansed, is_ready_for_synergy, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          category = EXCLUDED.category,
          domain_id = EXCLUDED.domain_id,
          source_type = EXCLUDED.source_type,
          source_agency = EXCLUDED.source_agency,
          source_website = EXCLUDED.source_website,
          row_count = EXCLUDED.row_count,
          column_count = EXCLUDED.column_count,
          columns_json = EXCLUDED.columns_json,
          raw_data_json = EXCLUDED.raw_data_json,
          cleansed_data_json = EXCLUDED.cleansed_data_json,
          synergy_domains_json = COALESCE(EXCLUDED.synergy_domains_json, central_dataset_pool.synergy_domains_json),
          quality_profile_json = COALESCE(EXCLUDED.quality_profile_json, central_dataset_pool.quality_profile_json),
          is_cleansed = EXCLUDED.is_cleansed,
          is_ready_for_synergy = EXCLUDED.is_ready_for_synergy,
          updated_at = EXCLUDED.updated_at
      `, [id, name, category, domainId, sourceType, sourceAgency, sourceWebsite, rowCount, columnCount, columnsJson, rawDataJson, cleansedDataJson, synergyDomainsJson, qualityProfileJson, isCleansed, isReadyForSynergy, now, now]);

      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, id, dbType: 'postgres', dbName: 'DB-MDC', message: 'บันทึกข้อมูลเข้าคลังข้อมูลกลาง (PostgreSQL DB-MDC) เรียบร้อยแล้ว' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // 9a. POST /api/pilot-sqlite/central-datasets/quality-profile (Save Statistical Quality Profile & optional adjusted cleansed rows)
  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/central-datasets/quality-profile' || pathname === '/api/pilot-postgres/central-datasets/quality-profile')) {
    if (!requirePostgres(res)) return;
    try {
      const b = await readJsonBody(req);
      const id = String(b.id || '').trim();
      if (!id || !b.qualityProfile) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: 'Missing id or qualityProfile' }));
        return;
      }
      const now = new Date().toISOString();
      const profileJson = JSON.stringify(b.qualityProfile);
      if (Array.isArray(b.cleansedData)) {
        await pgMdcPool.query(
          'UPDATE central_dataset_pool SET quality_profile_json = $1, cleansed_data_json = $2, row_count = $3, updated_at = $4 WHERE id = $5',
          [profileJson, JSON.stringify(b.cleansedData), b.cleansedData.length, now, id]
        );
      } else {
        await pgMdcPool.query(
          'UPDATE central_dataset_pool SET quality_profile_json = $1, updated_at = $2 WHERE id = $3',
          [profileJson, now, id]
        );
      }
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, id, dbType: 'postgres', dbName: 'DB-MDC', qualityProfile: b.qualityProfile }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // 9b. POST /api/pilot-sqlite/central-datasets/synergy-domains (Update linked Synergy Menus for an external dataset)
  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/central-datasets/synergy-domains' || pathname === '/api/pilot-postgres/central-datasets/synergy-domains')) {
    if (!requirePostgres(res)) return;
    try {
      const b = await readJsonBody(req);
      const id = String(b.id || '').trim();
      if (!id) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: 'Missing dataset id' }));
        return;
      }
      if (!Array.isArray(b.synergyDomains)) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: 'synergyDomains must be an array' }));
        return;
      }
      const cleanDomains = Array.from(new Set(b.synergyDomains.map((v) => String(v || '').trim()).filter(Boolean)));
      const now = new Date().toISOString();
      const upd = await pgMdcPool.query(
        'UPDATE central_dataset_pool SET synergy_domains_json = $1, updated_at = $2 WHERE id = $3',
        [JSON.stringify(cleanDomains), now, id]
      );
      if (upd.rowCount === 0) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: 'Dataset not found in central_dataset_pool' }));
        return;
      }
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, id, synergyDomains: cleanDomains, dbType: 'postgres', dbName: 'DB-MDC', message: 'อัปเดตเมนู Synergy เรียบร้อยแล้ว' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // 10. DELETE /api/pilot-sqlite/central-datasets
  if (req.method === 'DELETE' && (pathname === '/api/pilot-sqlite/central-datasets' || pathname === '/api/pilot-postgres/central-datasets')) {
    if (!requirePostgres(res)) return;
    try {
      const id = urlObj.searchParams.get('id');
      if (id) {
        await pgMdcPool.query('DELETE FROM central_dataset_pool WHERE id = $1', [id]);
      }
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, id, dbType: 'postgres', dbName: 'DB-MDC', message: 'ลบชุดข้อมูลออกจากคลังกลางแล้ว' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // 11. GET /api/pilot-sqlite/api-schedules
  if (req.method === 'GET' && (pathname === '/api/pilot-sqlite/api-schedules' || pathname === '/api/pilot-postgres/api-schedules')) {
    if (!requirePostgres(res)) return;
    try {
      const mapSchedRow = (r) => ({
        id: r.id,
        datasetId: r.dataset_id,
        datasetName: r.dataset_name,
        endpointUrl: r.endpoint_url,
        httpMethod: r.http_method,
        headers: r.headers_json ? JSON.parse(r.headers_json) : {},
        scheduleType: r.schedule_type,
        scheduleTime: r.schedule_time,
        scheduleDays: r.schedule_days_json ? JSON.parse(r.schedule_days_json) : [],
        customDates: r.custom_dates_json ? JSON.parse(r.custom_dates_json) : [],
        targetTableName: r.target_table_name || '',
        schemaFields: r.schema_fields_json ? JSON.parse(r.schema_fields_json) : [],
        syncMode: r.sync_mode || 'replacement',
        sequenceKeyField: r.sequence_key_field || '',
        lastCursorValue: r.last_cursor_value || '',
        sqlQueryTemplate: r.sql_query_template || '',
        sourceTableName: r.source_table_name || '',
        sqlDeliveryMode: r.sql_delivery_mode || 'post_body',
        totalSyncedRows: Number(r.total_synced_rows || 0),
        sourceAgency: r.source_agency || '',
        sourceWebsite: r.source_website || '',
        isActive: Boolean(r.is_active),
        lastRunAt: r.last_run_at,
        lastStatus: r.last_status,
        lastMessage: r.last_message,
        createdAt: r.created_at,
        updatedAt: r.updated_at
      });

      const resDb = await pgMdcPool.query('SELECT * FROM api_sync_schedules ORDER BY created_at DESC');
      const rows = resDb.rows.map(mapSchedRow);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, schedules: rows, dbType: 'postgres', dbName: 'DB-MDC' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // 12. POST /api/pilot-sqlite/api-schedules
  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/api-schedules' || pathname === '/api/pilot-postgres/api-schedules')) {
    if (!requirePostgres(res)) return;
    try {
      const b = await readJsonBody(req);
      const now = new Date().toISOString();
      const id = b.id || `sched_${Date.now()}`;
      const datasetId = b.datasetId || b.dataset_id || `ds_${Date.now()}`;
      const datasetName = b.datasetName || b.dataset_name || 'ชุดข้อมูล API';
      const endpointUrl = b.endpointUrl || b.endpoint_url || '';
      const httpMethod = b.httpMethod || b.http_method || 'GET';
      const headersJson = b.headers ? JSON.stringify(b.headers) : '{}';
      const scheduleType = b.scheduleType || b.schedule_type || 'daily';
      const scheduleTime = b.scheduleTime || b.schedule_time || '02:00';
      const scheduleDaysJson = b.scheduleDays ? JSON.stringify(b.scheduleDays) : '["monday","thursday"]';
      const customDatesJson = b.customDates ? JSON.stringify(b.customDates) : '[]';
      const targetTableName = b.targetTableName || b.target_table_name
        ? sanitizePgTableName(b.targetTableName || b.target_table_name)
        : sanitizePgTableName(datasetId);
      const schemaFields = Array.isArray(b.schemaFields) ? b.schemaFields : [];
      const schemaFieldsJson = JSON.stringify(schemaFields);
      const syncMode = b.syncMode === 'incremental' ? 'incremental' : 'replacement';
      const sequenceKeyField = b.sequenceKeyField
        ? sanitizePgColumnName(b.sequenceKeyField)
        : (schemaFields.find((f) => f.isSequenceKey)?.name ? sanitizePgColumnName(schemaFields.find((f) => f.isSequenceKey).name) : '');
      const lastCursorValue = b.lastCursorValue !== undefined ? String(b.lastCursorValue) : '';
      const sqlQueryTemplate = b.sqlQueryTemplate || '';
      const sourceTableName = b.sourceTableName || '';
      const sqlDeliveryMode = b.sqlDeliveryMode === 'query_string' ? 'query_string' : 'post_body';
      const totalSyncedRows = Number(b.totalSyncedRows || 0);
      const sourceAgency = String(b.sourceAgency || b.source_agency || '').trim();
      const sourceWebsite = String(b.sourceWebsite || b.source_website || '').trim();
      const isActive = b.isActive !== undefined ? (b.isActive ? 1 : 0) : 1;
      const lastStatus = b.lastStatus || 'pending';
      const lastMessage = b.lastMessage || 'รอรอบการทำงาน';

      // Create/update target PostgreSQL table immediately if schemaFields are provided
      if (schemaFields.length > 0) {
        await ensureDynamicTargetTable(targetTableName, schemaFields, sequenceKeyField);
      }

      await pgMdcPool.query(`
        INSERT INTO api_sync_schedules 
        (id, dataset_id, dataset_name, endpoint_url, http_method, headers_json, schedule_type, schedule_time, schedule_days_json, custom_dates_json, target_table_name, schema_fields_json, sync_mode, sequence_key_field, last_cursor_value, sql_query_template, source_table_name, sql_delivery_mode, total_synced_rows, source_agency, source_website, is_active, last_run_at, last_status, last_message, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27)
        ON CONFLICT (id) DO UPDATE SET
          dataset_name = EXCLUDED.dataset_name,
          endpoint_url = EXCLUDED.endpoint_url,
          http_method = EXCLUDED.http_method,
          headers_json = EXCLUDED.headers_json,
          schedule_type = EXCLUDED.schedule_type,
          schedule_time = EXCLUDED.schedule_time,
          schedule_days_json = EXCLUDED.schedule_days_json,
          custom_dates_json = EXCLUDED.custom_dates_json,
          target_table_name = EXCLUDED.target_table_name,
          schema_fields_json = EXCLUDED.schema_fields_json,
          sync_mode = EXCLUDED.sync_mode,
          sequence_key_field = EXCLUDED.sequence_key_field,
          sql_query_template = EXCLUDED.sql_query_template,
          source_table_name = EXCLUDED.source_table_name,
          sql_delivery_mode = EXCLUDED.sql_delivery_mode,
          source_agency = COALESCE(NULLIF(EXCLUDED.source_agency, ''), api_sync_schedules.source_agency),
          source_website = COALESCE(NULLIF(EXCLUDED.source_website, ''), api_sync_schedules.source_website),
          is_active = EXCLUDED.is_active,
          updated_at = EXCLUDED.updated_at
      `, [id, datasetId, datasetName, endpointUrl, httpMethod, headersJson, scheduleType, scheduleTime, scheduleDaysJson, customDatesJson, targetTableName, schemaFieldsJson, syncMode, sequenceKeyField, lastCursorValue, sqlQueryTemplate, sourceTableName, sqlDeliveryMode, totalSyncedRows, sourceAgency, sourceWebsite, isActive, b.lastRunAt || null, lastStatus, lastMessage, now, now]);

      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, id, targetTableName, dbType: 'postgres', dbName: 'DB-MDC', message: 'บันทึกการตั้งค่ารอบเวลา API และสร้างตาราง PostgreSQL สำเร็จ' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // 12b. POST /api/pilot-sqlite/api-schedules/detect-schema (Auto-detect columns & PG types from API)
  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/api-schedules/detect-schema' || pathname === '/api/pilot-postgres/api-schedules/detect-schema')) {
    try {
      const b = await readJsonBody(req);
      const endpointUrl = (b.endpointUrl || '').trim();
      if (!endpointUrl) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: 'endpointUrl is required' }));
        return;
      }

      let headers = { Accept: 'application/json' };
      if (b.headers && typeof b.headers === 'object') {
        headers = { ...headers, ...b.headers };
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);
      const apiRes = await fetch(endpointUrl, {
        method: (b.httpMethod || 'GET').toUpperCase(),
        headers,
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (!apiRes.ok) {
        throw new Error(`HTTP ${apiRes.status} ${apiRes.statusText}`);
      }
      const json = await apiRes.json();
      const rows = extractRowsFromApiJson(json);
      if (rows.length === 0 || typeof rows[0] !== 'object' || rows[0] === null) {
        throw new Error('ไม่พบโครงสร้างข้อมูลแบบ Object Array จาก API นี้');
      }

      const sample = rows[0];
      const keys = Object.keys(sample);
      let suggestedSeqKey = '';
      for (const k of keys) {
        const low = k.toLowerCase();
        if (low === 'id' || low.endsWith('_id') || low.includes('index') || low.includes('seq')) {
          suggestedSeqKey = sanitizePgColumnName(k);
          break;
        }
      }
      if (!suggestedSeqKey && keys.length > 0) {
        suggestedSeqKey = sanitizePgColumnName(keys[0]);
      }

      const fields = keys.map((k) => {
        const cleanName = sanitizePgColumnName(k);
        return {
          name: cleanName,
          pgType: inferPgTypeFromValue(sample[k]),
          isSequenceKey: cleanName === suggestedSeqKey
        };
      });

      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, fields, sampleRowCount: rows.length, suggestedSeqKey }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // 12c. POST /api/pilot-sqlite/api-schedules/reset-cursor
  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/api-schedules/reset-cursor' || pathname === '/api/pilot-postgres/api-schedules/reset-cursor')) {
    if (!requirePostgres(res)) return;
    try {
      const b = await readJsonBody(req);
      const scheduleId = b.scheduleId || b.id;
      if (!scheduleId) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: 'scheduleId is required' }));
        return;
      }
      const now = new Date().toISOString();
      await pgMdcPool.query(
        `UPDATE api_sync_schedules SET last_cursor_value = '', last_message = 'รีเซ็ต Cursor แล้ว (พร้อมดึงตั้งแต่ต้น)', updated_at = $1 WHERE id = $2`,
        [now, scheduleId]
      );
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, id: scheduleId, dbType: 'postgres', dbName: 'DB-MDC', message: 'รีเซ็ตค่า Last Key / Cursor เรียบร้อยแล้ว' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // 12d. GET /api/pilot-sqlite/api-table-preview?table=api_...
  if (req.method === 'GET' && (pathname === '/api/pilot-sqlite/api-table-preview' || pathname === '/api/pilot-postgres/api-table-preview')) {
    if (!requirePostgres(res)) return;
    try {
      const rawTable = urlObj.searchParams.get('table') || '';
      if (!/^api_[a-z0-9_]+$/.test(rawTable)) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: 'Invalid target table name (must start with api_)' }));
        return;
      }

      const engine = 'PostgreSQL 16 (DB-MDC)';
      const existsRes = await pgMdcPool.query(`SELECT to_regclass($1) AS reg`, [`public."${rawTable}"`]);
      if (!existsRes.rows[0]?.reg) {
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: true, tableName: rawTable, engine, columns: [], rows: [], totalRows: 0, note: 'ยังไม่มีข้อมูลในตาราง (รอรอบ Sync แรก)' }));
        return;
      }
      const colRes = await pgMdcPool.query(
        `SELECT column_name, data_type FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 ORDER BY ordinal_position`,
        [rawTable]
      );
      const columns = colRes.rows.map((c) => ({ name: c.column_name, type: c.data_type.toUpperCase() }));
      const cntRes = await pgMdcPool.query(`SELECT COUNT(*) AS cnt FROM "${rawTable}"`);
      const totalRows = Number(cntRes.rows[0]?.cnt || 0);
      const dataRes = await pgMdcPool.query(`SELECT * FROM "${rawTable}" ORDER BY "_synced_at" DESC LIMIT 200`);
      const rows = dataRes.rows;

      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, tableName: rawTable, engine, columns, rows, totalRows }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // 13. DELETE /api/pilot-sqlite/api-schedules
  if (req.method === 'DELETE' && (pathname === '/api/pilot-sqlite/api-schedules' || pathname === '/api/pilot-postgres/api-schedules')) {
    if (!requirePostgres(res)) return;
    try {
      const id = urlObj.searchParams.get('id');
      if (id) {
        await pgMdcPool.query('DELETE FROM api_sync_schedules WHERE id = $1', [id]);
      }
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, id, dbType: 'postgres', dbName: 'DB-MDC', message: 'ลบรอบเวลา API เรียบร้อยแล้ว' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // 14. POST /api/pilot-sqlite/api-schedules/trigger-sync (Immediate Sync Now)
  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/api-schedules/trigger-sync' || pathname === '/api/pilot-postgres/api-schedules/trigger-sync')) {
    if (!requirePostgres(res)) return;
    try {
      const b = await readJsonBody(req);
      const scheduleId = b.scheduleId || b.id || urlObj.searchParams.get('id');
      if (!scheduleId) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: 'scheduleId is required' }));
        return;
      }

      const sched = (await pgMdcPool.query('SELECT * FROM api_sync_schedules WHERE id = $1', [scheduleId])).rows[0];
      if (!sched) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: 'Schedule not found' }));
        return;
      }

      const preservePendingOnFail = Boolean(b.preservePendingOnFail);
      const syncResult = await executeApiSyncJob(sched, { preservePendingOnFail });

      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({
        ok: Boolean(syncResult?.success),
        pending: Boolean(syncResult?.pending),
        error: syncResult?.error,
        syncResult,
        dbType: 'postgres',
        dbName: 'DB-MDC'
      }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // 15. GET /api/pilot-sqlite/transformation-logs
  if (req.method === 'GET' && (pathname === '/api/pilot-sqlite/transformation-logs' || pathname === '/api/pilot-postgres/transformation-logs')) {
    if (!requirePostgres(res)) return;
    try {
      const datasetId = urlObj.searchParams.get('datasetId');
      const rows = datasetId
        ? (await pgMdcPool.query('SELECT * FROM dataset_transformation_logs WHERE dataset_id = $1 ORDER BY timestamp DESC', [datasetId])).rows
        : (await pgMdcPool.query('SELECT * FROM dataset_transformation_logs ORDER BY timestamp DESC LIMIT 200')).rows;

      const formatted = rows.map(r => ({
        id: r.id,
        datasetId: r.dataset_id,
        datasetName: r.dataset_name,
        timestamp: r.timestamp,
        triggeredBy: r.triggered_by,
        provinceNormalizationCount: r.province_normalization_count,
        yearAlignmentInfo: r.year_alignment_info,
        sanitizedValuesCount: r.sanitized_values_count,
        deduplicatedRowsCount: r.deduplicated_rows_count,
        logSummary: r.log_summary_json ? JSON.parse(r.log_summary_json) : [],
        status: r.status
      }));

      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, logs: formatted, dbType: 'postgres', dbName: 'DB-MDC' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // 16. POST /api/pilot-sqlite/transformation-logs
  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/transformation-logs' || pathname === '/api/pilot-postgres/transformation-logs')) {
    if (!requirePostgres(res)) return;
    try {
      const b = await readJsonBody(req);
      const id = b.id || `log_${Date.now()}`;
      const datasetId = b.datasetId || b.dataset_id || 'unknown';
      const datasetName = b.datasetName || b.dataset_name || 'ชุดข้อมูล';
      const timestamp = b.timestamp || new Date().toISOString();
      const triggeredBy = b.triggeredBy || b.triggered_by || 'manual_cleansing';
      const provinceNormCount = Number(b.provinceNormalizationCount || 0);
      const yearAlignInfo = b.yearAlignmentInfo || '2567';
      const sanitizedCount = Number(b.sanitizedValuesCount || 0);
      const dedupCount = Number(b.deduplicatedRowsCount || 0);
      const logSummaryJson = b.logSummary ? JSON.stringify(b.logSummary) : '[]';
      const status = b.status || 'completed';

      await pgMdcPool.query(`
        INSERT INTO dataset_transformation_logs 
        (id, dataset_id, dataset_name, timestamp, triggered_by, province_normalization_count, year_alignment_info, sanitized_values_count, deduplicated_rows_count, log_summary_json, status)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        ON CONFLICT (id) DO NOTHING
      `, [id, datasetId, datasetName, timestamp, triggeredBy, provinceNormCount, yearAlignInfo, sanitizedCount, dedupCount, logSummaryJson, status]);

      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, id, dbType: 'postgres', dbName: 'DB-MDC', message: 'บันทึก Transformation Log เรียบร้อย' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // 17. GET & POST /api/pilot-sqlite/notification-settings
  if (req.method === 'GET' && (pathname === '/api/pilot-sqlite/notification-settings' || pathname === '/api/pilot-postgres/notification-settings')) {
    if (!requirePostgres(res)) return;
    try {
      const row = (await pgMdcPool.query("SELECT * FROM admin_notification_settings WHERE id = 'default'")).rows[0];
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({
        ok: true,
        dbType: 'postgres',
        dbName: 'DB-MDC',
        settings: {
          lineNotifyToken: row?.line_notify_token || '',
          emailRecipients: row?.email_recipients || '',
          notifyOnApiSuccess: row ? Boolean(row.notify_on_api_success) : true,
          notifyOnApiError: row ? Boolean(row.notify_on_api_error) : true
        }
      }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/notification-settings' || pathname === '/api/pilot-postgres/notification-settings')) {
    if (!requirePostgres(res)) return;
    try {
      const b = await readJsonBody(req);
      const now = new Date().toISOString();
      const lineToken = b.lineNotifyToken || b.line_notify_token || '';
      const emailRecipients = b.emailRecipients || b.email_recipients || '';
      const notifySuccess = b.notifyOnApiSuccess !== undefined ? (b.notifyOnApiSuccess ? 1 : 0) : 1;
      const notifyError = b.notifyOnApiError !== undefined ? (b.notifyOnApiError ? 1 : 0) : 1;

      await pgMdcPool.query(`
        INSERT INTO admin_notification_settings (id, line_notify_token, email_recipients, notify_on_api_success, notify_on_api_error, updated_at)
        VALUES ('default', $1, $2, $3, $4, $5)
        ON CONFLICT (id) DO UPDATE SET
          line_notify_token = EXCLUDED.line_notify_token,
          email_recipients = EXCLUDED.email_recipients,
          notify_on_api_success = EXCLUDED.notify_on_api_success,
          notify_on_api_error = EXCLUDED.notify_on_api_error,
          updated_at = EXCLUDED.updated_at
      `, [lineToken, emailRecipients, notifySuccess, notifyError, now]);

      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, dbType: 'postgres', dbName: 'DB-MDC', message: 'บันทึกการตั้งค่าแจ้งเตือนสำเร็จ' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // 18. POST /api/pilot-sqlite/send-alert
  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/send-alert' || pathname === '/api/pilot-postgres/send-alert')) {
    if (!requirePostgres(res)) return;
    try {
      const b = await readJsonBody(req);
      const subject = b.subject || '🔔 แจ้งเตือนระบบ MDC Dataset';
      const message = b.message || 'ทดสอบการส่งการแจ้งเตือนจากระบบศูนย์คุณธรรม';
      const sendResult = await sendAdminAlertNotification(subject, message);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, sendResult }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // 19. GET & POST & DELETE /api/pilot-sqlite/synergy-initiatives
  if (req.method === 'GET' && (pathname === '/api/pilot-sqlite/synergy-initiatives' || pathname === '/api/pilot-postgres/synergy-initiatives')) {
    if (!requirePostgres(res)) return;
    try {
      const rows = (await pgMdcPool.query('SELECT * FROM synergy_initiatives_registry ORDER BY updated_at DESC')).rows;
      const formatted = rows.map(r => {
        let internalIds = [];
        let externalIds = [];
        try {
          if (r.internal_table_ids_json) internalIds = JSON.parse(r.internal_table_ids_json);
        } catch {}
        try {
          if (r.external_table_ids_json) externalIds = JSON.parse(r.external_table_ids_json);
        } catch {}
        if (!Array.isArray(internalIds) || internalIds.length === 0) {
          internalIds = r.internal_table_id ? String(r.internal_table_id).split(',').map(s => s.trim()).filter(Boolean) : [];
        }
        if (!Array.isArray(externalIds) || externalIds.length === 0) {
          externalIds = r.external_table_id ? String(r.external_table_id).split(',').map(s => s.trim()).filter(Boolean) : [];
        }
        return {
          id: r.id,
          domainId: r.domain_id,
          dimensionId: r.dimension_id,
          title: r.title,
          description: r.description || '',
          internalTableId: internalIds[0] || r.internal_table_id || '',
          externalTableId: externalIds[0] || r.external_table_id || '',
          internalTableIds: internalIds,
          externalTableIds: externalIds,
          compatibilityScore: r.compatibility_score,
          compatibilityDimensions: r.compatibility_dimensions_json ? JSON.parse(r.compatibility_dimensions_json) : null,
          isPublishedToMain: Boolean(r.is_published_to_main),
          createdAt: r.created_at,
          updatedAt: r.updated_at
        };
      });
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, initiatives: formatted, dbType: 'postgres', dbName: 'DB-MDC' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/synergy-initiatives' || pathname === '/api/pilot-postgres/synergy-initiatives')) {
    if (!requirePostgres(res)) return;
    try {
      const b = await readJsonBody(req);
      const now = new Date().toISOString();
      const id = b.id || `syn_${Date.now()}`;
      const domainId = b.domainId || b.domain_id || 'moral-index';
      const dimensionId = b.dimensionId || b.dimension_id || 'overview';
      const title = b.title || 'Synergy หัวข้อใหม่';
      const description = String(b.description || '').trim();
      const internalTableIds = Array.isArray(b.internalTableIds)
        ? b.internalTableIds.map((x) => String(x || '').trim()).filter(Boolean)
        : (b.internalTableId || b.internal_table_id ? [String(b.internalTableId || b.internal_table_id).trim()].filter(Boolean) : []);
      const externalTableIds = Array.isArray(b.externalTableIds)
        ? b.externalTableIds.map((x) => String(x || '').trim()).filter(Boolean)
        : (b.externalTableId || b.external_table_id ? [String(b.externalTableId || b.external_table_id).trim()].filter(Boolean) : []);
      const internalTableId = internalTableIds[0] || '';
      const externalTableId = externalTableIds[0] || '';
      const score = Number(b.compatibilityScore || 0);
      const compatJson = b.compatibilityDimensions ? JSON.stringify(b.compatibilityDimensions) : null;
      const isPublished = b.isPublishedToMain ? 1 : 0;

      await pgMdcPool.query(`
        INSERT INTO synergy_initiatives_registry 
        (id, domain_id, dimension_id, title, description, internal_table_id, external_table_id, internal_table_ids_json, external_table_ids_json, compatibility_score, compatibility_dimensions_json, is_published_to_main, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
        ON CONFLICT (id) DO UPDATE SET
          domain_id = EXCLUDED.domain_id,
          dimension_id = EXCLUDED.dimension_id,
          title = EXCLUDED.title,
          description = EXCLUDED.description,
          internal_table_id = EXCLUDED.internal_table_id,
          external_table_id = EXCLUDED.external_table_id,
          internal_table_ids_json = EXCLUDED.internal_table_ids_json,
          external_table_ids_json = EXCLUDED.external_table_ids_json,
          compatibility_score = EXCLUDED.compatibility_score,
          compatibility_dimensions_json = EXCLUDED.compatibility_dimensions_json,
          is_published_to_main = EXCLUDED.is_published_to_main,
          updated_at = EXCLUDED.updated_at
      `, [id, domainId, dimensionId, title, description, internalTableId, externalTableId, JSON.stringify(internalTableIds), JSON.stringify(externalTableIds), score, compatJson, isPublished, now, now]);

      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, id, dbType: 'postgres', dbName: 'DB-MDC', message: 'บันทึก Synergy Initiative สำเร็จ' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  if (req.method === 'DELETE' && (pathname === '/api/pilot-sqlite/synergy-initiatives' || pathname === '/api/pilot-postgres/synergy-initiatives')) {
    if (!requirePostgres(res)) return;
    try {
      const id = urlObj.searchParams.get('id');
      if (id) {
        await pgMdcPool.query('DELETE FROM synergy_initiatives_registry WHERE id = $1', [id]);
        await pgMdcPool.query('DELETE FROM generated_synergy_dashboards WHERE initiative_id = $1', [id]);
      }
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, id, dbType: 'postgres', dbName: 'DB-MDC', message: 'ลบ Synergy Initiative สำเร็จ' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // 19b. GET & POST & DELETE /api/pilot-sqlite/synergy-dimensions (Custom Main Synergy Dimensions in PostgreSQL DB-MDC)
  if (req.method === 'GET' && (pathname === '/api/pilot-sqlite/synergy-dimensions' || pathname === '/api/pilot-postgres/synergy-dimensions')) {
    if (!requirePostgres(res)) return;
    try {
      const domainIdFilter = String(urlObj.searchParams.get('domainId') || '').trim();
      const queryRes = domainIdFilter
        ? await pgMdcPool.query('SELECT * FROM synergy_dimensions WHERE domain_id = $1 ORDER BY created_at DESC', [domainIdFilter])
        : await pgMdcPool.query('SELECT * FROM synergy_dimensions ORDER BY created_at DESC');
      const dimensions = queryRes.rows.map((r) => ({
        id: r.id,
        domainId: r.domain_id,
        title: r.title,
        description: r.description || '',
        iconName: r.icon_name || 'Sparkles',
        color: r.color || '#0284c7',
        isCustom: true,
        createdAt: r.created_at,
        updatedAt: r.updated_at
      }));
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, dimensions, dbType: 'postgres', dbName: 'DB-MDC' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/synergy-dimensions' || pathname === '/api/pilot-postgres/synergy-dimensions')) {
    if (!requirePostgres(res)) return;
    try {
      const b = await readJsonBody(req);
      const now = new Date().toISOString();
      const id = String(b.id || `dim_${Date.now().toString().slice(-7)}`).trim();
      const domainId = String(b.domainId || b.domain_id || 'moral-index').trim();
      const title = String(b.title || '').trim();
      if (!title) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: 'กรุณาระบุชื่อหัวข้อหลัก Synergy' }));
        return;
      }
      const description = String(b.description || `หัวข้อหลักสำหรับเชื่อมโยงและชี้ข้อมูล Synergy: ${title}`).trim();
      const iconName = String(b.iconName || b.icon_name || 'Sparkles').trim();
      const color = String(b.color || '#0284c7').trim();

      await pgMdcPool.query(
        `INSERT INTO synergy_dimensions (id, domain_id, title, description, icon_name, color, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $7)
         ON CONFLICT (id) DO UPDATE SET
           domain_id = EXCLUDED.domain_id,
           title = EXCLUDED.title,
           description = EXCLUDED.description,
           icon_name = EXCLUDED.icon_name,
           color = EXCLUDED.color,
           updated_at = EXCLUDED.updated_at`,
        [id, domainId, title, description, iconName, color, now]
      );

      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({
        ok: true,
        dimension: { id, domainId, title, description, iconName, color, isCustom: true, createdAt: now, updatedAt: now },
        dbType: 'postgres',
        dbName: 'DB-MDC'
      }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  if (req.method === 'DELETE' && (pathname === '/api/pilot-sqlite/synergy-dimensions' || pathname === '/api/pilot-postgres/synergy-dimensions')) {
    if (!requirePostgres(res)) return;
    try {
      const id = String(urlObj.searchParams.get('id') || '').trim();
      if (id) {
        await pgMdcPool.query('DELETE FROM synergy_dimensions WHERE id = $1', [id]);
        await pgMdcPool.query('DELETE FROM synergy_initiatives_registry WHERE dimension_id = $1', [id]);
        await pgMdcPool.query('DELETE FROM generated_synergy_dashboards WHERE dimension_id = $1', [id]);
      }
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, id, dbType: 'postgres', dbName: 'DB-MDC' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // 20. GET & POST & DELETE /api/pilot-sqlite/mdc-topics (Custom MDC Core Topics stored strictly in PostgreSQL DB-MDC)
  const SYSTEM_MDC_TOPIC_IDS = new Set(['moral-index', 'life-capital', 'moral-credit', 'moral-lecturers']);

  if (req.method === 'GET' && (pathname === '/api/pilot-sqlite/mdc-topics' || pathname === '/api/pilot-postgres/mdc-topics')) {
    if (!requirePostgres(res)) return;
    try {
      const rows = (await pgMdcPool.query('SELECT * FROM mdc_core_topics ORDER BY order_index ASC, created_at ASC')).rows;
      const topics = rows.map((r) => ({
        id: r.id,
        title: r.title,
        description: r.description || '',
        iconName: r.icon_name || 'FolderKanban',
        color: r.color || '#0284c7',
        orderIndex: Number(r.order_index ?? 100),
        isSystem: Boolean(r.is_system) || SYSTEM_MDC_TOPIC_IDS.has(r.id),
        createdAt: r.created_at,
        updatedAt: r.updated_at
      }));
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, topics, dbType: 'postgres', dbName: 'DB-MDC' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/mdc-topics' || pathname === '/api/pilot-postgres/mdc-topics')) {
    if (!requirePostgres(res)) return;
    try {
      const b = await readJsonBody(req);
      const title = String(b.title || b.domainTitle || '').trim();
      if (!title) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: 'กรุณาระบุชื่อหัวข้อข้อมูลศูนย์คุณธรรม' }));
        return;
      }
      const rawId = String(b.id || b.domainId || '').trim();
      const id = rawId
        ? rawId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64)
        : `mdc_topic_${Date.now()}`;
      const isSystemTopic = SYSTEM_MDC_TOPIC_IDS.has(id);
      const description = String(b.description || '').trim();
      const iconName = String(b.iconName || b.icon_name || 'FolderKanban').trim().slice(0, 40);
      const color = /^#[0-9a-fA-F]{3,8}$/.test(String(b.color || '').trim()) ? String(b.color).trim() : '#0284c7';
      const defaultOrderMap = { 'moral-index': 1, 'life-capital': 2, 'moral-credit': 3, 'moral-lecturers': 4 };
      const orderIndex = Number.isFinite(Number(b.orderIndex ?? b.order_index))
        ? Number(b.orderIndex ?? b.order_index)
        : (defaultOrderMap[id] ?? 100);
      const now = new Date().toISOString();

      await pgMdcPool.query(`
        INSERT INTO mdc_core_topics (id, title, description, icon_name, color, order_index, is_system, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        ON CONFLICT (id) DO UPDATE SET
          title = EXCLUDED.title,
          description = EXCLUDED.description,
          icon_name = EXCLUDED.icon_name,
          color = EXCLUDED.color,
          order_index = EXCLUDED.order_index,
          is_system = EXCLUDED.is_system,
          updated_at = EXCLUDED.updated_at
      `, [id, title, description, iconName, color, orderIndex, isSystemTopic ? 1 : 0, now, now]);

      const topic = {
        id,
        title,
        description,
        iconName,
        color,
        orderIndex,
        isSystem: isSystemTopic,
        createdAt: now,
        updatedAt: now
      };
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, id, topic, dbType: 'postgres', dbName: 'DB-MDC', message: 'บันทึกหัวข้อข้อมูลศูนย์คุณธรรมสำเร็จ' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  if (req.method === 'DELETE' && (pathname === '/api/pilot-sqlite/mdc-topics' || pathname === '/api/pilot-postgres/mdc-topics')) {
    if (!requirePostgres(res)) return;
    try {
      const id = String(urlObj.searchParams.get('id') || '').trim();
      const deleteDatasets = urlObj.searchParams.get('deleteDatasets') === '1' || urlObj.searchParams.get('deleteDatasets') === 'true';
      if (!id) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: 'Missing topic id' }));
        return;
      }
      if (SYSTEM_MDC_TOPIC_IDS.has(id)) {
        res.statusCode = 409;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: 'ไม่สามารถลบหัวข้อนี้ได้ เนื่องจากยังมีชุดข้อมูลหลักอยู่ในหัวข้อนี้' }));
        return;
      }
      const cntRes = await pgMdcPool.query(
        "SELECT COUNT(*)::int AS cnt FROM central_dataset_pool WHERE category = 'mdc_core' AND domain_id = $1",
        [id]
      );
      const existingDatasetsCount = Number(cntRes.rows?.[0]?.cnt || 0);
      if (existingDatasetsCount > 0) {
        res.statusCode = 409;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({
          ok: false,
          error: `ไม่สามารถลบหัวข้อนี้ได้ เนื่องจากยังมีชุดข้อมูลอยู่ ${existingDatasetsCount} ตาราง กรุณาลบชุดข้อมูลในหัวข้อนี้ให้หมดก่อน`
        }));
        return;
      }
      await pgMdcPool.query('DELETE FROM mdc_core_topics WHERE id = $1', [id]);
      await pgMdcPool.query('DELETE FROM generated_topic_dashboards WHERE topic_id = $1', [id]);
      // Clean up deleted custom topic ID from any external datasets' synergy_domains_json tags
      try {
        const taggedRows = (await pgMdcPool.query('SELECT id, synergy_domains_json FROM central_dataset_pool WHERE synergy_domains_json IS NOT NULL')).rows;
        const cleanupNow = new Date().toISOString();
        for (const row of taggedRows) {
          try {
            const arr = JSON.parse(row.synergy_domains_json);
            if (Array.isArray(arr) && arr.includes(id)) {
              const nextArr = arr.filter((x) => x !== id);
              await pgMdcPool.query(
                'UPDATE central_dataset_pool SET synergy_domains_json = $1, updated_at = $2 WHERE id = $3',
                [JSON.stringify(nextArr), cleanupNow, row.id]
              );
            }
          } catch {}
        }
      } catch {}
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, id, deleteDatasets, dbType: 'postgres', dbName: 'DB-MDC', message: 'ลบหัวข้อข้อมูลศูนย์คุณธรรมสำเร็จ' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // 21. GET & POST & DELETE /api/pilot-sqlite/external-agencies (Custom External Partner Agencies stored strictly in PostgreSQL DB-MDC)
  if (req.method === 'GET' && (pathname === '/api/pilot-sqlite/external-agencies' || pathname === '/api/pilot-postgres/external-agencies')) {
    if (!requirePostgres(res)) return;
    try {
      const rows = (await pgMdcPool.query('SELECT * FROM external_partner_agencies ORDER BY created_at ASC')).rows;
      const agencies = rows.map((r) => ({
        id: r.id,
        name: r.name,
        shortName: r.short_name || '',
        website: r.website || '',
        description: r.description || '',
        isSystem: Boolean(r.is_system),
        createdAt: r.created_at,
        updatedAt: r.updated_at
      }));
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, agencies, dbType: 'postgres', dbName: 'DB-MDC' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/external-agencies' || pathname === '/api/pilot-postgres/external-agencies')) {
    if (!requirePostgres(res)) return;
    try {
      const b = await readJsonBody(req);
      const name = String(b.name || b.agency || '').trim();
      if (!name) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: 'กรุณาระบุชื่อหน่วยงาน' }));
        return;
      }
      const rawId = String(b.id || '').trim();
      const id = rawId
        ? rawId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64)
        : `ext_agency_${Date.now()}`;
      const shortName = String(b.shortName || b.short_name || '').trim().slice(0, 80);
      const website = String(b.website || '').trim().slice(0, 300);
      const description = String(b.description || '').trim().slice(0, 600);
      const now = new Date().toISOString();

      // Check existing record by id (if editing) & guard against duplicate names
      const existingById = (await pgMdcPool.query('SELECT * FROM external_partner_agencies WHERE id = $1', [id])).rows[0];
      if (existingById && Boolean(existingById.is_system)) {
        res.statusCode = 403;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: 'ไม่สามารถแก้ไขหน่วยงานหลักของระบบได้' }));
        return;
      }
      const dupCheck = (await pgMdcPool.query(
        'SELECT id FROM external_partner_agencies WHERE LOWER(TRIM(name)) = LOWER(TRIM($1)) AND id != $2',
        [name, id]
      )).rows;
      if (dupCheck.length > 0) {
        res.statusCode = 409;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: `มีหน่วยงานชื่อ "${name}" อยู่ในระบบแล้ว` }));
        return;
      }

      await pgMdcPool.query(`
        INSERT INTO external_partner_agencies (id, name, short_name, website, description, is_system, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, 0, $6, $7)
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          short_name = EXCLUDED.short_name,
          website = EXCLUDED.website,
          description = EXCLUDED.description,
          updated_at = EXCLUDED.updated_at
      `, [id, name, shortName, website, description, now, now]);

      // Keep any linked external datasets in central_dataset_pool synchronized if agency name/website changed
      if (existingById && existingById.name) {
        await pgMdcPool.query(
          "UPDATE central_dataset_pool SET source_agency = $1, source_website = CASE WHEN $2 <> '' THEN $2 ELSE source_website END, updated_at = $3 WHERE COALESCE(category, 'external_agency') != 'mdc_core' AND source_agency = $4",
          [name, website, now, existingById.name]
        );
      }

      const agency = {
        id,
        name,
        shortName,
        website,
        description,
        isSystem: false,
        createdAt: existingById?.created_at || now,
        updatedAt: now
      };
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, id, agency, dbType: 'postgres', dbName: 'DB-MDC', message: 'บันทึกหน่วยงานภายนอกสำเร็จ' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  if (req.method === 'DELETE' && (pathname === '/api/pilot-sqlite/external-agencies' || pathname === '/api/pilot-postgres/external-agencies')) {
    if (!requirePostgres(res)) return;
    try {
      const id = String(urlObj.searchParams.get('id') || '').trim();
      const deleteDatasets = urlObj.searchParams.get('deleteDatasets') === '1' || urlObj.searchParams.get('deleteDatasets') === 'true';
      if (!id) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: 'Missing agency id' }));
        return;
      }
      const existing = (await pgMdcPool.query('SELECT * FROM external_partner_agencies WHERE id = $1', [id])).rows[0];
      if (existing && Boolean(existing.is_system)) {
        res.statusCode = 403;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: 'ไม่สามารถลบหน่วยงานหลักของระบบได้' }));
        return;
      }
      await pgMdcPool.query('DELETE FROM external_partner_agencies WHERE id = $1', [id]);
      if (deleteDatasets && existing?.name) {
        await pgMdcPool.query(
          "DELETE FROM central_dataset_pool WHERE COALESCE(category, 'external_agency') != 'mdc_core' AND source_agency = $1",
          [existing.name]
        );
      }
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, id, deleteDatasets, dbType: 'postgres', dbName: 'DB-MDC', message: 'ลบหน่วยงานภายนอกสำเร็จ' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // 22. GET /api/pilot-sqlite/central-datasets/topic-full?domainId=... (100% full rows for AI Dashboard generation)
  if (req.method === 'GET' && (pathname === '/api/pilot-sqlite/central-datasets/topic-full' || pathname === '/api/pilot-postgres/central-datasets/topic-full')) {
    if (!requirePostgres(res)) return;
    try {
      const domainId = String(urlObj.searchParams.get('domainId') || '').trim();
      if (!domainId) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: 'Missing domainId parameter' }));
        return;
      }
      const resDb = await pgMdcPool.query(
        "SELECT * FROM central_dataset_pool WHERE category = 'mdc_core' AND domain_id = $1 ORDER BY updated_at DESC",
        [domainId]
      );
      const datasets = resDb.rows.map((r) => {
        let rawArr = [];
        let cleansedArr = [];
        try { rawArr = r.raw_data_json ? JSON.parse(r.raw_data_json) : []; } catch {}
        try { cleansedArr = r.cleansed_data_json ? JSON.parse(r.cleansed_data_json) : []; } catch {}
        const useCleansed = Boolean(r.is_cleansed) && Array.isArray(cleansedArr) && cleansedArr.length > 0;
        const activeRows = useCleansed ? cleansedArr : (Array.isArray(rawArr) ? rawArr : []);
        return {
          id: r.id,
          name: r.name,
          domainId: r.domain_id,
          sourceType: r.source_type || 'CSV/Excel',
          sourceAgency: r.source_agency || 'ศูนย์คุณธรรม (องค์การมหาชน)',
          isCleansed: Boolean(r.is_cleansed),
          isReadyForSynergy: Boolean(r.is_ready_for_synergy),
          usingCleansedRows: useCleansed,
          rowCount: activeRows.length,
          columnCount: activeRows.length > 0 ? Object.keys(activeRows[0] || {}).length : Number(r.column_count || 0),
          rows: activeRows,
          updatedAt: r.updated_at
        };
      });
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, domainId, datasets, dbType: 'postgres', dbName: 'DB-MDC' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // 23. GET & POST & DELETE /api/pilot-sqlite/generated-dashboards (AI Generated Topic Dashboards stored strictly in PostgreSQL DB-MDC)
  if (req.method === 'GET' && (pathname === '/api/pilot-sqlite/generated-dashboards' || pathname === '/api/pilot-postgres/generated-dashboards')) {
    if (!requirePostgres(res)) return;
    try {
      const topicIdFilter = String(urlObj.searchParams.get('topicId') || '').trim();
      const queryRes = topicIdFilter
        ? await pgMdcPool.query('SELECT * FROM generated_topic_dashboards WHERE topic_id = $1 ORDER BY updated_at DESC', [topicIdFilter])
        : await pgMdcPool.query('SELECT * FROM generated_topic_dashboards ORDER BY created_at ASC');

      const topicMetaRows = (await pgMdcPool.query('SELECT id, title, color, icon_name FROM mdc_core_topics')).rows;
      const topicMetaMap = new Map(topicMetaRows.map((t) => [t.id, t]));

      const dashboards = queryRes.rows.map((r) => {
        const liveMeta = topicMetaMap.get(r.topic_id);
        let spec = null;
        let sourceSummary = {};
        try { spec = JSON.parse(r.dashboard_spec_json); } catch {}
        try { sourceSummary = r.source_summary_json ? JSON.parse(r.source_summary_json) : {}; } catch {}
        return {
          topicId: r.topic_id,
          topicTitle: liveMeta?.title || r.topic_title,
          topicColor: liveMeta?.color || r.topic_color || '#0284c7',
          topicIcon: liveMeta?.icon_name || r.topic_icon || 'FolderKanban',
          isSystemTopic: Boolean(r.is_system_topic) || SYSTEM_MDC_TOPIC_IDS.has(r.topic_id),
          prompt: r.prompt || '',
          modelUsed: r.model_used || '',
          aiEngineMode: r.ai_engine_mode || 'openrouter',
          dashboardSpec: spec,
          sourceSummary,
          createdAt: r.created_at,
          updatedAt: r.updated_at
        };
      });
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, dashboards, dbType: 'postgres', dbName: 'DB-MDC' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/generated-dashboards' || pathname === '/api/pilot-postgres/generated-dashboards')) {
    if (!requirePostgres(res)) return;
    try {
      const b = await readJsonBody(req);
      const topicId = String(b.topicId || b.topic_id || '').trim();
      const topicTitle = String(b.topicTitle || b.topic_title || '').trim();
      const prompt = String(b.prompt || '').trim();
      if (!topicId || !topicTitle || !b.dashboardSpec) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: 'Missing topicId, topicTitle, or dashboardSpec' }));
        return;
      }
      const topicColor = /^#[0-9a-fA-F]{3,8}$/.test(String(b.topicColor || '').trim()) ? String(b.topicColor).trim() : '#0284c7';
      const topicIcon = String(b.topicIcon || 'FolderKanban').trim().slice(0, 40);
      const isSystemTopic = SYSTEM_MDC_TOPIC_IDS.has(topicId) || Boolean(b.isSystemTopic) ? 1 : 0;
      const modelUsed = String(b.modelUsed || '').trim().slice(0, 120);
      const aiEngineMode = String(b.aiEngineMode || 'openrouter').trim().slice(0, 40);
      const dashboardSpecJson = typeof b.dashboardSpec === 'string' ? b.dashboardSpec : JSON.stringify(b.dashboardSpec);
      const sourceSummaryJson = typeof b.sourceSummary === 'string' ? b.sourceSummary : JSON.stringify(b.sourceSummary || {});
      const now = new Date().toISOString();

      await pgMdcPool.query(`
        INSERT INTO generated_topic_dashboards
          (topic_id, topic_title, topic_color, topic_icon, is_system_topic, prompt, model_used, ai_engine_mode, dashboard_spec_json, source_summary_json, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        ON CONFLICT (topic_id) DO UPDATE SET
          topic_title = EXCLUDED.topic_title,
          topic_color = EXCLUDED.topic_color,
          topic_icon = EXCLUDED.topic_icon,
          is_system_topic = EXCLUDED.is_system_topic,
          prompt = EXCLUDED.prompt,
          model_used = EXCLUDED.model_used,
          ai_engine_mode = EXCLUDED.ai_engine_mode,
          dashboard_spec_json = EXCLUDED.dashboard_spec_json,
          source_summary_json = EXCLUDED.source_summary_json,
          updated_at = EXCLUDED.updated_at
      `, [topicId, topicTitle, topicColor, topicIcon, isSystemTopic, prompt, modelUsed, aiEngineMode, dashboardSpecJson, sourceSummaryJson, now, now]);

      const dashboard = {
        topicId,
        topicTitle,
        topicColor,
        topicIcon,
        isSystemTopic: Boolean(isSystemTopic),
        prompt,
        modelUsed,
        aiEngineMode,
        dashboardSpec: typeof b.dashboardSpec === 'string' ? JSON.parse(b.dashboardSpec) : b.dashboardSpec,
        sourceSummary: typeof b.sourceSummary === 'string' ? JSON.parse(b.sourceSummary) : (b.sourceSummary || {}),
        createdAt: now,
        updatedAt: now
      };
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, topicId, dashboard, dbType: 'postgres', dbName: 'DB-MDC', message: 'บันทึก Dashboard ลง PostgreSQL DB-MDC สำเร็จ' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  if (req.method === 'DELETE' && (pathname === '/api/pilot-sqlite/generated-dashboards' || pathname === '/api/pilot-postgres/generated-dashboards')) {
    if (!requirePostgres(res)) return;
    try {
      const topicId = String(urlObj.searchParams.get('topicId') || '').trim();
      if (!topicId) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: 'Missing topicId' }));
        return;
      }
      await pgMdcPool.query('DELETE FROM generated_topic_dashboards WHERE topic_id = $1', [topicId]);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, topicId, dbType: 'postgres', dbName: 'DB-MDC', message: 'ลบ Dashboard เรียบร้อยแล้ว' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // 24. POST /api/pilot-sqlite/central-datasets/by-ids (100% full rows for any MDC + External dataset IDs used in Synergy)
  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/central-datasets/by-ids' || pathname === '/api/pilot-postgres/central-datasets/by-ids')) {
    if (!requirePostgres(res)) return;
    try {
      const b = await readJsonBody(req);
      const ids = Array.isArray(b.ids) ? b.ids.map((x) => String(x || '').trim()).filter(Boolean) : [];
      if (ids.length === 0) {
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: true, datasets: [], dbType: 'postgres', dbName: 'DB-MDC' }));
        return;
      }
      const resDb = await pgMdcPool.query(
        'SELECT * FROM central_dataset_pool WHERE id = ANY($1::text[])',
        [ids]
      );
      const datasets = resDb.rows.map((r) => {
        let rawArr = [];
        let cleansedArr = [];
        try { rawArr = r.raw_data_json ? JSON.parse(r.raw_data_json) : []; } catch {}
        try { cleansedArr = r.cleansed_data_json ? JSON.parse(r.cleansed_data_json) : []; } catch {}
        const useCleansed = Boolean(r.is_cleansed) && Array.isArray(cleansedArr) && cleansedArr.length > 0;
        const activeRows = useCleansed ? cleansedArr : (Array.isArray(rawArr) ? rawArr : []);
        return {
          id: r.id,
          name: r.name,
          category: r.category || 'external_agency',
          domainId: r.domain_id || '',
          sourceType: r.source_type || 'CSV/Excel',
          sourceAgency: r.source_agency || (r.category === 'mdc_core' ? 'ศูนย์คุณธรรม (องค์การมหาชน)' : 'หน่วยงานพันธมิตร'),
          isCleansed: Boolean(r.is_cleansed),
          isReadyForSynergy: Boolean(r.is_ready_for_synergy),
          usingCleansedRows: useCleansed,
          rowCount: activeRows.length,
          columnCount: activeRows.length > 0 ? Object.keys(activeRows[0] || {}).length : Number(r.column_count || 0),
          rows: activeRows,
          updatedAt: r.updated_at
        };
      });
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, datasets, dbType: 'postgres', dbName: 'DB-MDC' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // 25. GET / POST / PUBLISH / DELETE /api/pilot-sqlite/generated-synergy-dashboards (PostgreSQL DB-MDC)
  if (req.method === 'GET' && (pathname === '/api/pilot-sqlite/generated-synergy-dashboards' || pathname === '/api/pilot-postgres/generated-synergy-dashboards')) {
    if (!requirePostgres(res)) return;
    try {
      const initiativeIdFilter = String(urlObj.searchParams.get('initiativeId') || '').trim();
      const domainIdFilter = String(urlObj.searchParams.get('domainId') || '').trim();
      const publishedOnly = urlObj.searchParams.get('publishedOnly') === '1' || urlObj.searchParams.get('publishedOnly') === 'true';

      const clauses = [];
      const params = [];
      if (initiativeIdFilter) {
        params.push(initiativeIdFilter);
        clauses.push(`initiative_id = $${params.length}`);
      }
      if (domainIdFilter) {
        params.push(domainIdFilter);
        clauses.push(`domain_id = $${params.length}`);
      }
      if (publishedOnly) {
        clauses.push('is_published = 1');
      }
      const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
      const queryRes = await pgMdcPool.query(
        `SELECT * FROM generated_synergy_dashboards ${whereSql} ORDER BY updated_at DESC`,
        params
      );

      const topicMetaRows = (await pgMdcPool.query('SELECT id, title, color FROM mdc_core_topics')).rows;
      const topicMetaMap = new Map(topicMetaRows.map((t) => [t.id, t]));

      const dashboards = queryRes.rows.map((r) => {
        const liveMeta = topicMetaMap.get(r.domain_id);
        let spec = null;
        let synergySummary = null;
        let sourceSummary = {};
        let internalTableIds = [];
        let externalTableIds = [];
        try { spec = r.dashboard_spec_json ? JSON.parse(r.dashboard_spec_json) : null; } catch {}
        try { synergySummary = r.synergy_summary_json ? JSON.parse(r.synergy_summary_json) : null; } catch {}
        try { sourceSummary = r.source_summary_json ? JSON.parse(r.source_summary_json) : {}; } catch {}
        try { internalTableIds = r.internal_table_ids_json ? JSON.parse(r.internal_table_ids_json) : []; } catch {}
        try { externalTableIds = r.external_table_ids_json ? JSON.parse(r.external_table_ids_json) : []; } catch {}
        return {
          initiativeId: r.initiative_id,
          domainId: r.domain_id,
          domainTitle: liveMeta?.title || r.domain_title,
          dimensionId: r.dimension_id || 'synergy_topics',
          dimensionTitle: r.dimension_title || 'หัวข้อ Synergy',
          topicTitle: r.topic_title,
          accentColor: liveMeta?.color || r.accent_color || '#0284c7',
          synergyPrompt: r.synergy_prompt || '',
          synergySummary,
          prompt: r.prompt || '',
          modelUsed: r.model_used || '',
          aiEngineMode: r.ai_engine_mode || 'openrouter',
          internalTableIds: Array.isArray(internalTableIds) ? internalTableIds : [],
          externalTableIds: Array.isArray(externalTableIds) ? externalTableIds : [],
          compatibilityScore: Number(r.compatibility_score || 0),
          dashboardSpec: spec,
          sourceSummary,
          status: r.is_published ? 'published' : (r.status || 'draft'),
          isPublished: Boolean(r.is_published),
          publishedAt: r.published_at || '',
          createdAt: r.created_at,
          updatedAt: r.updated_at
        };
      });
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, dashboards, dbType: 'postgres', dbName: 'DB-MDC' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/generated-synergy-dashboards/publish' || pathname === '/api/pilot-postgres/generated-synergy-dashboards/publish')) {
    if (!requirePostgres(res)) return;
    try {
      const b = await readJsonBody(req);
      const initiativeId = String(b.initiativeId || b.initiative_id || '').trim();
      const isPublished = b.isPublished !== false;
      if (!initiativeId) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: 'Missing initiativeId' }));
        return;
      }
      const now = new Date().toISOString();
      const status = isPublished ? 'published' : 'draft';
      const pubFlag = isPublished ? 1 : 0;
      const pubAt = isPublished ? now : '';

      const upd = await pgMdcPool.query(
        `UPDATE generated_synergy_dashboards
         SET status = $1, is_published = $2, published_at = $3, updated_at = $4
         WHERE initiative_id = $5
         RETURNING initiative_id`,
        [status, pubFlag, pubAt, now, initiativeId]
      );
      if (upd.rowCount === 0) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: 'ไม่พบต้นแบบ Dashboard Synergy กรุณากดสร้างต้นแบบก่อน Public' }));
        return;
      }
      await pgMdcPool.query(
        `UPDATE synergy_initiatives_registry SET is_published_to_main = $1, updated_at = $2 WHERE id = $3`,
        [pubFlag, now, initiativeId]
      );

      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({
        ok: true,
        initiativeId,
        status,
        isPublished,
        publishedAt: pubAt,
        dbType: 'postgres',
        dbName: 'DB-MDC',
        message: isPublished ? 'เผยแพร่ (Public) Dashboard Synergy ไปยังหน้าวิเคราะห์สำเร็จ' : 'ยกเลิกการเผยแพร่กลับเป็นต้นแบบแล้ว'
      }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/generated-synergy-dashboards' || pathname === '/api/pilot-postgres/generated-synergy-dashboards')) {
    if (!requirePostgres(res)) return;
    try {
      const b = await readJsonBody(req);
      const initiativeId = String(b.initiativeId || b.initiative_id || '').trim();
      const domainId = String(b.domainId || b.domain_id || '').trim();
      const domainTitle = String(b.domainTitle || b.domain_title || domainId).trim();
      const dimensionId = String(b.dimensionId || b.dimension_id || 'overview').trim();
      const dimensionTitle = String(b.dimensionTitle || b.dimension_title || 'ภาพรวม').trim();
      const topicTitle = String(b.topicTitle || b.topic_title || '').trim();
      const prompt = String(b.prompt || '').trim();
      const synergyPrompt = String(b.synergyPrompt || b.synergy_prompt || '').trim();
      if (!initiativeId || !domainId || !topicTitle || (!b.dashboardSpec && !b.synergySummary)) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: 'Missing initiativeId, domainId, topicTitle, or payload' }));
        return;
      }
      const existingRes = await pgMdcPool.query(
        'SELECT * FROM generated_synergy_dashboards WHERE initiative_id = $1',
        [initiativeId]
      );
      const existingRow = existingRes.rows[0] || null;

      const accentColor = /^#[0-9a-fA-F]{3,8}$/.test(String(b.accentColor || '').trim()) ? String(b.accentColor).trim() : (existingRow?.accent_color || '#0284c7');
      const modelUsed = String(b.modelUsed || existingRow?.model_used || '').trim().slice(0, 120);
      const aiEngineMode = String(b.aiEngineMode || existingRow?.ai_engine_mode || 'openrouter').trim().slice(0, 40);
      const internalTableIds = Array.isArray(b.internalTableIds) ? b.internalTableIds : [];
      const externalTableIds = Array.isArray(b.externalTableIds) ? b.externalTableIds : [];
      const compatibilityScore = Number(b.compatibilityScore ?? existingRow?.compatibility_score ?? 0);
      const effectivePrompt = prompt || existingRow?.prompt || '';
      const effectiveSynergyPrompt = synergyPrompt || existingRow?.synergy_prompt || '';
      const dashboardSpecJson = b.dashboardSpec
        ? (typeof b.dashboardSpec === 'string' ? b.dashboardSpec : JSON.stringify(b.dashboardSpec))
        : (existingRow?.dashboard_spec_json || '');
      const synergySummaryJson = b.synergySummary
        ? (typeof b.synergySummary === 'string' ? b.synergySummary : JSON.stringify(b.synergySummary))
        : (existingRow?.synergy_summary_json || null);
      const sourceSummaryJson = b.sourceSummary
        ? (typeof b.sourceSummary === 'string' ? b.sourceSummary : JSON.stringify(b.sourceSummary))
        : (existingRow?.source_summary_json || '{}');
      const isPublished = b.isPublished !== undefined
        ? (Boolean(b.isPublished) ? 1 : 0)
        : (existingRow ? Number(existingRow.is_published || 0) : 0);
      const status = isPublished ? 'published' : (dashboardSpecJson ? 'draft' : 'synergized');
      const now = new Date().toISOString();
      const publishedAt = isPublished ? (existingRow?.published_at || now) : '';

      await pgMdcPool.query(`
        INSERT INTO generated_synergy_dashboards
          (initiative_id, domain_id, domain_title, dimension_id, dimension_title, topic_title, accent_color, synergy_prompt, synergy_summary_json, prompt, model_used, ai_engine_mode, internal_table_ids_json, external_table_ids_json, compatibility_score, dashboard_spec_json, source_summary_json, status, is_published, published_at, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22)
        ON CONFLICT (initiative_id) DO UPDATE SET
          domain_id = EXCLUDED.domain_id,
          domain_title = EXCLUDED.domain_title,
          dimension_id = EXCLUDED.dimension_id,
          dimension_title = EXCLUDED.dimension_title,
          topic_title = EXCLUDED.topic_title,
          accent_color = EXCLUDED.accent_color,
          synergy_prompt = EXCLUDED.synergy_prompt,
          synergy_summary_json = EXCLUDED.synergy_summary_json,
          prompt = EXCLUDED.prompt,
          model_used = EXCLUDED.model_used,
          ai_engine_mode = EXCLUDED.ai_engine_mode,
          internal_table_ids_json = EXCLUDED.internal_table_ids_json,
          external_table_ids_json = EXCLUDED.external_table_ids_json,
          compatibility_score = EXCLUDED.compatibility_score,
          dashboard_spec_json = EXCLUDED.dashboard_spec_json,
          source_summary_json = EXCLUDED.source_summary_json,
          status = EXCLUDED.status,
          is_published = EXCLUDED.is_published,
          published_at = EXCLUDED.published_at,
          updated_at = EXCLUDED.updated_at
      `, [
        initiativeId, domainId, domainTitle, dimensionId, dimensionTitle, topicTitle, accentColor,
        effectiveSynergyPrompt, synergySummaryJson, effectivePrompt, modelUsed, aiEngineMode,
        JSON.stringify(internalTableIds), JSON.stringify(externalTableIds),
        compatibilityScore, dashboardSpecJson, sourceSummaryJson, status, isPublished, publishedAt,
        existingRow?.created_at || now, now
      ]);

      let parsedSpec = null;
      let parsedSummary = null;
      let parsedSource = {};
      try { parsedSpec = dashboardSpecJson ? JSON.parse(dashboardSpecJson) : null; } catch {}
      try { parsedSummary = synergySummaryJson ? JSON.parse(synergySummaryJson) : null; } catch {}
      try { parsedSource = sourceSummaryJson ? JSON.parse(sourceSummaryJson) : {}; } catch {}

      const dashboard = {
        initiativeId,
        domainId,
        domainTitle,
        dimensionId,
        dimensionTitle,
        topicTitle,
        accentColor,
        synergyPrompt: effectiveSynergyPrompt,
        synergySummary: parsedSummary,
        prompt: effectivePrompt,
        modelUsed,
        aiEngineMode,
        internalTableIds,
        externalTableIds,
        compatibilityScore,
        dashboardSpec: parsedSpec,
        sourceSummary: parsedSource,
        status,
        isPublished: Boolean(isPublished),
        publishedAt,
        createdAt: existingRow?.created_at || now,
        updatedAt: now
      };
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, initiativeId, dashboard, dbType: 'postgres', dbName: 'DB-MDC', message: 'บันทึกต้นแบบ Synergy Dashboard ลง PostgreSQL DB-MDC สำเร็จ' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  if (req.method === 'DELETE' && (pathname === '/api/pilot-sqlite/generated-synergy-dashboards' || pathname === '/api/pilot-postgres/generated-synergy-dashboards')) {
    if (!requirePostgres(res)) return;
    try {
      const initiativeId = String(urlObj.searchParams.get('initiativeId') || '').trim();
      if (!initiativeId) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: 'Missing initiativeId' }));
        return;
      }
      await pgMdcPool.query('DELETE FROM generated_synergy_dashboards WHERE initiative_id = $1', [initiativeId]);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, initiativeId, dbType: 'postgres', dbName: 'DB-MDC', message: 'ลบ Synergy Dashboard เรียบร้อยแล้ว' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // 26. GET / POST / DELETE /api/pilot-sqlite/saved-reports (PostgreSQL DB-MDC: Report Studio Saved Reports)
  if (req.method === 'GET' && (pathname === '/api/pilot-sqlite/saved-reports' || pathname === '/api/pilot-postgres/saved-reports')) {
    if (!requirePostgres(res)) return;
    try {
      const reportId = String(urlObj.searchParams.get('id') || '').trim();
      const sql = reportId
        ? 'SELECT * FROM saved_reports WHERE id = $1 ORDER BY updated_at DESC'
        : 'SELECT * FROM saved_reports ORDER BY updated_at DESC';
      const params = reportId ? [reportId] : [];
      const result = await pgMdcPool.query(sql, params);
      const reports = result.rows.map((r) => {
        let doc = null;
        try { doc = JSON.parse(r.document_json || 'null'); } catch {}
        return {
          id: r.id,
          title: r.title,
          subtitle: r.subtitle || '',
          sourcePageId: r.source_page_id || '',
          sourceDomainTitle: r.source_domain_title || '',
          sourceTopicTitle: r.source_topic_title || '',
          userTier: r.user_tier || 'A1',
          aspectRatio: r.aspect_ratio || 'a4-portrait',
          templateId: r.template_id || 'official-policy-brief',
          document: doc,
          createdAt: r.created_at,
          updatedAt: r.updated_at
        };
      });
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, dbType: 'postgres', dbName: 'DB-MDC', reports }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/saved-reports' || pathname === '/api/pilot-postgres/saved-reports')) {
    if (!requirePostgres(res)) return;
    try {
      const b = await readJsonBody(req);
      const doc = b.document || b;
      const id = String(b.id || doc?.id || `rep-${Date.now()}`).trim();
      const title = String(b.title || doc?.title || 'รายงานสรุปศูนย์คุณธรรม').trim();
      const subtitle = String(b.subtitle || doc?.subtitle || '').trim();
      const sourcePageId = String(b.sourcePageId || doc?.sourceMeta?.pageId || '').trim();
      const sourceDomainTitle = String(b.sourceDomainTitle || doc?.sourceMeta?.domainTitle || '').trim();
      const sourceTopicTitle = String(b.sourceTopicTitle || doc?.sourceMeta?.topicTitle || '').trim();
      const userTier = String(b.userTier || doc?.sourceMeta?.userTier || 'A1').trim();
      const aspectRatio = String(b.aspectRatio || doc?.aspectRatio || 'a4-portrait').trim();
      const templateId = String(b.templateId || doc?.templateId || 'official-policy-brief').trim();
      const now = new Date().toISOString();
      const documentToStore = { ...doc, id, title, subtitle, aspectRatio, templateId, updatedAt: now };

      await pgMdcPool.query(
        `INSERT INTO saved_reports
          (id, title, subtitle, source_page_id, source_domain_title, source_topic_title, user_tier, aspect_ratio, template_id, document_json, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         ON CONFLICT (id) DO UPDATE SET
           title = EXCLUDED.title,
           subtitle = EXCLUDED.subtitle,
           source_page_id = EXCLUDED.source_page_id,
           source_domain_title = EXCLUDED.source_domain_title,
           source_topic_title = EXCLUDED.source_topic_title,
           user_tier = EXCLUDED.user_tier,
           aspect_ratio = EXCLUDED.aspect_ratio,
           template_id = EXCLUDED.template_id,
           document_json = EXCLUDED.document_json,
           updated_at = EXCLUDED.updated_at`,
        [
          id,
          title,
          subtitle,
          sourcePageId,
          sourceDomainTitle,
          sourceTopicTitle,
          userTier,
          aspectRatio,
          templateId,
          JSON.stringify(documentToStore),
          doc?.createdAt || now,
          now
        ]
      );
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, id, dbType: 'postgres', dbName: 'DB-MDC', document: documentToStore }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  if (req.method === 'DELETE' && (pathname === '/api/pilot-sqlite/saved-reports' || pathname === '/api/pilot-postgres/saved-reports')) {
    if (!requirePostgres(res)) return;
    try {
      const id = String(urlObj.searchParams.get('id') || '').trim();
      if (!id) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: 'Missing id' }));
        return;
      }
      await pgMdcPool.query('DELETE FROM saved_reports WHERE id = $1', [id]);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, id, dbType: 'postgres', dbName: 'DB-MDC' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // 27. Agency Open API Keys Management (PostgreSQL DB-MDC)
  if (req.method === 'GET' && (pathname === '/api/pilot-sqlite/agency-api-keys' || pathname === '/api/pilot-postgres/agency-api-keys')) {
    if (!requirePostgres(res)) return;
    try {
      await ensureDefaultAgencyApiKeysPg();
      const rows = (await pgMdcPool.query('SELECT * FROM agency_api_keys ORDER BY created_at ASC')).rows;
      const agencies = rows.map((r) => ({
        agencyCode: r.agency_code,
        agencyName: r.agency_name,
        shortMenuLabel: r.short_menu_label || r.agency_name,
        ministry: r.ministry || '',
        province: r.province || 'เชียงราย',
        apiKey: r.api_key,
        isActive: Boolean(r.is_active),
        requestCount: Number(r.request_count || 0),
        lastUsedAt: r.last_used_at || '',
        createdAt: r.created_at,
        updatedAt: r.updated_at
      }));
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, agencies, dbType: 'postgres', dbName: 'DB-MDC' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  if (req.method === 'POST' && (pathname === '/api/pilot-sqlite/agency-api-keys/rotate' || pathname === '/api/pilot-postgres/agency-api-keys/rotate')) {
    if (!requirePostgres(res)) return;
    try {
      await ensureDefaultAgencyApiKeysPg();
      const b = await readJsonBody(req);
      const agencyCode = String(b.agencyCode || 'chiangrai-culture').trim();
      const prefix = agencyCode === 'chiangrai-culture' ? 'mdc_cri_' : 'mdc_ag_';
      const newKey = `${prefix}${crypto.randomBytes(16).toString('hex')}`;
      const now = new Date().toISOString();
      const upd = await pgMdcPool.query(
        'UPDATE agency_api_keys SET api_key = $1, updated_at = $2 WHERE agency_code = $3 RETURNING *',
        [newKey, now, agencyCode]
      );
      if (upd.rows.length === 0) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: `ไม่พบหน่วยงานรหัส "${agencyCode}"` }));
        return;
      }
      const r = upd.rows[0];
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({
        ok: true,
        agency: {
          agencyCode: r.agency_code,
          agencyName: r.agency_name,
          shortMenuLabel: r.short_menu_label || r.agency_name,
          ministry: r.ministry || '',
          province: r.province || 'เชียงราย',
          apiKey: r.api_key,
          isActive: Boolean(r.is_active),
          requestCount: Number(r.request_count || 0),
          lastUsedAt: r.last_used_at || '',
          createdAt: r.created_at,
          updatedAt: r.updated_at
        },
        dbType: 'postgres',
        dbName: 'DB-MDC'
      }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  res.statusCode = 404;
  res.end(JSON.stringify({ ok: false, error: 'Endpoint not found' }));
}

async function ensureDefaultAgencyApiKeysPg() {
  if (!pgMdcPool) return;
  const now = new Date().toISOString();
  for (const ag of DEFAULT_AGENCIES) {
    const prefix = ag.agencyCode === 'chiangrai-culture' ? 'mdc_cri_' : 'mdc_ag_';
    const token = `${prefix}${crypto.randomBytes(16).toString('hex')}`;
    await pgMdcPool.query(
      `INSERT INTO agency_api_keys
        (agency_code, agency_name, short_menu_label, ministry, province, api_key, is_active, request_count, last_used_at, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, 1, 0, '', $7, $7)
       ON CONFLICT (agency_code) DO NOTHING`,
      [ag.agencyCode, ag.agencyName, ag.shortMenuLabel, ag.ministry, ag.province, token, now]
    );
  }
}

async function loadMergedSynergyCatalogFromPg() {
  const canonical = flattenCanonicalTopics();
  const topicMap = new Map(canonical.map((t) => [t.id, { ...t }]));
  const domainMetaMap = new Map(
    CANONICAL_SYNERGY_DOMAINS.map((d) => [
      d.domainId,
      { domainId: d.domainId, domainTitle: d.domainTitle, pageId: d.pageId, color: d.color, description: d.description }
    ])
  );
  const dashboardMap = new Map();
  const customDimensionTitleMap = new Map();

  if (pgMdcPool) {
    try {
      const dimRows = (await pgMdcPool.query('SELECT id, title FROM synergy_dimensions')).rows;
      for (const dr of dimRows) {
        if (dr.id && dr.title) customDimensionTitleMap.set(dr.id, dr.title);
      }
    } catch {}
    try {
      const coreTopics = (await pgMdcPool.query('SELECT id, title, color, description FROM mdc_core_topics')).rows;
      for (const ct of coreTopics) {
        if (!domainMetaMap.has(ct.id)) {
          domainMetaMap.set(ct.id, {
            domainId: ct.id,
            domainTitle: ct.title || ct.id,
            pageId: `custom-dashboard:${ct.id}`,
            color: ct.color || '#0284c7',
            description: ct.description || ''
          });
        }
      }
    } catch {}

    try {
      const regRows = (await pgMdcPool.query('SELECT * FROM synergy_initiatives_registry ORDER BY updated_at DESC')).rows;
      for (const r of regRows) {
        let internalIds = [];
        let externalIds = [];
        try { internalIds = JSON.parse(r.internal_table_ids_json || '[]'); } catch {}
        try { externalIds = JSON.parse(r.external_table_ids_json || '[]'); } catch {}
        const domMeta = domainMetaMap.get(r.domain_id);
        const existing = topicMap.get(r.id);
        topicMap.set(r.id, {
          ...(existing || {}),
          id: r.id,
          title: r.title || existing?.title || r.id,
          domainId: r.domain_id || existing?.domainId || 'moral-index',
          domainTitle: domMeta?.domainTitle || existing?.domainTitle || r.domain_id,
          dimensionId: r.dimension_id || existing?.dimensionId || 'synergy_topics',
          dimensionTitle: customDimensionTitleMap.get(r.dimension_id) || existing?.dimensionTitle || r.dimension_id || 'หัวข้อ Synergy',
          description: r.description || existing?.description || '',
          internalTableIds: Array.isArray(internalIds) && internalIds.length ? internalIds : (existing?.internalTableIds || []),
          externalTableIds: Array.isArray(externalIds) && externalIds.length ? externalIds : (existing?.externalTableIds || []),
          compatibilityScore: Number(r.compatibility_score || existing?.compatibilityScore || 85),
          summaryHeadline: r.summary_headline || existing?.summaryHeadline || '',
          lastSynergizedAt: r.last_synergized_at || r.updated_at || existing?.lastSynergizedAt || '',
          accentColor: domMeta?.color || existing?.accentColor || '#0284c7',
          sourceOrigin: existing ? 'canonical+db' : 'db-registry'
        });
      }
    } catch {}

    try {
      const dashRows = (await pgMdcPool.query('SELECT * FROM generated_synergy_dashboards ORDER BY updated_at DESC')).rows;
      for (const r of dashRows) {
        let spec = null;
        let synergySummary = null;
        let internalIds = [];
        let externalIds = [];
        try { spec = r.dashboard_spec_json ? JSON.parse(r.dashboard_spec_json) : null; } catch {}
        try { synergySummary = r.synergy_summary_json ? JSON.parse(r.synergy_summary_json) : null; } catch {}
        try { internalIds = JSON.parse(r.internal_table_ids_json || '[]'); } catch {}
        try { externalIds = JSON.parse(r.external_table_ids_json || '[]'); } catch {}

        dashboardMap.set(r.initiative_id, {
          initiativeId: r.initiative_id,
          compatibilityScore: Number(r.compatibility_score || 0),
          dashboardSpec: spec,
          synergySummary,
          isPublished: Boolean(r.is_published),
          updatedAt: r.updated_at
        });

        const domMeta = domainMetaMap.get(r.domain_id);
        const existing = topicMap.get(r.initiative_id);
        topicMap.set(r.initiative_id, {
          ...(existing || {}),
          id: r.initiative_id,
          title: r.topic_title || existing?.title || r.initiative_id,
          domainId: r.domain_id || existing?.domainId || 'moral-index',
          domainTitle: domMeta?.domainTitle || r.domain_title || existing?.domainTitle || r.domain_id,
          dimensionId: r.dimension_id || existing?.dimensionId || 'synergy_topics',
          dimensionTitle: customDimensionTitleMap.get(r.dimension_id) || r.dimension_title || existing?.dimensionTitle || 'หัวข้อ Synergy',
          description: existing?.description || synergySummary?.executiveSummary || '',
          internalTableIds: Array.isArray(internalIds) && internalIds.length ? internalIds : (existing?.internalTableIds || []),
          externalTableIds: Array.isArray(externalIds) && externalIds.length ? externalIds : (existing?.externalTableIds || []),
          compatibilityScore: Number(r.compatibility_score || existing?.compatibilityScore || 88),
          summaryHeadline: spec?.executiveSummary || synergySummary?.executiveSummary || existing?.summaryHeadline || '',
          lastSynergizedAt: r.updated_at || existing?.lastSynergizedAt || '',
          accentColor: domMeta?.color || r.accent_color || existing?.accentColor || '#0284c7',
          hasGeneratedDashboard: Boolean(spec),
          isPublished: Boolean(r.is_published),
          sourceOrigin: existing ? 'canonical+ai' : 'db-ai'
        });
      }
    } catch {}
  }

  return {
    topics: Array.from(topicMap.values()),
    domainMetaMap,
    dashboardMap
  };
}

async function handleOpenSynergyApiRequest(req, res, urlObj) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-API-Key, Authorization');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'GET') {
    res.statusCode = 405;
    res.end(JSON.stringify({ ok: false, status: 405, code: 'METHOD_NOT_ALLOWED', error: 'Open Synergy API รองรับเฉพาะ HTTP GET' }));
    return;
  }

  if (!pgMdcPool) {
    res.statusCode = 503;
    res.end(JSON.stringify({ ok: false, status: 503, code: 'DB_UNAVAILABLE', error: 'ฐานข้อมูล DB-MDC ไม่พร้อมให้บริการชั่วคราว' }));
    return;
  }

  try {
    await ensureDefaultAgencyApiKeysPg();

    const headerKey = String(req.headers['x-api-key'] || '').trim();
    const authHeader = String(req.headers['authorization'] || '').trim();
    const bearerKey = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
    const queryKey = String(urlObj.searchParams.get('api_key') || '').trim();
    const providedKey = headerKey || bearerKey || queryKey;

    if (!providedKey) {
      res.statusCode = 401;
      res.end(JSON.stringify({
        ok: false,
        status: 401,
        code: 'MISSING_API_KEY',
        error: 'Unauthorized: กรุณาส่ง API Key ผ่าน Header "X-API-Key" หรือ "Authorization: Bearer <API_KEY>"'
      }));
      return;
    }

    const keyRes = await pgMdcPool.query(
      'SELECT * FROM agency_api_keys WHERE api_key = $1 AND is_active = 1',
      [providedKey]
    );
    if (keyRes.rows.length === 0) {
      res.statusCode = 401;
      res.end(JSON.stringify({
        ok: false,
        status: 401,
        code: 'INVALID_API_KEY',
        error: 'Unauthorized: API Key ไม่ถูกต้องหรือถูกเพิกถอนแล้ว กรุณาตรวจสอบ Key ล่าสุดในเมนู หน่วยงาน'
      }));
      return;
    }

    const agRow = keyRes.rows[0];
    const now = new Date().toISOString();
    await pgMdcPool.query(
      'UPDATE agency_api_keys SET request_count = request_count + 1, last_used_at = $1 WHERE agency_code = $2',
      [now, agRow.agency_code]
    );
    const agency = {
      agencyCode: agRow.agency_code,
      agencyName: agRow.agency_name,
      province: agRow.province || 'เชียงราย'
    };

    const pathname = decodeURIComponent(urlObj.pathname).replace(/\/+$/, '');
    const provinceParam = String(urlObj.searchParams.get('province') || agency.province || 'เชียงราย').trim();
    const includeRaw = urlObj.searchParams.get('includeRaw') === 'true' || urlObj.searchParams.get('includeRaw') === '1';
    const { topics, domainMetaMap, dashboardMap } = await loadMergedSynergyCatalogFromPg();

    // 1. GET /api/v1/synergy/topics
    if (pathname === '/api/v1/synergy/topics') {
      const domainIdFilter = String(urlObj.searchParams.get('domainId') || '').trim();
      const searchQ = String(urlObj.searchParams.get('search') || '').trim().toLowerCase();
      let filtered = topics;
      if (domainIdFilter) {
        filtered = filtered.filter((t) => t.domainId === domainIdFilter);
      }
      if (searchQ) {
        filtered = filtered.filter(
          (t) =>
            String(t.title || '').toLowerCase().includes(searchQ) ||
            String(t.dimensionTitle || '').toLowerCase().includes(searchQ) ||
            String(t.domainTitle || '').toLowerCase().includes(searchQ) ||
            String(t.id || '').toLowerCase().includes(searchQ)
        );
      }

      const domainsSummary = Array.from(domainMetaMap.values()).map((d) => ({
        domainId: d.domainId,
        domainTitle: d.domainTitle,
        color: d.color,
        topicCount: topics.filter((t) => t.domainId === d.domainId).length,
        endpoint: `/api/v1/synergy/domains/${encodeURIComponent(d.domainId)}?province=${encodeURIComponent(provinceParam)}`
      }));

      res.statusCode = 200;
      res.end(JSON.stringify({
        ok: true,
        apiVersion: 'v1',
        generatedAt: now,
        agency,
        provinceFilter: provinceParam,
        totalDomains: domainsSummary.length,
        totalTopics: filtered.length,
        domains: domainsSummary,
        topics: filtered.map((t) => ({
          id: t.id,
          title: t.title,
          domainId: t.domainId,
          domainTitle: t.domainTitle,
          dimensionId: t.dimensionId,
          dimensionTitle: t.dimensionTitle,
          compatibilityScore: t.compatibilityScore,
          summaryHeadline: t.summaryHeadline,
          internalTableIds: t.internalTableIds,
          externalTableIds: t.externalTableIds,
          endpoint: `/api/v1/synergy/topics/${encodeURIComponent(t.id)}?province=${encodeURIComponent(provinceParam)}`
        }))
      }));
      return;
    }

    // 2. GET /api/v1/synergy/domains/:domainId
    if (pathname.startsWith('/api/v1/synergy/domains/')) {
      const domainId = pathname.slice('/api/v1/synergy/domains/'.length).trim();
      const domMeta = domainMetaMap.get(domainId);
      const domTopics = topics.filter((t) => t.domainId === domainId);
      if (!domMeta && domTopics.length === 0) {
        res.statusCode = 404;
        res.end(JSON.stringify({ ok: false, status: 404, code: 'DOMAIN_NOT_FOUND', error: `ไม่พบหมวดหมู่ Synergy รหัส "${domainId}"` }));
        return;
      }

      res.statusCode = 200;
      res.end(JSON.stringify({
        ok: true,
        apiVersion: 'v1',
        generatedAt: now,
        agency,
        provinceFilter: provinceParam,
        domain: {
          domainId,
          domainTitle: domMeta?.domainTitle || domainId,
          description: domMeta?.description || '',
          totalTopics: domTopics.length
        },
        topics: domTopics.map((t) => ({
          id: t.id,
          title: t.title,
          dimensionId: t.dimensionId,
          dimensionTitle: t.dimensionTitle,
          compatibilityScore: t.compatibilityScore,
          summaryHeadline: t.summaryHeadline,
          provinceHighlight: buildProvinceHighlightForTopic(t, provinceParam),
          endpoint: `/api/v1/synergy/topics/${encodeURIComponent(t.id)}?province=${encodeURIComponent(provinceParam)}`
        }))
      }));
      return;
    }

    // 3. GET /api/v1/synergy/topics/:initiativeId
    if (pathname.startsWith('/api/v1/synergy/topics/')) {
      const initiativeId = pathname.slice('/api/v1/synergy/topics/'.length).trim();
      const topic = topics.find((t) => t.id === initiativeId);
      if (!topic) {
        res.statusCode = 404;
        res.end(JSON.stringify({
          ok: false,
          status: 404,
          code: 'TOPIC_NOT_FOUND',
          error: `ไม่พบหัวข้อ Synergy รหัส "${initiativeId}" กรุณาตรวจสอบรายการหัวข้อจาก GET /api/v1/synergy/topics`
        }));
        return;
      }

      // Look up any live provincial records from central_dataset_pool matching this topic or province
      const provinceDatasetRows = [];
      try {
        const linkedIds = [...(topic.internalTableIds || []), ...(topic.externalTableIds || [])];
        const dsRes = linkedIds.length > 0
          ? await pgMdcPool.query(
              'SELECT id, name, source_agency, cleansed_data_json FROM central_dataset_pool WHERE id = ANY($1::text[]) LIMIT 8',
              [linkedIds]
            )
          : await pgMdcPool.query(
              'SELECT id, name, source_agency, cleansed_data_json FROM central_dataset_pool WHERE domain_id = $1 LIMIT 6',
              [topic.domainId]
            );
        for (const ds of dsRes.rows) {
          let rows = [];
          try { rows = JSON.parse(ds.cleansed_data_json || '[]'); } catch {}
          if (!Array.isArray(rows)) continue;
          const matched = provinceParam === 'all'
            ? rows.slice(0, 10)
            : rows.filter((row) =>
                Object.values(row || {}).some((v) => String(v || '').includes(provinceParam))
              );
          for (const m of matched.slice(0, 10)) {
            provinceDatasetRows.push({
              datasetId: ds.id,
              datasetName: ds.name,
              sourceAgency: ds.source_agency || '',
              record: m
            });
          }
        }
      } catch {}

      const payload = buildEnrichedTopicApiPayload({
        topic,
        provinceFilter: provinceParam,
        dashboardRecord: dashboardMap.get(initiativeId) || null,
        provinceDatasetRows,
        includeRaw,
        agency
      });
      res.statusCode = 200;
      res.end(JSON.stringify(payload));
      return;
    }

    res.statusCode = 404;
    res.end(JSON.stringify({
      ok: false,
      status: 404,
      code: 'ENDPOINT_NOT_FOUND',
      error: 'ไม่พบ Endpoint ที่ระบุ รองรับ: /api/v1/synergy/topics, /api/v1/synergy/topics/:id, /api/v1/synergy/domains/:domainId, /api/v1/datasets, /api/v1/datasets/:datasetId'
    }));
  } catch (err) {
    res.statusCode = 500;
    res.end(JSON.stringify({ ok: false, status: 500, code: 'INTERNAL_ERROR', error: String(err?.message || err) }));
  }
}

async function handleOpenInternalDatasetsApiRequest(req, res, urlObj) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-API-Key, Authorization');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'GET') {
    res.statusCode = 405;
    res.end(JSON.stringify({
      ok: false,
      status: 405,
      code: 'METHOD_NOT_ALLOWED',
      error: 'MDC Internal Datasets Open API รองรับเฉพาะ HTTP GET'
    }));
    return;
  }

  if (!pgMdcPool) {
    res.statusCode = 503;
    res.end(JSON.stringify({
      ok: false,
      status: 503,
      code: 'DB_UNAVAILABLE',
      error: 'ฐานข้อมูล DB-MDC ไม่พร้อมให้บริการชั่วคราว'
    }));
    return;
  }

  try {
    await ensureDefaultAgencyApiKeysPg();

    const headerKey = String(req.headers['x-api-key'] || '').trim();
    const authHeader = String(req.headers['authorization'] || '').trim();
    const bearerKey = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
    const queryKey = String(urlObj.searchParams.get('api_key') || '').trim();
    const providedKey = headerKey || bearerKey || queryKey;

    if (!providedKey) {
      res.statusCode = 401;
      res.end(JSON.stringify({
        ok: false,
        status: 401,
        code: 'MISSING_API_KEY',
        error: 'Unauthorized: กรุณาส่ง API Key ผ่าน Header "X-API-Key" หรือ "Authorization: Bearer <API_KEY>"'
      }));
      return;
    }

    const keyRes = await pgMdcPool.query(
      'SELECT * FROM agency_api_keys WHERE api_key = $1 AND is_active = 1',
      [providedKey]
    );
    if (keyRes.rows.length === 0) {
      res.statusCode = 401;
      res.end(JSON.stringify({
        ok: false,
        status: 401,
        code: 'INVALID_API_KEY',
        error: 'Unauthorized: API Key ไม่ถูกต้องหรือถูกเพิกถอนแล้ว กรุณาตรวจสอบ Key ล่าสุดในเมนู หน่วยงาน'
      }));
      return;
    }

    const agRow = keyRes.rows[0];
    const now = new Date().toISOString();
    await pgMdcPool.query(
      'UPDATE agency_api_keys SET request_count = request_count + 1, last_used_at = $1 WHERE agency_code = $2',
      [now, agRow.agency_code]
    );
    const agency = {
      agencyCode: agRow.agency_code,
      agencyName: agRow.agency_name,
      province: agRow.province || 'เชียงราย'
    };

    const pathname = decodeURIComponent(urlObj.pathname).replace(/\/+$/, '');
    const provinceParam = String(urlObj.searchParams.get('province') || agency.province || 'เชียงราย').trim();

    // 1. GET /api/v1/datasets (Catalog of all MDC internal datasets)
    if (pathname === '/api/v1/datasets') {
      const domainIdFilter = String(urlObj.searchParams.get('domainId') || '').trim();
      const searchQ = String(urlObj.searchParams.get('search') || '').trim().toLowerCase();

      let customMdcTopics = [];
      let customMdcPoolRows = [];
      const pgTableRowCounts = {};
      try {
        const [topicsRes, poolRes, coffeeCnt, regCnt] = await Promise.all([
          pgMdcPool.query('SELECT * FROM mdc_core_topics ORDER BY created_at ASC'),
          pgMdcPool.query("SELECT * FROM central_dataset_pool WHERE category = 'mdc_core' ORDER BY updated_at DESC"),
          pgMdcPool.query('SELECT COUNT(*)::int AS cnt FROM pilot_coffee_groups'),
          pgMdcPool.query('SELECT COUNT(*)::int AS cnt FROM pilot_agency_registrations')
        ]);
        customMdcTopics = topicsRes.rows || [];
        customMdcPoolRows = poolRes.rows || [];
        pgTableRowCounts.pilot_coffee_groups = Number(coffeeCnt.rows[0]?.cnt || 0);
        pgTableRowCounts.pilot_agency_registrations = Number(regCnt.rows[0]?.cnt || 0);
      } catch (dbErr) {
        console.warn('[Open Datasets API] Warning reading DB metadata:', dbErr.message);
      }

      const catalog = buildInternalDatasetsCatalog({
        cwd,
        distDir,
        provinceParam,
        customMdcTopics,
        customMdcPoolRows,
        pgTableRowCounts
      });

      let filtered = catalog.datasets;
      if (domainIdFilter) {
        filtered = filtered.filter((d) => d.domainId === domainIdFilter);
      }
      if (searchQ) {
        filtered = filtered.filter(
          (d) =>
            String(d.id || '').toLowerCase().includes(searchQ) ||
            String(d.name || '').toLowerCase().includes(searchQ) ||
            String(d.domainTitle || '').toLowerCase().includes(searchQ) ||
            String(d.description || '').toLowerCase().includes(searchQ)
        );
      }

      res.statusCode = 200;
      res.end(JSON.stringify({
        ok: true,
        apiVersion: 'v1',
        generatedAt: now,
        agency,
        provinceFilter: provinceParam,
        scopeNote: 'เปิดเฉพาะคลังข้อมูลภายในของศูนย์คุณธรรม (4 หมวดหลัก 20 ตาราง + ชุดข้อมูล mdc_core ใน DB-MDC) ไม่รวมชุดข้อมูล external_agency',
        totalDomains: catalog.domains.length,
        totalDatasets: filtered.length,
        domains: catalog.domains,
        datasets: filtered
      }));
      return;
    }

    // 2. GET /api/v1/datasets/:datasetId (Live records with PDPA masking, smart province filter, pagination & JSON/CSV)
    if (pathname.startsWith('/api/v1/datasets/')) {
      const datasetId = pathname.slice('/api/v1/datasets/'.length).trim();
      const limitParam = urlObj.searchParams.get('limit');
      const offsetParam = urlObj.searchParams.get('offset');
      const searchParam = urlObj.searchParams.get('search') || '';
      const formatParam = urlObj.searchParams.get('format') || 'json';

      const result = await resolveInternalDatasetPayload({
        datasetId,
        cwd,
        distDir,
        provinceParam,
        limitParam,
        offsetParam,
        searchParam,
        formatParam,
        agency,
        loadPostgresSystemTable: async (tblName) => {
          if (tblName === 'pilot_coffee_groups') {
            const r = await pgMdcPool.query(
              'SELECT key, name, theme_color, accent_bg, is_custom, order_index FROM pilot_coffee_groups ORDER BY order_index ASC'
            );
            return r.rows || [];
          }
          if (tblName === 'pilot_agency_registrations') {
            const r = await pgMdcPool.query(
              'SELECT id, province, region, agency_name, agency_type, first_name, last_name, position, participant_level, coordinator_name, participant_role, district, subdistrict, phone, email, contact_info, coffee_group, trial_project_name, trial_project_summary, activity_date, synergy_topic, created_at FROM pilot_agency_registrations ORDER BY created_at DESC'
            );
            return r.rows || [];
          }
          return [];
        },
        loadPostgresMdcCoreRow: async (id) => {
          const r = await pgMdcPool.query(
            "SELECT * FROM central_dataset_pool WHERE id = $1 AND category = 'mdc_core' LIMIT 1",
            [id]
          );
          return r.rows[0] || null;
        }
      });

      if (!result) {
        res.statusCode = 404;
        res.end(JSON.stringify({
          ok: false,
          status: 404,
          code: 'DATASET_NOT_FOUND',
          error: `ไม่พบชุดข้อมูลภายในศูนย์คุณธรรมรหัส "${datasetId}" (API นี้เปิดเฉพาะข้อมูลภายในศูนย์คุณธรรม กรุณาตรวจสอบรายการจาก GET /api/v1/datasets)`
        }));
        return;
      }

      if (result.isCsv) {
        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
        res.end(result.csvText);
        return;
      }

      res.statusCode = 200;
      res.end(JSON.stringify(result.jsonPayload));
      return;
    }

    res.statusCode = 404;
    res.end(JSON.stringify({
      ok: false,
      status: 404,
      code: 'ENDPOINT_NOT_FOUND',
      error: 'ไม่พบ Endpoint ที่ระบุ รองรับ: GET /api/v1/datasets และ GET /api/v1/datasets/:datasetId'
    }));
  } catch (err) {
    res.statusCode = 500;
    res.end(JSON.stringify({ ok: false, status: 500, code: 'INTERNAL_ERROR', error: String(err?.message || err) }));
  }
}

const server = http.createServer(async (req, res) => {
  const reqStartMs = Date.now();
  const incomingTraceId =
    (typeof req.headers['x-request-id'] === 'string' && req.headers['x-request-id'].trim()) ||
    (typeof req.headers['x-trace-id'] === 'string' && req.headers['x-trace-id'].trim()) ||
    generateTraceId();
  res.setHeader('X-Request-Id', incomingTraceId);

  let parsedPathname = '/';
  try {
    const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(urlObj.pathname);
    parsedPathname = pathname;

    // Non-blocking HTTP access/error/security telemetry for /api/* routes
    const shouldAutoLogApi =
      pathname.startsWith('/api/') &&
      pathname !== '/api/health' &&
      !pathname.startsWith('/api/admin/logs') &&
      pathname !== '/api/logs/ingest';

    if (shouldAutoLogApi) {
      res.on('finish', () => {
        const statusCode = res.statusCode || 200;
        const durationMs = Date.now() - reqStartMs;
        const isSecurityEvent = statusCode === 401 || statusCode === 403;
        const isEtlRoute =
          pathname.includes('api-sync') ||
          pathname.includes('transformation-logs') ||
          pathname.includes('central-datasets');
        const category = isSecurityEvent ? 'security' : isEtlRoute && req.method !== 'GET' ? 'etl' : 'system';
        const level =
          statusCode >= 500
            ? 'ERROR'
            : statusCode >= 400
            ? 'WARN'
            : durationMs >= 3000
            ? 'WARN'
            : 'INFO';
        const actorHeader = String(req.headers['x-mdc-actor'] || '').trim();
        const actorNameHeader = String(req.headers['x-mdc-actor-name'] || '').trim();
        const actorRoleHeader = String(req.headers['x-mdc-actor-role'] || '').trim();
        const actorTierHeader = String(req.headers['x-mdc-actor-tier'] || '').trim();
        const hasAgencyKey = Boolean(req.headers['x-api-key'] || urlObj.searchParams.get('api_key'));

        platformLogEngine.enqueue({
          trace_id: incomingTraceId,
          session_id: String(req.headers['x-mdc-session'] || '').trim(),
          category,
          level,
          action: isSecurityEvent ? 'API_ACCESS_DENIED' : `HTTP_${req.method || 'GET'}`,
          message: `${req.method || 'GET'} ${pathname} → HTTP ${statusCode} (${durationMs}ms)`,
          actor_id: actorHeader || (hasAgencyKey ? 'agency_api_client' : 'anonymous'),
          actor_name: actorNameHeader || (hasAgencyKey ? 'External Agency API Client' : ''),
          actor_role: actorRoleHeader || (hasAgencyKey ? 'agency_api' : 'anonymous'),
          actor_tier: actorTierHeader,
          http_method: req.method || 'GET',
          endpoint: pathname + (urlObj.search ? urlObj.search.slice(0, 180) : ''),
          status_code: statusCode,
          duration_ms: durationMs,
          ip_address: getClientIp(req),
          user_agent: String(req.headers['user-agent'] || '').slice(0, 320)
        });
      });
    }

    if (pathname === '/api/logs/ingest' || pathname.startsWith('/api/admin/logs')) {
      const handled = await platformLogEngine.handleHttpRequest(req, res, urlObj, readJsonBody);
      if (handled) return;
    }

    if (
      pathname === '/api/ai/unstructured-to-table' ||
      pathname === '/api/duckdb/tables/register' ||
      pathname === '/api/duckdb/tables' ||
      pathname === '/api/duckdb/table'
    ) {
      const handled = await unstructuredTransformEngine.handleHttpRequest(req, res, urlObj, readJsonBody);
      if (handled) return;
    }

    if (
      pathname === '/api/ai/gateway' ||
      pathname.startsWith('/api/admin/ai-providers') ||
      pathname.startsWith('/api/admin/token-quota') ||
      pathname === '/api/admin/ai-cache/clear'
    ) {
      const handled = await aiGatewayEngine.handleHttpRequest(req, res, urlObj, readJsonBody);
      if (handled) return;
    }

    if (
      pathname.startsWith('/api/admin/agents') ||
      pathname.startsWith('/api/admin/hitl') ||
      pathname.startsWith('/api/nlp-signals')
    ) {
      const handled = await agenticOrchestrator.handleHttpRequest(req, res, urlObj, readJsonBody);
      if (handled) return;
    }

    if (pathname === '/api/health') {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({
        ok: true,
        status: 'healthy',
        timestamp: new Date().toISOString(),
        sqlite: 'pms-only',
        postgres: pgMdcStatus,
        database: 'DB-MDC'
      }));
      return;
    }

    if (pathname.startsWith('/api/v1/synergy')) {
      await handleOpenSynergyApiRequest(req, res, urlObj);
      return;
    }

    if (pathname.startsWith('/api/v1/datasets')) {
      await handleOpenInternalDatasetsApiRequest(req, res, urlObj);
      return;
    }

    if (
      pathname.startsWith('/api/activity') ||
      pathname.startsWith('/api/pilot-sqlite') ||
      pathname.startsWith('/api/pilot-postgres') ||
      pathname.startsWith('/api/task-project') ||
      pathname.startsWith('/api/pms-report') ||
      pathname.startsWith('/api/duckdb') ||
      pathname.startsWith('/api/grant-agency')
    ) {
      await handleApiRequest(req, res, urlObj);
      return;
    }

    // Serve static files from dist/
    let safePath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
    let filePath = path.join(distDir, safePath);

    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, 'index.html');
    }

    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      res.statusCode = 200;
      res.setHeader('Content-Type', contentType);
      if (ext !== '.html') {
        res.setHeader('Cache-Control', 'public, max-age=86400');
      }
      fs.createReadStream(filePath).pipe(res);
      return;
    }

    // SPA Fallback to dist/index.html
    const indexHtml = path.join(distDir, 'index.html');
    if (fs.existsSync(indexHtml)) {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      fs.createReadStream(indexHtml).pipe(res);
      return;
    }

    res.statusCode = 404;
    res.end('Not Found');
  } catch (err) {
    console.error('Server error:', err);
    platformLogEngine.enqueue({
      trace_id: incomingTraceId,
      category: 'system',
      level: 'CRITICAL',
      action: 'UNHANDLED_SERVER_ERROR',
      message: `Unhandled server exception on ${req.method || 'GET'} ${parsedPathname}: ${String(err?.message || err)}`,
      actor_id: String(req.headers['x-mdc-actor'] || 'system'),
      actor_role: 'system',
      http_method: req.method || 'GET',
      endpoint: parsedPathname,
      status_code: 500,
      duration_ms: Date.now() - reqStartMs,
      ip_address: getClientIp(req),
      user_agent: String(req.headers['user-agent'] || '').slice(0, 320),
      stack_trace: err?.stack || ''
    });
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ ok: false, traceId: incomingTraceId, error: String(err?.message || err) }));
  }
});

// Initialize PostgreSQL and ensure database "DB-MDC" and tables
await initPostgresMdc();
await platformLogEngine.seedDefaultRetention();
await aiGatewayEngine.seedDefaults();
await agenticOrchestrator.seedDefaults();
platformLogEngine.enqueue({
  category: 'system',
  level: 'INFO',
  action: 'SERVER_BOOT',
  message: `MDC Synergy Server started on port ${PORT} (PostgreSQL: ${pgMdcStatus}, Log Engine: ${platformLogEngine.getEngineHealth().storageEngine})`,
  actor_id: 'system',
  actor_name: 'MDC Platform Server',
  actor_role: 'system',
  metadata: { port: PORT, pgMdcStatus }
});

const gracefulShutdown = async (signal) => {
  try {
    platformLogEngine.enqueue({
      category: 'system',
      level: 'INFO',
      action: 'SERVER_SHUTDOWN',
      message: `Received ${signal} — flushing pending platform logs before shutdown`,
      actor_id: 'system',
      actor_role: 'system'
    });
    await platformLogEngine.shutdown();
  } catch {}
  process.exit(0);
};
process.on('SIGINT', () => { void gracefulShutdown('SIGINT'); });
process.on('SIGTERM', () => { void gracefulShutdown('SIGTERM'); });

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[Workshop Production Server] Listening on http://0.0.0.0:${PORT}`);
});
