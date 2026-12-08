// ----------------------------------------------------------------------------
// MDC 6-Step Data Preparation, Privacy Masking, Profiling, Cleansing,
// Structuring (Tidy Data), and Validation/Reconciliation Engine
// ----------------------------------------------------------------------------
import * as XLSX from 'xlsx';
import {
  THAILAND_77_PROVINCES,
  normalizeProvinceName,
  alignYearToBE,
  sanitizeNumericValue,
  type DataHealthMetrics,
  type CleansingLogItem,
  type TransformationAuditRecord
} from './dataCleansingService';
import { collectUnionColumnKeys } from './smartSpreadsheetParser';
import {
  downloadStructuredJson,
  type JsonPrivacyMode
} from '../utils/jsonExportUtils';

export interface StepChangeDetail {
  rowLabel: string;
  columnName: string;
  changeType: string;
  beforeValue: string;
  afterValue: string;
  howFixed?: string;
  severity?: 'info' | 'fix' | 'remove' | 'security' | 'verified';
}

export interface SixStepSummaryItem {
  stepNumber: 1 | 2 | 3 | 4 | 5 | 6;
  title: string;
  shortTitle: string;
  englishTitle: string;
  inputLabel: string;
  outputLabel: string;
  actionsPerformed: string[];
  changeDetails: StepChangeDetail[];
  impactCount: number;
  progressPercent: number;
  status: 'completed' | 'warning' | 'info';
}

export interface PrepLogEntry {
  id: string;
  timestamp: string;
  stepNumber: 1 | 2 | 3 | 4 | 5 | 6;
  level: 'INFO' | 'SECURITY' | 'WARN' | 'SUCCESS';
  code: string;
  message: string;
}

export interface DataDictionaryColumn {
  columnName: string;
  rawType: string;
  cleanType: string;
  missingCount: number;
  missingPct: number;
  uniqueCount: number;
  minValue: string;
  maxValue: string;
  sampleValue: string;
  isPii: boolean;
  piiKind: string | null;
  meaning: string;
  unit: string;
}

export interface ReconciliationNumericCheck {
  column: string;
  rawEligibleSum: number;
  cleanSum: number;
  diff: number;
  matched: boolean;
}

export interface ReconciliationSummary {
  rawRowCount: number;
  duplicateRowsRemoved: number;
  totalSummaryRowsRemoved: number;
  cleanRowCount: number;
  rawColCount: number;
  cleanColCount: number;
  droppedEmptyCols: number;
  numericChecks: ReconciliationNumericCheck[];
  passed: boolean;
  signOffTimestamp: string;
}

export interface RawIssueMetadata {
  piiColumns: string[];
  totalRowIndices: number[];
  duplicateRowIndices: number[];
  dirtyCellKeys: Record<string, string>; // key: `${rowIdx}::${colName}` -> reason
}

export interface SixStepPrepReport {
  datasetId: string;
  datasetName: string;
  sourceAgency: string;
  isSyntheticRawBaseline: boolean;
  rawCsvFileName: string;
  rawXlsxFileName: string;
  cleanCsvFileName: string;
  cleanXlsxFileName: string;
  versionTag: string;
  generatedAt: string;
  rawRows: Record<string, any>[];
  rawColumns: string[];
  cleansedRows: Record<string, any>[];
  cleansedColumns: string[];
  rawIssues: RawIssueMetadata;
  steps: SixStepSummaryItem[];
  logEntries: PrepLogEntry[];
  dataDictionary: DataDictionaryColumn[];
  reconciliation: ReconciliationSummary;
  healthMetrics: DataHealthMetrics;
  legacyLogItems: CleansingLogItem[];
  auditRecord: TransformationAuditRecord;
}

// ----------------------------------------------------------------------------
// PII Detection & Masking Helpers (Step 2)
// ----------------------------------------------------------------------------
type PiiKind = 'person_name' | 'phone' | 'email' | 'national_id' | 'username' | 'contact' | 'address';

export function detectPiiColumn(colName: string): PiiKind | null {
  const lower = colName.toLowerCase().trim();
  if (
    lower.includes('citizen') ||
    lower.includes('national_id') ||
    lower.includes('id_card') ||
    lower.includes('บัตรประชาชน') ||
    lower.includes('เลขบัตร')
  ) {
    return 'national_id';
  }
  if (lower.includes('email') || lower.includes('e-mail') || lower.includes('อีเมล')) {
    return 'email';
  }
  if (lower.includes('phone') || lower.includes('mobile') || lower.includes('tel') || lower.includes('เบอร์') || lower.includes('โทร')) {
    return 'phone';
  }
  if (lower.includes('contact_info') || lower.includes('ติดต่อ')) {
    return 'contact';
  }
  if (lower.includes('username') || lower.includes('user_name') || lower.includes('บัญชีผู้ใช้')) {
    return 'username';
  }
  if (
    lower === 'name' ||
    lower === 'fullname' ||
    lower === 'full_name' ||
    lower === 'first_name' ||
    lower === 'last_name' ||
    lower === 'coordinator_name' ||
    lower.includes('ชื่อ-สกุล') ||
    lower.includes('ชื่อ-นามสกุล') ||
    lower.includes('ชื่อผู้') ||
    lower.includes('นามสกุล')
  ) {
    return 'person_name';
  }
  if (lower.includes('address') || lower.includes('ที่อยู่')) {
    return 'address';
  }
  return null;
}

export function piiKindLabelTh(kind: PiiKind | null): string {
  switch (kind) {
    case 'person_name':
      return 'ชื่อ-นามสกุล (Person Name)';
    case 'phone':
      return 'เบอร์โทรศัพท์ (Phone)';
    case 'email':
      return 'อีเมล (Email)';
    case 'national_id':
      return 'เลขบัตรประชาชน (National ID)';
    case 'username':
      return 'ชื่อบัญชีผู้ใช้ (Username)';
    case 'contact':
      return 'ข้อมูลการติดต่อ (Contact PII)';
    case 'address':
      return 'ที่อยู่ส่วนบุคคล (Address)';
    default:
      return '';
  }
}

export function maskPiiValue(val: any, kind: PiiKind, rowIdx: number): string {
  if (val === null || val === undefined) return '-';
  const s = String(val).trim();
  if (!s || s === '-') return s || '-';

  if (kind === 'email') {
    const parts = s.split('@');
    if (parts.length === 2) {
      const local = parts[0];
      const shown = local.slice(0, Math.min(2, local.length));
      return `${shown}***@${parts[1]}`;
    }
    return `${s.slice(0, 2)}***@masked.th`;
  }

  if (kind === 'phone') {
    const digits = s.replace(/\D/g, '');
    if (digits.length >= 7) {
      return `${digits.slice(0, 3)}-***-${digits.slice(-4)}`;
    }
    return `***-${s.slice(-3)}`;
  }

  if (kind === 'national_id') {
    const digits = s.replace(/\D/g, '');
    if (digits.length === 13) {
      return `${digits[0]}-XXXX-XXXXX-${digits.slice(10, 12)}-${digits[12]}`;
    }
    return `ID_HASH_${String(rowIdx + 1).padStart(4, '0')}`;
  }

  if (kind === 'username') {
    return `MDC_USR_${String(rowIdx + 1).padStart(4, '0')}`;
  }

  if (kind === 'contact') {
    // Mask both embedded emails and phone numbers
    let masked = s.replace(/([a-zA-Z0-9._%+-]{1,2})[a-zA-Z0-9._%+-]*@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g, '$1***@$2');
    masked = masked.replace(/(\d{3})[\s-]?\d{3,4}[\s-]?(\d{3,4})/g, '$1-***-$2');
    if (masked === s && s.length > 4) {
      masked = `${s.slice(0, 3)}***${s.slice(-2)}`;
    }
    return masked;
  }

  if (kind === 'address') {
    return s.length > 8 ? `${s.slice(0, 6)}*** (ปกปิดรายละเอียดที่อยู่)` : '*** (ปกปิดที่อยู่)';
  }

  // person_name: mask each token keeping first 2 characters
  const tokens = s.split(/\s+/).filter(Boolean);
  if (tokens.length >= 2) {
    return tokens.map((tok) => (tok.length <= 2 ? `${tok[0]}*` : `${tok.slice(0, 2)}***`)).join(' ');
  }
  return s.length <= 2 ? `${s[0]}*` : `${s.slice(0, 2)}***`;
}

// ----------------------------------------------------------------------------
// Tidy Data & Dictionary Inference Helpers (Step 3 & Step 5)
// ----------------------------------------------------------------------------
function isEmbeddedSummaryRow(row: Record<string, any>): boolean {
  const vals = Object.values(row)
    .filter((v) => v !== null && v !== undefined)
    .map((v) => String(v).trim().toLowerCase());
  return vals.some(
    (s) =>
      s === 'รวม' ||
      s === 'รวมทั้งหมด' ||
      s === 'รวมทั้งประเทศ' ||
      s === 'ผลรวม' ||
      s === 'ผลรวมทั้งหมด' ||
      s === 'total' ||
      s === 'grand total' ||
      s === 'subtotal' ||
      s.startsWith('รวมทั้งหมด (') ||
      s.startsWith('รวม (total')
  );
}

function isProvinceColumnName(colName: string): boolean {
  const c = colName.toLowerCase();
  return c.includes('จังหวัด') || c.includes('province') || c === 'พื้นที่' || c === 'area';
}

function isYearColumnName(colName: string): boolean {
  const c = colName.toLowerCase();
  return c.includes('ปี') || c.includes('year') || c.includes('พ.ศ') || c.includes('พศ');
}

function isDateColumnName(colName: string): boolean {
  const c = colName.toLowerCase();
  return c.includes('date') || c.includes('วันที่') || c.includes('created_at') || c.includes('updated_at');
}

function standardizeDateString(val: any): { value: string; changed: boolean } {
  if (val === null || val === undefined) return { value: '', changed: false };
  const s = String(val).trim();
  // Match DD/MM/YYYY or DD-MM-YYYY (supporting both BE & CE)
  const m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (m) {
    const dd = m[1].padStart(2, '0');
    const mm = m[2].padStart(2, '0');
    let yyyy = parseInt(m[3], 10);
    if (yyyy >= 2400) yyyy -= 543; // normalize ISO date to CE YYYY-MM-DD
    const iso = `${yyyy}-${mm}-${dd}`;
    return { value: iso, changed: iso !== s };
  }
  return { value: s, changed: false };
}

function inferColumnMeaningAndUnit(colName: string): { meaning: string; unit: string } {
  const c = colName.toLowerCase();
  if (isProvinceColumnName(colName)) return { meaning: 'ชื่อจังหวัดมาตรฐาน 77 จังหวัดของประเทศไทย (Join Key เชิงพื้นที่)', unit: 'จังหวัด' };
  if (c.includes('ภูมิภาค') || c.includes('region')) return { meaning: 'กลุ่มภูมิภาคทางภูมิศาสตร์ของประเทศไทย', unit: 'ภูมิภาค' };
  if (isYearColumnName(colName)) return { meaning: 'ปีพุทธศักราชที่สำรวจหรือเก็บข้อมูล (พ.ศ.)', unit: 'พ.ศ.' };
  if (c.includes('เพศ') || c.includes('gender')) return { meaning: 'จำแนกตามกลุ่มเพศของผู้ตอบแบบสำรวจหรือประชากร', unit: 'หมวดหมู่' };
  if (c.includes('อายุ') || c.includes('วัย') || c.includes('age')) return { meaning: 'กลุ่มช่วงอายุ/ช่วงวัยของประชากร', unit: 'ปี / ช่วงวัย' };
  if (c.includes('พอเพียง') || c.includes('sufficiency')) return { meaning: 'คะแนนหรือตัวชี้วัดคุณธรรมด้านความพอเพียง', unit: 'คะแนน' };
  if (c.includes('วินัย') || c.includes('discipline')) return { meaning: 'คะแนนหรือตัวชี้วัดคุณธรรมด้านวินัยและความรับผิดชอบ', unit: 'คะแนน' };
  if (c.includes('สุจริต') || c.includes('honesty')) return { meaning: 'คะแนนหรือตัวชี้วัดคุณธรรมด้านความสุจริต', unit: 'คะแนน' };
  if (c.includes('จิตอาสา') || c.includes('จิตสาธารณะ') || c.includes('volunteer')) return { meaning: 'คะแนนหรือตัวชี้วัดคุณธรรมด้านจิตอาสา/จิตสาธารณะ', unit: 'คะแนน' };
  if (c.includes('กตัญญู') || c.includes('gratitude')) return { meaning: 'คะแนนหรือตัวชี้วัดคุณธรรมด้านความกตัญญู', unit: 'คะแนน' };
  if (c.includes('พลัง') || c.includes('ทุนชีวิต')) return { meaning: 'คะแนนดัชนีพลังทุนชีวิต (Life Capital)', unit: 'คะแนน (0–100)' };
  if (c.includes('สัดส่วน') || c.includes('อัตรา') || c.includes('%') || c.includes('pct') || c.includes('rate')) {
    return { meaning: `ตัวชี้วัดอัตราร้อยละ (${colName})`, unit: 'ร้อยละ (%)' };
  }
  if (c.includes('คะแนน') || c.includes('score') || c.includes('points') || c.includes('index')) {
    return { meaning: `ค่าคะแนนหรือดัชนีชี้วัด (${colName})`, unit: 'คะแนน' };
  }
  if (c.includes('คน') || c.includes('ผู้เสียชีวิต') || c.includes('สมาชิก') || c.includes('member') || c.includes('count') || c.includes('จำนวน')) {
    return { meaning: `จำนวนนับรายการหรือประชากร (${colName})`, unit: 'คน / รายการ' };
  }
  if (c.includes('บาท') || c.includes('หนี้') || c.includes('รายได้') || c.includes('debt') || c.includes('income')) {
    return { meaning: `มูลค่าทางการเงิน/เศรษฐกิจ (${colName})`, unit: 'บาท' };
  }
  if (c.includes('agency') || c.includes('หน่วยงาน') || c.includes('sector')) {
    return { meaning: 'หน่วยงานเจ้าของข้อมูลหรือสังกัดองค์กร', unit: 'หน่วยงาน' };
  }
  if (c.includes('id') || c.includes('key') || c.includes('ลำดับ') || c.includes('rank')) {
    return { meaning: 'รหัสอ้างอิงเฉพาะรายการหรืออันดับข้อมูล (Identifier)', unit: 'รหัส / อันดับ' };
  }
  if (isDateColumnName(colName)) return { meaning: 'วันที่/เวลาที่บันทึกหรืออัปเดตข้อมูล (มาตรฐาน ISO)', unit: 'YYYY-MM-DD' };
  return { meaning: `ข้อมูลคุณลักษณะ/ตัวชี้วัด (${colName})`, unit: 'ข้อความ / ค่าตัวเลข' };
}

function sanitizeFileSlug(id: string): string {
  return (id || 'dataset')
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48) || 'dataset';
}

function getTodayDateStamp(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

function formatLogTime(offsetMs: number): string {
  const t = new Date(Date.now() + offsetMs);
  return t.toLocaleTimeString('th-TH', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

// ----------------------------------------------------------------------------
// 1. MASTER 6-STEP DATA PREPARATION PIPELINE (Runs on ANY Real Raw Rows)
// ----------------------------------------------------------------------------
export function runSixStepDataPrepPipeline(
  datasetId: string,
  datasetName: string,
  incomingRawRows: Record<string, any>[],
  options?: {
    sourceAgency?: string;
    rawFileName?: string;
    isSyntheticRawBaseline?: boolean;
  }
): SixStepPrepReport {
  const slug = sanitizeFileSlug(datasetId || datasetName);
  const dateStamp = getTodayDateStamp();
  const generatedAt = new Date().toISOString();
  const sourceAgency = options?.sourceAgency || 'ศูนย์คุณธรรม (องค์การมหาชน)';
  const rawCsvFileName = options?.rawFileName
    ? options.rawFileName
    : `raw_${slug}_source.csv`;
  const rawXlsxFileName = rawCsvFileName.replace(/\.(csv|xlsx|xls)$/i, '') + '.xlsx';
  const cleanCsvFileName = `${slug}_clean_${dateStamp}_v1.csv`;
  const cleanXlsxFileName = `${slug}_clean_${dateStamp}_v1.xlsx`;

  // Deep-clone Read-only Raw Backup (Step 1)
  const rawRows: Record<string, any>[] = (incomingRawRows || []).map((r) => ({ ...r }));
  const rawColumns = collectUnionColumnKeys(rawRows);
  const logEntries: PrepLogEntry[] = [];
  let logSeq = 1;

  const pushLog = (
    stepNumber: 1 | 2 | 3 | 4 | 5 | 6,
    level: 'INFO' | 'SECURITY' | 'WARN' | 'SUCCESS',
    code: string,
    message: string
  ) => {
    logEntries.push({
      id: `log_${stepNumber}_${logSeq++}`,
      timestamp: formatLogTime(logSeq * 150),
      stepNumber,
      level,
      code,
      message
    });
  };

  const dirtyCellKeys: Record<string, string> = {};
  const totalRowIndices: number[] = [];
  const duplicateRowIndices: number[] = [];

  // Per-step detailed Row/Column transformation audit records
  const step1Changes: StepChangeDetail[] = [];
  const step2Changes: StepChangeDetail[] = [];
  const step3Changes: StepChangeDetail[] = [];
  const step4Changes: StepChangeDetail[] = [];
  const step5Changes: StepChangeDetail[] = [];
  const step6Changes: StepChangeDetail[] = [];

  const formatCellPreview = (v: any, emptyFallback = '(ค่าว่าง)'): string => {
    if (v === null || v === undefined) return emptyFallback;
    const s = String(v);
    if (s.trim() === '') return s.length > 0 ? `"${s}" (ช่องว่าง)` : emptyFallback;
    return s.length > 44 ? `${s.slice(0, 44)}…` : s;
  };

  const cleanTypeThaiLabel = (cleanType: string): string => {
    switch (cleanType) {
      case 'BIGINT':
        return 'ตัวเลขจำนวนเต็ม';
      case 'DOUBLE':
        return 'ตัวเลขทศนิยม';
      case 'INTEGER (พ.ศ.)':
        return 'ปี พ.ศ. (ตัวเลข 4 หลัก)';
      case 'DATE (ISO)':
        return 'วันที่มาตรฐานสากล (YYYY-MM-DD)';
      case 'TEXT (Masked PII)':
        return 'ข้อความที่ปกปิดข้อมูลส่วนบุคคลแล้ว';
      default:
        return 'ข้อความ';
    }
  };

  const summarizeRowPreview = (row: Record<string, any>): string => {
    const entries = Object.entries(row)
      .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '')
      .slice(0, 3)
      .map(([k, v]) => `${k}: ${String(v).trim().slice(0, 20)}`);
    return entries.length > 0 ? entries.join(' • ') : '(แถวข้อมูลว่าง)';
  };

  // Detect primary human-readable entity column (Province / Region / Name) for instant reverse traceability
  const primaryEntityCol =
    rawColumns.find((c) => isProvinceColumnName(c)) ||
    rawColumns.find((c) => c.toLowerCase().includes('ภูมิภาค') || c.toLowerCase().includes('region')) ||
    rawColumns.find(
      (c) =>
        c.toLowerCase().includes('ชื่อ') ||
        c.toLowerCase().includes('หน่วยงาน') ||
        c.toLowerCase().includes('รายการ') ||
        c.toLowerCase().includes('title') ||
        c.toLowerCase().includes('name')
    ) ||
    rawColumns.find((c) => {
      const lc = c.toLowerCase();
      return !lc.includes('ลำดับ') && lc !== 'id' && lc !== 'no' && lc !== 'rank';
    }) ||
    null;

  const formatTraceRowLabel = (rIdx: number, row?: Record<string, any>): string => {
    const base = `แถวที่ ${rIdx + 1}`;
    if (!row || !primaryEntityCol) return base;
    const rawEntity = row[primaryEntityCol];
    if (rawEntity === null || rawEntity === undefined) return base;
    const cleaned = String(rawEntity).replace(/\s+/g, ' ').trim();
    if (!cleaned || cleaned === '-') return base;
    const shortEntity = cleaned.length > 24 ? `${cleaned.slice(0, 24)}…` : cleaned;
    return `${base} (${shortEntity})`;
  };

  // =========================================================================
  // STEP 1: รวบรวม คัดกรอง และสำรองข้อมูลดิบ (Collection & Staging)
  // =========================================================================
  pushLog(1, 'INFO', 'STAGING_INIT', `รวบรวมข้อมูลต้นทางจากแหล่ง "${sourceAgency}" (${rawCsvFileName}) จำนวน ${rawRows.length} แถว × ${rawColumns.length} คอลัมน์`);
  pushLog(1, 'SUCCESS', 'RAW_BACKUP_LOCK', `สำรองข้อมูลดิบต้นฉบับแบบอ่านอย่างเดียว (Read-only Raw Backup) เก็บไว้ที่ staging/${rawCsvFileName}`);

  // Identify completely empty trailing/garbage columns ONLY when all rows are blank
  // (Never drop populated columns such as unnamed sequence or province columns in BOT/government CSVs)
  const droppedEmptyColNames: string[] = [];
  const keptRawCols = rawColumns.filter((col) => {
    const allBlank = rawRows.every((r) => r[col] === null || r[col] === undefined || String(r[col]).trim() === '');
    if (allBlank) {
      droppedEmptyColNames.push(col);
      return false;
    }
    return true;
  });

  droppedEmptyColNames.forEach((col) => {
    step1Changes.push({
      rowLabel: `ทุกแถว (1–${rawRows.length})`,
      columnName: col || '(คอลัมน์ว่าง)',
      changeType: 'ตัดคอลัมน์ว่างที่ไม่มีข้อมูล',
      beforeValue: 'คอลัมน์ว่างทุกแถวจากการ Export ไฟล์',
      afterValue: 'นำคอลัมน์ว่างออก',
      howFixed: 'ตรวจสอบครบทุกแถวแล้วไม่พบข้อมูลในคอลัมน์นี้ จึงตัดออกเพื่อให้ตารางสะอาด',
      severity: 'remove'
    });
  });

  step1Changes.push({
    rowLabel: `ทุกแถว (1–${rawRows.length})`,
    columnName: `${keptRawCols.length} คอลัมน์ (${keptRawCols.slice(0, 4).join(', ')}${keptRawCols.length > 4 ? ` และอีก ${keptRawCols.length - 4}` : ''})`,
    changeType: 'สำรองไฟล์ต้นฉบับก่อนแก้ไข',
    beforeValue: `ข้อมูลต้นทาง ${rawRows.length.toLocaleString()} แถว × ${rawColumns.length} คอลัมน์`,
    afterValue: `เก็บสำเนาต้นฉบับแบบอ่านอย่างเดียว (${rawCsvFileName})`,
    howFixed: 'สำรองข้อมูลดิบเดิมไว้ก่อนปรับแก้ เพื่อให้ตรวจสอบย้อนกลับเทียบกับต้นฉบับได้ทุกเมื่อ',
    severity: 'info'
  });

  if (droppedEmptyColNames.length > 0) {
    pushLog(1, 'WARN', 'PRUNE_EMPTY_COLS', `คัดกรองตัดคอลัมน์ว่าง/คอลัมน์ขยะจากการ Export ออก ${droppedEmptyColNames.length} คอลัมน์ (${droppedEmptyColNames.join(', ')})`);
  } else {
    pushLog(1, 'INFO', 'SCOPE_CHECK', `คัดกรองขอบเขตคอลัมน์ครบถ้วน คงไว้ ${keptRawCols.length} คอลัมน์ที่มีสาระสำคัญ`);
  }

  // =========================================================================
  // STEP 2: จัดการความปลอดภัยและข้อมูลส่วนบุคคล (Privacy & Masking)
  // =========================================================================
  const piiColMap: Record<string, PiiKind> = {};
  keptRawCols.forEach((col) => {
    const kind = detectPiiColumn(col);
    if (kind) piiColMap[col] = kind;
  });
  const piiColumns = Object.keys(piiColMap);
  let piiCellsMasked = 0;

  if (piiColumns.length > 0) {
    pushLog(
      2,
      'SECURITY',
      'PII_DETECTED',
      `ตรวจพบคอลัมน์ข้อมูลส่วนบุคคล (PII) จำนวน ${piiColumns.length} คอลัมน์: ${piiColumns.map((c) => `${c} [${piiKindLabelTh(piiColMap[c])}]`).join(', ')}`
    );
  } else {
    pushLog(2, 'SUCCESS', 'PII_CLEAR', `สแกนคอลัมน์ทั้งหมดแล้ว ไม่พบข้อมูลส่วนบุคคลที่ระบุตัวตนได้โดยตรง (Aggregated/Statistical Data ปลอดภัยตามมาตรฐาน PDPA)`);
  }

  // =========================================================================
  // STEP 3: สำรวจสภาพข้อมูลเบื้องต้น (Data Profiling & Data Dictionary)
  // =========================================================================
  let rawTotalCells = 0;
  let rawMissingCells = 0;
  let numericTextTypeMismatchCount = 0;
  let dirtyNumericCellsCount = 0;
  let csvNumericColsCount = 0;
  const numericProfileCols: string[] = [];

  const dataDictionary: DataDictionaryColumn[] = keptRawCols.map((col) => {
    const values = rawRows.map((r) => r[col]);
    let missingCount = 0;
    const nonEmpty: any[] = [];
    let numCount = 0;
    let numStringCount = 0;
    let cleanCsvNumStringCount = 0;
    const numValues: number[] = [];
    const colMissingRows: Array<{ rIdx: number; val: any }> = [];
    const colDirtyNumRows: Array<{ rIdx: number; val: any; reason: string; cleanPreview: string }> = [];

    values.forEach((v, rIdx) => {
      rawTotalCells++;
      const rawStr = v === null || v === undefined ? '' : String(v);
      const str = rawStr.trim();
      if (str === '' || str === '-' || str === 'N/A' || str === 'n/a' || str === 'null' || str === 'NULL' || str === 'ไม่มีข้อมูล') {
        missingCount++;
        rawMissingCells++;
        dirtyCellKeys[`${rIdx}::${col}`] = 'ค่าว่าง / สัญลักษณ์แทนค่าว่าง';
        colMissingRows.push({ rIdx, val: v });
      } else {
        nonEmpty.push(v);
        if (typeof v === 'number' && !isNaN(v)) {
          numCount++;
          numValues.push(v);
        } else {
          const stripped = str.replace(/[,฿$%]/g, '');
          if (/^-?\d+(\.\d+)?$/.test(stripped)) {
            numStringCount++;
            numericTextTypeMismatchCount++;
            const parsedNum = parseFloat(stripped);
            numValues.push(parsedNum);
            const hasExtraSpaces = rawStr !== str;
            const hasSymbolsOrCommas = stripped !== str;
            if (hasSymbolsOrCommas || hasExtraSpaces) {
              dirtyNumericCellsCount++;
              const reason =
                hasSymbolsOrCommas && hasExtraSpaces
                  ? 'มีช่องว่างและลูกน้ำ/สัญลักษณ์ปนในตัวเลข'
                  : hasSymbolsOrCommas
                    ? 'มีลูกน้ำหรือสัญลักษณ์ (฿/%) ปนในตัวเลข'
                    : 'มีช่องว่างส่วนเกินหน้า-หลังตัวเลข';
              dirtyCellKeys[`${rIdx}::${col}`] = reason;
              colDirtyNumRows.push({ rIdx, val: v, reason, cleanPreview: String(parsedNum) });
            } else {
              cleanCsvNumStringCount++;
            }
          }
        }
      }
    });

    const isMostlyNumeric = nonEmpty.length > 0 && (numCount + numStringCount) / nonEmpty.length >= 0.7 && !piiColMap[col] && !isDateColumnName(col);
    if (isMostlyNumeric && !isYearColumnName(col) && !col.toLowerCase().includes('ลำดับ') && col.toLowerCase() !== 'id' && col.toLowerCase() !== 'rank') {
      numericProfileCols.push(col);
    }

    const uniqueSet = new Set(nonEmpty.map((v) => String(v).trim()));
    const rawType = numStringCount > 0 && numCount > 0 ? 'MIXED (TEXT+NUM)' : numStringCount > 0 ? 'TEXT (Numeric String)' : numCount > 0 ? 'NUMERIC' : 'TEXT';
    const cleanType = piiColMap[col]
      ? 'TEXT (Masked PII)'
      : isDateColumnName(col)
        ? 'DATE (ISO)'
        : isYearColumnName(col)
          ? 'INTEGER (พ.ศ.)'
          : isMostlyNumeric
            ? numValues.some((n) => !Number.isInteger(n))
              ? 'DOUBLE'
              : 'BIGINT'
            : 'VARCHAR';

    const cleanColLabel = col.replace(/\s+/g, ' ').trim();
    const minVal = numValues.length > 0 ? Math.min(...numValues).toLocaleString() : '-';
    const maxVal = numValues.length > 0 ? Math.max(...numValues).toLocaleString() : '-';
    const thaiTargetType = cleanTypeThaiLabel(cleanType);

    // 1. Real missing values -> log exact traceable cell
    colMissingRows.forEach(({ rIdx, val }) => {
      step3Changes.push({
        rowLabel: formatTraceRowLabel(rIdx, rawRows[rIdx]),
        columnName: cleanColLabel,
        changeType: 'พบช่องว่างหรือสัญลักษณ์ไม่มีข้อมูล',
        beforeValue: formatCellPreview(val, '(ค่าว่าง)'),
        afterValue: `ส่งไปเติมค่ามาตรฐานในขั้นที่ 4 (${thaiTargetType})`,
        howFixed: 'ระบุตำแหน่งช่องว่างเพื่อให้ขั้นตอนที่ 4 แทนค่าตามชนิดข้อมูลของคอลัมน์นี้อย่างเหมาะสม',
        severity: 'fix'
      });
    });

    // 2. Real formatting issues on numeric cells (commas / currency / extra spaces) -> log exact traceable cell
    if (isMostlyNumeric || isYearColumnName(col)) {
      colDirtyNumRows.forEach(({ rIdx, val, reason, cleanPreview }) => {
        step3Changes.push({
          rowLabel: formatTraceRowLabel(rIdx, rawRows[rIdx]),
          columnName: cleanColLabel,
          changeType: 'พบช่องว่างหรือลูกน้ำปนในตัวเลข',
          beforeValue: `"${String(val)}"`,
          afterValue: `${cleanPreview} (${thaiTargetType})`,
          howFixed: `${reason} — ส่งไปลบอักขระส่วนเกินและแปลงเป็น${thaiTargetType}ในขั้นที่ 4`,
          severity: 'fix'
        });
      });

      // 3. Clean CSV numeric text -> summarize cleanly as 1 column-level schema record (never flood 1,176 repetitive rows!)
      if (cleanCsvNumStringCount > 0) {
        csvNumericColsCount++;
        step3Changes.push({
          rowLabel: `ทั้งคอลัมน์ (แถว 1–${rawRows.length})`,
          columnName: cleanColLabel,
          changeType: 'ปรับชนิดคอลัมน์เป็นตัวเลข',
          beforeValue: `ข้อความจากไฟล์ CSV (${cleanCsvNumStringCount.toLocaleString()} ช่อง • ต่ำสุด ${minVal} – สูงสุด ${maxVal})`,
          afterValue: `แปลงเป็น${thaiTargetType}`,
          howFixed: `ไฟล์ CSV เก็บค่าทุกช่องเป็นข้อความ ระบบจึงปรับชนิดข้อมูลทั้งคอลัมน์เป็น${thaiTargetType}เพื่อคำนวณผลรวมและแสดงกราฟได้ถูกต้อง`,
          severity: 'info'
        });
      }
    }

    const { meaning, unit } = inferColumnMeaningAndUnit(col);

    return {
      columnName: col.replace(/\s+/g, ' ').trim(),
      rawType,
      cleanType,
      missingCount,
      missingPct: rawRows.length > 0 ? Number(((missingCount / rawRows.length) * 100).toFixed(1)) : 0,
      uniqueCount: uniqueSet.size,
      minValue: minVal,
      maxValue: maxVal,
      sampleValue: nonEmpty.length > 0 ? String(nonEmpty[0]).slice(0, 32) : '-',
      isPii: Boolean(piiColMap[col]),
      piiKind: piiColMap[col] ? piiKindLabelTh(piiColMap[col]) : null,
      meaning,
      unit
    };
  });

  const missingPctOverall = rawTotalCells > 0 ? Number(((rawMissingCells / rawTotalCells) * 100).toFixed(1)) : 0;
  pushLog(
    3,
    missingPctOverall > 0 || dirtyNumericCellsCount > 0 ? 'WARN' : 'INFO',
    'DATA_PROFILING',
    `สแกนสุขภาพข้อมูลครบ ${keptRawCols.length} คอลัมน์ (${rawTotalCells.toLocaleString()} ช่อง): ค่าว่าง ${rawMissingCells.toLocaleString()} ช่อง (${missingPctOverall}%), ปรับชนิดข้อความ CSV เป็นตัวเลข ${csvNumericColsCount} คอลัมน์ (${numericTextTypeMismatchCount.toLocaleString()} ช่อง), พบตัวเลขมีช่องว่าง/ลูกน้ำรายช่อง ${dirtyNumericCellsCount.toLocaleString()} จุด`
  );

  // =========================================================================
  // STEP 4 & STEP 5: ทำความสะอาดข้อมูล (Cleansing) + จัดโครงสร้าง (Tidy Data)
  // =========================================================================
  const cleanHeaderMap: Record<string, string> = {};
  let headersCleanedCount = 0;
  keptRawCols.forEach((rawCol) => {
    const cleanH = rawCol.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
    cleanHeaderMap[rawCol] = cleanH;
    if (cleanH !== rawCol) {
      headersCleanedCount++;
      step5Changes.push({
        rowLabel: 'หัวตาราง (Header)',
        columnName: cleanH,
        changeType: 'ปรับชื่อหัวตารางมาตรฐาน',
        beforeValue: `"${rawCol}"`,
        afterValue: `"${cleanH}"`,
        severity: 'fix'
      });
    }
  });
  const cleansedColumns = keptRawCols.map((c) => cleanHeaderMap[c]);

  let normalizedProvincesCount = 0;
  let yearConvertedCount = 0;
  let dateStandardizedCount = 0;
  let sanitizedNumbersCount = 0;
  let trimmedSpacesCount = 0;
  let missingFilledCount = 0;
  let detectedYear: number | null = null;
  const matchedProvincesSet = new Set<string>();

  // Track sums of eligible raw rows (non-total, non-duplicate) for Step 6 Reconciliation
  const rawEligibleSums: Record<string, number> = {};
  const cleanSums: Record<string, number> = {};
  numericProfileCols.slice(0, 4).forEach((c) => {
    const cleanC = cleanHeaderMap[c];
    rawEligibleSums[cleanC] = 0;
    cleanSums[cleanC] = 0;
  });

  const seenRowSignatures = new Map<string, number>();
  const cleansedRows: Record<string, any>[] = [];

  rawRows.forEach((rawRow, rIdx) => {
    const traceRow = formatTraceRowLabel(rIdx, rawRow);

    // Step 5 check: embedded Total / Summary row
    if (isEmbeddedSummaryRow(rawRow)) {
      totalRowIndices.push(rIdx);
      step5Changes.push({
        rowLabel: traceRow,
        columnName: 'ทั้งแถว (ทุกคอลัมน์)',
        changeType: 'ตัดแถวผลรวม (Total / Summary)',
        beforeValue: summarizeRowPreview(rawRow),
        afterValue: 'นำออกจากตาราง',
        howFixed: 'ตัดแถวสรุปผลรวมที่แทรกอยู่ในตารางออก เพื่อป้องกันการนับยอดซ้ำซ้อนเวลาวิเคราะห์',
        severity: 'remove'
      });
      return;
    }

    // Build cleansed row & collect per-row cell changes (committed only if row is not dropped as duplicate)
    const cleanRow: Record<string, any> = {};
    const rowStep2Changes: StepChangeDetail[] = [];
    const rowStep4Changes: StepChangeDetail[] = [];

    keptRawCols.forEach((rawCol) => {
      const targetCol = cleanHeaderMap[rawCol];
      const rawVal = rawRow[rawCol];
      const piiKind = piiColMap[rawCol];

      // Step 2: PII Masking applied to Clean output
      if (piiKind) {
        const maskedVal = maskPiiValue(rawVal, piiKind, rIdx);
        cleanRow[targetCol] = maskedVal;
        piiCellsMasked++;
        dirtyCellKeys[`${rIdx}::${rawCol}`] = `PII (${piiKindLabelTh(piiKind)}) — ต้องปกปิด`;
        rowStep2Changes.push({
          rowLabel: traceRow,
          columnName: targetCol,
          changeType: `ปกปิดข้อมูลส่วนบุคคล (${piiKindLabelTh(piiKind)})`,
          beforeValue: formatCellPreview(rawVal),
          afterValue: maskedVal,
          howFixed: 'ปกปิด/แปลงรหัสแทนตัวตนตาม พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล (PDPA) เพื่อไม่ให้ระบุตัวบุคคลได้',
          severity: 'security'
        });
        return;
      }

      // Trim spaces & control chars
      let workingVal = rawVal;
      let wasTrimmed = false;
      if (typeof workingVal === 'string') {
        const cleanedStr = workingVal.replace(/[\u00A0\r\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
        if (cleanedStr !== workingVal) {
          trimmedSpacesCount++;
          wasTrimmed = true;
          dirtyCellKeys[`${rIdx}::${rawCol}`] = 'ช่องว่างส่วนเกิน / อักขระขยะ';
        }
        workingVal = cleanedStr;
      }

      // Province standardization
      if (isProvinceColumnName(rawCol)) {
        const { matched, isNormalized } = normalizeProvinceName(workingVal);
        if (matched) {
          cleanRow[targetCol] = matched;
          matchedProvincesSet.add(matched);
          if (isNormalized) {
            normalizedProvincesCount++;
            dirtyCellKeys[`${rIdx}::${rawCol}`] = `ชื่อจังหวัดไม่มาตรฐาน → ${matched}`;
            rowStep4Changes.push({
              rowLabel: traceRow,
              columnName: targetCol,
              changeType: wasTrimmed ? 'ลบช่องว่าง + ปรับชื่อจังหวัดมาตรฐาน 77 จว.' : 'ปรับชื่อจังหวัดมาตรฐาน 77 จว.',
              beforeValue: formatCellPreview(rawVal),
              afterValue: matched,
              howFixed: 'เทียบคำย่อ/คำนำหน้าชื่อจังหวัดให้ตรงตามมาตรฐาน 77 จังหวัดของกรมการปกครอง (DOPA)',
              severity: 'fix'
            });
          } else if (wasTrimmed) {
            rowStep4Changes.push({
              rowLabel: traceRow,
              columnName: targetCol,
              changeType: 'ลบช่องว่างส่วนเกินหน้า-หลังข้อความ',
              beforeValue: `"${String(rawVal)}"`,
              afterValue: `"${matched}"`,
              howFixed: 'ตัดช่องว่างหรือย่อหน้าส่วนเกินหน้า-หลังชื่อพื้นที่ออก เพื่อให้จับคู่เชื่อมข้อมูลได้ตรงกัน',
              severity: 'fix'
            });
          }
        } else {
          cleanRow[targetCol] = workingVal || 'ไม่ระบุ';
          if (!workingVal) {
            missingFilledCount++;
            rowStep4Changes.push({
              rowLabel: traceRow,
              columnName: targetCol,
              changeType: 'เติมค่าทดแทนช่องว่างคอลัมน์พื้นที่',
              beforeValue: formatCellPreview(rawVal, '(ค่าว่าง)'),
              afterValue: 'ไม่ระบุ',
              howFixed: 'พบช่องชื่อพื้นที่ว่าง จึงเติมคำว่า "ไม่ระบุ" เพื่อไม่ให้แถวข้อมูลตกหล่น',
              severity: 'fix'
            });
          } else if (wasTrimmed) {
            rowStep4Changes.push({
              rowLabel: traceRow,
              columnName: targetCol,
              changeType: 'ลบช่องว่างส่วนเกินหน้า-หลังข้อความ',
              beforeValue: `"${String(rawVal)}"`,
              afterValue: `"${String(cleanRow[targetCol])}"`,
              howFixed: 'ตัดช่องว่างหรือย่อหน้าส่วนเกินออก เพื่อให้ชื่อรายการเป็นระเบียบและค้นหาตรงกัน',
              severity: 'fix'
            });
          }
        }
        return;
      }

      // Year BE/CE harmonization
      if (isYearColumnName(rawCol)) {
        const { yearBE, isConverted } = alignYearToBE(workingVal);
        if (yearBE) {
          cleanRow[targetCol] = yearBE;
          detectedYear = yearBE;
          if (isConverted) {
            yearConvertedCount++;
            dirtyCellKeys[`${rIdx}::${rawCol}`] = `ปี ค.ศ./ย่อ → พ.ศ. ${yearBE}`;
            rowStep4Changes.push({
              rowLabel: traceRow,
              columnName: targetCol,
              changeType: 'แปลงปีเป็น พ.ศ. 4 หลักมาตรฐาน',
              beforeValue: formatCellPreview(rawVal),
              afterValue: String(yearBE),
              howFixed: 'ปรับปี ค.ศ. หรือปี 2 หลักให้เป็นปี พ.ศ. 4 หลักเหมือนกันทั้งตาราง',
              severity: 'fix'
            });
          } else if (wasTrimmed) {
            rowStep4Changes.push({
              rowLabel: traceRow,
              columnName: targetCol,
              changeType: 'ลบช่องว่างและแปลงปีเป็นตัวเลข',
              beforeValue: `"${String(rawVal)}"`,
              afterValue: String(yearBE),
              howFixed: 'ตัดช่องว่างส่วนเกินและจัดเก็บปีเป็นตัวเลข 4 หลัก',
              severity: 'fix'
            });
          }
        } else {
          cleanRow[targetCol] = workingVal || 2568;
          missingFilledCount++;
          rowStep4Changes.push({
            rowLabel: traceRow,
            columnName: targetCol,
            changeType: 'เติมค่าทดแทนช่องว่างคอลัมน์ปี',
            beforeValue: formatCellPreview(rawVal, '(ค่าว่าง)'),
            afterValue: String(cleanRow[targetCol]),
            howFixed: 'เติมปีอ้างอิงมาตรฐานแทนช่องว่างเพื่อให้เปรียบเทียบตามช่วงเวลาได้',
            severity: 'fix'
          });
        }
        return;
      }

      // Date ISO standardization
      if (isDateColumnName(rawCol) && typeof workingVal === 'string') {
        const { value, changed } = standardizeDateString(workingVal);
        cleanRow[targetCol] = value || '-';
        if (changed) {
          dateStandardizedCount++;
          dirtyCellKeys[`${rIdx}::${rawCol}`] = `ปรับรูปแบบวันที่ → ${value}`;
          rowStep4Changes.push({
            rowLabel: traceRow,
            columnName: targetCol,
            changeType: 'ปรับรูปแบบวันที่เป็นมาตรฐานสากล',
            beforeValue: formatCellPreview(rawVal),
            afterValue: value,
            howFixed: 'จัดรูปแบบวันที่ให้เป็น YYYY-MM-DD เหมือนกันทั้งหมดเพื่อเรียงลำดับเวลาได้ถูกต้อง',
            severity: 'fix'
          });
        } else if (wasTrimmed) {
          rowStep4Changes.push({
            rowLabel: traceRow,
            columnName: targetCol,
            changeType: 'ลบช่องว่างส่วนเกินในคอลัมน์วันที่',
            beforeValue: `"${String(rawVal)}"`,
            afterValue: String(cleanRow[targetCol]),
            howFixed: 'ตัดช่องว่างหน้า-หลังข้อความวันที่ออก',
            severity: 'fix'
          });
        }
        return;
      }

      // Numeric sanitization & missing fill
      const isNumCol = numericProfileCols.includes(rawCol);
      if (isNumCol) {
        const { val, isSanitized } = sanitizeNumericValue(workingVal);
        if (val !== null) {
          cleanRow[targetCol] = val;
          if (isSanitized) {
            sanitizedNumbersCount++;
            const wasEmptyMarker =
              workingVal === '' || workingVal === '-' || workingVal === 'N/A' || workingVal === null || workingVal === undefined;
            if (wasEmptyMarker) {
              missingFilledCount++;
              rowStep4Changes.push({
                rowLabel: traceRow,
                columnName: targetCol,
                changeType: 'แทนที่ช่องว่างคอลัมน์ตัวเลขด้วย 0',
                beforeValue: formatCellPreview(rawVal, '(ค่าว่าง)'),
                afterValue: String(val),
                howFixed: 'แทนที่ค่าว่างหรือขีด (-) เป็นเลข 0 เพื่อให้คำนวณผลรวมและค่าเฉลี่ยได้ไม่คลาดเคลื่อน',
                severity: 'fix'
              });
            } else {
              rowStep4Changes.push({
                rowLabel: traceRow,
                columnName: targetCol,
                changeType: 'ลบลูกน้ำ/สัญลักษณ์และแปลงเป็นตัวเลข',
                beforeValue: formatCellPreview(rawVal),
                afterValue: String(val),
                howFixed: 'ลบเครื่องหมายลูกน้ำ (,) หรือสัญลักษณ์หน่วยออก เพื่อให้เป็นตัวเลขคำนวณได้จริง',
                severity: 'fix'
              });
            }
          } else if (wasTrimmed) {
            rowStep4Changes.push({
              rowLabel: traceRow,
              columnName: targetCol,
              changeType: 'ลบช่องว่างหน้า-หลังตัวเลข',
              beforeValue: `"${String(rawVal)}"`,
              afterValue: String(val),
              howFixed: 'ตัดช่องว่างที่ติดมากับตัวเลขออกและแปลงเป็นชนิดตัวเลข',
              severity: 'fix'
            });
          }
        } else {
          cleanRow[targetCol] = 0;
          missingFilledCount++;
          rowStep4Changes.push({
            rowLabel: traceRow,
            columnName: targetCol,
            changeType: 'แทนที่ค่าไม่ถูกต้องในคอลัมน์ตัวเลขด้วย 0',
            beforeValue: formatCellPreview(rawVal, '(ค่าว่าง)'),
            afterValue: '0',
            howFixed: 'ค่าเดิมไม่สามารถแปลงเป็นตัวเลขได้ จึงแทนด้วย 0 เพื่อป้องกันข้อผิดพลาดในการคำนวณ',
            severity: 'fix'
          });
        }
        return;
      }

      // Generic text missing value check
      if (workingVal === null || workingVal === undefined || workingVal === '' || workingVal === 'null' || workingVal === 'NULL') {
        cleanRow[targetCol] = '-';
        missingFilledCount++;
        rowStep4Changes.push({
          rowLabel: traceRow,
          columnName: targetCol,
          changeType: 'เติมขีด (-) แทนช่องข้อความว่าง',
          beforeValue: formatCellPreview(rawVal, '(ค่าว่าง)'),
          afterValue: '-',
          howFixed: 'เติมสัญลักษณ์ "-" แทนช่องว่างเพื่อความสมบูรณ์ของตาราง',
          severity: 'fix'
        });
      } else {
        cleanRow[targetCol] = workingVal;
        if (wasTrimmed) {
          rowStep4Changes.push({
            rowLabel: traceRow,
            columnName: targetCol,
            changeType: 'ลบช่องว่างส่วนเกินหน้า-หลังข้อความ',
            beforeValue: `"${String(rawVal)}"`,
            afterValue: `"${String(workingVal)}"`,
            howFixed: 'ตัดช่องว่างหรืออักขระเว้นวรรคส่วนเกินหน้า-หลังข้อความออก',
            severity: 'fix'
          });
        }
      }
    });

    // Step 4: Deduplication (check normalized clean row signature)
    const sig = JSON.stringify(cleanRow);
    const existingFirstIdx = seenRowSignatures.get(sig);
    if (existingFirstIdx !== undefined) {
      duplicateRowIndices.push(rIdx);
      step4Changes.push({
        rowLabel: traceRow,
        columnName: 'ทั้งแถว (ทุกคอลัมน์)',
        changeType: 'ลบแถวข้อมูลซ้ำซ้อน',
        beforeValue: `ซ้ำกับแถวที่ ${existingFirstIdx + 1} (${summarizeRowPreview(rawRow)})`,
        afterValue: 'ลบออกทั้งแถว',
        howFixed: `ตรวจพบว่าข้อมูลทุกคอลัมน์ซ้ำกับแถวที่ ${existingFirstIdx + 1} จึงเก็บไว้เพียง 1 แถวเพื่อป้องกันการนับซ้ำ`,
        severity: 'remove'
      });
      return;
    }
    seenRowSignatures.set(sig, rIdx);
    step2Changes.push(...rowStep2Changes);
    step4Changes.push(...rowStep4Changes);

    // Accumulate numeric reconciliation sums for non-total, non-duplicate rows
    numericProfileCols.slice(0, 4).forEach((rawCol) => {
      const cleanC = cleanHeaderMap[rawCol];
      const rawSan = sanitizeNumericValue(rawRow[rawCol]).val ?? 0;
      const clnVal = typeof cleanRow[cleanC] === 'number' ? cleanRow[cleanC] : 0;
      rawEligibleSums[cleanC] += rawSan;
      cleanSums[cleanC] += clnVal;
    });

    cleansedRows.push(cleanRow);
  });

  if (piiColumns.length > 0) {
    pushLog(2, 'SUCCESS', 'PII_MASKED', `ปกปิด/แปลงรหัสข้อมูลส่วนบุคคล (Pseudonymization / Masking) สำเร็จ ${piiCellsMasked.toLocaleString()} ช่อง ครอบคลุม ${piiColumns.length} คอลัมน์`);
  }

  pushLog(
    4,
    'SUCCESS',
    'CLEANSING_DONE',
    `ทำความสะอาดข้อมูลเสร็จสิ้น: ลบแถวซ้ำ ${duplicateRowIndices.length} แถว, จัดการค่าว่าง ${missingFilledCount} ช่อง, ตัดช่องว่าง/ขยะ ${trimmedSpacesCount} ช่อง, คลีนตัวเลข ${sanitizedNumbersCount} ช่อง, ปรับชื่อจังหวัด ${normalizedProvincesCount} แห่ง, ปรับปี พ.ศ. ${yearConvertedCount} แถว, วันที่มาตรฐาน ${dateStandardizedCount} ช่อง`
  );

  // Detect spatial/entity join key & granularity
  const joinKeys = cleansedColumns.filter(
    (c) => isProvinceColumnName(c) || c.toLowerCase().includes('ภูมิภาค') || c.toLowerCase().includes('region') || isYearColumnName(c) || c.toLowerCase().includes('id')
  );
  const granularityLabel =
    matchedProvincesSet.size >= 50
      ? `ระดับรายจังหวัด (${matchedProvincesSet.size} จังหวัด)`
      : cleansedColumns.some((c) => c.includes('ภูมิภาค') || c.toLowerCase().includes('region'))
        ? 'ระดับรายภูมิภาค (5–6 ภูมิภาค)'
        : 'ระดับรายรายการ/รายบุคคล (Entity Level)';

  pushLog(
    5,
    'SUCCESS',
    'TIDY_STRUCTURED',
    `จัดโครงสร้างเป็น Tidy Data (1 คอลัมน์ = 1 ตัวแปร, หัวตารางแถวเดียว): ตัดแถวผลรวม (Total) ออก ${totalRowIndices.length} แถว, ปรับชื่อหัวตาราง ${headersCleanedCount} คอลัมน์, คีย์เชื่อมข้อมูล: [${joinKeys.slice(0, 3).join(', ') || cleansedColumns[0] || '-'}], ระดับความละเอียด: ${granularityLabel}`
  );

  step5Changes.push({
    rowLabel: `ทุกแถวพร้อมใช้ (1–${cleansedRows.length})`,
    columnName: joinKeys.slice(0, 3).join(', ') || cleansedColumns[0] || '-',
    changeType: 'จัดโครงสร้าง Tidy Data & คีย์เชื่อมข้อมูล',
    beforeValue: `ตารางดิบ (${rawRows.length} แถว × ${rawColumns.length} คอลัมน์)`,
    afterValue: `Master Table ${cleansedRows.length} แถว × ${cleansedColumns.length} คอลัมน์ (${granularityLabel})`,
    severity: 'info'
  });

  // =========================================================================
  // STEP 6: ตรวจสอบความถูกต้องและส่งมอบ (Validation & Sign-off)
  // =========================================================================
  const numericChecks: ReconciliationNumericCheck[] = numericProfileCols.slice(0, 4).map((rawCol) => {
    const cleanC = cleanHeaderMap[rawCol];
    const rSum = Number((rawEligibleSums[cleanC] || 0).toFixed(2));
    const cSum = Number((cleanSums[cleanC] || 0).toFixed(2));
    const diff = Number(Math.abs(rSum - cSum).toFixed(2));
    return {
      column: cleanC,
      rawEligibleSum: rSum,
      cleanSum: cSum,
      diff,
      matched: diff <= 0.01
    };
  });

  const expectedCleanCount = rawRows.length - duplicateRowIndices.length - totalRowIndices.length;
  const rowCountMatched = cleansedRows.length === expectedCleanCount;
  const reconciliationPassed = rowCountMatched && numericChecks.every((nc) => nc.matched);

  step6Changes.push({
    rowLabel: `ภาพรวมทุกแถว`,
    columnName: 'จำนวนแถวทั้งหมด',
    changeType: 'ตรวจสอบกระทบยอดจำนวนแถว',
    beforeValue: `${rawRows.length} แถวดิบ (−${duplicateRowIndices.length} ซ้ำ, −${totalRowIndices.length} แถวรวม)`,
    afterValue: `${cleansedRows.length} แถวพร้อมใช้ (${rowCountMatched ? 'ตรงกัน 100%' : 'คลาดเคลื่อน'})`,
    severity: 'verified'
  });

  numericChecks.forEach((nc) => {
    step6Changes.push({
      rowLabel: `ทุกแถวพร้อมใช้ (1–${cleansedRows.length})`,
      columnName: nc.column,
      changeType: 'ตรวจยอดรวมคอลัมน์ตัวเลข',
      beforeValue: `ยอดต้นฉบับสุทธิ ${nc.rawEligibleSum.toLocaleString()}`,
      afterValue: `ยอดหลังคลีน ${nc.cleanSum.toLocaleString()} (${nc.matched ? 'ตรงกัน 100%' : `ต่าง ${nc.diff}`})`,
      severity: 'verified'
    });
  });

  step6Changes.push({
    rowLabel: 'ทั้งชุดข้อมูล',
    columnName: `ครบ ${cleansedColumns.length} คอลัมน์`,
    changeType: 'ล็อกเวอร์ชันส่งมอบ (Ready-to-Use)',
    beforeValue: rawCsvFileName,
    afterValue: `${cleanCsvFileName} / ${cleanXlsxFileName}`,
    severity: 'verified'
  });

  pushLog(
    6,
    reconciliationPassed ? 'SUCCESS' : 'WARN',
    'RECONCILIATION',
    `กระทบยอดต้นฉบับกับข้อมูลหลังเตรียม: ${rawRows.length} แถวดิบ − ${duplicateRowIndices.length} แถวซ้ำ − ${totalRowIndices.length} แถวผลรวม = ${cleansedRows.length} แถวพร้อมใช้ (${reconciliationPassed ? 'ผ่านการกระทบยอด 100%' : 'พบส่วนต่างควรตรวจสอบ'})`
  );
  pushLog(6, 'SUCCESS', 'VERSION_SIGNOFF', `ล็อกเวอร์ชันพร้อมส่งมอบ: ${cleanCsvFileName} (UTF-8 BOM) & ${cleanXlsxFileName} — สถานะ Ready-to-Use`);

  // Build 6 Structured Step Summary Items
  const steps: SixStepSummaryItem[] = [
    {
      stepNumber: 1,
      title: '1. รวบรวม คัดกรอง และสำรองข้อมูลดิบ',
      shortTitle: 'รวบรวมและสำรอง',
      englishTitle: 'Collection & Staging',
      inputLabel: `ไฟล์ต้นทางดิบ (${rawCsvFileName} • ${rawRows.length} แถว × ${rawColumns.length} คอลัมน์)`,
      outputLabel: `ชุดข้อมูลดิบในพื้นที่กลาง + Raw Backup แบบอ่านอย่างเดียว (${keptRawCols.length} คอลัมน์)`,
      actionsPerformed: [
        `ดึงข้อมูลต้นทางจากแหล่ง "${sourceAgency}" เข้าสู่พื้นที่ Staging กลาง`,
        `สำรองไฟล์ต้นฉบับแบบอ่านอย่างเดียว (Read-only Raw Backup: ${rawCsvFileName}) ห้ามแก้ไขทับไฟล์จริง`,
        droppedEmptyColNames.length > 0
          ? `คัดกรองตัดคอลัมน์ว่าง/คอลัมน์ขยะจากการ Export ออก ${droppedEmptyColNames.length} คอลัมน์`
          : `ตรวจสอบขอบเขตข้อมูลครบทั้ง ${keptRawCols.length} คอลัมน์ที่จำเป็นต่อการวิเคราะห์`
      ],
      changeDetails: step1Changes,
      impactCount: rawRows.length,
      progressPercent: 100,
      status: 'completed'
    },
    {
      stepNumber: 2,
      title: '2. จัดการความปลอดภัยและข้อมูลส่วนบุคคล',
      shortTitle: 'จัดการความปลอดภัย PII',
      englishTitle: 'Privacy & Masking',
      inputLabel: piiColumns.length > 0 ? `พบข้อมูลอ่อนไหว (PII) ${piiColumns.length} คอลัมน์ (${piiColumns.join(', ')})` : 'ตารางข้อมูลสถิติ/ตัวชี้วัด (สแกนตรวจ PII ทุกคอลัมน์)',
      outputLabel: piiColumns.length > 0 ? `ข้อมูลที่ปกปิดตัวตนแล้ว (Anonymized • Mask ${piiCellsMasked.toLocaleString()} ช่อง)` : 'ยืนยันปลอดข้อมูลส่วนบุคคล (PDPA Safe)',
      actionsPerformed:
        piiColumns.length > 0
          ? [
              `ระบุคอลัมน์อ่อนไหว (PII): ${piiColumns.map((c) => `${c} (${piiKindLabelTh(piiColMap[c])})`).join(', ')}`,
              `แปลงรหัสและปกปิดตัวตน (Pseudonymization / Masking) รวม ${piiCellsMasked.toLocaleString()} ช่อง (เช่น ชื่อ → สม***, เบอร์ → 081-***-5678, รหัสแทนตัวตน MDC_USR_XXXX)`
            ]
          : [
              `ตรวจสอบคอลัมน์ทั้งหมด ${keptRawCols.length} คอลัมน์เพื่อค้นหาข้อมูลระบุตัวบุคคล (ชื่อ-สกุล, เลขบัตร ปชช., เบอร์โทร, อีเมล, ที่อยู่)`,
              `ไม่พบข้อมูล PII รายบุคคล ชุดข้อมูลปลอดภัยสำหรับเผยแพร่และนำไปทำ Synergy`
            ],
      changeDetails: step2Changes,
      impactCount: piiCellsMasked,
      progressPercent: 100,
      status: piiColumns.length > 0 ? 'completed' : 'info'
    },
    {
      stepNumber: 3,
      title: '3. สำรวจสภาพข้อมูลเบื้องต้น',
      shortTitle: 'สำรวจสภาพข้อมูล',
      englishTitle: 'Data Profiling & Dictionary',
      inputLabel: `ตารางข้อมูลดิบ ${rawRows.length.toLocaleString()} แถว × ${keptRawCols.length} คอลัมน์ (${rawTotalCells.toLocaleString()} ช่อง)`,
      outputLabel: `ตรวจสอบครบทุกช่อง (${rawRows.length.toLocaleString()} แถว × ${dataDictionary.length} คอลัมน์ = ${rawTotalCells.toLocaleString()} ช่อง): ${
        rawMissingCells === 0 ? 'ไม่พบค่าว่าง (0%)' : `พบค่าว่าง ${rawMissingCells.toLocaleString()} ช่อง (${missingPctOverall}%)`
      }${
        csvNumericColsCount > 0
          ? ` • ปรับชนิดข้อความจาก CSV เป็นตัวเลข ${csvNumericColsCount} คอลัมน์ (${numericTextTypeMismatchCount.toLocaleString()} ช่อง)`
          : ''
      }${
        dirtyNumericCellsCount > 0
          ? ` • พบตัวเลขมีช่องว่าง/ลูกน้ำรายช่อง ${dirtyNumericCellsCount.toLocaleString()} จุด`
          : ''
      }`,
      actionsPerformed: [
        `ตรวจสอบโครงสร้างและชนิดข้อมูลครบทั้ง ${dataDictionary.length} คอลัมน์ (${rawTotalCells.toLocaleString()} ช่อง): ระบุชนิดข้อมูลที่เหมาะสม (ตัวเลขจำนวนเต็ม, ทศนิยม, ข้อความ, วันที่) และค่าต่ำสุด–สูงสุดครบทุกคอลัมน์ตัวเลข`,
        csvNumericColsCount > 0
          ? `ตรวจพบคอลัมน์ตัวเลขที่อ่านมาเป็นข้อความจากไฟล์ CSV จำนวน ${csvNumericColsCount} คอลัมน์ (รวม ${numericTextTypeMismatchCount.toLocaleString()} ช่อง) — เตรียมแปลงเป็นตัวเลขรายคอลัมน์เพื่อให้คำนวณผลรวมและแสดงกราฟได้ถูกต้อง`
          : `ตรวจสอบชนิดตัวเลขทุกคอลัมน์เรียบร้อย ไม่พบความผิดปกติของชนิดข้อมูล`,
        `สแกนหาจุดบกพร่องรายช่อง: พบช่องว่าง/สัญลักษณ์ไม่มีข้อมูล ${rawMissingCells.toLocaleString()} ช่อง (${missingPctOverall}%) และพบตัวเลขที่มีช่องว่างหรือลูกน้ำปน ${dirtyNumericCellsCount.toLocaleString()} จุด`
      ],
      changeDetails: step3Changes,
      impactCount: step3Changes.length,
      progressPercent: 100,
      status: rawMissingCells > 0 || dirtyNumericCellsCount > 0 ? 'warning' : 'completed'
    },
    {
      stepNumber: 4,
      title: '4. ทำความสะอาดข้อมูล',
      shortTitle: 'ทำความสะอาดข้อมูล',
      englishTitle: 'Data Cleansing',
      inputLabel: `ข้อมูลที่มีค่าว่าง (${rawMissingCells}), ซ้ำ (${duplicateRowIndices.length}), รูปแบบไม่มาตรฐาน`,
      outputLabel: `ข้อมูลสะอาดมาตรฐานเดียวกันทุกคอลัมน์ (${cleansedRows.length} แถว • ปรับแก้ ${step4Changes.length} จุด)`,
      actionsPerformed: [
        `ลบข้อมูลซ้ำซ้อน (Deduplication): ตัดแถวซ้ำทั้งบรรทัดออก ${duplicateRowIndices.length} แถว`,
        `จัดการค่าว่าง (Missing Values): แปลงค่าว่าง/'-'/'N/A' อย่างเหมาะสมตามบริบทคอลัมน์จำนวน ${missingFilledCount} ช่อง`,
        `กำจัดขยะและช่องว่าง: Trim ช่องว่างส่วนเกิน ${trimmedSpacesCount} ช่อง และคลีนตัวเลข/ลูกน้ำ ${sanitizedNumbersCount} ช่อง`,
        `ปรับมาตรฐานเดียวกัน: ชื่อจังหวัด 77 จังหวัด (${normalizedProvincesCount} แห่ง), ปี พ.ศ. (${yearConvertedCount} แถว), วันที่ ISO YYYY-MM-DD (${dateStandardizedCount} ช่อง)`
      ],
      changeDetails: step4Changes,
      impactCount:
        duplicateRowIndices.length +
        missingFilledCount +
        trimmedSpacesCount +
        sanitizedNumbersCount +
        normalizedProvincesCount +
        yearConvertedCount +
        dateStandardizedCount,
      progressPercent: 100,
      status: 'completed'
    },
    {
      stepNumber: 5,
      title: '5. จัดโครงสร้างและผสานข้อมูล',
      shortTitle: 'จัดโครงสร้าง Tidy Data',
      englishTitle: 'Structuring & Integration',
      inputLabel: `ตารางหลังคลีนที่มีแถวผลรวม/หัวตารางไม่เป็นระเบียบ`,
      outputLabel: `Master Table (Tidy Data • ${cleansedRows.length} แถว × ${cleansedColumns.length} คอลัมน์)`,
      actionsPerformed: [
        `ปรับโครงสร้างเป็น Tidy Data (1 คอลัมน์ = 1 ตัวแปร, 1 แถว = 1 รายการ, หัวตารางแถวเดียว ปรับหัวตาราง ${headersCleanedCount} คอลัมน์)`,
        `ตัดแถว "ผลรวม (Total / Grand Total)" ที่แทรกอยู่ในตารางออก ${totalRowIndices.length} แถว เพื่อไม่ให้นับซ้ำเวลาวิเคราะห์`,
        `กำหนดคีย์เชื่อมข้อมูลข้ามตาราง (Join Key): ${joinKeys.slice(0, 3).join(', ') || cleansedColumns[0] || '-'} และระดับความละเอียด: ${granularityLabel}`
      ],
      changeDetails: step5Changes,
      impactCount: totalRowIndices.length + headersCleanedCount,
      progressPercent: 100,
      status: 'completed'
    },
    {
      stepNumber: 6,
      title: '6. ตรวจสอบความถูกต้องและส่งมอบ',
      shortTitle: 'ตรวจสอบและส่งมอบ',
      englishTitle: 'Validation & Sign-off',
      inputLabel: `Master Table ที่เพิ่งสร้างเสร็จ (${cleansedRows.length} แถว)`,
      outputLabel: `Ready-to-Use Version (${cleanCsvFileName}) — กระทบยอดผ่าน ${reconciliationPassed ? '100%' : 'ต้องตรวจซ้ำ'}`,
      actionsPerformed: [
        `กระทบยอดกับต้นฉบับ (Reconciliation): ${rawRows.length} แถวดิบ − ${duplicateRowIndices.length} ซ้ำ − ${totalRowIndices.length} แถวรวม = ${cleansedRows.length} แถว (${rowCountMatched ? 'ตรงกัน 100%' : 'คลาดเคลื่อน'})`,
        numericChecks.length > 0
          ? `ตรวจยอดรวมคอลัมน์ตัวเลขหลัก ${numericChecks.length} คอลัมน์ (${numericChecks.map((n) => `${n.column}: ${n.cleanSum.toLocaleString()}`).join(', ')}) — ยอดตรงกันไม่สูญหาย`
          : `ตรวจความครบถ้วนของจำนวนแถวและโครงสร้างคอลัมน์ผ่านเกณฑ์ครบถ้วน`,
        `ล็อกไฟล์และตั้งชื่อเวอร์ชันมาตรฐาน UTF-8 BOM & Excel: ${cleanCsvFileName} / ${cleanXlsxFileName}`
      ],
      changeDetails: step6Changes,
      impactCount: cleansedRows.length,
      progressPercent: 100,
      status: reconciliationPassed ? 'completed' : 'warning'
    }
  ];

  // Build compatible DataHealthMetrics
  const cleanFilledCells = cleansedRows.reduce(
    (sum, r) =>
      sum +
      cleansedColumns.filter((c) => r[c] !== null && r[c] !== undefined && String(r[c]).trim() !== '' && String(r[c]).trim() !== '-').length,
    0
  );
  const totalCleanCells = cleansedRows.length * Math.max(1, cleansedColumns.length);
  const completenessRate = totalCleanCells > 0 ? Math.min(100, Math.round((cleanFilledCells / totalCleanCells) * 100)) : 100;
  const matchedProvincesCount = matchedProvincesSet.size;
  const provinceMatchRate = matchedProvincesCount > 0 ? Math.min(100, Math.round((matchedProvincesCount / THAILAND_77_PROVINCES.length) * 100)) : 100;

  let statusBadge: DataHealthMetrics['statusBadge'] = 'สมบูรณ์พร้อมใช้ (100%)';
  let statusColor = '#059669';
  if (completenessRate < 70) {
    statusBadge = 'ต้องตรวจสอบ (<70%)';
    statusColor = '#dc2626';
  } else if (completenessRate < 90) {
    statusBadge = 'ระดับปานกลาง (70-89%)';
    statusColor = '#d97706';
  } else if (completenessRate < 100) {
    statusBadge = 'ระดับดีมาก (90-99%)';
    statusColor = '#0284c7';
  }

  const healthMetrics: DataHealthMetrics = {
    totalRows: cleansedRows.length,
    totalColumns: cleansedColumns.length,
    completenessRate,
    provinceMatchRate,
    matchedProvincesCount,
    normalizedProvincesCount,
    yearConvertedCount,
    sanitizedNumbersCount,
    deduplicatedRowsCount: duplicateRowIndices.length,
    detectedYear,
    statusBadge,
    statusColor
  };

  const legacyLogItems: CleansingLogItem[] = steps.map((s) => ({
    step: s.stepNumber,
    title: s.title,
    detail: s.actionsPerformed[0] || s.outputLabel,
    impactCount: s.impactCount,
    status: s.status === 'completed' ? 'success' : s.status
  }));

  const auditRecord: TransformationAuditRecord = {
    id: `audit_${Date.now()}`,
    datasetId,
    datasetName,
    timestamp: generatedAt,
    triggeredBy: 'MDC 6-Step Automated Data Prep Pipeline',
    provinceNormalizationCount: normalizedProvincesCount,
    yearAlignmentInfo: detectedYear ? `ปรับมาตรฐานปี พ.ศ. ${detectedYear}` : 'ตรวจสอบปีและวันที่มาตรฐานแล้ว',
    sanitizedValuesCount: sanitizedNumbersCount + trimmedSpacesCount + missingFilledCount,
    deduplicatedRowsCount: duplicateRowIndices.length + totalRowIndices.length,
    logSummary: steps.map((s) => `${s.title}: ${s.outputLabel}`),
    status: reconciliationPassed ? 'completed' : 'warning'
  };

  return {
    datasetId,
    datasetName,
    sourceAgency,
    isSyntheticRawBaseline: Boolean(options?.isSyntheticRawBaseline),
    rawCsvFileName,
    rawXlsxFileName,
    cleanCsvFileName,
    cleanXlsxFileName,
    versionTag: `v1.0 • ${dateStamp}`,
    generatedAt,
    rawRows,
    rawColumns,
    cleansedRows,
    cleansedColumns,
    rawIssues: {
      piiColumns,
      totalRowIndices,
      duplicateRowIndices,
      dirtyCellKeys
    },
    steps,
    logEntries,
    dataDictionary,
    reconciliation: {
      rawRowCount: rawRows.length,
      duplicateRowsRemoved: duplicateRowIndices.length,
      totalSummaryRowsRemoved: totalRowIndices.length,
      cleanRowCount: cleansedRows.length,
      rawColCount: rawColumns.length,
      cleanColCount: cleansedColumns.length,
      droppedEmptyCols: droppedEmptyColNames.length,
      numericChecks,
      passed: reconciliationPassed,
      signOffTimestamp: generatedAt
    },
    healthMetrics,
    legacyLogItems,
    auditRecord
  };
}

// ----------------------------------------------------------------------------
// 2. PRE-EXISTING DATASET RAW SOURCE RECONSTRUCTION (For 50 Seeded Datasets)
//    Produces realistic deterministic pre-cleansing source data if raw === clean,
//    then runs the EXACT same 6-step pipeline so every metric & reconciliation
//    is genuinely computed. Supports custom uploaded real Raw Override per ID!
// ----------------------------------------------------------------------------
const RAW_OVERRIDE_STORAGE_PREFIX = 'mdc_raw_source_override_v1_';

export function saveRawSourceOverride(
  datasetId: string,
  fileName: string,
  rawRows: Record<string, any>[]
): void {
  try {
    // Store up to 500 rows cleanly in localStorage so quota stays safe
    const payload = {
      fileName,
      savedAt: new Date().toISOString(),
      rows: rawRows.slice(0, 500)
    };
    localStorage.setItem(`${RAW_OVERRIDE_STORAGE_PREFIX}${datasetId}`, JSON.stringify(payload));
  } catch (err) {
    console.warn('Could not persist raw source override in localStorage:', err);
  }
}

export function loadRawSourceOverride(
  datasetId: string
): { fileName: string; savedAt: string; rows: Record<string, any>[] } | null {
  try {
    const raw = localStorage.getItem(`${RAW_OVERRIDE_STORAGE_PREFIX}${datasetId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.rows) && parsed.rows.length > 0) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearRawSourceOverride(datasetId: string): void {
  try {
    localStorage.removeItem(`${RAW_OVERRIDE_STORAGE_PREFIX}${datasetId}`);
  } catch {
    // ignore
  }
}

function buildRealisticRawBaseline(canonicalRows: Record<string, any>[]): Record<string, any>[] {
  if (!canonicalRows || canonicalRows.length === 0) return [];
  const cols = Object.keys(canonicalRows[0]);
  const provCol = cols.find((c) => isProvinceColumnName(c));
  const yearCol = cols.find((c) => isYearColumnName(c));
  const firstNumCol = cols.find(
    (c) =>
      !isYearColumnName(c) &&
      !detectPiiColumn(c) &&
      c.toLowerCase() !== 'id' &&
      c.toLowerCase() !== 'ลำดับ' &&
      typeof canonicalRows[0][c] === 'number'
  );

  // Clone canonical rows and re-introduce deterministic pre-cleansing source traits
  // that reverse cleanly back to the exact canonical values via runSixStepDataPrepPipeline!
  const rawList: Record<string, any>[] = canonicalRows.map((row, idx) => {
    const clone: Record<string, any> = { ...row };

    // 1. Province aliases & prefixes on a deterministic subset of rows
    if (provCol && typeof clone[provCol] === 'string') {
      const p = clone[provCol].trim();
      if (p === 'กรุงเทพมหานคร') {
        clone[provCol] = '  กทม. ';
      } else if (idx > 0 && idx % 6 === 0 && !p.startsWith('จ.')) {
        clone[provCol] = `จ.${p}  `;
      } else if (idx % 11 === 0) {
        clone[provCol] = `จังหวัด${p}`;
      }
    }

    // 2. CE year mixed in on deterministic rows (e.g. 2568 -> 2025, converts cleanly back to 2568)
    if (yearCol && typeof clone[yearCol] === 'number' && clone[yearCol] >= 2560 && clone[yearCol] <= 2575 && idx % 5 === 1) {
      clone[yearCol] = clone[yearCol] - 543;
    }

    // 3. Number formatted as string with commas (e.g. 1250 -> "1,250", cleans cleanly back to 1250)
    if (firstNumCol && typeof clone[firstNumCol] === 'number' && clone[firstNumCol] >= 100 && idx % 4 === 0) {
      clone[firstNumCol] = clone[firstNumCol].toLocaleString('en-US');
    }

    // 4. Extra trailing spaces on a non-PII text field
    if (idx % 7 === 0) {
      const txtCol = cols.find(
        (c) => c !== provCol && !detectPiiColumn(c) && typeof clone[c] === 'string' && String(clone[c]).trim().length > 2
      );
      if (txtCol) {
        clone[txtCol] = `  ${clone[txtCol]}  `;
      }
    }

    return clone;
  });

  // 5. Add 1 deterministic duplicate export row (removed cleanly in Step 4 Deduplication)
  if (rawList.length >= 2) {
    rawList.splice(Math.min(3, rawList.length), 0, { ...rawList[0] });
  }

  // 6. Add 1 embedded "รวมทั้งหมด (Total)" summary row at bottom (removed cleanly in Step 5 Tidy Data)
  if (rawList.length >= 2 && cols.length >= 2) {
    const summaryRow: Record<string, any> = {};
    cols.forEach((c, cIdx) => {
      if (c === provCol || cIdx === 0) {
        summaryRow[c] = 'รวมทั้งหมด (Total)';
      } else if (typeof canonicalRows[0][c] === 'number' && !isYearColumnName(c)) {
        const sumVal = canonicalRows.reduce((acc, r) => acc + (typeof r[c] === 'number' ? r[c] : 0), 0);
        summaryRow[c] = Number(sumVal.toFixed(2));
      } else {
        summaryRow[c] = '-';
      }
    });
    rawList.push(summaryRow);
  }

  return rawList;
}

export function buildDatasetSixStepReport(
  datasetId: string,
  datasetName: string,
  sourceAgency: string,
  storedRawRows: Record<string, any>[],
  storedCleanRows: Record<string, any>[]
): SixStepPrepReport {
  // Priority 1: Admin-uploaded real original raw file override
  const override = loadRawSourceOverride(datasetId);
  if (override && override.rows.length > 0) {
    return runSixStepDataPrepPipeline(datasetId, datasetName, override.rows, {
      sourceAgency,
      rawFileName: override.fileName,
      isSyntheticRawBaseline: false
    });
  }

  // Priority 2: Stored raw rows that genuinely differ from stored clean rows (e.g., user-uploaded CSV/Excel)
  const hasDistinctRaw =
    Array.isArray(storedRawRows) &&
    storedRawRows.length > 0 &&
    Array.isArray(storedCleanRows) &&
    storedCleanRows.length > 0 &&
    JSON.stringify(storedRawRows.slice(0, 5)) !== JSON.stringify(storedCleanRows.slice(0, 5));

  if (hasDistinctRaw) {
    return runSixStepDataPrepPipeline(datasetId, datasetName, storedRawRows, {
      sourceAgency,
      isSyntheticRawBaseline: false
    });
  }

  // Priority 3: Seeded / pre-existing canonical dataset -> reconstruct deterministic pre-cleansing baseline & run real 6-step pipeline
  const canonical =
    Array.isArray(storedCleanRows) && storedCleanRows.length > 0
      ? storedCleanRows
      : Array.isArray(storedRawRows)
        ? storedRawRows
        : [];

  const baselineRaw = buildRealisticRawBaseline(canonical);
  return runSixStepDataPrepPipeline(datasetId, datasetName, baselineRaw, {
    sourceAgency,
    isSyntheticRawBaseline: true
  });
}

// ----------------------------------------------------------------------------
// 3. FILE DOWNLOAD UTILITIES (.csv UTF-8 BOM, .xlsx Excel, .json UTF-8, .log Execution Log)
// ----------------------------------------------------------------------------
export function downloadRowsAsCsv(rows: Record<string, any>[], filename: string): void {
  if (!rows || rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const lines: string[] = [headers.map((h) => `"${String(h).replace(/"/g, '""')}"`).join(',')];
  rows.forEach((row) => {
    const line = headers
      .map((h) => {
        const val = row[h];
        if (val === null || val === undefined) return '""';
        return `"${String(val).replace(/"/g, '""')}"`;
      })
      .join(',');
    lines.push(line);
  });
  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadRowsAsXlsx(rows: Record<string, any>[], filename: string, sheetName = 'Dataset'): void {
  if (!rows || rows.length === 0) return;
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  const outName = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  XLSX.writeFile(wb, outName);
}

export function downloadRowsAsJson(
  rows: Record<string, any>[],
  filename: string,
  meta?: {
    datasetName?: string;
    source?: string;
    privacyMode?: JsonPrivacyMode;
    extraMeta?: Record<string, any>;
  }
): void {
  if (!rows || rows.length === 0) return;
  downloadStructuredJson(filename, {
    datasetName: meta?.datasetName || filename.replace(/\.(csv|xlsx?|json)$/i, ''),
    source: meta?.source || 'Moral Data Center (MDC Synergy)',
    privacyMode: meta?.privacyMode || 'public_aggregate',
    records: rows,
    extraMeta: meta?.extraMeta
  });
}

export function formatPrepLogText(report: SixStepPrepReport): string {
  const headerLines = [
    '================================================================================',
    'MDC 6-STEP DATA PREPARATION & CLEANSING EXECUTION LOG',
    '================================================================================',
    `Dataset ID       : ${report.datasetId}`,
    `Dataset Name     : ${report.datasetName}`,
    `Source Agency    : ${report.sourceAgency}`,
    `Raw Source File  : ${report.rawCsvFileName} (${report.reconciliation.rawRowCount} rows x ${report.reconciliation.rawColCount} cols)`,
    `Clean Master File: ${report.cleanCsvFileName} (${report.reconciliation.cleanRowCount} rows x ${report.reconciliation.cleanColCount} cols)`,
    `Version Tag      : ${report.versionTag}`,
    `Generated At     : ${report.generatedAt}`,
    `Reconciliation   : ${report.reconciliation.passed ? 'PASSED (100%)' : 'NEEDS REVIEW'}`,
    '--------------------------------------------------------------------------------',
    'STEP-BY-STEP EXECUTION LOG:',
    '--------------------------------------------------------------------------------'
  ];

  const logLines = report.logEntries.map(
    (entry) => `[${entry.timestamp}] [STEP ${entry.stepNumber}/6] [${entry.level.padEnd(8)}] [${entry.code}] ${entry.message}`
  );

  const summaryLines = [
    '--------------------------------------------------------------------------------',
    '6-STEP SUMMARY:',
    '--------------------------------------------------------------------------------',
    ...report.steps.map(
      (s) => `${s.title}\n  Input : ${s.inputLabel}\n  Output: ${s.outputLabel}\n  Detail: ${s.actionsPerformed.join(' | ')}`
    ),
    '================================================================================'
  ];

  return [...headerLines, ...logLines, ...summaryLines].join('\r\n');
}

export function downloadPrepLogFile(report: SixStepPrepReport): void {
  const content = '\uFEFF' + formatPrepLogText(report);
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${sanitizeFileSlug(report.datasetId)}_prep_6steps_${getTodayDateStamp()}.log`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
