// ============================================================================
// Standardized Structured JSON Export Utilities (UTF-8 Pretty-Print)
// Used across all MDC tables, datasets, Admin DB viewer, Agency Open API,
// Report Studio, Hackathon proposals/scoreboards, and PMS dashboards.
// Round-trip compatible with smartSpreadsheetParser.ts (.json import).
// ============================================================================

export type JsonPrivacyMode = 'pdpa_masked' | 'full_admin' | 'public_aggregate';

export interface StructuredJsonExportOptions {
  datasetName: string;
  source?: string;
  columns?: string[];
  records: Record<string, any>[];
  privacyMode?: JsonPrivacyMode;
  extraMeta?: Record<string, any>;
}

export interface StructuredJsonExportPayload {
  exportedAt: string;
  source: string;
  datasetName: string;
  totalRows: number;
  privacyMode: JsonPrivacyMode;
  columns: string[];
  records: Record<string, any>[];
  [key: string]: any;
}

export function sanitizeJsonFilename(filename: string, fallback = 'mdc_export'): string {
  const base = (filename || fallback)
    .replace(/\.json$/i, '')
    .replace(/\.csv$/i, '')
    .replace(/\.xlsx?$/i, '')
    .replace(/[\\/:*?"<>|]+/g, '_')
    .trim();
  return `${base || fallback}.json`;
}

export function collectColumnsFromRecords(records: Record<string, any>[]): string[] {
  const seen = new Set<string>();
  const cols: string[] = [];
  for (const row of records || []) {
    if (!row || typeof row !== 'object') continue;
    for (const key of Object.keys(row)) {
      if (!seen.has(key)) {
        seen.add(key);
        cols.push(key);
      }
    }
  }
  return cols;
}

export function matrixToRecordObjects(
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>
): Record<string, any>[] {
  return (rows || []).map((row) => {
    const obj: Record<string, any> = {};
    headers.forEach((header, idx) => {
      const val = row?.[idx];
      obj[header] = val === undefined ? '' : val;
    });
    return obj;
  });
}

export function buildStructuredJsonExport(
  options: StructuredJsonExportOptions
): StructuredJsonExportPayload {
  const records = Array.isArray(options.records) ? options.records : [];
  const columns =
    options.columns && options.columns.length > 0
      ? options.columns
      : collectColumnsFromRecords(records);

  return {
    exportedAt: new Date().toISOString(),
    source: options.source || 'Moral Data Center (MDC Synergy)',
    datasetName: options.datasetName || 'MDC Dataset',
    totalRows: records.length,
    privacyMode: options.privacyMode || 'public_aggregate',
    columns,
    ...(options.extraMeta || {}),
    records
  };
}

export function triggerJsonBlobDownload(payload: unknown, filename: string): void {
  const jsonText = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = sanitizeJsonFilename(filename);
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadStructuredJson(
  filename: string,
  options: StructuredJsonExportOptions
): StructuredJsonExportPayload {
  const payload = buildStructuredJsonExport(options);
  triggerJsonBlobDownload(payload, filename);
  return payload;
}

export function downloadObjectAsJson(filename: string, payload: unknown): void {
  triggerJsonBlobDownload(payload, filename);
}
