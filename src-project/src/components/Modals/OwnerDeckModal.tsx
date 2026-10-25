import React, { useCallback, useEffect, useState } from 'react';
import { X, Lock, Brain, Play, ScrollText, ShieldCheck } from 'lucide-react';
import { AntLogo } from '../AntLogo';
import {
  getDeckToken,
  setDeckToken,
  fetchDeckState,
  askDeck,
  runDeckAction,
  type DeckState,
} from '../../lib/ownerDeck';

interface OwnerDeckModalProps {
  open: boolean;
  onClose: () => void;
}

/*
 * Owner Command Deck — the second brain's surface (owner doctrine,
 * Oct 24, 2026). Dual controllers only: ANT and the owner, here.
 *
 * The surface is honest about its gate: it asks for the owner token,
 * the server checks it against the app's owner lane, and any other
 * identity receives a 404 — the modal then shows a plain "not an owner
 * session" state and holds NO deck data. Customer tiers never see the
 * pack, the actions, or the audit log, not even as a locked teaser:
 * everything below renders only from data the server returned to an
 * owner-authenticated call.
 */
export const OwnerDeckModal: React.FC<OwnerDeckModalProps> = ({ open, onClose }) => {
  const [tokenInput, setTokenInput] = useState('');
  const [state, setState] = useState<DeckState | null>(null);
  const [denied, setDenied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<'ask' | 'actions' | 'log'>('ask');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<{ text: string; sources: string } | null>(null);
  const [actionResult, setActionResult] = useState<string>('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!getDeckToken()) {
      setState(null);
      return;
    }
    setLoading(true);
    try {
      const { status, data } = await fetchDeckState();
      if (status === 200 && data?.ok) {
        setState(data as DeckState);
        setDenied(false);
      } else {
        setState(null);
        setDenied(true);
        setDeckToken('');
      }
    } catch {
      setDenied(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  if (!open) return null;

  const unlock = async () => {
    const t = tokenInput.trim();
    if (!t) return;
    setDeckToken(t);
    setTokenInput('');
    await load();
  };

  const ask = async () => {
    const q = question.trim();
    if (!q || busy) return;
    setBusy(true);
    try {
      const { status, data } = await askDeck(q);
      if (status === 200 && data?.ok) {
        setAnswer({
          text: data.answer,
          sources: (data.sources || []).map((s: any) => `${s.file} · ${s.topic}`).join('  |  '),
        });
      } else if (status === 404) {
        setState(null);
        setDenied(true);
      } else {
        setAnswer({ text: data?.error || 'The deck could not answer that.', sources: '' });
      }
    } finally {
      setBusy(false);
    }
  };

  const runAction = async (actionId: string, params: Record<string, unknown>) => {
    if (busy) return;
    setBusy(true);
    setActionResult('');
    try {
      const { status, data } = await runDeckAction(actionId, params);
      setActionResult(`HTTP ${status}\n${JSON.stringify(data, null, 2)}`);
      void load();
    } catch (e: any) {
      setActionResult(`Request failed: ${String(e?.message || e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fadeIn" onClick={onClose}>
      <div
        className="relative w-full max-w-2xl bg-[#070911] border border-white/30 rounded-2xl shadow-2xl shadow-black/60 overflow-hidden text-[#F8FAFC] max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-1 w-full bg-gradient-to-r from-[#7f1d1d] via-[#dc2626] to-[#fca5a5]" />
        <div className="flex items-center justify-between p-5 border-b border-white/15 bg-[#070911]">
          <div className="flex items-center gap-3">
            <AntLogo size={34} />
            <div>
              <span className="text-[11px] font-mono uppercase tracking-widest text-[#dc2626] font-semibold block">
                Owner Only — Second Brain
              </span>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Brain className="text-[#dc2626]" size={20} />
                Owner Command Deck
              </h2>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white" aria-label="Close deck">
            <X size={18} />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-4">
          {!state && (
            <div className="space-y-3">
              <p className="text-sm text-slate-300 flex items-start gap-2">
                <Lock size={16} className="mt-0.5 flex-none text-[#dc2626]" />
                This deck answers only to the owner token — the same owner lane the app&apos;s
                server functions already use. Anyone else gets a 404: the deck does not exist
                for customer accounts.
              </p>
              {denied && (
                <p className="text-sm text-red-300">That token was not recognized as an owner session. Nothing was shown and nothing was logged under your name.</p>
              )}
              <div className="flex gap-2">
                <input
                  type="password"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && void unlock()}
                  placeholder="Owner token"
                  className="flex-1 bg-white/5 border border-white/15 rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#dc2626]"
                />
                <button
                  onClick={() => void unlock()}
                  disabled={loading || !tokenInput.trim()}
                  className="px-4 py-2.5 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] disabled:opacity-40 text-white text-sm font-semibold"
                >
                  {loading ? 'Checking…' : 'Unlock deck'}
                </button>
              </div>
              <p className="text-[11px] text-slate-500">Kept in this tab&apos;s session storage only — it clears when the tab closes.</p>
            </div>
          )}

          {state && (
            <>
              <div className="flex items-center gap-2 text-[12px] text-slate-400">
                <ShieldCheck size={14} className="text-emerald-400" />
                Knowledge pack v{state.brain.pack_version} · built {String(state.brain.pack_built_at).slice(0, 10)} ·{' '}
                {state.brain.pack_entries} entries across {state.brain.pack_files} files · audit store: {state.audit.store}
              </div>
              <div className="flex gap-2">
                {(
                  [
                    { id: 'ask', label: 'Ask the brain', icon: <Brain size={14} /> },
                    { id: 'actions', label: 'Actions', icon: <Play size={14} /> },
                    { id: 'log', label: 'Audit log', icon: <ScrollText size={14} /> },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setTab(t.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-medium ${tab === t.id ? 'bg-[#dc2626] text-white' : 'bg-white/5 text-slate-300 hover:bg-white/10'}`}
                  >
                    {t.icon}
                    {t.label}
                  </button>
                ))}
                <button
                  onClick={() => {
                    setDeckToken('');
                    setState(null);
                    setDenied(false);
                  }}
                  className="ml-auto px-3 py-1.5 rounded-lg text-[13px] bg-white/5 text-slate-400 hover:bg-white/10"
                >
                  Lock deck
                </button>
              </div>

              {tab === 'ask' && (
                <div className="space-y-3">
                  <div className="flex gap-2">
                    <input
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && void ask()}
                      placeholder="How many products are live? What is still blocking payouts?"
                      className="flex-1 bg-white/5 border border-white/15 rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#dc2626]"
                    />
                    <button
                      onClick={() => void ask()}
                      disabled={busy || !question.trim()}
                      className="px-4 py-2.5 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] disabled:opacity-40 text-white text-sm font-semibold"
                    >
                      Ask
                    </button>
                  </div>
                  {answer && (
                    <div className="bg-white/5 border border-white/10 rounded-xl p-4 space-y-2">
                      <p className="text-sm text-slate-200 whitespace-pre-wrap">{answer.text}</p>
                      {answer.sources && <p className="text-[11px] text-slate-500">From the pack: {answer.sources}</p>}
                    </div>
                  )}
                </div>
              )}

              {tab === 'actions' && (
                <div className="space-y-3">
                  {state.actions.map((a) => (
                    <div key={a.id} className="bg-white/5 border border-white/10 rounded-xl p-4 space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm font-semibold text-white">{a.label}</p>
                        {a.id === 'connector-status' && (
                          <button
                            onClick={() => void runAction('connector-status', {})}
                            disabled={busy}
                            className="px-3 py-1.5 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] disabled:opacity-40 text-white text-[13px] font-semibold"
                          >
                            Run live read
                          </button>
                        )}
                      </div>
                      <p className="text-[12.5px] text-slate-400">{a.note}</p>
                      <p className="text-[11px] text-slate-500">Runs via the deck API with action id “{a.id}” — params: {a.params.join(', ') || 'none'}.</p>
                    </div>
                  ))}
                  {actionResult && (
                    <pre className="bg-black/40 border border-white/10 rounded-xl p-3 text-[11px] text-slate-300 overflow-x-auto max-h-64 overflow-y-auto whitespace-pre-wrap">{actionResult}</pre>
                  )}
                </div>
              )}

              {tab === 'log' && (
                <div className="space-y-2">
                  {state.audit.entries.length === 0 && <p className="text-sm text-slate-400">No deck actions logged yet in this instance.</p>}
                  {state.audit.entries.map((e, i) => (
                    <div key={i} className="flex gap-3 text-[12.5px] bg-white/5 border border-white/10 rounded-lg px-3 py-2">
                      <span className="text-slate-500 font-mono flex-none">{String(e.ts).slice(0, 19).replace('T', ' ')}</span>
                      <span className="text-[#fca5a5] font-semibold flex-none uppercase">{e.kind}</span>
                      <span className="text-slate-300">{e.detail}</span>
                      <span className="text-slate-500 ml-auto flex-none">{e.outcome}</span>
                    </div>
                  ))}
                  <p className="text-[11px] text-slate-500">Store: {state.audit.store} (this warm instance). The durable log table lands with the Supabase migrations — until then the deck says so instead of pretending.</p>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
