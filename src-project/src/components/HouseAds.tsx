/**
 * HouseAds — the in-house ad card system (client renderer).
 *
 * There is NO ad network in this app. These cards are first-party:
 * house promos for our own Crazy Town store, plus partner (affiliate)
 * cards IF the owner has configured his links server-side. Everything
 * shown here comes from the server feed (/api/ads, lib/ads.ts), which
 * is tier-resolved server-side: owner sees none of this, premium sees
 * no pop-ups, free/guest gets the timed rotation. This component
 * cannot widen what the server sent — no feed, no ads.
 *
 * Pop-up discipline (APP-STANDARD §2): scheduled at natural breaks on
 * the server policy timer, dismissible, frequency-capped per session —
 * never a mid-task interstitial wall: it's a small card in the corner,
 * the app stays fully usable around it.
 *
 * PARTNER PLACEMENT (owner ruling, Oct 25 2026 — from his own phone on
 * the live white-system build): the old partner RAIL — a big fixed card
 * row across the bottom of the chat — is GONE. Partner cards are never
 * part of the message stream or its bottom band again, on any tier.
 * In their place, PartnerPopup: ONE slim mini-card that pops up at the
 * TOP of the chat when a session begins, steps back on its own after a
 * few seconds, and returns only every so often (server interval +
 * session cap), never while a reply is streaming. The × silences it
 * for the rest of the session. "Give people space and time to use app."
 */
import React, { useEffect, useRef, useState } from 'react';
import { X, ExternalLink, Store, Handshake } from 'lucide-react';
import { fetchAdFeed, NO_ADS, type AdCardData, type AdFeedData } from '../lib/ads';
import { popupSlot, POPUP_RETRY_MS } from '../lib/popupSlot';

/* Test-build timing flag (same build-time constant PartnerPopup
 * uses; never set in the shipped build). */
const ADS_TEST = import.meta.env.VITE_AA_ADS_TEST === '1';

/* ---- Creative rotation (owner ruling, Oct 25 2026 — "not the
 * stuck lions… so many other designs") ------------------------------
 * The feed already carries DISTINCT designs (house: lion, dragon,
 * serpent, store banner; partners: one card per brand). The client
 * used to always open on index 0 — the lion — every session. Now
 * the starting card rotates across sessions (the last-shown id is
 * remembered locally and the next session opens on the NEXT design),
 * appearances advance one card at a time, and no creative ever
 * repeats back-to-back within a session. */
function rotatingStart(ids: string[], storageKey: string): number {
  if (ids.length <= 1) return 0;
  try {
    const last = window.localStorage.getItem(storageKey);
    const li = last ? ids.indexOf(last) : -1;
    if (li >= 0) return (li + 1) % ids.length;
  } catch {
    /* storage unavailable — fall through to the fresh-profile start */
  }
  // Fresh profile: open on the SECOND design, so the first card in
  // the list is never the default face a new user meets.
  return ids.length > 1 ? 1 : 0;
}

function rememberShown(storageKey: string, id: string): void {
  try {
    window.localStorage.setItem(storageKey, id);
  } catch {
    /* private mode etc. — rotation just restarts next session */
  }
}

/* Partner brand art (owner ruling, Oct 25 2026 ~17:02 — "Icons
 * don't have ad images"): partner cards carry REAL images — each
 * partner's own official brand art, bundled as LOCAL assets (no
 * runtime hotlinks). Venice also carries its official loop video.
 * The letter tile below survives ONLY as the load-failure fallback.
 * Sources are recorded in UIFIX2-BUILD-NOTES.md. */
const BRAND_ART: {
  match: string;
  src: string;
  video?: string;
  fit?: 'cover' | 'contain';
  pos?: string;
  bg: string;
}[] = [
  { match: 'venice', src: '/ads/partners/venice.webp', video: '/ads/partners/venice-loop.mp4', bg: '#000000' },
  { match: 'hostinger', src: '/ads/partners/hostinger.png', bg: '#673de6' },
  { match: 'square', src: '/ads/partners/square-logo.svg', fit: 'contain', bg: '#ffffff' },
  { match: 'swagbucks', src: '/ads/partners/swagbucks.svg', fit: 'contain', bg: '#ffffff' },
];

function brandArt(card: AdCardData) {
  const title = (card.title || '').toLowerCase();
  return BRAND_ART.find((b) => title.includes(b.match));
}

/* Fallback tiles (image failed to load): a text-forward brand tile —
 * the partner's initial on its brand-tinted gradient. Unknown
 * partners get a stable palette color hashed from the title. */
const BRAND_TILES: { match: string; bg: string; mark: string }[] = [
  { match: 'venice', bg: 'linear-gradient(135deg,#0B0F19,#3F4756)', mark: 'V' },
  { match: 'hostinger', bg: 'linear-gradient(135deg,#5025D1,#8B5CF6)', mark: 'h' },
  { match: 'square', bg: 'linear-gradient(135deg,#006AFF,#00B2FF)', mark: 'S' },
  { match: 'swagbucks', bg: 'linear-gradient(135deg,#3166F6,#083AC4)', mark: 'S' },
];
const TILE_PALETTE = ['#2456E6', '#E05E00', '#177A43', '#7A2BE0', '#0E7490', '#B42318'];

function brandLook(card: AdCardData): { bg: string; mark: string } {
  const title = card.title || '';
  const known = BRAND_TILES.find((b) => title.toLowerCase().includes(b.match));
  let bg = known?.bg;
  if (!bg) {
    let h = 0;
    for (let i = 0; i < title.length; i++) h = (h * 31 + title.charCodeAt(i)) >>> 0;
    const c = TILE_PALETTE[h % TILE_PALETTE.length];
    bg = `linear-gradient(135deg, ${c}, ${c}BB)`;
  }
  const mark = known?.mark ?? (title.trim().charAt(0).toUpperCase() || '✦');
  return { bg, mark };
}

function BrandTile({ card }: { card: AdCardData }) {
  const { bg, mark } = brandLook(card);
  return (
    <span
      aria-hidden="true"
      className="w-14 h-14 rounded-lg shrink-0 grid place-items-center text-white text-[24px] font-extrabold shadow-inner"
      style={{ background: bg }}
    >
      {mark}
    </span>
  );
}

/* The big pop-up's media area for an AFFILIATE card (a popup-* partner
 * slot rides the house rotation): a text-forward brand panel — never
 * a store photo. FALLBACK ONLY since the real-art ruling: used when a
 * partner has no bundled art or the art fails to load. */
function BrandPanel({ card }: { card: AdCardData }) {
  const { bg, mark } = brandLook(card);
  return (
    <div className="w-full h-36 grid place-items-center rounded-t-2xl" style={{ background: bg }} aria-label={card.title}>
      <span aria-hidden="true" className="text-white/95 text-[64px] leading-none font-extrabold drop-shadow">
        {mark}
      </span>
    </div>
  );
}

/* The partner mini-card's image rail: the partner's REAL official
 * logo (bundled local asset — Square's extracted LogoJewel glyph,
 * Hostinger's official lockup, Venice's official mark art,
 * Swagbucks' official logo file), full-height at the card's left
 * edge. Logo-forward per the owner's sharpening (Oct 25 2026):
 * no letter tiles, no generic art. Any load failure steps back to
 * the letter tile as an error state only. */
function BrandArtTile({ card }: { card: AdCardData }) {
  const art = brandArt(card);
  const [failed, setFailed] = useState(false);
  if (!art || failed) return <BrandTile card={card} />;
  return (
    <span
      aria-hidden="true"
      className="relative block w-[116px] shrink-0 self-stretch overflow-hidden rounded-l-2xl"
      style={{ background: art.bg }}
    >
      <img
        src={art.src}
        alt=""
        loading="lazy"
        onError={() => setFailed(true)}
        className={`absolute inset-0 h-full w-full ${art.fit === 'contain' ? 'object-contain p-2.5' : 'object-cover'}`}
        style={art.pos ? { objectPosition: art.pos } : undefined}
      />
    </span>
  );
}

/* The big pop-up's affiliate media area with real art (video where the
 * partner's official creative exists). Fallback: the letter panel. */
function BrandArtPanel({ card }: { card: AdCardData }) {
  const art = brandArt(card);
  const [failed, setFailed] = useState(false);
  if (!art || failed) return <BrandPanel card={card} />;
  return (
    <div className="relative w-full h-36 overflow-hidden rounded-t-2xl" style={{ background: art.bg }} aria-label={card.title}>
      {art.video ? (
        <video
          src={art.video}
          poster={art.src}
          autoPlay
          muted
          loop
          playsInline
          aria-label={card.title}
          onError={() => setFailed(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <img
          src={art.src}
          alt={card.title}
          loading="lazy"
          onError={() => setFailed(true)}
          className={`absolute inset-0 h-full w-full ${art.fit === 'contain' ? 'object-contain p-5' : 'object-cover'}`}
          style={art.pos ? { objectPosition: art.pos } : undefined}
        />
      )}
    </div>
  );
}

function CardMedia({ card, tall }: { card: AdCardData; tall?: boolean }) {
  const cls = `w-full ${tall ? 'h-48' : 'h-36'} object-cover rounded-t-2xl`;
  if (card.video) {
    return (
      <video
        className={cls}
        src={card.video}
        poster={card.poster}
        autoPlay
        muted
        loop
        playsInline
        aria-label={card.title}
      />
    );
  }
  return (
    <img
      className={`${cls} animate-[aa-kenburns_14s_ease-in-out_infinite_alternate]`}
      src={card.poster}
      alt={card.title}
      loading="lazy"
    />
  );
}

function LabelChip({ card }: { card: AdCardData }) {
  const isAffiliate = card.kind === 'affiliate';
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-black/70 backdrop-blur px-2 py-0.5 text-[10px] font-semibold tracking-wide text-amber-300 border border-amber-300/30">
      {isAffiliate ? <Handshake size={11} /> : <Store size={11} />}
      {card.label}
    </span>
  );
}

export const HouseAdPopup: React.FC<{ sessionKey: string }> = ({ sessionKey }) => {
  const [feed, setFeed] = useState<AdFeedData>(NO_ADS);
  const [visible, setVisible] = useState(false);
  const [index, setIndex] = useState(0);
  const shownRef = useRef(0);
  const timers = useRef<number[]>([]);
  /* Amendment 5: this pop-up shares ONE slot with PartnerPopup —
   * it may only appear while holding the slot (lib/popupSlot). */
  const holdingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    shownRef.current = 0;
    setIndex(0);
    setVisible(false);
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];

    fetchAdFeed().then((f) => {
      if (cancelled) return;
      setFeed(f);
      if (!f.popupsEnabled || f.popups.length === 0) return;
      // Open on the NEXT design after the one last session ended on —
      // the lion is one stop in the rotation, never the stuck default.
      setIndex(rotatingStart(f.popups.map((c) => c.id), 'aa-house-ad-last'));
      const attemptShow = () => {
        if (cancelled) return;
        if (!popupSlot.tryAcquire('house')) {
          // The partner pop-up holds the slot (or the quiet gap is
          // still running) — wait and try again, never stack.
          timers.current.push(window.setTimeout(attemptShow, POPUP_RETRY_MS));
          return;
        }
        holdingRef.current = true;
        shownRef.current += 1;
        setVisible(true);
      };
      attemptShowRef.current = attemptShow;
      const t = window.setTimeout(
        attemptShow,
        (ADS_TEST ? 3 : Math.max(0, f.policy.firstDelaySec)) * 1000,
      );
      timers.current.push(t);
    });
    return () => {
      cancelled = true;
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current = [];
      if (holdingRef.current) {
        popupSlot.release('house');
        holdingRef.current = false;
      }
    };
  }, [sessionKey]);
  const attemptShowRef = useRef<(() => void) | null>(null);

  const currentCard = feed.popups.length > 0 ? feed.popups[index % feed.popups.length] : undefined;
  useEffect(() => {
    if (visible && currentCard) rememberShown('aa-house-ad-last', currentCard.id);
  }, [visible, currentCard]);

  if (!feed.popupsEnabled || feed.popups.length === 0) return null;
  const card = currentCard;
  if (!visible || !card) return null;

  const dismiss = () => {
    setVisible(false);
    if (holdingRef.current) {
      popupSlot.release('house');
      holdingRef.current = false;
    }
    if (shownRef.current >= feed.policy.maxPerSession) return;
    const t = window.setTimeout(() => {
      setIndex((i) => i + 1);
      attemptShowRef.current?.();
    }, (ADS_TEST ? 9 : Math.max(1, feed.policy.intervalSec)) * 1000);
    timers.current.push(t);
  };

  return (
    <div
      role="complementary"
      aria-label={card.label}
      data-ad-card={card.id}
      className="emoji-box fixed z-40 bottom-[248px] sm:bottom-[148px] inset-x-3 sm:inset-x-auto sm:right-4 sm:w-[330px] rounded-2xl border border-royal-500/30 bg-obsidian-800 animate-fadeIn"
    >
      <div className="relative">
        {card.kind === 'affiliate' ? <BrandArtPanel card={card} /> : <CardMedia card={card} tall />}
        <div className="absolute top-2 left-2">
          <LabelChip card={card} />
        </div>
        {card.price && (
          <span className="absolute bottom-2 right-2 rounded-md bg-black/70 backdrop-blur px-2 py-0.5 text-xs font-bold text-white">
            {card.price}
          </span>
        )}
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss ad"
          className="absolute top-2 right-2 rounded-full bg-black/70 backdrop-blur p-1.5 text-white/90 hover:text-white hover:bg-black/90 transition"
        >
          <X size={14} />
        </button>
      </div>
      <div className="p-3">
        <p className="text-sm font-bold text-white leading-snug">{card.title}</p>
        <p className="mt-1 text-xs leading-relaxed text-slate-300">{card.blurb}</p>
        {card.disclosure && (
          <p className="mt-1.5 text-[11px] leading-snug text-slate-400">{card.disclosure}</p>
        )}
        <a
          href={card.url}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className="mt-2.5 flex items-center justify-center gap-1.5 rounded-lg bg-royal-600 hover:bg-royal-500 transition px-3 py-2 text-sm font-semibold text-white"
        >
          {card.cta}
          <ExternalLink size={14} />
        </a>
      </div>
    </div>
  );
};

/* ---- Partner pop-up cadence ----------------------------------------
 * The owner's spacing law (Oct 25 2026): appear at the BEGINNING of a
 * session, then only every so often. The "every so often" numbers come
 * from the server policy (intervalSec / maxPerSession) whenever the
 * feed carries them; tiers whose policy is zeroed (premium) fall back
 * to the same tasteful constants the server defaults to (300s / 3).
 * The session-begin pop is the ruling's own timing, so it does NOT
 * wait out the house rotation's firstDelaySec. The VITE_AA_ADS_TEST
 * build flag shortens every timer for the placement QA harness — it
 * is a build-time constant, never set in the shipped build. */
const AA_ADS_TEST = import.meta.env.VITE_AA_ADS_TEST === '1';
const BEGIN_DELAY_SEC = AA_ADS_TEST ? 2 : 8;
const DWELL_SEC = AA_ADS_TEST ? 7 : 16;
const STREAM_RETRY_SEC = AA_ADS_TEST ? 2 : 5;
const TEST_INTERVAL_SEC = 9;
const FALLBACK_INTERVAL_SEC = 300;
const FALLBACK_MAX_PER_SESSION = 3;

/**
 * PartnerPopup — the partner (affiliate) surface after the Oct 25
 * placement ruling. Renders ONLY the rail cards the server feed
 * carries (configured slots only), one at a time, as a slim
 * horizontal mini-card anchored at the top of the chat — clear of the
 * composer, the name box and the Share pill's top-bar seat. Never
 * while a reply is streaming; a dismissal silences it for the rest of
 * the session.
 */
export const PartnerPopup: React.FC<{ sessionKey: string; isStreaming: boolean }> = ({
  sessionKey,
  isStreaming,
}) => {
  const [feed, setFeed] = useState<AdFeedData>(NO_ADS);
  const [visibleIndex, setVisibleIndex] = useState<number | null>(null);
  const shownRef = useRef(0);
  const startOffsetRef = useRef(0);
  const silencedRef = useRef(false);
  const streamingRef = useRef(isStreaming);
  const visibleRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    streamingRef.current = isStreaming;
  }, [isStreaming]);

  useEffect(() => {
    let cancelled = false;
    shownRef.current = 0;
    silencedRef.current = false;
    visibleRef.current = false;
    setVisibleIndex(null);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = null;

    fetchAdFeed().then((f) => {
      if (cancelled) return;
      setFeed(f);
      if (f.rail.length === 0) return;

      startOffsetRef.current = rotatingStart(
        f.rail.map((c) => c.id),
        'aa-partner-ad-last',
      );
      const intervalSec = AA_ADS_TEST
        ? TEST_INTERVAL_SEC
        : f.policy.intervalSec > 0
          ? f.policy.intervalSec
          : FALLBACK_INTERVAL_SEC;
      const maxPerSession =
        f.policy.maxPerSession > 0 ? f.policy.maxPerSession : FALLBACK_MAX_PER_SESSION;

      const plan = (delaySec: number, fn: () => void) => {
        if (timerRef.current !== null) window.clearTimeout(timerRef.current);
        timerRef.current = window.setTimeout(() => {
          timerRef.current = null;
          if (!cancelled) fn();
        }, delaySec * 1000);
      };

      const retreat = () => {
        visibleRef.current = false;
        popupSlot.release('partner');
        setVisibleIndex(null);
        if (!silencedRef.current && shownRef.current < maxPerSession) {
          plan(intervalSec, show);
        }
      };
      // Timer callbacks read the latest retreat/show through refs so a
      // streaming transition can re-plan without stale closures.
      retreatRef.current = retreat;

      const show = () => {
        if (silencedRef.current || shownRef.current >= maxPerSession) return;
        if (streamingRef.current) {
          // Never over a streaming reply — check again in a few seconds.
          plan(STREAM_RETRY_SEC, show);
          return;
        }
        if (!popupSlot.tryAcquire('partner')) {
          // Amendment 5: the house pop-up holds the one slot (or the
          // quiet gap is running) — wait, never stack two pop-ups.
          plan(POPUP_RETRY_MS / 1000, show);
          return;
        }
        shownRef.current += 1;
        visibleRef.current = true;
        setVisibleIndex((startOffsetRef.current + shownRef.current - 1) % f.rail.length);
        plan(DWELL_SEC, retreat);
      };
      showRef.current = show;

      plan(BEGIN_DELAY_SEC, show);
    });
    return () => {
      cancelled = true;
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = null;
      popupSlot.release('partner');
    };
  }, [sessionKey]);

  const retreatRef = useRef<(() => void) | null>(null);
  const showRef = useRef<(() => void) | null>(null);

  // A reply starting mid-appearance steps the card back at once; the
  // retreat path re-plans the next appearance on the normal interval.
  useEffect(() => {
    if (isStreaming && visibleRef.current) retreatRef.current?.();
  }, [isStreaming]);

  useEffect(() => {
    if (visibleIndex !== null) {
      const c = feed.rail[visibleIndex % Math.max(1, feed.rail.length)];
      if (c) rememberShown('aa-partner-ad-last', c.id);
    }
  }, [visibleIndex, feed]);

  const dismiss = () => {
    silencedRef.current = true;
    visibleRef.current = false;
    popupSlot.release('partner');
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    setVisibleIndex(null);
  };

  if (visibleIndex === null) return null;
  const card = feed.rail[visibleIndex % Math.max(1, feed.rail.length)];
  if (!card) return null;

  return (
    <div
      role="complementary"
      aria-label={card.label}
      data-testid="partner-popup"
      data-ad-card={card.id}
      className="fixed z-40 top-[66px] inset-x-3 sm:inset-x-auto sm:left-[312px] sm:w-[344px] animate-fadeIn"
    >
      <div className="emoji-box relative rounded-2xl border border-royal-500/30 bg-obsidian-800">
        <a
          href={card.url}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className="flex items-stretch"
        >
          <BrandArtTile card={card} />
          <span className="min-w-0 flex-1 p-2.5 pl-3 pr-9">
            <span className="flex items-center gap-1.5">
              <LabelChip card={card} />
              {card.price && (
                <span className="text-[11px] font-bold text-white">{card.price}</span>
              )}
            </span>
            <span className="mt-1 block text-[13px] font-bold text-white leading-snug truncate">
              {card.title}
            </span>
            <span className="block text-[11px] leading-snug text-slate-300 line-clamp-1">
              {card.blurb}
            </span>
            {card.disclosure && (
              <span className="mt-0.5 block text-[9.5px] leading-tight text-slate-400">
                {card.disclosure}
              </span>
            )}
          </span>
        </a>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss"
          data-testid="partner-popup-dismiss"
          className="absolute top-1.5 right-1.5 rounded-full bg-black/60 backdrop-blur p-1.5 text-white/90 hover:text-white hover:bg-black/85 transition cursor-pointer"
        >
          <X size={13} />
        </button>
      </div>
    </div>
  );
};
