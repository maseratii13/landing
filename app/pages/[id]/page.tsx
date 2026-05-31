import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { PageDetail } from '@/components/page-detail'
import { rowToLandingPage, type PixelRow } from '@/lib/types'

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function Page({ params }: PageProps) {
  const { id } = await params
  const supabase = await createClient()

  const { data: row } = await supabase
    .from('landing_pages')
    .select('*')
    .eq('id', id)
    .single()

  if (!row) notFound()

  const { data: pixels } = await supabase
    .from('pixels')
    .select('*')
    .eq('page_id', id)

  const page = rowToLandingPage(row)
  return <PageDetail page={page} pixels={(pixels ?? []) as PixelRow[]} />
}
