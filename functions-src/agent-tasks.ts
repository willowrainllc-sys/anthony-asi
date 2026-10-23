// Netlify Function: /api/agent/tasks — the app computer's task queue (seed).
//
// POST /api/agent/tasks  { type, payload }  → create (+ execute when the
//   tool is a stateless read: browse / scrape / connector). Returns the
//   finished or gated task record.
// GET  /api/agent/tasks            → latest 50 task records.
// GET  /api/agent/tasks?id=<id>    → one record.
//
// Task types (tool registry): browse | scrape | post | login-check |
// connector.
//   * browse/scrape/connector execute in-function (API work — no session
//     needed) via browse-core / connectors-core.
//   * login-check reports session state from the per-app profile store:
//     profiles live under AGENT_PROFILE_ROOT/<app>/<platform>/ on the
//     app-computer host, with a session.json marker written by the host's
//     browser runner. Serverless has no profile store → the task honestly
//     reports state 'no-profile-store' and parks as needs-owner. The
//     runtime NEVER attempts a platform login itself.
//   * post is owner-mode only (ARES doctrine): it executes only with an
//     X-Owner-Token header matching the AGENT_OWNER_TOKEN env var, and
//     even then Phase 1 parks it as needs-owner — real posting requires a
//     live session on the computer host (Phase 2). Without the token the
//     task is recorded as blocked-gate. Fail closed: if AGENT_OWNER_TOKEN
//     is unset, owner mode cannot be unlocked by anyone.
//
// Persistence is pluggable: Supabase REST (table aa_agent_tasks — see
// agent-tasks-migration.sql, NOT yet applied) when SUPABASE_URL +
// SUPABASE_SERVICE_ROLE_KEY are set and the table answers; otherwise an
// in-memory store scoped to the warm function instance. Every response
// names the active store so nothing pretends to be durable when it isn't.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { jsonResponse, corsPreflightResponse } from './lib';
import { browseUrl, parseTargetUrl, BlockedError, FetchError } from './browse-core';
import { checkConnector, isConnectorName, CONNECTOR_NAMES } from './connectors-core';

type TaskType = 'browse' | 'scrape' | 'post' | 'login-check' | 'connector';
type TaskStatus = 'queued' | 'running' | 'done' | 'failed' | 'needs-owner' | 'blocked-gate';

interface AgentTask {
  id: string;
  app: string;
  type: TaskType;
  payload: Record<string, unknown>;
  status: TaskStatus;
  result: Record<string, unknown> | null;
  actor: string;
  events: { ts: string; event: string; detail?: string }[];
  created_at: string;
  updated_at: string;
}

const TASK_TYPES: TaskType[] = ['browse', 'scrape', 'post', 'login-check', 'connector'];
const APP_SLUG = 'anthony-asi';

// ---- Store (pluggable) -------------------------------------------------------

interface TaskStore {
  name: string;
  create(task: AgentTask): Promise<void>;
  update(task: AgentTask): Promise<void>;
  list(limit: number): Promise<AgentTask[]>;
  get(id: string): Promise<AgentTask | null>;
}

class MemoryStore implements TaskStore {
  name = 'memory';
  private tasks = new Map<string, AgentTask>();
  async create(task: AgentTask) {
    this.tasks.set(task.id, task);
  }
  async update(task: AgentTask) {
    this.tasks.set(task.id, task);
  }
  async list(limit: number) {
    return [...this.tasks.values()]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, limit);
  }
  async get(id: string) {
    return this.tasks.get(id) ?? null;
  }
}

class SupabaseStore implements TaskStore {
  name = 'supabase';
  private base: string;
  private headers: Record<string, string>;
  constructor() {
    this.base = String(process.env.SUPABASE_URL).replace(/\/$/, '');
    const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY);
    this.headers = {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    };
  }
  private url(pathQ: string) {
    return `${this.base}/rest/v1/${pathQ}`;
  }
  async probe(): Promise<boolean> {
    const res = await fetch(this.url('aa_agent_tasks?select=id&limit=1'), {
      headers: this.headers,
    });
    return res.ok;
  }
  async create(task: AgentTask) {
    const res = await fetch(this.url('aa_agent_tasks'), {
      method: 'POST',
      headers: { ...this.headers, Prefer: 'return=minimal' },
      body: JSON.stringify(task),
    });
    if (!res.ok) throw new Error(`supabase create HTTP ${res.status}`);
  }
  async update(task: AgentTask) {
    const res = await fetch(this.url(`aa_agent_tasks?id=eq.${encodeURIComponent(task.id)}`), {
      method: 'PATCH',
      headers: { ...this.headers, Prefer: 'return=minimal' },
      body: JSON.stringify({
        status: task.status,
        result: task.result,
        events: task.events,
        updated_at: task.updated_at,
      }),
    });
    if (!res.ok) throw new Error(`supabase update HTTP ${res.status}`);
  }
  async list(limit: number) {
    const res = await fetch(
      this.url(`aa_agent_tasks?select=*&order=created_at.desc&limit=${limit}`),
      { headers: this.headers }
    );
    if (!res.ok) throw new Error(`supabase list HTTP ${res.status}`);
    return (await res.json()) as AgentTask[];
  }
  async get(id: string) {
    const res = await fetch(
      this.url(`aa_agent_tasks?select=*&id=eq.${encodeURIComponent(id)}&limit=1`),
      { headers: this.headers }
    );
    if (!res.ok) throw new Error(`supabase get HTTP ${res.status}`);
    const rows = (await res.json()) as AgentTask[];
    return rows[0] ?? null;
  }
}

const memoryStore = new MemoryStore();
let resolvedStore: TaskStore | null = null;

async function getStore(): Promise<TaskStore> {
  if (resolvedStore) return resolvedStore;
  if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const candidate = new SupabaseStore();
    try {
      if (await candidate.probe()) {
        resolvedStore = candidate;
        return resolvedStore;
      }
    } catch {
      // fall through to memory — reported honestly in responses
    }
  }
  resolvedStore = memoryStore;
  return resolvedStore;
}

// ---- Session profile plumbing --------------------------------------------------

/**
 * Session state for one platform, per the profile convention:
 *   $AGENT_PROFILE_ROOT/<app>/<platform>/session.json
 * written by the app-computer host's browser runner after the owner signs
 * in in person. No marker → no known session. This function never creates
 * a session and never attempts a login.
 */
async function loginCheck(platform: string): Promise<Record<string, unknown>> {
  const root = process.env.AGENT_PROFILE_ROOT;
  if (!root) {
    return {
      platform,
      signedIn: false,
      state: 'no-profile-store',
      note:
        'No profile store is configured on this host. Persistent browser sessions live on the app-computer host (AGENT_PROFILE_ROOT unset here), where the owner signs in in person. This check never attempts a login.',
    };
  }
  const dir = path.join(root, APP_SLUG, platform);
  try {
    const raw = await fs.readFile(path.join(dir, 'session.json'), 'utf8');
    const marker = JSON.parse(raw);
    return {
      platform,
      signedIn: Boolean(marker?.signedIn),
      state: marker?.signedIn ? 'signed-in' : 'signed-out',
      checkedAt: marker?.checkedAt || null,
    };
  } catch {
    return {
      platform,
      signedIn: false,
      state: 'profile-missing',
      note: `No session profile exists yet at ${APP_SLUG}/${platform} — the owner signs in once on the computer host to create it.`,
    };
  }
}

// ---- Execution -----------------------------------------------------------------

function newId(): string {
  return `task_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function ownerAuthorized(req: Request): boolean {
  const expected = process.env.AGENT_OWNER_TOKEN;
  if (!expected) return false; // fail closed — owner mode unset locks everyone out
  const provided = req.headers.get('x-owner-token');
  return Boolean(provided) && provided === expected;
}

async function executeTask(task: AgentTask, req: Request): Promise<void> {
  const p = task.payload || {};
  const push = (event: string, detail?: string) =>
    task.events.push({ ts: new Date().toISOString(), event, detail });

  try {
    if (task.type === 'browse' || task.type === 'scrape') {
      const url = typeof p.url === 'string' ? p.url : '';
      if (!url) throw new FetchError('Task payload needs a "url"', 400);
      const result = await browseUrl(parseTargetUrl(url));
      task.result = {
        url: result.url,
        title: result.title,
        description: result.description,
        price: result.price,
        framing: result.framing,
        textChars: result.text.length,
        textExcerpt: result.text.slice(0, 1200),
        links: result.links.slice(0, 20),
        images: result.images.slice(0, 10),
      };
      task.status = 'done';
      push('tool', `${task.type} ${result.url} → ${result.text.length} chars`);
      return;
    }

    if (task.type === 'connector') {
      const service = typeof p.service === 'string' ? p.service : 'all';
      if (service === 'all') {
        const results = await Promise.all(CONNECTOR_NAMES.map((n) => checkConnector(n)));
        task.result = { connectors: results };
        push('tool', `connector sweep → ${results.filter((r) => r.connected).length}/${results.length} connected`);
      } else if (isConnectorName(service)) {
        const status = await checkConnector(service);
        task.result = { ...status };
        push('tool', `connector ${service} → connected=${status.connected}`);
      } else {
        throw new FetchError(`Unknown connector "${service}"`, 400);
      }
      task.status = 'done';
      return;
    }

    if (task.type === 'login-check') {
      const platform = typeof p.platform === 'string' ? p.platform : 'facebook';
      task.result = await loginCheck(platform);
      task.status = 'needs-owner';
      push('session', `login-check ${platform} → ${String(task.result.state)}`);
      return;
    }

    if (task.type === 'post') {
      if (!ownerAuthorized(req)) {
        task.status = 'blocked-gate';
        task.result = {
          gate: 'premium-or-owner',
          note:
            'Posting is owner-mode only (ARES doctrine: public users reach power tools only after the training course + test + checkout). No owner token was presented, so nothing was posted.',
        };
        push('gate', 'post refused — owner mode not unlocked');
        return;
      }
      task.status = 'needs-owner';
      task.result = {
        note:
          'Owner mode confirmed, but Phase 1 does not execute posts: real posting runs on the app-computer host against a live signed-in session (Phase 2). This task is parked for that host.',
      };
      push('session', 'post parked for computer host');
      return;
    }
  } catch (err: any) {
    task.status = 'failed';
    if (err instanceof BlockedError) {
      task.result = { error: `Blocked: ${err.message}` };
    } else if (err instanceof FetchError) {
      task.result = { error: err.message };
    } else {
      task.result = { error: err?.message || 'Task execution failed' };
    }
    push('error', String(task.result.error));
  }
}

// ---- Handler ---------------------------------------------------------------------

export default async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return corsPreflightResponse();
  const store = await getStore();

  if (req.method === 'GET') {
    const id = new URL(req.url).searchParams.get('id');
    try {
      if (id) {
        const task = await store.get(id);
        if (!task) return jsonResponse({ error: 'Task not found' }, 404);
        return jsonResponse({ ok: true, store: store.name, task });
      }
      const tasks = await store.list(50);
      return jsonResponse({ ok: true, store: store.name, tasks });
    } catch (err: any) {
      return jsonResponse({ error: `Task store unavailable: ${err?.message || err}` }, 502);
    }
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  let body: any = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const type = body?.type as TaskType;
  if (!TASK_TYPES.includes(type)) {
    return jsonResponse(
      { error: `Unknown task type. Known: ${TASK_TYPES.join(', ')}` },
      400
    );
  }

  const now = new Date().toISOString();
  const task: AgentTask = {
    id: newId(),
    app: typeof body?.app === 'string' ? body.app : APP_SLUG,
    type,
    payload: typeof body?.payload === 'object' && body.payload ? body.payload : {},
    status: 'running',
    result: null,
    actor: typeof body?.actor === 'string' ? body.actor : 'owner',
    events: [{ ts: now, event: 'created' }],
    created_at: now,
    updated_at: now,
  };

  try {
    await store.create(task);
    await executeTask(task, req);
    task.updated_at = new Date().toISOString();
    await store.update(task);
    return jsonResponse({ ok: true, store: store.name, task });
  } catch (err: any) {
    return jsonResponse({ error: `Task failed to record: ${err?.message || err}` }, 502);
  }
};
