'use client'

import { QRCodeSVG } from 'qrcode.react'
import { Copy, Download, ExternalLink, Eye, MoreHorizontal, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ComplianceBadge } from '@/components/compliance-badge'
import { cn } from '@/lib/utils'
import type { LandingPage } from '@/lib/types'

interface LandingPageCardProps {
  page: LandingPage
  onToggle?: (id: string, isActive: boolean) => void
  onClick?: (id: string) => void
  onDuplicate?: (id: string) => void
  onDelete?: (id: string) => void
  baseUrl?: string
}

export function LandingPageCard({
  page,
  onToggle,
  onClick,
  onDuplicate,
  onDelete,
  baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000',
}: LandingPageCardProps) {
  const fullUrl = `${baseUrl}/${page.slug}`

  const handleCopyLink = (e: React.MouseEvent) => {
    e.stopPropagation()
    void navigator.clipboard.writeText(fullUrl)
  }

  const handleDownloadQR = (e: React.MouseEvent) => {
    e.stopPropagation()
    const svg = document.getElementById(`qr-${page.id}`)
    if (!svg) return

    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const svgData = new XMLSerializer().serializeToString(svg)
    const img = new Image()
    img.onload = () => {
      canvas.width = img.width * 2
      canvas.height = img.height * 2
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      const link = document.createElement('a')
      link.download = `qr-${page.slug}.png`
      link.href = canvas.toDataURL('image/png')
      link.click()
    }
    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)))
  }

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onClick?.(page.id)}
      onKeyDown={(e) => e.key === 'Enter' && onClick?.(page.id)}
      className={cn(
        'panel-glass group relative cursor-pointer overflow-hidden transition-all duration-300',
        'hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-[0_20px_56px_-28px] hover:shadow-primary/20',
        !page.isActive && 'opacity-70 saturate-[0.85]',
      )}
    >
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />

      <div className="p-5">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-medium text-foreground">{page.name}</h3>
            <p className="mt-0.5 truncate font-mono text-xs text-muted-foreground">/{page.slug}</p>
          </div>
          <div onClick={(e) => e.stopPropagation()}>
            <Switch
              checked={page.isActive}
              onCheckedChange={(checked) => onToggle?.(page.id, checked)}
              className="data-[state=checked]:bg-emerald-500"
            />
          </div>
        </div>

        <div className="flex gap-4">
          <div className="flex flex-col items-center gap-2">
            <div className="rounded-xl border border-primary/20 bg-white p-2.5 shadow-inner">
              <QRCodeSVG id={`qr-${page.id}`} value={fullUrl} size={72} level="M" />
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1 text-xs text-muted-foreground hover:text-primary"
              onClick={handleDownloadQR}
            >
              <Download className="h-3 w-3" />
              QR
            </Button>
          </div>

          <div className="grid flex-1 grid-cols-2 gap-3 text-sm">
            {[
              { label: 'ผู้เข้าชม', value: page.visits.toLocaleString('th-TH') },
              { label: 'คลิก', value: page.clicks.toLocaleString('th-TH') },
              { label: 'Conv.', value: `${page.conversion}%` },
              { label: 'Compliance', value: null },
            ].map((stat) => (
              <div key={stat.label}>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{stat.label}</p>
                {stat.value !== null ? (
                  <p className="font-display text-lg leading-tight">{stat.value}</p>
                ) : (
                  <div className="mt-1">
                    <ComplianceBadge score={page.complianceScore} />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-border/50 bg-secondary/30 px-4 py-3">
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" className="h-8 gap-1 text-xs" onClick={handleCopyLink}>
            <Copy className="h-3.5 w-3.5" />
            คัดลอก
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 gap-1 text-xs"
            onClick={(e) => {
              e.stopPropagation()
              window.open(fullUrl, '_blank')
            }}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            เปิด
          </Button>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
            <Button variant="ghost" size="icon" className="h-8 w-8">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="border-border/60 bg-popover/95 backdrop-blur-xl">
            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onClick?.(page.id) }}>
              <Eye className="mr-2 h-4 w-4" />
              แก้ไข
            </DropdownMenuItem>
            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onDuplicate?.(page.id) }}>
              <Copy className="mr-2 h-4 w-4" />
              ทำซ้ำ
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onClick={(e) => { e.stopPropagation(); onDelete?.(page.id) }}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              ลบ
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </article>
  )
}
