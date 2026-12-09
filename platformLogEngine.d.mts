import type { IncomingMessage, ServerResponse } from 'node:http';

export declare const LOG_CATEGORIES: readonly string[];
export declare const LOG_LEVELS: readonly string[];
export declare const DEFAULT_RETENTION_DAYS: Record<string, number>;
export declare const PLATFORM_LOGS_DDL_PG: string;
export declare const PLATFORM_LOGS_DDL_SQLITE: string;

export declare function sanitizeString(input: unknown, maxLen?: number): string;
export declare function sanitizeObject(value: unknown, depth?: number): unknown;
export declare function generateTraceId(): string;
export declare function generateLogId(): string;
export declare function getClientIp(req: IncomingMessage): string;
export declare function normalizeLogEntry(raw?: Record<string, unknown>): Record<string, unknown>;

export interface PlatformLogEngine {
  enqueue(rawEntry: Record<string, unknown>): Record<string, unknown>;
  flush(drainAll?: boolean): Promise<number>;
  seedDefaultRetention(): Promise<void>;
  queryLogs(filters?: Record<string, unknown>): Promise<Record<string, unknown>>;
  queryStats(filters?: Record<string, unknown>): Promise<Record<string, unknown>>;
  queryTrace(traceId: string): Promise<Record<string, unknown>[]>;
  getRetentionPolicies(): Promise<Record<string, unknown>>;
  updateRetentionPolicies(updates: Record<string, unknown>, actorId?: string): Promise<Record<string, unknown>>;
  runRetentionCleanup(actorId?: string, dryRun?: boolean): Promise<Record<string, unknown>>;
  getEngineHealth(): Record<string, unknown>;
  handleHttpRequest(
    req: IncomingMessage,
    res: ServerResponse,
    urlObj: URL,
    readJsonBody: (req: IncomingMessage) => Promise<unknown>
  ): Promise<boolean>;
  shutdown(): Promise<void>;
}

export declare function createPlatformLogEngine(options: {
  getPgPool: () => unknown;
  sqliteDb: unknown;
  batchSize?: number;
  flushIntervalMs?: number;
  maxQueueSize?: number;
}): PlatformLogEngine;
