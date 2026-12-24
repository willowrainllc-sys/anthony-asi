// Anthony ASI chat engine. Own-host FIRST when OWN_OLLAMA_BASE_URL is seated
// (our own Ollama gateway, no provider key, no pay), then Ideavo/DeepSeek
// when IDEAVO_API_KEY is set, otherwise the same keyless fallback chain as
// Anthony Uncensored (cc4d669). No secret values in code; keyless providers
// are called with no key.
// Own-host env (seat in Vercel Production, values never in code/chat):
//   OWN_OLLAMA_BASE_URL  e.g. https://gen-x.<tailnet>.ts.net/v1
//   OWN_OLLAMA_MODEL     default eriktonon/deepseek-v4.1-flash-1017:latest
//   OWN_GATEWAY_TOKEN    our own invented gateway token (Bearer), if set
//   OWN_OLLAMA_TIMEOUT_MS optional, default 300000 (CPU host is slow; the
//                        Vercel Hobby function cap of 60s still applies
//                        until the plan/function limit allows longer)
// HONEST LABEL: the own-host model is eriktonon/deepseek-v4.1-flash-1017
// (9B-class quant on our host). It is NOT the 763B DeepSeek V4.1 Flash
// 1214 Uncensored weights; never label it as such.
export const IDEAVO_BASE_URL = process.env.IDEAVO_BASE_URL || "https://pulse.ideavo.ai/v1";
export const IDEAVO_MODEL = process.env.IDEAVO_MODEL || "deepseek/deepseek-v4.1-flash-1017";
export const hasApiKey = () => Boolean(process.env.IDEAVO_API_KEY);
export const OWN_OLLAMA_MODEL_DEFAULT = "eriktonon/deepseek-v4.1-flash-1017:latest";
export const ownHostBaseUrl = () => (process.env.OWN_OLLAMA_BASE_URL || "").trim().replace(/\/+$/, "");
export const ownHostModel = () => (process.env.OWN_OLLAMA_MODEL || "").trim() || OWN_OLLAMA_MODEL_DEFAULT;
export const hasOwnHost = () => Boolean(ownHostBaseUrl());
export const ownHostStatus = () => (hasOwnHost() ? "online" : "needs-host");
export const engineName = () => (hasOwnHost() ? "own-host" : process.env.OPENUNCENSORED_API_KEY ? "openuncensored" : process.env.CHUTES_API_KEY ? "chutes" : hasApiKey() ? "ideavo" : "keyless-fallback");
export const AUTO_MODEL = "deepseek-v4.1-flash-1214-uncensored";
export const hasProviderUncensoredKey = () => Boolean(process.env.OPENUNCENSORED_API_KEY || process.env.CHUTES_API_KEY);
// Own-host counts as the uncensored engine being seated (our host, our
// model); provider-key status stays separate via hasProviderUncensoredKey
// so the 1214 Uncensored entry is never claimed online on own-host alone.
export const hasUncensoredKey = () => Boolean(hasOwnHost() || hasProviderUncensoredKey());
// Honest fallback only if Auto #1 unavailable: stock DeepSeek first.
export const FREE_PROVIDERS = [
  { name: "ovh-deepseek", url: "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions", model: "DeepSeek-V4.1-Flash-1017" },
  { name: "kilo", url: "https://ai-gateway.kilo.ai/api/v1/chat/completions", model: "kilo-auto/free" },
  { name: "ovh-gpt-oss", url: "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions", model: "gpt-oss-120b" },
  { name: "llm7", url: "https://api.llm7.io/v1/chat/completions", model: "gpt-oss:20b" },
  { name: "keylessai", url: "https://keylessai.thryx.workers.dev/v1/chat/completions", model: "gpt-4o-mini" },
  { name: "pollinations", url: "https://text.pollinations.ai/openai", model: "openai-fast" },
];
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
function extractText(j:any):string{
  const c=j?.choices?.[0];
  const vals=[c?.message?.content,c?.delta?.content,c?.text,j?.text,j?.content,j?.response,j?.message?.content];
  for(const v of vals){
    if(typeof v==="string"&&v.trim())return v;
    if(Array.isArray(v)){const t=v.map((p:any)=>typeof p==="string"?p:(p?.text||p?.content||"")).join("");if(t.trim())return t;}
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
    const raw=await r.text();
    if (!r.ok) throw new Error(`${r.status}`);
    let text="";
    try{text=extractText(JSON.parse(raw));}catch{
      // Some providers return SSE even when stream:false; parse data: lines.
      for(const line of raw.split(/\r?\n/)){
        const s=line.trim(); if(!s.startsWith("data:"))continue;
        const d=s.slice(5).trim(); if(!d||d==="[DONE]")continue;
        try{text+=extractText(JSON.parse(d));}catch{}
      }
      if(!text.trim()&&raw.trim()&&!raw.trim().startsWith("<"))text=raw.trim();
    }
    if (!text.trim()) throw new Error("empty");
    return text;
  } finally { clearTimeout(t); }
}
export type ChatResult = { text: string; engine: string; model: string; disclosure: string; fallbackFrom?: string };
export async function chatCompletion(messages: Msg[]): Promise<ChatResult> {
  const msgs = normalize(messages);
  // Own-host FIRST: our Ollama gateway, no provider key, no pay. Only on
  // own-host error do we fall through to the existing chain, and the
  // disclosure then names the actual fallback engine/model — it never
  // claims own-host answered when it did not.
  let fallbackFrom: string | undefined;
  if (hasOwnHost()) {
    const model = ownHostModel();
    const timeoutMs = Number(process.env.OWN_OLLAMA_TIMEOUT_MS) > 0 ? Number(process.env.OWN_OLLAMA_TIMEOUT_MS) : 300000;
    try {
      const text = await callProvider(`${ownHostBaseUrl()}/chat/completions`, model, msgs, process.env.OWN_GATEWAY_TOKEN || undefined, timeoutMs);
      return { text, engine: "own-host", model, disclosure: `engine=own-host model=${model}` };
    } catch { fallbackFrom = "own-host"; /* honest fallback below */ }
  }
  const disclose = (engine: string, model: string) => fallbackFrom
    ? `engine=${engine} model=${model} (fallback: own-host unavailable, own-host did not answer)`
    : `engine=${engine} model=${model}`;
  // Auto #1 period: DeepSeek V4.1 Flash 1214 Uncensored.
  if (process.env.OPENUNCENSORED_API_KEY) {
    try { const model = process.env.OPENUNCENSORED_MODEL || AUTO_MODEL; return { text: await callProvider(`${(process.env.OPENUNCENSORED_BASE_URL || "https://api.openuncensored.com/v1").replace(/\/$/, "")}/chat/completions`, model, msgs, process.env.OPENUNCENSORED_API_KEY), engine: "openuncensored", model, disclosure: disclose("openuncensored", model), fallbackFrom }; }
    catch { /* honest fallback below */ }
  }
  if (process.env.CHUTES_API_KEY) {
    const m = "dealignai/DeepSeek-V4.1-Flash-1214-UNCENSORED-TEE";
    try { return { text: await callProvider("https://llm.chutes.ai/v1/chat/completions", m, msgs, process.env.CHUTES_API_KEY), engine: "chutes", model: m, disclosure: disclose("chutes", m), fallbackFrom }; }
    catch { /* honest fallback below */ }
  }
  const key = process.env.IDEAVO_API_KEY;
  if (key) {
    try { return { text: await callProvider(`${IDEAVO_BASE_URL.replace(/\/$/, "")}/chat/completions`, IDEAVO_MODEL, msgs, key), engine: "ideavo", model: IDEAVO_MODEL, disclosure: disclose("ideavo", IDEAVO_MODEL), fallbackFrom }; }
    catch { /* fall through to keyless chain */ }
  }
  let last: any;
  for (const p of FREE_PROVIDERS) {
    try { const text=await callProvider(p.url, p.model, msgs); if(text.trim())return { text, engine: p.name, model: p.model, disclosure: disclose(p.name, p.model), fallbackFrom }; }
    catch (e) { last = e; }
  }
  throw last || new Error("all providers failed");
}
export function sendJson(res: any, status: number, obj: any) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("access-control-allow-origin", "*");
  res.setHeader("access-control-allow-headers", "content-type, authorization");
  res.setHeader("access-control-allow-methods", "GET, POST, OPTIONS");
  res.end(JSON.stringify(obj));
}
