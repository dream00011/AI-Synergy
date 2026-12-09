/**
 * MDC Platform Logging & Telemetry Client Service
 * ----------------------------------------------------------------------------
 * - Non-blocking client-side batch queue (flushes every 2.5s or 20 events + sendBeacon on pagehide)
 * - Automatic secret & PII redaction before leaving the browser
 * - Automatic OpenRouter LLM call telemetry (model, masked key slot, latency, tokens, 429 failovers)
 * - Automatic X-Request-Id / Actor header propagation for same-origin /api/* calls
 * - Global client crash capture (window.onerror & unhandledrejection)
 * - Admin Query / Stats / Trace / Export / Retention REST helpers
 */

export type LogCategory = 'audit' | 'ai' | 'system' | 'etl' | 'security' | 'client';
export type LogLevel = 'DEBUG' | 'INFO' | 'WARN' | 'ERROR' | 'CRITICAL';

export interface PlatformLogInput {
  trace_id?: string;
  session_id?: string;
  category: LogCategory;
  level?: LogLevel;
  action: string;
  message: string;
  actor_id?: string;
  actor_name?: string;
  actor_role?: string;
  actor_tier?: string;
  http_method?: string;
  endpoint?: string;
  status_code?: number | null;
  duration_ms?: number | null;
  ai_model?: string;
  ai_key_slot?: string;
  ai_attempts?: number | null;
  ai_prompt_tokens?: number | null;
  ai_completion_tokens?: number | null;
  ai_status?: string;
  metadata?: Record<string, unknown>;
  stack_trace?: string;
  created_at?: string;
}

export interface PlatformLogRecord {
  id: string;
  trace_id: string;
  session_id: string;
  category: LogCategory;
  level: LogLevel;
  action: string;
  message: string;
  actor_id: string;
  actor_name: string;
  actor_role: string;
  actor_tier: string;
  http_method: string;
  endpoint: string;
  status_code: number | null;
  duration_ms: number | null;
  ip_address: string;
  user_agent: string;
  ai_model: string;
  ai_key_slot: string;
  ai_attempts: number | null;
  ai_prompt_tokens: number | null;
  ai_completion_tokens: number | null;
  ai_status: string;
  metadata_json: string;
  stack_trace: string;
  created_at: string;
}

export interface LogEngineHealth {
  storageEngine: 'postgresql' | 'sqlite';
  queueDepth: number;
  batchSize: number;
  flushIntervalMs: number;
  maxQueueSize: number;
  totalEnqueued: number;
  totalFlushed: number;
  droppedCount: number;
  lastFlushAt: string | null;
  lastFlushDurationMs: number;
  lastError: string | null;
}

export interface PlatformLogQueryFilters {
  category?: LogCategory | 'all';
  level?: LogLevel | 'ALL';
  actor?: string;
  search?: string;
  traceId?: string;
  range?: '15m' | '1h' | '6h' | '24h' | '7d' | '30d' | 'all';
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

export interface PlatformLogQueryResponse {
  ok: boolean;
  items: PlatformLogRecord[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  engineHealth: LogEngineHealth;
}

export interface PlatformLogStatsResponse {
  ok: boolean;
  range: string;
  kpis: {
    totalEvents: number;
    errorCount: number;
    criticalCount: number;
    warnCount: number;
    avgLatencyMs: number;
    p95LatencyMs: number;
    aiTotal: number;
    aiSuccessCount: number;
    aiFailoverCount: number;
    aiErrorCount: number;
    aiSuccessRate: number;
    uniqueActors: number;
  };
  byCategory: Record<LogCategory, number>;
  byLevel: Record<LogLevel, number>;
  topEndpoints: Array<{ endpoint: string; count: number; errors: number; avgMs: number }>;
  aiModels: Array<{ model: string; calls: number; failovers: number; errors: number }>;
  hourlySeries: Array<{ hour: string; total: number; errors: number; ai: number }>;
  engineHealth: LogEngineHealth;
}

export interface LogRetentionPolicyItem {
  category: LogCategory;
  retentionDays: number;
  storedRows: number;
}

const SESSION_STORAGE_KEY = 'mdc_log_session_id';
const FLUSH_INTERVAL_MS = 2500;
const BATCH_SIZE = 20;
const MAX_CLIENT_QUEUE = 200;

const SENSITIVE_KEY_RE = /(api[_-]?key|token|secret|password|passwd|authorization|cookie|bearer|private[_-]?key|credential)/i;
const ALLOWED_MASKED_RE = /^(ai_key_slot|masked_?key|key_?slot)$/i;

let clientQueue: PlatformLogInput[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let isFlushing = false;
let telemetryInitialized = false;
let rawWindowFetch: typeof window.fetch | null = null;

function randomHex(len = 8): string {
  try {
    const bytes = new Uint8Array(Math.ceil(len / 2));
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').slice(0, len);
  } catch {
    return Math.random().toString(16).slice(2, 2 + len).padEnd(len, '0');
  }
}

export function createTraceId(): string {
  return `trc_${Date.now().toString(36)}_${randomHex(8)}`;
}

export function getOrCreateSessionId(): string {
  if (typeof window === 'undefined') return 'ssr';
  try {
    let existing = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!existing) {
      existing = `ses_${Date.now().toString(36)}_${randomHex(8)}`;
      sessionStorage.setItem(SESSION_STORAGE_KEY, existing);
    }
    return existing;
  } catch {
    return `ses_${randomHex(8)}`;
  }
}

export function maskSecretKey(rawKey?: string | null): string {
  if (!rawKey) return '';
  let clean = rawKey.trim().replace(/^Bearer\s+/i, '').trim();
  if (clean.length <= 14) return clean.slice(0, 4) + '***';
  return `${clean.slice(0, 10)}...${clean.slice(-4)}`;
}

function redactClientString(input: string, maxLen = 1800): string {
  let out = input
    .replace(/sk-or-v1-[A-Za-z0-9_-]{8,}/gi, 'sk-or-v1-***[REDACTED]')
    .replace(/sk-[A-Za-z0-9_-]{16,}/gi, 'sk-***[REDACTED]')
    .replace(/mdc_live_[A-Za-z0-9_-]{6,}/gi, 'mdc_live_***[REDACTED]')
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/-]{8,}/gi, '$1***[REDACTED]')
    .replace(/((?:api[_-]?key|password|passwd|token|secret)\s*[=:]\s*)([^&\s,;'"}\]]+)/gi, '$1[REDACTED]');
  if (out.length > maxLen) {
    out = out.slice(0, maxLen) + '...[truncated]';
  }
  return out;
}

function redactClientObject(val: unknown, depth = 0): unknown {
  if (val === null || val === undefined) return val;
  if (depth > 4) return '[max-depth]';
  if (typeof val === 'string') return redactClientString(val, 1200);
  if (typeof val === 'number' || typeof val === 'boolean') return val;
  if (Array.isArray(val)) return val.slice(0, 40).map((item) => redactClientObject(item, depth + 1));
  if (typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>).slice(0, 50)) {
      if (SENSITIVE_KEY_RE.test(k) && !ALLOWED_MASKED_RE.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = redactClientObject(v, depth + 1);
      }
    }
    return out;
  }
  return String(val).slice(0, 200);
}

/**
 * Reads current logged-in actor directly from storage (avoids circular imports with adminAuthService)
 */
export function getCurrentActorSnapshot(): {
  actor_id: string;
  actor_name: string;
  actor_role: string;
  actor_tier: string;
} {
  if (typeof window === 'undefined') {
    return { actor_id: 'system', actor_name: 'System', actor_role: 'system', actor_tier: '' };
  }
  try {
    const isAdmin = localStorage.getItem('mdc_admin_authenticated') === 'true';
    if (isAdmin) {
      return {
        actor_id: 'admin',
        actor_name: 'admin (ผู้ดูแลระบบ)',
        actor_role: 'admin',
        actor_tier: 'A1'
      };
    }
    const cu = sessionStorage.getItem('current_user') || '';
    const rawProfile = localStorage.getItem('mdc_current_user_profile');
    if (rawProfile) {
      const parsed = JSON.parse(rawProfile);
      const tier = parsed?.tier || (cu === 'a1' ? 'A1' : cu === 'a2' ? 'A2' : cu === 'a3' ? 'A3' : 'A3');
      return {
        actor_id: cu || parsed?.name || 'guest',
        actor_name: parsed?.name || cu || 'ผู้ใช้งานทั่วไป',
        actor_role: parsed?.role || 'user',
        actor_tier: tier
      };
    }
    if (cu) {
      const tier = cu === 'a1' ? 'A1' : cu === 'a2' ? 'A2' : 'A3';
      return {
        actor_id: cu,
        actor_name: cu,
        actor_role: 'user',
        actor_tier: tier
      };
    }
  } catch {}
  return {
    actor_id: 'anonymous',
    actor_name: 'ผู้เยี่ยมชม',
    actor_role: 'anonymous',
    actor_tier: 'A3'
  };
}

function scheduleFlush(immediate = false): void {
  if (typeof window === 'undefined') return;
  if (flushTimer) {
    if (!immediate) return;
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flushPlatformLogQueue();
  }, immediate ? 250 : FLUSH_INTERVAL_MS);
}

export async function flushPlatformLogQueue(useBeacon = false): Promise<void> {
  if (typeof window === 'undefined' || clientQueue.length === 0) return;
  if (isFlushing && !useBeacon) return;

  const batch = clientQueue.splice(0, useBeacon ? 50 : BATCH_SIZE);
  const payloadStr = JSON.stringify({ events: batch });

  if (useBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    try {
      const blob = new Blob([payloadStr], { type: 'application/json' });
      navigator.sendBeacon('/api/logs/ingest', blob);
      return;
    } catch {}
  }

  isFlushing = true;
  try {
    const fetchFn = rawWindowFetch || window.fetch.bind(window);
    await fetchFn('/api/logs/ingest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payloadStr,
      keepalive: true
    });
  } catch {
    // Non-blocking: silently ignore network hiccups so UI is never disrupted
  } finally {
    isFlushing = false;
    if (clientQueue.length > 0 && !useBeacon) {
      scheduleFlush(false);
    }
  }
}

export function emitPlatformLog(input: PlatformLogInput): string {
  const actor = getCurrentActorSnapshot();
  const traceId = input.trace_id || createTraceId();
  const safeEntry: PlatformLogInput = {
    ...input,
    trace_id: traceId,
    session_id: input.session_id || getOrCreateSessionId(),
    level: input.level || 'INFO',
    action: redactClientString(input.action || 'EVENT', 120),
    message: redactClientString(input.message || input.action || 'Event', 1800),
    actor_id: input.actor_id || actor.actor_id,
    actor_name: input.actor_name || actor.actor_name,
    actor_role: input.actor_role || actor.actor_role,
    actor_tier: input.actor_tier || actor.actor_tier,
    endpoint: input.endpoint ? redactClientString(input.endpoint, 400) : '',
    stack_trace: input.stack_trace ? redactClientString(input.stack_trace, 3500) : '',
    metadata: input.metadata ? (redactClientObject(input.metadata) as Record<string, unknown>) : undefined,
    created_at: input.created_at || new Date().toISOString()
  };

  if (clientQueue.length >= MAX_CLIENT_QUEUE) {
    clientQueue.shift();
  }
  clientQueue.push(safeEntry);

  const urgent =
    safeEntry.level === 'CRITICAL' ||
    safeEntry.level === 'ERROR' ||
    safeEntry.category === 'security' ||
    clientQueue.length >= BATCH_SIZE;

  scheduleFlush(urgent);
  return traceId;
}

export function logAudit(
  action: string,
  message: string,
  metadata?: Record<string, unknown>,
  level: LogLevel = 'INFO'
): string {
  return emitPlatformLog({
    category: 'audit',
    level,
    action,
    message,
    endpoint: typeof window !== 'undefined' ? window.location.pathname + window.location.search : '',
    metadata
  });
}

export function logSecurityEvent(
  action: string,
  message: string,
  options?: {
    level?: LogLevel;
    actor_id?: string;
    actor_name?: string;
    actor_role?: string;
    actor_tier?: string;
    metadata?: Record<string, unknown>;
  }
): string {
  return emitPlatformLog({
    category: 'security',
    level: options?.level || 'INFO',
    action,
    message,
    actor_id: options?.actor_id,
    actor_name: options?.actor_name,
    actor_role: options?.actor_role,
    actor_tier: options?.actor_tier,
    endpoint: typeof window !== 'undefined' ? window.location.pathname + window.location.search : '',
    metadata: options?.metadata
  });
}

export function logAiOperation(params: {
  action: string;
  message: string;
  level?: LogLevel;
  model?: string;
  keySlot?: string;
  attempts?: number;
  durationMs?: number;
  promptTokens?: number | null;
  completionTokens?: number | null;
  status: string;
  statusCode?: number | null;
  metadata?: Record<string, unknown>;
  traceId?: string;
}): string {
  return emitPlatformLog({
    trace_id: params.traceId,
    category: 'ai',
    level: params.level || (params.status === 'success' ? 'INFO' : params.status.includes('429') ? 'WARN' : 'ERROR'),
    action: params.action,
    message: params.message,
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
    http_method: 'POST',
    status_code: params.statusCode ?? null,
    duration_ms: params.durationMs ?? null,
    ai_model: params.model || '',
    ai_key_slot: params.keySlot || '',
    ai_attempts: params.attempts ?? 1,
    ai_prompt_tokens: params.promptTokens ?? null,
    ai_completion_tokens: params.completionTokens ?? null,
    ai_status: params.status,
    metadata: params.metadata
  });
}

export function logClientError(
  action: string,
  message: string,
  stackTrace?: string,
  metadata?: Record<string, unknown>
): string {
  return emitPlatformLog({
    category: 'client',
    level: 'ERROR',
    action,
    message,
    endpoint: typeof window !== 'undefined' ? window.location.pathname + window.location.search : '',
    stack_trace: stackTrace || '',
    metadata
  });
}

function extractHeaderValue(headers: HeadersInit | undefined, name: string): string {
  if (!headers) return '';
  const target = name.toLowerCase();
  if (headers instanceof Headers) {
    return headers.get(name) || headers.get(target) || '';
  }
  if (Array.isArray(headers)) {
    const found = headers.find(([k]) => k.toLowerCase() === target);
    return found ? found[1] : '';
  }
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === target) return String(v);
  }
  return '';
}

/**
 * Installs global client telemetry once:
 * 1) window.onerror & unhandledrejection -> category 'client'
 * 2) pagehide / beforeunload sendBeacon flush
 * 3) window.fetch wrapper -> automatic OpenRouter AI call logging + X-Request-Id / Actor propagation for /api/*
 */
export function initPlatformTelemetry(): void {
  if (typeof window === 'undefined' || telemetryInitialized) return;
  telemetryInitialized = true;

  // 1. Global JS runtime error listener
  window.addEventListener('error', (event) => {
    const msg = event?.message || 'Unhandled window error';
    if (msg.includes('ResizeObserver loop')) return; // ignore noisy benign browser ResizeObserver warning
    logClientError(
      'WINDOW_RUNTIME_ERROR',
      msg,
      event?.error?.stack || `${event?.filename || ''}:${event?.lineno || 0}:${event?.colno || 0}`,
      {
        filename: event?.filename || '',
        lineno: event?.lineno || 0,
        colno: event?.colno || 0
      }
    );
  });

  // 2. Global unhandled Promise rejection listener
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event?.reason;
    const msg =
      reason instanceof Error
        ? reason.message
        : typeof reason === 'string'
        ? reason
        : 'Unhandled Promise Rejection';
    const stack = reason instanceof Error ? reason.stack || '' : '';
    logClientError('UNHANDLED_PROMISE_REJECTION', msg, stack, {
      reasonType: typeof reason
    });
  });

  // 3. Flush reliably on tab close / reload
  window.addEventListener('pagehide', () => {
    void flushPlatformLogQueue(true);
  });

  // 4. Lightweight fetch observer for OpenRouter LLM telemetry & /api/* trace propagation
  if (typeof window.fetch === 'function') {
    rawWindowFetch = window.fetch.bind(window);
    const originalFetch = rawWindowFetch;

    window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const urlStr =
        typeof input === 'string'
          ? input
          : input instanceof URL
          ? input.href
          : input instanceof Request
          ? input.url
          : String(input);

      // Skip observing our own logging endpoints to prevent recursion
      if (urlStr.includes('/api/logs/ingest') || urlStr.includes('/api/admin/logs')) {
        return originalFetch(input, init);
      }

      // Case A: OpenRouter Chat Completions -> route transparently through Server AI Gateway (/api/ai/gateway)
      // so ALL 16 legacy AI features automatically gain: Multi-Provider No Vendor Lock-in (4.5.11),
      // No-Training/ZDR enforcement (4.5.12), SHA-256 Response Caching, Per-User Rate Limit & 80% Quota Alerts (4.5.13)!
      if (urlStr.includes('openrouter.ai/api/v1/chat/completions')) {
        const startMs = Date.now();
        const traceId = createTraceId();
        let model = 'unknown';
        let featureTitle = extractHeaderValue(init?.headers, 'X-Title') || 'OpenRouter LLM Call';
        const authHeader = extractHeaderValue(init?.headers, 'Authorization');
        const rawBearerKey = authHeader.replace(/^Bearer\s+/i, '').trim();
        const maskedKey = maskSecretKey(authHeader);
        const isKeyPoolDiagnostic = featureTitle.includes('Key Pool Diagnostic');

        let parsedBody: Record<string, unknown> | null = null;
        if (typeof init?.body === 'string') {
          try {
            parsedBody = JSON.parse(init.body);
            if (typeof parsedBody?.model === 'string') model = parsedBody.model;
          } catch {}
        }

        // Route production AI calls via centralized Server AI Gateway (preserving exact OpenAI Response contract)
        if (!isKeyPoolDiagnostic && parsedBody && Array.isArray(parsedBody.messages)) {
          try {
            const actor = getCurrentActorSnapshot();
            const gwRes = await originalFetch('/api/ai/gateway', {
              method: 'POST',
              signal: init?.signal,
              headers: {
                'Content-Type': 'application/json',
                'X-Request-Id': traceId,
                'X-MDC-Actor': actor.actor_id,
                'X-MDC-Actor-Role': actor.actor_role,
                ...(actor.actor_tier ? { 'X-MDC-Actor-Tier': actor.actor_tier } : {})
              },
              body: JSON.stringify({
                messages: parsedBody.messages,
                model: typeof parsedBody.model === 'string' ? parsedBody.model : '',
                temperature: parsedBody.temperature ?? 0.2,
                maxTokens: parsedBody.max_tokens ?? 1800,
                responseFormat: parsedBody.response_format,
                tools: parsedBody.tools,
                toolChoice: parsedBody.tool_choice,
                useCache: true,
                feature: featureTitle,
                traceId,
                overrideApiKey: rawBearerKey
              })
            });

            const gwJson = await gwRes.json().catch(() => null);
            if (gwRes.status === 429) {
              return new Response(
                JSON.stringify({ error: { message: gwJson?.error || 'Rate limit exceeded (TOR 4.5.13)' } }),
                { status: 429, statusText: 'Too Many Requests', headers: { 'Content-Type': 'application/json', 'X-MDC-AI-Gateway': 'true' } }
              );
            }
            if (gwRes.ok && gwJson?.ok && gwJson?.data) {
              return new Response(JSON.stringify(gwJson.data), {
                status: 200,
                headers: {
                  'Content-Type': 'application/json',
                  'X-MDC-AI-Gateway': 'true',
                  'X-MDC-No-Training': String(Boolean(gwJson.noTrainingEnforced)),
                  'X-MDC-Cache-Hit': String(Boolean(gwJson.cacheHit))
                }
              });
            }
          } catch {
            // Graceful fallback to direct fetch below if backend is unreachable
          }
        }

        // Direct fetch fallback (or Key Pool Diagnostic ping): still inject No-Training provider directive!
        let directInit = init;
        if (parsedBody && !parsedBody.provider) {
          directInit = {
            ...init,
            body: JSON.stringify({ ...parsedBody, provider: { data_collection: 'deny' } })
          };
        }

        try {
          const response = await originalFetch(input, directInit);
          const latencyMs = Date.now() - startMs;

          if (response.ok) {
            let promptTokens: number | null = null;
            let completionTokens: number | null = null;
            try {
              const cloned = response.clone();
              const data = await cloned.json();
              if (data?.usage) {
                promptTokens = typeof data.usage.prompt_tokens === 'number' ? data.usage.prompt_tokens : null;
                completionTokens = typeof data.usage.completion_tokens === 'number' ? data.usage.completion_tokens : null;
              }
              if (typeof data?.model === 'string' && data.model) {
                model = data.model;
              }
            } catch {}

            logAiOperation({
              traceId,
              action: 'OPENROUTER_COMPLETION',
              message: `${featureTitle} สำเร็จ (${model} • ${latencyMs}ms${promptTokens !== null ? ` • ${promptTokens}+${completionTokens ?? 0} tokens` : ''})`,
              level: 'INFO',
              model,
              keySlot: maskedKey,
              durationMs: latencyMs,
              promptTokens,
              completionTokens,
              status: 'success',
              statusCode: response.status,
              metadata: { feature: featureTitle }
            });
          } else if (response.status === 429) {
            logAiOperation({
              traceId,
              action: 'OPENROUTER_RATE_LIMIT_429',
              message: `OpenRouter Key [${maskedKey}] ชน Rate Limit (HTTP 429) สำหรับโมเดล ${model} (${latencyMs}ms)`,
              level: 'WARN',
              model,
              keySlot: maskedKey,
              durationMs: latencyMs,
              status: '429_rate_limit',
              statusCode: 429,
              metadata: { feature: featureTitle }
            });
          } else {
            logAiOperation({
              traceId,
              action: 'OPENROUTER_HTTP_ERROR',
              message: `${featureTitle} ล้มเหลว HTTP ${response.status} (${model} • ${latencyMs}ms)`,
              level: response.status >= 500 ? 'ERROR' : 'WARN',
              model,
              keySlot: maskedKey,
              durationMs: latencyMs,
              status: `http_${response.status}`,
              statusCode: response.status,
              metadata: { feature: featureTitle, statusText: response.statusText }
            });
          }

          return response;
        } catch (err: unknown) {
          const latencyMs = Date.now() - startMs;
          const errMsg = err instanceof Error ? err.message : String(err);
          logAiOperation({
            traceId,
            action: 'OPENROUTER_NETWORK_ERROR',
            message: `${featureTitle} ขัดข้อง: ${errMsg} (${model} • ${latencyMs}ms)`,
            level: 'ERROR',
            model,
            keySlot: maskedKey,
            durationMs: latencyMs,
            status: 'network_error',
            metadata: { feature: featureTitle, error: errMsg }
          });
          throw err;
        }
      }

      // Case B: Same-origin internal /api/* calls -> attach X-Request-Id & Actor headers for end-to-end tracing
      const isInternalApi =
        urlStr.startsWith('/api/') ||
        (typeof window !== 'undefined' && urlStr.startsWith(`${window.location.origin}/api/`));

      if (isInternalApi) {
        try {
          const actor = getCurrentActorSnapshot();
          const headers = new Headers(
            init?.headers || (input instanceof Request ? input.headers : undefined)
          );
          if (!headers.has('X-Request-Id')) {
            headers.set('X-Request-Id', createTraceId());
          }
          if (!headers.has('X-MDC-Session')) {
            headers.set('X-MDC-Session', getOrCreateSessionId());
          }
          if (!headers.has('X-MDC-Actor')) {
            headers.set('X-MDC-Actor', actor.actor_id);
          }
          if (!headers.has('X-MDC-Actor-Role')) {
            headers.set('X-MDC-Actor-Role', actor.actor_role);
          }
          if (!headers.has('X-MDC-Actor-Tier') && actor.actor_tier) {
            headers.set('X-MDC-Actor-Tier', actor.actor_tier);
          }
          return originalFetch(input, { ...init, headers });
        } catch {
          return originalFetch(input, init);
        }
      }

      return originalFetch(input, init);
    };
  }
}

// ============================================================================
// ADMIN LOG DASHBOARD REST CLIENT
// ============================================================================

function buildQueryString(filters: PlatformLogQueryFilters): string {
  const params = new URLSearchParams();
  if (filters.category && filters.category !== 'all') params.set('category', filters.category);
  if (filters.level && filters.level !== 'ALL') params.set('level', filters.level);
  if (filters.actor?.trim()) params.set('actor', filters.actor.trim());
  if (filters.search?.trim()) params.set('search', filters.search.trim());
  if (filters.traceId?.trim()) params.set('traceId', filters.traceId.trim());
  if (filters.range) params.set('range', filters.range);
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  if (filters.page) params.set('page', String(filters.page));
  if (filters.pageSize) params.set('pageSize', String(filters.pageSize));
  return params.toString();
}

export async function fetchPlatformLogs(
  filters: PlatformLogQueryFilters = {}
): Promise<PlatformLogQueryResponse> {
  const qs = buildQueryString(filters);
  const fetchFn = rawWindowFetch || fetch;
  const res = await fetchFn(`/api/admin/logs${qs ? `?${qs}` : ''}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function fetchPlatformLogStats(
  range: PlatformLogQueryFilters['range'] = '24h',
  category: PlatformLogQueryFilters['category'] = 'all'
): Promise<PlatformLogStatsResponse> {
  const params = new URLSearchParams();
  if (range) params.set('range', range);
  if (category && category !== 'all') params.set('category', category);
  const fetchFn = rawWindowFetch || fetch;
  const res = await fetchFn(`/api/admin/logs/stats?${params.toString()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function fetchPlatformLogTrace(
  traceId: string
): Promise<{ ok: boolean; traceId: string; total: number; items: PlatformLogRecord[] }> {
  const fetchFn = rawWindowFetch || fetch;
  const res = await fetchFn(`/api/admin/logs/trace?traceId=${encodeURIComponent(traceId)}`, {
    cache: 'no-store'
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function fetchLogRetentionPolicies(): Promise<{
  ok: boolean;
  policies: LogRetentionPolicyItem[];
  engineHealth: LogEngineHealth;
}> {
  const fetchFn = rawWindowFetch || fetch;
  const res = await fetchFn('/api/admin/logs/retention', { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function updateLogRetentionPolicies(
  policies: Partial<Record<LogCategory, number>>
): Promise<{ ok: boolean; policies: LogRetentionPolicyItem[] }> {
  const actor = getCurrentActorSnapshot();
  const fetchFn = rawWindowFetch || fetch;
  const res = await fetchFn('/api/admin/logs/retention', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-MDC-Actor': actor.actor_id },
    body: JSON.stringify({ policies, actorId: actor.actor_id })
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function triggerLogRetentionCleanup(dryRun = false): Promise<{
  ok: boolean;
  dryRun: boolean;
  totalDeleted: number;
  deletedByCategory: Record<string, number>;
  executedAt: string;
}> {
  const actor = getCurrentActorSnapshot();
  const fetchFn = rawWindowFetch || fetch;
  const res = await fetchFn('/api/admin/logs/cleanup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-MDC-Actor': actor.actor_id },
    body: JSON.stringify({ actorId: actor.actor_id, dryRun })
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export function buildLogExportUrl(
  format: 'csv' | 'json',
  filters: PlatformLogQueryFilters = {}
): string {
  const qs = buildQueryString({ ...filters, page: undefined, pageSize: undefined });
  return `/api/admin/logs/export?format=${format}${qs ? `&${qs}` : ''}`;
}
