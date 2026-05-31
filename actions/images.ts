'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { adminClient } from '@/lib/supabase/admin'
import { randomUUID } from 'crypto'

async function getUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  return { user }
}

async function assertPageOwner(pageId: string, userId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('landing_pages')
    .select('id')
    .eq('id', pageId)
    .eq('owner_id', userId)
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) throw new Error('Forbidden')
}

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const MAX_SIZE = 5 * 1024 * 1024

export async function uploadImage(pageId: string, formData: FormData): Promise<string> {
  const { user } = await getUser()
  await assertPageOwner(pageId, user.id)

  const file = formData.get('file') as File
  if (!file) throw new Error('ไม่พบไฟล์')
  if (!ALLOWED_TYPES.includes(file.type)) throw new Error('รองรับเฉพาะ JPG, PNG, WebP, GIF')
  if (file.size > MAX_SIZE) throw new Error('ไฟล์ต้องไม่เกิน 5MB')

  const ext = file.name.split('.').pop()
  const path = `${user.id}/${pageId}/${randomUUID()}.${ext}`
  const bytes = await file.arrayBuffer()

  const { error } = await adminClient.storage
    .from('landing-images')
    .upload(path, bytes, { contentType: file.type })
  if (error) throw new Error(error.message)

  const { data } = adminClient.storage.from('landing-images').getPublicUrl(path)
  revalidatePath(`/pages/${pageId}`)
  return data.publicUrl
}

export async function deleteImage(path: string, pageId?: string): Promise<void> {
  const { user } = await getUser()

  const prefix = `${user.id}/`
  if (!path.startsWith(prefix)) {
    throw new Error('Forbidden')
  }

  const pathPageId = path.slice(prefix.length).split('/')[0]
  if (pageId && pathPageId !== pageId) {
    throw new Error('Forbidden')
  }
  await assertPageOwner(pathPageId, user.id)

  const { error } = await adminClient.storage.from('landing-images').remove([path])
  if (error) throw new Error(error.message)
  if (pageId) {
    revalidatePath(`/pages/${pageId}`)
  }
}
