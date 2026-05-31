import { Layers } from 'lucide-react'
import { cn } from '@/lib/utils'

interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg'
  showTagline?: boolean
  className?: string
}

const sizes = {
  sm: { box: 'h-9 w-9', icon: 'h-4 w-4', title: 'text-base', tag: 'text-xs' },
  md: { box: 'h-11 w-11', icon: 'h-5 w-5', title: 'text-lg', tag: 'text-sm' },
  lg: { box: 'h-14 w-14', icon: 'h-7 w-7', title: 'text-2xl', tag: 'text-sm' },
}

export function BrandMark({ size = 'md', showTagline = true, className }: BrandMarkProps) {
  const s = sizes[size]
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <div
        className={cn(
          s.box,
          'relative flex shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/15 shadow-[0_0_32px_-8px] shadow-primary/40',
        )}
      >
        <Layers className={cn(s.icon, 'text-primary')} />
        <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-primary/25 to-transparent" />
      </div>
      <div className="min-w-0">
        <p className={cn('font-display tracking-tight text-foreground', s.title)}>LP Manager</p>
        {showTagline && (
          <p className={cn('text-muted-foreground', s.tag)}>ศูนย์บัญชาการแลนดิ้งเพจ</p>
        )}
      </div>
    </div>
  )
}
