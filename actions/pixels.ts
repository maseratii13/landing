'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

async function getUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  return { supabase, user }
}

// Validation helpers
function validatePixelId(pixelId: unknown): string {
  if (typeof pixelId !== 'string' || pixelId.trim().length === 0) {
    throw new Error('Invalid pixel ID: must be a non-empty string')
  }
  if (pixelId.length > 100) {
    throw new Error('Invalid pixel ID: must be 100 characters or less')
  }
  // Allow alphanumeric, hyphens, underscores
  if (!/^[a-zA-Z0-9_-]+$/.test(pixelId)) {
    throw new Error('Invalid pixel ID: only alphanumeric characters, hyphens, and underscores allowed')
  }
  return pixelId.trim()
}

function validateEventsArray(events: unknown): string[] {
  if (!Array.isArray(events)) {
    throw new Error('Invalid events: must be an array')
  }
  const validatedEvents = events
    .filter((e): e is string => typeof e === 'string')
    .map(e => e.trim())
    .filter(e => e.length > 0)
  if (validatedEvents.length === 0) {
    throw new Error('Invalid events: must contain at least one non-empty event')
  }
  return validatedEvents
}

export async function savePixel(
  pageId: string,
  rawCode: string,
  pixelId: string,
  events: string[]
): Promise<string> {
  const { supabase, user } = await getUser()
  
  // Validate inputs
  if (!pageId || typeof pageId !== 'string') {
    throw new Error('Invalid page ID')
  }
  if (!rawCode || typeof rawCode !== 'string') {
    throw new Error('Invalid pixel code')
  }
  
  const validatedPixelId = validatePixelId(pixelId)
  const validatedEvents = validateEventsArray(events)
  
  const { data: existing } = await supabase
    .from('pixels')
    .select('id')
    .eq('page_id', pageId)
    .eq('owner_id', user.id)
    .maybeSingle()

  if (existing) {
    const { error } = await supabase
      .from('pixels')
      .update({ pixel_id: validatedPixelId, raw_code: rawCode, events: validatedEvents })
      .eq('id', existing.id)
    if (error) throw new Error(error.message)
    revalidatePath(`/pages/${pageId}`)
    return existing.id
  } else {
    const { data, error } = await supabase
      .from('pixels')
      .insert({ page_id: pageId, owner_id: user.id, pixel_id: validatedPixelId, raw_code: rawCode, events: validatedEvents })
      .select('id')
      .single()
    if (error) throw new Error(error.message)
    revalidatePath(`/pages/${pageId}`)
    return data.id
  }
}

export async function saveCapiToken(
  pixelRowId: string,
  capiToken: string,
  testEventCode: string
): Promise<void> {
  const { supabase, user } = await getUser()
  const { error } = await supabase
    .from('pixel_secrets')
    .upsert({ pixel_id: pixelRowId, owner_id: user.id, capi_token: capiToken, test_event_code: testEventCode })
  if (error) throw new Error(error.message)
}

export async function deletePixel(pixelRowId: string, pageId: string): Promise<void> {
  const { supabase } = await getUser()
  const { error } = await supabase.from('pixels').delete().eq('id', pixelRowId)
  if (error) throw new Error(error.message)
  revalidatePath(`/pages/${pageId}`)
}
