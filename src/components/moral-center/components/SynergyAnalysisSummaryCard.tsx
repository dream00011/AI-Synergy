import React, { useState } from 'react';
import {
  Crown,
  Wrench,
  Smile,
  ShieldCheck,
  TrendingUp,
  Home,
  Building2,
  Users,
  Heart,
  Calculator,
  CheckCircle2,
  Sparkles,
  MapPin
} from 'lucide-react';
import type { SynergyAnalysisSummary } from '../data/aiSynergyDashboardGeneratorService';

export interface SynergyAnalysisSummaryCardProps {
  summary: SynergyAnalysisSummary;
  topicTitle: string;
  accentColor?: string;
}

export const SynergyAnalysisSummaryCard: React.FC<SynergyAnalysisSummaryCardProps> = ({
  summary,
  topicTitle,
  accentColor = '#0284c7'
}) => {
  const [activeTier, setActiveTier] = useState<'A1' | 'A2' | 'A3'>('A1');

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        padding: '20px 22px',
        borderRadius: '16px',
        background: '#ffffff',
        border: '1.5px solid #a7f3d0',
        boxShadow: '0 4px 16px rgba(5, 150, 105, 0.08)',
        fontFamily: "'Kanit', sans-serif"
      }}
    >
      {/* Top Evidence Header */}
      <div
        style={{
          padding: '16px 20px',
          borderRadius: '14px',
          background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)',
          color: '#ffffff',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
          <span
            style={{
              fontSize: '13px',
              fontWeight: 800,
              color: '#fde68a',
              background: 'rgba(255,255,255,0.12)',
              padding: '4px 12px',
              borderRadius: '999px'
            }}
          >
            สรุปผลลัพธ์จากการ Synergy — {topicTitle}
          </span>
          <span style={{ fontSize: '13px', color: '#cbd5e1', fontWeight: 600 }}>
            หน่วยงานภาคี: {summary.externalAgencyLabel}
          </span>
        </div>

        <div style={{ fontSize: '17px', fontWeight: 800, lineHeight: 1.5, color: '#ffffff' }}>
          {summary.evidenceHeadline}
        </div>
        <div style={{ fontSize: '14.5px', lineHeight: 1.65, color: '#e2e8f0' }}>
          {summary.evidenceDetail}
        </div>
      </div>

      {/* 3 Empirical Stat Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
        {(summary.stats || []).map((st, idx) => {
          const leftColor = idx === 0 ? '#0284c7' : idx === 1 ? '#059669' : '#7c3aed';
          return (
            <div
              key={idx}
              style={{
                padding: '14px 16px',
                borderRadius: '12px',
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderLeft: `5px solid ${leftColor}`,
                display: 'flex',
                flexDirection: 'column',
                gap: '4px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '13px', fontWeight: 800, color: leftColor }}>
                  {idx === 0 ? 'หลักฐานศูนย์คุณธรรม' : idx === 1 ? 'หลักฐานข้อมูลภายนอก' : 'ผลความสัมพันธ์ Synergy'}
                </span>
                <span
                  style={{
                    fontSize: '12px',
                    fontWeight: 700,
                    color: '#475569',
                    background: '#e2e8f0',
                    padding: '2px 8px',
                    borderRadius: '6px'
                  }}
                >
                  {st.sourceBadge}
                </span>
              </div>
              <div style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a', marginTop: '2px' }}>
                {st.val}
              </div>
              <div style={{ fontSize: '14px', fontWeight: 700, color: '#1e293b' }}>{st.label}</div>
              {st.sub && <div style={{ fontSize: '13px', color: '#64748b' }}>{st.sub}</div>}
            </div>
          );
        })}
      </div>

      {/* Champion & Priority Spatial Areas */}
      {(summary.championAreas.length > 0 || summary.priorityAreas.length > 0) && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px' }}>
          <div
            style={{
              padding: '13px 16px',
              borderRadius: '12px',
              background: '#ecfdf5',
              border: '1px solid #a7f3d0'
            }}
          >
            <div style={{ fontSize: '14px', fontWeight: 800, color: '#047857', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <MapPin size={15} color="#059669" />
              <span>พื้นที่ต้นแบบเด่น (Champion Hubs)</span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {summary.championAreas.map((a, i) => (
                <span
                  key={i}
                  style={{
                    fontSize: '13px',
                    fontWeight: 700,
                    color: '#065f46',
                    background: '#ffffff',
                    border: '1px solid #6ee7b7',
                    padding: '3px 10px',
                    borderRadius: '999px'
                  }}
                >
                  {a}
                </span>
              ))}
            </div>
          </div>

          <div
            style={{
              padding: '13px 16px',
              borderRadius: '12px',
              background: '#fef2f2',
              border: '1px solid #fecaca'
            }}
          >
            <div style={{ fontSize: '14px', fontWeight: 800, color: '#b91c1c', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <MapPin size={15} color="#dc2626" />
              <span>พื้นที่เป้าหมายเฝ้าระวังเชิงรุก (Priority Intervention)</span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {summary.priorityAreas.map((a, i) => (
                <span
                  key={i}
                  style={{
                    fontSize: '13px',
                    fontWeight: 700,
                    color: '#991b1b',
                    background: '#ffffff',
                    border: '1px solid #fca5a5',
                    padding: '3px 10px',
                    borderRadius: '999px'
                  }}
                >
                  {a}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3-Tier Analysis Findings Switcher (Policy A1 / Driver A2 บ-ว-ร-ช / Citizen A3) */}
      <div
        style={{
          borderRadius: '14px',
          border: '1px solid #e2e8f0',
          background: '#f8fafc',
          overflow: 'hidden'
        }}
      >
        <div
          style={{
            padding: '10px 14px',
            background: '#f1f5f9',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px'
          }}
        >
          <span style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a' }}>
            ผลสรุปเชิงลึกแยกตาม 3 กลุ่มเป้าหมาย (เหมือนหน้าวิเคราะห์จริง)
          </span>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {[
              { id: 'A1' as const, label: 'A1 ระดับนโยบาย (Policy)', icon: Crown, activeBg: '#0284c7' },
              { id: 'A2' as const, label: 'A2 ปฏิบัติงาน (บ-ว-ร-ช + สูตร)', icon: Wrench, activeBg: '#059669' },
              { id: 'A3' as const, label: 'A3 ประชาชนทั่วไป', icon: Smile, activeBg: '#d97706' }
            ].map((tab) => {
              const Icon = tab.icon;
              const isAct = activeTier === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTier(tab.id)}
                  style={{
                    padding: '7px 14px',
                    borderRadius: '9px',
                    border: isAct ? 'none' : '1px solid #cbd5e1',
                    background: isAct ? tab.activeBg : '#ffffff',
                    color: isAct ? '#ffffff' : '#334155',
                    fontSize: '13.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Icon size={15} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ padding: '16px 18px', background: '#ffffff' }}>
          {activeTier === 'A1' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px' }}>
                <div style={{ padding: '14px 16px', borderRadius: '12px', background: '#f0f9ff', border: '1px solid #bae6fd' }}>
                  <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0369a1', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <ShieldCheck size={16} />
                    <span>ข้อเสนอแนะเชิงนโยบายและมาตรการที่ต้องผลักดัน</span>
                  </div>
                  <div style={{ fontSize: '14.5px', color: '#0f172a', lineHeight: 1.65 }}>
                    {summary.policyView.policyRecommendation}
                  </div>
                  <div style={{ marginTop: '10px', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    <span style={{ fontSize: '13px', fontWeight: 700, background: '#ffffff', border: '1px solid #7dd3fc', color: '#0369a1', padding: '3px 10px', borderRadius: '8px' }}>
                      เป้าหมาย: {summary.policyView.targetGoalLabel}
                    </span>
                    <span style={{ fontSize: '13px', fontWeight: 700, background: '#ffffff', border: '1px solid #7dd3fc', color: '#0369a1', padding: '3px 10px', borderRadius: '8px' }}>
                      หน่วยงานขับเคลื่อน: {summary.policyView.leadAgencyLabel}
                    </span>
                  </div>
                </div>

                <div style={{ padding: '14px 16px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: '14.5px', fontWeight: 800, color: accentColor, marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <TrendingUp size={16} />
                    <span>ความคุ้มค่าและผลลัพธ์เชิงยุทธศาสตร์ (Strategic Impact &amp; ROI)</span>
                  </div>
                  <div style={{ fontSize: '14.5px', color: '#1e293b', lineHeight: 1.65 }}>
                    {summary.policyView.strategicRoiSummary}
                  </div>
                  {summary.policyView.keyFindings.length > 0 && (
                    <ul style={{ margin: '10px 0 0 0', paddingLeft: '20px', fontSize: '14px', color: '#334155', lineHeight: 1.65 }}>
                      {summary.policyView.keyFindings.map((kf, i) => (
                        <li key={i}>{kf}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTier === 'A2' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
                {[
                  { title: '1. บ้านและครอบครัว (Home)', items: summary.driverView.boworn.home, icon: Home },
                  { title: '2. วัดและศาสนสถาน (Temple)', items: summary.driverView.boworn.temple, icon: Building2 },
                  { title: '3. โรงเรียนและสถานศึกษา (School)', items: summary.driverView.boworn.school, icon: Users },
                  { title: '4. ชุมชนและท้องถิ่น (Community)', items: summary.driverView.boworn.community, icon: Heart }
                ].map((pillar) => {
                  const PIcon = pillar.icon;
                  return (
                    <div key={pillar.title} style={{ padding: '14px', borderRadius: '12px', background: '#ecfdf5', border: '1px solid #a7f3d0' }}>
                      <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#047857', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <PIcon size={16} color="#059669" />
                        <span>{pillar.title}</span>
                      </div>
                      <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '14px', color: '#1e293b', lineHeight: 1.6 }}>
                        {(pillar.items || []).map((it, idx) => (
                          <li key={idx}>{it}</li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>

              {summary.driverView.formulas.length > 0 && (
                <div style={{ padding: '14px 16px', borderRadius: '12px', background: '#0f172a', color: '#f8fafc' }}>
                  <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#38bdf8', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '7px' }}>
                    <Calculator size={16} />
                    <span>วิธีคิดและสูตรคำนวณที่ใช้ในการ Synergy</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '10px' }}>
                    {summary.driverView.formulas.map((fm, idx) => (
                      <div key={idx} style={{ padding: '12px', borderRadius: '10px', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)' }}>
                        <div style={{ fontSize: '14px', fontWeight: 700, color: '#ffffff' }}>{fm.name}</div>
                        <div style={{ fontSize: '13.5px', fontFamily: 'monospace', color: '#fde68a', margin: '6px 0' }}>{fm.formula}</div>
                        <div style={{ fontSize: '13.5px', color: '#cbd5e1', lineHeight: 1.55 }}>{fm.description}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTier === 'A3' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div
                style={{
                  padding: '14px 18px',
                  borderRadius: '12px',
                  background: '#fffbeb',
                  border: '1.5px solid #fcd34d',
                  fontSize: '16px',
                  fontWeight: 800,
                  color: '#92400e',
                  lineHeight: 1.55
                }}
              >
                &ldquo;{summary.citizenView.mainTakeaway}&rdquo;
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
                <div style={{ padding: '14px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#059669', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <CheckCircle2 size={16} />
                    <span>1. สิ่งที่ข้อมูลบอกเรา</span>
                  </div>
                  <div style={{ fontSize: '14.5px', color: '#1e293b', lineHeight: 1.6 }}>{summary.citizenView.point1}</div>
                </div>

                <div style={{ padding: '14px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#dc2626', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Heart size={16} />
                    <span>2. สิ่งที่เราช่วยกันทำได้เลย</span>
                  </div>
                  <div style={{ fontSize: '14.5px', color: '#1e293b', lineHeight: 1.6 }}>{summary.citizenView.point2}</div>
                </div>

                <div style={{ padding: '14px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#d97706', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Sparkles size={16} />
                    <span>3. ประโยชน์ที่เกิดขึ้นกับครอบครัว</span>
                  </div>
                  <div style={{ fontSize: '14.5px', color: '#1e293b', lineHeight: 1.6 }}>{summary.citizenView.point3}</div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
