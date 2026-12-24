// ASI-AGENT-TASKS-1 — save task before execute; Allow/Deny decide once.
// Durable only when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are seated AND
// migration 004_agent_tasks_approvals.sql has run; otherwise honest
// warm-instance memory (store label says so, never claims durable).
import crypto from "node:crypto";

const TTL_MS = 30 * 60_000;
const mem = (globalThis.__asiAgentTasks ??= new Map());
const sbUrl = () => (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const sbKey = () => process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const argsHash = (a) => crypto.createHash("sha256").update(JSON.stringify(a ?? {})).digest("base64url");

function ownerOf(req, res) {
  const m = /(?:^|;\s*)asi_owner=([A-Za-z0-9-]{8,64})/.exec(req.headers.cookie || "");
  if (m) return m[1];
  const id = crypto.randomUUID();
  res.setHeader("Set-Cookie", `asi_owner=${id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000`);
  return id;
}
async function sb(path, opts = {}) {
  const r = await fetch(`${sbUrl()}/rest/v1/${path}`, {
    ...opts,
    headers: { apikey: sbKey(), Authorization: `Bearer ${sbKey()}`,
      "content-type": "application/json", Prefer: "return=representation", ...(opts.headers || {}) },
  });
  if (!r.ok) throw new Error(`supabase ${r.status}`);
  return r.status === 204 ? null : r.json();
}
const durableReady = () => Boolean(sbUrl() && sbKey());
const rowToTask = (r) => ({ id: r.id, type: "task", tool: r.tool, status: r.status,
  payload: { title: r.title, ...(r.args || {}) }, args: r.args, result: r.result,
  error: r.error, createdAt: r.created_at, decidedAt: r.decided_at });

async function listTasks(owner) {
  if (durableReady()) {
    try {
      const rows = await sb(`agent_tasks?owner_key=eq.${encodeURIComponent(owner)}&order=created_at.desc&limit=100`);
      return { store: "supabase", durable: true, tasks: rows.map(rowToTask) };
    } catch { /* table/env not seated yet: fall through honest memory */ }
  }
  const tasks = [...mem.values()].filter((t) => t.owner === owner)
    .sort((a, b) => b.createdAt - a.createdAt);
  return { store: "memory-warm-instance", durable: false, tasks };
}
async function saveTask(owner, body) {
  const title = String(body?.payload?.title || body?.title || body?.tool || "Task").slice(0, 160);
  const tool = String(body?.tool || "task/run").slice(0, 80);
  const args = body?.args || { title };
  const status = body?.readOnly ? "queued" : "needs_approval";
  if (durableReady()) {
    try {
      const rows = await sb("agent_tasks", { method: "POST", body: JSON.stringify({
        owner_key: owner, title, tool, args, args_hash: argsHash(args),
        read_only: Boolean(body?.readOnly), status }) });
      return { store: "supabase", durable: true, task: rowToTask(rows[0]) };
    } catch { /* fall through */ }
  }
  const task = { id: crypto.randomUUID(), owner, type: "task", tool, status,
    payload: { title }, args, argsHash: argsHash(args), result: null, error: null,
    createdAt: Date.now(), decidedAt: null };
  mem.set(task.id, task);
  return { store: "memory-warm-instance", durable: false, task };
}
async function decide(owner, id, decision) {
  // Durable claim-once: only a still-pending row flips.
  if (durableReady()) {
    try {
      const rows = await sb(`agent_tasks?id=eq.${encodeURIComponent(id)}&owner_key=eq.${encodeURIComponent(owner)}&status=eq.needs_approval`, {
        method: "PATCH", body: JSON.stringify(decision === "deny"
          ? { status: "denied", result: "Denied — nothing ran.", decided_at: new Date().toISOString(), updated_at: new Date().toISOString() }
          : { status: "done", result: "Approved — task saved for the agent to work.", decided_at: new Date().toISOString(), updated_at: new Date().toISOString() }) });
      if (rows?.length) return { ok: true, store: "supabase", durable: true, task: rowToTask(rows[0]) };
      return { ok: false, error: "Task not found or already decided." };
    } catch { /* fall through to memory */ }
  }
  const t = mem.get(id);
  if (!t || t.owner !== owner) return { ok: false, error: "Task not found." };
  if (t.status === "needs_approval" && Date.now() - t.createdAt > TTL_MS) t.status = "expired";
  if (t.status !== "needs_approval") return { ok: false, error: `Already ${t.status}.`, task: t };
  t.decidedAt = Date.now();
  if (decision === "deny") { t.status = "denied"; t.result = "Denied — nothing ran."; }
  else if (argsHash(t.args) !== t.argsHash) { t.status = "failed"; t.error = "Saved arguments changed; refusing to run."; }
  else { t.status = "done"; t.result = "Approved — task saved for the agent to work."; }
  return { ok: t.status !== "failed", store: "memory-warm-instance", durable: false, task: t };
}

export default async function handler(req, res) {
  const owner = ownerOf(req, res);
  try {
    if (req.method === "GET") {
      const out = await listTasks(owner);
      return res.status(200).json({ ok: true, marker: "ASI-AGENT-TASKS-1", ...out });
    }
    if (req.method === "POST" || req.method === "PATCH") {
      const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
      if (body.action === "decide" || body.decision) {
        const out = await decide(owner, String(body.id || ""), body.decision === "deny" ? "deny" : "allow");
        return res.status(out.ok ? 200 : 409).json({ marker: "ASI-AGENT-TASKS-1", ...out });
      }
      const out = await saveTask(owner, body);
      return res.status(201).json({ ok: true, marker: "ASI-AGENT-TASKS-1", ...out });
    }
    return res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    return res.status(500).json({ error: String(e?.message || e) });
  }
}
