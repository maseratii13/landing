export interface ComplianceInput {
  headline: string
  description: string
  cta_text: string
  business_name: string
  benefits: string[]
  risk_category: string
  show_privacy_link: boolean
  show_contact_info: boolean
  technical?: { https: boolean; viewport: boolean; no_popup: boolean }
}

export interface CheckResult {
  key: string
  category: string
  state: 'pass' | 'warn' | 'fail' | 'neut'
  label: string
  fix?: string
}

export interface ComplianceResult {
  score: number
  checks: CheckResult[]
}

const MISLEAD_PATTERNS = [
  /รับประกัน.*(100|หาย|ผล)/,
  /รวย|รายได้.*(แสน|ล้าน)/,
  /กำไร.*\d+\s*%/,
  /คลิกเดียว|ฟรีตลอด|ไม่มีความเสี่ยง|การันตี/,
]

const HEALTH_DISCLAIMER = /ปรึกษาแพทย์|ผลลัพธ์อาจแตกต่าง/i
const FINANCE_DISCLAIMER = /ความเสี่ยง|ผลตอบแทนในอดีต/i
const BEAUTY_DISCLAIMER = /ผลลัพธ์อาจแตกต่าง/i

export function runCompliance(input: ComplianceInput): ComplianceResult {
  const checks: CheckResult[] = []

  const hasMislead = MISLEAD_PATTERNS.some(
    (p) => p.test(input.headline) || p.test(input.description) || p.test(input.cta_text)
  )
  checks.push({
    key: 'mislead',
    category: 'meta-policy',
    state: hasMislead ? 'fail' : 'pass',
    label: 'ไม่มีการอ้างอิงที่เกินจริง',
    fix: hasMislead ? 'ลบข้อความที่รับประกันผลลัพธ์หรือกล่าวอ้างรายได้เกินจริง' : undefined,
  })

  checks.push({
    key: 'privacy',
    category: 'meta-policy',
    state: input.show_privacy_link ? 'pass' : 'warn',
    label: 'นโยบายความเป็นส่วนตัว',
    fix: input.show_privacy_link ? undefined : 'เปิดใช้งานลิงก์นโยบายความเป็นส่วนตัวในการตั้งค่า',
  })

  checks.push({
    key: 'cta',
    category: 'meta-policy',
    state: input.cta_text.length > 0 ? 'pass' : 'fail',
    label: 'CTA ชัดเจน',
    fix: input.cta_text.length === 0 ? 'เพิ่มข้อความปุ่ม Call-to-Action เช่น "สั่งซื้อเลย"' : undefined,
  })

  const tech = input.technical ?? { https: true, viewport: true, no_popup: true }
  checks.push({ key: 'https', category: 'technical', state: tech.https ? 'pass' : 'fail', label: 'HTTPS/SSL', fix: tech.https ? undefined : 'ตั้งค่า SSL บนเซิร์ฟเวอร์' })
  checks.push({ key: 'viewport', category: 'technical', state: tech.viewport ? 'pass' : 'warn', label: 'Viewport Meta', fix: tech.viewport ? undefined : 'เพิ่ม <meta name="viewport"> ในหน้าเว็บ' })
  checks.push({ key: 'no_popup', category: 'technical', state: tech.no_popup ? 'pass' : 'warn', label: 'ไม่มี Popup รบกวน', fix: tech.no_popup ? undefined : 'ลบ popup ที่เด้งขึ้นทันทีเมื่อเข้าหน้าเว็บ' })

  let disclaimerState: CheckResult['state'] = 'pass'
  let disclaimerFix: string | undefined
  if (input.risk_category === 'health') {
    if (!HEALTH_DISCLAIMER.test(input.description)) { disclaimerState = 'warn'; disclaimerFix = 'เพิ่ม "ปรึกษาแพทย์ก่อนใช้" หรือ "ผลลัพธ์อาจแตกต่างกันในแต่ละบุคคล" ในคำอธิบาย' }
  } else if (input.risk_category === 'finance') {
    if (!FINANCE_DISCLAIMER.test(input.description)) { disclaimerState = 'warn'; disclaimerFix = 'เพิ่มข้อความเกี่ยวกับความเสี่ยงและผลตอบแทนในอดีตไม่การันตีอนาคต' }
  } else if (input.risk_category === 'beauty') {
    if (!BEAUTY_DISCLAIMER.test(input.description)) { disclaimerState = 'warn'; disclaimerFix = 'เพิ่ม "ผลลัพธ์อาจแตกต่างกันในแต่ละบุคคล" ในคำอธิบาย' }
  } else if (input.risk_category === 'gambling') {
    disclaimerState = 'warn'; disclaimerFix = 'ธุรกิจนี้ต้องขอสิทธิ์พิเศษจาก Meta ก่อนยิงโฆษณา'
  }
  checks.push({ key: 'disclaimer', category: 'high-risk', state: disclaimerState, label: 'ข้อจำกัดความรับผิดชอบ', fix: disclaimerFix })

  const benefitCount = input.benefits.filter((b) => b.trim().length > 0).length
  checks.push({ key: 'benefit', category: 'content', state: benefitCount >= 2 ? 'pass' : benefitCount === 1 ? 'warn' : 'fail', label: 'ข้อมูลประโยชน์เพียงพอ', fix: benefitCount < 2 ? 'เพิ่มจุดเด่นของสินค้า/บริการอย่างน้อย 2 ข้อ' : undefined })

  const hasContact = input.show_contact_info && input.business_name.trim().length > 0
  checks.push({ key: 'contact', category: 'content', state: hasContact ? 'pass' : 'warn', label: 'ข้อมูลติดต่อ', fix: hasContact ? undefined : 'ใส่ชื่อธุรกิจและเปิดใช้งานข้อมูลติดต่อ' })

  const hasConsistency = input.headline.length >= 5 && input.description.length >= 15
  checks.push({ key: 'consistency', category: 'content', state: hasConsistency ? 'pass' : 'warn', label: 'ความสอดคล้อง Ad-LP', fix: hasConsistency ? undefined : 'เพิ่มหัวข้อ (อย่างน้อย 5 ตัวอักษร) และคำอธิบาย (อย่างน้อย 15 ตัวอักษร)' })

  const total = checks.length
  const score = Math.round(
    (checks.reduce((sum, c) => sum + (c.state === 'pass' ? 1 : c.state === 'warn' ? 0.5 : 0), 0) / total) * 100
  )
  return { score, checks }
}
