import { engineName, hasMy1214, hasOwnHost, hasUncensoredKey, my1214Model, my1214Status, ownHostModel, ownHostStatus, slotsStatus, sendJson } from "./_ideavo.js";
export default function handler(req: any, res: any) {
  if (req.method === "OPTIONS") return sendJson(res, 200, { ok: true });
  return sendJson(res, 200, {
    status: "ok", assistant: "Anthony Asi", engine: engineName(),
    engineSeated: hasUncensoredKey(),
    model: hasMy1214() ? my1214Model() : hasOwnHost() ? ownHostModel() : null,
    hasApiKey: false, uncensoredKey: hasUncensoredKey(),
    default: "my-uncensored", fallback: null, noFallback: true,
    slots: slotsStatus(),
    my1214: { seated: hasMy1214(), status: my1214Status(), model: my1214Model() },
    ownHost: { seated: hasOwnHost(), status: ownHostStatus(), model: ownHostModel() },
    keylessFallback: false, timestamp: new Date().toISOString(),
  });
}
