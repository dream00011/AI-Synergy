import React, { useState, useMemo, useEffect } from 'react';
import { MapPin, RotateCcw, TrendingUp, Award, Layers, X } from 'lucide-react';
import {
  Thailand3dShadedMap,
  THAILAND_PROVINCE_ID_TO_TH,
  type RegionalScoreDialogItem
} from './Thailand3dShadedMap';
import { getMdcRegionKey, PROVINCE_TO_MDC_REGION } from '../data/moralMdcSurveyData';
import {
  formatThaiMetricNumber,
  type ComputedSpatialMapData,
  type ComputedSpatialMetricLayer
} from '../data/aiDashboardGeneratorService';

export interface GeneratedSpatialMapCardProps {
  spatialMap: ComputedSpatialMapData;
  accentColor?: string;
}

const REGION_THAI_NAMES: Record<string, string> = {
  North: 'ภาคเหนือ',
  Northeast: 'ภาคตะวันออกเฉียงเหนือ',
  Central: 'ภาคกลางและปริมณฑล',
  East: 'ภาคตะวันออก',
  West: 'ภาคตะวันตก',
  South: 'ภาคใต้'
};

const REGION_COLORS: Record<string, string> = {
  North: '#7c3aed',
  Northeast: '#d97706',
  Central: '#2563eb',
  East: '#0891b2',
  West: '#ea580c',
  South: '#059669'
};

const FIVE_TIER_STYLES = [
  { color: '#1e3a8a', label: 'ระดับสูงมาก', bg: '#eff6ff', text: '#1e3a8a', border: '#93c5fd', emotion: 'very-happy' as const },
  { color: '#2563eb', label: 'ระดับสูง', bg: '#eff6ff', text: '#1d4ed8', border: '#bfdbfe', emotion: 'happy' as const },
  { color: '#38bdf8', label: 'ระดับปานกลาง', bg: '#f0f9ff', text: '#0369a1', border: '#bae6fd', emotion: 'neutral' as const },
  { color: '#93c5fd', label: 'ระดับเริ่มต้น', bg: '#f8fafc', text: '#475569', border: '#cbd5e1', emotion: 'sad' as const },
  { color: '#dbeafe', label: 'ระดับต่ำ', bg: '#f8fafc', text: '#64748b', border: '#e2e8f0', emotion: 'very-sad' as const }
];

function getTierForValue(val: number, min: number, max: number) {
  if (!Number.isFinite(val)) return FIVE_TIER_STYLES[4];
  const span = max - min;
  if (span <= 0) return FIVE_TIER_STYLES[1];
  const ratio = (val - min) / span;
  if (ratio >= 0.8) return FIVE_TIER_STYLES[0];
  if (ratio >= 0.6) return FIVE_TIER_STYLES[1];
  if (ratio >= 0.4) return FIVE_TIER_STYLES[2];
  if (ratio >= 0.2) return FIVE_TIER_STYLES[3];
  return FIVE_TIER_STYLES[4];
}

const TH_PROVINCE_TO_REGION: Map<string, string> = (() => {
  const m = new Map<string, string>();
  for (const [pId, rKey] of Object.entries(PROVINCE_TO_MDC_REGION)) {
    const th = THAILAND_PROVINCE_ID_TO_TH[pId];
    if (th) m.set(th, rKey);
  }
  return m;
})();

export const GeneratedSpatialMapCard: React.FC<GeneratedSpatialMapCardProps> = ({
  spatialMap,
  accentColor = '#2563eb'
}) => {
  const metricLayers: ComputedSpatialMetricLayer[] = useMemo(() => {
    if (Array.isArray(spatialMap.metrics) && spatialMap.metrics.length > 0) {
      return spatialMap.metrics;
    }
    const vals = Object.values(spatialMap.provinceValues || {});
    const totalVal =
      spatialMap.aggregation === 'avg'
        ? spatialMap.avgValue
        : vals.reduce((a, b) => a + b, 0);
    return [
      {
        key: 'metric_0',
        column: spatialMap.metricColumn,
        label: spatialMap.metricLabel,
        unit: spatialMap.unit,
        aggregation: spatialMap.aggregation,
        accentColor,
        provinceValues: spatialMap.provinceValues,
        regionValues: spatialMap.regionValues,
        minValue: spatialMap.minValue,
        maxValue: spatialMap.maxValue,
        avgValue: spatialMap.avgValue,
        totalValue: Number(totalVal.toFixed(2))
      }
    ];
  }, [spatialMap, accentColor]);

  const [activeMetricKey, setActiveMetricKey] = useState<string>(metricLayers[0]?.key || 'metric_0');
  const [selectedRegion, setSelectedRegion] = useState<string | null>(null);
  const [selectedProvince, setSelectedProvince] = useState<string | null>(null);
  const [hoveredRegion, setHoveredRegion] = useState<string | null>(null);
  const [hoveredProvince, setHoveredProvince] = useState<string | null>(null);

  useEffect(() => {
    if (!metricLayers.some((m) => m.key === activeMetricKey)) {
      setActiveMetricKey(metricLayers[0]?.key || 'metric_0');
    }
  }, [metricLayers, activeMetricKey]);

  const activeLayer = useMemo(
    () => metricLayers.find((m) => m.key === activeMetricKey) || metricLayers[0],
    [metricLayers, activeMetricKey]
  );

  const layerAccent = activeLayer?.accentColor || accentColor;
  const unitSuffix = activeLayer?.unit ? ` ${activeLayer.unit}` : '';

  // Province national rank lookup for active metric
  const provinceRankMap = useMemo(() => {
    const sorted = Object.entries(activeLayer.provinceValues || {}).sort((a, b) => b[1] - a[1]);
    const map = new Map<string, number>();
    sorted.forEach(([prov], idx) => map.set(prov, idx + 1));
    return map;
  }, [activeLayer]);

  const topProvinceEntry = useMemo(() => {
    const sorted = Object.entries(activeLayer.provinceValues || {}).sort((a, b) => b[1] - a[1]);
    return sorted[0] || null;
  }, [activeLayer]);

  const lowestProvinceEntry = useMemo(() => {
    const sorted = Object.entries(activeLayer.provinceValues || {}).sort((a, b) => a[1] - b[1]);
    return sorted[0] || null;
  }, [activeLayer]);

  // Dynamic 5-tier legend thresholds matching MoralCreditRegionalMapCard bottom-right card
  const legendItems = useMemo(() => {
    const min = activeLayer.minValue;
    const max = activeLayer.maxValue;
    const span = max - min;
    const fmt = (v: number) => `${formatThaiMetricNumber(v, activeLayer.unit)}${unitSuffix}`;
    if (span <= 0) {
      return [
        { color: FIVE_TIER_STYLES[1].color, label: fmt(max) },
        { color: '#f1f5f9', label: 'ไม่มีข้อมูล' }
      ];
    }
    const t80 = min + span * 0.8;
    const t60 = min + span * 0.6;
    const t40 = min + span * 0.4;
    const t20 = min + span * 0.2;
    return [
      { color: FIVE_TIER_STYLES[0].color, label: `≥ ${fmt(t80)}` },
      { color: FIVE_TIER_STYLES[1].color, label: `${fmt(t60)} – ${fmt(t80)}` },
      { color: FIVE_TIER_STYLES[2].color, label: `${fmt(t40)} – ${fmt(t60)}` },
      { color: FIVE_TIER_STYLES[3].color, label: `${fmt(t20)} – ${fmt(t40)}` },
      { color: FIVE_TIER_STYLES[4].color, label: `< ${fmt(t20)}` }
    ];
  }, [activeLayer, unitSuffix]);

  const getProvinceFill = (id: string, _name: string): string => {
    const thName = THAILAND_PROVINCE_ID_TO_TH[id.toLowerCase()];
    if (!thName) return '#f1f5f9';
    const val = activeLayer.provinceValues[thName];
    if (val === undefined || val === null) return '#f1f5f9';
    return getTierForValue(val, activeLayer.minValue, activeLayer.maxValue).color;
  };

  const regionalScoreDialogs: RegionalScoreDialogItem[] = useMemo(() => {
    const entries = Object.values(activeLayer.regionValues || {});
    if (entries.length === 0) return [];
    const rVals = entries.map((e) => e.value);
    const rMin = Math.min(...rVals);
    const rMax = Math.max(...rVals);
    return entries.map((reg) => {
      const t = getTierForValue(reg.value, rMin, rMax);
      return {
        regionKey: reg.regionKey,
        name: reg.regionName,
        score: `${formatThaiMetricNumber(reg.value, activeLayer.unit)}${unitSuffix}`,
        tier: `${reg.provinceCount} จว.`,
        color: t.color,
        badgeBg: t.bg,
        badgeText: t.text,
        badgeBorder: t.border,
        isSelected: selectedRegion === reg.regionKey,
        emotion: t.emotion
      };
    });
  }, [activeLayer, selectedRegion, unitSuffix]);

  const rankedItems = useMemo(() => {
    if (spatialMap.mode === 'region') {
      return Object.values(activeLayer.regionValues)
        .map((r) => ({
          key: r.regionKey,
          label: r.regionName,
          regionKey: r.regionKey,
          value: r.value,
          sublabel: `${r.provinceCount} จังหวัด`
        }))
        .sort((a, b) => b.value - a.value);
    }

    return Object.entries(activeLayer.provinceValues)
      .map(([prov, val]) => {
        const rKey = TH_PROVINCE_TO_REGION.get(prov) || 'Central';
        return {
          key: prov,
          label: prov,
          regionKey: rKey,
          value: val,
          sublabel: REGION_THAI_NAMES[rKey] || rKey
        };
      })
      .filter((item) => (!selectedRegion ? true : item.regionKey === selectedRegion))
      .sort((a, b) => b.value - a.value)
      .slice(0, 15);
  }, [spatialMap.mode, activeLayer, selectedRegion]);

  const maxRankedVal = rankedItems[0]?.value || activeLayer.maxValue || 1;

  // Hover province info for Dark Floating Card (Top-Left of Map)
  const hoveredProvinceInfo = useMemo(() => {
    if (!hoveredProvince) return null;
    const val = activeLayer.provinceValues[hoveredProvince];
    const rKey = TH_PROVINCE_TO_REGION.get(hoveredProvince) || 'Central';
    return {
      province: hoveredProvince,
      regionName: REGION_THAI_NAMES[rKey] || rKey,
      hasData: val !== undefined && val !== null,
      value: val,
      rank: provinceRankMap.get(hoveredProvince) || null
    };
  }, [hoveredProvince, activeLayer, provinceRankMap]);

  // Selected province drill-down data (across ALL metric layers!)
  const selectedProvinceInfo = useMemo(() => {
    if (!selectedProvince) return null;
    const val = activeLayer.provinceValues[selectedProvince];
    const rKey = TH_PROVINCE_TO_REGION.get(selectedProvince) || 'Central';
    return {
      province: selectedProvince,
      regionKey: rKey,
      regionName: REGION_THAI_NAMES[rKey] || rKey,
      hasData: val !== undefined && val !== null,
      rank: provinceRankMap.get(selectedProvince) || null,
      allMetrics: metricLayers.map((layer) => ({
        key: layer.key,
        label: layer.label,
        value: layer.provinceValues[selectedProvince],
        unit: layer.unit,
        color: layer.accentColor
      }))
    };
  }, [selectedProvince, activeLayer, provinceRankMap, metricLayers]);

  const selectedRegionInfo = useMemo(() => {
    if (!selectedRegion) return null;
    const stat = activeLayer.regionValues[selectedRegion];
    if (!stat) return null;
    return {
      ...stat,
      allMetrics: metricLayers.map((layer) => ({
        key: layer.key,
        label: layer.label,
        value: layer.regionValues[selectedRegion]?.value,
        unit: layer.unit,
        color: layer.accentColor
      }))
    };
  }, [selectedRegion, activeLayer, metricLayers]);

  return (
    <div
      style={{
        background: '#ffffff',
        borderRadius: '18px',
        border: '1.5px solid #e2e8f0',
        padding: '22px',
        boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        fontFamily: "'Kanit', sans-serif"
      }}
    >
      {/* Header Row */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap'
        }}
      >
        <div>
          <div
            style={{
              fontSize: '12px',
              fontWeight: 800,
              color: layerAccent,
              letterSpacing: '0.3px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px'
            }}
          >
            <MapPin size={14} />
            <span>SPATIAL OVERVIEW • แผนที่ประเทศไทย 3 มิติเชิงพื้นที่</span>
          </div>
          <h3 style={{ margin: '3px 0 4px 0', fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>
            {spatialMap.title}
          </h3>
          <p style={{ margin: 0, fontSize: '12.5px', color: '#64748b' }}>
            {spatialMap.description}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {(selectedRegion || selectedProvince) && (
            <button
              type="button"
              onClick={() => {
                setSelectedRegion(null);
                setSelectedProvince(null);
              }}
              style={{
                padding: '6px 12px',
                borderRadius: '9px',
                border: `1.5px solid ${layerAccent}`,
                background: '#eff6ff',
                color: layerAccent,
                fontSize: '12px',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              <RotateCcw size={13} />
              <span>ดูภาพรวมทั้งประเทศ</span>
            </button>
          )}
          <span
            style={{
              padding: '5px 12px',
              borderRadius: '999px',
              background: '#f1f5f9',
              color: '#334155',
              fontSize: '12px',
              fontWeight: 700
            }}
          >
            ครอบคลุม {spatialMap.coveredProvincesCount} จังหวัด
          </span>
        </div>
      </div>

      {/* Metric Switcher Pills Bar (when >= 2 numeric columns exist — matching MoralCreditRegionalMapCard) */}
      {metricLayers.length > 1 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            flexWrap: 'wrap',
            padding: '10px 12px',
            borderRadius: '12px',
            background: '#f8fafc',
            border: '1px solid #e2e8f0'
          }}
        >
          <span
            style={{
              fontSize: '12px',
              fontWeight: 800,
              color: '#475569',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              marginRight: '4px'
            }}
          >
            <Layers size={14} color={layerAccent} />
            <span>สลับตัวชี้วัดบนแผนที่:</span>
          </span>
          {metricLayers.map((layer) => {
            const isActive = layer.key === activeLayer.key;
            return (
              <button
                key={layer.key}
                type="button"
                onClick={() => setActiveMetricKey(layer.key)}
                style={{
                  padding: '6px 12px',
                  borderRadius: '999px',
                  border: isActive ? `1.5px solid ${layer.accentColor}` : '1px solid #cbd5e1',
                  background: isActive ? layer.accentColor : '#ffffff',
                  color: isActive ? '#ffffff' : '#334155',
                  fontSize: '12px',
                  fontWeight: isActive ? 800 : 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: isActive ? `0 3px 10px ${layer.accentColor}33` : 'none',
                  transition: 'all 0.14s ease'
                }}
              >
                <span
                  style={{
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    background: isActive ? '#ffffff' : layer.accentColor,
                    display: 'inline-block'
                  }}
                />
                <span>{layer.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Main 2-Column Split (Matching MoralCreditRegionalMapCard: Left 912px Big Map | Right Drill-Down + Top 15) */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '20px',
          alignItems: 'stretch'
        }}
      >
        {/* LEFT: BIG 912px Thailand 3D Shaded Map (Exact scale={1.18} matching Moral Credit / Moral Lecturers / Moral Index) */}
        <div
          style={{
            flex: '1.2 1 540px',
            minWidth: '340px',
            position: 'relative',
            borderRadius: '16px',
            background: 'linear-gradient(180deg, #f8fbfe 0%, #eff6ff 100%)',
            border: '1.5px solid #e2e8f0',
            overflow: 'hidden',
            minHeight: '912px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          {/* Floating Top-Right Active Metric Pill */}
          <div
            style={{
              position: 'absolute',
              top: '16px',
              right: '16px',
              zIndex: 10,
              background: 'rgba(255, 255, 255, 0.94)',
              backdropFilter: 'blur(8px)',
              borderRadius: '12px',
              border: `1.5px solid ${layerAccent}44`,
              padding: '9px 14px',
              boxShadow: '0 4px 14px rgba(15, 23, 42, 0.06)',
              textAlign: 'right',
              pointerEvents: 'none'
            }}
          >
            <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b' }}>
              {activeLayer.label} ({activeLayer.aggregation === 'avg' ? 'ค่าเฉลี่ยประเทศ' : 'ยอดรวมทั้งประเทศ'})
            </div>
            <div style={{ fontSize: '18px', fontWeight: 900, color: layerAccent, marginTop: '1px' }}>
              {formatThaiMetricNumber(activeLayer.totalValue, activeLayer.unit)}
              {unitSuffix}
            </div>
          </div>

          {/* Floating Top-Left Dark Hover Province Card (Matching MoralCreditRegionalMapCard) */}
          {hoveredProvinceInfo && (
            <div
              style={{
                position: 'absolute',
                top: '16px',
                left: '16px',
                zIndex: 12,
                background: 'rgba(15, 23, 42, 0.92)',
                backdropFilter: 'blur(8px)',
                color: '#ffffff',
                borderRadius: '12px',
                padding: '10px 14px',
                boxShadow: '0 6px 20px rgba(0,0,0,0.22)',
                fontSize: '12.5px',
                display: 'flex',
                flexDirection: 'column',
                gap: '3px',
                pointerEvents: 'none',
                maxWidth: '280px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontWeight: 800, fontSize: '14px' }}>{hoveredProvinceInfo.province}</span>
                <span style={{ fontSize: '11px', color: '#94a3b8' }}>({hoveredProvinceInfo.regionName})</span>
              </div>
              {hoveredProvinceInfo.hasData ? (
                <>
                  <div style={{ color: '#38bdf8', fontWeight: 800 }}>
                    {activeLayer.label}: {formatThaiMetricNumber(hoveredProvinceInfo.value, activeLayer.unit)}
                    {unitSuffix}
                  </div>
                  {hoveredProvinceInfo.rank && (
                    <div style={{ color: '#a7f3d0', fontSize: '11.5px', fontWeight: 600 }}>
                      อันดับที่ {hoveredProvinceInfo.rank} จาก {spatialMap.coveredProvincesCount} จังหวัด
                    </div>
                  )}
                </>
              ) : (
                <div style={{ color: '#fca5a5', fontSize: '11.5px', fontWeight: 600 }}>
                  ยังไม่มีข้อมูลในชุดข้อมูลนี้
                </div>
              )}
            </div>
          )}

          {/* 3D Map Component Container (Full 912px Height, scale={1.18}) */}
          <div
            style={{
              width: '100%',
              height: '912px',
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <Thailand3dShadedMap
              height="912px"
              scale={1.18}
              translateX="0px"
              translateY="12px"
              getProvinceFill={getProvinceFill}
              isProvinceInSelectedRegion={(id) => Boolean(selectedRegion && getMdcRegionKey(id) === selectedRegion)}
              isProvinceInHoveredRegion={(id) => Boolean(hoveredRegion && getMdcRegionKey(id) === hoveredRegion)}
              hoveredRegionKey={hoveredRegion}
              regionalScoreDialogs={regionalScoreDialogs}
              hoveredProvinceName={hoveredProvince}
              selectedProvinceName={selectedProvince}
              onRegionalDialogClick={(rKey) => {
                setSelectedRegion((prev) => (prev === rKey ? null : rKey));
                setSelectedProvince(null);
              }}
              onRegionalDialogMouseEnter={(rKey) => setHoveredRegion(rKey)}
              onRegionalDialogMouseLeave={() => setHoveredRegion(null)}
              onProvinceMouseEnter={(loc) => {
                const th = THAILAND_PROVINCE_ID_TO_TH[loc.id.toLowerCase()] || loc.name;
                setHoveredProvince(th);
                setHoveredRegion(getMdcRegionKey(loc.id));
              }}
              onProvinceMouseLeave={() => {
                setHoveredProvince(null);
                setHoveredRegion(null);
              }}
              onProvinceClick={(loc) => {
                const th = THAILAND_PROVINCE_ID_TO_TH[loc.id.toLowerCase()] || loc.name;
                if (spatialMap.mode === 'region') {
                  const rKey = getMdcRegionKey(loc.id);
                  setSelectedRegion((prev) => (prev === rKey ? null : rKey));
                } else {
                  setSelectedProvince((prev) => (prev === th ? null : th));
                }
              }}
            />

            {/* Interactive Hint Chip (Bottom-Left) */}
            <div
              style={{
                position: 'absolute',
                bottom: '18px',
                left: '18px',
                zIndex: 9,
                background: 'rgba(255, 255, 255, 0.90)',
                backdropFilter: 'blur(6px)',
                borderRadius: '10px',
                border: '1px solid #e2e8f0',
                padding: '7px 12px',
                fontSize: '11px',
                fontWeight: 600,
                color: '#64748b',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
                pointerEvents: 'none'
              }}
            >
              <span>💡 คลิกจังหวัดหรือป้ายภูมิภาคบนแผนที่เพื่อดูข้อมูลเจาะลึก</span>
            </div>

            {/* Dynamic 5-Level Vertical Legend Dialog (Bottom-Right — Matching MoralCreditRegionalMapCard) */}
            <div
              style={{
                position: 'absolute',
                bottom: '18px',
                right: '18px',
                zIndex: 10,
                background: 'rgba(255, 255, 255, 0.95)',
                backdropFilter: 'blur(8px)',
                borderRadius: '12px',
                border: '1.5px solid #e2e8f0',
                padding: '12px 14px',
                boxShadow: '0 4px 16px rgba(0, 0, 0, 0.08)',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                minWidth: '175px'
              }}
            >
              <div
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  color: '#64748b',
                  borderBottom: '1px solid #f1f5f9',
                  paddingBottom: '5px',
                  marginBottom: '2px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px'
                }}
              >
                <span>เกณฑ์สี & ช่วงค่า</span>
                <span style={{ fontSize: '10px', color: layerAccent, fontWeight: 800 }}>
                  ● {activeLayer.label.length > 14 ? `${activeLayer.label.slice(0, 14)}…` : activeLayer.label}
                </span>
              </div>
              {legendItems.map((item, idx) => (
                <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', color: '#334155', fontWeight: 600 }}>
                  <span
                    style={{
                      width: '13px',
                      height: '13px',
                      borderRadius: '4px',
                      background: item.color,
                      border: '1px solid rgba(15, 23, 42, 0.12)',
                      flexShrink: 0
                    }}
                  />
                  <span>{item.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT: Dynamic Drill-Down Panel + Interactive Top 15 Ranking (Matches 912px Map Height) */}
        <div
          style={{
            flex: '1 1 440px',
            minWidth: '320px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px'
          }}
        >
          {/* Card A: Dynamic Spatial Drill-Down (Specific Province OR Region OR National Snapshot) */}
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              border: selectedProvinceInfo
                ? '2px solid #f59e0b'
                : selectedRegionInfo
                  ? `2px solid ${REGION_COLORS[selectedRegionInfo.regionKey] || layerAccent}`
                  : '1.5px solid #e2e8f0',
              padding: '18px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.03)'
            }}
          >
            {selectedProvinceInfo ? (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <MapPin size={18} color="#f59e0b" />
                    <div>
                      <span style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>
                        จังหวัด{selectedProvinceInfo.province}
                      </span>
                      <span style={{ fontSize: '12px', color: '#64748b', marginLeft: '6px' }}>
                        ({selectedProvinceInfo.regionName})
                      </span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {selectedProvinceInfo.rank && (
                      <span
                        style={{
                          fontSize: '11.5px',
                          fontWeight: 800,
                          color: '#059669',
                          background: '#ecfdf5',
                          padding: '3px 8px',
                          borderRadius: '6px'
                        }}
                      >
                        อันดับที่ {selectedProvinceInfo.rank} ของประเทศ
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setSelectedProvince(null)}
                      style={{
                        background: '#f1f5f9',
                        border: '1px solid #cbd5e1',
                        borderRadius: '6px',
                        padding: '3px 8px',
                        fontSize: '11px',
                        fontWeight: 700,
                        color: '#475569',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '3px'
                      }}
                    >
                      <X size={11} />
                      <span>ปิด</span>
                    </button>
                  </div>
                </div>

                {selectedProvinceInfo.hasData ? (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                      gap: '10px'
                    }}
                  >
                    {selectedProvinceInfo.allMetrics.map((m) => (
                      <div
                        key={m.key}
                        style={{
                          padding: '10px 12px',
                          background: m.key === activeLayer.key ? `${m.color}12` : '#f8fafc',
                          border: m.key === activeLayer.key ? `1px solid ${m.color}55` : '1px solid #e2e8f0',
                          borderRadius: '10px'
                        }}
                      >
                        <div style={{ fontSize: '11.5px', color: '#64748b', fontWeight: 600 }}>{m.label}</div>
                        <div style={{ fontSize: '18px', fontWeight: 900, color: m.color, marginTop: '2px' }}>
                          {m.value !== undefined && m.value !== null
                            ? `${formatThaiMetricNumber(m.value, m.unit)}${m.unit ? ` ${m.unit}` : ''}`
                            : '-'}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ padding: '14px', borderRadius: '10px', background: '#fef2f2', color: '#b91c1c', fontSize: '12.5px', fontWeight: 600 }}>
                    จังหวัด{selectedProvinceInfo.province} ยังไม่มีข้อมูลในชุดข้อมูลนี้
                  </div>
                )}
              </>
            ) : selectedRegionInfo ? (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <MapPin size={18} color={REGION_COLORS[selectedRegionInfo.regionKey] || layerAccent} />
                    <div>
                      <span style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>
                        {selectedRegionInfo.regionName}
                      </span>
                      <span style={{ fontSize: '12px', color: '#64748b', marginLeft: '6px' }}>
                        ({selectedRegionInfo.provinceCount} จังหวัด)
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedRegion(null)}
                    style={{
                      background: '#f1f5f9',
                      border: '1px solid #cbd5e1',
                      borderRadius: '6px',
                      padding: '3px 8px',
                      fontSize: '11px',
                      fontWeight: 700,
                      color: '#475569',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '3px'
                    }}
                  >
                    <X size={11} />
                    <span>ปิด</span>
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' }}>
                  {selectedRegionInfo.allMetrics.map((m) => (
                    <div
                      key={m.key}
                      style={{
                        padding: '10px 12px',
                        background: m.key === activeLayer.key ? `${m.color}12` : '#f8fafc',
                        border: m.key === activeLayer.key ? `1px solid ${m.color}55` : '1px solid #e2e8f0',
                        borderRadius: '10px'
                      }}
                    >
                      <div style={{ fontSize: '11.5px', color: '#64748b', fontWeight: 600 }}>{m.label}</div>
                      <div style={{ fontSize: '18px', fontWeight: 900, color: m.color, marginTop: '2px' }}>
                        {m.value !== undefined && m.value !== null
                          ? `${formatThaiMetricNumber(m.value, m.unit)}${m.unit ? ` ${m.unit}` : ''}`
                          : '-'}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
                    สรุปภาพรวมรายพื้นที่ ({activeLayer.label})
                  </div>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b' }}>
                    {spatialMap.coveredProvincesCount} จังหวัด
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '10px' }}>
                  <div style={{ padding: '11px 12px', borderRadius: '11px', background: '#eff6ff', border: '1px solid #bfdbfe' }}>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: '#1d4ed8' }}>สูงสุด (Max)</div>
                    <div style={{ fontSize: '18px', fontWeight: 900, color: '#1e3a8a', marginTop: '2px' }}>
                      {formatThaiMetricNumber(activeLayer.maxValue, activeLayer.unit)}
                      {unitSuffix && <span style={{ fontSize: '11px', fontWeight: 700 }}>{unitSuffix}</span>}
                    </div>
                    {topProvinceEntry && (
                      <div style={{ fontSize: '10.5px', color: '#2563eb', fontWeight: 600, marginTop: '2px' }}>
                        {topProvinceEntry[0]}
                      </div>
                    )}
                  </div>
                  <div style={{ padding: '11px 12px', borderRadius: '11px', background: '#ecfdf5', border: '1px solid #a7f3d0' }}>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: '#047857' }}>ค่าเฉลี่ย (Avg)</div>
                    <div style={{ fontSize: '18px', fontWeight: 900, color: '#065f46', marginTop: '2px' }}>
                      {formatThaiMetricNumber(activeLayer.avgValue, activeLayer.unit)}
                      {unitSuffix && <span style={{ fontSize: '11px', fontWeight: 700 }}>{unitSuffix}</span>}
                    </div>
                    <div style={{ fontSize: '10.5px', color: '#059669', fontWeight: 600, marginTop: '2px' }}>
                      เฉลี่ยทั่วประเทศ
                    </div>
                  </div>
                  <div style={{ padding: '11px 12px', borderRadius: '11px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b' }}>ต่ำสุด (Min)</div>
                    <div style={{ fontSize: '18px', fontWeight: 900, color: '#334155', marginTop: '2px' }}>
                      {formatThaiMetricNumber(activeLayer.minValue, activeLayer.unit)}
                      {unitSuffix && <span style={{ fontSize: '11px', fontWeight: 700 }}>{unitSuffix}</span>}
                    </div>
                    {lowestProvinceEntry && (
                      <div style={{ fontSize: '10.5px', color: '#64748b', fontWeight: 600, marginTop: '2px' }}>
                        {lowestProvinceEntry[0]}
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}

            {/* Region Filter Pills */}
            {Object.keys(activeLayer.regionValues || {}).length > 1 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', paddingTop: '4px', borderTop: '1px solid #f1f5f9' }}>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRegion(null);
                    setSelectedProvince(null);
                  }}
                  style={{
                    padding: '4px 10px',
                    borderRadius: '999px',
                    border: !selectedRegion ? `1.5px solid ${layerAccent}` : '1px solid #cbd5e1',
                    background: !selectedRegion ? `${layerAccent}15` : '#ffffff',
                    color: !selectedRegion ? layerAccent : '#475569',
                    fontSize: '11.5px',
                    fontWeight: !selectedRegion ? 800 : 600,
                    cursor: 'pointer'
                  }}
                >
                  ทุกภูมิภาค
                </button>
                {Object.values(activeLayer.regionValues).map((reg) => {
                  const active = selectedRegion === reg.regionKey;
                  const rColor = REGION_COLORS[reg.regionKey] || layerAccent;
                  return (
                    <button
                      key={reg.regionKey}
                      type="button"
                      onClick={() => {
                        setSelectedRegion(active ? null : reg.regionKey);
                        setSelectedProvince(null);
                      }}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '999px',
                        border: active ? `1.5px solid ${rColor}` : '1px solid #cbd5e1',
                        background: active ? `${rColor}15` : '#ffffff',
                        color: active ? rColor : '#475569',
                        fontSize: '11.5px',
                        fontWeight: active ? 800 : 600,
                        cursor: 'pointer'
                      }}
                    >
                      {reg.regionName} ({reg.provinceCount})
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Card B: Interactive Top 15 Ranked Provinces / Regions */}
          <div
            style={{
              flex: 1,
              borderRadius: '16px',
              border: '1.5px solid #e2e8f0',
              background: '#ffffff',
              padding: '16px 18px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.03)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Award size={16} color={layerAccent} />
                <span>
                  จัดอันดับสูงสุด ({spatialMap.mode === 'region' ? 'รายภูมิภาค' : selectedRegion ? REGION_THAI_NAMES[selectedRegion] : 'Top 15 จังหวัด'})
                </span>
              </span>
              <span style={{ fontSize: '11.5px', color: '#64748b', display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}>
                <TrendingUp size={13} />
                <span>{activeLayer.label}</span>
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {rankedItems.map((item, idx) => {
                const pct = maxRankedVal > 0 ? Math.max(4, Math.min(100, (item.value / maxRankedVal) * 100)) : 0;
                const tier = getTierForValue(item.value, activeLayer.minValue, activeLayer.maxValue);
                const isSelectedRow = spatialMap.mode === 'province' && selectedProvince === item.label;
                return (
                  <div
                    key={item.key}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      if (spatialMap.mode === 'region') {
                        setSelectedRegion((prev) => (prev === item.key ? null : item.key));
                      } else {
                        setSelectedProvince((prev) => (prev === item.label ? null : item.label));
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (spatialMap.mode === 'region') {
                          setSelectedRegion((prev) => (prev === item.key ? null : item.key));
                        } else {
                          setSelectedProvince((prev) => (prev === item.label ? null : item.label));
                        }
                      }
                    }}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                      padding: '5px 8px',
                      borderRadius: '9px',
                      background: isSelectedRow ? '#fffbeb' : 'transparent',
                      border: isSelectedRow ? '1px solid #fcd34d' : '1px solid transparent',
                      cursor: 'pointer',
                      transition: 'background 0.14s ease'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12.5px' }}>
                      <span style={{ fontWeight: 700, color: '#1e293b' }}>
                        <span style={{ color: '#94a3b8', marginRight: '6px', fontWeight: 800 }}>#{idx + 1}</span>
                        {item.label}
                        {item.sublabel && spatialMap.mode === 'province' && (
                          <span style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 500, marginLeft: '6px' }}>
                            ({item.sublabel})
                          </span>
                        )}
                      </span>
                      <span style={{ fontWeight: 800, color: '#0f172a' }}>
                        {formatThaiMetricNumber(item.value, activeLayer.unit)}
                        {unitSuffix}
                      </span>
                    </div>
                    <div style={{ width: '100%', height: '8px', borderRadius: '999px', background: '#f1f5f9', overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${pct}%`,
                          height: '100%',
                          borderRadius: '999px',
                          background: tier.color,
                          transition: 'width 0.3s ease'
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
