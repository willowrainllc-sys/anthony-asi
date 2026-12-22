// Vercel Function: GET /api/models — same model system as Anthony
// Uncensored (DeepSeek V4.1 Flash via Ideavo), plus ASI Gemini fallbacks.
import { ideavoConfig } from './_ideavo.js';

export default function handler(req: any, res: any) {
  const ideavo = ideavoConfig();
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.status(200).json({
    ok: true,
    backend: ideavo.hasApiKey ? 'ready' : 'offline',
    models: [
      {
        id: ideavo.model,
        name: 'DeepSeek V4.1 Flash',
        provider: 'ideavo',
        status: ideavo.hasApiKey ? 'ready' : 'offline',
      },
      { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash', provider: 'gemini', status: 'fallback' },
      { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro', provider: 'gemini', status: 'fallback' },
      { id: 'gemini-2.5-flash-lite', name: 'Gemini 2.5 Flash Lite', provider: 'gemini', status: 'fallback' },
    ],
  });
}
