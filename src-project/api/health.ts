import { engineName, hasApiKey, hasUncensoredKey, AUTO_MODEL, sendJson } from "./_ideavo.js";
export default function handler(req: any, res: any) {
  if (req.method === "OPTIONS") return sendJson(res, 200, { ok: true });
  return sendJson(res, 200, {
    status: "ok", assistant: "Anthony Asi", engine: engineName(),
    engineSeated: hasUncensoredKey(), model: AUTO_MODEL, hasApiKey: hasApiKey(), uncensoredKey: hasUncensoredKey(),
    keylessFallback: true, timestamp: new Date().toISOString(),
  });
}
