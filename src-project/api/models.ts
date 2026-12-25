import { engineName, hasMy1214, hasOwnHost, my1214Model, my1214Status, ownHostModel, ownHostStatus, slotsStatus, sendJson } from "./_ideavo.js";
// Auto/default = Anthony's uncensored models only, in order:
// my-1214 slot first when seated, then gen-x own-host 9B exact.
// No commercial/free/Pollinations fallback is listed or used.
export default function handler(req: any, res: any) {
  if (req.method === "OPTIONS") return sendJson(res, 200, { ok: true });
  return sendJson(res, 200, {
    ok: true, backend: "online", engine: engineName(),
    default: "my-uncensored", fallback: null, noFallback: true,
    slots: slotsStatus(),
    my1214: {
      seated: hasMy1214(), status: my1214Status(), model: my1214Model(),
      needs: hasMy1214() ? [] : ["MY_1214_BASE_URL", "MY_1214_MODEL", "MY_1214_TOKEN"],
    },
    ownHost: {
      seated: hasOwnHost(), status: ownHostStatus(), model: ownHostModel(),
      // Env names only, never values. Seating = gateway URL + token on gen-x.
      needs: hasOwnHost() ? [] : ["OWN_OLLAMA_BASE_URL", "OWN_OLLAMA_MODEL", "OWN_GATEWAY_TOKEN"],
    },
    models: [
      { id: my1214Model(), name: "DeepSeek V4.1 Flash 1214 Uncensored (Anthony's host)", provider: "my-1214", status: my1214Status(), slot: 1 },
      // Honest label: eriktonon/deepseek-v4.1-flash-1017:latest on gen-x is
      // the 9B exact quant, NOT the 763B 1214 Uncensored weights.
      { id: ownHostModel(), name: "eriktonon/deepseek-v4.1-flash-1017:latest gen-x 9B exact (not 763B 1214)", provider: "own-host", status: ownHostStatus(), slot: 2 },
    ],
  });
}
