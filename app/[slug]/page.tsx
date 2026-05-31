import { notFound } from 'next/navigation'
import Script from 'next/script'
import { createClient } from '@/lib/supabase/server'
import { PublishedLandingPageClient } from '@/components/published-landing-page-client'
import { rowToLandingPage } from '@/lib/types'

interface PageProps {
  params: Promise<{ slug: string }>
}

export default async function SlugPage({ params }: PageProps) {
  const { slug } = await params
  const supabase = await createClient()

  const { data: row } = await supabase
    .from('landing_pages')
    .select('*')
    .eq('slug', slug)
    .eq('status', 'active')
    .single()

  if (!row) notFound()

  const { data: pixels } = await supabase
    .from('pixels')
    .select('pixel_id, raw_code')
    .eq('page_id', row.id)
    .eq('is_active', true)

  const page = rowToLandingPage(row)
  const pixelCodes = (pixels ?? []).map((p) => p.raw_code).filter(Boolean)

  return (
    <>
      {pixelCodes.map((code, i) => (
        <Script
          key={i}
          id={`pixel-${i}`}
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{ __html: code }}
        />
      ))}
      <PublishedLandingPageClient page={page} slug={slug} />
    </>
  )
}
