// ----------------------------------------------------------------------------
// Smart Spreadsheet, CSV & JSON Parser for Thai Government / Institutional Reports
// Handles:
// - UTF-8 BOM, UTF-16LE/BE, and Windows-874 (TIS-620) Thai legacy encodings
// - Structured JSON (.json): Array of Objects, { records/data/rows: [...] },
//   { columns, rows }, 2D Arrays, and automatic dot-flattening of nested objects
// - Multi-line report header banners (e.g. BOT FI_CB_011_S4, NSO, NESDC)
// - Auto header row detection + 2-tier grouped super-headers + manual override
// - Auto semantic naming for populated columns with blank headers (ลำดับ, จังหวัด / พื้นที่)
// - Pruning completely empty trailing columns & separating bottom footnotes
// ----------------------------------------------------------------------------
import * as XLSX from 'xlsx';
import { THAILAND_77_PROVINCES } from './dataCleansingService';

export interface InferredColumnInfo {
  colIndex: number;
  assignedName: string;
  reason: string;
}

export interface SmartSpreadsheetParseResult {
  fileName: string;
  sheetName: string;
  detectedEncoding: string;
  rawMatrix: string[][];
  headerRowIndex: number; // 0-based index in rawMatrix
  autoDetectedHeaderRowIndex: number;
  parentGroupRowIndex: number | null;
  columns: string[];
  rows: Record<string, any>[];
  reportMetadata: string[];
  footnotes: string[];
  inferredColumns: InferredColumnInfo[];
  prunedEmptyColumnCount: number;
  skippedBlankRowCount: number;
  suggestedAgency: string | null;
  suggestedTitle: string | null;
}

const METADATA_LINE_PATTERNS = [
  /^\(?หน่วย\s*[:：]/i,
  /^ปรับปรุงล่าสุด\s*[:：]/i,
  /^วันที่เรียกข้อมูล\s*[:：]/i,
  /^ข้อมูล\s*ณ\s*วันที่/i,
  /^Last\s*Updated\s*[:：]/i,
  /^Retrieved\s*[:：]/i,
  /^Unit\s*[:：]/i,
  /^Source\s*[:：]/i,
  /^ที่มา\s*[:：]/i
];

const FOOTNOTE_LINE_PATTERNS = [
  /^\d+\s*\//, // e.g. 1/ 2/ 3/
  /^\*+/, // e.g. * ** ***
  /^หมายเหตุ\s*[:：]?/i,
  /^ที่มา\s*[:：]?/i,
  /^แหล่งที่มา\s*[:：]?/i,
  /^Note\s*[:：]?/i,
  /^Source\s*[:：]?/i,
  /^Remark\s*[:：]?/i
];

const THAI_REGION_KEYWORDS = ['ภาคเหนือ', 'ภาคกลาง', 'ภาคตะวันออกเฉียงเหนือ', 'ภาคอีสาน', 'ภาคใต้', 'ภาคตะวันออก', 'ภาคตะวันตก', 'กรุงเทพและปริมณฑล'];

const PROVINCE_LOOKUP_SET = new Set(
  THAILAND_77_PROVINCES.map((p) => p.replace(/^จังหวัด|^จ\./, '').trim())
);

function isNumericLike(raw: string): boolean {
  const s = raw.trim();
  if (!s) return false;
  if (s === '-' || s === '—' || s === '–' || s === 'N/A' || s === 'n/a') return false;
  // Matches numbers with commas, decimals, +/-, %, currency, or accounting parens like (1,234.50)
  const cleaned = s
    .replace(/^\((.*)\)$/, '$1')
    .replace(/[,฿$%\s]/g, '');
  return /^[+-]?\d+(\.\d+)?$/.test(cleaned);
}

function isProvinceLikeValue(raw: string): boolean {
  const s = raw.trim().replace(/^จังหวัด|^จ\./, '').trim();
  if (!s) return false;
  if (PROVINCE_LOOKUP_SET.has(s)) return true;
  if (s === 'กรุงเทพ' || s === 'กทม' || s === 'กทม.') return true;
  return false;
}

function isRegionLikeValue(raw: string): boolean {
  const s = raw.trim();
  return THAI_REGION_KEYWORDS.some((kw) => s.includes(kw));
}

function isYearLikeValue(raw: string): boolean {
  const s = raw.trim().replace(/^พ\.ศ\.\s*/, '');
  if (!/^\d{4}$/.test(s)) return false;
  const n = Number(s);
  return (n >= 2500 && n <= 2620) || (n >= 1980 && n <= 2060);
}

function isMetadataLine(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  return METADATA_LINE_PATTERNS.some((re) => re.test(t));
}

function isFootnoteLine(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  return FOOTNOTE_LINE_PATTERNS.some((re) => re.test(t));
}

/**
 * Decode CSV/TSV bytes safely supporting UTF-8 BOM, UTF-16LE/BE, strict UTF-8,
 * and automatic fallback to Thai legacy Windows-874 / TIS-620.
 */
export function decodeCsvBytesToText(bytes: Uint8Array): { text: string; encoding: string } {
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    const text = new TextDecoder('utf-8').decode(bytes.subarray(3));
    return { text, encoding: 'UTF-8 (BOM)' };
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    const text = new TextDecoder('utf-16le').decode(bytes.subarray(2));
    return { text, encoding: 'UTF-16LE' };
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    const text = new TextDecoder('utf-16be').decode(bytes.subarray(2));
    return { text, encoding: 'UTF-16BE' };
  }

  try {
    const strictUtf8 = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return { text: strictUtf8.replace(/^\uFEFF/, ''), encoding: 'UTF-8' };
  } catch {
    try {
      const tisText = new TextDecoder('windows-874').decode(bytes);
      return { text: tisText.replace(/^\uFEFF/, ''), encoding: 'Windows-874 / TIS-620' };
    } catch {
      const fallback = new TextDecoder('utf-8').decode(bytes);
      return { text: fallback.replace(/^\uFEFF/, ''), encoding: 'UTF-8 (Fallback)' };
    }
  }
}

/**
 * Detect dominant delimiter for CSV/TSV text (comma, tab, or semicolon).
 */
function detectCsvDelimiter(text: string): ',' | '\t' | ';' {
  const sampleLines = text.split(/\r?\n/).slice(0, 40).filter((l) => l.trim().length > 0);
  let commaScore = 0;
  let tabScore = 0;
  let semiScore = 0;

  for (const line of sampleLines) {
    // Strip quoted segments before counting delimiters
    const unquoted = line.replace(/"([^"]|"")*"/g, '');
    const commas = (unquoted.match(/,/g) || []).length;
    const tabs = (unquoted.match(/\t/g) || []).length;
    const semis = (unquoted.match(/;/g) || []).length;
    if (commas >= 2) commaScore += commas;
    if (tabs >= 2) tabScore += tabs;
    if (semis >= 2) semiScore += semis;
  }

  if (tabScore > commaScore && tabScore >= semiScore && tabScore > 0) return '\t';
  if (semiScore > commaScore && semiScore > tabScore && semiScore > 0) return ';';
  return ',';
}

/**
 * Convert raw workbook or text bytes into a normalized 2D string matrix.
 */
export function extractRawMatrixFromBuffer(
  buffer: ArrayBuffer,
  fileName: string
): { matrix: string[][]; sheetName: string; encoding: string } {
  const lowerName = (fileName || '').toLowerCase();
  const isTextTable = lowerName.endsWith('.csv') || lowerName.endsWith('.tsv') || lowerName.endsWith('.txt');

  let wb: XLSX.WorkBook;
  let encoding = 'Excel Binary';

  if (isTextTable) {
    const bytes = new Uint8Array(buffer);
    const decoded = decodeCsvBytesToText(bytes);
    encoding = decoded.encoding;
    const fsDelim = detectCsvDelimiter(decoded.text);
    wb = XLSX.read(decoded.text, {
      type: 'string',
      raw: true,
      FS: fsDelim
    });
  } else {
    const uint8 = new Uint8Array(buffer);
    wb = XLSX.read(uint8, { type: 'array', raw: false });
  }

  const sheetName = wb.SheetNames[0] || 'Sheet1';
  const ws = wb.Sheets[sheetName];
  if (!ws) {
    return { matrix: [], sheetName, encoding };
  }

  const aoa = XLSX.utils.sheet_to_json<any[]>(ws, {
    header: 1,
    defval: '',
    blankrows: true,
    raw: false
  });

  // Expand horizontal merged cells on top rows (e.g. group headers in .xlsx reports)
  const merges = ws['!merges'] || [];
  const normalizedMatrix: string[][] = aoa.map((row) =>
    Array.isArray(row)
      ? row.map((cell) => (cell === null || cell === undefined ? '' : String(cell)))
      : []
  );

  // Only fill horizontal merges within the first 25 rows when target cells are blank
  for (const merge of merges) {
    if (merge.s.r > 25) continue;
    const sourceVal = normalizedMatrix[merge.s.r]?.[merge.s.c] || '';
    if (!sourceVal.trim()) continue;
    // Vertical merge across 2 header rows: propagate down so header row keeps label
    if (merge.e.r > merge.s.r && merge.e.r - merge.s.r <= 2 && merge.s.c === merge.e.c) {
      for (let r = merge.s.r + 1; r <= merge.e.r; r++) {
        if (!normalizedMatrix[r]) normalizedMatrix[r] = [];
        if (!normalizedMatrix[r][merge.s.c]?.trim()) {
          normalizedMatrix[r][merge.s.c] = sourceVal;
        }
      }
    }
  }

  return { matrix: normalizedMatrix, sheetName, encoding };
}

function countNonEmpty(row: string[]): number {
  let count = 0;
  for (const cell of row) {
    if (cell && cell.trim() !== '') count++;
  }
  return count;
}

/**
 * Automatically detect which row index in rawMatrix is the true tabular header row.
 */
export function detectBestHeaderRowIndex(rawMatrix: string[][]): number {
  if (!rawMatrix || rawMatrix.length === 0) return 0;

  const scanLimit = Math.min(rawMatrix.length, 30);

  // Compute dominant multi-column row width across the first 60 rows
  const multiColCounts: number[] = [];
  for (let i = 0; i < Math.min(rawMatrix.length, 60); i++) {
    const c = countNonEmpty(rawMatrix[i]);
    if (c >= 2) multiColCounts.push(c);
  }
  if (multiColCounts.length === 0) return 0;

  multiColCounts.sort((a, b) => a - b);
  const dominantWidth = multiColCounts[Math.floor(multiColCounts.length * 0.75)] || multiColCounts[0];

  let bestRowIdx = 0;
  let bestScore = -Infinity;

  for (let r = 0; r < scanLimit; r++) {
    const row = rawMatrix[r];
    const nonEmptyCells = row.map((c) => c.trim()).filter((c) => c !== '');
    const nonEmptyCount = nonEmptyCells.length;

    if (nonEmptyCount === 0) continue;

    // 1-column rows are almost always report banners/titles when the table has >= 3 columns
    if (nonEmptyCount === 1 && dominantWidth >= 3) {
      continue;
    }

    const joined = nonEmptyCells.join(' ');
    if (isMetadataLine(joined)) continue;

    let textCells = 0;
    let numericCells = 0;
    let provinceCells = 0;
    let longNarrativeCells = 0;

    for (const val of nonEmptyCells) {
      if (isNumericLike(val)) {
        numericCells++;
      } else {
        textCells++;
        if (isProvinceLikeValue(val)) provinceCells++;
        if (val.length > 75) longNarrativeCells++;
      }
    }

    // Headers should be mostly text labels (not mostly numbers and not province data rows)
    const textRatio = nonEmptyCount > 0 ? textCells / nonEmptyCount : 0;
    if (textCells === 0) continue;

    let score = 0;

    // Coverage relative to dominant table width (allow 1-2 blank leading columns like BOT CSV)
    const widthRatio = Math.min(1.15, nonEmptyCount / Math.max(1, dominantWidth));
    score += widthRatio * 45;
    score += textRatio * 35;
    score -= numericCells * 10;
    score -= provinceCells * 20; // A row containing "กรุงเทพมหานคร" is data, not header!
    score -= longNarrativeCells * 12;

    // Look ahead at the next 1..5 non-empty rows to verify they look like real tabular data
    let dataLikeNextRows = 0;
    let checkedNext = 0;
    for (let nextR = r + 1; nextR < rawMatrix.length && checkedNext < 5; nextR++) {
      const nextRow = rawMatrix[nextR];
      const nextVals = nextRow.map((c) => c.trim()).filter((c) => c !== '');
      if (nextVals.length === 0) continue;
      checkedNext++;

      const nextNums = nextVals.filter((v) => isNumericLike(v)).length;
      const nextProvs = nextVals.filter((v) => isProvinceLikeValue(v)).length;
      const nextWidthOk = nextVals.length >= Math.max(2, Math.floor(dominantWidth * 0.6));

      if (nextWidthOk && (nextNums >= 1 || nextProvs >= 1)) {
        dataLikeNextRows++;
      }
    }

    if (checkedNext > 0) {
      score += (dataLikeNextRows / checkedNext) * 40;
    }

    // Immediate next non-empty row check: if next row is ANOTHER pure-text row with MORE text cells,
    // current row is likely a super-header (group header) rather than the leaf column header row!
    for (let nextR = r + 1; nextR < Math.min(rawMatrix.length, r + 3); nextR++) {
      const nextVals = rawMatrix[nextR].map((c) => c.trim()).filter((c) => c !== '');
      if (nextVals.length === 0) continue;
      const nextNums = nextVals.filter((v) => isNumericLike(v)).length;
      const nextProvs = nextVals.filter((v) => isProvinceLikeValue(v)).length;
      const nextTexts = nextVals.length - nextNums;
      if (nextNums === 0 && nextProvs === 0 && nextTexts > textCells) {
        score -= 28;
      }
      break;
    }

    // Mild preference for row 0 when scores tie on clean standard CSVs
    if (r === 0 && widthRatio >= 0.8 && textRatio >= 0.8) {
      score += 6;
    }

    if (score > bestScore) {
      bestScore = score;
      bestRowIdx = r;
    }
  }

  return bestRowIdx;
}

/**
 * Build structured rows, columns, metadata, and footnotes from a 2D matrix
 * starting at a chosen headerRowIndex (auto-detected or user-overridden).
 */
export function buildParsedTableFromMatrix(
  rawMatrix: string[][],
  fileName: string,
  sheetName: string,
  detectedEncoding: string,
  overrideHeaderRowIndex?: number
): SmartSpreadsheetParseResult {
  const autoDetectedHeaderRowIndex = detectBestHeaderRowIndex(rawMatrix);
  const headerRowIndex =
    typeof overrideHeaderRowIndex === 'number' &&
    overrideHeaderRowIndex >= 0 &&
    overrideHeaderRowIndex < rawMatrix.length
      ? overrideHeaderRowIndex
      : autoDetectedHeaderRowIndex;

  // Check if the row immediately above headerRowIndex is a 2nd-tier parent group header row
  let parentGroupRowIndex: number | null = null;
  if (headerRowIndex > 0) {
    const prevRow = rawMatrix[headerRowIndex - 1] || [];
    const prevVals = prevRow.map((c) => c.trim()).filter((c) => c !== '');
    const prevJoined = prevVals.join(' ');
    const prevNums = prevVals.filter((v) => isNumericLike(v)).length;
    const prevProvs = prevVals.filter((v) => isProvinceLikeValue(v)).length;
    // A parent group header has >= 2 short text cells (e.g. "เงินรับฝาก" / "เงินให้สินเชื่อ")
    // and is NOT a report metadata line
    if (
      prevVals.length >= 2 &&
      prevNums === 0 &&
      prevProvs === 0 &&
      !isMetadataLine(prevJoined) &&
      prevVals.every((v) => v.length <= 45)
    ) {
      parentGroupRowIndex = headerRowIndex - 1;
    }
  }

  // Extract report metadata lines above the table header (excluding parentGroupRow if detected)
  const metadataCutoff = parentGroupRowIndex !== null ? parentGroupRowIndex : headerRowIndex;
  const reportMetadata: string[] = [];
  for (let r = 0; r < metadataCutoff; r++) {
    const vals = (rawMatrix[r] || []).map((c) => c.trim()).filter((c) => c !== '');
    if (vals.length > 0) {
      reportMetadata.push(vals.join(' '));
    }
  }

  // Separate bottom footnotes from data rows
  const rawAfterHeader = rawMatrix.slice(headerRowIndex + 1);
  const footnotesReversed: string[] = [];
  let dataEndIdx = rawAfterHeader.length - 1;

  // Estimate normal table width from header + first few data rows
  const headerNonEmptyCount = countNonEmpty(rawMatrix[headerRowIndex] || []);
  const isMultiColTable = headerNonEmptyCount >= 3;

  while (dataEndIdx >= 0) {
    const row = rawAfterHeader[dataEndIdx] || [];
    const vals = row.map((c) => c.trim()).filter((c) => c !== '');
    if (vals.length === 0) {
      dataEndIdx--;
      continue;
    }
    const firstText = vals[0];
    if (vals.length === 1 && (isFootnoteLine(firstText) || (isMultiColTable && !isNumericLike(firstText)))) {
      footnotesReversed.push(vals.join(' '));
      dataEndIdx--;
      continue;
    }
    break;
  }
  const footnotes = footnotesReversed.reverse();

  // Keep non-empty data rows between headerRowIndex+1 and dataEndIdx
  const dataMatrixRows: string[][] = [];
  let skippedBlankRowCount = 0;
  for (let i = 0; i <= dataEndIdx; i++) {
    const row = rawAfterHeader[i] || [];
    if (countNonEmpty(row) === 0) {
      skippedBlankRowCount++;
      continue;
    }
    dataMatrixRows.push(row);
  }

  // Determine maximum column span across header, optional parent header, and data rows
  const headerRow = rawMatrix[headerRowIndex] || [];
  const parentRow = parentGroupRowIndex !== null ? rawMatrix[parentGroupRowIndex] || [] : [];
  let maxCols = Math.max(headerRow.length, parentRow.length);
  for (const r of dataMatrixRows) {
    if (r.length > maxCols) maxCols = r.length;
  }

  // Build forward-filled parent group labels (for disambiguating duplicate sub-headers like "อื่น ๆ")
  const parentGroupAtCol: string[] = [];
  let lastParentLabel = '';
  for (let c = 0; c < maxCols; c++) {
    const rawParent = (parentRow[c] || '').replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
    if (rawParent) lastParentLabel = rawParent;
    parentGroupAtCol[c] = lastParentLabel;
  }

  // Determine active columns (prune columns that are empty in BOTH header AND all data rows)
  const activeColIndices: number[] = [];
  let prunedEmptyColumnCount = 0;

  for (let c = 0; c < maxCols; c++) {
    const hVal = (headerRow[c] || '').trim();
    const pVal = (parentRow[c] || '').trim();
    const hasData = dataMatrixRows.some((r) => (r[c] || '').trim() !== '');
    if (!hVal && !pVal && !hasData) {
      prunedEmptyColumnCount++;
      continue;
    }
    // Also prune a column that has ONLY a parent banner ghost or empty header with zero data rows
    if (!hasData && !hVal) {
      prunedEmptyColumnCount++;
      continue;
    }
    activeColIndices.push(c);
  }

  // Infer names for active columns (handling empty headers + disambiguating duplicates)
  const inferredColumns: InferredColumnInfo[] = [];
  const rawNamesPerActiveCol: string[] = [];

  for (let idx = 0; idx < activeColIndices.length; idx++) {
    const c = activeColIndices[idx];
    const cleanHeader = (headerRow[c] || '').replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
    const directParent = (parentRow[c] || '').replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();

    if (cleanHeader) {
      rawNamesPerActiveCol.push(cleanHeader);
      continue;
    }

    if (directParent) {
      rawNamesPerActiveCol.push(directParent);
      inferredColumns.push({
        colIndex: c,
        assignedName: directParent,
        reason: 'ดึงชื่อจากแถวหัวกลุ่มด้านบน'
      });
      continue;
    }

    // Semantically infer column name from actual column data values
    const sampleVals = dataMatrixRows
      .slice(0, 60)
      .map((r) => (r[c] || '').trim())
      .filter((v) => v !== '');

    const provMatches = sampleVals.filter((v) => isProvinceLikeValue(v)).length;
    const regionMatches = sampleVals.filter((v) => isRegionLikeValue(v)).length;
    const yearMatches = sampleVals.filter((v) => isYearLikeValue(v)).length;

    // Check sequential integers (1, 2, 3, ...)
    const intVals = sampleVals.slice(0, 15).map((v) => Number(v.replace(/,/g, '')));
    const isSequentialOrder =
      intVals.length >= 2 &&
      intVals.every((n) => Number.isInteger(n) && n >= 1) &&
      intVals[0] === 1 &&
      intVals[1] === 2;

    let inferredName = `คอลัมน์_${idx + 1}`;
    let reason = 'เติมชื่ออัตโนมัติ (ช่องหัวตารางว่างแต่มีข้อมูล)';

    if (provMatches >= 1 && provMatches / Math.max(1, sampleVals.length) >= 0.08) {
      inferredName = 'จังหวัด / พื้นที่';
      reason = `ตรวจพบชื่อจังหวัดไทย (${provMatches} แถวตัวอย่าง)`;
    } else if (isSequentialOrder) {
      inferredName = 'ลำดับ';
      reason = 'ตรวจพบเลขลำดับเรียงต่อเนื่อง (1, 2, 3, ...)';
    } else if (regionMatches >= 2) {
      inferredName = 'ภูมิภาค';
      reason = 'ตรวจพบชื่อภูมิภาคของไทย';
    } else if (yearMatches >= 2 && yearMatches / Math.max(1, sampleVals.length) >= 0.6) {
      inferredName = 'ปี';
      reason = 'ตรวจพบค่าปี พ.ศ./ค.ศ.';
    }

    rawNamesPerActiveCol.push(inferredName);
    inferredColumns.push({
      colIndex: c,
      assignedName: inferredName,
      reason
    });
  }

  // Disambiguate duplicate column headers cleanly
  const counts = new Map<string, number>();
  for (const name of rawNamesPerActiveCol) {
    counts.set(name, (counts.get(name) || 0) + 1);
  }

  const finalColumns: string[] = [];
  const usedNames = new Map<string, number>();

  for (let idx = 0; idx < activeColIndices.length; idx++) {
    const c = activeColIndices[idx];
    let candidate = rawNamesPerActiveCol[idx];

    if ((counts.get(candidate) || 0) > 1 && parentGroupAtCol[c]) {
      candidate = `${parentGroupAtCol[c]} - ${candidate}`;
    }

    const prevUse = usedNames.get(candidate) || 0;
    if (prevUse > 0) {
      const uniqueCandidate = `${candidate} (${prevUse + 1})`;
      usedNames.set(candidate, prevUse + 1);
      usedNames.set(uniqueCandidate, 1);
      finalColumns.push(uniqueCandidate);
    } else {
      usedNames.set(candidate, 1);
      finalColumns.push(candidate);
    }
  }

  // Materialize row objects with every column present (no missing keys!)
  const rows: Record<string, any>[] = dataMatrixRows.map((rawRow) => {
    const obj: Record<string, any> = {};
    for (let idx = 0; idx < activeColIndices.length; idx++) {
      const c = activeColIndices[idx];
      const colName = finalColumns[idx];
      const cell = rawRow[c];
      obj[colName] = cell === undefined || cell === null ? '' : cell;
    }
    return obj;
  });

  // Suggest agency & dataset title from reportMetadata when available
  let suggestedAgency: string | null = null;
  let suggestedTitle: string | null = null;
  if (reportMetadata.length > 0) {
    const firstLine = reportMetadata[0];
    if (
      firstLine.length <= 80 &&
      /ธนาคาร|กระทรวง|กรม|สำนักงาน|สถาบัน|กองทุน|องค์การ|ศูนย์|มหาวิทยาลัย|สภา/.test(firstLine)
    ) {
      suggestedAgency = firstLine;
    }
    const titleCandidate = reportMetadata.find(
      (line, idx) =>
        (idx > 0 || !suggestedAgency) &&
        !isMetadataLine(line) &&
        line.length >= 6
    );
    if (titleCandidate) {
      suggestedTitle = titleCandidate;
    }
  }

  return {
    fileName,
    sheetName,
    detectedEncoding,
    rawMatrix,
    headerRowIndex,
    autoDetectedHeaderRowIndex,
    parentGroupRowIndex,
    columns: finalColumns,
    rows,
    reportMetadata,
    footnotes,
    inferredColumns,
    prunedEmptyColumnCount,
    skippedBlankRowCount,
    suggestedAgency,
    suggestedTitle
  };
}

/**
 * Flatten a potentially nested JSON object using dot notation (`stats.score`).
 * Primitive arrays are joined with ", "; null/undefined map to "".
 */
export function flattenJsonRecord(
  input: Record<string, any>,
  prefix = ''
): Record<string, any> {
  const out: Record<string, any> = {};
  if (!input || typeof input !== 'object') return out;

  for (const [rawKey, value] of Object.entries(input)) {
    const key = prefix ? `${prefix}.${rawKey}` : rawKey;
    if (value === null || value === undefined) {
      out[key] = '';
    } else if (Array.isArray(value)) {
      if (value.length === 0) {
        out[key] = '';
      } else if (value.every((item) => item === null || item === undefined || typeof item !== 'object')) {
        out[key] = value
          .filter((item) => item !== null && item !== undefined && String(item).trim() !== '')
          .map((item) => String(item))
          .join(', ');
      } else {
        out[key] = JSON.stringify(value);
      }
    } else if (typeof value === 'object') {
      const nestedEntries = Object.entries(value);
      if (nestedEntries.length === 0) {
        out[key] = '';
      } else {
        Object.assign(out, flattenJsonRecord(value, key));
      }
    } else {
      out[key] = value;
    }
  }
  return out;
}

const JSON_ARRAY_ENVELOPE_KEYS = [
  'records',
  'data',
  'rows',
  'items',
  'results',
  'datasets',
  'projects',
  'entries',
  'list',
  'topics'
];

function extractMetadataFromJsonEnvelope(parsed: Record<string, any>): {
  suggestedTitle: string | null;
  suggestedAgency: string | null;
  reportMetadata: string[];
} {
  const reportMetadata: string[] = [];
  const titleVal =
    parsed.datasetName ||
    parsed.dataset?.name ||
    parsed.title ||
    parsed.name ||
    null;
  const agencyVal =
    parsed.sourceAgency ||
    parsed.agency?.agencyName ||
    (typeof parsed.agency === 'string' ? parsed.agency : null) ||
    parsed.source ||
    null;

  if (typeof titleVal === 'string' && titleVal.trim()) {
    reportMetadata.push(titleVal.trim());
  }
  if (typeof agencyVal === 'string' && agencyVal.trim()) {
    reportMetadata.push(`ที่มา: ${agencyVal.trim()}`);
  }
  if (typeof parsed.exportedAt === 'string' && parsed.exportedAt.trim()) {
    reportMetadata.push(`วันที่เรียกข้อมูล: ${parsed.exportedAt.trim()}`);
  }
  if (typeof parsed.privacyMode === 'string' && parsed.privacyMode.trim()) {
    reportMetadata.push(`โหมดข้อมูลส่วนบุคคล: ${parsed.privacyMode.trim()}`);
  }

  return {
    suggestedTitle: typeof titleVal === 'string' && titleVal.trim() ? titleVal.trim() : null,
    suggestedAgency: typeof agencyVal === 'string' && agencyVal.trim() ? agencyVal.trim() : null,
    reportMetadata
  };
}

/**
 * Parse JSON text into SmartSpreadsheetParseResult supporting:
 * 1) Array of objects: [{...}, {...}]
 * 2) Structured envelope: { records/data/rows/items/results: [...] } (incl. MDC JSON Export & Open REST API)
 * 3) Matrix envelope: { columns/headers: [...], rows/data: [[...]] }
 * 4) Top-level 2D array: [["col1", "col2"], ["val1", "val2"]]
 * 5) Single flat object: { ... } -> 1-row table
 */
export function parseJsonTextToSpreadsheetResult(
  jsonText: string,
  fileName: string,
  detectedEncoding = 'UTF-8 (JSON)'
): SmartSpreadsheetParseResult {
  let parsed: any;
  try {
    parsed = JSON.parse(jsonText.replace(/^\uFEFF/, '').trim());
  } catch (err: any) {
    throw new Error(
      `ไฟล์ JSON รูปแบบไม่ถูกต้อง (Invalid JSON syntax): ${err?.message || 'กรุณาตรวจสอบวงเล็บหรือเครื่องหมายจุลภาคในไฟล์ .json'}`
    );
  }

  if (parsed === null || parsed === undefined || typeof parsed !== 'object') {
    throw new Error('ไฟล์ JSON ไม่มีข้อมูลรูปแบบตาราง (ต้องเป็น Array ของรายการข้อมูล หรือ Object ที่มีคีย์ records / data / rows)');
  }

  let suggestedTitle: string | null = null;
  let suggestedAgency: string | null = null;
  let reportMetadata: string[] = [];
  let rawRecords: Record<string, any>[] = [];
  let explicitColumns: string[] | null = null;

  // Case A: Top-level array
  if (Array.isArray(parsed)) {
    if (parsed.length === 0) {
      throw new Error('ไฟล์ JSON เป็นรายการว่าง (0 แถว) ไม่สามารถนำเข้าเป็นชุดข้อมูลได้');
    }
    // Top-level 2D array (matrix)
    if (Array.isArray(parsed[0])) {
      const matrix: string[][] = parsed.map((r: any) =>
        Array.isArray(r) ? r.map((c) => (c === null || c === undefined ? '' : String(c))) : [String(r ?? '')]
      );
      return buildParsedTableFromMatrix(matrix, fileName, 'JSON', detectedEncoding, 0);
    }
    // Array of objects (or primitives)
    rawRecords = parsed.map((item: any, idx: number) => {
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        return flattenJsonRecord(item);
      }
      return { ลำดับ: idx + 1, ค่าข้อมูล: item ?? '' };
    });
  } else {
    // Case B: Envelope object
    const meta = extractMetadataFromJsonEnvelope(parsed);
    suggestedTitle = meta.suggestedTitle;
    suggestedAgency = meta.suggestedAgency;
    reportMetadata = meta.reportMetadata;

    // Matrix envelope: { columns/headers: string[], rows/data: any[][] }
    const colCandidate = Array.isArray(parsed.columns)
      ? parsed.columns
      : Array.isArray(parsed.headers)
        ? parsed.headers
        : null;
    if (colCandidate && colCandidate.length > 0) {
      explicitColumns = colCandidate
        .map((c: any) => (typeof c === 'string' ? c.trim() : typeof c?.name === 'string' ? c.name.trim() : ''))
        .filter(Boolean);
    }

    let arrayCandidate: any[] | null = null;
    for (const key of JSON_ARRAY_ENVELOPE_KEYS) {
      if (Array.isArray(parsed[key])) {
        arrayCandidate = parsed[key];
        break;
      }
    }
    // Fallback: pick first non-empty array of objects on the top-level object
    if (!arrayCandidate) {
      for (const [, val] of Object.entries(parsed)) {
        if (Array.isArray(val) && val.length > 0 && typeof val[0] === 'object' && val[0] !== null) {
          arrayCandidate = val;
          break;
        }
      }
    }

    if (arrayCandidate) {
      if (arrayCandidate.length === 0) {
        throw new Error('ไฟล์ JSON มีอาร์เรย์ข้อมูลว่าง (0 แถว) กรุณาตรวจสอบว่าคีย์ records / data / rows มีรายการข้อมูลอย่างน้อย 1 แถว');
      }
      if (Array.isArray(arrayCandidate[0])) {
        const hdrs =
          explicitColumns && explicitColumns.length > 0
            ? explicitColumns
            : arrayCandidate[0].map((_: any, i: number) => `คอลัมน์_${i + 1}`);
        const dataSlice = explicitColumns && explicitColumns.length > 0 ? arrayCandidate : arrayCandidate.slice(1);
        rawRecords = dataSlice.map((rowArr: any[]) => {
          const obj: Record<string, any> = {};
          hdrs.forEach((h, idx) => {
            const v = Array.isArray(rowArr) ? rowArr[idx] : '';
            obj[h] = v === null || v === undefined ? '' : v;
          });
          return obj;
        });
      } else {
        rawRecords = arrayCandidate.map((item: any, idx: number) => {
          if (item && typeof item === 'object' && !Array.isArray(item)) {
            return flattenJsonRecord(item);
          }
          return { ลำดับ: idx + 1, ค่าข้อมูล: item ?? '' };
        });
      }
    } else {
      // Single flat object -> wrap as 1-row table
      const flat = flattenJsonRecord(parsed);
      if (Object.keys(flat).length === 0) {
        throw new Error('ไฟล์ JSON เป็นอ็อบเจกต์ว่าง ไม่พบคอลัมน์หรือแถวข้อมูลสำหรับนำเข้า');
      }
      rawRecords = [flat];
    }
  }

  // Build ordered union of columns (honoring explicitColumns first if present & matching keys)
  const unionCols = collectUnionColumnKeys(rawRecords);
  const finalColumns: string[] = [];
  const seenCols = new Set<string>();
  if (explicitColumns) {
    for (const c of explicitColumns) {
      if (unionCols.includes(c) && !seenCols.has(c)) {
        seenCols.add(c);
        finalColumns.push(c);
      }
    }
  }
  for (const c of unionCols) {
    if (!seenCols.has(c)) {
      seenCols.add(c);
      finalColumns.push(c);
    }
  }

  if (finalColumns.length === 0) {
    throw new Error('ไม่พบคอลัมน์ข้อมูลในไฟล์ JSON ที่อัปโหลด');
  }

  const normalizedRows: Record<string, any>[] = rawRecords.map((r) => {
    const obj: Record<string, any> = {};
    for (const col of finalColumns) {
      const val = r[col];
      obj[col] = val === undefined || val === null ? '' : val;
    }
    return obj;
  });

  const rawMatrix: string[][] = [
    finalColumns,
    ...normalizedRows.map((r) => finalColumns.map((col) => (r[col] === null || r[col] === undefined ? '' : String(r[col]))))
  ];

  return {
    fileName,
    sheetName: 'JSON',
    detectedEncoding,
    rawMatrix,
    headerRowIndex: 0,
    autoDetectedHeaderRowIndex: 0,
    parentGroupRowIndex: null,
    columns: finalColumns,
    rows: normalizedRows,
    reportMetadata,
    footnotes: [],
    inferredColumns: [],
    prunedEmptyColumnCount: 0,
    skippedBlankRowCount: 0,
    suggestedAgency,
    suggestedTitle
  };
}

/**
 * Convenience parser for raw ArrayBuffer (works in both Browser FileReader and Node tests).
 * Automatically supports Excel (.xlsx/.xls), CSV/TSV, and JSON (.json).
 */
export function parseSpreadsheetBuffer(
  buffer: ArrayBuffer,
  fileName: string,
  overrideHeaderRowIndex?: number
): SmartSpreadsheetParseResult {
  const lowerName = (fileName || '').toLowerCase().trim();
  const bytes = new Uint8Array(buffer);

  // Detect JSON either by extension or by sniffing leading '{' / '[' (when not Excel ZIP PK / OLE)
  const isZipOrOle =
    (bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b) ||
    (bytes.length >= 4 && bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0);

  if (lowerName.endsWith('.json')) {
    const decoded = decodeCsvBytesToText(bytes);
    return parseJsonTextToSpreadsheetResult(decoded.text, fileName, `${decoded.encoding} (JSON)`);
  }

  if (!isZipOrOle && !lowerName.endsWith('.xlsx') && !lowerName.endsWith('.xls')) {
    const decoded = decodeCsvBytesToText(bytes);
    const trimmed = decoded.text.trimStart();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        return parseJsonTextToSpreadsheetResult(decoded.text, fileName, `${decoded.encoding} (JSON)`);
      } catch {
        // Fall through to CSV/Spreadsheet parser if it wasn't actually JSON
      }
    }
  }

  const { matrix, sheetName, encoding } = extractRawMatrixFromBuffer(buffer, fileName);
  return buildParsedTableFromMatrix(matrix, fileName, sheetName, encoding, overrideHeaderRowIndex);
}

/**
 * Async Browser File parser using ArrayBuffer (replaces deprecated readAsBinaryString).
 */
export async function parseSpreadsheetFile(
  file: File,
  overrideHeaderRowIndex?: number
): Promise<SmartSpreadsheetParseResult> {
  const buffer = await file.arrayBuffer();
  return parseSpreadsheetBuffer(buffer, file.name, overrideHeaderRowIndex);
}

/**
 * Defensive helper: extract union of all column keys across rows while preserving encounter order.
 */
export function collectUnionColumnKeys(rows: Record<string, any>[]): string[] {
  const seen = new Set<string>();
  const cols: string[] = [];
  for (const row of rows || []) {
    if (!row || typeof row !== 'object') continue;
    for (const key of Object.keys(row)) {
      if (!seen.has(key)) {
        seen.add(key);
        cols.push(key);
      }
    }
  }
  return cols;
}
