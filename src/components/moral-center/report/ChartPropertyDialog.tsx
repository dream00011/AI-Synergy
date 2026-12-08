import React, { useState } from 'react';
import {
  X,
  BarChart3,
  Palette,
  Play,
  Sparkles,
  RefreshCw,
  Sliders,
  Check
} from 'lucide-react';
import {
  REPORT_COLOR_PALETTES,
  type ReportAnimationPreset,
  type ReportBlock,
  type ReportChartConfig,
  type ReportChartType
} from './reportTypes';
import { CHART_ANIMATION_PRESETS } from './reportTemplates';
import { applyAiPromptToChart } from './reportAiCopilotService';

export interface ChartPropertyDialogProps {
  block: ReportBlock | null;
  onUpdateBlock: (updated: ReportBlock, changeLabel?: string) => void;
  onClose: () => void;
}

const CHART_TYPE_CHOICES: Array<{ id: ReportChartType; label: string; desc: string }> = [
  { id: 'dual-axis', label: 'กราฟผสม 2 แกน (Dual-Axis)', desc: 'แท่ง + เส้น เทียบ 2 ตัวชี้วัด' },
  { id: 'bar', label: 'กราฟแท่งเปรียบเทียบ (Bar)', desc: 'เปรียบเทียบค่าแต่ละพื้นที่ชัดเจน' },
  { id: 'stacked-bar', label: 'กราฟแท่งซ้อน (Stacked)', desc: 'แสดงสัดส่วนรวมหลายชุดข้อมูล' },
  { id: 'horizontal-bar', label: 'กราฟแท่งแนวนอน (Ranking)', desc: 'เหมาะสำหรับจัดอันดับจังหวัด' },
  { id: 'line', label: 'กราฟเส้น (Line)', desc: 'เน้นแนวโน้มและความต่อเนื่อง' },
  { id: 'area', label: 'กราฟพื้นที่ (Area)', desc: 'เน้นขนาดปริมาณสะสมตามแนวโน้ม' },
  { id: 'pie', label: 'กราฟวงกลม (Pie)', desc: 'แสดงสัดส่วนร้อยละของกลุ่มหลัก' },
  { id: 'donut', label: 'กราฟโดนัท (Donut)', desc: 'วงกลมโปร่งตรงกลางสไตล์ผู้บริหาร' },
  { id: 'radar', label: 'กราฟพลัง / ใยแมงมุม (Radar)', desc: 'เปรียบเทียบสมดุลหลายมิติพร้อมกัน' },
  { id: 'scatter', label: 'กราฟกระจาย 4 จตุภาค (Scatter)', desc: 'วิเคราะห์ความสัมพันธ์ X × Y' }
];

const QUICK_CHART_PROMPTS = [
  'เปลี่ยนเป็นกราฟแท่งแนวนอน เรียงจากมากไปน้อย เปิดแสดงตัวเลข และใช้แอนิเมชันแบบไล่จังหวะ',
  'เปลี่ยนเป็นกราฟพลัง (Radar) โทนสีกรมท่า-ทอง และขยายใหญ่เต็มหน้า',
  'เปลี่ยนเป็นกราฟวงกลม โทนสีมรกต-ฟ้า และใช้แอนิเมชันแบบเด้งขยาย',
  'เปลี่ยนเป็นกราฟเส้น เปิดเส้นแนวโน้ม เส้นค่าเฉลี่ย และเปิดตารางข้อมูลประกอบด้านล่าง'
];

export const ChartPropertyDialog: React.FC<ChartPropertyDialogProps> = ({
  block,
  onUpdateBlock,
  onClose
}) => {
  const [activeTab, setActiveTab] = useState<'type' | 'style' | 'animation' | 'ai'>('type');
  const [aiPrompt, setAiPrompt] = useState<string>('');
  const [isApplyingAi, setIsApplyingAi] = useState<boolean>(false);
  const [aiFeedback, setAiFeedback] = useState<string>('');

  if (!block || !block.chartConfig) return null;
  const cfg = block.chartConfig;

  const updateChart = (patch: Partial<ReportChartConfig>, triggerReplay = false) => {
    const nextCfg: ReportChartConfig = {
      ...cfg,
      ...patch,
      animation: {
        ...(patch.animation || cfg.animation),
        replayNonce: triggerReplay
          ? ((patch.animation?.replayNonce ?? cfg.animation.replayNonce ?? 0) + 1)
          : (patch.animation?.replayNonce ?? cfg.animation.replayNonce ?? 1)
      }
    };
    onUpdateBlock({ ...block, title: nextCfg.title, chartConfig: nextCfg });
  };

  const handleRunChartAi = async () => {
    if (!aiPrompt.trim()) return;
    setIsApplyingAi(true);
    setAiFeedback('');
    try {
      const res = await applyAiPromptToChart(aiPrompt.trim(), block);
      onUpdateBlock(res.block, res.summary);
      setAiFeedback(`✓ ${res.summary}`);
    } catch (err: any) {
      setAiFeedback(`⚠️ ${String(err?.message || err)}`);
    } finally {
      setIsApplyingAi(false);
    }
  };

  return (
    <div
      data-report-ui-chrome="true"
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      style={{
        position: 'fixed',
        top: '76px',
        right: '20px',
        bottom: '20px',
        width: '430px',
        maxWidth: 'calc(100vw - 32px)',
        background: '#ffffff',
        borderRadius: '18px',
        border: '1.5px solid #cbd5e1',
        boxShadow: '0 22px 60px rgba(15, 23, 42, 0.28)',
        zIndex: 120,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        fontFamily: "'Kanit', sans-serif"
      }}
    >
      {/* Dialog Header */}
      <div
        style={{
          padding: '15px 18px',
          background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)',
          color: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0 }}>
          <Sliders size={18} color="#38bdf8" />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '15.5px', fontWeight: 800 }}>คุณสมบัติและการปรับแต่งกราฟ</div>
            <div style={{ fontSize: '12px', color: '#cbd5e1', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {cfg.title}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          style={{
            width: '32px',
            height: '32px',
            borderRadius: '9px',
            border: '1px solid rgba(255,255,255,0.2)',
            background: 'rgba(255,255,255,0.1)',
            color: '#ffffff',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <X size={16} />
        </button>
      </div>

      {/* 4 Property Tabs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px', padding: '8px', background: '#f1f5f9', borderBottom: '1px solid #e2e8f0' }}>
        {[
          { id: 'type' as const, label: 'ชนิดกราฟ', icon: BarChart3 },
          { id: 'style' as const, label: 'สี/Legend', icon: Palette },
          { id: 'animation' as const, label: 'แอนิเมชัน', icon: Play },
          { id: 'ai' as const, label: 'AI Prompt', icon: Sparkles }
        ].map((t) => {
          const Icon = t.icon;
          const act = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              style={{
                padding: '8px 6px',
                borderRadius: '9px',
                border: 'none',
                background: act ? '#ffffff' : 'transparent',
                color: act ? '#1d4ed8' : '#475569',
                fontSize: '12.5px',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '4px',
                boxShadow: act ? '0 2px 6px rgba(15,23,42,0.08)' : 'none',
                fontFamily: 'inherit'
              }}
            >
              <Icon size={15} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {activeTab === 'type' && (
          <>
            <div>
              <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', marginBottom: '8px' }}>
                เปลี่ยนชนิดของกราฟ (ใช้ข้อมูลชุดเดิมทันที)
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                {CHART_TYPE_CHOICES.map((ch) => {
                  const selected = cfg.chartType === ch.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => updateChart({ chartType: ch.id }, true)}
                      style={{
                        padding: '10px',
                        borderRadius: '11px',
                        border: selected ? '2px solid #2563eb' : '1px solid #cbd5e1',
                        background: selected ? '#eff6ff' : '#ffffff',
                        textAlign: 'left',
                        cursor: 'pointer',
                        fontFamily: 'inherit'
                      }}
                    >
                      <div style={{ fontSize: '13px', fontWeight: 800, color: selected ? '#1d4ed8' : '#0f172a' }}>
                        {ch.label}
                      </div>
                      <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>{ch.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Manual Size Controls */}
            <div style={{ padding: '12px 14px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a' }}>ปรับขนาด Zone ของกราฟ (Manual)</div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', color: '#334155', fontWeight: 700 }}>
                  <span>ความกว้างในหน้า (คอลัมน์ 4–12)</span>
                  <span>{block.colSpan} / 12</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={12}
                  step={1}
                  value={block.colSpan}
                  onChange={(e) => onUpdateBlock({ ...block, colSpan: Number(e.target.value) })}
                  style={{ width: '100%' }}
                />
              </div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', color: '#334155', fontWeight: 700 }}>
                  <span>ความสูงกราฟ (px)</span>
                  <span>{block.heightPx || 360} px</span>
                </div>
                <input
                  type="range"
                  min={260}
                  max={620}
                  step={10}
                  value={block.heightPx || 360}
                  onChange={(e) => onUpdateBlock({ ...block, heightPx: Number(e.target.value) })}
                  style={{ width: '100%' }}
                />
              </div>
            </div>

            {/* Popular Auto Chart Enhancements */}
            <div style={{ padding: '12px 14px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a' }}>ฟีเจอร์ช่วยวิเคราะห์กราฟอัตโนมัติ (Auto Enhancements)</div>

              {[
                { key: 'showDataLabels' as const, label: 'แสดงตัวเลขกำกับบนกราฟ (Data Labels)' },
                { key: 'showGrid' as const, label: 'แสดงเส้นตารางอ้างอิง (Gridlines)' },
                { key: 'showReferenceLine' as const, label: 'แสดงเส้นค่าเฉลี่ยอ้างอิง (Reference Line)' },
                { key: 'showTrendline' as const, label: 'แสดงเส้นแนวโน้มเชิงสถิติ (Trendline)' },
                { key: 'showDataTable' as const, label: 'แสดงตารางตัวเลขประกอบใต้กราฟ' }
              ].map((item) => (
                <label key={item.key} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px', color: '#1e293b', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(cfg.enhancements[item.key])}
                    onChange={(e) =>
                      updateChart({
                        enhancements: { ...cfg.enhancements, [item.key]: e.target.checked }
                      })
                    }
                  />
                  <span>{item.label}</span>
                </label>
              ))}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '4px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#475569' }}>การเรียงลำดับข้อมูล</label>
                  <select
                    value={cfg.enhancements.sortOrder}
                    onChange={(e) =>
                      updateChart({
                        enhancements: { ...cfg.enhancements, sortOrder: e.target.value as any }
                      }, true)
                    }
                    style={{ width: '100%', padding: '7px 8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', marginTop: '3px' }}
                  >
                    <option value="default">ตามลำดับต้นฉบับ</option>
                    <option value="desc">เรียงจากมาก → น้อย</option>
                    <option value="asc">เรียงจากน้อย → มาก</option>
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#475569' }}>หน่วยตัวเลข (Unit)</label>
                  <input
                    type="text"
                    value={cfg.enhancements.unit}
                    placeholder="เช่น %, คะแนน, ราย"
                    onChange={(e) =>
                      updateChart({
                        enhancements: { ...cfg.enhancements, unit: e.target.value }
                      })
                    }
                    style={{ width: '100%', padding: '7px 8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', marginTop: '3px', boxSizing: 'border-box' }}
                  />
                </div>
              </div>
            </div>
          </>
        )}

        {activeTab === 'style' && (
          <>
            {/* Text Labels Inside Chart */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>ข้อความภายในกราฟ</div>
              <div>
                <label style={{ fontSize: '12.5px', fontWeight: 700, color: '#475569' }}>ชื่อกราฟ</label>
                <input
                  type="text"
                  value={cfg.title}
                  onChange={(e) => updateChart({ title: e.target.value })}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '13.5px', marginTop: '3px', boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ fontSize: '12.5px', fontWeight: 700, color: '#475569' }}>คำอธิบายย่อย</label>
                <input
                  type="text"
                  value={cfg.subtitle}
                  onChange={(e) => updateChart({ subtitle: e.target.value })}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '13.5px', marginTop: '3px', boxSizing: 'border-box' }}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#475569' }}>ชื่อแกน X</label>
                  <input
                    type="text"
                    value={cfg.xAxisLabel}
                    onChange={(e) => updateChart({ xAxisLabel: e.target.value })}
                    style={{ width: '100%', padding: '7px 9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', marginTop: '3px', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#475569' }}>ชื่อแกน Y</label>
                  <input
                    type="text"
                    value={cfg.yAxisLabel}
                    onChange={(e) => updateChart({ yAxisLabel: e.target.value })}
                    style={{ width: '100%', padding: '7px 9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', marginTop: '3px', boxSizing: 'border-box' }}
                  />
                </div>
              </div>
            </div>

            {/* Color Palettes */}
            <div>
              <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', marginBottom: '8px' }}>ชุดสีสำเร็จรูป (Color Palettes)</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {REPORT_COLOR_PALETTES.map((pal) => (
                  <button
                    key={pal.id}
                    type="button"
                    onClick={() =>
                      updateChart({
                        series: cfg.series.map((s, idx) => ({
                          ...s,
                          color: pal.colors[idx % pal.colors.length]
                        }))
                      })
                    }
                    style={{
                      padding: '8px 10px',
                      borderRadius: '10px',
                      border: '1px solid #cbd5e1',
                      background: '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                      fontFamily: 'inherit'
                    }}
                  >
                    <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#1e293b' }}>{pal.name}</span>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      {pal.colors.slice(0, 5).map((c) => (
                        <span key={c} style={{ width: '16px', height: '16px', borderRadius: '4px', background: c }} />
                      ))}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Legend Block Editor (ปรับสี ชื่อ และคำอธิบายว่าสีอะไรหมายถึงอะไร) */}
            <div style={{ padding: '12px 14px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>กล่องคำอธิบายสี (Legend Block)</span>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12.5px', fontWeight: 700 }}>
                  <input
                    type="checkbox"
                    checked={cfg.legend.show}
                    onChange={(e) => updateChart({ legend: { ...cfg.legend, show: e.target.checked } })}
                  />
                  <span>แสดง Legend</span>
                </label>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#475569' }}>หัวข้อ Legend</label>
                  <input
                    type="text"
                    value={cfg.legend.title}
                    onChange={(e) => updateChart({ legend: { ...cfg.legend, title: e.target.value } })}
                    style={{ width: '100%', padding: '6px 8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px', marginTop: '3px', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#475569' }}>ตำแหน่งวาง</label>
                  <select
                    value={cfg.legend.position}
                    onChange={(e) => updateChart({ legend: { ...cfg.legend, position: e.target.value as any } })}
                    style={{ width: '100%', padding: '6px 8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px', marginTop: '3px' }}
                  >
                    <option value="bottom">ด้านล่างกราฟ</option>
                    <option value="top">ด้านบนกราฟ</option>
                    <option value="right">ด้านขวากราฟ</option>
                    <option value="left">ด้านซ้ายกราฟ</option>
                  </select>
                </div>
              </div>

              {cfg.series.map((s, idx) => (
                <div key={s.key} style={{ padding: '10px', borderRadius: '10px', background: '#ffffff', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input
                      type="color"
                      value={s.color}
                      onChange={(e) => {
                        const nextSeries = cfg.series.map((item, i) => (i === idx ? { ...item, color: e.target.value } : item));
                        updateChart({ series: nextSeries });
                      }}
                      style={{ width: '32px', height: '30px', border: 'none', background: 'transparent', cursor: 'pointer', padding: 0 }}
                    />
                    <input
                      type="text"
                      value={s.label}
                      onChange={(e) => {
                        const nextSeries = cfg.series.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item));
                        updateChart({ series: nextSeries });
                      }}
                      placeholder="ชื่อชุดข้อมูล"
                      style={{ flex: 1, padding: '6px 8px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '13px', fontWeight: 700 }}
                    />
                  </div>
                  <input
                    type="text"
                    value={s.description}
                    onChange={(e) => {
                      const nextSeries = cfg.series.map((item, i) => (i === idx ? { ...item, description: e.target.value } : item));
                      updateChart({ series: nextSeries });
                    }}
                    placeholder="คำอธิบายว่าสีนี้หมายถึงอะไร..."
                    style={{ width: '100%', padding: '6px 8px', borderRadius: '7px', border: '1px solid #e2e8f0', fontSize: '12.5px', boxSizing: 'border-box' }}
                  />
                </div>
              ))}
            </div>
          </>
        )}

        {activeTab === 'animation' && (
          <>
            <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>
              เลือก Template แอนิเมชันเคลื่อนไหวของกราฟ (ไล่จังหวะไม่พร้อมกัน)
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {CHART_ANIMATION_PRESETS.map((preset) => {
                const selected = cfg.animation.preset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      updateChart(
                        {
                          animation: {
                            preset: preset.id as ReportAnimationPreset,
                            durationMs: preset.defaultDurationMs,
                            staggerMs: preset.defaultStaggerMs,
                            replayNonce: (cfg.animation.replayNonce || 0) + 1
                          }
                        },
                        true
                      )
                    }
                    style={{
                      padding: '11px 13px',
                      borderRadius: '11px',
                      border: selected ? '2px solid #0284c7' : '1px solid #cbd5e1',
                      background: selected ? '#f0f9ff' : '#ffffff',
                      textAlign: 'left',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      gap: '8px'
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '13.5px', fontWeight: 800, color: selected ? '#0369a1' : '#0f172a' }}>
                        {preset.name}
                      </div>
                      <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>{preset.description}</div>
                    </div>
                    {selected && <Check size={17} color="#0284c7" style={{ flexShrink: 0, marginTop: '2px' }} />}
                  </button>
                );
              })}
            </div>

            <div style={{ padding: '12px 14px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', fontWeight: 700, color: '#334155' }}>
                  <span>ระยะเวลาเคลื่อนไหว (Duration)</span>
                  <span>{cfg.animation.durationMs} ms</span>
                </div>
                <input
                  type="range"
                  min={200}
                  max={2200}
                  step={50}
                  value={cfg.animation.durationMs}
                  onChange={(e) =>
                    updateChart({ animation: { ...cfg.animation, durationMs: Number(e.target.value) } }, true)
                  }
                  style={{ width: '100%' }}
                />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', fontWeight: 700, color: '#334155' }}>
                  <span>ช่วงหน่วงเวลาแต่ละแท่ง/ชุด (Stagger Delay)</span>
                  <span>{cfg.animation.staggerMs} ms</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  step={15}
                  value={cfg.animation.staggerMs}
                  onChange={(e) =>
                    updateChart({ animation: { ...cfg.animation, staggerMs: Number(e.target.value) } }, true)
                  }
                  style={{ width: '100%' }}
                />
              </div>

              <button
                type="button"
                onClick={() => updateChart({}, true)}
                style={{
                  padding: '10px 16px',
                  borderRadius: '10px',
                  border: 'none',
                  background: 'linear-gradient(135deg, #0284c7 0%, #2563eb 100%)',
                  color: '#ffffff',
                  fontSize: '14px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '7px',
                  fontFamily: 'inherit'
                }}
              >
                <Play size={15} />
                <span>เล่นตัวอย่างแอนิเมชันซ้ำทันที</span>
              </button>
            </div>
          </>
        )}

        {activeTab === 'ai' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>
              สั่ง AI ปรับแต่งกราฟนี้ด้วยภาษาธรรมชาติ
            </div>
            <div style={{ fontSize: '12.5px', color: '#475569' }}>
              พิมพ์คำสั่ง เช่น เปลี่ยนชื่อกราฟ เปลี่ยนชนิดกราฟ ปรับขนาดใหญ่-เล็ก เปลี่ยนสี เปิดตัวเลข หรือเลือกแอนิเมชัน
            </div>

            <textarea
              rows={4}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder='เช่น เปลี่ยนชื่อกราฟเป็น "เปรียบเทียบคุณธรรม 6 ภูมิภาค" เปลี่ยนเป็นกราฟแท่งแนวนอน โทนสีเขียว-ฟ้า ขยายใหญ่เต็มแถว และตั้งแอนิเมชันแบบไล่จังหวะ'
              style={{
                width: '100%',
                padding: '11px 13px',
                borderRadius: '11px',
                border: '1.5px solid #93c5fd',
                fontSize: '13.5px',
                lineHeight: 1.6,
                fontFamily: 'inherit',
                boxSizing: 'border-box',
                resize: 'vertical'
              }}
            />

            <button
              type="button"
              disabled={isApplyingAi || !aiPrompt.trim()}
              onClick={handleRunChartAi}
              style={{
                padding: '11px 18px',
                borderRadius: '11px',
                border: 'none',
                background: isApplyingAi ? '#64748b' : 'linear-gradient(135deg, #2563eb 0%, #7c3aed 100%)',
                color: '#ffffff',
                fontSize: '14.5px',
                fontWeight: 800,
                cursor: isApplyingAi ? 'wait' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                fontFamily: 'inherit'
              }}
            >
              {isApplyingAi ? <RefreshCw size={16} className="spin" /> : <Sparkles size={16} />}
              <span>{isApplyingAi ? 'AI กำลังปรับแต่งกราฟ...' : 'สั่ง AI ปรับแต่งกราฟนี้'}</span>
            </button>

            {aiFeedback && (
              <div style={{ padding: '10px 12px', borderRadius: '10px', background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', fontSize: '13px', fontWeight: 700 }}>
                {aiFeedback}
              </div>
            )}

            <div style={{ marginTop: '4px' }}>
              <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#475569', marginBottom: '6px' }}>
                ตัวอย่างคำสั่งด่วน (คลิกเพื่อเติม):
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {QUICK_CHART_PROMPTS.map((qp, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setAiPrompt(qp)}
                    style={{
                      padding: '8px 10px',
                      borderRadius: '9px',
                      border: '1px solid #e2e8f0',
                      background: '#f8fafc',
                      color: '#334155',
                      fontSize: '12.5px',
                      textAlign: 'left',
                      cursor: 'pointer',
                      fontFamily: 'inherit'
                    }}
                  >
                    ✦ {qp}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
