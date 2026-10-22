// Netlify Function equivalent of POST /api/image/generate (Express server.ts).
import { generateStormConceptImage, getAI, jsonResponse } from './lib';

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
  const { prompt, aspectRatio = '1:1' } = body;

  if (!prompt) {
    return jsonResponse({ error: 'Prompt is required' }, 400);
  }

  const ai = getAI();
  if (ai) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
          parts: [{ text: prompt }],
        },
        config: {
          imageConfig: {
            aspectRatio: aspectRatio || '1:1',
          },
        },
      } as any);

      const parts = (response as any).candidates?.[0]?.content?.parts || [];
      for (const part of parts) {
        if (part.inlineData && part.inlineData.data) {
          const imageUrl = `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
          return jsonResponse({ imageUrl, prompt });
        }
      }
    } catch (err: any) {
      console.warn('Gemini image generation unavailable, generating storm concept visual:', err?.message || err);
    }
  }

  // Fallback: Generate dark storm concept visual
  const conceptUrl = generateStormConceptImage(prompt);
  return jsonResponse({
    imageUrl: conceptUrl,
    prompt,
    isConceptGraphic: true,
  });
};
