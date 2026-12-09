import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ScrollText,
  RefreshCw,
  Search,
  Filter,
  ShieldAlert,
  Sparkles,
  Server,
  Database,
  Shield,
  Bug,
  ClipboardList,
  Clock,
  Activity,
  Users,
  AlertTriangle,
  CheckCircle2,
  X,
  Copy,
  Check,
  SlidersHorizontal,
  Trash2,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  Cpu,
  FileJson,
  FileSpreadsheet,
  Radio
} from 'lucide-react';
import {
  fetchPlatformLogs,
  fetchPlatformLogStats,
  fetchPlatformLogTrace,
  fetchLogRetentionPolicies,
  updateLogRetentionPolicies,
  triggerLogRetentionCleanup,
  buildLogExportUrl,
  type LogCategory,
  type LogLevel,
  type PlatformLogRecord,
  type PlatformLogQueryFilters,
  type PlatformLogStatsResponse,
  type LogEngineHealth,
  type LogRetentionPolicyItem
} from '../../../services/platformLogService';

interface CategoryMeta {
  id: LogCategory;
  label: string;
  shortLabel: string;
  color: string;
  bg: string;
  border: string;
  description: string;
  icon: React.ReactNode;
}

const CATEGORY_META: Record<LogCategory, CategoryMeta> = {
  audit: {
    id: 'audit',
    label: 'Audit (กิจกรรมผู้ใช้)',
    shortLabel: 'Audit',
    color: '#2563eb',
    bg: '#eff6ff',
    border: '#bfdbfe',
    description: 'บันทึกการแก้ไขข้อมูล การสร้าง/ลบ และ Export ของผู้ใช้งาน',
    icon: <ClipboardList size={14} />
  },
  ai: {
    id: 'ai',
    label: 'AI / OpenRouter',
    shortLabel: 'AI / LLM',
    color: '#7c3aed',
    bg: '#f5f3ff',
    border: '#ddd6fe',
    description: 'ติดตาม Model, Key Pool Slot, 429 Failover, Token และ Latency',
    icon: <Sparkles size={14} />
  },
  system: {
    id: 'system',
    label: 'System / API',
    shortLabel: 'System',
    color: '#0284c7',
    bg: '#f0f9ff',
    border: '#bae6fd',
    description: 'คำขอ REST API, Latency, HTTP Status และข้อผิดพลาดของเซิร์ฟเวอร์',
    icon: <Server size={14} />
  },
  etl: {
    id: 'etl',
    label: 'ETL / Data Sync',
    shortLabel: 'ETL / Sync',
    color: '#059669',
    bg: '#ecfdf5',
    border: '#a7f3d0',
    description: 'การดึงข้อมูลอัตโนมัติ (API Sync), Cleansing และโหลดชุดข้อมูล',
    icon: <Database size={14} />
  },
  security: {
    id: 'security',
    label: 'Security (ความปลอดภัย)',
    shortLabel: 'Security',
    color: '#dc2626',
    bg: '#fef2f2',
    border: '#fecaca',
    description: 'การเข้าสู่ระบบ/ออกระบบ, รหัสผ่านผิด, สิทธิ์ RBAC และ API Key ถูกปฏิเสธ',
    icon: <Shield size={14} />
  },
  client: {
    id: 'client',
    label: 'Client Crash (ฝั่งเว็บ)',
    shortLabel: 'Client',
    color: '#d97706',
    bg: '#fffbeb',
    border: '#fde68a',
    description: 'ข้อผิดพลาด JavaScript, Promise Rejection และ React ErrorBoundary',
    icon: <Bug size={14} />
  }
};

const LEVEL_STYLE: Record<LogLevel, { color: string; bg: string; border: string }> = {
  DEBUG: { color: '#64748b', bg: '#f8fafc', border: '#e2e8f0' },
  INFO: { color: '#0369a1', bg: '#f0f9ff', border: '#bae6fd' },
  WARN: { color: '#b45309', bg: '#fffbeb', border: '#fde68a' },
  ERROR: { color: '#dc2626', bg: '#fef2f2', border: '#fecaca' },
  CRITICAL: { color: '#ffffff', bg: '#991b1b', border: '#7f1d1d' }
};

const TIME_RANGES: Array<{ value: NonNullable<PlatformLogQueryFilters['range']>; label: string }> = [
  { value: '15m', label: '15 นาที' },
  { value: '1h', label: '1 ชม.' },
  { value: '24h', label: '24 ชม.' },
  { value: '7d', label: '7 วัน' },
  { value: '30d', label: '30 วัน' },
  { value: 'all', label: 'ทั้งหมด' }
];

function formatThaiDateTime(iso: string): string {
  if (!iso) return '-';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('th-TH', {
      day: '2-digit',
      month: 'short',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });
  } catch {
    return iso;
  }
}

function prettyJson(raw: string): string {
  if (!raw) return '{}';
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

export const AdminSystemLogsView: React.FC = () => {
  // Filter state
  const [category, setCategory] = useState<LogCategory | 'all'>('all');
  const [level, setLevel] = useState<LogLevel | 'ALL'>('ALL');
  const [range, setRange] = useState<NonNullable<PlatformLogQueryFilters['range']>>('24h');
  const [actorInput, setActorInput] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedActor, setDebouncedActor] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  // Live refresh
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<string>('');

  // Data state
  const [logs, setLogs] = useState<PlatformLogRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [stats, setStats] = useState<PlatformLogStatsResponse | null>(null);
  const [engineHealth, setEngineHealth] = useState<LogEngineHealth | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Slide-over detail & trace drawer
  const [selectedLog, setSelectedLog] = useState<PlatformLogRecord | null>(null);
  const [drawerTab, setDrawerTab] = useState<'detail' | 'trace'>('detail');
  const [traceEvents, setTraceEvents] = useState<PlatformLogRecord[]>([]);
  const [traceLoading, setTraceLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Retention policy modal
  const [isRetentionOpen, setIsRetentionOpen] = useState(false);
  const [retentionPolicies, setRetentionPolicies] = useState<LogRetentionPolicyItem[]>([]);
  const [retentionDraft, setRetentionDraft] = useState<Record<LogCategory, number>>({
    security: 365,
    audit: 365,
    ai: 180,
    etl: 180,
    system: 90,
    client: 90
  });
  const [retentionSaving, setRetentionSaving] = useState(false);
  const [cleanupFeedback, setCleanupFeedback] = useState<string | null>(null);

  // Debounce text filters
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedActor(actorInput.trim());
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 320);
    return () => clearTimeout(t);
  }, [actorInput, searchInput]);

  const currentFilters = useMemo<PlatformLogQueryFilters>(
    () => ({
      category,
      level,
      range,
      actor: debouncedActor,
      search: debouncedSearch,
      page,
      pageSize
    }),
    [category, level, range, debouncedActor, debouncedSearch, page, pageSize]
  );

  const loadAll = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setErrorMsg(null);
      try {
        const [logsRes, statsRes] = await Promise.all([
          fetchPlatformLogs(currentFilters),
          fetchPlatformLogStats(range, 'all')
        ]);
        setLogs(logsRes.items || []);
        setTotal(logsRes.total || 0);
        setTotalPages(logsRes.totalPages || 1);
        setEngineHealth(logsRes.engineHealth || statsRes.engineHealth || null);
        setStats(statsRes);
        setLastUpdated(new Date().toLocaleTimeString('th-TH', { hour12: false }));
      } catch (err: unknown) {
        setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูล Log ได้');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [currentFilters, range]
  );

  useEffect(() => {
    void loadAll(false);
  }, [loadAll]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = setInterval(() => {
      void loadAll(true);
    }, 10000);
    return () => clearInterval(id);
  }, [autoRefresh, loadAll]);

  const openLogDrawer = async (record: PlatformLogRecord, initialTab: 'detail' | 'trace' = 'detail') => {
    setSelectedLog(record);
    setDrawerTab(initialTab);
    setTraceEvents([]);
    if (record.trace_id) {
      setTraceLoading(true);
      try {
        const res = await fetchPlatformLogTrace(record.trace_id);
        setTraceEvents(res.items || []);
      } catch {
        setTraceEvents([record]);
      } finally {
        setTraceLoading(false);
      }
    }
  };

  const openRetentionModal = async () => {
    setIsRetentionOpen(true);
    setCleanupFeedback(null);
    try {
      const res = await fetchLogRetentionPolicies();
      setRetentionPolicies(res.policies || []);
      const nextDraft = { ...retentionDraft };
      for (const p of res.policies || []) {
        nextDraft[p.category] = p.retentionDays;
      }
      setRetentionDraft(nextDraft);
    } catch {}
  };

  const handleSaveRetention = async () => {
    setRetentionSaving(true);
    setCleanupFeedback(null);
    try {
      const res = await updateLogRetentionPolicies(retentionDraft);
      setRetentionPolicies(res.policies || []);
      setCleanupFeedback('บันทึกนโยบายเก็บรักษา Log สำเร็จเรียบร้อย');
      void loadAll(true);
    } catch (err: unknown) {
      setCleanupFeedback(`เกิดข้อผิดพลาด: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setRetentionSaving(false);
    }
  };

  const handleRunCleanup = async (dryRun: boolean) => {
    setRetentionSaving(true);
    setCleanupFeedback(null);
    try {
      const res = await triggerLogRetentionCleanup(dryRun);
      if (dryRun) {
        setCleanupFeedback(`ผลการตรวจสอบ (Dry Run): พบรายการที่หมดอายุพร้อมลบจำนวน ${res.totalDeleted.toLocaleString()} รายการ`);
      } else {
        setCleanupFeedback(`ล้างข้อมูล Log ที่หมดอายุสำเร็จ (ลบออก ${res.totalDeleted.toLocaleString()} รายการ)`);
        const refreshed = await fetchLogRetentionPolicies();
        setRetentionPolicies(refreshed.policies || []);
        void loadAll(true);
      }
    } catch (err: unknown) {
      setCleanupFeedback(`เกิดข้อผิดพลาด: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setRetentionSaving(false);
    }
  };

  const handleCopy = (text: string) => {
    if (!text) return;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(text);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleResetFilters = () => {
    setCategory('all');
    setLevel('ALL');
    setRange('24h');
    setActorInput('');
    setSearchInput('');
    setDebouncedActor('');
    setDebouncedSearch('');
    setPage(1);
  };

  const kpis = stats?.kpis;

  return (
    <div
      style={{
        padding: '24px 28px 48px',
        maxWidth: '1520px',
        margin: '0 auto',
        fontFamily: "'Kanit', 'Prompt', sans-serif",
        color: '#0f172a'
      }}
    >
      {/* =====================================================================
          HEADER & GLOBAL CONTROLS
          ===================================================================== */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
          marginBottom: '20px',
          background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
          border: '1px solid #e2e8f0',
          borderRadius: '16px',
          padding: '20px 24px',
          boxShadow: '0 4px 18px rgba(15, 23, 42, 0.04)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '14px',
              background: 'linear-gradient(135deg, #7c3aed 0%, #4f46e5 100%)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 8px 18px rgba(124, 58, 237, 0.28)',
              flexShrink: 0
            }}
          >
            <ScrollText size={24} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h1 style={{ margin: 0, fontSize: '21px', fontWeight: 800, color: '#0f172a' }}>
                Platform Log & Audit Center
              </h1>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  padding: '3px 9px',
                  borderRadius: '999px',
                  backgroundColor: '#f5f3ff',
                  color: '#6d28d9',
                  border: '1px solid #ddd6fe'
                }}
              >
                Admin Observability
              </span>
              {engineHealth && (
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 600,
                    padding: '3px 9px',
                    borderRadius: '999px',
                    backgroundColor: '#ecfdf5',
                    color: '#047857',
                    border: '1px solid #a7f3d0',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px'
                  }}
                >
                  <Cpu size={12} />
                  {engineHealth.storageEngine.toUpperCase()} • Queue {engineHealth.queueDepth}/{engineHealth.maxQueueSize}
                </span>
              )}
            </div>
            <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>
              ระบบติดตามการทำงานย้อนกลับ (Traceability) ครอบคลุม Audit • AI OpenRouter Key Pool • System API • ETL Sync • Security • Client Crash
              {lastUpdated ? ` • อัปเดตล่าสุด ${lastUpdated}` : ''}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 13px',
              borderRadius: '10px',
              border: autoRefresh ? '1px solid #86efac' : '1px solid #cbd5e1',
              backgroundColor: autoRefresh ? '#f0fdf4' : '#ffffff',
              color: autoRefresh ? '#15803d' : '#475569',
              fontSize: '12.5px',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <Radio size={14} />
            <span>{autoRefresh ? 'Live 10s: เปิด' : 'Live 10s: ปิด'}</span>
          </button>

          <button
            type="button"
            onClick={() => void loadAll(false)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 13px',
              borderRadius: '10px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              color: '#0f172a',
              fontSize: '12.5px',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>รีเฟรช</span>
          </button>

          <a
            href={buildLogExportUrl('csv', currentFilters)}
            download
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 13px',
              borderRadius: '10px',
              border: '1px solid #a7f3d0',
              backgroundColor: '#ecfdf5',
              color: '#047857',
              fontSize: '12.5px',
              fontWeight: 700,
              textDecoration: 'none'
            }}
          >
            <FileSpreadsheet size={14} />
            <span>Export CSV</span>
          </a>

          <a
            href={buildLogExportUrl('json', currentFilters)}
            download
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 13px',
              borderRadius: '10px',
              border: '1px solid #bfdbfe',
              backgroundColor: '#eff6ff',
              color: '#1d4ed8',
              fontSize: '12.5px',
              fontWeight: 700,
              textDecoration: 'none'
            }}
          >
            <FileJson size={14} />
            <span>Export JSON</span>
          </a>

          <button
            type="button"
            onClick={() => void openRetentionModal()}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 13px',
              borderRadius: '10px',
              border: '1px solid #ddd6fe',
              backgroundColor: '#f5f3ff',
              color: '#6d28d9',
              fontSize: '12.5px',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <SlidersHorizontal size={14} />
            <span>Retention</span>
          </button>
        </div>
      </div>

      {/* =====================================================================
          5 KPI SUMMARY CARDS
          ===================================================================== */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: '14px',
          marginBottom: '18px'
        }}
      >
        {/* KPI 1: Total Events */}
        <div
          style={{
            backgroundColor: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '14px',
            padding: '16px 18px',
            boxShadow: '0 2px 10px rgba(15, 23, 42, 0.03)'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '12.5px', fontWeight: 600, color: '#64748b' }}>เหตุการณ์ทั้งหมด ({range})</span>
            <Activity size={16} color="#2563eb" />
          </div>
          <div style={{ fontSize: '26px', fontWeight: 800, color: '#0f172a', lineHeight: 1.1 }}>
            {(kpis?.totalEvents ?? 0).toLocaleString()}
          </div>
          <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '6px' }}>
            บันทึกสะสมแล้ว {(engineHealth?.totalFlushed ?? 0).toLocaleString()} รายการ
          </div>
        </div>

        {/* KPI 2: Errors & Critical */}
        <div
          style={{
            backgroundColor: (kpis?.errorCount ?? 0) > 0 ? '#fef2f2' : '#ffffff',
            border: (kpis?.errorCount ?? 0) > 0 ? '1px solid #fecaca' : '1px solid #e2e8f0',
            borderRadius: '14px',
            padding: '16px 18px',
            boxShadow: '0 2px 10px rgba(15, 23, 42, 0.03)'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '12.5px', fontWeight: 600, color: '#64748b' }}>Errors & Critical</span>
            <ShieldAlert size={16} color="#dc2626" />
          </div>
          <div style={{ fontSize: '26px', fontWeight: 800, color: (kpis?.errorCount ?? 0) > 0 ? '#dc2626' : '#0f172a', lineHeight: 1.1 }}>
            {(kpis?.errorCount ?? 0).toLocaleString()}
          </div>
          <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '6px' }}>
            Critical: <strong>{kpis?.criticalCount ?? 0}</strong> • Warn: <strong>{kpis?.warnCount ?? 0}</strong>
          </div>
        </div>

        {/* KPI 3: Avg / P95 Latency */}
        <div
          style={{
            backgroundColor: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '14px',
            padding: '16px 18px',
            boxShadow: '0 2px 10px rgba(15, 23, 42, 0.03)'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '12.5px', fontWeight: 600, color: '#64748b' }}>Avg API Latency</span>
            <Clock size={16} color="#0284c7" />
          </div>
          <div style={{ fontSize: '26px', fontWeight: 800, color: '#0f172a', lineHeight: 1.1 }}>
            {(kpis?.avgLatencyMs ?? 0).toLocaleString()} <span style={{ fontSize: '13px', fontWeight: 600, color: '#64748b' }}>ms</span>
          </div>
          <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '6px' }}>
            P95 Latency: <strong>{(kpis?.p95LatencyMs ?? 0).toLocaleString()} ms</strong>
          </div>
        </div>

        {/* KPI 4: AI OpenRouter Health */}
        <div
          style={{
            backgroundColor: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '14px',
            padding: '16px 18px',
            boxShadow: '0 2px 10px rgba(15, 23, 42, 0.03)'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '12.5px', fontWeight: 600, color: '#64748b' }}>AI OpenRouter Health</span>
            <Sparkles size={16} color="#7c3aed" />
          </div>
          <div style={{ fontSize: '26px', fontWeight: 800, color: '#6d28d9', lineHeight: 1.1 }}>
            {kpis?.aiSuccessRate ?? 100}%
          </div>
          <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '6px' }}>
            Calls: <strong>{kpis?.aiTotal ?? 0}</strong> • 429 Failover: <strong style={{ color: (kpis?.aiFailoverCount ?? 0) > 0 ? '#d97706' : '#0f172a' }}>{kpis?.aiFailoverCount ?? 0}</strong>
          </div>
        </div>

        {/* KPI 5: Active Users */}
        <div
          style={{
            backgroundColor: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '14px',
            padding: '16px 18px',
            boxShadow: '0 2px 10px rgba(15, 23, 42, 0.03)'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '12.5px', fontWeight: 600, color: '#64748b' }}>ผู้ใช้งานที่เคลื่อนไหว</span>
            <Users size={16} color="#059669" />
          </div>
          <div style={{ fontSize: '26px', fontWeight: 800, color: '#0f172a', lineHeight: 1.1 }}>
            {(kpis?.uniqueActors ?? 0).toLocaleString()}
          </div>
          <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '6px' }}>
            บัญชีผู้ใช้ไม่ซ้ำกันในช่วงเวลาที่เลือก
          </div>
        </div>
      </div>

      {/* =====================================================================
          MULTI-FACET FILTER BAR
          ===================================================================== */}
      <div
        style={{
          backgroundColor: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '16px',
          padding: '16px 18px',
          marginBottom: '18px',
          boxShadow: '0 2px 12px rgba(15, 23, 42, 0.03)'
        }}
      >
        {/* Row 1: Category Pills */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
          <span style={{ fontSize: '12px', fontWeight: 700, color: '#64748b', display: 'inline-flex', alignItems: 'center', gap: '4px', marginRight: '4px' }}>
            <Filter size={13} />
            ประเภท Log:
          </span>
          <button
            type="button"
            onClick={() => {
              setCategory('all');
              setPage(1);
            }}
            style={{
              padding: '6px 12px',
              borderRadius: '999px',
              border: category === 'all' ? '1.5px solid #0f172a' : '1px solid #e2e8f0',
              backgroundColor: category === 'all' ? '#0f172a' : '#f8fafc',
              color: category === 'all' ? '#ffffff' : '#334155',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            ทั้งหมด ({(kpis?.totalEvents ?? 0).toLocaleString()})
          </button>

          {(Object.keys(CATEGORY_META) as LogCategory[]).map((catKey) => {
            const meta = CATEGORY_META[catKey];
            const active = category === catKey;
            const cnt = stats?.byCategory?.[catKey] ?? 0;
            return (
              <button
                key={catKey}
                type="button"
                onClick={() => {
                  setCategory(catKey);
                  setPage(1);
                }}
                title={meta.description}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '6px 12px',
                  borderRadius: '999px',
                  border: active ? `1.5px solid ${meta.color}` : '1px solid #e2e8f0',
                  backgroundColor: active ? meta.bg : '#ffffff',
                  color: active ? meta.color : '#334155',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                {meta.icon}
                <span>{meta.shortLabel}</span>
                <span
                  style={{
                    fontSize: '11px',
                    padding: '0 6px',
                    borderRadius: '999px',
                    backgroundColor: active ? '#ffffff' : '#f1f5f9',
                    color: active ? meta.color : '#64748b'
                  }}
                >
                  {cnt}
                </span>
              </button>
            );
          })}
        </div>

        {/* Row 2: Time Range, Level, Actor, Search */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '10px',
            alignItems: 'center'
          }}
        >
          {/* Time Range Buttons */}
          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', gridColumn: 'span 2' }}>
            {TIME_RANGES.map((r) => (
              <button
                key={r.value}
                type="button"
                onClick={() => {
                  setRange(r.value);
                  setPage(1);
                }}
                style={{
                  padding: '7px 11px',
                  borderRadius: '8px',
                  border: range === r.value ? '1px solid #4f46e5' : '1px solid #e2e8f0',
                  backgroundColor: range === r.value ? '#eef2ff' : '#ffffff',
                  color: range === r.value ? '#4338ca' : '#475569',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                {r.label}
              </button>
            ))}
          </div>

          {/* Severity Dropdown */}
          <select
            value={level}
            onChange={(e) => {
              setLevel(e.target.value as LogLevel | 'ALL');
              setPage(1);
            }}
            style={{
              padding: '8px 10px',
              borderRadius: '9px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              fontSize: '12.5px',
              fontWeight: 600,
              color: '#0f172a'
            }}
          >
            <option value="ALL">ระดับความรุนแรง: ทั้งหมด</option>
            <option value="CRITICAL">CRITICAL (วิกฤต)</option>
            <option value="ERROR">ERROR (ผิดพลาด)</option>
            <option value="WARN">WARN (เตือน)</option>
            <option value="INFO">INFO (ทั่วไป)</option>
            <option value="DEBUG">DEBUG</option>
          </select>

          {/* Actor Input */}
          <input
            type="text"
            value={actorInput}
            onChange={(e) => setActorInput(e.target.value)}
            placeholder="กรองผู้ใช้งาน (เช่น admin, a1)..."
            style={{
              padding: '8px 11px',
              borderRadius: '9px',
              border: '1px solid #cbd5e1',
              fontSize: '12.5px',
              color: '#0f172a',
              outline: 'none'
            }}
          />

          {/* Search Input */}
          <div style={{ position: 'relative', gridColumn: 'span 2' }}>
            <Search
              size={14}
              color="#94a3b8"
              style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="ค้นหาข้อความ, Action, Endpoint, AI Model หรือ Trace ID..."
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '8px 32px 8px 32px',
                borderRadius: '9px',
                border: '1px solid #cbd5e1',
                fontSize: '12.5px',
                color: '#0f172a',
                outline: 'none'
              }}
            />
            {(category !== 'all' || level !== 'ALL' || actorInput || searchInput) && (
              <button
                type="button"
                onClick={handleResetFilters}
                title="ล้างตัวกรองทั้งหมด"
                style={{
                  position: 'absolute',
                  right: '8px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  border: 'none',
                  background: '#f1f5f9',
                  color: '#475569',
                  borderRadius: '6px',
                  padding: '2px 6px',
                  fontSize: '11px',
                  cursor: 'pointer'
                }}
              >
                ล้าง
              </button>
            )}
          </div>
        </div>
      </div>

      {/* =====================================================================
          MINI INSIGHT BAR (AI Models & Top Endpoints when available)
          ===================================================================== */}
      {((stats?.aiModels && stats.aiModels.length > 0) || (stats?.topEndpoints && stats.topEndpoints.length > 0)) && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
            gap: '14px',
            marginBottom: '18px'
          }}
        >
          {/* Top Endpoints */}
          <div
            style={{
              backgroundColor: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '14px',
              padding: '14px 18px'
            }}
          >
            <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Server size={14} color="#0284c7" />
              <span>Top Endpoints ({range})</span>
            </div>
            {stats?.topEndpoints && stats.topEndpoints.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {stats.topEndpoints.slice(0, 5).map((ep) => (
                  <div
                    key={ep.endpoint}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '12px',
                      padding: '5px 8px',
                      borderRadius: '8px',
                      backgroundColor: '#f8fafc'
                    }}
                  >
                    <span
                      style={{
                        fontFamily: 'monospace',
                        color: '#1e293b',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        maxWidth: '62%'
                      }}
                      title={ep.endpoint}
                    >
                      {ep.endpoint}
                    </span>
                    <span style={{ display: 'flex', gap: '10px', color: '#475569', flexShrink: 0 }}>
                      <strong>{ep.count} req</strong>
                      <span>{ep.avgMs}ms</span>
                      {ep.errors > 0 && <span style={{ color: '#dc2626', fontWeight: 700 }}>{ep.errors} err</span>}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ fontSize: '12px', color: '#94a3b8' }}>ยังไม่มีข้อมูลคำขอ API ในช่วงเวลานี้</div>
            )}
          </div>

          {/* OpenRouter AI Models Breakdown */}
          <div
            style={{
              backgroundColor: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '14px',
              padding: '14px 18px'
            }}
          >
            <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Sparkles size={14} color="#7c3aed" />
              <span>AI OpenRouter Models & Key Pool Activity ({range})</span>
            </div>
            {stats?.aiModels && stats.aiModels.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {stats.aiModels.slice(0, 5).map((m) => (
                  <div
                    key={m.model}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '12px',
                      padding: '5px 8px',
                      borderRadius: '8px',
                      backgroundColor: '#faf5ff'
                    }}
                  >
                    <span style={{ fontFamily: 'monospace', color: '#5b21b6', fontWeight: 600 }}>{m.model}</span>
                    <span style={{ display: 'flex', gap: '10px', color: '#475569' }}>
                      <strong>{m.calls} calls</strong>
                      {m.failovers > 0 && <span style={{ color: '#d97706', fontWeight: 700 }}>{m.failovers}× 429</span>}
                      {m.errors > 0 && <span style={{ color: '#dc2626', fontWeight: 700 }}>{m.errors} err</span>}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ fontSize: '12px', color: '#94a3b8' }}>ยังไม่มีประวัติการเรียกใช้งาน OpenRouter AI ในช่วงเวลานี้</div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          ERROR BANNER
          ===================================================================== */}
      {errorMsg && (
        <div
          style={{
            marginBottom: '14px',
            padding: '12px 16px',
            borderRadius: '12px',
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#b91c1c',
            fontSize: '13px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <AlertTriangle size={16} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* =====================================================================
          MAIN LOG TABLE
          ===================================================================== */}
      <div
        style={{
          backgroundColor: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '16px',
          overflow: 'hidden',
          boxShadow: '0 4px 18px rgba(15, 23, 42, 0.04)'
        }}
      >
        <div
          style={{
            padding: '12px 18px',
            borderBottom: '1px solid #f1f5f9',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px',
            backgroundColor: '#f8fafc'
          }}
        >
          <div style={{ fontSize: '13px', fontWeight: 700, color: '#334155' }}>
            รายการประวัติการทำงานทั้งหมด <span style={{ color: '#4f46e5' }}>{total.toLocaleString()}</span> รายการ
            <span style={{ fontWeight: 400, color: '#64748b', marginLeft: '8px' }}>
              (คลิกที่แถวเพื่อดูรายละเอียด JSON หรือคลิก Trace ID เพื่อไล่รอยทั้ง Request)
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: '#64748b' }}>
            <span>แสดงหน้าละ:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              style={{
                padding: '4px 8px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                fontSize: '12px'
              }}
            >
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
            <thead>
              <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                <th style={{ padding: '11px 14px', fontWeight: 700, whiteSpace: 'nowrap' }}>วัน-เวลา</th>
                <th style={{ padding: '11px 12px', fontWeight: 700, whiteSpace: 'nowrap' }}>หมวดหมู่</th>
                <th style={{ padding: '11px 10px', fontWeight: 700, whiteSpace: 'nowrap' }}>ระดับ</th>
                <th style={{ padding: '11px 12px', fontWeight: 700, whiteSpace: 'nowrap' }}>ผู้ใช้งาน</th>
                <th style={{ padding: '11px 12px', fontWeight: 700 }}>กิจกรรม / รายละเอียด</th>
                <th style={{ padding: '11px 12px', fontWeight: 700, whiteSpace: 'nowrap' }}>HTTP / AI / Latency</th>
                <th style={{ padding: '11px 14px', fontWeight: 700, whiteSpace: 'nowrap' }}>Trace ID</th>
              </tr>
            </thead>
            <tbody>
              {loading && logs.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: '44px', textAlign: 'center', color: '#64748b' }}>
                    กำลังโหลดข้อมูล Log...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: '48px', textAlign: 'center', color: '#64748b' }}>
                    ไม่พบรายการ Log ที่ตรงตามเงื่อนไขที่เลือก
                  </td>
                </tr>
              ) : (
                logs.map((row) => {
                  const catMeta = CATEGORY_META[row.category] || CATEGORY_META.system;
                  const lvlStyle = LEVEL_STYLE[row.level] || LEVEL_STYLE.INFO;
                  return (
                    <tr
                      key={row.id}
                      onClick={() => void openLogDrawer(row, 'detail')}
                      style={{
                        borderBottom: '1px solid #f1f5f9',
                        cursor: 'pointer',
                        backgroundColor:
                          row.level === 'CRITICAL'
                            ? '#fff1f2'
                            : row.level === 'ERROR'
                            ? '#fef2f2'
                            : '#ffffff',
                        transition: 'background-color 0.12s ease'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = '#f8fafc';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor =
                          row.level === 'CRITICAL'
                            ? '#fff1f2'
                            : row.level === 'ERROR'
                            ? '#fef2f2'
                            : '#ffffff';
                      }}
                    >
                      <td style={{ padding: '10px 14px', whiteSpace: 'nowrap', color: '#475569', fontSize: '11.5px', fontFamily: 'monospace' }}>
                        {formatThaiDateTime(row.created_at)}
                      </td>
                      <td style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '3px 9px',
                            borderRadius: '999px',
                            fontSize: '11px',
                            fontWeight: 700,
                            backgroundColor: catMeta.bg,
                            color: catMeta.color,
                            border: `1px solid ${catMeta.border}`
                          }}
                        >
                          {catMeta.icon}
                          {catMeta.shortLabel}
                        </span>
                      </td>
                      <td style={{ padding: '10px 10px', whiteSpace: 'nowrap' }}>
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '2px 8px',
                            borderRadius: '6px',
                            fontSize: '10.5px',
                            fontWeight: 800,
                            backgroundColor: lvlStyle.bg,
                            color: lvlStyle.color,
                            border: `1px solid ${lvlStyle.border}`
                          }}
                        >
                          {row.level}
                        </span>
                      </td>
                      <td style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>
                        <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '12px' }}>
                          {row.actor_id || 'anonymous'}
                        </div>
                        <div style={{ fontSize: '10.5px', color: '#64748b' }}>
                          {row.actor_role}
                          {row.actor_tier ? ` • ${row.actor_tier}` : ''}
                        </div>
                      </td>
                      <td style={{ padding: '10px 12px', maxWidth: '460px' }}>
                        <div style={{ fontWeight: 700, color: '#1e293b', fontSize: '12px', marginBottom: '2px' }}>
                          {row.action}
                        </div>
                        <div
                          style={{
                            color: '#475569',
                            fontSize: '12px',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }}
                          title={row.message}
                        >
                          {row.message}
                        </div>
                        {row.endpoint && (
                          <div
                            style={{
                              fontFamily: 'monospace',
                              fontSize: '10.5px',
                              color: '#64748b',
                              marginTop: '2px',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {row.http_method ? `${row.http_method} ` : ''}
                            {row.endpoint}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '10px 12px', whiteSpace: 'nowrap', fontSize: '11.5px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                          {row.status_code !== null && row.status_code !== undefined && (
                            <span
                              style={{
                                fontWeight: 700,
                                color:
                                  row.status_code >= 500
                                    ? '#dc2626'
                                    : row.status_code >= 400
                                    ? '#d97706'
                                    : '#059669'
                              }}
                            >
                              HTTP {row.status_code}
                            </span>
                          )}
                          {row.ai_model && (
                            <span style={{ fontFamily: 'monospace', fontSize: '10.5px', color: '#6d28d9', fontWeight: 600 }}>
                              {row.ai_model.split('/').pop()}
                            </span>
                          )}
                          {row.duration_ms !== null && row.duration_ms !== undefined && (
                            <span style={{ color: row.duration_ms >= 3000 ? '#d97706' : '#64748b', fontSize: '11px' }}>
                              {row.duration_ms.toLocaleString()} ms
                            </span>
                          )}
                        </div>
                      </td>
                      <td style={{ padding: '10px 14px', whiteSpace: 'nowrap' }}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void openLogDrawer(row, 'trace');
                          }}
                          title="คลิกเพื่อไล่รอยคำขอนี้ทั้งเส้นทาง (Trace Timeline)"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '3px 8px',
                            borderRadius: '6px',
                            border: '1px solid #e2e8f0',
                            backgroundColor: '#f8fafc',
                            color: '#4338ca',
                            fontFamily: 'monospace',
                            fontSize: '11px',
                            cursor: 'pointer'
                          }}
                        >
                          <GitBranch size={11} />
                          <span>{row.trace_id ? row.trace_id.slice(0, 14) : '-'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div
          style={{
            padding: '12px 18px',
            borderTop: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#f8fafc',
            fontSize: '12.5px',
            color: '#475569'
          }}
        >
          <div>
            หน้า <strong>{page}</strong> จาก <strong>{totalPages}</strong> (ทั้งหมด {total.toLocaleString()} รายการ)
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '6px 12px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                backgroundColor: page <= 1 ? '#f1f5f9' : '#ffffff',
                color: page <= 1 ? '#94a3b8' : '#0f172a',
                cursor: page <= 1 ? 'not-allowed' : 'pointer',
                fontWeight: 600
              }}
            >
              <ChevronLeft size={14} />
              ก่อนหน้า
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '6px 12px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                backgroundColor: page >= totalPages ? '#f1f5f9' : '#ffffff',
                color: page >= totalPages ? '#94a3b8' : '#0f172a',
                cursor: page >= totalPages ? 'not-allowed' : 'pointer',
                fontWeight: 600
              }}
            >
              ถัดไป
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* =====================================================================
          SLIDE-OVER DETAIL & TRACE TIMELINE DRAWER
          ===================================================================== */}
      {selectedLog && (
        <div
          onClick={() => setSelectedLog(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.45)',
            backdropFilter: 'blur(2px)',
            zIndex: 99990,
            display: 'flex',
            justifyContent: 'flex-end'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(680px, 96vw)',
              height: '100%',
              backgroundColor: '#ffffff',
              boxShadow: '-12px 0 36px rgba(15, 23, 42, 0.2)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden'
            }}
          >
            {/* Drawer Header */}
            <div
              style={{
                padding: '18px 22px',
                borderBottom: '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: '12px',
                backgroundColor: '#f8fafc'
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px', flexWrap: 'wrap' }}>
                  <span
                    style={{
                      padding: '2px 9px',
                      borderRadius: '999px',
                      fontSize: '11px',
                      fontWeight: 700,
                      backgroundColor: (CATEGORY_META[selectedLog.category] || CATEGORY_META.system).bg,
                      color: (CATEGORY_META[selectedLog.category] || CATEGORY_META.system).color
                    }}
                  >
                    {(CATEGORY_META[selectedLog.category] || CATEGORY_META.system).label}
                  </span>
                  <span
                    style={{
                      padding: '2px 8px',
                      borderRadius: '6px',
                      fontSize: '11px',
                      fontWeight: 800,
                      backgroundColor: (LEVEL_STYLE[selectedLog.level] || LEVEL_STYLE.INFO).bg,
                      color: (LEVEL_STYLE[selectedLog.level] || LEVEL_STYLE.INFO).color
                    }}
                  >
                    {selectedLog.level}
                  </span>
                  <span style={{ fontSize: '11.5px', color: '#64748b', fontFamily: 'monospace' }}>
                    {formatThaiDateTime(selectedLog.created_at)}
                  </span>
                </div>
                <div style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>{selectedLog.action}</div>
                <div style={{ fontSize: '12.5px', color: '#475569', marginTop: '3px' }}>{selectedLog.message}</div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                style={{
                  border: '1px solid #e2e8f0',
                  backgroundColor: '#ffffff',
                  borderRadius: '8px',
                  width: '32px',
                  height: '32px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: '#475569',
                  flexShrink: 0
                }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Drawer Tabs */}
            <div style={{ display: 'flex', borderBottom: '1px solid #e2e8f0', padding: '0 22px', gap: '16px' }}>
              <button
                type="button"
                onClick={() => setDrawerTab('detail')}
                style={{
                  padding: '11px 4px',
                  border: 'none',
                  borderBottom: drawerTab === 'detail' ? '2.5px solid #4f46e5' : '2.5px solid transparent',
                  backgroundColor: 'transparent',
                  color: drawerTab === 'detail' ? '#4f46e5' : '#64748b',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                รายละเอียด & Metadata
              </button>
              <button
                type="button"
                onClick={() => setDrawerTab('trace')}
                style={{
                  padding: '11px 4px',
                  border: 'none',
                  borderBottom: drawerTab === 'trace' ? '2.5px solid #4f46e5' : '2.5px solid transparent',
                  backgroundColor: 'transparent',
                  color: drawerTab === 'trace' ? '#4f46e5' : '#64748b',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <GitBranch size={14} />
                <span>ไล่รอยทั้ง Request ({traceEvents.length})</span>
              </button>
            </div>

            {/* Drawer Content */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '18px 22px' }}>
              {drawerTab === 'detail' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {/* Core Fields Grid */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '10px',
                      backgroundColor: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: '12px',
                      padding: '14px'
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>Trace ID (คลิกคัดลอก)</div>
                      <button
                        type="button"
                        onClick={() => handleCopy(selectedLog.trace_id)}
                        style={{
                          border: 'none',
                          background: 'transparent',
                          padding: 0,
                          fontFamily: 'monospace',
                          fontSize: '12px',
                          fontWeight: 700,
                          color: '#4338ca',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px'
                        }}
                      >
                        <span>{selectedLog.trace_id}</span>
                        {copiedId === selectedLog.trace_id ? <Check size={12} color="#059669" /> : <Copy size={12} />}
                      </button>
                    </div>
                    <div>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>Session ID</div>
                      <div style={{ fontFamily: 'monospace', fontSize: '12px', color: '#0f172a' }}>
                        {selectedLog.session_id || '-'}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>ผู้ใช้งาน (Actor)</div>
                      <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a' }}>
                        {selectedLog.actor_id} {selectedLog.actor_name ? `(${selectedLog.actor_name})` : ''}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>บทบาท / ระดับสิทธิ์</div>
                      <div style={{ fontSize: '12.5px', color: '#0f172a' }}>
                        {selectedLog.actor_role} {selectedLog.actor_tier ? `• Tier ${selectedLog.actor_tier}` : ''}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>IP Address</div>
                      <div style={{ fontFamily: 'monospace', fontSize: '12px', color: '#0f172a' }}>
                        {selectedLog.ip_address || '-'}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>HTTP / Latency</div>
                      <div style={{ fontSize: '12.5px', color: '#0f172a' }}>
                        {selectedLog.http_method || '-'} • {selectedLog.status_code ?? '-'} •{' '}
                        {selectedLog.duration_ms !== null && selectedLog.duration_ms !== undefined
                          ? `${selectedLog.duration_ms} ms`
                          : '-'}
                      </div>
                    </div>
                    <div style={{ gridColumn: 'span 2' }}>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>Endpoint / Route</div>
                      <div style={{ fontFamily: 'monospace', fontSize: '12px', color: '#0f172a', wordBreak: 'break-all' }}>
                        {selectedLog.endpoint || '-'}
                      </div>
                    </div>
                    {selectedLog.user_agent && (
                      <div style={{ gridColumn: 'span 2' }}>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>User Agent</div>
                        <div style={{ fontSize: '11.5px', color: '#475569', wordBreak: 'break-word' }}>
                          {selectedLog.user_agent}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* AI OpenRouter Telemetry & TOR 4.5.7 Explainability Box */}
                  {selectedLog.category === 'ai' && (() => {
                    let metaObj: Record<string, unknown> = {};
                    try { metaObj = JSON.parse(selectedLog.metadata_json || '{}'); } catch {}
                    const reasoningSteps = Array.isArray(metaObj.reasoning_steps)
                      ? (metaObj.reasoning_steps as Array<{ step?: number; phase?: string; detail?: string }>)
                      : [];
                    const dataSources = Array.isArray(metaObj.data_sources)
                      ? (metaObj.data_sources as Array<{ type?: string; label?: string; table?: string; url?: string }>)
                      : [];
                    const noTraining = metaObj.no_training_enforced !== false;
                    const cacheHit = Boolean(metaObj.cache_hit);
                    const agentName = typeof metaObj.agent_name === 'string' ? metaObj.agent_name : typeof metaObj.agent_id === 'string' ? metaObj.agent_id : '';
                    return (
                      <>
                        <div
                          style={{
                            backgroundColor: '#faf5ff',
                            border: '1px solid #ddd6fe',
                            borderRadius: '12px',
                            padding: '14px'
                          }}
                        >
                          <div style={{ fontSize: '13px', fontWeight: 700, color: '#5b21b6', marginBottom: '10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                              <Sparkles size={15} />
                              <span>AI Telemetry & Governance (TOR 4.5.7 / 4.5.12)</span>
                            </span>
                            <span style={{ display: 'inline-flex', gap: '6px' }}>
                              {noTraining && (
                                <span style={{ fontSize: '10.5px', padding: '2px 8px', borderRadius: '999px', backgroundColor: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0', fontWeight: 700 }}>
                                  No-Training Enforced
                                </span>
                              )}
                              {cacheHit && (
                                <span style={{ fontSize: '10.5px', padding: '2px 8px', borderRadius: '999px', backgroundColor: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', fontWeight: 700 }}>
                                  Cache Hit (0 Token)
                                </span>
                              )}
                            </span>
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '12px' }}>
                            <div>
                              <span style={{ color: '#64748b' }}>Model: </span>
                              <strong style={{ fontFamily: 'monospace', color: '#4c1d95' }}>{selectedLog.ai_model || '-'}</strong>
                            </div>
                            <div>
                              <span style={{ color: '#64748b' }}>Key Slot (Masked): </span>
                              <strong style={{ fontFamily: 'monospace' }}>{selectedLog.ai_key_slot || '-'}</strong>
                            </div>
                            {agentName && (
                              <div style={{ gridColumn: 'span 2' }}>
                                <span style={{ color: '#64748b' }}>Agentic AI: </span>
                                <strong style={{ color: '#4338ca' }}>{agentName}</strong>
                              </div>
                            )}
                            <div>
                              <span style={{ color: '#64748b' }}>Status: </span>
                              <strong>{selectedLog.ai_status || '-'}</strong>
                            </div>
                            <div>
                              <span style={{ color: '#64748b' }}>Attempts: </span>
                              <strong>{selectedLog.ai_attempts ?? 1}</strong>
                            </div>
                            <div>
                              <span style={{ color: '#64748b' }}>Prompt Tokens: </span>
                              <strong>{selectedLog.ai_prompt_tokens ?? '-'}</strong>
                            </div>
                            <div>
                              <span style={{ color: '#64748b' }}>Completion Tokens: </span>
                              <strong>{selectedLog.ai_completion_tokens ?? '-'}</strong>
                            </div>
                          </div>
                        </div>

                        {(reasoningSteps.length > 0 || dataSources.length > 0) && (
                          <div
                            style={{
                              backgroundColor: '#f0f9ff',
                              border: '1px solid #bae6fd',
                              borderRadius: '12px',
                              padding: '14px'
                            }}
                          >
                            <div style={{ fontSize: '13px', fontWeight: 700, color: '#0369a1', marginBottom: '8px' }}>
                              ความโปร่งใส เหตุผลการวิเคราะห์ และแหล่งที่มาของข้อมูล (Explainability & Citations)
                            </div>
                            {reasoningSteps.length > 0 && (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: dataSources.length > 0 ? '10px' : '0' }}>
                                {reasoningSteps.map((st, idx) => (
                                  <div key={idx} style={{ fontSize: '12px', color: '#0f172a', backgroundColor: '#ffffff', padding: '7px 10px', borderRadius: '8px', border: '1px solid #e0f2fe' }}>
                                    <strong style={{ color: '#0284c7' }}>ขั้นที่ {st.step ?? idx + 1} [{st.phase || 'step'}]: </strong>
                                    <span>{st.detail}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                            {dataSources.length > 0 && (
                              <div>
                                <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#0369a1', marginBottom: '4px' }}>แหล่งข้อมูลอ้างอิง ({dataSources.length} แหล่ง):</div>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                  {dataSources.map((src, idx) => (
                                    <span key={idx} style={{ fontSize: '11px', padding: '3px 9px', borderRadius: '999px', backgroundColor: '#ffffff', border: '1px solid #7dd3fc', color: '#0c4a6e', fontWeight: 600 }}>
                                      {src.label || src.table || src.url || src.type}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </>
                    );
                  })()}

                  {/* Metadata JSON */}
                  <div>
                    <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                      Metadata JSON (Auto-Redacted)
                    </div>
                    <pre
                      style={{
                        margin: 0,
                        padding: '12px 14px',
                        borderRadius: '10px',
                        backgroundColor: '#0f172a',
                        color: '#e2e8f0',
                        fontSize: '11.5px',
                        fontFamily: 'monospace',
                        overflowX: 'auto',
                        lineHeight: 1.5
                      }}
                    >
                      {prettyJson(selectedLog.metadata_json)}
                    </pre>
                  </div>

                  {/* Stack Trace */}
                  {selectedLog.stack_trace && (
                    <div>
                      <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#dc2626', marginBottom: '6px' }}>
                        Stack Trace
                      </div>
                      <pre
                        style={{
                          margin: 0,
                          padding: '12px 14px',
                          borderRadius: '10px',
                          backgroundColor: '#450a0a',
                          color: '#fecaca',
                          fontSize: '11px',
                          fontFamily: 'monospace',
                          overflowX: 'auto',
                          whiteSpace: 'pre-wrap',
                          wordBreak: 'break-word',
                          lineHeight: 1.5
                        }}
                      >
                        {selectedLog.stack_trace}
                      </pre>
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <div style={{ fontSize: '12.5px', color: '#475569', marginBottom: '14px' }}>
                    เส้นทางเหตุการณ์ทั้งหมดที่ใช้ <code style={{ color: '#4338ca', fontWeight: 700 }}>{selectedLog.trace_id}</code> เรียงตามลำดับเวลา:
                  </div>
                  {traceLoading ? (
                    <div style={{ padding: '32px', textAlign: 'center', color: '#64748b' }}>กำลังดึงข้อมูล Trace Timeline...</div>
                  ) : traceEvents.length === 0 ? (
                    <div style={{ padding: '32px', textAlign: 'center', color: '#64748b' }}>ไม่พบเหตุการณ์เพิ่มเติมใน Trace นี้</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      {traceEvents.map((ev, idx) => {
                        const firstMs = Date.parse(traceEvents[0]?.created_at || ev.created_at);
                        const deltaMs = Math.max(0, Date.parse(ev.created_at) - firstMs);
                        const catMeta = CATEGORY_META[ev.category] || CATEGORY_META.system;
                        const isSelected = ev.id === selectedLog.id;
                        return (
                          <div
                            key={ev.id}
                            onClick={() => {
                              setSelectedLog(ev);
                              setDrawerTab('detail');
                            }}
                            style={{
                              padding: '12px 14px',
                              borderRadius: '12px',
                              border: isSelected ? '1.5px solid #4f46e5' : '1px solid #e2e8f0',
                              backgroundColor: isSelected ? '#eef2ff' : '#ffffff',
                              cursor: 'pointer'
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                <strong style={{ fontSize: '12px', color: '#4338ca' }}>#{idx + 1}</strong>
                                <span
                                  style={{
                                    padding: '2px 7px',
                                    borderRadius: '999px',
                                    fontSize: '10.5px',
                                    fontWeight: 700,
                                    backgroundColor: catMeta.bg,
                                    color: catMeta.color
                                  }}
                                >
                                  {catMeta.shortLabel}
                                </span>
                                <span style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a' }}>{ev.action}</span>
                              </span>
                              <span style={{ fontFamily: 'monospace', fontSize: '11px', color: '#64748b' }}>
                                +{deltaMs}ms
                              </span>
                            </div>
                            <div style={{ fontSize: '12px', color: '#475569' }}>{ev.message}</div>
                            <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '4px', fontFamily: 'monospace' }}>
                              {formatThaiDateTime(ev.created_at)} • {ev.actor_id}
                              {ev.duration_ms !== null && ev.duration_ms !== undefined ? ` • ${ev.duration_ms}ms` : ''}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          RETENTION POLICY MODAL
          ===================================================================== */}
      {isRetentionOpen && (
        <div
          onClick={() => setIsRetentionOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.5)',
            backdropFilter: 'blur(2px)',
            zIndex: 99995,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(580px, 95vw)',
              backgroundColor: '#ffffff',
              borderRadius: '18px',
              boxShadow: '0 24px 60px rgba(15, 23, 42, 0.28)',
              overflow: 'hidden'
            }}
          >
            <div
              style={{
                padding: '18px 22px',
                borderBottom: '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: '#f8fafc'
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>
                  นโยบายเก็บรักษาและล้างข้อมูล Log (Auto-Retention)
                </h3>
                <p style={{ margin: '3px 0 0', fontSize: '12px', color: '#64748b' }}>
                  ระบบจะล้าง Log ที่เกินกำหนดโดยอัตโนมัติทุก 24 ชม. (แนะนำ ≥ 90 วันตาม พ.ร.บ. คอมพิวเตอร์ฯ)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsRetentionOpen(false)}
                style={{
                  border: 'none',
                  background: '#e2e8f0',
                  borderRadius: '8px',
                  width: '30px',
                  height: '30px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer'
                }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {(Object.keys(CATEGORY_META) as LogCategory[]).map((catKey) => {
                const meta = CATEGORY_META[catKey];
                const policyRow = retentionPolicies.find((p) => p.category === catKey);
                return (
                  <div
                    key={catKey}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      border: '1px solid #e2e8f0',
                      backgroundColor: '#f8fafc'
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 700, color: meta.color }}>
                        {meta.icon}
                        <span>{meta.label}</span>
                      </div>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>
                        จัดเก็บอยู่ปัจจุบัน: <strong>{(policyRow?.storedRows ?? 0).toLocaleString()}</strong> แถว
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <input
                        type="number"
                        min={7}
                        max={3650}
                        value={retentionDraft[catKey]}
                        onChange={(e) =>
                          setRetentionDraft((prev) => ({
                            ...prev,
                            [catKey]: Math.max(7, Math.min(3650, Number(e.target.value) || 90))
                          }))
                        }
                        style={{
                          width: '78px',
                          padding: '6px 8px',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          textAlign: 'right',
                          fontWeight: 700,
                          fontSize: '13px'
                        }}
                      />
                      <span style={{ fontSize: '12px', color: '#475569' }}>วัน</span>
                    </div>
                  </div>
                );
              })}

              {cleanupFeedback && (
                <div
                  style={{
                    marginTop: '4px',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    backgroundColor: '#ecfdf5',
                    border: '1px solid #a7f3d0',
                    color: '#065f46',
                    fontSize: '12.5px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <CheckCircle2 size={15} />
                  <span>{cleanupFeedback}</span>
                </div>
              )}

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '8px',
                  marginTop: '8px',
                  paddingTop: '12px',
                  borderTop: '1px solid #e2e8f0',
                  flexWrap: 'wrap'
                }}
              >
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    disabled={retentionSaving}
                    onClick={() => void handleRunCleanup(true)}
                    style={{
                      padding: '8px 12px',
                      borderRadius: '9px',
                      border: '1px solid #cbd5e1',
                      backgroundColor: '#ffffff',
                      color: '#334155',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    ตรวจสอบ (Dry Run)
                  </button>
                  <button
                    type="button"
                    disabled={retentionSaving}
                    onClick={() => void handleRunCleanup(false)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '8px 12px',
                      borderRadius: '9px',
                      border: '1px solid #fecaca',
                      backgroundColor: '#fef2f2',
                      color: '#dc2626',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    <Trash2 size={13} />
                    <span>ล้าง Log หมดอายุทันที</span>
                  </button>
                </div>

                <button
                  type="button"
                  disabled={retentionSaving}
                  onClick={() => void handleSaveRetention()}
                  style={{
                    padding: '8px 18px',
                    borderRadius: '9px',
                    border: 'none',
                    backgroundColor: '#4f46e5',
                    color: '#ffffff',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  {retentionSaving ? 'กำลังบันทึก...' : 'บันทึกนโยบาย'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
