import React, { useState, useEffect } from 'react';
import { FileBarChart2, Sparkles, ArrowRight } from 'lucide-react';
import {
  getCurrentUserProfile,
  isAdminAuthenticated,
  onAdminAuthChange,
  onUserProfileChange
} from '../utils/adminAuthService';

export interface ReportActionBarProps {
  onCreateReport: () => void;
  contextLabel?: string;
  tierLabel?: string;
  compact?: boolean;
}

function checkIsAdminAccount(): boolean {
  const profile = getCurrentUserProfile();
  return Boolean(profile.isAdmin && profile.role === 'admin' && isAdminAuthenticated());
}

/**
 * แถบปุ่ม "สร้างรายงาน (Report)" วางอยู่ด้านล่างของโซน Account A1/A2/A3 และในทุกหน้าของหมวดวิเคราะห์/Synergy
 * สงวนสิทธิ์มองเห็นและใช้งานเฉพาะบัญชีผู้ดูแลระบบ (Account Admin Only) เท่านั้น
 */
export const ReportActionBar: React.FC<ReportActionBarProps> = ({
  onCreateReport,
  contextLabel,
  tierLabel,
  compact = false
}) => {
  const [isAdmin, setIsAdmin] = useState<boolean>(() => checkIsAdminAccount());

  useEffect(() => {
    const syncAdmin = () => setIsAdmin(checkIsAdminAccount());
    const unsubAuth = onAdminAuthChange(syncAdmin);
    const unsubProfile = onUserProfileChange(syncAdmin);
    return () => {
      unsubAuth();
      unsubProfile();
    };
  }, []);

  if (!isAdmin) return null;

  return (
    <div
      data-export-ignore="true"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px',
        padding: compact ? '10px 16px' : '12px 20px',
        borderRadius: '14px',
        background: 'linear-gradient(135deg, #f8fafc 0%, #eff6ff 100%)',
        border: '1.5px solid #bfdbfe',
        boxShadow: '0 2px 10px rgba(37, 99, 235, 0.08)',
        marginBottom: compact ? '12px' : '14px',
        fontFamily: "'Kanit', sans-serif"
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', minWidth: 0 }}>
        <div
          style={{
            width: '34px',
            height: '34px',
            borderRadius: '10px',
            background: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)',
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}
        >
          <FileBarChart2 size={18} />
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span>ส่งออกข้อมูลหน้านี้ไปจัดทำรายงาน &amp; สไลด์นำเสนอ</span>
            {tierLabel && (
              <span
                style={{
                  fontSize: '12px',
                  fontWeight: 700,
                  color: '#1d4ed8',
                  background: '#dbeafe',
                  padding: '2px 9px',
                  borderRadius: '999px'
                }}
              >
                {tierLabel}
              </span>
            )}
          </div>
          <div style={{ fontSize: '13px', color: '#475569' }}>
            {contextLabel || 'แปลงข้อมูลและกราฟทั้งหมดเป็นรูปแบบรายงานปลอดภาพพื้นหลัง ปรับแต่ง Layout/กราฟ/AI และ Export เป็น Word, PDF, PowerPoint ได้ทันที'}
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onCreateReport}
        style={{
          padding: '10px 20px',
          borderRadius: '11px',
          border: 'none',
          background: 'linear-gradient(135deg, #1d4ed8 0%, #0284c7 100%)',
          color: '#ffffff',
          fontSize: '14.5px',
          fontWeight: 800,
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
          boxShadow: '0 4px 14px rgba(37, 99, 235, 0.30)',
          whiteSpace: 'nowrap',
          fontFamily: "'Kanit', sans-serif",
          transition: 'transform 0.14s ease, box-shadow 0.14s ease'
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.transform = 'translateY(-1px)';
          e.currentTarget.style.boxShadow = '0 6px 18px rgba(37, 99, 235, 0.38)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = 'none';
          e.currentTarget.style.boxShadow = '0 4px 14px rgba(37, 99, 235, 0.30)';
        }}
        title="ส่งข้อมูลทั้งหมดไปเปิดจัดทำรายงานในเมนู รายงาน"
      >
        <Sparkles size={16} />
        <span>Report</span>
        <ArrowRight size={15} />
      </button>
    </div>
  );
};
