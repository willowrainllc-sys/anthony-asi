// ASI hosted-browser guard — ASI-BROWSER-SEC-1 (2026-12-26)
// Pure helpers, unit-tested in test_browser_guard.js. No secrets in code:
// owner key = ASI_CONNECTORS_OWNER_KEY (same as connector MCP), session
// cookie HMAC secret = ASI_SESSION_SECRET or CONNECTORS_VAULT_SECRET.
const crypto = require('crypto');
const dns = require('dns').promises;

const ALLOWED_ORIGINS = new Set([
  'https://anthonyasi.com',
  'https://www.anthonyasi.com',
]);
function corsOrigin(req) {
  const o = String((req.headers && req.headers.origin) || '');
  if (ALLOWED_ORIGINS.has(o)) return o;
  if (process.env.ASI_BROWSER_ALLOW_LOCALHOST === '1' &&
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o)) return o;
  return null; // no CORS grant: same-origin + non-browser callers unaffected
}

function timingEq(a, b) {
  const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || ''));
  return x.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y);
}
function ownerKeyOk(req) {
  const expected = (process.env.ASI_CONNECTORS_OWNER_KEY || process.env.CONNECTORS_OWNER_KEY || '').trim();
  if (!expected) return false;
  const given = String((req.headers && (req.headers['x-asi-owner-key'] ||
    String(req.headers.authorization || '').replace(/^Bearer\s+/i, ''))) || '');
  return timingEq(given, expected);
}
function sessionSecret() {
  return (process.env.ASI_SESSION_SECRET || process.env.CONNECTORS_VAULT_SECRET || '').trim();
}
// Cookie format (login build mints the same): asi_session=<b64url({sub,exp})>.<b64url(hmac)>
function sessionIdentity(req) {
  const secret = sessionSecret();
  if (!secret) return null;
  const cookie = String((req.headers && req.headers.cookie) || '');
  const m = cookie.match(/(?:^|;\s*)asi_session=([^;]+)/);
  if (!m) return null;
  const [payload, sig] = decodeURIComponent(m[1]).split('.');
  if (!payload || !sig) return null;
  const want = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  if (!timingEq(sig, want)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.sub || !data.exp || data.exp < Date.now()) return null;
    return 'user:' + String(data.sub).slice(0, 128);
  } catch { return null; }
}
function identity(req) {
  if (ownerKeyOk(req)) return 'owner';
  return sessionIdentity(req);
}

// --- SSRF: private / metadata / numeric-IP forms (ported from Vision) ---
function isPrivateHost(hostname) {
  let h = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (!h || h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') ||
      h.endsWith('.internal') || h === 'metadata.google.internal') return true;
  if (h.includes(':')) {
    if (h === '::1' || h === '::' || /^fe[89ab]/.test(h) || h.startsWith('fc') || h.startsWith('fd')) return true;
    const m = h.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    const mh = h.match(/::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (m) h = m[1];
    else if (mh) { const a = parseInt(mh[1], 16), b = parseInt(mh[2], 16);
      h = (a >> 8) + '.' + (a & 255) + '.' + (b >> 8) + '.' + (b & 255); }
    else return false;
  }
  const parts = h.split('.');
  const num = s => /^0x[0-9a-f]+$/.test(s) ? parseInt(s, 16)
    : /^0[0-7]+$/.test(s) && s.length > 1 ? parseInt(s, 8)
    : /^\d+$/.test(s) ? parseInt(s, 10) : NaN;
  if (parts.every(p => !isNaN(num(p)))) {
    let ip;
    if (parts.length === 1) { const n = num(parts[0]);
      ip = [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]; }
    else if (parts.length === 4) ip = parts.map(num);
    else return true;
    const [a, b] = ip;
    return a === 0 || a === 10 || a === 127 || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 169 && b === 254) ||
      (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  return false;
}
function safeUrl(u) {
  const url = new URL(String(u || ''));
  if (!/^https?:$/.test(url.protocol)) throw new Error('http/https only');
  if (url.username || url.password) throw new Error('credential URLs refused');
  if (isPrivateHost(url.hostname)) throw new Error('private hosts blocked');
  return url;
}
// DNS rebinding guard: every resolved address must be public.
async function assertPublicDns(url) {
  if (/^[\d.]+$/.test(url.hostname) || url.hostname.includes(':')) return; // literal already checked
  let addrs;
  try { addrs = await dns.lookup(url.hostname, { all: true }); }
  catch { throw new Error('dns lookup failed'); }
  if (!addrs.length || addrs.some(a => isPrivateHost(a.address)))
    throw new Error('private hosts blocked (dns)');
}

// --- robots.txt (RFC 9309 core, agent token AnthonyASIBrowser, fallback *) ---
function robotsAllowed(text, pathQuery) {
  const groups = []; let cur = null, sawRule = false;
  for (const raw of String(text || '').replace(/^﻿/, '').split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim(); if (!line) continue;
    const i = line.indexOf(':'); if (i < 0) continue;
    const key = line.slice(0, i).trim().toLowerCase(), val = line.slice(i + 1).trim();
    if (key === 'user-agent') {
      if (!cur || sawRule) { cur = { agents: [], rules: [] }; groups.push(cur); sawRule = false; }
      cur.agents.push(val.toLowerCase());
    } else if (cur && (key === 'allow' || key === 'disallow')) {
      sawRule = true; if (val) cur.rules.push({ allow: key === 'allow', pattern: val });
    } else if (cur) sawRule = true;
  }
  const pick = groups.filter(g => g.agents.includes('anthonyasibrowser'));
  const rules = (pick.length ? pick : groups.filter(g => g.agents.includes('*')))
    .flatMap(g => g.rules);
  let best = null;
  for (const r of rules) {
    const anchored = r.pattern.endsWith('$');
    const pat = anchored ? r.pattern.slice(0, -1) : r.pattern;
    const re = new RegExp('^' + pat.split('*')
      .map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + (anchored ? '$' : ''));
    if (re.test(pathQuery) && (!best || pat.length > best.len || (pat.length === best.len && r.allow)))
      best = { allow: r.allow, len: pat.length };
  }
  return !best || best.allow;
}
async function assertRobots(url) {
  let text = '';
  try {
    const r = await fetch(url.origin + '/robots.txt', {
      headers: { 'user-agent': 'AnthonyASIBrowser/1.0' },
      redirect: 'manual', signal: AbortSignal.timeout(5000),
    });
    if (r.status >= 200 && r.status < 300) text = (await r.text()).slice(0, 512 * 1024);
  } catch { /* unreachable robots = no rules */ }
  if (text && !robotsAllowed(text, url.pathname + url.search))
    throw new Error('robots.txt disallows this path');
}

// --- Allow/Deny/Ask classification — BROWSER-AUTO-ALLOW-1 (2026-12-26) ---
// Anthony: authenticated browser open/navigate/read/crawl is AUTO-ALLOW,
// site remembered always, no Allow/Ask popup. Ask only actual spend
// (click/fill/submit on a money page, or a pay/buy/order action).
// Secrets Deny human-only. Unauthenticated Deny (handler auth gate first).
const MONEY_RE = /(checkout|payment|billing|subscribe|purchase|paywall|\/pay(\/|$|\?))/i;
const SPEND_RE = /\b(pay now|place order|complete (purchase|checkout|order)|confirm (payment|purchase|order)|buy now|subscribe now|checkout now)\b/i;
const SECRET_RE = /(password|passwd|otp|one[-_ ]?time|totp|secret|seed|mnemonic|api[-_ ]?key)/i;
const BROWSER_READ = new Set(['browser_navigate','navigate','open','browser_open',
  'read','crawl','extract','browser_extract','browser_snapshot','snapshot',
  'browser_screenshot','screenshot','browser_scroll','scroll',
  'browser_takeover','takeover','browser_handback','handback']);
function isBrowserRead(name) { return BROWSER_READ.has(String(name || '')); }
function classify(name, args) {
  const url = String((args && args.url) || '');
  const act = String(name || '');
  if (act === 'browser_fill' || act === 'fill') {
    if (SECRET_RE.test(String((args && args.selector) || ''))) return 'deny-secret';
  }
  if (isBrowserRead(act)) return 'allow'; // auto-allow, even reading a money page
  const spendText = [args && args.text, args && args.selector, args && args.action]
    .filter(Boolean).join(' ');
  if (SPEND_RE.test(spendText)) return 'ask';
  if (url && MONEY_RE.test(url) && /(click|fill|submit)/.test(act)) return 'ask';
  return 'allow';
}
// Site allowlist remembered always (warm-instance; durable store seats later,
// response says so honestly). Keyed per identity, host only, no paths/secrets.
const siteAllowlist = new Map(); // identity -> Set<host>
function rememberSite(id, url) {
  try {
    const host = new URL(String(url)).hostname.toLowerCase();
    if (!siteAllowlist.has(id)) siteAllowlist.set(id, new Set());
    siteAllowlist.get(id).add(host);
    return host;
  } catch { return null; }
}
function siteAllowed(id, url) {
  try { return !!(siteAllowlist.get(id) || new Set())
    .has(new URL(String(url)).hostname.toLowerCase()); } catch { return false; }
}

// --- rate limit (warm-instance, per identity+IP and global) ---
const buckets = new Map();
function rateOk(key, limit, windowMs, now) {
  const t = now || Date.now();
  const arr = (buckets.get(key) || []).filter(x => t - x < windowMs);
  if (arr.length >= limit) { buckets.set(key, arr); return false; }
  arr.push(t); buckets.set(key, arr);
  if (buckets.size > 5000) buckets.clear();
  return true;
}

module.exports = { corsOrigin, ownerKeyOk, sessionIdentity, identity,
  isPrivateHost, safeUrl, assertPublicDns, robotsAllowed, assertRobots,
  classify, isBrowserRead, rememberSite, siteAllowed, rateOk };
