// Netlify Function equivalent of GET /api/health (Express server.ts).
import { jsonResponse } from './lib';
import { ideavoConfig } from './ideavo';

export default async (req: Request): Promise<Response> => {
  if (req.method !== 'GET') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }
  const ideavo = ideavoConfig();
  return jsonResponse({
    status: 'ok',
    assistant: 'Anthony Asi',
    engine: ideavo.hasApiKey ? 'ideavo' : 'gemini-fallback',
    engineSeated: ideavo.hasApiKey,
    model: ideavo.model,
    hasApiKey: ideavo.hasApiKey || Boolean(process.env.GEMINI_API_KEY),
    timestamp: new Date().toISOString(),
  });
};
