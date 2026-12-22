import { engineName, hasApiKey, IDEAVO_MODEL, FREE_PROVIDERS, sendJson } from "./_ideavo.js";
export default function handler(req: any, res: any) {
  if (req.method === "OPTIONS") return sendJson(res, 200, { ok: true });
  return sendJson(res, 200, {
    ok: true, backend: "online", engine: engineName(),
    models: [
      { id: IDEAVO_MODEL, name: "DeepSeek V4.1 Flash", provider: hasApiKey() ? "ideavo" : "keyless-fallback", status: "online" },
      ...FREE_PROVIDERS.map((p) => ({ id: p.model, name: p.model, provider: p.name, status: "fallback" })),
      { id: "gemini-2.5-flash", name: "Gemini 2.5 Flash", provider: "gemini", status: "fallback" },
    ],
  });
}
