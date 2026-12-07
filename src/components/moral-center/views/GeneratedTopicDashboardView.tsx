import React, { useState, useEffect } from 'react';
import { Loader2, Sparkles, ArrowLeft, Database } from 'lucide-react';
import { MdcTopSearchBar } from '../components/MdcTopSearchBar';
import { MdcTopSubmenuBar, type MdcSubmenuCardItem } from '../components/MdcTopSubmenuBar';
import { GeneratedTopicDashboardRenderer } from '../components/GeneratedTopicDashboardRenderer';
import { renderMdcTopicIcon } from '../components/MdcCoreTopicFormCard';
import {
  fetchGeneratedDashboardsFromApi,
  onGeneratedDashboardsUpdated,
  type GeneratedDashboardRecord
} from '../data/aiDashboardGeneratorService';
import { exportDashboardToPdf } from '../utils/dashboardExportUtils';

export interface GeneratedTopicDashboardViewProps {
  topicId: string;
  onNavigatePage: (pageId: string) => void;
}

export const GeneratedTopicDashboardView: React.FC<GeneratedTopicDashboardViewProps> = ({
  topicId,
  onNavigatePage
}) => {
  const [record, setRecord] = useState<GeneratedDashboardRecord | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [activeSubTab, setActiveSubTab] = useState<'overview'>('overview');

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setIsLoading(true);
      try {
        const list = await fetchGeneratedDashboardsFromApi(topicId);
        if (mounted) {
          setRecord(list[0] || null);
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    };
    load();
    const unsub = onGeneratedDashboardsUpdated(load);
    return () => {
      mounted = false;
      unsub();
    };
  }, [topicId]);

  const topicTitle = record?.topicTitle || 'แดชบอร์ดศูนย์คุณธรรม';
  const topicColor = record?.topicColor || '#0284c7';
  const topicIcon = record?.topicIcon || 'BarChart3';

  const submenuItems: MdcSubmenuCardItem[] = [
    {
      key: 'overview',
      name: 'ภาพรวม',
      colorType: 'sky',
      icon: renderMdcTopicIcon(topicIcon, 20, topicColor),
      isActive: activeSubTab === 'overview',
      onClick: () => setActiveSubTab('overview')
    }
  ];

  return (
    <div className="mdc-layout-root">
      <div className="mdc-main-dashboard-pane">
        {/* Top Horizontal Pillar Menu Bar (4 Built-in Pillars + Generated Custom Topic Menus) */}
        <MdcTopSearchBar
          activePillar={`custom-dashboard:${topicId}`}
          onNavigatePillar={onNavigatePage}
          defaultTitle={record?.dashboardSpec?.dashboardTitle || topicTitle}
          defaultSubtitle={record?.dashboardSpec?.subtitle || 'แดชบอร์ดสรุปภาพรวมจากชุดข้อมูลศูนย์คุณธรรม'}
          onExportPdf={() =>
            exportDashboardToPdf({
              sectorTitle: 'ศูนย์คุณธรรม (องค์การมหาชน)',
              viewTitle: record?.dashboardSpec?.dashboardTitle || topicTitle,
              viewSubtitle: record?.dashboardSpec?.subtitle || topicTitle
            })
          }
        />

        {/* Top Submenu Card Bar featuring the "ภาพรวม" button */}
        <MdcTopSubmenuBar
          title={`มิติการวิเคราะห์ข้อมูล${topicTitle}`}
          items={submenuItems}
        />

        {/* Main Content Body inside "ภาพรวม" */}
        <div
          className="mdc-dashboard-body"
          style={{
            padding: '16px 24px 40px 24px',
            maxWidth: '1440px',
            margin: '0 auto',
            width: '100%',
            boxSizing: 'border-box'
          }}
        >
          {isLoading ? (
            <div
              style={{
                background: '#ffffff',
                borderRadius: '18px',
                border: '1px solid #e2e8f0',
                padding: '64px 24px',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '12px',
                color: '#475569',
                fontFamily: "'Kanit', sans-serif"
              }}
            >
              <Loader2 size={32} color={topicColor} className="spin" />
              <div style={{ fontSize: '15px', fontWeight: 700 }}>กำลังโหลดแดชบอร์ด &ldquo;{topicTitle}&rdquo;...</div>
            </div>
          ) : !record ? (
            <div
              style={{
                background: '#ffffff',
                borderRadius: '18px',
                border: '1.5px dashed #cbd5e1',
                padding: '56px 24px',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '12px',
                fontFamily: "'Kanit', sans-serif"
              }}
            >
              <Sparkles size={34} color="#94a3b8" />
              <div style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                ยังไม่มี Dashboard ที่สร้างไว้สำหรับหัวข้อนี้
              </div>
              <p style={{ margin: 0, fontSize: '13px', color: '#64748b', maxWidth: '480px', lineHeight: 1.6 }}>
                คุณสามารถเข้าไปที่หน้าคลังข้อมูล (Dataset Hub) → ข้อมูลของศูนย์คุณธรรม แล้วเปิด Zone Generate Dashboard เพื่อใส่ Prompt ให้ AI สร้างแดชบอร์ดได้ทันที
              </p>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={() => onNavigatePage('datasets')}
                  style={{
                    padding: '9px 18px',
                    borderRadius: '10px',
                    border: 'none',
                    background: '#2563eb',
                    color: '#ffffff',
                    fontSize: '13px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Database size={15} />
                  <span>ไปที่คลังข้อมูล (Dataset Hub)</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigatePage('moral-analysis')}
                  style={{
                    padding: '9px 16px',
                    borderRadius: '10px',
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    color: '#475569',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <ArrowLeft size={15} />
                  <span>กลับหน้าวิเคราะห์</span>
                </button>
              </div>
            </div>
          ) : (
            <GeneratedTopicDashboardRenderer
              record={record}
              onOpenDatasetHub={() => onNavigatePage('datasets')}
            />
          )}
        </div>
      </div>
    </div>
  );
};
