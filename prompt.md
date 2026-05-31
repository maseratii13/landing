# AI Agent Prompt — Continue Building the Landing Page System

> **How to use:**
> 1. Open the `landing` folder 
> 2. Paste this entire file into the AI chat (or use "Add to context")
> 3. Say: **"Read this prompt and implement everything marked TODO. Do not stop to ask questions."**

---

## What already exists (do NOT rewrite these)

This project was scaffolded by v0. The following is already done and working:

**Framework & tooling**
- Next.js 15 (App Router) + TypeScript + TailwindCSS + shadcn/uimp
- `@dnd-kit/core` + `@dnd-kit/sortable` installed
- `pnpm-lock.yaml` — use `pnpm` as the package manager

**UI components already built** (in `components/`)
- `library-page.tsx` — card grid (คลังลิงค์) with QR, stats, compliance badge, toggle, ⋯ menu
- `landing-page-card.tsx` — individual page card
- `page-detail.tsx` — detail view shell with sidebar + 7 tabs
- `layout-builder.tsx` — drag-and-drop builder (3 panels: palette / canvas / inspector)
- `published-landing-page.tsx` — published mobile landing page with 3 themes (gold/platinum/rose)
- `compliance-badge.tsx`, `score-ring.tsx`, `stat-card.tsx`, `icons.tsx`

**App routes already wired**
- `app/page.tsx` → Library page
- `app/pages/[id]/page.tsx` → Page detail
- `app/preview/page.tsx` → Landing page preview

**Types already defined** (`lib/types.ts`)
- `LandingPage`, `Block`, `BlockType` (18 types), `ComplianceCheck`, `Visitor`
- `BLOCK_CATEGORIES`, `BLOCK_LABELS` — the 18 block types are named:
  `hero`, `subheading`, `text`, `benefits`, `stats`, `image`, `video`, `gallery`, `divider`,
  `contact-buttons`, `single-button`, `call-button`, `social-icons`,
  `trust-review`, `customer-review`, `partner-logos`, `faq`, `countdown`

**Mock data** (`lib/mock-data.ts`) — 4 sample pages with Thai names, compliance scores, themes

---

## What needs to be done (implement all of these)

### 1. Install missing dependencies

```bash
pnpm add @supabase/supabase-js @supabase/ssr qrcode.react framer-motion
pnpm add -D @types/node
```

---

### 2. Environment variables

Create `.env.local` (add to `.gitignore`):
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

---

### 3. Supabase client setup

**`lib/supabase/client.ts`** — browser client
```typescript
import { createBrowserClient } from '@supabase/ssr'
export const createClient = () =>
  createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
```

**`lib/supabase/server.ts`** — server client for Server Components / Actions
```typescript
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
export const createClient = async () => {
  const cookieStore = await cookies()
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll(),
        setAll: (c) => c.forEach(({ name, value, options }) => cookieStore.set(name, value, options)) } }
  )
}
```

**`lib/supabase/admin.ts`** — service role client (server only)
```typescript
import { createClient } from '@supabase/supabase-js'
export const adminClient = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)
```

---

### 4. Database migration

Run this SQL in Supabase → SQL Editor (Dashboard → SQL Editor → New query):

```sql
-- Extensions
create extension if not exists "uuid-ossp";

-- Enums
create type if not exists page_status as enum ('draft', 'active', 'paused');
create type if not exists risk_category as enum ('none', 'health', 'finance', 'beauty', 'gambling');
create type if not exists visit_kind as enum ('human', 'bot');
create type if not exists page_theme as enum ('gold', 'platinum', 'rose');

-- landing_pages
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

-- pixels (capi_token kept in separate table)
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

-- pixel_secrets — NO public read policy
create table if not exists pixel_secrets (
  pixel_id        uuid primary key references pixels(id) on delete cascade,
  owner_id        uuid not null references auth.users(id) on delete cascade,
  capi_token      text default '',
  test_event_code text default ''
);

-- visits
create table if not exists visits (
  id          uuid primary key default uuid_generate_v4(),
  page_id     uuid not null references landing_pages(id) on delete cascade,
  owner_id    uuid not null references auth.users(id) on delete cascade,
  ip_address  inet, user_agent text,
  kind        visit_kind not null default 'human',
  bot_name    text, source text, device text,
  created_at  timestamptz not null default now()
);

-- clicks
create table if not exists clicks (
  id          uuid primary key default uuid_generate_v4(),
  page_id     uuid not null references landing_pages(id) on delete cascade,
  owner_id    uuid not null references auth.users(id) on delete cascade,
  target      text, ip_address inet,
  created_at  timestamptz not null default now()
);

-- compliance_checks
create table if not exists compliance_checks (
  id        uuid primary key default uuid_generate_v4(),
  page_id   uuid not null references landing_pages(id) on delete cascade,
  owner_id  uuid not null references auth.users(id) on delete cascade,
  score     int not null default 0,
  results   jsonb not null default '{}',
  created_at timestamptz not null default now()
);

-- updated_at trigger
create or replace function set_updated_at()
returns trigger as $$ begin new.updated_at = now(); return new; end; $$ language plpgsql;
create trigger trg_lp_updated before update on landing_pages
  for each row execute function set_updated_at();

-- Row Level Security
alter table landing_pages     enable row level security;
alter table pixels             enable row level security;
alter table pixel_secrets      enable row level security;
alter table visits             enable row level security;
alter table clicks             enable row level security;
alter table compliance_checks  enable row level security;

-- Policies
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

-- Storage bucket
insert into storage.buckets (id, name, public)
values ('landing-images', 'landing-images', true) on conflict (id) do nothing;
create policy "public read images"  on storage.objects for select using (bucket_id = 'landing-images');
create policy "owner upload images" on storage.objects for insert
  with check (bucket_id = 'landing-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "owner delete images" on storage.objects for delete
  using (bucket_id = 'landing-images' and (storage.foldername(name))[1] = auth.uid()::text);
```

---

### 5. Auth middleware

**`middleware.ts`** (project root):
```typescript
// Protect all routes except /login and /[slug] (public landing pages)
// /[slug] pages that are NOT 'pages' or known dashboard routes are public
// Use @supabase/ssr to refresh the session on every request
// Redirect unauthenticated users from / and /pages/* to /login
// Redirect authenticated users away from /login to /
```

---

### 6. Login page (`app/login/page.tsx`)

- Clean centered layout, logo mark, "LP Manager" title, Thai subtitle "จัดการหน้าแลนดิ้งเพจ"
- Email + password inputs (shadcn `<Input>`)
- "เข้าสู่ระบบ" submit button
- Call `supabase.auth.signInWithPassword()` on submit
- Show Thai error messages on failure
- Redirect to `/` on success
- Link: "ยังไม่มีบัญชี? สมัครสมาชิก" → `/register`

---

### 7. Replace mock data with real Supabase queries

**Replace** all imports of `mockLandingPages` / `mockComplianceChecks` / `mockVisitors` with real Supabase queries.

**`app/page.tsx`** (Library) — Server Component:
```typescript
// const supabase = await createClient()  (server)
// const { data: pages } = await supabase
//   .from('landing_pages')
//   .select('*')
//   .order('updated_at', { ascending: false })
// Pass to <LibraryPage pages={pages ?? []} />
```

**`app/pages/[id]/page.tsx`** (Detail) — Server Component:
```typescript
// Fetch landing_pages by id (owner check via RLS)
// Fetch pixels for this page
// 404 if not found
// Pass to <PageDetail page={page} pixels={pixels} />
```

---

### 8. Server Actions (`actions/`)

Create `actions/pages.ts`:
```typescript
'use server'
// createPage(data: Partial<LandingPage>): creates row, returns new page
// updatePage(id: string, data: Partial<LandingPage>): update, return updated
// deletePage(id: string): delete, redirect to /
// duplicatePage(id: string): clone with name += ' (สำเนา)', slug += '-copy-{timestamp}'
// toggleStatus(id: string): flip active ↔ paused, return new status
// updateBlocks(id: string, blocks: Block[]): update blocks jsonb only (called from layout builder)
// updateTheme(id: string, theme: string): update theme field
```

Create `actions/pixels.ts`:
```typescript
'use server'
// savePixel(pageId, rawCode, pixelId, events[]): upsert pixel row
// saveCapiToken(pixelId, token, testCode): upsert pixel_secrets row
// deletePixel(pixelId): delete pixel + secret (cascade)
```

Create `actions/images.ts`:
```typescript
'use server'
// uploadImage(pageId: string, formData: FormData): Promise<string>
//   - validate file type (jpg/png/webp/gif) and size (max 5MB)
//   - path: {owner_id}/{pageId}/{uuid}.{ext}
//   - upload to 'landing-images' bucket
//   - return public URL
// deleteImage(path: string): remove from storage
```

---

### 9. Connect UI components to Server Actions

Update these components to call real actions instead of console.log or TODO stubs:

**`components/library-page.tsx`**
- "สร้างหน้าใหม่" button → opens a `<Dialog>` with a form (name + slug), calls `createPage()`, revalidates
- Toggle switch → calls `toggleStatus(id)` optimistically
- ⋯ menu: duplicate calls `duplicatePage()`, delete calls `deletePage()` with a confirm dialog
- Copy-link button → `navigator.clipboard.writeText(siteUrl + '/' + slug)`
- Card click → `router.push('/pages/' + id)`
- QR code: replace placeholder with `<QRCodeCanvas value={url} size={80} />` from `qrcode.react`
- QR download button: get canvas element, call `canvas.toDataURL('image/png')`, trigger download

**`components/page-detail.tsx`** — wire each tab:

**Content & Links tab** (create if missing, or update existing):
- Form fields: ชื่อธุรกิจ, headline, description, CTA select, benefits (3 inputs), LINE URL, Telegram URL, toggles for privacy/contact
- `onChange` debounce 500ms → `updatePage(id, { field: value })`
- "บันทึกแล้ว" flash on save

**Pixel & CAPI tab**:
- Textarea onInput → run `parsePixelCode(raw)` → display detected Pixel ID + events badge
- "บันทึก Pixel" button → calls `savePixel()`
- CAPI token input + test code → "บันทึก CAPI" calls `saveCapiToken()`

**Layout Builder tab**:
- On block reorder → call `updateBlocks(id, blocks)` (debounced 500ms)
- On block add/delete → call `updateBlocks(id, blocks)` immediately

**Preview & Theme tab**:
- Theme switcher buttons (ทอง / แพลตตินัม / Rose Gold) → call `updateTheme(id, theme)` + re-render preview

**Images tab**:
- Drop zone → call `uploadImage(pageId, formData)`, show progress, refresh image grid
- Delete button → call `deleteImage(path)`, refresh grid

---

### 10. Compliance checker — wire to real logic

**`lib/compliance/rules.ts`** — create this file:
```typescript
// Implement the rule engine (runs client-side and in Edge Function)
// Input: ComplianceInput { headline, description, cta_text, business_name,
//         benefits, risk_category, show_privacy_link, show_contact_info, technical? }
// Returns: { score: number, checks: CheckResult[] }
//
// 10 checks across 4 categories.
// [Meta Policy]
//   mislead   — regex: /รับประกัน.*(100|หาย|ผล)/, /รวย|รายได้.*(แสน|ล้าน)/,
//               /กำไร.*\d+\s*%/, /คลิกเดียว|ฟรีตลอด|ไม่มีความเสี่ยง|การันตี/
//               pass if none match, fail if any match
//   privacy   — show_privacy_link === true → pass, false → warn
//   cta       — cta_text.length > 0 → pass, else fail
// [Technical]
//   https     — technical?.https ?? true → pass
//   viewport  — technical?.viewport ?? true → pass
//   no_popup  — technical?.no_popup ?? true → pass
// [High-Risk]
//   disclaimer — risk_category === 'none' → pass
//                health:  /ปรึกษาแพทย์|ผลลัพธ์อาจแตกต่าง/i in description → pass, else warn
//                finance: /ความเสี่ยง|ผลตอบแทนในอดีต/i → pass, else warn
//                beauty:  /ผลลัพธ์อาจแตกต่าง/i → pass, else warn
//                gambling: always warn (needs special Meta permission)
// [Content]
//   benefit     — benefits.length >= 2 → pass | 1 → warn | 0 → fail
//   contact     — show_contact_info && business_name.length > 0 → pass, else warn
//   consistency — headline.length >= 5 && description.length >= 15 → pass, else warn
//
// Score = round((pass + warn*0.5) / total_checked * 100)
// Each CheckResult: { key, category, state: 'pass'|'warn'|'fail'|'neut', label: string (Thai), fix?: string (Thai) }
```

**In Compliance tab component**: call `runCompliance(pageData)` on load and whenever form fields change. Also have a "ตรวจสอบอีกครั้ง" button that calls the Supabase Edge Function (see step 11) and saves the result.

---

### 11. Supabase Edge Functions

Create `supabase/functions/` directory with these 3 functions:

**`supabase/functions/compliance-check/index.ts`**
```typescript
// POST { page_id } with Bearer JWT
// 1. Create Supabase client from JWT (user auth)
// 2. Fetch landing page (RLS ensures ownership)
// 3. Run compliance rule engine (import from _shared/rules.ts)
// 4. Optionally fetch real page to check HTTPS/viewport:
//    const url = `${Deno.env.get('SITE_URL')}/${page.slug}`
//    fetch url, check response headers and HTML
// 5. Insert into compliance_checks
// 6. Update landing_pages.compliance_score
// 7. Return { score, checks }
```

**`supabase/functions/capi-event/index.ts`**
```typescript
// POST { page_id, event_name, event_id?, user_data?, custom_data?, event_source_url? }
// No JWT — uses service role
// 1. Fetch pixels + pixel_secrets JOIN for this page (service role bypasses RLS)
// 2. Hash user_data fields with SHA-256:
//    - email: trim().toLowerCase() then hash
//    - phone: strip non-digits then hash
//    - firstName, lastName, city, state, zip: trim().toLowerCase() then hash
//    - IP address + user-agent: send PLAIN (not hashed — Meta requirement)
//    - fbc, fbp cookies: send plain
// 3. Build Meta CAPI payload with event deduplication event_id
// 4. POST to https://graph.facebook.com/v19.0/{pixel_id}/events?access_token={token}
// 5. Return { ok: true, results: [...] }
```

**`supabase/functions/track-visit/index.ts`**
```typescript
// POST { slug, source? }
// No JWT — uses service role
// 1. Lookup page by slug (active only)
// 2. Detect bot from User-Agent:
//    known bots: facebookexternalhit, meta-externalagent, Googlebot, AdsBot-Google,
//    bingbot, python-requests, axios, curl, HeadlessChrome, PhantomJS, puppeteer,
//    playwright, selenium, bot/crawler/spider (generic)
//    heuristic: UA length < 20 → suspected bot
// 3. Detect device: Mobile / Tablet / Desktop from UA
// 4. Insert into visits (kind: 'human' | 'bot', bot_name if known)
// 5. Return { ok: true, is_bot, device }
```

---

### 12. Published Landing Page — SSR route

**`app/[slug]/page.tsx`** — create this route:
```typescript
// This is a Server Component
// 1. Use Supabase server client (no auth needed — public read policy covers active pages)
// 2. Query landing_pages where slug = params.slug AND status = 'active'
// 3. If not found: notFound()
// 4. Query pixels where page_id = page.id AND is_active = true
//    Select ONLY: pixel_id, raw_code (NOT capi_token — that's in pixel_secrets, server-only)
// 5. Return page + pixelCodes (array of raw_code strings)
```

**Render `published-landing-page.tsx`**:
- Pass `page` (with blocks array) and `pixelCodes`
- Inject pixel codes via `<Script>` tags in `<head>` (use `next/script` with `strategy="afterInteractive"`)
- On client mount: fire and forget call to track-visit Edge Function:
  ```typescript
  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/track-visit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug: page.slug, source: new URLSearchParams(location.search).get('utm_source') })
    }).catch(() => {})
  }, [])
  ```

---

### 13. Fix 3 small UI issues found during review

1. **Landing page — sticky bottom bar overlaps content**
   In `published-landing-page.tsx`: add `pb-24` (96px) to the main scrollable container so the sticky bottom bar doesn't cover the last button.

2. **Animation block — add gradient mesh animation**
   When a block has `type === 'image'` and `content.image_url` is empty, render this instead of a plain dark box:
   ```tsx
   <div className="relative overflow-hidden" style={{ aspectRatio: wide ? '16/7' : '1/1' }}>
     {/* 3 blurred orbs that animate with CSS keyframes */}
     <div className="absolute rounded-full blur-[40px] opacity-55 mix-blend-screen animate-[float_9s_ease-in-out_infinite]"
          style={{ width:180, height:180, background:'var(--acc)', top:-20, left:-10 }} />
     <div className="absolute rounded-full blur-[40px] opacity-55 mix-blend-screen animate-[float_9s_ease-in-out_infinite_-4s]"
          style={{ width:190, height:190, background:'var(--glow-b)', bottom:-25, right:-15 }} />
     <div className="absolute rounded-full blur-[40px] opacity-55 mix-blend-screen animate-[float_9s_ease-in-out_infinite_-8s]"
          style={{ width:130, height:130, background:'var(--acc-deep)', top:'42%', left:'45%' }} />
     {/* shimmer sweep */}
     <div className="absolute inset-y-0 w-1/2 -skew-x-12 animate-[shimmer_5s_ease-in-out_infinite]"
          style={{ background:'linear-gradient(100deg,transparent,color-mix(in srgb,var(--acc) 22%,transparent),transparent)' }} />
     <span className="relative font-serif italic text-sm" style={{ color:'rgba(255,255,255,.55)' }}>
       รูป / Animation
     </span>
   </div>
   ```
   Add to `globals.css` or Tailwind config:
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

3. **Theme switcher overflow**
   In the theme switcher component: add `overflow-hidden` and `whitespace-nowrap` to the button label span, or change the container to `flex gap-2` with `min-w-0` on each button.

---

### 14. Add Pixel parser utility

Add to `lib/utils.ts`:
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

## Final checklist (verify before finishing)

- [ ] `pnpm build` completes with no TypeScript errors
- [ ] `/login` works — sign in with Supabase email/password
- [ ] `/` shows real pages from Supabase (falls back gracefully if DB is empty)
- [ ] Creating a new page inserts a row in Supabase
- [ ] Toggle active/paused updates DB immediately
- [ ] Layout builder saves block changes to `blocks` jsonb column
- [ ] Compliance checker runs and shows colored check items with Thai fix hints
- [ ] Pixel code paste detects ID + events
- [ ] Published page renders at `/[slug]` (set a page to active, visit the slug)
- [ ] Animation blocks show gradient mesh (not empty box)
- [ ] No TypeScript `any` warnings in strict mode
- [ ] All user-visible text is Thai (except: Pixel, CAPI, HTTPS, Conversion, QR)