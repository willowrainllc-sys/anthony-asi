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
import { DEFAULT_PERSONA, generateAnthonyAsiResponse, getAI, jsonResponse, CORS_HEADERS, corsPreflightResponse } from './lib';
import { streamIdeavoChat } from './ideavo';
import { browseUrl, parseTargetUrl } from './browse-core';
import { checkConnector, CONNECTOR_NAMES, isConnectorName, ConnectorName, ConnectorStatus } from './connectors-core';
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
  if (req.method === 'OPTIONS') return corsPreflightResponse();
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

      /* ------------- Agent tool routing (browse / scrape / connectors) -------------
       * The assistant works like the owner's main agent: it CALLS tools and
       * answers from what they return. Deterministic routes run first (a URL
       * in the message → browse_page; a named business system → connector
       * status). When Gemini is available, a function-calling pass then lets
       * the model itself request tools (max 4 rounds). A tool failing never
       * fails the chat — results are best-effort context, and the fallback
       * ladder below can compose an answer from tool results alone. */
      interface ToolOutcome {
        name: string;
        ok: boolean;
        summary: string;
        sourceUrl?: string;
        sourceTitle?: string;
      }
      const toolOutcomes: ToolOutcome[] = [];
      const toolContextBlocks: string[] = [];

      const runBrowseTool = async (rawUrl: string): Promise<void> => {
        try {
          const r = await browseUrl(parseTargetUrl(rawUrl));
          toolOutcomes.push({
            name: 'browse_page',
            ok: true,
            summary: `Opened "${r.title || r.url}" — ${r.text.length} chars of text, ${r.links.length} links${r.price ? `, price ${r.price}` : ''}.`,
            sourceUrl: r.url,
            sourceTitle: r.title || r.url,
          });
          toolContextBlocks.push(
            `[TOOL RESULT — browse_page ${r.url}]\nTitle: ${r.title || '(untitled)'}\n` +
              (r.description ? `Description: ${r.description}\n` : '') +
              (r.price ? `Price: ${r.price}\n` : '') +
              `Page text:\n${r.text.slice(0, 6000)}`
          );
        } catch (err: any) {
          toolOutcomes.push({
            name: 'browse_page',
            ok: false,
            summary: `Could not open ${rawUrl}: ${err?.message || 'fetch failed'}`,
          });
          toolContextBlocks.push(
            `[TOOL RESULT — browse_page ${rawUrl}] FAILED: ${err?.message || 'fetch failed'}. Tell the user plainly the page could not be opened and why; do not invent its contents.`
          );
        }
      };

      const runConnectorTool = async (service: ConnectorName | 'all'): Promise<void> => {
        const names = service === 'all' ? CONNECTOR_NAMES : [service];
        const statuses: ConnectorStatus[] = [];
        for (const n of names) statuses.push(await checkConnector(n));
        for (const s of statuses) {
          toolOutcomes.push({
            name: 'connector_status',
            ok: true,
            summary: s.connected
              ? `${s.service}: connected — ${Object.entries(s.summary || {}).map(([k, v]) => `${k}: ${v}`).join(', ')}`
              : s.setup === 'owner'
                ? `${s.service}: not connected yet — owner setup needed (server key not set: ${(s.missing || []).join(', ')})`
                : `${s.service}: check failed — ${s.error || 'unknown error'}`,
          });
        }
        toolContextBlocks.push(
          `[TOOL RESULT — connector_status]\n${statuses
            .map((s) =>
              s.connected
                ? `${s.service}: CONNECTED — ${JSON.stringify(s.summary)}`
                : s.setup === 'owner'
                  ? `${s.service}: NOT CONNECTED — owner setup needed (missing env: ${(s.missing || []).join(', ')})`
                  : `${s.service}: ERROR — ${s.error}`
            )
            .join('\n')}\nAnswer from this live status. If a connector is not set up, say so plainly and name what the owner still needs to connect — never invent store data.`
        );
      };

      // Deterministic routes — a shared link always gets opened; a named
      // business system always gets its live status checked.
      const urlMatch = userPromptText.match(/https?:\/\/[^\s<>"')\]]+/i);
      const connectorKeyword = (Object.keys({
        shopify: 'shopify', printful: 'printful', square: 'square', twilio: 'twilio',
        stripe: 'stripe', github: 'github', supabase: 'supabase',
      }) as ConnectorName[]).find((n) => new RegExp(`\\b${n}\\b`, 'i').test(userPromptText));
      const genericConnectorAsk =
        /\b(my|the|our)\s+(store|shop|business|apps|systems|connectors)\b/i.test(userPromptText) ||
        /\bstore status\b|\bconnector/i.test(userPromptText);

      if (urlMatch && !hasImage) {
        await runBrowseTool(urlMatch[0].replace(/[.,;!?]+$/, ''));
      }
      if (connectorKeyword) {
        await runConnectorTool(connectorKeyword);
      } else if (genericConnectorAsk && !urlMatch) {
        await runConnectorTool('all');
      }

      const buildToolContext = () =>
        toolContextBlocks.length
          ? `\n\n[LIVE TOOL RESULTS — fetched just now by your tools]\n${toolContextBlocks.join('\n\n')}\nAnswer the user from these results. Do not claim you cannot browse the web or check connected systems.`
          : '';
      let answerPersona = toolContextBlocks.length
        ? `${effectivePersona}${buildToolContext()}`
        : effectivePersona;

      // A composed answer built purely from tool results (fallback ladder).
      const composeToolAnswer = (): string | null => {
        if (!toolOutcomes.length) return null;
        const lines = toolOutcomes.map((t) => `- **${t.name}** — ${t.summary}`);
        return `I ran my tools on that just now. Here's what came back:\n\n${lines.join('\n')}\n\nWant me to dig deeper into any of these?`;
      };

      /* ------------- Anthony Uncensored backend (Ideavo / DeepSeek) -------------
       * Primary chat engine, cloned from anthony-uncensored: same provider,
       * model and env-driven system wiring. ASI persona + live tool context
       * ride along as the system prompt, and the wire format is unchanged
       * ({text} SSE frames), so the chat UI contract does not move.
       * Any failure (no key, upstream down, image turn) falls through to
       * the existing Gemini path and composed fallback ladder below. */
      if (!hasImage) {
        const ideavoOk = await streamIdeavoChat({
          messages,
          persona: answerPersona,
          onText: sendText,
        }).catch(() => false);
        if (ideavoOk) {
          const entries: [string, string][] = [];
          if (weatherData) {
            entries.push([OPEN_METEO_URL, `Open-Meteo — weather for ${weatherData.label}`]);
          }
          for (const t of toolOutcomes) {
            if (t.sourceUrl) entries.push([t.sourceUrl, t.sourceTitle || t.sourceUrl]);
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

        /* -------- Model-chosen tool pass (Gemini function calling) --------
         * When no deterministic route fired but the message smells like tool
         * work, let the model itself request tools — browse_page, scrape_url,
         * connector_status — up to 4 rounds. Executed results fold into the
         * same tool context the streaming answer then uses. Any failure here
         * is swallowed: the stream below must still answer. */
        const TOOL_INTENT =
          /\b(open|read|scrape|check|status|fetch|visit|browse|look up|summar)/i;
        if (!hasImage && toolOutcomes.length === 0 && TOOL_INTENT.test(userPromptText)) {
          try {
            // Plain-string schema types ('OBJECT'/'STRING') are what the
            // Gemini REST API accepts; the SDK's Type enum is the same
            // strings. Typed as any[] to keep the literal decoupled from
            // SDK-internal schema generics.
            const functionDeclarations: any[] = [
              {
                name: 'browse_page',
                description:
                  'Open a web page and read its contents (title, description, readable text, links, images). Use when the user asks to open, read, visit, or summarize a page.',
                parameters: {
                  type: 'OBJECT',
                  properties: { url: { type: 'STRING', description: 'The full http(s) URL to open.' } },
                  required: ['url'],
                },
              },
              {
                name: 'scrape_url',
                description:
                  'Extract structured data from a page — title, price when present, links and images. Use for product pages and data extraction asks.',
                parameters: {
                  type: 'OBJECT',
                  properties: { url: { type: 'STRING', description: 'The full http(s) URL to scrape.' } },
                  required: ['url'],
                },
              },
              {
                name: 'connector_status',
                description:
                  "Check the live status of one of the owner's connected business systems, or all of them. Services: shopify, printful, square, twilio, stripe, github, supabase, all.",
                parameters: {
                  type: 'OBJECT',
                  properties: { service: { type: 'STRING', description: 'Service name, or "all".' } },
                  required: ['service'],
                },
              },
            ];
            let convo: any[] = [...formattedContents];
            for (let round = 0; round < 4; round++) {
              const resp = await ai.models.generateContent({
                model: model || 'gemini-2.5-flash',
                contents: convo,
                config: {
                  systemInstruction: persona,
                  tools: [{ functionDeclarations }],
                },
              });
              const parts: any[] =
                (resp as any)?.candidates?.[0]?.content?.parts || [];
              const calls = parts.filter((p: any) => p?.functionCall);
              if (!calls.length) break;
              convo = [...convo, { role: 'model', parts }];
              const responses: any[] = [];
              for (const call of calls) {
                const fc = call.functionCall;
                const args = fc?.args || {};
                if (
                  (fc.name === 'browse_page' || fc.name === 'scrape_url') &&
                  typeof args.url === 'string'
                ) {
                  await runBrowseTool(args.url);
                } else if (fc.name === 'connector_status') {
                  const svc = typeof args.service === 'string' ? args.service : 'all';
                  await runConnectorTool(isConnectorName(svc) ? svc : 'all');
                }
                responses.push({
                  functionResponse: {
                    name: fc.name,
                    response: {
                      result:
                        toolOutcomes[toolOutcomes.length - 1]?.summary ||
                        'tool executed',
                    },
                  },
                });
              }
              convo = [...convo, { role: 'user', parts: responses }];
            }
            if (toolContextBlocks.length) {
              answerPersona = `${effectivePersona}${buildToolContext()}`;
            }
          } catch (toolPassError: any) {
            console.warn(
              'Model tool pass failed (continuing without it):',
              toolPassError?.message || toolPassError
            );
          }
        }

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
                systemInstruction: answerPersona,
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
          for (const t of toolOutcomes) {
            if (t.sourceUrl) entries.push([t.sourceUrl, t.sourceTitle || t.sourceUrl]);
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
        // 0. Agent tool results → a real, composed answer from live data.
        const toolAnswer = composeToolAnswer();
        if (toolAnswer) {
          const toolSources = toolOutcomes
            .filter((t) => t.sourceUrl)
            .map((t) => `- [${t.sourceTitle || t.sourceUrl}](${t.sourceUrl})`);
          await streamComposed(
            toolSources.length
              ? `${toolAnswer}\n\n**Sources:**\n${toolSources.join('\n')}`
              : toolAnswer
          );
          finish();
          return;
        }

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
      ...CORS_HEADERS,
    },
  });
};
