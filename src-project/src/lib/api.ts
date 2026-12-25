/**
 * API base resolution + agent-runtime client calls.
 *
 * The app is served from two origins:
 *   - anthony-asi.netlify.app — the Netlify site, where the functions live.
 *   - anthonyasi.com — production origin; Netlify functions answer /api/*
 *     there (chat now runs the Anthony Uncensored Ideavo backend), and
 *     the Vercel build carries api/chat/stream + api/health + api/models.
 * Relative calls on production/local; other origins (Vercel previews)
 * point at anthonyasi.com, whose functions answer with CORS headers.
 * NOTE: anthony-asi.netlify.app 301-redirects to anthonyasi.com, so it
 * must never be the API origin for POST chat streams.
 */

import { getAccessToken } from './supabase';

export const API_ORIGIN = 'https://anthonyasi.com';

/* --------------------- Tier usage (server-resolved) ---------------------
 * The server resolves the caller's tier from the Supabase session token
 * (or the owner lane) — the client NEVER claims a tier. These helpers
 * only (a) attach the session token so signed-in users are counted
 * against their own account instead of the shared guest bucket, and
 * (b) carry the usage shape the metered endpoints return. */

export interface ServerUsage {
  tier: string;
  kind: string;
  used: number;
  limit: number | null; // null = unlimited (owner)
  resetsAt: string;
  store?: string;
}

/** Authorization header for metered endpoints; {} when signed out. */
export async function authHeaders(): Promise<Record<string, string>> {
  try {
    const token = await getAccessToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

export function apiUrl(path: string): string {
  if (typeof window === 'undefined') return path;
  const host = window.location.hostname;
  if (
    host === 'anthonyasi.com' ||
    host === 'www.anthonyasi.com' ||
    host === 'anthony-asi.netlify.app' ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.endsWith('.local')
  ) {
    return path;
  }
  return `${API_ORIGIN}${path}`;
}

/* ------------------------------ /api/browse ------------------------------ */

export interface BrowseData {
  ok: true;
  url: string;
  title: string;
  description: string;
  og: Record<string, string>;
  text: string;
  truncated: boolean;
  links: { text: string; href: string }[];
  images: string[];
  price: string | null;
  framing: 'allowed' | 'blocked';
}

export async function fetchBrowse(url: string): Promise<BrowseData> {
  const res = await fetch(apiUrl('/api/browse'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || `Could not read that page (HTTP ${res.status})`);
  }
  return data as BrowseData;
}

/* ---------------------------- /api/connectors ---------------------------- */

export interface ConnectorStatus {
  connected: boolean;
  service: string;
  setup?: 'owner';
  missing?: string[];
  summary?: Record<string, unknown>;
  error?: string;
}

export async function fetchConnector(service: string): Promise<ConnectorStatus> {
  const res = await fetch(apiUrl(`/api/connectors/${encodeURIComponent(service)}`));
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Connector check failed (HTTP ${res.status})`);
  }
  return data as ConnectorStatus;
}

/** All connector statuses at once (the function's `all` route answers
 *  { connectors: [...] }, an array — not the single-status shape). */
export async function fetchAllConnectors(): Promise<ConnectorStatus[]> {
  const res = await fetch(apiUrl('/api/connectors/all'));
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Connector check failed (HTTP ${res.status})`);
  }
  return (data.connectors || []) as ConnectorStatus[];
}

/** One-line plain rendering of a connector's summary record. */
export function connectorSummaryLine(st: ConnectorStatus): string {
  if (st.error) return st.error;
  if (st.summary && Object.keys(st.summary).length) {
    return Object.entries(st.summary)
      .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`)
      .join(' · ');
  }
  return st.connected ? 'Connected.' : 'Not connected.';
}

/* ---------------------------- /api/agent/tasks --------------------------- */

export type AgentTaskType = 'browse' | 'scrape' | 'post' | 'login-check' | 'connector';
export type AgentTaskStatus =
  | 'queued'
  | 'running'
  | 'done'
  | 'failed'
  | 'needs-owner'
  | 'blocked-gate';

export interface AgentTask {
  id: string;
  app: string;
  type: AgentTaskType;
  payload: Record<string, unknown>;
  status: AgentTaskStatus;
  result: Record<string, unknown> | null;
  actor: string;
  events: { ts: string; event: string; detail?: string }[];
  created_at: string;
  updated_at: string;
}

export async function listAgentTasks(): Promise<{ store: string; tasks: AgentTask[] }> {
  const res = await fetch(apiUrl('/api/agent/tasks'));
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `Task list failed (HTTP ${res.status})`);
  return { store: data.store || 'unknown', tasks: (data.tasks || []) as AgentTask[] };
}

export async function createAgentTask(
  type: AgentTaskType,
  payload: Record<string, unknown>
): Promise<{ store: string; task: AgentTask }> {
  const res = await fetch(apiUrl('/api/agent/tasks'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type, payload }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `Task failed (HTTP ${res.status})`);
  return { store: data.store || 'unknown', task: data.task as AgentTask };
}

/* ----------------------- Muse Network bridge ----------------------- */
/* REVIEW PENDING: Muse connector submitted Dec 24, 2026, awaiting Muse
 * review — not approved, not connected. Bridge items start pending and
 * only move on explicit approve/deny; nothing executes or is shared
 * without approval, and approval while review is pending records
 * readiness only. No secrets ever ride a bridge item. */

export interface MuseBridgeItem {
  id: string;
  kind: 'task' | 'share';
  title: string;
  body: string;
  from: string;
  to: string;
  status: 'pending' | 'approved' | 'denied';
  executed: boolean;
  shared: boolean;
  createdAt: string;
  decidedAt: string | null;
  note: string;
}

export interface MuseNetworkStatus {
  ok: boolean;
  status: string;
  statusLabel: string;
  submittedAt: string;
  approved: boolean;
  connected: boolean;
  note: string;
  approvalPolicy: string;
  counts?: { pending: number; approved: number; denied: number };
}

export async function fetchMuseNetworkStatus(): Promise<MuseNetworkStatus> {
  const res = await fetch(apiUrl('/api/muse-network/status'));
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `Muse Network status failed (HTTP ${res.status})`);
  return data as MuseNetworkStatus;
}

export async function connectMuseNetwork(): Promise<{ connected: boolean; message: string }> {
  const res = await fetch(apiUrl('/api/muse-network/connect'), { method: 'POST' });
  const data = await res.json().catch(() => ({}));
  return {
    connected: Boolean(data?.connected),
    message: data?.error || (res.ok ? 'Connected.' : `Connect failed (HTTP ${res.status})`),
  };
}

export async function listMuseBridgeItems(): Promise<MuseBridgeItem[]> {
  const res = await fetch(apiUrl('/api/muse-network/tasks'));
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `Bridge list failed (HTTP ${res.status})`);
  return (data.items || []) as MuseBridgeItem[];
}

export async function createMuseBridgeItem(kind: 'task' | 'share', title: string, body = ''): Promise<MuseBridgeItem> {
  const res = await fetch(apiUrl('/api/muse-network/tasks'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind, title, body, from: 'anthony-asi', to: 'muse' }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.item) throw new Error(data?.error || `Bridge create failed (HTTP ${res.status})`);
  return data.item as MuseBridgeItem;
}

export async function decideMuseBridgeItem(id: string, decision: 'approve' | 'deny'): Promise<MuseBridgeItem> {
  const res = await fetch(apiUrl(`/api/muse-network/tasks/${encodeURIComponent(id)}/${decision}`), { method: 'POST' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.item) throw new Error(data?.error || `Bridge ${decision} failed (HTTP ${res.status})`);
  return data.item as MuseBridgeItem;
}
