# HeyCutu — Phase 1 Audit (read-only)

**Repo:** https://github.com/parthpratik18/HeyCutu (cloned, branch `main` @ `76bf80f`)
**Live:** https://heycutu-app.vercel.app/
**Supabase project ref:** `cactocxhfkmvdgurodxa` (from `supabase/config.toml`)
**Audited:** 30 Nov 2026
**Status:** No application code changed. This document is the only file added.

---

## 0. Verification evidence

| Check | Result |
|---|---|
| `npm install` + `npm run build` on `main` | ✅ Passes — `index.html` 0.98 kB, CSS 35.15 kB, JS 470.79 kB (133.75 kB gzip) |
| Production dependencies `npm audit --omit=dev` | ✅ 0 vulnerabilities |
| All dependencies `npm audit` | ⚠️ 2 vulnerabilities (1 moderate, 1 high) — `esbuild`/`vite` **dev-server only**; fix requires Vite 7/8 |
| Tests | ❌ None (`package.json` has `dev`, `build`, `preview` only — no test, lint or typecheck) |
| Lint / formatting | ❌ None configured |
| TypeScript | ❌ None |
| Backup taken before any work | ✅ `C:\Users\parth\AppData\Local\Temp\opencode\heycutu-backup\heycutu-all-branches.bundle` (all 22 refs) + `heycutu-working-tree.zip` |
| Remote branches | 20 + `main`; only **one** contains genuinely unmerged work (see §11) |
| Production URLs checked | `robots.txt`, `sitemap.xml`, `ads.txt`, `/premium-wishes/` all return the **SPA HTML shell**, not real files/routes (explained in §6) |

---

## 1. Architecture

```
index.html                  single SPA shell (one title + one description for all routes)
src/main.jsx                React root
src/app.jsx                 72 KB — ALL pages, router, header/footer, premium CSS (in a JS string)
src/CoupleGame.jsx          17.6 KB — all 4 games, catalog of questions, room state
src/FestivalPages.jsx       9 KB — festival hub, Christmas scene, festival admin
src/PageMusic.jsx           4 KB — Web Audio oscillator "ambient" music
src/App.css                 36 KB — one global stylesheet, CSS appended per feature
src/lib/supabase.js         Supabase client + env check
public/valentines-week-2027 standalone static HTML page (own fonts, own CSS, no React)
supabase/migrations/        20 SQL migrations
supabase/functions/         only premium-wish-mailer (gift-store is MISSING — see §6-P0-1)
vercel.json                 catch-all rewrite → /index.html
.github/workflows/build.yml npm install + build on PR/push
```

**Stack:** React 18.3, Vite 5.4, plain CSS, Supabase (Postgres + Auth + Storage + Edge Functions), Vercel.

**Routing:** hand-rolled. `go()` uses `history.pushState` + a synthetic `popstate`; `App()` maps `location.pathname` to a component in one long ternary chain. No React Router.
**State:** local `useState` + `localStorage` for game rooms. No server cache, no global store.
**Real-time:** polling every 3.5 s (`get_game_room`). Supabase Realtime is not used.

### Structural observations
- `app.jsx` holds marketing pages, checkout, tracking, recipient page, admin, store and a 12 KB CSS template literal. This is the main maintainability blocker.
- `app.jsx` contains a **dead** `gameQuestions` object (6/6/6/6 questions) that nothing reads. The real questions live in `CoupleGame.jsx`.
- `CoupleGame.jsx` contains a **dead** `mazeMap` 9×9 grid that nothing reads — the heart "maze" is a preference quiz (§3.4).
- `.page-music` CSS is defined **twice** in `App.css` (second block overrides the first).
- `package-lock.json` was not committed; `npm install` generated it during this audit.

---

## 2. Page-by-page inventory

Legend: ✅ working · 🟡 partial · ❌ broken · ⛔ not implemented · 🔧 works but needs improvement

| Route | Component | Status | What actually works | Gaps / defects |
|---|---|---|---|---|
| `/` | `Home` | 🔧 | Hero, animated couple art, rotating quotes, 3 game cards, wish band, gift links, closing CTA | Shows only `games.slice(0,3)` → **4th game never visible on home**; no OG image; music needs a tap |
| `/games` | `Games` | ✅ | All 4 game cards, privacy notice | — |
| `/games/love-match` | `CoupleGame` | ✅ | 10 questions, private answers, invite link, score /10 | No rematch; questions duplicated in dead code; room expiry not surfaced |
| `/games/loyalty-test` | `CoupleGame` | ✅ | 5 questions, alternating setter/guesser rounds, cumulative score | Copy is fine; no round timer; no "play again" |
| `/games/truth-or-dare` | `CoupleGame` | 🟡 | 5 truths, 8 dares, 2-name wheel, turn pass, skip | Wheel is a CSS disc with 2 names — not a real spinner; outcome is `Math.random()` on the client; no sound |
| `/games/this-or-that` | `CoupleGame` | 🟡 | 8 preference questions, both players answer, match /8 | **Not a maze.** `mazeMap` is unused. No movement, obstacles, levels or heart destination |
| `/games/how-well` | alias | ⛔ | Maps to `truth-or-dare` | Legacy slug; appears in sitemap; stored as `how-well` in DB; misleading |
| `/premium-wishes/` | — | ⛔ | — | **No landing page exists**; route falls to 404. Nav never links it |
| `/premium-wishes/checkout` | `PremiumWishCheckout` | 🔧 | Birthday/anniversary selector, ₹50/₹70, image upload, UPI intent link, order create, UTR submit, tracking link | No package comparison page; no rate limit/CAPTCHA; UTR not unique; recovery relies on the customer saving the link; no email on order creation (only on branch) |
| `/premium-order` | `PremiumWishTracking` | ✅ | Token-based status via Edge Function, 4-step progress, open-wish link when approved | No expiry explanation; no contact/support path |
| `/premium-wish` | `PremiumWishPage` | 🔧 | Occasion title, message, photo (7-day signed URL), sender sign-off | No theme/music choice; data lives only on the order row; no permanent "saved wish" artefact |
| `/premium-admin` | `PremiumWishAdmin` | 🔧 | Login, list, approving/rejecting, UTR, image preview, open wish, resend email | No search/filter/date/occasion filter, no notes UI (column exists), no revenue, no email log, no activity log |
| `/admin` | `GiftAdmin` | 🔧 | Gift CRUD, image upload, featured/active, festival on/off | Duplicate admin #1; depends on missing `gift-store` function; no stats |
| `/gift-admin` | `GiftAdmin` | 🔧 | Same component | Duplicate admin #2; also the password-reset return target |
| `/festival-admin` | `GiftAdmin` | 🔧 | Same component | Duplicate admin #3; `FestivalAdmin` component is exported but never routed |
| `/birthday-wishes` | `Wish` | 🟡 | Name, sender, role, age, auto-generated message, shareable URL, copy link | **No custom message field** — message is picked from 4 templates by a hash; no photo, themes, cake/candle, confetti or music |
| `/anniversary-wishes` | `Wish` | 🟡 | Same, with anniversary number + suffix logic | No timeline, memories, photos or themes |
| `/festival-wishes` | `FestivalHub` | ✅ | DB-driven cards, enabled filter, fallback card | Only Christmas content exists |
| `/festivals/christmas` | `ChristmasExperience` | ✅ | Snow, aurora, village, moon, gift reveal, URL personalisation | Snow animates before "Start the magic"; no other festival; `enabled` check is DB-only |
| `/gift-ideas` | `GiftStore` | 🟡 | Product grid, featured badge, price formatting, share | **Buy Now depends on the missing `gift-store` function**; share copies the store URL, not the product; no search/filter/category |
| `/gift-ideas/birthday` | `Gifts` | ✅ | Static curated gift ideas + FAQ | Not DB-driven |
| `/gift-ideas-for-boyfriend` | `Gifts` | ✅ | Same | Not DB-driven |
| `/gift-ideas-for-girlfriend` | `Gifts` | ✅ | Same | Not DB-driven |
| `/about` | `Info` | ✅ | Brand story | Thin; branch has a much stronger version |
| `/privacy` | `Info privacy` | 🟡 | Sections on games/names/cookies | **On `main` it literally says "starter policy … Update it to match the live product before launch"** — not launch-ready, not AdSense-ready |
| `/reset-password` | `PasswordReset` | ✅ | Supabase recovery flow | — |
| `/valentines-week-2027/` | static HTML | ✅ | Countdown, 8 meme days, meme maker, status check | Separate codebase inside `public/`; not linked from the SPA router; no shared design system |
| anything else | 404 | ✅ | Friendly 404 + home button | — |

**Live (branch only):** `/guides/` + 5 long-form articles (communication, budget dates, thoughtful gifts, digital boundaries, repair after disagreement), real `robots.txt`/`sitemap.xml`, per-page `noindex` on private routes.

---

## 3. Game content inventory (what the code actually contains)

> Note: the brief's wording differs from the shipped questions. Below is the **shipped** text from `CoupleGame.jsx`. I have not changed it.

### 3.1 Love Match — 10 questions, 4 options each
1. Your perfect date? — Cosy night · Spontaneous adventure · Handmade surprise · Favourite food + film
2. After a hard day? — Listen · Make me laugh · Hug me · Give me space
3. Dream memory? — Sunrise trip · Cosy home · Road trip · Tiny celebrations
4. Romantic detail? — Remember details · Unexpected texts · Everyday help · A knowing look
5. Free evening? — Cook together · Long drive · Play games · Dress up
6. Couple superpower? — Laugh together · Understand silently · Adventure · Feel safe
7. A disagreement? — Talk now · Take a breather · Compromise · Reassure me
8. Best gift? — Handwritten note · Experience · Handmade item · Photo memory
9. Ideal weekend? — Explore · Stay in · Meet friends · Mix of all
10. Love means… — Trust · Quality time · Thoughtfulness · Growing together

### 3.2 Loyalty Test — 5 questions, 4 options each
1. An old crush texts. Best response? — Tell my partner · Ignore it · Set a boundary · Depends on context
2. At a party I feel left out. You… — Check in · Introduce me · Stay close · Ask what helps
3. Someone flirts with you. You… — Set a boundary · Mention partner · Change subject · Be direct
4. We disagree. You… — Listen calmly · Compromise · Take a break · Remember we are a team
5. Trust comes from… — Honesty · Consistency · Boundaries · All three

### 3.3 Truth or Dare — 5 truths + 8 dares
**Truths:** First impression of me? · What little thing I do makes you smile? · Which memory would you relive? · What should we try together? · When do you feel appreciated?
**Dares:** Sing a song chorus · Send a voice note with three compliments · Do a dramatic movie proposal · Share a silly 15-second dance · Tell a funny memory · Give me a cute nickname · Draw me in 30 seconds · Plan a surprise date

### 3.4 Find the Way to Their Heart — 8 preference questions, 2 options each
1. Perfect date? — Coffee and talks · Surprise adventure
2. They prefer… — Handwritten note · Useful gift
3. Free evening? — Movie night · Explore the city
4. Comfort treat? — Sweet · Spicy
5. Dream getaway? — Beach · Mountains
6. Apology? — Honest words · Changed actions
7. Feel loved through… — Quality time · Thoughtful gestures
8. Weekend? — Rest at home · Go explore

**Scoring:** `main` compares the two answer maps server-side and returns matches. Loyalty rounds aggregate 5 points per round. Maze requires both players to finish 8 choices. Expiry is 7 days (`expires_at`).

---

## 4. Admin functionality inventory (as built today)

| Area | `/admin` (`GiftAdmin`) | `/premium-admin` |
|---|---|---|
| Auth | Supabase email/password + `app_metadata.role === 'admin'` | Same |
| Password reset | ✅ built-in (`/reset-password`) | ❌ |
| Overview metrics | ❌ | ❌ |
| Orders | — | list, UTR, package, message, image, approve, reject, open wish, resend email |
| Search / filter / date / occasion | ❌ | ❌ |
| Internal notes | ❌ | column exists, no UI |
| Gift products | create, edit, delete, image upload, featured, active | ❌ |
| Affiliate destination | save via `gift-store` function (`set-destination`) | ❌ |
| Festival pages | on/off toggle only | ❌ |
| Wish templates | ❌ | ❌ |
| Game/question management | ❌ | ❌ |
| Customers | ❌ | ❌ |
| Email templates / delivery log | ❌ | resend only |
| Media library | gift images only | — |
| Activity log | ❌ | ❌ |
| Settings / UPI config | ❌ (hard-coded `parth860001@oksbi` in JS) | ❌ |
| Roles beyond `admin` | ❌ | ❌ |

There are **three admin routes rendering two different admin experiences**, exactly as described in the brief.

---

## 5. Supabase inventory

### 5.1 Tables
| Table | Purpose | RLS |
|---|---|---|
| `public.game_sessions` | rooms, questions, answers, `game_state`, `turn_role`, `last_prompt`, `loyalty_result`, `expires_at` | ✅ enabled; `anon/authenticated` revoked; access only via SECURITY DEFINER RPCs |
| `public.game_invites` | hashed invite tokens | ✅ same |
| `public.gift_products` | catalog | ✅ public read `is_active`; admin CRUD |
| `private.gift_product_destinations` | affiliate URLs | ✅ `private` schema; service_role only |
| `public.festival_pages` | festival config | ✅ public read enabled; admin update |
| `public.premium_wish_orders` | orders, UTR, image path, tokens, status, occasion | ✅ anon insert constrained; **no anon select**; admin select/update |
| `public.premium_wish_cleanup_guard` | cleanup token hash | branch only |

### 5.2 Functions (RPC)
`create_game_session`, `join_game_session`, `submit_game_answers`, `get_game_status`, `get_game_room`, `submit_game_action` — all `SECURITY DEFINER`, `revoke all from public`, `grant execute to anon, authenticated`.
`gift_destination_get`, `gift_destination_list`, `gift_destination_set` — service_role only.

### 5.3 Edge Functions
| Function | Actions | State |
|---|---|---|
| `premium-wish-mailer` | `admin-list`, `submit-reference`, `status`, `fetch`, `approved` | ✅ source present; uses service role + Resend; manual payment only |
| `gift-store` | `?id=` redirect, `admin-list`, `set-destination` | ❌ **source is not in the repository and never has been** (no commit touches `supabase/functions/gift-store`) |

### 5.4 Storage
| Bucket | Public | Policy |
|---|---|---|
| `premium-wish-uploads` | No | anon insert into `pending/<uuid>/…`; admin select |
| `gift-images` | Yes | public read; admin write/update/delete |

### 5.5 Migrations
20 files, from `202610210001` to `20261129153000`. `SUPABASE_MIGRATIONS.md` says production deploy is **intentionally paused** until migration history is reconciled, and the GitHub Actions migration workflow is disabled on purpose.

---

## 6. Issues and security concerns

### P0 — fix before new features
1. **`gift-store` Edge Function is missing from source.** `GiftStore` Buy Now and `GiftAdmin` load/save all call `/functions/v1/gift-store`. If it is deployed, it was deployed out-of-band and cannot be reviewed, versioned or redeployed. If it is not deployed, **Buy Now and Gift Store admin are broken in production**.
2. **`robots.txt` and `sitemap.xml` are in the repo root, so they are never built or served.** Vite only copies `public/`. Live `/robots.txt` and `/sitemap.xml` return the SPA shell. Both files also contain `https://YOUR-DOMAIN`.
3. **Privacy page on `main` is placeholder text** ("starter policy … update before launch", "add a monitored contact email"). AdSense will reject this.
4. **No `ads.txt`, no AdSense script, no ad units, no consent banner, no cookie/ads disclosure.** The site is not monetisable as-is.
5. **No security headers** in `vercel.json`: no CSP, `X-Frame-Options`/`frame-ancestors`, `Referrer-Policy`, `Permissions-Policy`, HSTS. Admin pages can be framed.

### P1 — data, money, abuse
6. **Anon order spam.** `premium_wish_orders` allows unlimited anon INSERT with no rate limit/CAPTCHA → DB bloat and Resend quota burn.
7. **Storage abuse.** Any anon can upload 5 MB files into *any* `pending/<uuid>/` folder; nothing validates that the folder is their order. On `main` there is no cleanup job, so files persist forever.
8. **UTR is not unique.** The same transaction reference can be attached to multiple orders; only human review catches it.
9. **No audit trail** of admin approvals/rejections; `admin_note` is never written.
10. **Two write paths for orders** — direct table `update` from the browser *and* Edge Function actions. Divergent logic, no single source of truth.
11. **Premium wish data is not durable.** Recipient content lives only on the order row; deleting the row destroys the gift. The branch adds a 7-day deletion cron, which **directly conflicts with your "permanently save approved wish pages" goal**.

### P2 — correctness / UX
12. `gameQuestions` in `app.jsx` is dead code and out of sync with `CoupleGame.jsx`.
13. `mazeMap` is dead code; the "maze" is a quiz.
14. Home hides the 4th game (`slice(0,3)`).
15. `/games/how-well` is a legacy alias and is listed in the sitemap.
16. Game pages share the generic title `Play Together | HeyCutu` — `titles` only covers `/games`, not `/games/:slug`.
17. Truth-or-Dare outcome is decided client-side (`Math.random`); no server authority, no wheel sound.
18. Music is **oscillator-synthesised** (as you suspected) — not an audio asset. It also keeps playing on admin pages.
19. `PageMusic` renders on `/admin` and `/premium-admin`; marketing header/footer also render on `/admin`.
20. No error boundary: one render error blanks the whole SPA.
21. No loading skeletons on public pages; several pages show raw "Loading…" text.
22. No retry/backoff on failed RPCs; polling every 3.5 s can stack requests on flaky networks.
23. `.env.example` contains literal `\n` instead of newlines.

### P3 — quality / accessibility / performance
24. Body text is 9–13 px in many places; **inputs are 11–13 px**, which triggers iOS auto-zoom on focus.
25. Many 10 px muted labels (`#806f80` on `#fffaf8`) are near the AA contrast limit; needs a measured audit.
26. No `:focus-visible` styles for buttons/links; icon-only buttons (quote next, gift close) lack labels.
27. No `aria-live` for scores, turn changes or UTR submission results.
28. Single 471 KB JS bundle, no code splitting; premium/admin/games could be lazy routes.
29. Google Fonts loaded via `@import` inside CSS (render-blocking); `index.html` preconnects for fonts the main app does not use.
30. No favicon, no `og:image`, no Twitter card, no JSON-LD, no manifest.
31. No tests / lint / typecheck in CI; only a build.
32. `npm audit` dev findings (esbuild/vite) — upgrade Vite when convenient.
33. Three CSS sources of truth (`App.css`, `premiumCss` string, festival CSS) → drift and duplicated `.page-music` rules.

---

## 7. Missing features vs. the brief

| Brief item | Status |
|---|---|
| Unified admin dashboard | ⛔ (3 routes, 2 experiences) |
| Dashboard revenue/pending metrics | ⛔ |
| Wish template manager | ⛔ (no table, no UI) |
| Game/question management | ⛔ (questions hard-coded in JS) |
| Truth/dare prompt management | ⛔ |
| Customer management | ⛔ (no customer table) |
| Email templates + delivery log + retry | 🟡 (resend only, no log) |
| Media library | ⛔ |
| Settings (UPI, email, site) | ⛔ (UPI hard-coded) |
| Admin roles / activity log | ⛔ |
| Real maze with movement, obstacles, heart goal | ⛔ |
| Rematch / replay | ⛔ |
| Room recovery UI, reconnection states, expiry screens | 🟡 (polling + localStorage only) |
| Birthday/anniversary themes, photos, cake/candles, confetti, music | 🟡 (basic query-string page) |
| Anniversary timeline / memories | ⛔ |
| Festival framework beyond Christmas | 🟡 (DB table exists, one experience) |
| `/premium-wishes/` package landing page | ⛔ |
| Permanent saved wish pages | ⛔ |
| Real licensed music system (birthday/anniversary/Christmas themes, volume, persistence) | ⛔ (synth only) |
| Gift search / filters / categories / affiliate click tracking | ⛔ |
| AdSense readiness (ads.txt, CMP, policy, contact, terms, ad slots) | ⛔ on `main`; ~60% on the branch |
| Per-page SSR/OG metadata | ⛔ (single `index.html`) |

---

## 8. Recommended premium design direction

**Positioning:** "a quiet, expensive-feeling love studio" — not a cartoon game portal. Warm paper, ink, one confident accent, generous whitespace, editorial serif headlines, calm motion.

**Design tokens**
- Ink `#2E1F2E`, plum `#4A2C46`, rose `#D94F8A`, blush `#FCE8F0`, cream `#FFFAF6`, sage `#8FA98F`, gold `#C9A227`.
- Neutrals for text: two only (`#5F4E5C` body, `#8A7A87` meta) — both must pass 4.5:1 on cream.
- Type: display `Fraunces` or keep `Playfair Display` 500; UI `Inter` or `DM Sans`. Scale 12/14/16/20/26/34/48/64. **Body minimum 16 px, inputs 16 px.**
- Spacing 4/8/12/16/24/32/48/64/96. Radius 12/18/24/full. Shadows: one soft ambient + one hairline border.
- Motion: 180 ms micro, 320 ms reveals, `prefers-reduced-motion` respected (already present).

**Component system to extract:** Button (primary/soft/ghost/danger), Field, Card, Badge, Modal, Toast, Tabs, EmptyState, Skeleton, ErrorState, PageHeader, StatCard, DataTable, FilterBar, Stepper, MusicDock.

**Per-area direction**
- **Home:** full-bleed hero with real illustrated couple art, one primary CTA, 4 games, social proof, "gift of the week", testimonial strip.
- **Games:** one focused question per screen (the branch already prototypes this), progress rail, tactile answer cards, result card with shareable score image.
- **Wishes:** full-screen theatrical reveal — envelope → letter, theme tokens, optional music, photo frame, confetti on open, "make your own" CTA.
- **Premium:** 3-step checkout with package comparison, order summary, copyable UPI block, QR code, explicit "manually verified" note, persistent tracking.
- **Admin:** one shell, left rail, top search, stat cards, tables with bulk actions, right-side detail drawer, activity feed. Light mode only, dense but calm.
- **Festivals:** a reusable "scene" contract (art, palette, audio, copy slots) so Christmas/New Year/Valentine's/Raksha Bandhan are data, not code.

**Accessibility targets:** WCAG 2.2 AA, visible focus rings, 44 px touch targets, labelled icon buttons, `aria-live` for async results, 16 px inputs.

---

## 9. Prioritised roadmap

### Phase 0 — Stabilise (1–2 days, low risk)
1. **Merge `feature/adsense-production-readiness` first** (see §11). It is 14 commits ahead of `main`, 0 behind, builds cleanly, and adds real `public/robots.txt` + `public/sitemap.xml`, 5 original guides, honest privacy/about copy, `noindex` on private routes, and a better Love Match UX.
2. Before merging: the branch's cleanup cron calls `cleanup-expired`, which **does not exist** in the Edge Function, and `cron.schedule` needs `pg_cron`. Either implement the action or drop the migration.
3. Recover or rewrite `supabase/functions/gift-store`; commit it. Until then treat Buy Now as unverified.
4. Add security headers in `vercel.json`.
5. Add an error boundary + a `NotFound` that sets `noindex`.

### Phase 1 — Money path (3–5 days)
6. `/premium-wishes/` package landing page.
7. Checkout hardening: rate limit, duplicate-UTR check, order email on create, package comparison, QR + copy UPI, resumable order lookup by order code + email.
8. Admin: search/filter/date/occasion, notes, approve/reject with confirmation, audit log table, revenue from approved only.

### Phase 2 — AdSense (2–3 days, after Phase 0)
9. `ads.txt`, AdSense script behind consent, 2–3 reserved ad slots (never inside game controls).
10. Google-certified CMP + cookie banner; update privacy policy with ads/cookies/third parties and a **real contact email**.
11. Terms, Contact, refund/cancellation policy for paid wishes.
12. **Move to a custom domain** — ⏸ **deferred by owner (30 Nov).** Proceed on `heycutu-app.vercel.app`; expect AdSense review to be rejected until a domain is added. All other preparation still proceeds.
13. Submit sitemap in Search Console; add JSON-LD (Organization, WebSite, Article, FAQ).

### Phase 3 — Content & design system (1 week)
14. Extract tokens + components; delete `premiumCss` string in favour of CSS modules or one theme layer.
15. Redesign Home, Games index, Wishes, Gift Store to the premium direction.
16. Split bundle: lazy-load games, premium, admin; self-host fonts; add favicon/OG image.

### Phase 4 — Games (1 week)
17. Real maze: grid state, keyboard/swipe controls, obstacles, 3 levels, heart goal, server-validated moves, paired reveal.
18. Rematch/replay, expiry screen, reconnection banner, Supabase Realtime instead of 3.5 s polling.
19. Move questions + truths/dares into DB tables with an admin editor (Phase 6 admin).

### Phase 5 — Creative experiences (1 week)
20. Wish engine: themes, photos, cake/candles, confetti, timeline, music selection. **Retention: 7-day delete of order + image, per owner decision — no permanent archive, so no long-lived artifact storage is built.**
21. Festival framework: scene schema + 3 new festivals; Valentine's 2027 already exists as static HTML — fold it into the same system.

### Phase 6 — Unified admin (1–2 weeks)
22. Replace `/admin`, `/gift-admin`, `/festival-admin`, `/premium-admin` with one shell: Overview, Orders, Wishes, Games, Gifts, Festivals, Customers, Emails, Media, Settings, Activity.
23. New tables: `admin_activity_log`, `wish_templates`, `game_questions`, `truth_dare_prompts`, `customers` (view), `email_events`, `media_assets`, `site_settings`, `affiliate_clicks`. All with RLS + admin-only policies.

### Phase 7 — Audio (2–3 days)
24. Replace `PageMusic` synth with licensed/original tracks: `romantic`, `birthday`, `anniversary`, `christmas`; HTMLAudio + crossfade, persists across route changes, volume slider, mute, respects autoplay rules.

### Phase 8 — Verification (3–4 days)
25. Playwright smoke suite: all routes, two-browser game flows, checkout→UTR→approve→wish, RLS negative tests, mobile viewports, Lighthouse + axe.
26. Preview deploy → your sign-off → production.

---

## 10. Database queries to run (Supabase SQL Editor)

Read-only checks first — paste the results back and I can confirm the live schema matches the repo.

```sql
-- 1. Migration history (must be reconciled before enabling Supabase deploys)
select version, name
from supabase_migrations.schema_migrations
order by version;

-- 2. Tables + RLS status
select n.nspname as schema, c.relname as table, c.relrowsecurity as rls
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname in ('public','private') and c.relkind = 'r'
order by 1,2;

-- 3. Policies
select schemaname, tablename, policyname, cmd, roles
from pg_policies
order by schemaname, tablename, policyname;

-- 4. RPCs
select routine_name, security_type
from information_schema.routines
where routine_schema = 'public'
order by routine_name;

-- 5. Storage buckets
select id, public, file_size_limit, allowed_mime_types
from storage.buckets order by id;

-- 6. Volume / money snapshot
select status, count(*) as orders, coalesce(sum(amount),0) as inr
from public.premium_wish_orders group by status order by status;

select count(*) as premium_orders,
       count(*) filter (where status='approved') as approved,
       count(*) filter (where utr is not null) as utr_submitted
from public.premium_wish_orders;

-- 7. Duplicate UTR check (should be empty)
select utr, count(*) from public.premium_wish_orders
where utr is not null group by utr having count(*) > 1;

-- 8. Orphan / unlinked uploads (rows with image but no order)
select id, order_code, status, image_path
from public.premium_wish_orders
where image_path is not null and status = 'awaiting_payment'
order by created_at;

-- 9. Gift catalog health
select count(*) total,
       count(*) filter (where is_active) active,
       count(*) filter (where is_featured) featured
from public.gift_products;

-- 10. Extensions available (for the cleanup cron question)
select extname, extversion from pg_extension order by extname;
-- if pg_cron exists:
-- select jobid, schedule, jobname, active from cron.job order by jobid;
```

---

## 11. Git state and branches

- `main` @ `76bf80f` — clean, build passes.
- **`feature/adsense-production-readiness`** — 14 commits ahead, **0 behind**, builds cleanly (496 kB JS, 143 kB gzip). Adds: real `public/robots.txt` + `public/sitemap.xml`, `src/Guides.jsx` (5 original long-form articles), honest About/Privacy copy, runtime `noindex` for `/admin`, `/gift-admin`, `/festival-admin`, `/premium-*`, `/reset-password`, per-page SEO descriptions, one-question-at-a-time Love Match UX, and two cleanup migrations. **This is the only branch with genuinely new content.**
- All other branches (19) differ from `main` only by **deletions** — they are older snapshots already squash-merged into `main`. `fix/premium-wish-admin-occasion-music` has zero content difference. They can be archived/deleted after your approval.
- `Backup` branch is 24 commits behind `main`; it is not a real backup. Use the bundle in §0.

**Known defects in the AdSense branch to fix at merge time:** `order-created` action is called by `app.jsx` but not implemented in `premium-wish-mailer`; the cron calls `cleanup-expired` which is also not implemented; `cron.schedule` requires `pg_cron`; the 7-day deletion contradicts "permanently save approved wishes"; the privacy policy still needs a monitored contact email.

---

## 12. Approval gates

Per your brief, I have **not** changed, committed, merged or pushed anything. To proceed I need:

1. Approval to **merge `feature/adsense-production-readiness` into `main` first** (with the 4 branch fixes above).
2. A decision on premium wish retention: **7-day delete** vs **permanent save** (your brief asks for permanent).
3. The **support/contact email** to publish (required for AdSense and the privacy policy).
4. Whether you own / can buy a **custom domain** (strongly recommended before AdSense submission).
5. Confirmation that pushing to `main` is allowed after each phase, or that I should open PRs instead.

### Decisions received (30 Nov 2026)

| # | Gate | Decision |
|---|---|---|
| 1 | Merge `feature/adsense-production-readiness` | ✅ Approved in principle — goes through PR + preview + sign-off |
| 2 | Premium wish retention | **7-day delete, including approved orders.** Supersedes the brief's "permanent saved wish" requirement. |
| 3 | Support/contact email | ⛔ **Still missing.** `parthpratik18` is a handle, not an address. Blocks final privacy copy and AdSense contact page. |
| 4 | Custom domain | ⏸ **Deferred — staying on `heycutu-app.vercel.app`.** |
| 5 | Delivery workflow | **PR → Vercel preview → owner sign-off → merge to `main`.** No direct pushes. |

**Consequence of decision 2:** a paid ₹50/₹70 wish page is deleted 7 days after submission, together with its uploaded image, and the emailed access link stops working. This must be disclosed at checkout, in the approval email, and in the privacy policy. The branch's privacy text already documents this correctly ("requests awaiting payment, under review, approved or rejected, are scheduled for deletion seven days after submission") — so the copy and the policy agree, but there is **no legal cover for it unless the checkout says so in plain language before payment**.

**Consequence of decision 4:** AdSense approval on a `*.vercel.app` subdomain is routinely rejected. Complete all preparation (ads.txt, CMP, policy, terms, contact, ad slots) so the application is a one-step action once a domain exists, but do not expect acceptance while on `vercel.app`.

---

## 13. Live environment verification (30 Nov 2026)

Read-only SQL audit executed against the live project `cactocxhfkmvdgurodxa`. 24 queries, 0 failures.

### Confirmed
| Check | Result |
|---|---|
| Live schema vs repo | ✅ Matches — all 6 expected tables present, all 6 specifically checked columns present |
| RPC names | ✅ Match expected list |
| Storage visibility | ✅ `premium-wish-uploads` private, `gift-images` public |
| RLS | ✅ Enabled on expected tables |
| `pg_cron` | ✅ Installed and configured |
| Approved orders | 2 |
| Approved order value | ₹100 |
| Duplicate UTRs | None reported |

### Explicitly NOT verified (per the auditor's own caveat)
- **Bank settlement.** ₹100 is a database aggregate over `status = 'approved'`, not confirmed bank receipt. UTR authenticity and settlement were not checked against statements. Admin approval is manual by design (`premium-wish-mailer` README: *"Payment is not automatically verified"*), so "approved" means "an admin believed it", not "money arrived".
- **Full RPC bodies / indirect access paths.** Only `prosecdef` was read, not function source. A `SECURITY DEFINER` function with a missing ownership check would not have been caught.
- **EXECUTE grants.** Who can call each RPC beyond the expected `anon, authenticated` was not itemised.
- **Application-level workflows.** No admin/customer journey was exercised.
- **Extra public tables.** Whether any table exists beyond the six was not itemised in the summary.
- **Migration history list.** Still outstanding — see §13.1.

### 13.1 What this changes

**Positive**
- The repo is an accurate description of the live database. Migration drift is low. That de-risks every later phase.
- `pg_cron` exists, so the AdSense branch's cleanup migration *would schedule* successfully.
- Data volume is tiny (2 approved orders), so restructuring orders/tables carries minimal data-loss risk — provided the pre-work bundle in §0 is retained.

**Still blocking**
- `pg_cron` being installed does **not** make the branch's cleanup safe: the cron calls a `cleanup-expired` action that does not exist in `premium-wish-mailer`. It will schedule, then fail on every run. Must implement the action or drop the migration before merge (§11).
- 2 orders at ₹100 total implies **both approved orders are ₹50 "basic"** — the ₹70 image-upload path, which is the riskiest code (private bucket, signed URLs, `image_path`), has **not been proven in production**. Treat it as unvalidated, not working.
- Migration history is still the gate on enabling Supabase GitHub deploys.
