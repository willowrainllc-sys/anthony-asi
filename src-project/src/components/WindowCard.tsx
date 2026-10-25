/**
 * WindowCard — the Obsidian Browser window, in chat (Amendment 3,
 * Oct 25 2026; design lock: the 💻 emoji look — front-facing
 * laptop, glossy glowing screen, prominent 45° keyboard deck with
 * key rows + trackpad, Obsidian black/royal — matched to the
 * approved mock in ~/workspace/mockups/aa-window-card/).
 *
 * A plain ask ("pull up the browser window") used to die as talk:
 * the only road to the browser was a server action frame, and when
 * it fired it yanked the user out of the chat. Now the ask lands
 * HERE — and per the owner's emphasis, THE SCREEN REALLY WORKS:
 * it is a genuinely working browser view, never a static picture.
 *  · Sites that allow framing run as a live, interactive page
 *    right on the laptop screen (scroll, tap, follow links).
 *  · Sites that block framing run the app's Reader on the screen:
 *    the page's real extracted text (paragraph-reflowed) with its
 *    real links — tapping one navigates the card itself.
 *  · The start page's shortcuts navigate the card too.
 * Driving state is real: it starts with whoever opened the window
 * (the Ant, from a server action; you, from your own ask) and flips
 * to "You're driving" the moment you take the screen or navigate.
 * ▶ START expands into the Obsidian Browser surface.
 *
 * TAKE OVER (design lock, Oct 25 2026): the card's Take over opens
 * a dedicated stage — black, nothing on it but the laptop centered
 * and chunky emoji-object tools at its edges (⌨️ keyboard, copy/
 * paste), with a quiet hand-back. No chat chrome.
 *
 * Data comes from the app's own browse lane (fetchBrowse — the
 * same read the Browser surface uses). Nothing is invented; a
 * failed load says so and the actions still work.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ClipboardPaste, Copy, Loader2, Lock, RotateCw, Share2, X } from 'lucide-react';
import { fetchBrowse, type BrowseData } from '../lib/api';
import { reflowParagraphs } from '../lib/reflow';
import { EmojiObjectButton } from './EmojiObjectButton';

export interface WindowCardData {
  url?: string;
  driver: 'bot' | 'you';
}

const START_SHORTCUTS: [string, string][] = [
  ['Crazy Town store', 'https://crazytownclothing.com'],
  ['Obsidian City', 'https://obsidian.city'],
  ['Example page', 'https://example.com'],
];

function normalizeInput(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  if (/^https?:\/\//i.test(v)) return v;
  if (/^[^\s]+\.[^\s]{2,}$/.test(v)) return `https://${v}`;
  return `https://duckduckgo.com/html/?q=${encodeURIComponent(v)}`;
}

/**
 * GhostLabel — the emoji-object family's floating transparent name
 * tag (owner rule, Oct 25 2026): quiet translucent words hovering
 * beside a working object, naming what it does — a first-time user
 * reads the desk at a glance; an experienced user barely sees them.
 * Theme-level: every working object on the stage carries one.
 */
export const GhostLabel: React.FC<{
  children: React.ReactNode;
  className?: string;
  ink?: boolean;
}> = ({ children, className = '', ink = false }) => (
  <span aria-hidden="true" className={`ghost-label ${ink ? 'ghost-label--ink' : ''} ${className}`}>
    {children}
  </span>
);

export const WindowCard: React.FC<{
  card: WindowCardData;
  t: (key: string) => string;
  onOpenFull: (url?: string) => void;
}> = ({ card, t, onOpenFull }) => {
  const [currentUrl, setCurrentUrl] = useState<string | undefined>(card.url);
  const [data, setData] = useState<BrowseData | null>(null);
  const [loading, setLoading] = useState<boolean>(!!card.url);
  const [error, setError] = useState<string | null>(null);
  const [driver, setDriver] = useState<'bot' | 'you'>(card.driver);
  const [copied, setCopied] = useState(false);
  const [stageOpen, setStageOpen] = useState(false);
  const [kbOpen, setKbOpen] = useState(false);
  const [kbText, setKbText] = useState('');
  const [stageCopied, setStageCopied] = useState(false);
  const seq = useRef(0);
  const frameRef = useRef<HTMLIFrameElement | null>(null);

  const load = useCallback(async (url?: string, byUser = false) => {
    if (!url) return;
    if (byUser) setDriver('you');
    setCurrentUrl(url);
    const my = ++seq.current;
    setLoading(true);
    setError(null);
    try {
      const d = await fetchBrowse(url);
      if (seq.current !== my) return;
      setData(d);
    } catch (e: any) {
      if (seq.current !== my) return;
      setError(e?.message || 'Could not open that page.');
      setData(null);
    } finally {
      if (seq.current === my) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (card.url) void load(card.url);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card.url]);

  // Taking the live screen (tapping into the framed page) hands the
  // driving to you — the standard iframe-focus signal.
  useEffect(() => {
    const onBlur = () => {
      if (document.activeElement === frameRef.current) setDriver('you');
    };
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, []);

  const share = async () => {
    const url = data?.url ?? currentUrl;
    if (!url) return;
    try {
      if (navigator.share) {
        await navigator.share({ url });
        return;
      }
      throw new Error('no native share');
    } catch {
      try {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      } catch {
        /* clipboard unavailable — the URL bar still shows it */
      }
    }
  };

  const stageCopy = async () => {
    const url = data?.url ?? currentUrl;
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setStageCopied(true);
      window.setTimeout(() => setStageCopied(false), 2000);
    } catch {
      /* clipboard unavailable on this surface */
    }
  };

  const stagePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setKbText(text);
    } catch {
      /* clipboard read needs a permission this surface may not have */
    }
  };

  const kbGo = () => {
    const url = normalizeInput(kbText);
    if (url) void load(url, true);
  };

  const host = (() => {
    try {
      return new URL(data?.url ?? currentUrl ?? '').hostname.replace(/^www\./, '');
    } catch {
      return '';
    }
  })();
  const title = data?.title || host || t('window.startPage');
  const displayUrl = data?.url ?? currentUrl ?? '';
  const liveFrame = !!data && data.framing === 'allowed';
  const readerParas = data && !liveFrame ? reflowParagraphs(data.text).slice(0, 6) : [];
  const stateLabel = !currentUrl
    ? t('window.startPage')
    : loading
      ? t('window.opening')
      : error
        ? t('window.loadFailed')
        : liveFrame
          ? t('window.livePage')
          : t('window.readerPreview');

  /** The screen viewport — ONE implementation shared by the card's
   *  laptop and the Take Over stage's DESKTOP monitor (owner's
   *  concept: 🖥️ on the stage), so both machines show the same
   *  working browser: live frame, mini-Reader, or start page. */
  const screenViewport = (screenH: string) => (
    <div className={`relative ${screenH} bg-[#F4F6FA]`}>
            {loading && !data ? (
              <div className="flex h-full items-center justify-center gap-2 text-[13px] font-semibold text-[#5B6B84]">
                <Loader2 size={15} className="animate-spin" /> {t('window.opening')}
              </div>
            ) : liveFrame ? (
              <iframe
                ref={frameRef}
                key={data!.url}
                src={data!.url}
                title={title}
                sandbox="allow-scripts allow-popups allow-forms"
                referrerPolicy="no-referrer"
                className="block h-full w-full bg-white"
              />
            ) : data ? (
              /* Reader on the screen — real text, real links,
                 navigable right here. */
              <div className="h-full overflow-y-auto bg-white px-3 py-2.5" data-testid="window-reader">
                <p className="text-[13px] font-extrabold leading-snug text-[#0D1526]">{title}</p>
                {data.description && (
                  <p className="mt-0.5 text-[11.5px] leading-snug text-[#5B6B84]">{data.description}</p>
                )}
                <div className="mt-1.5 space-y-1.5">
                  {readerParas.map((p, i) => (
                    <p key={i} className="text-[11.5px] leading-[1.55] text-[#26334D]">
                      {p}
                    </p>
                  ))}
                </div>
                {data.links.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5 pb-1">
                    {data.links.slice(0, 6).map((l, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => void load(l.href, true)}
                        className="max-w-full cursor-pointer truncate rounded-full bg-[#EAF0FE] px-2.5 py-1 text-[11px] font-semibold text-[#2563EB]"
                      >
                        {l.text || l.href}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              /* start page — shortcuts navigate the screen itself */
              <div className="flex h-full flex-col items-center justify-center gap-2.5 px-6 text-center">
                <span className="font-mono text-[11px] font-bold tracking-[0.22em] text-[#0D1526]">
                  OBSIDIAN <span className="text-[#2563EB]">BROWSER</span>
                </span>
                {error ? (
                  <span className="text-[12px] leading-snug text-[#B42318]">{error}</span>
                ) : (
                  <span className="flex flex-wrap justify-center gap-1.5">
                    {START_SHORTCUTS.map(([label, url]) => (
                      <button
                        key={url}
                        type="button"
                        onClick={() => void load(url, true)}
                        className="cursor-pointer rounded-full bg-[#EAF0FE] px-3 py-1.5 text-[11.5px] font-semibold text-[#2563EB]"
                      >
                        {label}
                      </button>
                    ))}
                  </span>
                )}
              </div>
            )}
            {/* glossy screen sheen */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(115deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.03) 34%, transparent 55%)',
              }}
            />
    </div>
  );

  /** Tab strip + URL bar — identical on the laptop and the monitor. */
  const browserChrome = () => (
    <>
          {/* tab strip */}
          <div className="flex items-end gap-1 bg-[#E9EDF4] px-2 pt-[6px]">
            <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-t-lg bg-white px-2.5 py-[5px]">
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#2563EB]" />
              <span className="truncate text-[11px] font-semibold text-[#26334D]">{title}</span>
              <X size={11} className="ml-auto shrink-0 text-[#8A97AB]" />
            </div>
            <span className="px-1 pb-[4px] text-[14px] leading-none text-[#8A97AB]">+</span>
          </div>

          {/* URL bar */}
          <div className="flex items-center gap-1.5 bg-white px-2.5 py-[6px]">
            <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-full bg-[#F4F6FA] px-3 py-[5px]">
              <Lock size={10} className="shrink-0 text-[#5B6B84]" />
              <span className="truncate text-[11.5px] text-[#26334D]">
                {displayUrl || 'obsidian browser'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void load(currentUrl, true)}
              aria-label={t('window.refresh')}
              className="grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-full text-[#5B6B84] transition hover:bg-[#F4F6FA]"
            >
              <RotateCw size={13} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
    </>
  );

  /* The laptop — the in-chat CARD's machine (owner's lock: the card
   * stays the compact laptop; Take Over opens the desktop). The
   * screen really works: same live frame / Reader / start state. */
  const renderLaptop = (screenH: string) => (
    <>
      <div className="rounded-[14px] border border-[#141A26] bg-[#0B1220] p-[6px] shadow-[0_14px_34px_rgba(2,6,17,0.4)]">
        <div className="relative overflow-hidden rounded-[9px] bg-white shadow-[0_0_24px_rgba(37,99,235,0.35)]">
          {browserChrome()}

          {/* THE SCREEN — a working browser view */}
          {screenViewport(screenH)}

        </div>
      </div>
      {/* keyboard deck — prominent, angled ~45° toward the viewer
          (design lock): visible key rows + trackpad */}
      <div className="mx-[-6px]" style={{ perspective: '300px' }} aria-hidden="true">
        <div
          className="relative h-[46px]"
          style={{
            transform: 'rotateX(45deg)',
            transformOrigin: 'top',
            background: 'linear-gradient(180deg, #26314A, #0B1220)',
          }}
        >
          <div
            className="absolute inset-x-3 top-[5px] bottom-[16px] rounded-[4px]"
            style={{
              background:
                'repeating-linear-gradient(90deg, rgba(255,255,255,0.14) 0 16px, transparent 16px 21px), repeating-linear-gradient(0deg, rgba(255,255,255,0.11) 0 6px, transparent 6px 9px)',
            }}
          />
          <div className="absolute bottom-[3px] left-1/2 h-[11px] w-[74px] -translate-x-1/2 rounded-[3px] border border-white/20 bg-white/[0.04]" />
        </div>
        <div className="mx-1 mt-[-15px] h-[8px] rounded-b-[10px] bg-gradient-to-b from-[#2A3446] to-[#0B1220] shadow-[0_10px_20px_rgba(2,6,17,0.35)]">
          <div className="mx-auto h-[3px] w-20 rounded-b-md bg-[#05070C]/70" />
        </div>
      </div>
    </>
  );
  /* ——— THE DESKTOP (Take Over stage) — the owner's own
   * reference composition (Oct 25 2026): the MONITOR dominates
   * the frame, near full-bleed; the light browser panel floats
   * INSET in the dark bezel; the stand is barely visible; the
   * DESK is only the bottom band, holding the wide KEYBOARD slab
   * centered low — and the keyboard is REAL: its keys type into
   * the stage's input. Left desk tile = MOUSE (pointer control),
   * right tile = COPY/PASTE. Every object works; ghost labels
   * name them. ——— */
  const KEY_ROWS = ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
  const typeKey = (k: string) => {
    setKbOpen(true);
    if (k === 'back') setKbText((p) => p.slice(0, -1));
    else if (k === 'enter') kbGo();
    else setKbText((p) => p + k);
  };
  const keyCap =
    'flex-1 cursor-pointer rounded-[6px] border border-white/10 bg-white/[0.05] text-[11px] font-bold uppercase text-white/85 transition active:scale-95 active:bg-[#2563EB]';
  const [pointerOn, setPointerOn] = useState(false);
  const [clickMark, setClickMark] = useState<{ x: number; y: number; k: number } | null>(null);

  const renderMonitor = () => (
    <div className="w-full max-w-[560px]" data-testid="takeover-desktop">
      <div className="rounded-[22px] border border-white/10 bg-[#0A0F1C] p-[10px] shadow-[0_30px_60px_rgba(0,0,0,0.7)]">
        {/* the dark screen field — the light panel floats inset */}
        <div
          className="relative overflow-hidden rounded-[14px] px-[7%] py-[3.5%]"
          style={{
            background:
              'radial-gradient(120% 100% at 50% 0%, #16233F 0%, #0A1120 55%, #060A14 100%)',
          }}
        >
          <div
            className="relative overflow-hidden rounded-[18px] bg-white shadow-[0_18px_44px_rgba(0,0,0,0.55)]"
            onClick={(e) => {
              if (!pointerOn) return;
              const rect = e.currentTarget.getBoundingClientRect();
              setClickMark({ x: e.clientX - rect.left, y: e.clientY - rect.top, k: Date.now() });
              frameRef.current?.focus();
            }}
          >
            {browserChrome()}
            {screenViewport('h-[40vh]')}
            {pointerOn && clickMark && (
              <span
                key={clickMark.k}
                aria-hidden="true"
                className="pointer-events-none absolute z-10 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#2563EB] bg-[#2563EB]/15"
                style={{ left: clickMark.x, top: clickMark.y }}
              />
            )}
          </div>
        </div>
      </div>
      {/* stand — barely visible, per the reference */}
      <div
        className="mx-auto h-[13px] w-[72px] bg-gradient-to-b from-[#131C2E] to-[#0A0F1C]"
        style={{ clipPath: 'polygon(12% 0, 88% 0, 100% 100%, 0 100%)' }}
      />
      <div className="mx-auto h-[7px] w-[168px] rounded-[50%] bg-white/10 blur-[1px]" />
    </div>
  );

  /* The wide desk keyboard slab — wider than the light panel,
   * centered low on the desk, and every key works. */
  const renderDeskKeyboard = () => (
    <div className="relative" style={{ perspective: '380px' }}>
      <div
        className="relative rounded-[12px] px-2 pb-2 pt-1.5"
        style={{
          transform: 'rotateX(18deg)',
          transformOrigin: 'top',
          background: 'linear-gradient(180deg,#232F47,#0B1220)',
          boxShadow:
            'inset 0 2px 0 rgba(255,255,255,0.16), inset 0 -4px 0 rgba(0,0,0,0.45), 0 16px 30px rgba(0,0,0,0.55)',
        }}
      >
        {KEY_ROWS.map((row) => (
          <div key={row} className="mb-1 flex gap-1">
            {row.split('').map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => typeKey(ch)}
                data-testid="stage-key"
                className={`${keyCap} h-[25px]`}
              >
                {ch}
              </button>
            ))}
          </div>
        ))}
        <div className="flex gap-1">
          <button type="button" onClick={() => typeKey('back')} data-testid="stage-key-back" className={`${keyCap} h-[27px] max-w-[46px]`}>
            ⌫
          </button>
          <button type="button" onClick={() => typeKey(' ')} data-testid="stage-key-space" className={`${keyCap} h-[27px]`} aria-label="Space">
            {' '}
          </button>
          <button type="button" onClick={() => typeKey('enter')} data-testid="stage-key-enter" className={`${keyCap} h-[27px] max-w-[58px] !bg-[#2563EB]/70`}>
            ⏎ Go
          </button>
        </div>
      </div>
      <GhostLabel className="absolute -top-3 right-1 z-10">{t('ghost.realKeys')}</GhostLabel>
    </div>
  );


  const driverChip = (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${
        driver === 'you' ? 'bg-[#E7F9EE] text-[#12805C]' : 'bg-[#EAF0FE] text-[#2563EB]'
      }`}
    >
      <span className={`h-[7px] w-[7px] rounded-full ${driver === 'you' ? 'bg-[#22B573]' : 'bg-[#2563EB]'}`} />
      {driver === 'you' ? t('window.youDriving') : t('window.antDriving')}
    </span>
  );

  return (
    <div
      className="mb-3.5 max-w-md rounded-[20px] border border-[#E4E7EE] bg-white p-3 shadow-[0_10px_30px_rgba(13,21,38,0.12)]"
      data-testid="window-card"
    >
      {/* card header — Obsidian Browser, the unlocked window */}
      <div className="flex items-center gap-2.5 px-1 pb-2.5">
        <span aria-hidden="true" className="text-[20px] leading-none">💎</span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-[15px] font-bold text-[#0D1526]">Obsidian Browser</span>
          <span className="block text-[12px] text-[#8A97AB]">{t('window.yourWindow')}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#2563EB] px-3 py-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.08em] text-white">
          🔓 {t('window.unlocked')}
        </span>
      </div>

      {/* the machine, slimmed ~10% with a squarer monitor (owner
          proportion lock); the deck still runs wider than the lid */}
      <div className="px-[18px]">{renderLaptop('h-[218px]')}</div>

      {/* state row — driving state is the session's real state */}
      <div className="flex items-center gap-2 px-1 pt-2">
        {driverChip}
        <span className="truncate text-[12px] font-medium text-[#5B6B84]">{stateLabel}</span>
        {data && !loading && (
          <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 text-[10px] font-bold tracking-[0.12em] text-[#12805C]">
            <span className="h-[7px] w-[7px] rounded-full bg-[#22B573]" />
            LIVE
          </span>
        )}
      </div>

      {/* actions */}
      <div className="flex flex-wrap items-center gap-2 px-1 pb-1 pt-2">
        {/* The card proposes one action — expanding the window —
            so it carries the ▶ START working emoji object. */}
        <EmojiObjectButton
          kind="start"
          label={t('obj.start')}
          runningLabel={t('obj.working')}
          doneLabel={t('obj.done')}
          testId="window-card-open"
          onFire={() => onOpenFull(data?.url ?? currentUrl)}
        />
        <span className="relative inline-flex">
          <GhostLabel ink className="absolute -top-2.5 right-0 z-10">{t('ghost.takeOver')}</GhostLabel>
          <button
          type="button"
          onClick={() => {
            setDriver('you');
            setStageOpen(true);
          }}
          data-testid="window-card-takeover"
          className="inline-flex h-[48px] cursor-pointer items-center gap-2.5 rounded-2xl px-4 text-[14px] font-extrabold text-white transition active:scale-[0.96]"
          style={{
            background: 'linear-gradient(180deg,#2A3446,#0B1220)',
            boxShadow:
              'inset 0 2px 0 rgba(255,255,255,0.22), inset 0 -3px 0 rgba(0,0,0,0.4), 0 8px 20px rgba(2,6,17,0.4)',
          }}
        >
          <span aria-hidden="true" className="text-[17px] leading-none">💻</span>
          {t('window.takeOver')}
        </button>
        </span>
        <button
          type="button"
          onClick={() => void load(currentUrl, true)}
          className="inline-flex h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-[#E4E7EE] bg-white px-4 text-[13.5px] font-semibold text-[#0D1526] transition active:scale-[0.98]"
        >
          <RotateCw size={14} /> {t('window.refresh')}
        </button>
        {currentUrl && (
          <button
            type="button"
            onClick={() => void share()}
            className="inline-flex h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-[#E4E7EE] bg-white px-4 text-[13.5px] font-semibold text-[#0D1526] transition active:scale-[0.98]"
          >
            <Share2 size={14} /> {copied ? t('window.copied') : `${t('window.share')} ↗`}
          </button>
        )}
      </div>
      {/* ——— TAKE OVER STAGE (owner's reference composition):
          near-black stage, the MONITOR dominating the frame with
          the light panel inset, the DESK as the bottom band —
          MOUSE tile low-left, the wide working KEYBOARD slab
          centered, COPY/PASTE tile low-right, ghost labels naming
          every working object. No chat chrome. ——— */}
      {stageOpen &&
        createPortal(
          <div className="fixed inset-0 z-[90] flex flex-col bg-[#04060B]" data-testid="takeover-stage">
          <div className="flex items-center justify-center gap-3 pt-5">
            <span className="font-mono text-[10px] font-bold tracking-[0.24em] text-slate-500">
              OBSIDIAN <span className="text-[#6D9BFF]">BROWSER</span>
            </span>
            {driverChip}
          </div>

          {/* the monitor, near full-bleed */}
          <div className="flex justify-center px-3 pt-2">
            {renderMonitor()}
          </div>

          {kbOpen && (
            <div className="mx-auto flex w-full max-w-[560px] items-center gap-2 px-4 pb-2 pt-3">
              <input
                value={kbText}
                onChange={(e) => setKbText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') kbGo();
                }}
                placeholder={t('window.typeUrl')}
                data-testid="stage-kb-input"
                className="min-w-0 flex-1 rounded-full border border-white/15 bg-white/[0.07] px-4 py-2.5 text-[14px] text-white placeholder:text-slate-500 outline-none focus:border-[#2563EB]"
              />
              <button
                type="button"
                onClick={() => void stagePaste()}
                data-testid="stage-paste"
                aria-label="Paste"
                className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full border border-white/15 bg-white/[0.07] text-white transition active:scale-95"
              >
                <ClipboardPaste size={17} />
              </button>
              <button
                type="button"
                onClick={kbGo}
                data-testid="stage-kb-go"
                className="h-11 shrink-0 cursor-pointer rounded-full bg-[#2563EB] px-5 text-[14px] font-bold text-white transition active:scale-[0.97]"
              >
                Go
              </button>
            </div>
          )}

          {/* THE DESK — bottom band only */}
          <div className="relative mt-auto" data-testid="takeover-desk">
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-px"
              style={{ background: 'linear-gradient(90deg, transparent, rgba(110,160,255,0.4), transparent)' }}
            />
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{ background: 'linear-gradient(180deg, rgba(38,64,120,0.16), rgba(4,6,11,0) 65%)' }}
            />
            <div className="relative mx-auto w-full max-w-[480px] px-16 pb-1.5 pt-3.5">
              {renderDeskKeyboard()}
            </div>

            {/* quiet hand-back, centered under the desk */}
            <div className="relative flex items-center justify-center gap-1 pb-4 pt-1">
              <button
                type="button"
                onClick={() => setStageOpen(false)}
                data-testid="stage-handback"
                className="cursor-pointer rounded-full px-4 py-1.5 text-[13px] font-semibold text-slate-400 transition hover:text-white"
              >
                ✋ {t('window.handBack')}
              </button>
              <GhostLabel>{t('ghost.handBack')}</GhostLabel>
            </div>

            {/* MOUSE tile — low at the desk's left corner */}
            <div className="absolute bottom-5 left-3 z-10 flex flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPointerOn((v) => !v)}
                data-testid="stage-mouse"
                aria-label="Mouse — pointer control"
                aria-pressed={pointerOn}
                className="grid h-12 w-12 cursor-pointer place-items-center rounded-2xl text-[21px] transition active:scale-95"
                style={{
                  background: pointerOn
                    ? 'linear-gradient(180deg,#31539E,#16294F)'
                    : 'linear-gradient(180deg,#2A3446,#0B1220)',
                  border: '1px solid rgba(110,160,255,0.45)',
                  boxShadow:
                    'inset 0 2px 0 rgba(255,255,255,0.22), inset 0 -3px 0 rgba(0,0,0,0.4), 0 0 18px rgba(37,99,235,0.35)',
                }}
              >
                🖱️
              </button>
              <GhostLabel>{t('ghost.mouse')}</GhostLabel>
            </div>

            {/* COPY/PASTE tile — low at the desk's right corner */}
            <div className="absolute bottom-5 right-3 z-10 flex flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={() => void stageCopy()}
                data-testid="stage-copy"
                aria-label="Copy page link"
                className="grid h-12 w-12 cursor-pointer place-items-center rounded-2xl text-white transition active:scale-95"
                style={{
                  background: 'linear-gradient(180deg,#2A3446,#0B1220)',
                  border: '1px solid rgba(110,160,255,0.45)',
                  boxShadow:
                    'inset 0 2px 0 rgba(255,255,255,0.22), inset 0 -3px 0 rgba(0,0,0,0.4), 0 0 18px rgba(37,99,235,0.35)',
                }}
              >
                {stageCopied ? <span className="text-[19px]">✓</span> : <Copy size={20} />}
              </button>
              <GhostLabel>{t('ghost.copyPaste')}</GhostLabel>
            </div>
          </div>
          </div>,
          document.body,
        )}
    </div>
  );
};
