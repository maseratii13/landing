'use client'

import { ShieldAlert, ShieldCheck, ShieldX } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ComplianceBadgeProps {
  score: number
  size?: 'sm' | 'md'
  showIcon?: boolean
  className?: string
}

export function ComplianceBadge({ score, size = 'sm', showIcon = true, className }: ComplianceBadgeProps) {
  const config =
    score >= 80
      ? { icon: ShieldCheck, className: 'bg-emerald-500/15 text-emerald-400 ring-emerald-500/25' }
      : score >= 55
        ? { icon: ShieldAlert, className: 'bg-amber-500/15 text-amber-400 ring-amber-500/25' }
        : { icon: ShieldX, className: 'bg-red-500/15 text-red-400 ring-red-500/25' }

  const Icon = config.icon

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full font-medium ring-1',
        config.className,
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-sm',
        className,
      )}
    >
      {showIcon && <Icon className={cn(size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5')} />}
      <span className="font-display tabular-nums">{score}</span>
    </span>
  )
}
