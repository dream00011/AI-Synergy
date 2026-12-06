import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Search,
  Download,
  FileSpreadsheet,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  UploadCloud,
  RefreshCw,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Layers,
  RotateCcw,
  Lock,
  Columns2,
  Settings2,
  X
} from 'lucide-react';
import { fetchUnifiedTableData, type UnifiedTableDataResult } from '../data/centralDatasetPoolService';
import {
  buildDatasetSixStepReport,
  saveRawSourceOverride,
  clearRawSourceOverride,
  loadRawSourceOverride,
  downloadRowsAsCsv,
  downloadRowsAsXlsx,
  type SixStepPrepReport
} from '../data/sixStepDataPrepEngine';

export interface DatasetPrepBeforeAfterPanelProps {
  datasetId: string;
  displayName: string;
  sourceAgency: string;
  /** 'mdc_table' fetches live via fetchUnifiedTableData(datasetId); 'external_rows' uses provided raw/cleansed arrays */
  sourceMode: 'mdc_table' | 'external_rows';
  externalRawRows?: Record<string, any>[];
  externalCleansedRows?: Record<string, any>[];
  accentTheme?: 'blue' | 'emerald';
  initialTab?: 'before' | 'after' | 'compare' | 'summary';
}

export const DatasetPrepBeforeAfterPanel: React.FC<DatasetPrepBeforeAfterPanelProps> = ({
  datasetId,
  displayName,
  sourceAgency,
  sourceMode,
  externalRawRows,
  externalCleansedRows,
  accentTheme = 'blue',
  initialTab = 'after'
}) => {
  const [activeTab, setActiveTab] = useState<'before' | 'after' | 'compare' | 'summary'>(initialTab);
  const [loading, setLoading] = useState<boolean>(sourceMode === 'mdc_table');
  const [mdcResult, setMdcResult] = useState<UnifiedTableDataResult | null>(null);
  const [overrideRev, setOverrideRev] = useState<number>(0);

  // Table viewer states
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [pageSize, setPageSize] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [openStepPanels, setOpenStepPanels] = useState<Record<number, 'actions' | 'output'>>({});
  const [expandedAllOutputSteps, setExpandedAllOutputSteps] = useState<Record<number, boolean>>({});

  const rawOverrideInputRef = useRef<HTMLInputElement | null>(null);

  const toggleStepDetailPanel = (stepNumber: number, kind: 'actions' | 'output') => {
    setOpenStepPanels((prev) => {
      if (prev[stepNumber] === kind) {
        const next = { ...prev };
        delete next[stepNumber];
        return next;
      }
      return { ...prev, [stepNumber]: kind };
    });
  };

  // Sync active tab when parent triggers a specific tab (e.g. clicking 'ก่อนเตรียมข้อมูล' vs 'หลังเตรียมข้อมูล' on the dataset card)
  useEffect(() => {
    setActiveTab(initialTab);
    setCurrentPage(1);
    setSortCol(null);
    setOpenStepPanels({});
    setExpandedAllOutputSteps({});
  }, [initialTab, datasetId]);

  // Fetch MDC unified table when in 'mdc_table' mode
  useEffect(() => {
    setSearchQuery('');
    setCurrentPage(1);
    setSortCol(null);
    if (sourceMode !== 'mdc_table') {
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    fetchUnifiedTableData(datasetId)
      .then((res) => {
        if (alive) {
          setMdcResult(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [datasetId, sourceMode]);

  const hasCustomRawOverride = useMemo(() => {
    void overrideRev;
    return Boolean(loadRawSourceOverride(datasetId));
  }, [datasetId, overrideRev]);

  // Build real 6-step Data Prep Report (recomputes whenever rows or uploaded raw override changes)
  const report: SixStepPrepReport | null = useMemo(() => {
    void overrideRev;
    if (sourceMode === 'mdc_table') {
      if (!mdcResult || mdcResult.error || mdcResult.columns.length === 0) return null;
      return buildDatasetSixStepReport(datasetId, displayName, sourceAgency, mdcResult.rows, mdcResult.rows);
    }
    const rawArr = externalRawRows || [];
    const cleanArr = externalCleansedRows || [];
    if (rawArr.length === 0 && cleanArr.length === 0) return null;
    return buildDatasetSixStepReport(datasetId, displayName, sourceAgency, rawArr, cleanArr);
  }, [sourceMode, mdcResult, externalRawRows, externalCleansedRows, datasetId, displayName, sourceAgency, overrideRev]);

  // Handle Admin uploading a real original raw CSV/Excel source file to replace baseline
  const handleUploadRealRawSource = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const parsedRows: Record<string, any>[] = XLSX.utils.sheet_to_json(ws, { defval: '' });
        if (!parsedRows || parsedRows.length === 0) {
          alert('ไม่พบแถวข้อมูลในไฟล์ที่อัปโหลด');
          return;
        }
        saveRawSourceOverride(datasetId, file.name, parsedRows);
        setOverrideRev((r) => r + 1);
        setActiveTab('before');
        setCurrentPage(1);
        setUploadNotice(`✅ นำเข้าไฟล์ต้นฉบับจริง "${file.name}" (${parsedRows.length} แถว) และประมวลผล 6 ขั้นตอนใหม่เรียบร้อยแล้ว`);
        setTimeout(() => setUploadNotice(null), 5000);
      } catch (err: any) {
        alert(`อ่านไฟล์ต้นฉบับไม่สำเร็จ: ${err.message}`);
      }
    };
    reader.readAsBinaryString(file);
    e.target.value = '';
  };

  // Active rows & columns for Before vs After table tab
  const activeRows = useMemo(() => {
    if (!report) return [];
    return activeTab === 'before' ? report.rawRows : report.cleansedRows;
  }, [report, activeTab]);

  const activeColumns = useMemo(() => {
    if (!report) return [];
    return activeTab === 'before' ? report.rawColumns : report.cleansedColumns;
  }, [report, activeTab]);

  // Keep original row index attached so Before-mode defect highlights stay accurate across search/sort/pagination
  const indexedRows = useMemo(() => {
    let list = activeRows.map((row, origIdx) => ({ row, origIdx }));
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(({ row }) =>
        Object.values(row).some((val) => val !== null && val !== undefined && String(val).toLowerCase().includes(q))
      );
    }
    if (sortCol) {
      list.sort((a, b) => {
        const vA = a.row[sortCol];
        const vB = b.row[sortCol];
        if (vA === vB) return 0;
        if (vA === null || vA === undefined) return 1;
        if (vB === null || vB === undefined) return -1;
        if (typeof vA === 'number' && typeof vB === 'number') return sortAsc ? vA - vB : vB - vA;
        return sortAsc ? String(vA).localeCompare(String(vB), 'th') : String(vB).localeCompare(String(vA), 'th');
      });
    }
    return list;
  }, [activeRows, searchQuery, sortCol, sortAsc]);

  const totalFiltered = indexedRows.length;
  const totalPages = pageSize === -1 ? 1 : Math.max(1, Math.ceil(totalFiltered / pageSize));
  const safePage = Math.min(Math.max(currentPage, 1), totalPages);
  const pagedRows = useMemo(() => {
    if (pageSize === -1) return indexedRows;
    const start = (safePage - 1) * pageSize;
    return indexedRows.slice(start, start + pageSize);
  }, [indexedRows, safePage, pageSize]);

  const handleSort = (col: string) => {
    if (sortCol === col) {
      setSortAsc(!sortAsc);
    } else {
      setSortCol(col);
      setSortAsc(true);
    }
  };

  const borderTint = accentTheme === 'emerald' ? '#a7f3d0' : '#bfdbfe';
  const headerGradient =
    accentTheme === 'emerald'
      ? 'linear-gradient(135deg, #ecfdf5 0%, #f8fafc 100%)'
      : 'linear-gradient(135deg, #eff6ff 0%, #f8fafc 100%)';

  if (loading) {
    return (
      <div
        style={{
          background: '#ffffff',
          borderRadius: '14px',
          border: `1px solid ${borderTint}`,
          padding: '44px 20px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '10px',
          color: '#64748b'
        }}
      >
        <RefreshCw size={24} className="animate-spin" color="#0284c7" />
        <span style={{ fontSize: '13px', fontWeight: 700 }}>กำลังโหลดข้อมูลและวิเคราะห์ 6 ขั้นตอนสำหรับ "{displayName}"...</span>
      </div>
    );
  }

  if (sourceMode === 'mdc_table' && mdcResult && (mdcResult.error || mdcResult.columns.length === 0)) {
    return (
      <div
        style={{
          background: '#fffbeb',
          borderRadius: '14px',
          border: '1px solid #fde68a',
          padding: '28px 20px',
          textAlign: 'center',
          color: '#b45309'
        }}
      >
        <div style={{ fontSize: '14px', fontWeight: 800, marginBottom: '4px' }}>
          ⚠️ {mdcResult.error || `ไม่พบโครงสร้างข้อมูลในตาราง "${datasetId}"`}
        </div>
        <div style={{ fontSize: '12px', color: '#92400e' }}>
          ระบบไม่สร้างข้อมูลจำลองปลอม กรุณาตรวจสอบชื่อตารางหรือนำเข้าข้อมูลเข้าฐานข้อมูลจริง
        </div>
      </div>
    );
  }

  if (!report) {
    return (
      <div
        style={{
          background: '#ffffff',
          borderRadius: '14px',
          border: `1px solid ${borderTint}`,
          padding: '28px 20px',
          textAlign: 'center',
          color: '#64748b',
          fontSize: '13px'
        }}
      >
        ยังไม่มีข้อมูลในชุดข้อมูลนี้ (0 แถว)
      </div>
    );
  }

  const piiSet = new Set(report.rawIssues.piiColumns);
  const totalRowSet = new Set(report.rawIssues.totalRowIndices);
  const dupRowSet = new Set(report.rawIssues.duplicateRowIndices);
  const engineBadgeText =
    sourceMode === 'mdc_table' && mdcResult ? mdcResult.sourceType : 'External Synergy Pool';

  return (
    <div
      style={{
        background: '#ffffff',
        borderRadius: '14px',
        border: `1.5px solid ${borderTint}`,
        overflow: 'hidden',
        boxShadow: '0 4px 16px rgba(15, 23, 42, 0.05)',
        fontFamily: "'Kanit', sans-serif"
      }}
    >
      {/* Hidden input for Admin to replace raw baseline with a real CSV/Excel file */}
      <input
        ref={rawOverrideInputRef}
        type="file"
        accept=".csv,.xlsx,.xls"
        onChange={handleUploadRealRawSource}
        style={{ display: 'none' }}
      />

      {/* =================================================================
          1. COMPACT STATUS HEADER BAR (Engine & PII Badges)
      ================================================================= */}
      <div
        style={{
          padding: '8px 16px',
          background: headerGradient,
          borderBottom: '1px solid #e2e8f0',
          display: 'flex',
          justifyContent: 'flex-end',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '8px'
        }}
      >
        {/* Source Engine + PII Status Badges */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <span
            style={{
              fontSize: '11px',
              fontWeight: 700,
              padding: '3px 9px',
              borderRadius: '8px',
              background: '#ecfdf5',
              color: '#047857',
              border: '1px solid #a7f3d0'
            }}
          >
            {engineBadgeText}
          </span>
          {report.rawIssues.piiColumns.length > 0 && (
            <span
              style={{
                fontSize: '11px',
                fontWeight: 800,
                padding: '3px 9px',
                borderRadius: '8px',
                background: activeTab === 'before' ? '#fef2f2' : '#eff6ff',
                color: activeTab === 'before' ? '#b91c1c' : '#1d4ed8',
                border: activeTab === 'before' ? '1px solid #fecaca' : '1px solid #bfdbfe',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px'
              }}
            >
              {activeTab === 'before' ? <AlertTriangle size={11} /> : <Lock size={11} />}
              {activeTab === 'before'
                ? `พบ PII ${report.rawIssues.piiColumns.length} คอลัมน์`
                : `Mask PII แล้ว (${report.rawIssues.piiColumns.length} คอลัมน์)`}
            </span>
          )}
        </div>
      </div>

      {uploadNotice && (
        <div
          style={{
            padding: '9px 16px',
            background: '#ecfdf5',
            borderBottom: '1px solid #a7f3d0',
            color: '#065f46',
            fontSize: '12px',
            fontWeight: 700
          }}
        >
          {uploadNotice}
        </div>
      )}

      {/* =================================================================
          2. VIEW A & B: BEFORE CLEANSING (RAW) OR AFTER CLEANSING (CLEAN)
      ================================================================= */}
      {(activeTab === 'before' || activeTab === 'after') && (
        <div style={{ padding: '14px 16px' }}>
          {/* File Provenance & Download Bar */}
          <div
            style={{
              padding: '10px 14px',
              borderRadius: '11px',
              background: activeTab === 'before' ? '#fffbeb' : '#f0fdf4',
              border: activeTab === 'before' ? '1px solid #fde68a' : '1px solid #bbf7d0',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '10px',
              marginBottom: '12px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <FileSpreadsheet size={16} color={activeTab === 'before' ? '#b45309' : '#059669'} />
              <div>
                <div style={{ fontSize: '12px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <span>
                    {activeTab === 'before' ? 'ไฟล์ต้นทางดิบ (Raw Backup Read-Only):' : 'ไฟล์พร้อมใช้งาน (Locked Master Version):'}
                  </span>
                  <code
                    style={{
                      fontSize: '11px',
                      background: '#ffffff',
                      padding: '1px 7px',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      color: activeTab === 'before' ? '#92400e' : '#065f46'
                    }}
                  >
                    {activeTab === 'before' ? report.rawCsvFileName : report.cleanCsvFileName}
                  </code>
                  {activeTab === 'before' && hasCustomRawOverride && (
                    <span style={{ fontSize: '10px', background: '#dbeafe', color: '#1d4ed8', padding: '1px 7px', borderRadius: '6px', fontWeight: 700 }}>
                      ไฟล์ต้นฉบับที่อัปโหลดจริง
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                  {activeTab === 'before'
                    ? `ต้นฉบับ ${report.reconciliation.rawRowCount} แถว × ${report.reconciliation.rawColCount} คอลัมน์ • พบแถวซ้ำ ${report.reconciliation.duplicateRowsRemoved} แถว, แถวผลรวม (Total) ${report.reconciliation.totalSummaryRowsRemoved} แถว, คอลัมน์ PII ${report.rawIssues.piiColumns.length} คอลัมน์`
                    : `เวอร์ชัน ${report.versionTag} • ${report.reconciliation.cleanRowCount} แถว × ${report.reconciliation.cleanColCount} คอลัมน์ • ผ่านครบทั้ง 6 ขั้นตอน & กระทบยอด ${report.reconciliation.passed ? 'ผ่าน 100%' : 'ต้องตรวจซ้ำ'}`}
                </div>
              </div>
            </div>

            {/* Download .CSV / .XLSX + Optional Replace Raw Source */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() =>
                  downloadRowsAsCsv(
                    activeTab === 'before' ? report.rawRows : report.cleansedRows,
                    activeTab === 'before' ? report.rawCsvFileName : report.cleanCsvFileName
                  )
                }
                style={{
                  padding: '6px 11px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#0f172a',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px'
                }}
              >
                <Download size={12} color="#0284c7" />
                <span>{activeTab === 'before' ? 'โหลด .CSV ต้นทาง' : 'โหลด .CSV พร้อมใช้'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  downloadRowsAsXlsx(
                    activeTab === 'before' ? report.rawRows : report.cleansedRows,
                    activeTab === 'before' ? report.rawXlsxFileName : report.cleanXlsxFileName,
                    activeTab === 'before' ? 'Raw_Source' : 'Cleansed_Master'
                  )
                }
                style={{
                  padding: '6px 11px',
                  borderRadius: '8px',
                  border: '1px solid #86efac',
                  background: '#ffffff',
                  color: '#065f46',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px'
                }}
              >
                <FileSpreadsheet size={12} color="#059669" />
                <span>{activeTab === 'before' ? 'โหลด .XLSX ต้นทาง' : 'โหลด .XLSX พร้อมใช้'}</span>
              </button>

              {activeTab === 'before' && (
                <>
                  <button
                    type="button"
                    onClick={() => rawOverrideInputRef.current?.click()}
                    style={{
                      padding: '6px 11px',
                      borderRadius: '8px',
                      border: '1px solid #93c5fd',
                      background: '#eff6ff',
                      color: '#1d4ed8',
                      fontSize: '11px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px'
                    }}
                    title="อัปโหลดไฟล์ .csv หรือ .xlsx ต้นฉบับจริงมาแทนที่เพื่อประมวลผล 6 ขั้นตอนใหม่"
                  >
                    <UploadCloud size={12} />
                    <span>อัปโหลดไฟล์ต้นฉบับจริง</span>
                  </button>

                  {hasCustomRawOverride && (
                    <button
                      type="button"
                      onClick={() => {
                        clearRawSourceOverride(datasetId);
                        setOverrideRev((r) => r + 1);
                      }}
                      style={{
                        padding: '6px 9px',
                        borderRadius: '8px',
                        border: '1px solid #fecaca',
                        background: '#fef2f2',
                        color: '#b91c1c',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                      title="คืนค่าไฟล์ต้นทางเดิมของระบบ"
                    >
                      <RotateCcw size={11} />
                      <span>คืนค่าเดิม</span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Defect Highlight Legend in Before Mode */}
          {activeTab === 'before' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '10px', fontSize: '11px', color: '#475569' }}>
              <span style={{ fontWeight: 700 }}>สัญลักษณ์ตรวจพบก่อนคลีน:</span>
              <span style={{ background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca', padding: '1px 7px', borderRadius: '6px' }}>
                ⚠️ คอลัมน์ PII (ยังไม่ปกปิด)
              </span>
              <span style={{ background: '#fef3c7', color: '#92400e', border: '1px solid #fde68a', padding: '1px 7px', borderRadius: '6px' }}>
                🟡 แถวผลรวม (Total — จะตัดออกขั้นที่ 5)
              </span>
              <span style={{ background: '#ffe4e6', color: '#be123c', border: '1px solid #fda4af', padding: '1px 7px', borderRadius: '6px' }}>
                🔴 แถวซ้ำซ้อน (จะลบออกขั้นที่ 4)
              </span>
              <span style={{ background: '#ffedd5', color: '#9a3412', border: '1px solid #fdba74', padding: '1px 7px', borderRadius: '6px' }}>
                🟠 ชื่อจังหวัด/ปี/ตัวเลข/ช่องว่างยังไม่มาตรฐาน
              </span>
            </div>
          )}

          {/* Table Search & Page Size Bar */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '10px' }}>
            <div style={{ fontSize: '12px', color: '#64748b' }}>
              แสดง <strong>{totalFiltered.toLocaleString()}</strong> แถว (จากทั้งหมด {activeRows.length.toLocaleString()} แถว • {activeColumns.length} คอลัมน์)
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <div style={{ position: 'relative' }}>
                <Search size={13} color="#94a3b8" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="ค้นหาข้อมูลในตาราง..."
                  style={{
                    padding: '6px 10px 6px 28px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '12px',
                    width: '200px',
                    background: '#ffffff'
                  }}
                />
              </div>

              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                style={{
                  padding: '6px 10px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '12px',
                  background: '#ffffff',
                  color: '#334155'
                }}
              >
                <option value={10}>10 แถว/หน้า</option>
                <option value={25}>25 แถว/หน้า</option>
                <option value={50}>50 แถว/หน้า</option>
                <option value={-1}>ทั้งหมด</option>
              </select>
            </div>
          </div>

          {/* Data Table */}
          <div style={{ overflowX: 'auto', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', textAlign: 'left' }}>
              <thead>
                <tr style={{ background: activeTab === 'before' ? '#fff7ed' : '#f1f5f9', borderBottom: '2px solid #e2e8f0' }}>
                  <th style={{ padding: '10px 12px', color: '#475569', fontWeight: 800, width: '48px' }}>#</th>
                  {activeColumns.map((col) => {
                    const isSorted = sortCol === col;
                    const isPii = piiSet.has(col);
                    return (
                      <th
                        key={col}
                        onClick={() => handleSort(col)}
                        style={{
                          padding: '10px 12px',
                          color: isSorted ? '#0284c7' : '#0f172a',
                          fontWeight: 800,
                          cursor: 'pointer',
                          userSelect: 'none',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                          <span>{col}</span>
                          {isPii && (
                            <span
                              style={{
                                fontSize: '9px',
                                fontWeight: 800,
                                padding: '1px 5px',
                                borderRadius: '4px',
                                background: activeTab === 'before' ? '#fee2e2' : '#dbeafe',
                                color: activeTab === 'before' ? '#b91c1c' : '#1d4ed8'
                              }}
                            >
                              {activeTab === 'before' ? '⚠️ PII' : '🔒 Masked'}
                            </span>
                          )}
                          <ArrowUpDown size={11} color={isSorted ? '#0284c7' : '#94a3b8'} />
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {pagedRows.length === 0 ? (
                  <tr>
                    <td colSpan={activeColumns.length + 1} style={{ padding: '28px', textAlign: 'center', color: '#64748b' }}>
                      {searchQuery.trim() ? `ไม่พบข้อมูลที่ตรงกับ "${searchQuery}"` : 'ยังไม่มีแถวข้อมูลในตารางนี้ (0 แถว)'}
                    </td>
                  </tr>
                ) : (
                  pagedRows.map(({ row, origIdx }, idx) => {
                    const isTotal = activeTab === 'before' && totalRowSet.has(origIdx);
                    const isDup = activeTab === 'before' && dupRowSet.has(origIdx);
                    const rowBg = isTotal
                      ? '#fef3c7'
                      : isDup
                        ? '#ffe4e6'
                        : idx % 2 === 0
                          ? '#ffffff'
                          : '#fcfcfd';

                    return (
                      <tr key={`${origIdx}_${idx}`} style={{ borderBottom: '1px solid #f1f5f9', background: rowBg }}>
                        <td style={{ padding: '8px 12px', color: '#64748b', fontSize: '11px', fontWeight: 700, whiteSpace: 'nowrap' }}>
                          {origIdx + 1}
                          {isTotal && <span style={{ marginLeft: '4px', color: '#92400e', fontSize: '9px' }}>[Total]</span>}
                          {isDup && <span style={{ marginLeft: '4px', color: '#be123c', fontSize: '9px' }}>[ซ้ำ]</span>}
                        </td>
                        {activeColumns.map((col) => {
                          const val = row[col];
                          const dirtyReason = activeTab === 'before' ? report.rawIssues.dirtyCellKeys[`${origIdx}::${col}`] : undefined;
                          const isEmpty = val === null || val === undefined || String(val).trim() === '';
                          const isPiiCol = piiSet.has(col);
                          return (
                            <td
                              key={col}
                              title={dirtyReason || undefined}
                              style={{
                                padding: '8px 12px',
                                color: isTotal ? '#92400e' : isDup ? '#9f1239' : '#1e293b',
                                fontWeight: isTotal ? 800 : 400,
                                whiteSpace: 'nowrap',
                                background:
                                  activeTab === 'before' && !isTotal && !isDup
                                    ? isPiiCol
                                      ? '#fef2f2'
                                      : dirtyReason
                                        ? '#ffedd5'
                                        : undefined
                                    : undefined
                              }}
                            >
                              {isEmpty ? (
                                <span style={{ color: '#dc2626', background: '#fee2e2', padding: '1px 5px', borderRadius: '4px', fontSize: '10px', fontWeight: 700 }}>
                                  [ว่าง]
                                </span>
                              ) : typeof val === 'number' ? (
                                val.toLocaleString()
                              ) : (
                                String(val)
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px', fontSize: '12px', color: '#64748b' }}>
              <span>
                หน้า <strong>{safePage}</strong> / {totalPages}
              </span>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage(Math.max(1, safePage - 1))}
                  style={{
                    padding: '5px 10px',
                    borderRadius: '7px',
                    border: '1px solid #cbd5e1',
                    background: safePage <= 1 ? '#f1f5f9' : '#ffffff',
                    color: '#334155',
                    cursor: safePage <= 1 ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '3px',
                    fontSize: '12px'
                  }}
                >
                  <ChevronLeft size={13} />
                  ก่อนหน้า
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage(Math.min(totalPages, safePage + 1))}
                  style={{
                    padding: '5px 10px',
                    borderRadius: '7px',
                    border: '1px solid #cbd5e1',
                    background: safePage >= totalPages ? '#f1f5f9' : '#ffffff',
                    color: '#334155',
                    cursor: safePage >= totalPages ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '3px',
                    fontSize: '12px'
                  }}
                >
                  ถัดไป
                  <ChevronRight size={13} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =================================================================
          2B. VIEW COMPARE: SIDE-BY-SIDE BEFORE VS AFTER COMPARISON
      ================================================================= */}
      {activeTab === 'compare' && (
        <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Diff KPI Summary Strip */}
          <div
            style={{
              padding: '12px 14px',
              borderRadius: '11px',
              background: 'linear-gradient(135deg, #f5f3ff 0%, #f0fdf4 100%)',
              border: '1.5px solid #c4b5fd',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '10px'
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div style={{ fontSize: '13px', fontWeight: 800, color: '#4c1d95', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Columns2 size={15} color="#7c3aed" />
                <span>เปรียบเทียบข้อมูลต้นทางดิบ (ซ้าย) vs ข้อมูลหลังเตรียม 6 ขั้นตอน (ขวา)</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', fontSize: '11px' }}>
                <span style={{ background: '#fee2e2', color: '#991b1b', padding: '2px 8px', borderRadius: '6px', fontWeight: 700 }}>
                  ดิบ: {report.reconciliation.rawRowCount} แถว
                </span>
                <span style={{ background: '#d1fae5', color: '#065f46', padding: '2px 8px', borderRadius: '6px', fontWeight: 700 }}>
                  พร้อมใช้: {report.reconciliation.cleanRowCount} แถว
                </span>
                <span style={{ background: '#ffe4e6', color: '#be123c', padding: '2px 8px', borderRadius: '6px', fontWeight: 700 }}>
                  ลบซ้ำ: {report.reconciliation.duplicateRowsRemoved} แถว
                </span>
                <span style={{ background: '#fef3c7', color: '#92400e', padding: '2px 8px', borderRadius: '6px', fontWeight: 700 }}>
                  ตัด Total: {report.reconciliation.totalSummaryRowsRemoved} แถว
                </span>
                <span style={{ background: '#e0f2fe', color: '#0369a1', padding: '2px 8px', borderRadius: '6px', fontWeight: 700 }}>
                  ปรับจังหวัด: {report.healthMetrics.normalizedProvincesCount}
                </span>
                <span style={{ background: '#ede9fe', color: '#6d28d9', padding: '2px 8px', borderRadius: '6px', fontWeight: 700 }}>
                  ปรับปี พ.ศ.: {report.healthMetrics.yearConvertedCount}
                </span>
                <span style={{ background: '#dbeafe', color: '#1d4ed8', padding: '2px 8px', borderRadius: '6px', fontWeight: 700 }}>
                  Mask PII: {report.rawIssues.piiColumns.length} คอลัมน์
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <div style={{ position: 'relative' }}>
                <Search size={13} color="#94a3b8" style={{ position: 'absolute', left: '9px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="กรองทั้ง 2 ฝั่งพร้อมกัน..."
                  style={{
                    padding: '5px 10px 5px 27px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '12px',
                    width: '190px',
                    background: '#ffffff'
                  }}
                />
              </div>
            </div>
          </div>

          {/* Side-by-Side Dual Table Grid */}
          {(() => {
            const q = searchQuery.trim().toLowerCase();
            const rawFiltered = report.rawRows
              .map((row, origIdx) => ({ row, origIdx }))
              .filter(({ row }) =>
                !q || Object.values(row).some((v) => v !== null && v !== undefined && String(v).toLowerCase().includes(q))
              );
            const cleanFiltered = report.cleansedRows
              .map((row, origIdx) => ({ row, origIdx }))
              .filter(({ row }) =>
                !q || Object.values(row).some((v) => v !== null && v !== undefined && String(v).toLowerCase().includes(q))
              );

            const cmpPageSize = 10;
            const cmpTotalPages = Math.max(1, Math.ceil(Math.max(rawFiltered.length, cleanFiltered.length) / cmpPageSize));
            const cmpPage = Math.min(Math.max(currentPage, 1), cmpTotalPages);
            const rawSlice = rawFiltered.slice((cmpPage - 1) * cmpPageSize, cmpPage * cmpPageSize);
            const cleanSlice = cleanFiltered.slice((cmpPage - 1) * cmpPageSize, cmpPage * cmpPageSize);

            return (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: '14px' }}>
                  {/* LEFT: BEFORE CLEANSING (RAW SOURCE) */}
                  <div style={{ border: '1.5px solid #fecaca', borderRadius: '12px', overflow: 'hidden', background: '#ffffff' }}>
                    <div
                      style={{
                        background: '#fef2f2',
                        padding: '9px 12px',
                        borderBottom: '1px solid #fecaca',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '6px'
                      }}
                    >
                      <span style={{ fontSize: '12px', fontWeight: 800, color: '#991b1b' }}>
                        🔴 ก่อนเตรียมข้อมูล — {report.rawCsvFileName} ({rawFiltered.length} แถว)
                      </span>
                      <div style={{ display: 'flex', gap: '4px' }}>
                        <button
                          type="button"
                          onClick={() => downloadRowsAsCsv(report.rawRows, report.rawCsvFileName)}
                          style={{ padding: '3px 7px', borderRadius: '6px', border: '1px solid #fca5a5', background: '#ffffff', color: '#991b1b', fontSize: '10px', fontWeight: 700, cursor: 'pointer' }}
                        >
                          .CSV
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadRowsAsXlsx(report.rawRows, report.rawXlsxFileName, 'Raw_Source')}
                          style={{ padding: '3px 7px', borderRadius: '6px', border: '1px solid #fca5a5', background: '#ffffff', color: '#991b1b', fontSize: '10px', fontWeight: 700, cursor: 'pointer' }}
                        >
                          .XLSX
                        </button>
                      </div>
                    </div>

                    <div style={{ overflowX: 'auto', maxHeight: '340px' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px', textAlign: 'left' }}>
                        <thead>
                          <tr style={{ background: '#fff7ed', borderBottom: '1.5px solid #fed7aa', position: 'sticky', top: 0, zIndex: 1 }}>
                            <th style={{ padding: '7px 9px', color: '#9a3412', fontWeight: 800 }}>#</th>
                            {report.rawColumns.map((col) => (
                              <th key={col} style={{ padding: '7px 9px', color: '#0f172a', fontWeight: 800, whiteSpace: 'nowrap' }}>
                                {col}
                                {piiSet.has(col) && (
                                  <span style={{ marginLeft: '4px', fontSize: '9px', background: '#fee2e2', color: '#b91c1c', padding: '1px 4px', borderRadius: '3px' }}>
                                    PII
                                  </span>
                                )}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {rawSlice.map(({ row, origIdx }, idx) => {
                            const isTotal = totalRowSet.has(origIdx);
                            const isDup = dupRowSet.has(origIdx);
                            const rowBg = isTotal ? '#fef3c7' : isDup ? '#ffe4e6' : idx % 2 === 0 ? '#ffffff' : '#fafafa';
                            return (
                              <tr key={`${origIdx}_${idx}`} style={{ borderBottom: '1px solid #f1f5f9', background: rowBg }}>
                                <td style={{ padding: '6px 9px', color: '#64748b', fontWeight: 700, whiteSpace: 'nowrap' }}>
                                  {origIdx + 1}
                                  {isTotal && <span style={{ marginLeft: '3px', color: '#92400e', fontSize: '9px' }}>[Total]</span>}
                                  {isDup && <span style={{ marginLeft: '3px', color: '#be123c', fontSize: '9px' }}>[ซ้ำ]</span>}
                                </td>
                                {report.rawColumns.map((col) => {
                                  const val = row[col];
                                  const dirty = report.rawIssues.dirtyCellKeys[`${origIdx}::${col}`];
                                  const isEmpty = val === null || val === undefined || String(val).trim() === '';
                                  return (
                                    <td
                                      key={col}
                                      title={dirty || undefined}
                                      style={{
                                        padding: '6px 9px',
                                        whiteSpace: 'nowrap',
                                        background: !isTotal && !isDup ? (piiSet.has(col) ? '#fef2f2' : dirty ? '#ffedd5' : undefined) : undefined,
                                        color: isTotal ? '#92400e' : isDup ? '#9f1239' : '#334155'
                                      }}
                                    >
                                      {isEmpty ? (
                                        <span style={{ color: '#dc2626', background: '#fee2e2', padding: '1px 4px', borderRadius: '3px', fontSize: '10px' }}>[ว่าง]</span>
                                      ) : typeof val === 'number' ? (
                                        val.toLocaleString()
                                      ) : (
                                        String(val)
                                      )}
                                    </td>
                                  );
                                })}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* RIGHT: AFTER CLEANSING (READY-TO-USE) */}
                  <div style={{ border: '1.5px solid #86efac', borderRadius: '12px', overflow: 'hidden', background: '#ffffff' }}>
                    <div
                      style={{
                        background: '#ecfdf5',
                        padding: '9px 12px',
                        borderBottom: '1px solid #a7f3d0',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '6px'
                      }}
                    >
                      <span style={{ fontSize: '12px', fontWeight: 800, color: '#065f46' }}>
                        🟢 หลังเตรียมข้อมูล — {report.cleanCsvFileName} ({cleanFiltered.length} แถว)
                      </span>
                      <div style={{ display: 'flex', gap: '4px' }}>
                        <button
                          type="button"
                          onClick={() => downloadRowsAsCsv(report.cleansedRows, report.cleanCsvFileName)}
                          style={{ padding: '3px 7px', borderRadius: '6px', border: '1px solid #6ee7b7', background: '#ffffff', color: '#065f46', fontSize: '10px', fontWeight: 700, cursor: 'pointer' }}
                        >
                          .CSV
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadRowsAsXlsx(report.cleansedRows, report.cleanXlsxFileName, 'Cleansed_Master')}
                          style={{ padding: '3px 7px', borderRadius: '6px', border: '1px solid #6ee7b7', background: '#ffffff', color: '#065f46', fontSize: '10px', fontWeight: 700, cursor: 'pointer' }}
                        >
                          .XLSX
                        </button>
                      </div>
                    </div>

                    <div style={{ overflowX: 'auto', maxHeight: '340px' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px', textAlign: 'left' }}>
                        <thead>
                          <tr style={{ background: '#f0fdf4', borderBottom: '1.5px solid #bbf7d0', position: 'sticky', top: 0, zIndex: 1 }}>
                            <th style={{ padding: '7px 9px', color: '#065f46', fontWeight: 800 }}>#</th>
                            {report.cleansedColumns.map((col) => (
                              <th key={col} style={{ padding: '7px 9px', color: '#065f46', fontWeight: 800, whiteSpace: 'nowrap' }}>
                                {col}
                                {piiSet.has(col) && (
                                  <span style={{ marginLeft: '4px', fontSize: '9px', background: '#dbeafe', color: '#1d4ed8', padding: '1px 4px', borderRadius: '3px' }}>
                                    🔒
                                  </span>
                                )}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {cleanSlice.map(({ row, origIdx }, idx) => (
                            <tr key={`${origIdx}_${idx}`} style={{ borderBottom: '1px solid #f1f5f9', background: idx % 2 === 0 ? '#ffffff' : '#f0fdf4' }}>
                              <td style={{ padding: '6px 9px', color: '#059669', fontWeight: 700 }}>{origIdx + 1}</td>
                              {report.cleansedColumns.map((col) => {
                                const val = row[col];
                                return (
                                  <td key={col} style={{ padding: '6px 9px', whiteSpace: 'nowrap', color: '#0f172a' }}>
                                    {val === null || val === undefined ? '-' : typeof val === 'number' ? val.toLocaleString() : String(val)}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

                {cmpTotalPages > 1 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', color: '#64748b' }}>
                    <span>หน้าเปรียบเทียบ <strong>{cmpPage}</strong> / {cmpTotalPages}</span>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        disabled={cmpPage <= 1}
                        onClick={() => setCurrentPage(Math.max(1, cmpPage - 1))}
                        style={{ padding: '5px 10px', borderRadius: '7px', border: '1px solid #cbd5e1', background: cmpPage <= 1 ? '#f1f5f9' : '#ffffff', cursor: cmpPage <= 1 ? 'not-allowed' : 'pointer', fontSize: '12px' }}
                      >
                        ◀ ก่อนหน้า
                      </button>
                      <button
                        type="button"
                        disabled={cmpPage >= cmpTotalPages}
                        onClick={() => setCurrentPage(Math.min(cmpTotalPages, cmpPage + 1))}
                        style={{ padding: '5px 10px', borderRadius: '7px', border: '1px solid #cbd5e1', background: cmpPage >= cmpTotalPages ? '#f1f5f9' : '#ffffff', cursor: cmpPage >= cmpTotalPages ? 'not-allowed' : 'pointer', fontSize: '12px' }}
                      >
                        ถัดไป ▶
                      </button>
                    </div>
                  </div>
                )}
              </>
            );
          })()}
        </div>
      )}

      {/* =================================================================
          3. VIEW C: 6-STEP SUMMARY & RECONCILIATION OVERVIEW
      ================================================================= */}
      {activeTab === 'summary' && (
        <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {/* Reconciliation KPI Strip (Step 6 Sign-off) */}
          <div
            style={{
              padding: '14px 16px',
              borderRadius: '12px',
              background: report.reconciliation.passed ? '#f0fdf4' : '#fffbeb',
              border: report.reconciliation.passed ? '1.5px solid #86efac' : '1.5px solid #fde68a',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px'
            }}
          >
            <div>
              <div style={{ fontSize: '13px', fontWeight: 800, color: report.reconciliation.passed ? '#065f46' : '#92400e', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <ShieldCheck size={16} />
                <span>ผลการตรวจสอบและกระทบยอด (Step 6 Reconciliation & Sign-off): {report.reconciliation.passed ? 'ผ่าน 100% — Ready-to-Use' : 'ต้องตรวจสอบเพิ่มเติม'}</span>
              </div>
              <div style={{ fontSize: '12px', color: '#475569', marginTop: '4px' }}>
                ต้นฉบับ <strong>{report.reconciliation.rawRowCount}</strong> แถว − ลบซ้ำ <strong>{report.reconciliation.duplicateRowsRemoved}</strong> แถว − ตัดแถวผลรวม (Total) <strong>{report.reconciliation.totalSummaryRowsRemoved}</strong> แถว = <strong>{report.reconciliation.cleanRowCount}</strong> แถวพร้อมใช้ • เวอร์ชัน <code>{report.cleanCsvFileName}</code>
              </div>
            </div>
          </div>

          {/* 6-Step Overview Interactive Rows (Title | Task Bar | 2 Expandable Icon Sub-Buttons: Actions & Detailed Output) */}
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '8px',
                marginBottom: '10px'
              }}
            >
              <h5 style={{ margin: 0, fontSize: '14px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Layers size={15} color="#0284c7" />
                <span>สรุปผลการเตรียมข้อมูลครบทั้ง 6 ขั้นตอน (สิ่งที่ดำเนินการ → ผลลัพธ์ที่ได้)</span>
              </h5>

              {Object.keys(openStepPanels).length > 0 && (
                <button
                  type="button"
                  onClick={() => setOpenStepPanels({})}
                  style={{
                    padding: '4px 10px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    color: '#475569',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  <ChevronUp size={13} />
                  <span>พับทั้งหมด</span>
                </button>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {report.steps.map((s) => {
                const activePanel = openStepPanels[s.stepNumber];
                const isActionsOpen = activePanel === 'actions';
                const isOutputOpen = activePanel === 'output';
                const changeList = s.changeDetails || [];
                const isExpandedAll = Boolean(expandedAllOutputSteps[s.stepNumber]);
                const visibleChanges = isExpandedAll ? changeList : changeList.slice(0, 20);

                return (
                  <div
                    key={s.stepNumber}
                    style={{
                      borderRadius: '11px',
                      border: activePanel ? '1.5px solid #93c5fd' : '1px solid #e2e8f0',
                      background: '#ffffff',
                      overflow: 'hidden',
                      boxShadow: activePanel ? '0 3px 12px rgba(2, 132, 199, 0.08)' : '0 1px 2px rgba(15, 23, 42, 0.02)',
                      transition: 'all 0.16s ease'
                    }}
                  >
                    {/* Main Row: Fixed 3-Column Grid (Left Title | Middle Task Bar | Right Equal-Width 2 Icon Sub-Buttons) */}
                    <div
                      style={{
                        padding: '10px 14px',
                        display: 'grid',
                        gridTemplateColumns: 'minmax(220px, 1fr) 220px 248px',
                        alignItems: 'center',
                        gap: '16px',
                        overflowX: 'auto'
                      }}
                    >
                      {/* Left: Step Title */}
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a', lineHeight: 1.35 }}>
                          {s.title}
                        </div>
                        <div style={{ fontSize: '10px', color: '#64748b', marginTop: '2px' }}>
                          {s.englishTitle}
                        </div>
                      </div>

                      {/* Middle: Task Bar (Fixed Column — Aligned Pixel-for-Pixel Across All 6 Steps) */}
                      <div
                        style={{
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px'
                        }}
                      >
                        <div
                          style={{
                            flex: 1,
                            height: '8px',
                            borderRadius: '999px',
                            background: '#e2e8f0',
                            overflow: 'hidden'
                          }}
                          title={`ความคืบหน้าขั้นตอนที่ ${s.stepNumber}: ${s.progressPercent}%`}
                        >
                          <div
                            style={{
                              width: `${s.progressPercent}%`,
                              height: '100%',
                              borderRadius: '999px',
                              background: 'linear-gradient(90deg, #10b981 0%, #059669 100%)',
                              transition: 'width 0.25s ease'
                            }}
                          />
                        </div>
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 800,
                            color: '#059669',
                            background: '#ecfdf5',
                            border: '1px solid #a7f3d0',
                            padding: '1px 7px',
                            borderRadius: '999px',
                            minWidth: '46px',
                            textAlign: 'center',
                            boxSizing: 'border-box',
                            flexShrink: 0
                          }}
                        >
                          {s.progressPercent}%
                        </span>
                      </div>

                      {/* Right: 2 Equal-Width Expandable Icon Sub-Buttons (Actions & Detailed Output) */}
                      <div
                        style={{
                          width: '100%',
                          display: 'grid',
                          gridTemplateColumns: '1fr 1fr',
                          gap: '8px',
                          alignItems: 'center'
                        }}
                      >
                        <button
                          type="button"
                          aria-expanded={isActionsOpen}
                          title="ดูรายละเอียด สิ่งที่ได้ดำเนินการในชุดข้อมูลนี้"
                          onClick={() => toggleStepDetailPanel(s.stepNumber, 'actions')}
                          style={{
                            width: '100%',
                            padding: '5px 9px',
                            borderRadius: '8px',
                            border: isActionsOpen ? '1.5px solid #4f46e5' : '1px solid #c7d2fe',
                            background: isActionsOpen ? '#4f46e5' : '#eef2ff',
                            color: isActionsOpen ? '#ffffff' : '#4338ca',
                            fontSize: '11px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '4px',
                            boxSizing: 'border-box',
                            transition: 'all 0.14s ease'
                          }}
                        >
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', minWidth: 0 }}>
                            <Settings2 size={13} style={{ flexShrink: 0 }} />
                            <span>ดำเนินการ</span>
                          </span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', flexShrink: 0 }}>
                            <span
                              style={{
                                fontSize: '10px',
                                fontWeight: 800,
                                padding: '0 5px',
                                borderRadius: '999px',
                                background: isActionsOpen ? 'rgba(255,255,255,0.22)' : '#e0e7ff',
                                color: isActionsOpen ? '#ffffff' : '#3730a3'
                              }}
                            >
                              {s.actionsPerformed.length}
                            </span>
                            {isActionsOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                          </span>
                        </button>

                        <button
                          type="button"
                          aria-expanded={isOutputOpen}
                          title="ดูรายละเอียด ผลลัพธ์ที่ได้ (ระบุแถว คอลัมน์ และค่าเดิม → ค่าใหม่)"
                          onClick={() => toggleStepDetailPanel(s.stepNumber, 'output')}
                          style={{
                            width: '100%',
                            padding: '5px 9px',
                            borderRadius: '8px',
                            border: isOutputOpen ? '1.5px solid #059669' : '1px solid #a7f3d0',
                            background: isOutputOpen ? '#059669' : '#ecfdf5',
                            color: isOutputOpen ? '#ffffff' : '#047857',
                            fontSize: '11px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '4px',
                            boxSizing: 'border-box',
                            transition: 'all 0.14s ease'
                          }}
                        >
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', minWidth: 0 }}>
                            <CheckCircle2 size={13} style={{ flexShrink: 0 }} />
                            <span>ผลลัพธ์</span>
                          </span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', flexShrink: 0 }}>
                            <span
                              style={{
                                fontSize: '10px',
                                fontWeight: 800,
                                padding: '0 5px',
                                borderRadius: '999px',
                                background: isOutputOpen ? 'rgba(255,255,255,0.22)' : '#d1fae5',
                                color: isOutputOpen ? '#ffffff' : '#065f46'
                              }}
                            >
                              {changeList.length}
                            </span>
                            {isOutputOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                          </span>
                        </button>
                      </div>
                    </div>

                    {/* Inline Expandable Detail Box Directly Below the Row */}
                    {activePanel && (
                      <div
                        style={{
                          padding: '12px 16px',
                          borderTop: '1px solid #e2e8f0',
                          borderLeft: activePanel === 'actions' ? '4px solid #4f46e5' : '4px solid #059669',
                          background: activePanel === 'actions' ? '#eef2ff' : '#ecfdf5',
                          fontSize: '12px'
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '8px',
                            marginBottom: '8px'
                          }}
                        >
                          <div
                            style={{
                              fontWeight: 800,
                              fontSize: '12px',
                              color: activePanel === 'actions' ? '#3730a3' : '#065f46',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px'
                            }}
                          >
                            {activePanel === 'actions' && (
                              <>
                                <Settings2 size={14} />
                                <span>สิ่งที่ได้ดำเนินการในชุดข้อมูลนี้ ({s.actionsPerformed.length} รายการ)</span>
                              </>
                            )}
                            {activePanel === 'output' && (
                              <>
                                <CheckCircle2 size={14} />
                                <span>ผลลัพธ์ที่ได้และรายการปรับแก้ละเอียดระดับแถว / คอลัมน์</span>
                              </>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => toggleStepDetailPanel(s.stepNumber, activePanel)}
                            style={{
                              background: '#ffffff',
                              border: '1px solid #cbd5e1',
                              borderRadius: '6px',
                              padding: '2px 7px',
                              fontSize: '11px',
                              fontWeight: 700,
                              color: '#475569',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px'
                            }}
                            title="ปิดรายละเอียดนี้"
                          >
                            <X size={11} />
                            <span>ซ่อน</span>
                          </button>
                        </div>

                        {activePanel === 'actions' && (
                          <div style={{ color: '#1e293b', lineHeight: 1.55 }}>
                            {s.actionsPerformed.map((act, aIdx) => (
                              <div key={aIdx} style={{ marginBottom: aIdx < s.actionsPerformed.length - 1 ? '4px' : 0 }}>
                                • {act}
                              </div>
                            ))}
                          </div>
                        )}

                        {activePanel === 'output' && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            {/* Summary headline */}
                            <div
                              style={{
                                padding: '8px 11px',
                                borderRadius: '8px',
                                background: '#ffffff',
                                border: '1px solid #a7f3d0',
                                color: '#065f46',
                                fontWeight: 700,
                                lineHeight: 1.5
                              }}
                            >
                              ✅ {s.outputLabel}
                            </div>

                            {changeList.length === 0 ? (
                              <div
                                style={{
                                  padding: '10px 12px',
                                  borderRadius: '8px',
                                  background: '#ffffff',
                                  border: '1px dashed #86efac',
                                  color: '#047857',
                                  fontSize: '12px'
                                }}
                              >
                                ตรวจสอบครบทุกแถว ({report.reconciliation.rawRowCount} แถว) และทุกคอลัมน์ ({report.reconciliation.cleanColCount} คอลัมน์) แล้ว — ไม่พบจุดผิดปกติที่ต้องปรับแก้เพิ่มเติมในขั้นตอนนี้
                              </div>
                            ) : (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                <div
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    flexWrap: 'wrap',
                                    gap: '8px',
                                    fontSize: '11px',
                                    color: '#065f46',
                                    fontWeight: 700
                                  }}
                                >
                                  <span>
                                    พบรายการปรับแก้/ตรวจสอบจริงทั้งหมด {changeList.length.toLocaleString()} รายการ
                                    {changeList.length > 20 && !isExpandedAll ? ' (แสดง 20 รายการแรก)' : ''}
                                  </span>
                                  {changeList.length > 20 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedAllOutputSteps((prev) => ({
                                          ...prev,
                                          [s.stepNumber]: !prev[s.stepNumber]
                                        }))
                                      }
                                      style={{
                                        padding: '3px 9px',
                                        borderRadius: '6px',
                                        border: '1px solid #6ee7b7',
                                        background: '#ffffff',
                                        color: '#047857',
                                        fontSize: '11px',
                                        fontWeight: 800,
                                        cursor: 'pointer'
                                      }}
                                    >
                                      {isExpandedAll
                                        ? 'ย่อเหลือ 20 รายการ'
                                        : `ดูทั้งหมด (${changeList.length.toLocaleString()} รายการ)`}
                                    </button>
                                  )}
                                </div>

                                <div
                                  style={{
                                    overflowX: 'auto',
                                    maxHeight: '280px',
                                    overflowY: 'auto',
                                    borderRadius: '9px',
                                    border: '1px solid #a7f3d0',
                                    background: '#ffffff'
                                  }}
                                >
                                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px', textAlign: 'left' }}>
                                    <thead>
                                      <tr style={{ background: '#f0fdf4', borderBottom: '1.5px solid #bbf7d0', position: 'sticky', top: 0, zIndex: 1 }}>
                                        <th style={{ padding: '7px 10px', fontWeight: 800, color: '#065f46', whiteSpace: 'nowrap' }}>แถว (Row)</th>
                                        <th style={{ padding: '7px 10px', fontWeight: 800, color: '#065f46', whiteSpace: 'nowrap' }}>คอลัมน์ (Column)</th>
                                        <th style={{ padding: '7px 10px', fontWeight: 800, color: '#065f46', whiteSpace: 'nowrap' }}>สิ่งที่ปรับแก้</th>
                                        <th style={{ padding: '7px 10px', fontWeight: 800, color: '#065f46' }}>ค่าเดิม → ค่าใหม่</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {visibleChanges.map((item, cIdx) => {
                                        const sevBg =
                                          item.severity === 'remove'
                                            ? '#fef2f2'
                                            : item.severity === 'security'
                                              ? '#eff6ff'
                                              : item.severity === 'fix'
                                                ? '#fffbeb'
                                                : '#f0fdf4';
                                        const sevColor =
                                          item.severity === 'remove'
                                            ? '#b91c1c'
                                            : item.severity === 'security'
                                              ? '#1d4ed8'
                                              : item.severity === 'fix'
                                                ? '#b45309'
                                                : '#047857';
                                        const sevBorder =
                                          item.severity === 'remove'
                                            ? '#fecaca'
                                            : item.severity === 'security'
                                              ? '#bfdbfe'
                                              : item.severity === 'fix'
                                                ? '#fde68a'
                                                : '#bbf7d0';

                                        return (
                                          <tr
                                            key={`${s.stepNumber}_${cIdx}`}
                                            style={{
                                              borderBottom: '1px solid #f1f5f9',
                                              background: cIdx % 2 === 0 ? '#ffffff' : '#f8fafc',
                                              verticalAlign: 'top'
                                            }}
                                          >
                                            <td style={{ padding: '7px 10px', fontWeight: 800, color: '#0f172a', whiteSpace: 'nowrap' }}>
                                              {item.rowLabel}
                                            </td>
                                            <td style={{ padding: '7px 10px', fontWeight: 700, color: '#1e3a8a' }}>
                                              {item.columnName}
                                            </td>
                                            <td style={{ padding: '7px 10px', whiteSpace: 'nowrap' }}>
                                              <span
                                                style={{
                                                  display: 'inline-block',
                                                  padding: '2px 7px',
                                                  borderRadius: '6px',
                                                  fontSize: '10px',
                                                  fontWeight: 800,
                                                  background: sevBg,
                                                  color: sevColor,
                                                  border: `1px solid ${sevBorder}`
                                                }}
                                              >
                                                {item.changeType}
                                              </span>
                                            </td>
                                            <td style={{ padding: '7px 10px', color: '#334155', lineHeight: 1.45 }}>
                                              <span style={{ color: '#64748b' }}>{item.beforeValue}</span>
                                              <span style={{ margin: '0 6px', color: '#059669', fontWeight: 800 }}>→</span>
                                              <span style={{ color: '#065f46', fontWeight: 700 }}>{item.afterValue}</span>
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
