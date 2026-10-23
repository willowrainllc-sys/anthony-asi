// Connector read/status checks for the owner's business stack.
//
// One minimal READ per service, keys taken from Netlify env vars — server
// side only; values never reach the client, a file, or a log line. When a
// service's env vars are absent the check returns
// { connected: false, setup: 'owner', missing: [ENV NAMES] } — the
// Connectors screen renders that as "Owner setup needed", not an error.
// Phase 1 is READ-ONLY: no connector here can write, post, charge, or send.
//
// Env var NAMES per service (values are set by the owner via secure flow):
//   shopify   SHOPIFY_STORE_DOMAIN, SHOPIFY_ADMIN_TOKEN
//   printful  PRINTFUL_API_TOKEN
//   square    SQUARE_ACCESS_TOKEN
//   twilio    TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN
//   stripe    STRIPE_SECRET_KEY
//   github    GITHUB_TOKEN
//   supabase  SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY

export type ConnectorName =
  | 'shopify'
  | 'printful'
  | 'square'
  | 'twilio'
  | 'stripe'
  | 'github'
  | 'supabase';

export const CONNECTOR_NAMES: ConnectorName[] = [
  'shopify',
  'printful',
  'square',
  'twilio',
  'stripe',
  'github',
  'supabase',
];

export interface ConnectorStatus {
  connected: boolean;
  service: ConnectorName;
  setup?: 'owner';
  missing?: string[];
  summary?: Record<string, unknown>;
  error?: string;
}

const TIMEOUT_MS = 8_000;

async function fetchJson(
  url: string,
  headers: Record<string, string>
): Promise<{ status: number; json: any }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { headers, signal: controller.signal });
    let json: any = null;
    try {
      json = await res.json();
    } catch {
      json = null;
    }
    return { status: res.status, json };
  } finally {
    clearTimeout(timer);
  }
}

function envMissing(names: string[]): string[] {
  return names.filter((n) => !process.env[n]);
}

function notConfigured(service: ConnectorName, missing: string[]): ConnectorStatus {
  return { connected: false, service, setup: 'owner', missing };
}

function failed(service: ConnectorName, status: number, detail?: string): ConnectorStatus {
  return {
    connected: false,
    service,
    error:
      status === 401 || status === 403
        ? 'The stored key was rejected by the service (401/403) — it may need to be re-issued.'
        : `The service answered HTTP ${status}${detail ? ` — ${detail}` : ''}`,
  };
}

const CHECKS: Record<ConnectorName, () => Promise<ConnectorStatus>> = {
  async shopify() {
    const missing = envMissing(['SHOPIFY_STORE_DOMAIN', 'SHOPIFY_ADMIN_TOKEN']);
    if (missing.length) return notConfigured('shopify', missing);
    const domain = String(process.env.SHOPIFY_STORE_DOMAIN).replace(/^https?:\/\//, '').replace(/\/$/, '');
    const { status, json } = await fetchJson(`https://${domain}/admin/api/2024-10/shop.json`, {
      'X-Shopify-Access-Token': String(process.env.SHOPIFY_ADMIN_TOKEN),
      Accept: 'application/json',
    });
    if (status !== 200 || !json?.shop) return failed('shopify', status);
    const s = json.shop;
    return {
      connected: true,
      service: 'shopify',
      summary: {
        shop: s.name,
        domain: s.myshopify_domain || domain,
        plan: s.plan_display_name || s.plan_name || 'unknown',
        currency: s.currency,
        country: s.country_name,
      },
    };
  },

  async printful() {
    const missing = envMissing(['PRINTFUL_API_TOKEN']);
    if (missing.length) return notConfigured('printful', missing);
    const { status, json } = await fetchJson('https://api.printful.com/store', {
      Authorization: `Bearer ${process.env.PRINTFUL_API_TOKEN}`,
      Accept: 'application/json',
    });
    if (status !== 200 || !json?.result) return failed('printful', status, json?.error?.message);
    const s = json.result;
    return {
      connected: true,
      service: 'printful',
      summary: {
        store: s.name,
        storeId: s.id,
        type: s.type,
        currency: s.currency,
        packingEmail: s.packing_email ? 'set' : 'not set',
      },
    };
  },

  async square() {
    const missing = envMissing(['SQUARE_ACCESS_TOKEN']);
    if (missing.length) return notConfigured('square', missing);
    const { status, json } = await fetchJson('https://connect.squareup.com/v2/locations', {
      Authorization: `Bearer ${process.env.SQUARE_ACCESS_TOKEN}`,
      Accept: 'application/json',
    });
    if (status !== 200 || !Array.isArray(json?.locations)) {
      return failed('square', status, json?.errors?.[0]?.detail);
    }
    const locations = json.locations;
    const main = locations[0] || {};
    return {
      connected: true,
      service: 'square',
      summary: {
        locations: locations.length,
        mainLocation: main.name || 'unknown',
        status: main.status || 'unknown',
        country: main.country || 'unknown',
      },
    };
  },

  async twilio() {
    const missing = envMissing(['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN']);
    if (missing.length) return notConfigured('twilio', missing);
    const sid = String(process.env.TWILIO_ACCOUNT_SID);
    const auth = Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64');
    const { status, json } = await fetchJson(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}.json`,
      { Authorization: `Basic ${auth}`, Accept: 'application/json' }
    );
    if (status !== 200 || !json?.sid) return failed('twilio', status, json?.message);
    return {
      connected: true,
      service: 'twilio',
      summary: {
        account: json.friendly_name || 'Twilio account',
        status: json.status,
        type: json.type,
      },
    };
  },

  async stripe() {
    const missing = envMissing(['STRIPE_SECRET_KEY']);
    if (missing.length) return notConfigured('stripe', missing);
    const { status, json } = await fetchJson('https://api.stripe.com/v1/balance', {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      Accept: 'application/json',
    });
    if (status !== 200 || !json) return failed('stripe', status, json?.error?.message);
    const available = (json.available || []).map(
      (b: any) => `${(b.amount / 100).toFixed(2)} ${String(b.currency || '').toUpperCase()}`
    );
    return {
      connected: true,
      service: 'stripe',
      summary: {
        mode: json.livemode ? 'live' : 'test',
        available: available.length ? available.join(', ') : '0.00',
        pendingCount: (json.pending || []).length,
      },
    };
  },

  async github() {
    const missing = envMissing(['GITHUB_TOKEN']);
    if (missing.length) return notConfigured('github', missing);
    const headers = {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'AnthonyAsi-Connector/1.0',
    };
    const { status, json } = await fetchJson('https://api.github.com/user', headers);
    if (status !== 200 || !json?.login) return failed('github', status, json?.message);
    return {
      connected: true,
      service: 'github',
      summary: {
        account: json.login,
        publicRepos: json.public_repos ?? 0,
        privateRepos: json.total_private_repos ?? 0,
        plan: json.plan?.name || 'unknown',
      },
    };
  },

  async supabase() {
    const missing = envMissing(['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']);
    if (missing.length) return notConfigured('supabase', missing);
    const base = String(process.env.SUPABASE_URL).replace(/\/$/, '');
    const serviceKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY);
    const { status } = await fetchJson(`${base}/auth/v1/health`, {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
    });
    if (status !== 200) return failed('supabase', status);
    return {
      connected: true,
      service: 'supabase',
      summary: { project: base.replace('https://', ''), auth: 'healthy' },
    };
  },
};

export function isConnectorName(v: unknown): v is ConnectorName {
  return typeof v === 'string' && (CONNECTOR_NAMES as string[]).includes(v);
}

export async function checkConnector(name: ConnectorName): Promise<ConnectorStatus> {
  try {
    return await CHECKS[name]();
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      return { connected: false, service: name, error: 'The service did not answer in time (8s).' };
    }
    return {
      connected: false,
      service: name,
      error: `Could not reach the service: ${err?.message || 'network error'}`,
    };
  }
}
