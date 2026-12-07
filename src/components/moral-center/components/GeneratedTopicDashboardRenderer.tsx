import React, { useState, useEffect, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  ComposedChart,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';
import {
  Sparkles,
  BarChart3,
  Table2,
  Lightbulb,
  Database,
  Search,
  SlidersHorizontal,
  AlertTriangle,
  Clock,
  Cpu
} from 'lucide-react';
import {
  fetchGeneratedDashboardsFromApi,
  onGeneratedDashboardsUpdated,
  formatThaiMetricNumber,
  type GeneratedDashboardRecord,
  type ComputedChartBlock,
  type DashboardChartType
} from '../data/aiDashboardGeneratorService';
import { renderMdcTopicIcon } from './MdcCoreTopicFormCard';
import { GeneratedSpatialMapCard } from './GeneratedSpatialMapCard';
import { GeneratedTopicDatasetTableViewer } from './GeneratedTopicDatasetTableViewer';

const PIE_COLORS = [
  '#2563eb',
  '#059669',
  '#7c3aed',
  '#d97706',
  '#0891b2',
  '#dc2626',
  '#4f46e5',
  '#0d9488',
  '#ea580c',
  '#9333ea'
];

const CHART_TYPE_SWITCH_OPTIONS: Array<{ type: DashboardChartType; label: string }> = [
  { type: 'bar', label: 'แท่ง' },
  { type: 'horizontal_bar', label: 'แนวนอน' },
  { type: 'line', label: 'เส้น' },
  { type: 'area', label: 'พื้นที่' },
  { type: 'pie', label: 'วงกลม' },
  { type: 'radar', label: 'เรดาร์' }
];

const ChartCard: React.FC<{ chart: ComputedChartBlock; chartIndex: number }> = ({ chart, chartIndex }) => {
  const [activeType, setActiveType] = useState<DashboardChartType>(chart.chartType);

  useEffect(() => {
    setActiveType(chart.chartType);
  }, [chart.id, chart.chartType]);

  const primarySeries = chart.series[0] || { key: 's0', label: 'ค่า', color: '#2563eb' };
  const unitSuffix = chart.unit ? ` ${chart.unit}` : '';

  const tooltipFormatter = (value: any, name: any) => {
    const num = Number(value);
    const formatted = Number.isFinite(num)
      ? `${formatThaiMetricNumber(num, chart.unit || '')}${unitSuffix}`
      : String(value ?? '');
    return [formatted, String(name ?? '')];
  };

  const tooltipLabelFormatter = (_label: any, payload: readonly any[]) => {
    const first = payload && payload[0]?.payload;
    return first?.fullName || String(_label || '');
  };

  const chartHeight =
    activeType === 'horizontal_bar'
      ? Math.max(290, Math.min(480, chart.data.length * 32 + 64))
      : 310;

  return (
    <div
      style={{
        gridColumn: chart.spanFull ? '1 / -1' : undefined,
        background: '#ffffff',
        borderRadius: '18px',
        border: '1px solid #e2e8f0',
        padding: '18px 20px',
        boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        minWidth: 0,
        boxSizing: 'border-box'
      }}
    >
      {/* Header Row */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '10px',
          flexWrap: 'wrap'
        }}
      >
        <div style={{ minWidth: 0, flex: '1 1 240px' }}>
          <div style={{ fontSize: '11.5px', fontWeight: 800, color: primarySeries.color || '#2563eb', letterSpacing: '0.3px', marginBottom: '2px' }}>
            CHART {chartIndex + 1}: {activeType === 'pie' ? 'สัดส่วนข้อมูล (PROPORTION)' : activeType === 'horizontal_bar' || activeType === 'bar' ? 'จัดอันดับและเปรียบเทียบ (RANKING)' : activeType === 'composed' ? 'เปรียบเทียบ 2 มิติ (MULTI-METRIC)' : activeType === 'radar' ? 'สมดุลรายมิติ (RADAR)' : 'แนวโน้มข้อมูล (TREND)'}
          </div>
          <h4 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#0f172a', lineHeight: 1.35 }}>
            {chart.title}
          </h4>
          {chart.description && (
            <p style={{ margin: '3px 0 0 0', fontSize: '12.5px', color: '#64748b', lineHeight: 1.45 }}>
              {chart.description}
            </p>
          )}
        </div>

        {/* Interactive Chart Type Switcher */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '3px',
            background: '#f1f5f9',
            padding: '3px',
            borderRadius: '9px',
            flexShrink: 0,
            flexWrap: 'wrap'
          }}
        >
          {CHART_TYPE_SWITCH_OPTIONS.map((opt) => {
            const isSelected = activeType === opt.type;
            return (
              <button
                key={opt.type}
                type="button"
                onClick={() => setActiveType(opt.type)}
                style={{
                  border: 'none',
                  borderRadius: '6px',
                  padding: '3px 8px',
                  fontSize: '11px',
                  fontWeight: isSelected ? 800 : 600,
                  background: isSelected ? '#ffffff' : 'transparent',
                  color: isSelected ? '#1d4ed8' : '#64748b',
                  boxShadow: isSelected ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                  cursor: 'pointer'
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Chart Canvas */}
      <div style={{ width: '100%', height: `${chartHeight}px`, minWidth: 0 }}>
        <ResponsiveContainer width="100%" height="100%">
          {activeType === 'horizontal_bar' ? (
            <BarChart
              data={chart.data}
              layout="vertical"
              margin={{ top: 8, right: 24, left: 10, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
              <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} />
              <YAxis
                type="category"
                dataKey="name"
                width={145}
                tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }}
              />
              <Tooltip formatter={tooltipFormatter} labelFormatter={tooltipLabelFormatter} />
              {chart.series.length > 1 && <Legend wrapperStyle={{ fontSize: '12px' }} />}
              {chart.series.map((s) => (
                <Bar
                  key={s.key}
                  dataKey={s.key}
                  name={s.label}
                  fill={s.color}
                  radius={[0, 6, 6, 0]}
                  maxBarSize={24}
                />
              ))}
            </BarChart>
          ) : activeType === 'line' ? (
            <LineChart data={chart.data} margin={{ top: 10, right: 20, left: 4, bottom: 24 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fill: '#475569' }}
                angle={chart.data.length > 6 ? -20 : 0}
                textAnchor={chart.data.length > 6 ? 'end' : 'middle'}
                interval={0}
                height={chart.data.length > 6 ? 52 : 30}
              />
              <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
              <Tooltip formatter={tooltipFormatter} labelFormatter={tooltipLabelFormatter} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              {chart.series.map((s) => (
                <Line
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  name={s.label}
                  stroke={s.color}
                  strokeWidth={2.6}
                  dot={{ r: 4, fill: s.color }}
                  activeDot={{ r: 6 }}
                />
              ))}
            </LineChart>
          ) : activeType === 'area' ? (
            <AreaChart data={chart.data} margin={{ top: 10, right: 20, left: 4, bottom: 24 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fill: '#475569' }}
                angle={chart.data.length > 6 ? -20 : 0}
                textAnchor={chart.data.length > 6 ? 'end' : 'middle'}
                interval={0}
                height={chart.data.length > 6 ? 52 : 30}
              />
              <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
              <Tooltip formatter={tooltipFormatter} labelFormatter={tooltipLabelFormatter} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              {chart.series.map((s) => (
                <Area
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  name={s.label}
                  stroke={s.color}
                  fill={`${s.color}28`}
                  strokeWidth={2.4}
                />
              ))}
            </AreaChart>
          ) : activeType === 'pie' ? (
            <PieChart>
              <Pie
                data={chart.data}
                dataKey={primarySeries.key}
                nameKey="name"
                cx="50%"
                cy="48%"
                innerRadius={56}
                outerRadius={104}
                paddingAngle={2}
                label={({ name, percent }: any) =>
                  `${String(name || '').slice(0, 14)} ${((percent || 0) * 100).toFixed(1)}%`
                }
                labelLine={{ stroke: '#cbd5e1' }}
              >
                {chart.data.map((_entry, idx) => (
                  <Cell key={`cell-${idx}`} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={tooltipFormatter} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
            </PieChart>
          ) : activeType === 'radar' ? (
            <RadarChart cx="50%" cy="50%" outerRadius="72%" data={chart.data.slice(0, 10)}>
              <PolarGrid stroke="#e2e8f0" />
              <PolarAngleAxis dataKey="name" tick={{ fontSize: 11, fill: '#334155' }} />
              <PolarRadiusAxis tick={{ fontSize: 10, fill: '#64748b' }} />
              <Tooltip formatter={tooltipFormatter} labelFormatter={tooltipLabelFormatter} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              {chart.series.map((s) => (
                <Radar
                  key={s.key}
                  name={s.label}
                  dataKey={s.key}
                  stroke={s.color}
                  fill={s.color}
                  fillOpacity={0.22}
                />
              ))}
            </RadarChart>
          ) : activeType === 'composed' && chart.series.length > 1 ? (
            <ComposedChart data={chart.data} margin={{ top: 10, right: 20, left: 4, bottom: 24 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fill: '#475569' }}
                angle={chart.data.length > 6 ? -20 : 0}
                textAnchor={chart.data.length > 6 ? 'end' : 'middle'}
                interval={0}
                height={chart.data.length > 6 ? 52 : 30}
              />
              <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
              <Tooltip formatter={tooltipFormatter} labelFormatter={tooltipLabelFormatter} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              {chart.series.map((s, idx) =>
                s.type === 'line' || idx === chart.series.length - 1 ? (
                  <Line
                    key={s.key}
                    type="monotone"
                    dataKey={s.key}
                    name={s.label}
                    stroke={s.color}
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: s.color }}
                  />
                ) : (
                  <Bar
                    key={s.key}
                    dataKey={s.key}
                    name={s.label}
                    fill={s.color}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                  />
                )
              )}
            </ComposedChart>
          ) : (
            <BarChart data={chart.data} margin={{ top: 10, right: 20, left: 4, bottom: 24 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fill: '#475569' }}
                angle={chart.data.length > 6 ? -20 : 0}
                textAnchor={chart.data.length > 6 ? 'end' : 'middle'}
                interval={0}
                height={chart.data.length > 6 ? 52 : 30}
              />
              <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
              <Tooltip formatter={tooltipFormatter} labelFormatter={tooltipLabelFormatter} />
              {chart.series.length > 1 && <Legend wrapperStyle={{ fontSize: '12px' }} />}
              {chart.series.map((s) => (
                <Bar
                  key={s.key}
                  dataKey={s.key}
                  name={s.label}
                  fill={s.color}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={38}
                />
              ))}
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>

      {/* Footer Metadata */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          fontSize: '11px',
          color: '#94a3b8',
          borderTop: '1px solid #f1f5f9',
          paddingTop: '8px',
          flexWrap: 'wrap'
        }}
      >
        <span>
          แหล่งข้อมูล: <strong style={{ color: '#475569' }}>{chart.datasetName}</strong> ({chart.rowCountUsed.toLocaleString()} แถว)
        </span>
        <span>แกนหลัก: {chart.xLabel}</span>
      </div>
    </div>
  );
};

export interface GeneratedTopicDashboardRendererProps {
  record: GeneratedDashboardRecord;
  isEmbedded?: boolean;
  onOpenDatasetHub?: () => void;
}

export const GeneratedTopicDashboardRenderer: React.FC<GeneratedTopicDashboardRendererProps> = ({
  record,
  isEmbedded = false,
  onOpenDatasetHub
}) => {
  const [tableSearch, setTableSearch] = useState<string>('');
  const spec = record.dashboardSpec;
  const accent = record.topicColor || '#0284c7';

  const filteredTableRows = useMemo(() => {
    if (!spec?.highlightTable?.rows) return [];
    const q = tableSearch.trim().toLowerCase();
    if (!q) return spec.highlightTable.rows;
    return spec.highlightTable.rows.filter((row) =>
      spec.highlightTable!.columns.some((col) => String(row?.[col] ?? '').toLowerCase().includes(q))
    );
  }, [spec, tableSearch]);

  if (!spec) return null;

  const updatedLabel = (() => {
    try {
      return new Date(record.updatedAt).toLocaleString('th-TH', {
        dateStyle: 'medium',
        timeStyle: 'short'
      });
    } catch {
      return record.updatedAt;
    }
  })();

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '18px',
        fontFamily: "'Kanit', sans-serif",
        width: '100%',
        boxSizing: 'border-box',
        ...(isEmbedded
          ? {
              marginTop: '24px',
              padding: '20px',
              borderRadius: '20px',
              background: '#f8fafc',
              border: `1.5px solid ${accent}44`
            }
          : {})
      }}
    >
      {/* 1. Executive Header Card */}
      <div
        style={{
          background: `linear-gradient(135deg, ${accent}14 0%, #ffffff 60%, #f8fafc 100%)`,
          borderRadius: '18px',
          border: `1.5px solid ${accent}40`,
          padding: '20px 22px',
          boxShadow: '0 4px 18px rgba(15, 23, 42, 0.04)',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px'
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '14px',
            flexWrap: 'wrap'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0, flex: '1 1 320px' }}>
            <div
              style={{
                width: '46px',
                height: '46px',
                borderRadius: '14px',
                background: accent,
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                boxShadow: `0 6px 16px ${accent}38`
              }}
            >
              {renderMdcTopicIcon(record.topicIcon || 'BarChart3', 23, '#ffffff')}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: '#0f172a', lineHeight: 1.25 }}>
                  {spec.dashboardTitle || record.topicTitle}
                </h2>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 800,
                    padding: '2px 9px',
                    borderRadius: '999px',
                    background: record.aiEngineMode === 'openrouter' ? '#eff6ff' : '#ecfdf5',
                    color: record.aiEngineMode === 'openrouter' ? '#1d4ed8' : '#047857',
                    border: record.aiEngineMode === 'openrouter' ? '1px solid #bfdbfe' : '1px solid #a7f3d0',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  {record.aiEngineMode === 'openrouter' ? <Sparkles size={11} /> : <Cpu size={11} />}
                  {record.aiEngineMode === 'openrouter'
                    ? `AI Dashboard (${record.modelUsed || 'OpenRouter'})`
                    : 'Smart Data Dashboard'}
                </span>
              </div>
              <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#475569', lineHeight: 1.5 }}>
                {spec.subtitle}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 700,
                color: '#475569',
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                padding: '5px 10px',
                borderRadius: '9px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              <Database size={12} color={accent} />
              <span>
                {record.sourceSummary?.datasetCount || 1} ชุดข้อมูล •{' '}
                {Number(record.sourceSummary?.totalRows || 0).toLocaleString()} แถว (100%)
              </span>
            </span>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 600,
                color: '#64748b',
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                padding: '5px 10px',
                borderRadius: '9px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              <Clock size={12} />
              <span>อัปเดต {updatedLabel}</span>
            </span>
            {onOpenDatasetHub && (
              <button
                type="button"
                onClick={onOpenDatasetHub}
                style={{
                  padding: '6px 12px',
                  borderRadius: '9px',
                  border: `1px solid ${accent}66`,
                  background: '#ffffff',
                  color: accent,
                  fontSize: '12px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px'
                }}
              >
                <SlidersHorizontal size={12} />
                <span>ปรับ Prompt / สร้างใหม่</span>
              </button>
            )}
          </div>
        </div>

        {/* Prompt Tag */}
        {record.prompt && (
          <div
            style={{
              padding: '9px 13px',
              borderRadius: '10px',
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              fontSize: '12px',
              color: '#334155',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
              lineHeight: 1.5
            }}
          >
            <span style={{ fontWeight: 800, color: accent, flexShrink: 0 }}>Prompt:</span>
            <span>{record.prompt}</span>
          </div>
        )}

        {/* Notice if raw datasets were used */}
        {(record.sourceSummary?.rawFallbackCount || 0) > 0 && (
          <div
            style={{
              padding: '8px 12px',
              borderRadius: '9px',
              background: '#fffbeb',
              border: '1px solid #fde68a',
              color: '#92400e',
              fontSize: '12px',
              display: 'flex',
              alignItems: 'center',
              gap: '7px'
            }}
          >
            <AlertTriangle size={14} />
            <span>
              หมายเหตุ: มีชุดข้อมูล {record.sourceSummary.rawFallbackCount} ชุดที่ยังไม่ได้ผ่านการ Clean 6 ขั้นตอน ระบบจึงคำนวณจากข้อมูลดิบต้นทาง สามารถทำ Clean และกด Generate Dashboard ใหม่ได้ทุกเมื่อ
            </span>
          </div>
        )}
      </div>

      {/* 2. Section 1: Executive KPI Summary Cards (4–5 Cards matching Moral Credit / Moral Lecturers) */}
      {spec.kpis && spec.kpis.length > 0 && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(215px, 1fr))',
            gap: '16px'
          }}
        >
          {spec.kpis.map((kpi) => (
            <div
              key={kpi.id}
              style={{
                background: '#ffffff',
                borderRadius: '16px',
                border: '1.5px solid #e2e8f0',
                borderTop: `4px solid ${kpi.accentColor || accent}`,
                padding: '18px 20px',
                boxShadow: '0 4px 12px rgba(15, 23, 42, 0.04)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '6px'
              }}
            >
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#64748b', lineHeight: 1.35 }}>
                {kpi.title}
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', flexWrap: 'wrap', margin: '4px 0' }}>
                <span
                  style={{
                    fontSize: '30px',
                    fontWeight: 900,
                    color: '#0f172a',
                    letterSpacing: '-0.5px',
                    lineHeight: 1.1
                  }}
                >
                  {kpi.formattedValue}
                </span>
                {kpi.unit && (
                  <span style={{ fontSize: '14px', fontWeight: 700, color: kpi.accentColor || accent }}>
                    {kpi.unit}
                  </span>
                )}
              </div>
              {kpi.subtitle && (
                <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 600, lineHeight: 1.4 }}>
                  {kpi.subtitle}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* 3. Section 2: Spatial Thailand 3D Map Card (Auto-shown when Province/Region column exists; auto-hidden otherwise) */}
      {spec.spatialMap && (
        <GeneratedSpatialMapCard spatialMap={spec.spatialMap} accentColor={accent} />
      )}

      {/* 4. Section 3: Multi-format Interactive Summary Charts Grid (CHART 1–4) */}
      {spec.charts && spec.charts.length > 0 && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(440px, 1fr))',
            gap: '18px',
            minWidth: 0
          }}
        >
          {spec.charts.map((chart, idx) => (
            <ChartCard key={chart.id} chart={chart} chartIndex={idx} />
          ))}
        </div>
      )}

      {/* 5. Section 4: Executive Summary & AI Key Insights */}
      {(spec.executiveSummary || (spec.keyInsights && spec.keyInsights.length > 0)) && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            gap: '16px'
          }}
        >
          {spec.executiveSummary && (
            <div
              style={{
                background: '#ffffff',
                borderRadius: '16px',
                border: '1.5px solid #e2e8f0',
                padding: '18px 20px',
                boxShadow: '0 2px 10px rgba(15, 23, 42, 0.03)'
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '7px',
                  fontSize: '14.5px',
                  fontWeight: 800,
                  color: '#0f172a',
                  marginBottom: '8px'
                }}
              >
                <BarChart3 size={16} color={accent} />
                <span>บทสรุปภาพรวมผู้บริหาร (Executive Summary)</span>
              </div>
              <p style={{ margin: 0, fontSize: '13.5px', color: '#334155', lineHeight: 1.7 }}>
                {spec.executiveSummary}
              </p>
            </div>
          )}

          {spec.keyInsights && spec.keyInsights.length > 0 && (
            <div
              style={{
                background: '#ffffff',
                borderRadius: '16px',
                border: '1.5px solid #e2e8f0',
                padding: '18px 20px',
                boxShadow: '0 2px 10px rgba(15, 23, 42, 0.03)'
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '7px',
                  fontSize: '14.5px',
                  fontWeight: 800,
                  color: '#0f172a',
                  marginBottom: '8px'
                }}
              >
                <Lightbulb size={16} color="#d97706" />
                <span>ประเด็นค้นพบสำคัญ (Key Insights)</span>
              </div>
              <ul
                style={{
                  margin: 0,
                  paddingLeft: '18px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  fontSize: '13.5px',
                  color: '#334155',
                  lineHeight: 1.55
                }}
              >
                {spec.keyInsights.map((ins, idx) => (
                  <li key={idx}>{ins}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* 6. Section 5: Interactive Full Dataset Table Viewer (for dedicated overview pages) OR Highlight Table (for embedded system pages) */}
      {!isEmbedded ? (
        <GeneratedTopicDatasetTableViewer
          topicId={record.topicId}
          topicTitle={record.topicTitle}
          accentColor={accent}
        />
      ) : spec.highlightTable && spec.highlightTable.rows.length > 0 && (
        <div
          style={{
            background: '#ffffff',
            borderRadius: '18px',
            border: '1px solid #e2e8f0',
            padding: '18px 20px',
            boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            minWidth: 0
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap'
            }}
          >
            <div>
              <h4
                style={{
                  margin: 0,
                  fontSize: '15px',
                  fontWeight: 800,
                  color: '#0f172a',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px'
                }}
              >
                <Table2 size={16} color={accent} />
                <span>{spec.highlightTable.title}</span>
              </h4>
              <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                แสดง {filteredTableRows.length} แถวเด่น จากทั้งหมด {spec.highlightTable.totalRows.toLocaleString()} แถว
              </div>
            </div>
            <div style={{ position: 'relative', minWidth: '220px' }}>
              <Search
                size={13}
                color="#94a3b8"
                style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }}
              />
              <input
                type="text"
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                placeholder="ค้นหาในตารางสรุป..."
                style={{
                  width: '100%',
                  padding: '6px 10px 6px 30px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '12px',
                  boxSizing: 'border-box',
                  outline: 'none'
                }}
              />
            </div>
          </div>

          <div style={{ width: '100%', overflowX: 'auto', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', minWidth: '520px' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1.5px solid #e2e8f0' }}>
                  <th
                    style={{
                      padding: '9px 10px',
                      textAlign: 'center',
                      fontWeight: 800,
                      color: '#64748b',
                      width: '44px'
                    }}
                  >
                    #
                  </th>
                  {spec.highlightTable.columns.map((col) => (
                    <th
                      key={col}
                      style={{
                        padding: '9px 12px',
                        textAlign: 'left',
                        fontWeight: 800,
                        color: '#1e293b',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredTableRows.map((row, idx) => (
                  <tr
                    key={idx}
                    style={{
                      borderBottom: '1px solid #f1f5f9',
                      background: idx % 2 === 0 ? '#ffffff' : '#fafcff'
                    }}
                  >
                    <td style={{ padding: '8px 10px', textAlign: 'center', color: '#94a3b8', fontWeight: 700 }}>
                      {idx + 1}
                    </td>
                    {spec.highlightTable!.columns.map((col) => (
                      <td
                        key={col}
                        style={{
                          padding: '8px 12px',
                          color: '#334155',
                          whiteSpace: 'nowrap',
                          maxWidth: '280px',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis'
                        }}
                        title={String(row?.[col] ?? '')}
                      >
                        {typeof row?.[col] === 'number'
                          ? formatThaiMetricNumber(row[col])
                          : String(row?.[col] ?? '-')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * Self-contained section embedded in the "ภาพรวม" tab of the 4 built-in system pillar pages.
 * Renders null when no AI Dashboard has been generated for that system topic.
 */
export const GeneratedTopicEmbeddedSection: React.FC<{
  topicId: string;
  onNavigatePage?: (pageId: string) => void;
}> = ({ topicId, onNavigatePage }) => {
  const [record, setRecord] = useState<GeneratedDashboardRecord | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const list = await fetchGeneratedDashboardsFromApi(topicId);
      if (active) {
        setRecord(list[0] || null);
      }
    };
    load();
    const unsub = onGeneratedDashboardsUpdated(load);
    return () => {
      active = false;
      unsub();
    };
  }, [topicId]);

  if (!record) return null;

  return (
    <GeneratedTopicDashboardRenderer
      record={record}
      isEmbedded
      onOpenDatasetHub={onNavigatePage ? () => onNavigatePage('datasets') : undefined}
    />
  );
};
