/**
 * Minimal Supabase client for Anthony ASI — Auth (GoTrue) + PostgREST via
 * plain fetch. No SDK dependency: the app ships a small bundle and only needs
 * email magic-link + Google OAuth sign-in and row CRUD on the aa_* tables.
 *
 * The project is the owner's shared Supabase project (the same one Town 360
 * uses). The anon key is publishable by design — it ships in the browser and
 * Row-Level Security on the aa_* tables is what protects per-user data (see
 * supabase-migration.sql in the app workspace). The service_role key must
 * NEVER appear in client code.
 *
 * Backend status: the aa_* tables are created by supabase-migration.sql.
 * Until that migration has been run in the Supabase SQL editor, REST calls
 * fail with a table-missing error and the data layer (lib/store.ts) quietly
 * keeps working local-only. Nothing here fakes a backend response.
 */

export const SUPABASE_URL = 'https://atnnfdpsafhomrpfxbry.supabase.co';
export const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImF0bm5mZHBzYWZob21ycGZ4YnJ5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODg3NzA4NDIsImV4cCI6MjEwNDM0Njg0Mn0.DbWhwF_-6-mIdYkdNPNVEM-XO-agezzS9Bsuf9GDkqo';

const SESSION_KEY = 'anthony_asi_auth_v1';

export interface AuthUser {
  id: string;
  email: string | null;
}

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // epoch ms
  user: AuthUser;
}

type AuthListener = (user: AuthUser | null) => void;
const listeners = new Set<AuthListener>();

function notify(user: AuthUser | null) {
  listeners.forEach((fn) => {
    try {
      fn(user);
    } catch {
      // listener errors must not break auth state changes
    }
  });
}

export function loadSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.accessToken || !parsed?.user?.id) return null;
    return parsed as AuthSession;
  } catch {
    return null;
  }
}

function saveSession(session: AuthSession | null) {
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    // storage unavailable — session simply won't persist
  }
  notify(session?.user ?? null);
}

export function currentUser(): AuthUser | null {
  return loadSession()?.user ?? null;
}

export function onAuthChange(fn: AuthListener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function sessionFromTokenResponse(data: any): AuthSession | null {
  if (!data?.access_token || !data?.user?.id) return null;
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token || '',
    expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000,
    user: { id: data.user.id, email: data.user.email ?? null },
  };
}

async function authRequest(path: string, body: unknown): Promise<any> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1${path}`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      data?.error_description || data?.msg || data?.message || `Sign-in request failed (${res.status})`
    );
  }
  return data;
}

/** Send an email magic link. The link returns to this app's origin. */
export async function signInWithEmail(email: string): Promise<void> {
  await authRequest('/otp', {
    email,
    create_user: true,
    options: { emailRedirectTo: window.location.origin + '/' },
  });
}

/**
 * Google OAuth — full-page redirect to Google via Supabase.
 *
 * DORMANT — do not wire this to any visible control yet. Every OAuth
 * provider is disabled in the Supabase project today, so calling this
 * lands users on a raw provider error. The "Continue with Google"
 * control in AuthModal.tsx was removed for exactly that reason; it
 * returns only when the Google provider is enabled in the project's
 * Auth settings AND this app's origin is on the redirect-URL
 * whitelist (both owner-side console steps).
 */
export function signInWithGoogle(): void {
  const redirect = encodeURIComponent(window.location.origin + '/');
  window.location.href = `${SUPABASE_URL}/auth/v1/authorize?provider=google&redirect_to=${redirect}`;
}

/**
 * Complete a sign-in when the app loads with auth tokens in the URL
 * (magic-link / OAuth implicit flow returns `#access_token=...&refresh_token=...`).
 * Returns the signed-in user when a fresh session was captured.
 */
export async function captureSessionFromUrl(): Promise<AuthUser | null> {
  const hash = window.location.hash;
  if (!hash || !hash.includes('access_token=')) return null;
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const accessToken = params.get('access_token');
  if (!accessToken) return null;

  let user: AuthUser | null = null;
  let userCreatedAt = 0;
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${accessToken}` },
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.id) user = { id: data.id, email: data.email ?? null };
      if (data?.created_at) userCreatedAt = Date.parse(data.created_at) || 0;
    }
  } catch {
    // fall through — without a user id we cannot scope data, so don't save
  }
  if (!user) return null;

  saveSession({
    accessToken,
    refreshToken: params.get('refresh_token') || '',
    expiresAt:
      Date.now() + (Number(params.get('expires_in')) || 3600) * 1000,
    user,
  });
  // Session event hook (no-op-safe): a brand-new auth record means this
  // sign-in is the signup; otherwise it's a login. Signing in also cancels
  // a pending account deletion inside the 7-day grace period.
  logEvent(userCreatedAt && Date.now() - userCreatedAt < 5 * 60_000 ? 'signup' : 'login');
  void cancelAccountDeletion();
  // Strip the tokens from the address bar.
  history.replaceState(null, '', window.location.pathname + window.location.search);
  return user;
}

let refreshInFlight: Promise<string | null> | null = null;

/** A valid access token for REST calls, refreshing when close to expiry. */
export async function getAccessToken(): Promise<string | null> {
  const session = loadSession();
  if (!session) return null;
  if (session.expiresAt - Date.now() > 60_000) return session.accessToken;
  if (!session.refreshToken) return session.accessToken;

  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const data = await authRequest('/token?grant_type=refresh_token', {
          refresh_token: session.refreshToken,
        });
        const next = sessionFromTokenResponse(data);
        if (next) {
          saveSession(next);
          return next.accessToken;
        }
      } catch {
        // keep the old token; the call will fail and sync stays local-only
      }
      return session.accessToken;
    })().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

/* ------------------------------------------------------------------ */
/* Session event logging + account deletion (auth-legal addendum)      */
/*                                                                     */
/* These call the aa_log_event / aa_soft_delete_account /              */
/* aa_cancel_account_deletion RPCs added by the auth-legal section of  */
/* supabase-migration.sql. Until that migration is applied the RPCs do  */
/* not exist, rest() returns null, and every hook here is a safe no-op: */
/* a failed log attempt NEVER breaks sign-in, sign-out, or the session */
/* flow. ip handling: the client never sends an ip — the server-side   */
/* function hashes the request ip itself; raw ips are never stored.    */
/* ------------------------------------------------------------------ */

export type AaEvent =
  | 'signup'
  | 'login'
  | 'logout'
  | 'session_revoked'
  | 'account_deleted';

function deviceLabel(): string {
  try {
    const ua = navigator.userAgent || '';
    const platform = (navigator as any).platform || '';
    return `${platform} · ${ua}`.slice(0, 160);
  } catch {
    return 'unknown device';
  }
}

/** Fire-and-forget event log. Bounded to ~3s; all failures are swallowed. */
export function logEvent(event: AaEvent): void {
  void (async () => {
    try {
      if (!loadSession()) return;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      try {
        await rest('rpc/aa_log_event', {
          method: 'POST',
          signal: controller.signal,
          body: JSON.stringify({ p_event: event, p_device_label: deviceLabel() }),
        });
      } finally {
        clearTimeout(timer);
      }
    } catch {
      // logging must never break the session flow
    }
  })();
}

/**
 * Soft-delete the signed-in account via aa_soft_delete_account()
 * (marks deleted_at + revokes all sessions server-side).
 * Returns true only when the backend confirmed — false means the
 * migration is not applied yet (or we're offline) and the UI must say
 * so honestly and point at the delete-account page / email path.
 */
export async function requestAccountDeletion(): Promise<boolean> {
  if (!loadSession()) return false;
  const result = await rest('rpc/aa_soft_delete_account', {
    method: 'POST',
    body: JSON.stringify({}),
  });
  return result !== null;
}

/**
 * Cancel a pending deletion (7-day grace: signing back in cancels).
 * Called after sign-in; a no-op until the migration is applied.
 */
export async function cancelAccountDeletion(): Promise<void> {
  try {
    if (!loadSession()) return;
    await rest('rpc/aa_cancel_account_deletion', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  } catch {
    // best-effort only
  }
}

export async function signOut(): Promise<void> {
  const session = loadSession();
  if (session) {
    // Log the logout while the token is still valid; never blocks sign-out.
    logEvent('logout');
  }
  if (session) {
    try {
      await fetch(`${SUPABASE_URL}/auth/v1/logout`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${session.accessToken}`,
        },
      });
    } catch {
      // local sign-out proceeds regardless
    }
  }
  saveSession(null);
}

/**
 * PostgREST helper. Returns parsed JSON on success, null on any failure
 * (offline, tables not migrated yet, RLS rejection). Callers treat null as
 * "backend unavailable — stay local", never as empty data they invented.
 */
export async function rest(
  path: string,
  init: RequestInit = {}
): Promise<any | null> {
  try {
    const token = await getAccessToken();
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      ...init,
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token || SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
        ...(init.headers || {}),
      },
    });
    if (!res.ok) return null;
    if (res.status === 204) return [];
    const text = await res.text();
    return text ? JSON.parse(text) : [];
  } catch {
    return null;
  }
}
