// Vercel Function: GET /api/health
import { ideavoConfig } from './_ideavo.js';

export default function handler(req: any, res: any) {
  const ideavo = ideavoConfig();
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.status(200).json({
    status: 'ok',
    assistant: 'Anthony Asi',
    engine: ideavo.hasApiKey ? 'ideavo' : 'gemini-fallback',
    engineSeated: ideavo.hasApiKey,
    model: ideavo.model,
    hasApiKey: ideavo.hasApiKey || Boolean(process.env.GEMINI_API_KEY),
    timestamp: new Date().toISOString(),
  });
}
