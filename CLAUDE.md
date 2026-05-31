# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
pnpm install        # install dependencies
pnpm dev            # dev server at http://localhost:3000
pnpm build          # production build (TypeScript errors are suppressed — see next.config.mjs)
pnpm lint           # ESLint
pnpm test           # Vitest (watch)
pnpm test:run       # Vitest (single run, CI)
```

Verify changes with `pnpm test:run` or the dev server.

## Architecture

Next.js 15 App Router project. All data is mock — no backend connected yet.

**Routes**
- `/` → `LibraryPage` — grid of landing page cards
- `/pages/[id]` → `PageDetail` — tabs: Layout Builder, Compliance, Analytics, Settings, Preview
- `/preview` → `PublishedLandingPage` — public-facing landing page (3 themes: gold / platinum / rose)

**Data flow**
All data comes from `lib/mock-data.ts`. When Supabase is wired up, replace calls there with queries to the `lp-system` Supabase project (has existing schema migrations + Edge Functions: `compliance-check`, `capi-event`, `track-visit`).

**Core types** (`lib/types.ts`)
- `LandingPage` — the top-level entity with `blocks: Block[]`, theme, compliance score, pixel/CAPI settings
- `Block` — `{ id, type: BlockType, content: Record<string, unknown>, order }` — 18 block types defined in `BLOCK_CATEGORIES` / `BLOCK_LABELS`
- `ComplianceCheck` — four categories: `meta-policy`, `technical`, `high-risk`, `content`
- `BusinessCategory` — `general | health | finance | beauty | gambling` (affects compliance rules)

**Drag-and-drop builder** (`components/layout-builder.tsx`)
Uses `@dnd-kit/core` + `@dnd-kit/sortable`. Blocks are reordered via DnD; block content is edited inline.

**UI components**
`components/ui/` contains the full shadcn/ui component set. `lib/utils.ts` exports `cn()` (clsx + tailwind-merge). Icons for LINE/Telegram live in `components/icons.tsx` (not lucide-react).

## Known issues / next steps

1. Telegram button in published landing page is hidden by sticky bottom bar — needs `padding-bottom` fix on the container.
2. Animation block renders as an empty box — should show gradient mesh + shimmer per theme color.
3. Theme switcher (top-right) has a text overflow issue — check width/overflow.
4. All 18 block types exist in `lib/types.ts` but not all have full render implementations — audit against `BLOCK_CATEGORIES`.
5. `next.config.mjs` sets `ignoreBuildErrors: true` — TypeScript errors will not fail the build.
