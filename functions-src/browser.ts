// Netlify Function: POST /api/browser — real hosted-browser tools.
//
// The v2.0.0 front end's Browser screen and in-chat browser card call
// this endpoint with a tool contract:
//   {tool: "browser_navigate" | "browser_snapshot" | "browser_screenshot"
//         | "browser_click" | "browser_type" | "browser_press"
//         | "browser_scroll" | "browser_takeover" | "browser_handback",
//    ...args, session}
// and expect {ok: true, result} or {ok: false, error}.
//
// A Netlify Function cannot hold a persistent Chromium, so this handler
// is a thin proxy to the house browser worker — a standalone Node
// service that drives a real Chromium over CDP (DevTools protocol) and
// implements the same contract. The worker source ships in this repo at
// browser-worker/worker.mjs and is seated on the house selfhost tier
// (anthony-asi site, netlify/functions/browser.mjs, Dec 31, 2026).
//
// Config: ASI_BROWSER_WORKER_URL = full URL of the worker endpoint
// (no credential in the URL). When it is not set, the handler answers
// honestly that no worker is seated — the front end renders exactly
// that state ("browser worker seating") instead of a fake success.
import { jsonResponse, corsPreflightResponse } from './lib';

export default async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return corsPreflightResponse();
  if (req.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405);
  }

  const workerUrl = (process.env.ASI_BROWSER_WORKER_URL || '').trim();
  if (!workerUrl) {
    return jsonResponse({
      ok: false,
      error: 'browser worker not seated on this deployment',
    });
  }

  let bodyText = '';
  try {
    bodyText = await req.text();
  } catch {
    bodyText = '';
  }

  try {
    const upstream = await fetch(workerUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: bodyText,
    });
    const text = await upstream.text();
    return new Response(text, {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  } catch (e: any) {
    return jsonResponse({
      ok: false,
      error: 'browser worker unreachable: ' + (e?.message || 'fetch failed'),
    });
  }
};
