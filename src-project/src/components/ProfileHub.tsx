import React, { useState } from 'react';
import { ArrowLeft, Check, Globe, Pencil, Share2 } from 'lucide-react';
import { useLang } from '../lib/lang';

/**
 * AGENT PROFILE HUB (parity addendum, Oct 25 2026 — the Muse
 * profile feature set in AA's expression): identity (edit name +
 * change avatar, real + persisted), a readable ACTIVITY LOG fed by
 * the app's real state (your inputs, Tasks & Results, approvals,
 * window sessions — nothing invented), BROWSER TASKS (the window
 * sessions the agent ran), a SCHEDULED view (honest pending state —
 * recurring jobs live in the house ops layer today), APPROVALS
 * HISTORY (every consent on record: approvals you granted + the
 * 18+ consent), and SHARE MY AVATAR — a swipeable carousel of the
 * crew with the intro line and real share actions (the system
 * share sheet, which offers Instagram / Facebook where the
 * platform allows; clipboard fallback).
 */

export interface ActivityEntry {
  id: string;
  at: number;
  kind: 'input' | 'task' | 'approval' | 'window';
  text: string;
  color: string;
}

export interface BrowserTaskEntry {
  id: string;
  at: number;
  host: string;
  url?: string;
  driver: 'bot' | 'you';
}

export interface ApprovalHistoryEntry {
  id: string;
  at: number;
  text: string;
}

export interface CrewCard {
  id: string;
  name: string;
  role: string;
  src: string;
}

/** A real store, browsable as a folder of files (System Files). */
export interface FileFolder {
  id: string;
  name: string;
  items: { id: string; name: string; kind: string; at: number }[];
}

const AVATAR_HEADS: { src: string; label: string }[] = [
  { src: '/images/heads/head-chief.webp', label: 'Chief' },
  { src: '/images/heads/head-royal.webp', label: 'Royal' },
  { src: '/images/heads/head-red.webp', label: 'Red' },
  { src: '/images/heads/head-emerald.webp', label: 'Emerald' },
  { src: '/images/heads/head-amber.webp', label: 'Amber' },
  { src: '/images/heads/head-sky.webp', label: 'Sky' },
  { src: '/images/heads/head-teal.webp', label: 'Teal' },
  { src: '/images/heads/head-violet.webp', label: 'Violet' },
];

function timeLabel(ts: number): string {
  const d = new Date(ts);
  const today = new Date();
  return d.toDateString() === today.toDateString()
    ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })} · ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
}

function dayLabel(ts: number, todayWord: string): string {
  const d = new Date(ts);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return todayWord;
  return d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}

export const ProfileHub: React.FC<{
  name: string;
  avatar: string;
  onRename: (name: string) => void;
  onAvatar: (src: string) => void;
  activity: ActivityEntry[];
  browserTasks: BrowserTaskEntry[];
  approvals: ApprovalHistoryEntry[];
  crew: CrewCard[];
  files: FileFolder[];
  onOpenConversation?: (id: string) => void;
  onOpenSettingsPage?: () => void;
  onClose: () => void;
}> = ({ name, avatar, onRename, onAvatar, activity, browserTasks, approvals, crew, files, onOpenConversation, onOpenSettingsPage, onClose }) => {
  const { t, lang } = useLang();
  const [openFolder, setOpenFolder] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const shareCard = async (card: CrewCard, isChief: boolean) => {
    const intro = isChief
      ? lang === 'es'
        ? `Hola, soy ${name} — el jefe del equipo Anthony ASI. Ven a conocer al equipo.`
        : `Hi, I'm ${name} — chief of the Anthony ASI crew. Come meet the crew.`
      : lang === 'es'
        ? `Conoce a ${card.name}, ${card.role} en el equipo Anthony ASI.`
        : `Meet ${card.name}, ${card.role} on the Anthony ASI crew.`;
    const payload = { title: name, text: intro, url: 'https://anthonyasi.com' };
    try {
      if (typeof navigator !== 'undefined' && 'share' in navigator) {
        await (navigator as Navigator & { share: (d: unknown) => Promise<void> }).share(payload);
        return;
      }
      throw new Error('no-share');
    } catch {
      try {
        await navigator.clipboard.writeText(`${intro} https://anthonyasi.com`);
        setCopiedId(card.id);
        window.setTimeout(() => setCopiedId(null), 1800);
      } catch {
        /* clipboard unavailable — the card still reads on screen */
      }
    }
  };

  const chiefCard: CrewCard = { id: 'chief-card', name, role: lang === 'es' ? 'Jefe del equipo' : 'Chief of the crew', src: avatar };
  const cards = [chiefCard, ...crew.filter((c) => c.id !== 'chief')];

  // Activity grouped by day, newest first.
  const groups: { day: string; entries: ActivityEntry[] }[] = [];
  for (const e of activity) {
    const day = dayLabel(e.at, t('profile.today'));
    const g = groups.find((x) => x.day === day);
    if (g) g.entries.push(e);
    else groups.push({ day, entries: [e] });
  }

  const sectionTitle = 'mb-2.5 text-[12px] font-extrabold uppercase tracking-[0.14em] text-slate-500';

  return (
    <div className="flex-1 overflow-y-auto min-w-0" data-testid="profile-hub">
      <div className="mx-auto w-full max-w-[700px] px-5 pb-10 pt-6">
        <button
          type="button"
          onClick={onClose}
          data-testid="profile-close"
          className="mb-4 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3.5 py-2 text-[13px] font-semibold text-slate-300 transition hover:text-white"
        >
          <ArrowLeft size={14} /> {t('profile.back')}
        </button>
        <h1 className="text-[26px] font-extrabold leading-tight text-white">{t('profile.title')}</h1>

        {/* (1) AGENT IDENTITY */}
        <section className="mt-5" data-testid="profile-identity">
          <h2 className={sectionTitle}>{t('profile.identity')}</h2>
          <div className="matte-card rounded-3xl p-5">
            <div className="flex items-center gap-4">
              <img
                src={avatar}
                alt={name}
                className="h-20 w-20 shrink-0 rounded-[22px] border border-white/15 object-cover"
              />
              <div className="min-w-0 flex-1">
                {editing ? (
                  <div className="flex items-center gap-2">
                    <input
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      data-testid="profile-name-input"
                      maxLength={40}
                      className="min-w-0 flex-1 rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-[16px] font-bold text-white outline-none focus:border-[#2563EB]"
                    />
                    <button
                      type="button"
                      data-testid="profile-name-save"
                      onClick={() => {
                        const v = draft.trim();
                        if (v) onRename(v);
                        setEditing(false);
                      }}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-[#2563EB] px-3.5 py-2 text-[13px] font-bold text-white"
                    >
                      <Check size={13} /> {t('profile.save')}
                    </button>
                  </div>
                ) : (
                  <p className="truncate text-[20px] font-extrabold text-white">{name}</p>
                )}
                <p className="mt-0.5 text-[13px] text-slate-400">Anthony ASI · Chief of Staff</p>
                {!editing && (
                  <button
                    type="button"
                    data-testid="profile-edit-name"
                    onClick={() => {
                      setDraft(name);
                      setEditing(true);
                    }}
                    className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[12.5px] font-semibold text-slate-200"
                  >
                    <Pencil size={12} /> {t('profile.editName')}
                  </button>
                )}
              </div>
            </div>
            <p className="mb-2 mt-4 text-[12px] font-bold text-slate-400">{t('profile.changeAvatar')}</p>
            <div className="flex flex-wrap gap-2" data-testid="profile-avatar-row">
              {AVATAR_HEADS.map((h) => (
                <button
                  key={h.src}
                  type="button"
                  onClick={() => onAvatar(h.src)}
                  aria-label={h.label}
                  className={`h-12 w-12 cursor-pointer overflow-hidden rounded-2xl border-2 transition ${
                    avatar === h.src ? 'border-[#2563EB]' : 'border-white/10 hover:border-white/30'
                  }`}
                >
                  <img src={h.src} alt={h.label} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* (2) ACTIVITY LOG */}
        <section className="mt-6" data-testid="profile-activity">
          <h2 className={sectionTitle}>{t('profile.activity')}</h2>
          {activity.length === 0 ? (
            <p className="matte-card rounded-3xl p-4 text-[13px] leading-relaxed text-slate-400">
              {t('profile.activityEmpty')}
            </p>
          ) : (
            <div className="space-y-4">
              {groups.map((g) => (
                <div key={g.day}>
                  <p className="mb-1.5 text-[12px] font-bold text-slate-400">{g.day}</p>
                  <div className="matte-card divide-y divide-white/5 rounded-3xl px-4">
                    {g.entries.map((e) => (
                      <div key={e.id} className="flex items-start gap-3 py-2.5">
                        <span className="mt-[7px] h-[8px] w-[8px] shrink-0 rounded-full" style={{ background: e.color }} />
                        <span className="min-w-0 flex-1 text-[13.5px] leading-snug text-slate-200">{e.text}</span>
                        <span className="shrink-0 text-[11.5px] text-slate-500">{timeLabel(e.at)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* (3) BROWSER TASKS */}
        <section className="mt-6" data-testid="profile-browser">
          <h2 className={sectionTitle}>{t('profile.browserTasks')}</h2>
          {browserTasks.length === 0 ? (
            <p className="matte-card rounded-3xl p-4 text-[13px] leading-relaxed text-slate-400">
              {t('profile.browserEmpty')}
            </p>
          ) : (
            <div className="space-y-2.5">
              {browserTasks.map((b) => (
                <div key={b.id} className="matte-card flex items-center gap-3 rounded-3xl p-4">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#2563EB]/15 text-[#93C5FD]">
                    <Globe size={18} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-bold text-white">{b.host}</span>
                    <span className="mt-0.5 block truncate text-[12.5px] text-slate-400">
                      {t('profile.windowSession')} · {b.driver === 'you' ? '🧑' : '🐜'} · {timeLabel(b.at)}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* (4) SCHEDULED — honest pending state */}
        <section className="mt-6" data-testid="profile-scheduled">
          <h2 className={sectionTitle}>{t('profile.scheduled')}</h2>
          <p className="matte-card rounded-3xl p-4 text-[13px] leading-relaxed text-slate-400">
            {t('profile.scheduledPending')}
          </p>
        </section>

        {/* (5) APPROVALS HISTORY */}
        <section className="mt-6" data-testid="profile-approvals">
          <h2 className={sectionTitle}>{t('profile.approvals')}</h2>
          {approvals.length === 0 ? (
            <p className="matte-card rounded-3xl p-4 text-[13px] leading-relaxed text-slate-400">
              {t('profile.approvalsEmpty')}
            </p>
          ) : (
            <div className="matte-card divide-y divide-white/5 rounded-3xl px-4">
              {approvals.map((a) => (
                <div key={a.id} className="flex items-center gap-3 py-3">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-emerald-400/15 text-emerald-300">
                    <Check size={13} />
                  </span>
                  <span className="min-w-0 flex-1 text-[13.5px] leading-snug text-slate-200">{a.text}</span>
                  <span className="shrink-0 text-[11.5px] text-slate-500">{timeLabel(a.at)}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* (5b) SYSTEM FILES — the app's real stores as folders */}
        <section className="mt-6" data-testid="profile-files">
          <h2 className={sectionTitle}>{t('profile.files')}</h2>
          <div className="matte-card divide-y divide-white/5 rounded-3xl px-4">
            {files.map((folder) => (
              <div key={folder.id}>
                <button
                  type="button"
                  data-testid={`files-folder-${folder.id}`}
                  onClick={() => setOpenFolder((f) => (f === folder.id ? null : folder.id))}
                  className="flex w-full cursor-pointer items-center gap-3 py-3 text-left"
                  aria-expanded={openFolder === folder.id}
                >
                  <img src="/images/emoji/type-folder.png" alt="" className="h-9 w-9 shrink-0 object-contain drop-shadow" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-bold text-white">{folder.name}</span>
                    <span className="block text-[12px] text-slate-500">
                      {folder.items.length} {folder.items.length === 1 ? 'file' : 'files'}
                    </span>
                  </span>
                  <span className="text-slate-500">{openFolder === folder.id ? '▾' : '▸'}</span>
                </button>
                {openFolder === folder.id && (
                  <div className="pb-3 pl-12" data-testid={`files-list-${folder.id}`}>
                    {folder.items.length === 0 ? (
                      <p className="py-1 text-[12.5px] text-slate-500">—</p>
                    ) : (
                      folder.items.slice(0, 30).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          disabled={folder.id !== 'conversations'}
                          onClick={() => {
                            if (folder.id === 'conversations') onOpenConversation?.(f.id);
                          }}
                          className={`flex w-full items-center gap-2 py-1.5 text-left ${folder.id === 'conversations' ? 'cursor-pointer' : 'cursor-default'}`}
                        >
                          <span className="min-w-0 flex-1 truncate text-[13px] text-slate-300">{f.name}</span>
                          <span className="shrink-0 rounded-full bg-white/5 px-2 py-0.5 text-[10.5px] font-semibold text-slate-400">{f.kind}</span>
                          <span className="shrink-0 text-[11px] text-slate-500">{timeLabel(f.at)}</span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* (6) SHARE MY AVATAR — swipeable carousel */}
        <section className="mt-6" data-testid="profile-share">
          <h2 className={sectionTitle}>{t('profile.shareCards')}</h2>
          <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2" data-testid="profile-share-carousel">
            {cards.map((card, i) => (
              <div
                key={card.id}
                className="matte-card w-[220px] shrink-0 snap-start rounded-3xl p-4 text-center"
              >
                <img
                  src={card.src}
                  alt={card.name}
                  className="mx-auto h-24 w-24 rounded-[24px] border border-white/15 object-cover"
                />
                <p className="mt-3 text-[15.5px] font-extrabold text-white">{card.name}</p>
                <p className="mt-0.5 text-[12.5px] text-slate-400">{card.role}</p>
                {i === 0 && (
                  <p className="mt-2 text-[12.5px] leading-snug text-slate-300">
                    {lang === 'es'
                      ? `Hola, soy ${name} — el jefe del equipo.`
                      : `Hi, I'm ${name} — chief of the crew.`}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => void shareCard(card, i === 0)}
                  data-testid="profile-share-btn"
                  className="royal-send-btn mt-3 inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-bold text-white"
                >
                  {copiedId === card.id ? <Check size={14} /> : <Share2 size={14} />}
                  {copiedId === card.id ? t('profile.copied') : t('profile.share')}
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* ALL SETTINGS — the full settings page */}
        {onOpenSettingsPage && (
          <button
            type="button"
            data-testid="profile-open-settings"
            onClick={onOpenSettingsPage}
            className="matte-card mt-6 flex w-full cursor-pointer items-center gap-3 rounded-3xl p-4 text-left transition hover:border-royal-400/50"
          >
            <img src="/images/emoji/type-gear.png" alt="" className="h-10 w-10 shrink-0 object-contain drop-shadow" />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold text-white">{t('profile.allSettings')}</span>
              <span className="block text-[12.5px] text-slate-400">{t('settings.title')} · plan, connectors, devices, legal…</span>
            </span>
            <span className="text-slate-500">›</span>
          </button>
        )}
      </div>
    </div>
  );
};
