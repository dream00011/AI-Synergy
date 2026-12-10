/**
 * Multimodal Unstructured Data (Image / PDF / DOCX / TXT) -> DuckDB Analytical Table Engine
 *
 * Shared cleanly across both server.mjs (Production Docker / Coolify) and vite.config.ts (Local Dev).
 * Routes all multimodal AI extraction calls through aiGatewayEngine (enforcing No-Training ZDR,
 * Token Quota, Rate Limiting, and Platform Audit/AI/ETL Logging).
 *
 * Endpoints:
 *   - POST /api/ai/unstructured-to-table : Extracts structured table rows/columns from uploaded files + user prompt
 *   - POST /api/duckdb/tables/register   : Persists a transformed/cleansed analytical table into DuckDB JSON store
 *   - Helpers for GET /api/duckdb/tables & GET /api/duckdb/table?name=... (merges persistent + static tables)
 */
import fs from 'node:fs';
import path from 'node:path';

const MAX_FILES_PER_REQUEST = 5;
const MAX_SINGLE_FILE_BYTES = 15 * 1024 * 1024; // 15 MB

const ALLOWED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif'
]);

const ALLOWED_DOC_MIMES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'text/markdown',
  'text/csv',
  'text/html'
]);

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function sanitizeDuckDbTableName(rawName, scope = 'external_agency') {
  const prefix = scope === 'mdc_core' ? 'mdc_ai_' : 'ext_ai_';
  const ascii = String(rawName || '')
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_{2,}/g, '_');

  let base = ascii;
  if (!base || base.length < 3) {
    base = `dataset_${Date.now().toString().slice(-6)}`;
  }
  if (base.startsWith('mdc_ai_') || base.startsWith('ext_ai_')) {
    return base.slice(0, 62);
  }
  if (base.startsWith('mdc_') && scope === 'mdc_core') {
    return `mdc_ai_${base.slice(4)}`.slice(0, 62);
  }
  if (base.startsWith('ext_') && scope !== 'mdc_core') {
    return `ext_ai_${base.slice(4)}`.slice(0, 62);
  }
  return `${prefix}${base}`.slice(0, 62);
}

function inferDuckDbColumnType(values, hintType = '') {
  const h = String(hintType || '').toUpperCase().trim();
  if (h === 'BIGINT' || h === 'INTEGER' || h === 'INT' || h === 'YEAR') return 'BIGINT';
  if (h === 'DOUBLE' || h === 'FLOAT' || h === 'DECIMAL' || h === 'NUMBER') return 'DOUBLE';
  if (h === 'DATE' || h === 'TIMESTAMP') return 'DATE';
  if (h === 'VARCHAR' || h === 'TEXT' || h === 'PROVINCE') return 'VARCHAR';

  const nonEmpty = values.filter((v) => v !== null && v !== undefined && String(v).trim() !== '');
  if (nonEmpty.length === 0) return 'VARCHAR';

  let allInt = true;
  let allNum = true;
  for (const val of nonEmpty) {
    if (typeof val === 'number' && Number.isFinite(val)) {
      if (!Number.isInteger(val)) allInt = false;
      continue;
    }
    const cleaned = String(val).trim().replace(/,/g, '');
    if (!/^-?\d+(\.\d+)?$/.test(cleaned)) {
      allInt = false;
      allNum = false;
      break;
    }
    if (cleaned.includes('.')) allInt = false;
  }
  if (allInt) return 'BIGINT';
  if (allNum) return 'DOUBLE';
  return 'VARCHAR';
}

function coerceValueForDuckDb(val, duckType) {
  if (val === null || val === undefined) return null;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed || trimmed === '-' || trimmed.toLowerCase() === 'null' || trimmed.toLowerCase() === 'n/a') {
      return null;
    }
    if (duckType === 'BIGINT' || duckType === 'DOUBLE') {
      const numeric = trimmed.replace(/[,%฿\s]/g, '');
      if (/^-?\d+(\.\d+)?$/.test(numeric)) {
        const n = Number(numeric);
        if (Number.isFinite(n)) return duckType === 'BIGINT' ? Math.round(n) : n;
      }
    }
    return trimmed;
  }
  if (typeof val === 'number' && Number.isFinite(val)) {
    return duckType === 'BIGINT' ? Math.round(val) : val;
  }
  if (typeof val === 'boolean') return val ? 1 : 0;
  return String(val);
}

/**
 * Robustly extracts a JSON object from LLM text (handles markdown code fences, prose wrappers,
 * and partially truncated row arrays).
 */
function parseModelJsonObject(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return null;

  // 1. Direct JSON parse
  try {
    return JSON.parse(text);
  } catch {}

  // 2. Strip markdown ```json ... ``` fences
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    try {
      return JSON.parse(fenceMatch[1].trim());
    } catch {}
  }

  // 3. Slice outermost { ... }
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    const candidate = text.slice(firstBrace, lastBrace + 1);
    try {
      return JSON.parse(candidate);
    } catch {
      // Remove trailing commas before } or ]
      try {
        const cleaned = candidate.replace(/,\s*([}\]])/g, '$1');
        return JSON.parse(cleaned);
      } catch {}
    }
  }

  // 4. Truncated response salvage: recover completed row objects inside "rows": [ {...}, {...}
  if (firstBrace >= 0 && text.includes('"rows"')) {
    const rowsStart = text.indexOf('"rows"');
    const arrOpen = text.indexOf('[', rowsStart);
    if (arrOpen > 0) {
      const slice = text.slice(arrOpen);
      const lastObjEnd = slice.lastIndexOf('}');
      if (lastObjEnd > 0) {
        const prefix = text.slice(firstBrace, arrOpen);
        const salvaged = `${prefix}${slice.slice(0, lastObjEnd + 1)}]}`;
        try {
          const parsed = JSON.parse(salvaged.replace(/,\s*([}\]])/g, '$1'));
          if (parsed && Array.isArray(parsed.rows) && parsed.rows.length > 0) {
            parsed.extractionNotes = `${parsed.extractionNotes || ''} (กู้คืนแถวข้อมูลครบถ้วนจากผลลัพธ์ขนาดใหญ่)`.trim();
            return parsed;
          }
        } catch {}
      }
    }
  }

  return null;
}

export function createUnstructuredTransformEngine({
  aiGatewayEngine,
  platformLogEngine = null,
  cwd = process.cwd(),
  distDir = path.resolve(process.cwd(), 'dist')
}) {
  const persistentDuckDir = path.resolve(cwd, 'data', 'duckdb_tables');
  const publicDuckDir = path.resolve(cwd, 'public', 'duckdb_tables');

  function ensureDirSafe(dirPath) {
    try {
      if (!fs.existsSync(dirPath)) fs.mkdirSync(dirPath, { recursive: true });
      return true;
    } catch {
      return false;
    }
  }

  function readJsonFileSafe(filePath) {
    try {
      if (!fs.existsSync(filePath)) return null;
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch {
      return null;
    }
  }

  /**
   * Merges static built-in DuckDB index.json with persistent dynamic DuckDB tables stored in data/duckdb_tables/index.json.
   */
  function getMergedDuckDbTablesIndex() {
    const staticCandidates = [
      path.resolve(distDir, 'duckdb_tables', 'index.json'),
      path.resolve(distDir, 'data', 'duckdb_tables', 'index.json'),
      path.resolve(cwd, 'public', 'duckdb_tables', 'index.json'),
      path.resolve(cwd, 'public', 'data', 'duckdb_tables', 'index.json')
    ];
    let baseIndex = null;
    for (const p of staticCandidates) {
      const parsed = readJsonFileSafe(p);
      if (parsed && Array.isArray(parsed.tables)) {
        baseIndex = parsed;
        break;
      }
    }

    const persistentIndex = readJsonFileSafe(path.resolve(persistentDuckDir, 'index.json'));
    const byTable = new Map();

    for (const t of baseIndex?.tables || []) {
      const key = String(t.tableName || t.name || '').trim();
      if (key) byTable.set(key, t);
    }
    for (const t of persistentIndex?.tables || []) {
      const key = String(t.tableName || t.name || '').trim();
      if (key) byTable.set(key, t);
    }

    const mergedTables = Array.from(byTable.values());
    return {
      updatedAt: persistentIndex?.updatedAt || baseIndex?.updatedAt || new Date().toISOString(),
      database: baseIndex?.database || 'moral_index_datasets.duckdb',
      totalTables: mergedTables.length,
      tables: mergedTables
    };
  }

  /**
   * Resolves a single DuckDB table JSON (checks persistent data/duckdb_tables/ first, then dist/public).
   */
  function getMergedDuckDbTable(tableName) {
    const safeName = String(tableName || '').replace(/[^a-zA-Z0-9_-]/g, '');
    if (!safeName) return null;
    const candidates = [
      path.resolve(persistentDuckDir, `${safeName}.json`),
      path.resolve(distDir, 'duckdb_tables', `${safeName}.json`),
      path.resolve(distDir, 'data', 'duckdb_tables', `${safeName}.json`),
      path.resolve(cwd, 'public', 'duckdb_tables', `${safeName}.json`),
      path.resolve(cwd, 'public', 'data', 'duckdb_tables', `${safeName}.json`)
    ];
    for (const p of candidates) {
      if (fs.existsSync(p)) {
        return fs.readFileSync(p, 'utf8');
      }
    }
    return null;
  }

  /**
   * Persists a structured analytical table into persistent data/duckdb_tables/ (+ mirrors to public/duckdb_tables/ in dev).
   */
  function registerDuckDbTableRecord(payload = {}, actorId = 'admin', traceId = '') {
    const scope = payload.scope === 'mdc_core' || payload.category === 'mdc_core' ? 'mdc_core' : 'external_agency';
    const rawTableName = payload.tableName || payload.id || payload.displayName || `dataset_${Date.now()}`;
    const tableName = sanitizeDuckDbTableName(rawTableName, scope);
    const displayName = String(payload.displayName || payload.name || tableName).trim();
    const sourceAgency = String(
      payload.sourceAgency || (scope === 'mdc_core' ? 'ศูนย์คุณธรรม (องค์การมหาชน)' : 'หน่วยงานภายนอก')
    ).trim();
    const sourceUrl = String(payload.sourceUrl || payload.sourceWebsite || '').trim();
    const rowsInput = Array.isArray(payload.rows) ? payload.rows : [];
    if (rowsInput.length === 0) {
      return {
        ok: false,
        status: 400,
        error: 'กรุณาระบุข้อมูลอย่างน้อย 1 แถว (rows) ก่อนลงทะเบียนตาราง DuckDB'
      };
    }

    // Resolve columns and DuckDB types
    const colOrder = [];
    const hintMap = new Map();
    if (Array.isArray(payload.columns)) {
      for (const c of payload.columns) {
        const cname = typeof c === 'string' ? c.trim() : String(c?.name || '').trim();
        if (cname && !hintMap.has(cname)) {
          colOrder.push(cname);
          hintMap.set(cname, typeof c === 'object' ? String(c?.type || '') : '');
        }
      }
    }
    for (const row of rowsInput) {
      if (row && typeof row === 'object') {
        for (const k of Object.keys(row)) {
          const cname = String(k).trim();
          if (cname && !hintMap.has(cname)) {
            colOrder.push(cname);
            hintMap.set(cname, '');
          }
        }
      }
    }

    const columns = colOrder.map((cname) => ({
      name: cname,
      type: inferDuckDbColumnType(
        rowsInput.map((r) => (r && typeof r === 'object' ? r[cname] : null)),
        hintMap.get(cname)
      )
    }));
    const typeByCol = new Map(columns.map((c) => [c.name, c.type]));

    const normalizedRows = rowsInput.map((r) => {
      const obj = {};
      for (const col of columns) {
        obj[col.name] = coerceValueForDuckDb(r && typeof r === 'object' ? r[col.name] : null, typeByCol.get(col.name));
      }
      return obj;
    });

    const now = new Date().toISOString();
    const moduleName =
      scope === 'mdc_core'
        ? payload.domainId === 'life-capital'
          ? 'life_capital'
          : 'moral_index'
        : 'external_synergy';

    const tableMeta = {
      tableName,
      module: moduleName,
      category: scope === 'mdc_core' ? 'moral_center' : 'external',
      displayName,
      description:
        String(payload.description || '').trim() ||
        `ตารางวิเคราะห์ DuckDB ที่แปลงจาก Unstructured Data ด้วย AI (${sourceAgency})`,
      icon: scope === 'mdc_core' ? 'Sparkles' : 'FileText',
      rowCount: normalizedRows.length,
      columns,
      sourceAgency,
      sourceUrl,
      synergyDimension: String(payload.synergyDimension || (scope === 'mdc_core' ? 'ข้อมูลศูนย์คุณธรรมนำเข้าด้วย AI' : 'ชุดข้อมูลภายนอกนำเข้าด้วย AI')).trim(),
      sourceType: 'AI Unstructured (DuckDB)',
      extractionPrompt: String(payload.extractionPrompt || '').slice(0, 1200),
      sourceFiles: Array.isArray(payload.sourceFiles) ? payload.sourceFiles.slice(0, 10) : [],
      createdAt: now,
      updatedAt: now
    };

    const tableDocument = {
      ...tableMeta,
      rows: normalizedRows
    };

    // Always write to persistent data/duckdb_tables/
    ensureDirSafe(persistentDuckDir);
    fs.writeFileSync(path.resolve(persistentDuckDir, `${tableName}.json`), JSON.stringify(tableDocument, null, 2), 'utf8');

    const persistentIdxPath = path.resolve(persistentDuckDir, 'index.json');
    const curIdx = readJsonFileSafe(persistentIdxPath) || {
      updatedAt: now,
      database: 'moral_index_datasets.duckdb',
      totalTables: 0,
      tables: []
    };
    const filtered = (curIdx.tables || []).filter((t) => t.tableName !== tableName);
    filtered.unshift(tableMeta);
    const nextIdx = {
      updatedAt: now,
      database: 'moral_index_datasets.duckdb',
      totalTables: filtered.length,
      tables: filtered
    };
    fs.writeFileSync(persistentIdxPath, JSON.stringify(nextIdx, null, 2), 'utf8');

    // Mirror into public/duckdb_tables/ in local dev if folder already exists (non-fatal in read-only prod)
    try {
      if (fs.existsSync(publicDuckDir)) {
        fs.writeFileSync(path.resolve(publicDuckDir, `${tableName}.json`), JSON.stringify(tableDocument, null, 2), 'utf8');
      }
    } catch {}

    platformLogEngine?.enqueue({
      trace_id: traceId || undefined,
      category: 'etl',
      level: 'INFO',
      action: 'ETL_DUCKDB_TABLE_REGISTERED',
      message: `บันทึกตารางวิเคราะห์ DuckDB "${tableName}" สำเร็จ (${normalizedRows.length} แถว × ${columns.length} คอลัมน์ • หน่วยงาน: ${sourceAgency})`,
      actor_id: actorId,
      actor_role: 'admin',
      metadata: {
        tableName,
        scope,
        sourceAgency,
        rowCount: normalizedRows.length,
        columnCount: columns.length,
        sourceFiles: tableMeta.sourceFiles
      }
    });

    return {
      ok: true,
      tableName,
      meta: tableMeta,
      rowCount: normalizedRows.length,
      columnCount: columns.length
    };
  }

  /**
   * Deletes a dynamically registered AI analytical table from persistent data/duckdb_tables/.
   * Static built-in 20 tables are protected and cannot be deleted via this endpoint.
   */
  function deleteDuckDbTableRecord(rawName, actorId = 'admin', traceId = '') {
    const safeName = String(rawName || '').replace(/[^a-zA-Z0-9_-]/g, '');
    if (!safeName) {
      return { ok: false, status: 400, error: 'กรุณาระบุชื่อตารางที่ต้องการลบ' };
    }
    const targetFile = path.resolve(persistentDuckDir, `${safeName}.json`);
    const persistentIdxPath = path.resolve(persistentDuckDir, 'index.json');
    const curIdx = readJsonFileSafe(persistentIdxPath);
    const hadInIdx = Array.isArray(curIdx?.tables) && curIdx.tables.some((t) => t.tableName === safeName);
    const hadFile = fs.existsSync(targetFile);
    if (!hadFile && !hadInIdx) {
      return { ok: false, status: 404, error: `ไม่พบตารางแบบไดนามิก "${safeName}" ในคลัง DuckDB` };
    }
    try {
      if (hadFile) fs.unlinkSync(targetFile);
    } catch {}
    if (curIdx && Array.isArray(curIdx.tables)) {
      const remaining = curIdx.tables.filter((t) => t.tableName !== safeName);
      const nextIdx = {
        ...curIdx,
        updatedAt: new Date().toISOString(),
        totalTables: remaining.length,
        tables: remaining
      };
      ensureDirSafe(persistentDuckDir);
      fs.writeFileSync(persistentIdxPath, JSON.stringify(nextIdx, null, 2), 'utf8');
    }
    // Also clean dev mirror ONLY for dynamic AI tables (mdc_ai_ / ext_ai_)
    if (/^(mdc_ai_|ext_ai_)/.test(safeName)) {
      try {
        const pubFile = path.resolve(publicDuckDir, `${safeName}.json`);
        if (fs.existsSync(pubFile)) fs.unlinkSync(pubFile);
      } catch {}
    }
    platformLogEngine?.enqueue({
      trace_id: traceId || undefined,
      category: 'etl',
      level: 'INFO',
      action: 'ETL_DUCKDB_TABLE_DELETED',
      message: `ลบตารางวิเคราะห์ DuckDB แบบไดนามิก "${safeName}" ออกจากคลังข้อมูลแล้ว`,
      actor_id: actorId,
      actor_role: 'admin',
      metadata: { tableName: safeName }
    });
    return { ok: true, status: 200, deletedTable: safeName };
  }

  /**
   * Multimodal AI Extraction: Image / PDF / DOCX / TXT -> Structured DuckDB-ready Table
   */
  async function transformUnstructuredToTable(body = {}, actorId = 'admin', actorRole = 'admin', traceId = '') {
    const startMs = Date.now();
    const files = Array.isArray(body.files) ? body.files : [];
    const prompt = String(body.prompt || '').trim();
    const targetFields = Array.isArray(body.targetFields) ? body.targetFields : [];
    const scope = body.scope === 'mdc_core' ? 'mdc_core' : 'external_agency';
    const datasetNameHint = String(body.datasetName || '').trim();
    const sourceAgencyHint = String(body.sourceAgency || '').trim();
    const pageRange = String(body.pageRange || '').trim();
    const modelTier = ['fast', 'standard', 'reasoning'].includes(String(body.modelTier || ''))
      ? String(body.modelTier)
      : 'fast';
    const overrideApiKey = String(body.overrideApiKey || '').trim();

    if (files.length === 0) {
      return { ok: false, status: 400, error: 'กรุณาอัปโหลดไฟล์อย่างน้อย 1 ไฟล์ (รูปภาพ, PDF, DOCX หรือ TXT)' };
    }
    if (files.length > MAX_FILES_PER_REQUEST) {
      return { ok: false, status: 400, error: `รองรับสูงสุด ${MAX_FILES_PER_REQUEST} ไฟล์ต่อครั้ง` };
    }

    const contentParts = [];
    const textDocuments = [];
    const fileNames = [];
    let hasPdf = false;
    let hasImage = false;

    for (const f of files) {
      const fname = String(f?.name || 'untitled').slice(0, 200);
      const mime = String(f?.mimeType || '').toLowerCase().trim();
      const sizeBytes = Number(f?.sizeBytes || 0);
      if (sizeBytes > MAX_SINGLE_FILE_BYTES) {
        return { ok: false, status: 413, error: `ไฟล์ "${fname}" มีขนาดเกิน 15 MB กรุณาย่อขนาดหรือแบ่งช่วงหน้า` };
      }

      const ext = path.extname(fname).toLowerCase();
      const isImage = ALLOWED_IMAGE_MIMES.has(mime) || ['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext);
      const isPdf = mime === 'application/pdf' || ext === '.pdf';
      const isTextDoc = ALLOWED_DOC_MIMES.has(mime) || ['.docx', '.txt', '.md', '.csv', '.html'].includes(ext);

      if (!isImage && !isPdf && !isTextDoc) {
        return { ok: false, status: 400, error: `ไฟล์ "${fname}" (${mime || ext}) ไม่ใช่รูปแบบ Unstructured ที่รองรับ` };
      }

      fileNames.push(fname);

      if (isImage) {
        const dataUrl = String(f?.dataUrl || '').trim();
        const b64 = String(f?.dataBase64 || '').trim();
        const resolvedUrl = dataUrl.startsWith('data:image/')
          ? dataUrl
          : b64
            ? `data:${mime || 'image/jpeg'};base64,${b64}`
            : '';
        if (!resolvedUrl) {
          return { ok: false, status: 400, error: `ไม่พบข้อมูลรูปภาพสำหรับไฟล์ "${fname}"` };
        }
        hasImage = true;
        contentParts.push({
          type: 'image_url',
          image_url: { url: resolvedUrl }
        });
      } else if (isPdf) {
        const dataUrl = String(f?.dataUrl || '').trim();
        const b64 = String(f?.dataBase64 || '').trim();
        const resolvedUrl = dataUrl.startsWith('data:application/pdf')
          ? dataUrl
          : b64
            ? `data:application/pdf;base64,${b64}`
            : '';
        if (!resolvedUrl) {
          return { ok: false, status: 400, error: `ไม่พบข้อมูล PDF สำหรับไฟล์ "${fname}"` };
        }
        hasPdf = true;
        contentParts.push({
          type: 'file',
          file: {
            filename: fname,
            file_data: resolvedUrl
          }
        });
      } else {
        const extractedText = String(f?.extractedText || '').trim();
        if (!extractedText) {
          return { ok: false, status: 400, error: `ไม่พบข้อความในไฟล์ "${fname}"` };
        }
        textDocuments.push(`--- เอกสาร: ${fname} ---\n${extractedText.slice(0, 40000)}`);
      }
    }

    const fieldSpecLines = targetFields
      .filter((tf) => tf && String(tf.name || '').trim())
      .map((tf, idx) => {
        const nm = String(tf.name).trim();
        const tp = String(tf.type || 'VARCHAR').trim();
        const desc = String(tf.description || '').trim();
        return `  ${idx + 1}. "${nm}" (ชนิด: ${tp}${desc ? ` — ${desc}` : ''})`;
      });

    const systemPrompt = [
      'คุณคือผู้เชี่ยวชาญด้าน Data Engineering และ Multimodal Document/OCR Table Extraction ของศูนย์คุณธรรม (องค์การมหาชน) ประเทศไทย',
      'ภารกิจของคุณคือแปลงข้อมูลจากไฟล์ Unstructured (รูปภาพตาราง, ภาพถ่ายเอกสาร, PDF ภาษาไทย/อังกฤษ, อินโฟกราฟิก หรือเอกสารข้อความ) ให้เป็นตารางโครงสร้างมาตรฐานพร้อมบันทึกลงฐานข้อมูลวิเคราะห์ DuckDB',
      'กฎเหล็ก:',
      '1. ตอบกลับเป็น JSON Object ที่ถูกต้องเพียงอย่างเดียว ห้ามมีข้อความอธิบายนอก JSON เด็ดขาด',
      '2. ดึงเฉพาะข้อมูลจริงที่ปรากฏในเอกสาร/รูปภาพที่แนบมา ห้ามแต่งตัวเลขหรือสมมติแถวข้อมูลที่ไม่มีอยู่ในต้นฉบับเด็ดขาด',
      '3. หากผู้ใช้กำหนดรายชื่อฟิลด์เป้าหมาย (Target Fields) ต้องใช้ชื่อคอลัมน์ตรงตามที่กำหนดทุกประการ และทุกแถวใน "rows" ต้องมี Key ครบทุกคอลัมน์ (หากค่าใดไม่มีในเอกสารให้ใส่ null)',
      '4. หากมีหลายไฟล์หรือหลายหน้า ให้รวมแถวข้อมูลทั้งหมดเข้าเป็นตารางเดียวกันอย่างสม่ำเสมอ ไม่ซ้ำซ้อน และไม่นำแถวสรุปผลรวมท้ายตาราง (Total/รวมทั้งหมด) มาปะปนเป็นแถวข้อมูลจังหวัด เว้นแต่ผู้ใช้สั่งให้รวม',
      '5. ตัวเลขสถิติ/จำนวนเงิน/ร้อยละ ควรเก็บเป็นตัวเลขจริง (Number) โดยตัดลูกน้ำและหน่วยออกจากค่าในเซลล์ (และใส่หน่วยไว้ในชื่อคอลัมน์แทน เช่น "งบประมาณ (บาท)")',
      '6. หากพบชื่อจังหวัดของไทย ให้ใช้ชื่อจังหวัดมาตรฐานภาษาไทย (เช่น กรุงเทพมหานคร, พระนครศรีอยุธยา, นครราชสีมา) และแปลงปี ค.ศ. เป็น พ.ศ. หากผู้ใช้ระบุหรือเพื่อความสม่ำเสมอ',
      'รูปแบบ JSON ที่ต้องตอบกลับ:',
      '{',
      '  "suggestedTableName": "ชื่อตารางภาษาอังกฤษ snake_case สั้นกระชับ เช่น moral_awards_2568",',
      '  "suggestedDatasetName": "ชื่อชุดข้อมูลภาษาไทยที่สื่อความหมายชัดเจน",',
      '  "suggestedAgency": "ชื่อหน่วยงานเจ้าของเอกสารที่พบ (หรือค่าว่างถ้าไม่ปรากฏ)",',
      '  "columns": [ { "name": "ชื่อคอลัมน์", "type": "VARCHAR | BIGINT | DOUBLE | DATE" } ],',
      '  "rows": [ { "ชื่อคอลัมน์": "ค่าข้อมูล" } ],',
      '  "extractionNotes": "สรุปจำนวนรายการที่สกัดได้ หน้าที่อ่าน และข้อสังเกตสำคัญเป็นภาษาไทยสั้นกระชับ",',
      '  "confidenceScore": 92',
      '}'
    ].join('\n');

    const userInstructionLines = [
      `หมวดข้อมูลปลายทาง: ${scope === 'mdc_core' ? 'ข้อมูลภายในศูนย์คุณธรรม (MDC Core)' : 'ข้อมูลภายนอก (External Agency)'}`,
      datasetNameHint ? `ชื่อชุดข้อมูลที่ผู้ใช้ตั้งไว้: ${datasetNameHint}` : '',
      sourceAgencyHint ? `หน่วยงานที่ผู้ใช้เลือก: ${sourceAgencyHint}` : '',
      `รายชื่อไฟล์ที่อัปโหลด (${fileNames.length} ไฟล์): ${fileNames.join(', ')}`,
      pageRange ? `ช่วงหน้า PDF ที่ต้องการสกัด: ${pageRange}` : '',
      fieldSpecLines.length > 0
        ? `รายชื่อฟิลด์/คอลัมน์เป้าหมายที่ต้องสร้าง:\n${fieldSpecLines.join('\n')}`
        : 'รายชื่อฟิลด์: ออกแบบคอลัมน์ให้เหมาะสมกับโครงสร้างข้อมูลและคำสั่ง Prompt ของผู้ใช้โดยอัตโนมัติ',
      `คำสั่ง Prompt จากผู้ใช้:\n${prompt || 'สกัดข้อมูลทั้งหมดในเอกสาร/รูปภาพนี้ออกมาเป็นตารางวิเคราะห์มาตรฐานพร้อมคอลัมน์ที่ชัดเจน ครบทุกแถวที่ปรากฏ'}`,
      textDocuments.length > 0 ? `\nเนื้อหาข้อความจากเอกสารแนบ:\n${textDocuments.join('\n\n')}` : ''
    ].filter(Boolean);

    const userContent = [
      { type: 'text', text: userInstructionLines.join('\n\n') },
      ...contentParts
    ];

    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userContent }
    ];

    // Call unified AI Gateway (supports No-Training ZDR, Key Pool Rotation, Token Quota, Rate Limit & AI Logs)
    let aiResp = await aiGatewayEngine.chatCompletion({
      messages,
      modelTier,
      temperature: 0.1,
      maxTokens: 8192,
      timeoutMs: 95000,
      responseFormat: { type: 'json_object' },
      useCache: false,
      actorId,
      actorRole,
      feature: `Unstructured-to-DuckDB (${fileNames.length} files)`,
      traceId,
      overrideApiKey
    });

    // Graceful retry if provider rejected response_format with multimodal PDF/image
    if (!aiResp.ok && (aiResp.status === 400 || aiResp.status === 422)) {
      const retryPlugins = hasPdf ? [{ id: 'file-parser', pdf: { engine: 'pdf-text' } }] : undefined;
      aiResp = await aiGatewayEngine.chatCompletion({
        messages,
        modelTier,
        temperature: 0.1,
        maxTokens: 8192,
        timeoutMs: 95000,
        plugins: retryPlugins,
        useCache: false,
        actorId,
        actorRole,
        feature: `Unstructured-to-DuckDB Retry (${fileNames.length} files)`,
        traceId,
        overrideApiKey
      });
    }

    if (!aiResp.ok) {
      platformLogEngine?.enqueue({
        trace_id: traceId || undefined,
        category: 'etl',
        level: 'ERROR',
        action: 'ETL_UNSTRUCTURED_TRANSFORM_FAILED',
        message: `แปลง Unstructured Data ล้มเหลว (${fileNames.join(', ')}): ${aiResp.error || 'AI Provider Error'}`,
        actor_id: actorId,
        actor_role: actorRole,
        status_code: aiResp.status || 502,
        duration_ms: Date.now() - startMs,
        metadata: { fileNames, scope, hasPdf, hasImage, modelTier }
      });
      return {
        ok: false,
        status: aiResp.status || 502,
        error: aiResp.error || 'ไม่สามารถประมวลผลไฟล์ผ่าน AI Gateway ได้ กรุณาตรวจสอบการตั้งค่า API Key และโมเดล'
      };
    }

    const rawContent = aiResp.data?.choices?.[0]?.message?.content || '';
    const parsed = parseModelJsonObject(rawContent);

    if (!parsed || !Array.isArray(parsed.rows) || parsed.rows.length === 0) {
      platformLogEngine?.enqueue({
        trace_id: traceId || undefined,
        category: 'etl',
        level: 'WARN',
        action: 'ETL_UNSTRUCTURED_EMPTY_RESULT',
        message: `AI ไม่สามารถสกัดแถวตารางจากไฟล์ (${fileNames.join(', ')}) ได้`,
        actor_id: actorId,
        actor_role: actorRole,
        duration_ms: Date.now() - startMs,
        metadata: { rawPreview: String(rawContent).slice(0, 500) }
      });
      return {
        ok: false,
        status: 422,
        error: 'AI อ่านไฟล์แล้วแต่ไม่พบแถวข้อมูลตารางที่สกัดได้ กรุณาปรับ Prompt ให้ระบุรายละเอียดหรือคอลัมน์ที่ต้องการชัดเจนขึ้น',
        rawPreview: String(rawContent).slice(0, 600)
      };
    }

    // Build uniform DuckDB columns & coerced rows
    const colOrder = [];
    const hintMap = new Map();

    // Respect user-requested targetFields order first if provided
    for (const tf of targetFields) {
      const nm = String(tf?.name || '').trim();
      if (nm && !hintMap.has(nm)) {
        colOrder.push(nm);
        hintMap.set(nm, String(tf?.type || ''));
      }
    }
    if (Array.isArray(parsed.columns)) {
      for (const c of parsed.columns) {
        const nm = typeof c === 'string' ? c.trim() : String(c?.name || '').trim();
        if (nm && !hintMap.has(nm)) {
          colOrder.push(nm);
          hintMap.set(nm, typeof c === 'object' ? String(c?.type || '') : '');
        }
      }
    }
    for (const r of parsed.rows) {
      if (r && typeof r === 'object' && !Array.isArray(r)) {
        for (const k of Object.keys(r)) {
          const nm = String(k).trim();
          if (nm && !hintMap.has(nm)) {
            colOrder.push(nm);
            hintMap.set(nm, '');
          }
        }
      }
    }

    const columns = colOrder.map((nm) => ({
      name: nm,
      type: inferDuckDbColumnType(
        parsed.rows.map((r) => (r && typeof r === 'object' ? r[nm] : null)),
        hintMap.get(nm)
      )
    }));
    const typeByCol = new Map(columns.map((c) => [c.name, c.type]));

    const normalizedRows = parsed.rows
      .filter((r) => r && typeof r === 'object' && !Array.isArray(r))
      .map((r) => {
        const clean = {};
        for (const col of columns) {
          clean[col.name] = coerceValueForDuckDb(r[col.name], typeByCol.get(col.name));
        }
        return clean;
      });

    const duckdbTableName = sanitizeDuckDbTableName(
      parsed.suggestedTableName || datasetNameHint || fileNames[0]?.replace(/\.[^/.]+$/, ''),
      scope
    );

    const confidenceScore = Math.max(0, Math.min(100, Math.round(Number(parsed.confidenceScore) || 88)));
    const durationMs = Date.now() - startMs;

    platformLogEngine?.enqueue({
      trace_id: traceId || undefined,
      category: 'etl',
      level: 'INFO',
      action: 'ETL_UNSTRUCTURED_TRANSFORM_SUCCESS',
      message: `แปลง Unstructured Data (${fileNames.length} ไฟล์) → ตาราง DuckDB "${duckdbTableName}" สำเร็จ (${normalizedRows.length} แถว × ${columns.length} คอลัมน์ • ${aiResp.model})`,
      actor_id: actorId,
      actor_role: actorRole,
      ai_model: aiResp.model || '',
      ai_prompt_tokens: Number(aiResp.usage?.prompt_tokens || 0),
      ai_completion_tokens: Number(aiResp.usage?.completion_tokens || 0),
      status_code: 200,
      duration_ms: durationMs,
      metadata: {
        duckdbTableName,
        scope,
        fileNames,
        rowCount: normalizedRows.length,
        columnCount: columns.length,
        confidenceScore,
        noTrainingEnforced: Boolean(aiResp.noTrainingEnforced)
      }
    });

    return {
      ok: true,
      status: 200,
      duckdbTableName,
      suggestedDatasetName: String(parsed.suggestedDatasetName || datasetNameHint || fileNames[0]?.replace(/\.[^/.]+$/, '')).trim(),
      suggestedAgency: String(parsed.suggestedAgency || sourceAgencyHint || '').trim(),
      columns,
      rows: normalizedRows,
      rowCount: normalizedRows.length,
      columnCount: columns.length,
      extractionNotes: String(parsed.extractionNotes || `สกัดข้อมูลจาก ${fileNames.length} ไฟล์สำเร็จ (${normalizedRows.length} แถว × ${columns.length} คอลัมน์)`).trim(),
      confidenceScore,
      modelUsed: aiResp.model || '',
      providerUsed: aiResp.provider || '',
      noTrainingEnforced: Boolean(aiResp.noTrainingEnforced),
      usage: aiResp.usage || { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
      durationMs,
      sourceFiles: fileNames
    };
  }

  async function handleHttpRequest(req, res, urlObj, readJsonBody) {
    const pathname = decodeURIComponent(urlObj.pathname);
    const traceId = String(res.getHeader('X-Request-Id') || '');

    if (req.method === 'POST' && pathname === '/api/ai/unstructured-to-table') {
      try {
        const body = await readJsonBody(req);
        const actorId = String(body.actorId || req.headers['x-actor-id'] || 'admin').trim();
        const actorRole = String(body.actorRole || req.headers['x-actor-role'] || 'admin').trim();
        const result = await transformUnstructuredToTable(body, actorId, actorRole, traceId);
        sendJson(res, result.status || (result.ok ? 200 : 500), result);
      } catch (err) {
        sendJson(res, 500, { ok: false, error: err?.message || 'Unstructured transform error' });
      }
      return true;
    }

    if (req.method === 'POST' && pathname === '/api/duckdb/tables/register') {
      try {
        const body = await readJsonBody(req);
        const actorId = String(body.actorId || req.headers['x-actor-id'] || 'admin').trim();
        const result = registerDuckDbTableRecord(body, actorId, traceId);
        sendJson(res, result.status || (result.ok ? 200 : 400), result);
      } catch (err) {
        sendJson(res, 500, { ok: false, error: err?.message || 'Failed to register DuckDB table' });
      }
      return true;
    }

    if (req.method === 'DELETE' && pathname === '/api/duckdb/table') {
      try {
        const tableName = urlObj.searchParams.get('name') || '';
        const actorId = String(req.headers['x-actor-id'] || 'admin').trim();
        const result = deleteDuckDbTableRecord(tableName, actorId, traceId);
        sendJson(res, result.status || (result.ok ? 200 : 400), result);
      } catch (err) {
        sendJson(res, 500, { ok: false, error: err?.message || 'Failed to delete DuckDB table' });
      }
      return true;
    }

    if (req.method === 'GET' && pathname === '/api/duckdb/tables') {
      const merged = getMergedDuckDbTablesIndex();
      sendJson(res, 200, merged);
      return true;
    }

    if (req.method === 'GET' && pathname === '/api/duckdb/table') {
      const tableName = urlObj.searchParams.get('name') || '';
      const rawJson = getMergedDuckDbTable(tableName);
      if (rawJson) {
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(rawJson);
      } else {
        sendJson(res, 404, { ok: false, error: `DuckDB table ${tableName} not found` });
      }
      return true;
    }

    return false;
  }

  return {
    handleHttpRequest,
    transformUnstructuredToTable,
    registerDuckDbTableRecord,
    deleteDuckDbTableRecord,
    getMergedDuckDbTablesIndex,
    getMergedDuckDbTable
  };
}
