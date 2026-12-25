import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleHelp,
  Clock,
  ExternalLink,
  Globe,
  House,
  Image as ImageIcon,
  KeyRound,
  Link2,
  Loader2,
  Lock,
  MessageSquareText,
  MonitorSmartphone,
  Plug,
  RefreshCw,
  RotateCw,
  ShieldCheck,
  TriangleAlert,
  XCircle,
} from 'lucide-react';
import { TopBar } from './TopBar';
import AresVisual, { type AresState } from './AresVisual';
import TakeoverFrame, {
  type TakeoverDriver,
  type TakeoverZoom,
} from './TakeoverFrame';
import { botForHost } from '../lib/bots';
import { reflowParagraphs } from '../lib/reflow';
import ComputerGuide from './ComputerGuide';
import {
  AgentTask,
  BrowseData,
  ConnectorStatus,
  MuseBridgeItem,
  connectMuseNetwork,
  createAgentTask,
  createMuseBridgeItem,
  decideMuseBridgeItem,
  fetchBrowse,
  fetchConnector,
  listAgentTasks,
  listMuseBridgeItems,
} from '../lib/api';

/*
 * Agent runtime screens (Oct 23, 2026 — owner order: "my app needs its own
 * screen to pull up browsers and scrape… all the connectors… its own
 * computer"). Three surfaces over the serverless agent core:
 *   Browser    — an in-app browser: iframe when the site allows framing,
 *                Reader view (from /api/browse) when it doesn't.
 *   Connectors — live read/status of the owner's business stack.
 *   Computer   — the app's task queue: watch the computer work, queue jobs.
 */

interface ShellProps {
  onOpenSidebar: () => void;
  modelShort: string;
  usageUsed: number;
  isPro: boolean;
  onTogglePro: () => void;
  initial: string;
  onAvatarClick: () => void;
}

const Shell: React.FC<ShellProps & { testid: string; wide?: boolean; children: React.ReactNode }> = ({
  testid,
  wide,
  children,
  ...bar
}) => (
  <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0" data-testid={testid}>
    <TopBar {...bar} />
    <div className="flex-1 overflow-y-auto relative">
      <div className="home-backdrop" aria-hidden="true" />
      <div className={`relative ${wide ? 'max-w-[1080px]' : 'max-w-[760px]'} mx-auto px-5 py-6 pb-12 w-full`}>
        {children}
      </div>
    </div>
  </div>
);

const ScreenBadge: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span
    className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-[0.1em] uppercase text-[#93C5FD] px-3 py-1.5 rounded-full"
    style={{ background: 'rgba(37,99,235,.14)', border: '1px solid rgba(59,130,246,.45)' }}
  >
    {children}
  </span>
);

const ScreenTitle: React.FC<{ title: string; blurb: string }> = ({ title, blurb }) => (
  <>
    <h1 className="text-white text-[26px] font-extrabold mt-4 leading-tight">{title}</h1>
    <p className="text-[#94A3B8] text-[14px] leading-relaxed mt-1.5">{blurb}</p>
  </>
);

/* ================================ BROWSER ================================ */

const normalizeUrl = (raw: string): string => {
  const t = raw.trim();
  if (!t) return '';
  if (/^https?:\/\//i.test(t)) return t;
  if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(t)) return `https://${t}`;
  return `https://duckduckgo.com/html/?q=${encodeURIComponent(t)}`;
};

export const BrowserScreen: React.FC<
  ShellProps & {
    onAskAboutPage: (url: string) => void;
    // Chat-driven navigation (round-2): App sets this when the
    // assistant opens a page/search from chat; the screen loads it.
    openRequest?: { url?: string; nonce: number } | null;
    // Takeover hand-back: the frame's "I'm done" returns to chat.
    onHandBack: () => void;
  }
> = ({ onAskAboutPage, openRequest, onHandBack, ...bar }) => {
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [hIndex, setHIndex] = useState(-1);
  const [data, setData] = useState<BrowseData | null>(null);
  const [mode, setMode] = useState<'frame' | 'reader'>('reader');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastAttempt, setLastAttempt] = useState<string | null>(null);
  const [showAllText, setShowAllText] = useState(false);
  // Takeover frame state: who is driving this session (the bot when
  // chat opened the page; you the moment you navigate yourself) and
  // the viewport zoom (fit-to-width vs deliberate zoom + pan).
  const [driver, setDriver] = useState<TakeoverDriver>('you');
  const [zoom, setZoom] = useState<TakeoverZoom>('fit');
  const seq = useRef(0);

  const load = useCallback(async (url: string, push: boolean) => {
    const my = ++seq.current;
    setLoading(true);
    setError(null);
    setLastAttempt(url);
    setShowAllText(false);
    setZoom('fit');
    try {
      const d = await fetchBrowse(url);
      if (seq.current !== my) return;
      setData(d);
      // PROOF F13: the address bar always shows the page you're
      // actually on — including after redirects land elsewhere.
      setInput(d.url);
      setMode(d.framing === 'allowed' ? 'frame' : 'reader');
      if (push) {
        setHistory((h) => {
          const base = h.slice(0, hIndex + 1);
          const next = [...base, d.url];
          setHIndex(next.length - 1);
          return next;
        });
      }
    } catch (e: any) {
      if (seq.current !== my) return;
      setError(e?.message || 'Could not open that page.');
      setData(null);
    } finally {
      if (seq.current === my) setLoading(false);
    }
  }, [hIndex]);

  const go = (raw: string) => {
    const url = normalizeUrl(raw);
    if (url) {
      setDriver('you');
      load(url, true);
    }
  };

  // Chat asked us to open something: load the requested page (a bare
  // open just lands on this screen's start state). Keyed on the nonce
  // so asking for the same page twice reloads it; `load` is
  // intentionally not a dep — its seq guard already arbitrates
  // overlapping loads.
  useEffect(() => {
    if (!openRequest) return;
    if (openRequest.url) {
      // The assistant opened this session — the bot is driving until
      // the user takes the wheel (amendment: the frame says so).
      setDriver('bot');
      setInput(openRequest.url);
      load(openRequest.url, true);
    } else {
      // A bare re-tap of the Browser nav while already here (PROOF
      // F12): App sends a url-less request — land on the start page.
      goHome();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openRequest]);

  const step = (delta: number) => {
    const next = hIndex + delta;
    if (next < 0 || next >= history.length) return;
    setDriver('you');
    setHIndex(next);
    // PROOF F13: sync the address bar with the history step BEFORE the
    // load resolves (load() re-syncs to the final URL on success).
    setInput(history[next]);
    load(history[next], false);
  };

  // PROOF F12: back to the start shortcuts without a full reload —
  // tapping "Browser" again (or this Home button) resets the screen.
  const goHome = useCallback(() => {
    seq.current += 1;
    setData(null);
    setHistory([]);
    setHIndex(-1);
    setInput('');
    setError(null);
    setLastAttempt(null);
    setLoading(false);
    setMode('reader');
    setShowAllText(false);
    setDriver('you');
  }, []);

  const hero = data?.og?.['og:image'] || data?.images?.[0];
  const visibleText = data ? (showAllText ? data.text : data.text.slice(0, 6000)) : '';
  // Takeover frame labels, from the page actually on screen.
  const pageHost = (() => {
    try {
      return data ? new URL(data.url).hostname.replace(/^www\./, '') : '';
    } catch {
      return '';
    }
  })();
  const pageKind: 'page' | 'signin' =
    data && /log[-_]?in|sign[-_]?in|auth|oauth|sso/i.test(data.url) ? 'signin' : 'page';

  return (
    <Shell testid="browser-screen" wide {...bar}>
      {/* Content-first header (Amendment 3): one line — the surface
          is the Obsidian Browser, unlocked build. The page itself
          starts in the first viewport; no title block, no explainer. */}
      <div className="flex items-center gap-2 flex-wrap">
        <Globe size={16} className="text-[#93C5FD] shrink-0" />
        <h1 className="text-white text-[17px] font-extrabold leading-none">Obsidian Browser</h1>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#2563EB] px-2 py-[3px] text-[9.5px] font-extrabold uppercase tracking-wider text-white">
          🔓 Unlocked
        </span>
        <span className="text-[12px] text-[#94A3B8]">Your window on the web — pages open right here.</span>
      </div>

      {/* URL bar — one slim control row */}
      <div className="mt-3 flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          aria-label="Browser start page"
          title="Back to the start page"
          data-testid="browser-home"
          disabled={!data && !error && history.length === 0}
          onClick={goHome}
          className="w-9 h-9 grid place-items-center rounded-full text-white disabled:opacity-30"
          style={{ background: 'rgba(59,130,246,.18)' }}
        >
          <House size={16} />
        </button>
        <button
          type="button"
          aria-label="Back"
          disabled={hIndex <= 0 || loading}
          onClick={() => step(-1)}
          className="w-9 h-9 grid place-items-center rounded-full text-white disabled:opacity-30"
          style={{ background: 'rgba(59,130,246,.18)' }}
        >
          <ArrowLeft size={16} />
        </button>
        <button
          type="button"
          aria-label="Forward"
          disabled={hIndex >= history.length - 1 || loading}
          onClick={() => step(1)}
          className="w-9 h-9 grid place-items-center rounded-full text-white disabled:opacity-30"
          style={{ background: 'rgba(59,130,246,.18)' }}
        >
          <ArrowRight size={16} />
        </button>
        <button
          type="button"
          aria-label="Reload"
          disabled={!data || loading}
          onClick={() => {
            setDriver('you');
            if (data) load(data.url, false);
          }}
          className="w-9 h-9 grid place-items-center rounded-full text-white disabled:opacity-30"
          style={{ background: 'rgba(59,130,246,.18)' }}
        >
          <RotateCw size={15} />
        </button>
        <form
          className="flex-1 min-w-[180px] flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            go(input);
          }}
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type a URL or a search…"
            className="flex-1 min-w-0 rounded-full px-4 py-2.5 text-[14px] text-white placeholder:text-[#64748B] outline-none"
            style={{ background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.12)' }}
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="px-4 py-2.5 rounded-full text-white text-[13.5px] font-bold disabled:opacity-40"
            style={{ background: 'linear-gradient(180deg,#60A5FA,#1D4ED8)' }}
          >
            {loading ? <Loader2 size={15} className="animate-spin" /> : 'Go'}
          </button>
        </form>
        {data && (
          <div className="flex gap-2 w-full sm:w-auto">
            <div
              className="flex rounded-full overflow-hidden"
              style={{ border: '1px solid rgba(255,255,255,.14)' }}
              role="group"
              aria-label="View mode"
            >
              <button
                type="button"
                onClick={() => setMode('frame')}
                disabled={data.framing !== 'allowed'}
                className="px-3 py-1.5 text-[12px] font-bold text-white disabled:opacity-35"
                style={{ background: mode === 'frame' ? 'rgba(59,130,246,.5)' : 'transparent' }}
                title={data.framing !== 'allowed' ? 'This site blocks framing — Reader only' : 'Show the live page'}
              >
                Live page
              </button>
              <button
                type="button"
                onClick={() => setMode('reader')}
                className="px-3 py-1.5 text-[12px] font-bold text-white"
                style={{ background: mode === 'reader' ? 'rgba(59,130,246,.5)' : 'transparent' }}
              >
                Reader
              </button>
            </div>
            <button
              type="button"
              onClick={() => onAskAboutPage(data.url)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-bold text-white"
              style={{ background: 'rgba(234,179,8,.25)', border: '1px solid rgba(234,179,8,.5)' }}
            >
              <MessageSquareText size={13} /> Ask AI about this page
            </button>
          </div>
        )}
      </div>

      {error && (
        <div
          className="rounded-[20px] p-4 mt-4 text-[13.5px] text-[#FECACA] flex gap-2 items-start"
          style={{ border: '1px solid rgba(239,68,68,.45)', background: 'rgba(239,68,68,.08)' }}
          role="alert"
        >
          <XCircle size={16} className="flex-none mt-0.5" />
          <span>
            {error}
            {lastAttempt && (
              <>
                {' '}
                <a
                  href={lastAttempt}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2 font-semibold text-[#FECACA]"
                  data-testid="browser-open-direct"
                >
                  Open the site directly in a new tab
                </a>
                {' '}— some sites refuse to be read by an in-app browser at all.
              </>
            )}
          </span>
        </div>
      )}

      {!data && !error && !loading && (
        <div className="matte-card rounded-[20px] px-4 py-3.5 mt-3">
          <h3 className="text-white font-bold text-[14px]">Start somewhere</h3>
          <div className="flex flex-wrap gap-2 mt-2.5">
            {[
              ['Crazy Town store', 'https://crazytownclothing.com'],
              ['Obsidian City', 'https://obsidian.city'],
              ['Example page', 'https://example.com'],
            ].map(([label, url]) => (
              <button
                key={url}
                type="button"
                onClick={() => {
                  setDriver('you');
                  setInput(url);
                  load(url, true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-[13px] font-semibold text-[#BFDBFE]"
                style={{ background: 'rgba(59,130,246,.14)', border: '1px solid rgba(59,130,246,.4)' }}
              >
                <Link2 size={13} /> {label}
              </button>
            ))}
          </div>
          <p className="text-[#94A3B8] text-[12px] leading-relaxed mt-3">
            Framing-blocked sites open in the Reader — same content, links ready to follow.
          </p>
        </div>
      )}

      {loading && (
        <div className="flex items-center gap-2 text-[#93C5FD] text-[14px] mt-6" role="status">
          <Loader2 size={16} className="animate-spin" /> Opening page…
        </div>
      )}

      {data && (
        <TakeoverFrame
          driver={driver}
          host={pageHost}
          kind={pageKind}
          guest={(() => {
            const b = botForHost(pageHost);
            return b ? { name: b.name, logo: b.logo, logoTileBg: b.logoTileBg } : undefined;
          })()}
          aresState={loading ? 'thinking' : driver === 'bot' ? 'working' : 'done'}
          zoomable={mode === 'frame'}
          zoom={zoom}
          onToggleZoom={() => setZoom((z) => (z === 'fit' ? 'zoom' : 'fit'))}
          onDone={onHandBack}
        >
          {mode === 'frame' ? (
            <>
              {/* key carries the zoom: expanding REMOUNTS the frame
                  so the page re-renders at the new width instead of
                  stretching its narrow layout (Amendment 3 addendum). */}
              <iframe
                key={`${data.url}-${zoom}`}
                src={data.url}
                title={data.title || data.url}
                sandbox="allow-scripts allow-popups allow-forms"
                referrerPolicy="no-referrer"
                className="w-full block bg-white"
                style={{ height: '62vh' }}
              />
              <div className="px-3 py-2 text-[12px] text-[#94A3B8] flex items-center gap-1.5" style={{ background: 'rgba(255,255,255,.06)' }}>
                <ExternalLink size={12} /> {data.url}
              </div>
            </>
          ) : (
            <article className="matte-card rounded-[20px] p-4 mt-2" data-testid="reader-view">
          {data.framing === 'blocked' && (
            <p className="text-[11px] font-semibold text-[#FCD34D]/90 flex items-center gap-1.5">
              <ShieldCheck size={12} /> This site blocks framing — you're reading the extracted page
            </p>
          )}
          {hero && (
            <img
              src={hero}
              alt=""
              className="w-full max-h-[300px] object-cover rounded-[14px] mt-3 border border-white/10"
              loading="lazy"
            />
          )}
          <h2 className="text-white text-[21px] font-extrabold leading-snug mt-4">
            {data.title || data.url}
          </h2>
          {data.description && (
            <p className="text-[#CBD5E1] text-[14px] leading-relaxed mt-1.5">{data.description}</p>
          )}
          <div className="flex flex-wrap gap-2 mt-3">
            {data.price && (
              <span
                className="px-3 py-1.5 rounded-full text-[13px] font-extrabold text-[#052e16]"
                style={{ background: '#4ADE80' }}
              >
                Price: {data.price}
              </span>
            )}
            <span className="px-3 py-1.5 rounded-full text-[12px] font-semibold text-[#BFDBFE]" style={{ background: 'rgba(59,130,246,.14)' }}>
              {data.text.length.toLocaleString()} chars read{data.truncated ? ' (trimmed)' : ''}
            </span>
            <span className="px-3 py-1.5 rounded-full text-[12px] font-semibold text-[#BFDBFE]" style={{ background: 'rgba(59,130,246,.14)' }}>
              {data.links.length} links · {data.images.length} images
            </span>
          </div>
          {/* Paragraph-REFLOWED text (Amendment 3 addendum): the
              extraction's hard line breaks are joined back into
              flowing paragraphs, so the words re-wrap at whatever
              width this surface actually is — expand re-renders. */}
          <div className="mt-4 space-y-3">
            {reflowParagraphs(visibleText).map((p, i) => (
              <p key={i} className="text-[#E2E8F0] text-[14px] leading-[1.75]">
                {p}
              </p>
            ))}
          </div>
          {data.text.length > 6000 && (
            <button
              type="button"
              onClick={() => setShowAllText((v) => !v)}
              className="inline-flex items-center gap-1 mt-3 text-[13px] font-bold text-[#93C5FD]"
            >
              {showAllText ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              {showAllText ? 'Show less' : `Read all ${data.text.length.toLocaleString()} chars`}
            </button>
          )}
          {data.links.length > 0 && (
            <div className="mt-6">
              <h3 className="text-white font-bold text-[14.5px] flex items-center gap-2">
                <Link2 size={15} /> Links on this page
              </h3>
              <ul className="mt-2.5 grid gap-1.5">
                {data.links.slice(0, 40).map((l, i) => (
                  <li key={i}>
                    <button
                      type="button"
                      onClick={() => {
                        setDriver('you');
                        setInput(l.href);
                        load(l.href, true);
                      }}
                      className="w-full text-left px-3 py-2 rounded-[12px] text-[13.5px] text-[#BFDBFE] truncate"
                      style={{ background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.07)' }}
                      title={l.href}
                    >
                      {l.text} <span className="text-[#64748B]">· {l.href}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {data.images.length > 1 && (
            <div className="mt-6">
              <h3 className="text-white font-bold text-[14.5px] flex items-center gap-2">
                <ImageIcon size={15} /> Images
              </h3>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 mt-2.5">
                {data.images.slice(0, 12).map((src, i) => (
                  <img
                    key={i}
                    src={src}
                    alt=""
                    loading="lazy"
                    className="w-full h-[76px] object-cover rounded-[10px] border border-white/10 bg-white/5"
                  />
                ))}
              </div>
            </div>
          )}
            </article>
          )}
        </TakeoverFrame>
      )}
    </Shell>
  );
};

/* ============================== CONNECTORS =============================== */

const SERVICES: { id: string; label: string; blurb: string }[] = [
  { id: 'obscura', label: 'Obscura AI Browser', blurb: 'Team AI browser — authorized/public only, robots obeyed, no stealth.' },
  { id: 'shopify', label: 'Shopify', blurb: 'The hub store — catalog, orders, money in.' },
  { id: 'printful', label: 'Printful', blurb: 'Print-on-demand fulfillment for the catalog.' },
  { id: 'square', label: 'Square', blurb: 'Invoicing + the online store locations.' },
  { id: 'twilio', label: 'Twilio', blurb: "flik Mobile's phone line and the ANT direct number." },
  { id: 'stripe', label: 'Stripe', blurb: 'Snap Quote + payout balance.' },
  { id: 'github', label: 'GitHub', blurb: 'App source repos and deploys.' },
  { id: 'supabase', label: 'Supabase', blurb: 'App database + auth backend.' },
];

/**
 * PROOF F22: connector summary keys arrive as camelCase field names
 * (storeId, publicRepos) and the uppercase label CSS ran them together
 * ("STOREID", "PUBLICREPOS"). Space them into words first.
 */
export const formatSummaryKey = (k: string): string =>
  k
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim();

const StatusPill: React.FC<{ s: ConnectorStatus | 'loading' }> = ({ s }) => {
  if (s === 'loading')
    return (
      <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-[#94A3B8]">
        <Loader2 size={12} className="animate-spin" /> Checking…
      </span>
    );
  if (s.connected)
    return (
      <span className="inline-flex items-center gap-1.5 text-[11.5px] font-extrabold text-[#4ADE80]">
        <CheckCircle2 size={13} /> CONNECTED
      </span>
    );
  if (s.setup === 'owner')
    return (
      <span className="inline-flex items-center gap-1.5 text-[11.5px] font-extrabold text-[#FCD34D]">
        <KeyRound size={13} /> OWNER SETUP NEEDED
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1.5 text-[11.5px] font-extrabold text-[#FCA5A5]">
      <TriangleAlert size={13} /> CHECK FAILED
    </span>
  );
};

/* Muse Network — Muse connectors on Anthony ASI, vice versa.
 * REVIEW PENDING: submitted Dec 24, 2026, awaiting Muse review — not
 * approved, not connected, and Connect says so instead of faking a link.
 * The bridge below queues task/share items as pending; only Approve/Deny
 * moves them, and nothing executes or is shared without approval (while
 * review is pending, approval records readiness only). */
const MuseNetworkLogo: React.FC = () => (
  <span
    aria-hidden="true"
    className="grid h-[46px] w-[46px] shrink-0 place-items-center rounded-[13px]"
    style={{ background: '#05070D', border: '1px solid rgba(96,165,250,.45)', boxShadow: '0 0 18px rgba(59,130,246,.25)' }}
  >
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" role="img" aria-label="Muse Network logo">
      <path d="M4 22V7l10 9 10-9v15" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="14" cy="5" r="2.2" fill="#60A5FA" />
    </svg>
  </span>
);

const MuseNetworkCard: React.FC = () => {
  const [items, setItems] = useState<MuseBridgeItem[]>([]);
  const [kind, setKind] = useState<'task' | 'share'>('task');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setItems(await listMuseBridgeItems());
    } catch {
      /* Bridge not deployed yet — card still states REVIEW PENDING honestly. */
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const act = async (fn: () => Promise<string>) => {
    setBusy(true);
    try { setMessage(await fn()); } catch (e: any) { setMessage(e?.message || 'Bridge call failed.'); }
    setBusy(false);
    load();
  };

  return (
    <div className="matte-card rounded-[20px] p-4" data-testid="connector-muse-network" style={{ border: '1px solid rgba(96,165,250,.35)' }}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-[190px] flex-1 items-start gap-3">
          <MuseNetworkLogo />
          <div>
            <h3 className="text-white font-bold text-[16px]">Muse Network</h3>
            <p className="text-[#94A3B8] text-[13px] mt-0.5">
              Muse ↔ Anthony ASI bridge — tasks and shares between your Muses and ASI, approval-gated both ways.
            </p>
          </div>
        </div>
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white"
          style={{ background: '#B45309' }}
          data-testid="muse-network-pill"
        >
          <Clock size={11} /> Review pending
        </span>
      </div>
      <p className="text-[13px] text-[#FCD34D] mt-3 leading-relaxed">
        Submitted Dec 24, 2026 — awaiting Muse review, not approved yet. Connect unlocks after Muse
        approves the connector; until then nothing is connected and no link is faked. ASI's public MCP
        connector stays live at <span className="font-mono text-[12px]">/api/connector/mcp</span> (alias{' '}
        <span className="font-mono text-[12px]">/api/mcp</span>).
      </p>
      <button
        type="button"
        disabled={busy}
        data-testid="muse-network-connect"
        onClick={() => act(async () => (await connectMuseNetwork()).message)}
        className="mt-3.5 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-white text-[14.5px] font-extrabold text-[#0A0F1E] transition hover:opacity-90 active:scale-[0.99] disabled:opacity-60"
      >
        Connect Muse Network <ArrowRight size={16} />
      </button>

      <div className="mt-4 rounded-[14px] p-3" style={{ background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.08)' }}>
        <p className="text-[13px] font-extrabold text-white">Bridge queue</p>
        <p className="text-[12.5px] text-[#94A3B8] leading-relaxed mt-0.5">
          Queue a task or share for Muse. It lands <strong className="text-slate-200">pending</strong> — nothing
          executes and nothing is shared without approval, and approval while review is pending records
          readiness only. Never put tokens or passwords in a bridge item.
        </p>
        <div className="mt-3 flex gap-2">
          {(['task', 'share'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              data-testid={`muse-bridge-kind-${k}`}
              className="min-h-[40px] flex-1 rounded-full text-[13px] font-extrabold capitalize transition active:scale-[0.99]"
              style={kind === k
                ? { background: '#2563EB', color: '#fff' }
                : { background: 'rgba(255,255,255,.06)', color: '#CBD5E1', border: '1px solid rgba(255,255,255,.14)' }}
            >
              {k}
            </button>
          ))}
        </div>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={kind === 'task' ? 'Task for Muse…' : 'Share with Muse…'}
          maxLength={200}
          data-testid="muse-bridge-title"
          className="mt-2 min-h-[46px] w-full rounded-full px-4 text-[14px] text-white outline-none placeholder:text-[#64748B]"
          style={{ background: '#05070D', border: '1px solid rgba(255,255,255,.16)' }}
        />
        <button
          type="button"
          disabled={busy || !title.trim()}
          data-testid="muse-bridge-create"
          onClick={() => act(async () => {
            const item = await createMuseBridgeItem(kind, title.trim());
            setTitle('');
            return `Queued as pending (${item.kind}): “${item.title}” — not executed, not shared. Approve or deny it below.`;
          })}
          className="mt-2 inline-flex min-h-[46px] w-full items-center justify-center rounded-full text-[14px] font-extrabold text-white transition hover:opacity-90 active:scale-[0.99] disabled:opacity-50"
          style={{ background: '#2563EB' }}
        >
          Queue {kind} (pending approval)
        </button>
        {message && <p className="text-[12.5px] text-[#93C5FD] leading-relaxed mt-2.5" data-testid="muse-bridge-message">{message}</p>}
        {items.length > 0 && (
          <div className="mt-3 grid gap-2">
            {items.map((item) => (
              <div key={item.id} className="rounded-[12px] px-3 py-2.5" style={{ background: 'rgba(5,7,13,.7)', border: '1px solid rgba(255,255,255,.09)' }} data-testid={`muse-bridge-item-${item.id}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[13px] font-bold text-white">
                    <span className="capitalize text-[#93C5FD]">{item.kind}</span> · {item.title}
                  </p>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider" style={{ color: item.status === 'pending' ? '#FCD34D' : item.status === 'approved' ? '#4ADE80' : '#FCA5A5' }}>
                    {item.status}{item.status === 'approved' ? ' · not executed/shared' : ''}
                  </span>
                </div>
                {item.status === 'pending' && (
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button" disabled={busy} data-testid={`muse-bridge-approve-${item.id}`}
                      onClick={() => act(async () => { const d = await decideMuseBridgeItem(item.id, 'approve'); return d.note; })}
                      className="min-h-[40px] flex-1 rounded-full bg-white text-[13px] font-extrabold text-[#0A0F1E] transition active:scale-[0.99] disabled:opacity-60"
                    >
                      Approve
                    </button>
                    <button
                      type="button" disabled={busy} data-testid={`muse-bridge-deny-${item.id}`}
                      onClick={() => act(async () => { const d = await decideMuseBridgeItem(item.id, 'deny'); return d.note; })}
                      className="min-h-[40px] flex-1 rounded-full text-[13px] font-extrabold text-slate-200 ring-1 ring-white/25 transition active:scale-[0.99] disabled:opacity-60"
                    >
                      Deny
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const ConnectorsScreen: React.FC<ShellProps> = (bar) => {
  const [statuses, setStatuses] = useState<Record<string, ConnectorStatus | 'loading'>>({});

  const refresh = useCallback(async (id: string) => {
    setStatuses((s) => ({ ...s, [id]: 'loading' }));
    try {
      const st = await fetchConnector(id);
      setStatuses((s) => ({ ...s, [id]: st }));
    } catch (e: any) {
      setStatuses((s) => ({
        ...s,
        [id]: { connected: false, service: id, error: e?.message || 'Connector check failed' },
      }));
    }
  }, []);

  useEffect(() => {
    SERVICES.forEach((s) => refresh(s.id));
  }, [refresh]);

  const connectedCount = SERVICES.filter((s) => {
    const st = statuses[s.id];
    return st !== 'loading' && st?.connected;
  }).length;

  return (
    <Shell testid="connectors-screen" {...bar}>
      <ScreenBadge>
        <Plug size={12} /> Agent runtime · Connectors
      </ScreenBadge>
      <ScreenTitle
        title="Connectors"
        blurb={`Live read-only status of your business stack — checked server-side, keys never touch this device. ${connectedCount}/${SERVICES.length} connected.`}
      />
      <div className="grid gap-3 mt-5">
        <MuseNetworkCard />
        {SERVICES.map(({ id, label, blurb }) => {
          const st = statuses[id];
          return (
            <div key={id} className="matte-card rounded-[20px] p-4" data-testid={`connector-${id}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-[190px] flex-1 items-start gap-3">
                  {/* Connector-card amendment: a rendered ARES mini whose
                      eyes carry this card's real status — thinking while
                      the check runs, settled when connected, locked-on
                      when it needs the owner. No fake activity. */}
                  <AresVisual
                    variant="mini"
                    state={
                      !st || st === 'loading'
                        ? 'thinking'
                        : st.connected
                          ? 'done'
                          : 'attention'
                    }
                  />
                  <div>
                    <h3 className="text-white font-bold text-[16px]">{label}</h3>
                    <p className="text-[#94A3B8] text-[13px] mt-0.5">{blurb}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-none">
                  <StatusPill s={st ?? 'loading'} />
                  <button
                    type="button"
                    aria-label={`Re-check ${label}`}
                    onClick={() => refresh(id)}
                    className="w-8 h-8 grid place-items-center rounded-full text-white"
                    style={{ background: 'rgba(59,130,246,.18)' }}
                  >
                    <RefreshCw size={13} />
                  </button>
                </div>
              </div>
              {st && st !== 'loading' && st.connected && st.summary && (
                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
                  {Object.entries(st.summary).map(([k, v]) => (
                    <div
                      key={k}
                      className="rounded-[12px] px-3 py-2"
                      style={{ background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.07)' }}
                    >
                      <dt className="text-[10.5px] font-bold tracking-[0.08em] uppercase text-[#64748B]">{formatSummaryKey(k)}</dt>
                      <dd className="text-[13.5px] font-semibold text-white truncate" title={String(v)}>
                        {String(v)}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              {st && st !== 'loading' && !st.connected && st.setup === 'owner' && (
                <p className="text-[13px] text-[#FCD34D] mt-3 leading-relaxed">
                  Not wired yet — this one's server key hasn't been set
                  {st.missing?.length ? (
                    <>
                      {' '}
                      (<span className="font-mono text-[12px]">{st.missing.join(', ')}</span>)
                    </>
                  ) : null}
                  . The owner sets it once through the secure flow; nothing is needed from this screen.
                </p>
              )}
              {st && st !== 'loading' && !st.connected && st.setup !== 'owner' && (
                <p className="text-[13px] text-[#FCA5A5] mt-3 leading-relaxed">{st.error}</p>
              )}
            </div>
          );
        })}
      </div>
      <p className="text-[#64748B] text-[12.5px] leading-relaxed mt-5">
        Phase 1 is read-only by design: these connectors report, they don't write. Acting on them
        (posting, editing, sending) runs through the Computer's task queue under owner mode.
      </p>
    </Shell>
  );
};

/* =============================== COMPUTER ================================ */

const TASK_STATUS_META: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  queued: { label: 'QUEUED', color: '#94A3B8', icon: <Clock size={12} /> },
  running: { label: 'RUNNING', color: '#93C5FD', icon: <Loader2 size={12} className="animate-spin" /> },
  done: { label: 'DONE', color: '#4ADE80', icon: <CheckCircle2 size={12} /> },
  failed: { label: 'FAILED', color: '#FCA5A5', icon: <XCircle size={12} /> },
  'needs-owner': { label: 'NEEDS OWNER', color: '#FCD34D', icon: <KeyRound size={12} /> },
  'blocked-gate': { label: 'GATE LOCKED', color: '#FCD34D', icon: <Lock size={12} /> },
};

const TaskResult: React.FC<{ task: AgentTask }> = ({ task }) => {
  const r = task.result;
  if (!r) return null;
  if (task.type === 'browse' || task.type === 'scrape') {
    return (
      <div className="mt-2.5 text-[13px] text-[#CBD5E1] leading-relaxed">
        <span className="text-white font-semibold">{String(r.title || r.url || '')}</span>
        {r.price ? <span className="text-[#4ADE80] font-bold"> · {String(r.price)}</span> : null}
        <span className="text-[#94A3B8]"> · {Number(r.textChars || 0).toLocaleString()} chars</span>
        {typeof r.textExcerpt === 'string' && (
          <p className="mt-1.5 line-clamp-3">{r.textExcerpt}</p>
        )}
        {typeof r.error === 'string' && <p className="text-[#FCA5A5]">{r.error}</p>}
      </div>
    );
  }
  if (task.type === 'connector') {
    const list = (r as any).connectors as ConnectorStatus[] | undefined;
    if (Array.isArray(list)) {
      return (
        <ul className="mt-2.5 grid gap-1 text-[13px]">
          {list.map((c) => (
            <li key={c.service} className="flex items-center gap-2 text-[#CBD5E1]">
              {c.connected ? (
                <CheckCircle2 size={13} className="text-[#4ADE80] flex-none" />
              ) : (
                <KeyRound size={13} className="text-[#FCD34D] flex-none" />
              )}
              <span className="capitalize font-semibold text-white">{c.service}</span>
              <span className="truncate">
                {c.connected ? 'connected' : c.setup === 'owner' ? 'owner setup needed' : c.error || 'failed'}
              </span>
            </li>
          ))}
        </ul>
      );
    }
    return (
      <p className="mt-2.5 text-[13px] text-[#CBD5E1]">
        {(r as any).service}: {(r as any).connected ? 'connected' : (r as any).error || 'owner setup needed'}
      </p>
    );
  }
  // login-check / post — the explanatory note is the result.
  return (
    <p className="mt-2.5 text-[13px] text-[#CBD5E1] leading-relaxed">
      {typeof (r as any).state === 'string' && (
        <span className="font-semibold text-white">State: {String((r as any).state)} · </span>
      )}
      {String((r as any).note || (r as any).error || '')}
    </p>
  );
};

export const ComputerScreen: React.FC<ShellProps> = (bar) => {
  const [tasks, setTasks] = useState<AgentTask[]>([]);
  const [store, setStore] = useState<string>('');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [browseUrl, setBrowseUrl] = useState('');
  const [browseError, setBrowseError] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [platform, setPlatform] = useState('facebook');
  const [postPlatform, setPostPlatform] = useState('facebook');
  const [postText, setPostText] = useState('');

  const load = useCallback(async () => {
    try {
      const { store: s, tasks: t } = await listAgentTasks();
      setStore(s);
      setTasks(t);
      setLoadError(null);
    } catch (e: any) {
      setLoadError(e?.message || 'Could not load the task queue.');
    }
  }, []);

  useEffect(() => {
    load();
    const iv = setInterval(load, 6000);
    return () => clearInterval(iv);
  }, [load]);

  const run = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key);
    try {
      await fn();
      await load();
    } catch (e: any) {
      setLoadError(e?.message || 'Task failed.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Shell testid="computer-screen" {...bar}>
      <ScreenBadge>
        <MonitorSmartphone size={12} /> Agent runtime · Computer
      </ScreenBadge>
      <ScreenTitle
        title="My Computer"
        blurb="This app's own computer — queue work and watch it happen. Browsing, scraping, and connector checks run now. Posting and logins run on the computer's persistent sessions under owner mode."
      />
      <p className="text-[12.5px] text-[#64748B] mt-2">
        Task store: <span className="font-mono">{store || '…'}</span>
        {store === 'memory' &&
          ' — session memory for now; the durable queue table (aa_agent_tasks) ships as a migration the owner applies once.'}
      </p>

      {/* Connector-card amendment (Oct 24 2026): the computer's face —
          a rendered ARES Ant head (owner-approved concept direction)
          whose eye carries the engine's REAL state, with the live
          status pill overlapping the frame corner. The states are the
          screen's own: checking (first load in flight), working (a run
          is executing), online (engine answering), unreachable (load
          error). Nothing here is decorative activity. */}
      {(() => {
        const aresState: AresState = busy
          ? 'working'
          : loadError
            ? 'attention'
            : store
              ? 'done'
              : 'thinking';
        const pill = busy
          ? { label: 'WORKING', bg: '#2563EB', glow: 'rgba(37,99,235,0.55)' }
          : loadError
            ? { label: 'UNREACHABLE', bg: '#DC2626', glow: 'rgba(220,38,38,0.5)' }
            : store
              ? { label: 'ONLINE', bg: '#059669', glow: 'rgba(16,185,129,0.55)' }
              : { label: 'CHECKING', bg: '#B45309', glow: 'rgba(245,158,11,0.5)' };
        const line = busy
          ? 'Working on it right now — results land in the queue below as they finish.'
          : loadError
            ? 'The task engine did not answer. Queue controls stay live and will go through when it is back.'
            : store
              ? `${tasks.length} task${tasks.length === 1 ? '' : 's'} on record this session. Queue work below and watch it happen here.`
              : 'Waking the task engine…';
        return (
          <div className="mt-5" data-testid="ares-hero">
            <div className="relative">
              <AresVisual state={aresState} />
              <button
                type="button"
                onClick={() => setGuideOpen(true)}
                data-testid="computer-help"
                aria-label="Using the computer — help"
                className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full text-white transition active:scale-95"
                style={{ background: 'rgba(0,0,0,0.5)', border: '1px solid rgba(255,255,255,0.25)' }}
              >
                <CircleHelp size={18} />
              </button>
              <span
                className="absolute -bottom-3 right-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-extrabold tracking-wide text-white"
                style={{ background: pill.bg, boxShadow: `0 8px 26px ${pill.glow}` }}
                data-testid="ares-status-pill"
              >
                <span className="h-[7px] w-[7px] rounded-full bg-white" />
                {pill.label}
              </span>
            </div>
            <p className="mt-4 text-[13px] leading-relaxed text-[#94A3B8]">{line}</p>
          </div>
        );
      })()}
      <ComputerGuide open={guideOpen} onClose={() => setGuideOpen(false)} />

      {/* Queue work */}
      <div className="matte-card rounded-[20px] p-4 mt-4 grid gap-4">
        <form
          className="flex gap-2 flex-wrap"
          onSubmit={(e) => {
            e.preventDefault();
            const url = normalizeUrl(browseUrl);
            // Click-to-proceed law: an unparseable address says so in
            // place, with the fix — it never silently dies.
            if (!url) {
              setBrowseError(
                'That doesn’t look like a web address yet — paste a full URL, like https://example.com.'
              );
              return;
            }
            setBrowseError(null);
            run('browse', () => createAgentTask('browse', { url }));
          }}
        >
          <input
            value={browseUrl}
            onChange={(e) => {
              setBrowseUrl(e.target.value);
              if (browseError) setBrowseError(null);
            }}
            placeholder="URL for the computer to open & read…"
            className="flex-1 min-w-[200px] rounded-full px-4 py-2.5 text-[14px] text-white placeholder:text-[#64748B] outline-none"
            style={{ background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.12)' }}
          />
          <button
            type="submit"
            disabled={busy === 'browse' || !browseUrl.trim()}
            className="px-4 py-2.5 rounded-full text-white text-[13.5px] font-bold disabled:opacity-40"
            style={{ background: 'linear-gradient(180deg,#60A5FA,#1D4ED8)' }}
          >
            {busy === 'browse' ? 'Working…' : 'Browse task'}
          </button>
          {browseError ? (
            <p className="w-full text-[12.5px] font-semibold text-[#FCA5A5]" role="alert" data-testid="browse-error">
              {browseError}
            </p>
          ) : browseUrl.trim() &&
            !/^https?:\/\//i.test(browseUrl.trim()) &&
            !/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(browseUrl.trim()) ? (
            <p className="w-full text-[12px] text-[#93C5FD]" data-testid="browse-search-hint">
              That’s text, not a URL — Browse task will run it as a web search.
            </p>
          ) : (
            !browseUrl.trim() && (
              <p className="w-full text-[12px] text-[#64748B]">
                Paste a URL — the Browse task button wakes up.
              </p>
            )
          )}
        </form>
        <div className="flex gap-2 flex-wrap">
          <button
            type="button"
            disabled={busy === 'sweep'}
            onClick={() => run('sweep', () => createAgentTask('connector', { service: 'all' }))}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13px] font-bold text-white disabled:opacity-40"
            style={{ background: 'rgba(59,130,246,.22)', border: '1px solid rgba(59,130,246,.45)' }}
          >
            <Plug size={13} /> {busy === 'sweep' ? 'Checking…' : 'Connector sweep'}
          </button>
          <span
            className="inline-flex items-center gap-2 rounded-full pl-3 pr-1.5 py-1"
            style={{ background: 'rgba(255,255,255,.05)', border: '1px solid rgba(255,255,255,.1)' }}
          >
            <ShieldCheck size={13} className="text-[#93C5FD]" />
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className="bg-transparent text-[13px] font-semibold text-white outline-none"
              aria-label="Platform for session check"
            >
              {['facebook', 'instagram', 'tiktok', 'nextdoor'].map((p) => (
                <option key={p} value={p} className="text-black">
                  {p}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={busy === 'login'}
              onClick={() => run('login', () => createAgentTask('login-check', { platform }))}
              className="px-3 py-1.5 rounded-full text-[12.5px] font-bold text-white disabled:opacity-40"
              style={{ background: 'rgba(59,130,246,.35)' }}
            >
              {busy === 'login' ? 'Checking…' : 'Session health check'}
            </button>
          </span>
        </div>
        <form
          className="flex gap-2 flex-wrap items-center"
          onSubmit={(e) => {
            e.preventDefault();
            if (!postText.trim()) return;
            run('post', () =>
              createAgentTask('post', { platform: postPlatform, text: postText.trim() })
            );
          }}
        >
          <select
            value={postPlatform}
            onChange={(e) => setPostPlatform(e.target.value)}
            className="rounded-full px-3 py-2.5 text-[13px] font-semibold text-white outline-none"
            style={{ background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.12)' }}
            aria-label="Platform to post to"
          >
            {['facebook', 'instagram', 'tiktok', 'nextdoor'].map((p) => (
              <option key={p} value={p} className="text-black">
                {p}
              </option>
            ))}
          </select>
          <input
            value={postText}
            onChange={(e) => setPostText(e.target.value)}
            placeholder="Post text (owner mode)…"
            className="flex-1 min-w-[180px] rounded-full px-4 py-2.5 text-[14px] text-white placeholder:text-[#64748B] outline-none"
            style={{ background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.12)' }}
          />
          <button
            type="submit"
            disabled={busy === 'post' || !postText.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-[13.5px] font-bold text-white disabled:opacity-40"
            style={{ background: 'rgba(234,179,8,.3)', border: '1px solid rgba(234,179,8,.55)' }}
          >
            <Lock size={13} /> {busy === 'post' ? 'Queuing…' : 'Queue post'}
          </button>
          <p className="w-full text-[12px] text-[#94A3B8] leading-relaxed">
            Posting is owner-mode only — without the owner's unlock the queue records the task as
            GATE LOCKED and nothing posts. That's the premium-gate doctrine, enforced server-side.
          </p>
        </form>
      </div>

      {loadError && (
        <div
          className="rounded-[20px] p-4 mt-4 text-[13.5px] text-[#FECACA]"
          style={{ border: '1px solid rgba(239,68,68,.45)', background: 'rgba(239,68,68,.08)' }}
          role="alert"
        >
          {loadError}
        </div>
      )}

      {/* Task list */}
      <h2 className="text-white font-bold text-[16px] mt-6">Task queue</h2>
      {tasks.length === 0 && !loadError && (
        <p className="text-[#94A3B8] text-[13.5px] mt-2">
          No tasks yet this session. Queue a browse, a connector sweep, or a session check above —
          results land here where you can watch them.
        </p>
      )}
      <div className="grid gap-3 mt-3">
        {tasks.map((t) => {
          const meta = TASK_STATUS_META[t.status] || TASK_STATUS_META.queued;
          return (
            <div key={t.id} className="matte-card rounded-[20px] p-4" data-testid={`task-${t.type}`}>
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <h3 className="text-white font-bold text-[14.5px] capitalize">
                  {t.type} task
                  <span className="normal-case font-medium text-[#64748B] text-[12px]">
                    {' '}
                    · {new Date(t.created_at).toLocaleTimeString()}
                  </span>
                </h3>
                <span
                  className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide"
                  style={{ color: meta.color }}
                >
                  {meta.icon} {meta.label}
                </span>
              </div>
              <p className="text-[12.5px] text-[#64748B] font-mono truncate mt-1">
                {JSON.stringify(t.payload)}
              </p>
              <TaskResult task={t} />
            </div>
          );
        })}
      </div>
    </Shell>
  );
};
