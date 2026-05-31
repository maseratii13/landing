import { LandingPage, ComplianceCheck, Visitor, Block } from './types'

export const mockLandingPages: LandingPage[] = [
  {
    id: '1',
    name: 'โปรโมชั่นสินค้าใหม่',
    slug: 'promo-new',
    isActive: true,
    theme: 'gold',
    visits: 12543,
    clicks: 3421,
    conversion: 27.3,
    complianceScore: 92,
    createdAt: '2024-01-15',
    updatedAt: '2024-01-20',
    blocks: [],
    pixelId: '123456789',
    businessCategory: 'general',
  },
  {
    id: '2',
    name: 'แคมเปญลดราคา',
    slug: 'sale-campaign',
    isActive: true,
    theme: 'platinum',
    visits: 8932,
    clicks: 2156,
    conversion: 24.1,
    complianceScore: 78,
    createdAt: '2024-01-10',
    updatedAt: '2024-01-18',
    blocks: [],
    businessCategory: 'beauty',
  },
  {
    id: '3',
    name: 'สินค้าสุขภาพ',
    slug: 'health-products',
    isActive: false,
    theme: 'rose',
    visits: 5421,
    clicks: 876,
    conversion: 16.2,
    complianceScore: 45,
    createdAt: '2024-01-05',
    updatedAt: '2024-01-12',
    blocks: [],
    businessCategory: 'health',
  },
  {
    id: '4',
    name: 'บริการการเงิน',
    slug: 'finance-service',
    isActive: true,
    theme: 'gold',
    visits: 3254,
    clicks: 543,
    conversion: 16.7,
    complianceScore: 62,
    createdAt: '2024-01-01',
    updatedAt: '2024-01-08',
    blocks: [],
    businessCategory: 'finance',
  },
]

export const mockComplianceChecks: ComplianceCheck[] = [
  // Meta Policy
  {
    id: '1',
    category: 'meta-policy',
    name: 'ไม่มีการอ้างอิงที่เกินจริง',
    description: 'ตรวจสอบว่าไม่มีการกล่าวอ้างผลลัพธ์ที่รับประกันไม่ได้',
    status: 'pass',
  },
  {
    id: '2',
    category: 'meta-policy',
    name: 'นโยบายความเป็นส่วนตัว',
    description: 'มีลิงก์ไปยังหน้านโยบายความเป็นส่วนตัว',
    status: 'pass',
  },
  {
    id: '3',
    category: 'meta-policy',
    name: 'CTA ชัดเจน',
    description: 'ปุ่ม Call-to-Action มีข้อความที่ชัดเจน',
    status: 'warn',
    howToFix: 'เปลี่ยนข้อความปุ่มให้ชัดเจนขึ้น เช่น "สั่งซื้อเลย" แทน "คลิกที่นี่"',
  },
  // Technical
  {
    id: '4',
    category: 'technical',
    name: 'HTTPS/SSL',
    description: 'เว็บไซต์ใช้การเชื่อมต่อที่ปลอดภัย',
    status: 'pass',
  },
  {
    id: '5',
    category: 'technical',
    name: 'Viewport Meta',
    description: 'มีการตั้งค่า viewport สำหรับมือถือ',
    status: 'pass',
  },
  {
    id: '6',
    category: 'technical',
    name: 'ไม่มี Popup รบกวน',
    description: 'ไม่มี popup ที่เด้งขึ้นมาทันที',
    status: 'pass',
  },
  // High Risk
  {
    id: '7',
    category: 'high-risk',
    name: 'ข้อจำกัดความรับผิดชอบ',
    description: 'มี disclaimer ตามหมวดหมู่ธุรกิจ',
    status: 'fail',
    howToFix: 'เพิ่มข้อจำกัดความรับผิดชอบที่เหมาะสมกับหมวดหมู่สินค้า/บริการ',
  },
  // Content
  {
    id: '8',
    category: 'content',
    name: 'ข้อมูลประโยชน์เพียงพอ',
    description: 'มีการอธิบายประโยชน์ของสินค้า/บริการ',
    status: 'pass',
  },
  {
    id: '9',
    category: 'content',
    name: 'ข้อมูลติดต่อ',
    description: 'มีช่องทางติดต่อที่ชัดเจน',
    status: 'pass',
  },
  {
    id: '10',
    category: 'content',
    name: 'ความสอดคล้อง Ad-LP',
    description: 'เนื้อหาตรงกับโฆษณาที่นำมา',
    status: 'warn',
    howToFix: 'ตรวจสอบให้แน่ใจว่าหัวข้อและภาพในหน้า LP ตรงกับที่ใช้ในโฆษณา',
  },
]

export const mockVisitors: Visitor[] = [
  {
    id: '1',
    ip: '192.168.1.xxx',
    source: 'Facebook Ads',
    device: 'iPhone 15',
    timestamp: '2024-01-20 14:32:15',
    isBot: false,
  },
  {
    id: '2',
    ip: '10.0.0.xxx',
    source: 'Direct',
    device: 'Samsung Galaxy S24',
    timestamp: '2024-01-20 14:28:42',
    isBot: false,
  },
  {
    id: '3',
    ip: '172.16.0.xxx',
    source: 'Google',
    device: 'Desktop Chrome',
    timestamp: '2024-01-20 14:25:18',
    isBot: false,
  },
  {
    id: '4',
    ip: '192.168.2.xxx',
    source: 'Facebook Ads',
    device: 'Unknown',
    timestamp: '2024-01-20 14:22:05',
    isBot: true,
  },
  {
    id: '5',
    ip: '10.1.1.xxx',
    source: 'Instagram',
    device: 'iPhone 14',
    timestamp: '2024-01-20 14:18:33',
    isBot: false,
  },
]

export const defaultBlocks: Block[] = [
  {
    id: 'block-1',
    type: 'hero',
    content: {
      title: 'สินค้าคุณภาพพรีเมี่ยม',
      subtitle: 'เปลี่ยนชีวิตของคุณให้ดีขึ้นวันนี้',
    },
    order: 0,
  },
  {
    id: 'block-2',
    type: 'image',
    content: {
      src: '',
      alt: 'Product Image',
    },
    order: 1,
  },
  {
    id: 'block-3',
    type: 'benefits',
    content: {
      items: [
        'คุณภาพระดับพรีเมี่ยม',
        'จัดส่งฟรีทั่วประเทศ',
        'รับประกันความพอใจ',
        'บริการหลังการขาย 24 ชม.',
      ],
    },
    order: 2,
  },
  {
    id: 'block-4',
    type: 'contact-buttons',
    content: {
      lineUrl: 'https://line.me/ti/p/@example',
      telegramUrl: 'https://t.me/example',
    },
    order: 3,
  },
  {
    id: 'block-5',
    type: 'customer-review',
    content: {
      reviews: [
        { name: 'คุณสมชาย', text: 'สินค้าดีมากครับ แนะนำเลย', rating: 5 },
        { name: 'คุณสมหญิง', text: 'ส่งไวมาก ประทับใจค่ะ', rating: 5 },
      ],
    },
    order: 4,
  },
]
