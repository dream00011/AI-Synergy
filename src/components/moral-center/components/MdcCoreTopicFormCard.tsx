import React, { useState, useEffect } from 'react';
import {
  Database,
  Layers,
  Building2,
  Users,
  BookOpen,
  Heart,
  ShieldCheck,
  Sparkles,
  Compass,
  Landmark,
  TrendingUp,
  Globe,
  Check,
  X,
  Plus,
  UploadCloud
} from 'lucide-react';
import type { MdcCoreTopicRecord } from '../data/dataCleansingService';

export const MDC_TOPIC_ICON_OPTIONS = [
  { id: 'Database', label: 'ฐานข้อมูล' },
  { id: 'Layers', label: 'หมวดหมู่' },
  { id: 'Building2', label: 'องค์กรคุณธรรม' },
  { id: 'Users', label: 'ชุมชน/เครือข่าย' },
  { id: 'BookOpen', label: 'วิชาการ/วิจัย' },
  { id: 'Heart', label: 'จิตอาสา/สังคม' },
  { id: 'ShieldCheck', label: 'ธรรมาภิบาล' },
  { id: 'Sparkles', label: 'นวัตกรรมคุณธรรม' },
  { id: 'Compass', label: 'นโยบาย/ยุทธศาสตร์' },
  { id: 'Landmark', label: 'ภาครัฐ/จังหวัด' },
  { id: 'TrendingUp', label: 'ตัวชี้วัด/KPI' },
  { id: 'Globe', label: 'เครือข่ายสากล' }
] as const;

export const MDC_TOPIC_COLOR_OPTIONS = [
  { hex: '#0284c7', label: 'น้ำเงิน' },
  { hex: '#7c3aed', label: 'ม่วง' },
  { hex: '#d97706', label: 'อำพัน' },
  { hex: '#059669', label: 'เขียวมรกต' },
  { hex: '#e11d48', label: 'แดงกุหลาบ' },
  { hex: '#0891b2', label: 'ฟ้าอมเขียว' },
  { hex: '#4f46e5', label: 'คราม' },
  { hex: '#ea580c', label: 'ส้ม' }
] as const;

export function renderMdcTopicIcon(iconName: string, size = 16, color = '#ffffff') {
  switch (iconName) {
    case 'Layers':
      return <Layers size={size} color={color} />;
    case 'Building2':
      return <Building2 size={size} color={color} />;
    case 'Users':
      return <Users size={size} color={color} />;
    case 'BookOpen':
      return <BookOpen size={size} color={color} />;
    case 'Heart':
      return <Heart size={size} color={color} />;
    case 'ShieldCheck':
      return <ShieldCheck size={size} color={color} />;
    case 'Sparkles':
      return <Sparkles size={size} color={color} />;
    case 'Compass':
      return <Compass size={size} color={color} />;
    case 'Landmark':
      return <Landmark size={size} color={color} />;
    case 'TrendingUp':
      return <TrendingUp size={size} color={color} />;
    case 'Globe':
      return <Globe size={size} color={color} />;
    default:
      return <Database size={size} color={color} />;
  }
}

export interface MdcCoreTopicFormCardProps {
  editingTopic?: MdcCoreTopicRecord | null;
  compact?: boolean;
  isSaving?: boolean;
  onSave: (payload: {
    id?: string;
    title: string;
    description: string;
    iconName: string;
    color: string;
  }) => Promise<void> | void;
  onSaveAndImport?: (payload: {
    id?: string;
    title: string;
    description: string;
    iconName: string;
    color: string;
  }) => Promise<void> | void;
  onCancel: () => void;
}

export const MdcCoreTopicFormCard: React.FC<MdcCoreTopicFormCardProps> = ({
  editingTopic = null,
  compact = false,
  isSaving = false,
  onSave,
  onSaveAndImport,
  onCancel
}) => {
  const [title, setTitle] = useState(editingTopic?.title || '');
  const [description, setDescription] = useState(editingTopic?.description || '');
  const [iconName, setIconName] = useState(editingTopic?.iconName || 'Building2');
  const [color, setColor] = useState(editingTopic?.color || '#0891b2');
  const [errMsg, setErrMsg] = useState('');

  useEffect(() => {
    setTitle(editingTopic?.title || '');
    setDescription(editingTopic?.description || '');
    setIconName(editingTopic?.iconName || 'Building2');
    setColor(editingTopic?.color || '#0891b2');
    setErrMsg('');
  }, [editingTopic]);

  const buildValidatedPayload = () => {
    const trimmed = title.trim();
    if (!trimmed) {
      setErrMsg('กรุณาระบุชื่อหัวข้อข้อมูลศูนย์คุณธรรม');
      return null;
    }
    setErrMsg('');
    return {
      id: editingTopic?.id,
      title: trimmed,
      description:
        description.trim() ||
        `คลังชุดข้อมูลภายในศูนย์คุณธรรม หมวด "${trimmed}" สำหรับเตรียมข้อมูล 6 ขั้นตอนและวิเคราะห์ Synergy`,
      iconName,
      color
    };
  };

  const handleSubmit = async () => {
    const payload = buildValidatedPayload();
    if (!payload) return;
    await onSave(payload);
  };

  const handleSubmitAndImport = async () => {
    const payload = buildValidatedPayload();
    if (!payload) return;
    if (onSaveAndImport) {
      await onSaveAndImport(payload);
    } else {
      await onSave(payload);
    }
  };

  return (
    <div
      style={{
        background: compact ? '#f8fafc' : 'linear-gradient(135deg, #ffffff 0%, #f0f9ff 100%)',
        borderRadius: compact ? '14px' : '18px',
        border: `2px solid ${color}`,
        padding: compact ? '16px' : '22px',
        boxShadow: compact ? '0 4px 14px rgba(2, 132, 199, 0.08)' : '0 8px 26px rgba(2, 132, 199, 0.12)',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px'
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          borderBottom: '1px solid #e2e8f0',
          paddingBottom: '10px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '10px',
              background: color,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            {renderMdcTopicIcon(iconName, 17, '#ffffff')}
          </div>
          <div>
            <h4 style={{ margin: 0, fontSize: compact ? '14px' : '15px', fontWeight: 800, color: '#0f172a' }}>
              {editingTopic ? `✏️ แก้ไขหัวข้อ: ${editingTopic.title}` : '➕ สร้างหัวข้อใหม่ของศูนย์คุณธรรม (Custom MDC Topic)'}
            </h4>
            <p style={{ margin: '2px 0 0 0', fontSize: '11px', color: '#64748b' }}>
              บันทึกถาวรลงฐานข้อมูล PostgreSQL (DB-MDC) แชร์ทุกเครื่อง พร้อมนำเข้าไฟล์ Excel/CSV และทำ Clean 6 ขั้นตอนได้ทันที
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCancel}
          style={{
            background: '#ffffff',
            border: '1px solid #cbd5e1',
            borderRadius: '8px',
            padding: '5px 10px',
            cursor: 'pointer',
            color: '#64748b',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            fontSize: '12px',
            fontWeight: 700
          }}
        >
          <X size={14} />
          ปิด
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
        <div>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#1e293b', marginBottom: '5px' }}>
            ชื่อหัวข้อข้อมูลศูนย์คุณธรรม *
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (errMsg) setErrMsg('');
            }}
            placeholder="เช่น องค์กรคุณธรรมต้นแบบ, ชุมชนคุณธรรม, เครือข่ายเยาวชนคุณธรรม"
            style={{
              width: '100%',
              padding: '9px 12px',
              borderRadius: '10px',
              border: errMsg ? '1.5px solid #dc2626' : '1px solid #cbd5e1',
              background: '#ffffff',
              fontSize: '13px',
              fontWeight: 600,
              boxSizing: 'border-box'
            }}
          />
          {errMsg && <div style={{ color: '#dc2626', fontSize: '11px', fontWeight: 700, marginTop: '4px' }}>{errMsg}</div>}
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#1e293b', marginBottom: '5px' }}>
            คำอธิบายหัวข้อ (ไม่บังคับ)
          </label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="เช่น ข้อมูลการประเมินและรายชื่อองค์กรคุณธรรมทั่วประเทศ พ.ศ. 2566–2569"
            style={{
              width: '100%',
              padding: '9px 12px',
              borderRadius: '10px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              fontSize: '13px',
              boxSizing: 'border-box'
            }}
          />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
        <div>
          <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#475569', marginBottom: '6px' }}>
            เลือกไอคอนประจำหัวข้อ
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {MDC_TOPIC_ICON_OPTIONS.map((opt) => {
              const active = iconName === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setIconName(opt.id)}
                  title={opt.label}
                  style={{
                    padding: '5px 9px',
                    borderRadius: '8px',
                    border: active ? `2px solid ${color}` : '1px solid #cbd5e1',
                    background: active ? `${color}15` : '#ffffff',
                    color: active ? color : '#475569',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  {renderMdcTopicIcon(opt.id, 13, active ? color : '#64748b')}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#475569', marginBottom: '6px' }}>
            เลือกสีธีมประจำหัวข้อ
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            {MDC_TOPIC_COLOR_OPTIONS.map((c) => {
              const active = color === c.hex;
              return (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setColor(c.hex)}
                  title={c.label}
                  style={{
                    padding: '5px 10px',
                    borderRadius: '999px',
                    border: active ? `2px solid ${c.hex}` : '1px solid #e2e8f0',
                    background: active ? c.hex : '#ffffff',
                    color: active ? '#ffffff' : '#334155',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <span
                    style={{
                      width: '10px',
                      height: '10px',
                      borderRadius: '50%',
                      background: active ? '#ffffff' : c.hex,
                      display: 'inline-block'
                    }}
                  />
                  <span>{c.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', flexWrap: 'wrap', paddingTop: '6px', borderTop: '1px solid #e2e8f0' }}>
        <button
          type="button"
          onClick={onCancel}
          style={{
            padding: '8px 16px',
            borderRadius: '10px',
            border: '1px solid #cbd5e1',
            background: '#ffffff',
            color: '#475569',
            fontSize: '12px',
            fontWeight: 700,
            cursor: 'pointer'
          }}
        >
          ยกเลิก
        </button>

        {!editingTopic && onSaveAndImport ? (
          <>
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSubmit}
              style={{
                padding: '8px 16px',
                borderRadius: '10px',
                border: `1.5px solid ${color}`,
                background: '#ffffff',
                color: color,
                fontSize: '12px',
                fontWeight: 800,
                cursor: isSaving ? 'wait' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                opacity: isSaving ? 0.75 : 1
              }}
            >
              <Plus size={14} />
              <span>{isSaving ? 'กำลังบันทึก...' : 'บันทึกหัวข้อใหม่'}</span>
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSubmitAndImport}
              style={{
                padding: '8px 18px',
                borderRadius: '10px',
                border: 'none',
                background: color,
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: 800,
                cursor: isSaving ? 'wait' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                opacity: isSaving ? 0.75 : 1,
                boxShadow: `0 4px 12px ${color}40`
              }}
            >
              <UploadCloud size={14} />
              <span>{isSaving ? 'กำลังบันทึก...' : 'บันทึกและนำเข้า CSV/Excel ทันที'}</span>
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSubmit}
            style={{
              padding: '8px 18px',
              borderRadius: '10px',
              border: 'none',
              background: color,
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: 800,
              cursor: isSaving ? 'wait' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              opacity: isSaving ? 0.75 : 1,
              boxShadow: `0 4px 12px ${color}40`
            }}
          >
            {editingTopic ? <Check size={14} /> : <Plus size={14} />}
            <span>{isSaving ? 'กำลังบันทึก...' : editingTopic ? 'บันทึกการแก้ไขหัวข้อ' : 'สร้างหัวข้อใหม่และเลือกทันที'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
