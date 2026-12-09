import React, { useState, useEffect, useCallback } from 'react';
import { CheckCircle2, XCircle, Edit3, Clock, ShieldCheck, RefreshCw, Database, GitBranch } from 'lucide-react';
import {
  fetchHitlQueue,
  reviewHitlItem,
  type HitlQueueItem
} from '../../../services/aiGovernanceService';

export const AdminHitlApprovalPanel: React.FC<{ onPendingCountChange?: (cnt: number) => void }> = ({
  onPendingCountChange
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending_approval' | 'approved' | 'edited_and_approved' | 'rejected'>('all');
  const [items, setItems] = useState<HitlQueueItem[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<HitlQueueItem | null>(null);
  const [editedText, setEditedText] = useState('');
  const [reviewerNotes, setReviewerNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchHitlQueue(statusFilter);
      setItems(res.items);
      setPendingCount(res.pendingCount);
      onPendingCountChange?.(res.pendingCount);
    } catch {}
    finally {
      setLoading(false);
    }
  }, [statusFilter, onPendingCountChange]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const handleSelectItem = (item: HitlQueueItem) => {
    setSelected(item);
    const outObj = item.editedOutput || item.aiOutput || {};
    const textVal = typeof outObj.text === 'string'
      ? outObj.text
      : typeof outObj.summary_th === 'string'
      ? outObj.summary_th
      : JSON.stringify(outObj, null, 2);
    setEditedText(textVal);
    setReviewerNotes(item.reviewer_notes || '');
  };

  const handleDecision = async (decision: 'approved' | 'edited_and_approved' | 'rejected') => {
    if (!selected) return;
    setSubmitting(true);
    try {
      const editedPayload =
        decision === 'edited_and_approved'
          ? { ...(selected.aiOutput || {}), text: editedText, summary_th: editedText }
          : null;
      await reviewHitlItem(selected.id, {
        decision,
        editedOutput: editedPayload,
        reviewerNotes
      });
      setSelected(null);
      await loadQueue();
    } finally {
      setSubmitting(false);
    }
  };

  const statusBadge = (st: HitlQueueItem['status']) => {
    if (st === 'pending_approval') return { label: 'รอเจ้าหน้าที่อนุมัติ', bg: '#fffbeb', color: '#b45309', border: '#fde68a' };
    if (st === 'approved') return { label: 'อนุมัติเผยแพร่แล้ว', bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' };
    if (st === 'edited_and_approved') return { label: 'แก้ไขและอนุมัติแล้ว', bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' };
    return { label: 'ตีกลับ / ไม่อนุมัติ', bg: '#fef2f2', color: '#dc2626', border: '#fecaca' };
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', fontFamily: "'Kanit', sans-serif" }}>
      {/* Header Banner */}
      <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '16px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <div style={{ fontSize: '15.5px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ShieldCheck size={18} color="#d97706" />
            <span>คิวตรวจสอบและอนุมัติผลวิเคราะห์ AI (Human-in-the-Loop : HITL — TOR 4.5.6 & 4.5.16)</span>
            <span style={{ fontSize: '12px', padding: '2px 9px', borderRadius: '999px', backgroundColor: pendingCount > 0 ? '#fef3c7' : '#ecfdf5', color: pendingCount > 0 ? '#b45309' : '#047857', fontWeight: 800 }}>
              ค้างอนุมัติ {pendingCount} รายการ
            </span>
          </div>
          <div style={{ fontSize: '12.5px', color: '#64748b', marginTop: '3px' }}>
            งานสำคัญ งานกำหนดนโยบาย หรืองานความรุนแรงสูง (Severity ≥ 4) จะพักรอการตรวจสอบ แก้ไข และอนุมัติจากเจ้าหน้าที่ก่อนเผยแพร่สู่สาธารณะ
          </div>
        </div>

        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {(
            [
              ['all', 'ทั้งหมด'],
              ['pending_approval', 'รออนุมัติ'],
              ['approved', 'อนุมัติแล้ว'],
              ['edited_and_approved', 'แก้ไขและอนุมัติ'],
              ['rejected', 'ตีกลับ']
            ] as const
          ).map(([val, lbl]) => (
            <button
              key={val}
              type="button"
              onClick={() => setStatusFilter(val)}
              style={{
                padding: '6px 11px',
                borderRadius: '8px',
                border: statusFilter === val ? '1.5px solid #4f46e5' : '1px solid #e2e8f0',
                backgroundColor: statusFilter === val ? '#eef2ff' : '#ffffff',
                color: statusFilter === val ? '#4338ca' : '#475569',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              {lbl}
            </button>
          ))}
          <button
            type="button"
            onClick={() => void loadQueue()}
            style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', fontWeight: 700 }}
          >
            <RefreshCw size={13} />
            รีเฟรช
          </button>
        </div>
      </div>

      {/* Main Split: List + Review Inspector */}
      <div style={{ display: 'grid', gridTemplateColumns: selected ? '1fr 1.25fr' : '1fr', gap: '16px', alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {loading ? (
            <div style={{ padding: '32px', textAlign: 'center', color: '#64748b', backgroundColor: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0' }}>กำลังโหลดคิว HITL...</div>
          ) : items.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center', color: '#64748b', backgroundColor: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
              ยังไม่มีรายการในสถานะนี้ (ลองสั่งรัน Agent ในแท็บ "จัดการตัวแทน AI" หรือส่งข้อความความรุนแรงสูงในหน้า "สัญญาณสังคม NLP")
            </div>
          ) : (
            items.map((it) => {
              const badge = statusBadge(it.status);
              const isSel = selected?.id === it.id;
              return (
                <div
                  key={it.id}
                  onClick={() => handleSelectItem(it)}
                  style={{
                    backgroundColor: isSel ? '#f5f3ff' : '#ffffff',
                    border: isSel ? '1.5px solid #7c3aed' : '1px solid #e2e8f0',
                    borderRadius: '12px',
                    padding: '14px 16px',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '5px' }}>
                    <span style={{ fontSize: '11px', fontWeight: 800, padding: '2px 8px', borderRadius: '999px', backgroundColor: badge.bg, color: badge.color, border: `1px solid ${badge.border}` }}>
                      {badge.label}
                    </span>
                    <span style={{ fontSize: '11px', color: '#64748b', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Clock size={11} />
                      {new Date(it.created_at).toLocaleString('th-TH', { hour12: false })}
                    </span>
                  </div>
                  <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a' }}>{it.title}</div>
                  <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '4px' }}>
                    Agent: <strong>{it.agent_name || it.agent_id}</strong> • ความละเอียดอ่อน: <strong>{it.sensitivity_level}</strong>
                    {it.reviewer_name ? ` • ผู้ตรวจ: ${it.reviewer_name}` : ''}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Review Drawer Card */}
        {selected && (
          <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #c4b5fd', borderRadius: '14px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div>
              <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>{selected.title}</div>
              <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '3px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <span>ID: <code>{selected.id}</code></span>
                {selected.trace_id && (
                  <span><GitBranch size={11} style={{ verticalAlign: 'middle' }} /> <code>{selected.trace_id}</code></span>
                )}
              </div>
            </div>

            {/* Explainability & Sources */}
            <div style={{ backgroundColor: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: '10px', padding: '12px' }}>
              <div style={{ fontSize: '12px', fontWeight: 800, color: '#0369a1', marginBottom: '4px' }}>เหตุผลการวิเคราะห์จาก AI (Explainability):</div>
              <div style={{ fontSize: '12px', color: '#0f172a', whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>
                {selected.reasoning_summary || 'ไม่มีคำอธิบายเพิ่มเติม'}
              </div>
              {selected.dataSources.length > 0 && (
                <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginTop: '8px' }}>
                  {selected.dataSources.map((s, idx) => (
                    <span key={idx} style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '999px', backgroundColor: '#ffffff', border: '1px solid #7dd3fc', color: '#0c4a6e', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Database size={10} />
                      {s.label || s.table || s.url}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Editable AI Output */}
            <div>
              <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>
                ผลลัพธ์จาก AI (เจ้าหน้าที่สามารถแก้ไขข้อความให้ถูกต้องก่อนกด "แก้ไขและอนุมัติ"):
              </label>
              <textarea
                rows={7}
                value={editedText}
                onChange={(e) => setEditedText(e.target.value)}
                style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '12.5px', lineHeight: 1.55 }}
              />
            </div>

            <div>
              <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>
                ความเห็น/หมายเหตุของเจ้าหน้าที่ผู้ตรวจสอบ (บันทึกใน Audit Log):
              </label>
              <input
                type="text"
                value={reviewerNotes}
                onChange={(e) => setReviewerNotes(e.target.value)}
                placeholder="เช่น ตรวจสอบตัวเลขและแหล่งอ้างอิงถูกต้อง อนุญาตเผยแพร่ได้..."
                style={{ width: '100%', boxSizing: 'border-box', padding: '8px 11px', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
              />
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', paddingTop: '6px', borderTop: '1px solid #f1f5f9' }}>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleDecision('approved')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '9px 16px', borderRadius: '9px', border: 'none', backgroundColor: '#059669', color: '#ffffff', fontSize: '12.5px', fontWeight: 700, cursor: 'pointer' }}
              >
                <CheckCircle2 size={15} />
                <span>อนุมัติเผยแพร่ทันที</span>
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleDecision('edited_and_approved')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '9px 16px', borderRadius: '9px', border: 'none', backgroundColor: '#2563eb', color: '#ffffff', fontSize: '12.5px', fontWeight: 700, cursor: 'pointer' }}
              >
                <Edit3 size={15} />
                <span>บันทึกฉบับแก้ไขและอนุมัติ</span>
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleDecision('rejected')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '9px 14px', borderRadius: '9px', border: '1px solid #fecaca', backgroundColor: '#fef2f2', color: '#dc2626', fontSize: '12.5px', fontWeight: 700, cursor: 'pointer' }}
              >
                <XCircle size={15} />
                <span>ตีกลับ / ไม่อนุมัติ</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
