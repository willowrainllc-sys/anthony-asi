import React, { useEffect, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Loader2,
  AlertCircle,
  FileText,
  Image as ImageIcon,
  Play,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import type { ArtifactItem, TaskItem } from '../lib/store';
import { useLang } from '../lib/lang';
import { PlayFeedCard } from './PlayFamily';

/**
 * The four non-chat tab views (owner order Oct 25 2026 — the five-tab
 * structure in AA's own words and skin). Every view renders ONLY the
 * app's real data, passed in from App: the Feed is derived from the
 * user's own approvals / tasks / artifacts, Goals is the real task
 * list, Library is the real artifact store + generated media, Ideas
 * fires the app's real suggestion + quick-action system. Empty means
 * an honest first-run state — nothing is fabricated to fill a tab.
 */

function timeLabel(ts: number): string {
  const d = new Date(ts);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  return sameDay
    ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

const ViewShell: React.FC<{
  title: string;
  sub: string;
  testid: string;
  children: React.ReactNode;
}> = ({ title, sub, testid, children }) => (
  <div className="flex-1 overflow-y-auto min-w-0" data-testid={testid}>
    <div className="mx-auto w-full max-w-[700px] px-5 pb-10 pt-6">
      <h1 className="text-[26px] font-extrabold leading-tight text-white">{title}</h1>
      <p className="mt-1 text-[13.5px] leading-relaxed text-slate-400">{sub}</p>
      <div className="mt-5">{children}</div>
    </div>
  </div>
);

const EmptyState: React.FC<{
  title: string;
  body: string;
  cta?: string;
  onCta?: () => void;
  testid: string;
}> = ({ title, body, cta, onCta, testid }) => (
  <div className="matte-card rounded-3xl p-6 text-center" data-testid={testid}>
    <p className="text-[16px] font-bold text-white">{title}</p>
    <p className="mx-auto mt-1.5 max-w-[420px] text-[13.5px] leading-relaxed text-slate-400">{body}</p>
    {cta && onCta && (
      <button
        type="button"
        onClick={onCta}
        className="royal-send-btn mt-4 inline-flex min-h-[44px] items-center justify-center rounded-full px-5 text-[13.5px] font-bold text-white cursor-pointer"
      >
        {cta}
      </button>
    )}
  </div>
);

/* ------------------------------- Feed ------------------------------- */

export interface FeedItem {
  id: string;
  kind: 'approval' | 'task-done' | 'task-running' | 'task-failed' | 'artifact';
  title: string;
  note: string;
  at: number;
  conversationId?: string;
  /** The result's file, riding INSIDE its card (dedupe law). */
  fileName?: string;
  /** A real image belonging to the result — shown in the body. */
  image?: string;
}

/* EMOJI-IMAGE avatars (owner reference lock, Oct 25 2026): every
 * feed story LEADS with a real emoji-image by type — a glossy 3D
 * emoji-object render as a bundled image file, large and
 * colorful, never a thin glyph in a circle. */
const FEED_THUMB: Record<FeedItem['kind'], string> = {
  approval: '/images/emoji/type-bell.png',
  'task-done': '/images/emoji/type-package.png',
  'task-running': '/images/emoji/type-gear.png',
  'task-failed': '/images/emoji/type-warn.png',
  artifact: '/images/emoji/type-doc.png',
};


const DEFAULT_FEED_PROMPT = "Make me a feed about my interests. Keep the tone clear and direct. Ensure it is quick to skim. Try to avoid clickbait.";
interface TailoredCard { id:string; title:string; body:string; link:string; source:string; publishedAt:string; topic:string; media?:{image?:string;imageLabel?:string;video?:string;videoLabel?:string;poster?:string} }
const TailoredFeed: React.FC = () => {
  const [prompt,setPrompt]=useState(()=>localStorage.getItem('asi-feed-prompt')||DEFAULT_FEED_PROMPT);
  const [draft,setDraft]=useState(prompt); const [editing,setEditing]=useState(false);
  const [cards,setCards]=useState<TailoredCard[]>([]); const [topics,setTopics]=useState<string[]>([]);
  const [generating,setGenerating]=useState(true);
  const load=async(p:string)=>{setGenerating(true);
    try{const r=await fetch(`/api/feed?prompt=${encodeURIComponent(p)}`);const d=await r.json();
      setCards(d.cards||[]);setTopics(d.topics||[]);}catch{setCards([]);}
    setGenerating(false);};
  useEffect(()=>{void load(prompt);},[]);
  return (<section className="matte-card mb-4 rounded-3xl p-5" data-testid="tailored-feed">
    <style>{`@keyframes asi-feed-zoom{from{transform:scale(1)}to{transform:scale(1.12) translate(-1.5%,1.5%)}}`}</style>
    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">Your feed prompt</p>
    {editing?<textarea value={draft} onChange={e=>setDraft(e.target.value)} rows={4} aria-label="Feed prompt"
      className="mt-3 w-full rounded-xl border border-white/10 bg-black/30 p-3 text-[15px] text-white"/>:
      <p className="mt-3 text-[16px] leading-relaxed text-white">{prompt}</p>}
    {topics.length?<p className="mt-2 text-[12px] text-slate-400">Tailored to: {topics.join(' · ')}</p>:null}
    <div className="mt-4 flex justify-end gap-2">
      <button type="button" onClick={()=>{setDraft(prompt);setEditing(v=>!v);}}
        className="min-h-[44px] rounded-full border border-white/15 px-5 font-semibold text-white cursor-pointer">{editing?'Cancel':'Edit'}</button>
      <button type="button" disabled={generating} onClick={()=>{const p=editing?draft:prompt;setPrompt(p);localStorage.setItem('asi-feed-prompt',p);setEditing(false);void load(p);}}
        className="royal-send-btn min-h-[44px] rounded-full px-5 font-bold text-white cursor-pointer disabled:opacity-70">{generating?'Generating…':editing?'Save & generate':'Generate'}</button>
    </div>
    <div className="mt-2 divide-y divide-white/10">
      {cards.map(c=>(<article key={c.id} className="flex gap-3 py-4">
        <div aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/5 text-lg font-bold text-royal-300">{c.source.charAt(0).toUpperCase()}</div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3"><h3 className="text-[15px] font-bold leading-snug text-white">{c.title}</h3>
          <time className="shrink-0 text-[11px] text-slate-500">{timeLabel(Date.parse(c.publishedAt))}</time></div>
          {c.media?.video?(<figure className="mt-2.5">
            <video src={c.media.video} poster={c.media.poster||c.media.image} controls muted playsInline preload="metadata" aria-label={c.title} className="aspect-video w-full rounded-2xl bg-black object-cover"/>
            <figcaption className="mt-1 text-[11px] text-slate-500">{c.media.videoLabel}</figcaption></figure>
          ):c.media?.image?(<figure className="mt-2.5">
            <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-white/5">
              <img src={c.media.image} alt="" loading="lazy" className="h-full w-full object-cover [animation:asi-feed-zoom_14s_ease-in-out_infinite_alternate]"/>
              <span className="absolute bottom-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold text-white">Animated preview</span>
            </div>
            <figcaption className="mt-1 text-[11px] text-slate-500">{c.media.imageLabel}</figcaption></figure>):null}
          {c.body?<p className="mt-1 text-[13px] leading-relaxed text-slate-400">{c.body}</p>:null}
          <p className="mt-1.5 text-[13px]"><span className="text-slate-500">{c.source} · {c.topic} · </span>
          <a href={c.link} target="_blank" rel="noreferrer" className="font-semibold text-royal-300 hover:underline">Read source</a></p>
        </div></article>))}
      {!generating&&cards.length===0?<p className="py-4 text-[13px] text-slate-400">No stories matched yet. Edit your prompt with topics you follow, then generate again.</p>:null}
    </div></section>);
};

export const FeedView: React.FC<{
  items: FeedItem[];
  onOpenItem: (item: FeedItem) => void;
  onStartChat: () => void;
}> = ({ items, onOpenItem, onStartChat }) => {
  const { t } = useLang();
  return (
    <ViewShell title={t('feed.title')} sub={t('feed.sub')} testid="view-feed">
      <TailoredFeed />
      <PlayFeedCard />
      {items.length === 0 ? (
        <EmptyState
          testid="feed-empty"
          title={t('feed.emptyTitle')}
          body={t('feed.emptyBody')}
          cta={t('feed.startChat')}
          onCta={onStartChat}
        />
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onOpenItem(item)}
              data-testid="feed-item"
              className="matte-card flex w-full cursor-pointer flex-col gap-3 rounded-3xl p-4 text-left transition hover:border-royal-400/50 active:scale-[0.99]"
            >
              <span className="flex w-full items-center gap-3">
                <img
                  src={FEED_THUMB[item.kind]}
                  alt=""
                  className="h-11 w-11 shrink-0 object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.35)]"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14.5px] font-bold text-white">{item.title}</span>
                  <span className="mt-0.5 block truncate text-[12.5px] text-slate-400">
                    {item.note} · {timeLabel(item.at)}
                  </span>
                  {item.fileName && (
                    <span className="mt-1.5 inline-flex max-w-full items-center gap-1.5 rounded-full bg-white/5 border border-white/10 px-2.5 py-1 text-[11.5px] font-semibold text-slate-300">
                      <img src="/images/emoji/type-doc.png" alt="" className="h-4 w-4 object-contain" />
                      <span className="truncate">{item.fileName}</span>
                    </span>
                  )}
                </span>
                <ChevronRight size={16} className="shrink-0 text-slate-500" />
              </span>
              {item.image && (
                <img
                  src={item.image}
                  alt=""
                  className="w-full rounded-2xl border border-white/10 object-cover"
                />
              )}
            </button>
          ))}
        </div>
      )}
    </ViewShell>
  );
};

/* ------------------------------- Ideas ------------------------------ */

export interface IdeaCard {
  id: string;
  label: string;
  sub: string;
  action: () => void;
}

export const IdeasView: React.FC<{ cards: IdeaCard[] }> = ({ cards }) => {
  const { t } = useLang();
  return (
    <ViewShell title={t('ideas.title')} sub={t('ideas.sub')} testid="view-ideas">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {cards.map((card) => (
          <button
            key={card.id}
            type="button"
            onClick={card.action}
            data-testid="idea-card"
            className="glass-chrome flex min-h-[76px] cursor-pointer items-start gap-2.5 rounded-[20px] px-4 py-4 text-left transition-colors hover:border-[rgba(59,130,246,.45)]"
          >
            <span className="mt-0.5 shrink-0 text-royal-300">
              <Sparkles size={15} />
            </span>
            <span className="min-w-0">
              <span className="block text-[14px] font-bold leading-snug text-[#F8FAFC]">{card.label}</span>
              <span className="mt-0.5 block text-[12px] leading-snug text-slate-400">{card.sub}</span>
            </span>
          </button>
        ))}
      </div>
    </ViewShell>
  );
};

/* ------------------------------- Goals ------------------------------ */

const GOAL_CHIP: Record<TaskItem['status'], { key: 'goal.running' | 'goal.completed' | 'goal.failed' | 'goal.cancelled'; cls: string }> = {
  running: { key: 'goal.running', cls: 'bg-[#2563EB]/20 text-[#93C5FD] border-[#2563EB]/40' },
  completed: { key: 'goal.completed', cls: 'bg-emerald-400/15 text-emerald-300 border-emerald-400/30' },
  failed: { key: 'goal.failed', cls: 'bg-red-400/15 text-red-300 border-red-400/30' },
  cancelled: { key: 'goal.cancelled', cls: 'bg-white/10 text-slate-300 border-white/15' },
};

export const GoalsView: React.FC<{
  tasks: TaskItem[];
  onOpenTask: (task: TaskItem) => void;
  onStartChat: () => void;
}> = ({ tasks, onOpenTask, onStartChat }) => {
  const { t } = useLang();
  const sorted = [...tasks].sort((a, b) => b.updatedAt - a.updatedAt);
  return (
    <ViewShell title={t('goals.title')} sub={t('goals.sub')} testid="view-goals">
      {sorted.length === 0 ? (
        <EmptyState
          testid="goals-empty"
          title={t('goals.emptyTitle')}
          body={t('goals.emptyBody')}
          cta={t('feed.startChat')}
          onCta={onStartChat}
        />
      ) : (
        <div className="space-y-2.5">
          {sorted.map((task) => {
            const chip = GOAL_CHIP[task.status];
            return (
              <button
                key={task.id}
                type="button"
                onClick={() => onOpenTask(task)}
                data-testid="goal-item"
                className="matte-card flex w-full cursor-pointer items-center gap-3 rounded-3xl p-4 text-left transition hover:border-royal-400/50 active:scale-[0.99]"
              >
                <img
                  src={TASK_THUMB[task.kind]}
                  alt=""
                  className="h-10 w-10 shrink-0 object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.35)]"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14.5px] font-bold text-white">{task.title}</span>
                  <span className="mt-0.5 block truncate text-[12.5px] text-slate-400">
                    {timeLabel(task.updatedAt)} · {t('goals.open')}
                  </span>
                </span>
                <span
                  className={`shrink-0 rounded-full border px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide ${chip.cls}`}
                >
                  {t(chip.key)}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </ViewShell>
  );
};

/* ------------------------------ Library ----------------------------- */

/* Library emoji-image thumbs by artifact kind (reference lock). */
const ART_THUMB: Record<ArtifactItem['kind'], string> = {
  document: '/images/emoji/type-doc.png',
  research: '/images/emoji/type-research.png',
  estimate: '/images/emoji/type-chart.png',
  image: '/images/emoji/type-image.png',
};

/* Goals emoji-image thumbs by task kind. */
const TASK_THUMB: Record<TaskItem['kind'], string> = {
  research: '/images/emoji/type-research.png',
  draft: '/images/emoji/type-note.png',
  estimate: '/images/emoji/type-chart.png',
  image: '/images/emoji/type-image.png',
  chat: '/images/emoji/tab-chat.png',
};

export const LibraryView: React.FC<{
  artifacts: ArtifactItem[];
  images: string[];
  hasVideos: boolean;
  onOpenArtifact: (a: ArtifactItem) => void;
  onPreviewImage: (url: string) => void;
  onOpenVideos: () => void;
}> = ({ artifacts, images, hasVideos, onOpenArtifact, onPreviewImage, onOpenVideos }) => {
  const { t } = useLang();
  // Artifacts / Media TABS (parity: the reference Library splits
  // the two; one tab shows at a time).
  const [libTab, setLibTab] = useState<'artifacts' | 'media'>('artifacts');
  const files = artifacts.filter((a) => a.kind !== 'image');
  const mediaArtifacts = artifacts.filter((a) => a.kind === 'image');
  const hasMedia = images.length > 0 || mediaArtifacts.length > 0 || hasVideos;
  return (
    <ViewShell title={t('library.title')} sub={t('library.sub')} testid="view-library">
      <div className="mb-5 flex gap-2" role="tablist" aria-label={t('library.title')}>
        {(
          [
            { id: 'artifacts', label: t('library.tabArtifacts'), testid: 'library-tab-artifacts' },
            { id: 'media', label: t('library.tabMedia'), testid: 'library-tab-media' },
          ] as const
        ).map((tb) => (
          <button
            key={tb.id}
            type="button"
            role="tab"
            aria-selected={libTab === tb.id}
            data-testid={tb.testid}
            onClick={() => setLibTab(tb.id)}
            className={`cursor-pointer rounded-full px-4 py-2 text-[13px] font-bold transition ${
              libTab === tb.id
                ? 'bg-[#2563EB] text-white'
                : 'border border-white/10 bg-white/5 text-slate-300 hover:text-white'
            }`}
          >
            {tb.label}
          </button>
        ))}
      </div>
      <div className="space-y-6">
        {libTab === 'artifacts' && (
        <section data-testid="library-section-files">
          <h2 className="mb-2.5 text-[12px] font-extrabold uppercase tracking-[0.14em] text-slate-500">
            {t('library.artifacts')}
          </h2>
          {files.length === 0 ? (
            <p className="matte-card rounded-3xl p-4 text-[13px] leading-relaxed text-slate-400" data-testid="library-files-empty">
              {t('library.artifactsEmpty')}
            </p>
          ) : (
            <div className="space-y-2.5">
                {files.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => onOpenArtifact(a)}
                    data-testid="library-artifact"
                    className="matte-card flex w-full cursor-pointer items-center gap-3 rounded-3xl p-4 text-left transition hover:border-royal-400/50 active:scale-[0.99]"
                  >
                    <img
                      src={ART_THUMB[a.kind]}
                      alt=""
                      className="h-10 w-10 shrink-0 object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.35)]"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14.5px] font-bold text-white">{a.title}</span>
                      <span className="mt-0.5 block text-[12.5px] text-slate-400">{timeLabel(a.createdAt)}</span>
                    </span>
                    <ChevronRight size={16} className="shrink-0 text-slate-500" />
                  </button>
                ))}
            </div>
          )}
        </section>
        )}
        {libTab === 'media' && (
        <section data-testid="library-section-media">
          <h2 className="mb-2.5 text-[12px] font-extrabold uppercase tracking-[0.14em] text-slate-500">
            {t('library.media')}
          </h2>
          {!hasMedia ? (
            <p className="matte-card rounded-3xl p-4 text-[13px] leading-relaxed text-slate-400" data-testid="library-media-empty">
              {t('library.mediaEmpty')}
            </p>
          ) : (
            <div className="grid grid-cols-3 gap-2">
                {mediaArtifacts.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => onOpenArtifact(a)}
                    data-testid="library-media"
                    className="relative aspect-square cursor-pointer overflow-hidden rounded-2xl border border-white/10"
                  >
                    <img src={a.content} alt={a.title} className="h-full w-full object-cover" />
                  </button>
                ))}
                {images.map((url, i) => (
                  <button
                    key={`${url}-${i}`}
                    type="button"
                    onClick={() => onPreviewImage(url)}
                    data-testid="library-media"
                    className="relative aspect-square cursor-pointer overflow-hidden rounded-2xl border border-white/10"
                  >
                    <img src={url} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
                {hasVideos && (
                  <button
                    type="button"
                    onClick={onOpenVideos}
                    data-testid="library-videos"
                    className="matte-card relative flex aspect-square cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl"
                  >
                    <Play size={20} className="text-[#93C5FD]" />
                    <span className="flex items-center gap-1 text-[11px] font-bold text-slate-300">
                      <ImageIcon size={11} /> Video
                    </span>
                  </button>
                )}
            </div>
          )}
        </section>
        )}
      </div>
    </ViewShell>
  );
};
