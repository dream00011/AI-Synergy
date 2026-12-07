import React, { useState, useEffect } from 'react';
import {
  Database,
  Layers,
  Building2,
  Users,
  BookOpen,
  Heart,
  ShieldCheck,
  Sparkles,
  Compass,
  Landmark,
  TrendingUp,
  Globe,
  HeartHandshake,
  Handshake,
  Scale,
  Smile,
  HandHeart,
  UserCheck,
  UsersRound,
  Home,
  HouseHeart,
  Baby,
  PersonStanding,
  Accessibility,
  Ribbon,
  Gift,
  Award,
  Trophy,
  Medal,
  Crown,
  GraduationCap,
  School,
  Library,
  NotebookPen,
  BookMarked,
  Brain,
  Lightbulb,
  Microscope,
  Palette,
  Music,
  Drama,
  Church,
  ScrollText,
  Feather,
  Megaphone,
  MessageCircleHeart,
  Building,
  Gavel,
  Shield,
  ShieldAlert,
  BadgeCheck,
  FileCheck2,
  ClipboardCheck,
  Map,
  MapPin,
  MapPinned,
  Navigation,
  Flag,
  Signpost,
  Route,
  Earth,
  Radar,
  Coins,
  Wallet,
  PiggyBank,
  Banknote,
  Briefcase,
  Store,
  ShoppingBag,
  Factory,
  Sprout,
  Leaf,
  TreePine,
  Trees,
  Sun,
  Droplets,
  Recycle,
  Wind,
  Stethoscope,
  Activity,
  Hospital,
  Pill,
  Apple,
  Utensils,
  Car,
  Bus,
  TrainFront,
  Bike,
  Zap,
  Flame,
  BarChart3,
  PieChart,
  LineChart,
  Table2,
  FileSpreadsheet,
  FolderKanban,
  Network,
  Cpu,
  Server,
  Workflow,
  Star,
  Gem,
  Flower2,
  Clover,
  SunMedium,
  MoonStar,
  Rainbow,
  Sunrise,
  ThumbsUp,
  BookmarkCheck,
  HandHelping,
  HeartPulse,
  HeartPlus,
  SmilePlus,
  PartyPopper,
  Sparkle,
  User,
  UserPlus,
  UserCog,
  UserRoundCheck,
  Contact,
  IdCard,
  Footprints,
  Tent,
  Warehouse,
  Castle,
  Hotel,
  HousePlus,
  Lamp,
  Armchair,
  BedDouble,
  KeyRound,
  Book,
  BookText,
  BookCopy,
  PenTool,
  Pencil,
  Ruler,
  Calculator,
  FlaskConical,
  Atom,
  Dna,
  Telescope,
  Orbit,
  Camera,
  Video,
  Radio,
  Newspaper,
  FileText,
  Files,
  FolderOpen,
  Archive,
  ClipboardList,
  ListChecks,
  CheckSquare,
  Stamp,
  Lock,
  ShieldPlus,
  Siren,
  BellRing,
  Calendar,
  CalendarCheck,
  Clock,
  Target,
  CreditCard,
  Receipt,
  HandCoins,
  CircleDollarSign,
  BadgePercent,
  ShoppingCart,
  Package,
  Truck,
  Tractor,
  Wheat,
  Flower,
  Fish,
  Bird,
  Mountain,
  Waves,
  CloudSun,
  Cross,
  Syringe,
  Thermometer,
  Dumbbell,
  Volleyball,
  Ship,
  Plane,
  Ambulance,
  TrafficCone,
  LifeBuoy,
  ChartArea,
  ChartCandlestick,
  ChartScatter,
  Gauge,
  Presentation,
  Monitor,
  Smartphone,
  Wifi,
  Share2,
  Link2,
  Check,
  X,
  Plus,
  UploadCloud,
  type LucideIcon
} from 'lucide-react';
import type { MdcCoreTopicRecord } from '../data/dataCleansingService';

export const MDC_TOPIC_ICON_OPTIONS = [
  // 1-12: ชุดไอคอนมาตรฐานเดิม (Backward compatible)
  { id: 'Database', label: 'ฐานข้อมูล' },
  { id: 'Layers', label: 'หมวดหมู่' },
  { id: 'Building2', label: 'องค์กรคุณธรรม' },
  { id: 'Users', label: 'ชุมชน/เครือข่าย' },
  { id: 'BookOpen', label: 'วิชาการ/วิจัย' },
  { id: 'Heart', label: 'จิตอาสา/สังคม' },
  { id: 'ShieldCheck', label: 'ธรรมาภิบาล' },
  { id: 'Sparkles', label: 'นวัตกรรมคุณธรรม' },
  { id: 'Compass', label: 'นโยบาย/ยุทธศาสตร์' },
  { id: 'Landmark', label: 'ภาครัฐ/จังหวัด' },
  { id: 'TrendingUp', label: 'ตัวชี้วัด/KPI' },
  { id: 'Globe', label: 'เครือข่ายสากล' },

  // 13-30: คุณธรรม สังคม จิตอาสา ครอบครัว และเกียรติยศ
  { id: 'HeartHandshake', label: 'จิตอาสาและความร่วมมือ' },
  { id: 'Handshake', label: 'ภาคีเครือข่าย' },
  { id: 'Scale', label: 'ความยุติธรรมและสุจริต' },
  { id: 'Smile', label: 'ความสุขและสุขภาวะ' },
  { id: 'HandHeart', label: 'การแบ่งปันและเอื้ออาทร' },
  { id: 'UserCheck', label: 'ผู้ผ่านเกณฑ์/วิทยากร' },
  { id: 'UsersRound', label: 'กลุ่มประชากรและสังคม' },
  { id: 'Home', label: 'ครอบครัวและครัวเรือน' },
  { id: 'HouseHeart', label: 'บ้านอบอุ่น/ชุมชนคุณธรรม' },
  { id: 'Baby', label: 'เด็กปฐมวัย' },
  { id: 'PersonStanding', label: 'พลเมืองและบุคคล' },
  { id: 'Accessibility', label: 'กลุ่มเปราะบาง/ผู้พิการ' },
  { id: 'Ribbon', label: 'การรณรงค์ทางสังคม' },
  { id: 'Gift', label: 'การบริจาคและสวัสดิการ' },
  { id: 'Award', label: 'รางวัลและต้นแบบ' },
  { id: 'Trophy', label: 'ความเป็นเลิศ' },
  { id: 'Medal', label: 'เกียรติบัตรคุณธรรม' },
  { id: 'Crown', label: 'ผู้นำต้นแบบ' },

  // 31-46: การศึกษา เยาวชน ศาสนา วัฒนธรรม และการสื่อสาร
  { id: 'GraduationCap', label: 'การศึกษาและเยาวชน' },
  { id: 'School', label: 'โรงเรียนคุณธรรม' },
  { id: 'Library', label: 'แหล่งเรียนรู้' },
  { id: 'NotebookPen', label: 'หลักสูตรและบันทึก' },
  { id: 'BookMarked', label: 'คู่มือมาตรฐาน' },
  { id: 'Brain', label: 'พฤติกรรมศาสตร์และปัญญา' },
  { id: 'Lightbulb', label: 'แนวคิดและนวัตกรรม' },
  { id: 'Microscope', label: 'งานวิจัยเชิงลึก' },
  { id: 'Palette', label: 'ศิลปะและสร้างสรรค์' },
  { id: 'Music', label: 'ดนตรีและสุนทรียะ' },
  { id: 'Drama', label: 'วัฒนธรรมและการแสดง' },
  { id: 'Church', label: 'ศาสนสถานและบวร' },
  { id: 'ScrollText', label: 'กฎบัตรและข้อตกลง' },
  { id: 'Feather', label: 'วรรณกรรมและสื่อสร้างสรรค์' },
  { id: 'Megaphone', label: 'ประชาสัมพันธ์และสื่อสาร' },
  { id: 'MessageCircleHeart', label: 'สื่อสารเชิงบวก' },

  // 47-62: ภาครัฐ กฎหมาย ความปลอดภัย และข้อมูลเชิงพื้นที่
  { id: 'Building', label: 'หน่วยงานและองค์กร' },
  { id: 'Gavel', label: 'กฎหมายและระเบียบวินัย' },
  { id: 'Shield', label: 'ภูมิคุ้มกันทางสังคม' },
  { id: 'ShieldAlert', label: 'การเฝ้าระวังความเสี่ยง' },
  { id: 'BadgeCheck', label: 'การรับรองมาตรฐาน' },
  { id: 'FileCheck2', label: 'การตรวจประเมิน' },
  { id: 'ClipboardCheck', label: 'แบบสำรวจและประเมินผล' },
  { id: 'Map', label: 'แผนที่เชิงพื้นที่' },
  { id: 'MapPin', label: 'พิกัดจังหวัด/อำเภอ' },
  { id: 'MapPinned', label: 'พื้นที่เป้าหมาย' },
  { id: 'Navigation', label: 'ทิศทางยุทธศาสตร์' },
  { id: 'Flag', label: 'เป้าหมายระดับชาติ' },
  { id: 'Signpost', label: 'แนวทางขับเคลื่อน' },
  { id: 'Route', label: 'เส้นทางพัฒนาพฤติกรรม' },
  { id: 'Earth', label: 'ความยั่งยืนระดับโลก' },
  { id: 'Radar', label: 'ระบบตรวจจับพื้นที่เสี่ยง' },

  // 63-78: เศรษฐกิจพอเพียง การเงิน อาชีพ และสิ่งแวดล้อม
  { id: 'Coins', label: 'Moral Credit / การเงิน' },
  { id: 'Wallet', label: 'วินัยทางการเงินครัวเรือน' },
  { id: 'PiggyBank', label: 'การออมและพอเพียง' },
  { id: 'Banknote', label: 'รายได้และเศรษฐกิจฐานราก' },
  { id: 'Briefcase', label: 'อาชีพและแรงงาน' },
  { id: 'Store', label: 'วิสาหกิจชุมชน/ธุรกิจ' },
  { id: 'ShoppingBag', label: 'การบริโภคอย่างรับผิดชอบ' },
  { id: 'Factory', label: 'ภาคอุตสาหกรรม' },
  { id: 'Sprout', label: 'การเติบโตและต้นกล้า' },
  { id: 'Leaf', label: 'สิ่งแวดล้อมและสีเขียว' },
  { id: 'TreePine', label: 'ป่าไม้และทรัพยากร' },
  { id: 'Trees', label: 'พื้นที่สีเขียวชุมชน' },
  { id: 'Sun', label: 'พลังงานสะอาดและอากาศ' },
  { id: 'Droplets', label: 'ทรัพยากรน้ำ' },
  { id: 'Recycle', label: 'การจัดการขยะและรีไซเคิล' },
  { id: 'Wind', label: 'คุณภาพอากาศ/PM2.5' },

  // 79-90: สาธารณสุข โภชนาการ คมนาคม และพลังงาน
  { id: 'Stethoscope', label: 'สาธารณสุขและการแพทย์' },
  { id: 'Activity', label: 'ดัชนีสุขภาพและพลวัต' },
  { id: 'Hospital', label: 'โรงพยาบาลและสถานพยาบาล' },
  { id: 'Pill', label: 'การป้องกันยาเสพติด/ยา' },
  { id: 'Apple', label: 'โภชนาการและสุขภาวะ' },
  { id: 'Utensils', label: 'ความมั่นคงทางอาหาร' },
  { id: 'Car', label: 'วินัยจราจรและอุบัติเหตุ' },
  { id: 'Bus', label: 'ขนส่งสาธารณะ' },
  { id: 'TrainFront', label: 'โครงสร้างพื้นฐานคมนาคม' },
  { id: 'Bike', label: 'การเดินทางที่เป็นมิตร' },
  { id: 'Zap', label: 'พลังงานและการขับเคลื่อน' },
  { id: 'Flame', label: 'การป้องกันภัยและไฟป่า' },

  // 91-100: ข้อมูล สถิติ เครือข่าย และเทคโนโลยี
  { id: 'BarChart3', label: 'สถิติและกราฟแท่ง' },
  { id: 'PieChart', label: 'สัดส่วนและโครงสร้างข้อมูล' },
  { id: 'LineChart', label: 'แนวโน้มและอนุกรมเวลา' },
  { id: 'Table2', label: 'ตารางข้อมูลมาตรฐาน' },
  { id: 'FileSpreadsheet', label: 'ชุดข้อมูล CSV/Excel' },
  { id: 'FolderKanban', label: 'แผนงานและโครงการ' },
  { id: 'Network', label: 'การเชื่อมโยง Synergy' },
  { id: 'Cpu', label: 'ปัญญาประดิษฐ์และประมวลผล' },
  { id: 'Server', label: 'คลังข้อมูลกลาง PostgreSQL' },
  { id: 'Workflow', label: 'กระบวนการและ Pipeline' },

  // 101-116: คุณธรรม แรงบันดาลใจ ความห่วงใย และพลังบวก
  { id: 'Star', label: 'ดาวเด่นและต้นแบบ' },
  { id: 'Gem', label: 'คุณค่าและเพชรน้ำหนึ่ง' },
  { id: 'Flower2', label: 'ความงดงามทางจิตใจ' },
  { id: 'Clover', label: 'ความสมดุลและสันติสุข' },
  { id: 'SunMedium', label: 'แสงสว่างและความโปร่งใส' },
  { id: 'MoonStar', label: 'ความสงบและสติ' },
  { id: 'Rainbow', label: 'ความหลากหลายอย่างสมานฉันท์' },
  { id: 'Sunrise', label: 'ความหวังและเริ่มต้นใหม่' },
  { id: 'ThumbsUp', label: 'การชื่นชมและเสริมแรงบวก' },
  { id: 'BookmarkCheck', label: 'บันทึกความดีที่ยืนยันแล้ว' },
  { id: 'HandHelping', label: 'การช่วยเหลือเกื้อกูล' },
  { id: 'HeartPulse', label: 'พลังใจและสุขภาพจิต' },
  { id: 'HeartPlus', label: 'เพิ่มพูนความดี' },
  { id: 'SmilePlus', label: 'สร้างสุขในชุมชน' },
  { id: 'PartyPopper', label: 'กิจกรรมเชิดชูเกียรติ' },
  { id: 'Sparkle', label: 'ประกายคุณธรรม' },

  // 117-132: บุคคล ครอบครัว เยาวชน และพื้นที่ชุมชน
  { id: 'User', label: 'รายบุคคล' },
  { id: 'UserPlus', label: 'ขยายสมาชิกเครือข่าย' },
  { id: 'UserCog', label: 'ผู้บริหารจัดการและพัฒนาคน' },
  { id: 'UserRoundCheck', label: 'บุคคลต้นแบบคุณธรรม' },
  { id: 'Contact', label: 'ทำเนียบผู้ประสานงาน' },
  { id: 'IdCard', label: 'ทะเบียนสมาชิกและบัตรประจำตัว' },
  { id: 'Footprints', label: 'ก้าวเล็กๆ สร้างพฤติกรรม' },
  { id: 'Tent', label: 'ค่ายเยาวชนและภาคสนาม' },
  { id: 'Warehouse', label: 'คลังทรัพยากรชุมชน' },
  { id: 'Castle', label: 'มรดกทางวัฒนธรรม' },
  { id: 'Hotel', label: 'บริการและการท่องเที่ยวชุมชน' },
  { id: 'HousePlus', label: 'ขยายเครือข่ายบ้านคุณธรรม' },
  { id: 'Lamp', label: 'แสงปัญญาในครัวเรือน' },
  { id: 'Armchair', label: 'พื้นที่พักผ่อนและผู้สูงวัย' },
  { id: 'BedDouble', label: 'ที่อยู่อาศัยและคุณภาพชีวิต' },
  { id: 'KeyRound', label: 'กุญแจสู่ความสำเร็จ' },

  // 133-148: การศึกษา วิทยาศาสตร์ ศิลปะ และสื่อสารมวลชน
  { id: 'Book', label: 'ตำราและองค์ความรู้' },
  { id: 'BookText', label: 'เอกสารวิชาการและรายงาน' },
  { id: 'BookCopy', label: 'ชุดสื่อการเรียนรู้' },
  { id: 'PenTool', label: 'การออกแบบและสร้างสรรค์' },
  { id: 'Pencil', label: 'การเขียนและแบบฝึกหัด' },
  { id: 'Ruler', label: 'เกณฑ์วัดและมาตรฐาน' },
  { id: 'Calculator', label: 'การคำนวณและงบประมาณ' },
  { id: 'FlaskConical', label: 'การทดลองเชิงพฤติกรรม' },
  { id: 'Atom', label: 'วิทยาศาสตร์และเทคโนโลยี' },
  { id: 'Dna', label: 'อัตลักษณ์และรากฐานคุณธรรม' },
  { id: 'Telescope', label: 'วิสัยทัศน์ระยะยาว' },
  { id: 'Orbit', label: 'ระบบนิเวศคุณธรรม' },
  { id: 'Camera', label: 'สื่อภาพและสารคดี' },
  { id: 'Video', label: 'สื่อวิดีโอและมัลติมีเดีย' },
  { id: 'Radio', label: 'วิทยุชุมชนและเสียงตามสาย' },
  { id: 'Newspaper', label: 'ข่าวสารและวารสาร' },

  // 149-164: ธรรมาภิบาล เอกสาร ความปลอดภัย และเวลา
  { id: 'FileText', label: 'รายงานและบันทึกข้อความ' },
  { id: 'Files', label: 'คลังเอกสารอ้างอิง' },
  { id: 'FolderOpen', label: 'แฟ้มโครงการและแผนงาน' },
  { id: 'Archive', label: 'จดหมายเหตุและข้อมูลย้อนหลัง' },
  { id: 'ClipboardList', label: 'รายการติดตามและประเมิน' },
  { id: 'ListChecks', label: 'รายการตรวจสอบครบถ้วน' },
  { id: 'CheckSquare', label: 'ผ่านเกณฑ์การรับรอง' },
  { id: 'Stamp', label: 'การรับรองอย่างเป็นทางการ' },
  { id: 'Lock', label: 'ความปลอดภัยและความลับ PDPA' },
  { id: 'ShieldPlus', label: 'เสริมสร้างภูมิคุ้มกันเพิ่ม' },
  { id: 'Siren', label: 'แจ้งเตือนภัยและเหตุฉุกเฉิน' },
  { id: 'BellRing', label: 'การแจ้งเตือนและติดตามผล' },
  { id: 'Calendar', label: 'ปฏิทินกิจกรรมประจำปี' },
  { id: 'CalendarCheck', label: 'แผนงานที่ดำเนินการแล้ว' },
  { id: 'Clock', label: 'ชั่วโมงความดีและเวลา' },
  { id: 'Target', label: 'เป้าหมายเชิงยุทธศาสตร์' },

  // 165-180: เศรษฐกิจพอเพียง เกษตรกรรม อาหาร และธรรมชาติ
  { id: 'CreditCard', label: 'ธุรกรรมและการเงินดิจิทัล' },
  { id: 'Receipt', label: 'บัญชีครัวเรือนและรายรับจ่าย' },
  { id: 'HandCoins', label: 'การออมและการให้' },
  { id: 'CircleDollarSign', label: 'เศรษฐกิจและงบประมาณ' },
  { id: 'BadgePercent', label: 'สัดส่วนและดอกเบี้ยที่เป็นธรรม' },
  { id: 'ShoppingCart', label: 'ตลาดชุมชนและผู้บริโภค' },
  { id: 'Package', label: 'สินค้าชุมชนและโลจิสติกส์' },
  { id: 'Truck', label: 'การขนส่งและกระจายสินค้า' },
  { id: 'Tractor', label: 'เกษตรกรรมและชุมชนชนบท' },
  { id: 'Wheat', label: 'เกษตรอินทรีย์และความมั่นคงอาหาร' },
  { id: 'Flower', label: 'ธรรมชาติและภูมิทัศน์' },
  { id: 'Fish', label: 'ประมงพื้นบ้านและนิเวศน้ำ' },
  { id: 'Bird', label: 'ความหลากหลายทางชีวภาพ' },
  { id: 'Mountain', label: 'พื้นที่สูงและต้นน้ำ' },
  { id: 'Waves', label: 'ทะเล ชายฝั่ง และแหล่งน้ำ' },
  { id: 'CloudSun', label: 'ภูมิอากาศและสิ่งแวดล้อม' },

  // 181-190: สุขภาพ กีฬา คมนาคม และการกู้ภัย
  { id: 'Cross', label: 'การปฐมพยาบาลและช่วยเหลือ' },
  { id: 'Syringe', label: 'วัคซีนและป้องกันโรค' },
  { id: 'Thermometer', label: 'เฝ้าระวังสุขภาวะ' },
  { id: 'Dumbbell', label: 'ออกกำลังกายและสุขภาพกาย' },
  { id: 'Volleyball', label: 'กีฬาเยาวชนและนันทนาการ' },
  { id: 'Ship', label: 'การเดินเรือและคมนาคมทางน้ำ' },
  { id: 'Plane', label: 'การเดินทางและความเชื่อมโยง' },
  { id: 'Ambulance', label: 'การแพทย์ฉุกเฉิน' },
  { id: 'TrafficCone', label: 'ความปลอดภัยทางถนน' },
  { id: 'LifeBuoy', label: 'ตาข่ายความปลอดภัยทางสังคม' },

  // 191-200: การวิเคราะห์ข้อมูล ดิจิทัล และการเชื่อมโยง
  { id: 'ChartArea', label: 'กราฟพื้นที่และการเติบโต' },
  { id: 'ChartCandlestick', label: 'ช่วงความผันผวนข้อมูล' },
  { id: 'ChartScatter', label: 'การกระจายตัวและสหสัมพันธ์' },
  { id: 'Gauge', label: 'มาตรวัดดัชนีและประสิทธิภาพ' },
  { id: 'Presentation', label: 'การนำเสนอผู้บริหาร' },
  { id: 'Monitor', label: 'ระบบแดชบอร์ดดิจิทัล' },
  { id: 'Smartphone', label: 'แอปพลิเคชันและมือถือ' },
  { id: 'Wifi', label: 'การเข้าถึงอินเทอร์เน็ต' },
  { id: 'Share2', label: 'การแบ่งปันข้อมูลเปิด' },
  { id: 'Link2', label: 'การเชื่อมโยงฐานข้อมูล' }
] as const;

const MDC_TOPIC_ICON_MAP: Record<string, LucideIcon> = {
  Database,
  Layers,
  Building2,
  Users,
  BookOpen,
  Heart,
  ShieldCheck,
  Sparkles,
  Compass,
  Landmark,
  TrendingUp,
  Globe,
  HeartHandshake,
  Handshake,
  Scale,
  Smile,
  HandHeart,
  UserCheck,
  UsersRound,
  Home,
  HouseHeart,
  Baby,
  PersonStanding,
  Accessibility,
  Ribbon,
  Gift,
  Award,
  Trophy,
  Medal,
  Crown,
  GraduationCap,
  School,
  Library,
  NotebookPen,
  BookMarked,
  Brain,
  Lightbulb,
  Microscope,
  Palette,
  Music,
  Drama,
  Church,
  ScrollText,
  Feather,
  Megaphone,
  MessageCircleHeart,
  Building,
  Gavel,
  Shield,
  ShieldAlert,
  BadgeCheck,
  FileCheck2,
  ClipboardCheck,
  Map,
  MapPin,
  MapPinned,
  Navigation,
  Flag,
  Signpost,
  Route,
  Earth,
  Radar,
  Coins,
  Wallet,
  PiggyBank,
  Banknote,
  Briefcase,
  Store,
  ShoppingBag,
  Factory,
  Sprout,
  Leaf,
  TreePine,
  Trees,
  Sun,
  Droplets,
  Recycle,
  Wind,
  Stethoscope,
  Activity,
  Hospital,
  Pill,
  Apple,
  Utensils,
  Car,
  Bus,
  TrainFront,
  Bike,
  Zap,
  Flame,
  BarChart3,
  PieChart,
  LineChart,
  Table2,
  FileSpreadsheet,
  FolderKanban,
  Network,
  Cpu,
  Server,
  Workflow,
  Star,
  Gem,
  Flower2,
  Clover,
  SunMedium,
  MoonStar,
  Rainbow,
  Sunrise,
  ThumbsUp,
  BookmarkCheck,
  HandHelping,
  HeartPulse,
  HeartPlus,
  SmilePlus,
  PartyPopper,
  Sparkle,
  User,
  UserPlus,
  UserCog,
  UserRoundCheck,
  Contact,
  IdCard,
  Footprints,
  Tent,
  Warehouse,
  Castle,
  Hotel,
  HousePlus,
  Lamp,
  Armchair,
  BedDouble,
  KeyRound,
  Book,
  BookText,
  BookCopy,
  PenTool,
  Pencil,
  Ruler,
  Calculator,
  FlaskConical,
  Atom,
  Dna,
  Telescope,
  Orbit,
  Camera,
  Video,
  Radio,
  Newspaper,
  FileText,
  Files,
  FolderOpen,
  Archive,
  ClipboardList,
  ListChecks,
  CheckSquare,
  Stamp,
  Lock,
  ShieldPlus,
  Siren,
  BellRing,
  Calendar,
  CalendarCheck,
  Clock,
  Target,
  CreditCard,
  Receipt,
  HandCoins,
  CircleDollarSign,
  BadgePercent,
  ShoppingCart,
  Package,
  Truck,
  Tractor,
  Wheat,
  Flower,
  Fish,
  Bird,
  Mountain,
  Waves,
  CloudSun,
  Cross,
  Syringe,
  Thermometer,
  Dumbbell,
  Volleyball,
  Ship,
  Plane,
  Ambulance,
  TrafficCone,
  LifeBuoy,
  ChartArea,
  ChartCandlestick,
  ChartScatter,
  Gauge,
  Presentation,
  Monitor,
  Smartphone,
  Wifi,
  Share2,
  Link2
};

export const MDC_TOPIC_COLOR_OPTIONS = [
  { hex: '#0284c7', label: 'น้ำเงิน' },
  { hex: '#7c3aed', label: 'ม่วง' },
  { hex: '#d97706', label: 'อำพัน' },
  { hex: '#059669', label: 'เขียวมรกต' },
  { hex: '#e11d48', label: 'แดงกุหลาบ' },
  { hex: '#0891b2', label: 'ฟ้าอมเขียว' },
  { hex: '#4f46e5', label: 'คราม' },
  { hex: '#ea580c', label: 'ส้ม' }
] as const;

export function renderMdcTopicIcon(iconName: string, size = 16, color = '#ffffff') {
  const IconComp = MDC_TOPIC_ICON_MAP[iconName] || Database;
  return <IconComp size={size} color={color} />;
}

export interface MdcCoreTopicFormCardProps {
  editingTopic?: MdcCoreTopicRecord | null;
  compact?: boolean;
  isSaving?: boolean;
  onSave: (payload: {
    id?: string;
    title: string;
    description: string;
    iconName: string;
    color: string;
  }) => Promise<void> | void;
  onSaveAndImport?: (payload: {
    id?: string;
    title: string;
    description: string;
    iconName: string;
    color: string;
  }) => Promise<void> | void;
  onCancel: () => void;
}

export const MdcCoreTopicFormCard: React.FC<MdcCoreTopicFormCardProps> = ({
  editingTopic = null,
  compact = false,
  isSaving = false,
  onSave,
  onSaveAndImport,
  onCancel
}) => {
  const [title, setTitle] = useState(editingTopic?.title || '');
  const [description, setDescription] = useState(editingTopic?.description || '');
  const [iconName, setIconName] = useState(editingTopic?.iconName || 'Building2');
  const [color, setColor] = useState(editingTopic?.color || '#0891b2');
  const [errMsg, setErrMsg] = useState('');

  useEffect(() => {
    setTitle(editingTopic?.title || '');
    setDescription(editingTopic?.description || '');
    setIconName(editingTopic?.iconName || 'Building2');
    setColor(editingTopic?.color || '#0891b2');
    setErrMsg('');
  }, [editingTopic]);

  const buildValidatedPayload = () => {
    const trimmed = title.trim();
    if (!trimmed) {
      setErrMsg('กรุณาระบุชื่อหัวข้อข้อมูลศูนย์คุณธรรม');
      return null;
    }
    setErrMsg('');
    return {
      id: editingTopic?.id,
      title: trimmed,
      description:
        description.trim() ||
        `คลังชุดข้อมูลภายในศูนย์คุณธรรม หมวด "${trimmed}" สำหรับเตรียมข้อมูล 6 ขั้นตอนและวิเคราะห์ Synergy`,
      iconName,
      color
    };
  };

  const handleSubmit = async () => {
    const payload = buildValidatedPayload();
    if (!payload) return;
    await onSave(payload);
  };

  const handleSubmitAndImport = async () => {
    const payload = buildValidatedPayload();
    if (!payload) return;
    if (onSaveAndImport) {
      await onSaveAndImport(payload);
    } else {
      await onSave(payload);
    }
  };

  return (
    <div
      style={{
        background: compact ? '#f8fafc' : 'linear-gradient(135deg, #ffffff 0%, #f0f9ff 100%)',
        borderRadius: compact ? '14px' : '18px',
        border: `2px solid ${color}`,
        padding: compact ? '16px' : '22px',
        boxShadow: compact ? '0 4px 14px rgba(2, 132, 199, 0.08)' : '0 8px 26px rgba(2, 132, 199, 0.12)',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px'
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          borderBottom: '1px solid #e2e8f0',
          paddingBottom: '10px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '10px',
              background: color,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            {renderMdcTopicIcon(iconName, 17, '#ffffff')}
          </div>
          <div>
            <h4 style={{ margin: 0, fontSize: compact ? '14px' : '15px', fontWeight: 800, color: '#0f172a' }}>
              {editingTopic ? `✏️ แก้ไขหัวข้อ: ${editingTopic.title}` : '➕ สร้างหัวข้อใหม่ของศูนย์คุณธรรม (Custom MDC Topic)'}
            </h4>
            <p style={{ margin: '2px 0 0 0', fontSize: '11px', color: '#64748b' }}>
              บันทึกถาวรลงฐานข้อมูล PostgreSQL (DB-MDC) แชร์ทุกเครื่อง พร้อมนำเข้าไฟล์ Excel/CSV และทำ Clean 6 ขั้นตอนได้ทันที
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCancel}
          style={{
            background: '#ffffff',
            border: '1px solid #cbd5e1',
            borderRadius: '8px',
            padding: '5px 10px',
            cursor: 'pointer',
            color: '#64748b',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            fontSize: '12px',
            fontWeight: 700
          }}
        >
          <X size={14} />
          ปิด
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
        <div>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#1e293b', marginBottom: '5px' }}>
            ชื่อหัวข้อข้อมูลศูนย์คุณธรรม *
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (errMsg) setErrMsg('');
            }}
            placeholder="เช่น องค์กรคุณธรรมต้นแบบ, ชุมชนคุณธรรม, เครือข่ายเยาวชนคุณธรรม"
            style={{
              width: '100%',
              padding: '9px 12px',
              borderRadius: '10px',
              border: errMsg ? '1.5px solid #dc2626' : '1px solid #cbd5e1',
              background: '#ffffff',
              fontSize: '13px',
              fontWeight: 600,
              boxSizing: 'border-box'
            }}
          />
          {errMsg && <div style={{ color: '#dc2626', fontSize: '11px', fontWeight: 700, marginTop: '4px' }}>{errMsg}</div>}
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#1e293b', marginBottom: '5px' }}>
            คำอธิบายหัวข้อ (ไม่บังคับ)
          </label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="เช่น ข้อมูลการประเมินและรายชื่อองค์กรคุณธรรมทั่วประเทศ พ.ศ. 2566–2569"
            style={{
              width: '100%',
              padding: '9px 12px',
              borderRadius: '10px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              fontSize: '13px',
              boxSizing: 'border-box'
            }}
          />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px', alignItems: 'start' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px', gap: '8px' }}>
            <label style={{ fontSize: '11px', fontWeight: 800, color: '#475569' }}>
              เลือกไอคอนประจำหัวข้อ ({MDC_TOPIC_ICON_OPTIONS.length} ไอคอน)
            </label>
            <span style={{ fontSize: '10px', color: '#64748b', fontWeight: 600 }}>
              เลื่อนขึ้น-ลงเพื่อเลือก
            </span>
          </div>
          <div
            role="radiogroup"
            aria-label={`เลือกไอคอนประจำหัวข้อ ${MDC_TOPIC_ICON_OPTIONS.length} ไอคอน`}
            style={{
              height: '156px',
              maxHeight: '156px',
              overflowY: 'auto',
              overflowX: 'hidden',
              padding: '8px',
              borderRadius: '10px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(36px, 1fr))',
              gap: '6px',
              alignContent: 'start',
              boxSizing: 'border-box'
            }}
          >
            {MDC_TOPIC_ICON_OPTIONS.map((opt) => {
              const active = iconName === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={`${opt.label} (${opt.id})`}
                  onClick={() => setIconName(opt.id)}
                  title={`${opt.label} (${opt.id})`}
                  style={{
                    width: '100%',
                    height: '36px',
                    padding: 0,
                    borderRadius: '8px',
                    border: active ? `2px solid ${color}` : '1px solid #e2e8f0',
                    background: active ? `${color}18` : '#f8fafc',
                    color: active ? color : '#475569',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: active ? `0 0 0 2px ${color}25` : 'none',
                    transition: 'all 0.12s ease',
                    boxSizing: 'border-box'
                  }}
                >
                  {renderMdcTopicIcon(opt.id, 18, active ? color : '#475569')}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#475569', marginBottom: '6px' }}>
            เลือกสีธีมประจำหัวข้อ
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            {MDC_TOPIC_COLOR_OPTIONS.map((c) => {
              const active = color === c.hex;
              return (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setColor(c.hex)}
                  title={c.label}
                  style={{
                    padding: '5px 10px',
                    borderRadius: '999px',
                    border: active ? `2px solid ${c.hex}` : '1px solid #e2e8f0',
                    background: active ? c.hex : '#ffffff',
                    color: active ? '#ffffff' : '#334155',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <span
                    style={{
                      width: '10px',
                      height: '10px',
                      borderRadius: '50%',
                      background: active ? '#ffffff' : c.hex,
                      display: 'inline-block'
                    }}
                  />
                  <span>{c.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', flexWrap: 'wrap', paddingTop: '6px', borderTop: '1px solid #e2e8f0' }}>
        <button
          type="button"
          onClick={onCancel}
          style={{
            padding: '8px 16px',
            borderRadius: '10px',
            border: '1px solid #cbd5e1',
            background: '#ffffff',
            color: '#475569',
            fontSize: '12px',
            fontWeight: 700,
            cursor: 'pointer'
          }}
        >
          ยกเลิก
        </button>

        {!editingTopic && onSaveAndImport ? (
          <>
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSubmit}
              style={{
                padding: '8px 16px',
                borderRadius: '10px',
                border: `1.5px solid ${color}`,
                background: '#ffffff',
                color: color,
                fontSize: '12px',
                fontWeight: 800,
                cursor: isSaving ? 'wait' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                opacity: isSaving ? 0.75 : 1
              }}
            >
              <Plus size={14} />
              <span>{isSaving ? 'กำลังบันทึก...' : 'บันทึกหัวข้อใหม่'}</span>
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSubmitAndImport}
              style={{
                padding: '8px 18px',
                borderRadius: '10px',
                border: 'none',
                background: color,
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: 800,
                cursor: isSaving ? 'wait' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                opacity: isSaving ? 0.75 : 1,
                boxShadow: `0 4px 12px ${color}40`
              }}
            >
              <UploadCloud size={14} />
              <span>{isSaving ? 'กำลังบันทึก...' : 'บันทึกและนำเข้า CSV/Excel ทันที'}</span>
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSubmit}
            style={{
              padding: '8px 18px',
              borderRadius: '10px',
              border: 'none',
              background: color,
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: 800,
              cursor: isSaving ? 'wait' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              opacity: isSaving ? 0.75 : 1,
              boxShadow: `0 4px 12px ${color}40`
            }}
          >
            {editingTopic ? <Check size={14} /> : <Plus size={14} />}
            <span>{isSaving ? 'กำลังบันทึก...' : editingTopic ? 'บันทึกการแก้ไขหัวข้อ' : 'สร้างหัวข้อใหม่และเลือกทันที'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
