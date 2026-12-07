import { openRouterKeyPoolManager } from '../data/openRouterKeyPoolService';
import { applyReportTemplate } from './reportTemplates';
import {
  REPORT_COLOR_PALETTES,
  type ReportAnimationPreset,
  type ReportAspectRatio,
  type ReportBlock,
  type ReportChartType,
  type ReportDocument,
  type ReportTemplateId
} from './reportTypes';

function getConfiguredOpenRouterKeys(): string[] {
  const poolKeys = openRouterKeyPoolManager.getKeys();
  if (poolKeys.length > 0) return poolKeys;
  try {
    const raw = localStorage.getItem('ai_api_key') || '';
    const cleaned = raw.trim();
    if (cleaned) return [cleaned];
  } catch {}
  return [];
}

function getPreferredModel(): string {
  try {
    return localStorage.getItem('ai_model') || 'google/gemini-2.0-flash-001';
  } catch {
    return 'google/gemini-2.0-flash-001';
  }
}

async function callOpenRouterJson<T>(systemPrompt: string, userPrompt: string): Promise<T | null> {
  const poolKeys = getConfiguredOpenRouterKeys();
  if (poolKeys.length === 0) return null;

  const model = getPreferredModel();
  const triedKeys: string[] = [];
  const maxAttempts = Math.min(Math.max(poolKeys.length, 1), 3);

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const nextInfo = openRouterKeyPoolManager.getNextKey(triedKeys);
    const activeKey = nextInfo.key || poolKeys[attempt % poolKeys.length];
    if (!activeKey) break;
    triedKeys.push(activeKey);

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 28000);
      const resp = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${activeKey}`,
          'HTTP-Referer': typeof window !== 'undefined' ? window.location.origin : 'https://synergy.addpay.in.th',
          'X-Title': 'MDC Report Studio AI Copilot'
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          max_tokens: 1800,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ]
        })
      });
      clearTimeout(timeoutId);

      if (resp.status === 429) {
        openRouterKeyPoolManager.markRateLimited(activeKey, 60000);
        continue;
      }
      if (!resp.ok) continue;

      const data = await resp.json();
      openRouterKeyPoolManager.markSuccess(activeKey);
      const rawContent = String(data?.choices?.[0]?.message?.content || '').trim();
      const cleaned = rawContent
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      return JSON.parse(cleaned) as T;
    } catch {
      continue;
    }
  }
  return null;
}

function detectChartTypeFromPrompt(p: string): ReportChartType | null {
  const low = p.toLowerCase();
  if (/วงกลม|พาย|pie/.test(low)) return 'pie';
  if (/โดนัท|donut/.test(low)) return 'donut';
  if (/ใยแมงมุม|พลัง|เรดาร์|radar/.test(low)) return 'radar';
  if (/ฟอง|กระจาย|จตุภาค|bubble|scatter/.test(low)) return 'scatter';
  if (/แนวนอน|จัดอันดับ|horizontal/.test(low)) return 'horizontal-bar';
  if (/ซ้อน|stacked/.test(low)) return 'stacked-bar';
  if (/พื้นที่|area/.test(low)) return 'area';
  if (/สองแกน|ผสม|dual|แท่ง.*เส้น|เส้น.*แท่ง/.test(low)) return 'dual-axis';
  if (/กราฟเส้น|เส้น|line/.test(low)) return 'line';
  if (/กราฟแท่ง|แท่ง|bar/.test(low)) return 'bar';
  return null;
}

function detectAnimationFromPrompt(p: string): ReportAnimationPreset | null {
  const low = p.toLowerCase();
  if (/ปิดแอนิเมชัน|ไม่เคลื่อนไหว|นิ่ง|none/.test(low)) return 'none';
  if (/เด้ง|elastic|bounce/.test(low)) return 'elastic-bounce';
  if (/ทีละชุด|ต่อเนื่อง|sequential|วาดเส้น/.test(low)) return 'sequential-draw';
  if (/ซูม|เน้น|spotlight|zoom/.test(low)) return 'zoom-spotlight';
  if (/เฟด|นุ่มนวล|fade/.test(low)) return 'smooth-fade-rise';
  if (/ไล่จังหวะ|คลื่น|stagger|wave|ไม่พร้อมกัน/.test(low)) return 'staggered-wave';
  return null;
}

function detectPaletteFromPrompt(p: string): string[] | null {
  const low = p.toLowerCase();
  if (/เขียว|มรกต|emerald|green/.test(low)) return REPORT_COLOR_PALETTES[2].colors;
  if (/กรมท่า|น้ำเงินเข้ม|ทอง|ทางการ|ผู้บริหาร|navy/.test(low)) return REPORT_COLOR_PALETTES[1].colors;
  if (/สดใส|ชมพู|ม่วง|vivid/.test(low)) return REPORT_COLOR_PALETTES[3].colors;
  if (/อบอุ่น|ส้ม|แดง|warm/.test(low)) return REPORT_COLOR_PALETTES[4].colors;
  if (/เทา|ขาวดำ|เรียบหรู|mono/.test(low)) return REPORT_COLOR_PALETTES[5].colors;
  if (/ฟ้า|synergy/.test(low)) return REPORT_COLOR_PALETTES[0].colors;
  return null;
}

export interface ChartAiPatchResult {
  block: ReportBlock;
  summary: string;
  usedLlm: boolean;
}

/**
 * สั่ง AI ปรับแต่งเฉพาะกราฟที่เลือก (ชื่อ, ชนิดกราฟ, สี, Legend, ขนาด, แอนิเมชัน, Enhancements)
 */
export async function applyAiPromptToChart(
  prompt: string,
  block: ReportBlock
): Promise<ChartAiPatchResult> {
  if (!block.chartConfig) {
    return { block, summary: 'บล็อกที่เลือกไม่ใช่กราฟ', usedLlm: false };
  }

  const systemPrompt = `You are an expert Thai Data Visualization & Report Designer AI.
Given a user prompt and a chart block JSON, return ONLY a JSON patch object with optional fields to update:
{
  "title": string,
  "subtitle": string,
  "chartType": "dual-axis"|"bar"|"stacked-bar"|"horizontal-bar"|"line"|"area"|"pie"|"donut"|"radar"|"scatter",
  "xAxisLabel": string,
  "yAxisLabel": string,
  "colSpan": number (4 to 12),
  "heightPx": number (260 to 620),
  "seriesColors": string[] (hex colors),
  "seriesLabels": string[],
  "seriesDescriptions": string[],
  "legendShow": boolean,
  "legendPosition": "top"|"bottom"|"left"|"right",
  "legendTitle": string,
  "showDataLabels": boolean,
  "showGrid": boolean,
  "showReferenceLine": boolean,
  "showTrendline": boolean,
  "sortOrder": "default"|"desc"|"asc",
  "showDataTable": boolean,
  "animationPreset": "staggered-wave"|"sequential-draw"|"elastic-bounce"|"smooth-fade-rise"|"zoom-spotlight"|"none",
  "animationDurationMs": number,
  "animationStaggerMs": number,
  "summaryThai": string (short explanation of changes made in Thai)
}
Include ONLY fields that should change based on the user's request.`;

  const userPayload = JSON.stringify(
    {
      userPrompt: prompt,
      currentChart: {
        title: block.chartConfig.title,
        subtitle: block.chartConfig.subtitle,
        chartType: block.chartConfig.chartType,
        colSpan: block.colSpan,
        heightPx: block.heightPx || 380,
        series: block.chartConfig.series,
        legend: block.chartConfig.legend,
        enhancements: block.chartConfig.enhancements,
        animation: block.chartConfig.animation
      }
    },
    null,
    2
  );

  const llmPatch = await callOpenRouterJson<Record<string, any>>(systemPrompt, userPayload);
  const nextChart = {
    ...block.chartConfig,
    series: block.chartConfig.series.map((s) => ({ ...s })),
    legend: { ...block.chartConfig.legend },
    enhancements: { ...block.chartConfig.enhancements },
    animation: {
      ...block.chartConfig.animation,
      replayNonce: (block.chartConfig.animation.replayNonce || 0) + 1
    }
  };
  let nextColSpan = block.colSpan;
  let nextHeight = block.heightPx || 380;
  const changes: string[] = [];

  if (llmPatch && typeof llmPatch === 'object') {
    if (typeof llmPatch.title === 'string' && llmPatch.title.trim()) {
      nextChart.title = llmPatch.title.trim();
      changes.push(`เปลี่ยนชื่อกราฟเป็น "${nextChart.title}"`);
    }
    if (typeof llmPatch.subtitle === 'string') nextChart.subtitle = llmPatch.subtitle.trim();
    if (typeof llmPatch.chartType === 'string') {
      nextChart.chartType = llmPatch.chartType as ReportChartType;
      changes.push(`เปลี่ยนชนิดกราฟเป็น ${nextChart.chartType}`);
    }
    if (typeof llmPatch.xAxisLabel === 'string') nextChart.xAxisLabel = llmPatch.xAxisLabel;
    if (typeof llmPatch.yAxisLabel === 'string') nextChart.yAxisLabel = llmPatch.yAxisLabel;
    if (typeof llmPatch.colSpan === 'number') {
      nextColSpan = Math.max(4, Math.min(12, Math.round(llmPatch.colSpan)));
      changes.push(`ปรับความกว้างเป็น ${nextColSpan}/12 คอลัมน์`);
    }
    if (typeof llmPatch.heightPx === 'number') {
      nextHeight = Math.max(260, Math.min(620, Math.round(llmPatch.heightPx)));
      changes.push(`ปรับความสูงเป็น ${nextHeight}px`);
    }
    if (Array.isArray(llmPatch.seriesColors)) {
      nextChart.series = nextChart.series.map((s, idx) => ({
        ...s,
        color: typeof llmPatch.seriesColors[idx] === 'string' ? llmPatch.seriesColors[idx] : s.color
      }));
      changes.push('ปรับชุดสีของกราฟ');
    }
    if (Array.isArray(llmPatch.seriesLabels)) {
      nextChart.series = nextChart.series.map((s, idx) => ({
        ...s,
        label: typeof llmPatch.seriesLabels[idx] === 'string' ? llmPatch.seriesLabels[idx] : s.label
      }));
    }
    if (Array.isArray(llmPatch.seriesDescriptions)) {
      nextChart.series = nextChart.series.map((s, idx) => ({
        ...s,
        description:
          typeof llmPatch.seriesDescriptions[idx] === 'string'
            ? llmPatch.seriesDescriptions[idx]
            : s.description
      }));
    }
    if (typeof llmPatch.legendShow === 'boolean') nextChart.legend.show = llmPatch.legendShow;
    if (typeof llmPatch.legendPosition === 'string') nextChart.legend.position = llmPatch.legendPosition as any;
    if (typeof llmPatch.legendTitle === 'string') nextChart.legend.title = llmPatch.legendTitle;
    if (typeof llmPatch.showDataLabels === 'boolean') nextChart.enhancements.showDataLabels = llmPatch.showDataLabels;
    if (typeof llmPatch.showGrid === 'boolean') nextChart.enhancements.showGrid = llmPatch.showGrid;
    if (typeof llmPatch.showReferenceLine === 'boolean') nextChart.enhancements.showReferenceLine = llmPatch.showReferenceLine;
    if (typeof llmPatch.showTrendline === 'boolean') nextChart.enhancements.showTrendline = llmPatch.showTrendline;
    if (typeof llmPatch.sortOrder === 'string') nextChart.enhancements.sortOrder = llmPatch.sortOrder as any;
    if (typeof llmPatch.showDataTable === 'boolean') nextChart.enhancements.showDataTable = llmPatch.showDataTable;
    if (typeof llmPatch.animationPreset === 'string') {
      nextChart.animation.preset = llmPatch.animationPreset as ReportAnimationPreset;
      changes.push(`ตั้งแอนิเมชัน ${nextChart.animation.preset}`);
    }
    if (typeof llmPatch.animationDurationMs === 'number') {
      nextChart.animation.durationMs = Math.max(0, Math.min(3000, llmPatch.animationDurationMs));
    }
    if (typeof llmPatch.animationStaggerMs === 'number') {
      nextChart.animation.staggerMs = Math.max(0, Math.min(600, llmPatch.animationStaggerMs));
    }

    return {
      block: { ...block, colSpan: nextColSpan, heightPx: nextHeight, title: nextChart.title, chartConfig: nextChart },
      summary: String(llmPatch.summaryThai || (changes.length ? changes.join(' • ') : 'ปรับแต่งกราฟตามคำสั่ง AI แล้ว')),
      usedLlm: true
    };
  }

  // Smart Deterministic Thai/English Fallback when OpenRouter key is absent or busy
  const detectedType = detectChartTypeFromPrompt(prompt);
  if (detectedType) {
    nextChart.chartType = detectedType;
    changes.push(`เปลี่ยนชนิดกราฟเป็น ${detectedType}`);
  }
  const detectedAnim = detectAnimationFromPrompt(prompt);
  if (detectedAnim) {
    nextChart.animation.preset = detectedAnim;
    changes.push(`ตั้งแอนิเมชันแบบ ${detectedAnim}`);
  }
  const detectedPalette = detectPaletteFromPrompt(prompt);
  if (detectedPalette) {
    nextChart.series = nextChart.series.map((s, idx) => ({
      ...s,
      color: detectedPalette[idx % detectedPalette.length]
    }));
    changes.push('ปรับชุดสีของกราฟใหม่');
  }
  const nameMatch = prompt.match(/(?:ชื่อ(?:กราฟ)?(?:เป็น|ว่า)|title\s*[:=]?)\s*["“]?([^"”\n,]+)["”]?/i);
  if (nameMatch?.[1]) {
    nextChart.title = nameMatch[1].trim();
    changes.push(`เปลี่ยนชื่อกราฟเป็น "${nextChart.title}"`);
  }
  if (/ขยาย|ใหญ่|เต็มจอ|เต็มหน้า|กว้างขึ้น/.test(prompt)) {
    nextColSpan = 12;
    nextHeight = Math.min(540, nextHeight + 90);
    changes.push('ขยายขนาดกราฟให้ใหญ่ขึ้นเต็มแถว');
  } else if (/หด|เล็ก|ย่อ|ครึ่งหน้า/.test(prompt)) {
    nextColSpan = 6;
    nextHeight = Math.max(280, nextHeight - 70);
    changes.push('ย่อขนาดกราฟเป็นครึ่งแถว (6 คอลัมน์)');
  }
  if (/เปิดตัวเลข|แสดงตัวเลข|data\s*label/i.test(prompt)) {
    nextChart.enhancements.showDataLabels = true;
    changes.push('เปิดแสดงตัวเลขบนกราฟ');
  } else if (/ซ่อนตัวเลข|ปิดตัวเลข/.test(prompt)) {
    nextChart.enhancements.showDataLabels = false;
    changes.push('ซ่อนตัวเลขบนกราฟ');
  }
  if (/เรียงมากไปน้อย|มากไปน้อย|สูงสุดก่อน|desc/i.test(prompt)) {
    nextChart.enhancements.sortOrder = 'desc';
    changes.push('เรียงลำดับข้อมูลจากมากไปน้อย');
  } else if (/เรียงน้อยไปมาก|น้อยไปมาก|asc/i.test(prompt)) {
    nextChart.enhancements.sortOrder = 'asc';
    changes.push('เรียงลำดับข้อมูลจากน้อยไปมาก');
  }
  if (/เส้นแนวโน้ม|trend/i.test(prompt)) {
    nextChart.enhancements.showTrendline = true;
    changes.push('เปิดเส้นแนวโน้ม (Trendline)');
  }
  if (/เส้นค่าเฉลี่ย|ค่าเฉลี่ย|reference/i.test(prompt)) {
    nextChart.enhancements.showReferenceLine = true;
    changes.push('เปิดเส้นค่าเฉลี่ยอ้างอิง');
  }
  if (/แสดงตาราง|ตารางประกอบ/.test(prompt)) {
    nextChart.enhancements.showDataTable = true;
    changes.push('เปิดตารางข้อมูลประกอบใต้กราฟ');
  }

  return {
    block: { ...block, colSpan: nextColSpan, heightPx: nextHeight, title: nextChart.title, chartConfig: nextChart },
    summary: changes.length ? changes.join(' • ') : 'รีเฟรชและเล่นแอนิเมชันกราฟใหม่ตามคำสั่งแล้ว',
    usedLlm: false
  };
}

export interface ReportAiPatchResult {
  document: ReportDocument;
  summary: string;
  usedLlm: boolean;
}

/**
 * สั่ง AI ปรับแต่งรายละเอียดทั้งหน้ารายงาน (Template, สัดส่วน, โทนสี, หัวข้อ, ปรับข้อความ, ชนิดกราฟ/แอนิเมชัน)
 */
export async function applyAiPromptToReport(
  prompt: string,
  doc: ReportDocument
): Promise<ReportAiPatchResult> {
  const systemPrompt = `You are an expert Thai Executive Report Designer & Data Storytelling AI.
Given a user instruction and a report summary, return ONLY a valid JSON patch object with optional fields:
{
  "title": string,
  "subtitle": string,
  "aspectRatio": "a4-portrait"|"a4-landscape"|"16-9"|"4-3"|"16-10"|"letter-portrait"|"letter-landscape"|"1-1",
  "templateId": "official-policy-brief"|"executive-boardroom"|"synergy-comparison-split"|"data-storytelling"|"presentation-deck-16-9"|"analytical-matrix",
  "themeColor": string (hex),
  "paletteIndex": number (0 to 5),
  "allChartType": "dual-axis"|"bar"|"stacked-bar"|"horizontal-bar"|"line"|"area"|"pie"|"donut"|"radar"|"scatter",
  "allAnimationPreset": "staggered-wave"|"sequential-draw"|"elastic-bounce"|"smooth-fade-rise"|"zoom-spotlight"|"none",
  "textUpdates": [{ "blockId": string, "htmlContent": string }],
  "summaryThai": string
}
Include ONLY fields requested by the user. Keep Thai formal executive language if asked to rewrite text.`;

  const compactBlocks = doc.pages.flatMap((p) =>
    p.blocks.map((b) => ({
      blockId: b.id,
      type: b.type,
      title: b.title || b.chartConfig?.title || '',
      textSnippet: (b.htmlContent || '').replace(/<[^>]+>/g, ' ').slice(0, 260)
    }))
  );

  const llmPatch = await callOpenRouterJson<Record<string, any>>(
    systemPrompt,
    JSON.stringify(
      {
        userPrompt: prompt,
        currentReport: {
          title: doc.title,
          subtitle: doc.subtitle,
          aspectRatio: doc.aspectRatio,
          templateId: doc.templateId,
          themeColor: doc.themeColor,
          blocks: compactBlocks
        }
      },
      null,
      2
    )
  );

  let nextDoc: ReportDocument = {
    ...doc,
    pages: doc.pages.map((p) => ({
      ...p,
      blocks: p.blocks.map((b) => ({
        ...b,
        chartConfig: b.chartConfig
          ? {
              ...b.chartConfig,
              series: b.chartConfig.series.map((s) => ({ ...s })),
              animation: { ...b.chartConfig.animation }
            }
          : undefined
      }))
    })),
    updatedAt: new Date().toISOString()
  };

  const changes: string[] = [];

  if (llmPatch && typeof llmPatch === 'object') {
    if (typeof llmPatch.title === 'string' && llmPatch.title.trim()) {
      nextDoc.title = llmPatch.title.trim();
      changes.push(`อัปเดตชื่อรายงาน`);
    }
    if (typeof llmPatch.subtitle === 'string') nextDoc.subtitle = llmPatch.subtitle.trim();
    if (typeof llmPatch.themeColor === 'string' && /^#[0-9a-f]{3,6}$/i.test(llmPatch.themeColor)) {
      nextDoc.themeColor = llmPatch.themeColor;
      changes.push(`ปรับโทนสีหลักเป็น ${llmPatch.themeColor}`);
    }
    if (typeof llmPatch.templateId === 'string') {
      nextDoc = applyReportTemplate(nextDoc, llmPatch.templateId as ReportTemplateId, false);
      changes.push(`เปลี่ยน Template เป็น ${llmPatch.templateId}`);
    }
    if (typeof llmPatch.aspectRatio === 'string') {
      nextDoc.aspectRatio = llmPatch.aspectRatio as ReportAspectRatio;
      changes.push(`ปรับสัดส่วนหน้าเป็น ${llmPatch.aspectRatio}`);
    }
    if (typeof llmPatch.paletteIndex === 'number') {
      const pal = REPORT_COLOR_PALETTES[Math.abs(Math.round(llmPatch.paletteIndex)) % REPORT_COLOR_PALETTES.length];
      nextDoc.themeColor = pal.colors[0];
      nextDoc.pages.forEach((p) =>
        p.blocks.forEach((b) => {
          if (b.chartConfig) {
            b.chartConfig.series = b.chartConfig.series.map((s, i) => ({
              ...s,
              color: pal.colors[i % pal.colors.length]
            }));
          }
        })
      );
      changes.push(`เปลี่ยนโทนสีกราฟทั้งหมดเป็นชุด ${pal.name}`);
    }
    if (typeof llmPatch.allChartType === 'string') {
      nextDoc.pages.forEach((p) =>
        p.blocks.forEach((b) => {
          if (b.chartConfig) {
            b.chartConfig.chartType = llmPatch.allChartType as ReportChartType;
            b.chartConfig.animation.replayNonce = (b.chartConfig.animation.replayNonce || 0) + 1;
          }
        })
      );
      changes.push(`เปลี่ยนชนิดกราฟทั้งหมดเป็น ${llmPatch.allChartType}`);
    }
    if (typeof llmPatch.allAnimationPreset === 'string') {
      nextDoc.pages.forEach((p) =>
        p.blocks.forEach((b) => {
          if (b.chartConfig) {
            b.chartConfig.animation.preset = llmPatch.allAnimationPreset as ReportAnimationPreset;
            b.chartConfig.animation.replayNonce = (b.chartConfig.animation.replayNonce || 0) + 1;
          }
        })
      );
      changes.push(`ตั้งแอนิเมชันกราฟทั้งหมดเป็น ${llmPatch.allAnimationPreset}`);
    }
    if (Array.isArray(llmPatch.textUpdates)) {
      const byId = new Map<string, string>();
      for (const tu of llmPatch.textUpdates) {
        if (tu?.blockId && typeof tu.htmlContent === 'string') {
          byId.set(String(tu.blockId), tu.htmlContent);
        }
      }
      if (byId.size > 0) {
        nextDoc.pages.forEach((p) =>
          p.blocks.forEach((b) => {
            if (byId.has(b.id)) {
              b.htmlContent = byId.get(b.id);
            }
          })
        );
        changes.push(`ปรับปรุงเนื้อหาข้อความ ${byId.size} ส่วน`);
      }
    }

    return {
      document: nextDoc,
      summary: String(llmPatch.summaryThai || (changes.length ? changes.join(' • ') : 'ปรับแต่งรายงานตามคำสั่ง AI สำเร็จ')),
      usedLlm: true
    };
  }

  // Deterministic Fallback
  const low = prompt.toLowerCase();
  if (/16:9|16-9|widescreen|นำเสนอแนวนอน/.test(low)) {
    nextDoc.aspectRatio = '16-9';
    changes.push('ปรับสัดส่วนหน้าเป็น 16:9 นำเสนอ');
  } else if (/a4.*แนวนอน|แนวนอน.*a4/.test(low)) {
    nextDoc.aspectRatio = 'a4-landscape';
    changes.push('ปรับสัดส่วนหน้าเป็น A4 แนวนอน');
  } else if (/a4|แนวตั้ง/.test(low)) {
    nextDoc.aspectRatio = 'a4-portrait';
    changes.push('ปรับสัดส่วนหน้าเป็น A4 แนวตั้ง');
  } else if (/4:3|4-3/.test(low)) {
    nextDoc.aspectRatio = '4-3';
    changes.push('ปรับสัดส่วนหน้าเป็น 4:3');
  }

  if (/boardroom|ผู้บริหาร|2 คอลัมน์/.test(low)) {
    nextDoc = applyReportTemplate(nextDoc, 'executive-boardroom', false);
    changes.push('เปลี่ยนเป็น Template Executive Boardroom');
  } else if (/deck|สไลด์/.test(low)) {
    nextDoc = applyReportTemplate(nextDoc, 'presentation-deck-16-9', false);
    changes.push('เปลี่ยนเป็น Template Presentation Deck 16:9');
  } else if (/story|เล่าเรื่อง/.test(low)) {
    nextDoc = applyReportTemplate(nextDoc, 'data-storytelling', false);
    changes.push('เปลี่ยนเป็น Template Data Storytelling');
  } else if (/matrix|bento/.test(low)) {
    nextDoc = applyReportTemplate(nextDoc, 'analytical-matrix', false);
    changes.push('เปลี่ยนเป็น Template Analytical Matrix');
  } else if (/split|เทียบซ้ายขวา/.test(low)) {
    nextDoc = applyReportTemplate(nextDoc, 'synergy-comparison-split', false);
    changes.push('เปลี่ยนเป็น Template Synergy Comparison Split');
  } else if (/policy brief|ทางการ|ราชการ/.test(low)) {
    nextDoc = applyReportTemplate(nextDoc, 'official-policy-brief', false);
    changes.push('เปลี่ยนเป็น Template Official Policy Brief');
  }

  const pal = detectPaletteFromPrompt(prompt);
  if (pal) {
    nextDoc.themeColor = pal[0];
    nextDoc.pages.forEach((p) =>
      p.blocks.forEach((b) => {
        if (b.accentColor) b.accentColor = pal[0];
        if (b.chartConfig) {
          b.chartConfig.series = b.chartConfig.series.map((s, i) => ({
            ...s,
            color: pal[i % pal.length]
          }));
        }
      })
    );
    changes.push('ปรับโทนสีทั้งรายงาน');
  }

  const chartType = detectChartTypeFromPrompt(prompt);
  if (chartType) {
    nextDoc.pages.forEach((p) =>
      p.blocks.forEach((b) => {
        if (b.chartConfig) {
          b.chartConfig.chartType = chartType;
          b.chartConfig.animation.replayNonce = (b.chartConfig.animation.replayNonce || 0) + 1;
        }
      })
    );
    changes.push(`เปลี่ยนกราฟเป็นแบบ ${chartType}`);
  }

  const anim = detectAnimationFromPrompt(prompt);
  if (anim) {
    nextDoc.pages.forEach((p) =>
      p.blocks.forEach((b) => {
        if (b.chartConfig) {
          b.chartConfig.animation.preset = anim;
          b.chartConfig.animation.replayNonce = (b.chartConfig.animation.replayNonce || 0) + 1;
        }
      })
    );
    changes.push(`ตั้งแอนิเมชันกราฟทั้งหมดเป็น ${anim}`);
  }

  return {
    document: nextDoc,
    summary: changes.length ? changes.join(' • ') : 'ปรับปรุงและจัดระเบียบรายงานตามคำสั่งเรียบร้อยแล้ว',
    usedLlm: false
  };
}
