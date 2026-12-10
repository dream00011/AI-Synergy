import mammoth from 'mammoth';
import { parseApiKeyPool } from './openRouterKeyPoolService';

export type TargetFieldType = 'VARCHAR' | 'BIGINT' | 'DOUBLE' | 'DATE' | 'PROVINCE' | 'YEAR';

export interface TargetSchemaField {
  id: string;
  name: string;
  type: TargetFieldType;
  description?: string;
}

export interface UnstructuredUploadedFile {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  kind: 'image' | 'pdf' | 'docx' | 'text';
  previewUrl?: string;
  dataUrl?: string;
  extractedText?: string;
  wordCount?: number;
}

export interface UnstructuredTransformColumn {
  name: string;
  type: 'VARCHAR' | 'BIGINT' | 'DOUBLE' | 'DATE';
}

export interface UnstructuredTransformResult {
  ok: boolean;
  duckdbTableName: string;
  suggestedDatasetName: string;
  suggestedAgency: string;
  columns: UnstructuredTransformColumn[];
  rows: Record<string, any>[];
  rowCount: number;
  columnCount: number;
  extractionNotes: string;
  confidenceScore: number;
  modelUsed: string;
  providerUsed: string;
  noTrainingEnforced: boolean;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
  durationMs: number;
  sourceFiles: string[];
  error?: string;
}

export interface UnstructuredPresetPrompt {
  id: string;
  label: string;
  icon: string;
  description: string;
  prompt: string;
  suggestedFields: Array<{ name: string; type: TargetFieldType }>;
}

export const MAX_UNSTRUCTURED_FILES = 5;
export const MAX_UNSTRUCTURED_FILE_BYTES = 15 * 1024 * 1024; // 15 MB

export const PRESET_UNSTRUCTURED_PROMPTS: UnstructuredPresetPrompt[] = [
  {
    id: 'provincial_stats',
    label: 'สถิติรายจังหวัด (77 จังหวัด)',
    icon: '🗺️',
    description: 'สกัดตัวเลขสถิติรายจังหวัดพร้อมเชื่อมโยงกับดัชนีคุณธรรมและทุนชีวิต',
    prompt:
      'สกัดตารางสถิติรายจังหวัดทั้งหมดที่ปรากฏในเอกสาร/รูปภาพนี้ แยกชื่อจังหวัดเป็นชื่อมาตรฐานภาษาไทย (ตัดคำว่า "จ." หรือ "จังหวัด" ออก) แปลงปีเป็น พ.ศ. 4 หลัก และดึงตัวเลขตัวชี้วัดเป็นตัวเลขบริสุทธิ์ไม่ติดลูกน้ำ (ไม่ต้องรวมแถวผลรวมประเทศ)',
    suggestedFields: [
      { name: 'ปี พ.ศ.', type: 'YEAR' },
      { name: 'จังหวัด', type: 'PROVINCE' },
      { name: 'ภูมิภาค', type: 'VARCHAR' },
      { name: 'จำนวน (รายการ/คน)', type: 'BIGINT' },
      { name: 'อัตราร้อยละ (%)', type: 'DOUBLE' }
    ]
  },
  {
    id: 'projects_budget',
    label: 'โครงการ & งบประมาณคุณธรรม',
    icon: '💰',
    description: 'สกัดรายชื่อโครงการ หน่วยงาน งบประมาณ และกลุ่มเป้าหมายเพื่อวิเคราะห์ความคุ้มค่า',
    prompt:
      'สกัดรายชื่อโครงการ/กิจกรรมทั้งหมดจากเอกสารหรือภาพตารางนี้ พร้อมระบุชื่อโครงการ หน่วยงานผู้รับผิดชอบ พื้นที่/จังหวัด ปีงบประมาณ พ.ศ. งบประมาณจัดสรร (บาท เป็นตัวเลข) และกลุ่มเป้าหมายหรือมิติคุณธรรมที่เกี่ยวข้อง',
    suggestedFields: [
      { name: 'ปีงบประมาณ พ.ศ.', type: 'YEAR' },
      { name: 'ชื่อโครงการ', type: 'VARCHAR' },
      { name: 'หน่วยงานผู้รับผิดชอบ', type: 'VARCHAR' },
      { name: 'จังหวัด', type: 'PROVINCE' },
      { name: 'งบประมาณ (บาท)', type: 'DOUBLE' },
      { name: 'มิติคุณธรรมหลัก', type: 'VARCHAR' }
    ]
  },
  {
    id: 'moral_orgs_lecturers',
    label: 'องค์กร / แหล่งเรียนรู้ / วิทยากร',
    icon: '🏛️',
    description: 'สกัดทะเบียนองค์กรคุณธรรม แหล่งเรียนรู้ หรือรายชื่อวิทยากรและระดับการประเมิน',
    prompt:
      'สกัดรายชื่อองค์กรคุณธรรม แหล่งเรียนรู้ หรือวิทยากรทั้งหมดจากไฟล์นี้ แยกระบุชื่อองค์กร/บุคคล ประเภทเครือข่าย จังหวัด ระดับคุณธรรม (ส่งเสริม/พัฒนา/ต้นแบบ) และปี พ.ศ. ที่ได้รับการรับรอง',
    suggestedFields: [
      { name: 'ชื่อองค์กร/บุคคล', type: 'VARCHAR' },
      { name: 'ประเภทเครือข่าย', type: 'VARCHAR' },
      { name: 'จังหวัด', type: 'PROVINCE' },
      { name: 'ระดับคุณธรรม', type: 'VARCHAR' },
      { name: 'ปี พ.ศ.', type: 'YEAR' }
    ]
  },
  {
    id: 'social_signals_virtues',
    label: 'ข่าว / ข้อร้องเรียน สัญญาณคุณธรรม 5 ด้าน',
    icon: '📡',
    description: 'สกัดเหตุการณ์/ประเด็นจากรายงานข่าวหรือข้อร้องเรียน พร้อมจัดหมวดคุณธรรมและระดับความรุนแรง',
    prompt:
      'สกัดรายการเหตุการณ์ ข่าวสาร หรือข้อร้องเรียนจากเอกสาร/ภาพนี้ เป็นตารางทีละประเด็น โดยระบุวันที่ จังหวัด ประเด็นสรุป มิติคุณธรรมที่เกี่ยวข้อง (พอเพียง/วินัย/สุจริต/จิตอาสา/กตัญญู) แนวโน้มความรู้สึก (เชิงบวก/เชิงลบ/เป็นกลาง) และระดับความรุนแรง (1-5)',
    suggestedFields: [
      { name: 'วันที่', type: 'DATE' },
      { name: 'จังหวัด', type: 'PROVINCE' },
      { name: 'ประเด็นสำคัญ', type: 'VARCHAR' },
      { name: 'มิติคุณธรรม', type: 'VARCHAR' },
      { name: 'ความรู้สึก', type: 'VARCHAR' },
      { name: 'ระดับความรุนแรง', type: 'BIGINT' }
    ]
  }
];

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`ไม่สามารถอ่านไฟล์ ${file.name} ได้`));
    reader.readAsDataURL(file);
  });
}

/**
 * Compresses oversized images cleanly while keeping Thai text & table numbers razor-sharp.
 */
async function compressImageToDataUrl(file: File, maxDimension = 2200, quality = 0.88): Promise<string> {
  const originalDataUrl = await readFileAsDataUrl(file);
  if (file.size <= 1.8 * 1024 * 1024) {
    return originalDataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          const ratio = Math.min(maxDimension / width, maxDimension / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(originalDataUrl);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed.length < originalDataUrl.length ? compressed : originalDataUrl);
      } catch {
        resolve(originalDataUrl);
      }
    };
    img.onerror = () => resolve(originalDataUrl);
    img.src = originalDataUrl;
  });
}

export async function prepareUnstructuredFiles(
  incomingFiles: File[],
  existingCount = 0
): Promise<{ prepared: UnstructuredUploadedFile[]; errors: string[] }> {
  const prepared: UnstructuredUploadedFile[] = [];
  const errors: string[] = [];

  for (const file of incomingFiles) {
    if (existingCount + prepared.length >= MAX_UNSTRUCTURED_FILES) {
      errors.push(`จำกัดสูงสุด ${MAX_UNSTRUCTURED_FILES} ไฟล์ต่อครั้ง (ข้าม "${file.name}")`);
      continue;
    }
    if (file.size > MAX_UNSTRUCTURED_FILE_BYTES) {
      errors.push(`ไฟล์ "${file.name}" มีขนาด ${(file.size / 1024 / 1024).toFixed(1)} MB (เกินลิมิต 15 MB)`);
      continue;
    }

    const lower = file.name.toLowerCase();
    const mime = (file.type || '').toLowerCase();
    const id = `uf_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    try {
      if (mime.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/.test(lower)) {
        const dataUrl = await compressImageToDataUrl(file);
        prepared.push({
          id,
          name: file.name,
          mimeType: dataUrl.startsWith('data:image/jpeg') ? 'image/jpeg' : mime || 'image/png',
          sizeBytes: file.size,
          kind: 'image',
          previewUrl: dataUrl,
          dataUrl
        });
      } else if (mime === 'application/pdf' || lower.endsWith('.pdf')) {
        const dataUrl = await readFileAsDataUrl(file);
        prepared.push({
          id,
          name: file.name,
          mimeType: 'application/pdf',
          sizeBytes: file.size,
          kind: 'pdf',
          dataUrl
        });
      } else if (
        lower.endsWith('.docx') ||
        mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      ) {
        const ab = await file.arrayBuffer();
        const res = await mammoth.extractRawText({ arrayBuffer: ab });
        const text = String(res.value || '').trim();
        if (!text) {
          errors.push(`ไม่พบข้อความภายในไฟล์ Word "${file.name}"`);
          continue;
        }
        prepared.push({
          id,
          name: file.name,
          mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          sizeBytes: file.size,
          kind: 'docx',
          extractedText: text,
          wordCount: text.split(/\s+/).filter(Boolean).length
        });
      } else if (mime.startsWith('text/') || /\.(txt|md|html?)$/.test(lower)) {
        const text = (await file.text()).trim();
        if (!text) {
          errors.push(`ไฟล์ข้อความ "${file.name}" ว่างเปล่า`);
          continue;
        }
        prepared.push({
          id,
          name: file.name,
          mimeType: mime || 'text/plain',
          sizeBytes: file.size,
          kind: 'text',
          extractedText: text,
          wordCount: text.split(/\s+/).filter(Boolean).length
        });
      } else {
        errors.push(`ไม่รองรับไฟล์ "${file.name}" (รองรับรูปภาพ PNG/JPG/WEBP, PDF, DOCX, TXT)`);
      }
    } catch (err: any) {
      errors.push(`อ่านไฟล์ "${file.name}" ไม่สำเร็จ: ${err?.message || err}`);
    }
  }

  return { prepared, errors };
}

function getOptionalBrowserOpenRouterKey(): string {
  try {
    if (typeof window === 'undefined') return '';
    const candidates = [
      localStorage.getItem('openrouter_api_key'),
      localStorage.getItem('mdc_openrouter_api_key'),
      localStorage.getItem('ai_openrouter_api_key')
    ];
    for (const raw of candidates) {
      const parsed = parseApiKeyPool(raw);
      if (parsed.length > 0) return parsed[0];
    }
  } catch {}
  return '';
}

export async function transformUnstructuredToTable(params: {
  files: UnstructuredUploadedFile[];
  prompt: string;
  targetFields: TargetSchemaField[];
  scope: 'mdc_core' | 'external_agency';
  datasetName?: string;
  sourceAgency?: string;
  pageRange?: string;
  modelTier?: 'fast' | 'standard' | 'reasoning';
}): Promise<UnstructuredTransformResult> {
  const overrideApiKey = getOptionalBrowserOpenRouterKey();
  const res = await fetch('/api/ai/unstructured-to-table', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      files: params.files.map((f) => ({
        name: f.name,
        mimeType: f.mimeType,
        sizeBytes: f.sizeBytes,
        dataUrl: f.dataUrl,
        extractedText: f.extractedText
      })),
      prompt: params.prompt,
      targetFields: params.targetFields
        .filter((tf) => tf.name.trim())
        .map((tf) => ({ name: tf.name.trim(), type: tf.type, description: tf.description || '' })),
      scope: params.scope,
      datasetName: params.datasetName || '',
      sourceAgency: params.sourceAgency || '',
      pageRange: params.pageRange || '',
      modelTier: params.modelTier || 'fast',
      overrideApiKey: overrideApiKey || undefined
    })
  });

  const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || `การแปลงข้อมูลด้วย AI ล้มเหลว (HTTP ${res.status})`);
  }
  return data as UnstructuredTransformResult;
}

export async function registerDuckDbAnalyticalTable(params: {
  tableName: string;
  displayName: string;
  scope: 'mdc_core' | 'external_agency';
  domainId?: string;
  sourceAgency: string;
  sourceUrl?: string;
  description?: string;
  columns: Array<{ name: string; type?: string }>;
  rows: Record<string, any>[];
  extractionPrompt?: string;
  sourceFiles?: string[];
}): Promise<{ ok: boolean; tableName: string; rowCount: number; columnCount: number; error?: string }> {
  const res = await fetch('/api/duckdb/tables/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params)
  });
  const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || `บันทึกตาราง DuckDB ไม่สำเร็จ (HTTP ${res.status})`);
  }
  return data;
}
