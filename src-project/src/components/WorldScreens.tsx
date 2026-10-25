import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Archive, ArchiveRestore, Check, Pencil, Pin, PinOff, Search, Trash2, X } from 'lucide-react';
import { Conversation, DEFAULT_PERSONA, PERSONA_PRESETS } from '../types';
import { apiUrl, authHeaders } from '../lib/api';
import { TopBar } from './TopBar';

/*
 * Re-skin screens ported from reskin/ staging (exact staging copy):
 * Characters (fictional roster / personas), Domain / Burn / Stake (LORE —
 * badged "Story world · Fictional lore" with closing disclaimers),
 * Image studio (the existing image-gen feature, re-skinned), API
 * (presentation only — masked key stub marked not-a-real-key),
 * History (grouped recents) and Jobs (work conversations).
 */

export type WorldView = 'characters' | 'domain' | 'burn' | 'stake' | 'api' | 'image' | 'video' | 'history' | 'jobs' | 'browser' | 'connectors' | 'computer';

interface ShellProps {
  onOpenSidebar: () => void;
  modelShort: string;
  usageUsed: number;
  isPro: boolean;
  onTogglePro: () => void;
  initial: string;
  onAvatarClick: () => void;
}

const Shell: React.FC<ShellProps & { testid: string; children: React.ReactNode }> = ({
  testid,
  children,
  ...bar
}) => (
  <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0" data-testid={testid}>
    <TopBar {...bar} />
    <div className="flex-1 overflow-y-auto relative">
      <div className="home-backdrop" aria-hidden="true" />
      <div className="relative max-w-[760px] mx-auto px-5 py-6 pb-12 w-full">{children}</div>
    </div>
  </div>
);

const Badge: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span
    className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-[0.1em] uppercase text-[#93C5FD] px-3 py-1.5 rounded-full"
    style={{ background: 'rgba(37,99,235,.14)', border: '1px solid rgba(59,130,246,.45)' }}
  >
    {children}
  </span>
);

const Disclaimer: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div
    className="rounded-[20px] p-4 text-[13.5px] leading-relaxed text-[#E8DFE2] mt-4"
    style={{
      border: '1px solid rgba(59,130,246,.4)',
      background: 'linear-gradient(160deg, rgba(37,99,235,.10), rgba(37,99,235,.03))',
    }}
  >
    <b className="text-white">{title}</b> {children}
  </div>
);

const StonesArt: React.FC = () => (
  <div className="rounded-[24px] overflow-hidden border border-white/10 shadow-[0_14px_34px_rgba(0,0,0,0.45)] mt-5">
    <svg viewBox="0 0 760 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="block w-full h-auto">
      <rect width="760" height="240" fill="#0a0c10" />
      <circle cx="120" cy="34" r="1.6" fill="#fff" opacity=".3" /><circle cx="640" cy="26" r="1.3" fill="#fff" opacity=".25" />
      <path d="M560 30 l-16 40 h14 l-11 36 29-47 h-15 l14 -29 z" fill="#3b82f6" opacity=".85" />
      <path d="M0 208 L760 208 L760 240 L0 240 Z" fill="#05070a" />
      <path d="M0 208 L180 188 L380 200 L560 186 L760 200 L760 240 L0 240 Z" fill="#11151d" />
      <g fill="#1c222d" stroke="rgba(255,255,255,.08)">
        <rect x="238" y="86" width="34" height="122" rx="8" transform="rotate(-4 255 208)" />
        <rect x="322" y="62" width="38" height="146" rx="9" />
        <rect x="410" y="78" width="34" height="130" rx="8" transform="rotate(3 427 208)" />
        <rect x="492" y="98" width="30" height="110" rx="8" transform="rotate(6 507 208)" />
      </g>
      <path d="M341 108 v44 M330 130 h22" stroke="#3b82f6" strokeWidth="3" strokeLinecap="round" opacity=".85" />
    </svg>
  </div>
);

const LoreArt: React.FC = () => (
  <div className="rounded-[24px] overflow-hidden border border-white/10 shadow-[0_14px_34px_rgba(0,0,0,0.45)] mt-5">
    <svg viewBox="0 0 760 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="block w-full h-auto">
      <rect width="760" height="240" fill="#0a0c10" />
      <path d="M0 200 L180 168 L330 188 L470 150 L620 182 L760 164 L760 240 L0 240 Z" fill="#11151d" />
      <path d="M380 30 L428 118 L486 208 L282 208 L342 118 Z" fill="#151a23" />
      <path d="M380 62 C374 104 388 128 380 168 C376 188 384 198 381 208" stroke="#3b82f6" strokeWidth="9" fill="none" opacity=".22" strokeLinecap="round" />
      <path d="M380 62 C374 104 388 128 380 168 C376 188 384 198 381 208" stroke="#60a5fa" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M560 40 l-18 44 h15 l-12 40 32-52 h-16 l16 -32 z" fill="#3b82f6" opacity=".85" />
      <circle cx="140" cy="40" r="1.6" fill="#fff" opacity=".3" />
      <circle cx="640" cy="26" r="1.3" fill="#fff" opacity=".25" />
      <circle cx="250" cy="18" r="1.1" fill="#fff" opacity=".2" />
    </svg>
  </div>
);

const Steps: React.FC<{ steps: [string, string][] }> = ({ steps }) => (
  <div className="grid gap-2.5 mt-4">
    {steps.map(([h, p], i) => (
      <div key={i} className="matte-card rounded-[20px] p-4 flex gap-3 items-start">
        <span
          className="w-[30px] h-[30px] flex-none rounded-full grid place-items-center font-extrabold text-[13px] text-white brand-grad"
          style={{ background: 'linear-gradient(180deg,#60A5FA,#1D4ED8)', boxShadow: '0 6px 14px rgba(37,99,235,.42)' }}
        >
          {i + 1}
        </span>
        <div>
          <h4 className="text-white text-[15px] font-bold">{h}</h4>
          <p className="text-[#94A3B8] text-[13.5px] leading-relaxed mt-0.5">{p}</p>
        </div>
      </div>
    ))}
  </div>
);

/* ---------------- Characters ---------------- */

const CHARACTERS = [
  {
    initial: 'A',
    name: 'Asi, the Vale Guide',
    role: 'Everyday assistant persona',
    desc: 'In the tales, Asi keeps the lantern lit at the Lantern Crossroads and knows every path through the ash fields. Calm, plain-spoken, and quick to help with whatever the day brings.',
    prompt: DEFAULT_PERSONA,
  },
  {
    initial: 'R',
    name: 'Rook, the Builder',
    role: 'Jobs & building specialty persona',
    desc: 'A made-up foreman from the stories who measures twice, speaks plainly, and keeps a tidy site. Handy when the talk turns to estimates, materials, and the order of work.',
    prompt: PERSONA_PRESETS.find((p) => p.id === 'builder')!.prompt,
  },
  {
    initial: 'M',
    name: 'Mira, the Archivist',
    role: 'Memory & notes persona',
    desc: 'Mira keeps the Vale\u2019s story shelf in the tales \u2014 every chapter in its place, nothing tucked away in secret. She is the face of your visible Memory page.',
    prompt:
      'You are Anthony ASI acting as Mira, the Archivist \u2014 a general, helpful personal assistant with a special gift for memory, notes, and keeping things organized. You still answer anything the user asks; you never refuse a question just because it is not about notes or records.',
  },
  {
    initial: 'K',
    name: 'The Keeper',
    role: 'Lore narrator persona',
    desc: 'An old figure of the tales who tends the summit fire and tells the Burning stories on dark nights. Ask the Keeper when you want the Domain\u2019s stories told aloud.',
    prompt: PERSONA_PRESETS.find((p) => p.id === 'creative')!.prompt,
  },
];

/**
 * Display name for the active persona prompt (PROOF F20): the chat home
 * shows who you're talking with. Matches the Characters roster first,
 * then the Settings presets; a hand-written custom persona reads as
 * "Custom persona". Returns null for the default assistant (no badge
 * needed — that's plain Anthony ASI).
 */
export function personaDisplayName(persona: string): string | null {
  const p = (persona || '').trim();
  if (!p || p === DEFAULT_PERSONA.trim()) return null;
  const c = CHARACTERS.find((x) => x.prompt.trim() === p);
  if (c) return c.name;
  const preset = PERSONA_PRESETS.find((x) => x.prompt.trim() === p);
  if (preset) return preset.name;
  return 'Custom persona';
}

export const CharactersScreen: React.FC<
  ShellProps & { currentPersona: string; onSelectPersona: (prompt: string) => void }
> = ({ currentPersona, onSelectPersona, ...bar }) => (
  <Shell testid="view-characters" {...bar}>
    <Badge>Story world · Fictional roster</Badge>
    <h1 className="text-[32px] font-extrabold text-white mt-3.5 tracking-tight">Characters</h1>
    <p className="text-[#94A3B8] leading-relaxed text-[14.5px] mt-2">
      The people of the Domain are made up — a story roster for the Anthony ASI world, and the
      faces of the assistant's personas. Picking one changes the voice of your chat, nothing more.
    </p>
    <div className="grid gap-3 mt-5">
      {CHARACTERS.map((c) => {
        const active = currentPersona.trim() === c.prompt.trim();
        return (
          <div
            key={c.name}
            className="matte-card rounded-[20px] p-4 flex gap-3.5 items-start"
            style={active ? { borderColor: 'rgba(59,130,246,.6)', boxShadow: '0 0 0 1px rgba(59,130,246,.35), 0 14px 34px rgba(0,0,0,.45)' } : undefined}
          >
            <span
              className="w-14 h-14 flex-none rounded-full grid place-items-center text-[21px] font-black text-white"
              style={{
                background: active
                  ? 'radial-gradient(circle at 32% 28%, #60A5FA, #1E40AF 75%)'
                  : 'radial-gradient(circle at 32% 28%, #3A4152, #171B22 70%)',
                border: '1px solid rgba(255,255,255,.15)',
              }}
            >
              {c.initial}
            </span>
            <div className="min-w-0">
              <h3 className="text-[16.5px] text-white font-bold">{c.name}</h3>
              <p className="text-xs text-[#93C5FD] font-bold mt-0.5">{c.role}</p>
              <p className="text-[13.5px] text-[#94A3B8] leading-relaxed mt-1.5">{c.desc}</p>
              <div className="flex gap-2 mt-2 flex-wrap">
                <span className="text-[10.5px] font-extrabold tracking-[0.07em] uppercase border border-white/15 text-[#94A3B8] px-2 py-0.5 rounded-full">Fictional</span>
                {active && (
                  <span className="text-[10.5px] font-extrabold tracking-[0.07em] uppercase text-[#93C5FD] px-2 py-0.5 rounded-full" style={{ border: '1px solid rgba(59,130,246,.5)', background: 'rgba(37,99,235,.14)' }}>
                    Active persona
                  </span>
                )}
              </div>
              <div className="flex gap-2 mt-3 flex-wrap">
                <button
                  onClick={() => onSelectPersona(c.prompt)}
                  className="text-[13.5px] font-bold text-white rounded-full px-4 py-2 cursor-pointer brand-grad"
                  style={{ background: 'linear-gradient(180deg,#3B82F6,#1D4ED8)', boxShadow: '0 8px 20px rgba(37,99,235,.42)' }}
                >
                  Chat with this persona
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
    <Disclaimer title="Every character here is fictional.">
      Personas change tone and specialty — your chats, memory, and meter stay the same underneath.
    </Disclaimer>
  </Shell>
);

/* ---------------- Domain ---------------- */

export const DomainScreen: React.FC<ShellProps & { onGo: (v: WorldView) => void }> = ({ onGo, ...bar }) => (
  <Shell testid="view-domain" {...bar}>
    <Badge>Story world · Fictional place</Badge>
    <h1 className="text-[32px] font-extrabold text-white mt-3.5 tracking-tight">The Domain</h1>
    <p className="text-[#94A3B8] leading-relaxed text-[14.5px] mt-2">
      The Domain is the made-up country where the Anthony ASI stories happen — a vale under a
      sleeping volcano, told in chapters. It is a setting for tales, not a real place.
    </p>
    <LoreArt />
    <div className="grid min-[560px]:grid-cols-2 gap-3 mt-4">
      {[
        { h: 'The Ash Vale', p: 'The valley floor where the Vale folk live and work, swept clean after every ash fall in the tales.' },
        { h: 'Lantern Crossroads', p: 'Where Asi the Guide keeps the lantern lit, and where every story road in the Domain begins.' },
        { h: 'The Ember Steps', p: 'The long stair up the volcano\u2019s flank, climbed by any character with a chapter to close.', go: 'burn' as WorldView, label: 'Read the Burn tales' },
        { h: 'The Standing Stones', p: 'A ring of tall stones on the road into the Vale, where travelers in the tales leave a carved mark.', go: 'stake' as WorldView, label: 'Read the Stake tales' },
        { h: 'The Ember Tales', p: 'Story chapters told around the summit fire \u2014 the AntCoin tales live here, as fiction, inside the world of the Domain.' },
        { h: 'Mira\u2019s Story Shelf', p: 'The archive room in the tales where every finished chapter is shelved in plain sight.' },
      ].map((c) => (
        <div key={c.h} className="matte-card rounded-[20px] p-4">
          <h3 className="text-white font-bold">{c.h}</h3>
          <p className="text-[#94A3B8] text-sm leading-relaxed mt-1.5">{c.p}</p>
          {c.go && (
            <button onClick={() => onGo(c.go!)} className="mt-2.5 text-[13.5px] font-semibold text-[#F8FAFC] border border-white/15 rounded-full px-3.5 py-2 cursor-pointer hover:bg-white/5">
              {c.label}
            </button>
          )}
        </div>
      ))}
    </div>
    <Disclaimer title="Story world only.">
      The Domain is a fictional setting inside Anthony ASI. Nothing here describes a real place
      you can visit, join, or take part in outside the stories.
    </Disclaimer>
  </Shell>
);

/* ---------------- Burn (lore) ---------------- */

export const BurnScreen: React.FC<ShellProps> = (bar) => (
  <Shell testid="view-burn" {...bar}>
    <Badge>Story world · Fictional lore</Badge>
    <h1 className="text-[32px] font-extrabold text-white mt-3.5 tracking-tight">Burn — the Summit Fire</h1>
    <LoreArt />
    <div className="text-[#DDD8CC] text-[15px] leading-[1.7] mt-5">
      <p>
        In the tales of the Domain, the fire on the volcano's summit never goes out. The Keeper
        tends it through every season, and the Vale folk say its red light is the valley's oldest
        landmark — the thing you steer by on a dark road home.
      </p>
      <p className="mt-3">
        When a chapter of a Vale story comes to its end, the character it belongs to writes the
        last pages by lantern light, climbs the Ember Steps, and lets the summit fire take the old
        pages. It is the tale's way of closing a chapter: what is finished is finished, and the
        walk back down is lighter.
      </p>
    </div>
    <h3 className="text-white font-bold mt-6">How the tale goes</h3>
    <Steps
      steps={[
        ['Write the chapter out', 'The character sets the whole finished chapter down on paper \u2014 the good and the hard parts alike.'],
        ['Climb the Ember Steps', 'The long stair up the flank, past the red cracks in the rock, with the Keeper\u2019s lantern ahead.'],
        ['Let the fire take it', 'The pages go into the summit fire, the sparks rise over the Vale, and a new chapter can begin.'],
      ]}
    />
    <h3 className="text-white font-bold mt-6">Chapters of the fire</h3>
    <div className="grid gap-2.5 mt-3">
      <div className="matte-card rounded-[20px] p-4">
        <h4 className="text-white text-[15px] font-bold">Chapter one — The First Ash</h4>
        <p className="text-[#94A3B8] text-sm leading-relaxed mt-1">The oldest tale: how the first Keeper lit the summit fire from a single coal carried up from the valley hearth, and why it has been tended every night since.</p>
      </div>
      <div className="matte-card rounded-[20px] p-4">
        <h4 className="text-white text-[15px] font-bold">Chapter two — Rook's Ledger</h4>
        <p className="text-[#94A3B8] text-sm leading-relaxed mt-1">Rook the Builder carries a finished season's work notes up the steps — a story about being done with a job, and proud of how it was left.</p>
      </div>
    </div>
    <Disclaimer title="Burn is a place in a story.">
      This screen tells that story, as part of the fictional Domain inside Anthony ASI. There is
      nothing to buy, sell, send, or do in the real world here — it is setting and tale only.
    </Disclaimer>
  </Shell>
);

/* ---------------- Stake (lore) ---------------- */

export const StakeScreen: React.FC<ShellProps> = (bar) => (
  <Shell testid="view-stake" {...bar}>
    <Badge>Story world · Fictional lore</Badge>
    <h1 className="text-[32px] font-extrabold text-white mt-3.5 tracking-tight">Stake — the Standing Stones</h1>
    <StonesArt />
    <div className="text-[#DDD8CC] text-[15px] leading-[1.7] mt-5">
      <p>
        On the road into the Vale stands a ring of tall grey stones, older in the tales than the
        village itself. Nobody in the stories remembers who raised them. Everybody knows what they
        are for.
      </p>
      <p className="mt-3">
        When a traveler in the tale means to stand by the Vale — to come back, to keep a promise
        made at the Lantern Crossroads — they carve one small mark on a stone and lean their
        walking staff against it while they are away. The mark says, in the fiction's quiet way:
        this one stands here, even when the road takes them elsewhere.
      </p>
    </div>
    <h3 className="text-white font-bold mt-6">How the tale goes</h3>
    <Steps
      steps={[
        ['Choose a stone', 'Each traveler in the story picks the stone that feels like theirs \u2014 tall, leaning, or moss-covered.'],
        ['Carve the mark', 'One small mark, cut by hand, in plain sight of everyone who walks the road.'],
        ['Come back for the staff', 'The tale always ends the same way: the traveler comes home, takes up the staff, and the mark stays as part of the ring\u2019s long story.'],
      ]}
    />
    <h3 className="text-white font-bold mt-6">Tales of the ring</h3>
    <div className="grid gap-2.5 mt-3">
      <div className="matte-card rounded-[20px] p-4">
        <h4 className="text-white text-[15px] font-bold">The Mark of the First Road</h4>
        <p className="text-[#94A3B8] text-sm leading-relaxed mt-1">The oldest mark in the ring belongs to the tale's first guide, who carved it before the Crossroads lantern was ever lit.</p>
      </div>
      <div className="matte-card rounded-[20px] p-4">
        <h4 className="text-white text-[15px] font-bold">Mira's Small Mark</h4>
        <p className="text-[#94A3B8] text-sm leading-relaxed mt-1">Mira the Archivist carves the smallest mark in the ring and keeps a drawing of every other one on her story shelf.</p>
      </div>
    </div>
    <Disclaimer title="Stake is a place in a story.">
      This screen tells that story, as part of the fictional Domain inside Anthony ASI. There is
      nothing to buy, sell, send, or do in the real world here — it is setting and tale only, and
      the tale itself gives nothing back but the road home.
    </Disclaimer>
  </Shell>
);

/* ---------------- API (presentation only) ---------------- */

export const ApiScreen: React.FC<ShellProps & { onOpenSettings: () => void }> = ({ onOpenSettings, ...bar }) => (
  <Shell testid="view-api" {...bar}>
    <h1 className="text-[32px] font-extrabold text-white tracking-tight">API access</h1>
    <p className="text-[#94A3B8] leading-relaxed text-[14.5px] mt-2">
      For builders who want Anthony ASI inside their own tools. Access runs through your account —
      this screen explains the shape of it and never displays a secret.
    </p>
    <div className="matte-card rounded-[20px] p-4 mt-5">
      <h3 className="text-white font-bold">Your key lives in your account</h3>
      <p className="text-[#94A3B8] text-sm leading-relaxed mt-1.5">
        Keys are created, named, and revoked from account settings, behind your sign-in. If a key
        ever needs replacing, the old one stops working the moment you revoke it there.
      </p>
      <div className="flex items-center gap-2.5 flex-wrap mt-3">
        <span className="text-[11px] font-extrabold tracking-[0.06em] uppercase px-2.5 py-1 rounded-full text-[#93C5FD]" style={{ border: '1px solid rgba(59,130,246,.5)', background: 'rgba(37,99,235,.14)' }}>
          Live key
        </span>
        <span className="font-mono text-[13px] bg-[#07090D] border border-white/10 rounded-[10px] px-3 py-2 text-[#94A3B8]">asi_••••••••4f2c</span>
        <button onClick={onOpenSettings} className="text-[13.5px] font-semibold text-[#F8FAFC] border border-white/15 rounded-full px-3.5 py-2 cursor-pointer hover:bg-white/5">
          Manage in Settings
        </button>
      </div>
      <p className="text-[#64748B] text-xs mt-2.5">Shown masked, as it should be — the full value appears only once, at creation, inside your account.</p>
    </div>
    <div className="matte-card rounded-[20px] p-4 mt-3">
      <h3 className="text-white font-bold">What the API can do</h3>
      {[
        ['Send a chat message', 'Streamed replies, same models as the app'],
        ['Request an image', 'The image maker from the Image room'],
        ['Read the weather tool', 'Current conditions and the day\u2019s high and low'],
      ].map(([t, s]) => (
        <div key={t} className="flex items-center gap-3 py-3 border-b border-white/5 last:border-b-0">
          <div>
            <p className="text-[14.5px] font-semibold text-[#F8FAFC]">{t}</p>
            <p className="text-xs text-[#64748B] mt-0.5">{s}</p>
          </div>
        </div>
      ))}
    </div>
    <h3 className="text-white font-bold mt-5">
      Sample request{' '}
      <span className="text-[10.5px] font-extrabold tracking-[0.07em] uppercase border border-white/15 text-[#94A3B8] px-2 py-0.5 rounded-full align-middle ml-1.5">Sample only — not a real key</span>
    </h3>
    <div className="bg-[#07090D] border border-white/10 rounded-[14px] p-3.5 mt-3 font-mono text-[12.5px] leading-relaxed text-[#CFD4DD] overflow-x-auto whitespace-pre">{`POST /v1/chat
Authorization: Bearer asi_•••••••• (sample — not a real key)
Content-Type: application/json

{ "model": "asi-deep", "message": "Weather in Saint Charles?" }`}</div>
  </Shell>
);

/* ---------------- Image studio ---------------- */

const StoryTile: React.FC<{ caption: string; hue: string }> = ({ caption, hue }) => (
  <div className="rounded-[20px] overflow-hidden border border-white/10 bg-[#070911] shadow-[0_14px_34px_rgba(0,0,0,0.45)]">
    <svg viewBox="0 0 360 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="block w-full h-auto">
      <rect width="360" height="220" fill="#0a0c10" />
      <path d="M0 176 L80 148 L150 164 L220 132 L290 158 L360 142 L360 220 L0 220 Z" fill="#11151d" />
      <path d="M180 36 L208 104 L238 190 L122 190 L152 104 Z" fill="#151a23" />
      <path d="M180 58 C176 96 186 118 180 152" stroke={hue} strokeWidth="4" fill="none" opacity=".8" strokeLinecap="round" />
      <path d="M252 30 l-13 32 h11 l-9 29 23-38 h-12 l12 -23 z" fill="#3b82f6" opacity=".85" />
      <circle cx="60" cy="30" r="1.4" fill="#fff" opacity=".3" />
      <circle cx="300" cy="52" r="1.1" fill="#fff" opacity=".22" />
    </svg>
    <p className="px-3 py-2.5 text-xs text-[#94A3B8]">{caption}</p>
  </div>
);

export const ImageScreen: React.FC<
  ShellProps & { generatedImages: string[]; onGenerateImage: (prompt: string) => void; onPreview: (url: string) => void }
> = ({ generatedImages, onGenerateImage, onPreview, ...bar }) => {
  const [prompt, setPrompt] = useState('');
  // PROOF F15: an empty prompt used to be a dead click. It now says
  // exactly what's needed and puts the cursor back in the box.
  const [promptError, setPromptError] = useState<string | null>(null);
  const promptRef = useRef<HTMLInputElement>(null);
  const submitPrompt = () => {
    const p = prompt.trim();
    if (!p) {
      setPromptError('Describe the image first — one sentence is plenty. Try: "a lighthouse in a storm at dusk".');
      promptRef.current?.focus();
      return;
    }
    setPromptError(null);
    onGenerateImage(p);
  };
  return (
    <Shell testid="view-image" {...bar}>
      <h1 className="text-[32px] font-extrabold text-white tracking-tight">Image studio</h1>
      <p className="text-[#94A3B8] leading-relaxed text-[14.5px] mt-2">
        Describe a scene and Anthony ASI makes the picture — the same image maker from chat, given
        its own room. Made images land here and in the conversation that asked for them.
      </p>
      <div className="flex gap-2.5 mt-4 flex-wrap">
        <div className="flex-1 min-w-[220px] glass-header text-white rounded-full min-h-[50px] flex items-center gap-2.5 px-5">
          <input
            ref={promptRef}
            value={prompt}
            onChange={(e) => {
              setPrompt(e.target.value);
              if (promptError) setPromptError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submitPrompt();
            }}
            placeholder="Describe the image…"
            aria-label="Image prompt"
            data-testid="image-prompt"
            className="flex-1 border-0 outline-none bg-transparent text-[15.5px] text-white placeholder-slate-400 min-w-0"
          />
        </div>
        <button
          onClick={submitPrompt}
          className="text-white font-bold text-[13.5px] rounded-full px-4 py-2.5 cursor-pointer brand-grad"
          style={{ background: 'linear-gradient(180deg,#3B82F6,#1D4ED8)', boxShadow: '0 8px 20px rgba(37,99,235,.42)' }}
          data-testid="image-make"
        >
          Make image
        </button>
      </div>
      {promptError && (
        <p className="text-sm text-[#FCD34D] mt-3" data-testid="image-prompt-error" role="alert">
          {promptError}
        </p>
      )}
      <p className="text-xs text-[#64748B] mt-3">Each made image counts toward your weekly meter — the count up top always says where you stand.</p>

      {generatedImages.length > 0 && (
        <div className="grid grid-cols-2 gap-3 mt-4">
          {generatedImages.map((url, i) => (
            <div key={i} className="rounded-[20px] overflow-hidden border border-white/10 bg-[#070911]">
              <img src={url} alt="Made in the Image studio" onClick={() => onPreview(url)} className="w-full h-auto cursor-pointer" />
              <p className="px-3 py-2.5 text-xs text-[#94A3B8]">Made image · tap to inspect</p>
            </div>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 mt-4">
        <StoryTile caption="The Ash Vale at dusk · story scene" hue="#60a5fa" />
        <StoryTile caption="Lantern at the Crossroads · story scene" hue="#3b82f6" />
        <StoryTile caption="The Standing Stones · story scene" hue="#93c5fd" />
        <StoryTile caption="A tidy job site at golden hour · story scene" hue="#60a5fa" />
      </div>
    </Shell>
  );
};

/* ---------------- History ---------------- */

export const VideoScreen: React.FC<
  ShellProps & {
    generatedVideos: string[];
    onVideoReady: (url: string) => void;
    /** Server-reported daily video usage (tier caps), when App has it. */
    dailyVideoUsage?: { used: number; limit: number | null } | null;
  }
> = ({ generatedVideos, onVideoReady, dailyVideoUsage, ...bar }) => {
  const [prompt, setPrompt] = useState('');
  const [phase, setPhase] = useState<'idle' | 'working' | 'warming' | 'notice'>('idle');
  const [note, setNote] = useState('');
  const [providerNote, setProviderNote] = useState('');
  const pollRef = useRef<number | null>(null);
  // PROOF F16: the studio shows today's video count — from the prop
  // (App's last server report) and from this room's own responses.
  const [usage, setUsage] = useState<{ used: number; limit: number | null } | null>(null);
  useEffect(() => {
    if (dailyVideoUsage) setUsage(dailyVideoUsage);
  }, [dailyVideoUsage]);
  const noteUsage = (d: any) => {
    if (d && typeof d === 'object' && d.usage && typeof d.usage.used === 'number') {
      setUsage({ used: d.usage.used, limit: d.usage.limit ?? null });
    }
  };

  const stopPoll = () => {
    if (pollRef.current) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };
  useEffect(() => stopPoll, []);

  const describeProvider = (d: any) =>
    d?.providerError
      ? `${d.providerError.status ?? 'provider'} — ${d.providerError.message ?? ''}`
      : '';

  const start = async () => {
    const p = prompt.trim();
    if (phase === 'working') return;
    // PROOF F16: an empty prompt used to be a dead click — say what's
    // needed instead of silently doing nothing.
    if (!p) {
      setPhase('notice');
      setNote('Describe the video first — one sentence is plenty. Try: "rain rolling over a tin roof at dawn".');
      return;
    }
    stopPoll();
    setPhase('working');
    setNote('Starting your video…');
    setProviderNote('');
    try {
      const res = await fetch(apiUrl('/api/video/generate'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
        body: JSON.stringify({ prompt: p }),
      });
      const data = await res.json().catch(() => ({} as any));
      noteUsage(data);
      if (!res.ok) {
        // 429 daily_limit and 503 usage_unavailable both carry a plain
        // server message — show it as-is, never invent a success.
        setPhase('notice');
        setNote(data.message || data.error || 'Video could not be started.');
        return;
      }
      if (data.status === 'warming_up') {
        setPhase('warming');
        setProviderNote(describeProvider(data));
        return;
      }
      if (data.status === 'processing' && data.operationName) {
        setNote(
          'Rendering — the video maker is on it. Clips take a minute or two; keep this room open and it lands in the gallery below.'
        );
        const opName = String(data.operationName);
        let tries = 0;
        pollRef.current = window.setInterval(async () => {
          tries += 1;
          try {
            const r = await fetch(
              apiUrl(`/api/video/status?name=${encodeURIComponent(opName)}`),
              { headers: { ...(await authHeaders()) } }
            );
            const ct = r.headers.get('content-type') || '';
            if (ct.includes('video/')) {
              stopPoll();
              const blob = await r.blob();
              onVideoReady(URL.createObjectURL(blob));
              setPhase('idle');
              setNote('Your video is ready — it is in the gallery below.');
              return;
            }
            const d = await r.json().catch(() => ({} as any));
            noteUsage(d);
            if (d.status === 'processing') {
              if (tries > 40) {
                stopPoll();
                setPhase('notice');
                setNote(
                  'Still rendering after several minutes — the job keeps running on the maker\u2019s side. Give it a little longer and try the studio again.'
                );
              }
              return;
            }
            stopPoll();
            if (d.status === 'warming_up') {
              setPhase('warming');
              setProviderNote(describeProvider(d));
            } else {
              setPhase('notice');
              setNote(d.providerError?.message || 'The video job did not finish.');
            }
          } catch {
            /* a transient poll failure is not the job's verdict — keep polling */
          }
        }, 12000);
        return;
      }
      setPhase('notice');
      setNote('Unexpected answer from the video maker — nothing was rendered.');
    } catch (err: any) {
      setPhase('notice');
      setNote(err?.message || 'Network trouble reaching the video maker.');
    }
  };

  return (
    <Shell testid="view-video" {...bar}>
      <h1 className="text-[32px] font-extrabold text-white tracking-tight">Video studio</h1>
      <p className="text-[#94A3B8] leading-relaxed text-[14.5px] mt-2">
        Describe a scene and Anthony ASI makes the clip — real video generation, metered the same
        honest way as chat and images: the free plan makes 1 video a day, Premium makes 10, and the
        server keeps the count.
      </p>
      <div className="flex gap-2.5 mt-4 flex-wrap">
        <div className="flex-1 min-w-[220px] glass-header text-white rounded-full min-h-[50px] flex items-center gap-2.5 px-5">
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void start();
            }}
            placeholder="Describe the video…"
            aria-label="Video prompt"
            data-testid="video-prompt"
            className="flex-1 border-0 outline-none bg-transparent text-[15.5px] text-white placeholder-slate-400 min-w-0"
          />
        </div>
        <button
          onClick={() => void start()}
          disabled={phase === 'working'}
          className="text-white font-bold text-[13.5px] rounded-full px-4 py-2.5 cursor-pointer disabled:opacity-60 brand-grad"
          style={{ background: 'linear-gradient(180deg,#3B82F6,#1D4ED8)', boxShadow: '0 8px 20px rgba(37,99,235,.42)' }}
          data-testid="video-make"
        >
          {phase === 'working' ? 'Making…' : 'Make video'}
        </button>
      </div>

      {usage && (
        <p className="text-xs text-[#94A3B8] mt-3" data-testid="video-daily-count">
          {usage.limit === null
            ? `Videos today: ${usage.used} made · owner — no daily cap`
            : `Videos today: ${usage.used} of ${usage.limit} used · ${Math.max(usage.limit - usage.used, 0)} left`}
        </p>
      )}

      {phase === 'working' && (
        <p className="text-sm text-[#93C5FD] mt-4 animate-pulse">{note}</p>
      )}
      {phase === 'notice' && <p className="text-sm text-[#FCD34D] mt-4">{note}</p>}
      {phase === 'idle' && note && <p className="text-sm text-emerald-300 mt-4">{note}</p>}
      {phase === 'warming' && (
        <div className="mt-4 rounded-[20px] border border-amber-300/30 bg-amber-400/10 px-5 py-4">
          <p className="text-amber-200 font-bold text-[15px]">Video is warming up</p>
          <p className="text-[#E2E8F0] text-sm leading-relaxed mt-1.5">
            The studio is wired and your account can ask — the video maker on the provider lane
            hasn&apos;t opened for this app yet, so no clip could be started. Nothing here is
            faked in the meantime: the moment the lane opens, this room makes real videos with
            the same button.
          </p>
          {providerNote && (
            <p className="text-xs font-mono text-[#94A3B8] mt-2.5">Provider said: {providerNote}</p>
          )}
        </div>
      )}

      {generatedVideos.length > 0 && (
        <>
          <h3 className="text-white font-bold mt-6" data-testid="video-gallery-heading">
            {`Your videos this session (${generatedVideos.length})`}
          </h3>
          <p className="text-xs text-[#64748B] mt-1">
            Clips live in this session — download one from its player menu if you want to keep it.
          </p>
          <div className="grid grid-cols-1 gap-3 mt-3">
            {generatedVideos.map((url, i) => (
              <div key={i} className="rounded-[20px] overflow-hidden border border-white/10 bg-[#070911]">
                <video src={url} controls className="w-full h-auto" />
                <p className="px-3 py-2.5 text-xs text-[#94A3B8]">Made video · plays right here</p>
              </div>
            ))}
          </div>
        </>
      )}
    </Shell>
  );
};

function groupLabel(ts: number): string {
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const day = 24 * 60 * 60 * 1000;
  if (ts >= startOfDay) return 'Today';
  if (ts >= startOfDay - day) return 'Yesterday';
  if (ts >= startOfDay - 7 * day) return 'Previous 7 days';
  return 'Older';
}
const GROUP_ORDER = ['Today', 'Yesterday', 'Previous 7 days', 'Older'];

export const HistoryScreen: React.FC<
  ShellProps & {
    conversations: Conversation[];
    onSelectConversation: (id: string) => void;
    onDeleteConversation: (id: string) => void;
    onRenameConversation?: (id: string, title: string) => void;
    onTogglePin?: (id: string) => void;
    onToggleArchive?: (id: string) => void;
  }
> = ({ conversations, onSelectConversation, onDeleteConversation, onRenameConversation, onTogglePin, onToggleArchive, ...bar }) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'pinned' | 'archived'>('all');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return conversations.filter((c) => {
      if (filter === 'pinned' && !c.pinned) return false;
      if (filter === 'archived' && !c.archived) return false;
      if (filter === 'all' && c.archived) return false;
      if (!q) return true;
      if ((c.title || '').toLowerCase().includes(q)) return true;
      return c.messages.some((m) => m.content.toLowerCase().includes(q));
    });
  }, [conversations, query, filter]);
  const groups = GROUP_ORDER.map((label) => ({
    label,
    items: filtered.filter((c) => groupLabel(c.updatedAt) === label),
  })).filter((g) => g.items.length > 0);
  return (
    <Shell testid="view-history" {...bar}>
      <h1 className="text-[32px] font-extrabold text-white tracking-tight">History</h1>
      <p className="text-[#94A3B8] leading-relaxed text-[14.5px] mt-2">Your conversations, grouped the way the sidebar groups them. Search looks inside messages too.</p>
      <div className="relative mt-4">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Escape') setQuery(''); }}
          placeholder="Search across all chats…"
          aria-label="Search across all chats"
          data-testid="history-search"
          className="w-full bg-[#070911] border border-white/15 rounded-xl pl-9 pr-3 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#2563EB]/60"
        />
      </div>
      <div className="flex gap-2 mt-3" data-testid="history-filters">
        {(['all', 'pinned', 'archived'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            data-testid={`history-filter-${f}`}
            aria-pressed={filter === f}
            className={`px-3 py-1.5 rounded-full text-[13px] border cursor-pointer min-h-[32px] ${
              filter === f ? 'bg-[#2563EB]/20 text-[#93C5FD] border-[#2563EB]/60' : 'border-white/15 text-[#94A3B8] hover:text-white'
            }`}
          >
            {f === 'all' ? 'All' : f === 'pinned' ? 'Pinned' : 'Archived'}
          </button>
        ))}
      </div>
      {groups.length === 0 && (
        <p className="text-[#64748B] text-sm mt-5" data-testid="history-empty">
          {query || filter !== 'all' ? 'No conversations match. Clear the search or pick another filter.' : 'No conversations yet.'}
        </p>
      )}
      {groups.map((g) => (
        <div key={g.label}>
          <h3 className="text-[11px] tracking-[0.12em] uppercase text-[#64748B] font-bold mt-6 mb-1">{g.label}</h3>
          <div className="matte-card rounded-[20px] px-4 py-1">
            {g.items.map((c) => (
              <div key={c.id} className="flex items-center gap-2 py-3 border-b border-white/5 last:border-b-0">
                {renamingId === c.id ? (
                  <span className="flex items-center gap-1.5 flex-1 min-w-0">
                    <input
                      autoFocus
                      value={renameText}
                      onChange={(e) => setRenameText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') { onRenameConversation?.(c.id, renameText); setRenamingId(null); }
                        if (e.key === 'Escape') setRenamingId(null);
                      }}
                      aria-label="Rename conversation"
                      data-testid="history-rename-input"
                      className="flex-1 min-w-0 bg-[#030306] border border-[#2563EB]/60 rounded-lg px-2.5 py-2 text-sm text-[#F8FAFC] focus:outline-none"
                    />
                    <button onClick={() => { onRenameConversation?.(c.id, renameText); setRenamingId(null); }} className="p-2 text-emerald-300 cursor-pointer" aria-label="Save name" data-testid="history-rename-save"><Check size={15} /></button>
                    <button onClick={() => setRenamingId(null)} className="p-2 text-[#94A3B8] cursor-pointer" aria-label="Cancel rename"><X size={15} /></button>
                  </span>
                ) : (
                  <>
                    <button onClick={() => onSelectConversation(c.id)} className="flex-1 min-w-0 text-left cursor-pointer">
                      <span className="block text-[14.5px] font-semibold text-[#F8FAFC] truncate">{c.pinned ? '📌 ' : ''}{c.title || 'Untitled chat'}</span>
                      <span className="block text-xs text-[#64748B] mt-0.5">{`${c.messages.length} message${c.messages.length === 1 ? '' : 's'}${c.archived ? ' · Archived' : ''}`}</span>
                    </button>
                    {onTogglePin && (
                      <button onClick={() => onTogglePin(c.id)} className="p-2 text-[#94A3B8] hover:text-white cursor-pointer shrink-0" aria-label={c.pinned ? 'Unpin conversation' : 'Pin conversation'} title={c.pinned ? 'Unpin' : 'Pin'} data-testid="history-pin">
                        {c.pinned ? <PinOff size={14} /> : <Pin size={14} />}
                      </button>
                    )}
                    {onRenameConversation && (
                      <button onClick={() => { setRenamingId(c.id); setRenameText(c.title || ''); }} className="p-2 text-[#94A3B8] hover:text-white cursor-pointer shrink-0" aria-label="Rename conversation" data-testid="history-rename">
                        <Pencil size={14} />
                      </button>
                    )}
                    {onToggleArchive && (
                      <button onClick={() => onToggleArchive(c.id)} className="p-2 text-[#94A3B8] hover:text-white cursor-pointer shrink-0" aria-label={c.archived ? 'Unarchive conversation' : 'Archive conversation'} title={c.archived ? 'Unarchive' : 'Archive'} data-testid="history-archive">
                        {c.archived ? <ArchiveRestore size={14} /> : <Archive size={14} />}
                      </button>
                    )}
                    <button
                      onClick={() => { if (confirm('Delete this conversation?')) onDeleteConversation(c.id); }}
                      className="p-2 text-[#94A3B8] hover:text-white cursor-pointer shrink-0"
                      aria-label="Delete conversation"
                    >
                      <Trash2 size={14} />
                    </button>
                    <span className="text-[#64748B]">›</span>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </Shell>
  );
};

/* ---------------- Jobs ---------------- */

/**
 * PROOF F17: a conversation is a Job only when it is actually about
 * work — an estimate task ran in it, or its title/opening messages talk
 * about a job (estimate, quote, a trade, a customer). News research,
 * browser summaries, and everyday chats are NOT jobs and never list
 * here.
 */
const JOB_SIGNALS =
  /\b(estimate|quote|bid|invoice|job|paint(?:ing|er)?|roof|remodel|repair|install|landscap|concrete|deck|fence|flooring|drywall|plumb|electric|hvac|customer|client|walkthrough|square feet|sq\.?\s?ft|materials|labor|power wash|handyman)\b/i;

export function isJobConversation(
  c: Conversation,
  estimateConversationIds?: Set<string>
): boolean {
  if (estimateConversationIds?.has(c.id)) return true;
  const haystack = [
    c.title || '',
    ...c.messages.filter((m) => m.role === 'user').slice(0, 3).map((m) => m.content),
  ].join('\n');
  return JOB_SIGNALS.test(haystack);
}

export const JobsScreen: React.FC<
  ShellProps & {
    conversations: Conversation[];
    onOpenJob: (id: string) => void;
    onDraftEstimate: (id: string) => void;
    /** Tasks, so a conversation with a real estimate run counts as a job. */
    tasks?: import('../lib/store').TaskItem[];
  }
> = ({ conversations, onOpenJob, onDraftEstimate, tasks, ...bar }) => {
  const estimateIds = new Set(
    (tasks || []).filter((t) => t.kind === 'estimate').map((t) => t.conversationId)
  );
  const jobs = conversations.filter((c) => isJobConversation(c, estimateIds)).slice(0, 8);
  return (
    <Shell testid="view-jobs" {...bar}>
      <h1 className="text-[32px] font-extrabold text-white tracking-tight">Jobs</h1>
      <p className="text-[#94A3B8] leading-relaxed text-[14.5px] mt-2">
        Only real work lands here — chats about jobs, estimates, and customers. A job holds its
        chats, photos, files, and next steps in one place.
      </p>
      {jobs.length === 0 && (
        <div className="matte-card rounded-[20px] p-5 text-sm text-[#94A3B8] leading-relaxed mt-5" data-testid="jobs-empty">
          No jobs yet. Start a chat about a real job — an estimate, a quote, work for a
          customer — and it will show up on this page. Everyday chats and research stay in
          History, not here.
        </div>
      )}
      <div className="grid gap-3 mt-5">
        {jobs.map((c) => (
          <div key={c.id} className="matte-card rounded-[20px] p-4">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-white font-bold text-[16px]">{c.title || 'Untitled job'}</h3>
              <span className="text-[11px] font-extrabold tracking-[0.06em] uppercase px-2.5 py-1 rounded-full text-[#93C5FD] shrink-0" style={{ border: '1px solid rgba(59,130,246,.5)', background: 'rgba(37,99,235,.14)' }}>
                Job
              </span>
            </div>
            <p className="text-[#94A3B8] text-[13.5px] mt-1.5">Next step: open the job chat and pick up where you left off.</p>
            <div className="flex gap-2 mt-3 flex-wrap">
              <button
                onClick={() => onOpenJob(c.id)}
                className="text-[13.5px] font-bold text-white rounded-full px-4 py-2 cursor-pointer brand-grad"
                style={{ background: 'linear-gradient(180deg,#3B82F6,#1D4ED8)', boxShadow: '0 8px 20px rgba(37,99,235,.42)' }}
              >
                Open job chat
              </button>
              <button
                onClick={() => onDraftEstimate(c.id)}
                className="text-[13.5px] font-semibold text-[#F8FAFC] border border-white/15 rounded-full px-4 py-2 cursor-pointer hover:bg-white/5"
              >
                Draft the estimate
              </button>
            </div>
          </div>
        ))}
      </div>
    </Shell>
  );
};
