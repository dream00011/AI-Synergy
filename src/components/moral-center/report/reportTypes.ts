export type ReportAspectRatio =
  | 'a4-portrait'
  | 'a4-landscape'
  | '16-9'
  | '4-3'
  | '16-10'
  | 'letter-portrait'
  | 'letter-landscape'
  | '1-1';

export interface AspectRatioSpec {
  id: ReportAspectRatio;
  label: string;
  shortLabel: string;
  category: 'document' | 'presentation' | 'square';
  widthPx: number;
  heightPx: number;
  widthMm: number;
  heightMm: number;
  widthIn: number;
  heightIn: number;
  orientation: 'portrait' | 'landscape';
}

export const REPORT_ASPECT_RATIOS: AspectRatioSpec[] = [
  {
    id: 'a4-portrait',
    label: 'A4 แนวตั้ง (210 × 297 มม.)',
    shortLabel: 'A4 แนวตั้ง',
    category: 'document',
    widthPx: 820,
    heightPx: 1160,
    widthMm: 210,
    heightMm: 297,
    widthIn: 8.27,
    heightIn: 11.69,
    orientation: 'portrait'
  },
  {
    id: 'a4-landscape',
    label: 'A4 แนวนอน (297 × 210 มม.)',
    shortLabel: 'A4 แนวนอน',
    category: 'document',
    widthPx: 1120,
    heightPx: 792,
    widthMm: 297,
    heightMm: 210,
    widthIn: 11.69,
    heightIn: 8.27,
    orientation: 'landscape'
  },
  {
    id: '16-9',
    label: 'Widescreen 16:9 (นำเสนอ PowerPoint)',
    shortLabel: '16:9 นำเสนอ',
    category: 'presentation',
    widthPx: 1120,
    heightPx: 630,
    widthMm: 338.67,
    heightMm: 190.5,
    widthIn: 13.333,
    heightIn: 7.5,
    orientation: 'landscape'
  },
  {
    id: '4-3',
    label: 'Standard 4:3 (สไลด์มาตรฐาน)',
    shortLabel: '4:3 มาตรฐาน',
    category: 'presentation',
    widthPx: 1024,
    heightPx: 768,
    widthMm: 254,
    heightMm: 190.5,
    widthIn: 10,
    heightIn: 7.5,
    orientation: 'landscape'
  },
  {
    id: '16-10',
    label: 'Widescreen 16:10 (จอภาพกว้าง)',
    shortLabel: '16:10 จอกว้าง',
    category: 'presentation',
    widthPx: 1120,
    heightPx: 700,
    widthMm: 254,
    heightMm: 158.75,
    widthIn: 10,
    heightIn: 6.25,
    orientation: 'landscape'
  },
  {
    id: 'letter-portrait',
    label: 'US Letter แนวตั้ง (8.5 × 11 นิ้ว)',
    shortLabel: 'Letter แนวตั้ง',
    category: 'document',
    widthPx: 816,
    heightPx: 1056,
    widthMm: 215.9,
    heightMm: 279.4,
    widthIn: 8.5,
    heightIn: 11,
    orientation: 'portrait'
  },
  {
    id: 'letter-landscape',
    label: 'US Letter แนวนอน (11 × 8.5 นิ้ว)',
    shortLabel: 'Letter แนวนอน',
    category: 'document',
    widthPx: 1056,
    heightPx: 816,
    widthMm: 279.4,
    heightMm: 215.9,
    widthIn: 11,
    heightIn: 8.5,
    orientation: 'landscape'
  },
  {
    id: '1-1',
    label: 'Square 1:1 (อินโฟกราฟิก/โซเชียล)',
    shortLabel: '1:1 สี่เหลี่ยม',
    category: 'square',
    widthPx: 880,
    heightPx: 880,
    widthMm: 220,
    heightMm: 220,
    widthIn: 8.66,
    heightIn: 8.66,
    orientation: 'portrait'
  }
];

export function getAspectRatioSpec(ratio: ReportAspectRatio): AspectRatioSpec {
  return REPORT_ASPECT_RATIOS.find((r) => r.id === ratio) || REPORT_ASPECT_RATIOS[0];
}

export type ReportTemplateId =
  | 'official-policy-brief'
  | 'executive-boardroom'
  | 'synergy-comparison-split'
  | 'data-storytelling'
  | 'presentation-deck-16-9'
  | 'analytical-matrix';

export type ReportChartType =
  | 'dual-axis'
  | 'bar'
  | 'stacked-bar'
  | 'horizontal-bar'
  | 'line'
  | 'area'
  | 'pie'
  | 'donut'
  | 'radar'
  | 'scatter';

export type ReportAnimationPreset =
  | 'staggered-wave'
  | 'sequential-draw'
  | 'elastic-bounce'
  | 'smooth-fade-rise'
  | 'zoom-spotlight'
  | 'none';

export type ReportFontFamily =
  | "'Kanit', sans-serif"
  | "'Sarabun', sans-serif"
  | "'Prompt', sans-serif"
  | "'Noto Sans Thai', sans-serif"
  | "'IBM Plex Sans Thai', sans-serif";

export const REPORT_FONT_OPTIONS: Array<{ label: string; value: ReportFontFamily }> = [
  { label: 'Kanit (ทันสมัย-มาตรฐาน MDC)', value: "'Kanit', sans-serif" },
  { label: 'Sarabun (ทางการ-ราชการไทย)', value: "'Sarabun', sans-serif" },
  { label: 'Prompt (โปร่งสะอาด-นำเสนอ)', value: "'Prompt', sans-serif" },
  { label: 'Noto Sans Thai (อ่านง่ายทุกจอ)', value: "'Noto Sans Thai', sans-serif" },
  { label: 'IBM Plex Sans Thai (ข้อมูล/ตัวเลข)', value: "'IBM Plex Sans Thai', sans-serif" }
];

export const REPORT_COLOR_PALETTES: Array<{ id: string; name: string; colors: string[] }> = [
  { id: 'mdc-synergy', name: 'MDC Synergy (ฟ้า-เขียว-ม่วง)', colors: ['#0284c7', '#059669', '#7c3aed', '#f59e0b', '#dc2626', '#0ea5e9'] },
  { id: 'royal-navy', name: 'ผู้บริหารทางการ (กรมท่า-ทอง)', colors: ['#1e3a8a', '#b45309', '#0f766e', '#475569', '#2563eb', '#d97706'] },
  { id: 'emerald-earth', name: 'ยั่งยืน-สิ่งแวดล้อม (มรกต-ฟ้า)', colors: ['#047857', '#10b981', '#0284c7', '#65a30d', '#0d9488', '#f59e0b'] },
  { id: 'vivid-presentation', name: 'นำเสนอโดดเด่น (Vivid)', colors: ['#2563eb', '#ec4899', '#8b5cf6', '#f97316', '#14b8a6', '#eab308'] },
  { id: 'warm-editorial', name: 'วารสารวิเคราะห์ (อบอุ่น)', colors: ['#9a3412', '#d97706', '#0f766e', '#1d4ed8', '#be123c', '#4f46e5'] },
  { id: 'monochrome-slate', name: 'เรียบหรูขาว-เทา-น้ำเงิน', colors: ['#0f172a', '#334155', '#2563eb', '#64748b', '#94a3b8', '#0284c7'] }
];

export interface ReportTextStyle {
  fontFamily: ReportFontFamily;
  fontSize: number;
  color: string;
  backgroundColor?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  textAlign?: 'left' | 'center' | 'right';
}

export interface ReportKpiItem {
  id: string;
  label: string;
  value: string;
  sublabel?: string;
  badge?: string;
  accentColor: string;
}

export interface ReportChartSeries {
  key: string;
  label: string;
  description: string;
  color: string;
  unit?: string;
  yAxisId?: 'left' | 'right';
  renderAs?: 'bar' | 'line' | 'area';
}

export interface ReportChartLegendConfig {
  show: boolean;
  position: 'top' | 'bottom' | 'left' | 'right';
  title: string;
  showDescriptions: boolean;
}

export interface ReportChartEnhancements {
  showDataLabels: boolean;
  showGrid: boolean;
  showReferenceLine: boolean;
  referenceValue: number | null;
  referenceLabel: string;
  showTrendline: boolean;
  sortOrder: 'default' | 'desc' | 'asc';
  decimals: number;
  unit: string;
  showDataTable: boolean;
}

export interface ReportAnimationConfig {
  preset: ReportAnimationPreset;
  durationMs: number;
  staggerMs: number;
  replayNonce?: number;
}

export interface ReportChartConfig {
  chartType: ReportChartType;
  title: string;
  subtitle: string;
  xKey: string;
  xAxisLabel: string;
  yAxisLabel: string;
  yAxisRightLabel?: string;
  series: ReportChartSeries[];
  data: Record<string, any>[];
  legend: ReportChartLegendConfig;
  enhancements: ReportChartEnhancements;
  animation: ReportAnimationConfig;
  titleColor?: string;
  axisColor?: string;
  backgroundColor?: string;
}

export interface ReportTableData {
  title: string;
  columns: string[];
  rows: Array<Array<string | number>>;
  highlightFirstColumn?: boolean;
}

export type ReportBlockType = 'header' | 'text' | 'kpi-row' | 'chart' | 'table' | 'callout';

export interface ReportBlock {
  id: string;
  type: ReportBlockType;
  colSpan: number; // 3..12 in 12-column responsive grid
  heightPx?: number; // optional manual height override
  title?: string;
  htmlContent?: string;
  textStyle?: ReportTextStyle;
  kpis?: ReportKpiItem[];
  chartConfig?: ReportChartConfig;
  tableData?: ReportTableData;
  accentColor?: string;
  badgeText?: string;
}

export interface ReportPage {
  id: string;
  title: string;
  blocks: ReportBlock[];
}

export interface ReportSourceMeta {
  pageId: string;
  domainTitle: string;
  topicTitle: string;
  userTier: 'A1' | 'A2' | 'A3';
  externalAgency?: string;
  generatedAt: string;
}

export interface ReportDocument {
  id: string;
  title: string;
  subtitle: string;
  sourceMeta: ReportSourceMeta;
  aspectRatio: ReportAspectRatio;
  templateId: ReportTemplateId;
  themeColor: string;
  pages: ReportPage[];
  createdAt: string;
  updatedAt: string;
}

export interface SavedReportSummary {
  id: string;
  title: string;
  subtitle: string;
  sourcePageId: string;
  sourceDomainTitle: string;
  sourceTopicTitle: string;
  userTier: string;
  aspectRatio: ReportAspectRatio;
  templateId: ReportTemplateId;
  document: ReportDocument | null;
  createdAt: string;
  updatedAt: string;
}
