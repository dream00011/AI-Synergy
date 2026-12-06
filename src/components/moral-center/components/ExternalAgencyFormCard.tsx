import React, { useEffect, useState } from 'react';
import { Building2, Check, Globe, Plus, UploadCloud, X } from 'lucide-react';
import type { ExternalPartnerAgencyRecord } from '../data/dataCleansingService';

export interface ExternalAgencyFormCardProps {
  editingAgency?: ExternalPartnerAgencyRecord | null;
  isSaving?: boolean;
  onSave: (payload: {
    id?: string;
    name: string;
    shortName: string;
    website: string;
    description: string;
  }) => Promise<void> | void;
  onSaveAndImport?: (payload: {
    id?: string;
    name: string;
    shortName: string;
    website: string;
    description: string;
  }) => Promise<void> | void;
  onCancel: () => void;
}

export const ExternalAgencyFormCard: React.FC<ExternalAgencyFormCardProps> = ({
  editingAgency = null,
  isSaving = false,
  onSave,
  onSaveAndImport,
  onCancel
}) => {
  const [name, setName] = useState(editingAgency?.name || '');
  const [shortName, setShortName] = useState(editingAgency?.shortName || '');
  const [website, setWebsite] = useState(editingAgency?.website || '');
  const [description, setDescription] = useState(editingAgency?.description || '');
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    setName(editingAgency?.name || '');
    setShortName(editingAgency?.shortName || '');
    setWebsite(editingAgency?.website || '');
    setDescription(editingAgency?.description || '');
    setErrorText(null);
  }, [editingAgency]);

  const buildValidatedPayload = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorText('กรุณาระบุชื่อหน่วยงานเจ้าของข้อมูล');
      return null;
    }
    setErrorText(null);
    return {
      id: editingAgency?.id,
      name: trimmedName,
      shortName: shortName.trim(),
      website: website.trim(),
      description: description.trim()
    };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = buildValidatedPayload();
    if (!payload) return;
    await onSave(payload);
  };

  const handleSubmitAndImport = async () => {
    if (!onSaveAndImport) return;
    const payload = buildValidatedPayload();
    if (!payload) return;
    await onSaveAndImport(payload);
  };

  return (
    <form
      onSubmit={handleSubmit}
      style={{
        background: 'linear-gradient(135deg, #ffffff 0%, #f0fdf4 100%)',
        borderRadius: '16px',
        border: '2px solid #059669',
        padding: '20px',
        boxShadow: '0 8px 24px rgba(5, 150, 105, 0.12)',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px'
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          borderBottom: '1px solid #d1fae5',
          paddingBottom: '12px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            <Building2 size={18} color="#ffffff" />
          </div>
          <div>
            <h4 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
              {editingAgency ? '✏️ แก้ไขข้อมูลหน่วยงานพันธมิตร' : '🏢 เพิ่มหน่วยงานภายนอกใหม่ (External Partner Agency)'}
            </h4>
            <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#475569' }}>
              บันทึกถาวรลง PostgreSQL (DB-MDC) พร้อมแสดงในรายการหน่วยงานและ Drop Down นำเข้าไฟล์ Excel/CSV &amp; API Service อัตโนมัติ
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onCancel}
          style={{
            background: '#f1f5f9',
            border: 'none',
            borderRadius: '8px',
            padding: '6px 10px',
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
          <span>ปิด</span>
        </button>
      </div>

      {/* Form Inputs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '12px' }}>
        <div>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
            ชื่อหน่วยงานเจ้าของข้อมูล *
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="เช่น สำนักงานสถิติแห่งชาติ, กรมอนามัย, กระทรวงพลังงาน"
            style={{
              width: '100%',
              padding: '9px 12px',
              borderRadius: '9px',
              border: errorText ? '1.5px solid #dc2626' : '1px solid #cbd5e1',
              background: '#ffffff',
              fontSize: '13px',
              color: '#0f172a',
              boxSizing: 'border-box',
              outline: 'none'
            }}
          />
          {errorText && (
            <div style={{ fontSize: '11px', color: '#dc2626', fontWeight: 700, marginTop: '4px' }}>{errorText}</div>
          )}
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
            ชื่อย่อหน่วยงาน (ไม่บังคับ)
          </label>
          <input
            type="text"
            value={shortName}
            onChange={(e) => setShortName(e.target.value)}
            placeholder="เช่น สสช., กอ., พน."
            style={{
              width: '100%',
              padding: '9px 12px',
              borderRadius: '9px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              fontSize: '13px',
              color: '#0f172a',
              boxSizing: 'border-box',
              outline: 'none'
            }}
          />
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
            เว็บไซต์แหล่งข้อมูล (ไม่บังคับ)
          </label>
          <div style={{ position: 'relative' }}>
            <Globe
              size={14}
              color="#94a3b8"
              style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://www.nso.go.th"
              style={{
                width: '100%',
                padding: '9px 12px 9px 30px',
                borderRadius: '9px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                fontSize: '13px',
                color: '#0f172a',
                boxSizing: 'border-box',
                outline: 'none'
              }}
            />
          </div>
        </div>
      </div>

      <div>
        <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
          คำอธิบาย / หมายเหตุเกี่ยวกับชุดข้อมูลของหน่วยงาน (ไม่บังคับ)
        </label>
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="เช่น ข้อมูลสถิติเศรษฐกิจและสังคมระดับจังหวัดสำหรับใช้วิเคราะห์ร่วมกับดัชนีคุณธรรม"
          style={{
            width: '100%',
            padding: '9px 12px',
            borderRadius: '9px',
            border: '1px solid #cbd5e1',
            background: '#ffffff',
            fontSize: '13px',
            color: '#0f172a',
            boxSizing: 'border-box',
            outline: 'none'
          }}
        />
      </div>

      {/* Footer Actions */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: '8px',
          flexWrap: 'wrap',
          paddingTop: '4px'
        }}
      >
        <button
          type="button"
          onClick={onCancel}
          style={{
            padding: '8px 16px',
            borderRadius: '9px',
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

        <button
          type="submit"
          disabled={isSaving}
          style={{
            padding: '8px 18px',
            borderRadius: '9px',
            border: 'none',
            background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
            color: '#ffffff',
            fontSize: '12px',
            fontWeight: 800,
            cursor: isSaving ? 'wait' : 'pointer',
            opacity: isSaving ? 0.7 : 1,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            boxShadow: '0 3px 10px rgba(5, 150, 105, 0.25)'
          }}
        >
          {editingAgency ? <Check size={14} /> : <Plus size={14} />}
          <span>{isSaving ? 'กำลังบันทึก...' : editingAgency ? 'บันทึกการแก้ไข' : 'บันทึกหน่วยงาน'}</span>
        </button>

        {!editingAgency && onSaveAndImport && (
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSubmitAndImport}
            style={{
              padding: '8px 18px',
              borderRadius: '9px',
              border: '1.5px solid #0284c7',
              background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: 800,
              cursor: isSaving ? 'wait' : 'pointer',
              opacity: isSaving ? 0.7 : 1,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 3px 10px rgba(2, 132, 199, 0.25)'
            }}
          >
            <UploadCloud size={14} />
            <span>{isSaving ? 'กำลังบันทึก...' : 'บันทึกและนำเข้า CSV/Excel ทันที'}</span>
          </button>
        )}
      </div>
    </form>
  );
};
