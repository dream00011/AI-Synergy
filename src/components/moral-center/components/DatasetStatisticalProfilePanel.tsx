import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Cell
} from 'recharts';
import {
  BarChart3,
  AlertTriangle,
  CheckCircle2,
  Info,
  MapPin,
  X,
  Save,
  Sparkles,
  BookOpen,
  ShieldCheck,
  LineChart,
  ChevronUp
} from 'lucide-react';
import type {
  DatasetStatisticalProfile,
  OutlierActionMode
} from '../data/dataQualityProfiler';
import {
  type StatisticalMetricKey,
  buildMetricDetailInsight,
  evaluateOverallColumnUsability,
  getStatusVisual
} from '../data/statisticalMetricInsights';
import { StatisticalMetricDetailPanel } from './StatisticalMetricDetailPanel';

export interface DatasetStatisticalProfilePanelProps {
  profile: DatasetStatisticalProfile;
  outlierActions?: Record<string, Record<number, OutlierActionMode>>;
  onChangeOutlierAction?: (columnName: string, rowIndex: number, action: OutlierActionMode) => void;
  onApplyAndSaveProfile?: () => void | Promise<void>;
  isSavingProfile?: boolean;
  compact?: boolean;
}

const FORMULA_GUIDE_ITEMS = [
  {
    name: '1. ความครบถ้วน (Completeness)',
    formula: 'Completeness = (1 - N_missing / N_total) × 100%',
    howToRead: '≥ 95% ดีมาก • 80–94% ควรเติมค่า • < 80% เสี่ยงอคติสูง',
    purpose: 'ป้องกันข้อมูลขาดช่วงหรือจังหวัดหายไปจากแผนที่'
  },
  {
    name: '2. ค่ากลางและการแกว่งตัว (Mean, Median, SD, CV)',
    formula: 'CV = (SD / Mean) × 100%',
    howToRead: 'CV < 15% เกาะกลุ่มดี • 15–35% กระจายปานกลาง • > 35% แกว่งตัวสูงมาก',
    purpose: 'ดูความเหลื่อมล้ำระหว่างจังหวัด และเช็ค Zero-Variance (ถ้า CV < 0.5% นำไป Synergy ไม่ได้)'
  },
  {
    name: '3. ความเบ้ (Skewness)',
    formula: 'Skew = [n / ((n-1)(n-2))] × Σ((xᵢ - x̄) / s)³',
    howToRead: '|Skew| < 0.5 สมมาตร • 0.5–1.0 เบ้ปานกลาง • > 1.0 เบ้รุนแรง (เช่น กทม. สูงโดด)',
    purpose: 'บอกให้ใช้ Median แทน Mean และเลือกใช้ Spearman ρ แทน Pearson r ตอน Synergy'
  },
  {
    name: '4. ความโด่ง (Excess Kurtosis)',
    formula: 'Kurtosis = (1/n) Σ((xᵢ - x̄) / s)⁴ - 3',
    howToRead: '≈ 0 ปกติ • > 1 ยอดแหลมหางหนัก (มีค่าสุดขั้ว) • < -1 แบนกว้าง (อาจมีหลายกลุ่ม)',
    purpose: 'ตรวจจับโอกาสเกิดจังหวัดสุดขั้วหรือกลุ่มย่อยที่ซ่อนอยู่'
  },
  {
    name: '5. ค่าผิดปกติ (Outliers: IQR & Modified Z-Score)',
    formula: 'IQR = Q3 - Q1 (เกณฑ์ Q1 - 1.5·IQR ถึง Q3 + 1.5·IQR) | Mᵢ = 0.6745(xᵢ - Median) / MAD',
    howToRead: 'หลุดขอบ IQR หรือ |Mᵢ| > 3.5 = Outlier (ถ้าเกิน 3·IQR หรือ |Mᵢ| > 5 = Extreme)',
    purpose: 'แยกแยะว่าข้อมูลคีย์ผิด (ควรแก้/ตัดออก) หรือเป็นพื้นที่พิเศษจริง (ติดป้ายเก็บไว้)'
  },
  {
    name: '6. ความสมดุลเชิงพื้นที่ (Shannon Entropy)',
    formula: 'H = -Σ pₖ log₂(pₖ),  H_norm = H / log₂(6) ∈ [0, 1]',
    howToRead: '≥ 0.80 กระจายสมดุล 6 ภูมิภาค • 0.50–0.79 ปานกลาง • < 0.50 กระจุกตัวบางภาค',
    purpose: 'ป้องกันอคติกลุ่มตัวอย่าง (Sampling Bias) ที่เก็บข้อมูลแค่ไม่กี่ภาค'
  },
  {
    name: '7. การเปลี่ยนโครงสร้างรอบใหม่ (PSI Data Drift)',
    formula: 'PSI = Σ (Actual% - Expected%) × ln(Actual% / Expected%)',
    howToRead: '< 0.10 ปกติ • 0.10–0.24 เริ่มขยับ • ≥ 0.25 การกระจายเปลี่ยนรุนแรง',
    purpose: 'เตือนทันทีเมื่อ API รอบใหม่หรือไฟล์ปีใหม่เปลี่ยนหน่วยวัดหรือโครงสร้างผิดปกติ'
  },
  {
    name: '8. สหสัมพันธ์ Synergy (Pearson r vs Spearman ρ)',
    formula: 'Pearson r (เชิงเส้นข้อมูลสมมาตร) | Spearman ρ (เทียบลำดับข้อมูลเบ้/มี Outlier)',
    howToRead: 'ระบบด่านที่ 3 เลือกสูตรที่เหมาะสมให้อัตโนมัติพร้อมคำนวณ p-value และ Bivariate Outliers',
    purpose: 'ไม่ให้จังหวัดขนาดใหญ่เพียง 1–2 แห่งดึงค่าสหสัมพันธ์ให้หลอกตา'
  }
];

/**
 * ด่านที่ 2: แผงรายงานการกระจายตัวและคุณภาพเชิงสถิติ (Statistical Distribution & Quality Profile)
 * แสดง Histogram, 8 ค่าสถิติหลัก, Shannon Entropy 6 ภูมิภาค, ตารางจัดการ Outliers 3 โหมด และคู่มือสูตรคำนวณ
 */
export const DatasetStatisticalProfilePanel: React.FC<DatasetStatisticalProfilePanelProps> = ({
  profile,
  outlierActions,
  onChangeOutlierAction,
  onApplyAndSaveProfile,
  isSavingProfile = false,
  compact = false
}) => {
  const [selectedCol, setSelectedCol] = useState<string>(profile.primaryMetricColumn || profile.numericProfiles[0]?.columnName || '');
  const [selectedMetric, setSelectedMetric] = useState<StatisticalMetricKey | null>(null);
  const [showFormulaModal, setShowFormulaModal] = useState<boolean>(false);
  const detailPanelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSelectedCol(profile.primaryMetricColumn || profile.numericProfiles[0]?.columnName || '');
    setSelectedMetric(null);
  }, [profile.datasetName, profile.primaryMetricColumn]);

  const activeColProfile = useMemo(() => {
    return (
      profile.numericProfiles.find((p) => p.columnName === selectedCol) ||
      profile.numericProfiles[0] ||
      null
    );
  }, [profile.numericProfiles, selectedCol]);

  const overallVerdict = useMemo(() => {
    if (!activeColProfile) return null;
    return evaluateOverallColumnUsability(activeColProfile, profile.spatialBalance);
  }, [activeColProfile, profile.spatialBalance]);

  const metricStatuses = useMemo(() => {
    if (!activeColProfile) return {} as Record<StatisticalMetricKey, ReturnType<typeof getStatusVisual>>;
    const keys: StatisticalMetricKey[] = ['mean', 'median', 'sd', 'cv', 'skewness', 'kurtosis', 'minmax', 'outliers', 'entropy'];
    const map = {} as Record<StatisticalMetricKey, ReturnType<typeof getStatusVisual>>;
    for (const k of keys) {
      map[k] = getStatusVisual(buildMetricDetailInsight(k, activeColProfile, profile.spatialBalance).status);
    }
    return map;
  }, [activeColProfile, profile.spatialBalance]);

  const handleToggleMetric = (key: StatisticalMetricKey, shouldScroll = false) => {
    setSelectedMetric((prev) => {
      const next = prev === key ? null : key;
      if (next && shouldScroll) {
        setTimeout(() => {
          detailPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 60);
      }
      return next;
    });
  };

  const effectiveActionFor = (colName: string, rowIndex: number, fallback: OutlierActionMode): OutlierActionMode => {
    return outlierActions?.[colName]?.[rowIndex] || profile.outlierActionsByColumn?.[colName]?.[rowIndex] || fallback;
  };

  return (
    <div
      style={{
        background: '#ffffff',
        borderRadius: '16px',
        border: '1.5px solid #bae6fd',
        padding: compact ? '16px 18px' : '20px 22px',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        fontFamily: "'Kanit', sans-serif",
        boxShadow: '0 4px 16px rgba(2, 132, 199, 0.07)'
      }}
    >
      {/* Top Header + Column Switcher + Formula Guide Button */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '11px',
              background: 'linear-gradient(135deg, #0284c7 0%, #4f46e5 100%)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            <BarChart3 size={20} />
          </div>
          <div>
            <div style={{ fontSize: '16.5px', fontWeight: 800, color: '#0f172a' }}>
              การกระจายตัวและคุณภาพเชิงสถิติ (Statistical Distribution Profile)
            </div>
            <div style={{ fontSize: '13px', color: '#475569' }}>
              ชุดข้อมูล: <strong>{profile.datasetName}</strong> • {profile.totalRows.toLocaleString()} แถว • {profile.numericProfiles.length} คอลัมน์ตัวชี้วัดตัวเลข
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {profile.numericProfiles.length > 0 && (
            <select
              aria-label="เลือกคอลัมน์ตัวเลขสำหรับดูการกระจายตัว"
              value={activeColProfile?.columnName || ''}
              onChange={(e) => setSelectedCol(e.target.value)}
              style={{
                padding: '8px 12px',
                borderRadius: '9px',
                border: '1.5px solid #0284c7',
                background: '#f0f9ff',
                color: '#0369a1',
                fontSize: '13.5px',
                fontWeight: 800,
                cursor: 'pointer',
                fontFamily: 'inherit'
              }}
            >
              {profile.numericProfiles.map((np) => (
                <option key={np.columnName} value={np.columnName}>
                  📊 {np.columnName} (Skew {np.skewness} • Outliers {np.outliers.length})
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => setShowFormulaModal(true)}
            style={{
              padding: '8px 13px',
              borderRadius: '9px',
              border: '1px solid #cbd5e1',
              background: '#f8fafc',
              color: '#1e293b',
              fontSize: '13px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontFamily: 'inherit'
            }}
          >
            <BookOpen size={15} color="#2563eb" />
            <span>ดูสูตรและวิธีอ่านค่า</span>
          </button>

          {onApplyAndSaveProfile && (
            <button
              type="button"
              disabled={isSavingProfile}
              onClick={onApplyAndSaveProfile}
              style={{
                padding: '8px 14px',
                borderRadius: '9px',
                border: 'none',
                background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
                color: '#ffffff',
                fontSize: '13px',
                fontWeight: 800,
                cursor: isSavingProfile ? 'wait' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontFamily: 'inherit'
              }}
            >
              <Save size={14} />
              <span>{isSavingProfile ? 'กำลังบันทึก...' : 'บันทึก Profile ลง DB-MDC'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Content: Histogram + 8 Stats Cards */}
      {!activeColProfile ? (
        <div style={{ padding: '20px', borderRadius: '12px', background: '#f8fafc', color: '#64748b', textAlign: 'center', fontSize: '14px' }}>
          ไม่พบคอลัมน์ตัวเลขที่เพียงพอสำหรับสร้างกราฟการกระจายตัวในชุดข้อมูลนี้
        </div>
      ) : (
        <>
          {/* Smart Alerts for Active Column */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <span
              style={{
                fontSize: '13px',
                fontWeight: 700,
                padding: '4px 12px',
                borderRadius: '999px',
                background:
                  activeColProfile.skewnessStatus === 'symmetric'
                    ? '#d1fae5'
                    : activeColProfile.skewnessStatus === 'moderate'
                      ? '#fef3c7'
                      : '#fee2e2',
                color:
                  activeColProfile.skewnessStatus === 'symmetric'
                    ? '#047857'
                    : activeColProfile.skewnessStatus === 'moderate'
                      ? '#b45309'
                      : '#b91c1c'
              }}
            >
              {activeColProfile.skewnessLabel} (Skew = {activeColProfile.skewness})
            </span>

            <span
              style={{
                fontSize: '13px',
                fontWeight: 700,
                padding: '4px 12px',
                borderRadius: '999px',
                background: '#eff6ff',
                color: '#1d4ed8'
              }}
            >
              <Sparkles size={12} style={{ display: 'inline', marginRight: 4 }} />
              ค่ากลางแนะนำ: {activeColProfile.recommendedCenter === 'median' ? `Median (${activeColProfile.median.toLocaleString()})` : `Mean (${activeColProfile.mean.toLocaleString()})`}
            </span>

            {activeColProfile.isZeroVariance && (
              <span style={{ fontSize: '13px', fontWeight: 700, padding: '4px 12px', borderRadius: '999px', background: '#fef2f2', color: '#dc2626' }}>
                ⚠️ Zero-Variance: ค่าแทบไม่ต่างกันเลย ไม่เหมาะใช้หาความสัมพันธ์ Synergy
              </span>
            )}

            {activeColProfile.isLikelyRawCount && (
              <span style={{ fontSize: '13px', fontWeight: 700, padding: '4px 12px', borderRadius: '999px', background: '#fffbeb', color: '#b45309' }}>
                ⚠️ มีลักษณะเป็นจำนวนดิบ (Raw Count) — แนะนำเทียบด้วย Spearman ρ หรือปรับเป็นอัตราต่อแสนประชากร
              </span>
            )}
          </div>

          {/* Overall Data Usability Verdict Card ("ข้อมูลคอลัมน์นี้นำไปใช้ได้ไหม?") */}
          {overallVerdict && (() => {
            const ovVis = getStatusVisual(overallVerdict.status);
            return (
              <div
                style={{
                  borderRadius: '13px',
                  background: ovVis.bg,
                  border: `1.5px solid ${ovVis.border}`,
                  padding: '14px 16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <ShieldCheck size={20} color={ovVis.text} />
                    <span style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
                      {overallVerdict.headline}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span
                      style={{
                        fontSize: '12px',
                        fontWeight: 800,
                        padding: '3px 10px',
                        borderRadius: '999px',
                        background: '#ffffff',
                        color: ovVis.text,
                        border: `1px solid ${ovVis.border}`,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px'
                      }}
                    >
                      <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: ovVis.dot }} />
                      {overallVerdict.badgeLabel}
                    </span>
                    <span
                      style={{
                        fontSize: '12.5px',
                        fontWeight: 800,
                        padding: '3px 10px',
                        borderRadius: '999px',
                        background: '#0f172a',
                        color: '#ffffff'
                      }}
                    >
                      คะแนนพร้อมใช้ {overallVerdict.score}/100
                    </span>
                  </div>
                </div>

                <div style={{ fontSize: '13px', color: '#1e293b', lineHeight: 1.55 }}>
                  {overallVerdict.verdictSummary}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
                  <div style={{ background: 'rgba(255,255,255,0.82)', borderRadius: '9px', padding: '9px 11px', border: '1px solid #bbf7d0' }}>
                    <div style={{ fontSize: '12px', fontWeight: 800, color: '#15803d', marginBottom: '4px' }}>✅ จุดดีเด่น</div>
                    <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '12px', color: '#14532d', lineHeight: 1.5 }}>
                      {overallVerdict.strengths.map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                    </ul>
                  </div>

                  <div style={{ background: 'rgba(255,255,255,0.82)', borderRadius: '9px', padding: '9px 11px', border: '1px solid #fde68a' }}>
                    <div style={{ fontSize: '12px', fontWeight: 800, color: '#b45309', marginBottom: '4px' }}>⚠️ จุดด้อย / ข้อควรระวัง</div>
                    <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '12px', color: '#78350f', lineHeight: 1.5 }}>
                      {overallVerdict.weaknesses.map((w, idx) => (
                        <li key={idx}>{w}</li>
                      ))}
                    </ul>
                  </div>

                  <div style={{ background: 'rgba(255,255,255,0.82)', borderRadius: '9px', padding: '9px 11px', border: '1px solid #bfdbfe' }}>
                    <div style={{ fontSize: '12px', fontWeight: 800, color: '#1d4ed8', marginBottom: '4px' }}>🚀 แนวทางการนำไปใช้ต่อ</div>
                    <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '12px', color: '#1e3a8a', lineHeight: 1.5 }}>
                      {overallVerdict.usageGuidance.map((g, idx) => (
                        <li key={idx}>{g}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* 8 Interactive Statistical KPI Cards (Click any card or button to view tailored chart + explanation) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
              <div style={{ fontSize: '13px', fontWeight: 800, color: '#334155' }}>
                คลิกปุ่ม &ldquo;ดูกราฟ &amp; คำอธิบาย&rdquo; บนแต่ละหัวข้อ เพื่อดูกราฟเฉพาะค่านั้น จุดดี–จุดด้อย และวิธีใช้สูตรอ่านกราฟ
              </div>
              {selectedMetric && (
                <button
                  type="button"
                  onClick={() => setSelectedMetric(null)}
                  style={{
                    fontSize: '12px',
                    fontWeight: 700,
                    color: '#475569',
                    background: '#f1f5f9',
                    border: '1px solid #cbd5e1',
                    borderRadius: '7px',
                    padding: '3px 9px',
                    cursor: 'pointer',
                    fontFamily: 'inherit'
                  }}
                >
                  ซ่อนแผงกราฟเจาะลึก
                </button>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '10px' }}>
              {[
                { key: 'mean' as const, label: 'ค่าเฉลี่ย (Mean)', val: activeColProfile.mean.toLocaleString(), sub: 'ค่ากลางเลขคณิต', color: '#0284c7' },
                { key: 'median' as const, label: 'มัธยฐาน (Median)', val: activeColProfile.median.toLocaleString(), sub: `Q1=${activeColProfile.q1} • Q3=${activeColProfile.q3}`, color: '#059669' },
                { key: 'sd' as const, label: 'ส่วนเบี่ยงเบน (SD)', val: activeColProfile.sd.toLocaleString(), sub: `IQR = ${activeColProfile.iqr.toLocaleString()}`, color: '#4f46e5' },
                {
                  key: 'cv' as const,
                  label: 'การแกว่งตัว (CV)',
                  val: `${activeColProfile.cv}%`,
                  sub: activeColProfile.cv < 15 ? 'เกาะกลุ่มดี' : activeColProfile.cv <= 35 ? 'กระจายปานกลาง' : 'แกว่งตัวสูง',
                  color: activeColProfile.cv > 35 ? '#d97706' : '#0f766e'
                },
                {
                  key: 'skewness' as const,
                  label: 'ความเบ้ (Skewness)',
                  val: `${activeColProfile.skewness}`,
                  sub: activeColProfile.skewnessStatus === 'symmetric' ? 'สมมาตรดี' : activeColProfile.skewnessStatus === 'moderate' ? 'เบ้ปานกลาง' : 'เบ้รุนแรง',
                  color: activeColProfile.skewnessStatus === 'high' ? '#dc2626' : '#334155'
                },
                {
                  key: 'kurtosis' as const,
                  label: 'ความโด่ง (Kurtosis)',
                  val: `${activeColProfile.kurtosis}`,
                  sub: activeColProfile.kurtosisLabel,
                  color: Math.abs(activeColProfile.kurtosis) > 1.5 ? '#d97706' : '#334155'
                },
                {
                  key: 'minmax' as const,
                  label: 'ช่วงต่ำสุด – สูงสุด',
                  val: `${activeColProfile.min.toLocaleString()} – ${activeColProfile.max.toLocaleString()}`,
                  sub: `ครบถ้วน ${activeColProfile.completenessPct}% (${activeColProfile.count} แถว)`,
                  color: '#0f172a'
                },
                {
                  key: 'outliers' as const,
                  label: 'ค่าผิดปกติ (Outliers)',
                  val: `${activeColProfile.outliers.length} รายการ`,
                  sub: `ขอบ IQR [${activeColProfile.lowerFence} , ${activeColProfile.upperFence}]`,
                  color: activeColProfile.outliers.length > 0 ? '#dc2626' : '#059669'
                }
              ].map((item) => {
                const isSelected = selectedMetric === item.key;
                const mStatus = metricStatuses[item.key];
                return (
                  <div
                    key={item.key}
                    onClick={() => handleToggleMetric(item.key)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleToggleMetric(item.key);
                      }
                    }}
                    style={{
                      padding: '11px 13px',
                      borderRadius: '11px',
                      background: isSelected ? '#f0f9ff' : '#f8fafc',
                      border: isSelected ? '2px solid #0284c7' : '1px solid #e2e8f0',
                      borderTop: `3.5px solid ${item.color}`,
                      boxShadow: isSelected ? '0 4px 12px rgba(2,132,199,0.16)' : 'none',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: '6px',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '4px' }}>
                        <span style={{ fontSize: '12px', fontWeight: 700, color: '#64748b' }}>{item.label}</span>
                        {mStatus && (
                          <span
                            title={mStatus.label}
                            style={{
                              width: '8px',
                              height: '8px',
                              borderRadius: '50%',
                              background: mStatus.dot,
                              flexShrink: 0
                            }}
                          />
                        )}
                      </div>
                      <div style={{ fontSize: '18px', fontWeight: 800, color: item.color, margin: '3px 0' }}>{item.val}</div>
                      <div style={{ fontSize: '11.5px', color: '#64748b', lineHeight: 1.35 }}>{item.sub}</div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleMetric(item.key);
                      }}
                      style={{
                        marginTop: '4px',
                        width: '100%',
                        padding: '5px 8px',
                        borderRadius: '7px',
                        border: isSelected ? '1px solid #0284c7' : '1px solid #cbd5e1',
                        background: isSelected ? '#0284c7' : '#ffffff',
                        color: isSelected ? '#ffffff' : '#0369a1',
                        fontSize: '11.5px',
                        fontWeight: 800,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '5px',
                        fontFamily: 'inherit'
                      }}
                    >
                      {isSelected ? <ChevronUp size={13} /> : <LineChart size={13} />}
                      <span>{isSelected ? 'กำลังแสดงกราฟ' : 'ดูกราฟ & คำอธิบาย'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Inline Interactive Per-Metric Detail Panel */}
          {selectedMetric && (
            <div ref={detailPanelRef}>
              <StatisticalMetricDetailPanel
                metricKey={selectedMetric}
                colProfile={activeColProfile}
                spatialBalance={profile.spatialBalance}
                onSelectMetric={(k) => setSelectedMetric(k)}
                onClose={() => setSelectedMetric(null)}
              />
            </div>
          )}

          {/* Histogram + Spatial Entropy Split Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '14px' }}>
            {/* Distribution Histogram */}
            <div style={{ padding: '14px 16px', borderRadius: '13px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '6px' }}>
                <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a' }}>
                  กราฟการกระจายตัว (Histogram): {activeColProfile.columnName}
                </div>
                <div style={{ display: 'flex', gap: '10px', fontSize: '12px', fontWeight: 700 }}>
                  <span style={{ color: '#0284c7' }}>■ Mean = {activeColProfile.mean.toLocaleString()}</span>
                  <span style={{ color: '#059669' }}>■ Median = {activeColProfile.median.toLocaleString()}</span>
                </div>
              </div>

              <div style={{ width: '100%', height: 220 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={activeColProfile.histogramBins} margin={{ top: 12, right: 16, left: 0, bottom: 26 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: '#475569' }}
                      angle={-18}
                      textAnchor="end"
                      interval={0}
                    />
                    <YAxis tick={{ fontSize: 11, fill: '#475569' }} allowDecimals={false} />
                    <Tooltip
                      formatter={(val: any, _name: any, item: any) => [`${val} แถว (${item?.payload?.pct || 0}%)`, 'ความถี่']}
                      contentStyle={{ borderRadius: '9px', fontFamily: "'Kanit', sans-serif", fontSize: '13px' }}
                    />
                    <Bar dataKey="count" radius={[5, 5, 0, 0]}>
                      {activeColProfile.histogramBins.map((bin, idx) => {
                        const isOutsideFence = bin.max < activeColProfile.lowerFence || bin.min > activeColProfile.upperFence;
                        return <Cell key={idx} fill={isOutsideFence ? '#ef4444' : '#0284c7'} />;
                      })}
                    </Bar>
                    {activeColProfile.histogramBins.length > 0 && (
                      <ReferenceLine
                        x={
                          activeColProfile.histogramBins.find(
                            (b) => activeColProfile.median >= b.min && activeColProfile.median <= b.max
                          )?.label
                        }
                        stroke="#059669"
                        strokeWidth={2}
                        strokeDasharray="4 3"
                      />
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                แท่งสีแดง = ช่วงค่าที่หลุดขอบเขตปกติของ IQR (อาจมี Outlier) • เส้นประสีเขียว = ตำแหน่งช่วงมัธยฐาน (Median)
              </div>
            </div>

            {/* Spatial Entropy Card */}
            <div style={{ padding: '14px 16px', borderRadius: '13px', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <MapPin size={16} color="#0284c7" />
                  <span>ความสมดุลเชิงพื้นที่ (Shannon Entropy)</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <span
                    style={{
                      fontSize: '12.5px',
                      fontWeight: 800,
                      padding: '3px 10px',
                      borderRadius: '999px',
                      background:
                        profile.spatialBalance.balanceStatus === 'balanced'
                          ? '#d1fae5'
                          : profile.spatialBalance.balanceStatus === 'moderate'
                            ? '#fef3c7'
                            : '#fee2e2',
                      color:
                        profile.spatialBalance.balanceStatus === 'balanced'
                          ? '#047857'
                          : profile.spatialBalance.balanceStatus === 'moderate'
                            ? '#b45309'
                            : '#b91c1c'
                    }}
                  >
                    H_norm = {profile.spatialBalance.normalizedEntropy}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleToggleMetric('entropy', true)}
                    style={{
                      padding: '4px 9px',
                      borderRadius: '7px',
                      border: selectedMetric === 'entropy' ? '1px solid #0284c7' : '1px solid #cbd5e1',
                      background: selectedMetric === 'entropy' ? '#0284c7' : '#ffffff',
                      color: selectedMetric === 'entropy' ? '#ffffff' : '#0369a1',
                      fontSize: '11.5px',
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontFamily: 'inherit'
                    }}
                  >
                    <LineChart size={12} />
                    <span>{selectedMetric === 'entropy' ? 'กำลังแสดงกราฟ' : 'ดูกราฟ & คำอธิบาย'}</span>
                  </button>
                </div>
              </div>

              <div style={{ fontSize: '13.5px', color: '#334155' }}>
                ครอบคลุม <strong>{profile.spatialBalance.uniqueProvincesCount} / 77 จังหวัด</strong> ({profile.spatialBalance.coveragePct}%) — {profile.spatialBalance.balanceLabel}
              </div>

              {profile.spatialBalance.regionBreakdown.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                  {profile.spatialBalance.regionBreakdown.map((rb) => (
                    <div key={rb.region} style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', fontWeight: 700, color: '#1e293b' }}>
                        <span>{rb.region}</span>
                        <span>{rb.count} แถว ({rb.pct}%)</span>
                      </div>
                      <div style={{ width: '100%', height: '8px', borderRadius: '999px', background: '#e2e8f0', overflow: 'hidden' }}>
                        <div style={{ width: `${Math.min(100, rb.pct)}%`, height: '100%', background: '#0284c7', borderRadius: '999px' }} />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: '13px', color: '#64748b' }}>ชุดข้อมูลนี้ไม่มีคอลัมน์รายจังหวัดสำหรับแบ่ง 6 ภูมิภาค</div>
              )}

              {profile.spatialBalance.missingProvincesSample.length > 0 && (
                <div style={{ fontSize: '12px', color: '#b45309', background: '#fffbeb', padding: '7px 10px', borderRadius: '8px', border: '1px solid #fde68a' }}>
                  จังหวัดที่ยังไม่พบ ({77 - profile.spatialBalance.uniqueProvincesCount}): {profile.spatialBalance.missingProvincesSample.slice(0, 8).join(', ')}
                  {77 - profile.spatialBalance.uniqueProvincesCount > 8 ? ' ...' : ''}
                </div>
              )}
            </div>
          </div>

          {/* Outliers Management Table (3 Modes: Keep with Flag / Winsorize / Exclude) */}
          <div style={{ borderRadius: '13px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
            <div style={{ padding: '11px 16px', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '7px' }}>
                {activeColProfile.outliers.length > 0 ? (
                  <AlertTriangle size={16} color="#d97706" />
                ) : (
                  <CheckCircle2 size={16} color="#059669" />
                )}
                <span>
                  รายการค่าผิดปกติ (Outliers — IQR &amp; Modified Z-Score) ของคอลัมน์ &ldquo;{activeColProfile.columnName}&rdquo; ({activeColProfile.outliers.length} รายการ)
                </span>
              </div>
              <span style={{ fontSize: '12.5px', color: '#64748b' }}>
                ค่าเริ่มต้น: ติดป้ายพื้นที่พิเศษเก็บไว้ (Keep with Flag) เพื่อไม่ลบจังหวัดจริงโดยไม่ตั้งใจ
              </span>
            </div>

            {activeColProfile.outliers.length === 0 ? (
              <div style={{ padding: '16px', textAlign: 'center', fontSize: '14px', color: '#047857', background: '#ecfdf5' }}>
                ✓ ไม่พบค่าผิดปกติที่หลุดเกณฑ์ IQR และ Modified Z-Score ในคอลัมน์นี้ ข้อมูลกระจายตัวอยู่ในช่วงปกติ
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13.5px' }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                      <th style={{ padding: '8px 12px', textAlign: 'left', fontWeight: 800 }}>พื้นที่ / แถว</th>
                      <th style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 800 }}>ค่าจริง</th>
                      <th style={{ padding: '8px 12px', textAlign: 'left', fontWeight: 800 }}>เกณฑ์ที่ตรวจพบ</th>
                      <th style={{ padding: '8px 12px', textAlign: 'left', fontWeight: 800 }}>ระดับ</th>
                      <th style={{ padding: '8px 12px', textAlign: 'left', fontWeight: 800 }}>วิธีจัดการ Outlier</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeColProfile.outliers.map((out) => {
                      const currentAct = effectiveActionFor(activeColProfile.columnName, out.rowIndex, out.action);
                      return (
                        <tr key={`${out.rowIndex}-${out.areaLabel}`} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '8px 12px', fontWeight: 700, color: '#0f172a' }}>
                            {out.areaLabel} <span style={{ fontSize: '12px', color: '#94a3b8' }}>(แถว #{out.rowIndex + 1})</span>
                          </td>
                          <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 800, color: '#dc2626' }}>
                            {out.value.toLocaleString()}
                          </td>
                          <td style={{ padding: '8px 12px', color: '#475569', fontSize: '13px' }}>{out.reason}</td>
                          <td style={{ padding: '8px 12px' }}>
                            <span
                              style={{
                                fontSize: '11.5px',
                                fontWeight: 800,
                                padding: '2px 8px',
                                borderRadius: '999px',
                                background: out.severity === 'extreme' ? '#fee2e2' : '#fef3c7',
                                color: out.severity === 'extreme' ? '#b91c1c' : '#b45309'
                              }}
                            >
                              {out.severity === 'extreme' ? 'สุดโต่งมาก' : 'ผิดปกติปานกลาง'}
                            </span>
                          </td>
                          <td style={{ padding: '8px 12px' }}>
                            {onChangeOutlierAction ? (
                              <select
                                aria-label={`จัดการ Outlier ${out.areaLabel}`}
                                value={currentAct}
                                onChange={(e) =>
                                  onChangeOutlierAction(activeColProfile.columnName, out.rowIndex, e.target.value as OutlierActionMode)
                                }
                                style={{
                                  padding: '5px 9px',
                                  borderRadius: '7px',
                                  border: '1px solid #cbd5e1',
                                  background:
                                    currentAct === 'exclude'
                                      ? '#fef2f2'
                                      : currentAct === 'winsorize'
                                        ? '#fffbeb'
                                        : '#f0f9ff',
                                  color: '#0f172a',
                                  fontSize: '12.5px',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  fontFamily: 'inherit'
                                }}
                              >
                                <option value="keep_flagged">ติดป้ายพื้นที่พิเศษเก็บไว้ (Keep)</option>
                                <option value="winsorize">แทนค่าขอบ IQR / Winsorize</option>
                                <option value="exclude">ตัดแถวนี้ออก (Exclude)</option>
                              </select>
                            ) : (
                              <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#0369a1' }}>
                                {currentAct === 'exclude'
                                  ? 'ตัดแถวออกแล้ว'
                                  : currentAct === 'winsorize'
                                    ? 'ปรับค่า Winsorize แล้ว'
                                    : 'ติดป้ายพื้นที่พิเศษเก็บไว้'}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Formula & Reading Guide Modal */}
      {showFormulaModal && (
        <div
          onClick={() => setShowFormulaModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 250,
            background: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '820px',
              maxWidth: '96vw',
              maxHeight: '86vh',
              overflowY: 'auto',
              background: '#ffffff',
              borderRadius: '18px',
              padding: '24px 26px',
              boxShadow: '0 24px 60px rgba(0,0,0,0.32)',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Info size={20} color="#2563eb" />
                <h3 style={{ margin: 0, fontSize: '19px', fontWeight: 800, color: '#0f172a' }}>
                  คู่มือสูตรคำนวณและวิธีอ่านค่าคุณภาพข้อมูล 3 ด่าน
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowFormulaModal(false)}
                style={{ border: 'none', background: '#f1f5f9', borderRadius: '8px', padding: '6px', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '12px' }}>
              {FORMULA_GUIDE_ITEMS.map((item) => (
                <div key={item.name} style={{ padding: '13px 15px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a' }}>{item.name}</div>
                  <div style={{ fontSize: '12.5px', fontFamily: 'monospace', background: '#0f172a', color: '#fde68a', padding: '6px 9px', borderRadius: '7px' }}>
                    {item.formula}
                  </div>
                  <div style={{ fontSize: '13px', color: '#0369a1', fontWeight: 700 }}>วิธีดู: {item.howToRead}</div>
                  <div style={{ fontSize: '13px', color: '#475569' }}>ช่วยอะไร: {item.purpose}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
