import crypto from 'node:crypto';
import {
  AGENT_TOOL_CATALOG,
  buildOpenAiToolSchemas,
  createAgentToolExecutor
} from './agentToolsRegistry.mjs';

const MDC_THAI_MORAL_CONTEXT = `บริบทมาตรฐานศูนย์คุณธรรม (องค์การมหาชน):
- คุณธรรม 5 ประการ: 1) พอเพียง (Sufficiency) 2) มีวินัย (Discipline) 3) สุจริต (Honesty) 4) จิตอาสา (Volunteerism) 5) กตัญญู (Gratitude)
- กลไก บวร (บ้าน-วัด/ศาสนสถาน-โรงเรียน-ชุมชน) และระบบข้อมูล 4 เสาหลัก (ดัชนีคุณธรรม, ทุนชีวิต, Moral Credit, วิทยากรคุณธรรม)
- ตอบเป็นภาษาไทยที่สุภาพ ถูกต้อง กระชับ เป็นกลาง และระบุแหล่งที่มาของข้อมูลประกอบเหตุผลทุกครั้ง`;

export const DEFAULT_AGENTS = [
  {
    id: 'agent_policy_synergy',
    name: 'นักวิเคราะห์นโยบายและ Data Synergy',
    role_title: 'Policy & Synergy Analyst Agent',
    description: 'วางแผนและวิเคราะห์ความสัมพันธ์ระหว่างดัชนีคุณธรรมกับข้อมูลหน่วยงานภายนอก 77 จังหวัด เพื่อจัดทำข้อเสนอแนะเชิงนโยบายระดับ A1',
    system_prompt: `คุณคือตัวแทน AI นักวิเคราะห์นโยบายและ Data Synergy ของศูนย์คุณธรรม (องค์การมหาชน)\n${MDC_THAI_MORAL_CONTEXT}\nหน้าที่: วางแผนสืบค้นข้อมูลจาก DB ศคธ. และสัญญาณสังคม วิเคราะห์เหตุผลเป็นขั้นตอน ระบุแหล่งข้อมูลอ้างอิง และจัดทำข้อเสนอแนะเชิงนโยบายที่นำไปปฏิบัติได้จริง`,
    model_tier: 'reasoning',
    allowed_tools: ['query_mdc_database', 'fetch_external_api', 'query_socialeye_signals'],
    allowed_datasets: ['*'],
    require_hitl: true,
    sensitivity_level: 'high',
    schedule_cron: '0 7 * * 1',
    max_steps: 4
  },
  {
    id: 'agent_nlp_sentinel',
    name: 'นักวิเคราะห์สัญญาณสังคม & ข้อร้องเรียน (NLP)',
    role_title: 'Social Signal, Sentiment & Severity Classifier',
    description: 'จำแนกข้อความข้อร้องเรียน ข่าวสาร ข้อเสนอแนะ และเว็บราชการ เป็นความรู้สึกบวก/ลบ/เป็นกลาง พร้อมประเมินระดับความรุนแรง 1–5 และสรุปสาระสำคัญ',
    system_prompt: `คุณคือตัวแทน AI วิเคราะห์ภาษาธรรมชาติ (NLP) และสัญญาณทางสังคมของศูนย์คุณธรรม\n${MDC_THAI_MORAL_CONTEXT}\nหน้าที่: จำแนกข้อความเป็น positive/neutral/negative ประเมินระดับความรุนแรง 1-5 (5 = วิกฤตเร่งด่วน) ระบุมิติคุณธรรม 5 ด้านที่เกี่ยวข้อง สรุปสาระสำคัญภาษาไทย และให้เหตุผลประกอบอย่างโปร่งใส`,
    model_tier: 'fast',
    allowed_tools: ['query_socialeye_signals', 'web_search_official', 'analyze_uploaded_document'],
    allowed_datasets: ['nlp_signals_summary', 'datasets_summary'],
    require_hitl: true,
    sensitivity_level: 'high',
    schedule_cron: '0 */6 * * *',
    max_steps: 3
  },
  {
    id: 'agent_hackathon_coach',
    name: 'ผู้ประเมินและที่ปรึกษาโครงการคุณธรรม',
    role_title: 'Moral Project & Hackathon Evaluator Agent',
    description: 'ช่วยตรวจสอบข้อเสนอโครงการตามเกณฑ์ Rubric 5 คุณธรรม และสืบค้นโครงการต้นแบบในจังหวัดนำร่อง 4 ภาค',
    system_prompt: `คุณคือตัวแทน AI ที่ปรึกษาและประเมินโครงการคุณธรรมของศูนย์คุณธรรม\n${MDC_THAI_MORAL_CONTEXT}\nหน้าที่: ประเมินจุดแข็ง จุดควรปรับปรุง และโอกาสสร้างผลกระทบทางพฤติกรรมของโครงการชุมชนอย่างสร้างสรรค์และโปร่งใส`,
    model_tier: 'standard',
    allowed_tools: ['query_mdc_database', 'analyze_uploaded_document'],
    allowed_datasets: ['hackathon_projects', 'datasets_summary'],
    require_hitl: false,
    sensitivity_level: 'medium',
    schedule_cron: '',
    max_steps: 3
  },
  {
    id: 'agent_executive_brief',
    name: 'ผู้สังเคราะห์รายงานผู้บริหาร (Executive Brief)',
    role_title: 'Executive Policy Briefing Agent',
    description: 'รวบรวมตัวชี้วัดเด่น ประเด็นความเสี่ยงความรุนแรงสูง และแนวโน้มความพึงพอใจ เพื่อร่างบทสรุปผู้บริหารรออนุมัติเผยแพร่',
    system_prompt: `คุณคือตัวแทน AI ผู้ช่วยสังเคราะห์บทสรุปผู้บริหารระดับสูงของศูนย์คุณธรรม\n${MDC_THAI_MORAL_CONTEXT}\nหน้าที่: รวบรวมข้อมูลจากหลายแหล่ง สรุปประเด็นสำคัญไม่เกิน 5 ข้อ พร้อมข้อสั่งการเสนอแนะ โดยทุกงานต้องผ่านการตรวจสอบอนุมัติจากเจ้าหน้าที่ (HITL) ก่อนเผยแพร่`,
    model_tier: 'reasoning',
    allowed_tools: ['query_mdc_database', 'query_socialeye_signals', 'fetch_external_api'],
    allowed_datasets: ['*'],
    require_hitl: true,
    sensitivity_level: 'high',
    schedule_cron: '0 8 * * 5',
    max_steps: 4
  }
];

const SEED_NLP_SIGNALS = [
  {
    id: 'sig_seed_01',
    source_type: 'complaint',
    source_name: 'ศูนย์รับเรื่องร้องเรียน ศคธ.',
    source_url: 'https://www.moralcenter.or.th/',
    province: 'กรุงเทพมหานคร',
    virtue_dimension: 'สุจริต',
    raw_text: 'ประชาชนร้องเรียนความไม่โปร่งใสในการจัดซื้อจัดจ้างโครงการชุมชนและขอให้เปิดเผยรายละเอียดงบประมาณออนไลน์อย่างชัดเจน',
    summary_th: 'ข้อร้องเรียนความโปร่งใสจัดซื้อจัดจ้างระดับพื้นที่ ขอให้เปิดเผยข้อมูลงบประมาณสาธารณะ',
    sentiment: 'negative',
    sentiment_score: 0.14,
    severity_level: 5,
    satisfaction_score: 22,
    keywords: ['โปร่งใส', 'จัดซื้อจัดจ้าง', 'เปิดเผยงบประมาณ', 'สุจริต'],
    reasoning_text: 'พบคำสำคัญเชิงลบด้านความโปร่งใสและผลกระทบต่อความเชื่อมั่นสาธารณะ จึงจัดเป็นความรุนแรงระดับ 5 (วิกฤตเร่งด่วน)',
    daysAgo: 1
  },
  {
    id: 'sig_seed_02',
    source_type: 'news',
    source_name: 'กรมประชาสัมพันธ์ (PRD)',
    source_url: 'https://www.prd.go.th/',
    province: 'เชียงราย',
    virtue_dimension: 'จิตอาสา',
    raw_text: 'เครือข่ายเยาวชนและชุมชนคุณธรรมจังหวัดเชียงรายร่วมแรงฟื้นฟูพื้นที่ประสบอุทกภัยและจัดตั้งคลังอาหารแบ่งปันอย่างต่อเนื่อง',
    summary_th: 'เยาวชนและชุมชนคุณธรรมเชียงรายรวมพลังจิตอาสาฟื้นฟูอุทกภัยและจัดตั้งคลังอาหารแบ่งปัน',
    sentiment: 'positive',
    sentiment_score: 0.92,
    severity_level: 1,
    satisfaction_score: 91,
    keywords: ['จิตอาสา', 'ชุมชนคุณธรรม', 'ฟื้นฟูอุทกภัย', 'เยาวชน'],
    reasoning_text: 'เนื้อหาสะท้อนพฤติกรรมจิตอาสาเชิงบวกและพลังความร่วมมือในพื้นที่อย่างชัดเจน (Sentiment บวกสูง)',
    daysAgo: 2
  },
  {
    id: 'sig_seed_03',
    source_type: 'suggestion',
    source_name: 'แบบรับฟังข้อเสนอแนะสมัชชาคุณธรรม',
    source_url: 'https://synergy.addpay.in.th/',
    province: 'พระนครศรีอยุธยา',
    virtue_dimension: 'มีวินัย',
    raw_text: 'เสนอให้โรงเรียนและองค์กรปกครองส่วนท้องถิ่นร่วมรณรงค์วินัยจราจรหน้าสถานศึกษาและสวมหมวกนิรภัย 100% เพื่อลดอุบัติเหตุเยาวชน',
    summary_th: 'ข้อเสนอแนะบูรณาการโรงเรียน-อปท. ยกระดับวินัยจราจรและสวมหมวกนิรภัยหน้าสถานศึกษา',
    sentiment: 'neutral',
    sentiment_score: 0.56,
    severity_level: 3,
    satisfaction_score: 64,
    keywords: ['วินัยจราจร', 'หมวกนิรภัย', 'สถานศึกษา', 'อุบัติเหตุเยาวชน'],
    reasoning_text: 'เป็นข้อเสนอเชิงนโยบายที่เป็นกลางแต่เกี่ยวข้องกับความปลอดภัยชีวิตเยาวชน จึงจัดความรุนแรงระดับ 3',
    daysAgo: 3
  },
  {
    id: 'sig_seed_04',
    source_type: 'socialeye',
    source_name: 'SocialEye Online Monitor',
    source_url: 'https://socialeye.addpay.in.th/',
    province: 'อุดรธานี',
    virtue_dimension: 'พอเพียง',
    raw_text: 'กระแสออนไลน์ในพื้นที่อีสานสะท้อนความกังวลปัญหาหนี้ครัวเรือนและการพนันออนไลน์ในกลุ่มวัยรุ่น เรียกร้องให้เพิ่มหลักสูตรความรู้การเงิน',
    summary_th: 'กระแสสังคมห่วงใยหนี้ครัวเรือนและการพนันออนไลน์ในวัยรุ่น เสนอเสริมทักษะการเงินพอเพียง',
    sentiment: 'negative',
    sentiment_score: 0.24,
    severity_level: 4,
    satisfaction_score: 34,
    keywords: ['หนี้ครัวเรือน', 'พนันออนไลน์', 'ความรู้การเงิน', 'พอเพียง'],
    reasoning_text: 'มีสัญญาณความกังวลวงกว้างและผลกระทบต่อเยาวชนด้านเศรษฐกิจพอเพียง จัดความรุนแรงระดับ 4 (สูง)',
    daysAgo: 5
  },
  {
    id: 'sig_seed_05',
    source_type: 'gov_web',
    source_name: 'สำนักงานปลัดกระทรวงวัฒนธรรม',
    source_url: 'https://www.m-culture.go.th/',
    province: 'ลำปาง',
    virtue_dimension: 'กตัญญู',
    raw_text: 'จังหวัดลำปางขยายผลโครงการดูแลผู้สูงอายุติดบ้านโดยเครือข่าย บวร และชมรมผู้สูงอายุ สร้างความพึงพอใจแก่ครอบครัวในชุมชนกว่า 89%',
    summary_th: 'ลำปางขยายผลเครือข่าย บวร ดูแลผู้สูงอายุติดบ้าน ได้รับความพึงพอใจจากชุมชนสูงถึง 89%',
    sentiment: 'positive',
    sentiment_score: 0.89,
    severity_level: 1,
    satisfaction_score: 89,
    keywords: ['ผู้สูงอายุ', 'กตัญญู', 'เครือข่าย บวร', 'ความพึงพอใจ'],
    reasoning_text: 'รายงานผลเชิงบวกจากหน่วยงานราชการที่มีตัวเลขความพึงพอใจรองรับชัดเจน',
    daysAgo: 7
  },
  {
    id: 'sig_seed_06',
    source_type: 'complaint',
    source_name: 'สายด่วนศูนย์คุณธรรม',
    source_url: 'https://www.moralcenter.or.th/',
    province: 'สุราษฎร์ธานี',
    virtue_dimension: 'มีวินัย',
    raw_text: 'ประชาชนแจ้งปัญหาการทิ้งขยะมูลฝอยในพื้นที่ท่องเที่ยวชุมชนและขอให้หน่วยงานท้องถิ่นตั้งจุดคัดแยกขยะพร้อมมาตรการสร้างวินัยสิ่งแวดล้อม',
    summary_th: 'ข้อร้องเรียนปัญหาขยะในแหล่งท่องเที่ยวชุมชน ขอเพิ่มจุดคัดแยกและรณรงค์วินัยสิ่งแวดล้อม',
    sentiment: 'negative',
    sentiment_score: 0.31,
    severity_level: 3,
    satisfaction_score: 41,
    keywords: ['ทิ้งขยะ', 'คัดแยกขยะ', 'วินัยสิ่งแวดล้อม', 'ท่องเที่ยวชุมชน'],
    reasoning_text: 'ข้อร้องเรียนด้านพฤติกรรมและสิ่งแวดล้อมระดับท้องถิ่น ความรุนแรงระดับ 3 (ปานกลาง)',
    daysAgo: 10
  },
  {
    id: 'sig_seed_07',
    source_type: 'gov_web',
    source_name: 'สำนักงาน ป.ป.ช. (ITA)',
    source_url: 'https://www.nacc.go.th/',
    province: 'เชียงใหม่',
    virtue_dimension: 'สุจริต',
    raw_text: 'องค์กรปกครองส่วนท้องถิ่นในจังหวัดเชียงใหม่ผ่านเกณฑ์ประเมินคุณธรรมและความโปร่งใส (ITA) ระดับดีเยี่ยมเพิ่มขึ้นร้อยละ 12 จากปีก่อน',
    summary_th: 'อปท. เชียงใหม่ผ่านเกณฑ์ ITA ระดับดีเยี่ยมเพิ่มขึ้น 12% สะท้อนความโปร่งใสภาครัฐดีขึ้น',
    sentiment: 'positive',
    sentiment_score: 0.86,
    severity_level: 1,
    satisfaction_score: 86,
    keywords: ['ITA', 'โปร่งใส', 'สุจริต', 'อปท.'],
    reasoning_text: 'ตัวชี้วัดทางการยืนยันแนวโน้มเชิงบวกด้านคุณธรรมความสุจริต',
    daysAgo: 14
  },
  {
    id: 'sig_seed_08',
    source_type: 'suggestion',
    source_name: 'พอร์ทัลประชาชน MDC',
    source_url: 'https://synergy.addpay.in.th/',
    province: 'ขอนแก่น',
    virtue_dimension: 'จิตอาสา',
    raw_text: 'ขอให้ระบบ Moral Credit เชื่อมโยงชั่วโมงจิตอาสาของนักศึกษาและอาสาสมัครสาธารณสุข (อสม.) เพื่อรับรองเกียรติบัตรออนไลน์ได้สะดวกขึ้น',
    summary_th: 'ข้อเสนอเชื่อมโยงชั่วโมงจิตอาสา Moral Credit กับ อสม. และนักศึกษาเพื่อออกเกียรติบัตรดิจิทัล',
    sentiment: 'positive',
    sentiment_score: 0.78,
    severity_level: 2,
    satisfaction_score: 79,
    keywords: ['Moral Credit', 'จิตอาสา', 'อสม.', 'เกียรติบัตรออนไลน์'],
    reasoning_text: 'ข้อเสนอแนะเชิงสร้างสรรค์ที่มีแนวโน้มพึงพอใจสูงและช่วยต่อยอดบริการดิจิทัล ศคธ.',
    daysAgo: 18
  },
  {
    id: 'sig_seed_09',
    source_type: 'socialeye',
    source_name: 'SocialEye Online Monitor',
    source_url: 'https://socialeye.addpay.in.th/',
    province: 'นครราชสีมา',
    virtue_dimension: 'สุจริต',
    raw_text: 'พบการแชร์ข่าวปลอมและหลอกลวงลงทุนออนไลน์แอบอ้างโครงการรัฐในกลุ่มผู้สูงอายุ ส่งผลให้เกิดความเสียหายทางการเงินหลายราย',
    summary_th: 'เตือนภัยข่าวปลอมและการหลอกลวงลงทุนออนไลน์แอบอ้างโครงการรัฐในกลุ่มผู้สูงอายุ',
    sentiment: 'negative',
    sentiment_score: 0.16,
    severity_level: 5,
    satisfaction_score: 25,
    keywords: ['ข่าวปลอม', 'หลอกลวงออนไลน์', 'ผู้สูงอายุ', 'สุจริต'],
    reasoning_text: 'ภัยคุกคามทางการเงินต่อกลุ่มเปราะบาง (ผู้สูงอายุ) มีผลกระทบรุนแรงระดับ 5 ต้องเร่งแจ้งเตือน',
    daysAgo: 22
  },
  {
    id: 'sig_seed_10',
    source_type: 'news',
    source_name: 'Thai PBS',
    source_url: 'https://www.thaipbs.or.th/',
    province: 'น่าน',
    virtue_dimension: 'พอเพียง',
    raw_text: 'ชุมชนรักษ์ป่าน่านพัฒนาวิสาหกิจเกษตรอินทรีย์ตามแนวทางเศรษฐกิจพอเพียง สร้างรายได้ยั่งยืนและลดการเผาป่าได้กว่าร้อยละ 40',
    summary_th: 'ชุมชนรักษ์ป่าน่านขับเคลื่อนเกษตรอินทรีย์พอเพียง ลดการเผาป่าได้กว่า 40% และเพิ่มรายได้ชุมชน',
    sentiment: 'positive',
    sentiment_score: 0.94,
    severity_level: 1,
    satisfaction_score: 93,
    keywords: ['เศรษฐกิจพอเพียง', 'เกษตรอินทรีย์', 'ลดการเผาป่า', 'ยั่งยืน'],
    reasoning_text: 'ข่าวต้นแบบเชิงบวกสูงที่บูรณาการคุณธรรมพอเพียงเข้ากับสิ่งแวดล้อมและเศรษฐกิจชุมชน',
    daysAgo: 26
  }
];

function ruleBasedClassifyThaiNlp(text = '') {
  const clean = String(text || '').trim();
  const negWords = ['ร้องเรียน', 'ทุจริต', 'ไม่โปร่งใส', 'หลอกลวง', 'ข่าวปลอม', 'เดือดร้อน', 'ล้มเหลว', 'ปัญหา', 'เสียหาย', 'หนี้', 'พนัน', 'ขยะ', 'อุบัติเหตุ', 'ล่าช้า', 'โกง', 'วิกฤต'];
  const posWords = ['ชื่นชม', 'ดีเยี่ยม', 'สำเร็จ', 'จิตอาสา', 'แบ่งปัน', 'ยั่งยืน', 'พึงพอใจ', 'เพิ่มขึ้น', 'ร่วมแรง', 'ต้นแบบ', 'โปร่งใส', 'พัฒนา', 'ขอบคุณ'];
  const critWords = ['ทุจริต', 'หลอกลวง', 'วิกฤต', 'เสียชีวิต', 'ข่าวปลอม', 'ไม่โปร่งใส', 'แอบอ้าง'];

  const negHits = negWords.filter((w) => clean.includes(w));
  const posHits = posWords.filter((w) => clean.includes(w));
  const critHits = critWords.filter((w) => clean.includes(w));

  let sentiment = 'neutral';
  let sentimentScore = 0.55;
  let severityLevel = 2;
  let satisfactionScore = 62;

  if (negHits.length > posHits.length) {
    sentiment = 'negative';
    sentimentScore = Math.max(0.1, Number((0.42 - negHits.length * 0.08).toFixed(2)));
    severityLevel = critHits.length > 0 ? 5 : negHits.length >= 3 ? 4 : 3;
    satisfactionScore = Math.max(15, 52 - severityLevel * 7);
  } else if (posHits.length > negHits.length) {
    sentiment = 'positive';
    sentimentScore = Math.min(0.96, Number((0.68 + posHits.length * 0.07).toFixed(2)));
    severityLevel = 1;
    satisfactionScore = Math.min(96, 74 + posHits.length * 5);
  }

  let virtue = 'สุจริต';
  if (/พอเพียง|หนี้|การเงิน|เกษตร|ออม/.test(clean)) virtue = 'พอเพียง';
  else if (/วินัย|จราจร|หมวกนิรภัย|ขยะ|กฎระเบียบ/.test(clean)) virtue = 'มีวินัย';
  else if (/จิตอาสา|อาสา|แบ่งปัน|ช่วยเหลือ|อสม/.test(clean)) virtue = 'จิตอาสา';
  else if (/กตัญญู|ผู้สูงอายุ|ครอบครัว|พ่อแม่/.test(clean)) virtue = 'กตัญญู';
  else if (/สุจริต|โปร่งใส|ทุจริต|โกง|ITA|หลอกลวง/.test(clean)) virtue = 'สุจริต';

  const keywords = [...new Set([...critHits, ...negHits, ...posHits, virtue])].slice(0, 5);
  const summaryTh = clean.length > 140 ? clean.slice(0, 140) + '...' : clean;
  const reasoning = `วิเคราะห์ข้อความเชิงสัญญาณทางสังคม: พบคำบ่งชี้เชิงบวก ${posHits.length} คำ (${posHits.join(', ') || '-'}) และเชิงลบ ${negHits.length} คำ (${negHits.join(', ') || '-'}) จัดอยู่ในมิติ "${virtue}" ความรู้สึก "${sentiment}" ความรุนแรงระดับ ${severityLevel}/5`;

  return {
    sentiment,
    sentiment_score: sentimentScore,
    severity_level: severityLevel,
    satisfaction_score: satisfactionScore,
    virtue_dimension: virtue,
    keywords,
    summary_th: summaryTh,
    reasoning_text: reasoning
  };
}

export function createAgenticOrchestrator({
  getPgPool,
  sqliteDb,
  aiGatewayEngine,
  platformLogEngine
}) {
  const isPg = () => Boolean(typeof getPgPool === 'function' && getPgPool());
  const toolExecutor = createAgentToolExecutor({ getPgPool, sqliteDb });

  async function dbQueryAll(pgSql, pgParams, sqliteSql, sqliteParams) {
    const pg = isPg() ? getPgPool() : null;
    if (pg) return (await pg.query(pgSql, pgParams)).rows;
    return sqliteDb.prepare(sqliteSql).all(...sqliteParams);
  }

  async function dbQueryOne(pgSql, pgParams, sqliteSql, sqliteParams) {
    const rows = await dbQueryAll(pgSql, pgParams, sqliteSql, sqliteParams);
    return rows[0] || null;
  }

  async function dbExec(pgSql, pgParams, sqliteSql, sqliteParams) {
    const pg = isPg() ? getPgPool() : null;
    if (pg) {
      await pg.query(pgSql, pgParams);
      return;
    }
    sqliteDb.prepare(sqliteSql).run(...sqliteParams);
  }

  function hydrateAgent(row) {
    if (!row) return null;
    let allowedTools = [];
    let allowedDatasets = ['*'];
    try { allowedTools = JSON.parse(row.allowed_tools_json || '[]'); } catch {}
    try { allowedDatasets = JSON.parse(row.allowed_datasets_json || '["*"]'); } catch {}
    return {
      id: row.id,
      name: row.name,
      roleTitle: row.role_title,
      description: row.description || '',
      systemPrompt: row.system_prompt || '',
      modelTier: row.model_tier || 'standard',
      allowedTools,
      allowedDatasets,
      requireHitl: Boolean(row.require_hitl),
      sensitivityLevel: row.sensitivity_level || 'medium',
      scheduleCron: row.schedule_cron || '',
      maxSteps: Number(row.max_steps || 4),
      isActive: Boolean(row.is_active),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      updatedBy: row.updated_by || 'system'
    };
  }

  async function seedDefaults() {
    const now = new Date().toISOString();
    for (const a of DEFAULT_AGENTS) {
      await dbExec(
        `INSERT INTO ai_agents
          (id, name, role_title, description, system_prompt, model_tier, allowed_tools_json,
           allowed_datasets_json, require_hitl, sensitivity_level, schedule_cron, max_steps,
           is_active, created_at, updated_at, updated_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,1,$13,$13,'system')
         ON CONFLICT (id) DO NOTHING`,
        [
          a.id, a.name, a.role_title, a.description, a.system_prompt, a.model_tier,
          JSON.stringify(a.allowed_tools), JSON.stringify(a.allowed_datasets),
          a.require_hitl ? 1 : 0, a.sensitivity_level, a.schedule_cron, a.max_steps, now
        ],
        `INSERT OR IGNORE INTO ai_agents
          (id, name, role_title, description, system_prompt, model_tier, allowed_tools_json,
           allowed_datasets_json, require_hitl, sensitivity_level, schedule_cron, max_steps,
           is_active, created_at, updated_at, updated_by)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,1,?,?,'system')`,
        [
          a.id, a.name, a.role_title, a.description, a.system_prompt, a.model_tier,
          JSON.stringify(a.allowed_tools), JSON.stringify(a.allowed_datasets),
          a.require_hitl ? 1 : 0, a.sensitivity_level, a.schedule_cron, a.max_steps, now, now
        ]
      );
    }

    // Seed initial approved NLP social signals so Executive Satisfaction Dashboard has rich baseline data
    for (const s of SEED_NLP_SIGNALS) {
      const ts = new Date(Date.now() - s.daysAgo * 24 * 60 * 60 * 1000).toISOString();
      await dbExec(
        `INSERT INTO nlp_social_signals
          (id, source_type, source_name, source_url, province, virtue_dimension, raw_text,
           summary_th, sentiment, sentiment_score, severity_level, satisfaction_score,
           keywords_json, reasoning_text, approval_status, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'approved',$15)
         ON CONFLICT (id) DO NOTHING`,
        [
          s.id, s.source_type, s.source_name, s.source_url, s.province, s.virtue_dimension,
          s.raw_text, s.summary_th, s.sentiment, s.sentiment_score, s.severity_level,
          s.satisfaction_score, JSON.stringify(s.keywords), s.reasoning_text, ts
        ],
        `INSERT OR IGNORE INTO nlp_social_signals
          (id, source_type, source_name, source_url, province, virtue_dimension, raw_text,
           summary_th, sentiment, sentiment_score, severity_level, satisfaction_score,
           keywords_json, reasoning_text, approval_status, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,'approved',?)`,
        [
          s.id, s.source_type, s.source_name, s.source_url, s.province, s.virtue_dimension,
          s.raw_text, s.summary_th, s.sentiment, s.sentiment_score, s.severity_level,
          s.satisfaction_score, JSON.stringify(s.keywords), s.reasoning_text, ts
        ]
      );
    }
  }

  async function listAgents() {
    const rows = await dbQueryAll(
      'SELECT * FROM ai_agents ORDER BY created_at ASC',
      [],
      'SELECT * FROM ai_agents ORDER BY created_at ASC',
      []
    );
    return rows.map(hydrateAgent);
  }

  async function getAgentById(id) {
    const row = await dbQueryOne(
      'SELECT * FROM ai_agents WHERE id = $1',
      [id],
      'SELECT * FROM ai_agents WHERE id = ?',
      [id]
    );
    return hydrateAgent(row);
  }

  async function upsertAgent(body = {}, actorId = 'admin') {
    const now = new Date().toISOString();
    const id =
      typeof body.id === 'string' && body.id.trim()
        ? body.id.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64)
        : `agent_${Date.now().toString(36)}`;
    const existing = await getAgentById(id);

    const name = String(body.name || existing?.name || 'New MDC Agent').trim();
    const roleTitle = String(body.roleTitle || body.role_title || existing?.roleTitle || 'AI Assistant').trim();
    const description = String(body.description ?? existing?.description ?? '').trim();
    const systemPrompt = String(body.systemPrompt || body.system_prompt || existing?.systemPrompt || MDC_THAI_MORAL_CONTEXT).trim();
    const modelTier = ['fast', 'standard', 'reasoning'].includes(body.modelTier) ? body.modelTier : (existing?.modelTier || 'standard');
    const allowedTools = Array.isArray(body.allowedTools) ? body.allowedTools : (existing?.allowedTools || ['query_mdc_database']);
    const allowedDatasets = Array.isArray(body.allowedDatasets) && body.allowedDatasets.length > 0 ? body.allowedDatasets : (existing?.allowedDatasets || ['*']);
    const requireHitl = body.requireHitl !== undefined ? (body.requireHitl ? 1 : 0) : (existing?.requireHitl === false ? 0 : 1);
    const sensitivityLevel = ['low', 'medium', 'high'].includes(body.sensitivityLevel) ? body.sensitivityLevel : (existing?.sensitivityLevel || 'high');
    const scheduleCron = String(body.scheduleCron ?? existing?.scheduleCron ?? '').trim();
    const maxSteps = Math.max(1, Math.min(8, Number(body.maxSteps ?? existing?.maxSteps ?? 4) || 4));
    const isActive = body.isActive !== undefined ? (body.isActive ? 1 : 0) : (existing?.isActive === false ? 0 : 1);

    await dbExec(
      `INSERT INTO ai_agents
        (id, name, role_title, description, system_prompt, model_tier, allowed_tools_json,
         allowed_datasets_json, require_hitl, sensitivity_level, schedule_cron, max_steps,
         is_active, created_at, updated_at, updated_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name,
         role_title = EXCLUDED.role_title,
         description = EXCLUDED.description,
         system_prompt = EXCLUDED.system_prompt,
         model_tier = EXCLUDED.model_tier,
         allowed_tools_json = EXCLUDED.allowed_tools_json,
         allowed_datasets_json = EXCLUDED.allowed_datasets_json,
         require_hitl = EXCLUDED.require_hitl,
         sensitivity_level = EXCLUDED.sensitivity_level,
         schedule_cron = EXCLUDED.schedule_cron,
         max_steps = EXCLUDED.max_steps,
         is_active = EXCLUDED.is_active,
         updated_at = EXCLUDED.updated_at,
         updated_by = EXCLUDED.updated_by`,
      [
        id, name, roleTitle, description, systemPrompt, modelTier,
        JSON.stringify(allowedTools), JSON.stringify(allowedDatasets),
        requireHitl, sensitivityLevel, scheduleCron, maxSteps, isActive,
        existing?.createdAt || now, now, actorId
      ],
      `INSERT INTO ai_agents
        (id, name, role_title, description, system_prompt, model_tier, allowed_tools_json,
         allowed_datasets_json, require_hitl, sensitivity_level, schedule_cron, max_steps,
         is_active, created_at, updated_at, updated_by)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         role_title = excluded.role_title,
         description = excluded.description,
         system_prompt = excluded.system_prompt,
         model_tier = excluded.model_tier,
         allowed_tools_json = excluded.allowed_tools_json,
         allowed_datasets_json = excluded.allowed_datasets_json,
         require_hitl = excluded.require_hitl,
         sensitivity_level = excluded.sensitivity_level,
         schedule_cron = excluded.schedule_cron,
         max_steps = excluded.max_steps,
         is_active = excluded.is_active,
         updated_at = excluded.updated_at,
         updated_by = excluded.updated_by`,
      [
        id, name, roleTitle, description, systemPrompt, modelTier,
        JSON.stringify(allowedTools), JSON.stringify(allowedDatasets),
        requireHitl, sensitivityLevel, scheduleCron, maxSteps, isActive,
        existing?.createdAt || now, now, actorId
      ]
    );

    platformLogEngine?.enqueue({
      category: 'audit',
      level: 'INFO',
      action: existing ? 'AGENT_UPDATED' : 'AGENT_CREATED',
      message: `${existing ? 'แก้ไข' : 'สร้าง'} AI Agent "${name}" (${id}) — Model Tier: ${modelTier}, Tools: [${allowedTools.join(', ')}], HITL: ${Boolean(requireHitl)}`,
      actor_id: actorId,
      actor_role: 'admin',
      metadata: { agentId: id, modelTier, allowedTools, allowedDatasets, requireHitl: Boolean(requireHitl) }
    });

    return getAgentById(id);
  }

  async function deleteAgent(id, actorId = 'admin') {
    await dbExec('DELETE FROM ai_agents WHERE id = $1', [id], 'DELETE FROM ai_agents WHERE id = ?', [id]);
    platformLogEngine?.enqueue({
      category: 'audit',
      level: 'WARN',
      action: 'AGENT_DELETED',
      message: `ลบ AI Agent รหัส "${id}" ออกจากระบบ`,
      actor_id: actorId,
      actor_role: 'admin',
      metadata: { agentId: id }
    });
    return { ok: true, id };
  }

  async function enqueueHitlItem({
    runId = '',
    traceId = '',
    agentId,
    agentName = '',
    taskType = 'agent_analysis',
    sensitivityLevel = 'high',
    title,
    targetScope = 'executive_dashboard',
    aiOutput,
    reasoningSummary = '',
    dataSources = [],
    submittedBy = 'agentic_ai'
  }) {
    const id = `hitl_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
    const now = new Date().toISOString();
    await dbExec(
      `INSERT INTO hitl_approval_queue
        (id, run_id, trace_id, agent_id, agent_name, task_type, sensitivity_level, title,
         target_scope, ai_output_json, reasoning_summary, data_sources_json, status,
         submitted_by, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'pending_approval',$13,$14,$14)`,
      [
        id, runId, traceId, agentId, agentName, taskType, sensitivityLevel, title,
        targetScope, JSON.stringify(aiOutput ?? {}), reasoningSummary, JSON.stringify(dataSources || []),
        submittedBy, now
      ],
      `INSERT INTO hitl_approval_queue
        (id, run_id, trace_id, agent_id, agent_name, task_type, sensitivity_level, title,
         target_scope, ai_output_json, reasoning_summary, data_sources_json, status,
         submitted_by, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,'pending_approval',?,?,?)`,
      [
        id, runId, traceId, agentId, agentName, taskType, sensitivityLevel, title,
        targetScope, JSON.stringify(aiOutput ?? {}), reasoningSummary, JSON.stringify(dataSources || []),
        submittedBy, now, now
      ]
    );
    return id;
  }

  /**
   * Autonomous Multi-Step Agentic Loop (Plan -> Tool Call -> Observe -> Reason -> HITL)
   */
  async function runAgent({
    agentId,
    goalPrompt,
    contextData = null,
    triggerType = 'manual',
    actorId = 'admin',
    actorRole = 'admin',
    traceId = '',
    forceHitl = undefined,
    taskType = 'agent_analysis',
    title = ''
  }) {
    const startMs = Date.now();
    const runId = `run_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
    const effTraceId = traceId || `trc_agent_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
    const agent = await getAgentById(agentId);
    if (!agent) {
      return { ok: false, status: 404, error: `ไม่พบ Agent รหัส "${agentId}"` };
    }
    if (!agent.isActive) {
      return { ok: false, status: 400, error: `Agent "${agent.name}" ถูกปิดใช้งานอยู่` };
    }

    const plan = [
      `Step 1 (Planning): วิเคราะห์เป้าหมายและกำหนดเครื่องมือภายใต้สิทธิ์ [${agent.allowedTools.join(', ')}]`,
      `Step 2 (Tool Execution): เรียกใช้เครื่องมือดึงข้อมูลจริงจากฐานข้อมูล ศคธ. / แหล่งภายนอกอย่างปลอดภัย`,
      `Step 3 (Reasoning & Synthesis): สังเคราะห์ผลลัพธ์ภาษาไทยพร้อมระบุแหล่งอ้างอิงและเหตุผลประกอบ`,
      `Step 4 (Governance Gate): ${agent.requireHitl ? 'ส่งเข้าคิวรออนุมัติโดยเจ้าหน้าที่ (HITL Pending Approval) ก่อนเผยแพร่' : 'ส่งมอบผลลัพธ์พร้อมบันทึก Audit Log'}`
    ];

    const reasoningSteps = [
      { step: 1, phase: 'planning', detail: `วางแผนดำเนินการสำหรับเป้าหมาย: "${String(goalPrompt).slice(0, 160)}" ภายใต้ Agent "${agent.name}" (Model Tier: ${agent.modelTier})` }
    ];
    const toolCallsLog = [];
    const dataSources = [];
    let totalPromptTokens = 0;
    let totalCompletionTokens = 0;
    let modelUsed = '';
    let providerUsed = '';
    let cacheHit = false;
    let noTrainingEnforced = true;
    let finalAnswerText = '';
    let executionMode = 'llm_agentic';

    const toolSchemas = buildOpenAiToolSchemas(agent.allowedTools);
    const messages = [
      { role: 'system', content: agent.systemPrompt },
      {
        role: 'user',
        content: contextData
          ? `${goalPrompt}\n\nข้อมูลประกอบเพิ่มเติม:\n${typeof contextData === 'string' ? contextData.slice(0, 3000) : JSON.stringify(contextData).slice(0, 3000)}`
          : String(goalPrompt)
      }
    ];

    // Check if provider has keys configured; if yes, run true Function-Calling Loop
    const providerCfg = await aiGatewayEngine.getProviderConfig(true);
    const hasLiveLlm = providerCfg.activeProvider === 'custom_openai_compatible' || (providerCfg._rawKeys && providerCfg._rawKeys.length > 0);

    if (hasLiveLlm) {
      for (let stepIdx = 0; stepIdx < agent.maxSteps; stepIdx++) {
        const res = await aiGatewayEngine.chatCompletion({
          messages,
          modelTier: agent.modelTier,
          tools: toolSchemas.length > 0 && stepIdx < agent.maxSteps - 1 ? toolSchemas : undefined,
          toolChoice: toolSchemas.length > 0 && stepIdx < agent.maxSteps - 1 ? 'auto' : undefined,
          useCache: stepIdx === 0 && toolSchemas.length === 0,
          actorId,
          actorRole,
          feature: `Agentic AI: ${agent.name}`,
          traceId: effTraceId,
          agentId: agent.id
        });

        if (!res.ok) {
          executionMode = 'fallback_deterministic';
          reasoningSteps.push({
            step: reasoningSteps.length + 1,
            phase: 'fallback',
            detail: `ผู้ให้บริการ LLM ไม่ตอบสนอง (${res.error}) — สลับเข้าสู่โหมดประมวลผล Tool + Rule-Based อัตโนมัติ`
          });
          break;
        }

        modelUsed = res.model || modelUsed;
        providerUsed = res.provider || providerUsed;
        cacheHit = Boolean(res.cacheHit);
        noTrainingEnforced = Boolean(res.noTrainingEnforced);
        totalPromptTokens += Number(res.usage?.prompt_tokens || 0);
        totalCompletionTokens += Number(res.usage?.completion_tokens || 0);

        const choiceMsg = res.data?.choices?.[0]?.message;
        if (!choiceMsg) break;

        if (Array.isArray(choiceMsg.tool_calls) && choiceMsg.tool_calls.length > 0) {
          messages.push(choiceMsg);
          for (const tc of choiceMsg.tool_calls) {
            const fnName = tc?.function?.name || '';
            let fnArgs = {};
            try { fnArgs = JSON.parse(tc?.function?.arguments || '{}'); } catch {}
            const toolResult = await toolExecutor.executeTool(fnName, fnArgs, {
              allowedTools: agent.allowedTools,
              allowedDatasets: agent.allowedDatasets
            });
            toolCallsLog.push({ tool: fnName, args: fnArgs, ok: toolResult.ok, summary: toolResult.summary || toolResult.error });
            if (toolResult.sourceRef) dataSources.push(toolResult.sourceRef);
            reasoningSteps.push({
              step: reasoningSteps.length + 1,
              phase: 'tool_call',
              detail: `เรียกใช้เครื่องมือ ${fnName}(${JSON.stringify(fnArgs)}) → ${toolResult.summary || toolResult.error}`
            });
            messages.push({
              role: 'tool',
              tool_call_id: tc.id,
              content: JSON.stringify(toolResult).slice(0, 4000)
            });
          }
          continue;
        }

        finalAnswerText = String(choiceMsg.content || '').trim();
        reasoningSteps.push({
          step: reasoningSteps.length + 1,
          phase: 'synthesis',
          detail: `สังเคราะห์คำตอบสมบูรณ์ผ่าน ${providerUsed}/${modelUsed} (${totalPromptTokens}+${totalCompletionTokens} tokens, No-Training: ${noTrainingEnforced ? 'ON' : 'OFF'})`
        });
        break;
      }
    } else {
      executionMode = 'deterministic_tool_sandbox';
    }

    // Deterministic Tool-Backed Synthesis Fallback when no API key is configured or provider unreachable
    if (!finalAnswerText) {
      modelUsed = modelUsed || 'mdc-deterministic-tool-engine';
      providerUsed = providerUsed || 'local_sandbox';
      if (agent.allowedTools.includes('query_mdc_database')) {
        const t1 = await toolExecutor.executeTool('query_mdc_database', { target: 'datasets_summary', limit: 6 }, {
          allowedTools: agent.allowedTools,
          allowedDatasets: agent.allowedDatasets
        });
        toolCallsLog.push({ tool: 'query_mdc_database', args: { target: 'datasets_summary' }, ok: t1.ok, summary: t1.summary });
        if (t1.sourceRef) dataSources.push(t1.sourceRef);
        reasoningSteps.push({ step: reasoningSteps.length + 1, phase: 'tool_call', detail: `เรียกใช้ query_mdc_database → ${t1.summary}` });
      }
      if (agent.allowedTools.includes('query_socialeye_signals')) {
        const t2 = await toolExecutor.executeTool('query_socialeye_signals', { minSeverity: 3 }, {
          allowedTools: agent.allowedTools,
          allowedDatasets: agent.allowedDatasets
        });
        toolCallsLog.push({ tool: 'query_socialeye_signals', args: { minSeverity: 3 }, ok: t2.ok, summary: t2.summary });
        if (t2.sourceRef) dataSources.push(t2.sourceRef);
        reasoningSteps.push({ step: reasoningSteps.length + 1, phase: 'tool_call', detail: `เรียกใช้ query_socialeye_signals → ${t2.summary}` });
      }
      const nlpQuick = ruleBasedClassifyThaiNlp(String(goalPrompt));
      finalAnswerText = [
        `[ผลวิเคราะห์จากตัวแทน AI: ${agent.name}]`,
        `ประเด็นที่วิเคราะห์: ${String(goalPrompt).slice(0, 220)}`,
        `• เครื่องมือที่สืบค้นข้อมูลจริง (${toolCallsLog.length} เครื่องมือ): ${toolCallsLog.map((t) => `${t.tool} (${t.summary})`).join(' | ') || 'วิเคราะห์จากข้อความโดยตรง'}`,
        `• การประเมินเบื้องต้น: มิติคุณธรรม "${nlpQuick.virtue_dimension}" • แนวโน้มความรู้สึก "${nlpQuick.sentiment}" • ระดับความรุนแรง ${nlpQuick.severity_level}/5`,
        `• ข้อเสนอแนะเชิงนโยบาย: ควรบูรณาการข้อมูลดัชนีคุณธรรมร่วมกับเครือข่าย บวร ในพื้นที่เป้าหมาย และตรวจสอบข้อมูลอ้างอิงผ่านเจ้าหน้าที่ก่อนเผยแพร่สาธารณะ`
      ].join('\n');
      reasoningSteps.push({
        step: reasoningSteps.length + 1,
        phase: 'synthesis',
        detail: `สังเคราะห์ผลลัพธ์จากข้อมูลจริง ${dataSources.length} แหล่ง (โหมด ${executionMode})`
      });
    }

    const shouldRequireHitl = forceHitl !== undefined ? Boolean(forceHitl) : agent.requireHitl;
    let hitlItemId = '';
    const finalStatus = shouldRequireHitl ? 'pending_approval' : 'completed';
    const finalOutput = {
      text: finalAnswerText,
      executionMode,
      modelUsed,
      providerUsed,
      noTrainingEnforced
    };

    if (shouldRequireHitl) {
      hitlItemId = await enqueueHitlItem({
        runId,
        traceId: effTraceId,
        agentId: agent.id,
        agentName: agent.name,
        taskType,
        sensitivityLevel: agent.sensitivityLevel,
        title: title || `[${agent.name}] ${String(goalPrompt).slice(0, 90)}`,
        targetScope: 'executive_and_public_dashboard',
        aiOutput: finalOutput,
        reasoningSummary: reasoningSteps.map((s) => `ขั้น ${s.step} [${s.phase}]: ${s.detail}`).join('\n'),
        dataSources,
        submittedBy: actorId
      });
      reasoningSteps.push({
        step: reasoningSteps.length + 1,
        phase: 'hitl_gate',
        detail: `ส่งผลลัพธ์เข้าคิวรออนุมัติโดยเจ้าหน้าที่ (HITL ID: ${hitlItemId}) ตาม TOR 4.5.6 & 4.5.16`
      });
    }

    const durationMs = Date.now() - startMs;
    const now = new Date().toISOString();

    await dbExec(
      `INSERT INTO agent_runs
        (id, trace_id, agent_id, agent_name, trigger_type, actor_id, goal_prompt, plan_json,
         tool_calls_json, reasoning_steps_json, data_sources_json, final_output_json, status,
         hitl_item_id, model_used, provider_used, prompt_tokens, completion_tokens, cache_hit,
         no_training_enforced, duration_ms, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22)`,
      [
        runId, effTraceId, agent.id, agent.name, triggerType, actorId, String(goalPrompt).slice(0, 2000),
        JSON.stringify(plan), JSON.stringify(toolCallsLog), JSON.stringify(reasoningSteps),
        JSON.stringify(dataSources), JSON.stringify(finalOutput), finalStatus, hitlItemId,
        modelUsed, providerUsed, totalPromptTokens, totalCompletionTokens, cacheHit ? 1 : 0,
        noTrainingEnforced ? 1 : 0, durationMs, now
      ],
      `INSERT INTO agent_runs
        (id, trace_id, agent_id, agent_name, trigger_type, actor_id, goal_prompt, plan_json,
         tool_calls_json, reasoning_steps_json, data_sources_json, final_output_json, status,
         hitl_item_id, model_used, provider_used, prompt_tokens, completion_tokens, cache_hit,
         no_training_enforced, duration_ms, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        runId, effTraceId, agent.id, agent.name, triggerType, actorId, String(goalPrompt).slice(0, 2000),
        JSON.stringify(plan), JSON.stringify(toolCallsLog), JSON.stringify(reasoningSteps),
        JSON.stringify(dataSources), JSON.stringify(finalOutput), finalStatus, hitlItemId,
        modelUsed, providerUsed, totalPromptTokens, totalCompletionTokens, cacheHit ? 1 : 0,
        noTrainingEnforced ? 1 : 0, durationMs, now
      ]
    );

    // Emit rich Explainability Audit Log to Platform Log Center (TOR 4.5.7)
    platformLogEngine?.enqueue({
      trace_id: effTraceId,
      category: 'ai',
      level: 'INFO',
      action: shouldRequireHitl ? 'AGENT_RUN_PENDING_HITL' : 'AGENT_RUN_COMPLETED',
      message: `Agent "${agent.name}" ทำงานเสร็จสิ้น (${toolCallsLog.length} tools, ${dataSources.length} แหล่งข้อมูล, ${durationMs}ms${shouldRequireHitl ? `, รออนุมัติ HITL: ${hitlItemId}` : ''})`,
      actor_id: actorId,
      actor_role: actorRole,
      ai_model: modelUsed,
      ai_prompt_tokens: totalPromptTokens,
      ai_completion_tokens: totalCompletionTokens,
      ai_status: finalStatus,
      duration_ms: durationMs,
      metadata: {
        agent_id: agent.id,
        agent_name: agent.name,
        run_id: runId,
        hitl_item_id: hitlItemId,
        provider: providerUsed,
        no_training_enforced: noTrainingEnforced,
        cache_hit: cacheHit,
        reasoning_steps: reasoningSteps,
        data_sources: dataSources,
        tool_calls: toolCallsLog
      }
    });

    return {
      ok: true,
      runId,
      traceId: effTraceId,
      agentId: agent.id,
      agentName: agent.name,
      status: finalStatus,
      hitlItemId,
      plan,
      toolCalls: toolCallsLog,
      reasoningSteps,
      dataSources,
      output: finalOutput,
      usage: { promptTokens: totalPromptTokens, completionTokens: totalCompletionTokens },
      durationMs,
      createdAt: now
    };
  }

  async function listAgentRuns(limit = 20) {
    const rows = await dbQueryAll(
      'SELECT * FROM agent_runs ORDER BY created_at DESC LIMIT $1',
      [limit],
      'SELECT * FROM agent_runs ORDER BY created_at DESC LIMIT ?',
      [limit]
    );
    return rows.map((r) => ({
      ...r,
      plan: JSON.parse(r.plan_json || '[]'),
      toolCalls: JSON.parse(r.tool_calls_json || '[]'),
      reasoningSteps: JSON.parse(r.reasoning_steps_json || '[]'),
      dataSources: JSON.parse(r.data_sources_json || '[]'),
      finalOutput: JSON.parse(r.final_output_json || '{}')
    }));
  }

  async function listHitlQueue(statusFilter = 'all') {
    const rows =
      statusFilter && statusFilter !== 'all'
        ? await dbQueryAll(
            'SELECT * FROM hitl_approval_queue WHERE status = $1 ORDER BY created_at DESC LIMIT 100',
            [statusFilter],
            'SELECT * FROM hitl_approval_queue WHERE status = ? ORDER BY created_at DESC LIMIT 100',
            [statusFilter]
          )
        : await dbQueryAll(
            'SELECT * FROM hitl_approval_queue ORDER BY CASE WHEN status = \'pending_approval\' THEN 0 ELSE 1 END, created_at DESC LIMIT 100',
            [],
            'SELECT * FROM hitl_approval_queue ORDER BY CASE WHEN status = \'pending_approval\' THEN 0 ELSE 1 END, created_at DESC LIMIT 100',
            []
          );
    const pendingRow = await dbQueryOne(
      "SELECT COUNT(*)::int AS cnt FROM hitl_approval_queue WHERE status = 'pending_approval'",
      [],
      "SELECT COUNT(*) AS cnt FROM hitl_approval_queue WHERE status = 'pending_approval'",
      []
    );
    return {
      pendingCount: Number(pendingRow?.cnt || 0),
      items: rows.map((r) => ({
        ...r,
        aiOutput: JSON.parse(r.ai_output_json || '{}'),
        editedOutput: r.edited_output_json ? JSON.parse(r.edited_output_json) : null,
        dataSources: JSON.parse(r.data_sources_json || '[]')
      }))
    };
  }

  async function reviewHitlItem(id, { decision, editedOutput = null, reviewerNotes = '', reviewerId = 'admin', reviewerName = 'admin' }) {
    const validDecisions = ['approved', 'edited_and_approved', 'rejected'];
    if (!validDecisions.includes(decision)) {
      return { ok: false, status: 400, error: 'decision ต้องเป็น approved, edited_and_approved หรือ rejected' };
    }
    const existing = await dbQueryOne(
      'SELECT * FROM hitl_approval_queue WHERE id = $1',
      [id],
      'SELECT * FROM hitl_approval_queue WHERE id = ?',
      [id]
    );
    if (!existing) return { ok: false, status: 404, error: 'ไม่พบรายการรออนุมัติ' };

    const now = new Date().toISOString();
    const editedStr = editedOutput ? JSON.stringify(editedOutput) : existing.edited_output_json;
    await dbExec(
      `UPDATE hitl_approval_queue
       SET status = $1, edited_output_json = $2, reviewer_id = $3, reviewer_name = $4,
           reviewer_notes = $5, reviewed_at = $6, updated_at = $6
       WHERE id = $7`,
      [decision, editedStr, reviewerId, reviewerName, reviewerNotes, now, id],
      `UPDATE hitl_approval_queue
       SET status = ?, edited_output_json = ?, reviewer_id = ?, reviewer_name = ?,
           reviewer_notes = ?, reviewed_at = ?, updated_at = ?
       WHERE id = ?`,
      [decision, editedStr, reviewerId, reviewerName, reviewerNotes, now, now, id]
    );

    // Propagate approval decision to linked agent_runs & nlp_social_signals
    if (existing.run_id) {
      await dbExec(
        'UPDATE agent_runs SET status = $1 WHERE id = $2',
        [decision, existing.run_id],
        'UPDATE agent_runs SET status = ? WHERE id = ?',
        [decision, existing.run_id]
      );
    }
    const nlpStatus = decision === 'rejected' ? 'rejected' : 'approved';
    const editedSummary =
      decision === 'edited_and_approved' && editedOutput
        ? String(editedOutput.summary_th || editedOutput.text || '').trim()
        : '';
    if (editedSummary) {
      await dbExec(
        'UPDATE nlp_social_signals SET approval_status = $1, summary_th = $2 WHERE hitl_item_id = $3',
        [nlpStatus, editedSummary.slice(0, 1000), id],
        'UPDATE nlp_social_signals SET approval_status = ?, summary_th = ? WHERE hitl_item_id = ?',
        [nlpStatus, editedSummary.slice(0, 1000), id]
      );
    } else {
      await dbExec(
        'UPDATE nlp_social_signals SET approval_status = $1 WHERE hitl_item_id = $2',
        [nlpStatus, id],
        'UPDATE nlp_social_signals SET approval_status = ? WHERE hitl_item_id = ?',
        [nlpStatus, id]
      );
    }

    platformLogEngine?.enqueue({
      trace_id: existing.trace_id || undefined,
      category: 'audit',
      level: decision === 'rejected' ? 'WARN' : 'INFO',
      action: `HITL_${decision.toUpperCase()}`,
      message: `เจ้าหน้าที่ "${reviewerName}" ดำเนินการ [${decision}] สำหรับรายการ HITL "${existing.title}"`,
      actor_id: reviewerId,
      actor_name: reviewerName,
      actor_role: 'admin',
      metadata: {
        hitlId: id,
        runId: existing.run_id,
        agentId: existing.agent_id,
        decision,
        reviewerNotes
      }
    });

    return { ok: true, id, decision, reviewedAt: now };
  }

  async function listNlpSignals({ includePending = false, sentiment = 'all', sourceType = 'all', virtue = 'all', search = '' } = {}) {
    const rows = await dbQueryAll(
      'SELECT * FROM nlp_social_signals ORDER BY created_at DESC LIMIT 300',
      [],
      'SELECT * FROM nlp_social_signals ORDER BY created_at DESC LIMIT 300',
      []
    );
    const filtered = rows.filter((r) => {
      if (!includePending && r.approval_status !== 'approved') return false;
      if (sentiment !== 'all' && r.sentiment !== sentiment) return false;
      if (sourceType !== 'all' && r.source_type !== sourceType) return false;
      if (virtue !== 'all' && r.virtue_dimension !== virtue) return false;
      if (search && !`${r.raw_text} ${r.summary_th} ${r.province} ${r.source_name}`.toLowerCase().includes(search.toLowerCase())) {
        return false;
      }
      return true;
    });

    const items = filtered.map((r) => ({
      ...r,
      keywords: JSON.parse(r.keywords_json || '[]')
    }));

    const total = items.length;
    const pos = items.filter((i) => i.sentiment === 'positive').length;
    const neu = items.filter((i) => i.sentiment === 'neutral').length;
    const neg = items.filter((i) => i.sentiment === 'negative').length;
    const highSev = items.filter((i) => Number(i.severity_level) >= 4).length;
    const avgSatisfaction =
      total > 0 ? Number((items.reduce((s, i) => s + Number(i.satisfaction_score || 50), 0) / total).toFixed(1)) : 0;

    const bySeverity = [1, 2, 3, 4, 5].map((lvl) => ({
      level: lvl,
      count: items.filter((i) => Number(i.severity_level) === lvl).length
    }));
    const byVirtueMap = new Map();
    const bySourceMap = new Map();
    for (const it of items) {
      const v = it.virtue_dimension || 'อื่นๆ';
      const pv = byVirtueMap.get(v) || { virtue: v, total: 0, positive: 0, neutral: 0, negative: 0, avgSatisfaction: 0, _satSum: 0 };
      pv.total += 1;
      pv[it.sentiment] = (pv[it.sentiment] || 0) + 1;
      pv._satSum += Number(it.satisfaction_score || 50);
      byVirtueMap.set(v, pv);

      const st = it.source_type || 'other';
      const ps = bySourceMap.get(st) || { sourceType: st, count: 0 };
      ps.count += 1;
      bySourceMap.set(st, ps);
    }

    const byVirtue = Array.from(byVirtueMap.values()).map((v) => ({
      virtue: v.virtue,
      total: v.total,
      positive: v.positive,
      neutral: v.neutral,
      negative: v.negative,
      avgSatisfaction: v.total > 0 ? Number((v._satSum / v.total).toFixed(1)) : 0
    }));

    // Time-series satisfaction trend for Executive Dashboard (TOR 4.5.5)
    const trendMap = new Map();
    for (const it of items) {
      const dateKey = String(it.created_at || '').slice(0, 10) || 'unknown';
      const cur = trendMap.get(dateKey) || { date: dateKey, total: 0, positive: 0, neutral: 0, negative: 0, highSeverity: 0, _satSum: 0 };
      cur.total += 1;
      cur[it.sentiment] = (cur[it.sentiment] || 0) + 1;
      if (Number(it.severity_level) >= 4) cur.highSeverity += 1;
      cur._satSum += Number(it.satisfaction_score || 50);
      trendMap.set(dateKey, cur);
    }
    const satisfactionTrend = Array.from(trendMap.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((t) => {
        let label = t.date;
        try {
          const d = new Date(`${t.date}T00:00:00Z`);
          if (!Number.isNaN(d.getTime())) {
            label = d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
          }
        } catch {}
        return {
          date: t.date,
          label,
          total: t.total,
          positive: t.positive,
          neutral: t.neutral,
          negative: t.negative,
          highSeverity: t.highSeverity,
          avgSatisfaction: t.total > 0 ? Number((t._satSum / t.total).toFixed(1)) : 0
        };
      });

    const pendingCount = rows.filter((r) => r.approval_status === 'pending_approval').length;

    return {
      ok: true,
      kpis: {
        total,
        positiveCount: pos,
        neutralCount: neu,
        negativeCount: neg,
        positivePct: total > 0 ? Number(((pos / total) * 100).toFixed(1)) : 0,
        negativePct: total > 0 ? Number(((neg / total) * 100).toFixed(1)) : 0,
        highSeverityCount: highSev,
        avgSatisfaction,
        pendingApprovalCount: pendingCount
      },
      bySeverity,
      byVirtue,
      bySource: Array.from(bySourceMap.values()),
      satisfactionTrend,
      items
    };
  }

  async function analyzeAndIngestNlpSignal(body = {}, actorId = 'admin', actorRole = 'admin', traceId = '') {
    let rawText = String(body.text || '').trim();
    const sourceType = ['complaint', 'news', 'suggestion', 'gov_web', 'socialeye'].includes(body.sourceType)
      ? body.sourceType
      : 'complaint';
    const sourceUrl = String(body.sourceUrl || '').trim();
    const sourceName = String(body.sourceName || '').trim() || (sourceType === 'gov_web' ? 'เว็บไซต์หน่วยงานราชการ' : 'ระบบนำเข้าสัญญาณสังคม MDC');
    const province = String(body.province || 'ภาพรวมประเทศ').trim();

    if (!rawText && sourceUrl) {
      const fetched = await toolExecutor.executeTool(
        'web_search_official',
        { url: sourceUrl },
        { allowedTools: ['web_search_official'], allowedDatasets: ['*'] }
      );
      if (!fetched.ok) return { ok: false, status: 400, error: fetched.error };
      rawText = `${fetched.data.title ? fetched.data.title + ' — ' : ''}${fetched.data.excerpt}`;
    }

    if (!rawText) return { ok: false, status: 400, error: 'กรุณาระบุข้อความหรือ URL เว็บไซต์ราชการที่ต้องการวิเคราะห์' };

    // Try fast LLM JSON classification via AI Gateway first, fallback seamlessly to deterministic Thai NLP classifier
    let cls = ruleBasedClassifyThaiNlp(rawText);
    let usedModel = 'mdc-thai-nlp-rule-engine';
    try {
      const gw = await aiGatewayEngine.chatCompletion({
        modelTier: 'fast',
        responseFormat: { type: 'json_object' },
        temperature: 0.1,
        maxTokens: 500,
        actorId,
        actorRole,
        feature: 'NLP Sentiment & Severity Classifier',
        traceId,
        agentId: 'agent_nlp_sentinel',
        messages: [
          {
            role: 'system',
            content: `${MDC_THAI_MORAL_CONTEXT}\nตอบเป็น JSON เท่านั้นตามสคีมา: {"sentiment":"positive|neutral|negative","sentiment_score":0..1,"severity_level":1..5,"satisfaction_score":0..100,"virtue_dimension":"พอเพียง|มีวินัย|สุจริต|จิตอาสา|กตัญญู","summary_th":"สรุป 1-2 ประโยค","keywords":["..."],"reasoning_text":"อธิบายเหตุผลการให้คะแนน"}`
          },
          { role: 'user', content: `แหล่งที่มา: ${sourceName} (${sourceType}) จังหวัด: ${province}\nข้อความ:\n${rawText.slice(0, 2000)}` }
        ]
      });
      if (gw.ok && gw.data?.choices?.[0]?.message?.content) {
        const parsed = JSON.parse(String(gw.data.choices[0].message.content).replace(/^```json|```$/g, '').trim());
        cls = {
          sentiment: ['positive', 'neutral', 'negative'].includes(parsed.sentiment) ? parsed.sentiment : cls.sentiment,
          sentiment_score: Number.isFinite(Number(parsed.sentiment_score)) ? Number(parsed.sentiment_score) : cls.sentiment_score,
          severity_level: Math.max(1, Math.min(5, Number(parsed.severity_level) || cls.severity_level)),
          satisfaction_score: Math.max(0, Math.min(100, Number(parsed.satisfaction_score) || cls.satisfaction_score)),
          virtue_dimension: parsed.virtue_dimension || cls.virtue_dimension,
          summary_th: parsed.summary_th || cls.summary_th,
          keywords: Array.isArray(parsed.keywords) ? parsed.keywords.slice(0, 6) : cls.keywords,
          reasoning_text: parsed.reasoning_text || cls.reasoning_text
        };
        usedModel = gw.model || usedModel;
      }
    } catch {}

    const id = `sig_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
    const now = new Date().toISOString();
    // High severity (>=4) or explicit requireHitl goes to HITL Pending Approval Queue per TOR 4.5.6 & 4.5.16!
    const needsHitl = body.requireHitl !== undefined ? Boolean(body.requireHitl) : cls.severity_level >= 4;
    const approvalStatus = needsHitl ? 'pending_approval' : 'approved';
    let hitlItemId = '';

    if (needsHitl) {
      hitlItemId = await enqueueHitlItem({
        traceId,
        agentId: 'agent_nlp_sentinel',
        agentName: 'นักวิเคราะห์สัญญาณสังคม & ข้อร้องเรียน (NLP)',
        taskType: 'nlp_social_signal',
        sensitivityLevel: cls.severity_level >= 4 ? 'high' : 'medium',
        title: `[NLP ความรุนแรงระดับ ${cls.severity_level}/5] ${cls.summary_th.slice(0, 80)}`,
        targetScope: 'executive_satisfaction_dashboard',
        aiOutput: { signalId: id, ...cls, province, sourceName, sourceType },
        reasoningSummary: cls.reasoning_text,
        dataSources: [{ type: sourceType, url: sourceUrl, label: `${sourceName} (${province})` }],
        submittedBy: actorId
      });
    }

    await dbExec(
      `INSERT INTO nlp_social_signals
        (id, source_type, source_name, source_url, province, virtue_dimension, raw_text,
         summary_th, sentiment, sentiment_score, severity_level, satisfaction_score,
         keywords_json, reasoning_text, approval_status, hitl_item_id, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
      [
        id, sourceType, sourceName, sourceUrl, province, cls.virtue_dimension, rawText.slice(0, 3000),
        cls.summary_th, cls.sentiment, cls.sentiment_score, cls.severity_level, cls.satisfaction_score,
        JSON.stringify(cls.keywords), cls.reasoning_text, approvalStatus, hitlItemId, now
      ],
      `INSERT INTO nlp_social_signals
        (id, source_type, source_name, source_url, province, virtue_dimension, raw_text,
         summary_th, sentiment, sentiment_score, severity_level, satisfaction_score,
         keywords_json, reasoning_text, approval_status, hitl_item_id, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        id, sourceType, sourceName, sourceUrl, province, cls.virtue_dimension, rawText.slice(0, 3000),
        cls.summary_th, cls.sentiment, cls.sentiment_score, cls.severity_level, cls.satisfaction_score,
        JSON.stringify(cls.keywords), cls.reasoning_text, approvalStatus, hitlItemId, now
      ]
    );

    platformLogEngine?.enqueue({
      trace_id: traceId || undefined,
      category: 'ai',
      level: cls.severity_level >= 4 ? 'WARN' : 'INFO',
      action: 'NLP_SIGNAL_CLASSIFIED',
      message: `วิเคราะห์ NLP [${sourceType}/${province}]: ${cls.sentiment} (ความรุนแรง ${cls.severity_level}/5, มิติ ${cls.virtue_dimension})${needsHitl ? ` → ส่งเข้าคิว HITL (${hitlItemId})` : ' → เผยแพร่แล้ว'}`,
      actor_id: actorId,
      actor_role: actorRole,
      ai_model: usedModel,
      ai_status: approvalStatus,
      metadata: {
        agent_id: 'agent_nlp_sentinel',
        signal_id: id,
        hitl_item_id: hitlItemId,
        reasoning_steps: [{ step: 1, phase: 'nlp_classify', detail: cls.reasoning_text }],
        data_sources: [{ type: sourceType, url: sourceUrl, label: sourceName }]
      }
    });

    return {
      ok: true,
      signal: {
        id,
        source_type: sourceType,
        source_name: sourceName,
        source_url: sourceUrl,
        province,
        ...cls,
        approval_status: approvalStatus,
        hitl_item_id: hitlItemId,
        created_at: now
      },
      modelUsed: usedModel,
      routedToHitl: needsHitl
    };
  }

  async function handleHttpRequest(req, res, urlObj, readJsonBody) {
    const pathname = decodeURIComponent(urlObj.pathname);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    const actorId = String(req.headers['x-mdc-actor'] || 'admin');
    const actorRole = String(req.headers['x-mdc-actor-role'] || 'admin');
    const traceId = String(req.headers['x-request-id'] || '');

    // Agents CRUD & Tools catalog
    if (req.method === 'GET' && pathname === '/api/admin/agents') {
      const agents = await listAgents();
      const recentRuns = await listAgentRuns(15);
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, agents, toolCatalog: AGENT_TOOL_CATALOG, recentRuns }));
      return true;
    }

    if (req.method === 'POST' && pathname === '/api/admin/agents') {
      const body = await readJsonBody(req);
      const agent = await upsertAgent(body, body?.actorId || actorId);
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, agent }));
      return true;
    }

    if (req.method === 'DELETE' && pathname.startsWith('/api/admin/agents/')) {
      const id = pathname.slice('/api/admin/agents/'.length).trim();
      const result = await deleteAgent(id, actorId);
      res.statusCode = 200;
      res.end(JSON.stringify(result));
      return true;
    }

    // Run Scheduled Autonomous Agent Cycle (TOR 4.5.6 & 4.5.9)
    if (req.method === 'POST' && pathname === '/api/admin/agents/run-scheduled') {
      const results = await runScheduledAutonomousCycle(actorId);
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, executed: results.length, runs: results }));
      return true;
    }

    // Run Agentic AI workflow: POST /api/admin/agents/:id/run
    if (req.method === 'POST' && pathname.startsWith('/api/admin/agents/') && pathname.endsWith('/run')) {
      const id = pathname.slice('/api/admin/agents/'.length, -'/run'.length).trim();
      const body = await readJsonBody(req);
      const result = await runAgent({
        agentId: id,
        goalPrompt: body?.goalPrompt || body?.prompt || '',
        contextData: body?.contextData || null,
        triggerType: body?.triggerType || 'manual',
        actorId: body?.actorId || actorId,
        actorRole,
        traceId,
        forceHitl: body?.forceHitl,
        taskType: body?.taskType || 'agent_analysis',
        title: body?.title || ''
      });
      res.statusCode = result.ok ? 200 : (result.status || 500);
      res.end(JSON.stringify(result));
      return true;
    }

    // HITL Approval Queue
    if (req.method === 'GET' && pathname === '/api/admin/hitl') {
      const status = urlObj.searchParams.get('status') || 'all';
      const data = await listHitlQueue(status);
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, ...data }));
      return true;
    }

    if (req.method === 'POST' && pathname.startsWith('/api/admin/hitl/') && pathname.endsWith('/review')) {
      const id = pathname.slice('/api/admin/hitl/'.length, -'/review'.length).trim();
      const body = await readJsonBody(req);
      const result = await reviewHitlItem(id, {
        decision: body?.decision,
        editedOutput: body?.editedOutput ?? null,
        reviewerNotes: body?.reviewerNotes || '',
        reviewerId: body?.reviewerId || actorId,
        reviewerName: body?.reviewerName || actorId
      });
      res.statusCode = result.ok ? 200 : (result.status || 400);
      res.end(JSON.stringify(result));
      return true;
    }

    // NLP Social Signals & Executive Satisfaction Dashboard (TOR 4.5.5)
    if (req.method === 'GET' && pathname === '/api/nlp-signals') {
      const data = await listNlpSignals({
        includePending: urlObj.searchParams.get('includePending') === '1',
        sentiment: urlObj.searchParams.get('sentiment') || 'all',
        sourceType: urlObj.searchParams.get('sourceType') || 'all',
        virtue: urlObj.searchParams.get('virtue') || 'all',
        search: urlObj.searchParams.get('search') || ''
      });
      res.statusCode = 200;
      res.end(JSON.stringify(data));
      return true;
    }

    if (req.method === 'POST' && pathname === '/api/nlp-signals/analyze') {
      const body = await readJsonBody(req);
      const result = await analyzeAndIngestNlpSignal(body, body?.actorId || actorId, actorRole, traceId);
      res.statusCode = result.ok ? 200 : (result.status || 400);
      res.end(JSON.stringify(result));
      return true;
    }

    if (req.method === 'POST' && pathname === '/api/nlp-signals/analyze-batch') {
      const body = await readJsonBody(req);
      const list = Array.isArray(body?.items) ? body.items.slice(0, 25) : [];
      const results = [];
      let hitlCount = 0;
      for (const item of list) {
        const r = await analyzeAndIngestNlpSignal(
          {
            text: item.text || item.raw_text || item.content || '',
            sourceType: item.sourceType || item.source_type || body?.defaultSourceType || 'complaint',
            sourceName: item.sourceName || item.source_name || body?.defaultSourceName || 'นำเข้าชุดไฟล์ NLP',
            sourceUrl: item.sourceUrl || item.source_url || '',
            province: item.province || body?.defaultProvince || 'ภาพรวมประเทศ'
          },
          body?.actorId || actorId,
          actorRole,
          traceId
        );
        if (r.ok) {
          results.push(r.signal);
          if (r.routedToHitl) hitlCount += 1;
        }
      }
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, processed: results.length, routedToHitlCount: hitlCount, signals: results }));
      return true;
    }

    return false;
  }

  async function runScheduledAutonomousCycle(triggeredBy = 'autonomous_scheduler') {
    const agents = await listAgents();
    const scheduledAgents = agents.filter((a) => a.isActive && a.scheduleCron && a.scheduleCron.trim());
    const outputs = [];
    for (const ag of scheduledAgents.slice(0, 3)) {
      const res = await runAgent({
        agentId: ag.id,
        goalPrompt: `[Autonomous Scheduled Run — ${ag.scheduleCron}] ตรวจสอบสัญญาณทางสังคม ชุดข้อมูลล่าสุด และสังเคราะห์ข้อเสนอแนะเชิงรุกตามบทบาท ${ag.roleTitle}`,
        triggerType: 'scheduled_autonomous',
        actorId: triggeredBy,
        actorRole: 'system',
        title: `[Autonomous] ${ag.name} (${new Date().toLocaleDateString('th-TH')})`
      });
      if (res.ok) outputs.push(res);
    }
    return outputs;
  }

  // Autonomous background check every 6 hours (.unref so Node can exit cleanly)
  const autonomousTimer = setInterval(() => {
    void runScheduledAutonomousCycle('autonomous_scheduler').catch(() => {});
  }, 6 * 60 * 60 * 1000);
  if (typeof autonomousTimer.unref === 'function') autonomousTimer.unref();

  return {
    seedDefaults,
    listAgents,
    getAgentById,
    upsertAgent,
    deleteAgent,
    runAgent,
    runScheduledAutonomousCycle,
    listAgentRuns,
    listHitlQueue,
    reviewHitlItem,
    listNlpSignals,
    analyzeAndIngestNlpSignal,
    handleHttpRequest
  };
}
