'use client'

import Link from 'next/link'
import { Library, LogOut } from 'lucide-react'
import { AppBackground } from '@/components/admin/app-background'
import { BrandMark } from '@/components/admin/brand-mark'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface AppShellProps {
  children: React.ReactNode
  className?: string
}

export function AppShell({ children, className }: AppShellProps) {
  return (
    <div className={cn('relative min-h-screen text-foreground', className)}>
      <AppBackground />
      <div className="relative z-10 flex min-h-screen">
        <aside className="hidden w-64 shrink-0 flex-col border-r border-border/60 bg-card/30 backdrop-blur-2xl lg:flex">
          <div className="border-b border-border/50 p-5">
            <BrandMark size="md" />
          </div>
          <nav className="flex-1 space-y-1 p-3">
            <Link
              href="/"
              className="flex items-center gap-3 rounded-xl bg-primary/15 px-3 py-2.5 text-sm font-medium text-primary ring-1 ring-primary/25"
            >
              <Library className="h-4 w-4" />
              คลังลิงก์
            </Link>
          </nav>
          <div className="border-t border-border/50 p-3">
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start text-muted-foreground hover:text-foreground"
              asChild
            >
              <Link href="/login">
                <LogOut className="mr-2 h-4 w-4" />
                ออกจากระบบ
              </Link>
            </Button>
          </div>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">{children}</div>
      </div>
    </div>
  )
}
