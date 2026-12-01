import React, { useState, useEffect, useMemo } from 'react';
import { Timer, CheckCircle2, CalendarClock } from 'lucide-react';
import { formatThaiDateShort, normalizeCalendarEntries, parseCalendarEntry } from './ApiSchedulePickerPanel';

const WEEKDAY_KEYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

function getBangkokComponents(date: Date): {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number;
  minute: number;
  second: number;
  weekday: string;
} {
  // Thailand is permanently UTC+7 (no DST)
  const bkkMs = date.getTime() + 7 * 60 * 60 * 1000;
  const bkk = new Date(bkkMs);
  return {
    year: bkk.getUTCFullYear(),
    month: bkk.getUTCMonth() + 1,
    day: bkk.getUTCDate(),
    hour: bkk.getUTCHours(),
    minute: bkk.getUTCMinutes(),
    second: bkk.getUTCSeconds(),
    weekday: WEEKDAY_KEYS[bkk.getUTCDay()]
  };
}

function makeBangkokDate(year: number, month: number, day: number, hour: number, minute: number): Date {
  const utcMs = Date.UTC(year, month - 1, day, hour - 7, minute, 0, 0);
  return new Date(utcMs);
}

export interface NextRunInfo {
  nextRunDate: Date | null;
  thaiDateLabel: string;
  timeLabel: string;
  isExhausted: boolean;
}

export function computeNextScheduledRun(
  sched: {
    scheduleType?: string;
    scheduleTime?: string;
    scheduleDays?: string[];
    customDates?: string[];
  },
  now: Date = new Date()
): NextRunInfo {
  const type = sched.scheduleType || 'daily';
  const timeStr = sched.scheduleTime || '02:00';
  const [hhRaw, mmRaw] = timeStr.split(':').map(Number);
  const targetH = Number.isFinite(hhRaw) ? hhRaw : 2;
  const targetM = Number.isFinite(mmRaw) ? mmRaw : 0;

  const bkkNow = getBangkokComponents(now);

  if (type === 'daily') {
    let candidate = makeBangkokDate(bkkNow.year, bkkNow.month, bkkNow.day, targetH, targetM);
    if (candidate.getTime() <= now.getTime()) {
      candidate = new Date(candidate.getTime() + 24 * 60 * 60 * 1000);
    }
    const cBkk = getBangkokComponents(candidate);
    const iso = `${cBkk.year}-${String(cBkk.month).padStart(2, '0')}-${String(cBkk.day).padStart(2, '0')}`;
    return {
      nextRunDate: candidate,
      thaiDateLabel: formatThaiDateShort(iso),
      timeLabel: `${String(cBkk.hour).padStart(2, '0')}:${String(cBkk.minute).padStart(2, '0')}`,
      isExhausted: false
    };
  }

  if (type === 'weekly') {
    const selectedDays = Array.isArray(sched.scheduleDays) ? sched.scheduleDays : [];
    if (selectedDays.length === 0) {
      return { nextRunDate: null, thaiDateLabel: '', timeLabel: '', isExhausted: true };
    }
    for (let offset = 0; offset <= 8; offset++) {
      const probeDayMs = Date.UTC(bkkNow.year, bkkNow.month - 1, bkkNow.day + offset, 12, 0, 0);
      const probeBkk = getBangkokComponents(new Date(probeDayMs - 7 * 60 * 60 * 1000));
      if (!selectedDays.includes(probeBkk.weekday)) continue;
      const candidate = makeBangkokDate(probeBkk.year, probeBkk.month, probeBkk.day, targetH, targetM);
      if (candidate.getTime() > now.getTime()) {
        const iso = `${probeBkk.year}-${String(probeBkk.month).padStart(2, '0')}-${String(probeBkk.day).padStart(2, '0')}`;
        return {
          nextRunDate: candidate,
          thaiDateLabel: formatThaiDateShort(iso),
          timeLabel: `${String(targetH).padStart(2, '0')}:${String(targetM).padStart(2, '0')}`,
          isExhausted: false
        };
      }
    }
    return { nextRunDate: null, thaiDateLabel: '', timeLabel: '', isExhausted: true };
  }

  if (type === 'custom_calendar') {
    const normalized = normalizeCalendarEntries(Array.isArray(sched.customDates) ? sched.customDates : [], timeStr);
    let best: Date | null = null;
    let bestDateIso = '';
    let bestTime = '';
    for (const entry of normalized) {
      const { date, time } = parseCalendarEntry(entry, timeStr);
      const [y, m, d] = date.split('-').map(Number);
      const [h, mi] = time.split(':').map(Number);
      if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) continue;
      const dt = makeBangkokDate(y, m, d, Number.isFinite(h) ? h : 2, Number.isFinite(mi) ? mi : 0);
      if (dt.getTime() > now.getTime() && (!best || dt.getTime() < best.getTime())) {
        best = dt;
        bestDateIso = date;
        bestTime = time;
      }
    }
    if (!best) {
      return { nextRunDate: null, thaiDateLabel: '', timeLabel: '', isExhausted: true };
    }
    return {
      nextRunDate: best,
      thaiDateLabel: formatThaiDateShort(bestDateIso),
      timeLabel: bestTime,
      isExhausted: false
    };
  }

  return { nextRunDate: null, thaiDateLabel: '', timeLabel: '', isExhausted: true };
}

export interface ApiScheduleCountdownBadgeProps {
  scheduleType?: string;
  scheduleTime?: string;
  scheduleDays?: string[];
  customDates?: string[];
  compact?: boolean;
}

export const ApiScheduleCountdownBadge: React.FC<ApiScheduleCountdownBadgeProps> = ({
  scheduleType,
  scheduleTime,
  scheduleDays,
  customDates,
  compact = false
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const nextInfo = useMemo(
    () =>
      computeNextScheduledRun(
        { scheduleType, scheduleTime, scheduleDays, customDates },
        new Date(nowMs)
      ),
    [scheduleType, scheduleTime, scheduleDays, customDates, nowMs]
  );

  if (nextInfo.isExhausted || !nextInfo.nextRunDate) {
    return (
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          padding: compact ? '4px 10px' : '7px 12px',
          borderRadius: '10px',
          background: '#f1f5f9',
          border: '1px solid #cbd5e1',
          color: '#64748b',
          fontSize: '11px',
          fontWeight: 700
        }}
      >
        <CheckCircle2 size={13} color="#64748b" />
        <span>
          {scheduleType === 'custom_calendar' && (!customDates || customDates.length === 0)
            ? 'กรุณาเลือกวันที่บนปฏิทินเพื่อคำนวณเวลานับถอยหลัง'
            : scheduleType === 'weekly' && (!scheduleDays || scheduleDays.length === 0)
              ? 'กรุณาเลือกวันในสัปดาห์เพื่อคำนวณเวลานับถอยหลัง'
              : 'ครบกำหนดทุกรอบแล้ว (ไม่มีรอบถัดไป)'}
        </span>
      </div>
    );
  }

  const diffSec = Math.max(0, Math.floor((nextInfo.nextRunDate.getTime() - nowMs) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '8px',
        padding: compact ? '6px 10px' : '8px 12px',
        borderRadius: '10px',
        background: 'linear-gradient(135deg, #f0f9ff 0%, #eff6ff 100%)',
        border: '1px solid #bae6fd'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
        <Timer size={14} color="#0284c7" />
        <span style={{ fontSize: '11px', fontWeight: 700, color: '#0369a1' }}>
          เรียก API ครั้งถัดไปในอีก:
        </span>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
          <span style={{ padding: '2px 6px', borderRadius: '6px', background: '#0284c7', color: '#ffffff', fontSize: '11px', fontWeight: 800 }}>
            {days} วัน
          </span>
          <span style={{ padding: '2px 6px', borderRadius: '6px', background: '#0369a1', color: '#ffffff', fontSize: '11px', fontWeight: 800 }}>
            {String(hours).padStart(2, '0')} ชม.
          </span>
          <span style={{ padding: '2px 6px', borderRadius: '6px', background: '#075985', color: '#ffffff', fontSize: '11px', fontWeight: 800 }}>
            {String(minutes).padStart(2, '0')} นาที
          </span>
          <span style={{ padding: '2px 6px', borderRadius: '6px', background: '#0c4a6e', color: '#ffffff', fontSize: '11px', fontWeight: 800 }}>
            {String(seconds).padStart(2, '0')} วินาที
          </span>
        </div>
      </div>

      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: '#475569', fontWeight: 600 }}>
        <CalendarClock size={12} color="#64748b" />
        <span>
          รอบถัดไป: <strong>{nextInfo.thaiDateLabel}</strong> เวลา <strong>{nextInfo.timeLabel} น.</strong>
        </span>
      </div>
    </div>
  );
};
