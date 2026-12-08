import React, { useState, useEffect, useMemo } from 'react';
import {
  Database,
  Search,
  Download,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Table2,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import {
  fetchFullTopicDatasetsFromApi,
  parseNumericValue,
  formatThaiMetricNumber,
  type TopicDatasetForAi
} from '../data/aiDashboardGeneratorService';
import { downloadStructuredJson } from '../utils/jsonExportUtils';

export interface GeneratedTopicDatasetTableViewerProps {
  topicId: string;
  topicTitle: string;
  accentColor?: string;
  builtInTables?: Array<{ id: string; name: string }>;
}

function downloadRowsAsCsv(filename: string, columns: string[], rows: Record<string, any>[]) {
  const escapeCell = (val: any) => {
    const s = val === null || val === undefined ? '' : String(val);
    if (/[",\r\n]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const headerLine = columns.map(escapeCell).join(',');
  const bodyLines = rows.map((r) => columns.map((c) => escapeCell(r?.[c])).join(','));
  const csvContent = '\uFEFF' + [headerLine, ...bodyLines].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename.replace(/[\\/:*?"<>|]/g, '_').slice(0, 80)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const GeneratedTopicDatasetTableViewer: React.FC<GeneratedTopicDatasetTableViewerProps> = ({
  topicId,
  topicTitle,
  accentColor = '#0284c7',
  builtInTables = []
}) => {
  const [datasets, setDatasets] = useState<TopicDatasetForAi[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [activeDatasetId, setActiveDatasetId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [rowsPerPage, setRowsPerPage] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setIsLoading(true);
      try {
        const list = await fetchFullTopicDatasetsFromApi(topicId, builtInTables);
        if (!mounted) return;
        setDatasets(list);
        if (list.length > 0) {
          setActiveDatasetId((prev) => (list.some((d) => d.id === prev) ? prev : list[0].id));
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, [topicId]);

  const activeDataset = useMemo(
    () => datasets.find((d) => d.id === activeDatasetId) || datasets[0] || null,
    [datasets, activeDatasetId]
  );

  const columns = useMemo(() => {
    if (!activeDataset || !Array.isArray(activeDataset.rows) || activeDataset.rows.length === 0) return [];
    const colSet = new Set<string>();
    const scanLimit = Math.min(activeDataset.rows.length, 200);
    for (let i = 0; i < scanLimit; i++) {
      const r = activeDataset.rows[i];
      if (r && typeof r === 'object') {
        for (const k of Object.keys(r)) {
          if (k && !k.startsWith('__')) colSet.add(k);
        }
      }
    }
    return Array.from(colSet);
  }, [activeDataset]);

  const filteredAndSortedRows = useMemo(() => {
    if (!activeDataset?.rows) return [];
    const q = searchQuery.trim().toLowerCase();
    let list = q
      ? activeDataset.rows.filter((r) =>
          columns.some((c) => String(r?.[c] ?? '').toLowerCase().includes(q))
        )
      : [...activeDataset.rows];

    if (sortCol) {
      const dir = sortAsc ? 1 : -1;
      list = [...list].sort((a, b) => {
        const na = parseNumericValue(a?.[sortCol]);
        const nb = parseNumericValue(b?.[sortCol]);
        if (na !== null && nb !== null) return (na - nb) * dir;
        return String(a?.[sortCol] ?? '').localeCompare(String(b?.[sortCol] ?? ''), 'th') * dir;
      });
    }
    return list;
  }, [activeDataset, columns, searchQuery, sortCol, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSortedRows.length / rowsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const pagedRows = useMemo(() => {
    const start = (safePage - 1) * rowsPerPage;
    return filteredAndSortedRows.slice(start, start + rowsPerPage);
  }, [filteredAndSortedRows, safePage, rowsPerPage]);

  const handleSort = (col: string) => {
    if (sortCol === col) {
      setSortAsc((prev) => !prev);
    } else {
      setSortCol(col);
      setSortAsc(false);
    }
    setCurrentPage(1);
  };

  if (isLoading) {
    return (
      <div
        style={{
          background: '#ffffff',
          borderRadius: '18px',
          border: '1.5px solid #e2e8f0',
          padding: '28px',
          textAlign: 'center',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '10px',
          color: '#64748b',
          fontSize: '13px',
          fontFamily: "'Kanit', sans-serif"
        }}
      >
        <Loader2 size={18} color={accentColor} className="spin" />
        <span>กำลังโหลดชุดข้อมูลต้นทางทั้งหมดในหัวข้อ &ldquo;{topicTitle}&rdquo;...</span>
      </div>
    );
  }

  if (datasets.length === 0 || !activeDataset) {
    return null;
  }

  return (
    <div
      style={{
        background: '#ffffff',
        borderRadius: '18px',
        border: '1.5px solid #e2e8f0',
        padding: '20px 22px',
        boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
        fontFamily: "'Kanit', sans-serif",
        minWidth: 0
      }}
    >
      {/* Header Row */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap'
        }}
      >
        <div>
          <div style={{ fontSize: '12px', fontWeight: 800, color: accentColor, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <Database size={14} />
            <span>INTERACTIVE DATASET TABLE VIEWER • คลังข้อมูลจริง ({datasets.length} ชุดข้อมูล)</span>
          </div>
          <h3 style={{ margin: '3px 0 2px 0', fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>
            ตารางสำรวจชุดข้อมูลทั้งหมดในหมวด &ldquo;{topicTitle}&rdquo;
          </h3>
          <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>
            แสดงข้อมูลจริงครบทุกแถวจากฐานข้อมูล PostgreSQL DB-MDC พร้อมค้นหา เรียงลำดับ และส่งออกไฟล์ CSV / JSON
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => downloadRowsAsCsv(activeDataset.name, columns, filteredAndSortedRows)}
            style={{
              padding: '8px 14px',
              borderRadius: '10px',
              border: '1px solid #a7f3d0',
              background: '#ecfdf5',
              color: '#047857',
              fontSize: '12px',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <Download size={14} />
            <span>ดาวน์โหลด CSV ({filteredAndSortedRows.length.toLocaleString()} แถว)</span>
          </button>

          <button
            type="button"
            onClick={() =>
              downloadStructuredJson(activeDataset.name, {
                datasetName: activeDataset.name,
                source: `MDC Topic Dashboard (${topicTitle})`,
                privacyMode: 'public_aggregate',
                columns,
                records: filteredAndSortedRows,
                extraMeta: { topicId, topicTitle, datasetId: activeDataset.id }
              })
            }
            style={{
              padding: '8px 14px',
              borderRadius: '10px',
              border: '1px solid #c4b5fd',
              background: '#f5f3ff',
              color: '#5b21b6',
              fontSize: '12px',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <Download size={14} />
            <span>ดาวน์โหลด JSON ({filteredAndSortedRows.length.toLocaleString()} แถว)</span>
          </button>
        </div>
      </div>

      {/* Dataset Tabs (when >= 1 datasets) */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        {datasets.map((ds) => {
          const isActive = ds.id === activeDataset.id;
          return (
            <button
              key={ds.id}
              type="button"
              onClick={() => {
                setActiveDatasetId(ds.id);
                setSearchQuery('');
                setSortCol(null);
                setCurrentPage(1);
              }}
              style={{
                padding: '8px 13px',
                borderRadius: '11px',
                border: isActive ? `1.5px solid ${accentColor}` : '1px solid #cbd5e1',
                background: isActive ? `${accentColor}12` : '#f8fafc',
                color: isActive ? accentColor : '#334155',
                fontSize: '12px',
                fontWeight: isActive ? 800 : 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                transition: 'all 0.14s ease'
              }}
            >
              <Table2 size={13} />
              <span>{ds.name}</span>
              <span
                style={{
                  fontSize: '10.5px',
                  fontWeight: 800,
                  padding: '1px 7px',
                  borderRadius: '999px',
                  background: isActive ? '#ffffff' : '#e2e8f0',
                  color: isActive ? accentColor : '#475569'
                }}
              >
                {ds.rows.length.toLocaleString()} แถว
              </span>
            </button>
          );
        })}
      </div>

      {/* Toolbar: Search + Status + Rows Per Page */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          flexWrap: 'wrap',
          padding: '10px 12px',
          borderRadius: '11px',
          background: '#f8fafc',
          border: '1px solid #e2e8f0'
        }}
      >
        <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: '380px' }}>
          <Search
            size={14}
            color="#94a3b8"
            style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder={`ค้นหาในตาราง "${activeDataset.name}"...`}
            style={{
              width: '100%',
              padding: '7px 10px 7px 32px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              fontSize: '12.5px',
              boxSizing: 'border-box',
              outline: 'none'
            }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', fontSize: '12px', color: '#475569' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '11px',
              fontWeight: 700,
              padding: '3px 8px',
              borderRadius: '999px',
              background: activeDataset.usingCleansedRows ? '#d1fae5' : '#fef3c7',
              color: activeDataset.usingCleansedRows ? '#047857' : '#b45309'
            }}
          >
            {activeDataset.usingCleansedRows ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
            <span>{activeDataset.usingCleansedRows ? 'ข้อมูลผ่าน Clean แล้ว' : 'ข้อมูลดิบต้นทาง'}</span>
          </span>
          <span>
            <strong>{filteredAndSortedRows.length.toLocaleString()}</strong> แถว • <strong>{columns.length}</strong> คอลัมน์
          </span>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontWeight: 600 }}>
            <span>แสดง</span>
            <select
              value={rowsPerPage}
              onChange={(e) => {
                setRowsPerPage(Number(e.target.value));
                setCurrentPage(1);
              }}
              style={{
                padding: '4px 8px',
                borderRadius: '7px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                fontSize: '12px',
                fontWeight: 700
              }}
            >
              {[10, 25, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n} แถว
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Scrollable Data Table */}
      <div style={{ width: '100%', overflowX: 'auto', borderRadius: '11px', border: '1px solid #e2e8f0' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', minWidth: '580px' }}>
          <thead>
            <tr style={{ background: '#f8fafc', borderBottom: '1.5px solid #e2e8f0' }}>
              <th
                style={{
                  position: 'sticky',
                  left: 0,
                  zIndex: 2,
                  background: '#f8fafc',
                  padding: '10px 10px',
                  textAlign: 'center',
                  fontWeight: 800,
                  color: '#64748b',
                  width: '48px',
                  borderRight: '1px solid #e2e8f0'
                }}
              >
                #
              </th>
              {columns.map((col) => {
                const isSorted = sortCol === col;
                return (
                  <th
                    key={col}
                    onClick={() => handleSort(col)}
                    style={{
                      padding: '10px 12px',
                      textAlign: 'left',
                      fontWeight: 800,
                      color: isSorted ? accentColor : '#1e293b',
                      whiteSpace: 'nowrap',
                      cursor: 'pointer',
                      userSelect: 'none'
                    }}
                    title="คลิกเพื่อเรียงลำดับ"
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <span>{col}</span>
                      {isSorted ? (
                        sortAsc ? <ArrowUp size={12} /> : <ArrowDown size={12} />
                      ) : (
                        <ArrowUpDown size={11} color="#cbd5e1" />
                      )}
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {pagedRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length + 1} style={{ padding: '28px', textAlign: 'center', color: '#94a3b8' }}>
                  ไม่พบข้อมูลที่ตรงกับคำค้นหา &ldquo;{searchQuery}&rdquo;
                </td>
              </tr>
            ) : (
              pagedRows.map((row, idx) => {
                const rowNumber = (safePage - 1) * rowsPerPage + idx + 1;
                const rowBg = idx % 2 === 0 ? '#ffffff' : '#fafcff';
                return (
                  <tr key={rowNumber} style={{ borderBottom: '1px solid #f1f5f9', background: rowBg }}>
                    <td
                      style={{
                        position: 'sticky',
                        left: 0,
                        background: rowBg,
                        padding: '8px 10px',
                        textAlign: 'center',
                        color: '#94a3b8',
                        fontWeight: 700,
                        borderRight: '1px solid #f1f5f9'
                      }}
                    >
                      {rowNumber}
                    </td>
                    {columns.map((col) => {
                      const val = row?.[col];
                      const displayVal =
                        typeof val === 'number'
                          ? formatThaiMetricNumber(val)
                          : val !== null && val !== undefined && String(val).trim() !== ''
                            ? String(val)
                            : '-';
                      return (
                        <td
                          key={col}
                          style={{
                            padding: '8px 12px',
                            color: '#334155',
                            whiteSpace: 'nowrap',
                            maxWidth: '280px',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                          }}
                          title={displayVal}
                        >
                          {displayVal}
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

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            flexWrap: 'wrap',
            fontSize: '12px',
            color: '#64748b'
          }}
        >
          <span>
            หน้า <strong>{safePage}</strong> / {totalPages} (แสดงแถวที่ {(safePage - 1) * rowsPerPage + 1} –{' '}
            {Math.min(safePage * rowsPerPage, filteredAndSortedRows.length)} จาก {filteredAndSortedRows.length.toLocaleString()} แถว)
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              style={{
                padding: '6px 11px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: safePage <= 1 ? '#f1f5f9' : '#ffffff',
                color: safePage <= 1 ? '#94a3b8' : '#334155',
                fontSize: '12px',
                fontWeight: 700,
                cursor: safePage <= 1 ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px'
              }}
            >
              <ChevronLeft size={14} />
              <span>ก่อนหน้า</span>
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              style={{
                padding: '6px 11px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: safePage >= totalPages ? '#f1f5f9' : '#ffffff',
                color: safePage >= totalPages ? '#94a3b8' : '#334155',
                fontSize: '12px',
                fontWeight: 700,
                cursor: safePage >= totalPages ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px'
              }}
            >
              <span>ถัดไป</span>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
