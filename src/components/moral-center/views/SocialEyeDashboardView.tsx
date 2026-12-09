import React, { useState } from 'react';
import {
  Eye,
  ExternalLink,
  RefreshCw,
  Maximize2,
  Minimize2,
  Database,
  Radio,
  ShieldCheck
} from 'lucide-react';
import { useMoralTheme } from '../utils/moralThemeManager';

export interface SocialEyeDashboardViewProps {
  onNavigatePage?: (pageId: string) => void;
}

const SOCIAL_EYE_LIVE_URL = 'https://socialeye.addpay.in.th/';

export const SocialEyeDashboardView: React.FC<SocialEyeDashboardViewProps> = () => {
  const { isThaiModern, isFamily } = useMoralTheme();
  const [iframeKey, setIframeKey] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isExpanded, setIsExpanded] = useState<boolean>(false);

  const pageBg = isFamily ? '#fffaf5' : isThaiModern ? '#faf8f5' : '#f1f5f9';
  const cardBg = '#ffffff';
  const borderColor = isThaiModern ? '#e7dfd3' : '#e2e8f0';
  const textPrimary = '#0f172a';
  const textSecondary = '#475569';

  const handleReload = () => {
    setIsLoading(true);
    setIframeKey((prev) => prev + 1);
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: isExpanded ? '100vh' : 'calc(100vh - 24px)',
        width: isExpanded ? '100vw' : '100%',
        position: isExpanded ? 'fixed' : 'relative',
        top: isExpanded ? 0 : undefined,
        left: isExpanded ? 0 : undefined,
        zIndex: isExpanded ? 9999 : 1,
        backgroundColor: pageBg,
        overflow: 'hidden'
      }}
    >
      {/* Top Integration Bar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          padding: '12px 20px',
          backgroundColor: cardBg,
          borderBottom: `1px solid ${borderColor}`,
          flexShrink: 0
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #1e3a8a 0%, #0284c7 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ffffff',
              flexShrink: 0
            }}
          >
            <Eye size={20} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h1
                style={{
                  margin: 0,
                  fontSize: '17px',
                  fontWeight: 700,
                  color: textPrimary,
                  lineHeight: 1.2
                }}
              >
                SocialEye — ระบบติดตามดัชนีคุณธรรม 5 ด้านจากสื่อออนไลน์
              </h1>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '2px 10px',
                  borderRadius: '999px',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  backgroundColor: '#ecfdf5',
                  color: '#047857',
                  border: '1px solid #a7f3d0'
                }}
              >
                <Radio size={12} />
                Live Platform (PostgreSQL + pgvector + Neo4j)
              </span>
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                marginTop: '3px',
                fontSize: '12px',
                color: textSecondary,
                flexWrap: 'wrap'
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <Database size={12} />
                เชื่อมต่อโดยตรง: {SOCIAL_EYE_LIVE_URL}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <ShieldCheck size={12} />
                รองรับดัชนี 5 ด้าน • แผนที่ 77 จังหวัด • Entity Graph • Google Trends • AI Q&amp;A • ศูนย์วัดคุณภาพ
              </span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          <button
            type="button"
            onClick={handleReload}
            title="รีเฟรชหน้าจอ SocialEye"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 12px',
              borderRadius: '8px',
              border: `1px solid ${borderColor}`,
              backgroundColor: cardBg,
              color: textPrimary,
              fontSize: '12.5px',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            <RefreshCw size={14} />
            รีเฟรช
          </button>

          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            title={isExpanded ? 'ย่อกลับสู่ขนาดปกติ' : 'ขยายเต็มหน้าจอ'}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 12px',
              borderRadius: '8px',
              border: `1px solid ${borderColor}`,
              backgroundColor: cardBg,
              color: textPrimary,
              fontSize: '12.5px',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            {isExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            {isExpanded ? 'ย่อขนาด' : 'เต็มหน้าจอ'}
          </button>

          <a
            href={SOCIAL_EYE_LIVE_URL}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 14px',
              borderRadius: '8px',
              background: 'linear-gradient(135deg, #1e3a8a 0%, #0284c7 100%)',
              color: '#ffffff',
              fontSize: '12.5px',
              fontWeight: 700,
              textDecoration: 'none'
            }}
          >
            <ExternalLink size={14} />
            เปิดแท็บใหม่
          </a>
        </div>
      </div>

      {/* Live SocialEye Platform Container */}
      <div style={{ position: 'relative', flex: 1, width: '100%', backgroundColor: '#f8fafc' }}>
        {isLoading && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '10px',
              backgroundColor: 'rgba(248, 250, 252, 0.92)',
              zIndex: 5,
              pointerEvents: 'none'
            }}
          >
            <RefreshCw size={26} color="#0284c7" className="animate-spin" />
            <div style={{ fontSize: '14px', fontWeight: 600, color: textPrimary }}>
              กำลังโหลดแพลตฟอร์ม SocialEye จริง (socialeye.addpay.in.th)...
            </div>
          </div>
        )}

        <iframe
          key={iframeKey}
          src={SOCIAL_EYE_LIVE_URL}
          title="SocialEye — ระบบติดตามดัชนีคุณธรรม 5 ด้านจากสื่อออนไลน์"
          onLoad={() => setIsLoading(false)}
          style={{
            width: '100%',
            height: '100%',
            border: 'none',
            display: 'block'
          }}
          allow="clipboard-read; clipboard-write; fullscreen"
        />
      </div>
    </div>
  );
};

export default SocialEyeDashboardView;
