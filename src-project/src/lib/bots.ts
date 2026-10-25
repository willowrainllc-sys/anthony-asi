/*
 * Bot Connectors (Amendment 3, Oct 24 2026 — DESIGN.md addendum
 * 18:24 CDT): the connector platform as a USER feature. A user
 * connects the bots they already use; Anthony ASI is the one
 * assistant that plugs into your other bots.
 *
 * HONEST STATES LAW (the addendum's own fence): there is NO session
 * bridge in this build, and nothing here pretends otherwise.
 *   unconnected — a real Connect action.
 *   waiting     — the sign-in handoff card is open.
 *   signing-in  — the user took over: the platform's own sign-in is
 *                 open in their tab; the session will live THERE.
 *   linked      — the user finished sign-in on the platform and said
 *                 so. Anthony records the link on this device only
 *                 and cannot see or verify the platform session —
 *                 the card says exactly that. "Linked" never claims a
 *                 verified live wire.
 * The per-bot session machinery (a real bridge) is backend scope;
 * this module is the roster, the states, and the persistence of the
 * link record — device-local, scoped per user like the Ants crew.
 */

export type BotLinkState = 'unconnected' | 'waiting' | 'signing-in' | 'linked';

export interface BotDef {
  id: string;
  name: string;
  /** The platform's own home — where its sign-in lives. */
  platformUrl: string;
  host: string;
  tagline: string;
  blurb: string;
  /** The bot's OWN official logo, shipped in-package (Amendment 5:
   *  never modified, never recolored — identification only).
   *  Sources logged in grokbot-rebuild/images-src/SOURCES.md. */
  logo: string;
  /** How the untouched asset presents: claude ships a full-bleed
   *  square icon (cover); grok ships a transparent mark that lives
   *  on black (contain, on a black tile — its own brand stage). */
  logoFit: 'cover' | 'contain';
  logoTileBg: string;
}

export const BOT_ROSTER: BotDef[] = [
  {
    id: 'Muse',
    name: 'Muse',
    platformUrl: 'https://claude.ai',
    host: 'claude.ai',
    tagline: 'Anthropic’s assistant',
    blurb:
      'Connect the Muse you already use. Sign in on Claude’s own page — the session stays on Muse, Anthony just keeps the door.',
    logo: '/images/bots/claude.webp',
    logoFit: 'cover',
    logoTileBg: '#D97757',
  },
  {
    id: 'grok',
    name: 'Grok',
    platformUrl: 'https://grok.com',
    host: 'grok.com',
    tagline: 'xAI’s assistant',
    blurb:
      'Connect the Grok you already use. Sign in on Grok’s own page — the session stays on Grok, Anthony just keeps the door.',
    logo: '/images/bots/grok.png',
    logoFit: 'contain',
    logoTileBg: '#000000',
  },
];

/** The roster bot behind a hostname, if any (takeover bar guest chip). */
export function botForHost(hostname: string): BotDef | undefined {
  const h = hostname.replace(/^www\./, '');
  return BOT_ROSTER.find((b) => b.host === h);
}

export interface BotLink {
  botId: string;
  state: BotLinkState;
  linkedAt?: number;
}

/* --------------------------- persistence ----------------------------- */

const BOTS_PREFIX = 'anthony_asi_bot_links_v1';
let botsScope = 'guest';

export function setBotsScope(scope: string): void {
  botsScope = scope || 'guest';
}

export function loadBotLinks(): BotLink[] {
  try {
    const raw = window.localStorage.getItem(`${BOTS_PREFIX}:${botsScope}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as BotLink[]) : [];
  } catch {
    return [];
  }
}

export function saveBotLinks(links: BotLink[]): void {
  try {
    window.localStorage.setItem(`${BOTS_PREFIX}:${botsScope}`, JSON.stringify(links));
  } catch {
    /* storage full/blocked — link records are best-effort local */
  }
}

export function botLinkState(links: BotLink[], botId: string): BotLinkState {
  return links.find((l) => l.botId === botId)?.state ?? 'unconnected';
}
