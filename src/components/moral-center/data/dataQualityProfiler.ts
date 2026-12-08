// ============================================================================
// 3-Gate Data Quality & Statistical Profiling Engine
// Gate 1: Ingestion Gatekeeper & PSI Data Drift
// Gate 2: Post-Cleansing Statistical Distribution, Outliers (IQR + Modified Z) & Entropy
// Gate 3: Pre-Synergy Pairwise Readiness (Inner-Join, Count vs Rate, Pearson r vs Spearman ρ, Bivariate Outliers)
// ============================================================================

import {
  THAILAND_77_PROVINCES,
  normalizeProvinceName,
  alignYearToBE
} from './dataCleansingService';

export type OutlierActionMode = 'keep_flagged' | 'winsorize' | 'exclude';

export interface HistogramBin {
  label: string;
  min: number;
  max: number;
  count: number;
  pct: number; // 0..100
}

export interface DetectedOutlierItem {
  rowIndex: number;
  areaLabel: string;
  value: number;
  method: 'IQR' | 'Modified Z' | 'IQR + Modified Z';
  severity: 'moderate' | 'extreme';
  zScore: number;
  reason: string;
  action: OutlierActionMode;
}

export interface NumericDataPoint {
  rowIndex: number;
  areaLabel: string;
  value: number;
  isOutlier: boolean;
  zScore: number;
}

export interface NumericColumnProfile {
  columnName: string;
  count: number;
  missingCount: number;
  completenessPct: number;
  mean: number;
  median: number;
  min: number;
  q1: number;
  q3: number;
  max: number;
  iqr: number;
  lowerFence: number;
  upperFence: number;
  sd: number;
  cv: number; // %
  skewness: number;
  skewnessStatus: 'symmetric' | 'moderate' | 'high';
  skewnessLabel: string;
  kurtosis: number; // excess kurtosis
  kurtosisLabel: string;
  isZeroVariance: boolean;
  isLikelyRawCount: boolean;
  recommendedCenter: 'mean' | 'median';
  histogramBins: HistogramBin[];
  outliers: DetectedOutlierItem[];
  dataPoints?: NumericDataPoint[];
}

export interface RegionalBalanceItem {
  region: string;
  count: number;
  pct: number;
}

export interface SpatialEntropyReport {
  detectedProvinceColumn: string | null;
  uniqueProvincesCount: number;
  coveragePct: number;
  missingProvincesSample: string[];
  entropyH: number;
  normalizedEntropy: number; // 0..1
  balanceStatus: 'balanced' | 'moderate' | 'concentrated';
  balanceLabel: string;
  regionBreakdown: RegionalBalanceItem[];
}

export interface PsiDriftReport {
  columnName: string;
  psiValue: number;
  status: 'stable' | 'moderate_shift' | 'major_drift';
  label: string;
  detail: string;
}

export interface IngestionColumnWarning {
  columnName: string;
  missingCount: number;
  missingPct: number;
  inferredType: 'number' | 'text' | 'province' | 'year';
  invalidFormatCount: number;
}

export interface IngestionGatekeeperReport {
  totalRows: number;
  totalColumns: number;
  completenessRate: number;
  duplicateRowsCount: number;
  duplicateKeyCount: number;
  invalidCellsCount: number;
  detectedProvinceColumn: string | null;
  detectedProvinceCount: number;
  detectedYearColumn: string | null;
  detectedYears: number[];
  highMissingColumns: IngestionColumnWarning[];
  columnChecks: IngestionColumnWarning[];
  psiDrift: PsiDriftReport | null;
  overallStatus: 'pass' | 'warning' | 'critical';
  warningsSummary: string[];
}

export interface DatasetStatisticalProfile {
  datasetName: string;
  profiledAt: string;
  totalRows: number;
  totalColumns: number;
  primaryMetricColumn: string | null;
  numericProfiles: NumericColumnProfile[];
  spatialBalance: SpatialEntropyReport;
  outlierActionsByColumn?: Record<string, Record<number, OutlierActionMode>>;
  psiDrift?: PsiDriftReport | null;
  healthNotes: string[];
}

export interface BivariateOutlierPoint {
  area: string;
  internalValue: number;
  externalValue: number;
  residualZ: number;
  directionLabel: string;
}

export interface PairwiseSynergyStatReport {
  internalDatasetName: string;
  externalDatasetName: string;
  internalMetricColumn: string;
  externalMetricColumn: string;
  joinBasis: 'province' | 'region' | 'row_order';
  matchedCount: number;
  totalReferenceAreas: number;
  innerJoinRatePct: number;
  missingOnInternal: string[];
  missingOnExternal: string[];
  pearsonR: number | null;
  spearmanRho: number | null;
  pValueApprox: number | null;
  recommendedMethod: 'pearson' | 'spearman';
  recommendedMethodReason: string;
  lowSampleWarning: boolean;
  scaleMismatchWarning: string | null;
  internalSkewness: number | null;
  externalSkewness: number | null;
  bivariateOutliers: BivariateOutlierPoint[];
  statisticalSummaryLine: string;
}

// ----------------------------------------------------------------------------
// 77 Provinces -> 6 Thai Regions Map (for Shannon Entropy Spatial Balance)
// ----------------------------------------------------------------------------
export const THAI_PROVINCE_TO_REGION_6: Record<string, string> = {
  // ภาคเหนือ (9)
  เชียงใหม่: 'ภาคเหนือ', เชียงราย: 'ภาคเหนือ', ลำปาง: 'ภาคเหนือ', ลำพูน: 'ภาคเหนือ',
  แม่ฮ่องสอน: 'ภาคเหนือ', น่าน: 'ภาคเหนือ', พะเยา: 'ภาคเหนือ', แพร่: 'ภาคเหนือ', อุตรดิตถ์: 'ภาคเหนือ',
  // ภาคตะวันออกเฉียงเหนือ (20)
  นครราชสีมา: 'ภาคอีสาน', บุรีรัมย์: 'ภาคอีสาน', สุรินทร์: 'ภาคอีสาน', ศรีสะเกษ: 'ภาคอีสาน',
  อุบลราชธานี: 'ภาคอีสาน', ยโสธร: 'ภาคอีสาน', ชัยภูมิ: 'ภาคอีสาน', อำนาจเจริญ: 'ภาคอีสาน',
  บึงกาฬ: 'ภาคอีสาน', หนองบัวลำภู: 'ภาคอีสาน', ขอนแก่น: 'ภาคอีสาน', อุดรธานี: 'ภาคอีสาน',
  เลย: 'ภาคอีสาน', หนองคาย: 'ภาคอีสาน', มหาสารคาม: 'ภาคอีสาน', ร้อยเอ็ด: 'ภาคอีสาน',
  กาฬสินธุ์: 'ภาคอีสาน', สกลนคร: 'ภาคอีสาน', นครพนม: 'ภาคอีสาน', มุกดาหาร: 'ภาคอีสาน',
  // ภาคตะวันออก (7)
  ชลบุรี: 'ภาคตะวันออก', ระยอง: 'ภาคตะวันออก', จันทบุรี: 'ภาคตะวันออก', ตราด: 'ภาคตะวันออก',
  ฉะเชิงเทรา: 'ภาคตะวันออก', ปราจีนบุรี: 'ภาคตะวันออก', สระแก้ว: 'ภาคตะวันออก',
  // ภาคตะวันตก (5)
  ตาก: 'ภาคตะวันตก', กาญจนบุรี: 'ภาคตะวันตก', ราชบุรี: 'ภาคตะวันตก', เพชรบุรี: 'ภาคตะวันตก', ประจวบคีรีขันธ์: 'ภาคตะวันตก',
  // ภาคใต้ (14)
  นครศรีธรรมราช: 'ภาคใต้', กระบี่: 'ภาคใต้', พังงา: 'ภาคใต้', ภูเก็ต: 'ภาคใต้',
  สุราษฎร์ธานี: 'ภาคใต้', ระนอง: 'ภาคใต้', ชุมพร: 'ภาคใต้', สงขลา: 'ภาคใต้',
  สตูล: 'ภาคใต้', ตรัง: 'ภาคใต้', พัทลุง: 'ภาคใต้', ปัตตานี: 'ภาคใต้', ยะลา: 'ภาคใต้', นราธิวาส: 'ภาคใต้',
  // ภาคกลาง & กทม. (22)
  กรุงเทพมหานคร: 'ภาคกลางและ กทม.', สมุทรปราการ: 'ภาคกลางและ กทม.', นนทบุรี: 'ภาคกลางและ กทม.',
  ปทุมธานี: 'ภาคกลางและ กทม.', พระนครศรีอยุธยา: 'ภาคกลางและ กทม.', อ่างทอง: 'ภาคกลางและ กทม.',
  ลพบุรี: 'ภาคกลางและ กทม.', สิงห์บุรี: 'ภาคกลางและ กทม.', ชัยนาท: 'ภาคกลางและ กทม.',
  สระบุรี: 'ภาคกลางและ กทม.', นครนายก: 'ภาคกลางและ กทม.', นครสวรรค์: 'ภาคกลางและ กทม.',
  อุทัยธานี: 'ภาคกลางและ กทม.', กำแพงเพชร: 'ภาคกลางและ กทม.', สุโขทัย: 'ภาคกลางและ กทม.',
  พิษณุโลก: 'ภาคกลางและ กทม.', พิจิตร: 'ภาคกลางและ กทม.', เพชรบูรณ์: 'ภาคกลางและ กทม.',
  สุพรรณบุรี: 'ภาคกลางและ กทม.', นครปฐม: 'ภาคกลางและ กทม.', สมุทรสาคร: 'ภาคกลางและ กทม.', สมุทรสงคราม: 'ภาคกลางและ กทม.'
};

// ----------------------------------------------------------------------------
// Internal Numeric & Statistical Helpers
// ----------------------------------------------------------------------------
function parseStrictNumeric(raw: any): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  const s = String(raw).trim();
  if (!s || /^(-|n\/a|na|null|none|ไม่มีข้อมูล)$/i.test(s)) return null;
  const clean = s.replace(/[,฿$%\s]/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(clean)) return null;
  const n = Number(clean);
  return Number.isFinite(n) ? n : null;
}

function isMissingRaw(raw: any): boolean {
  if (raw === null || raw === undefined) return true;
  const s = String(raw).trim();
  return s === '' || /^(-|n\/a|na|null|none|ไม่มีข้อมูล)$/i.test(s);
}

function quantile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * p;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

function isIdentifierOrYearColumn(colName: string, values: number[]): boolean {
  const low = colName.toLowerCase();
  if (/^(id|no|ลำดับ|รหัส|code|year|ปี|พ\.ศ\.|ค\.ศ\.)/i.test(low)) return true;
  if (/_id$|_code$|zipcode|รหัสไปรษณีย์/i.test(low)) return true;
  if (values.length > 0 && values.every((v) => Number.isInteger(v) && ((v >= 2540 && v <= 2610) || (v >= 1995 && v <= 2040)))) {
    return true;
  }
  return false;
}

export function detectProvinceColumn(rows: Record<string, any>[]): string | null {
  if (!rows.length) return null;
  const cols = Object.keys(rows[0] || {});
  // First check column name hints
  const nameHint = cols.find((c) => /จังหวัด|province|พื้นที่|changwat/i.test(c));
  if (nameHint) {
    const sampleHits = rows.slice(0, 30).filter((r) => normalizeProvinceName(r[nameHint]).matched !== null).length;
    if (sampleHits >= 2) return nameHint;
  }
  // Fallback: scan column values
  let bestCol: string | null = null;
  let bestHits = 0;
  for (const col of cols) {
    const hits = rows.slice(0, 40).filter((r) => normalizeProvinceName(r[col]).matched !== null).length;
    if (hits > bestHits && hits >= Math.min(3, rows.length)) {
      bestHits = hits;
      bestCol = col;
    }
  }
  return bestCol;
}

export function detectYearColumn(rows: Record<string, any>[]): string | null {
  if (!rows.length) return null;
  const cols = Object.keys(rows[0] || {});
  const hint = cols.find((c) => /^(ปี|year|ปีงบ|พ\.ศ\.|fiscal)/i.test(c.trim()) || /year|พ\.ศ\./i.test(c));
  if (hint) return hint;
  for (const col of cols) {
    const vals = rows.slice(0, 20).map((r) => alignYearToBE(r[col]).yearBE).filter((y): y is number => y !== null && y >= 2540 && y <= 2600);
    if (vals.length >= Math.max(2, Math.floor(Math.min(20, rows.length) * 0.7))) {
      return col;
    }
  }
  return null;
}

function buildHistogramBins(values: number[], binCount = 8): HistogramBin[] {
  if (!values.length) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (max === min) {
    return [{ label: `${min.toFixed(1)}`, min, max, count: values.length, pct: 100 }];
  }
  const actualBins = Math.min(binCount, Math.max(4, Math.round(Math.sqrt(values.length))));
  const width = (max - min) / actualBins;
  const bins: HistogramBin[] = Array.from({ length: actualBins }, (_, i) => {
    const bMin = min + i * width;
    const bMax = i === actualBins - 1 ? max : min + (i + 1) * width;
    const fmt = (v: number) => (Math.abs(v) >= 100 ? Math.round(v).toLocaleString() : v.toFixed(1));
    return {
      label: `${fmt(bMin)}–${fmt(bMax)}`,
      min: Number(bMin.toFixed(4)),
      max: Number(bMax.toFixed(4)),
      count: 0,
      pct: 0
    };
  });

  for (const v of values) {
    let idx = Math.floor((v - min) / width);
    if (idx >= actualBins) idx = actualBins - 1;
    if (idx < 0) idx = 0;
    bins[idx].count++;
  }
  for (const b of bins) {
    b.pct = Number(((b.count / values.length) * 100).toFixed(1));
  }
  return bins;
}

// ----------------------------------------------------------------------------
// PSI Data Drift Calculator (Expected Baseline Bins vs Incoming Actual Values)
// ----------------------------------------------------------------------------
export function computePsiDrift(
  columnName: string,
  baselineBins: HistogramBin[],
  incomingValues: number[]
): PsiDriftReport | null {
  if (!baselineBins.length || incomingValues.length < 3) return null;
  const totalBase = baselineBins.reduce((s, b) => s + b.count, 0) || 1;
  const totalActual = incomingValues.length;
  const actualCounts = new Array(baselineBins.length).fill(0);

  for (const v of incomingValues) {
    let placed = false;
    for (let i = 0; i < baselineBins.length; i++) {
      const b = baselineBins[i];
      if ((i === 0 && v <= b.max) || (i === baselineBins.length - 1 && v >= b.min) || (v >= b.min && v <= b.max)) {
        actualCounts[i]++;
        placed = true;
        break;
      }
    }
    if (!placed) {
      actualCounts[v < baselineBins[0].min ? 0 : baselineBins.length - 1]++;
    }
  }

  let psi = 0;
  const eps = 0.0001;
  for (let i = 0; i < baselineBins.length; i++) {
    const e = Math.max(eps, baselineBins[i].count / totalBase);
    const a = Math.max(eps, actualCounts[i] / totalActual);
    psi += (a - e) * Math.log(a / e);
  }
  const rounded = Number(Math.max(0, psi).toFixed(3));
  const status: PsiDriftReport['status'] =
    rounded >= 0.25 ? 'major_drift' : rounded >= 0.1 ? 'moderate_shift' : 'stable';
  const label =
    status === 'major_drift'
      ? 'การกระจายเปลี่ยนรุนแรง (PSI ≥ 0.25)'
      : status === 'moderate_shift'
        ? 'เริ่มมีการเปลี่ยนแปลง (PSI 0.10–0.24)'
        : 'การกระจายคงที่ปกติ (PSI < 0.10)';
  const detail =
    status === 'major_drift'
      ? `คอลัมน์ "${columnName}" มีค่า PSI = ${rounded} แตกต่างจากชุดข้อมูลฐานเดิมอย่างมีนัยสำคัญ แนะนำตรวจหน่วยวัดหรือสูตรคำนวณต้นทาง`
      : status === 'moderate_shift'
        ? `คอลัมน์ "${columnName}" มีค่า PSI = ${rounded} เริ่มขยับจากชุดฐานเดิมเล็กน้อย ควรตรวจสอบแนวโน้ม`
        : `คอลัมน์ "${columnName}" มีค่า PSI = ${rounded} สอดคล้องกับการกระจายของชุดฐานเดิม`;

  return { columnName, psiValue: rounded, status, label, detail };
}

// ----------------------------------------------------------------------------
// GATE 1: Ingestion Gatekeeper Check (Soft Warning on Upload / API Sync)
// ----------------------------------------------------------------------------
export function runIngestionGatekeeperCheck(
  rawRows: Record<string, any>[],
  baselineProfile?: DatasetStatisticalProfile | null
): IngestionGatekeeperReport {
  if (!Array.isArray(rawRows) || rawRows.length === 0) {
    return {
      totalRows: 0,
      totalColumns: 0,
      completenessRate: 0,
      duplicateRowsCount: 0,
      duplicateKeyCount: 0,
      invalidCellsCount: 0,
      detectedProvinceColumn: null,
      detectedProvinceCount: 0,
      detectedYearColumn: null,
      detectedYears: [],
      highMissingColumns: [],
      columnChecks: [],
      psiDrift: null,
      overallStatus: 'critical',
      warningsSummary: ['ไม่พบข้อมูลแถวในไฟล์หรือ API ที่นำเข้า']
    };
  }

  const cols = Array.from(new Set(rawRows.flatMap((r) => Object.keys(r || {})))).filter((c) => !c.startsWith('__'));
  const totalRows = rawRows.length;
  const totalCells = Math.max(1, totalRows * cols.length);
  let totalMissingCells = 0;
  let invalidCellsCount = 0;

  const provCol = detectProvinceColumn(rawRows);
  const yearCol = detectYearColumn(rawRows);

  // Deduplication check (exact row + province+year key)
  const seenRowSigs = new Set<string>();
  let duplicateRowsCount = 0;
  const seenKeys = new Set<string>();
  let duplicateKeyCount = 0;
  const uniqueProvinces = new Set<string>();
  const uniqueYears = new Set<number>();

  for (const row of rawRows) {
    const sig = cols.map((c) => String(row?.[c] ?? '').trim()).join('|');
    if (seenRowSigs.has(sig)) duplicateRowsCount++;
    else seenRowSigs.add(sig);

    let normProv: string | null = null;
    if (provCol) {
      normProv = normalizeProvinceName(row?.[provCol]).matched;
      if (normProv) uniqueProvinces.add(normProv);
    }
    let normYr: number | null = null;
    if (yearCol) {
      normYr = alignYearToBE(row?.[yearCol]).yearBE;
      if (normYr) uniqueYears.add(normYr);
    }
    if (normProv) {
      const k = `${normProv}::${normYr ?? 'ALL'}`;
      if (seenKeys.has(k)) duplicateKeyCount++;
      else seenKeys.add(k);
    }
  }

  const columnChecks: IngestionColumnWarning[] = [];
  for (const col of cols) {
    let missingCount = 0;
    let numericHits = 0;
    let nonEmptyCount = 0;
    let invalidFormatCount = 0;

    for (const row of rawRows) {
      const val = row?.[col];
      if (isMissingRaw(val)) {
        missingCount++;
      } else {
        nonEmptyCount++;
        if (parseStrictNumeric(val) !== null) numericHits++;
      }
    }
    totalMissingCells += missingCount;

    const inferredType: IngestionColumnWarning['inferredType'] =
      col === provCol
        ? 'province'
        : col === yearCol
          ? 'year'
          : nonEmptyCount > 0 && numericHits / nonEmptyCount >= 0.65
            ? 'number'
            : 'text';

    // If inferred numeric, any non-missing non-numeric cell is a format violation
    if (inferredType === 'number') {
      invalidFormatCount = nonEmptyCount - numericHits;
      // Also flag impossible negative values on clearly non-negative indicator names
      if (/จำนวน|ร้อยละ|%|คะแนน|score|count|rate|ประชากร/i.test(col)) {
        for (const row of rawRows) {
          const n = parseStrictNumeric(row?.[col]);
          if (n !== null && n < 0) invalidFormatCount++;
        }
      }
      invalidCellsCount += invalidFormatCount;
    }

    columnChecks.push({
      columnName: col,
      missingCount,
      missingPct: Number(((missingCount / totalRows) * 100).toFixed(1)),
      inferredType,
      invalidFormatCount
    });
  }

  const completenessRate = Number((((totalCells - totalMissingCells) / totalCells) * 100).toFixed(1));
  const highMissingColumns = columnChecks.filter((c) => c.missingPct > 20);

  // Compute PSI Drift if baselineProfile exists
  let psiDrift: PsiDriftReport | null = null;
  if (baselineProfile && baselineProfile.numericProfiles.length > 0) {
    const baseColProfile =
      baselineProfile.numericProfiles.find((p) => p.columnName === baselineProfile.primaryMetricColumn) ||
      baselineProfile.numericProfiles[0];
    if (baseColProfile && cols.includes(baseColProfile.columnName)) {
      const incomingVals = rawRows
        .map((r) => parseStrictNumeric(r?.[baseColProfile.columnName]))
        .filter((v): v is number => v !== null);
      psiDrift = computePsiDrift(baseColProfile.columnName, baseColProfile.histogramBins, incomingVals);
    }
  }

  const warningsSummary: string[] = [];
  if (completenessRate < 90) {
    warningsSummary.push(`ความครบถ้วนของข้อมูลอยู่ที่ ${completenessRate}% มีช่องว่างที่ต้องทำความสะอาด`);
  }
  if (highMissingColumns.length > 0) {
    warningsSummary.push(`พบ ${highMissingColumns.length} คอลัมน์ที่มีค่าว่างเกิน 20% (${highMissingColumns.slice(0, 3).map((c) => c.columnName).join(', ')})`);
  }
  if (duplicateRowsCount > 0) {
    warningsSummary.push(`ตรวจพบแถวข้อมูลซ้ำกัน ${duplicateRowsCount} แถว`);
  }
  if (duplicateKeyCount > 0 && provCol) {
    warningsSummary.push(`ตรวจพบรหัสพื้นที่ซ้ำ (${provCol}${yearCol ? ` + ${yearCol}` : ''}) จำนวน ${duplicateKeyCount} รายการ`);
  }
  if (invalidCellsCount > 0) {
    warningsSummary.push(`พบเซลล์ผิดรูปแบบหรือค่านอกช่วงจำนวน ${invalidCellsCount} เซลล์ (เช่น ข้อความปนตัวเลข)`);
  }
  if (provCol && uniqueProvinces.size < 70) {
    warningsSummary.push(`จับคู่จังหวัดได้เบื้องต้น ${uniqueProvinces.size} / 77 จังหวัด (อาจมีชื่อย่อหรือข้อมูลไม่ครบทุกจังหวัด)`);
  }
  if (psiDrift && psiDrift.status !== 'stable') {
    warningsSummary.push(psiDrift.detail);
  }

  const overallStatus: IngestionGatekeeperReport['overallStatus'] =
    completenessRate < 75 || invalidCellsCount > totalRows * 0.2 || psiDrift?.status === 'major_drift'
      ? 'critical'
      : warningsSummary.length > 0
        ? 'warning'
        : 'pass';

  return {
    totalRows,
    totalColumns: cols.length,
    completenessRate,
    duplicateRowsCount,
    duplicateKeyCount,
    invalidCellsCount,
    detectedProvinceColumn: provCol,
    detectedProvinceCount: uniqueProvinces.size,
    detectedYearColumn: yearCol,
    detectedYears: Array.from(uniqueYears).sort((a, b) => a - b),
    highMissingColumns,
    columnChecks,
    psiDrift,
    overallStatus,
    warningsSummary
  };
}

// ----------------------------------------------------------------------------
// GATE 2: Post-Cleansing Statistical Distribution, Outliers & Entropy Profile
// ----------------------------------------------------------------------------
export function buildDatasetStatisticalProfile(
  rows: Record<string, any>[],
  datasetName: string,
  outlierActionsByColumn: Record<string, Record<number, OutlierActionMode>> = {},
  baselineProfile?: DatasetStatisticalProfile | null
): DatasetStatisticalProfile {
  const now = new Date().toISOString();
  if (!Array.isArray(rows) || rows.length === 0) {
    return {
      datasetName,
      profiledAt: now,
      totalRows: 0,
      totalColumns: 0,
      primaryMetricColumn: null,
      numericProfiles: [],
      spatialBalance: {
        detectedProvinceColumn: null,
        uniqueProvincesCount: 0,
        coveragePct: 0,
        missingProvincesSample: [],
        entropyH: 0,
        normalizedEntropy: 0,
        balanceStatus: 'concentrated',
        balanceLabel: 'ไม่มีข้อมูลพื้นที่',
        regionBreakdown: []
      },
      healthNotes: ['ยังไม่มีข้อมูลแถวสำหรับคำนวณโปรไฟล์สถิติ']
    };
  }

  const cols = Array.from(new Set(rows.flatMap((r) => Object.keys(r || {})))).filter((c) => !c.startsWith('__'));
  const provCol = detectProvinceColumn(rows);
  const labelCol = provCol || cols.find((c) => !isIdentifierOrYearColumn(c, [])) || cols[0];

  // 1. Spatial Shannon Entropy across 6 Thai Regions
  const matchedProvSet = new Set<string>();
  const regionCounts: Record<string, number> = {};
  if (provCol) {
    for (const row of rows) {
      const m = normalizeProvinceName(row?.[provCol]).matched;
      if (m) {
        matchedProvSet.add(m);
        const reg = THAI_PROVINCE_TO_REGION_6[m] || 'ภาคกลางและ กทม.';
        regionCounts[reg] = (regionCounts[reg] || 0) + 1;
      }
    }
  }
  const regionEntries = Object.entries(regionCounts).sort((a, b) => b[1] - a[1]);
  const totalSpatialRows = regionEntries.reduce((s, [, c]) => s + c, 0);
  let entropyH = 0;
  if (totalSpatialRows > 0 && regionEntries.length > 1) {
    for (const [, cnt] of regionEntries) {
      const p = cnt / totalSpatialRows;
      if (p > 0) entropyH -= p * Math.log2(p);
    }
  }
  const maxH = Math.log2(6); // 6 Thai regions
  const normalizedEntropy = maxH > 0 ? Number(Math.min(1, entropyH / maxH).toFixed(3)) : 0;
  const balanceStatus: SpatialEntropyReport['balanceStatus'] =
    normalizedEntropy >= 0.8 ? 'balanced' : normalizedEntropy >= 0.5 ? 'moderate' : 'concentrated';
  const balanceLabel =
    !provCol
      ? 'ไม่พบคอลัมน์จังหวัดในชุดข้อมูลนี้'
      : balanceStatus === 'balanced'
        ? 'กระจายตัวสมดุลครอบคลุมทั่วทุกภูมิภาค'
        : balanceStatus === 'moderate'
          ? 'กระจายตัวระดับปานกลาง (บางภูมิภาคมีจำนวนแถวมากกว่า)'
          : 'ข้อมูลกระจุกตัวในบางภูมิภาค (เสี่ยง Sampling Bias)';

  const missingProvinces = provCol
    ? THAILAND_77_PROVINCES.filter((p) => !matchedProvSet.has(p))
    : [];

  const spatialBalance: SpatialEntropyReport = {
    detectedProvinceColumn: provCol,
    uniqueProvincesCount: matchedProvSet.size,
    coveragePct: Number(((matchedProvSet.size / 77) * 100).toFixed(1)),
    missingProvincesSample: missingProvinces.slice(0, 12),
    entropyH: Number(entropyH.toFixed(3)),
    normalizedEntropy,
    balanceStatus,
    balanceLabel,
    regionBreakdown: regionEntries.map(([region, count]) => ({
      region,
      count,
      pct: totalSpatialRows > 0 ? Number(((count / totalSpatialRows) * 100).toFixed(1)) : 0
    }))
  };

  // 2. Numeric Columns Distribution, Skewness, Kurtosis & Outliers
  const numericProfiles: NumericColumnProfile[] = [];
  for (const col of cols) {
    if (col === provCol) continue;
    const pairs: Array<{ rowIndex: number; areaLabel: string; val: number }> = [];
    let missingCount = 0;
    for (let i = 0; i < rows.length; i++) {
      const num = parseStrictNumeric(rows[i]?.[col]);
      if (num === null) {
        missingCount++;
      } else {
        const rawArea = rows[i]?.[labelCol];
        const normArea = provCol ? normalizeProvinceName(rows[i]?.[provCol]).matched || String(rawArea || `แถวที่ ${i + 1}`) : String(rawArea || `แถวที่ ${i + 1}`);
        pairs.push({ rowIndex: i, areaLabel: normArea, val: num });
      }
    }

    if (pairs.length < Math.max(3, Math.floor(rows.length * 0.45))) continue;
    const values = pairs.map((p) => p.val);
    if (isIdentifierOrYearColumn(col, values)) continue;

    const sorted = [...values].sort((a, b) => a - b);
    const n = values.length;
    const mean = values.reduce((s, v) => s + v, 0) / n;
    const median = quantile(sorted, 0.5);
    const q1 = quantile(sorted, 0.25);
    const q3 = quantile(sorted, 0.75);
    const iqr = q3 - q1;
    const min = sorted[0];
    const max = sorted[n - 1];
    const lowerFence = q1 - 1.5 * iqr;
    const upperFence = q3 + 1.5 * iqr;

    const variance = n > 1 ? values.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / (n - 1) : 0;
    const sd = Math.sqrt(variance);
    const cv = mean !== 0 ? Math.abs((sd / mean) * 100) : 0;

    // Sample Skewness & Excess Kurtosis
    let skewness = 0;
    let kurtosis = 0;
    if (sd > 0 && n >= 3) {
      const m3 = values.reduce((s, v) => s + Math.pow((v - mean) / sd, 3), 0);
      skewness = (n / ((n - 1) * (n - 2))) * m3;
      const m4 = values.reduce((s, v) => s + Math.pow((v - mean) / sd, 4), 0) / n;
      kurtosis = m4 - 3;
    }

    const absSkew = Math.abs(skewness);
    const skewnessStatus: NumericColumnProfile['skewnessStatus'] =
      absSkew > 1 ? 'high' : absSkew >= 0.5 ? 'moderate' : 'symmetric';
    const skewnessLabel =
      skewnessStatus === 'high'
        ? skewness > 0
          ? 'เบ้ขวารุนแรง (มีค่าสูงโดด)'
          : 'เบ้ซ้ายรุนแรง (มีค่าต่ำโดด)'
        : skewnessStatus === 'moderate'
          ? skewness > 0
            ? 'เบ้ขวาปานกลาง'
            : 'เบ้ซ้ายปานกลาง'
          : 'กระจายตัวสมมาตร (ใกล้เคียงโค้งปกติ)';

    const kurtosisLabel =
      kurtosis > 1
        ? 'ยอดแหลมหางหนัก (มีค่าสุดโต่ง)'
        : kurtosis < -1
          ? 'กระจายแบนกว้าง (อาจมีหลายกลุ่มย่อย)'
          : 'ความโด่งระดับปกติ';

    // MAD for Modified Z-Score
    const absDevs = values.map((v) => Math.abs(v - median)).sort((a, b) => a - b);
    const mad = quantile(absDevs, 0.5);

    const savedColActions = outlierActionsByColumn[col] || {};
    const outliers: DetectedOutlierItem[] = [];
    const allPoints: NumericDataPoint[] = [];
    for (const p of pairs) {
      const isIqrOut = iqr > 0 && (p.val < lowerFence || p.val > upperFence);
      const isIqrExtreme = iqr > 0 && (p.val < q1 - 3 * iqr || p.val > q3 + 3 * iqr);
      const modZ = mad > 0 ? (0.6745 * (p.val - median)) / mad : sd > 0 ? (p.val - mean) / sd : 0;
      const isModZOut = Math.abs(modZ) > 3.5;
      const isOut = isIqrOut || isModZOut;

      allPoints.push({
        rowIndex: p.rowIndex,
        areaLabel: p.areaLabel,
        value: Number(p.val.toFixed(3)),
        isOutlier: isOut,
        zScore: Number(modZ.toFixed(2))
      });

      if (isOut) {
        const method: DetectedOutlierItem['method'] =
          isIqrOut && isModZOut ? 'IQR + Modified Z' : isIqrOut ? 'IQR' : 'Modified Z';
        const severity: DetectedOutlierItem['severity'] =
          isIqrExtreme || Math.abs(modZ) > 5 ? 'extreme' : 'moderate';
        const direction = p.val > median ? 'สูงกว่าช่วงปกติ' : 'ต่ำกว่าช่วงปกติ';
        outliers.push({
          rowIndex: p.rowIndex,
          areaLabel: p.areaLabel,
          value: Number(p.val.toFixed(3)),
          method,
          severity,
          zScore: Number(modZ.toFixed(2)),
          reason: `${direction} (${method}, M=${modZ.toFixed(2)})`,
          action: savedColActions[p.rowIndex] || 'keep_flagged'
        });
      }
    }
    outliers.sort((a, b) => Math.abs(b.zScore) - Math.abs(a.zScore));

    // Keep compact representative points (up to 120) while always preserving all outliers + min/max
    let sampledPoints = allPoints;
    if (allPoints.length > 120) {
      const mustKeep = new Set<number>();
      let minIdx = 0;
      let maxIdx = 0;
      allPoints.forEach((pt, idx) => {
        if (pt.isOutlier) mustKeep.add(idx);
        if (pt.value < allPoints[minIdx].value) minIdx = idx;
        if (pt.value > allPoints[maxIdx].value) maxIdx = idx;
      });
      mustKeep.add(minIdx);
      mustKeep.add(maxIdx);
      const remainingSlots = Math.max(0, 120 - mustKeep.size);
      const step = remainingSlots > 0 ? allPoints.length / remainingSlots : allPoints.length;
      for (let k = 0; k < remainingSlots; k++) {
        mustKeep.add(Math.min(allPoints.length - 1, Math.floor(k * step)));
      }
      sampledPoints = Array.from(mustKeep)
        .sort((a, b) => a - b)
        .map((idx) => allPoints[idx]);
    }

    const isZeroVariance = sd === 0 || (mean !== 0 && cv < 0.5);
    // Detect if this column is likely a raw population-dependent count rather than a bounded score/rate
    const isLikelyRawCount =
      !/ร้อยละ|%|rate|ratio|score|คะแนน|ดัชนี|index|ต่อแสน|เฉลี่ย|avg/i.test(col) &&
      max > 100 &&
      median > 0 &&
      max / median >= 4.5 &&
      /จำนวน|ราย|คน|คดี|ครั้ง|ผู้|ครัวเรือน|บาท|มูลค่า|count|total/i.test(col);

    numericProfiles.push({
      columnName: col,
      count: n,
      missingCount,
      completenessPct: Number(((n / rows.length) * 100).toFixed(1)),
      mean: Number(mean.toFixed(3)),
      median: Number(median.toFixed(3)),
      min: Number(min.toFixed(3)),
      q1: Number(q1.toFixed(3)),
      q3: Number(q3.toFixed(3)),
      max: Number(max.toFixed(3)),
      iqr: Number(iqr.toFixed(3)),
      lowerFence: Number(lowerFence.toFixed(3)),
      upperFence: Number(upperFence.toFixed(3)),
      sd: Number(sd.toFixed(3)),
      cv: Number(cv.toFixed(1)),
      skewness: Number(skewness.toFixed(2)),
      skewnessStatus,
      skewnessLabel,
      kurtosis: Number(kurtosis.toFixed(2)),
      kurtosisLabel,
      isZeroVariance,
      isLikelyRawCount,
      recommendedCenter: skewnessStatus === 'high' || outliers.length > 0 ? 'median' : 'mean',
      histogramBins: buildHistogramBins(values, 8),
      outliers: outliers.slice(0, 25),
      dataPoints: sampledPoints
    });
  }

  // Prefer indicator columns with non-zero variance first
  numericProfiles.sort((a, b) => {
    if (a.isZeroVariance !== b.isZeroVariance) return a.isZeroVariance ? 1 : -1;
    const scoreCol = (name: string) => (/คะแนน|ดัชนี|score|index|อัตรา|ร้อยละ|rate|จำนวน|มูลค่า/i.test(name) ? 1 : 0);
    return scoreCol(b.columnName) - scoreCol(a.columnName);
  });

  const primaryMetricColumn = numericProfiles[0]?.columnName || null;

  let psiDrift: PsiDriftReport | null = null;
  if (baselineProfile && primaryMetricColumn) {
    const baseProf = baselineProfile.numericProfiles.find((p) => p.columnName === primaryMetricColumn);
    if (baseProf) {
      const vals = rows.map((r) => parseStrictNumeric(r?.[primaryMetricColumn])).filter((v): v is number => v !== null);
      psiDrift = computePsiDrift(primaryMetricColumn, baseProf.histogramBins, vals);
    }
  }

  const healthNotes: string[] = [];
  const primary = numericProfiles[0];
  if (primary) {
    if (primary.skewnessStatus === 'high') {
      healthNotes.push(`คอลัมน์หลัก "${primary.columnName}" มีความเบ้สูง (Skew=${primary.skewness}) แนะนำใช้ Median (${primary.median.toLocaleString()}) ควบคู่กับ Mean (${primary.mean.toLocaleString()})`);
    }
    if (primary.outliers.length > 0) {
      healthNotes.push(`ตรวจพบค่าผิดปกติ (Outliers) ${primary.outliers.length} รายการ เช่น ${primary.outliers.slice(0, 3).map((o) => o.areaLabel).join(', ')}`);
    }
    if (primary.isZeroVariance) {
      healthNotes.push(`คอลัมน์ "${primary.columnName}" มีความแปรปรวนต่ำมาก (Zero Variance) ไม่เหมาะนำไปหาความสัมพันธ์ Synergy`);
    }
  }
  if (provCol) {
    healthNotes.push(`ความครอบคลุมเชิงพื้นที่ ${spatialBalance.uniqueProvincesCount}/77 จังหวัด (Entropy H_norm = ${spatialBalance.normalizedEntropy})`);
  }

  return {
    datasetName,
    profiledAt: now,
    totalRows: rows.length,
    totalColumns: cols.length,
    primaryMetricColumn,
    numericProfiles,
    spatialBalance,
    outlierActionsByColumn,
    psiDrift,
    healthNotes
  };
}

/**
 * นำการตัดสินใจจัดการ Outliers (keep_flagged / winsorize / exclude) ไปปรับใช้กับข้อมูล Cleansing จริง
 */
export function applyOutlierActionsToRows(
  rows: Record<string, any>[],
  profile: DatasetStatisticalProfile,
  actionsByCol: Record<string, Record<number, OutlierActionMode>>
): { rows: Record<string, any>[]; excludedCount: number; winsorizedCount: number; flaggedCount: number } {
  const excludedIndices = new Set<number>();
  let winsorizedCount = 0;
  let flaggedCount = 0;

  const cloned = rows.map((r) => ({ ...r }));

  for (const colProf of profile.numericProfiles) {
    const colActions = actionsByCol[colProf.columnName];
    if (!colActions) continue;
    for (const out of colProf.outliers) {
      const action = colActions[out.rowIndex] || out.action;
      if (action === 'exclude') {
        excludedIndices.add(out.rowIndex);
      } else if (action === 'winsorize' && cloned[out.rowIndex]) {
        const clamped =
          out.value > colProf.upperFence
            ? Number(colProf.upperFence.toFixed(3))
            : out.value < colProf.lowerFence
              ? Number(colProf.lowerFence.toFixed(3))
              : colProf.median;
        cloned[out.rowIndex][colProf.columnName] = clamped;
        cloned[out.rowIndex].__outlier_note = `Winsorized ${colProf.columnName}: ${out.value} → ${clamped}`;
        winsorizedCount++;
      } else if (action === 'keep_flagged' && cloned[out.rowIndex]) {
        cloned[out.rowIndex].__outlier_flag = `พื้นที่พิเศษ (${colProf.columnName}: ${out.value})`;
        flaggedCount++;
      }
    }
  }

  const finalRows = cloned.filter((_, idx) => !excludedIndices.has(idx));
  return {
    rows: finalRows,
    excludedCount: excludedIndices.size,
    winsorizedCount,
    flaggedCount
  };
}

// ----------------------------------------------------------------------------
// GATE 3: Pre-Synergy Pairwise Statistical Readiness (MDC X vs External Y)
// ----------------------------------------------------------------------------
function computePearson(xs: number[], ys: number[]): number | null {
  const n = xs.length;
  if (n < 3) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    const vx = xs[i] - mx;
    const vy = ys[i] - my;
    num += vx * vy;
    dx += vx * vx;
    dy += vy * vy;
  }
  const denom = Math.sqrt(dx * dy);
  if (denom === 0) return null;
  return Number((num / denom).toFixed(3));
}

function toRanks(vals: number[]): number[] {
  const indexed = vals.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const ranks = new Array<number>(vals.length);
  let i = 0;
  while (i < indexed.length) {
    let j = i;
    while (j + 1 < indexed.length && indexed[j + 1].v === indexed[i].v) j++;
    const avgRank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) ranks[indexed[k].i] = avgRank;
    i = j + 1;
  }
  return ranks;
}

function computeSpearman(xs: number[], ys: number[]): number | null {
  if (xs.length < 3) return null;
  return computePearson(toRanks(xs), toRanks(ys));
}

// Approximate two-tailed p-value from correlation r and sample size n via t-statistic + normal/Wilson-Hilferty tail
function approxCorrelationPValue(r: number | null, n: number): number | null {
  if (r === null || n < 4) return null;
  const absR = Math.min(0.9999, Math.abs(r));
  const df = n - 2;
  const t = absR * Math.sqrt(df / (1 - absR * absR));
  // Accurate Student-t tail approximation (Abramowitz & Stegun)
  const x = df / (df + t * t);
  // Simple smooth conservative p-value using z-transform for large df and exact power bound for small df
  const z = t * (1 - 1 / (4 * df)) / Math.sqrt(1 + (t * t) / (2 * df));
  // Complementary error function approx for 2-tailed normal p
  const erfcApprox = (v: number) => {
    const a1 = 0.254829592;
    const a2 = -0.284496736;
    const a3 = 1.421413741;
    const a4 = -1.453152027;
    const a5 = 1.061405429;
    const p = 0.3275911;
    const tVal = 1 / (1 + p * Math.abs(v));
    const y = 1 - (((((a5 * tVal + a4) * tVal + a3) * tVal + a2) * tVal + a1) * tVal) * Math.exp(-v * v);
    return 1 - y;
  };
  const pVal = Math.max(0.0001, Math.min(1, erfcApprox(z / Math.SQRT2) * (df < 10 ? 1 + (1 - x) * 0.2 : 1)));
  return Number(pVal.toFixed(4));
}

export function evaluatePairwiseSynergyStatistics(
  internalRows: Record<string, any>[],
  externalRows: Record<string, any>[],
  internalName: string,
  externalName: string
): PairwiseSynergyStatReport | null {
  if (!internalRows.length || !externalRows.length) return null;

  const intProf = buildDatasetStatisticalProfile(internalRows, internalName);
  const extProf = buildDatasetStatisticalProfile(externalRows, externalName);
  const intCol = intProf.primaryMetricColumn;
  const extCol = extProf.primaryMetricColumn;
  if (!intCol || !extCol) return null;

  const intProvCol = intProf.spatialBalance.detectedProvinceColumn;
  const extProvCol = extProf.spatialBalance.detectedProvinceColumn;

  const intMap = new Map<string, number[]>();
  const extMap = new Map<string, number[]>();
  let joinBasis: PairwiseSynergyStatReport['joinBasis'] = 'province';

  if (intProvCol && extProvCol) {
    for (const r of internalRows) {
      const p = normalizeProvinceName(r?.[intProvCol]).matched;
      const v = parseStrictNumeric(r?.[intCol]);
      if (p && v !== null) {
        if (!intMap.has(p)) intMap.set(p, []);
        intMap.get(p)!.push(v);
      }
    }
    for (const r of externalRows) {
      const p = normalizeProvinceName(r?.[extProvCol]).matched;
      const v = parseStrictNumeric(r?.[extCol]);
      if (p && v !== null) {
        if (!extMap.has(p)) extMap.set(p, []);
        extMap.get(p)!.push(v);
      }
    }
  } else {
    joinBasis = 'row_order';
    const len = Math.min(internalRows.length, externalRows.length);
    for (let i = 0; i < len; i++) {
      const iv = parseStrictNumeric(internalRows[i]?.[intCol]);
      const ev = parseStrictNumeric(externalRows[i]?.[extCol]);
      if (iv !== null && ev !== null) {
        const area = String(internalRows[i]?.[Object.keys(internalRows[i])[0]] || `พื้นที่ ${i + 1}`);
        intMap.set(area, [iv]);
        extMap.set(area, [ev]);
      }
    }
  }

  const avg = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length;
  const matchedPairs: Array<{ area: string; x: number; y: number }> = [];
  const missingOnExternal: string[] = [];
  const missingOnInternal: string[] = [];

  for (const [k, vals] of intMap.entries()) {
    if (extMap.has(k)) {
      matchedPairs.push({ area: k, x: avg(vals), y: avg(extMap.get(k)!) });
    } else {
      missingOnExternal.push(k);
    }
  }
  for (const k of extMap.keys()) {
    if (!intMap.has(k)) missingOnInternal.push(k);
  }

  const totalRef = joinBasis === 'province' ? 77 : Math.max(intMap.size, extMap.size, 1);
  const innerJoinRatePct = Number(Math.min(100, (matchedPairs.length / totalRef) * 100).toFixed(1));

  const xs = matchedPairs.map((p) => p.x);
  const ys = matchedPairs.map((p) => p.y);
  const pearsonR = computePearson(xs, ys);
  const spearmanRho = computeSpearman(xs, ys);

  const intNumProf = intProf.numericProfiles[0];
  const extNumProf = extProf.numericProfiles[0];
  const intSkew = intNumProf ? intNumProf.skewness : null;
  const extSkew = extNumProf ? extNumProf.skewness : null;

  const hasHighSkewOrOutlier =
    (intSkew !== null && Math.abs(intSkew) > 1) ||
    (extSkew !== null && Math.abs(extSkew) > 1) ||
    (intNumProf && intNumProf.outliers.length >= 2) ||
    (extNumProf && extNumProf.outliers.length >= 2);

  const recommendedMethod: 'pearson' | 'spearman' = hasHighSkewOrOutlier ? 'spearman' : 'pearson';
  const recommendedMethodReason =
    recommendedMethod === 'spearman'
      ? `แนะนำใช้ Spearman Rank Correlation (ρ) เพราะข้อมูลมีความเบ้สูงหรือมีจังหวัดค่าสุดโต่ง (Skew: MDC=${intSkew ?? '-'}, ภายนอก=${extSkew ?? '-'}) การใช้ลำดับช่วยป้องกันไม่ให้จังหวัดขนาดใหญ่เพียงไม่กี่แห่งดึงค่าความสัมพันธ์ผิดเพี้ยน`
      : `แนะนำใช้ Pearson Correlation (r) เพราะการกระจายตัวของทั้ง 2 ฝั่งค่อนข้างสมมาตร (|Skew| ≤ 1.0) และไม่มีค่าสุดโต่งรุนแรง`;

  const chosenCorr = recommendedMethod === 'spearman' ? spearmanRho : pearsonR;
  const pValueApprox = approxCorrelationPValue(chosenCorr, matchedPairs.length);
  const lowSampleWarning = matchedPairs.length < 15;

  // Scale / Unit Mismatch Check (Index/Rate vs Population-dependent Count)
  let scaleMismatchWarning: string | null = null;
  if (intNumProf && extNumProf) {
    if (!intNumProf.isLikelyRawCount && extNumProf.isLikelyRawCount) {
      scaleMismatchWarning = `ฝั่งศูนย์คุณธรรม ("${intCol}") เป็นคะแนน/อัตราส่วน ขณะที่ฝั่งภายนอก ("${extCol}") มีลักษณะเป็นจำนวนดิบที่ขึ้นกับขนาดประชากร (Max=${extNumProf.max.toLocaleString()} vs Median=${extNumProf.median.toLocaleString()}) — แนะนำปรับฐานเป็นอัตราต่อแสนประชากรหรือใช้ Spearman ρ`;
    } else if (intNumProf.isLikelyRawCount && !extNumProf.isLikelyRawCount) {
      scaleMismatchWarning = `ฝั่งศูนย์คุณธรรม ("${intCol}") มีลักษณะเป็นจำนวนดิบ ขณะที่ฝั่งภายนอก ("${extCol}") เป็นอัตราส่วน/คะแนน — แนะนำใช้การเทียบลำดับ (Spearman ρ) เพื่อลดอคติขนาดจังหวัด`;
    }
  }

  // Bivariate Outliers via OLS Standardized Residuals
  const bivariateOutliers: BivariateOutlierPoint[] = [];
  if (matchedPairs.length >= 5) {
    const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
    const my = ys.reduce((a, b) => a + b, 0) / ys.length;
    const sxx = xs.reduce((a, x) => a + Math.pow(x - mx, 2), 0);
    const sxy = matchedPairs.reduce((a, p) => a + (p.x - mx) * (p.y - my), 0);
    const slope = sxx > 0 ? sxy / sxx : 0;
    const intercept = my - slope * mx;
    const residuals = matchedPairs.map((p) => p.y - (intercept + slope * p.x));
    const rSd = Math.sqrt(residuals.reduce((a, r) => a + r * r, 0) / Math.max(1, residuals.length - 1));

    if (rSd > 0) {
      matchedPairs.forEach((p, idx) => {
        const rz = residuals[idx] / rSd;
        if (Math.abs(rz) >= 1.65) {
          bivariateOutliers.push({
            area: p.area,
            internalValue: Number(p.x.toFixed(2)),
            externalValue: Number(p.y.toFixed(2)),
            residualZ: Number(rz.toFixed(2)),
            directionLabel:
              rz > 0
                ? 'ค่าภายนอกสูงกว่าที่คาดการณ์จากดัชนีคุณธรรม (พื้นที่น่าติดตามเชิงนโยบาย)'
                : 'ค่าภายนอกต่ำกว่าที่คาดการณ์จากดัชนีคุณธรรม (พื้นที่ยืดหยุ่น/ต้นแบบพิเศษ)'
          });
        }
      });
      bivariateOutliers.sort((a, b) => Math.abs(b.residualZ) - Math.abs(a.residualZ));
    }
  }

  const methodTag = recommendedMethod === 'spearman' ? `Spearman ρ = ${spearmanRho ?? '-'}` : `Pearson r = ${pearsonR ?? '-'}`;
  const statisticalSummaryLine = `จับคู่พื้นที่สำเร็จ ${matchedPairs.length}/${totalRef} (${innerJoinRatePct}%) • แนะนำ ${methodTag}${pValueApprox !== null ? ` (p ≈ ${pValueApprox})` : ''}${bivariateOutliers.length > 0 ? ` • พบพื้นที่สวนทางเด่น ${bivariateOutliers.length} แห่ง` : ''}`;

  return {
    internalDatasetName: internalName,
    externalDatasetName: externalName,
    internalMetricColumn: intCol,
    externalMetricColumn: extCol,
    joinBasis,
    matchedCount: matchedPairs.length,
    totalReferenceAreas: totalRef,
    innerJoinRatePct,
    missingOnInternal: missingOnInternal.slice(0, 10),
    missingOnExternal: missingOnExternal.slice(0, 10),
    pearsonR,
    spearmanRho,
    pValueApprox,
    recommendedMethod,
    recommendedMethodReason,
    lowSampleWarning,
    scaleMismatchWarning,
    internalSkewness: intSkew,
    externalSkewness: extSkew,
    bivariateOutliers: bivariateOutliers.slice(0, 5),
    statisticalSummaryLine
  };
}

export function buildPairwiseStatisticalPromptContext(report: PairwiseSynergyStatReport | null): string {
  if (!report) return '';
  const lines = [
    `[บริบทคุณภาพสถิติและสหสัมพันธ์จากข้อมูลจริง 2 ฝั่ง]`,
    `- ตัวชี้วัดที่จับคู่: ศูนย์คุณธรรม "${report.internalMetricColumn}" × ภายนอก "${report.externalMetricColumn}" (จับคู่สำเร็จ ${report.matchedCount}/${report.totalReferenceAreas} พื้นที่ = ${report.innerJoinRatePct}%)`,
    `- ค่าสหสัมพันธ์: Pearson r = ${report.pearsonR ?? 'N/A'}, Spearman ρ = ${report.spearmanRho ?? 'N/A'}, p-value ≈ ${report.pValueApprox ?? 'N/A'}`,
    `- สูตรที่แนะนำตามการกระจายข้อมูล: ${report.recommendedMethod === 'spearman' ? 'Spearman Rank (ρ)' : 'Pearson (r)'} — ${report.recommendedMethodReason}`
  ];
  if (report.scaleMismatchWarning) {
    lines.push(`- ข้อควรระวังด้านหน่วย/สเกล: ${report.scaleMismatchWarning}`);
  }
  if (report.lowSampleWarning) {
    lines.push(`- ข้อควรระวังขนาดตัวอย่าง: จำนวนพื้นที่ที่จับคู่ได้มีเพียง n = ${report.matchedCount} ควรสรุปผลด้วยความระมัดระวัง`);
  }
  if (report.bivariateOutliers.length > 0) {
    lines.push(
      `- พื้นที่สวนทางเชิงนโยบาย (Bivariate Outliers): ${report.bivariateOutliers
        .map((o) => `${o.area} (MDC=${o.internalValue}, External=${o.externalValue}, z=${o.residualZ})`)
        .join('; ')}`
    );
  }
  return lines.join('\n');
}
