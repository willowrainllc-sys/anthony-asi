import React from 'react';
import { useLang, type DictKey } from '../lib/lang';

export type AppTab = 'chat' | 'feed' | 'ideas' | 'goals' | 'library';

/**
 * COLOR EMOJI-STYLE tab buttons (owner ruling, Oct 25 2026 — his
 * reference-shot amendment): the five tabs wear colorful emoji-style
 * glyphs on tinted tiles, never gray/black line icons. AA's own picks
 * and colors; the structure mirrors the reference, the expression is
 * ours. Tints key off the ASI kit crew palette.
 */
const TABS: { id: AppTab; img: string; labelKey: DictKey; tint: string; tintActive: string; ink: string }[] = [
  { id: 'chat', img: '/images/emoji/tab-chat.png', labelKey: 'tab.chat', tint: 'rgba(36,86,230,.12)', tintActive: 'rgba(36,86,230,.28)', ink: '#2456E6' },
  { id: 'feed', img: '/images/emoji/tab-feed.png', labelKey: 'tab.feed', tint: 'rgba(255,122,26,.13)', tintActive: 'rgba(255,122,26,.30)', ink: '#E05E00' },
  { id: 'ideas', img: '/images/emoji/tab-ideas.png', labelKey: 'tab.ideas', tint: 'rgba(245,176,0,.16)', tintActive: 'rgba(245,176,0,.34)', ink: '#9A6B00' },
  { id: 'goals', img: '/images/emoji/tab-goals.png', labelKey: 'tab.goals', tint: 'rgba(34,163,85,.13)', tintActive: 'rgba(34,163,85,.30)', ink: '#177A43' },
  { id: 'library', img: '/images/emoji/tab-library.png', labelKey: 'tab.library', tint: 'rgba(139,61,255,.12)', tintActive: 'rgba(139,61,255,.28)', ink: '#7A2BE0' },
];

/**
 * Five-tab row — Chat · Feed · Ideas · Goals · Library. In the chat
 * layout it sits in the BOTTOM STACK directly under the composer and
 * directly above the black name box (owner flip law, Oct 25 2026);
 * on the other surfaces it stays the bottom navigation row. Every
 * tab is wired to a real view over the app's own data (App.tsx) —
 * no decorative tabs.
 */
export const TabBar: React.FC<{
  tab: AppTab;
  onSelect: (tab: AppTab) => void;
  needsYouCount?: number;
}> = ({ tab, onSelect, needsYouCount }) => {
  const { t } = useLang();
  return (
    <nav
      data-testid="tab-bar"
      aria-label="Main tabs"
      className="glass-chrome shrink-0 z-30 border-t border-white/10 flex items-stretch justify-around px-1.5 pt-1.5"
      style={{ paddingBottom: 'max(8px, env(safe-area-inset-bottom))' }}
    >
      {TABS.map(({ id, img, labelKey, tint, tintActive, ink }) => {
        const active = tab === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onSelect(id)}
            data-testid={`tab-${id}`}
            aria-current={active ? 'page' : undefined}
            className="relative flex flex-col items-center justify-center gap-[3px] min-w-[58px] min-h-[52px] px-2 rounded-2xl cursor-pointer transition-colors hover:bg-white/5"
          >
            <span
              aria-hidden="true"
              className="grid place-items-center w-[34px] h-[34px] rounded-[12px] text-[19px] leading-none transition-transform"
              style={{
                background: active ? tintActive : tint,
                boxShadow: active ? `inset 0 0 0 1.5px ${ink}55` : 'inset 0 0 0 1px rgba(255,255,255,.07)',
                transform: active ? 'scale(1.06)' : undefined,
              }}
            >
              <img
                src={img}
                alt=""
                className="h-[30px] w-[30px] object-contain drop-shadow-[0_3px_5px_rgba(0,0,0,0.3)]"
              />
            </span>
            <span
              className="text-[10.5px] leading-none"
              style={{ color: active ? ink : '#94A3B8', fontWeight: active ? 800 : 600 }}
            >
              {t(labelKey)}
            </span>
            {id === 'feed' && typeof needsYouCount === 'number' && needsYouCount > 0 && (
              <span className="absolute top-1 right-2 rounded-full bg-amber-400 px-1.5 py-px text-[9.5px] font-extrabold text-black">
                {needsYouCount}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
};
