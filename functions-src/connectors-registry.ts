// House connector registry for Anthony Asi — wiring branch feat/connector-wiring.
// Source of truth for states: ~/workspace/launch-ops/connector-wiring-4apps/MATRIX.md
// (Dec 29, 2026) and ~/workspace/launch-ops/connector-duplication/STATUS.md (Dec 26, 2026).
//
// TEAM ACCESS (Tony's order, Dec 30, 2026): the whole team's connector access
// runs through the house Secure Vault pattern. Credential VALUES live only in
// the vault / platform env stores. This file — and every repo in the house —
// holds env-var NAMES and per-connector status ONLY. Never commit a value.
//
// HONESTY RULE: a connector is labeled SEATED-PROVEN only where a proof call
// landed (Dec 26, 2026 duplication run, app-side reads). SPEC-ONLY means the
// integration route exists on paper and nothing has been seated or proven in
// this app. BLOCKED names the blocker. Nothing in this file makes a connector
// "active" by being listed.
//
// This registry EXTENDS the repo's existing status layer
// (functions-src/connectors-core.ts, 7 business-stack services with live
// read checks) — it does not replace it.

export type ConnectorRoute =
  | 'provider-api' // provider REST API, house API key (env name below)
  | 'hosted-mcp' // provider-hosted MCP endpoint, app backend connects server-side
  | 'local-mcp' // MCP server on the house seat; apps use its MCP/HTTP face
  | 'keyless' // public read lane, no credential exists
  | 'platform-oauth' // Muse platform OAuth connection; not copyable into an app
  | 'repo-native'; // already implemented in this repo (connectors-core.ts)

export type HouseState =
  | 'SEATED-PROVEN' // seated into the app env + app-side proof PASS (Dec 26, 2026)
  | 'SEATED-UNPROVEN' // seated into the app env, proof not PASS yet
  | 'IMPLEMENTED-IN-REPO' // status-check implemented in connectors-core.ts
  | 'SPEC-ONLY' // route documented, nothing seated/proven in this app
  | 'BLOCKED' // named blocker in `blocker`
  | 'EXCLUDED'; // never wire (owner ruling or by design)

export interface HouseConnector {
  id: string;
  name: string;
  route: ConnectorRoute;
  /** Env-var NAMES only. Values seat via the Secure Vault flow, never in code. */
  envNames: string[];
  state: HouseState;
  blocker?: string;
  note?: string;
}

const api = (
  id: string,
  name: string,
  envNames: string[],
  state: HouseState,
  extra?: Partial<HouseConnector>
): HouseConnector => ({ id, name, route: 'provider-api', envNames, state, ...extra });

export const HOUSE_CONNECTORS: HouseConnector[] = [
  // --- Already implemented in this repo's status layer (connectors-core.ts) ---
  { id: 'shopify', name: 'Shopify', route: 'repo-native', envNames: ['SHOPIFY_STORE_DOMAIN', 'SHOPIFY_ADMIN_TOKEN'], state: 'IMPLEMENTED-IN-REPO' },
  { id: 'supabase', name: 'Supabase', route: 'repo-native', envNames: ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'], state: 'IMPLEMENTED-IN-REPO' },
  { id: 'github', name: 'GitHub (app token)', route: 'repo-native', envNames: ['GITHUB_TOKEN'], state: 'IMPLEMENTED-IN-REPO' },
  { id: 'stripe', name: 'Stripe', route: 'repo-native', envNames: ['STRIPE_SECRET_KEY'], state: 'IMPLEMENTED-IN-REPO', note: 'Repo status check uses the app env. House custom-connector credential route is BLOCKED-CREDENTIAL-ROUTE (authd 403) — real values seat via the Secure Vault flow into the platform env store.' },
  { id: 'twilio', name: 'Twilio', route: 'repo-native', envNames: ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN'], state: 'IMPLEMENTED-IN-REPO', note: 'Same vault-flow note as stripe: house connector route is BLOCKED-CREDENTIAL-ROUTE from the Muse seat.' },

  // --- Seated into Anthony Asi with app-side proof PASS (Dec 26, 2026) ---
  api('venice', 'Venice', ['VENICE_API_KEY'], 'SEATED-PROVEN'),
  api('groq', 'Groq', ['GROQ_API_KEY'], 'SEATED-PROVEN', { note: 'Needs a normal app User-Agent; bare library UA gets a Cloudflare 1010.' }),
  api('openrouter', 'OpenRouter', ['OPENROUTER_API_KEY'], 'SEATED-PROVEN'),
  api('unorouter', 'UnoRouter', ['UNOROUTER_API_KEY'], 'SEATED-PROVEN'),
  api('deepseek', 'DeepSeek', ['DEEPSEEK_API_KEY'], 'SEATED-PROVEN', { note: 'Chat calls spend account balance; model-list reads are free.' }),
  api('elevenlabs', 'ElevenLabs (voice)', ['ELEVENLABS_API_KEY'], 'SEATED-PROVEN', { note: 'House voice lane. PRIORITY wiring per Tony, Dec 30, 2026 — see functions-src/voice-elevenlabs.ts. Audiobooks NEVER route to ElevenLabs (owner ruling, Nov 4, 2026).' }),
  api('netlify', 'Netlify', ['NETLIFY_TOKEN'], 'SEATED-PROVEN', { note: 'Read-first by house ruling.' }),
  api('namesilo', 'NameSilo', ['NAMESILO_API_KEY'], 'SEATED-PROVEN'),
  api('mapquest', 'MapQuest', ['MAPQUEST_API_KEY'], 'SEATED-PROVEN'),
  api('cloudflare', 'Cloudflare', ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID'], 'SEATED-PROVEN', { note: 'CLOUDFLARE_ACCOUNT_ID is a scope value, not a secret.' }),
  api('huggingface', 'Hugging Face', ['HUGGINGFACE_API_TOKEN'], 'SEATED-PROVEN'),
  api('facebook-graph', 'Facebook Graph', ['FACEBOOK_GRAPH_TOKEN'], 'SEATED-PROVEN', { note: 'Reach is page-scoped until Business Settings assigns the rest.' }),
  api('printful', 'Printful', ['PRINTFUL_API_TOKEN'], 'SEATED-PROVEN'),
  api('square', 'Square', ['SQUARE_ACCESS_TOKEN'], 'SEATED-PROVEN', { note: 'READ/STATUS ONLY — the Square money rail is CLOSED (owner ruling, Oct 26, 2026).' }),

  // --- Seated, proof not PASS ---
  api('brevo', 'Brevo', ['BREVO_API_KEY'], 'SEATED-UNPROVEN', { blocker: 'Provider IP allowlist rejects this egress (401). Owner step: add egress IPs at app.brevo.com/security/authorised_ips or lift the check.' }),
  api('nvidia', 'NVIDIA Build API', ['NVIDIA_API_KEY'], 'SEATED-UNPROVEN', { blocker: 'Credential accepted (models read OK); app-side proof inconclusive (route timeouts); helper proof model retired 2026-11-18. Evaluation-only terms.' }),
  api('abliteration', 'Abliteration', ['ABLITERATION_API_KEY'], 'SEATED-UNPROVEN', { blocker: 'Host timed out on every proof attempt Dec 26; proof owed since Dec 13, 2026.' }),

  // --- Live lanes with no app-env key (MCP / keyless / rig-side) ---
  { id: 'agentpit', name: 'AgentPit', route: 'hosted-mcp', envNames: [], state: 'SPEC-ONLY', note: 'Hosted MCP server, live on the house side. Paper-trading lane only — live trading is HELD (owner ruling, Nov 18, 2026).' },
  { id: 'house-properties', name: 'House Properties MCP', route: 'local-mcp', envNames: [], state: 'SPEC-ONLY', note: 'Local MCP server on the house seat; apps use its MCP/HTTP face, not env.' },
  { id: 'literature', name: 'Literature MCP', route: 'local-mcp', envNames: [], state: 'SPEC-ONLY', note: 'Local MCP server over keyless public lanes.' },
  { id: 'mesh', name: 'Mesh Cloud MCP', route: 'local-mcp', envNames: [], state: 'SPEC-ONLY', note: 'Local MCP server present on the house seat; no client proof run on record.' },
  { id: 'antcoin', name: 'AntCoin Chain Data', route: 'keyless', envNames: [], state: 'SPEC-ONLY', note: 'Keyless public lanes (GoPlus / Robinhood Chain RPC / GeckoTerminal). Read-only; never trades.' },
  { id: 'kraken', name: 'Kraken (public market data)', route: 'keyless', envNames: [], state: 'SPEC-ONLY', note: 'Keyless public API. Read-only by design; never trades. Probed by connectors-health.ts.' },
  { id: 'modal', name: 'Modal', route: 'provider-api', envNames: ['MODAL_TOKEN_ID', 'MODAL_TOKEN_SECRET'], state: 'SPEC-ONLY', note: 'Rig-side pair BY DESIGN — never seat into a web app env. Apps reach Modal through the house media-engine lane.' },
  { id: 'runway', name: 'Runway', route: 'platform-oauth', envNames: [], state: 'SPEC-ONLY', note: 'Runs through the Muse platform runway_mcp connector (hosted MCP, OAuth). No key exists to copy; generations burn account credits behind the pre-check.' },

  // --- Connected on the Muse side Dec 29–30, 2026; app-side is spec until built ---
  { id: 'instaport', name: 'Instaport', route: 'hosted-mcp', envNames: [], state: 'SPEC-ONLY', note: 'Hosted MCP endpoint https://mcp.instaport.ai/mcp. Connected + market-data proof call PASSED on the Muse side Dec 29, 2026 (securities search, live data). Portfolio side UNPROVEN (list_portfolios not exposed). App-side auth arrangement is an open item — no key invented. Read-only research; never trades. Full spec: ~/workspace/launch-ops/instaport-wiring/WIRING-SPEC.md.' },
  { id: 'webcad', name: 'WebCAD (Web Caddy)', route: 'platform-oauth', envNames: [], state: 'SPEC-ONLY', note: 'Connected on the Muse side Dec 30, 2026 (Tony). Muse-side access is the connector CLI (/opt/hatch/bin/webcad-connector-cli); the connector doc states NO app-side API/MCP route, so an app integration needs WebCAD\u2019s own account/API arrangement — none invented here. Plain-language 3D part/assembly design, STEP export; account credits apply.' },

  // --- BLOCKED (credential seating / provider / lane blockers; see MATRIX.md) ---
  api('activecampaign', 'ActiveCampaign', ['ACTIVECAMPAIGN_API_KEY', 'ACTIVECAMPAIGN_API_URL'], 'BLOCKED', { blocker: 'NOT_SEATED — seat via Secure Vault flow.' }),
  api('ahrefs', 'Ahrefs', ['AHREFS_API_KEY'], 'BLOCKED', { blocker: 'NOT_SEATED — seat via Secure Vault flow.' }),
  api('backblaze-b2', 'Backblaze B2', ['B2_APPLICATION_KEY_ID', 'B2_APPLICATION_KEY'], 'BLOCKED', { blocker: 'NOT_SEATED — seat via Secure Vault flow.' }),
  api('basecamp', 'Basecamp', ['BASECAMP_ACCESS_TOKEN'], 'BLOCKED', { blocker: 'NOT_SEATED — seat via Secure Vault flow.' }),
  api('call-e', 'CALL-E (AI Rudder)', ['CALL_E_API_KEY'], 'BLOCKED', { blocker: 'NOT_SEATED — seat via Secure Vault flow.' }),
  api('intercom', 'Intercom', ['INTERCOM_ACCESS_TOKEN'], 'BLOCKED', { blocker: 'NOT_SEATED — seat via Secure Vault flow.' }),
  api('mailerlite', 'MailerLite', ['MAILERLITE_API_KEY'], 'BLOCKED', { blocker: 'NOT_SEATED — seat via Secure Vault flow.' }),
  api('meta-model-api', 'Meta Model API', ['META_MODEL_API_KEY'], 'BLOCKED', { blocker: 'NOT_SEATED — seat via Secure Vault flow when Tony names it.' }),
  api('tailscale-api', 'Tailscale API', ['TAILSCALE_API_KEY'], 'BLOCKED', { blocker: 'NOT_SEATED — seat via Secure Vault flow.' }),
  api('neon', 'Neon', ['NEON_API_KEY'], 'SPEC-ONLY', { note: 'Credential seated in authd and retrievable; live proof inconclusive (API host timeouts Dec 26). AA\u2019s data layer is Supabase today — seat into this app only if a lane is built to consume it, then run one proof read.' }),
  api('gemini', 'Gemini (Google AI Studio)', ['GEMINI_API_KEY'], 'BLOCKED', { blocker: 'BLOCKED-CREDENTIAL-ROUTE — authd policy block (recorded in this codebase as S693585). Seat the real value via the Secure Vault flow into the target env.' }),
  api('atlassian', 'Atlassian', ['ATLASSIAN_API_TOKEN'], 'BLOCKED', { blocker: 'Credential seated but REJECTED — verify 401 (token expired). Re-seat via vault flow.' }),
  api('hackerone', 'HackerOne', ['HACKERONE_API_USERNAME', 'HACKERONE_API_TOKEN'], 'BLOCKED', { blocker: 'Credential seated but REJECTED — 401. Stored value is a raw token; needs the combined Basic-form re-seat via Secure Vault (standing owner packet D-2).' }),
  api('deepgram', 'Deepgram', ['DEEPGRAM_API_KEY'], 'BLOCKED', { blocker: 'DEAD — verify 401 twice Dec 26, 2026. Seated value is likely the key ID, not the one-time secret; owner re-seat via vault.' }),
  api('devpost', 'Devpost', ['DEVPOST_API_KEY'], 'BLOCKED', { blocker: 'Credential seated but REJECTED — hosted MCP endpoint 403. Team-side registration check owed.' }),
  api('bugcrowd', 'Bugcrowd', ['BUGCROWD_API_TOKEN'], 'BLOCKED', { blocker: 'NOT_SEATED — mint + seat is a browser item (Dec 29: saved web password rejected; no Google sign-in door on either portal).' }),
  api('intigriti', 'Intigriti', ['INTIGRITI_API_TOKEN'], 'BLOCKED', { blocker: 'NOT_SEATED — a PAT was minted in the web account Dec 29, 2026 but its value was never captured; capture/seat via the vault flow.' }),
  api('yeswehack', 'YesWeHack', ['YESWEHACK_API_TOKEN'], 'BLOCKED', { blocker: 'NOT_SEATED — hunter accounts cannot mint PATs at the provider (role-gated to program/business roles).' }),
  api('tigris', 'Tigris', ['TIGRIS_ACCESS_KEY_ID', 'TIGRIS_SECRET_ACCESS_KEY'], 'BLOCKED', { blocker: 'No credential registered because the Tigris account does not exist yet — signup first, then vault seating.' }),
  api('hackenproof', 'HackenProof', ['HACKENPROOF_API_KEY'], 'BLOCKED', { blocker: 'Docs-only scaffold — no live API lane built. Env name is PROPOSED, not seated.' }),
  api('kaggle', 'Kaggle', ['KAGGLE_API_TOKEN'], 'BLOCKED', { blocker: 'Docs-only scaffold — no live API lane built. Env name is PROPOSED, not seated.' }),
  { id: 'webagent', name: 'Web Agent (Lenovo)', route: 'local-mcp', envNames: [], state: 'BLOCKED', blocker: 'Host lane, not an app credential. The Lenovo host is dark per the standing record — host on/unlocked/Tailscale-connected clears it.' },


  // --- Connected on the Muse side Dec 30, 2026 — SPEC-ONLY in this app ---
  { id: 'prophecy_ai', name: 'Prophecy AI', route: 'platform-oauth', envNames: [], state: 'SPEC-ONLY', note: 'Sports data across MLB, NFL, NBA and NHL: schedules, standings, lineups, team and player stats, box scores. Tony flagged it Dec 30, 2026 as a priority lane for the prediction and trading desks — read-only research input to the prediction desk; never a trade signal by itself and never advice copy. Connected on the Muse side Dec 30, 2026 (Tony). Muse platform connection only — no app-side API/MCP route established for this app, no env names or capabilities invented. SPEC-ONLY.' },
  { id: 'fizzy', name: 'Fizzy', route: 'platform-oauth', envNames: [], state: 'SPEC-ONLY', note: 'Connected on the Muse side Dec 30, 2026 (Tony). Muse platform connection only — no app-side API/MCP route established for this app, no env names or capabilities invented. SPEC-ONLY. Boards and cards project tracking.' },
  { id: 'wix', name: 'Wix', route: 'platform-oauth', envNames: [], state: 'SPEC-ONLY', note: 'Connected on the Muse side Dec 30, 2026 (Tony). Muse platform connection only — no app-side API/MCP route established for this app, no env names or capabilities invented. SPEC-ONLY. Website management lane. Backup only — house properties serve through Obsidian City.' },
  { id: 'typeform', name: 'Typeform', route: 'platform-oauth', envNames: [], state: 'SPEC-ONLY', note: 'Connected on the Muse side Dec 30, 2026 (Tony). Muse platform connection only — no app-side API/MCP route established for this app, no env names or capabilities invented. SPEC-ONLY. Forms and surveys, response analysis.' },
  { id: 'partypal', name: 'PartyPal', route: 'platform-oauth', envNames: [], state: 'SPEC-ONLY', note: 'Connected on the Muse side Dec 30, 2026 (Tony). Muse platform connection only — no app-side API/MCP route established for this app, no env names or capabilities invented. SPEC-ONLY. Party planning: invitations, guest responses, budgets, vendors.' },
  { id: 'peristyle_grocery_cart', name: 'Peristyle Grocery Cart', route: 'platform-oauth', envNames: [], state: 'SPEC-ONLY', note: 'Connected on the Muse side Dec 30, 2026 (Tony). Muse platform connection only — no app-side API/MCP route established for this app, no env names or capabilities invented. SPEC-ONLY. Recipes and meal plans matched to Kroger or Walmart products, pantry tracking.' },
  { id: 'dmi_tools', name: 'DMI Tools', route: 'platform-oauth', envNames: [], state: 'SPEC-ONLY', note: 'Connected on the Muse side Dec 30, 2026 (Tony). Muse platform connection only — no app-side API/MCP route established for this app, no env names or capabilities invented. SPEC-ONLY. Diamond core drill bit catalog search, availability and retail pricing — field business lane.' },
  { id: 'within', name: 'Within', route: 'platform-oauth', envNames: [], state: 'SPEC-ONLY', note: 'Connected on the Muse side Dec 30, 2026 (Tony). Muse platform connection only — no app-side API/MCP route established for this app, no env names or capabilities invented. SPEC-ONLY. Live stock, prices, sizes and delivered cost from independent boutiques.' },
  { id: 'withings', name: 'Withings', route: 'platform-oauth', envNames: [], state: 'SPEC-ONLY', note: 'Connected on the Muse side Dec 30, 2026 (Tony). Muse platform connection only — no app-side API/MCP route established for this app, no env names or capabilities invented. SPEC-ONLY. Health measurements: weight, blood pressure, heart rate, steps, sleep, workouts, ECG.' },
  { id: 'estimatekit', name: 'EstimateKit', route: 'platform-oauth', envNames: [], state: 'SPEC-ONLY', note: 'Connected on the Muse side Dec 30, 2026 (Tony). Muse platform connection only — no app-side API/MCP route established for this app, no env names or capabilities invented. SPEC-ONLY. Customers, estimates from templates and price books, jobs and invoices — field business lane.' },
  { id: 'gift_genius', name: 'Gift Genius', route: 'platform-oauth', envNames: [], state: 'SPEC-ONLY', note: 'Connected on the Muse side Dec 30, 2026 (Tony). Muse platform connection only — no app-side API/MCP route established for this app, no env names or capabilities invented. SPEC-ONLY. Gift ideas by interest, occasion and budget.' },
  { id: 'playdrop', name: 'PlayDrop', route: 'platform-oauth', envNames: [], state: 'SPEC-ONLY', note: 'Connected on the Muse side Dec 30, 2026 (Tony). Muse platform connection only — no app-side API/MCP route established for this app, no env names or capabilities invented. SPEC-ONLY. Browser game publishing, shareable play links, leaderboards/saves/multiplayer SDK.' },
  { id: 'wigoo', name: 'Wigoo', route: 'platform-oauth', envNames: [], state: 'SPEC-ONLY', note: 'Connected on the Muse side Dec 30, 2026 (Tony). Muse platform connection only — no app-side API/MCP route established for this app, no env names or capabilities invented. SPEC-ONLY. Travel eSIM plans by country and region.' },
  { id: 'help_me_find_jobs', name: 'Help Me Find Jobs', route: 'platform-oauth', envNames: [], state: 'SPEC-ONLY', note: 'Connected on the Muse side Dec 30, 2026 (Tony). Muse platform connection only — no app-side API/MCP route established for this app, no env names or capabilities invented. SPEC-ONLY. US job listings search, bookmarks, application tracking.' },

  // --- EXCLUDED — never wire ---
  api('cursor-grok', 'Cursor Grok', [], 'EXCLUDED', { note: 'REMOVED by owner order Nov 5, 2026 (xAI retired). Never re-seat.' }),
  api('xai', 'xAI', ['XAI_API_KEY'], 'EXCLUDED', { note: 'REMOVED by owner order Nov 5, 2026. Legacy XAI_API_KEY slots in app code stay empty.' }),
  { id: 'kdp', name: 'Amazon KDP', route: 'provider-api', envNames: [], state: 'EXCLUDED', note: 'No KDP API exists by Amazon\u2019s design — dashboard + local report parser only. Nothing to wire.' },
];

export const HOUSE_CONNECTOR_IDS = HOUSE_CONNECTORS.map((c) => c.id);
export const houseConnector = (id: string): HouseConnector | undefined =>
  HOUSE_CONNECTORS.find((c) => c.id === id);
