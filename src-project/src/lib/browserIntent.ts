/**
 * browserIntent — the client-side chat→action matcher for the
 * Obsidian Browser window (Amendment 3, Oct 25 2026).
 *
 * ROOT CAUSE of the dead "pull up the browser window" ask: the only
 * road from chat to the browser used to be a server SSE action frame
 * (open_browser). When the model answered in words instead of
 * emitting the frame, the ask died as talk — and when the frame DID
 * fire, the app hard-switched away from the chat to the full Browser
 * screen, so the user never saw a window IN the chat at all.
 *
 * The fix lives here: plain window asks are matched on the client,
 * before the message ever reaches the model, and answered with the
 * in-chat window card (Message.windowCard). Content asks about a
 * page ("open X and summarize it") are NOT intercepted — they flow
 * to the model as before, and the server's action frame now also
 * lands as a card in the stream (App.tsx), never a view yank.
 */

export interface BrowserWindowAsk {
  /** Page to show in the window; absent = the browser start page. */
  url?: string;
}

const KNOWN_SITES: [RegExp, string][] = [
  [/crazy ?town/i, 'https://crazytownclothing.com'],
  [/obsidian/i, 'https://obsidian.city'],
  [/anthony ?asi/i, 'https://anthonyasi.com'],
  [/flik/i, 'https://flikmobile.com'],
  [/town ?360/i, 'https://town360.app'],
  [/example/i, 'https://example.com'],
];

export function matchBrowserWindowAsk(raw: string): BrowserWindowAsk | null {
  const text = raw.trim();
  if (!text) return null;
  const lower = text.toLowerCase();

  // A question or a content ask about a page is conversation, not a
  // window action — the model (and its action frame) handles those.
  if (
    /\b(summarize|summary|tell me|read|explain|review|what'?s on|what is on)\b/.test(lower)
  ) {
    return null;
  }

  const explicitUrl = text.match(/https?:\/\/[^\s)]+/i)?.[0];

  // "pull up / open / show / bring up / launch … browser (window)"
  const wantsWindow =
    /\b(pull up|open|show|bring up|launch|pop up|start)\b[^.?!]{0,40}\bbrowser\b/.test(lower) ||
    /\bbrowser window\b/.test(lower) ||
    /\b(open|show|pull up)\b[^.?!]{0,30}\bwindow\b/.test(lower);

  if (wantsWindow) {
    for (const [re, url] of KNOWN_SITES) {
      if (re.test(text)) return { url };
    }
    if (explicitUrl) return { url: explicitUrl };
    return {};
  }

  // "open <site>" — an explicit URL or a bare domain after an opener.
  if (/^(open|pull up|show|go to|visit|launch)\b/.test(lower)) {
    if (explicitUrl) return { url: explicitUrl };
    const domain = text.match(
      /\b(?:open|go to|visit|pull up|show|launch)\s+(?:the\s+)?([a-z0-9-]+\.(?:com|net|org|io|app|city|live|co|ai|store|shop))\b/i,
    );
    if (domain) return { url: `https://${domain[1]}` };
    for (const [re, url] of KNOWN_SITES) {
      if (re.test(text)) return { url };
    }
  }

  return null;
}
