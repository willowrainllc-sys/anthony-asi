// Netlify Function equivalent of GET /api/health (Express server.ts).
import { jsonResponse } from './lib';

export default async (req: Request): Promise<Response> => {
  if (req.method !== 'GET') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }
  return jsonResponse({
    status: 'ok',
    assistant: 'Anthony Asi',
    hasApiKey: Boolean(process.env.GEMINI_API_KEY),
    timestamp: new Date().toISOString(),
  });
};
