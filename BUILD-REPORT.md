# BUILD REPORT — "Anthony Asi" AI Studio app → Netlify

Prepared 2026-10-21. Nothing was deployed or published. No real API key was used,
requested, or written anywhere; the only key used in local testing was a dummy
value held in a test process's environment, and a scan of the deploy folder
confirms it contains no key material — only `process.env.GEMINI_API_KEY`
references by name.

## 1. What the original app is

A Vite + React 19 front-end with an Express server (`server.ts`) that served the
built front-end and four API endpoints. All AI calls happen server-side through
the `@google/genai` SDK, keyed by `process.env.GEMINI_API_KEY`. Every endpoint
has a built-in fallback so the app still responds when no key is present or the
Gemini call fails:

| Endpoint | Method | Behaviour |
|---|---|---|
| `/api/health` | GET | JSON `{status, assistant, hasApiKey, timestamp}` |
| `/api/chat/stream` | POST | Server-Sent Events. Body: `{messages: [{role, content, image?: {data, mimeType}}], persona?, model?}`. Streams `data: {"text": "…"}` frames, ends with `data: [DONE]`. Uses `generateContentStream` (default model `gemini-3.8-flash`, persona as system instruction). On error/no key, falls back to a built-in canned "resilient engine" (`generateAnthonyAsiResponse`) streamed 3 words at a time. |
| `/api/tts` | POST | Body `{text, voice?}` → `{audio: <base64 WAV>, mimeType}` via Gemini TTS model `gemini-3.8-flash-lite-tts`. On error/no key returns `{fallback: true}`, which tells the client to use browser SpeechSynthesis. |
| `/api/image/generate` | POST | Body `{prompt, aspectRatio?}` → `{imageUrl}` (data URL) via Gemini image model `gemini-3.1-flash-lite-image`. On error/no key returns a generated SVG "storm concept" data URL with `isConceptGraphic: true`. |

Front-end expectations (from `src/App.tsx`, `src/hooks/useVoiceOutput.ts`):
relative `/api/*` fetches; the chat client reads `response.body.getReader()`,
splits on newlines, parses `data:` frames, treats `[DONE]` as end-of-stream;
the TTS client uses `data.audio` when present and otherwise falls back to
browser speech; the image client uses `data.imageUrl`. All of that is preserved
unchanged — the front-end was not modified at all.

## 2. What was converted

Each Express endpoint is now a Netlify Function using the modern fetch-style
handler (`export default async (req: Request) => Response`):

- `functions-src/health.ts` → function `health`
- `functions-src/chat-stream.ts` → function `chat-stream`
- `functions-src/tts.ts` → function `tts`
- `functions-src/image-generate.ts` → function `image-generate`
- `functions-src/lib.ts` — shared helpers. `DEFAULT_PERSONA`,
  `generateAnthonyAsiResponse`, and `generateStormConceptImage` were copied
  **verbatim** from `server.ts` (extracted programmatically, not retyped), so
  fallback behaviour is identical. Request/response handling is the only thing
  that changed (Express `req.body`/`res.json`/`res.write` → `Request`/`Response`).

Faithfulness details:
- Same model names, same message→Gemini mapping, same system-instruction
  handling, same fallback order (Gemini first, built-in engine second), same
  SSE frame format and `[DONE]` terminator, same 400 responses for missing
  `text`/`prompt`.
- One deliberate, behaviour-preserving change: the Gemini client is constructed
  lazily (first use, only when the key is set) instead of once at process
  start, because functions have no long-lived process start and the SDK graph
  must not load-fail a key-less deployment. When a key exists, behaviour is
  identical.
- Functions are **pre-bundled** with esbuild into single self-contained `.mjs`
  files (the `@google/genai` SDK is inlined, ~1.2–1.8 MB each, well under
  Netlify's function size limits). The deploy folder therefore needs no
  dependency install or build step at deploy time. A `createRequire` banner was
  required for the SDK's CommonJS internals to load under ESM — without it the
  bundle throws "Dynamic require … is not supported".

Routing is in `netlify.toml`: the four `/api/*` paths rewrite (status 200,
forced) to their functions, and `/*` falls back to `/index.html` for the SPA.

## 3. Behaviour differences on Netlify — read this

- **Chat streaming:** Real streaming, with one caveat. The function returns a
  `Response` backed by a `ReadableStream` and enqueues each SSE frame as
  Gemini yields it; Netlify's current Functions runtime supports streaming
  responses for this handler style, and the front-end's reader consumes frames
  incrementally. In local tests the first frame arrived immediately and frames
  arrived incrementally, byte-identical to the Express format. If a given
  Netlify plan/edge path buffers a response, the client still works — frames
  just arrive in bigger batches, because the client tolerates arbitrary
  chunking. What is **not** identical to Express: there is no persistent
  server, so there is nothing to "keep alive" between requests (the
  `Connection: keep-alive` header is still sent, harmlessly).
- **Time limits:** Netlify synchronous functions have a per-invocation time
  limit (10 seconds by default on the free tier; higher/extendable on paid
  plans). The Express server had no platform limit. A very long Gemini
  generation — or a long fallback answer, which paces itself at 20 ms per
  3-word slice — can be cut off mid-stream at the limit. Typical chat replies
  finish in a few seconds and are unaffected.
- **Request size:** Express accepted JSON bodies up to 25 MB; Netlify
  Functions cap request payloads at roughly 6 MB. Chat messages carrying very
  large base64 images can therefore be rejected on Netlify where the original
  server accepted them. Normal photo-size images are fine.
- **Cold starts:** Functions may cold-start (load the ~1.8 MB bundle + SDK) on
  the first request after idle, adding latency the always-on Express server
  didn't have. Warm invocations reuse the process, and the Gemini client is
  cached across them.
- Everything else — endpoints, payloads, fallbacks, persona, models — is the
  same as the original.

## 4. Environment variables the site needs

Set these in Netlify (Site settings → Environment variables) before or right
after deploying. Names only; no values are recorded here.

| Variable | Required | Notes |
|---|---|---|
| `GEMINI_API_KEY` | Yes, for live AI | Read by every function via `process.env.GEMINI_API_KEY`. Without it the site still runs entirely on the built-in fallbacks (canned chat engine, browser TTS, SVG concept images), exactly like the original did key-less. |

`APP_URL` appears in the project's `.env.example`, but nothing in the code
reads it (it was AI Studio hosting metadata); it is **not** needed on Netlify.

## 5. Verified before packaging

- Dependencies installed with Bun (the project's own lockfile tool; npm's
  strict peer resolution rejects this dependency set, Bun installs it as
  authored). `vite build` compiles clean: `dist/index.html` + hashed JS/CSS.
- All four bundled functions were executed locally with Node:
  - No key set: health OK; chat streamed 29 SSE frames ending in `[DONE]`
    with the fallback persona answer; TTS returned `{fallback: true}` and a
    400 for missing text; image returned the SVG concept data URL.
  - Dummy key set: functions constructed the real Gemini client, reached the
    real API, received its "API key not valid" 400, and fell back exactly as
    `server.ts` does — proving the live path is wired end-to-end and only a
    real key is missing.
- Secret scan of `netlify-deploy/`: no key values or placeholders embedded.

## 6. Deploy folder structure (`netlify-deploy/`)

```
netlify-deploy/
├── netlify.toml                  # publish="." , functions dir, /api/* rewrites, SPA fallback
├── index.html                    # built app shell (references /assets/*)
├── assets/
│   ├── index-Cl-pJWvp.js         # built front-end bundle (~298 KB)
│   └── index-D85rZraS.css        # built styles (~56 KB)
└── netlify/
    └── functions/
        ├── health.mjs            # GET  /api/health
        ├── chat-stream.mjs       # POST /api/chat/stream (SSE)
        ├── tts.mjs               # POST /api/tts
        └── image-generate.mjs    # POST /api/image/generate
```

Deploy by uploading this folder as a manual Netlify deploy (drag-and-drop in
the Netlify UI, or `netlify deploy --dir netlify-deploy` — the CLI/API route
is the one that guarantees functions are included with a manual deploy), then
set the `GEMINI_API_KEY` environment variable on the site.

## 7. Working files (not part of the deploy)

- `src-project/` — the unzipped AI Studio source, unmodified (plus
  `node_modules/` and `dist/` from the verification build).
- `functions-src/` — the TypeScript sources the `.mjs` function bundles were
  built from, if the functions ever need to be edited and re-bundled:
  `esbuild functions-src/<name>.ts --bundle --platform=node --target=node20
  --format=esm --banner:js="import { createRequire as __cr } from
  'node:module'; const require = __cr(import.meta.url);"` with
  `@google/genai` resolvable (the workspace root `node_modules` is a symlink
  into `src-project/node_modules` for this purpose).

## 8. Legal pages added (2026-10-21) — not yet deployed

Two static pages were added at the root of the deploy package (files only;
nothing was uploaded or deployed):

- `netlify-deploy/privacy.html` — Privacy Policy. Plain-language: what the
  service is (AI chat assistant by Anthony Asi / Willow Rain Company LLC),
  data handled (chat messages and submitted images/audio are processed via
  third-party AI model APIs, currently Google Gemini), no sale of personal
  data, no advertising trackers sold, chat history/settings live in the
  visitor's own browser local storage, user choices (clear history, don't
  submit sensitive personal information), not directed at children under 13,
  contact willow.rain.llc@gmail.com, effective October 21, 2026.
- `netlify-deploy/terms.html` — Terms of Use. Acceptable use, AI output
  disclaimer (AI-generated, may be inaccurate, not professional advice),
  intellectual property basics, service provided as-is, same contact and
  effective date.

Both match the app's dark storm branding (background `#080b13`, light text,
electric-blue `#38bdf8` headings/links) and link back to `/`.

Once the deploy package is next deployed, they will serve at:

- `https://anthony-asi.netlify.app/privacy.html`
- `https://anthony-asi.netlify.app/terms.html`

Those two URLs are exactly what the TikTok Developer app configuration has
been missing: once the pages are live, they unblock the Privacy Policy URL
and Terms URL fields so the TikTok Developer app ("ANTHONY AI Studio", App ID
7698889685367703560) editor can be saved. One nuance for whoever deploys:
the SPA fallback rewrites `/*` to `/index.html`, but a real static file at
the publish root takes precedence over the rewrite, so the pages will serve
as themselves, not as the app shell.
