import React, { useState } from 'react';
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
  ShieldCheck
} from 'lucide-react';
import type { MultiDatasetCompatibilityResult } from '../data/dataCompatibilityEvaluator';

interface SynergyCompatibilityStepsPanelProps {
  result: MultiDatasetCompatibilityResult;
  onClose?: () => void;
}

type StepDetailTab = 'actions' | 'output';

export const SynergyCompatibilityStepsPanel: React.FC<SynergyCompatibilityStepsPanelProps> = ({
  result,
  onClose
}) => {
  const [openStepPanels, setOpenStepPanels] = useState<Record<number, StepDetailTab | null>>({});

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
      {/* Header Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
          paddingBottom: '12px',
          borderBottom: '1px solid #e2e8f0'
        }}
      >
        <div>
          <div
            style={{
              fontSize: '14px',
              fontWeight: 800,
              color: '#0f172a',
              display: 'flex',
              alignItems: 'center',
              gap: '7px'
            }}
          >
            <ShieldCheck size={17} color="#0284c7" />
            <span>ขั้นตอนการตรวจสอบความเข้ากันของข้อมูล (5 ขั้นตอนมาตรฐานสำหรับ Synergy)</span>
          </div>
          <div style={{ fontSize: '12px', color: '#64748b', marginTop: '3px' }}>
            กดปุ่ม <strong>ดำเนินการ</strong> เพื่อดูเกณฑ์และขั้นตอนตรวจทั้งฝั่งศูนย์คุณธรรมและข้อมูลภายนอก หรือกด <strong>ผลลัพธ์</strong> เพื่อดูผลการตรวจจริงรายชุดข้อมูล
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

      {/* 5-Step Fixed-Grid Taskbar List (Matches Repository Data Prep Taskbar Design) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {result.steps.map((s) => {
          const activePanel = openStepPanels[s.stepNumber] || null;
          const isActionsOpen = activePanel === 'actions';
          const isOutputOpen = activePanel === 'output';
          const theme = getScoreTheme(s.score);

          return (
            <div
              key={s.key}
              style={{
                borderRadius: '11px',
                border: activePanel ? '1.5px solid #94a3b8' : '1px solid #e2e8f0',
                background: '#ffffff',
                overflow: 'hidden',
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
                  <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a', lineHeight: 1.35 }}>
                    {s.title}
                  </div>
                  <div style={{ fontSize: '10px', color: '#64748b', marginTop: '2px' }}>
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
                    title={`คะแนนความเข้ากันได้ขั้นตอนที่ ${s.stepNumber}: ${s.score}%`}
                  >
                    <div
                      style={{
                        width: `${s.score}%`,
                        height: '100%',
                        borderRadius: '999px',
                        background: theme.gradient,
                        transition: 'width 0.25s ease'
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
                    {s.score}%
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
                    aria-expanded={isActionsOpen}
                    title="ดูเกณฑ์และขั้นตอนการตรวจสอบทั้งฝั่งศูนย์คุณธรรมและข้อมูลภายนอก"
                    onClick={() => toggleStepDetailPanel(s.stepNumber, 'actions')}
                    style={{
                      width: '100%',
                      padding: '5px 9px',
                      borderRadius: '8px',
                      border: isActionsOpen ? '1.5px solid #4f46e5' : '1px solid #c7d2fe',
                      background: isActionsOpen ? '#4f46e5' : '#eef2ff',
                      color: isActionsOpen ? '#ffffff' : '#4338ca',
                      fontSize: '11px',
                      fontWeight: 700,
                      cursor: 'pointer',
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
                    aria-expanded={isOutputOpen}
                    title="ดูผลลัพธ์การตรวจสอบรายชุดข้อมูลทั้งฝั่งศูนย์คุณธรรมและข้อมูลภายนอก"
                    onClick={() => toggleStepDetailPanel(s.stepNumber, 'output')}
                    style={{
                      width: '100%',
                      padding: '5px 9px',
                      borderRadius: '8px',
                      border: isOutputOpen ? '1.5px solid #059669' : '1px solid #a7f3d0',
                      background: isOutputOpen ? '#059669' : '#ecfdf5',
                      color: isOutputOpen ? '#ffffff' : '#047857',
                      fontSize: '11px',
                      fontWeight: 700,
                      cursor: 'pointer',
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
    </div>
  );
};
