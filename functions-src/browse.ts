// Netlify Function: POST /api/browse — Scraper v2.
//
// Returns the structured page object the in-app Browser screen renders:
// metadata + Open Graph, readable text (~30k chars, smart-truncated), a
// tappable link list, images, a best-effort price, and a framing verdict
// (whether the page may be embedded in an iframe or must use the Reader).
// All fetching goes through browse-core's SSRF-guarded fetcher. The older
// /api/fetch-url endpoint is unchanged and remains the chat link-reader.
import { jsonResponse, corsPreflightResponse } from './lib';
import { browseUrl, parseTargetUrl, BlockedError, FetchError } from './browse-core';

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

  try {
    const target = parseTargetUrl(rawUrl);
    const result = await browseUrl(target);
    if (!result.text && !result.title) {
      return jsonResponse(
        { error: 'No readable content was found on that page', url: result.url, title: result.title },
        422
      );
    }
    return jsonResponse(result);
  } catch (err: any) {
    if (err instanceof BlockedError) {
      return jsonResponse({ error: `Blocked: ${err.message}` }, 403);
    }
    if (err instanceof FetchError) {
      return jsonResponse({ error: err.message }, err.status);
    }
    console.warn('browse unexpected error:', err?.message || err);
    return jsonResponse({ error: 'Failed to read that page' }, 502);
  }
};
