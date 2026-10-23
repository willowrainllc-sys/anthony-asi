// Shared core for the Scraper v2 surface (POST /api/browse) and the agent
// runtime's browse/scrape tools. The SSRF guard and extraction approach are
// the ones proven by /api/fetch-url (Oct 21) — same IP-range classification,
// DNS re-validation on every redirect hop, timeout and size caps — extended
// for the browser screen: 5 redirects, ~30k chars of text, page metadata
// (description / Open Graph / Twitter cards), a structured link list,
// images, a best-effort price, and a framing verdict (X-Frame-Options /
// CSP frame-ancestors) so the client knows whether it may embed the page in
// an iframe or must fall back to the Reader view.
//
// Known residual risk (same as fetch-url): DNS answers can change between
// the check and the connect (rebinding / TOCTOU). Connect-time IP pinning
// is not exposed by the platform fetch API; the check still blocks the
// realistic cases.
import { lookup } from 'node:dns/promises';

export const BROWSE_MAX_REDIRECTS = 5;
const TIMEOUT_MS = 10_000;
const MAX_BYTES = 2_000_000; // 2 MB — larger than fetch-url's 1 MB; reader pages run bigger
export const BROWSE_MAX_TEXT_CHARS = 30_000;
const MAX_LINKS = 100;
const MAX_IMAGES = 50;

// ---- IP range classification (verbatim approach from fetch-url.ts) ---------

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let n = 0;
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return null;
    const v = Number(p);
    if (v > 255) return null;
    n = n * 256 + v;
  }
  return n;
}

function isPrivateIPv4(ip: string): boolean {
  const n = ipv4ToInt(ip);
  if (n === null) return true;
  const inRange = (base: string, bits: number) => {
    const b = ipv4ToInt(base)!;
    const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
    return (n & mask) === (b & mask);
  };
  return (
    inRange('0.0.0.0', 8) ||
    inRange('10.0.0.0', 8) ||
    inRange('100.64.0.0', 10) ||
    inRange('127.0.0.0', 8) ||
    inRange('169.254.0.0', 16) ||
    inRange('172.16.0.0', 12) ||
    inRange('192.0.0.0', 24) ||
    inRange('192.0.2.0', 24) ||
    inRange('192.88.99.0', 24) ||
    inRange('192.168.0.0', 16) ||
    inRange('198.18.0.0', 15) ||
    inRange('198.51.100.0', 24) ||
    inRange('203.0.113.0', 24) ||
    inRange('224.0.0.0', 4) ||
    inRange('240.0.0.0', 4)
  );
}

function isPrivateIPv6(raw: string): boolean {
  const ip = raw.toLowerCase().split('%')[0];
  const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return isPrivateIPv4(mapped[1]);
  if (ip === '::1' || ip === '::') return true;
  const first = ip.split(':')[0];
  const firstVal = parseInt(first || '0', 16);
  if (Number.isNaN(firstVal)) return true;
  if ((firstVal & 0xffc0) === 0xfe80) return true;
  if ((firstVal & 0xfe00) === 0xfc00) return true;
  if ((firstVal & 0xff00) === 0xff00) return true;
  if (ip.startsWith('2001:db8:')) return true;
  if (ip.startsWith('64:ff9b:1:') || ip.startsWith('64:ff9b::')) {
    const tail = ip.split(':').slice(-2);
    if (tail.length === 2) {
      const hi = parseInt(tail[0] || '0', 16);
      const lo = parseInt(tail[1] || '0', 16);
      if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
        const v4 = `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
        return isPrivateIPv4(v4);
      }
    }
    return true;
  }
  return false;
}

function isIPLiteral(hostname: string): boolean {
  return hostname.includes(':') || ipv4ToInt(hostname) !== null;
}

function isPrivateAddress(address: string): boolean {
  return address.includes(':') ? isPrivateIPv6(address) : isPrivateIPv4(address);
}

export class BlockedError extends Error {}
export class FetchError extends Error {
  status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.status = status;
  }
}

async function assertPublicTarget(url: URL): Promise<void> {
  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.home.arpa')
  ) {
    throw new BlockedError(`Host "${hostname}" is not a public destination`);
  }
  if (isIPLiteral(hostname)) {
    if (isPrivateAddress(hostname)) {
      throw new BlockedError(`Address ${hostname} is private or reserved`);
    }
    return;
  }
  let records: { address: string }[];
  try {
    records = await lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new FetchError(`Could not resolve host "${hostname}"`, 502);
  }
  if (!records.length) {
    throw new FetchError(`Could not resolve host "${hostname}"`, 502);
  }
  for (const r of records) {
    if (isPrivateAddress(r.address)) {
      throw new BlockedError(
        `Host "${hostname}" resolves to a private or reserved address`
      );
    }
  }
}

// ---- Extraction --------------------------------------------------------------

const ENTITY_MAP: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
};

export function decodeEntities(s: string): string {
  return s
    .replace(/&(amp|lt|gt|quot|apos|nbsp);|&#39;/g, (m) => ENTITY_MAP[m] ?? m)
    .replace(/&#(\d+);/g, (_, d) => {
      const code = Number(d);
      return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : ' ';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => {
      const code = parseInt(h, 16);
      return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : ' ';
    });
}

function cleanText(s: string): string {
  return decodeEntities(s.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function extractTitle(html: string, og: Record<string, string>): string {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const t = m ? cleanText(m[1]) : '';
  return t || og['og:title'] || '';
}

function extractMeta(html: string): { meta: Record<string, string>; og: Record<string, string> } {
  const meta: Record<string, string> = {};
  const og: Record<string, string> = {};
  const re = /<meta\b[^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const tag = m[0];
    const attr = (name: string) => {
      const am = tag.match(new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i'));
      return am ? decodeEntities(am[2] ?? am[3] ?? '') : '';
    };
    const content = attr('content');
    if (!content) continue;
    const property = attr('property');
    const name = attr('name');
    if (property) og[property] = content;
    if (name) meta[name] = content;
  }
  return { meta, og };
}

function extractLinks(html: string, base: URL): { text: string; href: string }[] {
  const out: { text: string; href: string }[] = [];
  const seen = new Set<string>();
  const re = /<a\b[^>]*href\s*=\s*("([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null && out.length < MAX_LINKS) {
    const rawHref = (m[2] ?? m[3] ?? '').trim();
    if (!rawHref || rawHref.startsWith('#')) continue;
    let u: URL;
    try {
      u = new URL(rawHref, base);
    } catch {
      continue;
    }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') continue;
    u.hash = '';
    const href = u.toString();
    if (seen.has(href)) continue;
    seen.add(href);
    out.push({ text: cleanText(m[4] || '').slice(0, 120) || href, href });
  }
  return out;
}

function extractImages(html: string, base: URL, og: Record<string, string>): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (raw: string | undefined) => {
    if (!raw || out.length >= MAX_IMAGES) return;
    try {
      const u = new URL(raw.trim(), base);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return;
      const s = u.toString();
      if (!seen.has(s)) {
        seen.add(s);
        out.push(s);
      }
    } catch {
      // unparseable src — skip
    }
  };
  push(og['og:image']);
  const re = /<img\b[^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null && out.length < MAX_IMAGES) {
    const tag = m[0];
    const src = tag.match(/src\s*=\s*("([^"]*)"|'([^']*)')/i);
    if (src) push(src[2] ?? src[3]);
    // Lazy-loading and srcset variants commonly carry the real image.
    const ds = tag.match(/data-src\s*=\s*("([^"]*)"|'([^']*)')/i);
    if (ds) push(ds[2] ?? ds[3]);
  }
  return out;
}

function extractPrice(html: string, meta: Record<string, string>, og: Record<string, string>): string | null {
  for (const key of ['product:price:amount', 'og:price:amount']) {
    const v = og[key] || meta[key];
    if (v && /^\d[\d.,]*$/.test(v.trim())) {
      const currency = og['product:price:currency'] || og['og:price:currency'] || '';
      return currency ? `${currency} ${v.trim()}` : v.trim();
    }
  }
  // JSON-LD structured data: "price": "19.95" inside an offers block.
  const ld = html.match(/<script[^>]*type\s*=\s*"application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi) || [];
  for (const block of ld) {
    const pm = block.match(/"price"\s*:\s*"?([\d]+(?:\.\d{1,2})?)"?/);
    if (pm) return pm[1];
  }
  return null;
}

function htmlToText(html: string): string {
  let out = html;
  out = out.replace(
    /<(script|style|noscript|iframe|svg|nav|header|footer|aside|form|button|select|textarea|input|head)\b[^>]*>[\s\S]*?<\/\1>/gi,
    ' '
  );
  out = out.replace(/<!--[\s\S]*?-->/g, ' ');
  out = out.replace(/<\/(p|div|li|ul|ol|tr|h[1-6]|section|article|blockquote|pre)>/gi, '\n');
  out = out.replace(/<br\s*\/?>/gi, '\n');
  out = out.replace(/<[^>]*>/g, ' ');
  out = decodeEntities(out);
  out = out
    .split('\n')
    .map((line) => line.replace(/[ \t\f\v\r]+/g, ' ').trim())
    .filter((line, i, arr) => line.length > 0 || (i > 0 && arr[i - 1].length > 0))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return out;
}

/** Cut at the last paragraph break before the cap when one is reasonably close. */
export function smartTruncate(text: string, cap: number): { text: string; truncated: boolean } {
  if (text.length <= cap) return { text, truncated: false };
  const window = text.slice(0, cap);
  const breakAt = window.lastIndexOf('\n\n');
  const cut = breakAt > cap * 0.6 ? breakAt : cap;
  return { text: window.slice(0, cut).trimEnd(), truncated: true };
}

// ---- Framing verdict ---------------------------------------------------------

export type Framing = 'allowed' | 'blocked';

/**
 * Heuristic from the target's own response headers: X-Frame-Options
 * DENY/SAMEORIGIN, or a CSP frame-ancestors directive that is 'none',
 * 'self', or a host list (which cannot include this app — its origins are
 * public and fixed, and no third-party site whitelists them), means the
 * browser will refuse the iframe and the client must use the Reader.
 */
export function framingVerdict(headers: Headers): Framing {
  const xfo = (headers.get('x-frame-options') || '').toLowerCase();
  if (xfo.includes('deny') || xfo.includes('sameorigin')) return 'blocked';
  const csp = headers.get('content-security-policy') || '';
  const fa = csp.match(/frame-ancestors\s+([^;]+)/i);
  if (fa) {
    const value = fa[1].trim();
    if (value === '*') return 'allowed';
    return 'blocked'; // 'none', 'self', or an explicit host list
  }
  return 'allowed';
}

// ---- Fetch -------------------------------------------------------------------

async function readBodyCapped(res: Response): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > MAX_BYTES) {
        await reader.cancel().catch(() => {});
        throw new FetchError('Page is larger than the 2 MB limit', 502);
      }
      chunks.push(value);
    }
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(merged);
}

export interface BrowseResult {
  ok: true;
  url: string;
  title: string;
  description: string;
  og: Record<string, string>;
  text: string;
  truncated: boolean;
  links: { text: string; href: string }[];
  images: string[];
  price: string | null;
  framing: Framing;
}

export function parseTargetUrl(rawUrl: string): URL {
  let target: URL;
  try {
    target = new URL(rawUrl);
  } catch {
    throw new FetchError('That does not look like a valid URL', 400);
  }
  if (target.protocol !== 'http:' && target.protocol !== 'https:') {
    throw new FetchError('Only http:// and https:// links can be read', 400);
  }
  if (target.username || target.password) {
    throw new FetchError('URLs with embedded credentials are not allowed', 400);
  }
  return target;
}

export async function browseUrl(startUrl: URL): Promise<BrowseResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    let current = startUrl;
    for (let hop = 0; hop <= BROWSE_MAX_REDIRECTS; hop++) {
      await assertPublicTarget(current);
      const res = await fetch(current.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (compatible; AnthonyAsiBrowser/2.0; +https://anthony-asi.netlify.app)',
          Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.1',
        },
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location) throw new FetchError(`Redirect without a location (HTTP ${res.status})`);
        if (hop === BROWSE_MAX_REDIRECTS) {
          throw new FetchError(`Too many redirects (max ${BROWSE_MAX_REDIRECTS})`);
        }
        let next: URL;
        try {
          next = new URL(location, current);
        } catch {
          throw new FetchError('Redirect pointed at an invalid URL');
        }
        if (next.protocol !== 'http:' && next.protocol !== 'https:') {
          throw new BlockedError('Redirect pointed at a non-http(s) URL');
        }
        current = next;
        continue;
      }

      if (!res.ok) {
        throw new FetchError(`The page returned HTTP ${res.status}`, 502);
      }

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      const isHtml = contentType.includes('text/html') || contentType.includes('application/xhtml+xml');
      const isText = contentType.includes('text/plain');
      if (!isHtml && !isText) {
        throw new FetchError(
          `Unsupported content type "${contentType || 'unknown'}" — only HTML and plain text pages can be read`,
          415
        );
      }
      const declaredLength = Number(res.headers.get('content-length') || '0');
      if (declaredLength > MAX_BYTES) {
        throw new FetchError('Page is larger than the 2 MB limit', 502);
      }

      const framing = framingVerdict(res.headers);
      const raw = await readBodyCapped(res);

      if (isText) {
        const { text, truncated } = smartTruncate(raw.trim(), BROWSE_MAX_TEXT_CHARS);
        return {
          ok: true,
          url: current.toString(),
          title: '',
          description: '',
          og: {},
          text,
          truncated,
          links: [],
          images: [],
          price: null,
          framing,
        };
      }

      const { meta, og } = extractMeta(raw);
      const title = extractTitle(raw, og);
      const description = meta['description'] || og['og:description'] || meta['twitter:description'] || '';
      const { text, truncated } = smartTruncate(htmlToText(raw), BROWSE_MAX_TEXT_CHARS);
      return {
        ok: true,
        url: current.toString(),
        title,
        description,
        og,
        text,
        truncated,
        links: extractLinks(raw, current),
        images: extractImages(raw, current, og),
        price: extractPrice(raw, meta, og),
        framing,
      };
    }
    throw new FetchError(`Too many redirects (max ${BROWSE_MAX_REDIRECTS})`);
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new FetchError('The page took too long to load (10s limit)', 504);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
