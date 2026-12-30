# Connector wiring — Anthony Asi (branch `feat/connector-wiring`)

Built Dec 30, 2026 under Tony's direct orders (Dec 29 ~23:46–23:57 CST and
Dec 30 ~00:07–00:17 CST): wire every house connector into the backends of
Anthony Asi, Anthony Uncensored, Freechat, and Vision; ElevenLabs voice is a
priority item; the team reaches connectors through the Secure Vault; end
users get their own connect surface alongside Tony's house accounts.

**Nothing in this branch is deployed or merged.** States below are the
honest house states from the MATRIX
(`~/workspace/launch-ops/connector-wiring-4apps/MATRIX.md`, Dec 29, 2026) and
the connector-duplication STATUS board (Dec 26, 2026). A connector is never
"active" in this app just because it is listed.

## What already existed in this repo

- `functions-src/connectors-core.ts` + `connectors.ts` — a read-only
  status-check layer for 7 business-stack services (shopify, printful,
  square, twilio, stripe, github, supabase), keys from env, exposed at
  `/api/connectors/:name` and `?service=all`. Present on `main` AND on
  `feat/mcp-api-wrapper` (identical connector files; the feat branch is an
  older snapshot of the rest of the tree — smaller `lib.ts`/`chat-stream.ts`,
  no `ideavo.ts`). This branch therefore builds on **main**, extending the
  existing layer instead of duplicating it.
- The Dec 26, 2026 duplication run seated 14 connectors into the app env
  with app-side proof PASS (venice, groq, openrouter, unorouter, deepseek,
  elevenlabs, netlify, namesilo, mapquest, cloudflare, huggingface,
  facebook-graph, printful, square) and 3 more seated-unproven (brevo,
  nvidia, abliteration). Caveat from that run: the local `.env` holds
  authd **surrogates** — production (Netlify) env needs the real values
  seated through the Secure Vault flow; surrogates do not deploy.

## What this branch adds

| File | What it is |
|---|---|
| `functions-src/connectors-registry.ts` | The full house connector registry for this app: every MATRIX connector with its integration route, env-var NAMES only, and honest state (SEATED-PROVEN / SEATED-UNPROVEN / IMPLEMENTED-IN-REPO / SPEC-ONLY / BLOCKED with the blocker named / EXCLUDED). Header encodes the Secure Vault team-access pattern. |
| `functions-src/connectors-health.ts` | Health endpoint: real reads for keyless lanes (Kraken, AntCoin), reachability ping for the hosted Instaport MCP, env-presence (names only) for API-key lanes, NOT-PROBED-HERE for MCP lanes that are probed from the house seat. |
| `functions-src/voice-elevenlabs.ts` | ElevenLabs voice function (`POST /api/voice`): `speak` (TTS stream) + `transcribe` (STT) for the chat surface. Credential env name `ELEVENLABS_API_KEY` only. Audiobooks never route to ElevenLabs (owner ruling, Nov 4, 2026). |
| `functions-src/connectors-user-connect.ts` | SPEC for the user-facing connect surface: which services are per-user-connectable (app-owned OAuth per service) vs house-account-only. SPEC-ONLY — no UI exists yet; no provider capability claimed beyond the MATRIX. |
| `docs/CONNECTOR-WIRING.md` | This file. |

## Team access (Secure Vault pattern)

Per Tony's Dec 30, 2026 order, the whole team gets these connectors on the
backend through the house Secure Vault so each teammate can update their
own systems and the big-four apps with the same set. Repos hold env NAMES
and status only; values move exclusively through vault flows. This branch
follows that rule — no credential value appears in any file here.

## Remaining gaps for this app

- Merge + deploy decisions are Tony's. AA production deploy is separately
  gated (hosting decision Q26) and production env seating needs real
  values via the vault flow.
- Instaport app-side auth arrangement does not exist on record yet
  (Instaport's backend-use terms + vault seating); portfolio side unproven.
- 23 connectors stay BLOCKED for the reasons named in the registry
  (vault-flow seating, rejected/dead credentials, provider-side mint
  limits, no-lane scaffolds, Lenovo host down).
- The 3 SEATED-UNPROVEN proofs (brevo / nvidia / abliteration) still need
  their clearing steps, named per connector in the registry.
- User-connect UI is spec-only until the per-service OAuth apps are built.
