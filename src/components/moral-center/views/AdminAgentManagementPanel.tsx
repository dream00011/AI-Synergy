import React, { useState, useEffect, useCallback } from 'react';
import {
  Bot,
  Plus,
  Play,
  Save,
  Trash2,
  ShieldCheck,
  Wrench,
  CheckCircle2,
  Clock,
  GitBranch,
  Database,
  AlertTriangle
} from 'lucide-react';
import {
  fetchAiAgents,
  saveAiAgent,
  deleteAiAgent,
  runAiAgent,
  runScheduledAutonomousAgents,
  type AiAgentConfig,
  type AgentToolCatalogItem,
  type AgentRunResult,
  type ModelTier
} from '../../../services/aiGovernanceService';

const DATASET_OPTIONS = [
  { id: '*', label: 'ทุกชุดข้อมูล (All MDC Datasets)' },
  { id: 'datasets_summary', label: 'คลังข้อมูลกลาง (central_dataset_pool)' },
  { id: 'synergy_dimensions', label: 'มิติการเชื่อมโยง Synergy' },
  { id: 'hackathon_projects', label: 'โครงการ Hackathon 4 ภาค' },
  { id: 'nlp_signals_summary', label: 'สัญญาณสังคม NLP & ข้อร้องเรียน' }
];

export const AdminAgentManagementPanel: React.FC<{ onHitlQueued?: () => void }> = ({ onHitlQueued }) => {
  const [agents, setAgents] = useState<AiAgentConfig[]>([]);
  const [toolCatalog, setToolCatalog] = useState<AgentToolCatalogItem[]>([]);
  const [recentRuns, setRecentRuns] = useState<Array<Record<string, unknown>>>([]);
  const [runningAutonomous, setRunningAutonomous] = useState(false);
  const [autonomousFeedback, setAutonomousFeedback] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string>('');
  const [draft, setDraft] = useState<Partial<AiAgentConfig> | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Playground execution state
  const [goalPrompt, setGoalPrompt] = useState(
    'วิเคราะห์ภาพรวมความสัมพันธ์ระหว่างดัชนีคุณธรรมกับสัญญาณสังคมความรุนแรงสูง พร้อมเสนอข้อเสนอแนะเชิงนโยบาย 3 ข้อ'
  );
  const [running, setRunning] = useState(false);
  const [lastRun, setLastRun] = useState<AgentRunResult | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const res = await fetchAiAgents();
      setAgents(res.agents);
      setToolCatalog(res.toolCatalog);
      setRecentRuns(res.recentRuns || []);
      if (res.agents.length > 0 && !selectedId) {
        setSelectedId(res.agents[0].id);
        setDraft(res.agents[0]);
      }
    } catch {}
  }, [selectedId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSelectAgent = (a: AiAgentConfig) => {
    setSelectedId(a.id);
    setDraft({ ...a });
    setFeedback(null);
    setLastRun(null);
    setRunError(null);
  };

  const handleNewAgent = () => {
    const fresh: Partial<AiAgentConfig> = {
      id: `agent_custom_${Date.now().toString(36)}`,
      name: 'ตัวแทน AI วิเคราะห์เฉพาะกิจ',
      roleTitle: 'Custom MDC Policy Agent',
      description: 'ตัวแทน AI ที่ผู้ดูแลระบบสร้างขึ้นเพื่อปฏิบัติงานเฉพาะด้าน',
      systemPrompt: 'คุณคือตัวแทน AI ของศูนย์คุณธรรม (องค์การมหาชน) ตอบเป็นภาษาไทยที่สุภาพ แม่นยำ และระบุแหล่งข้อมูลประกอบเสมอ',
      modelTier: 'standard',
      allowedTools: ['query_mdc_database'],
      allowedDatasets: ['datasets_summary'],
      requireHitl: true,
      sensitivityLevel: 'high',
      scheduleCron: '',
      maxSteps: 4,
      isActive: true
    };
    setSelectedId(fresh.id || '');
    setDraft(fresh);
    setFeedback(null);
  };

  const toggleTool = (toolName: string) => {
    if (!draft) return;
    const cur = new Set(draft.allowedTools || []);
    if (cur.has(toolName)) cur.delete(toolName);
    else cur.add(toolName);
    setDraft({ ...draft, allowedTools: Array.from(cur) });
  };

  const toggleDataset = (dsId: string) => {
    if (!draft) return;
    if (dsId === '*') {
      setDraft({ ...draft, allowedDatasets: ['*'] });
      return;
    }
    const cur = new Set((draft.allowedDatasets || []).filter((d) => d !== '*'));
    if (cur.has(dsId)) cur.delete(dsId);
    else cur.add(dsId);
    setDraft({ ...draft, allowedDatasets: cur.size > 0 ? Array.from(cur) : ['*'] });
  };

  const handleSave = async () => {
    if (!draft) return;
    setSaving(true);
    setFeedback(null);
    try {
      const saved = await saveAiAgent(draft);
      await loadData();
      setSelectedId(saved.id);
      setDraft(saved);
      setFeedback(`บันทึก Agent "${saved.name}" เรียบร้อยแล้ว`);
    } catch (err: unknown) {
      setFeedback(`เกิดข้อผิดพลาด: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!draft?.id) return;
    if (!window.confirm(`ยืนยันการลบ AI Agent "${draft.name}"?`)) return;
    await deleteAiAgent(draft.id);
    setSelectedId('');
    setDraft(null);
    await loadData();
  };

  const handleRunAutonomousCycle = async () => {
    setRunningAutonomous(true);
    setAutonomousFeedback(null);
    try {
      const res = await runScheduledAutonomousAgents();
      setAutonomousFeedback(`รันรอบ Autonomous อัตโนมัติสำเร็จ ${res.executed} ตัวแทน (ส่งรายการที่ต้องอนุมัติเข้าคิว HITL แล้ว)`);
      await loadData();
      onHitlQueued?.();
    } catch (err: unknown) {
      setAutonomousFeedback(`เกิดข้อผิดพลาด: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setRunningAutonomous(false);
    }
  };

  const handleRunPlayground = async () => {
    if (!draft?.id || !goalPrompt.trim()) return;
    setRunning(true);
    setRunError(null);
    setLastRun(null);
    try {
      const res = await runAiAgent(draft.id, goalPrompt.trim());
      setLastRun(res);
      await loadData();
      if (res.status === 'pending_approval' && onHitlQueued) {
        onHitlQueued();
      }
    } catch (err: unknown) {
      setRunError(err instanceof Error ? err.message : 'สั่งรัน Agent ไม่สำเร็จ');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', fontFamily: "'Kanit', sans-serif" }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 320px) 1fr', gap: '16px', alignItems: 'start' }}>
        {/* Left: Agent Roster */}
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Bot size={17} color="#7c3aed" />
              <span>ตัวแทน AI ({agents.length})</span>
            </div>
            <button
              type="button"
              onClick={handleNewAgent}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '5px 10px',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: '#7c3aed',
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <Plus size={13} />
              <span>สร้าง Agent</span>
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {agents.map((a) => {
              const active = selectedId === a.id;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => handleSelectAgent(a)}
                  style={{
                    textAlign: 'left',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    border: active ? '1.5px solid #7c3aed' : '1px solid #e2e8f0',
                    backgroundColor: active ? '#f5f3ff' : '#f8fafc',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>{a.name}</span>
                    <span style={{ fontSize: '10px', fontWeight: 700, padding: '1px 6px', borderRadius: '999px', backgroundColor: a.isActive ? '#ecfdf5' : '#f1f5f9', color: a.isActive ? '#059669' : '#64748b' }}>
                      {a.isActive ? 'ON' : 'OFF'}
                    </span>
                  </div>
                  <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>{a.roleTitle}</div>
                  <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginTop: '6px' }}>
                    <span style={{ fontSize: '10px', padding: '1px 6px', borderRadius: '6px', backgroundColor: '#eff6ff', color: '#1d4ed8', fontWeight: 700 }}>
                      {a.modelTier}
                    </span>
                    <span style={{ fontSize: '10px', padding: '1px 6px', borderRadius: '6px', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', color: '#475569' }}>
                      {a.allowedTools.length} tools
                    </span>
                    {a.requireHitl && (
                      <span style={{ fontSize: '10px', padding: '1px 6px', borderRadius: '6px', backgroundColor: '#fffbeb', color: '#b45309', fontWeight: 700 }}>
                        HITL Gate
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Agent Config Form & Live Playground */}
        {draft && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
                <div>
                  <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>ตั้งค่าบทบาท สิทธิ์เครื่องมือ และขอบเขตข้อมูล (TOR 4.5.14 & 4.5.17)</div>
                  <div style={{ fontSize: '11.5px', color: '#64748b', fontFamily: 'monospace' }}>Agent ID: {draft.id}</div>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => void handleDelete()}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '7px 12px', borderRadius: '8px', border: '1px solid #fecaca', backgroundColor: '#fef2f2', color: '#dc2626', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                  >
                    <Trash2 size={13} />
                    <span>ลบ</span>
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSave()}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '7px 16px', borderRadius: '8px', border: 'none', backgroundColor: '#4f46e5', color: '#ffffff', fontSize: '12.5px', fontWeight: 700, cursor: 'pointer' }}
                  >
                    <Save size={14} />
                    <span>{saving ? 'กำลังบันทึก...' : 'บันทึก Agent'}</span>
                  </button>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '12px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>ชื่อตัวแทน AI</label>
                  <input value={draft.name || ''} onChange={(e) => setDraft({ ...draft, name: e.target.value })} style={{ width: '100%', boxSizing: 'border-box', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }} />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>บทบาท (Role Title)</label>
                  <input value={draft.roleTitle || ''} onChange={(e) => setDraft({ ...draft, roleTitle: e.target.value })} style={{ width: '100%', boxSizing: 'border-box', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }} />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>ระดับ Model Routing</label>
                  <select
                    value={draft.modelTier || 'standard'}
                    onChange={(e) => setDraft({ ...draft, modelTier: e.target.value as ModelTier })}
                    style={{ width: '100%', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', backgroundColor: '#fff' }}
                  >
                    <option value="fast">Fast (ประหยัด Token / งานจำแนก NLP)</option>
                    <option value="standard">Standard (สมดุล / งานวิเคราะห์ทั่วไป)</option>
                    <option value="reasoning">Reasoning (เชิงลึก / งานนโยบาย A1)</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>ตารางรันอัตโนมัติ (Schedule Cron — เว้นว่างได้)</label>
                  <input value={draft.scheduleCron || ''} onChange={(e) => setDraft({ ...draft, scheduleCron: e.target.value })} placeholder="เช่น 0 7 * * 1 (ทุกวันจันทร์ 07:00)" style={{ width: '100%', boxSizing: 'border-box', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontFamily: 'monospace', fontSize: '12.5px' }} />
                </div>
              </div>

              <div style={{ marginBottom: '12px' }}>
                <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>คำสั่งควบคุมพฤติกรรม (System Prompt / Instructions)</label>
                <textarea
                  rows={4}
                  value={draft.systemPrompt || ''}
                  onChange={(e) => setDraft({ ...draft, systemPrompt: e.target.value })}
                  style={{ width: '100%', boxSizing: 'border-box', marginTop: '4px', padding: '9px 11px', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '12.5px', lineHeight: 1.5 }}
                />
              </div>

              {/* Allowed Tools */}
              <div style={{ marginBottom: '12px' }}>
                <div style={{ fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <Wrench size={13} color="#7c3aed" />
                  <span>เครื่องมือที่อนุญาตให้ Agent เรียกใช้ (Function Calling Tools — TOR 4.5.14):</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '6px' }}>
                  {toolCatalog.map((t) => {
                    const checked = (draft.allowedTools || []).includes(t.name);
                    return (
                      <label key={t.name} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', padding: '8px 10px', borderRadius: '9px', border: checked ? '1px solid #c4b5fd' : '1px solid #e2e8f0', backgroundColor: checked ? '#faf5ff' : '#f8fafc', cursor: 'pointer' }}>
                        <input type="checkbox" checked={checked} onChange={() => toggleTool(t.name)} style={{ marginTop: '2px' }} />
                        <div>
                          <div style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a' }}>{t.label}</div>
                          <div style={{ fontSize: '10.5px', color: '#64748b', fontFamily: 'monospace' }}>{t.name}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Allowed Data Scope + HITL Toggle */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <Database size={13} color="#0284c7" />
                    <span>ขอบเขตสิทธิ์เข้าถึงชุดข้อมูล (Data Scope):</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    {DATASET_OPTIONS.map((ds) => (
                      <label key={ds.id} style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '12px', color: '#334155', cursor: 'pointer' }}>
                        <input type="checkbox" checked={(draft.allowedDatasets || []).includes(ds.id)} onChange={() => toggleDataset(ds.id)} />
                        <span>{ds.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', justifyContent: 'center' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 12px', borderRadius: '10px', backgroundColor: '#fffbeb', border: '1px solid #fde68a', cursor: 'pointer' }}>
                    <input type="checkbox" checked={Boolean(draft.requireHitl)} onChange={(e) => setDraft({ ...draft, requireHitl: e.target.checked })} />
                    <div>
                      <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#92400e' }}>บังคับส่งเข้าคิวอนุมัติ HITL (Pending Approval)</div>
                      <div style={{ fontSize: '11px', color: '#b45309' }}>เจ้าหน้าที่ต้องตรวจสอบ/อนุมัติก่อนเผยแพร่ (TOR 4.5.6 & 4.5.16)</div>
                    </div>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 12px', borderRadius: '10px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', cursor: 'pointer' }}>
                    <input type="checkbox" checked={draft.isActive !== false} onChange={(e) => setDraft({ ...draft, isActive: e.target.checked })} />
                    <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a' }}>เปิดใช้งาน Agent นี้ (Active)</span>
                  </label>
                </div>
              </div>

              {feedback && (
                <div style={{ marginTop: '10px', fontSize: '12.5px', fontWeight: 700, color: '#047857', display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <CheckCircle2 size={15} />
                  <span>{feedback}</span>
                </div>
              )}
            </div>

            {/* Live Autonomous Agent Playground */}
            <div style={{ backgroundColor: '#ffffff', border: '1px solid #ddd6fe', borderRadius: '14px', padding: '18px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
                <div style={{ fontSize: '14px', fontWeight: 800, color: '#5b21b6', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Play size={15} />
                  <span>ทดสอบสั่งงาน Agentic AI แบบ Multi-Step (Planning → Tool Calling → Reasoning → HITL)</span>
                </div>
                <button
                  type="button"
                  disabled={runningAutonomous}
                  onClick={() => void handleRunAutonomousCycle()}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 12px', borderRadius: '8px', border: '1px solid #c4b5fd', backgroundColor: '#f5f3ff', color: '#6d28d9', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                >
                  <Clock size={13} />
                  <span>{runningAutonomous ? 'กำลังรันรอบอัตโนมัติ...' : 'รันรอบ Autonomous ตามตารางทันที'}</span>
                </button>
              </div>
              {autonomousFeedback && (
                <div style={{ marginBottom: '10px', padding: '8px 11px', borderRadius: '8px', backgroundColor: '#ecfdf5', border: '1px solid #a7f3d0', color: '#047857', fontSize: '12px', fontWeight: 700 }}>
                  {autonomousFeedback}
                </div>
              )}
              <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
                <input
                  type="text"
                  value={goalPrompt}
                  onChange={(e) => setGoalPrompt(e.target.value)}
                  placeholder="ระบุเป้าหมายที่ต้องการให้ Agent วางแผนและเรียกเครื่องมือดำเนินการ..."
                  style={{ flex: 1, padding: '9px 12px', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '13px' }}
                />
                <button
                  type="button"
                  disabled={running}
                  onClick={() => void handleRunPlayground()}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '9px 18px',
                    borderRadius: '9px',
                    border: 'none',
                    backgroundColor: '#7c3aed',
                    color: '#ffffff',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  <Play size={14} />
                  <span>{running ? 'กำลังวางแผนและรัน...' : 'สั่งรัน Agent'}</span>
                </button>
              </div>

              {runError && (
                <div style={{ padding: '10px 12px', borderRadius: '9px', backgroundColor: '#fef2f2', color: '#dc2626', fontSize: '12.5px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <AlertTriangle size={15} />
                  <span>{runError}</span>
                </div>
              )}

              {lastRun && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', fontWeight: 700 }}>
                      {lastRun.status === 'pending_approval' ? (
                        <span style={{ padding: '3px 10px', borderRadius: '999px', backgroundColor: '#fffbeb', color: '#b45309', border: '1px solid #fde68a', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <Clock size={12} /> ส่งเข้าคิว HITL รออนุมัติ ({lastRun.hitlItemId})
                        </span>
                      ) : (
                        <span style={{ padding: '3px 10px', borderRadius: '999px', backgroundColor: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <ShieldCheck size={12} /> ดำเนินการสำเร็จ
                        </span>
                      )}
                      <span style={{ fontFamily: 'monospace', fontSize: '11.5px', color: '#4338ca' }}>
                        <GitBranch size={11} style={{ verticalAlign: 'middle' }} /> {lastRun.traceId}
                      </span>
                    </span>
                    <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                      {lastRun.durationMs} ms • Model: <strong>{lastRun.output.modelUsed}</strong>
                    </span>
                  </div>

                  {/* Reasoning Steps */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <div style={{ fontSize: '12px', fontWeight: 700, color: '#0369a1' }}>ขั้นตอนการวางแผน เรียกเครื่องมือ และเหตุผล (Explainability):</div>
                    {lastRun.reasoningSteps.map((st, idx) => (
                      <div key={idx} style={{ fontSize: '12px', padding: '6px 9px', borderRadius: '7px', backgroundColor: '#ffffff', border: '1px solid #e2e8f0' }}>
                        <strong style={{ color: '#4f46e5' }}>#{st.step} [{st.phase}]: </strong>
                        <span>{st.detail}</span>
                      </div>
                    ))}
                  </div>

                  {/* Output */}
                  <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '9px', padding: '12px', whiteSpace: 'pre-wrap', fontSize: '12.5px', lineHeight: 1.6, color: '#0f172a' }}>
                    {lastRun.output.text}
                  </div>
                </div>
              )}

              {recentRuns.length > 0 && (
                <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid #f1f5f9' }}>
                  <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#334155', marginBottom: '8px' }}>
                    ประวัติการรัน Agentic AI ล่าสุด ({recentRuns.length} รอบ)
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {recentRuns.slice(0, 6).map((r, idx) => (
                      <div key={String(r.id || idx)} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', padding: '7px 10px', borderRadius: '8px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', fontSize: '11.5px', flexWrap: 'wrap' }}>
                        <span>
                          <strong style={{ color: '#4f46e5' }}>{String(r.agent_name || r.agent_id)}</strong>
                          <span style={{ color: '#64748b', marginLeft: '6px' }}>[{String(r.trigger_type || 'manual')}]</span>
                          <span style={{ color: '#334155', marginLeft: '6px' }}>{String(r.goal_prompt || '').slice(0, 65)}</span>
                        </span>
                        <span style={{ display: 'inline-flex', gap: '8px', color: '#475569', fontFamily: 'monospace' }}>
                          <strong>{String(r.status || '')}</strong>
                          <span>{Number(r.duration_ms || 0)}ms</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
