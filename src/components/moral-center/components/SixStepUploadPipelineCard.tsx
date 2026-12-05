import React from 'react';
import {
  CheckCircle2,
  RefreshCw,
  FileText,
  Download,
  FileSpreadsheet,
  Terminal,
  ShieldCheck,
  Layers
} from 'lucide-react';
import {
  downloadPrepLogFile,
  downloadRowsAsCsv,
  downloadRowsAsXlsx,
  type SixStepPrepReport,
  type PrepLogEntry
} from '../data/sixStepDataPrepEngine';

export interface SixStepUploadPipelineCardProps {
  isRunning: boolean;
  overallProgress: number; // 0..100
  stepPercents: Record<number, number>; // { 1: 0..100, ..., 6: 0..100 }
  activeStepNumber: number; // 1..6
  liveStatusText: string;
  liveLogs: PrepLogEntry[];
  report: SixStepPrepReport | null;
}

const SIX_STEP_META: Array<{
  step: 1 | 2 | 3 | 4 | 5 | 6;
  title: string;
  english: string;
  desc: string;
}> = [
  {
    step: 1,
    title: '1. รวบรวม คัดกรอง และสำรองข้อมูลดิบ',
    english: 'Collection & Staging',
    desc: 'รวมไฟล์ต้นทาง, สำรอง Raw Backup แบบอ่านอย่างเดียว, ตัดคอลัมน์ว่าง/ขยะ'
  },
  {
    step: 2,
    title: '2. จัดการความปลอดภัยและข้อมูลส่วนบุคคล',
    english: 'Privacy & Masking (PII)',
    desc: 'สแกนคอลัมน์ PII (ชื่อ-สกุล, เลขบัตร, เบอร์, อีเมล) และ Mask/แปลงรหัสแทนตัวตน'
  },
  {
    step: 3,
    title: '3. สำรวจสภาพข้อมูลเบื้องต้น',
    english: 'Data Profiling & Dictionary',
    desc: 'ตรวจ Data Types, สแกนค่าว่าง %, Min/Max และสร้างพจนานุกรมข้อมูล (Data Dictionary)'
  },
  {
    step: 4,
    title: '4. ทำความสะอาดข้อมูล',
    english: 'Data Cleansing',
    desc: 'ลบแถวซ้ำ, จัดการค่าว่าง, Trim ช่องว่าง, ปรับมาตรฐานจังหวัด 77 จว., ปี พ.ศ. และวันที่'
  },
  {
    step: 5,
    title: '5. จัดโครงสร้างและผสานข้อมูล',
    english: 'Structuring & Tidy Data',
    desc: 'จัดตารางมาตรฐาน Tidy Data, ตัดแถวผลรวม (Total), กำหนด Join Key และความละเอียด'
  },
  {
    step: 6,
    title: '6. ตรวจสอบความถูกต้องและส่งมอบ',
    english: 'Validation & Sign-off',
    desc: 'กระทบยอด (Reconciliation) กับต้นฉบับ, ล็อกไฟล์และตั้งชื่อเวอร์ชันพร้อมส่งมอบ'
  }
];

export const SixStepUploadPipelineCard: React.FC<SixStepUploadPipelineCardProps> = ({
  isRunning,
  overallProgress,
  stepPercents,
  activeStepNumber,
  liveStatusText,
  liveLogs,
  report
}) => {
  const isFinished = !isRunning && Boolean(report) && overallProgress >= 100;

  return (
    <div
      style={{
        background: isFinished ? '#ffffff' : '#f0f9ff',
        borderRadius: '16px',
        border: isFinished ? '1.5px solid #86efac' : '1.5px solid #38bdf8',
        padding: '20px',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        boxShadow: isFinished
          ? '0 4px 18px rgba(16, 185, 129, 0.08)'
          : '0 4px 18px rgba(2, 132, 199, 0.08)'
      }}
    >
      {/* Overall Progress Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {isFinished ? (
            <CheckCircle2 size={20} color="#059669" />
          ) : (
            <RefreshCw size={20} color="#0284c7" className="spin" />
          )}
          <div>
            <div style={{ fontSize: '15px', fontWeight: 800, color: isFinished ? '#065f46' : '#0369a1' }}>
              {liveStatusText || 'กำลังประมวลผลการเตรียมข้อมูล 6 ขั้นตอนเต็มรูปแบบ...'}
            </div>
            <div style={{ fontSize: '11px', color: '#64748b' }}>
              มาตรฐาน MDC 6-Step Data Preparation & Governance Pipeline (Collection → PII Masking → Profiling → Cleansing → Tidy Data → Reconciliation)
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {isFinished && report && (
            <span
              style={{
                fontSize: '11px',
                fontWeight: 800,
                padding: '4px 11px',
                borderRadius: '10px',
                background: report.reconciliation.passed ? '#dcfce7' : '#fef3c7',
                color: report.reconciliation.passed ? '#15803d' : '#b45309'
              }}
            >
              {report.reconciliation.passed ? '✅ กระทบยอดผ่าน 100%' : '⚠️ ควรตรวจยอดซ้ำ'} • Health {report.healthMetrics.completenessRate}%
            </span>
          )}
          <span style={{ fontSize: '18px', fontWeight: 900, color: isFinished ? '#059669' : '#0284c7' }}>
            {overallProgress}%
          </span>
        </div>
      </div>

      {/* Overall Progress Bar */}
      <div style={{ width: '100%', height: '11px', background: isFinished ? '#dcfce7' : '#e0f2fe', borderRadius: '999px', overflow: 'hidden' }}>
        <div
          style={{
            width: `${overallProgress}%`,
            height: '100%',
            background: isFinished
              ? 'linear-gradient(90deg, #10b981 0%, #059669 100%)'
              : 'linear-gradient(90deg, #0284c7 0%, #06b6d4 50%, #10b981 100%)',
            borderRadius: '999px',
            transition: 'width 0.25s ease'
          }}
        />
      </div>

      {/* 6 Individual Per-Step Progress Bars + Descriptions */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '10px' }}>
        {SIX_STEP_META.map((meta) => {
          const pct = Math.min(100, Math.max(0, stepPercents[meta.step] ?? 0));
          const isDone = pct >= 100;
          const isActive = !isDone && (pct > 0 || activeStepNumber === meta.step);
          const completedStepDetail = report?.steps.find((s) => s.stepNumber === meta.step);

          return (
            <div
              key={meta.step}
              style={{
                padding: '12px 14px',
                borderRadius: '12px',
                border: isDone
                  ? '1.5px solid #86efac'
                  : isActive
                    ? '1.5px solid #38bdf8'
                    : '1px solid #e2e8f0',
                background: isDone ? '#f0fdf4' : isActive ? '#ffffff' : '#f8fafc',
                display: 'flex',
                flexDirection: 'column',
                gap: '7px',
                transition: 'all 0.2s ease'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                  {isDone ? (
                    <CheckCircle2 size={14} color="#16a34a" style={{ flexShrink: 0 }} />
                  ) : isActive ? (
                    <RefreshCw size={13} color="#0284c7" className="spin" style={{ flexShrink: 0 }} />
                  ) : (
                    <span style={{ fontSize: '12px', flexShrink: 0 }}>⏳</span>
                  )}
                  <span
                    style={{
                      fontSize: '12px',
                      fontWeight: 800,
                      color: isDone ? '#065f46' : isActive ? '#0369a1' : '#64748b'
                    }}
                  >
                    {meta.title}
                  </span>
                </div>

                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 900,
                    padding: '1px 7px',
                    borderRadius: '8px',
                    background: isDone ? '#dcfce7' : isActive ? '#e0f2fe' : '#e2e8f0',
                    color: isDone ? '#15803d' : isActive ? '#0369a1' : '#64748b',
                    flexShrink: 0
                  }}
                >
                  {pct}%
                </span>
              </div>

              {/* Per-Step Progress Bar Track */}
              <div style={{ width: '100%', height: '6px', borderRadius: '999px', background: '#e2e8f0', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${pct}%`,
                    height: '100%',
                    borderRadius: '999px',
                    background: isDone ? '#10b981' : '#0284c7',
                    transition: 'width 0.22s ease'
                  }}
                />
              </div>

              {/* Step Action Description */}
              <div style={{ fontSize: '11px', color: '#475569', lineHeight: '1.45' }}>
                {isDone && completedStepDetail ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <div style={{ fontWeight: 700, color: '#047857' }}>✓ {completedStepDetail.outputLabel}</div>
                    {completedStepDetail.actionsPerformed.slice(0, 2).map((act, i) => (
                      <div key={i} style={{ color: '#475569' }}>• {act}</div>
                    ))}
                  </div>
                ) : (
                  <span>{meta.desc}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Execution Log File List */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 800, color: '#0f172a' }}>
            <Terminal size={14} color="#0f172a" />
            <span>รายการ Log File การดำเนินการแต่ละขั้นตอน ({liveLogs.length} รายการ)</span>
          </div>

          {isFinished && report && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => downloadPrepLogFile(report)}
                style={{
                  padding: '5px 10px',
                  borderRadius: '7px',
                  border: '1px solid #93c5fd',
                  background: '#eff6ff',
                  color: '#1d4ed8',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <FileText size={12} />
                <span>โหลด Log (.log)</span>
              </button>
              <button
                type="button"
                onClick={() => downloadRowsAsCsv(report.cleansedRows, report.cleanCsvFileName)}
                style={{
                  padding: '5px 10px',
                  borderRadius: '7px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#0f172a',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <Download size={12} color="#0284c7" />
                <span>โหลด .CSV พร้อมใช้</span>
              </button>
              <button
                type="button"
                onClick={() => downloadRowsAsXlsx(report.cleansedRows, report.cleanXlsxFileName, 'Cleansed_Master')}
                style={{
                  padding: '5px 10px',
                  borderRadius: '7px',
                  border: '1px solid #86efac',
                  background: '#f0fdf4',
                  color: '#065f46',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <FileSpreadsheet size={12} color="#059669" />
                <span>โหลด .XLSX พร้อมใช้</span>
              </button>
            </div>
          )}
        </div>

        <div
          style={{
            background: '#0f172a',
            color: '#e2e8f0',
            borderRadius: '11px',
            padding: '12px 14px',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
            fontSize: '11px',
            lineHeight: '1.6',
            maxHeight: '210px',
            overflowY: 'auto'
          }}
        >
          {liveLogs.length === 0 ? (
            <div style={{ color: '#94a3b8' }}>กำลังเตรียมเริ่มรัน Pipeline 6 ขั้นตอน...</div>
          ) : (
            liveLogs.map((entry) => {
              const badgeColor =
                entry.level === 'SUCCESS'
                  ? '#34d399'
                  : entry.level === 'SECURITY'
                    ? '#f472b6'
                    : entry.level === 'WARN'
                      ? '#fbbf24'
                      : '#38bdf8';
              return (
                <div
                  key={entry.id}
                  style={{
                    display: 'flex',
                    gap: '8px',
                    alignItems: 'flex-start',
                    borderBottom: '1px solid rgba(148,163,184,0.12)',
                    padding: '3px 0'
                  }}
                >
                  <span style={{ color: '#94a3b8', flexShrink: 0 }}>[{entry.timestamp}]</span>
                  <span style={{ color: '#cbd5e1', fontWeight: 700, flexShrink: 0 }}>[STEP {entry.stepNumber}/6]</span>
                  <span style={{ color: badgeColor, fontWeight: 800, flexShrink: 0 }}>[{entry.level}]</span>
                  <span style={{ color: '#f8fafc' }}>{entry.message}</span>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Post-completion Summary Strip: Input -> Output Overview */}
      {isFinished && report && (
        <div
          style={{
            padding: '12px 14px',
            borderRadius: '11px',
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px',
            fontSize: '12px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <ShieldCheck size={15} color="#059669" />
            <span>
              <strong>กระทบยอด (Reconciliation):</strong> ต้นฉบับ {report.reconciliation.rawRowCount} แถว − ลบซ้ำ {report.reconciliation.duplicateRowsRemoved} − ตัดแถว Total {report.reconciliation.totalSummaryRowsRemoved} = <strong>{report.reconciliation.cleanRowCount} แถวพร้อมใช้</strong>
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#475569' }}>
            <Layers size={13} color="#0284c7" />
            <span>เวอร์ชันล็อก: <code>{report.cleanCsvFileName}</code></span>
          </div>
        </div>
      )}
    </div>
  );
};
