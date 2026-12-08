import { domToPng } from 'modern-screenshot';
import { jsPDF } from 'jspdf';
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType
} from 'docx';
import PptxGenJS from 'pptxgenjs';
import {
  getAspectRatioSpec,
  type ReportBlock,
  type ReportChartConfig,
  type ReportDocument
} from './reportTypes';
import { getTemplateThemeSpec } from './reportTemplates';

function sanitizeFilename(name: string): string {
  return (name || 'MDC_Report').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80);
}

function stripHtml(html?: string): string {
  if (!html) return '';
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h1|h2|h3|h4)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function triggerDownloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function dataUrlToUint8Array(dataUrl: string): Promise<Uint8Array> {
  const res = await fetch(dataUrl);
  const buf = await res.arrayBuffer();
  return new Uint8Array(buf);
}

/**
 * 1. Export PDF (.pdf) ความละเอียดสูงตรงตามสัดส่วนหน้ากระดาษ/สไลด์ที่เลือกทุกหน้า
 */
export async function exportReportToPdf(
  doc: ReportDocument,
  pageElements: Array<HTMLElement | null>
): Promise<void> {
  const spec = getAspectRatioSpec(doc.aspectRatio);
  const theme = getTemplateThemeSpec(doc.templateId);
  const pdf = new jsPDF({
    orientation: spec.orientation,
    unit: 'mm',
    format: [spec.widthMm, spec.heightMm],
    compress: true
  });

  let addedPages = 0;
  for (let i = 0; i < pageElements.length; i++) {
    const el = pageElements[i];
    if (!el) continue;

    const pngDataUrl = await domToPng(el, {
      scale: 2,
      backgroundColor: theme.pageBg || '#ffffff',
      filter: (node) => {
        if (node instanceof HTMLElement && node.dataset.reportUiChrome === 'true') {
          return false;
        }
        return true;
      }
    });

    if (addedPages > 0) {
      pdf.addPage([spec.widthMm, spec.heightMm], spec.orientation);
    }

    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = reject;
      img.src = pngDataUrl;
    });

    const ratio = img.width / img.height;
    let drawW = spec.widthMm;
    let drawH = drawW / ratio;
    if (drawH > spec.heightMm) {
      drawH = spec.heightMm;
      drawW = drawH * ratio;
    }
    const x = (spec.widthMm - drawW) / 2;
    const y = (spec.heightMm - drawH) / 2;
    pdf.addImage(pngDataUrl, 'PNG', x, y, drawW, drawH, undefined, 'FAST');
    addedPages++;
  }

  pdf.save(`${sanitizeFilename(doc.title)}.pdf`);
}

/**
 * 2. Export Word (.docx) เอกสารแท้แก้ไขข้อความ/ตารางได้ พร้อมรูปกราฟความละเอียดสูงและ Legend Block
 */
export async function exportReportToWord(
  doc: ReportDocument,
  chartElementsByBlockId: Record<string, HTMLElement | null>
): Promise<void> {
  const spec = getAspectRatioSpec(doc.aspectRatio);
  const twipW = Math.round(spec.widthIn * 1440);
  const twipH = Math.round(spec.heightIn * 1440);
  const children: Array<Paragraph | Table> = [];

  for (let pIdx = 0; pIdx < doc.pages.length; pIdx++) {
    const page = doc.pages[pIdx];
    if (pIdx > 0) {
      children.push(new Paragraph({ pageBreakBefore: true, children: [] }));
    }

    for (const block of page.blocks) {
      if (block.type === 'header') {
        children.push(
          new Paragraph({
            heading: HeadingLevel.TITLE,
            spacing: { after: 140 },
            children: [
              new TextRun({
                text: stripHtml(block.htmlContent).split('\n')[0] || block.title || doc.title,
                bold: true,
                size: 36,
                color: (doc.themeColor || '#0f172a').replace('#', ''),
                font: 'TH Sarabun New'
              })
            ]
          })
        );
        const restLines = stripHtml(block.htmlContent).split('\n').slice(1).filter(Boolean);
        restLines.forEach((line) => {
          children.push(
            new Paragraph({
              spacing: { after: 120 },
              children: [new TextRun({ text: line, size: 24, color: '475569', font: 'TH Sarabun New' })]
            })
          );
        });
      } else if (block.type === 'kpi-row' && block.kpis?.length) {
        const kpiCells = block.kpis.map(
          (k) =>
            new TableCell({
              width: { size: Math.floor(100 / block.kpis!.length), type: WidthType.PERCENTAGE },
              shading: { fill: 'F8FAFC' },
              margins: { top: 100, bottom: 100, left: 140, right: 140 },
              borders: {
                top: { style: BorderStyle.SINGLE, size: 6, color: k.accentColor.replace('#', '') },
                bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' }
              },
              children: [
                new Paragraph({
                  children: [new TextRun({ text: k.label, bold: true, size: 20, color: '334155', font: 'TH Sarabun New' })]
                }),
                new Paragraph({
                  spacing: { before: 60, after: 40 },
                  children: [
                    new TextRun({
                      text: k.value,
                      bold: true,
                      size: 32,
                      color: k.accentColor.replace('#', ''),
                      font: 'TH Sarabun New'
                    })
                  ]
                }),
                ...(k.sublabel
                  ? [
                      new Paragraph({
                        children: [new TextRun({ text: k.sublabel, size: 18, color: '64748B', font: 'TH Sarabun New' })]
                      })
                    ]
                  : [])
              ]
            })
        );
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [new TableRow({ children: kpiCells })]
          })
        );
        children.push(new Paragraph({ spacing: { after: 140 }, children: [] }));
      } else if (block.type === 'text' || block.type === 'callout') {
        const align =
          block.textStyle?.textAlign === 'center'
            ? AlignmentType.CENTER
            : block.textStyle?.textAlign === 'right'
              ? AlignmentType.RIGHT
              : AlignmentType.LEFT;
        const lines = stripHtml(block.htmlContent).split('\n').filter(Boolean);
        lines.forEach((line, lIdx) => {
          children.push(
            new Paragraph({
              alignment: align,
              spacing: { after: 90 },
              children: [
                new TextRun({
                  text: line,
                  bold: lIdx === 0 && block.type === 'callout' ? true : Boolean(block.textStyle?.bold),
                  italics: Boolean(block.textStyle?.italic),
                  underline: block.textStyle?.underline ? {} : undefined,
                  size: Math.max(22, Math.round((block.textStyle?.fontSize || 14) * 1.65)),
                  color: (block.textStyle?.color || '#1e293b').replace('#', ''),
                  font: 'TH Sarabun New'
                })
              ]
            })
          );
        });
        children.push(new Paragraph({ spacing: { after: 80 }, children: [] }));
      } else if (block.type === 'chart' && block.chartConfig) {
        children.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 120, after: 60 },
            children: [
              new TextRun({
                text: block.chartConfig.title,
                bold: true,
                size: 28,
                color: '0F172A',
                font: 'TH Sarabun New'
              })
            ]
          })
        );
        if (block.chartConfig.subtitle) {
          children.push(
            new Paragraph({
              spacing: { after: 100 },
              children: [
                new TextRun({
                  text: block.chartConfig.subtitle,
                  size: 22,
                  color: '475569',
                  font: 'TH Sarabun New'
                })
              ]
            })
          );
        }

        const chartEl = chartElementsByBlockId[block.id];
        if (chartEl) {
          try {
            const pngUrl = await domToPng(chartEl, { scale: 2, backgroundColor: '#ffffff' });
            const bytes = await dataUrlToUint8Array(pngUrl);
            const targetW = spec.orientation === 'landscape' ? 680 : 540;
            const rect = chartEl.getBoundingClientRect();
            const targetH = rect.width > 0 ? Math.round((targetW * rect.height) / rect.width) : 300;
            children.push(
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 120 },
                children: [
                  new ImageRun({
                    data: bytes,
                    transformation: { width: targetW, height: Math.min(460, Math.max(180, targetH)) },
                    type: 'png'
                  })
                ]
              })
            );
          } catch (err) {
            console.warn('Chart capture for Word skipped:', err);
          }
        }

        // Legend descriptions block in Word
        if (block.chartConfig.legend?.show && block.chartConfig.series.length > 0) {
          block.chartConfig.series.forEach((s) => {
            children.push(
              new Paragraph({
                spacing: { after: 50 },
                children: [
                  new TextRun({ text: '■ ', bold: true, color: s.color.replace('#', ''), size: 22 }),
                  new TextRun({ text: `${s.label}: `, bold: true, size: 22, color: '0F172A', font: 'TH Sarabun New' }),
                  new TextRun({ text: s.description || '-', size: 22, color: '475569', font: 'TH Sarabun New' })
                ]
              })
            );
          });
        }
      } else if (block.type === 'table' && block.tableData) {
        children.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_3,
            spacing: { before: 120, after: 80 },
            children: [
              new TextRun({ text: block.tableData.title, bold: true, size: 26, color: '0F172A', font: 'TH Sarabun New' })
            ]
          })
        );
        const headerRow = new TableRow({
          tableHeader: true,
          children: block.tableData.columns.map(
            (col) =>
              new TableCell({
                shading: { fill: '0F172A' },
                margins: { top: 80, bottom: 80, left: 100, right: 100 },
                children: [
                  new Paragraph({
                    children: [new TextRun({ text: col, bold: true, color: 'FFFFFF', size: 21, font: 'TH Sarabun New' })]
                  })
                ]
              })
          )
        });
        const bodyRows = block.tableData.rows.map(
          (row, rIdx) =>
            new TableRow({
              children: row.map(
                (val, cIdx) =>
                  new TableCell({
                    shading: { fill: rIdx % 2 === 0 ? 'FFFFFF' : 'F8FAFC' },
                    margins: { top: 60, bottom: 60, left: 100, right: 100 },
                    children: [
                      new Paragraph({
                        children: [
                          new TextRun({
                            text: String(val ?? ''),
                            bold: cIdx === 0 && Boolean(block.tableData?.highlightFirstColumn),
                            size: 21,
                            color: '1E293B',
                            font: 'TH Sarabun New'
                          })
                        ]
                      })
                    ]
                  })
              )
            })
        );
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [headerRow, ...bodyRows]
          })
        );
        children.push(new Paragraph({ spacing: { after: 140 }, children: [] }));
      }
    }
  }

  const wordDoc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { width: twipW, height: twipH },
            margin: { top: 900, bottom: 900, left: 900, right: 900 }
          }
        },
        children
      }
    ]
  });

  const blob = await Packer.toBlob(wordDoc);
  triggerDownloadBlob(blob, `${sanitizeFilename(doc.title)}.docx`);
}

function addNativePptxChart(
  pptx: PptxGenJS,
  slide: PptxGenJS.Slide,
  cfg: ReportChartConfig,
  box: { x: number; y: number; w: number; h: number }
): boolean {
  const labels = cfg.data.map((d) => String(d[cfg.xKey] ?? d.name ?? ''));
  if (labels.length === 0 || cfg.series.length === 0) return false;

  const seriesColors = cfg.series.map((s) => s.color.replace('#', ''));
  const baseOpts: any = {
    x: box.x,
    y: box.y,
    w: box.w,
    h: box.h,
    showTitle: true,
    title: cfg.title,
    titleFontFace: 'Kanit',
    titleFontSize: 13,
    titleColor: '0F172A',
    showLegend: cfg.legend.show,
    legendPos: cfg.legend.position === 'top' ? 't' : cfg.legend.position === 'left' ? 'l' : cfg.legend.position === 'right' ? 'r' : 'b',
    showValue: cfg.enhancements.showDataLabels,
    chartColors: seriesColors
  };

  if (cfg.chartType === 'pie' || cfg.chartType === 'donut') {
    const firstKey = cfg.series[0].key;
    const pieData = [{ name: cfg.series[0].label, labels, values: cfg.data.map((d) => Number(d[firstKey] || 0)) }];
    slide.addChart(
      cfg.chartType === 'donut' ? pptx.ChartType.doughnut : pptx.ChartType.pie,
      pieData,
      { ...baseOpts, showPercent: true, chartColors: ['0284C7', '059669', '7C3AED', 'F59E0B', 'DC2626', '0EA5E9'] }
    );
    return true;
  }

  if (cfg.chartType === 'dual-axis') {
    // Dual-axis combo charts look sharpest with image snapshot or bar chart fallback
    return false;
  }

  const pptxSeries = cfg.series.map((s) => ({
    name: s.label,
    labels,
    values: cfg.data.map((d) => Number(d[s.key] || 0))
  }));

  if (cfg.chartType === 'line') {
    slide.addChart(pptx.ChartType.line, pptxSeries, { ...baseOpts, lineSmooth: true, lineSize: 3 });
    return true;
  }
  if (cfg.chartType === 'area') {
    slide.addChart(pptx.ChartType.area, pptxSeries, baseOpts);
    return true;
  }
  if (cfg.chartType === 'radar') {
    slide.addChart(pptx.ChartType.radar, pptxSeries, baseOpts);
    return true;
  }
  if (cfg.chartType === 'horizontal-bar') {
    slide.addChart(pptx.ChartType.bar, pptxSeries, { ...baseOpts, barDir: 'bar' });
    return true;
  }
  if (cfg.chartType === 'stacked-bar') {
    slide.addChart(pptx.ChartType.bar, pptxSeries, { ...baseOpts, barDir: 'col', barGrouping: 'stacked' });
    return true;
  }
  if (cfg.chartType === 'scatter') {
    const xSeries = cfg.series[0];
    const ySeries = cfg.series[1] || cfg.series[0];
    const scatterData = [
      { name: 'X', values: cfg.data.map((d, i) => Number(d[xSeries.key] ?? i + 1)) },
      { name: ySeries.label, values: cfg.data.map((d) => Number(d[ySeries.key] ?? 0)) }
    ];
    slide.addChart(pptx.ChartType.scatter, scatterData, baseOpts);
    return true;
  }

  // Default bar
  slide.addChart(pptx.ChartType.bar, pptxSeries, { ...baseOpts, barDir: 'col', barGrouping: 'clustered' });
  return true;
}

/**
 * 3. Export PowerPoint (.pptx) สไลด์และกราฟ Native Editable ตรงตามสัดส่วนหน้า (16:9 / 4:3 / A4 ฯลฯ)
 */
export async function exportReportToPptx(
  doc: ReportDocument,
  chartElementsByBlockId: Record<string, HTMLElement | null>
): Promise<void> {
  const spec = getAspectRatioSpec(doc.aspectRatio);
  const pptx = new PptxGenJS();
  pptx.defineLayout({ name: 'MDC_REPORT_LAYOUT', width: spec.widthIn, height: spec.heightIn });
  pptx.layout = 'MDC_REPORT_LAYOUT';
  pptx.author = 'ศูนย์คุณธรรม (องค์การมหาชน)';
  pptx.title = doc.title;

  const marginX = 0.45;
  const contentW = spec.widthIn - marginX * 2;

  for (const page of doc.pages) {
    const slide = pptx.addSlide();
    slide.background = { color: 'FFFFFF' };

    // Subtle top accent bar
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: spec.widthIn,
      h: 0.08,
      fill: { color: (doc.themeColor || '#0284c7').replace('#', '') }
    });

    // Flow blocks in 12-column rows onto slide coordinates
    let cursorY = 0.25;
    let rowColUsed = 0;
    let rowMaxH = 0;
    const rowItems: Array<{ block: ReportBlock; x: number; w: number; h: number }> = [];

    const flushRow = async () => {
      if (rowItems.length === 0) return;
      for (const item of rowItems) {
        const { block, x, w, h } = item;
        const y = cursorY;

        if (block.type === 'header') {
          const lines = stripHtml(block.htmlContent).split('\n').filter(Boolean);
          slide.addText(lines[0] || block.title || doc.title, {
            x,
            y,
            w,
            h: 0.55,
            fontFace: 'Kanit',
            fontSize: 20,
            bold: true,
            color: '0F172A'
          });
          if (lines[1]) {
            slide.addText(lines.slice(1).join(' '), {
              x,
              y: y + 0.48,
              w,
              h: 0.35,
              fontFace: 'Kanit',
              fontSize: 11,
              color: '475569'
            });
          }
        } else if (block.type === 'kpi-row' && block.kpis?.length) {
          const gap = 0.14;
          const cardW = (w - gap * (block.kpis.length - 1)) / block.kpis.length;
          block.kpis.forEach((k, idx) => {
            const cx = x + idx * (cardW + gap);
            slide.addShape(pptx.ShapeType.roundRect, {
              x: cx,
              y,
              w: cardW,
              h: h - 0.06,
              fill: { color: 'F8FAFC' },
              line: { color: k.accentColor.replace('#', ''), width: 1.5 }
            });
            slide.addText(k.label, {
              x: cx + 0.12,
              y: y + 0.08,
              w: cardW - 0.24,
              h: 0.28,
              fontFace: 'Kanit',
              fontSize: 10,
              bold: true,
              color: '334155'
            });
            slide.addText(k.value, {
              x: cx + 0.12,
              y: y + 0.34,
              w: cardW - 0.24,
              h: 0.42,
              fontFace: 'Kanit',
              fontSize: 20,
              bold: true,
              color: k.accentColor.replace('#', '')
            });
            if (k.sublabel) {
              slide.addText(k.sublabel, {
                x: cx + 0.12,
                y: y + 0.74,
                w: cardW - 0.24,
                h: 0.25,
                fontFace: 'Kanit',
                fontSize: 8.5,
                color: '64748B'
              });
            }
          });
        } else if (block.type === 'text' || block.type === 'callout') {
          slide.addShape(pptx.ShapeType.roundRect, {
            x,
            y,
            w,
            h: h - 0.06,
            fill: { color: block.type === 'callout' ? 'F0F9FF' : 'F8FAFC' },
            line: { color: block.type === 'callout' ? '7DD3FC' : 'E2E8F0', width: 1 }
          });
          slide.addText(stripHtml(block.htmlContent), {
            x: x + 0.14,
            y: y + 0.1,
            w: w - 0.28,
            h: h - 0.22,
            fontFace: 'Kanit',
            fontSize: Math.max(9.5, Math.min(16, (block.textStyle?.fontSize || 14) * 0.78)),
            bold: Boolean(block.textStyle?.bold),
            italic: Boolean(block.textStyle?.italic),
            underline: block.textStyle?.underline ? { style: 'sng' } : undefined,
            color: (block.textStyle?.color || '#1e293b').replace('#', ''),
            valign: 'top',
            align: block.textStyle?.textAlign || 'left'
          });
        } else if (block.type === 'chart' && block.chartConfig) {
          const addedNative = addNativePptxChart(pptx, slide, block.chartConfig, {
            x,
            y,
            w,
            h: h - 0.08
          });
          if (!addedNative) {
            const chartEl = chartElementsByBlockId[block.id];
            if (chartEl) {
              try {
                const pngUrl = await domToPng(chartEl, { scale: 2, backgroundColor: '#ffffff' });
                slide.addImage({ data: pngUrl, x, y, w, h: h - 0.08 });
              } catch {}
            }
          }
        } else if (block.type === 'table' && block.tableData) {
          const tableRows: any[][] = [
            block.tableData.columns.map((c) => ({
              text: c,
              options: { bold: true, color: 'FFFFFF', fill: { color: '0F172A' }, fontFace: 'Kanit', fontSize: 10 }
            })),
            ...block.tableData.rows.slice(0, 10).map((r, rIdx) =>
              r.map((val, cIdx) => ({
                text: String(val ?? ''),
                options: {
                  bold: cIdx === 0,
                  color: '1E293B',
                  fill: { color: rIdx % 2 === 0 ? 'FFFFFF' : 'F8FAFC' },
                  fontFace: 'Kanit',
                  fontSize: 9.5
                }
              }))
            )
          ];
          slide.addTable(tableRows, {
            x,
            y,
            w,
            border: { pt: 0.5, color: 'CBD5E1' },
            autoPage: false
          });
        }
      }
      cursorY += rowMaxH + 0.14;
      rowItems.length = 0;
      rowColUsed = 0;
      rowMaxH = 0;
    };

    for (const block of page.blocks) {
      const span = Math.max(3, Math.min(12, block.colSpan || 12));
      if (rowColUsed + span > 12) {
        await flushRow();
      }
      const w = (contentW * span) / 12 - (span < 12 ? 0.08 : 0);
      const x = marginX + (contentW * rowColUsed) / 12;
      const defaultH =
        block.type === 'header'
          ? 0.9
          : block.type === 'kpi-row'
            ? 1.08
            : block.type === 'chart'
              ? Math.min(spec.heightIn - 1.4, Math.max(2.6, ((block.heightPx || 360) / spec.heightPx) * spec.heightIn))
              : block.type === 'table'
                ? 2.2
                : 1.5;
      const availableH = Math.max(0.9, spec.heightIn - cursorY - 0.25);
      const h = Math.min(defaultH, availableH);

      rowItems.push({ block, x, w, h });
      rowColUsed += span;
      rowMaxH = Math.max(rowMaxH, h);
    }
    await flushRow();
  }

  await pptx.writeFile({ fileName: `${sanitizeFilename(doc.title)}.pptx` });
}

/**
 * 4. Export Interactive Animated HTML Presentation (.html) — เปิดนำเสนอกราฟเคลื่อนไหวไล่จังหวะได้ทุกเครื่อง
 */
export function exportReportToAnimatedHtml(doc: ReportDocument): void {
  const spec = getAspectRatioSpec(doc.aspectRatio);
  const theme = getTemplateThemeSpec(doc.templateId);
  const safeJson = JSON.stringify(doc).replace(/</g, '\\u003c');
  const safeThemeJson = JSON.stringify(theme).replace(/</g, '\\u003c');

  const html = `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${doc.title.replace(/</g, '&lt;')}</title>
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Thai:wght@400;600;700&family=Kanit:wght@400;600;700;800&family=Noto+Sans+Thai:wght@400;600;700&family=Prompt:wght@400;600;700&family=Sarabun:wght@400;600;700&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; background: #0f172a; color: #0f172a; font-family: ${theme.bodyFont}; display: flex; flex-direction: column; min-height: 100vh; }
    .topbar { display: flex; align-items: center; justify-content: space-between; padding: 12px 24px; background: #1e293b; color: #f8fafc; gap: 12px; flex-wrap: wrap; font-family: 'Kanit', sans-serif; }
    .topbar button { padding: 8px 16px; border-radius: 9px; border: 1px solid #475569; background: #334155; color: #fff; font-family: inherit; font-weight: 700; cursor: pointer; }
    .topbar button.primary { background: #0284c7; border-color: #38bdf8; }
    .stage { flex: 1; display: flex; align-items: center; justify-content: center; padding: 24px; overflow: auto; }
    .slide { width: ${spec.widthPx}px; max-width: 96vw; min-height: ${spec.heightPx}px; background: ${theme.pageBg}; border-radius: 16px; padding: ${theme.pagePadding}; padding-top: calc(${theme.topAccentHeight}px + 16px); box-shadow: 0 24px 60px rgba(0,0,0,0.45); position: relative; display: flex; flex-direction: column; overflow: hidden; }
    .slide-bar { position: absolute; top: 0; left: 0; right: 0; height: ${theme.topAccentHeight}px; background: ${theme.topAccentBar}; }
    .slide-grid { flex: 1; display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: ${theme.gridGap}; align-items: stretch; }
    .slide-footer { margin-top: 12px; padding-top: 8px; border-top: ${theme.footerBorder}; display: flex; justify-content: space-between; font-size: 11.5px; color: ${theme.footerTextColor}; font-weight: 600; }
    .blk { min-width: 0; height: 100%; }
    .dark-hdr, .dark-hdr * { color: #ffffff !important; }
    .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; height: 100%; }
    .kpi-card { background: ${theme.kpiCardBg}; border: ${theme.kpiCardBorder}; border-radius: ${theme.cardRadius}; padding: 13px 16px; box-shadow: ${theme.cardShadow}; }
    .chart-card { border: ${theme.cardBorder}; border-radius: ${theme.cardRadius}; padding: 16px; background: ${theme.cardBg}; box-shadow: ${theme.cardShadow}; height: 100%; display: flex; flex-direction: column; justify-content: space-between; }
    table { width: 100%; border-collapse: collapse; font-size: 13.5px; background: #fff; }
    th { background: ${theme.tableHeaderBg}; color: ${theme.tableHeaderText}; padding: 9px 12px; text-align: left; font-family: ${theme.headingFont}; }
    td { padding: 8px 12px; border-bottom: 1px solid #e2e8f0; }
    @keyframes barGrow { from { transform: scaleY(0); opacity: 0; } to { transform: scaleY(1); opacity: 1; } }
    @keyframes fadeUp { from { transform: translateY(18px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
    @keyframes elasticPop { 0% { transform: scaleY(0); opacity: 0; } 70% { transform: scaleY(1.06); opacity: 1; } 100% { transform: scaleY(1); opacity: 1; } }
    .anim-bar { transform-box: fill-box; transform-origin: bottom; opacity: 0; animation: barGrow var(--dur) cubic-bezier(.2,.8,.2,1) var(--delay) forwards; }
    .anim-bar.elastic { animation-name: elasticPop; }
    .anim-fade { opacity: 0; animation: fadeUp var(--dur) ease var(--delay) forwards; }
  </style>
</head>
<body>
  <div class="topbar">
    <div style="font-weight:800;font-size:16px;" id="deckTitle"></div>
    <div style="display:flex;align-items:center;gap:10px;">
      <button onclick="prevSlide()">◀ ก่อนหน้า</button>
      <span id="pageCounter" style="font-weight:700;"></span>
      <button onclick="nextSlide()">ถัดไป ▶</button>
      <button class="primary" onclick="renderSlide()">↻ เล่นแอนิเมชันซ้ำ</button>
    </div>
  </div>
  <div class="stage"><div id="slideRoot" class="slide"><div class="slide-bar"></div><div id="slideGrid" class="slide-grid"></div><div id="slideFooter" class="slide-footer"></div></div></div>
  <script>
    const DOC = ${safeJson};
    const THEME = ${safeThemeJson};
    let currentIdx = 0;
    document.getElementById('deckTitle').textContent = DOC.title;

    function buildAnimatedSvgChart(cfg) {
      const data = cfg.data || [];
      const series = cfg.series || [];
      if (!data.length || !series.length) return '<div style="color:#64748b">ไม่มีข้อมูลกราฟ</div>';
      const W = 720, H = 260, padL = 52, padR = 26, padT = 26, padB = 46;
      const plotW = W - padL - padR, plotH = H - padT - padB;
      const s0 = series[0];
      const maxV = Math.max(1, ...data.map(d => Math.max(...series.map(s => Number(d[s.key] || 0))))) * 1.15;
      const dur = (cfg.animation && cfg.animation.durationMs != null ? cfg.animation.durationMs : 900) + 'ms';
      const stag = cfg.animation && cfg.animation.staggerMs != null ? cfg.animation.staggerMs : 110;
      const isElastic = cfg.animation && cfg.animation.preset === 'elastic-bounce';

      let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto;overflow:visible;">';
      for (let g = 0; g <= 4; g++) {
        const gy = padT + (plotH * g) / 4;
        svg += '<line x1="' + padL + '" y1="' + gy + '" x2="' + (W - padR) + '" y2="' + gy + '" stroke="#e2e8f0" stroke-dasharray="3 3" />';
      }
      const groupW = plotW / data.length;
      const barW = Math.min(34, (groupW * 0.72) / Math.max(1, series.length));
      data.forEach((row, i) => {
        const cx = padL + i * groupW + groupW / 2;
        series.forEach((s, si) => {
          const val = Number(row[s.key] || 0);
          const bh = Math.max(2, (val / maxV) * plotH);
          const bx = cx - (series.length * barW) / 2 + si * barW;
          const by = padT + plotH - bh;
          const delay = (i * stag + si * 180) + 'ms';
          svg += '<rect class="anim-bar ' + (isElastic ? 'elastic' : '') + '" style="--dur:' + dur + ';--delay:' + delay + '" x="' + bx + '" y="' + by + '" width="' + (barW - 3) + '" height="' + bh + '" rx="5" fill="' + s.color + '" />';
          if (cfg.enhancements && cfg.enhancements.showDataLabels) {
            svg += '<text class="anim-fade" style="--dur:' + dur + ';--delay:' + delay + '" x="' + (bx + barW / 2 - 1) + '" y="' + (by - 6) + '" text-anchor="middle" font-size="11" font-weight="700" fill="#334155">' + val.toFixed(1) + '</text>';
          }
        });
        svg += '<text x="' + cx + '" y="' + (H - 16) + '" text-anchor="middle" font-size="11.5" font-weight="600" fill="#475569">' + String(row[cfg.xKey] || row.name || '').slice(0, 14) + '</text>';
      });
      svg += '</svg>';

      const legendHtml = (cfg.legend && cfg.legend.show) ? '<div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:10px;padding-top:10px;border-top:1px solid #e2e8f0;">' + series.map(s => '<div style="display:flex;align-items:center;gap:6px;font-size:13px;"><span style="width:12px;height:12px;border-radius:3px;background:' + s.color + ';display:inline-block;"></span><strong>' + s.label + '</strong><span style="color:#64748b">' + (s.description ? ' — ' + s.description : '') + '</span></div>').join('') + '</div>' : '';

      return '<div class="chart-card"><div style="font-size:16px;font-weight:800;color:#0f172a;">' + cfg.title + '</div><div style="font-size:13px;color:#64748b;margin-bottom:8px;">' + (cfg.subtitle || '') + '</div>' + svg + legendHtml + '</div>';
    }

    function renderSlide() {
      const page = DOC.pages[currentIdx];
      document.getElementById('pageCounter').textContent = 'หน้า ' + (currentIdx + 1) + ' / ' + DOC.pages.length;
      const root = document.getElementById('slideGrid');
      const footer = document.getElementById('slideFooter');
      footer.innerHTML = '<span>ศูนย์คุณธรรม (องค์การมหาชน) • ' + DOC.title + '</span><span>หน้า ' + (currentIdx + 1) + ' / ' + DOC.pages.length + '</span>';
      root.innerHTML = '';
      (page.blocks || []).forEach((b, idx) => {
        const div = document.createElement('div');
        div.className = 'blk anim-fade' + (b.type === 'header' && THEME.headerIsDark ? ' dark-hdr' : '');
        div.style.gridColumn = 'span ' + Math.max(3, Math.min(12, b.colSpan || 12));
        div.style.setProperty('--dur', '600ms');
        div.style.setProperty('--delay', (idx * 90) + 'ms');

        if (b.type === 'header') {
          div.style.padding = THEME.headerPadding;
          div.style.borderRadius = THEME.headerRadius;
          div.style.background = THEME.headerBg;
          div.style.border = THEME.headerBorder;
          div.style.fontFamily = THEME.headingFont;
          div.innerHTML = (b.badgeText ? '<div style="margin-bottom:6px;font-size:11.5px;font-weight:800;opacity:0.9;">' + b.badgeText + '</div>' : '') + (b.htmlContent || '');
        } else if (b.type === 'text' || b.type === 'callout') {
          div.style.padding = '15px 18px';
          div.style.borderRadius = THEME.cardRadius;
          div.style.background = b.type === 'callout' ? THEME.calloutBg : THEME.textBg;
          div.style.border = b.type === 'callout' ? THEME.calloutBorder : THEME.textBorder;
          if (b.type === 'callout') div.style.borderLeft = '5px solid ' + (b.accentColor || THEME.primaryColor);
          div.innerHTML = b.htmlContent || '';
        } else if (b.type === 'kpi-row' && b.kpis) {
          div.innerHTML = '<div class="kpi-grid">' + b.kpis.map(k => '<div class="kpi-card" style="border-top:4px solid ' + k.accentColor + '"><div style="font-size:12.5px;font-weight:700;color:#475569">' + k.label + '</div><div style="font-size:26px;font-weight:800;font-family:' + THEME.numberFont + ';color:' + k.accentColor + ';margin:4px 0">' + k.value + '</div><div style="font-size:12px;color:#64748b">' + (k.sublabel || '') + '</div></div>').join('') + '</div>';
        } else if (b.type === 'chart' && b.chartConfig) {
          div.innerHTML = buildAnimatedSvgChart(b.chartConfig);
        } else if (b.type === 'table' && b.tableData) {
          div.innerHTML = '<div style="border:' + THEME.cardBorder + ';border-radius:' + THEME.cardRadius + ';overflow:hidden;"><div style="padding:10px 14px;background:' + THEME.calloutAccentBg + ';font-weight:800;color:' + THEME.primaryColor + ';">' + b.tableData.title + '</div><table><thead><tr>' + b.tableData.columns.map(c => '<th>' + c + '</th>').join('') + '</tr></thead><tbody>' + b.tableData.rows.map(r => '<tr>' + r.map(v => '<td>' + v + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
        }
        root.appendChild(div);
      });
    }

    function prevSlide() { if (currentIdx > 0) { currentIdx--; renderSlide(); } }
    function nextSlide() { if (currentIdx < DOC.pages.length - 1) { currentIdx++; renderSlide(); } }
    window.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); nextSlide(); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); prevSlide(); }
    });
    renderSlide();
  </script>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  triggerDownloadBlob(blob, `${sanitizeFilename(doc.title)}_Interactive_Slide.html`);
}

/**
 * 5. Export JSON (.json) — โครงสร้างรายงานฉบับสมบูรณ์ (หน้า, บล็อกข้อความ, KPI, กราฟ, ตาราง และธีม)
 * สามารถ Import กลับเข้ามาแก้ไขต่อใน Report Studio ได้ 100%
 */
export function exportReportToJson(doc: ReportDocument): void {
  const payload = {
    schemaVersion: 'mdc-report-v1',
    exportedAt: new Date().toISOString(),
    source: 'Moral Data Center (MDC Report Studio)',
    title: doc.title,
    pageCount: doc.pages.length,
    report: doc
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8;' });
  triggerDownloadBlob(blob, `${sanitizeFilename(doc.title)}_Report.json`);
}

/**
 * 6. Parse & Validate Imported Report JSON (.json)
 * Returns a fresh draft ReportDocument with a new ID so existing saved DB reports are never overwritten.
 */
export function parseImportedReportJson(jsonText: string): ReportDocument {
  let parsed: any;
  try {
    parsed = JSON.parse(jsonText.replace(/^\uFEFF/, '').trim());
  } catch (err: any) {
    throw new Error(`ไฟล์ JSON รูปแบบไม่ถูกต้อง: ${err?.message || 'กรุณาตรวจสอบไฟล์ .json'}`);
  }

  const candidate = parsed?.report && typeof parsed.report === 'object' ? parsed.report : parsed;
  if (!candidate || typeof candidate !== 'object' || !Array.isArray(candidate.pages) || candidate.pages.length === 0) {
    throw new Error('ไฟล์ JSON นี้ไม่ใช่โครงสร้างรายงาน Report Studio (ไม่พบข้อมูลหน้า pages / blocks)');
  }

  const validPages = candidate.pages.map((p: any, idx: number) => ({
    id: typeof p?.id === 'string' && p.id.trim() ? p.id : `page_${Date.now()}_${idx + 1}`,
    title: typeof p?.title === 'string' && p.title.trim() ? p.title : `หน้า ${idx + 1}`,
    blocks: Array.isArray(p?.blocks) ? p.blocks : []
  }));

  const nowIso = new Date().toISOString();
  const baseTitle = typeof candidate.title === 'string' && candidate.title.trim() ? candidate.title.trim() : 'รายงานนำเข้าจาก JSON';
  const rawMeta = candidate.sourceMeta && typeof candidate.sourceMeta === 'object' ? candidate.sourceMeta : {};
  const validTier = rawMeta.userTier === 'A1' || rawMeta.userTier === 'A2' || rawMeta.userTier === 'A3' ? rawMeta.userTier : 'A1';

  return {
    id: `report_import_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: baseTitle.includes('(นำเข้า') ? baseTitle : `${baseTitle} (นำเข้า JSON)`,
    subtitle: typeof candidate.subtitle === 'string' ? candidate.subtitle : '',
    sourceMeta: {
      pageId: typeof rawMeta.pageId === 'string' && rawMeta.pageId ? rawMeta.pageId : 'imported-json',
      domainTitle: typeof rawMeta.domainTitle === 'string' && rawMeta.domainTitle ? rawMeta.domainTitle : 'นำเข้าจากไฟล์ JSON',
      topicTitle: typeof rawMeta.topicTitle === 'string' && rawMeta.topicTitle ? rawMeta.topicTitle : baseTitle,
      userTier: validTier,
      externalAgency: typeof rawMeta.externalAgency === 'string' ? rawMeta.externalAgency : undefined,
      generatedAt: typeof rawMeta.generatedAt === 'string' && rawMeta.generatedAt ? rawMeta.generatedAt : nowIso
    },
    aspectRatio: candidate.aspectRatio || 'A4-portrait',
    templateId: candidate.templateId || 'policy-brief',
    themeColor: typeof candidate.themeColor === 'string' && candidate.themeColor ? candidate.themeColor : '#1e3a8a',
    pages: validPages,
    createdAt: nowIso,
    updatedAt: nowIso
  };
}
