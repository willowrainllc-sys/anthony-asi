// Weather via Open-Meteo — free, no API key. Mirrors the rig's Jarvis
// weather plugin (~/workspace/tools/jarvis/plugins/weather.py): geocode the
// place, then current conditions + today's high/low, Fahrenheit / mph,
// timezone auto. Default place is Saint Charles, MO (same default as the
// Jarvis plugin).

const WMO: Record<number, string> = {
  0: 'clear sky',
  1: 'mostly clear',
  2: 'partly cloudy',
  3: 'overcast',
  45: 'fog',
  48: 'fog with rime',
  51: 'light drizzle',
  53: 'drizzle',
  55: 'dense drizzle',
  56: 'freezing drizzle',
  57: 'freezing drizzle',
  61: 'light rain',
  63: 'rain',
  65: 'heavy rain',
  66: 'freezing rain',
  67: 'freezing rain',
  71: 'light snow',
  73: 'snow',
  75: 'heavy snow',
  77: 'snow grains',
  80: 'light rain showers',
  81: 'rain showers',
  82: 'violent rain showers',
  85: 'snow showers',
  86: 'snow showers',
  95: 'thunderstorm',
  96: 'thunderstorm with hail',
  99: 'thunderstorm with hail',
};

export interface WeatherNow {
  label: string;
  observedAt: string;
  tempF: number | null;
  feelsLikeF: number | null;
  humidity: number | null;
  windMph: number | null;
  condition: string;
  highF: number | null;
  lowF: number | null;
  sourceUrl: string;
}

const DEFAULT_PLACE = 'Saint Charles, Missouri';
export const OPEN_METEO_URL = 'https://open-meteo.com/';

async function fetchJson(url: string, timeoutMs = 8000): Promise<any | null> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'anthony-asi-weather/1.0' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/** Geocode a place name with Open-Meteo's keyless geocoding API. */
export async function geocodePlace(
  place: string
): Promise<{ lat: number; lon: number; label: string } | null> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    place
  )}&count=1&language=en&format=json`;
  const data = await fetchJson(url);
  const hit = data?.results?.[0];
  if (!hit || typeof hit.latitude !== 'number' || typeof hit.longitude !== 'number') {
    return null;
  }
  const label = [hit.name, hit.admin1, hit.country_code === 'US' ? '' : hit.country]
    .filter(Boolean)
    .join(', ');
  return { lat: hit.latitude, lon: hit.longitude, label: label || place };
}

/** Current conditions + today's high/low for a place name. Null on failure. */
export async function fetchWeather(place?: string): Promise<WeatherNow | null> {
  const geo = await geocodePlace(place && place.trim() ? place.trim() : DEFAULT_PLACE);
  if (!geo) return null;

  const params = new URLSearchParams({
    latitude: String(geo.lat),
    longitude: String(geo.lon),
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m',
    daily: 'temperature_2m_max,temperature_2m_min',
    temperature_unit: 'fahrenheit',
    wind_speed_unit: 'mph',
    timezone: 'auto',
    forecast_days: '1',
  });
  const data = await fetchJson(`https://api.open-meteo.com/v1/forecast?${params}`);
  if (!data?.current) return null;

  const cur = data.current;
  const daily = data.daily || {};
  const code = cur.weather_code;
  return {
    label: geo.label,
    observedAt: cur.time || '',
    tempF: typeof cur.temperature_2m === 'number' ? cur.temperature_2m : null,
    feelsLikeF: typeof cur.apparent_temperature === 'number' ? cur.apparent_temperature : null,
    humidity: typeof cur.relative_humidity_2m === 'number' ? cur.relative_humidity_2m : null,
    windMph: typeof cur.wind_speed_10m === 'number' ? cur.wind_speed_10m : null,
    condition: WMO[code] || `weather code ${code}`,
    highF: Array.isArray(daily.temperature_2m_max) ? daily.temperature_2m_max[0] ?? null : null,
    lowF: Array.isArray(daily.temperature_2m_min) ? daily.temperature_2m_min[0] ?? null : null,
    sourceUrl: OPEN_METEO_URL,
  };
}

const round = (n: number | null) => (n === null ? '—' : String(Math.round(n)));

/** Plain-text weather block (same shape as the Jarvis plugin's output). */
export function formatWeatherText(w: WeatherNow): string {
  return [
    `Weather for ${w.label} (Open-Meteo, observed ${w.observedAt || 'just now'}):`,
    `- Now: ${round(w.tempF)}°F, ${w.condition} — feels like ${round(w.feelsLikeF)}°F`,
    `- Humidity ${w.humidity ?? '—'}% · wind ${round(w.windMph)} mph`,
    `- Today: high ${round(w.highF)}°F / low ${round(w.lowF)}°F`,
  ].join('\n');
}

/** A friendly one-paragraph answer built from live data (fallback path). */
export function composeWeatherAnswer(w: WeatherNow): string {
  return (
    `Right now in **${w.label}** it's ${round(w.tempF)}°F and ${w.condition} ` +
    `(feels like ${round(w.feelsLikeF)}°F), with humidity at ${w.humidity ?? '—'}% ` +
    `and wind around ${round(w.windMph)} mph. ` +
    `Today's high is ${round(w.highF)}°F and the low is ${round(w.lowF)}°F.`
  );
}

/* ------------------------------------------------------------------ */
/* Intent detection                                                    */
/* ------------------------------------------------------------------ */

const WEATHER_RE =
  /\b(weather|forecast|temperature|how (hot|cold|warm) is it|is it (going to |gonna )?(rain|snow|storm)|rain today|snow today|degrees outside|humidity outside)\b/i;

/** Place extraction from phrases like "weather in Saint Charles", "weather for Chicago". */
export function extractPlace(text: string): string | null {
  const m = text.match(/\b(?:weather|forecast|temperature)(?:\s+(?:like|today|tonight|tomorrow))?\s+(?:in|for|at)\s+([A-Za-z][A-Za-z .'-]{1,40})/i)
    || text.match(/\bin\s+([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,2}),?\s*(?:today|tonight|tomorrow|right now)?\s*\??\s*$/)
    ;
  if (!m) {
    const bare = text.match(/\bweather\s+in\s+([A-Za-z][A-Za-z .'-]{1,40})/i);
    if (bare) return cleanPlace(bare[1]);
    return null;
  }
  return cleanPlace(m[1]);
}

function cleanPlace(raw: string): string | null {
  const cleaned = raw.replace(/[?.!,;]+$/g, '').trim();
  if (!cleaned || /^(today|tonight|tomorrow|now)$/i.test(cleaned)) return null;
  return cleaned;
}

export function isWeatherQuery(text: string): boolean {
  return WEATHER_RE.test(text || '');
}

/**
 * Heuristic live-data intent: questions whose answer changes with time.
 * Used to auto-enable web grounding — the manual Web toggle stays as a
 * force-on control, but OFF no longer means "can't know".
 */
export function needsLiveData(text: string): boolean {
  const q = (text || '').toLowerCase();
  if (!q.trim()) return false;
  if (isWeatherQuery(q)) return true;
  return (
    /\b(news|headlines|current events|breaking)\b/.test(q) ||
    /\b(latest|current|currently|right now|today|tonight|this week|recent|recently|up to date|up-to-date)\b/.test(q) ||
    /\b(price of|stock price|share price|exchange rate|bitcoin price|gas prices|interest rate)\b/.test(q) ||
    /\b(score|who won|game last night|standings)\b/.test(q) ||
    /\b(election results|poll numbers|weather)\b/.test(q) ||
    /\bwhat(?:'s| is) happening\b/.test(q) ||
    /\bhow (much )?is (the )?(price|cost) of\b.*\b(today|now|currently)\b/.test(q)
  );
}

/* ------------------------------------------------------------------ */
/* Headlines fallback — used only when Gemini grounding is unavailable */
/* (no key / grounded run failed) so a news question still gets a real, */
/* sourced answer instead of a refusal. Sources are real feed items.   */
/* ------------------------------------------------------------------ */

export interface Headline {
  title: string;
  url: string;
}

function decodeEntities(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&apos;/g, "'");
}

function parseRss(xml: string, limit: number): Headline[] {
  const items: Headline[] = [];
  const itemRe = /<item>([\s\S]*?)<\/item>/g;
  let m: RegExpExecArray | null;
  while ((m = itemRe.exec(xml)) !== null && items.length < limit) {
    const block = m[1];
    const title = block.match(/<title>([\s\S]*?)<\/title>/)?.[1];
    const link =
      block.match(/<link>([\s\S]*?)<\/link>/)?.[1] ||
      block.match(/<guid[^>]*>(https?:\/\/[^<]+)<\/guid>/)?.[1];
    if (title && link) {
      items.push({ title: decodeEntities(title.trim()), url: decodeEntities(link.trim()) });
    }
  }
  return items;
}

const NEWS_FEEDS: { name: string; url: string }[] = [
  { name: 'BBC News', url: 'https://feeds.bbci.co.uk/news/rss.xml' },
  { name: 'Google News', url: 'https://news.google.com/rss?hl=en-US&gl=US&ceid=US:en' },
];

export async function fetchHeadlines(
  limit = 5
): Promise<{ sourceName: string; items: Headline[] } | null> {
  for (const feed of NEWS_FEEDS) {
    try {
      const res = await fetch(feed.url, {
        headers: { 'User-Agent': 'anthony-asi-news/1.0' },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) continue;
      const xml = await res.text();
      const items = parseRss(xml, limit);
      if (items.length > 0) return { sourceName: feed.name, items };
    } catch {
      // try the next feed
    }
  }
  return null;
}
