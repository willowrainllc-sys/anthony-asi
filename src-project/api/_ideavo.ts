// Anthony ASI chat engine — HIS uncensored models ONLY (ASI-MY-UNCENSORED-1).
// Auto/default order, no other lane, no silent/commercial/free fallback:
//   1. MY_1214 slot   MY_1214_BASE_URL / MY_1214_MODEL / MY_1214_TOKEN
//                     (Anthony's DeepSeek V4.1 Flash 1214 Uncensored host,
//                      OpenAI-compatible /chat/completions, Bearer token)
//   2. gen-x own-host OWN_OLLAMA_BASE_URL / OWN_OLLAMA_MODEL /
//                     OWN_GATEWAY_TOKEN
//                     (default eriktonon/deepseek-v4.1-flash-1017:latest —
//                      the 9B exact quant on gen-x, NOT the 763B 1214
//                      weights; never relabel it as 1214)
// If neither slot is seated/answering: honest error
// "MY UNCENSORED MODEL NOT ANSWERING" (code MY_UNCENSORED_NOT_ANSWERING).
// Removed from Auto: Ideavo, OpenUncensored, Chutes, kilo, OVH, LLM7,
// KeylessAI, Pollinations and every other provider/free/commercial route.
// HF, if present, is an explicit separate lane only — never Auto fallback.
// Env values are seated in the hosting environment only, never in code/chat.
// Filename kept (_ideavo.ts) so existing imports/chat/login do not break.
export const AUTO_MODEL = "deepseek-v4.1-flash-1214-uncensored";
export const OWN_OLLAMA_MODEL_DEFAULT = "eriktonon/deepseek-v4.1-flash-1017:latest";

// --- Slot 1: Anthony's 1214 host ---
export const my1214BaseUrl = () => (process.env.MY_1214_BASE_URL || "").trim().replace(/\/+$/, "");
export const my1214Model = () => (process.env.MY_1214_MODEL || "").trim() || AUTO_MODEL;
export const hasMy1214 = () => Boolean(my1214BaseUrl());
export const my1214Status = () => (hasMy1214() ? "online" : "needs-host");

// --- Slot 2: gen-x own-host Ollama (9B exact) ---
export const ownHostBaseUrl = () => (process.env.OWN_OLLAMA_BASE_URL || "").trim().replace(/\/+$/, "");
export const ownHostModel = () => (process.env.OWN_OLLAMA_MODEL || "").trim() || OWN_OLLAMA_MODEL_DEFAULT;
export const hasOwnHost = () => Boolean(ownHostBaseUrl());
export const ownHostStatus = () => (hasOwnHost() ? "online" : "needs-host");

// Seated = base URL env present (values never returned, env names only).
export const slotsStatus = () => [
  {
    slot: "my-1214", engine: "my-1214", seated: hasMy1214(), status: my1214Status(),
    model: my1214Model(), label: "DeepSeek V4.1 Flash 1214 Uncensored (Anthony's host)",
    needs: hasMy1214() ? [] : ["MY_1214_BASE_URL", "MY_1214_MODEL", "MY_1214_TOKEN"],
  },
  {
    slot: "own-host-gen-x", engine: "own-host", seated: hasOwnHost(), status: ownHostStatus(),
    model: ownHostModel(), label: "eriktonon/deepseek-v4.1-flash-1017:latest gen-x 9B exact (not 763B 1214)",
    needs: hasOwnHost() ? [] : ["OWN_OLLAMA_BASE_URL", "OWN_OLLAMA_MODEL", "OWN_GATEWAY_TOKEN"],
  },
];
export const engineName = () => (hasMy1214() ? "my-1214" : hasOwnHost() ? "own-host" : "my-uncensored-not-answering");
export const hasUncensoredKey = () => Boolean(hasMy1214() || hasOwnHost());

// Backward-compat exports for existing importers. These lanes are NOT used
// by Auto anymore; values kept only so imports do not break.
export const IDEAVO_BASE_URL = process.env.IDEAVO_BASE_URL || "";
export const IDEAVO_MODEL = process.env.IDEAVO_MODEL || "deepseek/deepseek-v4.1-flash-1017";
export const hasApiKey = () => false;
export const hasProviderUncensoredKey = () => false;
export const FREE_PROVIDERS: { name: string; url: string; model: string }[] = [];

type Msg = { role: string; content: any };
function normalize(messages: Msg[]): Msg[] {
  const out: Msg[] = [{ role: "system", content: process.env.IDEAVO_SYSTEM_PROMPT || "You are Anthony Asi, a helpful AI companion. Answer directly and concisely unless asked for detail." }];
  for (const m of (messages || []).slice(-20)) {
    let c = m?.content;
    if (Array.isArray(c)) c = c.map((p: any) => p?.text || p?.content || "").join("\n");
    if (typeof c === "string" && c.trim()) out.push({ role: m.role === "assistant" ? "assistant" : "user", content: c });
  }
  return out;
}
function extractText(j: any): string {
  const c = j?.choices?.[0];
  const vals = [c?.message?.content, c?.delta?.content, c?.text, j?.text, j?.content, j?.response, j?.message?.content];
  for (const v of vals) {
    if (typeof v === "string" && v.trim()) return v;
    if (Array.isArray(v)) { const t = v.map((p: any) => typeof p === "string" ? p : (p?.text || p?.content || "")).join(""); if (t.trim()) return t; }
  }
  return "";
}
async function callProvider(url: string, model: string, messages: Msg[], key?: string, timeoutMs = 45000): Promise<string> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, {
      method: "POST", signal: ctrl.signal,
      headers: { "content-type": "application/json", ...(key ? { authorization: `Bearer ${key}` } : {}) },
      body: JSON.stringify({ model, messages, stream: false }),
    });
    const raw = await r.text();
    if (!r.ok) throw new Error(`${r.status}`);
    let text = "";
    try { text = extractText(JSON.parse(raw)); } catch {
      for (const line of raw.split(/\r?\n/)) {
        const s = line.trim(); if (!s.startsWith("data:")) continue;
        const d = s.slice(5).trim(); if (!d || d === "[DONE]") continue;
        try { text += extractText(JSON.parse(d)); } catch {}
      }
      if (!text.trim() && raw.trim() && !raw.trim().startsWith("<")) text = raw.trim();
    }
    if (!text.trim()) throw new Error("empty");
    return text;
  } finally { clearTimeout(t); }
}
export type ChatResult = { text: string; engine: string; model: string; disclosure: string; fallbackFrom?: string };
export async function chatCompletion(messages: Msg[]): Promise<ChatResult> {
  const msgs = normalize(messages);
  const attempts: string[] = [];
  // Slot 1: Anthony's 1214 host, when seated.
  if (hasMy1214()) {
    const model = my1214Model();
    const timeoutMs = Number(process.env.MY_1214_TIMEOUT_MS) > 0 ? Number(process.env.MY_1214_TIMEOUT_MS) : 300000;
    try {
      const text = await callProvider(`${my1214BaseUrl()}/chat/completions`, model, msgs, process.env.MY_1214_TOKEN || undefined, timeoutMs);
      return { text, engine: "my-1214", model, disclosure: `engine=my-1214 model=${model} (Anthony's 1214 Uncensored host)` };
    } catch (e: any) { attempts.push(`my-1214 seated but not answering (${e?.name === "AbortError" ? "timeout" : e?.message || "error"})`); }
  } else {
    attempts.push("my-1214 not seated (MY_1214_BASE_URL unset)");
  }
  // Slot 2: gen-x own-host 9B exact, when seated. His model to his model
  // only — this is the required order, not a commercial/free fallback.
  if (hasOwnHost()) {
    const model = ownHostModel();
    const timeoutMs = Number(process.env.OWN_OLLAMA_TIMEOUT_MS) > 0 ? Number(process.env.OWN_OLLAMA_TIMEOUT_MS) : 300000;
    try {
      const text = await callProvider(`${ownHostBaseUrl()}/chat/completions`, model, msgs, process.env.OWN_GATEWAY_TOKEN || undefined, timeoutMs);
      const fallbackFrom = attempts.length && hasMy1214() ? "my-1214" : undefined;
      return {
        text, engine: "own-host", model,
        disclosure: `engine=own-host model=${model} (gen-x 9B exact, not 763B 1214)${fallbackFrom ? " (1214 slot did not answer, gen-x answered)" : ""}`,
        ...(fallbackFrom ? { fallbackFrom } : {}),
      };
    } catch (e: any) { attempts.push(`own-host gen-x seated but not answering (${e?.name === "AbortError" ? "timeout" : e?.message || "error"})`); }
  } else {
    attempts.push("own-host gen-x not seated (OWN_OLLAMA_BASE_URL unset)");
  }
  const err: any = new Error(`MY UNCENSORED MODEL NOT ANSWERING - ${attempts.join("; ")}. No fallback.`);
  err.code = "MY_UNCENSORED_NOT_ANSWERING";
  err.engine = "my-uncensored-not-answering";
  err.slots = slotsStatus();
  throw err;
}
export function sendJson(res: any, status: number, obj: any) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("access-control-allow-origin", "*");
  res.setHeader("access-control-allow-headers", "content-type, authorization");
  res.setHeader("access-control-allow-methods", "GET, POST, OPTIONS");
  res.end(JSON.stringify(obj));
}
