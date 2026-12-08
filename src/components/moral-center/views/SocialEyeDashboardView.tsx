import React, { useMemo, useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  BarChart,
  Bar
} from 'recharts';
import {
  Eye,
  TrendingUp,
  Smile,
  Brain,
  Award,
  Filter,
  RotateCcw,
  Hash,
  MessageSquareText,
  Search,
  MapPin,
  Sparkles,
  Info,
  ThumbsUp,
  MinusCircle,
  AlertTriangle
} from 'lucide-react';
import { MdcTopSearchBar } from '../components/MdcTopSearchBar';
import { ReportActionBar } from '../report/ReportActionBar';
import { buildStructuredReportDocument } from '../report/reportSnapshotBuilder';
import { openReportInStudio } from '../report/reportStorageService';
import { useMoralTheme } from '../utils/moralThemeManager';
import {
  SOCIAL_EYE_PLATFORMS,
  SOCIAL_EYE_REGIONS,
  SOCIAL_EYE_VIRTUES,
  computeSocialEyeAnalytics,
  type SocialEyeDateRange,
  type SocialEyeFilterState,
  type SocialEyePlatform,
  type SocialEyeRegion,
  type SocialEyeSentiment,
  type SocialEyeVirtueKey
} from '../data/socialEyeService';

export interface SocialEyeDashboardViewProps {
  onNavigatePage?: (pageId: string) => void;
}

const DEFAULT_FILTERS: SocialEyeFilterState = {
  dateRange: '30d',
  platform: 'all',
  virtue: 'all',
  region: 'all',
  sentiment: 'all',
  keyword: ''
};

const DATE_RANGE_OPTIONS: Array<{ value: SocialEyeDateRange; label: string }> = [
  { value: '7d', label: '7 วันล่าสุด' },
  { value: '30d', label: '30 วันล่าสุด' },
  { value: '90d', label: '90 วันล่าสุด' }
];

const VIRTUE_COLORS = {
  วินัย: '#2563eb',
  สุจริต: '#dc2626',
  จิตอาสา: '#d97706',
  กตัญญู: '#059669',
  พอเพียง: '#7c3aed'
};

export const SocialEyeDashboardView: React.FC<SocialEyeDashboardViewProps> = ({
  onNavigatePage
}) => {
  const { theme } = useMoralTheme();
  const isLight = theme === 'thai-modern';

  const [filters, setFilters] = useState<SocialEyeFilterState>(DEFAULT_FILTERS);

  const analytics = useMemo(() => computeSocialEyeAnalytics(filters), [filters]);

  const hasActiveFilter =
    filters.dateRange !== DEFAULT_FILTERS.dateRange ||
    filters.platform !== 'all' ||
    filters.virtue !== 'all' ||
    filters.region !== 'all' ||
    filters.sentiment !== 'all' ||
    filters.keyword.trim() !== '';

  const palette = useMemo(
    () =>
      isLight
        ? {
            pageBg: '#f4f7fc',
            cardBg: '#ffffff',
            cardBorder: '#dbe5f4',
            cardShadow: '0 6px 20px rgba(30, 58, 138, 0.06)',
            cardHeaderBg: '#f8faff',
            textPrimary: '#0f172a',
            textSecondary: '#475569',
            textMuted: '#64748b',
            chipBg: '#f1f5f9',
            chipBorder: '#cbd5e1',
            inputBg: '#ffffff',
            gridStroke: '#e2e8f0',
            axisTick: '#475569',
            tooltipBg: '#ffffff',
            tooltipBorder: '#cbd5e1',
            tiktokColor: '#0f172a',
            subSurface: '#f8fafc'
          }
        : {
            pageBg: '#0b1628',
            cardBg: '#12223b',
            cardBorder: 'rgba(148, 163, 184, 0.2)',
            cardShadow: '0 10px 26px rgba(2, 6, 23, 0.42)',
            cardHeaderBg: 'rgba(15, 31, 56, 0.85)',
            textPrimary: '#f8fafc',
            textSecondary: '#cbd5e1',
            textMuted: '#94a3b8',
            chipBg: 'rgba(30, 41, 59, 0.85)',
            chipBorder: 'rgba(148, 163, 184, 0.3)',
            inputBg: '#0f1d33',
            gridStroke: 'rgba(148, 163, 184, 0.16)',
            axisTick: '#cbd5e1',
            tooltipBg: '#0f172a',
            tooltipBorder: 'rgba(56, 189, 248, 0.35)',
            tiktokColor: '#e2e8f0',
            subSurface: 'rgba(15, 29, 51, 0.72)'
          },
    [isLight]
  );

  const handleExportToReportStudio = () => {
    const rangeLabel =
      DATE_RANGE_OPTIONS.find((d) => d.value === filters.dateRange)?.label || filters.dateRange;
    const regionLabel = filters.region === 'all' ? 'ทั่วประเทศ' : filters.region;
    const platformLabel = filters.platform === 'all' ? 'ทุกแพลตฟอร์ม' : filters.platform;

    const doc = buildStructuredReportDocument({
      pageId: 'social-eye',
      domainTitle: 'Social Eye • Social Listening คุณธรรม 5 ด้าน',
      topicTitle: `รายงานสรุปการรับรู้และกระแสสังคมคุณธรรม 5 ด้าน (${rangeLabel})`,
      subtitle: `พื้นที่: ${regionLabel} • แพลตฟอร์ม: ${platformLabel} • ${analytics.dataSourceLabel}`,
      themeColor: '#1d4ed8',
      headline: `พบการพูดถึงประเด็นคุณธรรมรวม ${analytics.kpis.totalMentions.toLocaleString()} ครั้ง (เชิงบวก ${analytics.kpis.positivePct}%) โดยมิติที่ถูกพูดถึงสูงสุดคือ "${analytics.kpis.topVirtueLabel}"`,
      executiveSummary: `คะแนนความเข้าใจสาธารณะเฉลี่ยอยู่ที่ ${analytics.kpis.avgUnderstandingPct}% สะท้อนกระแสตอบรับเชิงบวกต่อโครงการขับเคลื่อนคุณธรรมในพื้นที่นำร่อง 4 ภูมิภาคและเครือข่ายจังหวัดคุณธรรม (อ้างอิงชุดข้อมูลตัวอย่างเชิงวิเคราะห์ Social Eye)`,
      kpis: [
        {
          label: 'ยอดการพูดถึงรวม (Mentions)',
          value: analytics.kpis.totalMentions.toLocaleString(),
          sublabel: `เติบโต +${analytics.kpis.mentionsGrowthPct}% เทียบช่วงก่อนหน้า`,
          badge: rangeLabel,
          accentColor: '#2563eb'
        },
        {
          label: 'สัดส่วนทัศนคติเชิงบวก',
          value: `${analytics.kpis.positivePct}%`,
          sublabel: `เป็นกลาง ${analytics.kpis.neutralPct}% • เชิงลบ ${analytics.kpis.negativePct}%`,
          badge: 'Public Sentiment',
          accentColor: '#059669'
        },
        {
          label: 'ความเข้าใจสาธารณะเฉลี่ย',
          value: `${analytics.kpis.avgUnderstandingPct}%`,
          sublabel: 'คะแนนรับรู้และความเข้าใจคุณธรรม 5 มิติ',
          badge: 'Understanding Index',
          accentColor: '#7c3aed'
        },
        {
          label: 'คุณธรรมที่ถูกพูดถึงสูงสุด',
          value: analytics.kpis.topVirtueLabel,
          sublabel: `ครองสัดส่วน ${analytics.kpis.topVirtueSharePct}% ของกระแสทั้งหมด`,
          badge: 'Top Virtue',
          accentColor: '#d97706'
        }
      ],
      charts: [
        {
          title: 'แนวโน้มปริมาณการพูดถึงคุณธรรม 5 ด้านตามเวลา',
          chartType: 'line',
          xKey: 'date',
          data: analytics.trendData,
          series: [
            { key: 'วินัย', label: 'วินัย', description: 'ปริมาณการพูดถึงมิติมีวินัยรับผิดชอบ', color: VIRTUE_COLORS.วินัย },
            { key: 'สุจริต', label: 'สุจริต', description: 'ปริมาณการพูดถึงมิติสุจริต', color: VIRTUE_COLORS.สุจริต },
            { key: 'จิตอาสา', label: 'จิตอาสา', description: 'ปริมาณการพูดถึงมิติจิตอาสา', color: VIRTUE_COLORS.จิตอาสา },
            { key: 'กตัญญู', label: 'กตัญญู', description: 'ปริมาณการพูดถึงมิติกตัญญู', color: VIRTUE_COLORS.กตัญญู },
            { key: 'พอเพียง', label: 'พอเพียง', description: 'ปริมาณการพูดถึงมิติพอเพียง', color: VIRTUE_COLORS.พอเพียง }
          ]
        },
        {
          title: 'อารมณ์สังคมแยกตามคุณธรรม 5 ด้าน (Public Sentiment)',
          chartType: 'bar',
          xKey: 'name',
          data: analytics.sentimentData,
          series: [
            { key: 'Positive', label: 'เชิงบวก (Positive)', description: 'จำนวนข้อความทัศนคติเชิงบวก', color: '#2563eb' },
            { key: 'Neutral', label: 'เป็นกลาง (Neutral)', description: 'จำนวนข้อความทัศนคติเป็นกลาง', color: '#94a3b8' },
            { key: 'Negative', label: 'เชิงลบ (Negative)', description: 'จำนวนข้อความเชิงลบ/ข้อเรียกร้อง', color: '#dc2626' }
          ]
        },
        {
          title: 'จังหวัดที่มีการพูดถึงคุณธรรม 5 ด้านสูงสุด (รวมจังหวัดนำร่อง ★)',
          chartType: 'bar',
          xKey: 'name',
          data: analytics.provinceData,
          series: [
            { key: 'วินัย', label: 'วินัย', description: 'ยอดการพูดถึงด้านวินัยรายจังหวัด', color: VIRTUE_COLORS.วินัย },
            { key: 'สุจริต', label: 'สุจริต', description: 'ยอดการพูดถึงด้านสุจริตรายจังหวัด', color: VIRTUE_COLORS.สุจริต },
            { key: 'จิตอาสา', label: 'จิตอาสา', description: 'ยอดการพูดถึงด้านจิตอาสารายจังหวัด', color: VIRTUE_COLORS.จิตอาสา },
            { key: 'กตัญญู', label: 'กตัญญู', description: 'ยอดการพูดถึงด้านกตัญญูรายจังหวัด', color: VIRTUE_COLORS.กตัญญู },
            { key: 'พอเพียง', label: 'พอเพียง', description: 'ยอดการพูดถึงด้านพอเพียงรายจังหวัด', color: VIRTUE_COLORS.พอเพียง }
          ]
        }
      ],
      narrativeSections: [
        {
          title: 'ประเด็นเด่นและแฮชแท็กยอดนิยมบนโซเชียลมีเดีย (Trending Keywords)',
          accentColor: '#2563eb',
          badgeText: `${analytics.trendingKeywords.length} หัวข้อ`,
          items: analytics.trendingKeywords
            .slice(0, 6)
            .map(
              (k) =>
                `${k.tag} (${k.virtueLabel}) — ${k.mentions.toLocaleString()} ครั้ง (${k.growthPct >= 0 ? '+' : ''}${k.growthPct}%, ${k.sentiment})`
            )
        }
      ]
    });

    openReportInStudio(doc);
  };

  const showVirtueLine = (key: Exclude<SocialEyeVirtueKey, 'all'>) =>
    filters.virtue === 'all' || filters.virtue === key;

  const getSentimentBadgeStyle = (sent: 'Positive' | 'Neutral' | 'Negative') => {
    if (sent === 'Positive') {
      return {
        bg: isLight ? '#ecfdf5' : 'rgba(16, 185, 129, 0.16)',
        color: isLight ? '#047857' : '#6ee7b7',
        border: isLight ? '#a7f3d0' : 'rgba(16, 185, 129, 0.38)',
        label: 'เชิงบวก',
        icon: <ThumbsUp size={12} />
      };
    }
    if (sent === 'Negative') {
      return {
        bg: isLight ? '#fef2f2' : 'rgba(239, 68, 68, 0.16)',
        color: isLight ? '#b91c1c' : '#fca5a5',
        border: isLight ? '#fecaca' : 'rgba(239, 68, 68, 0.38)',
        label: 'เชิงลบ / ข้อเรียกร้อง',
        icon: <AlertTriangle size={12} />
      };
    }
    return {
      bg: isLight ? '#f1f5f9' : 'rgba(148, 163, 184, 0.16)',
      color: isLight ? '#475569' : '#cbd5e1',
      border: isLight ? '#cbd5e1' : 'rgba(148, 163, 184, 0.35)',
      label: 'เป็นกลาง',
      icon: <MinusCircle size={12} />
    };
  };

  return (
    <div
      style={{
        minHeight: '100%',
        background: palette.pageBg,
        color: palette.textPrimary,
        fontFamily: "'Kanit', sans-serif",
        display: 'flex',
        flexDirection: 'column'
      }}
    >
      {/* 1. Standard MDC Top Bar (Language / Theme / Login / Pillars) */}
      <MdcTopSearchBar
        defaultTitle="Social Eye • วิเคราะห์กระแสสังคมคุณธรรม 5 ด้าน"
        defaultSubtitle="Social Listening & Public Moral Perception Monitor"
        activePillar="social-eye"
        onNavigatePillar={(pageId) => onNavigatePage?.(pageId)}
      />

      <div
        style={{
          maxWidth: '1400px',
          width: '100%',
          margin: '0 auto',
          padding: '18px 24px 48px',
          display: 'flex',
          flexDirection: 'column',
          gap: '18px',
          boxSizing: 'border-box'
        }}
      >
        {/* 2. Executive Hero Banner */}
        <div
          style={{
            background: isLight
              ? 'linear-gradient(135deg, #1d4ed8 0%, #2563eb 52%, #0284c7 100%)'
              : 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 55%, #0369a1 100%)',
            borderRadius: '18px',
            padding: '22px 26px',
            color: '#ffffff',
            boxShadow: '0 12px 30px rgba(30, 58, 138, 0.2)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px'
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: '1 1 520px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  background: 'rgba(255, 255, 255, 0.16)',
                  border: '1px solid rgba(255, 255, 255, 0.28)',
                  padding: '4px 12px',
                  borderRadius: '999px',
                  fontSize: '12px',
                  fontWeight: 700
                }}
              >
                <Eye size={14} />
                <span data-no-translate="true">Social Eye</span>
                <span>• ระบบติดตามการรับรู้คุณธรรมบนสื่อสังคมออนไลน์</span>
              </span>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  background: 'rgba(251, 191, 36, 0.2)',
                  border: '1px solid rgba(253, 224, 71, 0.45)',
                  color: '#fef08a',
                  padding: '4px 11px',
                  borderRadius: '999px',
                  fontSize: '11.5px',
                  fontWeight: 700
                }}
                title={analytics.dataSourceLabel}
              >
                <Info size={13} />
                <span>ชุดข้อมูลสาธิตเชิงวิเคราะห์ (Interactive Demo Dataset)</span>
              </span>
            </div>

            <h1 style={{ margin: 0, fontSize: '25px', fontWeight: 800, lineHeight: 1.25 }}>
              Social Eye: บทสรุปการวิเคราะห์กระแสสังคมคุณธรรม 5 ด้าน
            </h1>
            <p style={{ margin: 0, fontSize: '13.5px', color: '#dbeafe', lineHeight: 1.55 }}>
              ติดตามปริมาณการพูดถึง (Mention Volume), ระดับความเข้าใจสาธารณะ (Public Understanding),
              ทัศนคติสังคม (Sentiment), แพลตฟอร์มยอดนิยม และภาพรวมเชิงพื้นที่ครอบคลุม 4 จังหวัดนำร่อง (อยุธยา, อุดรธานี, ลำปาง, สุราษฎร์ธานี) และหัวเมืองหลัก
            </p>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-end',
              gap: '8px',
              fontSize: '12px',
              color: '#e0f2fe'
            }}
          >
            <div
              style={{
                background: 'rgba(15, 23, 42, 0.35)',
                border: '1px solid rgba(255, 255, 255, 0.22)',
                borderRadius: '12px',
                padding: '10px 14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, color: '#ffffff' }}>
                <Sparkles size={14} color="#fde047" />
                <span>ครอบคลุม 5 คุณธรรมหลักของศูนย์คุณธรรม</span>
              </div>
              <div style={{ fontSize: '11.5px', color: '#dbeafe' }}>
                {analytics.lastSyncedLabel}
              </div>
            </div>
          </div>
        </div>

        {/* 3. Admin-Only Report Studio Action Bar */}
        <ReportActionBar
          onCreateReport={handleExportToReportStudio}
          contextLabel="Social Eye • บทสรุปการวิเคราะห์กระแสสังคมคุณธรรม 5 ด้าน"
          tierLabel="Social Listening Analytics"
          compact
        />

        {/* 4. Interactive Filter Toolbar */}
        <div
          style={{
            background: palette.cardBg,
            border: `1px solid ${palette.cardBorder}`,
            borderRadius: '14px',
            padding: '14px 16px',
            boxShadow: palette.cardShadow,
            display: 'flex',
            flexDirection: 'column',
            gap: '12px'
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '10px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, fontSize: '14px' }}>
              <Filter size={16} color="#2563eb" />
              <span>ตัวกรองวิเคราะห์กระแสสังคม (Interactive Filters)</span>
            </div>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={() => setFilters(DEFAULT_FILTERS)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '5px 12px',
                  borderRadius: '8px',
                  border: `1px solid ${palette.chipBorder}`,
                  background: palette.chipBg,
                  color: palette.textSecondary,
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontFamily: 'inherit'
                }}
              >
                <RotateCcw size={13} />
                <span>ล้างตัวกรองทั้งหมด</span>
              </button>
            )}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: '10px',
              alignItems: 'end'
            }}
          >
            {/* Date Range */}
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: palette.textMuted, marginBottom: '4px' }}>
                ช่วงเวลา
              </label>
              <div style={{ display: 'flex', gap: '4px' }}>
                {DATE_RANGE_OPTIONS.map((opt) => {
                  const active = filters.dateRange === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setFilters((f) => ({ ...f, dateRange: opt.value }))}
                      style={{
                        flex: 1,
                        padding: '7px 6px',
                        borderRadius: '8px',
                        border: active ? '1.5px solid #2563eb' : `1px solid ${palette.chipBorder}`,
                        background: active ? '#2563eb' : palette.chipBg,
                        color: active ? '#ffffff' : palette.textSecondary,
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        fontFamily: 'inherit'
                      }}
                    >
                      {opt.label.replace('ล่าสุด', '')}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Platform */}
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: palette.textMuted, marginBottom: '4px' }}>
                แพลตฟอร์มสื่อสังคม
              </label>
              <select
                value={filters.platform}
                onChange={(e) => setFilters((f) => ({ ...f, platform: e.target.value as SocialEyePlatform }))}
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: '8px',
                  border: `1px solid ${palette.chipBorder}`,
                  background: palette.inputBg,
                  color: palette.textPrimary,
                  fontSize: '13px',
                  fontFamily: 'inherit',
                  fontWeight: 600
                }}
              >
                <option value="all">ทุกแพลตฟอร์ม (4 ช่องทาง)</option>
                {SOCIAL_EYE_PLATFORMS.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Virtue */}
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: palette.textMuted, marginBottom: '4px' }}>
                คุณธรรมเป้าหมาย 5 ด้าน
              </label>
              <select
                value={filters.virtue}
                onChange={(e) => setFilters((f) => ({ ...f, virtue: e.target.value as SocialEyeVirtueKey }))}
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: '8px',
                  border: `1px solid ${palette.chipBorder}`,
                  background: palette.inputBg,
                  color: palette.textPrimary,
                  fontSize: '13px',
                  fontFamily: 'inherit',
                  fontWeight: 600
                }}
              >
                <option value="all">ครบทั้ง 5 คุณธรรม</option>
                {SOCIAL_EYE_VIRTUES.map((v) => (
                  <option key={v.key} value={v.key}>
                    {v.fullLabel}
                  </option>
                ))}
              </select>
            </div>

            {/* Region */}
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: palette.textMuted, marginBottom: '4px' }}>
                ภูมิภาค / พื้นที่นำร่อง
              </label>
              <select
                value={filters.region}
                onChange={(e) => setFilters((f) => ({ ...f, region: e.target.value as SocialEyeRegion }))}
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: '8px',
                  border: `1px solid ${palette.chipBorder}`,
                  background: palette.inputBg,
                  color: palette.textPrimary,
                  fontSize: '13px',
                  fontFamily: 'inherit',
                  fontWeight: 600
                }}
              >
                {SOCIAL_EYE_REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r === 'all' ? 'ทั่วประเทศ (ทุกภูมิภาค)' : r}
                  </option>
                ))}
              </select>
            </div>

            {/* Keyword / Sentiment Filter */}
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: palette.textMuted, marginBottom: '4px' }}>
                ค้นหาแฮชแท็ก / คำสำคัญ
              </label>
              <div style={{ position: 'relative' }}>
                <Search
                  size={14}
                  color={palette.textMuted}
                  style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  type="text"
                  value={filters.keyword}
                  onChange={(e) => setFilters((f) => ({ ...f, keyword: e.target.value }))}
                  placeholder="เช่น เชียงราย, หมวกนิรภัย, ITA..."
                  style={{
                    width: '100%',
                    padding: '8px 10px 8px 30px',
                    borderRadius: '8px',
                    border: `1px solid ${palette.chipBorder}`,
                    background: palette.inputBg,
                    color: palette.textPrimary,
                    fontSize: '13px',
                    fontFamily: 'inherit',
                    boxSizing: 'border-box'
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* 5. Four Executive KPI Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            gap: '14px'
          }}
        >
          {/* KPI 1 */}
          <div
            style={{
              background: palette.cardBg,
              border: `1px solid ${palette.cardBorder}`,
              borderTop: '4px solid #2563eb',
              borderRadius: '14px',
              padding: '16px 18px',
              boxShadow: palette.cardShadow,
              display: 'flex',
              flexDirection: 'column',
              gap: '6px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '12.5px', fontWeight: 700, color: palette.textMuted }}>
                ยอดการพูดถึงรวม (Total Mentions)
              </span>
              <TrendingUp size={18} color="#2563eb" />
            </div>
            <div style={{ fontSize: '28px', fontWeight: 800, color: palette.textPrimary, lineHeight: 1.15 }}>
              {analytics.kpis.totalMentions.toLocaleString()}
            </div>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#059669' }}>
              ▲ +{analytics.kpis.mentionsGrowthPct}% เทียบช่วงเวลาก่อนหน้า
            </div>
          </div>

          {/* KPI 2 */}
          <div
            style={{
              background: palette.cardBg,
              border: `1px solid ${palette.cardBorder}`,
              borderTop: '4px solid #059669',
              borderRadius: '14px',
              padding: '16px 18px',
              boxShadow: palette.cardShadow,
              display: 'flex',
              flexDirection: 'column',
              gap: '6px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '12.5px', fontWeight: 700, color: palette.textMuted }}>
                สัดส่วนทัศนคติเชิงบวก (Positive)
              </span>
              <Smile size={18} color="#059669" />
            </div>
            <div style={{ fontSize: '28px', fontWeight: 800, color: palette.textPrimary, lineHeight: 1.15 }}>
              {analytics.kpis.positivePct}%
            </div>
            <div style={{ fontSize: '12px', color: palette.textMuted }}>
              เป็นกลาง {analytics.kpis.neutralPct}% • เชิงลบ {analytics.kpis.negativePct}%
            </div>
          </div>

          {/* KPI 3 */}
          <div
            style={{
              background: palette.cardBg,
              border: `1px solid ${palette.cardBorder}`,
              borderTop: '4px solid #7c3aed',
              borderRadius: '14px',
              padding: '16px 18px',
              boxShadow: palette.cardShadow,
              display: 'flex',
              flexDirection: 'column',
              gap: '6px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '12.5px', fontWeight: 700, color: palette.textMuted }}>
                ความเข้าใจสาธารณะเฉลี่ย
              </span>
              <Brain size={18} color="#7c3aed" />
            </div>
            <div style={{ fontSize: '28px', fontWeight: 800, color: palette.textPrimary, lineHeight: 1.15 }}>
              {analytics.kpis.avgUnderstandingPct}%
            </div>
            <div style={{ fontSize: '12px', color: palette.textMuted }}>
              ดัชนี Public Understanding Score (0–100%)
            </div>
          </div>

          {/* KPI 4 */}
          <div
            style={{
              background: palette.cardBg,
              border: `1px solid ${palette.cardBorder}`,
              borderTop: '4px solid #d97706',
              borderRadius: '14px',
              padding: '16px 18px',
              boxShadow: palette.cardShadow,
              display: 'flex',
              flexDirection: 'column',
              gap: '6px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '12.5px', fontWeight: 700, color: palette.textMuted }}>
                คุณธรรมที่ถูกพูดถึงสูงสุด
              </span>
              <Award size={18} color="#d97706" />
            </div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: palette.textPrimary, lineHeight: 1.25 }}>
              {analytics.kpis.topVirtueLabel}
            </div>
            <div style={{ fontSize: '12px', color: palette.textMuted }}>
              ครองสัดส่วน {analytics.kpis.topVirtueSharePct}% ของการพูดถึงทั้งหมด
            </div>
          </div>
        </div>

        {/* 6. Five Core Charts (Row 1: Trend Lines + Moral Radar) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
            gap: '18px'
          }}
        >
          {/* Chart 1: Dual Trend Lines (Mention Volume + Public Understanding) */}
          <div
            style={{
              gridColumn: 'span 2',
              background: palette.cardBg,
              border: `1px solid ${palette.cardBorder}`,
              borderRadius: '16px',
              boxShadow: palette.cardShadow,
              overflow: 'hidden',
              minWidth: 0
            }}
          >
            <div
              style={{
                padding: '14px 18px',
                background: palette.cardHeaderBg,
                borderBottom: `1px solid ${palette.cardBorder}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '8px'
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: palette.textPrimary }}>
                  1. แนวโน้มการพูดถึงและความเข้าใจตามเวลา
                </h3>
                <div style={{ fontSize: '12px', color: palette.textMuted }}>
                  เปรียบเทียบปริมาณการพูดถึง (Mention Volume) คู่กับดัชนีความเข้าใจสาธารณะ (0.00–1.00)
                </div>
              </div>
            </div>

            <div
              style={{
                padding: '18px',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
                gap: '20px'
              }}
            >
              {/* 1A: Mention Volume */}
              <div style={{ display: 'flex', flexDirection: 'column', height: '300px' }}>
                <div style={{ fontSize: '13.5px', fontWeight: 700, color: palette.textSecondary, marginBottom: '10px' }}>
                  ปริมาณการพูดถึง (Mention Volume)
                </div>
                <div style={{ flex: 1, minHeight: 0 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={analytics.trendData} margin={{ top: 5, right: 12, left: -12, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={palette.gridStroke} />
                      <XAxis dataKey="date" tick={{ fontSize: 11.5, fill: palette.axisTick, fontFamily: 'Kanit' }} />
                      <YAxis tick={{ fontSize: 11.5, fill: palette.axisTick, fontFamily: 'Kanit' }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: palette.tooltipBg,
                          borderColor: palette.tooltipBorder,
                          borderRadius: '10px',
                          fontFamily: 'Kanit',
                          color: palette.textPrimary
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px', fontFamily: 'Kanit' }} />
                      {showVirtueLine('discipline') && (
                        <Line type="monotone" dataKey="วินัย" stroke={VIRTUE_COLORS.วินัย} strokeWidth={2.3} dot={{ r: 2.5 }} />
                      )}
                      {showVirtueLine('honesty') && (
                        <Line type="monotone" dataKey="สุจริต" stroke={VIRTUE_COLORS.สุจริต} strokeWidth={2.3} dot={{ r: 2.5 }} />
                      )}
                      {showVirtueLine('volunteer') && (
                        <Line type="monotone" dataKey="จิตอาสา" stroke={VIRTUE_COLORS.จิตอาสา} strokeWidth={2.3} dot={{ r: 2.5 }} />
                      )}
                      {showVirtueLine('gratitude') && (
                        <Line type="monotone" dataKey="กตัญญู" stroke={VIRTUE_COLORS.กตัญญู} strokeWidth={2.3} dot={{ r: 2.5 }} />
                      )}
                      {showVirtueLine('sufficiency') && (
                        <Line type="monotone" dataKey="พอเพียง" stroke={VIRTUE_COLORS.พอเพียง} strokeWidth={2.3} dot={{ r: 2.5 }} />
                      )}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* 1B: Public Understanding Score */}
              <div style={{ display: 'flex', flexDirection: 'column', height: '300px' }}>
                <div style={{ fontSize: '13.5px', fontWeight: 700, color: palette.textSecondary, marginBottom: '10px' }}>
                  ความเข้าใจสาธารณะ (Public Understanding Score)
                </div>
                <div style={{ flex: 1, minHeight: 0 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={analytics.trendData} margin={{ top: 5, right: 12, left: -12, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={palette.gridStroke} />
                      <XAxis dataKey="date" tick={{ fontSize: 11.5, fill: palette.axisTick, fontFamily: 'Kanit' }} />
                      <YAxis domain={[0.4, 1]} tick={{ fontSize: 11.5, fill: palette.axisTick, fontFamily: 'Kanit' }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: palette.tooltipBg,
                          borderColor: palette.tooltipBorder,
                          borderRadius: '10px',
                          fontFamily: 'Kanit',
                          color: palette.textPrimary
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px', fontFamily: 'Kanit' }} />
                      {showVirtueLine('discipline') && (
                        <Line type="monotone" dataKey="us_วินัย" name="วินัย" stroke={VIRTUE_COLORS.วินัย} strokeWidth={2.3} dot={{ r: 2.5 }} />
                      )}
                      {showVirtueLine('honesty') && (
                        <Line type="monotone" dataKey="us_สุจริต" name="สุจริต" stroke={VIRTUE_COLORS.สุจริต} strokeWidth={2.3} dot={{ r: 2.5 }} />
                      )}
                      {showVirtueLine('volunteer') && (
                        <Line type="monotone" dataKey="us_จิตอาสา" name="จิตอาสา" stroke={VIRTUE_COLORS.จิตอาสา} strokeWidth={2.3} dot={{ r: 2.5 }} />
                      )}
                      {showVirtueLine('gratitude') && (
                        <Line type="monotone" dataKey="us_กตัญญู" name="กตัญญู" stroke={VIRTUE_COLORS.กตัญญู} strokeWidth={2.3} dot={{ r: 2.5 }} />
                      )}
                      {showVirtueLine('sufficiency') && (
                        <Line type="monotone" dataKey="us_พอเพียง" name="พอเพียง" stroke={VIRTUE_COLORS.พอเพียง} strokeWidth={2.3} dot={{ r: 2.5 }} />
                      )}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>

          {/* Chart 2: Moral Radar Chart */}
          <div
            style={{
              background: palette.cardBg,
              border: `1px solid ${palette.cardBorder}`,
              borderRadius: '16px',
              boxShadow: palette.cardShadow,
              overflow: 'hidden',
              minWidth: 0
            }}
          >
            <div
              style={{
                padding: '14px 18px',
                background: palette.cardHeaderBg,
                borderBottom: `1px solid ${palette.cardBorder}`
              }}
            >
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: palette.textPrimary }}>
                2. Moral Chart (เรดาร์ 5 ด้าน)
              </h3>
              <div style={{ fontSize: '12px', color: palette.textMuted }}>
                คะแนนประเมินการรับรู้และความเข้าใจคุณธรรม 5 ด้านของสาธารณชน
              </div>
            </div>
            <div style={{ padding: '16px', height: '300px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="70%" data={analytics.radarData}>
                  <PolarGrid stroke={palette.gridStroke} />
                  <PolarAngleAxis
                    dataKey="subject"
                    tick={{ fontSize: 12, fill: palette.axisTick, fontFamily: 'Kanit', fontWeight: 600 }}
                  />
                  <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: palette.tooltipBg,
                      borderColor: palette.tooltipBorder,
                      borderRadius: '10px',
                      fontFamily: 'Kanit',
                      color: palette.textPrimary
                    }}
                  />
                  <Radar
                    name="คะแนนการรับรู้"
                    dataKey="score"
                    stroke="#2563eb"
                    fill="#3b82f6"
                    fillOpacity={0.38}
                    strokeWidth={2.2}
                  />
                  <Radar
                    name="ความเข้าใจสาธารณะ (%)"
                    dataKey="understanding"
                    stroke="#10b981"
                    fill="#10b981"
                    fillOpacity={0.18}
                    strokeWidth={2}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', fontFamily: 'Kanit' }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Row 2: Sentiment + Platforms + Provinces (All 5 Virtues Complete) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
            gap: '18px'
          }}
        >
          {/* Chart 3: Public Sentiment Breakdown */}
          <div
            style={{
              background: palette.cardBg,
              border: `1px solid ${palette.cardBorder}`,
              borderRadius: '16px',
              boxShadow: palette.cardShadow,
              overflow: 'hidden',
              minWidth: 0
            }}
          >
            <div
              style={{
                padding: '14px 18px',
                background: palette.cardHeaderBg,
                borderBottom: `1px solid ${palette.cardBorder}`
              }}
            >
              <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 800, color: palette.textPrimary }}>
                3. อารมณ์สังคม (Public Sentiment)
              </h3>
              <div style={{ fontSize: '12px', color: palette.textMuted }}>
                สัดส่วนข้อความเชิงบวก เป็นกลาง และเชิงลบในแต่ละด้าน
              </div>
            </div>
            <div style={{ padding: '16px', height: '310px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.sentimentData} margin={{ top: 12, right: 10, left: -12, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={palette.gridStroke} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: palette.axisTick, fontFamily: 'Kanit' }} />
                  <YAxis tick={{ fontSize: 11.5, fill: palette.axisTick, fontFamily: 'Kanit' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: palette.tooltipBg,
                      borderColor: palette.tooltipBorder,
                      borderRadius: '10px',
                      fontFamily: 'Kanit',
                      color: palette.textPrimary
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', fontFamily: 'Kanit' }} />
                  <Bar dataKey="Positive" name="เชิงบวก" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Neutral" name="เป็นกลาง" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Negative" name="เชิงลบ" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 4: Popular Platforms */}
          <div
            style={{
              background: palette.cardBg,
              border: `1px solid ${palette.cardBorder}`,
              borderRadius: '16px',
              boxShadow: palette.cardShadow,
              overflow: 'hidden',
              minWidth: 0
            }}
          >
            <div
              style={{
                padding: '14px 18px',
                background: palette.cardHeaderBg,
                borderBottom: `1px solid ${palette.cardBorder}`
              }}
            >
              <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 800, color: palette.textPrimary }}>
                4. แพลตฟอร์มยอดนิยม (Popular Platforms)
              </h3>
              <div style={{ fontSize: '12px', color: palette.textMuted }}>
                การกระจายการพูดถึงคุณธรรม 5 ด้านบน Facebook, TikTok, X และ YouTube
              </div>
            </div>
            <div style={{ padding: '16px', height: '310px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.platformData} margin={{ top: 12, right: 10, left: -12, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={palette.gridStroke} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: palette.axisTick, fontFamily: 'Kanit' }} />
                  <YAxis tick={{ fontSize: 11.5, fill: palette.axisTick, fontFamily: 'Kanit' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: palette.tooltipBg,
                      borderColor: palette.tooltipBorder,
                      borderRadius: '10px',
                      fontFamily: 'Kanit',
                      color: palette.textPrimary
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', fontFamily: 'Kanit' }} />
                  <Bar dataKey="Facebook" stackId="p" fill="#2563eb" />
                  <Bar dataKey="TikTok" stackId="p" fill={palette.tiktokColor} />
                  <Bar dataKey="X" stackId="p" fill="#10b981" />
                  <Bar dataKey="YouTube" stackId="p" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 5: Top Provinces & Pilot Areas (ALL 5 Virtues!) */}
          <div
            style={{
              background: palette.cardBg,
              border: `1px solid ${palette.cardBorder}`,
              borderRadius: '16px',
              boxShadow: palette.cardShadow,
              overflow: 'hidden',
              minWidth: 0
            }}
          >
            <div
              style={{
                padding: '14px 18px',
                background: palette.cardHeaderBg,
                borderBottom: `1px solid ${palette.cardBorder}`
              }}
            >
              <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 800, color: palette.textPrimary }}>
                5. จังหวัดที่พูดถึงคุณธรรมสูงสุด (ครบ 5 มิติ)
              </h3>
              <div style={{ fontSize: '12px', color: palette.textMuted }}>
                รวม 4 จังหวัดนำร่อง (★) และเมืองหลัก จำแนกครบทั้ง วินัย สุจริต จิตอาสา กตัญญู พอเพียง
              </div>
            </div>
            <div style={{ padding: '16px', height: '310px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  layout="vertical"
                  data={analytics.provinceData.slice(0, 7)}
                  margin={{ top: 8, right: 12, left: 10, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={palette.gridStroke} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: palette.axisTick, fontFamily: 'Kanit' }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={118}
                    tick={{ fontSize: 11.5, fill: palette.axisTick, fontFamily: 'Kanit' }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: palette.tooltipBg,
                      borderColor: palette.tooltipBorder,
                      borderRadius: '10px',
                      fontFamily: 'Kanit',
                      color: palette.textPrimary
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11.5px', fontFamily: 'Kanit' }} />
                  {showVirtueLine('discipline') && <Bar dataKey="วินัย" stackId="prov" fill={VIRTUE_COLORS.วินัย} />}
                  {showVirtueLine('honesty') && <Bar dataKey="สุจริต" stackId="prov" fill={VIRTUE_COLORS.สุจริต} />}
                  {showVirtueLine('volunteer') && <Bar dataKey="จิตอาสา" stackId="prov" fill={VIRTUE_COLORS.จิตอาสา} />}
                  {showVirtueLine('gratitude') && <Bar dataKey="กตัญญู" stackId="prov" fill={VIRTUE_COLORS.กตัญญู} />}
                  {showVirtueLine('sufficiency') && <Bar dataKey="พอเพียง" stackId="prov" fill={VIRTUE_COLORS.พอเพียง} />}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* 7. Trending Keywords + Sample Social Mentions */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
            gap: '18px'
          }}
        >
          {/* Left: Trending Hashtags / Keywords */}
          <div
            style={{
              background: palette.cardBg,
              border: `1px solid ${palette.cardBorder}`,
              borderRadius: '16px',
              boxShadow: palette.cardShadow,
              overflow: 'hidden'
            }}
          >
            <div
              style={{
                padding: '14px 18px',
                background: palette.cardHeaderBg,
                borderBottom: `1px solid ${palette.cardBorder}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Hash size={17} color="#2563eb" />
                <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 800, color: palette.textPrimary }}>
                  ประเด็นเด่นและแฮชแท็กยอดนิยม (Trending Keywords)
                </h3>
              </div>
              <span style={{ fontSize: '12px', color: palette.textMuted, fontWeight: 700 }}>
                {analytics.trendingKeywords.length} รายการ
              </span>
            </div>

            <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {analytics.trendingKeywords.length === 0 ? (
                <div style={{ padding: '24px', textAlign: 'center', color: palette.textMuted, fontSize: '13px' }}>
                  ไม่พบแฮชแท็กที่ตรงกับเงื่อนไขตัวกรองปัจจุบัน
                </div>
              ) : (
                analytics.trendingKeywords.map((kw, idx) => {
                  const sBadge = getSentimentBadgeStyle(kw.sentiment);
                  const vMeta = SOCIAL_EYE_VIRTUES.find((v) => v.key === kw.virtue);
                  return (
                    <button
                      key={kw.tag}
                      type="button"
                      onClick={() =>
                        setFilters((f) => ({
                          ...f,
                          keyword: f.keyword === kw.tag ? '' : kw.tag
                        }))
                      }
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        background:
                          filters.keyword === kw.tag
                            ? isLight
                              ? '#eff6ff'
                              : 'rgba(37, 99, 235, 0.22)'
                            : palette.subSurface,
                        border:
                          filters.keyword === kw.tag
                            ? '1.5px solid #2563eb'
                            : `1px solid ${palette.cardBorder}`,
                        borderRadius: '11px',
                        padding: '10px 12px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        fontFamily: 'inherit'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                        <span
                          style={{
                            width: '24px',
                            height: '24px',
                            borderRadius: '7px',
                            background: vMeta?.color || '#2563eb',
                            color: '#ffffff',
                            fontSize: '12px',
                            fontWeight: 800,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                          }}
                        >
                          {idx + 1}
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: '13.5px',
                              fontWeight: 800,
                              color: palette.textPrimary,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {kw.tag}
                          </div>
                          <div style={{ fontSize: '11.5px', color: palette.textMuted, display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                            <span>มิติ: {kw.virtueLabel}</span>
                            <span>• พื้นที่: {kw.region}</span>
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '3px', flexShrink: 0 }}>
                        <span style={{ fontSize: '13px', fontWeight: 800, color: palette.textPrimary }}>
                          {kw.mentions.toLocaleString()} ครั้ง
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span
                            style={{
                              fontSize: '11px',
                              fontWeight: 700,
                              color: kw.growthPct >= 0 ? '#059669' : '#dc2626'
                            }}
                          >
                            {kw.growthPct >= 0 ? `+${kw.growthPct}%` : `${kw.growthPct}%`}
                          </span>
                          <span
                            style={{
                              fontSize: '10.5px',
                              fontWeight: 700,
                              padding: '1px 7px',
                              borderRadius: '999px',
                              background: sBadge.bg,
                              color: sBadge.color,
                              border: `1px solid ${sBadge.border}`
                            }}
                          >
                            {sBadge.label}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Sample Social Mentions Feed */}
          <div
            style={{
              gridColumn: 'span 1',
              background: palette.cardBg,
              border: `1px solid ${palette.cardBorder}`,
              borderRadius: '16px',
              boxShadow: palette.cardShadow,
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column'
            }}
          >
            <div
              style={{
                padding: '14px 18px',
                background: palette.cardHeaderBg,
                borderBottom: `1px solid ${palette.cardBorder}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '8px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <MessageSquareText size={17} color="#059669" />
                <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 800, color: palette.textPrimary }}>
                  ตัวอย่างโพสต์และเสียงสะท้อนจากสังคม (Sample Mentions)
                </h3>
              </div>

              {/* Sentiment Quick Pills */}
              <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                {(['all', 'Positive', 'Neutral', 'Negative'] as SocialEyeSentiment[]).map((s) => {
                  const active = filters.sentiment === s;
                  const label =
                    s === 'all' ? 'ทั้งหมด' : s === 'Positive' ? 'เชิงบวก' : s === 'Neutral' ? 'เป็นกลาง' : 'เชิงลบ';
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setFilters((f) => ({ ...f, sentiment: s }))}
                      style={{
                        padding: '3px 9px',
                        borderRadius: '999px',
                        border: active ? '1.5px solid #2563eb' : `1px solid ${palette.chipBorder}`,
                        background: active ? '#2563eb' : palette.chipBg,
                        color: active ? '#ffffff' : palette.textSecondary,
                        fontSize: '11.5px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        fontFamily: 'inherit'
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              style={{
                padding: '14px 16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                maxHeight: '520px',
                overflowY: 'auto'
              }}
            >
              {analytics.sampleMentions.length === 0 ? (
                <div style={{ padding: '28px', textAlign: 'center', color: palette.textMuted, fontSize: '13px' }}>
                  ไม่พบตัวอย่างโพสต์ที่ตรงกับตัวกรองปัจจุบัน ลองขยายช่วงเวลาหรือล้างคำค้นหา
                </div>
              ) : (
                analytics.sampleMentions.map((m) => {
                  const sBadge = getSentimentBadgeStyle(m.sentiment);
                  const vMeta = SOCIAL_EYE_VIRTUES.find((v) => v.key === m.virtue);
                  return (
                    <div
                      key={m.id}
                      style={{
                        background: palette.subSurface,
                        border: `1px solid ${palette.cardBorder}`,
                        borderRadius: '12px',
                        padding: '12px 14px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '7px'
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: '6px'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
                          <span
                            style={{
                              fontSize: '11px',
                              fontWeight: 800,
                              padding: '2px 8px',
                              borderRadius: '6px',
                              background: '#1e293b',
                              color: '#ffffff'
                            }}
                          >
                            {m.platform}
                          </span>
                          <span style={{ fontSize: '13px', fontWeight: 700, color: palette.textPrimary }}>
                            {m.authorHandle}
                          </span>
                          <span
                            style={{
                              fontSize: '11.5px',
                              color: palette.textMuted,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px'
                            }}
                          >
                            <MapPin size={12} />
                            {m.province}
                            {m.isPilotProvince ? ' (นำร่อง ★)' : ''}
                          </span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span
                            style={{
                              fontSize: '11px',
                              fontWeight: 700,
                              padding: '2px 8px',
                              borderRadius: '999px',
                              background: vMeta?.color || '#2563eb',
                              color: '#ffffff'
                            }}
                          >
                            {m.virtueLabel}
                          </span>
                          <span
                            style={{
                              fontSize: '11px',
                              fontWeight: 700,
                              padding: '2px 8px',
                              borderRadius: '999px',
                              background: sBadge.bg,
                              color: sBadge.color,
                              border: `1px solid ${sBadge.border}`,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            {sBadge.icon}
                            <span>{sBadge.label}</span>
                          </span>
                        </div>
                      </div>

                      <p
                        style={{
                          margin: 0,
                          fontSize: '13.5px',
                          lineHeight: 1.6,
                          color: palette.textPrimary
                        }}
                      >
                        “{m.text}”
                      </p>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: '8px',
                          fontSize: '11.5px',
                          color: palette.textMuted
                        }}
                      >
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          {m.hashtags.map((tag) => (
                            <span key={tag} style={{ color: isLight ? '#2563eb' : '#7dd3fc', fontWeight: 600 }}>
                              {tag}
                            </span>
                          ))}
                        </div>
                        <div style={{ display: 'flex', gap: '10px', fontWeight: 600 }}>
                          <span>การมีส่วนร่วม {m.engagement.toLocaleString()}</span>
                          <span>• ความเข้าใจ {m.understandingScore}%</span>
                          <span>• {m.publishedLabel}</span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
