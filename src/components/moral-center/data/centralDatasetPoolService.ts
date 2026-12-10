// ----------------------------------------------------------------------------
// Central Dataset Pool & Page Synergy Mapping Service
// ----------------------------------------------------------------------------
import {
  ALL_DUCKDB_TABLES_META,
  fetchDuckDbTable,
  type DuckDbTableMeta,
  type DuckDbTableData
} from './moralDuckDbDatasetService';
import {
  fetchSqliteTableData,
  fetchSqliteDbTables,
  type SqliteTableMeta,
  type SqliteTableDataResponse
} from './pilotHackathonService';

export interface DatasetColumn {
  name: string;
  type: string;
}

export interface DatasetPoolItem {
  id: string; // e.g. 'mdc_moral_national_overview'
  name: string;
  category: string;
  sourceType: 'DuckDB' | 'SQLite' | 'External API' | 'CSV/Excel' | 'AI Unstructured (DuckDB)';
  sourceAgency: string;
  rowCount: number;
  columnCount: number;
  columns?: DatasetColumn[];
  linkedPageIds: string[];
  description: string;
  lastUpdated: string;
  isCustomAdded?: boolean;
}

export interface PageMetaItem {
  pageId: string;
  pageTitle: string;
  category: string;
  sectionGroup: 'synergy' | 'platform' | 'activity';
  iconName: string;
  relatedTableNames: string[];
  description: string;
}

const STORAGE_POOL_KEY = 'mdc_central_dataset_pool_custom';
const STORAGE_LINKS_KEY = 'mdc_page_dataset_links_custom';
const POOL_CHANGE_EVENT = 'mdc_dataset_pool_changed';

// ----------------------------------------------------------------------------
// 1. Master Page-to-Table Registry (ทุกหน้าในระบบปัจจุบันและตารางจริงที่ผูกไว้)
// ----------------------------------------------------------------------------
export const MASTER_PAGES_REGISTRY: PageMetaItem[] = [
  {
    pageId: 'datasets',
    pageTitle: 'คลังชุดข้อมูล & แดชบอร์ด Synergy',
    category: 'ระบบกลาง & API Sync',
    sectionGroup: 'platform',
    iconName: 'Database',
    relatedTableNames: [
      'central_dataset_pool',
      'api_sync_schedules',
      'dataset_transformation_logs',
      'synergy_dimensions',
      'synergy_initiatives_registry',
      'mdc_core_topics',
      'external_partner_agencies',
      'generated_topic_dashboards',
      'generated_synergy_dashboards',
      'admin_notification_settings'
    ],
    description: 'คลังชุดข้อมูลกลาง, การเตรียมข้อมูล 6 ขั้นตอน, ตั้งเวลาดึง API อัตโนมัติ, หัวข้อ Synergy 2 ระดับ และ AI Dashboard'
  },
  {
    pageId: 'reports',
    pageTitle: 'รายงานผู้บริหาร (Report Studio)',
    category: 'จัดทำรายงาน & นำเสนอ',
    sectionGroup: 'platform',
    iconName: 'FileText',
    relatedTableNames: [
      'saved_reports',
      'generated_synergy_dashboards',
      'generated_topic_dashboards'
    ],
    description: 'สร้างและบันทึกรายงาน Policy Brief / สไลด์นำเสนอพร้อม AI Prompt และ Export PDF/DOCX/PPTX'
  },
  {
    pageId: 'agencies',
    pageTitle: 'หน่วยงาน & Open REST API',
    category: 'บริการข้อมูลภายนอก',
    sectionGroup: 'platform',
    iconName: 'KeyRound',
    relatedTableNames: [
      'agency_api_keys',
      'synergy_dimensions',
      'synergy_initiatives_registry',
      'central_dataset_pool'
    ],
    description: 'จัดการ X-API-Key และ Open REST API ให้หน่วยงานพันธมิตร (เช่น วัฒนธรรมจังหวัดเชียงราย) ดึงข้อมูล Synergy แบบสด'
  },
  {
    pageId: 'moral-analysis',
    pageTitle: 'วิเคราะห์ (ภาพรวม 20 ปี & บวร)',
    category: 'ภาพรวมยุทธศาสตร์',
    sectionGroup: 'synergy',
    iconName: 'Network',
    relatedTableNames: [
      'mdc_moral_national_overview',
      'mdc_lifecapital_national_overview',
      'ext_traffic_accidents_provincial',
      'ext_police_crimes',
      'ext_ita_regional_evaluation',
      'ext_household_debt_regional',
      'ext_bot_financial_literacy',
      'pilot_lessons_and_policies'
    ],
    description: 'ภาพรวมยุทธศาสตร์ชาติ 20 ปี บวร สู่ 4 เสาหลัก และความสัมพันธ์เชิงสังเคราะห์กับตัวชี้วัดระดับประเทศ'
  },
  {
    pageId: 'policy-1-1',
    pageTitle: 'ดัชนีคุณธรรม 5 มิติ',
    category: 'ดัชนีคุณธรรม',
    sectionGroup: 'synergy',
    iconName: 'BarChart3',
    relatedTableNames: [
      'mdc_moral_national_overview',
      'mdc_moral_regional_breakdown',
      'mdc_moral_regional_trends',
      'mdc_moral_gender_breakdown',
      'mdc_moral_age_breakdown'
    ],
    description: 'ผลสำรวจคุณธรรม 5 มิติ (พอเพียง วินัยรับผิดชอบ สุจริต จิตอาสา กตัญญู) จำแนกรายปี ภูมิภาค เพศ และช่วงวัย'
  },
  {
    pageId: 'policy-1-2',
    pageTitle: 'ทุนชีวิต (Life Capital)',
    category: 'ทุนชีวิต',
    sectionGroup: 'synergy',
    iconName: 'HeartHandshake',
    relatedTableNames: [
      'mdc_lifecapital_national_overview',
      'mdc_lifecapital_regional_breakdown',
      'mdc_lifecapital_regional_trends',
      'mdc_lifecapital_gender_breakdown',
      'mdc_lifecapital_age_breakdown'
    ],
    description: 'ข้อมูลทุนชีวิต 4+1 พลังของเด็ก เยาวชน และครอบครัว จำแนกรายปี ภูมิภาค เพศ และช่วงวัย'
  },
  {
    pageId: 'policy-national',
    pageTitle: 'จังหวัดคุณธรรม & ข้อมูลภายนอกเชิงพื้นที่',
    category: 'เชิงพื้นที่ 77 จังหวัด',
    sectionGroup: 'synergy',
    iconName: 'MapPin',
    relatedTableNames: [
      'mdc_moral_regional_breakdown',
      'ext_vulnerable_households',
      'ext_elderly_health_depression',
      'ext_elderly_welfare_allowance',
      'ext_elderly_living_arrangements',
      'ext_demographics_age_gender'
    ],
    description: 'ข้อมูลเชิงพื้นที่ 77 จังหวัด เปรียบเทียบดัชนีคุณธรรมกับข้อมูลเปราะบาง ผู้สูงอายุ และโครงสร้างประชากร'
  },
  {
    pageId: 'policy-moral-lecturers',
    pageTitle: 'วิทยากรคุณธรรม',
    category: 'ทำเนียบบุคลากร',
    sectionGroup: 'synergy',
    iconName: 'GraduationCap',
    relatedTableNames: [
      'moral_lecturers_directory',
      'moral_lecturers_provinces',
      'moral_lecturers_summary'
    ],
    description: 'ทำเนียบวิทยากรและโค้ชคุณธรรม 5,346 คน ครอบคลุม 76 จังหวัดทั่วประเทศ'
  },
  {
    pageId: 'policy-moral-credit',
    pageTitle: 'Moral Credit (เครดิตคุณธรรม)',
    category: 'ชุมชนและสังคม',
    sectionGroup: 'synergy',
    iconName: 'Coins',
    relatedTableNames: [
      'moral_credit_members',
      'moral_credit_raw_deeds',
      'moral_credit_top_deeds',
      'moral_credit_agencies',
      'moral_credit_provinces'
    ],
    description: 'บันทึกคะแนนสะสมความดี ธุรกรรมความดี พฤติกรรมยอดนิยม และสรุปรายหน่วยงาน/จังหวัด'
  },
  {
    pageId: 'pilot-dashboard',
    pageTitle: 'กิจกรรมนำร่อง 4 ภูมิภาค',
    category: 'กิจกรรมเชิงลึก',
    sectionGroup: 'activity',
    iconName: 'Activity',
    relatedTableNames: [
      'pilot_agency_registrations',
      'pilot_coffee_groups',
      'pilot_hackathon_projects',
      'pilot_lessons_and_policies',
      'pilot_hackathon_criteria',
      'pilot_ai_config'
    ],
    description: 'ลงทะเบียนผู้ร่วมกิจกรรม 3 ระดับ กลุ่มกาแฟระดมสมอง ถอดบทเรียน 4 จังหวัด และตั้งค่า AI Key Pool'
  },
  {
    pageId: 'pilot-vote',
    pageTitle: 'โหวตโครงการคุณธรรม (Hackathon)',
    category: 'การตัดสินและโหวต',
    sectionGroup: 'activity',
    iconName: 'Award',
    relatedTableNames: [
      'pilot_hackathon_projects',
      'pilot_hackathon_criteria',
      'pilot_criteria_selected_virtues',
      'pilot_coffee_groups'
    ],
    description: 'ข้อเสนอโครงการนวัตกรรมคุณธรรม เกณฑ์รูบริกประเมิน AI คุณธรรม 5 มิติ และคะแนนโหวตชุมชน'
  },
  {
    pageId: 'project-tracking',
    pageTitle: 'PMS (ระบบติดตามโครงการ)',
    category: 'การบริหารโครงการ',
    sectionGroup: 'activity',
    iconName: 'FolderKanban',
    relatedTableNames: [
      'task_project',
      'pms_strategic_plans',
      'pms_projects',
      'pms_kpi_registry',
      'pms_decision_actions',
      'pms_meeting_reports'
    ],
    description: 'ระบบบริหารยุทธศาสตร์ โครงการ ตัวชี้วัด KPI ข้อสั่งการ รายงานการประชุม (SQLite PMS) และภารกิจงานย่อย (PostgreSQL)'
  }
];

// ----------------------------------------------------------------------------
// 2. Default Central Dataset Pool Items (ชุดข้อมูลใน Pool กลาง)
// ----------------------------------------------------------------------------
const DEFAULT_CENTRAL_DATASETS: DatasetPoolItem[] = [
  // DuckDB Core Moral
  {
    id: 'mdc_moral_national_overview',
    name: 'ภาพรวมคุณธรรม 5 มิติระดับประเทศ (2565–2568)',
    category: 'คุณธรรมหลัก',
    sourceType: 'DuckDB',
    sourceAgency: 'ศูนย์คุณธรรม (องค์การมหาชน)',
    rowCount: 4,
    columnCount: 8,
    linkedPageIds: ['moral-analysis', 'policy-1-1'],
    description: 'คะแนนเฉลี่ยคุณธรรม 5 มิติระดับประเทศ จำแนกตามปี พ.ศ. 2565–2568 (33,032 ผู้ประเมิน)',
    lastUpdated: '2026-11-01'
  },
  {
    id: 'mdc_moral_regional_breakdown',
    name: 'คุณธรรม 5 มิติจำแนกรายภูมิภาค',
    category: 'คุณธรรมหลัก',
    sourceType: 'DuckDB',
    sourceAgency: 'ศูนย์คุณธรรม (องค์การมหาชน)',
    rowCount: 24,
    columnCount: 9,
    linkedPageIds: ['policy-1-1', 'policy-national'],
    description: 'คะแนนคุณธรรม 5 มิติจำแนกตามภูมิภาค กทม. กลาง เหนือ อีสาน ใต้',
    lastUpdated: '2026-11-01'
  },
  {
    id: 'mdc_moral_regional_trends',
    name: 'แนวโน้มการเปลี่ยนแปลงคุณธรรมรายภูมิภาค',
    category: 'คุณธรรมหลัก',
    sourceType: 'DuckDB',
    sourceAgency: 'ศูนย์คุณธรรม (องค์การมหาชน)',
    rowCount: 24,
    columnCount: 8,
    linkedPageIds: ['policy-1-1', 'policy-national'],
    description: 'การเติบโตและแนวโน้มค่าดัชนีคุณธรรมรายภูมิภาค',
    lastUpdated: '2026-11-01'
  },
  {
    id: 'mdc_moral_demographics',
    name: 'คุณธรรมจำแนกตามประชากรศาสตร์ (เพศ/วัย/การศึกษา)',
    category: 'คุณธรรมหลัก',
    sourceType: 'DuckDB',
    sourceAgency: 'ศูนย์คุณธรรม (องค์การมหาชน)',
    rowCount: 48,
    columnCount: 11,
    linkedPageIds: ['policy-1-1'],
    description: 'ผลสำรวจคุณธรรมจำแนกกลุ่มอายุ ระดับการศึกษา และอาชีพ',
    lastUpdated: '2026-11-01'
  },
  {
    id: 'mdc_moral_survey_samples',
    name: 'กลุ่มตัวอย่างผลสำรวจคุณธรรมรายบุคคล (Microdata)',
    category: 'คุณธรรมหลัก',
    sourceType: 'DuckDB',
    sourceAgency: 'ศูนย์คุณธรรม (องค์การมหาชน)',
    rowCount: 100,
    columnCount: 14,
    linkedPageIds: ['policy-1-1'],
    description: 'ตัวอย่างชุดข้อมูลสำรวจระดับบุคคล สุ่มตัวอย่าง 33,032 ตัวแทนทั่วประเทศ',
    lastUpdated: '2026-11-01'
  },
  // DuckDB Life Capital
  {
    id: 'mdc_lifecapital_national_overview',
    name: 'ภาพรวมทุนชีวิต 5 พลังระดับประเทศ',
    category: 'ทุนชีวิต',
    sourceType: 'DuckDB',
    sourceAgency: 'ศูนย์คุณธรรม (องค์การมหาชน)',
    rowCount: 4,
    columnCount: 8,
    linkedPageIds: ['moral-analysis', 'policy-1-2'],
    description: 'พลังตนเอง พลังครอบครัว พลังสร้างปัญญา พลังเพื่อนและกิจกรรม พลังชุมชน',
    lastUpdated: '2026-11-01'
  },
  {
    id: 'mdc_lifecapital_regional_breakdown',
    name: 'ทุนชีวิตจำแนกรายภูมิภาค',
    category: 'ทุนชีวิต',
    sourceType: 'DuckDB',
    sourceAgency: 'ศูนย์คุณธรรม (องค์การมหาชน)',
    rowCount: 24,
    columnCount: 9,
    linkedPageIds: ['policy-1-2'],
    description: 'การกระจายตัวของทุนชีวิตในเด็กและเยาวชนรายภาค',
    lastUpdated: '2026-11-01'
  },
  {
    id: 'mdc_lifecapital_assets_breakdown',
    name: 'องค์ประกอบและมิติย่อยของทุนชีวิต',
    category: 'ทุนชีวิต',
    sourceType: 'DuckDB',
    sourceAgency: 'ศูนย์คุณธรรม (องค์การมหาชน)',
    rowCount: 30,
    columnCount: 10,
    linkedPageIds: ['policy-1-2'],
    description: 'ตัวชี้วัดย่อยแต่ละด้าน เช่น ความภาคภูมิใจ การอบรมเลี้ยงดู',
    lastUpdated: '2026-11-01'
  },
  {
    id: 'mdc_lifecapital_survey_samples',
    name: 'ตัวอย่างสำรวจทุนชีวิตระดับเยาวชน',
    category: 'ทุนชีวิต',
    sourceType: 'DuckDB',
    sourceAgency: 'ศูนย์คุณธรรม (องค์การมหาชน)',
    rowCount: 100,
    columnCount: 12,
    linkedPageIds: ['policy-1-2'],
    description: 'ข้อมูลรายบุคคลของเยาวชนผู้ตอบแบบสำรวจทุนชีวิต',
    lastUpdated: '2026-11-01'
  },
  // External Synergy Datasets
  {
    id: 'ext_traffic_fatalities',
    name: 'สถิติอุบัติเหตุจราจรและการสวมหมวกนิรภัย',
    category: 'วินัยรับผิดชอบ',
    sourceType: 'DuckDB',
    sourceAgency: 'กรมควบคุมโรค / สำนักงานตำรวจแห่งชาติ',
    rowCount: 77,
    columnCount: 8,
    linkedPageIds: ['moral-analysis', 'policy-1-1'],
    description: 'ข้อมูลผู้เสียชีวิตจากอุบัติเหตุทางถนนต่อแสนประชากร และอัตราสวมหมวกนิรภัย',
    lastUpdated: '2026-10-15'
  },
  {
    id: 'ext_corruption_cpi',
    name: 'ดัชนีการรับรู้การทุจริต (CPI) & คดี ป.ป.ช.',
    category: 'สุจริต',
    sourceType: 'DuckDB',
    sourceAgency: 'สำนักงาน ป.ป.ช. / องค์กรเพื่อความโปร่งใสนานาชาติ',
    rowCount: 77,
    columnCount: 7,
    linkedPageIds: ['moral-analysis', 'policy-1-1'],
    description: 'การประเมิน ITA รายจังหวัดและข้อร้องเรียนคดีทุจริต',
    lastUpdated: '2026-10-10'
  },
  {
    id: 'ext_volunteer_stats',
    name: 'สถิติการบริจาคและกิจกรรมจิตอาสาเพื่อสังคม',
    category: 'จิตอาสา',
    sourceType: 'DuckDB',
    sourceAgency: 'สำนักงานสถิติแห่งชาติ / ศูนย์ส่งเสริมจิตอาสา',
    rowCount: 77,
    columnCount: 8,
    linkedPageIds: ['moral-analysis', 'policy-1-1'],
    description: 'ชั่วโมงจิตอาสาเฉลี่ยต่อปี และสัดส่วนประชากรที่ร่วมกิจกรรมสาธารณะประโยชน์',
    lastUpdated: '2026-10-20'
  },
  {
    id: 'ext_family_violence',
    name: 'สถิติความอบอุ่นในครอบครัวและการดูแลผู้สูงอายุ',
    category: 'กตัญญู',
    sourceType: 'DuckDB',
    sourceAgency: 'กระทรวงการพัฒนาสังคมและความมั่นคงของมนุษย์ (พม.)',
    rowCount: 77,
    columnCount: 7,
    linkedPageIds: ['policy-1-1', 'policy-1-2'],
    description: 'อัตราการอยู่ร่วมกันของคนต่างรุ่นและความสุขในครอบครัว',
    lastUpdated: '2026-10-12'
  },
  {
    id: 'ext_environmental_air_pm25',
    name: 'คุณภาพอากาศ PM2.5 และการอนุรักษ์สิ่งแวดล้อม',
    category: 'พอเพียง',
    sourceType: 'DuckDB',
    sourceAgency: 'กรมควบคุมมลพิษ',
    rowCount: 77,
    columnCount: 6,
    linkedPageIds: ['policy-1-1'],
    description: 'จุดความร้อนและสถิติคุณภาพอากาศเฉลี่ยรายจังหวัด',
    lastUpdated: '2026-10-18'
  },
  // SQLite Pilot Hackathon
  {
    id: 'pilot_hackathon_projects',
    name: 'ข้อเสนอโครงการนวัตกรรมคุณธรรม Hackathon',
    category: 'กิจกรรม Hackathon',
    sourceType: 'SQLite',
    sourceAgency: 'ศูนย์คุณธรรม (เครือข่าย 4 ภูมิภาค)',
    rowCount: 38,
    columnCount: 16,
    linkedPageIds: ['pilot-dashboard', 'pilot-vote'],
    description: 'ข้อเสนอโครงการที่ส่งเข้าประกวด เกณฑ์คะแนน AI และสถานะการโหวต',
    lastUpdated: '2026-11-04'
  },
  {
    id: 'pilot_agency_registrations',
    name: 'ข้อมูลการลงทะเบียนผู้ร่วมกิจกรรม 3 ระดับ (pilot_agency_registrations)',
    category: 'กิจกรรม Hackathon',
    sourceType: 'SQLite',
    sourceAgency: 'ศูนย์คุณธรรม',
    rowCount: 59,
    columnCount: 24,
    linkedPageIds: ['pilot-dashboard'],
    description: 'ข้อมูลผู้ลงทะเบียนเข้าร่วมกิจกรรม 3 ระดับ (นโยบาย, ผู้ปฏิบัติการ, ประชาชน) พร้อมตำแหน่ง หน่วยงาน และกลุ่มกาแฟ (ขั้นตอนที่ 1/5)',
    lastUpdated: '2026-11-19'
  },
  {
    id: 'pilot_lessons_and_policies',
    name: 'การถอดบทเรียนและข้อเสนอเชิงนโยบาย',
    category: 'กิจกรรม Hackathon',
    sourceType: 'SQLite',
    sourceAgency: 'ศูนย์คุณธรรม',
    rowCount: 4,
    columnCount: 14,
    linkedPageIds: ['moral-analysis', 'pilot-dashboard'],
    description: 'บทเรียนความสำเร็จจากการจัดกิจกรรมนำร่อง 4 จังหวัด และการยกร่างนโยบาย',
    lastUpdated: '2026-11-04'
  },
  {
    id: 'pilot_hackathon_criteria',
    name: 'เกณฑ์การประเมินและทักษะ Agent คุณธรรม',
    category: 'กิจกรรม Hackathon',
    sourceType: 'SQLite',
    sourceAgency: 'ศูนย์คุณธรรม',
    rowCount: 4,
    columnCount: 9,
    linkedPageIds: ['pilot-dashboard', 'pilot-vote'],
    description: 'Rubric การประเมินโครงการ และ System Prompt ของ AI Evaluator',
    lastUpdated: '2026-11-03'
  },
  {
    id: 'pilot_community_votes',
    name: 'ผลการลงคะแนนและโหวตของชุมชน',
    category: 'การตัดสินและโหวต',
    sourceType: 'SQLite',
    sourceAgency: 'ระบบโหวตศูนย์คุณธรรม',
    rowCount: 42,
    columnCount: 8,
    linkedPageIds: ['pilot-vote'],
    description: 'คะแนนโหวตรายโครงการจากภาคประชาชนและคณะกรรมการ',
    lastUpdated: '2026-11-04'
  },
  // SQLite PMS
  {
    id: 'task_project',
    name: 'งานย่อยและกิจกรรมภายใต้โครงการ (PMS Tasks)',
    category: 'PMS',
    sourceType: 'SQLite',
    sourceAgency: 'กลุ่มงานยุทธศาสตร์และแผนงาน ศูนย์คุณธรรม',
    rowCount: 28,
    columnCount: 15,
    linkedPageIds: ['project-tracking'],
    description: 'รายการงานย่อย ผู้รับผิดชอบ งบประมาณ และสถานะความคืบหน้า',
    lastUpdated: '2026-11-02'
  },
  {
    id: 'pms_strategic_plans',
    name: 'แผนยุทธศาสตร์และเป้าประสงค์หลัก',
    category: 'PMS',
    sourceType: 'SQLite',
    sourceAgency: 'ศูนย์คุณธรรม',
    rowCount: 5,
    columnCount: 9,
    linkedPageIds: ['project-tracking'],
    description: 'ยุทธศาสตร์ศูนย์คุณธรรม 4 ยุทธศาสตร์หลักและตัวชี้วัดความสำเร็จ',
    lastUpdated: '2026-10-01'
  },
  // Moral Lecturers & Credit
  {
    id: 'moral_lecturers_directory',
    name: 'ทำเนียบวิทยากรและผู้เชี่ยวชาญด้านคุณธรรม',
    category: 'วิทยากรคุณธรรม',
    sourceType: 'DuckDB',
    sourceAgency: 'ศูนย์คุณธรรม',
    rowCount: 120,
    columnCount: 11,
    linkedPageIds: ['policy-moral-lecturers'],
    description: 'รายชื่อ ความเชี่ยวชาญ สังกัด และเบอร์ติดต่อของวิทยากรทั่วประเทศ',
    lastUpdated: '2026-10-25'
  },
  {
    id: 'moral_credit_members',
    name: 'สมาชิกและบัญชีเครดิตความดี (Moral Credit)',
    category: 'เครดิตคุณธรรม',
    sourceType: 'SQLite',
    sourceAgency: 'ศูนย์คุณธรรม',
    rowCount: 85,
    columnCount: 10,
    linkedPageIds: ['policy-moral-credit'],
    description: 'บัญชีสะสมคะแนนความดีและประวัติการทำกิจกรรมเพื่อสาธารณะ',
    lastUpdated: '2026-11-01'
  }
];

// ----------------------------------------------------------------------------
// 3. Central Dataset Pool Functions (CRUD & Persistence)
// ----------------------------------------------------------------------------
export function getCentralPoolDatasets(): DatasetPoolItem[] {
  if (typeof window === 'undefined') return DEFAULT_CENTRAL_DATASETS;

  try {
    const raw = localStorage.getItem(STORAGE_POOL_KEY);
    const customDatasets: DatasetPoolItem[] = raw ? JSON.parse(raw) : [];

    // Map custom links
    const linksRaw = localStorage.getItem(STORAGE_LINKS_KEY);
    const customLinks: Record<string, string[]> = linksRaw ? JSON.parse(linksRaw) : {};

    // Merge default and custom
    const baseList = [...DEFAULT_CENTRAL_DATASETS];

    // Apply custom links to existing datasets
    const merged = baseList.map((item) => {
      if (customLinks[item.id]) {
        return { ...item, linkedPageIds: Array.from(new Set([...item.linkedPageIds, ...customLinks[item.id]])) };
      }
      return item;
    });

    // Add new custom datasets
    customDatasets.forEach((custom) => {
      const existingIdx = merged.findIndex((m) => m.id === custom.id);
      if (existingIdx >= 0) {
        merged[existingIdx] = { ...merged[existingIdx], ...custom };
      } else {
        merged.push(custom);
      }
    });

    return merged;
  } catch (err) {
    console.warn('Failed to load central pool from localStorage:', err);
    return DEFAULT_CENTRAL_DATASETS;
  }
}

export function addDatasetToCentralPool(
  item: Omit<DatasetPoolItem, 'rowCount' | 'columnCount' | 'lastUpdated'> & {
    rowCount?: number;
    columnCount?: number;
    sampleRows?: any[];
  }
): DatasetPoolItem {
  const current = getCentralPoolDatasets();
  const now = new Date().toISOString().split('T')[0];

  const newItem: DatasetPoolItem = {
    id: (item.id || `custom_dataset_${Date.now()}`).trim().replace(/\s+/g, '_').toLowerCase(),
    name: item.name.trim(),
    category: item.category || 'ทั่วไป',
    sourceType: item.sourceType || 'CSV/Excel',
    sourceAgency: item.sourceAgency || 'ศูนย์คุณธรรม (นำเข้าข้อมูลเพิ่มเติม)',
    rowCount: item.rowCount || (item.sampleRows ? item.sampleRows.length : 10),
    columnCount: item.columnCount || (item.columns ? item.columns.length : 5),
    columns: item.columns || [
      { name: 'id', type: 'VARCHAR' },
      { name: 'name', type: 'VARCHAR' },
      { name: 'value', type: 'DOUBLE' },
      { name: 'created_at', type: 'DATE' }
    ],
    linkedPageIds: item.linkedPageIds || [],
    description: item.description || 'ชุดข้อมูลที่เพิ่มเข้าสู่ Pool กลาง',
    lastUpdated: now,
    isCustomAdded: true
  };

  try {
    const raw = localStorage.getItem(STORAGE_POOL_KEY);
    const customDatasets: DatasetPoolItem[] = raw ? JSON.parse(raw) : [];
    const filtered = customDatasets.filter((d) => d.id !== newItem.id);
    filtered.push(newItem);
    localStorage.setItem(STORAGE_POOL_KEY, JSON.stringify(filtered));

    window.dispatchEvent(new CustomEvent(POOL_CHANGE_EVENT, { detail: newItem }));
  } catch (err) {
    console.error('Error saving custom dataset to pool:', err);
  }

  return newItem;
}

export function linkDatasetToPage(pageId: string, datasetId: string): void {
  try {
    const linksRaw = localStorage.getItem(STORAGE_LINKS_KEY);
    const customLinks: Record<string, string[]> = linksRaw ? JSON.parse(linksRaw) : {};

    if (!customLinks[datasetId]) {
      customLinks[datasetId] = [];
    }
    if (!customLinks[datasetId].includes(pageId)) {
      customLinks[datasetId].push(pageId);
    }

    localStorage.setItem(STORAGE_LINKS_KEY, JSON.stringify(customLinks));
    window.dispatchEvent(new CustomEvent(POOL_CHANGE_EVENT));
  } catch (err) {
    console.error('Error linking dataset to page:', err);
  }
}

export function unlinkDatasetFromPage(pageId: string, datasetId: string): void {
  try {
    const linksRaw = localStorage.getItem(STORAGE_LINKS_KEY);
    const customLinks: Record<string, string[]> = linksRaw ? JSON.parse(linksRaw) : {};

    if (customLinks[datasetId]) {
      customLinks[datasetId] = customLinks[datasetId].filter((id) => id !== pageId);
      localStorage.setItem(STORAGE_LINKS_KEY, JSON.stringify(customLinks));
      window.dispatchEvent(new CustomEvent(POOL_CHANGE_EVENT));
    }
  } catch (err) {
    console.error('Error unlinking dataset from page:', err);
  }
}

export function onCentralPoolChange(callback: () => void): () => void {
  const handler = () => callback();
  window.addEventListener(POOL_CHANGE_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(POOL_CHANGE_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}

export type DatabaseEngineType = 'PostgreSQL' | 'DuckDB' | 'SQLite';

const PMS_SQLITE_TABLE_SET = new Set([
  'pms_strategic_plans',
  'pms_projects',
  'pms_kpi_registry',
  'pms_decision_actions',
  'pms_meeting_reports'
]);

const POSTGRES_CORE_TABLE_SET = new Set([
  'central_dataset_pool',
  'api_sync_schedules',
  'dataset_transformation_logs',
  'synergy_dimensions',
  'synergy_initiatives_registry',
  'mdc_core_topics',
  'external_partner_agencies',
  'generated_topic_dashboards',
  'generated_synergy_dashboards',
  'saved_reports',
  'agency_api_keys',
  'admin_notification_settings',
  'task_project'
]);

export function getTableDatabaseEngine(tableName: string): DatabaseEngineType {
  // 1. Exclusive SQLite PMS subsystem tables
  if (PMS_SQLITE_TABLE_SET.has(tableName) || tableName.startsWith('pms_')) {
    return 'SQLite';
  }
  // 2. PostgreSQL 16 (DB-MDC): Platform core, Synergy registry, Reports, Agency API, Workshop/Hackathon, Task Project, and dynamic api_* tables
  if (
    POSTGRES_CORE_TABLE_SET.has(tableName) ||
    tableName.startsWith('pilot_') ||
    tableName.startsWith('api_')
  ) {
    return 'PostgreSQL';
  }
  // 3. Analytical DuckDB & In-Memory Master Datasets
  if (
    tableName.startsWith('mdc_moral_') ||
    tableName.startsWith('mdc_lifecapital_') ||
    tableName.startsWith('mdc_ai_') ||
    tableName.startsWith('ext_') ||
    tableName.startsWith('moral_lecturers_') ||
    tableName.startsWith('moral_credit_')
  ) {
    return 'DuckDB';
  }
  return 'PostgreSQL';
}

export interface LiveDatabaseTableInfo {
  name: string;
  engine: DatabaseEngineType;
  subCategory: 'postgres_core' | 'postgres_api_dynamic' | 'sqlite_pms' | 'duckdb' | 'master_dataset';
  dbName: string;
  rowCount: number;
  columnCount: number;
  columns: string[];
  displayName: string;
  description: string;
  linkedPageIds: string[];
}

export interface LiveDatabaseInventory {
  tables: LiveDatabaseTableInfo[];
  counts: {
    total: number;
    postgresCore: number;
    postgresDynamicApi: number;
    sqlitePms: number;
    duckdb: number;
    masterDataset: number;
  };
  fetchedAt: string;
  dbPath: string;
}

export const DATABASE_TABLE_DESCRIPTIONS: Record<string, { displayName: string; description: string }> = {
  central_dataset_pool: { displayName: 'คลังชุดข้อมูลกลาง (Central Pool)', description: 'ชุดข้อมูลศูนย์คุณธรรม & ภายนอกทั้งหมด พร้อม Raw/Cleansed Data และ Quality Profile' },
  api_sync_schedules: { displayName: 'รอบเวลาดึงข้อมูล API อัตโนมัติ', description: 'ตารางตั้งเวลา Sync API (Daily/Weekly/Calendar), Schema PostgreSQL และ Cursor' },
  dataset_transformation_logs: { displayName: 'ประวัติการ Clean 6 ขั้นตอน & API Sync', description: 'Audit Log การเตรียมข้อมูลและการซิงก์ข้อมูลของแต่ละชุดข้อมูล' },
  synergy_dimensions: { displayName: 'หัวข้อหลัก Synergy (Custom Dimensions)', description: 'หัวข้อหลักมิติ Synergy ที่ผู้ดูแลสร้างเพิ่มสำหรับจัดกลุ่มหัวข้อย่อย' },
  synergy_initiatives_registry: { displayName: 'ทะเบียนหัวข้อย่อยการจับคู่ Synergy', description: 'รายการจับคู่ชุดข้อมูลศูนย์คุณธรรม x ข้อมูลภายนอก ในแต่ละมิติ Synergy' },
  mdc_core_topics: { displayName: 'หัวข้อข้อมูลศูนย์คุณธรรม (MDC Topics)', description: 'หมวดหัวข้อข้อมูลภายในศูนย์คุณธรรมที่ผู้ดูแลเพิ่มใหม่' },
  external_partner_agencies: { displayName: 'ทำเนียบหน่วยงานภายนอกเจ้าของข้อมูล', description: 'รายชื่อหน่วยงานพันธมิตร เว็บไซต์ และคำอธิบายสำหรับจัดหมวดหมู่ชุดข้อมูลภายนอก' },
  generated_topic_dashboards: { displayName: 'แดชบอร์ดภาพรวมรายหัวข้อ (AI)', description: 'แดชบอร์ดภาพรวมที่ AI สร้างและบันทึกไว้ประจำแต่ละหัวข้อข้อมูล' },
  generated_synergy_dashboards: { displayName: 'แดชบอร์ดวิเคราะห์ Synergy (AI)', description: 'ผลวิเคราะห์ Correlation และกราฟ Synergy ที่สร้างและเผยแพร่แล้ว' },
  saved_reports: { displayName: 'รายงานผู้บริหาร (Report Studio)', description: 'รายงาน Policy Brief / Presentation Slide ที่สร้างและบันทึกจาก Report Studio' },
  agency_api_keys: { displayName: 'คีย์และสิทธิ์ Open REST API หน่วยงาน', description: 'X-API-Key และสิทธิ์เข้าถึง Open REST API สำหรับหน่วยงานภายนอก (เช่น วัฒนธรรมจังหวัดเชียงราย)' },
  admin_notification_settings: { displayName: 'การตั้งค่าการแจ้งเตือนผู้ดูแลระบบ', description: 'ตั้งค่า Email / LINE Notify เมื่อระบบ API Sync ทำงานหรือพบข้อผิดพลาด' },
  pilot_agency_registrations: { displayName: 'ลงทะเบียนผู้ร่วมกิจกรรม 3 ระดับ', description: 'ข้อมูลผู้เข้าร่วมเวิร์กช็อป 4 ภูมิภาค พร้อมหน่วยงาน ระดับ และกลุ่มกาแฟ' },
  pilot_coffee_groups: { displayName: 'กลุ่มกาแฟระดมสมอง (Coffee Groups)', description: 'รายชื่อกลุ่มกาแฟในกิจกรรม Hackathon 4 ภูมิภาค' },
  pilot_hackathon_projects: { displayName: 'ข้อเสนอโครงการ Hackathon & โหวต', description: 'ข้อเสนอโครงการ คะแนนประเมิน AI และผลโหวตชุมชน' },
  pilot_hackathon_criteria: { displayName: 'เกณฑ์การประเมิน Hackathon', description: 'รูบริกคะแนน 4 มิติ และ Prompt ของ AI Evaluator' },
  pilot_criteria_selected_virtues: { displayName: 'คุณธรรม 5 มิติในเกณฑ์ประเมิน', description: 'คุณธรรมเป้าหมายที่เปิดใช้ในการประเมินโครงการ Hackathon' },
  pilot_lessons_and_policies: { displayName: 'ถอดบทเรียนและข้อเสนอเชิงนโยบาย', description: 'บทเรียนความสำเร็จและข้อเสนอเชิงนโยบายจาก 4 จังหวัดนำร่อง' },
  pilot_ai_config: { displayName: 'การตั้งค่า AI & OpenRouter Key Pool', description: 'โมเดล LLM และพารามิเตอร์ AI ของระบบ' },
  task_project: { displayName: 'ภารกิจและงานย่อยโครงการ (PMS Tasks)', description: 'รายการภารกิจงานย่อย 54 รายการ ผู้รับผิดชอบ และความคืบหน้า (PostgreSQL DB-MDC)' },
  pms_strategic_plans: { displayName: 'แผนยุทธศาสตร์ (PMS Plans)', description: 'แผนยุทธศาสตร์ 5 ปี และเป้าประสงค์หลักของศูนย์คุณธรรม (SQLite PMS)' },
  pms_projects: { displayName: 'ทะเบียนโครงการยุทธศาสตร์ (PMS Projects)', description: 'โครงการ งบประมาณจัดสรร พื้นที่ และความคืบหน้าภาพรวม (SQLite PMS)' },
  pms_kpi_registry: { displayName: 'ทะเบียนตัวชี้วัด (PMS KPI Registry)', description: 'ตัวชี้วัดความสำเร็จ ค่าเป้าหมาย และผลการดำเนินงาน (SQLite PMS)' },
  pms_decision_actions: { displayName: 'ข้อสั่งการและการติดตามมติ (PMS Actions)', description: 'บันทึกข้อสั่งการจากการประชุมผู้บริหาร (SQLite PMS)' },
  pms_meeting_reports: { displayName: 'รายงานการประชุมผู้บริหาร (PMS Reports)', description: 'รายงานสรุปการประชุม ปัญหาอุปสรรค และแนวทางแก้ไข (SQLite PMS)' }
};

export async function fetchLiveDatabaseInventory(): Promise<LiveDatabaseInventory> {
  const byName = new Map<string, LiveDatabaseTableInfo>();
  const getLinkedPages = (tblName: string): string[] => {
    const matched = MASTER_PAGES_REGISTRY.filter((p) => p.relatedTableNames.includes(tblName)).map((p) => p.pageId);
    if (matched.length > 0) return matched;
    if (tblName.startsWith('api_')) return ['datasets'];
    return [];
  };

  let dbPath = 'PostgreSQL 16 (DB-MDC) + SQLite (PMS) + DuckDB';

  // 1. Live PostgreSQL 16 (DB-MDC) + SQLite (PMS) tables from server
  try {
    const res = await fetch('/api/pilot-postgres/tables', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (data?.dbPath) dbPath = `${data.dbPath} + DuckDB`;
      if (Array.isArray(data?.tables)) {
        for (const t of data.tables) {
          const name = String(t.name || '').trim();
          if (!name) continue;
          const isSqlite = t.engine === 'SQLite' || t.dbType === 'sqlite' || PMS_SQLITE_TABLE_SET.has(name);
          const isDynamicApi = !isSqlite && name.startsWith('api_') && name !== 'api_sync_schedules';
          const meta = DATABASE_TABLE_DESCRIPTIONS[name];
          byName.set(name, {
            name,
            engine: isSqlite ? 'SQLite' : 'PostgreSQL',
            subCategory: isSqlite ? 'sqlite_pms' : isDynamicApi ? 'postgres_api_dynamic' : 'postgres_core',
            dbName: isSqlite ? 'PMS SQLite' : 'PostgreSQL 16 (DB-MDC)',
            rowCount: Number(t.rowCount || 0),
            columnCount: Number(t.columnCount || (Array.isArray(t.columns) ? t.columns.length : 0)),
            columns: Array.isArray(t.columns) ? t.columns : [],
            displayName: meta?.displayName || (isDynamicApi ? `ตารางข้อมูล API Dynamic (${name})` : name),
            description: meta?.description || (isDynamicApi ? 'ตารางข้อมูลจริงที่สร้างอัตโนมัติโดยระบบ API Service Scheduler ใน PostgreSQL (DB-MDC)' : `ตารางในฐานข้อมูล ${isSqlite ? 'SQLite (PMS)' : 'PostgreSQL 16 (DB-MDC)'}`),
            linkedPageIds: getLinkedPages(name)
          });
        }
      }
    }
  } catch (err) {
    console.warn('fetchLiveDatabaseInventory postgres/sqlite fetch error:', err);
  }

  // 2. Live DuckDB Analytical tables
  try {
    const res = await fetch('/api/duckdb/tables', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.tables)) {
        for (const t of data.tables) {
          const name = String(t.tableName || t.name || '').trim();
          if (!name || byName.has(name)) continue;
          const meta = ALL_DUCKDB_TABLES_META.find((m) => m.tableName === name);
          const cols = Array.isArray(t.columns)
            ? t.columns.map((c: any) => (typeof c === 'string' ? c : c.name))
            : [];
          byName.set(name, {
            name,
            engine: 'DuckDB',
            subCategory: 'duckdb',
            dbName: 'DuckDB Analytical',
            rowCount: Number(t.rowCount ?? meta?.rowCount ?? 0),
            columnCount: cols.length || Number(t.columnCount || 0),
            columns: cols,
            displayName: meta?.displayName || t.displayName || name,
            description: meta?.description || t.description || 'ชุดข้อมูลวิเคราะห์เชิงสถิติ DuckDB',
            linkedPageIds: getLinkedPages(name)
          });
        }
      }
    }
  } catch (err) {
    console.warn('fetchLiveDatabaseInventory duckdb fetch error:', err);
  }

  // Fallback for DuckDB metadata if endpoint unavailable
  for (const m of ALL_DUCKDB_TABLES_META) {
    if (!byName.has(m.tableName)) {
      byName.set(m.tableName, {
        name: m.tableName,
        engine: 'DuckDB',
        subCategory: 'duckdb',
        dbName: 'DuckDB Analytical',
        rowCount: m.rowCount || 0,
        columnCount: m.columns?.length || 0,
        columns: m.columns?.map((c) => c.name) || [],
        displayName: m.displayName,
        description: m.description,
        linkedPageIds: getLinkedPages(m.tableName)
      });
    }
  }

  // 3. In-Memory Master Datasets (Moral Credit + Moral Lecturers)
  try {
    const legacy = await fetchSqliteDbTables();
    for (const t of legacy.tables || []) {
      if (t.sourceType !== 'dataset' || byName.has(t.name)) continue;
      byName.set(t.name, {
        name: t.name,
        engine: 'DuckDB',
        subCategory: 'master_dataset',
        dbName: 'Master Dataset (MDC)',
        rowCount: Number(t.rowCount || 0),
        columnCount: Number(t.columnCount || t.columns?.length || 0),
        columns: t.columns || [],
        displayName: t.displayName || t.name,
        description: t.description || 'ชุดข้อมูลมาตรฐานศูนย์คุณธรรม',
        linkedPageIds: getLinkedPages(t.name)
      });
    }
  } catch {}

  const tables = Array.from(byName.values());
  return {
    tables,
    counts: {
      total: tables.length,
      postgresCore: tables.filter((t) => t.subCategory === 'postgres_core').length,
      postgresDynamicApi: tables.filter((t) => t.subCategory === 'postgres_api_dynamic').length,
      sqlitePms: tables.filter((t) => t.subCategory === 'sqlite_pms').length,
      duckdb: tables.filter((t) => t.subCategory === 'duckdb').length,
      masterDataset: tables.filter((t) => t.subCategory === 'master_dataset').length
    },
    fetchedAt: new Date().toISOString(),
    dbPath
  };
}

// ----------------------------------------------------------------------------
// 4. Unified Table Data Fetcher (Handles PostgreSQL, DuckDB, SQLite & In-Memory)
// ----------------------------------------------------------------------------
export interface UnifiedTableDataResult {
  tableName: string;
  sourceType: string;
  engine: DatabaseEngineType;
  columns: DatasetColumn[];
  rows: Record<string, any>[];
  totalRows: number;
  error?: string;
}

export async function fetchUnifiedTableData(tableName: string): Promise<UnifiedTableDataResult> {
  const engine = getTableDatabaseEngine(tableName);

  // 1. Check if DuckDB table (mdc_moral_*, mdc_lifecapital_*, ext_*)
  if (engine === 'DuckDB') {
    const duckMeta = ALL_DUCKDB_TABLES_META.find((m) => m.tableName === tableName);
    if (duckMeta) {
      try {
        const data = await fetchDuckDbTable(tableName);
        if (data && Array.isArray(data.rows)) {
          const cols =
            data.columns && data.columns.length > 0
              ? data.columns
              : data.rows.length > 0
                ? Object.keys(data.rows[0]).map((k) => ({ name: k, type: 'VARCHAR' }))
                : [];
          return {
            tableName,
            sourceType: 'DuckDB',
            engine: 'DuckDB',
            columns: cols,
            rows: data.rows,
            totalRows: data.rows.length
          };
        }
      } catch (err) {
        console.warn(`Error fetching DuckDB table ${tableName}:`, err);
      }
    }
  }

  // 2. Fetch from Master Datasets (moral_credit_*, moral_lecturers_*) or PostgreSQL / SQLite API
  try {
    const sqliteRes = await fetchSqliteTableData(tableName);
    if (sqliteRes && sqliteRes.ok && Array.isArray(sqliteRes.columns) && sqliteRes.columns.length > 0) {
      const isMasterDataset =
        tableName.startsWith('moral_credit_') || tableName.startsWith('moral_lecturers_');
      const isSqlitePms =
        sqliteRes.dbType === 'sqlite' || sqliteRes.engine === 'SQLite' || PMS_SQLITE_TABLE_SET.has(tableName);
      const isPg =
        !isMasterDataset &&
        !isSqlitePms &&
        (sqliteRes.engine === 'PostgreSQL 16' || sqliteRes.dbType === 'postgres' || engine === 'PostgreSQL');
      const rows = Array.isArray(sqliteRes.rows) ? sqliteRes.rows : [];
      return {
        tableName,
        sourceType: isMasterDataset
          ? 'Master Dataset (MDC)'
          : isSqlitePms
            ? 'SQLite (PMS)'
            : isPg
              ? 'PostgreSQL 16 (DB-MDC)'
              : 'SQLite',
        engine: isMasterDataset ? 'DuckDB' : isSqlitePms ? 'SQLite' : isPg ? 'PostgreSQL' : 'SQLite',
        columns: sqliteRes.columns.map((c) => ({ name: c.name, type: c.type })),
        rows,
        totalRows: typeof sqliteRes.rowCount === 'number' ? sqliteRes.rowCount : rows.length
      };
    }

    return {
      tableName,
      sourceType: engine === 'PostgreSQL' ? 'PostgreSQL 16 (DB-MDC)' : engine,
      engine,
      columns: [],
      rows: [],
      totalRows: 0,
      error: sqliteRes?.error || `ไม่พบตารางข้อมูล '${tableName}' ในระบบฐานข้อมูล`
    };
  } catch (err: any) {
    console.warn(`Error fetching DB table ${tableName}:`, err);
    return {
      tableName,
      sourceType: engine === 'PostgreSQL' ? 'PostgreSQL 16 (DB-MDC)' : engine,
      engine,
      columns: [],
      rows: [],
      totalRows: 0,
      error: err?.message || `เกิดข้อผิดพลาดในการโหลดตาราง '${tableName}'`
    };
  }
}
