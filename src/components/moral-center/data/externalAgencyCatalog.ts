import type { DomainId } from './domainSynergyRegistryService';

export interface SynergySubtopicLink {
  domain: DomainId;
  topic: string;
}

export interface ExternalDatasetCatalogMeta {
  primaryAgency: string;
  agencyShort: string;
  agencyWebsite: string;
  synergyDomains: string[];
  synergySubtopics: SynergySubtopicLink[];
}

export const SYNERGY_DOMAIN_META: Record<
  DomainId,
  { label: string; shortLabel: string; icon: string; color: string; bg: string; border: string }
> = {
  'moral-index': {
    label: 'ดัชนีคุณธรรม',
    shortLabel: 'ดัชนีคุณธรรม',
    icon: '⚖️',
    color: '#0369a1',
    bg: '#e0f2fe',
    border: '#bae6fd'
  },
  'life-capital': {
    label: 'ทุนชีวิต',
    shortLabel: 'ทุนชีวิต',
    icon: '🌱',
    color: '#6d28d9',
    bg: '#ede9fe',
    border: '#ddd6fe'
  },
  'moral-credit': {
    label: 'Moral Credit',
    shortLabel: 'Moral Credit',
    icon: '💳',
    color: '#b45309',
    bg: '#fef3c7',
    border: '#fde68a'
  },
  'moral-lecturers': {
    label: 'วิทยากรคุณธรรม',
    shortLabel: 'วิทยากรคุณธรรม',
    icon: '🎓',
    color: '#047857',
    bg: '#d1fae5',
    border: '#a7f3d0'
  }
};

/**
 * Canonical Primary Agency & 4-Menu Synergy Sub-topic Registry
 * Covers 100% of external datasets used across:
 *   1. ดัชนีคุณธรรม (Moral Index)
 *   2. ทุนชีวิต (Life Capital)
 *   3. Moral Credit
 *   4. วิทยากรคุณธรรม (Moral Lecturers)
 */
export const EXTERNAL_DATASET_SYNERGY_CATALOG: Record<string, ExternalDatasetCatalogMeta> = {
  // 1. ศูนย์ข้อมูลอุบัติเหตุทางถนน (ThaiRSC) & กรมการขนส่งทางบก (ขบ.)
  ext_traffic_accidents_provincial: {
    primaryAgency: 'ศูนย์ข้อมูลอุบัติเหตุทางถนน (ThaiRSC) และกรมการขนส่งทางบก (ขบ.)',
    agencyShort: 'ThaiRSC / ขบ.',
    agencyWebsite: 'https://www.thairsc.com',
    synergyDomains: ['moral-index', 'life-capital', 'moral-credit', 'moral-lecturers'],
    synergySubtopics: [
      { domain: 'moral-index', topic: 'วินัยรับผิดชอบ × อุบัติเหตุจราจร & หมวกนิรภัย' },
      { domain: 'life-capital', topic: 'พลังเพื่อน × อุบัติเหตุจราจรเยาวชน & 3 ฐาน' },
      { domain: 'life-capital', topic: 'พลังตัวตน × วินัยการขับขี่บนท้องถนน' },
      { domain: 'moral-credit', topic: 'วินัยรับผิดชอบ × คดีอุบัติเหตุจราจร' },
      { domain: 'moral-lecturers', topic: 'วิทยากรวินัย × แผนที่จุดเสี่ยงอุบัติเหตุ' }
    ]
  },
  ext_dlt_helmet_compliance: {
    primaryAgency: 'ศูนย์ข้อมูลอุบัติเหตุทางถนน (ThaiRSC) และกรมการขนส่งทางบก (ขบ.)',
    agencyShort: 'กรมการขนส่งทางบก (ขบ.)',
    agencyWebsite: 'https://www.dlt.go.th',
    synergyDomains: ['moral-credit', 'moral-index', 'life-capital'],
    synergySubtopics: [
      { domain: 'moral-credit', topic: 'วินัยรับผิดชอบ × อัตราการสวมหมวกนิรภัย' },
      { domain: 'moral-index', topic: 'วินัยรับผิดชอบ × มาตรการหมวกนิรภัย 100%' },
      { domain: 'life-capital', topic: 'พลังตัวตน × วินัยสวมหมวกนิรภัย' }
    ]
  },

  // 2. ธนาคารแห่งประเทศไทย (ธปท.)
  ext_bot_financial_literacy: {
    primaryAgency: 'ธนาคารแห่งประเทศไทย (ธปท.)',
    agencyShort: 'ธปท. (BOT)',
    agencyWebsite: 'https://www.bot.or.th',
    synergyDomains: ['moral-index', 'life-capital', 'moral-credit', 'moral-lecturers'],
    synergySubtopics: [
      { domain: 'moral-index', topic: 'วินัยรับผิดชอบ × วินัยการเงิน & หนี้บริโภค' },
      { domain: 'moral-index', topic: 'พอเพียง × หนี้ครัวเรือน & The Knowing-Doing Gap' },
      { domain: 'life-capital', topic: 'พลังที่ทำงาน × วินัยการเงิน & หนี้เสีย NPLs' },
      { domain: 'life-capital', topic: 'พลังสร้างปัญญา & พลังตัวตน × ภูมิคุ้มกันหนี้สิน' },
      { domain: 'moral-credit', topic: 'พอเพียง × หนี้สินเพื่อการบริโภค' },
      { domain: 'moral-lecturers', topic: 'วิทยากรพอเพียง × การปลดหนี้สินครัวเรือน' }
    ]
  },
  ext_household_debt_provincial: {
    primaryAgency: 'ธนาคารแห่งประเทศไทย (ธปท.)',
    agencyShort: 'ธปท. (FI_CB_011)',
    agencyWebsite: 'https://www.bot.or.th',
    synergyDomains: ['moral-credit', 'moral-index', 'moral-lecturers'],
    synergySubtopics: [
      { domain: 'moral-credit', topic: 'พอเพียง × สัดส่วนหนี้สินครัวเรือนต่อ GDP & เงินออม' },
      { domain: 'moral-index', topic: 'พอเพียง × กองทุนชุมชน & NPLs' },
      { domain: 'moral-lecturers', topic: 'วิทยากรพอเพียง × วินัยการเงิน (ธปท./สศช.)' }
    ]
  },

  // 3. สำนักงานสถิติแห่งชาติ (สสช.)
  ext_household_debt_regional: {
    primaryAgency: 'สำนักงานสถิติแห่งชาติ (สสช.)',
    agencyShort: 'สสช. (NSO)',
    agencyWebsite: 'https://www.nso.go.th',
    synergyDomains: ['moral-index', 'life-capital', 'moral-credit'],
    synergySubtopics: [
      { domain: 'moral-index', topic: 'พอเพียง × ธรรมาภิบาลกองทุนชุมชน & การแก้หนี้' },
      { domain: 'life-capital', topic: 'พลังสร้างปัญญา × โครงสร้างหนี้สินครัวเรือน 2565–2568' },
      { domain: 'life-capital', topic: 'พลังตัวตน × วิถีพอเพียง & การปลดหนี้สินครัวเรือน' },
      { domain: 'moral-credit', topic: 'พอเพียง × หนี้สินเพื่อการบริโภค' }
    ]
  },
  ext_volunteer_stats: {
    primaryAgency: 'สำนักงานสถิติแห่งชาติ (สสช.)',
    agencyShort: 'สสช. / สสส. / กยศ.',
    agencyWebsite: 'https://www.nso.go.th',
    synergyDomains: ['moral-index', 'life-capital', 'moral-credit', 'moral-lecturers'],
    synergySubtopics: [
      { domain: 'moral-index', topic: 'จิตอาสา × สถิติการบริจาคและชั่วโมงสาธารณประโยชน์' },
      { domain: 'life-capital', topic: 'พลังกิจกรรม × ชั่วโมงจิตอาสา & การมีส่วนร่วมสังคม' },
      { domain: 'moral-credit', topic: 'ภาพรวม Moral Credit & จิตอาสา' },
      { domain: 'moral-lecturers', topic: 'วิทยากรจิตอาสา × เครือข่ายสาธารณประโยชน์' }
    ]
  },

  // 4. สำนักงานตำรวจแห่งชาติ (สตช.)
  ext_police_crimes: {
    primaryAgency: 'สำนักงานตำรวจแห่งชาติ (สตช.)',
    agencyShort: 'สตช. (RTP)',
    agencyWebsite: 'https://www.royalthaipolice.go.th',
    synergyDomains: ['moral-index', 'life-capital', 'moral-credit', 'moral-lecturers'],
    synergySubtopics: [
      { domain: 'moral-index', topic: 'วินัยรับผิดชอบ × สถิติคดีอาญาและสันติสุข' },
      { domain: 'moral-index', topic: 'สุจริต × อาชญากรรมไซเบอร์ บัญชีม้า & ภัยออนไลน์' },
      { domain: 'life-capital', topic: 'พลังชุมชน × ความปลอดภัยในชีวิต & สถิติคดีอาญา' },
      { domain: 'moral-credit', topic: 'วินัยรับผิดชอบ × ความปลอดภัยและคดีจราจร' },
      { domain: 'moral-lecturers', topic: 'วิทยากรวินัย × คดีอาชญากรรม & สิทธิมนุษยชน' }
    ]
  },
  ext_crime_and_narcotics_provincial: {
    primaryAgency: 'สำนักงานตำรวจแห่งชาติ (สตช.)',
    agencyShort: 'สตช. / กสม.',
    agencyWebsite: 'https://www.royalthaipolice.go.th',
    synergyDomains: ['moral-lecturers', 'life-capital', 'moral-index'],
    synergySubtopics: [
      { domain: 'moral-lecturers', topic: 'วิทยากรวินัย × สตช. & คณะกรรมการสิทธิมนุษยชนฯ (กสม.)' },
      { domain: 'life-capital', topic: 'พลังชุมชน × คดีอาญาและยาเสพติด 77 จังหวัด' },
      { domain: 'moral-index', topic: 'วินัยรับผิดชอบ × สันติสุขชุมชน' }
    ]
  },

  // 5. สำนักงานคณะกรรมการป้องกันและปราบปรามการทุจริตแห่งชาติ (ป.ป.ช.)
  ext_ita_regional_evaluation: {
    primaryAgency: 'สำนักงานคณะกรรมการป้องกันและปราบปรามการทุจริตแห่งชาติ (ป.ป.ช.)',
    agencyShort: 'ป.ป.ช. (ITA)',
    agencyWebsite: 'https://itas.nacc.go.th',
    synergyDomains: ['moral-index', 'life-capital', 'moral-credit', 'moral-lecturers'],
    synergySubtopics: [
      { domain: 'moral-index', topic: 'สุจริต × Institutional Gap (ITA vs สุจริต)' },
      { domain: 'life-capital', topic: 'พลังสร้างปัญญา × ธรรมาภิบาลภาครัฐ (ITA 2568)' },
      { domain: 'life-capital', topic: 'พลังชุมชน × พลเมืองตรวจสอบความโปร่งใส (ITA 2568)' },
      { domain: 'moral-credit', topic: 'สุจริต × คะแนนประเมิน ITA 2568' },
      { domain: 'moral-lecturers', topic: 'วิทยากรสุจริต × ป.ป.ช. & สำนักงาน ก.พ.ร. (ITA)' }
    ]
  },
  ext_corruption_cpi: {
    primaryAgency: 'สำนักงานคณะกรรมการป้องกันและปราบปรามการทุจริตแห่งชาติ (ป.ป.ช.)',
    agencyShort: 'ป.ป.ช. (CPI/ITA)',
    agencyWebsite: 'https://www.nacc.go.th',
    synergyDomains: ['moral-index', 'moral-credit', 'moral-lecturers'],
    synergySubtopics: [
      { domain: 'moral-index', topic: 'สุจริต × ดัชนี CPI และผลประเมิน ITA' },
      { domain: 'moral-credit', topic: 'สุจริต × อัตราการลดข้อร้องเรียนทุจริต' },
      { domain: 'moral-lecturers', topic: 'วิทยากรสุจริต × สถิติคดีทุจริต & ชี้มูลความผิด' }
    ]
  },

  // 6. กระทรวงการพัฒนาสังคมและความมั่นคงของมนุษย์ (พม.) และกรมกิจการผู้สูงอายุ (ผส.)
  ext_vulnerable_households: {
    primaryAgency: 'กระทรวงการพัฒนาสังคมและความมั่นคงของมนุษย์ (พม.) และกรมกิจการผู้สูงอายุ (ผส.)',
    agencyShort: 'กระทรวง พม.',
    agencyWebsite: 'https://www.m-society.go.th',
    synergyDomains: ['moral-index', 'life-capital', 'moral-credit', 'moral-lecturers'],
    synergySubtopics: [
      { domain: 'moral-index', topic: 'พอเพียง × การหลุดพ้นความยากจนข้ามรุ่น' },
      { domain: 'moral-index', topic: 'กตัญญู × สถิติแจ้งเหตุทอดทิ้ง & สายด่วน 1300' },
      { domain: 'life-capital', topic: 'พลังครอบครัว × ครัวเรือนเปราะบางวิกฤต 4 ปี' },
      { domain: 'life-capital', topic: 'พลังชุมชน × โครงข่ายความปลอดภัยทางสังคม' },
      { domain: 'moral-credit', topic: 'พอเพียง × ครัวเรือนเปราะบางวิกฤต ระดับ 3' },
      { domain: 'moral-lecturers', topic: 'วิทยากรพอเพียง & จิตอาสา × พื้นที่เปราะบาง' }
    ]
  },
  ext_elderly_health_depression: {
    primaryAgency: 'กระทรวงการพัฒนาสังคมและความมั่นคงของมนุษย์ (พม.) และกรมกิจการผู้สูงอายุ (ผส.)',
    agencyShort: 'ผส. (พม.) / สธ.',
    agencyWebsite: 'https://www.dop.go.th',
    synergyDomains: ['moral-index', 'life-capital', 'moral-credit'],
    synergySubtopics: [
      { domain: 'moral-index', topic: 'กตัญญู × การดูแลผู้สูงอายุ & ภาวะซึมเศร้า (2Q/9Q)' },
      { domain: 'moral-index', topic: 'จิตอาสา × อาสาสมัครดูแลผู้สูงอายุติดบ้าน/ติดเตียง' },
      { domain: 'life-capital', topic: 'พลังครอบครัว × สุขภาวะจิต & บริบาลผู้สูงอายุพึ่งพิง' },
      { domain: 'moral-credit', topic: 'กตัญญู & จิตอาสา × การดูแลผู้สูงอายุเปราะบางต่อเนื่อง' }
    ]
  },
  ext_family_violence: {
    primaryAgency: 'กระทรวงการพัฒนาสังคมและความมั่นคงของมนุษย์ (พม.) และกรมกิจการผู้สูงอายุ (ผส.)',
    agencyShort: 'พม. (ศรส. 1300)',
    agencyWebsite: 'https://www.m-society.go.th',
    synergyDomains: ['moral-index', 'moral-credit', 'moral-lecturers'],
    synergySubtopics: [
      { domain: 'moral-index', topic: 'กตัญญู × ความอบอุ่นครอบครัว & วิกฤตสายด่วน 1300' },
      { domain: 'moral-credit', topic: 'กตัญญู × ร้อยละเด็กที่ได้รับการอบรมโดยวิธีรุนแรง & ทุนครอบครัว' },
      { domain: 'moral-lecturers', topic: 'วิทยากรกตัญญู × การเสริมสร้างสถาบันครอบครัวอบอุ่น' }
    ]
  },

  // 7. สำนักงานสภาพัฒนาการเศรษฐกิจและสังคมแห่งชาติ (สศช.) — TPMAP
  ext_multidimensional_poverty_index: {
    primaryAgency: 'สำนักงานสภาพัฒนาการเศรษฐกิจและสังคมแห่งชาติ (สศช.) — ระบบ TPMAP',
    agencyShort: 'สศช. (TPMAP)',
    agencyWebsite: 'https://www.tpmap.in.th',
    synergyDomains: ['life-capital', 'moral-index', 'moral-lecturers'],
    synergySubtopics: [
      { domain: 'life-capital', topic: 'พลังครอบครัว × แก้จนข้ามรุ่น & สวัสดิการครัวเรือน (TPMAP)' },
      { domain: 'life-capital', topic: 'พลังชุมชน × การแก้จนตามเป้าหมาย TPMAP Logbook' },
      { domain: 'moral-index', topic: 'พอเพียง × ความยากจนหลายมิติ' },
      { domain: 'moral-lecturers', topic: 'วิทยากรพอเพียง × ธปท. & สำนักงานสภาพัฒน์ (สศช.)' }
    ]
  },

  // 8. กระทรวงสาธารณสุข (สธ.) — กรมสุขภาพจิต และกรมอนามัย
  ext_youth_mental_health: {
    primaryAgency: 'กระทรวงสาธารณสุข (สธ.) — กรมสุขภาพจิต และกรมอนามัย',
    agencyShort: 'กรมสุขภาพจิต (สธ.)',
    agencyWebsite: 'https://dmh.go.th',
    synergyDomains: ['life-capital'],
    synergySubtopics: [
      { domain: 'life-capital', topic: 'พลังตัวตน × สุขภาพจิตวัยรุ่น ความเครียด & สายด่วน 1323' },
      { domain: 'life-capital', topic: 'พลังตัวตน × เป้าหมายชีวิต & พลังฟื้นใจล้มแล้วลุก (RQ)' }
    ]
  },
  ext_moph_vhv_primary_health: {
    primaryAgency: 'กระทรวงสาธารณสุข (สธ.) — กรมสุขภาพจิต และกรมอนามัย',
    agencyShort: 'กระทรวงสาธารณสุข (สธ.)',
    agencyWebsite: 'https://hdcservice.moph.go.th',
    synergyDomains: ['moral-credit', 'moral-index'],
    synergySubtopics: [
      { domain: 'moral-credit', topic: 'จิตอาสา × จำนวน อสม. เชิงรุก & สุขภาพปฐมภูมิ' },
      { domain: 'moral-index', topic: 'จิตอาสา × ผู้สูงอายุภาวะพึ่งพิง ADL & บทบาท อสม.' }
    ]
  },
  ext_doh_teen_pregnancy: {
    primaryAgency: 'กระทรวงสาธารณสุข (สธ.) — กรมสุขภาพจิต และกรมอนามัย',
    agencyShort: 'กรมอนามัย (สธ.)',
    agencyWebsite: 'https://rh.anamai.moph.go.th',
    synergyDomains: ['life-capital', 'moral-lecturers'],
    synergySubtopics: [
      { domain: 'life-capital', topic: 'พลังครอบครัว × สุขภาวะวัยรุ่น & การตั้งครรภ์ก่อนวัย' },
      { domain: 'moral-lecturers', topic: 'วิทยากรกตัญญู × กรมอนามัย สธ. / พม.' }
    ]
  },

  // 9. กระทรวงศึกษาธิการ (ศธ.) และกองทุนเพื่อความเสมอภาคทางการศึกษา (กสศ.)
  ext_eef_dropout_stats: {
    primaryAgency: 'กระทรวงศึกษาธิการ (ศธ.) และกองทุนเพื่อความเสมอภาคทางการศึกษา (กสศ.)',
    agencyShort: 'กสศ. / ศธ.',
    agencyWebsite: 'https://www.eef.or.th',
    synergyDomains: ['moral-index', 'life-capital', 'moral-lecturers'],
    synergySubtopics: [
      { domain: 'moral-index', topic: 'วินัยรับผิดชอบ × การศึกษา & วินัยในสถานศึกษา (Drop-out)' },
      { domain: 'life-capital', topic: 'พลังสร้างปัญญา × การออกกลางคัน (Drop-out) & การศึกษา' },
      { domain: 'moral-lecturers', topic: 'วิทยากรจิตอาสา × เด็กหลุดจากระบบการศึกษา (กสศ./กรมการจัดหางาน)' }
    ]
  },

  // 10. กรมควบคุมมลพิษ (คพ.)
  ext_environment_waste_management: {
    primaryAgency: 'กรมควบคุมมลพิษ (คพ.)',
    agencyShort: 'คพ. (PCD)',
    agencyWebsite: 'https://www.pcd.go.th',
    synergyDomains: ['moral-index'],
    synergySubtopics: [
      { domain: 'moral-index', topic: 'พอเพียง × ทรัพยากร ธนาคารขยะ & สิ่งแวดล้อมชุมชน' }
    ]
  },
  ext_environmental_air_pm25: {
    primaryAgency: 'กรมควบคุมมลพิษ (คพ.)',
    agencyShort: 'คพ. (PM2.5)',
    agencyWebsite: 'https://www.pcd.go.th',
    synergyDomains: ['moral-index', 'life-capital'],
    synergySubtopics: [
      { domain: 'moral-index', topic: 'พอเพียง × สิ่งแวดล้อมพอเพียง & คุณภาพอากาศ PM2.5' },
      { domain: 'life-capital', topic: 'พลังชุมชน × ชุมชนคุณธรรมสิ่งแวดล้อมและลดมลพิษ' }
    ]
  },

  // 11. กรมการปกครอง (ปค.) และกรมส่งเสริมการปกครองท้องถิ่น (สถ.)
  ext_demographics_age_gender: {
    primaryAgency: 'กรมการปกครอง (ปค.) และกรมส่งเสริมการปกครองท้องถิ่น (สถ.)',
    agencyShort: 'กรมการปกครอง (ปค.)',
    agencyWebsite: 'https://stat.bora.dopa.go.th',
    synergyDomains: ['moral-index', 'life-capital'],
    synergySubtopics: [
      { domain: 'moral-index', topic: 'วินัยรับผิดชอบ / สุจริต / จิตอาสา × โครงสร้างประชากรช่วงวัย' },
      { domain: 'life-capital', topic: 'พลังครอบครัว / พลังสร้างปัญญา / พลังเพื่อน / พลังตัวตน × ฐานประชากรเยาวชน' }
    ]
  },
  ext_elderly_welfare_allowance: {
    primaryAgency: 'กรมการปกครอง (ปค.) และกรมส่งเสริมการปกครองท้องถิ่น (สถ.)',
    agencyShort: 'สถ. (DLA)',
    agencyWebsite: 'https://www.dla.go.th',
    synergyDomains: ['moral-index', 'life-capital'],
    synergySubtopics: [
      { domain: 'moral-index', topic: 'พอเพียง × กองทุนชุมชน & ความมั่นคงฐานราก' },
      { domain: 'life-capital', topic: 'พลังชุมชน × กองทุนสวัสดิการ & การดูแลผู้พึ่งพิง' }
    ]
  },

  // 12. กรมบัญชีกลาง (บก.) กระทรวงการคลัง
  ext_cgd_procurement_risk: {
    primaryAgency: 'กรมบัญชีกลาง (บก.) กระทรวงการคลัง',
    agencyShort: 'กรมบัญชีกลาง (e-GP)',
    agencyWebsite: 'https://www.gprocurement.go.th',
    synergyDomains: ['moral-index', 'moral-credit'],
    synergySubtopics: [
      { domain: 'moral-index', topic: 'สุจริต × การจัดซื้อจัดจ้าง e-GP & เรื่องร้องเรียน' },
      { domain: 'moral-credit', topic: 'สุจริต × ดัชนีความโปร่งใสการประมูลงานรัฐ (e-GP)' }
    ]
  },

  // 13. สภากาชาดไทย
  ext_redcross_blood_donation: {
    primaryAgency: 'สภากาชาดไทย (ศูนย์บริการโลหิตแห่งชาติ)',
    agencyShort: 'สภากาชาดไทย',
    agencyWebsite: 'https://blooddonationthai.com',
    synergyDomains: ['moral-credit', 'moral-index'],
    synergySubtopics: [
      { domain: 'moral-credit', topic: 'จิตอาสา × มูลค่าโลหิตช่วยชีวิต & การบริจาคโลหิต' },
      { domain: 'moral-index', topic: 'จิตอาสา × จิตอาสาบริจาคโลหิต & คลังโลหิตช่วยชีวิต' }
    ]
  },

  // 14. กรมการพัฒนาชุมชน (พช.) และสถาบันพัฒนาองค์กรชุมชน (พอช.)
  ext_cdd_community_saving_groups_raw: {
    primaryAgency: 'กรมการพัฒนาชุมชน (พช.) และสถาบันพัฒนาองค์กรชุมชน (พอช.)',
    agencyShort: 'กรมการพัฒนาชุมชน (พช.)',
    agencyWebsite: 'https://www.cdd.go.th',
    synergyDomains: ['moral-index'],
    synergySubtopics: [
      { domain: 'moral-index', topic: 'พอเพียง × กองทุนชุมชน กข.คจ. & กลุ่มออมทรัพย์เพื่อการผลิต' }
    ]
  },
  ext_elderly_living_arrangements: {
    primaryAgency: 'กรมการพัฒนาชุมชน (พช.) และสถาบันพัฒนาองค์กรชุมชน (พอช.)',
    agencyShort: 'พอช. (CODI)',
    agencyWebsite: 'https://web.codi.or.th',
    synergyDomains: ['moral-index', 'life-capital', 'moral-lecturers'],
    synergySubtopics: [
      { domain: 'moral-index', topic: 'กตัญญู × ความอบอุ่นครอบครัวและการอยู่อาศัย' },
      { domain: 'life-capital', topic: 'พลังครอบครัว & พลังชุมชน × บ้านมั่นคงและกองทุนสวัสดิการ' },
      { domain: 'moral-lecturers', topic: 'วิทยากรกตัญญู × โครงข่ายที่อยู่อาศัยผู้สูงอายุ' }
    ]
  },

  // 15. กรมพินิจและคุ้มครองเด็กและเยาวชน
  ext_djop_juvenile_cases: {
    primaryAgency: 'กรมพินิจและคุ้มครองเด็กและเยาวชน (กระทรวงยุติธรรม)',
    agencyShort: 'กรมพินิจฯ',
    agencyWebsite: 'https://www.djop.go.th',
    synergyDomains: ['life-capital'],
    synergySubtopics: [
      { domain: 'life-capital', topic: 'พลังครอบครัว × สถิติคดีเด็กและเยาวชน & พฤติกรรมเสี่ยง' }
    ]
  },

  // 16. สำนักงาน ป.ป.ส.
  ext_oncb_drug_offenses: {
    primaryAgency: 'สำนักงานคณะกรรมการป้องกันและปราบปรามยาเสพติด (ป.ป.ส.)',
    agencyShort: 'สำนักงาน ป.ป.ส.',
    agencyWebsite: 'https://www.oncb.go.th',
    synergyDomains: ['life-capital'],
    synergySubtopics: [
      { domain: 'life-capital', topic: 'พลังกิจกรรม × ปัญหายาเสพติด & พื้นที่สร้างสรรค์เยาวชน' }
    ]
  },

  // 17. สำนักงานประกันสังคม (สปส.) และกรมสวัสดิการและคุ้มครองแรงงาน
  ext_sso_workplace_safety: {
    primaryAgency: 'สำนักงานประกันสังคม (สปส.) และกรมสวัสดิการและคุ้มครองแรงงาน',
    agencyShort: 'สปส. / กสร.',
    agencyWebsite: 'https://www.sso.go.th',
    synergyDomains: ['life-capital'],
    synergySubtopics: [
      { domain: 'life-capital', topic: 'พลังที่ทำงาน × อุบัติเหตุและโรคจากการทำงาน (กองทุนเงินทดแทน)' }
    ]
  },

  // 18. ศูนย์ศึกษาปัญหาการพนัน (จุฬาฯ) และกระทรวง DE
  ext_cgs_online_gambling: {
    primaryAgency: 'ศูนย์ศึกษาปัญหาการพนัน (จุฬาฯ) และกระทรวงดิจิทัลเพื่อเศรษฐกิจและสังคม (DE)',
    agencyShort: 'ศูนย์ศึกษาปัญหาการพนัน / DE',
    agencyWebsite: 'https://www.gamblingstudy-th.org',
    synergyDomains: ['life-capital'],
    synergySubtopics: [
      { domain: 'life-capital', topic: 'พลังตัวตน × การพนันออนไลน์ & เกมเมอร์เสี่ยงในเยาวชน' }
    ]
  }
};

export function resolveExternalDatasetCatalogInfo(ds: {
  id: string;
  sourceAgency?: string;
  sourceWebsite?: string;
  domainId?: string;
  synergyDomains?: string[] | null;
}): ExternalDatasetCatalogMeta {
  const explicitDomains = Array.isArray(ds.synergyDomains)
    ? Array.from(new Set(ds.synergyDomains.map((d) => String(d || '').trim()).filter(Boolean)))
    : null;

  const known = EXTERNAL_DATASET_SYNERGY_CATALOG[ds.id];
  if (known) {
    return {
      ...known,
      synergyDomains: explicitDomains !== null ? explicitDomains : known.synergyDomains
    };
  }

  // Fallback for user-uploaded or API-synced custom external datasets
  const rawAgency = (ds.sourceAgency || 'หน่วยงานภายนอก (นำเข้าใหม่)').trim();
  const rawDomain = String(ds.domainId || '').trim();
  const fallbackDomains: string[] = rawDomain && rawDomain !== 'unassigned' ? [rawDomain] : [];

  return {
    primaryAgency: rawAgency,
    agencyShort: rawAgency,
    agencyWebsite: ds.sourceWebsite || '',
    synergyDomains: explicitDomains !== null ? explicitDomains : fallbackDomains,
    synergySubtopics: []
  };
}
