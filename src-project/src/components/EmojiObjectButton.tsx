import React, { useState } from 'react';
import { Check, Loader2, Play } from 'lucide-react';

/**
 * EmojiObjectButton — the first WORKING EMOJI OBJECT (owner, Oct 25
 * 2026): a chunky, glossy, emoji-style OBJECT control that lives on
 * cards which propose an action. ▶ START (royal blue) fires the
 * proposed action; ✓ APPROVE (green) fires an approval. It is never
 * decoration: the tap runs the real action, and the object flips
 * state honestly — running while the action runs, done once it has
 * fired (and back to idle if the action throws).
 */
export type EmojiObjectState = 'idle' | 'running' | 'done';

export const EmojiObjectButton: React.FC<{
  kind: 'start' | 'approve';
  label: string;
  runningLabel?: string;
  doneLabel?: string;
  onFire: () => void | Promise<void>;
  testId?: string;
  compact?: boolean;
}> = ({ kind, label, runningLabel, doneLabel, onFire, testId, compact }) => {
  const [state, setState] = useState<EmojiObjectState>('idle');

  const fire = async () => {
    if (state !== 'idle') return;
    setState('running');
    try {
      await onFire();
      setState('done');
    } catch {
      setState('idle');
    }
  };

  const start = kind === 'start';
  const background =
    state === 'done'
      ? 'linear-gradient(180deg,#34D399,#059669)'
      : start
        ? 'linear-gradient(180deg,#3B82F6,#1D4ED8)'
        : 'linear-gradient(180deg,#22C55E,#15803D)';
  const glow =
    state === 'done'
      ? 'rgba(5,150,105,0.45)'
      : start
        ? 'rgba(37,99,235,0.45)'
        : 'rgba(21,128,61,0.45)';

  return (
    <button
      type="button"
      onClick={() => void fire()}
      disabled={state !== 'idle'}
      data-testid={testId}
      data-state={state}
      aria-label={label}
      className={`inline-flex cursor-pointer items-center justify-center font-extrabold text-white transition active:scale-[0.96] disabled:cursor-default ${
        compact
          ? 'min-h-[40px] flex-1 gap-1.5 rounded-xl px-2 text-[11px]'
          : 'h-[48px] gap-2.5 rounded-2xl px-5 text-[14.5px]'
      }`}
      style={{
        background,
        boxShadow: `inset 0 2px 0 rgba(255,255,255,0.35), inset 0 -3px 0 rgba(0,0,0,0.22), 0 8px 20px ${glow}`,
      }}
    >
      <span
        className={`grid shrink-0 place-items-center rounded-full bg-white/25 ${
          compact ? 'h-[22px] w-[22px]' : 'h-8 w-8'
        }`}
        style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.5)' }}
        aria-hidden="true"
      >
        {state === 'running' ? (
          <Loader2 size={compact ? 12 : 16} className="animate-spin" />
        ) : state === 'done' ? (
          <Check size={compact ? 13 : 17} strokeWidth={3.2} />
        ) : start ? (
          <Play size={compact ? 12 : 16} fill="currentColor" />
        ) : (
          <Check size={compact ? 13 : 17} strokeWidth={3.2} />
        )}
      </span>
      {state === 'running'
        ? (runningLabel ?? 'Working…')
        : state === 'done'
          ? (doneLabel ?? 'Done')
          : label}
    </button>
  );
};
