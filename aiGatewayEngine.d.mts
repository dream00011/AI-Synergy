import type { IncomingMessage, ServerResponse } from 'node:http';

export declare const AI_GOVERNANCE_DDL_PG: string;
export declare const AI_GOVERNANCE_DDL_SQLITE: string;
export declare const PROVIDER_PRESETS: Record<string, Record<string, unknown>>;

export interface AiGatewayEngine {
  seedDefaults(): Promise<void>;
  getProviderConfig(includeRawKeys?: boolean): Promise<Record<string, unknown>>;
  saveProviderConfig(body?: Record<string, unknown>, actorId?: string): Promise<Record<string, unknown>>;
  getMonthlyBudget(mKey?: string): Promise<Record<string, unknown>>;
  getTokenQuotaSummary(mKey?: string): Promise<Record<string, unknown>>;
  saveMonthlyBudget(body?: Record<string, unknown>, actorId?: string): Promise<Record<string, unknown>>;
  evaluateAndFireQuotaAlerts(mKey?: string): Promise<Record<string, unknown>>;
  chatCompletion(params: Record<string, unknown>): Promise<Record<string, unknown>>;
  buildQuarterlyReport(): Promise<Record<string, unknown>>;
  build15DayNoticeDraft(mKey?: string): Promise<Record<string, unknown>>;
  clearResponseCache(actorId?: string): Promise<Record<string, unknown>>;
  handleHttpRequest(
    req: IncomingMessage,
    res: ServerResponse,
    urlObj: URL,
    readJsonBody: (req: IncomingMessage) => Promise<unknown>
  ): Promise<boolean>;
}

export declare function createAiGatewayEngine(options: {
  getPgPool: () => unknown;
  sqliteDb: unknown;
  platformLogEngine?: unknown;
  sendAdminAlertNotification?: (subject: string, message: string) => Promise<unknown>;
}): AiGatewayEngine;
