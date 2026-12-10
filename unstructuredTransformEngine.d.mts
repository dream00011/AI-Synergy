import type { IncomingMessage, ServerResponse } from 'node:http';

export interface UnstructuredTransformEngineOptions {
  aiGatewayEngine: any;
  platformLogEngine?: any;
  cwd?: string;
  distDir?: string;
}

export interface UnstructuredTransformEngine {
  handleHttpRequest: (
    req: IncomingMessage,
    res: ServerResponse,
    urlObj: URL,
    readJsonBody: (req: IncomingMessage) => Promise<any>
  ) => Promise<boolean>;
  transformUnstructuredToTable: (
    body?: Record<string, any>,
    actorId?: string,
    actorRole?: string,
    traceId?: string
  ) => Promise<Record<string, any>>;
  registerDuckDbTableRecord: (
    payload?: Record<string, any>,
    actorId?: string,
    traceId?: string
  ) => Record<string, any>;
  deleteDuckDbTableRecord: (
    rawName: string,
    actorId?: string,
    traceId?: string
  ) => Record<string, any>;
  getMergedDuckDbTablesIndex: () => Record<string, any>;
  getMergedDuckDbTable: (tableName: string) => string | null;
}

export function createUnstructuredTransformEngine(
  options: UnstructuredTransformEngineOptions
): UnstructuredTransformEngine;
