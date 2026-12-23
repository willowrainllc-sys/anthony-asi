// Anthony ASI chat engine: Ideavo/DeepSeek primary when IDEAVO_API_KEY is set,
// otherwise the same keyless fallback chain as Anthony Uncensored (cc4d669).
// No secret values in code; keyless providers are called with no key.
export const IDEAVO_BASE_URL = process.env.IDEAVO_BASE_URL || "https://pulse.ideavo.ai/v1";
export const IDEAVO_MODEL = process.env.IDEAVO_MODEL || "deepseek/deepseek-v4.1-flash-1017";
export const hasApiKey = () => Boolean(process.env.IDEAVO_API_KEY);
export const engineName = () => (process.env.OPENUNCENSORED_API_KEY ? "openuncensored" : process.env.CHUTES_API_KEY ? "chutes" : hasApiKey() ? "ideavo" : "keyless-fallback");
export const AUTO_MODEL = "deepseek-v4.1-flash-1214-uncensored";
export const hasUncensoredKey = () => Boolean(process.env.OPENUNCENSORED_API_KEY || process.env.CHUTES_API_KEY);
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
async function callProvider(url: string, model: string, messages: Msg[], key?: string): Promise<string> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 45000);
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
export async function chatCompletion(messages: Msg[]): Promise<{ text: string; engine: string; model: string }> {
  const msgs = normalize(messages);
  // Auto #1 period: DeepSeek V4.1 Flash 1214 Uncensored.
  if (process.env.OPENUNCENSORED_API_KEY) {
    try { return { text: await callProvider(`${(process.env.OPENUNCENSORED_BASE_URL || "https://api.openuncensored.com/v1").replace(/\/$/, "")}/chat/completions`, process.env.OPENUNCENSORED_MODEL || AUTO_MODEL, msgs, process.env.OPENUNCENSORED_API_KEY), engine: "openuncensored", model: process.env.OPENUNCENSORED_MODEL || AUTO_MODEL }; }
    catch { /* honest fallback below */ }
  }
  if (process.env.CHUTES_API_KEY) {
    const m = "dealignai/DeepSeek-V4.1-Flash-1214-UNCENSORED-TEE";
    try { return { text: await callProvider("https://llm.chutes.ai/v1/chat/completions", m, msgs, process.env.CHUTES_API_KEY), engine: "chutes", model: m }; }
    catch { /* honest fallback below */ }
  }
  const key = process.env.IDEAVO_API_KEY;
  if (key) {
    try { return { text: await callProvider(`${IDEAVO_BASE_URL.replace(/\/$/, "")}/chat/completions`, IDEAVO_MODEL, msgs, key), engine: "ideavo", model: IDEAVO_MODEL }; }
    catch { /* fall through to keyless chain */ }
  }
  let last: any;
  for (const p of FREE_PROVIDERS) {
    try { const text=await callProvider(p.url, p.model, msgs); if(text.trim())return { text, engine: p.name, model: p.model }; }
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
