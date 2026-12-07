import React, { useState, useEffect, useMemo } from 'react';
import { Loader2, Sparkles, ArrowLeft, Database, Repeat } from 'lucide-react';
import { MdcTopSearchBar } from '../components/MdcTopSearchBar';
import { MdcTopSubmenuBar, type MdcSubmenuCardItem } from '../components/MdcTopSubmenuBar';
import { GeneratedTopicDashboardRenderer } from '../components/GeneratedTopicDashboardRenderer';
import { GeneratedSynergyDashboardView } from '../components/GeneratedSynergyDashboardView';
import { ReportActionBar } from '../report/ReportActionBar';
import { buildReportFromGeneratedTopicOverview } from '../report/reportSnapshotBuilder';
import { openReportInStudio } from '../report/reportStorageService';
import { renderMdcTopicIcon } from '../components/MdcCoreTopicFormCard';
import {
  fetchGeneratedDashboardsFromApi,
  onGeneratedDashboardsUpdated,
  type GeneratedDashboardRecord
} from '../data/aiDashboardGeneratorService';
import {
  fetchGeneratedSynergyDashboardsFromApi,
  onGeneratedSynergyDashboardsUpdated,
  type GeneratedSynergyDashboardRecord
} from '../data/aiSynergyDashboardGeneratorService';
import { exportDashboardToPdf } from '../utils/dashboardExportUtils';

export interface GeneratedTopicDashboardViewProps {
  topicId: string;
  onNavigatePage: (pageId: string) => void;
}

const SYNERGY_CARD_COLORS: Array<MdcSubmenuCardItem['colorType']> = [
  'teal',
  'amber',
  'purple',
  'blue',
  'lilac'
];

export const GeneratedTopicDashboardView: React.FC<GeneratedTopicDashboardViewProps> = ({
  topicId,
  onNavigatePage
}) => {
  const [record, setRecord] = useState<GeneratedDashboardRecord | null>(null);
  const [publishedSynergies, setPublishedSynergies] = useState<GeneratedSynergyDashboardRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [activeSubTab, setActiveSubTab] = useState<string>('overview');

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setIsLoading(true);
      try {
        const [overviewList, synergyList] = await Promise.all([
          fetchGeneratedDashboardsFromApi(topicId),
          fetchGeneratedSynergyDashboardsFromApi({ domainId: topicId, publishedOnly: true })
        ]);
        if (mounted) {
          const ov = overviewList[0] || null;
          const validSynergies = synergyList.filter((s) => Boolean(s.dashboardSpec));
          setRecord(ov);
          setPublishedSynergies(validSynergies);
          // If no Overview exists yet but there is a published Synergy dashboard, open the first Synergy tab cleanly
          if (!ov && validSynergies.length > 0) {
            setActiveSubTab((prev) =>
              prev === 'overview' ? validSynergies[0].initiativeId : prev
            );
          }
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    };
    load();
    const unsubOv = onGeneratedDashboardsUpdated(load);
    const unsubSyn = onGeneratedSynergyDashboardsUpdated(load);
    return () => {
      mounted = false;
      unsubOv();
      unsubSyn();
    };
  }, [topicId]);

  // Reset to overview when navigating between different custom topics
  useEffect(() => {
    setActiveSubTab('overview');
  }, [topicId]);

  const activeSynergyRecord = useMemo(
    () => publishedSynergies.find((s) => s.initiativeId === activeSubTab) || null,
    [publishedSynergies, activeSubTab]
  );

  const topicTitle = record?.topicTitle || publishedSynergies[0]?.domainTitle || 'แดชบอร์ดศูนย์คุณธรรม';
  const topicColor = record?.topicColor || publishedSynergies[0]?.accentColor || '#0284c7';
  const topicIcon = record?.topicIcon || 'BarChart3';

  const submenuItems: MdcSubmenuCardItem[] = useMemo(() => {
    const base: MdcSubmenuCardItem[] = [
      {
        key: 'overview',
        name: 'ภาพรวม',
        colorType: 'sky',
        icon: renderMdcTopicIcon(topicIcon, 20, topicColor),
        isActive: activeSubTab === 'overview',
        onClick: () => setActiveSubTab('overview')
      }
    ];
    for (let i = 0; i < publishedSynergies.length; i++) {
      const syn = publishedSynergies[i];
      const cleanName = (syn.topicTitle || 'Synergy').replace(/^Synergy\s+/i, '').trim();
      base.push({
        key: syn.initiativeId,
        name: cleanName,
        colorType: SYNERGY_CARD_COLORS[i % SYNERGY_CARD_COLORS.length],
        icon: <Repeat size={20} color="#059669" />,
        isActive: activeSubTab === syn.initiativeId,
        onClick: () => setActiveSubTab(syn.initiativeId)
      });
    }
    return base;
  }, [topicIcon, topicColor, activeSubTab, publishedSynergies]);

  const activeViewTitle = activeSynergyRecord
    ? activeSynergyRecord.topicTitle
    : record?.dashboardSpec?.dashboardTitle || topicTitle;
  const activeViewSubtitle = activeSynergyRecord
    ? activeSynergyRecord.dashboardSpec?.dualAxisChart?.subtitle || `แดชบอร์ดวิเคราะห์ Synergy — ${topicTitle}`
    : record?.dashboardSpec?.subtitle || 'แดชบอร์ดสรุปภาพรวมจากชุดข้อมูลศูนย์คุณธรรม';

  return (
    <div className="mdc-layout-root">
      <div className="mdc-main-dashboard-pane">
        {/* Top Horizontal Pillar Menu Bar (4 Built-in Pillars + Generated Custom Topic Menus) */}
        <MdcTopSearchBar
          activePillar={`custom-dashboard:${topicId}`}
          onNavigatePillar={onNavigatePage}
          defaultTitle={activeViewTitle}
          defaultSubtitle={activeViewSubtitle}
          onExportPdf={() =>
            exportDashboardToPdf({
              sectorTitle: 'ศูนย์คุณธรรม (องค์การมหาชน)',
              viewTitle: activeViewTitle,
              viewSubtitle: activeViewSubtitle
            })
          }
        />

        {/* Top Submenu Card Bar featuring "ภาพรวม" + Published Synergy Topic Buttons */}
        <MdcTopSubmenuBar
          title={`มิติการวิเคราะห์ข้อมูล${topicTitle}`}
          items={submenuItems}
        />

        {/* Main Content Body: Overview vs Published Synergy Dashboard */}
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
          ) : activeSynergyRecord ? (
            <GeneratedSynergyDashboardView
              record={activeSynergyRecord}
              isPreviewModal={false}
              onBackToOverview={() => setActiveSubTab('overview')}
            />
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
            <>
              <ReportActionBar
                contextLabel={`ส่งข้อมูลภาพรวมและกราฟของหัวข้อ "${record.topicTitle}" ไปจัดทำรายงานสะอาดในเมนู รายงาน`}
                onCreateReport={() => openReportInStudio(buildReportFromGeneratedTopicOverview(record, 'A1'))}
              />
              <GeneratedTopicDashboardRenderer
                record={record}
                onOpenDatasetHub={() => onNavigatePage('datasets')}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
};
