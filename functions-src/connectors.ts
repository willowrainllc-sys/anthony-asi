// Netlify Function: GET /api/connectors/:name — connector read/status proxy.
//
// netlify.toml rewrites /api/connectors/<name> to this function with
// ?service=<name>. Also accepts ?service= / a POST body {service} directly.
// Always answers HTTP 200: a connector that is not set up yet is a normal
// state ("Owner setup needed"), not a server error.
import { jsonResponse, corsPreflightResponse } from './lib';
import { checkConnector, isConnectorName, CONNECTOR_NAMES } from './connectors-core';

export default async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return corsPreflightResponse();
  if (req.method !== 'GET' && req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  let service: unknown = new URL(req.url).searchParams.get('service') || undefined;
  if (!service && req.method === 'POST') {
    try {
      const body = await req.json();
      service = body?.service;
    } catch {
      service = undefined;
    }
  }

  if (service === 'all') {
    const results = await Promise.all(CONNECTOR_NAMES.map((n) => checkConnector(n)));
    return jsonResponse({ ok: true, connectors: results });
  }

  if (!isConnectorName(service)) {
    return jsonResponse(
      { error: `Unknown connector. Known: ${CONNECTOR_NAMES.join(', ')}, or "all"` },
      400
    );
  }

  const status = await checkConnector(service);
  return jsonResponse({ ok: true, ...status });
};
