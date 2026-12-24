import { engineName, hasApiKey, hasOwnHost, hasProviderUncensoredKey, ownHostModel, ownHostStatus, AUTO_MODEL, IDEAVO_MODEL, FREE_PROVIDERS, sendJson } from "./_ideavo.js";
export default function handler(req: any, res: any) {
  if (req.method === "OPTIONS") return sendJson(res, 200, { ok: true });
  return sendJson(res, 200, {
    ok: true, backend: "online", engine: engineName(),
    ownHost: {
      seated: hasOwnHost(), status: ownHostStatus(), model: ownHostModel(),
      // Env names only, never values. Seating = gateway URL + token on our host.
      needs: hasOwnHost() ? [] : ["OWN_OLLAMA_BASE_URL", "OWN_OLLAMA_MODEL", "OWN_GATEWAY_TOKEN"],
    },
    models: [
      // Own-host first (Auto #1 when seated). Honest label: this is the
      // eriktonon/deepseek-v4.1-flash-1017 quant on our host, NOT the
      // 763B DeepSeek V4.1 Flash 1214 Uncensored weights.
      { id: ownHostModel(), name: "eriktonon/deepseek-v4.1-flash-1017 own-host", provider: "own-host", status: ownHostStatus() },
      { id: AUTO_MODEL, name: "DeepSeek V4.1 Flash 1214 Uncensored", provider: "openuncensored", status: hasProviderUncensoredKey() ? "online" : "needs-key" },
      { id: IDEAVO_MODEL, name: "DeepSeek V4.1 Flash", provider: hasApiKey() ? "ideavo" : "keyless-fallback", status: "fallback" },
      ...FREE_PROVIDERS.map((p) => ({ id: p.model, name: p.model, provider: p.name, status: "fallback" })),
      { id: "gemini-2.5-flash", name: "Gemini 2.5 Flash", provider: "gemini", status: "fallback" },
    ],
  });
}
