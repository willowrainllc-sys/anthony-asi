// ElevenLabs voice for Anthony Asi — wiring branch feat/connector-wiring.
// Tony's order, Dec 30, 2026: ElevenLabs voices are a PRIORITY wiring item
// across all four apps. This module gives Anthony Asi's chat surface a
// spoken-reply path (TTS) and a speech-input path (STT) on the house lane.
//
// HOUSE FACTS (proof record, not claims):
//  - The house ElevenLabs lane is SEATED-PROVEN: seated into this app's env
//    in the Dec 26, 2026 duplication run with an app-side proof PASS
//    (GET api.elevenlabs.io user, HTTP 200). Credential env NAME:
//    ELEVENLABS_API_KEY. The VALUE seats via the Secure Vault flow only —
//    production env stores need the real value seated there; the local
//    surrogate does not deploy (STATUS.md).
//  - Audiobooks NEVER route to ElevenLabs (owner ruling, Nov 4, 2026).
//    This module is for conversational voice only.
//
// Netlify Function: POST /api/voice
//   { mode: 'speak', text, voiceId? }  -> audio/mpeg stream
//   { mode: 'transcribe', audioBase64, mimeType? } -> { text }
// When ELEVENLABS_API_KEY is absent the function answers the house
// "Owner setup needed" shape ({ connected:false, setup:'owner', missing })
// instead of an error — same convention as connectors-core.ts.

const TTS_BASE = 'https://api.elevenlabs.io/v1/text-to-speech';
const STT_URL = 'https://api.elevenlabs.io/v1/speech-to-text';
// Natural conversational default; override per deployment with
// ELEVENLABS_VOICE_ID (a voice ID is a config value, not a secret).
const DEFAULT_VOICE_ID = process.env.ELEVENLABS_VOICE_ID || 'EXAVITQu4vr4xnSDxMaL';
const DEFAULT_MODEL = process.env.ELEVENLABS_TTS_MODEL || 'eleven_turbo_v2_5';

function notConfigured(): Response {
  return new Response(
    JSON.stringify({ connected: false, setup: 'owner', missing: ['ELEVENLABS_API_KEY'] }),
    { status: 200, headers: { 'content-type': 'application/json' } }
  );
}

export default async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'content-type': 'application/json' },
    });
  }
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) return notConfigured();

  let body: any;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
      status: 400,
      headers: { 'content-type': 'application/json' },
    });
  }

  if (body?.mode === 'speak') {
    const text = String(body.text || '').slice(0, 5000);
    if (!text) {
      return new Response(JSON.stringify({ error: 'text is required' }), {
        status: 400,
        headers: { 'content-type': 'application/json' },
      });
    }
    const voiceId = String(body.voiceId || DEFAULT_VOICE_ID);
    const res = await fetch(`${TTS_BASE}/${voiceId}`, {
      method: 'POST',
      headers: { 'xi-api-key': apiKey, 'content-type': 'application/json', accept: 'audio/mpeg' },
      body: JSON.stringify({
        text,
        model_id: DEFAULT_MODEL,
        voice_settings: { stability: 0.45, similarity_boost: 0.75, style: 0.35, use_speaker_boost: true },
      }),
    });
    if (!res.ok || !res.body) {
      return new Response(JSON.stringify({ error: `ElevenLabs TTS answered HTTP ${res.status}` }), {
        status: 502,
        headers: { 'content-type': 'application/json' },
      });
    }
    return new Response(res.body, { status: 200, headers: { 'content-type': 'audio/mpeg' } });
  }

  if (body?.mode === 'transcribe') {
    const audioBase64 = String(body.audioBase64 || '');
    if (!audioBase64) {
      return new Response(JSON.stringify({ error: 'audioBase64 is required' }), {
        status: 400,
        headers: { 'content-type': 'application/json' },
      });
    }
    const bytes = Buffer.from(audioBase64, 'base64');
    const form = new FormData();
    form.append('model_id', 'scribe_v1');
    form.append('file', new Blob([bytes], { type: String(body.mimeType || 'audio/webm') }), 'audio.webm');
    const res = await fetch(STT_URL, { method: 'POST', headers: { 'xi-api-key': apiKey }, body: form });
    if (!res.ok) {
      return new Response(JSON.stringify({ error: `ElevenLabs STT answered HTTP ${res.status}` }), {
        status: 502,
        headers: { 'content-type': 'application/json' },
      });
    }
    const json: any = await res.json().catch(() => null);
    return new Response(JSON.stringify({ ok: true, text: json?.text || '' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }

  return new Response(JSON.stringify({ error: "mode must be 'speak' or 'transcribe'" }), {
    status: 400,
    headers: { 'content-type': 'application/json' },
  });
};
