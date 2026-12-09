/**
 * Frontend REST Client for TOR 4.5 AI Governance, Agentic AI, HITL, Token Quota & NLP Signals
 */
import { getCurrentActorSnapshot } from './platformLogService';

export type AiProviderId =
  | 'openrouter'
  | 'openai'
  | 'azure_openai'
  | 'google_gemini'
  | 'custom_openai_compatible';

export type ModelTier = 'fast' | 'standard' | 'reasoning';

export interface AiProviderPreset {
  id: AiProviderId;
  label: string;
  baseUrl: string;
  supportsZdrHeader: boolean;
  noTrainingPolicyUrl: string;
}

export interface AiProviderConfig {
  id: string;
  activeProvider: AiProviderId;
  baseUrl: string;
  azureDeployment: string;
  azureApiVersion: string;
  fastModel: string;
  standardModel: string;
  reasoningModel: string;
  enforceNoTraining: boolean;
  zdrEnabled: boolean;
  cacheEnabled: boolean;
  cacheTtlSeconds: number;
  keyCount: number;
  maskedKeys: Array<{ slot: number; masked: string }>;
  updatedBy: string;
  updatedAt: string;
  presets: Record<AiProviderId, AiProviderPreset>;
}

export interface AiAgentConfig {
  id: string;
  name: string;
  roleTitle: string;
  description: string;
  systemPrompt: string;
  modelTier: ModelTier;
  allowedTools: string[];
  allowedDatasets: string[];
  requireHitl: boolean;
  sensitivityLevel: 'low' | 'medium' | 'high';
  scheduleCron: string;
  maxSteps: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface AgentToolCatalogItem {
  name: string;
  label: string;
  description: string;
}

export interface AgentReasoningStep {
  step: number;
  phase: string;
  detail: string;
}

export interface AgentDataSourceRef {
  type: string;
  label: string;
  table?: string;
  url?: string;
  rowCount?: number;
}

export interface AgentRunResult {
  ok: boolean;
  runId: string;
  traceId: string;
  agentId: string;
  agentName: string;
  status: string;
  hitlItemId?: string;
  plan: string[];
  toolCalls: Array<{ tool: string; args: Record<string, unknown>; ok: boolean; summary: string }>;
  reasoningSteps: AgentReasoningStep[];
  dataSources: AgentDataSourceRef[];
  output: {
    text: string;
    executionMode?: string;
    modelUsed?: string;
    providerUsed?: string;
    noTrainingEnforced?: boolean;
  };
  usage: { promptTokens: number; completionTokens: number };
  durationMs: number;
  createdAt: string;
  error?: string;
}

export interface HitlQueueItem {
  id: string;
  run_id: string;
  trace_id: string;
  agent_id: string;
  agent_name: string;
  task_type: string;
  sensitivity_level: 'low' | 'medium' | 'high';
  title: string;
  target_scope: string;
  aiOutput: Record<string, unknown>;
  editedOutput: Record<string, unknown> | null;
  reasoning_summary: string;
  dataSources: AgentDataSourceRef[];
  status: 'pending_approval' | 'approved' | 'edited_and_approved' | 'rejected';
  submitted_by: string;
  reviewer_id: string;
  reviewer_name: string;
  reviewer_notes: string;
  reviewed_at: string;
  created_at: string;
}

export interface TokenQuotaSummary {
  ok: boolean;
  budget: {
    monthKey: string;
    monthlyTokenLimit: number;
    alertThresholdPct: number;
    perUserRpmLimit: number;
    perUserHourlyTokenLimit: number;
    assumptions: Record<string, string | number>;
    alert80SentAt: string;
    forecast15dAlertSentAt: string;
    updatedBy: string;
    updatedAt: string;
  };
  usage: {
    monthKey: string;
    totalCalls: number;
    promptTokens: number;
    completionTokens: number;
    usedTokens: number;
    remainingTokens: number;
    usagePct: number;
    elapsedDays: number;
    daysInMonth: number;
    dailyBurnRate: number;
    projectedMonthEndTokens: number;
    projectedDaysRemaining: number | null;
    alert80Triggered: boolean;
    needs15DayNotice: boolean;
  };
  cache: {
    cachedEntries: number;
    totalHits: number;
    tokensSaved: number;
    hitRatePct: number;
  };
  byModel: Array<{ model: string; calls: number; totalTokens: number }>;
  byActor: Array<{ actorId: string; calls: number; totalTokens: number }>;
}

export interface NlpSocialSignalItem {
  id: string;
  source_type: 'complaint' | 'news' | 'suggestion' | 'gov_web' | 'socialeye';
  source_name: string;
  source_url: string;
  province: string;
  virtue_dimension: string;
  raw_text: string;
  summary_th: string;
  sentiment: 'positive' | 'neutral' | 'negative';
  sentiment_score: number;
  severity_level: number;
  satisfaction_score: number;
  keywords: string[];
  reasoning_text: string;
  approval_status: 'approved' | 'pending_approval' | 'rejected';
  hitl_item_id: string;
  created_at: string;
}

export interface NlpSignalsResponse {
  ok: boolean;
  kpis: {
    total: number;
    positiveCount: number;
    neutralCount: number;
    negativeCount: number;
    positivePct: number;
    negativePct: number;
    highSeverityCount: number;
    avgSatisfaction: number;
    pendingApprovalCount: number;
  };
  bySeverity: Array<{ level: number; count: number }>;
  byVirtue: Array<{
    virtue: string;
    total: number;
    positive: number;
    neutral: number;
    negative: number;
    avgSatisfaction: number;
  }>;
  bySource: Array<{ sourceType: string; count: number }>;
  satisfactionTrend?: Array<{
    date: string;
    label: string;
    total: number;
    positive: number;
    neutral: number;
    negative: number;
    highSeverity: number;
    avgSatisfaction: number;
  }>;
  items: NlpSocialSignalItem[];
}

function actorHeaders(): Record<string, string> {
  const actor = getCurrentActorSnapshot();
  return {
    'Content-Type': 'application/json',
    'X-MDC-Actor': actor.actor_id,
    'X-MDC-Actor-Role': actor.actor_role,
    ...(actor.actor_tier ? { 'X-MDC-Actor-Tier': actor.actor_tier } : {})
  };
}

// --- 1. AI Providers & No-Training Policy ---
export async function fetchAiProviderConfig(): Promise<AiProviderConfig> {
  const r = await fetch('/api/admin/ai-providers', { cache: 'no-store' });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j.config;
}

export async function saveAiProviderConfig(
  payload: Partial<AiProviderConfig> & { apiKeysPool?: string }
): Promise<AiProviderConfig> {
  const actor = getCurrentActorSnapshot();
  const r = await fetch('/api/admin/ai-providers', {
    method: 'POST',
    headers: actorHeaders(),
    body: JSON.stringify({ ...payload, actorId: actor.actor_id })
  });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j.config;
}

export async function testAiProviderConnection(
  modelTier: ModelTier = 'fast'
): Promise<{ ok: boolean; provider: string; model: string; durationMs: number; noTrainingEnforced: boolean; message: string }> {
  const r = await fetch('/api/admin/ai-providers/test', {
    method: 'POST',
    headers: actorHeaders(),
    body: JSON.stringify({ modelTier })
  });
  return r.json();
}

// --- 2. Token Quota, Caching & Cost Governance ---
export async function fetchTokenQuotaSummary(monthKey?: string): Promise<TokenQuotaSummary> {
  const qs = monthKey ? `?month=${encodeURIComponent(monthKey)}` : '';
  const r = await fetch(`/api/admin/token-quota${qs}`, { cache: 'no-store' });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}

export async function saveTokenQuotaBudget(payload: {
  monthKey?: string;
  monthlyTokenLimit: number;
  alertThresholdPct: number;
  perUserRpmLimit: number;
  perUserHourlyTokenLimit: number;
  assumptions?: Record<string, string | number>;
}): Promise<TokenQuotaSummary> {
  const actor = getCurrentActorSnapshot();
  const r = await fetch('/api/admin/token-quota', {
    method: 'POST',
    headers: actorHeaders(),
    body: JSON.stringify({ ...payload, actorId: actor.actor_id })
  });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}

export async function fetchQuarterlyTokenReport(): Promise<Record<string, unknown>> {
  const r = await fetch('/api/admin/token-quota/quarterly-report', { cache: 'no-store' });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j.report;
}

export async function fetch15DayNoticeDraft(monthKey?: string): Promise<Record<string, unknown>> {
  const qs = monthKey ? `?month=${encodeURIComponent(monthKey)}` : '';
  const r = await fetch(`/api/admin/token-quota/notice-15d${qs}`, { cache: 'no-store' });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j.notice;
}

export async function clearAiResponseCache(): Promise<void> {
  const r = await fetch('/api/admin/ai-cache/clear', {
    method: 'POST',
    headers: actorHeaders(),
    body: '{}'
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
}

// --- 3. Agentic AI Management & Playground ---
export async function fetchAiAgents(): Promise<{
  agents: AiAgentConfig[];
  toolCatalog: AgentToolCatalogItem[];
  recentRuns: Array<Record<string, unknown>>;
}> {
  const r = await fetch('/api/admin/agents', { cache: 'no-store' });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return { agents: j.agents || [], toolCatalog: j.toolCatalog || [], recentRuns: j.recentRuns || [] };
}

export async function saveAiAgent(agent: Partial<AiAgentConfig>): Promise<AiAgentConfig> {
  const actor = getCurrentActorSnapshot();
  const r = await fetch('/api/admin/agents', {
    method: 'POST',
    headers: actorHeaders(),
    body: JSON.stringify({ ...agent, actorId: actor.actor_id })
  });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j.agent;
}

export async function deleteAiAgent(agentId: string): Promise<void> {
  const r = await fetch(`/api/admin/agents/${encodeURIComponent(agentId)}`, {
    method: 'DELETE',
    headers: actorHeaders()
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
}

export async function runAiAgent(
  agentId: string,
  goalPrompt: string,
  options?: { forceHitl?: boolean; title?: string; contextData?: unknown }
): Promise<AgentRunResult> {
  const actor = getCurrentActorSnapshot();
  const r = await fetch(`/api/admin/agents/${encodeURIComponent(agentId)}/run`, {
    method: 'POST',
    headers: actorHeaders(),
    body: JSON.stringify({
      goalPrompt,
      actorId: actor.actor_id,
      forceHitl: options?.forceHitl,
      title: options?.title,
      contextData: options?.contextData
    })
  });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}

export async function runScheduledAutonomousAgents(): Promise<{
  ok: boolean;
  executed: number;
  runs: AgentRunResult[];
}> {
  const r = await fetch('/api/admin/agents/run-scheduled', {
    method: 'POST',
    headers: actorHeaders(),
    body: '{}'
  });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}

// --- 4. HITL Pending Approval Queue ---
export async function fetchHitlQueue(
  status: 'all' | 'pending_approval' | 'approved' | 'edited_and_approved' | 'rejected' = 'all'
): Promise<{ pendingCount: number; items: HitlQueueItem[] }> {
  const r = await fetch(`/api/admin/hitl?status=${encodeURIComponent(status)}`, { cache: 'no-store' });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return { pendingCount: j.pendingCount || 0, items: j.items || [] };
}

export async function reviewHitlItem(
  hitlId: string,
  payload: {
    decision: 'approved' | 'edited_and_approved' | 'rejected';
    editedOutput?: Record<string, unknown> | null;
    reviewerNotes?: string;
  }
): Promise<void> {
  const actor = getCurrentActorSnapshot();
  const r = await fetch(`/api/admin/hitl/${encodeURIComponent(hitlId)}/review`, {
    method: 'POST',
    headers: actorHeaders(),
    body: JSON.stringify({
      ...payload,
      reviewerId: actor.actor_id,
      reviewerName: actor.actor_name || actor.actor_id
    })
  });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
}

// --- 5. NLP Sentiment, Severity & Executive Satisfaction Signals ---
export async function fetchNlpSignals(filters?: {
  includePending?: boolean;
  sentiment?: string;
  sourceType?: string;
  virtue?: string;
  search?: string;
}): Promise<NlpSignalsResponse> {
  const p = new URLSearchParams();
  if (filters?.includePending) p.set('includePending', '1');
  if (filters?.sentiment && filters.sentiment !== 'all') p.set('sentiment', filters.sentiment);
  if (filters?.sourceType && filters.sourceType !== 'all') p.set('sourceType', filters.sourceType);
  if (filters?.virtue && filters.virtue !== 'all') p.set('virtue', filters.virtue);
  if (filters?.search?.trim()) p.set('search', filters.search.trim());
  const r = await fetch(`/api/nlp-signals?${p.toString()}`, { cache: 'no-store' });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}

export async function analyzeNlpSignal(payload: {
  text?: string;
  sourceUrl?: string;
  sourceType: 'complaint' | 'news' | 'suggestion' | 'gov_web' | 'socialeye';
  sourceName?: string;
  province?: string;
  requireHitl?: boolean;
}): Promise<{ ok: boolean; signal: NlpSocialSignalItem; modelUsed: string; routedToHitl: boolean }> {
  const actor = getCurrentActorSnapshot();
  const r = await fetch('/api/nlp-signals/analyze', {
    method: 'POST',
    headers: actorHeaders(),
    body: JSON.stringify({ ...payload, actorId: actor.actor_id })
  });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}

export async function analyzeNlpSignalsBatch(payload: {
  items: Array<{ text: string; sourceType?: string; sourceName?: string; province?: string; sourceUrl?: string }>;
  defaultSourceType?: string;
  defaultSourceName?: string;
  defaultProvince?: string;
}): Promise<{ ok: boolean; processed: number; routedToHitlCount: number; signals: NlpSocialSignalItem[] }> {
  const actor = getCurrentActorSnapshot();
  const r = await fetch('/api/nlp-signals/analyze-batch', {
    method: 'POST',
    headers: actorHeaders(),
    body: JSON.stringify({ ...payload, actorId: actor.actor_id })
  });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}
