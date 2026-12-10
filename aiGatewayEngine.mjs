import crypto from 'node:crypto';

export const PROVIDER_PRESETS = {
  openrouter: {
    id: 'openrouter',
    label: 'OpenRouter (Multi-Model Aggregator)',
    baseUrl: 'https://openrouter.ai/api/v1/chat/completions',
    supportsZdrHeader: true,
    noTrainingPolicyUrl: 'https://openrouter.ai/docs/features/privacy-and-logging'
  },
  openai: {
    id: 'openai',
    label: 'OpenAI API Direct (Zero-Training API Terms)',
    baseUrl: 'https://api.openai.com/v1/chat/completions',
    supportsZdrHeader: false,
    noTrainingPolicyUrl: 'https://openai.com/enterprise-privacy/'
  },
  azure_openai: {
    id: 'azure_openai',
    label: 'Microsoft Azure OpenAI Service',
    baseUrl: '',
    supportsZdrHeader: false,
    noTrainingPolicyUrl: 'https://learn.microsoft.com/en-us/legal/cognitive-services/openai/data-privacy'
  },
  google_gemini: {
    id: 'google_gemini',
    label: 'Google Gemini API (Paid Tier Zero-Training)',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    supportsZdrHeader: false,
    noTrainingPolicyUrl: 'https://ai.google.dev/gemini-api/terms'
  },
  custom_openai_compatible: {
    id: 'custom_openai_compatible',
    label: 'Self-Hosted / On-Premise OpenAI-Compatible (vLLM / Ollama / ThaiLLM)',
    baseUrl: 'http://localhost:11434/v1/chat/completions',
    supportsZdrHeader: false,
    noTrainingPolicyUrl: 'https://synergy.addpay.in.th/#on-premise-privacy'
  }
};

export const AI_GOVERNANCE_DDL_PG = `
  CREATE TABLE IF NOT EXISTS ai_provider_config (
    id TEXT PRIMARY KEY,
    active_provider TEXT NOT NULL DEFAULT 'openrouter',
    base_url TEXT DEFAULT 'https://openrouter.ai/api/v1/chat/completions',
    api_keys_pool TEXT DEFAULT '',
    azure_deployment TEXT DEFAULT '',
    azure_api_version TEXT DEFAULT '2024-08-01-preview',
    fast_model TEXT NOT NULL DEFAULT 'google/gemini-2.0-flash-001',
    standard_model TEXT NOT NULL DEFAULT 'openai/gpt-4o-mini',
    reasoning_model TEXT NOT NULL DEFAULT 'anthropic/claude-3.5-sonnet',
    enforce_no_training INTEGER NOT NULL DEFAULT 1,
    zdr_enabled INTEGER NOT NULL DEFAULT 1,
    cache_enabled INTEGER NOT NULL DEFAULT 1,
    cache_ttl_seconds INTEGER NOT NULL DEFAULT 3600,
    updated_by TEXT DEFAULT 'system',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ai_agents (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    role_title TEXT NOT NULL,
    description TEXT DEFAULT '',
    system_prompt TEXT NOT NULL,
    model_tier TEXT NOT NULL DEFAULT 'standard',
    allowed_tools_json TEXT NOT NULL DEFAULT '[]',
    allowed_datasets_json TEXT NOT NULL DEFAULT '["*"]',
    require_hitl INTEGER NOT NULL DEFAULT 1,
    sensitivity_level TEXT NOT NULL DEFAULT 'medium',
    schedule_cron TEXT DEFAULT '',
    max_steps INTEGER NOT NULL DEFAULT 4,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT DEFAULT 'system'
  );

  CREATE TABLE IF NOT EXISTS agent_runs (
    id TEXT PRIMARY KEY,
    trace_id TEXT NOT NULL,
    agent_id TEXT NOT NULL,
    agent_name TEXT DEFAULT '',
    trigger_type TEXT NOT NULL DEFAULT 'manual',
    actor_id TEXT DEFAULT 'admin',
    goal_prompt TEXT NOT NULL,
    plan_json TEXT DEFAULT '[]',
    tool_calls_json TEXT DEFAULT '[]',
    reasoning_steps_json TEXT DEFAULT '[]',
    data_sources_json TEXT DEFAULT '[]',
    final_output_json TEXT DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'completed',
    hitl_item_id TEXT DEFAULT '',
    model_used TEXT DEFAULT '',
    provider_used TEXT DEFAULT '',
    prompt_tokens INTEGER DEFAULT 0,
    completion_tokens INTEGER DEFAULT 0,
    cache_hit INTEGER DEFAULT 0,
    no_training_enforced INTEGER DEFAULT 1,
    duration_ms INTEGER DEFAULT 0,
    error_message TEXT DEFAULT '',
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_agent_runs_created ON agent_runs (created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_agent_runs_agent ON agent_runs (agent_id, created_at DESC);

  CREATE TABLE IF NOT EXISTS hitl_approval_queue (
    id TEXT PRIMARY KEY,
    run_id TEXT DEFAULT '',
    trace_id TEXT DEFAULT '',
    agent_id TEXT NOT NULL,
    agent_name TEXT DEFAULT '',
    task_type TEXT NOT NULL DEFAULT 'analysis_publish',
    sensitivity_level TEXT NOT NULL DEFAULT 'high',
    title TEXT NOT NULL,
    target_scope TEXT DEFAULT 'public_dashboard',
    ai_output_json TEXT NOT NULL DEFAULT '{}',
    edited_output_json TEXT DEFAULT NULL,
    reasoning_summary TEXT DEFAULT '',
    data_sources_json TEXT DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'pending_approval',
    submitted_by TEXT DEFAULT 'agentic_ai',
    reviewer_id TEXT DEFAULT '',
    reviewer_name TEXT DEFAULT '',
    reviewer_notes TEXT DEFAULT '',
    reviewed_at TEXT DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_hitl_status_created ON hitl_approval_queue (status, created_at DESC);

  CREATE TABLE IF NOT EXISTS ai_token_budgets (
    month_key TEXT PRIMARY KEY,
    monthly_token_limit BIGINT NOT NULL DEFAULT 30000000,
    alert_threshold_pct INTEGER NOT NULL DEFAULT 80,
    per_user_rpm_limit INTEGER NOT NULL DEFAULT 20,
    per_user_hourly_token_limit INTEGER NOT NULL DEFAULT 250000,
    assumptions_json TEXT NOT NULL DEFAULT '{}',
    alert_80_sent_at TEXT DEFAULT '',
    forecast_15d_alert_sent_at TEXT DEFAULT '',
    updated_by TEXT DEFAULT 'system',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ai_response_cache (
    cache_key TEXT PRIMARY KEY,
    provider TEXT NOT NULL,
    model TEXT NOT NULL,
    response_json TEXT NOT NULL,
    prompt_tokens INTEGER DEFAULT 0,
    completion_tokens INTEGER DEFAULT 0,
    tokens_saved BIGINT DEFAULT 0,
    hit_count INTEGER DEFAULT 0,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_ai_cache_expires ON ai_response_cache (expires_at);

  CREATE TABLE IF NOT EXISTS nlp_social_signals (
    id TEXT PRIMARY KEY,
    source_type TEXT NOT NULL DEFAULT 'complaint',
    source_name TEXT DEFAULT '',
    source_url TEXT DEFAULT '',
    province TEXT DEFAULT 'ภาพรวมประเทศ',
    virtue_dimension TEXT DEFAULT 'สุจริต',
    raw_text TEXT NOT NULL,
    summary_th TEXT DEFAULT '',
    sentiment TEXT NOT NULL DEFAULT 'neutral',
    sentiment_score REAL DEFAULT 0.5,
    severity_level INTEGER NOT NULL DEFAULT 2,
    satisfaction_score REAL DEFAULT 60,
    keywords_json TEXT DEFAULT '[]',
    reasoning_text TEXT DEFAULT '',
    approval_status TEXT NOT NULL DEFAULT 'approved',
    hitl_item_id TEXT DEFAULT '',
    agent_run_id TEXT DEFAULT '',
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_nlp_signals_created ON nlp_social_signals (created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_nlp_signals_sentiment ON nlp_social_signals (sentiment, severity_level);
`;

export const AI_GOVERNANCE_DDL_SQLITE = AI_GOVERNANCE_DDL_PG.replace(/\bBIGINT\b/g, 'INTEGER');

export const DEFAULT_TOKEN_ASSUMPTIONS = {
  estimatedMonthlyUsers: 1200,
  avgRequestsPerUserPerMonth: 8,
  avgPromptTokensPerRequest: 1800,
  avgCompletionTokensPerRequest: 900,
  scheduledAgentRunsPerMonth: 180,
  safetyBufferPercent: 20,
  primaryModels: 'Gemini 2.0 Flash (Fast), GPT-4o-mini (Standard), Claude 3.5 Sonnet (Reasoning)',
  estimatedCostNote: 'อยู่ภายใต้ความรับผิดชอบของผู้ให้บริการตลอดระยะเวลาโครงการ'
};

function currentMonthKey(date = new Date()) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function maskKey(k = '') {
  const s = String(k || '').trim();
  if (!s) return '';
  if (s.length <= 12) return s.slice(0, 4) + '***';
  return `${s.slice(0, 8)}...${s.slice(-4)}`;
}

function parseKeyPool(raw = '') {
  return String(raw || '')
    .split(/[\r\n,;]+/)
    .map((s) => s.trim().replace(/^Bearer\s+/i, '').trim())
    .filter(Boolean);
}

export function createAiGatewayEngine({
  getPgPool,
  sqliteDb,
  platformLogEngine,
  sendAdminAlertNotification
}) {
  const isPg = () => Boolean(typeof getPgPool === 'function' && getPgPool());

  // Per-user sliding-window rate limiter state (in-memory)
  const userRpmWindows = new Map(); // actorId -> number[] (timestamps ms within 60s)
  const userHourlyTokens = new Map(); // actorId -> Array<{ ts: number, tokens: number }>
  let keyRotationIdx = 0;

  async function dbQueryAll(pgSql, pgParams, sqliteSql, sqliteParams) {
    const pg = isPg() ? getPgPool() : null;
    if (pg) {
      return (await pg.query(pgSql, pgParams)).rows;
    }
    return sqliteDb.prepare(sqliteSql).all(...sqliteParams);
  }

  async function dbQueryOne(pgSql, pgParams, sqliteSql, sqliteParams) {
    const rows = await dbQueryAll(pgSql, pgParams, sqliteSql, sqliteParams);
    return rows[0] || null;
  }

  async function dbExec(pgSql, pgParams, sqliteSql, sqliteParams) {
    const pg = isPg() ? getPgPool() : null;
    if (pg) {
      await pg.query(pgSql, pgParams);
      return;
    }
    sqliteDb.prepare(sqliteSql).run(...sqliteParams);
  }

  async function seedDefaults() {
    const now = new Date().toISOString();
    const mKey = currentMonthKey();

    // Try to seed OpenRouter key from existing pilot_ai_config if present
    let existingKeys = '';
    try {
      const legacy = await dbQueryOne(
        "SELECT openrouter_api_key FROM pilot_ai_config WHERE id = 'default' LIMIT 1",
        [],
        "SELECT openrouter_api_key FROM pilot_ai_config WHERE id = 'default' LIMIT 1",
        []
      );
      if (legacy?.openrouter_api_key) existingKeys = String(legacy.openrouter_api_key);
    } catch {}

    await dbExec(
      `INSERT INTO ai_provider_config
        (id, active_provider, base_url, api_keys_pool, fast_model, standard_model, reasoning_model,
         enforce_no_training, zdr_enabled, cache_enabled, cache_ttl_seconds, updated_by, updated_at)
       VALUES ('default', 'openrouter', 'https://openrouter.ai/api/v1/chat/completions', $1,
         'google/gemini-2.0-flash-001', 'openai/gpt-4o-mini', 'anthropic/claude-3.5-sonnet',
         1, 1, 1, 3600, 'system', $2)
       ON CONFLICT (id) DO NOTHING`,
      [existingKeys, now],
      `INSERT OR IGNORE INTO ai_provider_config
        (id, active_provider, base_url, api_keys_pool, fast_model, standard_model, reasoning_model,
         enforce_no_training, zdr_enabled, cache_enabled, cache_ttl_seconds, updated_by, updated_at)
       VALUES ('default', 'openrouter', 'https://openrouter.ai/api/v1/chat/completions', ?,
         'google/gemini-2.0-flash-001', 'openai/gpt-4o-mini', 'anthropic/claude-3.5-sonnet',
         1, 1, 1, 3600, 'system', ?)`,
      [existingKeys, now]
    );

    await dbExec(
      `INSERT INTO ai_token_budgets
        (month_key, monthly_token_limit, alert_threshold_pct, per_user_rpm_limit,
         per_user_hourly_token_limit, assumptions_json, updated_by, updated_at)
       VALUES ($1, 30000000, 80, 20, 250000, $2, 'system', $3)
       ON CONFLICT (month_key) DO NOTHING`,
      [mKey, JSON.stringify(DEFAULT_TOKEN_ASSUMPTIONS), now],
      `INSERT OR IGNORE INTO ai_token_budgets
        (month_key, monthly_token_limit, alert_threshold_pct, per_user_rpm_limit,
         per_user_hourly_token_limit, assumptions_json, updated_by, updated_at)
       VALUES (?, 30000000, 80, 20, 250000, ?, 'system', ?)`,
      [mKey, JSON.stringify(DEFAULT_TOKEN_ASSUMPTIONS), now]
    );
  }

  async function getProviderConfig(includeRawKeys = false) {
    let row = await dbQueryOne(
      "SELECT * FROM ai_provider_config WHERE id = 'default' LIMIT 1",
      [],
      "SELECT * FROM ai_provider_config WHERE id = 'default' LIMIT 1",
      []
    );
    if (!row) {
      await seedDefaults();
      row = await dbQueryOne(
        "SELECT * FROM ai_provider_config WHERE id = 'default' LIMIT 1",
        [],
        "SELECT * FROM ai_provider_config WHERE id = 'default' LIMIT 1",
        []
      );
    }

    // Fallback to legacy pilot_ai_config key pool if ai_provider_config has empty keys
    let keyPoolRaw = row?.api_keys_pool || '';
    if (!keyPoolRaw.trim()) {
      try {
        const legacy = await dbQueryOne(
          "SELECT openrouter_api_key FROM pilot_ai_config WHERE id = 'default' LIMIT 1",
          [],
          "SELECT openrouter_api_key FROM pilot_ai_config WHERE id = 'default' LIMIT 1",
          []
        );
        if (legacy?.openrouter_api_key) keyPoolRaw = String(legacy.openrouter_api_key);
      } catch {}
    }

    const keys = parseKeyPool(keyPoolRaw);
    const out = {
      id: 'default',
      activeProvider: row?.active_provider || 'openrouter',
      baseUrl: row?.base_url || PROVIDER_PRESETS.openrouter.baseUrl,
      azureDeployment: row?.azure_deployment || '',
      azureApiVersion: row?.azure_api_version || '2024-08-01-preview',
      fastModel: row?.fast_model || 'google/gemini-2.0-flash-001',
      standardModel: row?.standard_model || 'openai/gpt-4o-mini',
      reasoningModel: row?.reasoning_model || 'anthropic/claude-3.5-sonnet',
      enforceNoTraining: Boolean(row?.enforce_no_training ?? 1),
      zdrEnabled: Boolean(row?.zdr_enabled ?? 1),
      cacheEnabled: Boolean(row?.cache_enabled ?? 1),
      cacheTtlSeconds: Number(row?.cache_ttl_seconds ?? 3600),
      keyCount: keys.length,
      maskedKeys: keys.map((k, idx) => ({ slot: idx + 1, masked: maskKey(k) })),
      updatedBy: row?.updated_by || 'system',
      updatedAt: row?.updated_at || '',
      presets: PROVIDER_PRESETS
    };
    if (includeRawKeys) {
      out._rawKeys = keys;
    }
    return out;
  }

  async function saveProviderConfig(body = {}, actorId = 'admin') {
    const current = await getProviderConfig(true);
    const now = new Date().toISOString();
    const activeProvider = PROVIDER_PRESETS[body.activeProvider]
      ? body.activeProvider
      : current.activeProvider;
    const preset = PROVIDER_PRESETS[activeProvider];
    const baseUrl =
      typeof body.baseUrl === 'string' && body.baseUrl.trim()
        ? body.baseUrl.trim()
        : preset.baseUrl || current.baseUrl;
    const apiKeysPool =
      typeof body.apiKeysPool === 'string' && body.apiKeysPool.trim()
        ? body.apiKeysPool.trim()
        : current._rawKeys.join('\n');
    const fastModel = String(body.fastModel || current.fastModel).trim();
    const standardModel = String(body.standardModel || current.standardModel).trim();
    const reasoningModel = String(body.reasoningModel || current.reasoningModel).trim();
    const azureDeployment = String(body.azureDeployment ?? current.azureDeployment).trim();
    const azureApiVersion = String(body.azureApiVersion ?? current.azureApiVersion).trim();
    const enforceNoTraining = body.enforceNoTraining !== undefined ? (body.enforceNoTraining ? 1 : 0) : (current.enforceNoTraining ? 1 : 0);
    const zdrEnabled = body.zdrEnabled !== undefined ? (body.zdrEnabled ? 1 : 0) : (current.zdrEnabled ? 1 : 0);
    const cacheEnabled = body.cacheEnabled !== undefined ? (body.cacheEnabled ? 1 : 0) : (current.cacheEnabled ? 1 : 0);
    const cacheTtlSeconds = Math.max(60, Math.min(86400 * 7, Number(body.cacheTtlSeconds ?? current.cacheTtlSeconds) || 3600));

    await dbExec(
      `INSERT INTO ai_provider_config
        (id, active_provider, base_url, api_keys_pool, azure_deployment, azure_api_version,
         fast_model, standard_model, reasoning_model, enforce_no_training, zdr_enabled,
         cache_enabled, cache_ttl_seconds, updated_by, updated_at)
       VALUES ('default', $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       ON CONFLICT (id) DO UPDATE SET
         active_provider = EXCLUDED.active_provider,
         base_url = EXCLUDED.base_url,
         api_keys_pool = EXCLUDED.api_keys_pool,
         azure_deployment = EXCLUDED.azure_deployment,
         azure_api_version = EXCLUDED.azure_api_version,
         fast_model = EXCLUDED.fast_model,
         standard_model = EXCLUDED.standard_model,
         reasoning_model = EXCLUDED.reasoning_model,
         enforce_no_training = EXCLUDED.enforce_no_training,
         zdr_enabled = EXCLUDED.zdr_enabled,
         cache_enabled = EXCLUDED.cache_enabled,
         cache_ttl_seconds = EXCLUDED.cache_ttl_seconds,
         updated_by = EXCLUDED.updated_by,
         updated_at = EXCLUDED.updated_at`,
      [
        activeProvider, baseUrl, apiKeysPool, azureDeployment, azureApiVersion,
        fastModel, standardModel, reasoningModel, enforceNoTraining, zdrEnabled,
        cacheEnabled, cacheTtlSeconds, actorId, now
      ],
      `INSERT INTO ai_provider_config
        (id, active_provider, base_url, api_keys_pool, azure_deployment, azure_api_version,
         fast_model, standard_model, reasoning_model, enforce_no_training, zdr_enabled,
         cache_enabled, cache_ttl_seconds, updated_by, updated_at)
       VALUES ('default', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         active_provider = excluded.active_provider,
         base_url = excluded.base_url,
         api_keys_pool = excluded.api_keys_pool,
         azure_deployment = excluded.azure_deployment,
         azure_api_version = excluded.azure_api_version,
         fast_model = excluded.fast_model,
         standard_model = excluded.standard_model,
         reasoning_model = excluded.reasoning_model,
         enforce_no_training = excluded.enforce_no_training,
         zdr_enabled = excluded.zdr_enabled,
         cache_enabled = excluded.cache_enabled,
         cache_ttl_seconds = excluded.cache_ttl_seconds,
         updated_by = excluded.updated_by,
         updated_at = excluded.updated_at`,
      [
        activeProvider, baseUrl, apiKeysPool, azureDeployment, azureApiVersion,
        fastModel, standardModel, reasoningModel, enforceNoTraining, zdrEnabled,
        cacheEnabled, cacheTtlSeconds, actorId, now
      ]
    );

    platformLogEngine?.enqueue({
      category: 'audit',
      level: 'INFO',
      action: 'AI_PROVIDER_CONFIG_UPDATED',
      message: `อัปเดตการตั้งค่า AI Provider → ${activeProvider} (Fast: ${fastModel}, Std: ${standardModel}, Reasoning: ${reasoningModel}, No-Training: ${Boolean(enforceNoTraining)})`,
      actor_id: actorId,
      actor_role: 'admin',
      metadata: { activeProvider, fastModel, standardModel, reasoningModel, enforceNoTraining: Boolean(enforceNoTraining), zdrEnabled: Boolean(zdrEnabled), cacheEnabled: Boolean(cacheEnabled) }
    });

    return getProviderConfig(false);
  }

  async function getMonthlyBudget(mKey = currentMonthKey()) {
    let row = await dbQueryOne(
      'SELECT * FROM ai_token_budgets WHERE month_key = $1',
      [mKey],
      'SELECT * FROM ai_token_budgets WHERE month_key = ?',
      [mKey]
    );
    if (!row) {
      const now = new Date().toISOString();
      await dbExec(
        `INSERT INTO ai_token_budgets
          (month_key, monthly_token_limit, alert_threshold_pct, per_user_rpm_limit,
           per_user_hourly_token_limit, assumptions_json, updated_by, updated_at)
         VALUES ($1, 30000000, 80, 20, 250000, $2, 'system', $3)
         ON CONFLICT (month_key) DO NOTHING`,
        [mKey, JSON.stringify(DEFAULT_TOKEN_ASSUMPTIONS), now],
        `INSERT OR IGNORE INTO ai_token_budgets
          (month_key, monthly_token_limit, alert_threshold_pct, per_user_rpm_limit,
           per_user_hourly_token_limit, assumptions_json, updated_by, updated_at)
         VALUES (?, 30000000, 80, 20, 250000, ?, 'system', ?)`,
        [mKey, JSON.stringify(DEFAULT_TOKEN_ASSUMPTIONS), now]
      );
      row = await dbQueryOne(
        'SELECT * FROM ai_token_budgets WHERE month_key = $1',
        [mKey],
        'SELECT * FROM ai_token_budgets WHERE month_key = ?',
        [mKey]
      );
    }

    let assumptions = { ...DEFAULT_TOKEN_ASSUMPTIONS };
    try {
      if (row?.assumptions_json) assumptions = { ...assumptions, ...JSON.parse(row.assumptions_json) };
      if (typeof assumptions.estimatedCostNote === 'string' && /\bTOR\b/i.test(assumptions.estimatedCostNote)) {
        assumptions.estimatedCostNote = DEFAULT_TOKEN_ASSUMPTIONS.estimatedCostNote;
      }
    } catch {}

    return {
      monthKey: mKey,
      monthlyTokenLimit: Number(row?.monthly_token_limit || 30000000),
      alertThresholdPct: Number(row?.alert_threshold_pct || 80),
      perUserRpmLimit: Number(row?.per_user_rpm_limit || 20),
      perUserHourlyTokenLimit: Number(row?.per_user_hourly_token_limit || 250000),
      assumptions,
      alert80SentAt: row?.alert_80_sent_at || '',
      forecast15dAlertSentAt: row?.forecast_15d_alert_sent_at || '',
      updatedBy: row?.updated_by || 'system',
      updatedAt: row?.updated_at || ''
    };
  }

  async function getTokenQuotaSummary(mKey = currentMonthKey()) {
    const budget = await getMonthlyBudget(mKey);
    const monthStart = `${mKey}-01T00:00:00.000Z`;
    const [yr, mo] = mKey.split('-').map(Number);
    const nextMonthDate = new Date(Date.UTC(yr, mo, 1));
    const monthEnd = nextMonthDate.toISOString();
    const daysInMonth = new Date(Date.UTC(yr, mo, 0)).getUTCDate();
    const today = new Date();
    const elapsedDays =
      mKey === currentMonthKey(today) ? Math.max(1, today.getUTCDate()) : daysInMonth;

    // Query AI usage from platform_logs for this month
    const usageRow = await dbQueryOne(
      `SELECT
         COUNT(*)::int AS total_calls,
         COALESCE(SUM(COALESCE(ai_prompt_tokens, 0)), 0)::bigint AS prompt_tokens,
         COALESCE(SUM(COALESCE(ai_completion_tokens, 0)), 0)::bigint AS completion_tokens
       FROM platform_logs
       WHERE category = 'ai' AND created_at >= $1 AND created_at < $2`,
      [monthStart, monthEnd],
      `SELECT
         COUNT(*) AS total_calls,
         COALESCE(SUM(COALESCE(ai_prompt_tokens, 0)), 0) AS prompt_tokens,
         COALESCE(SUM(COALESCE(ai_completion_tokens, 0)), 0) AS completion_tokens
       FROM platform_logs
       WHERE category = 'ai' AND created_at >= ? AND created_at < ?`,
      [monthStart, monthEnd]
    );

    const byModelRows = await dbQueryAll(
      `SELECT
         COALESCE(NULLIF(ai_model, ''), 'unknown') AS model,
         COUNT(*)::int AS calls,
         COALESCE(SUM(COALESCE(ai_prompt_tokens, 0) + COALESCE(ai_completion_tokens, 0)), 0)::bigint AS total_tokens
       FROM platform_logs
       WHERE category = 'ai' AND created_at >= $1 AND created_at < $2
       GROUP BY COALESCE(NULLIF(ai_model, ''), 'unknown')
       ORDER BY total_tokens DESC
       LIMIT 10`,
      [monthStart, monthEnd],
      `SELECT
         COALESCE(NULLIF(ai_model, ''), 'unknown') AS model,
         COUNT(*) AS calls,
         COALESCE(SUM(COALESCE(ai_prompt_tokens, 0) + COALESCE(ai_completion_tokens, 0)), 0) AS total_tokens
       FROM platform_logs
       WHERE category = 'ai' AND created_at >= ? AND created_at < ?
       GROUP BY COALESCE(NULLIF(ai_model, ''), 'unknown')
       ORDER BY total_tokens DESC
       LIMIT 10`,
      [monthStart, monthEnd]
    );

    const byActorRows = await dbQueryAll(
      `SELECT
         actor_id,
         COUNT(*)::int AS calls,
         COALESCE(SUM(COALESCE(ai_prompt_tokens, 0) + COALESCE(ai_completion_tokens, 0)), 0)::bigint AS total_tokens
       FROM platform_logs
       WHERE category = 'ai' AND created_at >= $1 AND created_at < $2
       GROUP BY actor_id
       ORDER BY total_tokens DESC
       LIMIT 10`,
      [monthStart, monthEnd],
      `SELECT
         actor_id,
         COUNT(*) AS calls,
         COALESCE(SUM(COALESCE(ai_prompt_tokens, 0) + COALESCE(ai_completion_tokens, 0)), 0) AS total_tokens
       FROM platform_logs
       WHERE category = 'ai' AND created_at >= ? AND created_at < ?
       GROUP BY actor_id
       ORDER BY total_tokens DESC
       LIMIT 10`,
      [monthStart, monthEnd]
    );

    const cacheRow = await dbQueryOne(
      `SELECT
         COUNT(*)::int AS cached_entries,
         COALESCE(SUM(hit_count), 0)::bigint AS total_hits,
         COALESCE(SUM(tokens_saved), 0)::bigint AS tokens_saved
       FROM ai_response_cache`,
      [],
      `SELECT
         COUNT(*) AS cached_entries,
         COALESCE(SUM(hit_count), 0) AS total_hits,
         COALESCE(SUM(tokens_saved), 0) AS tokens_saved
       FROM ai_response_cache`,
      []
    );

    const promptTokens = Number(usageRow?.prompt_tokens || 0);
    const completionTokens = Number(usageRow?.completion_tokens || 0);
    const usedTokens = promptTokens + completionTokens;
    const totalCalls = Number(usageRow?.total_calls || 0);
    const usagePct =
      budget.monthlyTokenLimit > 0
        ? Number(((usedTokens / budget.monthlyTokenLimit) * 100).toFixed(2))
        : 0;
    const remainingTokens = Math.max(0, budget.monthlyTokenLimit - usedTokens);
    const dailyBurnRate = Math.round(usedTokens / elapsedDays);
    const projectedMonthEndTokens = dailyBurnRate * daysInMonth;
    const projectedDaysRemaining =
      dailyBurnRate > 0 ? Math.floor(remainingTokens / dailyBurnRate) : 999;

    const alert80Triggered = usagePct >= budget.alertThresholdPct;
    const needs15DayNotice =
      (dailyBurnRate > 0 && projectedDaysRemaining <= 15 && remainingTokens < budget.monthlyTokenLimit) ||
      projectedMonthEndTokens > budget.monthlyTokenLimit;

    return {
      budget,
      usage: {
        monthKey: mKey,
        totalCalls,
        promptTokens,
        completionTokens,
        usedTokens,
        remainingTokens,
        usagePct,
        elapsedDays,
        daysInMonth,
        dailyBurnRate,
        projectedMonthEndTokens,
        projectedDaysRemaining: projectedDaysRemaining >= 999 ? null : projectedDaysRemaining,
        alert80Triggered,
        needs15DayNotice
      },
      cache: {
        cachedEntries: Number(cacheRow?.cached_entries || 0),
        totalHits: Number(cacheRow?.total_hits || 0),
        tokensSaved: Number(cacheRow?.tokens_saved || 0),
        hitRatePct:
          totalCalls + Number(cacheRow?.total_hits || 0) > 0
            ? Number(
                ((Number(cacheRow?.total_hits || 0) / (totalCalls + Number(cacheRow?.total_hits || 0))) * 100).toFixed(1)
              )
            : 0
      },
      byModel: byModelRows.map((r) => ({
        model: r.model,
        calls: Number(r.calls || 0),
        totalTokens: Number(r.total_tokens || 0)
      })),
      byActor: byActorRows.map((r) => ({
        actorId: r.actor_id || 'anonymous',
        calls: Number(r.calls || 0),
        totalTokens: Number(r.total_tokens || 0)
      }))
    };
  }

  async function saveMonthlyBudget(body = {}, actorId = 'admin') {
    const mKey = String(body.monthKey || currentMonthKey()).trim();
    const cur = await getMonthlyBudget(mKey);
    const now = new Date().toISOString();
    const monthlyTokenLimit = Math.max(100000, Number(body.monthlyTokenLimit ?? cur.monthlyTokenLimit) || 30000000);
    const alertThresholdPct = Math.max(50, Math.min(99, Number(body.alertThresholdPct ?? cur.alertThresholdPct) || 80));
    const perUserRpmLimit = Math.max(2, Math.min(300, Number(body.perUserRpmLimit ?? cur.perUserRpmLimit) || 20));
    const perUserHourlyTokenLimit = Math.max(
      10000,
      Number(body.perUserHourlyTokenLimit ?? cur.perUserHourlyTokenLimit) || 250000
    );
    const assumptions =
      body.assumptions && typeof body.assumptions === 'object'
        ? { ...cur.assumptions, ...body.assumptions }
        : cur.assumptions;

    await dbExec(
      `INSERT INTO ai_token_budgets
        (month_key, monthly_token_limit, alert_threshold_pct, per_user_rpm_limit,
         per_user_hourly_token_limit, assumptions_json, updated_by, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (month_key) DO UPDATE SET
         monthly_token_limit = EXCLUDED.monthly_token_limit,
         alert_threshold_pct = EXCLUDED.alert_threshold_pct,
         per_user_rpm_limit = EXCLUDED.per_user_rpm_limit,
         per_user_hourly_token_limit = EXCLUDED.per_user_hourly_token_limit,
         assumptions_json = EXCLUDED.assumptions_json,
         updated_by = EXCLUDED.updated_by,
         updated_at = EXCLUDED.updated_at`,
      [mKey, monthlyTokenLimit, alertThresholdPct, perUserRpmLimit, perUserHourlyTokenLimit, JSON.stringify(assumptions), actorId, now],
      `INSERT INTO ai_token_budgets
        (month_key, monthly_token_limit, alert_threshold_pct, per_user_rpm_limit,
         per_user_hourly_token_limit, assumptions_json, updated_by, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(month_key) DO UPDATE SET
         monthly_token_limit = excluded.monthly_token_limit,
         alert_threshold_pct = excluded.alert_threshold_pct,
         per_user_rpm_limit = excluded.per_user_rpm_limit,
         per_user_hourly_token_limit = excluded.per_user_hourly_token_limit,
         assumptions_json = excluded.assumptions_json,
         updated_by = excluded.updated_by,
         updated_at = excluded.updated_at`,
      [mKey, monthlyTokenLimit, alertThresholdPct, perUserRpmLimit, perUserHourlyTokenLimit, JSON.stringify(assumptions), actorId, now]
    );

    platformLogEngine?.enqueue({
      category: 'audit',
      level: 'INFO',
      action: 'TOKEN_QUOTA_UPDATED',
      message: `อัปเดตโควตา Token เดือน ${mKey}: ${monthlyTokenLimit.toLocaleString()} tokens/เดือน (แจ้งเตือนที่ ${alertThresholdPct}%, Rate Limit ${perUserRpmLimit} req/min)`,
      actor_id: actorId,
      actor_role: 'admin',
      metadata: { monthKey: mKey, monthlyTokenLimit, alertThresholdPct, perUserRpmLimit, perUserHourlyTokenLimit }
    });

    return getTokenQuotaSummary(mKey);
  }

  async function evaluateAndFireQuotaAlerts(mKey = currentMonthKey()) {
    const summary = await getTokenQuotaSummary(mKey);
    const now = new Date().toISOString();

    if (summary.usage.alert80Triggered && !summary.budget.alert80SentAt) {
      await dbExec(
        'UPDATE ai_token_budgets SET alert_80_sent_at = $1 WHERE month_key = $2',
        [now, mKey],
        'UPDATE ai_token_budgets SET alert_80_sent_at = ? WHERE month_key = ?',
        [now, mKey]
      );
      platformLogEngine?.enqueue({
        category: 'ai',
        level: 'WARN',
        action: 'TOKEN_QUOTA_80PCT_ALERT',
        message: `⚠️ แจ้งเตือนโควตา Token เดือน ${mKey} ถึง ${summary.usage.usagePct}% (${summary.usage.usedTokens.toLocaleString()} / ${summary.budget.monthlyTokenLimit.toLocaleString()} tokens) — แนะนำเปิดโหมด Fast Model Routing และเพิ่ม Cache TTL`,
        actor_id: 'system',
        actor_role: 'system',
        metadata: summary.usage
      });
      if (typeof sendAdminAlertNotification === 'function') {
        void sendAdminAlertNotification(
          `⚠️ [MDC AI Quota Alert] การใช้ Token ถึง ${summary.usage.usagePct}% ของโควตาเดือน ${mKey}`,
          `ใช้ไปแล้ว: ${summary.usage.usedTokens.toLocaleString()} / ${summary.budget.monthlyTokenLimit.toLocaleString()} tokens\nแนวทางแนะนำ: ปรับงานทั่วไปเป็น Fast Model, เปิด Cache TTL และจัดลำดับความสำคัญงานนโยบาย`
        ).catch(() => {});
      }
    }

    if (summary.usage.needs15DayNotice && !summary.budget.forecast15dAlertSentAt) {
      await dbExec(
        'UPDATE ai_token_budgets SET forecast_15d_alert_sent_at = $1 WHERE month_key = $2',
        [now, mKey],
        'UPDATE ai_token_budgets SET forecast_15d_alert_sent_at = ? WHERE month_key = ?',
        [now, mKey]
      );
      platformLogEngine?.enqueue({
        category: 'ai',
        level: 'WARN',
        action: 'TOKEN_QUOTA_15D_FORECAST_ALERT',
        message: `⚠️ พยากรณ์อัตราใช้ Token เดือน ${mKey} มีแนวโน้มเกินโควตา (คาดสิ้นเดือน ${summary.usage.projectedMonthEndTokens.toLocaleString()} tokens) — ควรจัดทำหนังสือชี้แจงคณะกรรมการฯ ล่วงหน้า 15 วัน`,
        actor_id: 'system',
        actor_role: 'system',
        metadata: summary.usage
      });
    }
    return summary;
  }

  function checkAndRecordUserRateLimit(actorId, budget, tokensDelta = 0) {
    const key = String(actorId || 'anonymous');
    const now = Date.now();

    if (tokensDelta === 0) {
      const rpmArr = (userRpmWindows.get(key) || []).filter((ts) => now - ts < 60000);
      if (rpmArr.length >= budget.perUserRpmLimit) {
        return {
          allowed: false,
          reason: `เกินอัตราเรียกใช้งานต่อผู้ใช้ (${budget.perUserRpmLimit} ครั้ง/นาที) กรุณารอสักครู่`,
          retryAfterSec: 15
        };
      }
      const hrArr = (userHourlyTokens.get(key) || []).filter((x) => now - x.ts < 3600000);
      const hrTokens = hrArr.reduce((s, x) => s + x.tokens, 0);
      if (hrTokens >= budget.perUserHourlyTokenLimit) {
        return {
          allowed: false,
          reason: `เกินโควตา Token รายชั่วโมงต่อผู้ใช้ (${budget.perUserHourlyTokenLimit.toLocaleString()} tokens/ชม.)`,
          retryAfterSec: 300
        };
      }
      rpmArr.push(now);
      userRpmWindows.set(key, rpmArr);
      return { allowed: true };
    }

    const hrArr = (userHourlyTokens.get(key) || []).filter((x) => now - x.ts < 3600000);
    hrArr.push({ ts: now, tokens: tokensDelta });
    userHourlyTokens.set(key, hrArr);
    return { allowed: true };
  }

  function resolveModelForTier(providerCfg, tier = 'standard', explicitModel = '') {
    if (explicitModel && explicitModel.trim()) return explicitModel.trim();
    const clean = String(tier || 'standard').toLowerCase();
    if (clean === 'fast') return providerCfg.fastModel;
    if (clean === 'reasoning') return providerCfg.reasoningModel;
    return providerCfg.standardModel;
  }

  function computeCacheKey(provider, model, messages, temperature, responseFormat) {
    const raw = JSON.stringify({ provider, model, messages, temperature: temperature ?? 0.2, responseFormat: responseFormat || null });
    return crypto.createHash('sha256').update(raw).digest('hex');
  }

  async function lookupCache(cacheKey) {
    const now = new Date().toISOString();
    const row = await dbQueryOne(
      'SELECT * FROM ai_response_cache WHERE cache_key = $1 AND expires_at > $2 LIMIT 1',
      [cacheKey, now],
      'SELECT * FROM ai_response_cache WHERE cache_key = ? AND expires_at > ? LIMIT 1',
      [cacheKey, now]
    );
    if (!row) return null;
    const saved = Number(row.prompt_tokens || 0) + Number(row.completion_tokens || 0);
    await dbExec(
      'UPDATE ai_response_cache SET hit_count = hit_count + 1, tokens_saved = tokens_saved + $1 WHERE cache_key = $2',
      [saved, cacheKey],
      'UPDATE ai_response_cache SET hit_count = hit_count + 1, tokens_saved = tokens_saved + ? WHERE cache_key = ?',
      [saved, cacheKey]
    );
    try {
      return {
        data: JSON.parse(row.response_json),
        tokensSaved: saved
      };
    } catch {
      return null;
    }
  }

  async function storeCache(cacheKey, provider, model, responseObj, promptTokens, completionTokens, ttlSeconds) {
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();
    const serialized = JSON.stringify(responseObj);
    if (serialized.length > 250000) return; // avoid caching huge binary payloads
    await dbExec(
      `INSERT INTO ai_response_cache
        (cache_key, provider, model, response_json, prompt_tokens, completion_tokens, tokens_saved, hit_count, expires_at, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, 0, 0, $7, $8)
       ON CONFLICT (cache_key) DO UPDATE SET
         response_json = EXCLUDED.response_json,
         expires_at = EXCLUDED.expires_at`,
      [cacheKey, provider, model, serialized, promptTokens, completionTokens, expiresAt, now],
      `INSERT INTO ai_response_cache
        (cache_key, provider, model, response_json, prompt_tokens, completion_tokens, tokens_saved, hit_count, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?, ?)
       ON CONFLICT(cache_key) DO UPDATE SET
         response_json = excluded.response_json,
         expires_at = excluded.expires_at`,
      [cacheKey, provider, model, serialized, promptTokens, completionTokens, expiresAt, now]
    );
  }

  /**
   * Unified Server-Side AI Chat Completion Gateway (TOR 4.5.1, 4.5.11, 4.5.12, 4.5.13, 4.5.14)
   */
  async function chatCompletion({
    messages,
    modelTier = 'standard',
    model = '',
    temperature = 0.2,
    maxTokens = 1800,
    timeoutMs = 45000,
    plugins = undefined,
    responseFormat = undefined,
    tools = undefined,
    toolChoice = undefined,
    useCache = true,
    actorId = 'admin',
    actorRole = 'admin',
    feature = 'MDC AI Gateway',
    traceId = '',
    agentId = '',
    overrideApiKey = ''
  }) {
    const startMs = Date.now();
    const cfg = await getProviderConfig(true);
    const budget = await getMonthlyBudget();
    const resolvedModel = resolveModelForTier(cfg, modelTier, model);

    // 1. Per-user rate limit check
    const rl = checkAndRecordUserRateLimit(actorId, budget, 0);
    if (!rl.allowed) {
      platformLogEngine?.enqueue({
        trace_id: traceId || undefined,
        category: 'security',
        level: 'WARN',
        action: 'AI_USER_RATE_LIMITED',
        message: `บล็อกคำขอ AI ของผู้ใช้ "${actorId}": ${rl.reason}`,
        actor_id: actorId,
        actor_role: actorRole,
        ai_model: resolvedModel,
        ai_status: 'user_rate_limited',
        status_code: 429
      });
      return {
        ok: false,
        status: 429,
        retryAfterSec: rl.retryAfterSec,
        error: rl.reason
      };
    }

    // 2. Cache check (only for deterministic non-tool calls)
    const canCache = Boolean(cfg.cacheEnabled && useCache && (!tools || tools.length === 0));
    const cacheKey = canCache
      ? computeCacheKey(cfg.activeProvider, resolvedModel, messages, temperature, responseFormat)
      : '';
    if (canCache) {
      const hit = await lookupCache(cacheKey);
      if (hit) {
        const durationMs = Date.now() - startMs;
        platformLogEngine?.enqueue({
          trace_id: traceId || undefined,
          category: 'ai',
          level: 'INFO',
          action: 'AI_GATEWAY_CACHE_HIT',
          message: `[CACHE HIT] ${feature} ตอบจากแคชภายใน ${durationMs}ms (ประหยัด ${hit.tokensSaved} tokens • Model: ${resolvedModel})`,
          actor_id: actorId,
          actor_role: actorRole,
          ai_model: resolvedModel,
          ai_key_slot: 'CACHE',
          ai_prompt_tokens: 0,
          ai_completion_tokens: 0,
          ai_status: 'cache_hit',
          status_code: 200,
          duration_ms: durationMs,
          metadata: {
            provider: cfg.activeProvider,
            feature,
            agent_id: agentId,
            cache_hit: true,
            tokens_saved: hit.tokensSaved,
            no_training_enforced: cfg.enforceNoTraining
          }
        });
        return {
          ok: true,
          status: 200,
          provider: cfg.activeProvider,
          model: resolvedModel,
          cacheHit: true,
          tokensSaved: hit.tokensSaved,
          noTrainingEnforced: cfg.enforceNoTraining,
          durationMs,
          usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
          data: hit.data
        };
      }
    }

    // 3. Resolve keys & endpoint by provider (No Vendor Lock-in)
    const keys = overrideApiKey ? [overrideApiKey] : cfg._rawKeys;
    if (cfg.activeProvider !== 'custom_openai_compatible' && keys.length === 0) {
      return {
        ok: false,
        status: 400,
        error: `ยังไม่ได้ตั้งค่า API Key สำหรับผู้ให้บริการ ${cfg.activeProvider} (กรุณาตั้งค่าที่เมนู ตั้งค่า → แท็บ AI Provider)`
      };
    }

    let endpointUrl = cfg.baseUrl;
    if (cfg.activeProvider === 'azure_openai') {
      const cleanBase = cfg.baseUrl.replace(/\/+$/, '');
      endpointUrl = `${cleanBase}/openai/deployments/${encodeURIComponent(cfg.azureDeployment || resolvedModel)}/chat/completions?api-version=${encodeURIComponent(cfg.azureApiVersion || '2024-08-01-preview')}`;
    }

    const attemptsMax = Math.max(1, Math.min(keys.length || 1, 3));
    let lastError = 'AI Provider call failed';
    let lastStatus = 502;

    for (let attempt = 1; attempt <= attemptsMax; attempt++) {
      const keyIdx = keys.length > 0 ? (keyRotationIdx++ % keys.length) : -1;
      const activeKey = keyIdx >= 0 ? keys[keyIdx] : '';
      const keySlot = keyIdx >= 0 ? `Slot #${keyIdx + 1} (${maskKey(activeKey)})` : 'On-Premise (No Key)';

      const headers = { 'Content-Type': 'application/json' };
      if (cfg.activeProvider === 'azure_openai') {
        headers['api-key'] = activeKey;
      } else if (activeKey) {
        headers['Authorization'] = `Bearer ${activeKey}`;
      }
      if (cfg.activeProvider === 'openrouter') {
        headers['HTTP-Referer'] = 'https://synergy.addpay.in.th';
        headers['X-Title'] = feature;
      }

      const payload = {
        model: resolvedModel,
        messages,
        temperature,
        max_tokens: maxTokens
      };
      if (responseFormat) payload.response_format = responseFormat;
      if (Array.isArray(tools) && tools.length > 0) {
        payload.tools = tools;
        if (toolChoice) payload.tool_choice = toolChoice;
      }
      if (cfg.activeProvider === 'openrouter' && Array.isArray(plugins) && plugins.length > 0) {
        payload.plugins = plugins;
      }
      // Enforce Zero-Data-Retention / No-Training on OpenRouter
      if (cfg.activeProvider === 'openrouter' && cfg.enforceNoTraining) {
        payload.provider = {
          data_collection: 'deny',
          ...(cfg.zdrEnabled ? { zdr: true } : {})
        };
      }

      const safeTimeout = Math.max(10000, Math.min(120000, Number(timeoutMs) || 45000));
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), safeTimeout);
      try {
        const resp = await fetch(endpointUrl, {
          method: 'POST',
          signal: controller.signal,
          headers,
          body: JSON.stringify(payload)
        });
        clearTimeout(timeoutId);
        const durationMs = Date.now() - startMs;

        if (resp.status === 429) {
          lastStatus = 429;
          lastError = `HTTP 429 Rate Limit on ${keySlot}`;
          platformLogEngine?.enqueue({
            trace_id: traceId || undefined,
            category: 'ai',
            level: 'WARN',
            action: 'AI_GATEWAY_429_FAILOVER',
            message: `${cfg.activeProvider} ${keySlot} ชน Rate Limit (HTTP 429) — กำลังสลับคีย์ (Attempt ${attempt}/${attemptsMax})`,
            actor_id: actorId,
            actor_role: actorRole,
            ai_model: resolvedModel,
            ai_key_slot: keySlot,
            ai_attempts: attempt,
            ai_status: '429_rate_limit',
            status_code: 429,
            duration_ms: durationMs,
            metadata: { provider: cfg.activeProvider, feature, agent_id: agentId, no_training_enforced: cfg.enforceNoTraining }
          });
          continue;
        }

        if (!resp.ok) {
          const errText = await resp.text().catch(() => '');
          lastStatus = resp.status;
          lastError = errText.slice(0, 400) || `HTTP ${resp.status}`;
          // If ZDR strict routing had no matching endpoint on OpenRouter, retry once without zdr=true while KEEPING data_collection='deny'
          if (cfg.activeProvider === 'openrouter' && resp.status === 404 && payload.provider?.zdr) {
            payload.provider = { data_collection: 'deny' };
            const retryResp = await fetch(endpointUrl, {
              method: 'POST',
              headers,
              body: JSON.stringify(payload)
            });
            if (retryResp.ok) {
              const retryData = await retryResp.json();
              const pt = Number(retryData?.usage?.prompt_tokens || 0);
              const ct = Number(retryData?.usage?.completion_tokens || 0);
              checkAndRecordUserRateLimit(actorId, budget, pt + ct);
              if (canCache) await storeCache(cacheKey, cfg.activeProvider, resolvedModel, retryData, pt, ct, cfg.cacheTtlSeconds);
              platformLogEngine?.enqueue({
                trace_id: traceId || undefined,
                category: 'ai',
                level: 'INFO',
                action: 'AI_GATEWAY_COMPLETION',
                message: `${feature} สำเร็จผ่าน ${cfg.activeProvider} (${resolvedModel} • ${Date.now() - startMs}ms • ${pt}+${ct} tokens • No-Training: ON)`,
                actor_id: actorId,
                actor_role: actorRole,
                ai_model: resolvedModel,
                ai_key_slot: keySlot,
                ai_attempts: attempt,
                ai_prompt_tokens: pt,
                ai_completion_tokens: ct,
                ai_status: 'success',
                status_code: 200,
                duration_ms: Date.now() - startMs,
                metadata: { provider: cfg.activeProvider, feature, agent_id: agentId, no_training_enforced: true, cache_hit: false }
              });
              void evaluateAndFireQuotaAlerts().catch(() => {});
              return {
                ok: true,
                status: 200,
                provider: cfg.activeProvider,
                model: resolvedModel,
                cacheHit: false,
                noTrainingEnforced: true,
                durationMs: Date.now() - startMs,
                usage: { prompt_tokens: pt, completion_tokens: ct, total_tokens: pt + ct },
                data: retryData
              };
            }
          }
          continue;
        }

        const data = await resp.json();
        const pt = Number(data?.usage?.prompt_tokens || 0);
        const ct = Number(data?.usage?.completion_tokens || 0);
        checkAndRecordUserRateLimit(actorId, budget, pt + ct);

        if (canCache) {
          await storeCache(cacheKey, cfg.activeProvider, resolvedModel, data, pt, ct, cfg.cacheTtlSeconds);
        }

        platformLogEngine?.enqueue({
          trace_id: traceId || undefined,
          category: 'ai',
          level: 'INFO',
          action: 'AI_GATEWAY_COMPLETION',
          message: `${feature} สำเร็จผ่าน ${cfg.activeProvider} (${resolvedModel} • ${durationMs}ms • ${pt}+${ct} tokens • No-Training: ${cfg.enforceNoTraining ? 'ON' : 'OFF'})`,
          actor_id: actorId,
          actor_role: actorRole,
          ai_model: resolvedModel,
          ai_key_slot: keySlot,
          ai_attempts: attempt,
          ai_prompt_tokens: pt,
          ai_completion_tokens: ct,
          ai_status: 'success',
          status_code: 200,
          duration_ms: durationMs,
          metadata: {
            provider: cfg.activeProvider,
            feature,
            agent_id: agentId,
            no_training_enforced: cfg.enforceNoTraining,
            zdr_enabled: cfg.zdrEnabled,
            cache_hit: false
          }
        });

        void evaluateAndFireQuotaAlerts().catch(() => {});

        return {
          ok: true,
          status: 200,
          provider: cfg.activeProvider,
          model: resolvedModel,
          cacheHit: false,
          noTrainingEnforced: cfg.enforceNoTraining,
          durationMs,
          usage: { prompt_tokens: pt, completion_tokens: ct, total_tokens: pt + ct },
          data
        };
      } catch (err) {
        clearTimeout(timeoutId);
        lastStatus = 504;
        lastError = String(err?.message || err);
      }
    }

    platformLogEngine?.enqueue({
      trace_id: traceId || undefined,
      category: 'ai',
      level: 'ERROR',
      action: 'AI_GATEWAY_FAILED',
      message: `${feature} ล้มเหลวทุกคีย์ (${cfg.activeProvider} / ${resolvedModel}): ${lastError}`,
      actor_id: actorId,
      actor_role: actorRole,
      ai_model: resolvedModel,
      ai_attempts: attemptsMax,
      ai_status: 'error',
      status_code: lastStatus,
      duration_ms: Date.now() - startMs,
      metadata: { provider: cfg.activeProvider, feature, agent_id: agentId }
    });

    return { ok: false, status: lastStatus, error: lastError };
  }

  async function buildQuarterlyReport() {
    const now = new Date();
    const months = [];
    for (let i = 2; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      const mk = currentMonthKey(d);
      months.push(await getTokenQuotaSummary(mk));
    }
    const totalUsed = months.reduce((s, m) => s + m.usage.usedTokens, 0);
    const totalLimit = months.reduce((s, m) => s + m.budget.monthlyTokenLimit, 0);
    const totalSavedByCache = months.reduce((s, m) => s + m.cache.tokensSaved, 0);
    const utilizationPct = totalLimit > 0 ? Number(((totalUsed / totalLimit) * 100).toFixed(2)) : 0;

    return {
      generatedAt: now.toISOString(),
      torReference: 'รายงานทบทวนปริมาณการใช้งานโทเคนรายไตรมาส',
      quarterMonths: months.map((m) => ({
        monthKey: m.usage.monthKey,
        monthlyLimit: m.budget.monthlyTokenLimit,
        usedTokens: m.usage.usedTokens,
        usagePct: m.usage.usagePct,
        totalCalls: m.usage.totalCalls,
        cacheTokensSaved: m.cache.tokensSaved
      })),
      totals: {
        totalLimit,
        totalUsed,
        totalSavedByCache,
        utilizationPct
      },
      assumptions: months[months.length - 1]?.budget?.assumptions || DEFAULT_TOKEN_ASSUMPTIONS,
      recommendation:
        utilizationPct >= 80
          ? 'การใช้งานใกล้เพดานโควตา แนะนำทบทวนเพิ่มโควตาในไตรมาสถัดไป หรือปรับงานวิเคราะห์ทั่วไปเป็น Fast Model และขยายเวลา Cache TTL'
          : 'ปริมาณการใช้งานอยู่ในกรอบสมมติฐานและงบประมาณที่กำหนดอย่างมีประสิทธิภาพ'
    };
  }

  async function build15DayNoticeDraft(mKey = currentMonthKey()) {
    const summary = await getTokenQuotaSummary(mKey);
    const todayTh = new Date().toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' });
    return {
      generatedAt: new Date().toISOString(),
      torReference: 'หนังสือชี้แจงล่วงหน้าไม่น้อยกว่า 15 วันกรณีแนวโน้มการใช้งานเกินโควตา',
      documentTitle: `หนังสือชี้แจงและขอพิจารณาแนวทางการบริหารโควตา AI Token (ประจำเดือน ${mKey})`,
      dateText: todayTh,
      toRecipient: 'คณะกรรมการตรวจรับพัสดุ โครงการพัฒนาระบบศูนย์กลางข้อมูลสารสนเทศดิจิทัลด้านคุณธรรม (Moral Data Center: MDC) ระยะที่ 3',
      currentUsage: summary.usage,
      monthlyLimit: summary.budget.monthlyTokenLimit,
      bodyParagraphs: [
        `ตามที่ผู้รับจ้างได้ให้บริการระบบประมวลผลและวิเคราะห์ข้อมูลด้วยปัญญาประดิษฐ์ (AI-Centric Data Analysis & Agentic AI) ภายใต้โควตาประจำเดือน ${mKey} จำนวน ${summary.budget.monthlyTokenLimit.toLocaleString()} โทเคน`,
        `จากการติดตามอัตราการใช้งานจริง (Burn-Rate Monitoring) ณ วันที่ ${todayTh} พบว่ามีการใช้งานสะสมแล้วจำนวน ${summary.usage.usedTokens.toLocaleString()} โทเคน (คิดเป็นร้อยละ ${summary.usage.usagePct}) อัตราเฉลี่ย ${summary.usage.dailyBurnRate.toLocaleString()} โทเคน/วัน และพยากรณ์ปริมาณการใช้งานสิ้นเดือนที่ ${summary.usage.projectedMonthEndTokens.toLocaleString()} โทเคน`,
        `ผู้รับจ้างจึงขอเรียนชี้แจงล่วงหน้าไม่น้อยกว่า 15 วัน พร้อมเสนอแนวทางบริหารจัดการร่วมกัน ได้แก่ (1) ปรับจัดลำดับความสำคัญงานวิเคราะห์นโยบายเร่งด่วน (2) เพิ่มสัดส่วนการใช้ Fast Model และระบบ Caching สำหรับคำขอซ้ำ และ (3) พิจารณาปรับสมมติฐานโควตาให้สอดคล้องกับปริมาณผู้ใช้งานจริง`
      ]
    };
  }

  async function clearResponseCache(actorId = 'admin') {
    await dbExec('DELETE FROM ai_response_cache', [], 'DELETE FROM ai_response_cache', []);
    platformLogEngine?.enqueue({
      category: 'audit',
      level: 'INFO',
      action: 'AI_CACHE_CLEARED',
      message: 'ผู้ดูแลระบบล้างแคชผลลัพธ์ AI (ai_response_cache) ทั้งหมด',
      actor_id: actorId,
      actor_role: 'admin'
    });
    return { ok: true, clearedAt: new Date().toISOString() };
  }

  async function handleHttpRequest(req, res, urlObj, readJsonBody) {
    const pathname = decodeURIComponent(urlObj.pathname);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    const actorId = String(req.headers['x-mdc-actor'] || 'admin');
    const actorRole = String(req.headers['x-mdc-actor-role'] || 'admin');
    const traceId = String(req.headers['x-request-id'] || '');

    if (req.method === 'POST' && pathname === '/api/ai/gateway') {
      try {
        const body = await readJsonBody(req);
        const result = await chatCompletion({
          messages: Array.isArray(body?.messages) ? body.messages : [],
          modelTier: body?.modelTier || 'standard',
          model: body?.model || '',
          temperature: body?.temperature ?? 0.2,
          maxTokens: body?.maxTokens ?? 1800,
          responseFormat: body?.responseFormat,
          tools: body?.tools,
          toolChoice: body?.toolChoice,
          useCache: body?.useCache !== false,
          actorId: body?.actorId || actorId,
          actorRole: body?.actorRole || actorRole,
          feature: body?.feature || 'MDC AI Gateway',
          traceId: body?.traceId || traceId,
          agentId: body?.agentId || '',
          overrideApiKey: typeof body?.overrideApiKey === 'string' ? body.overrideApiKey.trim() : ''
        });
        res.statusCode = result.ok ? 200 : (result.status || 500);
        res.end(JSON.stringify(result));
        return true;
      } catch (err) {
        res.statusCode = 400;
        res.end(JSON.stringify({ ok: false, error: String(err?.message || err) }));
        return true;
      }
    }

    if (req.method === 'POST' && pathname === '/api/admin/ai-providers/test') {
      try {
        const body = await readJsonBody(req).catch(() => ({}));
        const tier = body?.modelTier || 'fast';
        const result = await chatCompletion({
          messages: [{ role: 'user', content: 'ping (reply OK)' }],
          modelTier: tier,
          maxTokens: 8,
          temperature: 0,
          useCache: false,
          actorId,
          actorRole,
          feature: 'AI Provider Connection Diagnostic',
          traceId
        });
        res.statusCode = result.ok ? 200 : (result.status || 502);
        res.end(
          JSON.stringify({
            ok: Boolean(result.ok),
            provider: result.provider || '',
            model: result.model || '',
            durationMs: result.durationMs || 0,
            noTrainingEnforced: Boolean(result.noTrainingEnforced),
            message: result.ok
              ? `เชื่อมต่อ ${result.provider} (${result.model}) สำเร็จ (${result.durationMs}ms • No-Training: ${result.noTrainingEnforced ? 'ON' : 'OFF'})`
              : String(result.error || 'เชื่อมต่อผู้ให้บริการ AI ไม่สำเร็จ')
          })
        );
        return true;
      } catch (err) {
        res.statusCode = 500;
        res.end(JSON.stringify({ ok: false, message: String(err?.message || err) }));
        return true;
      }
    }

    if (req.method === 'GET' && pathname === '/api/admin/ai-providers') {
      const cfg = await getProviderConfig(false);
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, config: cfg }));
      return true;
    }

    if (req.method === 'POST' && pathname === '/api/admin/ai-providers') {
      try {
        const body = await readJsonBody(req);
        const updated = await saveProviderConfig(body, body?.actorId || actorId);
        res.statusCode = 200;
        res.end(JSON.stringify({ ok: true, config: updated }));
        return true;
      } catch (err) {
        res.statusCode = 400;
        res.end(JSON.stringify({ ok: false, error: String(err?.message || err) }));
        return true;
      }
    }

    if (req.method === 'GET' && pathname === '/api/admin/token-quota') {
      const mKey = urlObj.searchParams.get('month') || currentMonthKey();
      const summary = await getTokenQuotaSummary(mKey);
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, ...summary }));
      return true;
    }

    if (req.method === 'POST' && pathname === '/api/admin/token-quota') {
      try {
        const body = await readJsonBody(req);
        const summary = await saveMonthlyBudget(body, body?.actorId || actorId);
        res.statusCode = 200;
        res.end(JSON.stringify({ ok: true, ...summary }));
        return true;
      } catch (err) {
        res.statusCode = 400;
        res.end(JSON.stringify({ ok: false, error: String(err?.message || err) }));
        return true;
      }
    }

    if (req.method === 'GET' && pathname === '/api/admin/token-quota/quarterly-report') {
      const report = await buildQuarterlyReport();
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, report }));
      return true;
    }

    if (req.method === 'GET' && pathname === '/api/admin/token-quota/notice-15d') {
      const mKey = urlObj.searchParams.get('month') || currentMonthKey();
      const notice = await build15DayNoticeDraft(mKey);
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, notice }));
      return true;
    }

    if (req.method === 'POST' && pathname === '/api/admin/ai-cache/clear') {
      const result = await clearResponseCache(actorId);
      res.statusCode = 200;
      res.end(JSON.stringify(result));
      return true;
    }

    return false;
  }

  return {
    seedDefaults,
    getProviderConfig,
    saveProviderConfig,
    getMonthlyBudget,
    getTokenQuotaSummary,
    saveMonthlyBudget,
    evaluateAndFireQuotaAlerts,
    chatCompletion,
    buildQuarterlyReport,
    build15DayNoticeDraft,
    clearResponseCache,
    handleHttpRequest
  };
}
