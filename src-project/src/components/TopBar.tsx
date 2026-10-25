import React from 'react';
import { Menu } from 'lucide-react';
import { WEEKLY_LIMIT } from '../lib/store';

interface TopBarProps {
  onOpenSidebar: () => void;
  modelShort: string;
  usageUsed: number;
  isPro: boolean;
  onTogglePro: () => void;
  initial: string;
  onAvatarClick: () => void;
  onModelClick?: () => void;
  /** Server-side daily chat usage (tier caps) once the API reports it. */
  dailyUsage?: { used: number; limit: number | null } | null;
}

/**
 * Shared top bar (re-skin): burger · Model pill · honest meter pill ·
 * Pro toggle · avatar — ONE row, geometry-checked at 390×844 so nothing
 * overlaps (the old header collision stays fixed).
 */
export const TopBar: React.FC<TopBarProps> = ({
  onOpenSidebar,
  modelShort,
  usageUsed,
  isPro,
  onTogglePro,
  initial,
  onAvatarClick,
  onModelClick,
  dailyUsage,
}) => (
  <header
    data-testid="topbar"
    className="glass-chrome min-h-[58px] px-2.5 sm:px-3.5 flex items-center gap-2 z-20 shrink-0 border-b border-white/10 flex-nowrap overflow-hidden"
  >
    <button
      onClick={onOpenSidebar}
      className="lg:hidden w-11 h-11 grid place-items-center rounded-full text-[#F8FAFC] hover:bg-white/10 transition-colors cursor-pointer shrink-0"
      title="Open menu"
      aria-label="Open menu"
      data-testid="burger"
    >
      <Menu size={19} />
    </button>

    <button
      onClick={onModelClick}
      className="glass-chrome flex min-h-[44px] items-center gap-2 rounded-full px-3 py-2 text-[13px] font-bold text-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer"
      title="Current model — tap to change"
      data-testid="model-pill"
    >
      <span className="w-[9px] h-[9px] rounded-full bg-[#D8DCE4] shadow-[0_0_8px_rgba(255,255,255,0.5)] shrink-0" />
      <span className="hidden min-[420px]:inline">{`Model · ${modelShort}`}</span>
      <span className="min-[420px]:hidden">Model</span>
    </button>

    <div className="flex-1 min-w-0" />

    <div
      className="text-[10.5px] text-[#94A3B8] border border-white/10 bg-white/5 px-2.5 py-1.5 rounded-full whitespace-nowrap shrink-0"
      title="Your weekly meter, in plain words — resets Monday"
      data-testid="usage-meter"
    >
      <b className="text-[#F8FAFC]">{`${Math.min(usageUsed, WEEKLY_LIMIT)} of ${WEEKLY_LIMIT}`}</b>
      <span className="hidden md:inline">{' deep answers · resets Monday'}</span>
      <span className="hidden min-[420px]:inline md:hidden">{' deep answers'}</span>
      {dailyUsage ? (
        <span className="hidden md:inline">
          {dailyUsage.limit === null
            ? ' · owner — no daily cap'
            : ` · ${Math.max(dailyUsage.limit - dailyUsage.used, 0)} chats left today`}
        </span>
      ) : null}
    </div>

    <div className="flex items-center gap-1.5 shrink-0" data-testid="pro-toggle">
      <span className="text-[13px] font-bold text-[#F8FAFC]">Pro</span>
      <button
        role="switch"
        aria-checked={isPro}
        aria-label="Pro toggle"
        onClick={onTogglePro}
        className="relative w-[46px] h-[26px] rounded-full border transition-colors cursor-pointer shrink-0"
        style={{
          background: isPro ? 'linear-gradient(180deg,#3B82F6,#1D4ED8)' : '#232833',
          borderColor: isPro ? 'rgba(59,130,246,.6)' : 'rgba(255,255,255,.15)',
        }}
      >
        <span
          className="absolute top-[2px] w-5 h-5 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.5)] transition-all"
          style={{ left: isPro ? 22 : 2 }}
        />
      </button>
    </div>

    <button
      onClick={onAvatarClick}
      className="w-11 h-11 rounded-full grid place-items-center font-extrabold text-[14px] text-white shrink-0 cursor-pointer"
      style={{
        background: 'linear-gradient(135deg,#2A2F3A,#14181F)',
        border: '1px solid rgba(255,255,255,.15)',
      }}
      aria-label="Account and settings"
      data-testid="topbar-avatar"
    >
      {initial}
    </button>
  </header>
);
