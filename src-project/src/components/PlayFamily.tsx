/**
 * PlayFamily — the Willow Rain app family on Google Play (Oct 30, 2026).
 *
 * Two surfaces, both in the app's existing patterns:
 *  - PlayFeedCard: a dismissible announcement at the top of the Feed —
 *    the app's own news surface. One card, dismisses for good
 *    (localStorage), never a pop-up, never in the chat stream.
 *  - PlaySidebarBlock: the badge list in the Sidebar's Ecosystem
 *    section, under the house's own link rows.
 *
 * Every link goes to the app's real, verified-live Google Play listing.
 * My Town 360 is NOT listed here — it is still in Play review, and
 * nothing in this app claims otherwise.
 */
import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useLang } from '../lib/lang';

export const PLAY_APPS: { name: string; url: string }[] = [
  { name: 'Anthony Asi', url: 'https://play.google.com/store/apps/details?id=com.anthonyasi.app' },
  { name: 'flik Mobile', url: 'https://play.google.com/store/apps/details?id=com.flikmobile.app' },
  { name: 'Crazy Town Clothing Co.', url: 'https://play.google.com/store/apps/details?id=com.crazytownclothing.app' },
  { name: 'Obsidian City', url: 'https://play.google.com/store/apps/details?id=city.obsidian' },
  { name: 'Willow Rain Services', url: 'https://play.google.com/store/apps/details?id=com.willowraincompanycleaning.app' },
];

export const PlayMark: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true" style={{ flex: 'none' }}>
    <polygon fill="#00D9FF" points="64,32 240,256 64,480" />
    <polygon fill="#00F076" points="64,32 448,208 240,256" />
    <polygon fill="#FFCE00" points="64,480 240,256 448,304" />
    <polygon fill="#FF3A44" points="240,256 448,208 448,304" />
  </svg>
);

export const PlayBadge: React.FC<{ name: string; url: string; compact?: boolean }> = ({ name, url, compact }) => (
  <a
    href={url}
    target="_blank"
    rel="noopener noreferrer"
    aria-label={`Get ${name} on Google Play`}
    className="inline-flex items-center gap-2.5 rounded-[10px] bg-[#0a0a0b] text-white no-underline transition hover:-translate-y-px hover:shadow-lg"
    style={{ padding: compact ? '6px 11px 6px 9px' : '8px 14px 8px 12px', border: '1px solid rgba(127,127,140,.35)' }}
  >
    <PlayMark size={compact ? 17 : 21} />
    <span className="flex flex-col" style={{ lineHeight: 1.12 }}>
      <span style={{ fontSize: compact ? 8 : 9.5, letterSpacing: '.14em', fontWeight: 600, opacity: 0.85 }}>GET IT ON</span>
      <span style={{ fontSize: compact ? 13 : 15.5, fontWeight: 700 }}>Google Play</span>
    </span>
  </a>
);

const NOTE_KEY = 'aa-play-note-v1';

export const PlayFeedCard: React.FC = () => {
  const { t } = useLang();
  const [gone, setGone] = useState<boolean>(() => {
    try { return !!window.localStorage.getItem(NOTE_KEY); } catch { return false; }
  });
  if (gone) return null;
  const dismiss = () => {
    try { window.localStorage.setItem(NOTE_KEY, '1'); } catch { /* private mode — session-only dismissal */ }
    setGone(true);
  };
  return (
    <div className="matte-card relative mb-2.5 rounded-3xl p-4" data-testid="play-family-card">
      <button
        type="button"
        onClick={dismiss}
        aria-label={t('apps.dismiss')}
        className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full text-slate-400 transition hover:bg-white/10 hover:text-white"
      >
        <X size={15} />
      </button>
      <p className="pr-8 text-[14.5px] font-bold text-white">{t('apps.feedTitle')}</p>
      <p className="mt-1 pr-2 text-[12.5px] leading-relaxed text-slate-400">{t('apps.feedBody')}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {PLAY_APPS.map((a) => (
          <span key={a.url} className="inline-flex flex-col items-start gap-1">
            <PlayBadge name={a.name} url={a.url} compact />
            <span className="pl-1 text-[10.5px] font-semibold text-slate-500">{a.name}</span>
          </span>
        ))}
      </div>
    </div>
  );
};

export const PlaySidebarBlock: React.FC = () => {
  const { t } = useLang();
  return (
    <div data-testid="play-family-sidebar">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 px-2 mt-3 mb-1.5">{t('apps.sideTitle')}</p>
      <div className="flex flex-col items-start gap-2 px-2 pb-1">
        {PLAY_APPS.map((a) => (
          <PlayBadge key={a.url} name={a.name} url={a.url} compact />
        ))}
      </div>
    </div>
  );
};
