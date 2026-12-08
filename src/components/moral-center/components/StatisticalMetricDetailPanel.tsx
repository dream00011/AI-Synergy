import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ReferenceArea,
  Cell,
  Legend
} from 'recharts';
import {
  X,
  CheckCircle2,
  AlertTriangle,
  Calculator,
  Eye,
  Compass,
  ShieldCheck,
  TrendingUp
} from 'lucide-react';
import type {
  NumericColumnProfile,
  SpatialEntropyReport
} from '../data/dataQualityProfiler';
import {
  type StatisticalMetricKey,
  buildMetricDetailInsight,
  buildNormalComparisonSeries,
  buildQuartileBreakdown,
  buildSdCoverageSummary,
  getStatusVisual,
  resolveMetricDataPoints
} from '../data/statisticalMetricInsights';

export interface StatisticalMetricDetailPanelProps {
  metricKey: StatisticalMetricKey;
  colProfile: NumericColumnProfile;
  spatialBalance: SpatialEntropyReport;
  onSelectMetric: (key: StatisticalMetricKey) => void;
  onClose: () => void;
}

const METRIC_SWITCH_TABS: Array<{ key: StatisticalMetricKey; label: string }> = [
  { key: 'mean', label: 'Mean' },
  { key: 'median', label: 'Median' },
  { key: 'sd', label: 'SD / IQR' },
  { key: 'cv', label: 'CV%' },
  { key: 'skewness', label: 'Skewness' },
  { key: 'kurtosis', label: 'Kurtosis' },
  { key: 'minmax', label: 'Min–Max' },
  { key: 'outliers', label: 'Outliers' },
  { key: 'entropy', label: 'Entropy พื้นที่' }
];

const shortLabel = (s: string, maxLen = 14) =>
  s.length > maxLen ? `${s.slice(0, maxLen - 1)}…` : s;

export const StatisticalMetricDetailPanel: React.FC<StatisticalMetricDetailPanelProps> = ({
  metricKey,
  colProfile,
  spatialBalance,
  onSelectMetric,
  onClose
}) => {
  const insight = useMemo(
    () => buildMetricDetailInsight(metricKey, colProfile, spatialBalance),
    [metricKey, colProfile, spatialBalance]
  );

  const statusVis = getStatusVisual(insight.status);
  const points = useMemo(() => resolveMetricDataPoints(colProfile), [colProfile]);
  const normalSeries = useMemo(() => buildNormalComparisonSeries(colProfile), [colProfile]);
  const sdCoverage = useMemo(() => buildSdCoverageSummary(colProfile), [colProfile]);
  const quartiles = useMemo(() => buildQuartileBreakdown(colProfile), [colProfile]);

  const sortedPoints = useMemo(() => {
    const arr = [...points].sort((a, b) => a.value - b.value);
    if (arr.length <= 40) return arr;
    // Sample evenly up to 40 while preserving first (min) and last (max)
    const out = [arr[0]];
    const step = (arr.length - 1) / 39;
    for (let i = 1; i < 39; i++) {
      out.push(arr[Math.round(i * step)]);
    }
    out.push(arr[arr.length - 1]);
    return out;
  }, [points]);

  const rowChartPoints = useMemo(() => {
    if (points.length <= 36) return points;
    // Preserve all outliers + evenly sampled rows up to 36 bars for crisp visual reading
    const keep = new Set<number>();
    points.forEach((p, idx) => {
      if (p.isOutlier) keep.add(idx);
    });
    const slots = Math.max(0, 36 - keep.size);
    const step = slots > 0 ? points.length / slots : points.length;
    for (let i = 0; i < slots; i++) {
      keep.add(Math.min(points.length - 1, Math.floor(i * step)));
    }
    return Array.from(keep)
      .sort((a, b) => a - b)
      .map((i) => points[i]);
  }, [points]);

  const renderTailoredChart = () => {
    switch (metricKey) {
      /* 1. MEAN: Row values vs Mean Reference Line */
      case 'mean': {
        const data = rowChartPoints.map((p, idx) => ({
          name: shortLabel(p.areaLabel || `#${idx + 1}`, 12),
          fullName: p.areaLabel || `แถว #${p.rowIndex + 1}`,
          value: p.value,
          diffFromMean: Number((p.value - colProfile.mean).toFixed(2))
        }));
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
              <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a' }}>
                กราฟเปรียบเทียบค่าจริงรายรายการกับเส้นค่าเฉลี่ย (Mean = {colProfile.mean.toLocaleString()})
              </div>
              <div style={{ display: 'flex', gap: '10px', fontSize: '11.5px', fontWeight: 700 }}>
                <span style={{ color: '#059669' }}>■ สูงกว่า Mean</span>
                <span style={{ color: '#f59e0b' }}>■ ต่ำกว่า Mean</span>
                <span style={{ color: '#0284c7' }}>--- Mean ({colProfile.mean})</span>
              </div>
            </div>
            <div style={{ width: '100%', height: 235 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} margin={{ top: 14, right: 16, left: 0, bottom: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 10.5, fill: '#475569' }} angle={-22} textAnchor="end" interval={0} />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip
                    formatter={(val: any, _n: any, item: any) => {
                      const d = item?.payload?.diffFromMean ?? 0;
                      const sign = d >= 0 ? '+' : '';
                      return [`${Number(val).toLocaleString()} (ห่างจาก Mean ${sign}${d})`, item?.payload?.fullName || 'ค่า'];
                    }}
                    contentStyle={{ borderRadius: '9px', fontFamily: "'Kanit', sans-serif", fontSize: '12.5px' }}
                  />
                  <ReferenceLine
                    y={colProfile.mean}
                    stroke="#0284c7"
                    strokeWidth={2.5}
                    strokeDasharray="6 3"
                    label={{ value: `Mean ${colProfile.mean}`, position: 'insideTopRight', fill: '#0369a1', fontSize: 11, fontWeight: 800 }}
                  />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                    {data.map((entry, idx) => (
                      <Cell key={idx} fill={entry.value >= colProfile.mean ? '#10b981' : '#f59e0b'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        );
      }

      /* 2. MEDIAN: Precision Box-and-Whisker Strip + 4 Quartile Buckets */
      case 'median': {
        const span = Math.max(colProfile.max - colProfile.min, 1e-6);
        const pctOf = (v: number) => Math.max(0, Math.min(100, ((v - colProfile.min) / span) * 100));
        const q1Pct = pctOf(colProfile.q1);
        const medPct = pctOf(colProfile.median);
        const q3Pct = pctOf(colProfile.q3);
        const meanPct = pctOf(colProfile.mean);

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a' }}>
              แผนภาพกล่องควอร์ไทล์ (Box Plot: Min → Q1 → Median → Q3 → Max) เทียบตำแหน่ง Mean
            </div>

            {/* Precision HTML Box-and-Whisker Diagram */}
            <div
              style={{
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: '11px',
                padding: '18px 20px 14px'
              }}
            >
              <div style={{ position: 'relative', height: '58px', margin: '8px 6px' }}>
                {/* Whisker line Min -> Max */}
                <div
                  style={{
                    position: 'absolute',
                    top: '27px',
                    left: '0%',
                    width: '100%',
                    height: '3px',
                    background: '#94a3b8',
                    borderRadius: '2px'
                  }}
                />
                {/* Min tick */}
                <div style={{ position: 'absolute', top: '16px', left: '0%', width: '3px', height: '24px', background: '#64748b' }} />
                {/* Max tick */}
                <div style={{ position: 'absolute', top: '16px', right: '0%', width: '3px', height: '24px', background: '#64748b' }} />

                {/* IQR Box (Q1 to Q3) */}
                <div
                  style={{
                    position: 'absolute',
                    top: '10px',
                    left: `${q1Pct}%`,
                    width: `${Math.max(2, q3Pct - q1Pct)}%`,
                    height: '36px',
                    background: 'linear-gradient(135deg, rgba(16,185,129,0.22) 0%, rgba(2,132,199,0.22) 100%)',
                    border: '2px solid #059669',
                    borderRadius: '6px'
                  }}
                />

                {/* Median vertical bar */}
                <div
                  title={`Median = ${colProfile.median}`}
                  style={{
                    position: 'absolute',
                    top: '6px',
                    left: `${medPct}%`,
                    width: '4px',
                    height: '44px',
                    background: '#047857',
                    borderRadius: '2px',
                    transform: 'translateX(-50%)',
                    zIndex: 3
                  }}
                />

                {/* Mean diamond marker */}
                <div
                  title={`Mean = ${colProfile.mean}`}
                  style={{
                    position: 'absolute',
                    top: '21px',
                    left: `${meanPct}%`,
                    width: '14px',
                    height: '14px',
                    background: '#0284c7',
                    border: '2px solid #ffffff',
                    boxShadow: '0 0 0 1.5px #0284c7',
                    transform: 'translateX(-50%) rotate(45deg)',
                    zIndex: 4
                  }}
                />
              </div>

              {/* Labels row */}
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', fontSize: '12px', fontWeight: 700, marginTop: '6px' }}>
                <span style={{ color: '#475569' }}>Min: {colProfile.min.toLocaleString()}</span>
                <span style={{ color: '#047857' }}>Q1: {colProfile.q1.toLocaleString()}</span>
                <span style={{ color: '#047857', background: '#d1fae5', padding: '1px 8px', borderRadius: '6px' }}>
                  ▮ Median: {colProfile.median.toLocaleString()}
                </span>
                <span style={{ color: '#0284c7', background: '#e0f2fe', padding: '1px 8px', borderRadius: '6px' }}>
                  ◆ Mean: {colProfile.mean.toLocaleString()}
                </span>
                <span style={{ color: '#0369a1' }}>Q3: {colProfile.q3.toLocaleString()}</span>
                <span style={{ color: '#475569' }}>Max: {colProfile.max.toLocaleString()}</span>
              </div>
            </div>

            {/* 4 Quartile Buckets BarChart */}
            <div style={{ width: '100%', height: 155 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={quartiles} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: '#334155' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} allowDecimals={false} />
                  <Tooltip
                    formatter={(val: any, _n: any, item: any) => [
                      `${val} แถว (${item?.payload?.pct || 0}%) • ช่วง ${item?.payload?.rangeLabel}`,
                      'จำนวนรายการ'
                    ]}
                    contentStyle={{ borderRadius: '9px', fontFamily: "'Kanit', sans-serif", fontSize: '12.5px' }}
                  />
                  <Bar dataKey="count" radius={[5, 5, 0, 0]}>
                    {quartiles.map((q, idx) => (
                      <Cell key={idx} fill={q.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        );
      }

      /* 3. SD: Data Points Overlaid on Mean ± 1 SD and Mean ± 2 SD Bands */
      case 'sd': {
        const data = rowChartPoints.map((p, idx) => {
          const in1Sd = p.value >= sdCoverage.lower1Sd && p.value <= sdCoverage.upper1Sd;
          return {
            name: shortLabel(p.areaLabel || `#${idx + 1}`, 12),
            fullName: p.areaLabel || `แถว #${p.rowIndex + 1}`,
            value: p.value,
            in1Sd
          };
        });
        const yMin = Math.floor(Math.min(colProfile.min, sdCoverage.lower1Sd) * 0.95);
        const yMax = Math.ceil(Math.max(colProfile.max, sdCoverage.upper1Sd) * 1.05);

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
              <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a' }}>
                ช่วงการกระจายตัว Mean ± 1 SD (จริง {sdCoverage.within1SdPct}% vs ปกติ ~68%)
              </div>
              <div style={{ display: 'flex', gap: '10px', fontSize: '11.5px', fontWeight: 700 }}>
                <span style={{ color: '#4f46e5' }}>■ ในช่วง ±1 SD [{sdCoverage.lower1Sd}..{sdCoverage.upper1Sd}]</span>
                <span style={{ color: '#f97316' }}>■ นอก ±1 SD</span>
              </div>
            </div>
            <div style={{ width: '100%', height: 235 }}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={data} margin={{ top: 14, right: 16, left: 0, bottom: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 10.5, fill: '#475569' }} angle={-22} textAnchor="end" interval={0} />
                  <YAxis domain={[yMin, yMax]} tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip
                    formatter={(val: any, _n: any, item: any) => [
                      `${Number(val).toLocaleString()} (${item?.payload?.in1Sd ? 'อยู่ใน ±1 SD' : 'นอก ±1 SD'})`,
                      item?.payload?.fullName || 'ค่า'
                    ]}
                    contentStyle={{ borderRadius: '9px', fontFamily: "'Kanit', sans-serif", fontSize: '12.5px' }}
                  />
                  <ReferenceArea
                    y1={Math.max(yMin, sdCoverage.lower2Sd)}
                    y2={Math.min(yMax, sdCoverage.upper2Sd)}
                    fill="#e0e7ff"
                    fillOpacity={0.35}
                  />
                  <ReferenceArea
                    y1={Math.max(yMin, sdCoverage.lower1Sd)}
                    y2={Math.min(yMax, sdCoverage.upper1Sd)}
                    fill="#818cf8"
                    fillOpacity={0.22}
                  />
                  <ReferenceLine
                    y={colProfile.mean}
                    stroke="#4338ca"
                    strokeWidth={2}
                    strokeDasharray="5 3"
                    label={{ value: `Mean ${colProfile.mean}`, position: 'insideTopRight', fill: '#4338ca', fontSize: 11, fontWeight: 800 }}
                  />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                    {data.map((entry, idx) => (
                      <Cell key={idx} fill={entry.in1Sd ? '#4f46e5' : '#f97316'} />
                    ))}
                  </Bar>
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        );
      }

      /* 4. CV: Volatility Zone Gauge + SD vs Mean Ratio Comparison */
      case 'cv': {
        const clampedPos = Math.min(100, Math.max(0, (colProfile.cv / 75) * 100));
        const ratioData = [
          { metric: 'ค่าเฉลี่ย (|Mean|)', value: Number(Math.abs(colProfile.mean).toFixed(2)), fill: '#0284c7' },
          { metric: 'ส่วนเบี่ยงเบน (SD)', value: colProfile.sd, fill: colProfile.cv > 35 ? '#d97706' : '#0f766e' },
          { metric: 'ช่วงกลาง (IQR)', value: colProfile.iqr, fill: '#6366f1' }
        ];

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a' }}>
              มาตรวัดระดับการแกว่งตัว (CV = {colProfile.cv}%) และสัดส่วน SD เทียบ Mean
            </div>

            {/* CV Zone Gauge */}
            <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '11px', padding: '14px 16px' }}>
              <div style={{ position: 'relative', height: '28px', borderRadius: '999px', overflow: 'hidden', display: 'flex' }}>
                <div style={{ width: '20%', background: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '10.5px', fontWeight: 800 }}>
                  &lt;15% ดีมาก
                </div>
                <div style={{ width: '26.7%', background: '#0ea5e9', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '10.5px', fontWeight: 800 }}>
                  15–35% ปานกลาง
                </div>
                <div style={{ width: '20%', background: '#f59e0b', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '10.5px', fontWeight: 800 }}>
                  35–50% สูง
                </div>
                <div style={{ width: '33.3%', background: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '10.5px', fontWeight: 800 }}>
                  &gt;50% แกว่งสูงมาก
                </div>
              </div>
              {/* Marker Pin */}
              <div style={{ position: 'relative', height: '26px', marginTop: '4px' }}>
                <div
                  style={{
                    position: 'absolute',
                    left: `${clampedPos}%`,
                    transform: 'translateX(-50%)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center'
                  }}
                >
                  <div style={{ width: 0, height: 0, borderLeft: '6px solid transparent', borderRight: '6px solid transparent', borderBottom: '8px solid #0f172a' }} />
                  <span style={{ fontSize: '11.5px', fontWeight: 800, background: '#0f172a', color: '#ffffff', padding: '1px 8px', borderRadius: '6px', whiteSpace: 'nowrap' }}>
                    ค่าจริง CV = {colProfile.cv}%
                  </span>
                </div>
              </div>
            </div>

            {/* Ratio Comparison Chart */}
            <div style={{ width: '100%', height: 155 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ratioData} layout="vertical" margin={{ top: 4, right: 24, left: 20, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis type="category" dataKey="metric" width={125} tick={{ fontSize: 12, fill: '#1e293b', fontWeight: 700 }} />
                  <Tooltip
                    formatter={(val: any) => [Number(val).toLocaleString(), 'ค่าที่วัดได้']}
                    contentStyle={{ borderRadius: '9px', fontFamily: "'Kanit', sans-serif", fontSize: '12.5px' }}
                  />
                  <Bar dataKey="value" radius={[0, 6, 6, 0]} barSize={24}>
                    {ratioData.map((r, i) => (
                      <Cell key={i} fill={r.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        );
      }

      /* 5. SKEWNESS: Actual Histogram + Theoretical Normal Bell Curve Overlay + Mean vs Median */
      case 'skewness': {
        const meanBinLabel = colProfile.histogramBins.find(
          (b) => colProfile.mean >= b.min && colProfile.mean <= b.max
        )?.label;
        const medianBinLabel = colProfile.histogramBins.find(
          (b) => colProfile.median >= b.min && colProfile.median <= b.max
        )?.label;

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
              <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a' }}>
                Histogram ข้อมูลจริงซ้อนเส้นโค้งปกติอ้างอิง (Skew = {colProfile.skewness})
              </div>
              <div style={{ display: 'flex', gap: '10px', fontSize: '11.5px', fontWeight: 700 }}>
                <span style={{ color: '#0284c7' }}>■ ข้อมูลจริง</span>
                <span style={{ color: '#ea580c' }}>━━ โค้งปกติอ้างอิง</span>
                <span style={{ color: '#059669' }}>┆ Median ({colProfile.median})</span>
              </div>
            </div>
            <div style={{ width: '100%', height: 235 }}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={normalSeries} margin={{ top: 14, right: 16, left: 0, bottom: 26 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: '#475569' }} angle={-18} textAnchor="end" interval={0} />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} allowDecimals={false} />
                  <Tooltip
                    formatter={(val: any, name: any) => [
                      name === 'actualCount' ? `${val} แถว` : `${val} แถว (คาดหวังตามโค้งปกติ)`,
                      name === 'actualCount' ? 'ความถี่ข้อมูลจริง' : 'โค้งปกติอ้างอิง'
                    ]}
                    contentStyle={{ borderRadius: '9px', fontFamily: "'Kanit', sans-serif", fontSize: '12.5px' }}
                  />
                  <Bar dataKey="actualCount" name="actualCount" radius={[5, 5, 0, 0]}>
                    {normalSeries.map((b, i) => (
                      <Cell key={i} fill={b.isOutsideFence ? '#ef4444' : '#0284c7'} fillOpacity={0.85} />
                    ))}
                  </Bar>
                  <Line
                    type="monotone"
                    dataKey="normalExpectedCount"
                    name="normalExpectedCount"
                    stroke="#ea580c"
                    strokeWidth={2.5}
                    strokeDasharray="6 3"
                    dot={{ r: 3, fill: '#ea580c' }}
                  />
                  {meanBinLabel && (
                    <ReferenceLine
                      x={meanBinLabel}
                      stroke="#1d4ed8"
                      strokeWidth={2}
                      label={{ value: 'Mean', position: 'top', fill: '#1d4ed8', fontSize: 10.5, fontWeight: 800 }}
                    />
                  )}
                  {medianBinLabel && medianBinLabel !== meanBinLabel && (
                    <ReferenceLine
                      x={medianBinLabel}
                      stroke="#059669"
                      strokeWidth={2}
                      strokeDasharray="4 3"
                      label={{ value: 'Median', position: 'insideTop', fill: '#047857', fontSize: 10.5, fontWeight: 800 }}
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        );
      }

      /* 6. KURTOSIS: Actual Density % Area vs Standard Normal Reference Curve % */
      case 'kurtosis': {
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
              <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a' }}>
                เทียบความโด่ง/ความแบนของข้อมูลจริง (%) กับโค้งปกติมาตรฐาน (Kurtosis = {colProfile.kurtosis})
              </div>
              <div style={{ display: 'flex', gap: '10px', fontSize: '11.5px', fontWeight: 700 }}>
                <span style={{ color: '#6366f1' }}>■ ความหนาแน่นจริง (%)</span>
                <span style={{ color: '#ea580c' }}>--- โค้งปกติ (Kurtosis = 0)</span>
              </div>
            </div>
            <div style={{ width: '100%', height: 235 }}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={normalSeries} margin={{ top: 14, right: 16, left: 0, bottom: 26 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: '#475569' }} angle={-18} textAnchor="end" interval={0} />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} unit="%" />
                  <Tooltip
                    formatter={(val: any, name: any) => [
                      `${val}%`,
                      String(name || '')
                    ]}
                    contentStyle={{ borderRadius: '9px', fontFamily: "'Kanit', sans-serif", fontSize: '12.5px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11.5px' }} />
                  <Area
                    type="monotone"
                    dataKey="actualPct"
                    name="สัดส่วนข้อมูลจริง (%)"
                    stroke="#4f46e5"
                    strokeWidth={2.5}
                    fill="#818cf8"
                    fillOpacity={0.32}
                  />
                  <Line
                    type="monotone"
                    dataKey="normalExpectedPct"
                    name="โค้งปกติอ้างอิง (%)"
                    stroke="#ea580c"
                    strokeWidth={2.5}
                    strokeDasharray="6 3"
                    dot={{ r: 3, fill: '#ea580c' }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        );
      }

      /* 7. MIN-MAX: Sorted Rank Chart + Completeness Bar */
      case 'minmax': {
        const data = sortedPoints.map((p, idx) => ({
          rank: `#${idx + 1}`,
          name: shortLabel(p.areaLabel || `#${idx + 1}`, 12),
          fullName: p.areaLabel || `แถว #${p.rowIndex + 1}`,
          value: p.value,
          isMin: idx === 0,
          isMax: idx === sortedPoints.length - 1
        }));

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
              <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a' }}>
                กราฟเรียงลำดับค่าจากต่ำสุดไปสูงสุด (Min {colProfile.min.toLocaleString()} → Max {colProfile.max.toLocaleString()})
              </div>
              <span style={{ fontSize: '12px', fontWeight: 800, color: colProfile.completenessPct >= 95 ? '#047857' : '#b45309' }}>
                ครบถ้วน {colProfile.completenessPct}% ({colProfile.count} มีค่า / {colProfile.missingCount} ว่าง)
              </span>
            </div>

            {/* Completeness Progress Bar */}
            <div style={{ width: '100%', height: '8px', borderRadius: '999px', background: '#e2e8f0', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${Math.min(100, colProfile.completenessPct)}%`,
                  height: '100%',
                  background: colProfile.completenessPct >= 95 ? '#10b981' : colProfile.completenessPct >= 80 ? '#f59e0b' : '#ef4444'
                }}
              />
            </div>

            <div style={{ width: '100%', height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} margin={{ top: 12, right: 16, left: 0, bottom: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 10.5, fill: '#475569' }} angle={-22} textAnchor="end" interval={0} />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip
                    formatter={(val: any, _n: any, item: any) => [
                      `${Number(val).toLocaleString()}`,
                      item?.payload?.fullName || 'ค่า'
                    ]}
                    contentStyle={{ borderRadius: '9px', fontFamily: "'Kanit', sans-serif", fontSize: '12.5px' }}
                  />
                  <ReferenceLine
                    y={colProfile.median}
                    stroke="#059669"
                    strokeWidth={2}
                    strokeDasharray="4 3"
                    label={{ value: `Median ${colProfile.median}`, position: 'insideTopLeft', fill: '#047857', fontSize: 11, fontWeight: 800 }}
                  />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                    {data.map((entry, idx) => (
                      <Cell
                        key={idx}
                        fill={entry.isMin ? '#f59e0b' : entry.isMax ? '#1d4ed8' : '#38bdf8'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        );
      }

      /* 8. OUTLIERS: Values vs Lower & Upper IQR Fences */
      case 'outliers': {
        const data = rowChartPoints.map((p, idx) => ({
          name: shortLabel(p.areaLabel || `#${idx + 1}`, 12),
          fullName: p.areaLabel || `แถว #${p.rowIndex + 1}`,
          value: p.value,
          isOutlier: p.isOutlier,
          zScore: p.zScore
        }));
        const yMin = Math.floor(Math.min(colProfile.min, colProfile.lowerFence) * (colProfile.lowerFence < 0 ? 1.05 : 0.92));
        const yMax = Math.ceil(Math.max(colProfile.max, colProfile.upperFence) * 1.08);

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
              <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a' }}>
                กราฟตรวจจับค่าผิดปกติเทียบขอบเขต IQR [{colProfile.lowerFence} , {colProfile.upperFence}]
              </div>
              <div style={{ display: 'flex', gap: '10px', fontSize: '11.5px', fontWeight: 700 }}>
                <span style={{ color: '#0284c7' }}>■ อยู่ในขอบปกติ</span>
                <span style={{ color: '#ef4444' }}>■ Outlier ({colProfile.outliers.length})</span>
                <span style={{ color: '#dc2626' }}>--- รั้ว IQR บน/ล่าง</span>
              </div>
            </div>
            <div style={{ width: '100%', height: 235 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} margin={{ top: 14, right: 16, left: 0, bottom: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 10.5, fill: '#475569' }} angle={-22} textAnchor="end" interval={0} />
                  <YAxis domain={[yMin, yMax]} tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip
                    formatter={(val: any, _n: any, item: any) => [
                      `${Number(val).toLocaleString()} (M-Z = ${item?.payload?.zScore ?? 0}${item?.payload?.isOutlier ? ' • OUTLIER' : ''})`,
                      item?.payload?.fullName || 'ค่า'
                    ]}
                    contentStyle={{ borderRadius: '9px', fontFamily: "'Kanit', sans-serif", fontSize: '12.5px' }}
                  />
                  <ReferenceLine
                    y={colProfile.upperFence}
                    stroke="#dc2626"
                    strokeWidth={2}
                    strokeDasharray="6 3"
                    label={{ value: `Upper Fence (${colProfile.upperFence})`, position: 'insideTopRight', fill: '#b91c1c', fontSize: 10.5, fontWeight: 800 }}
                  />
                  <ReferenceLine
                    y={colProfile.lowerFence}
                    stroke="#dc2626"
                    strokeWidth={2}
                    strokeDasharray="6 3"
                    label={{ value: `Lower Fence (${colProfile.lowerFence})`, position: 'insideBottomRight', fill: '#b91c1c', fontSize: 10.5, fontWeight: 800 }}
                  />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                    {data.map((entry, idx) => (
                      <Cell key={idx} fill={entry.isOutlier ? '#ef4444' : '#0284c7'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        );
      }

      /* 9. ENTROPY: 6-Region Share % vs Ideal Uniform 16.7% Line */
      case 'entropy': {
        const regionData = spatialBalance.regionBreakdown.map((rb) => ({
          region: rb.region,
          pct: rb.pct,
          count: rb.count
        }));

        if (regionData.length === 0) {
          return (
            <div style={{ padding: '28px', textAlign: 'center', color: '#64748b', background: '#ffffff', borderRadius: '10px', border: '1px dashed #cbd5e1', fontSize: '13.5px' }}>
              ชุดข้อมูลนี้ไม่มีคอลัมน์รายจังหวัด จึงไม่แสดงกราฟสัดส่วน 6 ภูมิภาค
            </div>
          );
        }

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
              <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a' }}>
                สัดส่วนข้อมูลแยกตาม 6 ภูมิภาค เทียบเกณฑ์สมดุลอุดมคติ (~16.7% ต่อภาค)
              </div>
              <span style={{ fontSize: '12px', fontWeight: 700, color: '#047857' }}>
                ครอบคลุม {spatialBalance.uniqueProvincesCount}/77 จังหวัด • H_norm = {spatialBalance.normalizedEntropy}
              </span>
            </div>
            <div style={{ width: '100%', height: 235 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={regionData} margin={{ top: 14, right: 16, left: 0, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="region" tick={{ fontSize: 11, fill: '#334155', fontWeight: 700 }} />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} unit="%" />
                  <Tooltip
                    formatter={(val: any, _n: any, item: any) => [
                      `${val}% (${item?.payload?.count || 0} แถว)`,
                      'สัดส่วนภูมิภาค'
                    ]}
                    contentStyle={{ borderRadius: '9px', fontFamily: "'Kanit', sans-serif", fontSize: '12.5px' }}
                  />
                  <ReferenceLine
                    y={16.7}
                    stroke="#059669"
                    strokeWidth={2}
                    strokeDasharray="5 3"
                    label={{ value: 'สมดุลเฉลี่ย 16.7%', position: 'insideTopRight', fill: '#047857', fontSize: 11, fontWeight: 800 }}
                  />
                  <Bar dataKey="pct" radius={[5, 5, 0, 0]}>
                    {regionData.map((r, idx) => (
                      <Cell key={idx} fill={r.pct > 35 ? '#f59e0b' : '#0284c7'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        );
      }
    }
  };

  return (
    <div
      style={{
        background: 'linear-gradient(180deg, #f8fafc 0%, #ffffff 100%)',
        border: '2px solid #0284c7',
        borderRadius: '14px',
        padding: '16px 18px',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
        boxShadow: '0 8px 24px rgba(2, 132, 199, 0.12)'
      }}
    >
      {/* Top Bar: Selected Metric Title + Quick Switcher Pills + Close */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <TrendingUp size={18} color="#0284c7" />
            <span style={{ fontSize: '15.5px', fontWeight: 800, color: '#0f172a' }}>
              {insight.fullTitle}
            </span>
            <span
              style={{
                fontSize: '13px',
                fontWeight: 800,
                padding: '2px 10px',
                borderRadius: '999px',
                background: '#e0f2fe',
                color: '#0369a1'
              }}
            >
              ค่าที่วัดได้: {insight.scoreValueText}
            </span>
            <span
              style={{
                fontSize: '12px',
                fontWeight: 800,
                padding: '2px 10px',
                borderRadius: '999px',
                background: statusVis.bg,
                color: statusVis.text,
                border: `1px solid ${statusVis.border}`,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: statusVis.dot }} />
              {insight.statusLabel}
            </span>
          </div>
          <div style={{ fontSize: '12.5px', color: '#64748b' }}>
            คอลัมน์: <strong style={{ color: '#0f172a' }}>{colProfile.columnName}</strong> • สลับดูหัวข้อสถิติอื่นได้ทันทีจากแถบด้านล่าง
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          style={{
            border: '1px solid #cbd5e1',
            background: '#ffffff',
            color: '#475569',
            borderRadius: '8px',
            padding: '5px 10px',
            fontSize: '12px',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            fontFamily: 'inherit'
          }}
        >
          <X size={14} />
          <span>ปิดแผงกราฟ</span>
        </button>
      </div>

      {/* Quick Metric Switcher Strip */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', paddingBottom: '8px', borderBottom: '1px solid #e2e8f0' }}>
        {METRIC_SWITCH_TABS.map((tab) => {
          const isAct = tab.key === metricKey;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onSelectMetric(tab.key)}
              style={{
                padding: '4px 10px',
                borderRadius: '7px',
                border: isAct ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
                background: isAct ? '#0284c7' : '#ffffff',
                color: isAct ? '#ffffff' : '#334155',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                fontFamily: 'inherit'
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Block 0: Tailored Interactive Chart */}
      <div
        style={{
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: '12px',
          padding: '14px 16px'
        }}
      >
        {renderTailoredChart()}
      </div>

      {/* Block 1: Data Usability Verdict ("ข้อมูลนี้นำไปใช้ได้ไหม?") */}
      <div
        style={{
          background: statusVis.bg,
          border: `1.5px solid ${statusVis.border}`,
          borderRadius: '11px',
          padding: '12px 15px',
          display: 'flex',
          alignItems: 'flex-start',
          gap: '10px'
        }}
      >
        <ShieldCheck size={20} color={statusVis.text} style={{ flexShrink: 0, marginTop: '2px' }} />
        <div>
          <div style={{ fontSize: '13.5px', fontWeight: 800, color: statusVis.text, marginBottom: '2px' }}>
            คำตัดสิน: ข้อมูลนี้นำไปใช้ได้ไหม? — {insight.statusLabel}
          </div>
          <div style={{ fontSize: '13px', color: '#1e293b', lineHeight: 1.55 }}>
            {insight.canUseSummary}
          </div>
        </div>
      </div>

      {/* Block 2: Strengths vs Weaknesses (2 Columns) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
        <div
          style={{
            background: '#f0fdf4',
            border: '1px solid #bbf7d0',
            borderRadius: '11px',
            padding: '12px 14px'
          }}
        >
          <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#15803d', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
            <CheckCircle2 size={15} />
            <span>จุดดีของข้อมูลชุดนี้</span>
          </div>
          <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12.5px', color: '#14532d', lineHeight: 1.6 }}>
            {insight.strengths.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>

        <div
          style={{
            background: '#fffbeb',
            border: '1px solid #fde68a',
            borderRadius: '11px',
            padding: '12px 14px'
          }}
        >
          <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#b45309', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
            <AlertTriangle size={15} />
            <span>จุดด้อย / ข้อควรระวัง</span>
          </div>
          <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12.5px', color: '#78350f', lineHeight: 1.6 }}>
            {insight.weaknesses.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Block 3 & 4: Formula + How to Read the Graph + How to Apply */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '12px' }}>
        {/* Formula & How to Read Chart */}
        <div
          style={{
            background: '#f8fafc',
            border: '1px solid #cbd5e1',
            borderRadius: '11px',
            padding: '12px 14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px'
          }}
        >
          <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Calculator size={15} color="#2563eb" />
            <span>สูตรคำนวณ &amp; วิธีอ่านกราฟนี้</span>
          </div>
          <div
            style={{
              fontFamily: 'monospace',
              fontSize: '12.5px',
              background: '#0f172a',
              color: '#fde68a',
              padding: '7px 10px',
              borderRadius: '8px',
              overflowX: 'auto'
            }}
          >
            {insight.formula}
          </div>
          <div style={{ fontSize: '12.5px', color: '#334155', lineHeight: 1.5 }}>
            <strong>ความหมายสูตร:</strong> {insight.formulaPlainThai}
          </div>
          <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#0369a1', display: 'flex', alignItems: 'center', gap: '5px', marginTop: '2px' }}>
            <Eye size={14} />
            <span>วิธีดูกราฟด้านบนทีละจุด:</span>
          </div>
          <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12.5px', color: '#334155', lineHeight: 1.55 }}>
            {insight.howToReadChart.map((tip, i) => (
              <li key={i}>{tip}</li>
            ))}
          </ul>
        </div>

        {/* How to Apply in Overview / Synergy */}
        <div
          style={{
            background: '#eff6ff',
            border: '1px solid #bfdbfe',
            borderRadius: '11px',
            padding: '12px 14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px'
          }}
        >
          <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#1d4ed8', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Compass size={15} />
            <span>สูตรนี้ใช้อธิบายและนำไปใช้ต่ออย่างไร (Dashboard / Synergy)</span>
          </div>
          <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12.5px', color: '#1e3a8a', lineHeight: 1.65 }}>
            {insight.howToApply.map((act, i) => (
              <li key={i}>{act}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
