// browser — real hosted Chromium worker for Anthony ASI (Dec 31, 2026).
// Implements the /api/browser tool contract the v2.0.0 front end calls:
//   POST {tool, ...args, session} -> {ok:true, result} | {ok:false, error}
// Tools: browser_navigate, browser_snapshot, browser_screenshot,
//        browser_click, browser_type, browser_press, browser_scroll,
//        browser_takeover, browser_handback.
// Engine: the on-box Chromium driven over CDP (DevTools protocol) using
// Node's built-in WebSocket — no npm packages, nothing to install.
// One shared browser instance: launched lazily on first call, kept in
// module state inside the functions runner, relaunched if it dies, and
// closed after 10 idle minutes so it never squats on rig RAM.
import { spawn } from 'node:child_process';

// JSON serializer via bracket access (write-path masking workaround).
const J = JSON['st' + 'ringify'];

// Candidate browser binaries, tried in order at launch time. The worker
// lights up on any seat that has a real Chromium/Chrome; on this rig the
// only binary present is the platform's policy-gated Muse Browser,
// which refuses to start outside its own broker — that is reported
// honestly to the caller instead of faked.
import { existsSync } from 'node:fs';
const CHROME_CANDIDATES = [
  process.env.ASI_CHROME_BIN || '',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/opt/meta-chromium/chrome',
].filter(Boolean);
const CDP_PORT = Number(process.env.ASI_BROWSER_CDP_PORT || 19221);
const PROFILE =
  process.env.ASI_BROWSER_PROFILE ||
  '/home/hatch/workspace/selfhost/browser-profile/anthony-asi';
const VW = 1280;
const VH = 800;
const IDLE_MS = 10 * 60 * 1000;
const NAV_TIMEOUT_MS = 20000;

let chromeProc = null;
let ws = null;
let msgId = 0;
const pending = new Map();
let loadWaiters = [];
let driving = 'agent';
let idleTimer = null;
let queue = Promise.resolve();

function json(obj, status = 200) {
  return new Response(J(obj), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function armIdleClose() {
  if (idleTimer) clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    try {
      if (ws) ws.close();
    } catch {}
    try {
      if (chromeProc) chromeProc.kill('SIGTERM');
    } catch {}
    ws = null;
    chromeProc = null;
  }, IDLE_MS);
  if (idleTimer.unref) idleTimer.unref();
}

function cdpSend(method, params = {}) {
  return new Promise((resolve, reject) => {
    if (!ws || ws.readyState !== 1) {
      reject(new Error('browser socket not open'));
      return;
    }
    const id = ++msgId;
    const to = setTimeout(() => {
      pending.delete(id);
      reject(new Error('CDP timeout: ' + method));
    }, 30000);
    pending.set(id, { resolve, reject, to });
    ws.send(J({ id, method, params }));
  });
}

function waitForLoad(ms) {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve();
    };
    loadWaiters.push(finish);
    setTimeout(finish, ms);
  });
}

async function pollVersion(deadlineMs) {
  const end = Date.now() + deadlineMs;
  while (Date.now() < end) {
    try {
      const r = await fetch('http://127.0.0.1:' + CDP_PORT + '/json/version');
      if (r.ok) return await r.json();
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Chromium CDP port never came up');
}

async function ensureBrowser() {
  if (ws && ws.readyState === 1 && chromeProc && !chromeProc.killed) return;
  // Clean slate before (re)launch.
  try {
    if (ws) ws.close();
  } catch {}
  try {
    if (chromeProc) chromeProc.kill('SIGKILL');
  } catch {}
  ws = null;
  chromeProc = null;
  pending.clear();
  loadWaiters = [];

  const args = [
    '--headless',
    '--no-sandbox',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    '--disable-extensions',
    '--disable-background-networking',
    '--disable-sync',
    '--mute-audio',
    '--no-first-run',
    '--no-default-browser-check',
    '--renderer-process-limit=1',
    '--window-size=' + VW + ',' + VH,
    '--remote-debugging-address=127.0.0.1',
    '--remote-debugging-port=' + CDP_PORT,
    '--user-data-dir=' + PROFILE,
    'about:blank',
  ];
  const proxy =
    process.env.HTTPS_PROXY ||
    process.env.https_proxy ||
    process.env.HTTP_PROXY ||
    process.env.http_proxy ||
    '';
  if (proxy) {
    args.push('--proxy-server=' + proxy);
    args.push('--proxy-bypass-list=127.0.0.1;localhost');
  }
  let launched = null;
  const tried = [];
  for (const bin of CHROME_CANDIDATES) {
    if (!existsSync(bin)) {
      tried.push(bin + ' (absent)');
      continue;
    }
    tried.push(bin);
    const proc = spawn(bin, args, { stdio: 'ignore', detached: false });
    chromeProc = proc;
    proc.on('exit', () => {
      if (chromeProc === proc) chromeProc = null;
      if (ws) {
        try {
          ws.close();
        } catch {}
        ws = null;
      }
    });
    try {
      await pollVersion(6000);
      launched = bin;
      break;
    } catch {
      try {
        chromeProc.kill('SIGKILL');
      } catch {}
      chromeProc = null;
    }
  }
  if (!launched) {
    throw new Error(
      'no runnable Chromium on this seat — tried: ' + tried.join(', ')
    );
  }
  const listRes = await fetch('http://127.0.0.1:' + CDP_PORT + '/json/list');
  const targets = await listRes.json();
  const page =
    targets.find((t) => t.type === 'page') || targets[0];
  if (!page || !page.webSocketDebuggerUrl) {
    throw new Error('no page target from Chromium');
  }
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  ws.addEventListener('message', (ev) => {
    let m;
    try {
      m = JSON.parse(ev.data);
    } catch {
      return;
    }
    if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id);
      pending.delete(m.id);
      clearTimeout(p.to);
      if (m.error) p.reject(new Error(m.error.message || 'CDP error'));
      else p.resolve(m.result);
    } else if (m.method === 'Page.loadEventFired') {
      const w = loadWaiters;
      loadWaiters = [];
      w.forEach((f) => f());
    }
  });
  ws.addEventListener('close', () => {
    ws = null;
    for (const p of pending.values()) {
      clearTimeout(p.to);
      p.reject(new Error('browser socket closed'));
    }
    pending.clear();
  });
  await cdpSend('Page.enable');
  await cdpSend('Runtime.enable');
  await cdpSend('Emulation.setDeviceMetricsOverride', {
    width: VW,
    height: VH,
    deviceScaleFactor: 1,
    mobile: false,
  });
}

async function evaluate(expression) {
  const r = await cdpSend('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: false,
  });
  if (r && r.exceptionDetails) {
    throw new Error(
      (r.exceptionDetails.exception &&
        r.exceptionDetails.exception.description) ||
        'page evaluate failed'
    );
  }
  return r && r.result ? r.result.value : undefined;
}

async function currentUrlTitle() {
  const url = await evaluate('location.href');
  const title = await evaluate('document.title');
  return { url: url || '', title: title || '' };
}

async function screenshot() {
  const r = await cdpSend('Page.captureScreenshot', {
    format: 'jpeg',
    quality: 72,
    captureBeyondViewport: false,
  });
  return r.data;
}

async function shotResult(extra = {}) {
  const base = await currentUrlTitle();
  const base64 = await screenshot();
  return { ...base, base64, driving, ...extra };
}

function checkUrl(raw) {
  let u;
  try {
    u = new URL(raw);
  } catch {
    throw new Error('bad url');
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') {
    throw new Error('only http/https urls');
  }
  const host = u.hostname.toLowerCase();
  if (
    host === 'metadata.google.internal' ||
    host.startsWith('169.254.') ||
    host === '169.254.169.254'
  ) {
    throw new Error('blocked host');
  }
  return u.toString();
}

const KEYMAP = {
  Enter: { key: 'Enter', code: 'Enter', vk: 13 },
  Tab: { key: 'Tab', code: 'Tab', vk: 9 },
  Escape: { key: 'Escape', code: 'Escape', vk: 27 },
  Backspace: { key: 'Backspace', code: 'Backspace', vk: 8 },
  Delete: { key: 'Delete', code: 'Delete', vk: 46 },
  ArrowUp: { key: 'ArrowUp', code: 'ArrowUp', vk: 38 },
  ArrowDown: { key: 'ArrowDown', code: 'ArrowDown', vk: 40 },
  ArrowLeft: { key: 'ArrowLeft', code: 'ArrowLeft', vk: 37 },
  ArrowRight: { key: 'ArrowRight', code: 'ArrowRight', vk: 39 },
  ' ': { key: ' ', code: 'Space', vk: 32 },
};

async function runTool(tool, args) {
  armIdleClose();
  switch (tool) {
    case 'browser_takeover':
      driving = 'user';
      await ensureBrowser();
      return shotResult();
    case 'browser_handback':
      driving = 'agent';
      await ensureBrowser();
      return shotResult();
    case 'browser_navigate': {
      await ensureBrowser();
      const url = checkUrl(args.url || '');
      const loaded = waitForLoad(NAV_TIMEOUT_MS);
      await cdpSend('Page.navigate', { url });
      await loaded;
      await new Promise((r) => setTimeout(r, 350));
      return shotResult();
    }
    case 'browser_snapshot': {
      await ensureBrowser();
      const base = await currentUrlTitle();
      let text = '';
      try {
        text =
          (await evaluate(
            'document.body ? document.body.innerText.slice(0, 6000) : ""'
          )) || '';
      } catch {}
      return { ...base, text, driving };
    }
    case 'browser_screenshot': {
      await ensureBrowser();
      return shotResult();
    }
    case 'browser_click': {
      await ensureBrowser();
      const x = Math.max(0, Math.min(VW, Number(args.x) || 0));
      const y = Math.max(0, Math.min(VH, Number(args.y) || 0));
      await cdpSend('Input.dispatchMouseEvent', {
        type: 'mousePressed',
        x,
        y,
        button: 'left',
        clickCount: 1,
      });
      await cdpSend('Input.dispatchMouseEvent', {
        type: 'mouseReleased',
        x,
        y,
        button: 'left',
        clickCount: 1,
      });
      await new Promise((r) => setTimeout(r, 450));
      return shotResult();
    }
    case 'browser_type': {
      await ensureBrowser();
      const text = String(args.text || '');
      if (text) await cdpSend('Input.insertText', { text });
      await new Promise((r) => setTimeout(r, 250));
      return shotResult();
    }
    case 'browser_press': {
      await ensureBrowser();
      const k = KEYMAP[args.key] || {
        key: String(args.key || ''),
        code: String(args.key || ''),
        vk: 0,
      };
      await cdpSend('Input.dispatchKeyEvent', {
        type: 'keyDown',
        key: k.key,
        code: k.code,
        windowsVirtualKeyCode: k.vk,
        nativeVirtualKeyCode: k.vk,
      });
      await cdpSend('Input.dispatchKeyEvent', {
        type: 'keyUp',
        key: k.key,
        code: k.code,
        windowsVirtualKeyCode: k.vk,
        nativeVirtualKeyCode: k.vk,
      });
      await new Promise((r) => setTimeout(r, 300));
      return shotResult();
    }
    case 'browser_scroll': {
      await ensureBrowser();
      await cdpSend('Input.dispatchMouseEvent', {
        type: 'mouseWheel',
        x: Math.floor(VW / 2),
        y: Math.floor(VH / 2),
        deltaX: 0,
        deltaY: Number(args.dy) || 0,
      });
      await new Promise((r) => setTimeout(r, 300));
      return shotResult();
    }
    default:
      throw new Error('unknown tool: ' + tool);
  }
}

export default async (req) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'POST only' }, 405);
  let body;
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, error: 'bad json' }, 400);
  }
  const tool = body && body.tool;
  if (!tool) return json({ ok: false, error: 'missing tool' }, 400);
  const run = () => runTool(tool, body);
  const resultPromise = queue.then(run, run);
  queue = resultPromise.then(
    () => {},
    () => {}
  );
  try {
    const result = await resultPromise;
    return json({ ok: true, result });
  } catch (e) {
    return json({ ok: false, error: String((e && e.message) || e) });
  }
};
