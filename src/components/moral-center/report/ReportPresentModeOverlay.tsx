import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Play, X, Maximize2 } from 'lucide-react';
import { getAspectRatioSpec, type ReportDocument } from './reportTypes';
import { computeFullCanvasGridRows, getTemplateThemeSpec } from './reportTemplates';
import {
  ReportPageFooter,
  ThemedKpiRow,
  ThemedReportTable,
  getThemedBadgeStyle,
  getThemedTextBoxStyle
} from './reportThemeRenderer';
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
  const theme = getTemplateThemeSpec(doc.templateId);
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

      {/* Centered Slide Stage — Full-Canvas Synced Theme */}
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ flex: 1, overflow: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}
      >
        <style>{`
          .mdc-dark-header, .mdc-dark-header * { color: #ffffff !important; }
          .mdc-dark-header p, .mdc-dark-header small { color: rgba(255,255,255,0.88) !important; }
        `}</style>
        <div
          key={`${activePage.id}-${replayNonce}`}
          style={{
            width: `${spec.widthPx}px`,
            maxWidth: '95vw',
            minHeight: `${spec.heightPx}px`,
            background: theme.pageBg,
            borderRadius: '18px',
            border: theme.pageBorder,
            padding: theme.pagePadding,
            paddingTop: `calc(${theme.topAccentHeight}px + 16px)`,
            boxShadow: '0 26px 70px rgba(0, 0, 0, 0.5)',
            display: 'flex',
            flexDirection: 'column',
            position: 'relative',
            boxSizing: 'border-box',
            fontFamily: theme.bodyFont
          }}
        >
          {/* Top Brand Bar */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: `${theme.topAccentHeight}px`,
              borderTopLeftRadius: '18px',
              borderTopRightRadius: '18px',
              background: theme.topAccentBar
            }}
          />

          <div
            style={{
              flex: 1,
              display: 'grid',
              gridTemplateColumns: 'repeat(12, minmax(0, 1fr))',
              gridTemplateRows: computeFullCanvasGridRows(activePage.blocks),
              gap: theme.gridGap,
              alignItems: 'stretch'
            }}
          >
            {activePage.blocks.map((block) => (
              <div
                key={block.id}
                style={{
                  gridColumn: `span ${Math.max(3, Math.min(12, block.colSpan || 12))}`,
                  minHeight: block.heightPx ? `${block.heightPx}px` : undefined,
                  height: '100%',
                  minWidth: 0
                }}
              >
                {(block.type === 'header' || block.type === 'text' || block.type === 'callout') && (
                  <div
                    className={block.type === 'header' && theme.headerIsDark ? 'mdc-dark-header' : undefined}
                    style={getThemedTextBoxStyle(block, theme)}
                  >
                    {block.badgeText && (
                      <div style={{ marginBottom: '7px' }}>
                        <span style={getThemedBadgeStyle(block, theme)}>{block.badgeText}</span>
                      </div>
                    )}
                    <div
                      style={{
                        fontFamily:
                          block.textStyle?.fontFamily ||
                          (block.type === 'header' ? theme.headingFont : theme.bodyFont),
                        fontSize: `${block.textStyle?.fontSize || (block.type === 'header' ? 21 : 15)}px`,
                        color:
                          block.type === 'header'
                            ? theme.headerTextColor
                            : block.textStyle?.color || '#0f172a',
                        fontWeight: block.textStyle?.bold ? 700 : 400,
                        fontStyle: block.textStyle?.italic ? 'italic' : 'normal',
                        textDecoration: block.textStyle?.underline ? 'underline' : 'none',
                        textAlign: block.textStyle?.textAlign || 'left',
                        lineHeight: block.type === 'header' ? 1.38 : 1.68
                      }}
                      dangerouslySetInnerHTML={{ __html: block.htmlContent || '' }}
                    />
                  </div>
                )}

                {block.type === 'kpi-row' && block.kpis && (
                  <ThemedKpiRow kpis={block.kpis} theme={theme} />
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
                    fontFamily={theme.bodyFont}
                    cardBorder={theme.cardBorder}
                    cardRadius={theme.cardRadius}
                    cardShadow={theme.cardShadow}
                  />
                )}

                {block.type === 'table' && block.tableData && (
                  <ThemedReportTable tableData={block.tableData} theme={theme} />
                )}
              </div>
            ))}
          </div>

          <ReportPageFooter
            doc={doc}
            pageIndex={pageIdx}
            totalPages={doc.pages.length}
            isPresentation={spec.category === 'presentation'}
            theme={theme}
          />
        </div>
      </div>
    </div>
  );
};
