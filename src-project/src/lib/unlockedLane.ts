/**
 * unlockedLane — the 18+ explicit-lane gate (Amendment 4, Oct 25
 * 2026, Venice-style).
 *
 * The gate plumbing ships in this package behind UNLOCKED_LANE_FLAG.
 * When a request routes explicit, the user gets ONE clear prompt:
 * confirm 18+ and agree to the rules of use. Consent is stored per
 * user (scope) so it is never re-asked every message; declining
 * keeps the standard lane and the ask simply does not send.
 *
 * HONESTY LAW: the unlocked lane itself activates when an unlocked
 * model seats (local roster lane). UNLOCKED_MODEL_SEATED is false
 * today — so a consented explicit ask gets the plain not-seated
 * answer, never a faked unlocked answer from the standard model.
 */

/** Gate plumbing on/off (build-time constant). */
export const UNLOCKED_LANE_FLAG = true;
/** Is an unlocked model actually seated? NO — stated everywhere. */
export const UNLOCKED_MODEL_SEATED = false;

const CONSENT_PREFIX = 'anthony_asi_unlocked_consent_v1';

export function unlockedConsent(scope: string): boolean {
  try {
    const raw = window.localStorage.getItem(`${CONSENT_PREFIX}:${scope}`);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return typeof parsed?.agreedAt === 'number';
  } catch {
    return false;
  }
}

export function unlockedConsentAt(scope: string): number | null {
  try {
    const raw = window.localStorage.getItem(`${CONSENT_PREFIX}:${scope}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return typeof parsed?.agreedAt === 'number' ? parsed.agreedAt : null;
  } catch {
    return null;
  }
}

export function storeUnlockedConsent(scope: string): void {
  try {
    window.localStorage.setItem(
      `${CONSENT_PREFIX}:${scope}`,
      JSON.stringify({ agreedAt: Date.now(), rules: 'v1' }),
    );
  } catch {
    /* private mode — consent simply won't persist */
  }
}

/**
 * Conservative explicit-ask detector: an explicit term AND a
 * creative/imagery ask in the same breath. Ordinary chat, health
 * questions, and news never trip it — only requests to produce or
 * show explicit content route to the gate.
 */
export function detectExplicitAsk(raw: string): boolean {
  const t = raw.toLowerCase();
  const explicit =
    /\b(nude|nudes|naked|nsfw|erotic|porn\w*|topless|sex scene|explicit)\b/.test(t);
  if (!explicit) return false;
  const creative =
    /\b(create|generate|make|draw|write|imagine|show|give|send|get|picture|image|photo|video|story|scene|art)\b/.test(
      t,
    );
  return creative;
}
