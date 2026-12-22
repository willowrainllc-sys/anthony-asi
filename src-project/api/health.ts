import { engineName, hasApiKey, IDEAVO_MODEL, sendJson } from "./_ideavo.js";
export default function handler(req: any, res: any) {
  if (req.method === "OPTIONS") return sendJson(res, 200, { ok: true });
  return sendJson(res, 200, {
    status: "ok", assistant: "Anthony Asi", engine: engineName(),
    engineSeated: true, model: IDEAVO_MODEL, hasApiKey: hasApiKey(),
    keylessFallback: true, timestamp: new Date().toISOString(),
  });
}
