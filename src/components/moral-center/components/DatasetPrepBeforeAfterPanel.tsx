import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Search,
  Download,
  FileSpreadsheet,
  FileText,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  UploadCloud,
  RefreshCw,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Layers,
  Terminal,
  BookOpen,
  RotateCcw,
  Lock,
  Columns2
} from 'lucide-react';
import { fetchUnifiedTableData, type UnifiedTableDataResult } from '../data/centralDatasetPoolService';
import {
  buildDatasetSixStepReport,
  saveRawSourceOverride,
  clearRawSourceOverride,
  loadRawSourceOverride,
  downloadRowsAsCsv,
  downloadRowsAsXlsx,
  downloadPrepLogFile,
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

  const rawOverrideInputRef = useRef<HTMLInputElement | null>(null);

  // Sync active tab when parent triggers a specific tab (e.g. clicking 'ก่อนเตรียมข้อมูล' vs 'หลังเตรียมข้อมูล' on the dataset card)
  useEffect(() => {
    setActiveTab(initialTab);
    setCurrentPage(1);
    setSortCol(null);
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
          1. TOP SUB-MENU BUTTONS: ก่อนเตรียมข้อมูล | หลังเตรียมข้อมูล | สรุป 6 ขั้นตอน
      ================================================================= */}
      <div
        style={{
          padding: '12px 16px',
          background: headerGradient,
          borderBottom: '1px solid #e2e8f0',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px'
        }}
      >
        <div
          style={{
            display: 'flex',
            background: '#e2e8f0',
            padding: '4px',
            borderRadius: '11px',
            gap: '4px',
            flexWrap: 'wrap'
          }}
        >
          <button
            type="button"
            onClick={() => {
              setActiveTab('before');
              setCurrentPage(1);
              setSortCol(null);
            }}
            style={{
              padding: '7px 13px',
              borderRadius: '8px',
              border: 'none',
              background: activeTab === 'before' ? '#ffffff' : 'transparent',
              color: activeTab === 'before' ? '#dc2626' : '#475569',
              fontWeight: 800,
              fontSize: '12px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: activeTab === 'before' ? '0 2px 6px rgba(0,0,0,0.08)' : 'none'
            }}
          >
            <AlertTriangle size={13} color={activeTab === 'before' ? '#dc2626' : '#d97706'} />
            <span>ก่อนการเตรียมข้อมูล (Raw .csv/.xlsx)</span>
            <span
              style={{
                fontSize: '10px',
                padding: '1px 6px',
                borderRadius: '8px',
                background: activeTab === 'before' ? '#fee2e2' : '#cbd5e1',
                color: activeTab === 'before' ? '#b91c1c' : '#334155'
              }}
            >
              {report.reconciliation.rawRowCount} แถว
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('after');
              setCurrentPage(1);
              setSortCol(null);
            }}
            style={{
              padding: '7px 13px',
              borderRadius: '8px',
              border: 'none',
              background: activeTab === 'after' ? '#ffffff' : 'transparent',
              color: activeTab === 'after' ? '#059669' : '#475569',
              fontWeight: 800,
              fontSize: '12px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: activeTab === 'after' ? '0 2px 6px rgba(0,0,0,0.08)' : 'none'
            }}
          >
            <CheckCircle2 size={13} color="#059669" />
            <span>หลังการเตรียมข้อมูล (Ready-to-Use)</span>
            <span
              style={{
                fontSize: '10px',
                padding: '1px 6px',
                borderRadius: '8px',
                background: activeTab === 'after' ? '#d1fae5' : '#cbd5e1',
                color: activeTab === 'after' ? '#065f46' : '#334155'
              }}
            >
              {report.reconciliation.cleanRowCount} แถว
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('compare');
              setCurrentPage(1);
            }}
            style={{
              padding: '7px 13px',
              borderRadius: '8px',
              border: 'none',
              background: activeTab === 'compare' ? '#ffffff' : 'transparent',
              color: activeTab === 'compare' ? '#7c3aed' : '#475569',
              fontWeight: 800,
              fontSize: '12px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: activeTab === 'compare' ? '0 2px 6px rgba(0,0,0,0.08)' : 'none'
            }}
          >
            <Columns2 size={13} color={activeTab === 'compare' ? '#7c3aed' : '#64748b'} />
            <span>เปรียบเทียบก่อน-หลัง</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('summary')}
            style={{
              padding: '7px 13px',
              borderRadius: '8px',
              border: 'none',
              background: activeTab === 'summary' ? '#ffffff' : 'transparent',
              color: activeTab === 'summary' ? '#1d4ed8' : '#475569',
              fontWeight: 800,
              fontSize: '12px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: activeTab === 'summary' ? '0 2px 6px rgba(0,0,0,0.08)' : 'none'
            }}
          >
            <Layers size={13} color={activeTab === 'summary' ? '#1d4ed8' : '#475569'} />
            <span>สรุป 6 ขั้นตอน, Log & Data Dictionary</span>
            <span
              style={{
                fontSize: '10px',
                padding: '1px 6px',
                borderRadius: '8px',
                background: activeTab === 'summary' ? '#dbeafe' : '#cbd5e1',
                color: activeTab === 'summary' ? '#1e40af' : '#334155'
              }}
            >
              6/6
            </span>
          </button>
        </div>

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
              <button
                type="button"
                onClick={() => downloadPrepLogFile(report)}
                style={{
                  padding: '6px 10px',
                  borderRadius: '8px',
                  border: '1px solid #93c5fd',
                  background: '#eff6ff',
                  color: '#1d4ed8',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <FileText size={12} />
                <span>Log (.log)</span>
              </button>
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
          3. VIEW C: 6-STEP SUMMARY TABLE, RECONCILIATION, LOG FILE & DATA DICTIONARY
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

            <button
              type="button"
              onClick={() => downloadPrepLogFile(report)}
              style={{
                padding: '7px 14px',
                borderRadius: '9px',
                border: '1px solid #93c5fd',
                background: '#eff6ff',
                color: '#1d4ed8',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <FileText size={13} />
              <span>ดาวน์โหลด Log File (.log)</span>
            </button>
          </div>

          {/* 6-Step Overview Table (Input -> Actions Performed -> Output) */}
          <div>
            <h5 style={{ margin: '0 0 10px 0', fontSize: '14px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Layers size={15} color="#0284c7" />
              <span>สรุปผลการเตรียมข้อมูลครบทั้ง 6 ขั้นตอน (Input → สิ่งที่ดำเนินการจริง → Output)</span>
            </h5>
            <div style={{ overflowX: 'auto', borderRadius: '11px', border: '1px solid #e2e8f0' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', textAlign: 'left' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>
                    <th style={{ padding: '10px 12px', color: '#0f172a', fontWeight: 800, width: '210px' }}>ขั้นตอน</th>
                    <th style={{ padding: '10px 12px', color: '#0f172a', fontWeight: 800, width: '22%' }}>สิ่งที่นำเข้า (Input)</th>
                    <th style={{ padding: '10px 12px', color: '#0f172a', fontWeight: 800 }}>สิ่งที่ได้ดำเนินการในชุดข้อมูลนี้</th>
                    <th style={{ padding: '10px 12px', color: '#0f172a', fontWeight: 800, width: '22%' }}>ผลลัพธ์ที่ได้ (Output)</th>
                  </tr>
                </thead>
                <tbody>
                  {report.steps.map((s) => (
                    <tr key={s.stepNumber} style={{ borderBottom: '1px solid #f1f5f9', verticalAlign: 'top' }}>
                      <td style={{ padding: '10px 12px' }}>
                        <div style={{ fontWeight: 800, color: '#0f172a' }}>{s.title}</div>
                        <div style={{ fontSize: '10px', color: '#64748b', marginTop: '2px' }}>{s.englishTitle}</div>
                        <div style={{ marginTop: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <div style={{ flex: 1, height: '5px', borderRadius: '999px', background: '#e2e8f0', overflow: 'hidden' }}>
                            <div style={{ width: `${s.progressPercent}%`, height: '100%', background: '#10b981' }} />
                          </div>
                          <span style={{ fontSize: '10px', fontWeight: 800, color: '#059669' }}>{s.progressPercent}%</span>
                        </div>
                      </td>
                      <td style={{ padding: '10px 12px', color: '#475569', lineHeight: '1.45' }}>{s.inputLabel}</td>
                      <td style={{ padding: '10px 12px', color: '#1e293b', lineHeight: '1.5' }}>
                        {s.actionsPerformed.map((act, aIdx) => (
                          <div key={aIdx} style={{ marginBottom: aIdx < s.actionsPerformed.length - 1 ? '4px' : 0 }}>
                            • {act}
                          </div>
                        ))}
                      </td>
                      <td style={{ padding: '10px 12px', color: '#065f46', fontWeight: 700, lineHeight: '1.45', background: '#f8fafc' }}>
                        ✅ {s.outputLabel}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Numeric Reconciliation Checks (if numeric columns exist) */}
          {report.reconciliation.numericChecks.length > 0 && (
            <div>
              <h5 style={{ margin: '0 0 8px 0', fontSize: '13px', fontWeight: 800, color: '#0f172a' }}>
                🧮 ตารางกระทบยอดตัวเลขหลัก (Step 6 Numeric Reconciliation: ต้นฉบับสุทธิ vs หลัง Cleansing)
              </h5>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: '10px' }}>
                {report.reconciliation.numericChecks.map((nc) => (
                  <div
                    key={nc.column}
                    style={{
                      padding: '10px 12px',
                      borderRadius: '10px',
                      border: nc.matched ? '1px solid #bbf7d0' : '1px solid #fde68a',
                      background: nc.matched ? '#f0fdf4' : '#fffbeb',
                      fontSize: '12px'
                    }}
                  >
                    <div style={{ fontWeight: 800, color: '#0f172a', marginBottom: '4px' }}>{nc.column}</div>
                    <div style={{ color: '#475569', fontSize: '11px' }}>
                      ยอดต้นฉบับสุทธิ: <strong>{nc.rawEligibleSum.toLocaleString()}</strong>
                    </div>
                    <div style={{ color: '#065f46', fontSize: '11px' }}>
                      ยอดหลังคลีน: <strong>{nc.cleanSum.toLocaleString()}</strong> ({nc.matched ? '✅ ตรงกัน 100%' : `⚠️ ต่าง ${nc.diff}`})
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Execution Log File List */}
          <div>
            <h5 style={{ margin: '0 0 8px 0', fontSize: '13px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Terminal size={14} color="#0f172a" />
              <span>รายการ Log File การดำเนินการแต่ละขั้นตอน ({report.logEntries.length} รายการ)</span>
            </h5>
            <div
              style={{
                background: '#0f172a',
                color: '#e2e8f0',
                borderRadius: '11px',
                padding: '12px 14px',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                fontSize: '11px',
                lineHeight: '1.65',
                maxHeight: '220px',
                overflowY: 'auto'
              }}
            >
              {report.logEntries.map((entry) => {
                const badgeColor =
                  entry.level === 'SUCCESS'
                    ? '#34d399'
                    : entry.level === 'SECURITY'
                      ? '#f472b6'
                      : entry.level === 'WARN'
                        ? '#fbbf24'
                        : '#38bdf8';
                return (
                  <div key={entry.id} style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', borderBottom: '1px solid rgba(148,163,184,0.12)', padding: '3px 0' }}>
                    <span style={{ color: '#94a3b8', flexShrink: 0 }}>[{entry.timestamp}]</span>
                    <span style={{ color: '#cbd5e1', fontWeight: 700, flexShrink: 0 }}>[STEP {entry.stepNumber}/6]</span>
                    <span style={{ color: badgeColor, fontWeight: 800, flexShrink: 0 }}>[{entry.level}]</span>
                    <span style={{ color: '#f8fafc' }}>{entry.message}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Data Dictionary Table (Step 3) */}
          <div>
            <h5 style={{ margin: '0 0 8px 0', fontSize: '13px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <BookOpen size={14} color="#7c3aed" />
              <span>พจนานุกรมข้อมูล (Step 3 Data Dictionary — {report.dataDictionary.length} คอลัมน์)</span>
            </h5>
            <div style={{ overflowX: 'auto', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px', textAlign: 'left' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1.5px solid #e2e8f0' }}>
                    <th style={{ padding: '8px 10px', fontWeight: 800, color: '#0f172a' }}>คอลัมน์</th>
                    <th style={{ padding: '8px 10px', fontWeight: 800, color: '#0f172a' }}>ชนิดข้อมูล (ดิบ → สะอาด)</th>
                    <th style={{ padding: '8px 10px', fontWeight: 800, color: '#0f172a' }}>ค่าว่าง (%)</th>
                    <th style={{ padding: '8px 10px', fontWeight: 800, color: '#0f172a' }}>Min – Max / ตัวอย่าง</th>
                    <th style={{ padding: '8px 10px', fontWeight: 800, color: '#0f172a' }}>หน่วยวัด</th>
                    <th style={{ padding: '8px 10px', fontWeight: 800, color: '#0f172a' }}>ความหมาย / สถานะ PII</th>
                  </tr>
                </thead>
                <tbody>
                  {report.dataDictionary.map((col, idx) => (
                    <tr key={col.columnName} style={{ borderBottom: '1px solid #f1f5f9', background: idx % 2 === 0 ? '#ffffff' : '#fcfcfd' }}>
                      <td style={{ padding: '7px 10px', fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap' }}>
                        {col.columnName}
                        {col.isPii && (
                          <span style={{ marginLeft: '5px', fontSize: '9px', background: '#dbeafe', color: '#1d4ed8', padding: '1px 5px', borderRadius: '4px' }}>
                            🔒 PII Masked
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '7px 10px', color: '#475569', whiteSpace: 'nowrap', fontFamily: 'monospace' }}>
                        {col.rawType} → <strong>{col.cleanType}</strong>
                      </td>
                      <td style={{ padding: '7px 10px', color: col.missingCount > 0 ? '#d97706' : '#059669', fontWeight: 700 }}>
                        {col.missingCount} ({col.missingPct}%)
                      </td>
                      <td style={{ padding: '7px 10px', color: '#334155', whiteSpace: 'nowrap' }}>
                        {col.minValue !== '-' ? `${col.minValue} – ${col.maxValue}` : col.sampleValue}
                      </td>
                      <td style={{ padding: '7px 10px', color: '#475569', whiteSpace: 'nowrap' }}>{col.unit}</td>
                      <td style={{ padding: '7px 10px', color: '#334155' }}>{col.meaning}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
