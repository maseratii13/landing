export type LandingPageTheme = 'gold' | 'platinum' | 'rose'

export type ComplianceStatus = 'pass' | 'warn' | 'fail'

export type BusinessCategory = 'general' | 'health' | 'finance' | 'beauty' | 'gambling'

export interface LandingPage {
  id: string
  name: string
  slug: string
  isActive: boolean
  theme: LandingPageTheme
  visits: number
  clicks: number
  conversion: number
  complianceScore: number
  createdAt: string
  updatedAt: string
  blocks: Block[]
  pixelId?: string
  capiToken?: string
  businessCategory: BusinessCategory
  headline?: string
  description?: string
  ctaText?: string
  businessName?: string
  benefits?: string[]
  riskCategory?: 'none' | 'health' | 'finance' | 'beauty' | 'gambling'
  showPrivacyLink?: boolean
  showContactInfo?: boolean
  contactPhone?: string
  lineUrl?: string
  telegramUrl?: string
}

export interface Block {
  id: string
  type: BlockType
  content: Record<string, unknown>
  order: number
}

export type BlockType =
  // Content
  | 'hero'
  | 'subheading'
  | 'text'
  | 'benefits'
  | 'stats'
  // Media
  | 'image'
  | 'video'
  | 'gallery'
  | 'divider'
  // Social/Contact
  | 'contact-buttons'
  | 'single-button'
  | 'call-button'
  | 'social-icons'
  // Trust
  | 'trust-review'
  | 'customer-review'
  | 'partner-logos'
  | 'faq'
  | 'countdown'

export interface ComplianceCheck {
  id: string
  category: 'meta-policy' | 'technical' | 'high-risk' | 'content'
  name: string
  description: string
  status: ComplianceStatus
  howToFix?: string
}

export interface Visitor {
  id: string
  ip: string
  source: string
  device: string
  timestamp: string
  isBot: boolean
}

export interface StatCard {
  label: string
  value: string | number
  change?: number
  trend?: 'up' | 'down'
}

export const BLOCK_CATEGORIES = {
  content: ['hero', 'subheading', 'text', 'benefits', 'stats'],
  media: ['image', 'video', 'gallery', 'divider'],
  social: ['contact-buttons', 'single-button', 'call-button', 'social-icons'],
  trust: ['trust-review', 'customer-review', 'partner-logos', 'faq', 'countdown'],
} as const

export const BLOCK_LABELS: Record<BlockType, string> = {
  hero: 'Hero',
  subheading: 'หัวข้อรอง',
  text: 'ข้อความ',
  benefits: 'จุดเด่น',
  stats: 'สถิติ',
  image: 'รูปภาพ',
  video: 'วิดีโอ',
  gallery: 'แกลเลอรี่',
  divider: 'เส้นแบ่ง',
  'contact-buttons': 'ปุ่ม LINE + Telegram',
  'single-button': 'ปุ่มเดี่ยว',
  'call-button': 'ปุ่มโทร',
  'social-icons': 'ไอคอนโซเชียล',
  'trust-review': 'รีวิวสั้น',
  'customer-review': 'รีวิวลูกค้า',
  'partner-logos': 'โลโก้พาร์ทเนอร์',
  faq: 'คำถามที่พบบ่อย',
  countdown: 'นับถอยหลัง',
}

export const CATEGORY_LABELS = {
  general: 'ทั่วไป',
  health: 'สุขภาพ',
  finance: 'การเงิน',
  beauty: 'ความงาม',
  gambling: 'พนัน',
} as const

export const COMPLIANCE_CATEGORY_LABELS = {
  'meta-policy': 'Meta Policy',
  'technical': 'เทคนิค',
  'high-risk': 'ความเสี่ยงสูง',
  'content': 'เนื้อหา',
} as const

// DB row shape (snake_case from Supabase)
export interface LandingPageRow {
  id: string
  owner_id: string
  name: string
  slug: string
  status: 'draft' | 'active' | 'paused'
  theme: LandingPageTheme
  headline: string
  description: string
  cta_text: string
  business_name: string
  benefits: string[]
  blocks: Block[]
  risk_category: 'none' | 'health' | 'finance' | 'beauty' | 'gambling'
  show_privacy_link: boolean
  show_contact_info: boolean
  contact_phone: string
  line_url: string
  telegram_url: string
  compliance_score: number
  created_at: string
  updated_at: string
}

export interface PixelRow {
  id: string
  page_id: string
  owner_id: string
  pixel_id: string
  raw_code: string
  events: string[]
  is_active: boolean
  created_at: string
}

// Compliance rule engine types
export interface ComplianceInput {
  headline: string
  description: string
  cta_text: string
  business_name: string
  benefits: string[]
  risk_category: 'none' | 'health' | 'finance' | 'beauty' | 'gambling'
  show_privacy_link: boolean
  show_contact_info: boolean
  technical?: {
    https: boolean
    viewport: boolean
    no_popup: boolean
  }
}

export type CheckState = 'pass' | 'warn' | 'fail'

// Validation helper to safely convert risk_category to businessCategory
export function riskCategoryToBusinessCategory(riskCategory: string | undefined): BusinessCategory {
  if (riskCategory === 'none' || !riskCategory) return 'general'
  const validCategories: BusinessCategory[] = ['health', 'finance', 'beauty', 'gambling']
  return validCategories.includes(riskCategory as BusinessCategory) 
    ? (riskCategory as BusinessCategory)
    : 'general'
}

export interface CheckResult {
  key: string
  category: 'meta-policy' | 'technical' | 'high-risk' | 'content'
  state: CheckState
  label: string
  fix?: string
}

export interface ComplianceResult {
  score: number
  checks: CheckResult[]
}

export function rowToLandingPage(row: LandingPageRow): LandingPage {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    isActive: row.status === 'active',
    theme: row.theme,
    visits: 0,
    clicks: 0,
    conversion: 0,
    complianceScore: row.compliance_score,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    blocks: row.blocks ?? [],
    businessCategory: riskCategoryToBusinessCategory(row.risk_category),
    headline: row.headline,
    description: row.description,
    ctaText: row.cta_text,
    businessName: row.business_name,
    benefits: row.benefits ?? [],
    riskCategory: row.risk_category,
    showPrivacyLink: row.show_privacy_link,
    showContactInfo: row.show_contact_info,
    contactPhone: row.contact_phone,
    lineUrl: row.line_url,
    telegramUrl: row.telegram_url,
  }
}
