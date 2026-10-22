# WEB TOOLS — Build Report (2026-10-21)

Two web capabilities added to Anthony Asi: **URL scraping** (the app reads a
link you paste) and **live web search** (Gemini Google Search grounding behind
a "Web" toggle). The deploy zip was rebuilt; **nothing was deployed.**

## What changed

### New: `functions-src/fetch-url.ts` → `netlify/functions/fetch-url.mjs`
`POST /api/fetch-url {url}` → `{ok, url, title, text, truncated}`.

- Redirect added in `netlify-deploy/netlify.toml`:
  `/api/fetch-url` → `/.netlify/functions/fetch-url` (200, forced), declared
  before the SPA fallback.
- Extraction is dependency-free: `<title>` for the title; script/style/nav/
  header/footer/aside/form/head blocks dropped wholesale; block tags become
  line breaks; remaining tags stripped; HTML entities decoded (named, decimal,
  hex); whitespace collapsed; text truncated at **8,000 chars** (`truncated`
  flag set when the cap is hit).

### Modified: `functions-src/chat-stream.ts` (re-bundled)
- Accepts a new `webSearch` boolean in the request body (default false).
- When ON, the Gemini call runs with `tools: [{ google_search: {} }]`.
  Grounding chunks from every streamed chunk's
  `candidates[0].groundingMetadata.groundingChunks` are deduped by URI, and
  after the answer completes the server appends one final SSE frame:
  `**Sources:**` + up to 5 `- [title](url)` lines, before `[DONE]`.
- Failure ladder: grounded stream error before any text → retry ungrounded →
  if that also fails, the existing built-in fallback engine answers (same as
  before this change). A mid-stream grounded error keeps the partial answer
  and closes cleanly. Chat never breaks because grounding failed.

### Modified: client (`src-project/`)
- `src/types.ts` — `AppSettings.webSearch: boolean` added.
- `src/App.tsx`
  - Settings initializer defaults `webSearch: false` and merges it under any
    previously saved settings object, so old localStorage data upgrades
    cleanly; the existing settings→localStorage sync persists the toggle.
  - In `handleSendMessage`: the first `http(s)://` URL in the message is
    detected (trailing punctuation trimmed), the pending assistant bubble is
    set to **"Reading link…"**, `POST /api/fetch-url` is called, and on
    success the outbound chat request's final user message becomes
    `original text + "---" + [Content from linked page: "title" — source: URL]
    + page text`. The stored/displayed user message is unchanged. Any read
    failure (non-OK, network) is logged and the send proceeds without context —
    a bad link never blocks a chat.
  - Chat request body now includes `webSearch: settings.webSearch === true`.
  - `handleToggleWebSearch` updates settings; passed to `ChatArea`.
- `src/components/ChatArea.tsx` — new **Web** toggle chip (Globe icon) in the
  input bar between the mic button and the textarea. Sky-filled when ON,
  muted when OFF, `aria-pressed` set, explanatory tooltip both ways.
- `src/components/Modals/SettingsModal.tsx` — "Reset defaults" object gained
  `webSearch: false` (required by the new type; caught by `tsc`).

## Safety design of /api/fetch-url (SSRF)
- http/https only; URLs with embedded credentials rejected; POST only.
- Hostname blocklist for `localhost`, `*.localhost`, `*.local`, `*.internal`,
  `*.home.arpa`.
- Every target — the initial URL **and each redirect hop** — is DNS-resolved
  (`node:dns/promises`, all records, verbatim) and refused if **any** resolved
  address is private/reserved: 0/8, 10/8, 100.64/10, 127/8, 169.254/16
  (cloud metadata), 172.16/12, 192.0/24, 192.0.2/24, 192.88.99/24, 192.168/16,
  198.18/15, 198.51.100/24, 203.0.113/24, 224/4, 240/4; IPv6 ::1, ::, fe80/10,
  fc00/7, ff00/8, 2001:db8/32, NAT64 prefixes, and IPv4-mapped forms are
  unwrapped and checked as IPv4. IP literals are checked directly.
- Redirects are followed **manually** (`redirect: 'manual'`), max **3**, each
  hop re-validated (protocol + DNS) before connecting.
- **10 s** overall timeout (single AbortController), **1 MB** cap enforced by
  both `Content-Length` pre-check and a streaming reader that cancels past the
  cap. Only `text/html`, `application/xhtml+xml`, `text/plain` are parsed;
  anything else → 415.
- Error map: 400 invalid/missing/credentialed URL · 403 blocked destination ·
  415 unsupported type · 422 no readable text · 502 fetch/HTTP/size/redirect
  errors · 504 timeout · 405 wrong method.
- **Known residual risk:** DNS answers can change between the check and the
  connect (rebinding/TOCTOU). Connect-time IP pinning isn't exposed by the
  platform fetch API, so this is mitigated, not eliminated. Documented in the
  function header as well.

## Build
- `bun run lint` (`tsc --noEmit`): clean.
- `bun run build` (vite): `dist/assets/index-u3IXAs0x.js` (301,419 B in zip) +
  unchanged CSS hash `index-D4EKOwkf.css`; `netlify-deploy/index.html` and
  `assets/` refreshed (old JS bundle removed).
- All five functions re-bundled with the project's documented esbuild command
  (banner + node20 + esm) into `netlify-deploy/netlify/functions/`:
  health, chat-stream, tts, image-generate, **fetch-url** (new).
  Note: fetch-url.mjs is ~1.18 MB because it imports `jsonResponse` from
  `lib.ts`, which inlines the Gemini SDK — same pattern as health.mjs
  (1.17 MB). Harmless; consistent with the existing bundles.
- `node --check`: all five `.mjs` files pass.
- No test suite exists in this project (no test script/files) — verification
  was done with ad-hoc harnesses below.
- Zip rebuilt from scratch (old zip deleted first):
  `anthony-asi-deploy-full.zip`, **30 entries**.

## Test results (local, this VM)
Guard tests against the **shipped** bundle (11/11 pass): missing/garbage/
ftp URLs → 400; embedded credentials → 400; GET → 405; `127.0.0.1`,
`localhost`, `169.254.169.254`, `[::1]`, `10.0.0.5`, `192.168.1.1` → 403.

Extraction tests (14/14 pass) ran the identical function code with **only**
the DNS check stubbed, against a local test server — necessary because this
VM's DNS is a fake-IP resolver (every hostname, e.g. example.com, resolves
to 198.18.175.x, which the shipped guard correctly refuses as reserved):
title extraction + entity decoding; script/style/nav/header/footer content
stripped while real paragraphs survive; plain-text passthrough; 1 and 3
redirects followed; 4-redirect chain refused ("Too many redirects (max 3)");
`image/png` → 415; >1 MB page → 502 size error; long page truncated at
exactly 8,000 chars with `truncated: true`; upstream 404 → 502.

Chat function (shipped bundle, no API key): streams the built-in fallback
answer ending in `[DONE]` with `webSearch` both false and true — the
no-key path is unchanged and cannot break.

Health function: returns `{status:"ok", hasApiKey:false}` without a key, as
before.

## Zip verification (extracted and grepped)
- Protected items all present: `privacy.html`, `terms.html`,
  `manifest.webmanifest`, `_headers` (manifest MIME + TikTok rules intact),
  `tiktokRwks3Vi4TZ0BW1tEwuUOrwgLTQpQjXB9.txt` (verification value intact),
  `sw.js`, `auth/tiktok/callback/index.html`, 4 icons, 2 screenshots,
  `netlify.toml` (now with the fetch-url redirect), all 5 `/api` functions.
- Truth-pass greps: `Delaware` 0 · `3.8 Flash` 0 · `4 Argon` 0 · `8.4%` 0 ·
  `0xANT7` 0 · `Mabelvale` present · `Gemini 2.5` present.
- New bundle referenced by `index.html`: `index-u3IXAs0x.js`; the client
  bundle contains the `/api/fetch-url` call, the "Reading link…" state, and
  the `webSearch` wiring; `chat-stream.mjs` contains the `googleSearch` tool.

## Not verified — must be confirmed by the live deploy check
1. **A real grounded answer**: Web toggle ON with the production
   `GEMINI_API_KEY` — confirm the answer streams, a `**Sources:**` list with
   real titles/URLs appears, and toggling OFF returns ungrounded answers.
   (Locally there is no key, so the grounded path itself is untested; only
   its failure fallback is.)
2. **A real URL read on Netlify**: paste a link to a public page (e.g. a news
   article) and confirm "Reading link…" appears and the answer uses the page
   content. Locally this is blocked by the sandbox's fake-IP DNS (see
   above), which Netlify's resolvers do not have.
3. **Grounding + non-default models**: if a user picks Gemini 2.5 Pro / Flash
   Lite with Web ON and grounding is unsupported for that model, the server
   silently falls back to an ungrounded answer — confirm that's the observed
   behavior rather than an error.
4. **Dev-server parity**: `src-project/server.ts` (the local Express dev
   server) was intentionally not changed — `/api/fetch-url` and grounding
   exist only in the Netlify functions, matching where production traffic
   goes. In AI Studio dev preview the link read will 404 and the client will
   simply proceed without page context (by design).
