import type { IncomingMessage, ServerResponse } from 'node:http';

export interface AgenticOrchestrator {
  seedDefaults(): Promise<void>;
  listAgents(): Promise<Record<string, unknown>[]>;
  getAgentById(id: string): Promise<Record<string, unknown> | null>;
  upsertAgent(body?: Record<string, unknown>, actorId?: string): Promise<Record<string, unknown> | null>;
  deleteAgent(id: string, actorId?: string): Promise<Record<string, unknown>>;
  runAgent(params: Record<string, unknown>): Promise<Record<string, unknown>>;
  listAgentRuns(limit?: number): Promise<Record<string, unknown>[]>;
  listHitlQueue(statusFilter?: string): Promise<Record<string, unknown>>;
  reviewHitlItem(id: string, params: Record<string, unknown>): Promise<Record<string, unknown>>;
  listNlpSignals(filters?: Record<string, unknown>): Promise<Record<string, unknown>>;
  analyzeAndIngestNlpSignal(body?: Record<string, unknown>, actorId?: string, actorRole?: string, traceId?: string): Promise<Record<string, unknown>>;
  handleHttpRequest(
    req: IncomingMessage,
    res: ServerResponse,
    urlObj: URL,
    readJsonBody: (req: IncomingMessage) => Promise<unknown>
  ): Promise<boolean>;
}

export declare function createAgenticOrchestrator(options: {
  getPgPool: () => unknown;
  sqliteDb: unknown;
  aiGatewayEngine: unknown;
  platformLogEngine?: unknown;
}): AgenticOrchestrator;
