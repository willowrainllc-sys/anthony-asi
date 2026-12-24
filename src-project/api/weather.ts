// ASI-TOOL-ROUTER-1 weather endpoint: coords -> Open-Meteo, no key.
export default async function handler(req, res) {
  const lat = Number(req.query?.lat), lon = Number(req.query?.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return res.status(400).json({ ok: false, error: 'lat and lon required' });
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=3&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=auto`;
  const r = await fetch(u);
  if (!r.ok) return res.status(502).json({ ok: false, error: `weather ${r.status}` });
  const j = await r.json();
  return res.status(200).json({ ok: true, marker: 'ASI-TOOL-ROUTER-1', current: j.current, daily: j.daily, timezone: j.timezone });
}
