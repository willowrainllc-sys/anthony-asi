/**
 * Per-user data layer for Anthony ASI.
 *
 * Scoping rule (blueprint §3): every piece of user data — conversations,
 * memories, usage — is keyed by a scope id. Guests get the scope `guest`;
 * a signed-in user gets their Supabase auth UUID. localStorage keys carry
 * the scope, so two accounts on one browser never see each other's data,
 * and guest data migrates into the account on first sign-in instead of
 * being discarded (ask-before-account with conversion).
 *
 * Remote sync mirrors the local data to the aa_* tables (see
 * supabase-migration.sql) with plain PostgREST calls. It is best-effort:
 * if the migration has not been run yet or the network is down, `rest()`
 * returns null and the app simply stays local-only. Local data is always
 * the source the UI renders from — sync never blocks or fakes anything.
 */
import { Conversation, Message } from '../types';
import { rest } from './supabase';

export interface MemoryItem {
  id: string;
  text: string;
  scope: string; // 'General' or a job/conversation label
  createdAt: number;
  updatedAt: number;
}

export interface UsageState {
  used: number; // metered AI calls in the current week window
  weekStart: number; // epoch ms of the current window start
}

/* ------------------------------------------------------------------ */
/* Agent tasks + artifacts (the "agent with its own computer" model)   */
/* ------------------------------------------------------------------ */

export type TaskStatus = 'running' | 'completed' | 'failed' | 'cancelled';
export type TaskKind = 'research' | 'draft' | 'estimate' | 'image' | 'chat';

export interface TaskItem {
  id: string;
  title: string;
  kind: TaskKind;
  status: TaskStatus;
  conversationId: string;
  /** the Ant running this task, when it came from an Ant thread */
  antId?: string;
  prompt: string;
  createdAt: number;
  updatedAt: number;
  artifactId?: string;
  error?: string;
}

export type ArtifactKind = 'document' | 'image' | 'research' | 'estimate';

export interface ArtifactItem {
  id: string;
  taskId?: string;
  conversationId: string;
  messageId?: string;
  title: string;
  kind: ArtifactKind;
  mime: string; // 'text/markdown' for documents, 'image/*' (content = URL) for images
  content: string;
  createdAt: number;
}

export const WEEKLY_LIMIT = 50;
export const GUEST_SCOPE = 'guest';

const CONV_PREFIX = 'anthony_asi_conversations_v2';
const MEM_PREFIX = 'anthony_asi_memories_v1';
const USAGE_PREFIX = 'anthony_asi_usage_v1';
const TASK_PREFIX = 'anthony_asi_tasks_v1';
const ARTIFACT_PREFIX = 'anthony_asi_artifacts_v1';
const LEGACY_CONV_KEY = 'anthony_asi_conversations_v1';

const keyFor = (prefix: string, scope: string) => `${prefix}:${scope}`;

/* ------------------------------------------------------------------ */
/* Conversations                                                       */
/* ------------------------------------------------------------------ */

export function loadConversations(scope: string): Conversation[] | null {
  try {
    const raw = localStorage.getItem(keyFor(CONV_PREFIX, scope));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
    // One-time upgrade from the pre-rebuild single-user key (guest scope).
    if (scope === GUEST_SCOPE) {
      const legacy = localStorage.getItem(LEGACY_CONV_KEY);
      if (legacy) {
        const parsed = JSON.parse(legacy);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    }
  } catch {
    // corrupted storage — caller falls back to a fresh conversation
  }
  return null;
}

export function saveConversations(scope: string, convs: Conversation[]): void {
  try {
    localStorage.setItem(keyFor(CONV_PREFIX, scope), JSON.stringify(convs));
  } catch {
    // quota exceeded etc. — app keeps running in-memory
  }
}

/* ------------------------------------------------------------------ */
/* Memories                                                            */
/* ------------------------------------------------------------------ */

export function loadMemories(scope: string): MemoryItem[] {
  try {
    const raw = localStorage.getItem(keyFor(MEM_PREFIX, scope));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore — start empty
  }
  return [];
}

export function saveMemories(scope: string, items: MemoryItem[]): void {
  try {
    localStorage.setItem(keyFor(MEM_PREFIX, scope), JSON.stringify(items));
  } catch {
    // ignore
  }
}

/* ------------------------------------------------------------------ */
/* Usage metering — one counter per scope id, weekly window            */
/* ------------------------------------------------------------------ */

function currentWeekStart(now = Date.now()): number {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  // Week starts Monday (the honest meter copy says "resets Monday").
  const mondayOffset = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - mondayOffset);
  return d.getTime();
}

export function loadUsage(scope: string): UsageState {
  const weekStart = currentWeekStart();
  try {
    const raw = localStorage.getItem(keyFor(USAGE_PREFIX, scope));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.weekStart === weekStart && typeof parsed.used === 'number') {
        return parsed as UsageState;
      }
    }
  } catch {
    // ignore — fresh window
  }
  return { used: 0, weekStart };
}

export function saveUsage(scope: string, usage: UsageState): void {
  try {
    localStorage.setItem(keyFor(USAGE_PREFIX, scope), JSON.stringify(usage));
  } catch {
    // ignore
  }
}

/* ------------------------------------------------------------------ */
/* Tasks + artifacts storage (per scope, same rule as everything else) */
/* ------------------------------------------------------------------ */

function loadList<T>(prefix: string, scope: string): T[] {
  try {
    const raw = localStorage.getItem(keyFor(prefix, scope));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as T[];
    }
  } catch {
    // ignore — start empty
  }
  return [];
}

function saveList(prefix: string, scope: string, items: unknown[]): void {
  try {
    localStorage.setItem(keyFor(prefix, scope), JSON.stringify(items));
  } catch {
    // ignore
  }
}

export function loadTasks(scope: string): TaskItem[] {
  return loadList<TaskItem>(TASK_PREFIX, scope);
}
export function saveTasks(scope: string, items: TaskItem[]): void {
  saveList(TASK_PREFIX, scope, items);
}
export function loadArtifacts(scope: string): ArtifactItem[] {
  return loadList<ArtifactItem>(ARTIFACT_PREFIX, scope);
}
export function saveArtifacts(scope: string, items: ArtifactItem[]): void {
  saveList(ARTIFACT_PREFIX, scope, items);
}

/* ------------------------------------------------------------------ */
/* Guest → account migration                                           */
/* ------------------------------------------------------------------ */

/**
 * Merge everything stored under the guest scope into the user's scope.
 * Existing account data wins on id collisions (it is the newer truth);
 * guest items the account doesn't have are carried over. Returns true
 * when anything was migrated so the UI can say so once.
 */
export function migrateGuestData(userId: string): boolean {
  let migrated = false;

  const guestConvs = loadConversations(GUEST_SCOPE) || [];
  if (guestConvs.length > 0) {
    const userConvs = loadConversations(userId) || [];
    const known = new Set(userConvs.map((c) => c.id));
    const merged = [...userConvs, ...guestConvs.filter((c) => !known.has(c.id))];
    merged.sort((a, b) => b.updatedAt - a.updatedAt);
    saveConversations(userId, merged);
    migrated = true;
  }

  const guestMems = loadMemories(GUEST_SCOPE);
  if (guestMems.length > 0) {
    const userMems = loadMemories(userId);
    const known = new Set(userMems.map((m) => m.id));
    saveMemories(userId, [...userMems, ...guestMems.filter((m) => !known.has(m.id))]);
    migrated = true;
  }

  const guestUsage = loadUsage(GUEST_SCOPE);
  if (guestUsage.used > 0) {
    const userUsage = loadUsage(userId);
    if (userUsage.weekStart === guestUsage.weekStart) {
      saveUsage(userId, { used: userUsage.used + guestUsage.used, weekStart: userUsage.weekStart });
      migrated = true;
    }
  }

  const guestTasks = loadTasks(GUEST_SCOPE);
  if (guestTasks.length > 0) {
    const userTasks = loadTasks(userId);
    const known = new Set(userTasks.map((t) => t.id));
    saveTasks(userId, [...userTasks, ...guestTasks.filter((t) => !known.has(t.id))]);
    migrated = true;
  }

  const guestArtifacts = loadArtifacts(GUEST_SCOPE);
  if (guestArtifacts.length > 0) {
    const userArtifacts = loadArtifacts(userId);
    const known = new Set(userArtifacts.map((a) => a.id));
    saveArtifacts(userId, [...userArtifacts, ...guestArtifacts.filter((a) => !known.has(a.id))]);
    migrated = true;
  }

  if (migrated) {
    try {
      localStorage.removeItem(keyFor(CONV_PREFIX, GUEST_SCOPE));
      localStorage.removeItem(keyFor(MEM_PREFIX, GUEST_SCOPE));
      localStorage.removeItem(keyFor(USAGE_PREFIX, GUEST_SCOPE));
      localStorage.removeItem(keyFor(TASK_PREFIX, GUEST_SCOPE));
      localStorage.removeItem(keyFor(ARTIFACT_PREFIX, GUEST_SCOPE));
    } catch {
      // ignore
    }
  }
  return migrated;
}

/* ------------------------------------------------------------------ */
/* Remote sync (best-effort; no-op until the aa_* tables exist)        */
/* ------------------------------------------------------------------ */

let syncTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Debounced push of the signed-in user's data to Supabase. Conversations
 * and messages are upserted as whole rows (payload jsonb carries the
 * client shape); memories likewise; usage is upserted per week window.
 * Every call is fire-and-forget — a null from rest() (tables missing,
 * offline) simply means "still local-only".
 */
export function scheduleRemoteSync(
  userId: string,
  conversations: Conversation[],
  memories: MemoryItem[],
  usage: UsageState,
  tasks: TaskItem[] = [],
  artifacts: ArtifactItem[] = []
): void {
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    void pushRemote(userId, conversations, memories, usage, tasks, artifacts);
  }, 1500);
}

async function pushRemote(
  userId: string,
  conversations: Conversation[],
  memories: MemoryItem[],
  usage: UsageState,
  tasks: TaskItem[] = [],
  artifacts: ArtifactItem[] = []
): Promise<void> {
  const headers = { Prefer: 'resolution=merge-duplicates,return=minimal' };

  if (conversations.length > 0) {
    const convRows = conversations.map((c) => ({
      id: c.id,
      user_id: userId,
      title: c.title,
      payload: {
        persona: c.persona ?? null,
        model: c.model ?? null,
        createdAt: c.createdAt,
        pinned: c.pinned ?? false,
        archived: c.archived ?? false,
      },
      updated_at: new Date(c.updatedAt).toISOString(),
    }));
    await rest('aa_conversations?on_conflict=id', { method: 'POST', headers, body: JSON.stringify(convRows) });

    const msgRows: any[] = [];
    for (const c of conversations) {
      for (const m of c.messages as Message[]) {
        msgRows.push({
          id: m.id,
          conversation_id: c.id,
          user_id: userId,
          role: m.role,
          payload: m,
          created_at: new Date(m.timestamp).toISOString(),
        });
      }
    }
    if (msgRows.length > 0) {
      await rest('aa_messages?on_conflict=id', { method: 'POST', headers, body: JSON.stringify(msgRows) });
    }
  }

  if (memories.length > 0) {
    const memRows = memories.map((m) => ({
      id: m.id,
      user_id: userId,
      text: m.text,
      scope: m.scope,
      updated_at: new Date(m.updatedAt).toISOString(),
    }));
    await rest('aa_memories?on_conflict=id', { method: 'POST', headers, body: JSON.stringify(memRows) });
  }

  await rest('aa_usage?on_conflict=user_id,week_start', {
    method: 'POST',
    headers,
    body: JSON.stringify([
      {
        user_id: userId,
        week_start: new Date(usage.weekStart).toISOString().slice(0, 10),
        used: usage.used,
        updated_at: new Date().toISOString(),
      },
    ]),
  });

  // Tasks + artifacts (aa_tasks / aa_artifacts — migration PENDING, so
  // these no-op exactly like the rest until the tables exist).
  if (tasks.length > 0) {
    const taskRows = tasks.map((t) => ({
      id: t.id,
      user_id: userId,
      conversation_id: t.conversationId,
      title: t.title,
      kind: t.kind,
      status: t.status,
      prompt: t.prompt,
      artifact_id: t.artifactId ?? null,
      error: t.error ?? null,
      updated_at: new Date(t.updatedAt).toISOString(),
    }));
    await rest('aa_tasks?on_conflict=id', { method: 'POST', headers, body: JSON.stringify(taskRows) });
  }
  if (artifacts.length > 0) {
    const artRows = artifacts.map((a) => ({
      id: a.id,
      user_id: userId,
      task_id: a.taskId ?? null,
      conversation_id: a.conversationId,
      message_id: a.messageId ?? null,
      title: a.title,
      kind: a.kind,
      mime: a.mime,
      content: a.content,
      updated_at: new Date(a.createdAt).toISOString(),
    }));
    await rest('aa_artifacts?on_conflict=id', { method: 'POST', headers, body: JSON.stringify(artRows) });
  }
}

/** Download helper — turns an artifact into a real file download. */
export function downloadArtifact(artifact: ArtifactItem): void {
  if (artifact.kind === 'image') {
    const a = document.createElement('a');
    a.href = artifact.content;
    a.download = artifact.title.replace(/[^\w.-]+/g, '-');
    a.target = '_blank';
    a.rel = 'noreferrer';
    document.body.appendChild(a);
    a.click();
    a.remove();
    return;
  }
  const blob = new Blob([artifact.content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = artifact.title.replace(/[^\w.-]+/g, '-') + '.md';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Delete one memory remotely (local delete already happened). */
export function deleteRemoteMemory(userId: string, memoryId: string): void {
  void rest(`aa_memories?id=eq.${encodeURIComponent(memoryId)}&user_id=eq.${userId}`, {
    method: 'DELETE',
  });
}

/** Delete one conversation (and its messages via FK cascade) remotely. */
export function deleteRemoteConversation(userId: string, conversationId: string): void {
  void rest(`aa_conversations?id=eq.${encodeURIComponent(conversationId)}&user_id=eq.${userId}`, {
    method: 'DELETE',
  });
}

/** Delete one task remotely (gap-closure: task delete). No-op-safe. */
export function deleteRemoteTask(userId: string, taskId: string): void {
  void rest(`aa_tasks?id=eq.${encodeURIComponent(taskId)}&user_id=eq.${userId}`, {
    method: 'DELETE',
  });
}

/** Delete one artifact remotely (gap-closure: artifact delete). No-op-safe. */
export function deleteRemoteArtifact(userId: string, artifactId: string): void {
  void rest(`aa_artifacts?id=eq.${encodeURIComponent(artifactId)}&user_id=eq.${userId}`, {
    method: 'DELETE',
  });
}

/** Full per-scope data export (gap-closure: Settings → Export all data). */
export function buildFullExport(scope: string): string {
  const payload = {
    app: 'Anthony ASI',
    scope: scope === GUEST_SCOPE ? 'guest' : 'account',
    exportedAt: new Date().toISOString(),
    conversations: loadConversations(scope) || [],
    memories: loadMemories(scope),
    tasks: loadTasks(scope),
    artifacts: loadArtifacts(scope),
    usage: loadUsage(scope),
  };
  return JSON.stringify(payload, null, 2);
}

export function downloadTextFile(filename: string, text: string, mime = 'application/json'): void {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
