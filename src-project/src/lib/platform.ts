/**
 * Platform context detection — is this page running inside the
 * Android app (the Play-distributed TWA) or in an ordinary browser?
 *
 * WHY THIS MATTERS (Google Play Payments policy — see
 * play-store-readiness.md §5, "Route D"): the Pro paywall's purchase
 * path may exist ONLY on the open web. Inside the TWA there must be
 * no Subscribe CTA, no checkout link, and no messaging steering users
 * to an external payment — the paywall shows a neutral informational
 * state instead, and Pro is simply on for people who already have it.
 * This module is the single place that decides which world we're in,
 * so the paywall (and anything like it later) never re-implements
 * the check ad hoc.
 *
 * Detection, in order of reliability:
 *  1. `document.referrer` starting with `android-app://` — the
 *     canonical signal Chrome sets when a page runs inside a Trusted
 *     Web Activity.
 *  2. A session flag: once the android-app referrer has been seen we
 *     remember it for the rest of the session, because in-app
 *     navigation replaces the referrer and a first-load signal must
 *     stick.
 *  3. display-mode `standalone` / `fullscreen` / `minimal-ui`
 *     combined with an Android user agent — a TWA always runs in one
 *     of these modes, while this site's ordinary browser visits run
 *     in `browser` mode and don't match.
 */

const TWA_SESSION_KEY = 'anthony_asi_twa_context_v1';

function referrerSaysTwa(): boolean {
  try {
    return (
      typeof document !== 'undefined' &&
      typeof document.referrer === 'string' &&
      document.referrer.startsWith('android-app://')
    );
  } catch {
    return false;
  }
}

function displayModeSaysApp(): boolean {
  try {
    const appModes = ['fullscreen', 'standalone', 'minimal-ui'];
    const inAppMode = appModes.some((mode) =>
      window.matchMedia(`(display-mode: ${mode})`).matches,
    );
    const isAndroid = /Android/i.test(navigator.userAgent);
    return inAppMode && isAndroid;
  } catch {
    return false;
  }
}

/**
 * True when the app is running inside the Android TWA/app context.
 * The purchase path (paywall Subscribe flow, and any future buy
 * surface) MUST be suppressed whenever this returns true.
 */
export function isTwaContext(): boolean {
  if (referrerSaysTwa()) {
    try {
      sessionStorage.setItem(TWA_SESSION_KEY, '1');
    } catch {
      // storage unavailable — the live signals below still apply
    }
    return true;
  }
  try {
    if (sessionStorage.getItem(TWA_SESSION_KEY) === '1') return true;
  } catch {
    // fall through to the live display-mode signal
  }
  return displayModeSaysApp();
}
