import type {
  ReportAnimationPreset,
  ReportAspectRatio,
  ReportBlock,
  ReportDocument,
  ReportPage,
  ReportTemplateId
} from './reportTypes';

export interface ReportTemplateMeta {
  id: ReportTemplateId;
  code: string;
  name: string;
  description: string;
  recommendedRatio: ReportAspectRatio;
  accentColor: string;
  previewLayout: 'brief' | 'boardroom' | 'split' | 'story' | 'deck' | 'matrix';
}

export const SYNERGY_REPORT_TEMPLATES: ReportTemplateMeta[] = [
  {
    id: 'official-policy-brief',
    code: 'T1',
    name: 'Official Policy Brief (รายงานนโยบายทางการ)',
    description: 'จัดเรียงเป็นทางการสำหรับรายงาน A4 แนวตั้ง: หัวเรื่อง → KPI → กราฟหลักเต็มหน้า → บทวิเคราะห์และตารางสรุป',
    recommendedRatio: 'a4-portrait',
    accentColor: '#1e3a8a',
    previewLayout: 'brief'
  },
  {
    id: 'executive-boardroom',
    code: 'T2',
    name: 'Executive Boardroom (สรุปผู้บริหาร 2 คอลัมน์)',
    description: 'แถบ KPI ด้านบน วางกราฟคู่ขนาน 2 ฝั่ง (6+6 คอลัมน์) และสรุปข้อเสนอเชิงยุทธศาสตร์ด้านล่าง',
    recommendedRatio: 'a4-landscape',
    accentColor: '#0284c7',
    previewLayout: 'boardroom'
  },
  {
    id: 'synergy-comparison-split',
    code: 'T3',
    name: 'Synergy Comparison Split (เทียบข้อมูล 2 ฝั่งซ้าย-ขวา)',
    description: 'จัดวางบทวิเคราะห์และหลักฐานเปรียบเทียบซ้าย-ขวา พร้อมกราฟ Synergy ตรงกลางเด่นชัด',
    recommendedRatio: '16-9',
    accentColor: '#059669',
    previewLayout: 'split'
  },
  {
    id: 'data-storytelling',
    code: 'T4',
    name: 'Data Storytelling (กราฟเด่น 65% + วิเคราะห์ด้านข้าง)',
    description: 'เน้นกราฟวิเคราะห์ขนาดใหญ่ 8 คอลัมน์ คู่กับกล่องข้อความอธิบายและข้อเสนอแนะ 4 คอลัมน์ด้านข้าง',
    recommendedRatio: '16-9',
    accentColor: '#7c3aed',
    previewLayout: 'story'
  },
  {
    id: 'presentation-deck-16-9',
    code: 'T5',
    name: 'Presentation Deck 16:9 (สไลด์นำเสนอทีละประเด็น)',
    description: 'แยกสไลด์นำเสนอชัดเจน สไลด์ละ 1 ประเด็นเด่น (หน้าปก/KPI → สไลด์กราฟเต็มจอ → สไลด์ข้อเสนอแนะ)',
    recommendedRatio: '16-9',
    accentColor: '#2563eb',
    previewLayout: 'deck'
  },
  {
    id: 'analytical-matrix',
    code: 'T6',
    name: 'Analytical Matrix (Bento Grid หลายมิติ)',
    description: 'วางกราฟและตารางสรุปแบบ Bento Grid เปรียบเทียบข้อมูลหลายชุดในมุมมองเดียว เหมาะสำหรับห้องประชุม',
    recommendedRatio: '16-10',
    accentColor: '#0f766e',
    previewLayout: 'matrix'
  }
];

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

function cloneBlock(b: ReportBlock, overrides: Partial<ReportBlock> = {}): ReportBlock {
  return {
    ...b,
    ...overrides,
    chartConfig: b.chartConfig
      ? {
          ...b.chartConfig,
          animation: {
            ...b.chartConfig.animation,
            replayNonce: (b.chartConfig.animation.replayNonce || 0) + 1
          }
        }
      : undefined
  };
}

/**
 * ปรับจัดวาง Layout ของทุก Block ในรายงานตาม Synergy Template ที่เลือก (1 ใน 6 แบบ)
 */
export function applyReportTemplate(
  doc: ReportDocument,
  templateId: ReportTemplateId,
  alsoAdoptRecommendedRatio = false
): ReportDocument {
  const meta = SYNERGY_REPORT_TEMPLATES.find((t) => t.id === templateId) || SYNERGY_REPORT_TEMPLATES[0];
  const allBlocks = doc.pages.flatMap((p) => p.blocks);

  const headers = allBlocks.filter((b) => b.type === 'header');
  const kpis = allBlocks.filter((b) => b.type === 'kpi-row');
  const charts = allBlocks.filter((b) => b.type === 'chart');
  const callouts = allBlocks.filter((b) => b.type === 'callout');
  const texts = allBlocks.filter((b) => b.type === 'text');
  const tables = allBlocks.filter((b) => b.type === 'table');

  const pages: ReportPage[] = [];
  const nextRatio = alsoAdoptRecommendedRatio ? meta.recommendedRatio : doc.aspectRatio;

  if (templateId === 'official-policy-brief') {
    const p1: ReportBlock[] = [
      ...headers.map((b) => cloneBlock(b, { colSpan: 12 })),
      ...kpis.map((b) => cloneBlock(b, { colSpan: 12 })),
      ...callouts.slice(0, 1).map((b) => cloneBlock(b, { colSpan: 12 })),
      ...charts.slice(0, 1).map((b) => cloneBlock(b, { colSpan: 12, heightPx: 380 }))
    ];
    pages.push({ id: `page-1-${Date.now()}`, title: 'หน้า 1: บทสรุปผู้บริหารและกราฟหลัก', blocks: p1 });

    const rest: ReportBlock[] = [
      ...charts.slice(1).map((b) => cloneBlock(b, { colSpan: 12, heightPx: 360 })),
      ...callouts.slice(1).map((b) => cloneBlock(b, { colSpan: 12 })),
      ...texts.map((b) => cloneBlock(b, { colSpan: 12 })),
      ...tables.map((b) => cloneBlock(b, { colSpan: 12 }))
    ];
    if (rest.length > 0) {
      pages.push({ id: `page-2-${Date.now()}`, title: 'หน้า 2: รายละเอียดเชิงลึกและข้อเสนอแนะ', blocks: rest });
    }
  } else if (templateId === 'executive-boardroom') {
    const p1: ReportBlock[] = [
      ...headers.map((b) => cloneBlock(b, { colSpan: 12 })),
      ...kpis.map((b) => cloneBlock(b, { colSpan: 12 })),
      ...charts.slice(0, 2).map((b) =>
        cloneBlock(b, { colSpan: charts.length >= 2 ? 6 : 12, heightPx: 340 })
      )
    ];
    pages.push({ id: `page-1-${Date.now()}`, title: 'สไลด์ 1: ภาพรวม KPI และกราฟเปรียบเทียบ', blocks: p1 });

    const p2: ReportBlock[] = [
      ...callouts.map((b) => cloneBlock(b, { colSpan: callouts.length >= 2 ? 6 : 12 })),
      ...texts.map((b) => cloneBlock(b, { colSpan: texts.length >= 2 ? 6 : 12 })),
      ...charts.slice(2).map((b) => cloneBlock(b, { colSpan: 12, heightPx: 340 })),
      ...tables.map((b) => cloneBlock(b, { colSpan: 12 }))
    ];
    if (p2.length > 0) {
      pages.push({ id: `page-2-${Date.now()}`, title: 'สไลด์ 2: ข้อเสนอแนะเชิงยุทธศาสตร์และข้อมูลประกอบ', blocks: p2 });
    }
  } else if (templateId === 'synergy-comparison-split') {
    const p1: ReportBlock[] = [
      ...headers.map((b) => cloneBlock(b, { colSpan: 12 })),
      ...kpis.map((b) => cloneBlock(b, { colSpan: 12 })),
      ...callouts.slice(0, 2).map((b) => cloneBlock(b, { colSpan: 6 })),
      ...charts.slice(0, 1).map((b) => cloneBlock(b, { colSpan: 12, heightPx: 360 }))
    ];
    pages.push({ id: `page-1-${Date.now()}`, title: 'หน้า 1: เปรียบเทียบข้อมูล 2 ฝั่งและกราฟ Synergy', blocks: p1 });

    const p2: ReportBlock[] = [
      ...charts.slice(1).map((b) => cloneBlock(b, { colSpan: 7, heightPx: 340 })),
      ...texts.map((b) => cloneBlock(b, { colSpan: charts.length > 1 ? 5 : 6 })),
      ...callouts.slice(2).map((b) => cloneBlock(b, { colSpan: 6 })),
      ...tables.map((b) => cloneBlock(b, { colSpan: 12 }))
    ];
    if (p2.length > 0) {
      pages.push({ id: `page-2-${Date.now()}`, title: 'หน้า 2: เจาะลึกความสัมพันธ์และตารางเทียบเคียง', blocks: p2 });
    }
  } else if (templateId === 'data-storytelling') {
    const p1: ReportBlock[] = [
      ...headers.map((b) => cloneBlock(b, { colSpan: 12 })),
      ...charts.slice(0, 1).map((b) => cloneBlock(b, { colSpan: 8, heightPx: 400 })),
      ...(callouts[0]
        ? [cloneBlock(callouts[0], { colSpan: 4 })]
        : texts[0]
          ? [cloneBlock(texts[0], { colSpan: 4 })]
          : []),
      ...kpis.map((b) => cloneBlock(b, { colSpan: 12 }))
    ];
    pages.push({ id: `page-1-${Date.now()}`, title: 'สไลด์ 1: เรื่องเล่าจากกราฟหลัก (Data Storytelling)', blocks: p1 });

    const usedNarrativeId = callouts[0]?.id || texts[0]?.id;
    const remNarrative = [...callouts, ...texts].filter((b) => b.id !== usedNarrativeId);
    const p2: ReportBlock[] = [
      ...charts.slice(1).map((b) => cloneBlock(b, { colSpan: 8, heightPx: 360 })),
      ...remNarrative.map((b) => cloneBlock(b, { colSpan: charts.length > 1 ? 4 : 6 })),
      ...tables.map((b) => cloneBlock(b, { colSpan: 12 }))
    ];
    if (p2.length > 0) {
      pages.push({ id: `page-2-${Date.now()}`, title: 'สไลด์ 2: ข้อค้นพบเพิ่มเติมและตารางหลักฐาน', blocks: p2 });
    }
  } else if (templateId === 'presentation-deck-16-9') {
    // Slide 1: Cover + KPI + Executive Headline
    pages.push({
      id: `slide-1-${Date.now()}`,
      title: 'สไลด์ 1: ภาพรวมและตัวชี้วัดหลัก',
      blocks: [
        ...headers.map((b) => cloneBlock(b, { colSpan: 12 })),
        ...kpis.map((b) => cloneBlock(b, { colSpan: 12 })),
        ...callouts.slice(0, 1).map((b) => cloneBlock(b, { colSpan: 12 }))
      ]
    });
    // One slide per chart for full-bleed animated presentation
    charts.forEach((ch, idx) => {
      pages.push({
        id: `slide-chart-${idx + 1}-${Date.now()}`,
        title: `สไลด์ ${idx + 2}: ${ch.chartConfig?.title || `กราฟวิเคราะห์ที่ ${idx + 1}`}`,
        blocks: [cloneBlock(ch, { colSpan: 12, heightPx: 460 })]
      });
    });
    // Final slide: Recommendations & Table
    const closingBlocks = [
      ...callouts.slice(1).map((b) => cloneBlock(b, { colSpan: 6 })),
      ...texts.map((b) => cloneBlock(b, { colSpan: 6 })),
      ...tables.map((b) => cloneBlock(b, { colSpan: 12 }))
    ];
    if (closingBlocks.length > 0) {
      pages.push({
        id: `slide-end-${Date.now()}`,
        title: `สไลด์ ${pages.length + 1}: ข้อเสนอแนะและข้อมูลสรุป`,
        blocks: closingBlocks
      });
    }
  } else {
    // analytical-matrix (Bento Grid)
    const p1: ReportBlock[] = [
      ...headers.map((b) => cloneBlock(b, { colSpan: 12 })),
      ...kpis.map((b) => cloneBlock(b, { colSpan: 12 })),
      ...charts.map((b) => cloneBlock(b, { colSpan: charts.length >= 2 ? 6 : 12, heightPx: 330 })),
      ...callouts.map((b) => cloneBlock(b, { colSpan: 6 })),
      ...texts.map((b) => cloneBlock(b, { colSpan: 6 }))
    ];
    pages.push({ id: `page-1-${Date.now()}`, title: 'หน้า 1: เมทริกซ์วิเคราะห์แบบ Bento Grid', blocks: p1 });

    if (tables.length > 0) {
      pages.push({
        id: `page-2-${Date.now()}`,
        title: 'หน้า 2: ตารางข้อมูลอ้างอิงเชิงประจักษ์',
        blocks: tables.map((b) => cloneBlock(b, { colSpan: 12 }))
      });
    }
  }

  return {
    ...doc,
    aspectRatio: nextRatio,
    templateId,
    themeColor: meta.accentColor,
    pages: pages.length > 0 ? pages : doc.pages,
    updatedAt: new Date().toISOString()
  };
}
