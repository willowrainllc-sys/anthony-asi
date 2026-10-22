// Venice AI provider helpers for the Anthony Asi Netlify Functions.
//
// STAGING COPY — lives in venice-staging/ until merge (see MERGE-NOTES.md).
// At merge time this file drops into functions-src/ unchanged, as a sibling
// of lib.ts, and follows the same conventions: the env key is read lazily so
// the module loads cleanly when VENICE_API_KEY is not set, and in that state
// the chat branch serves a friendly "not connected yet" message instead of an
// error — exactly how lib.ts treats a missing GEMINI_API_KEY.
//
// Venice is OpenAI-compatible:
//   POST https://api.venice.ai/api/v1/chat/completions
//   Authorization: Bearer <VENICE_API_KEY>
// Venice-only behaviour rides in the request body's `venice_parameters`
// object (web search / scraping / citations / system-prompt handling).
//
// Model IDs are NEVER hardcoded here: the Venice catalog is dynamic, so an
// unspecified model is resolved from GET /models and cached per warm
// function instance.

const VENICE_BASE_URL = 'https://api.venice.ai/api/v1';

export function getVeniceKey(): string | null {
  const key = process.env.VENICE_API_KEY;
  return key && key.trim() ? key : null;
}

let cachedVeniceModel: string | null = null;

// Resolve which Venice model a chat request should use.
// - Picker ids arrive as 'venice:auto' (catalog default) or 'venice:<id>'
//   (a specific model); a bare non-Gemini id is also accepted as-is.
// - Anything else (including a stray Gemini id) means "unspecified" and
//   falls back to the first model the key can see in GET /models.
export async function resolveVeniceModelId(requested?: string): Promise<string | null> {
  if (requested) {
    const id = requested.startsWith('venice:') ? requested.slice('venice:'.length) : requested;
    if (id && id !== 'auto' && !id.startsWith('gemini')) {
      return id;
    }
  }
  if (cachedVeniceModel) return cachedVeniceModel;

  const key = getVeniceKey();
  if (!key) return null;
  try {
    const res = await fetch(`${VENICE_BASE_URL}/models`, {
      headers: { Authorization: `Bearer ${key}` },
    });
    if (!res.ok) return null;
    const body: any = await res.json();
    const first = Array.isArray(body?.data) ? body.data.find((m: any) => m?.id) : null;
    cachedVeniceModel = first?.id ?? null;
    return cachedVeniceModel;
  } catch {
    return null;
  }
}

// Map the app's message shape to Venice's OpenAI-style messages. The persona
// rides as the leading system message (mirroring how the Gemini path passes
// it as systemInstruction), because the chat branch sets
// include_venice_system_prompt: false — the Anthony Asi persona governs, not
// Venice's default system prompt.
export function toVeniceMessages(messages: any[], persona: string): any[] {
  const out: any[] = [];
  if (persona) {
    out.push({ role: 'system', content: persona });
  }
  for (const msg of messages || []) {
    const role = msg.role === 'assistant' || msg.role === 'model' ? 'assistant' : 'user';
    if (msg.image?.data) {
      const dataUrl = msg.image.data.startsWith('data:')
        ? msg.image.data
        : `data:${msg.image.mimeType || 'image/png'};base64,${msg.image.data}`;
      const parts: any[] = [];
      if (msg.content) parts.push({ type: 'text', text: msg.content });
      parts.push({ type: 'image_url', image_url: { url: dataUrl } });
      out.push({ role, content: parts });
    } else {
      out.push({ role, content: msg.content || ' ' });
    }
  }
  return out;
}

// Venice-specific parameters for one chat call. Web search, scraping and
// citations all follow the app's Web toggle (settings.webSearch, forwarded in
// the chat request body as `webSearch`).
export function veniceParameters(webSearch: boolean) {
  return {
    include_venice_system_prompt: false,
    enable_web_search: webSearch ? 'on' : 'off',
    enable_web_scraping: webSearch,
    enable_web_citations: webSearch,
  };
}
