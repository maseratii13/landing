'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Search, Plus, FileText, Sparkles } from 'lucide-react'
import { AppShell } from '@/components/admin/app-shell'
import { BrandMark } from '@/components/admin/brand-mark'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { LandingPageCard } from '@/components/landing-page-card'
import { StatCard } from '@/components/stat-card'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Label } from '@/components/ui/label'
import { createPage, toggleStatus, duplicatePage, deletePage } from '@/actions/pages'
import type { LandingPage } from '@/lib/types'

type FilterType = 'all' | 'active' | 'paused' | 'at-risk'

const FILTER_LABELS: Record<FilterType, string> = {
  all: 'ทั้งหมด',
  active: 'เปิด',
  paused: 'ปิด',
  'at-risk': 'เสี่ยง',
}

interface LibraryPageProps {
  initialPages: LandingPage[]
}

export function LibraryPage({ initialPages }: LibraryPageProps) {
  const router = useRouter()
  const [pages, setPages] = useState<LandingPage[]>(initialPages)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<FilterType>('all')
  const [createOpen, setCreateOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [newSlug, setNewSlug] = useState('')
  const [createError, setCreateError] = useState('')
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const filteredPages = pages.filter((page) => {
    if (
      search &&
      !page.name.toLowerCase().includes(search.toLowerCase()) &&
      !page.slug.toLowerCase().includes(search.toLowerCase())
    )
      return false
    switch (filter) {
      case 'active':
        return page.isActive
      case 'paused':
        return !page.isActive
      case 'at-risk':
        return page.complianceScore < 55
      default:
        return true
    }
  })

  const handleToggle = (id: string, isActive: boolean) => {
    setPages((prev) => prev.map((p) => (p.id === id ? { ...p, isActive } : p)))
    startTransition(async () => {
      try {
        await toggleStatus(id)
        router.refresh()
      } catch {
        setPages((prev) => prev.map((p) => (p.id === id ? { ...p, isActive: !isActive } : p)))
      }
    })
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreateError('')
    try {
      const page = await createPage({ name: newName, slug: newSlug })
      setPages((prev) => [page, ...prev])
      setCreateOpen(false)
      setNewName('')
      setNewSlug('')
      router.push(`/pages/${page.id}`)
    } catch (err) {
      setCreateError((err as Error).message)
    }
  }

  const handleDuplicate = (id: string) => {
    startTransition(async () => {
      try {
        const page = await duplicatePage(id)
        setPages((prev) => [page, ...prev])
      } catch {
        // ignore
      }
    })
  }

  const handleDelete = (id: string) => {
    setDeleteId(id)
  }

  const confirmDelete = () => {
    if (!deleteId) return
    const id = deleteId
    setPages((prev) => prev.filter((p) => p.id !== id))
    setDeleteId(null)
    startTransition(async () => {
      try {
        await deletePage(id)
      } catch {
        // redirect happens inside action
      }
    })
  }

  const totalPages = pages.length
  const activePages = pages.filter((p) => p.isActive).length
  const totalVisits = pages.reduce((sum, p) => sum + p.visits, 0)
  const avgConversion =
    pages.length > 0
      ? (pages.reduce((sum, p) => sum + p.conversion, 0) / pages.length).toFixed(1)
      : 0

  return (
    <AppShell>
      <header className="border-b border-border/50 bg-card/20 px-4 py-4 backdrop-blur-xl lg:hidden">
        <BrandMark size="sm" />
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-10">
        <section className="animate-admin-in mb-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-xl">
            <p className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.2em] text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              Obsidian Signal
            </p>
            <h1 className="font-display text-4xl leading-[1.1] text-foreground sm:text-5xl">คลังลิงก์</h1>
            <p className="mt-3 text-muted-foreground">
              จัดการ {totalPages} หน้าแลนดิ้ง — ติดตาม conversion และ compliance ในที่เดียว
            </p>
          </div>
          <Button className="btn-signal shrink-0 rounded-full px-6" onClick={() => setCreateOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            สร้างหน้าใหม่
          </Button>
        </section>

        <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          <StatCard label="หน้าทั้งหมด" value={totalPages} change={12} trend="up" index={1} />
          <StatCard label="เปิดใช้งาน" value={activePages} change={5} trend="up" index={2} />
          <StatCard label="ผู้เข้าชมรวม" value={totalVisits} change={8} trend="up" index={3} />
          <StatCard label="Conv. เฉลี่ย" value={`${avgConversion}%`} change={3} trend="down" index={4} />
        </div>

        <div className="animate-admin-in stagger-2 mb-8 flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="relative max-w-md flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="ค้นหาชื่อหรือ slug..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="rounded-full border-border/60 bg-secondary/40 pl-10 backdrop-blur-sm"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(FILTER_LABELS) as FilterType[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={filter === key ? 'filter-pill filter-pill-active' : 'filter-pill'}
              >
                {FILTER_LABELS[key]}
              </button>
            ))}
          </div>
        </div>

        {filteredPages.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredPages.map((page, i) => (
              <div key={page.id} className="animate-admin-in" style={{ animationDelay: `${0.05 * (i % 6)}s` }}>
                <LandingPageCard
                  page={page}
                  onToggle={handleToggle}
                  onClick={(id) => router.push(`/pages/${id}`)}
                  onDuplicate={handleDuplicate}
                  onDelete={handleDelete}
                />
              </div>
            ))}
          </div>
        ) : (
          <Empty className="panel-glass border-dashed py-20">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FileText className="h-8 w-8 text-primary/80" />
              </EmptyMedia>
              <EmptyTitle className="font-display text-xl">ไม่พบหน้า</EmptyTitle>
              <EmptyDescription>
                {search
                  ? 'ไม่พบหน้าที่ตรงกับการค้นหา ลองคำอื่น'
                  : 'ยังไม่มีหน้าในคลัง — สร้างหน้าแรกเพื่อเริ่มยิงแคมเปญ'}
              </EmptyDescription>
            </EmptyHeader>
            {!search && (
              <EmptyContent>
                <Button className="btn-signal rounded-full" onClick={() => setCreateOpen(true)}>
                  <Plus className="mr-2 h-4 w-4" />
                  สร้างหน้าใหม่
                </Button>
              </EmptyContent>
            )}
          </Empty>
        )}
      </main>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="panel-glass border-border/60 sm:max-w-md">
          <DialogHeader>
            <DialogTitle>สร้างหน้าใหม่</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-2">
              <Label>ชื่อหน้า</Label>
              <Input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="เช่น โปรโมชั่นพิเศษ"
                required
              />
            </div>
            <div className="space-y-2">
              <Label>URL Slug</Label>
              <Input
                value={newSlug}
                onChange={(e) =>
                  setNewSlug(
                    e.target.value
                      .toLowerCase()
                      .replace(/\s+/g, '-')
                      .replace(/[^a-z0-9-]/g, '')
                  )
                }
                placeholder="เช่น promo-special"
                required
              />
            </div>
            {createError && <p className="text-sm text-destructive">{createError}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                ยกเลิก
              </Button>
              <Button type="submit" className="btn-signal">
                สร้าง
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete confirm dialog */}
      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>ลบหน้านี้?</AlertDialogTitle>
            <AlertDialogDescription>การลบไม่สามารถยกเลิกได้</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>ยกเลิก</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive text-destructive-foreground"
            >
              ลบ
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  )
}
