import React, { useState, useMemo } from 'react';
import { MapPin, RotateCcw, TrendingUp, Award } from 'lucide-react';
import {
  Thailand3dShadedMap,
  THAILAND_PROVINCE_ID_TO_TH,
  type RegionalScoreDialogItem
} from './Thailand3dShadedMap';
import { getMdcRegionKey, PROVINCE_TO_MDC_REGION } from '../data/moralMdcSurveyData';
import {
  formatThaiMetricNumber,
  type ComputedSpatialMapData
} from '../data/aiDashboardGeneratorService';

export interface GeneratedSpatialMapCardProps {
  spatialMap: ComputedSpatialMapData;
  accentColor?: string;
}

const FIVE_TIER_COLORS = [
  { color: '#1e3a8a', label: 'ระดับสูงมาก (Top 20%)', bg: '#eff6ff', text: '#1e3a8a', border: '#93c5fd', emotion: 'very-happy' as const },
  { color: '#2563eb', label: 'ระดับสูง (60–80%)', bg: '#eff6ff', text: '#1d4ed8', border: '#bfdbfe', emotion: 'happy' as const },
  { color: '#38bdf8', label: 'ระดับปานกลาง (40–60%)', bg: '#f0f9ff', text: '#0369a1', border: '#bae6fd', emotion: 'neutral' as const },
  { color: '#93c5fd', label: 'ระดับเริ่มต้น (20–40%)', bg: '#f8fafc', text: '#475569', border: '#cbd5e1', emotion: 'sad' as const },
  { color: '#dbeafe', label: 'ระดับต่ำ (<20%)', bg: '#f8fafc', text: '#64748b', border: '#e2e8f0', emotion: 'very-sad' as const }
];

function getTierForValue(val: number, min: number, max: number) {
  if (!Number.isFinite(val)) return FIVE_TIER_COLORS[4];
  const span = max - min;
  if (span <= 0) return FIVE_TIER_COLORS[1];
  const ratio = (val - min) / span;
  if (ratio >= 0.8) return FIVE_TIER_COLORS[0];
  if (ratio >= 0.6) return FIVE_TIER_COLORS[1];
  if (ratio >= 0.4) return FIVE_TIER_COLORS[2];
  if (ratio >= 0.2) return FIVE_TIER_COLORS[3];
  return FIVE_TIER_COLORS[4];
}

export const GeneratedSpatialMapCard: React.FC<GeneratedSpatialMapCardProps> = ({
  spatialMap,
  accentColor = '#2563eb'
}) => {
  const [selectedRegion, setSelectedRegion] = useState<string | null>(null);
  const [hoveredRegion, setHoveredRegion] = useState<string | null>(null);
  const [hoveredProvince, setHoveredProvince] = useState<string | null>(null);

  const unitSuffix = spatialMap.unit ? ` ${spatialMap.unit}` : '';

  const getProvinceFill = (id: string, _name: string): string => {
    const thName = THAILAND_PROVINCE_ID_TO_TH[id.toLowerCase()];
    if (!thName) return '#f1f5f9';
    const val = spatialMap.provinceValues[thName];
    if (val === undefined || val === null) return '#f1f5f9';
    return getTierForValue(val, spatialMap.minValue, spatialMap.maxValue).color;
  };

  const regionalScoreDialogs: RegionalScoreDialogItem[] = useMemo(() => {
    const entries = Object.values(spatialMap.regionValues || {});
    if (entries.length === 0) return [];
    const rVals = entries.map((e) => e.value);
    const rMin = Math.min(...rVals);
    const rMax = Math.max(...rVals);
    return entries.map((reg) => {
      const t = getTierForValue(reg.value, rMin, rMax);
      return {
        regionKey: reg.regionKey,
        name: reg.regionName,
        score: `${formatThaiMetricNumber(reg.value, spatialMap.unit)}${unitSuffix}`,
        tier: `${reg.provinceCount} จว.`,
        color: t.color,
        badgeBg: t.bg,
        badgeText: t.text,
        badgeBorder: t.border,
        isSelected: selectedRegion === reg.regionKey,
        emotion: t.emotion
      };
    });
  }, [spatialMap, selectedRegion, unitSuffix]);

  const rankedItems = useMemo(() => {
    if (spatialMap.mode === 'region') {
      return Object.values(spatialMap.regionValues)
        .map((r) => ({
          key: r.regionKey,
          label: r.regionName,
          regionKey: r.regionKey,
          value: r.value,
          sublabel: `${r.provinceCount} จังหวัด`
        }))
        .sort((a, b) => b.value - a.value);
    }

    const thToRegion = new Map<string, string>();
    for (const [pId, rKey] of Object.entries(PROVINCE_TO_MDC_REGION)) {
      const th = THAILAND_PROVINCE_ID_TO_TH[pId];
      if (th) thToRegion.set(th, rKey);
    }

    return Object.entries(spatialMap.provinceValues)
      .map(([prov, val]) => ({
        key: prov,
        label: prov,
        regionKey: thToRegion.get(prov) || 'Central',
        value: val,
        sublabel: spatialMap.regionValues[thToRegion.get(prov) || 'Central']?.regionName || ''
      }))
      .filter((item) => (!selectedRegion ? true : item.regionKey === selectedRegion))
      .sort((a, b) => b.value - a.value)
      .slice(0, 12);
  }, [spatialMap, selectedRegion]);

  const maxRankedVal = rankedItems[0]?.value || spatialMap.maxValue || 1;
  const hoveredProvValue = hoveredProvince ? spatialMap.provinceValues[hoveredProvince] : undefined;

  return (
    <div
      style={{
        background: '#ffffff',
        borderRadius: '18px',
        border: '1.5px solid #e2e8f0',
        padding: '20px 22px',
        boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        fontFamily: "'Kanit', sans-serif"
      }}
    >
      {/* Header */}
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
          <div style={{ fontSize: '12px', fontWeight: 800, color: accentColor, letterSpacing: '0.3px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <MapPin size={14} />
            <span>SPATIAL OVERVIEW • แผนที่วิเคราะห์เชิงพื้นที่ประเทศไทย</span>
          </div>
          <h3 style={{ margin: '3px 0 4px 0', fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>
            {spatialMap.title}
          </h3>
          <p style={{ margin: 0, fontSize: '12.5px', color: '#64748b' }}>
            {spatialMap.description}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {selectedRegion && (
            <button
              type="button"
              onClick={() => setSelectedRegion(null)}
              style={{
                padding: '6px 12px',
                borderRadius: '9px',
                border: `1.5px solid ${accentColor}`,
                background: '#eff6ff',
                color: accentColor,
                fontSize: '12px',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              <RotateCcw size={13} />
              <span>ดูทั้งหมดทุกภูมิภาค</span>
            </button>
          )}
          <span
            style={{
              padding: '5px 11px',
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

      {/* Main Split: Left 3D Map | Right Regional/Provincial Ranking */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
          gap: '20px',
          alignItems: 'stretch'
        }}
      >
        {/* Left: Thailand 3D Shaded Map */}
        <div
          style={{
            position: 'relative',
            borderRadius: '14px',
            background: 'linear-gradient(180deg, #f8fafc 0%, #eff6ff 100%)',
            border: '1px solid #e2e8f0',
            padding: '12px',
            minHeight: '520px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between'
          }}
        >
          {/* Floating Hover Indicator */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              flexWrap: 'wrap',
              marginBottom: '4px'
            }}
          >
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>
              {hoveredProvince ? (
                <span>
                  📍 <strong style={{ color: '#1e3a8a' }}>{hoveredProvince}</strong>:{' '}
                  {hoveredProvValue !== undefined
                    ? `${formatThaiMetricNumber(hoveredProvValue, spatialMap.unit)}${unitSuffix}`
                    : 'ไม่มีข้อมูล'}
                </span>
              ) : (
                <span>คลิกภูมิภาคหรือวางเมาส์บนจังหวัดเพื่อดูรายละเอียด</span>
              )}
            </div>
            <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b' }}>
              ค่าเฉลี่ยรวม: <strong style={{ color: '#0f172a' }}>{formatThaiMetricNumber(spatialMap.avgValue, spatialMap.unit)}{unitSuffix}</strong>
            </div>
          </div>

          <Thailand3dShadedMap
            height="460px"
            scale={1.06}
            translateX="0px"
            translateY="0px"
            getProvinceFill={getProvinceFill}
            isProvinceInSelectedRegion={(id) => Boolean(selectedRegion && getMdcRegionKey(id) === selectedRegion)}
            isProvinceInHoveredRegion={(id) => Boolean(hoveredRegion && getMdcRegionKey(id) === hoveredRegion)}
            hoveredRegionKey={hoveredRegion}
            regionalScoreDialogs={regionalScoreDialogs}
            hoveredProvinceName={hoveredProvince}
            onRegionalDialogClick={(rKey) => setSelectedRegion((prev) => (prev === rKey ? null : rKey))}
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
              const rKey = getMdcRegionKey(loc.id);
              setSelectedRegion((prev) => (prev === rKey ? null : rKey));
            }}
          />

          {/* Compact 5-Tier Legend */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              flexWrap: 'wrap',
              padding: '8px 10px',
              borderRadius: '10px',
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              fontSize: '11px',
              color: '#475569'
            }}
          >
            <span style={{ fontWeight: 800, color: '#1e293b' }}>ระดับค่า ({spatialMap.metricLabel}):</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {FIVE_TIER_COLORS.map((t, idx) => (
                <span key={idx} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}>
                  <span style={{ width: '10px', height: '10px', borderRadius: '3px', background: t.color, display: 'inline-block' }} />
                  <span>{idx === 0 ? 'สูงมาก' : idx === 1 ? 'สูง' : idx === 2 ? 'กลาง' : idx === 3 ? 'เริ่มต้น' : 'ต่ำ'}</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Stats Summary + Interactive Region Chips + Top Ranked Bars */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', justifyContent: 'space-between' }}>
          {/* Min / Avg / Max Strip */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
            <div style={{ padding: '12px', borderRadius: '12px', background: '#eff6ff', border: '1px solid #bfdbfe' }}>
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#1d4ed8' }}>สูงสุด (Max)</div>
              <div style={{ fontSize: '20px', fontWeight: 900, color: '#1e3a8a', marginTop: '2px' }}>
                {formatThaiMetricNumber(spatialMap.maxValue, spatialMap.unit)}
                {unitSuffix && <span style={{ fontSize: '11px', fontWeight: 700 }}>{unitSuffix}</span>}
              </div>
            </div>
            <div style={{ padding: '12px', borderRadius: '12px', background: '#ecfdf5', border: '1px solid #a7f3d0' }}>
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#047857' }}>ค่าเฉลี่ย (Avg)</div>
              <div style={{ fontSize: '20px', fontWeight: 900, color: '#065f46', marginTop: '2px' }}>
                {formatThaiMetricNumber(spatialMap.avgValue, spatialMap.unit)}
                {unitSuffix && <span style={{ fontSize: '11px', fontWeight: 700 }}>{unitSuffix}</span>}
              </div>
            </div>
            <div style={{ padding: '12px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b' }}>ต่ำสุด (Min)</div>
              <div style={{ fontSize: '20px', fontWeight: 900, color: '#334155', marginTop: '2px' }}>
                {formatThaiMetricNumber(spatialMap.minValue, spatialMap.unit)}
                {unitSuffix && <span style={{ fontSize: '11px', fontWeight: 700 }}>{unitSuffix}</span>}
              </div>
            </div>
          </div>

          {/* Region Filter Pills */}
          {Object.keys(spatialMap.regionValues).length > 1 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              <button
                type="button"
                onClick={() => setSelectedRegion(null)}
                style={{
                  padding: '4px 10px',
                  borderRadius: '999px',
                  border: !selectedRegion ? `1.5px solid ${accentColor}` : '1px solid #cbd5e1',
                  background: !selectedRegion ? `${accentColor}15` : '#ffffff',
                  color: !selectedRegion ? accentColor : '#475569',
                  fontSize: '11.5px',
                  fontWeight: !selectedRegion ? 800 : 600,
                  cursor: 'pointer'
                }}
              >
                ทุกภูมิภาค
              </button>
              {Object.values(spatialMap.regionValues).map((reg) => {
                const active = selectedRegion === reg.regionKey;
                return (
                  <button
                    key={reg.regionKey}
                    type="button"
                    onClick={() => setSelectedRegion(active ? null : reg.regionKey)}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '999px',
                      border: active ? `1.5px solid ${accentColor}` : '1px solid #cbd5e1',
                      background: active ? `${accentColor}15` : '#ffffff',
                      color: active ? accentColor : '#475569',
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

          {/* Ranked Bars List */}
          <div
            style={{
              flex: 1,
              borderRadius: '14px',
              border: '1px solid #e2e8f0',
              background: '#ffffff',
              padding: '14px 16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '9px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <span style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Award size={15} color={accentColor} />
                <span>
                  อันดับสูงสุด ({spatialMap.mode === 'region' ? 'รายภูมิภาค' : selectedRegion ? spatialMap.regionValues[selectedRegion]?.regionName : 'Top 12 จังหวัด'})
                </span>
              </span>
              <span style={{ fontSize: '11px', color: '#64748b', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <TrendingUp size={12} />
                <span>{spatialMap.metricLabel}</span>
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
              {rankedItems.map((item, idx) => {
                const pct = maxRankedVal > 0 ? Math.max(4, Math.min(100, (item.value / maxRankedVal) * 100)) : 0;
                const tier = getTierForValue(item.value, spatialMap.minValue, spatialMap.maxValue);
                return (
                  <div key={item.key} style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px' }}>
                      <span style={{ fontWeight: 700, color: '#1e293b' }}>
                        <span style={{ color: '#94a3b8', marginRight: '6px' }}>#{idx + 1}</span>
                        {item.label}
                        {item.sublabel && spatialMap.mode === 'province' && (
                          <span style={{ fontSize: '10.5px', color: '#94a3b8', fontWeight: 500, marginLeft: '6px' }}>
                            ({item.sublabel})
                          </span>
                        )}
                      </span>
                      <span style={{ fontWeight: 800, color: '#0f172a' }}>
                        {formatThaiMetricNumber(item.value, spatialMap.unit)}{unitSuffix}
                      </span>
                    </div>
                    <div style={{ width: '100%', height: '7px', borderRadius: '999px', background: '#f1f5f9', overflow: 'hidden' }}>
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
