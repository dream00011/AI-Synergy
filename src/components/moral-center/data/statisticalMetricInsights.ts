// ============================================================================
// Dynamic Per-Metric Statistical Insights, Data Usability Verdicts,
// Formula-to-Chart Reading Guides & Theoretical Reference Curve Builders
// ============================================================================

import type {
  NumericColumnProfile,
  NumericDataPoint,
  SpatialEntropyReport
} from './dataQualityProfiler';

export type StatisticalMetricKey =
  | 'mean'
  | 'median'
  | 'sd'
  | 'cv'
  | 'skewness'
  | 'kurtosis'
  | 'minmax'
  | 'outliers'
  | 'entropy';

export type UsabilityStatus = 'ready' | 'caution' | 'needs_action';

export interface OverallUsabilityVerdict {
  status: UsabilityStatus;
  score: number; // 0..100
  badgeLabel: string;
  headline: string;
  verdictSummary: string;
  strengths: string[];
  weaknesses: string[];
  usageGuidance: string[];
}

export interface MetricDetailInsight {
  key: StatisticalMetricKey;
  shortTitle: string;
  fullTitle: string;
  scoreValueText: string;
  status: UsabilityStatus;
  statusLabel: string;
  canUseSummary: string;
  strengths: string[];
  weaknesses: string[];
  formula: string;
  formulaPlainThai: string;
  howToReadChart: string[];
  howToApply: string[];
}

export interface NormalComparisonBin {
  label: string;
  mid: number;
  actualCount: number;
  actualPct: number;
  normalExpectedCount: number;
  normalExpectedPct: number;
  isOutsideFence: boolean;
}

export interface SdCoverageSummary {
  within1SdCount: number;
  within1SdPct: number;
  within2SdCount: number;
  within2SdPct: number;
  lower1Sd: number;
  upper1Sd: number;
  lower2Sd: number;
  upper2Sd: number;
}

export interface QuartileBucketItem {
  bucket: string;
  rangeLabel: string;
  count: number;
  pct: number;
  color: string;
}

export function getStatusVisual(status: UsabilityStatus): {
  bg: string;
  border: string;
  text: string;
  dot: string;
  label: string;
} {
  if (status === 'ready') {
    return {
      bg: '#ecfdf5',
      border: '#6ee7b7',
      text: '#047857',
      dot: '#10b981',
      label: 'ใช้ได้ทันที'
    };
  }
  if (status === 'caution') {
    return {
      bg: '#fffbeb',
      border: '#fcd34d',
      text: '#b45309',
      dot: '#f59e0b',
      label: 'ใช้ได้แต่มีข้อควรระวัง'
    };
  }
  return {
    bg: '#fef2f2',
    border: '#fca5a5',
    text: '#b91c1c',
    dot: '#ef4444',
    label: 'ควรปรับปรุงก่อนใช้'
  };
}

/**
 * Fallback points synthesized from histogram bins if an older saved DB profile lacks `dataPoints`
 */
export function resolveMetricDataPoints(col: NumericColumnProfile): NumericDataPoint[] {
  if (col.dataPoints && col.dataPoints.length > 0) {
    return col.dataPoints;
  }
  const synthetic: NumericDataPoint[] = [];
  let idx = 0;
  for (const bin of col.histogramBins) {
    const mid = Number(((bin.min + bin.max) / 2).toFixed(3));
    const isOut = bin.max < col.lowerFence || bin.min > col.upperFence;
    const z = col.sd > 0 ? Number(((mid - col.mean) / col.sd).toFixed(2)) : 0;
    for (let c = 0; c < Math.min(bin.count, 12); c++) {
      synthetic.push({
        rowIndex: idx,
        areaLabel: `กลุ่ม ${bin.label} (#${c + 1})`,
        value: mid,
        isOutlier: isOut,
        zScore: z
      });
      idx++;
    }
  }
  return synthetic;
}

/**
 * Build Histogram + Gaussian Normal Reference Curve overlay (for Skewness & Kurtosis visuals)
 */
export function buildNormalComparisonSeries(col: NumericColumnProfile): NormalComparisonBin[] {
  const bins = col.histogramBins || [];
  if (bins.length === 0) return [];
  const sd = col.sd > 0 ? col.sd : Math.max((col.max - col.min) / 4, 1);
  const n = Math.max(col.count, 1);

  const rawNormCounts = bins.map((b) => {
    const mid = (b.min + b.max) / 2;
    const width = Math.max(b.max - b.min, 1e-6);
    const z = (mid - col.mean) / sd;
    const pdf = Math.exp(-0.5 * z * z) / (sd * Math.sqrt(2 * Math.PI));
    return pdf * width * n;
  });
  const totalNorm = rawNormCounts.reduce((s, v) => s + v, 0) || 1;

  return bins.map((b, idx) => {
    const mid = Number(((b.min + b.max) / 2).toFixed(2));
    // Normalize expected counts to match total sample n for apples-to-apples visual comparison
    const expectedCount = Number(((rawNormCounts[idx] / totalNorm) * n).toFixed(2));
    const expectedPct = Number(((expectedCount / n) * 100).toFixed(1));
    const isOutsideFence = b.max < col.lowerFence || b.min > col.upperFence;
    return {
      label: b.label,
      mid,
      actualCount: b.count,
      actualPct: b.pct,
      normalExpectedCount: expectedCount,
      normalExpectedPct: expectedPct,
      isOutsideFence
    };
  });
}

/**
 * Compute real percentage of observations falling within Mean ± 1 SD and Mean ± 2 SD
 */
export function buildSdCoverageSummary(col: NumericColumnProfile): SdCoverageSummary {
  const pts = resolveMetricDataPoints(col);
  const lower1Sd = Number((col.mean - col.sd).toFixed(2));
  const upper1Sd = Number((col.mean + col.sd).toFixed(2));
  const lower2Sd = Number((col.mean - 2 * col.sd).toFixed(2));
  const upper2Sd = Number((col.mean + 2 * col.sd).toFixed(2));
  const total = Math.max(pts.length, 1);

  const within1SdCount = pts.filter((p) => p.value >= lower1Sd && p.value <= upper1Sd).length;
  const within2SdCount = pts.filter((p) => p.value >= lower2Sd && p.value <= upper2Sd).length;

  return {
    within1SdCount,
    within1SdPct: Number(((within1SdCount / total) * 100).toFixed(1)),
    within2SdCount,
    within2SdPct: Number(((within2SdCount / total) * 100).toFixed(1)),
    lower1Sd,
    upper1Sd,
    lower2Sd,
    upper2Sd
  };
}

/**
 * Compute 4 Quartile Buckets (<Q1, Q1-Median, Median-Q3, >Q3)
 */
export function buildQuartileBreakdown(col: NumericColumnProfile): QuartileBucketItem[] {
  const pts = resolveMetricDataPoints(col);
  const total = Math.max(pts.length, 1);
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  for (const p of pts) {
    if (p.value <= col.q1) b1++;
    else if (p.value <= col.median) b2++;
    else if (p.value <= col.q3) b3++;
    else b4++;
  }
  return [
    {
      bucket: 'กลุ่มล่าง 25% (Min–Q1)',
      rangeLabel: `${col.min} – ${col.q1}`,
      count: b1,
      pct: Number(((b1 / total) * 100).toFixed(1)),
      color: '#f59e0b'
    },
    {
      bucket: 'กลางล่าง (Q1–Median)',
      rangeLabel: `${col.q1} – ${col.median}`,
      count: b2,
      pct: Number(((b2 / total) * 100).toFixed(1)),
      color: '#10b981'
    },
    {
      bucket: 'กลางบน (Median–Q3)',
      rangeLabel: `${col.median} – ${col.q3}`,
      count: b3,
      pct: Number(((b3 / total) * 100).toFixed(1)),
      color: '#0284c7'
    },
    {
      bucket: 'กลุ่มบน 25% (Q3–Max)',
      rangeLabel: `${col.q3} – ${col.max}`,
      count: b4,
      pct: Number(((b4 / total) * 100).toFixed(1)),
      color: '#6366f1'
    }
  ];
}

/**
 * Overall Column Usability Verdict ("ข้อมูลคอลัมน์นี้นำไปใช้ได้ไหม?")
 */
export function evaluateOverallColumnUsability(
  col: NumericColumnProfile,
  spatialBalance?: SpatialEntropyReport
): OverallUsabilityVerdict {
  let score = 100;
  const strengths: string[] = [];
  const weaknesses: string[] = [];
  const usageGuidance: string[] = [];

  // 1. Zero Variance
  if (col.isZeroVariance) {
    score -= 65;
    weaknesses.push('ค่าแทบไม่แปรผันเลย (Zero-Variance) ทุกแถวมีค่าเท่ากันหรือใกล้เคียงกันมาก');
    usageGuidance.push('ห้ามนำไปคำนวณสหสัมพันธ์ Synergy เพราะไม่สามารถอธิบายความแตกต่างระหว่างพื้นที่ได้');
  }

  // 2. Completeness
  if (col.completenessPct >= 95) {
    strengths.push(`ข้อมูลครบถ้วนสูง ${col.completenessPct}% (${col.count.toLocaleString()} แถวใช้งานได้จริง)`);
  } else if (col.completenessPct >= 80) {
    score -= 10;
    weaknesses.push(`ข้อมูลขาดหายบางส่วน (ครบถ้วน ${col.completenessPct}%, ว่าง ${col.missingCount} แถว)`);
    usageGuidance.push('ควรตรวจสอบแถวที่ค่าว่างก่อนนำไปรวมยอดหรือเปรียบเทียบข้ามจังหวัด');
  } else {
    score -= 30;
    weaknesses.push(`ข้อมูลขาดหายมาก (ครบถ้วนเพียง ${col.completenessPct}%, ว่าง ${col.missingCount} แถว) เสี่ยงอคติสูง`);
    usageGuidance.push('ควรเติมค่าหรือขอข้อมูลเพิ่มเติมจากหน่วยงานต้นทางก่อนใช้อ้างอิงเชิงนโยบาย');
  }

  // 3. Sample Size (n)
  if (col.count < 10) {
    score -= 20;
    weaknesses.push(`จำนวนแถวน้อยมาก (n = ${col.count} แถว) ต่ำกว่าเกณฑ์สถิติอ้างอิง (n ≥ 30) ทำให้ค่าสถิติไวต่อการเปลี่ยนแปลง`);
    usageGuidance.push(`ใช้แสดงแนวโน้มเบื้องต้นหรือเทียบลำดับในกลุ่ม ${col.count} รายการได้ แต่ยังไม่ควรสรุปอ้างอิงระดับประเทศเพียงลำพัง`);
  } else if (col.count < 30) {
    score -= 8;
    weaknesses.push(`จำนวนแถวระดับปานกลาง-น้อย (n = ${col.count} แถว) ควรระวังการทดสอบนัยสำคัญทางสถิติ`);
  } else {
    strengths.push(`ขนาดตัวอย่างเพียงพอสำหรับวิเคราะห์เชิงสถิติ (n = ${col.count.toLocaleString()} แถว)`);
  }

  // 4. Skewness
  if (col.skewnessStatus === 'symmetric') {
    strengths.push(`การกระจายตัวสมมาตรดี (Skew = ${col.skewness}) ค่าไม่เอียงไปด้านใดด้านหนึ่งรุนแรง`);
  } else if (col.skewnessStatus === 'moderate') {
    score -= 6;
    weaknesses.push(`การกระจายตัวเบ้ปานกลาง (${col.skewnessLabel}, Skew = ${col.skewness}) ค่าเฉลี่ยอาจถูกดึงเล็กน้อย`);
  } else {
    score -= 14;
    weaknesses.push(`การกระจายตัวเบ้รุนแรง (${col.skewnessLabel}, Skew = ${col.skewness}) ค่า Mean ไม่ใช่ตัวแทนที่ดี`);
    usageGuidance.push(`ควรใช้มัธยฐาน (Median = ${col.median.toLocaleString()}) แทน Mean และเลือก Spearman ρ ตอนจับคู่ Synergy`);
  }

  // 5. Volatility (CV)
  if (!col.isZeroVariance) {
    if (col.cv < 15) {
      strengths.push(`ข้อมูลเกาะกลุ่มสม่ำเสมอดีมาก (CV = ${col.cv}%)`);
    } else if (col.cv <= 35) {
      strengths.push(`การกระจายตัวอยู่ในช่วงสมดุล เหมาะกับการเปรียบเทียบความต่าง (CV = ${col.cv}%)`);
    } else if (col.cv <= 50) {
      score -= 6;
      weaknesses.push(`การแกว่งตัวค่อนข้างสูง (CV = ${col.cv}%) มีช่องว่างระหว่างกลุ่มต่ำและกลุ่มสูงชัดเจน`);
    } else {
      score -= 10;
      weaknesses.push(`การแกว่งตัวสูงมาก (CV = ${col.cv}%) ค่าแต่ละรายการกระจายห่างจากค่าเฉลี่ยมาก`);
      usageGuidance.push(`ควรรายงานค่า IQR (${col.iqr.toLocaleString()}) และช่วง Min–Max ประกอบกับค่ากลางเสมอ`);
    }
  }

  // 6. Kurtosis
  if (col.kurtosis < -1.2) {
    score -= 8;
    weaknesses.push(`ความโด่งติดลบมาก (Kurtosis = ${col.kurtosis}) กราฟแบนกว้าง บ่งชี้ว่าข้อมูลอาจแบ่งเป็นหลายกลุ่มย่อยผสมกัน`);
    usageGuidance.push('ลองแยกวิเคราะห์ตามกลุ่มย่อย (เช่น แยกตามภูมิภาค/ขนาดพื้นที่) เพราะอาจมี 2 กลุ่มที่พฤติกรรมต่างกันซ่อนอยู่');
  } else if (col.kurtosis > 2) {
    score -= 10;
    weaknesses.push(`ความโด่งสูงมาก (Kurtosis = ${col.kurtosis}) มีหางหนักและโอกาสเกิดค่าสุดโต่งสูง`);
  }

  // 7. Outliers
  const outlierPct = col.count > 0 ? (col.outliers.length / col.count) * 100 : 0;
  if (col.outliers.length === 0) {
    strengths.push('ไม่พบค่าผิดปกติ (Outliers = 0 รายการ) ข้อมูลทุกจุดอยู่ในขอบเขต IQR ที่ยอมรับได้');
  } else if (outlierPct <= 10) {
    score -= 6;
    weaknesses.push(`พบค่าผิดปกติ ${col.outliers.length} รายการ (${outlierPct.toFixed(1)}%) ที่อาจดึงค่าเฉลี่ยหรือเส้นแนวโน้ม`);
    usageGuidance.push('ตรวจสอบตาราง Outliers ด้านล่างเพื่อแยกว่าเป็นพื้นที่พิเศษจริง (Keep with Flag) หรือคีย์ข้อมูลผิด (Winsorize/Exclude)');
  } else {
    score -= 15;
    weaknesses.push(`พบค่าผิดปกติจำนวนมาก ${col.outliers.length} รายการ (${outlierPct.toFixed(1)}%) ควรตรวจสอบหน่วยวัดและข้อมูลต้นทาง`);
  }

  // 8. Raw Count Warning
  if (col.isLikelyRawCount) {
    score -= 8;
    weaknesses.push('คอลัมน์มีลักษณะเป็นจำนวนดิบ (Raw Count) ซึ่งจังหวัดใหญ่จะมีค่าสูงกว่าโดยธรรมชาติ');
    usageGuidance.push('ก่อนนำไป Synergy ควรเทียบด้วย Spearman ρ หรือปรับเป็นอัตราต่อประชากร 100,000 คน');
  }

  // 9. Spatial Entropy note (if province column detected)
  if (spatialBalance && spatialBalance.detectedProvinceColumn && spatialBalance.balanceStatus === 'concentrated') {
    score -= 6;
    weaknesses.push(`ความสมดุลเชิงพื้นที่ต่ำ (H_norm = ${spatialBalance.normalizedEntropy}) ข้อมูลกระจุกตัวในบางภูมิภาค`);
  }

  // Default usage advice if none added
  if (usageGuidance.length === 0) {
    usageGuidance.push(
      `สามารถใช้ค่ากลาง ${col.recommendedCenter === 'median' ? `Median (${col.median.toLocaleString()})` : `Mean (${col.mean.toLocaleString()})`} ในการสร้าง Dashboard ภาพรวมได้ทันที`,
      col.skewnessStatus === 'symmetric' && col.outliers.length === 0
        ? 'พร้อมจับคู่วิเคราะห์ Synergy ด้วยสูตร Pearson r หรือ Spearman ρ ได้อย่างแม่นยำ'
        : 'แนะนำให้ใช้ Spearman ρ ในด่านที่ 3 (Synergy) เพื่อป้องกันค่าสุดโต่งดึงสหสัมพันธ์'
    );
  } else if (col.count < 30 && col.skewnessStatus === 'symmetric' && !col.isZeroVariance) {
    usageGuidance.push(
      `หากต้องการใช้ค่ากลางสรุป แนะนำแสดงทั้ง Mean (${col.mean.toLocaleString()}) และ Median (${col.median.toLocaleString()}) คู่กันเพื่อความโปร่งใส`
    );
  }

  score = Math.max(0, Math.min(100, Math.round(score)));

  const status: UsabilityStatus =
    col.isZeroVariance || col.completenessPct < 75 || score < 55
      ? 'needs_action'
      : score < 82 ||
          col.count < 15 ||
          col.cv > 35 ||
          Math.abs(col.kurtosis) > 1.5 ||
          col.outliers.length > 0 ||
          col.skewnessStatus !== 'symmetric' ||
          col.isLikelyRawCount
        ? 'caution'
        : 'ready';

  const visual = getStatusVisual(status);

  const headline =
    status === 'ready'
      ? `คอลัมน์ "${col.columnName}" มีคุณภาพการกระจายตัวดีมาก พร้อมนำไปใช้ได้ทันที`
      : status === 'caution'
        ? `คอลัมน์ "${col.columnName}" นำไปใช้งานได้ แต่มีข้อควรระวังก่อนสรุปผล`
        : `คอลัมน์ "${col.columnName}" ยังไม่พร้อมใช้งานเต็มรูปแบบ ควรปรับปรุงก่อนนำไปวิเคราะห์`;

  const verdictSummary =
    status === 'ready'
      ? `ข้อมูลครบถ้วน กระจายตัวสมดุล ไม่มีปัญหาค่าผิดปกติรุนแรง สามารถใช้ทั้งสร้างกราฟ Dashboard ภาพรวมและคำนวณสหสัมพันธ์ Synergy ได้อย่างมั่นใจ`
      : status === 'caution'
        ? `สามารถนำข้อมูลไปแสดงผลภาพรวมและเปรียบเทียบเบื้องต้นได้ แต่ควรอ่านควบคู่จุดด้อยที่พบ (${weaknesses.length} ประเด็น) และเลือกใช้สูตรสถิติตามคำแนะนำด้านล่าง`
        : `พบข้อจำกัดเชิงโครงสร้างที่ส่งผลต่อความน่าเชื่อถือทางสถิติโดยตรง ควรตรวจสอบข้อมูลดิบหรือทำความสะอาดเพิ่มเติมก่อนนำไปตัดสินใจเชิงนโยบาย`;

  return {
    status,
    score,
    badgeLabel: visual.label,
    headline,
    verdictSummary,
    strengths: strengths.length > 0 ? strengths : ['มีค่าตัวเลขที่ระบบสามารถถอดรหัสและคำนวณสถิติพื้นฐานได้ครบทุกตัวชี้วัด'],
    weaknesses: weaknesses.length > 0 ? weaknesses : ['ไม่พบจุดอ่อนสำคัญในมิติการกระจายตัวของคอลัมน์นี้'],
    usageGuidance
  };
}

/**
 * Per-Metric Dynamic Insight Generator (All 8 Numeric Metrics + Spatial Entropy)
 */
export function buildMetricDetailInsight(
  key: StatisticalMetricKey,
  col: NumericColumnProfile,
  spatialBalance: SpatialEntropyReport
): MetricDetailInsight {
  const meanMedianGapPct =
    col.median !== 0 ? Number((Math.abs((col.mean - col.median) / col.median) * 100).toFixed(1)) : 0;
  const sdCoverage = buildSdCoverageSummary(col);

  switch (key) {
    case 'mean': {
      const meanReliable = col.skewnessStatus === 'symmetric' && col.outliers.length === 0 && !col.isZeroVariance;
      const status: UsabilityStatus = col.isZeroVariance
        ? 'needs_action'
        : meanReliable && col.count >= 15
          ? 'ready'
          : 'caution';
      const strengths: string[] = [];
      const weaknesses: string[] = [];

      if (meanMedianGapPct <= 10) {
        strengths.push(`ค่าเฉลี่ย (${col.mean.toLocaleString()}) ใกล้เคียงมัธยฐาน (${col.median.toLocaleString()}) ต่างกันเพียง ${meanMedianGapPct}% แสดงว่าไม่มีค่าสุดโต่งดึงหนัก`);
      } else {
        weaknesses.push(`ค่าเฉลี่ย (${col.mean.toLocaleString()}) ต่างจากมัธยฐาน (${col.median.toLocaleString()}) ถึง ${meanMedianGapPct}% บ่งชี้ว่าข้อมูลบางแถวดึงค่าเฉลี่ยให้คลาดเคลื่อนจากคนส่วนใหญ่`);
      }
      if (col.outliers.length === 0) {
        strengths.push('ไม่มี Outlier คอยดึงค่าเฉลี่ยให้เบี่ยงเบน');
      } else {
        weaknesses.push(`มี Outlier ${col.outliers.length} รายการ ส่งผลโดยตรงต่อการคำนวณค่าเฉลี่ย`);
      }
      if (col.count < 15) {
        weaknesses.push(`จำนวนข้อมูลมีเพียง ${col.count} แถว หากเพิ่มหรือลดเพียง 1 แถว ค่าเฉลี่ยจะขยับได้ง่าย`);
      } else {
        strengths.push(`คำนวณจากข้อมูลครบ ${col.count.toLocaleString()} แถว ให้ค่ากลางเลขคณิตที่เสถียร`);
      }
      if (col.cv > 35) {
        weaknesses.push(`ค่าแกว่งตัวสูง (CV = ${col.cv}%) แม้ Mean จะสมดุลแต่รายการจริงส่วนใหญ่กระจายห่างจากเส้น Mean`);
      }

      return {
        key: 'mean',
        shortTitle: 'ค่าเฉลี่ย (Mean)',
        fullTitle: 'การวิเคราะห์ค่าเฉลี่ยเลขคณิต (Arithmetic Mean)',
        scoreValueText: col.mean.toLocaleString(),
        status,
        statusLabel: getStatusVisual(status).label,
        canUseSummary:
          status === 'ready'
            ? `ใช้ค่า Mean (${col.mean.toLocaleString()}) เป็นตัวแทนหลักของคอลัมน์นี้ได้ทันที เพราะข้อมูลสมมาตรและไม่มีค่าสุดโต่งดึง`
            : status === 'caution'
              ? `ใช้ Mean (${col.mean.toLocaleString()}) ประกอบการรายงานได้ แต่ควรแสดงคู่กับ Median (${col.median.toLocaleString()}) เนื่องจาก${col.count < 15 ? `จำนวนแถวมีน้อย (${col.count} แถว)` : meanMedianGapPct > 10 ? `Mean กับ Median ห่างกัน ${meanMedianGapPct}%` : `ข้อมูลแกว่งตัวสูง (CV ${col.cv}%)`}`
              : 'ไม่แนะนำให้ใช้ค่าเฉลี่ยนี้ในการเปรียบเทียบเชิงสถิติเพราะข้อมูลไม่มีความแปรผัน (Zero-Variance)',
        strengths: strengths.length ? strengths : ['คำนวณได้ครบถ้วนจากทุกแถวที่มีข้อมูล'],
        weaknesses: weaknesses.length ? weaknesses : ['ไม่พบความเบี่ยงเบนสำคัญในค่าเฉลี่ย'],
        formula: 'Mean (x̄) = (Σ xᵢ) / n',
        formulaPlainThai: 'นำค่าของทุกแถวมาบวกรวมกันแล้วหารด้วยจำนวนแถวทั้งหมด เพื่อหาจุดสมดุลของน้ำหนักข้อมูล',
        howToReadChart: [
          `เส้นประสีน้ำเงินแนวนอนคือตำแหน่งค่าเฉลี่ย (Mean = ${col.mean.toLocaleString()})`,
          'แท่งสีเขียว = แถว/พื้นที่ที่ได้คะแนนสูงกว่าหรือเท่ากับค่าเฉลี่ย • แท่งสีส้ม = ต่ำกว่าค่าเฉลี่ย',
          'ลองสังเกตว่าแท่งส่วนใหญ่เกาะใกล้เส้นประ หรือกระโดดห่างขึ้นลงมาก — ถ้ายาวสลับสั้นมากแสดงว่า Mean อย่างเดียวอาจเล่าเรื่องไม่ครบ'
        ],
        howToApply: [
          col.recommendedCenter === 'mean' && col.cv <= 35
            ? 'เหมาะใช้เป็นตัวเลข KPI หลักบน Dashboard และใช้คำนวณสหสัมพันธ์แบบ Pearson r ได้'
            : `แนะนำแสดงคู่กับ Median (${col.median.toLocaleString()}) และระบุช่วง Min–Max เพื่อไม่ให้ผู้บริหารเข้าใจผิดว่าทุกพื้นที่ได้ใกล้ ${col.mean.toLocaleString()}`,
          'ใช้เส้น Mean เป็นเกณฑ์แบ่งกลุ่ม "เหนือค่าเฉลี่ย vs ต่ำกว่าค่าเฉลี่ย" เพื่อจัดลำดับพื้นที่เป้าหมาย'
        ]
      };
    }

    case 'median': {
      const iqrRatio = col.median !== 0 ? Number(((col.iqr / Math.abs(col.median)) * 100).toFixed(1)) : 0;
      const status: UsabilityStatus = col.isZeroVariance
        ? 'needs_action'
        : col.count < 10 || iqrRatio > 70
          ? 'caution'
          : 'ready';
      const strengths: string[] = [
        `มัธยฐาน (${col.median.toLocaleString()}) ทนทานต่อค่าสุดโต่ง (Robust) สะท้อนตำแหน่งกึ่งกลางแท้จริงของข้อมูล 50%`,
        `ช่วงกลาง 50% ของข้อมูล (Q1–Q3) อยู่ระหว่าง ${col.q1.toLocaleString()} ถึง ${col.q3.toLocaleString()} (IQR = ${col.iqr.toLocaleString()})`
      ];
      const weaknesses: string[] = [];
      if (iqrRatio > 60) {
        weaknesses.push(`ช่วงระหว่างควอร์ไทล์กว้างมาก (IQR = ${col.iqr.toLocaleString()} คิดเป็น ${iqrRatio}% ของค่ากลาง) สะท้อนความเหลื่อมล้ำสูงแม้ตัดหางออกแล้ว`);
      }
      if (col.count < 10) {
        weaknesses.push(`มีเพียง ${col.count} แถว ทำให้ตำแหน่ง Q1, Median, Q3 เปลี่ยนได้ง่ายเมื่อมีข้อมูลเพิ่ม`);
      }
      if (meanMedianGapPct > 12) {
        weaknesses.push(`ตำแหน่ง Mean (${col.mean.toLocaleString()}) ดึงห่างจาก Median (${col.median.toLocaleString()}) อยู่ ${meanMedianGapPct}%`);
      }

      return {
        key: 'median',
        shortTitle: 'มัธยฐาน (Median)',
        fullTitle: 'การวิเคราะห์มัธยฐานและช่วงควอร์ไทล์ (Median, Q1–Q3 & IQR)',
        scoreValueText: col.median.toLocaleString(),
        status,
        statusLabel: getStatusVisual(status).label,
        canUseSummary:
          status === 'ready'
            ? `ใช้ Median (${col.median.toLocaleString()}) เป็นเกณฑ์กลางได้อย่างปลอดภัยและน่าเชื่อถือสูง เหมาะกับข้อมูลสาธารณะและระดับจังหวัด`
            : status === 'caution'
              ? `ใช้ Median (${col.median.toLocaleString()}) ได้ดีกว่า Mean แต่ต้องรายงานช่วง Q1–Q3 (${col.q1}–${col.q3}) ควบคู่เพราะช่วงกลางค่อนข้างกว้างหรือแถวน้อย`
              : 'ค่าควอร์ไทล์แทบซ้อนทับกันหมดเพราะข้อมูลไม่แปรผัน',
        strengths,
        weaknesses: weaknesses.length ? weaknesses : ['ตำแหน่งควอร์ไทล์กระจายสมดุล ไม่พบความผิดปกติเด่นชัด'],
        formula: 'Median = Q2 (เปอร์เซ็นไทล์ที่ 50)  |  IQR = Q3 (P75) - Q1 (P25)',
        formulaPlainThai: 'เรียงข้อมูลจากน้อยไปมากแล้วหยิบค่าตรงกลางพอดี (Q2) พร้อมวัดความกว้างของกลุ่มคนตรงกลาง 50% (ตั้งแต่ Q1 ถึง Q3)',
        howToReadChart: [
          'แถบกล่องตรงกลาง (Box) แสดงช่วงของข้อมูล 50% ตรงกลาง (Q1 → Q3) ยิ่งกล่องแคบยิ่งแปลว่าส่วนใหญ่ได้คะแนนใกล้กัน',
          'ขีดสีเขียวเข้มในกล่องคือ Median และจุดเพชรสีน้ำเงินคือ Mean — ถ้าจุด Mean หลุดไปใกล้ขอบกล่องแสดงว่าข้อมูลเบ้',
          'กราฟแท่ง 4 ควอร์ไทล์ด้านล่างช่วยเช็กว่าแต่ละกลุ่ม 25% มีจำนวนแถวกระจายตัวสมดุลหรือไม่'
        ],
        howToApply: [
          'ใช้ Median เป็น "เส้นเกณฑ์มาตรฐาน (Benchmark)" แทน Mean เมื่อข้อมูลเบ้หรือมีจังหวัดขนาดใหญ่โดด',
          'ใช้ Q1 และ Q3 แบ่งพื้นที่เป็น 3 กลุ่มนโยบาย: กลุ่มเร่งพัฒนา (< Q1), กลุ่มมาตรฐาน (Q1–Q3) และกลุ่มต้นแบบ (> Q3)'
        ]
      };
    }

    case 'sd': {
      const sdNearNormal = sdCoverage.within1SdPct >= 55 && sdCoverage.within1SdPct <= 82;
      const status: UsabilityStatus = col.isZeroVariance
        ? 'needs_action'
        : col.cv > 40 || !sdNearNormal || col.count < 10
          ? 'caution'
          : 'ready';
      const strengths: string[] = [];
      const weaknesses: string[] = [];

      if (sdNearNormal) {
        strengths.push(`สัดส่วนข้อมูลในช่วง Mean ± 1 SD อยู่ที่ ${sdCoverage.within1SdPct}% ใกล้เคียงกฎโค้งปกติ (~68%)`);
      } else {
        weaknesses.push(`สัดส่วนข้อมูลในช่วง Mean ± 1 SD อยู่ที่ ${sdCoverage.within1SdPct}% (ต่างจากเกณฑ์โค้งปกติ ~68%) สะท้อนรูปทรงการกระจายที่ไม่ปกติ`);
      }
      if (col.sd > 0 && !col.isZeroVariance) {
        strengths.push(`ข้อมูลมีความแปรผันเพียงพอ (SD = ${col.sd.toLocaleString()}, IQR = ${col.iqr.toLocaleString()}) สามารถแยกความต่างระหว่างกลุ่มได้`);
      } else {
        weaknesses.push('SD เป็นศูนย์หรือใกล้ศูนย์ ข้อมูลเหมือนกันหมดจึงวิเคราะห์ความสัมพันธ์ไม่ได้');
      }
      if (col.sd > Math.abs(col.mean) * 0.4 && col.mean !== 0) {
        weaknesses.push(`ค่า SD (${col.sd.toLocaleString()}) สูงเมื่อเทียบกับค่าเฉลี่ย ทำให้ช่วง ±1 SD กว้างมาก (${sdCoverage.lower1Sd} ถึง ${sdCoverage.upper1Sd})`);
      }

      return {
        key: 'sd',
        shortTitle: 'ส่วนเบี่ยงเบน (SD)',
        fullTitle: 'ส่วนเบี่ยงเบนมาตรฐานและช่วงการกระจาย (Standard Deviation & ±1/±2 SD)',
        scoreValueText: col.sd.toLocaleString(),
        status,
        statusLabel: getStatusVisual(status).label,
        canUseSummary:
          status === 'ready'
            ? `ใช้ค่า SD (${col.sd.toLocaleString()}) วัดการกระจายตัวและทำ Z-Score Normalization ได้อย่างแม่นยำ`
            : status === 'caution'
              ? `ใช้ SD ดูความกว้างของข้อมูลได้ แต่ควรใช้ IQR (${col.iqr.toLocaleString()}) ควบคู่ เพราะช่วงกระจายค่อนข้างกว้างหรือไม่เป็นโค้งปกติเต็มรูป`
              : 'ไม่สามารถใช้ SD ในการคำนวณ Z-Score หรือสหสัมพันธ์ได้เพราะ SD ใกล้ศูนย์',
        strengths: strengths.length ? strengths : ['คำนวณส่วนเบี่ยงเบนได้สมบูรณ์ตามสูตรกลุ่มตัวอย่าง (n-1)'],
        weaknesses: weaknesses.length ? weaknesses : ['ไม่พบจุดอ่อนสำคัญในส่วนเบี่ยงเบนมาตรฐาน'],
        formula: 'SD (s) = √[ Σ(xᵢ - x̄)² / (n - 1) ]',
        formulaPlainThai: 'วัดระยะห่างเฉลี่ยของข้อมูลแต่ละแถวออกจากค่าเฉลี่ย (Mean) — ค่ายิ่งน้อยยิ่งเกาะกลุ่ม ค่ายิ่งมากยิ่งต่างกันสูง',
        howToReadChart: [
          `แถบสีม่วงอ่อนคือช่วงปกติ Mean ± 1 SD [${sdCoverage.lower1Sd} , ${sdCoverage.upper1Sd}] (ตามทฤษฎีควรมีข้อมูล ~68% • ของจริงมี ${sdCoverage.within1SdPct}%)`,
          `แถบจางด้านนอกคือช่วง Mean ± 2 SD [${sdCoverage.lower2Sd} , ${sdCoverage.upper2Sd}] (ตามทฤษฎี ~95% • ของจริงมี ${sdCoverage.within2SdPct}%)`,
          'หากแท่งข้อมูลหลายแท่งพุ่งทะลุกรอบ ±1 SD บ่อย แสดงว่าข้อมูลมีความเหลื่อมล้ำสูง'
        ],
        howToApply: [
          'ใช้ SD ในการแปลงหน่วยวัดต่างสเกลให้เทียบกันได้ด้วยสูตร Z-Score = (x - Mean) / SD ก่อนจับคู่ Synergy',
          'หากข้อมูลเบ้หรือแบนกว้าง แนะนำใช้ IQR แทน SD ในการสรุปรายงานผู้บริหาร'
        ]
      };
    }

    case 'cv': {
      const status: UsabilityStatus = col.isZeroVariance
        ? 'needs_action'
        : col.cv <= 35
          ? 'ready'
          : 'caution';
      const strengths: string[] = [];
      const weaknesses: string[] = [];

      if (col.isZeroVariance) {
        weaknesses.push(`CV ต่ำมาก (${col.cv}%) เข้าข่าย Zero-Variance ข้อมูลไม่แตกต่างกันเลย`);
      } else if (col.cv < 15) {
        strengths.push(`CV = ${col.cv}% (< 15%) ข้อมูลมีความสม่ำเสมอสูงมาก ค่ากลางเชื่อถือได้สูง`);
      } else if (col.cv <= 35) {
        strengths.push(`CV = ${col.cv}% (15–35%) กระจายตัวปานกลาง มีความแตกต่างกำลังดีสำหรับเปรียบเทียบและทำ Synergy`);
      } else {
        weaknesses.push(`CV = ${col.cv}% (> 35%) การแกว่งตัวสูง ค่าส่วนเบี่ยงเบนคิดเป็นเกิน 1 ใน 3 ของค่าเฉลี่ย`);
        strengths.push('ข้อมูลมีความแตกต่างระหว่างกลุ่มชัดเจน ไม่เกิดปัญหา Zero-Variance');
      }

      if (col.cv > 50) {
        weaknesses.push('เมื่อ CV เกิน 50% ค่า Mean เพียงตัวเดียวจะไม่สามารถเป็นตัวแทนที่ดีของทุกแถวได้');
      }

      return {
        key: 'cv',
        shortTitle: 'การแกว่งตัว (CV)',
        fullTitle: 'สัมประสิทธิ์การแปรผัน (Coefficient of Variation — CV%)',
        scoreValueText: `${col.cv}%`,
        status,
        statusLabel: getStatusVisual(status).label,
        canUseSummary:
          col.isZeroVariance
            ? 'ห้ามนำไปใช้หาความสัมพันธ์ Synergy เพราะ CV < 0.5% แสดงว่าค่าคงที่แทบทุกแถว'
            : col.cv <= 35
              ? `พร้อมนำไปใช้ได้ทันที — ระดับการแกว่งตัว (${col.cv}%) อยู่ในเกณฑ์ดีต่อทั้งการรายงานค่ากลางและการวิเคราะห์เปรียบเทียบ`
              : `นำไปใช้ได้แต่ต้องระวังการสรุปค่าเฉลี่ยรวม — CV = ${col.cv}% สูงมาก ควรแยกดูตามกลุ่มย่อยหรือใช้ Median/IQR ประกอบ`,
        strengths: strengths.length ? strengths : ['สามารถใช้เทียบระดับความผันผวนข้ามตัวชี้วัดที่คนละหน่วยได้ทันที'],
        weaknesses: weaknesses.length ? weaknesses : ['ระดับการแกว่งตัวอยู่ในช่วงสมดุล ไม่มีปัญหาความผันผวนเกินเกณฑ์'],
        formula: 'CV = (SD / |Mean|) × 100%',
        formulaPlainThai: 'แปลงส่วนเบี่ยงเบน (SD) ให้เป็นร้อยละเทียบกับค่าเฉลี่ย เพื่อวัดว่าข้อมูล "แกว่งมากหรือน้อย" โดยไม่ขึ้นกับหน่วยวัด',
        howToReadChart: [
          'แถบเกจสี 3 ช่วง: เขียว (<15% เกาะกลุ่มดี) • ฟ้า/เหลือง (15–35% สมดุล) • ส้ม/แดง (>35% แกว่งตัวสูง)',
          `หมุดตำแหน่งปัจจุบันอยู่ที่ ${col.cv}% พร้อมกราฟแท่งเทียบขนาด SD (${col.sd}) กับ Mean (${col.mean}) ให้เห็นสัดส่วนจริง`,
          'ถ้าแท่ง SD สูงเกินครึ่งหนึ่งของแท่ง Mean แปลว่าความผันผวนสูงมาก (>50%)'
        ],
        howToApply: [
          'ใช้ CV เปรียบเทียบความเหลื่อมล้ำระหว่าง 2 ตัวชี้วัดที่คนละหน่วย (เช่น คะแนนคุณธรรม 0–100 เทียบกับรายได้ต่อหัว)',
          col.cv > 35
            ? 'เนื่องจาก CV สูง ควรเจาะลึกว่าพื้นที่ใดอยู่ในกลุ่มบน/กลุ่มล่าง แทนการดูค่าเฉลี่ยรวมเพียงตัวเลขเดียว'
            : 'เหมาะนำไปใช้สร้างดัชนีชี้วัดและจับคู่ Synergy ได้โดยไม่ต้องปรับลดสเกลพิเศษ'
        ]
      };
    }

    case 'skewness': {
      const status: UsabilityStatus =
        col.skewnessStatus === 'symmetric'
          ? col.count < 10
            ? 'caution'
            : 'ready'
          : col.skewnessStatus === 'moderate'
            ? 'caution'
            : 'needs_action';
      const strengths: string[] = [];
      const weaknesses: string[] = [];

      if (col.skewnessStatus === 'symmetric') {
        strengths.push(`ค่าความเบ้อยู่ในช่วงสมมาตรดีมาก (Skew = ${col.skewness}, |Skew| < 0.5) ใกล้เคียงโค้งระฆังคว่ำ`);
      } else if (col.skewnessStatus === 'moderate') {
        weaknesses.push(`ข้อมูลเอียงปานกลาง (${col.skewnessLabel}, Skew = ${col.skewness}) หางด้าน${col.skewness > 0 ? 'ขวา (ค่าสูง)' : 'ซ้าย (ค่าต่ำ)'} ยาวกว่าอีกด้าน`);
      } else {
        weaknesses.push(`ข้อมูลเบ้รุนแรง (${col.skewnessLabel}, Skew = ${col.skewness}) หากใช้ Mean หรือ Pearson r อาจได้ข้อสรุปคลาดเคลื่อน`);
      }
      if (col.count < 10) {
        weaknesses.push(`จำนวนแถวมีน้อย (${col.count} แถว) ทำให้รูปทรงความเบ้อาจเปลี่ยนได้หากมีข้อมูลเพิ่ม`);
      } else {
        strengths.push('สามารถใช้ค่าความเบ้นี้เลือกสูตรสหสัมพันธ์ในด่านที่ 3 (Pearson vs Spearman) ได้อัตโนมัติ');
      }

      return {
        key: 'skewness',
        shortTitle: 'ความเบ้ (Skewness)',
        fullTitle: 'การวิเคราะห์ความเบ้เทียบโค้งปกติ (Skewness vs Normal Curve)',
        scoreValueText: `${col.skewness}`,
        status,
        statusLabel: getStatusVisual(status).label,
        canUseSummary:
          col.skewnessStatus === 'symmetric'
            ? col.count < 10
              ? `รูปทรงความเบ้ผ่านเกณฑ์สมมาตร (Skew = ${col.skewness}) นำไปใช้ได้ แต่ควรระวังเพราะจำนวนแถวยังน้อย (${col.count} แถว)`
              : `ข้อมูลสมมาตรดีมาก (Skew = ${col.skewness}) ใช้สถิติมาตรฐาน (Mean, SD, Pearson r) ได้อย่างมั่นใจ`
            : col.skewnessStatus === 'moderate'
              ? `นำไปใช้ได้แต่แนะนำใช้ Median และ Spearman ρ เพื่อลดผลกระทบจากหางที่เอียง (${col.skewnessLabel})`
              : `ข้อมูลเบ้รุนแรง (Skew = ${col.skewness}) ไม่ควรใช้ Mean/Pearson r ตรงๆ — ต้องใช้ Median, Spearman ρ หรือทำ Log-Transform ก่อน`,
        strengths: strengths.length ? strengths : ['วัดทิศทางความเอียงของข้อมูลได้ชัดเจน'],
        weaknesses: weaknesses.length ? weaknesses : ['ไม่พบความเอียงผิดปกติของหางข้อมูล'],
        formula: 'Skew = [n / ((n-1)(n-2))] × Σ((xᵢ - x̄) / s)³',
        formulaPlainThai: 'วัดความไม่สมมาตรของกราฟเทียบกับโค้งระฆังคว่ำ: ค่าเข้าใกล้ 0 = สมมาตร • บวก (+) = หางลากขวา (มีค่าสูงโดด) • ลบ (-) = หางลากซ้าย (มีค่าต่ำโดด)',
        howToReadChart: [
          'แท่งสีฟ้า = การกระจายตัวของข้อมูลจริง • เส้นประสีส้ม = โค้งปกติอ้างอิงในอุดมคติ (Normal Curve)',
          'สังเกตหางกราฟ: ถ้าแท่งข้อมูลลากยาวไปทางขวามากกว่าเส้นโค้งส้ม = เบ้ขวา (+) • ลากไปทางซ้าย = เบ้ซ้าย (-)',
          `ดูเส้น Mean (${col.mean}) เทียบเส้น Median (${col.median}) — หากเบ้ขวาเส้น Mean จะถูกดึงไปทางขวาของ Median เสมอ`
        ],
        howToApply: [
          col.skewnessStatus === 'symmetric'
            ? 'ใช้ Mean และ Pearson r ในหน้าภาพรวมและ Synergy ได้ตามปกติ'
            : 'เปลี่ยนตัวแทนค่ากลางเป็น Median และให้ด่านที่ 3 (Synergy) ใช้ Spearman Rank Correlation (ρ) แทน Pearson r',
          'หากต้องการสร้างโมเดลเชิงเส้นขั้นสูงกับข้อมูลเบ้ขวาแรง สามารถแปลงด้วย log(x) เพื่อดึงหางให้สมดุล'
        ]
      };
    }

    case 'kurtosis': {
      const absKurt = Math.abs(col.kurtosis);
      const status: UsabilityStatus = absKurt <= 1 ? 'ready' : absKurt <= 2.2 ? 'caution' : 'needs_action';
      const strengths: string[] = [];
      const weaknesses: string[] = [];

      if (absKurt <= 1) {
        strengths.push(`ความโด่งอยู่ในระดับปกติ (Excess Kurtosis = ${col.kurtosis}) ไม่แหลมจัดและไม่แบนเกินไป`);
      } else if (col.kurtosis < -1) {
        weaknesses.push(`ความโด่งติดลบมาก (${col.kurtosis} — Platykurtic) กราฟแบนกว้างและฐานกระจาย แสดงสัญญาณว่าข้อมูลอาจมีหลายกลุ่มย่อย (เช่น กลุ่มคะแนนต่ำกับกลุ่มคะแนนสูง) ปะปนกัน`);
        strengths.push('โอกาสเกิดค่าสุดโต่งที่ปลายหางมีต่ำ (Light Tails) ไม่ค่อยมีจุดโดดรุนแรง');
      } else {
        weaknesses.push(`ความโด่งสูงมาก (${col.kurtosis} — Leptokurtic) ยอดแหลมแต่หางหนัก มีความเสี่ยงเกิดค่าสุดโต่งสูงกว่าโค้งปกติ`);
      }

      return {
        key: 'kurtosis',
        shortTitle: 'ความโด่ง (Kurtosis)',
        fullTitle: 'การวิเคราะห์ความโด่งและหางข้อมูล (Excess Kurtosis vs Normal Density)',
        scoreValueText: `${col.kurtosis}`,
        status,
        statusLabel: getStatusVisual(status).label,
        canUseSummary:
          absKurt <= 1
            ? `ความโด่งสมดุลดี (${col.kurtosis}) นำไปใช้งานวิเคราะห์และสร้างโมเดลเชิงสถิติได้ทันที`
            : col.kurtosis < -1
              ? `นำไปใช้ได้แต่ควรแยกวิเคราะห์ตามกลุ่มย่อย — Kurtosis = ${col.kurtosis} บ่งชี้ว่าข้อมูลแบนกว้าง/กระจายออก 2 ฝั่ง ไม่เกาะกลุ่มรอบค่าเฉลี่ย`
              : `ควรระวังค่าสุดโต่งที่ปลายหาง — Kurtosis = ${col.kurtosis} สูงมาก แนะนำตรวจสอบ Outliers และใช้สถิติแบบ Non-parametric (Median/Spearman)`,
        strengths: strengths.length ? strengths : ['วัดรูปทรงความแหลมและน้ำหนักหางข้อมูลได้ชัดเจน'],
        weaknesses: weaknesses.length ? weaknesses : ['รูปทรงความโด่งสอดคล้องกับโค้งปกติ ไม่พบกลุ่มซ้อนหรือหางหนักผิดปกติ'],
        formula: 'Excess Kurtosis = [ (1/n) Σ((xᵢ - x̄) / s)⁴ ] - 3',
        formulaPlainThai: 'วัดความแหลมของยอดและความหนาของหางเทียบกับโค้งปกติ (ที่กำหนดเป็น 0): ค่า > +1 = ยอดแหลมหางหนัก • ค่า < -1 = แบนกว้างอาจมีหลายกลุ่มย่อย',
        howToReadChart: [
          'พื้นที่สีม่วง/ฟ้า = สัดส่วนข้อมูลจริงในแต่ละช่วง (%) • เส้นประสีส้ม = ความหนาแน่นของโค้งปกติมาตรฐาน',
          'ถ้าพื้นที่จริงเตี้ยกว่ายอดโค้งส้มตรงกลางแต่แผ่ออก 2 ข้าง (เช่น Kurtosis < -1) = ข้อมูลกระจายแบนกว้าง/แบ่งเป็นหลายกลุ่มย่อย',
          'ถ้าพื้นที่จริงพุ่งสูงแหลมกว่ายอดโค้งส้มและมีแท่งโผล่ไกลปลายขอบ = ยอดแหลมหางหนัก มีโอกาสเกิด Outlier สูง'
        ],
        howToApply: [
          col.kurtosis < -1
            ? 'ลองแยกดูข้อมูลตามมิติย่อย (เช่น แยกภาค/กลุ่มพื้นที่/ปี) ในหน้าภาพรวม เพื่อหาว่าเหตุใดข้อมูลจึงกระจายออกเป็น 2 ฝั่ง'
            : col.kurtosis > 1
              ? 'ใช้ Median และ Spearman ρ แทนสูตรเชิงเส้นปกติ เพื่อป้องกันหางหนักดึงผลลัพธ์'
              : 'สามารถใช้สถิติพาราเมตริกและช่วงความเชื่อมั่น (Confidence Interval) มาตรฐานได้ตามปกติ'
        ]
      };
    }

    case 'minmax': {
      const range = Number((col.max - col.min).toFixed(3));
      const status: UsabilityStatus =
        col.completenessPct < 80 || col.isZeroVariance
          ? 'needs_action'
          : col.completenessPct < 95 || col.count < 10
            ? 'caution'
            : 'ready';
      const strengths: string[] = [];
      const weaknesses: string[] = [];

      if (col.completenessPct >= 95) {
        strengths.push(`ความครบถ้วนดีเยี่ยม ${col.completenessPct}% (${col.count.toLocaleString()} แถวมีค่าครบ${col.missingCount > 0 ? `, ว่าง ${col.missingCount} แถว` : ''})`);
      } else {
        weaknesses.push(`ความครบถ้วนอยู่ที่ ${col.completenessPct}% (ขาดหาย ${col.missingCount} แถว) อาจทำให้ค่า Min/Max ไม่ครอบคลุมทั้งหมด`);
      }
      if (range > 0) {
        strengths.push(`ขอบเขตข้อมูลชัดเจนตั้งแต่ ${col.min.toLocaleString()} ถึง ${col.max.toLocaleString()} (พิสัย Range = ${range.toLocaleString()})`);
      } else {
        weaknesses.push('ค่าต่ำสุดและสูงสุดเท่ากัน (Range = 0) ไม่มีช่วงความต่าง');
      }
      if (col.count < 10) {
        weaknesses.push(`จำนวนแถวมีเพียง ${col.count} แถว พิสัยที่เห็นอาจยังไม่ครอบคลุมประชากรทั้งหมด`);
      }

      return {
        key: 'minmax',
        shortTitle: 'ช่วงต่ำสุด–สูงสุด',
        fullTitle: 'ช่วงพิสัยข้อมูลและความครบถ้วน (Min–Max Range & Completeness)',
        scoreValueText: `${col.min.toLocaleString()} – ${col.max.toLocaleString()}`,
        status,
        statusLabel: getStatusVisual(status).label,
        canUseSummary:
          status === 'ready'
            ? `ขอบเขตข้อมูลสมบูรณ์ (${col.completenessPct}%) และมีพิสัยชัดเจน พร้อมนำไปทำ Min–Max Scaling หรือจัดอันดับได้ทันที`
            : status === 'caution'
              ? `นำไปใช้ดูขอบเขตและจัดอันดับเบื้องต้นได้ แต่ควรระบุหมายเหตุเรื่อง${col.count < 10 ? `จำนวนข้อมูล ${col.count} แถว` : `ความครบถ้วน ${col.completenessPct}%`}`
              : 'ควรเติมข้อมูลที่ขาดหายหรือตรวจสอบความถูกต้องของช่วงค่าก่อนนำไปวิเคราะห์',
        strengths: strengths.length ? strengths : ['ระบุช่วงต่ำสุดและสูงสุดของคอลัมน์ได้ครบ'],
        weaknesses: weaknesses.length ? weaknesses : ['ไม่พบค่าขาดหายหรือช่วงค่าผิดปกติ'],
        formula: 'Range = Max - Min  |  Completeness = (N_valid / N_total) × 100%',
        formulaPlainThai: 'ตรวจหาเพดานต่ำสุด–สูงสุด (เพื่อเช็กว่าหลุดกรอบเหตุผลหรือไม่ เช่น คะแนนเกิน 100 หรือติดลบ) คู่กับสัดส่วนแถวที่มีข้อมูลครบ',
        howToReadChart: [
          'กราฟเรียงลำดับค่าจากน้อยที่สุด (ซ้ายสุด = Min) ไปมากที่สุด (ขวาสุด = Max) ให้เห็นความชันของช่องว่างระหว่างอันดับ',
          'ถ้าเส้น/แท่งไต่ระดับสม่ำเสมอ = ข้อมูลกระจายต่อเนื่อง • ถ้ามีขั้นบันไดกระโดดขึ้นพรวดเดียว = มีกลุ่มสูง/ต่ำโดดชัดเจน',
          'แท่งสีส้ม = ค่าต่ำสุด (Min) • แท่งสีน้ำเงินเข้ม = ค่าสูงสุด (Max) • เส้นประสีเขียว = จุดกึ่งกลาง (Median)'
        ],
        howToApply: [
          'ใช้ตรวจจับ Domain Violation ทันที (เช่น คะแนนคุณธรรมต้องอยู่ในช่วง 0–100 หรือร้อยละไม่ควรติดลบ)',
          'ใช้ Min–Max Normalization = (x - Min)/(Max - Min) เพื่อแปลงดัชนีให้อยู่สเกล 0–100 เท่ากันก่อนทำกราฟเปรียบเทียบ'
        ]
      };
    }

    case 'outliers': {
      const outlierPct = col.count > 0 ? Number(((col.outliers.length / col.count) * 100).toFixed(1)) : 0;
      const extremeCount = col.outliers.filter((o) => o.severity === 'extreme').length;
      const status: UsabilityStatus =
        col.outliers.length === 0
          ? 'ready'
          : extremeCount > 0 || outlierPct > 10
            ? 'needs_action'
            : 'caution';
      const strengths: string[] = [];
      const weaknesses: string[] = [];

      if (col.outliers.length === 0) {
        strengths.push(`ไม่พบค่าผิดปกติเลย (0 รายการ) ข้อมูลทุกแถวอยู่ภายในขอบ IQR [${col.lowerFence} , ${col.upperFence}] และเกณฑ์ Modified Z-Score`);
      } else {
        weaknesses.push(`ตรวจพบค่าผิดปกติ ${col.outliers.length} รายการ (${outlierPct}%)${extremeCount > 0 ? ` โดยมีระดับสุดโต่งมาก ${extremeCount} รายการ` : ''}`);
        strengths.push('ระบบแยกพิกัดแถวผิดปกติและให้เลือกจัดการได้ 3 โหมด (Keep with Flag / Winsorize / Exclude) โดยไม่ลบข้อมูลดิบ');
      }

      return {
        key: 'outliers',
        shortTitle: 'ค่าผิดปกติ (Outliers)',
        fullTitle: 'การตรวจจับค่าผิดปกติด้วยเกณฑ์ IQR & Modified Z-Score',
        scoreValueText: `${col.outliers.length} รายการ`,
        status,
        statusLabel: getStatusVisual(status).label,
        canUseSummary:
          col.outliers.length === 0
            ? 'ผ่านเกณฑ์ปลอดค่าผิดปกติ 100% สามารถนำทุกแถวไปวิเคราะห์และจับคู่ Synergy ได้ทันทีโดยไม่ต้องตัดข้อมูล'
            : status === 'caution'
              ? `นำไปใช้ได้แต่ควรตรวจสอบ ${col.outliers.length} รายการในตารางด้านล่างก่อน หากเป็นพื้นที่จริงให้คงแบบ Keep with Flag และใช้ Spearman ρ`
              : `พบค่าผิดปกติระดับสุดโต่ง/จำนวนมาก ควรตรวจสอบและเลือกวิธีจัดการ (Winsorize หรือ Exclude เฉพาะแถวที่คีย์ผิด) ก่อนคำนวณสถิติ`,
        strengths: strengths.length ? strengths : ['ตรวจจับด้วย 2 เกณฑ์มาตรฐานร่วมกัน (IQR + Modified Z-Score)'],
        weaknesses: weaknesses.length ? weaknesses : ['ไม่พบจุดข้อมูลที่หลุดขอบเขตความน่าเชื่อถือ'],
        formula: 'IQR Fence = [Q1 - 1.5·IQR , Q3 + 1.5·IQR]  |  Mᵢ = 0.6745·(xᵢ - Median) / MAD',
        formulaPlainThai: 'สร้างรั้วขอบเขตบน–ล่างจากช่วงกลาง 50% (IQR) ร่วมกับระยะห่างจากมัธยฐาน (MAD) เพื่อจับจุดที่กระโดดผิดธรรมชาติ',
        howToReadChart: [
          `เส้นประสีแดงด้านบนคือ Upper Fence (${col.upperFence}) และด้านล่างคือ Lower Fence (${col.lowerFence})`,
          'แท่งสีฟ้า = ข้อมูลปกติที่อยู่ในรั้วปลอดภัย • แท่งสีแดง = จุด Outlier ที่ทะลุรั้วหรือมี |Modified Z| > 3.5',
          'นำเมาส์ชี้บนแท่งเพื่อดูชื่อพื้นที่/จังหวัดและค่าจริงได้ทันที'
        ],
        howToApply: [
          'กรณีเป็นจังหวัดขนาดใหญ่จริง (เช่น กทม. / พื้นที่ท่องเที่ยวหลัก): แนะนำเลือก "ติดป้ายพื้นที่พิเศษเก็บไว้ (Keep)" แล้วใช้ Median + Spearman ρ',
          'กรณีคีย์หน่วยผิดหรือตกศูนย์ (Data Entry Error): เลือก "Winsorize" หรือ "Exclude" แล้วกดบันทึก Profile ลง DB-MDC'
        ]
      };
    }

    case 'entropy': {
      const hasProvince = Boolean(spatialBalance.detectedProvinceColumn);
      const status: UsabilityStatus = !hasProvince
        ? 'caution'
        : spatialBalance.balanceStatus === 'balanced'
          ? 'ready'
          : spatialBalance.balanceStatus === 'moderate'
            ? 'caution'
            : 'needs_action';
      const strengths: string[] = [];
      const weaknesses: string[] = [];

      if (!hasProvince) {
        weaknesses.push('ไม่พบคอลัมน์รายจังหวัดในชุดข้อมูลนี้ จึงไม่สามารถวัดสมดุล 6 ภูมิภาคได้');
      } else {
        if (spatialBalance.coveragePct >= 90) {
          strengths.push(`ครอบคลุมพื้นที่สูงถึง ${spatialBalance.uniqueProvincesCount} / 77 จังหวัด (${spatialBalance.coveragePct}%)`);
        } else {
          weaknesses.push(`ครอบคลุมเพียง ${spatialBalance.uniqueProvincesCount} / 77 จังหวัด (${spatialBalance.coveragePct}%) ยังขาดอีก ${77 - spatialBalance.uniqueProvincesCount} จังหวัด`);
        }
        if (spatialBalance.balanceStatus === 'balanced') {
          strengths.push(`สมดุลเชิงพื้นที่ดีมาก (H_norm = ${spatialBalance.normalizedEntropy} ≥ 0.80) กระจายตัวครบทุกภูมิภาคไม่กระจุกตัว`);
        } else {
          weaknesses.push(`ค่าความสมดุล H_norm = ${spatialBalance.normalizedEntropy} (${spatialBalance.balanceLabel}) เสี่ยงอคติเชิงพื้นที่ (Sampling Bias)`);
        }
      }

      return {
        key: 'entropy',
        shortTitle: 'สมดุลเชิงพื้นที่ (Entropy)',
        fullTitle: 'ความสมดุลการกระจายตัวเชิงพื้นที่ 6 ภูมิภาค (Shannon Entropy)',
        scoreValueText: `H_norm = ${spatialBalance.normalizedEntropy}`,
        status,
        statusLabel: getStatusVisual(status).label,
        canUseSummary: !hasProvince
          ? 'ชุดข้อมูลนี้ไม่ใช่ข้อมูลรายจังหวัด จึงใช้ดูภาพรวมตามหมวดหมู่ของตารางได้ แต่จับคู่แผนที่รายจังหวัดไม่ได้'
          : status === 'ready'
            ? 'กระจายตัวครอบคลุมและสมดุลทั่ว 6 ภูมิภาค สามารถใช้อ้างอิงภาพรวมระดับประเทศและ Join แผนที่ Synergy ได้อย่างแม่นยำ'
            : status === 'caution'
              ? 'นำไปใช้ร่วมกับชุดข้อมูลอื่นได้ แต่ควรแสดงหมายเหตุพื้นที่ที่ยังไม่ครอบคลุมในรายงาน'
              : 'ข้อมูลกระจุกตัวในบางภูมิภาคมากเกินไป ไม่ควรสรุปเป็นตัวแทนระดับประเทศโดยไม่ถ่วงน้ำหนักภูมิภาค',
        strengths: strengths.length ? strengths : ['สามารถตรวจสอบสัดส่วนข้อมูลแยกตามภูมิภาคได้ทันที'],
        weaknesses: weaknesses.length ? weaknesses : ['ไม่พบความไม่สมดุลเชิงพื้นที่'],
        formula: 'H = -Σ pₖ·log₂(pₖ),   H_norm = H / log₂(6) ∈ [0, 1]',
        formulaPlainThai: 'วัดความกระจายตัวของสัดส่วนข้อมูลใน 6 ภูมิภาคของไทย: ยิ่งใกล้ 1.0 ยิ่งสมดุลทั่วประเทศ • ยิ่งใกล้ 0 ยิ่งกระจุกอยู่ภาคเดียว',
        howToReadChart: [
          'แท่งสีฟ้า = สัดส่วนข้อมูลจริงของแต่ละภูมิภาค (%) • เส้นประสีเขียวแนวนอน = เกณฑ์สมดุลเฉลี่ย 6 ภูมิภาค (~16.7%)',
          'หากแท่งใดสูงโด่งเกินเส้นประมากและภาคอื่นแทบเป็น 0 = ข้อมูลกระจุกตัว (Sampling Bias)'
        ],
        howToApply: [
          'ใช้ประเมินก่อนสรุปผล "ระดับประเทศ" เพื่อป้องกันไม่ให้ข้อมูลจากเพียง 1–2 ภาคเป็นตัวแทนทั้งประเทศ',
          'ใช้ร่วมกับ Inner-Join Rate ในด่านที่ 3 เพื่อตรวจว่าเมื่อจับคู่ Synergy แล้วจังหวัดหายไปภาคไหนบ้าง'
        ]
      };
    }
  }
}
