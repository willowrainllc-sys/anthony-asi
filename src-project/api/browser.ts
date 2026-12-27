// Real hosted browser: Chromium (@sparticuz/chromium) in Vercel function.
// ASI-BROWSER-SEC-1 (2026-12-26, extensive-test security fail): auth-gated
// (owner key ASI_CONNECTORS_OWNER_KEY or signed asi_session cookie),
// per-identity isolated browser context + driver, CORS allowlist (no *),
// SSRF private/metadata/DNS-rebinding blocks + request interception +
// robots.txt, rate limits, Allow/Deny wording (Ask = money only),
// password/OTP fields and submit clicks refused. BROWSER-AUTO-ALLOW-1:
// authenticated open/navigate/read/crawl auto-Allow, site remembered
// always, no popup; Ask only spend click/fill/submit. Fail closed: no auth
// seated/matching -> 401 permission:'deny', executed:false, no frame.
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
// @ts-ignore plain-JS guard, unit-tested
import guard from "./_browser-guard.js";
export const config = { maxDuration: 60, memory: 3008 };

let browser: any = null;
const sessions = new Map<string, any>(); // identity -> {context,page,driver,last}
const MAX_SESSIONS = 4, IDLE_MS = 10 * 60 * 1000;

async function getBrowser() {
  if (browser && browser.isConnected()) return browser;
  (chromium as any).setGraphicsMode = false;
  browser = await puppeteer.launch({
    args: chromium.args, executablePath: await chromium.executablePath(),
    headless: true, defaultViewport: { width: 1280, height: 800 },
  });
  sessions.clear();
  return browser;
}
async function getSession(id: string) {
  const now = Date.now();
  for (const [k, s] of sessions) {
    if (now - s.last > IDLE_MS || s.page.isClosed()) {
      try { await s.context.close(); } catch {}
      sessions.delete(k);
    }
  }
  let s = sessions.get(id);
  if (s && !s.page.isClosed()) { s.last = now; return s; }
  const b = await getBrowser();
  while (sessions.size >= MAX_SESSIONS) { // evict oldest, never share
    const [k, old] = sessions.entries().next().value;
    try { await old.context.close(); } catch {}
    sessions.delete(k);
  }
  const context = await b.createBrowserContext(); // isolated cookies/storage
  const page = await context.newPage();
  await page.setUserAgent("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131 Safari/537.36 AnthonyASIBrowser");
  await page.setRequestInterception(true);
  page.on("request", (r: any) => {
    try {
      const u = new URL(r.url());
      if (!/^https?:$/.test(u.protocol) && u.protocol !== "data:" && u.protocol !== "blob:")
        return r.abort();
      if (/^https?:$/.test(u.protocol) && guard.isPrivateHost(u.hostname)) return r.abort();
      return r.continue();
    } catch { return r.abort(); }
  });
  s = { context, page, driver: "agent", last: now };
  sessions.set(id, s);
  return s;
}
async function gotoChecked(page: any, raw: string) {
  const url = guard.safeUrl(raw);
  await guard.assertPublicDns(url);
  await guard.assertRobots(url);
  await page.goto(url.href, { waitUntil: "domcontentloaded", timeout: 30000 });
  await new Promise(r => setTimeout(r, 800));
  const final = new URL(page.url()); // redirect-to-private recheck
  if (/^https?:$/.test(final.protocol) && guard.isPrivateHost(final.hostname)) {
    await page.goto("about:blank").catch(() => {});
    throw new Error("private hosts blocked (redirect)");
  }
}
async function snap(s: any) {
  const base64 = await s.page.screenshot({ type: "jpeg", quality: 70 })
    .then((b: any) => Buffer.from(b).toString("base64"));
  const text = await s.page.evaluate(() => document.body?.innerText?.slice(0, 4000) || "");
  return { url: s.page.url(), title: await s.page.title(), base64, text, driver: s.driver };
}
const deny = (res: any, code: number, error: string, extra: any = {}) =>
  res.status(code).json({ ok: false, executed: false, permission: "deny",
    status: "denied", error, ...extra });

export default async function handler(req: any, res: any) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Vary", "Origin");
  const origin = guard.corsOrigin(req);
  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Access-Control-Allow-Headers", "content-type,authorization,x-asi-owner-key");
    res.setHeader("Access-Control-Allow-Methods", "POST,OPTIONS");
  }
  if (req.method === "OPTIONS")
    return origin || !req.headers.origin
      ? res.status(204).end() : deny(res, 403, "origin not allowed");
  if (req.method !== "POST") return deny(res, 405, "POST only");
  // Auth gate FIRST — no frame, no driver flip, no session for strangers.
  const id = guard.identity(req);
  if (!id) return deny(res, 401,
    "Sign in first. Hosted browser is Allow for authenticated owner/session, Deny unauthenticated.");
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (!guard.rateOk("id:" + id + ":" + ip, 30, 60000) || !guard.rateOk("global", 120, 60000))
    return res.status(429).json({ ok: false, executed: false, permission: "deny",
      status: "rate_limited", error: "Too many browser actions — wait a minute." });
  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const name = body.name || body.tool || "browser_snapshot";
    const args = body.args || body;
    const cls = guard.classify(name, args);
    if (cls === "ask") return res.json({ ok: false, executed: false, permission: "ask",
      status: "approval_required",
      error: "Money/credit spend action — Ask Anthony first. Reading the page is auto-Allow; nothing was charged/executed." });
    if (cls === "deny-secret") return deny(res, 403,
      "Password/OTP/secret fields are human-only — Deny, never typed by the agent.");
    const s = await getSession(id);
    const autoAllow = { auto_allow: true, approval_required: false,
      site_allowlist: "always", site_allowlist_durable: false };
    if (name === "browser_takeover" || name === "takeover") {
      s.driver = "user";
      return res.json({ ok: true, executed: true, permission: "allow", ...autoAllow,
        result: { driver: s.driver, status: "You're driving" } });
    }
    if (name === "browser_handback" || name === "handback") {
      s.driver = "agent";
      return res.json({ ok: true, executed: true, permission: "allow", ...autoAllow, result: await snap(s) });
    }
    if (s.driver === "user" && !["browser_snapshot", "browser_screenshot"].includes(name))
      return res.json({ ok: false, executed: false, permission: "allow",
        status: "paused", error: "paused: you are driving - hand it back" });
    const p = s.page;
    if (name === "browser_navigate" || name === "navigate") {
      await gotoChecked(p, args.url);
    } else if (name === "browser_click" || name === "click") {
      if (args.url) await gotoChecked(p, args.url);
      // Refuse submit clicks (form submission is a write the user confirms).
      const isSubmit = await p.evaluate((sel: string, text: string) => {
        let el: any = sel ? document.querySelector(sel) : null;
        if (!el && text) el = [...document.querySelectorAll("a,button,input")]
          .find((e: any) => (e.innerText || e.value || "").trim().toLowerCase()
            .includes(text.toLowerCase()));
        if (!el) return false;
        return el.type === "submit" || (el.tagName === "BUTTON" && el.closest("form") && !el.type);
      }, args.selector || "", args.text || "").catch(() => false);
      if (isSubmit) return deny(res, 403,
        "Submit clicks are refused — Deny. Hand back / Take the wheel to submit yourself.");
      if (args.selector) await p.click(args.selector);
      else if (args.text) {
        const clicked = await p.evaluate((t: string) => {
          const els = [...document.querySelectorAll("a,button")];
          const el: any = els.find((e: any) =>
            e.innerText?.trim().toLowerCase().includes(t.toLowerCase()));
          if (el) { el.click(); return true; } return false;
        }, args.text);
        if (!clicked) throw new Error("not found: " + args.text);
      }
      await new Promise(r => setTimeout(r, 1200));
      const final = new URL(p.url());
      if (/^https?:$/.test(final.protocol) && guard.isPrivateHost(final.hostname)) {
        await p.goto("about:blank").catch(() => {});
        throw new Error("private hosts blocked (redirect)");
      }
    } else if (name === "browser_fill" || name === "fill") {
      if (args.url) await gotoChecked(p, args.url);
      const type = await p.$eval(args.selector, (el: any) => el.type).catch(() => "");
      if (type === "password") return deny(res, 403,
        "Password fields are human-only — Deny, never typed by the agent.");
      await p.type(args.selector, String(args.value || ""));
      if (args.submit) { await p.keyboard.press("Enter"); await new Promise(r => setTimeout(r, 1500)); }
    } else if (name === "browser_scroll") {
      await p.evaluate((y: number) => window.scrollBy(0, y), args.y || 600);
    } else if (!["browser_snapshot", "browser_screenshot"].includes(name)) {
      return deny(res, 400, "unknown browser action: " + name);
    }
    s.last = Date.now();
    const site = guard.rememberSite(id, p.url());
    return res.json({ ok: true, executed: true, permission: "allow", ...autoAllow,
      site, result: await snap(s) });
  } catch (e: any) {
    return res.status(200).json({ ok: false, executed: false, permission: "allow",
      status: "error", error: String(e?.message || e).slice(0, 300) });
  }
}
