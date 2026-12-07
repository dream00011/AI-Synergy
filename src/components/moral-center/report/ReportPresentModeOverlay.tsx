import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Play, X, Maximize2 } from 'lucide-react';
import { getAspectRatioSpec, type ReportDocument } from './reportTypes';
import { AnimatedReportChart } from './AnimatedReportChart';

export interface ReportPresentModeOverlayProps {
  document: ReportDocument;
  initialPageIndex?: number;
  onClose: () => void;
}

/**
 * โหมดนำเสนอเต็มจอ (Interactive Present Mode) — เล่นแอนิเมชันกราฟเคลื่อนไหวไล่จังหวะทุกครั้งที่เปลี่ยนสไลด์
 */
export const ReportPresentModeOverlay: React.FC<ReportPresentModeOverlayProps> = ({
  document: doc,
  initialPageIndex = 0,
  onClose
}) => {
  const [pageIdx, setPageIdx] = useState<number>(initialPageIndex);
  const [replayNonce, setReplayNonce] = useState<number>(1);
  const spec = getAspectRatioSpec(doc.aspectRatio);
  const activePage = doc.pages[pageIdx] || doc.pages[0];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        setPageIdx((prev) => {
          const next = Math.min(doc.pages.length - 1, prev + 1);
          if (next !== prev) setReplayNonce((n) => n + 1);
          return next;
        });
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setPageIdx((prev) => {
          const next = Math.max(0, prev - 1);
          if (next !== prev) setReplayNonce((n) => n + 1);
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [doc.pages.length, onClose]);

  if (!activePage) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: '#0f172a',
        display: 'flex',
        flexDirection: 'column',
        fontFamily: "'Kanit', sans-serif"
      }}
    >
      {/* Top Presenter Bar */}
      <div
        style={{
          padding: '12px 24px',
          background: '#1e293b',
          borderBottom: '1px solid #334155',
          color: '#f8fafc',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '14px',
          flexWrap: 'wrap'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Maximize2 size={17} color="#38bdf8" />
          <span style={{ fontSize: '16px', fontWeight: 800 }}>{doc.title}</span>
          <span style={{ fontSize: '12.5px', color: '#94a3b8', background: '#0f172a', padding: '3px 10px', borderRadius: '999px' }}>
            {spec.shortLabel} • สไลด์ {pageIdx + 1} / {doc.pages.length}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            type="button"
            disabled={pageIdx === 0}
            onClick={() => {
              setPageIdx((p) => Math.max(0, p - 1));
              setReplayNonce((n) => n + 1);
            }}
            style={{
              padding: '7px 14px',
              borderRadius: '9px',
              border: '1px solid #475569',
              background: pageIdx === 0 ? '#1e293b' : '#334155',
              color: pageIdx === 0 ? '#64748b' : '#ffffff',
              fontWeight: 700,
              cursor: pageIdx === 0 ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              fontFamily: 'inherit'
            }}
          >
            <ChevronLeft size={16} />
            <span>ก่อนหน้า</span>
          </button>

          <button
            type="button"
            disabled={pageIdx >= doc.pages.length - 1}
            onClick={() => {
              setPageIdx((p) => Math.min(doc.pages.length - 1, p + 1));
              setReplayNonce((n) => n + 1);
            }}
            style={{
              padding: '7px 14px',
              borderRadius: '9px',
              border: '1px solid #475569',
              background: pageIdx >= doc.pages.length - 1 ? '#1e293b' : '#334155',
              color: pageIdx >= doc.pages.length - 1 ? '#64748b' : '#ffffff',
              fontWeight: 700,
              cursor: pageIdx >= doc.pages.length - 1 ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              fontFamily: 'inherit'
            }}
          >
            <span>ถัดไป</span>
            <ChevronRight size={16} />
          </button>

          <button
            type="button"
            onClick={() => setReplayNonce((n) => n + 1)}
            style={{
              padding: '7px 16px',
              borderRadius: '9px',
              border: 'none',
              background: '#0284c7',
              color: '#ffffff',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontFamily: 'inherit'
            }}
          >
            <Play size={15} />
            <span>เล่นแอนิเมชันซ้ำ</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '7px 14px',
              borderRadius: '9px',
              border: '1px solid #ef4444',
              background: 'rgba(239, 68, 68, 0.16)',
              color: '#fecaca',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              fontFamily: 'inherit'
            }}
          >
            <X size={16} />
            <span>ออก (Esc)</span>
          </button>
        </div>
      </div>

      {/* Centered Slide Stage */}
      <div style={{ flex: 1, overflow: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
        <div
          key={`${activePage.id}-${replayNonce}`}
          style={{
            width: `${spec.widthPx}px`,
            maxWidth: '95vw',
            minHeight: `${spec.heightPx}px`,
            background: '#ffffff',
            borderRadius: '18px',
            padding: '28px 32px',
            boxShadow: '0 26px 70px rgba(0, 0, 0, 0.5)',
            display: 'grid',
            gridTemplateColumns: 'repeat(12, minmax(0, 1fr))',
            gap: '16px',
            alignContent: 'start'
          }}
        >
          {activePage.blocks.map((block) => (
            <div key={block.id} style={{ gridColumn: `span ${Math.max(3, Math.min(12, block.colSpan || 12))}` }}>
              {(block.type === 'header' || block.type === 'text' || block.type === 'callout') && (
                <div
                  style={{
                    padding: block.type === 'header' ? '4px 0' : '16px 18px',
                    borderRadius: '12px',
                    background:
                      block.textStyle?.backgroundColor ||
                      (block.type === 'callout' ? '#f0f9ff' : block.type === 'text' ? '#f8fafc' : 'transparent'),
                    border:
                      block.type === 'callout'
                        ? `1.5px solid ${block.accentColor || '#0284c7'}55`
                        : block.type === 'text'
                          ? '1px solid #e2e8f0'
                          : 'none',
                    fontFamily: block.textStyle?.fontFamily || "'Kanit', sans-serif",
                    fontSize: `${block.textStyle?.fontSize || 15}px`,
                    color: block.textStyle?.color || '#0f172a',
                    fontWeight: block.textStyle?.bold ? 700 : 400,
                    fontStyle: block.textStyle?.italic ? 'italic' : 'normal',
                    textDecoration: block.textStyle?.underline ? 'underline' : 'none',
                    textAlign: block.textStyle?.textAlign || 'left'
                  }}
                  dangerouslySetInnerHTML={{ __html: block.htmlContent || '' }}
                />
              )}

              {block.type === 'kpi-row' && block.kpis && (
                <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(4, block.kpis.length)}, minmax(0, 1fr))`, gap: '12px' }}>
                  {block.kpis.map((k) => (
                    <div
                      key={k.id}
                      style={{
                        padding: '14px 16px',
                        borderRadius: '12px',
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        borderLeft: `5px solid ${k.accentColor}`
                      }}
                    >
                      <div style={{ fontSize: '13px', fontWeight: 700, color: '#475569' }}>{k.label}</div>
                      <div style={{ fontSize: '26px', fontWeight: 800, color: k.accentColor, margin: '4px 0' }}>{k.value}</div>
                      {k.sublabel && <div style={{ fontSize: '12.5px', color: '#64748b' }}>{k.sublabel}</div>}
                    </div>
                  ))}
                </div>
              )}

              {block.type === 'chart' && block.chartConfig && (
                <AnimatedReportChart
                  config={{
                    ...block.chartConfig,
                    animation: {
                      ...block.chartConfig.animation,
                      replayNonce
                    }
                  }}
                  heightPx={block.heightPx || 380}
                  hideChrome={true}
                />
              )}

              {block.type === 'table' && block.tableData && (
                <div style={{ borderRadius: '12px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
                  <div style={{ padding: '10px 14px', background: '#f1f5f9', fontWeight: 800, fontSize: '14.5px', color: '#0f172a' }}>
                    {block.tableData.title}
                  </div>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13.5px' }}>
                    <thead>
                      <tr style={{ background: '#0f172a', color: '#ffffff' }}>
                        {block.tableData.columns.map((c, ci) => (
                          <th key={ci} style={{ padding: '8px 12px', textAlign: 'left', fontWeight: 700 }}>{c}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {block.tableData.rows.map((r, ri) => (
                        <tr key={ri} style={{ background: ri % 2 === 0 ? '#ffffff' : '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                          {r.map((val, ci) => (
                            <td key={ci} style={{ padding: '7px 12px', fontWeight: ci === 0 ? 700 : 400 }}>{val}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
