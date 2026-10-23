/**
 * API base resolution + agent-runtime client calls.
 *
 * The app is served from two origins:
 *   - anthony-asi.netlify.app — the Netlify site, where the functions live.
 *   - anthonyasi.com — a Vercel project serving the same static build; it
 *     has NO serverless functions, so relative /api/* calls there would
 *     hit the SPA fallback and fail.
 * Everywhere except the Netlify origin (and local dev), API calls are
 * pointed at the Netlify origin, whose functions answer with CORS headers.
 * On the Netlify origin itself nothing changes — calls stay relative.
 */

export const API_ORIGIN = 'https://anthony-asi.netlify.app';

export function apiUrl(path: string): string {
  if (typeof window === 'undefined') return path;
  const host = window.location.hostname;
  if (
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
