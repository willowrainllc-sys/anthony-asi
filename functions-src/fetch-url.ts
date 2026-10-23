// Netlify Function: POST /api/fetch-url
//
// Fetches a user-shared web page server-side and returns its readable text so
// the chat can use the page as context. Server-side fetching avoids browser
// CORS limits; because the URL is user-controlled, this function is written
// defensively against SSRF:
//   - http/https only
//   - hostname is DNS-resolved and EVERY resolved address is checked against
//     private / loopback / link-local / reserved ranges — for the initial URL
//     and again for every redirect target (max 3 redirects, followed manually)
//   - 10s overall timeout, 1 MB response cap, HTML/text content types only
// Known residual risk: DNS answers can change between the check and the
// connect (rebinding / TOCTOU). Fully closing that needs connect-time IP
// pinning, which the platform fetch does not expose; the check still blocks
// the realistic cases (direct private IPs, hostnames that resolve privately,
// open redirects into the LAN).
import { lookup } from 'node:dns/promises';
import { jsonResponse, corsPreflightResponse } from './lib';

const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 10_000;
const MAX_BYTES = 1_000_000; // 1 MB
const MAX_TEXT_CHARS = 8_000;

// ---- IP range classification ------------------------------------------------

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
  if (n === null) return true; // unparseable -> treat as unsafe
  const inRange = (base: string, bits: number) => {
    const b = ipv4ToInt(base)!;
    const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
    return (n & mask) === (b & mask);
  };
  return (
    inRange('0.0.0.0', 8) || // "this" network / unspecified
    inRange('10.0.0.0', 8) || // private
    inRange('100.64.0.0', 10) || // CGNAT shared address space
    inRange('127.0.0.0', 8) || // loopback
    inRange('169.254.0.0', 16) || // link-local (incl. cloud metadata)
    inRange('172.16.0.0', 12) || // private
    inRange('192.0.0.0', 24) || // IETF protocol assignments
    inRange('192.0.2.0', 24) || // TEST-NET-1 (documentation)
    inRange('192.88.99.0', 24) || // 6to4 relay (deprecated)
    inRange('192.168.0.0', 16) || // private
    inRange('198.18.0.0', 15) || // benchmarking
    inRange('198.51.100.0', 24) || // TEST-NET-2
    inRange('203.0.113.0', 24) || // TEST-NET-3
    inRange('224.0.0.0', 4) || // multicast
    inRange('240.0.0.0', 4) // reserved (incl. 255.255.255.255)
  );
}

function isPrivateIPv6(raw: string): boolean {
  let ip = raw.toLowerCase().split('%')[0]; // strip zone id
  // IPv4-mapped / IPv4-compatible forms: ::ffff:1.2.3.4
  const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return isPrivateIPv4(mapped[1]);
  if (ip === '::1' || ip === '::') return true; // loopback / unspecified
  const first = ip.split(':')[0];
  const firstVal = parseInt(first || '0', 16);
  if (Number.isNaN(firstVal)) return true;
  if ((firstVal & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
  if ((firstVal & 0xfe00) === 0xfc00) return true; // fc00::/7 unique-local
  if ((firstVal & 0xff00) === 0xff00) return true; // ff00::/8 multicast
  if (ip.startsWith('2001:db8:')) return true; // documentation range
  if (ip.startsWith('64:ff9b:1:') || ip.startsWith('64:ff9b::')) {
    // NAT64 well-known prefixes embed an IPv4 address in the last 32 bits.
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

// Resolve the hostname and refuse the target if ANY address it maps to is
// private/reserved (strictest reading — blocks mixed public/private answers).
async function assertPublicTarget(url: URL): Promise<void> {
  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, ''); // strip IPv6 brackets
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

class BlockedError extends Error {}
class FetchError extends Error {
  status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.status = status;
  }
}

// ---- Readable-text extraction (lightweight, dependency-free) ----------------

const ENTITY_MAP: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
};

function decodeEntities(s: string): string {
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

function extractTitle(html: string): string {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!m) return '';
  return decodeEntities(m[1].replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function htmlToText(html: string): string {
  let out = html;
  // Drop non-content blocks wholesale (scripts, styles, nav, chrome, forms).
  out = out.replace(
    /<(script|style|noscript|iframe|svg|nav|header|footer|aside|form|button|select|textarea|input|head)\b[^>]*>[\s\S]*?<\/\1>/gi,
    ' '
  );
  out = out.replace(/<!--[\s\S]*?-->/g, ' ');
  // Break lines at block boundaries before stripping tags.
  out = out.replace(/<\/(p|div|li|ul|ol|tr|h[1-6]|section|article|blockquote|pre)>/gi, '\n');
  out = out.replace(/<br\s*\/?>/gi, '\n');
  out = out.replace(/<[^>]*>/g, ' ');
  out = decodeEntities(out);
  // Collapse whitespace, keep paragraph breaks.
  out = out
    .split('\n')
    .map((line) => line.replace(/[ \t\f\v\r]+/g, ' ').trim())
    .filter((line, i, arr) => line.length > 0 || (i > 0 && arr[i - 1].length > 0))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return out;
}

// ---- Fetch with manual, re-validated redirects ------------------------------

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
        throw new FetchError('Page is larger than the 1 MB limit', 502);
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

async function fetchReadable(startUrl: URL): Promise<{ finalUrl: string; title: string; text: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    let current = startUrl;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      await assertPublicTarget(current);
      const res = await fetch(current.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (compatible; AnthonyAsiLinkReader/1.0; +https://anthony-asi.netlify.app)',
          Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.1',
        },
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location) throw new FetchError(`Redirect without a location (HTTP ${res.status})`);
        if (hop === MAX_REDIRECTS) {
          throw new FetchError('Too many redirects (max 3)');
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
        throw new FetchError('Page is larger than the 1 MB limit', 502);
      }

      const raw = await readBodyCapped(res);
      if (isText) {
        return { finalUrl: current.toString(), title: '', text: raw.trim().slice(0, MAX_TEXT_CHARS) };
      }
      const title = extractTitle(raw);
      const text = htmlToText(raw).slice(0, MAX_TEXT_CHARS);
      return { finalUrl: current.toString(), title, text };
    }
    throw new FetchError('Too many redirects (max 3)');
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new FetchError('The page took too long to load (10s limit)', 504);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

// ---- Handler ------------------------------------------------------------------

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

  const rawUrl = typeof body?.url === 'string' ? body.url.trim() : '';
  if (!rawUrl) {
    return jsonResponse({ error: 'Missing "url" in request body' }, 400);
  }

  let target: URL;
  try {
    target = new URL(rawUrl);
  } catch {
    return jsonResponse({ error: 'That does not look like a valid URL' }, 400);
  }
  if (target.protocol !== 'http:' && target.protocol !== 'https:') {
    return jsonResponse({ error: 'Only http:// and https:// links can be read' }, 400);
  }
  if (target.username || target.password) {
    return jsonResponse({ error: 'URLs with embedded credentials are not allowed' }, 400);
  }

  try {
    const { finalUrl, title, text } = await fetchReadable(target);
    if (!text) {
      return jsonResponse(
        { error: 'No readable text was found on that page', url: finalUrl, title },
        422
      );
    }
    return jsonResponse({
      ok: true,
      url: finalUrl,
      title,
      text,
      truncated: text.length >= MAX_TEXT_CHARS,
    });
  } catch (err: any) {
    if (err instanceof BlockedError) {
      return jsonResponse({ error: `Blocked: ${err.message}` }, 403);
    }
    if (err instanceof FetchError) {
      return jsonResponse({ error: err.message }, err.status);
    }
    console.warn('fetch-url unexpected error:', err?.message || err);
    return jsonResponse({ error: 'Failed to read that page' }, 502);
  }
};
