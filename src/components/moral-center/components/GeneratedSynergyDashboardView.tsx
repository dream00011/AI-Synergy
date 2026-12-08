import React, { useState, useMemo, useEffect } from 'react';
import { downloadStructuredJson } from '../utils/jsonExportUtils';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  ZAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  Cell
} from 'recharts';
import {
  ShieldCheck,
  TrendingUp,
  Users,
  Building2,
  Heart,
  Home,
  CheckCircle2,
  Calculator,
  ChevronDown,
  ChevronUp,
  BarChart3,
  Compass,
  Crown,
  Wrench,
  Smile,
  Sparkles,
  Database,
  Globe,
  Download,
  Search,
  X,
  Loader2,
  Eye
} from 'lucide-react';
import './MoralSynergyDimensionView.css';
import { getSynergyThematicImage, renderThematicHighlightedHeadline } from '../utils/synergyPanoramicImages';
import {
  getCurrentUserTier,
  onUserProfileChange,
  type UserRoleTier
} from '../utils/adminAuthService';
import { GeneratedSpatialMapCard } from './GeneratedSpatialMapCard';
import { ReportActionBar } from '../report/ReportActionBar';
import { buildReportFromGeneratedSynergyRecord } from '../report/reportSnapshotBuilder';
import { openReportInStudio } from '../report/reportStorageService';
import type {
  GeneratedSynergyDashboardRecord,
  SynergySourceTablePreview
} from '../data/aiSynergyDashboardGeneratorService';

export interface GeneratedSynergyDashboardViewProps {
  record: GeneratedSynergyDashboardRecord;
  /** When true, renders as full-screen Preview overlay with sticky "ต้นแบบ ก่อน Public" + "Public" top bar */
  isPreviewModal?: boolean;
  isPublishing?: boolean;
  onPublish?: () => void | Promise<void>;
  onClosePreview?: () => void;
  onBackToOverview?: () => void;
}

const QUADRANT_COLORS: Record<string, { color: string; label: string }> = {
  champion: { color: '#059669', label: 'พื้นที่ต้นแบบ (คุณธรรมสูง)' },
  watch: { color: '#2563eb', label: 'เฝ้าระวังเชิงรุก (ค่าสูงทั้งคู่)' },
  developing: { color: '#d97706', label: 'กำลังพัฒนา' },
  priority: { color: '#dc2626', label: 'พื้นที่เร่งด่วน (ต้องสนับสนุน)' }
};

function exportRowsToCsv(table: SynergySourceTablePreview) {
  const headers = table.columns || [];
  if (headers.length === 0) return;
  const esc = (v: any) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [
    headers.map(esc).join(','),
    ...(table.rows || []).map((r) => headers.map((h) => esc(r?.[h])).join(','))
  ].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${table.name.replace(/[^a-zA-Z0-9ก-๙_-]/g, '_')}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function exportRowsToJson(table: SynergySourceTablePreview, topicTitle: string) {
  const headers = table.columns || [];
  if (headers.length === 0) return;
  downloadStructuredJson(`${table.name.replace(/[^a-zA-Z0-9ก-๙_-]/g, '_')}.json`, {
    datasetName: table.name,
    source: table.sourceAgency || `MDC Synergy (${topicTitle})`,
    privacyMode: 'public_aggregate',
    columns: headers,
    records: table.rows || [],
    extraMeta: { topicTitle }
  });
}

export const GeneratedSynergyDashboardView: React.FC<GeneratedSynergyDashboardViewProps> = ({
  record,
  isPreviewModal = false,
  isPublishing = false,
  onPublish,
  onClosePreview
}) => {
  const [userTier, setUserTier] = useState<UserRoleTier>(() => getCurrentUserTier());
  const [showEmpiricalEvidence, setShowEmpiricalEvidence] = useState<boolean>(true);
  const [showFormulaPanel, setShowFormulaPanel] = useState<boolean>(false);
  const [showChart1, setShowChart1] = useState<boolean>(true);
  const [showChart2, setShowChart2] = useState<boolean>(false);
  const [showDatasetsPanel, setShowDatasetsPanel] = useState<boolean>(false);
  const [activeSourceIdx, setActiveSourceIdx] = useState<number>(0);
  const [sourceSearch, setSourceSearch] = useState<string>('');

  useEffect(() => {
    return onUserProfileChange(() => {
      setUserTier(getCurrentUserTier());
    });
  }, []);

  const spec = record.dashboardSpec;
  const accentColor = record.accentColor || '#0284c7';
  const sourceTables = spec?.sourceTables || [];
  const activeSourceTable = sourceTables[activeSourceIdx] || sourceTables[0] || null;

  const filteredSourceRows = useMemo(() => {
    if (!activeSourceTable) return [];
    const q = sourceSearch.trim().toLowerCase();
    if (!q) return activeSourceTable.rows.slice(0, 60);
    return activeSourceTable.rows
      .filter((row) =>
        activeSourceTable.columns.some((col) =>
          String(row?.[col] ?? '')
            .toLowerCase()
            .includes(q)
        )
      )
      .slice(0, 60);
  }, [activeSourceTable, sourceSearch]);

  if (!spec) return null;

  const mainDashboardBody = (
    <div className="moral-synergy-fullscreen-wrapper" style={{ fontFamily: "'Kanit', sans-serif" }}>
      {/* 0. แถบแสดงและควบคุมระดับสิทธิ์บทบาทผู้ใช้งาน (RBAC Tier: A1 นโยบาย / A2 ปฏิบัติงาน / A3 ประชาชน) */}
      <div className="synergy-role-context-bar">
        <div className="role-context-left">
          <div className={`role-badge-pill tier-${userTier.toLowerCase()}`}>
            {userTier === 'A1' ? <Crown size={15} /> : userTier === 'A2' ? <Wrench size={15} /> : <Smile size={15} />}
            <span>
              {userTier === 'A1'
                ? 'Account A1: ระดับนโยบาย (Policy Executive)'
                : userTier === 'A2'
                  ? 'Account A2: ระดับผู้ปฏิบัติงาน (Operational Practitioner)'
                  : 'Account A3: ระดับประชาชนทั่วไป (General Public)'}
            </span>
          </div>
          <span className="role-context-desc">
            {userTier === 'A1'
              ? 'ระบบกำลังแสดงผลแนวนโยบายและมาตรการเชิงยุทธศาสตร์สำหรับผู้บริหาร (ซ่อนสูตรคำนวณและขั้นตอนปฏิบัติงาน)'
              : userTier === 'A2'
                ? 'ระบบกำลังแสดงผลข้อแนะนำการปฏิบัติงานในพื้นที่ (บ-ว-ร-ช) พร้อมปุ่มเปิดดูสูตรคำนวณ (ซ่อนการนำเสนอนโยบาย)'
                : 'ระบบกำลังแสดงผลสรุป "เห็นอะไรบ้างจากการ Synergy" ด้วยภาษาที่เข้าใจง่าย กระชับ สั้น ได้ใจความ'}
          </span>
        </div>

        <div className="role-quick-switchers">
          <span className="role-switch-label">สลับมุมมองสิทธิ์:</span>
          <button
            type="button"
            className={`role-switch-btn tier-a1 ${userTier === 'A1' ? 'active' : ''}`}
            onClick={() => setUserTier('A1')}
          >
            A1 นโยบาย
          </button>
          <button
            type="button"
            className={`role-switch-btn tier-a2 ${userTier === 'A2' ? 'active' : ''}`}
            onClick={() => setUserTier('A2')}
          >
            A2 ปฏิบัติงาน
          </button>
          <button
            type="button"
            className={`role-switch-btn tier-a3 ${userTier === 'A3' ? 'active' : ''}`}
            onClick={() => setUserTier('A3')}
          >
            A3 ประชาชน
          </button>
        </div>
      </div>

      {/* ปุ่ม Report อยู่ Zone ด้านล่างของแถบ Account A1 / A2 / A3 */}
      {!isPreviewModal && (
        <ReportActionBar
          tierLabel={
            userTier === 'A1'
              ? 'มุมมอง A1 นโยบาย'
              : userTier === 'A2'
                ? 'มุมมอง A2 ปฏิบัติงาน'
                : 'มุมมอง A3 ประชาชน'
          }
          contextLabel={`ส่งข้อมูลและกราฟของหัวข้อ "${spec.topicTitle}" ไปจัดทำรายงานสะอาดปลอดภาพพื้นหลังในเมนู รายงาน`}
          onCreateReport={() => {
            const reportDoc = buildReportFromGeneratedSynergyRecord(record, userTier);
            openReportInStudio(reportDoc);
          }}
        />
      )}

      {/* 1. Panoramic Empirical Ground Truth Banner */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', width: '100%', marginBottom: '8px' }}>
        <div
          className="discipline-province-hero-banner"
          style={{
            backgroundImage: `url(${getSynergyThematicImage(record.initiativeId, record.dimensionId || 'overview')})`
          }}
          onClick={() => setShowEmpiricalEvidence((prev) => !prev)}
          title={showEmpiricalEvidence ? 'คลิกเพื่อย่อข้อมูล' : 'คลิกเพื่อดูรายละเอียดเพิ่มเติม'}
        >
          <div className="discipline-banner-top-row">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <span className="discipline-banner-badge">
                <span>🛡️ {(record.sourceSummary?.totalRows || 0).toLocaleString()} แถวข้อมูลจริง</span>
                <span>•</span>
                <span>{spec.externalAgencyLabel.split('/')[0].trim()}</span>
              </span>
              <span
                style={{
                  fontSize: '13.5px',
                  fontWeight: 700,
                  color: 'rgba(255, 255, 255, 0.92)',
                  textShadow: '0 1px 4px rgba(0, 0, 0, 0.6)'
                }}
              >
                {spec.domainTitle} • {spec.dimensionTitle}
              </span>
            </div>

            <button
              type="button"
              className="discipline-banner-enter-btn"
              onClick={(e) => {
                e.stopPropagation();
                setShowEmpiricalEvidence((prev) => !prev);
              }}
            >
              <span>{showEmpiricalEvidence ? 'ย่อข้อมูล' : 'เพิ่มเติม'}</span>
              {showEmpiricalEvidence ? <ChevronUp size={19} /> : <ChevronDown size={19} />}
            </button>
          </div>

          <div className="discipline-banner-content">
            <h2 className="discipline-banner-title">
              {renderThematicHighlightedHeadline(spec.evidenceHeadline)}
            </h2>
            <div className="discipline-banner-subtitle">
              📌 หัวข้อการวิเคราะห์ Synergy: {spec.topicTitle} • {spec.dualAxisChart.subtitle}
            </div>
          </div>
        </div>

        {/* 3 Empirical Stat Cards & Detailed Evidence */}
        {showEmpiricalEvidence && (
          <div className="discipline-collapsible-panel">
            <div className="empirical-stats-row" style={{ marginTop: '4px', marginBottom: '12px' }}>
              {(spec.stats || []).map((stat, idx) => (
                <div
                  key={idx}
                  className="empirical-stat-box"
                  style={{
                    background: '#ffffff',
                    border: '1.5px solid #e2e8f0',
                    borderLeft:
                      idx === 0 ? '5px solid #059669' : idx === 1 ? '5px solid #dc2626' : '5px solid #2563eb',
                    boxShadow: '0 2px 6px rgba(0,0,0,0.02)',
                    padding: '12px 16px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px', gap: '6px' }}>
                    <span
                      style={{
                        fontSize: '13.5px',
                        fontWeight: 700,
                        color: idx === 0 ? '#059669' : idx === 1 ? '#dc2626' : '#2563eb'
                      }}
                    >
                      {idx === 0
                        ? '📊 หลักฐานฝั่งศูนย์คุณธรรม'
                        : idx === 1
                          ? '🌐 หลักฐาน Big Data ภายนอก'
                          : '🚀 ความสัมพันธ์ Synergy'}
                    </span>
                    <span
                      style={{
                        fontSize: '12px',
                        color: '#64748b',
                        background: '#f1f5f9',
                        padding: '2px 8px',
                        borderRadius: '4px',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {stat.sourceBadge}
                    </span>
                  </div>
                  <div
                    className="empirical-stat-val"
                    style={{
                      color: idx === 0 ? '#059669' : idx === 1 ? '#dc2626' : '#2563eb',
                      fontSize: '26px',
                      fontWeight: 800
                    }}
                  >
                    {stat.val}
                  </div>
                  <div className="empirical-stat-label" style={{ fontSize: '15px', color: '#1e293b', fontWeight: 600, marginTop: '2px' }}>
                    {stat.label}
                  </div>
                  {stat.sub && (
                    <div className="empirical-stat-sub" style={{ fontSize: '13.5px', color: '#64748b', marginTop: '3px' }}>
                      {stat.sub}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div
              style={{
                padding: '14px 18px',
                borderRadius: '12px',
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                fontSize: '14px',
                color: '#334155',
                lineHeight: 1.7
              }}
            >
              <strong style={{ color: '#0f172a' }}>บทวิเคราะห์หลักฐานเชิงประจักษ์:</strong> {spec.evidenceDetail}
            </div>
          </div>
        )}
      </div>

      {/* 2. ROLE-BASED ADAPTIVE SECTION (Account A1 / A2 / A3) */}
      {userTier === 'A1' && (
        <div className="tier-a1-executive-card">
          <div className="tier-a1-header">
            <div className="tier-a1-title-block">
              <div className="tier-a1-icon">
                <Crown size={24} />
              </div>
              <div>
                <h3 className="tier-a1-main-title">
                  แนวนโยบายและมาตรการเชิงยุทธศาสตร์สำหรับผู้บริหาร (Executive Policy Directives)
                </h3>
                <p className="tier-a1-sub-title">
                  ข้อเสนอแนะเชิงนโยบายที่กลั่นกรองจากการบูรณาการข้อมูลจริง 2 ฝั่ง (Data Synergy)
                </p>
              </div>
            </div>
            <span style={{ fontSize: '12px', background: '#e0f2fe', color: '#0369a1', padding: '4px 10px', borderRadius: '8px', fontWeight: 700 }}>
              มุมมองเฉพาะ Account A1: ระดับนโยบาย
            </span>
          </div>

          <div className="tier-a1-content-grid">
            <div className="tier-a1-policy-box">
              <div className="tier-a1-box-label">
                <ShieldCheck size={18} />
                <span>ข้อเสนอแนะเชิงนโยบายและมาตรการที่ต้องผลักดัน:</span>
              </div>
              <div className="tier-a1-box-body">{spec.policyView.policyRecommendation}</div>
              <div className="tier-a1-impact-pills">
                <span className="tier-a1-impact-pill">🎯 เป้าหมาย: {spec.policyView.targetGoalLabel}</span>
                <span className="tier-a1-impact-pill">🏛️ หน่วยงานขับเคลื่อน: {spec.policyView.leadAgencyLabel}</span>
              </div>
            </div>

            <div className="tier-a1-policy-box">
              <div className="tier-a1-box-label">
                <TrendingUp size={18} />
                <span>ความคุ้มค่าและผลลัพธ์เชิงยุทธศาสตร์ (Strategic Impact &amp; ROI):</span>
              </div>
              <div className="tier-a1-box-body">{spec.policyView.strategicRoiSummary}</div>
              {spec.policyView.keyFindings && spec.policyView.keyFindings.length > 0 && (
                <ul style={{ margin: '10px 0 0 0', paddingLeft: '18px', fontSize: '13.5px', color: '#334155', lineHeight: 1.65 }}>
                  {spec.policyView.keyFindings.map((kf, i) => (
                    <li key={i}>{kf}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {userTier === 'A2' && (
        <div className="tier-a2-operational-card">
          <div className="tier-a2-header">
            <div className="tier-a2-title-block">
              <div className="tier-a2-icon">
                <Wrench size={24} />
              </div>
              <div>
                <h3 className="tier-a2-main-title">
                  ข้อแนะนำในการลงมือปฏิบัติงานและแนวทางแก้ปัญหาในพื้นที่ (Operational Action Guidelines)
                </h3>
                <p className="tier-a2-sub-title">
                  คู่มือการขับเคลื่อนเชิงรุกตามกลไก &ldquo;บ-ว-ร-ช&rdquo; (บ้าน-วัด-โรงเรียน-ชุมชน) สำหรับเจ้าหน้าที่และผู้ปฏิบัติงาน
                </p>
              </div>
            </div>
            <span style={{ fontSize: '12px', background: '#d1fae5', color: '#047857', padding: '4px 10px', borderRadius: '8px', fontWeight: 700 }}>
              มุมมองเฉพาะ Account A2: ระดับผู้ปฏิบัติงาน
            </span>
          </div>

          <div className="boworn-grid">
            <div className="boworn-pillar-card">
              <div className="boworn-pillar-header">
                <Home size={18} color="#059669" />
                <span>1. ระดับบ้านและครอบครัว (Home)</span>
              </div>
              <ul className="boworn-pillar-list">
                {(spec.driverView.boworn.home || []).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="boworn-pillar-card">
              <div className="boworn-pillar-header">
                <Building2 size={18} color="#059669" />
                <span>2. ระดับวัดและศาสนสถาน (Temple/Faith)</span>
              </div>
              <ul className="boworn-pillar-list">
                {(spec.driverView.boworn.temple || []).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="boworn-pillar-card">
              <div className="boworn-pillar-header">
                <Users size={18} color="#059669" />
                <span>3. ระดับโรงเรียนและสถาบันศึกษา (School)</span>
              </div>
              <ul className="boworn-pillar-list">
                {(spec.driverView.boworn.school || []).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="boworn-pillar-card">
              <div className="boworn-pillar-header">
                <Heart size={18} color="#059669" />
                <span>4. ระดับชุมชนและท้องถิ่น (Community)</span>
              </div>
              <ul className="boworn-pillar-list">
                {(spec.driverView.boworn.community || []).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', width: '100%' }}>
            <button
              type="button"
              className="formula-toggle-btn"
              onClick={() => setShowFormulaPanel((prev) => !prev)}
            >
              <Calculator size={18} />
              <span>
                {showFormulaPanel
                  ? 'ซ่อนวิธีคิดและสูตรที่ใช้ในการคำนวณ Synergy'
                  : '🧮 เปิดดูวิธีคิดหรือสูตรที่ใช้ในการคำนวณ Synergy (Calculation Formulas)'}
              </span>
              {showFormulaPanel ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>

            {showFormulaPanel && (
              <div className="formula-collapsible-panel" style={{ width: '100%', boxSizing: 'border-box' }}>
                <div className="formula-panel-title">
                  <Calculator size={20} />
                  <span>วิธีคิดและสูตรคณิตศาสตร์/สถิติที่ใช้ในการ Synergy ข้อมูล: {spec.topicTitle}</span>
                </div>

                <div className="formula-equations-grid">
                  {(spec.driverView.formulas || []).map((item, idx) => (
                    <div key={idx} className="formula-item-card">
                      <div className="formula-item-name">{item.name}</div>
                      <div className="formula-item-math">{item.formula}</div>
                      <div className="formula-item-desc">{item.description}</div>
                      <div style={{ marginTop: '8px', paddingTop: '6px', borderTop: '1px solid rgba(255,255,255,0.08)', fontSize: '12px', color: '#67e8f9' }}>
                        {(item.variables || []).map((v, vIdx) => (
                          <div key={vIdx} style={{ marginTop: '2px' }}>
                            • <strong>{v.sym}</strong> = {v.desc}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {userTier === 'A3' && (
        <div className="tier-a3-citizen-card">
          <div className="tier-a3-header">
            <div className="tier-a3-icon">
              <Smile size={28} />
            </div>
            <div>
              <h3 className="tier-a3-main-title">
                สรุปฉบับประชาชน: &ldquo;เห็นอะไรบ้างจากการ Synergy ครั้งนี้?&rdquo;
              </h3>
              <p className="tier-a3-sub-title">
                เรื่องยากเข้าใจง่าย — ข้อมูลเชิงประจักษ์บอกอะไรกับชีวิตพวกเรา?
              </p>
            </div>
          </div>

          <div className="tier-a3-headline-quote">
            <div className="tier-a3-quote-text">&ldquo;{spec.citizenView.mainTakeaway}&rdquo;</div>
          </div>

          <div className="tier-a3-takeaways-grid">
            <div className="tier-a3-takeaway-item">
              <div className="tier-a3-takeaway-title">
                <CheckCircle2 size={16} color="#059669" />
                <span>1. สิ่งที่ข้อมูลบอกเรา</span>
              </div>
              <div className="tier-a3-takeaway-desc">{spec.citizenView.point1}</div>
            </div>

            <div className="tier-a3-takeaway-item">
              <div className="tier-a3-takeaway-title">
                <Heart size={16} color="#dc2626" />
                <span>2. สิ่งที่เราช่วยกันทำได้เลย</span>
              </div>
              <div className="tier-a3-takeaway-desc">{spec.citizenView.point2}</div>
            </div>

            <div className="tier-a3-takeaway-item">
              <div className="tier-a3-takeaway-title">
                <Sparkles size={16} color="#d97706" />
                <span>3. ประโยชน์ที่เกิดขึ้นกับครอบครัว</span>
              </div>
              <div className="tier-a3-takeaway-desc">{spec.citizenView.point3}</div>
            </div>
          </div>
        </div>
      )}

      {/* 3. Spatial Thailand 3D Map Card (912px Standard MDC Format with Multi-Metric Switcher for Both MDC & External) */}
      {spec.spatialMap && (
        <GeneratedSpatialMapCard
          spatialMap={spec.spatialMap}
          accentColor={accentColor}
        />
      )}

      {/* 4. On-Demand Action Buttons for Deep Comparative Charts (กราฟที่ 1 และ กราฟที่ 2) */}
      <div className="synergy-on-demand-actions-card">
        <div className="on-demand-header-row">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span className="on-demand-icon-badge">
              <BarChart3 size={17} color="#2563eb" />
            </span>
            <span style={{ fontFamily: 'Kanit, sans-serif', fontSize: '16.5px', fontWeight: 800, color: '#0f172a' }}>
              การแสดงผลวิเคราะห์เชิงลึกเพิ่มเติม (กราฟที่ 1 และ 2)
            </span>
          </div>
          <span style={{ fontSize: '13px', color: '#64748b' }}>
            คลิกปุ่มเพื่อเปิดหรือย่อแผนภูมิเปรียบเทียบสองแกนและเมทริกซ์การกระจายตัวจากข้อมูลจริง
          </span>
        </div>

        <div className="on-demand-buttons-grid">
          <button
            type="button"
            className={`on-demand-action-btn ${showChart1 ? 'is-active' : ''}`}
            onClick={() => setShowChart1((prev) => !prev)}
          >
            <div className="on-demand-btn-left">
              <div
                className="on-demand-btn-icon"
                style={{
                  background: showChart1 ? '#2563eb' : '#eff6ff',
                  color: showChart1 ? '#ffffff' : '#2563eb'
                }}
              >
                <BarChart3 size={18} />
              </div>
              <div className="on-demand-btn-texts">
                <span className="on-demand-btn-main">
                  {showChart1 ? 'ย่อกราฟที่ 1' : '📊 ดูกราฟที่ 1 เพิ่มเติม'}
                </span>
                <span className="on-demand-btn-sub">
                  กราฟเปรียบเทียบสองแกน (Dual-Axis): {spec.dualAxisChart.title}
                </span>
              </div>
            </div>
            <div className="on-demand-btn-chevron">
              {showChart1 ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
            </div>
          </button>

          <button
            type="button"
            className={`on-demand-action-btn ${showChart2 ? 'is-active' : ''}`}
            onClick={() => setShowChart2((prev) => !prev)}
          >
            <div className="on-demand-btn-left">
              <div
                className="on-demand-btn-icon"
                style={{
                  background: showChart2 ? '#7c3aed' : '#f5f3ff',
                  color: showChart2 ? '#ffffff' : '#7c3aed'
                }}
              >
                <Compass size={18} />
              </div>
              <div className="on-demand-btn-texts">
                <span className="on-demand-btn-main">
                  {showChart2 ? 'ย่อกราฟที่ 2' : '🫧 ดูกราฟที่ 2 เพิ่มเติม'}
                </span>
                <span className="on-demand-btn-sub">
                  เมทริกซ์การกระจายตัว 4 จตุภาค (Spatial Bubble Matrix)
                </span>
              </div>
            </div>
            <div className="on-demand-btn-chevron">
              {showChart2 ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
            </div>
          </button>
        </div>
      </div>

      {/* กราฟที่ 1: Dual-Axis Synergy Chart */}
      {showChart1 && (
        <div className="collapsible-chart-section">
          <div className="subtopic-content-wrapper">
            <div className="synergy-subtab-layout">
              <div className="synergy-chart-panel">
                <div className="chart-main-visual-area" style={{ width: '100%' }}>
                  <div className="chart-panel-header">
                    <div>
                      <h3 className="chart-title">กราฟที่ 1: {spec.dualAxisChart.title}</h3>
                      <p className="chart-desc">{spec.dualAxisChart.subtitle}</p>
                    </div>
                    <div className="chart-panel-header-right">
                      <span className="panel-badge badge-blue">
                        จับคู่ {spec.dualAxisChart.matchedCount} พื้นที่/กลุ่ม
                      </span>
                      {spec.dualAxisChart.pearsonR !== null && (
                        <span className="panel-badge badge-green">
                          r = {spec.dualAxisChart.pearsonR >= 0 ? '+' : ''}
                          {spec.dualAxisChart.pearsonR.toFixed(2)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="chart-responsive-box">
                    <ResponsiveContainer width="100%" height={390}>
                      <ComposedChart data={spec.dualAxisChart.data} margin={{ top: 20, right: 34, left: 12, bottom: 32 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                        <XAxis
                          dataKey="name"
                          tick={{ fontSize: 12, fill: '#475569' }}
                          stroke="#cbd5e1"
                          interval={0}
                          angle={spec.dualAxisChart.data.length > 8 ? -20 : 0}
                          textAnchor={spec.dualAxisChart.data.length > 8 ? 'end' : 'middle'}
                        />
                        <YAxis
                          yAxisId="left"
                          tick={{ fontSize: 12, fill: '#475569' }}
                          stroke="#cbd5e1"
                        />
                        <YAxis
                          yAxisId="right"
                          orientation="right"
                          tick={{ fontSize: 12, fill: '#0284c7' }}
                          stroke="#0284c7"
                        />
                        <Tooltip
                          content={({ active, payload }) => {
                            if (!active || !payload || !payload.length) return null;
                            const row = payload[0]?.payload;
                            return (
                              <div className="synergy-chart-tooltip">
                                <div className="tooltip-title">{row?.fullName || row?.name}</div>
                                {payload.map((p, idx) => (
                                  <div key={idx} className="tooltip-row" style={{ color: p.color }}>
                                    <span>{p.name}:</span>
                                    <strong>{Number(p.value || 0).toLocaleString()}</strong>
                                  </div>
                                ))}
                              </div>
                            );
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: 13, paddingTop: 12 }} />
                        <Bar
                          yAxisId="left"
                          dataKey="externalValue"
                          name={`[ภายนอก] ${spec.dualAxisChart.externalLabel}${spec.dualAxisChart.externalUnit ? ` (${spec.dualAxisChart.externalUnit})` : ''}`}
                          fill="#059669"
                          radius={[6, 6, 0, 0]}
                          barSize={28}
                        />
                        <Line
                          yAxisId="right"
                          type="monotone"
                          dataKey="internalValue"
                          name={`[ศูนย์คุณธรรม] ${spec.dualAxisChart.internalLabel}${spec.dualAxisChart.internalUnit ? ` (${spec.dualAxisChart.internalUnit})` : ''}`}
                          stroke={accentColor}
                          strokeWidth={3}
                          dot={{ r: 5, fill: accentColor, stroke: '#ffffff', strokeWidth: 2 }}
                        />
                        <ReferenceLine
                          yAxisId="right"
                          y={spec.dualAxisChart.avgInternal}
                          stroke="#f59e0b"
                          strokeDasharray="4 4"
                          label={{
                            value: `ค่าเฉลี่ยศูนย์คุณธรรม (${spec.dualAxisChart.avgInternal.toLocaleString()})`,
                            position: 'insideTopLeft',
                            style: { fontSize: 11.5, fill: '#d97706', fontWeight: 700 }
                          }}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* กราฟที่ 2: 4-Quadrant Spatial Bubble Matrix */}
      {showChart2 && (
        <div className="collapsible-chart-section">
          <div className="subtopic-content-wrapper">
            <div className="synergy-chart-panel">
              <div className="chart-panel-header">
                <div>
                  <h3 className="chart-title">กราฟที่ 2: {spec.bubbleMatrix.title}</h3>
                  <p className="chart-desc">{spec.bubbleMatrix.subtitle}</p>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {Object.entries(QUADRANT_COLORS).map(([k, q]) => (
                    <span
                      key={k}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        color: '#334155',
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        padding: '3px 9px',
                        borderRadius: '999px'
                      }}
                    >
                      <span style={{ width: '9px', height: '9px', borderRadius: '50%', background: q.color }} />
                      {q.label}
                    </span>
                  ))}
                </div>
              </div>

              <div className="chart-responsive-box">
                <ResponsiveContainer width="100%" height={380}>
                  <ScatterChart margin={{ top: 20, right: 30, bottom: 24, left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      type="number"
                      dataKey="x"
                      name={spec.bubbleMatrix.xLabel}
                      tick={{ fontSize: 12, fill: '#475569' }}
                    />
                    <YAxis
                      type="number"
                      dataKey="y"
                      name={spec.bubbleMatrix.yLabel}
                      tick={{ fontSize: 12, fill: '#475569' }}
                    />
                    <ZAxis type="number" dataKey="z" range={[90, 420]} />
                    <ReferenceLine x={spec.bubbleMatrix.avgX} stroke="#0284c7" strokeDasharray="4 4" />
                    <ReferenceLine y={spec.bubbleMatrix.avgY} stroke="#dc2626" strokeDasharray="4 4" />
                    <Tooltip
                      cursor={{ strokeDasharray: '3 3' }}
                      content={({ active, payload }) => {
                        if (!active || !payload || !payload.length) return null;
                        const pt = payload[0]?.payload;
                        return (
                          <div className="synergy-chart-tooltip">
                            <div className="tooltip-title">{pt?.name}</div>
                            <div className="tooltip-row" style={{ color: '#0284c7' }}>
                              <span>{spec.bubbleMatrix.xLabel}:</span>
                              <strong>{Number(pt?.x || 0).toLocaleString()}</strong>
                            </div>
                            <div className="tooltip-row" style={{ color: '#059669' }}>
                              <span>{spec.bubbleMatrix.yLabel}:</span>
                              <strong>{Number(pt?.y || 0).toLocaleString()}</strong>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Scatter name="พื้นที่วิเคราะห์ Synergy" data={spec.bubbleMatrix.points}>
                      {spec.bubbleMatrix.points.map((pt, idx) => (
                        <Cell key={idx} fill={QUADRANT_COLORS[pt.quadrant]?.color || '#2563eb'} fillOpacity={0.85} />
                      ))}
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. แหล่งชุดข้อมูลทั้ง 2 ฝั่ง (Internal MDC + External Partner Datasets) */}
      <div
        style={{
          background: '#ffffff',
          borderRadius: '18px',
          border: '1px solid #e2e8f0',
          padding: '18px 22px',
          boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                background: '#eff6ff',
                color: '#2563eb',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Database size={18} />
            </div>
            <div>
              <div style={{ fontSize: '15.5px', fontWeight: 800, color: '#0f172a' }}>
                แหล่งชุดข้อมูลจริงที่ใช้ในการ Synergy ({sourceTables.length} ชุดข้อมูล)
              </div>
              <div style={{ fontSize: '12.5px', color: '#64748b' }}>
                ศูนย์คุณธรรม {record.sourceSummary?.internalCount || 0} ชุด × ข้อมูลภายนอก {record.sourceSummary?.externalCount || 0} ชุด • รวม {(record.sourceSummary?.totalRows || 0).toLocaleString()} แถว
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowDatasetsPanel((prev) => !prev)}
            style={{
              padding: '8px 16px',
              borderRadius: '10px',
              border: '1.5px solid #cbd5e1',
              background: showDatasetsPanel ? '#0f172a' : '#f8fafc',
              color: showDatasetsPanel ? '#ffffff' : '#1e293b',
              fontSize: '13px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <Database size={14} />
            <span>{showDatasetsPanel ? 'ซ่อนตารางชุดข้อมูล' : 'เปิดดูชุดข้อมูลจริงทั้ง 2 ฝั่ง'}</span>
            {showDatasetsPanel ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
        </div>

        {showDatasetsPanel && activeSourceTable && (
          <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {sourceTables.map((tb, idx) => {
                const isAct = idx === activeSourceIdx;
                return (
                  <button
                    key={tb.id}
                    type="button"
                    onClick={() => {
                      setActiveSourceIdx(idx);
                      setSourceSearch('');
                    }}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '999px',
                      border: isAct
                        ? `1.5px solid ${tb.side === 'internal' ? '#0284c7' : '#059669'}`
                        : '1px solid #cbd5e1',
                      background: isAct
                        ? tb.side === 'internal'
                          ? '#0284c7'
                          : '#059669'
                        : '#ffffff',
                      color: isAct ? '#ffffff' : '#334155',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    {tb.side === 'internal' ? '🏛️ [ศูนย์คุณธรรม]' : '🌐 [ภายนอก]'} {tb.name} ({tb.rowCount.toLocaleString()} แถว)
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: '380px' }}>
                <Search size={14} color="#94a3b8" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="text"
                  value={sourceSearch}
                  onChange={(e) => setSourceSearch(e.target.value)}
                  placeholder={`ค้นหาใน "${activeSourceTable.name}"...`}
                  style={{
                    width: '100%',
                    padding: '7px 10px 7px 32px',
                    borderRadius: '9px',
                    border: '1px solid #cbd5e1',
                    fontSize: '12.5px',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <button
                type="button"
                onClick={() => exportRowsToCsv(activeSourceTable)}
                style={{
                  padding: '7px 14px',
                  borderRadius: '9px',
                  border: '1px solid #a7f3d0',
                  background: '#ecfdf5',
                  color: '#047857',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <Download size={14} />
                <span>ส่งออก CSV</span>
              </button>

              <button
                type="button"
                onClick={() => exportRowsToJson(activeSourceTable, record.topicTitle)}
                style={{
                  padding: '7px 14px',
                  borderRadius: '9px',
                  border: '1px solid #c4b5fd',
                  background: '#f5f3ff',
                  color: '#5b21b6',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <Download size={14} />
                <span>ส่งออก JSON</span>
              </button>
            </div>

            <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '10px', maxHeight: '360px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', position: 'sticky', top: 0 }}>
                    {activeSourceTable.columns.map((col) => (
                      <th
                        key={col}
                        style={{
                          padding: '9px 12px',
                          textAlign: 'left',
                          fontWeight: 800,
                          color: '#334155',
                          borderBottom: '1px solid #e2e8f0',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredSourceRows.map((row, rIdx) => (
                    <tr key={rIdx} style={{ borderBottom: '1px solid #f1f5f9', background: rIdx % 2 === 0 ? '#ffffff' : '#fafcff' }}>
                      {activeSourceTable.columns.map((col) => (
                        <td key={col} style={{ padding: '7px 12px', color: '#1e293b', whiteSpace: 'nowrap' }}>
                          {String(row?.[col] ?? '-')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  if (!isPreviewModal) {
    return mainDashboardBody;
  }

  // FULL-SCREEN PREVIEW OVERLAY WITH STICKY "ต้นแบบ ก่อน Public" + "Public" HEADER BAR
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: '#f1f5f9',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        fontFamily: "'Kanit', sans-serif"
      }}
    >
      {/* STICKY TOP BAR: "ต้นแบบ ก่อน Public" + ปุ่ม Public + ปุ่มปิด Preview */}
      <div
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 50,
          background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)',
          color: '#ffffff',
          padding: '12px 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          boxShadow: '0 4px 18px rgba(15, 23, 42, 0.28)',
          borderBottom: '3px solid #f59e0b'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              background: '#f59e0b',
              color: '#0f172a',
              padding: '6px 14px',
              borderRadius: '999px',
              fontSize: '14px',
              fontWeight: 900,
              letterSpacing: '0.2px',
              boxShadow: '0 2px 8px rgba(245, 158, 11, 0.4)'
            }}
          >
            <Eye size={16} />
            <span>ต้นแบบ ก่อน Public</span>
          </span>

          {onPublish && (
            <button
              type="button"
              disabled={isPublishing}
              onClick={onPublish}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '7px 20px',
                borderRadius: '999px',
                border: 'none',
                background: record.isPublished
                  ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)'
                  : 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)',
                color: '#ffffff',
                fontSize: '14px',
                fontWeight: 800,
                cursor: isPublishing ? 'wait' : 'pointer',
                boxShadow: '0 3px 12px rgba(34, 197, 94, 0.45)',
                transition: 'transform 0.15s ease'
              }}
              title="เผยแพร่ปุ่มและ Dashboard Synergy นี้ไปยังหน้าวิเคราะห์ข้อมูลจริงทันที"
            >
              {isPublishing ? <Loader2 size={16} className="spin" /> : <Globe size={16} />}
              <span>
                {isPublishing
                  ? 'กำลัง Public...'
                  : record.isPublished
                    ? 'Public อัปเดตซ้ำไปยังหน้าวิเคราะห์'
                    : 'Public'}
              </span>
            </button>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', marginLeft: '4px' }}>
            <span style={{ fontSize: '14px', fontWeight: 700, color: '#f8fafc' }}>
              {spec.topicTitle}
            </span>
            <span style={{ fontSize: '11.5px', color: '#cbd5e1' }}>
              หมวดหลัก: {spec.domainTitle} • สถานะ:{' '}
              <strong style={{ color: record.isPublished ? '#4ade80' : '#fcd34d' }}>
                {record.isPublished ? 'เผยแพร่ในหน้าวิเคราะห์แล้ว (Published)' : 'ต้นแบบ (ยังไม่เผยแพร่)'}
              </strong>
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {onClosePreview && (
            <button
              type="button"
              onClick={onClosePreview}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 14px',
                borderRadius: '10px',
                border: '1px solid rgba(255,255,255,0.28)',
                background: 'rgba(255,255,255,0.1)',
                color: '#ffffff',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <X size={15} />
              <span>ปิด Preview</span>
            </button>
          )}
        </div>
      </div>

      {/* SCROLLABLE BODY MATCHING ANALYSIS PAGE EXACTLY */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '20px 24px 48px 24px'
        }}
      >
        <div style={{ maxWidth: '1440px', margin: '0 auto' }}>{mainDashboardBody}</div>
      </div>
    </div>
  );
};
