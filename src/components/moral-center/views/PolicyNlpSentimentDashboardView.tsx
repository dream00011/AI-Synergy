import React, { useState, useEffect, useCallback } from 'react';
import {
  MessageSquareWarning,
  Smile,
  Meh,
  Frown,
  AlertTriangle,
  Sparkles,
  ShieldCheck,
  Search,
  Send,
  Globe,
  HelpCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Upload,
  TrendingUp
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend
} from 'recharts';
import { MdcTopSearchBar } from '../components/MdcTopSearchBar';
import { isAdminAuthenticated } from '../utils/adminAuthService';
import {
  fetchNlpSignals,
  analyzeNlpSignal,
  analyzeNlpSignalsBatch,
  type NlpSignalsResponse,
  type NlpSocialSignalItem
} from '../../../services/aiGovernanceService';

const SOURCE_LABELS: Record<string, string> = {
  complaint: 'ข้อร้องเรียน',
  news: 'ข่าวสารที่น่าเชื่อถือ',
  suggestion: 'ข้อเสนอแนะ',
  gov_web: 'เว็บไซต์ราชการ',
  socialeye: 'SocialEye'
};

export interface PolicyNlpSentimentDashboardViewProps {
  onNavigatePage?: (pageId: string) => void;
}

export const PolicyNlpSentimentDashboardView: React.FC<PolicyNlpSentimentDashboardViewProps> = ({
  onNavigatePage
}) => {
  const [data, setData] = useState<NlpSignalsResponse | null>(null);
  const [sentimentFilter, setSentimentFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [virtueFilter, setVirtueFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [expandedReasonId, setExpandedReasonId] = useState<string | null>(null);

  // Interactive NLP Analyzer Form
  const [sourceType, setSourceType] = useState<'complaint' | 'news' | 'suggestion' | 'gov_web' | 'socialeye'>('complaint');
  const [sourceName, setSourceName] = useState('ศูนย์รับเรื่องร้องเรียน/ข้อเสนอแนะ ศคธ.');
  const [sourceUrl, setSourceUrl] = useState('');
  const [province, setProvince] = useState('กรุงเทพมหานคร');
  const [rawText, setRawText] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeResult, setAnalyzeResult] = useState<{
    signal: NlpSocialSignalItem;
    modelUsed: string;
    routedToHitl: boolean;
  } | null>(null);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [batchFeedback, setBatchFeedback] = useState<string | null>(null);

  const isAdmin = isAdminAuthenticated();

  const loadSignals = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchNlpSignals({
        includePending: isAdmin,
        sentiment: sentimentFilter,
        sourceType: sourceFilter,
        virtue: virtueFilter,
        search
      });
      setData(res);
    } catch {}
    finally {
      setLoading(false);
    }
  }, [isAdmin, sentimentFilter, sourceFilter, virtueFilter, search]);

  useEffect(() => {
    void loadSignals();
  }, [loadSignals]);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawText.trim() && !sourceUrl.trim()) {
      setAnalyzeError('กรุณากรอกข้อความข้อร้องเรียน/ข่าวสาร/ข้อเสนอแนะ หรือระบุ URL เว็บไซต์ราชการ');
      return;
    }
    setAnalyzing(true);
    setAnalyzeError(null);
    setAnalyzeResult(null);
    try {
      const res = await analyzeNlpSignal({
        text: rawText.trim() || undefined,
        sourceUrl: sourceUrl.trim() || undefined,
        sourceType,
        sourceName: sourceName.trim(),
        province: province.trim() || 'ภาพรวมประเทศ'
      });
      setAnalyzeResult(res);
      setRawText('');
      setSourceUrl('');
      await loadSignals();
    } catch (err: unknown) {
      setAnalyzeError(err instanceof Error ? err.message : 'วิเคราะห์ข้อมูลไม่สำเร็จ');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleBatchFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAnalyzing(true);
    setAnalyzeError(null);
    setBatchFeedback(null);
    try {
      const text = await file.text();
      let items: Array<{ text: string; sourceType?: string; sourceName?: string; province?: string }> = [];
      if (file.name.toLowerCase().endsWith('.json')) {
        const parsed = JSON.parse(text);
        const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.items) ? parsed.items : [parsed];
        items = arr
          .map((row: Record<string, unknown>) => ({
            text: String(row.text || row.raw_text || row.content || row.message || '').trim(),
            sourceType: typeof row.sourceType === 'string' ? row.sourceType : sourceType,
            sourceName: typeof row.sourceName === 'string' ? row.sourceName : file.name,
            province: typeof row.province === 'string' ? row.province : province
          }))
          .filter((r: { text: string }) => r.text.length > 0);
      } else {
        const lines = text
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter((l) => l.length > 4 && !/^text,|^ข้อความ,/i.test(l));
        items = lines.slice(0, 25).map((line) => ({
          text: line.replace(/^"|"$/g, ''),
          sourceType,
          sourceName: file.name,
          province
        }));
      }
      if (items.length === 0) {
        setAnalyzeError('ไม่พบรายการข้อความที่นำเข้าได้ในไฟล์นี้');
        return;
      }
      const res = await analyzeNlpSignalsBatch({
        items,
        defaultSourceType: sourceType,
        defaultSourceName: file.name,
        defaultProvince: province
      });
      setBatchFeedback(`นำเข้าและวิเคราะห์ไฟล์ "${file.name}" สำเร็จ ${res.processed} รายการ (ส่งเข้าคิว HITL ความรุนแรงสูง ${res.routedToHitlCount} รายการ)`);
      await loadSignals();
    } catch (err: unknown) {
      setAnalyzeError(err instanceof Error ? err.message : 'นำเข้าไฟล์ไม่สำเร็จ');
    } finally {
      setAnalyzing(false);
    }
  };

  const kpis = data?.kpis;

  const sentimentBadge = (s: NlpSocialSignalItem['sentiment']) => {
    if (s === 'positive') return { label: 'เชิงบวก (Positive)', bg: '#ecfdf5', color: '#047857', border: '#a7f3d0', icon: <Smile size={13} /> };
    if (s === 'negative') return { label: 'เชิงลบ (Negative)', bg: '#fef2f2', color: '#dc2626', border: '#fecaca', icon: <Frown size={13} /> };
    return { label: 'เป็นกลาง (Neutral)', bg: '#f8fafc', color: '#475569', border: '#cbd5e1', icon: <Meh size={13} /> };
  };

  const severityColor = (lvl: number) => {
    if (lvl >= 5) return { bg: '#991b1b', color: '#ffffff' };
    if (lvl === 4) return { bg: '#dc2626', color: '#ffffff' };
    if (lvl === 3) return { bg: '#d97706', color: '#ffffff' };
    if (lvl === 2) return { bg: '#0284c7', color: '#ffffff' };
    return { bg: '#059669', color: '#ffffff' };
  };

  return (
    <div style={{ fontFamily: "'Kanit', 'Prompt', sans-serif", color: '#0f172a', paddingBottom: '48px' }}>
      <MdcTopSearchBar
        activePillar="policy-nlp-sentiment"
        onNavigatePillar={(p) => onNavigatePage?.(p)}
        defaultTitle="ศูนย์วิเคราะห์สัญญาณสังคมและความพึงพอใจ (NLP Sentiment & Severity Hub)"
        defaultSubtitle="จำแนกความรู้สึก บวก/ลบ/เป็นกลาง พร้อมระดับความรุนแรง 1–5 จากข้อร้องเรียน ข่าวสาร ข้อเสนอแนะ เว็บราชการ และ SocialEye (TOR 4.5.5)"
      />

      <div style={{ maxWidth: '1460px', margin: '0 auto', padding: '18px 24px 0' }}>
        {/* Header Card */}
        <div
          style={{
            background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 60%, #4338ca 100%)',
            color: '#ffffff',
            borderRadius: '18px',
            padding: '22px 26px',
            marginBottom: '18px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '14px'
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '11px', fontWeight: 700, padding: '3px 10px', borderRadius: '999px', backgroundColor: 'rgba(255,255,255,0.16)', border: '1px solid rgba(255,255,255,0.28)' }}>
                TOR 4.5.5 • NLP Classification, Summarization & Severity 1–5
              </span>
              <span style={{ fontSize: '11px', fontWeight: 700, padding: '3px 10px', borderRadius: '999px', backgroundColor: 'rgba(16,185,129,0.25)', border: '1px solid rgba(16,185,129,0.45)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <ShieldCheck size={12} /> HITL Verified Feed
              </span>
            </div>
            <h1 style={{ margin: '8px 0 4px', fontSize: '22px', fontWeight: 800 }}>
              แดชบอร์ดสัญญาณทางสังคมและแนวโน้มความพึงพอใจสำหรับผู้บริหาร
            </h1>
            <p style={{ margin: 0, fontSize: '13px', color: 'rgba(255,255,255,0.85)' }}>
              วิเคราะห์ข้อความ (NLP), สรุปสาระสำคัญ และประเมินระดับความรุนแรง 1–5 จากข้อร้องเรียน ข่าวสาร ข้อเสนอแนะ เว็บไซต์หน่วยงานราชการ และ SocialEye
            </p>
          </div>

          <a
            href="https://socialeye.addpay.in.th/"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '9px 16px',
              borderRadius: '10px',
              backgroundColor: 'rgba(255,255,255,0.14)',
              border: '1px solid rgba(255,255,255,0.35)',
              color: '#ffffff',
              fontSize: '13px',
              fontWeight: 700,
              textDecoration: 'none'
            }}
          >
            <span>เปิดแพลตฟอร์ม SocialEye ฉบับเต็ม</span>
            <ExternalLink size={14} />
          </a>
        </div>

        {/* 5 Executive KPI Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', marginBottom: '18px' }}>
          <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '16px' }}>
            <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 700 }}>ดัชนีความพึงพอใจเฉลี่ย</div>
            <div style={{ fontSize: '28px', fontWeight: 800, color: '#1d4ed8', marginTop: '4px' }}>
              {kpis?.avgSatisfaction ?? 0} <span style={{ fontSize: '13px', color: '#64748b' }}>/ 100</span>
            </div>
            <div style={{ fontSize: '11.5px', color: '#64748b' }}>คำนวณจากสัญญาณที่ผ่านการรับรองแล้ว</div>
          </div>

          <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '16px' }}>
            <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 700 }}>สัญญาณทั้งหมดในระบบ</div>
            <div style={{ fontSize: '28px', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>{kpis?.total ?? 0}</div>
            <div style={{ fontSize: '11.5px', color: '#64748b' }}>รออนุมัติ HITL: <strong>{kpis?.pendingApprovalCount ?? 0}</strong> รายการ</div>
          </div>

          <div style={{ backgroundColor: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '14px', padding: '16px' }}>
            <div style={{ fontSize: '12px', color: '#047857', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '5px' }}>
              <Smile size={15} /> ความรู้สึกเชิงบวก (Positive)
            </div>
            <div style={{ fontSize: '28px', fontWeight: 800, color: '#047857', marginTop: '4px' }}>{kpis?.positivePct ?? 0}%</div>
            <div style={{ fontSize: '11.5px', color: '#065f46' }}>{kpis?.positiveCount ?? 0} รายการ</div>
          </div>

          <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '14px', padding: '16px' }}>
            <div style={{ fontSize: '12px', color: '#dc2626', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '5px' }}>
              <Frown size={15} /> ความรู้สึกเชิงลบ (Negative)
            </div>
            <div style={{ fontSize: '28px', fontWeight: 800, color: '#dc2626', marginTop: '4px' }}>{kpis?.negativePct ?? 0}%</div>
            <div style={{ fontSize: '11.5px', color: '#991b1b' }}>{kpis?.negativeCount ?? 0} รายการ</div>
          </div>

          <div style={{ backgroundColor: '#fffbeb', border: '1px solid #fde68a', borderRadius: '14px', padding: '16px' }}>
            <div style={{ fontSize: '12px', color: '#b45309', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '5px' }}>
              <AlertTriangle size={15} /> ประเด็นความรุนแรงสูง (4–5)
            </div>
            <div style={{ fontSize: '28px', fontWeight: 800, color: '#b45309', marginTop: '4px' }}>{kpis?.highSeverityCount ?? 0}</div>
            <div style={{ fontSize: '11.5px', color: '#92400e' }}>ต้องเฝ้าระวังเชิงนโยบายเร่งด่วน</div>
          </div>
        </div>

        {/* Executive Time-Series Satisfaction Trend AreaChart (TOR 4.5.5) */}
        {data?.satisfactionTrend && data.satisfactionTrend.length > 0 && (
          <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '18px', marginBottom: '18px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
              <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '7px' }}>
                <TrendingUp size={17} color="#2563eb" />
                <span>แนวโน้มคะแนนความพึงพอใจสำหรับผู้บริหารตามช่วงเวลา (Executive Satisfaction Trend)</span>
              </div>
              <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                คะแนน 0–100 คำนวณจากสัญญาณที่ผ่านการจำแนกความรู้สึกและรับรองแล้ว
              </span>
            </div>
            <div style={{ width: '100%', height: '220px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.satisfactionTrend} margin={{ top: 8, right: 16, left: -10, bottom: 4 }}>
                  <defs>
                    <linearGradient id="satGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0.03} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="avgSatisfaction" name="คะแนนความพึงพอใจเฉลี่ย" stroke="#2563eb" strokeWidth={2.5} fill="url(#satGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Analytics Charts + Live NLP Analyzer */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(420px, 1fr))', gap: '16px', marginBottom: '18px' }}>
          {/* Chart: Sentiment & Satisfaction by 5 Virtues */}
          <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '18px' }}>
            <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a', marginBottom: '12px' }}>
              แนวโน้มความรู้สึก (Positive / Neutral / Negative) แยกตามคุณธรรม 5 ประการ
            </div>
            <div style={{ width: '100%', height: '260px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.byVirtue || []} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="virtue" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="positive" name="เชิงบวก" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="neutral" name="เป็นกลาง" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="negative" name="เชิงลบ" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Severity Distribution Strip */}
            <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid #f1f5f9' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>จำนวนสัญญาณแยกตามระดับความรุนแรง (1 = ต่ำมาก → 5 = วิกฤต):</div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {(data?.bySeverity || []).map((sv) => {
                  const st = severityColor(sv.level);
                  return (
                    <span key={sv.level} style={{ fontSize: '11.5px', fontWeight: 700, padding: '4px 10px', borderRadius: '8px', backgroundColor: st.bg, color: st.color }}>
                      ระดับ {sv.level}: {sv.count} รายการ
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Interactive NLP Sentiment & Severity Classifier Form */}
          <form onSubmit={(e) => void handleAnalyze(e)} style={{ backgroundColor: '#ffffff', border: '1px solid #ddd6fe', borderRadius: '16px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#5b21b6', display: 'flex', alignItems: 'center', gap: '7px' }}>
              <Sparkles size={16} />
              <span>วิเคราะห์ข้อความ / ข้อร้องเรียน / URL เว็บราชการด้วย NLP Agent</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <div>
                <label style={{ fontSize: '11.5px', fontWeight: 700, color: '#475569' }}>ประเภทแหล่งข้อมูล</label>
                <select value={sourceType} onChange={(e) => setSourceType(e.target.value as typeof sourceType)} style={{ width: '100%', marginTop: '3px', padding: '7px 9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px', backgroundColor: '#fff' }}>
                  <option value="complaint">ข้อร้องเรียน</option>
                  <option value="suggestion">ข้อเสนอแนะ</option>
                  <option value="news">ข่าวสารที่น่าเชื่อถือ</option>
                  <option value="gov_web">เว็บไซต์ทางการราชการ</option>
                  <option value="socialeye">SocialEye</option>
                </select>
              </div>
              <div>
                <label style={{ fontSize: '11.5px', fontWeight: 700, color: '#475569' }}>จังหวัด / พื้นที่</label>
                <input value={province} onChange={(e) => setProvince(e.target.value)} style={{ width: '100%', boxSizing: 'border-box', marginTop: '3px', padding: '7px 9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }} />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <input value={sourceName} onChange={(e) => setSourceName(e.target.value)} placeholder="ชื่อแหล่งที่มา/หน่วยงาน" style={{ padding: '7px 9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
              <div style={{ position: 'relative' }}>
                <Globe size={13} color="#94a3b8" style={{ position: 'absolute', left: '9px', top: '50%', transform: 'translateY(-50%)' }} />
                <input value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="หรือวาง URL เว็บราชการ (*.go.th / *.or.th)" style={{ width: '100%', boxSizing: 'border-box', padding: '7px 9px 7px 28px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
              </div>
            </div>

            <textarea
              rows={3}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="วางข้อความข้อร้องเรียน ข้อเสนอแนะ หรือเนื้อหาข่าวเพื่อให้ AI จำแนก Sentiment + ความรุนแรง 1-5 + สรุปสาระ..."
              style={{ width: '100%', boxSizing: 'border-box', padding: '9px 11px', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '12.5px', lineHeight: 1.5 }}
            />

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '7px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', color: '#334155', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}>
                <Upload size={13} />
                <span>นำเข้าไฟล์ชุด (.CSV / .JSON / .TXT)</span>
                <input type="file" accept=".csv,.json,.txt" onChange={(e) => void handleBatchFileUpload(e)} style={{ display: 'none' }} />
              </label>
              <button
                type="submit"
                disabled={analyzing}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 16px', borderRadius: '9px', border: 'none', backgroundColor: '#7c3aed', color: '#ffffff', fontSize: '12.5px', fontWeight: 700, cursor: 'pointer' }}
              >
                <Send size={13} />
                <span>{analyzing ? 'กำลังวิเคราะห์...' : 'วิเคราะห์ด้วย NLP Agent'}</span>
              </button>
            </div>
            <div style={{ fontSize: '11px', color: '#64748b' }}>
              * หากความรุนแรง ≥ 4 ระบบจะส่งเข้า <strong>คิวรออนุมัติ HITL</strong> อัตโนมัติ (TOR 4.5.16)
            </div>
            {batchFeedback && (
              <div style={{ fontSize: '12px', color: '#047857', backgroundColor: '#ecfdf5', border: '1px solid #a7f3d0', padding: '8px 10px', borderRadius: '8px', fontWeight: 700 }}>
                {batchFeedback}
              </div>
            )}

            {analyzeError && (
              <div style={{ fontSize: '12px', color: '#dc2626', backgroundColor: '#fef2f2', padding: '8px 10px', borderRadius: '8px' }}>
                {analyzeError}
              </div>
            )}

            {analyzeResult && (
              <div style={{ fontSize: '12px', backgroundColor: analyzeResult.routedToHitl ? '#fffbeb' : '#ecfdf5', border: `1px solid ${analyzeResult.routedToHitl ? '#fde68a' : '#a7f3d0'}`, padding: '10px 12px', borderRadius: '9px' }}>
                <div style={{ fontWeight: 800, color: analyzeResult.routedToHitl ? '#b45309' : '#047857', display: 'flex', alignItems: 'center', gap: '5px' }}>
                  {analyzeResult.routedToHitl ? <Clock size={14} /> : <CheckCircle2 size={14} />}
                  <span>
                    ผลจำแนก: {analyzeResult.signal.sentiment.toUpperCase()} • ความรุนแรง {analyzeResult.signal.severity_level}/5 • มิติ {analyzeResult.signal.virtue_dimension}
                    {analyzeResult.routedToHitl ? ` (ส่งเข้าคิว HITL: ${analyzeResult.signal.hitl_item_id} แล้ว)` : ' (เผยแพร่ลงแดชบอร์ดแล้ว)'}
                  </span>
                </div>
                <div style={{ color: '#334155', marginTop: '3px' }}>{analyzeResult.signal.summary_th}</div>
              </div>
            )}
          </form>
        </div>

        {/* Signal Feed Filter Bar + Verified Items */}
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
            <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '7px' }}>
              <MessageSquareWarning size={17} color="#2563eb" />
              <span>รายการสัญญาณสังคมที่ผ่านการจำแนก ({data?.items.length ?? 0} รายการ)</span>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <select value={sentimentFilter} onChange={(e) => setSentimentFilter(e.target.value)} style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', backgroundColor: '#fff' }}>
                <option value="all">ทุกความรู้สึก</option>
                <option value="positive">เชิงบวก (Positive)</option>
                <option value="neutral">เป็นกลาง (Neutral)</option>
                <option value="negative">เชิงลบ (Negative)</option>
              </select>
              <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', backgroundColor: '#fff' }}>
                <option value="all">ทุกแหล่งที่มา</option>
                <option value="complaint">ข้อร้องเรียน</option>
                <option value="suggestion">ข้อเสนอแนะ</option>
                <option value="news">ข่าวสาร</option>
                <option value="gov_web">เว็บราชการ</option>
                <option value="socialeye">SocialEye</option>
              </select>
              <select value={virtueFilter} onChange={(e) => setVirtueFilter(e.target.value)} style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', backgroundColor: '#fff' }}>
                <option value="all">ทุกมิติคุณธรรม</option>
                <option value="พอเพียง">พอเพียง</option>
                <option value="มีวินัย">มีวินัย</option>
                <option value="สุจริต">สุจริต</option>
                <option value="จิตอาสา">จิตอาสา</option>
                <option value="กตัญญู">กตัญญู</option>
              </select>
              <div style={{ position: 'relative' }}>
                <Search size={13} color="#94a3b8" style={{ position: 'absolute', left: '9px', top: '50%', transform: 'translateY(-50%)' }} />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ค้นหาจังหวัด/ประเด็น..." style={{ padding: '6px 10px 6px 28px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
              </div>
            </div>
          </div>

          {loading ? (
            <div style={{ padding: '32px', textAlign: 'center', color: '#64748b' }}>กำลังโหลดสัญญาณสังคม...</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {(data?.items || []).map((item) => {
                const sb = sentimentBadge(item.sentiment);
                const sv = severityColor(item.severity_level);
                const showReason = expandedReasonId === item.id;
                return (
                  <div key={item.id} style={{ border: '1px solid #e2e8f0', borderRadius: '12px', padding: '14px 16px', backgroundColor: item.severity_level >= 4 ? '#fffbfb' : '#ffffff' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', fontWeight: 700, padding: '2px 9px', borderRadius: '999px', backgroundColor: sb.bg, color: sb.color, border: `1px solid ${sb.border}` }}>
                          {sb.icon} {sb.label}
                        </span>
                        <span style={{ fontSize: '11px', fontWeight: 800, padding: '2px 8px', borderRadius: '6px', backgroundColor: sv.bg, color: sv.color }}>
                          ความรุนแรง {item.severity_level}/5
                        </span>
                        <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', backgroundColor: '#eff6ff', color: '#1d4ed8' }}>
                          {item.virtue_dimension}
                        </span>
                        <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '999px', backgroundColor: '#f1f5f9', color: '#475569' }}>
                          {SOURCE_LABELS[item.source_type] || item.source_type} • {item.province}
                        </span>
                        {item.approval_status === 'approved' ? (
                          <span style={{ fontSize: '10.5px', fontWeight: 700, padding: '2px 7px', borderRadius: '999px', backgroundColor: '#ecfdf5', color: '#047857', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <ShieldCheck size={11} /> HITL Verified
                          </span>
                        ) : (
                          <span style={{ fontSize: '10.5px', fontWeight: 700, padding: '2px 7px', borderRadius: '999px', backgroundColor: '#fffbeb', color: '#b45309' }}>
                            รออนุมัติ HITL
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setExpandedReasonId(showReason ? null : item.id)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '4px 9px', borderRadius: '7px', border: '1px solid #bae6fd', backgroundColor: '#f0f9ff', color: '#0369a1', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer' }}
                      >
                        <HelpCircle size={12} />
                        <span>{showReason ? 'ซ่อนเหตุผล AI' : 'ดูเหตุผล & แหล่งที่มา'}</span>
                      </button>
                    </div>

                    <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a', marginBottom: '4px' }}>
                      {item.summary_th}
                    </div>
                    <div style={{ fontSize: '12px', color: '#475569', lineHeight: 1.55 }}>{item.raw_text}</div>

                    {showReason && (
                      <div style={{ marginTop: '10px', padding: '10px 12px', borderRadius: '9px', backgroundColor: '#f0f9ff', border: '1px solid #bae6fd', fontSize: '12px', color: '#0c4a6e' }}>
                        <div><strong>เหตุผลการวิเคราะห์ (Explainability — TOR 4.5.7):</strong> {item.reasoning_text}</div>
                        <div style={{ marginTop: '4px' }}>
                          <strong>แหล่งที่มา:</strong> {item.source_name}
                          {item.source_url ? ` (${item.source_url})` : ''} • <strong>คะแนนความพึงพอใจ:</strong> {item.satisfaction_score}/100
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
