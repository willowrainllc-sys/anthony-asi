/*
 * Anthony ASI — first-party cookie system (owner order, Oct 24 2026:
 * modelled on the Grok/xAI consent pattern from the owner's screenshots).
 *
 * Categories (disclosed in privacy.html#cookies):
 *  - ESSENTIAL  — always on, never a choice: aa_consent holds the consent
 *    record itself; Supabase auth owns its own session cookies on its
 *    domain. Nothing in this module can switch the essential ones off.
 *  - FUNCTIONAL — only with consent: aa_prefs (theme + default model) and
 *    aa_progress (usage counters + progress mirror). The mirror exists so
 *    counters survive browsers that drop site storage, and so a returning
 *    device can restore them — it mirrors localStorage, never replaces it.
 *  - ANALYTICS  — opt-in flag only. No third-party analytics provider is
 *    wired into the app today, so accepting analytics records the
 *    permission and collects nothing until one is — the copy says exactly
 *    that. First-party, AA domains only; nothing here talks to a tracker.
 *
 * All cookies: path=/, SameSite=Lax, 180-day max age, Secure on https.
 */

export interface ConsentRecord {
  v: 1;
  /** epoch ms the choice was made */
  ts: number;
  functional: boolean;
  analytics: boolean;
  /** how the choice was made */
  via: 'accept-all' | 'reject-all' | 'settings' | 'dismiss';
}

const CONSENT_COOKIE = 'aa_consent';
const PREFS_COOKIE = 'aa_prefs';
const PROGRESS_COOKIE = 'aa_progress';
const MAX_AGE = 60 * 60 * 24 * 180;

function secureFlag(): string {
  return typeof window !== 'undefined' && window.location.protocol === 'https:' ? '; Secure' : '';
}

function setCookie(name: string, value: string, maxAge = MAX_AGE): void {
  try {
    document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secureFlag()}`;
  } catch {
    /* cookies blocked — localStorage remains the source of truth */
  }
}

function getCookie(name: string): string | null {
  try {
    const prefix = `${name}=`;
    for (const part of document.cookie.split(';')) {
      const trimmed = part.trim();
      if (trimmed.startsWith(prefix)) return decodeURIComponent(trimmed.slice(prefix.length));
    }
  } catch {
    /* ignore */
  }
  return null;
}

function deleteCookie(name: string): void {
  try {
    document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax${secureFlag()}`;
  } catch {
    /* ignore */
  }
}

/* ------------------------------ consent ------------------------------ */

export function readConsent(): ConsentRecord | null {
  const raw = getCookie(CONSENT_COOKIE);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as ConsentRecord;
    if (parsed && parsed.v === 1 && typeof parsed.ts === 'number') return parsed;
  } catch {
    /* malformed — treat as no choice yet */
  }
  return null;
}

export function writeConsent(record: ConsentRecord): void {
  setCookie(CONSENT_COOKIE, JSON.stringify(record));
  if (!record.functional) {
    deleteCookie(PREFS_COOKIE);
    deleteCookie(PROGRESS_COOKIE);
  }
}

export function consentGiven(): ConsentRecord | null {
  return readConsent();
}

/* ------------------------- functional mirrors ------------------------ */
/* Key names mirror lib/store.ts + lib/theme.ts storage, namespaced here
   so the cookie layer never imports app state. */

export const MIRROR_KEYS = {
  theme: 'anthony_asi_theme_v1',
  settings: 'anthony_asi_settings_v1',
  usage: 'anthony_asi_usage_v1',
} as const;

function scopedUsageKey(scope: string): string {
  return `anthony_asi_usage_v1:${scope}`;
}

/**
 * Write the functional mirrors (only when functional consent is on):
 *  - aa_prefs: theme + default model choice
 *  - aa_progress: the active scope's usage counters
 */
export function syncFunctionalCookies(scope: string): void {
  const consent = readConsent();
  if (!consent?.functional) return;
  try {
    const prefs: Record<string, string> = {};
    const theme = window.localStorage.getItem(MIRROR_KEYS.theme);
    if (theme) prefs.theme = theme;
    const settingsRaw = window.localStorage.getItem(MIRROR_KEYS.settings);
    if (settingsRaw) {
      try {
        const settings = JSON.parse(settingsRaw) as { model?: string };
        if (settings.model) prefs.model = settings.model;
      } catch {
        /* ignore malformed settings */
      }
    }
    if (Object.keys(prefs).length) setCookie(PREFS_COOKIE, JSON.stringify(prefs));

    const usage = window.localStorage.getItem(scopedUsageKey(scope));
    if (usage) setCookie(PROGRESS_COOKIE, JSON.stringify({ scope, usage }));
  } catch {
    /* storage unavailable — mirrors are best-effort by design */
  }
}

/**
 * Boot restore: when localStorage has no usage record for the active
 * scope but the functional cookie mirror does, restore it. This is the
 * client-side half of retiring the "counters reset" gap — it only ever
 * restores the user's own data on their own device.
 */
export function restoreFromFunctionalCookies(scope: string): void {
  const consent = readConsent();
  if (!consent?.functional) return;
  try {
    const key = scopedUsageKey(scope);
    if (!window.localStorage.getItem(key)) {
      const raw = getCookie(PROGRESS_COOKIE);
      if (raw) {
        const parsed = JSON.parse(raw) as { scope?: string; usage?: string };
        if (parsed.scope === scope && typeof parsed.usage === 'string') {
          window.localStorage.setItem(key, parsed.usage);
        }
      }
    }
    if (!window.localStorage.getItem(MIRROR_KEYS.theme)) {
      const raw = getCookie(PREFS_COOKIE);
      if (raw) {
        const parsed = JSON.parse(raw) as { theme?: string };
        if (parsed.theme) window.localStorage.setItem(MIRROR_KEYS.theme, parsed.theme);
      }
    }
  } catch {
    /* ignore */
  }
}
