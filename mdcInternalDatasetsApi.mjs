// ============================================================================
// MDC Internal Datasets Open REST API Catalog & Query Engine
// Shared by server.mjs (PostgreSQL DB-MDC / Coolify) and vite.config.ts (dev)
// Exposes ONLY MDC internal datasets:
//   - 4 core MDC domains (20 canonical tables: DuckDB + Master Datasets + PG)
//   - Dynamic Admin-uploaded internal datasets (central_dataset_pool category='mdc_core')
// Strictly excludes external_agency datasets.
// ============================================================================

import fs from 'node:fs';
import path from 'node:path';

export const MDC_INTERNAL_DOMAINS = [
  {
    domainId: 'moral-index',
    domainTitle: 'ดัชนีคุณธรรม 5 มิติ (Moral Index)',
    color: '#0284c7',
    description:
      'ผลสำรวจคุณธรรม 5 มิติ (พอเพียง, วินัยรับผิดชอบ, สุจริต, จิตอาสา, กตัญญู) ระดับประเทศ รายภูมิภาค แนวโน้ม เพศ และช่วงวัย พ.ศ. 2565–2568'
  },
  {
    domainId: 'life-capital',
    domainTitle: 'ทุนชีวิต 6 มิติ (Life Capital)',
    color: '#7c3aed',
    description:
      'ฐานข้อมูลพลังทุนชีวิต (พลังตัวตน, ครอบครัว, สร้างปัญญา, เพื่อนและกิจกรรม, ชุมชน) ระดับประเทศ รายภูมิภาค แนวโน้ม เพศ และช่วงวัย พ.ศ. 2565–2568'
  },
  {
    domainId: 'moral-credit',
    domainTitle: 'Moral Credit (เครดิตความดี)',
    color: '#d97706',
    description:
      'ฐานข้อมูลระบบสะสมหน่วยกิตความดี บันทึกการทำความดี กิจกรรมยอดนิยม สรุปรายหน่วยงาน รายจังหวัด และกลุ่มขับเคลื่อนพื้นที่'
  },
  {
    domainId: 'moral-lecturers',
    domainTitle: 'วิทยากรคุณธรรม (Moral Lecturers)',
    color: '#059669',
    description:
      'ฐานข้อมูลทำเนียบวิทยากรคุณธรรม 5,346 คน 77 จังหวัด สถิติรายจังหวัด ตัวชี้วัดภาพรวมประเทศ และผู้ลงทะเบียนกิจกรรมนำร่อง 4 ภูมิภาค'
  }
];

export const MDC_CORE_SYSTEM_DATASETS = [
  // 1. Moral Index (5 DuckDB JSON tables)
  {
    id: 'mdc_moral_national_overview',
    name: 'ภาพรวมดัชนีคุณธรรม 5 มิติระดับประเทศ (2565–2568)',
    domainId: 'moral-index',
    domainTitle: 'ดัชนีคุณธรรม 5 มิติ (Moral Index)',
    engine: 'DuckDB',
    storageKind: 'duckdb_json',
    geoGranularity: 'national',
    hasPersonalData: false,
    defaultRowCount: 4,
    description: 'คะแนนเฉลี่ยคุณธรรม 5 มิติระดับประเทศ จำแนกตามปี พ.ศ. 2565–2568 (33,032 ผู้ประเมิน)'
  },
  {
    id: 'mdc_moral_regional_breakdown',
    name: 'ดัชนีคุณธรรม 5 มิติจำแนกรายภูมิภาค (6 ภูมิภาค)',
    domainId: 'moral-index',
    domainTitle: 'ดัชนีคุณธรรม 5 มิติ (Moral Index)',
    engine: 'DuckDB',
    storageKind: 'duckdb_json',
    geoGranularity: 'region',
    hasPersonalData: false,
    defaultRowCount: 24,
    description: 'คะแนนคุณธรรม 5 มิติจำแนกรายภูมิภาค (เหนือ, กลาง, ตะวันออกเฉียงเหนือ, ตะวันออก, ตะวันตก, ใต้)'
  },
  {
    id: 'mdc_moral_regional_trends',
    name: 'เปรียบเทียบแนวโน้มคะแนนคุณธรรมรายภูมิภาค (2565–2568)',
    domainId: 'moral-index',
    domainTitle: 'ดัชนีคุณธรรม 5 มิติ (Moral Index)',
    engine: 'DuckDB',
    storageKind: 'duckdb_json',
    geoGranularity: 'region',
    hasPersonalData: false,
    defaultRowCount: 6,
    description: 'เปรียบเทียบแนวโน้มและการเปลี่ยนแปลงคะแนนเฉลี่ยแต่ละภูมิภาคระหว่างปี พ.ศ. 2565–2568'
  },
  {
    id: 'mdc_moral_gender_breakdown',
    name: 'ดัชนีคุณธรรม 5 มิติจำแนกตามกลุ่มเพศ (ชาย / หญิง)',
    domainId: 'moral-index',
    domainTitle: 'ดัชนีคุณธรรม 5 มิติ (Moral Index)',
    engine: 'DuckDB',
    storageKind: 'duckdb_json',
    geoGranularity: 'national',
    hasPersonalData: false,
    defaultRowCount: 13,
    description: 'คะแนนเฉลี่ยคุณธรรม 5 มิติจำแนกตามกลุ่มเพศสภาพ'
  },
  {
    id: 'mdc_moral_age_breakdown',
    name: 'ดัชนีคุณธรรม 5 มิติจำแนกตามกลุ่มช่วงวัยประชากร',
    domainId: 'moral-index',
    domainTitle: 'ดัชนีคุณธรรม 5 มิติ (Moral Index)',
    engine: 'DuckDB',
    storageKind: 'duckdb_json',
    geoGranularity: 'national',
    hasPersonalData: false,
    defaultRowCount: 12,
    description: 'คะแนนเฉลี่ยคุณธรรม 5 มิติจำแนกตามช่วงวัยประชากร (เด็ก/เยาวชน, วัยทำงาน, ผู้สูงอายุ)'
  },

  // 2. Life Capital (5 DuckDB JSON tables)
  {
    id: 'mdc_lifecapital_national_overview',
    name: 'ภาพรวมทุนชีวิตระดับประเทศ (2565–2568)',
    domainId: 'life-capital',
    domainTitle: 'ทุนชีวิต 6 มิติ (Life Capital)',
    engine: 'DuckDB',
    storageKind: 'duckdb_json',
    geoGranularity: 'national',
    hasPersonalData: false,
    defaultRowCount: 4,
    description: 'คะแนนเฉลี่ย 4+1 พลังทุนชีวิตระดับประเทศ จำแนกตามปี พ.ศ. 2565–2568'
  },
  {
    id: 'mdc_lifecapital_regional_breakdown',
    name: 'ทุนชีวิตจำแนกรายภูมิภาคและระดับคุณภาพ',
    domainId: 'life-capital',
    domainTitle: 'ทุนชีวิต 6 มิติ (Life Capital)',
    engine: 'DuckDB',
    storageKind: 'duckdb_json',
    geoGranularity: 'region',
    hasPersonalData: false,
    defaultRowCount: 24,
    description: 'คะแนนเฉลี่ยพลังทุนชีวิตจำแนกตามภูมิภาคและระดับคุณภาพ'
  },
  {
    id: 'mdc_lifecapital_regional_trends',
    name: 'เปรียบเทียบแนวโน้มและอัตราการเติบโตของทุนชีวิตรายภูมิภาค',
    domainId: 'life-capital',
    domainTitle: 'ทุนชีวิต 6 มิติ (Life Capital)',
    engine: 'DuckDB',
    storageKind: 'duckdb_json',
    geoGranularity: 'region',
    hasPersonalData: false,
    defaultRowCount: 7,
    description: 'เปรียบเทียบแนวโน้มและอัตราการเติบโตของทุนชีวิตแต่ละภูมิภาค พ.ศ. 2565–2568'
  },
  {
    id: 'mdc_lifecapital_gender_breakdown',
    name: 'ทุนชีวิตจำแนกตามกลุ่มเพศ (ชาย / หญิง)',
    domainId: 'life-capital',
    domainTitle: 'ทุนชีวิต 6 มิติ (Life Capital)',
    engine: 'DuckDB',
    storageKind: 'duckdb_json',
    geoGranularity: 'national',
    hasPersonalData: false,
    defaultRowCount: 12,
    description: 'คะแนนเฉลี่ยพลังทุนชีวิตจำแนกตามกลุ่มเพศชายและหญิง'
  },
  {
    id: 'mdc_lifecapital_age_breakdown',
    name: 'ทุนชีวิตจำแนกตามกลุ่มช่วงวัยประชากร',
    domainId: 'life-capital',
    domainTitle: 'ทุนชีวิต 6 มิติ (Life Capital)',
    engine: 'DuckDB',
    storageKind: 'duckdb_json',
    geoGranularity: 'national',
    hasPersonalData: false,
    defaultRowCount: 12,
    description: 'คะแนนเฉลี่ยพลังทุนชีวิตจำแนกตามกลุ่มช่วงวัยประชากร'
  },

  // 3. Moral Credit (5 Master JSON + 1 PostgreSQL)
  {
    id: 'moral_credit_members',
    name: 'บัญชีสมาชิกและคะแนนสะสมเครดิตความดีรายบุคคล (Moral Credit)',
    domainId: 'moral-credit',
    domainTitle: 'Moral Credit (เครดิตความดี)',
    engine: 'Master Dataset',
    storageKind: 'master_json',
    geoGranularity: 'province',
    hasPersonalData: true,
    defaultRowCount: 275,
    description: 'คะแนนสะสม ความถี่การทำความดี ระดับคะแนน และกลุ่มพฤติกรรมคุณธรรม (ทำ PDPA Masking อัตโนมัติ)'
  },
  {
    id: 'moral_credit_raw_deeds',
    name: 'บันทึกรายการทำความดีและคะแนนสะสมรายกิจกรรมทั้งหมด',
    domainId: 'moral-credit',
    domainTitle: 'Moral Credit (เครดิตความดี)',
    engine: 'Master Dataset',
    storageKind: 'master_json',
    geoGranularity: 'province',
    hasPersonalData: true,
    defaultRowCount: 726,
    description: 'บันทึกรายการความดี หมวดหมู่ คะแนน หน่วยงาน และจังหวัด (ทำ PDPA Masking อัตโนมัติ)'
  },
  {
    id: 'moral_credit_top_deeds',
    name: 'สรุปกิจกรรมความดียอดนิยมและคะแนนรวมแต่ละประเภท',
    domainId: 'moral-credit',
    domainTitle: 'Moral Credit (เครดิตความดี)',
    engine: 'Master Dataset',
    storageKind: 'master_json',
    geoGranularity: 'national',
    hasPersonalData: false,
    defaultRowCount: 72,
    description: 'สถิติประเภทกิจกรรมจิตอาสา วินัย และความดีที่สมาชิกเข้าร่วมสูงสุด'
  },
  {
    id: 'moral_credit_agencies',
    name: 'สรุปคะแนนเครดิตความดีจำแนกรายหน่วยงานนำร่อง',
    domainId: 'moral-credit',
    domainTitle: 'Moral Credit (เครดิตความดี)',
    engine: 'Master Dataset',
    storageKind: 'master_json',
    geoGranularity: 'national',
    hasPersonalData: false,
    defaultRowCount: 9,
    description: 'สรุปยอดสมาชิก คะแนนรวม และความถี่การทำความดีจำแนกตามหน่วยงาน'
  },
  {
    id: 'moral_credit_provinces',
    name: 'สรุปคะแนนเครดิตความดีจำแนกรายจังหวัด (47 จังหวัด)',
    domainId: 'moral-credit',
    domainTitle: 'Moral Credit (เครดิตความดี)',
    engine: 'Master Dataset',
    storageKind: 'master_json',
    geoGranularity: 'province',
    hasPersonalData: false,
    defaultRowCount: 47,
    description: 'สรุปจำนวนสมาชิก คะแนนสะสม และหมวดความดีเด่นรายจังหวัด'
  },
  {
    id: 'pilot_coffee_groups',
    name: 'กลุ่มขับเคลื่อนข้อเสนอคุณธรรมเชิงพื้นที่ (Coffee Groups 4 ภูมิภาค)',
    domainId: 'moral-credit',
    domainTitle: 'Moral Credit (เครดิตความดี)',
    engine: 'PostgreSQL',
    storageKind: 'postgres_table',
    geoGranularity: 'national',
    hasPersonalData: false,
    defaultRowCount: 5,
    description: 'กลุ่มกาแฟสร้างสรรค์คุณธรรมในกิจกรรม Hackathon นำร่อง 4 ภูมิภาค (สดจาก DB-MDC)'
  },

  // 4. Moral Lecturers (3 Master JSON + 1 PostgreSQL)
  {
    id: 'moral_lecturers_directory',
    name: 'ทำเนียบวิทยากรคุณธรรมและผู้เชี่ยวชาญ (ชุดตัวอย่างจากฐาน 5,346 คน)',
    domainId: 'moral-lecturers',
    domainTitle: 'วิทยากรคุณธรรม (Moral Lecturers)',
    engine: 'Master Dataset',
    storageKind: 'master_json',
    geoGranularity: 'province',
    hasPersonalData: true,
    defaultRowCount: 338,
    description: 'ทำเนียบวิทยากรและโค้ชคุณธรรมจำแนกตามพื้นที่ สมรรถนะ และเครือข่าย (ทำ PDPA Masking อัตโนมัติ)'
  },
  {
    id: 'moral_lecturers_provinces',
    name: 'สถิติวิทยากรคุณธรรมจำแนกรายจังหวัดทั่วประเทศ (77 จังหวัด)',
    domainId: 'moral-lecturers',
    domainTitle: 'วิทยากรคุณธรรม (Moral Lecturers)',
    engine: 'Master Dataset',
    storageKind: 'master_json',
    geoGranularity: 'province',
    hasPersonalData: false,
    defaultRowCount: 77,
    description: 'จำนวนวิทยากร โค้ช สมรรถนะ 5 มิติ และสถานะยืนยัน PDPA ครบทุกจังหวัด'
  },
  {
    id: 'moral_lecturers_summary',
    name: 'ตัวชี้วัดสรุปภาพรวมเครือข่ายวิทยากรคุณธรรมระดับประเทศ',
    domainId: 'moral-lecturers',
    domainTitle: 'วิทยากรคุณธรรม (Moral Lecturers)',
    engine: 'Master Dataset',
    storageKind: 'master_json',
    geoGranularity: 'national',
    hasPersonalData: false,
    defaultRowCount: 9,
    description: 'ตัวชี้วัดภาพรวมวิทยากรคุณธรรม 5,346 คน ครอบคลุม 76 จังหวัดและหลักสูตรต่างๆ'
  },
  {
    id: 'pilot_agency_registrations',
    name: 'ทำเนียบผู้ลงทะเบียนร่วมกิจกรรมนำร่อง 3 ระดับ (4 ภูมิภาค)',
    domainId: 'moral-lecturers',
    domainTitle: 'วิทยากรคุณธรรม (Moral Lecturers)',
    engine: 'PostgreSQL',
    storageKind: 'postgres_table',
    geoGranularity: 'province',
    hasPersonalData: true,
    defaultRowCount: 75,
    description: 'ข้อมูลหน่วยงานและผู้เข้าร่วมเวิร์กช็อป 3 ระดับใน 4 ภูมิภาค (ตัดเบอร์โทร/อีเมล และ Mask ชื่อตาม PDPA)'
  }
];

// ============================================================================
// Complete 77-Province -> 6 Official Thai Regions Mapping
// ============================================================================

const REGION_PROVINCE_LISTS = {
  'ภาคเหนือ': [
    'เชียงใหม่', 'เชียงราย', 'ลำปาง', 'ลำพูน', 'แม่ฮ่องสอน', 'น่าน', 'พะเยา', 'แพร่', 'อุตรดิตถ์'
  ],
  'ภาคตะวันออกเฉียงเหนือ': [
    'กาฬสินธุ์', 'ขอนแก่น', 'ชัยภูมิ', 'นครพนม', 'นครราชสีมา', 'บึงกาฬ', 'บุรีรัมย์',
    'มหาสารคาม', 'มุกดาหาร', 'ยโสธร', 'ร้อยเอ็ด', 'เลย', 'ศรีสะเกษ', 'สกลนคร',
    'สุรินทร์', 'หนองคาย', 'หนองบัวลำภู', 'อำนาจเจริญ', 'อุดรธานี', 'อุบลราชธานี'
  ],
  'ภาคกลาง': [
    'กรุงเทพมหานคร', 'กำแพงเพชร', 'ชัยนาท', 'นครนายก', 'นครปฐม', 'นครสวรรค์', 'นนทบุรี',
    'ปทุมธานี', 'พระนครศรีอยุธยา', 'พิจิตร', 'พิษณุโลก', 'เพชรบูรณ์', 'ลพบุรี',
    'สมุทรปราการ', 'สมุทรสงคราม', 'สมุทรสาคร', 'สระบุรี', 'สิงห์บุรี', 'สุโขทัย',
    'สุพรรณบุรี', 'อ่างทอง', 'อุทัยธานี'
  ],
  'ภาคตะวันออก': [
    'จันทบุรี', 'ฉะเชิงเทรา', 'ชลบุรี', 'ตราด', 'ปราจีนบุรี', 'ระยอง', 'สระแก้ว'
  ],
  'ภาคตะวันตก': [
    'กาญจนบุรี', 'ตาก', 'ประจวบคีรีขันธ์', 'เพชรบุรี', 'ราชบุรี'
  ],
  'ภาคใต้': [
    'กระบี่', 'ชุมพร', 'ตรัง', 'นครศรีธรรมราช', 'นราธิวาส', 'ปัตตานี', 'พังงา',
    'พัทลุง', 'ภูเก็ต', 'ยะลา', 'ระนอง', 'สงขลา', 'สตูล', 'สุราษฎร์ธานี'
  ]
};

const PROVINCE_TO_REGION = new Map();
for (const [region, provinces] of Object.entries(REGION_PROVINCE_LISTS)) {
  for (const prov of provinces) {
    PROVINCE_TO_REGION.set(prov, region);
  }
}

export function normalizeProvinceName(raw) {
  const s = String(raw || '')
    .trim()
    .replace(/^จังหวัด\s*/i, '')
    .replace(/^จ\.\s*/i, '');
  if (!s) return '';
  if (s === 'กทม.' || s === 'กทม' || s.toLowerCase() === 'bangkok') return 'กรุงเทพมหานคร';
  if (s === 'อยุธยา' || s.toLowerCase() === 'ayutthaya') return 'พระนครศรีอยุธยา';
  if (s === 'โคราช') return 'นครราชสีมา';
  return s;
}

export function resolveRegionForProvince(provinceRaw) {
  const norm = normalizeProvinceName(provinceRaw);
  if (!norm) return null;
  if (PROVINCE_TO_REGION.has(norm)) return PROVINCE_TO_REGION.get(norm);
  for (const [prov, reg] of PROVINCE_TO_REGION.entries()) {
    if (norm.includes(prov) || prov.includes(norm)) return reg;
  }
  return null;
}

// ============================================================================
// PDPA / PII Masking Helper (A5 Specification)
// ============================================================================

const SENSITIVE_FIELDS_TO_STRIP = new Set([
  'phone',
  'email',
  'contact_info',
  'username',
  'uploaded_files_json',
  'extracted_data_preview',
  'password',
  'mobile',
  'tel',
  'citizen_id',
  'national_id'
]);

const PERSONAL_NAME_FIELDS = new Set([
  'fullName',
  'full_name',
  'name',
  'first_name',
  'last_name',
  'coordinator_name'
]);

export function maskPersonalName(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  // Remove common Thai honorific prefixes for cleaner masking
  const stripped = s.replace(/^(นาย|นางสาว|นาง|ดร\.|ผศ\.|รศ\.|ศ\.|ว่าที่ร้อยตรี|พญ\.|นพ\.|อ\.|พระครู|พระมหา|พระ)\s*/, '');
  const prefix = s.slice(0, s.length - stripped.length);
  const chars = Array.from(stripped);
  if (chars.length <= 2) {
    return `${prefix}${chars[0] || ''}***`;
  }
  return `${prefix}${chars.slice(0, 3).join('')}***`;
}

export function applyPdpaMaskingToRows(datasetId, rows, hasPersonalData) {
  if (!hasPersonalData || !Array.isArray(rows)) {
    return {
      rows: Array.isArray(rows) ? rows : [],
      privacyMode: 'public_aggregate',
      pdpaNotice: null
    };
  }

  const maskedRows = rows.map((row) => {
    const out = {};
    const isUnconsentedLecturer =
      datasetId === 'moral_lecturers_directory' &&
      String(row?.pdpa || '').trim() !== 'ยินยอม';

    for (const [k, v] of Object.entries(row || {})) {
      const lower = k.toLowerCase();
      if (SENSITIVE_FIELDS_TO_STRIP.has(k) || SENSITIVE_FIELDS_TO_STRIP.has(lower)) {
        continue;
      }
      if (PERSONAL_NAME_FIELDS.has(k) || PERSONAL_NAME_FIELDS.has(lower)) {
        out[k] = isUnconsentedLecturer ? '[ปกปิดตาม PDPA]' : maskPersonalName(v);
        continue;
      }
      out[k] = v;
    }
    return out;
  });

  return {
    rows: maskedRows,
    privacyMode: 'pdpa_masked',
    pdpaNotice:
      'ระบบทำ PDPA Masking อัตโนมัติ (ตัดข้อมูลติดต่อส่วนตัว phone/email/username และปกปิดชื่อ-นามสกุลบางส่วน)'
  };
}

// ============================================================================
// Smart ?province= Filtering (A7 Specification)
// ============================================================================

const PROVINCE_COL_PATTERNS = [/^province$/i, /^prov/i, /จังหวัด/];
const REGION_COL_PATTERNS = [/^region$/i, /ภูมิภาค/, /^ภาค$/];

function detectGeoColumns(rows) {
  const sampleKeys = new Set();
  for (const r of (rows || []).slice(0, 10)) {
    for (const k of Object.keys(r || {})) sampleKeys.add(k);
  }
  const keys = Array.from(sampleKeys);
  const provinceCols = keys.filter((k) => PROVINCE_COL_PATTERNS.some((re) => re.test(k)));
  const regionCols = keys.filter((k) => REGION_COL_PATTERNS.some((re) => re.test(k)));
  return { provinceCols, regionCols };
}

export function applySmartProvinceFilter(rows, provinceParam, geoGranularity) {
  const safeRows = Array.isArray(rows) ? rows : [];
  const rawProv = String(provinceParam || '').trim();

  if (!rawProv || rawProv.toLowerCase() === 'all') {
    return {
      rows: safeRows,
      provinceFilterApplied: false,
      provinceFilterMode: 'all',
      mappedRegion: null,
      provinceFilterNote: 'ดึงข้อมูลทั้งหมด (province=all)'
    };
  }

  const normProv = normalizeProvinceName(rawProv);
  const { provinceCols, regionCols } = detectGeoColumns(safeRows);

  // Mode 1: Province column exists -> filter directly by province
  if (provinceCols.length > 0) {
    const matched = safeRows.filter((row) =>
      provinceCols.some((col) => {
        const cellNorm = normalizeProvinceName(row?.[col]);
        if (!cellNorm) return false;
        return cellNorm === normProv || cellNorm.includes(normProv) || normProv.includes(cellNorm);
      })
    );
    return {
      rows: matched,
      provinceFilterApplied: true,
      provinceFilterMode: 'province_exact',
      mappedRegion: resolveRegionForProvince(normProv),
      provinceFilterNote: `กรองข้อมูลตรงตามจังหวัด "${normProv}" (${matched.length} แถว)`
    };
  }

  // Mode 2: Regional table (has region column but no province column) -> map province to region
  if (regionCols.length > 0 || geoGranularity === 'region') {
    const mappedRegion = resolveRegionForProvince(normProv);
    if (mappedRegion && regionCols.length > 0) {
      const matched = safeRows.filter((row) =>
        regionCols.some((col) => {
          const val = String(row?.[col] || '').trim();
          return val === mappedRegion || val.includes(mappedRegion) || val === 'ภาพรวมประเทศ';
        })
      );
      if (matched.length > 0) {
        return {
          rows: matched,
          provinceFilterApplied: true,
          provinceFilterMode: 'mapped_to_region',
          mappedRegion,
          provinceFilterNote: `ชุดข้อมูลระดับภูมิภาค — แปลงจังหวัด "${normProv}" เป็น "${mappedRegion}" อัตโนมัติ (${matched.length} แถว)`
        };
      }
    }
  }

  // Mode 3: National / gender / age / aggregate table -> return all rows with explicit metadata
  return {
    rows: safeRows,
    provinceFilterApplied: false,
    provinceFilterMode: 'national_table_returned_all',
    mappedRegion: resolveRegionForProvince(normProv),
    provinceFilterNote:
      'ชุดข้อมูลนี้เป็นสถิติภาพรวมระดับประเทศ/เพศ/ช่วงวัยหรือหน่วยงาน จึงคืนข้อมูลทั้งหมดแทนค่าว่าง'
  };
}

// ============================================================================
// Search, Pagination (A6 Cap) & RFC-4180 CSV Formatter
// ============================================================================

export function applySearchFilter(rows, searchQuery) {
  const q = String(searchQuery || '').trim().toLowerCase();
  if (!q) return Array.isArray(rows) ? rows : [];
  return (rows || []).filter((row) =>
    Object.values(row || {}).some((v) => String(v ?? '').toLowerCase().includes(q))
  );
}

export function paginateRows(rows, limitRaw, offsetRaw, isCsv = false) {
  const safeRows = Array.isArray(rows) ? rows : [];
  const total = safeRows.length;
  const maxCap = isCsv ? 5000 : 1000;
  const defaultLimit = isCsv ? 5000 : 100;

  let limit = Number.parseInt(String(limitRaw ?? ''), 10);
  if (!Number.isFinite(limit) || limit <= 0) limit = defaultLimit;
  limit = Math.min(limit, maxCap);

  let offset = Number.parseInt(String(offsetRaw ?? ''), 10);
  if (!Number.isFinite(offset) || offset < 0) offset = 0;

  const sliced = safeRows.slice(offset, offset + limit);
  return {
    rows: sliced,
    pagination: {
      total,
      limit,
      offset,
      returned: sliced.length,
      hasMore: offset + sliced.length < total,
      maxLimitCap: maxCap
    }
  };
}

function escapeCsvCell(val) {
  if (val === null || val === undefined) return '';
  const str = typeof val === 'object' ? JSON.stringify(val) : String(val);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function convertRowsToCsv(rows, columns) {
  const safeRows = Array.isArray(rows) ? rows : [];
  const colNames =
    Array.isArray(columns) && columns.length > 0
      ? columns.map((c) => (typeof c === 'string' ? c : c.name))
      : safeRows.length > 0
        ? Object.keys(safeRows[0])
        : [];
  const header = colNames.map(escapeCsvCell).join(',');
  const lines = safeRows.map((row) =>
    colNames.map((col) => escapeCsvCell(row?.[col])).join(',')
  );
  // Prepend UTF-8 BOM for clean Thai rendering in Excel / Power BI
  return '\uFEFF' + [header, ...lines].join('\r\n');
}

// ============================================================================
// Disk JSON Loaders (DuckDB JSON + Exported Master Dataset JSON)
// ============================================================================

export function readDuckDbJsonFile(tableName, cwd, distDir) {
  const candidates = [
    distDir ? path.resolve(distDir, 'duckdb_tables', `${tableName}.json`) : null,
    distDir ? path.resolve(distDir, 'data', 'duckdb_tables', `${tableName}.json`) : null,
    path.resolve(cwd, 'public', 'duckdb_tables', `${tableName}.json`),
    path.resolve(cwd, 'public', 'data', 'duckdb_tables', `${tableName}.json`)
  ].filter(Boolean);

  for (const fp of candidates) {
    if (fs.existsSync(fp)) {
      try {
        return JSON.parse(fs.readFileSync(fp, 'utf8'));
      } catch {}
    }
  }
  return null;
}

export function readMasterDatasetJsonFile(tableName, cwd, distDir) {
  const candidates = [
    distDir ? path.resolve(distDir, 'data', 'mdc_internal_datasets', `${tableName}.json`) : null,
    path.resolve(cwd, 'public', 'data', 'mdc_internal_datasets', `${tableName}.json`)
  ].filter(Boolean);

  for (const fp of candidates) {
    if (fs.existsSync(fp)) {
      try {
        return JSON.parse(fs.readFileSync(fp, 'utf8'));
      } catch {}
    }
  }
  return null;
}

function deriveColumnsFromRows(rows, fallbackCols) {
  if (Array.isArray(rows) && rows.length > 0) {
    const sample = rows[0] || {};
    return Object.keys(sample).map((name) => ({
      name,
      type: typeof sample[name] === 'number' ? 'NUMERIC' : 'TEXT'
    }));
  }
  if (Array.isArray(fallbackCols)) {
    return fallbackCols.map((c) =>
      typeof c === 'string' ? { name: c, type: 'TEXT' } : { name: c.name || String(c), type: c.type || 'TEXT' }
    );
  }
  return [];
}

function parseJsonArraySafe(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(String(raw));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// ============================================================================
// Unified Catalog & Single-Dataset Resolution
// ============================================================================

export function buildInternalDatasetsCatalog({
  cwd,
  distDir,
  provinceParam = 'เชียงราย',
  customMdcTopics = [],
  customMdcPoolRows = [],
  pgTableRowCounts = {}
}) {
  const domainMap = new Map();
  for (const d of MDC_INTERNAL_DOMAINS) {
    domainMap.set(d.domainId, { ...d, isSystem: true });
  }
  for (const t of customMdcTopics || []) {
    if (!t?.id) continue;
    if (domainMap.has(t.id)) {
      const existing = domainMap.get(t.id);
      domainMap.set(t.id, {
        ...existing,
        domainTitle: t.title || existing.domainTitle,
        description: t.description || existing.description,
        color: t.color || existing.color
      });
    } else {
      domainMap.set(t.id, {
        domainId: t.id,
        domainTitle: t.title || t.id,
        color: t.color || '#0891b2',
        description: t.description || `ชุดข้อมูลภายในศูนย์คุณธรรมหมวด ${t.title || t.id}`,
        isSystem: false
      });
    }
  }

  const datasets = [];
  const seenIds = new Set();

  // 1. Canonical 20 system tables across 4 domains
  for (const meta of MDC_CORE_SYSTEM_DATASETS) {
    seenIds.add(meta.id);
    let rowCount = meta.defaultRowCount;
    let columns = [];

    if (meta.storageKind === 'duckdb_json') {
      const fileData = readDuckDbJsonFile(meta.id, cwd, distDir);
      if (fileData) {
        rowCount = Array.isArray(fileData.rows) ? fileData.rows.length : rowCount;
        columns = deriveColumnsFromRows(fileData.rows, fileData.columns);
      }
    } else if (meta.storageKind === 'master_json') {
      const fileData = readMasterDatasetJsonFile(meta.id, cwd, distDir);
      if (fileData) {
        const maskedPreview = applyPdpaMaskingToRows(meta.id, (fileData.rows || []).slice(0, 1), meta.hasPersonalData).rows;
        rowCount = Array.isArray(fileData.rows) ? fileData.rows.length : rowCount;
        columns = deriveColumnsFromRows(maskedPreview, fileData.columns);
      }
    } else if (meta.storageKind === 'postgres_table') {
      if (typeof pgTableRowCounts[meta.id] === 'number') {
        rowCount = pgTableRowCounts[meta.id];
      }
      if (meta.id === 'pilot_coffee_groups') {
        columns = [
          { name: 'key', type: 'TEXT' },
          { name: 'name', type: 'TEXT' },
          { name: 'theme_color', type: 'TEXT' },
          { name: 'is_custom', type: 'NUMERIC' },
          { name: 'order_index', type: 'NUMERIC' }
        ];
      } else if (meta.id === 'pilot_agency_registrations') {
        columns = [
          { name: 'id', type: 'TEXT' },
          { name: 'province', type: 'TEXT' },
          { name: 'region', type: 'TEXT' },
          { name: 'agency_name', type: 'TEXT' },
          { name: 'agency_type', type: 'TEXT' },
          { name: 'first_name', type: 'TEXT' },
          { name: 'last_name', type: 'TEXT' },
          { name: 'position', type: 'TEXT' },
          { name: 'participant_level', type: 'TEXT' },
          { name: 'coffee_group', type: 'TEXT' },
          { name: 'trial_project_name', type: 'TEXT' },
          { name: 'activity_date', type: 'TEXT' }
        ];
      }
    }

    const dom = domainMap.get(meta.domainId);
    const encodedId = encodeURIComponent(meta.id);
    const encodedProv = encodeURIComponent(provinceParam);

    datasets.push({
      id: meta.id,
      name: meta.name,
      domainId: meta.domainId,
      domainTitle: dom?.domainTitle || meta.domainTitle,
      accentColor: dom?.color || '#0284c7',
      engine: meta.engine,
      category: 'mdc_core_system',
      cleansingStatus: 'cleansed',
      geoGranularity: meta.geoGranularity,
      hasPersonalData: meta.hasPersonalData,
      privacyMode: meta.hasPersonalData ? 'pdpa_masked' : 'public_aggregate',
      description: meta.description,
      rowCount,
      columnCount: columns.length,
      columns,
      endpoint: `/api/v1/datasets/${encodedId}?province=${encodedProv}&limit=100`,
      csvEndpoint: `/api/v1/datasets/${encodedId}?province=${encodedProv}&format=csv`
    });
  }

  // 2. Dynamic Admin-uploaded internal datasets (category === 'mdc_core' ONLY!)
  for (const row of customMdcPoolRows || []) {
    if (!row?.id || String(row.category || '') !== 'mdc_core') continue;
    if (seenIds.has(row.id)) continue;
    seenIds.add(row.id);

    const domainId = String(row.domain_id || 'moral-index').trim() || 'moral-index';
    if (!domainMap.has(domainId)) {
      domainMap.set(domainId, {
        domainId,
        domainTitle: domainId,
        color: '#0891b2',
        description: `คลังชุดข้อมูลภายในศูนย์คุณธรรม (${domainId})`,
        isSystem: false
      });
    }
    const dom = domainMap.get(domainId);

    const cleansed = parseJsonArraySafe(row.cleansed_data_json);
    const raw = parseJsonArraySafe(row.raw_data_json);
    const isCleansed = cleansed.length > 0 && Number(row.is_ready_for_synergy || 0) === 1;
    const effectiveRows = cleansed.length > 0 ? cleansed : raw;
    const parsedCols = parseJsonArraySafe(row.columns_json);
    const columns = deriveColumnsFromRows(effectiveRows.slice(0, 1), parsedCols);
    const { provinceCols, regionCols } = detectGeoColumns(effectiveRows.slice(0, 5));
    const geoGranularity =
      provinceCols.length > 0 ? 'province' : regionCols.length > 0 ? 'region' : 'national';

    const encodedId = encodeURIComponent(row.id);
    const encodedProv = encodeURIComponent(provinceParam);

    datasets.push({
      id: row.id,
      name: row.name || row.id,
      domainId,
      domainTitle: dom?.domainTitle || domainId,
      accentColor: dom?.color || '#0891b2',
      engine: 'PostgreSQL (DB-MDC)',
      category: 'mdc_core_uploaded',
      cleansingStatus: isCleansed ? 'cleansed' : cleansed.length > 0 ? 'cleansed' : 'raw',
      geoGranularity,
      hasPersonalData: false,
      privacyMode: 'public_aggregate',
      description: `ชุดข้อมูลภายในศูนย์คุณธรรมที่นำเข้าสู่คลังกลาง (${row.source_agency || 'ศูนย์คุณธรรม'})`,
      rowCount: Number(row.row_count || effectiveRows.length || 0),
      columnCount: columns.length || Number(row.col_count || 0),
      columns,
      updatedAt: row.updated_at || null,
      endpoint: `/api/v1/datasets/${encodedId}?province=${encodedProv}&limit=100`,
      csvEndpoint: `/api/v1/datasets/${encodedId}?province=${encodedProv}&format=csv`
    });
  }

  const domains = Array.from(domainMap.values()).map((d) => ({
    domainId: d.domainId,
    domainTitle: d.domainTitle,
    color: d.color,
    description: d.description,
    isSystem: d.isSystem,
    datasetCount: datasets.filter((ds) => ds.domainId === d.domainId).length
  }));

  return { domains, datasets };
}

export async function resolveInternalDatasetPayload({
  datasetId,
  cwd,
  distDir,
  provinceParam,
  limitParam,
  offsetParam,
  searchParam,
  formatParam,
  agency,
  loadPostgresSystemTable,
  loadPostgresMdcCoreRow
}) {
  const sysMeta = MDC_CORE_SYSTEM_DATASETS.find((m) => m.id === datasetId);
  let datasetMeta = null;
  let rawRows = [];
  let fallbackCols = [];
  let cleansingStatus = 'cleansed';
  let hasPersonalData = false;
  let geoGranularity = 'national';

  if (sysMeta) {
    datasetMeta = {
      id: sysMeta.id,
      name: sysMeta.name,
      domainId: sysMeta.domainId,
      domainTitle: sysMeta.domainTitle,
      engine: sysMeta.engine,
      category: 'mdc_core_system',
      description: sysMeta.description
    };
    hasPersonalData = Boolean(sysMeta.hasPersonalData);
    geoGranularity = sysMeta.geoGranularity;

    if (sysMeta.storageKind === 'duckdb_json') {
      const fileData = readDuckDbJsonFile(sysMeta.id, cwd, distDir);
      rawRows = Array.isArray(fileData?.rows) ? fileData.rows : [];
      fallbackCols = fileData?.columns || [];
    } else if (sysMeta.storageKind === 'master_json') {
      const fileData = readMasterDatasetJsonFile(sysMeta.id, cwd, distDir);
      rawRows = Array.isArray(fileData?.rows) ? fileData.rows : [];
      fallbackCols = fileData?.columns || [];
    } else if (sysMeta.storageKind === 'postgres_table') {
      if (typeof loadPostgresSystemTable === 'function') {
        rawRows = (await loadPostgresSystemTable(sysMeta.id)) || [];
      }
    }
  } else if (typeof loadPostgresMdcCoreRow === 'function') {
    const pgRow = await loadPostgresMdcCoreRow(datasetId);
    if (pgRow && String(pgRow.category || '') === 'mdc_core') {
      const cleansed = parseJsonArraySafe(pgRow.cleansed_data_json);
      const raw = parseJsonArraySafe(pgRow.raw_data_json);
      cleansingStatus = cleansed.length > 0 ? 'cleansed' : 'raw';
      rawRows = cleansed.length > 0 ? cleansed : raw;
      fallbackCols = parseJsonArraySafe(pgRow.columns_json);
      const { provinceCols, regionCols } = detectGeoColumns(rawRows.slice(0, 5));
      geoGranularity =
        provinceCols.length > 0 ? 'province' : regionCols.length > 0 ? 'region' : 'national';
      datasetMeta = {
        id: pgRow.id,
        name: pgRow.name || pgRow.id,
        domainId: pgRow.domain_id || 'moral-index',
        domainTitle: pgRow.domain_id || 'คลังข้อมูลศูนย์คุณธรรม',
        engine: 'PostgreSQL (DB-MDC)',
        category: 'mdc_core_uploaded',
        description: `ชุดข้อมูลภายในศูนย์คุณธรรม (${pgRow.source_agency || 'ศูนย์คุณธรรม'})`,
        updatedAt: pgRow.updated_at || null
      };
    }
  }

  if (!datasetMeta) {
    return null;
  }

  // 1. Apply PDPA / PII Masking first (before search or response serialization!)
  const { rows: safeRows, privacyMode, pdpaNotice } = applyPdpaMaskingToRows(
    datasetId,
    rawRows,
    hasPersonalData
  );

  // 2. Apply Smart ?province= filtering
  const provResult = applySmartProvinceFilter(safeRows, provinceParam, geoGranularity);

  // 3. Apply ?search= keyword filter
  const searchedRows = applySearchFilter(provResult.rows, searchParam);

  // 4. Paginate (with A6 caps: JSON default 100 / max 1000, CSV max 5000)
  const isCsv = String(formatParam || 'json').trim().toLowerCase() === 'csv';
  const { rows: pagedRows, pagination } = paginateRows(
    searchedRows,
    limitParam,
    offsetParam,
    isCsv
  );

  const columns = deriveColumnsFromRows(
    pagedRows.length > 0 ? pagedRows : safeRows,
    fallbackCols
  );

  if (isCsv) {
    return {
      isCsv: true,
      filename: `${datasetId.replace(/[^a-zA-Z0-9_-]/g, '_')}.csv`,
      csvText: convertRowsToCsv(pagedRows, columns)
    };
  }

  return {
    isCsv: false,
    jsonPayload: {
      ok: true,
      apiVersion: 'v1',
      generatedAt: new Date().toISOString(),
      agency,
      dataset: {
        ...datasetMeta,
        cleansingStatus,
        geoGranularity,
        totalSourceRows: safeRows.length,
        columnCount: columns.length
      },
      privacyMode,
      ...(pdpaNotice ? { pdpaNotice } : {}),
      provinceFilter: String(provinceParam || 'all'),
      provinceFilterApplied: provResult.provinceFilterApplied,
      provinceFilterMode: provResult.provinceFilterMode,
      ...(provResult.mappedRegion ? { mappedRegion: provResult.mappedRegion } : {}),
      provinceFilterNote: provResult.provinceFilterNote,
      pagination,
      columns,
      records: pagedRows
    }
  };
}
