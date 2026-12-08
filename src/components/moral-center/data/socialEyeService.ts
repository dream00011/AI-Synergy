// ============================================================================
// Social Eye Analytics Service (Interactive Demo / Seed Dataset)
// Structured cleanly so a live Social Listening API can replace the data source
// without changing the dashboard view or chart contracts.
// ============================================================================

export type SocialEyeDateRange = '7d' | '30d' | '90d';
export type SocialEyePlatform = 'all' | 'Facebook' | 'TikTok' | 'X' | 'YouTube';
export type SocialEyeVirtueKey =
  | 'all'
  | 'discipline'
  | 'honesty'
  | 'volunteer'
  | 'gratitude'
  | 'sufficiency';
export type SocialEyeRegion =
  | 'all'
  | 'กทม.'
  | 'ภาคกลาง'
  | 'ภาคเหนือ'
  | 'ภาคตะวันออกเฉียงเหนือ'
  | 'ภาคใต้';
export type SocialEyeSentiment = 'all' | 'Positive' | 'Neutral' | 'Negative';

export interface SocialEyeFilterState {
  dateRange: SocialEyeDateRange;
  platform: SocialEyePlatform;
  virtue: SocialEyeVirtueKey;
  region: SocialEyeRegion;
  sentiment: SocialEyeSentiment;
  keyword: string;
}

export interface SocialEyeVirtueMeta {
  key: Exclude<SocialEyeVirtueKey, 'all'>;
  label: string;
  fullLabel: string;
  enLabel: string;
  color: string;
  bgLight: string;
}

export const SOCIAL_EYE_VIRTUES: SocialEyeVirtueMeta[] = [
  {
    key: 'discipline',
    label: 'วินัย',
    fullLabel: 'มีวินัยรับผิดชอบ',
    enLabel: 'Discipline & Responsibility',
    color: '#2563eb',
    bgLight: '#eff6ff'
  },
  {
    key: 'honesty',
    label: 'สุจริต',
    fullLabel: 'สุจริต โปร่งใส',
    enLabel: 'Honesty & Transparency',
    color: '#dc2626',
    bgLight: '#fef2f2'
  },
  {
    key: 'volunteer',
    label: 'จิตอาสา',
    fullLabel: 'จิตอาสา ส่วนรวม',
    enLabel: 'Volunteer Spirit',
    color: '#d97706',
    bgLight: '#fffbeb'
  },
  {
    key: 'gratitude',
    label: 'กตัญญู',
    fullLabel: 'กตัญญู ครอบครัว',
    enLabel: 'Gratitude',
    color: '#059669',
    bgLight: '#ecfdf5'
  },
  {
    key: 'sufficiency',
    label: 'พอเพียง',
    fullLabel: 'พอเพียง ยั่งยืน',
    enLabel: 'Sufficiency',
    color: '#7c3aed',
    bgLight: '#f5f3ff'
  }
];

export const SOCIAL_EYE_PLATFORMS: Array<{
  key: Exclude<SocialEyePlatform, 'all'>;
  label: string;
  color: string;
  darkColor: string;
}> = [
  { key: 'Facebook', label: 'Facebook', color: '#2563eb', darkColor: '#60a5fa' },
  { key: 'TikTok', label: 'TikTok', color: '#0f172a', darkColor: '#e2e8f0' },
  { key: 'X', label: 'X (Twitter)', color: '#059669', darkColor: '#34d399' },
  { key: 'YouTube', label: 'YouTube', color: '#dc2626', darkColor: '#f87171' }
];

export const SOCIAL_EYE_REGIONS: SocialEyeRegion[] = [
  'all',
  'กทม.',
  'ภาคกลาง',
  'ภาคเหนือ',
  'ภาคตะวันออกเฉียงเหนือ',
  'ภาคใต้'
];

export interface SocialEyeTrendPoint {
  date: string;
  วินัย: number;
  สุจริต: number;
  จิตอาสา: number;
  กตัญญู: number;
  พอเพียง: number;
  us_วินัย: number;
  us_สุจริต: number;
  us_จิตอาสา: number;
  us_กตัญญู: number;
  us_พอเพียง: number;
}

export interface SocialEyeRadarPoint {
  key: Exclude<SocialEyeVirtueKey, 'all'>;
  virtue: string;
  subject: string;
  score: number;
  understanding: number;
  fullMark: number;
}

export interface SocialEyeSentimentPoint {
  key: Exclude<SocialEyeVirtueKey, 'all'>;
  name: string;
  Positive: number;
  Neutral: number;
  Negative: number;
}

export interface SocialEyePlatformPoint {
  key: Exclude<SocialEyeVirtueKey, 'all'>;
  name: string;
  Facebook: number;
  TikTok: number;
  X: number;
  YouTube: number;
}

export interface SocialEyeProvincePoint {
  name: string;
  region: Exclude<SocialEyeRegion, 'all'>;
  isPilot: boolean;
  วินัย: number;
  สุจริต: number;
  จิตอาสา: number;
  กตัญญู: number;
  พอเพียง: number;
  total: number;
}

export interface SocialEyeTrendingKeyword {
  tag: string;
  virtue: Exclude<SocialEyeVirtueKey, 'all'>;
  virtueLabel: string;
  mentions: number;
  growthPct: number;
  sentiment: 'Positive' | 'Neutral' | 'Negative';
  region: Exclude<SocialEyeRegion, 'all'> | 'ทั่วประเทศ';
}

export interface SocialEyeSampleMention {
  id: string;
  platform: Exclude<SocialEyePlatform, 'all'>;
  authorHandle: string;
  province: string;
  region: Exclude<SocialEyeRegion, 'all'>;
  isPilotProvince: boolean;
  virtue: Exclude<SocialEyeVirtueKey, 'all'>;
  virtueLabel: string;
  sentiment: 'Positive' | 'Neutral' | 'Negative';
  understandingScore: number;
  publishedLabel: string;
  daysAgo: number;
  engagement: number;
  text: string;
  hashtags: string[];
}

export interface SocialEyeKpis {
  totalMentions: number;
  mentionsGrowthPct: number;
  positivePct: number;
  neutralPct: number;
  negativePct: number;
  avgUnderstandingPct: number;
  topVirtueLabel: string;
  topVirtueKey: Exclude<SocialEyeVirtueKey, 'all'>;
  topVirtueSharePct: number;
}

export interface SocialEyeAnalyticsBundle {
  dataSourceMode: 'demo_seed' | 'live_api';
  dataSourceLabel: string;
  lastSyncedLabel: string;
  kpis: SocialEyeKpis;
  trendData: SocialEyeTrendPoint[];
  radarData: SocialEyeRadarPoint[];
  sentimentData: SocialEyeSentimentPoint[];
  platformData: SocialEyePlatformPoint[];
  provinceData: SocialEyeProvincePoint[];
  trendingKeywords: SocialEyeTrendingKeyword[];
  sampleMentions: SocialEyeSampleMention[];
}

// ----------------------------------------------------------------------------
// Base Seed Matrices (All 5 Core Virtues + Pilot Provinces & Major Hubs)
// ----------------------------------------------------------------------------

const PLATFORM_SHARE_BY_VIRTUE: Record<
  Exclude<SocialEyeVirtueKey, 'all'>,
  Record<Exclude<SocialEyePlatform, 'all'>, number>
> = {
  discipline: { Facebook: 0.38, TikTok: 0.24, X: 0.16, YouTube: 0.22 },
  honesty: { Facebook: 0.42, TikTok: 0.21, X: 0.25, YouTube: 0.12 },
  volunteer: { Facebook: 0.31, TikTok: 0.39, X: 0.11, YouTube: 0.19 },
  gratitude: { Facebook: 0.46, TikTok: 0.22, X: 0.14, YouTube: 0.18 },
  sufficiency: { Facebook: 0.35, TikTok: 0.28, X: 0.17, YouTube: 0.2 }
};

const REGION_MULTIPLIER: Record<SocialEyeRegion, number> = {
  all: 1.0,
  'กทม.': 0.24,
  'ภาคกลาง': 0.19,
  'ภาคเหนือ': 0.21,
  'ภาคตะวันออกเฉียงเหนือ': 0.2,
  'ภาคใต้': 0.16
};

const REGION_UNDERSTANDING_OFFSET: Record<SocialEyeRegion, number> = {
  all: 0,
  'กทม.': 0.02,
  'ภาคกลาง': 0.01,
  'ภาคเหนือ': 0.03,
  'ภาคตะวันออกเฉียงเหนือ': 0.015,
  'ภาคใต้': 0.01
};

const BASE_TREND_SERIES: Record<SocialEyeDateRange, SocialEyeTrendPoint[]> = {
  '7d': [
    { date: '2 ธ.ค.', วินัย: 520, สุจริต: 290, จิตอาสา: 410, กตัญญู: 380, พอเพียง: 340, us_วินัย: 0.76, us_สุจริต: 0.64, us_จิตอาสา: 0.84, us_กตัญญู: 0.79, us_พอเพียง: 0.72 },
    { date: '3 ธ.ค.', วินัย: 640, สุจริต: 340, จิตอาสา: 490, กตัญญู: 420, พอเพียง: 390, us_วินัย: 0.78, us_สุจริต: 0.66, us_จิตอาสา: 0.86, us_กตัญญู: 0.81, us_พอเพียง: 0.74 },
    { date: '4 ธ.ค.', วินัย: 780, สุจริต: 420, จิตอาสา: 620, กตัญญู: 540, พอเพียง: 460, us_วินัย: 0.8, us_สุจริต: 0.68, us_จิตอาสา: 0.87, us_กตัญญู: 0.84, us_พอเพียง: 0.75 },
    { date: '5 ธ.ค.', วินัย: 690, สุจริต: 310, จิตอาสา: 890, กตัญญู: 1120, พอเพียง: 780, us_วินัย: 0.82, us_สุจริต: 0.69, us_จิตอาสา: 0.91, us_กตัญญู: 0.9, us_พอเพียง: 0.83 },
    { date: '6 ธ.ค.', วินัย: 840, สุจริต: 480, จิตอาสา: 710, กตัญญู: 640, พอเพียง: 520, us_วินัย: 0.83, us_สุจริต: 0.71, us_จิตอาสา: 0.89, us_กตัญญู: 0.85, us_พอเพียง: 0.79 },
    { date: '7 ธ.ค.', วินัย: 960, สุจริต: 510, จิตอาสา: 760, กตัญญู: 590, พอเพียง: 560, us_วินัย: 0.85, us_สุจริต: 0.72, us_จิตอาสา: 0.9, us_กตัญญู: 0.84, us_พอเพียง: 0.8 },
    { date: '8 ธ.ค.', วินัย: 880, สุจริต: 450, จิตอาสา: 820, กตัญญู: 610, พอเพียง: 590, us_วินัย: 0.86, us_สุจริต: 0.73, us_จิตอาสา: 0.92, us_กตัญญู: 0.86, us_พอเพียง: 0.82 }
  ],
  '30d': [
    { date: '10 พ.ย.', วินัย: 1420, สุจริต: 890, จิตอาสา: 1210, กตัญญู: 1180, พอเพียง: 1060, us_วินัย: 0.71, us_สุจริต: 0.6, us_จิตอาสา: 0.79, us_กตัญญู: 0.74, us_พอเพียง: 0.69 },
    { date: '14 พ.ย.', วินัย: 1680, สุจริต: 1040, จิตอาสา: 1380, กตัญญู: 1290, พอเพียง: 1190, us_วินัย: 0.74, us_สุจริต: 0.62, us_จิตอาสา: 0.81, us_กตัญญู: 0.76, us_พอเพียง: 0.71 },
    { date: '18 พ.ย.', วินัย: 1940, สุจริต: 1180, จิตอาสา: 1520, กตัญญู: 1410, พอเพียง: 1320, us_วินัย: 0.76, us_สุจริต: 0.65, us_จิตอาสา: 0.83, us_กตัญญู: 0.78, us_พอเพียง: 0.73 },
    { date: '22 พ.ย.', วินัย: 2380, สุจริต: 1390, จิตอาสา: 1840, กตัญญู: 1560, พอเพียง: 1480, us_วินัย: 0.78, us_สุจริต: 0.66, us_จิตอาสา: 0.85, us_กตัญญู: 0.8, us_พอเพียง: 0.75 },
    { date: '26 พ.ย.', วินัย: 2150, สุจริต: 1260, จิตอาสา: 1960, กตัญญู: 1690, พอเพียง: 1540, us_วินัย: 0.8, us_สุจริต: 0.68, us_จิตอาสา: 0.87, us_กตัญญู: 0.81, us_พอเพียง: 0.77 },
    { date: '30 พ.ย.', วินัย: 2490, สุจริต: 1440, จิตอาสา: 2210, กตัญญู: 1880, พอเพียง: 1690, us_วินัย: 0.82, us_สุจริต: 0.69, us_จิตอาสา: 0.88, us_กตัญญู: 0.83, us_พอเพียง: 0.79 },
    { date: '4 ธ.ค.', วินัย: 2740, สุจริต: 1580, จิตอาสา: 2640, กตัญญู: 2520, พอเพียง: 2040, us_วินัย: 0.84, us_สุจริต: 0.71, us_จิตอาสา: 0.9, us_กตัญญู: 0.87, us_พอเพียง: 0.81 },
    { date: '8 ธ.ค.', วินัย: 2890, สุจริต: 1620, จิตอาสา: 2780, กตัญญู: 2310, พอเพียง: 2120, us_วินัย: 0.86, us_สุจริต: 0.73, us_จิตอาสา: 0.92, us_กตัญญู: 0.86, us_พอเพียง: 0.82 }
  ],
  '90d': [
    { date: 'ก.ย. (ครึ่งแรก)', วินัย: 3420, สุจริต: 2140, จิตอาสา: 3120, กตัญญู: 2680, พอเพียง: 2490, us_วินัย: 0.68, us_สุจริต: 0.57, us_จิตอาสา: 0.76, us_กตัญญู: 0.72, us_พอเพียง: 0.66 },
    { date: 'ก.ย. (ครึ่งหลัง)', วินัย: 3890, สุจริต: 2380, จิตอาสา: 3560, กตัญญู: 2920, พอเพียง: 2740, us_วินัย: 0.7, us_สุจริต: 0.59, us_จิตอาสา: 0.78, us_กตัญญู: 0.74, us_พอเพียง: 0.68 },
    { date: 'ต.ค. (ครึ่งแรก)', วินัย: 4320, สุจริต: 2690, จิตอาสา: 4180, กตัญญู: 3290, พอเพียง: 3010, us_วินัย: 0.73, us_สุจริต: 0.62, us_จิตอาสา: 0.82, us_กตัญญู: 0.76, us_พอเพียง: 0.71 },
    { date: 'ต.ค. (ครึ่งหลัง)', วินัย: 4780, สุจริต: 2910, จิตอาสา: 4620, กตัญญู: 3640, พอเพียง: 3340, us_วินัย: 0.76, us_สุจริต: 0.65, us_จิตอาสา: 0.84, us_กตัญญู: 0.79, us_พอเพียง: 0.74 },
    { date: 'พ.ย. (ครึ่งแรก)', วินัย: 5120, สุจริต: 3180, จิตอาสา: 4950, กตัญญู: 4080, พอเพียง: 3720, us_วินัย: 0.79, us_สุจริต: 0.68, us_จิตอาสา: 0.87, us_กตัญญู: 0.82, us_พอเพียง: 0.77 },
    { date: 'พ.ย. (ครึ่งหลัง)', วินัย: 5580, สุจริต: 3490, จิตอาสา: 5380, กตัญญู: 4510, พอเพียง: 4110, us_วินัย: 0.83, us_สุจริต: 0.7, us_จิตอาสา: 0.89, us_กตัญญู: 0.84, us_พอเพียง: 0.8 },
    { date: 'ธ.ค. (ล่าสุด)', วินัย: 6140, สุจริต: 3760, จิตอาสา: 5920, กตัญญู: 5190, พอเพียง: 4480, us_วินัย: 0.86, us_สุจริต: 0.73, us_จิตอาสา: 0.92, us_กตัญญู: 0.86, us_พอเพียง: 0.82 }
  ]
};

const BASE_SENTIMENT_RATIO: Record<
  Exclude<SocialEyeVirtueKey, 'all'>,
  { pos: number; neu: number; neg: number }
> = {
  discipline: { pos: 0.56, neu: 0.25, neg: 0.19 },
  honesty: { pos: 0.45, neu: 0.26, neg: 0.29 },
  volunteer: { pos: 0.74, neu: 0.19, neg: 0.07 },
  gratitude: { pos: 0.71, neu: 0.21, neg: 0.08 },
  sufficiency: { pos: 0.64, neu: 0.25, neg: 0.11 }
};

const BASE_RADAR_SCORES: Record<Exclude<SocialEyeVirtueKey, 'all'>, number> = {
  discipline: 85,
  honesty: 71,
  volunteer: 91,
  gratitude: 84,
  sufficiency: 78
};

const BASE_PROVINCES: Array<Omit<SocialEyeProvincePoint, 'total'>> = [
  { name: 'กรุงเทพมหานคร', region: 'กทม.', isPilot: false, วินัย: 540, สุจริต: 460, จิตอาสา: 490, กตัญญู: 430, พอเพียง: 390 },
  { name: 'พระนครศรีอยุธยา', region: 'ภาคกลาง', isPilot: true, วินัย: 410, สุจริต: 270, จิตอาสา: 390, กตัญญู: 370, พอเพียง: 350 },
  { name: 'ลำปาง', region: 'ภาคเหนือ', isPilot: true, วินัย: 360, สุจริต: 240, จิตอาสา: 420, กตัญญู: 390, พอเพียง: 370 },
  { name: 'เชียงราย', region: 'ภาคเหนือ', isPilot: false, วินัย: 340, สุจริต: 250, จิตอาสา: 450, กตัญญู: 360, พอเพียง: 340 },
  { name: 'อุดรธานี', region: 'ภาคตะวันออกเฉียงเหนือ', isPilot: true, วินัย: 350, สุจริต: 230, จิตอาสา: 410, กตัญญู: 380, พอเพียง: 360 },
  { name: 'สุราษฎร์ธานี', region: 'ภาคใต้', isPilot: true, วินัย: 330, สุจริต: 220, จิตอาสา: 370, กตัญญู: 340, พอเพียง: 320 },
  { name: 'เชียงใหม่', region: 'ภาคเหนือ', isPilot: false, วินัย: 310, สุจริต: 240, จิตอาสา: 350, กตัญญู: 300, พอเพียง: 290 },
  { name: 'ขอนแก่น', region: 'ภาคตะวันออกเฉียงเหนือ', isPilot: false, วินัย: 290, สุจริต: 210, จิตอาสา: 320, กตัญญู: 290, พอเพียง: 280 },
  { name: 'ภูเก็ต', region: 'ภาคใต้', isPilot: false, วินัย: 280, สุจริต: 195, จิตอาสา: 260, กตัญญู: 225, พอเพียง: 215 }
];

const SEED_TRENDING_KEYWORDS: SocialEyeTrendingKeyword[] = [
  { tag: '#จิตอาสาภัยพิบัติเชียงราย', virtue: 'volunteer', virtueLabel: 'จิตอาสา', mentions: 4820, growthPct: 42, sentiment: 'Positive', region: 'ภาคเหนือ' },
  { tag: '#สวมหมวกนิรภัย100เปอร์เซ็นต์', virtue: 'discipline', virtueLabel: 'วินัย', mentions: 3940, growthPct: 28, sentiment: 'Positive', region: 'ภาคกลาง' },
  { tag: '#จังหวัดคุณธรรมนำร่อง4ภาค', virtue: 'volunteer', virtueLabel: 'จิตอาสา', mentions: 3410, growthPct: 36, sentiment: 'Positive', region: 'ทั่วประเทศ' },
  { tag: '#โปร่งใสITAท้องถิ่น', virtue: 'honesty', virtueLabel: 'สุจริต', mentions: 2890, growthPct: 19, sentiment: 'Neutral', region: 'กทม.' },
  { tag: '#กตัญญูดูแลผู้สูงวัยในชุมชน', virtue: 'gratitude', virtueLabel: 'กตัญญู', mentions: 2740, growthPct: 31, sentiment: 'Positive', region: 'ภาคตะวันออกเฉียงเหนือ' },
  { tag: '#ออมเงินวิถีพอเพียงลดหนี้', virtue: 'sufficiency', virtueLabel: 'พอเพียง', mentions: 2480, growthPct: 24, sentiment: 'Positive', region: 'ภาคใต้' },
  { tag: '#ไม่แซงคิวเคารพกฎจราจร', virtue: 'discipline', virtueLabel: 'วินัย', mentions: 2190, growthPct: -6, sentiment: 'Negative', region: 'กทม.' },
  { tag: '#MoralCreditสะสมความดี', virtue: 'volunteer', virtueLabel: 'จิตอาสา', mentions: 2050, growthPct: 54, sentiment: 'Positive', region: 'ภาคเหนือ' },
  { tag: '#จัดซื้อจัดจ้างโปร่งใส', virtue: 'honesty', virtueLabel: 'สุจริต', mentions: 1840, growthPct: 14, sentiment: 'Negative', region: 'ภาคกลาง' },
  { tag: '#ธนาคารเวลาดูแลผู้สูงอายุลำปาง', virtue: 'gratitude', virtueLabel: 'กตัญญู', mentions: 1790, growthPct: 39, sentiment: 'Positive', region: 'ภาคเหนือ' }
];

const SEED_SAMPLE_MENTIONS: SocialEyeSampleMention[] = [
  {
    id: 'se-m01',
    platform: 'TikTok',
    authorHandle: '@youth_lampang_act',
    province: 'ลำปาง',
    region: 'ภาคเหนือ',
    isPilotProvince: true,
    virtue: 'gratitude',
    virtueLabel: 'กตัญญู',
    sentiment: 'Positive',
    understandingScore: 93,
    publishedLabel: '2 ชม. ที่แล้ว',
    daysAgo: 1,
    engagement: 18420,
    text: 'น้องๆ อาสาสมัครในลำปางลงพื้นที่โครงการ "ธนาคารเวลาดูแลผู้สูงวัย" พาคุณตาคุณยายตรวจสุขภาพและบันทึกคะแนน Moral Credit ชุมชนอบอุ่นมากครับ',
    hashtags: ['#ธนาคารเวลาดูแลผู้สูงอายุลำปาง', '#กตัญญู', '#MoralCreditสะสมความดี']
  },
  {
    id: 'se-m02',
    platform: 'Facebook',
    authorHandle: 'เครือข่ายวัฒนธรรมจังหวัดเชียงราย',
    province: 'เชียงราย',
    region: 'ภาคเหนือ',
    isPilotProvince: false,
    virtue: 'volunteer',
    virtueLabel: 'จิตอาสา',
    sentiment: 'Positive',
    understandingScore: 95,
    publishedLabel: '4 ชม. ที่แล้ว',
    daysAgo: 1,
    engagement: 12640,
    text: 'พลังบวรและจิตอาสาเชียงรายกว่า 400 คนร่วมฟื้นฟูโรงเรียนและวัดหลังน้ำลด พร้อมเปิดศูนย์ประสานงานเชื่อมข้อมูลกับศูนย์คุณธรรม',
    hashtags: ['#จิตอาสาภัยพิบัติเชียงราย', '#พลังบวร', '#เชียงรายเมืองคุณธรรม']
  },
  {
    id: 'se-m03',
    platform: 'X',
    authorHandle: '@ayutthaya_safe_road',
    province: 'พระนครศรีอยุธยา',
    region: 'ภาคกลาง',
    isPilotProvince: true,
    virtue: 'discipline',
    virtueLabel: 'วินัย',
    sentiment: 'Positive',
    understandingScore: 88,
    publishedLabel: '6 ชม. ที่แล้ว',
    daysAgo: 2,
    engagement: 6430,
    text: 'หน้าโรงเรียนในอยุธยาเดือนนี้ผู้ปกครองและนักเรียนสวมหมวกนิรภัยเกือบ 100% หลังชุมชนทำข้อตกลงร่วมกันและมีอาสาจราจรช่วยดูแล',
    hashtags: ['#สวมหมวกนิรภัย100เปอร์เซ็นต์', '#วินัยจราจรอยุธยา', '#จังหวัดคุณธรรมนำร่อง4ภาค']
  },
  {
    id: 'se-m04',
    platform: 'YouTube',
    authorHandle: 'Udon Community Lab',
    province: 'อุดรธานี',
    region: 'ภาคตะวันออกเฉียงเหนือ',
    isPilotProvince: true,
    virtue: 'sufficiency',
    virtueLabel: 'พอเพียง',
    sentiment: 'Positive',
    understandingScore: 89,
    publishedLabel: '1 วันที่แล้ว',
    daysAgo: 3,
    engagement: 9320,
    text: 'ถอดบทเรียนชุมชนอุดรธานีลดรายจ่ายครัวเรือนด้วยบัญชีครัวเรือนดิจิทัล + ตลาดสีเขียวพอเพียง ช่วยสมาชิกกลุ่มออมทรัพย์ปลดหนี้นอกระบบได้จริง',
    hashtags: ['#ออมเงินวิถีพอเพียงลดหนี้', '#อุดรธานีคุณธรรม', '#พอเพียง']
  },
  {
    id: 'se-m05',
    platform: 'X',
    authorHandle: '@civic_watch_bkk',
    province: 'กรุงเทพมหานคร',
    region: 'กทม.',
    isPilotProvince: false,
    virtue: 'honesty',
    virtueLabel: 'สุจริต',
    sentiment: 'Negative',
    understandingScore: 76,
    publishedLabel: '1 วันที่แล้ว',
    daysAgo: 4,
    engagement: 14110,
    text: 'ประชาชนเรียกร้องให้เปิดข้อมูลจัดซื้อจัดจ้างท้องถิ่นเป็น Open Data ที่ตรวจสอบได้แบบเรียลไทม์ เพื่อยกระดับคะแนน ITA และความสุจริตโปร่งใส',
    hashtags: ['#โปร่งใสITAท้องถิ่น', '#จัดซื้อจัดจ้างโปร่งใส', '#สุจริต']
  },
  {
    id: 'se-m06',
    platform: 'Facebook',
    authorHandle: 'สุราษฎร์ธานีเมืองคนดี',
    province: 'สุราษฎร์ธานี',
    region: 'ภาคใต้',
    isPilotProvince: true,
    virtue: 'volunteer',
    virtueLabel: 'จิตอาสา',
    sentiment: 'Positive',
    understandingScore: 91,
    publishedLabel: '2 วันที่แล้ว',
    daysAgo: 5,
    engagement: 8250,
    text: 'เวที Hackathon คุณธรรมภาคใต้ที่สุราษฎร์ธานีเชื่อม 3 ระดับ นโยบาย-ปฏิบัติการ-ประชาชน ออกแบบระบบแจ้งเตือนภัยและอาสาดูแลชายฝั่งร่วมกัน',
    hashtags: ['#จังหวัดคุณธรรมนำร่อง4ภาค', '#สุราษฎร์ธานีเมืองคนดี', '#จิตอาสา']
  },
  {
    id: 'se-m07',
    platform: 'TikTok',
    authorHandle: '@bkk_commuter_diary',
    province: 'กรุงเทพมหานคร',
    region: 'กทม.',
    isPilotProvince: false,
    virtue: 'discipline',
    virtueLabel: 'วินัย',
    sentiment: 'Negative',
    understandingScore: 74,
    publishedLabel: '3 วันที่แล้ว',
    daysAgo: 6,
    engagement: 21500,
    text: 'ยังพบมอเตอร์ไซค์ขับขี่บนทางเท้าและจอดทับทางม้าลายช่วงชั่วโมงเร่งด่วน อยากให้รณรงค์วินัยจราจรควบคู่การบังคับใช้กฎหมายอย่างจริงจัง',
    hashtags: ['#ไม่แซงคิวเคารพกฎจราจร', '#วินัยจราจร']
  },
  {
    id: 'se-m08',
    platform: 'YouTube',
    authorHandle: 'MDC Knowledge Channel',
    province: 'ขอนแก่น',
    region: 'ภาคตะวันออกเฉียงเหนือ',
    isPilotProvince: false,
    virtue: 'honesty',
    virtueLabel: 'สุจริต',
    sentiment: 'Neutral',
    understandingScore: 84,
    publishedLabel: '5 วันที่แล้ว',
    daysAgo: 12,
    engagement: 5180,
    text: 'เสวนาวิชาการเทียบผลประเมิน ITA กับดัชนีความสุจริตในพื้นที่ภาคอีสาน ชี้ชัดว่ากระบวนการมีส่วนร่วมของเยาวชนช่วยเพิ่มความเชื่อมั่นภาครัฐ',
    hashtags: ['#โปร่งใสITAท้องถิ่น', '#สุจริต']
  },
  {
    id: 'se-m09',
    platform: 'Facebook',
    authorHandle: 'เครือข่ายครอบครัวอบอุ่นภาคใต้',
    province: 'ภูเก็ต',
    region: 'ภาคใต้',
    isPilotProvince: false,
    virtue: 'sufficiency',
    virtueLabel: 'พอเพียง',
    sentiment: 'Neutral',
    understandingScore: 81,
    publishedLabel: '9 วันที่แล้ว',
    daysAgo: 18,
    engagement: 4320,
    text: 'แนวทางจัดสรรรายได้ท่องเที่ยวชุมชนแบบพอเพียงและแบ่งปันกองทุนสวัสดิการในหมู่บ้าน รับมือฤดูโลว์ซีซั่นอย่างมั่นคง',
    hashtags: ['#ออมเงินวิถีพอเพียงลดหนี้', '#พอเพียง']
  },
  {
    id: 'se-m10',
    platform: 'TikTok',
    authorHandle: '@chiangmai_green_youth',
    province: 'เชียงใหม่',
    region: 'ภาคเหนือ',
    isPilotProvince: false,
    virtue: 'gratitude',
    virtueLabel: 'กตัญญู',
    sentiment: 'Positive',
    understandingScore: 87,
    publishedLabel: '14 วันที่แล้ว',
    daysAgo: 35,
    engagement: 11200,
    text: 'เยาวชนล้านนาร่วมสืบสานภูมิปัญญาท้องถิ่นและจัดเวิร์กช็อปดิจิทัลให้ผู้สูงอายุในชุมชน รู้ทันแก๊งคอลเซ็นเตอร์อย่างปลอดภัย',
    hashtags: ['#กตัญญูดูแลผู้สูงวัยในชุมชน', '#กตัญญู']
  }
];

const VIRTUE_KEY_TO_THAI: Record<Exclude<SocialEyeVirtueKey, 'all'>, 'วินัย' | 'สุจริต' | 'จิตอาสา' | 'กตัญญู' | 'พอเพียง'> = {
  discipline: 'วินัย',
  honesty: 'สุจริต',
  volunteer: 'จิตอาสา',
  gratitude: 'กตัญญู',
  sufficiency: 'พอเพียง'
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function getPlatformMultiplier(
  virtueKey: Exclude<SocialEyeVirtueKey, 'all'>,
  platform: SocialEyePlatform
): number {
  if (platform === 'all') return 1;
  return PLATFORM_SHARE_BY_VIRTUE[virtueKey][platform] ?? 0.25;
}

function getDateRangeScale(range: SocialEyeDateRange): number {
  if (range === '7d') return 1;
  if (range === '30d') return 3.6;
  return 9.2;
}

function getMaxDaysForRange(range: SocialEyeDateRange): number {
  if (range === '7d') return 7;
  if (range === '30d') return 30;
  return 90;
}

export function computeSocialEyeAnalytics(filters: SocialEyeFilterState): SocialEyeAnalyticsBundle {
  const regionMult = REGION_MULTIPLIER[filters.region] ?? 1;
  const understandingOffset = REGION_UNDERSTANDING_OFFSET[filters.region] ?? 0;
  const rangeScale = getDateRangeScale(filters.dateRange);
  const selectedVirtueThai =
    filters.virtue === 'all' ? null : VIRTUE_KEY_TO_THAI[filters.virtue];

  // 1. Trend Data (Mention Volume + Public Understanding Score)
  const rawTrend = BASE_TREND_SERIES[filters.dateRange];
  const trendData: SocialEyeTrendPoint[] = rawTrend.map((pt) => {
    const scaleVirtue = (vKey: Exclude<SocialEyeVirtueKey, 'all'>, baseVal: number) => {
      if (filters.virtue !== 'all' && filters.virtue !== vKey) return 0;
      const pm = getPlatformMultiplier(vKey, filters.platform);
      return Math.max(1, Math.round(baseVal * regionMult * pm));
    };
    const scaleUs = (baseUs: number) =>
      Number(clamp(baseUs + understandingOffset, 0.35, 0.98).toFixed(2));

    return {
      date: pt.date,
      วินัย: scaleVirtue('discipline', pt.วินัย),
      สุจริต: scaleVirtue('honesty', pt.สุจริต),
      จิตอาสา: scaleVirtue('volunteer', pt.จิตอาสา),
      กตัญญู: scaleVirtue('gratitude', pt.กตัญญู),
      พอเพียง: scaleVirtue('sufficiency', pt.พอเพียง),
      us_วินัย: scaleUs(pt.us_วินัย),
      us_สุจริต: scaleUs(pt.us_สุจริต),
      us_จิตอาสา: scaleUs(pt.us_จิตอาสา),
      us_กตัญญู: scaleUs(pt.us_กตัญญู),
      us_พอเพียง: scaleUs(pt.us_พอเพียง)
    };
  });

  // Totals per virtue from trend series
  const totalsByVirtue: Record<Exclude<SocialEyeVirtueKey, 'all'>, number> = {
    discipline: trendData.reduce((s, p) => s + p.วินัย, 0),
    honesty: trendData.reduce((s, p) => s + p.สุจริต, 0),
    volunteer: trendData.reduce((s, p) => s + p.จิตอาสา, 0),
    gratitude: trendData.reduce((s, p) => s + p.กตัญญู, 0),
    sufficiency: trendData.reduce((s, p) => s + p.พอเพียง, 0)
  };

  // 2. Radar Data (5 Virtues awareness & understanding scores)
  const platformUsAdj =
    filters.platform === 'YouTube'
      ? 3
      : filters.platform === 'Facebook'
        ? 1
        : filters.platform === 'X'
          ? -2
          : 0;

  const radarData: SocialEyeRadarPoint[] = SOCIAL_EYE_VIRTUES.map((v) => {
    const score = Math.round(
      clamp(BASE_RADAR_SCORES[v.key] + understandingOffset * 100 + platformUsAdj, 50, 98)
    );
    const lastPt = trendData[trendData.length - 1];
    const usKey = `us_${v.label}` as keyof SocialEyeTrendPoint;
    const understanding = Math.round(Number(lastPt?.[usKey] || 0.78) * 100);
    return {
      key: v.key,
      virtue: v.label,
      subject: `${v.label} (${score})`,
      score,
      understanding,
      fullMark: 100
    };
  });

  // 3. Sentiment Breakdown (per virtue, scaled to thousands or exact counts)
  const sentimentData: SocialEyeSentimentPoint[] = SOCIAL_EYE_VIRTUES.filter(
    (v) => filters.virtue === 'all' || filters.virtue === v.key
  ).map((v) => {
    const total = totalsByVirtue[v.key];
    const ratio = BASE_SENTIMENT_RATIO[v.key];
    const pos = Math.round(total * ratio.pos);
    const neu = Math.round(total * ratio.neu);
    const neg = Math.max(0, total - pos - neu);
    return {
      key: v.key,
      name: v.label,
      Positive: pos,
      Neutral: neu,
      Negative: neg
    };
  });

  // 4. Popular Platforms Breakdown (per virtue)
  const platformData: SocialEyePlatformPoint[] = SOCIAL_EYE_VIRTUES.filter(
    (v) => filters.virtue === 'all' || filters.virtue === v.key
  ).map((v) => {
    const shares = PLATFORM_SHARE_BY_VIRTUE[v.key];
    const baseTotal =
      filters.platform === 'all'
        ? totalsByVirtue[v.key]
        : Math.round(totalsByVirtue[v.key] / Math.max(0.1, shares[filters.platform]));
    return {
      key: v.key,
      name: v.label,
      Facebook:
        filters.platform === 'all' || filters.platform === 'Facebook'
          ? Math.round(baseTotal * shares.Facebook)
          : 0,
      TikTok:
        filters.platform === 'all' || filters.platform === 'TikTok'
          ? Math.round(baseTotal * shares.TikTok)
          : 0,
      X:
        filters.platform === 'all' || filters.platform === 'X'
          ? Math.round(baseTotal * shares.X)
          : 0,
      YouTube:
        filters.platform === 'all' || filters.platform === 'YouTube'
          ? Math.round(baseTotal * shares.YouTube)
          : 0
    };
  });

  // 5. Provinces & Regions Breakdown (Complete ALL 5 virtues including วินัย!)
  const provinceData: SocialEyeProvincePoint[] = BASE_PROVINCES.filter(
    (p) => filters.region === 'all' || p.region === filters.region
  )
    .map((p) => {
      const calcV = (vKey: Exclude<SocialEyeVirtueKey, 'all'>, baseVal: number) => {
        if (filters.virtue !== 'all' && filters.virtue !== vKey) return 0;
        const pm = getPlatformMultiplier(vKey, filters.platform);
        return Math.max(1, Math.round(baseVal * rangeScale * pm));
      };
      const วินัย = calcV('discipline', p.วินัย);
      const สุจริต = calcV('honesty', p.สุจริต);
      const จิตอาสา = calcV('volunteer', p.จิตอาสา);
      const กตัญญู = calcV('gratitude', p.กตัญญู);
      const พอเพียง = calcV('sufficiency', p.พอเพียง);
      return {
        name: p.isPilot ? `${p.name} ★` : p.name,
        region: p.region,
        isPilot: p.isPilot,
        วินัย,
        สุจริต,
        จิตอาสา,
        กตัญญู,
        พอเพียง,
        total: วินัย + สุจริต + จิตอาสา + กตัญญู + พอเพียง
      };
    })
    .sort((a, b) => b.total - a.total);

  // 6. KPI Aggregates
  const totalMentions = Object.values(totalsByVirtue).reduce((s, n) => s + n, 0);
  const totalPos = sentimentData.reduce((s, r) => s + r.Positive, 0);
  const totalNeu = sentimentData.reduce((s, r) => s + r.Neutral, 0);
  const totalNeg = sentimentData.reduce((s, r) => s + r.Negative, 0);
  const sentTotal = Math.max(1, totalPos + totalNeu + totalNeg);

  const positivePct = Number(((totalPos / sentTotal) * 100).toFixed(1));
  const neutralPct = Number(((totalNeu / sentTotal) * 100).toFixed(1));
  const negativePct = Number(((totalNeg / sentTotal) * 100).toFixed(1));

  const activeRadar =
    filters.virtue === 'all'
      ? radarData
      : radarData.filter((r) => r.key === filters.virtue);
  const avgUnderstandingPct = Number(
    (
      activeRadar.reduce((s, r) => s + r.understanding, 0) / Math.max(1, activeRadar.length)
    ).toFixed(1)
  );

  let topVirtueKey: Exclude<SocialEyeVirtueKey, 'all'> = 'discipline';
  let topVirtueCount = -1;
  for (const v of SOCIAL_EYE_VIRTUES) {
    if (totalsByVirtue[v.key] > topVirtueCount) {
      topVirtueCount = totalsByVirtue[v.key];
      topVirtueKey = v.key;
    }
  }
  const topVirtueMeta = SOCIAL_EYE_VIRTUES.find((v) => v.key === topVirtueKey) || SOCIAL_EYE_VIRTUES[0];
  const topVirtueSharePct = Number(
    ((Math.max(0, topVirtueCount) / Math.max(1, totalMentions)) * 100).toFixed(1)
  );

  const mentionsGrowthPct =
    filters.dateRange === '7d' ? 14.8 : filters.dateRange === '30d' ? 21.4 : 32.6;

  // 7. Trending Keywords & Sample Mentions
  const kwLower = filters.keyword.trim().toLowerCase();
  const trendingKeywords = SEED_TRENDING_KEYWORDS.filter((k) => {
    if (filters.virtue !== 'all' && k.virtue !== filters.virtue) return false;
    if (filters.region !== 'all' && k.region !== 'ทั่วประเทศ' && k.region !== filters.region) {
      return false;
    }
    if (filters.sentiment !== 'all' && k.sentiment !== filters.sentiment) return false;
    if (kwLower && !k.tag.toLowerCase().includes(kwLower) && !k.virtueLabel.includes(kwLower)) {
      return false;
    }
    return true;
  }).map((k) => ({
    ...k,
    mentions: Math.max(12, Math.round(k.mentions * (rangeScale / 3.6) * regionMult))
  }));

  const maxDays = getMaxDaysForRange(filters.dateRange);
  const sampleMentions = SEED_SAMPLE_MENTIONS.filter((m) => {
    if (m.daysAgo > maxDays) return false;
    if (filters.platform !== 'all' && m.platform !== filters.platform) return false;
    if (filters.virtue !== 'all' && m.virtue !== filters.virtue) return false;
    if (filters.region !== 'all' && m.region !== filters.region) return false;
    if (filters.sentiment !== 'all' && m.sentiment !== filters.sentiment) return false;
    if (kwLower) {
      const hay = `${m.text} ${m.province} ${m.authorHandle} ${m.virtueLabel} ${m.hashtags.join(' ')}`.toLowerCase();
      if (!hay.includes(kwLower)) return false;
    }
    return true;
  });

  // Reference selectedVirtueThai to avoid unused variable warnings if needed
  void selectedVirtueThai;

  return {
    dataSourceMode: 'demo_seed',
    dataSourceLabel: 'ชุดข้อมูลตัวอย่างเชิงวิเคราะห์ (Interactive Demo Dataset • พร้อมรองรับการเชื่อม Social Listening API)',
    lastSyncedLabel: 'อัปเดตล่าสุด 8 ธ.ค. 2569 • 4 แพลตฟอร์มหลัก (Facebook, TikTok, X, YouTube)',
    kpis: {
      totalMentions,
      mentionsGrowthPct,
      positivePct,
      neutralPct,
      negativePct,
      avgUnderstandingPct,
      topVirtueLabel: topVirtueMeta.fullLabel,
      topVirtueKey,
      topVirtueSharePct
    },
    trendData,
    radarData,
    sentimentData,
    platformData,
    provinceData,
    trendingKeywords,
    sampleMentions
  };
}

export async function fetchSocialEyeAnalytics(
  filters: SocialEyeFilterState
): Promise<SocialEyeAnalyticsBundle> {
  return computeSocialEyeAnalytics(filters);
}
