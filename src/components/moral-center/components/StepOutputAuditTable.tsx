import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { StepChangeDetail } from '../data/sixStepDataPrepEngine';

export interface StepOutputAuditTableProps {
  stepNumber: number;
  outputLabel: string;
  changes: StepChangeDetail[];
  rawRowCount: number;
  cleanColCount: number;
}

export const StepOutputAuditTable: React.FC<StepOutputAuditTableProps> = ({
  stepNumber,
  outputLabel,
  changes,
  rawRowCount,
  cleanColCount
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isExpandedAll, setIsExpandedAll] = useState<boolean>(false);

  // Build grouped summary counts by plain-Thai changeType
  const categoryBreakdown = useMemo(() => {
    const counts = new Map<string, { label: string; count: number; severity?: StepChangeDetail['severity'] }>();
    for (const item of changes) {
      const key = item.changeType || 'รายการปรับแก้';
      const existing = counts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(key, { label: key, count: 1, severity: item.severity });
      }
    }
    return Array.from(counts.values()).sort((a, b) => b.count - a.count);
  }, [changes]);

  // Filter by selected category pill + quick reverse-traceability search query
  const filteredChanges = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return changes.filter((item) => {
      if (selectedCategory !== 'ALL' && item.changeType !== selectedCategory) return false;
      if (!q) return true;
      return (
        item.rowLabel.toLowerCase().includes(q) ||
        item.columnName.toLowerCase().includes(q) ||
        item.changeType.toLowerCase().includes(q) ||
        item.beforeValue.toLowerCase().includes(q) ||
        item.afterValue.toLowerCase().includes(q) ||
        (item.howFixed ? item.howFixed.toLowerCase().includes(q) : false)
      );
    });
  }, [changes, selectedCategory, searchQuery]);

  const visibleChanges = isExpandedAll ? filteredChanges : filteredChanges.slice(0, 20);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {/* Plain-Thai Summary Headline */}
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
        ✅ {outputLabel}
      </div>

      {changes.length === 0 ? (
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
          ตรวจสอบครบทุกแถว ({rawRowCount.toLocaleString()} แถว) และทุกคอลัมน์ ({cleanColCount} คอลัมน์) แล้ว — ไม่พบจุดผิดปกติที่ต้องปรับแก้เพิ่มเติมในขั้นตอนนี้
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {/* Grouped Summary Breakdown Pills (Clickable Category Filters) */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '11px', fontWeight: 800, color: '#065f46' }}>
              สรุปตามประเภทการปรับแก้:
            </span>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('ALL');
                setIsExpandedAll(false);
              }}
              style={{
                padding: '3px 9px',
                borderRadius: '999px',
                border: selectedCategory === 'ALL' ? '1.5px solid #059669' : '1px solid #a7f3d0',
                background: selectedCategory === 'ALL' ? '#059669' : '#ffffff',
                color: selectedCategory === 'ALL' ? '#ffffff' : '#065f46',
                fontSize: '10.5px',
                fontWeight: 800,
                cursor: 'pointer'
              }}
            >
              ทั้งหมด ({changes.length.toLocaleString()})
            </button>
            {categoryBreakdown.map((cat) => {
              const active = selectedCategory === cat.label;
              return (
                <button
                  key={cat.label}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(active ? 'ALL' : cat.label);
                    setIsExpandedAll(false);
                  }}
                  style={{
                    padding: '3px 9px',
                    borderRadius: '999px',
                    border: active ? '1.5px solid #047857' : '1px solid #cbd5e1',
                    background: active ? '#047857' : '#ffffff',
                    color: active ? '#ffffff' : '#334155',
                    fontSize: '10.5px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  {cat.label} ({cat.count.toLocaleString()})
                </button>
              );
            })}
          </div>

          {/* Search Bar + Count + Show All Toggle */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '8px'
            }}
          >
            <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: '340px' }}>
              <Search
                size={13}
                color="#64748b"
                style={{ position: 'absolute', left: '9px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setIsExpandedAll(false);
                }}
                placeholder="ค้นหาแถว, จังหวัด หรือชื่อคอลัมน์ เพื่อตรวจสอบย้อนกลับ..."
                style={{
                  width: '100%',
                  padding: '5px 26px 5px 28px',
                  borderRadius: '7px',
                  border: '1px solid #a7f3d0',
                  background: '#ffffff',
                  fontSize: '11px',
                  color: '#0f172a',
                  boxSizing: 'border-box',
                  outline: 'none'
                }}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  title="ล้างคำค้นหา"
                  style={{
                    position: 'absolute',
                    right: '6px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    padding: '2px',
                    cursor: 'pointer',
                    color: '#64748b',
                    display: 'inline-flex',
                    alignItems: 'center'
                  }}
                >
                  <X size={12} />
                </button>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', color: '#065f46', fontWeight: 700 }}>
              <span>
                แสดง {visibleChanges.length.toLocaleString()} จาก {filteredChanges.length.toLocaleString()} รายการ
                {filteredChanges.length !== changes.length ? ` (กรองจากทั้งหมด ${changes.length.toLocaleString()})` : ''}
              </span>
              {filteredChanges.length > 20 && (
                <button
                  type="button"
                  onClick={() => setIsExpandedAll((prev) => !prev)}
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
                    : `ดูทั้งหมด (${filteredChanges.length.toLocaleString()} รายการ)`}
                </button>
              )}
            </div>
          </div>

          {/* 4-Column Traceable Audit Table */}
          {filteredChanges.length === 0 ? (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: '8px',
                background: '#ffffff',
                border: '1px dashed #cbd5e1',
                color: '#64748b',
                fontSize: '11.5px',
                textAlign: 'center'
              }}
            >
              ไม่พบรายการที่ตรงกับคำค้นหา "{searchQuery}"
            </div>
          ) : (
            <div
              style={{
                overflowX: 'auto',
                maxHeight: '300px',
                overflowY: 'auto',
                borderRadius: '9px',
                border: '1px solid #a7f3d0',
                background: '#ffffff'
              }}
            >
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px', textAlign: 'left' }}>
                <thead>
                  <tr style={{ background: '#f0fdf4', borderBottom: '1.5px solid #bbf7d0', position: 'sticky', top: 0, zIndex: 1 }}>
                    <th style={{ padding: '7px 10px', fontWeight: 800, color: '#065f46', whiteSpace: 'nowrap' }}>
                      ตำแหน่ง (แถว / รายการ)
                    </th>
                    <th style={{ padding: '7px 10px', fontWeight: 800, color: '#065f46', whiteSpace: 'nowrap' }}>
                      คอลัมน์
                    </th>
                    <th style={{ padding: '7px 10px', fontWeight: 800, color: '#065f46', whiteSpace: 'nowrap' }}>
                      ปรับแก้อะไร
                    </th>
                    <th style={{ padding: '7px 10px', fontWeight: 800, color: '#065f46' }}>
                      ค่าเดิม → ค่าหลังแก้ (และวิธีแก้)
                    </th>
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
                        key={`${stepNumber}_${cIdx}`}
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
                          <div>
                            <span style={{ color: '#64748b' }}>{item.beforeValue}</span>
                            <span style={{ margin: '0 6px', color: '#059669', fontWeight: 800 }}>→</span>
                            <span style={{ color: '#065f46', fontWeight: 700 }}>{item.afterValue}</span>
                          </div>
                          {item.howFixed && (
                            <div style={{ fontSize: '10.5px', color: '#475569', marginTop: '2px' }}>
                              💡 {item.howFixed}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
