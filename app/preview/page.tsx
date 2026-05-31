'use client'

import { useState } from 'react'
import { PublishedLandingPage } from '@/components/published-landing-page'
import type { LandingPageTheme } from '@/lib/types'

const THEMES: { id: LandingPageTheme; name: string; color: string }[] = [
  { id: 'gold', name: 'Gold', color: '#d9b876' },
  { id: 'platinum', name: 'Platinum', color: '#c8d0d8' },
  { id: 'rose', name: 'Rose Gold', color: '#e0a896' },
]

export default function PreviewPage() {
  const [theme, setTheme] = useState<LandingPageTheme>('gold')
  
  return (
    <div className="relative">
      {/* Theme switcher */}
      <div className="fixed top-4 right-4 z-50 flex gap-2 p-2 rounded-full bg-black/80 backdrop-blur-sm border border-white/10">
        {THEMES.map((t) => (
          <button
            key={t.id}
            onClick={() => setTheme(t.id)}
            className={`w-8 h-8 rounded-full border-2 transition-all ${
              theme === t.id ? 'border-white scale-110' : 'border-transparent opacity-60 hover:opacity-100'
            }`}
            style={{ backgroundColor: t.color }}
            title={t.name}
          />
        ))}
      </div>
      
      <PublishedLandingPage 
        theme={theme}
        brandName="Premium Brand"
        lineUrl="https://line.me/ti/p/@example"
        telegramUrl="https://t.me/example"
      />
    </div>
  )
}
