import React from 'react';
import { Menu, Plus, Ellipsis } from 'lucide-react';
import { useLang } from '../lib/lang';

interface ChatTopBarProps {
  onOpenSidebar: () => void;
  onNewChatClick: () => void;
  onMoreClick: () => void;
  moreActive: boolean;
}

/**
 * Main chat top bar — SLIM (owner flip ruling, Oct 25 2026, refined
 * by his reference shots the same day): hamburger + new-chat (+) +
 * more (•••), NOTHING else. The composer buttons that spent one build
 * parked up here (attach · mic · send) are back in the bottom
 * composer pill where thumbs live; the five tabs moved into the
 * bottom stack under the composer. Model / Pro / Account live in the
 * drawer (Sidebar). The ••• menu renders under this bar (ChatArea
 * owns it, it opens downward).
 */
export const ChatTopBar: React.FC<ChatTopBarProps> = ({
  onOpenSidebar,
  onNewChatClick,
  onMoreClick,
  moreActive,
}) => {
  const { t } = useLang();
  const roundBtn =
    'glass-chrome w-11 h-11 grid place-items-center rounded-full text-[#F8FAFC] hover:bg-white/10 transition-colors cursor-pointer shrink-0';
  return (
    <header
      data-testid="chat-topbar"
      className="glass-chrome min-h-[58px] px-2.5 sm:px-3.5 flex items-center gap-2 z-20 shrink-0 border-b border-white/10 flex-nowrap overflow-hidden"
    >
      <button
        onClick={onOpenSidebar}
        className="w-11 h-11 grid place-items-center rounded-full text-[#F8FAFC] hover:bg-white/10 transition-colors cursor-pointer shrink-0"
        title={t('topbar.menu')}
        aria-label={t('topbar.menu')}
        data-testid="burger"
      >
        <Menu size={19} />
      </button>

      <span className="flex-1 min-w-0" />

      <button
        type="button"
        onClick={onNewChatClick}
        className={roundBtn}
        title={t('topbar.newChatTitle')}
        aria-label={t('topbar.newChat')}
        data-testid="topbar-new-chat"
      >
        <Plus size={18} />
      </button>

      <button
        type="button"
        onClick={onMoreClick}
        className={roundBtn}
        title={t('topbar.moreTitle')}
        aria-label={t('topbar.more')}
        aria-haspopup="menu"
        aria-expanded={moreActive}
        data-testid="more-button"
      >
        <Ellipsis size={17} />
      </button>
    </header>
  );
};
