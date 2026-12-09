import crypto from 'node:crypto';

export const LOG_CATEGORIES = ['audit', 'ai', 'system', 'etl', 'security', 'client'];
export const LOG_LEVELS = ['DEBUG', 'INFO', 'WARN', 'ERROR', 'CRITICAL'];

export const DEFAULT_RETENTION_DAYS = {
  security: 365,
  audit: 365,
  ai: 180,
  etl: 180,
  system: 90,
  client: 90
};

export const PLATFORM_LOGS_DDL_PG = `
  CREATE TABLE IF NOT EXISTS platform_logs (
    id TEXT PRIMARY KEY,
    trace_id TEXT NOT NULL,
    session_id TEXT DEFAULT '',
    category TEXT NOT NULL,
    level TEXT NOT NULL DEFAULT 'INFO',
    action TEXT NOT NULL,
    message TEXT NOT NULL,
    actor_id TEXT DEFAULT 'anonymous',
    actor_name TEXT DEFAULT '',
    actor_role TEXT DEFAULT 'anonymous',
    actor_tier TEXT DEFAULT '',
    http_method TEXT DEFAULT '',
    endpoint TEXT DEFAULT '',
    status_code INTEGER,
    duration_ms INTEGER,
    ip_address TEXT DEFAULT '',
    user_agent TEXT DEFAULT '',
    ai_model TEXT DEFAULT '',
    ai_key_slot TEXT DEFAULT '',
    ai_attempts INTEGER,
    ai_prompt_tokens INTEGER,
    ai_completion_tokens INTEGER,
    ai_status TEXT DEFAULT '',
    metadata_json TEXT DEFAULT '{}',
    stack_trace TEXT DEFAULT '',
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_platform_logs_created ON platform_logs (created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_platform_logs_cat_lvl_time ON platform_logs (category, level, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_platform_logs_actor_time ON platform_logs (actor_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_platform_logs_trace ON platform_logs (trace_id);

  CREATE TABLE IF NOT EXISTS platform_log_retention (
    category TEXT PRIMARY KEY,
    retention_days INTEGER NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT DEFAULT 'system'
  );
`;

export const PLATFORM_LOGS_DDL_SQLITE = `
  CREATE TABLE IF NOT EXISTS platform_logs (
    id TEXT PRIMARY KEY,
    trace_id TEXT NOT NULL,
    session_id TEXT DEFAULT '',
    category TEXT NOT NULL,
    level TEXT NOT NULL DEFAULT 'INFO',
    action TEXT NOT NULL,
    message TEXT NOT NULL,
    actor_id TEXT DEFAULT 'anonymous',
    actor_name TEXT DEFAULT '',
    actor_role TEXT DEFAULT 'anonymous',
    actor_tier TEXT DEFAULT '',
    http_method TEXT DEFAULT '',
    endpoint TEXT DEFAULT '',
    status_code INTEGER,
    duration_ms INTEGER,
    ip_address TEXT DEFAULT '',
    user_agent TEXT DEFAULT '',
    ai_model TEXT DEFAULT '',
    ai_key_slot TEXT DEFAULT '',
    ai_attempts INTEGER,
    ai_prompt_tokens INTEGER,
    ai_completion_tokens INTEGER,
    ai_status TEXT DEFAULT '',
    metadata_json TEXT DEFAULT '{}',
    stack_trace TEXT DEFAULT '',
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_platform_logs_created ON platform_logs (created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_platform_logs_cat_lvl_time ON platform_logs (category, level, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_platform_logs_actor_time ON platform_logs (actor_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_platform_logs_trace ON platform_logs (trace_id);

  CREATE TABLE IF NOT EXISTS platform_log_retention (
    category TEXT PRIMARY KEY,
    retention_days INTEGER NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT DEFAULT 'system'
  );
`;

const SENSITIVE_KEY_PATTERN = /(api[_-]?key|token|secret|password|passwd|authorization|cookie|bearer|private[_-]?key|credential|access[_-]?key)/i;
const ALLOWED_MASKED_KEY_PATTERN = /^(ai_key_slot|masked_?key|key_?slot)$/i;

export function sanitizeString(input, maxLen = 2000) {
  if (input === null || input === undefined) return '';
  let text = String(input);
  // Redact OpenRouter / OpenAI / Bearer / Agency API keys / inline passwords
  text = text.replace(/sk-or-v1-[A-Za-z0-9_-]{8,}/gi, 'sk-or-v1-***[REDACTED]');
  text = text.replace(/sk-[A-Za-z0-9_-]{16,}/gi, 'sk-***[REDACTED]');
  text = text.replace(/mdc_live_[A-Za-z0-9_-]{6,}/gi, 'mdc_live_***[REDACTED]');
  text = text.replace(/(Bearer\s+)[A-Za-z0-9._~+/-]{8,}/gi, '$1***[REDACTED]');
  text = text.replace(/((?:api[_-]?key|password|passwd|token|secret)\s*[=:]\s*)([^&\s,;'"}\]]+)/gi, '$1[REDACTED]');
  if (text.length > maxLen) {
    text = text.slice(0, maxLen) + '...[truncated]';
  }
  return text;
}

export function sanitizeObject(value, depth = 0) {
  if (value === null || value === undefined) return value;
  if (depth > 5) return '[max-depth]';
  if (typeof value === 'string') return sanitizeString(value, 1500);
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item) => sanitizeObject(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out = {};
    let count = 0;
    for (const [k, v] of Object.entries(value)) {
      if (count >= 60) {
        out._truncated = true;
        break;
      }
      count += 1;
      if (SENSITIVE_KEY_PATTERN.test(k) && !ALLOWED_MASKED_KEY_PATTERN.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = sanitizeObject(v, depth + 1);
      }
    }
    return out;
  }
  return sanitizeString(String(value), 300);
}

export function generateTraceId() {
  return `trc_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
}

export function generateLogId() {
  return `log_${Date.now().toString(36)}_${crypto.randomBytes(5).toString('hex')}`;
}

export function getClientIp(req) {
  const fwd = req?.headers?.['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim().slice(0, 80);
  }
  const realIp = req?.headers?.['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim().slice(0, 80);
  }
  const remote = req?.socket?.remoteAddress || '';
  return String(remote).replace(/^::ffff:/, '').slice(0, 80);
}

function normalizeCategory(cat) {
  const clean = String(cat || 'system').trim().toLowerCase();
  return LOG_CATEGORIES.includes(clean) ? clean : 'system';
}

function normalizeLevel(lvl) {
  const clean = String(lvl || 'INFO').trim().toUpperCase();
  return LOG_LEVELS.includes(clean) ? clean : 'INFO';
}

function toIntOrNull(val) {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? Math.round(n) : null;
}

export function normalizeLogEntry(raw = {}) {
  let metadataObj = {};
  if (raw.metadata && typeof raw.metadata === 'object') {
    metadataObj = sanitizeObject(raw.metadata);
  } else if (typeof raw.metadata_json === 'string' && raw.metadata_json.trim()) {
    try {
      metadataObj = sanitizeObject(JSON.parse(raw.metadata_json));
    } catch {
      metadataObj = { raw: sanitizeString(raw.metadata_json, 1000) };
    }
  }
  let metadataStr = '{}';
  try {
    metadataStr = JSON.stringify(metadataObj);
    if (metadataStr.length > 16000) {
      metadataStr = JSON.stringify({ truncated: true, preview: metadataStr.slice(0, 1500) });
    }
  } catch {
    metadataStr = '{}';
  }

  const createdAt =
    typeof raw.created_at === 'string' && !Number.isNaN(Date.parse(raw.created_at))
      ? new Date(raw.created_at).toISOString()
      : new Date().toISOString();

  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 80) : generateLogId(),
    trace_id:
      typeof raw.trace_id === 'string' && raw.trace_id.trim()
        ? sanitizeString(raw.trace_id.trim(), 80)
        : generateTraceId(),
    session_id: sanitizeString(raw.session_id || '', 80),
    category: normalizeCategory(raw.category),
    level: normalizeLevel(raw.level),
    action: sanitizeString(raw.action || 'EVENT', 120),
    message: sanitizeString(raw.message || raw.action || 'System event', 2000),
    actor_id: sanitizeString(raw.actor_id || 'anonymous', 120),
    actor_name: sanitizeString(raw.actor_name || '', 160),
    actor_role: sanitizeString(raw.actor_role || 'anonymous', 60),
    actor_tier: sanitizeString(raw.actor_tier || '', 30),
    http_method: sanitizeString(raw.http_method || '', 16).toUpperCase(),
    endpoint: sanitizeString(raw.endpoint || '', 500),
    status_code: toIntOrNull(raw.status_code),
    duration_ms: toIntOrNull(raw.duration_ms),
    ip_address: sanitizeString(raw.ip_address || '', 80),
    user_agent: sanitizeString(raw.user_agent || '', 320),
    ai_model: sanitizeString(raw.ai_model || '', 160),
    ai_key_slot: sanitizeString(raw.ai_key_slot || '', 80),
    ai_attempts: toIntOrNull(raw.ai_attempts),
    ai_prompt_tokens: toIntOrNull(raw.ai_prompt_tokens),
    ai_completion_tokens: toIntOrNull(raw.ai_completion_tokens),
    ai_status: sanitizeString(raw.ai_status || '', 60),
    metadata_json: metadataStr,
    stack_trace: sanitizeString(raw.stack_trace || '', 4000),
    created_at: createdAt
  };
}

function resolveRangeStartIso(range, fromParam) {
  if (fromParam && !Number.isNaN(Date.parse(fromParam))) {
    return new Date(fromParam).toISOString();
  }
  const now = Date.now();
  const map = {
    '15m': 15 * 60 * 1000,
    '1h': 60 * 60 * 1000,
    '6h': 6 * 60 * 60 * 1000,
    '24h': 24 * 60 * 60 * 1000,
    '7d': 7 * 24 * 60 * 60 * 1000,
    '30d': 30 * 24 * 60 * 60 * 1000
  };
  if (!range || range === 'all') return null;
  const delta = map[String(range).toLowerCase()];
  if (!delta) return null;
  return new Date(now - delta).toISOString();
}

function csvEscape(val) {
  if (val === null || val === undefined) return '';
  const s = String(val);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

const LOG_COLUMNS = [
  'id',
  'trace_id',
  'session_id',
  'category',
  'level',
  'action',
  'message',
  'actor_id',
  'actor_name',
  'actor_role',
  'actor_tier',
  'http_method',
  'endpoint',
  'status_code',
  'duration_ms',
  'ip_address',
  'user_agent',
  'ai_model',
  'ai_key_slot',
  'ai_attempts',
  'ai_prompt_tokens',
  'ai_completion_tokens',
  'ai_status',
  'metadata_json',
  'stack_trace',
  'created_at'
];

export function createPlatformLogEngine({
  getPgPool,
  sqliteDb,
  batchSize = 50,
  flushIntervalMs = 2000,
  maxQueueSize = 5000
}) {
  const queue = [];
  let flushing = false;
  let totalEnqueued = 0;
  let totalFlushed = 0;
  let droppedCount = 0;
  let lastFlushAt = null;
  let lastFlushDurationMs = 0;
  let lastError = null;

  const isPgActive = () => Boolean(typeof getPgPool === 'function' && getPgPool());

  const sqliteInsertStmt = sqliteDb
    ? sqliteDb.prepare(
        `INSERT OR IGNORE INTO platform_logs (${LOG_COLUMNS.join(', ')})
         VALUES (${LOG_COLUMNS.map(() => '?').join(', ')})`
      )
    : null;

  async function seedDefaultRetention() {
    const now = new Date().toISOString();
    const pg = isPgActive() ? getPgPool() : null;
    if (pg) {
      for (const [category, days] of Object.entries(DEFAULT_RETENTION_DAYS)) {
        try {
          await pg.query(
            `INSERT INTO platform_log_retention (category, retention_days, updated_at, updated_by)
             VALUES ($1, $2, $3, 'system')
             ON CONFLICT (category) DO NOTHING`,
            [category, days, now]
          );
        } catch {}
      }
    }
    if (sqliteDb) {
      const stmt = sqliteDb.prepare(
        `INSERT OR IGNORE INTO platform_log_retention (category, retention_days, updated_at, updated_by)
         VALUES (?, ?, ?, 'system')`
      );
      for (const [category, days] of Object.entries(DEFAULT_RETENTION_DAYS)) {
        try {
          stmt.run(category, days, now);
        } catch {}
      }
    }
  }

  function enqueue(rawEntry) {
    const entry = normalizeLogEntry(rawEntry);
    if (queue.length >= maxQueueSize) {
      // Drop oldest low-priority entry first to protect ERROR/CRITICAL/security logs under load spikes
      const lowIdx = queue.findIndex(
        (item) => (item.level === 'DEBUG' || item.level === 'INFO') && item.category !== 'security'
      );
      if (lowIdx >= 0) {
        queue.splice(lowIdx, 1);
      } else {
        queue.shift();
      }
      droppedCount += 1;
    }
    queue.push(entry);
    totalEnqueued += 1;

    if (queue.length >= batchSize && !flushing) {
      void flush();
    }
    return entry;
  }

  async function writeBatchToPg(pg, batch) {
    const placeholders = [];
    const values = [];
    let idx = 1;
    for (const row of batch) {
      const rowPlaceholders = [];
      for (const col of LOG_COLUMNS) {
        rowPlaceholders.push(`$${idx++}`);
        values.push(row[col]);
      }
      placeholders.push(`(${rowPlaceholders.join(', ')})`);
    }
    const sql = `INSERT INTO platform_logs (${LOG_COLUMNS.join(', ')}) VALUES ${placeholders.join(', ')} ON CONFLICT (id) DO NOTHING`;
    await pg.query(sql, values);
  }

  function writeBatchToSqlite(batch) {
    if (!sqliteDb || !sqliteInsertStmt) return;
    sqliteDb.exec('BEGIN IMMEDIATE');
    try {
      for (const row of batch) {
        sqliteInsertStmt.run(...LOG_COLUMNS.map((col) => row[col]));
      }
      sqliteDb.exec('COMMIT');
    } catch (err) {
      try {
        sqliteDb.exec('ROLLBACK');
      } catch {}
      throw err;
    }
  }

  async function flush(drainAll = false) {
    if (flushing || queue.length === 0) return 0;
    flushing = true;
    const startMs = Date.now();
    let written = 0;

    try {
      while (queue.length > 0) {
        const chunk = queue.splice(0, drainAll ? Math.max(batchSize, 200) : batchSize);
        const pg = isPgActive() ? getPgPool() : null;
        if (pg) {
          try {
            await writeBatchToPg(pg, chunk);
          } catch (pgErr) {
            lastError = String(pgErr?.message || pgErr);
            // Fallback to SQLite so logs are never lost if PG blips
            writeBatchToSqlite(chunk);
          }
        } else {
          writeBatchToSqlite(chunk);
        }
        written += chunk.length;
        totalFlushed += chunk.length;
        if (!drainAll) break;
      }
      lastFlushAt = new Date().toISOString();
      lastFlushDurationMs = Date.now() - startMs;
    } catch (err) {
      lastError = String(err?.message || err);
      console.error('[PlatformLogs] Flush error:', err?.message || err);
    } finally {
      flushing = false;
    }
    return written;
  }

  function buildFilterSql({ category, level, actor, search, traceId, range, from, to }, usePg) {
    const clauses = [];
    const params = [];
    const p = (val) => {
      params.push(val);
      return usePg ? `$${params.length}` : '?';
    };

    if (category && category !== 'all' && LOG_CATEGORIES.includes(String(category).toLowerCase())) {
      clauses.push(`category = ${p(String(category).toLowerCase())}`);
    }
    if (level && level !== 'ALL' && LOG_LEVELS.includes(String(level).toUpperCase())) {
      clauses.push(`level = ${p(String(level).toUpperCase())}`);
    }
    if (actor && String(actor).trim()) {
      const like = `%${String(actor).trim().toLowerCase()}%`;
      const p1 = p(like);
      const p2 = p(like);
      clauses.push(`(LOWER(actor_id) LIKE ${p1} OR LOWER(actor_name) LIKE ${p2})`);
    }
    if (traceId && String(traceId).trim()) {
      clauses.push(`trace_id = ${p(String(traceId).trim())}`);
    }
    if (search && String(search).trim()) {
      const like = `%${String(search).trim().toLowerCase()}%`;
      const p1 = p(like);
      const p2 = p(like);
      const p3 = p(like);
      const p4 = p(like);
      const p5 = p(like);
      clauses.push(
        `(LOWER(message) LIKE ${p1} OR LOWER(action) LIKE ${p2} OR LOWER(endpoint) LIKE ${p3} OR LOWER(trace_id) LIKE ${p4} OR LOWER(ai_model) LIKE ${p5})`
      );
    }

    const startIso = resolveRangeStartIso(range, from);
    if (startIso) {
      clauses.push(`created_at >= ${p(startIso)}`);
    }
    if (to && !Number.isNaN(Date.parse(to))) {
      clauses.push(`created_at <= ${p(new Date(to).toISOString())}`);
    }

    return {
      whereSql: clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '',
      params
    };
  }

  async function queryLogs(filters = {}) {
    if (queue.length > 0) await flush(true);

    const page = Math.max(1, parseInt(String(filters.page || '1'), 10) || 1);
    const pageSize = Math.min(200, Math.max(1, parseInt(String(filters.pageSize || '50'), 10) || 50));
    const offset = (page - 1) * pageSize;

    const pg = isPgActive() ? getPgPool() : null;
    if (pg) {
      const { whereSql, params } = buildFilterSql(filters, true);
      const countRes = await pg.query(`SELECT COUNT(*)::int AS total FROM platform_logs ${whereSql}`, params);
      const total = Number(countRes.rows[0]?.total || 0);
      const listRes = await pg.query(
        `SELECT * FROM platform_logs ${whereSql} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, pageSize, offset]
      );
      return {
        items: listRes.rows,
        total,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(total / pageSize))
      };
    }

    const { whereSql, params } = buildFilterSql(filters, false);
    const countRow = sqliteDb.prepare(`SELECT COUNT(*) AS total FROM platform_logs ${whereSql}`).get(...params);
    const total = Number(countRow?.total || 0);
    const items = sqliteDb
      .prepare(`SELECT * FROM platform_logs ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`)
      .all(...params, pageSize, offset);

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize))
    };
  }

  async function queryStats(filters = {}) {
    if (queue.length > 0) await flush(true);

    const effectiveFilters = { ...filters, range: filters.range || '24h' };
    const pg = isPgActive() ? getPgPool() : null;

    let rows = [];
    if (pg) {
      const { whereSql, params } = buildFilterSql(effectiveFilters, true);
      const res = await pg.query(
        `SELECT category, level, actor_id, endpoint, duration_ms, ai_model, ai_status, created_at
         FROM platform_logs ${whereSql}
         ORDER BY created_at DESC
         LIMIT 10000`,
        params
      );
      rows = res.rows;
    } else {
      const { whereSql, params } = buildFilterSql(effectiveFilters, false);
      rows = sqliteDb
        .prepare(
          `SELECT category, level, actor_id, endpoint, duration_ms, ai_model, ai_status, created_at
           FROM platform_logs ${whereSql}
           ORDER BY created_at DESC
           LIMIT 10000`
        )
        .all(...params);
    }

    const byCategory = {};
    for (const c of LOG_CATEGORIES) byCategory[c] = 0;
    const byLevel = {};
    for (const l of LOG_LEVELS) byLevel[l] = 0;

    const actorSet = new Set();
    const latencies = [];
    const endpointMap = new Map();
    const aiModelMap = new Map();
    const hourMap = new Map();

    let aiTotal = 0;
    let aiSuccessCount = 0;
    let aiFailoverCount = 0;
    let aiErrorCount = 0;

    for (const r of rows) {
      if (byCategory[r.category] !== undefined) byCategory[r.category] += 1;
      if (byLevel[r.level] !== undefined) byLevel[r.level] += 1;
      if (r.actor_id && r.actor_id !== 'anonymous' && r.actor_id !== 'system') {
        actorSet.add(r.actor_id);
      }
      if (typeof r.duration_ms === 'number' && Number.isFinite(r.duration_ms) && r.duration_ms >= 0) {
        latencies.push(r.duration_ms);
      }
      if (r.endpoint) {
        const cleanEp = String(r.endpoint).split('?')[0];
        const prev = endpointMap.get(cleanEp) || { endpoint: cleanEp, count: 0, errors: 0, totalMs: 0 };
        prev.count += 1;
        if (r.level === 'ERROR' || r.level === 'CRITICAL') prev.errors += 1;
        if (typeof r.duration_ms === 'number') prev.totalMs += r.duration_ms;
        endpointMap.set(cleanEp, prev);
      }
      if (r.category === 'ai') {
        aiTotal += 1;
        const st = String(r.ai_status || '').toLowerCase();
        if (st === 'success' || (!st && r.level === 'INFO')) aiSuccessCount += 1;
        else if (st.includes('429') || st.includes('rate_limit') || st.includes('failover')) aiFailoverCount += 1;
        else if (r.level === 'ERROR' || r.level === 'CRITICAL' || st.includes('error') || st.includes('fail')) aiErrorCount += 1;

        const mName = r.ai_model || 'unknown';
        const prevM = aiModelMap.get(mName) || { model: mName, calls: 0, failovers: 0, errors: 0 };
        prevM.calls += 1;
        if (st.includes('429') || st.includes('rate_limit') || st.includes('failover')) prevM.failovers += 1;
        if (r.level === 'ERROR' || r.level === 'CRITICAL') prevM.errors += 1;
        aiModelMap.set(mName, prevM);
      }
      if (r.created_at) {
        const hourKey = String(r.created_at).slice(0, 13) + ':00';
        const prevH = hourMap.get(hourKey) || { hour: hourKey, total: 0, errors: 0, ai: 0 };
        prevH.total += 1;
        if (r.level === 'ERROR' || r.level === 'CRITICAL') prevH.errors += 1;
        if (r.category === 'ai') prevH.ai += 1;
        hourMap.set(hourKey, prevH);
      }
    }

    latencies.sort((a, b) => a - b);
    const avgLatencyMs =
      latencies.length > 0 ? Math.round(latencies.reduce((s, n) => s + n, 0) / latencies.length) : 0;
    const p95LatencyMs =
      latencies.length > 0 ? latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * 0.95))] : 0;

    const topEndpoints = Array.from(endpointMap.values())
      .map((e) => ({
        endpoint: e.endpoint,
        count: e.count,
        errors: e.errors,
        avgMs: e.count > 0 ? Math.round(e.totalMs / e.count) : 0
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    const aiModels = Array.from(aiModelMap.values())
      .sort((a, b) => b.calls - a.calls)
      .slice(0, 8);

    const hourlySeries = Array.from(hourMap.values())
      .sort((a, b) => a.hour.localeCompare(b.hour))
      .slice(-24);

    return {
      range: effectiveFilters.range,
      kpis: {
        totalEvents: rows.length,
        errorCount: (byLevel.ERROR || 0) + (byLevel.CRITICAL || 0),
        criticalCount: byLevel.CRITICAL || 0,
        warnCount: byLevel.WARN || 0,
        avgLatencyMs,
        p95LatencyMs,
        aiTotal,
        aiSuccessCount,
        aiFailoverCount,
        aiErrorCount,
        aiSuccessRate: aiTotal > 0 ? Number(((aiSuccessCount / aiTotal) * 100).toFixed(1)) : 100,
        uniqueActors: actorSet.size
      },
      byCategory,
      byLevel,
      topEndpoints,
      aiModels,
      hourlySeries,
      engineHealth: getEngineHealth()
    };
  }

  async function queryTrace(traceId) {
    if (queue.length > 0) await flush(true);
    const clean = String(traceId || '').trim();
    if (!clean) return [];
    const pg = isPgActive() ? getPgPool() : null;
    if (pg) {
      const res = await pg.query(
        'SELECT * FROM platform_logs WHERE trace_id = $1 ORDER BY created_at ASC LIMIT 200',
        [clean]
      );
      return res.rows;
    }
    return sqliteDb
      .prepare('SELECT * FROM platform_logs WHERE trace_id = ? ORDER BY created_at ASC LIMIT 200')
      .all(clean);
  }

  async function getRetentionPolicies() {
    const pg = isPgActive() ? getPgPool() : null;
    const policyMap = { ...DEFAULT_RETENTION_DAYS };
    const countsByCategory = {};
    for (const c of LOG_CATEGORIES) countsByCategory[c] = 0;

    if (pg) {
      const r = await pg.query('SELECT category, retention_days, updated_at, updated_by FROM platform_log_retention');
      for (const row of r.rows) {
        policyMap[row.category] = Number(row.retention_days);
      }
      const c = await pg.query('SELECT category, COUNT(*)::int AS cnt FROM platform_logs GROUP BY category');
      for (const row of c.rows) {
        countsByCategory[row.category] = Number(row.cnt || 0);
      }
    } else if (sqliteDb) {
      const r = sqliteDb.prepare('SELECT category, retention_days FROM platform_log_retention').all();
      for (const row of r) {
        policyMap[row.category] = Number(row.retention_days);
      }
      const c = sqliteDb.prepare('SELECT category, COUNT(*) AS cnt FROM platform_logs GROUP BY category').all();
      for (const row of c) {
        countsByCategory[row.category] = Number(row.cnt || 0);
      }
    }

    return {
      policies: LOG_CATEGORIES.map((category) => ({
        category,
        retentionDays: policyMap[category] ?? DEFAULT_RETENTION_DAYS[category],
        storedRows: countsByCategory[category] ?? 0
      }))
    };
  }

  async function updateRetentionPolicies(updates, actorId = 'admin') {
    const now = new Date().toISOString();
    const pg = isPgActive() ? getPgPool() : null;
    const applied = {};

    for (const category of LOG_CATEGORIES) {
      if (updates && updates[category] !== undefined) {
        const days = Math.min(3650, Math.max(7, parseInt(String(updates[category]), 10) || DEFAULT_RETENTION_DAYS[category]));
        applied[category] = days;
        if (pg) {
          await pg.query(
            `INSERT INTO platform_log_retention (category, retention_days, updated_at, updated_by)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT (category) DO UPDATE SET retention_days = EXCLUDED.retention_days, updated_at = EXCLUDED.updated_at, updated_by = EXCLUDED.updated_by`,
            [category, days, now, actorId]
          );
        }
        if (sqliteDb) {
          sqliteDb
            .prepare(
              `INSERT INTO platform_log_retention (category, retention_days, updated_at, updated_by)
               VALUES (?, ?, ?, ?)
               ON CONFLICT(category) DO UPDATE SET retention_days = excluded.retention_days, updated_at = excluded.updated_at, updated_by = excluded.updated_by`
            )
            .run(category, days, now, actorId);
        }
      }
    }

    enqueue({
      category: 'audit',
      level: 'INFO',
      action: 'LOG_RETENTION_UPDATED',
      message: `อัปเดตนโยบายเก็บรักษา Log (${Object.entries(applied).map(([k, v]) => `${k}=${v}d`).join(', ')})`,
      actor_id: actorId,
      actor_role: 'admin',
      metadata: { applied }
    });

    return getRetentionPolicies();
  }

  async function runRetentionCleanup(actorId = 'system', dryRun = false) {
    if (queue.length > 0) await flush(true);
    const { policies } = await getRetentionPolicies();
    const pg = isPgActive() ? getPgPool() : null;
    const deletedByCategory = {};
    let totalDeleted = 0;

    for (const p of policies) {
      const cutoffIso = new Date(Date.now() - p.retentionDays * 24 * 60 * 60 * 1000).toISOString();
      if (pg) {
        if (dryRun) {
          const r = await pg.query(
            'SELECT COUNT(*)::int AS cnt FROM platform_logs WHERE category = $1 AND created_at < $2',
            [p.category, cutoffIso]
          );
          deletedByCategory[p.category] = Number(r.rows[0]?.cnt || 0);
        } else {
          const r = await pg.query(
            'DELETE FROM platform_logs WHERE category = $1 AND created_at < $2',
            [p.category, cutoffIso]
          );
          deletedByCategory[p.category] = Number(r.rowCount || 0);
        }
      } else if (sqliteDb) {
        if (dryRun) {
          const r = sqliteDb
            .prepare('SELECT COUNT(*) AS cnt FROM platform_logs WHERE category = ? AND created_at < ?')
            .get(p.category, cutoffIso);
          deletedByCategory[p.category] = Number(r?.cnt || 0);
        } else {
          const r = sqliteDb
            .prepare('DELETE FROM platform_logs WHERE category = ? AND created_at < ?')
            .run(p.category, cutoffIso);
          deletedByCategory[p.category] = Number(r?.changes || 0);
        }
      }
      totalDeleted += deletedByCategory[p.category] || 0;
    }

    if (!dryRun) {
      enqueue({
        category: 'audit',
        level: 'INFO',
        action: 'LOG_RETENTION_CLEANUP',
        message: `ล้างข้อมูล Log ที่หมดอายุตามนโยบาย Retention สำเร็จ (ลบทั้งหมด ${totalDeleted} รายการ)`,
        actor_id: actorId,
        actor_role: actorId === 'system' ? 'system' : 'admin',
        metadata: { totalDeleted, deletedByCategory }
      });
    }

    return { dryRun, totalDeleted, deletedByCategory, executedAt: new Date().toISOString() };
  }

  function getEngineHealth() {
    return {
      storageEngine: isPgActive() ? 'postgresql' : 'sqlite',
      queueDepth: queue.length,
      batchSize,
      flushIntervalMs,
      maxQueueSize,
      totalEnqueued,
      totalFlushed,
      droppedCount,
      lastFlushAt,
      lastFlushDurationMs,
      lastError
    };
  }

  async function handleHttpRequest(req, res, urlObj, readJsonBody) {
    const pathname = decodeURIComponent(urlObj.pathname);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

    const ip = getClientIp(req);
    const ua = String(req.headers['user-agent'] || '').slice(0, 320);

    // 1. POST /api/logs/ingest (Non-blocking client/AI/audit ingestion)
    if (req.method === 'POST' && pathname === '/api/logs/ingest') {
      try {
        const body = await readJsonBody(req);
        const rawEvents = Array.isArray(body)
          ? body
          : Array.isArray(body?.events)
          ? body.events
          : body && typeof body === 'object'
          ? [body]
          : [];

        const capped = rawEvents.slice(0, 100);
        const traceIds = [];
        for (const ev of capped) {
          const entry = enqueue({
            ...ev,
            ip_address: ev?.ip_address || ip,
            user_agent: ev?.user_agent || ua
          });
          traceIds.push(entry.trace_id);
        }

        res.statusCode = 202;
        res.end(
          JSON.stringify({
            ok: true,
            accepted: capped.length,
            queueDepth: queue.length,
            traceIds: traceIds.slice(0, 10)
          })
        );
        return true;
      } catch (err) {
        res.statusCode = 400;
        res.end(JSON.stringify({ ok: false, error: 'Invalid log payload: ' + String(err?.message || err) }));
        return true;
      }
    }

    // 2. GET /api/admin/logs (Paginated & filtered query)
    if (req.method === 'GET' && pathname === '/api/admin/logs') {
      try {
        const result = await queryLogs({
          category: urlObj.searchParams.get('category') || 'all',
          level: urlObj.searchParams.get('level') || 'ALL',
          actor: urlObj.searchParams.get('actor') || '',
          search: urlObj.searchParams.get('search') || '',
          traceId: urlObj.searchParams.get('traceId') || '',
          range: urlObj.searchParams.get('range') || '24h',
          from: urlObj.searchParams.get('from') || '',
          to: urlObj.searchParams.get('to') || '',
          page: urlObj.searchParams.get('page') || '1',
          pageSize: urlObj.searchParams.get('pageSize') || '50'
        });
        res.statusCode = 200;
        res.end(JSON.stringify({ ok: true, ...result, engineHealth: getEngineHealth() }));
        return true;
      } catch (err) {
        res.statusCode = 500;
        res.end(JSON.stringify({ ok: false, error: String(err?.message || err) }));
        return true;
      }
    }

    // 3. GET /api/admin/logs/stats (Dashboard KPIs & charts)
    if (req.method === 'GET' && pathname === '/api/admin/logs/stats') {
      try {
        const stats = await queryStats({
          range: urlObj.searchParams.get('range') || '24h',
          category: urlObj.searchParams.get('category') || 'all',
          from: urlObj.searchParams.get('from') || '',
          to: urlObj.searchParams.get('to') || ''
        });
        res.statusCode = 200;
        res.end(JSON.stringify({ ok: true, ...stats }));
        return true;
      } catch (err) {
        res.statusCode = 500;
        res.end(JSON.stringify({ ok: false, error: String(err?.message || err) }));
        return true;
      }
    }

    // 4. GET /api/admin/logs/trace?traceId=...
    if (req.method === 'GET' && pathname === '/api/admin/logs/trace') {
      try {
        const traceId = urlObj.searchParams.get('traceId') || '';
        if (!traceId.trim()) {
          res.statusCode = 400;
          res.end(JSON.stringify({ ok: false, error: 'Missing traceId parameter' }));
          return true;
        }
        const items = await queryTrace(traceId);
        res.statusCode = 200;
        res.end(JSON.stringify({ ok: true, traceId, total: items.length, items }));
        return true;
      } catch (err) {
        res.statusCode = 500;
        res.end(JSON.stringify({ ok: false, error: String(err?.message || err) }));
        return true;
      }
    }

    // 5. GET /api/admin/logs/export?format=csv|json
    if (req.method === 'GET' && pathname === '/api/admin/logs/export') {
      try {
        const format = (urlObj.searchParams.get('format') || 'json').toLowerCase();
        const actorHeader = String(req.headers['x-mdc-actor'] || 'admin');
        const exportFilters = {
          category: urlObj.searchParams.get('category') || 'all',
          level: urlObj.searchParams.get('level') || 'ALL',
          actor: urlObj.searchParams.get('actor') || '',
          search: urlObj.searchParams.get('search') || '',
          traceId: urlObj.searchParams.get('traceId') || '',
          range: urlObj.searchParams.get('range') || '7d',
          from: urlObj.searchParams.get('from') || '',
          to: urlObj.searchParams.get('to') || '',
          page: 1,
          pageSize: 200
        };

        // Fetch up to 5,000 rows safely
        const pg = isPgActive() ? getPgPool() : null;
        if (queue.length > 0) await flush(true);
        let rows = [];
        if (pg) {
          const { whereSql, params } = buildFilterSql(exportFilters, true);
          rows = (await pg.query(`SELECT * FROM platform_logs ${whereSql} ORDER BY created_at DESC LIMIT 5000`, params)).rows;
        } else {
          const { whereSql, params } = buildFilterSql(exportFilters, false);
          rows = sqliteDb
            .prepare(`SELECT * FROM platform_logs ${whereSql} ORDER BY created_at DESC LIMIT 5000`)
            .all(...params);
        }

        enqueue({
          category: 'audit',
          level: 'INFO',
          action: 'LOG_EXPORT',
          message: `ส่งออกข้อมูล Log รูปแบบ ${format.toUpperCase()} จำนวน ${rows.length} รายการ`,
          actor_id: actorHeader,
          actor_role: 'admin',
          ip_address: ip,
          user_agent: ua,
          metadata: { format, exportedRows: rows.length, filters: exportFilters }
        });

        const ts = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
        if (format === 'csv') {
          const headerLine = LOG_COLUMNS.join(',');
          const bodyLines = rows.map((r) => LOG_COLUMNS.map((c) => csvEscape(r[c])).join(','));
          const csvText = '\uFEFF' + [headerLine, ...bodyLines].join('\r\n');
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/csv; charset=utf-8');
          res.setHeader('Content-Disposition', `attachment; filename="mdc_platform_logs_${ts}.csv"`);
          res.end(csvText);
          return true;
        }

        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="mdc_platform_logs_${ts}.json"`);
        res.end(
          JSON.stringify(
            {
              exportedAt: new Date().toISOString(),
              totalExported: rows.length,
              filters: exportFilters,
              items: rows
            },
            null,
            2
          )
        );
        return true;
      } catch (err) {
        res.statusCode = 500;
        res.end(JSON.stringify({ ok: false, error: String(err?.message || err) }));
        return true;
      }
    }

    // 6. GET /api/admin/logs/retention
    if (req.method === 'GET' && pathname === '/api/admin/logs/retention') {
      try {
        const data = await getRetentionPolicies();
        res.statusCode = 200;
        res.end(JSON.stringify({ ok: true, ...data, engineHealth: getEngineHealth() }));
        return true;
      } catch (err) {
        res.statusCode = 500;
        res.end(JSON.stringify({ ok: false, error: String(err?.message || err) }));
        return true;
      }
    }

    // 7. POST /api/admin/logs/retention
    if (req.method === 'POST' && pathname === '/api/admin/logs/retention') {
      try {
        const body = await readJsonBody(req);
        const actorId = String(body?.actorId || req.headers['x-mdc-actor'] || 'admin');
        const data = await updateRetentionPolicies(body?.policies || body, actorId);
        res.statusCode = 200;
        res.end(JSON.stringify({ ok: true, ...data }));
        return true;
      } catch (err) {
        res.statusCode = 400;
        res.end(JSON.stringify({ ok: false, error: String(err?.message || err) }));
        return true;
      }
    }

    // 8. POST /api/admin/logs/cleanup
    if (req.method === 'POST' && pathname === '/api/admin/logs/cleanup') {
      try {
        const body = await readJsonBody(req).catch(() => ({}));
        const actorId = String(body?.actorId || req.headers['x-mdc-actor'] || 'admin');
        const dryRun = Boolean(body?.dryRun);
        const result = await runRetentionCleanup(actorId, dryRun);
        res.statusCode = 200;
        res.end(JSON.stringify({ ok: true, ...result }));
        return true;
      } catch (err) {
        res.statusCode = 500;
        res.end(JSON.stringify({ ok: false, error: String(err?.message || err) }));
        return true;
      }
    }

    return false;
  }

  // Periodic async flush timer
  const flushTimer = setInterval(() => {
    if (queue.length > 0 && !flushing) {
      void flush(false);
    }
  }, flushIntervalMs);
  if (typeof flushTimer.unref === 'function') flushTimer.unref();

  // Daily auto-retention cleanup timer (every 24h)
  const retentionTimer = setInterval(() => {
    void runRetentionCleanup('system', false).catch(() => {});
  }, 24 * 60 * 60 * 1000);
  if (typeof retentionTimer.unref === 'function') retentionTimer.unref();

  async function shutdown() {
    clearInterval(flushTimer);
    clearInterval(retentionTimer);
    await flush(true);
  }

  return {
    enqueue,
    flush,
    seedDefaultRetention,
    queryLogs,
    queryStats,
    queryTrace,
    getRetentionPolicies,
    updateRetentionPolicies,
    runRetentionCleanup,
    getEngineHealth,
    handleHttpRequest,
    shutdown
  };
}
