// Connector health checks for Anthony Asi — wiring branch feat/connector-wiring.
//
// What this probes, honestly:
//  - KEYLESS public lanes get a real read (Kraken public ticker; AntCoin's
//    GeckoTerminal lane). A 200 here proves the lane answers, nothing more.
//  - HOSTED MCP lanes get a JSON-RPC `initialize` ping (Instaport). A
//    response proves the endpoint is up; it does NOT prove app-side auth —
//    the app-backend auth arrangement for Instaport is an open item
//    (see ~/workspace/launch-ops/instaport-wiring/WIRING-SPEC.md §4).
//  - API-KEY lanes are reported as env-presence ONLY (configured boolean +
//    env NAMES). Values are never read into a response, a file, or a log.
//    Presence is not proof: proof stays with the Dec 26, 2026 duplication
//    run's app-side reads (STATUS.md) until a per-lane proof call is run
//    from this app.
//  - LOCAL MCP lanes (house-properties, literature, mesh) and the hosted
//    AgentPit MCP are probed from the house seat, not from this app's
//    runtime — they are reported as NOT-PROBED-HERE, never as up or down.
//
// House law: a 429 from any provider is a hard stop for that provider —
// this module makes one attempt per lane and reports what it got.

import { HOUSE_CONNECTORS, type HouseConnector } from './connectors-registry';

export interface LaneHealth {
  id: string;
  state: HouseConnector['state'];
  probed: 'keyless-read' | 'mcp-ping' | 'env-presence' | 'not-probed-here';
  up: boolean | null; // null = not probed from this runtime
  detail?: string;
  missing?: string[]; // env NAMES only
}

const TIMEOUT_MS = 8_000;

async function probe(url: string, init?: RequestInit): Promise<{ status: number; ok: boolean }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    return { status: res.status, ok: res.ok };
  } finally {
    clearTimeout(timer);
  }
}

const KEYLESS_PROBES: Record<string, () => Promise<{ status: number; ok: boolean }>> = {
  kraken: () => probe('https://api.kraken.com/0/public/Ticker?pair=XBTUSD'),
  antcoin: () =>
    probe('https://api.geckoterminal.com/api/v2/networks/robinhood/tokens/multi/0x0000000000000000000000000000000000000000')
      .catch(() => ({ status: 0, ok: false })),
};

const MCP_PINGS: Record<string, string> = {
  instaport: 'https://mcp.instaport.ai/mcp',
};

async function checkOne(c: HouseConnector): Promise<LaneHealth> {
  if (KEYLESS_PROBES[c.id]) {
    try {
      const r = await KEYLESS_PROBES[c.id]();
      return { id: c.id, state: c.state, probed: 'keyless-read', up: r.ok, detail: `HTTP ${r.status}` };
    } catch (e) {
      return { id: c.id, state: c.state, probed: 'keyless-read', up: false, detail: String((e as Error)?.name || e) };
    }
  }
  if (MCP_PINGS[c.id]) {
    try {
      const r = await probe(MCP_PINGS[c.id], {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'anthony-asi-health', version: '0.1.0' } } }),
      });
      // Any HTTP answer (even 400/401) proves the endpoint is reachable;
      // auth state for app-backend use is a separate, still-open item.
      return { id: c.id, state: c.state, probed: 'mcp-ping', up: r.status > 0, detail: `HTTP ${r.status} (reachability only — app-side auth not proven)` };
    } catch (e) {
      return { id: c.id, state: c.state, probed: 'mcp-ping', up: false, detail: String((e as Error)?.name || e) };
    }
  }
  if (c.route === 'local-mcp' || c.id === 'agentpit') {
    return { id: c.id, state: c.state, probed: 'not-probed-here', up: null, detail: 'MCP lane probed from the house seat, not from this app runtime.' };
  }
  if (c.envNames.length) {
    const missing = c.envNames.filter((n) => !process.env[n]);
    return {
      id: c.id,
      state: c.state,
      probed: 'env-presence',
      up: null,
      missing,
      detail: missing.length ? 'env names not present in this runtime' : 'env names present (presence is not a proof call)',
    };
  }
  return { id: c.id, state: c.state, probed: 'not-probed-here', up: null };
}

export async function connectorHealth(): Promise<{ ok: true; connectors: LaneHealth[] }> {
  const connectors = await Promise.all(HOUSE_CONNECTORS.map(checkOne));
  return { ok: true, connectors };
}

export default async (req: Request): Promise<Response> => {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'content-type': 'application/json' },
    });
  }
  const health = await connectorHealth();
  return new Response(JSON.stringify(health), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
};
