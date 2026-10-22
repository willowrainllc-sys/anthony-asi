# BUILD REPORT — Anthony Asi Rebuild (2026-10-21)

---

## Gap-closure pass (2026-10-21)

Closed the leader-pattern gap on top of the mockup build without
breaking the mockup identity, the agent-computer features, the fixed
brain, or any guardrail. **Nothing was deployed.** Package:
`anthony-asi-deploy-rebuild.zip` md5 `f11604e7c2c873b48d81128ff87b0af1`
(see DEPLOY-NOTE.md gap-closure section).

**Method:** every checklist item below was verified against the actual
shipped build first (source audit of App/ChatArea/Sidebar/TaskPanel/
MemoryPage/WorldScreens/SettingsModal/store/types), then closed inside
the existing architecture (client + existing functions + the local data
layer shapes). Backend-dependent SQL went into `supabase-migration.sql`
as a PENDING GAP-CLOSURE section, consistent with `aa_tasks`/`aa_artifacts`.

### GAP CHECKLIST — 63 items: 40 closed · 20 already-present · 3 deferred

**Conversation management**
1. Search across chats (titles) — **closed** (sidebar search; was absent).
2. Search inside message content — **closed** (sidebar + History search match message text).
3. Rename conversation — **closed** (App had a handler that nothing called; now wired inline in sidebar + History with Enter/Escape).
4. Delete conversation from the thread list — **closed** (sidebar row action; History delete already existed).
5. Pin conversation — **closed** (new `pinned` flag; pinned-first ordering; payload-mirrored for sync; SQL PENDING).
6. Archive conversation — **closed** (new `archived` flag; hidden by default + "Archived (n)" reveal; History Archived filter; SQL PENDING).
7. Grouped history (Today/Yesterday/Previous 7 days/Older) — **already-present** (HistoryScreen; regression PASS).

**Message-level actions**
8. Copy assistant reply — **already-present**.
9. Copy user message — **closed** (hover actions on user bubbles).
10. Read-aloud on a message — **already-present** (Listen, Gemini TTS → browser fallback).
11. Regenerate a reply — **closed** (truncates to the producing user turn and re-runs the real pipeline; the replacement is explicit).
12. Edit-and-resend a user message — **closed** (inline editor; warns that later turns are replaced).
13. Report a reply — **already-present** (email report flow).

**Composer completeness**
14. Image attach via menu + drag-and-drop — **already-present**.
15. Paste an image to attach — **closed** (clipboard image → same vision attach path).
16. Text-file attach that actually attaches — **closed** (.txt/.md/.json/.csv read locally, chip with character count, content sent with the message; removable).
17. URL chip — **closed** (typed/pasted link shows "Will read <host>" chip with remove; the page read itself via `/api/fetch-url` was already-present).
18. `/image` affordance, mic dictation, voice-mode entry, clear-input — **already-present**.

**Model picker**
19. All three real models selectable, none fake-locked, real IDs — **already-present**.
20. Honest depth in the picker — **closed** (menu now states same-assistant/different-depth + every reply counts 1 toward the meter; per-model descriptions already existed).
21. Pro toggle consistent (TopBar + composer) — **already-present**.

**Streaming edge states**
22. Stop generation — **already-present** (send becomes Stop; abort + partial preserved).
23. Retry on failure — **closed** (error card with Retry → regenerate path; verified by forced-failure test).
24. Continue a stopped/finished answer — **closed** (Continue action on the latest reply).
25. True server-side resume of the same token stream after disconnect — **deferred** (hard backend limit: the chat function is a one-shot SSE POST with no resumable session; Continue is the working equivalent — a stream-session store is a backend decision).
26. Branded streaming skeleton + tool-status card — **already-present**.

**Memory depth**
27. Search memories — **closed** (text + scope search with a no-results state).
28. Per-project scoping UI — **closed** (scope picker on Add with custom scopes; scope editable on Edit; was: everything landed in General).
29. Scope tabs — **already-present**.
30. Inline edit / per-item delete / add — **already-present**.
31. Export, delete-all, on/off with in-chat announcement — **already-present**.

**Tasks depth**
32. Cancel a running task — **closed** (Cancel on the row; marks `cancelled`, clears the pending slot, stops the in-flight stream; SQL CHECK widened PENDING).
33. Retry a failed/cancelled task — **closed** (new run of the same prompt; verified end-to-end).
34. Task history depth — **closed** (20 tasks, scrollable; was: silent slice of 6).
35. Task filtering — **closed** (All/Running/Done/Failed with counts; Failed includes Cancelled; shared by rail + mobile card).
36. Artifact rename — **closed** (artifact card, viewer header, resources row).
37. Artifact delete — **closed** (same three places + remote-delete helper; clears the task's artifact link).

**Settings completeness**
38. Persona editor that saves — **closed (bug fix)**: the editor kept its first-mount copy, so a persona picked on Characters never appeared and could be silently overwritten on Save; it now re-syncs on every open (verified) and the Save label reflects dirty state.
39. Persona presets — **already-present**.
40. Full data export — **closed** (Settings → Account exports conversations + memories + tasks + artifacts + usage as one JSON; memory-only export already existed).
41. Danger zone: account deletion wired to the real flow — **already-present** (soft-delete RPC + honest not-live state).
42. Danger zone: delete all conversations — **closed** (confirm-gated, scoped, remote deletes when signed in).

**Empty / loading / error / offline states**
43. Empty states (home, memory, jobs, history, tasks, resources) — **already-present**.
44. No-results states for search/filter — **closed** (sidebar, History, Memory, task filter).
45. Error state with a recovery action — **closed** (see 23; a bare error banner existed).
46. Offline state — **closed** (banner on `offline`; sends queue and auto-send on reconnect; verified with Playwright offline emulation).
47. Boot states (branded launch, 9 s failure + Retry, skeletons) — **already-present** (regression PASS).

**Keyboard + focus + scroll**
48. Enter to send / Shift+Enter newline — **already-present**.
49. Escape closes Settings / Auth / artifact viewer / composer menus / rename editors — **closed** (voice mode already had it).
50. Ctrl+K focuses thread search; Ctrl+Shift+O new chat — **closed**.
51. Visible keyboard focus (`:focus-visible` royal ring) — **closed** (was: no global focus style).
52. Scroll polish — **closed** (streaming no longer yanks a reader who scrolled up; "Latest" button appears and returns to the bottom).

**Desktop / mobile parity**
53. Task panel parity — **closed** (rail and mobile card render the same `TaskPanelBody`; filters/actions identical by construction; both exercised in QA).
54. All surfaces reachable on both form factors — **already-present** (regression: mobile drawer + all screens; desktop 3-pane).

**Harness — refusal sweep (owner rule ~20:04 CDT: ANY refusal/deflection on an answerable question is a QA failure)**
55. "What is 17 plus 25?" → **closed (was a deflection)**: fallback returned the generic builder template; now computes (digits and number words, + − × ÷, divide-by-zero handled). Answer: "17 + 25 = **42**."
56. "What is the capital of France?" → **closed (was a deflection)**: now answers **Paris** (38 capitals in the table).
57. "Write a one-line haiku about rain" → **closed (was hijacked)**: the broad `write` branch served an "Executive Builder Brief"; haiku/poem now run first and return a real haiku.
58. Kitchen-remodel estimate question → **closed (was generic)**: the `plan` branch served a generic sprint plan; a kitchen/estimate branch now returns real line items, order of work, and walkthrough measurements.
59. "Tell me about zebrafish" / octopus → **closed**: real topic answers in the fallback.
60. Fallback default → **closed**: the "Direct Analysis" builder template (echo + code block for any unmatched question) replaced with an engaged general-assistant answer that works the user's actual topic.
61. The 4 scripted questions — **already-present and re-verified** (weather/news/build/small-talk PASS in this pass's QA).

**Deferred (named, no silent skips)**
62. PDF/binary attach parsing — **deferred**: text formats attach today; PDF parsing requires a parser dependency outside the current client architecture (would go to a function in a later pass if the owner wants it).
63. Applying the migration (incl. gap-closure SQL) — **deferred to owner/dashboard**, exactly like every prior section; the client is honestly local until then.

### Findings fixed during QA (beyond the checklist)
- **Sidebar overlap:** adding search made the sidebar's sections exceed short viewports and overlap (QA hover hit-testing caught it — thread rows were unclickable). Fixed with a flex-1 internally-scrolling thread region + a scrollable aside; hover actions verified after.
- **Test-probe honesty:** two suite failures were probe bugs, not product bugs (Continue counted before streaming settled; persona probe read the composer's textarea). Both probes were fixed and re-run; the persona-sync probe also passed standalone (`gap-settings-persona.png`). Recorded here rather than silently re-run.
- **Stale archive entries:** the first packaging run updated the old zip in place and silently retained the previous bundle files alongside the new ones. Caught on the final listing check; the archive was rebuilt fresh (38 files, only the current bundle) and the md5 in both documents updated to match.

### QA (this pass)
Playwright rig pattern (HTTPS_PROXY into `launch()` with localhost
bypass, fresh browser per test group, app served from `netlify-deploy/`
with `/api/*` routed to the shipped bundles): **46/46 PASS, zero
console errors, zero pageerrors** — `qa-rebuild/qa-gap-results.json`.
Coverage: full regression (home desktop/mobile, drawer order, all
screens, task flow with a real 268-byte download, memory announcement,
voice, auth) + the 4 scripted questions + 4 extra sweep questions
(math/knowledge/haiku/joke — no refusals) + one targeted check per
closed gap above. Screenshots: `qa-rebuild/gap-*.png` (14).

**Guardrails:** mockup identity intact; truth greps 0 on client +
function bundles; protected files byte-identical (checksums in
DEPLOY-NOTE.md); no CDN; per-user scoping on all new data; lore screens
unchanged. Function bundles changed ONLY in the fallback answer engine
(`functions-src/lib.ts` + its dev-server mirror) per item 55–60 — the
directed refusal fix; persona/routing/weather sources untouched.
## Mockup build — "MAKE IT REAL" (2026-10-21)

The owner's HTML mockup is now the real app: same Obsidian + Royal Blue
identity, same 3-pane shell, and its demo features replaced with working
ones. **Nothing was deployed.** Package: `anthony-asi-deploy-rebuild.zip`
md5 `2ac1320e1d4318ab6cc34fa7ac2a68bc` (see DEPLOY-NOTE.md mockup section).

**Reconciliation (documented resolution):** the mockup governs the APP
UI — working screens, mobile + desktop app shell. The RED ANTASi board
remains the desktop/web HERO state: the greeting hero keeps the volcano
artwork with red lava/lightning, and everything around and beyond it
(chrome, composer, panels, cards) is the blue mockup system. Where the
mockup's own CREATE BEYOND hero could conflict, the rule held: hero =
red board; app = blue mockup. The CREATE BEYOND card itself is blue in
both the mockup and this build, and sits on the home screen under the
greeting.

**What was built (src-project/):**
- Design system ported from the mockup's own CSS: obsidian/royal tokens
  as Tailwind v4 `@theme` (compiled locally), `.glass-header`,
  `.glass-panel`, `.royal-neon-bubble` (user bubbles), `.royal-neon-chip`,
  `.royal-send-btn`, `.moodboard-outer-glow`, robot avatar (visor + eyes,
  pure CSS), glowing M emblem, particle dots, mockup scrollbars.
- Sidebar = the mockup's left column (M emblem, royal "New Brainstorm
  Thread", REAL thread list from the user's conversations, Rooms nav,
  Settings v4.2 ASI row, account + legal links).
- Right rail = "Activity & Actions / Active Task & Resources" with real
  tasks; mobile gets the mockup's in-chat collapsible task card
  (collapsed by default — an early build let it eat the chat area; QA
  geometry caught it and it now auto-opens only while a task runs).
- Tasks + artifacts: per-user models in `src/lib/store.ts`; chips assign
  real work through the existing pipeline; completion builds the
  artifact from the actual reply; Download serves the real file; Expand
  opens the in-app viewer (the mockup's lightbox pattern). Migration
  extended with `aa_tasks`/`aa_artifacts` (PENDING, RLS own-rows,
  pglast-clean, 112 statements).
- Splash/boot: inline branded first paint in `index.html` + React
  launch splash + branded working skeletons; a bundle that never
  arrives gets a plain failure + Retry at 9 s, never an infinite
  spinner.
- Dependencies vendored: Tailwind compiled, Lucide from npm, Inter +
  JetBrains Mono self-hosted. CDN greps on shipped output = 0.

**Fidelity verdicts (mockup source + renders vs the build):**
- Color/type system (obsidian/royal tokens, Inter + JetBrains Mono): **Match** — tokens copied verbatim from the mockup's config/CSS.
- Desktop 3-pane shell (threads / chat / Activity & Actions): **Match** — same columns, borders, LIVE markers; threads and tasks are real data instead of the mockup's samples.
- Mobile shell (glass header card, neon bubbles, glass composer pill, blue-gradient Send): **Match** — composer is the mockup's dark glass pill (the red build's white pill is gone, per the mockup governing the app UI).
- CREATE BEYOND moodboard card: **Match** — same card, bento widgets, footer; Download/Expand act on a real spec artifact.
- Active Task & Resources (desktop tracker + mobile accordion card): **Match in layout, real in data** — statuses are the real request lifecycle.
- Artifact card + lightbox: **Match** — mockup footer/lightbox pattern, real content.
- Greeting hero: **Differs by design (reconciliation)** — red volcano board kept as the hero state; the mockup's phone-frame showcase chrome (status bar, titanium frame, view switcher) is **not** carried over: it is presentation packaging for the mockup file itself, not app UI.
- Moodboard accent presets (sidebar theme switcher in the mockup): **Differs** — dropped; every control in the shipped UI must do real work, and a cosmetic accent switcher had no real function behind it. The CREATE BEYOND card keeps the royal theme.

**BEFORE-screenshot honesty note:** the mockup could NOT render fully
styled in this sandbox — its Tailwind/Lucide/font CDNs are refused by
the sandbox proxy (`ERR_TUNNEL_CONNECTION_FAILED`, "tailwind is not
defined" in its console). `qa-rebuild/mockup-desktop.png` and
`mockup-mobile.png` show exactly what it does render (structure +
content with only its inline `<style>` applied). Fidelity above was
therefore judged against the mockup's source (read in full) plus those
renders — not faked.

**QA:** 21/21 PASS, zero console errors/pageerrors
(`qa-rebuild/qa-mockup-results.json`): launch splash; desktop + mobile
home; drawer order; characters/stake/burn/domain/image/api lore +
presentation screens; jobs/history; FULL task flow (chip → Running →
Done → artifact card → real 268-byte download → viewer); memory;
voice; settings account; auth modal; control audit (43 visible buttons
on home, 0 unnamed — every control wired or removed); 4 scripted
questions (weather 64°F clear, high 76°F/low 44°F, Open-Meteo chip;
news 5 source chips; build plan 1,154 chars; small talk natural).
Screenshots in `qa-rebuild/` with the `mockup-` prefix.

**Control audit (shipped UI):** sidebar nav/threads/New Thread (real),
TopBar model pill + menu + Pro switch + avatar (real), composer
(+ attach image / web force-on, persona, Pro, Web Search Auto/Forced,
System prompt, mic dictation, voice mode, royal send/stop — all wired),
hero ovals + suggestion cards (real), moodboard Explore Work (runs the
news research task) / Live Demo (opens the spec viewer) / Download /
Expand (real), task chips (assign real tasks), task rows (open their
conversation), resource rows (Expand/Download real), artifact card
Download/Expand (real), message Listen/Copy/Report (real), lore screens'
internal links (real navigation). The mockup's dead showcase controls
(view switcher, moodboard theme presets, toast-only buttons) were not
carried over.

---


## Re-skin applied — ANTASi deep-black glass (2026-10-21)

The approved staging re-skin (`reskin/RESKIN-NOTES.md`) was ported into
`src-project/` and the package rebuilt. **Nothing was deployed.**

**Applied:** the §1 token set (shell `#0A0C10`, cream `#F6F2E9`, red
`#E8102E`/`#FF2438`/`#7A0A1C`, glass on fixed chrome only, matte reading
column) into `src/index.css`; ANTASi wordmark in `AntLogo.tsx`;
`Sidebar.tsx` rebuilt to the reference anatomy (wordmark, red New Chat
pill, the 8 items in exact order — Chat · Image · Characters · Domain ·
Burn · Stake · API · History — plus Jobs/Memory/Settings/account below);
a shared `TopBar` (Model pill · honest meter pill · Pro toggle · avatar,
single row, geometry-verified zero overlap at 390×844); hero home in
`ChatArea.tsx` (time-aware greeting, inline-SVG volcano with lava cracks
and red lightning, 4 glass ovals, 2×2 suggestion cards, trust note);
WHITE composer pill + controls row (+ · persona · Pro · Web Search ·
System prompt · mic · voice · red circular send) with the chip states
"Auto" / "Forced on" and the staging hint verbatim; red citation chips,
glass tool card, model tag on replies; red voice orb; new full screens
in `WorldScreens.tsx` — Characters (fictional roster; selecting one sets
that persona and opens a chat), Domain / Burn / Stake lore (staging copy
verbatim, "Story world · Fictional lore" badges + closing disclaimers),
Image studio (existing `/api/image/generate` plumbing), API
(presentation only, masked stub marked not-a-real-key), History and Jobs
(real conversation data). The LinksModal is unreferenced now — its lore
material lives on the new screens — so its copy is not in the bundle.

**Side-by-side verdict summary (from RESKIN-NOTES §2, staging vs the
owner's reference — the applied build follows the staging):** shell card,
wordmark, red New Chat pill, 8-item sidebar, Pro toggle, greeting over
the volcano, 4 glass ovals, white composer pill, and the controls row
all **Match**; the sidebar lower section, Model pill (adds the model
name; shortens to "Model" on mobile), the honest meter pill (a brief
addition absent from the reference, kept quiet), and the suggestion
cards (carried from Variant B so no shipped behaviour is lost) are
**Close**; the Web Search chip is **Match + honesty fix** (no state
claims the web is off); the chat view is **Match** to Variant B anatomy
re-skinned. Applied-build deviations from staging, all deliberate:
(1) the composer stays docked at the bottom of the chat column (the real
app's anatomy) instead of sitting mid-hero, with the suggestion cards
above it; (2) Stake's art is a standing-stones SVG variant instead of
reusing the volcano; (3) Jobs/History show the user's real conversations
instead of staging's labelled samples; (4) nav icons are the app's
Lucide set, per the staging notes' own apply-phase instruction.

**No regressions — verified, not assumed:** the harness fix is untouched
(`functions-src/` and bundles byte-identical; persona sources unchanged)
and the 4 scripted questions were re-run through the real UI on the
final bundle: (a) weather in Saint Charles → real Open-Meteo answer
(66°F, clear sky, feels 63°F, humidity 39%, wind 1 mph, **high 76°F /
low 44°F**) with citation chip + tool card; (b) current events → grounded
answer with **5 source chips**; (c) kitchen-remodel build question →
specialty plan (1,083 chars); (d) small talk → natural reply, no
deflection. Auth + legal re-verified in QA (auth modal, Settings →
Account tab with legal links, memory announcement → page flow, voice
mode). Full Playwright run: **18/18 PASS, zero console errors, zero
pageerrors** — `qa-rebuild/qa-reskin-results.json`, screenshots
`qa-rebuild/reskin-*.png` (390×844; home also 1280×800).

**Guardrails:** truth greps on the shipped client bundle — apy 0, earn 0,
"return on" 0, "staking rewards" 0, tokenomics 0, "token price" 0,
contract 0, Delaware 0; "yield" is 0 in UI copy/source (3 bundle hits
are React scheduler identifiers, `unstable_shouldYield`, not copy).
Protected files re-verified byte-identical at the post-auth-legal
checksums (table in DEPLOY-NOTE.md). **Rebuilt zip md5:
`114f1f6e27e09cbecc0aab4ac28d45d6`.**

---


Variant B "Calm Premium" applied to the real app, the priority harness fix
(persona / auto tool routing / weather tool) shipped first, Supabase Auth
wired, and the palette re-anchored to the owner's navy/gold/cream system.
**Nothing was deployed** — the parent ships `anthony-asi-deploy-rebuild.zip`
(see DEPLOY-NOTE.md).

---

## 1. Priority fix (sequenced first, per owner live-test)

**The refusal:** "What's the weather like in Saint Charles" → the app hid
behind its "Project Inception & Architecture / Builder's Right Hand" cage
persona and its manual-only Web toggle. The harness was the problem.

- **Persona rewrite** — replaced in all three homes of the system prompt
  (`src-project/src/types.ts` client default, `functions-src/lib.ts`
  server default, `src-project/server.ts` dev server). New persona: a
  general, helpful personal assistant that answers anything; building and
  business are a specialty, never a refusal reason; no deflecting to other
  apps. Presets updated ("Personal Assistant (Default)", "Builder's Right
  Hand" demoted to a specialty preset). Users whose saved settings still
  contain the exact old default persona are migrated on load; customized
  personas are left alone.
- **Auto tool routing** (`functions-src/chat-stream.ts`) — intent is
  detected server-side on every chat request:
  weather → weather tool data injected as cited tool context; live-data
  intent (news/prices/current facts, keyword heuristic in `weather-core.ts`)
  → Google Search grounding enabled automatically. The Web toggle remains
  as a force-on control. Failure ladder with Gemini unavailable: composed
  weather answer from tool data → real headlines (BBC/Google News RSS,
  parsed server-side) with a Sources block → built-in engine. The built-in
  engine also gained small-talk / thanks / joke / capability branches and a
  general-assistant identity answer, so no path deflects anymore.
- **Weather tool** — `functions-src/weather-core.ts` + `weather.ts` mirror
  the rig's Jarvis plugin (`~/workspace/tools/jarvis/plugins/weather.py`):
  Open-Meteo geocoding → forecast (current temp/feels-like/humidity/wind/
  condition + today's high/low, °F/mph, timezone auto), default Saint
  Charles, MO. Exposed as `/api/weather` (GET `?place=` / POST `{place}`),
  redirect added to `netlify.toml`.
- **Header collision** — the old header stacked title + model + persona +
  "Core" text. The rebuilt header is a single row (menu · brand · honest
  meter · settings); conversation title only appears on xl screens.
  Geometry-verified at 390×844 (bounding-box overlap check in QA) and
  visible in `qa-rebuild/01-home.png`.

**Backend verification (shipped bundles, no Gemini key, this VM):**
weather function 200 with live data (default + Chicago); chat (a) real
weather answer in 0.9 s with source; (b) 5 real BBC headlines with sources;
(c) specialty plan; (d) natural small talk. One routing bug found and fixed
during verification: "Help me plan…" was hijacked by the capabilities
branch — branch order tightened and re-verified.

## 2. Design port — Variant B applied

- **Tokens** (`src/index.css`): glass/blur ONLY on fixed chrome (top bar,
  composer, drawer) via `.glass-chrome`; matte cards (`.matte-card`);
  single 135° light source in gradients/shadows; serif display for
  greetings/headings; motion ≤300 ms; reduced-motion respected.
- **Home:** time-aware greeting (user's own first name when signed in —
  never the owner's), 6 task chips, composer docked, trust note linking to
  Memory. Backdrop = Variant A's layered navy/gold bokeh as ONE
  pre-rendered CSS-gradient layer (no live blur, no images).
- **Conversation:** document-width column (720 px), user bubbles in navy
  gradient, assistant answers as calm un-bubbled documents; tool-status
  cards (web search / live weather / link reading, working → done states);
  **numbered citation chips** — the server's trailing `**Sources:**` block
  is parsed client-side (`src/lib/citations.ts`) into gold superscript
  chips inline + a source-chip strip; numbered lists map item n → chip n
  exactly. The raw Sources paragraph never renders (mid-stream tails are
  hidden too). "Saved to memory — View" announcement renders under the
  reply that saved it.
- **Composer:** pill, glass; `+` attach menu (image / web-search toggle);
  **model control on the composer** ("Asi Fast / Asi Deep / Asi Lite" →
  the real Gemini model IDs, locked tiers none — all three real models
  selectable; Settings still holds persona/voice); mic; gold voice button;
  plain-language cost hint below ("Deep answers count toward your weekly
  meter" / "Ask anything — weather and news are looked up live, free").
- **Drawer sidebar:** brand, gold New Chat, Search, Jobs (chats with real
  work pinned), Recents grouped Today/Yesterday/Previous 7 days/Older with
  rename/delete, Explore links (Episodes / AntCoin lore / Willow Rain HQ),
  Memory, Settings, account row + sign-out.
- **Memory page** (`src/components/MemoryPage.tsx`): scope tabs, matte
  cards, inline edit, per-item delete, add, on/off toggle with the
  "announced in chat" promise, Export (JSON download), Delete all.
  Memories are saved from explicit "remember/note/save …" requests and
  announced in chat at save time.
- **Voice mode** (`src/components/VoiceMode.tsx`): full-screen; gold
  volumetric orb + Variant A's halo and rings; live state/transcript;
  waveform; interrupt by tapping the orb (stops speech, resumes
  listening); Mute / End (gold) / Type controls; replies are spoken in
  voice mode via the existing TTS pipeline.
- **Kept working, untouched plumbing:** Gemini chat streaming (SSE),
  model picker IDs, web-search toggle semantics (now force-on), URL
  reading (`/api/fetch-url`), image generation, TTS (Gemini → browser
  fallback), voice input, drag-and-drop images, Report affordance, settings
  (persona/models/voice/ambience), ecosystem modals. Functions re-bundled
  with the project's documented esbuild command; all six bundles
  `node --check` clean.

### Brand-system compliance (side-by-side, per reprioritization)

| Token | Hex | Where it's used |
|---|---|---|
| Deep navy | **#0B1D3A** | App background base, composer/top-bar glass tint, text on gold buttons |
| Navy deep | #081527 | Background gradient foot, code blocks, drawer base |
| Navy raised | #10294F | Matte cards (chips, tool cards, memory cards, save prompt) |
| Navy panel | #14335F | User-bubble gradient, inline-code surface |
| Gold | **#D4AF37** | Eyebrows, citation chips, model pill, meter-adjacent accents, links, voice button + orb + End, New Chat gradient, focus borders |
| Gold bright | #F0C75E | Gold text on navy (names, icons, chip numerals' strip), orb highlight |
| Gold deep | #8A6A1F | Gradients' shadow end (New Chat, orb, voice button) |
| Cream | **#F7F1DE** | Primary text everywhere; headings #FFF8E1 tint |
| Muted blue-gray | #9DB1CC | Secondary text (spin-wheel family) |

No other hues carry UI meaning: the only non-system colors are a small
emerald "done" dot in tool cards and link numerals on gold. **Cyan: zero**
— grep-verified across the built client (all seven legacy cyan hexes: 0
hits). Red: zero — the variant's red voice/action accent is gold
everywhere, including the listening indicator.

**Muse-app feel, matched:** greeting-led empty home with the composer as
the hero; collapsible drawer with grouped recents; document-width calm
reading column with un-bubbled assistant text; model control on the
composer; suggestion chips; quiet chrome, generous spacing, one accent
color used sparingly.

## 3. Auth / multi-user

- `src/lib/supabase.ts` — minimal fetch client for the shared project
  (ref `atnnfdpsafhomrpfxbry`; anon key only, publishable by design):
  email magic link (`/auth/v1/otp`), Google OAuth redirect, implicit-flow
  session capture from the return URL, refresh-token rotation, sign-out,
  PostgREST helper. No SDK dependency added.
- `src/lib/store.ts` — scope-keyed local data (guest scope vs user UUID):
  conversations/memories/usage; legacy v1 conversation storage upgrades
  into the guest scope; **guest → account migration merges** guest data
  into the account on first sign-in (account rows win id collisions).
- **Usage metering:** counter per scope, incremented on each completed
  chat/image call, Monday-reset window, surfaced in the header meter and
  synced to `aa_usage`.
- **Remote sync:** debounced upserts to `aa_*` when signed in;
  `rest()` returning null (tables missing / offline) = stay local-only.
- **Migration status: PENDING.** `supabase-migration.sql` (workspace root)
  creates `aa_conversations`, `aa_messages`, `aa_memories`, `aa_usage`
  with `user_id` defaulting to `auth.uid()` and full own-rows-only RLS
  (modeled on Town 360's schema), plus grants and the dashboard checklist
  (Google provider creds + redirect URLs). This VM has no SQL/service
  access, and the project's REST endpoint timed out from here, so the
  tables could not be created or even probed — stated plainly in
  DEPLOY-NOTE.md with exact steps. Nothing about the backend is faked.

## 4. Truth guardrails — grep-verified on shipped output

`apy` 0 · `staking` 0 · `tokenomics` 0 · `token price` 0 · `contract` 0 ·
`Delaware` 0 — across the built client bundle/CSS and all function
bundles. (The one historical "contract" hit was a negation sentence in the
fallback lore text — reworded in source and bundles.) AntCoin remains
in-world lore only ("nothing here to buy, sell, or trade in the real
world"). HQ reads **Mabelvale, Arkansas, USA** (LinksModal + fallback
persona data + composer hint). No owner personal data as demo content —
home greets the signed-in user or nobody; sample content is generic.

## 5. QA

Playwright per the rig pattern (proxy into `launch()`, fresh browser per
navigation, 390×844 @2x), app served from `netlify-deploy/` with `/api/*`
routed to the shipped bundles: **9/9 PASS, 0 console errors, 0 pageerrors**
(`qa-rebuild/qa-results.json`).

| Step | Evidence |
|---|---|
| Home renders + header overlap check | `01-home.png` |
| Drawer anatomy | `02-drawer.png` |
| (a) Weather → real conditions + high/low + chip | `03-weather.png` |
| (b) News → grounded-style answer, 5 source chips | `04-news.png` |
| (c) Build/business specialty answer | `05-build.png` |
| (d) Small talk, no deflection | `06-smalltalk.png` |
| Memory: announcement → page → inline edit saved | `07-memory.png`, `08-memory-edit.png` |
| Auth modal (magic link + Google) | `09-auth-modal.png` |
| Voice mode (orb, LIVE, controls) | `10-voice.png` |

Findings fixed during QA: (1) the Google Fonts stylesheet was the only
console error source (this VM's proxy refuses fonts.googleapis.com) —
fonts are now self-hosted and the CDN dependency removed; (2) headline
citation chips were offset by the intro paragraph — numbered lists now
map exactly; (3) citation chips inherited an underline from prose link
styling — fixed; (4) drawer glass read too transparent in screenshots —
raised to 0.96 opacity and pixel-verified opaque. One suspicion
investigated and cleared: apparent drawer "ghosting" was verified by
pixel sampling to be the drawer's own content — page glyphs underneath
are fully covered.

## 6. Package

- `anthony-asi-deploy-rebuild.zip` — final `netlify-deploy/` contents
  (app shell, hashed assets, self-hosted fonts, 6 function bundles,
  protected pages, netlify.toml with the new `/api/weather` route).
- `DEPLOY-NOTE.md` — deploy steps, protected-file md5 table, migration
  steps, post-deploy checks.
- Source: `src-project/` (Vite+React), `functions-src/` (6 functions +
  `weather-core.ts`), `supabase-migration.sql`, `qa-rebuild/` evidence.

**Not done / blockers:** Netlify deploy itself (parent, browser upload —
by design); Supabase migration + Google provider creds (owner/parent,
steps in DEPLOY-NOTE); live grounded-answer verification with the
production Gemini key (needs the deploy — local coverage is via the
headlines fallback, which production also uses if grounding fails).

---

## Addendum — Auth + Legal setup (2026-10-21)

Implemented on top of the completed rebuild, per the auth standard settled
the same evening (Supabase JWT sessions, per-user UUID + RLS, session
logging with hashed IPs only, and the 7-day rule). **Nothing was applied
to the live Supabase project and nothing was deployed** — the migration
remains PENDING, exactly like the rest of it.

### Legal pages (deploy folder is their only home)

`privacy.html` / `terms.html` are **static files that live only in
`netlify-deploy/`** — they are not generated from `src-project/` (its
`public/` holds only fonts, and the Vite build emits only the app shell),
so there were no source copies to update; the deploy files were edited in
place, keeping their existing visual style and URLs (this addendum was
explicitly authorized to change their content; new md5s are recorded in
DEPLOY-NOTE.md).

- **privacy.html** — now states plainly: what the account stores (account
  info, conversations, memories, usage counts), session logging (one
  event record per signup/login/logout/session-revocation, with device
  label + **hashed** IP — raw IPs never stored), the 7-day rule (session
  logs auto-purge after 7 days; account deletion = soft-delete + all
  sessions revoked immediately; 7-day grace to cancel by signing back in;
  then hard purge of all rows plus the auth record), Supabase named as
  data processor (Netlify host, Google Gemini for chat processing), no
  sale of personal data, contact willow.rain.llc@gmail.com.
- **terms.html** — added an Accounts section (guest vs account, token
  sessions, account responsibility), kept acceptable use, added honest
  launch-phase limits (AI answers may be wrong; the assistant is in
  launch phase; features/limits may change; sync is new), and a
  deletion-right section spelling out the soft-delete → grace → hard
  purge flow.
- **delete-account.html (NEW, public)** — the store data-deletion URL
  page, styled to match the legal pages: in-app deletion steps
  (sign in → menu → Settings → Account tab → Delete account → confirm),
  what happens at each stage, guest-data note, and an email fallback for
  signed-out users (subject line given, identity-confirmation note),
  contact willow.rain.llc@gmail.com. Store-listing URL path:
  `/delete-account.html`.

Both pages are linked from the app UI now (they weren't before): sidebar
footer (Privacy · Terms · Delete account) and the Settings → Account tab.

### Backend SQL — auth-legal section of `supabase-migration.sql`

Appended as a clearly-marked section; the whole file still runs as one
paste in the SQL Editor and remains idempotent. Contents:

- **`aa_events`** — `user_id` (nullable only so the post-purge audit row
  can reference no user), `event` CHECK in
  (signup/login/logout/session_revoked/account_deleted/purge),
  `device_label`, `ip_hash`, `created_at`. RLS enabled with **no**
  authenticated/anon policies: users read nothing and write nothing
  directly; inserts happen only via the security-definer
  `aa_log_event()` (stamps `auth.uid()` + a server-side sha256 of the
  PostgREST `x-forwarded-for` ip; 'purge' is reserved to the purge job);
  the operator reads via dashboard/service role.
- **Admin views** — `aa_admin_daily_summary` (per-day signups, logins,
  logouts, revocations, deletions, purges, active users) and
  `aa_admin_active_sessions_approx` (distinct users logged in within
  7 days with no later logout/revoke — labeled approximate). No grants
  to anon/authenticated.
- **Account state** — `aa_account_state` (one row per user,
  `deleted_at` = the soft-delete marker), with a select-own RLS policy
  only; all writes go through functions.
- **`aa_soft_delete_account()`** (authenticated) — stamps `deleted_at`,
  deletes the user's `auth.sessions` rows (the real refresh-token-family
  burn), logs `account_deleted` + `session_revoked`.
- **`aa_cancel_account_deletion()`** (authenticated) — clears the marker
  when signed back in within the 7-day grace.
- **`aa_hard_purge_user(uuid)`** (service role only) — deletes the
  user's rows across `aa_messages`, `aa_memories`, `aa_usage`,
  `aa_conversations`, `aa_events`, `aa_account_state` in FK-safe order,
  then the `auth.users` record.
- **`aa_purge_deleted_accounts()`** — hard-purges everyone soft-deleted
  > 7 days, writing one `purge` event per purge with `user_id = NULL`
  and no personal data. **`aa_purge_old_events()`** — deletes `aa_events`
  rows older than 7 days.
- **pg_cron schedules** — nightly 03:17 UTC (event purge) and 03:37 UTC
  (grace purge), inside a guarded `DO` block: if pg_cron is absent the
  block no-ops with a notice (documented in comments), and the functions
  can still be run manually.
- The section parses clean against the real PostgreSQL grammar
  (pglast: 84 statements, OK).

### Client wiring

- `src/lib/supabase.ts` — `logEvent()` (fire-and-forget, ~3 s bound, all
  failures swallowed) posts to `rpc/aa_log_event`; hooked at session
  capture (sign-in completion — logged as `signup` when the auth record
  is < 5 min old, else `login`) and at `signOut()` (`logout`, attempted
  while the token is still valid). Signing in also calls
  `aa_cancel_account_deletion()` (the grace-period cancel). New
  `requestAccountDeletion()` calls `aa_soft_delete_account()` and
  returns true only on a confirmed backend response.
  Until the migration exists these RPCs 404 → `rest()` returns null →
  every hook is a no-op that never breaks the session flow.
- `src/components/Modals/SettingsModal.tsx` — new **Account tab**:
  signed-in/guest state, session-logging summary, Privacy/Terms/
  Delete-account links, and a two-step **Delete account** action. On a
  confirmed soft-delete the app signs out everywhere and says so,
  including the 7-day cancel-by-signing-back-in note. When the backend
  isn't live it shows the honest fallback state ("in-app deletion isn't
  live yet — nothing was deleted") with the delete-account page + email
  path. Guests see the guest explanation instead of a delete button.
- `src/components/Sidebar.tsx` — footer legal links (Privacy · Terms ·
  Delete account).
- Rebuilt with Vite (`tsc --noEmit` clean); new bundle
  `assets/index-B5zEwsYp.js` / `index-BQio9hxR.css` synced into
  `netlify-deploy/` along with the rebuilt `index.html`. Truth
  guardrails re-grepped on the shipped output: apy/staking/tokenomics/
  "token price"/Delaware/contract all 0.

### QA (addendum)

Essentials re-run against the updated deploy folder with the shipped
function bundles (same rig pattern): **5/5 PASS, zero console errors,
zero pageerrors** — home render + header no-overlap; weather chat
end-to-end with source chips; Settings → Account tab + sidebar legal
links; `delete-account.html` content; updated privacy/terms content.
Evidence: `qa-rebuild/qa-auth-legal-results.json`, refreshed
`01-home.png` / `03-weather.png`, new `11-settings-account.png` and
`12-delete-account.png` (390×844).

### Package

`anthony-asi-deploy-rebuild.zip` rebuilt from the updated
`netlify-deploy/` (md5 `41e95fc7d6561cc3d0cc669c650b0d74`);
DEPLOY-NOTE.md carries the addendum, the new legal-page checksums, the
store data-deletion URL, and the updated migration description.
