// Netlify Function: GET /api/weather?place=Saint%20Charles,MO
//                   POST /api/weather {place}
// Live weather via Open-Meteo (free, no key) — same data path the chat
// backend uses for weather questions. Defaults to Saint Charles, MO,
// mirroring the rig's Jarvis weather plugin.
import { fetchWeather, formatWeatherText, isWeatherQuery, extractPlace } from './weather-core';
import { jsonResponse } from './lib';

export default async (req: Request): Promise<Response> => {
  let place: string | undefined;

  if (req.method === 'GET') {
    place = new URL(req.url).searchParams.get('place') || undefined;
  } else if (req.method === 'POST') {
    let body: any = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }
    place = body.place || body.location || undefined;
    // Accept a raw question too ("What's the weather like in Saint Charles").
    if (!place && typeof body.question === 'string') {
      place = extractPlace(body.question) || undefined;
      if (!place && !isWeatherQuery(body.question)) {
        return jsonResponse({ ok: false, error: 'Not a weather question' }, 400);
      }
    }
  } else {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405);
  }

  const weather = await fetchWeather(place);
  if (!weather) {
    return jsonResponse(
      { ok: false, error: `Could not load weather${place ? ` for "${place}"` : ''} right now.` },
      502
    );
  }

  return jsonResponse({
    ok: true,
    place: weather.label,
    observedAt: weather.observedAt,
    current: {
      tempF: weather.tempF,
      feelsLikeF: weather.feelsLikeF,
      humidity: weather.humidity,
      windMph: weather.windMph,
      condition: weather.condition,
    },
    today: { highF: weather.highF, lowF: weather.lowF },
    text: formatWeatherText(weather),
    source: { name: 'Open-Meteo', url: weather.sourceUrl },
  });
};
