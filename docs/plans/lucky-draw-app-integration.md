# Lucky Draw App Integration Plan

> **For Hermes:** Use test-driven-development for each implementation slice. Keep the target app's current Supabase/local-mock style; do not copy Prisma-dependent server actions directly.

**Goal:** Add the Lucky Draw app surface from LuckyDrawSystem into LiveEventOverlay in small, verifiable slices.

**Architecture:** Start with route-level integration in LiveEventOverlay's `src/app` tree, then add target-native data/API support. Source LuckyDrawSystem code is a reference for behavior and display concepts, but backend code must be adapted because LiveEventOverlay uses Supabase/service-role APIs and a local JSON/KV mock backend rather than Prisma.

**Tech Stack:** Next.js 16 App Router, React 19, Playwright route/render tests, Node test runner, LiveEventOverlay local mock backend/Supabase service client.

---

## Current integration decision

First slice is intentionally minimal:
- Add `/lucky-draw` public landing/display entry route.
- Add `/admin/lucky-draw` admin entry route.
- Make both routes visible and buildable.
- Do not yet add Prisma, framer-motion, Tailwind, or LuckyDrawSystem's full server-action stack.

Reason:
- LuckyDrawSystem's lucky draw module depends on Prisma models, Tailwind UI, display state tables, audit logs, media/theme tables, and extra packages absent from LiveEventOverlay.
- LiveEventOverlay needs target-native APIs and schema before full reveal/winner workflows are safe to port.

## Source files to use as reference later

LuckyDrawSystem routes:
- `/home/ubuntu/LuckyDrawSystem/app/admin/lucky-draw/page.tsx`
- `/home/ubuntu/LuckyDrawSystem/app/display/lucky-draw/[eventOrScreen]/page.tsx`
- `/home/ubuntu/LuckyDrawSystem/app/display/lucky-draw-all/[eventOrScreen]/page.tsx`
- `/home/ubuntu/LuckyDrawSystem/app/api/lucky-draw/reveal/route.ts`
- `/home/ubuntu/LuckyDrawSystem/app/api/display/[moduleType]/[eventOrScreen]/route.ts`

LuckyDrawSystem modules:
- `/home/ubuntu/LuckyDrawSystem/modules/lucky-draw/components/lucky-draw-display.tsx`
- `/home/ubuntu/LuckyDrawSystem/modules/lucky-draw/components/lucky-draw-display-content.tsx`
- `/home/ubuntu/LuckyDrawSystem/modules/lucky-draw/services/lucky-draw-service.ts`
- `/home/ubuntu/LuckyDrawSystem/modules/lucky-draw/commands/lucky-draw-commands.ts`
- `/home/ubuntu/LuckyDrawSystem/modules/shared/services/display-state-service.ts`
- `/home/ubuntu/LuckyDrawSystem/modules/shared/schemas/display.ts`
- `/home/ubuntu/LuckyDrawSystem/modules/shared/schemas/platform.ts`

## Task 1: Route contract test

**Objective:** Make the expected lucky draw app routes part of the existing polish route contract.

**Files:**
- Modify: `tests/e2e/support/route-discovery.ts`

**Steps:**
1. Add `/lucky-draw` and `/admin/lucky-draw` to `REQUIRED_PAGE_ROUTES`.
2. Run:
   - `npm run test:e2e -- --project=chromium --grep "route discovery includes every required page"`
3. Expected RED before pages exist:
   - failure showing missing lucky draw page routes.

## Task 2: Minimal public lucky draw route

**Objective:** Add a buildable public lucky draw entry page.

**Files:**
- Create: `src/app/lucky-draw/page.tsx`

**Acceptance criteria:**
- Route discovery includes `/lucky-draw`.
- Page has a visible `Lucky Draw` heading.
- Page links operators to `/admin/lucky-draw`.
- No external dependencies are introduced.

## Task 3: Minimal admin lucky draw route

**Objective:** Add a buildable admin lucky draw entry page that explains the integration state and next operational links.

**Files:**
- Create: `src/app/admin/lucky-draw/page.tsx`

**Acceptance criteria:**
- Route discovery includes `/admin/lucky-draw`.
- Page has a visible `Lucky Draw Control` heading.
- Page links back to `/admin` and `/lucky-draw`.
- No server actions or Prisma dependencies are introduced.

## Task 4: Validate and commit first slice

**Commands:**
- `npm run test:e2e -- --project=chromium --grep "route discovery includes every required page"`
- `npm run lint`
- `npm test -- --runInBand`
- `npm run type-check`
- `npm run build`
- `git status --short`
- `git add docs/plans/lucky-draw-app-integration.md tests/e2e/support/route-discovery.ts src/app/lucky-draw/page.tsx src/app/admin/lucky-draw/page.tsx`
- `git commit -m "feat: add lucky draw app entry routes"`

## Follow-up slices after this commit

1. Add target-native lucky draw types and schema migration:
   - `prize_categories`
   - `draw_sessions`
   - `winners`
   - `display_states`

2. Extend local mock backend:
   - Add lucky draw state to `data/local-db.json`.
   - Add table support in `src/lib/mock-backend.ts`.

3. Add admin/public lucky draw APIs:
   - `src/app/api/admin/events/[id]/lucky-draw/route.ts`
   - `src/app/api/admin/lucky-draw/reveal/route.ts`
   - `src/app/api/public/events/[id]/lucky-draw/display/route.ts`

4. Port display concepts from LuckyDrawSystem:
   - Start with CSS-only display cards in LiveEventOverlay style.
   - Add animation package only if needed after base behavior works.

5. Add admin controls:
   - Create prize category.
   - Create draw session.
   - Manual ticket reveal.
   - Undo last reveal.
   - Copy display URLs.

6. Defer:
   - Digital random/ticket pool.
   - Full winner correction/redraw UI.
   - Media/theme/special theme support.
   - Master display sync.
   - Auction integration.
