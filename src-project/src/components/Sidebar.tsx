import React, { useMemo, useState } from 'react';
import {
  Image as ImageIcon,
  Video as VideoIcon,
  Drama,
  Mountain,
  Flame,
  Landmark as StakeIcon,
  Code2,
  History as HistoryIcon,
  Briefcase,
  Brain,
  Rocket,
  Save,
  Globe,
  Disc,
  Coins,
  Building2,
  Lock,
  Star,
  MonitorSmartphone,
  Plug,
  Settings,
  X,
  LogOut,
  UserRound,
  Search,
  Pin,
  PinOff,
  Archive,
  ArchiveRestore,
  Pencil,
  Trash2,
  SquarePen,
  Check,
  X as XIcon,
  ListTodo,
  Compass,
  ChevronDown,
  Bot,
  Crown,
  Cpu,
} from 'lucide-react';
import AntAvatar from './AntAvatar';
import { PlaySidebarBlock } from './PlayFamily';
import type { LinkType } from './Modals/LinksModal';
import type { AuthUser } from '../lib/supabase';
import type { Conversation } from '../types';
import type { WorldView } from './WorldScreens';
import { useLang } from '../lib/lang';
import type { AppTab } from './TabBar';

export type AppView =
  | 'chat'
  | 'profile'
  | 'settings'
  | 'memory'
  | 'reviews'
  | 'ants'
  | 'ant-create'
  | 'ant-tasks'
  | 'ant-tools'
  | 'bots'
  | WorldView;

interface SidebarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onNewChat: () => void;
  onOpenSettings: () => void;
  onOpenLink: (type: LinkType) => void;
  onOpenDeck: () => void;
  onOpenTasks: () => void;
  onSaveWork: () => void;
  user: AuthUser | null;
  onAccountClick: () => void;
  onSignOut: () => void;
  isOpen: boolean;
  onCloseMobile: () => void;
  conversations: Conversation[];
  activeConversationId: string;
  onSelectConversation: (id: string) => void;
  onRenameConversation?: (id: string, title: string) => void;
  onDeleteConversation?: (id: string) => void;
  onTogglePin?: (id: string) => void;
  onToggleArchive?: (id: string) => void;
  /** GrokBot rebuild: pending approvals badge on the Ants item. */
  needsYouCount?: number;
  /** Reopens the cookie settings (consent layer). */
  onOpenCookies?: () => void;
  /** Five-tab structure (Oct 25 2026): the drawer's TABS section. */
  tab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  /** Live crew status line for the drawer name plate. */
  statusLine?: string;
  /** Relocated top-bar controls: Model (Settings → Model tab) + Pro
   *  (paywall). Account already lives at the drawer bottom. */
  onOpenModelSettings?: () => void;
  onOpenPro?: () => void;
  modelLabel?: string;
  /** Agent Profile Hub (parity addendum, Oct 25 2026). */
  onOpenProfile?: () => void;
  agentName?: string;
  agentAvatar?: string;
}

/* GrokBot rebuild (Oct 24 2026): the drawer's primary rail is five
   items — Chat, Ants, Tasks & Results, Memory, Reviews. Every other
   room the app ships moves under one collapsed "Explore" disclosure:
   nothing is deleted, the icon wall is. */
const EXPLORE_NAV: { view: AppView; label: string; icon: React.ReactNode }[] = [
  { view: 'image', label: 'Image', icon: <ImageIcon size={15} /> },
  { view: 'video', label: 'Video', icon: <VideoIcon size={15} /> },
  { view: 'characters', label: 'Characters', icon: <Drama size={15} /> },
  { view: 'domain', label: 'Domain', icon: <Mountain size={15} /> },
  { view: 'burn', label: 'Burn', icon: <Flame size={15} /> },
  { view: 'stake', label: 'Stake', icon: <StakeIcon size={15} /> },
  { view: 'api', label: 'API', icon: <Code2 size={15} /> },
  { view: 'history', label: 'History', icon: <HistoryIcon size={15} /> },
  { view: 'browser', label: 'Browser', icon: <Globe size={15} /> },
  { view: 'connectors', label: 'Connectors', icon: <Plug size={15} /> },
  { view: 'computer', label: 'My Computer', icon: <MonitorSmartphone size={15} /> },
  { view: 'jobs', label: 'Jobs', icon: <Briefcase size={15} /> },
];

/**
 * Sidebar / drawer — the MOCKUP's left column: M emblem + ANTHONY ASI,
 * New Thread, the user's REAL threads (conversations), then the app's
 * rooms, Jobs / Memory / Settings, and the account row. Obsidian black
 * with royal-blue borders/glow, per the owner's HTML.
 */
export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onNavigate,
  onNewChat,
  onOpenSettings,
  onOpenLink,
  onOpenDeck,
  onOpenTasks,
  onSaveWork,
  user,
  onAccountClick,
  onSignOut,
  isOpen,
  onCloseMobile,
  conversations,
  activeConversationId,
  onSelectConversation,
  onRenameConversation,
  onDeleteConversation,
  onTogglePin,
  onToggleArchive,
  needsYouCount,
  onOpenCookies,
  tab,
  onSelectTab,
  statusLine,
  onOpenModelSettings,
  onOpenPro,
  modelLabel,
  onOpenProfile,
  agentName,
  agentAvatar,
}) => {
  const { t, lang, setLang } = useLang();
  const [query, setQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const displayName = user?.email ? user.email.split('@')[0] : 'Guest';
  const initial = displayName.charAt(0).toUpperCase() || 'G';
  // Gap-closure: search across titles AND message text; pinned first;
  // archived hidden unless the toggle is on.
  const threads = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = conversations.filter((c) => {
      if (!showArchived && c.archived) return false;
      if (!q) return true;
      if ((c.title || '').toLowerCase().includes(q)) return true;
      return c.messages.some((m) => m.content.toLowerCase().includes(q));
    });
    return [...filtered].sort((a, b) => {
      if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
      return b.updatedAt - a.updatedAt;
    });
  }, [conversations, query, showArchived]);
  const archivedCount = conversations.filter((c) => c.archived).length;

  const navItem = (view: AppView, label: string, icon: React.ReactNode) => {
    const active = activeView === view;
    return (
      <button
        key={label}
        data-testid={`nav-${label.toLowerCase()}`}
        onClick={() => {
          onNavigate(view);
          onCloseMobile();
        }}
        className={`w-full flex items-center gap-[11px] px-2 py-[7px] rounded-xl text-[14.5px] transition-colors cursor-pointer text-left min-h-[44px] ${
          active ? 'bg-royal-900/40 text-white border border-royal-500/40' : 'text-slate-400 hover:bg-white/5 hover:text-white border border-transparent'
        }`}
      >
        <span
          className="aa-chip w-[34px] h-[34px] flex-none rounded-full grid place-items-center"
          style={
            active
              ? { background: 'rgba(37,99,235,.18)', border: '1px solid rgba(59,130,246,.55)', color: '#93C5FD' }
              : { background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.09)', color: '#F8FAFC' }
          }
        >
          {icon}
        </span>
        {label}
      </button>
    );
  };

  return (
    <>
      {isOpen && <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-30 lg:hidden" onClick={onCloseMobile} />}

      <aside
        data-testid="sidebar-drawer"
        className={`fixed lg:static top-0 bottom-0 left-0 z-40 w-[272px] lg:w-[264px] flex flex-col shrink-0 overflow-hidden transition-transform duration-300 ease-in-out border-r border-royal-500/25 bg-obsidian-950 ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex-1 min-h-0 overflow-y-auto flex flex-col">
        {/* Drawer name plate (five-tab structure, Oct 25 2026): the
            black AA plate rides the drawer top — name + the crew's
            live status line. New chat moved to the drawer bottom. */}
        <div className="px-4 pt-4 pb-1 flex items-start gap-2">
          <div className="aa-nameplate aa-nameplate--compact flex-1 min-w-0" data-testid="drawer-name-plate">
            <svg className="aa-nameplate-wave" viewBox="0 0 276 22" preserveAspectRatio="none" aria-hidden="true">
              <path
                d="M0 11 L18 11 L24 4 L30 18 L36 11 L74 11 L80 2 L87 20 L93 11 L132 11 L138 5 L144 17 L150 11 L188 11 L194 3 L201 19 L207 11 L246 11 L252 6 L258 16 L264 11 L276 11"
                fill="none"
                strokeWidth="1.6"
              />
            </svg>
            <div className="aa-nameplate-name">ANTHONY ASI</div>
            <div className="aa-nameplate-status">{statusLine ?? t('plate.alwaysOn')}</div>
          </div>
          <button
            onClick={onCloseMobile}
            className="lg:hidden min-h-[44px] min-w-[44px] grid place-items-center rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* TABS — the five main surfaces */}
        <nav className="px-4 mt-3 space-y-0.5 shrink-0" aria-label="Tabs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 px-2 mb-1.5">
            {t('menu.tabs')}
          </p>
          {(
            [
              { id: 'chat', label: t('tab.chat'), icon: <img src="/images/emoji/tab-chat.png" alt="" className="h-[23px] w-[23px] object-contain drop-shadow" /> },
              { id: 'feed', label: t('tab.feed'), icon: <img src="/images/emoji/tab-feed.png" alt="" className="h-[23px] w-[23px] object-contain drop-shadow" /> },
              { id: 'ideas', label: t('tab.ideas'), icon: <img src="/images/emoji/tab-ideas.png" alt="" className="h-[23px] w-[23px] object-contain drop-shadow" /> },
              { id: 'goals', label: t('tab.goals'), icon: <img src="/images/emoji/tab-goals.png" alt="" className="h-[23px] w-[23px] object-contain drop-shadow" /> },
              { id: 'library', label: t('tab.library'), icon: <img src="/images/emoji/tab-library.png" alt="" className="h-[23px] w-[23px] object-contain drop-shadow" /> },
            ] as { id: AppTab; label: string; icon: React.ReactNode }[]
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                data-testid={`drawer-tab-${item.id}`}
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center gap-[11px] px-2 py-[7px] rounded-xl text-[14.5px] transition-colors cursor-pointer text-left min-h-[44px] ${
                  active ? 'bg-royal-900/40 text-white border border-royal-500/40' : 'text-slate-400 hover:bg-white/5 hover:text-white border border-transparent'
                }`}
              >
                <span
                  className="aa-chip w-[34px] h-[34px] flex-none rounded-full grid place-items-center"
                  style={
                    active
                      ? { background: 'rgba(37,99,235,.18)', border: '1px solid rgba(59,130,246,.55)', color: '#93C5FD' }
                      : { background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.09)', color: '#F8FAFC' }
                  }
                >
                  {item.icon}
                </span>
                {item.label}
                {item.id === 'feed' && typeof needsYouCount === 'number' && needsYouCount > 0 && (
                  <span className="ml-auto rounded-full bg-amber-400 px-2 py-0.5 text-[10.5px] font-extrabold text-black">
                    {needsYouCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* AGENT PROFILE — the hub (identity, activity log, browser
            tasks, approvals history, share cards) */}
        {onOpenProfile && (
          <div className="px-4 mt-3 shrink-0">
            <button
              type="button"
              data-testid="drawer-profile"
              onClick={() => {
                onOpenProfile();
                onCloseMobile();
              }}
              className="w-full flex items-center gap-[11px] px-2 py-[7px] rounded-xl text-[14.5px] text-slate-300 hover:bg-white/5 hover:text-white border border-white/10 transition-colors cursor-pointer text-left min-h-[52px]"
            >
              <img
                src={agentAvatar ?? '/images/heads/head-chief.webp'}
                alt=""
                className="h-[36px] w-[36px] flex-none rounded-full object-cover border border-white/15"
              />
              <span className="min-w-0">
                <span className="block truncate font-bold text-white">{agentName ?? 'Anthony ASI'}</span>
                <span className="block text-[11.5px] text-slate-500">{t('profile.open')}</span>
              </span>
            </button>
          </div>
        )}

        <nav className="px-4 mt-4 space-y-0.5 shrink-0" aria-label="Channels">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 px-2 mb-1.5">
            {t('menu.channels')}
          </p>
          {/* Ants — primary rail (GrokBot rebuild). Active across the whole
              Ants family except Tasks & Results, which has its own item. */}
          <button
            data-testid="nav-ants"
            onClick={() => {
              onNavigate('ants');
              onCloseMobile();
            }}
            className={`w-full flex items-center gap-[11px] px-2 py-[7px] rounded-xl text-[14.5px] transition-colors cursor-pointer text-left min-h-[44px] ${
              ['ants', 'ant-create', 'ant-tools'].includes(activeView)
                ? 'bg-royal-900/40 text-white border border-royal-500/40'
                : 'text-slate-400 hover:bg-white/5 hover:text-white border border-transparent'
            }`}
          >
            <span
              className="aa-chip w-[34px] h-[34px] flex-none rounded-full grid place-items-center"
              style={
                ['ants', 'ant-create', 'ant-tools'].includes(activeView)
                  ? { background: 'rgba(37,99,235,.18)', border: '1px solid rgba(59,130,246,.55)' }
                  : { background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.09)' }
              }
            >
              <AntAvatar shape="round" color="#111827" size={21} chief />
            </span>
            Ants
            {typeof needsYouCount === 'number' && needsYouCount > 0 && (
              <span className="ml-auto rounded-full bg-amber-400 px-2 py-0.5 text-[10.5px] font-extrabold text-black">
                {needsYouCount}
              </span>
            )}
          </button>
          {navItem('bots', 'Bot Connectors', <Bot size={15} />)}
          {navItem('ant-tasks', 'Tasks & Results', <ListTodo size={15} />)}
          {navItem('memory', 'Memory', <Brain size={15} />)}
          {navItem('reviews', 'Reviews', <Star size={15} />)}

          {/* Explore — every other room, one disclosure away. */}
          <button
            data-testid="nav-explore"
            onClick={() => setExploreOpen((v) => !v)}
            aria-expanded={exploreOpen || EXPLORE_NAV.some((n) => n.view === activeView)}
            className="w-full flex items-center gap-[11px] px-2 py-[7px] rounded-xl text-[14.5px] text-slate-400 hover:bg-white/5 hover:text-white transition-colors cursor-pointer text-left min-h-[44px]"
          >
            <span
              className="aa-chip w-[34px] h-[34px] flex-none rounded-full grid place-items-center"
              style={{ background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.09)', color: '#F8FAFC' }}
            >
              <Compass size={15} />
            </span>
            Explore
            <ChevronDown
              size={15}
              className={`ml-auto transition-transform ${exploreOpen || EXPLORE_NAV.some((n) => n.view === activeView) ? 'rotate-180' : ''}`}
            />
          </button>
          {(exploreOpen || EXPLORE_NAV.some((n) => n.view === activeView)) &&
            EXPLORE_NAV.map((n) => navItem(n.view, n.label, n.icon))}
        </nav>

        {/* SIDE CHATS — the real conversation list (pin/archive/
            rename/delete ride along). The search field lives at the
            drawer bottom now and filters this list. */}
        <div className="px-4 mt-5 flex-1 min-h-[120px] overflow-y-auto">
          <div className="flex items-center justify-between px-2 mb-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{t('menu.sideChats')}</p>
            {archivedCount > 0 && (
              <button
                onClick={() => setShowArchived((v) => !v)}
                data-testid="toggle-archived"
                className="text-[11px] text-royal-300 hover:text-white cursor-pointer"
              >
                {showArchived ? 'Hide archived' : `Archived (${archivedCount})`}
              </button>
            )}
          </div>
          <div className="space-y-1.5" data-testid="thread-list">
            {threads.length === 0 && (
              <p className="text-xs text-slate-500 px-2" data-testid="thread-search-empty">
                {query ? `No chats match “${query}”.` : 'No threads yet.'}
              </p>
            )}
            {threads.map((c) => {
              const active = activeView === 'chat' && c.id === activeConversationId;
              const renaming = renamingId === c.id;
              return (
                <div
                  key={c.id}
                  data-testid="thread-item"
                  className={`group w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium transition border min-h-[44px] ${
                    active
                      ? 'bg-royal-900/40 border-royal-500/40 text-white'
                      : 'hover:bg-white/5 text-slate-300 border-transparent'
                  } ${c.archived ? 'opacity-60' : ''}`}
                >
                  <span aria-hidden="true">{c.pinned ? '📌' : c.messages.some((m) => m.generatedImage) ? '🎨' : c.messages.length > 2 ? '📊' : '📝'}</span>
                  {renaming ? (
                    <span className="flex items-center gap-1 flex-1 min-w-0">
                      <input
                        autoFocus
                        value={renameText}
                        onChange={(e) => setRenameText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') { onRenameConversation?.(c.id, renameText); setRenamingId(null); }
                          if (e.key === 'Escape') setRenamingId(null);
                        }}
                        aria-label="Rename chat"
                        data-testid="thread-rename-input"
                        className="flex-1 min-w-0 bg-obsidian-900 border border-royal-400/60 rounded-lg px-2 py-1 text-xs text-white focus:outline-none"
                      />
                      <button onClick={() => { onRenameConversation?.(c.id, renameText); setRenamingId(null); }} className="p-2 text-emerald-300 cursor-pointer" aria-label="Save name" data-testid="thread-rename-save"><Check size={13} /></button>
                      <button onClick={() => setRenamingId(null)} className="p-2 text-slate-400 cursor-pointer" aria-label="Cancel rename"><XIcon size={13} /></button>
                    </span>
                  ) : (
                    <>
                      <button
                        onClick={() => { onSelectConversation(c.id); onCloseMobile(); }}
                        className="flex-1 min-w-0 text-left cursor-pointer truncate"
                        title={c.title || 'New chat'}
                      >
                        <span className="truncate block">{c.title || 'New chat'}</span>
                        {c.archived && <span className="text-[9px] uppercase tracking-wider text-slate-500">Archived</span>}
                      </button>
                      <span className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                        <button onClick={() => onTogglePin?.(c.id)} className="p-2 text-slate-400 hover:text-white cursor-pointer" aria-label={c.pinned ? 'Unpin chat' : 'Pin chat'} title={c.pinned ? 'Unpin' : 'Pin'} data-testid="thread-pin">
                          {c.pinned ? <PinOff size={12} /> : <Pin size={12} />}
                        </button>
                        <button onClick={() => { setRenamingId(c.id); setRenameText(c.title || ''); }} className="p-2 text-slate-400 hover:text-white cursor-pointer" aria-label="Rename chat" title="Rename" data-testid="thread-rename"><Pencil size={12} /></button>
                        <button onClick={() => onToggleArchive?.(c.id)} className="p-2 text-slate-400 hover:text-white cursor-pointer" aria-label={c.archived ? 'Unarchive chat' : 'Archive chat'} title={c.archived ? 'Unarchive' : 'Archive'} data-testid="thread-archive">
                          {c.archived ? <ArchiveRestore size={12} /> : <Archive size={12} />}
                        </button>
                        <button onClick={() => onDeleteConversation?.(c.id)} className="p-2 text-slate-400 hover:text-red-300 cursor-pointer" aria-label="Delete chat" title="Delete" data-testid="thread-delete"><Trash2 size={12} /></button>
                      </span>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-auto px-4 pb-4 pt-3 border-t border-white/10 shrink-0">
          {/* Drawer rows block: the relocated top-bar controls
              (Model · Pro) + language + tasks + ecosystem + account.
              Search and new-chat live in the bottom row below —
              gear · Search pill · compose (owner reference ruling,
              Oct 25 2026). */}
          <div className="space-y-0.5">
            <button
              data-testid="nav-model"
              onClick={() => {
                onOpenModelSettings?.();
                onCloseMobile();
              }}
              className="w-full flex items-center gap-[11px] px-2 py-[7px] rounded-xl text-[14.5px] text-slate-400 hover:bg-white/5 hover:text-white transition-colors cursor-pointer text-left min-h-[44px]"
            >
              <span
                className="aa-chip w-[34px] h-[34px] flex-none rounded-full grid place-items-center"
                style={{ background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.09)', color: '#F8FAFC' }}
              >
                <Cpu size={15} />
              </span>
              {t('menu.model')}
              {modelLabel && <span className="text-[11px] text-royal-300 font-semibold ml-auto">{modelLabel}</span>}
            </button>
            <button
              data-testid="nav-pro"
              onClick={() => {
                onOpenPro?.();
                onCloseMobile();
              }}
              className="w-full flex items-center gap-[11px] px-2 py-[7px] rounded-xl text-[14.5px] text-slate-400 hover:bg-white/5 hover:text-white transition-colors cursor-pointer text-left min-h-[44px]"
            >
              <span
                className="aa-chip w-[34px] h-[34px] flex-none rounded-full grid place-items-center"
                style={{ background: 'rgba(37,99,235,.18)', border: '1px solid rgba(59,130,246,.55)', color: '#93C5FD' }}
              >
                <Crown size={15} />
              </span>
              {t('menu.pro')}
              <span className="text-[11px] text-slate-500 ml-auto">{t('menu.proSub')}</span>
            </button>
            <div
              className="w-full flex items-center gap-[11px] px-2 py-[7px] rounded-xl text-[14.5px] text-slate-400 min-h-[44px]"
              data-testid="nav-language"
            >
              <span
                className="aa-chip w-[34px] h-[34px] flex-none rounded-full grid place-items-center"
                style={{ background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.09)', color: '#F8FAFC' }}
              >
                <Globe size={15} />
              </span>
              {t('menu.language')}
              <span className="ml-auto flex items-center gap-1" role="group" aria-label={t('menu.language')}>
                {(['en', 'es'] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setLang(l)}
                    aria-pressed={lang === l}
                    data-testid={`drawer-lang-${l}`}
                    className={`min-h-[30px] rounded-full px-2.5 text-[11px] font-extrabold uppercase tracking-wide cursor-pointer ${
                      lang === l ? 'bg-[#2563EB] text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </span>
            </div>
            {/* Owner order (Oct 24 2026): Active Task & Resources lives HERE,
                in the sidebar — not in the chat stream. Same panel content,
                opened as a modal like the Owner Deck. */}
            <button
              data-testid="nav-active-tasks"
              onClick={() => {
                onOpenTasks();
                onCloseMobile();
              }}
              className="w-full flex items-center gap-[11px] px-2 py-[7px] rounded-xl text-[14.5px] text-slate-400 hover:bg-white/5 hover:text-white transition-colors cursor-pointer text-left min-h-[44px]"
            >
              <span
                className="aa-chip w-[34px] h-[34px] flex-none rounded-full grid place-items-center"
                style={{ background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.09)', color: '#F8FAFC' }}
              >
                <Rocket size={15} />
              </span>
              Active Task &amp; Resources
            </button>
            {/* Guest save — the old in-stream "Save my work" card's action,
                homed in the sidebar (owner order, Oct 24 2026). Guests only:
                the card never existed for signed-in users, so neither does
                this item. It opens the exact same save-progress account flow
                the card's button opened. */}
            {!user && (
              <button
                data-testid="nav-save-work"
                onClick={() => {
                  onSaveWork();
                  onCloseMobile();
                }}
                className="w-full flex items-center gap-[11px] px-2 py-[7px] rounded-xl text-[14.5px] text-slate-400 hover:bg-white/5 hover:text-white transition-colors cursor-pointer text-left min-h-[44px]"
              >
                <span
                  className="aa-chip w-[34px] h-[34px] flex-none rounded-full grid place-items-center"
                  style={{ background: 'rgba(37,99,235,.18)', border: '1px solid rgba(59,130,246,.55)', color: '#93C5FD' }}
                >
                  <Save size={15} />
                </span>
                Save my work
              </button>
            )}
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 px-2 mt-3 mb-1.5">Ecosystem</p>
            {(
              [
                { type: 'episodes', label: 'Episodes', icon: <Disc size={15} /> },
                { type: 'antcoin', label: 'AntCoin Credits', icon: <Coins size={15} /> },
                { type: 'willowrain', label: 'Willow Rain', icon: <Building2 size={15} /> },
              ] as { type: LinkType; label: string; icon: React.ReactNode }[]
            ).map((item) => (
              <button
                key={item.type}
                data-testid={`eco-${item.type}`}
                onClick={() => {
                  onOpenLink(item.type);
                  onCloseMobile();
                }}
                className="w-full flex items-center gap-[11px] px-2 py-[7px] rounded-xl text-[14.5px] text-slate-400 hover:bg-white/5 hover:text-white transition-colors cursor-pointer text-left min-h-[44px]"
              >
                <span
                  className="aa-chip w-[34px] h-[34px] flex-none rounded-full grid place-items-center"
                  style={{ background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.09)', color: '#F8FAFC' }}
                >
                  {item.icon}
                </span>
                {item.label}
              </button>
            ))}
            <PlaySidebarBlock />
            <button
              data-testid="nav-owner-deck"
              onClick={() => {
                onOpenDeck();
                onCloseMobile();
              }}
              className="w-full flex items-center gap-[11px] px-2 py-[7px] rounded-xl text-[14.5px] text-slate-400 hover:bg-white/5 hover:text-white transition-colors cursor-pointer text-left min-h-[44px]"
            >
              <span
                className="aa-chip w-[34px] h-[34px] flex-none rounded-full grid place-items-center"
                style={{ background: 'rgba(220,38,38,.10)', border: '1px solid rgba(220,38,38,.25)', color: '#FCA5A5' }}
              >
                <Lock size={15} />
              </span>
              Owner Deck
            </button>
            <button
              data-testid="nav-settings"
              onClick={() => {
                onOpenSettings();
                onCloseMobile();
              }}
              className="w-full flex items-center gap-[11px] px-2 py-[7px] rounded-xl text-[14.5px] text-slate-400 hover:bg-white/5 hover:text-white transition-colors cursor-pointer text-left min-h-[44px]"
            >
              <span className="sidebar-gear-chip aa-chip w-[34px] h-[34px] flex-none rounded-full grid place-items-center">
                <Settings size={15} />
              </span>
              Settings
              <span className="text-[11px] text-royal-400 font-mono ml-auto">v4.2 ASI</span>
            </button>
          </div>

          <div className="flex items-center gap-1 pt-1.5">
            <button
              onClick={onAccountClick}
              data-testid="account-row"
              className="flex items-center gap-2.5 px-2 py-2 rounded-xl hover:bg-white/5 transition-all cursor-pointer flex-1 min-w-0 text-left min-h-[44px]"
              title={user ? 'Account' : 'Sign in to save your work'}
            >
              <span className="aa-avatar-grad grid place-items-center w-8 h-8 rounded-full font-extrabold text-white text-[13px] shrink-0">
                {user ? initial : <UserRound size={14} />}
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-medium text-white truncate">{user ? displayName : 'Guest'}</span>
                <span className="block text-[11.5px] text-slate-500 truncate">
                  {user ? 'Free plan · signed in' : 'Sign in to save your work'}
                </span>
              </span>
            </button>
            {user && (
              <button
                onClick={onSignOut}
                className="grid h-10 w-10 place-items-center rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer shrink-0"
                title="Sign out"
              >
                <LogOut size={15} />
              </button>
            )}
          </div>

          <div className="px-2 pt-1 text-[11px] text-slate-500">
            <a href="/privacy.html" className="hover:text-royal-300 transition-colors">Privacy</a>
            {' · '}
            <a href="/terms.html" className="hover:text-royal-300 transition-colors">Terms</a>
            {' · '}
            <button
              type="button"
              data-testid="legal-cookies"
              onClick={() => {
                onOpenCookies?.();
                onCloseMobile();
              }}
              className="hover:text-royal-300 transition-colors cursor-pointer"
            >
              Cookies
            </button>
            {' · '}
            <a href="/delete-account.html" className="hover:text-royal-300 transition-colors">Delete account</a>
          </div>

        </div>
        {/* Drawer bottom row — gear (Settings) · Search pill ·
            compose (new chat), mirroring the owner's reference
            structure in AA's own look. The Search pill filters the
            SIDE CHATS list above. */}
        <div
          className="sticky bottom-0 z-10 flex items-center gap-2 px-4 pt-3 pb-4"
          style={{ background: 'var(--color-obsidian-950)' }}
          data-testid="drawer-bottom-row"
        >
          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              onCloseMobile();
            }}
            data-testid="drawer-gear"
            aria-label="Settings"
            title="Settings"
            className="w-11 h-11 shrink-0 grid place-items-center rounded-full bg-white/5 border border-white/10 text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Settings size={18} />
          </button>
          <div className="relative flex-1 min-w-0">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Escape') setQuery(''); }}
              placeholder="Search chats…"
              aria-label="Search chats"
              data-testid="thread-search"
              className="w-full h-11 bg-obsidian-800/80 border border-royal-500/25 rounded-full pl-9 pr-3 text-[13px] text-white placeholder-slate-500 focus:outline-none focus:border-royal-400/60"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onCloseMobile();
            }}
            data-testid="new-chat"
            aria-label="New chat"
            title="New chat"
            className="royal-send-btn w-11 h-11 shrink-0 grid place-items-center rounded-full text-white cursor-pointer"
          >
            <SquarePen size={17} />
          </button>
        </div>
        </div>
      </aside>
    </>
  );
};
