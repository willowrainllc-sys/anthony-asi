// USER-FACING CONNECT SURFACE — SPEC for Anthony Asi.
// Tony's order, Dec 30, 2026 (~00:17 CST): the apps must also show the
// connectors openly so END USERS can connect THEIR OWN accounts
// independently, alongside Tony's house accounts (which stay tied to his
// accounts). This file is the spec + classification stub for that surface.
// STATE: SPEC-ONLY. No UI exists in this repo for it yet; nothing here is
// live, and no provider capability is claimed beyond what the MATRIX
// (~/workspace/launch-ops/connector-wiring-4apps/MATRIX.md) supports.
//
// Design (when built):
//  - A "Connect your accounts" screen lists PER-USER-CONNECTABLE services.
//    Each runs the APP'S OWN OAuth app for that provider (client id/secret
//    seated server-side via the Secure Vault flow; env NAMES only in code).
//    The user's resulting token is stored server-side, scoped to that user —
//    never in browser storage, never returned to the client.
//  - HOUSE-ACCOUNT-ONLY lanes never appear on the user screen. They run on
//    Tony's house credentials, seated by the vault flow, and end users get
//    the FEATURE (chat, voice, market data), not the account.
//  - Platform-OAuth system connectors (Gmail, GitHub, Spotify, ...) are
//    Muse-platform connections: they are NOT copyable into this app. A
//    user-facing entry for the same SERVICE means the app builds its own
//    OAuth client for that provider — a separate per-service build, listed
//    in the MATRIX build sequence, not a switch flipped here.

export type UserConnectClass = 'per-user-connectable' | 'house-account-only';

/** Services an end user can connect with their own account, once the app's
 *  own OAuth app for that provider is built + seated (per-service build). */
export const PER_USER_CONNECTABLE: Array<{ service: string; via: string }> = [
  { service: 'google-suite', via: 'App-owned Google OAuth app (Gmail, Calendar, Drive, Docs, Tasks) — sensitive/restricted scopes need Google app verification.' },
  { service: 'github', via: 'App-owned GitHub OAuth app. (This repo already status-checks a house GITHUB_TOKEN; per-user GitHub is a separate OAuth flow.)' },
  { service: 'spotify', via: 'App-owned Spotify OAuth app.' },
  { service: 'shopify', via: 'Per-store OAuth / custom-app token per user store. (House store is already wired repo-native in connectors-core.ts.)' },
  { service: 'meta-social', via: 'App-owned Meta OAuth app (Facebook / Instagram / Threads) — subject to Meta app review and per-permission approval.' },
  { service: 'canva', via: 'App-owned Canva Connect OAuth app.' },
  { service: 'instaport', via: 'Per-user only if Instaport offers end-user account linking for third-party apps — NOT established on record. Until Instaport confirms it, Instaport stays house-account research data. No capability invented.' },
];

/** Lanes that stay on Tony's house accounts. Users get the feature, never
 *  the account. Includes every API-key lane in connectors-registry.ts and
 *  every MCP/keyless lane (no per-user account exists to connect). */
export const HOUSE_ACCOUNT_ONLY: Array<{ service: string; why: string }> = [
  { service: 'llm-lanes (venice, groq, openrouter, unorouter, deepseek)', why: 'House API keys power the app\u2019s own brain; billed to the house.' },
  { service: 'elevenlabs', why: 'House voice lane; users get spoken replies, not the ElevenLabs account. Audiobooks never route here (owner ruling, Nov 4, 2026).' },
  { service: 'media-and-infra (huggingface, netlify, namesilo, mapquest, cloudflare, facebook-graph, printful)', why: 'House operations lanes; no end-user account concept applies.' },
  { service: 'square', why: 'Read/status only — the Square money rail is CLOSED (owner ruling, Oct 26, 2026).' },
  { service: 'mcp-and-keyless (agentpit, house-properties, literature, mesh, antcoin, kraken)', why: 'Server-side lanes with no per-user credential; AgentPit stays paper-only (live trading HELD).' },
  { service: 'webcad', why: 'Muse-side connector only today; no app-side route stated in its connector doc. House-account-only until WebCAD offers an app integration.' },
];

export const USER_CONNECT_SPEC = {
  state: 'SPEC-ONLY' as const,
  houseAccounts: 'Tony\u2019s connector accounts stay tied to his accounts (Secure Vault pattern).',
  userAccounts: 'End users connect their own accounts per service above; tokens stored server-side per user.',
  neverInRepo: 'Credential VALUES never appear in this repo — env-var NAMES only.',
};
