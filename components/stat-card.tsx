'use client'

import { TrendingDown, TrendingUp } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { StatCard as StatCardType } from '@/lib/types'

interface StatCardProps extends StatCardType {
  className?: string
  index?: number
}

const STAGGER = ['', 'stagger-1', 'stagger-2', 'stagger-3', 'stagger-4'] as const

export function StatCard({ label, value, change, trend, className, index = 0 }: StatCardProps) {
  return (
    <div
      className={cn(
        'panel-glass animate-admin-in p-5',
        STAGGER[Math.min(index, 4)],
        className,
      )}
    >
      <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      <div className="mt-3 flex items-end justify-between gap-2">
        <p className="font-display text-3xl leading-none text-foreground">
          {typeof value === 'number' ? value.toLocaleString('th-TH') : value}
        </p>
        {change !== undefined && trend && (
          <div
            className={cn(
              'flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
              trend === 'up'
                ? 'bg-emerald-500/15 text-emerald-400'
                : 'bg-red-500/15 text-red-400',
            )}
          >
            {trend === 'up' ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
            <span>{Math.abs(change)}%</span>
          </div>
        )}
      </div>
    </div>
  )
}
