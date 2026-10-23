import React, { useMemo, useState } from 'react';
import {
  Plus,
  MessageSquare,
  Image as ImageIcon,
  Drama,
  Mountain,
  Flame,
  Landmark as StakeIcon,
  Code2,
  History as HistoryIcon,
  Briefcase,
  Brain,
  Globe,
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
  Check,
  X as XIcon,
} from 'lucide-react';
import { MEmblem } from './AntLogo';
import type { AuthUser } from '../lib/supabase';
import type { Conversation } from '../types';
import type { WorldView } from './WorldScreens';

export type AppView = 'chat' | 'memory' | WorldView;

interface SidebarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onNewChat: () => void;
  onOpenSettings: () => void;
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
}

const NAV: { view: AppView; label: string; icon: React.ReactNode }[] = [
  { view: 'chat', label: 'Chat', icon: <MessageSquare size={15} /> },
  { view: 'image', label: 'Image', icon: <ImageIcon size={15} /> },
  { view: 'characters', label: 'Characters', icon: <Drama size={15} /> },
  { view: 'domain', label: 'Domain', icon: <Mountain size={15} /> },
  { view: 'burn', label: 'Burn', icon: <Flame size={15} /> },
  { view: 'stake', label: 'Stake', icon: <StakeIcon size={15} /> },
  { view: 'api', label: 'API', icon: <Code2 size={15} /> },
  { view: 'history', label: 'History', icon: <HistoryIcon size={15} /> },
  { view: 'browser', label: 'Browser', icon: <Globe size={15} /> },
  { view: 'connectors', label: 'Connectors', icon: <Plug size={15} /> },
  { view: 'computer', label: 'My Computer', icon: <MonitorSmartphone size={15} /> },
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
}) => {
  const [query, setQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);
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
          className="w-[34px] h-[34px] flex-none rounded-full grid place-items-center"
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
        className={`fixed lg:static top-0 bottom-0 left-0 z-40 w-[272px] lg:w-[264px] flex flex-col shrink-0 overflow-y-auto transition-transform duration-300 ease-in-out border-r border-royal-500/25 bg-obsidian-950 ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="px-4 pt-5 pb-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <MEmblem size={34} />
            <span className="font-extrabold tracking-wide text-sm text-white">ANTHONY ASI</span>
          </div>
          <button
            onClick={onCloseMobile}
            className="lg:hidden p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-4">
          <button
            onClick={() => {
              onNewChat();
              onCloseMobile();
            }}
            data-testid="new-chat"
            className="royal-send-btn w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-white font-semibold text-xs cursor-pointer min-h-[44px]"
          >
            <Plus size={16} strokeWidth={3} /> New Brainstorm Thread
          </button>
        </div>

        {/* REAL threads — search + pin/archive/rename/delete (gap-closure) */}
        <div className="px-4 mt-5 flex-1 min-h-[120px] overflow-y-auto">
          <div className="flex items-center justify-between px-2 mb-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Recent Threads</p>
            {archivedCount > 0 && (
              <button
                onClick={() => setShowArchived((v) => !v)}
                data-testid="toggle-archived"
                className="text-[10px] text-royal-300 hover:text-white cursor-pointer"
              >
                {showArchived ? 'Hide archived' : `Archived (${archivedCount})`}
              </button>
            )}
          </div>
          <div className="relative mb-2">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Escape') setQuery(''); }}
              placeholder="Search chats…  (Ctrl+K)"
              aria-label="Search chats"
              data-testid="thread-search"
              className="w-full bg-obsidian-800/80 border border-royal-500/25 rounded-xl pl-8 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-royal-400/60"
            />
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
                      <button onClick={() => { onRenameConversation?.(c.id, renameText); setRenamingId(null); }} className="p-1 text-emerald-300 cursor-pointer" aria-label="Save name" data-testid="thread-rename-save"><Check size={13} /></button>
                      <button onClick={() => setRenamingId(null)} className="p-1 text-slate-400 cursor-pointer" aria-label="Cancel rename"><XIcon size={13} /></button>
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
                        <button onClick={() => onTogglePin?.(c.id)} className="p-1 text-slate-400 hover:text-white cursor-pointer" aria-label={c.pinned ? 'Unpin chat' : 'Pin chat'} title={c.pinned ? 'Unpin' : 'Pin'} data-testid="thread-pin">
                          {c.pinned ? <PinOff size={12} /> : <Pin size={12} />}
                        </button>
                        <button onClick={() => { setRenamingId(c.id); setRenameText(c.title || ''); }} className="p-1 text-slate-400 hover:text-white cursor-pointer" aria-label="Rename chat" title="Rename" data-testid="thread-rename"><Pencil size={12} /></button>
                        <button onClick={() => onToggleArchive?.(c.id)} className="p-1 text-slate-400 hover:text-white cursor-pointer" aria-label={c.archived ? 'Unarchive chat' : 'Archive chat'} title={c.archived ? 'Unarchive' : 'Archive'} data-testid="thread-archive">
                          {c.archived ? <ArchiveRestore size={12} /> : <Archive size={12} />}
                        </button>
                        <button onClick={() => { if (confirm('Delete this conversation?')) onDeleteConversation?.(c.id); }} className="p-1 text-slate-400 hover:text-red-300 cursor-pointer" aria-label="Delete chat" title="Delete" data-testid="thread-delete"><Trash2 size={12} /></button>
                      </span>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <nav className="px-4 mt-4 space-y-0.5 shrink-0" aria-label="Main">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 px-2 mb-1.5">Rooms</p>
          {NAV.map((n) => navItem(n.view, n.label, n.icon))}
        </nav>

        <div className="mt-auto px-4 pb-4 pt-3 border-t border-white/10 shrink-0">
          <div className="space-y-0.5">
            {navItem('jobs', 'Jobs', <Briefcase size={15} />)}
            {navItem('memory', 'Memory', <Brain size={15} />)}
            <button
              data-testid="nav-settings"
              onClick={() => {
                onOpenSettings();
                onCloseMobile();
              }}
              className="w-full flex items-center gap-[11px] px-2 py-[7px] rounded-xl text-[14.5px] text-slate-400 hover:bg-white/5 hover:text-white transition-colors cursor-pointer text-left min-h-[44px]"
            >
              <span
                className="w-[34px] h-[34px] flex-none rounded-full grid place-items-center"
                style={{ background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.09)', color: '#F8FAFC' }}
              >
                <Settings size={15} />
              </span>
              Settings
              <span className="text-[10px] text-royal-400 font-mono ml-auto">v4.2 ASI</span>
            </button>
          </div>

          <div className="flex items-center gap-1 pt-1.5">
            <button
              onClick={onAccountClick}
              data-testid="account-row"
              className="flex items-center gap-2.5 px-2 py-2 rounded-xl hover:bg-white/5 transition-all cursor-pointer flex-1 min-w-0 text-left min-h-[44px]"
              title={user ? 'Account' : 'Sign in to save your work'}
            >
              <span
                className="grid place-items-center w-8 h-8 rounded-full font-extrabold text-white text-[13px] shrink-0"
                style={{ background: 'linear-gradient(135deg,#13192B,#070911)', border: '1px solid rgba(59,130,246,.4)' }}
              >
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
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer shrink-0"
                title="Sign out"
              >
                <LogOut size={15} />
              </button>
            )}
          </div>

          <div className="px-2 pt-1 text-[10px] text-slate-500">
            <a href="/privacy.html" className="hover:text-royal-300 transition-colors">Privacy</a>
            {' · '}
            <a href="/terms.html" className="hover:text-royal-300 transition-colors">Terms</a>
            {' · '}
            <a href="/delete-account.html" className="hover:text-royal-300 transition-colors">Delete account</a>
          </div>
        </div>
      </aside>
    </>
  );
};
