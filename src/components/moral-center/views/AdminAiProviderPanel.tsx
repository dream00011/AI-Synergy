import React, { useState, useEffect } from 'react';
import { ShieldCheck, Server, Save, CheckCircle2, AlertTriangle, Layers, Lock, ExternalLink } from 'lucide-react';
import {
  fetchAiProviderConfig,
  saveAiProviderConfig,
  testAiProviderConnection,
  type AiProviderConfig,
  type AiProviderId
} from '../../../services/aiGovernanceService';

export const AdminAiProviderPanel: React.FC = () => {
  const [cfg, setCfg] = useState<AiProviderConfig | null>(null);
  const [activeProvider, setActiveProvider] = useState<AiProviderId>('openrouter');
  const [baseUrl, setBaseUrl] = useState('');
  const [apiKeysInput, setApiKeysInput] = useState('');
  const [azureDeployment, setAzureDeployment] = useState('');
  const [fastModel, setFastModel] = useState('google/gemini-2.0-flash-001');
  const [standardModel, setStandardModel] = useState('openai/gpt-4o-mini');
  const [reasoningModel, setReasoningModel] = useState('anthropic/claude-3.5-sonnet');
  const [enforceNoTraining, setEnforceNoTraining] = useState(true);
  const [zdrEnabled, setZdrEnabled] = useState(true);
  const [cacheEnabled, setCacheEnabled] = useState(true);
  const [cacheTtlSeconds, setCacheTtlSeconds] = useState(3600);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    void fetchAiProviderConfig()
      .then((c) => {
        setCfg(c);
        setActiveProvider(c.activeProvider);
        setBaseUrl(c.baseUrl);
        setAzureDeployment(c.azureDeployment || '');
        setFastModel(c.fastModel);
        setStandardModel(c.standardModel);
        setReasoningModel(c.reasoningModel);
        setEnforceNoTraining(c.enforceNoTraining);
        setZdrEnabled(c.zdrEnabled);
        setCacheEnabled(c.cacheEnabled);
        setCacheTtlSeconds(c.cacheTtlSeconds);
      })
      .catch(() => {});
  }, []);

  const handleSelectProvider = (pid: AiProviderId) => {
    setActiveProvider(pid);
    if (cfg?.presets?.[pid]?.baseUrl) {
      setBaseUrl(cfg.presets[pid].baseUrl);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const updated = await saveAiProviderConfig({
        activeProvider,
        baseUrl,
        ...(apiKeysInput.trim() ? { apiKeysPool: apiKeysInput.trim() } : {}),
        azureDeployment,
        fastModel,
        standardModel,
        reasoningModel,
        enforceNoTraining,
        zdrEnabled,
        cacheEnabled,
        cacheTtlSeconds
      });
      setCfg(updated);
      setApiKeysInput('');
      setFeedback({ ok: true, msg: 'บันทึกการตั้งค่า AI Provider, Model Routing และนโยบาย No-Training เรียบร้อยแล้ว' });
    } catch (err: unknown) {
      setFeedback({ ok: false, msg: err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ' });
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setFeedback(null);
    try {
      const res = await testAiProviderConnection('fast');
      setFeedback({ ok: Boolean(res.ok), msg: res.message || (res.ok ? 'เชื่อมต่อสำเร็จ' : 'เชื่อมต่อไม่สำเร็จ') });
    } catch (err: unknown) {
      setFeedback({ ok: false, msg: err instanceof Error ? err.message : 'เชื่อมต่อไม่สำเร็จ' });
    } finally {
      setTesting(false);
    }
  };

  const preset = cfg?.presets?.[activeProvider];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', fontFamily: "'Kanit', sans-serif" }}>
      {/* Compliance Banner */}
      <div
        style={{
          background: 'linear-gradient(135deg, #ecfdf5 0%, #f0f9ff 100%)',
          border: '1px solid #a7f3d0',
          borderRadius: '14px',
          padding: '16px 18px',
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap'
        }}
      >
        <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
          <div style={{ width: 40, height: 40, borderRadius: '10px', backgroundColor: '#059669', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <ShieldCheck size={22} />
          </div>
          <div>
            <div style={{ fontSize: '15px', fontWeight: 800, color: '#065f46' }}>
              Multi-Provider AI Gateway (No Vendor Lock-in) & No-Training Enforcement (TOR 4.5.11 & 4.5.12)
            </div>
            <div style={{ fontSize: '12.5px', color: '#334155', marginTop: '3px', lineHeight: 1.5 }}>
              สลับผู้ให้บริการ Foundation Model ได้อิสระ (OpenRouter / OpenAI / Azure OpenAI / Google Gemini / Self-Hosted Ollama-vLLM)
              พร้อมบังคับพารามิเตอร์ <code>data_collection: "deny"</code> เพื่อห้ามนำข้อมูล ศคธ. ไปใช้ฝึกสอนโมเดล
            </div>
          </div>
        </div>
        {preset?.noTrainingPolicyUrl && (
          <a
            href={preset.noTrainingPolicyUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '7px 12px',
              borderRadius: '8px',
              backgroundColor: '#ffffff',
              border: '1px solid #a7f3d0',
              color: '#047857',
              fontSize: '12px',
              fontWeight: 700,
              textDecoration: 'none'
            }}
          >
            <span>ดู ToS / Privacy Policy</span>
            <ExternalLink size={13} />
          </a>
        )}
      </div>

      {/* Provider Selector Grid */}
      <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px' }}>
        <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '7px' }}>
          <Server size={16} color="#2563eb" />
          <span>1. เลือกผู้ให้บริการ AI หลัก (No Vendor Lock-in)</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px', marginBottom: '14px' }}>
          {(
            [
              ['openrouter', 'OpenRouter Multi-Model', 'รองรับ 200+ โมเดล + ZDR Header'],
              ['openai', 'OpenAI API Direct', 'GPT-4o / o3-mini (Zero-Training API)'],
              ['azure_openai', 'Azure OpenAI Service', 'องค์กรภาครัฐ + Data Residency'],
              ['google_gemini', 'Google Gemini API', 'Gemini 2.5 / 2.0 Flash (Paid ZDR)'],
              ['custom_openai_compatible', 'Self-Hosted (vLLM / Ollama)', 'On-Premise 100% / ThaiLLM']
            ] as Array<[AiProviderId, string, string]>
          ).map(([id, title, sub]) => {
            const active = activeProvider === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectProvider(id)}
                style={{
                  textAlign: 'left',
                  padding: '12px 14px',
                  borderRadius: '11px',
                  border: active ? '2px solid #2563eb' : '1px solid #e2e8f0',
                  backgroundColor: active ? '#eff6ff' : '#f8fafc',
                  cursor: 'pointer'
                }}
              >
                <div style={{ fontSize: '13px', fontWeight: 800, color: active ? '#1d4ed8' : '#0f172a' }}>{title}</div>
                <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>{sub}</div>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
              API Endpoint Base URL
            </label>
            <input
              type="text"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://openrouter.ai/api/v1/chat/completions"
              style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: '9px', border: '1px solid #cbd5e1', fontFamily: 'monospace', fontSize: '12.5px' }}
            />
          </div>

          {activeProvider === 'azure_openai' && (
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                Azure Deployment Name
              </label>
              <input
                type="text"
                value={azureDeployment}
                onChange={(e) => setAzureDeployment(e.target.value)}
                placeholder="gpt-4o-mini-prod"
                style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
              />
            </div>
          )}

          <div style={{ gridColumn: '1 / -1' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
              อัปเดต API Key Pool (ใส่หลายคีย์คั่นด้วยขึ้นบรรทัดใหม่ — ปัจจุบันมี {cfg?.keyCount ?? 0} คีย์ในระบบ)
            </label>
            <textarea
              rows={2}
              value={apiKeysInput}
              onChange={(e) => setApiKeysInput(e.target.value)}
              placeholder="เว้นว่างไว้หากต้องการคงคีย์เดิมในระบบ หรือวางคีย์ใหม่เพื่ออัปเดต..."
              style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: '9px', border: '1px solid #cbd5e1', fontFamily: 'monospace', fontSize: '12px' }}
            />
            {cfg && cfg.maskedKeys.length > 0 && (
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '6px' }}>
                {cfg.maskedKeys.map((k) => (
                  <span key={k.slot} style={{ fontSize: '11px', fontFamily: 'monospace', padding: '2px 8px', borderRadius: '999px', backgroundColor: '#f1f5f9', color: '#475569' }}>
                    Slot #{k.slot}: {k.masked}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 3-Tier Model Routing + No-Training + Cache */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '14px' }}>
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px' }}>
          <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '7px' }}>
            <Layers size={16} color="#7c3aed" />
            <span>2. Model Routing ตามความซับซ้อนของงาน (TOR 4.5.13)</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div>
              <label style={{ fontSize: '12px', fontWeight: 700, color: '#059669' }}>Tier 1: Fast Model (งานจำแนก NLP / สรุปสั้น / ต้นทุนต่ำ)</label>
              <input value={fastModel} onChange={(e) => setFastModel(e.target.value)} style={{ width: '100%', boxSizing: 'border-box', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontFamily: 'monospace', fontSize: '12.5px' }} />
            </div>
            <div>
              <label style={{ fontSize: '12px', fontWeight: 700, color: '#2563eb' }}>Tier 2: Standard Model (งานแดชบอร์ด / ประเมินโครงการ)</label>
              <input value={standardModel} onChange={(e) => setStandardModel(e.target.value)} style={{ width: '100%', boxSizing: 'border-box', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontFamily: 'monospace', fontSize: '12.5px' }} />
            </div>
            <div>
              <label style={{ fontSize: '12px', fontWeight: 700, color: '#7c3aed' }}>Tier 3: Reasoning Model (งาน Agentic AI / สังเคราะห์นโยบาย A1)</label>
              <input value={reasoningModel} onChange={(e) => setReasoningModel(e.target.value)} style={{ width: '100%', boxSizing: 'border-box', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontFamily: 'monospace', fontSize: '12.5px' }} />
            </div>
          </div>
        </div>

        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '12px' }}>
          <div>
            <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '7px' }}>
              <Lock size={16} color="#059669" />
              <span>3. ความเป็นส่วนตัว (No-Training) และ Response Caching</span>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '9px 10px', borderRadius: '9px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', marginBottom: '8px', cursor: 'pointer' }}>
              <input type="checkbox" checked={enforceNoTraining} onChange={(e) => setEnforceNoTraining(e.target.checked)} />
              <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a' }}>บังคับห้ามนำข้อมูลไปฝึกสอนโมเดล (data_collection: "deny")</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '9px 10px', borderRadius: '9px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', marginBottom: '8px', cursor: 'pointer' }}>
              <input type="checkbox" checked={zdrEnabled} onChange={(e) => setZdrEnabled(e.target.checked)} />
              <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a' }}>เปิด Zero Data Retention (ZDR) เมื่อผู้ให้บริการรองรับ</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '9px 10px', borderRadius: '9px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', cursor: 'pointer' }}>
              <input type="checkbox" checked={cacheEnabled} onChange={(e) => setCacheEnabled(e.target.checked)} />
              <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a' }}>เปิด AI Response Caching ลดการใช้ Token ซ้ำ</span>
            </label>
            {cacheEnabled && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '8px', fontSize: '12.5px' }}>
                <span style={{ color: '#475569' }}>อายุแคช (TTL):</span>
                <input
                  type="number"
                  min={60}
                  max={604800}
                  value={cacheTtlSeconds}
                  onChange={(e) => setCacheTtlSeconds(Number(e.target.value) || 3600)}
                  style={{ width: '96px', padding: '5px 8px', borderRadius: '7px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: 700 }}
                />
                <span style={{ color: '#64748b' }}>วินาที ({Math.round(cacheTtlSeconds / 60)} นาที)</span>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
            {feedback ? (
              <span style={{ fontSize: '12.5px', fontWeight: 600, color: feedback.ok ? '#047857' : '#dc2626', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                {feedback.ok ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
                {feedback.msg}
              </span>
            ) : <span />}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                disabled={testing}
                onClick={() => void handleTestConnection()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '10px 15px',
                  borderRadius: '10px',
                  border: '1px solid #a7f3d0',
                  backgroundColor: '#ecfdf5',
                  color: '#047857',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                <CheckCircle2 size={14} />
                <span>{testing ? 'กำลังทดสอบ...' : 'ทดสอบการเชื่อมต่อ Provider'}</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '10px 20px',
                  borderRadius: '10px',
                  border: 'none',
                  backgroundColor: '#2563eb',
                  color: '#ffffff',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                <Save size={15} />
                <span>{saving ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่า AI Gateway'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
