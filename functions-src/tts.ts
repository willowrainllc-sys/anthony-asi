// Netlify Function equivalent of POST /api/tts (Express server.ts).
import { getAI, jsonResponse } from './lib';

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
  const { text, voice = 'Puck' } = body;

  if (!text) {
    return jsonResponse({ error: 'Text is required for TTS' }, 400);
  }

  const ai = getAI();
  if (ai) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-preview-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: text.slice(0, 600),
                speechMetadata: {
                  style: 'Plainspoken, direct, calm builder',
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: voice || 'Puck' },
            },
          },
        },
      } as any);

      const base64Audio = (response as any).candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64Audio) {
        return jsonResponse({
          audio: base64Audio,
          mimeType: 'audio/wav',
        });
      }
    } catch (err: any) {
      console.warn('Gemini TTS unavailable, letting client fallback to browser speech:', err?.message || err);
    }
  }

  // Signal client to seamlessly use native browser SpeechSynthesis
  return jsonResponse({
    fallback: true,
    notice: 'Using browser voice synthesis',
  });
};
