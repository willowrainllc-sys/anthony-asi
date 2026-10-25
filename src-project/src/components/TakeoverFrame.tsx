/*
 * TakeoverFrame — the Anthony ASI frame around a foreign viewport
 * (takeover amendment, Oct 24 2026). The owner's verdict on the bare
 * takeover view: "this is THEIR UI — what about mine?"
 *
 * The rule: the foreign page stays foreign — never reskinned, never
 * branded. OUR layer is everything around it:
 *   1. a slim state bar that never disappears while the session is
 *      live — the ARES Ant visual + who is driving + what this session
 *      is ("You're driving · github.com sign-in" / "Bot is driving");
 *   2. a viewport presented properly on mobile: fit-to-width by
 *      default, with a deliberate Zoom toggle (150% + pan by scroll)
 *      instead of a shrunken desktop floating in black space;
 *   3. the exit that is always reachable: a sticky bottom bar whose
 *      "I'm done — hand back" control sits in thumb reach at all times.
 *
 * All state is passed in from the hosting surface and reflects the
 * real session; the frame invents nothing. Portable by design: the
 * same component frames the Browser screen's live page here, and the
 * connector sign-in takeover card when that surface's source lands.
 */

import { useEffect, useState, type ReactNode } from 'react';
import { CircleHelp, Hand, ZoomIn, ZoomOut } from 'lucide-react';
import AresVisual, { type AresState } from './AresVisual';
import ComputerGuide, { guideSeen, markGuideSeen } from './ComputerGuide';

export type TakeoverDriver = 'bot' | 'you';
export type TakeoverZoom = 'fit' | 'zoom';

export default function TakeoverFrame({
  driver,
  host,
  kind = 'page',
  guest,
  aresState,
  zoomable = false,
  zoom = 'fit',
  onToggleZoom,
  onDone,
  doneLabel = "I'm done — hand back",
  secondary,
  children,
}: {
  driver: TakeoverDriver;
  /** Host of the foreign page, e.g. "github.com". */
  host: string;
  /** 'signin' when the page is an auth/sign-in page. */
  kind?: 'page' | 'signin';
  /** When the guest is a named bot (Amendment 5): its OWN official
   *  logo + exact name ride the state bar — the guest card inside
   *  our frame. Logo is rendered untouched. */
  guest?: { name: string; logo: string; logoTileBg: string };
  aresState: AresState;
  zoomable?: boolean;
  zoom?: TakeoverZoom;
  onToggleZoom?: () => void;
  /** The hand-back action (leaves the session view). */
  onDone: () => void;
  doneLabel?: string;
  secondary?: ReactNode;
  children: ReactNode;
}) {
  const you = driver === 'you';
  // The guide (Amendment 9): opens by itself the FIRST time a user
  // enters takeover, is remembered, and after that lives behind the
  // ? in this bar — help where the confusion happens.
  const [guideOpen, setGuideOpen] = useState(false);
  useEffect(() => {
    if (!guideSeen()) setGuideOpen(true);
  }, []);
  const closeGuide = () => {
    markGuideSeen();
    setGuideOpen(false);
  };
  return (
    <div data-testid="takeover-frame">
      <ComputerGuide open={guideOpen} onClose={closeGuide} onDone={onDone} />
      {/* 1 — the state bar: our presence, pinned for the whole session */}
      <div
        data-testid="takeover-bar"
        className="sticky top-2 z-30 mt-4 flex items-center gap-3 rounded-[18px] px-3 py-2"
        style={{
          background: 'rgba(7,10,20,0.94)',
          border: '1px solid rgba(59,130,246,0.45)',
          backdropFilter: 'blur(8px)',
          boxShadow: '0 10px 30px rgba(0,0,0,0.45)',
        }}
      >
        <AresVisual state={aresState} variant="mini" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-extrabold leading-tight text-white">
            {you ? "You're driving" : 'Bot is driving'}
          </span>
          <span className="block truncate text-[12px] leading-tight text-[#94A3B8]">
            {host}
            {kind === 'signin' ? ' · sign-in' : ' · live session'}
          </span>
        </span>
        {guest && (
          <span
            className="flex shrink-0 items-center gap-1.5 rounded-full py-1 pl-1 pr-2.5"
            style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.14)' }}
            data-testid="takeover-guest"
          >
            <img
              src={guest.logo}
              alt={`${guest.name} logo`}
              className="h-[20px] w-[20px] rounded-[5px] object-cover"
              style={{ background: guest.logoTileBg }}
            />
            <span className="text-[11.5px] font-bold text-white">{guest.name}</span>
          </span>
        )}
        <span
          className="shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white"
          style={{ background: you ? '#059669' : '#2563EB' }}
        >
          {you ? 'You' : 'Bot'}
        </span>
        {zoomable && onToggleZoom && (
          <button
            type="button"
            onClick={onToggleZoom}
            data-testid="takeover-zoom"
            aria-label={zoom === 'fit' ? 'Zoom the page in' : 'Fit the page to width'}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-white transition active:scale-95"
            style={{ background: 'rgba(59,130,246,0.22)', border: '1px solid rgba(59,130,246,0.5)' }}
          >
            {zoom === 'fit' ? <ZoomIn size={17} /> : <ZoomOut size={17} />}
          </button>
        )}
        <button
          type="button"
          onClick={() => setGuideOpen(true)}
          data-testid="takeover-help"
          aria-label="Using the computer — help"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-white transition active:scale-95"
          style={{ background: 'rgba(59,130,246,0.22)', border: '1px solid rgba(59,130,246,0.5)' }}
        >
          <CircleHelp size={17} />
        </button>
      </div>

      {/* 2 — the viewport: foreign page, presented on purpose */}
      {zoomable ? (
        <div
          className="mt-3 overflow-x-auto rounded-[20px] border border-white/10 bg-black"
          data-testid="takeover-viewport"
        >
          <div style={{ width: zoom === 'zoom' ? '150%' : '100%' }}>{children}</div>
        </div>
      ) : (
        children
      )}

      {/* 3 — the exit: sticky, thumb-reach, always there */}
      <div className="sticky bottom-3 z-30 mt-3 flex gap-2">
        <button
          type="button"
          onClick={onDone}
          data-testid="takeover-done"
          className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-full bg-white text-[15px] font-extrabold text-[#0A0F1E] shadow-[0_12px_32px_rgba(0,0,0,0.5)] transition active:scale-[0.98]"
        >
          <Hand size={17} /> {doneLabel}
        </button>
        {secondary}
      </div>
    </div>
  );
}
