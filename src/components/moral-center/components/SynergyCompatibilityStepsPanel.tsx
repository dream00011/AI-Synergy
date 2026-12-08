import React, { useState, useEffect, useRef } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Settings2,
  ChevronDown,
  ChevronUp,
  X,
  Compass,
  Globe,
  ShieldCheck,
  Loader2,
  Layers
} from 'lucide-react';
import type { MultiDatasetCompatibilityResult } from '../data/dataCompatibilityEvaluator';

interface SynergyCompatibilityStepsPanelProps {
  result: MultiDatasetCompatibilityResult;
  runTriggerKey?: number;
  instantComplete?: boolean;
  onRunComplete?: () => void;
  onClose?: () => void;
}

type StepDetailTab = 'actions' | 'output';

export const SynergyCompatibilityStepsPanel: React.FC<SynergyCompatibilityStepsPanelProps> = ({
  result,
  runTriggerKey = 0,
  instantComplete = false,
  onRunComplete,
  onClose
}) => {
  const [openStepPanels, setOpenStepPanels] = useState<Record<number, StepDetailTab | null>>({});
  const [stepProgressMap, setStepProgressMap] = useState<Record<number, number>>({});
  const [activeRunningStep, setActiveRunningStep] = useState<number | null>(null);
  const [isRunCompleted, setIsRunCompleted] = useState<boolean>(instantComplete && runTriggerKey === 0);
  const onRunCompleteRef = useRef(onRunComplete);
  onRunCompleteRef.current = onRunComplete;

  // Sequential animated progress bar across all 5 compatibility steps (or instant display for already-synergized topics)
  useEffect(() => {
    let cancelled = false;
    const steps = result.steps || [];
    if (steps.length === 0) {
      setIsRunCompleted(true);
      setActiveRunningStep(null);
      return;
    }

    if (instantComplete && runTriggerKey === 0) {
      const doneMap: Record<number, number> = {};
      for (const st of steps) doneMap[st.stepNumber] = st.score;
      setStepProgressMap(doneMap);
      setActiveRunningStep(null);
      setIsRunCompleted(true);
      return;
    }

    setOpenStepPanels({});
    setIsRunCompleted(false);
    const initial: Record<number, number> = {};
    for (const st of steps) initial[st.stepNumber] = 0;
    setStepProgressMap(initial);

    const timers: Array<ReturnType<typeof setTimeout>> = [];

    steps.forEach((st, idx) => {
      const startDelay = idx * 240;
      const midDelay = startDelay + 110;
      const doneDelay = startDelay + 220;

      timers.push(
        setTimeout(() => {
          if (cancelled) return;
          setActiveRunningStep(st.stepNumber);
          setStepProgressMap((prev) => ({
            ...prev,
            [st.stepNumber]: Math.max(18, Math.round(st.score * 0.45))
          }));
        }, startDelay)
      );

      timers.push(
        setTimeout(() => {
          if (cancelled) return;
          setStepProgressMap((prev) => ({
            ...prev,
            [st.stepNumber]: Math.max(50, Math.round(st.score * 0.82))
          }));
        }, midDelay)
      );

      timers.push(
        setTimeout(() => {
          if (cancelled) return;
          setStepProgressMap((prev) => ({
            ...prev,
            [st.stepNumber]: st.score
          }));
          if (idx === steps.length - 1) {
            setActiveRunningStep(null);
            setIsRunCompleted(true);
            onRunCompleteRef.current?.();
          }
        }, doneDelay)
      );
    });

    return () => {
      cancelled = true;
      timers.forEach((t) => clearTimeout(t));
    };
  }, [runTriggerKey, instantComplete, result.internalCount, result.externalCount, result.overallScore]);

  const completedStepsCount = result.steps.filter(
    (st) => (stepProgressMap[st.stepNumber] ?? 0) >= st.score && (isRunCompleted || activeRunningStep === null || st.stepNumber < activeRunningStep)
  ).length;
  const overallRunPercent = isRunCompleted
    ? 100
    : Math.min(99, Math.round((completedStepsCount / Math.max(1, result.steps.length)) * 100));
  const hasAnyOpenPanel = Object.values(openStepPanels).some(Boolean);

  const toggleStepDetailPanel = (stepNumber: number, tab: StepDetailTab) => {
    setOpenStepPanels((prev) => ({
      ...prev,
      [stepNumber]: prev[stepNumber] === tab ? null : tab
    }));
  };

  const getScoreTheme = (score: number) => {
    if (score >= 85) {
      return {
        gradient: 'linear-gradient(90deg, #10b981 0%, #059669 100%)',
        text: '#059669',
        bg: '#ecfdf5',
        border: '#a7f3d0'
      };
    }
    if (score >= 65) {
      return {
        gradient: 'linear-gradient(90deg, #f59e0b 0%, #d97706 100%)',
        text: '#b45309',
        bg: '#fffbeb',
        border: '#fde68a'
      };
    }
    return {
      gradient: 'linear-gradient(90deg, #ef4444 0%, #dc2626 100%)',
      text: '#dc2626',
      bg: '#fef2f2',
      border: '#fecaca'
    };
  };

  return (
    <div
      style={{
        marginTop: '16px',
        padding: '18px 20px',
        borderRadius: '16px',
        background: '#f8fafc',
        border: '1.5px solid #cbd5e1',
        boxShadow: 'inset 0 1px 2px rgba(15, 23, 42, 0.03)',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px'
      }}
    >
      {/* Top Animated Overall Progress Banner (Identical to SixStepUploadPipelineCard) */}
      <div
        style={{
          padding: '14px 16px',
          borderRadius: '12px',
          background: isRunCompleted
            ? result.hasMissingSide
              ? 'linear-gradient(135deg, #fef2f2 0%, #fff1f2 100%)'
              : 'linear-gradient(135deg, #ecfdf5 0%, #f0f9ff 100%)'
            : 'linear-gradient(135deg, #eff6ff 0%, #eef2ff 100%)',
          border: isRunCompleted
            ? result.hasMissingSide
              ? '1px solid #fecaca'
              : '1px solid #a7f3d0'
            : '1px solid #bfdbfe',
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
            gap: '10px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {!isRunCompleted ? (
              <Loader2 size={18} color="#2563eb" className="spin" />
            ) : result.hasMissingSide ? (
              <AlertTriangle size={18} color="#dc2626" />
            ) : (
              <Layers size={18} color="#059669" />
            )}
            <div>
              <div style={{ fontSize: '15.5px', fontWeight: 800, color: '#0f172a' }}>
                {!isRunCompleted
                  ? `กำลังตรวจสอบความเข้ากันของข้อมูล (${result.steps.length} ขั้นตอนมาตรฐานสำหรับ Synergy)... ขั้นที่ ${activeRunningStep ?? 1}/${result.steps.length}`
                  : `ขั้นตอนการตรวจสอบความเข้ากันของข้อมูล (${result.steps.length} ขั้นตอนมาตรฐานสำหรับ Synergy)`}
              </div>
              <div style={{ fontSize: '13.5px', color: '#475569', marginTop: '3px' }}>
                กดปุ่ม <strong>ดำเนินการ</strong> เพื่อดูเกณฑ์และขั้นตอนตรวจทั้งฝั่งศูนย์คุณธรรมและข้อมูลภายนอก หรือกด <strong>ผลลัพธ์</strong> เพื่อดูผลการตรวจจริงรายชุดข้อมูล
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 800,
                color: '#0369a1',
                background: '#e0f2fe',
                border: '1px solid #bae6fd',
                padding: '3px 9px',
                borderRadius: '999px'
              }}
            >
              🏛️ ศูนย์คุณธรรม {result.internalCount} ชุด
            </span>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 800,
                color: '#047857',
                background: '#d1fae5',
                border: '1px solid #a7f3d0',
                padding: '3px 9px',
                borderRadius: '999px'
              }}
            >
              🌐 ข้อมูลภายนอก {result.externalCount} ชุด
            </span>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 800,
                color: '#4338ca',
                background: '#eef2ff',
                border: '1px solid #c7d2fe',
                padding: '3px 9px',
                borderRadius: '999px'
              }}
            >
              🔗 ตรวจครบ {result.totalPairCount} คู่ความสัมพันธ์
            </span>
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
            {onClose && (
              <button
                type="button"
                onClick={onClose}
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
                title="ซ่อนแผงขั้นตอนการตรวจสอบความเข้ากันของข้อมูล"
              >
                <X size={12} />
                <span>ซ่อน</span>
              </button>
            )}
          </div>
        </div>

        {/* Overall Progress Bar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              flex: 1,
              height: '9px',
              borderRadius: '999px',
              background: '#e2e8f0',
              overflow: 'hidden'
            }}
          >
            <div
              style={{
                width: `${overallRunPercent}%`,
                height: '100%',
                borderRadius: '999px',
                background: isRunCompleted
                  ? result.hasMissingSide
                    ? 'linear-gradient(90deg, #ef4444, #dc2626)'
                    : 'linear-gradient(90deg, #10b981, #059669)'
                  : 'linear-gradient(90deg, #3b82f6, #2563eb)',
                transition: 'width 0.22s ease'
              }}
            />
          </div>
          <span style={{ fontSize: '11.5px', fontWeight: 800, color: '#0f172a', minWidth: '42px', textAlign: 'right' }}>
            {overallRunPercent}%
          </span>
        </div>
      </div>

      {/* 5-Step Fixed-Grid Taskbar List (Matches Repository 6-Step Data Prep Taskbar Design) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {result.steps.map((s) => {
          const displayedPct = isRunCompleted ? s.score : (stepProgressMap[s.stepNumber] ?? 0);
          const isStepRunning = !isRunCompleted && activeRunningStep === s.stepNumber;
          const isStepFinished = isRunCompleted || (activeRunningStep !== null && s.stepNumber < activeRunningStep);
          const activePanel = isStepFinished ? openStepPanels[s.stepNumber] || null : null;
          const isActionsOpen = activePanel === 'actions';
          const isOutputOpen = activePanel === 'output';
          const theme = isStepFinished ? getScoreTheme(s.score) : {
            gradient: 'linear-gradient(90deg, #3b82f6 0%, #2563eb 100%)',
            text: '#1d4ed8',
            bg: '#eff6ff',
            border: '#bfdbfe'
          };

          return (
            <div
              key={s.key}
              style={{
                borderRadius: '11px',
                border: activePanel
                  ? '1.5px solid #93c5fd'
                  : isStepRunning
                    ? '1.5px solid #38bdf8'
                    : '1px solid #e2e8f0',
                background: '#ffffff',
                overflow: 'hidden',
                boxShadow: activePanel ? '0 3px 12px rgba(2, 132, 199, 0.08)' : '0 1px 2px rgba(15, 23, 42, 0.02)',
                transition: 'all 0.16s ease'
              }}
            >
              {/* Main Row: Fixed 3-Column Grid (Left Title | Middle Task Bar | Right 2 Equal-Width Sub-Buttons) */}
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
                      fontSize: '14.5px',
                      fontWeight: 800,
                      color: isStepFinished ? '#0f172a' : isStepRunning ? '#0369a1' : '#64748b',
                      lineHeight: 1.4,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '7px'
                    }}
                  >
                    {isStepRunning ? (
                      <Loader2 size={15} color="#2563eb" className="spin" style={{ flexShrink: 0 }} />
                    ) : isStepFinished ? (
                      s.score >= 85 ? (
                        <CheckCircle2 size={15} color="#059669" style={{ flexShrink: 0 }} />
                      ) : s.score >= 65 ? (
                        <AlertTriangle size={15} color="#d97706" style={{ flexShrink: 0 }} />
                      ) : (
                        <XCircle size={15} color="#dc2626" style={{ flexShrink: 0 }} />
                      )
                    ) : (
                      <ShieldCheck size={15} color="#94a3b8" style={{ flexShrink: 0 }} />
                    )}
                    <span>{s.title}</span>
                  </div>
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px', paddingLeft: '22px' }}>
                    {s.englishTitle}
                  </div>
                </div>

                {/* Middle: Task Bar (Fixed Column — Aligned Pixel-for-Pixel Across All 5 Steps) */}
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
                    title={`คะแนนความเข้ากันได้ขั้นตอนที่ ${s.stepNumber}: ${displayedPct}%`}
                  >
                    <div
                      style={{
                        width: `${displayedPct}%`,
                        height: '100%',
                        borderRadius: '999px',
                        background: theme.gradient,
                        transition: 'width 0.2s ease'
                      }}
                    />
                  </div>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 800,
                      color: theme.text,
                      background: theme.bg,
                      border: `1px solid ${theme.border}`,
                      padding: '1px 7px',
                      borderRadius: '999px',
                      minWidth: '46px',
                      textAlign: 'center',
                      boxSizing: 'border-box',
                      flexShrink: 0
                    }}
                  >
                    {displayedPct}%
                  </span>
                </div>

                {/* Right: 2 Equal-Width Expandable Sub-Buttons (ดำเนินการ & ผลลัพธ์) */}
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
                    disabled={!isStepFinished}
                    aria-expanded={isActionsOpen}
                    title="ดูเกณฑ์และขั้นตอนการตรวจสอบทั้งฝั่งศูนย์คุณธรรมและข้อมูลภายนอก"
                    onClick={() => isStepFinished && toggleStepDetailPanel(s.stepNumber, 'actions')}
                    style={{
                      width: '100%',
                      padding: '5px 9px',
                      borderRadius: '8px',
                      border: isActionsOpen ? '1.5px solid #4f46e5' : '1px solid #c7d2fe',
                      background: !isStepFinished ? '#f8fafc' : isActionsOpen ? '#4f46e5' : '#eef2ff',
                      color: !isStepFinished ? '#94a3b8' : isActionsOpen ? '#ffffff' : '#4338ca',
                      fontSize: '11px',
                      fontWeight: 700,
                      cursor: isStepFinished ? 'pointer' : 'not-allowed',
                      opacity: isStepFinished ? 1 : 0.65,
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
                        {s.actionsPerformed.length}
                      </span>
                      {isActionsOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={!isStepFinished}
                    aria-expanded={isOutputOpen}
                    title="ดูผลลัพธ์การตรวจสอบรายชุดข้อมูลทั้งฝั่งศูนย์คุณธรรมและข้อมูลภายนอก"
                    onClick={() => isStepFinished && toggleStepDetailPanel(s.stepNumber, 'output')}
                    style={{
                      width: '100%',
                      padding: '5px 9px',
                      borderRadius: '8px',
                      border: isOutputOpen ? '1.5px solid #059669' : '1px solid #a7f3d0',
                      background: !isStepFinished ? '#f8fafc' : isOutputOpen ? '#059669' : '#ecfdf5',
                      color: !isStepFinished ? '#94a3b8' : isOutputOpen ? '#ffffff' : '#047857',
                      fontSize: '11px',
                      fontWeight: 700,
                      cursor: isStepFinished ? 'pointer' : 'not-allowed',
                      opacity: isStepFinished ? 1 : 0.65,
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
                        {s.datasetRows.length}
                      </span>
                      {isOutputOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                    </span>
                  </button>
                </div>
              </div>

              {/* Inline Expandable Detail Box Directly Below the Row */}
              {activePanel && (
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
                      marginBottom: '10px'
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
                          <span>ขั้นตอนและเกณฑ์การตรวจสอบความเข้ากันของข้อมูล ({s.actionsPerformed.length} รายการ)</span>
                        </>
                      )}
                      {activePanel === 'output' && (
                        <>
                          <CheckCircle2 size={14} />
                          <span>ผลการตรวจสอบความเข้ากันรายชุดข้อมูล (ฝั่งศูนย์คุณธรรม × ฝั่งข้อมูลภายนอก)</span>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleStepDetailPanel(s.stepNumber, activePanel)}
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

                  {/* TAB 1: ดำเนินการ (Step explanation & criteria for both MDC & External sides) */}
                  {activePanel === 'actions' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                          gap: '10px'
                        }}
                      >
                        <div
                          style={{
                            padding: '10px 12px',
                            borderRadius: '9px',
                            background: '#ffffff',
                            border: '1px solid #bae6fd'
                          }}
                        >
                          <div
                            style={{
                              fontSize: '11px',
                              fontWeight: 800,
                              color: '#0369a1',
                              marginBottom: '6px',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '5px'
                            }}
                          >
                            <Compass size={13} color="#0284c7" />
                            <span>เกณฑ์ตรวจฝั่งข้อมูลศูนย์คุณธรรม ({result.internalCount} ชุด)</span>
                          </div>
                          <div style={{ color: '#1e293b', lineHeight: 1.55, fontSize: '11.5px' }}>
                            {s.mdcCheckCriteria.map((c, idx) => (
                              <div key={idx} style={{ marginBottom: idx < s.mdcCheckCriteria.length - 1 ? '4px' : 0 }}>
                                • {c}
                              </div>
                            ))}
                          </div>
                        </div>

                        <div
                          style={{
                            padding: '10px 12px',
                            borderRadius: '9px',
                            background: '#ffffff',
                            border: '1px solid #a7f3d0'
                          }}
                        >
                          <div
                            style={{
                              fontSize: '11px',
                              fontWeight: 800,
                              color: '#047857',
                              marginBottom: '6px',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '5px'
                            }}
                          >
                            <Globe size={13} color="#059669" />
                            <span>เกณฑ์ตรวจฝั่งข้อมูลภายนอก ({result.externalCount} ชุด)</span>
                          </div>
                          <div style={{ color: '#1e293b', lineHeight: 1.55, fontSize: '11.5px' }}>
                            {s.externalCheckCriteria.map((c, idx) => (
                              <div key={idx} style={{ marginBottom: idx < s.externalCheckCriteria.length - 1 ? '4px' : 0 }}>
                                • {c}
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div
                        style={{
                          padding: '9px 12px',
                          borderRadius: '9px',
                          background: '#ffffff',
                          border: '1px solid #c7d2fe',
                          color: '#1e293b',
                          lineHeight: 1.55
                        }}
                      >
                        <div style={{ fontSize: '11px', fontWeight: 800, color: '#4338ca', marginBottom: '4px' }}>
                          ลำดับการดำเนินการตรวจสอบในขั้นตอนนี้:
                        </div>
                        {s.actionsPerformed.map((act, aIdx) => (
                          <div key={aIdx} style={{ marginBottom: aIdx < s.actionsPerformed.length - 1 ? '4px' : 0 }}>
                            {aIdx + 1}. {act}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* TAB 2: ผลลัพธ์ (Per-dataset real inspection table covering both MDC & External sides) */}
                  {activePanel === 'output' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {/* Summary Headline */}
                      <div
                        style={{
                          padding: '8px 11px',
                          borderRadius: '8px',
                          background: '#ffffff',
                          border: `1px solid ${theme.border}`,
                          color: theme.text,
                          fontWeight: 700,
                          lineHeight: 1.5,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '7px'
                        }}
                      >
                        {s.score >= 75 ? (
                          <CheckCircle2 size={14} style={{ flexShrink: 0 }} />
                        ) : s.score > 0 ? (
                          <AlertTriangle size={14} style={{ flexShrink: 0 }} />
                        ) : (
                          <XCircle size={14} style={{ flexShrink: 0 }} />
                        )}
                        <span>{s.summary}</span>
                      </div>

                      {/* 4-Column Inspection Table */}
                      <div
                        style={{
                          overflowX: 'auto',
                          maxHeight: '300px',
                          overflowY: 'auto',
                          borderRadius: '9px',
                          border: '1px solid #a7f3d0',
                          background: '#ffffff'
                        }}
                      >
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px', textAlign: 'left' }}>
                          <thead>
                            <tr
                              style={{
                                background: '#f0fdf4',
                                borderBottom: '1.5px solid #bbf7d0',
                                position: 'sticky',
                                top: 0,
                                zIndex: 1
                              }}
                            >
                              <th style={{ padding: '7px 10px', fontWeight: 800, color: '#065f46', whiteSpace: 'nowrap' }}>
                                ฝั่งข้อมูล
                              </th>
                              <th style={{ padding: '7px 10px', fontWeight: 800, color: '#065f46', minWidth: '180px' }}>
                                ชุดข้อมูลที่นำมา Synergy
                              </th>
                              <th style={{ padding: '7px 10px', fontWeight: 800, color: '#065f46', minWidth: '160px' }}>
                                สิ่งที่ตรวจสอบ / จุดเชื่อมโยง
                              </th>
                              <th style={{ padding: '7px 10px', fontWeight: 800, color: '#065f46', minWidth: '200px' }}>
                                ผลลัพธ์และสถานะ
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {s.datasetRows.map((row, rIdx) => {
                              const isMdc = row.side === 'mdc';
                              const statusBadgeStyle =
                                row.status === 'pass'
                                  ? { bg: '#dcfce7', color: '#166534', border: '#86efac', label: 'ผ่านเกณฑ์' }
                                  : row.status === 'warning'
                                    ? { bg: '#fef3c7', color: '#92400e', border: '#fcd34d', label: 'ข้อควรระวัง' }
                                    : { bg: '#fee2e2', color: '#991b1b', border: '#fca5a5', label: 'ไม่พร้อม' };

                              return (
                                <tr
                                  key={`${row.side}_${row.datasetId}_${rIdx}`}
                                  style={{
                                    borderBottom: rIdx < s.datasetRows.length - 1 ? '1px solid #f1f5f9' : 'none',
                                    background: rIdx % 2 === 0 ? '#ffffff' : '#f8fafc'
                                  }}
                                >
                                  <td style={{ padding: '8px 10px', verticalAlign: 'top', whiteSpace: 'nowrap' }}>
                                    <span
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '4px',
                                        padding: '2px 8px',
                                        borderRadius: '999px',
                                        fontSize: '10px',
                                        fontWeight: 800,
                                        background: isMdc ? '#e0f2fe' : '#d1fae5',
                                        color: isMdc ? '#0369a1' : '#047857',
                                        border: isMdc ? '1px solid #bae6fd' : '1px solid #a7f3d0'
                                      }}
                                    >
                                      {isMdc ? '🏛️ ศูนย์คุณธรรม' : '🌐 ข้อมูลภายนอก'}
                                    </span>
                                  </td>
                                  <td style={{ padding: '8px 10px', verticalAlign: 'top' }}>
                                    <div style={{ fontWeight: 700, color: '#0f172a', lineHeight: 1.35 }}>
                                      {row.datasetName}
                                    </div>
                                    <div style={{ fontSize: '10px', color: '#64748b', marginTop: '2px' }}>
                                      {row.agency}
                                    </div>
                                  </td>
                                  <td style={{ padding: '8px 10px', verticalAlign: 'top', color: '#334155', lineHeight: 1.4 }}>
                                    {row.checkedAspect}
                                  </td>
                                  <td style={{ padding: '8px 10px', verticalAlign: 'top', color: '#1e293b', lineHeight: 1.4 }}>
                                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px' }}>
                                      <span
                                        style={{
                                          flexShrink: 0,
                                          padding: '1px 7px',
                                          borderRadius: '999px',
                                          fontSize: '10px',
                                          fontWeight: 800,
                                          background: statusBadgeStyle.bg,
                                          color: statusBadgeStyle.color,
                                          border: `1px solid ${statusBadgeStyle.border}`
                                        }}
                                      >
                                        {statusBadgeStyle.label}
                                      </span>
                                      <span>{row.finding}</span>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      {/* Recommendations if any */}
                      {s.recommendations.length > 0 && (
                        <div
                          style={{
                            padding: '9px 12px',
                            borderRadius: '8px',
                            background: '#fffbeb',
                            border: '1px solid #fde68a',
                            color: '#92400e',
                            fontSize: '11.5px',
                            lineHeight: 1.5
                          }}
                        >
                          <div style={{ fontWeight: 800, marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <AlertTriangle size={13} color="#d97706" />
                            <span>ข้อเสนอแนะเชิงเทคนิคสำหรับขั้นตอนนี้:</span>
                          </div>
                          {s.recommendations.map((rec, recIdx) => (
                            <div key={recIdx} style={{ marginBottom: recIdx < s.recommendations.length - 1 ? '3px' : 0 }}>
                              • {rec}
                            </div>
                          ))}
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

      {/* GATE 3: PAIRWISE STATISTICAL READINESS CARD (Inner-Join, Pearson r vs Spearman ρ, Count vs Rate, Bivariate Outliers) */}
      {isRunCompleted && result.pairwiseStats && (
        <div
          style={{
            marginTop: '14px',
            padding: '16px 18px',
            borderRadius: '14px',
            background: 'linear-gradient(135deg, #f0f9ff 0%, #f8fafc 100%)',
            border: '1.5px solid #7dd3fc',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            fontFamily: "'Kanit', sans-serif"
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <div style={{ fontSize: '15.5px', fontWeight: 800, color: '#0f172a' }}>
                ด่านที่ 3: รายงานความพร้อมเชิงสถิติ 2 ฝั่ง (Pairwise Statistical Readiness)
              </div>
              <div style={{ fontSize: '13.5px', color: '#475569' }}>
                {result.pairwiseStats.statisticalSummaryLine}
              </div>
            </div>

            <span
              style={{
                fontSize: '13px',
                fontWeight: 800,
                padding: '5px 12px',
                borderRadius: '999px',
                background: result.pairwiseStats.recommendedMethod === 'spearman' ? '#eef2ff' : '#ecfdf5',
                color: result.pairwiseStats.recommendedMethod === 'spearman' ? '#4338ca' : '#047857',
                border:
                  result.pairwiseStats.recommendedMethod === 'spearman'
                    ? '1px solid #a5b4fc'
                    : '1px solid #6ee7b7'
              }}
            >
              สูตรแนะนำ: {result.pairwiseStats.recommendedMethod === 'spearman' ? 'Spearman Rank (ρ)' : 'Pearson Linear (r)'}
            </span>
          </div>

          {/* 4 Pairwise Stat Tiles */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '10px' }}>
            <div style={{ background: '#ffffff', borderRadius: '10px', padding: '10px 13px', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '12.5px', color: '#64748b', fontWeight: 700 }}>Inner-Join พื้นที่ 2 ฝั่ง</div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: result.pairwiseStats.innerJoinRatePct >= 85 ? '#059669' : '#d97706' }}>
                {result.pairwiseStats.matchedCount} / {result.pairwiseStats.totalReferenceAreas} ({result.pairwiseStats.innerJoinRatePct}%)
              </div>
              <div style={{ fontSize: '12px', color: '#64748b' }}>
                MDC: {result.pairwiseStats.internalMetricColumn} × ภายนอก: {result.pairwiseStats.externalMetricColumn}
              </div>
            </div>

            <div style={{ background: '#ffffff', borderRadius: '10px', padding: '10px 13px', border: result.pairwiseStats.recommendedMethod === 'pearson' ? '1.5px solid #059669' : '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '12.5px', color: '#64748b', fontWeight: 700 }}>
                Pearson Correlation (r) {result.pairwiseStats.recommendedMethod === 'pearson' ? '★ แนะนำ' : ''}
              </div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: '#0284c7' }}>
                {result.pairwiseStats.pearsonR !== null
                  ? `${result.pairwiseStats.pearsonR >= 0 ? '+' : ''}${result.pairwiseStats.pearsonR.toFixed(3)}`
                  : 'N/A'}
              </div>
              <div style={{ fontSize: '12px', color: '#64748b' }}>ความสัมพันธ์เชิงเส้นตรง</div>
            </div>

            <div style={{ background: '#ffffff', borderRadius: '10px', padding: '10px 13px', border: result.pairwiseStats.recommendedMethod === 'spearman' ? '1.5px solid #4338ca' : '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '12.5px', color: '#64748b', fontWeight: 700 }}>
                Spearman Rank (ρ) {result.pairwiseStats.recommendedMethod === 'spearman' ? '★ แนะนำ' : ''}
              </div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: '#4338ca' }}>
                {result.pairwiseStats.spearmanRho !== null
                  ? `${result.pairwiseStats.spearmanRho >= 0 ? '+' : ''}${result.pairwiseStats.spearmanRho.toFixed(3)}`
                  : 'N/A'}
              </div>
              <div style={{ fontSize: '12px', color: '#64748b' }}>ทนทานต่อข้อมูลเบ้และ Outlier</div>
            </div>

            <div style={{ background: '#ffffff', borderRadius: '10px', padding: '10px 13px', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '12.5px', color: '#64748b', fontWeight: 700 }}>นัยสำคัญ &amp; ขนาดตัวอย่าง</div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: result.pairwiseStats.lowSampleWarning ? '#d97706' : '#0f172a' }}>
                n = {result.pairwiseStats.matchedCount}
              </div>
              <div style={{ fontSize: '12px', color: '#64748b' }}>
                {result.pairwiseStats.pValueApprox !== null ? `p-value ≈ ${result.pairwiseStats.pValueApprox}` : 'ไม่พอนัยสำคัญ'}
              </div>
            </div>
          </div>

          {/* Method Rationale */}
          <div style={{ fontSize: '13.5px', color: '#1e293b', background: '#ffffff', padding: '10px 13px', borderRadius: '10px', border: '1px solid #e2e8f0', lineHeight: 1.55 }}>
            <strong>เหตุผลในการเลือกสูตร:</strong> {result.pairwiseStats.recommendedMethodReason}
          </div>

          {/* Scale / Unit Warning & Low Sample Warning */}
          {result.pairwiseStats.scaleMismatchWarning && (
            <div style={{ padding: '10px 13px', borderRadius: '10px', background: '#fffbeb', border: '1px solid #fcd34d', color: '#92400e', fontSize: '13.5px', fontWeight: 600 }}>
              ⚠️ <strong>Scale / Unit Warning:</strong> {result.pairwiseStats.scaleMismatchWarning}
            </div>
          )}

          {result.pairwiseStats.lowSampleWarning && (
            <div style={{ padding: '9px 13px', borderRadius: '10px', background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: '13px', fontWeight: 600 }}>
              ⚠️ <strong>คำเตือนขนาดตัวอย่าง:</strong> จับคู่ได้เพียง n = {result.pairwiseStats.matchedCount} พื้นที่ (น้อยกว่า 15) ควรตีความความสัมพันธ์ร่วมกับบริบทเชิงคุณภาพ
            </div>
          )}

          {/* Missing Provinces Lists */}
          {(result.pairwiseStats.missingOnExternal.length > 0 || result.pairwiseStats.missingOnInternal.length > 0) && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '10px', fontSize: '12.5px' }}>
              {result.pairwiseStats.missingOnExternal.length > 0 && (
                <div style={{ padding: '8px 11px', borderRadius: '9px', background: '#ffffff', border: '1px solid #e2e8f0', color: '#475569' }}>
                  <strong>จังหวัดที่มีฝั่งศูนย์คุณธรรมแต่ไม่พบฝั่งภายนอก:</strong> {result.pairwiseStats.missingOnExternal.join(', ')}
                </div>
              )}
              {result.pairwiseStats.missingOnInternal.length > 0 && (
                <div style={{ padding: '8px 11px', borderRadius: '9px', background: '#ffffff', border: '1px solid #e2e8f0', color: '#475569' }}>
                  <strong>จังหวัดที่มีฝั่งภายนอกแต่ไม่พบฝั่งศูนย์คุณธรรม:</strong> {result.pairwiseStats.missingOnInternal.join(', ')}
                </div>
              )}
            </div>
          )}

          {/* Bivariate Outliers (X-Y Divergent Provinces) */}
          {result.pairwiseStats.bivariateOutliers.length > 0 && (
            <div style={{ background: '#ffffff', borderRadius: '10px', border: '1px solid #e2e8f0', padding: '10px 13px' }}>
              <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a', marginBottom: '6px' }}>
                🎯 พื้นที่สวนทางเชิงนโยบาย (Bivariate Outliers — X × Y) ที่จะถูกส่งให้ AI วิเคราะห์เป็นพิเศษ:
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                {result.pairwiseStats.bivariateOutliers.map((bo) => (
                  <div key={bo.area} style={{ fontSize: '13px', color: '#334155', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px', padding: '4px 8px', borderRadius: '7px', background: '#f8fafc' }}>
                    <span>
                      <strong>{bo.area}</strong> (MDC={bo.internalValue.toLocaleString()}, ภายนอก={bo.externalValue.toLocaleString()}, z={bo.residualZ})
                    </span>
                    <span style={{ fontSize: '12px', fontWeight: 700, color: bo.residualZ > 0 ? '#b91c1c' : '#047857' }}>
                      {bo.directionLabel}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
