import type {
  ReportBlock,
  ReportChartConfig,
  ReportDocument,
  ReportKpiItem,
  ReportPage,
  ReportTableData
} from './reportTypes';
import type { GeneratedSynergyDashboardRecord } from '../data/aiSynergyDashboardGeneratorService';
import type { GeneratedDashboardRecord } from '../data/aiDashboardGeneratorService';

function uid(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function tierDisplayName(tier: 'A1' | 'A2' | 'A3'): string {
  if (tier === 'A1') return 'Account A1: ระดับนโยบาย (Policy Executive)';
  if (tier === 'A2') return 'Account A2: ระดับผู้ปฏิบัติงาน (Operational Practitioner)';
  return 'Account A3: ระดับประชาชนทั่วไป (General Public)';
}

export interface GenericDashboardReportInput {
  pageId: string;
  domainTitle: string;
  topicTitle: string;
  subtitle?: string;
  userTier?: 'A1' | 'A2' | 'A3';
  externalAgency?: string;
  themeColor?: string;
  headline?: string;
  executiveSummary?: string;
  kpis?: Array<{ label: string; value: string; sublabel?: string; badge?: string; accentColor?: string }>;
  narrativeSections?: Array<{ title: string; items: string[]; accentColor?: string; badgeText?: string }>;
  charts?: Array<Partial<ReportChartConfig> & { data: Record<string, any>[]; title: string }>;
  tables?: ReportTableData[];
}

/**
 * สร้าง ReportDocument รูปแบบรายงานทางการสะอาด (ไม่มีรูปภาพแบนเนอร์/พื้นหลัง) จากข้อมูล Dashboard ใดก็ได้
 */
export function buildStructuredReportDocument(input: GenericDashboardReportInput): ReportDocument {
  const now = new Date().toISOString();
  const tier = input.userTier || 'A1';
  const accent = input.themeColor || '#0284c7';

  const page1Blocks: ReportBlock[] = [
    {
      id: uid('hdr'),
      type: 'header',
      colSpan: 12,
      title: input.topicTitle,
      badgeText: `${input.domainTitle} • ${tierDisplayName(tier)}`,
      accentColor: accent,
      htmlContent: `<h1 style="margin:0;font-size:24px;font-weight:800;color:#0f172a;">${escapeHtml(input.topicTitle)}</h1><p style="margin:6px 0 0 0;font-size:14.5px;color:#475569;">${escapeHtml(
        input.subtitle ||
          `รายงานวิเคราะห์ข้อมูลเชิงประจักษ์ — ${input.domainTitle}${input.externalAgency ? ` × ${input.externalAgency}` : ''}`
      )}</p>`,
      textStyle: {
        fontFamily: "'Kanit', sans-serif",
        fontSize: 22,
        color: '#0f172a',
        bold: true,
        textAlign: 'left'
      }
    }
  ];

  if (input.kpis && input.kpis.length > 0) {
    const kpiItems: ReportKpiItem[] = input.kpis.map((k, idx) => ({
      id: uid(`kpi-${idx}`),
      label: k.label,
      value: k.value,
      sublabel: k.sublabel,
      badge: k.badge,
      accentColor: k.accentColor || (idx === 0 ? '#0284c7' : idx === 1 ? '#059669' : '#7c3aed')
    }));
    page1Blocks.push({
      id: uid('kpi-row'),
      type: 'kpi-row',
      colSpan: 12,
      title: 'ตัวชี้วัดและหลักฐานเชิงประจักษ์สำคัญ (Key Metrics)',
      kpis: kpiItems
    });
  }

  if (input.headline || input.executiveSummary) {
    const summaryHtml = [
      input.headline
        ? `<p style="margin:0 0 8px 0;font-size:16px;font-weight:800;color:#0f172a;">${escapeHtml(input.headline)}</p>`
        : '',
      input.executiveSummary
        ? `<p style="margin:0;font-size:14.5px;line-height:1.7;color:#334155;">${escapeHtml(input.executiveSummary)}</p>`
        : ''
    ].join('');

    page1Blocks.push({
      id: uid('callout'),
      type: 'callout',
      colSpan: 12,
      title: 'บทสรุปหลักฐานเชิงประจักษ์ (Executive Evidence Summary)',
      accentColor: accent,
      htmlContent: summaryHtml,
      textStyle: {
        fontFamily: "'Kanit', sans-serif",
        fontSize: 14.5,
        color: '#1e293b',
        textAlign: 'left'
      }
    });
  }

  const builtCharts: ReportBlock[] = (input.charts || []).map((c, idx) => {
    const defaultSeries =
      c.series && c.series.length > 0
        ? c.series
        : [
            {
              key: 'value',
              label: 'ค่าตัวชี้วัด',
              description: 'ค่าข้อมูลเชิงประจักษ์หลัก',
              color: idx % 2 === 0 ? '#0284c7' : '#059669',
              yAxisId: 'left' as const,
              renderAs: 'bar' as const
            }
          ];

    const chartConfig: ReportChartConfig = {
      chartType: c.chartType || (defaultSeries.length >= 2 ? 'dual-axis' : 'bar'),
      title: c.title,
      subtitle: c.subtitle || `แผนภูมิวิเคราะห์เชิงประจักษ์ — ${input.topicTitle}`,
      xKey: c.xKey || 'name',
      xAxisLabel: c.xAxisLabel || 'พื้นที่ / หมวดหมู่',
      yAxisLabel: c.yAxisLabel || defaultSeries[0]?.label || 'ค่า',
      yAxisRightLabel: c.yAxisRightLabel || defaultSeries[1]?.label,
      series: defaultSeries,
      data: c.data,
      legend: c.legend || {
        show: true,
        position: 'bottom',
        title: 'คำอธิบายสัญลักษณ์และสีของชุดข้อมูล',
        showDescriptions: true
      },
      enhancements: c.enhancements || {
        showDataLabels: true,
        showGrid: true,
        showReferenceLine: false,
        referenceValue: null,
        referenceLabel: 'ค่าเฉลี่ยอ้างอิง',
        showTrendline: false,
        sortOrder: 'default',
        decimals: 1,
        unit: defaultSeries[0]?.unit || '',
        showDataTable: false
      },
      animation: c.animation || {
        preset: idx === 0 ? 'staggered-wave' : 'sequential-draw',
        durationMs: 950,
        staggerMs: 110,
        replayNonce: 1
      },
      titleColor: '#0f172a',
      axisColor: '#475569',
      backgroundColor: '#ffffff'
    };

    return {
      id: uid(`chart-${idx}`),
      type: 'chart',
      colSpan: 12,
      heightPx: 380,
      title: chartConfig.title,
      chartConfig
    };
  });

  if (builtCharts.length > 0) {
    page1Blocks.push(builtCharts[0]);
  }

  const page2Blocks: ReportBlock[] = [];
  if (builtCharts.length > 1) {
    page2Blocks.push(...builtCharts.slice(1));
  }

  (input.narrativeSections || []).forEach((sec, idx) => {
    const listHtml = `<ul style="margin:6px 0 0 0;padding-left:20px;line-height:1.75;">${sec.items
      .map((it) => `<li style="margin-bottom:4px;">${escapeHtml(it)}</li>`)
      .join('')}</ul>`;
    page2Blocks.push({
      id: uid(`text-${idx}`),
      type: 'text',
      colSpan: (input.narrativeSections?.length || 0) >= 2 ? 6 : 12,
      title: sec.title,
      badgeText: sec.badgeText,
      accentColor: sec.accentColor || accent,
      htmlContent: `<div style="font-weight:800;font-size:15.5px;color:#0f172a;margin-bottom:6px;">${escapeHtml(sec.title)}</div>${listHtml}`,
      textStyle: {
        fontFamily: "'Kanit', sans-serif",
        fontSize: 14,
        color: '#1e293b',
        textAlign: 'left'
      }
    });
  });

  (input.tables || []).forEach((tbl, idx) => {
    page2Blocks.push({
      id: uid(`table-${idx}`),
      type: 'table',
      colSpan: 12,
      title: tbl.title,
      tableData: tbl
    });
  });

  const pages: ReportPage[] = [
    {
      id: uid('page-1'),
      title: 'หน้า 1: บทสรุปและกราฟวิเคราะห์หลัก',
      blocks: page1Blocks
    }
  ];

  if (page2Blocks.length > 0) {
    pages.push({
      id: uid('page-2'),
      title: 'หน้า 2: ข้อเสนอแนะเชิงลึกและข้อมูลประกอบ',
      blocks: page2Blocks
    });
  }

  return {
    id: uid('report'),
    title: `รายงาน: ${input.topicTitle}`,
    subtitle: input.subtitle || `${input.domainTitle} (${tierDisplayName(tier)})`,
    sourceMeta: {
      pageId: input.pageId,
      domainTitle: input.domainTitle,
      topicTitle: input.topicTitle,
      userTier: tier,
      externalAgency: input.externalAgency,
      generatedAt: now
    },
    aspectRatio: 'a4-portrait',
    templateId: 'official-policy-brief',
    themeColor: accent,
    pages,
    createdAt: now,
    updatedAt: now
  };
}

/**
 * สร้าง ReportDocument จาก GeneratedSynergyDashboardRecord (ปลอดรูปภาพแบนเนอร์ ครบทุกกราฟ & สิทธิ์ A1/A2/A3)
 */
export function buildReportFromGeneratedSynergyRecord(
  record: GeneratedSynergyDashboardRecord,
  userTier: 'A1' | 'A2' | 'A3'
): ReportDocument {
  const spec = record.dashboardSpec;
  if (!spec) {
    return buildStructuredReportDocument({
      pageId: `synergy:${record.initiativeId}`,
      domainTitle: record.domainTitle,
      topicTitle: record.topicTitle,
      userTier
    });
  }

  const narrativeSections: GenericDashboardReportInput['narrativeSections'] = [];
  if (userTier === 'A1') {
    narrativeSections.push({
      title: 'ข้อเสนอแนะเชิงนโยบายและมาตรการที่ต้องผลักดัน (A1 Policy)',
      badgeText: `เป้าหมาย: ${spec.policyView.targetGoalLabel}`,
      accentColor: '#0284c7',
      items: [
        spec.policyView.policyRecommendation,
        `หน่วยงานขับเคลื่อนหลัก: ${spec.policyView.leadAgencyLabel}`
      ]
    });
    narrativeSections.push({
      title: 'ความคุ้มค่าและผลลัพธ์เชิงยุทธศาสตร์ (Strategic ROI)',
      badgeText: 'ผลลัพธ์เชิงประจักษ์',
      accentColor: '#059669',
      items: [spec.policyView.strategicRoiSummary, ...(spec.policyView.keyFindings || [])]
    });
  } else if (userTier === 'A2') {
    narrativeSections.push({
      title: 'กลไกการปฏิบัติงาน บ-ว-ร-ช (บ้าน-วัด-โรงเรียน-ชุมชน)',
      badgeText: 'Account A2: ปฏิบัติงาน',
      accentColor: '#059669',
      items: [
        ...(spec.driverView.boworn.home || []).map((x) => `[บ้าน] ${x}`),
        ...(spec.driverView.boworn.temple || []).map((x) => `[วัด/ศาสนสถาน] ${x}`),
        ...(spec.driverView.boworn.school || []).map((x) => `[โรงเรียน] ${x}`),
        ...(spec.driverView.boworn.community || []).map((x) => `[ชุมชน] ${x}`)
      ]
    });
    if (spec.driverView.formulas?.length) {
      narrativeSections.push({
        title: 'วิธีคิดและสูตรคำนวณ Synergy',
        badgeText: 'Calculation Formulas',
        accentColor: '#4338ca',
        items: spec.driverView.formulas.map((f) => `${f.name}: ${f.formula} — ${f.description}`)
      });
    }
  } else {
    narrativeSections.push({
      title: 'สรุปฉบับประชาชน: เห็นอะไรบ้างจากการ Synergy?',
      badgeText: 'Account A3: ประชาชนทั่วไป',
      accentColor: '#d97706',
      items: [
        spec.citizenView.mainTakeaway,
        `1. สิ่งที่ข้อมูลบอกเรา: ${spec.citizenView.point1}`,
        `2. สิ่งที่เราช่วยกันทำได้เลย: ${spec.citizenView.point2}`,
        `3. ประโยชน์กับครอบครัว: ${spec.citizenView.point3}`
      ]
    });
  }

  const charts: GenericDashboardReportInput['charts'] = [];
  if (spec.dualAxisChart?.data?.length) {
    charts.push({
      chartType: 'dual-axis',
      title: spec.dualAxisChart.title,
      subtitle: spec.dualAxisChart.subtitle,
      xKey: 'name',
      xAxisLabel: 'จังหวัด / กลุ่มพื้นที่',
      yAxisLabel: spec.dualAxisChart.externalLabel,
      yAxisRightLabel: spec.dualAxisChart.internalLabel,
      series: [
        {
          key: 'externalValue',
          label: `[ภายนอก] ${spec.dualAxisChart.externalLabel}`,
          description: `ข้อมูลสถิติภายนอกจาก ${spec.externalAgencyLabel}`,
          color: '#059669',
          unit: spec.dualAxisChart.externalUnit || '',
          yAxisId: 'left',
          renderAs: 'bar'
        },
        {
          key: 'internalValue',
          label: `[ศูนย์คุณธรรม] ${spec.dualAxisChart.internalLabel}`,
          description: `ตัวชี้วัดเชิงพื้นที่ของศูนย์คุณธรรม (${spec.domainTitle})`,
          color: record.accentColor || '#0284c7',
          unit: spec.dualAxisChart.internalUnit || '',
          yAxisId: 'right',
          renderAs: 'line'
        }
      ],
      data: spec.dualAxisChart.data,
      enhancements: {
        showDataLabels: true,
        showGrid: true,
        showReferenceLine: Number.isFinite(spec.dualAxisChart.avgInternal),
        referenceValue: spec.dualAxisChart.avgInternal,
        referenceLabel: `ค่าเฉลี่ยศูนย์คุณธรรม (${spec.dualAxisChart.avgInternal})`,
        showTrendline: false,
        sortOrder: 'default',
        decimals: 1,
        unit: spec.dualAxisChart.externalUnit || '',
        showDataTable: false
      }
    });
  }

  if (spec.bubbleMatrix?.points?.length) {
    charts.push({
      chartType: 'scatter',
      title: spec.bubbleMatrix.title,
      subtitle: spec.bubbleMatrix.subtitle,
      xKey: 'name',
      xAxisLabel: spec.bubbleMatrix.xLabel,
      yAxisLabel: spec.bubbleMatrix.yLabel,
      series: [
        {
          key: 'x',
          label: spec.bubbleMatrix.xLabel,
          description: 'แกน X: ตัวชี้วัดฝั่งศูนย์คุณธรรม',
          color: '#0284c7',
          yAxisId: 'left',
          renderAs: 'bar'
        },
        {
          key: 'y',
          label: spec.bubbleMatrix.yLabel,
          description: 'แกน Y: ตัวชี้วัดฝั่งข้อมูลภายนอก',
          color: '#059669',
          yAxisId: 'right',
          renderAs: 'line'
        }
      ],
      data: spec.bubbleMatrix.points
    });
  }

  const tables: ReportTableData[] = [];
  if (spec.dualAxisChart?.data?.length) {
    tables.push({
      title: `ตารางสรุปข้อมูลเทียบเคียง: ${spec.topicTitle}`,
      columns: ['พื้นที่ / กลุ่ม', spec.dualAxisChart.internalLabel, spec.dualAxisChart.externalLabel],
      rows: spec.dualAxisChart.data.slice(0, 15).map((d) => [
        d.fullName || d.name,
        Number(d.internalValue || 0).toLocaleString(),
        Number(d.externalValue || 0).toLocaleString()
      ]),
      highlightFirstColumn: true
    });
  }

  return buildStructuredReportDocument({
    pageId: `synergy:${record.initiativeId}`,
    domainTitle: spec.domainTitle,
    topicTitle: spec.topicTitle,
    subtitle: `${spec.domainTitle} • ${spec.dimensionTitle} (${spec.externalAgencyLabel})`,
    userTier,
    externalAgency: spec.externalAgencyLabel,
    themeColor: record.accentColor || '#0284c7',
    headline: spec.evidenceHeadline,
    executiveSummary: spec.evidenceDetail,
    kpis: (spec.stats || []).map((st, idx) => ({
      label: st.label,
      value: st.val,
      sublabel: st.sub,
      badge: st.sourceBadge,
      accentColor: idx === 0 ? '#059669' : idx === 1 ? '#dc2626' : '#2563eb'
    })),
    narrativeSections,
    charts,
    tables
  });
}

/**
 * สร้าง ReportDocument จาก Custom Generated Topic Overview Dashboard
 */
export function buildReportFromGeneratedTopicOverview(
  record: GeneratedDashboardRecord,
  userTier: 'A1' | 'A2' | 'A3' = 'A1'
): ReportDocument {
  const spec = record.dashboardSpec;
  const charts: GenericDashboardReportInput['charts'] = (spec?.charts || []).map((ch, idx) => {
    const mappedType =
      ch.chartType === 'pie'
        ? 'pie'
        : ch.chartType === 'line'
          ? 'line'
          : ch.chartType === 'area'
            ? 'area'
            : ch.chartType === 'radar'
              ? 'radar'
              : ch.chartType === 'horizontal_bar'
                ? 'horizontal-bar'
                : ch.chartType === 'composed'
                  ? 'dual-axis'
                  : 'bar';
    const builtSeries =
      ch.series && ch.series.length > 0
        ? ch.series.map((s, si) => ({
            key: s.key,
            label: s.label,
            description: ch.description || s.label,
            color: s.color || (si % 2 === 0 ? record.topicColor || '#0284c7' : '#059669'),
            unit: ch.unit || '',
            yAxisId: (si > 0 ? 'right' : 'left') as 'left' | 'right',
            renderAs: (s.type === 'line' ? 'line' : 'bar') as 'bar' | 'line' | 'area'
          }))
        : [
            {
              key: 'value',
              label: ch.title,
              description: ch.description || ch.title,
              color: idx % 2 === 0 ? record.topicColor || '#0284c7' : '#059669',
              unit: ch.unit || '',
              yAxisId: 'left' as const,
              renderAs: 'bar' as const
            }
          ];
    return {
      chartType: mappedType,
      title: ch.title,
      subtitle: ch.description || `กราฟสรุปข้อมูล ${record.topicTitle}`,
      xKey: ch.xKey || 'name',
      xAxisLabel: ch.xLabel || 'หมวดหมู่',
      yAxisLabel: builtSeries[0]?.label || 'ค่า',
      series: builtSeries,
      data: ch.data || []
    };
  });

  const tables: ReportTableData[] = [];
  if (spec?.highlightTable?.columns?.length && spec.highlightTable.rows?.length) {
    tables.push({
      title: spec.highlightTable.title,
      columns: spec.highlightTable.columns,
      rows: spec.highlightTable.rows.slice(0, 12).map((row) =>
        spec.highlightTable!.columns.map((c) => String(row?.[c] ?? ''))
      ),
      highlightFirstColumn: true
    });
  }

  return buildStructuredReportDocument({
    pageId: `custom-dashboard:${record.topicId}`,
    domainTitle: record.topicTitle,
    topicTitle: `${record.topicTitle} — รายงานภาพรวม`,
    subtitle: spec?.subtitle || `รายงานสรุปข้อมูลภาพรวมจากคลังข้อมูลศูนย์คุณธรรม`,
    userTier,
    themeColor: record.topicColor || '#0284c7',
    headline: spec?.dashboardTitle || record.topicTitle,
    executiveSummary: spec?.executiveSummary || '',
    kpis: (spec?.kpis || []).map((k, idx) => ({
      label: k.title,
      value: k.formattedValue || String(k.value ?? ''),
      sublabel: k.subtitle,
      badge: k.unit || k.datasetName,
      accentColor: k.accentColor || (idx % 2 === 0 ? record.topicColor || '#0284c7' : '#059669')
    })),
    narrativeSections: spec?.keyInsights?.length
      ? [{ title: 'ข้อค้นพบและประเด็นสำคัญจากการวิเคราะห์', items: spec.keyInsights, accentColor: record.topicColor || '#0284c7' }]
      : [],
    charts,
    tables
  });
}

/**
 * สร้างรายงานตัวอย่างมาตรฐานกรณีเปิดเมนู "รายงาน" ครั้งแรกและยังไม่มีรายงานในระบบ
 */
export function buildDefaultStarterReport(): ReportDocument {
  return buildStructuredReportDocument({
    pageId: 'policy-1-1',
    domainTitle: 'ดัชนีคุณธรรม 5 มิติ × ข้อมูลภายนอก (Synergy)',
    topicTitle: 'รายงานวิเคราะห์ความสัมพันธ์ดัชนีคุณธรรมกับการพัฒนาเชิงพื้นที่ 6 ภูมิภาค',
    subtitle: 'ศูนย์คุณธรรม (องค์การมหาชน) • รายงานเชิงยุทธศาสตร์พร้อมนำเสนอ (สามารถแก้ไขข้อความ ลากสลับกราฟ และสั่ง AI ปรับแต่งได้ทันที)',
    userTier: 'A1',
    externalAgency: 'สศช. / สธ. / ThaiRSC',
    themeColor: '#0284c7',
    headline: 'พื้นที่ที่มีดัชนีคุณธรรมสูงกว่าค่าเฉลี่ย (77.5 คะแนน) มีอัตราความเสี่ยงทางสังคมต่ำกว่าอย่างมีนัยสำคัญ',
    executiveSummary:
      'การบูรณาการข้อมูลดัชนีคุณธรรม 5 มิติ (พอเพียง วินัย สุจริต จิตอาสา กตัญญู) ระดับ 77 จังหวัด ร่วมกับสถิติภาครัฐภายนอก ชี้ให้เห็นความสัมพันธ์เชิงบวกในการลดความเสี่ยงและเพิ่มภูมิคุ้มกันชุมชน',
    kpis: [
      { label: 'คะแนนดัชนีคุณธรรมเฉลี่ยประเทศ', value: '77.84', sublabel: 'ครอบคลุม 77 จังหวัด / 6 ภูมิภาค', badge: 'ศูนย์คุณธรรม', accentColor: '#0284c7' },
      { label: 'อัตราการจับคู่พื้นที่ Synergy สำเร็จ', value: '98.7%', sublabel: 'เชื่อมโยง 4 เสาหลัก × หน่วยงานภาคี', badge: 'Data Synergy', accentColor: '#059669' },
      { label: 'จังหวัดต้นแบบคุณธรรม (Champion)', value: '24 จว.', sublabel: 'คะแนนสูงกว่าเกณฑ์ + ลดความเสี่ยงเด่นชัด', badge: 'Strategic Impact', accentColor: '#7c3aed' }
    ],
    narrativeSections: [
      {
        title: 'ข้อเสนอแนะเชิงนโยบายสำหรับผู้บริหาร (A1 Policy)',
        badgeText: 'แนวนโยบายสำคัญ',
        accentColor: '#0284c7',
        items: [
          'จัดสรรงบประมาณเชิงพื้นที่มุ่งเป้าไปยังจังหวัดกลุ่มเฝ้าระวังเชิงรุก โดยใช้ฐานข้อมูล Synergy เป็นตัวชี้วัด',
          'ขยายผลโมเดลจังหวัดต้นแบบคุณธรรมผ่านเครือข่าย บ-ว-ร-ช ในระดับอำเภอและตำบล',
          'เชื่อมโยงตัวชี้วัดดัชนีคุณธรรมเข้ากับแผนพัฒนาจังหวัดและเกณฑ์ประเมินความโปร่งใส (ITA)'
        ]
      },
      {
        title: 'ข้อค้นพบสำคัญจากการวิเคราะห์ข้อมูล 2 ฝั่ง',
        badgeText: 'หลักฐานเชิงประจักษ์',
        accentColor: '#059669',
        items: [
          'ภาคเหนือและภาคตะวันออกเฉียงเหนือมีคะแนนด้านจิตอาสาและกตัญญูโดดเด่นกว่าค่าเฉลี่ยประเทศ',
          'พื้นที่ที่มีเครือข่ายวิทยากรคุณธรรมเข้มแข็งสอดคล้องกับอัตราการมีส่วนร่วมชุมชนที่สูงขึ้น',
          'ความสม่ำเสมอของกิจกรรมชุมชนคุณธรรมช่วยลดปัญหาพฤติกรรมเสี่ยงเยาวชนได้อย่างต่อเนื่อง'
        ]
      }
    ],
    charts: [
      {
        chartType: 'dual-axis',
        title: 'เปรียบเทียบดัชนีคุณธรรมเฉลี่ยกับดัชนีความปลอดภัย/ความเข้มแข็งชุมชนรายภูมิภาค',
        subtitle: 'ชุดข้อมูลศูนย์คุณธรรม (เส้น) เทียบเคียงกับดัชนีภาคีภายนอก (แท่ง) ครบ 6 ภูมิภาค',
        xKey: 'name',
        xAxisLabel: 'ภูมิภาค',
        yAxisLabel: 'ดัชนีความเข้มแข็งชุมชนภายนอก (%)',
        yAxisRightLabel: 'คะแนนดัชนีคุณธรรม (คะแนน)',
        series: [
          {
            key: 'externalScore',
            label: 'ดัชนีความเข้มแข็งชุมชนภายนอก (%)',
            description: 'คะแนนตัวชี้วัดความปลอดภัยและคุณภาพชีวิตจากหน่วยงานภาคี',
            color: '#059669',
            unit: '%',
            yAxisId: 'left',
            renderAs: 'bar'
          },
          {
            key: 'moralIndex',
            label: 'ดัชนีคุณธรรมศูนย์คุณธรรม (คะแนน)',
            description: 'คะแนนเฉลี่ยรวมคุณธรรม 5 ประการของศูนย์คุณธรรม',
            color: '#0284c7',
            unit: 'คะแนน',
            yAxisId: 'right',
            renderAs: 'line'
          }
        ],
        data: [
          { name: 'ภาคเหนือ', externalScore: 81.4, moralIndex: 79.8 },
          { name: 'ภาคอีสาน', externalScore: 79.2, moralIndex: 78.9 },
          { name: 'ภาคกลาง', externalScore: 76.5, moralIndex: 77.2 },
          { name: 'ภาคใต้', externalScore: 78.6, moralIndex: 78.4 },
          { name: 'ภาคตะวันออก', externalScore: 74.8, moralIndex: 76.1 },
          { name: 'กทม.และปริมณฑล', externalScore: 73.1, moralIndex: 75.4 }
        ]
      },
      {
        chartType: 'radar',
        title: 'โครงสร้างคะแนนคุณธรรม 5 ประการเทียบค่าเป้าหมายยุทธศาสตร์',
        subtitle: 'วิเคราะห์สมดุลคุณธรรม 5 ด้าน (พอเพียง มีวินัย สุจริต จิตอาสา กตัญญู)',
        xKey: 'name',
        xAxisLabel: 'มิติคุณธรรม 5 ประการ',
        yAxisLabel: 'คะแนนเฉลี่ย',
        series: [
          {
            key: 'actual',
            label: 'คะแนนจริงปีล่าสุด',
            description: 'ผลสำรวจดัชนีคุณธรรมระดับประเทศปีปัจจุบัน',
            color: '#2563eb',
            unit: 'คะแนน',
            yAxisId: 'left',
            renderAs: 'bar'
          },
          {
            key: 'target',
            label: 'ค่าเป้าหมายยุทธศาสตร์',
            description: 'เกณฑ์เป้าหมายแผนแม่บทส่งเสริมคุณธรรมแห่งชาติ',
            color: '#f59e0b',
            unit: 'คะแนน',
            yAxisId: 'left',
            renderAs: 'line'
          }
        ],
        data: [
          { name: 'พอเพียง', actual: 78.2, target: 82.0 },
          { name: 'มีวินัยรับผิดชอบ', actual: 75.6, target: 81.0 },
          { name: 'สุจริต', actual: 76.9, target: 83.0 },
          { name: 'จิตอาสา', actual: 79.4, target: 82.0 },
          { name: 'กตัญญู', actual: 81.5, target: 85.0 }
        ]
      }
    ],
    tables: [
      {
        title: 'ตารางสรุปดัชนีคุณธรรมและตัวชี้วัดภาคีรายภูมิภาค',
        columns: ['ภูมิภาค', 'ดัชนีคุณธรรม (คะแนน)', 'ดัชนีความเข้มแข็งภายนอก (%)', 'ระดับความสอดคล้อง'],
        rows: [
          ['ภาคเหนือ', '79.8', '81.4%', 'สูงมาก (ต้นแบบ)'],
          ['ภาคตะวันออกเฉียงเหนือ', '78.9', '79.2%', 'สูงมาก (ต้นแบบ)'],
          ['ภาคใต้', '78.4', '78.6%', 'สูง'],
          ['ภาคกลาง', '77.2', '76.5%', 'ดี'],
          ['ภาคตะวันออก', '76.1', '74.8%', 'เฝ้าระวังเชิงรุก'],
          ['กทม. และปริมณฑล', '75.4', '73.1%', 'เฝ้าระวังเชิงรุก']
        ],
        highlightFirstColumn: true
      }
    ]
  });
}
