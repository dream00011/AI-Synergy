import React, { useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Clock, X, AlertTriangle, Check } from 'lucide-react';

export interface ThaiWeekdayOption {
  key: 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday';
  shortLabel: string;
  fullLabel: string;
}

export const THAI_WEEKDAYS: ThaiWeekdayOption[] = [
  { key: 'monday', shortLabel: 'จ.', fullLabel: 'จันทร์' },
  { key: 'tuesday', shortLabel: 'อ.', fullLabel: 'อังคาร' },
  { key: 'wednesday', shortLabel: 'พ.', fullLabel: 'พุธ' },
  { key: 'thursday', shortLabel: 'พฤ.', fullLabel: 'พฤหัสบดี' },
  { key: 'friday', shortLabel: 'ศ.', fullLabel: 'ศุกร์' },
  { key: 'saturday', shortLabel: 'ส.', fullLabel: 'เสาร์' },
  { key: 'sunday', shortLabel: 'อา.', fullLabel: 'อาทิตย์' }
];

const THAI_MONTHS_FULL = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม'
];

const THAI_MONTHS_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.'
];

const CALENDAR_DAY_HEADERS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];

export function formatThaiDateShort(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}/.test(isoDate)) return isoDate;
  const [yStr, mStr, dStr] = isoDate.slice(0, 10).split('-');
  const year = Number(yStr);
  const monthIdx = Number(mStr) - 1;
  const day = Number(dStr);
  if (Number.isNaN(year) || monthIdx < 0 || monthIdx > 11 || Number.isNaN(day)) return isoDate;
  return `${day} ${THAI_MONTHS_SHORT[monthIdx]} ${year + 543}`;
}

export function formatScheduleSummary(sched: {
  scheduleType?: string;
  scheduleTime?: string;
  scheduleDays?: string[];
  customDates?: string[];
}): { badge: string; detail: string; badgeBg: string; badgeColor: string } {
  const timeStr = sched.scheduleTime || '02:00';
  const type = sched.scheduleType || 'daily';

  if (type === 'weekly') {
    const selected = Array.isArray(sched.scheduleDays) ? sched.scheduleDays : [];
    const orderedLabels = THAI_WEEKDAYS.filter((w) => selected.includes(w.key)).map((w) => w.shortLabel);
    const daysText = orderedLabels.length > 0 ? orderedLabels.join(', ') : 'ยังไม่ระบุวัน';
    return {
      badge: 'รายสัปดาห์',
      detail: `${daysText} • เวลา ${timeStr} น. (เวลาไทย)`,
      badgeBg: '#e0f2fe',
      badgeColor: '#0369a1'
    };
  }

  if (type === 'custom_calendar') {
    const rawDates = Array.isArray(sched.customDates) ? sched.customDates.filter(Boolean).sort() : [];
    let datesText = 'ยังไม่เลือกวันที่';
    if (rawDates.length > 0) {
      const shown = rawDates.slice(0, 3).map(formatThaiDateShort).join(', ');
      datesText = rawDates.length > 3 ? `${shown} (+อีก ${rawDates.length - 3} วัน)` : shown;
    }
    return {
      badge: 'ปฏิทินกำหนดเอง',
      detail: `${datesText} • เวลา ${timeStr} น. (เวลาไทย)`,
      badgeBg: '#ede9fe',
      badgeColor: '#6d28d9'
    };
  }

  return {
    badge: 'รายวัน',
    detail: `ทุกวัน • เวลา ${timeStr} น. (เวลาไทย)`,
    badgeBg: '#dcfce7',
    badgeColor: '#15803d'
  };
}

function toIsoDate(year: number, monthIdx: number, day: number): string {
  const y = String(year);
  const m = String(monthIdx + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface ApiSchedulePickerPanelProps {
  scheduleType: string;
  scheduleDays: string[];
  customDates: string[];
  scheduleTime: string;
  onChangeDays: (days: string[]) => void;
  onChangeDates: (dates: string[]) => void;
}

export const ApiSchedulePickerPanel: React.FC<ApiSchedulePickerPanelProps> = ({
  scheduleType,
  scheduleDays,
  customDates,
  scheduleTime,
  onChangeDays,
  onChangeDates
}) => {
  const today = new Date();
  const todayIso = toIsoDate(today.getFullYear(), today.getMonth(), today.getDate());

  const [viewYear, setViewYear] = useState<number>(() => {
    if (customDates.length > 0 && /^\d{4}-\d{2}-\d{2}/.test(customDates[0])) {
      return Number(customDates[0].slice(0, 4));
    }
    return today.getFullYear();
  });

  const [viewMonth, setViewMonth] = useState<number>(() => {
    if (customDates.length > 0 && /^\d{4}-\d{2}-\d{2}/.test(customDates[0])) {
      return Number(customDates[0].slice(5, 7)) - 1;
    }
    return today.getMonth();
  });

  if (scheduleType !== 'weekly' && scheduleType !== 'custom_calendar') {
    return null;
  }

  // ---- WEEKLY PICKER (จันทร์ – อาทิตย์) ----
  if (scheduleType === 'weekly') {
    const toggleDay = (dayKey: string) => {
      if (scheduleDays.includes(dayKey)) {
        onChangeDays(scheduleDays.filter((d) => d !== dayKey));
      } else {
        const next = [...scheduleDays, dayKey];
        // Keep canonical Mon -> Sun order
        const ordered = THAI_WEEKDAYS.map((w) => w.key).filter((k) => next.includes(k));
        onChangeDays(ordered);
      }
    };

    const selectedFullLabels = THAI_WEEKDAYS.filter((w) => scheduleDays.includes(w.key)).map((w) => w.fullLabel);

    return (
      <div
        style={{
          padding: '14px 16px',
          borderRadius: '12px',
          background: '#f8fafc',
          border: scheduleDays.length === 0 ? '1.5px solid #f59e0b' : '1.5px solid #bae6fd',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 800, color: '#0369a1' }}>
            <Clock size={14} />
            <span>เลือกวันในสัปดาห์ที่ต้องการดึงข้อมูล (จันทร์ – อาทิตย์)</span>
          </div>

          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => onChangeDays(['monday', 'tuesday', 'wednesday', 'thursday', 'friday'])}
              style={{
                padding: '3px 9px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#334155',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              จ.–ศ. (วันทำงาน)
            </button>
            <button
              type="button"
              onClick={() => onChangeDays(['saturday', 'sunday'])}
              style={{
                padding: '3px 9px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#334155',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              ส.–อา. (สุดสัปดาห์)
            </button>
            <button
              type="button"
              onClick={() => onChangeDays(THAI_WEEKDAYS.map((w) => w.key))}
              style={{
                padding: '3px 9px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#334155',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              ทุกวัน
            </button>
          </div>
        </div>

        {/* 7 Weekday Toggle Buttons */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: '6px' }}>
          {THAI_WEEKDAYS.map((day) => {
            const isSelected = scheduleDays.includes(day.key);
            return (
              <button
                key={day.key}
                type="button"
                onClick={() => toggleDay(day.key)}
                title={`วัน${day.fullLabel}`}
                aria-pressed={isSelected}
                style={{
                  padding: '9px 4px',
                  borderRadius: '10px',
                  border: isSelected ? '2px solid #0284c7' : '1px solid #cbd5e1',
                  background: isSelected ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)' : '#ffffff',
                  color: isSelected ? '#ffffff' : '#475569',
                  fontSize: '12px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '2px',
                  boxShadow: isSelected ? '0 3px 8px rgba(2, 132, 199, 0.25)' : 'none',
                  transition: 'all 0.15s ease'
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '2px', color: isSelected ? '#ffffff' : '#334155' }}>
                  {isSelected && <Check size={11} color="#ffffff" />}
                  {day.shortLabel}
                </span>
                <span style={{ fontSize: '9px', fontWeight: 600, color: isSelected ? '#e0f2fe' : '#64748b' }}>
                  {day.fullLabel}
                </span>
              </button>
            );
          })}
        </div>

        {scheduleDays.length === 0 ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 700, color: '#b45309' }}>
            <AlertTriangle size={13} />
            <span>กรุณาเลือกอย่างน้อย 1 วันในสัปดาห์ก่อนบันทึก</span>
          </div>
        ) : (
          <div style={{ fontSize: '11px', color: '#0369a1', fontWeight: 600 }}>
            ✅ เลือกแล้ว <strong>{scheduleDays.length} วัน</strong>: {selectedFullLabels.join(', ')} • เวลา <strong>{scheduleTime || '02:00'} น.</strong>
          </div>
        )}
      </div>
    );
  }

  // ---- INTERACTIVE THAI MONTHLY CALENDAR (ปฏิทินกำหนดวันเวลา) ----
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay(); // 0=Sun..6=Sat
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpToday = () => {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
  };

  const toggleDate = (isoDate: string) => {
    if (customDates.includes(isoDate)) {
      onChangeDates(customDates.filter((d) => d !== isoDate));
    } else {
      onChangeDates([...customDates, isoDate].sort());
    }
  };

  const cells: Array<{ day: number | null; iso?: string }> = [];
  for (let i = 0; i < firstDayOfWeek; i++) {
    cells.push({ day: null });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ day: d, iso: toIsoDate(viewYear, viewMonth, d) });
  }

  return (
    <div
      style={{
        padding: '14px 16px',
        borderRadius: '12px',
        background: '#f8fafc',
        border: customDates.length === 0 ? '1.5px solid #f59e0b' : '1.5px solid #c4b5fd',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px'
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 800, color: '#6d28d9' }}>
          <Calendar size={14} />
          <span>คลิกเลือกวันที่บนปฏิทิน (เลือกได้ 1 วัน หรือหลายวันพร้อมกัน)</span>
        </div>

        <button
          type="button"
          onClick={handleJumpToday}
          style={{
            padding: '3px 10px',
            borderRadius: '8px',
            border: '1px solid #cbd5e1',
            background: '#ffffff',
            color: '#475569',
            fontSize: '11px',
            fontWeight: 700,
            cursor: 'pointer'
          }}
        >
          เดือนปัจจุบัน
        </button>
      </div>

      {/* Calendar Box */}
      <div
        style={{
          background: '#ffffff',
          borderRadius: '12px',
          border: '1px solid #e2e8f0',
          padding: '12px'
        }}
      >
        {/* Month / Buddhist Year Nav */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label="เดือนก่อนหน้า"
            style={{
              width: '30px',
              height: '30px',
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              background: '#f8fafc',
              color: '#334155',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer'
            }}
          >
            <ChevronLeft size={15} />
          </button>

          <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>
            {THAI_MONTHS_FULL[viewMonth]} พ.ศ. {viewYear + 543}
          </div>

          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="เดือนถัดไป"
            style={{
              width: '30px',
              height: '30px',
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              background: '#f8fafc',
              color: '#334155',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer'
            }}
          >
            <ChevronRight size={15} />
          </button>
        </div>

        {/* Day-of-week header row */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: '4px', marginBottom: '6px' }}>
          {CALENDAR_DAY_HEADERS.map((h, idx) => (
            <div
              key={h}
              style={{
                textAlign: 'center',
                fontSize: '11px',
                fontWeight: 700,
                color: idx === 0 || idx === 6 ? '#dc2626' : '#64748b',
                padding: '3px 0'
              }}
            >
              {h}
            </div>
          ))}
        </div>

        {/* Day grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: '4px' }}>
          {cells.map((cell, idx) => {
            if (!cell.day || !cell.iso) {
              return <div key={`empty-${idx}`} style={{ height: '32px' }} />;
            }
            const isSelected = customDates.includes(cell.iso);
            const isToday = cell.iso === todayIso;
            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => toggleDate(cell.iso!)}
                aria-pressed={isSelected}
                title={formatThaiDateShort(cell.iso)}
                style={{
                  height: '32px',
                  borderRadius: '8px',
                  border: isSelected
                    ? '2px solid #6d28d9'
                    : isToday
                      ? '1.5px solid #0284c7'
                      : '1px solid transparent',
                  background: isSelected
                    ? 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)'
                    : isToday
                      ? '#eff6ff'
                      : '#f8fafc',
                  color: isSelected ? '#ffffff' : isToday ? '#0369a1' : '#334155',
                  fontSize: '12px',
                  fontWeight: isSelected || isToday ? 800 : 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all 0.12s ease'
                }}
              >
                {cell.day}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Dates Chip Tray */}
      {customDates.length === 0 ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 700, color: '#b45309' }}>
          <AlertTriangle size={13} />
          <span>กรุณาคลิกเลือกอย่างน้อย 1 วันที่บนปฏิทินก่อนบันทึก</span>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '11px', fontWeight: 700, color: '#6d28d9' }}>
              📅 วันที่ที่เลือกแล้ว ({customDates.length} วัน) • เวลา {scheduleTime || '02:00'} น.
            </span>
            <button
              type="button"
              onClick={() => onChangeDates([])}
              style={{
                border: 'none',
                background: 'transparent',
                color: '#dc2626',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              ล้างทั้งหมด
            </button>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {customDates.map((iso) => (
              <span
                key={iso}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '3px 9px',
                  borderRadius: '14px',
                  background: '#ede9fe',
                  border: '1px solid #c4b5fd',
                  color: '#5b21b6',
                  fontSize: '11px',
                  fontWeight: 700
                }}
              >
                {formatThaiDateShort(iso)}
                <button
                  type="button"
                  onClick={() => toggleDate(iso)}
                  aria-label={`ลบวันที่ ${formatThaiDateShort(iso)}`}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: '#7c3aed',
                    cursor: 'pointer',
                    padding: 0,
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
