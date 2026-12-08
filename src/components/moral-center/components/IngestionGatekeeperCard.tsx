import React, { useState } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  XCircle,
  ChevronDown,
  ChevronUp,
  Activity,
  MapPin,
  Copy,
  FileWarning
} from 'lucide-react';
import type { IngestionGatekeeperReport } from '../data/dataQualityProfiler';

export interface IngestionGatekeeperCardProps {
  report: IngestionGatekeeperReport;
  title?: string;
}

/**
 * ด่านที่ 1: Gatekeeper Card (Soft Warning) แสดงทันทีตอนนำเข้าไฟล์หรือดึงข้อมูล API
 * คัดกรอง Completeness, แถว/Key ซ้ำ, เซลล์ผิดรูปแบบ, 77 จังหวัด/ปี และ PSI Data Drift โดยไม่บล็อกการนำเข้า
 */
export const IngestionGatekeeperCard: React.FC<IngestionGatekeeperCardProps> = ({
  report,
  title = 'ด่านที่ 1: ตรวจสอบโครงสร้างก่อนนำเข้า (Ingestion Gatekeeper — Soft Warning)'
}) => {
  const [showColumnsDetail, setShowColumnsDetail] = useState<boolean>(false);

  const statusMeta =
    report.overallStatus === 'pass'
      ? { bg: '#ecfdf5', border: '#6ee7b7', color: '#047857', label: 'โครงสร้างพร้อมนำเข้าและ Cleansing', icon: ShieldCheck }
      : report.overallStatus === 'warning'
        ? { bg: '#fffbeb', border: '#fcd34d', color: '#b45309', label: 'พบจุดควรตรวจสอบก่อน Cleansing (Soft Warning)', icon: AlertTriangle }
        : { bg: '#fef2f2', border: '#fca5a5', color: '#b91c1c', label: 'พบปัญหาโครงสร้างสำคัญ แนะนำตรวจก่อนนำเข้า', icon: XCircle };

  const StatusIcon = statusMeta.icon;

  return (
    <div
      style={{
        borderRadius: '14px',
        background: statusMeta.bg,
        border: `1.5px solid ${statusMeta.border}`,
        padding: '16px 18px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        fontFamily: "'Kanit', sans-serif"
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
          <StatusIcon size={19} color={statusMeta.color} />
          <div>
            <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>{title}</div>
            <div style={{ fontSize: '13px', fontWeight: 700, color: statusMeta.color }}>{statusMeta.label}</div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowColumnsDetail((v) => !v)}
          style={{
            padding: '6px 12px',
            borderRadius: '8px',
            border: '1px solid #cbd5e1',
            background: '#ffffff',
            color: '#334155',
            fontSize: '13px',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            fontFamily: 'inherit'
          }}
        >
          <span>รายละเอียดรายคอลัมน์ ({report.totalColumns})</span>
          {showColumnsDetail ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </button>
      </div>

      {/* 4 Gatekeeper KPI Pills */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px' }}>
        <div style={{ background: '#ffffff', borderRadius: '10px', padding: '10px 13px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '12.5px', color: '#64748b', fontWeight: 700 }}>ความครบถ้วน (Completeness)</div>
          <div style={{ fontSize: '21px', fontWeight: 800, color: report.completenessRate >= 95 ? '#059669' : report.completenessRate >= 80 ? '#d97706' : '#dc2626' }}>
            {report.completenessRate}%
          </div>
          <div style={{ fontSize: '12px', color: '#64748b' }}>
            {report.highMissingColumns.length > 0
              ? `${report.highMissingColumns.length} คอลัมน์ว่างเกิน 20%`
              : 'ไม่มีคอลัมน์ว่างผิดปกติ'}
          </div>
        </div>

        <div style={{ background: '#ffffff', borderRadius: '10px', padding: '10px 13px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '12.5px', color: '#64748b', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
            <Copy size={13} /> แถว / Key ซ้ำ (Uniqueness)
          </div>
          <div style={{ fontSize: '21px', fontWeight: 800, color: report.duplicateRowsCount === 0 && report.duplicateKeyCount === 0 ? '#059669' : '#d97706' }}>
            {report.duplicateRowsCount} / {report.duplicateKeyCount}
          </div>
          <div style={{ fontSize: '12px', color: '#64748b' }}>แถวซ้ำทั้งหมด / พื้นที่+ปีซ้ำ</div>
        </div>

        <div style={{ background: '#ffffff', borderRadius: '10px', padding: '10px 13px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '12.5px', color: '#64748b', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
            <FileWarning size={13} /> ผิดรูปแบบ (Validity)
          </div>
          <div style={{ fontSize: '21px', fontWeight: 800, color: report.invalidCellsCount === 0 ? '#059669' : '#dc2626' }}>
            {report.invalidCellsCount} เซลล์
          </div>
          <div style={{ fontSize: '12px', color: '#64748b' }}>ข้อความปนตัวเลข / ค่านอกช่วง</div>
        </div>

        <div style={{ background: '#ffffff', borderRadius: '10px', padding: '10px 13px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '12.5px', color: '#64748b', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
            <MapPin size={13} /> ตรวจจับ 77 จังหวัด / ปี
          </div>
          <div style={{ fontSize: '21px', fontWeight: 800, color: report.detectedProvinceCount >= 70 ? '#059669' : report.detectedProvinceCount > 0 ? '#0284c7' : '#64748b' }}>
            {report.detectedProvinceCount} / 77 จว.
          </div>
          <div style={{ fontSize: '12px', color: '#64748b' }}>
            {report.detectedYears.length > 0 ? `ปี พ.ศ. ${report.detectedYears.join(', ')}` : 'ไม่พบคอลัมน์ปี'}
          </div>
        </div>
      </div>

      {/* PSI Data Drift Banner (when updating existing dataset / API Sync) */}
      {report.psiDrift && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: '10px',
            background:
              report.psiDrift.status === 'stable'
                ? '#ecfdf5'
                : report.psiDrift.status === 'moderate_shift'
                  ? '#fef3c7'
                  : '#fee2e2',
            border:
              report.psiDrift.status === 'stable'
                ? '1px solid #6ee7b7'
                : report.psiDrift.status === 'moderate_shift'
                  ? '1px solid #fbbf24'
                  : '1px solid #f87171',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px', color: '#0f172a' }}>
            <Activity size={16} color={report.psiDrift.status === 'stable' ? '#059669' : report.psiDrift.status === 'moderate_shift' ? '#d97706' : '#dc2626'} />
            <span>
              <strong>PSI Data Drift ({report.psiDrift.psiValue}):</strong> {report.psiDrift.detail}
            </span>
          </div>
          <span
            style={{
              fontSize: '12px',
              fontWeight: 800,
              padding: '3px 10px',
              borderRadius: '999px',
              background: '#ffffff',
              color:
                report.psiDrift.status === 'stable'
                  ? '#047857'
                  : report.psiDrift.status === 'moderate_shift'
                    ? '#b45309'
                    : '#b91c1c'
            }}
          >
            {report.psiDrift.label}
          </span>
        </div>
      )}

      {/* Warnings List */}
      {report.warningsSummary.length > 0 && (
        <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '13.5px', color: '#334155', lineHeight: 1.65 }}>
          {report.warningsSummary.map((w, i) => (
            <li key={i}>{w}</li>
          ))}
        </ul>
      )}

      {/* Expandable Per-Column Breakdown */}
      {showColumnsDetail && (
        <div style={{ background: '#ffffff', borderRadius: '10px', border: '1px solid #e2e8f0', overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ background: '#f1f5f9', color: '#0f172a' }}>
                <th style={{ padding: '7px 10px', textAlign: 'left', fontWeight: 800 }}>ชื่อคอลัมน์</th>
                <th style={{ padding: '7px 10px', textAlign: 'left', fontWeight: 800 }}>ชนิดที่ตรวจพบ</th>
                <th style={{ padding: '7px 10px', textAlign: 'right', fontWeight: 800 }}>ค่าว่าง (%)</th>
                <th style={{ padding: '7px 10px', textAlign: 'right', fontWeight: 800 }}>ผิดรูปแบบ</th>
              </tr>
            </thead>
            <tbody>
              {report.columnChecks.map((c) => (
                <tr key={c.columnName} style={{ borderTop: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '6px 10px', fontWeight: 700, color: '#0f172a' }}>{c.columnName}</td>
                  <td style={{ padding: '6px 10px', color: '#475569' }}>
                    {c.inferredType === 'province'
                      ? 'พื้นที่/จังหวัด'
                      : c.inferredType === 'year'
                        ? 'ปี (พ.ศ./ค.ศ.)'
                        : c.inferredType === 'number'
                          ? 'ตัวเลข'
                          : 'ข้อความ'}
                  </td>
                  <td style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 700, color: c.missingPct > 20 ? '#dc2626' : '#334155' }}>
                    {c.missingCount} ({c.missingPct}%)
                  </td>
                  <td style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 700, color: c.invalidFormatCount > 0 ? '#dc2626' : '#059669' }}>
                    {c.invalidFormatCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
