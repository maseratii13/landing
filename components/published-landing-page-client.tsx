'use client'

import { useEffect } from 'react'
import { PublishedLandingPage } from '@/components/published-landing-page'
import type { LandingPage } from '@/lib/types'

interface Props {
  page: LandingPage
  slug: string
}

export function PublishedLandingPageClient({ page, slug }: Props) {
  useEffect(() => {
    try {
      const params = new URLSearchParams(location.search)
      const utmSource = params.get('utm_source')
      
      // Validate utm_source: allow alphanumeric, hyphens, underscores, dots (max 100 chars)
      const isValidUtmSource = !utmSource || /^[a-zA-Z0-9_.-]{1,100}$/.test(utmSource)
      
      if (!isValidUtmSource) {
        console.warn('Invalid utm_source parameter', utmSource)
        return
      }

      fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/track-visit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug,
          source: utmSource,
        }),
      }).catch((err) => {
        console.error('Failed to track visit:', err)
      })
    } catch (err) {
      console.error('Error tracking visit:', err)
    }
  }, [slug])

  return (
    <PublishedLandingPage
      blocks={page.blocks}
      theme={page.theme}
      lineUrl={page.lineUrl}
      telegramUrl={page.telegramUrl}
      brandName={page.businessName}
    />
  )
}
