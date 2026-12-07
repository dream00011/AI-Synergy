import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  RefreshCw,
  Download,
  FileSpreadsheet,
  ShieldCheck,
  Layers,
  Settings2,
  ChevronDown,
  ChevronUp,
  X
} from 'lucide-react';
import {
  downloadRowsAsCsv,
  downloadRowsAsXlsx,
  type SixStepPrepReport,
  type PrepLogEntry
} from '../data/sixStepDataPrepEngine';

export interface SixStepUploadPipelineCardProps {
  isRunning: boolean;
  overallProgress: number; // 0..100
  stepPercents: Record<number, number>; // { 1: 0..100, ..., 6: 0..100 }
  activeStepNumber: number; // 1..6
  liveStatusText: string;
  liveLogs: PrepLogEntry[];
  report: SixStepPrepReport | null;
}

const SIX_STEP_META: Array<{
  step: 1 | 2 | 3 | 4 | 5 | 6;
  title: string;
  english: string;
}> = [
  {
    step: 1,
    title: '1. รวบรวม คัดกรอง และสำรองข้อมูลดิบ',
    english: 'Collection & Staging'
  },
  {
    step: 2,
    title: '2. จัดการความปลอดภัยและข้อมูลส่วนบุคคล',
    english: 'Privacy & Masking (PII)'
  },
  {
    step: 3,
    title: '3. สำรวจสภาพข้อมูลเบื้องต้น',
    english: 'Data Profiling & Dictionary'
  },
  {
    step: 4,
    title: '4. ทำความสะอาดข้อมูล',
    english: 'Data Cleansing'
  },
  {
    step: 5,
    title: '5. จัดโครงสร้างและผสานข้อมูล',
    english: 'Structuring & Tidy Data'
  },
  {
    step: 6,
    title: '6. ตรวจสอบความถูกต้องและส่งมอบ',
    english: 'Validation & Sign-off'
  }
];

export const SixStepUploadPipelineCard: React.FC<SixStepUploadPipelineCardProps> = ({
  isRunning,
  overallProgress,
  stepPercents,
  activeStepNumber,
  liveStatusText,
  report
}) => {
  const isFinished = !isRunning && Boolean(report) && overallProgress >= 100;

  // Per-step inline detail drawer: 'actions' (ดำเนินการ) | 'output' (ผลลัพธ์)
  const [openStepPanels, setOpenStepPanels] = useState<Record<number, 'actions' | 'output' | null>>({});
  const [expandedAllOutputSteps, setExpandedAllOutputSteps] = useState<Record<number, boolean>>({});

  // Reset expanded panels whenever a fresh cleansing run starts or a new report arrives
  useEffect(() => {
    setOpenStepPanels({});
    setExpandedAllOutputSteps({});
  }, [report?.generatedAt, isRunning]);

  const toggleStepDetailPanel = (stepNum: number, kind: 'actions' | 'output') => {
    setOpenStepPanels((prev) => ({
      ...prev,
      [stepNum]: prev[stepNum] === kind ? null : kind
    }));
  };

  const hasAnyOpenPanel = Object.values(openStepPanels).some((v) => v !== null && v !== undefined);

  return (
    <div
      style={{
        background: isFinished ? '#ffffff' : '#f0f9ff',
        borderRadius: '16px',
        border: isFinished ? '1.5px solid #86efac' : '1.5px solid #38bdf8',
        padding: '20px',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        boxShadow: isFinished
          ? '0 4px 18px rgba(16, 185, 129, 0.08)'
          : '0 4px 18px rgba(2, 132, 199, 0.08)'
      }}
    >
      {/* Overall Progress Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {isFinished ? (
            <CheckCircle2 size={20} color="#059669" />
          ) : (
            <RefreshCw size={20} color="#0284c7" className="spin" />
          )}
          <div>
            <div style={{ fontSize: '15px', fontWeight: 800, color: isFinished ? '#065f46' : '#0369a1' }}>
              {liveStatusText || 'กำลังประมวลผลการเตรียมข้อมูล 6 ขั้นตอนเต็มรูปแบบ...'}
            </div>
            <div style={{ fontSize: '11px', color: '#64748b' }}>
              มาตรฐาน MDC 6-Step Data Preparation & Governance Pipeline (Collection → PII Masking → Profiling → Cleansing → Tidy Data → Reconciliation)
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {isFinished && report && (
            <span
              style={{
                fontSize: '11px',
                fontWeight: 800,
                padding: '4px 11px',
                borderRadius: '10px',
                background: report.reconciliation.passed ? '#dcfce7' : '#fef3c7',
                color: report.reconciliation.passed ? '#15803d' : '#b45309'
              }}
            >
              {report.reconciliation.passed ? '✅ กระทบยอดผ่าน 100%' : '⚠️ ควรตรวจยอดซ้ำ'} • Health {report.healthMetrics.completenessRate}%
            </span>
          )}
          <span style={{ fontSize: '18px', fontWeight: 900, color: isFinished ? '#059669' : '#0284c7' }}>
            {overallProgress}%
          </span>
        </div>
      </div>

      {/* Overall Progress Bar */}
      <div style={{ width: '100%', height: '11px', background: isFinished ? '#dcfce7' : '#e0f2fe', borderRadius: '999px', overflow: 'hidden' }}>
        <div
          style={{
            width: `${overallProgress}%`,
            height: '100%',
            background: isFinished
              ? 'linear-gradient(90deg, #10b981 0%, #059669 100%)'
              : 'linear-gradient(90deg, #0284c7 0%, #06b6d4 50%, #10b981 100%)',
            borderRadius: '999px',
            transition: 'width 0.25s ease'
          }}
        />
      </div>

      {/* 6-Step Summary Section Header (Matches Repository 6-Step Prep Panel) */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '10px'
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px'
          }}
        >
          <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '7px' }}>
            <Layers size={15} color="#0284c7" />
            <span>สรุปผลการเตรียมข้อมูลครบทั้ง 6 ขั้นตอน (สิ่งที่ดำเนินการ → ผลลัพธ์ที่ได้)</span>
          </div>

          {hasAnyOpenPanel && (
            <button
              type="button"
              onClick={() => setOpenStepPanels({})}
              style={{
                padding: '4px 10px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#475569',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px'
              }}
            >
              <ChevronUp size={13} />
              <span>พับทั้งหมด</span>
            </button>
          )}
        </div>

        {/* Fixed 3-Column Grid 6-Step Taskbar Rows (Identical to Repository Data Prep Panel) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {SIX_STEP_META.map((meta) => {
            const completedStepDetail = report?.steps.find((st) => st.stepNumber === meta.step) || null;
            const rawPct = completedStepDetail
              ? completedStepDetail.progressPercent
              : stepPercents[meta.step] ?? 0;
            const pct = Math.min(100, Math.max(0, rawPct));
            const isDone = pct >= 100;
            const isActive = !isDone && (pct > 0 || activeStepNumber === meta.step);
            const canInspect = isDone && Boolean(completedStepDetail);

            const activePanel = canInspect ? openStepPanels[meta.step] || null : null;
            const isActionsOpen = activePanel === 'actions';
            const isOutputOpen = activePanel === 'output';
            const actionsList = completedStepDetail?.actionsPerformed || [];
            const changeList = completedStepDetail?.changeDetails || [];
            const isExpandedAll = Boolean(expandedAllOutputSteps[meta.step]);
            const visibleChanges = isExpandedAll ? changeList : changeList.slice(0, 20);

            return (
              <div
                key={meta.step}
                style={{
                  borderRadius: '11px',
                  border: activePanel
                    ? '1.5px solid #93c5fd'
                    : isActive
                      ? '1.5px solid #38bdf8'
                      : '1px solid #e2e8f0',
                  background: '#ffffff',
                  overflow: 'hidden',
                  boxShadow: activePanel
                    ? '0 3px 12px rgba(2, 132, 199, 0.08)'
                    : '0 1px 2px rgba(15, 23, 42, 0.02)',
                  transition: 'all 0.16s ease'
                }}
              >
                {/* Main Row: Fixed 3-Column Grid (Left Title | Middle Task Bar | Right Equal-Width 2 Icon Sub-Buttons) */}
                <div
                  style={{
                    padding: '10px 14px',
                    display: 'grid',
                    gridTemplateColumns: 'minmax(220px, 1fr) 220px 248px',
                    alignItems: 'center',
                    gap: '16px',
                    overflowX: 'auto'
                  }}
                >
                  {/* Left: Step Title */}
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: '13px',
                        fontWeight: 800,
                        color: isDone ? '#0f172a' : isActive ? '#0369a1' : '#64748b',
                        lineHeight: 1.35,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                    >
                      {isActive && <RefreshCw size={12} color="#0284c7" className="spin" style={{ flexShrink: 0 }} />}
                      <span>{completedStepDetail?.title || meta.title}</span>
                    </div>
                    <div style={{ fontSize: '10px', color: '#64748b', marginTop: '2px' }}>
                      {completedStepDetail?.englishTitle || meta.english}
                    </div>
                  </div>

                  {/* Middle: Task Bar (Fixed Column — Aligned Pixel-for-Pixel Across All 6 Steps) */}
                  <div
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px'
                    }}
                  >
                    <div
                      style={{
                        flex: 1,
                        height: '8px',
                        borderRadius: '999px',
                        background: '#e2e8f0',
                        overflow: 'hidden'
                      }}
                      title={`ความคืบหน้าขั้นตอนที่ ${meta.step}: ${pct}%`}
                    >
                      <div
                        style={{
                          width: `${pct}%`,
                          height: '100%',
                          borderRadius: '999px',
                          background: isDone
                            ? 'linear-gradient(90deg, #10b981 0%, #059669 100%)'
                            : 'linear-gradient(90deg, #38bdf8 0%, #0284c7 100%)',
                          transition: 'width 0.25s ease'
                        }}
                      />
                    </div>
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 800,
                        color: isDone ? '#059669' : isActive ? '#0369a1' : '#64748b',
                        background: isDone ? '#ecfdf5' : isActive ? '#e0f2fe' : '#f1f5f9',
                        border: isDone
                          ? '1px solid #a7f3d0'
                          : isActive
                            ? '1px solid #bae6fd'
                            : '1px solid #e2e8f0',
                        padding: '1px 7px',
                        borderRadius: '999px',
                        minWidth: '46px',
                        textAlign: 'center',
                        boxSizing: 'border-box',
                        flexShrink: 0
                      }}
                    >
                      {pct}%
                    </span>
                  </div>

                  {/* Right: 2 Equal-Width Expandable Icon Sub-Buttons (ดำเนินการ & ผลลัพธ์) */}
                  <div
                    style={{
                      width: '100%',
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '8px',
                      alignItems: 'center'
                    }}
                  >
                    <button
                      type="button"
                      disabled={!canInspect}
                      aria-expanded={isActionsOpen}
                      title={
                        canInspect
                          ? 'ดูรายละเอียด สิ่งที่ได้ดำเนินการในชุดข้อมูลนี้'
                          : 'รอให้ขั้นตอนนี้ประมวลผลครบ 100%'
                      }
                      onClick={() => canInspect && toggleStepDetailPanel(meta.step, 'actions')}
                      style={{
                        width: '100%',
                        padding: '5px 9px',
                        borderRadius: '8px',
                        border: isActionsOpen ? '1.5px solid #4f46e5' : '1px solid #c7d2fe',
                        background: isActionsOpen ? '#4f46e5' : '#eef2ff',
                        color: isActionsOpen ? '#ffffff' : '#4338ca',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: canInspect ? 'pointer' : 'not-allowed',
                        opacity: canInspect ? 1 : 0.45,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '4px',
                        boxSizing: 'border-box',
                        transition: 'all 0.14s ease'
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', minWidth: 0 }}>
                        <Settings2 size={13} style={{ flexShrink: 0 }} />
                        <span>ดำเนินการ</span>
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', flexShrink: 0 }}>
                        <span
                          style={{
                            fontSize: '10px',
                            fontWeight: 800,
                            padding: '0 5px',
                            borderRadius: '999px',
                            background: isActionsOpen ? 'rgba(255,255,255,0.22)' : '#e0e7ff',
                            color: isActionsOpen ? '#ffffff' : '#3730a3'
                          }}
                        >
                          {canInspect ? actionsList.length : '-'}
                        </span>
                        {isActionsOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={!canInspect}
                      aria-expanded={isOutputOpen}
                      title={
                        canInspect
                          ? 'ดูรายละเอียด ผลลัพธ์ที่ได้ (ระบุแถว คอลัมน์ และค่าเดิม → ค่าใหม่)'
                          : 'รอให้ขั้นตอนนี้ประมวลผลครบ 100%'
                      }
                      onClick={() => canInspect && toggleStepDetailPanel(meta.step, 'output')}
                      style={{
                        width: '100%',
                        padding: '5px 9px',
                        borderRadius: '8px',
                        border: isOutputOpen ? '1.5px solid #059669' : '1px solid #a7f3d0',
                        background: isOutputOpen ? '#059669' : '#ecfdf5',
                        color: isOutputOpen ? '#ffffff' : '#047857',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: canInspect ? 'pointer' : 'not-allowed',
                        opacity: canInspect ? 1 : 0.45,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '4px',
                        boxSizing: 'border-box',
                        transition: 'all 0.14s ease'
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', minWidth: 0 }}>
                        <CheckCircle2 size={13} style={{ flexShrink: 0 }} />
                        <span>ผลลัพธ์</span>
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', flexShrink: 0 }}>
                        <span
                          style={{
                            fontSize: '10px',
                            fontWeight: 800,
                            padding: '0 5px',
                            borderRadius: '999px',
                            background: isOutputOpen ? 'rgba(255,255,255,0.22)' : '#d1fae5',
                            color: isOutputOpen ? '#ffffff' : '#065f46'
                          }}
                        >
                          {canInspect ? changeList.length : '-'}
                        </span>
                        {isOutputOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Inline Expandable Detail Box Directly Below the Row */}
                {activePanel && completedStepDetail && report && (
                  <div
                    style={{
                      padding: '12px 16px',
                      borderTop: '1px solid #e2e8f0',
                      borderLeft: activePanel === 'actions' ? '4px solid #4f46e5' : '4px solid #059669',
                      background: activePanel === 'actions' ? '#eef2ff' : '#ecfdf5',
                      fontSize: '12px'
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        marginBottom: '8px'
                      }}
                    >
                      <div
                        style={{
                          fontWeight: 800,
                          fontSize: '12px',
                          color: activePanel === 'actions' ? '#3730a3' : '#065f46',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px'
                        }}
                      >
                        {activePanel === 'actions' && (
                          <>
                            <Settings2 size={14} />
                            <span>สิ่งที่ได้ดำเนินการในชุดข้อมูลนี้ ({actionsList.length} รายการ)</span>
                          </>
                        )}
                        {activePanel === 'output' && (
                          <>
                            <CheckCircle2 size={14} />
                            <span>ผลลัพธ์ที่ได้และรายการปรับแก้ละเอียดระดับแถว / คอลัมน์</span>
                          </>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleStepDetailPanel(meta.step, activePanel)}
                        style={{
                          background: '#ffffff',
                          border: '1px solid #cbd5e1',
                          borderRadius: '6px',
                          padding: '2px 7px',
                          fontSize: '11px',
                          fontWeight: 700,
                          color: '#475569',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px'
                        }}
                        title="ปิดรายละเอียดนี้"
                      >
                        <X size={11} />
                        <span>ซ่อน</span>
                      </button>
                    </div>

                    {activePanel === 'actions' && (
                      <div style={{ color: '#1e293b', lineHeight: 1.55 }}>
                        {actionsList.map((act, aIdx) => (
                          <div key={aIdx} style={{ marginBottom: aIdx < actionsList.length - 1 ? '4px' : 0 }}>
                            • {act}
                          </div>
                        ))}
                      </div>
                    )}

                    {activePanel === 'output' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {/* Summary headline */}
                        <div
                          style={{
                            padding: '8px 11px',
                            borderRadius: '8px',
                            background: '#ffffff',
                            border: '1px solid #a7f3d0',
                            color: '#065f46',
                            fontWeight: 700,
                            lineHeight: 1.5
                          }}
                        >
                          ✅ {completedStepDetail.outputLabel}
                        </div>

                        {changeList.length === 0 ? (
                          <div
                            style={{
                              padding: '10px 12px',
                              borderRadius: '8px',
                              background: '#ffffff',
                              border: '1px dashed #86efac',
                              color: '#047857',
                              fontSize: '12px'
                            }}
                          >
                            ตรวจสอบครบทุกแถว ({report.reconciliation.rawRowCount} แถว) และทุกคอลัมน์ ({report.reconciliation.cleanColCount} คอลัมน์) แล้ว — ไม่พบจุดผิดปกติที่ต้องปรับแก้เพิ่มเติมในขั้นตอนนี้
                          </div>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                flexWrap: 'wrap',
                                gap: '8px',
                                fontSize: '11px',
                                color: '#065f46',
                                fontWeight: 700
                              }}
                            >
                              <span>
                                พบรายการปรับแก้/ตรวจสอบจริงทั้งหมด {changeList.length.toLocaleString()} รายการ
                                {changeList.length > 20 && !isExpandedAll ? ' (แสดง 20 รายการแรก)' : ''}
                              </span>
                              {changeList.length > 20 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedAllOutputSteps((prev) => ({
                                      ...prev,
                                      [meta.step]: !prev[meta.step]
                                    }))
                                  }
                                  style={{
                                    padding: '3px 9px',
                                    borderRadius: '6px',
                                    border: '1px solid #6ee7b7',
                                    background: '#ffffff',
                                    color: '#047857',
                                    fontSize: '11px',
                                    fontWeight: 800,
                                    cursor: 'pointer'
                                  }}
                                >
                                  {isExpandedAll
                                    ? 'ย่อเหลือ 20 รายการ'
                                    : `ดูทั้งหมด (${changeList.length.toLocaleString()} รายการ)`}
                                </button>
                              )}
                            </div>

                            <div
                              style={{
                                overflowX: 'auto',
                                maxHeight: '280px',
                                overflowY: 'auto',
                                borderRadius: '9px',
                                border: '1px solid #a7f3d0',
                                background: '#ffffff'
                              }}
                            >
                              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px', textAlign: 'left' }}>
                                <thead>
                                  <tr style={{ background: '#f0fdf4', borderBottom: '1.5px solid #bbf7d0', position: 'sticky', top: 0, zIndex: 1 }}>
                                    <th style={{ padding: '7px 10px', fontWeight: 800, color: '#065f46', whiteSpace: 'nowrap' }}>แถว (Row)</th>
                                    <th style={{ padding: '7px 10px', fontWeight: 800, color: '#065f46', whiteSpace: 'nowrap' }}>คอลัมน์ (Column)</th>
                                    <th style={{ padding: '7px 10px', fontWeight: 800, color: '#065f46', whiteSpace: 'nowrap' }}>สิ่งที่ปรับแก้</th>
                                    <th style={{ padding: '7px 10px', fontWeight: 800, color: '#065f46' }}>ค่าเดิม → ค่าใหม่</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {visibleChanges.map((item, cIdx) => {
                                    const sevBg =
                                      item.severity === 'remove'
                                        ? '#fef2f2'
                                        : item.severity === 'security'
                                          ? '#eff6ff'
                                          : item.severity === 'fix'
                                            ? '#fffbeb'
                                            : '#f0fdf4';
                                    const sevColor =
                                      item.severity === 'remove'
                                        ? '#b91c1c'
                                        : item.severity === 'security'
                                          ? '#1d4ed8'
                                          : item.severity === 'fix'
                                            ? '#b45309'
                                            : '#047857';
                                    const sevBorder =
                                      item.severity === 'remove'
                                        ? '#fecaca'
                                        : item.severity === 'security'
                                          ? '#bfdbfe'
                                          : item.severity === 'fix'
                                            ? '#fde68a'
                                            : '#bbf7d0';

                                    return (
                                      <tr
                                        key={`${meta.step}_${cIdx}`}
                                        style={{
                                          borderBottom: '1px solid #f1f5f9',
                                          background: cIdx % 2 === 0 ? '#ffffff' : '#f8fafc',
                                          verticalAlign: 'top'
                                        }}
                                      >
                                        <td style={{ padding: '7px 10px', fontWeight: 800, color: '#0f172a', whiteSpace: 'nowrap' }}>
                                          {item.rowLabel}
                                        </td>
                                        <td style={{ padding: '7px 10px', fontWeight: 700, color: '#1e3a8a' }}>
                                          {item.columnName}
                                        </td>
                                        <td style={{ padding: '7px 10px', whiteSpace: 'nowrap' }}>
                                          <span
                                            style={{
                                              display: 'inline-block',
                                              padding: '2px 7px',
                                              borderRadius: '6px',
                                              fontSize: '10px',
                                              fontWeight: 800,
                                              background: sevBg,
                                              color: sevColor,
                                              border: `1px solid ${sevBorder}`
                                            }}
                                          >
                                            {item.changeType}
                                          </span>
                                        </td>
                                        <td style={{ padding: '7px 10px', color: '#334155', lineHeight: 1.45 }}>
                                          <span style={{ color: '#64748b' }}>{item.beforeValue}</span>
                                          <span style={{ margin: '0 6px', color: '#059669', fontWeight: 800 }}>→</span>
                                          <span style={{ color: '#065f46', fontWeight: 700 }}>{item.afterValue}</span>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Post-completion Summary Strip: Reconciliation + Ready-to-Use Downloads */}
      {isFinished && report && (
        <div
          style={{
            padding: '12px 14px',
            borderRadius: '11px',
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px',
            fontSize: '12px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <ShieldCheck size={15} color="#059669" />
            <span>
              <strong>กระทบยอด (Reconciliation):</strong> ต้นฉบับ {report.reconciliation.rawRowCount} แถว − ลบซ้ำ {report.reconciliation.duplicateRowsRemoved} − ตัดแถว Total {report.reconciliation.totalSummaryRowsRemoved} = <strong>{report.reconciliation.cleanRowCount} แถวพร้อมใช้</strong>
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#475569', marginRight: '4px' }}>
              <Layers size={13} color="#0284c7" />
              <span>เวอร์ชันล็อก: <code>{report.cleanCsvFileName}</code></span>
            </span>
            <button
              type="button"
              onClick={() => downloadRowsAsCsv(report.cleansedRows, report.cleanCsvFileName)}
              style={{
                padding: '5px 10px',
                borderRadius: '7px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#0f172a',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px'
              }}
            >
              <Download size={12} color="#0284c7" />
              <span>โหลด .CSV พร้อมใช้</span>
            </button>
            <button
              type="button"
              onClick={() => downloadRowsAsXlsx(report.cleansedRows, report.cleanXlsxFileName, 'Cleansed_Master')}
              style={{
                padding: '5px 10px',
                borderRadius: '7px',
                border: '1px solid #86efac',
                background: '#f0fdf4',
                color: '#065f46',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px'
              }}
            >
              <FileSpreadsheet size={12} color="#059669" />
              <span>โหลด .XLSX พร้อมใช้</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
