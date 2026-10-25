import React, { useState } from 'react';
import {
  Rocket,
  ChevronUp,
  ChevronDown,
  Download,
  Expand,
  X,
  FileText,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Search,
  PenLine,
  Calculator,
  Palette,
  XCircle,
  RotateCcw,
  Trash2,
  Pencil,
} from 'lucide-react';
import type { ArtifactItem, TaskItem, TaskKind } from '../lib/store';
import { downloadArtifact } from '../lib/store';
import { MarkdownRenderer } from './MarkdownRenderer';
import { EmojiObjectButton } from './EmojiObjectButton';

/* ------------------------------------------------------------------ */
/* Quick actions — tapping one ASSIGNS REAL WORK (creates a task and   */
/* runs it through the chat/functions pipeline in App.tsx).            */
/* ------------------------------------------------------------------ */

export interface QuickAction {
  kind: TaskKind;
  label: string;
  prompt: string;
  title: string;
  icon: React.ReactNode;
}

export const QUICK_ACTIONS: QuickAction[] = [
  {
    kind: 'research',
    label: 'Research the latest news',
    title: 'Research: latest news',
    prompt: "What's in the news today? Give me the top stories with sources.",
    icon: <Search size={13} />,
  },
  {
    kind: 'research',
    label: 'Weather in Saint Charles',
    title: 'Research: Saint Charles weather',
    prompt: "What's the weather like in Saint Charles",
    icon: <Search size={13} />,
  },
  {
    kind: 'draft',
    label: 'Draft a follow-up note',
    title: 'Draft: follow-up note',
    prompt:
      'Draft a short, polite follow-up note I can send to a customer whose job estimate is still open. Keep it in my casual, plainspoken voice, no corporate fluff.',
    icon: <PenLine size={13} />,
  },
  {
    kind: 'estimate',
    label: 'Draft a job estimate',
    title: 'Estimate: kitchen remodel',
    prompt:
      'Help me plan a kitchen remodel estimate: list the line items, a realistic order of work, and what to measure on the walkthrough.',
    icon: <Calculator size={13} />,
  },
  {
    kind: 'image',
    label: 'Create a moodboard image',
    title: 'Image: agency moodboard',
    prompt:
      'create image of a dark creative agency hero scene in deep obsidian black with royal blue neon accents, CREATE BEYOND energy',
    icon: <Palette size={13} />,
  },
];

/** The mockup's CREATE BEYOND spec, as a REAL downloadable artifact. */
export function agencySpecArtifact(): ArtifactItem {
  return {
    id: 'spec-create-beyond',
    conversationId: 'home',
    title: 'creative-agency-moodboard-spec',
    kind: 'document',
    mime: 'text/markdown',
    createdAt: Date.now(),
    content: [
      '# CREATE BEYOND — Agency Moodboard Spec',
      '',
      'Design system: Obsidian black surfaces (#000000 / #030306 / #070911) with',
      'Royal Blue accents (#2563EB / #3B82F6), Inter for UI text, JetBrains Mono',
      'for code. Glass headers, neon-bordered bubbles and chips, a blue-gradient',
      'Send button, and a robot avatar with a glowing visor.',
      '',
      'Hero: CREATE BEYOND headline, Explore Work + Live Demo actions, velocity',
      'and metrics bento cards, +98.4% engagement stat card.',
      '',
      'Produced by Anthony ASI — download is the real spec text, not a demo.',
    ].join('\n'),
  };
}

/* ------------------------------------------------------------------ */
/* Artifact card — the mockup's moodboard footer card pattern:         */
/* filename + REAL Download + REAL Expand.                             */
/* ------------------------------------------------------------------ */

export const ArtifactCard: React.FC<{
  artifact: ArtifactItem;
  onExpand: (a: ArtifactItem) => void;
  onRenameArtifact?: (id: string, title: string) => void;
  onDeleteArtifact?: (id: string) => void;
}> = ({ artifact, onExpand, onRenameArtifact, onDeleteArtifact }) => (
  <div className="moodboard-outer-glow mt-3" data-testid="artifact-card">
    {artifact.kind === 'image' ? (
      <img
        src={artifact.content}
        alt={artifact.title}
        className="w-full max-h-64 object-cover cursor-pointer"
        onClick={() => onExpand(artifact)}
      />
    ) : (
      <div className="p-3.5 bg-obsidian-900/95">
        <p className="text-[13px] leading-relaxed text-slate-200 line-clamp-4 whitespace-pre-wrap">
          {artifact.content.replace(/^#+\s*/gm, '').slice(0, 320)}
        </p>
      </div>
    )}
    <div className="px-3 py-2 bg-obsidian-900/95 border-t border-royal-500/25">
      <div className="flex items-center gap-1.5 min-w-0">
        {artifact.kind === 'image' ? (
          <img src="/images/emoji/type-image.png" alt="" className="h-[18px] w-[18px] shrink-0 object-contain" />
        ) : (
          <img
            src={artifact.kind === 'research' ? '/images/emoji/type-research.png' : artifact.kind === 'estimate' ? '/images/emoji/type-chart.png' : '/images/emoji/type-doc.png'}
            alt=""
            className="h-[18px] w-[18px] shrink-0 object-contain"
          />
        )}
        <span className="text-[11px] text-slate-300 truncate font-medium">{artifact.title}</span>
      </div>
      {/* Action row (owner ruling, Oct 25 2026): four equal, fully
          visible 40px targets on their own row — the old shared row
          overflowed the card and clipped Delete out of reach. Delete
          is ONE direct tap: no confirm dialog, no rename detour. */}
      <div className="mt-2 flex items-stretch gap-1.5">
        <button
          onClick={() => downloadArtifact(artifact)}
          data-testid="artifact-download"
          className="flex-1 px-2 py-1.5 rounded-lg bg-obsidian-800 hover:bg-royal-900/50 border border-white/10 hover:border-royal-400/50 text-[11px] font-medium text-slate-200 flex items-center justify-center gap-1 transition cursor-pointer min-h-[40px]"
        >
          <Download size={12} className="text-royal-400" />
          <span>Download</span>
        </button>
        {onRenameArtifact && (
          <button
            onClick={() => { const t = prompt('Rename artifact', artifact.title); if (t) onRenameArtifact(artifact.id, t); }}
            data-testid="artifact-rename"
            className="flex-1 px-2 py-1.5 rounded-lg bg-obsidian-800 hover:bg-royal-900/50 border border-white/10 hover:border-royal-400/50 text-[11px] font-medium text-slate-200 flex items-center justify-center gap-1 transition cursor-pointer min-h-[40px]"
          >
            <Pencil size={11} className="text-royal-400" />
            <span>Rename</span>
          </button>
        )}
        {onDeleteArtifact && (
          <button
            onClick={() => onDeleteArtifact(artifact.id)}
            data-testid="artifact-delete"
            aria-label={`Delete ${artifact.title}`}
            className="flex-1 px-2 py-1.5 rounded-lg bg-obsidian-800 hover:bg-red-900/40 border border-white/10 hover:border-red-400/50 text-[11px] font-semibold text-red-200 flex items-center justify-center gap-1 transition cursor-pointer min-h-[40px]"
          >
            <Trash2 size={11} className="text-red-300" />
            <span>Delete</span>
          </button>
        )}
        {/* The result card's proposed action — opening the result —
            carries the ▶ START working emoji object (owner, Oct 25
            2026); it fires the same real expand and flips state. */}
        <EmojiObjectButton
          kind="start"
          compact
          label="Start"
          runningLabel="Opening"
          doneLabel="Opened"
          testId="artifact-expand"
          onFire={() => onExpand(artifact)}
        />
      </div>
    </div>
  </div>
);

/* ------------------------------------------------------------------ */
/* Artifact viewer — the mockup's fullscreen lightbox, with real data */
/* ------------------------------------------------------------------ */

export const ArtifactViewer: React.FC<{
  artifact: ArtifactItem | null;
  onClose: () => void;
  onRenameArtifact?: (id: string, title: string) => void;
  onDeleteArtifact?: (id: string) => void;
}> = ({ artifact, onClose, onRenameArtifact, onDeleteArtifact }) => {
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    if (artifact) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [artifact, onClose]);
  if (!artifact) return null;
  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/85 backdrop-blur-xl p-4"
      data-testid="artifact-viewer"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-3xl bg-obsidian-900 border border-royal-500/50 shadow-[0_0_80px_rgba(37,99,235,0.45)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 bg-obsidian-950 border-b border-royal-500/20 flex items-center justify-between gap-3 shrink-0">
          <span className="text-sm font-bold text-white truncate">{artifact.title}</span>
          <div className="flex items-center gap-2 shrink-0">
            {onRenameArtifact && (
              <button
                onClick={() => { const t = prompt('Rename artifact', artifact.title); if (t) onRenameArtifact(artifact.id, t); }}
                className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer min-h-[32px]"
                data-testid="viewer-rename"
              >
                <Pencil size={13} /> Rename
              </button>
            )}
            {onDeleteArtifact && (
              <button
                onClick={() => onDeleteArtifact(artifact.id)}
                className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-red-900/40 text-xs font-semibold text-red-200 flex items-center gap-1.5 cursor-pointer min-h-[32px]"
                data-testid="viewer-delete"
              >
                <Trash2 size={13} /> Delete
              </button>
            )}
            <button
              onClick={() => downloadArtifact(artifact)}
              className="px-3 py-1.5 rounded-lg royal-send-btn text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer min-h-[32px]"
            >
              <Download size={14} /> Download
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
              aria-label="Close viewer"
            >
              <X size={20} />
            </button>
          </div>
        </div>
        <div className="p-5 overflow-y-auto">
          {artifact.kind === 'image' ? (
            <img src={artifact.content} alt={artifact.title} className="w-full rounded-xl" />
          ) : (
            <div className="prose-storm">
              <MarkdownRenderer content={artifact.content} sources={[]} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Active Task & Resources — REAL tasks + artifacts.                  */
/* Desktop: the right rail. Mobile: rendered as a card (same content). */
/* ------------------------------------------------------------------ */

function statusBadge(status: TaskItem['status']) {
  if (status === 'running') return 'bg-royal-500/20 text-royal-300 border-royal-500/30';
  if (status === 'completed') return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
  if (status === 'cancelled') return 'bg-white/10 text-slate-300 border-white/20';
  return 'bg-red-500/15 text-red-300 border-red-500/30';
}
function statusLabel(status: TaskItem['status']) {
  return status === 'running' ? 'Running' : status === 'completed' ? 'Done' : status === 'cancelled' ? 'Cancelled' : 'Failed';
}

function TaskRow({ task }: { task: TaskItem }) {
  return (
    <div className="flex items-center justify-between gap-2 text-xs py-1" data-testid="task-row">
      <span className="flex items-center gap-2 text-slate-200 min-w-0">
        {task.status === 'running' ? (
          <Loader2 size={13} className="text-royal-400 animate-spin shrink-0" />
        ) : task.status === 'completed' ? (
          <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />
        ) : task.status === 'cancelled' ? (
          <XCircle size={13} className="text-slate-400 shrink-0" />
        ) : (
          <AlertCircle size={13} className="text-red-400 shrink-0" />
        )}
        <span className="truncate">{task.title}</span>
      </span>
      <span className={`text-[10px] px-2 py-0.5 rounded-full border shrink-0 ${statusBadge(task.status)}`}>
        {statusLabel(task.status)}
      </span>
    </div>
  );
}

export const TaskPanelBody: React.FC<{
  tasks: TaskItem[];
  artifacts: ArtifactItem[];
  onQuickAction: (a: QuickAction) => void;
  onExpandArtifact: (a: ArtifactItem) => void;
  onOpenConversation: (id: string) => void;
  onCancelTask?: (id: string) => void;
  onRetryTask?: (id: string) => void;
  onDeleteTask?: (id: string) => void;
  onRenameArtifact?: (id: string, title: string) => void;
  onDeleteArtifact?: (id: string) => void;
}> = ({ tasks, artifacts, onQuickAction, onExpandArtifact, onOpenConversation, onCancelTask, onRetryTask, onDeleteTask, onRenameArtifact, onDeleteArtifact }) => {
  // PROOF F18: cancelled is its own state — a task the user stopped
  // is not a failure and never counts or lists under "Failed".
  const [filter, setFilter] = useState<'all' | 'running' | 'completed' | 'failed' | 'cancelled'>('all');
  const filteredTasks = tasks.filter((t) => {
    if (filter === 'all') return true;
    return t.status === filter;
  });
  const visibleTasks = filteredTasks.slice(0, 20);
  const recentArtifacts = artifacts.slice(0, 8);
  const counts = {
    all: tasks.length,
    running: tasks.filter((t) => t.status === 'running').length,
    completed: tasks.filter((t) => t.status === 'completed').length,
    failed: tasks.filter((t) => t.status === 'failed').length,
    cancelled: tasks.filter((t) => t.status === 'cancelled').length,
  };
  const FILTER_LABELS = {
    all: 'All',
    running: 'Running',
    completed: 'Done',
    failed: 'Failed',
    cancelled: 'Cancelled',
  } as const;
  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-2xl p-4 space-y-2 border border-royal-500/30">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-white flex items-center gap-2">
            <Rocket size={14} className="text-royal-400" /> Active Task &amp; Resources
          </span>
          <span className="text-[10px] font-mono text-royal-400">LIVE</span>
        </div>
        <div className="flex gap-1.5 flex-wrap" data-testid="task-filters" role="tablist" aria-label="Filter tasks">
          {(['all', 'running', 'completed', 'failed', 'cancelled'] as const).map((f) => (
            <button
              key={f}
              role="tab"
              aria-selected={filter === f}
              onClick={() => setFilter(f)}
              data-testid={`task-filter-${f}`}
              className={`px-2.5 py-1 rounded-full text-[11px] border cursor-pointer min-h-[28px] ${
                filter === f
                  ? 'bg-royal-500/25 text-white border-royal-400/60'
                  : 'text-slate-400 border-white/10 hover:text-white'
              }`}
            >
              {`${FILTER_LABELS[f]} (${counts[f]})`}
            </button>
          ))}
        </div>
        <div className="space-y-1 pt-1 max-h-[320px] overflow-y-auto" data-testid="task-history">
          {tasks.length === 0 && (
            <p className="text-xs text-slate-400 leading-relaxed">
              No tasks yet. Tap a quick action below — your agent runs it here, for real.
            </p>
          )}
          {tasks.length > 0 && visibleTasks.length === 0 && (
            <p className="text-xs text-slate-500">{`No ${FILTER_LABELS[filter].toLowerCase()} tasks. Try another filter.`}</p>
          )}
          {visibleTasks.map((t) => (
            <div key={t.id} className="rounded-lg hover:bg-white/5 px-1 -mx-1" data-testid="task-row-wrap">
              <button
                onClick={() => onOpenConversation(t.conversationId)}
                className="w-full text-left cursor-pointer"
                title="Open the conversation for this task"
              >
                <TaskRow task={t} />
              </button>
              {t.error && t.status !== 'running' && (
                <p className="text-[11px] text-slate-500 pl-6 pb-1">{t.error}</p>
              )}
              <div className="flex gap-1.5 pl-6 pb-1.5">
                {t.status === 'running' && onCancelTask && (
                  <button onClick={() => onCancelTask(t.id)} data-testid="task-cancel" className="flex items-center gap-1 px-2 py-1 rounded-md border border-white/15 text-[11px] text-slate-200 hover:bg-white/10 cursor-pointer min-h-[28px]">
                    <XCircle size={11} /> Cancel
                  </button>
                )}
                {(t.status === 'failed' || t.status === 'cancelled') && onRetryTask && (
                  <button onClick={() => onRetryTask(t.id)} data-testid="task-retry" className="flex items-center gap-1 px-2 py-1 rounded-md border border-royal-400/50 text-[11px] text-royal-200 hover:bg-royal-900/40 cursor-pointer min-h-[28px]">
                    <RotateCcw size={11} /> Retry
                  </button>
                )}
                {onDeleteTask && t.status !== 'running' && (
                  <button onClick={() => { if (confirm('Delete this task from history?')) onDeleteTask(t.id); }} data-testid="task-delete" className="flex items-center gap-1 px-2 py-1 rounded-md border border-white/10 text-[11px] text-slate-400 hover:text-white cursor-pointer min-h-[28px]">
                    <Trash2 size={11} /> Delete
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Quick actions</h4>
        <div className="flex flex-wrap gap-2" data-testid="quick-actions">
          {QUICK_ACTIONS.map((a) => (
            <button
              key={a.title}
              onClick={() => onQuickAction(a)}
              data-testid={`chip-${a.kind}-${a.label.includes('Weather') ? 'weather' : a.label.includes('news') ? 'news' : a.label.includes('estimate') ? 'estimate' : a.label.includes('moodboard') ? 'image' : 'draft'}`}
              className="royal-neon-chip px-3.5 py-2 rounded-full text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer min-h-[36px]"
            >
              {a.icon}
              <span>{a.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2.5">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Shared Resources</h4>
        {recentArtifacts.length === 0 && (
          <p className="text-xs text-slate-500">Finished tasks leave their files here.</p>
        )}
        {recentArtifacts.map((a) => (
          <div
            key={a.id}
            data-testid="resource-row"
            className="p-3 rounded-xl bg-obsidian-800/90 hover:bg-royal-950/50 border border-royal-500/30 flex items-center justify-between gap-2 transition"
          >
            <button
              onClick={() => onExpandArtifact(a)}
              className="flex items-center gap-2.5 overflow-hidden text-left cursor-pointer min-w-0"
              title="Expand artifact"
            >
              {a.kind === 'image' ? (
                <img src="/images/emoji/type-image.png" alt="" className="h-[20px] w-[20px] shrink-0 object-contain" />
              ) : (
                <img
                  src={a.kind === 'research' ? '/images/emoji/type-research.png' : a.kind === 'estimate' ? '/images/emoji/type-chart.png' : '/images/emoji/type-doc.png'}
                  alt=""
                  className="h-[20px] w-[20px] shrink-0 object-contain"
                />
              )}
              <span className="text-xs text-slate-200 truncate">{a.title}</span>
            </button>
            <span className="flex items-center gap-1 shrink-0">
              {onRenameArtifact && (
                <button
                  onClick={() => { const t = prompt('Rename artifact', a.title); if (t) onRenameArtifact(a.id, t); }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-royal-900/50 cursor-pointer"
                  aria-label={`Rename ${a.title}`}
                  data-testid="resource-rename"
                >
                  <Pencil size={13} />
                </button>
              )}
              <button
                onClick={() => downloadArtifact(a)}
                className="p-1.5 rounded-lg text-royal-300 hover:text-white hover:bg-royal-900/50 cursor-pointer"
                aria-label={`Download ${a.title}`}
              >
                <Download size={14} />
              </button>
              {onDeleteArtifact && (
                <button
                  onClick={() => onDeleteArtifact(a.id)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-300 hover:bg-red-900/30 cursor-pointer"
                  aria-label={`Delete ${a.title}`}
                  data-testid="resource-delete"
                >
                  <Trash2 size={13} />
                </button>
              )}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

/** Desktop right rail (mockup's 3rd column). */
export const TaskRail: React.FC<React.ComponentProps<typeof TaskPanelBody>> = (props) => (
  <aside
    className="hidden xl:flex w-[300px] shrink-0 bg-obsidian-950/90 border-l border-royal-500/20 p-5 flex-col overflow-y-auto"
    data-testid="task-rail"
  >
    <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
      <h3 className="font-bold text-sm text-white">Activity &amp; Actions</h3>
      <span className="text-[11px] font-mono text-royal-400">LIVE</span>
    </div>
    <TaskPanelBody {...props} />
    <div className="pt-4 mt-auto border-t border-white/10 text-[11px] text-slate-500 flex items-center justify-between">
      <span>ANTHONY ASI Engine</span>
      <span className="text-royal-400 font-mono">your computer</span>
    </div>
  </aside>
);

/** Mobile collapsible card (the mockup's in-chat Active Task card).
 *  Collapsed by default so it never eats the chat; it opens itself while
 *  a task is actually running, and the user can toggle it any time. */
export const MobileTaskCard: React.FC<React.ComponentProps<typeof TaskPanelBody>> = (props) => {
  const [open, setOpen] = useState(false);
  const anyRunning = props.tasks.some((t) => t.status === 'running');
  React.useEffect(() => {
    if (anyRunning) setOpen(true);
  }, [anyRunning]);
  return (
    <div
      className="xl:hidden mx-3 mb-2 glass-panel rounded-2xl p-3.5 border border-royal-500/30 shadow-[0_8px_24px_rgba(0,0,0,0.75)]"
      data-testid="task-card-mobile"
    >
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between text-left cursor-pointer min-h-[36px]"
        aria-expanded={open}
      >
        <span className="flex items-center gap-2">
          <Rocket size={14} className="text-royal-400" />
          <span className="text-xs font-bold text-white tracking-wide">Active Task &amp; Resources</span>
          {props.tasks.some((t) => t.status === 'running') && (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-royal-500/20 text-royal-300 border border-royal-500/30">
              Running
            </span>
          )}
        </span>
        {open ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
      </button>
      {open && (
        <div className="mt-2.5 pt-2 border-t border-white/10">
          <TaskPanelBody {...props} />
        </div>
      )}
    </div>
  );
};
