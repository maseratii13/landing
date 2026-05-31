'use client'

import { useState, useEffect } from 'react'
import { Check, Phone, ChevronDown, ChevronUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { LineIcon, TelegramIcon } from '@/components/icons'
import type { Block, LandingPageTheme } from '@/lib/types'
import { defaultBlocks } from '@/lib/mock-data'

interface PublishedLandingPageProps {
  blocks?: Block[]
  theme?: LandingPageTheme
  lineUrl?: string
  telegramUrl?: string
  brandName?: string
}

// Theme configurations
const THEME_CONFIG: Record<LandingPageTheme, { accent: string; accentRgb: string; className: string }> = {
  gold: { accent: '#d9b876', accentRgb: '217, 184, 118', className: 'lp-theme-gold' },
  platinum: { accent: '#c8d0d8', accentRgb: '200, 208, 216', className: 'lp-theme-platinum' },
  rose: { accent: '#e0a896', accentRgb: '224, 168, 150', className: 'lp-theme-rose' },
}

// Sanitize text content to prevent XSS
function sanitizeText(text: unknown): string {
  if (typeof text !== 'string') return ''
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
}

// Aurora animated background
function AuroraBackground({ theme }: { theme: LandingPageTheme }) {
  const config = THEME_CONFIG[theme]
  
  return (
    <div className="fixed inset-0 overflow-hidden pointer-events-none">
      {/* Deep obsidian base */}
      <div className="absolute inset-0 bg-[#0a0a0a]" />
      
      {/* Aurora glow elements */}
      <div 
        className="absolute -top-1/2 -left-1/2 w-full h-full rounded-full blur-3xl opacity-20 aurora-bg"
        style={{ background: `radial-gradient(circle, ${config.accent}40 0%, transparent 70%)` }}
      />
      <div 
        className="absolute -bottom-1/2 -right-1/2 w-full h-full rounded-full blur-3xl opacity-15 aurora-bg"
        style={{ 
          background: `radial-gradient(circle, ${config.accent}30 0%, transparent 70%)`,
          animationDelay: '-10s'
        }}
      />
      
      {/* Film grain overlay */}
      <div className="film-grain absolute inset-0" />
    </div>
  )
}

// Glass card component
function GlassCard({ children, className, hasAccentBorder = false }: { 
  children: React.ReactNode
  className?: string
  hasAccentBorder?: boolean
}) {
  return (
    <div className={cn(
      'glass-card rounded-2xl p-6',
      hasAccentBorder && 'accent-border',
      className
    )}>
      {children}
    </div>
  )
}

// Contact button with glow
function ContactButton({ 
  variant, 
  url, 
  theme 
}: { 
  variant: 'line' | 'telegram'
  url: string
  theme: LandingPageTheme
}) {
  const config = THEME_CONFIG[theme]
  const isLine = variant === 'line'
  
  return (
    <a 
      href={url} 
      target="_blank" 
      rel="noopener noreferrer"
      className="block"
    >
      <Button
        className={cn(
          'w-full h-14 text-base font-medium rounded-xl transition-all duration-300',
          'backdrop-blur-sm border',
          isLine 
            ? 'bg-[#06C755]/90 hover:bg-[#06C755] border-[#06C755]/50 text-white' 
            : 'bg-[#2AABEE]/90 hover:bg-[#2AABEE] border-[#2AABEE]/50 text-white'
        )}
        style={{
          boxShadow: isLine 
            ? '0 0 20px rgba(6, 199, 85, 0.3)' 
            : '0 0 20px rgba(42, 171, 238, 0.3)'
        }}
      >
        {isLine ? (
          <>
            <LineIcon className="w-6 h-6 mr-2" />
            Add LINE
          </>
        ) : (
          <>
            <TelegramIcon className="w-6 h-6 mr-2" />
            Telegram
          </>
        )}
      </Button>
    </a>
  )
}

// Block renderers for the published page
function HeroBlock({ content, theme }: { content: Record<string, unknown>; theme: LandingPageTheme }) {
  const config = THEME_CONFIG[theme]
  
  return (
    <div className="text-center py-8">
      <h1 
        className="font-serif text-3xl md:text-4xl font-semibold text-white mb-3 text-balance"
        style={{ textShadow: `0 0 40px ${config.accent}40` }}
      >
        {sanitizeText(content.title) || 'สินค้าคุณภาพพรีเมี่ยม'}
      </h1>
      <p className="text-gray-400 text-lg">
        {sanitizeText(content.subtitle) || 'เปลี่ยนชีวิตของคุณให้ดีขึ้นวันนี้'}
      </p>
    </div>
  )
}

function BenefitsBlock({ content, theme }: { content: Record<string, unknown>; theme: LandingPageTheme }) {
  const items = (content.items as string[]) || ['คุณภาพระดับพรีเมี่ยม', 'จัดส่งฟรีทั่วประเทศ', 'รับประกันความพอใจ']
  const config = THEME_CONFIG[theme]
  
  return (
    <GlassCard hasAccentBorder>
      <div className="space-y-4">
        {items.map((item, i) => (
          <div key={i} className="flex items-center gap-3">
            <div 
              className="w-6 h-6 rounded-full flex items-center justify-center"
              style={{ backgroundColor: `${config.accent}20` }}
            >
              <Check className="w-4 h-4" style={{ color: config.accent }} />
            </div>
            <span className="text-gray-200">{item}</span>
          </div>
        ))}
      </div>
    </GlassCard>
  )
}

function StatsBlock({ content, theme }: { content: Record<string, unknown>; theme: LandingPageTheme }) {
  const config = THEME_CONFIG[theme]
  const stats = [
    { value: '1000+', label: 'ลูกค้าพึงพอใจ' },
    { value: '99%', label: 'รีวิว 5 ดาว' },
    { value: '24/7', label: 'บริการ' },
  ]
  
  return (
    <div className="grid grid-cols-3 gap-4 py-4">
      {stats.map((stat, i) => (
        <div key={i} className="text-center">
          <div 
            className="font-serif text-2xl font-bold"
            style={{ color: config.accent }}
          >
            {stat.value}
          </div>
          <div className="text-xs text-gray-400 mt-1">{stat.label}</div>
        </div>
      ))}
    </div>
  )
}

function ImageBlock({ content }: { content: Record<string, unknown> }) {
  const src = content.src as string
  
  if (!src) {
    return (
      <div
        className="relative overflow-hidden rounded-2xl flex items-center justify-center"
        style={{ aspectRatio: '16/7' }}
      >
        <div
          className="absolute rounded-full blur-[40px] opacity-55 mix-blend-screen animate-[float_9s_ease-in-out_infinite]"
          style={{ width: 180, height: 180, background: 'var(--acc)', top: -20, left: -10 }}
        />
        <div
          className="absolute rounded-full blur-[40px] opacity-55 mix-blend-screen animate-[float_9s_ease-in-out_infinite_-4s]"
          style={{ width: 190, height: 190, background: 'var(--glow-b)', bottom: -25, right: -15 }}
        />
        <div
          className="absolute rounded-full blur-[40px] opacity-55 mix-blend-screen animate-[float_9s_ease-in-out_infinite_-8s]"
          style={{ width: 130, height: 130, background: 'var(--acc-deep)', top: '42%', left: '45%' }}
        />
        <div
          className="absolute inset-y-0 w-1/2 -skew-x-12 animate-[shimmer_5s_ease-in-out_infinite]"
          style={{
            background:
              'linear-gradient(100deg,transparent,color-mix(in srgb,var(--acc) 22%,transparent),transparent)',
          }}
        />
        <span className="relative font-serif italic text-sm" style={{ color: 'rgba(255,255,255,.55)' }}>
          รูป / Animation
        </span>
      </div>
    )
  }
  
  return (
    <div className="relative aspect-video rounded-2xl overflow-hidden">
      <img 
        src={src} 
        alt={(content.alt as string) || ''} 
        className="w-full h-full object-cover"
      />
    </div>
  )
}

function CustomerReviewBlock({ content, theme }: { content: Record<string, unknown>; theme: LandingPageTheme }) {
  const config = THEME_CONFIG[theme]
  const reviews = (content.reviews as Array<{ name: string; text: string; rating: number }>) || [
    { name: 'คุณสมชาย', text: 'สินค้าดีมากครับ แนะนำเลย', rating: 5 },
    { name: 'คุณสมหญิง', text: 'ส่งไวมาก ประทับใจค่ะ', rating: 5 },
  ]
  
  return (
    <div className="space-y-4">
      <h3 className="text-center text-gray-400 text-sm uppercase tracking-wider">รีวิวจากลูกค้า</h3>
      {reviews.map((review, i) => (
        <GlassCard key={i}>
          <div className="flex items-start gap-3">
            <div 
              className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium"
              style={{ backgroundColor: `${config.accent}20`, color: config.accent }}
            >
              {review.name.charAt(0)}
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="font-medium text-white">{review.name}</span>
                <span className="text-yellow-400 text-sm">
                  {'★'.repeat(review.rating)}
                </span>
              </div>
              <p className="text-gray-300 text-sm">&quot;{review.text}&quot;</p>
            </div>
          </div>
        </GlassCard>
      ))}
    </div>
  )
}

function FAQBlock({ content, theme }: { content: Record<string, unknown>; theme: LandingPageTheme }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const config = THEME_CONFIG[theme]
  
  const faqs = (content.items as Array<{ q: string; a: string }>) || [
    { q: 'สินค้าส่งกี่วัน?', a: 'จัดส่งภายใน 1-3 วันทำการ' },
    { q: 'มีการรับประกันไหม?', a: 'รับประกันความพอใจ 30 วัน' },
  ]
  
  return (
    <div className="space-y-3">
      <h3 className="text-center text-gray-400 text-sm uppercase tracking-wider mb-4">คำถามที่พบบ่อย</h3>
      {faqs.map((faq, i) => (
        <GlassCard key={i} className="p-4 cursor-pointer" hasAccentBorder>
          <div 
            className="flex items-center justify-between"
            onClick={() => setOpenIndex(openIndex === i ? null : i)}
          >
            <span className="text-white font-medium">{faq.q}</span>
            {openIndex === i ? (
              <ChevronUp className="w-5 h-5 text-gray-400" />
            ) : (
              <ChevronDown className="w-5 h-5 text-gray-400" />
            )}
          </div>
          {openIndex === i && (
            <p className="text-gray-400 text-sm mt-3 pt-3 border-t border-white/10">
              {faq.a}
            </p>
          )}
        </GlassCard>
      ))}
    </div>
  )
}

function CountdownBlock({ theme }: { theme: LandingPageTheme }) {
  const [time, setTime] = useState({ hours: 23, minutes: 59, seconds: 59 })
  const config = THEME_CONFIG[theme]
  
  useEffect(() => {
    const timer = setInterval(() => {
      setTime(prev => {
        if (prev.seconds > 0) return { ...prev, seconds: prev.seconds - 1 }
        if (prev.minutes > 0) return { ...prev, minutes: prev.minutes - 1, seconds: 59 }
        if (prev.hours > 0) return { hours: prev.hours - 1, minutes: 59, seconds: 59 }
        return prev
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [])
  
  return (
    <GlassCard className="text-center" hasAccentBorder>
      <p className="text-gray-400 text-sm mb-2">โปรโมชั่นหมดเขตใน</p>
      <div className="flex justify-center gap-3">
        {[
          { value: time.hours, label: 'ชั่วโมง' },
          { value: time.minutes, label: 'นาที' },
          { value: time.seconds, label: 'วินาที' },
        ].map((unit, i) => (
          <div key={i} className="text-center">
            <div 
              className="font-serif text-3xl font-bold tabular-nums"
              style={{ color: config.accent }}
            >
              {String(unit.value).padStart(2, '0')}
            </div>
            <div className="text-xs text-gray-500">{unit.label}</div>
          </div>
        ))}
      </div>
    </GlassCard>
  )
}

function DividerBlock({ theme }: { theme: LandingPageTheme }) {
  const config = THEME_CONFIG[theme]
  
  return (
    <div className="py-4">
      <div 
        className="h-px w-full"
        style={{ 
          background: `linear-gradient(90deg, transparent, ${config.accent}40, transparent)` 
        }}
      />
    </div>
  )
}

// Block renderer
function BlockRenderer({ block, theme, lineUrl, telegramUrl }: { 
  block: Block
  theme: LandingPageTheme
  lineUrl: string
  telegramUrl: string
}) {
  const content = block.content as Record<string, unknown>
  
  switch (block.type) {
    case 'hero':
      return <HeroBlock content={content} theme={theme} />
    case 'subheading':
      return (
        <h2 className="text-xl font-semibold text-white text-center py-4">
          {sanitizeText(content.text) || 'หัวข้อรอง'}
        </h2>
      )
    case 'text':
      return (
        <p className="text-gray-300 text-center leading-relaxed">
          {sanitizeText(content.text) || 'ข้อความ...'}
        </p>
      )
    case 'benefits':
      return <BenefitsBlock content={content} theme={theme} />
    case 'stats':
      return <StatsBlock content={content} theme={theme} />
    case 'image':
      return <ImageBlock content={content} />
    case 'video':
      return (
        <div className="aspect-video rounded-2xl overflow-hidden bg-gray-900">
          <div className="w-full h-full flex items-center justify-center text-gray-500">
            Video Placeholder
          </div>
        </div>
      )
    case 'gallery':
      return (
        <div className="grid grid-cols-3 gap-2">
          {[1, 2, 3].map(i => (
            <div key={i} className="aspect-square rounded-lg bg-gray-800" />
          ))}
        </div>
      )
    case 'divider':
      return <DividerBlock theme={theme} />
    case 'contact-buttons':
      return (
        <div className="space-y-3">
          <ContactButton variant="line" url={(content.lineUrl as string) || lineUrl} theme={theme} />
          <ContactButton variant="telegram" url={(content.telegramUrl as string) || telegramUrl} theme={theme} />
        </div>
      )
    case 'single-button':
      return (
        <a href={(content.url as string) || '#'} className="block">
          <Button className="w-full h-12 bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-xl">
            {sanitizeText(content.label) || 'ปุ่ม'}
          </Button>
        </a>
      )
    case 'call-button':
      return (
        <a href={`tel:${(content.phone as string) || ''}`} className="block">
          <Button variant="outline" className="w-full h-12 text-white border-white/20 rounded-xl">
            <Phone className="w-5 h-5 mr-2" />
            โทร {sanitizeText(content.phone) || '0XX-XXX-XXXX'}
          </Button>
        </a>
      )
    case 'social-icons':
      return (
        <div className="flex justify-center gap-4 py-4">
          {['FB', 'IG', 'TT', 'YT'].map(icon => (
            <div key={icon} className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-xs text-gray-400">
              {icon}
            </div>
          ))}
        </div>
      )
    case 'trust-review':
      return (
        <div className="text-center py-4">
          <div className="text-2xl text-yellow-400 mb-2">★★★★★</div>
          <p className="text-gray-400 italic">&quot;{sanitizeText(content.text) || 'รีวิวสั้นๆ'}&quot;</p>
        </div>
      )
    case 'customer-review':
      return <CustomerReviewBlock content={content} theme={theme} />
    case 'partner-logos':
      return (
        <div className="grid grid-cols-4 gap-3 py-4">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="aspect-square rounded-lg bg-white/5" />
          ))}
        </div>
      )
    case 'faq':
      return <FAQBlock content={content} theme={theme} />
    case 'countdown':
      return <CountdownBlock theme={theme} />
    default:
      return null
  }
}

export function PublishedLandingPage({ 
  blocks = defaultBlocks,
  theme = 'gold',
  lineUrl = 'https://line.me/ti/p/@example',
  telegramUrl = 'https://t.me/example',
  brandName = 'Premium Brand'
}: PublishedLandingPageProps) {
  const config = THEME_CONFIG[theme]
  
  return (
    <div className={cn('min-h-screen relative', config.className)}>
      {/* Aurora background */}
      <AuroraBackground theme={theme} />
      
      {/* Content container - mobile first */}
      <div className="relative z-10 max-w-[440px] mx-auto min-h-screen pb-24">
        {/* Top brand bar */}
        <header className="sticky top-0 z-20 backdrop-blur-xl bg-black/50 border-b border-white/10">
          <div className="px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="font-serif text-lg font-semibold text-white">{brandName}</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              <span className="text-xs text-gray-400">Online</span>
            </div>
          </div>
        </header>
        
        {/* Main content */}
        <main className="px-4 py-6 space-y-6">
          {blocks.map((block) => (
            <BlockRenderer 
              key={block.id} 
              block={block} 
              theme={theme}
              lineUrl={lineUrl}
              telegramUrl={telegramUrl}
            />
          ))}
        </main>
        
        {/* Footer */}
        <footer className="px-4 py-8 text-center border-t border-white/10">
          <div className="flex justify-center gap-4 text-xs text-gray-500">
            <a href="#" className="hover:text-gray-300">นโยบายความเป็นส่วนตัว</a>
            <span>|</span>
            <a href="#" className="hover:text-gray-300">ข้อกำหนดการใช้งาน</a>
          </div>
          <p className="text-xs text-gray-600 mt-4">
            © 2024 {brandName}. All rights reserved.
          </p>
        </footer>
      </div>
      
      {/* Sticky bottom bar */}
      <div className="fixed bottom-0 left-0 right-0 z-30">
        <div className="max-w-[440px] mx-auto">
          <div className="backdrop-blur-xl bg-black/80 border-t border-white/10 p-4">
            <div className="flex gap-3">
              <ContactButton variant="line" url={lineUrl} theme={theme} />
              <ContactButton variant="telegram" url={telegramUrl} theme={theme} />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
