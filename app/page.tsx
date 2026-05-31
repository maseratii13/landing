import { createClient } from '@/lib/supabase/server'
import { LibraryPage } from '@/components/library-page'
import { rowToLandingPage } from '@/lib/types'

export default async function Home() {
  const supabase = await createClient()
  const { data: rows } = await supabase
    .from('landing_pages')
    .select('*')
    .order('updated_at', { ascending: false })

  const pages = (rows ?? []).map(rowToLandingPage)
  return <LibraryPage initialPages={pages} />
}
