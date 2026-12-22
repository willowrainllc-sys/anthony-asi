// Anthony Uncensored backend, ported to Anthony ASI.
// Same provider/model/system wiring as anthony-uncensored
// (src/app/api/chat/route.ts + src/lib/system.ts): OpenAI-compatible
// Ideavo endpoint, streaming chat completions, env-driven system prompt.
// Env NAMES only here; values live in the deployment environment:
//   IDEAVO_API_KEY, IDEAVO_BASE_URL, IDEAVO_MODEL,
//   IDEAVO_SYSTEM_NAME, IDEAVO_SYSTEM_TAGLINE, IDEAVO_SYSTEM_PROMPT
// ASI keeps its own persona by default (passed in by the caller);
// IDEAVO_SYSTEM_PROMPT overrides it, exactly like Uncensored.

export const IDEAVO_DEFAULT_BASE_URL = 'https://pulse.ideavo.ai/v1';
export const IDEAVO_DEFAULT_MODEL = 'deepseek/deepseek-v4.1-flash-1017';

export function ideavoConfig() {
  return {
    baseUrl: (process.env.IDEAVO_BASE_URL || IDEAVO_DEFAULT_BASE_URL).replace(/\/$/, ''),
    model: process.env.IDEAVO_MODEL || IDEAVO_DEFAULT_MODEL,
    hasApiKey: Boolean(process.env.IDEAVO_API_KEY),
    systemName: process.env.IDEAVO_SYSTEM_NAME?.trim() || 'Anthony Asi',
    systemTagline: process.env.IDEAVO_SYSTEM_TAGLINE?.trim() || 'DeepSeek V4.1 Flash · streaming chat',
  };
}

export interface IdeavoMessage {
  role: string;
  content?: string;
  image?: { data?: string; mimeType?: string };
}

/**
 * Stream a chat completion from the Ideavo backend.
 * Calls onText for each delta. Returns true only if at least one
 * non-empty delta arrived; false lets the caller fall through to the
 * existing Gemini / composed fallback ladder untouched.
 * Text-only: messages with images are left to the Gemini path.
 */
export async function streamIdeavoChat(opts: {
  messages: IdeavoMessage[];
  persona: string;
  onText: (text: string) => void;
}): Promise<boolean> {
  const apiKey = process.env.IDEAVO_API_KEY;
  if (!apiKey) return false;
  if (opts.messages.some((m) => m.image?.data)) return false;

  const { baseUrl, model } = ideavoConfig();
  const systemPrompt = process.env.IDEAVO_SYSTEM_PROMPT?.trim() || opts.persona;
  const messages = [
    { role: 'system', content: systemPrompt },
    ...opts.messages
      .filter((m) => typeof m.content === 'string' && m.content.length > 0)
      .map((m) => ({
        role: m.role === 'assistant' || m.role === 'model' ? 'assistant' : 'user',
        content: String(m.content).slice(0, 12000),
      })),
  ];
  if (messages.length < 2) return false;

  let upstream: Response;
  try {
    upstream = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ model, stream: true, temperature: 0.7, messages }),
    });
  } catch {
    return false;
  }
  if (!upstream.ok || !upstream.body) return false;

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let sentAny = false;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const payload = trimmed.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        let parsed: any;
        try {
          parsed = JSON.parse(payload);
        } catch {
          continue;
        }
        if (parsed?.error?.message) return sentAny;
        const text = parsed?.choices?.[0]?.delta?.content;
        if (typeof text === 'string' && text) {
          opts.onText(text);
          sentAny = true;
        }
      }
    }
  } catch {
    return sentAny;
  }
  return sentAny;
}
