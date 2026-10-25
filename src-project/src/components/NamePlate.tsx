import React, { useEffect, useState } from 'react';

/**
 * The bottom NAME BOX — AA's signature plate (owner order Oct 25
 * 2026, white-system build), now a LIVE CREW TERMINAL (owner order
 * Oct 25 2026 ~17:07): the black plate carries the name in terminal
 * letters, and under it the crew's REAL activity rolls in the ants'
 * own colors — task lifecycle, approvals waiting, the reply being
 * written. The feed is built by App from the app's actual state
 * (lib/ants.ts tasks + approvals); the plate invents nothing. When
 * nothing is happening, the single quiet status line shows, exactly
 * as before. Tap the feed to expand the full roll (max 8 lines).
 * Styles live in index.css (.aa-nameplate) so the theme layers can
 * never recolor it.
 */
export interface PlateFeedLine {
  id: string;
  text: string;
  /** the owning ant's crew color */
  color: string;
}

export const NamePlate: React.FC<{
  statusLine: string;
  feed?: PlateFeedLine[];
  /** Agent display name (owner-editable in the Profile Hub). */
  name?: string;
  /** The name is the door to the Agent Profile Hub. */
  onOpenProfile?: () => void;
}> = ({ statusLine, feed, name, onOpenProfile }) => {
  const lines = feed ?? [];
  const [expanded, setExpanded] = useState(false);
  const [offset, setOffset] = useState(0);

  // The roll: when more lines exist than the plate shows, the
  // 3-line window advances every few seconds.
  useEffect(() => {
    if (expanded || lines.length <= 3) return;
    const iv = window.setInterval(
      () => setOffset((o) => (o + 1) % lines.length),
      4000,
    );
    return () => window.clearInterval(iv);
  }, [expanded, lines.length]);

  const visible =
    lines.length <= 3 || expanded
      ? lines
      : [0, 1, 2].map((i) => lines[(offset + i) % lines.length]);

  return (
    <div className="px-3 pb-3 pt-1.5 sm:px-4 shrink-0 z-20">
      <div className="aa-nameplate mx-auto max-w-[700px]" data-testid="name-plate">
        <svg
          className="aa-nameplate-wave"
          viewBox="0 0 276 22"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0 11 L18 11 L24 4 L30 18 L36 11 L74 11 L80 2 L87 20 L93 11 L132 11 L138 5 L144 17 L150 11 L188 11 L194 3 L201 19 L207 11 L246 11 L252 6 L258 16 L264 11 L276 11"
            fill="none"
            strokeWidth="1.6"
          />
        </svg>
        {onOpenProfile ? (
          <button
            type="button"
            onClick={onOpenProfile}
            data-testid="name-plate-profile"
            className="aa-nameplate-name block w-full cursor-pointer"
            style={{ background: 'none', border: 'none', padding: 0 }}
            aria-label="Open the agent profile"
          >
            {name ?? 'ANTHONY ASI'}
          </button>
        ) : (
          <div className="aa-nameplate-name">{name ?? 'ANTHONY ASI'}</div>
        )}
        {lines.length > 0 ? (
          <button
            type="button"
            className="aa-nameplate-feed"
            data-testid="name-plate-feed"
            aria-expanded={expanded}
            aria-label="Crew activity — tap to expand"
            onClick={() => setExpanded((e) => !e)}
          >
            {visible.map((l) => (
              <span key={l.id} className="aa-nameplate-line">
                <span className="aa-nameplate-dot" style={{ background: l.color }} />
                <span className="aa-nameplate-line-text" style={{ color: l.color }}>
                  {l.text}
                </span>
              </span>
            ))}
          </button>
        ) : (
          <div className="aa-nameplate-status">{statusLine}</div>
        )}
      </div>
    </div>
  );
};
