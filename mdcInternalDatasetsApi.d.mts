export interface MdcInternalDomainMeta {
  domainId: string;
  domainTitle: string;
  color: string;
  description: string;
  isSystem?: boolean;
  datasetCount?: number;
}

export interface MdcInternalDatasetCatalogItem {
  id: string;
  name: string;
  domainId: string;
  domainTitle: string;
  accentColor: string;
  engine: string;
  category: string;
  cleansingStatus: 'cleansed' | 'raw';
  geoGranularity: 'province' | 'region' | 'national';
  hasPersonalData: boolean;
  privacyMode: 'pdpa_masked' | 'public_aggregate';
  description: string;
  rowCount: number;
  columnCount: number;
  columns: Array<{ name: string; type: string }>;
  updatedAt?: string | null;
  endpoint: string;
  csvEndpoint: string;
}

export const MDC_INTERNAL_DOMAINS: MdcInternalDomainMeta[];
export const MDC_CORE_SYSTEM_DATASETS: Array<Record<string, any>>;

export function normalizeProvinceName(raw: string): string;
export function resolveRegionForProvince(provinceRaw: string): string | null;
export function maskPersonalName(raw: string): string;
export function applyPdpaMaskingToRows(
  datasetId: string,
  rows: Record<string, any>[],
  hasPersonalData: boolean
): {
  rows: Record<string, any>[];
  privacyMode: 'pdpa_masked' | 'public_aggregate';
  pdpaNotice: string | null;
};

export function buildInternalDatasetsCatalog(params: {
  cwd: string;
  distDir: string;
  provinceParam?: string;
  customMdcTopics?: any[];
  customMdcPoolRows?: any[];
  pgTableRowCounts?: Record<string, number>;
}): {
  domains: MdcInternalDomainMeta[];
  datasets: MdcInternalDatasetCatalogItem[];
};

export function resolveInternalDatasetPayload(params: {
  datasetId: string;
  cwd: string;
  distDir: string;
  provinceParam?: string;
  limitParam?: string | number | null;
  offsetParam?: string | number | null;
  searchParam?: string | null;
  formatParam?: string | null;
  agency: { agencyCode: string; agencyName: string; province: string };
  loadPostgresSystemTable?: (tableName: string) => Promise<Record<string, any>[]>;
  loadPostgresMdcCoreRow?: (id: string) => Promise<Record<string, any> | null>;
}): Promise<
  | { isCsv: true; filename: string; csvText: string }
  | { isCsv: false; jsonPayload: Record<string, any> }
  | null
>;
