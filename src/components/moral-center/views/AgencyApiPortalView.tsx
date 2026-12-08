import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  KeyRound,
  Copy,
  Check,
  Eye,
  EyeOff,
  RefreshCw,
  Play,
  BookOpen,
  Code2,
  Search,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  Globe,
  Database,
  Terminal,
  FileSpreadsheet,
  AlertTriangle,
  Sparkles,
  Layers,
  Lock,
  Download,
  Table2
} from 'lucide-react';
import {
  type AgencyApiKeyRecord,
  type LiveApiTestResult,
  type MdcInternalDatasetDomainSummary,
  type MdcInternalDatasetItem,
  type SynergyApiDomainSummary,
  type SynergyApiTopicItem,
  buildApiCodeSnippets,
  buildDatasetApiCodeSnippets,
  executeLiveSynergyApiTest,
  fetchAgencyApiKeysFromApi,
  fetchMdcInternalDatasetsCatalogFromApi,
  fetchSynergyTopicsCatalogFromApi,
  getPublicApiBaseOrigin,
  rotateAgencyApiKeyFromApi
} from '../data/agencyOpenApiService';

type CodeLangTab = 'curl' | 'javascript' | 'python' | 'powerbi';

const RESPONSE_SCHEMA_DOCS = [
  { field: 'ok', type: 'boolean', desc: 'สถานะผลลัพธ์การเรียก API (true = สำเร็จ, false = เกิดข้อผิดพลาด)' },
  { field: 'agency', type: 'object', desc: 'ข้อมูลหน่วยงานเจ้าของ API Key (code, name, province)' },
  { field: 'provinceFilter', type: 'string', desc: 'ขอบเขตพื้นที่ที่กรอง เช่น "เชียงราย" หรือ "all" (ทั้งประเทศ)' },
  { field: 'topic', type: 'object', desc: 'รายละเอียดหัวข้อ Synergy (id, title, domainTitle, dimensionTitle, compatibilityScore, summaryHeadline)' },
  { field: 'kpis', type: 'array', desc: 'รายการตัวชี้วัดหลัก (title, value, unit, subtitle) พร้อมแสดงบนแดชบอร์ดหรือตาราง Excel' },
  { field: 'executiveSummary', type: 'string', desc: 'บทสรุปผู้บริหารจากการเชื่อมโยงข้อมูล 2 ฝั่ง (ศูนย์คุณธรรม × หน่วยงานภายนอก)' },
  { field: 'keyInsights', type: 'string[]', desc: 'ข้อค้นพบสำคัญและแนวทางขับเคลื่อนเชิงนโยบายสำหรับพื้นที่' },
  { field: 'provinceHighlight', type: 'object', desc: 'ข้อมูลเจาะลึกเฉพาะจังหวัดเชียงราย (คะแนนเทียบค่าเฉลี่ยประเทศ และข้อเสนอแนะสำหรับสำนักงานวัฒนธรรมจังหวัด)' },
  { field: 'chartData', type: 'array', desc: 'ชุดข้อมูลกราฟพร้อมนำไปวาด Bar/Line Chart (chartTitle, xKey, series, data)' },
  { field: 'rawProvinceRecords', type: 'array?', desc: 'แถวข้อมูลจริงจากคลังชุดข้อมูลกลาง DB-MDC ของจังหวัดนั้น (จะส่งมาเมื่อใส่พารามิเตอร์ ?includeRaw=true)' },
  { field: 'sources', type: 'object', desc: 'แหล่งที่มาฐานข้อมูล (DB-MDC PostgreSQL, internalTables, externalTables)' }
];

const DATASET_RESPONSE_SCHEMA_DOCS = [
  { field: 'ok', type: 'boolean', desc: 'สถานะการดึงชุดข้อมูลภายในศูนย์คุณธรรม (true = สำเร็จ)' },
  { field: 'dataset', type: 'object', desc: 'ข้อมูล Metadata ของชุดข้อมูล (id, name, domainId, engine, cleansingStatus, geoGranularity, totalSourceRows)' },
  { field: 'privacyMode', type: 'string', desc: '"pdpa_masked" (ตัดเบอร์โทร/อีเมล/username และ Mask ชื่อในตารางบุคคล) หรือ "public_aggregate"' },
  { field: 'provinceFilterApplied', type: 'boolean', desc: 'ระบุว่าระบบได้กรองแถวตามพารามิเตอร์ province หรือไม่' },
  { field: 'provinceFilterMode', type: 'string', desc: '"province_exact" | "mapped_to_region" (แปลงจังหวัดเป็นภูมิภาคอัตโนมัติ) | "national_table_returned_all" | "all"' },
  { field: 'mappedRegion', type: 'string?', desc: 'ชื่อภูมิภาคที่แปลงให้อัตโนมัติเมื่อชุดข้อมูลเป็นระดับภูมิภาค (เช่น เชียงราย → ภาคเหนือ)' },
  { field: 'pagination', type: 'object', desc: '{ total, limit, offset, returned, hasMore, maxLimitCap } (JSON สูงสุด 1,000 แถว / CSV สูงสุด 5,000 แถว)' },
  { field: 'columns', type: 'array', desc: 'Schema คอลัมน์ของชุดข้อมูล [{ name, type }]' },
  { field: 'records', type: 'array', desc: 'รายการแถวข้อมูลจริงในหน้านี้พร้อมนำไปวิเคราะห์ แสดงตาราง หรือต่อ Power BI/Excel' }
];

const HTTP_STATUS_DOCS = [
  {
    code: '200 OK',
    color: '#047857',
    bg: '#ecfdf5',
    meaning: 'เรียกข้อมูลสำเร็จ',
    fix: 'นำ JSON ใน Response ไปใช้งานบนเว็บไซต์ แอปพลิเคชัน หรือ Power BI ได้ทันที'
  },
  {
    code: '401 Unauthorized',
    color: '#b91c1c',
    bg: '#fef2f2',
    meaning: 'ไม่พบ API Key หรือ API Key ไม่ถูกต้อง / ถูก Rotate เปลี่ยนใหม่แล้ว',
    fix: 'ตรวจสอบ Header "X-API-Key" หรือ "Authorization: Bearer <KEY>" ให้ตรงกับ Key ล่าสุดด้านบน'
  },
  {
    code: '404 Not Found',
    color: '#b45309',
    bg: '#fffbeb',
    meaning: 'ไม่พบรหัสหัวข้อ Synergy หรือรหัสชุดข้อมูลภายใน (datasetId) ที่ระบุ',
    fix: 'เรียก GET /api/v1/synergy/topics หรือ GET /api/v1/datasets เพื่อตรวจสอบรหัส id ที่ถูกต้อง'
  },
  {
    code: '405 Method Not Allowed',
    color: '#7c3aed',
    bg: '#f5f3ff',
    meaning: 'ใช้ HTTP Method ไม่ถูกต้อง (เช่น ส่ง POST แทน GET)',
    fix: 'Open Synergy API รองรับการดึงข้อมูลด้วย HTTP GET เท่านั้น'
  }
];

export const AgencyApiPortalView: React.FC = () => {
  const [agencies, setAgencies] = useState<AgencyApiKeyRecord[]>([]);
  const [selectedAgencyCode, setSelectedAgencyCode] = useState<string>('chiangrai-culture');
  const [activeSubTab, setActiveSubTab] = useState<'endpoints' | 'datasets' | 'guide'>('endpoints');
  const [provinceFilter, setProvinceFilter] = useState<string>('เชียงราย');
  const [includeRawParam, setIncludeRawParam] = useState<boolean>(false);

  const [domains, setDomains] = useState<SynergyApiDomainSummary[]>([]);
  const [topics, setTopics] = useState<SynergyApiTopicItem[]>([]);
  const [selectedDomainFilter, setSelectedDomainFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedTopicIds, setExpandedTopicIds] = useState<Record<string, boolean>>({});
  const [activeCodeLang, setActiveCodeLang] = useState<CodeLangTab>('curl');

  // MDC Internal Datasets API State
  const [internalDomains, setInternalDomains] = useState<MdcInternalDatasetDomainSummary[]>([]);
  const [internalDatasets, setInternalDatasets] = useState<MdcInternalDatasetItem[]>([]);
  const [selectedDatasetDomainFilter, setSelectedDatasetDomainFilter] = useState<string>('all');
  const [datasetSearchQuery, setDatasetSearchQuery] = useState<string>('');
  const [expandedDatasetIds, setExpandedDatasetIds] = useState<Record<string, boolean>>({});
  const [datasetLimitParam, setDatasetLimitParam] = useState<number>(100);

  const [showApiKey, setShowApiKey] = useState<boolean>(false);
  const [isRotatingKey, setIsRotatingKey] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [liveTestResults, setLiveTestResults] = useState<Record<string, LiveApiTestResult>>({});
  const [testingEndpointKey, setTestingEndpointKey] = useState<string | null>(null);

  const baseOrigin = getPublicApiBaseOrigin();

  const activeAgency: AgencyApiKeyRecord = useMemo(() => {
    return (
      agencies.find((a) => a.agencyCode === selectedAgencyCode) ||
      agencies[0] || {
        agencyCode: 'chiangrai-culture',
        agencyName: 'สำนักงานวัฒนธรรมจังหวัดเชียงราย',
        shortMenuLabel: 'วัฒนธรรมจังหวัดเชียงราย',
        ministry: 'กระทรวงวัฒนธรรม',
        province: 'เชียงราย',
        apiKey: '',
        isActive: true,
        requestCount: 0,
        lastUsedAt: '',
        createdAt: '',
        updatedAt: ''
      }
    );
  }, [agencies, selectedAgencyCode]);

  const loadAgencyAndCatalog = async (prov: string) => {
    setLoading(true);
    try {
      const agList = await fetchAgencyApiKeysFromApi();
      setAgencies(agList);
      const currentAg = agList.find((a) => a.agencyCode === selectedAgencyCode) || agList[0];
      const [catalog, datasetCatalog] = await Promise.all([
        fetchSynergyTopicsCatalogFromApi(currentAg?.apiKey || '', prov),
        fetchMdcInternalDatasetsCatalogFromApi(currentAg?.apiKey || '', prov)
      ]);
      setDomains(catalog.domains);
      setTopics(catalog.topics);
      setInternalDomains(datasetCatalog.domains);
      setInternalDatasets(datasetCatalog.datasets);
      // Expand first topic & first internal dataset by default so user immediately sees rich API details
      if (catalog.topics.length > 0 && Object.keys(expandedTopicIds).length === 0) {
        setExpandedTopicIds({ [catalog.topics[0].id]: true });
      }
      if (datasetCatalog.datasets.length > 0 && Object.keys(expandedDatasetIds).length === 0) {
        setExpandedDatasetIds({ [datasetCatalog.datasets[0].id]: true });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAgencyAndCatalog(provinceFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provinceFilter, selectedAgencyCode]);

  const copyText = (text: string, id: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
  };

  const handleRotateKey = async () => {
    if (
      !window.confirm(
        `ยืนยันการสร้าง API Key ใหม่สำหรับ "${activeAgency.agencyName}" หรือไม่?\n(API Key เดิมจะถูกยกเลิกทันทีและระบบภายนอกต้องอัปเดตเป็น Key ใหม่)`
      )
    ) {
      return;
    }
    setIsRotatingKey(true);
    try {
      const updated = await rotateAgencyApiKeyFromApi(activeAgency.agencyCode);
      if (updated) {
        setAgencies((prev) => prev.map((a) => (a.agencyCode === updated.agencyCode ? updated : a)));
        setShowApiKey(true);
      }
    } catch (err: any) {
      alert(err?.message || 'ไม่สามารถสร้าง API Key ใหม่ได้');
    } finally {
      setIsRotatingKey(false);
    }
  };

  const buildTopicPath = (topicId: string) => {
    const rawSuffix = includeRawParam ? '&includeRaw=true' : '';
    return `/api/v1/synergy/topics/${encodeURIComponent(topicId)}?province=${encodeURIComponent(provinceFilter)}${rawSuffix}`;
  };

  const buildDatasetPath = (datasetId: string, format: 'json' | 'csv' = 'json') => {
    const base = `/api/v1/datasets/${encodeURIComponent(datasetId)}?province=${encodeURIComponent(provinceFilter)}`;
    if (format === 'csv') return `${base}&format=csv`;
    return `${base}&limit=${datasetLimitParam}&offset=0`;
  };

  const handleDownloadDatasetCsv = async (datasetId: string) => {
    const path = buildDatasetPath(datasetId, 'csv');
    try {
      const res = await fetch(path, {
        headers: { 'X-API-Key': activeAgency.apiKey },
        cache: 'no-store'
      });
      if (!res.ok) {
        alert(`ไม่สามารถดาวน์โหลด CSV ได้ (HTTP ${res.status})`);
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${datasetId}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      const freshAgencies = await fetchAgencyApiKeysFromApi();
      if (freshAgencies.length > 0) setAgencies(freshAgencies);
    } catch (err: any) {
      alert(err?.message || 'เกิดข้อผิดพลาดระหว่างดาวน์โหลด CSV');
    }
  };

  const handleDownloadDatasetJson = async (datasetId: string) => {
    const path = buildDatasetPath(datasetId, 'json');
    try {
      const res = await fetch(path, {
        headers: { 'X-API-Key': activeAgency.apiKey, Accept: 'application/json' },
        cache: 'no-store'
      });
      if (!res.ok) {
        alert(`ไม่สามารถดาวน์โหลด JSON ได้ (HTTP ${res.status})`);
        return;
      }
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${datasetId}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      const freshAgencies = await fetchAgencyApiKeysFromApi();
      if (freshAgencies.length > 0) setAgencies(freshAgencies);
    } catch (err: any) {
      alert(err?.message || 'เกิดข้อผิดพลาดระหว่างดาวน์โหลด JSON');
    }
  };

  const handleDownloadTopicJson = async (topicId: string) => {
    const path = buildTopicPath(topicId);
    try {
      const res = await fetch(path, {
        headers: { 'X-API-Key': activeAgency.apiKey, Accept: 'application/json' },
        cache: 'no-store'
      });
      if (!res.ok) {
        alert(`ไม่สามารถดาวน์โหลด JSON ได้ (HTTP ${res.status})`);
        return;
      }
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `synergy_${topicId}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      const freshAgencies = await fetchAgencyApiKeysFromApi();
      if (freshAgencies.length > 0) setAgencies(freshAgencies);
    } catch (err: any) {
      alert(err?.message || 'เกิดข้อผิดพลาดระหว่างดาวน์โหลด JSON');
    }
  };

  const handleTryLiveEndpoint = async (key: string, endpointPath: string, resultKey?: string) => {
    const targetKey = resultKey || key;
    setTestingEndpointKey(key);
    try {
      const result = await executeLiveSynergyApiTest(endpointPath, activeAgency.apiKey);
      setLiveTestResults((prev) => ({ ...prev, [targetKey]: result }));
      // Refresh usage counters from DB-MDC silently
      const freshAgencies = await fetchAgencyApiKeysFromApi();
      if (freshAgencies.length > 0) setAgencies(freshAgencies);
    } finally {
      setTestingEndpointKey(null);
    }
  };

  const filteredTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return topics.filter((t) => {
      if (selectedDomainFilter !== 'all' && t.domainId !== selectedDomainFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.domainTitle.toLowerCase().includes(q) ||
        t.dimensionTitle.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
      );
    });
  }, [topics, selectedDomainFilter, searchQuery]);

  const groupedByDomain = useMemo(() => {
    const map = new Map<string, { domainId: string; domainTitle: string; color: string; items: SynergyApiTopicItem[] }>();
    for (const t of filteredTopics) {
      const curr = map.get(t.domainId) || {
        domainId: t.domainId,
        domainTitle: t.domainTitle,
        color: t.accentColor || '#0284c7',
        items: []
      };
      curr.items.push(t);
      map.set(t.domainId, curr);
    }
    return Array.from(map.values());
  }, [filteredTopics]);

  const filteredInternalDatasets = useMemo(() => {
    const q = datasetSearchQuery.trim().toLowerCase();
    return internalDatasets.filter((ds) => {
      if (selectedDatasetDomainFilter !== 'all' && ds.domainId !== selectedDatasetDomainFilter) {
        return false;
      }
      if (!q) return true;
      return (
        ds.id.toLowerCase().includes(q) ||
        ds.name.toLowerCase().includes(q) ||
        ds.domainTitle.toLowerCase().includes(q) ||
        ds.description.toLowerCase().includes(q) ||
        ds.engine.toLowerCase().includes(q)
      );
    });
  }, [internalDatasets, selectedDatasetDomainFilter, datasetSearchQuery]);

  const groupedDatasetsByDomain = useMemo(() => {
    const map = new Map<string, { domainId: string; domainTitle: string; color: string; items: MdcInternalDatasetItem[] }>();
    for (const ds of filteredInternalDatasets) {
      const curr = map.get(ds.domainId) || {
        domainId: ds.domainId,
        domainTitle: ds.domainTitle,
        color: ds.accentColor || '#0284c7',
        items: []
      };
      curr.items.push(ds);
      map.set(ds.domainId, curr);
    }
    return Array.from(map.values());
  }, [filteredInternalDatasets]);

  const maskedApiKey = activeAgency.apiKey
    ? `${activeAgency.apiKey.slice(0, 11)}••••••••••••••••••••${activeAgency.apiKey.slice(-4)}`
    : 'กำลังโหลด API Key...';

  const allTopicsEndpointPath = `/api/v1/synergy/topics?province=${encodeURIComponent(provinceFilter)}`;
  const allDatasetsEndpointPath = `/api/v1/datasets?province=${encodeURIComponent(provinceFilter)}`;
  const sampleGuideEndpoint = topics[0]
    ? buildTopicPath(topics[0].id)
    : `/api/v1/synergy/topics/syn_discipline_traffic?province=${encodeURIComponent(provinceFilter)}`;
  const sampleGuideSnippets = buildApiCodeSnippets({
    endpointPath: sampleGuideEndpoint,
    apiKey: activeAgency.apiKey,
    topicTitle: topics[0]?.title || 'ภาพรวมคุณธรรม 5 มิติ'
  });
  const sampleDatasetGuideEndpoint = internalDatasets[0]
    ? buildDatasetPath(internalDatasets[0].id, 'json')
    : `/api/v1/datasets/mdc_moral_regional_breakdown?province=${encodeURIComponent(provinceFilter)}&limit=100`;
  const sampleDatasetGuideSnippets = buildDatasetApiCodeSnippets({
    endpointPath: sampleDatasetGuideEndpoint,
    csvEndpointPath: internalDatasets[0]
      ? buildDatasetPath(internalDatasets[0].id, 'csv')
      : `/api/v1/datasets/mdc_moral_regional_breakdown?province=${encodeURIComponent(provinceFilter)}&format=csv`,
    apiKey: activeAgency.apiKey,
    datasetName: internalDatasets[0]?.name || 'ดัชนีคุณธรรม 5 มิติจำแนกรายภูมิภาค'
  });

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#f1f5f9',
        fontFamily: "'Kanit', sans-serif",
        display: 'flex',
        flexDirection: 'column'
      }}
    >
      {/* =====================================================================
          1. TOP AGENCY NAVIGATION BAR (เมนูด้านบน: วัฒนธรรมจังหวัดเชียงราย)
      ===================================================================== */}
      <div
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 50,
          background: '#ffffff',
          borderBottom: '1.5px solid #cbd5e1',
          padding: '12px 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          boxShadow: '0 4px 14px rgba(15, 23, 42, 0.05)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', color: '#0f172a', fontWeight: 800, fontSize: '15px' }}>
            <Building2 size={20} color="#0284c7" />
            <span>ศูนย์บริการ API หน่วยงานภาคี:</span>
          </div>

          {/* Agency Top Menu Pills */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {(agencies.length > 0 ? agencies : [activeAgency]).map((ag) => {
              const isAct = ag.agencyCode === activeAgency.agencyCode;
              return (
                <button
                  key={ag.agencyCode}
                  type="button"
                  onClick={() => setSelectedAgencyCode(ag.agencyCode)}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '10px',
                    border: isAct ? '2px solid #0284c7' : '1.5px solid #cbd5e1',
                    background: isAct ? 'linear-gradient(135deg, #0284c7 0%, #1d4ed8 100%)' : '#f8fafc',
                    color: isAct ? '#ffffff' : '#334155',
                    fontSize: '14px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                    fontFamily: 'inherit',
                    boxShadow: isAct ? '0 4px 12px rgba(2, 132, 199, 0.28)' : 'none'
                  }}
                >
                  <Building2 size={15} />
                  <span>{ag.shortMenuLabel || 'วัฒนธรรมจังหวัดเชียงราย'}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span
            style={{
              fontSize: '12px',
              fontWeight: 800,
              padding: '4px 11px',
              borderRadius: '999px',
              background: '#ecfdf5',
              color: '#047857',
              border: '1px solid #a7f3d0',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px'
            }}
          >
            <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#10b981' }} />
            Open REST API v1 • Live on DB-MDC
          </span>
        </div>
      </div>

      {/* =====================================================================
          2. MAIN PORTAL BODY
      ===================================================================== */}
      <div style={{ maxWidth: '1320px', width: '100%', margin: '0 auto', padding: '22px 24px 60px', display: 'flex', flexDirection: 'column', gap: '18px', boxSizing: 'border-box' }}>
        {/* HERO BANNER + API KEY CREDENTIAL HUB */}
        <div
          style={{
            background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 60%, #0369a1 100%)',
            borderRadius: '18px',
            padding: '22px 26px',
            color: '#ffffff',
            boxShadow: '0 12px 32px rgba(15, 23, 42, 0.18)',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
            gap: '20px',
            alignItems: 'stretch'
          }}
        >
          {/* Left: Agency Info & Base URL */}
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '12px' }}>
            <div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'rgba(255,255,255,0.14)', border: '1px solid rgba(255,255,255,0.24)', padding: '3px 11px', borderRadius: '999px', fontSize: '12px', fontWeight: 700, marginBottom: '8px' }}>
                <Globe size={13} />
                <span>{activeAgency.ministry || 'กระทรวงวัฒนธรรม'} • พื้นที่จังหวัด{activeAgency.province}</span>
              </div>
              <h1 style={{ margin: 0, fontSize: '23px', fontWeight: 800, lineHeight: 1.3 }}>
                {activeAgency.agencyName} — Synergy &amp; MDC Datasets Open API Portal
              </h1>
              <p style={{ margin: '6px 0 0 0', fontSize: '13.5px', color: '#dbeafe', lineHeight: 1.6 }}>
                บริการเชื่อมต่อข้อมูลผลลัพธ์การ Synergy ({topics.length} หัวข้อ) และคลังข้อมูล Dataset ภายในศูนย์คุณธรรม ({internalDatasets.length} ชุดข้อมูล) ผ่าน REST API มาตรฐานพร้อมยืนยันตัวตนด้วย API Key
              </p>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
              <div
                style={{
                  background: 'rgba(15, 23, 42, 0.55)',
                  border: '1px solid rgba(148, 163, 184, 0.35)',
                  borderRadius: '10px',
                  padding: '7px 12px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '12.5px'
                }}
              >
                <span style={{ color: '#94a3b8', fontWeight: 700 }}>Base URL:</span>
                <code style={{ color: '#7dd3fc', fontFamily: 'monospace', fontWeight: 700 }}>
                  {baseOrigin}/api/v1
                </code>
                <button
                  type="button"
                  onClick={() => copyText(`${baseOrigin}/api/v1`, 'base-url')}
                  style={{ border: 'none', background: 'rgba(255,255,255,0.12)', color: '#ffffff', borderRadius: '6px', padding: '3px 7px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11.5px', fontWeight: 700 }}
                >
                  {copiedId === 'base-url' ? <Check size={12} color="#34d399" /> : <Copy size={12} />}
                  <span>{copiedId === 'base-url' ? 'คัดลอกแล้ว' : 'คัดลอก'}</span>
                </button>
              </div>
            </div>

            {/* Live Counters */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', fontSize: '12.5px', color: '#e2e8f0' }}>
              <span>📊 หัวข้อ Synergy: <strong style={{ color: '#ffffff' }}>{topics.length} หัวข้อ</strong> ({domains.length} หมวด)</span>
              <span>🗄️ คลัง Dataset ภายใน: <strong style={{ color: '#a5f3fc' }}>{internalDatasets.length} ชุดข้อมูล</strong> ({internalDomains.length} หมวด)</span>
              <span>⚡ เรียกใช้จริงสะสม: <strong style={{ color: '#fde68a' }}>{activeAgency.requestCount.toLocaleString()} ครั้ง</strong></span>
              {activeAgency.lastUsedAt && (
                <span>🕒 เรียกล่าสุด: <strong style={{ color: '#ffffff' }}>{new Date(activeAgency.lastUsedAt).toLocaleString('th-TH')}</strong></span>
              )}
            </div>
          </div>

          {/* Right: API Key Credential Box */}
          <div
            style={{
              background: 'rgba(15, 23, 42, 0.62)',
              border: '1.5px solid rgba(125, 211, 252, 0.35)',
              borderRadius: '14px',
              padding: '16px 18px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '12px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '14.5px', fontWeight: 800 }}>
                <KeyRound size={17} color="#fbbf24" />
                <span>API Key ประจำหน่วยงาน (Authentication)</span>
              </div>
              <span style={{ fontSize: '11.5px', fontWeight: 800, background: 'rgba(16,185,129,0.2)', color: '#6ee7b7', border: '1px solid rgba(16,185,129,0.4)', padding: '2px 9px', borderRadius: '999px' }}>
                ✓ Active • Header: X-API-Key
              </span>
            </div>

            <div
              style={{
                background: '#020617',
                border: '1px solid #334155',
                borderRadius: '10px',
                padding: '11px 13px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px'
              }}
            >
              <code
                style={{
                  fontFamily: "'IBM Plex Sans Thai', monospace",
                  fontSize: '13.5px',
                  fontWeight: 700,
                  color: '#fde68a',
                  wordBreak: 'break-all'
                }}
              >
                {showApiKey ? activeAgency.apiKey || 'กำลังโหลด...' : maskedApiKey}
              </code>
              <button
                type="button"
                onClick={() => setShowApiKey((v) => !v)}
                title={showApiKey ? 'ซ่อน API Key' : 'แสดง API Key'}
                style={{ border: '1px solid #475569', background: '#1e293b', color: '#e2e8f0', borderRadius: '7px', padding: '5px 8px', cursor: 'pointer', flexShrink: 0 }}
              >
                {showApiKey ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              <button
                type="button"
                disabled={!activeAgency.apiKey}
                onClick={() => copyText(activeAgency.apiKey, 'api-key')}
                style={{
                  flex: 1,
                  minWidth: '130px',
                  padding: '8px 12px',
                  borderRadius: '9px',
                  border: 'none',
                  background: '#0284c7',
                  color: '#ffffff',
                  fontSize: '13px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  fontFamily: 'inherit'
                }}
              >
                {copiedId === 'api-key' ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedId === 'api-key' ? 'คัดลอก API Key แล้ว' : 'คัดลอก API Key'}</span>
              </button>

              <button
                type="button"
                disabled={!activeAgency.apiKey}
                onClick={() => copyText(`X-API-Key: ${activeAgency.apiKey}`, 'api-header')}
                style={{
                  padding: '8px 12px',
                  borderRadius: '9px',
                  border: '1px solid #475569',
                  background: '#1e293b',
                  color: '#f8fafc',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  fontFamily: 'inherit'
                }}
              >
                {copiedId === 'api-header' ? <Check size={13} color="#34d399" /> : <Copy size={13} />}
                <span>{copiedId === 'api-header' ? 'คัดลอก Header แล้ว' : 'คัดลอก Header'}</span>
              </button>

              <button
                type="button"
                disabled={isRotatingKey}
                onClick={handleRotateKey}
                style={{
                  padding: '8px 12px',
                  borderRadius: '9px',
                  border: '1px solid rgba(251, 191, 36, 0.5)',
                  background: 'rgba(251, 191, 36, 0.14)',
                  color: '#fde68a',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: isRotatingKey ? 'wait' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  fontFamily: 'inherit'
                }}
              >
                <RefreshCw size={13} className={isRotatingKey ? 'animate-spin' : undefined} />
                <span>{isRotatingKey ? 'กำลังสร้างใหม่...' : 'สร้าง Key ใหม่'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* MODE SWITCHER BAR + PROVINCE SCOPE CONTROLS */}
        <div
          style={{
            background: '#ffffff',
            borderRadius: '14px',
            border: '1px solid #cbd5e1',
            padding: '12px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setActiveSubTab('endpoints')}
              style={{
                padding: '9px 16px',
                borderRadius: '10px',
                border: activeSubTab === 'endpoints' ? '2px solid #0284c7' : '1px solid #cbd5e1',
                background: activeSubTab === 'endpoints' ? '#0284c7' : '#f8fafc',
                color: activeSubTab === 'endpoints' ? '#ffffff' : '#334155',
                fontSize: '13.5px',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                fontFamily: 'inherit'
              }}
            >
              <Code2 size={16} />
              <span>รายการ REST API หัวข้อ Synergy ({topics.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSubTab('datasets')}
              style={{
                padding: '9px 16px',
                borderRadius: '10px',
                border: activeSubTab === 'datasets' ? '2px solid #7c3aed' : '1px solid #cbd5e1',
                background: activeSubTab === 'datasets' ? '#7c3aed' : '#f8fafc',
                color: activeSubTab === 'datasets' ? '#ffffff' : '#334155',
                fontSize: '13.5px',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                fontFamily: 'inherit'
              }}
            >
              <Database size={16} />
              <span>คลังข้อมูลภายในศูนย์คุณธรรม (MDC Datasets API • {internalDatasets.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSubTab('guide')}
              style={{
                padding: '9px 16px',
                borderRadius: '10px',
                border: activeSubTab === 'guide' ? '2px solid #059669' : '1px solid #cbd5e1',
                background: activeSubTab === 'guide' ? '#059669' : '#f8fafc',
                color: activeSubTab === 'guide' ? '#ffffff' : '#334155',
                fontSize: '13.5px',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                fontFamily: 'inherit'
              }}
            >
              <BookOpen size={16} />
              <span>คู่มือสอนวิธีใช้งาน API ทีละขั้นตอน</span>
            </button>
          </div>

          {/* Province Scope & IncludeRaw Controls */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#475569' }}>ขอบเขตพารามิเตอร์:</span>
            <button
              type="button"
              onClick={() => setProvinceFilter('เชียงราย')}
              style={{
                padding: '6px 12px',
                borderRadius: '8px',
                border: provinceFilter === 'เชียงราย' ? '1.5px solid #059669' : '1px solid #cbd5e1',
                background: provinceFilter === 'เชียงราย' ? '#ecfdf5' : '#ffffff',
                color: provinceFilter === 'เชียงราย' ? '#047857' : '#475569',
                fontSize: '12.5px',
                fontWeight: 800,
                cursor: 'pointer',
                fontFamily: 'inherit'
              }}
            >
              📍 province=เชียงราย
            </button>
            <button
              type="button"
              onClick={() => setProvinceFilter('all')}
              style={{
                padding: '6px 12px',
                borderRadius: '8px',
                border: provinceFilter === 'all' ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
                background: provinceFilter === 'all' ? '#eff6ff' : '#ffffff',
                color: provinceFilter === 'all' ? '#1d4ed8' : '#475569',
                fontSize: '12.5px',
                fontWeight: 800,
                cursor: 'pointer',
                fontFamily: 'inherit'
              }}
            >
              🇹🇭 province=all (ทั้งประเทศ)
            </button>
            {activeSubTab === 'endpoints' && (
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12.5px', fontWeight: 700, color: '#334155', cursor: 'pointer', padding: '5px 9px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                <input
                  type="checkbox"
                  checked={includeRawParam}
                  onChange={(e) => setIncludeRawParam(e.target.checked)}
                />
                <span>includeRaw=true</span>
              </label>
            )}
            {activeSubTab === 'datasets' && (
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', fontWeight: 700, color: '#334155', padding: '4px 9px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                <span>limit=</span>
                <select
                  value={datasetLimitParam}
                  onChange={(e) => setDatasetLimitParam(Number(e.target.value))}
                  style={{ border: 'none', background: 'transparent', fontWeight: 800, color: '#6d28d9', fontFamily: 'inherit', fontSize: '12.5px', cursor: 'pointer' }}
                >
                  <option value={20}>20</option>
                  <option value={100}>100</option>
                  <option value={500}>500</option>
                  <option value={1000}>1000 (Max)</option>
                </select>
              </label>
            )}
          </div>
        </div>

        {/* ===================================================================
            TAB A: ALL SYNERGY REST API ENDPOINTS + TRY IT LIVE + 4-LANG CODE
        =================================================================== */}
        {activeSubTab === 'endpoints' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Quick Master Index Endpoint Card */}
            <div
              style={{
                background: '#ffffff',
                borderRadius: '14px',
                border: '1.5px solid #bae6fd',
                padding: '15px 18px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                  <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '7px' }}>
                    <Sparkles size={16} color="#0284c7" />
                    <span>Endpoint หลักสำหรับดึงรายชื่อหัวข้อ Synergy ทั้งหมดในคำขอเดียว (Master Index)</span>
                  </div>
                  <div style={{ fontSize: '12.5px', color: '#475569', marginTop: '2px' }}>
                    ใช้สำหรับดึง Catalog หัวข้อทั้งหมด ({topics.length} หัวข้อ) พร้อมลิงก์ Endpoint ของแต่ละหัวข้อและแต่ละหมวดหมู่
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => copyText(`${baseOrigin}${allTopicsEndpointPath}`, 'master-url')}
                    style={{ padding: '6px 11px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#1e293b', fontSize: '12px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px', fontFamily: 'inherit' }}
                  >
                    {copiedId === 'master-url' ? <Check size={13} color="#059669" /> : <Copy size={13} />}
                    <span>{copiedId === 'master-url' ? 'คัดลอก URL แล้ว' : 'คัดลอก URL'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={testingEndpointKey === 'master-index'}
                    onClick={() => handleTryLiveEndpoint('master-index', allTopicsEndpointPath)}
                    style={{
                      padding: '6px 13px',
                      borderRadius: '8px',
                      border: 'none',
                      background: '#059669',
                      color: '#ffffff',
                      fontSize: '12.5px',
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      fontFamily: 'inherit'
                    }}
                  >
                    <Play size={13} />
                    <span>{testingEndpointKey === 'master-index' ? 'กำลังยิง API...' : 'ทดสอบเรียก API จริง'}</span>
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#0f172a', padding: '9px 13px', borderRadius: '9px', overflowX: 'auto' }}>
                <span style={{ background: '#10b981', color: '#ffffff', fontSize: '11px', fontWeight: 800, padding: '2px 8px', borderRadius: '5px', flexShrink: 0 }}>GET</span>
                <code style={{ color: '#7dd3fc', fontSize: '13px', fontFamily: 'monospace', whiteSpace: 'nowrap' }}>
                  {baseOrigin}{allTopicsEndpointPath}
                </code>
              </div>

              {liveTestResults['master-index'] && (
                <LiveResponseBox
                  result={liveTestResults['master-index']}
                  copied={copiedId === 'json-master'}
                  onCopy={() => copyText(liveTestResults['master-index'].rawText, 'json-master')}
                />
              )}
            </div>

            {/* Search & Domain Filter Strip */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setSelectedDomainFilter('all')}
                  style={{
                    padding: '6px 13px',
                    borderRadius: '999px',
                    border: selectedDomainFilter === 'all' ? '1.5px solid #0f172a' : '1px solid #cbd5e1',
                    background: selectedDomainFilter === 'all' ? '#0f172a' : '#ffffff',
                    color: selectedDomainFilter === 'all' ? '#ffffff' : '#334155',
                    fontSize: '12.5px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    fontFamily: 'inherit'
                  }}
                >
                  ทั้งหมด ({topics.length})
                </button>
                {domains.map((d) => {
                  const isAct = selectedDomainFilter === d.domainId;
                  return (
                    <button
                      key={d.domainId}
                      type="button"
                      onClick={() => setSelectedDomainFilter(d.domainId)}
                      style={{
                        padding: '6px 13px',
                        borderRadius: '999px',
                        border: isAct ? `1.5px solid ${d.color}` : '1px solid #cbd5e1',
                        background: isAct ? d.color : '#ffffff',
                        color: isAct ? '#ffffff' : '#334155',
                        fontSize: '12.5px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        fontFamily: 'inherit'
                      }}
                    >
                      {d.domainTitle} ({d.topicCount})
                    </button>
                  );
                })}
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '7px',
                  background: '#ffffff',
                  border: '1.5px solid #cbd5e1',
                  borderRadius: '10px',
                  padding: '6px 12px',
                  minWidth: '250px'
                }}
              >
                <Search size={15} color="#64748b" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหาหัวข้อ Synergy หรือรหัส API..."
                  style={{ border: 'none', outline: 'none', fontSize: '13px', width: '100%', fontFamily: 'inherit', color: '#0f172a' }}
                />
              </div>
            </div>

            {/* Domain Groups -> Topic API Cards */}
            {loading ? (
              <div style={{ padding: '40px', textAlign: 'center', background: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', color: '#64748b' }}>
                กำลังโหลดรายการ Synergy API ทั้งหมดจากฐานข้อมูล DB-MDC...
              </div>
            ) : groupedByDomain.length === 0 ? (
              <div style={{ padding: '32px', textAlign: 'center', background: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', color: '#64748b' }}>
                ไม่พบหัวข้อ Synergy ที่ตรงกับคำค้นหา &ldquo;{searchQuery}&rdquo;
              </div>
            ) : (
              groupedByDomain.map((group) => {
                const domainEndpoint = `/api/v1/synergy/domains/${encodeURIComponent(group.domainId)}?province=${encodeURIComponent(provinceFilter)}`;
                const domTestKey = `domain-${group.domainId}`;
                return (
                  <div
                    key={group.domainId}
                    style={{
                      background: '#ffffff',
                      borderRadius: '16px',
                      border: '1px solid #cbd5e1',
                      overflow: 'hidden',
                      boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)'
                    }}
                  >
                    {/* Domain Section Header + Domain-Level API Endpoint */}
                    <div
                      style={{
                        padding: '14px 18px',
                        background: 'linear-gradient(135deg, #f8fafc 0%, #ffffff 100%)',
                        borderBottom: '1px solid #e2e8f0',
                        borderLeft: `6px solid ${group.color}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '10px'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                        <Layers size={18} color={group.color} />
                        <span style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>{group.domainTitle}</span>
                        <span style={{ fontSize: '12px', fontWeight: 800, background: `${group.color}18`, color: group.color, padding: '2px 10px', borderRadius: '999px' }}>
                          {group.items.length} หัวข้อ API
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <code style={{ fontSize: '11.5px', background: '#f1f5f9', color: '#334155', padding: '4px 9px', borderRadius: '7px', border: '1px solid #e2e8f0' }}>
                          GET {domainEndpoint}
                        </code>
                        <button
                          type="button"
                          onClick={() => copyText(`${baseOrigin}${domainEndpoint}`, `copy-${domTestKey}`)}
                          style={{ padding: '4px 9px', borderRadius: '7px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#334155', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', fontFamily: 'inherit' }}
                        >
                          {copiedId === `copy-${domTestKey}` ? <Check size={12} color="#059669" /> : <Copy size={12} />}
                          <span>คัดลอก API หมวดนี้</span>
                        </button>
                        <button
                          type="button"
                          disabled={testingEndpointKey === domTestKey}
                          onClick={() => handleTryLiveEndpoint(domTestKey, domainEndpoint)}
                          style={{ padding: '4px 10px', borderRadius: '7px', border: 'none', background: group.color, color: '#ffffff', fontSize: '11.5px', fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', fontFamily: 'inherit' }}
                        >
                          <Play size={11} />
                          <span>{testingEndpointKey === domTestKey ? 'กำลังเรียก...' : 'ทดสอบหมวดนี้'}</span>
                        </button>
                      </div>
                    </div>

                    {liveTestResults[domTestKey] && (
                      <div style={{ padding: '12px 18px', borderBottom: '1px solid #e2e8f0', background: '#f8fafc' }}>
                        <LiveResponseBox
                          result={liveTestResults[domTestKey]}
                          copied={copiedId === `json-${domTestKey}`}
                          onCopy={() => copyText(liveTestResults[domTestKey].rawText, `json-${domTestKey}`)}
                        />
                      </div>
                    )}

                    {/* Topic Items inside Domain */}
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      {group.items.map((topic, idx) => {
                        const isOpen = Boolean(expandedTopicIds[topic.id]);
                        const topicPath = buildTopicPath(topic.id);
                        const fullUrl = `${baseOrigin}${topicPath}`;
                        const snippets = buildApiCodeSnippets({
                          endpointPath: topicPath,
                          apiKey: activeAgency.apiKey,
                          topicTitle: topic.title
                        });
                        const testRes = liveTestResults[topic.id];

                        return (
                          <div
                            key={topic.id}
                            style={{
                              borderBottom: idx < group.items.length - 1 ? '1px solid #e2e8f0' : 'none',
                              background: isOpen ? '#f8fafc' : '#ffffff'
                            }}
                          >
                            {/* Collapsed Header Row */}
                            <div
                              onClick={() =>
                                setExpandedTopicIds((prev) => ({ ...prev, [topic.id]: !prev[topic.id] }))
                              }
                              style={{
                                padding: '12px 18px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                flexWrap: 'wrap',
                                gap: '10px',
                                cursor: 'pointer'
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '9px', flex: 1, minWidth: '280px', flexWrap: 'wrap' }}>
                                <span
                                  style={{
                                    background: '#dcfce7',
                                    color: '#15803d',
                                    border: '1px solid #86efac',
                                    fontSize: '11px',
                                    fontWeight: 800,
                                    padding: '2px 8px',
                                    borderRadius: '6px',
                                    fontFamily: 'monospace'
                                  }}
                                >
                                  GET
                                </span>
                                <span
                                  style={{
                                    fontSize: '11.5px',
                                    fontWeight: 700,
                                    background: '#f1f5f9',
                                    color: '#475569',
                                    padding: '2px 8px',
                                    borderRadius: '6px'
                                  }}
                                >
                                  {topic.dimensionTitle}
                                </span>
                                <span style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>
                                  {topic.title}
                                </span>
                              </div>

                              <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexShrink: 0, flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '11.5px', fontWeight: 800, color: '#0369a1', background: '#e0f2fe', padding: '2px 8px', borderRadius: '999px' }}>
                                  เข้ากันได้ {topic.compatibilityScore}%
                                </span>
                                <code style={{ fontSize: '11.5px', color: '#64748b', background: '#f1f5f9', padding: '2px 7px', borderRadius: '5px' }}>
                                  /topics/{topic.id}
                                </code>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    copyText(fullUrl, `url-${topic.id}`);
                                  }}
                                  style={{
                                    padding: '4px 9px',
                                    borderRadius: '7px',
                                    border: '1px solid #cbd5e1',
                                    background: '#ffffff',
                                    color: '#334155',
                                    fontSize: '11.5px',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    fontFamily: 'inherit'
                                  }}
                                >
                                  {copiedId === `url-${topic.id}` ? <Check size={12} color="#059669" /> : <Copy size={12} />}
                                  <span>{copiedId === `url-${topic.id}` ? 'คัดลอกแล้ว' : 'Copy URL'}</span>
                                </button>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '12px', fontWeight: 800, color: '#0284c7' }}>
                                  {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                                </span>
                              </div>
                            </div>

                            {/* Expanded API Details + Try It Live + 4-Language Code Examples */}
                            {isOpen && (
                              <div
                                style={{
                                  padding: '0 18px 18px 18px',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '12px'
                                }}
                              >
                                {topic.description && (
                                  <div style={{ fontSize: '13px', color: '#334155', background: '#ffffff', padding: '9px 13px', borderRadius: '9px', border: '1px solid #e2e8f0' }}>
                                    <strong>รายละเอียดหัวข้อ:</strong> {topic.description}
                                    {topic.summaryHeadline && (
                                      <div style={{ color: '#0369a1', marginTop: '3px', fontWeight: 700 }}>
                                        ✦ ข้อค้นพบหลัก: {topic.summaryHeadline}
                                      </div>
                                    )}
                                  </div>
                                )}

                                {/* Full Endpoint Bar + Try It Live */}
                                <div
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    flexWrap: 'wrap',
                                    gap: '8px',
                                    background: '#0f172a',
                                    padding: '10px 14px',
                                    borderRadius: '10px'
                                  }}
                                >
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflowX: 'auto', flex: 1, minWidth: '240px' }}>
                                    <span style={{ background: '#10b981', color: '#ffffff', fontSize: '11px', fontWeight: 800, padding: '2px 8px', borderRadius: '5px', flexShrink: 0 }}>
                                      GET
                                    </span>
                                    <code style={{ color: '#7dd3fc', fontSize: '12.5px', fontFamily: 'monospace', whiteSpace: 'nowrap' }}>
                                      {fullUrl}
                                    </code>
                                  </div>

                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                                    <button
                                      type="button"
                                      onClick={() => copyText(fullUrl, `exp-url-${topic.id}`)}
                                      style={{ padding: '6px 10px', borderRadius: '7px', border: '1px solid #475569', background: '#1e293b', color: '#f8fafc', fontSize: '12px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', fontFamily: 'inherit' }}
                                    >
                                      {copiedId === `exp-url-${topic.id}` ? <Check size={12} color="#34d399" /> : <Copy size={12} />}
                                      <span>{copiedId === `exp-url-${topic.id}` ? 'คัดลอกแล้ว' : 'คัดลอก URL'}</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={testingEndpointKey === topic.id}
                                      onClick={() => handleTryLiveEndpoint(topic.id, topicPath)}
                                      style={{
                                        padding: '6px 13px',
                                        borderRadius: '7px',
                                        border: 'none',
                                        background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                                        color: '#ffffff',
                                        fontSize: '12.5px',
                                        fontWeight: 800,
                                        cursor: testingEndpointKey === topic.id ? 'wait' : 'pointer',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '5px',
                                        fontFamily: 'inherit'
                                      }}
                                    >
                                      <Play size={12} />
                                      <span>{testingEndpointKey === topic.id ? 'กำลังทดสอบ...' : 'ทดสอบเรียก API จริง (Try It Live)'}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDownloadTopicJson(topic.id)}
                                      style={{
                                        padding: '6px 11px',
                                        borderRadius: '7px',
                                        border: '1px solid rgba(167, 139, 250, 0.5)',
                                        background: 'rgba(139, 92, 246, 0.2)',
                                        color: '#ddd6fe',
                                        fontSize: '12px',
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '4px',
                                        fontFamily: 'inherit'
                                      }}
                                      title="ดาวน์โหลดผลลัพธ์หัวข้อ Synergy นี้เป็นไฟล์ JSON"
                                    >
                                      <Download size={12} />
                                      <span>ดาวน์โหลด .JSON</span>
                                    </button>
                                  </div>
                                </div>

                                {/* Live Test Result Console */}
                                {testRes && (
                                  <LiveResponseBox
                                    result={testRes}
                                    copied={copiedId === `json-${topic.id}`}
                                    onCopy={() => copyText(testRes.rawText, `json-${topic.id}`)}
                                  />
                                )}

                                {/* Headers + Parameters + Code Snippets Grid */}
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '12px' }}>
                                  {/* Left: Headers, Query Params & Source Tables */}
                                  <div style={{ background: '#ffffff', borderRadius: '11px', border: '1px solid #cbd5e1', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                    <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                      <ShieldCheck size={15} color="#0284c7" />
                                      <span>Headers &amp; Query Parameters ที่รองรับ</span>
                                    </div>
                                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                                      <thead>
                                        <tr style={{ background: '#f1f5f9', borderBottom: '1px solid #cbd5e1' }}>
                                          <th style={{ padding: '6px 8px', textAlign: 'left' }}>ชื่อฟิลด์</th>
                                          <th style={{ padding: '6px 8px', textAlign: 'left' }}>ตำแหน่ง</th>
                                          <th style={{ padding: '6px 8px', textAlign: 'left' }}>คำอธิบาย</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                                          <td style={{ padding: '6px 8px', fontFamily: 'monospace', fontWeight: 700, color: '#b45309' }}>X-API-Key *</td>
                                          <td style={{ padding: '6px 8px' }}>Header</td>
                                          <td style={{ padding: '6px 8px', color: '#475569' }}>รหัส API Key ประจำหน่วยงาน (จำเป็น)</td>
                                        </tr>
                                        <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                                          <td style={{ padding: '6px 8px', fontFamily: 'monospace', fontWeight: 700, color: '#0369a1' }}>province</td>
                                          <td style={{ padding: '6px 8px' }}>Query</td>
                                          <td style={{ padding: '6px 8px', color: '#475569' }}>กรองจังหวัด เช่น <code>เชียงราย</code> หรือ <code>all</code></td>
                                        </tr>
                                        <tr>
                                          <td style={{ padding: '6px 8px', fontFamily: 'monospace', fontWeight: 700, color: '#0369a1' }}>includeRaw</td>
                                          <td style={{ padding: '6px 8px' }}>Query</td>
                                          <td style={{ padding: '6px 8px', color: '#475569' }}><code>true</code> เพื่อแนบแถวข้อมูลจริงจากคลัง DB-MDC</td>
                                        </tr>
                                      </tbody>
                                    </table>

                                    <div style={{ fontSize: '12px', color: '#475569', background: '#f8fafc', padding: '8px 10px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                      <div style={{ fontWeight: 800, color: '#0f172a', marginBottom: '3px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                                        <Database size={13} color="#059669" />
                                        <span>ชุดข้อมูลต้นทางที่เชื่อมโยง Synergy</span>
                                      </div>
                                      <div>• ศูนย์คุณธรรม: <code>{topic.internalTableIds.join(', ') || 'DB-MDC'}</code></div>
                                      <div>• หน่วยงานภายนอก: <code>{topic.externalTableIds.join(', ') || 'External Pool'}</code></div>
                                    </div>
                                  </div>

                                  {/* Right: 4-Language Ready-to-Copy Code Box */}
                                  <div style={{ background: '#0f172a', borderRadius: '11px', border: '1px solid #334155', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', background: '#1e293b', borderBottom: '1px solid #334155', flexWrap: 'wrap', gap: '6px' }}>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                                        {[
                                          { id: 'curl' as const, label: 'cURL' },
                                          { id: 'javascript' as const, label: 'JavaScript' },
                                          { id: 'python' as const, label: 'Python' },
                                          { id: 'powerbi' as const, label: 'Power BI / Excel' }
                                        ].map((tab) => (
                                          <button
                                            key={tab.id}
                                            type="button"
                                            onClick={() => setActiveCodeLang(tab.id)}
                                            style={{
                                              padding: '4px 9px',
                                              borderRadius: '6px',
                                              border: 'none',
                                              background: activeCodeLang === tab.id ? '#0284c7' : 'transparent',
                                              color: activeCodeLang === tab.id ? '#ffffff' : '#94a3b8',
                                              fontSize: '11.5px',
                                              fontWeight: 800,
                                              cursor: 'pointer',
                                              fontFamily: 'inherit'
                                            }}
                                          >
                                            {tab.label}
                                          </button>
                                        ))}
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => copyText(snippets[activeCodeLang], `code-${topic.id}-${activeCodeLang}`)}
                                        style={{ padding: '4px 9px', borderRadius: '6px', border: '1px solid #475569', background: '#0f172a', color: '#f8fafc', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', fontFamily: 'inherit' }}
                                      >
                                        {copiedId === `code-${topic.id}-${activeCodeLang}` ? <Check size={12} color="#34d399" /> : <Copy size={12} />}
                                        <span>{copiedId === `code-${topic.id}-${activeCodeLang}` ? 'คัดลอกโค้ดแล้ว' : 'คัดลอกโค้ด'}</span>
                                      </button>
                                    </div>
                                    <pre
                                      style={{
                                        margin: 0,
                                        padding: '12px 14px',
                                        color: '#e2e8f0',
                                        fontSize: '12px',
                                        lineHeight: 1.55,
                                        fontFamily: "'IBM Plex Sans Thai', monospace",
                                        overflowX: 'auto',
                                        whiteSpace: 'pre'
                                      }}
                                    >
                                      {snippets[activeCodeLang]}
                                    </pre>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* ===================================================================
            TAB B: MDC INTERNAL DATASETS OPEN REST API (/api/v1/datasets/*)
        =================================================================== */}
        {activeSubTab === 'datasets' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Master Datasets Catalog Card */}
            <div
              style={{
                background: '#ffffff',
                borderRadius: '14px',
                border: '1.5px solid #ddd6fe',
                padding: '15px 18px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                  <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
                    <Database size={16} color="#7c3aed" />
                    <span>Endpoint แค็ตตาล็อกคลังข้อมูลภายในศูนย์คุณธรรมทั้งหมด (MDC Internal Datasets Index)</span>
                  </div>
                  <div style={{ fontSize: '12.5px', color: '#475569', marginTop: '2px' }}>
                    เปิดเฉพาะข้อมูลภายในศูนย์คุณธรรม ({internalDatasets.length} ชุดข้อมูล: 4 หมวดหลัก + ชุดข้อมูล mdc_core ใน DB-MDC) พร้อม PDPA Masking อัตโนมัติ, Smart ?province= และรองรับทั้ง JSON / CSV
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => copyText(`${baseOrigin}${allDatasetsEndpointPath}`, 'datasets-master-url')}
                    style={{ padding: '6px 11px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#1e293b', fontSize: '12px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px', fontFamily: 'inherit' }}
                  >
                    {copiedId === 'datasets-master-url' ? <Check size={13} color="#059669" /> : <Copy size={13} />}
                    <span>{copiedId === 'datasets-master-url' ? 'คัดลอก URL แล้ว' : 'คัดลอก URL'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={testingEndpointKey === 'datasets-master-index'}
                    onClick={() => handleTryLiveEndpoint('datasets-master-index', allDatasetsEndpointPath)}
                    style={{
                      padding: '6px 13px',
                      borderRadius: '8px',
                      border: 'none',
                      background: '#7c3aed',
                      color: '#ffffff',
                      fontSize: '12.5px',
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      fontFamily: 'inherit'
                    }}
                  >
                    <Play size={13} />
                    <span>{testingEndpointKey === 'datasets-master-index' ? 'กำลังยิง API...' : 'ทดสอบเรียก Catalog จริง'}</span>
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#0f172a', padding: '9px 13px', borderRadius: '9px', overflowX: 'auto' }}>
                <span style={{ background: '#8b5cf6', color: '#ffffff', fontSize: '11px', fontWeight: 800, padding: '2px 8px', borderRadius: '5px', flexShrink: 0 }}>GET</span>
                <code style={{ color: '#c4b5fd', fontSize: '13px', fontFamily: 'monospace', whiteSpace: 'nowrap' }}>
                  {baseOrigin}{allDatasetsEndpointPath}
                </code>
              </div>

              {liveTestResults['datasets-master-index'] && (
                <LiveResponseBox
                  result={liveTestResults['datasets-master-index']}
                  copied={copiedId === 'json-datasets-master'}
                  onCopy={() => copyText(liveTestResults['datasets-master-index'].rawText, 'json-datasets-master')}
                />
              )}
            </div>

            {/* Domain Filter Strip + Search for Datasets */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setSelectedDatasetDomainFilter('all')}
                  style={{
                    padding: '6px 13px',
                    borderRadius: '999px',
                    border: selectedDatasetDomainFilter === 'all' ? '1.5px solid #0f172a' : '1px solid #cbd5e1',
                    background: selectedDatasetDomainFilter === 'all' ? '#0f172a' : '#ffffff',
                    color: selectedDatasetDomainFilter === 'all' ? '#ffffff' : '#334155',
                    fontSize: '12.5px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    fontFamily: 'inherit'
                  }}
                >
                  ทั้งหมด ({internalDatasets.length})
                </button>
                {internalDomains.map((d) => {
                  const isAct = selectedDatasetDomainFilter === d.domainId;
                  return (
                    <button
                      key={d.domainId}
                      type="button"
                      onClick={() => setSelectedDatasetDomainFilter(d.domainId)}
                      style={{
                        padding: '6px 13px',
                        borderRadius: '999px',
                        border: isAct ? `1.5px solid ${d.color}` : '1px solid #cbd5e1',
                        background: isAct ? d.color : '#ffffff',
                        color: isAct ? '#ffffff' : '#334155',
                        fontSize: '12.5px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        fontFamily: 'inherit'
                      }}
                    >
                      {d.domainTitle} ({d.datasetCount})
                    </button>
                  );
                })}
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '7px',
                  background: '#ffffff',
                  border: '1.5px solid #cbd5e1',
                  borderRadius: '10px',
                  padding: '6px 12px',
                  minWidth: '250px'
                }}
              >
                <Search size={15} color="#64748b" />
                <input
                  type="text"
                  value={datasetSearchQuery}
                  onChange={(e) => setDatasetSearchQuery(e.target.value)}
                  placeholder="ค้นหาชื่อตาราง หรือรหัส Dataset..."
                  style={{ border: 'none', outline: 'none', fontSize: '13px', width: '100%', fontFamily: 'inherit', color: '#0f172a' }}
                />
              </div>
            </div>

            {/* Grouped MDC Internal Dataset Cards */}
            {loading ? (
              <div style={{ padding: '40px', textAlign: 'center', background: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', color: '#64748b' }}>
                กำลังโหลดคลังชุดข้อมูลภายในศูนย์คุณธรรมจาก DB-MDC...
              </div>
            ) : groupedDatasetsByDomain.length === 0 ? (
              <div style={{ padding: '32px', textAlign: 'center', background: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', color: '#64748b' }}>
                ไม่พบชุดข้อมูลภายในที่ตรงกับคำค้นหา &ldquo;{datasetSearchQuery}&rdquo;
              </div>
            ) : (
              groupedDatasetsByDomain.map((group) => (
                <div
                  key={group.domainId}
                  style={{
                    background: '#ffffff',
                    borderRadius: '16px',
                    border: '1px solid #cbd5e1',
                    overflow: 'hidden',
                    boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)'
                  }}
                >
                  <div
                    style={{
                      padding: '14px 18px',
                      background: 'linear-gradient(135deg, #f8fafc 0%, #ffffff 100%)',
                      borderBottom: '1px solid #e2e8f0',
                      borderLeft: `6px solid ${group.color}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '10px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                      <Database size={18} color={group.color} />
                      <span style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>{group.domainTitle}</span>
                      <span style={{ fontSize: '12px', fontWeight: 800, background: `${group.color}18`, color: group.color, padding: '2px 10px', borderRadius: '999px' }}>
                        {group.items.length} ชุดข้อมูล
                      </span>
                    </div>
                    <code style={{ fontSize: '11.5px', background: '#f1f5f9', color: '#334155', padding: '4px 9px', borderRadius: '7px', border: '1px solid #e2e8f0' }}>
                      GET /api/v1/datasets?domainId={group.domainId}
                    </code>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    {group.items.map((ds, idx) => {
                      const isOpen = Boolean(expandedDatasetIds[ds.id]);
                      const jsonPath = buildDatasetPath(ds.id, 'json');
                      const csvPath = buildDatasetPath(ds.id, 'csv');
                      const fullJsonUrl = `${baseOrigin}${jsonPath}`;
                      const snippets = buildDatasetApiCodeSnippets({
                        endpointPath: jsonPath,
                        csvEndpointPath: csvPath,
                        apiKey: activeAgency.apiKey,
                        datasetName: ds.name
                      });
                      const testJsonKey = `ds-json-${ds.id}`;
                      const testCsvKey = `ds-csv-${ds.id}`;
                      const resultKey = `ds-res-${ds.id}`;
                      const activeRes = liveTestResults[resultKey];

                      return (
                        <div
                          key={ds.id}
                          style={{
                            borderBottom: idx < group.items.length - 1 ? '1px solid #e2e8f0' : 'none',
                            background: isOpen ? '#f8fafc' : '#ffffff'
                          }}
                        >
                          {/* Collapsed Header Row */}
                          <div
                            onClick={() =>
                              setExpandedDatasetIds((prev) => ({ ...prev, [ds.id]: !prev[ds.id] }))
                            }
                            style={{
                              padding: '12px 18px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              flexWrap: 'wrap',
                              gap: '10px',
                              cursor: 'pointer'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: '280px', flexWrap: 'wrap' }}>
                              <span
                                style={{
                                  background: '#ede9fe',
                                  color: '#6d28d9',
                                  border: '1px solid #c4b5fd',
                                  fontSize: '11px',
                                  fontWeight: 800,
                                  padding: '2px 8px',
                                  borderRadius: '6px',
                                  fontFamily: 'monospace'
                                }}
                              >
                                GET
                              </span>
                              <span
                                style={{
                                  fontSize: '11.5px',
                                  fontWeight: 700,
                                  background: '#f1f5f9',
                                  color: '#475569',
                                  padding: '2px 8px',
                                  borderRadius: '6px'
                                }}
                              >
                                {ds.engine}
                              </span>
                              <span style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>
                                {ds.name}
                              </span>
                              {ds.hasPersonalData && (
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '3px',
                                    fontSize: '11px',
                                    fontWeight: 800,
                                    background: '#fef3c7',
                                    color: '#b45309',
                                    border: '1px solid #fcd34d',
                                    padding: '1px 7px',
                                    borderRadius: '999px'
                                  }}
                                  title="ระบบตัดข้อมูลติดต่อส่วนตัวและปกปิดชื่อตาม PDPA อัตโนมัติ"
                                >
                                  <Lock size={11} />
                                  <span>PDPA Masked</span>
                                </span>
                              )}
                              {ds.category === 'mdc_core_uploaded' && (
                                <span
                                  style={{
                                    fontSize: '11px',
                                    fontWeight: 800,
                                    background: ds.cleansingStatus === 'cleansed' ? '#ecfdf5' : '#fff7ed',
                                    color: ds.cleansingStatus === 'cleansed' ? '#047857' : '#c2410c',
                                    border: `1px solid ${ds.cleansingStatus === 'cleansed' ? '#a7f3d0' : '#fed7aa'}`,
                                    padding: '1px 7px',
                                    borderRadius: '999px'
                                  }}
                                >
                                  {ds.cleansingStatus === 'cleansed' ? '✓ Cleansed' : 'Raw Dataset'}
                                </span>
                              )}
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexShrink: 0, flexWrap: 'wrap' }}>
                              <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#334155', background: '#f1f5f9', padding: '2px 8px', borderRadius: '999px' }}>
                                {ds.rowCount.toLocaleString()} แถว • {ds.columnCount} คอลัมน์
                              </span>
                              <code style={{ fontSize: '11.5px', color: '#6d28d9', background: '#f5f3ff', padding: '2px 7px', borderRadius: '5px' }}>
                                /datasets/{ds.id}
                              </code>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  copyText(fullJsonUrl, `ds-url-${ds.id}`);
                                }}
                                style={{
                                  padding: '4px 9px',
                                  borderRadius: '7px',
                                  border: '1px solid #cbd5e1',
                                  background: '#ffffff',
                                  color: '#334155',
                                  fontSize: '11.5px',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  fontFamily: 'inherit'
                                }}
                              >
                                {copiedId === `ds-url-${ds.id}` ? <Check size={12} color="#059669" /> : <Copy size={12} />}
                                <span>{copiedId === `ds-url-${ds.id}` ? 'คัดลอกแล้ว' : 'Copy URL'}</span>
                              </button>
                              <span style={{ display: 'inline-flex', alignItems: 'center', color: '#7c3aed' }}>
                                {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                              </span>
                            </div>
                          </div>

                          {/* Expanded Dataset Details */}
                          {isOpen && (
                            <div
                              style={{
                                padding: '0 18px 18px 18px',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '12px'
                              }}
                            >
                              <div style={{ fontSize: '13px', color: '#334155', background: '#ffffff', padding: '10px 13px', borderRadius: '9px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                                <div><strong>คำอธิบายชุดข้อมูล:</strong> {ds.description}</div>
                                <div style={{ fontSize: '12px', color: '#475569', display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
                                  <span>
                                    🗺️ ระดับพื้นที่:{' '}
                                    <strong>
                                      {ds.geoGranularity === 'province'
                                        ? 'รายจังหวัด (กรองตรงตาม ?province=)'
                                        : ds.geoGranularity === 'region'
                                          ? 'รายภูมิภาค (แปลง ?province= เป็นภูมิภาคอัตโนมัติ)'
                                          : 'ภาพรวมประเทศ/กลุ่มประชากร (คืนข้อมูลทั้งหมดแทนค่าว่าง)'}
                                    </strong>
                                  </span>
                                  {ds.hasPersonalData && (
                                    <span style={{ color: '#b45309', fontWeight: 700 }}>
                                      🔒 PDPA Protection: ตัด phone/email/username และ Mask ชื่อส่วนบุคคลอัตโนมัติ
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Endpoint Bar + Try It Live JSON/CSV + Download CSV */}
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  flexWrap: 'wrap',
                                  gap: '8px',
                                  background: '#0f172a',
                                  padding: '10px 14px',
                                  borderRadius: '10px'
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflowX: 'auto', flex: 1, minWidth: '240px' }}>
                                  <span style={{ background: '#8b5cf6', color: '#ffffff', fontSize: '11px', fontWeight: 800, padding: '2px 8px', borderRadius: '5px', flexShrink: 0 }}>
                                    GET
                                  </span>
                                  <code style={{ color: '#c4b5fd', fontSize: '12.5px', fontFamily: 'monospace', whiteSpace: 'nowrap' }}>
                                    {fullJsonUrl}
                                  </code>
                                </div>

                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0, flexWrap: 'wrap' }}>
                                  <button
                                    type="button"
                                    disabled={testingEndpointKey === testJsonKey}
                                    onClick={() => handleTryLiveEndpoint(testJsonKey, jsonPath, resultKey)}
                                    style={{
                                      padding: '6px 12px',
                                      borderRadius: '7px',
                                      border: 'none',
                                      background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                                      color: '#ffffff',
                                      fontSize: '12px',
                                      fontWeight: 800,
                                      cursor: testingEndpointKey === testJsonKey ? 'wait' : 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '5px',
                                      fontFamily: 'inherit'
                                    }}
                                  >
                                    <Play size={12} />
                                    <span>{testingEndpointKey === testJsonKey ? 'กำลังเรียก...' : 'ทดสอบ JSON สด'}</span>
                                  </button>

                                  <button
                                    type="button"
                                    disabled={testingEndpointKey === testCsvKey}
                                    onClick={() => handleTryLiveEndpoint(testCsvKey, csvPath, resultKey)}
                                    style={{
                                      padding: '6px 11px',
                                      borderRadius: '7px',
                                      border: '1px solid #64748b',
                                      background: '#1e293b',
                                      color: '#f8fafc',
                                      fontSize: '12px',
                                      fontWeight: 700,
                                      cursor: testingEndpointKey === testCsvKey ? 'wait' : 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '4px',
                                      fontFamily: 'inherit'
                                    }}
                                  >
                                    <FileSpreadsheet size={12} color="#34d399" />
                                    <span>{testingEndpointKey === testCsvKey ? 'กำลังเรียก...' : 'ดู CSV สด'}</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleDownloadDatasetCsv(ds.id)}
                                    style={{
                                      padding: '6px 11px',
                                      borderRadius: '7px',
                                      border: '1px solid rgba(56, 189, 248, 0.45)',
                                      background: 'rgba(14, 165, 233, 0.16)',
                                      color: '#7dd3fc',
                                      fontSize: '12px',
                                      fontWeight: 700,
                                      cursor: 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '4px',
                                      fontFamily: 'inherit'
                                    }}
                                  >
                                    <Download size={12} />
                                    <span>ดาวน์โหลด .CSV</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleDownloadDatasetJson(ds.id)}
                                    style={{
                                      padding: '6px 11px',
                                      borderRadius: '7px',
                                      border: '1px solid rgba(167, 139, 250, 0.5)',
                                      background: 'rgba(139, 92, 246, 0.2)',
                                      color: '#ddd6fe',
                                      fontSize: '12px',
                                      fontWeight: 700,
                                      cursor: 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '4px',
                                      fontFamily: 'inherit'
                                    }}
                                    title="ดาวน์โหลดชุดข้อมูลภายในนี้เป็นไฟล์ JSON (UTF-8)"
                                  >
                                    <Download size={12} />
                                    <span>ดาวน์โหลด .JSON</span>
                                  </button>
                                </div>
                              </div>

                              {/* Live Test Result Box */}
                              {activeRes && (
                                <LiveResponseBox
                                  result={activeRes}
                                  copied={copiedId === `ds-res-${ds.id}`}
                                  onCopy={() => copyText(activeRes.rawText, `ds-res-${ds.id}`)}
                                />
                              )}

                              {/* Schema + Query Params + 4-Language Snippets */}
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '12px' }}>
                                {/* Left: Parameters & Column Schema Preview */}
                                <div style={{ background: '#ffffff', borderRadius: '11px', border: '1px solid #cbd5e1', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                  <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    <Table2 size={15} color="#7c3aed" />
                                    <span>โครงสร้างคอลัมน์ (Schema Preview • {ds.columns.length} คอลัมน์)</span>
                                  </div>
                                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                                    {ds.columns.length > 0 ? (
                                      ds.columns.map((col) => (
                                        <span
                                          key={col.name}
                                          style={{
                                            fontSize: '11.5px',
                                            background: '#f5f3ff',
                                            color: '#5b21b6',
                                            border: '1px solid #ddd6fe',
                                            padding: '2px 8px',
                                            borderRadius: '6px',
                                            fontFamily: 'monospace',
                                            fontWeight: 700
                                          }}
                                        >
                                          {col.name}
                                          <span style={{ color: '#94a3b8', fontWeight: 500 }}>:{col.type}</span>
                                        </span>
                                      ))
                                    ) : (
                                      <span style={{ fontSize: '12px', color: '#64748b' }}>กด &ldquo;ทดสอบ JSON สด&rdquo; เพื่อดู Schema ล่าสุด</span>
                                    )}
                                  </div>

                                  <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>
                                    Query Parameters ที่รองรับ:
                                  </div>
                                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11.5px' }}>
                                    <tbody>
                                      <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                                        <td style={{ padding: '4px 6px', fontFamily: 'monospace', fontWeight: 700, color: '#b45309' }}>X-API-Key *</td>
                                        <td style={{ padding: '4px 6px', color: '#475569' }}>Header ยืนยันตัวตนหน่วยงาน</td>
                                      </tr>
                                      <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                                        <td style={{ padding: '4px 6px', fontFamily: 'monospace', fontWeight: 700, color: '#6d28d9' }}>province</td>
                                        <td style={{ padding: '4px 6px', color: '#475569' }}>ชื่อจังหวัด (เช่น <code>เชียงราย</code>) หรือ <code>all</code></td>
                                      </tr>
                                      <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                                        <td style={{ padding: '4px 6px', fontFamily: 'monospace', fontWeight: 700, color: '#6d28d9' }}>limit &amp; offset</td>
                                        <td style={{ padding: '4px 6px', color: '#475569' }}>แบ่งหน้า (ค่าเริ่มต้น 100 / สูงสุด 1,000 แถว)</td>
                                      </tr>
                                      <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                                        <td style={{ padding: '4px 6px', fontFamily: 'monospace', fontWeight: 700, color: '#6d28d9' }}>search</td>
                                        <td style={{ padding: '4px 6px', color: '#475569' }}>ค้นหาคำในทุกคอลัมน์ของแถวข้อมูล</td>
                                      </tr>
                                      <tr>
                                        <td style={{ padding: '4px 6px', fontFamily: 'monospace', fontWeight: 700, color: '#6d28d9' }}>format</td>
                                        <td style={{ padding: '4px 6px', color: '#475569' }}><code>json</code> (เริ่มต้น) หรือ <code>csv</code> (สูงสุด 5,000 แถว)</td>
                                      </tr>
                                    </tbody>
                                  </table>
                                </div>

                                {/* Right: 4-Language Snippets for Dataset API */}
                                <div style={{ background: '#0f172a', borderRadius: '11px', border: '1px solid #334155', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', background: '#1e293b', borderBottom: '1px solid #334155', flexWrap: 'wrap', gap: '6px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                                      {[
                                        { id: 'curl' as const, label: 'cURL' },
                                        { id: 'javascript' as const, label: 'JavaScript' },
                                        { id: 'python' as const, label: 'Python' },
                                        { id: 'powerbi' as const, label: 'Power BI / Excel' }
                                      ].map((tab) => (
                                        <button
                                          key={tab.id}
                                          type="button"
                                          onClick={() => setActiveCodeLang(tab.id)}
                                          style={{
                                            padding: '4px 9px',
                                            borderRadius: '6px',
                                            border: 'none',
                                            background: activeCodeLang === tab.id ? '#7c3aed' : 'transparent',
                                            color: activeCodeLang === tab.id ? '#ffffff' : '#94a3b8',
                                            fontSize: '11.5px',
                                            fontWeight: 800,
                                            cursor: 'pointer',
                                            fontFamily: 'inherit'
                                          }}
                                        >
                                          {tab.label}
                                        </button>
                                      ))}
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => copyText(snippets[activeCodeLang], `ds-code-${ds.id}-${activeCodeLang}`)}
                                      style={{ padding: '4px 9px', borderRadius: '6px', border: '1px solid #475569', background: '#0f172a', color: '#f8fafc', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', fontFamily: 'inherit' }}
                                    >
                                      {copiedId === `ds-code-${ds.id}-${activeCodeLang}` ? <Check size={12} color="#34d399" /> : <Copy size={12} />}
                                      <span>{copiedId === `ds-code-${ds.id}-${activeCodeLang}` ? 'คัดลอกโค้ดแล้ว' : 'คัดลอกโค้ด'}</span>
                                    </button>
                                  </div>
                                  <pre
                                    style={{
                                      margin: 0,
                                      padding: '12px 14px',
                                      color: '#e2e8f0',
                                      fontSize: '12px',
                                      lineHeight: 1.55,
                                      fontFamily: "'IBM Plex Sans Thai', monospace",
                                      overflowX: 'auto',
                                      whiteSpace: 'pre'
                                    }}
                                  >
                                    {snippets[activeCodeLang]}
                                  </pre>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* ===================================================================
            TAB C: STEP-BY-STEP API USAGE GUIDE (สอนวิธีใช้งาน Synergy + Datasets API)
        =================================================================== */}
        {activeSubTab === 'guide' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Part 1: 4 Easy Steps */}
            <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #cbd5e1', padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <BookOpen size={20} color="#059669" />
                <span>ส่วนที่ 1: ขั้นตอนเริ่มต้นใช้งาน Synergy Open API ทีละขั้น (4 ขั้นตอน)</span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
                {[
                  {
                    step: 'ขั้นที่ 1',
                    title: 'คัดลอก API Key ของหน่วยงาน',
                    desc: 'กดปุ่ม "คัดลอก API Key" ในกล่องด้านบน (ขึ้นต้นด้วย mdc_cri_...) เพื่อใช้ยืนยันสิทธิ์การเข้าถึงข้อมูลของสำนักงานวัฒนธรรมจังหวัดเชียงราย',
                    color: '#0284c7'
                  },
                  {
                    step: 'ขั้นที่ 2',
                    title: 'เลือก Endpoint Synergy หรือ Dataset ภายใน',
                    desc: 'เลือกแท็บ "หัวข้อ Synergy" (/api/v1/synergy/*) สำหรับบทวิเคราะห์พร้อม KPI หรือแท็บ "คลังข้อมูลภายในศูนย์คุณธรรม" (/api/v1/datasets/*) สำหรับตารางข้อมูลดิบ/สถิติจริง',
                    color: '#059669'
                  },
                  {
                    step: 'ขั้นที่ 3',
                    title: 'ส่งคำขอ GET พร้อม Header X-API-Key',
                    desc: 'แนบ Header "X-API-Key: <API_KEY>" และระบุ ?province=เชียงราย (หรือ all), ?limit=100, ?format=json หรือ ?format=csv ได้ตามต้องการ',
                    color: '#7c3aed'
                  },
                  {
                    step: 'ขั้นที่ 4',
                    title: 'นำผลลัพธ์ JSON หรือ CSV ไปใช้งานต่อ',
                    desc: 'ระบบคืนค่า JSON ที่มีทั้ง KPI/กราฟ (Synergy API) หรือ records + pagination พร้อม PDPA Masking (Datasets API) เชื่อมต่อเว็บจังหวัด, แอป, Power BI หรือ Excel ได้ทันที',
                    color: '#d97706'
                  }
                ].map((item) => (
                  <div
                    key={item.step}
                    style={{
                      background: '#f8fafc',
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      borderTop: `4px solid ${item.color}`,
                      padding: '14px 16px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px'
                    }}
                  >
                    <span style={{ fontSize: '11.5px', fontWeight: 800, color: item.color }}>{item.step}</span>
                    <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a' }}>{item.title}</div>
                    <div style={{ fontSize: '12.5px', color: '#475569', lineHeight: 1.55 }}>{item.desc}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Part 2: No-Code Guide for Power BI & Excel + Quick cURL */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '16px' }}>
              <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #cbd5e1', padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ fontSize: '15.5px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '7px' }}>
                  <FileSpreadsheet size={18} color="#059669" />
                  <span>ส่วนที่ 2: วิธีเชื่อมต่อเข้า Excel / Power BI (ไม่ต้องเขียนโปรแกรม)</span>
                </div>
                <ol style={{ margin: 0, paddingLeft: '20px', fontSize: '13px', color: '#334155', lineHeight: 1.7 }}>
                  <li>เปิด <strong>Power BI Desktop</strong> หรือ <strong>Microsoft Excel</strong> → ไปที่เมนู <strong>Data (ข้อมูล)</strong> → เลือก <strong>Get Data → From Web (จากเว็บ)</strong></li>
                  <li>เลือกโหมด <strong>Advanced (ขั้นสูง)</strong></li>
                  <li>ช่อง <strong>URL parts</strong>: วางลิงก์ Endpoint เช่น
                    <br />• Synergy API: <code>{baseOrigin}/api/v1/synergy/topics/syn_discipline_traffic?province=เชียงราย</code>
                    <br />• MDC Dataset (CSV เปิดเป็นตารางตรง): <code>{baseOrigin}/api/v1/datasets/mdc_moral_regional_breakdown?province=เชียงราย&amp;format=csv</code>
                  </li>
                  <li>ช่อง <strong>HTTP request header parameters</strong>:
                    <br />• ช่องซ้ายพิมพ์ <code>X-API-Key</code>
                    <br />• ช่องขวาวาง API Key ของสำนักงานวัฒนธรรมจังหวัดเชียงราย
                  </li>
                  <li>กด <strong>OK</strong> → เลือกคลิกฟิลด์ <code>kpis</code> หรือ <code>chartData</code> → กด <strong>To Table</strong> เพื่อสร้างกราฟและอัปเดตข้อมูลอัตโนมัติ (Refresh) ได้ตลอดเวลา</li>
                </ol>
              </div>

              <div style={{ background: '#0f172a', borderRadius: '16px', border: '1px solid #334155', padding: '18px 20px', color: '#f8fafc', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                  <div style={{ fontSize: '15px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '7px' }}>
                    <Terminal size={17} color="#38bdf8" />
                    <span>ตัวอย่างคำสั่งทดสอบรวดเร็ว (Quick Start)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(sampleGuideSnippets.curl, 'guide-curl')}
                    style={{ padding: '4px 10px', borderRadius: '7px', border: '1px solid #475569', background: '#1e293b', color: '#ffffff', fontSize: '12px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', fontFamily: 'inherit' }}
                  >
                    {copiedId === 'guide-curl' ? <Check size={12} color="#34d399" /> : <Copy size={12} />}
                    <span>{copiedId === 'guide-curl' ? 'คัดลอกแล้ว' : 'คัดลอก cURL'}</span>
                  </button>
                </div>
                <pre style={{ margin: 0, padding: '12px', background: '#020617', borderRadius: '10px', color: '#7dd3fc', fontSize: '12px', overflowX: 'auto', lineHeight: 1.55 }}>
                  {sampleGuideSnippets.curl}
                </pre>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginTop: '4px' }}>
                  <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#c4b5fd' }}>
                    ตัวอย่างเรียกคลังข้อมูลภายในศูนย์คุณธรรม (MDC Datasets API):
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText(sampleDatasetGuideSnippets.curl, 'guide-ds-curl')}
                    style={{ padding: '3px 9px', borderRadius: '6px', border: '1px solid #475569', background: '#1e293b', color: '#ffffff', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', fontFamily: 'inherit' }}
                  >
                    {copiedId === 'guide-ds-curl' ? <Check size={12} color="#34d399" /> : <Copy size={12} />}
                    <span>{copiedId === 'guide-ds-curl' ? 'คัดลอกแล้ว' : 'คัดลอก Dataset cURL'}</span>
                  </button>
                </div>
                <pre style={{ margin: 0, padding: '12px', background: '#020617', borderRadius: '10px', color: '#c4b5fd', fontSize: '12px', overflowX: 'auto', lineHeight: 1.55 }}>
                  {sampleDatasetGuideSnippets.curl}
                </pre>
                <div style={{ fontSize: '12px', color: '#cbd5e1', lineHeight: 1.55 }}>
                  💡 <strong>Tips สำหรับนักพัฒนาเว็บ:</strong> Open API เปิด <code>CORS (Access-Control-Allow-Origin: *)</code> ไว้แล้ว สามารถเรียกผ่าน <code>fetch()</code> จากหน้าเว็บของสำนักงานวัฒนธรรมจังหวัดเชียงรายได้โดยตรง หรือเก็บ Key ไว้ฝั่ง Backend Proxy เพื่อความปลอดภัยสูงสุด
                </div>
              </div>
            </div>

            {/* Part 3: Response JSON Schema Table (Synergy + Internal Datasets) */}
            <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #cbd5e1', overflow: 'hidden' }}>
              <div style={{ padding: '14px 20px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', fontSize: '15.5px', fontWeight: 800, color: '#0f172a' }}>
                ส่วนที่ 3ก: โครงสร้างข้อมูล JSON ของ Synergy API (/api/v1/synergy/*)
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ background: '#0f172a', color: '#ffffff' }}>
                      <th style={{ padding: '9px 14px', textAlign: 'left' }}>ชื่อฟิลด์ (JSON Field)</th>
                      <th style={{ padding: '9px 14px', textAlign: 'left' }}>ชนิดข้อมูล</th>
                      <th style={{ padding: '9px 14px', textAlign: 'left' }}>ความหมายและการนำไปใช้งาน</th>
                    </tr>
                  </thead>
                  <tbody>
                    {RESPONSE_SCHEMA_DOCS.map((row, i) => (
                      <tr key={row.field} style={{ background: i % 2 === 0 ? '#ffffff' : '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                        <td style={{ padding: '8px 14px', fontFamily: 'monospace', fontWeight: 800, color: '#0369a1' }}>{row.field}</td>
                        <td style={{ padding: '8px 14px', fontFamily: 'monospace', color: '#6d28d9', fontWeight: 700 }}>{row.type}</td>
                        <td style={{ padding: '8px 14px', color: '#334155' }}>{row.desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #ddd6fe', overflow: 'hidden' }}>
              <div style={{ padding: '14px 20px', background: '#f5f3ff', borderBottom: '1px solid #ddd6fe', fontSize: '15.5px', fontWeight: 800, color: '#4c1d95' }}>
                ส่วนที่ 3ข: โครงสร้างข้อมูล JSON ของคลังชุดข้อมูลภายในศูนย์คุณธรรม (/api/v1/datasets/:datasetId)
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ background: '#4c1d95', color: '#ffffff' }}>
                      <th style={{ padding: '9px 14px', textAlign: 'left' }}>ชื่อฟิลด์ (JSON Field)</th>
                      <th style={{ padding: '9px 14px', textAlign: 'left' }}>ชนิดข้อมูล</th>
                      <th style={{ padding: '9px 14px', textAlign: 'left' }}>ความหมายและการนำไปใช้งาน</th>
                    </tr>
                  </thead>
                  <tbody>
                    {DATASET_RESPONSE_SCHEMA_DOCS.map((row, i) => (
                      <tr key={row.field} style={{ background: i % 2 === 0 ? '#ffffff' : '#faf5ff', borderBottom: '1px solid #ede9fe' }}>
                        <td style={{ padding: '8px 14px', fontFamily: 'monospace', fontWeight: 800, color: '#6d28d9' }}>{row.field}</td>
                        <td style={{ padding: '8px 14px', fontFamily: 'monospace', color: '#0369a1', fontWeight: 700 }}>{row.type}</td>
                        <td style={{ padding: '8px 14px', color: '#334155' }}>{row.desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Part 4: HTTP Status Codes & Security Best Practices */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '16px' }}>
              <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #cbd5e1', padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ fontSize: '15.5px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '7px' }}>
                  <AlertTriangle size={17} color="#d97706" />
                  <span>ส่วนที่ 4: รหัสสถานะ HTTP และการแก้ไขปัญหา</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {HTTP_STATUS_DOCS.map((s) => (
                    <div key={s.code} style={{ padding: '10px 12px', borderRadius: '10px', background: s.bg, border: `1px solid ${s.color}33` }}>
                      <div style={{ fontSize: '13px', fontWeight: 800, color: s.color }}>{s.code} — {s.meaning}</div>
                      <div style={{ fontSize: '12.5px', color: '#334155', marginTop: '2px' }}>วิธีแก้: {s.fix}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #cbd5e1', padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ fontSize: '15.5px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '7px' }}>
                  <ShieldCheck size={18} color="#059669" />
                  <span>แนวทางรักษาความปลอดภัยของ API Key</span>
                </div>
                <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '13px', color: '#334155', lineHeight: 1.75 }}>
                  <li><strong>ไม่เผยแพร่ API Key ในโค้ดสาธารณะ</strong> (เช่น GitHub Public Repository) ควรเก็บในตัวแปรสภาพแวดล้อม <code>.env</code></li>
                  <li><strong>ส่ง Key ผ่าน HTTP Header (<code>X-API-Key</code>)</strong> เสมอ หลีกเลี่ยงการส่งผ่าน Query URL บนระบบที่บันทึก Access Log สาธารณะ</li>
                  <li><strong>เปลี่ยน Key ทันทีเมื่อสงสัยว่ามีการรั่วไหล</strong> โดยกดปุ่ม <strong>&ldquo;สร้าง Key ใหม่&rdquo;</strong> ด้านบน ระบบจะยกเลิก Key เดิมบน PostgreSQL ทันที</li>
                  <li><strong>ตรวจสอบจำนวนการเรียกใช้สะสม</strong> ได้จากตัวเลขบนแถบหน่วยงานเพื่อติดตามการใช้งานของระบบเชื่อมต่อ</li>
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const LiveResponseBox: React.FC<{
  result: LiveApiTestResult;
  copied: boolean;
  onCopy: () => void;
}> = ({ result, copied, onCopy }) => {
  return (
    <div style={{ background: '#020617', borderRadius: '11px', border: `1.5px solid ${result.ok ? '#10b981' : '#ef4444'}`, overflow: 'hidden' }}>
      <div style={{ padding: '7px 12px', background: result.ok ? 'rgba(16,185,129,0.16)' : 'rgba(239,68,68,0.18)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', fontWeight: 800 }}>
          <span style={{ color: result.ok ? '#34d399' : '#fca5a5' }}>
            HTTP {result.status} {result.statusText}
          </span>
          <span style={{ color: '#94a3b8' }}>• {result.latencyMs} ms • ทดสอบเมื่อ {result.testedAt}</span>
        </div>
        <button
          type="button"
          onClick={onCopy}
          style={{ padding: '3px 9px', borderRadius: '6px', border: '1px solid #475569', background: '#0f172a', color: '#f8fafc', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', fontFamily: 'inherit' }}
        >
          {copied ? <Check size={12} color="#34d399" /> : <Copy size={12} />}
          <span>{copied ? (result.isCsv ? 'คัดลอก CSV แล้ว' : 'คัดลอก JSON แล้ว') : (result.isCsv ? 'คัดลอก CSV' : 'คัดลอก JSON')}</span>
        </button>
      </div>
      <pre
        style={{
          margin: 0,
          padding: '12px 14px',
          maxHeight: '320px',
          overflow: 'auto',
          color: '#a7f3d0',
          fontSize: '12px',
          lineHeight: 1.5,
          fontFamily: "'IBM Plex Sans Thai', monospace"
        }}
      >
        {result.rawText}
      </pre>
    </div>
  );
};
