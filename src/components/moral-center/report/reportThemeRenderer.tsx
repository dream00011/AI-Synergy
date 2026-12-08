import React from 'react';
import type {
  ReportBlock,
  ReportDocument,
  ReportKpiItem,
  ReportTableData
} from './reportTypes';
import type {
  ReportTemplateMeta,
  ReportTemplateThemeSpec
} from './reportTemplates';

/**
 * คืนสไตล์กล่อง Header / Callout / Text ให้เข้ากับ Visual Theme ของทั้ง 6 Template
 */
export function getThemedTextBoxStyle(
  block: ReportBlock,
  theme: ReportTemplateThemeSpec
): React.CSSProperties {
  if (block.type === 'header') {
    const base: React.CSSProperties = {
      padding: theme.headerPadding,
      borderRadius: theme.headerRadius,
      background: block.textStyle?.backgroundColor || theme.headerBg,
      border: theme.headerBorder,
      color: theme.headerTextColor,
      height: '100%',
      boxSizing: 'border-box',
      position: 'relative',
      overflow: 'hidden'
    };

    if (theme.headerVariant === 'official-masthead') {
      return {
        ...base,
        borderLeft: `6px solid ${theme.primaryColor}`,
        borderBottom: `3px solid ${theme.secondaryColor}`
      };
    }
    if (theme.headerVariant === 'dual-split') {
      return {
        ...base,
        borderLeft: `6px solid ${theme.primaryColor}`,
        borderRight: `6px solid ${theme.secondaryColor}`
      };
    }
    if (theme.headerVariant === 'editorial-accent') {
      return {
        ...base,
        borderLeft: `6px solid ${theme.secondaryColor}`
      };
    }
    if (theme.headerVariant === 'dark-executive' || theme.headerVariant === 'hero-keynote' || theme.headerVariant === 'bento-topbar') {
      return {
        ...base,
        boxShadow: '0 8px 22px rgba(15, 23, 42, 0.14)'
      };
    }
    return base;
  }

  if (block.type === 'callout') {
    const accent = block.accentColor || theme.primaryColor;
    return {
      padding: '15px 18px',
      borderRadius: theme.cardRadius,
      background: block.textStyle?.backgroundColor || theme.calloutBg,
      border: theme.calloutBorder,
      borderLeft: `5px solid ${accent}`,
      boxShadow: theme.cardShadow,
      height: '100%',
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center'
    };
  }

  // Standard text block
  return {
    padding: '15px 18px',
    borderRadius: theme.cardRadius,
    background: block.textStyle?.backgroundColor || theme.textBg,
    border: theme.textBorder,
    boxShadow: theme.cardShadow,
    height: '100%',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column'
  };
}

export function getThemedBadgeStyle(
  block: ReportBlock,
  theme: ReportTemplateThemeSpec
): React.CSSProperties {
  if (block.type === 'header' && theme.headerIsDark) {
    return {
      fontSize: '11.5px',
      fontWeight: 700,
      letterSpacing: '0.02em',
      color: '#ffffff',
      background: 'rgba(255, 255, 255, 0.16)',
      border: '1px solid rgba(255, 255, 255, 0.28)',
      padding: '3px 11px',
      borderRadius: '999px',
      display: 'inline-block'
    };
  }
  const accent = block.accentColor || theme.primaryColor;
  return {
    fontSize: '11.5px',
    fontWeight: 800,
    letterSpacing: '0.015em',
    color: accent,
    background: `${accent}16`,
    border: `1px solid ${accent}33`,
    padding: '3px 10px',
    borderRadius: '999px',
    display: 'inline-block'
  };
}

/**
 * การ์ด KPI สไตล์ Executive Modern ปรับหน้าตาตาม Template Theme
 */
export const ThemedKpiRow: React.FC<{
  kpis: ReportKpiItem[];
  theme: ReportTemplateThemeSpec;
}> = ({ kpis, theme }) => {
  const cols = Math.min(4, Math.max(1, kpis.length));
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gap: '12px',
        height: '100%'
      }}
    >
      {kpis.map((k, idx) => {
        const accent = k.accentColor || theme.chartPalette[idx % theme.chartPalette.length];
        const isTopAccent = theme.kpiStyle === 'top-accent' || theme.kpiStyle === 'hero-bold';
        const isBento = theme.kpiStyle === 'bento-crisp';
        const isEditorial = theme.kpiStyle === 'editorial-clean';

        return (
          <div
            key={k.id}
            style={{
              padding: theme.kpiStyle === 'hero-bold' ? '16px 18px' : '13px 16px',
              borderRadius: theme.cardRadius,
              background: theme.kpiCardBg,
              border: theme.kpiCardBorder,
              borderTop: isTopAccent ? `4px solid ${accent}` : theme.kpiCardBorder,
              borderLeft: !isTopAccent && !isBento ? `5px solid ${accent}` : theme.kpiCardBorder,
              boxShadow: theme.cardShadow,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '4px',
              fontFamily: theme.bodyFont
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
              <span
                style={{
                  fontSize: '12.5px',
                  fontWeight: 700,
                  color: '#475569',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                {(isBento || isEditorial) && (
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: accent, flexShrink: 0 }} />
                )}
                <span>{k.label}</span>
              </span>
              {k.badge && (
                <span
                  style={{
                    fontSize: '10.5px',
                    fontWeight: 700,
                    color: accent,
                    background: `${accent}14`,
                    border: `1px solid ${accent}2e`,
                    padding: '1px 7px',
                    borderRadius: '999px',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {k.badge}
                </span>
              )}
            </div>

            <div
              style={{
                fontSize: theme.kpiStyle === 'hero-bold' ? '30px' : '26px',
                fontWeight: 800,
                color: accent,
                fontFamily: theme.numberFont,
                fontVariantNumeric: 'tabular-nums',
                lineHeight: 1.15,
                margin: '3px 0'
              }}
            >
              {k.value}
            </div>

            {k.sublabel && (
              <div style={{ fontSize: '12px', color: '#64748b', lineHeight: 1.35 }}>
                {k.sublabel}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

/**
 * ตารางสรุปข้อมูลสไตล์ Executive Modern ตาม Template Theme
 */
export const ThemedReportTable: React.FC<{
  tableData: ReportTableData;
  theme: ReportTemplateThemeSpec;
}> = ({ tableData, theme }) => {
  return (
    <div
      style={{
        borderRadius: theme.cardRadius,
        border: theme.cardBorder,
        boxShadow: theme.cardShadow,
        overflow: 'hidden',
        background: '#ffffff',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        fontFamily: theme.bodyFont
      }}
    >
      <div
        style={{
          padding: '10px 15px',
          background: theme.calloutAccentBg,
          borderBottom: theme.cardBorder,
          fontSize: '14px',
          fontWeight: 800,
          color: theme.primaryColor,
          fontFamily: theme.headingFont,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}
      >
        <span>{tableData.title}</span>
        <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#64748b' }}>
          {tableData.rows.length} รายการ
        </span>
      </div>
      <div style={{ overflowX: 'auto', flex: 1 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
          <thead>
            <tr style={{ background: theme.tableHeaderBg, color: theme.tableHeaderText }}>
              {tableData.columns.map((c, ci) => (
                <th
                  key={ci}
                  style={{
                    padding: '9px 13px',
                    textAlign: 'left',
                    fontWeight: 700,
                    fontFamily: theme.headingFont,
                    letterSpacing: '0.01em'
                  }}
                >
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tableData.rows.map((r, ri) => (
              <tr
                key={ri}
                style={{
                  background: ri % 2 === 0 ? '#ffffff' : theme.tableStripeBg,
                  borderBottom: '1px solid #e2e8f0'
                }}
              >
                {r.map((val, ci) => (
                  <td
                    key={ci}
                    style={{
                      padding: '8px 13px',
                      fontWeight: ci === 0 ? 700 : 400,
                      color: ci === 0 ? '#0f172a' : '#334155',
                      fontFamily: typeof val === 'number' ? theme.numberFont : theme.bodyFont,
                      fontVariantNumeric: 'tabular-nums'
                    }}
                  >
                    {val}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/**
 * แถบ Running Footer เรียบหรูประจำหน้า/สไลด์
 */
export const ReportPageFooter: React.FC<{
  doc: ReportDocument;
  pageIndex: number;
  totalPages: number;
  isPresentation: boolean;
  theme: ReportTemplateThemeSpec;
}> = ({ doc, pageIndex, totalPages, isPresentation, theme }) => {
  return (
    <div
      style={{
        marginTop: '12px',
        paddingTop: '8px',
        borderTop: theme.footerBorder,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
        fontSize: '11.5px',
        fontWeight: 600,
        color: theme.footerTextColor,
        fontFamily: theme.bodyFont,
        flexShrink: 0
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
        <span
          style={{
            width: '7px',
            height: '7px',
            borderRadius: '2px',
            background: theme.primaryColor,
            flexShrink: 0
          }}
        />
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          ศูนย์คุณธรรม (องค์การมหาชน) • {doc.sourceMeta?.domainTitle || doc.title}
        </span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0, fontFamily: theme.numberFont }}>
        <span>{doc.sourceMeta?.userTier ? `Account ${doc.sourceMeta.userTier}` : 'Synergy Analytics'}</span>
        <span
          style={{
            padding: '1px 8px',
            borderRadius: '999px',
            background: `${theme.primaryColor}12`,
            color: theme.primaryColor,
            fontWeight: 800
          }}
        >
          {isPresentation ? `สไลด์ ${pageIndex + 1} / ${totalPages}` : `หน้า ${pageIndex + 1} / ${totalPages}`}
        </span>
      </div>
    </div>
  );
};

/**
 * ภาพตัวอย่างจำลอง (Visual Wireframe Mini-Preview) สำหรับหน้าต่างเลือก 6 Template
 */
export const TemplateMiniWireframe: React.FC<{ tpl: ReportTemplateMeta }> = ({ tpl }) => {
  const th = tpl.theme;
  return (
    <div
      style={{
        width: '100%',
        height: '108px',
        borderRadius: '10px',
        background: th.pageBg,
        border: th.pageBorder,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        boxShadow: 'inset 0 1px 2px rgba(15,23,42,0.04)'
      }}
    >
      {/* Mini Top Accent */}
      <div style={{ height: '4px', background: th.topAccentBar, flexShrink: 0 }} />

      <div style={{ flex: 1, padding: '7px 8px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
        {/* Mini Header */}
        <div
          style={{
            height: tpl.previewLayout === 'deck' ? '26px' : '18px',
            borderRadius: '5px',
            background: th.headerBg,
            border: th.headerIsDark ? 'none' : `1px solid ${th.primaryColor}33`,
            borderLeft: !th.headerIsDark ? `3px solid ${th.primaryColor}` : undefined,
            padding: '3px 6px',
            display: 'flex',
            alignItems: 'center',
            gap: '4px'
          }}
        >
          <div style={{ width: '48%', height: '5px', borderRadius: '3px', background: th.headerIsDark ? '#ffffff' : th.primaryColor, opacity: 0.9 }} />
          <div style={{ width: '20%', height: '4px', borderRadius: '3px', background: th.headerIsDark ? 'rgba(255,255,255,0.45)' : th.secondaryColor, marginLeft: 'auto' }} />
        </div>

        {/* Mini Layout Body per Template */}
        {tpl.previewLayout === 'brief' && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '4px', height: '16px' }}>
              {[0, 1, 2].map((i) => (
                <div key={i} style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderTop: `2px solid ${th.chartPalette[i]}`, borderRadius: '3px' }} />
              ))}
            </div>
            <div style={{ flex: 1, background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '4px', display: 'flex', alignItems: 'flex-end', gap: '4px', padding: '5px 8px' }}>
              {[45, 72, 60, 88, 66, 80].map((h, i) => (
                <div key={i} style={{ flex: 1, height: `${h}%`, background: th.chartPalette[i % 2], borderRadius: '2px 2px 0 0', opacity: 0.85 }} />
              ))}
            </div>
          </>
        )}

        {tpl.previewLayout === 'boardroom' && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px', height: '15px' }}>
              {[0, 1, 2, 3].map((i) => (
                <div key={i} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderTop: `2px solid ${th.chartPalette[i]}`, borderRadius: '3px' }} />
              ))}
            </div>
            <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
              {[0, 1].map((g) => (
                <div key={g} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '4px', display: 'flex', alignItems: 'flex-end', gap: '3px', padding: '4px 6px' }}>
                  {[55, 80, 62, 90].map((h, i) => (
                    <div key={i} style={{ flex: 1, height: `${h}%`, background: th.chartPalette[(i + g) % 3], borderRadius: '2px 2px 0 0', opacity: 0.85 }} />
                  ))}
                </div>
              ))}
            </div>
          </>
        )}

        {tpl.previewLayout === 'split' && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px', height: '18px' }}>
              <div style={{ background: '#ecfdf5', borderLeft: `3px solid ${th.primaryColor}`, borderRadius: '3px' }} />
              <div style={{ background: '#f0f9ff', borderLeft: `3px solid ${th.secondaryColor}`, borderRadius: '3px' }} />
            </div>
            <div style={{ flex: 1, background: '#ffffff', border: '1px solid #d1fae5', borderRadius: '4px', display: 'flex', alignItems: 'flex-end', gap: '4px', padding: '4px 8px' }}>
              {[60, 75, 50, 88, 70, 82].map((h, i) => (
                <div key={i} style={{ flex: 1, height: `${h}%`, background: i % 2 === 0 ? th.primaryColor : th.secondaryColor, borderRadius: '2px 2px 0 0', opacity: 0.85 }} />
              ))}
            </div>
          </>
        )}

        {tpl.previewLayout === 'story' && (
          <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '5px' }}>
            <div style={{ background: '#ffffff', border: '1px solid #e0e7ff', borderRadius: '4px', display: 'flex', alignItems: 'flex-end', gap: '4px', padding: '5px 7px' }}>
              {[42, 68, 86, 62, 94].map((h, i) => (
                <div key={i} style={{ flex: 1, height: `${h}%`, background: th.chartPalette[i % 2], borderRadius: '2px 2px 0 0', opacity: 0.88 }} />
              ))}
            </div>
            <div style={{ background: '#f5f3ff', border: '1px solid #ddd6fe', borderLeft: `3px solid ${th.secondaryColor}`, borderRadius: '4px', padding: '5px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
              <div style={{ height: '4px', width: '75%', background: th.primaryColor, borderRadius: '2px', opacity: 0.7 }} />
              <div style={{ height: '3px', width: '92%', background: '#94a3b8', borderRadius: '2px', opacity: 0.5 }} />
              <div style={{ height: '3px', width: '80%', background: '#94a3b8', borderRadius: '2px', opacity: 0.5 }} />
            </div>
          </div>
        )}

        {tpl.previewLayout === 'deck' && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '5px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px', height: '24px' }}>
              {[0, 1, 2].map((i) => (
                <div key={i} style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderTop: `2.5px solid ${th.chartPalette[i]}`, borderRadius: '4px' }} />
              ))}
            </div>
            <div style={{ flex: 1, background: '#eff6ff', borderLeft: `3px solid ${th.primaryColor}`, borderRadius: '4px' }} />
          </div>
        )}

        {tpl.previewLayout === 'matrix' && (
          <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: '1fr 1fr', gap: '4px' }}>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '5px', padding: '3px 5px', display: 'flex', alignItems: 'flex-end', gap: '2px' }}>
                <div style={{ flex: 1, height: '55%', background: th.chartPalette[i % 4], borderRadius: '1px', opacity: 0.8 }} />
                <div style={{ flex: 1, height: '82%', background: th.chartPalette[(i + 1) % 4], borderRadius: '1px', opacity: 0.8 }} />
                <div style={{ flex: 1, height: '68%', background: th.chartPalette[(i + 2) % 4], borderRadius: '1px', opacity: 0.8 }} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
