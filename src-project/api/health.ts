import { engineName, hasApiKey, hasOwnHost, hasUncensoredKey, ownHostModel, ownHostStatus, AUTO_MODEL, sendJson } from "./_ideavo.js";
export default function handler(req: any, res: any) {
  if (req.method === "OPTIONS") return sendJson(res, 200, { ok: true });
  return sendJson(res, 200, {
    status: "ok", assistant: "Anthony Asi", engine: engineName(),
    engineSeated: hasUncensoredKey(), model: hasOwnHost() ? ownHostModel() : AUTO_MODEL, hasApiKey: hasApiKey(), uncensoredKey: hasUncensoredKey(),
    ownHost: { seated: hasOwnHost(), status: ownHostStatus(), model: ownHostModel() },
    keylessFallback: true, timestamp: new Date().toISOString(),
  });
}
