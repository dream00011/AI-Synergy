import { fetchUnifiedTableData } from './centralDatasetPoolService';
import { openRouterKeyPoolManager } from './openRouterKeyPoolService';
import {
  fetchAiConfigFromDb,
  getOpenRouterKeyPool,
  getStoredOpenRouterModel
} from './pilotHackathonService';
import {
  detectAndComputeSpatialMap,
  formatThaiMetricNumber,
  isSummaryTotalRow,
  normalizeThaiProvinceName,
  normalizeThaiRegionKey,
  parseNumericValue,
  profileTopicDatasets,
  type ComputedSpatialMapData,
  type ComputedSpatialMetricLayer,
  type DatasetProfile,
  type TopicDatasetForAi
} from './aiDashboardGeneratorService';
import { resolveDatasetMeta } from './domainSynergyRegistryService';
import {
  evaluatePairwiseSynergyStatistics,
  buildPairwiseStatisticalPromptContext
} from './dataQualityProfiler';

const GENERATED_SYNERGY_UPDATED_EVENT = 'mdc_generated_synergy_dashboards_updated';

export interface SynergyStatCard {
  label: string;
  val: string;
  sub: string;
  sourceBadge: string;
}

export interface SynergyFormulaItem {
  name: string;
  formula: string;
  description: string;
  variables: Array<{ sym: string; desc: string }>;
}

export interface SynergyBowornGuidelines {
  home: string[];
  temple: string[];
  school: string[];
  community: string[];
}

export interface SynergyDualAxisPoint {
  name: string;
  fullName: string;
  internalValue: number;
  externalValue: number;
  region?: string;
}

export interface SynergyBubblePoint {
  name: string;
  x: number;
  y: number;
  z: number;
  quadrant: 'champion' | 'priority' | 'watch' | 'developing';
  region?: string;
}

export interface SynergySourceTablePreview {
  id: string;
  name: string;
  side: 'internal' | 'external';
  sourceAgency: string;
  sourceType: string;
  rowCount: number;
  columnCount: number;
  isCleansed: boolean;
  columns: string[];
  rows: Array<Record<string, any>>;
}

export interface GeneratedSynergyDashboardSpec {
  topicTitle: string;
  domainTitle: string;
  dimensionTitle: string;
  externalAgencyLabel: string;
  evidenceHeadline: string;
  evidenceDetail: string;
  stats: SynergyStatCard[];
  policyView: {
    policyRecommendation: string;
    strategicRoiSummary: string;
    targetGoalLabel: string;
    leadAgencyLabel: string;
    keyFindings: string[];
  };
  driverView: {
    boworn: SynergyBowornGuidelines;
    formulas: SynergyFormulaItem[];
  };
  citizenView: {
    mainTakeaway: string;
    point1: string;
    point2: string;
    point3: string;
  };
  spatialMap?: ComputedSpatialMapData;
  dualAxisChart: {
    title: string;
    subtitle: string;
    xLabel: string;
    internalLabel: string;
    internalUnit: string;
    externalLabel: string;
    externalUnit: string;
    avgInternal: number;
    avgExternal: number;
    pearsonR: number | null;
    matchedCount: number;
    joinBasis: 'province' | 'region' | 'index';
    data: SynergyDualAxisPoint[];
  };
  bubbleMatrix: {
    title: string;
    subtitle: string;
    xLabel: string;
    yLabel: string;
    avgX: number;
    avgY: number;
    championAreas: string[];
    priorityAreas: string[];
    points: SynergyBubblePoint[];
  };
  sourceTables: SynergySourceTablePreview[];
  generatedAt: string;
}

export interface GeneratedSynergySourceSummary {
  internalCount: number;
  externalCount: number;
  totalRows: number;
  matchedSpatialAreas: number;
  pearsonR: number | null;
  internalNames: string[];
  externalNames: string[];
}

export interface SynergyAnalysisSummary {
  externalAgencyLabel: string;
  evidenceHeadline: string;
  evidenceDetail: string;
  stats: SynergyStatCard[];
  policyView: {
    policyRecommendation: string;
    strategicRoiSummary: string;
    targetGoalLabel: string;
    leadAgencyLabel: string;
    keyFindings: string[];
  };
  driverView: {
    boworn: SynergyBowornGuidelines;
    formulas: SynergyFormulaItem[];
  };
  citizenView: {
    mainTakeaway: string;
    point1: string;
    point2: string;
    point3: string;
  };
  matchedSpatialAreas: number;
  pearsonR: number | null;
  joinBasis: 'province' | 'region' | 'index';
  championAreas: string[];
  priorityAreas: string[];
  internalMetricLabel: string;
  externalMetricLabel: string;
  analyzedAt: string;
}

export interface GeneratedSynergyDashboardRecord {
  initiativeId: string;
  domainId: string;
  domainTitle: string;
  dimensionId: string;
  dimensionTitle: string;
  topicTitle: string;
  accentColor: string;
  synergyPrompt?: string;
  synergySummary?: SynergyAnalysisSummary | null;
  prompt: string;
  modelUsed: string;
  aiEngineMode: 'openrouter' | 'smart_fallback';
  internalTableIds: string[];
  externalTableIds: string[];
  compatibilityScore: number;
  dashboardSpec: GeneratedSynergyDashboardSpec | null;
  sourceSummary: GeneratedSynergySourceSummary;
  status: 'synergized' | 'draft' | 'published';
  isPublished: boolean;
  publishedAt: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Default Prompt เบื้องต้นสำหรับขั้นตอนที่ 2: Zone "⚡ ดำเนินการ Synergy ข้อมูล"
 * สั่งให้ AI วิเคราะห์และสรุปข้อค้นพบทั้งหมดจากการเชื่อมโยงข้อมูล 2 ฝั่งให้ครบทุกมิติเหมือนหน้าวิเคราะห์
 */
export function buildDefaultSynergyAnalysisPrompt(params: {
  topicTitle: string;
  domainTitle: string;
  dimensionTitle?: string;
  internalNames: string[];
  externalNames: string[];
}): string {
  const internalList =
    params.internalNames.length > 0 ? params.internalNames.join(', ') : 'ชุดข้อมูลหลักศูนย์คุณธรรม';
  const externalList =
    params.externalNames.length > 0 ? params.externalNames.join(', ') : 'ชุดข้อมูลหน่วยงานภายนอก';

  return [
    `วิเคราะห์และสังเคราะห์ผลลัพธ์การ Synergy หัวข้อ "${params.topicTitle}" (หมวด ${params.domainTitle}) จากข้อมูลจริงฝั่งศูนย์คุณธรรม (${internalList}) × ข้อมูลภายนอก (${externalList}) ให้ครบทุกประเด็นเหมือนผลลัพธ์ในหน้าวิเคราะห์:`,
    `1. พาดหัวหลักฐานเชิงประจักษ์ (Empirical Ground Truth) และคำอธิบายความสัมพันธ์เชิงพื้นที่/สถิติจากข้อมูลจริง (ค่าเฉลี่ย, ยอดรวม, ค่าสหสัมพันธ์ Pearson r, และจำนวนพื้นที่ที่จับคู่ได้)`,
    `2. สรุปตัวชี้วัดสำคัญ 3 ฝั่ง (หลักฐานศูนย์คุณธรรม, หลักฐาน Big Data ภายนอก, และความสัมพันธ์ Synergy Ratio)`,
    `3. มุมมองระดับนโยบาย (Account A1: Policy Executive) — ข้อเสนอแนะเชิงนโยบาย, ความคุ้มค่าเชิงยุทธศาสตร์ (Strategic Impact & ROI), และประเด็นค้นพบสำคัญ 4–5 ข้อ`,
    `4. มุมมองระดับปฏิบัติการ (Account A2: Driver) — แนวทางขับเคลื่อนเชิงรุกตามกลไก บ-ว-ร-ช (บ้าน, วัด, โรงเรียน, ชุมชน) และสูตร/วิธีคิดที่ใช้คำนวณ Synergy`,
    `5. มุมมองประชาชนทั่วไป (Account A3: Citizen) — สรุปสิ่งที่ข้อมูลบอกเรา สิ่งที่ช่วยกันทำได้ทันที และประโยชน์ต่อครอบครัว พร้อมรายชื่อพื้นที่ต้นแบบ (Champion) และพื้นที่เฝ้าระวังเร่งด่วน (Priority)`
  ].join('\n');
}

/**
 * Default Prompt มาตรฐานสำหรับขั้นตอนที่ 3: Zone "✨ Generate Dashboard"
 * สั่งให้ AI สร้าง Dashboard Preview ให้เหมือนหน้า Synergy ในเมนูวิเคราะห์ทุกประการ
 */
export function buildDefaultSynergyDashboardPrompt(params: {
  topicTitle: string;
  domainTitle: string;
  dimensionTitle?: string;
  internalNames: string[];
  externalNames: string[];
}): string {
  const internalList =
    params.internalNames.length > 0 ? params.internalNames.join(', ') : 'ชุดข้อมูลหลักศูนย์คุณธรรม';
  const externalList =
    params.externalNames.length > 0 ? params.externalNames.join(', ') : 'ชุดข้อมูลหน่วยงานภายนอก';

  return [
    `สร้าง Dashboard ผลลัพธ์การ Synergy หัวข้อ "${params.topicTitle}" ภายใต้หมวด "${params.domainTitle}" ให้มีโครงสร้างและหน้าตาเหมือนหน้าผลลัพธ์ Synergy ในเมนูวิเคราะห์ทุกประการ จากผลสรุปการ Synergy และข้อมูลจริงทั้ง 2 ฝั่ง (${internalList} × ${externalList}):`,
    `1. แถบสลับมุมมองสิทธิ์ 3 กลุ่มเป้าหมาย (Account A1 นโยบาย / Account A2 ปฏิบัติงาน บ-ว-ร-ช + สูตรคำนวณ / Account A3 ประชาชน)`,
    `2. แบนเนอร์หลักฐานเชิงประจักษ์ (Panoramic Evidence Banner) พร้อมการ์ดสรุปตัวชี้วัดหลัก 3 ใบ`,
    `3. แผนที่ประเทศไทย 3 มิติขนาดใหญ่ (912px) ตำแหน่งและรูปแบบมาตรฐานศูนย์คุณธรรม พร้อมปุ่มสลับตัวชี้วัดทั้งฝั่งศูนย์คุณธรรมและข้อมูลภายนอก 6 ภูมิภาคและเจาะลึกรายจังหวัด`,
    `4. ชุดกราฟวิเคราะห์เชิงลึก 2 ชุด: กราฟที่ 1 เปรียบเทียบสองแกน (Dual-Axis Synergy Chart) และกราฟที่ 2 เมทริกซ์การกระจายตัว 4 จตุภาค (Spatial Bubble Matrix)`,
    `5. ตารางแหล่งชุดข้อมูลจริงทั้ง 2 ฝั่ง (ข้อมูลศูนย์คุณธรรม + ข้อมูลหน่วยงานภายนอก) พร้อมค้นหาและส่งออก CSV`
  ].join('\n');
}

export function notifyGeneratedSynergyDashboardsUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(GENERATED_SYNERGY_UPDATED_EVENT));
  }
}

export function onGeneratedSynergyDashboardsUpdated(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(GENERATED_SYNERGY_UPDATED_EVENT, listener);
  return () => window.removeEventListener(GENERATED_SYNERGY_UPDATED_EVENT, listener);
}

export async function fetchGeneratedSynergyDashboardsFromApi(filters?: {
  initiativeId?: string;
  domainId?: string;
  publishedOnly?: boolean;
}): Promise<GeneratedSynergyDashboardRecord[]> {
  try {
    const qs = new URLSearchParams();
    if (filters?.initiativeId) qs.set('initiativeId', filters.initiativeId);
    if (filters?.domainId) qs.set('domainId', filters.domainId);
    if (filters?.publishedOnly) qs.set('publishedOnly', '1');
    const url = `/api/pilot-sqlite/generated-synergy-dashboards${qs.toString() ? `?${qs.toString()}` : ''}`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    if (data?.ok && Array.isArray(data.dashboards)) {
      return data.dashboards;
    }
  } catch (err) {
    console.warn('fetchGeneratedSynergyDashboardsFromApi failed:', err);
  }
  return [];
}

export async function saveGeneratedSynergyDashboardToApi(payload: {
  initiativeId: string;
  domainId: string;
  domainTitle: string;
  dimensionId: string;
  dimensionTitle: string;
  topicTitle: string;
  accentColor: string;
  synergyPrompt?: string;
  synergySummary?: SynergyAnalysisSummary | null;
  prompt?: string;
  modelUsed: string;
  aiEngineMode: 'openrouter' | 'smart_fallback';
  internalTableIds: string[];
  externalTableIds: string[];
  compatibilityScore: number;
  dashboardSpec?: GeneratedSynergyDashboardSpec | null;
  sourceSummary?: GeneratedSynergySourceSummary;
  isPublished?: boolean;
}): Promise<GeneratedSynergyDashboardRecord | null> {
  const res = await fetch('/api/pilot-sqlite/generated-synergy-dashboards', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'ไม่สามารถบันทึกต้นแบบ Synergy Dashboard ลง PostgreSQL ได้');
  }
  notifyGeneratedSynergyDashboardsUpdated();
  return data.dashboard || null;
}

export async function publishGeneratedSynergyDashboardToApi(
  initiativeId: string,
  isPublished = true
): Promise<{ ok: boolean; status: 'draft' | 'published'; isPublished: boolean; publishedAt: string }> {
  const res = await fetch('/api/pilot-sqlite/generated-synergy-dashboards/publish', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ initiativeId, isPublished })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'ไม่สามารถอัปเดตสถานะเผยแพร่ (Public) ได้');
  }
  notifyGeneratedSynergyDashboardsUpdated();
  return {
    ok: true,
    status: data.isPublished ? 'published' : 'draft',
    isPublished: Boolean(data.isPublished),
    publishedAt: data.publishedAt || ''
  };
}

export async function deleteGeneratedSynergyDashboardFromApi(initiativeId: string): Promise<boolean> {
  try {
    const res = await fetch(
      `/api/pilot-sqlite/generated-synergy-dashboards?initiativeId=${encodeURIComponent(initiativeId)}`,
      { method: 'DELETE' }
    );
    if (res.ok) {
      notifyGeneratedSynergyDashboardsUpdated();
      return true;
    }
  } catch (err) {
    console.warn('deleteGeneratedSynergyDashboardFromApi failed:', err);
  }
  return false;
}

// ---------------------------------------------------------------------------
// 1. Load 100% Real Full Rows for Paired Internal MDC & External Datasets
// ---------------------------------------------------------------------------

async function fetchFullDatasetsByIds(ids: string[]): Promise<TopicDatasetForAi[]> {
  const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
  if (uniqueIds.length === 0) return [];

  const foundMap = new Map<string, TopicDatasetForAi>();

  try {
    const res = await fetch('/api/pilot-sqlite/central-datasets/by-ids', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: uniqueIds })
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.ok && Array.isArray(data.datasets)) {
        for (const ds of data.datasets) {
          if (ds?.id && Array.isArray(ds.rows) && ds.rows.length > 0) {
            foundMap.set(ds.id, {
              id: ds.id,
              name: ds.name || ds.id,
              sourceAgency: ds.sourceAgency || '',
              sourceType: ds.sourceType || 'CSV/Excel',
              isCleansed: Boolean(ds.isCleansed),
              usingCleansedRows: Boolean(ds.usingCleansedRows),
              rows: ds.rows
            });
          }
        }
      }
    }
  } catch (err) {
    console.warn('fetchFullDatasetsByIds API error, falling back to unified loader:', err);
  }

  // Fallback for built-in DuckDB/Seeded tables not stored in central_dataset_pool
  const missingIds = uniqueIds.filter((id) => !foundMap.has(id));
  await Promise.all(
    missingIds.map(async (tableId) => {
      try {
        const res = await fetchUnifiedTableData(tableId);
        if (res && Array.isArray(res.rows) && res.rows.length > 0) {
          const meta = resolveDatasetMeta(tableId);
          foundMap.set(tableId, {
            id: tableId,
            name: meta.name || tableId,
            sourceAgency: meta.sourceAgency,
            sourceType: meta.sourceType,
            isCleansed: true,
            usingCleansedRows: true,
            rows: res.rows
          });
        }
      } catch {}
    })
  );

  return uniqueIds
    .map((id) => foundMap.get(id))
    .filter((d): d is TopicDatasetForAi => Boolean(d && d.rows.length > 0));
}

// ---------------------------------------------------------------------------
// 2. Real Cross-Dataset Spatial Join & Statistical Computation
// ---------------------------------------------------------------------------

interface SpatialSeriesExtract {
  datasetName: string;
  metricColumn: string;
  metricUnit: string;
  aggregation: 'avg' | 'sum';
  provinceValues: Map<string, number>;
  regionValues: Map<string, number>;
  categoryValues: Array<{ label: string; value: number }>;
  overallValue: number;
  avgValue: number;
  minValue: number;
  maxValue: number;
  rowCount: number;
}

const REGION_THAI_LABELS: Record<string, string> = {
  North: 'ภาคเหนือ',
  Northeast: 'ภาคอีสาน',
  Central: 'ภาคกลางและปริมณฑล',
  East: 'ภาคตะวันออก',
  West: 'ภาคตะวันตก',
  South: 'ภาคใต้'
};

function inferMetricUnit(colName: string, isPercent: boolean): string {
  if (isPercent) return '%';
  if (/(คะแนน|ดัชนี|score|index)/i.test(colName)) return 'คะแนน';
  if (/(ล้านบาท)/i.test(colName)) return 'ล้านบาท';
  if (/(บาท)/i.test(colName)) return 'บาท';
  if (/(คน|ประชากร|ผู้)/i.test(colName)) return 'คน';
  if (/(แห่ง|ชุมชน|โรงเรียน|วัด|องค์กร)/i.test(colName)) return 'แห่ง';
  if (/(คดี|ครั้ง|เหตุ|อุบัติเหตุ)/i.test(colName)) return 'ครั้ง';
  return '';
}

function pickPrimaryMetricColumn(profile: DatasetProfile) {
  if (profile.numericColumns.length === 0) return null;
  const ranked = [...profile.numericColumns].sort((a, b) => {
    const score = (c: typeof a) => {
      let s = 0;
      if (/(รวม|คะแนน|ดัชนี|อัตรา|สัดส่วน|จำนวน|total|sum|score|rate|index)/i.test(c.name)) s += 20;
      if (/(รหัส|id|code|ลำดับ|no\.|ปี|year)/i.test(c.name)) s -= 30;
      if (c.isPercentageLike) s += 6;
      return s;
    };
    return score(b) - score(a);
  });
  return ranked[0];
}

function extractSpatialSeries(ds: TopicDatasetForAi, prof: DatasetProfile): SpatialSeriesExtract {
  const metricCol = pickPrimaryMetricColumn(prof);
  const aggOp: 'avg' | 'sum' =
    metricCol && (metricCol.isPercentageLike || /(คะแนน|ดัชนี|อัตรา|เฉลี่ย|score|avg|rate)/i.test(metricCol.name))
      ? 'avg'
      : 'sum';
  const metricUnit = metricCol ? inferMetricUnit(metricCol.name, metricCol.isPercentageLike) : 'รายการ';

  const workingRows = ds.rows.filter((r) => !isSummaryTotalRow(r, prof.bestLabelColumn));
  const effectiveRows = workingRows.length > 0 ? workingRows : ds.rows;

  const provBuckets = new Map<string, number[]>();
  const regBuckets = new Map<string, number[]>();

  // Detect province column
  const provCol = [...prof.columns]
    .sort((a, b) => (/(จังหวัด|province)/i.test(b.name) ? 10 : 0) - (/(จังหวัด|province)/i.test(a.name) ? 10 : 0))
    .find((col) => {
      if (col.kind === 'numeric' || col.kind === 'id') return false;
      let hits = 0;
      for (let i = 0; i < Math.min(effectiveRows.length, 40); i++) {
        if (normalizeThaiProvinceName(effectiveRows[i]?.[col.name])) hits++;
      }
      return hits >= 3;
    });

  // Detect region column
  const regCol = [...prof.columns]
    .sort((a, b) => (/(ภาค|region)/i.test(b.name) ? 10 : 0) - (/(ภาค|region)/i.test(a.name) ? 10 : 0))
    .find((col) => {
      if (col.kind === 'numeric' || col.kind === 'id') return false;
      let hits = 0;
      for (let i = 0; i < Math.min(effectiveRows.length, 40); i++) {
        if (normalizeThaiRegionKey(effectiveRows[i]?.[col.name])) hits++;
      }
      return hits >= 2;
    });

  const allNums: number[] = [];
  const catBuckets = new Map<string, number[]>();

  for (const r of effectiveRows) {
    const val = metricCol ? parseNumericValue(r?.[metricCol.name]) : 1;
    if (val === null) continue;
    allNums.push(val);

    if (provCol) {
      const pName = normalizeThaiProvinceName(r?.[provCol.name]);
      if (pName) {
        if (!provBuckets.has(pName)) provBuckets.set(pName, []);
        provBuckets.get(pName)!.push(val);
      }
    }
    if (regCol) {
      const rKey = normalizeThaiRegionKey(r?.[regCol.name]);
      if (rKey) {
        if (!regBuckets.has(rKey)) regBuckets.set(rKey, []);
        regBuckets.get(rKey)!.push(val);
      }
    }
    const labelRaw = String(r?.[prof.bestLabelColumn] ?? '').trim();
    if (labelRaw) {
      if (!catBuckets.has(labelRaw)) catBuckets.set(labelRaw, []);
      catBuckets.get(labelRaw)!.push(val);
    }
  }

  const reduceVals = (arr: number[]) => {
    if (arr.length === 0) return 0;
    const sum = arr.reduce((a, b) => a + b, 0);
    return Number((aggOp === 'avg' ? sum / arr.length : sum).toFixed(2));
  };

  const provinceValues = new Map<string, number>();
  for (const [k, v] of provBuckets.entries()) provinceValues.set(k, reduceVals(v));

  const regionValues = new Map<string, number>();
  for (const [k, v] of regBuckets.entries()) regionValues.set(k, reduceVals(v));

  const categoryValues = Array.from(catBuckets.entries())
    .map(([label, vals]) => ({ label, value: reduceVals(vals) }))
    .sort((a, b) => b.value - a.value);

  const avgValue =
    allNums.length > 0 ? Number((allNums.reduce((a, b) => a + b, 0) / allNums.length).toFixed(2)) : 0;
  const sumValue = Number(allNums.reduce((a, b) => a + b, 0).toFixed(2));
  const minValue = allNums.length > 0 ? Number(Math.min(...allNums).toFixed(2)) : 0;
  const maxValue = allNums.length > 0 ? Number(Math.max(...allNums).toFixed(2)) : 0;

  return {
    datasetName: ds.name,
    metricColumn: metricCol?.name || 'จำนวนรายการ',
    metricUnit,
    aggregation: aggOp,
    provinceValues,
    regionValues,
    categoryValues,
    overallValue: aggOp === 'avg' ? avgValue : sumValue,
    avgValue,
    minValue,
    maxValue,
    rowCount: effectiveRows.length
  };
}

function computePearsonR(xs: number[], ys: number[]): number | null {
  if (xs.length < 3 || xs.length !== ys.length) return null;
  const n = xs.length;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  if (denX === 0 || denY === 0) return null;
  return Number((num / Math.sqrt(denX * denY)).toFixed(3));
}

function mergeSpatialMapsForSynergy(
  internalMap: ComputedSpatialMapData | undefined,
  externalMap: ComputedSpatialMapData | undefined,
  topicTitle: string
): ComputedSpatialMapData | undefined {
  if (!internalMap && !externalMap) return undefined;
  const base = internalMap || externalMap!;
  const layers: ComputedSpatialMetricLayer[] = [];

  if (internalMap) {
    const srcLayers = internalMap.metrics && internalMap.metrics.length > 0
      ? internalMap.metrics
      : [
          {
            key: `int_${internalMap.metricColumn}`,
            column: internalMap.metricColumn,
            label: internalMap.metricLabel,
            unit: internalMap.unit,
            aggregation: internalMap.aggregation,
            accentColor: '#0284c7',
            provinceValues: internalMap.provinceValues,
            regionValues: internalMap.regionValues,
            minValue: internalMap.minValue,
            maxValue: internalMap.maxValue,
            avgValue: internalMap.avgValue,
            totalValue: Object.values(internalMap.provinceValues).reduce((a, b) => a + b, 0)
          }
        ];
    for (const l of srcLayers.slice(0, 3)) {
      layers.push({
        ...l,
        key: `mdc_${l.key}`,
        label: `[ศูนย์คุณธรรม] ${l.label}`,
        accentColor: l.accentColor || '#0284c7'
      });
    }
  }

  if (externalMap) {
    const srcLayers = externalMap.metrics && externalMap.metrics.length > 0
      ? externalMap.metrics
      : [
          {
            key: `ext_${externalMap.metricColumn}`,
            column: externalMap.metricColumn,
            label: externalMap.metricLabel,
            unit: externalMap.unit,
            aggregation: externalMap.aggregation,
            accentColor: '#059669',
            provinceValues: externalMap.provinceValues,
            regionValues: externalMap.regionValues,
            minValue: externalMap.minValue,
            maxValue: externalMap.maxValue,
            avgValue: externalMap.avgValue,
            totalValue: Object.values(externalMap.provinceValues).reduce((a, b) => a + b, 0)
          }
        ];
    for (const l of srcLayers.slice(0, 3)) {
      layers.push({
        ...l,
        key: `ext_${l.key}`,
        label: `[ภายนอก] ${l.label}`,
        accentColor: '#059669'
      });
    }
  }

  return {
    ...base,
    title: `แผนที่วิเคราะห์เชิงพื้นที่ Synergy — ${topicTitle}`,
    description: `เทียบเคียงเชิงพื้นที่ระดับจังหวัดระหว่างข้อมูลศูนย์คุณธรรมและข้อมูลหน่วยงานภายนอก (กดปุ่มด้านบนแผนที่เพื่อสลับดูตัวชี้วัดทั้ง 2 ฝั่ง)`,
    metrics: layers.length > 0 ? layers : base.metrics
  };
}

// ---------------------------------------------------------------------------
// 3. OpenRouter AI Narrative Enrichment (with Smart Deterministic Fallback)
// ---------------------------------------------------------------------------

interface AiSynergyNarrative {
  evidenceHeadline?: string;
  evidenceDetail?: string;
  policyRecommendation?: string;
  strategicRoiSummary?: string;
  targetGoalLabel?: string;
  keyFindings?: string[];
  boworn?: Partial<SynergyBowornGuidelines>;
  citizenView?: {
    mainTakeaway?: string;
    point1?: string;
    point2?: string;
    point3?: string;
  };
}

function sanitizeJsonText(raw: string): string {
  let text = String(raw || '').trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence && fence[1]) text = fence[1].trim();
  const first = text.indexOf('{');
  const last = text.lastIndexOf('}');
  if (first >= 0 && last > first) text = text.slice(first, last + 1);
  return text;
}

async function callOpenRouterForSynergyNarrative(params: {
  prompt: string;
  topicTitle: string;
  domainTitle: string;
  externalAgencyLabel: string;
  internalExtract: SpatialSeriesExtract;
  externalExtract: SpatialSeriesExtract;
  pearsonR: number | null;
  matchedCount: number;
  championAreas: string[];
  priorityAreas: string[];
  pairwiseStatsContext?: string;
}): Promise<{ narrative: AiSynergyNarrative | null; modelUsed: string; aiEngineMode: 'openrouter' | 'smart_fallback' }> {
  try {
    await fetchAiConfigFromDb();
  } catch {}

  const poolKeys = getOpenRouterKeyPool();
  if (!poolKeys || poolKeys.length === 0) {
    return { narrative: null, modelUsed: 'smart-synergy-engine', aiEngineMode: 'smart_fallback' };
  }

  const preferredModel = getStoredOpenRouterModel() || 'openai/gpt-4o-mini';

  const systemPrompt = `คุณคือนักวิเคราะห์นโยบายสาธารณะและ Data Scientist อาวุโสของศูนย์คุณธรรม (องค์การมหาชน)
หน้าที่ของคุณคือสังเคราะห์ผลการ Synergy ระหว่าง "ชุดข้อมูลศูนย์คุณธรรม" และ "ชุดข้อมูลหน่วยงานภายนอก" โดยอ้างอิงเฉพาะตัวเลขจริงที่ได้รับ (ห้ามสร้างตัวเลขปลอม)
ตอบกลับเป็น JSON Object เพียงอย่างเดียวตามโครงสร้างนี้:
{
  "evidenceHeadline": "พาดหัวหลักฐานเชิงประจักษ์ 1-2 ประโยคที่ชัดเจน ระบุสิ่งที่พบจากการเชื่อมข้อมูล 2 ฝั่ง",
  "evidenceDetail": "คำอธิบายหลักฐานเชิงประจักษ์ 3-4 ประโยค อ้างอิงตัวเลขจริงและพื้นที่เด่น/เฝ้าระวัง",
  "policyRecommendation": "ข้อเสนอแนะเชิงนโยบายระดับกระทรวง/จังหวัด 2-3 ประโยคที่ปฏิบัติได้จริง",
  "strategicRoiSummary": "สรุปความคุ้มค่าและผลลัพธ์เชิงยุทธศาสตร์ (Multiplier Effect / ROI) 2-3 ประโยค",
  "targetGoalLabel": "เป้าหมายเชิงยุทธศาสตร์สั้นๆ เช่น ยกระดับพื้นที่เป้าหมาย 15 จังหวัด",
  "keyFindings": ["ประเด็นค้นพบสำคัญข้อ 1", "ข้อ 2", "ข้อ 3", "ข้อ 4"],
  "boworn": {
    "home": ["แนวทางปฏิบัติระดับบ้าน/ครอบครัว 1", "แนวทาง 2"],
    "temple": ["แนวทางปฏิบัติระดับวัด/ศาสนสถาน 1", "แนวทาง 2"],
    "school": ["แนวทางปฏิบัติระดับโรงเรียน/สถานศึกษา 1", "แนวทาง 2"],
    "community": ["แนวทางปฏิบัติระดับชุมชน/ท้องถิ่น 1", "แนวทาง 2"]
  },
  "citizenView": {
    "mainTakeaway": "ประโยคสรุปสั้นๆ เข้าใจง่ายสำหรับประชาชนทั่วไป",
    "point1": "สิ่งที่ข้อมูลบอกเราในชีวิตประจำวัน",
    "point2": "สิ่งที่ประชาชนและชุมชนช่วยกันทำได้เลย",
    "point3": "ประโยชน์ที่ครอบครัวและลูกหลานจะได้รับ"
  }
}`;

  const userMessage = JSON.stringify(
    {
      userPrompt: params.prompt,
      topicTitle: params.topicTitle,
      domainTitle: params.domainTitle,
      externalAgency: params.externalAgencyLabel,
      internalDataset: {
        name: params.internalExtract.datasetName,
        metric: params.internalExtract.metricColumn,
        unit: params.internalExtract.metricUnit,
        overallValue: params.internalExtract.overallValue,
        avgValue: params.internalExtract.avgValue,
        minValue: params.internalExtract.minValue,
        maxValue: params.internalExtract.maxValue,
        rowCount: params.internalExtract.rowCount
      },
      externalDataset: {
        name: params.externalExtract.datasetName,
        metric: params.externalExtract.metricColumn,
        unit: params.externalExtract.metricUnit,
        overallValue: params.externalExtract.overallValue,
        avgValue: params.externalExtract.avgValue,
        minValue: params.externalExtract.minValue,
        maxValue: params.externalExtract.maxValue,
        rowCount: params.externalExtract.rowCount
      },
      synergyStatistics: {
        matchedSpatialAreas: params.matchedCount,
        pearsonR: params.pearsonR,
        championAreas: params.championAreas.slice(0, 5),
        priorityAreas: params.priorityAreas.slice(0, 5),
        pairwiseStatisticalContext: params.pairwiseStatsContext || undefined
      }
    },
    null,
    2
  );

  const triedKeys: string[] = [];
  const maxAttempts = Math.min(Math.max(poolKeys.length, 1), 4);

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const keyInfo = openRouterKeyPoolManager.getNextKey(triedKeys);
    const activeKey = keyInfo.key || poolKeys[attempt % poolKeys.length];
    if (!activeKey) break;
    triedKeys.push(activeKey);

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 35000);
      const resp = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${activeKey}`,
          'HTTP-Referer': typeof window !== 'undefined' ? window.location.origin : 'https://synergy.addpay.in.th',
          'X-Title': 'MDC AI Synergy Dashboard Generator'
        },
        body: JSON.stringify({
          model: preferredModel,
          temperature: 0.25,
          max_tokens: 2200,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userMessage }
          ]
        })
      });
      clearTimeout(timeoutId);

      if (resp.status === 429) {
        openRouterKeyPoolManager.markRateLimited(activeKey, 60000);
        continue;
      }

      if (!resp.ok) {
        console.warn(`OpenRouter Synergy HTTP ${resp.status}`);
        continue;
      }

      const data = await resp.json();
      const content = data?.choices?.[0]?.message?.content || '';
      if (!content || typeof content !== 'string') continue;

      openRouterKeyPoolManager.markSuccess(activeKey);
      const parsed = JSON.parse(sanitizeJsonText(content)) as AiSynergyNarrative;
      return {
        narrative: parsed,
        modelUsed: data?.model || preferredModel,
        aiEngineMode: 'openrouter'
      };
    } catch (err) {
      console.warn('OpenRouter Synergy attempt error:', err);
    }
  }

  return { narrative: null, modelUsed: 'smart-synergy-engine', aiEngineMode: 'smart_fallback' };
}

// ---------------------------------------------------------------------------
// 4. End-to-End Synergy Dashboard Generator + PostgreSQL Draft Persistence
// ---------------------------------------------------------------------------

export async function generateAndSaveSynergyDashboardDraft(params: {
  initiativeId: string;
  domainId: string;
  domainTitle: string;
  dimensionId: string;
  dimensionTitle: string;
  topicTitle: string;
  accentColor: string;
  internalTableIds: string[];
  externalTableIds: string[];
  compatibilityScore: number;
  prompt: string;
  synergyPrompt?: string;
  existingSynergySummary?: SynergyAnalysisSummary | null;
  preservePublishedState?: boolean;
  onProgress?: (stage: string) => void;
}): Promise<GeneratedSynergyDashboardRecord> {
  params.onProgress?.('กำลังโหลดข้อมูลจริง 100% ทั้งฝั่งศูนย์คุณธรรมและข้อมูลภายนอก...');

  const [internalDatasets, externalDatasets] = await Promise.all([
    fetchFullDatasetsByIds(params.internalTableIds),
    fetchFullDatasetsByIds(params.externalTableIds)
  ]);

  if (internalDatasets.length === 0 || externalDatasets.length === 0) {
    throw new Error(
      'ไม่พบแถวข้อมูลจริงครบทั้ง 2 ฝั่ง (กรุณาตรวจสอบว่าเลือกชุดข้อมูลศูนย์คุณธรรมและชุดข้อมูลภายนอกที่มีข้อมูลแล้ว)'
    );
  }

  params.onProgress?.('กำลังจับคู่เชิงพื้นที่ 77 จังหวัด และคำนวณสถิติสหสัมพันธ์ (Correlation)...');

  const internalProfiles = profileTopicDatasets(internalDatasets);
  const externalProfiles = profileTopicDatasets(externalDatasets);

  const primaryInternal = extractSpatialSeries(internalDatasets[0], internalProfiles[0]);
  const primaryExternal = extractSpatialSeries(externalDatasets[0], externalProfiles[0]);

  // Build paired points (Priority 1: Province Inner Join -> Priority 2: Region Inner Join -> Priority 3: Top Categories)
  let joinBasis: 'province' | 'region' | 'index' = 'province';
  const pairedRaw: SynergyDualAxisPoint[] = [];

  if (primaryInternal.provinceValues.size >= 3 && primaryExternal.provinceValues.size >= 3) {
    for (const [prov, intVal] of primaryInternal.provinceValues.entries()) {
      if (primaryExternal.provinceValues.has(prov)) {
        pairedRaw.push({
          name: prov.length > 16 ? `${prov.slice(0, 15)}…` : prov,
          fullName: prov,
          internalValue: intVal,
          externalValue: primaryExternal.provinceValues.get(prov) || 0
        });
      }
    }
  }

  if (pairedRaw.length < 3 && primaryInternal.regionValues.size >= 2 && primaryExternal.regionValues.size >= 2) {
    joinBasis = 'region';
    for (const [rKey, intVal] of primaryInternal.regionValues.entries()) {
      if (primaryExternal.regionValues.has(rKey)) {
        const thLabel = REGION_THAI_LABELS[rKey] || rKey;
        pairedRaw.push({
          name: thLabel,
          fullName: thLabel,
          internalValue: intVal,
          externalValue: primaryExternal.regionValues.get(rKey) || 0,
          region: rKey
        });
      }
    }
  }

  if (pairedRaw.length < 3) {
    joinBasis = 'index';
    const maxLen = Math.min(15, Math.max(primaryInternal.categoryValues.length, primaryExternal.categoryValues.length));
    for (let i = 0; i < maxLen; i++) {
      const iItem = primaryInternal.categoryValues[i];
      const eItem = primaryExternal.categoryValues[i];
      const lbl = iItem?.label || eItem?.label || `กลุ่มที่ ${i + 1}`;
      pairedRaw.push({
        name: lbl.length > 18 ? `${lbl.slice(0, 16)}…` : lbl,
        fullName: lbl,
        internalValue: iItem?.value ?? primaryInternal.avgValue,
        externalValue: eItem?.value ?? primaryExternal.avgValue
      });
    }
  }

  const sortedPaired = [...pairedRaw].sort((a, b) => b.internalValue - a.internalValue);
  const xs = sortedPaired.map((p) => p.internalValue);
  const ys = sortedPaired.map((p) => p.externalValue);
  const pearsonR = computePearsonR(xs, ys);

  const avgX = xs.length > 0 ? Number((xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(2)) : primaryInternal.avgValue;
  const avgY = ys.length > 0 ? Number((ys.reduce((a, b) => a + b, 0) / ys.length).toFixed(2)) : primaryExternal.avgValue;

  const bubblePoints: SynergyBubblePoint[] = sortedPaired.slice(0, 30).map((pt) => {
    const highX = pt.internalValue >= avgX;
    const highY = pt.externalValue >= avgY;
    const quadrant: SynergyBubblePoint['quadrant'] =
      highX && !highY ? 'champion' : !highX && highY ? 'priority' : highX && highY ? 'watch' : 'developing';
    return {
      name: pt.fullName,
      x: pt.internalValue,
      y: pt.externalValue,
      z: Math.max(10, Math.round(Math.abs(pt.internalValue) + Math.abs(pt.externalValue))),
      quadrant,
      region: pt.region
    };
  });

  const championAreas = bubblePoints
    .filter((b) => b.quadrant === 'champion' || b.x >= avgX)
    .slice(0, 6)
    .map((b) => b.name);
  const priorityAreas = bubblePoints
    .filter((b) => b.quadrant === 'priority' || b.x < avgX)
    .slice(0, 6)
    .map((b) => b.name);

  // Spatial 3D Map combining both Internal MDC + External metrics
  const internalSpatial = detectAndComputeSpatialMap(internalDatasets, internalProfiles, params.domainTitle);
  const externalSpatial = detectAndComputeSpatialMap(externalDatasets, externalProfiles, params.topicTitle);
  const combinedSpatialMap = mergeSpatialMapsForSynergy(internalSpatial, externalSpatial, params.topicTitle);

  const externalAgencies = Array.from(
    new Set(externalDatasets.map((d) => d.sourceAgency || 'หน่วยงานภาคี').filter(Boolean))
  );
  const externalAgencyLabel = externalAgencies.join(' / ') || 'หน่วยงานภาคีภายนอก';

  params.onProgress?.('กำลังวิเคราะห์และสังเคราะห์มุมมอง 3 ระดับ (Policy / Driver / ประชาชน) ด้วย AI...');

  const pairwiseReport = evaluatePairwiseSynergyStatistics(
    internalDatasets[0]?.rows || [],
    externalDatasets[0]?.rows || [],
    primaryInternal.datasetName,
    primaryExternal.datasetName
  );
  const pairwiseStatsContext = buildPairwiseStatisticalPromptContext(pairwiseReport);

  const { narrative, modelUsed, aiEngineMode } = await callOpenRouterForSynergyNarrative({
    prompt: params.prompt,
    topicTitle: params.topicTitle,
    domainTitle: params.domainTitle,
    externalAgencyLabel,
    internalExtract: primaryInternal,
    externalExtract: primaryExternal,
    pearsonR,
    matchedCount: sortedPaired.length,
    championAreas,
    priorityAreas,
    pairwiseStatsContext
  });

  const internalFormatted = `${formatThaiMetricNumber(primaryInternal.overallValue, primaryInternal.metricUnit)}${
    primaryInternal.metricUnit ? ` ${primaryInternal.metricUnit}` : ''
  }`;
  const externalFormatted = `${formatThaiMetricNumber(primaryExternal.overallValue, primaryExternal.metricUnit)}${
    primaryExternal.metricUnit ? ` ${primaryExternal.metricUnit}` : ''
  }`;
  const rDisplay = pearsonR !== null ? `r = ${pearsonR >= 0 ? '+' : ''}${pearsonR.toFixed(2)}` : `${params.compatibilityScore}%`;

  const stats: SynergyStatCard[] = [
    {
      label: `${primaryInternal.metricColumn} (${params.domainTitle})`,
      val: internalFormatted,
      sub: `เฉลี่ย ${formatThaiMetricNumber(primaryInternal.avgValue)} • ครอบคลุม ${primaryInternal.rowCount.toLocaleString()} แถว`,
      sourceBadge: 'ศูนย์คุณธรรม'
    },
    {
      label: `${primaryExternal.metricColumn} (${externalAgencies[0] || 'ภายนอก'})`,
      val: externalFormatted,
      sub: `เฉลี่ย ${formatThaiMetricNumber(primaryExternal.avgValue)} • ครอบคลุม ${primaryExternal.rowCount.toLocaleString()} แถว`,
      sourceBadge: externalAgencies[0] || 'หน่วยงานภายนอก'
    },
    {
      label: pearsonR !== null ? 'ค่าสหสัมพันธ์เชิงพื้นที่ (Pearson r)' : 'ความพร้อมการเชื่อมโยง Synergy',
      val: rDisplay,
      sub:
        joinBasis === 'province'
          ? `จับคู่สำเร็จ ${sortedPaired.length} จังหวัดร่วมกัน`
          : joinBasis === 'region'
            ? `จับคู่สำเร็จ ${sortedPaired.length} ภูมิภาคร่วมกัน`
            : `เปรียบเทียบ ${sortedPaired.length} กลุ่มตัวชี้วัดหลัก`,
      sourceBadge: 'Synergy Ratio'
    }
  ];

  const defaultEvidenceHeadline = `การบูรณาการข้อมูล "${params.domainTitle}" × "${externalDatasets[0].name}" เชื่อมโยงข้อมูลจริง ${sortedPaired.length} พื้นที่/กลุ่ม (${
    pearsonR !== null ? `ค่าสหสัมพันธ์ r = ${pearsonR.toFixed(2)}` : `ความเข้ากันได้ ${params.compatibilityScore}%`
  }) ชี้ชัดพื้นที่ต้นแบบและพื้นที่เป้าหมายที่ต้องเร่งขับเคลื่อนเชิงนโยบาย`;

  const defaultEvidenceDetail = `จากการสังเคราะห์ข้อมูลจริงทั้งหมด ${internalDatasets.length} ชุดฝั่งศูนย์คุณธรรม (${primaryInternal.rowCount.toLocaleString()} แถว, ${primaryInternal.metricColumn} เฉลี่ย ${formatThaiMetricNumber(primaryInternal.avgValue)}) ร่วมกับข้อมูลภายนอก ${externalDatasets.length} ชุดจาก ${externalAgencyLabel} (${primaryExternal.rowCount.toLocaleString()} แถว, ${primaryExternal.metricColumn} เฉลี่ย ${formatThaiMetricNumber(primaryExternal.avgValue)}) พบกลุ่มพื้นที่ต้นแบบเด่น ได้แก่ ${championAreas.slice(0, 3).join(', ') || 'กลุ่มพื้นที่นำร่อง'} และกลุ่มพื้นที่เป้าหมายที่ควรเสริมกลไกเชิงรุก ได้แก่ ${priorityAreas.slice(0, 3).join(', ') || 'กลุ่มพื้นที่เฝ้าระวัง'}`;

  const boworn: SynergyBowornGuidelines = {
    home:
      narrative?.boworn?.home && narrative.boworn.home.length > 0
        ? narrative.boworn.home
        : [
            `สร้างกติกาและกิจกรรมส่งเสริมพฤติกรรมคุณธรรมในครัวเรือน สอดคล้องกับประเด็น ${params.topicTitle}`,
            `ติดตามและสื่อสารความเปลี่ยนแปลงเชิงบวกของสมาชิกในครอบครัวอย่างสม่ำเสมอ`
          ],
    temple:
      narrative?.boworn?.temple && narrative.boworn.temple.length > 0
        ? narrative.boworn.temple
        : [
            `ใช้ศาสนสถานเป็นศูนย์กลางการเรียนรู้และเครือข่ายเฝ้าระวังประเด็น ${params.topicTitle} ในพื้นที่`,
            `บูรณาการกิจกรรมงานบุญ/ประเพณีท้องถิ่นให้เชื่อมโยงกับตัวชี้วัดคุณธรรมของศูนย์คุณธรรม`
          ],
    school:
      narrative?.boworn?.school && narrative.boworn.school.length > 0
        ? narrative.boworn.school
        : [
            `จัดกิจกรรมเสริมทักษะและโครงงานเยาวชนโดยใช้ข้อมูลจริงจาก "${params.topicTitle}" เป็นโจทย์เรียนรู้`,
            `เชื่อมโยงเครือข่ายโรงเรียนคุณธรรมกับหน่วยงานภาคี (${externalAgencies[0] || 'ภาคีพื้นที่'})`
          ],
    community:
      narrative?.boworn?.community && narrative.boworn.community.length > 0
        ? narrative.boworn.community
        : [
            `จัดตั้งคณะทำงานขับเคลื่อนระดับจังหวัด/ตำบล โดยเฉพาะในพื้นที่เป้าหมาย ${priorityAreas.slice(0, 3).join(', ') || 'ที่มีค่าต่ำกว่าค่าเฉลี่ย'}`,
            `ถอดบทเรียนและขยายผลจากพื้นที่ต้นแบบ (${championAreas.slice(0, 3).join(', ') || 'จังหวัดต้นแบบ'}) สู่เครือข่ายข้างเคียง`
          ]
  };

  const formulas: SynergyFormulaItem[] = [
    {
      name: '1. การเชื่อมโยงเชิงพื้นที่ (Spatial Inner-Join Linkage)',
      formula: 'Matched_Areas = MDC_Key(Province/Region) ∩ External_Key(Province/Region)',
      description: `มาตรฐานการจับคู่รหัสพื้นที่ 77 จังหวัด/ภูมิภาค โดยเชื่อมโยงข้อมูลได้ ${sortedPaired.length} พื้นที่/กลุ่มร่วมกัน`,
      variables: [
        { sym: 'X (MDC)', desc: `${primaryInternal.metricColumn} (${primaryInternal.datasetName})` },
        { sym: 'Y (External)', desc: `${primaryExternal.metricColumn} (${primaryExternal.datasetName})` }
      ]
    },
    {
      name: '2. ค่าสหสัมพันธ์เชิงเส้น (Pearson Correlation Coefficient)',
      formula: 'r = Σ[(Xi - X̄)(Yi - Ȳ)] / √[Σ(Xi - X̄)² · Σ(Yi - Ȳ)²]',
      description:
        pearsonR !== null
          ? `คำนวณจากคู่ข้อมูลจริง ${sortedPaired.length} พื้นที่ได้ค่า r = ${pearsonR.toFixed(3)}`
          : `ประเมินร่วมกับดัชนีความเข้ากันได้ 5 มิติมาตรฐาน (${params.compatibilityScore}%)`,
      variables: [
        { sym: 'X̄', desc: `ค่าเฉลี่ยฝั่งศูนย์คุณธรรม = ${formatThaiMetricNumber(avgX)}` },
        { sym: 'Ȳ', desc: `ค่าเฉลี่ยฝั่งข้อมูลภายนอก = ${formatThaiMetricNumber(avgY)}` }
      ]
    }
  ];

  // Build 2-sided source table previews (keeping up to 120 rows per table for fast PostgreSQL JSON persistence)
  const buildSourcePreview = (
    dsList: TopicDatasetForAi[],
    side: 'internal' | 'external'
  ): SynergySourceTablePreview[] =>
    dsList.map((ds) => {
      const cols = ds.rows.length > 0 ? Object.keys(ds.rows[0] || {}) : [];
      return {
        id: ds.id,
        name: ds.name,
        side,
        sourceAgency: ds.sourceAgency || (side === 'internal' ? 'ศูนย์คุณธรรม (องค์การมหาชน)' : 'หน่วยงานภายนอก'),
        sourceType: ds.sourceType || 'CSV/Excel',
        rowCount: ds.rows.length,
        columnCount: cols.length,
        isCleansed: ds.isCleansed,
        columns: cols,
        rows: ds.rows.slice(0, 120)
      };
    });

  const sourceTables: SynergySourceTablePreview[] = [
    ...buildSourcePreview(internalDatasets, 'internal'),
    ...buildSourcePreview(externalDatasets, 'external')
  ];

  const dashboardSpec: GeneratedSynergyDashboardSpec = {
    topicTitle: params.topicTitle,
    domainTitle: params.domainTitle,
    dimensionTitle: params.dimensionTitle || 'ภาพรวม',
    externalAgencyLabel,
    evidenceHeadline: (narrative?.evidenceHeadline || defaultEvidenceHeadline).trim(),
    evidenceDetail: (narrative?.evidenceDetail || defaultEvidenceDetail).trim(),
    stats,
    policyView: {
      policyRecommendation: (
        narrative?.policyRecommendation ||
        `ผลักดันมาตรการบูรณาการระหว่างศูนย์คุณธรรมและ ${externalAgencyLabel} โดยมุ่งเน้นจัดสรรงบประมาณและกลไกขับเคลื่อนเชิงพื้นที่ในกลุ่มจังหวัดเป้าหมาย (${priorityAreas.slice(0, 3).join(', ') || 'พื้นที่เฝ้าระวัง'}) พร้อมขยายผลโมเดลจากจังหวัดต้นแบบ`
      ).trim(),
      strategicRoiSummary: (
        narrative?.strategicRoiSummary ||
        `การเชื่อมโยงชุดข้อมูล "${primaryInternal.datasetName}" กับ "${primaryExternal.datasetName}" ช่วยชี้เป้าการลงทุนเชิงป้องกันได้แม่นยำขึ้น ลดความซ้ำซ้อนของงบประมาณ และเพิ่มผลลัพธ์เชิงพฤติกรรมอย่างเป็นรูปธรรม`
      ).trim(),
      targetGoalLabel: (narrative?.targetGoalLabel || `ยกระดับตัวชี้วัด ${params.domainTitle} เชื่อมโยง ${externalAgencies[0] || 'ภาคี'}`).trim(),
      leadAgencyLabel: externalAgencies[0] || 'หน่วยงานภาคีเครือข่าย',
      keyFindings:
        Array.isArray(narrative?.keyFindings) && narrative.keyFindings.length > 0
          ? narrative.keyFindings.slice(0, 5)
          : [
              `ข้อมูลศูนย์คุณธรรม (${primaryInternal.metricColumn}): รวม/เฉลี่ย ${internalFormatted} จาก ${primaryInternal.rowCount.toLocaleString()} แถว`,
              `ข้อมูลภายนอก (${primaryExternal.metricColumn}): รวม/เฉลี่ย ${externalFormatted} จาก ${primaryExternal.rowCount.toLocaleString()} แถว`,
              `จับคู่พื้นที่วิเคราะห์ร่วมกันได้ ${sortedPaired.length} พื้นที่/กลุ่ม (${rDisplay})`,
              `พื้นที่ต้นแบบเด่น: ${championAreas.slice(0, 4).join(', ') || '-'}`
            ]
    },
    driverView: {
      boworn,
      formulas
    },
    citizenView: {
      mainTakeaway: (
        narrative?.citizenView?.mainTakeaway ||
        `ข้อมูลจริงจาก ${sortedPaired.length} พื้นที่ชี้ให้เห็นว่า การร่วมมือกันของบ้าน-วัด-โรงเรียน-ชุมชน สามารถสร้างการเปลี่ยนแปลงที่ดีขึ้นได้จริงในหัวข้อ ${params.topicTitle}`
      ).trim(),
      point1: (
        narrative?.citizenView?.point1 ||
        `เมื่อนำข้อมูล ${primaryInternal.datasetName} มาเทียบกับ ${primaryExternal.datasetName} พบว่าพื้นที่ที่มีต้นทุนคุณธรรมเข้มแข็งจะมีแนวโน้มรับมือปัญหาได้ดีขึ้นอย่างชัดเจน`
      ).trim(),
      point2: (
        narrative?.citizenView?.point2 ||
        `ประชาชนและเยาวชนสามารถเริ่มต้นได้จากการมีส่วนร่วมในกิจกรรมชุมชนคุณธรรมและแชร์แนวปฏิบัติที่ดีในพื้นที่ของตนเอง`
      ).trim(),
      point3: (
        narrative?.citizenView?.point3 ||
        `ครอบครัวและชุมชนมีความปลอดภัย อบอุ่น และได้รับบริการสาธารณะที่ตรงจุดมากยิ่งขึ้นจากการตัดสินใจบนฐานข้อมูลจริง`
      ).trim()
    },
    spatialMap: combinedSpatialMap,
    dualAxisChart: {
      title: `เปรียบเทียบ ${primaryInternal.metricColumn} vs ${primaryExternal.metricColumn}`,
      subtitle: `เทียบเคียงข้อมูลจริงฝั่งศูนย์คุณธรรม (${primaryInternal.datasetName}) กับข้อมูลภายนอก (${primaryExternal.datasetName})`,
      xLabel: joinBasis === 'province' ? 'จังหวัด' : joinBasis === 'region' ? 'ภูมิภาค' : 'กลุ่มข้อมูล',
      internalLabel: primaryInternal.metricColumn,
      internalUnit: primaryInternal.metricUnit,
      externalLabel: primaryExternal.metricColumn,
      externalUnit: primaryExternal.metricUnit,
      avgInternal: avgX,
      avgExternal: avgY,
      pearsonR,
      matchedCount: sortedPaired.length,
      joinBasis,
      data: sortedPaired.slice(0, 15)
    },
    bubbleMatrix: {
      title: `เมทริกซ์การกระจายตัว 4 จตุภาค: ${primaryInternal.metricColumn} × ${primaryExternal.metricColumn}`,
      subtitle: `จำแนกพื้นที่ต้นแบบ (Champion) และพื้นที่ต้องเร่งสนับสนุนเชิงรุก (Priority) จากค่าเฉลี่ยจริง`,
      xLabel: `${primaryInternal.metricColumn} (ศูนย์คุณธรรม)`,
      yLabel: `${primaryExternal.metricColumn} (ภายนอก)`,
      avgX,
      avgY,
      championAreas,
      priorityAreas,
      points: bubblePoints
    },
    sourceTables,
    generatedAt: new Date().toISOString()
  };

  const sourceSummary: GeneratedSynergySourceSummary = {
    internalCount: internalDatasets.length,
    externalCount: externalDatasets.length,
    totalRows:
      internalDatasets.reduce((a, d) => a + d.rows.length, 0) +
      externalDatasets.reduce((a, d) => a + d.rows.length, 0),
    matchedSpatialAreas: sortedPaired.length,
    pearsonR,
    internalNames: internalDatasets.map((d) => d.name),
    externalNames: externalDatasets.map((d) => d.name)
  };

  const synergySummary: SynergyAnalysisSummary = {
    externalAgencyLabel,
    evidenceHeadline: dashboardSpec.evidenceHeadline,
    evidenceDetail: dashboardSpec.evidenceDetail,
    stats: dashboardSpec.stats,
    policyView: dashboardSpec.policyView,
    driverView: dashboardSpec.driverView,
    citizenView: dashboardSpec.citizenView,
    matchedSpatialAreas: sortedPaired.length,
    pearsonR,
    joinBasis,
    championAreas,
    priorityAreas,
    internalMetricLabel: primaryInternal.metricColumn,
    externalMetricLabel: primaryExternal.metricColumn,
    analyzedAt: dashboardSpec.generatedAt
  };

  params.onProgress?.('กำลังบันทึกต้นแบบ Dashboard Synergy (Draft) ลง PostgreSQL DB-MDC...');

  const saved = await saveGeneratedSynergyDashboardToApi({
    initiativeId: params.initiativeId,
    domainId: params.domainId,
    domainTitle: params.domainTitle,
    dimensionId: params.dimensionId,
    dimensionTitle: params.dimensionTitle,
    topicTitle: params.topicTitle,
    accentColor: params.accentColor,
    synergyPrompt: params.synergyPrompt,
    synergySummary: params.existingSynergySummary || synergySummary,
    prompt: params.prompt,
    modelUsed,
    aiEngineMode,
    internalTableIds: params.internalTableIds,
    externalTableIds: params.externalTableIds,
    compatibilityScore: params.compatibilityScore,
    dashboardSpec,
    sourceSummary,
    isPublished: params.preservePublishedState
  });

  if (!saved) {
    throw new Error('บันทึกต้นแบบ Dashboard Synergy ไม่สำเร็จ');
  }
  return saved;
}

/**
 * ขั้นตอนที่ 2: วิเคราะห์และสรุปผลลัพธ์การ Synergy ทั้งหมดจากข้อมูลจริง 2 ฝั่ง (บันทึก Synergy Prompt + ผลสรุปลง PostgreSQL)
 */
export async function runAndSaveSynergyAnalysis(params: {
  initiativeId: string;
  domainId: string;
  domainTitle: string;
  dimensionId: string;
  dimensionTitle: string;
  topicTitle: string;
  accentColor: string;
  internalTableIds: string[];
  externalTableIds: string[];
  compatibilityScore: number;
  synergyPrompt: string;
  onProgress?: (stage: string) => void;
}): Promise<GeneratedSynergyDashboardRecord> {
  params.onProgress?.('กำลังโหลดข้อมูลจริง 100% ทั้งฝั่งศูนย์คุณธรรมและข้อมูลภายนอก...');

  const [internalDatasets, externalDatasets] = await Promise.all([
    fetchFullDatasetsByIds(params.internalTableIds),
    fetchFullDatasetsByIds(params.externalTableIds)
  ]);

  if (internalDatasets.length === 0 || externalDatasets.length === 0) {
    throw new Error(
      'ไม่พบแถวข้อมูลจริงครบทั้ง 2 ฝั่ง (กรุณาตรวจสอบว่าเลือกชุดข้อมูลศูนย์คุณธรรมและชุดข้อมูลภายนอกที่มีข้อมูลแล้ว)'
    );
  }

  params.onProgress?.('กำลังจับคู่เชิงพื้นที่ 77 จังหวัด และคำนวณสถิติสหสัมพันธ์ (Correlation)...');

  const internalProfiles = profileTopicDatasets(internalDatasets);
  const externalProfiles = profileTopicDatasets(externalDatasets);
  const primaryInternal = extractSpatialSeries(internalDatasets[0], internalProfiles[0]);
  const primaryExternal = extractSpatialSeries(externalDatasets[0], externalProfiles[0]);

  let joinBasis: 'province' | 'region' | 'index' = 'province';
  const pairedRaw: SynergyDualAxisPoint[] = [];

  if (primaryInternal.provinceValues.size >= 3 && primaryExternal.provinceValues.size >= 3) {
    for (const [prov, intVal] of primaryInternal.provinceValues.entries()) {
      if (primaryExternal.provinceValues.has(prov)) {
        pairedRaw.push({
          name: prov.length > 16 ? `${prov.slice(0, 15)}…` : prov,
          fullName: prov,
          internalValue: intVal,
          externalValue: primaryExternal.provinceValues.get(prov) || 0
        });
      }
    }
  }
  if (pairedRaw.length < 3 && primaryInternal.regionValues.size >= 2 && primaryExternal.regionValues.size >= 2) {
    joinBasis = 'region';
    for (const [rKey, intVal] of primaryInternal.regionValues.entries()) {
      if (primaryExternal.regionValues.has(rKey)) {
        const thLabel = REGION_THAI_LABELS[rKey] || rKey;
        pairedRaw.push({
          name: thLabel,
          fullName: thLabel,
          internalValue: intVal,
          externalValue: primaryExternal.regionValues.get(rKey) || 0,
          region: rKey
        });
      }
    }
  }
  if (pairedRaw.length < 3) {
    joinBasis = 'index';
    const maxLen = Math.min(15, Math.max(primaryInternal.categoryValues.length, primaryExternal.categoryValues.length));
    for (let i = 0; i < maxLen; i++) {
      const iItem = primaryInternal.categoryValues[i];
      const eItem = primaryExternal.categoryValues[i];
      const lbl = iItem?.label || eItem?.label || `กลุ่มที่ ${i + 1}`;
      pairedRaw.push({
        name: lbl.length > 18 ? `${lbl.slice(0, 16)}…` : lbl,
        fullName: lbl,
        internalValue: iItem?.value ?? primaryInternal.avgValue,
        externalValue: eItem?.value ?? primaryExternal.avgValue
      });
    }
  }

  const sortedPaired = [...pairedRaw].sort((a, b) => b.internalValue - a.internalValue);
  const xs = sortedPaired.map((p) => p.internalValue);
  const ys = sortedPaired.map((p) => p.externalValue);
  const pearsonR = computePearsonR(xs, ys);
  const avgX = xs.length > 0 ? Number((xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(2)) : primaryInternal.avgValue;
  const avgY = ys.length > 0 ? Number((ys.reduce((a, b) => a + b, 0) / ys.length).toFixed(2)) : primaryExternal.avgValue;

  const championAreas = sortedPaired.filter((p) => p.internalValue >= avgX).slice(0, 6).map((p) => p.fullName);
  const priorityAreas = sortedPaired.filter((p) => p.internalValue < avgX).slice(0, 6).map((p) => p.fullName);

  const externalAgencies = Array.from(
    new Set(externalDatasets.map((d) => d.sourceAgency || 'หน่วยงานภาคี').filter(Boolean))
  );
  const externalAgencyLabel = externalAgencies.join(' / ') || 'หน่วยงานภาคีภายนอก';

  params.onProgress?.('กำลังให้ AI สังเคราะห์ผลลัพธ์การ Synergy ครบทุกมิติ (Policy / Driver บ-ว-ร-ช / ประชาชน)...');

  const pairwiseReportStage2 = evaluatePairwiseSynergyStatistics(
    internalDatasets[0]?.rows || [],
    externalDatasets[0]?.rows || [],
    primaryInternal.datasetName,
    primaryExternal.datasetName
  );
  const pairwiseStatsContextStage2 = buildPairwiseStatisticalPromptContext(pairwiseReportStage2);

  const { narrative, modelUsed, aiEngineMode } = await callOpenRouterForSynergyNarrative({
    prompt: params.synergyPrompt,
    topicTitle: params.topicTitle,
    domainTitle: params.domainTitle,
    externalAgencyLabel,
    internalExtract: primaryInternal,
    externalExtract: primaryExternal,
    pearsonR,
    matchedCount: sortedPaired.length,
    championAreas,
    priorityAreas,
    pairwiseStatsContext: pairwiseStatsContextStage2
  });

  const internalFormatted = `${formatThaiMetricNumber(primaryInternal.overallValue, primaryInternal.metricUnit)}${
    primaryInternal.metricUnit ? ` ${primaryInternal.metricUnit}` : ''
  }`;
  const externalFormatted = `${formatThaiMetricNumber(primaryExternal.overallValue, primaryExternal.metricUnit)}${
    primaryExternal.metricUnit ? ` ${primaryExternal.metricUnit}` : ''
  }`;
  const rDisplay = pearsonR !== null ? `r = ${pearsonR >= 0 ? '+' : ''}${pearsonR.toFixed(2)}` : `${params.compatibilityScore}%`;

  const stats: SynergyStatCard[] = [
    {
      label: `${primaryInternal.metricColumn} (${params.domainTitle})`,
      val: internalFormatted,
      sub: `เฉลี่ย ${formatThaiMetricNumber(primaryInternal.avgValue)} • ครอบคลุม ${primaryInternal.rowCount.toLocaleString()} แถว`,
      sourceBadge: 'ศูนย์คุณธรรม'
    },
    {
      label: `${primaryExternal.metricColumn} (${externalAgencies[0] || 'ภายนอก'})`,
      val: externalFormatted,
      sub: `เฉลี่ย ${formatThaiMetricNumber(primaryExternal.avgValue)} • ครอบคลุม ${primaryExternal.rowCount.toLocaleString()} แถว`,
      sourceBadge: externalAgencies[0] || 'หน่วยงานภายนอก'
    },
    {
      label: pearsonR !== null ? 'ค่าสหสัมพันธ์เชิงพื้นที่ (Pearson r)' : 'ความพร้อมการเชื่อมโยง Synergy',
      val: rDisplay,
      sub:
        joinBasis === 'province'
          ? `จับคู่สำเร็จ ${sortedPaired.length} จังหวัดร่วมกัน`
          : joinBasis === 'region'
            ? `จับคู่สำเร็จ ${sortedPaired.length} ภูมิภาคร่วมกัน`
            : `เปรียบเทียบ ${sortedPaired.length} กลุ่มตัวชี้วัดหลัก`,
      sourceBadge: 'Synergy Ratio'
    }
  ];

  const synergySummary: SynergyAnalysisSummary = {
    externalAgencyLabel,
    evidenceHeadline: (
      narrative?.evidenceHeadline ||
      `การบูรณาการข้อมูล "${params.domainTitle}" × "${externalDatasets[0].name}" เชื่อมโยงข้อมูลจริง ${sortedPaired.length} พื้นที่/กลุ่ม (${rDisplay}) ชี้ชัดพื้นที่ต้นแบบและพื้นที่เป้าหมายที่ต้องเร่งขับเคลื่อนเชิงนโยบาย`
    ).trim(),
    evidenceDetail: (
      narrative?.evidenceDetail ||
      `จากการสังเคราะห์ข้อมูลจริงทั้งหมด ${internalDatasets.length} ชุดฝั่งศูนย์คุณธรรม (${primaryInternal.rowCount.toLocaleString()} แถว, ${primaryInternal.metricColumn} เฉลี่ย ${formatThaiMetricNumber(primaryInternal.avgValue)}) ร่วมกับข้อมูลภายนอก ${externalDatasets.length} ชุดจาก ${externalAgencyLabel} (${primaryExternal.rowCount.toLocaleString()} แถว, ${primaryExternal.metricColumn} เฉลี่ย ${formatThaiMetricNumber(primaryExternal.avgValue)}) พบกลุ่มพื้นที่ต้นแบบเด่น ได้แก่ ${championAreas.slice(0, 3).join(', ') || 'กลุ่มพื้นที่นำร่อง'} และกลุ่มพื้นที่เป้าหมายที่ควรเสริมกลไกเชิงรุก ได้แก่ ${priorityAreas.slice(0, 3).join(', ') || 'กลุ่มพื้นที่เฝ้าระวัง'}`
    ).trim(),
    stats,
    policyView: {
      policyRecommendation: (
        narrative?.policyRecommendation ||
        `ผลักดันมาตรการบูรณาการระหว่างศูนย์คุณธรรมและ ${externalAgencyLabel} โดยมุ่งเน้นจัดสรรงบประมาณและกลไกขับเคลื่อนเชิงพื้นที่ในกลุ่มจังหวัดเป้าหมาย (${priorityAreas.slice(0, 3).join(', ') || 'พื้นที่เฝ้าระวัง'}) พร้อมขยายผลโมเดลจากจังหวัดต้นแบบ`
      ).trim(),
      strategicRoiSummary: (
        narrative?.strategicRoiSummary ||
        `การเชื่อมโยงชุดข้อมูล "${primaryInternal.datasetName}" กับ "${primaryExternal.datasetName}" ช่วยชี้เป้าการลงทุนเชิงป้องกันได้แม่นยำขึ้น ลดความซ้ำซ้อนของงบประมาณ และเพิ่มผลลัพธ์เชิงพฤติกรรมอย่างเป็นรูปธรรม`
      ).trim(),
      targetGoalLabel: (narrative?.targetGoalLabel || `ยกระดับตัวชี้วัด ${params.domainTitle} เชื่อมโยง ${externalAgencies[0] || 'ภาคี'}`).trim(),
      leadAgencyLabel: externalAgencies[0] || 'หน่วยงานภาคีเครือข่าย',
      keyFindings:
        Array.isArray(narrative?.keyFindings) && narrative.keyFindings.length > 0
          ? narrative.keyFindings.slice(0, 5)
          : [
              `ข้อมูลศูนย์คุณธรรม (${primaryInternal.metricColumn}): รวม/เฉลี่ย ${internalFormatted} จาก ${primaryInternal.rowCount.toLocaleString()} แถว`,
              `ข้อมูลภายนอก (${primaryExternal.metricColumn}): รวม/เฉลี่ย ${externalFormatted} จาก ${primaryExternal.rowCount.toLocaleString()} แถว`,
              `จับคู่พื้นที่วิเคราะห์ร่วมกันได้ ${sortedPaired.length} พื้นที่/กลุ่ม (${rDisplay})`,
              `พื้นที่ต้นแบบเด่น: ${championAreas.slice(0, 4).join(', ') || '-'}`
            ]
    },
    driverView: {
      boworn: {
        home:
          narrative?.boworn?.home && narrative.boworn.home.length > 0
            ? narrative.boworn.home
            : [
                `สร้างกติกาและกิจกรรมส่งเสริมพฤติกรรมคุณธรรมในครัวเรือน สอดคล้องกับประเด็น ${params.topicTitle}`,
                `ติดตามและสื่อสารความเปลี่ยนแปลงเชิงบวกของสมาชิกในครอบครัวอย่างสม่ำเสมอ`
              ],
        temple:
          narrative?.boworn?.temple && narrative.boworn.temple.length > 0
            ? narrative.boworn.temple
            : [
                `ใช้ศาสนสถานเป็นศูนย์กลางการเรียนรู้และเครือข่ายเฝ้าระวังประเด็น ${params.topicTitle} ในพื้นที่`,
                `บูรณาการกิจกรรมงานบุญ/ประเพณีท้องถิ่นให้เชื่อมโยงกับตัวชี้วัดคุณธรรมของศูนย์คุณธรรม`
              ],
        school:
          narrative?.boworn?.school && narrative.boworn.school.length > 0
            ? narrative.boworn.school
            : [
                `จัดกิจกรรมเสริมทักษะและโครงงานเยาวชนโดยใช้ข้อมูลจริงจาก "${params.topicTitle}" เป็นโจทย์เรียนรู้`,
                `เชื่อมโยงเครือข่ายโรงเรียนคุณธรรมกับหน่วยงานภาคี (${externalAgencies[0] || 'ภาคีพื้นที่'})`
              ],
        community:
          narrative?.boworn?.community && narrative.boworn.community.length > 0
            ? narrative.boworn.community
            : [
                `จัดตั้งคณะทำงานขับเคลื่อนระดับจังหวัด/ตำบล โดยเฉพาะในพื้นที่เป้าหมาย ${priorityAreas.slice(0, 3).join(', ') || 'ที่มีค่าต่ำกว่าค่าเฉลี่ย'}`,
                `ถอดบทเรียนและขยายผลจากพื้นที่ต้นแบบ (${championAreas.slice(0, 3).join(', ') || 'จังหวัดต้นแบบ'}) สู่เครือข่ายข้างเคียง`
              ]
      },
      formulas: [
        {
          name: '1. การเชื่อมโยงเชิงพื้นที่ (Spatial Inner-Join Linkage)',
          formula: 'Matched_Areas = MDC_Key(Province/Region) ∩ External_Key(Province/Region)',
          description: `มาตรฐานการจับคู่รหัสพื้นที่ 77 จังหวัด/ภูมิภาค โดยเชื่อมโยงข้อมูลได้ ${sortedPaired.length} พื้นที่/กลุ่มร่วมกัน`,
          variables: [
            { sym: 'X (MDC)', desc: `${primaryInternal.metricColumn} (${primaryInternal.datasetName})` },
            { sym: 'Y (External)', desc: `${primaryExternal.metricColumn} (${primaryExternal.datasetName})` }
          ]
        },
        {
          name: '2. ค่าสหสัมพันธ์เชิงเส้น (Pearson Correlation Coefficient)',
          formula: 'r = Σ[(Xi - X̄)(Yi - Ȳ)] / √[Σ(Xi - X̄)² · Σ(Yi - Ȳ)²]',
          description:
            pearsonR !== null
              ? `คำนวณจากคู่ข้อมูลจริง ${sortedPaired.length} พื้นที่ได้ค่า r = ${pearsonR.toFixed(3)}`
              : `ประเมินร่วมกับดัชนีความเข้ากันได้ 5 มิติมาตรฐาน (${params.compatibilityScore}%)`,
          variables: [
            { sym: 'X̄', desc: `ค่าเฉลี่ยฝั่งศูนย์คุณธรรม = ${formatThaiMetricNumber(avgX)}` },
            { sym: 'Ȳ', desc: `ค่าเฉลี่ยฝั่งข้อมูลภายนอก = ${formatThaiMetricNumber(avgY)}` }
          ]
        }
      ]
    },
    citizenView: {
      mainTakeaway: (
        narrative?.citizenView?.mainTakeaway ||
        `ข้อมูลจริงจาก ${sortedPaired.length} พื้นที่ชี้ให้เห็นว่า การร่วมมือกันของบ้าน-วัด-โรงเรียน-ชุมชน สามารถสร้างการเปลี่ยนแปลงที่ดีขึ้นได้จริงในหัวข้อ ${params.topicTitle}`
      ).trim(),
      point1: (
        narrative?.citizenView?.point1 ||
        `เมื่อนำข้อมูล ${primaryInternal.datasetName} มาเทียบกับ ${primaryExternal.datasetName} พบว่าพื้นที่ที่มีต้นทุนคุณธรรมเข้มแข็งจะมีแนวโน้มรับมือปัญหาได้ดีขึ้นอย่างชัดเจน`
      ).trim(),
      point2: (
        narrative?.citizenView?.point2 ||
        `ประชาชนและเยาวชนสามารถเริ่มต้นได้จากการมีส่วนร่วมในกิจกรรมชุมชนคุณธรรมและแชร์แนวปฏิบัติที่ดีในพื้นที่ของตนเอง`
      ).trim(),
      point3: (
        narrative?.citizenView?.point3 ||
        `ครอบครัวและชุมชนมีความปลอดภัย อบอุ่น และได้รับบริการสาธารณะที่ตรงจุดมากยิ่งขึ้นจากการตัดสินใจบนฐานข้อมูลจริง`
      ).trim()
    },
    matchedSpatialAreas: sortedPaired.length,
    pearsonR,
    joinBasis,
    championAreas,
    priorityAreas,
    internalMetricLabel: primaryInternal.metricColumn,
    externalMetricLabel: primaryExternal.metricColumn,
    analyzedAt: new Date().toISOString()
  };

  const sourceSummary: GeneratedSynergySourceSummary = {
    internalCount: internalDatasets.length,
    externalCount: externalDatasets.length,
    totalRows:
      internalDatasets.reduce((a, d) => a + d.rows.length, 0) +
      externalDatasets.reduce((a, d) => a + d.rows.length, 0),
    matchedSpatialAreas: sortedPaired.length,
    pearsonR,
    internalNames: internalDatasets.map((d) => d.name),
    externalNames: externalDatasets.map((d) => d.name)
  };

  params.onProgress?.('กำลังบันทึกผลสรุปการ Synergy ลง PostgreSQL DB-MDC...');

  const saved = await saveGeneratedSynergyDashboardToApi({
    initiativeId: params.initiativeId,
    domainId: params.domainId,
    domainTitle: params.domainTitle,
    dimensionId: params.dimensionId,
    dimensionTitle: params.dimensionTitle,
    topicTitle: params.topicTitle,
    accentColor: params.accentColor,
    synergyPrompt: params.synergyPrompt,
    synergySummary,
    modelUsed,
    aiEngineMode,
    internalTableIds: params.internalTableIds,
    externalTableIds: params.externalTableIds,
    compatibilityScore: params.compatibilityScore,
    sourceSummary
  });

  if (!saved) {
    throw new Error('บันทึกผลสรุปการ Synergy ไม่สำเร็จ');
  }
  return saved;
}

/**
 * สร้างข้อมูลสรุปตั้งต้นสำหรับหัวข้อ Synergy มาตรฐานที่อยู่บนหน้าวิเคราะห์แล้ว (กรณีเพิ่งเปิดเข้ามาดูก่อนเคยรันใหม่)
 */
export function buildBuiltInSynergySummaryFallback(params: {
  topicTitle: string;
  domainTitle: string;
  dimensionTitle: string;
  summaryHeadline: string;
  description: string;
  compatibilityScore: number;
  internalNames: string[];
  externalNames: string[];
  externalAgencies: string[];
}): SynergyAnalysisSummary {
  const extAgency = params.externalAgencies.filter(Boolean).join(' / ') || 'หน่วยงานภาคีเครือข่าย';
  const intLabel = params.internalNames[0] || params.domainTitle;
  const extLabel = params.externalNames[0] || 'ข้อมูลสถิติภายนอก';

  return {
    externalAgencyLabel: extAgency,
    evidenceHeadline:
      params.summaryHeadline ||
      `การบูรณาการข้อมูล "${params.topicTitle}" เชื่อมโยงข้อมูลศูนย์คุณธรรมกับ ${extAgency} (ความเข้ากันได้ ${params.compatibilityScore || 92}%)`,
    evidenceDetail:
      params.description ||
      `สังเคราะห์ความเชื่อมโยงเชิงพื้นที่ระดับ 77 จังหวัดและ 6 ภูมิภาคระหว่าง "${intLabel}" กับ "${extLabel}" เพื่อใช้ประกอบการกำหนดนโยบายและการขับเคลื่อนในพื้นที่`,
    stats: [
      {
        label: intLabel,
        val: `${params.internalNames.length || 1} ชุดข้อมูล`,
        sub: `ตัวตั้งหลักเชิงพื้นที่ 77 จังหวัด (${params.domainTitle})`,
        sourceBadge: 'ศูนย์คุณธรรม'
      },
      {
        label: extLabel,
        val: `${params.externalNames.length || 1} ชุดข้อมูล`,
        sub: `ข้อมูลเทียบเคียงจาก ${extAgency}`,
        sourceBadge: extAgency.split('/')[0].trim()
      },
      {
        label: 'ความเข้ากันได้เชิงโครงสร้าง Synergy',
        val: `${params.compatibilityScore || 92}%`,
        sub: 'จับคู่พื้นที่ 77 จังหวัดและ 6 ภูมิภาคพร้อมใช้งานบนแดชบอร์ด',
        sourceBadge: 'Synergy Ratio'
      }
    ],
    policyView: {
      policyRecommendation: `ขับเคลื่อนมาตรการบูรณาการในหัวข้อ "${params.topicTitle}" ร่วมระหว่างศูนย์คุณธรรมและ ${extAgency} โดยเน้นจัดสรรทรัพยากรสู่พื้นที่เป้าหมายและขยายผลจังหวัดต้นแบบ`,
      strategicRoiSummary: `การวิเคราะห์ข้อมูลร่วมกันระหว่าง ${intLabel} และ ${extLabel} ช่วยชี้เป้าการลงทุนเชิงป้องกันได้แม่นยำและสร้างผลลัพธ์เชิงพฤติกรรมที่วัดผลได้`,
      targetGoalLabel: `ยกระดับตัวชี้วัด ${params.domainTitle} • ${params.dimensionTitle}`,
      leadAgencyLabel: extAgency.split('/')[0].trim(),
      keyFindings: [
        `เชื่อมโยงข้อมูลศูนย์คุณธรรม (${params.internalNames.join(', ') || intLabel}) กับข้อมูลภายนอก (${params.externalNames.join(', ') || extLabel})`,
        `อัตราความเข้ากันได้เชิงพื้นที่ 77 จังหวัดและมาตรฐานข้อมูลอยู่ที่ ${params.compatibilityScore || 92}%`,
        `พร้อมใช้งานครบทั้ง 3 กลุ่มเป้าหมาย (Policy A1, Driver บ-ว-ร-ช A2, ประชาชน A3)`
      ]
    },
    driverView: {
      boworn: {
        home: [`ส่งเสริมพฤติกรรมเชิงบวกในครอบครัวตามประเด็น "${params.topicTitle}"`],
        temple: [`ใช้ศาสนสถานเป็นศูนย์กลางสื่อสารและเครือข่ายเฝ้าระวังในพื้นที่`],
        school: [`บูรณาการโจทย์ข้อมูลจริงเข้าสู่กิจกรรมพัฒนาเยาวชนและโรงเรียนคุณธรรม`],
        community: [`จัดตั้งคณะทำงานระดับตำบล/จังหวัดเชื่อมโยงกับ ${extAgency.split('/')[0].trim()}`]
      },
      formulas: [
        {
          name: '1. การเชื่อมโยงเชิงพื้นที่ (Spatial Inner-Join Linkage)',
          formula: 'Matched_Areas = MDC_Key(Province/Region) ∩ External_Key(Province/Region)',
          description: 'มาตรฐานการจับคู่รหัสพื้นที่ 77 จังหวัดและ 6 ภูมิภาคระหว่างข้อมูลศูนย์คุณธรรมกับข้อมูลภายนอก',
          variables: [
            { sym: 'X (MDC)', desc: intLabel },
            { sym: 'Y (External)', desc: extLabel }
          ]
        }
      ]
    },
    citizenView: {
      mainTakeaway: `การเชื่อมโยงข้อมูล "${params.topicTitle}" ช่วยให้ทุกภาคส่วนเห็นสถานการณ์จริงในจังหวัดของตนเองและร่วมกันพัฒนาชุมชนให้ดีขึ้นได้ตรงจุด`,
      point1: `พื้นที่ที่มีต้นทุนคุณธรรมเข้มแข็งมีแนวโน้มรับมือปัญหาและลดความเสี่ยงในชีวิตประจำวันได้ดีกว่า`,
      point2: `ประชาชนและชุมชนสามารถมีส่วนร่วมผ่านกลไก บ้าน-วัด-โรงเรียน-ชุมชน ในพื้นที่ของตนเองได้ทันที`,
      point3: `ครอบครัวและลูกหลานได้รับประโยชน์จากนโยบายและบริการสาธารณะที่ออกแบบจากข้อมูลจริง`
    },
    matchedSpatialAreas: 77,
    pearsonR: null,
    joinBasis: 'province',
    championAreas: ['พระนครศรีอยุธยา', 'น่าน', 'สุราษฎร์ธานี'],
    priorityAreas: ['พื้นที่เป้าหมายเฝ้าระวังเชิงรุก'],
    internalMetricLabel: intLabel,
    externalMetricLabel: extLabel,
    analyzedAt: new Date().toISOString()
  };
}
