import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Check,
  ChevronRight,
  Crown,
  ListTodo,
  Loader2,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import AntAvatar from './AntAvatar';
import ApprovalCard from './ApprovalCard';
import {
  ACR_ESTIMATES,
  ANT_COLORS,
  ANT_TEMPLATES,
  ANT_TOOLS,
  CREDITS_NOT_LIVE_LINE,
  antStatusLine,
  relTime,
  templateById,
  type AntDef,
  type ApprovalItem,
} from '../lib/ants';
import type { ArtifactItem, TaskItem } from '../lib/store';
import {
  connectorSummaryLine,
  createAgentTask,
  fetchAllConnectors,
  listAgentTasks,
  type AgentTask,
  type ConnectorStatus,
} from '../lib/api';

/* Shared shell for the Ants sub-screens: back row + title, app tokens. */
function ScreenShell({
  title,
  sub,
  onBack,
  children,
}: {
  title: string;
  sub?: string;
  onBack: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="flex-1 overflow-y-auto bg-[var(--shell)] px-4 pb-16 pt-4 sm:px-6">
      <div className="mx-auto w-full max-w-2xl">
        <button
          type="button"
          onClick={onBack}
          data-testid="screen-back"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full pr-3 text-[13px] font-semibold text-royal-300 transition hover:text-royal-200"
        >
          <ArrowLeft size={16} /> Ants
        </button>
        <h1 className="font-serif-display mt-1 text-[26px] leading-tight text-white">{title}</h1>
        {sub && <p className="mt-1 text-[13.5px] leading-relaxed text-slate-400">{sub}</p>}
        <div className="mt-5">{children}</div>
      </div>
    </div>
  );
}

const TONE_DOT: Record<string, string> = {
  you: '#F59E0B',
  work: '#3B82F6',
  warn: '#EF4444',
  ok: '#10B981',
  idle: '#475569',
};

/* ================================ HOME ================================ */

export function AntsHome({
  ants,
  tasks,
  approvals,
  onOpenAnt,
  onOpenCreate,
  onOpenTools,
  onOpenTasks,
  onOpenBots,
  onBrief,
  onApprove,
  onDismissApproval,
  onTogglePause,
  onEditAnt,
  onBackToChat,
}: {
  ants: AntDef[];
  tasks: TaskItem[];
  approvals: ApprovalItem[];
  onBackToChat: () => void;
  onOpenAnt: (ant: AntDef) => void;
  onOpenCreate: () => void;
  onOpenTools: () => void;
  onOpenTasks: () => void;
  onOpenBots: () => void;
  onBrief: () => void;
  onApprove: (a: ApprovalItem) => void;
  onDismissApproval: (a: ApprovalItem) => void;
  onTogglePause: (ant: AntDef) => void;
  onEditAnt: (ant: AntDef) => void;
}) {
  const now = Date.now();
  const visibleApprovals = approvals.filter((a) => a.status !== 'dismissed');
  const needsYou = visibleApprovals.filter((a) => a.status === 'pending');
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  const doneToday = tasks.filter(
    (t) => t.status === 'completed' && t.updatedAt >= dayStart.getTime(),
  ).length;
  const chief = ants[0];
  const rest = ants.slice(1);

  return (
    <div className="flex-1 overflow-y-auto bg-[var(--shell)] px-4 pb-16 pt-4 sm:px-6">
      <div className="mx-auto w-full max-w-2xl">
        <button
          type="button"
          onClick={onBackToChat}
          data-testid="ants-to-chat"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full pr-3 text-[13px] font-semibold text-royal-300 transition hover:text-royal-200"
        >
          <ArrowLeft size={16} /> Chat
        </button>
        {/* header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="font-serif-display text-[28px] leading-tight text-white">My Ants</h1>
            <p className="mt-1 max-w-[300px] text-[13px] leading-relaxed text-slate-400">
              Your crew. Message an Ant, it turns chat into tasks — finished work lands back in
              the thread.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenCreate}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-[var(--text)] px-4 text-[13.5px] font-bold text-[var(--bg0)] transition hover:opacity-85 active:scale-[0.98]"
          >
            <Plus size={16} /> New Ant
          </button>
        </div>

        {/* Morning Brief — real state only */}
        <section className="matte-card mt-5 overflow-hidden rounded-3xl" data-testid="brief-card">
          <div className="relative h-28 w-full">
            <img
              src="/images/morning-brief.jpg"
              alt="Laptop and coffee at a morning workspace"
              className="h-full w-full object-cover"
            />
            <div className="hero-scrim absolute inset-0" />
            <div className="absolute bottom-2.5 left-4 right-4 flex items-end justify-between">
              <div>
                <p className="text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-royal-300">
                  Morning Brief
                </p>
                <p className="text-[15px] font-bold text-white">
                  {new Date(now).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
                </p>
              </div>
            </div>
          </div>
          <div className="p-4">
            <p className="text-[13.5px] leading-relaxed text-slate-300">
              {doneToday > 0
                ? `${doneToday} task${doneToday > 1 ? 's' : ''} finished today. `
                : 'Nothing finished yet today. '}
              {needsYou.length > 0
                ? `${needsYou.length} approval${needsYou.length > 1 ? 's' : ''} waiting on you.`
                : 'No approvals waiting.'}{' '}
              Built from your live crew state — never invented.
            </p>
            <button
              type="button"
              onClick={onBrief}
              className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-royal-600 px-4 text-[13.5px] font-bold text-white transition hover:bg-royal-500"
            >
              Open brief in Chief Ant <ArrowRight size={15} />
            </button>
          </div>
        </section>

        {/* Needs You */}
        {visibleApprovals.length > 0 && (
          <section className="mt-6" data-testid="needs-you">
            <h2 className="flex items-center gap-2 text-[12px] font-extrabold uppercase tracking-[0.14em] text-amber-300">
              <Bell size={14} /> Needs you
            </h2>
            <div className="mt-3 space-y-3">
              {visibleApprovals.map((a) => (
                <ApprovalCard
                  key={a.id}
                  approval={a}
                  onApprove={onApprove}
                  onDismiss={onDismissApproval}
                />
              ))}
            </div>
          </section>
        )}

        {/* Roster */}
        <section className="mt-6">
          <h2 className="text-[12px] font-extrabold uppercase tracking-[0.14em] text-slate-400">
            The crew
          </h2>
          <div className="mt-3 space-y-2.5">
            {chief && (
              <AntRow
                ant={chief}
                tasks={tasks}
                approvals={approvals}
                now={now}
                lead
                onOpen={onOpenAnt}
                onTogglePause={onTogglePause}
                onEdit={onEditAnt}
              />
            )}
            {rest.map((ant) => (
              <AntRow
                key={ant.id}
                ant={ant}
                tasks={tasks}
                approvals={approvals}
                now={now}
                onOpen={onOpenAnt}
                onTogglePause={onTogglePause}
                onEdit={onEditAnt}
              />
            ))}
            <button
              type="button"
              onClick={onOpenCreate}
              className="flex min-h-[64px] w-full items-center gap-3 rounded-2xl border border-dashed border-royal-500/40 px-4 text-left transition hover:border-royal-400 hover:bg-royal-500/5"
            >
              <span className="grid h-11 w-11 place-items-center rounded-full bg-royal-500/10 text-royal-300">
                <Plus size={19} />
              </span>
              <span>
                <span className="block text-[14.5px] font-bold text-white">Create an Ant</span>
                <span className="block text-[12.5px] text-slate-400">
                  Pick a template or build your own — name it, face it, brief it.
                </span>
              </span>
            </button>
          </div>
        </section>

        {/* THE AD (Amendment 3, triple threat): Bot Connectors are a
            promoted feature, not a settings line — the promo strip
            rides the crew home with the bots' own logos. */}
        <button
          type="button"
          onClick={onOpenBots}
          data-testid="bots-promo"
          className="matte-card mt-6 flex w-full items-center gap-3 rounded-2xl px-4 py-3.5 text-left transition hover:border-royal-500/40"
        >
          <span className="flex shrink-0 -space-x-2">
            <img
              src="/images/bots/claude.webp"
              alt="Claude logo"
              className="h-[34px] w-[34px] rounded-[9px] object-cover ring-2 ring-[#0B1226]"
            />
            <img
              src="/images/bots/grok.png"
              alt="Grok logo"
              className="h-[34px] w-[34px] rounded-[9px] bg-black object-contain p-[3px] ring-2 ring-[#0B1226]"
            />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[10px] font-extrabold uppercase tracking-[0.18em] text-royal-300">
              New · Bot Connectors
            </span>
            <span className="mt-0.5 block text-[13.5px] font-bold leading-snug text-white">
              Connect Claude &amp; Grok — your other bots, on your crew
            </span>
            <span className="block text-[11.5px] text-slate-400">
              The big assistants don’t offer that. Anthony does.
            </span>
          </span>
          <ArrowRight size={17} className="shrink-0 text-royal-300" />
        </button>

        {/* Quick lanes */}
        <div className="mt-6 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onOpenTasks}
            className="matte-card flex min-h-[56px] items-center gap-2.5 rounded-2xl px-4 text-left transition hover:border-royal-500/40"
          >
            <ListTodo size={18} className="shrink-0 text-royal-300" />
            <span>
              <span className="block text-[13.5px] font-bold text-white">Tasks &amp; Results</span>
              <span className="block text-[11.5px] text-slate-400">Everything the crew ran</span>
            </span>
          </button>
          <button
            type="button"
            onClick={onOpenTools}
            className="matte-card flex min-h-[56px] items-center gap-2.5 rounded-2xl px-4 text-left transition hover:border-royal-500/40"
          >
            <Wrench size={18} className="shrink-0 text-royal-300" />
            <span>
              <span className="block text-[13.5px] font-bold text-white">Tools</span>
              <span className="block text-[11.5px] text-slate-400">Live connector status</span>
            </span>
          </button>
        </div>

        <p className="mt-6 flex items-start gap-2 text-[11.5px] leading-relaxed text-slate-500">
          <Crown size={13} className="mt-0.5 shrink-0 text-amber-400/80" />
          {CREDITS_NOT_LIVE_LINE}
        </p>
      </div>
    </div>
  );
}

function AntRow({
  ant,
  tasks,
  approvals,
  now,
  lead = false,
  onOpen,
  onTogglePause,
  onEdit,
}: {
  ant: AntDef;
  tasks: TaskItem[];
  approvals: ApprovalItem[];
  now: number;
  lead?: boolean;
  onOpen: (ant: AntDef) => void;
  onTogglePause: (ant: AntDef) => void;
  onEdit: (ant: AntDef) => void;
}) {
  const status = antStatusLine(ant, tasks, approvals, now);
  // Living heads: the face carries the same state as the status line.
  const mood =
    status.tone === 'you' || status.tone === 'warn'
      ? 'attention'
      : status.tone === 'work'
        ? 'working'
        : status.tone === 'ok'
          ? 'done'
          : 'idle';
  return (
    <div
      className={`matte-card flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 ${
        lead ? 'border-royal-500/40' : ''
      }`}
    >
      <button
        type="button"
        onClick={() => onOpen(ant)}
        className="flex min-h-[48px] min-w-0 flex-1 items-center gap-3 text-left"
        aria-label={`Chat with ${ant.name}`}
      >
        <AntAvatar shape={ant.shape} color={ant.color} size={lead ? 52 : 46} chief={ant.system} paused={ant.paused} mood={mood} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-bold leading-snug text-white">{ant.name}</span>
          <span className="mt-0.5 flex items-start gap-1.5 text-[12.5px] text-slate-400">
            <span
              className="mt-[5px] h-[7px] w-[7px] shrink-0 rounded-full"
              style={{ background: TONE_DOT[status.tone] }}
            />
            <span className="line-clamp-2 leading-snug">
              <span className="font-semibold uppercase tracking-wide text-slate-500">{ant.role} · </span>
              {status.text}
            </span>
          </span>
        </span>
        <ChevronRight size={17} className="shrink-0 text-slate-500" />
      </button>
      {!ant.system && (
        <span className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={() => onTogglePause(ant)}
            aria-label={ant.paused ? `Resume ${ant.name}` : `Pause ${ant.name}`}
            className="grid h-10 w-10 place-items-center rounded-full text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            {ant.paused ? <Play size={15} /> : <Pause size={15} />}
          </button>
          <button
            type="button"
            onClick={() => onEdit(ant)}
            aria-label={`Edit ${ant.name}`}
            className="grid h-10 w-10 place-items-center rounded-full text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <Pencil size={15} />
          </button>
        </span>
      )}
    </div>
  );
}

/* =============================== CREATE =============================== */

export function CreateAntScreen({
  editing,
  isPro,
  onSave,
  onDelete,
  onBack,
  onProUpsell,
}: {
  editing?: AntDef | null;
  isPro: boolean;
  onSave: (ant: AntDef) => void;
  onDelete: (ant: AntDef) => void;
  onBack: () => void;
  onProUpsell: () => void;
}) {
  const firstTemplate = ANT_TEMPLATES[1];
  const [templateId, setTemplateId] = useState(editing?.templateId ?? firstTemplate.id);
  const [name, setName] = useState(editing?.name ?? firstTemplate.name);
  const [role, setRole] = useState(editing?.role ?? firstTemplate.role);
  const [instructions, setInstructions] = useState(editing?.instructions ?? firstTemplate.instructions);
  const [shape, setShape] = useState<AntDef['shape']>(editing?.shape ?? firstTemplate.shape);
  const [color, setColor] = useState(editing?.color ?? firstTemplate.color);
  const [tools, setTools] = useState<string[]>(editing?.tools ?? [...firstTemplate.tools]);

  const applyTemplate = (id: string) => {
    setTemplateId(id);
    if (id === 'custom') {
      setName('');
      setRole('');
      setInstructions('');
      setTools(['web']);
      return;
    }
    const tpl = templateById(id);
    if (!tpl) return;
    setName(tpl.name);
    setRole(tpl.role);
    setInstructions(tpl.instructions);
    setShape(tpl.shape);
    setColor(tpl.color);
    setTools([...tpl.tools]);
  };

  const toggleTool = (id: string) =>
    setTools((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));

  const named = name.trim().length > 0;
  const canSave = named && role.trim().length > 0;

  const save = () => {
    if (!canSave) return;
    if (!isPro && !editing) {
      // The gate presents alone: the sheet steps aside so the
      // paywall is never buried under it.
      onProUpsell();
      onBack();
      return;
    }
    onSave({
      id: editing?.id ?? `ant-${Date.now().toString(36)}`,
      name: name.trim(),
      role: role.trim(),
      templateId,
      instructions: instructions.trim(),
      shape,
      color,
      tools,
      createdAt: editing?.createdAt ?? Date.now(),
      paused: editing?.paused,
    });
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={editing ? 'Edit Ant' : 'Create an Ant'}>
      <style>{`
        @keyframes aa-ant-bounce {
          0%, 100% { transform: translateY(0) scale(1, 1); }
          30% { transform: translateY(-11px) scale(0.98, 1.03); }
          55% { transform: translateY(0) scale(1.04, 0.94); }
          70% { transform: translateY(-4px) scale(1, 1); }
        }
        .aa-ant-bounce { animation: aa-ant-bounce 1.9s ease-in-out infinite; transform-origin: 50% 88%; }
        @media (prefers-reduced-motion: reduce) {
          .aa-ant-bounce { animation: none !important; }
        }
      `}</style>
      <button type="button" aria-label="Close" onClick={onBack} className="absolute inset-0 bg-black/65 backdrop-blur-[2px]" />
      <div className="relative max-h-[92dvh] w-full max-w-[430px] overflow-y-auto rounded-t-[28px] bg-[#0A0F22] px-5 pb-6 pt-3 text-white shadow-2xl ring-1 ring-white/10 sm:rounded-[28px]" data-testid="create-ant-sheet">
        <div className="mx-auto h-1.5 w-10 rounded-full bg-white/20 sm:hidden" aria-hidden="true" />
        <button
          type="button"
          onClick={onBack}
          data-testid="create-close"
          aria-label="Close"
          className="absolute right-3.5 top-3.5 grid h-10 w-10 place-items-center rounded-full bg-white/8 text-slate-300 transition hover:bg-white/15 hover:text-white"
        >
          <X size={18} />
        </button>

        <h2 className="mt-2 text-center text-[19px] font-extrabold tracking-tight">
          {editing ? `Edit ${editing.name}` : 'Create an Ant'}
        </h2>

        {/* LIVE PREVIEW — the owner's head, bouncing while you create.
            It re-renders the instant a colorway is tapped. */}
        <div className="mt-3 flex flex-col items-center">
          <span className="aa-ant-bounce block">
            <AntAvatar color={color} size={128} chief={editing?.templateId === 'chief'} />
          </span>
          <p className="mt-2 max-w-full truncate text-[16px] font-bold">{name || 'Your Ant'}</p>
          <p className="max-w-full truncate text-[12.5px] text-slate-400">{role || 'Pick a job below'}</p>
        </div>

        {/* NAME */}
        <label className="mt-5 block text-[12px] font-extrabold uppercase tracking-[0.14em] text-slate-400" htmlFor="create-ant-name">
          Name your Ant
        </label>
        <input
          id="create-ant-name"
          data-testid="create-name-input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Inbox Ant"
          maxLength={40}
          className="mt-2 min-h-[50px] w-full rounded-2xl border border-white/12 bg-black/30 px-4 text-[15px] text-white placeholder:text-slate-500"
        />

        {/* COLORWAY — our shape IS the head; color is the variable.
            Tapping a head re-renders the preview above, instantly. */}
        <h3 className="mt-5 text-[12px] font-extrabold uppercase tracking-[0.14em] text-slate-400">
          Colorway
        </h3>
        <div className="mt-2.5 grid grid-cols-6 gap-2">
          {ANT_COLORS.map((c) => (
            <button
              key={c.hex}
              type="button"
              onClick={() => setColor(c.hex)}
              aria-label={`Colorway: ${c.label}`}
              aria-pressed={color === c.hex}
              data-testid={`head-treatment-${c.label.toLowerCase()}`}
              className={`grid aspect-square place-items-center rounded-2xl border transition ${
                color === c.hex ? 'border-royal-400 bg-royal-500/15 scale-[1.05]' : 'border-white/10 hover:bg-white/5'
              }`}
            >
              <AntAvatar color={c.hex} size={40} />
            </button>
          ))}
        </div>

        {/* JOB — the personality axis our system really supports: it
            sets the Ant's role, briefing and tools (persona). */}
        <h3 className="mt-5 text-[12px] font-extrabold uppercase tracking-[0.14em] text-slate-400">
          Job — what it does
        </h3>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {ANT_TEMPLATES.filter((t) => t.id !== 'chief').map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => applyTemplate(t.id)}
              className={`min-h-[40px] rounded-full px-3.5 text-[13px] font-semibold transition ${
                templateId === t.id
                  ? 'bg-royal-600 text-white'
                  : 'border border-white/15 text-slate-200 hover:bg-white/10'
              }`}
            >
              {t.name}
            </button>
          ))}
          <button
            type="button"
            onClick={() => applyTemplate('custom')}
            className={`min-h-[40px] rounded-full px-3.5 text-[13px] font-semibold transition ${
              templateId === 'custom'
                ? 'bg-royal-600 text-white'
                : 'border border-dashed border-royal-500/40 text-royal-200 hover:bg-royal-500/10'
            }`}
          >
            Custom
          </button>
        </div>
        <input
          data-testid="create-role-input"
          value={role}
          onChange={(e) => setRole(e.target.value)}
          placeholder="Role — e.g. Inbox & Email"
          maxLength={48}
          className="mt-2.5 min-h-[48px] w-full rounded-2xl border border-white/12 bg-black/30 px-4 text-[14.5px] text-white placeholder:text-slate-500"
        />

        {/* OPTIONAL DEPTH — briefing + tool grants (real: persona +
            per-Ant tool access). Not required to create. */}
        <h3 className="mt-5 text-[12px] font-extrabold uppercase tracking-[0.14em] text-slate-400">
          Brief &amp; tools <span className="font-semibold normal-case tracking-normal text-slate-500">(optional)</span>
        </h3>
        <textarea
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          placeholder="Instructions — what this Ant does, its voice, its rules."
          rows={3}
          maxLength={1200}
          className="mt-2.5 w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-3 text-[14px] leading-relaxed text-white placeholder:text-slate-500"
        />
        <div className="mt-2.5 space-y-2">
          {ANT_TOOLS.map((tool) => {
            const on = tools.includes(tool.id);
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => toggleTool(tool.id)}
                className={`flex min-h-[52px] w-full items-center gap-3 rounded-2xl border px-3.5 text-left transition ${
                  on ? 'border-royal-500/45 bg-royal-500/[0.07]' : 'border-white/10 hover:bg-white/5'
                }`}
                aria-pressed={on}
              >
                <span
                  className={`grid h-6 w-6 shrink-0 place-items-center rounded-md border ${
                    on ? 'border-royal-400 bg-royal-600 text-white' : 'border-white/20 text-transparent'
                  }`}
                >
                  <Check size={14} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] font-bold text-white">{tool.label}</span>
                  <span className="block truncate text-[12px] text-slate-400">{tool.blurb}</span>
                </span>
                <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {tool.live === 'chat' ? 'In chat' : tool.live === 'status' ? 'Status' : 'House lane'}
                </span>
              </button>
            );
          })}
        </div>

        {editing && !editing.system && (
          <button
            type="button"
            onClick={() => onDelete(editing)}
            className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-red-500/30 text-[13px] font-semibold text-red-300 transition hover:bg-red-500/10"
          >
            <Trash2 size={15} /> Delete this Ant
          </button>
        )}

        {/* STICKY FOOTER — Create is always in thumb reach, never
            buried under the scroll (the reference sheet pins it). */}
        <div className="sticky bottom-0 -mx-5 mt-6 bg-[#0A0F22]/95 px-5 pb-1 pt-3 backdrop-blur">
          <button
            type="button"
            onClick={save}
            disabled={!canSave}
            data-testid="create-save"
            className="flex min-h-[54px] w-full items-center justify-center rounded-full bg-white text-[15.5px] font-bold text-slate-950 transition enabled:hover:bg-slate-200 enabled:active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {editing ? 'Save Ant' : 'Create Ant — start chatting'}
          </button>
          {!canSave && (
            <p className="mt-2.5 text-center text-[12.5px] leading-relaxed text-amber-300/90" data-testid="create-save-reason">
              {!named
                ? 'Waiting for a name — your Ant needs one to join the crew.'
                : 'Almost there — give it a job so it knows its work.'}
            </p>
          )}
          {!isPro && !editing && (
            <p className="mt-2.5 text-center text-[12px] leading-relaxed text-slate-500">
              Custom Ants are Premium. Chief Ant is yours free — full crew unlocks with the
              training + Premium, never by payment alone.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}


/* ================================ TOOLS =============================== */

const CONNECTOR_LABELS: Record<string, string> = {
  shopify: 'Shopify — store',
  printful: 'Printful — print on demand',
  square: 'Square — invoices',
  twilio: 'Twilio — phone line',
  stripe: 'Stripe — payments',
  github: 'GitHub — code',
  supabase: 'Supabase — database',
};

export function AntToolsScreen({ ants, onBack }: { ants: AntDef[]; onBack: () => void }) {
  const [statuses, setStatuses] = useState<Record<string, ConnectorStatus> | null>(null);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  const load = async () => {
    setError('');
    try {
      const all = await fetchAllConnectors();
      const byService: Record<string, ConnectorStatus> = {};
      for (const st of all) byService[st.service] = st;
      setStatuses(byService);
    } catch {
      setError('Tool status could not be loaded — the connector service did not answer.');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const runCheck = async (service: string) => {
    setChecking(service);
    setNotice('');
    try {
      const { task } = await createAgentTask('connector', { service });
      setNotice(
        task.status === 'done'
          ? `${CONNECTOR_LABELS[service] ?? service}: check finished — see Tasks & Results.`
          : `${CONNECTOR_LABELS[service] ?? service}: check recorded as “${task.status}” — see Tasks & Results.`,
      );
      void load();
    } catch {
      setNotice('The check could not be submitted — the task engine did not answer.');
    } finally {
      setChecking(null);
    }
  };

  return (
    <ScreenShell
      title="Tools"
      sub="Real status from the app's own connector service. A check runs through the task engine and lands in Tasks & Results."
      onBack={onBack}
    >
      {error && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-[13px] text-red-200">
          {error}
          <button type="button" onClick={() => void load()} className="ml-2 font-bold underline">
            Retry
          </button>
        </div>
      )}
      {!statuses && !error && (
        <div className="space-y-2.5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="boot-skeleton h-[64px] rounded-2xl" />
          ))}
        </div>
      )}
      {notice && (
        <p className="mb-3 rounded-xl border border-royal-500/30 bg-royal-500/10 px-3.5 py-2.5 text-[12.5px] text-royal-100">
          {notice}
        </p>
      )}
      <div className="space-y-2.5">
        <div className="matte-card flex min-h-[64px] items-center gap-3 rounded-2xl px-4">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400" />
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-bold text-white">Web Research</p>
            <p className="truncate text-[12px] text-slate-400">Built in — searches and reads pages inside chat tasks.</p>
          </div>
          <span className="text-[10.5px] font-bold uppercase tracking-wider text-emerald-300">Live</span>
        </div>
        {Object.keys(CONNECTOR_LABELS).map((service) => {
          const st = statuses?.[service];
          return (
            <div key={service} className="matte-card flex min-h-[64px] items-center gap-3 rounded-2xl px-4">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ background: !st ? '#475569' : st.connected ? '#34D399' : '#F59E0B' }}
              />
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-bold text-white">{CONNECTOR_LABELS[service]}</p>
                <p className="truncate text-[12px] text-slate-400">
                  {!st
                    ? 'Checking…'
                    : st.connected
                      ? connectorSummaryLine(st)
                      : st.setup
                        ? `Owner setup needed (${st.missing?.join(', ') ?? 'keys'}).`
                        : 'Not connected.'}
                </p>
              </div>
              <button
                type="button"
                disabled={checking === service}
                onClick={() => void runCheck(service)}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border border-white/15 px-3 text-[12px] font-semibold text-slate-100 transition hover:bg-white/10 disabled:opacity-50"
              >
                {checking === service ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
                Check
              </button>
            </div>
          );
        })}
      </div>

      <h3 className="mt-7 text-[12px] font-extrabold uppercase tracking-[0.14em] text-slate-400">
        House lanes &amp; grants
      </h3>
      <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-500">
        Gmail, Calendar, Drive and Tasks run through the house connector lane. A grant scopes
        what an Ant may use them for — set grants when you create or edit an Ant.
      </p>
      <div className="mt-3 space-y-2">
        {ants.map((ant) => (
          <div key={ant.id} className="flex items-center gap-3 rounded-xl border border-white/8 px-3 py-2.5">
            <AntAvatar shape={ant.shape} color={ant.color} size={30} chief={ant.system} />
            <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-white">{ant.name}</span>
            <span className="truncate text-right text-[11.5px] text-slate-400">
              {ant.tools.length
                ? ant.tools
                    .map((id) => ANT_TOOLS.find((t) => t.id === id)?.label ?? id)
                    .join(' · ')
                : 'No tools granted'}
            </span>
          </div>
        ))}
      </div>
    </ScreenShell>
  );
}

/* ============================ TASKS & RESULTS ============================ */

export function AntTasksScreen({
  tasks,
  artifacts,
  onOpenArtifact,
  onCancelTask,
  onDeleteTask,
  onBack,
}: {
  tasks: TaskItem[];
  artifacts: ArtifactItem[];
  onOpenArtifact: (a: ArtifactItem) => void;
  onCancelTask: (t: TaskItem) => void;
  onDeleteTask: (t: TaskItem) => void;
  onBack: () => void;
}) {
  const [engine, setEngine] = useState<AgentTask[] | null>(null);
  const [engineStore, setEngineStore] = useState<string>('');
  const [engineError, setEngineError] = useState('');

  const loadEngine = async () => {
    setEngineError('');
    try {
      const res = await listAgentTasks();
      setEngine(res.tasks);
      setEngineStore(res.store);
    } catch {
      setEngineError('Engine tasks could not be loaded — the task service did not answer.');
      setEngine([]);
    }
  };

  useEffect(() => {
    void loadEngine();
  }, []);

  const sorted = useMemo(
    () => [...tasks].sort((a, b) => b.updatedAt - a.updatedAt),
    [tasks],
  );
  const artifactById = useMemo(
    () => new Map(artifacts.map((a) => [a.id, a])),
    [artifacts],
  );
  const now = Date.now();

  return (
    <ScreenShell
      title="Tasks & Results"
      sub="Everything the crew ran — finished work opens right here. Estimates are the design's planning rates; Credits are not live yet, so nothing is charged."
      onBack={onBack}
    >
      <h3 className="text-[12px] font-extrabold uppercase tracking-[0.14em] text-slate-400">
        Crew tasks
      </h3>
      {sorted.length === 0 && (
        <p className="mt-3 rounded-2xl border border-white/8 px-4 py-5 text-center text-[13px] text-slate-500">
          No tasks yet. Message an Ant and give it something to finish.
        </p>
      )}
      <div className="mt-3 space-y-2.5">
        {sorted.map((task) => {
          const artifact = task.artifactId ? artifactById.get(task.artifactId) : undefined;
          return (
            <div key={task.id} className="matte-card rounded-2xl p-4">
              <div className="flex items-start justify-between gap-3">
                <p className="min-w-0 text-[14px] font-bold leading-snug text-white">{task.title}</p>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-extrabold uppercase tracking-wide ${
                    task.status === 'completed'
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : task.status === 'running'
                        ? 'bg-royal-500/15 text-royal-300'
                        : task.status === 'failed'
                          ? 'bg-red-500/15 text-red-300'
                          : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {task.status}
                </span>
              </div>
              <p className="mt-1 text-[11.5px] text-slate-500">
                {task.kind} · est. {ACR_ESTIMATES[task.kind]} aCR · {relTime(task.updatedAt, now)}
              </p>
              {task.error && <p className="mt-1.5 text-[12px] text-red-300">{task.error}</p>}
              <div className="mt-2.5 flex flex-wrap gap-2">
                {artifact && (
                  <button
                    type="button"
                    onClick={() => onOpenArtifact(artifact)}
                    className="inline-flex min-h-[38px] items-center rounded-full bg-royal-600 px-3.5 text-[12.5px] font-bold text-white transition hover:bg-royal-500"
                  >
                    Open result
                  </button>
                )}
                {task.status === 'running' && (
                  <button
                    type="button"
                    onClick={() => onCancelTask(task)}
                    className="inline-flex min-h-[38px] items-center rounded-full border border-white/15 px-3.5 text-[12.5px] font-semibold text-slate-200 transition hover:bg-white/10"
                  >
                    Cancel
                  </button>
                )}
                {task.status !== 'running' && (
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task)}
                    className="inline-flex min-h-[38px] items-center rounded-full border border-white/10 px-3.5 text-[12.5px] font-semibold text-slate-400 transition hover:bg-white/10"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-7 flex items-center justify-between">
        <h3 className="text-[12px] font-extrabold uppercase tracking-[0.14em] text-slate-400">
          Engine tasks
        </h3>
        <button
          type="button"
          onClick={() => void loadEngine()}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-white/12 px-3 text-[12px] font-semibold text-slate-200 transition hover:bg-white/10"
        >
          <RefreshCw size={13} /> Refresh
        </button>
      </div>
      {engineStore && (
        <p className="mt-1 text-[11.5px] text-slate-500">
          Store: {engineStore === 'supabase' ? 'durable (Supabase)' : 'in-memory on the server instance — the durable store lands with the database migration'}
        </p>
      )}
      {engineError && <p className="mt-2 text-[12.5px] text-red-300">{engineError}</p>}
      {engine === null && !engineError && (
        <div className="mt-3 space-y-2.5">
          {[0, 1].map((i) => (
            <div key={i} className="boot-skeleton h-[56px] rounded-2xl" />
          ))}
        </div>
      )}
      {engine !== null && engine.length === 0 && !engineError && (
        <p className="mt-3 rounded-2xl border border-white/8 px-4 py-5 text-center text-[13px] text-slate-500">
          No engine tasks yet. Connector checks and approved actions land here.
        </p>
      )}
      <div className="mt-3 space-y-2.5">
        {(engine ?? []).map((task) => (
          <div key={task.id} className="rounded-2xl border border-white/8 px-4 py-3">
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 text-[13.5px] font-semibold leading-snug text-white">
                {task.type}
                {task.payload?.service ? ` · ${String(task.payload.service)}` : ''}
                {task.payload?.url ? ` · ${String(task.payload.url)}` : ''}
              </p>
              <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[10.5px] font-extrabold uppercase tracking-wide text-slate-200">
                {task.status}
              </span>
            </div>
            {typeof task.result?.summary === 'string' && (
              <p className="mt-1 line-clamp-2 text-[12px] text-slate-400">{task.result.summary}</p>
            )}
            {typeof task.result?.error === 'string' && (
              <p className="mt-1 text-[12px] text-red-300">{task.result.error}</p>
            )}
          </div>
        ))}
      </div>
    </ScreenShell>
  );
}
