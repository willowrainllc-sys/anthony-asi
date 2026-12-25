import { chatCompletion, sendJson } from "../_ideavo.js";
// Hobby plan function cap is 60s; own-host call timeout is 300s by default
// (OWN_OLLAMA_TIMEOUT_MS) and takes full effect if/when the plan allows a
// longer maxDuration. Do not raise past the plan limit — it breaks deploys.
export const config = { maxDuration: 60 };
async function readBody(req: any): Promise<any> {
  if (req.body) return typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}
export default async function handler(req: any, res: any) {
  if (req.method === "OPTIONS") return sendJson(res, 200, { ok: true });
  if (req.method !== "POST") return sendJson(res, 405, { error: "POST only" });
  let body: any;
  try { body = await readBody(req); } catch { return sendJson(res, 400, { error: "bad json" }); }
  const messages = Array.isArray(body?.messages) ? body.messages
    : body?.message ? [{ role: "user", content: String(body.message) }]
    : body?.prompt ? [{ role: "user", content: String(body.prompt) }] : [];
  if (!messages.length) return sendJson(res, 400, { error: "messages required" });
  try {
    const { text, engine, model, disclosure, fallbackFrom } = await chatCompletion(messages);
    if (!text?.trim()) throw new Error("empty");
    res.statusCode = 200;
    res.setHeader("content-type", "text/event-stream; charset=utf-8");
    res.setHeader("cache-control", "no-cache");
    res.setHeader("access-control-allow-origin", "*");
    res.setHeader("access-control-allow-headers", "content-type, authorization");
    // Frontend reads e.text; delta/content kept for other clients.
    res.write(`data: ${JSON.stringify({ text, delta: text, content: text, engine, model, disclosure, ...(fallbackFrom ? { fallbackFrom } : {}) })}\n\n`);
    res.write("data: [DONE]\n\n");
    res.end();
  } catch (e: any) {
    // His uncensored models only: honest not-answering, no fallback lane.
    if (e?.code === "MY_UNCENSORED_NOT_ANSWERING") {
      return sendJson(res, 502, {
        error: "MY UNCENSORED MODEL NOT ANSWERING", code: e.code, detail: e.message,
        engine: "my-uncensored-not-answering", slots: e.slots, fallback: null,
      });
    }
    return sendJson(res, 502, { error: "MY UNCENSORED MODEL NOT ANSWERING", code: "MY_UNCENSORED_NOT_ANSWERING", fallback: null });
  }
}
