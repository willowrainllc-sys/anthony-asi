// HF-LABELS-1 (2026-12-25): Hugging Face explicit tools/models lane for ASI.
// Default brain unchanged: Anthony uncensored own/free route. HF never a
// silent fallback, never relabeled uncensored. App-labeled env first:
// HF_TOKEN_ANTHONY_ASI, plain HF_TOKEN fallback. Value never returned.
// GET /api/hf?action=status|search&type=models&q=  POST /api/hf {model,prompt}
const MARKER = "HF-LABELS-1";
const ENV_NAMES = ["HF_TOKEN_ANTHONY_ASI", "HF_TOKEN"];
const envName = () => ENV_NAMES.find((n) => String(process.env[n] || "").trim().length > 0) || ENV_NAMES[0];
const token = () => String(process.env[envName()] || "").trim();
const seated = () => token().length > 0;
const auth = (): Record<string, string> => (seated() ? { Authorization: `Bearer ${token()}` } : {});
function send(res: any, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}
export default async function handler(req: any, res: any) {
  if (req.method === "OPTIONS") return send(res, 200, { ok: true });
  const url = new URL(req.url || "/api/hf", "https://anthonyasi.com");
  const action = url.searchParams.get("action") || (req.method === "POST" ? "chat" : "status");
  try {
    if (action === "status") {
      let hubReachable = false;
      try { hubReachable = (await fetch("https://huggingface.co/api/models?limit=1", { headers: auth() })).status === 200; } catch {}
      return send(res, 200, { ok: true, marker: MARKER, engine: "huggingface-tools", seated: seated(), hubReachable,
        envName: envName(), envNames: ENV_NAMES,
        defaultBrain: "anthony-uncensored-own/free-route (unchanged)",
        label: seated() ? `HF SEATED (${envName()})` : `HUB LIVE - ${envName()} NOT SEATED`,
        error: seated() ? null : `Set ${envName()} env in Vercel Production (HF_TOKEN fallback also accepted; hub search still keyless)` });
    }
    if (action === "search") {
      const t = url.searchParams.get("type") || "models";
      const type = ["models", "datasets", "spaces"].includes(t) ? t : "models";
      const q = url.searchParams.get("q") || "";
      const limit = Math.min(25, Math.max(1, parseInt(url.searchParams.get("limit") || "10", 10) || 10));
      const r = await fetch(`https://huggingface.co/api/${type}?search=${encodeURIComponent(q)}&limit=${limit}&sort=downloads&direction=-1`, { headers: auth() });
      if (!r.ok) return send(res, 502, { ok: false, marker: MARKER, engine: "huggingface-hub", error: `HF hub HTTP ${r.status}` });
      const rows = (await r.json()) as Array<Record<string, unknown>>;
      return send(res, 200, { ok: true, marker: MARKER, engine: "huggingface-hub", type, q, seated: seated(), envName: envName(),
        results: rows.map((m) => ({ id: m.id, downloads: m.downloads ?? null, likes: m.likes ?? null, pipeline: m.pipeline_tag ?? null })) });
    }
    if (action === "chat" && req.method === "POST") {
      if (!seated()) return send(res, 502, { ok: false, marker: MARKER, engine: "huggingface-router", seated: false, envName: envName(),
        error: `HF NOT SEATED - set ${envName()} env in Vercel Production (HF_TOKEN fallback also accepted). No fallback used.` });
      let body: any = req.body;
      if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
      const model = String(body?.model || ""); const prompt = String(body?.prompt || "");
      if (!/^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(model) || !prompt)
        return send(res, 400, { ok: false, error: "model org/name and prompt required" });
      const r = await fetch("https://router.huggingface.co/v1/chat/completions", { method: "POST",
        headers: { ...auth(), "Content-Type": "application/json" },
        body: JSON.stringify({ model, messages: [{ role: "user", content: prompt.slice(0, 8000) }], max_tokens: 1024 }) });
      const j: any = await r.json().catch(() => ({}));
      if (!r.ok) return send(res, 502, { ok: false, marker: MARKER, engine: "huggingface-router", seated: true, envName: envName(),
        error: `HF router HTTP ${r.status}: ${String(j?.error?.message || j?.error || "").slice(0, 300)}` });
      return send(res, 200, { ok: true, marker: MARKER, engine: "huggingface-router", seated: true, envName: envName(), model,
        reply: j?.choices?.[0]?.message?.content ?? "" });
    }
    return send(res, 400, { ok: false, error: "action=status|search, or POST chat" });
  } catch (e: any) {
    return send(res, 502, { ok: false, marker: MARKER, error: String(e?.message || e).slice(0, 300) });
  }
}
