import React, { useRef, useState } from 'react';
import {
  Sparkles,
  UploadCloud,
  FileText,
  Image as ImageIcon,
  Trash2,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Database,
  ShieldCheck,
  Edit3,
  Cpu,
  Wand2
} from 'lucide-react';
import {
  MAX_UNSTRUCTURED_FILES,
  PRESET_UNSTRUCTURED_PROMPTS,
  prepareUnstructuredFiles,
  transformUnstructuredToTable,
  type TargetFieldType,
  type TargetSchemaField,
  type UnstructuredTransformResult,
  type UnstructuredUploadedFile
} from '../data/unstructuredTransformService';

export interface UnstructuredTransformPayload {
  result: UnstructuredTransformResult;
  duckdbTableName: string;
  prompt: string;
  rows: Record<string, any>[];
  columns: Array<{ name: string; type: 'VARCHAR' | 'BIGINT' | 'DOUBLE' | 'DATE' }>;
  sourceFiles: string[];
}

export interface UnstructuredImportPanelProps {
  scope: 'mdc_core' | 'external_agency';
  datasetName: string;
  sourceAgency: string;
  onTransformed: (payload: UnstructuredTransformPayload) => void;
  onRowsEdited: (rows: Record<string, any>[], columns: Array<{ name: string; type: 'VARCHAR' | 'BIGINT' | 'DOUBLE' | 'DATE' }>, duckdbTableName: string) => void;
  onToast?: (msg: string) => void;
}

const FIELD_TYPE_OPTIONS: Array<{ value: TargetFieldType; label: string }> = [
  { value: 'VARCHAR', label: 'ข้อความ (VARCHAR)' },
  { value: 'BIGINT', label: 'จำนวนเต็ม (BIGINT)' },
  { value: 'DOUBLE', label: 'ทศนิยม/ร้อยละ (DOUBLE)' },
  { value: 'PROVINCE', label: 'จังหวัด (77 จังหวัด)' },
  { value: 'YEAR', label: 'ปี พ.ศ. (YEAR)' },
  { value: 'DATE', label: 'วันที่ (DATE)' }
];

export const UnstructuredImportPanel: React.FC<UnstructuredImportPanelProps> = ({
  scope,
  datasetName,
  sourceAgency,
  onTransformed,
  onRowsEdited,
  onToast
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [files, setFiles] = useState<UnstructuredUploadedFile[]>([]);
  const [pageRange, setPageRange] = useState<string>('');
  const [prompt, setPrompt] = useState<string>('');
  const [targetFields, setTargetFields] = useState<TargetSchemaField[]>([]);
  const [newFieldName, setNewFieldName] = useState<string>('');
  const [newFieldType, setNewFieldType] = useState<TargetFieldType>('VARCHAR');
  const [modelTier, setModelTier] = useState<'fast' | 'standard' | 'reasoning'>('fast');

  const [isTransforming, setIsTransforming] = useState(false);
  const [transformError, setTransformError] = useState<string | null>(null);
  const [result, setResult] = useState<UnstructuredTransformResult | null>(null);
  const [duckdbTableName, setDuckdbTableName] = useState<string>('');
  const [editableColumns, setEditableColumns] = useState<Array<{ name: string; type: 'VARCHAR' | 'BIGINT' | 'DOUBLE' | 'DATE' }>>([]);
  const [editableRows, setEditableRows] = useState<Record<string, any>[]>([]);
  const [isEditMode, setIsEditMode] = useState<boolean>(false);

  const hasPdf = files.some((f) => f.kind === 'pdf');
  const accentColor = scope === 'mdc_core' ? '#4f46e5' : '#7c3aed';
  const accentBg = scope === 'mdc_core' ? '#eef2ff' : '#f5f3ff';
  const accentBorder = scope === 'mdc_core' ? '#c7d2fe' : '#ddd6fe';

  const handleFilesSelected = async (incoming: FileList | File[] | null) => {
    if (!incoming || incoming.length === 0) return;
    const arr = Array.from(incoming);
    const { prepared, errors } = await prepareUnstructuredFiles(arr, files.length);
    if (errors.length > 0) {
      setTransformError(errors.join(' • '));
    } else {
      setTransformError(null);
    }
    if (prepared.length > 0) {
      setFiles((prev) => [...prev, ...prepared]);
      onToast?.(`📎 แนบไฟล์ Unstructured สำเร็จ ${prepared.length} ไฟล์ พร้อมกำหนด Prompt แปลงเป็นตาราง DuckDB`);
    }
  };

  const handleRemoveFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const handleAddTargetField = () => {
    const clean = newFieldName.trim();
    if (!clean) return;
    if (targetFields.some((f) => f.name.toLowerCase() === clean.toLowerCase())) {
      setNewFieldName('');
      return;
    }
    setTargetFields((prev) => [
      ...prev,
      { id: `tf_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, name: clean, type: newFieldType }
    ]);
    setNewFieldName('');
  };

  const handleRemoveTargetField = (id: string) => {
    setTargetFields((prev) => prev.filter((f) => f.id !== id));
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = PRESET_UNSTRUCTURED_PROMPTS.find((p) => p.id === presetId);
    if (!preset) return;
    setPrompt(preset.prompt);
    setTargetFields(
      preset.suggestedFields.map((sf, idx) => ({
        id: `preset_${preset.id}_${idx}`,
        name: sf.name,
        type: sf.type
      }))
    );
    onToast?.(`✨ โหลดเทมเพลต Prompt "${preset.label}" พร้อมคอลัมน์แนะนำ ${preset.suggestedFields.length} ฟิลด์แล้ว`);
  };

  const handleTransformWithAi = async () => {
    if (files.length === 0) {
      setTransformError('กรุณาอัปโหลดไฟล์รูปภาพ, PDF, Word หรือข้อความอย่างน้อย 1 ไฟล์ก่อนสั่งแปลง');
      return;
    }
    setTransformError(null);
    setIsTransforming(true);
    try {
      const res = await transformUnstructuredToTable({
        files,
        prompt,
        targetFields,
        scope,
        datasetName,
        sourceAgency,
        pageRange: hasPdf ? pageRange : '',
        modelTier
      });
      setResult(res);
      setDuckdbTableName(res.duckdbTableName);
      setEditableColumns(res.columns);
      setEditableRows(res.rows);
      setIsEditMode(false);
      onTransformed({
        result: res,
        duckdbTableName: res.duckdbTableName,
        prompt,
        rows: res.rows,
        columns: res.columns,
        sourceFiles: res.sourceFiles
      });
      onToast?.(
        `🤖 แปลง Unstructured Data เป็นตาราง DuckDB "${res.duckdbTableName}" สำเร็จ! (${res.rowCount} แถว × ${res.columnCount} คอลัมน์)`
      );
    } catch (err: any) {
      setTransformError(err?.message || 'เกิดข้อผิดพลาดในการเรียก AI แปลงข้อมูล');
    } finally {
      setIsTransforming(false);
    }
  };

  const handleCellEdit = (rowIdx: number, colName: string, nextVal: string) => {
    const nextRows = editableRows.map((r, idx) => {
      if (idx !== rowIdx) return r;
      const colMeta = editableColumns.find((c) => c.name === colName);
      let coerced: any = nextVal;
      if (nextVal.trim() === '') {
        coerced = null;
      } else if (colMeta && (colMeta.type === 'BIGINT' || colMeta.type === 'DOUBLE')) {
        const cleaned = nextVal.replace(/,/g, '').trim();
        if (/^-?\d+(\.\d+)?$/.test(cleaned)) {
          coerced = colMeta.type === 'BIGINT' ? Math.round(Number(cleaned)) : Number(cleaned);
        }
      }
      return { ...r, [colName]: coerced };
    });
    setEditableRows(nextRows);
    onRowsEdited(nextRows, editableColumns, duckdbTableName);
  };

  const handleDeleteRow = (rowIdx: number) => {
    const nextRows = editableRows.filter((_, idx) => idx !== rowIdx);
    setEditableRows(nextRows);
    onRowsEdited(nextRows, editableColumns, duckdbTableName);
  };

  const handleAddEmptyRow = () => {
    const emptyRow: Record<string, any> = {};
    for (const c of editableColumns) {
      emptyRow[c.name] = '';
    }
    const nextRows = [...editableRows, emptyRow];
    setEditableRows(nextRows);
    onRowsEdited(nextRows, editableColumns, duckdbTableName);
  };

  const handleTableNameChange = (val: string) => {
    const safe = val.toLowerCase().replace(/[^a-z0-9_]/g, '_');
    setDuckdbTableName(safe);
    onRowsEdited(editableRows, editableColumns, safe);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* STEP A: MULTI-FILE UNSTRUCTURED DROPZONE (IMAGE / PDF / DOCX / TXT) */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragOver(false);
          void handleFilesSelected(e.dataTransfer.files);
        }}
        onClick={() => fileInputRef.current?.click()}
        style={{
          border: isDragOver ? `2.5px dashed ${accentColor}` : `2px dashed ${accentBorder}`,
          borderRadius: '16px',
          background: isDragOver ? accentBg : files.length > 0 ? '#faf5ff' : '#f8fafc',
          padding: '24px 20px',
          textAlign: 'center',
          cursor: 'pointer',
          transition: 'all 0.2s ease'
        }}
      >
        <input
          type="file"
          ref={fileInputRef}
          multiple
          accept="image/png,image/jpeg,image/webp,application/pdf,.pdf,.docx,.txt,.md"
          onChange={(e) => {
            void handleFilesSelected(e.target.files);
            if (e.target) e.target.value = '';
          }}
          style={{ display: 'none' }}
        />

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
          <div
            style={{
              width: '50px',
              height: '50px',
              borderRadius: '14px',
              background: accentBg,
              border: `1px solid ${accentBorder}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <UploadCloud size={26} color={accentColor} />
          </div>
          <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
            ลากไฟล์ Unstructured Data (รูปภาพ PNG/JPG/WEBP, เอกสาร PDF, Word .DOCX, TXT) มาวางที่นี่
          </div>
          <div style={{ fontSize: '12px', color: '#64748b' }}>
            เลือกได้สูงสุด {MAX_UNSTRUCTURED_FILES} ไฟล์พร้อมกัน (ไม่เกิน 15 MB/ไฟล์) • ระบบ AI Multimodal จะอ่านและรวมสกัดเป็นตาราง DuckDB ให้อัตโนมัติ
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center', marginTop: '4px' }}>
            <span style={{ fontSize: '11px', fontWeight: 700, color: '#4f46e5', background: '#eef2ff', padding: '3px 10px', borderRadius: '999px' }}>
              🖼️ ภาพตาราง / ภาพถ่ายเอกสาร / อินโฟกราฟิก
            </span>
            <span style={{ fontSize: '11px', fontWeight: 700, color: '#dc2626', background: '#fef2f2', padding: '3px 10px', borderRadius: '999px' }}>
              📕 PDF ภาษาไทย (ทั้ง Text & ภาพสแกน)
            </span>
            <span style={{ fontSize: '11px', fontWeight: 700, color: '#0369a1', background: '#e0f2fe', padding: '3px 10px', borderRadius: '999px' }}>
              📄 Word (.docx) / Text (.txt)
            </span>
          </div>
        </div>
      </div>

      {/* ATTACHED FILES THUMBNAIL STRIP */}
      {files.length > 0 && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
            gap: '10px',
            padding: '12px',
            borderRadius: '14px',
            background: '#ffffff',
            border: '1px solid #e2e8f0'
          }}
        >
          {files.map((f) => (
            <div
              key={f.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '8px 10px',
                borderRadius: '10px',
                border: '1px solid #e2e8f0',
                background: '#f8fafc'
              }}
            >
              {f.kind === 'image' && f.previewUrl ? (
                <img
                  src={f.previewUrl}
                  alt={f.name}
                  style={{ width: '44px', height: '44px', objectFit: 'cover', borderRadius: '8px', border: '1px solid #cbd5e1', flexShrink: 0 }}
                />
              ) : (
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '8px',
                    background: f.kind === 'pdf' ? '#fee2e2' : '#e0f2fe',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  {f.kind === 'image' ? <ImageIcon size={20} color="#4f46e5" /> : <FileText size={20} color={f.kind === 'pdf' ? '#dc2626' : '#0284c7'} />}
                </div>
              )}
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={f.name}>
                  {f.name}
                </div>
                <div style={{ fontSize: '10.5px', color: '#64748b' }}>
                  {f.kind.toUpperCase()} • {(f.sizeBytes / 1024).toFixed(0)} KB
                  {f.wordCount ? ` • ${f.wordCount.toLocaleString()} คำ` : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleRemoveFile(f.id);
                }}
                style={{
                  border: 'none',
                  background: '#fee2e2',
                  color: '#dc2626',
                  borderRadius: '7px',
                  width: '26px',
                  height: '26px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0
                }}
                title="ลบไฟล์นี้"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* STEP B: SCHEMA & EXTRACTION PROMPT DESIGNER */}
      <div
        style={{
          background: '#f8fafc',
          borderRadius: '16px',
          border: `1.5px solid ${accentBorder}`,
          padding: '18px',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Wand2 size={18} color={accentColor} />
            <span style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>
              กำหนด Prompt สร้างตารางและระบุฟิลด์ (AI Table Schema Prompt)
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '11px',
                fontWeight: 700,
                color: '#047857',
                background: '#ecfdf5',
                border: '1px solid #a7f3d0',
                padding: '3px 9px',
                borderRadius: '999px'
              }}
            >
              <ShieldCheck size={12} /> No-Training (ZDR) Enforced
            </span>

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <Cpu size={13} color="#475569" />
              <select
                value={modelTier}
                onChange={(e) => setModelTier(e.target.value as 'fast' | 'standard' | 'reasoning')}
                style={{
                  padding: '4px 10px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#0f172a',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                <option value="fast">⚡ Fast Vision — Gemini 2.0 Flash (แนะนำ • อ่านภาพ/PDF ไทยเร็ว)</option>
                <option value="standard">⚖️ Standard — GPT-4o-mini</option>
                <option value="reasoning">🧠 Reasoning — Claude 3.5 Sonnet (ตารางซับซ้อนสูง)</option>
              </select>
            </div>
          </div>
        </div>

        {/* 4 QUICK PRESET PROMPT TEMPLATES */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#475569' }}>
            เทมเพลต Prompt สำเร็จรูป (คลิกเพื่อเติมคำสั่งและฟิลด์แนะนำทันที):
          </span>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {PRESET_UNSTRUCTURED_PROMPTS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleApplyPreset(preset.id)}
                title={preset.description}
                style={{
                  padding: '6px 12px',
                  borderRadius: '10px',
                  border: `1px solid ${accentBorder}`,
                  background: '#ffffff',
                  color: '#1e293b',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <span>{preset.icon}</span>
                <span>{preset.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* FREE-TEXT PROMPT TEXTAREA */}
        <div>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
            คำสั่ง Prompt กำหนดโครงสร้างตารางและเงื่อนไขการสกัดข้อมูล *
          </label>
          <textarea
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="ตัวอย่าง: สร้างตารางสรุปสถิติรายจังหวัดจากภาพ/PDF นี้ โดยมีฟิลด์ ปี พ.ศ., จังหวัด, จำนวนผู้เข้าร่วม, งบประมาณ (บาท) และหมายเหตุ แปลงตัวเลขทั้งหมดเป็นจำนวนเต็มและตัดแถวผลรวมท้ายตารางออก"
            style={{
              width: '100%',
              padding: '10px 13px',
              borderRadius: '10px',
              border: '1.5px solid #cbd5e1',
              background: '#ffffff',
              fontSize: '13px',
              color: '#0f172a',
              lineHeight: 1.5,
              boxSizing: 'border-box',
              resize: 'vertical'
            }}
          />
        </div>

        {/* OPTIONAL PDF PAGE RANGE + TARGET FIELDS BUILDER */}
        <div style={{ display: 'grid', gridTemplateColumns: hasPdf ? '1fr 2fr' : '1fr', gap: '12px', alignItems: 'start' }}>
          {hasPdf && (
            <div style={{ background: '#ffffff', border: '1px solid #fecaca', borderRadius: '12px', padding: '10px 12px' }}>
              <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 800, color: '#b91c1c', marginBottom: '5px' }}>
                📕 ช่วงหน้า PDF ที่ต้องการสกัด (Optional)
              </label>
              <input
                type="text"
                value={pageRange}
                onChange={(e) => setPageRange(e.target.value)}
                placeholder="เช่น หน้า 1-5 หรือ เฉพาะหน้าตารางสรุป"
                style={{
                  width: '100%',
                  padding: '7px 10px',
                  borderRadius: '8px',
                  border: '1px solid #fca5a5',
                  fontSize: '12px',
                  boxSizing: 'border-box'
                }}
              />
              <div style={{ fontSize: '10.5px', color: '#64748b', marginTop: '4px' }}>
                ระบุช่วงหน้าเพื่อลด Token และเพิ่มความแม่นยำสำหรับ PDF ที่มีหลายหน้า
              </div>
            </div>
          )}

          {/* TARGET FIELDS CHIP BUILDER */}
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '10px 12px' }}>
            <div style={{ fontSize: '11.5px', fontWeight: 800, color: '#334155', marginBottom: '6px' }}>
              🧱 กำหนดชื่อฟิลด์/คอลัมน์เป้าหมายล่วงหน้า (Optional — ไม่ระบุก็ได้ AI จะออกแบบให้อัตโนมัติ)
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                type="text"
                value={newFieldName}
                onChange={(e) => setNewFieldName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddTargetField();
                  }
                }}
                placeholder="ชื่อฟิลด์ เช่น จังหวัด, งบประมาณ (บาท)"
                style={{
                  flex: '1 1 180px',
                  padding: '7px 10px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '12px'
                }}
              />
              <select
                value={newFieldType}
                onChange={(e) => setNewFieldType(e.target.value as TargetFieldType)}
                style={{
                  padding: '7px 10px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '12px',
                  background: '#f8fafc',
                  fontWeight: 600
                }}
              >
                {FIELD_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleAddTargetField}
                style={{
                  padding: '7px 12px',
                  borderRadius: '8px',
                  border: 'none',
                  background: accentColor,
                  color: '#ffffff',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <Plus size={14} /> เพิ่มฟิลด์
              </button>
            </div>

            {targetFields.length > 0 && (
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '10px' }}>
                {targetFields.map((tf) => (
                  <span
                    key={tf.id}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '4px 10px',
                      borderRadius: '999px',
                      background: accentBg,
                      border: `1px solid ${accentBorder}`,
                      color: accentColor,
                      fontSize: '11.5px',
                      fontWeight: 700
                    }}
                  >
                    <span>{tf.name}</span>
                    <span style={{ fontSize: '10px', opacity: 0.75, background: '#ffffff', padding: '1px 5px', borderRadius: '6px' }}>
                      {tf.type}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveTargetField(tf.id)}
                      style={{ border: 'none', background: 'transparent', color: '#dc2626', cursor: 'pointer', padding: 0, fontWeight: 800, fontSize: '12px' }}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ERROR ALERT */}
        {transformError && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: '10px',
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#b91c1c',
              fontSize: '12.5px',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            <AlertTriangle size={16} />
            <span>{transformError}</span>
          </div>
        )}

        {/* TRANSFORM CTA BAR */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <span style={{ fontSize: '11.5px', color: '#64748b' }}>
            💡 หลัง AI แปลงเป็นตาราง DuckDB แล้ว ระบบจะส่งต่อเข้า <b>Gatekeeper → Clean 6 ขั้นตอน → ตรวจคุณภาพสถิติ 8+1</b> และบันทึกเข้าหน่วยงาน/List Synergy อัตโนมัติ
          </span>

          <button
            type="button"
            disabled={isTransforming || files.length === 0}
            onClick={() => void handleTransformWithAi()}
            style={{
              padding: '11px 22px',
              borderRadius: '12px',
              border: 'none',
              background:
                isTransforming || files.length === 0
                  ? '#94a3b8'
                  : `linear-gradient(135deg, ${accentColor}, #6d28d9)`,
              color: '#ffffff',
              fontSize: '13px',
              fontWeight: 800,
              cursor: isTransforming || files.length === 0 ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: files.length > 0 && !isTransforming ? '0 4px 14px rgba(109, 40, 217, 0.35)' : 'none'
            }}
          >
            {isTransforming ? (
              <>
                <RefreshCw size={15} className="animate-spin" />
                <span>กำลังสกัดข้อมูลด้วย AI Multimodal → DuckDB...</span>
              </>
            ) : result ? (
              <>
                <RefreshCw size={15} />
                <span>🔄 ปรับ Prompt แล้วสั่ง AI สกัดใหม่ (Re-prompt)</span>
              </>
            ) : (
              <>
                <Sparkles size={16} />
                <span>🤖 สั่ง AI แปลงเป็นตาราง DuckDB (Transform to Table)</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* STEP C: AI EXTRACTION METADATA + INLINE EDITABLE PREVIEW BAR */}
      {result && (
        <div
          style={{
            background: '#faf5ff',
            borderRadius: '14px',
            border: '1.5px solid #c4b5fd',
            padding: '14px 16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <CheckCircle2 size={18} color="#7c3aed" />
              <span style={{ fontSize: '13.5px', fontWeight: 800, color: '#4c1d95' }}>
                ✨ แปลงเป็นตาราง DuckDB สำเร็จ ({editableRows.length} แถว × {editableColumns.length} คอลัมน์)
              </span>
              <span style={{ fontSize: '11px', fontWeight: 700, color: '#047857', background: '#d1fae5', padding: '2px 8px', borderRadius: '999px' }}>
                ความมั่นใจ AI: {result.confidenceScore}%
              </span>
              <span style={{ fontSize: '11px', fontWeight: 600, color: '#475569', background: '#ffffff', border: '1px solid #e2e8f0', padding: '2px 8px', borderRadius: '999px' }}>
                🤖 {result.modelUsed || 'AI Gateway'} • {(result.usage?.total_tokens || 0).toLocaleString()} tokens • {(result.durationMs / 1000).toFixed(1)}s
              </span>
            </div>

            <button
              type="button"
              onClick={() => setIsEditMode((v) => !v)}
              style={{
                padding: '6px 12px',
                borderRadius: '8px',
                border: '1px solid #a78bfa',
                background: isEditMode ? '#7c3aed' : '#ffffff',
                color: isEditMode ? '#ffffff' : '#5b21b6',
                fontSize: '11.5px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              <Edit3 size={13} />
              <span>{isEditMode ? '✅ เสร็จสิ้นการแก้ไขเซลล์' : '✏️ แก้ไขค่าในเซลล์ก่อน Clean'}</span>
            </button>
          </div>

          {/* Editable DuckDB Table Name + AI Extraction Notes */}
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(240px, 1fr) 2fr', gap: '12px', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#ffffff', border: '1px solid #ddd6fe', borderRadius: '9px', padding: '6px 10px' }}>
              <Database size={14} color="#d97706" />
              <span style={{ fontSize: '11px', fontWeight: 800, color: '#92400e', whiteSpace: 'nowrap' }}>🦆 DuckDB Table:</span>
              <input
                type="text"
                value={duckdbTableName}
                onChange={(e) => handleTableNameChange(e.target.value)}
                style={{
                  border: 'none',
                  outline: 'none',
                  width: '100%',
                  fontSize: '12px',
                  fontWeight: 700,
                  fontFamily: 'monospace',
                  color: '#0f172a'
                }}
              />
            </div>

            <div style={{ fontSize: '11.5px', color: '#4c1d95', background: '#ffffff', border: '1px solid #ede9fe', borderRadius: '9px', padding: '7px 11px' }}>
              <strong>📋 หมายเหตุการสกัด AI:</strong> {result.extractionNotes}
            </div>
          </div>

          {/* INLINE CELL EDITOR (Optional toggle) */}
          {isEditMode && (
            <div style={{ background: '#ffffff', borderRadius: '10px', border: '1px solid #c4b5fd', overflow: 'hidden' }}>
              <div style={{ overflowX: 'auto', maxHeight: '260px' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                  <thead>
                    <tr style={{ background: '#ede9fe', borderBottom: '1px solid #c4b5fd' }}>
                      <th style={{ padding: '7px 8px', width: '36px', textAlign: 'center', color: '#4c1d95' }}>#</th>
                      {editableColumns.map((col) => (
                        <th key={col.name} style={{ padding: '7px 10px', textAlign: 'left', color: '#3b0764', whiteSpace: 'nowrap' }}>
                          {col.name}{' '}
                          <span style={{ fontSize: '9.5px', opacity: 0.7, fontWeight: 600 }}>({col.type})</span>
                        </th>
                      ))}
                      <th style={{ padding: '7px 8px', width: '44px', textAlign: 'center' }}>ลบ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {editableRows.slice(0, 50).map((row, rIdx) => (
                      <tr key={rIdx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '5px 8px', textAlign: 'center', color: '#64748b', fontWeight: 700 }}>{rIdx + 1}</td>
                        {editableColumns.map((col) => (
                          <td key={col.name} style={{ padding: '4px 6px' }}>
                            <input
                              type="text"
                              value={row[col.name] === null || row[col.name] === undefined ? '' : String(row[col.name])}
                              onChange={(e) => handleCellEdit(rIdx, col.name, e.target.value)}
                              style={{
                                width: '100%',
                                minWidth: '90px',
                                padding: '4px 7px',
                                borderRadius: '5px',
                                border: '1px solid #e2e8f0',
                                fontSize: '12px',
                                boxSizing: 'border-box'
                              }}
                            />
                          </td>
                        ))}
                        <td style={{ padding: '4px 6px', textAlign: 'center' }}>
                          <button
                            type="button"
                            onClick={() => handleDeleteRow(rIdx)}
                            style={{ border: 'none', background: '#fee2e2', color: '#dc2626', borderRadius: '5px', padding: '4px 6px', cursor: 'pointer' }}
                            title="ลบแถวนี้"
                          >
                            <Trash2 size={12} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div style={{ padding: '8px 12px', borderTop: '1px solid #ede9fe', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '11px', color: '#64748b' }}>
                  {editableRows.length > 50 ? `แสดงแก้ไข 50 แถวแรก จากทั้งหมด ${editableRows.length} แถว` : `ทั้งหมด ${editableRows.length} แถว`}
                </span>
                <button
                  type="button"
                  onClick={handleAddEmptyRow}
                  style={{
                    padding: '4px 10px',
                    borderRadius: '7px',
                    border: '1px solid #c4b5fd',
                    background: '#f5f3ff',
                    color: '#5b21b6',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  <Plus size={12} /> เพิ่มแถว
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
