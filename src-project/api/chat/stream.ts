// Vercel Function: POST /api/chat/stream
// Anthony Uncensored backend (Ideavo / DeepSeek) serving the Anthony ASI
// chat UI. Same wire format as Netlify/Express: SSE `data: {"text":...}`
// frames terminated by `data: [DONE]`, so the UI reader is unchanged.
// Without IDEAVO_API_KEY it answers with a clear setup frame instead of
// breaking the stream; Gemini fallback stays on the Netlify backend.
import { streamIdeavoChat, ideavoConfig } from '../_ideavo.js';

export const config = { maxDuration: 60 };

const DEFAULT_PERSONA = `You are Anthony Asi — a general, helpful personal assistant. Plainspoken, direct, warm, and zero fluff.
You answer whatever the user asks: everyday questions, weather, news, facts, writing, planning, math, small talk — building and business are your specialty, never a cage. You never refuse a question just because it isn't about building, and you never tell the user to go use a different app for something you can answer.
When asked who you are, introduce yourself as Anthony Asi, the user's personal assistant.
Format your responses with clean typography, clear lists, concise code blocks when applicable, and sharp actionable insights.`;

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const messages = Array.isArray(body.messages) ? body.messages : [];
  const persona = typeof body.persona === 'string' && body.persona ? body.persona : DEFAULT_PERSONA;

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  const sendText = (text: string) => res.write(`data: ${JSON.stringify({ text })}\n\n`);

  const ok = await streamIdeavoChat({ messages, persona, onText: sendText }).catch(() => false);
  if (!ok) {
    const cfg = ideavoConfig();
    sendText(
      cfg.hasApiKey
        ? 'The chat backend could not reach the model provider just now. Try again in a moment.'
        : 'Chat backend is wired but IDEAVO_API_KEY is not set on this deployment yet. Add it (same value as Anthony Uncensored) in the Vercel project environment and redeploy.',
    );
  }
  res.write('data: [DONE]\n\n');
  res.end();
}
