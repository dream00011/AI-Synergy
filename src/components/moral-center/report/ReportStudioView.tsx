import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  FileText,
  FileSpreadsheet,
  Presentation,
  Download,
  FolderOpen,
  Save,
  Undo2,
  Redo2,
  Play,
  Sparkles,
  Plus,
  Trash2,
  Copy,
  GripVertical,
  Sliders,
  LayoutTemplate,
  ChevronUp,
  ChevronDown,
  BarChart3,
  Type,
  Table as TableIcon,
  RefreshCw,
  Code2,
  Check,
  X
} from 'lucide-react';
import {
  REPORT_ASPECT_RATIOS,
  getAspectRatioSpec,
  type ReportAspectRatio,
  type ReportBlock,
  type ReportDocument,
  type ReportTemplateId,
  type ReportTextStyle,
  type SavedReportSummary
} from './reportTypes';
import { SYNERGY_REPORT_TEMPLATES, applyReportTemplate } from './reportTemplates';
import {
  consumePendingStudioReport,
  deleteSavedReportFromApi,
  fetchSavedReportsFromApi,
  onOpenReportStudio,
  saveReportToApi
} from './reportStorageService';
import { buildDefaultStarterReport } from './reportSnapshotBuilder';
import { applyAiPromptToReport } from './reportAiCopilotService';
import {
  exportReportToAnimatedHtml,
  exportReportToPdf,
  exportReportToPptx,
  exportReportToWord
} from './reportExportService';
import { AnimatedReportChart } from './AnimatedReportChart';
import { FloatingRichTextDialog } from './FloatingRichTextDialog';
import { ChartPropertyDialog } from './ChartPropertyDialog';
import { ReportPresentModeOverlay } from './ReportPresentModeOverlay';

function cloneDoc(d: ReportDocument): ReportDocument {
  return JSON.parse(JSON.stringify(d)) as ReportDocument;
}

export const ReportStudioView: React.FC = () => {
  const [doc, setDoc] = useState<ReportDocument>(() => consumePendingStudioReport() || buildDefaultStarterReport());
  const [undoStack, setUndoStack] = useState<ReportDocument[]>([]);
  const [redoStack, setRedoStack] = useState<ReportDocument[]>([]);
  const [savedReports, setSavedReports] = useState<SavedReportSummary[]>([]);
  const [showLibraryDrawer, setShowLibraryDrawer] = useState<boolean>(false);
  const [showTemplateModal, setShowTemplateModal] = useState<boolean>(false);
  const [showPresentMode, setShowPresentMode] = useState<boolean>(false);

  // Selection states: Rich Text block vs Chart block
  const [selectedTextBlockRef, setSelectedTextBlockRef] = useState<{ pageId: string; blockId: string } | null>(null);
  const [hasTextSelection, setHasTextSelection] = useState<boolean>(false);
  const [selectedChartBlockRef, setSelectedChartBlockRef] = useState<{ pageId: string; blockId: string } | null>(null);

  // Drag-and-drop state
  const [dragInfo, setDragInfo] = useState<{ sourcePageId: string; blockId: string } | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<{ pageId: string; blockId: string; zone: 'before' | 'side' | 'after' } | null>(null);

  // Report-level AI Copilot state
  const [reportAiPrompt, setReportAiPrompt] = useState<string>('');
  const [isRunningReportAi, setIsRunningReportAi] = useState<boolean>(false);

  // Export & Save feedback
  const [exportingType, setExportingType] = useState<string | null>(null);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string>('');

  const pageRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const chartRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const editableRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onOutsideClick = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setIsExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((prev) => (prev === msg ? '' : prev)), 3600);
  }, []);

  const commitDocChange = useCallback((nextDoc: ReportDocument, saveUndo = true) => {
    setDoc((prev) => {
      if (saveUndo) {
        setUndoStack((u) => [...u.slice(-24), cloneDoc(prev)]);
        setRedoStack([]);
      }
      return { ...nextDoc, updatedAt: new Date().toISOString() };
    });
  }, []);

  // Load saved reports from PostgreSQL DB-MDC on mount + listen for "Report" clicks from Analytics
  useEffect(() => {
    let mounted = true;
    fetchSavedReportsFromApi().then((list) => {
      if (!mounted) return;
      setSavedReports(list);
      // If user opened "รายงาน" directly without pending handoff and has saved reports, keep current if newly handed off or load latest
      const pending = consumePendingStudioReport();
      if (pending) {
        setDoc(pending);
      }
    });

    const unsubOpen = onOpenReportStudio((incomingDoc) => {
      setDoc(incomingDoc);
      setUndoStack([]);
      setRedoStack([]);
      setSelectedChartBlockRef(null);
      setSelectedTextBlockRef(null);
      showToast(`นำเข้าข้อมูล "${incomingDoc.title}" เข้าสู่หน้ารายงานเรียบร้อยแล้ว`);
      fetchSavedReportsFromApi().then((list) => {
        if (mounted) setSavedReports(list);
      });
    });

    return () => {
      mounted = false;
      unsubOpen();
    };
  }, [showToast]);

  // Track active text highlight selection inside contentEditable
  useEffect(() => {
    const onSelectionChange = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.toString().trim()) {
        setHasTextSelection(false);
        return;
      }
      if (selectedTextBlockRef) {
        const el = editableRefs.current[selectedTextBlockRef.blockId];
        if (el && el.contains(sel.anchorNode)) {
          setHasTextSelection(true);
          return;
        }
      }
      setHasTextSelection(false);
    };
    document.addEventListener('selectionchange', onSelectionChange);
    return () => document.removeEventListener('selectionchange', onSelectionChange);
  }, [selectedTextBlockRef]);

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prevDoc = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, cloneDoc(doc)]);
    setUndoStack((u) => u.slice(0, -1));
    setDoc(prevDoc);
    showToast('ย้อนกลับการแก้ไขล่าสุดแล้ว (Undo)');
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const nextDoc = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, cloneDoc(doc)]);
    setRedoStack((r) => r.slice(0, -1));
    setDoc(nextDoc);
    showToast('ทำซ้ำการแก้ไขแล้ว (Redo)');
  };

  const handleSaveReport = async (asNewCopy = false) => {
    setIsSaving(true);
    try {
      const targetDoc: ReportDocument = asNewCopy
        ? {
            ...cloneDoc(doc),
            id: `report-${Date.now()}`,
            title: `${doc.title} (สำเนา)`,
            createdAt: new Date().toISOString()
          }
        : doc;
      const saved = await saveReportToApi(targetDoc);
      setDoc(saved);
      const list = await fetchSavedReportsFromApi();
      setSavedReports(list);
      showToast(asNewCopy ? 'บันทึกสำเนารายงานใหม่ลง PostgreSQL เรียบร้อยแล้ว' : 'บันทึกรายงานลงฐานข้อมูล PostgreSQL เรียบร้อยแล้ว');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteSavedReport = async (id: string, title: string) => {
    if (!window.confirm(`ต้องการลบรายงาน "${title}" ออกจากคลังรายงานใช่หรือไม่?`)) return;
    await deleteSavedReportFromApi(id);
    const list = await fetchSavedReportsFromApi();
    setSavedReports(list);
    showToast(`ลบรายงาน "${title}" แล้ว`);
  };

  const updateBlock = useCallback(
    (pageId: string, blockId: string, updater: (b: ReportBlock) => ReportBlock, saveUndo = true) => {
      const next: ReportDocument = {
        ...doc,
        pages: doc.pages.map((p) =>
          p.id !== pageId
            ? p
            : {
                ...p,
                blocks: p.blocks.map((b) => (b.id === blockId ? updater(b) : b))
              }
        )
      };
      commitDocChange(next, saveUndo);
    },
    [doc, commitDocChange]
  );

  const deleteBlock = (pageId: string, blockId: string) => {
    const next: ReportDocument = {
      ...doc,
      pages: doc.pages.map((p) =>
        p.id !== pageId ? p : { ...p, blocks: p.blocks.filter((b) => b.id !== blockId) }
      )
    };
    if (selectedChartBlockRef?.blockId === blockId) setSelectedChartBlockRef(null);
    if (selectedTextBlockRef?.blockId === blockId) setSelectedTextBlockRef(null);
    commitDocChange(next);
  };

  const duplicateBlock = (pageId: string, block: ReportBlock) => {
    const copy: ReportBlock = {
      ...JSON.parse(JSON.stringify(block)),
      id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    };
    const next: ReportDocument = {
      ...doc,
      pages: doc.pages.map((p) => {
        if (p.id !== pageId) return p;
        const idx = p.blocks.findIndex((b) => b.id === block.id);
        const arr = [...p.blocks];
        arr.splice(idx + 1, 0, copy);
        return { ...p, blocks: arr };
      })
    };
    commitDocChange(next);
  };

  // Drag & Drop Block Reorder + Side-by-Side Auto-Split (Auto-Reflow) + Cross-Page Drop
  const handleDropOnBlock = (targetPageId: string, targetBlockId: string, zone: 'before' | 'side' | 'after') => {
    if (!dragInfo) return;
    if (dragInfo.sourcePageId === targetPageId && dragInfo.blockId === targetBlockId) {
      setDragInfo(null);
      setDragOverTarget(null);
      return;
    }

    const nextDoc = cloneDoc(doc);
    let movingBlock: ReportBlock | null = null;
    for (const p of nextDoc.pages) {
      if (p.id === dragInfo.sourcePageId) {
        const idx = p.blocks.findIndex((b) => b.id === dragInfo.blockId);
        if (idx >= 0) {
          movingBlock = p.blocks.splice(idx, 1)[0];
        }
      }
    }
    if (!movingBlock) {
      setDragInfo(null);
      setDragOverTarget(null);
      return;
    }

    const targetPage = nextDoc.pages.find((p) => p.id === targetPageId);
    if (targetPage) {
      const targetIdx = targetPage.blocks.findIndex((b) => b.id === targetBlockId);
      if (targetIdx >= 0) {
        if (zone === 'side') {
          // Auto-resize both blocks to fit side-by-side cleanly (6 + 6 columns)
          targetPage.blocks[targetIdx].colSpan = 6;
          movingBlock.colSpan = 6;
          if (movingBlock.chartConfig) {
            movingBlock.chartConfig.animation.replayNonce = (movingBlock.chartConfig.animation.replayNonce || 0) + 1;
          }
          targetPage.blocks.splice(targetIdx + 1, 0, movingBlock);
        } else {
          // Auto-expand to full width when dropped onto its own row
          if (movingBlock.colSpan < 12) {
            movingBlock.colSpan = 12;
          }
          const insertAt = zone === 'before' ? targetIdx : targetIdx + 1;
          targetPage.blocks.splice(insertAt, 0, movingBlock);
        }
      }
    }

    setDragInfo(null);
    setDragOverTarget(null);
    commitDocChange(nextDoc);
    showToast(zone === 'side' ? 'แทรกข้างกันและปรับขนาดคอลัมน์ 6+6 อัตโนมัติแล้ว' : 'ย้ายตำแหน่ง Zone เรียบร้อยแล้ว');
  };

  // Manual Drag Resize (Right edge -> colSpan, Bottom edge -> heightPx)
  const startManualResize = (
    e: React.MouseEvent,
    pageId: string,
    block: ReportBlock,
    mode: 'width' | 'height' | 'both'
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const startCol = block.colSpan || 12;
    const startH = block.heightPx || (block.type === 'chart' ? 360 : 180);
    const pageEl = pageRefs.current[pageId];
    const pageWidth = pageEl ? pageEl.getBoundingClientRect().width - 64 : 800;
    const colUnitPx = Math.max(45, pageWidth / 12);

    const onMove = (ev: MouseEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      const nextCol =
        mode === 'width' || mode === 'both'
          ? Math.max(3, Math.min(12, Math.round(startCol + dx / colUnitPx)))
          : startCol;
      const nextH =
        mode === 'height' || mode === 'both'
          ? Math.max(block.type === 'chart' ? 240 : 90, Math.min(720, Math.round(startH + dy)))
          : block.heightPx;

      setDoc((prev) => ({
        ...prev,
        pages: prev.pages.map((p) =>
          p.id !== pageId
            ? p
            : {
                ...p,
                blocks: p.blocks.map((b) => (b.id === block.id ? { ...b, colSpan: nextCol, heightPx: nextH } : b))
              }
        )
      }));
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  // Apply inline Rich Text style to Highlighted Selection inside contentEditable
  const handleApplyInlineTextStyle = (cmd: {
    fontFamily?: any;
    fontSize?: number;
    bold?: boolean;
    italic?: boolean;
    underline?: boolean;
    color?: string;
    highlightColor?: string;
  }) => {
    if (!selectedTextBlockRef) return;
    const editableEl = editableRefs.current[selectedTextBlockRef.blockId];
    if (!editableEl) return;

    editableEl.focus();
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed && sel.rangeCount > 0 && editableEl.contains(sel.anchorNode)) {
      if (cmd.bold) {
        document.execCommand('bold');
      } else if (cmd.italic) {
        document.execCommand('italic');
      } else if (cmd.underline) {
        document.execCommand('underline');
      } else if (cmd.color) {
        document.execCommand('foreColor', false, cmd.color);
      } else if (cmd.highlightColor) {
        document.execCommand('hiliteColor', false, cmd.highlightColor);
      } else if (cmd.fontSize || cmd.fontFamily) {
        const range = sel.getRangeAt(0);
        const span = document.createElement('span');
        if (cmd.fontSize) span.style.fontSize = `${cmd.fontSize}px`;
        if (cmd.fontFamily) span.style.fontFamily = cmd.fontFamily;
        try {
          range.surroundContents(span);
        } catch {
          const frag = range.extractContents();
          span.appendChild(frag);
          range.insertNode(span);
        }
      }
      const nextHtml = editableEl.innerHTML;
      updateBlock(selectedTextBlockRef.pageId, selectedTextBlockRef.blockId, (b) => ({
        ...b,
        htmlContent: nextHtml
      }));
    }
  };

  const handleUpdateSelectedTextBlockStyle = (patch: Partial<ReportTextStyle>) => {
    if (!selectedTextBlockRef) return;
    updateBlock(selectedTextBlockRef.pageId, selectedTextBlockRef.blockId, (b) => ({
      ...b,
      textStyle: {
        fontFamily: "'Kanit', sans-serif",
        fontSize: 15,
        color: '#0f172a',
        ...(b.textStyle || {}),
        ...patch
      }
    }));
  };

  // Add new Page or Block
  const handleAddPage = () => {
    const next = cloneDoc(doc);
    next.pages.push({
      id: `page-${Date.now()}`,
      title: `หน้า ${next.pages.length + 1}: หัวข้อเพิ่มเติม`,
      blocks: [
        {
          id: `txt-${Date.now()}`,
          type: 'text',
          colSpan: 12,
          title: 'กล่องข้อความใหม่',
          htmlContent: '<div style="font-size:17px;font-weight:800;margin-bottom:6px;">หัวข้อสรุปเพิ่มเติม</div><p style="margin:0;line-height:1.7;">คลิกหรือลากคลุมข้อความเพื่อปรับฟอนต์ ขนาด สี ตัวหนา เอียง ขีดเส้นใต้ได้ทันที</p>',
          textStyle: { fontFamily: "'Kanit', sans-serif", fontSize: 15, color: '#0f172a', textAlign: 'left' }
        }
      ]
    });
    commitDocChange(next);
    showToast(`เพิ่มหน้า ${next.pages.length} เรียบร้อยแล้ว`);
  };

  const handleAddBlockToPage = (pageId: string, type: 'text' | 'chart' | 'table') => {
    const next = cloneDoc(doc);
    const page = next.pages.find((p) => p.id === pageId);
    if (!page) return;
    const id = `blk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;

    if (type === 'text') {
      page.blocks.push({
        id,
        type: 'text',
        colSpan: 12,
        title: 'ข้อความใหม่',
        htmlContent: '<div style="font-size:16px;font-weight:800;margin-bottom:4px;">ประเด็นวิเคราะห์เพิ่มเติม</div><p style="margin:0;line-height:1.65;">พิมพ์เนื้อหาหรือลากคลุมข้อความเพื่อตกแต่งฟอนต์และสีตามต้องการ</p>',
        textStyle: { fontFamily: "'Kanit', sans-serif", fontSize: 15, color: '#1e293b', textAlign: 'left' }
      });
    } else if (type === 'chart') {
      page.blocks.push({
        id,
        type: 'chart',
        colSpan: 12,
        heightPx: 360,
        title: 'กราฟเปรียบเทียบข้อมูลใหม่',
        chartConfig: {
          chartType: 'bar',
          title: 'กราฟเปรียบเทียบตัวชี้วัดรายภูมิภาค',
          subtitle: 'คลิกที่กราฟเพื่อเปลี่ยนชนิดกราฟ สี Legend แอนิเมชัน หรือสั่ง AI ปรับแต่ง',
          xKey: 'name',
          xAxisLabel: 'ภูมิภาค',
          yAxisLabel: 'คะแนนเฉลี่ย',
          series: [
            { key: 'score', label: 'คะแนนคุณธรรม', description: 'ค่าเฉลี่ยศูนย์คุณธรรม', color: '#0284c7', unit: 'คะแนน', yAxisId: 'left', renderAs: 'bar' },
            { key: 'partner', label: 'ดัชนีภาคีภายนอก', description: 'ตัวชี้วัดเทียบเคียงภายนอก', color: '#059669', unit: '%', yAxisId: 'right', renderAs: 'line' }
          ],
          data: [
            { name: 'ภาคเหนือ', score: 79.8, partner: 81.4 },
            { name: 'ภาคอีสาน', score: 78.9, partner: 79.2 },
            { name: 'ภาคกลาง', score: 77.2, partner: 76.5 },
            { name: 'ภาคใต้', score: 78.4, partner: 78.6 }
          ],
          legend: { show: true, position: 'bottom', title: 'คำอธิบายสีชุดข้อมูล', showDescriptions: true },
          enhancements: {
            showDataLabels: true,
            showGrid: true,
            showReferenceLine: false,
            referenceValue: null,
            referenceLabel: 'ค่าเฉลี่ย',
            showTrendline: false,
            sortOrder: 'default',
            decimals: 1,
            unit: '',
            showDataTable: false
          },
          animation: { preset: 'staggered-wave', durationMs: 950, staggerMs: 120, replayNonce: 1 }
        }
      });
    } else {
      page.blocks.push({
        id,
        type: 'table',
        colSpan: 12,
        title: 'ตารางสรุปข้อมูลเพิ่มเติม',
        tableData: {
          title: 'ตารางสรุปประเด็นสำคัญ',
          columns: ['รายการ', 'ศูนย์คุณธรรม', 'ข้อมูลภายนอก', 'หมายเหตุ'],
          rows: [
            ['พื้นที่ต้นแบบ (Champion)', '81.5', '84.2%', 'ควรขยายผล'],
            ['พื้นที่เฝ้าระวังเชิงรุก', '73.4', '68.9%', 'เร่งสนับสนุนกลไก บ-ว-ร-ช']
          ],
          highlightFirstColumn: true
        }
      });
    }
    commitDocChange(next);
  };

  const handleRunReportAi = async () => {
    if (!reportAiPrompt.trim()) return;
    setIsRunningReportAi(true);
    try {
      const res = await applyAiPromptToReport(reportAiPrompt.trim(), doc);
      commitDocChange(res.document);
      showToast(`✨ AI ปรับแต่งรายงานแล้ว: ${res.summary}`);
      setReportAiPrompt('');
    } catch (err: any) {
      showToast(`⚠️ ${String(err?.message || err)}`);
    } finally {
      setIsRunningReportAi(false);
    }
  };

  const handleExport = async (kind: 'word' | 'pdf' | 'pptx' | 'html') => {
    setExportingType(kind);
    // Temporarily clear selections so exported capture has zero chrome borders
    setSelectedTextBlockRef(null);
    setSelectedChartBlockRef(null);
    await new Promise((r) => setTimeout(r, 80));

    try {
      if (kind === 'pdf') {
        const els = doc.pages.map((p) => pageRefs.current[p.id] || null);
        await exportReportToPdf(doc, els);
        showToast('ส่งออกไฟล์ PDF (.pdf) สำเร็จแล้ว');
      } else if (kind === 'word') {
        await exportReportToWord(doc, chartRefs.current);
        showToast('ส่งออกไฟล์ Word (.docx) สำเร็จแล้ว');
      } else if (kind === 'pptx') {
        await exportReportToPptx(doc, chartRefs.current);
        showToast('ส่งออกไฟล์ PowerPoint (.pptx) พร้อมกราฟแก้ไขได้สำเร็จแล้ว');
      } else {
        exportReportToAnimatedHtml(doc);
        showToast('ส่งออกไฟล์สไลด์นำเสนอกราฟเคลื่อนไหว (.html) สำเร็จแล้ว');
      }
    } catch (err: any) {
      console.error('Export failed:', err);
      showToast(`❌ ส่งออกไม่สำเร็จ: ${String(err?.message || err)}`);
    } finally {
      setExportingType(null);
    }
  };

  const spec = getAspectRatioSpec(doc.aspectRatio);
  const activeTextBlock = selectedTextBlockRef
    ? doc.pages.find((p) => p.id === selectedTextBlockRef.pageId)?.blocks.find((b) => b.id === selectedTextBlockRef.blockId) || null
    : null;
  const activeChartBlock = selectedChartBlockRef
    ? doc.pages.find((p) => p.id === selectedChartBlockRef.pageId)?.blocks.find((b) => b.id === selectedChartBlockRef.blockId) || null
    : null;

  return (
    <div style={{ minHeight: '100vh', background: '#f1f5f9', fontFamily: "'Kanit', sans-serif", display: 'flex', flexDirection: 'column' }}>
      {/* TOP STUDIO TOOLBAR */}
      <div
        data-report-ui-chrome="true"
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 80,
          background: '#ffffff',
          borderBottom: '1.5px solid #cbd5e1',
          padding: '12px 20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          boxShadow: '0 4px 16px rgba(15, 23, 42, 0.06)'
        }}
      >
        {/* Row 1: Title, Library, Aspect Ratio, Templates, Undo/Redo, Save, Present, Exports */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', flex: 1, minWidth: '280px' }}>
            <button
              type="button"
              onClick={() => setShowLibraryDrawer((v) => !v)}
              style={{
                padding: '8px 13px',
                borderRadius: '10px',
                border: '1.5px solid #cbd5e1',
                background: showLibraryDrawer ? '#eff6ff' : '#f8fafc',
                color: '#0f172a',
                fontSize: '13.5px',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontFamily: 'inherit'
              }}
            >
              <FolderOpen size={16} color="#0284c7" />
              <span>คลังรายงาน ({savedReports.length})</span>
            </button>

            <input
              type="text"
              aria-label="ชื่อรายงาน"
              value={doc.title}
              onChange={(e) => setDoc((prev) => ({ ...prev, title: e.target.value }))}
              style={{
                flex: 1,
                minWidth: '210px',
                maxWidth: '420px',
                padding: '8px 12px',
                borderRadius: '10px',
                border: '1.5px solid #e2e8f0',
                fontSize: '15px',
                fontWeight: 800,
                color: '#0f172a',
                fontFamily: 'inherit'
              }}
            />

            {/* Aspect Ratio Selector (8 Standard Sizes) */}
            <select
              aria-label="เลือกสัดส่วนหน้ารายงาน"
              value={doc.aspectRatio}
              onChange={(e) =>
                commitDocChange({ ...doc, aspectRatio: e.target.value as ReportAspectRatio })
              }
              style={{
                padding: '8px 11px',
                borderRadius: '10px',
                border: '1.5px solid #0284c7',
                background: '#f0f9ff',
                color: '#0369a1',
                fontSize: '13.5px',
                fontWeight: 800,
                cursor: 'pointer',
                fontFamily: 'inherit'
              }}
            >
              {REPORT_ASPECT_RATIOS.map((r) => (
                <option key={r.id} value={r.id}>
                  📐 {r.label}
                </option>
              ))}
            </select>

            {/* 6 Standard Synergy Templates Button */}
            <button
              type="button"
              onClick={() => setShowTemplateModal(true)}
              style={{
                padding: '8px 13px',
                borderRadius: '10px',
                border: '1.5px solid #8b5cf6',
                background: '#f5f3ff',
                color: '#6d28d9',
                fontSize: '13.5px',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontFamily: 'inherit'
              }}
            >
              <LayoutTemplate size={16} />
              <span>Template ({SYNERGY_REPORT_TEMPLATES.length} แบบ)</span>
            </button>

            {/* Undo / Redo / Save */}
            <div style={{ display: 'inline-flex', gap: '5px' }}>
              <button
                type="button"
                disabled={undoStack.length === 0}
                onClick={handleUndo}
                title="ย้อนกลับ (Undo)"
                style={{
                  padding: '8px 10px',
                  borderRadius: '9px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: undoStack.length ? '#0f172a' : '#cbd5e1',
                  cursor: undoStack.length ? 'pointer' : 'not-allowed'
                }}
              >
                <Undo2 size={16} />
              </button>
              <button
                type="button"
                disabled={redoStack.length === 0}
                onClick={handleRedo}
                title="ทำซ้ำ (Redo)"
                style={{
                  padding: '8px 10px',
                  borderRadius: '9px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: redoStack.length ? '#0f172a' : '#cbd5e1',
                  cursor: redoStack.length ? 'pointer' : 'not-allowed'
                }}
              >
                <Redo2 size={16} />
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => handleSaveReport(false)}
                title="บันทึกรายงานลงฐานข้อมูล PostgreSQL"
                style={{
                  padding: '8px 13px',
                  borderRadius: '9px',
                  border: '1px solid #10b981',
                  background: '#ecfdf5',
                  color: '#047857',
                  fontSize: '13.5px',
                  fontWeight: 800,
                  cursor: isSaving ? 'wait' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  fontFamily: 'inherit'
                }}
              >
                <Save size={15} />
                <span>{isSaving ? 'กำลังบันทึก...' : 'บันทึก'}</span>
              </button>
            </div>
          </div>

          {/* Present & Export Dropdown Cluster */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setShowPresentMode(true)}
              style={{
                padding: '8px 14px',
                borderRadius: '10px',
                border: 'none',
                background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)',
                color: '#ffffff',
                fontSize: '13.5px',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontFamily: 'inherit'
              }}
              title="นำเสนอเต็มจอพร้อมแอนิเมชันกราฟเคลื่อนไหว"
            >
              <Play size={15} />
              <span>นำเสนอ</span>
            </button>

            <div ref={exportMenuRef} style={{ position: 'relative' }}>
              <button
                type="button"
                disabled={exportingType !== null}
                onClick={() => setIsExportMenuOpen((v) => !v)}
                style={{
                  padding: '8px 15px',
                  borderRadius: '10px',
                  border: 'none',
                  background: exportingType
                    ? '#64748b'
                    : 'linear-gradient(135deg, #2563eb 0%, #0284c7 100%)',
                  color: '#ffffff',
                  fontSize: '13.5px',
                  fontWeight: 800,
                  cursor: exportingType ? 'wait' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  fontFamily: 'inherit',
                  boxShadow: '0 3px 10px rgba(37, 99, 235, 0.25)'
                }}
              >
                {exportingType ? <RefreshCw size={15} className="spin" /> : <Download size={15} />}
                <span>
                  {exportingType === 'word'
                    ? 'กำลังสร้าง Word...'
                    : exportingType === 'pdf'
                      ? 'กำลังสร้าง PDF...'
                      : exportingType === 'pptx'
                        ? 'กำลังสร้าง PowerPoint...'
                        : exportingType === 'html'
                          ? 'กำลังสร้างสไลด์...'
                          : 'Export รายงาน'}
                </span>
                <ChevronDown
                  size={15}
                  style={{
                    transition: 'transform 0.16s ease',
                    transform: isExportMenuOpen ? 'rotate(180deg)' : 'none'
                  }}
                />
              </button>

              {isExportMenuOpen && (
                <div
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 6px)',
                    right: 0,
                    width: '260px',
                    background: '#ffffff',
                    borderRadius: '13px',
                    border: '1.5px solid #cbd5e1',
                    boxShadow: '0 14px 34px rgba(15, 23, 42, 0.18)',
                    padding: '6px',
                    zIndex: 140,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px'
                  }}
                >
                  {[
                    {
                      kind: 'word' as const,
                      label: 'Export Word (.docx)',
                      sub: 'เอกสารแก้ไขข้อความและตารางได้',
                      icon: FileText,
                      color: '#2563eb',
                      bg: '#eff6ff'
                    },
                    {
                      kind: 'pdf' as const,
                      label: 'Export PDF (.pdf)',
                      sub: 'ไฟล์รายงานคมชัดตรงสัดส่วนหน้า',
                      icon: FileSpreadsheet,
                      color: '#dc2626',
                      bg: '#fef2f2'
                    },
                    {
                      kind: 'pptx' as const,
                      label: 'Export PowerPoint (.pptx)',
                      sub: 'สไลด์และกราฟ Native แก้ไขต่อได้',
                      icon: Presentation,
                      color: '#ea580c',
                      bg: '#fff7ed'
                    },
                    {
                      kind: 'html' as const,
                      label: 'Export สไลด์เคลื่อนไหว (.html)',
                      sub: 'เปิดนำเสนอกราฟ Animation ได้ทุกเครื่อง',
                      icon: Code2,
                      color: '#059669',
                      bg: '#ecfdf5'
                    }
                  ].map((opt) => {
                    const Icon = opt.icon;
                    return (
                      <button
                        key={opt.kind}
                        type="button"
                        onClick={() => {
                          setIsExportMenuOpen(false);
                          handleExport(opt.kind);
                        }}
                        style={{
                          width: '100%',
                          padding: '9px 11px',
                          borderRadius: '9px',
                          border: 'none',
                          background: 'transparent',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '10px',
                          textAlign: 'left',
                          fontFamily: 'inherit',
                          transition: 'background 0.12s ease'
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.background = opt.bg;
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = 'transparent';
                        }}
                      >
                        <div
                          style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '8px',
                            background: opt.bg,
                            color: opt.color,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                          }}
                        >
                          <Icon size={16} />
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a' }}>{opt.label}</div>
                          <div style={{ fontSize: '11.5px', color: '#64748b' }}>{opt.sub}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Row 2: Report-Level AI Copilot Prompt Bar (Full Width) */}
        <div style={{ display: 'flex', alignItems: 'center', width: '100%' }}>
          <div
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              background: '#f8fafc',
              border: '1.5px solid #93c5fd',
              borderRadius: '11px',
              padding: '6px 8px 6px 14px',
              boxSizing: 'border-box'
            }}
          >
            <Sparkles size={18} color="#2563eb" style={{ flexShrink: 0 }} />
            <input
              type="text"
              value={reportAiPrompt}
              onChange={(e) => setReportAiPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !isRunningReportAi) handleRunReportAi();
              }}
              placeholder="สั่ง AI ปรับแต่งทั้งรายงานหรือกราฟ เช่น เปลี่ยนเป็น Template Executive Boardroom 16:9 โทนสีกรมท่า หรือตั้งแอนิเมชันแบบไล่จังหวะ..."
              style={{
                flex: 1,
                minWidth: 0,
                border: 'none',
                background: 'transparent',
                fontSize: '14.5px',
                color: '#0f172a',
                outline: 'none',
                fontFamily: 'inherit'
              }}
            />
            <button
              type="button"
              disabled={isRunningReportAi || !reportAiPrompt.trim()}
              onClick={handleRunReportAi}
              style={{
                padding: '8px 18px',
                borderRadius: '8px',
                border: 'none',
                background: isRunningReportAi ? '#64748b' : 'linear-gradient(135deg, #2563eb 0%, #7c3aed 100%)',
                color: '#ffffff',
                fontSize: '14px',
                fontWeight: 800,
                cursor: isRunningReportAi ? 'wait' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontFamily: 'inherit',
                whiteSpace: 'nowrap',
                flexShrink: 0
              }}
            >
              {isRunningReportAi ? <RefreshCw size={15} className="spin" /> : <Sparkles size={15} />}
              <span>{isRunningReportAi ? 'AI กำลังปรับ...' : 'ให้ AI ปรับรายงาน'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Toast Notification */}
      {toastMsg && (
        <div
          data-report-ui-chrome="true"
          style={{
            position: 'fixed',
            bottom: '22px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 200,
            background: '#0f172a',
            color: '#ffffff',
            padding: '10px 20px',
            borderRadius: '12px',
            fontSize: '14px',
            fontWeight: 700,
            boxShadow: '0 10px 30px rgba(0,0,0,0.28)'
          }}
        >
          {toastMsg}
        </div>
      )}

      {/* MAIN BODY: Optional Saved Reports Drawer + Multi-Page Canvas Workspace */}
      <div style={{ display: 'flex', flex: 1, minHeight: 0, position: 'relative' }}>
        {showLibraryDrawer && (
          <aside
            data-report-ui-chrome="true"
            style={{
              width: '310px',
              background: '#ffffff',
              borderRight: '1.5px solid #cbd5e1',
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              overflowY: 'auto'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '15.5px', fontWeight: 800, color: '#0f172a' }}>คลังรายงานที่บันทึกไว้</span>
              <button
                type="button"
                onClick={() => setShowLibraryDrawer(false)}
                style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={17} />
              </button>
            </div>

            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                type="button"
                onClick={() => {
                  const fresh = buildDefaultStarterReport();
                  commitDocChange(fresh);
                  showToast('สร้างรายงานใหม่เรียบร้อยแล้ว');
                }}
                style={{
                  flex: 1,
                  padding: '8px 10px',
                  borderRadius: '9px',
                  border: 'none',
                  background: '#0284c7',
                  color: '#ffffff',
                  fontSize: '13px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  fontFamily: 'inherit'
                }}
              >
                + รายงานใหม่
              </button>
              <button
                type="button"
                onClick={() => handleSaveReport(true)}
                style={{
                  padding: '8px 10px',
                  borderRadius: '9px',
                  border: '1px solid #cbd5e1',
                  background: '#f8fafc',
                  color: '#334155',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontFamily: 'inherit'
                }}
              >
                บันทึกเป็นสำเนา
              </button>
            </div>

            {savedReports.length === 0 ? (
              <div style={{ fontSize: '13px', color: '#64748b', padding: '12px', background: '#f8fafc', borderRadius: '10px', textAlign: 'center' }}>
                ยังไม่มีรายงานที่บันทึกไว้ กดปุ่ม <strong>บันทึก</strong> หรือกดปุ่ม <strong>Report</strong> จากหน้าวิเคราะห์
              </div>
            ) : (
              savedReports.map((rep) => {
                const isActive = rep.id === doc.id;
                return (
                  <div
                    key={rep.id}
                    onClick={() => {
                      if (rep.document) {
                        setDoc(rep.document);
                        setUndoStack([]);
                        setRedoStack([]);
                        showToast(`เปิดรายงาน "${rep.title}" แล้ว`);
                      }
                    }}
                    style={{
                      padding: '11px 12px',
                      borderRadius: '11px',
                      border: isActive ? '2px solid #0284c7' : '1px solid #e2e8f0',
                      background: isActive ? '#f0f9ff' : '#ffffff',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '6px' }}>
                      <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a', lineHeight: 1.35 }}>
                        {rep.title}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteSavedReport(rep.id, rep.title);
                        }}
                        style={{ border: 'none', background: 'transparent', color: '#dc2626', cursor: 'pointer', padding: '2px' }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748b' }}>
                      {rep.sourceDomainTitle || 'ศูนย์คุณธรรม'} • {rep.aspectRatio} • {rep.userTier}
                    </div>
                  </div>
                );
              })
            )}
          </aside>
        )}

        {/* CENTER MULTI-PAGE CANVAS STAGE */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px 60px 24px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '24px' }}>
          {/* Floating Rich Text Property Dialog (shows when editing text or highlighting words) */}
          <div style={{ width: `${spec.widthPx}px`, maxWidth: '100%' }}>
            <FloatingRichTextDialog
              visible={Boolean(activeTextBlock)}
              styleState={
                activeTextBlock?.textStyle || {
                  fontFamily: "'Kanit', sans-serif",
                  fontSize: 15,
                  color: '#0f172a',
                  textAlign: 'left'
                }
              }
              hasTextSelection={hasTextSelection}
              onApplyInlineStyle={handleApplyInlineTextStyle}
              onUpdateBlockStyle={handleUpdateSelectedTextBlockStyle}
              onClose={() => setSelectedTextBlockRef(null)}
            />
          </div>

          {/* Pages Loop */}
          {doc.pages.map((page, pIdx) => (
            <div key={page.id} style={{ width: `${spec.widthPx}px`, maxWidth: '100%', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {/* Page Controls Bar (Excluded from PDF/Word/PPTX export) */}
              <div
                data-report-ui-chrome="true"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '8px',
                  padding: '6px 4px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a', background: '#e2e8f0', padding: '4px 12px', borderRadius: '999px' }}>
                    {spec.category === 'presentation' ? `สไลด์ ${pIdx + 1}` : `หน้า ${pIdx + 1}`} / {doc.pages.length} • {spec.shortLabel}
                  </span>
                  <span style={{ fontSize: '13px', color: '#64748b' }}>
                    ลาก <strong>⋮⋮</strong> ย้าย Zone หรือวางด้านขวาของอีกกล่องเพื่อแบ่งครึ่ง 6+6 อัตโนมัติ • คลิกกราฟเพื่อเปิดคุณสมบัติ
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => handleAddBlockToPage(page.id, 'text')}
                    style={{ padding: '5px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#1e293b', fontSize: '12.5px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', fontFamily: 'inherit' }}
                  >
                    <Type size={13} /> + ข้อความ
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddBlockToPage(page.id, 'chart')}
                    style={{ padding: '5px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#0369a1', fontSize: '12.5px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', fontFamily: 'inherit' }}
                  >
                    <BarChart3 size={13} /> + กราฟ
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddBlockToPage(page.id, 'table')}
                    style={{ padding: '5px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#047857', fontSize: '12.5px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', fontFamily: 'inherit' }}
                  >
                    <TableIcon size={13} /> + ตาราง
                  </button>
                  {pIdx > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = cloneDoc(doc);
                        const tmp = next.pages[pIdx - 1];
                        next.pages[pIdx - 1] = next.pages[pIdx];
                        next.pages[pIdx] = tmp;
                        commitDocChange(next);
                      }}
                      title="เลื่อนหน้าขึ้น"
                      style={{ padding: '5px 7px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', cursor: 'pointer' }}
                    >
                      <ChevronUp size={14} />
                    </button>
                  )}
                  {pIdx < doc.pages.length - 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = cloneDoc(doc);
                        const tmp = next.pages[pIdx + 1];
                        next.pages[pIdx + 1] = next.pages[pIdx];
                        next.pages[pIdx] = tmp;
                        commitDocChange(next);
                      }}
                      title="เลื่อนหน้าลง"
                      style={{ padding: '5px 7px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', cursor: 'pointer' }}
                    >
                      <ChevronDown size={14} />
                    </button>
                  )}
                  {doc.pages.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = cloneDoc(doc);
                        next.pages = next.pages.filter((pp) => pp.id !== page.id);
                        commitDocChange(next);
                      }}
                      title="ลบหน้านี้"
                      style={{ padding: '5px 8px', borderRadius: '8px', border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', cursor: 'pointer' }}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>

              {/* ACTUAL REPORT PAGE / SLIDE SHEET */}
              <div
                ref={(el) => {
                  pageRefs.current[page.id] = el;
                }}
                style={{
                  width: '100%',
                  minHeight: `${spec.heightPx}px`,
                  background: '#ffffff',
                  borderRadius: '14px',
                  border: '1px solid #cbd5e1',
                  boxShadow: '0 10px 34px rgba(15, 23, 42, 0.10)',
                  padding: '28px 32px',
                  boxSizing: 'border-box',
                  position: 'relative',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(12, minmax(0, 1fr))',
                  gap: '16px',
                  alignContent: 'start'
                }}
              >
                {/* Top Decorative Brand Line (No background photos!) */}
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    height: '6px',
                    borderTopLeftRadius: '14px',
                    borderTopRightRadius: '14px',
                    background: doc.themeColor || '#0284c7'
                  }}
                />

                {page.blocks.map((block) => {
                  const isSelectedChart = selectedChartBlockRef?.blockId === block.id;
                  const isSelectedText = selectedTextBlockRef?.blockId === block.id;
                  const isDropTarget = dragOverTarget?.pageId === page.id && dragOverTarget?.blockId === block.id;

                  return (
                    <div
                      key={block.id}
                      draggable
                      onDragStart={(e) => {
                        // Do not hijack drag if user is highlighting text inside editable div
                        const activeEl = document.activeElement;
                        if (activeEl && activeEl.getAttribute('contenteditable') === 'true') {
                          e.preventDefault();
                          return;
                        }
                        setDragInfo({ sourcePageId: page.id, blockId: block.id });
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        const rect = e.currentTarget.getBoundingClientRect();
                        const relX = (e.clientX - rect.left) / rect.width;
                        const relY = (e.clientY - rect.top) / rect.height;
                        const zone: 'before' | 'side' | 'after' =
                          relX > 0.68 ? 'side' : relY < 0.45 ? 'before' : 'after';
                        setDragOverTarget({ pageId: page.id, blockId: block.id, zone });
                      }}
                      onDragLeave={() => {
                        if (dragOverTarget?.blockId === block.id) setDragOverTarget(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const zone = dragOverTarget?.zone || 'after';
                        handleDropOnBlock(page.id, block.id, zone);
                      }}
                      onClick={() => {
                        if (block.type === 'chart') {
                          setSelectedChartBlockRef({ pageId: page.id, blockId: block.id });
                          setSelectedTextBlockRef(null);
                        } else if (block.type === 'header' || block.type === 'text' || block.type === 'callout') {
                          setSelectedTextBlockRef({ pageId: page.id, blockId: block.id });
                          setSelectedChartBlockRef(null);
                        }
                      }}
                      style={{
                        gridColumn: `span ${Math.max(3, Math.min(12, block.colSpan || 12))}`,
                        minHeight: block.heightPx ? `${block.heightPx}px` : undefined,
                        position: 'relative',
                        borderRadius: '14px',
                        outline:
                          isSelectedChart || isSelectedText
                            ? '2px solid #2563eb'
                            : isDropTarget
                              ? '2px dashed #059669'
                              : '1px solid transparent',
                        boxShadow:
                          isDropTarget && dragOverTarget?.zone === 'side'
                            ? 'inset -8px 0 0 0 #10b981'
                            : isDropTarget && dragOverTarget?.zone === 'before'
                              ? 'inset 0 6px 0 0 #0284c7'
                              : isDropTarget
                                ? 'inset 0 -6px 0 0 #0284c7'
                                : undefined,
                        transition: 'outline-color 0.14s ease',
                        minWidth: 0
                      }}
                    >
                      {/* Hover / Selected Block Floating Action Mini-Bar (Excluded from exports) */}
                      <div
                        data-report-ui-chrome="true"
                        style={{
                          position: 'absolute',
                          top: '-13px',
                          right: '10px',
                          zIndex: 20,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                          background: '#0f172a',
                          color: '#ffffff',
                          padding: '3px 7px',
                          borderRadius: '8px',
                          fontSize: '11.5px',
                          fontWeight: 700,
                          opacity: isSelectedChart || isSelectedText ? 1 : 0.72,
                          boxShadow: '0 4px 12px rgba(15,23,42,0.22)'
                        }}
                      >
                        <span style={{ cursor: 'grab', display: 'inline-flex', alignItems: 'center', paddingRight: '3px' }} title="ลากเพื่อย้าย Zone">
                          <GripVertical size={13} />
                        </span>

                        {/* Quick Span Buttons */}
                        {[
                          { span: 4, label: '1/3' },
                          { span: 6, label: '1/2' },
                          { span: 8, label: '2/3' },
                          { span: 12, label: 'เต็ม' }
                        ].map((w) => (
                          <button
                            key={w.span}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              updateBlock(page.id, block.id, (b) => ({ ...b, colSpan: w.span }));
                            }}
                            style={{
                              padding: '1px 5px',
                              borderRadius: '4px',
                              border: 'none',
                              background: block.colSpan === w.span ? '#0284c7' : '#334155',
                              color: '#ffffff',
                              fontSize: '10.5px',
                              fontWeight: 700,
                              cursor: 'pointer'
                            }}
                          >
                            {w.label}
                          </button>
                        ))}

                        {block.type === 'chart' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedChartBlockRef({ pageId: page.id, blockId: block.id });
                              setSelectedTextBlockRef(null);
                            }}
                            style={{
                              padding: '2px 7px',
                              borderRadius: '5px',
                              border: 'none',
                              background: '#2563eb',
                              color: '#ffffff',
                              fontSize: '11px',
                              fontWeight: 800,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px'
                            }}
                          >
                            <Sliders size={11} />
                            <span>ปรับกราฟ</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            duplicateBlock(page.id, block);
                          }}
                          title="ทำสำเนา Zone นี้"
                          style={{ border: 'none', background: 'transparent', color: '#cbd5e1', cursor: 'pointer', padding: '2px' }}
                        >
                          <Copy size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteBlock(page.id, block.id);
                          }}
                          title="ลบ Zone นี้"
                          style={{ border: 'none', background: 'transparent', color: '#fca5a5', cursor: 'pointer', padding: '2px' }}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>

                      {/* BLOCK CONTENT BY TYPE */}
                      {(block.type === 'header' || block.type === 'text' || block.type === 'callout') && (
                        <div
                          style={{
                            padding: block.type === 'header' ? '12px 10px 6px 10px' : '16px 18px',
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
                            borderLeft:
                              block.type === 'callout' ? `5px solid ${block.accentColor || '#0284c7'}` : undefined,
                            height: '100%',
                            boxSizing: 'border-box'
                          }}
                        >
                          {block.badgeText && (
                            <div style={{ marginBottom: '6px' }}>
                              <span
                                style={{
                                  fontSize: '12px',
                                  fontWeight: 800,
                                  color: block.accentColor || '#0284c7',
                                  background: `${block.accentColor || '#0284c7'}15`,
                                  padding: '3px 10px',
                                  borderRadius: '999px'
                                }}
                              >
                                {block.badgeText}
                              </span>
                            </div>
                          )}

                          <div
                            ref={(el) => {
                              editableRefs.current[block.id] = el;
                            }}
                            contentEditable
                            suppressContentEditableWarning
                            onFocus={() => {
                              setSelectedTextBlockRef({ pageId: page.id, blockId: block.id });
                              setSelectedChartBlockRef(null);
                            }}
                            onBlur={(e) => {
                              const nextHtml = e.currentTarget.innerHTML;
                              if (nextHtml !== block.htmlContent) {
                                updateBlock(page.id, block.id, (b) => ({ ...b, htmlContent: nextHtml }));
                              }
                            }}
                            style={{
                              outline: 'none',
                              fontFamily: block.textStyle?.fontFamily || "'Kanit', sans-serif",
                              fontSize: `${block.textStyle?.fontSize || 15}px`,
                              color: block.textStyle?.color || '#0f172a',
                              fontWeight: block.textStyle?.bold ? 700 : 400,
                              fontStyle: block.textStyle?.italic ? 'italic' : 'normal',
                              textDecoration: block.textStyle?.underline ? 'underline' : 'none',
                              textAlign: block.textStyle?.textAlign || 'left',
                              lineHeight: 1.65
                            }}
                            dangerouslySetInnerHTML={{ __html: block.htmlContent || '' }}
                          />
                        </div>
                      )}

                      {block.type === 'kpi-row' && block.kpis && (
                        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(4, Math.max(1, block.kpis.length))}, minmax(0, 1fr))`, gap: '12px' }}>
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
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                                <span style={{ fontSize: '13px', fontWeight: 700, color: '#475569' }}>{k.label}</span>
                                {k.badge && (
                                  <span style={{ fontSize: '11px', fontWeight: 700, color: '#475569', background: '#e2e8f0', padding: '1px 7px', borderRadius: '5px' }}>
                                    {k.badge}
                                  </span>
                                )}
                              </div>
                              <div style={{ fontSize: '26px', fontWeight: 800, color: k.accentColor, margin: '4px 0' }}>
                                {k.value}
                              </div>
                              {k.sublabel && <div style={{ fontSize: '12.5px', color: '#64748b' }}>{k.sublabel}</div>}
                            </div>
                          ))}
                        </div>
                      )}

                      {block.type === 'chart' && block.chartConfig && (
                        <div
                          ref={(el) => {
                            chartRefs.current[block.id] = el;
                          }}
                          style={{ height: '100%' }}
                        >
                          <AnimatedReportChart
                            config={block.chartConfig}
                            heightPx={block.heightPx || 360}
                            onReplayAnimation={() =>
                              updateBlock(
                                page.id,
                                block.id,
                                (b) =>
                                  b.chartConfig
                                    ? {
                                        ...b,
                                        chartConfig: {
                                          ...b.chartConfig,
                                          animation: {
                                            ...b.chartConfig.animation,
                                            replayNonce: (b.chartConfig.animation.replayNonce || 0) + 1
                                          }
                                        }
                                      }
                                    : b,
                                false
                              )
                            }
                          />
                        </div>
                      )}

                      {block.type === 'table' && block.tableData && (
                        <div style={{ borderRadius: '12px', border: '1px solid #e2e8f0', overflow: 'hidden', background: '#ffffff' }}>
                          <div style={{ padding: '10px 14px', background: '#f1f5f9', fontSize: '14.5px', fontWeight: 800, color: '#0f172a' }}>
                            {block.tableData.title}
                          </div>
                          <div style={{ overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13.5px' }}>
                              <thead>
                                <tr style={{ background: '#0f172a', color: '#ffffff' }}>
                                  {block.tableData.columns.map((c, ci) => (
                                    <th key={ci} style={{ padding: '9px 12px', textAlign: 'left', fontWeight: 700 }}>{c}</th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {block.tableData.rows.map((r, ri) => (
                                  <tr key={ri} style={{ background: ri % 2 === 0 ? '#ffffff' : '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                                    {r.map((val, ci) => (
                                      <td key={ci} style={{ padding: '8px 12px', fontWeight: ci === 0 ? 700 : 400, color: '#1e293b' }}>
                                        {val}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {/* MANUAL RESIZE HANDLES: Right Edge (Width), Bottom Edge (Height), Corner (Both) */}
                      <div
                        data-report-ui-chrome="true"
                        onMouseDown={(e) => startManualResize(e, page.id, block, 'width')}
                        title="ลากขอบขวาเพื่อปรับความกว้าง Zone แบบ Manual"
                        style={{
                          position: 'absolute',
                          top: '18%',
                          right: '-4px',
                          width: '8px',
                          height: '64%',
                          cursor: 'ew-resize',
                          borderRadius: '999px',
                          background: isSelectedChart || isSelectedText ? 'rgba(37,99,235,0.45)' : 'transparent'
                        }}
                      />
                      <div
                        data-report-ui-chrome="true"
                        onMouseDown={(e) => startManualResize(e, page.id, block, 'height')}
                        title="ลากขอบล่างเพื่อปรับความสูง Zone แบบ Manual"
                        style={{
                          position: 'absolute',
                          bottom: '-4px',
                          left: '25%',
                          height: '8px',
                          width: '50%',
                          cursor: 'ns-resize',
                          borderRadius: '999px',
                          background: isSelectedChart || isSelectedText ? 'rgba(37,99,235,0.45)' : 'transparent'
                        }}
                      />
                      <div
                        data-report-ui-chrome="true"
                        onMouseDown={(e) => startManualResize(e, page.id, block, 'both')}
                        title="ลากมุมขวาล่างเพื่อขยาย-หดทั้งกว้างและสูง"
                        style={{
                          position: 'absolute',
                          right: '-4px',
                          bottom: '-4px',
                          width: '14px',
                          height: '14px',
                          borderRadius: '4px',
                          cursor: 'nwse-resize',
                          background: isSelectedChart || isSelectedText ? '#2563eb' : '#cbd5e1',
                          border: '2px solid #ffffff'
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Add New Page Button */}
          <button
            type="button"
            data-report-ui-chrome="true"
            onClick={handleAddPage}
            style={{
              padding: '12px 26px',
              borderRadius: '12px',
              border: '2px dashed #94a3b8',
              background: '#ffffff',
              color: '#334155',
              fontSize: '14.5px',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              fontFamily: 'inherit'
            }}
          >
            <Plus size={18} />
            <span>เพิ่มหน้า / สไลด์ใหม่</span>
          </button>
        </div>
      </div>

      {/* CHART PROPERTY STUDIO DIALOG */}
      <ChartPropertyDialog
        block={activeChartBlock}
        onUpdateBlock={(updated, label) => {
          if (!selectedChartBlockRef) return;
          updateBlock(selectedChartBlockRef.pageId, selectedChartBlockRef.blockId, () => updated);
          if (label) showToast(label);
        }}
        onClose={() => setSelectedChartBlockRef(null)}
      />

      {/* 6 SYNERGY REPORT TEMPLATES MODAL */}
      {showTemplateModal && (
        <div
          data-report-ui-chrome="true"
          onClick={() => setShowTemplateModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 150,
            background: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '860px',
              maxWidth: '96vw',
              maxHeight: '88vh',
              overflowY: 'auto',
              background: '#ffffff',
              borderRadius: '20px',
              padding: '24px 28px',
              boxShadow: '0 24px 70px rgba(0,0,0,0.32)',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>
                  เลือก Template มาตรฐานสำหรับรายงานและกราฟ Synergy (6 รูปแบบ)
                </h3>
                <p style={{ margin: '4px 0 0 0', fontSize: '14px', color: '#64748b' }}>
                  สลับโครงสร้าง Layout ของทั้งรายงานได้ทันทีโดยไม่สูญเสียข้อมูลและกราฟเดิม
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTemplateModal(false)}
                style={{ border: 'none', background: '#f1f5f9', borderRadius: '9px', padding: '7px', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '14px' }}>
              {SYNERGY_REPORT_TEMPLATES.map((tpl) => {
                const isSelected = doc.templateId === tpl.id;
                return (
                  <div
                    key={tpl.id}
                    onClick={() => {
                      const next = applyReportTemplate(doc, tpl.id as ReportTemplateId, true);
                      commitDocChange(next);
                      setShowTemplateModal(false);
                      showToast(`เปลี่ยน Template เป็น "${tpl.name}" และปรับสัดส่วนที่แนะนำแล้ว`);
                    }}
                    style={{
                      padding: '16px',
                      borderRadius: '14px',
                      border: isSelected ? `2px solid ${tpl.accentColor}` : '1.5px solid #e2e8f0',
                      background: isSelected ? '#f0f9ff' : '#ffffff',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                      transition: 'transform 0.14s ease'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: '12px', fontWeight: 800, color: '#ffffff', background: tpl.accentColor, padding: '2px 9px', borderRadius: '6px' }}>
                        {tpl.code} • แนะนำ {tpl.recommendedRatio}
                      </span>
                      {isSelected && <Check size={17} color={tpl.accentColor} />}
                    </div>
                    <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>{tpl.name}</div>
                    <div style={{ fontSize: '13px', color: '#475569', lineHeight: 1.5 }}>{tpl.description}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* FULLSCREEN ANIMATED PRESENT MODE */}
      {showPresentMode && (
        <ReportPresentModeOverlay
          document={doc}
          onClose={() => setShowPresentMode(false)}
        />
      )}
    </div>
  );
};
