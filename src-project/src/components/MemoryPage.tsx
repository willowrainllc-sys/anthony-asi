import React, { useMemo, useState } from 'react';
import { ArrowLeft, Download, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { MemoryItem } from '../lib/store';
import { TopBar } from './TopBar';

interface MemoryPageProps {
  memories: MemoryItem[];
  memoryEnabled: boolean;
  onToggleEnabled: (enabled: boolean) => void;
  onAdd: (text: string, scope?: string) => void;
  onUpdate: (id: string, text: string, scope?: string) => void;
  onDelete: (id: string) => void;
  onDeleteAll: () => void;
  onBack: () => void;
  onOpenSidebar: () => void;
  modelShort: string;
  usageUsed: number;
  isPro: boolean;
  onTogglePro: () => void;
  initial: string;
  onAvatarClick: () => void;
}

/**
 * Visible Memory — the signature screen (blueprint §5.1). Everything the
 * assistant remembers lives here: editable inline, deletable per item,
 * exportable. Matte cards on purpose (Variant B): a trustworthy record,
 * not a glass widget.
 */
export const MemoryPage: React.FC<MemoryPageProps> = ({
  memories,
  memoryEnabled,
  onToggleEnabled,
  onAdd,
  onUpdate,
  onDelete,
  onDeleteAll,
  onBack,
  onOpenSidebar,
  modelShort,
  usageUsed,
  isPro,
  onTogglePro,
  initial,
  onAvatarClick,
}) => {
  const [tab, setTab] = useState<string>('All');
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [editScope, setEditScope] = useState('General');
  const [adding, setAdding] = useState(false);
  const [newText, setNewText] = useState('');
  const [newScope, setNewScope] = useState('General');
  // PROOF F2: Delete-all gets an in-app confirm + visible result —
  // window.confirm is swallowed by some webviews, and with an empty
  // memory the old handler silently did nothing at all.
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [deleteAllNote, setDeleteAllNote] = useState<string | null>(null);

  const scopes = useMemo(() => {
    const set = new Set<string>();
    memories.forEach((m) => set.add(m.scope || 'General'));
    return ['All', ...Array.from(set)];
  }, [memories]);

  const visible = memories.filter((m) => {
    if (tab !== 'All' && (m.scope || 'General') !== tab) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return m.text.toLowerCase().includes(q) || (m.scope || '').toLowerCase().includes(q);
  });
  const scopeOptions = useMemo(() => {
    const set = new Set<string>(['General']);
    memories.forEach((m) => set.add(m.scope || 'General'));
    return Array.from(set);
  }, [memories]);

  const handleExport = () => {
    const payload = {
      app: 'Anthony ASI',
      exportedAt: new Date().toISOString(),
      memories: memories.map((m) => ({
        text: m.text,
        scope: m.scope,
        savedAt: new Date(m.createdAt).toISOString(),
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'anthony-asi-memory.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const saveEdit = (id: string) => {
    if (editText.trim()) onUpdate(id, editText.trim(), editScope);
    setEditingId(null);
  };

  const saveNew = () => {
    if (newText.trim()) onAdd(newText.trim(), newScope);
    setNewText('');
    setNewScope('General');
    setAdding(false);
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0" data-testid="view-memory">
      <TopBar
        onOpenSidebar={onOpenSidebar}
        modelShort={modelShort}
        usageUsed={usageUsed}
        isPro={isPro}
        onTogglePro={onTogglePro}
        initial={initial}
        onAvatarClick={onAvatarClick}
      />
      <div className="flex-1 overflow-y-auto bg-[#030306] relative">
      <div className="home-backdrop" aria-hidden="true" />
      <div className="relative max-w-[680px] mx-auto px-5 py-6 pb-16">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-sm text-[#94A3B8] hover:text-white transition-colors cursor-pointer mb-4"
        >
          <ArrowLeft size={16} /> Back to chat
        </button>

        <p className="text-[12px] tracking-[0.14em] uppercase text-[#2563EB] font-bold">
          Your memory, visible and yours
        </p>
        <h1 className="font-serif-display text-[36px] leading-tight text-[#F8FAFC] mt-2">Memory</h1>
        <p className="text-[#94A3B8] leading-relaxed text-[15px] mt-2">
          Everything Anthony ASI remembers about you lives here. Edit it, delete it, or export
          it — there is no hidden second copy. Your chats are never used to train models.
        </p>
        <p className="text-[#64748B] leading-relaxed text-[13px] mt-2">
          Stored on this device, in this browser — memory does not sync to your other
          devices, and clearing this site's browser data erases it.
        </p>

        {/* Scope tabs */}
        <div className="flex gap-2 mt-5 flex-wrap">
          {scopes.map((s) => (
            <button
              key={s}
              onClick={() => setTab(s)}
              className={`px-3 py-1.5 rounded-full text-[13px] border transition-colors cursor-pointer ${
                tab === s
                  ? 'bg-[#2563EB]/20 text-[#93C5FD] border-[#2563EB]/60'
                  : 'border-white/15 text-[#94A3B8] hover:text-white'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        {/* Search (gap-closure: memory depth) */}
        <div className="relative mt-4">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Escape') setQuery(''); }}
            placeholder="Search memory…"
            aria-label="Search memory"
            data-testid="memory-search"
            className="w-full bg-[#070911] border border-white/15 rounded-xl pl-9 pr-3 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#2563EB]/60"
          />
        </div>

        {/* Memory cards — matte, no blur (Variant B card system) */}
        <div className="grid gap-2.5 mt-4">
          {visible.length === 0 && (
            <div className="rounded-2xl bg-[#070911] border border-white/10 p-5 text-sm text-[#94A3B8] leading-relaxed" data-testid="memory-empty">
              {query || tab !== 'All'
                ? 'Nothing matches this search or scope. Try a different word, or clear the search to see everything.'
                : 'Nothing remembered yet. When something is worth keeping, it will be announced in chat — “Saved to memory” — and it will appear here where you can change or remove it any time.'}
            </div>
          )}
          {visible.map((m) => (
            <div
              key={m.id}
              className="rounded-2xl bg-[#070911] border border-white/10 shadow-[0_6px_16px_rgba(0,0,0,0.24)] p-4 flex gap-3 justify-between"
            >
              <div className="min-w-0 flex-1">
                <span
                  className={`text-[11px] font-extrabold tracking-[0.08em] uppercase ${
                    m.scope && m.scope !== 'General' ? 'text-[#93C5FD]' : 'text-[#94A3B8]'
                  }`}
                >
                  {m.scope || 'General'}
                </span>
                {editingId === m.id ? (
                  <div className="mt-2">
                    <textarea
                      autoFocus
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      rows={3}
                      className="w-full bg-[#030306] border border-[#2563EB]/60 rounded-lg p-2.5 text-sm text-[#F8FAFC] focus:outline-none resize-none"
                    />
                    <label className="block mt-2 text-[11px] text-[#94A3B8]">
                      Scope
                      <select
                        value={editScope}
                        onChange={(e) => setEditScope(e.target.value)}
                        data-testid="memory-edit-scope"
                        className="ml-2 bg-[#030306] border border-white/15 rounded-lg px-2 py-1.5 text-xs text-[#F8FAFC]"
                      >
                        {scopeOptions.map((o) => (<option key={o} value={o}>{o}</option>))}
                      </select>
                    </label>
                    <div className="flex gap-2 mt-2">
                      <button
                        onClick={() => saveEdit(m.id)}
                        className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-bold cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => setEditingId(null)}
                        className="px-3 py-1.5 rounded-lg border border-white/15 text-xs text-[#94A3B8] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-[14.5px] leading-relaxed text-[#F8FAFC] mt-1.5 [overflow-wrap:anywhere]">
                    {m.text}
                  </p>
                )}
              </div>
              {editingId !== m.id && (
                <div className="flex flex-col gap-1.5 shrink-0">
                  <button
                    onClick={() => {
                      setEditingId(m.id);
                      setEditText(m.text);
                      setEditScope(m.scope || 'General');
                    }}
                    className="flex items-center gap-1 text-xs border border-white/15 rounded-lg px-2.5 py-1.5 text-[#94A3B8] hover:text-white transition-colors cursor-pointer"
                  >
                    <Pencil size={11} /> Edit
                  </button>
                  <button
                    onClick={() => {
                      if (confirm('Delete this memory?')) onDelete(m.id);
                    }}
                    className="flex items-center gap-1 text-xs border border-white/15 rounded-lg px-2.5 py-1.5 text-[#F8FAFC] hover:border-[#2563EB]/50 transition-colors cursor-pointer"
                  >
                    <Trash2 size={11} /> Delete
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Add memory */}
        {adding ? (
          <div className="rounded-2xl bg-[#070911] border border-[#2563EB]/50 p-4 mt-3">
            <textarea
              autoFocus
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              rows={3}
              placeholder="Something Anthony ASI should remember…"
              className="w-full bg-[#030306] border border-white/15 rounded-lg p-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#2563EB]/60 resize-none"
            />
            <label className="block mt-2 text-[11px] text-[#94A3B8]">
              Scope — pick a project/job, or type a new one
              <input
                value={newScope}
                onChange={(e) => setNewScope(e.target.value)}
                list="memory-scope-options"
                data-testid="memory-new-scope"
                className="block mt-1 w-full bg-[#030306] border border-white/15 rounded-lg px-2.5 py-2 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#2563EB]/60"
              />
              <datalist id="memory-scope-options">
                {scopeOptions.map((o) => (<option key={o} value={o} />))}
              </datalist>
            </label>
            <div className="flex gap-2 mt-2">
              <button
                onClick={saveNew}
                className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-bold cursor-pointer"
              >
                Save memory
              </button>
              <button
                onClick={() => setAdding(false)}
                className="px-3 py-1.5 rounded-lg border border-white/15 text-xs text-[#94A3B8] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setAdding(true)}
            className="w-full mt-3 border-[1.5px] border-dashed border-[#2563EB]/60 text-[#93C5FD] rounded-2xl py-3.5 font-bold text-sm hover:bg-[#2563EB]/10 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
          >
            <Plus size={15} /> Add a memory
          </button>
        )}

        {/* Memory on/off */}
        <div className="rounded-2xl bg-[#070911] border border-white/10 p-4 mt-4 flex justify-between items-center gap-4">
          <div>
            <strong className="text-sm text-[#F8FAFC]">{`Memory is ${memoryEnabled ? 'on' : 'off'}`}</strong>
            <p className="text-xs text-[#94A3B8] mt-0.5 leading-relaxed">
              New memories are announced in chat the moment they are saved.
            </p>
          </div>
          <button
            role="switch"
            aria-checked={memoryEnabled}
            onClick={() => onToggleEnabled(!memoryEnabled)}
            className={`w-12 h-7 rounded-full relative flex-none transition-colors cursor-pointer ${
              memoryEnabled ? 'bg-[#232833]' : 'bg-slate-700'
            }`}
          >
            <span
              className={`absolute top-[3px] w-[22px] h-[22px] rounded-full bg-white transition-all ${
                memoryEnabled ? 'right-[3px]' : 'right-[23px]'
              }`}
            />
          </button>
        </div>

        {/* Tools */}
        <div className="flex justify-between mt-4 text-sm">
          <button
            onClick={handleExport}
            className="flex items-center gap-1.5 border border-white/15 rounded-[10px] px-3 py-2 text-[#94A3B8] hover:text-white transition-colors cursor-pointer"
          >
            <Download size={14} /> Export memory
          </button>
          <button
            onClick={() => {
              if (memories.length === 0) {
                setDeleteAllNote('Memory is already empty — there is nothing to delete.');
                return;
              }
              setDeleteAllNote(null);
              setConfirmDeleteAll(true);
            }}
            data-testid="memory-delete-all"
            className="text-[#F8FAFC] px-2 py-2 cursor-pointer"
          >
            Delete all memory
          </button>
        </div>
        {confirmDeleteAll && (
          <div
            className="mt-3 rounded-2xl border border-red-400/40 bg-red-500/10 p-4 text-sm"
            data-testid="memory-delete-all-confirm"
            role="alertdialog"
            aria-label="Confirm delete all memory"
          >
            <p className="text-red-100 leading-relaxed">
              {`Delete all ${memories.length} ${memories.length === 1 ? 'memory' : 'memories'}? This cannot be undone.`}
            </p>
            <div className="flex gap-2 mt-3">
              <button
                onClick={() => {
                  const n = memories.length;
                  onDeleteAll();
                  setConfirmDeleteAll(false);
                  setDeleteAllNote(`All memory deleted — ${n} ${n === 1 ? 'item' : 'items'} erased.`);
                }}
                data-testid="memory-delete-all-yes"
                className="px-4 py-2 rounded-lg bg-red-500/90 hover:bg-red-500 text-white text-xs font-bold cursor-pointer"
              >
                Yes, delete all memory
              </button>
              <button
                onClick={() => setConfirmDeleteAll(false)}
                className="px-4 py-2 rounded-lg border border-white/15 text-xs text-[#F8FAFC] cursor-pointer"
              >
                Keep my memory
              </button>
            </div>
          </div>
        )}
        {deleteAllNote && (
          <p className="mt-3 text-sm text-[#93C5FD]" data-testid="memory-delete-all-note" role="status">
            {deleteAllNote}
          </p>
        )}
      </div>
      </div>
    </div>
  );
};
