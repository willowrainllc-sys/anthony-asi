// Real hosted browser: Chromium (@sparticuz/chromium) in Vercel function.
// Warm instance keeps one page/session; navigate returns screenshot too.
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
export const config = { maxDuration: 60, memory: 3008 };
let browser: any = null, page: any = null, driver = "agent";
const BLOCK = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.|\[::1\])/i;
function safeUrl(u: string) {
  const url = new URL(u);
  if (!/^https?:$/.test(url.protocol) || BLOCK.test(url.hostname)) throw new Error("blocked url");
  return url.href;
}
async function getPage() {
  if (browser && page && !page.isClosed()) return page;
  (chromium as any).setGraphicsMode = false;
  browser = await puppeteer.launch({
    args: chromium.args, executablePath: await chromium.executablePath(),
    headless: true, defaultViewport: { width: 1280, height: 800 },
  });
  page = await browser.newPage();
  await page.setUserAgent("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131 Safari/537.36 AnthonyASI-Browser");
  return page;
}
async function snap(p: any) {
  const base64 = await p.screenshot({ type: "jpeg", quality: 72 }).then((b: any) => Buffer.from(b).toString("base64"));
  const text = await p.evaluate(() => document.body?.innerText?.slice(0, 4000) || "");
  return { url: p.url(), title: await p.title(), base64, text, driver, width: 1280, height: 800, format: "jpeg" };
}
export default async function handler(req: any, res: any) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "content-type,authorization");
  if (req.method === "OPTIONS") return res.status(200).json({ ok: true });
  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const name = body.name || body.tool || "browser_snapshot";
    const args = body.args || body;
    if (name === "browser_takeover" || name === "takeover") { driver = "user"; return res.json({ ok: true, result: { driver, status: "You're driving" } }); }
    if (name === "browser_handback" || name === "handback") { driver = "agent"; const p = await getPage(); return res.json({ ok: true, result: await snap(p) }); }
    if (driver === "user" && args.actor !== "user" && !["browser_snapshot","browser_screenshot"].includes(name))
      return res.json({ ok: false, error: "paused: you are driving - hand it back" });
    const p = await getPage();
    if (name === "browser_navigate" || name === "navigate") {
      await p.goto(safeUrl(args.url), { waitUntil: "domcontentloaded", timeout: 30000 });
      await new Promise(r => setTimeout(r, 800));
    } else if (name === "browser_click" || name === "click") {
      if (args.url) await p.goto(safeUrl(args.url), { waitUntil: "domcontentloaded", timeout: 30000 });
      if (typeof args.x === "number" && typeof args.y === "number") { await p.mouse.click(args.x, args.y); }
      const sel = args.selector;
      if (sel) await p.click(sel); else if (args.text) {
        const clicked = await p.evaluate((t: string) => {
          const els = [...document.querySelectorAll("a,button")];
          const el: any = els.find((e: any) => e.innerText?.trim().toLowerCase().includes(t.toLowerCase()));
          if (el) { el.click(); return true; } return false;
        }, args.text);
        if (!clicked) throw new Error("not found: " + args.text);
      }
      await new Promise(r => setTimeout(r, 1200));
    } else if (name === "browser_fill" || name === "fill") {
      if (args.url) await p.goto(safeUrl(args.url), { waitUntil: "domcontentloaded", timeout: 30000 });
      const type = await p.$eval(args.selector, (el: any) => el.type).catch(() => "");
      if (type === "password") throw new Error("password fields refused");
      await p.type(args.selector, String(args.value || ""));
      if (args.submit) { await p.keyboard.press("Enter"); await new Promise(r => setTimeout(r, 1500)); }
    } else if (name === "browser_scroll") {
      await p.evaluate((y: number) => window.scrollBy(0, y), args.dy ?? args.y ?? 600);
      await new Promise(r => setTimeout(r, 350));
    } else if (name === "browser_type" || name === "type") {
      const t = await p.evaluate(() => (document.activeElement as any)?.type || "");
      if (t === "password") throw new Error("password fields refused");
      await p.keyboard.type(String(args.text || ""), { delay: 12 });
      await new Promise(r => setTimeout(r, 350));
    } else if (name === "browser_press" || name === "press") {
      await p.keyboard.press(String(args.key || "Enter"));
      await new Promise(r => setTimeout(r, 500));
    }
    return res.json({ ok: true, result: await snap(p) });
  } catch (e: any) {
    return res.status(200).json({ ok: false, error: String(e?.message || e).slice(0, 300) });
  }
}
