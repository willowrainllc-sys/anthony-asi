// Venice branch of POST /api/chat/stream.
//
// STAGING COPY — lives in venice-staging/ until merge (see MERGE-NOTES.md).
// At merge time this file drops into functions-src/ unchanged, and
// chat-stream.ts gains a three-line branch at the top of its handler:
//
//   import { handleVeniceChat } from './chat-stream-venice-branch';
//   ...
//   if (body.provider === 'venice') {
//     return handleVeniceChat(body);
//   }
//
// Wire format is byte-for-byte the same as the Gemini path: SSE frames of
// `data: {"text": "..."}\n\n` terminated by `data: [DONE]\n\n`, so the
// front-end reader needs no changes. Venice's own OpenAI-style SSE chunks
// are translated frame by frame.
//
// Behaviour when Venice is unavailable, by design:
// - VENICE_API_KEY unset  -> one friendly assistant TEXT frame ("Venice isn't
//   connected yet"), then [DONE]. An expected state, not an error.
// - Upstream 401          -> error frame: key invalid.
// - Upstream 402          -> error frame: the owner's Venice balance is empty.
// - Any other failure     -> error frame; the Gemini path is unaffected.
import { DEFAULT_PERSONA } from './lib';
import { getVeniceKey, resolveVeniceModelId, toVeniceMessages, veniceParameters } from './lib-venice';

const VENICE_CHAT_URL = 'https://api.venice.ai/api/v1/chat/completions';

const NOT_CONNECTED_TEXT =
  "Venice isn't connected yet. This provider runs private, open models on the owner's own Venice account, " +
  "and that account hasn't been linked to the app yet. Pick a Gemini model above and I'll answer right away — " +
  'or once the owner connects Venice (a single environment setting), this same picker entry comes alive.';

export async function handleVeniceChat(body: any): Promise<Response> {
  const {
    messages = [],
    persona = DEFAULT_PERSONA,
    model = 'venice:auto',
    webSearch = false,
  } = body || {};

  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (payload: string) => controller.enqueue(encoder.encode(payload));
      const sendText = (text: string) => send(`data: ${JSON.stringify({ text })}\n\n`);
      const sendError = (message: string) => {
        send(`data: ${JSON.stringify({ error: message })}\n\n`);
        send('data: [DONE]\n\n');
        controller.close();
      };

      const key = getVeniceKey();
      if (!key) {
        sendText(NOT_CONNECTED_TEXT);
        send('data: [DONE]\n\n');
        controller.close();
        return;
      }

      const modelId = await resolveVeniceModelId(model);
      if (!modelId) {
        sendError('Venice is connected but returned no usable model list. Try again in a moment.');
        return;
      }

      let upstream: globalThis.Response;
      try {
        upstream = await fetch(VENICE_CHAT_URL, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${key}`,
            'Content-Type': 'application/json',
            Accept: 'text/event-stream',
          },
          body: JSON.stringify({
            model: modelId,
            messages: toVeniceMessages(messages, persona),
            stream: true,
            venice_parameters: veniceParameters(Boolean(webSearch)),
          }),
        });
      } catch (err: any) {
        console.warn('Venice fetch failed:', err?.message || err);
        sendError('Could not reach Venice. Check the connection and try again.');
        return;
      }

      if (!upstream.ok || !upstream.body) {
        let detail = '';
        try {
          const errBody: any = await upstream.json();
          detail = errBody?.error?.message || '';
        } catch {
          // Non-JSON error body; the status alone carries the meaning.
        }
        console.warn('Venice chat error:', upstream.status, detail);
        if (upstream.status === 401) {
          sendError('Venice rejected the API key (401). The key on file is missing or invalid.');
        } else if (upstream.status === 402) {
          sendError("Venice reports an empty balance (402). The owner's Venice credits need a top-up before this provider can answer.");
        } else {
          sendError(`Venice returned HTTP ${upstream.status}${detail ? `: ${detail}` : ''}.`);
        }
        return;
      }

      // Translate Venice's OpenAI-style SSE stream into the app's frames.
      const reader = upstream.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let citations: any[] = [];
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const data = trimmed.slice('data:'.length).trim();
            if (!data || data === '[DONE]') continue;
            try {
              const chunk = JSON.parse(data);
              const delta = chunk?.choices?.[0]?.delta;
              if (delta?.content) {
                sendText(delta.content);
              }
              // When citations are enabled Venice attaches them to the
              // stream; collect any we see and append sources at the end.
              const found = chunk?.citations || delta?.citations || chunk?.choices?.[0]?.message?.citations;
              if (Array.isArray(found) && found.length) {
                citations = found;
              }
            } catch {
              // Partial or non-JSON keep-alive frame; skip it.
            }
          }
        }
      } catch (streamErr: any) {
        console.warn('Venice stream interrupted:', streamErr?.message || streamErr);
      }

      if (citations.length) {
        const sources = citations
          .map((c: any) => (typeof c === 'string' ? c : c?.url || c?.title || ''))
          .filter(Boolean);
        if (sources.length) {
          sendText(`\n\nSources:\n${sources.map((s: string) => `- ${s}`).join('\n')}`);
        }
      }

      send('data: [DONE]\n\n');
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
