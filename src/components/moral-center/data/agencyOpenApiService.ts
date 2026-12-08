// ============================================================================
// Agency Open API Portal Service (PostgreSQL DB-MDC backed)
// Handles Agency API Keys, Live Catalog Discovery, Try-It-Live Testing & Snippets
// ============================================================================

import { getHierarchicalDomainConfigs } from './domainSynergyRegistryService';

export interface AgencyApiKeyRecord {
  agencyCode: string;
  agencyName: string;
  shortMenuLabel: string;
  ministry: string;
  province: string;
  apiKey: string;
  isActive: boolean;
  requestCount: number;
  lastUsedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface SynergyApiTopicItem {
  id: string;
  title: string;
  domainId: string;
  domainTitle: string;
  dimensionId: string;
  dimensionTitle: string;
  description: string;
  compatibilityScore: number;
  summaryHeadline: string;
  internalTableIds: string[];
  externalTableIds: string[];
  accentColor: string;
  endpointPath: string;
}

export interface SynergyApiDomainSummary {
  domainId: string;
  domainTitle: string;
  color: string;
  topicCount: number;
  endpointPath: string;
}

export interface LiveApiTestResult {
  ok: boolean;
  status: number;
  statusText: string;
  latencyMs: number;
  requestUrl: string;
  data: any;
  rawText: string;
  isCsv?: boolean;
  testedAt: string;
}

export interface MdcDatasetColumnMeta {
  name: string;
  type: string;
}

export interface MdcInternalDatasetItem {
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
  columns: MdcDatasetColumnMeta[];
  updatedAt?: string | null;
  endpoint: string;
  csvEndpoint: string;
}

export interface MdcInternalDatasetDomainSummary {
  domainId: string;
  domainTitle: string;
  color: string;
  description: string;
  isSystem: boolean;
  datasetCount: number;
}

export function getPublicApiBaseOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    const origin = window.location.origin;
    if (origin.includes('synergy.addpay.in.th')) return 'https://synergy.addpay.in.th';
    return origin;
  }
  return 'https://synergy.addpay.in.th';
}

export async function fetchAgencyApiKeysFromApi(): Promise<AgencyApiKeyRecord[]> {
  try {
    const res = await fetch('/api/pilot-sqlite/agency-api-keys', { cache: 'no-store' });
    if (!res.ok) return [];
    const json = await res.json();
    if (json?.ok && Array.isArray(json.agencies)) {
      return json.agencies as AgencyApiKeyRecord[];
    }
    return [];
  } catch {
    return [];
  }
}

export async function rotateAgencyApiKeyFromApi(agencyCode: string): Promise<AgencyApiKeyRecord | null> {
  const res = await fetch('/api/pilot-sqlite/agency-api-keys/rotate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ agencyCode })
  });
  const json = await res.json();
  if (!res.ok || !json?.ok) {
    throw new Error(json?.error || 'ไม่สามารถสร้าง API Key ใหม่ได้');
  }
  return json.agency as AgencyApiKeyRecord;
}

export function buildLocalFallbackSynergyTopics(provinceFilter: string): {
  domains: SynergyApiDomainSummary[];
  topics: SynergyApiTopicItem[];
} {
  const hierarchical = getHierarchicalDomainConfigs();
  const domains: SynergyApiDomainSummary[] = [];
  const topics: SynergyApiTopicItem[] = [];

  for (const dom of hierarchical) {
    let domCount = 0;
    for (const dim of dom.dimensions || []) {
      for (const init of dim.initiatives || []) {
        domCount++;
        topics.push({
          id: init.id,
          title: init.title,
          domainId: dom.domainId,
          domainTitle: dom.domainTitle,
          dimensionId: dim.id,
          dimensionTitle: dim.title,
          description: init.description || '',
          compatibilityScore: init.compatibilityScore || 85,
          summaryHeadline: init.summaryHeadline || '',
          internalTableIds: init.internalTableIds || [],
          externalTableIds: init.externalTableIds || [],
          accentColor: dom.color || '#0284c7',
          endpointPath: `/api/v1/synergy/topics/${encodeURIComponent(init.id)}?province=${encodeURIComponent(provinceFilter)}`
        });
      }
    }
    domains.push({
      domainId: dom.domainId,
      domainTitle: dom.domainTitle,
      color: dom.color || '#0284c7',
      topicCount: domCount,
      endpointPath: `/api/v1/synergy/domains/${encodeURIComponent(dom.domainId)}?province=${encodeURIComponent(provinceFilter)}`
    });
  }

  return { domains, topics };
}

export async function fetchSynergyTopicsCatalogFromApi(
  apiKey: string,
  provinceFilter: string
): Promise<{
  domains: SynergyApiDomainSummary[];
  topics: SynergyApiTopicItem[];
  fromLiveServer: boolean;
}> {
  const fallback = buildLocalFallbackSynergyTopics(provinceFilter);
  if (!apiKey) return { ...fallback, fromLiveServer: false };

  try {
    const res = await fetch(
      `/api/v1/synergy/topics?province=${encodeURIComponent(provinceFilter)}`,
      {
        headers: { 'X-API-Key': apiKey, Accept: 'application/json' },
        cache: 'no-store'
      }
    );
    if (!res.ok) return { ...fallback, fromLiveServer: false };
    const json = await res.json();
    if (!json?.ok || !Array.isArray(json.topics)) return { ...fallback, fromLiveServer: false };

    const domainColorMap = new Map<string, string>(
      (json.domains || []).map((d: any) => [d.domainId, d.color || '#0284c7'])
    );
    const localDescMap = new Map<string, string>(
      fallback.topics.map((t) => [t.id, t.description])
    );

    const topics: SynergyApiTopicItem[] = json.topics.map((t: any) => ({
      id: t.id,
      title: t.title,
      domainId: t.domainId,
      domainTitle: t.domainTitle,
      dimensionId: t.dimensionId,
      dimensionTitle: t.dimensionTitle || 'หัวข้อ Synergy',
      description: t.description || localDescMap.get(t.id) || t.summaryHeadline || '',
      compatibilityScore: Number(t.compatibilityScore || 85),
      summaryHeadline: t.summaryHeadline || '',
      internalTableIds: Array.isArray(t.internalTableIds) ? t.internalTableIds : [],
      externalTableIds: Array.isArray(t.externalTableIds) ? t.externalTableIds : [],
      accentColor: domainColorMap.get(t.domainId) || '#0284c7',
      endpointPath:
        t.endpoint ||
        `/api/v1/synergy/topics/${encodeURIComponent(t.id)}?province=${encodeURIComponent(provinceFilter)}`
    }));

    const domains: SynergyApiDomainSummary[] = (json.domains || []).map((d: any) => ({
      domainId: d.domainId,
      domainTitle: d.domainTitle,
      color: d.color || '#0284c7',
      topicCount: Number(d.topicCount || 0),
      endpointPath:
        d.endpoint ||
        `/api/v1/synergy/domains/${encodeURIComponent(d.domainId)}?province=${encodeURIComponent(provinceFilter)}`
    }));

    return { domains, topics, fromLiveServer: true };
  } catch {
    return { ...fallback, fromLiveServer: false };
  }
}

export async function executeLiveSynergyApiTest(
  endpointPath: string,
  apiKey: string
): Promise<LiveApiTestResult> {
  const origin = getPublicApiBaseOrigin();
  const requestUrl = `${origin}${endpointPath}`;
  const start = performance.now();
  try {
    const res = await fetch(endpointPath, {
      method: 'GET',
      headers: {
        'X-API-Key': apiKey,
        Accept: 'application/json'
      },
      cache: 'no-store'
    });
    const latencyMs = Math.max(1, Math.round(performance.now() - start));
    const contentType = String(res.headers.get('content-type') || '').toLowerCase();
    const rawText = await res.text();
    const isCsv = contentType.includes('text/csv') || endpointPath.includes('format=csv');
    let parsed: any = null;
    if (!isCsv) {
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = { raw: rawText };
      }
    }
    return {
      ok: res.ok,
      status: res.status,
      statusText: res.statusText || (res.ok ? 'OK' : 'Error'),
      latencyMs,
      requestUrl,
      data: parsed,
      rawText: isCsv ? rawText.replace(/^\uFEFF/, '') : JSON.stringify(parsed, null, 2),
      isCsv,
      testedAt: new Date().toLocaleTimeString('th-TH')
    };
  } catch (err: any) {
    const latencyMs = Math.max(1, Math.round(performance.now() - start));
    const errObj = { ok: false, error: String(err?.message || err) };
    return {
      ok: false,
      status: 0,
      statusText: 'Network Error',
      latencyMs,
      requestUrl,
      data: errObj,
      rawText: JSON.stringify(errObj, null, 2),
      testedAt: new Date().toLocaleTimeString('th-TH')
    };
  }
}

export interface ApiCodeSnippets {
  curl: string;
  javascript: string;
  python: string;
  powerbi: string;
}

export function buildApiCodeSnippets(params: {
  endpointPath: string;
  apiKey: string;
  topicTitle: string;
}): ApiCodeSnippets {
  const fullUrl = `${getPublicApiBaseOrigin()}${params.endpointPath}`;
  const key = params.apiKey || 'YOUR_API_KEY';

  const curl = `# เรียกใช้ข้อมูล: ${params.topicTitle}
curl -X GET "${fullUrl}" \\
  -H "X-API-Key: ${key}" \\
  -H "Accept: application/json"`;

  const javascript = `// JavaScript / TypeScript (Browser fetch หรือ Node.js 18+)
const response = await fetch("${fullUrl}", {
  method: "GET",
  headers: {
    "X-API-Key": "${key}",
    "Accept": "application/json"
  }
});

if (!response.ok) {
  throw new Error(\`HTTP \${response.status}: ตรวจสอบ API Key หรือพารามิเตอร์\`);
}

const data = await response.json();
console.log("หัวข้อ:", data.topic?.title || data.domain?.domainTitle || "รายการทั้งหมด");
console.log("ข้อมูลพื้นที่:", data.provinceHighlight || data.provinceFilter);
console.log("ตัวชี้วัด KPI:", data.kpis || data.topics);`;

  const python = `# Python 3 (ติดตั้งครั้งแรก: pip install requests)
import requests

url = "${fullUrl}"
headers = {
    "X-API-Key": "${key}",
    "Accept": "application/json"
}

resp = requests.get(url, headers=headers, timeout=15)
resp.raise_for_status()
data = resp.json()

print("สถานะ:", data.get("ok"))
print("สรุปผล:", data.get("executiveSummary") or f"จำนวน {data.get('totalTopics', 0)} หัวข้อ")
print("ข้อมูลจังหวัด:", data.get("provinceHighlight"))`;

  const powerbi = `// Power BI Desktop / Microsoft Excel (Power Query -> Blank Query -> Advanced Editor)
let
    ApiUrl = "${fullUrl}",
    ApiKey = "${key}",
    Source = Json.Document(
        Web.Contents(ApiUrl, [
            Headers = [
                #"X-API-Key" = ApiKey,
                #"Accept" = "application/json"
            ]
        ])
    ),
    // แปลงรายการ KPI หรือ Topics เป็นตารางพร้อมสร้างกราฟทันที
    ResultTable = if Record.HasFields(Source, "kpis") then
        Table.FromRecords(Source[kpis])
    else if Record.HasFields(Source, "topics") then
        Table.FromRecords(Source[topics])
    else
        Record.ToTable(Source)
in
    ResultTable`;

  return { curl, javascript, python, powerbi };
}

export async function fetchMdcInternalDatasetsCatalogFromApi(
  apiKey: string,
  provinceFilter: string
): Promise<{
  domains: MdcInternalDatasetDomainSummary[];
  datasets: MdcInternalDatasetItem[];
  fromLiveServer: boolean;
}> {
  if (!apiKey) {
    return { domains: [], datasets: [], fromLiveServer: false };
  }
  try {
    const res = await fetch(
      `/api/v1/datasets?province=${encodeURIComponent(provinceFilter)}`,
      {
        headers: { 'X-API-Key': apiKey, Accept: 'application/json' },
        cache: 'no-store'
      }
    );
    if (!res.ok) return { domains: [], datasets: [], fromLiveServer: false };
    const json = await res.json();
    if (!json?.ok || !Array.isArray(json.datasets)) {
      return { domains: [], datasets: [], fromLiveServer: false };
    }
    return {
      domains: Array.isArray(json.domains) ? json.domains : [],
      datasets: json.datasets as MdcInternalDatasetItem[],
      fromLiveServer: true
    };
  } catch {
    return { domains: [], datasets: [], fromLiveServer: false };
  }
}

export function buildDatasetApiCodeSnippets(params: {
  endpointPath: string;
  csvEndpointPath: string;
  apiKey: string;
  datasetName: string;
}): ApiCodeSnippets {
  const origin = getPublicApiBaseOrigin();
  const fullUrl = `${origin}${params.endpointPath}`;
  const fullCsvUrl = `${origin}${params.csvEndpointPath}`;
  const key = params.apiKey || 'YOUR_API_KEY';

  const curl = `# ดึงชุดข้อมูลภายในศูนย์คุณธรรม (JSON): ${params.datasetName}
curl -X GET "${fullUrl}" \\
  -H "X-API-Key: ${key}" \\
  -H "Accept: application/json"

# หรือดาวน์โหลดเป็นไฟล์ CSV (UTF-8 BOM เปิดใน Excel ได้ทันที)
curl -X GET "${fullCsvUrl}" \\
  -H "X-API-Key: ${key}" \\
  -o "${params.endpointPath.split('/').pop()?.split('?')[0] || 'dataset'}.csv"`;

  const javascript = `// JavaScript / TypeScript (Browser fetch หรือ Node.js 18+)
const response = await fetch("${fullUrl}", {
  method: "GET",
  headers: {
    "X-API-Key": "${key}",
    "Accept": "application/json"
  }
});

if (!response.ok) {
  throw new Error(\`HTTP \${response.status}: ตรวจสอบ API Key หรือรหัสชุดข้อมูล\`);
}

const payload = await response.json();
console.log("ชุดข้อมูล:", payload.dataset?.name);
console.log("การกรองพื้นที่:", payload.provinceFilterMode, payload.provinceFilterNote);
console.log("จำนวนแถวทั้งหมด:", payload.pagination?.total, "คืนค่า:", payload.records?.length);
console.table(payload.records?.slice(0, 5));`;

  const python = `# Python 3 (pip install requests pandas)
import requests
import pandas as pd

url = "${fullUrl}"
headers = {"X-API-Key": "${key}", "Accept": "application/json"}

resp = requests.get(url, headers=headers, timeout=20)
resp.raise_for_status()
payload = resp.json()

df = pd.DataFrame(payload.get("records", []))
print("ชุดข้อมูล:", payload.get("dataset", {}).get("name"))
print("โหมด PDPA:", payload.get("privacyMode"), "| Pagination:", payload.get("pagination"))
print(df.head())`;

  const powerbi = `// Power BI Desktop / Microsoft Excel (Power Query -> Blank Query -> Advanced Editor)
// วิธีที่ 1: ดึง JSON พร้อม Metadata (หรือเปลี่ยน ApiUrl เป็น ?format=csv แล้วใช้ Csv.Document)
let
    ApiUrl = "${fullUrl}",
    ApiKey = "${key}",
    Source = Json.Document(
        Web.Contents(ApiUrl, [
            Headers = [
                #"X-API-Key" = ApiKey,
                #"Accept" = "application/json"
            ]
        ])
    ),
    RecordsList = Source[records],
    ResultTable = Table.FromRecords(RecordsList)
in
    ResultTable`;

  return { curl, javascript, python, powerbi };
}
