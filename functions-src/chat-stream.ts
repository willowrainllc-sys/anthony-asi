// Netlify Function equivalent of POST /api/chat/stream (Express server.ts).
//
// The original Express endpoint streams Server-Sent Events. Netlify's modern
// (fetch-style) Functions support streaming responses, so this function returns
// a Response whose body is a ReadableStream and enqueues each SSE frame as the
// Gemini stream yields it — the wire format is byte-for-byte the same as the
// Express version: `data: {"text": "..."}\n\n` frames terminated by
// `data: [DONE]\n\n`. The front-end reads it with response.body.getReader(),
// exactly as it did against Express.
//
// AUTO TOOL ROUTING (priority fix, 2026-10-21): the harness routes tools by
// intent instead of depending on the manual Web toggle —
//   * Weather questions call the Open-Meteo weather tool first (weather-core,
//     same data as the Jarvis weather plugin); its live data is injected as
//     tool context and cited as a source.
//   * Questions that need live data (news, prices, current facts) enable
//     Google Search grounding automatically. The Web toggle remains a
//     force-on control; OFF no longer means "can't know".
//   * If Gemini is unavailable, the fallback ladder still answers: composed
//     weather from the tool data, real headlines from a public news feed
//     with sources, then the built-in response engine. Persona refusals of
//     general questions are not part of any path.
import { DEFAULT_PERSONA, generateAnthonyAsiResponse, getAI, jsonResponse } from './lib';
import {
  isWeatherQuery,
  needsLiveData,
  extractPlace,
  fetchWeather,
  formatWeatherText,
  composeWeatherAnswer,
  fetchHeadlines,
  OPEN_METEO_URL,
  WeatherNow,
} from './weather-core';

export default async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  let body: any = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const {
    messages = [],
    persona = DEFAULT_PERSONA,
    model = 'gemini-2.5-flash',
    webSearch = false,
  } = body;

  const lastUserMessage = [...messages].reverse().find((m: any) => m.role === 'user');
  const userPromptText = lastUserMessage?.content || '';
  const hasImage = Boolean(lastUserMessage?.image?.data);

  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (payload: string) => controller.enqueue(encoder.encode(payload));
      const sendText = (text: string) => send(`data: ${JSON.stringify({ text })}\n\n`);
      const finish = () => {
        send('data: [DONE]\n\n');
        controller.close();
      };
      // Paced streaming for composed/fallback answers (same feel as Gemini).
      const streamComposed = async (fullText: string) => {
        const words = fullText.split(' ');
        for (let i = 0; i < words.length; i += 3) {
          sendText(words.slice(i, i + 3).join(' ') + ' ');
          await new Promise((resolve) => setTimeout(resolve, 20));
        }
      };

      /* ---------------- Auto tool routing ---------------- */
      const weatherQuery = isWeatherQuery(userPromptText);
      let weatherData: WeatherNow | null = null;
      if (weatherQuery) {
        weatherData = await fetchWeather(extractPlace(userPromptText) || undefined);
      }
      const liveIntent = needsLiveData(userPromptText);
      const useGrounding = Boolean(webSearch) || liveIntent || Boolean(weatherData);

      const effectivePersona = weatherData
        ? `${persona}\n\n[LIVE TOOL DATA — weather from Open-Meteo, fetched just now]\n${formatWeatherText(weatherData)}\nAnswer the user's weather question directly from this data, conversationally. Cite Open-Meteo as source [1].`
        : persona;

      const ai = getAI();
      if (ai) {
        // Map messages to Gemini API format (same mapping as server.ts)
        const formattedContents = messages.map((msg: any) => {
          const parts: any[] = [];

          if (msg.image && msg.image.data) {
            parts.push({
              inlineData: {
                data: msg.image.data,
                mimeType: msg.image.mimeType || 'image/png',
              },
            });
          }

          if (msg.content) {
            parts.push({
              text: msg.content,
            });
          } else if (parts.length === 0) {
            parts.push({ text: ' ' });
          }

          return {
            role: msg.role === 'assistant' || msg.role === 'model' ? 'model' : 'user',
            parts,
          };
        });

        // Web grounding sources collected from the grounded run, keyed by URI.
        const sources = new Map<string, string>();
        let sentAnyText = false;

        // One Gemini streaming attempt. With `grounded`, Google Search
        // grounding is enabled and source chunks are collected. Returns true
        // when the stream completed (or got far enough that a partial answer
        // is already on the wire and should be closed cleanly).
        const runGeminiStream = async (grounded: boolean): Promise<boolean> => {
          try {
            const responseStream = await ai.models.generateContentStream({
              model: model || 'gemini-2.5-flash',
              contents: formattedContents,
              config: {
                systemInstruction: effectivePersona,
                ...(grounded ? { tools: [{ googleSearch: {} }] } : {}),
              },
            });

            for await (const chunk of responseStream) {
              const text = chunk.text;
              if (text) {
                sendText(text);
                sentAnyText = true;
              }
              if (grounded) {
                const groundingChunks = (chunk as any)?.candidates?.[0]
                  ?.groundingMetadata?.groundingChunks;
                if (Array.isArray(groundingChunks)) {
                  for (const gc of groundingChunks) {
                    const uri = gc?.web?.uri;
                    if (uri && !sources.has(uri)) {
                      sources.set(uri, gc?.web?.title || uri);
                    }
                  }
                }
              }
            }
            return true;
          } catch (geminiError: any) {
            console.warn(
              `Gemini API stream error (grounded=${grounded}):`,
              geminiError?.message || geminiError
            );
            // If text is already on the wire, keep it — close as a partial
            // answer instead of retrying and doubling the reply.
            return sentAnyText;
          }
        };

        let geminiDone = false;
        if (useGrounding) {
          geminiDone = await runGeminiStream(true);
          if (!geminiDone && !weatherData) {
            // Grounding failed before producing anything — fall back to a
            // normal ungrounded answer rather than breaking the chat.
            console.warn('Web grounding unavailable, retrying without it');
            geminiDone = await runGeminiStream(false);
          }
        } else {
          geminiDone = await runGeminiStream(false);
        }

        if (geminiDone) {
          // Sources block → the client renders numbered citation chips.
          // The Open-Meteo tool source leads when the weather tool ran.
          const entries: [string, string][] = [];
          if (weatherData) {
            entries.push([OPEN_METEO_URL, `Open-Meteo — weather for ${weatherData.label}`]);
          }
          for (const entry of sources.entries()) {
            if (!entries.some(([u]) => u === entry[0])) entries.push(entry);
          }
          if (entries.length > 0) {
            const list = entries
              .slice(0, 5)
              .map(([uri, title]) => `- [${title}](${uri})`)
              .join('\n');
            sendText(`\n\n**Sources:**\n${list}`);
          }
          finish();
          return;
        }
      }

      /* ------------- Fallback ladder (Gemini unavailable) ------------- */
      try {
        // 1. Weather tool data → a real, composed answer with its source.
        if (weatherData) {
          await streamComposed(
            `${composeWeatherAnswer(weatherData)}\n\n**Sources:**\n- [Open-Meteo — weather for ${weatherData.label}](${OPEN_METEO_URL})`
          );
          finish();
          return;
        }

        // 2. Live-data question → real headlines from a public news feed.
        if (liveIntent) {
          const headlines = await fetchHeadlines(5);
          if (headlines && headlines.items.length > 0) {
            const lines = headlines.items.map((h, i) => `${i + 1}. ${h.title}`).join('\n');
            const list = headlines.items
              .map((h) => `- [${h.title}](${h.url})`)
              .join('\n');
            await streamComposed(
              `Here's what's in the news right now (via ${headlines.sourceName}):\n\n${lines}\n\nWant me to open any of these and dig into the details?\n\n**Sources:**\n${list}`
            );
            finish();
            return;
          }
          await streamComposed(
            `I tried to pull the latest information for you just now, but the live feeds didn't answer. Give it another try in a moment — if it keeps failing, the connection on my end is the problem, not your question.`
          );
          finish();
          return;
        }

        // 3. Built-in response engine (general assistant, specialty-aware).
        await streamComposed(generateAnthonyAsiResponse(userPromptText, hasImage));
        finish();
      } catch (fallbackError: any) {
        console.error('Fallback generation error:', fallbackError);
        try {
          send(`data: ${JSON.stringify({ error: 'Failed to generate response.' })}\n\n`);
          finish();
        } catch {
          // Stream already torn down (client disconnected).
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
};
