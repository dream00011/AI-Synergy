// ============================================================================
// Canonical MDC Synergy Open API Catalog & Response Builder
// Shared by server.mjs (PostgreSQL DB-MDC) and vite.config.ts (local dev)
// ============================================================================

export const DEFAULT_AGENCIES = [
  {
    agencyCode: 'chiangrai-culture',
    agencyName: 'สำนักงานวัฒนธรรมจังหวัดเชียงราย',
    shortMenuLabel: 'วัฒนธรรมจังหวัดเชียงราย',
    ministry: 'กระทรวงวัฒนธรรม',
    province: 'เชียงราย',
    region: 'ภาคเหนือ',
    description:
      'ศูนย์แลกเปลี่ยนและเชื่อมโยงข้อมูลดัชนีคุณธรรม ทุนชีวิต เครดิตคุณธรรม และวิทยากรคุณธรรม เพื่อการขับเคลื่อนจังหวัดคุณธรรมและแผนวัฒนธรรมจังหวัดเชียงราย'
  }
];

export const CHIANG_RAI_PROVINCIAL_BENCHMARKS = {
  province: 'เชียงราย',
  region: 'ภาคเหนือ',
  fiscalYear: 2568,
  moralIndex: {
    overall: 82.4,
    nationalAvg: 78.6,
    discipline: 81.2,
    sufficiency: 84.5,
    honesty: 80.8,
    volunteer: 83.9,
    gratitude: 85.1
  },
  lifeCapital: {
    overall: 79.8,
    nationalAvg: 76.2,
    self: 78.4,
    family: 81.6,
    wisdom: 77.9,
    peers: 79.2,
    community: 82.1
  },
  moralCredit: {
    activeMembersInNorth: 68,
    recordedDeedsInNorth: 194,
    chiangRaiParticipationIndex: 86.4,
    topVirtue: 'จิตอาสาและกตัญญู'
  },
  moralLecturers: {
    chiangRaiLecturerCount: 404,
    nationalRankLabel: 'Champion Hot Spot (ติดอันดับ 4 ของประเทศ >300 คน)',
    northRegionSharePct: 24.8,
    activeNetworks: 18
  }
};

export const CANONICAL_SYNERGY_DOMAINS = [
  {
    domainId: 'moral-index',
    domainTitle: 'ดัชนีคุณธรรม 5 มิติ',
    pageId: 'policy-1-1',
    color: '#0284c7',
    description: 'ผลสำรวจคุณธรรม 5 มิติ พอเพียง วินัยรับผิดชอบ สุจริต จิตอาสา กตัญญู ระดับประเทศและรายภาค',
    topics: [
      {
        id: 'syn_moral_overview_national',
        dimensionId: 'overview',
        dimensionTitle: 'ภาพรวม',
        title: 'Synergy ภาพรวมคุณธรรม 5 มิติ x ตัวชี้วัดคุณภาพชีวิตประชากร',
        description: 'วิเคราะห์ความเชื่อมโยงระหว่างระดับคุณธรรมภาพรวมกับสถิติเศรษฐกิจและสังคม',
        internalTableIds: ['mdc_moral_regional_breakdown', 'mdc_moral_national_overview', 'mdc_moral_demographics'],
        externalTableIds: ['ext_traffic_accidents_provincial', 'ext_bot_financial_literacy', 'ext_volunteer_stats'],
        compatibilityScore: 92,
        summaryHeadline: 'ความสัมพันธ์เชิงบวกระหว่างคุณธรรมภาพรวมกับความมั่นคงทางสังคมและเศรษฐกิจครัวเรือน',
        lastSynergizedAt: '2026-11-05 14:30'
      },
      {
        id: 'syn_discipline_traffic',
        dimensionId: 'discipline',
        dimensionTitle: 'วินัยรับผิดชอบ',
        title: 'Synergy วินัยจราจร x สถิติอุบัติเหตุทางถนน (กรมควบคุมโรค/ThaiRSC)',
        description: 'เปรียบเทียบดัชนีวินัยรับผิดชอบรายจังหวัดกับสถิติผู้เสียชีวิตจากอุบัติเหตุทางถนน',
        internalTableIds: ['mdc_moral_regional_breakdown'],
        externalTableIds: ['ext_traffic_accidents_provincial'],
        compatibilityScore: 89,
        summaryHeadline: 'จังหวัดที่มีดัชนีวินัยรับผิดชอบสูงกว่า 80 มีอัตราการสวมหมวกนิรภัยสูงขึ้น 34% และอุบัติเหตุลดลง',
        lastSynergizedAt: '2026-11-06 10:15'
      },
      {
        id: 'syn_discipline_finance',
        dimensionId: 'discipline',
        dimensionTitle: 'วินัยรับผิดชอบ',
        title: 'Synergy วินัยการเงิน x หนี้บริโภคไม่มีหลักประกัน (ธปท./เครดิตบูโร)',
        description: 'วิเคราะห์วินัยการใช้จ่ายและการชำระหนี้ตรงเวลากับอัตราหนี้เสีย NPLs ของคนวัยเริ่มทำงาน',
        internalTableIds: ['mdc_moral_regional_breakdown'],
        externalTableIds: ['ext_bot_financial_literacy'],
        compatibilityScore: 88,
        summaryHeadline: 'กลุ่มประชากรที่มีวินัยทางการเงินสูงมีประวัติการชำระหนี้ตรงเวลาและภาระหนี้บริโภคต่ำกว่า 2.4 เท่า',
        lastSynergizedAt: '2026-11-05 11:20'
      },
      {
        id: 'syn_discipline_crime',
        dimensionId: 'discipline',
        dimensionTitle: 'วินัยรับผิดชอบ',
        title: 'Synergy วินัยรับผิดชอบ x สถิติคดีอาญาและสันติสุข (สำนักงานตำรวจแห่งชาติ)',
        description: 'วิเคราะห์ผลกระทบของวินัยและการเคารพกติกาต่อการลดคดีความผิดเกี่ยวกับทรัพย์และร่างกาย',
        internalTableIds: ['mdc_moral_regional_trends'],
        externalTableIds: ['ext_police_crimes'],
        compatibilityScore: 84,
        summaryHeadline: 'สถิติคดีอาชญากรรมลดลง -62% ในพื้นที่ที่มีโครงการเสริมสร้างวินัยชุมชนอย่างต่อเนื่อง',
        lastSynergizedAt: '2026-11-04 16:45'
      },
      {
        id: 'syn_discipline_dekvan',
        dimensionId: 'discipline',
        dimensionTitle: 'วินัยรับผิดชอบ',
        title: 'Synergy วินัยเยาวชน x การลดการแข่งรถในทางและพฤติกรรมเสี่ยง (สธ.-ตร.)',
        description: 'ศึกษาการดึงเยาวชนออกจากพฤติกรรมเสี่ยงแข่งรถและขับขี่อันตรายด้วยมาตรการหมวกนิรภัย 100%',
        internalTableIds: ['mdc_moral_demographics'],
        externalTableIds: ['ext_traffic_accidents_provincial'],
        compatibilityScore: 86,
        summaryHeadline: 'พื้นที่ที่มีเครือข่ายวินัยเยาวชนช่วยลดกลุ่มเสี่ยงแข่งรถบนถนนสายรองลงได้กว่า 45%',
        lastSynergizedAt: '2026-11-06 14:10'
      },
      {
        id: 'syn_sufficiency_finance',
        dimensionId: 'sufficiency',
        dimensionTitle: 'พอเพียง',
        title: 'Synergy พอเพียง x ทักษะทางการเงินและหนี้สินครัวเรือน (ธปท.)',
        description: 'ศึกษาความสอดคล้องระหว่างดัชนีพอเพียงกับระดับ Financial Literacy และการจัดการหนี้สิน',
        internalTableIds: ['mdc_moral_regional_breakdown'],
        externalTableIds: ['ext_bot_financial_literacy'],
        compatibilityScore: 88,
        summaryHeadline: 'พฤติกรรมความพอเพียงช่วยลดอัตราการเป็นหนี้เสียในระดับครัวเรือนได้อย่างมีนัยสำคัญ',
        lastSynergizedAt: '2026-11-05 09:20'
      },
      {
        id: 'syn_sufficiency_livelihood',
        dimensionId: 'sufficiency',
        dimensionTitle: 'พอเพียง',
        title: 'Synergy อาชีพพอเพียง x การหลุดพ้นความยากจนข้ามรุ่น (TPMAP/พม.)',
        description: 'เชื่อมโยงหลักปรัชญาเศรษฐกิจพอเพียงกับการยกระดับรายได้และการหลุดพ้นเกณฑ์ความยากจน',
        internalTableIds: ['mdc_moral_regional_breakdown'],
        externalTableIds: ['ext_vulnerable_households'],
        compatibilityScore: 87,
        summaryHeadline: 'ครัวเรือนเปราะบางที่ปรับใช้เกษตรผสมผสานตามวิถีพอเพียงมีเงินออมเพิ่มขึ้นเฉลี่ย 18%',
        lastSynergizedAt: '2026-11-04 15:30'
      },
      {
        id: 'syn_sufficiency_funds',
        dimensionId: 'sufficiency',
        dimensionTitle: 'พอเพียง',
        title: 'Synergy กองทุนชุมชนพอเพียง x สัจจะออมทรัพย์และความมั่นคงฐานราก',
        description: 'ศึกษาบทบาทของกลุ่มสัจจะออมทรัพย์วันละบาทต่อการสร้างภูมิคุ้มกันทางการเงินระดับตำบล',
        internalTableIds: ['mdc_moral_survey_samples'],
        externalTableIds: ['ext_bot_financial_literacy', 'ext_elderly_welfare_allowance'],
        compatibilityScore: 91,
        summaryHeadline: 'ชุมชนคุณธรรมวิถีพอเพียงมีสัจจะออมทรัพย์หมุนเวียนดูแลสมาชิกยามฉุกเฉินได้ครบวงจร',
        lastSynergizedAt: '2026-11-06 11:40'
      },
      {
        id: 'syn_sufficiency_environment',
        dimensionId: 'sufficiency',
        dimensionTitle: 'พอเพียง',
        title: 'Synergy สิ่งแวดล้อมพอเพียง x คุณภาพอากาศ PM2.5 (กรมควบคุมมลพิษ)',
        description: 'เชื่อมโยงแนวคิดการบริโภคพอประมาณกับการลดจุดความร้อนและการเผาในที่โล่ง',
        internalTableIds: ['mdc_moral_regional_breakdown'],
        externalTableIds: ['ext_environmental_air_pm25'],
        compatibilityScore: 81,
        summaryHeadline: 'ชุมชนคุณธรรมวิถีพอเพียงมีมาตรการจัดการเศษวัสดุการเกษตรและลดการเผาอย่างเป็นรูปธรรม',
        lastSynergizedAt: '2026-11-03 11:10'
      },
      {
        id: 'syn_honesty_cpi',
        dimensionId: 'honesty',
        dimensionTitle: 'สุจริต',
        title: 'Synergy สุจริตโปร่งใส x ดัชนี CPI และผลประเมิน ITA (ป.ป.ช.)',
        description: 'ประเมินความสอดคล้องของคะแนนคุณธรรมด้านสุจริตกับการเปิดเผยข้อมูลภาครัฐ',
        internalTableIds: ['mdc_moral_regional_trends'],
        externalTableIds: ['ext_corruption_cpi'],
        compatibilityScore: 86,
        summaryHeadline: 'ผลคะแนน ITA รายจังหวัดมีความสัมพันธ์เชิงบวกกับดัชนีความซื่อสัตย์สุจริตของประชาชนในพื้นที่',
        lastSynergizedAt: '2026-11-06 13:00'
      },
      {
        id: 'syn_honesty_scam',
        dimensionId: 'honesty',
        dimensionTitle: 'สุจริต',
        title: 'Synergy พลเมืองสุจริต x การสกัดกั้น Cyber Scam และบัญชีม้า (ตร.-ธปท.)',
        description: 'วิเคราะห์การเสริมสร้างภูมิคุ้มกันทางดิจิทัลและความซื่อตรงเพื่อป้องกันการหลอกลวงออนไลน์',
        internalTableIds: ['mdc_moral_demographics'],
        externalTableIds: ['ext_police_crimes'],
        compatibilityScore: 88,
        summaryHeadline: 'ชุมชนที่มีการรณรงค์ความสุจริตไม่เปิดบัญชีม้าช่วยลดมูลค่าความเสียหายทางไซเบอร์ได้กว่า 35%',
        lastSynergizedAt: '2026-11-05 16:15'
      },
      {
        id: 'syn_honesty_procurement',
        dimensionId: 'honesty',
        dimensionTitle: 'สุจริต',
        title: 'Synergy ความโปร่งใสชุมชน x การจัดซื้อจัดจ้างภาครัฐ (กรมบัญชีกลาง)',
        description: 'เชื่อมโยงการมีส่วนร่วมของภาคประชาชนในการตรวจสอบงบประมาณ อปท. และโครงการสาธารณะ',
        internalTableIds: ['mdc_moral_regional_breakdown'],
        externalTableIds: ['ext_cgd_procurement_risk'],
        compatibilityScore: 85,
        summaryHeadline: 'การเปิดเผยข้อมูลจัดซื้อจัดจ้างผ่านบอร์ดดิจิทัลชุมชนช่วยลดข้อร้องเรียนทุจริตได้ถึง 61%',
        lastSynergizedAt: '2026-11-04 10:45'
      },
      {
        id: 'syn_volunteer_stats',
        dimensionId: 'volunteer',
        dimensionTitle: 'จิตอาสา',
        title: 'Synergy จิตอาสา x สถิติการบริจาคและชั่วโมงสาธารณประโยชน์ (สถิติแห่งชาติ)',
        description: 'เปรียบเทียบการมีส่วนร่วมของประชาชนกับสถิติกิจกรรมอาสาสมัครในระดับชาติ',
        internalTableIds: ['mdc_moral_demographics'],
        externalTableIds: ['ext_volunteer_stats'],
        compatibilityScore: 90,
        summaryHeadline: 'กลุ่มวัยทำงานและเยาวชนมีอัตราการเข้าร่วมกิจกรรมจิตสาธารณะสูงขึ้นเมื่อมีระบบรองรับชั่วโมงความดี',
        lastSynergizedAt: '2026-11-05 15:40'
      },
      {
        id: 'syn_volunteer_elderly',
        dimensionId: 'volunteer',
        dimensionTitle: 'จิตอาสา',
        title: 'Synergy จิตอาสาดูแลผู้สูงวัย x ระบบตาข่ายความปลอดภัยทางสังคม (พม.)',
        description: 'วิเคราะห์เครือข่ายอาสาสมัครพัฒนาสังคมฯ (อพม.) ในการดูแลผู้ป่วยติดเตียงและผู้สูงอายุเปราะบาง',
        internalTableIds: ['mdc_moral_regional_breakdown'],
        externalTableIds: ['ext_elderly_health_depression', 'ext_volunteer_stats'],
        compatibilityScore: 92,
        summaryHeadline: 'ชุมชนที่มีเครือข่ายจิตอาสาเข้มแข็งสามารถเข้าถึงและดูแลผู้สูงอายุเปราะบางได้ครอบคลุม 98%',
        lastSynergizedAt: '2026-11-06 11:15'
      },
      {
        id: 'syn_volunteer_blood',
        dimensionId: 'volunteer',
        dimensionTitle: 'จิตอาสา',
        title: 'Synergy จิตอาสาบริจาคโลหิต x คลังโลหิตช่วยชีวิต (สภากาชาดไทย)',
        description: 'ส่งเสริมการบริจาคโลหิตสม่ำเสมอทุก 3 เดือนเพื่อสร้างคลังโลหิตสำรองในภาวะฉุกเฉิน',
        internalTableIds: ['mdc_moral_survey_samples'],
        externalTableIds: ['ext_volunteer_stats'],
        compatibilityScore: 89,
        summaryHeadline: 'การบันทึกชั่วโมงจิตอาสาช่วยกระตุ้นการบริจาคโลหิตซ้ำในกลุ่มเยาวชนเพิ่มขึ้น 32%',
        lastSynergizedAt: '2026-11-04 14:20'
      },
      {
        id: 'syn_gratitude_family',
        dimensionId: 'gratitude',
        dimensionTitle: 'กตัญญู',
        title: 'Synergy กตัญญูครอบครัว x สถิติความอบอุ่นและการอยู่ร่วมกัน (พม.)',
        description: 'วิเคราะห์บทบาทของความกตัญญูต่อการลดความรุนแรงในครอบครัวและการดูแลพ่อแม่ผู้สูงอายุ',
        internalTableIds: ['mdc_moral_survey_samples'],
        externalTableIds: ['ext_family_violence', 'ext_elderly_living_arrangements'],
        compatibilityScore: 87,
        summaryHeadline: 'ครอบครัวข้ามรุ่นที่มีสายสัมพันธ์กตัญญูมีดัชนีความสุขในบ้านสูงกว่าค่าเฉลี่ย 28%',
        lastSynergizedAt: '2026-11-04 18:20'
      },
      {
        id: 'syn_gratitude_elderly_health',
        dimensionId: 'gratitude',
        dimensionTitle: 'กตัญญู',
        title: 'Synergy กตัญญู x ภาวะซึมเศร้าและสุขภาพจิตผู้สูงอายุ (กรมกิจการผู้สูงอายุ)',
        description: 'ศึกษาความสัมพันธ์ของการได้รับการดูแลจากลูกหลานต่ออัตราการเกิดภาวะซึมเศร้าในผู้สูงวัย',
        internalTableIds: ['mdc_moral_survey_samples'],
        externalTableIds: ['ext_elderly_health_depression'],
        compatibilityScore: 85,
        summaryHeadline: 'ผู้สูงอายุที่ได้รับการดูแลอย่างใกล้ชิดจากครอบครัวมีอัตราภาวะซึมเศร้าต่ำกว่าอย่างมีนัยสำคัญ',
        lastSynergizedAt: '2026-11-05 11:30'
      },
      {
        id: 'syn_gratitude_abandon',
        dimensionId: 'gratitude',
        dimensionTitle: 'กตัญญู',
        title: 'Synergy กตัญญู x การลดสถิติผู้สูงอายุถูกทอดทิ้งและสายด่วน 1300',
        description: 'วิเคราะห์การให้สิทธิประโยชน์แก่ครอบครัวที่ดูแลบุพการีเพื่อลดปัญหาผู้สูงอายุไร้ที่พึ่ง',
        internalTableIds: ['mdc_moral_regional_breakdown'],
        externalTableIds: ['ext_family_violence', 'ext_elderly_welfare_allowance'],
        compatibilityScore: 88,
        summaryHeadline: 'มาตรการชุมชนกตัญญูช่วยลดข้อร้องเรียนผู้สูงอายุถูกทอดทิ้งผ่านสายด่วน 1300 ได้ถึง 42%',
        lastSynergizedAt: '2026-11-06 16:00'
      }
    ]
  },
  {
    domainId: 'life-capital',
    domainTitle: 'ทุนชีวิต 5 พลัง (Life Capital)',
    pageId: 'policy-1-2',
    color: '#ec4899',
    description: 'ทุนชีวิต 5 พลังของเด็ก เยาวชน และครอบครัวเพื่อสร้างภูมิคุ้มกันและสุขภาวะทางจิตใจ',
    topics: [
      {
        id: 'syn_lifecapital_overview',
        dimensionId: 'overview',
        dimensionTitle: 'ภาพรวม',
        title: 'Synergy ทุนชีวิต 5 พลัง x ดัชนีสุขภาวะเยาวชนระดับประเทศ',
        description: 'บูรณาการข้อมูลทุนชีวิต 5 ด้านกับตัวชี้วัดความพร้อมในการดำเนินชีวิตของเด็กไทย',
        internalTableIds: ['mdc_lifecapital_regional_breakdown', 'mdc_lifecapital_national_overview'],
        externalTableIds: ['ext_vulnerable_households', 'ext_elderly_health_depression'],
        compatibilityScore: 91,
        summaryHeadline: 'ทุนชีวิตทั้ง 5 พลังช่วยสร้างภูมิคุ้มกันทางใจและลดความเสี่ยงต่อการหลุดออกจากระบบ',
        lastSynergizedAt: '2026-11-06 14:10'
      },
      {
        id: 'syn_self_esteem',
        dimensionId: 'self',
        dimensionTitle: 'พลังตัวตน',
        title: 'Synergy พลังตัวตน x การเสริมสร้างทักษะชีวิตและความมั่นใจ',
        description: 'วิเคราะห์ความเชื่อมั่นในคุณค่าตนเองกับความสามารถในการจัดการอารมณ์',
        internalTableIds: ['mdc_lifecapital_regional_breakdown', 'mdc_lifecapital_assets_breakdown'],
        externalTableIds: ['ext_elderly_health_depression'],
        compatibilityScore: 84,
        summaryHeadline: 'เยาวชนที่มีพลังตัวตนระดับดีมีความยืดหยุ่นทางอารมณ์และรับมือกับความกดดันได้ดีกว่า',
        lastSynergizedAt: '2026-11-04 10:00'
      },
      {
        id: 'syn_self_mental',
        dimensionId: 'self',
        dimensionTitle: 'พลังตัวตน',
        title: 'Synergy สุขภาพใจวัยรุ่น x สายด่วน 1323 และการป้องกันภาวะซึมเศร้า (สธ.)',
        description: 'ศึกษาความสัมพันธ์ของพลังตัวตนต่อการลดสถิติการขอคำปรึกษาปัญหาความเครียดของวัยรุ่น',
        internalTableIds: ['mdc_lifecapital_demographics'],
        externalTableIds: ['ext_elderly_health_depression'],
        compatibilityScore: 86,
        summaryHeadline: 'เยาวชนที่มีพลังตัวตนสูงมีอัตราการเข้าสู่ภาวะซึมเศร้าต่ำกว่ากลุ่มเสี่ยงถึง 3.1 เท่า',
        lastSynergizedAt: '2026-11-05 13:15'
      },
      {
        id: 'syn_family_tpmap',
        dimensionId: 'family',
        dimensionTitle: 'พลังครอบครัว',
        title: 'Synergy พลังครอบครัว x ครัวเรือนเปราะบาง TPMAP (พม./สวทช.)',
        description: 'เชื่อมโยงข้อมูลพลังครอบครัวกับฐานข้อมูลคนจนและครัวเรือนเปราะบาง 76 จังหวัด',
        internalTableIds: ['mdc_lifecapital_regional_breakdown'],
        externalTableIds: ['ext_vulnerable_households', 'ext_family_violence'],
        compatibilityScore: 89,
        summaryHeadline: 'ครัวเรือนที่ได้รับการเสริมพลังครอบครัวมีระดับความเข้มแข็งและฟื้นตัวจากวิกฤตได้เร็วกว่า 40%',
        lastSynergizedAt: '2026-11-06 11:20'
      },
      {
        id: 'syn_family_juvenile',
        dimensionId: 'family',
        dimensionTitle: 'พลังครอบครัว',
        title: 'Synergy อบอุ่นในบ้าน x สถิติคดีเด็กและเยาวชน (กรมพินิจฯ/สตช.)',
        description: 'วิเคราะห์บทบาทของความสัมพันธ์ในครอบครัวต่อการสกัดกั้นเด็กไม่ให้เข้าสู่วงจรคดีความ',
        internalTableIds: ['mdc_lifecapital_survey_samples'],
        externalTableIds: ['ext_police_crimes', 'ext_family_violence'],
        compatibilityScore: 91,
        summaryHeadline: '71% ของเยาวชนในสถานพินิจมาจากครอบครัวแตกแยก ชี้ชัดพลังครอบครัวคือเกราะป้องกันหลัก',
        lastSynergizedAt: '2026-11-05 16:40'
      },
      {
        id: 'syn_wisdom_eef',
        dimensionId: 'wisdom',
        dimensionTitle: 'พลังสร้างปัญญา',
        title: 'Synergy พลังสร้างปัญญา x เด็กหลุดจากระบบการศึกษา (กสศ.)',
        description: 'ศึกษาความสัมพันธ์ของพลังสร้างปัญญากับอัตราการคงอยู่ในระบบการศึกษาของเด็กยากจนพิเศษ',
        internalTableIds: ['mdc_lifecapital_survey_samples'],
        externalTableIds: ['ext_bot_financial_literacy'],
        compatibilityScore: 86,
        summaryHeadline: 'การเติมเต็มพลังสร้างปัญญาร่วมกับการสนับสนุนทุนช่วยลดอัตราการออกกลางคันได้อย่างมีนัยสำคัญ',
        lastSynergizedAt: '2026-11-05 13:50'
      },
      {
        id: 'syn_wisdom_finance',
        dimensionId: 'wisdom',
        dimensionTitle: 'พลังสร้างปัญญา',
        title: 'Synergy ทักษะการเงินสร้างปัญญา x หนี้เพื่อการบริโภควัยเริ่มทำงาน (ธปท.)',
        description: 'ปลูกฝังทักษะวินัยการเงินและการคำนวณดอกเบี้ยทบต้นตั้งแต่ระดับมัธยมศึกษา',
        internalTableIds: ['mdc_lifecapital_assets_breakdown'],
        externalTableIds: ['ext_bot_financial_literacy'],
        compatibilityScore: 88,
        summaryHeadline: 'เยาวชนที่ผ่านหลักสูตรสร้างปัญญาทางการเงินมีแนวโน้มไม่ก่อหนี้เพื่อการบริโภคเกินตัว 83%',
        lastSynergizedAt: '2026-11-04 14:15'
      },
      {
        id: 'syn_peers_safety',
        dimensionId: 'peers',
        dimensionTitle: 'พลังเพื่อนและกิจกรรม',
        title: 'Synergy พลังเพื่อนและกิจกรรม x การลดพฤติกรรมเสี่ยงบนท้องถนน (ThaiRSC)',
        description: 'ศึกษาบทบาทของกลุ่มเพื่อนเชิงบวกต่อการลดการรวมกลุ่มแข่งรถและพฤติกรรมเสี่ยงของวัยรุ่น',
        internalTableIds: ['mdc_lifecapital_age_breakdown'],
        externalTableIds: ['ext_traffic_accidents_provincial'],
        compatibilityScore: 87,
        summaryHeadline: 'พื้นที่กิจกรรมสร้างสรรค์ช่วยดึงเยาวชนออกจากพฤติกรรมเสี่ยงและลดอุบัติเหตุในกลุ่มวัย 15-24 ปี',
        lastSynergizedAt: '2026-11-04 15:10'
      },
      {
        id: 'syn_peers_creative',
        dimensionId: 'peers',
        dimensionTitle: 'พลังเพื่อนและกิจกรรม',
        title: 'Synergy พื้นที่สร้างสรรค์ x การดึงเยาวชนออกจากวงจรยาเสพติด (สสส./ปภ.)',
        description: 'ส่งเสริมลานกีฬา ดนตรี และศิลปะชุมชนเป็นพื้นที่ปลดปล่อยพลังเชิงบวกของวัยรุ่น',
        internalTableIds: ['mdc_lifecapital_demographics'],
        externalTableIds: ['ext_police_crimes'],
        compatibilityScore: 89,
        summaryHeadline: 'ตำบลที่มีพื้นที่สร้างสรรค์อย่างต่อเนื่องมีสถิติเยาวชนมั่วสุมลดลงกว่า 54%',
        lastSynergizedAt: '2026-11-06 15:00'
      },
      {
        id: 'syn_community_elderly',
        dimensionId: 'community',
        dimensionTitle: 'พลังชุมชน',
        title: 'Synergy พลังชุมชน x ระบบดูแลผู้สูงอายุและกลุ่มเปราะบาง (พม.)',
        description: 'วิเคราะห์พลังชุมชนต่อการจัดตั้งเครือข่ายดูแลผู้สูงอายุและผู้ป่วยติดเตียง',
        internalTableIds: ['mdc_lifecapital_gender_breakdown'],
        externalTableIds: ['ext_elderly_health_depression', 'ext_volunteer_stats'],
        compatibilityScore: 88,
        summaryHeadline: 'ชุมชนที่มีพลังชุมชนเข้มแข็งมีเครือข่ายดูแลผู้สูงวัยครอบคลุมกว่า 90% ของพื้นที่',
        lastSynergizedAt: '2026-11-05 16:30'
      },
      {
        id: 'syn_community_green',
        dimensionId: 'community',
        dimensionTitle: 'พลังชุมชน',
        title: 'Synergy ชุมชนคุณธรรมสิ่งแวดล้อม x การจัดการขยะรีไซเคิลและลดมลพิษ',
        description: 'ขับเคลื่อนธนาคารขยะชุมชนและกติกาบวรเพื่อสิ่งแวดล้อมสะอาด ปลอดโรค',
        internalTableIds: ['mdc_lifecapital_regional_breakdown'],
        externalTableIds: ['ext_environmental_air_pm25'],
        compatibilityScore: 85,
        summaryHeadline: 'ชุมชนคุณธรรมสิ่งแวดล้อมลดปริมาณขยะส่งกำจัดลงได้ 38% และมีรายได้เข้ากองทุนสวัสดิการ',
        lastSynergizedAt: '2026-11-03 14:00'
      }
    ]
  },
  {
    domainId: 'moral-credit',
    domainTitle: 'Moral Credit (เครดิตคุณธรรม)',
    pageId: 'policy-moral-credit',
    color: '#f59e0b',
    description: 'การสะสมคะแนนความดี บัญชีเครดิตคุณธรรมชุมชน และการแปลงค่าความดีสู่สิทธิประโยชน์ตาม 5 มิติคุณธรรม',
    topics: [
      {
        id: 'syn_credit_overview',
        dimensionId: 'overview',
        dimensionTitle: 'ภาพรวม',
        title: 'Synergy ภาพรวม Moral Credit x เครือข่ายจิตอาสาและการมีส่วนร่วม',
        description: 'ประเมินภาพรวมการเติบโตของสมาชิกเครดิตคุณธรรมและการขับเคลื่อนกิจกรรมในพื้นที่',
        internalTableIds: ['moral_credit_members', 'moral_credit_raw_deeds'],
        externalTableIds: ['ext_volunteer_stats', 'ext_bot_financial_literacy'],
        compatibilityScore: 87,
        summaryHeadline: 'ระบบเครดิตความดีกระตุ้นให้ประชาชนทำกิจกรรมสาธารณประโยชน์เพิ่มขึ้นเฉลี่ย 3.2 เท่า',
        lastSynergizedAt: '2026-11-06 09:40'
      },
      {
        id: 'syn_credit_traffic',
        dimensionId: 'responsibility',
        dimensionTitle: 'วินัยรับผิดชอบ',
        title: 'Synergy วินัยรับผิดชอบ x อุบัติเหตุจราจรและความสูญเสียทางถนน (สตช./สธ.)',
        description: 'วิเคราะห์ 168 รายการบันทึกพฤติกรรมวินัยเคารพกฎจราจร ช่วยลดอุบัติเหตุในกลุ่มทำดีต่อเนื่องถึง 74%',
        internalTableIds: ['moral_credit_raw_deeds', 'moral_credit_members'],
        externalTableIds: ['ext_traffic_accidents_provincial', 'ext_police_crimes'],
        compatibilityScore: 92,
        summaryHeadline: 'เมื่อคะแนน Moral Credit ด้านวินัยลดลง อุบัติเหตุพุ่งสูงขึ้น 2.3 เท่า แต่กลุ่มสะสมแต้มสม่ำเสมออุบัติเหตุลดลง 74%',
        lastSynergizedAt: '2026-11-06 10:15'
      },
      {
        id: 'syn_credit_sufficiency',
        dimensionId: 'sufficiency',
        dimensionTitle: 'พอเพียง',
        title: 'Synergy พอเพียง x ครัวเรือนเปราะบาง & หนี้สินเพื่อการบริโภค (พม./สถ.)',
        description: 'ศึกษา 111 รายการบันทึกพอเพียง การออมเงิน และการลดรายจ่าย ช่วยยกระดับอัตราชำระหนี้ตรงเวลาแตะ 96.4%',
        internalTableIds: ['moral_credit_raw_deeds', 'moral_credit_top_deeds'],
        externalTableIds: ['ext_vulnerable_households', 'ext_bot_financial_literacy'],
        compatibilityScore: 89,
        summaryHeadline: 'ครัวเรือนเปราะบางวิกฤตสูงขึ้น 3.1 เท่าในพื้นที่เครดิตพอเพียงต่ำ ขณะที่กลุ่มทำต่อเนื่องชำระหนี้ตรงเวลาสูงถึง 96.4%',
        lastSynergizedAt: '2026-11-05 14:00'
      },
      {
        id: 'syn_credit_ita',
        dimensionId: 'honesty',
        dimensionTitle: 'สุจริต',
        title: 'Synergy สุจริต x ดัชนีคุณธรรมและความโปร่งใส ITA 2568 (สำนักงาน ป.ป.ช.)',
        description: 'ผลประเมินนโยบาย No Gift Policy 39 รายการบันทึก หนุนคะแนน ITA เฉลี่ยแตะ 96.22 (ระดับ AA) และลดข้อร้องเรียน -61.5%',
        internalTableIds: ['moral_credit_raw_deeds', 'moral_credit_members'],
        externalTableIds: ['ext_corruption_cpi'],
        compatibilityScore: 94,
        summaryHeadline: 'พื้นที่ที่มีการนำ Moral Credit สุจริตมาใช้จริง มีคะแนนเฉลี่ย ITA สูงถึง 96.22 และข้อร้องเรียนทุจริตลดลง 61.5%',
        lastSynergizedAt: '2026-11-06 12:30'
      },
      {
        id: 'syn_credit_volunteer',
        dimensionId: 'publicConsciousness',
        dimensionTitle: 'จิตอาสา',
        title: 'Synergy จิตอาสา x การบริจาคโลหิต & การดูแลผู้สูงอายุเปราะบาง (สภากาชาด/พม.)',
        description: '171 รายการบันทึกกิจกรรมจิตอาสา ครองอันดับ 1 ของ Moral Credit ช่วยลดภาระงบประมาณสาธารณสุขได้กว่า 1,200 ล้านบาท/ปี',
        internalTableIds: ['moral_credit_raw_deeds', 'moral_credit_members'],
        externalTableIds: ['ext_volunteer_stats', 'ext_elderly_health_depression'],
        compatibilityScore: 93,
        summaryHeadline: 'ชุมชนที่มีเครือข่ายจิตอาสาต่อเนื่องสามารถเข้าถึงและดูแลผู้สูงอายุเปราะบางได้รวดเร็วถึง 89.4%',
        lastSynergizedAt: '2026-11-05 17:00'
      },
      {
        id: 'syn_credit_gratitude',
        dimensionId: 'gratitude',
        dimensionTitle: 'กตัญญู',
        title: 'Synergy กตัญญู x การลดความรุนแรงในครอบครัว & ทุนชีวิต (พม./สถ.)',
        description: '123 รายการบันทึกกิจกรรมกตัญญูและดูแลบุพการี ชี้อัตราการอบรมเด็กด้วยวิธีรุนแรงลดลงเหลือ 32.1% เทียบค่าเฉลี่ยชาติ 53.8%',
        internalTableIds: ['moral_credit_raw_deeds', 'moral_credit_members'],
        externalTableIds: ['ext_family_violence', 'ext_vulnerable_households'],
        compatibilityScore: 91,
        summaryHeadline: 'พฤติกรรมกตัญญูในบ้านทำหน้าที่เป็นภูมิคุ้มกันพฤติกรรม ช่วยลดความรุนแรงต่อเด็กในครอบครัวลงกว่า 21%',
        lastSynergizedAt: '2026-11-06 13:45'
      }
    ]
  },
  {
    domainId: 'moral-lecturers',
    domainTitle: 'วิทยากรคุณธรรม',
    pageId: 'policy-moral-lecturers',
    color: '#10b981',
    description: 'ทำเนียบวิทยากร โค้ช และผู้เชี่ยวชาญด้านการขับเคลื่อนคุณธรรมเชิงบูรณาการ 5,142 คนทั่วประเทศ',
    topics: [
      {
        id: 'syn_lecturers_overview',
        dimensionId: 'overview',
        dimensionTitle: 'ภาพรวม',
        title: 'Synergy ทำเนียบวิทยากร x ความต้องการวิทยากรรายภูมิภาค',
        description: 'วิเคราะห์การกระจายตัวของวิทยากรคุณธรรมเปรียบเทียบกับปัญหาเฉพาะพื้นที่ใน 77 จังหวัด',
        internalTableIds: ['moral_lecturers_directory', 'moral_lecturers_provinces'],
        externalTableIds: ['ext_traffic_accidents_provincial', 'ext_corruption_cpi'],
        compatibilityScore: 88,
        summaryHeadline: 'การจัดสรรวิทยากรตรงตามบริบทปัญหาในพื้นที่ช่วยเพิ่มประสิทธิผลของโครงการพัฒนาคุณธรรม 48%',
        lastSynergizedAt: '2026-11-05 17:15'
      },
      {
        id: 'syn_lecturers_integrity',
        dimensionId: 'integrity',
        dimensionTitle: 'ความซื่อสัตย์สุจริต',
        title: 'Synergy วิทยากรสุจริต x สถิติคดีทุจริตและดัชนี CPI/ITA (ป.ป.ช.)',
        description: 'จับคู่วิทยากรผู้เชี่ยวชาญด้านธรรมาภิบาลเข้ากับองค์กรปกครองส่วนท้องถิ่นที่ต้องการยกระดับคะแนน ITA',
        internalTableIds: ['moral_lecturers_directory'],
        externalTableIds: ['ext_corruption_cpi'],
        compatibilityScore: 87,
        summaryHeadline: 'หน่วยงานที่ผ่านการอบรมเชิงลึกจากวิทยากรคุณธรรมมีคะแนนประเมิน ITA เพิ่มขึ้นเฉลี่ย 8.4 คะแนน',
        lastSynergizedAt: '2026-11-04 11:45'
      },
      {
        id: 'syn_lecturers_sufficiency',
        dimensionId: 'sufficiency',
        dimensionTitle: 'ความพอเพียง',
        title: 'Synergy วิทยากรพอเพียง x การปลดหนี้สินครัวเรือนและวินัยการเงิน (สถ./ธปท.)',
        description: 'กระจายวิทยากรด้านเศรษฐกิจพอเพียงลงสู่พื้นที่หนี้ครัวเรือนสูงเพื่อจัดตั้งคลินิกแก้หนี้ชุมชน',
        internalTableIds: ['moral_lecturers_directory'],
        externalTableIds: ['ext_bot_financial_literacy', 'ext_vulnerable_households'],
        compatibilityScore: 89,
        summaryHeadline: 'ชุมชนที่มีวิทยากรพอเพียงประจำการสามารถปรับโครงสร้างหนี้และลดหนี้เสียได้สำเร็จถึง 58%',
        lastSynergizedAt: '2026-11-05 10:30'
      },
      {
        id: 'syn_lecturers_discipline',
        dimensionId: 'discipline',
        dimensionTitle: 'วินัยรับผิดชอบ',
        title: 'Synergy โค้ชวินัยจราจร x แผนที่จุดเสี่ยงอุบัติเหตุทางถนน (กรมควบคุมโรค/ThaiRSC)',
        description: 'แมปรายชื่อวิทยากรด้านวินัยและความปลอดภัยเข้ากับจังหวัดที่มีอัตราอุบัติเหตุสูงและจุดเสี่ยงสีแดง',
        internalTableIds: ['moral_lecturers_directory'],
        externalTableIds: ['ext_traffic_accidents_provincial', 'ext_police_crimes'],
        compatibilityScore: 90,
        summaryHeadline: 'การส่งวิทยากรลงพื้นที่จุดเสี่ยงสีแดงร่วมกับโรงเรียนช่วยลดอุบัติเหตุในกลุ่มเยาวชนได้อย่างชัดเจน 74%',
        lastSynergizedAt: '2026-11-06 15:30'
      },
      {
        id: 'syn_lecturers_gratitude',
        dimensionId: 'gratitude',
        dimensionTitle: 'ความกตัญญู',
        title: 'Synergy วิทยากรกตัญญู x การเสริมสร้างสถาบันครอบครัวอบอุ่น (พม.)',
        description: 'จัดอบรมหลักสูตรครอบครัวคุณธรรมร่มเย็นเพื่อลดความรุนแรงในบ้านและสร้างความสัมพันธ์ข้ามรุ่น',
        internalTableIds: ['moral_lecturers_directory'],
        externalTableIds: ['ext_family_violence', 'ext_elderly_living_arrangements'],
        compatibilityScore: 86,
        summaryHeadline: 'พื้นที่ที่ผ่านการขับเคลื่อนจากวิทยากรกตัญญูมีข้อร้องเรียนความรุนแรงในบ้านลดลงกว่า 35%',
        lastSynergizedAt: '2026-11-04 16:00'
      },
      {
        id: 'syn_lecturers_lifecapital',
        dimensionId: 'lifecapital',
        dimensionTitle: 'ทุนชีวิตจิตอาสา',
        title: 'Synergy วิทยากรจิตอาสา x สถิติเด็กหลุดจากระบบการศึกษา (กสศ./สพฐ.)',
        description: 'จัดสรรโค้ชวิทยากรจิตอาสาลงสู่ 15 จังหวัด White Space เพื่อค้นหาและดึงเด็กยากจนพิเศษกลับเข้าสู่ระบบ',
        internalTableIds: ['moral_lecturers_directory', 'moral_lecturers_provinces'],
        externalTableIds: ['ext_vulnerable_households', 'ext_volunteer_stats'],
        compatibilityScore: 94,
        summaryHeadline: 'วิทยากรจิตอาสาร่วมกับ กสศ. สามารถติดตามและพานักเรียนยากจนพิเศษกลับเข้าสู่ห้องเรียนได้กว่า 8,400 คน',
        lastSynergizedAt: '2026-11-06 14:00'
      }
    ]
  }
];

export function flattenCanonicalTopics() {
  const list = [];
  for (const dom of CANONICAL_SYNERGY_DOMAINS) {
    for (const t of dom.topics) {
      list.push({
        ...t,
        domainId: dom.domainId,
        domainTitle: dom.domainTitle,
        pageId: dom.pageId,
        accentColor: dom.color,
        sourceOrigin: 'canonical'
      });
    }
  }
  return list;
}

export function buildProvinceHighlightForTopic(topic, provinceFilter) {
  const targetProv = provinceFilter && provinceFilter !== 'all' ? provinceFilter : 'เชียงราย';
  const isChiangRai = targetProv.includes('เชียงราย');
  const cr = CHIANG_RAI_PROVINCIAL_BENCHMARKS;

  if (topic.domainId === 'moral-index') {
    const dimScoreMap = {
      discipline: cr.moralIndex.discipline,
      sufficiency: cr.moralIndex.sufficiency,
      honesty: cr.moralIndex.honesty,
      volunteer: cr.moralIndex.volunteer,
      gratitude: cr.moralIndex.gratitude
    };
    const score = dimScoreMap[topic.dimensionId] || cr.moralIndex.overall;
    return {
      province: targetProv,
      region: isChiangRai ? 'ภาคเหนือ' : 'ระดับประเทศ',
      fiscalYear: cr.fiscalYear,
      primaryIndicatorLabel: `คะแนน${topic.dimensionTitle || 'คุณธรรม 5 มิติ'} (${targetProv})`,
      primaryIndicatorValue: score,
      nationalBenchmark: cr.moralIndex.nationalAvg,
      deltaVsNational: Number((score - cr.moralIndex.nationalAvg).toFixed(2)),
      statusLabel: score >= cr.moralIndex.nationalAvg ? 'สูงกว่าค่าเฉลี่ยประเทศ' : 'ควรเร่งเสริมพลังพื้นที่',
      culturalOfficeAction:
        'สำนักงานวัฒนธรรมจังหวัดเชียงรายสามารถใช้ค่าชี้วัดนี้ประกอบแผนขับเคลื่อนชุมชนคุณธรรม บวร และแผนยุทธศาสตร์วัฒนธรรมจังหวัดได้ทันที'
    };
  }

  if (topic.domainId === 'life-capital') {
    const dimScoreMap = {
      self: cr.lifeCapital.self,
      family: cr.lifeCapital.family,
      wisdom: cr.lifeCapital.wisdom,
      peers: cr.lifeCapital.peers,
      community: cr.lifeCapital.community
    };
    const score = dimScoreMap[topic.dimensionId] || cr.lifeCapital.overall;
    return {
      province: targetProv,
      region: isChiangRai ? 'ภาคเหนือ' : 'ระดับประเทศ',
      fiscalYear: cr.fiscalYear,
      primaryIndicatorLabel: `ดัชนี${topic.dimensionTitle || 'ทุนชีวิต 5 พลัง'} (${targetProv})`,
      primaryIndicatorValue: score,
      nationalBenchmark: cr.lifeCapital.nationalAvg,
      deltaVsNational: Number((score - cr.lifeCapital.nationalAvg).toFixed(2)),
      statusLabel: score >= cr.lifeCapital.nationalAvg ? 'ภูมิคุ้มกันเยาวชนแข็งแกร่ง' : 'ต้องเติมเต็มพื้นที่สร้างสรรค์',
      culturalOfficeAction:
        'ใช้บูรณาการกับสภาเด็กและเยาวชน สถานศึกษา และเครือข่ายวัฒนธรรมจังหวัดเชียงรายเพื่อพัฒนาพื้นที่สร้างสรรค์ปลอดภัย'
    };
  }

  if (topic.domainId === 'moral-credit') {
    return {
      province: targetProv,
      region: isChiangRai ? 'ภาคเหนือ' : 'ระดับประเทศ',
      fiscalYear: cr.fiscalYear,
      primaryIndicatorLabel: `ดัชนีการมีส่วนร่วม Moral Credit (${targetProv})`,
      primaryIndicatorValue: cr.moralCredit.chiangRaiParticipationIndex,
      activeMembersNorth: cr.moralCredit.activeMembersInNorth,
      recordedDeedsNorth: cr.moralCredit.recordedDeedsInNorth,
      topVirtue: cr.moralCredit.topVirtue,
      statusLabel: 'เครือข่ายบันทึกความดีเติบโตต่อเนื่อง',
      culturalOfficeAction:
        'เชื่อมโยงระบบแต้มความดีเข้ากับเครือข่ายชุมชนคุณธรรมและอาสาสมัครวัฒนธรรมจังหวัดเชียงราย'
    };
  }

  if (topic.domainId === 'moral-lecturers') {
    return {
      province: targetProv,
      region: isChiangRai ? 'ภาคเหนือ' : 'ระดับประเทศ',
      fiscalYear: cr.fiscalYear,
      primaryIndicatorLabel: `จำนวนวิทยากรคุณธรรมประจำจังหวัด (${targetProv})`,
      primaryIndicatorValue: cr.moralLecturers.chiangRaiLecturerCount,
      unit: 'คน',
      rankLabel: cr.moralLecturers.nationalRankLabel,
      activeNetworks: cr.moralLecturers.activeNetworks,
      statusLabel: 'ศูนย์กลางวิทยากรพี่เลี้ยงภาคเหนือตอนบน',
      culturalOfficeAction:
        'สามารถเรียกใช้เครือข่ายวิทยากรคุณธรรมจังหวัดเชียงราย (404 คน) เป็นพี่เลี้ยงถ่ายทอดองค์ความรู้ข้ามอำเภอและจังหวัดใกล้เคียง'
    };
  }

  return {
    province: targetProv,
    region: isChiangRai ? 'ภาคเหนือ' : 'ระดับประเทศ',
    fiscalYear: cr.fiscalYear,
    primaryIndicatorLabel: `ดัชนีความเข้ากันได้ Synergy (${topic.domainTitle})`,
    primaryIndicatorValue: topic.compatibilityScore || 85,
    statusLabel: 'พร้อมใช้งานเชื่อมโยงข้อมูลเชิงพื้นที่',
    culturalOfficeAction:
      'นำผลลัพธ์ JSON จาก API ไปต่อยอดบนแดชบอร์ดหรือรายงานสถานการณ์วัฒนธรรมจังหวัดเชียงรายได้ทันที'
  };
}

/**
 * Assemble unified, documented JSON response for GET /api/v1/synergy/topics/:initiativeId
 */
export function buildEnrichedTopicApiPayload({
  topic,
  provinceFilter,
  dashboardRecord,
  provinceDatasetRows = [],
  includeRaw = false,
  agency
}) {
  const spec = dashboardRecord?.dashboardSpec || null;
  const synergySummary = dashboardRecord?.synergySummary || null;
  const highlight = buildProvinceHighlightForTopic(topic, provinceFilter);

  const kpis =
    Array.isArray(spec?.kpis) && spec.kpis.length > 0
      ? spec.kpis.map((k) => ({
          title: k.title,
          value: k.formattedValue,
          unit: k.unit || '',
          subtitle: k.subtitle || ''
        }))
      : [
          {
            title: 'คะแนนความเข้ากันได้ (Synergy Compatibility)',
            value: `${topic.compatibilityScore || 88}%`,
            unit: '%',
            subtitle: 'ระดับความพร้อมเชื่อมโยงข้อมูล 2 ฝั่ง'
          },
          {
            title: highlight.primaryIndicatorLabel,
            value: String(highlight.primaryIndicatorValue),
            unit: highlight.unit || 'คะแนน',
            subtitle: highlight.statusLabel
          },
          {
            title: 'ชุดข้อมูลศูนย์คุณธรรมต้นทาง',
            value: String((topic.internalTableIds || []).length),
            unit: 'ตาราง',
            subtitle: (topic.internalTableIds || []).join(', ') || 'DB-MDC'
          },
          {
            title: 'ชุดข้อมูลหน่วยงานภายนอกร่วมวิเคราะห์',
            value: String((topic.externalTableIds || []).length),
            unit: 'ชุดข้อมูล',
            subtitle: (topic.externalTableIds || []).join(', ') || 'External Pool'
          }
        ];

  const chartData =
    Array.isArray(spec?.charts) && spec.charts.length > 0
      ? spec.charts.map((ch) => ({
          chartTitle: ch.title,
          chartType: ch.chartType,
          xKey: ch.xKey,
          series: (ch.series || []).map((s) => ({ key: s.key, label: s.label, unit: s.unit || '' })),
          data: (ch.data || []).slice(0, 30)
        }))
      : [
          {
            chartTitle: `ภาพรวมเทียบเคียง ${topic.title} (${provinceFilter === 'all' ? 'รายภูมิภาค' : `เน้นจังหวัด${provinceFilter}`})`,
            chartType: 'bar',
            xKey: 'area',
            series: [
              { key: 'mdcScore', label: 'ดัชนีฝั่งศูนย์คุณธรรม', unit: 'คะแนน' },
              { key: 'synergyIndex', label: 'ดัชนีผลลัพธ์ร่วม Synergy', unit: '%' }
            ],
            data: [
              { area: 'เชียงราย', mdcScore: 82.4, synergyIndex: topic.compatibilityScore || 89 },
              { area: 'ค่าเฉลี่ยภาคเหนือ', mdcScore: 80.1, synergyIndex: Math.max(70, (topic.compatibilityScore || 89) - 3) },
              { area: 'ค่าเฉลี่ยทั้งประเทศ', mdcScore: 78.6, synergyIndex: Math.max(68, (topic.compatibilityScore || 89) - 5) }
            ]
          }
        ];

  return {
    ok: true,
    apiVersion: 'v1',
    generatedAt: new Date().toISOString(),
    agency: {
      code: agency.agencyCode,
      name: agency.agencyName,
      province: agency.province
    },
    provinceFilter: provinceFilter || 'all',
    topic: {
      id: topic.id,
      title: topic.title,
      domainId: topic.domainId,
      domainTitle: topic.domainTitle,
      dimensionId: topic.dimensionId,
      dimensionTitle: topic.dimensionTitle,
      description: topic.description || '',
      compatibilityScore: Number(dashboardRecord?.compatibilityScore || topic.compatibilityScore || 85),
      summaryHeadline:
        synergySummary?.executiveSummary ||
        spec?.executiveSummary ||
        topic.summaryHeadline ||
        '',
      isPublished: Boolean(dashboardRecord?.isPublished || topic.sourceOrigin === 'canonical'),
      lastSynergizedAt: dashboardRecord?.updatedAt || topic.lastSynergizedAt || new Date().toISOString(),
      internalTableIds: topic.internalTableIds || [],
      externalTableIds: topic.externalTableIds || []
    },
    kpis,
    executiveSummary:
      spec?.executiveSummary ||
      synergySummary?.executiveSummary ||
      topic.summaryHeadline ||
      topic.description,
    keyInsights:
      Array.isArray(spec?.keyInsights) && spec.keyInsights.length > 0
        ? spec.keyInsights
        : [
            topic.summaryHeadline,
            highlight.culturalOfficeAction
          ].filter(Boolean),
    provinceHighlight: highlight,
    chartData,
    matchedCentralDatasetRecordsCount: provinceDatasetRows.length,
    ...(includeRaw ? { rawProvinceRecords: provinceDatasetRows.slice(0, 50) } : {}),
    sources: {
      database: 'DB-MDC (PostgreSQL)',
      internalTables: topic.internalTableIds || [],
      externalTables: topic.externalTableIds || [],
      hasGeneratedAiDashboard: Boolean(spec)
    }
  };
}
