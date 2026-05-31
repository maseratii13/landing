'use client'

import { cn } from '@/lib/utils'

interface ScoreRingProps {
  score: number
  size?: 'sm' | 'md' | 'lg'
  showLabel?: boolean
  className?: string
}

export function ScoreRing({ score, size = 'md', showLabel = true, className }: ScoreRingProps) {
  const getScoreColor = (score: number) => {
    if (score >= 80) return { stroke: '#16a34a', text: 'text-green-600' }
    if (score >= 55) return { stroke: '#f59e0b', text: 'text-amber-500' }
    return { stroke: '#dc2626', text: 'text-red-600' }
  }

  const getVerdict = (score: number) => {
    if (score >= 80) return 'พร้อมยิง Ads'
    if (score >= 55) return 'ควรปรับปรุง'
    return 'เสี่ยงสูง'
  }

  const dimensions = {
    sm: { size: 60, strokeWidth: 4, fontSize: 'text-sm' },
    md: { size: 100, strokeWidth: 6, fontSize: 'text-2xl' },
    lg: { size: 160, strokeWidth: 8, fontSize: 'text-4xl' },
  }

  const { size: svgSize, strokeWidth, fontSize } = dimensions[size]
  const radius = (svgSize - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference - (score / 100) * circumference
  const colors = getScoreColor(score)

  return (
    <div className={cn('flex flex-col items-center gap-2', className)}>
      <div className="relative" style={{ width: svgSize, height: svgSize }}>
        <svg
          width={svgSize}
          height={svgSize}
          viewBox={`0 0 ${svgSize} ${svgSize}`}
          className="transform -rotate-90"
        >
          {/* Background circle */}
          <circle
            cx={svgSize / 2}
            cy={svgSize / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            className="text-muted"
          />
          {/* Progress circle */}
          <circle
            cx={svgSize / 2}
            cy={svgSize / 2}
            r={radius}
            fill="none"
            stroke={colors.stroke}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="score-ring"
            style={{
              '--score-offset': strokeDashoffset,
            } as React.CSSProperties}
          />
        </svg>
        {/* Score number in center */}
        <div className="absolute inset-0 flex items-center justify-center">
          <span className={cn('font-semibold', fontSize, colors.text)}>
            {score}
          </span>
        </div>
      </div>
      {showLabel && (
        <span className={cn('text-sm font-medium', colors.text)}>
          {getVerdict(score)}
        </span>
      )}
    </div>
  )
}
