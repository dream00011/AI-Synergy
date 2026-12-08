import React, { useState } from 'react';
import {
  Bold,
  Italic,
  Underline,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Type,
  Highlighter,
  X
} from 'lucide-react';
import {
  REPORT_FONT_OPTIONS,
  type ReportFontFamily,
  type ReportTextStyle
} from './reportTypes';

export interface FloatingRichTextDialogProps {
  visible: boolean;
  styleState: ReportTextStyle;
  hasTextSelection: boolean;
  onApplyInlineStyle: (cmd: {
    fontFamily?: ReportFontFamily;
    fontSize?: number;
    bold?: boolean;
    italic?: boolean;
    underline?: boolean;
    color?: string;
    highlightColor?: string;
    textAlign?: 'left' | 'center' | 'right';
  }) => void;
  onUpdateBlockStyle: (patch: Partial<ReportTextStyle>) => void;
  onClose: () => void;
}

const TEXT_COLOR_SWATCHES = [
  '#0f172a',
  '#1e3a8a',
  '#0284c7',
  '#059669',
  '#b45309',
  '#dc2626',
  '#7c3aed',
  '#475569'
];

const HIGHLIGHT_SWATCHES = [
  'transparent',
  '#fef08a',
  '#bbf7d0',
  '#bae6fd',
  '#fecdd3',
  '#e9d5ff'
];

/**
 * Floating Text Property Dialog — ปรากฏเมื่อคลิกที่กล่องข้อความ หรือลาก Highlight บางคำในข้อความ
 * ปรับ Font, ขนาดตัวอักษร, ตัวหนา, ตัวเอียง, ขีดเส้นใต้, สีข้อความ, สีไฮไลท์ และการจัดแนวได้ทันที
 */
export const FloatingRichTextDialog: React.FC<FloatingRichTextDialogProps> = ({
  visible,
  styleState,
  hasTextSelection,
  onApplyInlineStyle,
  onUpdateBlockStyle,
  onClose
}) => {
  const [customSize, setCustomSize] = useState<number>(styleState.fontSize || 15);

  if (!visible) return null;

  const preventBlur = (e: React.MouseEvent) => {
    e.preventDefault();
  };

  const applyTarget = (
    inlinePatch: Parameters<FloatingRichTextDialogProps['onApplyInlineStyle']>[0],
    blockPatch: Partial<ReportTextStyle>
  ) => {
    if (hasTextSelection) {
      onApplyInlineStyle(inlinePatch);
    } else {
      onUpdateBlockStyle(blockPatch);
    }
  };

  return (
    <div
      data-report-ui-chrome="true"
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => {
        e.stopPropagation();
        // Keep selection alive unless interacting with inputs/select
        const tag = (e.target as HTMLElement).tagName;
        if (tag !== 'INPUT' && tag !== 'SELECT') {
          e.preventDefault();
        }
      }}
      style={{
        position: 'sticky',
        top: '8px',
        zIndex: 60,
        background: '#0f172a',
        color: '#f8fafc',
        borderRadius: '14px',
        padding: '10px 14px',
        boxShadow: '0 14px 36px rgba(15, 23, 42, 0.38)',
        border: '1.5px solid #334155',
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '10px',
        fontFamily: "'Kanit', sans-serif",
        marginBottom: '10px'
      }}
    >
      {/* Scope indicator */}
      <span
        style={{
          fontSize: '12px',
          fontWeight: 800,
          padding: '3px 9px',
          borderRadius: '999px',
          background: hasTextSelection ? '#0284c7' : '#334155',
          color: '#ffffff',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px'
        }}
      >
        <Type size={13} />
        {hasTextSelection ? 'กำลังปรับคำที่ Highlight' : 'กำลังปรับทั้งกล่องข้อความ'}
      </span>

      {/* Font Family */}
      <select
        aria-label="เลือกฟอนต์"
        value={styleState.fontFamily}
        onChange={(e) => {
          const val = e.target.value as ReportFontFamily;
          applyTarget({ fontFamily: val }, { fontFamily: val });
        }}
        style={{
          padding: '5px 8px',
          borderRadius: '8px',
          border: '1px solid #475569',
          background: '#1e293b',
          color: '#f8fafc',
          fontSize: '13px',
          fontWeight: 600,
          cursor: 'pointer'
        }}
      >
        {REPORT_FONT_OPTIONS.map((f) => (
          <option key={f.value} value={f.value}>
            {f.label}
          </option>
        ))}
      </select>

      {/* Font Size Input + Quick Step */}
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#1e293b', padding: '3px 6px', borderRadius: '8px', border: '1px solid #475569' }}>
        <span style={{ fontSize: '12px', color: '#94a3b8' }}>ขนาด:</span>
        <input
          type="number"
          min={10}
          max={56}
          value={customSize}
          onChange={(e) => {
            const next = Math.max(10, Math.min(56, Number(e.target.value) || 14));
            setCustomSize(next);
            applyTarget({ fontSize: next }, { fontSize: next });
          }}
          style={{
            width: '50px',
            background: '#0f172a',
            color: '#ffffff',
            border: '1px solid #475569',
            borderRadius: '6px',
            padding: '3px 6px',
            fontSize: '13px',
            fontWeight: 700,
            textAlign: 'center'
          }}
        />
        <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>px</span>
      </div>

      {/* Bold / Italic / Underline */}
      <div style={{ display: 'inline-flex', gap: '4px' }}>
        <button
          type="button"
          onMouseDown={preventBlur}
          onClick={() => applyTarget({ bold: true }, { bold: !styleState.bold })}
          title="ตัวหนา (Bold)"
          style={{
            padding: '6px 9px',
            borderRadius: '8px',
            border: '1px solid #475569',
            background: !hasTextSelection && styleState.bold ? '#2563eb' : '#1e293b',
            color: '#ffffff',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center'
          }}
        >
          <Bold size={15} />
        </button>
        <button
          type="button"
          onMouseDown={preventBlur}
          onClick={() => applyTarget({ italic: true }, { italic: !styleState.italic })}
          title="ตัวเอียง (Italic)"
          style={{
            padding: '6px 9px',
            borderRadius: '8px',
            border: '1px solid #475569',
            background: !hasTextSelection && styleState.italic ? '#2563eb' : '#1e293b',
            color: '#ffffff',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center'
          }}
        >
          <Italic size={15} />
        </button>
        <button
          type="button"
          onMouseDown={preventBlur}
          onClick={() => applyTarget({ underline: true }, { underline: !styleState.underline })}
          title="ขีดเส้นใต้ (Underline)"
          style={{
            padding: '6px 9px',
            borderRadius: '8px',
            border: '1px solid #475569',
            background: !hasTextSelection && styleState.underline ? '#2563eb' : '#1e293b',
            color: '#ffffff',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center'
          }}
        >
          <Underline size={15} />
        </button>
      </div>

      {/* Text Alignment */}
      <div style={{ display: 'inline-flex', gap: '4px' }}>
        {[
          { id: 'left' as const, icon: AlignLeft, title: 'ชิดซ้าย' },
          { id: 'center' as const, icon: AlignCenter, title: 'กึ่งกลาง' },
          { id: 'right' as const, icon: AlignRight, title: 'ชิดขวา' }
        ].map((al) => {
          const Icon = al.icon;
          const active = (styleState.textAlign || 'left') === al.id;
          return (
            <button
              key={al.id}
              type="button"
              onMouseDown={preventBlur}
              onClick={() => onUpdateBlockStyle({ textAlign: al.id })}
              title={al.title}
              style={{
                padding: '6px 8px',
                borderRadius: '8px',
                border: '1px solid #475569',
                background: active ? '#2563eb' : '#1e293b',
                color: '#ffffff',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center'
              }}
            >
              <Icon size={14} />
            </button>
          );
        })}
      </div>

      {/* Text Color Swatches + Picker */}
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', background: '#1e293b', padding: '4px 8px', borderRadius: '8px', border: '1px solid #475569' }}>
        <span style={{ fontSize: '12px', color: '#cbd5e1' }}>สีอักษร:</span>
        {TEXT_COLOR_SWATCHES.map((c) => (
          <button
            key={c}
            type="button"
            onMouseDown={preventBlur}
            onClick={() => applyTarget({ color: c }, { color: c })}
            title={`เลือกสี ${c}`}
            style={{
              width: '18px',
              height: '18px',
              borderRadius: '50%',
              background: c,
              border: styleState.color === c ? '2px solid #ffffff' : '1px solid #64748b',
              cursor: 'pointer',
              padding: 0
            }}
          />
        ))}
        <input
          type="color"
          aria-label="เลือกสีตัวอักษรแบบกำหนดเอง"
          value={styleState.color || '#0f172a'}
          onChange={(e) => applyTarget({ color: e.target.value }, { color: e.target.value })}
          style={{ width: '24px', height: '22px', border: 'none', background: 'transparent', cursor: 'pointer', padding: 0 }}
        />
      </div>

      {/* Highlight Color */}
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', background: '#1e293b', padding: '4px 8px', borderRadius: '8px', border: '1px solid #475569' }}>
        <Highlighter size={13} color="#fde047" />
        {HIGHLIGHT_SWATCHES.map((bg) => (
          <button
            key={bg}
            type="button"
            onMouseDown={preventBlur}
            onClick={() => applyTarget({ highlightColor: bg }, { backgroundColor: bg === 'transparent' ? undefined : bg })}
            title={bg === 'transparent' ? 'ลบสีไฮไลท์' : `ไฮไลท์ ${bg}`}
            style={{
              width: '18px',
              height: '18px',
              borderRadius: '4px',
              background: bg === 'transparent' ? 'linear-gradient(135deg, #fff 45%, #ef4444 50%, #fff 55%)' : bg,
              border: '1px solid #64748b',
              cursor: 'pointer',
              padding: 0
            }}
          />
        ))}
      </div>

      <button
        type="button"
        onMouseDown={preventBlur}
        onClick={onClose}
        title="ปิดแถบเครื่องมือข้อความ"
        style={{
          marginLeft: 'auto',
          padding: '5px 8px',
          borderRadius: '8px',
          border: '1px solid #475569',
          background: '#334155',
          color: '#f8fafc',
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center'
        }}
      >
        <X size={14} />
      </button>
    </div>
  );
};
