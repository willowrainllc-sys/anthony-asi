/**
 * Owner Command Deck client (Second Brain — owner doctrine, Oct 24, 2026).
 *
 * The deck is owner-only. The server enforces that: every call carries the
 * owner token in the X-Owner-Token header (the app's existing owner lane),
 * and every non-owner identity gets a hard 404 — this module simply never
 * renders deck data it didn't receive. The token is kept in
 * sessionStorage ONLY (never localStorage, never in code): it dies with
 * the tab, exactly like a session key should. The client NEVER claims a
 * tier and never stores any other credential here.
 */
import { apiUrl } from './api';

const TOKEN_KEY = 'aa_owner_deck_token';

export function getDeckToken(): string {
  try {
    return sessionStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setDeckToken(token: string): void {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    /* private mode — the deck just asks again next open */
  }
}

export interface DeckState {
  ok: true;
  deck: string;
  brain: { pack_version: string; pack_built_at: string; pack_files: number; pack_entries: number };
  actions: { id: string; label: string; kind: string; note: string; params: string[] }[];
  audit: { store: string; entries: { ts: string; kind: string; detail: string; outcome: string }[] };
}

async function deckFetch(init?: RequestInit): Promise<{ status: number; data: any }> {
  const token = getDeckToken();
  const res = await fetch(apiUrl('/api/owner/deck'), {
    ...init,
    headers: { 'Content-Type': 'application/json', 'X-Owner-Token': token, ...(init?.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

export async function fetchDeckState(): Promise<{ status: number; data: DeckState | any }> {
  return deckFetch();
}

export async function askDeck(question: string): Promise<{ status: number; data: any }> {
  return deckFetch({ method: 'POST', body: JSON.stringify({ mode: 'ask', question }) });
}

export async function runDeckAction(action: string, params: Record<string, unknown>): Promise<{ status: number; data: any }> {
  return deckFetch({ method: 'POST', body: JSON.stringify({ mode: 'run', action, params }) });
}
