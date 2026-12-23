// Anthony ASI restored routes, consolidated into ONE serverless function
// (Vercel Hobby 12-function limit; sibling route files are .vercelignore'd
// and rewritten here by vercel.json).
//
// AI browser (Anthony's pick: Obscura, whole system, stripped):
// Obscura is a native Rust binary and cannot run inside a Vercel function.
// The team host runs it (CLI/CDP/MCP) and ASI delegates when
// OBSCURA_MCP_URL is set in the deployment env. Until then /api/browse and
// /api/fetch-url use this stripped authorized/public reader: public
// http(s) only, SSRF-guarded, robots.txt obeyed, no stealth/evasion, no
// login/session automation. Responses say which engine answered (`via`).

const SERVICES = {
  obscura: { label: 'Obscura AI Browser', env: ['OBSCURA_MCP_URL'] },
  shopify: { label: 'Shopify', env: ['SHOPIFY_STORE_DOMAIN', 'SHOPIFY_ACCESS_TOKEN'] },
  printful: { label: 'Printful', env: ['PRINTFUL_API_KEY'] },
  square: { label: 'Square', env: ['SQUARE_ACCESS_TOKEN'] },
  twilio: { label: 'Twilio', env: ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN'] },
  stripe: { label: 'Stripe', env: ['STRIPE_SECRET_KEY'] },
  github: { label: 'GitHub', env: ['GITHUB_TOKEN'] },
  supabase: { label: 'Supabase', env: ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'] },
};

function connectorStatus(id) {
  const svc = SERVICES[id];
  if (!svc) return { connected: false, service: id, error: 'Unknown connector' };
  const missing = svc.env.filter((k) => !process.env[k]);
  if (id === 'obscura') {
    return {
      connected: missing.length === 0,
      service: id,
      setup: 'owner',
      missing,
      summary: {
        engine: missing.length === 0 ? 'obscura-team-host' : 'stripped-reader-fallback',
        mode: 'authorized/public only',
        stealth: false,
        robots: 'obeyed',
      },
      ...(missing.length
        ? { error: 'Obscura team host not wired yet (OBSCURA_MCP_URL unset); stripped authorized reader is answering browse.' }
        : {}),
    };
  }
  // Env presence alone is not proof of a working grant, so never claim
  // connected here; a live provider check must be added per service.
  return {
    connected: false,
    service: id,
    setup: 'owner',
    missing,
    summary: { label: svc.label, liveCheck: 'not wired on this deployment' },
    error: missing.length
      ? `Not wired on this deployment yet — owner setup missing: ${missing.join(', ')}`
      : 'Credentials present but live provider check is not wired on this deployment yet',
  };
}

function publicUrl(raw) {
  let u;
  try { u = new URL(raw); } catch { return null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  const h = u.hostname.toLowerCase();
  if (
    h === 'localhost' || h.endsWith('.local') || h === '::1' ||
    /^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(h) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(h)
  ) return null;
  return u;
}

async function robotsAllowed(u) {
  try {
    const r = await fetch(new URL('/robots.txt', u.origin), {
      signal: AbortSignal.timeout(5000),
      headers: { 'user-agent': 'AnthonyASI/1.0' },
    });
    if (!r.ok) return true;
    const txt = (await r.text()).slice(0, 100000);
    let applies = false;
    for (const line of txt.split(/\r?\n/)) {
      const m = line.match(/^\s*(user-agent|disallow)\s*:\s*(.*)$/i);
      if (!m) continue;
      if (m[1].toLowerCase() === 'user-agent') applies = m[2].trim() === '*';
      else if (applies && m[2].trim() && u.pathname.startsWith(m[2].trim())) return false;
    }
    return true;
  } catch { return true; }
}

const strip = (s) => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/\s+/g, ' ').trim();


async function obscuraBrowse(raw) {
  const endpoint = process.env.OBSCURA_MCP_URL?.trim();
  if (!endpoint) return null;
  const u = publicUrl(raw || ''); if (!u) return { error: 'Only public http(s) URLs can be read' };
  if (!(await robotsAllowed(u))) return { error: 'Blocked by robots.txt — authorized/public reading only' };
  const call = async (name, args) => {
    const r = await fetch(endpoint, { method: 'POST', signal: AbortSignal.timeout(30000),
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream',
        ...(process.env.OBSCURA_MCP_TOKEN ? { authorization: `Bearer ${process.env.OBSCURA_MCP_TOKEN}` } : {}) },
      body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method: 'tools/call', params: { name, arguments: args } }) });
    const t = await r.text(); const line = t.split(/\r?\n/).find((l) => l.startsWith('data:'))?.slice(5) || t;
    return JSON.parse(line)?.result;
  };
  await call('browser_navigate', { url: u.href });
  const snap = await call('browser_snapshot', {}).catch(() => null);
  const shot = await call('browser_screenshot', {}).catch(() => null);
  const text = (snap?.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n');
  const img = (shot?.content || []).find((c) => c.type === 'image');
  return { ok: true, url: u.href, title: u.host, description: '', og: {}, text: text.slice(0, 12000),
    truncated: text.length > 12000, links: [], images: [], price: null, framing: 'unknown', status: 200,
    via: 'obscura', screenshot: img ? `data:${img.mimeType || 'image/png'};base64,${img.data}` : undefined,
    browser: { engine: 'obscura', mode: 'authorized/public only', stealth: false, robots: 'obeyed' } };
}

async function readPage(raw) {
  const u = publicUrl(raw || '');
  if (!u) return { error: 'Only public http(s) URLs can be read' };
  if (!(await robotsAllowed(u))) return { error: 'Blocked by robots.txt — authorized/public reading only' };
  const r = await fetch(u, {
    redirect: 'follow',
    signal: AbortSignal.timeout(15000),
    headers: { 'user-agent': 'AnthonyASI/1.0 (+authorized reader; robots obeyed)' },
  });
  const html = (await r.text()).slice(0, 500000);
  const title = strip((html.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || '');
  const meta = (name) => {
    const m = html.match(new RegExp(`<meta[^>]+(?:name|property)=["']${name}["'][^>]+content=["']([^"']*)["']`, 'i'))
      || html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:name|property)=["']${name}["']`, 'i'));
    return m ? strip(m[1]) : '';
  };
  const og = {};
  for (const m of html.matchAll(/<meta[^>]+property=["'](og:[^"']+)["'][^>]+content=["']([^"']*)["']/gi)) og[m[1]] = strip(m[2]);
  const links = [];
  for (const m of html.matchAll(/<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    try {
      const href = new URL(m[1], u.href).href;
      if (/^https?:$/.test(new URL(href).protocol) && links.length < 50) links.push({ text: strip(m[2]).slice(0, 120), href });
    } catch { /* skip bad href */ }
  }
  const images = [];
  for (const m of html.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)) {
    try { if (images.length < 20) images.push(new URL(m[1], u.href).href); } catch { /* skip */ }
  }
  const fullText = strip(html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' '));
  const price = (fullText.match(/\$\s?\d[\d,]*(?:\.\d{2})?/) || [])[0] || null;
  const framing = /deny|sameorigin/i.test(r.headers.get('x-frame-options') || '') ||
    /frame-ancestors/i.test(r.headers.get('content-security-policy') || '') ? 'blocked' : 'allowed';
  return {
    ok: r.ok,
    url: u.href,
    title,
    description: meta('description') || og['og:description'] || '',
    og,
    text: fullText.slice(0, 12000),
    truncated: fullText.length > 12000,
    links,
    images,
    price,
    framing,
    status: r.status,
    via: 'stripped-reader',
    browser: { engine: 'obscura-stripped', mode: 'authorized/public only', stealth: false, robots: 'obeyed' },
  };
}

export default async function handler(req, res) {
  const r = String(req.query?.r || '');
  if (r === 'fetch-url' || r === 'browse') {
    if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'POST only' });
    const page = (await obscuraBrowse(req.body?.url || '').catch(() => null)) || await readPage(req.body?.url || '').catch(() => null);
    if (!page || page.error || !page.text) {
      return res.status(422).json({ ok: false, error: page?.error || 'Could not read that page' });
    }
    return res.status(200).json(page);
  }
  if (r === 'ads') return res.status(200).json({ tier: 'unknown', popupsEnabled: false, policy: { popups: false, firstDelaySec: 0, intervalSec: 0, maxPerSession: 0 }, popups: [], rail: [] });
  if (r === 'connectors-all') return res.status(200).json({ connectors: Object.keys(SERVICES).map(connectorStatus) });
  if (r === 'connector') return res.status(200).json(connectorStatus(String(req.query?.id || '')));
  if (r === 'agent-tasks') {
    if (req.method === 'GET') return res.status(200).json({ store: 'none', tasks: [] });
    if (req.method !== 'POST') return res.status(405).json({ error: 'GET or POST only' });
    const type = String(req.body?.type || '');
    const payload = req.body?.payload || {};
    const now = new Date().toISOString();
    const task = {
      id: `task-${Date.now()}`, app: 'anthony-asi', type, payload,
      status: 'queued', result: null, actor: 'asi-restore',
      events: [{ ts: now, event: 'created', detail: 'Synchronous stripped runner; no persistent queue on this deployment' }],
      created_at: now, updated_at: now,
    };
    if (type === 'browse' || type === 'scrape') {
      const page = await readPage(payload.url || '').catch(() => null);
      if (page && !page.error && page.text) {
        task.status = 'done';
        task.result = { url: page.url, title: page.title, text: page.text.slice(0, 4000), links: page.links, via: page.via };
      } else {
        task.status = 'failed';
        task.result = { error: page?.error || 'Could not read that page' };
      }
    } else if (type === 'connector') {
      task.status = 'done';
      task.result = { connectors: Object.keys(SERVICES).map(connectorStatus) };
    } else {
      task.status = 'needs-owner';
      task.result = { error: `${type || 'This'} tasks need the owner/team host; not run on this deployment` };
    }
    task.updated_at = new Date().toISOString();
    return res.status(200).json({ store: 'ephemeral', task });
  }
  if (r === 'checkout') return res.status(501).json({ error: 'Web premium checkout is not configured; ASI unlimited is Google Play $10/month (see /api/billing/config)' });
  if (r === 'tts') return res.status(501).json({ error: 'Server TTS is not configured; browser voice is used instead' });
  if (r === 'video') return res.status(501).json({ status: 'unavailable', message: 'Video generation is not configured on this deployment yet' });
  if (r === 'owner-deck') return res.status(501).json({ error: 'Owner deck is not wired on this deployment yet' });
  if (r === 'billing-config') return res.status(200).json({ free: { chatsPerDay: 10, imagesPerDay: 5, trial: false, cardUpfront: false }, unlimited: { priceUsdMonthly: 10, playProductId: 'anthony_asi_unlimited_monthly', playBasePlanId: 'monthly', status: 'not_live_until_play_console_verified' } });
  return res.status(404).json({ error: 'Not found' });
}
