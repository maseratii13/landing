'use client'

import { useState, useCallback, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  ExternalLink,
  LayoutDashboard,
  Shield,
  Layout,
  Image as ImageIcon,
  FileText,
  Code,
  Users,
  Check,
  X,
  AlertTriangle,
  Info,
  Upload,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { ScoreRing } from '@/components/score-ring'
import { StatCard } from '@/components/stat-card'
import { LayoutBuilder } from '@/components/layout-builder'
import { AppBackground } from '@/components/admin/app-background'
import { cn } from '@/lib/utils'
import { parsePixelCode } from '@/lib/utils'
import { runCompliance } from '@/lib/compliance/rules'
import { updatePage, updateBlocks, updateTheme } from '@/actions/pages'
import { savePixel, saveCapiToken } from '@/actions/pixels'
import { uploadImage, deleteImage } from '@/actions/images'
import {
  CATEGORY_LABELS,
  COMPLIANCE_CATEGORY_LABELS,
  type LandingPage,
  type BusinessCategory,
  type CheckResult,
  type PixelRow,
  type Block,
} from '@/lib/types'

type TabType = 'overview' | 'compliance' | 'layout' | 'images' | 'content' | 'pixel' | 'visitors'

const NAV_ITEMS: { id: TabType; label: string; icon: React.ElementType }[] = [
  { id: 'overview', label: 'ภาพรวม', icon: LayoutDashboard },
  { id: 'compliance', label: 'ตรวจสอบนโยบาย', icon: Shield },
  { id: 'layout', label: 'จัด Layout', icon: Layout },
  { id: 'images', label: 'รูปภาพ', icon: ImageIcon },
  { id: 'content', label: 'เนื้อหา & ลิงก์', icon: FileText },
  { id: 'pixel', label: 'Pixel & CAPI', icon: Code },
  { id: 'visitors', label: 'ผู้เข้าชม', icon: Users },
]

interface PageDetailProps {
  page: LandingPage
  pixels: PixelRow[]
}

export function PageDetail({ page: initialPage, pixels: initialPixels }: PageDetailProps) {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<TabType>('overview')
  const [page, setPage] = useState<LandingPage>(initialPage)
  const [saveFlash, setSaveFlash] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Pixel tab state
  const pixel = initialPixels[0]
  const [pixelCode, setPixelCode] = useState(pixel?.raw_code ?? '')
  const [parsedPixel, setParsedPixel] = useState(() => parsePixelCode(pixel?.raw_code ?? ''))
  const [capiToken, setCapiToken] = useState('')
  const [testEventCode, setTestEventCode] = useState('')
  const [pixelSaveMsg, setPixelSaveMsg] = useState('')

  // Images tab state
  const [images, setImages] = useState<string[]>([])
  const [uploading, setUploading] = useState(false)

  // Compliance tab state
  const [complianceResult, setComplianceResult] = useState(() =>
    runCompliance({
      headline: initialPage.headline ?? '',
      description: initialPage.description ?? '',
      cta_text: initialPage.ctaText ?? '',
      business_name: initialPage.businessName ?? '',
      benefits: initialPage.benefits ?? [],
      risk_category: initialPage.riskCategory ?? 'none',
      show_privacy_link: initialPage.showPrivacyLink ?? true,
      show_contact_info: initialPage.showContactInfo ?? true,
    })
  )

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-600'
    if (score >= 55) return 'text-amber-500'
    return 'text-red-600'
  }

  const getCheckIcon = (state: CheckResult['state']) => {
    switch (state) {
      case 'pass':
        return <Check className="w-4 h-4 text-green-600" />
      case 'warn':
        return <AlertTriangle className="w-4 h-4 text-amber-500" />
      case 'fail':
        return <X className="w-4 h-4 text-red-600" />
      default:
        return <Info className="w-4 h-4 text-muted-foreground" />
    }
  }

  const flashSave = () => {
    setSaveFlash(true)
    setTimeout(() => setSaveFlash(false), 2000)
  }

  const debouncedUpdate = useCallback(
    (field: string, value: unknown) => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
      debounceRef.current = setTimeout(async () => {
        try {
          await updatePage(page.id, { [field]: value })
          flashSave()
        } catch {
          // ignore
        }
      }, 500)
    },
    [page.id]
  )

  const handleContentChange = (field: string, value: unknown) => {
    setPage((prev) => ({ ...prev, [field]: value }))
    const dbFieldMap: Record<string, string> = {
      headline: 'headline',
      description: 'description',
      ctaText: 'cta_text',
      businessName: 'business_name',
      lineUrl: 'line_url',
      telegramUrl: 'telegram_url',
      contactPhone: 'contact_phone',
      showPrivacyLink: 'show_privacy_link',
      showContactInfo: 'show_contact_info',
      benefits: 'benefits',
    }
    const dbField = dbFieldMap[field] ?? field
    debouncedUpdate(dbField, value)
  }

  const handlePixelCodeChange = (raw: string) => {
    setPixelCode(raw)
    setParsedPixel(parsePixelCode(raw))
  }

  const handleSavePixel = async () => {
    if (!parsedPixel.id) return
    try {
      await savePixel(page.id, pixelCode, parsedPixel.id, parsedPixel.events)
      setPixelSaveMsg('บันทึก Pixel แล้ว ✓')
      setTimeout(() => setPixelSaveMsg(''), 2000)
    } catch (err) {
      setPixelSaveMsg((err as Error).message)
    }
  }

  const handleSaveCapi = async () => {
    if (!pixel?.id) return
    try {
      await saveCapiToken(pixel.id, capiToken, testEventCode)
      setPixelSaveMsg('บันทึก CAPI แล้ว ✓')
      setTimeout(() => setPixelSaveMsg(''), 2000)
    } catch (err) {
      setPixelSaveMsg((err as Error).message)
    }
  }

  const handleBlocksChange = useCallback(
    async (blocks: Block[], immediate = false) => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
      if (immediate) {
        await updateBlocks(page.id, blocks)
      } else {
        debounceRef.current = setTimeout(() => updateBlocks(page.id, blocks), 500)
      }
    },
    [page.id]
  )

  const handleThemeChange = async (theme: string) => {
    setPage((prev) => ({ ...prev, theme: theme as LandingPage['theme'] }))
    await updateTheme(page.id, theme)
    router.refresh()
  }

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const url = await uploadImage(page.id, formData)
      setImages((prev) => [...prev, url])
    } catch (err) {
      alert((err as Error).message)
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  const handleDeleteImage = async (url: string) => {
    try {
      const urlObj = new URL(url)
      const path = urlObj.pathname.split('/landing-images/')[1]
      await deleteImage(path, page.id)
      setImages((prev) => prev.filter((u) => u !== url))
    } catch (err) {
      alert((err as Error).message)
    }
  }

  const rerunCompliance = () => {
    const result = runCompliance({
      headline: page.headline ?? '',
      description: page.description ?? '',
      cta_text: page.ctaText ?? '',
      business_name: page.businessName ?? '',
      benefits: page.benefits ?? [],
      risk_category: page.riskCategory ?? 'none',
      show_privacy_link: page.showPrivacyLink ?? true,
      show_contact_info: page.showContactInfo ?? true,
    })
    setComplianceResult(result)
  }

  const groupedChecks = complianceResult.checks.reduce(
    (acc, check) => {
      if (!acc[check.category]) acc[check.category] = []
      acc[check.category].push(check)
      return acc
    },
    {} as Record<string, CheckResult[]>
  )

  return (
    <div className="relative flex h-screen overflow-hidden bg-background">
      <AppBackground />
      <aside className="relative z-10 flex w-64 shrink-0 flex-col border-r border-border/50 bg-card/40 backdrop-blur-2xl">
        <div className="border-b border-border/50 p-4">
          <Link href="/">
            <Button variant="ghost" size="sm" className="-ml-2 mb-3 text-muted-foreground hover:text-primary">
              <ArrowLeft className="mr-2 h-4 w-4" />
              กลับคลัง
            </Button>
          </Link>
          <h2 className="truncate font-display text-lg text-foreground">{page.name}</h2>
          <p className="font-mono text-xs text-muted-foreground">/{page.slug}</p>
        </div>

        <div className="border-b border-border/50 p-4">
          <p className="mb-2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            Compliance
          </p>
          <div className="flex items-center gap-3">
            <span className={cn('font-display text-3xl', getScoreColor(page.complianceScore))}>
              {page.complianceScore}
            </span>
            <Progress value={page.complianceScore} className="h-1.5 flex-1 bg-secondary" />
          </div>
        </div>

        <ScrollArea className="flex-1">
          <nav className="space-y-0.5 p-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all',
                    activeTab === item.id
                      ? 'bg-primary/15 font-medium text-primary ring-1 ring-primary/25'
                      : 'text-muted-foreground hover:bg-secondary/80 hover:text-foreground',
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </button>
              )
            })}
          </nav>
        </ScrollArea>
      </aside>

      <main className="relative z-10 flex flex-1 flex-col overflow-hidden">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-border/50 bg-card/30 px-6 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <h1 className="font-display text-lg text-foreground">
              {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
            </h1>
            {saveFlash && <span className="text-xs text-emerald-400">บันทึกแล้ว ✓</span>}
          </div>
          <Button variant="outline" size="sm" className="rounded-full border-border/60" asChild>
            <a href={`/${page.slug}`} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="w-4 h-4 mr-2" />
              ดูเว็บ
            </a>
          </Button>
        </header>

        <div className="flex-1 overflow-auto">
          {/* Overview */}
          {activeTab === 'overview' && (
            <div className="p-6 space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard label="ผู้เข้าชม" value={page.visits} change={12} trend="up" />
                <StatCard label="คลิก" value={page.clicks} change={8} trend="up" />
                <StatCard label="Conversion" value={`${page.conversion}%`} change={3} trend="down" />
                <StatCard label="คะแนน" value={page.complianceScore} />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">สถานะ Compliance</CardTitle>
                    <CardDescription>ตรวจสอบความพร้อมก่อนยิง Ads</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between">
                      <ScoreRing score={page.complianceScore} size="sm" />
                      <Button variant="outline" onClick={() => setActiveTab('compliance')}>
                        ดูรายละเอียด
                      </Button>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">การตั้งค่า</CardTitle>
                    <CardDescription>ข้อมูลหน้าและการตั้งค่าทั่วไป</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Theme</span>
                      <Badge variant="secondary">{page.theme}</Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">หมวดหมู่</span>
                      <Badge variant="secondary">{CATEGORY_LABELS[page.businessCategory]}</Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Pixel</span>
                      <Badge variant={pixel ? 'default' : 'outline'}>
                        {pixel ? 'ตั้งค่าแล้ว' : 'ยังไม่ตั้งค่า'}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {/* Compliance */}
          {activeTab === 'compliance' && (
            <div className="p-6 space-y-6">
              <div className="flex flex-col lg:flex-row gap-6">
                <Card className="lg:w-72">
                  <CardContent className="pt-6">
                    <ScoreRing score={complianceResult.score} size="lg" />
                  </CardContent>
                </Card>
                <Card className="flex-1">
                  <CardHeader>
                    <CardTitle className="text-base">หมวดหมู่ธุรกิจ</CardTitle>
                    <CardDescription>เลือกหมวดหมู่เพื่อตรวจสอบข้อกำหนดเฉพาะ</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <Select
                      value={page.businessCategory}
                      onValueChange={(v) => handleContentChange('businessCategory', v)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(Object.keys(CATEGORY_LABELS) as BusinessCategory[]).map((cat) => (
                          <SelectItem key={cat} value={cat}>
                            {CATEGORY_LABELS[cat]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {page.businessCategory !== 'general' && (
                      <Alert>
                        <AlertTriangle className="h-4 w-4" />
                        <AlertTitle>หมวดหมู่ความเสี่ยงสูง</AlertTitle>
                        <AlertDescription>
                          ธุรกิจ{CATEGORY_LABELS[page.businessCategory]}
                          ต้องมี disclaimer ตามนโยบาย Meta
                        </AlertDescription>
                      </Alert>
                    )}
                    <Button variant="outline" onClick={rerunCompliance}>
                      ตรวจสอบอีกครั้ง
                    </Button>
                  </CardContent>
                </Card>
              </div>

              <div className="space-y-4">
                {(
                  Object.keys(groupedChecks) as (keyof typeof COMPLIANCE_CATEGORY_LABELS)[]
                ).map((category) => (
                  <Card key={category}>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base">
                        {COMPLIANCE_CATEGORY_LABELS[category]}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {groupedChecks[category].map((check) => (
                        <div key={check.key} className="space-y-1">
                          <div className="flex items-center gap-2">
                            {getCheckIcon(check.state)}
                            <span className="text-sm font-medium">{check.label}</span>
                          </div>
                          {check.fix && (
                            <p className="text-xs text-primary ml-6 flex items-center gap-1">
                              <Info className="w-3 h-3" />
                              วิธีแก้: {check.fix}
                            </p>
                          )}
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* Layout */}
          {activeTab === 'layout' && (
            <LayoutBuilder
              initialBlocks={page.blocks}
              onBlocksChange={(blocks, immediate) => handleBlocksChange(blocks, immediate)}
            />
          )}

          {/* Images */}
          {activeTab === 'images' && (
            <div className="p-6 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">อัปโหลดรูปภาพ</CardTitle>
                  <CardDescription>PNG, JPG, WebP, GIF สูงสุด 5MB</CardDescription>
                </CardHeader>
                <CardContent>
                  <label className="border-2 border-dashed rounded-lg p-12 text-center hover:bg-muted/50 transition-colors cursor-pointer flex flex-col items-center gap-3">
                    <Upload className="w-10 h-10 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">
                      {uploading
                        ? 'กำลังอัปโหลด...'
                        : 'ลากรูปภาพมาวาง หรือคลิกเพื่อเลือก'}
                    </p>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleImageUpload}
                      disabled={uploading}
                    />
                  </label>
                </CardContent>
              </Card>

              {images.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">รูปภาพทั้งหมด</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                      {images.map((url) => (
                        <div
                          key={url}
                          className="aspect-square relative group rounded-lg overflow-hidden bg-muted"
                        >
                          <img src={url} alt="" className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <Button
                              variant="destructive"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => handleDeleteImage(url)}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {/* Content & Links */}
          {activeTab === 'content' && (
            <div className="p-6 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">ข้อมูลหน้า</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>ชื่อธุรกิจ</Label>
                    <Input
                      value={page.businessName ?? ''}
                      onChange={(e) => handleContentChange('businessName', e.target.value)}
                      placeholder="ชื่อแบรนด์หรือธุรกิจ"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>หัวข้อหลัก (Headline)</Label>
                    <Input
                      value={page.headline ?? ''}
                      onChange={(e) => handleContentChange('headline', e.target.value)}
                      placeholder="หัวข้อที่ดึงดูดความสนใจ"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>คำอธิบาย</Label>
                    <Textarea
                      value={page.description ?? ''}
                      onChange={(e) => handleContentChange('description', e.target.value)}
                      placeholder="อธิบายสินค้า/บริการของคุณ"
                      rows={3}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>ข้อความปุ่ม CTA</Label>
                    <Input
                      value={page.ctaText ?? ''}
                      onChange={(e) => handleContentChange('ctaText', e.target.value)}
                      placeholder="เช่น สั่งซื้อเลย"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>จุดเด่น (อย่างน้อย 2 ข้อ)</Label>
                    {[0, 1, 2].map((i) => (
                      <Input
                        key={i}
                        value={(page.benefits ?? [])[i] ?? ''}
                        onChange={(e) => {
                          const benefits = [...(page.benefits ?? ['', '', ''])]
                          benefits[i] = e.target.value
                          handleContentChange('benefits', benefits)
                        }}
                        placeholder={`จุดเด่นที่ ${i + 1}`}
                      />
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">ลิงก์ติดต่อ</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>LINE URL</Label>
                    <Input
                      value={page.lineUrl ?? ''}
                      onChange={(e) => handleContentChange('lineUrl', e.target.value)}
                      placeholder="https://line.me/ti/p/@xxx"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Telegram URL</Label>
                    <Input
                      value={page.telegramUrl ?? ''}
                      onChange={(e) => handleContentChange('telegramUrl', e.target.value)}
                      placeholder="https://t.me/xxx"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>เบอร์โทร</Label>
                    <Input
                      value={page.contactPhone ?? ''}
                      onChange={(e) => handleContentChange('contactPhone', e.target.value)}
                      placeholder="0XX-XXX-XXXX"
                    />
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Pixel & CAPI */}
          {activeTab === 'pixel' && (
            <div className="p-6 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Meta Pixel</CardTitle>
                  <CardDescription>
                    วาง Pixel code ทั้งบล็อกจาก Facebook Events Manager
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Textarea
                    value={pixelCode}
                    onChange={(e) => handlePixelCodeChange(e.target.value)}
                    placeholder={'<!-- Meta Pixel Code -->\n<script>...</script>'}
                    rows={8}
                    className="font-mono text-xs"
                  />
                  {parsedPixel.id && (
                    <Alert>
                      <Check className="h-4 w-4" />
                      <AlertTitle>ตรวจพบ Pixel</AlertTitle>
                      <AlertDescription>
                        Pixel ID: <span className="font-mono">{parsedPixel.id}</span>
                        {parsedPixel.events.length > 0 && (
                          <span className="ml-2">Events: {parsedPixel.events.join(', ')}</span>
                        )}
                      </AlertDescription>
                    </Alert>
                  )}
                  {pixelSaveMsg && (
                    <p className="text-sm text-green-600">{pixelSaveMsg}</p>
                  )}
                  <Button
                    onClick={handleSavePixel}
                    disabled={!parsedPixel.id}
                    className="btn-signal"
                  >
                    บันทึก Pixel
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Conversions API (CAPI)</CardTitle>
                  <CardDescription>
                    เพิ่มประสิทธิภาพการติดตามด้วย Server-side tracking
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Access Token</Label>
                    <Input
                      type="password"
                      value={capiToken}
                      onChange={(e) => setCapiToken(e.target.value)}
                      placeholder="EAAxxxxxxx..."
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Test Event Code (optional)</Label>
                    <Input
                      value={testEventCode}
                      onChange={(e) => setTestEventCode(e.target.value)}
                      placeholder="TEST12345"
                    />
                  </div>
                  <Button variant="outline" onClick={handleSaveCapi} disabled={!pixel?.id}>
                    บันทึก CAPI
                  </Button>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Visitors */}
          {activeTab === 'visitors' && (
            <div className="p-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">ผู้เข้าชม</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">
                    ข้อมูลผู้เข้าชมจะแสดงเมื่อมีการเข้าชมหน้า LP ที่ Active
                  </p>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
