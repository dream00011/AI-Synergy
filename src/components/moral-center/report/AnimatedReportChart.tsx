import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  LabelList
} from 'recharts';
import { Play } from 'lucide-react';
import type { ReportAnimationPreset, ReportChartConfig } from './reportTypes';

export interface AnimatedReportChartProps {
  config: ReportChartConfig;
  heightPx?: number;
  onReplayAnimation?: () => void;
  hideChrome?: boolean;
  fontFamily?: string;
  cardBorder?: string;
  cardRadius?: string;
  cardShadow?: string;
}

const PIE_FALLBACK_COLORS = ['#0284c7', '#059669', '#7c3aed', '#f59e0b', '#dc2626', '#0ea5e9', '#14b8a6', '#ec4899'];

/**
 * Custom Staggered Animated Bar Shape — ทำให้แต่ละแท่งขยับขึ้น/ขยายด้วยจังหวะเวลาที่ไม่เท่ากัน (Staggered Delay)
 */
const makeStaggeredBarShape = (
  preset: ReportAnimationPreset,
  durationMs: number,
  staggerMs: number,
  seriesIndex: number,
  horizontal = false
) => {
  return (props: any) => {
    const { x, y, width, height, fill, index = 0 } = props;
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
      return <g />;
    }

    const animEnabled = preset !== 'none' && durationMs > 0;
    const baseDelay =
      preset === 'sequential-draw'
        ? seriesIndex * Math.max(320, durationMs * 0.55) + index * Math.round(staggerMs * 0.45)
        : index * staggerMs + seriesIndex * Math.round(staggerMs * 1.4);

    const animClass =
      !animEnabled
        ? ''
        : preset === 'elastic-bounce'
          ? horizontal
            ? 'mdc-chart-bar-elastic-h'
            : 'mdc-chart-bar-elastic-v'
          : preset === 'smooth-fade-rise'
            ? 'mdc-chart-bar-fade'
            : preset === 'zoom-spotlight'
              ? 'mdc-chart-bar-zoom'
              : horizontal
                ? 'mdc-chart-bar-wave-h'
                : 'mdc-chart-bar-wave-v';

    return (
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={5}
        ry={5}
        fill={fill}
        className={animClass}
        style={
          animEnabled
            ? ({
                animationDuration: `${durationMs}ms`,
                animationDelay: `${baseDelay}ms`,
                transformOrigin: horizontal ? `${x}px ${y + height / 2}px` : `${x + width / 2}px ${y + height}px`
              } as React.CSSProperties)
            : undefined
        }
      />
    );
  };
};

function computeLinearTrend(rows: Record<string, any>[], yKey: string): Record<string, any>[] {
  const n = rows.length;
  if (n < 2) return rows;
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;
  for (let i = 0; i < n; i++) {
    const y = Number(rows[i]?.[yKey] ?? 0);
    sumX += i;
    sumY += y;
    sumXY += i * y;
    sumXX += i * i;
  }
  const denom = n * sumXX - sumX * sumX;
  const slope = denom === 0 ? 0 : (n * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / n;
  return rows.map((r, i) => ({
    ...r,
    __trendVal: Number((intercept + slope * i).toFixed(2))
  }));
}

export const AnimatedReportChart: React.FC<AnimatedReportChartProps> = ({
  config,
  heightPx = 360,
  onReplayAnimation,
  hideChrome = false,
  fontFamily = "'Kanit', sans-serif",
  cardBorder = '1px solid #e2e8f0',
  cardRadius = '14px',
  cardShadow
}) => {
  const { series, enhancements, animation, legend } = config;
  const primarySeries = series[0];

  const processedData = useMemo(() => {
    const base = [...(config.data || [])];
    if (primarySeries && enhancements.sortOrder !== 'default') {
      base.sort((a, b) => {
        const av = Number(a?.[primarySeries.key] ?? 0);
        const bv = Number(b?.[primarySeries.key] ?? 0);
        return enhancements.sortOrder === 'desc' ? bv - av : av - bv;
      });
    }
    if (enhancements.showTrendline && primarySeries) {
      return computeLinearTrend(base, primarySeries.key);
    }
    return base;
  }, [config.data, primarySeries, enhancements.sortOrder, enhancements.showTrendline]);

  const computedReferenceValue = useMemo(() => {
    if (!enhancements.showReferenceLine) return null;
    if (enhancements.referenceValue !== null && Number.isFinite(enhancements.referenceValue)) {
      return enhancements.referenceValue;
    }
    if (!primarySeries || processedData.length === 0) return null;
    const sum = processedData.reduce((acc, row) => acc + Number(row?.[primarySeries.key] ?? 0), 0);
    return Number((sum / processedData.length).toFixed(enhancements.decimals));
  }, [enhancements, primarySeries, processedData]);

  const animEnabled = animation.preset !== 'none' && animation.durationMs > 0;
  const chartMountKey = `${config.chartType}-${animation.preset}-${animation.durationMs}-${animation.staggerMs}-${animation.replayNonce || 0}`;
  const chartBodyHeight = Math.max(210, heightPx - (legend.show && (legend.position === 'top' || legend.position === 'bottom') ? 130 : 84));

  const formatNum = (val: any) => {
    const num = Number(val);
    if (!Number.isFinite(num)) return String(val ?? '');
    return `${num.toLocaleString(undefined, {
      minimumFractionDigits: 0,
      maximumFractionDigits: enhancements.decimals
    })}${enhancements.unit ? ` ${enhancements.unit}` : ''}`;
  };

  const legendBlockNode = legend.show ? (
    <div
      style={{
        padding: '10px 14px',
        borderRadius: '10px',
        background: '#f8fafc',
        border: '1px solid #e2e8f0',
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
        minWidth: legend.position === 'left' || legend.position === 'right' ? '200px' : undefined,
        maxWidth: legend.position === 'left' || legend.position === 'right' ? '250px' : undefined
      }}
    >
      {legend.title && (
        <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#334155' }}>
          {legend.title}
        </div>
      )}
      <div
        style={{
          display: 'flex',
          flexDirection: legend.position === 'left' || legend.position === 'right' ? 'column' : 'row',
          flexWrap: 'wrap',
          gap: '10px 16px'
        }}
      >
        {series.map((s) => (
          <div key={s.key} style={{ display: 'flex', alignItems: 'flex-start', gap: '7px' }}>
            <span
              style={{
                width: '13px',
                height: '13px',
                borderRadius: '4px',
                background: s.color,
                marginTop: '3px',
                flexShrink: 0,
                boxShadow: '0 1px 3px rgba(0,0,0,0.16)'
              }}
            />
            <div style={{ lineHeight: 1.35 }}>
              <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a' }}>{s.label}</div>
              {legend.showDescriptions && s.description && (
                <div style={{ fontSize: '12px', color: '#64748b' }}>{s.description}</div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  ) : null;

  const renderChartInner = () => {
    if (!processedData.length || !series.length) {
      return (
        <div style={{ height: chartBodyHeight, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontSize: '14px' }}>
          ไม่มีข้อมูลสำหรับแสดงกราฟ
        </div>
      );
    }

    const commonTooltip = (
      <Tooltip
        formatter={(val: any, name: any) => [formatNum(val), name]}
        contentStyle={{
          borderRadius: '10px',
          border: '1px solid #cbd5e1',
          boxShadow: '0 8px 24px rgba(15,23,42,0.12)',
          fontFamily,
          fontSize: '13px'
        }}
      />
    );

    if (config.chartType === 'pie' || config.chartType === 'donut') {
      const valKey = primarySeries.key;
      const pieData = processedData.map((row, idx) => ({
        name: String(row?.[config.xKey] ?? row?.name ?? `รายการ ${idx + 1}`),
        value: Math.max(0, Number(row?.[valKey] ?? 0))
      }));
      return (
        <ResponsiveContainer width="100%" height={chartBodyHeight}>
          <PieChart key={chartMountKey}>
            {commonTooltip}
            <Pie
              data={pieData}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={config.chartType === 'donut' ? '46%' : 0}
              outerRadius="78%"
              paddingAngle={2}
              isAnimationActive={animEnabled}
              animationDuration={animation.durationMs}
              animationEasing={animation.preset === 'elastic-bounce' ? 'ease-out' : 'ease-in-out'}
              label={
                enhancements.showDataLabels
                  ? ({ name, percent }: any) => `${String(name).slice(0, 12)} (${((percent || 0) * 100).toFixed(0)}%)`
                  : false
              }
            >
              {pieData.map((_, i) => (
                <Cell
                  key={i}
                  fill={series[i]?.color || PIE_FALLBACK_COLORS[i % PIE_FALLBACK_COLORS.length]}
                />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      );
    }

    if (config.chartType === 'radar') {
      return (
        <ResponsiveContainer width="100%" height={chartBodyHeight}>
          <RadarChart key={chartMountKey} data={processedData} outerRadius="74%">
            <PolarGrid stroke="#cbd5e1" />
            <PolarAngleAxis dataKey={config.xKey} tick={{ fontSize: 12.5, fill: config.axisColor || '#334155', fontWeight: 600 }} />
            <PolarRadiusAxis tick={{ fontSize: 11, fill: '#64748b' }} />
            {commonTooltip}
            {series.map((s, idx) => (
              <Radar
                key={s.key}
                name={s.label}
                dataKey={s.key}
                stroke={s.color}
                fill={s.color}
                fillOpacity={0.28}
                strokeWidth={2.5}
                isAnimationActive={animEnabled}
                animationBegin={idx * Math.max(180, animation.staggerMs * 2)}
                animationDuration={animation.durationMs}
              />
            ))}
          </RadarChart>
        </ResponsiveContainer>
      );
    }

    if (config.chartType === 'scatter') {
      const xKeyNum = series[0]?.key || 'x';
      const yKeyNum = series[1]?.key || series[0]?.key || 'y';
      return (
        <ResponsiveContainer width="100%" height={chartBodyHeight}>
          <ScatterChart key={chartMountKey} margin={{ top: 18, right: 24, bottom: 24, left: 14 }}>
            {enhancements.showGrid && <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />}
            <XAxis type="number" dataKey={xKeyNum} name={series[0]?.label || config.xAxisLabel} tick={{ fontSize: 12, fill: config.axisColor || '#475569' }} />
            <YAxis type="number" dataKey={yKeyNum} name={series[1]?.label || config.yAxisLabel} tick={{ fontSize: 12, fill: config.axisColor || '#475569' }} />
            {commonTooltip}
            {computedReferenceValue !== null && (
              <ReferenceLine y={computedReferenceValue} stroke="#f59e0b" strokeDasharray="5 4" />
            )}
            <Scatter
              name={config.title}
              data={processedData}
              fill={series[0]?.color || '#0284c7'}
              isAnimationActive={animEnabled}
              animationDuration={animation.durationMs}
            >
              {processedData.map((_, idx) => (
                <Cell key={idx} fill={PIE_FALLBACK_COLORS[idx % PIE_FALLBACK_COLORS.length]} />
              ))}
            </Scatter>
          </ScatterChart>
        </ResponsiveContainer>
      );
    }

    if (config.chartType === 'horizontal-bar') {
      return (
        <ResponsiveContainer width="100%" height={chartBodyHeight}>
          <BarChart key={chartMountKey} data={processedData} layout="vertical" margin={{ top: 12, right: 34, left: 26, bottom: 12 }}>
            {enhancements.showGrid && <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />}
            <XAxis type="number" tick={{ fontSize: 12, fill: config.axisColor || '#475569' }} />
            <YAxis type="category" dataKey={config.xKey} width={115} tick={{ fontSize: 12, fill: config.axisColor || '#334155', fontWeight: 600 }} />
            {commonTooltip}
            {series.map((s, sIdx) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                name={s.label}
                fill={s.color}
                isAnimationActive={false}
                shape={makeStaggeredBarShape(animation.preset, animation.durationMs, animation.staggerMs, sIdx, true)}
              >
                {enhancements.showDataLabels && (
                  <LabelList dataKey={s.key} position="right" formatter={formatNum} style={{ fontSize: 11.5, fontWeight: 700, fill: '#334155' }} />
                )}
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      );
    }

    if (config.chartType === 'line') {
      return (
        <ResponsiveContainer width="100%" height={chartBodyHeight}>
          <LineChart key={chartMountKey} data={processedData} margin={{ top: 18, right: 26, left: 10, bottom: 26 }}>
            {enhancements.showGrid && <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />}
            <XAxis dataKey={config.xKey} tick={{ fontSize: 12, fill: config.axisColor || '#475569' }} />
            <YAxis tick={{ fontSize: 12, fill: config.axisColor || '#475569' }} />
            {commonTooltip}
            {computedReferenceValue !== null && (
              <ReferenceLine y={computedReferenceValue} stroke="#f59e0b" strokeDasharray="5 4" label={{ value: enhancements.referenceLabel, position: 'insideTopRight', fill: '#d97706', fontSize: 11.5 }} />
            )}
            {series.map((s, idx) => (
              <Line
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.label}
                stroke={s.color}
                strokeWidth={3}
                dot={{ r: 5, fill: s.color, stroke: '#ffffff', strokeWidth: 2 }}
                isAnimationActive={animEnabled}
                animationBegin={idx * Math.max(220, animation.staggerMs * 2)}
                animationDuration={animation.durationMs}
              >
                {enhancements.showDataLabels && (
                  <LabelList dataKey={s.key} position="top" formatter={formatNum} style={{ fontSize: 11.5, fontWeight: 700, fill: s.color }} />
                )}
              </Line>
            ))}
            {enhancements.showTrendline && (
              <Line type="linear" dataKey="__trendVal" name="เส้นแนวโน้ม (Trendline)" stroke="#dc2626" strokeDasharray="6 4" strokeWidth={2} dot={false} isAnimationActive={animEnabled} animationBegin={450} animationDuration={animation.durationMs} />
            )}
          </LineChart>
        </ResponsiveContainer>
      );
    }

    if (config.chartType === 'area') {
      return (
        <ResponsiveContainer width="100%" height={chartBodyHeight}>
          <AreaChart key={chartMountKey} data={processedData} margin={{ top: 18, right: 26, left: 10, bottom: 26 }}>
            {enhancements.showGrid && <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />}
            <XAxis dataKey={config.xKey} tick={{ fontSize: 12, fill: config.axisColor || '#475569' }} />
            <YAxis tick={{ fontSize: 12, fill: config.axisColor || '#475569' }} />
            {commonTooltip}
            {computedReferenceValue !== null && (
              <ReferenceLine y={computedReferenceValue} stroke="#f59e0b" strokeDasharray="5 4" />
            )}
            {series.map((s, idx) => (
              <Area
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.label}
                stroke={s.color}
                fill={s.color}
                fillOpacity={0.22}
                strokeWidth={2.5}
                isAnimationActive={animEnabled}
                animationBegin={idx * Math.max(240, animation.staggerMs * 2)}
                animationDuration={animation.durationMs}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      );
    }

    if (config.chartType === 'bar' || config.chartType === 'stacked-bar') {
      return (
        <ResponsiveContainer width="100%" height={chartBodyHeight}>
          <BarChart key={chartMountKey} data={processedData} margin={{ top: 20, right: 24, left: 10, bottom: 26 }}>
            {enhancements.showGrid && <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />}
            <XAxis dataKey={config.xKey} tick={{ fontSize: 12, fill: config.axisColor || '#475569' }} />
            <YAxis tick={{ fontSize: 12, fill: config.axisColor || '#475569' }} />
            {commonTooltip}
            {computedReferenceValue !== null && (
              <ReferenceLine y={computedReferenceValue} stroke="#f59e0b" strokeDasharray="5 4" label={{ value: enhancements.referenceLabel, position: 'insideTopRight', fill: '#d97706', fontSize: 11.5 }} />
            )}
            {series.map((s, sIdx) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                name={s.label}
                fill={s.color}
                stackId={config.chartType === 'stacked-bar' ? 'stackA' : undefined}
                isAnimationActive={false}
                shape={makeStaggeredBarShape(animation.preset, animation.durationMs, animation.staggerMs, sIdx, false)}
              >
                {enhancements.showDataLabels && (
                  <LabelList dataKey={s.key} position="top" formatter={formatNum} style={{ fontSize: 11.5, fontWeight: 700, fill: '#334155' }} />
                )}
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      );
    }

    // Default: dual-axis ComposedChart (Bar + Line with asynchronous staggered timing!)
    const hasRightAxis = series.length >= 2;
    return (
      <ResponsiveContainer width="100%" height={chartBodyHeight}>
        <ComposedChart key={chartMountKey} data={processedData} margin={{ top: 20, right: hasRightAxis ? 28 : 16, left: 10, bottom: 26 }}>
          {enhancements.showGrid && <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />}
          <XAxis dataKey={config.xKey} tick={{ fontSize: 12, fill: config.axisColor || '#475569' }} />
          <YAxis yAxisId="left" tick={{ fontSize: 12, fill: config.axisColor || '#475569' }} />
          {hasRightAxis && <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12, fill: series[1]?.color || '#0284c7' }} />}
          {commonTooltip}
          {computedReferenceValue !== null && (
            <ReferenceLine yAxisId="left" y={computedReferenceValue} stroke="#f59e0b" strokeDasharray="5 4" label={{ value: enhancements.referenceLabel, position: 'insideTopLeft', fill: '#d97706', fontSize: 11.5 }} />
          )}
          {series.map((s, idx) => {
            const renderAsLine = s.renderAs === 'line' || (idx > 0 && s.renderAs !== 'bar');
            const axisId = idx > 0 && hasRightAxis ? 'right' : 'left';
            if (renderAsLine) {
              return (
                <Line
                  key={s.key}
                  yAxisId={axisId}
                  type="monotone"
                  dataKey={s.key}
                  name={s.label}
                  stroke={s.color}
                  strokeWidth={3}
                  dot={{ r: 5, fill: s.color, stroke: '#ffffff', strokeWidth: 2 }}
                  isAnimationActive={animEnabled}
                  animationBegin={Math.max(260, processedData.length * Math.round(animation.staggerMs * 0.55))}
                  animationDuration={animation.durationMs}
                >
                  {enhancements.showDataLabels && (
                    <LabelList dataKey={s.key} position="top" formatter={formatNum} style={{ fontSize: 11.5, fontWeight: 700, fill: s.color }} />
                  )}
                </Line>
              );
            }
            return (
              <Bar
                key={s.key}
                yAxisId={axisId}
                dataKey={s.key}
                name={s.label}
                fill={s.color}
                barSize={30}
                isAnimationActive={false}
                shape={makeStaggeredBarShape(animation.preset, animation.durationMs, animation.staggerMs, idx, false)}
              >
                {enhancements.showDataLabels && (
                  <LabelList dataKey={s.key} position="top" formatter={formatNum} style={{ fontSize: 11.5, fontWeight: 700, fill: '#334155' }} />
                )}
              </Bar>
            );
          })}
          {enhancements.showTrendline && (
            <Line yAxisId="left" type="linear" dataKey="__trendVal" name="เส้นแนวโน้ม" stroke="#dc2626" strokeDasharray="6 4" strokeWidth={2} dot={false} isAnimationActive={animEnabled} animationBegin={480} animationDuration={animation.durationMs} />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    );
  };

  const isHorizontalLegendSplit = legend.show && (legend.position === 'left' || legend.position === 'right');

  return (
    <div
      style={{
        background: config.backgroundColor || '#ffffff',
        borderRadius: cardRadius,
        padding: '15px 18px',
        border: cardBorder,
        boxShadow: cardShadow,
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        height: '100%',
        boxSizing: 'border-box',
        fontFamily
      }}
    >
      {/* Inline Keyframes for True Asynchronous Staggered Animations */}
      <style>{`
        @keyframes mdcBarWaveV {
          0% { transform: scaleY(0); opacity: 0; }
          100% { transform: scaleY(1); opacity: 1; }
        }
        @keyframes mdcBarWaveH {
          0% { transform: scaleX(0); opacity: 0; }
          100% { transform: scaleX(1); opacity: 1; }
        }
        @keyframes mdcBarElasticV {
          0% { transform: scaleY(0); opacity: 0; }
          68% { transform: scaleY(1.07); opacity: 1; }
          85% { transform: scaleY(0.97); opacity: 1; }
          100% { transform: scaleY(1); opacity: 1; }
        }
        @keyframes mdcBarElasticH {
          0% { transform: scaleX(0); opacity: 0; }
          68% { transform: scaleX(1.07); opacity: 1; }
          85% { transform: scaleX(0.97); opacity: 1; }
          100% { transform: scaleX(1); opacity: 1; }
        }
        @keyframes mdcBarFade {
          0% { opacity: 0; transform: translateY(14px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        @keyframes mdcBarZoom {
          0% { opacity: 0; transform: scale(0.75); }
          75% { opacity: 1; transform: scale(1.04); }
          100% { opacity: 1; transform: scale(1); }
        }
        .mdc-chart-bar-wave-v { opacity: 0; animation: mdcBarWaveV 900ms cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .mdc-chart-bar-wave-h { opacity: 0; animation: mdcBarWaveH 900ms cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .mdc-chart-bar-elastic-v { opacity: 0; animation: mdcBarElasticV 1050ms cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .mdc-chart-bar-elastic-h { opacity: 0; animation: mdcBarElasticH 1050ms cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .mdc-chart-bar-fade { opacity: 0; animation: mdcBarFade 850ms ease forwards; }
        .mdc-chart-bar-zoom { opacity: 0; animation: mdcBarZoom 950ms cubic-bezier(0.16, 1, 0.3, 1) forwards; }
      `}</style>

      {/* Chart Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '16px', fontWeight: 800, color: config.titleColor || '#0f172a', lineHeight: 1.35 }}>
            {config.title}
          </div>
          {config.subtitle && (
            <div style={{ fontSize: '13px', color: '#64748b', marginTop: '2px' }}>
              {config.subtitle}
            </div>
          )}
        </div>

        {!hideChrome && onReplayAnimation && animEnabled && (
          <button
            type="button"
            data-report-ui-chrome="true"
            onClick={(e) => {
              e.stopPropagation();
              onReplayAnimation();
            }}
            title="เล่นแอนิเมชันกราฟซ้ำ"
            style={{
              padding: '5px 10px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              background: '#f8fafc',
              color: '#0369a1',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              flexShrink: 0
            }}
          >
            <Play size={12} />
            <span>เล่นซ้ำ</span>
          </button>
        )}
      </div>

      {legend.show && legend.position === 'top' && legendBlockNode}

      {/* Chart + Optional Left/Right Legend Split */}
      <div style={{ display: 'flex', flexDirection: isHorizontalLegendSplit ? 'row' : 'column', gap: '12px', alignItems: 'stretch', width: '100%', flex: 1, minHeight: 0 }}>
        {legend.show && legend.position === 'left' && legendBlockNode}
        <div style={{ flex: 1, width: '100%', minWidth: 0, display: 'flex', alignItems: 'center' }}>{renderChartInner()}</div>
        {legend.show && legend.position === 'right' && legendBlockNode}
      </div>

      {legend.show && legend.position === 'bottom' && legendBlockNode}

      {/* Optional Linked Data Table */}
      {enhancements.showDataTable && processedData.length > 0 && (
        <div style={{ overflowX: 'auto', marginTop: '4px', borderTop: '1px solid #e2e8f0', paddingTop: '8px' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
            <thead>
              <tr style={{ background: '#f1f5f9' }}>
                <th style={{ padding: '6px 10px', textAlign: 'left', color: '#0f172a', fontWeight: 800 }}>
                  {config.xAxisLabel || 'หมวดหมู่'}
                </th>
                {series.map((s) => (
                  <th key={s.key} style={{ padding: '6px 10px', textAlign: 'right', color: s.color, fontWeight: 800 }}>
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {processedData.slice(0, 10).map((row, idx) => (
                <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '5px 10px', fontWeight: 600, color: '#1e293b' }}>
                    {String(row?.[config.xKey] ?? row?.name ?? '')}
                  </td>
                  {series.map((s) => (
                    <td key={s.key} style={{ padding: '5px 10px', textAlign: 'right', color: '#334155' }}>
                      {formatNum(row?.[s.key])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
