import { fetchUnifiedTableData } from './centralDatasetPoolService';
import { openRouterKeyPoolManager } from './openRouterKeyPoolService';
import {
  fetchAiConfigFromDb,
  getOpenRouterKeyPool,
  getStoredOpenRouterModel
} from './pilotHackathonService';
import { PROVINCE_TO_MDC_REGION } from './moralMdcSurveyData';
import { THAILAND_PROVINCE_ID_TO_TH } from '../components/Thailand3dShadedMap';

/**
 * Default Prompt มาตรฐานหน้า "ภาพรวม" ของศูนย์คุณธรรม (MDC Overview Template)
 * เติมให้อัตโนมัติในช่อง Input Prompt ของ Zone Generate Dashboard เพื่อให้กดสร้างได้ทันทีในคลิกเดียว
 */
export function buildDefaultMdcOverviewPrompt(topicTitle: string): string {
  return [
    `สร้าง Dashboard ภาพรวมของ "${topicTitle}" ให้มีโครงสร้าง ตำแหน่ง และรูปแบบเหมือนหน้าภาพรวมของหัวข้อหลักศูนย์คุณธรรม จากข้อมูลจริงทั้งหมดในชุดข้อมูล:`,
    `1. การ์ดตัวชี้วัดหลัก (KPI Summary Cards) 4–5 ใบด้านบนสุด แสดงยอดรวม ค่าเฉลี่ย ค่าสูงสุด-ต่ำสุด และขอบเขตข้อมูล`,
    `2. แผนที่ประเทศไทย 3 มิติขนาดใหญ่ (912px) ตำแหน่งและรูปแบบมาตรฐานศูนย์คุณธรรม พร้อมปุ่มสลับตัวชี้วัดบนแผนที่, ป้ายสรุป 6 ภูมิภาค, กล่องเกณฑ์สี 5 ระดับมุมล่างขวา และแผงคลิกเจาะลึกรายจังหวัด + อันดับ Top 15 ฝั่งขวา (กรณีมีคอลัมน์จังหวัดหรือภูมิภาค)`,
    `3. ชุดกราฟสรุปหลากหลายรูปแบบ 3–4 กราฟ ได้แก่ กราฟวงกลม (Donut/Pie) แสดงสัดส่วนหลัก, กราฟแท่งจัดอันดับ Top 10–12 สูงสุด, กราฟผสม/กราฟเส้นเปรียบเทียบตัวชี้วัดสำคัญ และกราฟวิเคราะห์เชิงลึก`,
    `4. บทสรุปภาพรวมผู้บริหาร (Executive Summary) และประเด็นค้นพบสำคัญ (Key Insights) 4–5 ข้อ`,
    `5. ตารางสำรวจข้อมูลจริงแบบ Interactive พร้อมค้นหา เรียงลำดับ และส่งออก CSV`
  ].join('\n');
}

export type DashboardChartType =
  | 'bar'
  | 'horizontal_bar'
  | 'line'
  | 'area'
  | 'pie'
  | 'composed'
  | 'radar';

export type AggregationOp = 'sum' | 'avg' | 'max' | 'min' | 'count' | 'distinct_count';

export interface TopicDatasetForAi {
  id: string;
  name: string;
  sourceAgency?: string;
  sourceType?: string;
  isCleansed: boolean;
  usingCleansedRows: boolean;
  rows: Record<string, any>[];
}

export interface ComputedKpiCard {
  id: string;
  title: string;
  value: number;
  formattedValue: string;
  unit: string;
  subtitle: string;
  accentColor: string;
  datasetName: string;
  columnName: string;
  aggregation: AggregationOp;
}

export interface ComputedChartSeries {
  key: string;
  label: string;
  color: string;
  type?: 'bar' | 'line';
}

export interface ComputedChartBlock {
  id: string;
  title: string;
  description: string;
  chartType: DashboardChartType;
  xKey: string;
  xLabel: string;
  series: ComputedChartSeries[];
  data: Array<Record<string, any>>;
  unit?: string;
  spanFull?: boolean;
  datasetName: string;
  rowCountUsed: number;
}

export interface ComputedTableBlock {
  title: string;
  datasetName: string;
  columns: string[];
  rows: Array<Record<string, any>>;
  totalRows: number;
}

export interface ComputedSpatialRegionStat {
  regionKey: string;
  regionName: string;
  value: number;
  count: number;
  provinceCount: number;
}

export interface ComputedSpatialMetricLayer {
  key: string;
  column: string;
  label: string;
  unit: string;
  aggregation: AggregationOp;
  accentColor: string;
  provinceValues: Record<string, number>;
  regionValues: Record<string, ComputedSpatialRegionStat>;
  minValue: number;
  maxValue: number;
  avgValue: number;
  totalValue: number;
}

export interface ComputedSpatialMapData {
  mode: 'province' | 'region';
  title: string;
  description: string;
  datasetName: string;
  locationColumn: string;
  metricColumn: string;
  metricLabel: string;
  unit: string;
  aggregation: AggregationOp;
  provinceValues: Record<string, number>;
  regionValues: Record<string, ComputedSpatialRegionStat>;
  minValue: number;
  maxValue: number;
  avgValue: number;
  coveredProvincesCount: number;
  metrics?: ComputedSpatialMetricLayer[];
}

export interface GeneratedDashboardSpec {
  dashboardTitle: string;
  subtitle: string;
  executiveSummary: string;
  keyInsights: string[];
  kpis: ComputedKpiCard[];
  spatialMap?: ComputedSpatialMapData;
  charts: ComputedChartBlock[];
  highlightTable?: ComputedTableBlock;
  generatedAt: string;
}

export interface GeneratedDashboardSourceSummary {
  datasetCount: number;
  totalRows: number;
  rawFallbackCount: number;
  datasetNames: string[];
}

export interface GeneratedDashboardRecord {
  topicId: string;
  topicTitle: string;
  topicColor: string;
  topicIcon: string;
  isSystemTopic: boolean;
  prompt: string;
  modelUsed: string;
  aiEngineMode: 'openrouter' | 'smart_fallback';
  dashboardSpec: GeneratedDashboardSpec;
  sourceSummary: GeneratedDashboardSourceSummary;
  createdAt: string;
  updatedAt: string;
}

export interface ColumnProfile {
  name: string;
  kind: 'numeric' | 'categorical' | 'year' | 'id';
  nonNullCount: number;
  uniqueCount: number;
  isPercentageLike: boolean;
  sum: number;
  avg: number;
  min: number;
  max: number;
  sampleValues: string[];
}

export interface DatasetProfile {
  datasetIndex: number;
  id: string;
  name: string;
  rowCount: number;
  filteredRowCount: number;
  isCleansed: boolean;
  columns: ColumnProfile[];
  bestLabelColumn: string;
  numericColumns: ColumnProfile[];
  categoricalColumns: ColumnProfile[];
}

interface BlueprintKpiSpec {
  title: string;
  datasetIndex?: number;
  column?: string;
  aggregation?: AggregationOp;
  unit?: string;
  subtitle?: string;
  accentColor?: string;
}

interface BlueprintChartSeriesSpec {
  column: string;
  label?: string;
  aggregation?: AggregationOp;
  color?: string;
  type?: 'bar' | 'line';
}

interface BlueprintChartSpec {
  title: string;
  description?: string;
  chartType?: DashboardChartType;
  datasetIndex?: number;
  xColumn?: string;
  series?: BlueprintChartSeriesSpec[];
  sortBy?: 'value_desc' | 'value_asc' | 'label_asc' | 'original';
  limit?: number;
  unit?: string;
  spanFull?: boolean;
}

interface BlueprintTableSpec {
  title?: string;
  datasetIndex?: number;
  columns?: string[];
  sortByColumn?: string;
  sortDir?: 'desc' | 'asc';
  limit?: number;
}

interface AiDashboardBlueprint {
  dashboardTitle?: string;
  subtitle?: string;
  executiveSummary?: string;
  keyInsights?: string[];
  kpis?: BlueprintKpiSpec[];
  charts?: BlueprintChartSpec[];
  highlightTable?: BlueprintTableSpec;
}

const CHART_PALETTE = [
  '#2563eb',
  '#059669',
  '#7c3aed',
  '#d97706',
  '#0891b2',
  '#dc2626',
  '#4f46e5',
  '#0d9488',
  '#ea580c',
  '#9333ea'
];

const GENERATED_DASHBOARDS_EVENT = 'mdc_generated_dashboards_updated';

export function notifyGeneratedDashboardsUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(GENERATED_DASHBOARDS_EVENT));
  }
}

export function onGeneratedDashboardsUpdated(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(GENERATED_DASHBOARDS_EVENT, listener);
  return () => window.removeEventListener(GENERATED_DASHBOARDS_EVENT, listener);
}

// ---------------------------------------------------------------------------
// REST API Client Functions (PostgreSQL DB-MDC via /api/pilot-sqlite/*)
// ---------------------------------------------------------------------------

export async function fetchGeneratedDashboardsFromApi(
  topicId?: string
): Promise<GeneratedDashboardRecord[]> {
  try {
    const url = topicId
      ? `/api/pilot-sqlite/generated-dashboards?topicId=${encodeURIComponent(topicId)}`
      : '/api/pilot-sqlite/generated-dashboards';
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return [];
    const data = await res.json();
    if (data?.ok && Array.isArray(data.dashboards)) {
      return data.dashboards.filter((d: any) => d && d.topicId && d.dashboardSpec);
    }
  } catch (err) {
    console.warn('fetchGeneratedDashboardsFromApi error:', err);
  }
  return [];
}

export async function saveGeneratedDashboardToApi(payload: {
  topicId: string;
  topicTitle: string;
  topicColor: string;
  topicIcon: string;
  isSystemTopic: boolean;
  prompt: string;
  modelUsed: string;
  aiEngineMode: 'openrouter' | 'smart_fallback';
  dashboardSpec: GeneratedDashboardSpec;
  sourceSummary: GeneratedDashboardSourceSummary;
}): Promise<{ ok: boolean; dashboard?: GeneratedDashboardRecord; error?: string }> {
  try {
    const res = await fetch('/api/pilot-sqlite/generated-dashboards', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (res.ok && data?.ok) {
      notifyGeneratedDashboardsUpdated();
      return { ok: true, dashboard: data.dashboard };
    }
    return { ok: false, error: data?.error || `HTTP ${res.status}` };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Network error' };
  }
}

export async function deleteGeneratedDashboardFromApi(
  topicId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(
      `/api/pilot-sqlite/generated-dashboards?topicId=${encodeURIComponent(topicId)}`,
      { method: 'DELETE' }
    );
    const data = await res.json();
    if (res.ok && data?.ok) {
      notifyGeneratedDashboardsUpdated();
      return { ok: true };
    }
    return { ok: false, error: data?.error || `HTTP ${res.status}` };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Network error' };
  }
}

/**
 * Fetch 100% of rows for EVERY dataset inside a topic (both PostgreSQL imported datasets
 * and optional built-in system tables for the 4 built-in MDC topics).
 */
export async function fetchFullTopicDatasetsFromApi(
  domainId: string,
  builtInTables: Array<{ id: string; name: string }> = []
): Promise<TopicDatasetForAi[]> {
  const results: TopicDatasetForAi[] = [];

  // 1. Fetch 100% full rows for all PostgreSQL mdc_core datasets in this topic
  try {
    const res = await fetch(
      `/api/pilot-sqlite/central-datasets/topic-full?domainId=${encodeURIComponent(domainId)}`,
      { cache: 'no-store' }
    );
    if (res.ok) {
      const data = await res.json();
      if (data?.ok && Array.isArray(data.datasets)) {
        for (const ds of data.datasets) {
          if (Array.isArray(ds.rows) && ds.rows.length > 0) {
            results.push({
              id: ds.id,
              name: ds.name,
              sourceAgency: ds.sourceAgency,
              sourceType: ds.sourceType,
              isCleansed: Boolean(ds.isCleansed),
              usingCleansedRows: Boolean(ds.usingCleansedRows),
              rows: ds.rows
            });
          }
        }
      }
    }
  } catch (err) {
    console.warn('fetchFullTopicDatasetsFromApi postgres error:', err);
  }

  // 2. Also fetch built-in tables (if any — e.g. for the 4 system topics)
  if (builtInTables.length > 0) {
    const builtInResults = await Promise.all(
      builtInTables.map(async (t) => {
        try {
          const tableData = await fetchUnifiedTableData(t.id);
          if (tableData && Array.isArray(tableData.rows) && tableData.rows.length > 0) {
            return {
              id: t.id,
              name: t.name,
              sourceAgency: 'ศูนย์คุณธรรม (องค์การมหาชน)',
              sourceType: tableData.engine || 'Master Dataset',
              isCleansed: true,
              usingCleansedRows: true,
              rows: tableData.rows
            } as TopicDatasetForAi;
          }
        } catch (err) {
          console.warn(`fetchUnifiedTableData(${t.id}) skipped:`, err);
        }
        return null;
      })
    );
    for (const item of builtInResults) {
      if (item) results.push(item);
    }
  }

  return results;
}

// ---------------------------------------------------------------------------
// Real-Data Parsing, Profiling, and Aggregation Engine (100% Data Accurate)
// ---------------------------------------------------------------------------

export function parseNumericValue(raw: any): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  const str = String(raw).trim();
  if (!str || str === '-' || str === '—' || str === 'N/A' || str === 'n/a' || str === 'null' || str === 'undefined') {
    return null;
  }
  // Remove commas, percent sign, spaces, baht sign
  const cleaned = str.replace(/[,\s%฿]/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function isSummaryTotalRow(row: Record<string, any>, labelCol: string): boolean {
  const val = String(row?.[labelCol] ?? '').trim().toLowerCase();
  if (!val) return false;
  return /^(รวม|รวมทั้งหมด|รวมทั้งสิ้น|ผลรวม|ยอดรวม|ทั้งประเทศ|ทั่วประเทศ|ค่าเฉลี่ยรวม|เฉลี่ยรวม|total|grand total|summary|หมายเหตุ|แหล่งที่มา)/i.test(
    val
  );
}

function getWorkingRows(rows: Record<string, any>[], labelCol: string): Record<string, any>[] {
  if (!Array.isArray(rows) || rows.length === 0) return [];
  // Keep all rows for tiny summary tables (<= 6 rows); strip aggregate total/footnote rows on larger tables
  if (rows.length <= 6) return rows;
  const filtered = rows.filter((r) => !isSummaryTotalRow(r, labelCol));
  return filtered.length >= 2 ? filtered : rows;
}

export function formatThaiMetricNumber(val: number, unit = ''): string {
  if (!Number.isFinite(val)) return '0';
  const abs = Math.abs(val);
  const isPct = unit.includes('%') || unit.includes('ร้อยละ');
  if (isPct) {
    return `${val.toLocaleString('th-TH', { minimumFractionDigits: 1, maximumFractionDigits: 2 })}`;
  }
  if (Number.isInteger(val)) {
    return val.toLocaleString('th-TH');
  }
  if (abs >= 1000) {
    return val.toLocaleString('th-TH', { maximumFractionDigits: 1 });
  }
  return val.toLocaleString('th-TH', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function isYearColumnName(name: string): boolean {
  return /(ปี|พ\.ศ\.|ค\.ศ\.|year|fy|fiscal)/i.test(name);
}

function isIdColumnName(name: string): boolean {
  return /^(#|id|no\.?|index|seq|ลำดับ|รหัส|code)$/i.test(name.trim());
}

function isPercentageColumnName(name: string): boolean {
  return /(ร้อยละ|%|สัดส่วน|เปอร์เซ็นต์|percent|ratio|rate|อัตรา)/i.test(name);
}

function scoreLabelColumn(col: ColumnProfile, rowCount: number): number {
  if (col.kind === 'id') return -100;
  let score = 0;
  const name = col.name;
  if (/(จังหวัด|province|ภาค|ภูมิภาค|region|เขต|อำเภอ|ตำบล|ชุมชน|หน่วยงาน|องค์กร|ธนาคาร|สถาบัน|หมวด|ประเภท|กลุ่ม|รายการ|ชื่อ|name|category|department|agency|title|dimension|มิติ|ปี|year)/i.test(name)) {
    score += 40;
  }
  if (col.kind === 'categorical') score += 30;
  if (col.kind === 'year') score += 20;
  if (col.kind === 'numeric') score -= 25;
  if (col.uniqueCount >= 2 && col.uniqueCount <= Math.max(20, rowCount)) score += 15;
  if (col.nonNullCount >= rowCount * 0.5) score += 10;
  return score;
}

export function profileTopicDatasets(datasets: TopicDatasetForAi[]): DatasetProfile[] {
  return datasets.map((ds, datasetIndex) => {
    const rows = Array.isArray(ds.rows) ? ds.rows : [];
    const colSet = new Set<string>();
    const scanLimit = Math.min(rows.length, 300);
    for (let i = 0; i < scanLimit; i++) {
      const r = rows[i];
      if (r && typeof r === 'object') {
        for (const k of Object.keys(r)) {
          if (k && !k.startsWith('__')) colSet.add(k);
        }
      }
    }
    const colNames = Array.from(colSet);

    const rawColumns: ColumnProfile[] = colNames.map((name) => {
      let nonNullCount = 0;
      let numericCount = 0;
      let pctSymbolCount = 0;
      let sum = 0;
      let min = Infinity;
      let max = -Infinity;
      const uniques = new Set<string>();
      const samples: string[] = [];

      for (const r of rows) {
        const raw = r?.[name];
        if (raw === null || raw === undefined || String(raw).trim() === '') continue;
        nonNullCount += 1;
        const s = String(raw).trim();
        if (s.includes('%')) pctSymbolCount += 1;
        uniques.add(s);
        if (samples.length < 6 && !samples.includes(s)) {
          samples.push(s.slice(0, 60));
        }
        const num = parseNumericValue(raw);
        if (num !== null) {
          numericCount += 1;
          sum += num;
          if (num < min) min = num;
          if (num > max) max = num;
        }
      }

      const numericRatio = nonNullCount > 0 ? numericCount / nonNullCount : 0;
      let kind: ColumnProfile['kind'] = 'categorical';
      if (isIdColumnName(name)) {
        kind = 'id';
      } else if (isYearColumnName(name) && uniques.size <= 30) {
        kind = 'year';
      } else if (numericRatio >= 0.65 && numericCount > 0) {
        kind = 'numeric';
      }

      const isPercentageLike =
        isPercentageColumnName(name) ||
        (nonNullCount > 0 && pctSymbolCount / nonNullCount >= 0.4);

      return {
        name,
        kind,
        nonNullCount,
        uniqueCount: uniques.size,
        isPercentageLike,
        sum: numericCount > 0 ? Number(sum.toFixed(4)) : 0,
        avg: numericCount > 0 ? Number((sum / numericCount).toFixed(4)) : 0,
        min: numericCount > 0 && Number.isFinite(min) ? min : 0,
        max: numericCount > 0 && Number.isFinite(max) ? max : 0,
        sampleValues: samples
      };
    });

    const sortedLabels = [...rawColumns].sort(
      (a, b) => scoreLabelColumn(b, rows.length) - scoreLabelColumn(a, rows.length)
    );
    const bestLabelColumn = sortedLabels[0]?.name || colNames[0] || '';
    const workingRows = getWorkingRows(rows, bestLabelColumn);

    // Recompute accurate numeric stats on workingRows (without double-counting footer total rows!)
    const columns: ColumnProfile[] = rawColumns.map((col) => {
      if (col.kind !== 'numeric') return col;
      let cnt = 0;
      let sum = 0;
      let min = Infinity;
      let max = -Infinity;
      for (const r of workingRows) {
        const num = parseNumericValue(r?.[col.name]);
        if (num !== null) {
          cnt += 1;
          sum += num;
          if (num < min) min = num;
          if (num > max) max = num;
        }
      }
      return {
        ...col,
        sum: cnt > 0 ? Number(sum.toFixed(4)) : col.sum,
        avg: cnt > 0 ? Number((sum / cnt).toFixed(4)) : col.avg,
        min: cnt > 0 && Number.isFinite(min) ? min : col.min,
        max: cnt > 0 && Number.isFinite(max) ? max : col.max
      };
    });

    return {
      datasetIndex,
      id: ds.id,
      name: ds.name,
      rowCount: rows.length,
      filteredRowCount: workingRows.length,
      isCleansed: ds.isCleansed,
      columns,
      bestLabelColumn,
      numericColumns: columns.filter((c) => c.kind === 'numeric'),
      categoricalColumns: columns.filter((c) => c.kind === 'categorical' || c.kind === 'year')
    };
  });
}

function resolveColumnName(
  requested: string | undefined,
  profile: DatasetProfile,
  preferKind?: 'numeric' | 'label'
): string {
  if (requested) {
    const clean = requested.trim();
    const exact = profile.columns.find((c) => c.name === clean);
    if (exact) return exact.name;
    const ci = profile.columns.find((c) => c.name.trim().toLowerCase() === clean.toLowerCase());
    if (ci) return ci.name;
    const partial = profile.columns.find(
      (c) =>
        c.name.toLowerCase().includes(clean.toLowerCase()) ||
        clean.toLowerCase().includes(c.name.toLowerCase())
    );
    if (partial) return partial.name;
  }
  if (preferKind === 'numeric') {
    return profile.numericColumns[0]?.name || profile.columns[0]?.name || '';
  }
  return profile.bestLabelColumn || profile.columns[0]?.name || '';
}

function aggregateNumbers(values: number[], op: AggregationOp): number {
  if (op === 'count') return values.length;
  if (values.length === 0) return 0;
  switch (op) {
    case 'sum':
      return Number(values.reduce((acc, v) => acc + v, 0).toFixed(2));
    case 'avg':
      return Number((values.reduce((acc, v) => acc + v, 0) / values.length).toFixed(2));
    case 'max':
      return Number(Math.max(...values).toFixed(2));
    case 'min':
      return Number(Math.min(...values).toFixed(2));
    default:
      return Number(values.reduce((acc, v) => acc + v, 0).toFixed(2));
  }
}

function normalizeChartType(raw?: string): DashboardChartType {
  const valid: DashboardChartType[] = [
    'bar',
    'horizontal_bar',
    'line',
    'area',
    'pie',
    'composed',
    'radar'
  ];
  if (raw && valid.includes(raw as DashboardChartType)) {
    return raw as DashboardChartType;
  }
  return 'bar';
}

function normalizeAggregation(raw?: string, col?: ColumnProfile): AggregationOp {
  const valid: AggregationOp[] = ['sum', 'avg', 'max', 'min', 'count', 'distinct_count'];
  if (raw && valid.includes(raw as AggregationOp)) {
    return raw as AggregationOp;
  }
  if (col?.isPercentageLike) return 'avg';
  return col?.kind === 'numeric' ? 'sum' : 'count';
}

function inferUnit(col?: ColumnProfile, explicitUnit?: string): string {
  if (explicitUnit && explicitUnit.trim()) return explicitUnit.trim();
  if (!col) return '';
  if (col.isPercentageLike) return '%';
  if (/(บาท|ล้านบาท|พันล้าน)/i.test(col.name)) {
    if (/พันล้าน/.test(col.name)) return 'พันล้านบาท';
    if (/ล้านบาท/.test(col.name)) return 'ล้านบาท';
    return 'บาท';
  }
  if (/(คน|ราย|บัญชี)/i.test(col.name)) {
    if (/บัญชี/.test(col.name)) return 'บัญชี';
    if (/คน/.test(col.name)) return 'คน';
    return 'ราย';
  }
  if (/(คะแนน|ดัชนี)/i.test(col.name)) return 'คะแนน';
  return '';
}

function computeChartData(
  rows: Record<string, any>[],
  xColumn: string,
  seriesSpecs: Array<{ key: string; column: string; label: string; aggregation: AggregationOp; color: string; type?: 'bar' | 'line' }>,
  sortBy: 'value_desc' | 'value_asc' | 'label_asc' | 'original',
  limit: number
): Array<Record<string, any>> {
  const grouped = new Map<string, Record<string, any>[]>();
  const orderKeys: string[] = [];

  for (const row of rows) {
    const rawLabel = row?.[xColumn];
    const labelStr = rawLabel !== null && rawLabel !== undefined && String(rawLabel).trim() !== ''
      ? String(rawLabel).trim()
      : 'ไม่ระบุ';
    if (!grouped.has(labelStr)) {
      grouped.set(labelStr, []);
      orderKeys.push(labelStr);
    }
    grouped.get(labelStr)!.push(row);
  }

  let dataPoints = orderKeys.map((label) => {
    const groupRows = grouped.get(label) || [];
    const point: Record<string, any> = {
      name: label.length > 34 ? `${label.slice(0, 32)}…` : label,
      fullName: label
    };
    for (const s of seriesSpecs) {
      if (s.aggregation === 'count') {
        point[s.key] = groupRows.length;
      } else if (s.aggregation === 'distinct_count') {
        const uniq = new Set(
          groupRows
            .map((r) => String(r?.[s.column] ?? '').trim())
            .filter(Boolean)
        );
        point[s.key] = uniq.size;
      } else {
        const nums: number[] = [];
        for (const r of groupRows) {
          const n = parseNumericValue(r?.[s.column]);
          if (n !== null) nums.push(n);
        }
        point[s.key] = aggregateNumbers(nums, s.aggregation);
      }
    }
    return point;
  });

  const primaryKey = seriesSpecs[0]?.key;
  if (primaryKey) {
    if (sortBy === 'value_desc') {
      dataPoints = [...dataPoints].sort((a, b) => Number(b[primaryKey] || 0) - Number(a[primaryKey] || 0));
    } else if (sortBy === 'value_asc') {
      dataPoints = [...dataPoints].sort((a, b) => Number(a[primaryKey] || 0) - Number(b[primaryKey] || 0));
    } else if (sortBy === 'label_asc') {
      dataPoints = [...dataPoints].sort((a, b) => String(a.fullName).localeCompare(String(b.fullName), 'th'));
    }
  }

  const safeLimit = Math.max(3, Math.min(25, Number(limit) || 12));
  return dataPoints.slice(0, safeLimit);
}

export function materializeDashboardFromBlueprint(
  blueprint: AiDashboardBlueprint,
  datasets: TopicDatasetForAi[],
  profiles: DatasetProfile[],
  topicTitle: string,
  topicColor: string
): GeneratedDashboardSpec {
  const safeDatasetIndex = (idx?: number) => {
    if (typeof idx === 'number' && idx >= 0 && idx < datasets.length) return idx;
    return 0;
  };

  // 1. Materialize KPI Cards (100% computed from real rows)
  const kpis: ComputedKpiCard[] = [];
  const rawKpis = Array.isArray(blueprint.kpis) ? blueprint.kpis : [];
  for (let i = 0; i < rawKpis.length && kpis.length < 6; i++) {
    const spec = rawKpis[i];
    const dIdx = safeDatasetIndex(spec.datasetIndex);
    const ds = datasets[dIdx];
    const prof = profiles[dIdx];
    if (!ds || !prof) continue;

    const workingRows = getWorkingRows(ds.rows, prof.bestLabelColumn);
    const colName = spec.column
      ? resolveColumnName(spec.column, prof, spec.aggregation === 'distinct_count' ? 'label' : 'numeric')
      : prof.numericColumns[0]?.name || prof.bestLabelColumn;
    const colProf = prof.columns.find((c) => c.name === colName);
    const op = normalizeAggregation(spec.aggregation, colProf);

    let value = 0;
    if (op === 'count') {
      value = workingRows.length;
    } else if (op === 'distinct_count') {
      const uniq = new Set(workingRows.map((r) => String(r?.[colName] ?? '').trim()).filter(Boolean));
      value = uniq.size;
    } else {
      const nums = workingRows
        .map((r) => parseNumericValue(r?.[colName]))
        .filter((n): n is number => n !== null);
      value = aggregateNumbers(nums, op);
    }

    const unit = inferUnit(colProf, spec.unit);
    kpis.push({
      id: `kpi_${i + 1}`,
      title: (spec.title || colName || `ตัวชี้วัดที่ ${i + 1}`).trim(),
      value,
      formattedValue: formatThaiMetricNumber(value, unit),
      unit,
      subtitle: (spec.subtitle || `คำนวณจริงจาก ${workingRows.length.toLocaleString()} แถว (${ds.name})`).trim(),
      accentColor: spec.accentColor && /^#[0-9a-fA-F]{3,8}$/.test(spec.accentColor)
        ? spec.accentColor
        : CHART_PALETTE[i % CHART_PALETTE.length],
      datasetName: ds.name,
      columnName: colName,
      aggregation: op
    });
  }

  // Ensure at least 3 KPI cards from real data if AI omitted them
  if (kpis.length < 3 && profiles[0]) {
    const p0 = profiles[0];
    const totalAllRows = datasets.reduce((acc, d) => acc + d.rows.length, 0);
    if (!kpis.some((k) => k.aggregation === 'count')) {
      kpis.unshift({
        id: 'kpi_total_rows',
        title: 'จำนวนข้อมูลทั้งหมดในหัวข้อ',
        value: totalAllRows,
        formattedValue: totalAllRows.toLocaleString('th-TH'),
        unit: 'แถว',
        subtitle: `รวมจาก ${datasets.length} ชุดข้อมูล`,
        accentColor: topicColor || '#2563eb',
        datasetName: datasets.map((d) => d.name).join(', '),
        columnName: p0.bestLabelColumn,
        aggregation: 'count'
      });
    }
    for (const numCol of p0.numericColumns) {
      if (kpis.length >= 4) break;
      if (kpis.some((k) => k.columnName === numCol.name)) continue;
      const op: AggregationOp = numCol.isPercentageLike ? 'avg' : 'sum';
      const val = op === 'avg' ? numCol.avg : numCol.sum;
      const unit = inferUnit(numCol);
      kpis.push({
        id: `kpi_auto_${kpis.length + 1}`,
        title: `${op === 'avg' ? 'ค่าเฉลี่ย' : 'ผลรวม'} ${numCol.name}`,
        value: val,
        formattedValue: formatThaiMetricNumber(val, unit),
        unit,
        subtitle: `ต่ำสุด ${formatThaiMetricNumber(numCol.min, unit)} • สูงสุด ${formatThaiMetricNumber(numCol.max, unit)}`,
        accentColor: CHART_PALETTE[kpis.length % CHART_PALETTE.length],
        datasetName: p0.name,
        columnName: numCol.name,
        aggregation: op
      });
    }
  }

  // 2. Materialize Interactive Recharts Blocks (100% computed from real rows)
  const charts: ComputedChartBlock[] = [];
  const rawCharts = Array.isArray(blueprint.charts) ? blueprint.charts : [];
  for (let i = 0; i < rawCharts.length && charts.length < 6; i++) {
    const cSpec = rawCharts[i];
    const dIdx = safeDatasetIndex(cSpec.datasetIndex);
    const ds = datasets[dIdx];
    const prof = profiles[dIdx];
    if (!ds || !prof || ds.rows.length === 0) continue;

    const xCol = resolveColumnName(cSpec.xColumn, prof, 'label');
    const workingRows = getWorkingRows(ds.rows, xCol);
    const chartType = normalizeChartType(cSpec.chartType);

    const rawSeries: BlueprintChartSeriesSpec[] = Array.isArray(cSpec.series) && cSpec.series.length > 0
      ? cSpec.series
      : prof.numericColumns.slice(0, chartType === 'pie' ? 1 : 2).map((nc) => ({
          column: nc.name,
          label: nc.name,
          aggregation: (nc.isPercentageLike ? 'avg' : 'sum') as AggregationOp
        }));

    const fallbackSeries: BlueprintChartSeriesSpec[] =
      rawSeries.length > 0
        ? rawSeries
        : [{ column: xCol, label: 'จำนวนรายการ', aggregation: 'count' }];

    const seriesSpecs = fallbackSeries
      .slice(0, chartType === 'pie' ? 1 : 4)
      .map((s, sIdx) => {
        const resolvedCol = s.aggregation === 'count'
          ? resolveColumnName(s.column, prof, 'label')
          : resolveColumnName(s.column, prof, 'numeric');
        const colProf = prof.columns.find((c) => c.name === resolvedCol);
        const op = normalizeAggregation(s.aggregation, colProf);
        return {
          key: `s${sIdx}`,
          column: resolvedCol,
          label: (s.label || resolvedCol || `ค่าที่ ${sIdx + 1}`).trim(),
          aggregation: op,
          color:
            s.color && /^#[0-9a-fA-F]{3,8}$/.test(s.color)
              ? s.color
              : CHART_PALETTE[(i + sIdx) % CHART_PALETTE.length],
          type: s.type
        };
      });

    const isTimeAxis = isYearColumnName(xCol) || /(เดือน|ไตรมาส|วันที่|month|quarter|date)/i.test(xCol);
    const sortBy = cSpec.sortBy || (isTimeAxis ? 'original' : 'value_desc');
    const defaultLimit = chartType === 'pie' ? 8 : chartType === 'radar' ? 8 : chartType === 'horizontal_bar' ? 12 : 12;
    const dataPoints = computeChartData(
      workingRows,
      xCol,
      seriesSpecs,
      sortBy,
      cSpec.limit || defaultLimit
    );

    if (dataPoints.length === 0) continue;

    // Filter out pie slices <= 0
    const finalData =
      chartType === 'pie'
        ? dataPoints.filter((d) => Number(d[seriesSpecs[0].key] || 0) > 0)
        : dataPoints;
    if (finalData.length === 0) continue;

    const firstColProf = prof.columns.find((c) => c.name === seriesSpecs[0].column);
    const unit = inferUnit(firstColProf, cSpec.unit);

    charts.push({
      id: `chart_${i + 1}`,
      title: (cSpec.title || `สรุปข้อมูล ${seriesSpecs[0].label} แยกตาม ${xCol}`).trim(),
      description: (cSpec.description || `ประมวลผลจากข้อมูลจริงทั้งหมด ${workingRows.length.toLocaleString()} แถว ในชุดข้อมูล "${ds.name}"`).trim(),
      chartType,
      xKey: 'name',
      xLabel: xCol,
      series: seriesSpecs.map((s) => ({
        key: s.key,
        label: s.label,
        color: s.color,
        type: s.type
      })),
      data: finalData,
      unit,
      spanFull: Boolean(cSpec.spanFull || (chartType === 'composed' && finalData.length >= 10)),
      datasetName: ds.name,
      rowCountUsed: workingRows.length
    });
  }

  // 3. Materialize Highlight Data Table
  let highlightTable: ComputedTableBlock | undefined;
  const tSpec = blueprint.highlightTable;
  const tIdx = safeDatasetIndex(tSpec?.datasetIndex);
  const tDs = datasets[tIdx];
  const tProf = profiles[tIdx];
  if (tDs && tProf && tDs.rows.length > 0) {
    const workingRows = getWorkingRows(tDs.rows, tProf.bestLabelColumn);
    const requestedCols = Array.isArray(tSpec?.columns) && tSpec.columns.length > 0
      ? tSpec.columns.map((c) => resolveColumnName(c, tProf)).filter(Boolean)
      : [
          tProf.bestLabelColumn,
          ...tProf.numericColumns.slice(0, 6).map((c) => c.name)
        ].filter(Boolean);
    const uniqueCols = Array.from(new Set(requestedCols));
    const finalCols = uniqueCols.length > 0 ? uniqueCols : tProf.columns.slice(0, 7).map((c) => c.name);

    let tableRows = [...workingRows];
    if (tSpec?.sortByColumn) {
      const sortCol = resolveColumnName(tSpec.sortByColumn, tProf, 'numeric');
      const dir = tSpec.sortDir === 'asc' ? 1 : -1;
      tableRows.sort((a, b) => {
        const na = parseNumericValue(a?.[sortCol]);
        const nb = parseNumericValue(b?.[sortCol]);
        if (na !== null && nb !== null) return (na - nb) * dir;
        return String(a?.[sortCol] ?? '').localeCompare(String(b?.[sortCol] ?? ''), 'th') * dir;
      });
    } else if (tProf.numericColumns[0]) {
      const sortCol = tProf.numericColumns[0].name;
      tableRows.sort((a, b) => (parseNumericValue(b?.[sortCol]) ?? -Infinity) - (parseNumericValue(a?.[sortCol]) ?? -Infinity));
    }

    const rowLimit = Math.max(5, Math.min(30, Number(tSpec?.limit) || 15));
    highlightTable = {
      title: (tSpec?.title || `ตารางสรุปข้อมูลสำคัญ — ${tDs.name}`).trim(),
      datasetName: tDs.name,
      columns: finalCols,
      rows: tableRows.slice(0, rowLimit).map((r) => {
        const slim: Record<string, any> = {};
        for (const c of finalCols) {
          slim[c] = r?.[c] ?? '';
        }
        return slim;
      }),
      totalRows: workingRows.length
    };
  }

  // 4. Detect & Compute Automatic Spatial Thailand 3D Map Data (if any dataset has Province or Region column)
  const spatialMap = detectAndComputeSpatialMap(datasets, profiles, topicTitle);

  return {
    dashboardTitle: (blueprint.dashboardTitle || `แดชบอร์ดภาพรวม — ${topicTitle}`).trim(),
    subtitle: (blueprint.subtitle || `สรุปวิเคราะห์จากชุดข้อมูลทั้งหมด ${datasets.length} ชุด (${datasets.reduce((a, d) => a + d.rows.length, 0).toLocaleString()} แถว)`).trim(),
    executiveSummary: (
      blueprint.executiveSummary ||
      `สรุปภาพรวมข้อมูลในหมวด "${topicTitle}" จากข้อมูลจริงทั้งหมด ${datasets.reduce((a, d) => a + d.rows.length, 0).toLocaleString()} แถว ครอบคลุม ${datasets.length} ชุดข้อมูล พร้อมกราฟและตัวชี้วัดสำคัญตามโจทย์การวิเคราะห์`
    ).trim(),
    keyInsights:
      Array.isArray(blueprint.keyInsights) && blueprint.keyInsights.length > 0
        ? blueprint.keyInsights.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 6)
        : [
            `ประมวลผลจากข้อมูลจริงครบทุกแถว (${datasets.reduce((a, d) => a + d.rows.length, 0).toLocaleString()} แถว จาก ${datasets.length} ชุดข้อมูล)`,
            ...kpis.slice(0, 3).map((k) => `${k.title}: ${k.formattedValue}${k.unit ? ` ${k.unit}` : ''}`)
          ],
    kpis,
    spatialMap,
    charts,
    highlightTable,
    generatedAt: new Date().toISOString()
  };
}

// ---------------------------------------------------------------------------
// Spatial Thailand Map Auto-Detector & Real-Data Aggregator
// ---------------------------------------------------------------------------

const REGION_THAI_NAMES: Record<string, string> = {
  North: 'ภาคเหนือ',
  Northeast: 'ภาคตะวันออกเฉียงเหนือ',
  Central: 'ภาคกลางและปริมณฑล',
  East: 'ภาคตะวันออก',
  West: 'ภาคตะวันตก',
  South: 'ภาคใต้'
};

const CANONICAL_PROVINCE_TO_ID: Map<string, string> = (() => {
  const m = new Map<string, string>();
  for (const [id, th] of Object.entries(THAILAND_PROVINCE_ID_TO_TH)) {
    if (id === 'lksg') continue;
    m.set(th, id);
  }
  return m;
})();

export function normalizeThaiProvinceName(raw: any): string | null {
  if (raw === null || raw === undefined) return null;
  let s = String(raw)
    .trim()
    .replace(/^(จังหวัด|จ\.|จ\s+)/i, '')
    .replace(/\s+/g, '');
  if (!s) return null;
  if (/^(กทม\.?|กรุงเทพฯ?|กรุงเทพมหานคร|bangkok)$/i.test(s)) return 'กรุงเทพมหานคร';
  if (/^(อยุธยา|พระนครศรีอยุธยา)$/i.test(s)) return 'พระนครศรีอยุธยา';
  if (CANONICAL_PROVINCE_TO_ID.has(s)) return s;
  for (const canonical of CANONICAL_PROVINCE_TO_ID.keys()) {
    if (s === canonical || (s.length >= 4 && canonical.includes(s))) {
      return canonical;
    }
  }
  return null;
}

export function normalizeThaiRegionKey(raw: any): string | null {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim().toLowerCase();
  if (!s) return null;
  if (/ตะวันออกเฉียงเหนือ|อีสาน|northeast/.test(s)) return 'Northeast';
  if (/ตะวันออก|east/.test(s)) return 'East';
  if (/ตะวันตก|west/.test(s)) return 'West';
  if (/เหนือ|north/.test(s)) return 'North';
  if (/ใต้|south/.test(s)) return 'South';
  if (/กลาง|กรุงเทพ|ปริมณฑล|กทม|central|bangkok/.test(s)) return 'Central';
  return null;
}

export function detectAndComputeSpatialMap(
  datasets: TopicDatasetForAi[],
  profiles: DatasetProfile[],
  topicTitle: string
): ComputedSpatialMapData | undefined {
  // Priority 1: Look for a dataset with a Province column (>= 4 matched Thai provinces)
  for (let dIdx = 0; dIdx < datasets.length; dIdx++) {
    const ds = datasets[dIdx];
    const prof = profiles[dIdx];
    if (!ds || !prof || ds.rows.length === 0) continue;

    const candidateCols = [...prof.columns].sort((a, b) => {
      const aScore = /(จังหวัด|province)/i.test(a.name) ? 10 : 0;
      const bScore = /(จังหวัด|province)/i.test(b.name) ? 10 : 0;
      return bScore - aScore;
    });

    for (const col of candidateCols) {
      if (col.kind === 'numeric' || col.kind === 'id') continue;
      const workingRows = getWorkingRows(ds.rows, col.name);
      const provBuckets = new Map<string, Record<string, any>[]>();
      for (const r of workingRows) {
        const canonical = normalizeThaiProvinceName(r?.[col.name]);
        if (!canonical) continue;
        if (!provBuckets.has(canonical)) provBuckets.set(canonical, []);
        provBuckets.get(canonical)!.push(r);
      }

      if (provBuckets.size >= 4) {
        // Prioritize headline summary/total/ratio numeric columns for the interactive Map Metric Switcher (up to 6 layers)
        const rankedMetrics = [...prof.numericColumns].sort((a, b) => {
          const scoreCol = (c: ColumnProfile) => {
            let s = 0;
            if (/^(รวม|จำนวน|คะแนน|ดัชนี|สัดส่วน|อัตรา|total|sum|score)/i.test(c.name)) s += 20;
            if (c.isPercentageLike) s += 8;
            return s;
          };
          return scoreCol(b) - scoreCol(a);
        });

        const selectedMetricCols: Array<ColumnProfile | null> =
          rankedMetrics.length > 0 ? rankedMetrics.slice(0, 6) : [null];

        const metricLayers: ComputedSpatialMetricLayer[] = selectedMetricCols.map((mCol, mIdx) => {
          const op: AggregationOp = mCol ? (mCol.isPercentageLike ? 'avg' : 'sum') : 'count';
          const unit = mCol ? inferUnit(mCol) : 'รายการ';
          const provinceValues: Record<string, number> = {};
          const regionBuckets = new Map<string, { nums: number[]; provinces: Set<string>; rowCount: number }>();

          for (const [provName, pRows] of provBuckets.entries()) {
            let val = pRows.length;
            if (mCol && op !== 'count') {
              const nums = pRows
                .map((r) => parseNumericValue(r?.[mCol.name]))
                .filter((n): n is number => n !== null);
              val = aggregateNumbers(nums, op);
            }
            provinceValues[provName] = val;

            const pId = CANONICAL_PROVINCE_TO_ID.get(provName) || '';
            const rKey = PROVINCE_TO_MDC_REGION[pId] || 'Central';
            if (!regionBuckets.has(rKey)) {
              regionBuckets.set(rKey, { nums: [], provinces: new Set(), rowCount: 0 });
            }
            const rb = regionBuckets.get(rKey)!;
            rb.nums.push(val);
            rb.provinces.add(provName);
            rb.rowCount += pRows.length;
          }

          const regionValues: Record<string, ComputedSpatialRegionStat> = {};
          for (const [rKey, rb] of regionBuckets.entries()) {
            const regionVal =
              op === 'avg'
                ? aggregateNumbers(rb.nums, 'avg')
                : aggregateNumbers(rb.nums, 'sum');
            regionValues[rKey] = {
              regionKey: rKey,
              regionName: REGION_THAI_NAMES[rKey] || rKey,
              value: regionVal,
              count: rb.rowCount,
              provinceCount: rb.provinces.size
            };
          }

          const allVals = Object.values(provinceValues);
          const minValue = allVals.length > 0 ? Math.min(...allVals) : 0;
          const maxValue = allVals.length > 0 ? Math.max(...allVals) : 0;
          const avgValue = allVals.length > 0 ? aggregateNumbers(allVals, 'avg') : 0;
          const totalValue = allVals.length > 0 ? aggregateNumbers(allVals, op === 'avg' ? 'avg' : 'sum') : 0;

          return {
            key: `metric_${mIdx}`,
            column: mCol ? mCol.name : col.name,
            label: mCol ? mCol.name : 'จำนวนรายการ',
            unit,
            aggregation: op,
            accentColor: CHART_PALETTE[mIdx % CHART_PALETTE.length],
            provinceValues,
            regionValues,
            minValue,
            maxValue,
            avgValue,
            totalValue
          };
        });

        const primaryLayer = metricLayers[0];
        return {
          mode: 'province',
          title: `แผนที่แสดงข้อมูลเชิงพื้นที่ — ${topicTitle}`,
          description: `การกระจายตัวเชิงพื้นที่ครอบคลุม ${provBuckets.size} จังหวัด จากชุดข้อมูล "${ds.name}" (คลิกปุ่มด้านบนเพื่อสลับตัวชี้วัด หรือคลิกจังหวัดบนแผนที่เพื่อเจาะลึก)`,
          datasetName: ds.name,
          locationColumn: col.name,
          metricColumn: primaryLayer.column,
          metricLabel: primaryLayer.label,
          unit: primaryLayer.unit,
          aggregation: primaryLayer.aggregation,
          provinceValues: primaryLayer.provinceValues,
          regionValues: primaryLayer.regionValues,
          minValue: primaryLayer.minValue,
          maxValue: primaryLayer.maxValue,
          avgValue: primaryLayer.avgValue,
          coveredProvincesCount: provBuckets.size,
          metrics: metricLayers
        };
      }
    }
  }

  // Priority 2: Look for a dataset with a Region column (>= 3 matched Thai regions)
  for (let dIdx = 0; dIdx < datasets.length; dIdx++) {
    const ds = datasets[dIdx];
    const prof = profiles[dIdx];
    if (!ds || !prof || ds.rows.length === 0) continue;

    for (const col of prof.columns) {
      if (col.kind === 'numeric' || col.kind === 'id') continue;
      if (!/(ภาค|ภูมิภาค|region)/i.test(col.name)) continue;

      const workingRows = getWorkingRows(ds.rows, col.name);
      const regBuckets = new Map<string, Record<string, any>[]>();
      for (const r of workingRows) {
        const rKey = normalizeThaiRegionKey(r?.[col.name]);
        if (!rKey) continue;
        if (!regBuckets.has(rKey)) regBuckets.set(rKey, []);
        regBuckets.get(rKey)!.push(r);
      }

      if (regBuckets.size >= 3) {
        const metricCol = prof.numericColumns[0];
        const op: AggregationOp = metricCol
          ? (metricCol.isPercentageLike ? 'avg' : 'sum')
          : 'count';
        const unit = metricCol ? inferUnit(metricCol) : 'รายการ';
        const regionValues: Record<string, ComputedSpatialRegionStat> = {};
        const provinceValues: Record<string, number> = {};

        for (const [rKey, rRows] of regBuckets.entries()) {
          let val = rRows.length;
          if (metricCol && op !== 'count') {
            const nums = rRows
              .map((r) => parseNumericValue(r?.[metricCol.name]))
              .filter((n): n is number => n !== null);
            val = aggregateNumbers(nums, op);
          }
          let provCount = 0;
          for (const [pId, pReg] of Object.entries(PROVINCE_TO_MDC_REGION)) {
            if (pId === 'lksg') continue;
            if (pReg === rKey) {
              const th = THAILAND_PROVINCE_ID_TO_TH[pId];
              if (th) {
                provinceValues[th] = val;
                provCount += 1;
              }
            }
          }
          regionValues[rKey] = {
            regionKey: rKey,
            regionName: REGION_THAI_NAMES[rKey] || rKey,
            value: val,
            count: rRows.length,
            provinceCount: provCount
          };
        }

        const allVals = Object.values(regionValues).map((x) => x.value);
        return {
          mode: 'region',
          title: `แผนที่เปรียบเทียบรายภูมิภาค — ${metricCol ? metricCol.name : topicTitle}`,
          description: `เปรียบเทียบ "${metricCol ? metricCol.name : 'จำนวนรายการ'}" จำแนกรายภูมิภาค (${regBuckets.size} ภูมิภาค) จากชุดข้อมูล "${ds.name}"`,
          datasetName: ds.name,
          locationColumn: col.name,
          metricColumn: metricCol ? metricCol.name : col.name,
          metricLabel: metricCol ? metricCol.name : 'จำนวนรายการ',
          unit,
          aggregation: op,
          provinceValues,
          regionValues,
          minValue: allVals.length > 0 ? Math.min(...allVals) : 0,
          maxValue: allVals.length > 0 ? Math.max(...allVals) : 0,
          avgValue: allVals.length > 0 ? aggregateNumbers(allVals, 'avg') : 0,
          coveredProvincesCount: Object.keys(provinceValues).length
        };
      }
    }
  }

  return undefined;
}

// ---------------------------------------------------------------------------
// Prompt-Aware Smart Fallback Blueprint Builder (Works even without API Key)
// ---------------------------------------------------------------------------

export function buildSmartFallbackBlueprint(
  prompt: string,
  topicTitle: string,
  profiles: DatasetProfile[],
  topicColor: string
): AiDashboardBlueprint {
  const p = prompt.toLowerCase();
  const primary = profiles[0];
  if (!primary) {
    return {
      dashboardTitle: `แดชบอร์ดภาพรวม — ${topicTitle}`,
      subtitle: 'ยังไม่พบข้อมูลในชุดข้อมูล',
      executiveSummary: 'กรุณานำเข้าชุดข้อมูลอย่างน้อย 1 ตารางในหัวข้อนี้แล้วกด Generate Dashboard อีกครั้ง',
      keyInsights: [],
      kpis: [],
      charts: []
    };
  }

  const wantsPie = /(สัดส่วน|วงกลม|pie|donut|ร้อยละ|เปอร์เซ็นต์)/i.test(p);
  const wantsLine = /(เส้น|แนวโน้ม|trend|line|เวลา|รายปี|รายเดือน|เปรียบเทียบปี)/i.test(p);
  const wantsArea = /(พื้นที่|area|สะสม)/i.test(p);
  const wantsRadar = /(เรดาร์|radar|มิติ|ใยแมงมุม)/i.test(p);
  const wantsHorizontal = /(แนวนอน|horizontal|จัดอันดับ|อันดับ|top|สูงสุด|ต่ำสุด)/i.test(p);
  const topMatch = p.match(/(?:top|อันดับ)\s*(\d{1,2})/i);
  const requestedLimit = topMatch ? Math.max(3, Math.min(20, Number(topMatch[1]))) : 10;

  // Prioritize numeric columns mentioned in the prompt
  const prioritizedNumerics = [...primary.numericColumns].sort((a, b) => {
    const aHit = p.includes(a.name.toLowerCase()) ? 1 : 0;
    const bHit = p.includes(b.name.toLowerCase()) ? 1 : 0;
    return bHit - aHit;
  });

  const kpis: BlueprintKpiSpec[] = [
    {
      title: `จำนวนรายการทั้งหมด (${primary.bestLabelColumn || 'ข้อมูล'})`,
      datasetIndex: 0,
      column: primary.bestLabelColumn,
      aggregation: 'distinct_count',
      unit: 'รายการ',
      subtitle: `จากข้อมูลทั้งหมด ${primary.filteredRowCount.toLocaleString()} แถวใน ${profiles.length} ชุดข้อมูล`,
      accentColor: topicColor || '#2563eb'
    }
  ];

  for (let i = 0; i < Math.min(4, prioritizedNumerics.length); i++) {
    const nc = prioritizedNumerics[i];
    const op: AggregationOp = nc.isPercentageLike ? 'avg' : 'sum';
    kpis.push({
      title: `${op === 'avg' ? 'ค่าเฉลี่ย' : 'รวม'} ${nc.name}`,
      datasetIndex: 0,
      column: nc.name,
      aggregation: op,
      subtitle: `ต่ำสุด ${formatThaiMetricNumber(nc.min)} • สูงสุด ${formatThaiMetricNumber(nc.max)}`,
      accentColor: CHART_PALETTE[(i + 1) % CHART_PALETTE.length]
    });
  }

  // Standard MDC Overview 4-Chart Blueprint:
  // CHART 1: Donut/Pie Share | CHART 2: Top N Bar/Horizontal Ranking | CHART 3: Composed 2-Metric Comparison | CHART 4: Deep-dive Bar/Line
  const charts: BlueprintChartSpec[] = [];
  const xCol = primary.bestLabelColumn;

  if (prioritizedNumerics.length >= 1) {
    const c1 = prioritizedNumerics[0];
    charts.push({
      title: `สัดส่วน ${c1.name} จำแนกตาม ${xCol}`,
      description: `สัดส่วนหลักของ "${c1.name}" จากข้อมูลจริงทั้งหมด ${primary.filteredRowCount.toLocaleString()} แถว`,
      chartType: wantsLine ? 'line' : 'pie',
      datasetIndex: 0,
      xColumn: xCol,
      series: [{ column: c1.name, label: c1.name, aggregation: c1.isPercentageLike ? 'avg' : 'sum', color: topicColor || '#2563eb' }],
      sortBy: 'value_desc',
      limit: wantsLine ? requestedLimit : 8,
      spanFull: false
    });

    charts.push({
      title: `จัดอันดับ ${c1.name} สูงสุด Top ${requestedLimit} (${xCol})`,
      description: `เปรียบเทียบอันดับค่าสูงสุดของ "${c1.name}" ราย ${xCol}`,
      chartType: wantsHorizontal ? 'horizontal_bar' : 'bar',
      datasetIndex: 0,
      xColumn: xCol,
      series: [{ column: c1.name, label: c1.name, aggregation: c1.isPercentageLike ? 'avg' : 'sum', color: '#059669' }],
      sortBy: 'value_desc',
      limit: requestedLimit,
      spanFull: false
    });
  }

  if (prioritizedNumerics.length >= 2) {
    const c1 = prioritizedNumerics[0];
    const c2 = prioritizedNumerics[1];
    charts.push({
      title: `เปรียบเทียบความสัมพันธ์ ${c1.name} และ ${c2.name}`,
      description: `วิเคราะห์เปรียบเทียบ 2 ตัวชี้วัดหลักควบคู่กันจากชุดข้อมูล "${primary.name}"`,
      chartType: wantsRadar ? 'radar' : wantsArea ? 'area' : 'composed',
      datasetIndex: 0,
      xColumn: xCol,
      series: [
        { column: c1.name, label: c1.name, aggregation: c1.isPercentageLike ? 'avg' : 'sum', color: '#2563eb', type: 'bar' },
        { column: c2.name, label: c2.name, aggregation: c2.isPercentageLike ? 'avg' : 'sum', color: '#d97706', type: 'line' }
      ],
      sortBy: 'value_desc',
      limit: requestedLimit,
      spanFull: false
    });
  }

  if (prioritizedNumerics.length >= 3) {
    const c3 = prioritizedNumerics[2];
    charts.push({
      title: `วิเคราะห์เชิงลึก ${c3.name} ตาม ${xCol}`,
      description: `แสดงการกระจายตัวและค่าเปรียบเทียบของ "${c3.name}"`,
      chartType: wantsPie ? 'bar' : 'horizontal_bar',
      datasetIndex: 0,
      xColumn: xCol,
      series: [{ column: c3.name, label: c3.name, aggregation: c3.isPercentageLike ? 'avg' : 'sum', color: '#7c3aed' }],
      sortBy: 'value_desc',
      limit: requestedLimit
    });
  }

  // Also include charts from additional datasets in this topic (if multiple datasets exist!)
  for (let dIdx = 1; dIdx < profiles.length && charts.length < 6; dIdx++) {
    const extraProf = profiles[dIdx];
    const extraNum = extraProf.numericColumns[0];
    if (extraNum) {
      charts.push({
        title: `${extraNum.name} — ${extraProf.name}`,
        description: `สรุปจากชุดข้อมูล "${extraProf.name}" (${extraProf.filteredRowCount.toLocaleString()} แถว)`,
        chartType: charts.length % 2 === 0 ? 'bar' : 'horizontal_bar',
        datasetIndex: dIdx,
        xColumn: extraProf.bestLabelColumn,
        series: [{ column: extraNum.name, label: extraNum.name, aggregation: extraNum.isPercentageLike ? 'avg' : 'sum', color: CHART_PALETTE[charts.length % CHART_PALETTE.length] }],
        sortBy: 'value_desc',
        limit: requestedLimit
      });
    }
  }

  // Categorical count fallback if dataset has no numeric columns
  if (charts.length === 0) {
    charts.push({
      title: `จำนวนรายการแยกตาม ${xCol}`,
      description: `นับจำนวนข้อมูลจริงจากทั้งหมด ${primary.filteredRowCount.toLocaleString()} แถว`,
      chartType: wantsPie ? 'pie' : 'horizontal_bar',
      datasetIndex: 0,
      xColumn: xCol,
      series: [{ column: xCol, label: 'จำนวนรายการ', aggregation: 'count', color: topicColor || '#2563eb' }],
      sortBy: 'value_desc',
      limit: requestedLimit,
      spanFull: true
    });
  }

  const keyInsights: string[] = [
    `วิเคราะห์ครอบคลุมข้อมูลจริงทั้งหมด ${profiles.reduce((a, x) => a + x.filteredRowCount, 0).toLocaleString()} แถว จาก ${profiles.length} ชุดข้อมูล`,
    ...prioritizedNumerics.slice(0, 3).map((nc) => {
      const u = inferUnit(nc);
      return `${nc.name}: ค่าเฉลี่ย ${formatThaiMetricNumber(nc.avg, u)}${u ? ` ${u}` : ''} (ต่ำสุด ${formatThaiMetricNumber(nc.min, u)} • สูงสุด ${formatThaiMetricNumber(nc.max, u)})`;
    })
  ];

  return {
    dashboardTitle: `แดชบอร์ดภาพรวม — ${topicTitle}`,
    subtitle: `แดชบอร์ดสรุปภาพรวมและตัวชี้วัดสำคัญของ${topicTitle}`,
    executiveSummary: `สรุปผลการวิเคราะห์ข้อมูลในหมวด "${topicTitle}" จากชุดข้อมูลทั้งหมด ${profiles.length} ชุด ครอบคลุมข้อมูลจริง ${profiles.reduce((a, x) => a + x.filteredRowCount, 0).toLocaleString()} แถว โดยจัดทำ KPI หลักและกราฟเปรียบเทียบตัวชี้วัดสำคัญตามโจทย์ที่กำหนด`,
    keyInsights,
    kpis,
    charts,
    highlightTable: {
      title: `ตารางข้อมูลสรุปสำคัญ — ${primary.name}`,
      datasetIndex: 0,
      columns: [primary.bestLabelColumn, ...prioritizedNumerics.slice(0, 5).map((c) => c.name)].filter(Boolean),
      sortByColumn: prioritizedNumerics[0]?.name,
      sortDir: 'desc',
      limit: 15
    }
  };
}

// ---------------------------------------------------------------------------
// OpenRouter AI Blueprint Generator (Resilient Key Pool Rotation + Failover)
// ---------------------------------------------------------------------------

async function callOpenRouterForDashboardBlueprint(
  prompt: string,
  topicTitle: string,
  profiles: DatasetProfile[]
): Promise<{ blueprint: AiDashboardBlueprint; modelUsed: string } | null> {
  try {
    await fetchAiConfigFromDb();
  } catch {}

  const poolKeys = getOpenRouterKeyPool();
  if (poolKeys.length === 0) {
    return null;
  }

  const model = getStoredOpenRouterModel() || 'openai/gpt-4o-mini';

  const compactSchemaSummary = profiles.map((p) => ({
    datasetIndex: p.datasetIndex,
    datasetName: p.name,
    totalRows: p.filteredRowCount,
    recommendedLabelColumn: p.bestLabelColumn,
    columns: p.columns.slice(0, 22).map((c) => ({
      name: c.name,
      type: c.kind,
      isPercent: c.isPercentageLike,
      uniqueCount: c.uniqueCount,
      ...(c.kind === 'numeric'
        ? { sum: c.sum, avg: c.avg, min: c.min, max: c.max }
        : { samples: c.sampleValues.slice(0, 4) })
    }))
  }));

  const systemPrompt = `คุณคือผู้เชี่ยวชาญด้าน Data Analytics และ Executive Dashboard Designer สำหรับศูนย์คุณธรรม (องค์การมหาชน)
หน้าที่ของคุณคือออกแบบโครงสร้าง Dashboard (JSON Blueprint) ที่ตอบโจทย์ Prompt ของผู้ใช้ โดยอ้างอิงชื่อคอลัมน์จริงที่มีอยู่ใน Datasets เท่านั้น (ห้ามแต่งชื่อคอลัมน์ขึ้นเอง)

กติกาการสร้าง JSON Blueprint:
1. ตอบเป็น JSON Object เท่านั้น ห้ามมีข้อความอื่นหรือ markdown code fence
2. ชื่อคอลัมน์ทุกตัว (column, xColumn, sortByColumn, columns) ต้องตรงกับชื่อคอลัมน์จริงใน datasetSchema เป๊ะๆ
3. ออกแบบ KPI Cards 4-5 ใบ (kpis) และกราฟสรุป 4 กราฟ (charts) ตามมาตรฐานหน้าภาพรวมศูนย์คุณธรรม (เช่น CHART 1: pie/donut สัดส่วน, CHART 2: bar/horizontal_bar จัดอันดับ Top 10-12, CHART 3: composed/line เปรียบเทียบ 2 มิติ, CHART 4: horizontal_bar/radar เชิงลึก) ให้ตรงกับสิ่งที่ผู้ใช้ร้องขอใน Prompt
4. chartType ที่รองรับ: "bar" | "horizontal_bar" | "line" | "area" | "pie" | "composed" | "radar"
5. aggregation ที่รองรับ: "sum" | "avg" | "max" | "min" | "count" | "distinct_count" (หากเป็นคอลัมน์ร้อยละ/คะแนน/อัตรา ควรใช้ "avg" แทน "sum")
6. ทุกข้อความอธิบาย (dashboardTitle, subtitle, executiveSummary, keyInsights, chart title/description) เขียนเป็นภาษาไทยระดับผู้บริหารที่กระชับ ชัดเจน และอ้างอิงข้อมูลจริง
7. โครงสร้าง JSON ที่ต้องส่งกลับ:
{
  "dashboardTitle": "ชื่อ Dashboard ภาษาไทย",
  "subtitle": "คำอธิบายสั้นๆ 1 บรรทัด",
  "executiveSummary": "บทสรุปผู้บริหาร 2-3 ประโยคที่อ้างอิงตัวเลขสถิติจริงจาก Schema",
  "keyInsights": ["ข้อค้นพบสำคัญที่ 1", "ข้อค้นพบสำคัญที่ 2", "ข้อค้นพบสำคัญที่ 3"],
  "kpis": [
    { "title": "ชื่อ KPI", "datasetIndex": 0, "column": "ชื่อคอลัมน์จริง", "aggregation": "sum|avg|max|min|count|distinct_count", "unit": "หน่วย", "subtitle": "คำอธิบายสั้นๆ", "accentColor": "#2563eb" }
  ],
  "charts": [
    {
      "title": "ชื่อกราฟภาษาไทย",
      "description": "คำอธิบายว่ากราฟนี้สื่ออะไร",
      "chartType": "bar|horizontal_bar|line|area|pie|composed|radar",
      "datasetIndex": 0,
      "xColumn": "ชื่อคอลัมน์แกน X จริง",
      "series": [
        { "column": "ชื่อคอลัมน์ค่าจริง", "label": "ชื่อแสดงใน Legend", "aggregation": "sum|avg|max|min|count", "color": "#2563eb", "type": "bar|line" }
      ],
      "sortBy": "value_desc|value_asc|label_asc|original",
      "limit": 10,
      "unit": "หน่วย",
      "spanFull": false
    }
  ],
  "highlightTable": {
    "title": "ชื่อตารางสรุปสำคัญ",
    "datasetIndex": 0,
    "columns": ["คอลัมน์1", "คอลัมน์2", "คอลัมน์3"],
    "sortByColumn": "คอลัมน์ตัวเลขจริง",
    "sortDir": "desc",
    "limit": 15
  }
}`;

  const userMessage = `หัวข้อข้อมูลศูนย์คุณธรรม: "${topicTitle}"
คำสั่ง Prompt ของผู้ใช้:
"""
${prompt.trim()}
"""

โครงสร้างและสถิติจริงของ Datasets ทั้งหมดในหัวข้อนี้:
${JSON.stringify(compactSchemaSummary, null, 2)}

กรุณาออกแบบ Dashboard Blueprint (JSON) ที่ตรงกับ Prompt และครอบคลุมข้อมูลทั้งหมดอย่างมีประสิทธิภาพ`;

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
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${activeKey}`,
          'HTTP-Referer': typeof window !== 'undefined' ? window.location.origin : 'https://synergy.addpay.in.th',
          'X-Title': 'MDC AI Dashboard Generator',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model,
          temperature: 0.25,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userMessage }
          ]
        })
      });
      clearTimeout(timeoutId);

      if (res.status === 429) {
        openRouterKeyPoolManager.markRateLimited(activeKey, 60000);
        continue;
      }

      if (!res.ok) {
        console.warn(`OpenRouter dashboard generation HTTP ${res.status}`);
        continue;
      }

      const data = await res.json();
      const content = data?.choices?.[0]?.message?.content;
      if (!content || typeof content !== 'string') continue;

      openRouterKeyPoolManager.markSuccess(activeKey);

      const cleaned = content
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```\s*$/i, '')
        .trim();
      const firstBrace = cleaned.indexOf('{');
      const lastBrace = cleaned.lastIndexOf('}');
      const jsonStr = firstBrace >= 0 && lastBrace > firstBrace ? cleaned.slice(firstBrace, lastBrace + 1) : cleaned;
      const parsed = JSON.parse(jsonStr) as AiDashboardBlueprint;
      if (parsed && typeof parsed === 'object') {
        return { blueprint: parsed, modelUsed: model };
      }
    } catch (err) {
      console.warn('OpenRouter attempt error:', err);
    }
  }

  return null;
}

// ---------------------------------------------------------------------------
// End-to-End Orchestrator: Fetch 100% Rows -> AI Blueprint -> Compute -> Save DB
// ---------------------------------------------------------------------------

export async function generateAndPersistTopicDashboard(params: {
  topicId: string;
  topicTitle: string;
  topicColor: string;
  topicIcon: string;
  isSystemTopic: boolean;
  prompt: string;
  builtInTables?: Array<{ id: string; name: string }>;
  selectedDatasetIds?: string[];
  onProgress?: (stepText: string) => void;
}): Promise<{ ok: boolean; record?: GeneratedDashboardRecord; error?: string }> {
  const {
    topicId,
    topicTitle,
    topicColor,
    topicIcon,
    isSystemTopic,
    prompt,
    builtInTables = [],
    selectedDatasetIds,
    onProgress
  } = params;

  const cleanPrompt = prompt.trim();
  if (!cleanPrompt) {
    return { ok: false, error: 'กรุณาระบุ Prompt ที่ต้องการให้ AI สร้าง Dashboard' };
  }

  onProgress?.('1/3 กำลังดึงข้อมูลครบทุกแถว (100%) จากฐานข้อมูล PostgreSQL DB-MDC...');
  let datasets: TopicDatasetForAi[] = [];
  if (Array.isArray(selectedDatasetIds) && selectedDatasetIds.length > 0) {
    const pickedIds = Array.from(new Set(selectedDatasetIds.filter(Boolean)));
    const foundById = new Map<string, TopicDatasetForAi>();
    try {
      const byIdsRes = await fetch('/api/pilot-sqlite/central-datasets/by-ids', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: pickedIds })
      });
      if (byIdsRes.ok) {
        const byIdsData = await byIdsRes.json();
        if (byIdsData?.ok && Array.isArray(byIdsData.datasets)) {
          for (const ds of byIdsData.datasets) {
            if (ds?.id && Array.isArray(ds.rows) && ds.rows.length > 0) {
              foundById.set(ds.id, {
                id: ds.id,
                name: ds.name || ds.id,
                sourceAgency: ds.sourceAgency || 'ศูนย์คุณธรรม (องค์การมหาชน)',
                sourceType: ds.sourceType || 'CSV/Excel',
                isCleansed: Boolean(ds.isCleansed),
                usingCleansedRows: Boolean(ds.usingCleansedRows),
                rows: ds.rows
              });
            }
          }
        }
      }
    } catch {}

    const builtInMap = new Map(builtInTables.map((t) => [t.id, t.name]));
    const missingIds = pickedIds.filter((id) => !foundById.has(id));
    await Promise.all(
      missingIds.map(async (id) => {
        try {
          const unified = await fetchUnifiedTableData(id);
          if (unified && Array.isArray(unified.rows) && unified.rows.length > 0) {
            foundById.set(id, {
              id,
              name: builtInMap.get(id) || id,
              sourceAgency: 'ศูนย์คุณธรรม (องค์การมหาชน)',
              sourceType: 'DuckDB',
              isCleansed: true,
              usingCleansedRows: true,
              rows: unified.rows
            });
          }
        } catch {}
      })
    );

    datasets = pickedIds
      .map((id) => foundById.get(id))
      .filter((d): d is TopicDatasetForAi => Boolean(d && d.rows.length > 0));
  } else {
    datasets = await fetchFullTopicDatasetsFromApi(topicId, builtInTables);
  }

  if (datasets.length === 0) {
    return {
      ok: false,
      error: `ยังไม่พบชุดข้อมูลที่มีแถวข้อมูลในหัวข้อ "${topicTitle}" กรุณาเลือกชุดข้อมูลของศูนย์คุณธรรมอย่างน้อย 1 ชุดก่อนกด Generate Dashboard`
    };
  }

  const profiles = profileTopicDatasets(datasets);
  const totalRows = datasets.reduce((acc, d) => acc + d.rows.length, 0);
  const rawFallbackCount = datasets.filter((d) => !d.usingCleansedRows).length;

  onProgress?.(
    `2/3 กำลังให้ AI ออกแบบ Dashboard & กราฟสรุปตาม Prompt (จาก ${datasets.length} ชุดข้อมูล • ${totalRows.toLocaleString()} แถว)...`
  );

  const aiResult = await callOpenRouterForDashboardBlueprint(cleanPrompt, topicTitle, profiles);
  const aiEngineMode: 'openrouter' | 'smart_fallback' = aiResult ? 'openrouter' : 'smart_fallback';
  const modelUsed = aiResult ? aiResult.modelUsed : 'MDC Smart Data Engine';
  const blueprint = aiResult
    ? aiResult.blueprint
    : buildSmartFallbackBlueprint(cleanPrompt, topicTitle, profiles, topicColor);

  onProgress?.('3/3 กำลังคำนวณตัวเลขจริง 100% จากทุกแถวใน Dataset และบันทึกลง PostgreSQL DB-MDC...');
  let dashboardSpec = materializeDashboardFromBlueprint(
    blueprint,
    datasets,
    profiles,
    topicTitle,
    topicColor
  );

  // If AI blueprint produced 0 valid charts (e.g., mismatched columns), supplement with smart fallback charts
  if (dashboardSpec.charts.length === 0) {
    const fallbackBp = buildSmartFallbackBlueprint(cleanPrompt, topicTitle, profiles, topicColor);
    const fallbackSpec = materializeDashboardFromBlueprint(
      fallbackBp,
      datasets,
      profiles,
      topicTitle,
      topicColor
    );
    dashboardSpec = {
      ...dashboardSpec,
      charts: fallbackSpec.charts,
      kpis: dashboardSpec.kpis.length > 0 ? dashboardSpec.kpis : fallbackSpec.kpis,
      highlightTable: dashboardSpec.highlightTable || fallbackSpec.highlightTable
    };
  }

  const sourceSummary: GeneratedDashboardSourceSummary = {
    datasetCount: datasets.length,
    totalRows,
    rawFallbackCount,
    datasetNames: datasets.map((d) => d.name)
  };

  const saved = await saveGeneratedDashboardToApi({
    topicId,
    topicTitle,
    topicColor,
    topicIcon,
    isSystemTopic,
    prompt: cleanPrompt,
    modelUsed,
    aiEngineMode,
    dashboardSpec,
    sourceSummary
  });

  if (!saved.ok || !saved.dashboard) {
    return { ok: false, error: saved.error || 'บันทึก Dashboard ลงฐานข้อมูลไม่สำเร็จ' };
  }

  return { ok: true, record: saved.dashboard };
}
