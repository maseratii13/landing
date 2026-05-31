'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { rowToLandingPage, type LandingPage, type Block, type LandingPageTheme } from '@/lib/types'

// Validate theme parameter
function isValidTheme(theme: unknown): theme is LandingPageTheme {
  return typeof theme === 'string' && ['gold', 'platinum', 'rose'].includes(theme)
}

async function getUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  return { supabase, user }
}

export async function createPage(data: { name: string; slug: string }): Promise<LandingPage> {
  const { supabase, user } = await getUser()
  const { data: row, error } = await supabase
    .from('landing_pages')
    .insert({ name: data.name, slug: data.slug, owner_id: user.id })
    .select()
    .single()
  if (error) throw new Error(error.message)
  revalidatePath('/')
  return rowToLandingPage(row)
}

export async function updatePage(id: string, data: Partial<{
  name: string
  slug: string
  headline: string
  description: string
  cta_text: string
  business_name: string
  benefits: string[]
  line_url: string
  telegram_url: string
  contact_phone: string
  show_privacy_link: boolean
  show_contact_info: boolean
  risk_category: string
  blocks: Block[]
  theme: string
}>): Promise<LandingPage> {
  const { supabase, user } = await getUser()
  const { data: row, error } = await supabase
    .from('landing_pages')
    .update(data)
    .eq('id', id)
    .eq('owner_id', user.id)
    .select()
    .single()
  if (error) throw new Error(error.message)
  revalidatePath(`/pages/${id}`)
  return rowToLandingPage(row)
}

export async function deletePage(id: string): Promise<void> {
  const { supabase, user } = await getUser()
  const { error } = await supabase
    .from('landing_pages')
    .delete()
    .eq('id', id)
    .eq('owner_id', user.id)
  if (error) throw new Error(error.message)
  revalidatePath('/')
  redirect('/')
}

export async function duplicatePage(id: string): Promise<LandingPage> {
  const { supabase, user } = await getUser()
  const { data: original, error: fetchError } = await supabase
    .from('landing_pages')
    .select('*')
    .eq('id', id)
    .eq('owner_id', user.id)
    .single()
  if (fetchError) throw new Error(fetchError.message)
  const timestamp = Date.now()
  const { id: _id, created_at: _ca, updated_at: _ua, ...rest } = original
  const { data: row, error } = await supabase
    .from('landing_pages')
    .insert({
      ...rest,
      owner_id: user.id,
      name: `${original.name} (สำเนา)`,
      slug: `${original.slug}-copy-${timestamp}`,
      status: 'draft',
    })
    .select()
    .single()
  if (error) throw new Error(error.message)
  revalidatePath('/')
  return rowToLandingPage(row)
}

export async function toggleStatus(id: string): Promise<'active' | 'paused'> {
  const { supabase, user } = await getUser()
  const { data: current, error: fetchError } = await supabase
    .from('landing_pages')
    .select('status')
    .eq('id', id)
    .eq('owner_id', user.id)
    .single()
  if (fetchError) throw new Error(fetchError.message)
  const newStatus = current.status === 'active' ? 'paused' : 'active'
  const { error } = await supabase
    .from('landing_pages')
    .update({ status: newStatus })
    .eq('id', id)
    .eq('owner_id', user.id)
  if (error) throw new Error(error.message)
  revalidatePath('/')
  revalidatePath(`/pages/${id}`)
  return newStatus
}

export async function updateBlocks(id: string, blocks: Block[]): Promise<void> {
  const { supabase, user } = await getUser()
  const { error } = await supabase
    .from('landing_pages')
    .update({ blocks })
    .eq('id', id)
    .eq('owner_id', user.id)
  if (error) throw new Error(error.message)
}

export async function updateTheme(id: string, theme: string): Promise<void> {
  // Validate theme parameter
  if (!isValidTheme(theme)) {
    throw new Error(`Invalid theme: ${theme}. Must be one of: gold, platinum, rose`)
  }
  
  const { supabase, user } = await getUser()
  const { error } = await supabase
    .from('landing_pages')
    .update({ theme })
    .eq('id', id)
    .eq('owner_id', user.id)
  if (error) throw new Error(error.message)
  revalidatePath(`/pages/${id}`)
}
