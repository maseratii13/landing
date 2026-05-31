# LP Manager — Supabase Integration Design

**Date:** 2026-05-31  
**Project:** F:/0P/landing  
**Status:** Approved

---

## Overview

Wire the existing Next.js 15 (App Router) landing-page-builder UI to a live Supabase backend. All UI components are already built; mock data must be replaced with real queries and mutations. The Supabase project (`agqlythcyfcqimpwyuzp`) is provisioned and credentials are in `.env.local`.

---

## What Is Already Done

- `lib/supabase/{client,server,admin}.ts` — correct SSR-aware implementations
- `.env.local` — credentials populated
- All npm dependencies installed (`@supabase/ssr`, `@supabase/supabase-js`, `qrcode.react`, `framer-motion`, `@types/node`)
- All UI components in `components/`
- `lib/types.ts` — core types

---

## Implementation Order

### 1. Database Migration

Run SQL in Supabase Dashboard → SQL Editor. Creates:
- `landing_pages`, `pixels`, `pixel_secrets`, `visits`, `clicks`, `compliance_checks` tables
- Enums: `page_status`, `risk_category`, `visit_kind`, `page_theme`
- RLS policies (owner CRUD + public read for active pages)
- Storage bucket `landing-images` with public read / owner write policies
- `updated_at` trigger on `landing_pages`

### 2. Auth Middleware (`middleware.ts`)

- Refresh Supabase session on every request via `@supabase/ssr`
- Protect `/` and `/pages/*` — redirect unauthenticated users to `/login`
- Redirect authenticated users away from `/login` to `/`
- Allow public access to `/[slug]` routes (published pages) and `/login`, `/register`

### 3. Login Page (`app/login/page.tsx`)

- Centered layout, "LP Manager" title, Thai subtitle
- `supabase.auth.signInWithPassword()` on submit
- Thai error messages
- Link to `/register`

### 4. Replace Mock Data with Real Queries

**`app/page.tsx`** — convert to Server Component, query `landing_pages` ordered by `updated_at DESC`.

**`app/pages/[id]/page.tsx`** — fetch page by id + pixels, 404 if not found, pass to `<PageDetail>`.

**Type mapping** — DB uses snake_case (`is_active`, `compliance_score`); `LandingPage` type uses camelCase. Map in the Server Component fetch helpers.

### 5. Server Actions (`actions/`)

**`actions/pages.ts`**
- `createPage` — insert row, return new page
- `updatePage` — update fields, return updated
- `deletePage` — delete + `redirect('/')`
- `duplicatePage` — clone with name suffix + new slug
- `toggleStatus` — flip `active ↔ paused`, return new status
- `updateBlocks` — update `blocks` jsonb only (called from layout builder)
- `updateTheme` — update `theme` field

**`actions/pixels.ts`**
- `savePixel` — upsert pixel row
- `saveCapiToken` — upsert `pixel_secrets` row
- `deletePixel` — delete pixel (cascade removes secret)

**`actions/images.ts`**
- `uploadImage` — validate type/size, upload to `landing-images/{owner_id}/{pageId}/{uuid}.ext`, return public URL
- `deleteImage` — remove from storage

### 6. Pixel Parser Utility (`lib/utils.ts`)

```ts
export function parsePixelCode(raw: string): { id: string | null; events: string[] }
```
Extracts `fbq('init', ...)` ID and all `fbq('track', ...)` event names via regex.

### 7. Compliance Rule Engine (`lib/compliance/rules.ts`)

10 checks across 4 categories. Input: `ComplianceInput` (page fields). Output: `{ score, checks: CheckResult[] }`.

Categories:
- **Meta Policy**: mislead regex, privacy link, CTA text
- **Technical**: HTTPS, viewport, no_popup
- **High-Risk**: disclaimer text by `risk_category`
- **Content**: benefit count, contact info, headline/description length

Score = `round((pass + warn×0.5) / total × 100)`. All labels and fix hints in Thai.

### 8. UI Wiring

**`components/library-page.tsx`**
- "สร้างหน้าใหม่" → Dialog with name+slug form → `createPage()`
- Toggle → `toggleStatus()` optimistically
- ⋯ menu: duplicate / delete (confirm dialog)
- Copy-link → `navigator.clipboard`
- QR → `<QRCodeCanvas>` with download handler
- Card click → `router.push`

**`components/page-detail.tsx`** — wire all 7 tabs:
- **Content & Links**: debounced `updatePage()` on every field change
- **Pixel & CAPI**: `parsePixelCode()` live preview + `savePixel()` / `saveCapiToken()`
- **Layout Builder**: `updateBlocks()` debounced 500ms on reorder, immediate on add/delete
- **Preview & Theme**: `updateTheme()` + re-render preview
- **Images**: drop zone → `uploadImage()`, delete → `deleteImage()`

### 9. Supabase Edge Functions (`supabase/functions/`)

**`compliance-check/index.ts`** — POST `{page_id}` with Bearer JWT, run rule engine, save result, update score.

**`capi-event/index.ts`** — POST visit event, hash PII with SHA-256 (email, phone, name fields), forward to Meta Graph API v19.0.

**`track-visit/index.ts`** — POST `{slug}`, detect bot from UA (known list + length heuristic), detect device, insert into `visits`.

Shared rule engine extracted to `supabase/functions/_shared/rules.ts`.

### 10. Published Landing Page (`app/[slug]/page.tsx`)

- Server Component, public (no auth)
- Query `landing_pages` where `slug = params.slug AND status = 'active'`; `notFound()` if missing
- Fetch active pixels (only `pixel_id`, `raw_code` — never `capi_token`)
- Inject pixel `<Script>` tags via `next/script` with `strategy="afterInteractive"`
- Client-side `useEffect` → fire-and-forget POST to `track-visit` Edge Function

### 11. UI Bug Fixes (3 items)

1. **Sticky bar overlap** — add `pb-24` to main scrollable container in `published-landing-page.tsx`
2. **Animation block** — render gradient mesh (3 animated orbs + shimmer sweep) when `type === 'image'` and `content.image_url` is empty; add `@keyframes float` and `@keyframes shimmer` to `globals.css`
3. **Theme switcher overflow** — add `overflow-hidden whitespace-nowrap` to button label spans, or `flex gap-2 min-w-0` on container

---

## Data Shape Notes

The DB schema uses snake_case; the existing `LandingPage` type uses camelCase. Server-side fetch helpers will map between them. The `isActive` field maps to `status === 'active'`. The DB stores `risk_category` but the type uses `businessCategory` — actions will rename on insert/select.

---

## Out of Scope

- Register page (`/register`) — linked from login but not specified; create a stub
- Analytics charts (visits/clicks) — tabs exist but data binding deferred to after DB is live
- Multi-pixel per page — schema supports it but UI shows one pixel
