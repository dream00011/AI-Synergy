import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
// @ts-ignore - Built-in Node 22.5+/24+ SQLite module
import { DatabaseSync } from 'node:sqlite';
import { CANONICAL_SEED_TASKS, CANONICAL_PROJECT_IDS } from './src/components/moral-center/data/canonicalMoralProjectsData.ts';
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
  PLATFORM_LOGS_DDL_SQLITE,
  createPlatformLogEngine,
  generateTraceId,
  getClientIp
} from './platformLogEngine.mjs';
import {
  AI_GOVERNANCE_DDL_SQLITE,
  createAiGatewayEngine
} from './aiGatewayEngine.mjs';
import { createAgenticOrchestrator } from './agenticOrchestrator.mjs';
import { createUnstructuredTransformEngine } from './unstructuredTransformEngine.mjs';

function createPilotSqlitePlugin(): Plugin {
  const dataDir = path.resolve(process.cwd(), 'data');
  const recordsDir = path.resolve(dataDir, 'pilot_records');
  const taskRecordsDir = path.resolve(dataDir, 'task_records');
  const aiConfigFile = path.resolve(dataDir, 'ai_config.json');
  const coffeeGroupsFile = path.resolve(dataDir, 'coffee_groups.json');
  const dbPath = path.resolve(dataDir, 'pilot_activities_4regions.sqlite');

  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  if (!fs.existsSync(recordsDir)) {
    fs.mkdirSync(recordsDir, { recursive: true });
  }
  if (!fs.existsSync(taskRecordsDir)) {
    fs.mkdirSync(taskRecordsDir, { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
    try {
      db.exec('PRAGMA journal_mode = WAL;');
      db.exec('PRAGMA busy_timeout = 5000;');
    } catch (e) {
      // ignore pragma error if already open
    }
    db.exec(PLATFORM_LOGS_DDL_SQLITE);
    db.exec(AI_GOVERNANCE_DDL_SQLITE);
    const devPlatformLogEngine = createPlatformLogEngine({
      getPgPool: () => null,
      sqliteDb: db
    });
    void devPlatformLogEngine.seedDefaultRetention();
    const devAiGatewayEngine = createAiGatewayEngine({
      getPgPool: () => null,
      sqliteDb: db,
      platformLogEngine: devPlatformLogEngine
    });
    void devAiGatewayEngine.seedDefaults();
    const devAgenticOrchestrator = createAgenticOrchestrator({
      getPgPool: () => null,
      sqliteDb: db,
      aiGatewayEngine: devAiGatewayEngine,
      platformLogEngine: devPlatformLogEngine
    });
    void devAgenticOrchestrator.seedDefaults();
    const devUnstructuredEngine = createUnstructuredTransformEngine({
      aiGatewayEngine: devAiGatewayEngine,
      platformLogEngine: devPlatformLogEngine,
      cwd: process.cwd(),
      distDir: path.resolve(process.cwd(), 'dist')
    });

  db.exec(`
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

    CREATE TABLE IF NOT EXISTS pilot_ai_config (
      id TEXT PRIMARY KEY,
      api_key TEXT NOT NULL,
      model TEXT NOT NULL,
      system_prompt TEXT,
      generator_prompt TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pilot_coffee_groups (
      key TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      bg_image TEXT,
      theme_color TEXT,
      accent_bg TEXT,
      is_custom INTEGER DEFAULT 0,
      order_index INTEGER DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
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
  `);

  const ensureDefaultAgencyKeysSqlite = () => {
    const now = new Date().toISOString();
    for (const ag of DEFAULT_AGENCIES) {
      const exists = db.prepare('SELECT agency_code FROM agency_api_keys WHERE agency_code = ?').get(ag.agencyCode);
      if (!exists) {
        const prefix = ag.agencyCode === 'chiangrai-culture' ? 'mdc_cri_' : 'mdc_ag_';
        const token = `${prefix}${crypto.randomBytes(16).toString('hex')}`;
        db.prepare(`
          INSERT INTO agency_api_keys
            (agency_code, agency_name, short_menu_label, ministry, province, api_key, is_active, request_count, last_used_at, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, 1, 0, '', ?, ?)
        `).run(ag.agencyCode, ag.agencyName, ag.shortMenuLabel, ag.ministry, ag.province, token, now, now);
      }
    }
  };
  ensureDefaultAgencyKeysSqlite();

  for (const synAlterSql of [
    "ALTER TABLE synergy_initiatives_registry ADD COLUMN internal_table_ids_json TEXT DEFAULT NULL;",
    "ALTER TABLE synergy_initiatives_registry ADD COLUMN external_table_ids_json TEXT DEFAULT NULL;",
    "ALTER TABLE synergy_initiatives_registry ADD COLUMN description TEXT DEFAULT '';",
    "ALTER TABLE generated_synergy_dashboards ADD COLUMN synergy_prompt TEXT DEFAULT '';",
    "ALTER TABLE generated_synergy_dashboards ADD COLUMN synergy_summary_json TEXT DEFAULT NULL;"
  ]) {
    try { db.prepare(synAlterSql).run(); } catch (e) {}
  }

  try {
    db.prepare("ALTER TABLE central_dataset_pool ADD COLUMN source_website TEXT DEFAULT '';").run();
  } catch (e) {}
  try {
    db.prepare("ALTER TABLE central_dataset_pool ADD COLUMN synergy_domains_json TEXT DEFAULT NULL;").run();
  } catch (e) {}
  try {
    db.prepare("ALTER TABLE central_dataset_pool ADD COLUMN quality_profile_json TEXT DEFAULT NULL;").run();
  } catch (e) {}
  for (const alterSql of [
    "ALTER TABLE api_sync_schedules ADD COLUMN target_table_name TEXT DEFAULT '';",
    "ALTER TABLE api_sync_schedules ADD COLUMN schema_fields_json TEXT DEFAULT '[]';",
    "ALTER TABLE api_sync_schedules ADD COLUMN sync_mode TEXT DEFAULT 'replacement';",
    "ALTER TABLE api_sync_schedules ADD COLUMN sequence_key_field TEXT DEFAULT '';",
    "ALTER TABLE api_sync_schedules ADD COLUMN last_cursor_value TEXT DEFAULT '';",
    "ALTER TABLE api_sync_schedules ADD COLUMN sql_query_template TEXT DEFAULT '';",
    "ALTER TABLE api_sync_schedules ADD COLUMN source_table_name TEXT DEFAULT '';",
    "ALTER TABLE api_sync_schedules ADD COLUMN sql_delivery_mode TEXT DEFAULT 'post_body';",
    "ALTER TABLE api_sync_schedules ADD COLUMN total_synced_rows INTEGER DEFAULT 0;",
    "ALTER TABLE api_sync_schedules ADD COLUMN source_agency TEXT DEFAULT '';",
    "ALTER TABLE api_sync_schedules ADD COLUMN source_website TEXT DEFAULT '';"
  ]) {
    try {
      db.prepare(alterSql).run();
    } catch {}
  }

  // Seed default external datasets from central_datasets_seed.json
  try {
    const centralSeedFile = path.resolve(process.cwd(), 'data/central_datasets_seed.json');
    if (fs.existsSync(centralSeedFile)) {
      const rawSeeds = JSON.parse(fs.readFileSync(centralSeedFile, 'utf8'));
      const now = new Date().toISOString();
      const insertStmt = db.prepare(`
        INSERT OR REPLACE INTO central_dataset_pool
        (id, name, category, domain_id, source_type, source_agency, source_website, row_count, column_count, columns_json, raw_data_json, cleansed_data_json, is_cleansed, is_ready_for_synergy, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const s of rawSeeds) {
        insertStmt.run(
          s.id,
          s.name,
          s.category,
          s.domain_id || 'moral-index',
          s.source_type,
          s.source_agency,
          s.source_website || '',
          s.row_count,
          s.column_count,
          s.columns_json,
          s.raw_data_json,
          s.cleansed_data_json,
          s.is_cleansed,
          s.is_ready_for_synergy,
          s.created_at || now,
          s.updated_at || now
        );
      }
    }
  } catch (err) {
    console.warn('Bootstrap central_dataset_pool in vite error:', err);
  }

  // Bootstrap AI config from disk file data/ai_config.json if table is empty
  try {
    const existingAiRow = db.prepare('SELECT * FROM pilot_ai_config WHERE id = ?').get('default') as any;
    if (!existingAiRow && fs.existsSync(aiConfigFile)) {
      const rawCfg = fs.readFileSync(aiConfigFile, 'utf8');
      const parsedCfg = JSON.parse(rawCfg);
      if (parsedCfg && parsedCfg.apiKey) {
        const nowStr = new Date().toISOString();
        db.prepare(`
          INSERT OR REPLACE INTO pilot_ai_config (id, api_key, model, system_prompt, generator_prompt, updated_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `).run('default', parsedCfg.apiKey, parsedCfg.model || 'openai/gpt-4o-mini', parsedCfg.systemPrompt || '', parsedCfg.generatorPrompt || '', nowStr);
      }
    } else if (existingAiRow && existingAiRow.api_key && !fs.existsSync(aiConfigFile)) {
      fs.writeFileSync(aiConfigFile, JSON.stringify({
        apiKey: existingAiRow.api_key,
        model: existingAiRow.model || 'openai/gpt-4o-mini',
        systemPrompt: existingAiRow.system_prompt || '',
        generatorPrompt: existingAiRow.generator_prompt || '',
        updatedAt: existingAiRow.updated_at
      }, null, 2), 'utf8');
    }
  } catch (err) {
    console.warn('Bootstrap AI config check error:', err);
  }

  // Bootstrap Coffee Groups in SQLite if table is empty
  try {
    const existingGroupCount = (db.prepare('SELECT COUNT(*) as cnt FROM pilot_coffee_groups').get() as any)?.cnt || 0;
    if (existingGroupCount === 0) {
      let seedGroups = [
        { key: 'mocha', name: 'กลุ่มมอคค่า', bg_image: '/theme/coffee_mocha_bg.jpg', theme_color: '#78350f', accent_bg: '#fef3c7', is_custom: 0, order_index: 1 },
        { key: 'cappuccino', name: 'กลุ่มคาปูชิโน', bg_image: '/theme/coffee_cappuccino_bg.jpg', theme_color: '#92400e', accent_bg: '#ffedd5', is_custom: 0, order_index: 2 },
        { key: 'americano', name: 'กลุ่มอเมริกาโน', bg_image: '/theme/coffee_americano_bg.jpg', theme_color: '#1c1917', accent_bg: '#f5f5f4', is_custom: 0, order_index: 3 },
        { key: 'espresso', name: 'กลุ่มเอสเพรสโซ', bg_image: '/theme/coffee_preset_05_espresso.jpg', theme_color: '#451a03', accent_bg: '#fef2f2', is_custom: 0, order_index: 4 },
        { key: 'latte', name: 'กลุ่มลาเต้', bg_image: '/theme/coffee_preset_06_latte.jpg', theme_color: '#b45309', accent_bg: '#fffbeb', is_custom: 0, order_index: 5 }
      ];

      if (fs.existsSync(coffeeGroupsFile)) {
        try {
          const fileContent = JSON.parse(fs.readFileSync(coffeeGroupsFile, 'utf8'));
          if (Array.isArray(fileContent) && fileContent.length > 0) {
            seedGroups = fileContent.map((g: any, idx: number) => ({
              key: g.key,
              name: g.name,
              bg_image: g.bgImage || g.bg_image || '/theme/coffee_preset_01_beans.jpg',
              theme_color: g.themeColor || g.theme_color || '#78350f',
              accent_bg: g.accentBg || g.accent_bg || '#fef3c7',
              is_custom: g.isCustom ? 1 : 0,
              order_index: typeof g.orderIndex === 'number' ? g.orderIndex : idx + 1
            }));
          }
        } catch (e) {
          console.warn('Failed parsing coffeeGroupsFile:', e);
        }
      }

      const now = new Date().toISOString();
      const insertStmt = db.prepare(`
        INSERT OR REPLACE INTO pilot_coffee_groups 
        (key, name, bg_image, theme_color, accent_bg, is_custom, order_index, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const g of seedGroups) {
        insertStmt.run(g.key, g.name, g.bg_image, g.theme_color, g.accent_bg, g.is_custom, g.order_index, now, now);
      }
    } else if (!fs.existsSync(coffeeGroupsFile)) {
      const rows = db.prepare('SELECT * FROM pilot_coffee_groups ORDER BY order_index ASC, created_at ASC').all() as any[];
      const groups = rows.map((r) => ({
        key: r.key,
        name: r.name,
        bgImage: r.bg_image,
        themeColor: r.theme_color,
        accentBg: r.accent_bg,
        isCustom: Boolean(r.is_custom)
      }));
      fs.writeFileSync(coffeeGroupsFile, JSON.stringify(groups, null, 2), 'utf8');
    }
  } catch (err) {
    console.warn('Bootstrap coffee groups error:', err);
  }

  try { db.exec('ALTER TABLE pilot_agency_registrations ADD COLUMN first_name TEXT;'); } catch {}
  try { db.exec('ALTER TABLE pilot_agency_registrations ADD COLUMN last_name TEXT;'); } catch {}
  try { db.exec('ALTER TABLE pilot_agency_registrations ADD COLUMN position TEXT;'); } catch {}
  try { db.exec('ALTER TABLE pilot_agency_registrations ADD COLUMN participant_level TEXT;'); } catch {}
  try { db.exec('ALTER TABLE pilot_agency_registrations ADD COLUMN phone TEXT;'); } catch {}
  try { db.exec('ALTER TABLE pilot_agency_registrations ADD COLUMN email TEXT;'); } catch {}
  try { db.exec('ALTER TABLE pilot_agency_registrations ADD COLUMN coffee_group TEXT;'); } catch {}
  try { db.exec('ALTER TABLE pilot_agency_registrations ADD COLUMN participant_role TEXT;'); } catch {}
  try { db.exec('ALTER TABLE pilot_agency_registrations ADD COLUMN district TEXT;'); } catch {}
  try { db.exec('ALTER TABLE pilot_agency_registrations ADD COLUMN subdistrict TEXT;'); } catch {}
  try { db.exec('ALTER TABLE pilot_hackathon_projects ADD COLUMN proposer_position TEXT;'); } catch {}

  // Note: Seed dummy agencies disabled to preserve actual user registered participants (Step 1/5)

  // Seed canonical task_project data for all 9 projects
  const insertTaskStmt = db.prepare(`
    INSERT OR REPLACE INTO task_project (
      id, project_id, project_name, province, organization,
      phase_no, phase_name, task_code, task_name, task_description, deliverable,
      start_date, end_date, duration_days, status, progress_percent,
      responsible_person, dependencies, notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const t of CANONICAL_SEED_TASKS) {
    insertTaskStmt.run(
      t.id,
      t.project_id,
      t.project_name,
      t.province,
      t.organization || '',
      t.phase_no,
      t.phase_name,
      t.task_code,
      t.task_name,
      t.task_description || '',
      t.deliverable || '',
      t.start_date,
      t.end_date,
      t.duration_days,
      t.status,
      t.progress_percent,
      t.responsible_person || '',
      t.dependencies || '',
      t.notes || '',
      t.created_at || '2026-06-01 09:00',
      t.updated_at || '2026-07-08 15:30'
    );
  }

  const readJsonBody = (req: any): Promise<any> =>
    new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      req.on('data', (chunk: Buffer | string) => {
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

  return {
    name: 'pilot-sqlite-api-plugin',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (
          !req.url ||
          (!req.url.startsWith('/api/activity') &&
            !req.url.startsWith('/api/pilot-sqlite') &&
            !req.url.startsWith('/api/pilot-postgres') &&
            !req.url.startsWith('/api/task-project') &&
            !req.url.startsWith('/api/pms-report') &&
            !req.url.startsWith('/api/duckdb') &&
            !req.url.startsWith('/api/grant-agency') &&
            !req.url.startsWith('/api/v1/synergy') &&
            !req.url.startsWith('/api/v1/datasets') &&
            !req.url.startsWith('/api/logs/ingest') &&
            !req.url.startsWith('/api/admin/logs') &&
            !req.url.startsWith('/api/ai/gateway') &&
            !req.url.startsWith('/api/ai/unstructured-to-table') &&
            !req.url.startsWith('/api/admin/ai-providers') &&
            !req.url.startsWith('/api/admin/token-quota') &&
            !req.url.startsWith('/api/admin/ai-cache') &&
            !req.url.startsWith('/api/admin/agents') &&
            !req.url.startsWith('/api/admin/hitl') &&
            !req.url.startsWith('/api/nlp-signals'))
        ) {
          return next();
        }

        const reqStartMs = Date.now();
        const incomingTraceId =
          (typeof req.headers['x-request-id'] === 'string' && req.headers['x-request-id'].trim()) ||
          (typeof req.headers['x-trace-id'] === 'string' && req.headers['x-trace-id'].trim()) ||
          generateTraceId();
        res.setHeader('X-Request-Id', incomingTraceId);

        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

        try {
          const urlObj = new URL(req.url, 'http://localhost');
          const rawPathname = decodeURIComponent(urlObj.pathname);

          if (rawPathname === '/api/logs/ingest' || rawPathname.startsWith('/api/admin/logs')) {
            const handled = await devPlatformLogEngine.handleHttpRequest(req, res, urlObj, readJsonBody);
            if (handled) return;
          }

          if (
            rawPathname === '/api/ai/unstructured-to-table' ||
            rawPathname === '/api/duckdb/tables/register' ||
            rawPathname === '/api/duckdb/tables' ||
            rawPathname === '/api/duckdb/table'
          ) {
            const handled = await devUnstructuredEngine.handleHttpRequest(req, res, urlObj, readJsonBody);
            if (handled) return;
          }

          if (
            rawPathname === '/api/ai/gateway' ||
            rawPathname.startsWith('/api/admin/ai-providers') ||
            rawPathname.startsWith('/api/admin/token-quota') ||
            rawPathname === '/api/admin/ai-cache/clear'
          ) {
            const handled = await devAiGatewayEngine.handleHttpRequest(req, res, urlObj, readJsonBody);
            if (handled) return;
          }

          if (
            rawPathname.startsWith('/api/admin/agents') ||
            rawPathname.startsWith('/api/admin/hitl') ||
            rawPathname.startsWith('/api/nlp-signals')
          ) {
            const handled = await devAgenticOrchestrator.handleHttpRequest(req, res, urlObj, readJsonBody);
            if (handled) return;
          }

          res.on('finish', () => {
            const statusCode = res.statusCode || 200;
            const durationMs = Date.now() - reqStartMs;
            const isSecurityEvent = statusCode === 401 || statusCode === 403;
            devPlatformLogEngine.enqueue({
              trace_id: incomingTraceId,
              session_id: String(req.headers['x-mdc-session'] || '').trim(),
              category: isSecurityEvent ? 'security' : 'system',
              level: statusCode >= 500 ? 'ERROR' : statusCode >= 400 ? 'WARN' : 'INFO',
              action: isSecurityEvent ? 'API_ACCESS_DENIED' : `HTTP_${req.method || 'GET'}`,
              message: `${req.method || 'GET'} ${rawPathname} → HTTP ${statusCode} (${durationMs}ms)`,
              actor_id: String(req.headers['x-mdc-actor'] || 'anonymous').trim(),
              actor_role: String(req.headers['x-mdc-actor-role'] || 'anonymous').trim(),
              actor_tier: String(req.headers['x-mdc-actor-tier'] || '').trim(),
              http_method: req.method || 'GET',
              endpoint: rawPathname + (urlObj.search ? urlObj.search.slice(0, 180) : ''),
              status_code: statusCode,
              duration_ms: durationMs,
              ip_address: getClientIp(req),
              user_agent: String(req.headers['user-agent'] || '').slice(0, 320)
            });
          });
          const pathname = rawPathname.startsWith('/api/activity/')
            ? rawPathname.replace('/api/activity/', '/api/pilot-sqlite/')
            : rawPathname.startsWith('/api/pilot-postgres/')
              ? rawPathname.replace('/api/pilot-postgres/', '/api/pilot-sqlite/')
              : rawPathname;

          // ==========================================
          // GRANT AGENCY LIVE WEB FETCH ENDPOINT (/api/grant-agency/fetch-context)
          // ==========================================
          if (req.method === 'POST' && pathname === '/api/grant-agency/fetch-context') {
            const ALLOWED_GRANT_HOSTS = new Set([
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
            try {
              const payload = await readJsonBody(req);
              const targetUrlRaw = typeof payload?.url === 'string' ? payload.url.trim() : '';
              let parsedUrl: URL;
              try {
                parsedUrl = new URL(targetUrlRaw);
              } catch {
                res.statusCode = 400;
                res.end(JSON.stringify({ ok: false, fetched: false, error: 'Invalid grant agency URL' }));
                return;
              }
              if (!['http:', 'https:'].includes(parsedUrl.protocol) || !ALLOWED_GRANT_HOSTS.has(parsedUrl.hostname.toLowerCase())) {
                res.statusCode = 403;
                res.end(JSON.stringify({ ok: false, fetched: false, error: 'URL host is not in official grant agency allowlist' }));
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
                    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                    'Accept-Language': 'th-TH,th;q=0.9,en;q=0.8'
                  }
                });
                clearTimeout(timeoutId);
                if (!webRes.ok) {
                  res.statusCode = 200;
                  res.end(JSON.stringify({ ok: true, fetched: false, url: parsedUrl.href, reason: `HTTP ${webRes.status}` }));
                  return;
                }
                const html = await webRes.text();
                const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
                const title = (titleMatch?.[1] || '').replace(/\s+/g, ' ').trim();
                const bodyText = html
                  .replace(/<!--[\s\S]*?-->/g, ' ')
                  .replace(/<(script|style|noscript|svg|iframe|head)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
                  .replace(/<\/(p|div|li|h1|h2|h3|h4|h5|tr|section|article|br)>/gi, '\n')
                  .replace(/<[^>]+>/g, ' ')
                  .replace(/[ \t]+/g, ' ')
                  .replace(/\n\s*\n+/g, '\n')
                  .split('\n')
                  .map((l) => l.trim())
                  .filter((l) => l.length >= 12)
                  .join('\n')
                  .slice(0, 2800);
                const excerpt = [title ? `หัวข้อเว็บไซต์: ${title}` : '', bodyText ? `เนื้อหาสาระสำคัญจากหน้าเว็บ:\n${bodyText}` : ''].filter(Boolean).join('\n').slice(0, 3200);
                if (/just a moment|attention required|access denied|enable javascript|cloudflare/i.test(title) || excerpt.length < 100) {
                  res.statusCode = 200;
                  res.end(JSON.stringify({ ok: true, fetched: false, url: parsedUrl.href, reason: 'หน้าเว็บจำกัดการเข้าถึงอัตโนมัติ' }));
                  return;
                }
                res.statusCode = 200;
                res.end(JSON.stringify({ ok: true, fetched: true, cached: false, url: parsedUrl.href, title, excerpt, fetchedAt: new Date().toISOString() }));
                return;
              } catch (fetchErr: any) {
                clearTimeout(timeoutId);
                res.statusCode = 200;
                res.end(JSON.stringify({ ok: true, fetched: false, url: parsedUrl.href, reason: fetchErr?.name === 'AbortError' ? 'timeout' : (fetchErr?.message || 'fetch failed') }));
                return;
              }
            } catch (err: any) {
              res.statusCode = 500;
              res.end(JSON.stringify({ ok: false, fetched: false, error: err?.message || 'Internal error' }));
              return;
            }
          }

          // ==========================================
          // TASK PROJECT SQLITE ENDPOINTS (/api/task-project)
          // ==========================================
          if (pathname.startsWith('/api/task-project')) {
            // 1. GET /api/task-project/list
            if (req.method === 'GET' && pathname === '/api/task-project/list') {
              const allRows = db.prepare('SELECT * FROM task_project ORDER BY project_id, phase_no, start_date').all() as any[];

              const projectMap: Record<string, any> = {};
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

              const projects = Object.values(projectMap).map((p: any) => {
                const sumProg = p.tasks.reduce((sum: number, t: any) => sum + (Number(t.progress_percent) || 0), 0);
                p.overallProgress = p.totalTasks > 0 ? Math.round(sumProg / p.totalTasks) : 0;
                return p;
              });

              // Canonical order sort matching Realtime and Meeting views
              projects.sort((a: any, b: any) => {
                const idxA = CANONICAL_PROJECT_IDS.indexOf(a.projectId);
                const idxB = CANONICAL_PROJECT_IDS.indexOf(b.projectId);
                if (idxA !== -1 && idxB !== -1) return idxA - idxB;
                if (idxA !== -1) return -1;
                if (idxB !== -1) return 1;
                return a.projectName.localeCompare(b.projectName, 'th');
              });

              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, projects, totalTasksCount: allRows.length }));
              return;
            }

            // 2. GET /api/task-project/by-project
            if (req.method === 'GET' && pathname === '/api/task-project/by-project') {
              const projectId = urlObj.searchParams.get('projectId');
              if (!projectId) {
                res.statusCode = 400;
                res.end(JSON.stringify({ ok: false, error: 'Missing projectId' }));
                return;
              }
              const tasks = db.prepare('SELECT * FROM task_project WHERE project_id = ? ORDER BY phase_no, start_date').all(projectId);
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, tasks }));
              return;
            }

            // 3. POST /api/task-project/save
            if (req.method === 'POST' && pathname === '/api/task-project/save') {
              const payload = await readJsonBody(req);
              const { projectId, projectName, province, organization, tasks } = payload;
              if (!projectId || !Array.isArray(tasks)) {
                res.statusCode = 400;
                res.end(JSON.stringify({ ok: false, error: 'Invalid payload: missing projectId or tasks' }));
                return;
              }

              const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 16);

              // Delete existing tasks for this project
              db.prepare('DELETE FROM task_project WHERE project_id = ?').run(projectId);

              const insertStmt = db.prepare(`
                INSERT INTO task_project (
                  id, project_id, project_name, province, organization,
                  phase_no, phase_name, task_code, task_name, task_description, deliverable,
                  start_date, end_date, duration_days, status, progress_percent,
                  responsible_person, dependencies, notes, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              `);

              for (let i = 0; i < tasks.length; i++) {
                const t = tasks[i];
                const taskId = t.id || `tsk-${projectId}-${i + 1}`;
                insertStmt.run(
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
                );
              }

              // Snapshot record JSON
              const safeId = projectId.replace(/[^a-zA-Z0-9_-]/g, '_');
              const taskFile = path.resolve(taskRecordsDir, `task_project_${safeId}.json`);
              fs.writeFileSync(
                taskFile,
                JSON.stringify({ projectId, projectName, province, tasks, savedAt: nowStr }, null, 2),
                'utf8'
              );

              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, projectId, count: tasks.length }));
              return;
            }

            // 4. POST /api/task-project/update-progress
            if (req.method === 'POST' && pathname === '/api/task-project/update-progress') {
              const payload = await readJsonBody(req);
              const { updates, meetingId, meetingNotes } = payload;
              if (!Array.isArray(updates)) {
                res.statusCode = 400;
                res.end(JSON.stringify({ ok: false, error: 'Invalid updates array' }));
                return;
              }

              const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 16);
              const updateStmt = db.prepare(`
                UPDATE task_project 
                SET status = ?, progress_percent = ?, last_meeting_id = ?, last_meeting_notes = ?, updated_by_meeting_at = ?, updated_at = ?
                WHERE id = ?
              `);

              let count = 0;
              for (const u of updates) {
                if (u.id) {
                  updateStmt.run(
                    u.status || 'กำลังดำเนินงาน',
                    Number(u.progress_percent) || 0,
                    meetingId || u.last_meeting_id || null,
                    meetingNotes || u.last_meeting_notes || null,
                    nowStr,
                    nowStr,
                    u.id
                  );
                  count++;
                }
              }

              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, updatedCount: count }));
              return;
            }

            // 5. POST /api/task-project/append-tasks
            if (req.method === 'POST' && pathname === '/api/task-project/append-tasks') {
              const payload = await readJsonBody(req);
              const { projectId, newTasks, meetingId, meetingNotes } = payload;
              if (!projectId || !Array.isArray(newTasks) || newTasks.length === 0) {
                res.statusCode = 400;
                res.end(JSON.stringify({ ok: false, error: 'Invalid payload: missing projectId or newTasks' }));
                return;
              }

              const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 16);
              const insertStmt = db.prepare(`
                INSERT INTO task_project (
                  id, project_id, project_name, province, organization,
                  phase_no, phase_name, task_code, task_name, task_description, deliverable,
                  start_date, end_date, duration_days, status, progress_percent,
                  responsible_person, dependencies, notes, last_meeting_id, last_meeting_notes,
                  updated_by_meeting_at, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              `);

              let addedCount = 0;
              for (const t of newTasks) {
                const taskId = t.id || `tsk-${projectId}-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
                insertStmt.run(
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
                );
                addedCount++;
              }

              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, addedCount }));
              return;
            }

            // 6. DELETE /api/task-project/delete
            if (req.method === 'DELETE' && pathname === '/api/task-project/delete') {
              const projectId = urlObj.searchParams.get('projectId');
              if (projectId) {
                db.prepare('DELETE FROM task_project WHERE project_id = ?').run(projectId);
              }
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true }));
              return;
            }
          }

          // ==========================================
          // PMS MEETING REPORT ENDPOINTS (/api/pms-report)
          // ==========================================
          if (pathname.startsWith('/api/pms-report')) {
            // GET /api/pms-report/list
            if (req.method === 'GET' && pathname === '/api/pms-report/list') {
              const reports = db.prepare('SELECT * FROM pms_meeting_reports ORDER BY meeting_date DESC, created_at DESC').all();
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, reports }));
              return;
            }

            // GET /api/pms-report/by-project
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

            // POST /api/pms-report/save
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

          // 1. GET /api/pilot-sqlite/state
          if (req.method === 'GET' && pathname === '/api/pilot-sqlite/state') {
            const province = urlObj.searchParams.get('province');
            const provList = province
              ? (province === 'อยุธยา' || province === 'พระนครศรีอยุธยา'
                  ? ['อยุธยา', 'พระนครศรีอยุธยา']
                  : [province])
              : null;

            const agencies = provList
              ? db
                  .prepare(`SELECT * FROM pilot_agency_registrations WHERE province IN (${provList.map(() => '?').join(',')}) ORDER BY created_at DESC`)
                  .all(...provList)
              : db.prepare('SELECT * FROM pilot_agency_registrations ORDER BY created_at DESC').all();

            const lessonsPolicies = provList
              ? db
                  .prepare(`SELECT * FROM pilot_lessons_and_policies WHERE province IN (${provList.map(() => '?').join(',')}) ORDER BY updated_at DESC`)
                  .all(...provList)
              : db.prepare('SELECT * FROM pilot_lessons_and_policies ORDER BY updated_at DESC').all();

            res.statusCode = 200;
            res.end(
              JSON.stringify({
                ok: true,
                dbPath: 'data/pilot_activities_4regions.sqlite',
                recordsDir: 'data/pilot_records/',
                agencies,
                lessonsPolicies
              })
            );
            return;
          }

          // 2. POST /api/pilot-sqlite/register-agency
          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/register-agency') {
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

            const stmt = db.prepare(`
              INSERT OR REPLACE INTO pilot_agency_registrations (
                id, province, region, agency_name, agency_type,
                first_name, last_name, position, participant_level,
                coordinator_name, participant_role, district, subdistrict,
                phone, email, contact_info, coffee_group,
                trial_project_name, trial_project_summary, activity_date, synergy_topic,
                uploaded_files_json, extracted_data_preview, created_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `);

            stmt.run(
              id,
              payload.province || 'อยุธยา',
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
            );

            // Also save registration snapshot file to disk
            const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '_');
            const agencyFilePath = path.resolve(recordsDir, `agency_${safeId}.json`);
            fs.writeFileSync(
              agencyFilePath,
              JSON.stringify({ id, ...payload, savedAt: nowStr, sqliteDb: 'data/pilot_activities_4regions.sqlite' }, null, 2),
              'utf8'
            );

            res.statusCode = 200;
            res.end(
              JSON.stringify({
                ok: true,
                id,
                savedFilePath: `data/pilot_records/agency_${safeId}.json`,
                dbPath: 'data/pilot_activities_4regions.sqlite'
              })
            );
            return;
          }

          // 2.1 POST /api/pilot-sqlite/update-registration-group
          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/update-registration-group') {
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

            let updatedId: string | null = null;
            if (id) {
              const info = db.prepare(`UPDATE pilot_agency_registrations SET coffee_group = ?, synergy_topic = ? WHERE id = ?`).run(coffeeGroup, synergyTopic, id);
              if (Number(info.changes || 0) > 0) updatedId = id;
            }
            if (!updatedId && fullName && rawProvince) {
              const found = db.prepare(`SELECT id FROM pilot_agency_registrations WHERE province = ? AND LOWER(TRIM(COALESCE(coordinator_name, ''))) = LOWER(TRIM(?)) ORDER BY created_at DESC LIMIT 1`).get(rawProvince, fullName) as any;
              if (found?.id) {
                db.prepare(`UPDATE pilot_agency_registrations SET coffee_group = ?, synergy_topic = ? WHERE id = ?`).run(coffeeGroup, synergyTopic, found.id);
                updatedId = found.id;
              }
            }
            const agencies = rawProvince
              ? db.prepare(`SELECT * FROM pilot_agency_registrations WHERE province = ? ORDER BY created_at DESC`).all(rawProvince)
              : [];

            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true, updatedId, coffeeGroup, agencies, dbPath: 'data/pilot_activities_4regions.sqlite' }));
            return;
          }

          // 3. POST /api/pilot-sqlite/save-lesson-policy
          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/save-lesson-policy') {
            const payload = await readJsonBody(req);
            const id = payload.id || `lp-${Date.now()}`;
            const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 16);
            const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '_');
            const relFilePath = `data/pilot_records/pilot_lesson_policy_${safeId}.json`;
            const relMdPath = `data/pilot_records/pilot_lesson_policy_${safeId}.md`;
            const absJsonPath = path.resolve(recordsDir, `pilot_lesson_policy_${safeId}.json`);
            const absMdPath = path.resolve(recordsDir, `pilot_lesson_policy_${safeId}.md`);

            const stmt = db.prepare(`
              INSERT OR REPLACE INTO pilot_lessons_and_policies (
                id, province, region, activity_date, selected_project_ids_json, selected_project_names_json,
                summary_file_name, raw_activity_summary, lesson_learned_text, lesson_structured_json,
                policy_prompt, generated_policy_text, policy_structured_json, saved_file_path, updated_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `);

            stmt.run(
              id,
              payload.province || 'อยุธยา',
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
            );

            // Save JSON file to disk
            const fileRecord = {
              id,
              province: payload.province,
              region: payload.region,
              activity_date: payload.activity_date,
              selected_project_names: payload.selected_project_names || [],
              summary_file_name: payload.summary_file_name || '',
              lesson_learned_text: payload.lesson_learned_text || '',
              lesson_structured: payload.lesson_structured || {},
              policy_prompt: payload.policy_prompt || '',
              generated_policy_text: payload.generated_policy_text || '',
              policy_structured: payload.policy_structured || {},
              sqlite_db: 'data/pilot_activities_4regions.sqlite',
              updated_at: nowStr
            };
            fs.writeFileSync(absJsonPath, JSON.stringify(fileRecord, null, 2), 'utf8');

            // Save Markdown report file to disk
            const mdContent = [
              `# รายงานการถอดบทเรียนและข้อเสนอนโยบาย: กิจกรรมนำร่องจังหวัด${payload.province || ''}`,
              `- **รหัสรายการ:** ${id}`,
              `- **จังหวัดนำร่อง:** ${payload.province || ''} (${payload.region || ''})`,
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

            res.statusCode = 200;
            res.end(
              JSON.stringify({
                ok: true,
                id,
                updated_at: nowStr,
                savedFilePath: `${relFilePath} | ${relMdPath}`,
                dbPath: 'data/pilot_activities_4regions.sqlite'
              })
            );
            return;
          }

          // 4. DELETE /api/pilot-sqlite/agency
          if (req.method === 'DELETE' && pathname === '/api/pilot-sqlite/agency') {
            const id = urlObj.searchParams.get('id');
            if (id) {
              db.prepare('DELETE FROM pilot_agency_registrations WHERE id = ?').run(id);
            }
            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true }));
            return;
          }

          // 5. DELETE /api/pilot-sqlite/lesson-policy
          if (req.method === 'DELETE' && pathname === '/api/pilot-sqlite/lesson-policy') {
            const id = urlObj.searchParams.get('id');
            if (id) {
              db.prepare('DELETE FROM pilot_lessons_and_policies WHERE id = ?').run(id);
            }
            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true }));
            return;
          }

          // 5.1 GET /api/pilot-sqlite/hackathon-criteria
          if (req.method === 'GET' && pathname === '/api/pilot-sqlite/hackathon-criteria') {
            const province = urlObj.searchParams.get('province') || '';
            let row: any = null;
            if (province) {
              row = db.prepare(
                `SELECT * FROM pilot_hackathon_criteria 
                 WHERE is_active = 1 AND (province = ? OR province = 'ส่วนกลาง') 
                 ORDER BY CASE WHEN province = ? THEN 0 ELSE 1 END, updated_at DESC LIMIT 1`
              ).get(province, province);
            }
            if (!row) {
              row = db.prepare('SELECT * FROM pilot_hackathon_criteria WHERE is_active = 1 ORDER BY updated_at DESC LIMIT 1').get();
            }
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            res.end(JSON.stringify({ ok: true, data: row || null, dbPath: 'data/pilot_activities_4regions.sqlite' }));
            return;
          }

          // 5.2 POST /api/pilot-sqlite/hackathon-criteria
          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/hackathon-criteria') {
            const body = await readJsonBody(req);
            const id = body.id || `crit-${Date.now()}`;
            const province = body.province || 'ส่วนกลาง';
            const now = new Date().toISOString();
            const sourceFilesJson = typeof body.sourceFilesJson === 'string' ? body.sourceFilesJson : JSON.stringify(body.sourceFiles || []);
            const aiAgentSkillText = body.aiAgentSkillText || '';
            const rubricJson = typeof body.rubricJson === 'string' ? body.rubricJson : JSON.stringify(body.rubric || []);
            const promptSkill = body.promptSkill || '';
            const promptRubric = body.promptRubric || '';

            if (body.setLatestActive !== false) {
              db.prepare('UPDATE pilot_hackathon_criteria SET is_active = 0 WHERE province = ?').run(province);
            }

            db.prepare(`
              INSERT OR REPLACE INTO pilot_hackathon_criteria 
              (id, province, created_at, updated_at, source_files_json, ai_agent_skill_text, rubric_json, prompt_skill, prompt_rubric, is_active)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
            `).run(id, province, body.createdAt || now, now, sourceFilesJson, aiAgentSkillText, rubricJson, promptSkill, promptRubric);

            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true, id, dbPath: 'data/pilot_activities_4regions.sqlite', updatedAt: now }));
            return;
          }

          // 5.2.1 GET /api/pilot-sqlite/criteria-virtues
          if (req.method === 'GET' && pathname === '/api/pilot-sqlite/criteria-virtues') {
            const province = urlObj.searchParams.get('province') || 'ส่วนกลาง';
            const defaultWeaknessMap: Record<string, string[]> = {
              'อยุธยา': ['พอเพียง'],
              'ระยอง': ['พอเพียง'],
              'กาฬสินธุ์': ['สุจริต'],
              'หนองคาย': ['สุจริต'],
              'น่าน': ['กตัญญู'],
              'ลำปาง': ['กตัญญู'],
              'สุราษฎร์ธานี': ['จิตอาสา'],
              'พังงา': ['จิตอาสา']
            };
            let row = db.prepare('SELECT * FROM pilot_criteria_selected_virtues WHERE province = ?').get(province) as any;
            if (!row) {
              row = db.prepare('SELECT * FROM pilot_criteria_selected_virtues WHERE province = ?').get('ส่วนกลาง') as any;
            }
            let virtues = defaultWeaknessMap[province] || ['พอเพียง'];
            if (row && row.selected_virtues_json) {
              try {
                const parsed = JSON.parse(row.selected_virtues_json);
                if (Array.isArray(parsed) && parsed.length > 0) virtues = parsed;
              } catch {}
            }
            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true, province, virtues, updatedAt: row?.updated_at || null }));
            return;
          }

          // 5.2.2 POST /api/pilot-sqlite/criteria-virtues
          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/criteria-virtues') {
            const body = await readJsonBody(req);
            const province = body.province || 'ส่วนกลาง';
            const defaultWeaknessMap: Record<string, string[]> = {
              'อยุธยา': ['พอเพียง'],
              'ระยอง': ['พอเพียง'],
              'กาฬสินธุ์': ['สุจริต'],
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
            db.prepare(`
              INSERT OR REPLACE INTO pilot_criteria_selected_virtues (province, selected_virtues_json, updated_at)
              VALUES (?, ?, ?)
            `).run(province, JSON.stringify(virtues), now);

            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true, province, virtues, updatedAt: now }));
            return;
          }

          // 5.2.3 GET /api/pilot-sqlite/ai-config
          if (req.method === 'GET' && pathname === '/api/pilot-sqlite/ai-config') {
            try {
              let row = db.prepare('SELECT * FROM pilot_ai_config WHERE id = ?').get('default') as any;
              if (!row && fs.existsSync(aiConfigFile)) {
                try {
                  const fileData = JSON.parse(fs.readFileSync(aiConfigFile, 'utf8'));
                  if (fileData && fileData.apiKey) {
                    const now = new Date().toISOString();
                    db.prepare(`
                      INSERT OR REPLACE INTO pilot_ai_config (id, api_key, model, system_prompt, generator_prompt, updated_at)
                      VALUES (?, ?, ?, ?, ?, ?)
                    `).run('default', fileData.apiKey, fileData.model || 'openai/gpt-4o-mini', fileData.systemPrompt || '', fileData.generatorPrompt || '', now);
                    row = {
                      id: 'default',
                      api_key: fileData.apiKey,
                      model: fileData.model || 'openai/gpt-4o-mini',
                      system_prompt: fileData.systemPrompt || '',
                      generator_prompt: fileData.generatorPrompt || '',
                      updated_at: now
                    };
                  }
                } catch (e) {
                  console.warn('Failed parsing aiConfigFile:', e);
                }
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
                  updatedAt: row.updated_at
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
                updatedAt: null
              }));
              return;
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err?.message || 'Failed to read AI config' }));
              return;
            }
          }

          // 5.2.4 POST /api/pilot-sqlite/ai-config
          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/ai-config') {
            try {
              const body = await readJsonBody(req);
              const apiKey = (body.apiKey || '').trim().replace(/^["']|["']$/g, '');
              const model = (body.model || 'openai/gpt-4o-mini').trim();
              const systemPrompt = (body.systemPrompt || '').trim();
              const generatorPrompt = (body.generatorPrompt || '').trim();
              const now = new Date().toISOString();

              db.prepare(`
                INSERT OR REPLACE INTO pilot_ai_config (id, api_key, model, system_prompt, generator_prompt, updated_at)
                VALUES (?, ?, ?, ?, ?, ?)
              `).run('default', apiKey, model, systemPrompt, generatorPrompt, now);

              // Mirror to data/ai_config.json
              try {
                fs.writeFileSync(aiConfigFile, JSON.stringify({
                  apiKey,
                  model,
                  systemPrompt,
                  generatorPrompt,
                  updatedAt: now
                }, null, 2), 'utf8');
              } catch (err) {
                console.warn('Failed writing ai_config.json:', err);
              }

              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({
                ok: true,
                message: 'บันทึกการตั้งค่า AI ลง SQLite และ Server File เรียบร้อยแล้ว (ทุกเครื่องเชื่อมต่อได้ทันที)',
                isConfigured: Boolean(apiKey),
                apiKey,
                model,
                systemPrompt,
                generatorPrompt,
                updatedAt: now
              }));
              return;
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err?.message || 'Failed to save AI config' }));
              return;
            }
          }

          // 5.2.5 GET /api/pilot-sqlite/coffee-groups
          if (req.method === 'GET' && pathname === '/api/pilot-sqlite/coffee-groups') {
            try {
              const rows = db.prepare('SELECT * FROM pilot_coffee_groups ORDER BY order_index ASC, created_at ASC').all() as any[];
              const groups = rows.map((r) => ({
                key: r.key,
                name: r.name,
                bgImage: r.bg_image,
                themeColor: r.theme_color,
                accentBg: r.accent_bg,
                isCustom: Boolean(r.is_custom)
              }));
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, groups }));
              return;
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err?.message || 'Failed to fetch coffee groups' }));
              return;
            }
          }

          // 5.2.6 POST /api/pilot-sqlite/coffee-groups
          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/coffee-groups') {
            try {
              const body = await readJsonBody(req);
              const now = new Date().toISOString();

              if (body.action === 'reset') {
                db.prepare('DELETE FROM pilot_coffee_groups').run();
                const defaultGroups = [
                  { key: 'mocha', name: 'กลุ่มมอคค่า', bg_image: '/theme/coffee_mocha_bg.jpg', theme_color: '#78350f', accent_bg: '#fef3c7', is_custom: 0, order_index: 1 },
                  { key: 'cappuccino', name: 'กลุ่มคาปูชิโน', bg_image: '/theme/coffee_cappuccino_bg.jpg', theme_color: '#92400e', accent_bg: '#ffedd5', is_custom: 0, order_index: 2 },
                  { key: 'americano', name: 'กลุ่มอเมริกาโน', bg_image: '/theme/coffee_americano_bg.jpg', theme_color: '#1c1917', accent_bg: '#f5f5f4', is_custom: 0, order_index: 3 },
                  { key: 'espresso', name: 'กลุ่มเอสเพรสโซ', bg_image: '/theme/coffee_preset_05_espresso.jpg', theme_color: '#451a03', accent_bg: '#fef2f2', is_custom: 0, order_index: 4 },
                  { key: 'latte', name: 'กลุ่มลาเต้', bg_image: '/theme/coffee_preset_06_latte.jpg', theme_color: '#b45309', accent_bg: '#fffbeb', is_custom: 0, order_index: 5 }
                ];
                const insertStmt = db.prepare(`
                  INSERT INTO pilot_coffee_groups (key, name, bg_image, theme_color, accent_bg, is_custom, order_index, created_at, updated_at)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                `);
                for (const g of defaultGroups) {
                  insertStmt.run(g.key, g.name, g.bg_image, g.theme_color, g.accent_bg, g.is_custom, g.order_index, now, now);
                }
              } else {
                const grp = body.group || body;
                const currentRows = db.prepare('SELECT * FROM pilot_coffee_groups').all() as any[];
                const rawKey = (grp.key || `group_${Date.now()}`).toLowerCase().replace(/[^a-z0-9]/g, '_');
                const key = currentRows.some((r) => r.key === rawKey && (!body.isEdit || body.originalKey !== r.key))
                  ? (body.isEdit ? rawKey : `${rawKey}_${Date.now()}`)
                  : rawKey;

                const maxOrder = (db.prepare('SELECT MAX(order_index) as m FROM pilot_coffee_groups').get() as any)?.m || 0;
                const orderIndex = typeof grp.orderIndex === 'number' ? grp.orderIndex : maxOrder + 1;

                db.prepare(`
                  INSERT OR REPLACE INTO pilot_coffee_groups 
                  (key, name, bg_image, theme_color, accent_bg, is_custom, order_index, created_at, updated_at)
                  VALUES (?, ?, ?, ?, ?, ?, ?, COALESCE((SELECT created_at FROM pilot_coffee_groups WHERE key = ?), ?), ?)
                `).run(
                  key,
                  grp.name || 'กลุ่มกาแฟสร้างสรรค์คุณธรรม',
                  grp.bgImage || grp.bg_image || '/theme/coffee_preset_01_beans.jpg',
                  grp.themeColor || grp.theme_color || '#78350f',
                  grp.accentBg || grp.accent_bg || '#fef3c7',
                  grp.isCustom !== undefined ? (grp.isCustom ? 1 : 0) : 1,
                  orderIndex,
                  key,
                  now,
                  now
                );
              }

              const rows = db.prepare('SELECT * FROM pilot_coffee_groups ORDER BY order_index ASC, created_at ASC').all() as any[];
              const groups = rows.map((r) => ({
                key: r.key,
                name: r.name,
                bgImage: r.bg_image,
                themeColor: r.theme_color,
                accentBg: r.accent_bg,
                isCustom: Boolean(r.is_custom)
              }));

              try {
                fs.writeFileSync(coffeeGroupsFile, JSON.stringify(groups, null, 2), 'utf8');
              } catch {}

              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, groups, message: 'บันทึกกลุ่มกาแฟลง SQLite เรียบร้อยแล้ว' }));
              return;
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err?.message || 'Failed to save coffee group' }));
              return;
            }
          }

          // 5.2.7 DELETE /api/pilot-sqlite/coffee-groups
          if (req.method === 'DELETE' && pathname === '/api/pilot-sqlite/coffee-groups') {
            try {
              const key = urlObj.searchParams.get('key');
              if (!key) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(JSON.stringify({ ok: false, error: 'Missing key parameter' }));
                return;
              }
              const count = (db.prepare('SELECT COUNT(*) as cnt FROM pilot_coffee_groups').get() as any)?.cnt || 0;
              if (count <= 1) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(JSON.stringify({ ok: false, error: 'ไม่สามารถลบกลุ่มทั้งหมดได้ ต้องมีอย่างน้อย 1 กลุ่ม' }));
                return;
              }

              db.prepare('DELETE FROM pilot_coffee_groups WHERE key = ?').run(key);

              const rows = db.prepare('SELECT * FROM pilot_coffee_groups ORDER BY order_index ASC, created_at ASC').all() as any[];
              const groups = rows.map((r) => ({
                key: r.key,
                name: r.name,
                bgImage: r.bg_image,
                themeColor: r.theme_color,
                accentBg: r.accent_bg,
                isCustom: Boolean(r.is_custom)
              }));

              try {
                fs.writeFileSync(coffeeGroupsFile, JSON.stringify(groups, null, 2), 'utf8');
              } catch {}

              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, groups, message: 'ลบกลุ่มกาแฟจาก SQLite เรียบร้อยแล้ว' }));
              return;
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err?.message || 'Failed to delete coffee group' }));
              return;
            }
          }

          // 5.3 GET /api/pilot-sqlite/hackathon-projects
          if (req.method === 'GET' && pathname === '/api/pilot-sqlite/hackathon-projects') {
            const rawProvince = (urlObj.searchParams.get('province') || '').trim();
            const includePrecheck = urlObj.searchParams.get('include_precheck') === 'true';
            let rows: any[] = [];
            const precheckFilter = includePrecheck
              ? ''
              : "AND (is_precheck = 0 OR is_precheck IS NULL) AND id NOT LIKE 'precheck-%'";
            if (rawProvince) {
              // Normalize province cluster / alias mapping
              let matchProvs = [rawProvince];
              if (rawProvince === 'อยุธยา' || rawProvince === 'พระนครศรีอยุธยา') {
                matchProvs = ['อยุธยา', 'พระนครศรีอยุธยา'];
              } else if (rawProvince === 'อุดรธานี' || rawProvince === 'กาฬสินธุ์') {
                matchProvs = ['อุดรธานี', 'กาฬสินธุ์'];
              } else if (rawProvince === 'ลำปาง' || rawProvince === 'น่าน') {
                matchProvs = ['ลำปาง', 'น่าน'];
              } else if (rawProvince === 'สุราษฎร์ธานี' || rawProvince === 'พังงา') {
                matchProvs = ['สุราษฎร์ธานี', 'พังงา'];
              }
              const placeholders = matchProvs.map(() => '?').join(', ');
              rows = db.prepare(`SELECT * FROM pilot_hackathon_projects WHERE province IN (${placeholders}) ${precheckFilter} ORDER BY created_at DESC`).all(...matchProvs) as any[];
            } else {
              const whereClause = includePrecheck
                ? ''
                : "WHERE (is_precheck = 0 OR is_precheck IS NULL) AND id NOT LIKE 'precheck-%'";
              rows = db.prepare(`SELECT * FROM pilot_hackathon_projects ${whereClause} ORDER BY created_at DESC`).all() as any[];
            }
            const projects = rows.map((r: any) => ({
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
            res.end(JSON.stringify({ ok: true, data: projects, total: projects.length, dbPath: 'data/pilot_activities_4regions.sqlite' }));
            return;
          }

          // 5.4 POST /api/pilot-sqlite/hackathon-projects
          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/hackathon-projects') {
            const body = await readJsonBody(req);
            const id = body.id || `proj-${body.groupKey || 'group'}-${Date.now()}`;
            const province = body.province || 'ส่วนกลาง';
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

            db.prepare(`
              INSERT OR REPLACE INTO pilot_hackathon_projects (
                id, province, group_key, group_name, project_name, target_moral_virtue,
                target_audience, target_area, proposal_details, activity_plan, behavioral_kpi,
                proposer_name, proposer_agency, proposer_position, proposer_level, challenge_topic,
                evaluated_criteria_virtues_json, ai_score, ai_score_breakdown_json, ai_recommendations,
                community_votes, is_precheck, created_at, updated_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `).run(
              id, province, groupKey, groupName, projectName, targetMoralVirtue,
              targetAudience, targetArea, proposalDetails, activityPlan, behavioralKpi,
              proposerName, proposerAgency, proposerPosition, proposerLevel, challengeTopic,
              evaluatedCriteriaVirtuesJson, aiScore, aiScoreBreakdownJson, aiRecommendations,
              communityVotes, isPrecheck, createdAt, now
            );

            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true, id, dbPath: 'data/pilot_activities_4regions.sqlite', aiScore, isPrecheck, updatedAt: now }));
            return;
          }

          // 5.4.1 POST /api/pilot-sqlite/hackathon-vote (อัปเดตคะแนนโหวตโครงการใน SQLite)
          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/hackathon-vote') {
            const body = await readJsonBody(req);
            const projectId = body.projectId;
            const newVotes = typeof body.newVoteCount === 'number' ? body.newVoteCount : 1;
            const now = new Date().toISOString();
            if (projectId) {
              db.prepare('UPDATE pilot_hackathon_projects SET community_votes = ?, updated_at = ? WHERE id = ?').run(newVotes, now, projectId);
            }
            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true, projectId, newVotes, updatedAt: now }));
            return;
          }

          // 5.5 POST /api/pilot-sqlite/hackathon-reset
          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/hackathon-reset') {
            const body = await readJsonBody(req);
            const province = body.province || '';
            let deletedCount = 0;
            if (province) {
              const info = db.prepare('DELETE FROM pilot_hackathon_projects WHERE province = ?').run(province);
              deletedCount = Number(info.changes);
            } else {
              const info = db.prepare('DELETE FROM pilot_hackathon_projects').run();
              deletedCount = Number(info.changes);
            }

            res.statusCode = 200;
            res.end(JSON.stringify({
              ok: true,
              message: `รีเซ็ตฐานข้อมูลโครงการ Hackathon เรียบร้อยแล้ว (ลบ ${deletedCount} โครงการใน SQLite)`,
              deletedCount,
              dbPath: 'data/pilot_activities_4regions.sqlite'
            }));
            return;
          }

          // 5.5.0 POST /api/pilot-sqlite/project-delete (Admin ลบโครงการเดี่ยว)
          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/project-delete') {
            const body = await readJsonBody(req);
            const projectId = body.id || body.projectId || '';
            if (!projectId) {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: 'Missing projectId' }));
              return;
            }
            const info = db.prepare('DELETE FROM pilot_hackathon_projects WHERE id = ?').run(projectId);
            const deletedCount = Number(info.changes);
            res.statusCode = 200;
            res.end(JSON.stringify({
              ok: true,
              message: `ลบโครงการรหัส ${projectId} เรียบร้อยแล้ว (${deletedCount} แถวใน SQLite)`,
              deletedCount,
              id: projectId,
              dbPath: 'data/pilot_activities_4regions.sqlite'
            }));
            return;
          }

          // 5.5.1 POST /api/pilot-sqlite/clear-activity-vote-system (Clear all 4 tables in activity & vote system)
          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/clear-activity-vote-system') {
            try {
              const delProj = Number(db.prepare('DELETE FROM pilot_hackathon_projects').run().changes);
              const delCrit = Number(db.prepare('DELETE FROM pilot_hackathon_criteria').run().changes);
              const delAgency = Number(db.prepare('DELETE FROM pilot_agency_registrations').run().changes);
              const delLesson = Number(db.prepare('DELETE FROM pilot_lessons_and_policies').run().changes);

              const totalDeleted = delProj + delCrit + delAgency + delLesson;

              res.statusCode = 200;
              res.end(JSON.stringify({
                ok: true,
                message: `ลบข้อมูลในตารางทั้งหมดของระบบกิจกรรมและการโหวตโครงการเรียบร้อยแล้ว (รวม ${totalDeleted} แถวใน SQLite)`,
                totalDeleted,
                deletedCounts: {
                  pilot_hackathon_projects: delProj,
                  pilot_hackathon_criteria: delCrit,
                  pilot_agency_registrations: delAgency,
                  pilot_lessons_and_policies: delLesson
                },
                dbPath: 'data/pilot_activities_4regions.sqlite'
              }));
              return;
            } catch (err: any) {
              res.statusCode = 500;
              res.end(JSON.stringify({ ok: false, error: err?.message || 'Failed to clear activity vote tables' }));
              return;
            }
          }

          // 5.5.2 POST /api/pilot-sqlite/reset-registrations (Reset/Delete registrations from pilot_agency_registrations)
          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/reset-registrations') {
            try {
              const province = urlObj.searchParams.get('province');
              let deletedCount = 0;
              if (province && province !== 'ALL') {
                const provList = (province === 'อยุธยา' || province === 'พระนครศรีอยุธยา') ? ['อยุธยา', 'พระนครศรีอยุธยา'] : [province];
                deletedCount = Number(db.prepare(`DELETE FROM pilot_agency_registrations WHERE province IN (${provList.map(() => '?').join(',')})`).run(...provList).changes);
              } else {
                deletedCount = Number(db.prepare('DELETE FROM pilot_agency_registrations').run().changes);
              }

              res.statusCode = 200;
              res.end(JSON.stringify({
                ok: true,
                message: province && province !== 'ALL'
                  ? `ลบข้อมูลผู้ลงทะเบียนจังหวัด ${province} เรียบร้อยแล้ว (ลบ ${deletedCount} แถว)`
                  : `ลบข้อมูลผู้ลงทะเบียนทั้งหมดเรียบร้อยแล้ว (ลบ ${deletedCount} แถว)`,
                deletedCount,
                province: province || 'ALL',
                dbPath: 'data/pilot_activities_4regions.sqlite'
              }));
              return;
            } catch (err: any) {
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

          // 5.6 GET /api/pilot-sqlite/tables | /api/pilot-postgres/tables | /api/activity/tables (List all tables)
          if (
            req.method === 'GET' &&
            (pathname === '/api/pilot-sqlite/tables' ||
              pathname === '/api/pilot-postgres/tables' ||
              pathname === '/api/activity/tables')
          ) {
            try {
              const tableRows = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name ASC").all() as Array<{ name: string }>;
              let postgresCount = 0;
              let sqliteCount = 0;
              const tables = tableRows.map(t => {
                let rowCount = 0;
                let columns: string[] = [];
                try {
                  const c = db.prepare(`SELECT COUNT(*) as count FROM "${t.name}"`).get() as { count: number };
                  rowCount = c?.count ?? 0;
                } catch {}
                try {
                  const colInfo = db.prepare(`PRAGMA table_info("${t.name}")`).all() as Array<{ name: string }>;
                  columns = colInfo.map(ci => ci.name);
                } catch {}
                const isSqlitePms = PMS_SQLITE_ONLY_TABLES.has(t.name);
                if (isSqlitePms) sqliteCount += 1;
                else postgresCount += 1;
                return {
                  name: t.name,
                  rowCount,
                  columnCount: columns.length,
                  columns,
                  engine: isSqlitePms ? 'SQLite' : 'PostgreSQL',
                  dbType: isSqlitePms ? 'sqlite' : 'postgres',
                  dbName: isSqlitePms ? 'PMS SQLite' : 'DB-MDC'
                };
              });

              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({
                ok: true,
                dbType: 'postgres+sqlite',
                dbName: 'DB-MDC + PMS SQLite (Local Dev)',
                totalTables: tables.length,
                postgresCount,
                sqliteCount,
                tables,
                dbPath: 'data/pilot_activities_4regions.sqlite'
              }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err?.message || 'Failed to list tables' }));
            }
            return;
          }

          // 5.7 GET /api/pilot-sqlite/table-data | /api/pilot-postgres/table-data?table=...
          if (req.method === 'GET' && (pathname === '/api/pilot-sqlite/table-data' || pathname === '/api/pilot-postgres/table-data')) {
            const tableName = urlObj.searchParams.get('table') || '';
            if (!tableName || !/^[a-zA-Z0-9_]+$/.test(tableName)) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: 'Invalid or missing table parameter' }));
              return;
            }

            try {
              const check = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name = ?").get(tableName);
              if (!check) {
                res.statusCode = 404;
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(JSON.stringify({ ok: false, error: `Table '${tableName}' not found` }));
                return;
              }

              const columns = db.prepare(`PRAGMA table_info("${tableName}")`).all() as Array<{ cid: number; name: string; type: string; notnull: number; dflt_value: any; pk: number }>;
              const hasCreatedAt = columns.some(c => c.name === 'created_at');
              const hasSyncedAt = columns.some(c => c.name === '_synced_at');
              const orderClause = hasCreatedAt ? ' ORDER BY created_at DESC' : hasSyncedAt ? ' ORDER BY "_synced_at" DESC' : '';
              const rows = db.prepare(`SELECT * FROM "${tableName}"${orderClause} LIMIT 1000`).all();
              const cntRow = db.prepare(`SELECT COUNT(*) as count FROM "${tableName}"`).get() as { count: number };
              const isSqlitePms = PMS_SQLITE_ONLY_TABLES.has(tableName);

              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({
                ok: true,
                tableName,
                rowCount: Number(cntRow?.count ?? rows.length),
                returnedCount: rows.length,
                columns,
                rows,
                engine: isSqlitePms ? 'SQLite' : 'PostgreSQL 16',
                dbType: isSqlitePms ? 'sqlite' : 'postgres',
                dbName: isSqlitePms ? 'PMS SQLite' : 'DB-MDC',
                dbPath: 'data/pilot_activities_4regions.sqlite'
              }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err?.message || `Failed to read table ${tableName}` }));
            }
            return;
          }

          // 6. GET /api/duckdb/table?name=...
          if (req.method === 'GET' && pathname === '/api/duckdb/table') {
            const tableName = urlObj.searchParams.get('name') || '';
            const filePathAlt = path.resolve(process.cwd(), 'public', 'duckdb_tables', `${tableName}.json`);
            const filePath = path.resolve(process.cwd(), 'public', 'data', 'duckdb_tables', `${tableName}.json`);
            const targetPath = fs.existsSync(filePathAlt) ? filePathAlt : filePath;

            if (tableName && fs.existsSync(targetPath)) {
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
            const indexAlt = path.resolve(process.cwd(), 'public', 'duckdb_tables', 'index.json');
            const indexMain = path.resolve(process.cwd(), 'public', 'data', 'duckdb_tables', 'index.json');
            const targetIndex = fs.existsSync(indexAlt) ? indexAlt : indexMain;

            if (fs.existsSync(targetIndex)) {
              const fileContent = fs.readFileSync(targetIndex, 'utf8');
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(fileContent);
              return;
            }
          }

          // 8. GET & POST & DELETE /api/pilot-sqlite/central-datasets
          if (req.method === 'GET' && pathname === '/api/pilot-sqlite/central-datasets') {
            try {
              const dbRows = db.prepare('SELECT * FROM central_dataset_pool ORDER BY updated_at DESC').all() as any[];
              const rows = dbRows.map(r => ({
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
              res.end(JSON.stringify({ ok: true, datasets: rows }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/central-datasets') {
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
                ? JSON.stringify(Array.from(new Set(b.synergyDomains.map((v: any) => String(v || '').trim()).filter(Boolean))))
                : (typeof b.synergy_domains_json === 'string' ? b.synergy_domains_json : null);
              const qualityProfileJson = b.qualityProfile
                ? JSON.stringify(b.qualityProfile)
                : (typeof b.quality_profile_json === 'string' ? b.quality_profile_json : null);
              const isCleansed = b.isCleansed ? 1 : 0;
              const isReadyForSynergy = b.isReadyForSynergy ? 1 : 0;

              db.prepare(`
                INSERT OR REPLACE INTO central_dataset_pool 
                (id, name, category, domain_id, source_type, source_agency, source_website, row_count, column_count, columns_json, raw_data_json, cleansed_data_json, synergy_domains_json, quality_profile_json, is_cleansed, is_ready_for_synergy, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, (SELECT synergy_domains_json FROM central_dataset_pool WHERE id = ?)), COALESCE(?, (SELECT quality_profile_json FROM central_dataset_pool WHERE id = ?)), ?, ?, COALESCE((SELECT created_at FROM central_dataset_pool WHERE id = ?), ?), ?)
              `).run(id, name, category, domainId, sourceType, sourceAgency, sourceWebsite, rowCount, columnCount, columnsJson, rawDataJson, cleansedDataJson, synergyDomainsJson, id, qualityProfileJson, id, isCleansed, isReadyForSynergy, id, now, now);

              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, id, message: 'บันทึกข้อมูลเข้าคลังข้อมูลกลางเรียบร้อยแล้ว' }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/central-datasets/quality-profile') {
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
                db.prepare('UPDATE central_dataset_pool SET quality_profile_json = ?, cleansed_data_json = ?, row_count = ?, updated_at = ? WHERE id = ?')
                  .run(profileJson, JSON.stringify(b.cleansedData), b.cleansedData.length, now, id);
              } else {
                db.prepare('UPDATE central_dataset_pool SET quality_profile_json = ?, updated_at = ? WHERE id = ?')
                  .run(profileJson, now, id);
              }
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, id, qualityProfile: b.qualityProfile }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/central-datasets/synergy-domains') {
            try {
              const b = await readJsonBody(req);
              const id = String(b.id || '').trim();
              if (!id || !Array.isArray(b.synergyDomains)) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(JSON.stringify({ ok: false, error: 'Missing id or synergyDomains array' }));
                return;
              }
              const cleanDomains = Array.from(new Set(b.synergyDomains.map((v: any) => String(v || '').trim()).filter(Boolean)));
              const now = new Date().toISOString();
              db.prepare('UPDATE central_dataset_pool SET synergy_domains_json = ?, updated_at = ? WHERE id = ?')
                .run(JSON.stringify(cleanDomains), now, id);
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, id, synergyDomains: cleanDomains, message: 'อัปเดตเมนู Synergy เรียบร้อยแล้ว' }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          if (req.method === 'DELETE' && pathname === '/api/pilot-sqlite/central-datasets') {
            try {
              const id = urlObj.searchParams.get('id');
              if (id) {
                db.prepare('DELETE FROM central_dataset_pool WHERE id = ?').run(id);
              }
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, id, message: 'ลบชุดข้อมูลออกจากคลังกลางแล้ว' }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          // 9. GET & POST & DELETE /api/pilot-sqlite/api-schedules
          if (req.method === 'GET' && pathname === '/api/pilot-sqlite/api-schedules') {
            try {
              const dbRows = db.prepare('SELECT * FROM api_sync_schedules ORDER BY created_at DESC').all() as any[];
              const rows = dbRows.map(r => ({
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
              }));
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, schedules: rows }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          const sanitizeApiTable = (raw: any) => {
            let clean = String(raw || '').toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/_+/g, '_').replace(/^_+|_+$/g, '');
            if (!clean) clean = `dataset_${Date.now()}`;
            if (!clean.startsWith('api_')) clean = `api_${clean}`;
            return clean.slice(0, 60);
          };
          const sanitizeApiCol = (raw: any) => {
            const clean = String(raw || '').trim().replace(/["';\-\s]+/g, '_').replace(/[^a-zA-Z0-9_\u0E00-\u0E7F]/g, '_').replace(/_+/g, '_').replace(/^_+|_+$/g, '');
            return (clean || 'col_value').slice(0, 60);
          };
          const pgToSqlite = (t: string) => {
            const up = String(t || 'TEXT').toUpperCase();
            if (up === 'BIGINT' || up === 'BOOLEAN') return 'INTEGER';
            if (up === 'NUMERIC' || up === 'DOUBLE PRECISION') return 'REAL';
            return 'TEXT';
          };
          const inferPgType = (val: any) => {
            if (val === null || val === undefined || val === '') return 'TEXT';
            if (typeof val === 'boolean') return 'BOOLEAN';
            if (typeof val === 'number') return Number.isInteger(val) ? 'BIGINT' : 'DOUBLE PRECISION';
            const s = String(val).trim();
            if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(s)) return 'TIMESTAMPTZ';
            if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return 'DATE';
            if (/^-?[1-9]\d{0,14}$/.test(s) || s === '0') return 'BIGINT';
            if (/^-?\d+\.\d+$/.test(s)) return 'NUMERIC';
            return 'TEXT';
          };
          const ensureSqliteDynamicTable = (tableName: string, fields: any[], seqKey: string) => {
            const safeTable = sanitizeApiTable(tableName);
            const cleanFields = (Array.isArray(fields) ? fields : []).filter((f: any) => f && f.name).map((f: any) => ({
              name: sanitizeApiCol(f.name),
              pgType: String(f.pgType || f.type || 'TEXT').toUpperCase(),
              isSequenceKey: Boolean(f.isSequenceKey) || sanitizeApiCol(f.name) === sanitizeApiCol(seqKey)
            }));
            if (cleanFields.length === 0) return { safeTable, cleanFields };
            const colDefs = cleanFields.map((f: any) => `"${f.name}" ${pgToSqlite(f.pgType)}`).join(', ');
            db.exec(`CREATE TABLE IF NOT EXISTS "${safeTable}" (${colDefs}, "_synced_at" TEXT)`);
            for (const f of cleanFields) {
              try { db.prepare(`ALTER TABLE "${safeTable}" ADD COLUMN "${f.name}" ${pgToSqlite(f.pgType)}`).run(); } catch {}
            }
            try { db.prepare(`ALTER TABLE "${safeTable}" ADD COLUMN "_synced_at" TEXT`).run(); } catch {}
            const safeSeq = seqKey ? sanitizeApiCol(seqKey) : '';
            if (safeSeq && cleanFields.some((f: any) => f.name === safeSeq)) {
              try { db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS "uidx_${safeTable}_${safeSeq}" ON "${safeTable}" ("${safeSeq}")`); } catch {}
            }
            return { safeTable, cleanFields };
          };

          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/api-schedules') {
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
              const targetTableName = sanitizeApiTable(b.targetTableName || b.target_table_name || datasetId);
              const schemaFields = Array.isArray(b.schemaFields) ? b.schemaFields : [];
              const schemaFieldsJson = JSON.stringify(schemaFields);
              const syncMode = b.syncMode === 'incremental' ? 'incremental' : 'replacement';
              const sequenceKeyField = b.sequenceKeyField
                ? sanitizeApiCol(b.sequenceKeyField)
                : (schemaFields.find((f: any) => f.isSequenceKey)?.name ? sanitizeApiCol(schemaFields.find((f: any) => f.isSequenceKey).name) : '');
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

              if (schemaFields.length > 0) {
                ensureSqliteDynamicTable(targetTableName, schemaFields, sequenceKeyField);
              }

              db.prepare(`
                INSERT OR REPLACE INTO api_sync_schedules 
                (id, dataset_id, dataset_name, endpoint_url, http_method, headers_json, schedule_type, schedule_time, schedule_days_json, custom_dates_json, target_table_name, schema_fields_json, sync_mode, sequence_key_field, last_cursor_value, sql_query_template, source_table_name, sql_delivery_mode, total_synced_rows, source_agency, source_website, is_active, last_run_at, last_status, last_message, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(NULLIF(?, ''), (SELECT last_cursor_value FROM api_sync_schedules WHERE id = ?), ''), ?, ?, ?, COALESCE((SELECT total_synced_rows FROM api_sync_schedules WHERE id = ?), ?), COALESCE(NULLIF(?, ''), (SELECT source_agency FROM api_sync_schedules WHERE id = ?), ''), COALESCE(NULLIF(?, ''), (SELECT source_website FROM api_sync_schedules WHERE id = ?), ''), ?, ?, ?, ?, COALESCE((SELECT created_at FROM api_sync_schedules WHERE id = ?), ?), ?)
              `).run(id, datasetId, datasetName, endpointUrl, httpMethod, headersJson, scheduleType, scheduleTime, scheduleDaysJson, customDatesJson, targetTableName, schemaFieldsJson, syncMode, sequenceKeyField, lastCursorValue, id, sqlQueryTemplate, sourceTableName, sqlDeliveryMode, id, totalSyncedRows, sourceAgency, id, sourceWebsite, id, isActive, b.lastRunAt || null, lastStatus, lastMessage, id, now, now);

              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, id, targetTableName, message: 'บันทึกการตั้งค่ารอบเวลา API และสร้างตารางสำเร็จ' }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/api-schedules/detect-schema') {
            try {
              const b = await readJsonBody(req);
              const endpointUrl = (b.endpointUrl || '').trim();
              if (!endpointUrl) throw new Error('endpointUrl is required');
              const headers: Record<string, string> = { Accept: 'application/json', ...(b.headers || {}) };
              const apiRes = await fetch(endpointUrl, { method: (b.httpMethod || 'GET').toUpperCase(), headers });
              if (!apiRes.ok) throw new Error(`HTTP ${apiRes.status} ${apiRes.statusText}`);
              const json: any = await apiRes.json();
              let rows: any[] = Array.isArray(json) ? json : (Object.values(json || {}).find((v) => Array.isArray(v)) as any[]) || [json];
              if (!rows.length || typeof rows[0] !== 'object' || rows[0] === null) throw new Error('ไม่พบโครงสร้างข้อมูลแบบ Object Array จาก API นี้');
              const sample = rows[0];
              const keys = Object.keys(sample);
              let suggestedSeqKey = '';
              for (const k of keys) {
                const low = k.toLowerCase();
                if (low === 'id' || low.endsWith('_id') || low.includes('index') || low.includes('seq')) {
                  suggestedSeqKey = sanitizeApiCol(k);
                  break;
                }
              }
              if (!suggestedSeqKey && keys.length > 0) suggestedSeqKey = sanitizeApiCol(keys[0]);
              const fields = keys.map((k) => {
                const cleanName = sanitizeApiCol(k);
                return { name: cleanName, pgType: inferPgType(sample[k]), isSequenceKey: cleanName === suggestedSeqKey };
              });
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, fields, sampleRowCount: rows.length, suggestedSeqKey }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/api-schedules/reset-cursor') {
            try {
              const b = await readJsonBody(req);
              const scheduleId = b.scheduleId || b.id;
              const now = new Date().toISOString();
              db.prepare(`UPDATE api_sync_schedules SET last_cursor_value = '', last_message = 'รีเซ็ต Cursor แล้ว (พร้อมดึงตั้งแต่ต้น)', updated_at = ? WHERE id = ?`).run(now, scheduleId);
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, id: scheduleId, message: 'รีเซ็ตค่า Last Key / Cursor เรียบร้อยแล้ว' }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          if (req.method === 'GET' && pathname === '/api/pilot-sqlite/api-table-preview') {
            try {
              const rawTable = urlObj.searchParams.get('table') || '';
              if (!/^api_[a-z0-9_]+$/.test(rawTable)) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(JSON.stringify({ ok: false, error: 'Invalid target table name' }));
                return;
              }
              const existsRow = db.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name=?`).get(rawTable);
              if (!existsRow) {
                res.statusCode = 200;
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(JSON.stringify({ ok: true, tableName: rawTable, engine: 'PostgreSQL / SQLite (Local Dev)', columns: [], rows: [], totalRows: 0, note: 'ยังไม่มีข้อมูลในตาราง (รอรอบ Sync แรก)' }));
                return;
              }
              const pragmaCols = db.prepare(`PRAGMA table_info("${rawTable}")`).all() as any[];
              const columns = pragmaCols.map((c) => ({ name: c.name, type: c.type || 'TEXT' }));
              const cntRow = db.prepare(`SELECT COUNT(*) AS cnt FROM "${rawTable}"`).get() as any;
              const rows = db.prepare(`SELECT * FROM "${rawTable}" ORDER BY rowid DESC LIMIT 200`).all();
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, tableName: rawTable, engine: 'PostgreSQL / SQLite (Local Dev)', columns, rows, totalRows: Number(cntRow?.cnt || 0) }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          if (req.method === 'DELETE' && pathname === '/api/pilot-sqlite/api-schedules') {
            try {
              const id = urlObj.searchParams.get('id');
              if (id) {
                db.prepare('DELETE FROM api_sync_schedules WHERE id = ?').run(id);
              }
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, id, message: 'ลบรอบเวลา API เรียบร้อยแล้ว' }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          // 10. POST /api/pilot-sqlite/api-schedules/trigger-sync
          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/api-schedules/trigger-sync') {
            let preservePendingOnFail = false;
            let scheduleIdForErr = '';
            try {
              const b = await readJsonBody(req);
              const scheduleId = b.scheduleId || b.id || urlObj.searchParams.get('id');
              scheduleIdForErr = String(scheduleId || '');
              preservePendingOnFail = Boolean(b.preservePendingOnFail);
              const sched = db.prepare('SELECT * FROM api_sync_schedules WHERE id = ?').get(scheduleId) as any;
              if (!sched) {
                res.statusCode = 404;
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(JSON.stringify({ ok: false, error: 'Schedule not found' }));
                return;
              }

              const now = new Date().toISOString();
              const syncMode = sched.sync_mode === 'incremental' ? 'incremental' : 'replacement';
              const safeTable = sanitizeApiTable(sched.target_table_name || sched.dataset_id || sched.dataset_name);
              let schemaFields: any[] = [];
              try { schemaFields = sched.schema_fields_json ? JSON.parse(sched.schema_fields_json) : []; } catch {}
              const seqField = sched.sequence_key_field ? sanitizeApiCol(sched.sequence_key_field) : (schemaFields.find((f: any) => f.isSequenceKey)?.name || '');
              let effectiveLastKey = sched.last_cursor_value ? String(sched.last_cursor_value).trim() : '';

              let fetchUrl = sched.endpoint_url;
              let fetchMethod = (sched.http_method || 'GET').toUpperCase();
              const headers: Record<string, string> = { Accept: 'application/json', ...(sched.headers_json ? JSON.parse(sched.headers_json) : {}) };
              let fetchBody: string | undefined = undefined;
              const isNumKey = ['BIGINT', 'NUMERIC', 'DOUBLE PRECISION'].includes(String(schemaFields.find((f: any) => sanitizeApiCol(f.name) === seqField)?.pgType || 'BIGINT').toUpperCase());

              if (syncMode === 'incremental' && seqField) {
                const tpl = (sched.sql_query_template || '').trim() || 'SELECT * FROM {{source_table}} WHERE {{key_field}} > {{last_key}} ORDER BY {{key_field}} ASC';
                const formattedKey = !effectiveLastKey ? (isNumKey ? '0' : "'1970-01-01'") : (isNumKey ? effectiveLastKey : `'${effectiveLastKey.replace(/'/g, "''")}'`);
                const renderedSql = tpl
                  .replace(/\{\{\s*source_table\s*\}\}/gi, sched.source_table_name || safeTable)
                  .replace(/\{\{\s*key_field\s*\}\}/gi, seqField)
                  .replace(/\{\{\s*last_key\s*\}\}/gi, formattedKey);
                const deliveryMode = sched.sql_delivery_mode || (fetchMethod === 'POST' ? 'post_body' : 'query_string');
                if (deliveryMode === 'post_body') {
                  fetchMethod = 'POST';
                  headers['Content-Type'] = headers['Content-Type'] || 'application/json';
                  fetchBody = JSON.stringify({ sql: renderedSql, sync_mode: 'incremental', key_field: seqField, last_key: effectiveLastKey || (isNumKey ? 0 : '') });
                } else {
                  const u = new URL(fetchUrl);
                  u.searchParams.set('sql', renderedSql);
                  u.searchParams.set('key_field', seqField);
                  u.searchParams.set('last_key', effectiveLastKey || (isNumKey ? '0' : ''));
                  fetchUrl = u.toString();
                }
              }

              const apiRes = await fetch(fetchUrl, { method: fetchMethod, headers, body: fetchBody });
              if (!apiRes.ok) throw new Error(`HTTP ${apiRes.status} ${apiRes.statusText}`);
              const json: any = await apiRes.json();
              const fetchedRows: any[] = Array.isArray(json) ? json : (Object.values(json || {}).find((v) => Array.isArray(v)) as any[]) || [json];

              if (schemaFields.length === 0 && fetchedRows.length > 0 && typeof fetchedRows[0] === 'object' && fetchedRows[0] !== null) {
                schemaFields = Object.keys(fetchedRows[0]).map((k) => ({
                  name: sanitizeApiCol(k),
                  pgType: inferPgType(fetchedRows[0][k]),
                  isSequenceKey: sanitizeApiCol(k) === seqField
                }));
              }
              const { cleanFields } = ensureSqliteDynamicTable(safeTable, schemaFields, seqField);
              const colNames = cleanFields.map((f: any) => f.name);

              const normalizedRows = fetchedRows.filter((r) => r && typeof r === 'object').map((rawRow) => {
                const mapped: Record<string, any> = {};
                const rawEntries = Object.entries(rawRow);
                for (const f of cleanFields) {
                  if (Object.prototype.hasOwnProperty.call(rawRow, f.name)) mapped[f.name] = rawRow[f.name];
                  else {
                    const found = rawEntries.find(([rk]) => sanitizeApiCol(rk) === f.name);
                    mapped[f.name] = found ? found[1] : null;
                  }
                }
                return mapped;
              });

              let rowsToInsert = normalizedRows;
              if (syncMode === 'incremental' && seqField && effectiveLastKey) {
                rowsToInsert = normalizedRows.filter((r) => {
                  const v = r[seqField];
                  if (v === null || v === undefined) return false;
                  return isNumKey ? Number(v) > Number(effectiveLastKey) : String(v) > effectiveLastKey;
                });
              }

              let insertedCount = 0;
              let totalRowsInTable = 0;
              let nextCursorValue = effectiveLastKey;

              if (colNames.length > 0) {
                db.exec('BEGIN');
                try {
                  if (syncMode === 'replacement') {
                    db.prepare(`DELETE FROM "${safeTable}"`).run();
                  }
                  const quotedCols = colNames.map((c: string) => `"${c}"`).join(', ');
                  const placeholders = colNames.map(() => '?').join(', ');
                  const prefix = syncMode === 'incremental' && seqField && colNames.includes(seqField) ? 'INSERT OR IGNORE INTO' : 'INSERT INTO';
                  const stmt = db.prepare(`${prefix} "${safeTable}" (${quotedCols}, "_synced_at") VALUES (${placeholders}, ?)`);
                  for (const row of rowsToInsert) {
                    const params = cleanFields.map((f: any) => {
                      const v = row[f.name];
                      if (v === null || v === undefined) return null;
                      if (typeof v === 'boolean') return v ? 1 : 0;
                      if (typeof v === 'object') return JSON.stringify(v);
                      return v;
                    });
                    params.push(now);
                    const rIns = stmt.run(...params);
                    insertedCount += Number(rIns.changes || 0);
                    if (syncMode === 'incremental' && seqField && row[seqField] !== null && row[seqField] !== undefined) {
                      if (!nextCursorValue || (isNumKey ? Number(row[seqField]) > Number(nextCursorValue) : String(row[seqField]) > nextCursorValue)) {
                        nextCursorValue = String(row[seqField]);
                      }
                    }
                  }
                  const cntRow = db.prepare(`SELECT COUNT(*) AS cnt FROM "${safeTable}"`).get() as any;
                  totalRowsInTable = Number(cntRow?.cnt || 0);
                  db.exec('COMMIT');
                } catch (txErr) {
                  db.exec('ROLLBACK');
                  throw txErr;
                }
              }

              const statusMsg =
                syncMode === 'incremental'
                  ? `Incremental: เพิ่มใหม่ +${insertedCount} แถว (รวม ${totalRowsInTable} แถว) • Last Key: ${nextCursorValue || '-'}`
                  : `Replacement: ลบของเดิมและนำเข้าใหม่ทั้งหมด ${insertedCount} แถว`;

              let previewRows: any[] = rowsToInsert.slice(0, 300);
              try {
                if (colNames.length > 0) {
                  previewRows = db.prepare(`SELECT * FROM "${safeTable}" ORDER BY "_synced_at" DESC LIMIT 300`).all() as any[];
                }
              } catch {}
              const cleanPreview = previewRows.map((row) => {
                const out: Record<string, any> = {};
                for (const [k, v] of Object.entries(row || {})) {
                  if (k === '_synced_at') continue;
                  out[k] = typeof v === 'string' ? v.trim() : (v ?? '');
                }
                return out;
              });
              const existingDs = db.prepare('SELECT source_agency, source_website, created_at FROM central_dataset_pool WHERE id = ?').get(sched.dataset_id) as any;
              const effAgency = (existingDs?.source_agency || sched.source_agency || '').trim() || 'API External Ingestion';
              const effWebsite = (existingDs?.source_website || sched.source_website || sched.endpoint_url || '').trim();
              const colsJson = JSON.stringify(cleanFields.map((f: any) => ({ name: f.name, type: f.pgType })));
              const rawJson = JSON.stringify(cleanPreview);
              db.prepare(`
                INSERT OR REPLACE INTO central_dataset_pool
                (id, name, category, domain_id, source_type, source_agency, source_website, row_count, column_count, columns_json, raw_data_json, cleansed_data_json, is_cleansed, is_ready_for_synergy, created_at, updated_at)
                VALUES (?, ?, 'external_agency', 'unassigned', 'API Service (PostgreSQL)', ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)
              `).run(sched.dataset_id, sched.dataset_name, effAgency, effWebsite, totalRowsInTable, colNames.length, colsJson, rawJson, rawJson, existingDs?.created_at || now, now);

              db.prepare(
                `UPDATE api_sync_schedules SET target_table_name = ?, schema_fields_json = ?, last_cursor_value = ?, total_synced_rows = ?, last_run_at = ?, last_status = 'success', last_message = ?, updated_at = ? WHERE id = ?`
              ).run(safeTable, JSON.stringify(cleanFields), nextCursorValue, totalRowsInTable, now, statusMsg, now, scheduleId);

              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, syncResult: { success: true, targetTableName: safeTable, syncMode, insertedCount, totalRows: totalRowsInTable, lastCursorValue: nextCursorValue } }));
            } catch (err: any) {
              if (preservePendingOnFail && scheduleIdForErr) {
                const nowErr = new Date().toISOString();
                const pendingMsg = `สร้างตาราง PostgreSQL และ Dataset แล้ว • รอ Sync รอบถัดไป (เชื่อมต่อรอบแรกไม่สำเร็จ: ${err.message})`;
                try {
                  db.prepare(`UPDATE api_sync_schedules SET last_status = 'pending', last_message = ?, updated_at = ? WHERE id = ?`).run(pendingMsg, nowErr, scheduleIdForErr);
                } catch {}
                res.statusCode = 200;
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(JSON.stringify({ ok: false, pending: true, error: err.message }));
                return;
              }
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          // 11. GET & POST /api/pilot-sqlite/transformation-logs
          if (req.method === 'GET' && pathname === '/api/pilot-sqlite/transformation-logs') {
            try {
              const datasetId = urlObj.searchParams.get('datasetId');
              const rows = datasetId
                ? db.prepare('SELECT * FROM dataset_transformation_logs WHERE dataset_id = ? ORDER BY timestamp DESC').all(datasetId) as any[]
                : db.prepare('SELECT * FROM dataset_transformation_logs ORDER BY timestamp DESC LIMIT 200').all() as any[];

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
              res.end(JSON.stringify({ ok: true, logs: formatted }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/transformation-logs') {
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

              db.prepare(`
                INSERT OR REPLACE INTO dataset_transformation_logs 
                (id, dataset_id, dataset_name, timestamp, triggered_by, province_normalization_count, year_alignment_info, sanitized_values_count, deduplicated_rows_count, log_summary_json, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              `).run(id, datasetId, datasetName, timestamp, triggeredBy, provinceNormCount, yearAlignInfo, sanitizedCount, dedupCount, logSummaryJson, status);

              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, id, message: 'บันทึก Transformation Log เรียบร้อย' }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          // 12. GET & POST /api/pilot-sqlite/notification-settings
          if (req.method === 'GET' && pathname === '/api/pilot-sqlite/notification-settings') {
            try {
              const row = db.prepare("SELECT * FROM admin_notification_settings WHERE id = 'default'").get() as any;
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({
                ok: true,
                settings: {
                  lineNotifyToken: row?.line_notify_token || '',
                  emailRecipients: row?.email_recipients || '',
                  notifyOnApiSuccess: row ? Boolean(row.notify_on_api_success) : true,
                  notifyOnApiError: row ? Boolean(row.notify_on_api_error) : true
                }
              }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/notification-settings') {
            try {
              const b = await readJsonBody(req);
              const now = new Date().toISOString();
              const lineToken = b.lineNotifyToken || b.line_notify_token || '';
              const emailRecipients = b.emailRecipients || b.email_recipients || '';
              const notifySuccess = b.notifyOnApiSuccess !== undefined ? (b.notifyOnApiSuccess ? 1 : 0) : 1;
              const notifyError = b.notifyOnApiError !== undefined ? (b.notifyOnApiError ? 1 : 0) : 1;

              db.prepare(`
                INSERT OR REPLACE INTO admin_notification_settings (id, line_notify_token, email_recipients, notify_on_api_success, notify_on_api_error, updated_at)
                VALUES ('default', ?, ?, ?, ?, ?)
              `).run(lineToken, emailRecipients, notifySuccess, notifyError, now);

              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, message: 'บันทึกการตั้งค่าแจ้งเตือนสำเร็จ' }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          // 13. POST /api/pilot-sqlite/send-alert
          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/send-alert') {
            try {
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, message: 'Alert simulated successfully' }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          // 14. GET & POST & DELETE /api/pilot-sqlite/synergy-initiatives
          if (req.method === 'GET' && pathname === '/api/pilot-sqlite/synergy-initiatives') {
            try {
              const rows = db.prepare('SELECT * FROM synergy_initiatives_registry ORDER BY updated_at DESC').all() as any[];
              const formatted = rows.map(r => {
                let internalIds: string[] = [];
                let externalIds: string[] = [];
                try { if (r.internal_table_ids_json) internalIds = JSON.parse(r.internal_table_ids_json); } catch {}
                try { if (r.external_table_ids_json) externalIds = JSON.parse(r.external_table_ids_json); } catch {}
                if (!Array.isArray(internalIds) || internalIds.length === 0) {
                  internalIds = r.internal_table_id ? String(r.internal_table_id).split(',').map((s: string) => s.trim()).filter(Boolean) : [];
                }
                if (!Array.isArray(externalIds) || externalIds.length === 0) {
                  externalIds = r.external_table_id ? String(r.external_table_id).split(',').map((s: string) => s.trim()).filter(Boolean) : [];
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
              res.end(JSON.stringify({ ok: true, initiatives: formatted }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/synergy-initiatives') {
            try {
              const b = await readJsonBody(req);
              const now = new Date().toISOString();
              const id = b.id || `syn_${Date.now()}`;
              const domainId = b.domainId || b.domain_id || 'moral-index';
              const dimensionId = b.dimensionId || b.dimension_id || 'overview';
              const title = b.title || 'Synergy หัวข้อใหม่';
              const description = String(b.description || '').trim();
              const internalTableIds = Array.isArray(b.internalTableIds)
                ? b.internalTableIds.map((x: any) => String(x || '').trim()).filter(Boolean)
                : (b.internalTableId || b.internal_table_id ? [String(b.internalTableId || b.internal_table_id).trim()].filter(Boolean) : []);
              const externalTableIds = Array.isArray(b.externalTableIds)
                ? b.externalTableIds.map((x: any) => String(x || '').trim()).filter(Boolean)
                : (b.externalTableId || b.external_table_id ? [String(b.externalTableId || b.external_table_id).trim()].filter(Boolean) : []);
              const internalTableId = internalTableIds[0] || '';
              const externalTableId = externalTableIds[0] || '';
              const score = Number(b.compatibilityScore || 0);
              const compatJson = b.compatibilityDimensions ? JSON.stringify(b.compatibilityDimensions) : null;
              const isPublished = b.isPublishedToMain ? 1 : 0;

              db.prepare(`
                INSERT OR REPLACE INTO synergy_initiatives_registry 
                (id, domain_id, dimension_id, title, description, internal_table_id, external_table_id, internal_table_ids_json, external_table_ids_json, compatibility_score, compatibility_dimensions_json, is_published_to_main, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE((SELECT created_at FROM synergy_initiatives_registry WHERE id = ?), ?), ?)
              `).run(id, domainId, dimensionId, title, description, internalTableId, externalTableId, JSON.stringify(internalTableIds), JSON.stringify(externalTableIds), score, compatJson, isPublished, id, now, now);

              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, id, message: 'บันทึก Synergy Initiative สำเร็จ' }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          if (req.method === 'DELETE' && pathname === '/api/pilot-sqlite/synergy-initiatives') {
            try {
              const id = urlObj.searchParams.get('id');
              if (id) {
                db.prepare('DELETE FROM synergy_initiatives_registry WHERE id = ?').run(id);
                db.prepare('DELETE FROM generated_synergy_dashboards WHERE initiative_id = ?').run(id);
              }
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, id, message: 'ลบ Synergy Initiative สำเร็จ' }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          // 15. GET & POST & DELETE /api/pilot-sqlite/mdc-topics (Custom MDC Core Topics)
          const SYSTEM_MDC_TOPIC_IDS = new Set(['moral-index', 'life-capital', 'moral-credit', 'moral-lecturers']);

          if (req.method === 'GET' && pathname === '/api/pilot-sqlite/mdc-topics') {
            try {
              const rows = db.prepare('SELECT * FROM mdc_core_topics ORDER BY order_index ASC, created_at ASC').all() as any[];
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
              res.end(JSON.stringify({ ok: true, topics }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/mdc-topics') {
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
              const defaultOrderMap: Record<string, number> = { 'moral-index': 1, 'life-capital': 2, 'moral-credit': 3, 'moral-lecturers': 4 };
              const orderIndex = Number.isFinite(Number(b.orderIndex ?? b.order_index))
                ? Number(b.orderIndex ?? b.order_index)
                : (defaultOrderMap[id] ?? 100);
              const now = new Date().toISOString();

              db.prepare(`
                INSERT OR REPLACE INTO mdc_core_topics (id, title, description, icon_name, color, order_index, is_system, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, COALESCE((SELECT created_at FROM mdc_core_topics WHERE id = ?), ?), ?)
              `).run(id, title, description, iconName, color, orderIndex, isSystemTopic ? 1 : 0, id, now, now);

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
              res.end(JSON.stringify({ ok: true, id, topic, message: 'บันทึกหัวข้อข้อมูลศูนย์คุณธรรมสำเร็จ' }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          if (req.method === 'DELETE' && pathname === '/api/pilot-sqlite/mdc-topics') {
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
              const cntRow = db.prepare(
                "SELECT COUNT(*) AS cnt FROM central_dataset_pool WHERE category = 'mdc_core' AND domain_id = ?"
              ).get(id) as any;
              const existingDatasetsCount = Number(cntRow?.cnt || 0);
              if (existingDatasetsCount > 0) {
                res.statusCode = 409;
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(JSON.stringify({
                  ok: false,
                  error: `ไม่สามารถลบหัวข้อนี้ได้ เนื่องจากยังมีชุดข้อมูลอยู่ ${existingDatasetsCount} ตาราง กรุณาลบชุดข้อมูลในหัวข้อนี้ให้หมดก่อน`
                }));
                return;
              }
              db.prepare('DELETE FROM mdc_core_topics WHERE id = ?').run(id);
              db.prepare('DELETE FROM generated_topic_dashboards WHERE topic_id = ?').run(id);
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, id, deleteDatasets, message: 'ลบหัวข้อข้อมูลศูนย์คุณธรรมสำเร็จ' }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          // 16. GET /api/pilot-sqlite/central-datasets/topic-full?domainId=...
          if (req.method === 'GET' && pathname === '/api/pilot-sqlite/central-datasets/topic-full') {
            try {
              const domainId = String(urlObj.searchParams.get('domainId') || '').trim();
              if (!domainId) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(JSON.stringify({ ok: false, error: 'Missing domainId parameter' }));
                return;
              }
              const dbRows = db.prepare(
                "SELECT * FROM central_dataset_pool WHERE category = 'mdc_core' AND domain_id = ? ORDER BY updated_at DESC"
              ).all(domainId) as any[];
              const datasets = dbRows.map((r) => {
                let rawArr: any[] = [];
                let cleansedArr: any[] = [];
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
              res.end(JSON.stringify({ ok: true, domainId, datasets }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          // 17. GET & POST & DELETE /api/pilot-sqlite/generated-dashboards
          if (req.method === 'GET' && pathname === '/api/pilot-sqlite/generated-dashboards') {
            try {
              const topicIdFilter = String(urlObj.searchParams.get('topicId') || '').trim();
              const rows = (topicIdFilter
                ? db.prepare('SELECT * FROM generated_topic_dashboards WHERE topic_id = ? ORDER BY updated_at DESC').all(topicIdFilter)
                : db.prepare('SELECT * FROM generated_topic_dashboards ORDER BY created_at ASC').all()) as any[];
              const topicRows = db.prepare('SELECT id, title, color, icon_name FROM mdc_core_topics').all() as any[];
              const topicMetaMap = new Map(topicRows.map((t) => [t.id, t]));
              const dashboards = rows.map((r) => {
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
              res.end(JSON.stringify({ ok: true, dashboards }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/generated-dashboards') {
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
              db.prepare(`
                INSERT OR REPLACE INTO generated_topic_dashboards
                  (topic_id, topic_title, topic_color, topic_icon, is_system_topic, prompt, model_used, ai_engine_mode, dashboard_spec_json, source_summary_json, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE((SELECT created_at FROM generated_topic_dashboards WHERE topic_id = ?), ?), ?)
              `).run(topicId, topicTitle, topicColor, topicIcon, isSystemTopic, prompt, modelUsed, aiEngineMode, dashboardSpecJson, sourceSummaryJson, topicId, now, now);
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
              res.end(JSON.stringify({ ok: true, topicId, dashboard, message: 'บันทึก Dashboard สำเร็จ' }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          if (req.method === 'DELETE' && pathname === '/api/pilot-sqlite/generated-dashboards') {
            try {
              const topicId = String(urlObj.searchParams.get('topicId') || '').trim();
              if (topicId) {
                db.prepare('DELETE FROM generated_topic_dashboards WHERE topic_id = ?').run(topicId);
              }
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, topicId, message: 'ลบ Dashboard เรียบร้อยแล้ว' }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          // 18. POST /api/pilot-sqlite/central-datasets/by-ids
          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/central-datasets/by-ids') {
            try {
              const b = await readJsonBody(req);
              const ids: string[] = Array.isArray(b.ids) ? b.ids.map((x: any) => String(x || '').trim()).filter(Boolean) : [];
              if (ids.length === 0) {
                res.statusCode = 200;
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(JSON.stringify({ ok: true, datasets: [] }));
                return;
              }
              const placeholders = ids.map(() => '?').join(',');
              const dbRows = db.prepare(`SELECT * FROM central_dataset_pool WHERE id IN (${placeholders})`).all(...ids) as any[];
              const datasets = dbRows.map((r) => {
                let rawArr: any[] = [];
                let cleansedArr: any[] = [];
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
              res.end(JSON.stringify({ ok: true, datasets }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          // 19. GET/POST/PUBLISH/DELETE /api/pilot-sqlite/generated-synergy-dashboards
          if (req.method === 'GET' && pathname === '/api/pilot-sqlite/generated-synergy-dashboards') {
            try {
              const initiativeIdFilter = String(urlObj.searchParams.get('initiativeId') || '').trim();
              const domainIdFilter = String(urlObj.searchParams.get('domainId') || '').trim();
              const publishedOnly = urlObj.searchParams.get('publishedOnly') === '1' || urlObj.searchParams.get('publishedOnly') === 'true';
              const clauses: string[] = [];
              const params: any[] = [];
              if (initiativeIdFilter) { clauses.push('initiative_id = ?'); params.push(initiativeIdFilter); }
              if (domainIdFilter) { clauses.push('domain_id = ?'); params.push(domainIdFilter); }
              if (publishedOnly) { clauses.push('is_published = 1'); }
              const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
              const rows = db.prepare(`SELECT * FROM generated_synergy_dashboards ${whereSql} ORDER BY updated_at DESC`).all(...params) as any[];
              const topicRows = db.prepare('SELECT id, title, color FROM mdc_core_topics').all() as any[];
              const topicMetaMap = new Map(topicRows.map((t) => [t.id, t]));
              const dashboards = rows.map((r) => {
                const liveMeta = topicMetaMap.get(r.domain_id);
                let spec = null;
                let synergySummary = null;
                let sourceSummary = {};
                let internalTableIds: string[] = [];
                let externalTableIds: string[] = [];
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
              res.end(JSON.stringify({ ok: true, dashboards }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/generated-synergy-dashboards/publish') {
            try {
              const b = await readJsonBody(req);
              const initiativeId = String(b.initiativeId || b.initiative_id || '').trim();
              const isPublished = b.isPublished !== false;
              const now = new Date().toISOString();
              const status = isPublished ? 'published' : 'draft';
              const pubFlag = isPublished ? 1 : 0;
              const pubAt = isPublished ? now : '';
              db.prepare('UPDATE generated_synergy_dashboards SET status = ?, is_published = ?, published_at = ?, updated_at = ? WHERE initiative_id = ?')
                .run(status, pubFlag, pubAt, now, initiativeId);
              db.prepare('UPDATE synergy_initiatives_registry SET is_published_to_main = ?, updated_at = ? WHERE id = ?')
                .run(pubFlag, now, initiativeId);
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, initiativeId, status, isPublished, publishedAt: pubAt }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/generated-synergy-dashboards') {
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
                res.end(JSON.stringify({ ok: false, error: 'Missing required fields' }));
                return;
              }
              const existingRow = db.prepare('SELECT * FROM generated_synergy_dashboards WHERE initiative_id = ?').get(initiativeId) as any;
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
              db.prepare(`
                INSERT OR REPLACE INTO generated_synergy_dashboards
                  (initiative_id, domain_id, domain_title, dimension_id, dimension_title, topic_title, accent_color, synergy_prompt, synergy_summary_json, prompt, model_used, ai_engine_mode, internal_table_ids_json, external_table_ids_json, compatibility_score, dashboard_spec_json, source_summary_json, status, is_published, published_at, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE((SELECT created_at FROM generated_synergy_dashboards WHERE initiative_id = ?), ?), ?)
              `).run(
                initiativeId, domainId, domainTitle, dimensionId, dimensionTitle, topicTitle, accentColor,
                effectiveSynergyPrompt, synergySummaryJson, effectivePrompt, modelUsed, aiEngineMode,
                JSON.stringify(internalTableIds), JSON.stringify(externalTableIds),
                compatibilityScore, dashboardSpecJson, sourceSummaryJson, status, isPublished, publishedAt, initiativeId, now, now
              );
              let parsedSpec = null;
              let parsedSummary = null;
              let parsedSource = {};
              try { parsedSpec = dashboardSpecJson ? JSON.parse(dashboardSpecJson) : null; } catch {}
              try { parsedSummary = synergySummaryJson ? JSON.parse(synergySummaryJson) : null; } catch {}
              try { parsedSource = sourceSummaryJson ? JSON.parse(sourceSummaryJson) : {}; } catch {}
              const dashboard = {
                initiativeId, domainId, domainTitle, dimensionId, dimensionTitle, topicTitle, accentColor,
                synergyPrompt: effectiveSynergyPrompt, synergySummary: parsedSummary,
                prompt: effectivePrompt, modelUsed, aiEngineMode, internalTableIds, externalTableIds, compatibilityScore,
                dashboardSpec: parsedSpec, sourceSummary: parsedSource,
                status, isPublished: Boolean(isPublished), publishedAt, createdAt: existingRow?.created_at || now, updatedAt: now
              };
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, initiativeId, dashboard }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          if (req.method === 'DELETE' && pathname === '/api/pilot-sqlite/generated-synergy-dashboards') {
            try {
              const initiativeId = String(urlObj.searchParams.get('initiativeId') || '').trim();
              if (initiativeId) {
                db.prepare('DELETE FROM generated_synergy_dashboards WHERE initiative_id = ?').run(initiativeId);
              }
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, initiativeId }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          // 20. GET / POST / DELETE /api/pilot-sqlite/saved-reports (Report Studio Dev Persistence)
          if (req.method === 'GET' && pathname === '/api/pilot-sqlite/saved-reports') {
            try {
              const reportId = String(urlObj.searchParams.get('id') || '').trim();
              const rows = reportId
                ? db.prepare('SELECT * FROM saved_reports WHERE id = ? ORDER BY updated_at DESC').all(reportId)
                : db.prepare('SELECT * FROM saved_reports ORDER BY updated_at DESC').all();
              const reports = rows.map((r: any) => {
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
              res.end(JSON.stringify({ ok: true, reports }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/saved-reports') {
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

              db.prepare(`
                INSERT OR REPLACE INTO saved_reports
                  (id, title, subtitle, source_page_id, source_domain_title, source_topic_title, user_tier, aspect_ratio, template_id, document_json, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              `).run(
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
              );
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, id, document: documentToStore }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          if (req.method === 'DELETE' && pathname === '/api/pilot-sqlite/saved-reports') {
            try {
              const id = String(urlObj.searchParams.get('id') || '').trim();
              if (id) {
                db.prepare('DELETE FROM saved_reports WHERE id = ?').run(id);
              }
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, id }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          // 20b. Custom Main Synergy Dimensions (Dev SQLite Fallback)
          if (req.method === 'GET' && pathname === '/api/pilot-sqlite/synergy-dimensions') {
            const domainIdFilter = String(urlObj.searchParams.get('domainId') || '').trim();
            const rows: any[] = domainIdFilter
              ? db.prepare('SELECT * FROM synergy_dimensions WHERE domain_id = ? ORDER BY created_at DESC').all(domainIdFilter)
              : db.prepare('SELECT * FROM synergy_dimensions ORDER BY created_at DESC').all();
            res.statusCode = 200;
            res.end(JSON.stringify({
              ok: true,
              dimensions: rows.map((r) => ({
                id: r.id,
                domainId: r.domain_id,
                title: r.title,
                description: r.description || '',
                iconName: r.icon_name || 'Sparkles',
                color: r.color || '#0284c7',
                isCustom: true,
                createdAt: r.created_at,
                updatedAt: r.updated_at
              }))
            }));
            return;
          }

          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/synergy-dimensions') {
            const b = await readJsonBody(req);
            const now = new Date().toISOString();
            const id = String(b.id || `dim_${Date.now().toString().slice(-7)}`).trim();
            const domainId = String(b.domainId || 'moral-index').trim();
            const title = String(b.title || '').trim();
            const description = String(b.description || `หัวข้อหลักสำหรับเชื่อมโยงและชี้ข้อมูล Synergy: ${title}`).trim();
            const iconName = String(b.iconName || 'Sparkles').trim();
            const color = String(b.color || '#0284c7').trim();
            db.prepare(`
              INSERT OR REPLACE INTO synergy_dimensions (id, domain_id, title, description, icon_name, color, created_at, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `).run(id, domainId, title, description, iconName, color, now, now);
            res.statusCode = 200;
            res.end(JSON.stringify({
              ok: true,
              dimension: { id, domainId, title, description, iconName, color, isCustom: true, createdAt: now, updatedAt: now }
            }));
            return;
          }

          if (req.method === 'DELETE' && pathname === '/api/pilot-sqlite/synergy-dimensions') {
            const id = String(urlObj.searchParams.get('id') || '').trim();
            if (id) {
              db.prepare('DELETE FROM synergy_dimensions WHERE id = ?').run(id);
              db.prepare('DELETE FROM synergy_initiatives_registry WHERE dimension_id = ?').run(id);
              db.prepare('DELETE FROM generated_synergy_dashboards WHERE dimension_id = ?').run(id);
            }
            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true, id }));
            return;
          }

          // 21. Agency Open API Keys Management + Live /api/v1/synergy/* Endpoints (Dev Fallback)
          if (req.method === 'GET' && pathname === '/api/pilot-sqlite/agency-api-keys') {
            ensureDefaultAgencyKeysSqlite();
            const rows: any[] = db.prepare('SELECT * FROM agency_api_keys ORDER BY created_at ASC').all();
            res.statusCode = 200;
            res.end(JSON.stringify({
              ok: true,
              agencies: rows.map((r) => ({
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
              }))
            }));
            return;
          }

          if (req.method === 'POST' && pathname === '/api/pilot-sqlite/agency-api-keys/rotate') {
            ensureDefaultAgencyKeysSqlite();
            const b = await readJsonBody(req);
            const agencyCode = String(b.agencyCode || 'chiangrai-culture').trim();
            const prefix = agencyCode === 'chiangrai-culture' ? 'mdc_cri_' : 'mdc_ag_';
            const newKey = `${prefix}${crypto.randomBytes(16).toString('hex')}`;
            const now = new Date().toISOString();
            db.prepare('UPDATE agency_api_keys SET api_key = ?, updated_at = ? WHERE agency_code = ?').run(newKey, now, agencyCode);
            const r: any = db.prepare('SELECT * FROM agency_api_keys WHERE agency_code = ?').get(agencyCode);
            res.statusCode = r ? 200 : 404;
            res.end(JSON.stringify(r ? {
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
              }
            } : { ok: false, error: 'Agency not found' }));
            return;
          }

          if (pathname.startsWith('/api/v1/synergy')) {
            res.setHeader('Access-Control-Allow-Origin', '*');
            res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
            res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-API-Key, Authorization');
            if (req.method === 'OPTIONS') {
              res.statusCode = 204;
              res.end();
              return;
            }
            ensureDefaultAgencyKeysSqlite();
            const headerKey = String(req.headers['x-api-key'] || '').trim();
            const authHeader = String(req.headers['authorization'] || '').trim();
            const bearerKey = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
            const queryKey = String(urlObj.searchParams.get('api_key') || '').trim();
            const providedKey = headerKey || bearerKey || queryKey;
            const agRow: any = providedKey
              ? db.prepare('SELECT * FROM agency_api_keys WHERE api_key = ? AND is_active = 1').get(providedKey)
              : null;
            if (!agRow) {
              res.statusCode = 401;
              res.end(JSON.stringify({ ok: false, status: 401, code: 'INVALID_API_KEY', error: 'Unauthorized: กรุณาระบุ X-API-Key ที่ถูกต้อง' }));
              return;
            }
            const now = new Date().toISOString();
            db.prepare('UPDATE agency_api_keys SET request_count = request_count + 1, last_used_at = ? WHERE agency_code = ?').run(now, agRow.agency_code);
            const agency = { agencyCode: agRow.agency_code, agencyName: agRow.agency_name, province: agRow.province || 'เชียงราย' };
            const provinceParam = String(urlObj.searchParams.get('province') || agency.province || 'เชียงราย').trim();
            const includeRaw = urlObj.searchParams.get('includeRaw') === 'true' || urlObj.searchParams.get('includeRaw') === '1';

            const topics: any[] = flattenCanonicalTopics();
            const cleanPath = pathname.replace(/\/+$/, '');
            if (cleanPath === '/api/v1/synergy/topics') {
              res.statusCode = 200;
              res.end(JSON.stringify({
                ok: true,
                apiVersion: 'v1',
                generatedAt: now,
                agency,
                provinceFilter: provinceParam,
                totalDomains: CANONICAL_SYNERGY_DOMAINS.length,
                totalTopics: topics.length,
                domains: CANONICAL_SYNERGY_DOMAINS.map((d: any) => ({
                  domainId: d.domainId,
                  domainTitle: d.domainTitle,
                  color: d.color,
                  topicCount: d.topics.length,
                  endpoint: `/api/v1/synergy/domains/${encodeURIComponent(d.domainId)}?province=${encodeURIComponent(provinceParam)}`
                })),
                topics: topics.map((t) => ({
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
            if (cleanPath.startsWith('/api/v1/synergy/domains/')) {
              const domainId = cleanPath.slice('/api/v1/synergy/domains/'.length).trim();
              const dom = CANONICAL_SYNERGY_DOMAINS.find((d: any) => d.domainId === domainId);
              if (!dom) {
                res.statusCode = 404;
                res.end(JSON.stringify({ ok: false, status: 404, code: 'DOMAIN_NOT_FOUND', error: `ไม่พบหมวดหมู่ "${domainId}"` }));
                return;
              }
              res.statusCode = 200;
              res.end(JSON.stringify({
                ok: true,
                apiVersion: 'v1',
                generatedAt: now,
                agency,
                provinceFilter: provinceParam,
                domain: { domainId: dom.domainId, domainTitle: dom.domainTitle, description: dom.description, totalTopics: dom.topics.length },
                topics: dom.topics.map((t: any) => ({
                  ...t,
                  provinceHighlight: buildProvinceHighlightForTopic({ ...t, domainId: dom.domainId, domainTitle: dom.domainTitle }, provinceParam),
                  endpoint: `/api/v1/synergy/topics/${encodeURIComponent(t.id)}?province=${encodeURIComponent(provinceParam)}`
                }))
              }));
              return;
            }
            if (cleanPath.startsWith('/api/v1/synergy/topics/')) {
              const initiativeId = cleanPath.slice('/api/v1/synergy/topics/'.length).trim();
              const topic = topics.find((t) => t.id === initiativeId);
              if (!topic) {
                res.statusCode = 404;
                res.end(JSON.stringify({ ok: false, status: 404, code: 'TOPIC_NOT_FOUND', error: `ไม่พบหัวข้อ "${initiativeId}"` }));
                return;
              }
              res.statusCode = 200;
              res.end(JSON.stringify(buildEnrichedTopicApiPayload({
                topic,
                provinceFilter: provinceParam,
                dashboardRecord: null,
                provinceDatasetRows: [],
                includeRaw,
                agency
              })));
              return;
            }
          }

          // 22. MDC Internal Datasets Open REST API (/api/v1/datasets & /api/v1/datasets/:datasetId - Dev Fallback)
          if (pathname.startsWith('/api/v1/datasets')) {
            res.setHeader('Access-Control-Allow-Origin', '*');
            res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
            res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-API-Key, Authorization');
            if (req.method === 'OPTIONS') {
              res.statusCode = 204;
              res.end();
              return;
            }
            if (req.method !== 'GET') {
              res.statusCode = 405;
              res.end(JSON.stringify({ ok: false, status: 405, code: 'METHOD_NOT_ALLOWED', error: 'MDC Internal Datasets Open API รองรับเฉพาะ HTTP GET' }));
              return;
            }
            ensureDefaultAgencyKeysSqlite();
            const headerKey = String(req.headers['x-api-key'] || '').trim();
            const authHeader = String(req.headers['authorization'] || '').trim();
            const bearerKey = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
            const queryKey = String(urlObj.searchParams.get('api_key') || '').trim();
            const providedKey = headerKey || bearerKey || queryKey;
            const agRow: any = providedKey
              ? db.prepare('SELECT * FROM agency_api_keys WHERE api_key = ? AND is_active = 1').get(providedKey)
              : null;
            if (!agRow) {
              res.statusCode = 401;
              res.end(JSON.stringify({ ok: false, status: 401, code: 'INVALID_API_KEY', error: 'Unauthorized: กรุณาระบุ X-API-Key ที่ถูกต้อง' }));
              return;
            }
            const now = new Date().toISOString();
            db.prepare('UPDATE agency_api_keys SET request_count = request_count + 1, last_used_at = ? WHERE agency_code = ?').run(now, agRow.agency_code);
            const agency = { agencyCode: agRow.agency_code, agencyName: agRow.agency_name, province: agRow.province || 'เชียงราย' };
            const provinceParam = String(urlObj.searchParams.get('province') || agency.province || 'เชียงราย').trim();
            const cleanPath = pathname.replace(/\/+$/, '');
            const devCwd = process.cwd();

            if (cleanPath === '/api/v1/datasets') {
              const domainIdFilter = String(urlObj.searchParams.get('domainId') || '').trim();
              const searchQ = String(urlObj.searchParams.get('search') || '').trim().toLowerCase();
              let customMdcTopics: any[] = [];
              let customMdcPoolRows: any[] = [];
              const pgTableRowCounts: Record<string, number> = {};
              try {
                customMdcTopics = db.prepare('SELECT * FROM mdc_core_topics ORDER BY created_at ASC').all();
              } catch {}
              try {
                customMdcPoolRows = db.prepare("SELECT * FROM central_dataset_pool WHERE category = 'mdc_core' ORDER BY updated_at DESC").all();
              } catch {}
              try {
                const cRow: any = db.prepare('SELECT COUNT(*) AS cnt FROM pilot_coffee_groups').get();
                pgTableRowCounts.pilot_coffee_groups = Number(cRow?.cnt || 0);
              } catch {}
              try {
                const rRow: any = db.prepare('SELECT COUNT(*) AS cnt FROM pilot_agency_registrations').get();
                pgTableRowCounts.pilot_agency_registrations = Number(rRow?.cnt || 0);
              } catch {}

              const catalog = buildInternalDatasetsCatalog({
                cwd: devCwd,
                distDir: '',
                provinceParam,
                customMdcTopics,
                customMdcPoolRows,
                pgTableRowCounts
              });
              let filtered = catalog.datasets;
              if (domainIdFilter) {
                filtered = filtered.filter((d: any) => d.domainId === domainIdFilter);
              }
              if (searchQ) {
                filtered = filtered.filter(
                  (d: any) =>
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
                scopeNote: 'เปิดเฉพาะคลังข้อมูลภายในของศูนย์คุณธรรม (4 หมวดหลัก 20 ตาราง + ชุดข้อมูล mdc_core ในคลังกลาง) ไม่รวม external_agency',
                totalDomains: catalog.domains.length,
                totalDatasets: filtered.length,
                domains: catalog.domains,
                datasets: filtered
              }));
              return;
            }

            if (cleanPath.startsWith('/api/v1/datasets/')) {
              const datasetId = cleanPath.slice('/api/v1/datasets/'.length).trim();
              const result = await resolveInternalDatasetPayload({
                datasetId,
                cwd: devCwd,
                distDir: '',
                provinceParam,
                limitParam: urlObj.searchParams.get('limit'),
                offsetParam: urlObj.searchParams.get('offset'),
                searchParam: urlObj.searchParams.get('search') || '',
                formatParam: urlObj.searchParams.get('format') || 'json',
                agency,
                loadPostgresSystemTable: async (tblName: string) => {
                  try {
                    if (tblName === 'pilot_coffee_groups') {
                      return db.prepare('SELECT key, name, theme_color, accent_bg, is_custom, order_index FROM pilot_coffee_groups ORDER BY order_index ASC').all();
                    }
                    if (tblName === 'pilot_agency_registrations') {
                      return db.prepare('SELECT * FROM pilot_agency_registrations ORDER BY created_at DESC').all();
                    }
                  } catch {}
                  return [];
                },
                loadPostgresMdcCoreRow: async (id: string) => {
                  try {
                    return db.prepare("SELECT * FROM central_dataset_pool WHERE id = ? AND category = 'mdc_core' LIMIT 1").get(id) || null;
                  } catch {
                    return null;
                  }
                }
              });

              if (!result) {
                res.statusCode = 404;
                res.end(JSON.stringify({
                  ok: false,
                  status: 404,
                  code: 'DATASET_NOT_FOUND',
                  error: `ไม่พบชุดข้อมูลภายในศูนย์คุณธรรมรหัส "${datasetId}"`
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
          }

          res.statusCode = 404;
          res.end(JSON.stringify({ ok: false, error: 'Endpoint not found' }));
        } catch (err: any) {
          console.error('SQLite middleware error:', err);
          res.statusCode = 500;
          res.end(JSON.stringify({ ok: false, error: String(err?.message || err) }));
        }
      });
    }
  };
}

// https://vite.dev/config/
// Set VITE_API_PROXY_TARGET (e.g. http://localhost:3000) to proxy all /api/* requests directly to server.mjs (PostgreSQL DB-MDC).
// When unset, offline local dev falls back to the built-in dev middleware so `npm run dev` works without a local PostgreSQL instance.
const apiProxyTarget = (process.env.VITE_API_PROXY_TARGET || '').trim();

export default defineConfig({
  plugins: apiProxyTarget ? [react()] : [react(), createPilotSqlitePlugin()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: false,
    ...(apiProxyTarget
      ? {
          proxy: {
            '/api': {
              target: apiProxyTarget,
              changeOrigin: true
            }
          }
        }
      : {}),
    watch: {
      ignored: [
        '**/dist/**',
        '**/*.zip',
        '**/dev_server.log',
        '**/data/**',
        '**/*.sqlite*',
        '**/dist_temp/**'
      ]
    }
  }
});
