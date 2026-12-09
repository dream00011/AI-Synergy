import React, { useState, useEffect, useCallback } from 'react';
import {
  Gauge,
  AlertTriangle,
  CheckCircle2,
  Save,
  Trash2,
  FileText,
  Download,
  Zap,
  ShieldAlert
} from 'lucide-react';
import {
  fetchTokenQuotaSummary,
  saveTokenQuotaBudget,
  fetchQuarterlyTokenReport,
  fetch15DayNoticeDraft,
  clearAiResponseCache,
  type TokenQuotaSummary
} from '../../../services/aiGovernanceService';

function downloadJsonFile(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const AdminTokenQuotaPanel: React.FC = () => {
  const [summary, setSummary] = useState<TokenQuotaSummary | null>(null);
  const [monthlyLimit, setMonthlyLimit] = useState(30000000);
  const [alertPct, setAlertPct] = useState(80);
  const [rpmLimit, setRpmLimit] = useState(20);
  const [hourlyTokenLimit, setHourlyTokenLimit] = useState(250000);
  const [estUsers, setEstUsers] = useState(1200);
  const [estReqPerUser, setEstReqPerUser] = useState(8);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [noticePreview, setNoticePreview] = useState<Record<string, unknown> | null>(null);

  const loadSummary = useCallback(async () => {
    try {
      const s = await fetchTokenQuotaSummary();
      setSummary(s);
      setMonthlyLimit(s.budget.monthlyTokenLimit);
      setAlertPct(s.budget.alertThresholdPct);
      setRpmLimit(s.budget.perUserRpmLimit);
      setHourlyTokenLimit(s.budget.perUserHourlyTokenLimit);
      setEstUsers(Number(s.budget.assumptions?.estimatedMonthlyUsers || 1200));
      setEstReqPerUser(Number(s.budget.assumptions?.avgRequestsPerUserPerMonth || 8));
    } catch {}
  }, []);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const updated = await saveTokenQuotaBudget({
        monthlyTokenLimit: monthlyLimit,
        alertThresholdPct: alertPct,
        perUserRpmLimit: rpmLimit,
        perUserHourlyTokenLimit: hourlyTokenLimit,
        assumptions: {
          ...(summary?.budget.assumptions || {}),
          estimatedMonthlyUsers: estUsers,
          avgRequestsPerUserPerMonth: estReqPerUser
        }
      });
      setSummary(updated);
      setFeedback('บันทึกโควตา Token, Rate Limit และสมมติฐานประจำเดือนเรียบร้อยแล้ว');
    } catch (err: unknown) {
      setFeedback(`เกิดข้อผิดพลาด: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSaving(false);
    }
  };

  const handleExportQuarterly = async () => {
    const rep = await fetchQuarterlyTokenReport();
    downloadJsonFile(`MDC_Quarterly_Token_Review_${summary?.usage.monthKey || 'current'}.json`, rep);
  };

  const handleOpen15DayNotice = async () => {
    const notice = await fetch15DayNoticeDraft(summary?.usage.monthKey);
    setNoticePreview(notice);
  };

  const handleClearCache = async () => {
    await clearAiResponseCache();
    setFeedback('ล้างแคชผลลัพธ์ AI เรียบร้อยแล้ว');
    await loadSummary();
  };

  const pct = summary?.usage.usagePct ?? 0;
  const barColor = pct >= alertPct ? '#dc2626' : pct >= 60 ? '#d97706' : '#059669';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', fontFamily: "'Kanit', sans-serif" }}>
      {/* 80% Alert or 15-Day Forecast Banner */}
      {(summary?.usage.alert80Triggered || summary?.usage.needs15DayNotice) && (
        <div style={{ backgroundColor: '#fef2f2', border: '1.5px solid #fca5a5', borderRadius: '14px', padding: '14px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#991b1b' }}>
            <ShieldAlert size={22} />
            <div>
              <div style={{ fontSize: '14px', fontWeight: 800 }}>
                แจ้งเตือนโควตา Token ตามเงื่อนไข TOR 4.5.13(3) / 4.5.18
              </div>
              <div style={{ fontSize: '12.5px' }}>
                การใช้งานปัจจุบัน {pct}% ({summary.usage.usedTokens.toLocaleString()} / {summary.budget.monthlyTokenLimit.toLocaleString()} tokens) — พยากรณ์สิ้นเดือน {summary.usage.projectedMonthEndTokens.toLocaleString()} tokens
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleOpen15DayNotice()}
            style={{ padding: '8px 14px', borderRadius: '9px', border: 'none', backgroundColor: '#dc2626', color: '#ffffff', fontSize: '12.5px', fontWeight: 700, cursor: 'pointer' }}
          >
            สร้างหนังสือชี้แจงล่วงหน้า 15 วัน
          </button>
        </div>
      )}

      {/* Top Gauge & KPI Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '16px' }}>
          <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 700 }}>การใช้ Token เดือน {summary?.usage.monthKey || '-'}</div>
          <div style={{ fontSize: '24px', fontWeight: 800, color: barColor, marginTop: '4px' }}>{pct}%</div>
          <div style={{ height: '8px', backgroundColor: '#f1f5f9', borderRadius: '999px', overflow: 'hidden', margin: '8px 0' }}>
            <div style={{ width: `${Math.min(100, pct)}%`, height: '100%', backgroundColor: barColor }} />
          </div>
          <div style={{ fontSize: '11.5px', color: '#475569' }}>
            {(summary?.usage.usedTokens ?? 0).toLocaleString()} / {(summary?.budget.monthlyTokenLimit ?? 0).toLocaleString()} tokens
          </div>
        </div>

        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '16px' }}>
          <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 700 }}>อัตราการใช้เฉลี่ย & พยากรณ์สิ้นเดือน</div>
          <div style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>
            {(summary?.usage.dailyBurnRate ?? 0).toLocaleString()} <span style={{ fontSize: '12px', color: '#64748b' }}>tok/วัน</span>
          </div>
          <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '6px' }}>
            คาดสิ้นเดือน: <strong>{(summary?.usage.projectedMonthEndTokens ?? 0).toLocaleString()}</strong> tokens
          </div>
        </div>

        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '16px' }}>
          <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '5px' }}>
            <Zap size={14} color="#059669" />
            <span>ประสิทธิภาพ AI Response Caching</span>
          </div>
          <div style={{ fontSize: '22px', fontWeight: 800, color: '#059669', marginTop: '4px' }}>
            {(summary?.cache.tokensSaved ?? 0).toLocaleString()} <span style={{ fontSize: '12px', color: '#64748b' }}>tokens ที่ประหยัด</span>
          </div>
          <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '6px' }}>
            Cache Hit Rate: <strong>{summary?.cache.hitRatePct ?? 0}%</strong> ({summary?.cache.cachedEntries ?? 0} รายการในแคช)
          </div>
        </div>

        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '16px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '8px' }}>
          <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 700 }}>รายงานตามเกณฑ์ TOR 4.5.13(4) & 4.5.18</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <button type="button" onClick={() => void handleExportQuarterly()} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '7px 10px', borderRadius: '8px', border: '1px solid #bfdbfe', backgroundColor: '#eff6ff', color: '#1d4ed8', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}>
              <Download size={13} /> Export รายงานทบทวนรายไตรมาส (JSON)
            </button>
            <button type="button" onClick={() => void handleOpen15DayNotice()} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '7px 10px', borderRadius: '8px', border: '1px solid #fde68a', backgroundColor: '#fffbeb', color: '#b45309', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}>
              <FileText size={13} /> ร่างหนังสือชี้แจงล่วงหน้า 15 วัน
            </button>
          </div>
        </div>
      </div>

      {/* Budget, Rate Limit & Assumptions Editor */}
      <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '7px' }}>
            <Gauge size={16} color="#2563eb" />
            <span>กำหนดเพดาน Token รายเดือน, สมมติฐาน และ Per-User Rate Limit (TOR 4.5.13)</span>
          </div>
          <button
            type="button"
            onClick={() => void handleClearCache()}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 11px', borderRadius: '8px', border: '1px solid #e2e8f0', backgroundColor: '#f8fafc', color: '#475569', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
          >
            <Trash2 size={13} /> ล้างแคช AI
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
          <div>
            <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>เพดาน Token สูงสุดต่อเดือน</label>
            <input type="number" step={1000000} value={monthlyLimit} onChange={(e) => setMonthlyLimit(Number(e.target.value) || 30000000)} style={{ width: '100%', boxSizing: 'border-box', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: 700 }} />
          </div>
          <div>
            <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>ระดับแจ้งเตือนล่วงหน้า (% ของโควตา)</label>
            <input type="number" min={50} max={99} value={alertPct} onChange={(e) => setAlertPct(Number(e.target.value) || 80)} style={{ width: '100%', boxSizing: 'border-box', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: 700 }} />
          </div>
          <div>
            <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>Rate Limit ต่อผู้ใช้ (ครั้ง / นาที)</label>
            <input type="number" min={2} max={300} value={rpmLimit} onChange={(e) => setRpmLimit(Number(e.target.value) || 20)} style={{ width: '100%', boxSizing: 'border-box', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: 700 }} />
          </div>
          <div>
            <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>โควตา Token ต่อผู้ใช้ / ชั่วโมง</label>
            <input type="number" step={10000} value={hourlyTokenLimit} onChange={(e) => setHourlyTokenLimit(Number(e.target.value) || 250000)} style={{ width: '100%', boxSizing: 'border-box', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: 700 }} />
          </div>
          <div>
            <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>สมมติฐาน: จำนวนผู้ใช้งาน/เดือน (คน)</label>
            <input type="number" value={estUsers} onChange={(e) => setEstUsers(Number(e.target.value) || 1200)} style={{ width: '100%', boxSizing: 'border-box', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
          </div>
          <div>
            <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>สมมติฐาน: ความถี่เฉลี่ย (ครั้ง/คน/เดือน)</label>
            <input type="number" value={estReqPerUser} onChange={(e) => setEstReqPerUser(Number(e.target.value) || 8)} style={{ width: '100%', boxSizing: 'border-box', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
          </div>
        </div>

        <div style={{ marginTop: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          {feedback ? (
            <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#047857', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <CheckCircle2 size={15} /> {feedback}
            </span>
          ) : (
            <span style={{ fontSize: '12px', color: '#64748b' }}>
              ประมาณการตามสมมติฐาน: {(estUsers * estReqPerUser * 2700).toLocaleString()} tokens/เดือน (เผื่อ Buffer 20%)
            </span>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 18px', borderRadius: '9px', border: 'none', backgroundColor: '#2563eb', color: '#ffffff', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}
          >
            <Save size={14} />
            <span>{saving ? 'กำลังบันทึก...' : 'บันทึกนโยบายโควตา Token'}</span>
          </button>
        </div>
      </div>

      {/* 15-Day Notice Preview Modal */}
      {noticePreview && (
        <div style={{ backgroundColor: '#fffbeb', border: '1.5px solid #fcd34d', borderRadius: '14px', padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#92400e', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <AlertTriangle size={16} />
              <span>{String(noticePreview.documentTitle || 'หนังสือชี้แจงล่วงหน้า 15 วัน')}</span>
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                type="button"
                onClick={() => downloadJsonFile('MDC_15Day_Token_Notice.json', noticePreview)}
                style={{ padding: '6px 12px', borderRadius: '8px', border: 'none', backgroundColor: '#b45309', color: '#fff', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
              >
                ดาวน์โหลดร่างหนังสือ (JSON)
              </button>
              <button
                type="button"
                onClick={() => setNoticePreview(null)}
                style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #fcd34d', backgroundColor: '#fff', fontSize: '12px', cursor: 'pointer' }}
              >
                ปิด
              </button>
            </div>
          </div>
          <div style={{ fontSize: '12.5px', color: '#1e293b', backgroundColor: '#ffffff', padding: '14px', borderRadius: '10px', border: '1px solid #fde68a', lineHeight: 1.7 }}>
            <div><strong>เรียน:</strong> {String(noticePreview.toRecipient || '')}</div>
            <div><strong>วันที่:</strong> {String(noticePreview.dateText || '')}</div>
            <hr style={{ border: 'none', borderTop: '1px solid #f1f5f9', margin: '10px 0' }} />
            {Array.isArray(noticePreview.bodyParagraphs) &&
              noticePreview.bodyParagraphs.map((p, idx) => (
                <p key={idx} style={{ margin: '0 0 8px', textIndent: '28px' }}>{String(p)}</p>
              ))}
          </div>
        </div>
      )}
    </div>
  );
};
