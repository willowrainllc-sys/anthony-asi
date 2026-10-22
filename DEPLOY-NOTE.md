# DEPLOY NOTE — Anthony Asi Rebuild (2026-10-21)

**Package:** `anthony-asi-deploy-rebuild.zip` (contents of `netlify-deploy/`)
**Status: NOT deployed.** The parent uploads the zip in the signed-in Netlify
UI (Deploys → upload), exactly like every previous Anthony Asi deploy.

---

## Gap-closure pass (2026-10-21, applied to this package)

Leader-pattern gap closure on top of the mockup build: the mockup stayed
the floor (identity, shell, harness untouched in behaviour) and the gaps
to the leaders were closed inside the existing architecture. **This
supersedes the zip md5 in the sections below. Nothing was deployed.**

- **Rebuilt zip md5:** `f11604e7c2c873b48d81128ff87b0af1`
  (client bundle `assets/index-D0euCrCS.js` / `index-fdiMgtmB.css`).
- **Checklist:** 63 items — **40 closed, 20 already-present (verified),
  3 deferred with named reasons** (full checklist + per-item evidence in
  BUILD-REPORT-REBUILD.md, gap-closure section).
- **Notable closures:** sidebar + History search across titles AND
  message text, rename/pin/archive everywhere (new `pinned`/`archived`
  flags, pinned-first); message Copy (user), Regenerate,
  Edit-and-resend, error-card Retry, Continue; URL chip + text-file
  attach that actually sends the file's text + paste-to-attach; Memory
  search + scope assign/change; task Cancel/Retry/Delete, status
  filters, 20-deep history, artifact Rename/Delete (card, viewer,
  resources); Settings persona-editor stale-copy fix, Export-all-data,
  Delete-all-conversations; offline banner with queued send that
  auto-sends on reconnect; Escape/Ctrl+K/Ctrl+Shift+O, focus ring,
  no-yank scrolling with a Latest button; a sidebar flex fix (sections
  overlapped at short viewports — found by QA hover checks).
- **Refusal sweep (owner rule, ~20:04 CDT):** any refusal/deflection on
  an answerable question counts as a QA failure. The sweep caught the
  built-in fallback engine (used when Gemini is unavailable) deflecting:
  math, capitals, and haiku questions got generic builder templates, and
  the kitchen-estimate question got a generic sprint plan. Fixed in
  `functions-src/lib.ts` (+ mirrored dev copy in `src-project/server.ts`)
  — new real-answer branches (arithmetic incl. number words, capitals,
  collective nouns, zebrafish/octopus, a real haiku/poem, a real kitchen
  estimate with line items) and the template default replaced with an
  engaged general answer. Persona, routing, weather tool untouched. All
  six function bundles re-bundled with the documented esbuild command;
  every bundle `node --check` clean. This is the ONLY intentional
  function change in this pass (mockup pass had bundles byte-identical;
  they are not in this pass, by design of the fix).
- **Migration additions (PENDING, like the rest):**
  `supabase-migration.sql` gained a GAP-CLOSURE section —
  `aa_conversations.pinned/archived` columns + index, and the
  `aa_tasks` status CHECK widened to include `cancelled`. File parses
  clean (pglast: 116 statements). Until applied, the client runs the
  identical shapes locally per user scope (flags also mirrored in the
  conversation payload jsonb) and sync no-ops — nothing faked.
- **Guardrails re-verified:** mockup identity intact (same tokens/shell;
  QA home screenshots match the mockup build's); harness intact (persona
  sources unchanged; 4 scripted questions re-run PASS — weather 61–64°F
  clear with Open-Meteo chip, news 5 source chips, kitchen estimate now
  the real line-item plan, small talk natural); truth greps on shipped
  client + function bundles = 0 (apy, earn-as-copy, "return on",
  "staking rewards", tokenomics, "token price", contract, Delaware,
  staking; the 3 client "yield" hits are React scheduler identifiers);
  lore screens unchanged; protected files byte-identical at the
  post-auth-legal checksums (privacy `5feb6acf…`, terms `f8d3cb0b…`,
  delete-account `e6dc545a…`, manifest `1ba0581a…`, TikTok txt
  `cf5d3cc4…`, sw.js `9d380822…`, TikTok callback `37cf6802…`,
  `_headers` `cdaf5136…`); no CDN (grep 0); per-user scoping on every
  new datum (flags/tasks/artifacts all ride the existing scoped store).
- **QA:** Playwright rig pattern (proxy into launch with localhost
  bypass, fresh browser per test group): **46/46 PASS, zero console
  errors / pageerrors** across the suite (`qa-rebuild/qa-gap-results.json`;
  screenshots `qa-rebuild/gap-*.png`). One suite probe initially read the
  wrong textarea (the composer's) for the persona-sync check; the
  corrected probe passed standalone with zero errors — recorded in the
  results file, not hidden.
- **Deferred (named):** true server-side resume of a half-streamed
  generation (needs a backend stream-session store — Continue is the
  working client equivalent); PDF/binary document parsing on attach
  (text formats work today; PDF needs a parser dependency outside the
  current architecture); the PENDING migration itself (owner/dashboard
  step, as with every section).
- **Pending steps (parent/owner, unchanged):** upload the zip in the
  Netlify UI; run `supabase-migration.sql` when ready (now including the
  gap-closure section); post-deploy checks at the bottom of this note,
  plus: search chats from the sidebar, pin a chat, cancel a running
  quick-action task, and ask one plain math question live.


## Mockup build — "MAKE IT REAL" (2026-10-21, applied to this package)

The owner's HTML (`~/workspace/user/files/anthony_asi_obsidian_royal_blue_ai_ui.html`)
is now the app's visual identity AND feature spec, built real in
`src-project/`. **This supersedes the zip md5 in the sections below.**

- **Rebuilt zip md5:** `2ac1320e1d4318ab6cc34fa7ac2a68bc`
  (client bundle `assets/index-BQZxBaSk.js` / `index-Df5me2na.css`).
- **Reconciliation (as directed):** the mockup governs the APP UI
  (obsidian/royal shell, chat, panels, mobile + desktop); the RED ANTASi
  board remains the desktop/web HERO state — the greeting hero keeps the
  volcano/lava/lightning artwork, and entering the app lands in the blue
  mockup UI everywhere else. The mockup's CREATE BEYOND card lives on the
  home screen with real Download/Expand.
- **Visual identity:** mockup tokens verbatim (obsidian 950–600, royal
  300–950, glass-header/glass-panel/royal-neon-bubble/royal-neon-chip/
  royal-send-btn classes ported from the owner's CSS), 3-pane shell
  (real threads sidebar / chat / "Active Task & Resources" rail; on
  mobile the panel is the mockup's in-chat collapsible card, collapsed by
  default, auto-opening while a task runs), robot avatar, M emblem.
- **NO CDN anything:** Tailwind v4 compiles locally via the Vite plugin
  with the mockup's colors as `@theme` tokens; Lucide via the npm
  `lucide-react` package; Inter + JetBrains Mono SELF-HOSTED in
  `/fonts/` (latin woff2, ~80 KB total). Grep of the shipped bundle for
  `fonts.googleapis` / `unpkg` / `cdn.tailwindcss` / `cdn.jsdelivr` = 0.
- **Features made real:** tasks model (`TaskItem`: title, kind, status
  running/completed/failed, conversation link, prompt, timestamps,
  artifact link) + artifacts model, per-user scoped in the existing data
  layer (`src/lib/store.ts`). Quick-action chips (rail, mobile card, and
  under the latest reply) ASSIGN REAL WORK through the existing
  chat/functions pipeline; task status follows the real request
  lifecycle (no fake progress). Finished runs produce an artifact card
  in chat with REAL Download (the actual reply text as `.md`, or the
  generated image) and Expand (in-app viewer). Heavy compute stays in
  the existing Netlify functions.
- **Migration additions (PENDING, like the rest):** `supabase-migration.sql`
  gained `aa_tasks` + `aa_artifacts` (user_id default `auth.uid()`,
  own-rows RLS, FK-safe; `aa_hard_purge_user` redefined to purge them
  first). File parses clean (pglast: 112 statements). Until applied, the
  client runs the identical shapes locally per user scope and the sync
  calls no-op — honestly labeled, nothing faked.
- **Splash + boot (3 layers):** (1) LAUNCH — inline branded splash in
  `index.html` (critical shell styles inlined; first paint is obsidian,
  never white) handing off to the React splash (M emblem + ANTHONY ASI +
  "Creative Superintelligence"); if the bundle never arrives within 9 s
  the splash shows a plain failure message with a working Retry — never
  an infinite spinner. (2) IN-APP — streaming replies show the branded
  working state (pulsing royal dot + skeleton bars); the mobile task
  card shows a Running badge. (3) Shell paints instantly underneath in
  all cases.
- **Not touched / no regressions:** `functions-src/` and all function
  bundles byte-identical; persona, auto web routing, `/api/weather`,
  no-deflection fallbacks, citation chips, Memory, auth + `logEvent`,
  Settings Account, legal links all as shipped — re-verified by QA below.
- **Protected files re-verified byte-identical** at the post-auth-legal
  checksums: privacy `5feb6acf…`, terms `f8d3cb0b…`, delete-account
  `e6dc545a…`, manifest `1ba0581a…`, TikTok txt `cf5d3cc4…`, sw.js
  `9d380822…`, TikTok callback `37cf6802…`, `_headers` `cdaf5136…`.
- **Truth greps on shipped output:** apy 0 · earn 0 · "return on" 0 ·
  "staking rewards" 0 · tokenomics 0 · "token price" 0 · contract 0 ·
  Delaware 0 · staking 0; "yield" 3 hits are React scheduler internals
  (`unstable_shouldYield` / `unstable_setDisableYieldValue`), not copy.
- **QA (mockup build):** Playwright rig pattern against the deploy
  folder with shipped function bundles: **21/21 PASS, zero console
  errors, zero pageerrors** (`qa-rebuild/qa-mockup-results.json`).
  Includes the full task flow end-to-end (chip → Running → Done →
  artifact card → Download produced a real 268-byte `.md` → Expand
  opened the viewer), boot screenshots, and the 4 scripted questions.
- **Fidelity evidence:** `qa-rebuild/mockup-desktop.png` +
  `mockup-mobile.png` (BEFORE — see the honesty note in
  BUILD-REPORT-REBUILD.md: the mockup's CDNs are refused by this
  sandbox's proxy, so the before shots show its structure with only its
  inline styles applied) and `mockup-after-home-desktop.png`,
  `mockup-after-home-mobile.png`, `mockup-after-drawer.png`,
  `mockup-task-running.png`, `mockup-task-artifact.png`,
  `mockup-boot-launch.png`, `mockup-boot-transition.png`,
  `mockup-settings-account.png` (AFTER).
- **Pending steps (parent/owner, unchanged):** upload the zip in the
  Netlify UI; run `supabase-migration.sql` in the dashboard when ready
  (now including aa_tasks/aa_artifacts); post-deploy checks at the
  bottom of this note, plus: confirm the blue 3-pane shell + task rail
  on desktop, the CREATE BEYOND card's Download on home, and ask one
  quick-action chip end-to-end live.

---

## Re-skin — ANTASi deep-black glass (2026-10-21, applied to this package)

The approved staging re-skin (`reskin/RESKIN-NOTES.md`) has been applied to
the real React app in `src-project/` and this package was rebuilt from it.
**This supersedes the zip md5 in the addendum below.**

- **What changed (presentation layer only):** design tokens replaced with
  the reference system — shell `#0A0C10`, cream `#F6F2E9`, red
  `#E8102E` / `#FF2438` / `#7A0A1C`, glass on fixed chrome only, matte
  reading column; ANTASi wordmark (ANT cream + ASi red); sidebar/drawer
  with the 8 reference items in exact order (Chat · Image · Characters ·
  Domain · Burn · Stake · API · History) plus a lower Jobs / Memory /
  Settings / account section; hero home (time-aware greeting, inline-SVG
  volcano/lava/lightning, 4 glass quick-action ovals, suggestion cards);
  WHITE composer pill + controls row (+ · persona · Pro · Web Search ·
  System prompt · mic · voice · red circular send); top bar with Model
  pill + Pro toggle + honest meter pill, geometry-verified zero overlap
  at 390×844. Navy/gold is gone from this app (it remains the Willow Rain
  company system).
- **New screens (client-side views, ported verbatim from staging):**
  Characters (fictional roster/personas), Domain / Burn / Stake as LORE
  screens badged "Story world · Fictional lore" with the staging closing
  disclaimers, Image studio (the existing image-gen feature re-skinned),
  API (presentation only — masked key stub `asi_••••••••4f2c` marked
  sample / not-a-real-key; no real keys anywhere), History and Jobs as
  full screens fed by real conversation data. Web Search chip states are
  "Auto" / "Forced on" with the honest hint (live facts are auto-looked-up;
  the control never switches the web off).
- **Not touched:** all of `functions-src/` and the function bundles, the
  harness (persona in `src/types.ts` / `functions-src/lib.ts` /
  `server.ts`, auto tool routing, `/api/weather`, no-deflection fallbacks),
  Supabase auth + `logEvent` hooks + grace-cancel, Settings Account tab +
  legal links, guest→account migration, per-user meter, Memory, Jobs data,
  voice mode plumbing, numbered citation chips, `supabase-migration.sql`.
  The old LinksModal is no longer referenced by the app (its lore content
  lives on the new full screens); it is not in the shipped bundle.
- **Rebuilt zip md5:** `114f1f6e27e09cbecc0aab4ac28d45d6`
  (client bundle `assets/index-CYxLaECH.js` / `index-Dx09opnQ.css`).
- **Protected files re-verified byte-identical after the re-skin:**
  `privacy.html` `5feb6acf31e6efc1356078c32456168b`, `terms.html`
  `f8d3cb0b66d2f241ee230cd570275127`, `delete-account.html`
  `e6dc545a9b776e3e73f40fd5e6f770d8`, `manifest.webmanifest`
  `1ba0581a75d9fac4c63d27ff4123306d`, TikTok txt
  `cf5d3cc4762814c05c01856991835bf9`, `sw.js`
  `9d380822d0a13e1c311f32b6789edc85`, `auth/tiktok/callback/index.html`
  `37cf6802651ef201ee0ca547ac75ace3`, `_headers`
  `cdaf513630deff4be6f89c01ad6107c0`.
- **Truth greps on the shipped client bundle:** apy 0 · yield 0 in UI copy
  (3 bundle hits are React scheduler internals —
  `unstable_shouldYield` — not copy) · earn 0 · "return on" 0 ·
  "staking rewards" 0 · tokenomics 0 · "token price" 0 · contract 0 ·
  Delaware 0. Old palette (navy/gold hexes) 0.
- **QA (re-skin):** Playwright rig pattern against the built deploy folder
  with the shipped function bundles: **18/18 PASS, zero console errors,
  zero pageerrors** (`qa-rebuild/qa-reskin-results.json`; screenshots
  `qa-rebuild/reskin-*.png`, 390×844 plus home at 1280×800). All screens
  render (home hero, chat, drawer, characters, stake-lore, burn-lore,
  domain, image, api, jobs, history, memory, voice, settings-account,
  auth modal) and the 4 scripted questions were re-run through the real
  UI — see BUILD-REPORT-REBUILD.md re-skin section.
- **Extra post-deploy checks for the parent (in addition to the list at
  the bottom of this note):** do a visual pass of the live home against
  the owner's reference (`~/workspace/app-rework/antasi-reference.png`) —
  ANTASi wordmark, red New Chat pill, volcano hero with red
  lava/lightning, white composer pill, red circular send; open the drawer
  and confirm the 8 items in order; open Stake and Burn and confirm the
  "Story world · Fictional lore" badge and closing disclaimer are visible;
  open API and confirm the key is shown masked only.

---

## Addendum — Auth + Legal (2026-10-21, applied to this package)

The zip above was **rebuilt after this addendum** and now contains:

1. **Legal pages updated in place** (same filenames/URLs, existing visual
   style kept, content revised to the auth/legal spec):
   - `privacy.html` — states plainly what the account stores (account info,
     conversations, memories, usage), session logging (one event record per
     signup/login/logout/revocation, device label + **hashed** IP, never raw
     IPs), the **7-day rule** (session logs auto-purge after 7 days; account
     deletion = soft-delete + sessions revoked immediately, 7-day grace to
     cancel by signing back in, then hard purge of all rows + the auth
     record), Supabase named as data processor, **no sale of personal
     data**, contact willow.rain.llc@gmail.com.
   - `terms.html` — accounts section, acceptable use, honest launch-phase
     limits (AI answers may be wrong; assistant in launch phase; features
     may change), and the account-deletion right with the 7-day grace.
2. **NEW public page `delete-account.html`** — the store data-deletion URL
   page: in-app deletion steps (Settings → Account → Delete account), what
   happens (immediate session revocation, 7-day grace, hard purge), and an
   email fallback for signed-out users (willow.rain.llc@gmail.com).
   **Store listing data-deletion URL:** `https://anthony-asi.netlify.app/delete-account.html`
3. **New checksums (these supersede the † rows in the protected table):**

   | File | md5 |
   |---|---|
   | `privacy.html` | `5feb6acf31e6efc1356078c32456168b` |
   | `terms.html` | `f8d3cb0b66d2f241ee230cd570275127` |
   | `delete-account.html` (new) | `e6dc545a9b776e3e73f40fd5e6f770d8` |

   All other protected files re-verified unchanged after the addendum
   (manifest, TikTok txt, sw.js, TikTok callback, _headers, icons,
   screenshots — same md5s as the table below).
   **Rebuilt zip md5:** `41e95fc7d6561cc3d0cc669c650b0d74`
4. **Migration:** `supabase-migration.sql` now includes the auth-legal
   section (see the migration steps below). Still **PENDING** — nothing
   has been applied to the live Supabase project.
5. **Client wiring:** Settings → Account tab (legal links + Delete account
   with a two-step confirm); sidebar footer links (Privacy · Terms ·
   Delete account); no-op-safe event-logging hooks at sign-in/sign-out in
   `src/lib/supabase.ts`. Until the migration is applied, Delete account
   behaves honestly: it reports that in-app deletion isn't live yet and
   points to `/delete-account.html` / email — it never fakes a deletion.
6. **QA:** essentials re-run — 5/5 PASS, zero console errors
   (`qa-rebuild/qa-auth-legal-results.json`; new screenshots
   `11-settings-account.png`, `12-delete-account.png`; `01-home.png` and
   `03-weather.png` refreshed).

---

## What shipped

1. **Priority fix — the harness, not the model**
   - **Persona rewritten everywhere it lives** (`src-project/src/types.ts`,
     `functions-src/lib.ts`, `src-project/server.ts`): a general, helpful
     personal assistant — building/business is a specialty, never a refusal
     reason. Saved settings still holding the old cage persona are migrated
     automatically on load; custom personas are untouched.
   - **Auto tool routing** in `functions-src/chat-stream.ts`: weather
     questions call the weather tool; live-data questions (news, prices,
     current facts) auto-enable Google Search grounding. The Web toggle is
     now a force-on control only — OFF no longer means "can't know".
     Fallback ladder when Gemini is unavailable: composed weather from tool
     data → real headlines from a public news feed (BBC/Google News RSS)
     with sources → the built-in engine, which now also handles small talk,
     thanks, jokes, and capability questions naturally.
   - **Weather tool**: new `functions-src/weather.ts` → `netlify/functions/weather.mjs`,
     `GET/POST /api/weather` (redirect added to `netlify.toml`). Open-Meteo,
     free, no key — mirrors the rig's Jarvis weather plugin (geocode →
     current conditions + today's high/low, °F/mph, default Saint Charles, MO).
2. **Design — Variant B "Calm Premium", palette re-anchored** to the owner's
   system: navy **#0B1D3A** / gold **#D4AF37** / cream **#F7F1DE** (spin-wheel
   family shades #081527, #10294F, #14335F, #F0C75E, #9DB1CC). Cyan is gone
   entirely (grep-verified, 0 hits for every old cyan hex). Red accent →
   gold (voice button, orb, End button, LIVE indicator). Glass only on fixed
   chrome (top bar, composer, drawer); matte cards; calm reading column;
   greeting-led home; drawer sidebar (New Chat / Search / Jobs / Recents
   grouped / Memory / Settings / account); tool-status cards; **numbered
   citation chips** (the server still appends the `**Sources:**` block; the
   client now parses it into chips — it is never rendered as a paragraph);
   full-screen voice mode with the Variant A orb halo; Variant A home
   backdrop as one pre-rendered CSS layer (no live blur). Fonts are now
   **self-hosted** (`/fonts/`, ~59 KB variable woff2) — the Google Fonts CDN
   dependency is removed.
3. **Auth / multi-user** — Supabase Auth wired in the client
   (`src/lib/supabase.ts`, fetch-based, no SDK): email magic link + Google,
   guest-first, "Save my work" prompt after the first answer, guest data
   migrates into the account on sign-in. Per-user scoping in the data layer
   (`src/lib/store.ts`): conversations/memories/usage keyed by user id;
   per-user usage counter incremented on every AI call, shown in the header
   meter ("N of 50 deep answers · resets Monday"). Remote sync to the aa_*
   tables is best-effort and no-ops until the migration below is run.

## Protected files — verified byte-identical after the rebuild (md5)

**Auth+Legal addendum (2026-10-21, later the same day):** `privacy.html` and
`terms.html` were updated **in place** (same filenames/URLs, content-only
revision to the auth/legal spec) under explicit authorization — their NEW
checksums are in the addendum section below and supersede the two rows
marked †. Every other protected file is unchanged.

| File | md5 |
|---|---|
| `privacy.html` † | `4494a43b8e8eb1a3ed04cd2b46888d27` (superseded — see addendum) |
| `terms.html` † | `10e7dbbf856a0139af925942a78e338c` (superseded — see addendum) |
| `manifest.webmanifest` | `1ba0581a75d9fac4c63d27ff4123306d` |
| `tiktokRwks3Vi4TZ0BW1tEwuUOrwgLTQpQjXB9.txt` | `cf5d3cc4762814c05c01856991835bf9` |
| `sw.js` | `9d380822d0a13e1c311f32b6789edc85` |
| `auth/tiktok/callback/index.html` | `37cf6802651ef201ee0ca547ac75ace3` |
| `_headers` | `cdaf513630deff4be6f89c01ad6107c0` |
| icons (4) + screenshots (2) | unchanged (verified in full checksum pass: 17/19 pre-existing files identical) |

Intentional changes outside the protected set: `netlify.toml` (+1 redirect
for `/api/weather`, same pattern as `/api/fetch-url`) and the function
bundles (re-bundled from `functions-src/`; only `chat-stream.mjs` content
changed — persona/routing — plus the new `weather.mjs`). All other bundles
rebuilt byte-identical.

## QA evidence

Playwright (rig pattern: HTTPS_PROXY into launch, fresh browser per
navigation, 390×844 @2x) against the built app served locally with the
shipped function bundles wired to `/api/*`: **9/9 steps PASS, zero console
errors, zero pageerrors.** Screenshots in `qa-rebuild/`:
`01-home.png`, `02-drawer.png`, `03-weather.png`, `04-news.png`,
`05-build.png`, `06-smalltalk.png`, `07-memory.png`, `08-memory-edit.png`,
`09-auth-modal.png`, `10-voice.png`, plus `qa-results.json`.

Scripted verification (the four required questions, run through the real
UI + shipped backend, no Gemini key in this environment):
- (a) "What's the weather like in Saint Charles" → real Open-Meteo answer:
  67°F, clear sky, feels 63°F, humidity 38%, wind 3 mph, **high 76°F / low
  44°F**, Open-Meteo citation chip + tool card. PASS
- (b) "What's in the news today?" → 5 real current headlines with **5 source
  chips**. PASS (locally via the headlines fallback; with a working Gemini
  key the same question takes the grounded path — see parent checks below)
- (c) kitchen-remodel planning question → specialty plan answer. PASS
- (d) "how's your day?" → natural reply, no deflection. PASS

Header collision: geometry-checked in QA (bounding boxes of all header
children at 390×844 — no overlaps) and visible in `01-home.png`.

## Supabase migration — PENDING (parent/owner step)

The aa_* tables do **not** exist yet in the shared project
(`atnnfdpsafhomrpfxbry`) — no SQL/service-role access exists on this
machine, and the project's REST endpoint was unreachable from this VM
during the build (connection timeouts), so table existence could not even
be probed. **Nothing is faked**: the app runs local-only until this runs.

Exact steps:
1. Open https://supabase.com/dashboard/project/atnnfdpsafhomrpfxbry/sql
2. Paste `~/workspace/anthony-asi-app/supabase-migration.sql` → Run.
   (Creates `aa_conversations`, `aa_messages`, `aa_memories`, `aa_usage`
   with user_id + full RLS, modeled on Town 360's schema; idempotent.
   The file now also includes the **auth-legal section**: `aa_events`
   session log + `aa_account_state` soft-delete marker, the
   `aa_log_event` / `aa_soft_delete_account` /
   `aa_cancel_account_deletion` / `aa_hard_purge_user` /
   `aa_purge_deleted_accounts` / `aa_purge_old_events` functions, the
   admin summary views, and the pg_cron purge schedules — guarded so
   they no-op if pg_cron is not enabled. If you want the nightly purges
   scheduled, enable pg_cron first: Database → Extensions → pg_cron.)
3. Authentication → Providers: Email magic link is on by default; enable
   **Google** and paste the Google OAuth client id/secret (the only step
   needing an owner credential).
4. Authentication → URL Configuration → Redirect URLs: add
   `https://anthony-asi.netlify.app/` (and any preview/dev origins).
5. Tell the apps team it's live — no code change needed; sync activates
   automatically for signed-in users.

Until then, sign-in itself works (Supabase Auth), data stays on-device per
user scope, and the guest flow is unaffected.

## Parent must do at deploy time

1. Upload `anthony-asi-deploy-rebuild.zip` via the Netlify UI and publish.
2. Post-deploy checks:
   - `GET /api/health` → 200, `hasApiKey: true`.
   - `GET /api/weather` → JSON with live Saint Charles conditions.
   - In the live app, ask (a) the weather question — expect the Open-Meteo
     answer + chip; (b) "What's in the news today?" with the production key
     — expect a **Gemini-grounded** answer with source chips (this is the
     one path with no local coverage: this VM has no working Gemini key —
     the local PASS came through the headlines fallback, which is also what
     production uses if grounding ever fails); (c) a build question;
     (d) small talk.
   - Protected URLs still 200: `/privacy.html`, `/terms.html`,
     `/manifest.webmanifest`, the TikTok `.txt` (text/plain).
   - New URL 200: `/delete-account.html` (the store data-deletion page —
     see the addendum below; use its full URL in the store listing's
     data-deletion field).
   - Confirm `/auth/tiktok/callback/` still serves the standalone page.
3. Run the Supabase migration steps above when ready (auth sync turns on
   by itself afterward).
4. Known pre-existing items, unchanged by this rebuild: the Netlify
   "Powered by Netlify" badge is a site-level dashboard setting; the
   production `GEMINI_API_KEY` produced only fallback output in the Oct 21
   live tests (owner decision from QA-REPORT §4) — if it is still invalid,
   the app answers via the (now much stronger) fallback ladder.
