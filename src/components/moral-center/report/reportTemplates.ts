import {
  getAspectRatioSpec,
  type ReportAnimationPreset,
  type ReportAspectRatio,
  type ReportBlock,
  type ReportDocument,
  type ReportFontFamily,
  type ReportPage,
  type ReportTemplateId
} from './reportTypes';

export interface ReportTemplateThemeSpec {
  id: ReportTemplateId;
  headingFont: ReportFontFamily;
  bodyFont: ReportFontFamily;
  numberFont: ReportFontFamily;
  fontBadgeLabel: string;
  primaryColor: string;
  secondaryColor: string;
  pageBg: string;
  pageBorder: string;
  topAccentBar: string;
  topAccentHeight: number;
  pagePadding: string;
  gridGap: string;
  headerVariant:
    | 'official-masthead'
    | 'dark-executive'
    | 'dual-split'
    | 'editorial-accent'
    | 'hero-keynote'
    | 'bento-topbar';
  headerIsDark: boolean;
  headerBg: string;
  headerTextColor: string;
  headerSubColor: string;
  headerBorder: string;
  headerPadding: string;
  headerRadius: string;
  cardBg: string;
  cardBorder: string;
  cardRadius: string;
  cardShadow: string;
  kpiCardBg: string;
  kpiCardBorder: string;
  kpiStyle: 'top-accent' | 'left-accent' | 'soft-tinted' | 'editorial-clean' | 'hero-bold' | 'bento-crisp';
  calloutBg: string;
  calloutBorder: string;
  calloutAccentBg: string;
  textBg: string;
  textBorder: string;
  tableHeaderBg: string;
  tableHeaderText: string;
  tableStripeBg: string;
  footerBorder: string;
  footerTextColor: string;
  chartPalette: string[];
}

export interface ReportTemplateMeta {
  id: ReportTemplateId;
  code: string;
  name: string;
  shortName: string;
  description: string;
  recommendedRatio: ReportAspectRatio;
  accentColor: string;
  previewLayout: 'brief' | 'boardroom' | 'split' | 'story' | 'deck' | 'matrix';
  theme: ReportTemplateThemeSpec;
}

export const SYNERGY_REPORT_TEMPLATES: ReportTemplateMeta[] = [
  {
    id: 'official-policy-brief',
    code: 'T1',
    name: 'Official Policy Brief (รายงานนโยบายทางการ)',
    shortName: 'Policy Brief',
    description: 'รายงานราชการและนโยบายระดับสูงโทนกรมท่า–ทอง ฟอนต์ Sarabun อ่านทางการสบายตา เต็มหน้า A4 แนวตั้ง',
    recommendedRatio: 'a4-portrait',
    accentColor: '#0f2b5b',
    previewLayout: 'brief',
    theme: {
      id: 'official-policy-brief',
      headingFont: "'Kanit', sans-serif",
      bodyFont: "'Sarabun', sans-serif",
      numberFont: "'IBM Plex Sans Thai', sans-serif",
      fontBadgeLabel: 'Sarabun + Kanit',
      primaryColor: '#0f2b5b',
      secondaryColor: '#b45309',
      pageBg: '#ffffff',
      pageBorder: '1px solid #cbd5e1',
      topAccentBar: 'linear-gradient(90deg, #0f2b5b 0%, #1e3a8a 75%, #b45309 100%)',
      topAccentHeight: 7,
      pagePadding: '20px 24px 14px 24px',
      gridGap: '14px',
      headerVariant: 'official-masthead',
      headerIsDark: false,
      headerBg: 'linear-gradient(180deg, #f8fafc 0%, #ffffff 100%)',
      headerTextColor: '#0f2b5b',
      headerSubColor: '#475569',
      headerBorder: '1px solid #cbd5e1',
      headerPadding: '16px 20px',
      headerRadius: '10px',
      cardBg: '#ffffff',
      cardBorder: '1px solid #cbd5e1',
      cardRadius: '10px',
      cardShadow: '0 2px 8px rgba(15, 43, 91, 0.05)',
      kpiCardBg: '#f8fafc',
      kpiCardBorder: '1px solid #cbd5e1',
      kpiStyle: 'top-accent',
      calloutBg: '#f8fafc',
      calloutBorder: '1px solid #cbd5e1',
      calloutAccentBg: '#eff6ff',
      textBg: '#ffffff',
      textBorder: '1px solid #e2e8f0',
      tableHeaderBg: '#0f2b5b',
      tableHeaderText: '#ffffff',
      tableStripeBg: '#f8fafc',
      footerBorder: '1px solid #cbd5e1',
      footerTextColor: '#475569',
      chartPalette: ['#0f2b5b', '#b45309', '#0f766e', '#2563eb', '#475569', '#d97706']
    }
  },
  {
    id: 'executive-boardroom',
    code: 'T2',
    name: 'Executive Boardroom (สรุปผู้บริหาร 2 คอลัมน์)',
    shortName: 'Boardroom',
    description: 'แบนเนอร์หัวเรื่องสีเข้มหรูหราสไตล์ห้องประชุมผู้บริหาร ฟอนต์ Prompt พร้อม KPI เด่นและกราฟคู่ขนานเต็มพื้นที่',
    recommendedRatio: 'a4-landscape',
    accentColor: '#0284c7',
    previewLayout: 'boardroom',
    theme: {
      id: 'executive-boardroom',
      headingFont: "'Prompt', sans-serif",
      bodyFont: "'Prompt', sans-serif",
      numberFont: "'IBM Plex Sans Thai', sans-serif",
      fontBadgeLabel: 'Prompt + IBM Plex',
      primaryColor: '#0f172a',
      secondaryColor: '#0284c7',
      pageBg: '#f8fafc',
      pageBorder: '1px solid #cbd5e1',
      topAccentBar: 'linear-gradient(90deg, #0f172a 0%, #0284c7 65%, #38bdf8 100%)',
      topAccentHeight: 6,
      pagePadding: '18px 22px 12px 22px',
      gridGap: '14px',
      headerVariant: 'dark-executive',
      headerIsDark: true,
      headerBg: 'linear-gradient(135deg, #0f172a 0%, #1e293b 60%, #0369a1 100%)',
      headerTextColor: '#ffffff',
      headerSubColor: '#cbd5e1',
      headerBorder: 'none',
      headerPadding: '16px 22px',
      headerRadius: '14px',
      cardBg: '#ffffff',
      cardBorder: '1px solid #e2e8f0',
      cardRadius: '14px',
      cardShadow: '0 6px 20px rgba(15, 23, 42, 0.06)',
      kpiCardBg: '#ffffff',
      kpiCardBorder: '1px solid #e2e8f0',
      kpiStyle: 'top-accent',
      calloutBg: '#ffffff',
      calloutBorder: '1px solid #bae6fd',
      calloutAccentBg: '#f0f9ff',
      textBg: '#ffffff',
      textBorder: '1px solid #e2e8f0',
      tableHeaderBg: '#0f172a',
      tableHeaderText: '#ffffff',
      tableStripeBg: '#f8fafc',
      footerBorder: '1px solid #e2e8f0',
      footerTextColor: '#64748b',
      chartPalette: ['#0284c7', '#0f172a', '#059669', '#f59e0b', '#6366f1', '#0ea5e9']
    }
  },
  {
    id: 'synergy-comparison-split',
    code: 'T3',
    name: 'Synergy Comparison Split (เทียบข้อมูล 2 ฝั่ง)',
    shortName: 'Synergy Split',
    description: 'โทนมรกต × ฟ้าทะเล ออกแบบเฉพาะสำหรับงานเชื่อมโยง Synergy เทียบซ้าย–ขวาชัดเจน ฟอนต์ IBM Plex Sans Thai',
    recommendedRatio: '16-9',
    accentColor: '#047857',
    previewLayout: 'split',
    theme: {
      id: 'synergy-comparison-split',
      headingFont: "'Prompt', sans-serif",
      bodyFont: "'IBM Plex Sans Thai', sans-serif",
      numberFont: "'IBM Plex Sans Thai', sans-serif",
      fontBadgeLabel: 'IBM Plex + Prompt',
      primaryColor: '#047857',
      secondaryColor: '#0369a1',
      pageBg: '#ffffff',
      pageBorder: '1px solid #a7f3d0',
      topAccentBar: 'linear-gradient(90deg, #059669 0%, #0d9488 50%, #0284c7 100%)',
      topAccentHeight: 6,
      pagePadding: '16px 20px 12px 20px',
      gridGap: '12px',
      headerVariant: 'dual-split',
      headerIsDark: false,
      headerBg: 'linear-gradient(135deg, #ecfdf5 0%, #f0f9ff 100%)',
      headerTextColor: '#064e3b',
      headerSubColor: '#334155',
      headerBorder: '1px solid #a7f3d0',
      headerPadding: '14px 20px',
      headerRadius: '14px',
      cardBg: '#ffffff',
      cardBorder: '1px solid #d1fae5',
      cardRadius: '13px',
      cardShadow: '0 4px 14px rgba(4, 120, 87, 0.06)',
      kpiCardBg: 'linear-gradient(180deg, #f0fdf4 0%, #ffffff 100%)',
      kpiCardBorder: '1px solid #bbf7d0',
      kpiStyle: 'soft-tinted',
      calloutBg: '#f0fdf4',
      calloutBorder: '1px solid #86efac',
      calloutAccentBg: '#ecfdf5',
      textBg: '#f8fafc',
      textBorder: '1px solid #e2e8f0',
      tableHeaderBg: '#065f46',
      tableHeaderText: '#ffffff',
      tableStripeBg: '#f0fdf4',
      footerBorder: '1px solid #d1fae5',
      footerTextColor: '#047857',
      chartPalette: ['#059669', '#0284c7', '#0d9488', '#f59e0b', '#7c3aed', '#10b981']
    }
  },
  {
    id: 'data-storytelling',
    code: 'T4',
    name: 'Data Storytelling (กราฟเด่น 65% + วิเคราะห์ด้านข้าง)',
    shortName: 'Storytelling',
    description: 'สไตล์นิตยสารข้อมูล Editorial โทนคราม–ม่วง เน้นกราฟหลัก 8 คอลัมน์เต็มความสูงคู่แผงเรื่องเล่าด้านข้าง',
    recommendedRatio: '16-9',
    accentColor: '#4f46e5',
    previewLayout: 'story',
    theme: {
      id: 'data-storytelling',
      headingFont: "'Kanit', sans-serif",
      bodyFont: "'Noto Sans Thai', sans-serif",
      numberFont: "'IBM Plex Sans Thai', sans-serif",
      fontBadgeLabel: 'Noto Sans + Kanit',
      primaryColor: '#4338ca',
      secondaryColor: '#7c3aed',
      pageBg: '#ffffff',
      pageBorder: '1px solid #c7d2fe',
      topAccentBar: 'linear-gradient(90deg, #3730a3 0%, #6366f1 55%, #a855f7 100%)',
      topAccentHeight: 6,
      pagePadding: '16px 20px 12px 20px',
      gridGap: '14px',
      headerVariant: 'editorial-accent',
      headerIsDark: false,
      headerBg: 'linear-gradient(135deg, #eef2ff 0%, #faf5ff 100%)',
      headerTextColor: '#1e1b4b',
      headerSubColor: '#475569',
      headerBorder: '1px solid #ddd6fe',
      headerPadding: '14px 20px',
      headerRadius: '14px',
      cardBg: '#ffffff',
      cardBorder: '1px solid #e0e7ff',
      cardRadius: '14px',
      cardShadow: '0 4px 16px rgba(67, 56, 202, 0.06)',
      kpiCardBg: '#ffffff',
      kpiCardBorder: '1px solid #e0e7ff',
      kpiStyle: 'editorial-clean',
      calloutBg: '#f5f3ff',
      calloutBorder: '1px solid #ddd6fe',
      calloutAccentBg: '#ede9fe',
      textBg: '#faf5ff',
      textBorder: '1px solid #e9d5ff',
      tableHeaderBg: '#312e81',
      tableHeaderText: '#ffffff',
      tableStripeBg: '#f5f3ff',
      footerBorder: '1px solid #e0e7ff',
      footerTextColor: '#4338ca',
      chartPalette: ['#4f46e5', '#7c3aed', '#0ea5e9', '#ec4899', '#10b981', '#f59e0b']
    }
  },
  {
    id: 'presentation-deck-16-9',
    code: 'T5',
    name: 'Presentation Deck 16:9 (สไลด์นำเสนอ Keynote)',
    shortName: 'Keynote 16:9',
    description: 'สไลด์นำเสนอสมัยใหม่สไตล์ Keynote โทน Cobalt Gradient คมชัดบนโปรเจกเตอร์ แยก 1 กราฟเต็มจอต่อสไลด์',
    recommendedRatio: '16-9',
    accentColor: '#2563eb',
    previewLayout: 'deck',
    theme: {
      id: 'presentation-deck-16-9',
      headingFont: "'Kanit', sans-serif",
      bodyFont: "'Prompt', sans-serif",
      numberFont: "'Kanit', sans-serif",
      fontBadgeLabel: 'Kanit + Prompt',
      primaryColor: '#1d4ed8',
      secondaryColor: '#06b6d4',
      pageBg: '#ffffff',
      pageBorder: '1px solid #bfdbfe',
      topAccentBar: 'linear-gradient(90deg, #1e3a8a 0%, #2563eb 50%, #06b6d4 100%)',
      topAccentHeight: 7,
      pagePadding: '18px 22px 12px 22px',
      gridGap: '14px',
      headerVariant: 'hero-keynote',
      headerIsDark: true,
      headerBg: 'linear-gradient(135deg, #1e3a8a 0%, #1d4ed8 55%, #0284c7 100%)',
      headerTextColor: '#ffffff',
      headerSubColor: '#dbeafe',
      headerBorder: 'none',
      headerPadding: '20px 26px',
      headerRadius: '16px',
      cardBg: '#ffffff',
      cardBorder: '1px solid #dbeafe',
      cardRadius: '16px',
      cardShadow: '0 8px 26px rgba(37, 99, 235, 0.08)',
      kpiCardBg: 'linear-gradient(180deg, #eff6ff 0%, #ffffff 100%)',
      kpiCardBorder: '1.5px solid #bfdbfe',
      kpiStyle: 'hero-bold',
      calloutBg: '#eff6ff',
      calloutBorder: '1.5px solid #93c5fd',
      calloutAccentBg: '#dbeafe',
      textBg: '#f8fafc',
      textBorder: '1px solid #dbeafe',
      tableHeaderBg: '#1e3a8a',
      tableHeaderText: '#ffffff',
      tableStripeBg: '#eff6ff',
      footerBorder: '1px solid #dbeafe',
      footerTextColor: '#1d4ed8',
      chartPalette: ['#2563eb', '#06b6d4', '#7c3aed', '#f97316', '#10b981', '#eab308']
    }
  },
  {
    id: 'analytical-matrix',
    code: 'T6',
    name: 'Analytical Matrix (Bento Grid หลายมิติ)',
    shortName: 'Bento Matrix',
    description: 'Bento Grid สไตล์ Modern Analytics Dashboard พื้นหลังสีสเลตอ่อนตัดการ์ดขาวคมชัด โทน Teal–Graphite ฟอนต์ IBM Plex',
    recommendedRatio: '16-10',
    accentColor: '#0f766e',
    previewLayout: 'matrix',
    theme: {
      id: 'analytical-matrix',
      headingFont: "'IBM Plex Sans Thai', sans-serif",
      bodyFont: "'IBM Plex Sans Thai', sans-serif",
      numberFont: "'IBM Plex Sans Thai', sans-serif",
      fontBadgeLabel: 'IBM Plex Sans Thai',
      primaryColor: '#0f766e',
      secondaryColor: '#0f172a',
      pageBg: '#f1f5f9',
      pageBorder: '1px solid #cbd5e1',
      topAccentBar: 'linear-gradient(90deg, #0f172a 0%, #0f766e 55%, #14b8a6 100%)',
      topAccentHeight: 6,
      pagePadding: '16px 20px 12px 20px',
      gridGap: '12px',
      headerVariant: 'bento-topbar',
      headerIsDark: true,
      headerBg: 'linear-gradient(135deg, #0f172a 0%, #134e4a 100%)',
      headerTextColor: '#ffffff',
      headerSubColor: '#ccfbf1',
      headerBorder: 'none',
      headerPadding: '14px 20px',
      headerRadius: '14px',
      cardBg: '#ffffff',
      cardBorder: '1px solid #e2e8f0',
      cardRadius: '16px',
      cardShadow: '0 2px 12px rgba(15, 23, 42, 0.06)',
      kpiCardBg: '#ffffff',
      kpiCardBorder: '1px solid #e2e8f0',
      kpiStyle: 'bento-crisp',
      calloutBg: '#ffffff',
      calloutBorder: '1px solid #99f6e4',
      calloutAccentBg: '#f0fdfa',
      textBg: '#ffffff',
      textBorder: '1px solid #e2e8f0',
      tableHeaderBg: '#134e4a',
      tableHeaderText: '#ffffff',
      tableStripeBg: '#f0fdfa',
      footerBorder: '1px solid #cbd5e1',
      footerTextColor: '#475569',
      chartPalette: ['#0f766e', '#0284c7', '#6366f1', '#f59e0b', '#ec4899', '#14b8a6']
    }
  }
];

export function getTemplateMeta(templateId?: ReportTemplateId): ReportTemplateMeta {
  return SYNERGY_REPORT_TEMPLATES.find((t) => t.id === templateId) || SYNERGY_REPORT_TEMPLATES[0];
}

export function getTemplateThemeSpec(templateId?: ReportTemplateId): ReportTemplateThemeSpec {
  return getTemplateMeta(templateId).theme;
}

/**
 * คำนวณ CSS gridTemplateRows ให้แถวที่มีกราฟ/ตาราง/กล่องหลักขยายยืดเต็มความสูงของหน้ากระดาษ/สไลด์อัตโนมัติ
 */
export function computeFullCanvasGridRows(blocks: ReportBlock[]): string {
  if (!blocks || blocks.length === 0) return '1fr';
  const rows: ReportBlock[][] = [];
  let currentRow: ReportBlock[] = [];
  let colUsed = 0;

  for (const b of blocks) {
    const span = Math.max(3, Math.min(12, b.colSpan || 12));
    if (colUsed + span > 12 && currentRow.length > 0) {
      rows.push(currentRow);
      currentRow = [];
      colUsed = 0;
    }
    currentRow.push(b);
    colUsed += span;
  }
  if (currentRow.length > 0) rows.push(currentRow);

  const hasChartOrTableRow = rows.some((r) => r.some((b) => b.type === 'chart' || b.type === 'table'));

  return rows
    .map((r, rIdx) => {
      const hasChart = r.some((b) => b.type === 'chart');
      const hasTable = r.some((b) => b.type === 'table');
      const onlyHeaderOrKpi = r.every((b) => b.type === 'header' || b.type === 'kpi-row');
      const manualMaxH = r.reduce((m, b) => Math.max(m, b.heightPx || 0), 0);

      if (hasChart) {
        const minH = Math.max(250, manualMaxH || 300);
        return `minmax(${minH}px, 1fr)`;
      }
      if (hasTable) {
        return `minmax(${Math.max(200, manualMaxH || 220)}px, 1fr)`;
      }
      // If a slide/page has no chart/table (e.g. Cover Slide or Narrative Slide), let the last non-header row fill remaining vertical space
      if (!hasChartOrTableRow && !onlyHeaderOrKpi && rIdx === rows.length - 1) {
        return `minmax(${Math.max(140, manualMaxH || 160)}px, 1fr)`;
      }
      if (onlyHeaderOrKpi) {
        return 'auto';
      }
      return manualMaxH > 0 ? `minmax(${manualMaxH}px, auto)` : 'auto';
    })
    .join(' ');
}

export interface AnimationPresetMeta {
  id: ReportAnimationPreset;
  name: string;
  description: string;
  defaultDurationMs: number;
  defaultStaggerMs: number;
}

export const CHART_ANIMATION_PRESETS: AnimationPresetMeta[] = [
  {
    id: 'staggered-wave',
    name: 'Staggered Wave (ไล่จังหวะทีละแท่งไม่พร้อมกัน)',
    description: 'แต่ละแท่ง/จุดค่อยๆ ยืดขยายและปรากฏไล่ลำดับเวลาไม่เท่ากัน เหมือนคลื่นข้อมูล',
    defaultDurationMs: 900,
    defaultStaggerMs: 110
  },
  {
    id: 'sequential-draw',
    name: 'Sequential Draw (วาดต่อเนื่องทีละชุดข้อมูล)',
    description: 'ชุดข้อมูลแรกเคลื่อนไหวเสร็จก่อน แล้วเส้นหรือแท่งชุดที่สองค่อยวาดตามอย่างมีมิติ',
    defaultDurationMs: 1100,
    defaultStaggerMs: 220
  },
  {
    id: 'elastic-bounce',
    name: 'Elastic Bounce (เด้งขยายมีชีวิตชีวา)',
    description: 'กราฟขยายขึ้นพร้อมจังหวะเด้งนุ่มนวล ดึงสายตาผู้ฟังในห้องนำเสนอ',
    defaultDurationMs: 1050,
    defaultStaggerMs: 95
  },
  {
    id: 'smooth-fade-rise',
    name: 'Smooth Fade & Rise (ค่อยๆ เฟดเลื่อนขึ้นนุ่มนวล)',
    description: 'จังหวะผู้บริหาร เรียบหรู ค่อยๆ เฟดพร้อมเลื่อนระดับขึ้นอย่างนุ่มนวล',
    defaultDurationMs: 850,
    defaultStaggerMs: 80
  },
  {
    id: 'zoom-spotlight',
    name: 'Zoom Spotlight (ซูมเน้นค่าโดดเด่น)',
    description: 'ค่อยๆ ซูมขยายพร้อมไฮไลท์เน้นแท่งหรือค่าที่เป็นจุดสนใจสำคัญ',
    defaultDurationMs: 950,
    defaultStaggerMs: 130
  },
  {
    id: 'none',
    name: 'นิ่งทันที (ไม่มีแอนิเมชัน)',
    description: 'แสดงกราฟนิ่งทันที เหมาะสำหรับตรวจทานเอกสารหรือพิมพ์บนกระดาษ',
    defaultDurationMs: 0,
    defaultStaggerMs: 0
  }
];

function stripInlineHeaderColors(html?: string): string | undefined {
  if (!html) return html;
  // Remove hardcoded inline text colors inside headers so dark/light theme headers always keep high contrast
  return html.replace(/color\s*:\s*[^;"']+;?/gi, '');
}

function styleBlockForTheme(
  b: ReportBlock,
  theme: ReportTemplateThemeSpec,
  overrides: Partial<ReportBlock> = {}
): ReportBlock {
  const next: ReportBlock = {
    ...b,
    ...overrides
  };

  if (b.type === 'header') {
    next.htmlContent = stripInlineHeaderColors(b.htmlContent);
    next.accentColor = theme.primaryColor;
    next.textStyle = {
      ...(b.textStyle || { fontFamily: theme.headingFont, fontSize: 22, color: theme.headerTextColor }),
      fontFamily: theme.headingFont,
      color: theme.headerTextColor,
      backgroundColor: undefined
    };
  } else if (b.type === 'callout' || b.type === 'text') {
    next.accentColor = b.type === 'callout' ? theme.primaryColor : theme.secondaryColor;
    next.textStyle = {
      ...(b.textStyle || { fontFamily: theme.bodyFont, fontSize: 15, color: '#0f172a' }),
      fontFamily: theme.bodyFont,
      color: '#0f172a',
      backgroundColor: undefined
    };
  } else if (b.type === 'kpi-row' && b.kpis) {
    next.kpis = b.kpis.map((k, idx) => ({
      ...k,
      accentColor: theme.chartPalette[idx % theme.chartPalette.length]
    }));
  } else if (b.type === 'chart' && b.chartConfig) {
    next.chartConfig = {
      ...b.chartConfig,
      titleColor: theme.primaryColor,
      backgroundColor: theme.cardBg,
      series: b.chartConfig.series.map((s, idx) => ({
        ...s,
        color: theme.chartPalette[idx % theme.chartPalette.length]
      })),
      animation: {
        ...b.chartConfig.animation,
        replayNonce: (b.chartConfig.animation.replayNonce || 0) + 1
      }
    };
  }

  return next;
}

/**
 * ปรับจัดวาง Layout แบบเต็มพื้นที่ + Theme + ชุดฟอนต์และสีกราฟของทั้งรายงานตาม Synergy Template ที่เลือก (1 ใน 6 แบบ)
 * โดยคงข้อความ ตัวเลข KPI ข้อมูลกราฟ และตารางทั้งหมดของผู้ใช้ไว้ครบ 100%
 */
export function applyReportTemplate(
  doc: ReportDocument,
  templateId: ReportTemplateId,
  alsoAdoptRecommendedRatio = false
): ReportDocument {
  const meta = getTemplateMeta(templateId);
  const theme = meta.theme;
  const allBlocks = doc.pages.flatMap((p) => p.blocks);

  const headers = allBlocks.filter((b) => b.type === 'header');
  const kpis = allBlocks.filter((b) => b.type === 'kpi-row');
  const charts = allBlocks.filter((b) => b.type === 'chart');
  const callouts = allBlocks.filter((b) => b.type === 'callout');
  const texts = allBlocks.filter((b) => b.type === 'text');
  const tables = allBlocks.filter((b) => b.type === 'table');

  const pages: ReportPage[] = [];
  const nextRatio = alsoAdoptRecommendedRatio ? meta.recommendedRatio : doc.aspectRatio;
  const spec = getAspectRatioSpec(nextRatio);

  // Full-canvas height calculator: fills 100% of available vertical space for any selected aspect ratio
  const usableH = Math.max(460, spec.heightPx - 74); // minus padding + slim footer
  const heroSingleChartH = Math.max(340, Math.min(560, usableH - 40));
  const fullWithHeaderKpiChartH = Math.max(300, Math.min(540, usableH - (headers.length ? 110 : 0) - (kpis.length ? 120 : 0) - 36));
  const fullWithHeaderKpiCalloutChartH = Math.max(
    280,
    Math.min(520, usableH - (headers.length ? 105 : 0) - (kpis.length ? 115 : 0) - (callouts.length ? 125 : 0) - 48)
  );

  const S = (b: ReportBlock, ov: Partial<ReportBlock> = {}) => styleBlockForTheme(b, theme, ov);

  if (templateId === 'official-policy-brief') {
    const p1: ReportBlock[] = [
      ...headers.map((b) => S(b, { colSpan: 12, heightPx: undefined })),
      ...kpis.map((b) => S(b, { colSpan: 12, heightPx: undefined })),
      ...callouts.slice(0, 1).map((b) => S(b, { colSpan: 12, heightPx: undefined })),
      ...charts.slice(0, 1).map((b) => S(b, { colSpan: 12, heightPx: fullWithHeaderKpiCalloutChartH }))
    ];
    pages.push({ id: `page-1-${Date.now()}`, title: 'หน้า 1: บทสรุปผู้บริหารและกราฟหลัก', blocks: p1 });

    const rest: ReportBlock[] = [
      ...charts.slice(1).map((b) => S(b, { colSpan: 12, heightPx: Math.max(340, Math.round(usableH * 0.42)) })),
      ...callouts.slice(1).map((b) => S(b, { colSpan: 12, heightPx: undefined })),
      ...texts.map((b) => S(b, { colSpan: 12, heightPx: undefined })),
      ...tables.map((b) => S(b, { colSpan: 12, heightPx: undefined }))
    ];
    if (rest.length > 0) {
      pages.push({ id: `page-2-${Date.now()}`, title: 'หน้า 2: รายละเอียดเชิงลึกและข้อเสนอแนะ', blocks: rest });
    }
  } else if (templateId === 'executive-boardroom') {
    const p1: ReportBlock[] = [
      ...headers.map((b) => S(b, { colSpan: 12, heightPx: undefined })),
      ...kpis.map((b) => S(b, { colSpan: 12, heightPx: undefined })),
      ...charts.slice(0, 2).map((b) =>
        S(b, { colSpan: charts.length >= 2 ? 6 : 12, heightPx: fullWithHeaderKpiChartH })
      )
    ];
    pages.push({ id: `page-1-${Date.now()}`, title: 'สไลด์ 1: ภาพรวม KPI และกราฟเปรียบเทียบผู้บริหาร', blocks: p1 });

    const p2Narratives = [...callouts, ...texts];
    const p2: ReportBlock[] = [
      ...p2Narratives.map((b) => S(b, { colSpan: p2Narratives.length >= 2 ? 6 : 12, heightPx: undefined })),
      ...charts.slice(2).map((b) => S(b, { colSpan: 12, heightPx: Math.max(340, Math.round(usableH * 0.5)) })),
      ...tables.map((b) => S(b, { colSpan: 12, heightPx: undefined }))
    ];
    if (p2.length > 0) {
      pages.push({ id: `page-2-${Date.now()}`, title: 'สไลด์ 2: ข้อเสนอแนะเชิงยุทธศาสตร์และข้อมูลประกอบ', blocks: p2 });
    }
  } else if (templateId === 'synergy-comparison-split') {
    const p1Callouts = callouts.slice(0, 2);
    const p1: ReportBlock[] = [
      ...headers.map((b) => S(b, { colSpan: 12, heightPx: undefined })),
      ...kpis.map((b) => S(b, { colSpan: 12, heightPx: undefined })),
      ...p1Callouts.map((b, idx) =>
        S(b, {
          colSpan: p1Callouts.length >= 2 ? 6 : 12,
          heightPx: undefined,
          accentColor: idx % 2 === 0 ? theme.primaryColor : theme.secondaryColor
        })
      ),
      ...charts.slice(0, 1).map((b) => S(b, { colSpan: 12, heightPx: fullWithHeaderKpiCalloutChartH }))
    ];
    pages.push({ id: `page-1-${Date.now()}`, title: 'หน้า 1: เปรียบเทียบข้อมูล 2 ฝั่งและกราฟ Synergy', blocks: p1 });

    const p2: ReportBlock[] = [
      ...charts.slice(1).map((b) => S(b, { colSpan: texts.length > 0 ? 7 : 12, heightPx: Math.max(320, Math.round(usableH * 0.56)) })),
      ...texts.map((b) => S(b, { colSpan: charts.length > 1 ? 5 : 12, heightPx: undefined })),
      ...callouts.slice(2).map((b) => S(b, { colSpan: 6, heightPx: undefined })),
      ...tables.map((b) => S(b, { colSpan: 12, heightPx: undefined }))
    ];
    if (p2.length > 0) {
      pages.push({ id: `page-2-${Date.now()}`, title: 'หน้า 2: เจาะลึกความสัมพันธ์และตารางเทียบเคียง', blocks: p2 });
    }
  } else if (templateId === 'data-storytelling') {
    const storyChartH = Math.max(320, Math.min(500, usableH - (headers.length ? 95 : 0) - (kpis.length ? 115 : 0) - 36));
    const leadNarrative = callouts[0] || texts[0];
    const p1: ReportBlock[] = [
      ...headers.map((b) => S(b, { colSpan: 12, heightPx: undefined })),
      ...charts.slice(0, 1).map((b) => S(b, { colSpan: leadNarrative ? 8 : 12, heightPx: storyChartH })),
      ...(leadNarrative ? [S(leadNarrative, { colSpan: 4, heightPx: storyChartH })] : []),
      ...kpis.map((b) => S(b, { colSpan: 12, heightPx: undefined }))
    ];
    pages.push({ id: `page-1-${Date.now()}`, title: 'สไลด์ 1: เรื่องเล่าจากกราฟหลัก (Data Storytelling)', blocks: p1 });

    const usedNarrativeId = leadNarrative?.id;
    const remNarrative = [...callouts, ...texts].filter((b) => b.id !== usedNarrativeId);
    const p2: ReportBlock[] = [
      ...charts.slice(1).map((b) => S(b, { colSpan: remNarrative.length > 0 ? 8 : 12, heightPx: Math.max(330, Math.round(usableH * 0.56)) })),
      ...remNarrative.map((b) => S(b, { colSpan: charts.length > 1 ? 4 : remNarrative.length >= 2 ? 6 : 12, heightPx: undefined })),
      ...tables.map((b) => S(b, { colSpan: 12, heightPx: undefined }))
    ];
    if (p2.length > 0) {
      pages.push({ id: `page-2-${Date.now()}`, title: 'สไลด์ 2: ข้อค้นพบเพิ่มเติมและตารางหลักฐาน', blocks: p2 });
    }
  } else if (templateId === 'presentation-deck-16-9') {
    // Slide 1: Executive Keynote Hero Cover + KPI + Summary filling full 16:9 slide
    pages.push({
      id: `slide-1-${Date.now()}`,
      title: 'สไลด์ 1: ภาพรวมและตัวชี้วัดหลัก (Executive Cover)',
      blocks: [
        ...headers.map((b) => S(b, { colSpan: 12, heightPx: undefined })),
        ...kpis.map((b) => S(b, { colSpan: 12, heightPx: undefined })),
        ...callouts.slice(0, 1).map((b) => S(b, { colSpan: 12, heightPx: undefined }))
      ]
    });
    // One full-canvas slide per chart
    charts.forEach((ch, idx) => {
      pages.push({
        id: `slide-chart-${idx + 1}-${Date.now()}`,
        title: `สไลด์ ${idx + 2}: ${ch.chartConfig?.title || `กราฟวิเคราะห์ที่ ${idx + 1}`}`,
        blocks: [S(ch, { colSpan: 12, heightPx: heroSingleChartH })]
      });
    });
    // Final slide: Recommendations & Evidence Table
    const closingNarratives = [...callouts.slice(1), ...texts];
    const closingBlocks = [
      ...closingNarratives.map((b) => S(b, { colSpan: closingNarratives.length >= 2 ? 6 : 12, heightPx: undefined })),
      ...tables.map((b) => S(b, { colSpan: 12, heightPx: undefined }))
    ];
    if (closingBlocks.length > 0) {
      pages.push({
        id: `slide-end-${Date.now()}`,
        title: `สไลด์ ${pages.length + 1}: ข้อเสนอแนะและข้อมูลสรุป`,
        blocks: closingBlocks
      });
    }
  } else {
    // T6: analytical-matrix (Modern Bento Grid)
    const bentoChartH = Math.max(290, Math.min(440, Math.round((usableH - (headers.length ? 90 : 0) - (kpis.length ? 110 : 0)) * (callouts.length + texts.length > 0 ? 0.62 : 0.92))));
    const bentoNarratives = [...callouts, ...texts];
    const p1: ReportBlock[] = [
      ...headers.map((b) => S(b, { colSpan: 12, heightPx: undefined })),
      ...kpis.map((b) => S(b, { colSpan: 12, heightPx: undefined })),
      ...charts.map((b) => S(b, { colSpan: charts.length >= 2 ? 6 : 12, heightPx: bentoChartH })),
      ...bentoNarratives.map((b) => S(b, { colSpan: bentoNarratives.length >= 2 ? 6 : 12, heightPx: undefined }))
    ];
    pages.push({ id: `page-1-${Date.now()}`, title: 'หน้า 1: เมทริกซ์วิเคราะห์แบบ Bento Grid', blocks: p1 });

    if (tables.length > 0) {
      pages.push({
        id: `page-2-${Date.now()}`,
        title: 'หน้า 2: ตารางข้อมูลอ้างอิงเชิงประจักษ์',
        blocks: tables.map((b) => S(b, { colSpan: 12, heightPx: undefined }))
      });
    }
  }

  return {
    ...doc,
    aspectRatio: nextRatio,
    templateId,
    themeColor: theme.primaryColor,
    pages: pages.length > 0 ? pages : doc.pages,
    updatedAt: new Date().toISOString()
  };
}
