# LP Manager — Supabase Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace all mock data in the LP Manager Next.js app with live Supabase queries/mutations, add auth, server actions, compliance engine, edge functions, and published-page route.

**Architecture:** Next.js 15 App Router with server components fetching from Supabase (SSR client), server actions for mutations, and three Deno edge functions for compliance checking, CAPI event forwarding, and visit tracking. DB schema uses snake_case; the existing `LandingPage` TypeScript type uses camelCase — mapping happens in server-side helpers.

**Tech Stack:** Next.js 15, @supabase/ssr, @supabase/supabase-js, TypeScript, TailwindCSS, qrcode.react, framer-motion, Deno (edge functions)

---

## File Map

**Create:**
- `middleware.ts` — session refresh + route protection
- `app/login/page.tsx` — email/password login UI
- `app/register/page.tsx` — stub register page
- `app/[slug]/page.tsx` — public SSR landing page
- `actions/pages.ts` — CRUD server actions
- `actions/pixels.ts` — pixel/CAPI server actions
- `actions/images.ts` — storage upload/delete actions
- `lib/compliance/rules.ts` — 10-check rule engine
- `supabase/functions/compliance-check/index.ts`
- `supabase/functions/capi-event/index.ts`
- `supabase/functions/track-visit/index.ts`
- `supabase/functions/_shared/rules.ts`

**Modify:**
- `lib/types.ts` — add `ComplianceInput`, `CheckResult`, DB row types
- `lib/utils.ts` — add `parsePixelCode()`
- `app/page.tsx` — server component fetching real pages
- `app/pages/[id]/page.tsx` — server component fetching real page + pixels
- `components/library-page.tsx` — wire create/toggle/duplicate/delete/copy/QR
- `components/page-detail.tsx` — wire all 7 tabs to real actions
- `components/published-landing-page.tsx` — fix pb-24, animation block
- `app/globals.css` — add `@keyframes float` and `@keyframes shimmer`

---

## Task 1: Database Migration via Supabase MCP

**Files:**
- No files modified — SQL run directly in Supabase

- [ ] **Step 1: Run the database migration**

Use the `mcp__supabase__execute_sql` or `mcp__claude_ai_Supabase__apply_migration` MCP tool with the following SQL:

```sql
create extension if not exists "uuid-ossp";

create type if not exists page_status as enum ('draft', 'active', 'paused');
create type if not exists risk_category as enum ('none', 'health', 'finance', 'beauty', 'gambling');
create type if not exists visit_kind as enum ('human', 'bot');
create type if not exists page_theme as enum ('gold', 'platinum', 'rose');

create table if not exists landing_pages (
  id                  uuid primary key default uuid_generate_v4(),
  owner_id            uuid not null references auth.users(id) on delete cascade,
  name                text not null,
  slug                text not null,
  status              page_status not null default 'draft',
  theme               page_theme not null default 'gold',
  headline            text default '',
  description         text default '',
  cta_text            text default '',
  business_name       text default '',
  benefits            jsonb not null default '[]',
  blocks              jsonb not null default '[]',
  risk_category       risk_category not null default 'none',
  show_privacy_link   boolean not null default true,
  show_contact_info   boolean not null default true,
  contact_phone       text default '',
  line_url            text default '',
  telegram_url        text default '',
  compliance_score    int default 0,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (owner_id, slug)
);

create table if not exists pixels (
  id          uuid primary key default uuid_generate_v4(),
  page_id     uuid not null references landing_pages(id) on delete cascade,
  owner_id    uuid not null references auth.users(id) on delete cascade,
  pixel_id    text not null,
  raw_code    text default '',
  events      jsonb not null default '[]',
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

create table if not exists pixel_secrets (
  pixel_id        uuid primary key references pixels(id) on delete cascade,
  owner_id        uuid not null references auth.users(id) on delete cascade,
  capi_token      text default '',
  test_event_code text default ''
);

create table if not exists visits (
  id          uuid primary key default uuid_generate_v4(),
  page_id     uuid not null references landing_pages(id) on delete cascade,
  owner_id    uuid not null references auth.users(id) on delete cascade,
  ip_address  inet, user_agent text,
  kind        visit_kind not null default 'human',
  bot_name    text, source text, device text,
  created_at  timestamptz not null default now()
);

create table if not exists clicks (
  id          uuid primary key default uuid_generate_v4(),
  page_id     uuid not null references landing_pages(id) on delete cascade,
  owner_id    uuid not null references auth.users(id) on delete cascade,
  target      text, ip_address inet,
  created_at  timestamptz not null default now()
);

create table if not exists compliance_checks (
  id        uuid primary key default uuid_generate_v4(),
  page_id   uuid not null references landing_pages(id) on delete cascade,
  owner_id  uuid not null references auth.users(id) on delete cascade,
  score     int not null default 0,
  results   jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create or replace function set_updated_at()
returns trigger as $$ begin new.updated_at = now(); return new; end; $$ language plpgsql;
create trigger trg_lp_updated before update on landing_pages
  for each row execute function set_updated_at();

alter table landing_pages     enable row level security;
alter table pixels             enable row level security;
alter table pixel_secrets      enable row level security;
alter table visits             enable row level security;
alter table clicks             enable row level security;
alter table compliance_checks  enable row level security;

create policy "owner crud" on landing_pages for all
  using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "public read active" on landing_pages for select
  to anon, authenticated using (status = 'active');

create policy "owner pixels" on pixels for all
  using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "public read active pixels" on pixels for select
  to anon, authenticated
  using (exists (select 1 from landing_pages lp where lp.id = pixels.page_id and lp.status = 'active'));

create policy "owner secrets" on pixel_secrets for all
  to authenticated using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

create policy "owner read visits"  on visits for select using (auth.uid() = owner_id);
create policy "owner read clicks"  on clicks for select using (auth.uid() = owner_id);
create policy "owner compliance"   on compliance_checks for all
  using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

insert into storage.buckets (id, name, public)
values ('landing-images', 'landing-images', true) on conflict (id) do nothing;
create policy "public read images"  on storage.objects for select using (bucket_id = 'landing-images');
create policy "owner upload images" on storage.objects for insert
  with check (bucket_id = 'landing-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "owner delete images" on storage.objects for delete
  using (bucket_id = 'landing-images' and (storage.foldername(name))[1] = auth.uid()::text);
```

Expected: no error, tables visible in Supabase dashboard.

- [ ] **Step 2: Verify tables exist**

Use `mcp__supabase__list_tables` (or dashboard) to confirm `landing_pages`, `pixels`, `pixel_secrets`, `visits`, `clicks`, `compliance_checks` all appear.

---

## Task 2: Extend TypeScript Types

**Files:**
- Modify: `lib/types.ts`

- [ ] **Step 1: Add DB row types and compliance types to `lib/types.ts`**

Append the following to `lib/types.ts`:

```typescript
// DB row shape (snake_case from Supabase)
export interface LandingPageRow {
  id: string
  owner_id: string
  name: string
  slug: string
  status: 'draft' | 'active' | 'paused'
  theme: LandingPageTheme
  headline: string
  description: string
  cta_text: string
  business_name: string
  benefits: string[]
  blocks: Block[]
  risk_category: 'none' | 'health' | 'finance' | 'beauty' | 'gambling'
  show_privacy_link: boolean
  show_contact_info: boolean
  contact_phone: string
  line_url: string
  telegram_url: string
  compliance_score: number
  created_at: string
  updated_at: string
}

export interface PixelRow {
  id: string
  page_id: string
  owner_id: string
  pixel_id: string
  raw_code: string
  events: string[]
  is_active: boolean
  created_at: string
}

// Compliance rule engine types
export interface ComplianceInput {
  headline: string
  description: string
  cta_text: string
  business_name: string
  benefits: string[]
  risk_category: 'none' | 'health' | 'finance' | 'beauty' | 'gambling'
  show_privacy_link: boolean
  show_contact_info: boolean
  technical?: {
    https: boolean
    viewport: boolean
    no_popup: boolean
  }
}

export type CheckState = 'pass' | 'warn' | 'fail' | 'neut'

export interface CheckResult {
  key: string
  category: 'meta-policy' | 'technical' | 'high-risk' | 'content'
  state: CheckState
  label: string
  fix?: string
}

export interface ComplianceResult {
  score: number
  checks: CheckResult[]
}
```

- [ ] **Step 2: Update `LandingPage` to include new DB fields used in UI**

The existing `LandingPage` interface uses camelCase. Add fields that are needed for the Content tab:

```typescript
// In the existing LandingPage interface, add these optional fields:
  headline?: string
  description?: string
  ctaText?: string
  businessName?: string
  benefits?: string[]
  riskCategory?: 'none' | 'health' | 'finance' | 'beauty' | 'gambling'
  showPrivacyLink?: boolean
  showContactInfo?: boolean
  contactPhone?: string
  lineUrl?: string
  telegramUrl?: string
```

Edit the existing `LandingPage` interface in `lib/types.ts` to add these fields.

- [ ] **Step 3: Add row-to-type mapper function to `lib/types.ts`**

```typescript
export function rowToLandingPage(row: LandingPageRow): LandingPage {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    isActive: row.status === 'active',
    theme: row.theme,
    visits: 0,
    clicks: 0,
    conversion: 0,
    complianceScore: row.compliance_score,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    blocks: row.blocks ?? [],
    businessCategory: (row.risk_category === 'none' ? 'general' : row.risk_category) as BusinessCategory,
    headline: row.headline,
    description: row.description,
    ctaText: row.cta_text,
    businessName: row.business_name,
    benefits: row.benefits ?? [],
    riskCategory: row.risk_category,
    showPrivacyLink: row.show_privacy_link,
    showContactInfo: row.show_contact_info,
    contactPhone: row.contact_phone,
    lineUrl: row.line_url,
    telegramUrl: row.telegram_url,
  }
}
```

---

## Task 3: Add `parsePixelCode` Utility

**Files:**
- Modify: `lib/utils.ts`

- [ ] **Step 1: Add `parsePixelCode` to `lib/utils.ts`**

Append to the file:

```typescript
export function parsePixelCode(raw: string): { id: string | null; events: string[] } {
  const idMatch = raw.match(/fbq\s*\(\s*['"]init['"]\s*,\s*['"]?(\d{10,20})['"]?/)
  const events: string[] = []
  const evRe = /fbq\s*\(\s*['"]track['"]\s*,\s*['"]([^'"]+)['"]/g
  let m: RegExpExecArray | null
  while ((m = evRe.exec(raw)) !== null) {
    if (!events.includes(m[1])) events.push(m[1])
  }
  return { id: idMatch ? idMatch[1] : null, events }
}
```

---

## Task 4: Auth Middleware

**Files:**
- Create: `middleware.ts` (project root)

- [ ] **Step 1: Create `middleware.ts`**

```typescript
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return request.cookies.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  const { pathname } = request.nextUrl

  // Allow public routes
  const isPublicRoute = pathname === '/login' || pathname === '/register'
  // /[slug] routes that are NOT known dashboard prefixes are public landing pages
  const isDashboardRoute = pathname === '/' || pathname.startsWith('/pages') || pathname.startsWith('/preview')

  if (!user && isDashboardRoute) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  if (user && isPublicRoute) {
    const url = request.nextUrl.clone()
    url.pathname = '/'
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
```

---

## Task 5: Login Page

**Files:**
- Create: `app/login/page.tsx`
- Create: `app/register/page.tsx` (stub)

- [ ] **Step 1: Create `app/login/page.tsx`**

```typescript
'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Layers } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    const supabase = createClient()
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
    setLoading(false)
    if (authError) {
      if (authError.message.includes('Invalid login')) {
        setError('อีเมลหรือรหัสผ่านไม่ถูกต้อง')
      } else if (authError.message.includes('Email not confirmed')) {
        setError('กรุณายืนยันอีเมลก่อนเข้าสู่ระบบ')
      } else {
        setError('เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง')
      }
      return
    }
    router.push('/')
    router.refresh()
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center pb-2">
          <div className="w-12 h-12 rounded-xl bg-[#1877F2] flex items-center justify-center mx-auto mb-3">
            <Layers className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-2xl font-semibold">LP Manager</h1>
          <p className="text-muted-foreground text-sm">จัดการหน้าแลนดิ้งเพจ</p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">อีเมล</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@example.com"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">รหัสผ่าน</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button
              type="submit"
              className="w-full bg-[#1877F2] hover:bg-[#1877F2]/90"
              disabled={loading}
            >
              {loading ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              ยังไม่มีบัญชี?{' '}
              <Link href="/register" className="text-[#1877F2] hover:underline">
                สมัครสมาชิก
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
```

- [ ] **Step 2: Create stub `app/register/page.tsx`**

```typescript
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Layers } from 'lucide-react'

export default function RegisterPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-sm text-center">
        <CardHeader>
          <div className="w-12 h-12 rounded-xl bg-[#1877F2] flex items-center justify-center mx-auto mb-3">
            <Layers className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-xl font-semibold">สมัครสมาชิก</h1>
          <p className="text-muted-foreground text-sm">ฟีเจอร์นี้ยังไม่พร้อมใช้งาน</p>
        </CardHeader>
        <CardContent>
          <Button variant="outline" asChild className="w-full">
            <Link href="/login">กลับไปหน้าเข้าสู่ระบบ</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
```

---

## Task 6: Server Actions — Pages

**Files:**
- Create: `actions/pages.ts`

- [ ] **Step 1: Create `actions/pages.ts`**

```typescript
'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { rowToLandingPage, type LandingPage, type Block } from '@/lib/types'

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
  name: string; slug: string; headline: string; description: string
  cta_text: string; business_name: string; benefits: string[]
  line_url: string; telegram_url: string; contact_phone: string
  show_privacy_link: boolean; show_contact_info: boolean
  risk_category: string; blocks: Block[]; theme: string
}>): Promise<LandingPage> {
  const { supabase } = await getUser()
  const { data: row, error } = await supabase
    .from('landing_pages')
    .update(data)
    .eq('id', id)
    .select()
    .single()
  if (error) throw new Error(error.message)
  revalidatePath(`/pages/${id}`)
  return rowToLandingPage(row)
}

export async function deletePage(id: string): Promise<void> {
  const { supabase } = await getUser()
  const { error } = await supabase.from('landing_pages').delete().eq('id', id)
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
    .single()
  if (fetchError) throw new Error(fetchError.message)
  const timestamp = Date.now()
  const { data: row, error } = await supabase
    .from('landing_pages')
    .insert({
      ...original,
      id: undefined,
      owner_id: user.id,
      name: `${original.name} (สำเนา)`,
      slug: `${original.slug}-copy-${timestamp}`,
      status: 'draft',
      created_at: undefined,
      updated_at: undefined,
    })
    .select()
    .single()
  if (error) throw new Error(error.message)
  revalidatePath('/')
  return rowToLandingPage(row)
}

export async function toggleStatus(id: string): Promise<'active' | 'paused'> {
  const { supabase } = await getUser()
  const { data: current, error: fetchError } = await supabase
    .from('landing_pages')
    .select('status')
    .eq('id', id)
    .single()
  if (fetchError) throw new Error(fetchError.message)
  const newStatus = current.status === 'active' ? 'paused' : 'active'
  const { error } = await supabase
    .from('landing_pages')
    .update({ status: newStatus })
    .eq('id', id)
  if (error) throw new Error(error.message)
  revalidatePath('/')
  revalidatePath(`/pages/${id}`)
  return newStatus
}

export async function updateBlocks(id: string, blocks: Block[]): Promise<void> {
  const { supabase } = await getUser()
  const { error } = await supabase
    .from('landing_pages')
    .update({ blocks })
    .eq('id', id)
  if (error) throw new Error(error.message)
}

export async function updateTheme(id: string, theme: string): Promise<void> {
  const { supabase } = await getUser()
  const { error } = await supabase
    .from('landing_pages')
    .update({ theme })
    .eq('id', id)
  if (error) throw new Error(error.message)
  revalidatePath(`/pages/${id}`)
}
```

---

## Task 7: Server Actions — Pixels

**Files:**
- Create: `actions/pixels.ts`

- [ ] **Step 1: Create `actions/pixels.ts`**

```typescript
'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

async function getUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  return { supabase, user }
}

export async function savePixel(
  pageId: string,
  rawCode: string,
  pixelId: string,
  events: string[]
): Promise<string> {
  const { supabase, user } = await getUser()
  const { data: existing } = await supabase
    .from('pixels')
    .select('id')
    .eq('page_id', pageId)
    .eq('owner_id', user.id)
    .maybeSingle()

  if (existing) {
    const { error } = await supabase
      .from('pixels')
      .update({ pixel_id: pixelId, raw_code: rawCode, events })
      .eq('id', existing.id)
    if (error) throw new Error(error.message)
    revalidatePath(`/pages/${pageId}`)
    return existing.id
  } else {
    const { data, error } = await supabase
      .from('pixels')
      .insert({ page_id: pageId, owner_id: user.id, pixel_id: pixelId, raw_code: rawCode, events })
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
```

---

## Task 8: Server Actions — Images

**Files:**
- Create: `actions/images.ts`

- [ ] **Step 1: Create `actions/images.ts`**

```typescript
'use server'

import { createClient } from '@/lib/supabase/server'
import { adminClient } from '@/lib/supabase/admin'
import { randomUUID } from 'crypto'

async function getUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  return { supabase, user }
}

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const MAX_SIZE = 5 * 1024 * 1024 // 5MB

export async function uploadImage(pageId: string, formData: FormData): Promise<string> {
  const { user } = await getUser()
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
  return data.publicUrl
}

export async function deleteImage(path: string): Promise<void> {
  const { error } = await adminClient.storage.from('landing-images').remove([path])
  if (error) throw new Error(error.message)
}
```

---

## Task 9: Compliance Rule Engine

**Files:**
- Create: `lib/compliance/rules.ts`

- [ ] **Step 1: Create `lib/compliance/rules.ts`**

```typescript
import type { ComplianceInput, CheckResult, ComplianceResult } from '@/lib/types'

const MISLEAD_PATTERNS = [
  /รับประกัน.*(100|หาย|ผล)/,
  /รวย|รายได้.*(แสน|ล้าน)/,
  /กำไร.*\d+\s*%/,
  /คลิกเดียว|ฟรีตลอด|ไม่มีความเสี่ยง|การันตี/,
]

const HEALTH_DISCLAIMER = /ปรึกษาแพทย์|ผลลัพธ์อาจแตกต่าง/i
const FINANCE_DISCLAIMER = /ความเสี่ยง|ผลตอบแทนในอดีต/i
const BEAUTY_DISCLAIMER = /ผลลัพธ์อาจแตกต่าง/i

export function runCompliance(input: ComplianceInput): ComplianceResult {
  const checks: CheckResult[] = []

  // --- Meta Policy ---
  const hasMislead = MISLEAD_PATTERNS.some(p =>
    p.test(input.headline) || p.test(input.description) || p.test(input.cta_text)
  )
  checks.push({
    key: 'mislead',
    category: 'meta-policy',
    state: hasMislead ? 'fail' : 'pass',
    label: 'ไม่มีการอ้างอิงที่เกินจริง',
    fix: hasMislead ? 'ลบข้อความที่รับประกันผลลัพธ์หรือกล่าวอ้างรายได้เกินจริง' : undefined,
  })

  checks.push({
    key: 'privacy',
    category: 'meta-policy',
    state: input.show_privacy_link ? 'pass' : 'warn',
    label: 'นโยบายความเป็นส่วนตัว',
    fix: input.show_privacy_link ? undefined : 'เปิดใช้งานลิงก์นโยบายความเป็นส่วนตัวในการตั้งค่า',
  })

  checks.push({
    key: 'cta',
    category: 'meta-policy',
    state: input.cta_text.length > 0 ? 'pass' : 'fail',
    label: 'CTA ชัดเจน',
    fix: input.cta_text.length === 0 ? 'เพิ่มข้อความปุ่ม Call-to-Action เช่น "สั่งซื้อเลย"' : undefined,
  })

  // --- Technical ---
  const tech = input.technical ?? { https: true, viewport: true, no_popup: true }
  checks.push({
    key: 'https',
    category: 'technical',
    state: tech.https ? 'pass' : 'fail',
    label: 'HTTPS/SSL',
    fix: tech.https ? undefined : 'ตั้งค่า SSL บนเซิร์ฟเวอร์',
  })
  checks.push({
    key: 'viewport',
    category: 'technical',
    state: tech.viewport ? 'pass' : 'warn',
    label: 'Viewport Meta',
    fix: tech.viewport ? undefined : 'เพิ่ม <meta name="viewport"> ในหน้าเว็บ',
  })
  checks.push({
    key: 'no_popup',
    category: 'technical',
    state: tech.no_popup ? 'pass' : 'warn',
    label: 'ไม่มี Popup รบกวน',
    fix: tech.no_popup ? undefined : 'ลบ popup ที่เด้งขึ้นทันทีเมื่อเข้าหน้าเว็บ',
  })

  // --- High-Risk ---
  let disclaimerState: CheckResult['state'] = 'pass'
  let disclaimerFix: string | undefined
  if (input.risk_category === 'health') {
    if (!HEALTH_DISCLAIMER.test(input.description)) {
      disclaimerState = 'warn'
      disclaimerFix = 'เพิ่ม "ปรึกษาแพทย์ก่อนใช้" หรือ "ผลลัพธ์อาจแตกต่างกันในแต่ละบุคคล" ในคำอธิบาย'
    }
  } else if (input.risk_category === 'finance') {
    if (!FINANCE_DISCLAIMER.test(input.description)) {
      disclaimerState = 'warn'
      disclaimerFix = 'เพิ่มข้อความเกี่ยวกับความเสี่ยงและผลตอบแทนในอดีตไม่การันตีอนาคต'
    }
  } else if (input.risk_category === 'beauty') {
    if (!BEAUTY_DISCLAIMER.test(input.description)) {
      disclaimerState = 'warn'
      disclaimerFix = 'เพิ่ม "ผลลัพธ์อาจแตกต่างกันในแต่ละบุคคล" ในคำอธิบาย'
    }
  } else if (input.risk_category === 'gambling') {
    disclaimerState = 'warn'
    disclaimerFix = 'ธุรกิจนี้ต้องขอสิทธิ์พิเศษจาก Meta ก่อนยิงโฆษณา'
  }
  checks.push({
    key: 'disclaimer',
    category: 'high-risk',
    state: disclaimerState,
    label: 'ข้อจำกัดความรับผิดชอบ',
    fix: disclaimerFix,
  })

  // --- Content ---
  const benefitCount = input.benefits.filter(b => b.trim().length > 0).length
  checks.push({
    key: 'benefit',
    category: 'content',
    state: benefitCount >= 2 ? 'pass' : benefitCount === 1 ? 'warn' : 'fail',
    label: 'ข้อมูลประโยชน์เพียงพอ',
    fix: benefitCount < 2 ? 'เพิ่มจุดเด่นของสินค้า/บริการอย่างน้อย 2 ข้อ' : undefined,
  })

  const hasContact = input.show_contact_info && input.business_name.trim().length > 0
  checks.push({
    key: 'contact',
    category: 'content',
    state: hasContact ? 'pass' : 'warn',
    label: 'ข้อมูลติดต่อ',
    fix: hasContact ? undefined : 'ใส่ชื่อธุรกิจและเปิดใช้งานข้อมูลติดต่อ',
  })

  const hasConsistency = input.headline.length >= 5 && input.description.length >= 15
  checks.push({
    key: 'consistency',
    category: 'content',
    state: hasConsistency ? 'pass' : 'warn',
    label: 'ความสอดคล้อง Ad-LP',
    fix: hasConsistency ? undefined : 'เพิ่มหัวข้อ (อย่างน้อย 5 ตัวอักษร) และคำอธิบาย (อย่างน้อย 15 ตัวอักษร)',
  })

  const total = checks.length
  const score = Math.round(
    (checks.reduce((sum, c) => sum + (c.state === 'pass' ? 1 : c.state === 'warn' ? 0.5 : 0), 0) / total) * 100
  )

  return { score, checks }
}
```

---

## Task 10: Update Server Components (app routes)

**Files:**
- Modify: `app/page.tsx`
- Modify: `app/pages/[id]/page.tsx`

- [ ] **Step 1: Update `app/page.tsx` to be a server component fetching real pages**

Replace the entire file:

```typescript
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
```

- [ ] **Step 2: Update `app/pages/[id]/page.tsx` to fetch real page + pixels**

Replace the entire file:

```typescript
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
```

---

## Task 11: Update LibraryPage Component

**Files:**
- Modify: `components/library-page.tsx`

The component currently takes no props and uses `mockLandingPages`. It needs to accept `initialPages` and call real actions.

- [ ] **Step 1: Rewrite `components/library-page.tsx`**

Replace the entire file:

```typescript
'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Search, Plus, Layers, FileText } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { LandingPageCard } from '@/components/landing-page-card'
import { StatCard } from '@/components/stat-card'
import { Empty } from '@/components/ui/empty'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Label } from '@/components/ui/label'
import { createPage, toggleStatus, duplicatePage, deletePage } from '@/actions/pages'
import type { LandingPage } from '@/lib/types'

type FilterType = 'all' | 'active' | 'paused' | 'at-risk'

const FILTER_LABELS: Record<FilterType, string> = {
  all: 'ทั้งหมด',
  active: 'เปิด',
  paused: 'ปิด',
  'at-risk': 'เสี่ยง',
}

interface LibraryPageProps {
  initialPages: LandingPage[]
}

export function LibraryPage({ initialPages }: LibraryPageProps) {
  const router = useRouter()
  const [pages, setPages] = useState<LandingPage[]>(initialPages)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<FilterType>('all')
  const [createOpen, setCreateOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [newSlug, setNewSlug] = useState('')
  const [createError, setCreateError] = useState('')
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const filteredPages = pages.filter((page) => {
    if (search && !page.name.toLowerCase().includes(search.toLowerCase()) &&
        !page.slug.toLowerCase().includes(search.toLowerCase())) return false
    switch (filter) {
      case 'active': return page.isActive
      case 'paused': return !page.isActive
      case 'at-risk': return page.complianceScore < 55
      default: return true
    }
  })

  const handleToggle = (id: string, isActive: boolean) => {
    setPages(pages.map(p => p.id === id ? { ...p, isActive } : p))
    startTransition(async () => {
      try {
        await toggleStatus(id)
        router.refresh()
      } catch {
        setPages(pages.map(p => p.id === id ? { ...p, isActive: !isActive } : p))
      }
    })
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreateError('')
    try {
      const page = await createPage({ name: newName, slug: newSlug })
      setPages([page, ...pages])
      setCreateOpen(false)
      setNewName('')
      setNewSlug('')
      router.push(`/pages/${page.id}`)
    } catch (err) {
      setCreateError((err as Error).message)
    }
  }

  const handleDuplicate = (id: string) => {
    startTransition(async () => {
      try {
        const page = await duplicatePage(id)
        setPages([page, ...pages])
      } catch { /* ignore */ }
    })
  }

  const handleDelete = (id: string) => {
    setDeleteId(id)
  }

  const confirmDelete = () => {
    if (!deleteId) return
    setPages(pages.filter(p => p.id !== deleteId))
    setDeleteId(null)
    startTransition(async () => {
      try {
        await deletePage(deleteId)
      } catch { /* ignore — redirect happens inside action */ }
    })
  }

  const totalPages = pages.length
  const activePages = pages.filter(p => p.isActive).length
  const totalVisits = pages.reduce((sum, p) => sum + p.visits, 0)
  const avgConversion = pages.length > 0
    ? (pages.reduce((sum, p) => sum + p.conversion, 0) / pages.length).toFixed(1)
    : 0

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#1877F2] flex items-center justify-center">
              <Layers className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-foreground">LP Manager</h1>
              <p className="text-sm text-muted-foreground">จัดการหน้าแลนดิ้งเพจ</p>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-semibold text-foreground">คลังลิงก์</h2>
            <p className="text-muted-foreground">{totalPages} หน้าทั้งหมด</p>
          </div>
          <Button
            className="bg-[#1877F2] hover:bg-[#1877F2]/90 text-white"
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="w-4 h-4 mr-2" />
            สร้างหน้าใหม่
          </Button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <StatCard label="หน้าทั้งหมด" value={totalPages} change={12} trend="up" />
          <StatCard label="เปิดใช้งาน" value={activePages} change={5} trend="up" />
          <StatCard label="ผู้เข้าชมรวม" value={totalVisits} change={8} trend="up" />
          <StatCard label="Conversion เฉลี่ย" value={`${avgConversion}%`} change={3} trend="down" />
        </div>

        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="ค้นหาหน้า..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex gap-2">
            {(Object.keys(FILTER_LABELS) as FilterType[]).map((key) => (
              <Button
                key={key}
                variant={filter === key ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilter(key)}
                className={filter === key ? 'bg-[#1877F2] hover:bg-[#1877F2]/90' : ''}
              >
                {FILTER_LABELS[key]}
              </Button>
            ))}
          </div>
        </div>

        {filteredPages.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredPages.map((page) => (
              <LandingPageCard
                key={page.id}
                page={page}
                onToggle={handleToggle}
                onClick={(id) => router.push(`/pages/${id}`)}
                onDuplicate={handleDuplicate}
                onDelete={handleDelete}
              />
            ))}
          </div>
        ) : (
          <Empty className="py-16">
            <Empty.Icon><FileText className="w-10 h-10" /></Empty.Icon>
            <Empty.Title>ไม่พบหน้า</Empty.Title>
            <Empty.Description>
              {search ? 'ไม่พบหน้าที่ตรงกับการค้นหา' : 'ยังไม่มีหน้าในคลัง เริ่มสร้างหน้าแรกของคุณ'}
            </Empty.Description>
            {!search && (
              <Empty.Actions>
                <Button
                  className="bg-[#1877F2] hover:bg-[#1877F2]/90 text-white"
                  onClick={() => setCreateOpen(true)}
                >
                  <Plus className="w-4 h-4 mr-2" />
                  สร้างหน้าใหม่
                </Button>
              </Empty.Actions>
            )}
          </Empty>
        )}
      </main>

      {/* Create page dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>สร้างหน้าใหม่</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-2">
              <Label>ชื่อหน้า</Label>
              <Input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="เช่น โปรโมชั่นพิเศษ"
                required
              />
            </div>
            <div className="space-y-2">
              <Label>URL Slug</Label>
              <Input
                value={newSlug}
                onChange={(e) => setNewSlug(e.target.value.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, ''))}
                placeholder="เช่น promo-special"
                required
              />
            </div>
            {createError && <p className="text-sm text-destructive">{createError}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>ยกเลิก</Button>
              <Button type="submit" className="bg-[#1877F2] hover:bg-[#1877F2]/90 text-white">สร้าง</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete confirm dialog */}
      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>ลบหน้านี้?</AlertDialogTitle>
            <AlertDialogDescription>การลบไม่สามารถยกเลิกได้</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>ยกเลิก</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground">
              ลบ
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
```

- [ ] **Step 2: Update `LandingPageCard` to accept `onDuplicate` and `onDelete` props**

In `components/landing-page-card.tsx`, update the interface and wire the DropdownMenu items:

```typescript
// Add to interface LandingPageCardProps:
  onDuplicate?: (id: string) => void
  onDelete?: (id: string) => void

// In the DropdownMenuContent, replace the existing items with:
<DropdownMenuItem onClick={(e) => { e.stopPropagation(); onDuplicate?.(page.id) }}>
  <Copy className="w-4 h-4 mr-2" />
  ทำซ้ำ
</DropdownMenuItem>
<DropdownMenuSeparator />
<DropdownMenuItem
  className="text-destructive"
  onClick={(e) => { e.stopPropagation(); onDelete?.(page.id) }}
>
  <Trash2 className="w-4 h-4 mr-2" />
  ลบ
</DropdownMenuItem>
```

---

## Task 12: Update PageDetail Component

**Files:**
- Modify: `components/page-detail.tsx`

The component currently accepts `pageId: string` and fetches from mock data. It must now accept `page: LandingPage` and `pixels: PixelRow[]` as props, and call real server actions.

- [ ] **Step 1: Rewrite `components/page-detail.tsx`**

This is a large component. Replace the entire file with the version below. Key changes:
- Accept `page: LandingPage` and `pixels: PixelRow[]` props (no more mock lookup)
- Content tab: debounced `updatePage()` calls on every field change with "บันทึกแล้ว" flash
- Pixel tab: `parsePixelCode()` live preview, `savePixel()` / `saveCapiToken()` buttons
- Layout tab: `updateBlocks()` debounced 500ms on reorder, immediate on add/delete
- Preview/Theme tab: theme switcher calls `updateTheme()`
- Images tab: file input → `uploadImage()`, delete button → `deleteImage()`
- Compliance tab: `runCompliance()` on load, "ตรวจสอบอีกครั้ง" calls compliance-check Edge Function

```typescript
'use client'

import { useState, useCallback, useRef, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft, ExternalLink, LayoutDashboard, Shield, Layout,
  Image as ImageIcon, FileText, Code, Users, Check, X, AlertTriangle, Info, Upload, Trash2
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ScrollArea } from '@/components/ui/scroll-area'
import { ScoreRing } from '@/components/score-ring'
import { StatCard } from '@/components/stat-card'
import { LayoutBuilder } from '@/components/layout-builder'
import { PublishedLandingPage } from '@/components/published-landing-page'
import { cn } from '@/lib/utils'
import { parsePixelCode } from '@/lib/utils'
import { runCompliance } from '@/lib/compliance/rules'
import { updatePage, updateBlocks, updateTheme } from '@/actions/pages'
import { savePixel, saveCapiToken } from '@/actions/pixels'
import { uploadImage, deleteImage } from '@/actions/images'
import {
  CATEGORY_LABELS,
  COMPLIANCE_CATEGORY_LABELS,
  type LandingPage,
  type BusinessCategory,
  type CheckResult,
  type PixelRow,
  type Block,
} from '@/lib/types'

type TabType = 'overview' | 'compliance' | 'layout' | 'images' | 'content' | 'pixel' | 'visitors'

const NAV_ITEMS: { id: TabType; label: string; icon: React.ElementType }[] = [
  { id: 'overview', label: 'ภาพรวม', icon: LayoutDashboard },
  { id: 'compliance', label: 'ตรวจสอบนโยบาย', icon: Shield },
  { id: 'layout', label: 'จัด Layout', icon: Layout },
  { id: 'images', label: 'รูปภาพ', icon: ImageIcon },
  { id: 'content', label: 'เนื้อหา & ลิงก์', icon: FileText },
  { id: 'pixel', label: 'Pixel & CAPI', icon: Code },
  { id: 'visitors', label: 'ผู้เข้าชม', icon: Users },
]

interface PageDetailProps {
  page: LandingPage
  pixels: PixelRow[]
}

export function PageDetail({ page: initialPage, pixels: initialPixels }: PageDetailProps) {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<TabType>('overview')
  const [page, setPage] = useState<LandingPage>(initialPage)
  const [saveFlash, setSaveFlash] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Pixel tab state
  const pixel = initialPixels[0]
  const [pixelCode, setPixelCode] = useState(pixel?.raw_code ?? '')
  const [parsedPixel, setParsedPixel] = useState(() => parsePixelCode(pixel?.raw_code ?? ''))
  const [capiToken, setCapiToken] = useState('')
  const [testEventCode, setTestEventCode] = useState('')
  const [pixelSaveMsg, setPixelSaveMsg] = useState('')

  // Images tab state
  const [images, setImages] = useState<string[]>([])
  const [uploading, setUploading] = useState(false)

  // Compliance tab state
  const [complianceResult, setComplianceResult] = useState(() =>
    runCompliance({
      headline: page.headline ?? '',
      description: page.description ?? '',
      cta_text: page.ctaText ?? '',
      business_name: page.businessName ?? '',
      benefits: page.benefits ?? [],
      risk_category: page.riskCategory ?? 'none',
      show_privacy_link: page.showPrivacyLink ?? true,
      show_contact_info: page.showContactInfo ?? true,
    })
  )

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-600'
    if (score >= 55) return 'text-amber-500'
    return 'text-red-600'
  }

  const getCheckIcon = (state: CheckResult['state']) => {
    switch (state) {
      case 'pass': return <Check className="w-4 h-4 text-green-600" />
      case 'warn': return <AlertTriangle className="w-4 h-4 text-amber-500" />
      case 'fail': return <X className="w-4 h-4 text-red-600" />
      default: return <Info className="w-4 h-4 text-muted-foreground" />
    }
  }

  const flashSave = () => {
    setSaveFlash(true)
    setTimeout(() => setSaveFlash(false), 2000)
  }

  const debouncedUpdate = useCallback((field: string, value: unknown) => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(async () => {
      try {
        await updatePage(page.id, { [field]: value })
        flashSave()
      } catch { /* ignore */ }
    }, 500)
  }, [page.id])

  const handleContentChange = (field: string, value: unknown) => {
    setPage(prev => ({ ...prev, [field]: value }))
    const dbField = {
      headline: 'headline', description: 'description', ctaText: 'cta_text',
      businessName: 'business_name', lineUrl: 'line_url', telegramUrl: 'telegram_url',
      contactPhone: 'contact_phone', showPrivacyLink: 'show_privacy_link',
      showContactInfo: 'show_contact_info',
    }[field] ?? field
    debouncedUpdate(dbField, value)
  }

  const handlePixelCodeChange = (raw: string) => {
    setPixelCode(raw)
    setParsedPixel(parsePixelCode(raw))
  }

  const handleSavePixel = async () => {
    if (!parsedPixel.id) return
    try {
      await savePixel(page.id, pixelCode, parsedPixel.id, parsedPixel.events)
      setPixelSaveMsg('บันทึก Pixel แล้ว')
      setTimeout(() => setPixelSaveMsg(''), 2000)
    } catch (err) {
      setPixelSaveMsg((err as Error).message)
    }
  }

  const handleSaveCapi = async () => {
    if (!pixel?.id) return
    try {
      await saveCapiToken(pixel.id, capiToken, testEventCode)
      setPixelSaveMsg('บันทึก CAPI แล้ว')
      setTimeout(() => setPixelSaveMsg(''), 2000)
    } catch (err) {
      setPixelSaveMsg((err as Error).message)
    }
  }

  const handleBlocksChange = useCallback(async (blocks: Block[], immediate = false) => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (immediate) {
      await updateBlocks(page.id, blocks)
    } else {
      debounceRef.current = setTimeout(() => updateBlocks(page.id, blocks), 500)
    }
  }, [page.id])

  const handleThemeChange = async (theme: string) => {
    setPage(prev => ({ ...prev, theme: theme as LandingPage['theme'] }))
    await updateTheme(page.id, theme)
    router.refresh()
  }

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const url = await uploadImage(page.id, formData)
      setImages(prev => [...prev, url])
    } catch (err) {
      alert((err as Error).message)
    } finally {
      setUploading(false)
    }
  }

  const handleDeleteImage = async (url: string) => {
    const path = new URL(url).pathname.split('/landing-images/')[1]
    await deleteImage(path)
    setImages(prev => prev.filter(u => u !== url))
  }

  const groupedChecks = complianceResult.checks.reduce((acc, check) => {
    if (!acc[check.category]) acc[check.category] = []
    acc[check.category].push(check)
    return acc
  }, {} as Record<string, CheckResult[]>)

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'

  return (
    <div className="flex h-screen bg-background">
      <aside className="w-64 border-r bg-card flex flex-col">
        <div className="p-4 border-b">
          <Link href="/">
            <Button variant="ghost" size="sm" className="mb-3 -ml-2">
              <ArrowLeft className="w-4 h-4 mr-2" />
              กลับ
            </Button>
          </Link>
          <h2 className="font-semibold text-foreground truncate">{page.name}</h2>
          <p className="text-sm text-muted-foreground">/{page.slug}</p>
        </div>

        <div className="p-4 border-b">
          <p className="text-xs text-muted-foreground mb-2">คะแนน Compliance</p>
          <div className="flex items-center gap-3">
            <span className={cn('text-2xl font-bold', getScoreColor(page.complianceScore))}>
              {page.complianceScore}
            </span>
            <Progress value={page.complianceScore} className="flex-1 h-2" />
          </div>
        </div>

        <ScrollArea className="flex-1">
          <nav className="p-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={cn(
                    'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors',
                    activeTab === item.id
                      ? 'bg-[#1877F2] text-white'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  )}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              )
            })}
          </nav>
        </ScrollArea>
      </aside>

      <main className="flex-1 flex flex-col overflow-hidden">
        <header className="h-14 border-b bg-card flex items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <h1 className="font-medium text-foreground">
              {NAV_ITEMS.find(n => n.id === activeTab)?.label}
            </h1>
            {saveFlash && <span className="text-xs text-green-600">บันทึกแล้ว ✓</span>}
          </div>
          <Button variant="outline" size="sm" asChild>
            <a href={`/${page.slug}`} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="w-4 h-4 mr-2" />
              ดูเว็บ
            </a>
          </Button>
        </header>

        <div className="flex-1 overflow-auto">
          {/* Overview */}
          {activeTab === 'overview' && (
            <div className="p-6 space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard label="ผู้เข้าชม" value={page.visits} change={12} trend="up" />
                <StatCard label="คลิก" value={page.clicks} change={8} trend="up" />
                <StatCard label="Conversion" value={`${page.conversion}%`} change={3} trend="down" />
                <StatCard label="คะแนน" value={page.complianceScore} />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">สถานะ Compliance</CardTitle>
                    <CardDescription>ตรวจสอบความพร้อมก่อนยิง Ads</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between">
                      <ScoreRing score={page.complianceScore} size="sm" />
                      <Button variant="outline" onClick={() => setActiveTab('compliance')}>
                        ดูรายละเอียด
                      </Button>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">การตั้งค่า</CardTitle>
                    <CardDescription>ข้อมูลหน้าและการตั้งค่าทั่วไป</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Theme</span>
                      <Badge variant="secondary">{page.theme}</Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">หมวดหมู่</span>
                      <Badge variant="secondary">{CATEGORY_LABELS[page.businessCategory]}</Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Pixel</span>
                      <Badge variant={pixel ? 'default' : 'outline'}>
                        {pixel ? 'ตั้งค่าแล้ว' : 'ยังไม่ตั้งค่า'}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {/* Compliance */}
          {activeTab === 'compliance' && (
            <div className="p-6 space-y-6">
              <div className="flex flex-col lg:flex-row gap-6">
                <Card className="lg:w-72">
                  <CardContent className="pt-6">
                    <ScoreRing score={complianceResult.score} size="lg" />
                  </CardContent>
                </Card>
                <Card className="flex-1">
                  <CardHeader>
                    <CardTitle className="text-base">หมวดหมู่ธุรกิจ</CardTitle>
                    <CardDescription>เลือกหมวดหมู่เพื่อตรวจสอบข้อกำหนดเฉพาะ</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <Select
                      value={page.businessCategory}
                      onValueChange={(v) => handleContentChange('businessCategory', v)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(Object.keys(CATEGORY_LABELS) as BusinessCategory[]).map(cat => (
                          <SelectItem key={cat} value={cat}>{CATEGORY_LABELS[cat]}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {page.businessCategory !== 'general' && (
                      <Alert>
                        <AlertTriangle className="h-4 w-4" />
                        <AlertTitle>หมวดหมู่ความเสี่ยงสูง</AlertTitle>
                        <AlertDescription>
                          ธุรกิจ{CATEGORY_LABELS[page.businessCategory]}ต้องมี disclaimer ตามนโยบาย Meta
                        </AlertDescription>
                      </Alert>
                    )}
                    <Button
                      variant="outline"
                      onClick={() => {
                        const result = runCompliance({
                          headline: page.headline ?? '',
                          description: page.description ?? '',
                          cta_text: page.ctaText ?? '',
                          business_name: page.businessName ?? '',
                          benefits: page.benefits ?? [],
                          risk_category: page.riskCategory ?? 'none',
                          show_privacy_link: page.showPrivacyLink ?? true,
                          show_contact_info: page.showContactInfo ?? true,
                        })
                        setComplianceResult(result)
                      }}
                    >
                      ตรวจสอบอีกครั้ง
                    </Button>
                  </CardContent>
                </Card>
              </div>

              <div className="space-y-4">
                {(Object.keys(groupedChecks) as (keyof typeof COMPLIANCE_CATEGORY_LABELS)[]).map(category => (
                  <Card key={category}>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base">{COMPLIANCE_CATEGORY_LABELS[category]}</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {groupedChecks[category].map(check => (
                        <div key={check.key} className="space-y-1">
                          <div className="flex items-center gap-2">
                            {getCheckIcon(check.state)}
                            <span className="text-sm font-medium">{check.label}</span>
                          </div>
                          {check.fix && (
                            <p className="text-xs text-[#1877F2] ml-6 flex items-center gap-1">
                              <Info className="w-3 h-3" />
                              วิธีแก้: {check.fix}
                            </p>
                          )}
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* Layout */}
          {activeTab === 'layout' && (
            <LayoutBuilder
              initialBlocks={page.blocks}
              onBlocksChange={(blocks, immediate) => handleBlocksChange(blocks, immediate)}
            />
          )}

          {/* Images */}
          {activeTab === 'images' && (
            <div className="p-6 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">อัปโหลดรูปภาพ</CardTitle>
                  <CardDescription>PNG, JPG, WebP, GIF สูงสุด 5MB</CardDescription>
                </CardHeader>
                <CardContent>
                  <label className="border-2 border-dashed rounded-lg p-12 text-center hover:bg-muted/50 transition-colors cursor-pointer flex flex-col items-center gap-3">
                    <Upload className="w-10 h-10 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">
                      {uploading ? 'กำลังอัปโหลด...' : 'ลากรูปภาพมาวาง หรือคลิกเพื่อเลือก'}
                    </p>
                    <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} disabled={uploading} />
                  </label>
                </CardContent>
              </Card>

              {images.length > 0 && (
                <Card>
                  <CardHeader><CardTitle className="text-base">รูปภาพทั้งหมด</CardTitle></CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                      {images.map((url) => (
                        <div key={url} className="aspect-square relative group rounded-lg overflow-hidden bg-muted">
                          <img src={url} alt="" className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <Button
                              variant="destructive"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => handleDeleteImage(url)}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {/* Content & Links */}
          {activeTab === 'content' && (
            <div className="p-6 space-y-6">
              <Card>
                <CardHeader><CardTitle className="text-base">ข้อมูลหน้า</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>ชื่อธุรกิจ</Label>
                    <Input
                      value={page.businessName ?? ''}
                      onChange={(e) => handleContentChange('businessName', e.target.value)}
                      placeholder="ชื่อแบรนด์หรือธุรกิจ"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>หัวข้อหลัก (Headline)</Label>
                    <Input
                      value={page.headline ?? ''}
                      onChange={(e) => handleContentChange('headline', e.target.value)}
                      placeholder="หัวข้อที่ดึงดูดความสนใจ"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>คำอธิบาย</Label>
                    <Textarea
                      value={page.description ?? ''}
                      onChange={(e) => handleContentChange('description', e.target.value)}
                      placeholder="อธิบายสินค้า/บริการของคุณ"
                      rows={3}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>ข้อความปุ่ม CTA</Label>
                    <Input
                      value={page.ctaText ?? ''}
                      onChange={(e) => handleContentChange('ctaText', e.target.value)}
                      placeholder="เช่น สั่งซื้อเลย"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>จุดเด่น (อย่างน้อย 2 ข้อ)</Label>
                    {[0, 1, 2].map((i) => (
                      <Input
                        key={i}
                        value={(page.benefits ?? [])[i] ?? ''}
                        onChange={(e) => {
                          const benefits = [...(page.benefits ?? ['', '', ''])]
                          benefits[i] = e.target.value
                          handleContentChange('benefits', benefits)
                        }}
                        placeholder={`จุดเด่นที่ ${i + 1}`}
                      />
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle className="text-base">ลิงก์ติดต่อ</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>LINE URL</Label>
                    <Input
                      value={page.lineUrl ?? ''}
                      onChange={(e) => handleContentChange('lineUrl', e.target.value)}
                      placeholder="https://line.me/ti/p/@xxx"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Telegram URL</Label>
                    <Input
                      value={page.telegramUrl ?? ''}
                      onChange={(e) => handleContentChange('telegramUrl', e.target.value)}
                      placeholder="https://t.me/xxx"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>เบอร์โทร</Label>
                    <Input
                      value={page.contactPhone ?? ''}
                      onChange={(e) => handleContentChange('contactPhone', e.target.value)}
                      placeholder="0XX-XXX-XXXX"
                    />
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Pixel & CAPI */}
          {activeTab === 'pixel' && (
            <div className="p-6 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Meta Pixel</CardTitle>
                  <CardDescription>วาง Pixel code ทั้งบล็อกจาก Facebook Events Manager</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Textarea
                    value={pixelCode}
                    onChange={(e) => handlePixelCodeChange(e.target.value)}
                    placeholder={"<!-- Meta Pixel Code -->\n<script>...</script>"}
                    rows={8}
                    className="font-mono text-xs"
                  />
                  {parsedPixel.id && (
                    <Alert>
                      <Check className="h-4 w-4" />
                      <AlertTitle>ตรวจพบ Pixel</AlertTitle>
                      <AlertDescription>
                        Pixel ID: <span className="font-mono">{parsedPixel.id}</span>
                        {parsedPixel.events.length > 0 && (
                          <span className="ml-2">Events: {parsedPixel.events.join(', ')}</span>
                        )}
                      </AlertDescription>
                    </Alert>
                  )}
                  {pixelSaveMsg && <p className="text-sm text-green-600">{pixelSaveMsg}</p>}
                  <Button
                    onClick={handleSavePixel}
                    disabled={!parsedPixel.id}
                    className="bg-[#1877F2] hover:bg-[#1877F2]/90 text-white"
                  >
                    บันทึก Pixel
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Conversions API (CAPI)</CardTitle>
                  <CardDescription>เพิ่มประสิทธิภาพการติดตามด้วย Server-side tracking</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Access Token</Label>
                    <Input
                      type="password"
                      value={capiToken}
                      onChange={(e) => setCapiToken(e.target.value)}
                      placeholder="EAAxxxxxxx..."
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Test Event Code (optional)</Label>
                    <Input
                      value={testEventCode}
                      onChange={(e) => setTestEventCode(e.target.value)}
                      placeholder="TEST12345"
                    />
                  </div>
                  <Button variant="outline" onClick={handleSaveCapi} disabled={!pixel?.id}>
                    บันทึก CAPI
                  </Button>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Visitors */}
          {activeTab === 'visitors' && (
            <div className="p-6">
              <Card>
                <CardHeader><CardTitle className="text-base">ผู้เข้าชม</CardTitle></CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">ข้อมูลผู้เข้าชมจะแสดงเมื่อมีการเข้าชมหน้า LP ที่ Active</p>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
```

- [ ] **Step 2: Update `LayoutBuilder` component to accept `onBlocksChange` callback**

In `components/layout-builder.tsx`, add the `onBlocksChange` prop to the interface and call it when blocks change:

```typescript
// Add to the component props interface:
interface LayoutBuilderProps {
  initialBlocks?: Block[]
  onBlocksChange?: (blocks: Block[], immediate?: boolean) => void
}

// When blocks are reordered (DnD handleDragEnd), call:
onBlocksChange?.(newBlocks, false)

// When a block is added or deleted, call:
onBlocksChange?.(newBlocks, true)
```

---

## Task 13: Published Landing Page Route

**Files:**
- Create: `app/[slug]/page.tsx`

- [ ] **Step 1: Create `app/[slug]/page.tsx`**

```typescript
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
  const pixelCodes = (pixels ?? []).map(p => p.raw_code).filter(Boolean)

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
      <PublishedLandingPageClient
        page={page}
        slug={slug}
      />
    </>
  )
}
```

- [ ] **Step 2: Create `components/published-landing-page-client.tsx`**

This is a thin client wrapper around `PublishedLandingPage` that fires the track-visit call:

```typescript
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
    fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/track-visit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug,
        source: new URLSearchParams(location.search).get('utm_source'),
      }),
    }).catch(() => {})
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
```

---

## Task 14: UI Bug Fixes

**Files:**
- Modify: `components/published-landing-page.tsx`
- Modify: `app/globals.css`

- [ ] **Step 1: Fix sticky bottom bar overlap in `published-landing-page.tsx`**

The container `<div className="relative z-10 max-w-[440px] mx-auto min-h-screen pb-24">` already has `pb-24` — verify and keep. If not present, add it.

- [ ] **Step 2: Fix animation block placeholder**

In `published-landing-page.tsx`, find the `ImageBlock` component and replace the empty-src branch:

```typescript
if (!src) {
  return (
    <div className="relative overflow-hidden rounded-2xl flex items-center justify-center" style={{ aspectRatio: '16/7' }}>
      <div className="absolute rounded-full blur-[40px] opacity-55 mix-blend-screen animate-[float_9s_ease-in-out_infinite]"
           style={{ width: 180, height: 180, background: 'var(--acc)', top: -20, left: -10 }} />
      <div className="absolute rounded-full blur-[40px] opacity-55 mix-blend-screen animate-[float_9s_ease-in-out_infinite_-4s]"
           style={{ width: 190, height: 190, background: 'var(--glow-b)', bottom: -25, right: -15 }} />
      <div className="absolute rounded-full blur-[40px] opacity-55 mix-blend-screen animate-[float_9s_ease-in-out_infinite_-8s]"
           style={{ width: 130, height: 130, background: 'var(--acc-deep)', top: '42%', left: '45%' }} />
      <div className="absolute inset-y-0 w-1/2 -skew-x-12 animate-[shimmer_5s_ease-in-out_infinite]"
           style={{ background: 'linear-gradient(100deg,transparent,color-mix(in srgb,var(--acc) 22%,transparent),transparent)' }} />
      <span className="relative font-serif italic text-sm" style={{ color: 'rgba(255,255,255,.55)' }}>
        รูป / Animation
      </span>
    </div>
  )
}
```

- [ ] **Step 3: Add CSS keyframes to `app/globals.css`**

Append to the end of the file:

```css
@keyframes float {
  0%, 100% { transform: translate(0,0) scale(1); }
  50% { transform: translate(14px,-12px) scale(1.12); }
}
@keyframes shimmer {
  0%, 55% { left: -60%; }
  100% { left: 140%; }
}
```

- [ ] **Step 4: Fix theme switcher overflow (if present)**

In any theme switcher button labels, add `overflow-hidden whitespace-nowrap` to the span, or add `flex gap-2 min-w-0` to the container div. Search `components/page-detail.tsx` and `components/published-landing-page.tsx` for theme switcher buttons.

---

## Task 15: Edge Functions

**Files:**
- Create: `supabase/functions/_shared/rules.ts`
- Create: `supabase/functions/compliance-check/index.ts`
- Create: `supabase/functions/capi-event/index.ts`
- Create: `supabase/functions/track-visit/index.ts`

- [ ] **Step 1: Create `supabase/functions/_shared/rules.ts`**

Copy the compliance engine from `lib/compliance/rules.ts` but without the `@/lib/types` import — inline the types:

```typescript
export interface ComplianceInput {
  headline: string; description: string; cta_text: string; business_name: string
  benefits: string[]; risk_category: string; show_privacy_link: boolean
  show_contact_info: boolean; technical?: { https: boolean; viewport: boolean; no_popup: boolean }
}
export interface CheckResult {
  key: string; category: string; state: 'pass' | 'warn' | 'fail' | 'neut'; label: string; fix?: string
}
export interface ComplianceResult { score: number; checks: CheckResult[] }

const MISLEAD_PATTERNS = [
  /รับประกัน.*(100|หาย|ผล)/,
  /รวย|รายได้.*(แสน|ล้าน)/,
  /กำไร.*\d+\s*%/,
  /คลิกเดียว|ฟรีตลอด|ไม่มีความเสี่ยง|การันตี/,
]
// ... (same logic as lib/compliance/rules.ts — copy the full runCompliance function body)
export function runCompliance(input: ComplianceInput): ComplianceResult {
  // identical implementation as lib/compliance/rules.ts
}
```

- [ ] **Step 2: Create `supabase/functions/compliance-check/index.ts`**

```typescript
import { createClient } from 'jsr:@supabase/supabase-js@2'
import { runCompliance } from '../_shared/rules.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type' } })

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) return new Response('Unauthorized', { status: 401 })

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: authHeader } } }
  )

  const { page_id } = await req.json()

  const { data: page, error } = await supabase
    .from('landing_pages')
    .select('*')
    .eq('id', page_id)
    .single()

  if (error || !page) return new Response('Not found', { status: 404 })

  const { data: { user } } = await supabase.auth.getUser()

  const result = runCompliance({
    headline: page.headline ?? '',
    description: page.description ?? '',
    cta_text: page.cta_text ?? '',
    business_name: page.business_name ?? '',
    benefits: page.benefits ?? [],
    risk_category: page.risk_category ?? 'none',
    show_privacy_link: page.show_privacy_link ?? true,
    show_contact_info: page.show_contact_info ?? true,
  })

  await supabase.from('compliance_checks').insert({
    page_id,
    owner_id: user?.id,
    score: result.score,
    results: result.checks,
  })

  await supabase.from('landing_pages').update({ compliance_score: result.score }).eq('id', page_id)

  return new Response(JSON.stringify(result), {
    headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
  })
})
```

- [ ] **Step 3: Create `supabase/functions/track-visit/index.ts`**

```typescript
import { createClient } from 'jsr:@supabase/supabase-js@2'

const BOT_PATTERNS = [
  'facebookexternalhit', 'meta-externalagent', 'Googlebot', 'AdsBot-Google',
  'bingbot', 'python-requests', 'axios', 'curl', 'HeadlessChrome', 'PhantomJS',
  'puppeteer', 'playwright', 'selenium',
]

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type' } })

  const adminClient = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  )

  const { slug, source } = await req.json()
  const ua = req.headers.get('user-agent') ?? ''
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0] ?? ''

  const { data: page } = await adminClient
    .from('landing_pages')
    .select('id, owner_id')
    .eq('slug', slug)
    .eq('status', 'active')
    .single()

  if (!page) return new Response(JSON.stringify({ ok: false }), { status: 404, headers: { 'Content-Type': 'application/json' } })

  const lowerUa = ua.toLowerCase()
  const matchedBot = BOT_PATTERNS.find(b => lowerUa.includes(b.toLowerCase()))
  const isBot = !!matchedBot || /bot|crawler|spider/i.test(ua) || ua.length < 20

  const device = /mobile|android|iphone|ipad/i.test(ua)
    ? 'Mobile'
    : /tablet/i.test(ua)
    ? 'Tablet'
    : 'Desktop'

  await adminClient.from('visits').insert({
    page_id: page.id,
    owner_id: page.owner_id,
    ip_address: ip || null,
    user_agent: ua,
    kind: isBot ? 'bot' : 'human',
    bot_name: matchedBot ?? null,
    source: source ?? null,
    device,
  })

  return new Response(JSON.stringify({ ok: true, is_bot: isBot, device }), {
    headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
  })
})
```

- [ ] **Step 4: Create `supabase/functions/capi-event/index.ts`**

```typescript
import { createClient } from 'jsr:@supabase/supabase-js@2'

async function sha256(value: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(value)
  const hash = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type' } })

  const adminClient = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  )

  const body = await req.json()
  const { page_id, event_name, event_id, user_data = {}, custom_data, event_source_url } = body

  const { data: pixelRows } = await adminClient
    .from('pixels')
    .select('id, pixel_id')
    .eq('page_id', page_id)
    .eq('is_active', true)

  if (!pixelRows?.length) return new Response(JSON.stringify({ ok: false, reason: 'no pixel' }), { status: 404 })

  const results = []
  for (const pixelRow of pixelRows) {
    const { data: secret } = await adminClient
      .from('pixel_secrets')
      .select('capi_token, test_event_code')
      .eq('pixel_id', pixelRow.id)
      .maybeSingle()

    if (!secret?.capi_token) continue

    const hashedUserData: Record<string, string | undefined> = {}
    if (user_data.email) hashedUserData.em = await sha256(user_data.email.trim().toLowerCase())
    if (user_data.phone) hashedUserData.ph = await sha256(user_data.phone.replace(/\D/g, ''))
    if (user_data.firstName) hashedUserData.fn = await sha256(user_data.firstName.trim().toLowerCase())
    if (user_data.lastName) hashedUserData.ln = await sha256(user_data.lastName.trim().toLowerCase())
    if (user_data.city) hashedUserData.ct = await sha256(user_data.city.trim().toLowerCase())
    if (user_data.state) hashedUserData.st = await sha256(user_data.state.trim().toLowerCase())
    if (user_data.zip) hashedUserData.zp = await sha256(user_data.zip.trim())
    if (user_data.client_ip_address) hashedUserData.client_ip_address = user_data.client_ip_address
    if (user_data.client_user_agent) hashedUserData.client_user_agent = user_data.client_user_agent
    if (user_data.fbc) hashedUserData.fbc = user_data.fbc
    if (user_data.fbp) hashedUserData.fbp = user_data.fbp

    const payload: Record<string, unknown> = {
      data: [{
        event_name,
        event_time: Math.floor(Date.now() / 1000),
        event_id,
        event_source_url,
        user_data: hashedUserData,
        custom_data,
      }],
    }
    if (secret.test_event_code) payload.test_event_code = secret.test_event_code

    const url = `https://graph.facebook.com/v19.0/${pixelRow.pixel_id}/events?access_token=${secret.capi_token}`
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    results.push({ pixel_id: pixelRow.pixel_id, status: res.status })
  }

  return new Response(JSON.stringify({ ok: true, results }), {
    headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
  })
})
```

---

## Task 16: Deploy Edge Functions

**Files:** No code changes — deployment step

- [ ] **Step 1: Deploy all three edge functions**

Use the MCP tool `mcp__supabase__deploy_edge_function` or `mcp__claude_ai_Supabase__deploy_edge_function` to deploy each function:
- `compliance-check`
- `capi-event`
- `track-visit`

Or use Supabase CLI:
```bash
npx supabase functions deploy compliance-check
npx supabase functions deploy capi-event
npx supabase functions deploy track-visit
```

---

## Task 17: Verify the Build

**Files:** No code changes

- [ ] **Step 1: Run `pnpm build` and confirm no blocking errors**

```bash
cd f:\0P\landing && pnpm build
```

Expected: build completes (TypeScript errors are suppressed via `ignoreBuildErrors: true` in `next.config.mjs`). Note any import errors and fix them.

- [ ] **Step 2: Run dev server and smoke-test auth flow**

```bash
pnpm dev
```

1. Visit `http://localhost:3000` — should redirect to `/login`
2. Log in with a Supabase user — should redirect to `/`
3. Confirm library page loads (empty or with real pages)
4. Create a new page — should insert row in Supabase
5. Toggle a page status — should update DB
6. Visit `/[slug]` for an active page — should render the published landing page

---

## Self-Review Checklist

**Spec coverage:**
- [x] DB migration (Task 1)
- [x] Auth middleware (Task 4)
- [x] Login page (Task 5)
- [x] Replace mock data — `app/page.tsx`, `app/pages/[id]/page.tsx` (Task 10)
- [x] Server actions: `pages.ts`, `pixels.ts`, `images.ts` (Tasks 6–8)
- [x] Pixel parser utility (Task 3)
- [x] Compliance rule engine (Task 9)
- [x] LibraryPage UI wiring (Task 11)
- [x] PageDetail all tabs (Task 12)
- [x] Published landing page route (Task 13)
- [x] 3 UI bug fixes (Task 14)
- [x] Edge functions: compliance-check, capi-event, track-visit (Task 15)
- [x] Deploy edge functions (Task 16)
- [x] Build verification (Task 17)
- [x] `rowToLandingPage` mapper for snake_case ↔ camelCase (Task 2)

**Type consistency:**
- `rowToLandingPage` defined in Task 2, imported in Tasks 10 and 13 — consistent
- `PixelRow` defined in Task 2, used in Tasks 10 and 12 — consistent
- `ComplianceInput` / `CheckResult` / `ComplianceResult` defined in Task 2, used in Task 9 — consistent
- `onBlocksChange(blocks, immediate)` — defined in Task 12, wired in layout builder Task 12 Step 2
- `LibraryPage` now accepts `initialPages` — server component in Task 10 passes it

**Missing items:**
- `lib/supabase/admin.ts` already exists (confirmed in codebase scan)
- `.env.local` already has real credentials
- `PublishedLandingPage` already has `pb-24` on the container — Task 14 Step 1 is verify-only
