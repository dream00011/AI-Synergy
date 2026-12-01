import React, { useState } from 'react';
import {
  Database,
  Plus,
  Trash2,
  KeyRound,
  Search,
  Code2,
  RefreshCw,
  TrendingUp,
  AlertTriangle,
  ChevronDown,
  ChevronRight
} from 'lucide-react';
import {
  detectApiSchemaFromApi,
  type ApiSchemaFieldDef
} from '../data/dataCleansingService';

export const PG_DATA_TYPES: ApiSchemaFieldDef['pgType'][] = [
  'BIGINT',
  'NUMERIC',
  'DOUBLE PRECISION',
  'TEXT',
  'TIMESTAMPTZ',
  'DATE',
  'BOOLEAN'
];

export function sanitizeTargetTableSlug(raw: string): string {
  const clean = (raw || '')
    .toLowerCase()
    .replace(/^api_/, '')
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  return clean.slice(0, 54);
}

export function buildFullPgTableName(raw: string): string {
  const slug = sanitizeTargetTableSlug(raw);
  return slug ? `api_${slug}` : 'api_external_dataset';
}

export function buildPreviewIncrementalSql(
  template: string,
  sourceTable: string,
  keyField: string,
  lastKey: string,
  keyPgType: string
): string {
  const tpl =
    (template || '').trim() ||
    'SELECT * FROM {{source_table}} WHERE {{key_field}} > {{last_key}} ORDER BY {{key_field}} ASC';
  const isNum = ['BIGINT', 'NUMERIC', 'DOUBLE PRECISION'].includes((keyPgType || 'BIGINT').toUpperCase());
  const formattedLastKey =
    !lastKey || !lastKey.trim()
      ? isNum
        ? '0'
        : "'1970-01-01'"
      : isNum
        ? lastKey.trim()
        : `'${lastKey.trim().replace(/'/g, "''")}'`;
  return tpl
    .replace(/\{\{\s*source_table\s*\}\}/gi, (sourceTable || 'source_table').trim())
    .replace(/\{\{\s*key_field\s*\}\}/gi, (keyField || 'id').trim())
    .replace(/\{\{\s*last_key\s*\}\}/gi, formattedLastKey);
}

export interface ApiPostgresSchemaBuilderProps {
  endpointUrl: string;
  httpMethod: string;
  headersText: string;
  targetTableName: string;
  schemaFields: ApiSchemaFieldDef[];
  syncMode: 'incremental' | 'replacement';
  sequenceKeyField: string;
  lastCursorValue: string;
  sqlQueryTemplate: string;
  sourceTableName: string;
  sqlDeliveryMode: 'post_body' | 'query_string';
  onChange: (patch: {
    targetTableName?: string;
    schemaFields?: ApiSchemaFieldDef[];
    syncMode?: 'incremental' | 'replacement';
    sequenceKeyField?: string;
    sqlQueryTemplate?: string;
    sourceTableName?: string;
    sqlDeliveryMode?: 'post_body' | 'query_string';
  }) => void;
}

export const ApiPostgresSchemaBuilder: React.FC<ApiPostgresSchemaBuilderProps> = ({
  endpointUrl,
  httpMethod,
  headersText,
  targetTableName,
  schemaFields,
  syncMode,
  sequenceKeyField,
  lastCursorValue,
  sqlQueryTemplate,
  sourceTableName,
  sqlDeliveryMode,
  onChange
}) => {
  const [isDetecting, setIsDetecting] = useState(false);
  const [detectStatus, setDetectStatus] = useState<string | null>(null);
  const [showDdlPreview, setShowDdlPreview] = useState(false);

  const fullTableName = buildFullPgTableName(targetTableName);
  const slugValue = sanitizeTargetTableSlug(targetTableName);

  const handleAutoDetect = async () => {
    if (!endpointUrl.trim()) {
      setDetectStatus('⚠️ กรุณากรอก Endpoint URL ด้านบนก่อนกดดึงโครงสร้าง Field');
      return;
    }
    setIsDetecting(true);
    setDetectStatus(null);
    try {
      let parsedHeaders: Record<string, any> = {};
      if (headersText.trim()) {
        try {
          parsedHeaders = JSON.parse(headersText);
        } catch {}
      }
      const res = await detectApiSchemaFromApi(endpointUrl.trim(), httpMethod || 'GET', parsedHeaders);
      if (res.ok && res.fields && res.fields.length > 0) {
        onChange({
          schemaFields: res.fields,
          sequenceKeyField: res.suggestedSeqKey || res.fields[0].name
        });
        setDetectStatus(`✅ ตรวจพบ ${res.fields.length} Fields จากตัวอย่าง ${res.sampleRowCount || 0} แถวเรียบร้อยแล้ว!`);
      } else {
        setDetectStatus(`❌ ดึงโครงสร้างไม่สำเร็จ: ${res.error || 'ไม่สามารถอ่าน JSON จาก API ได้'}`);
      }
    } catch (err: any) {
      setDetectStatus(`❌ Error: ${err.message}`);
    } finally {
      setIsDetecting(false);
    }
  };

  const handleAddField = () => {
    const nextIdx = schemaFields.length + 1;
    const newField: ApiSchemaFieldDef = {
      name: `field_${nextIdx}`,
      pgType: 'TEXT',
      isSequenceKey: schemaFields.length === 0
    };
    const updated = [...schemaFields, newField];
    onChange({
      schemaFields: updated,
      ...(schemaFields.length === 0 ? { sequenceKeyField: newField.name } : {})
    });
  };

  const handleUpdateField = (idx: number, patch: Partial<ApiSchemaFieldDef>) => {
    const prev = schemaFields[idx];
    const updated = schemaFields.map((f, i) => (i === idx ? { ...f, ...patch } : f));
    let nextSeqKey = sequenceKeyField;
    if (patch.name !== undefined && prev.name === sequenceKeyField) {
      nextSeqKey = patch.name;
    }
    onChange({ schemaFields: updated, sequenceKeyField: nextSeqKey });
  };

  const handleToggleSequenceKey = (idx: number) => {
    const clicked = schemaFields[idx];
    const isCurrentlyChecked = Boolean(clicked.isSequenceKey) || clicked.name === sequenceKeyField;
    if (isCurrentlyChecked) {
      onChange({
        schemaFields: schemaFields.map((f) => ({ ...f, isSequenceKey: false })),
        sequenceKeyField: ''
      });
    } else {
      onChange({
        schemaFields: schemaFields.map((f, i) => ({ ...f, isSequenceKey: i === idx })),
        sequenceKeyField: clicked.name
      });
    }
  };

  const handleRemoveField = (idx: number) => {
    const removed = schemaFields[idx];
    const updated = schemaFields.filter((_, i) => i !== idx);
    onChange({
      schemaFields: updated,
      ...(removed.name === sequenceKeyField ? { sequenceKeyField: '' } : {})
    });
  };

  const selectedKeyFieldObj = schemaFields.find(
    (f) => f.isSequenceKey || (sequenceKeyField && f.name === sequenceKeyField)
  );
  const activeKeyName = selectedKeyFieldObj?.name || sequenceKeyField || '';
  const activeKeyType = selectedKeyFieldObj?.pgType || 'BIGINT';

  const renderedIncrementalSql = buildPreviewIncrementalSql(
    sqlQueryTemplate,
    sourceTableName || fullTableName,
    activeKeyName || 'id',
    lastCursorValue,
    activeKeyType
  );

  const ddlColumns = schemaFields
    .filter((f) => f.name.trim())
    .map((f) => `  "${f.name.trim()}" ${f.pgType}`)
    .concat(['  "_synced_at" TIMESTAMPTZ DEFAULT NOW()'])
    .join(',\n');

  const ddlPreview = `CREATE TABLE IF NOT EXISTS "${fullTableName}" (\n${ddlColumns}\n);${
    activeKeyName
      ? `\nCREATE UNIQUE INDEX IF NOT EXISTS "uidx_${fullTableName}_${activeKeyName}" ON "${fullTableName}" ("${activeKeyName}");`
      : ''
  }`;

  return (
    <div
      style={{
        padding: '16px',
        borderRadius: '14px',
        background: '#f8fafc',
        border: '1.5px solid #cbd5e1',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px'
      }}
    >
      {/* HEADER */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Database size={16} color="#1d4ed8" />
          <span style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a' }}>
            ตั้งค่าตารางจัดเก็บบน PostgreSQL (DB-MDC) & รูปแบบการดึงข้อมูล
          </span>
        </div>
        <span
          style={{
            fontSize: '10px',
            fontWeight: 800,
            padding: '2px 8px',
            borderRadius: '10px',
            background: '#dbeafe',
            color: '#1d4ed8'
          }}
        >
          PostgreSQL 16 (DB-MDC)
        </span>
      </div>

      {/* 1. SYNC MODE SELECTOR: INCREMENTAL VS REPLACEMENT */}
      <div>
        <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>
          รูปแบบการนำเข้าข้อมูลลงฐานข้อมูล (Sync Mode)
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
          <button
            type="button"
            onClick={() => onChange({ syncMode: 'incremental' })}
            aria-pressed={syncMode === 'incremental'}
            style={{
              textAlign: 'left',
              padding: '12px 14px',
              borderRadius: '12px',
              border: syncMode === 'incremental' ? '2px solid #059669' : '1.5px solid #cbd5e1',
              background: syncMode === 'incremental' ? 'linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)' : '#ffffff',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '10px'
            }}
          >
            <TrendingUp size={18} color={syncMode === 'incremental' ? '#047857' : '#64748b'} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <div style={{ fontSize: '13px', fontWeight: 800, color: syncMode === 'incremental' ? '#065f46' : '#0f172a' }}>
                Incremental (ดึงเพิ่มเฉพาะข้อมูลใหม่)
              </div>
              <div style={{ fontSize: '11px', color: syncMode === 'incremental' ? '#047857' : '#64748b', marginTop: '2px', lineHeight: '1.35' }}>
                เช็กจาก Key Sequence ล่าสุดแล้วส่ง API SQL ดึงเฉพาะรายการใหม่ต่อท้ายตารางเดิม ไม่ลบของเก่า
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onChange({ syncMode: 'replacement' })}
            aria-pressed={syncMode === 'replacement'}
            style={{
              textAlign: 'left',
              padding: '12px 14px',
              borderRadius: '12px',
              border: syncMode === 'replacement' ? '2px solid #d97706' : '1.5px solid #cbd5e1',
              background: syncMode === 'replacement' ? 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)' : '#ffffff',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '10px'
            }}
          >
            <RefreshCw size={18} color={syncMode === 'replacement' ? '#b45309' : '#64748b'} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <div style={{ fontSize: '13px', fontWeight: 800, color: syncMode === 'replacement' ? '#92400e' : '#0f172a' }}>
                Replacement (แทนที่ข้อมูลทั้งหมด)
              </div>
              <div style={{ fontSize: '11px', color: syncMode === 'replacement' ? '#b45309' : '#64748b', marginTop: '2px', lineHeight: '1.35' }}>
                ลบข้อมูลเก่าในตารางออกทั้งหมด (Atomic Transaction) แล้วนำเข้าชุดข้อมูลใหม่ทั้งหมดทุกครั้ง
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* 2. TARGET POSTGRESQL TABLE NAME */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px', alignItems: 'end' }}>
        <div>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>
            ชื่อตารางปลายทางบน PostgreSQL (Target Table)
          </label>
          <div style={{ display: 'flex', alignItems: 'center', borderRadius: '10px', border: '1px solid #cbd5e1', background: '#ffffff', overflow: 'hidden' }}>
            <span style={{ padding: '9px 10px', background: '#e2e8f0', color: '#334155', fontSize: '12px', fontWeight: 800, fontFamily: 'monospace' }}>
              api_
            </span>
            <input
              type="text"
              value={slugValue}
              onChange={(e) => onChange({ targetTableName: e.target.value ? `api_${sanitizeTargetTableSlug(e.target.value)}` : '' })}
              placeholder="traffic_stats_2569"
              style={{
                flex: 1,
                border: 'none',
                padding: '9px 10px',
                fontSize: '13px',
                fontFamily: 'monospace',
                color: '#0f172a',
                outline: 'none'
              }}
            />
          </div>
          <div style={{ fontSize: '10px', color: '#64748b', marginTop: '3px' }}>
            ชื่อตารางจริงใน DB-MDC: <code>{fullTableName}</code>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handleAutoDetect}
            disabled={isDetecting}
            style={{
              padding: '9px 14px',
              borderRadius: '10px',
              border: '1.5px solid #0284c7',
              background: '#f0f9ff',
              color: '#0369a1',
              fontSize: '12px',
              fontWeight: 700,
              cursor: isDetecting ? 'wait' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <Search size={14} />
            {isDetecting ? 'กำลังตรวจสอบ API...' : '🔍 ดึง Field อัตโนมัติจาก API'}
          </button>
        </div>
      </div>

      {detectStatus && (
        <div
          style={{
            padding: '8px 12px',
            borderRadius: '8px',
            fontSize: '12px',
            fontWeight: 600,
            background: detectStatus.startsWith('✅') ? '#ecfdf5' : '#fef2f2',
            border: detectStatus.startsWith('✅') ? '1px solid #a7f3d0' : '1px solid #fecaca',
            color: detectStatus.startsWith('✅') ? '#065f46' : '#991b1b'
          }}
        >
          {detectStatus}
        </div>
      )}

      {/* 3. SCHEMA FIELDS TABLE WITH KEY SEQUENCE CHECKBOX */}
      <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
          <span style={{ fontSize: '12px', fontWeight: 800, color: '#0f172a' }}>
            🧱 โครงสร้าง Fields สำหรับสร้างตาราง PostgreSQL ({schemaFields.length} คอลัมน์)
          </span>
          <button
            type="button"
            onClick={handleAddField}
            style={{
              padding: '4px 10px',
              borderRadius: '8px',
              border: '1px solid #0284c7',
              background: '#ffffff',
              color: '#0284c7',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <Plus size={12} />
            เพิ่ม Field
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {schemaFields.map((field, idx) => {
            const isSeqChecked = Boolean(field.isSequenceKey) || (Boolean(sequenceKeyField) && field.name === sequenceKeyField);
            return (
              <div
                key={idx}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(120px, 1.3fr) minmax(130px, 1fr) auto auto',
                  gap: '8px',
                  alignItems: 'center',
                  padding: '6px 8px',
                  borderRadius: '9px',
                  background: isSeqChecked ? '#ecfdf5' : '#f8fafc',
                  border: isSeqChecked ? '1.5px solid #10b981' : '1px solid #e2e8f0'
                }}
              >
                <input
                  type="text"
                  value={field.name}
                  onChange={(e) => handleUpdateField(idx, { name: e.target.value })}
                  placeholder="ชื่อ Field (เช่น id, province)"
                  aria-label={`ชื่อ Field แถวที่ ${idx + 1}`}
                  style={{
                    padding: '6px 8px',
                    borderRadius: '7px',
                    border: '1px solid #cbd5e1',
                    fontSize: '12px',
                    fontFamily: 'monospace',
                    color: '#0f172a',
                    background: '#ffffff'
                  }}
                />

                <select
                  value={field.pgType}
                  onChange={(e) => handleUpdateField(idx, { pgType: e.target.value as ApiSchemaFieldDef['pgType'] })}
                  aria-label={`ชนิดข้อมูล Field แถวที่ ${idx + 1}`}
                  style={{
                    padding: '6px 8px',
                    borderRadius: '7px',
                    border: '1px solid #cbd5e1',
                    fontSize: '12px',
                    fontWeight: 600,
                    color: '#334155',
                    background: '#ffffff'
                  }}
                >
                  {PG_DATA_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>

                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    cursor: 'pointer',
                    fontSize: '11px',
                    fontWeight: 700,
                    color: isSeqChecked ? '#047857' : '#475569',
                    whiteSpace: 'nowrap',
                    padding: '4px 8px',
                    borderRadius: '7px',
                    background: isSeqChecked ? '#d1fae5' : '#ffffff',
                    border: isSeqChecked ? '1px solid #6ee7b7' : '1px solid #e2e8f0'
                  }}
                  title="ติ๊กเลือก Field นี้เป็น Key Sequence / Index สำหรับเช็กข้อมูลใหม่แบบ Incremental"
                >
                  <input
                    type="checkbox"
                    checked={isSeqChecked}
                    onChange={() => handleToggleSequenceKey(idx)}
                    style={{ cursor: 'pointer', accentColor: '#059669' }}
                  />
                  <KeyRound size={11} color={isSeqChecked ? '#047857' : '#64748b'} />
                  <span>Key Index</span>
                </label>

                <button
                  type="button"
                  onClick={() => handleRemoveField(idx)}
                  aria-label={`ลบ Field ${field.name}`}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: '#ef4444',
                    cursor: 'pointer',
                    padding: '4px',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                  title="ลบ Field นี้"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            );
          })}
        </div>

        {/* Collapsible PostgreSQL CREATE TABLE DDL Preview */}
        <div style={{ marginTop: '10px', borderTop: '1px solid #f1f5f9', paddingTop: '8px' }}>
          <button
            type="button"
            onClick={() => setShowDdlPreview((v) => !v)}
            style={{
              border: 'none',
              background: 'transparent',
              color: '#0369a1',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: 0
            }}
          >
            {showDdlPreview ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            <Code2 size={13} />
            <span>พรีวิวคำสั่ง PostgreSQL CREATE TABLE DDL</span>
          </button>

          {showDdlPreview && (
            <pre
              style={{
                margin: '8px 0 0 0',
                padding: '10px 12px',
                borderRadius: '8px',
                background: '#0f172a',
                color: '#e2e8f0',
                fontSize: '11px',
                overflowX: 'auto',
                lineHeight: '1.45'
              }}
            >
              {ddlPreview}
            </pre>
          )}
        </div>
      </div>

      {/* 4. INCREMENTAL API SQL CONFIGURATION (ONLY WHEN SYNC MODE = INCREMENTAL) */}
      {syncMode === 'incremental' && (
        <div
          style={{
            padding: '14px',
            borderRadius: '12px',
            background: '#ecfdf5',
            border: !activeKeyName ? '1.5px solid #f59e0b' : '1.5px solid #6ee7b7',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 800, color: '#065f46' }}>
              <KeyRound size={14} />
              <span>ตั้งค่าคำสั่ง API SQL สำหรับดึงเพิ่มแบบ Incremental</span>
            </div>
            {activeKeyName ? (
              <span style={{ fontSize: '11px', fontWeight: 700, color: '#047857', background: '#d1fae5', padding: '2px 9px', borderRadius: '10px' }}>
                Key Index: <code>{activeKeyName}</code> ({activeKeyType}) • Last Key: <strong>{lastCursorValue || '0 (เริ่มต้น)'}</strong>
              </span>
            ) : (
              <span style={{ fontSize: '11px', fontWeight: 700, color: '#b45309', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <AlertTriangle size={12} />
                กรุณาติ๊ก Checkbox &ldquo;Key Index&rdquo; ที่ Field ด้านบน 1 คอลัมน์
              </span>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#065f46', marginBottom: '4px' }}>
                ชื่อตารางต้นทาง (Source Table สำหรับ SQL)
              </label>
              <input
                type="text"
                value={sourceTableName}
                onChange={(e) => onChange({ sourceTableName: e.target.value })}
                placeholder="เช่น tb_traffic_accidents"
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: '8px',
                  border: '1px solid #a7f3d0',
                  background: '#ffffff',
                  fontSize: '12px',
                  fontFamily: 'monospace',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#065f46', marginBottom: '4px' }}>
                วิธีส่งคำสั่ง API SQL ไปยัง Endpoint
              </label>
              <select
                value={sqlDeliveryMode}
                onChange={(e) => onChange({ sqlDeliveryMode: e.target.value as 'post_body' | 'query_string' })}
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: '8px',
                  border: '1px solid #a7f3d0',
                  background: '#ffffff',
                  fontSize: '12px',
                  fontWeight: 600,
                  boxSizing: 'border-box'
                }}
              >
                <option value="post_body">POST JSON Body ({'{ sql, key_field, last_key }'})</option>
                <option value="query_string">GET Query String (?sql=...&amp;key_field=...&amp;last_key=...)</option>
              </select>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#065f46', marginBottom: '4px' }}>
              SQL Query Template (ใช้ตัวแปร <code>{'{{source_table}}'}</code>, <code>{'{{key_field}}'}</code>, <code>{'{{last_key}}'}</code>)
            </label>
            <textarea
              rows={2}
              value={sqlQueryTemplate}
              onChange={(e) => onChange({ sqlQueryTemplate: e.target.value })}
              placeholder="SELECT * FROM {{source_table}} WHERE {{key_field}} > {{last_key}} ORDER BY {{key_field}} ASC"
              style={{
                width: '100%',
                padding: '8px 10px',
                borderRadius: '8px',
                border: '1px solid #a7f3d0',
                background: '#ffffff',
                fontSize: '12px',
                fontFamily: 'monospace',
                boxSizing: 'border-box',
                resize: 'vertical'
              }}
            />
          </div>

          <div>
            <div style={{ fontSize: '10px', fontWeight: 700, color: '#047857', marginBottom: '4px' }}>
              ⚡ ตัวอย่างคำสั่ง API SQL ที่จะส่งในรอบถัดไป (พร้อม Fallback Filter ฝั่ง Server กันข้อมูลซ้ำ):
            </div>
            <pre
              style={{
                margin: 0,
                padding: '8px 10px',
                borderRadius: '8px',
                background: '#064e3b',
                color: '#d1fae5',
                fontSize: '11px',
                overflowX: 'auto',
                whiteSpace: 'pre-wrap'
              }}
            >
              {renderedIncrementalSql}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
