/*
 * ComputerGuide — the "Using the computer" sheet (Amendment 9,
 * Oct 24 2026; anatomy sampled from Grok Bot's own guide sheet,
 * studied from the owner's screenshot: grouped sections, an icon
 * per row, one plain instruction per control).
 *
 * Every row describes an ANTHONY control that actually exists in
 * the takeover frame / browser — nothing is copied as a claim.
 * Where Grok's sheet lists a capability our takeover doesn't have
 * yet (the clipboard bridge, trackpad mode), the sheet either
 * labels it IN DEVELOPMENT in place (clipboard — the owner ordered
 * it named as a feature) or leaves it out entirely (trackpad —
 * named as a gap in REPORT.md instead).
 *
 * First-entry law: the sheet opens by itself the first time a user
 * enters takeover, is dismissible in one tap, and is remembered —
 * it never nags again unless the user taps the ? themselves.
 */

import {
  ClipboardCopy,
  ClipboardPaste,
  Hand,
  Keyboard,
  MousePointer,
  MousePointerClick,
  Move,
  X,
  ZoomIn,
} from 'lucide-react';
import AntAvatar from './AntAvatar';

const GUIDE_SEEN_KEY = 'anthony_asi_guide_seen_v1';

export function guideSeen(): boolean {
  try {
    return window.localStorage.getItem(GUIDE_SEEN_KEY) === '1';
  } catch {
    return true; // storage blocked — never nag
  }
}

export function markGuideSeen(): void {
  try {
    window.localStorage.setItem(GUIDE_SEEN_KEY, '1');
  } catch {
    /* best-effort */
  }
}

interface Row {
  icon: React.ReactNode;
  title: string;
  body: string;
  soon?: boolean;
}

const SECTIONS: { title: string; rows: Row[] }[] = [
  {
    title: 'Moving around',
    rows: [
      {
        icon: <MousePointerClick size={19} />,
        title: 'Watch, then drive',
        body: 'When the Bot opens a page, you start out watching. The bar at the top always says who’s driving — it never disappears.',
      },
      {
        icon: <Hand size={19} />,
        title: 'Take control',
        body: 'Tap the address bar, the back and forward arrows, or follow a link — you’re driving. The bar flips to “You’re driving.” There’s no mode to switch on.',
      },
      {
        icon: <Move size={19} />,
        title: 'Scroll',
        body: 'Drag or flick on the page, like any site. The Reader scrolls the same way.',
      },
      {
        icon: <MousePointer size={19} />,
        title: 'Press and hold',
        body: 'On a live page, holding a link or an image brings up the page’s own menu, where the site offers one.',
      },
      {
        icon: <ZoomIn size={19} />,
        title: 'Zoom',
        body: 'Tap the zoom button in the top bar to blow the page up, then drag to pan around it. Tap again to fit it back to your screen.',
      },
    ],
  },
  {
    title: 'Typing and the clipboard',
    rows: [
      {
        icon: <Keyboard size={19} />,
        title: 'Type',
        body: 'Tap any field on a live page and your keyboard opens right there. The Reader is read-only — switch to Live page when you need to type.',
      },
      {
        icon: <ClipboardCopy size={19} />,
        title: 'Copy to phone',
        body: 'Text the Bot copies, delivered to your phone’s clipboard.',
        soon: true,
      },
      {
        icon: <ClipboardPaste size={19} />,
        title: 'Paste from phone',
        body: 'What you copied on your phone, pasted straight into the Bot’s page.',
        soon: true,
      },
    ],
  },
];

export default function ComputerGuide({
  open,
  onClose,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  /** Present only inside a live takeover: the sheet's own hand-back. */
  onDone?: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-black/60 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Using the computer"
      data-testid="computer-guide"
      onClick={onClose}
    >
      <div
        className="max-h-[88vh] w-full max-w-[430px] overflow-y-auto rounded-t-[24px] bg-[#0B1226] p-5 pb-7 ring-1 ring-white/10 sm:rounded-[24px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3">
          <AntAvatar shape="round" color="#111827" size={38} chief />
          <h2 className="flex-1 text-[19px] font-extrabold text-white">Using the computer</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            data-testid="guide-close"
            className="grid h-11 w-11 place-items-center rounded-full text-slate-300 ring-1 ring-white/15 transition hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        {SECTIONS.map((section) => (
          <div key={section.title} className="mt-6">
            <h3 className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-royal-300">
              {section.title}
            </h3>
            <div className="mt-2.5 grid gap-2">
              {section.rows.map((row) => (
                <div
                  key={row.title}
                  className="flex gap-3 rounded-[16px] px-3.5 py-3"
                  style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)' }}
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-royal-200" style={{ background: 'rgba(37,99,235,0.18)' }}>
                    {row.icon}
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 text-[14px] font-bold text-white">
                      {row.title}
                      {row.soon && (
                        <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider text-amber-300 ring-1 ring-amber-400/40">
                          In development
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block text-[12.5px] leading-relaxed text-slate-400">
                      {row.body}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}

        {/* Handing it back — always the last word (owner's sample law) */}
        <div className="mt-6">
          <h3 className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-royal-300">
            Handing it back
          </h3>
          <div
            className="mt-2.5 rounded-[16px] px-3.5 py-3.5"
            style={{ background: 'rgba(5,150,105,0.10)', border: '1px solid rgba(5,150,105,0.35)' }}
          >
            <p className="flex items-center gap-2 text-[14px] font-bold text-white">
              <Hand size={17} /> I’m done
            </p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-slate-300">
              The white button never leaves the bottom of the screen. Tap it when the Bot is
              waiting on you — a sign-in, an approval, anything hands-on.{' '}
              <strong className="text-white">
                Leaving without tapping it leaves the Bot waiting.
              </strong>
            </p>
            {onDone && (
              <button
                type="button"
                onClick={onDone}
                data-testid="guide-done"
                className="mt-3 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-white text-[14.5px] font-extrabold text-[#0A0F1E] transition active:scale-[0.99]"
              >
                <Hand size={16} /> I’m done — hand back
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
