import React, { useState, useRef, useEffect } from 'react';
import {
  Square,
  Mic,
  MicOff,
  Image as ImageIcon,
  Paperclip,
  Volume2,
  VolumeX,
  Copy,
  Check,
  Brain,
  X,
  Loader2,
  AlertCircle,
  Flag,
  Globe,
  Download,
  Expand,
  Plus,
  ChevronDown,
  Search,
  ArrowUp,
  CircleUserRound,
  AudioLines,
  CheckCircle2,
  RotateCcw,
  Pencil,
  Trash2,
  Link2,
  FileText,
  ArrowDown,
  WifiOff,
  Play,
  Ellipsis,
  Lock,
  Sparkles,
} from 'lucide-react';
import { Conversation, Message, AppSettings, ChatImage, AVAILABLE_MODELS, modelShortLabel } from '../types';
import { personaDisplayName } from './WorldScreens';
import { AntMark } from './AntLogo';
import { ChatTopBar } from './ChatTopBar';
import { t as tr, useLang } from '../lib/lang';
import { MarkdownRenderer } from './MarkdownRenderer';
import { VoiceMode } from './VoiceMode';
import { useVoiceInput } from '../hooks/useVoiceInput';
import { useVoiceOutput } from '../hooks/useVoiceOutput';
import { parseSources, addCitations, hasPartialSourcesTail } from '../lib/citations';
import { ArtifactCard, QUICK_ACTIONS } from './TaskPanel';
import { useSubscription, PRO_MODEL_ID } from '../lib/subscription';
import AntAvatar from './AntAvatar';
import ApprovalCard from './ApprovalCard';
import { AI_REPORT_REASONS, saveAiReport, type AiReportReason } from '../lib/aiReports';
import { templateById, INTAKE_OPTIONS, INTAKE_HABITATS, type AntDef, type ApprovalItem, type IntakeOption } from '../lib/ants';
import { WindowCard } from './WindowCard';

/* ================= Intake chain (Amendment 12 + addendum) =================
 * The creation flowchart: a new Ant speaks first, then asks. The
 * chain is at most 3 cards deep — Q1 FOCUS (roster-mapped) → Q2
 * HABITAT (specific to the focus) → CLOSE (what the Ant is setting
 * up + the next real step). Between cards: the one-line ack lands
 * as a chat message (App-side) and this card shows the working
 * status line with the Ant's head alive. X dismisses the whole
 * chain; the composer always works — the card never blocks chat. */
function IntakeCard({
  ant,
  ants,
  conversation,
  onFocus,
  onHandover,
  onHabitat,
  onDismiss,
  onOpenView,
  onQuickAction,
  onCloseClear,
}: {
  ant: AntDef;
  ants: AntDef[];
  conversation: Conversation;
  onFocus: (convId: string, opt: IntakeOption) => void;
  onHandover: (convId: string, sibling: AntDef, opt: IntakeOption) => void;
  onHabitat: (convId: string, label: string) => void;
  onDismiss: (convId: string) => void;
  onOpenView: (view: string) => void;
  onQuickAction: (a: import('./TaskPanel').QuickAction) => void;
  onCloseClear: (convId: string) => void;
}) {
  const step = conversation.intakeStep ?? 'focus';
  const close = conversation.intakeClose;
  const [phase, setPhase] = useState<'ask' | 'noting' | 'handover' | 'nocrew'>(
    step === 'habitat' ? 'noting' : 'ask',
  );
  const [picked, setPicked] = useState<IntakeOption | null>(null);
  const [notingText, setNotingText] = useState('Noting your focus');

  // Landing on Q2 (own desk, or handed over): show the working line
  // with the head alive for a beat before the question.
  useEffect(() => {
    if (step === 'habitat' && !close) {
      setPhase('noting');
      setNotingText('Noting your focus');
      const t = setTimeout(() => setPhase('ask'), 950);
      return () => clearTimeout(t);
    }
  }, [step, close]);

  const habitatSet = conversation.intakeFocusTemplate
    ? INTAKE_HABITATS[conversation.intakeFocusTemplate]
    : undefined;

  const pickFocus = (opt: IntakeOption) => {
    if (!opt.templateId || opt.templateId === ant.templateId) {
      onFocus(conversation.id, opt);
      return;
    }
    const sibling = ants.find((a) => a.templateId === opt.templateId && a.id !== ant.id);
    setPicked(opt);
    setPhase(sibling ? 'handover' : 'nocrew');
  };

  const pickHabitat = (label: string) => {
    setNotingText('Setting it up');
    setPhase('noting');
    window.setTimeout(() => onHabitat(conversation.id, label), 900);
  };

  const shell = (children: React.ReactNode, testid: string) => (
    <div
      data-testid={testid}
      className="relative rounded-3xl border border-white/12 bg-[#0A0F22] p-4 text-left shadow-xl"
    >
      <button
        type="button"
        aria-label="Dismiss"
        data-testid="intake-dismiss"
        onClick={() => {
          if (close) onCloseClear(conversation.id);
          else onDismiss(conversation.id);
        }}
        className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full text-slate-400 transition hover:bg-white/10 hover:text-white"
      >
        <X size={16} />
      </button>
      {children}
    </div>
  );

  if (close) {
    return shell(
      <>
        <div className="flex items-center gap-2.5">
          <AntAvatar color={ant.color} size={34} mood="done" />
          <p className="text-[14.5px] font-bold text-white">Here’s your setup</p>
        </div>
        <p className="mt-2.5 text-[13.5px] leading-relaxed text-slate-300">{close.text}</p>
        <button
          type="button"
          data-testid="intake-close-action"
          onClick={() => {
            if (close.chipPrompt) {
              onQuickAction({
                title: close.actionLabel,
                label: close.actionLabel,
                prompt: close.chipPrompt,
                kind: 'draft',
                icon: <Sparkles size={13} />,
              });
            } else if (close.actionView) {
              onOpenView(close.actionView);
            }
            onCloseClear(conversation.id);
          }}
          className="mt-3.5 flex min-h-[46px] w-full items-center justify-center rounded-full bg-white text-[14px] font-bold text-slate-950 transition hover:bg-slate-200 active:scale-[0.99]"
        >
          {close.actionLabel}
        </button>
      </>,
      'intake-close-card',
    );
  }

  if (phase === 'noting') {
    return shell(
      <div className="flex items-center gap-2.5 py-1" data-testid="intake-noting">
        <AntAvatar color={ant.color} size={30} mood="working" />
        <p className="text-[13.5px] font-semibold text-slate-300">{notingText}…</p>
      </div>,
      'intake-card',
    );
  }

  if (phase === 'handover' && picked) {
    const sibling = ants.find((a) => a.templateId === picked.templateId && a.id !== ant.id);
    if (!sibling) return null;
    return shell(
      <>
        <p className="pr-8 text-[14.5px] font-bold leading-snug text-white">
          That’s {sibling.name}’s desk.
        </p>
        <p className="mt-1.5 text-[13px] leading-relaxed text-slate-400">
          {picked.label} is their job — they’ll ask one quick setup question and take it from
          there.
        </p>
        <div className="mt-3.5 flex flex-col gap-2">
          <button
            type="button"
            data-testid="intake-handover-open"
            onClick={() => onHandover(conversation.id, sibling, picked)}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-white text-[14px] font-bold text-slate-950 transition hover:bg-slate-200 active:scale-[0.99]"
          >
            <AntAvatar color={sibling.color} size={24} /> Open {sibling.name}
          </button>
          <button
            type="button"
            data-testid="intake-handover-keep"
            onClick={() => onFocus(conversation.id, picked)}
            className="flex min-h-[44px] w-full items-center justify-center rounded-full border border-white/15 text-[13.5px] font-semibold text-slate-200 transition hover:bg-white/10"
          >
            Keep it with {ant.name}
          </button>
        </div>
      </>,
      'intake-card',
    );
  }

  if (phase === 'nocrew' && picked) {
    return shell(
      <>
        <p className="pr-8 text-[14.5px] font-bold leading-snug text-white">
          No Ant on your crew covers {picked.label.toLowerCase()} yet.
        </p>
        <p className="mt-1.5 text-[13px] leading-relaxed text-slate-400">
          {ant.name} can take the brief anyway — or meet the crew and add the right Ant.
        </p>
        <div className="mt-3.5 flex flex-col gap-2">
          <button
            type="button"
            data-testid="intake-nocrew-crew"
            onClick={() => {
              onDismiss(conversation.id);
              onOpenView('ants');
            }}
            className="flex min-h-[46px] w-full items-center justify-center rounded-full bg-white text-[14px] font-bold text-slate-950 transition hover:bg-slate-200 active:scale-[0.99]"
          >
            Meet the crew
          </button>
          <button
            type="button"
            data-testid="intake-nocrew-keep"
            onClick={() => onFocus(conversation.id, picked)}
            className="flex min-h-[44px] w-full items-center justify-center rounded-full border border-white/15 text-[13.5px] font-semibold text-slate-200 transition hover:bg-white/10"
          >
            Brief {ant.name} anyway
          </button>
        </div>
      </>,
      'intake-card',
    );
  }

  if (step === 'habitat' && habitatSet) {
    return shell(
      <>
        <p className="pr-8 text-[15px] font-bold leading-snug text-white">{habitatSet.question}</p>
        <div className="mt-3 space-y-2">
          {habitatSet.options.map((o) => (
            <button
              key={o.key}
              type="button"
              data-testid={`intake-habitat-${o.key}`}
              onClick={() => pickHabitat(o.label)}
              className="flex min-h-[48px] w-full items-center gap-3 rounded-2xl border border-white/12 px-3.5 text-left transition hover:border-royal-400/60 hover:bg-royal-500/[0.08] active:scale-[0.99]"
            >
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white/10 text-[12.5px] font-extrabold text-white">
                {o.key}
              </span>
              <span className="text-[14px] font-semibold text-slate-100">{o.label}</span>
            </button>
          ))}
        </div>
        <p className="mt-3 text-[12px] text-slate-500">Or answer in the chat below.</p>
      </>,
      'intake-card',
    );
  }

  return shell(
    <>
      <p className="pr-8 text-[15px] font-bold leading-snug text-white">
        What do you most want help with?
      </p>
      <div className="mt-3 space-y-2">
        {INTAKE_OPTIONS.map((o) => (
          <button
            key={o.key}
            type="button"
            data-testid={`intake-option-${o.key}`}
            onClick={() => pickFocus(o)}
            className="flex min-h-[48px] w-full items-center gap-3 rounded-2xl border border-white/12 px-3.5 text-left transition hover:border-royal-400/60 hover:bg-royal-500/[0.08] active:scale-[0.99]"
          >
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white/10 text-[12.5px] font-extrabold text-white">
              {o.key}
            </span>
            <span className="text-[14px] font-semibold text-slate-100">{o.label}</span>
          </button>
        ))}
      </div>
      <p className="mt-3 text-[12px] text-slate-500">Or answer in the chat below.</p>
    </>,
    'intake-card',
  );
}


interface ChatAreaProps {
  conversation: Conversation | null;
  settings: AppSettings;
  onSendMessage: (text: string, image?: ChatImage) => Promise<void>;
  onStopGeneration: () => void;
  isStreaming: boolean;
  onOpenSidebar: () => void;
  onOpenSettings: () => void;
  onSelectImagePreview: (url: string) => void;
  /** Obsidian Browser window card: expand into the Browser surface. */
  onOpenWindow?: (url?: string) => void;
  /** Self-upload video task (Amendment 4C). */
  onVideoTask?: (file: File) => void;
  pendingVideoName?: string | null;
  onGenerateImageDirectly: (prompt: string) => Promise<void>;
  onToggleWebSearch: (enabled: boolean) => void;
  onChangeModel: (modelId: string) => void;
  usageUsed: number;
  /** Server-reported daily chat usage (tier caps); null until known. */
  dailyUsage?: { used: number; limit: number | null } | null;
  firstName: string | null;
  memoryNote: string | null;
  onOpenMemory: () => void;
  onOpenView: (view: string) => void;
  /* Mockup-build: real artifacts (agent's own computer) render in-stream.
     Tasks moved to the sidebar (owner order, Oct 24 2026): the Active
     Task & Resources panel and the guest save prompt no longer render
     in the chat stream — both live in the sidebar now. */
  artifacts: import('../lib/store').ArtifactItem[];
  onQuickAction: (a: import('./TaskPanel').QuickAction) => void;
  onExpandArtifact: (a: import('../lib/store').ArtifactItem) => void;
  /* Gap-closure: message-level + artifact management */
  onRegenerate?: (assistantMessageId: string) => void;
  onRetryMessage?: (assistantMessageId: string) => void;
  onEditAndResend?: (userMessageId: string, newText: string) => void;
  onContinue?: () => void;
  onRenameArtifact?: (id: string, title: string) => void;
  onDeleteArtifact?: (id: string) => void;
  /* Direct delete (owner ruling, Oct 25 2026): one tap on Delete
     removes his own message — no confirm, no rename detour. */
  onDeleteMessage?: (messageId: string) => void;
  /* Slim top bar: the (+) up top starts a fresh chat. */
  onNewChat?: () => void;
  /* GrokBot rebuild (Oct 24 2026): Ant threads + decluttered home. */
  /** the Ant this thread belongs to, when conversation.antId is set */
  ant?: AntDef | null;
  /** live approval cards for this thread's Ant */
  antApprovals?: ApprovalItem[];
  onApproveApproval?: (a: ApprovalItem) => void;
  onDismissApproval?: (a: ApprovalItem) => void;
  /** Poster Ant: turn the latest draft artifact into an approval card */
  onRequestPostApproval?: () => void;
  /** home: Chief Ant card → the Ants roster */
  onOpenAnts?: () => void;
  /** Ant chip "Morning brief" → App inserts the brief into Chief's thread */
  onOpenBrief?: () => void;
  /** home: Chief Ant live status line + pending approvals count */
  chiefStatusLine?: string;
  needsYouCount?: number;
  /* Creation flowchart (Amendment 12): intake chain wiring. */
  antsRoster?: AntDef[];
  onIntakeFocus?: (convId: string, opt: IntakeOption) => void;
  onIntakeHandover?: (convId: string, sibling: AntDef, opt: IntakeOption) => void;
  onIntakeHabitat?: (convId: string, label: string) => void;
  onIntakeDismiss?: (convId: string) => void;
  onIntakeCloseClear?: (convId: string) => void;
}

/** Inline-SVG volcano hero art (staging generator): ridges, lava cracks,
 *  red lightning, summit glow — zero external assets. */
export const VolcanoArt: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg className={className} viewBox="0 0 900 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs>
      <linearGradient id="mg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#181d27" /><stop offset=".55" stopColor="#0b0e14" /><stop offset="1" stopColor="#05070a" />
      </linearGradient>
      <radialGradient id="glow" cx=".5" cy=".18" r=".55">
        <stop offset="0" stopColor="#ff2438" stopOpacity=".34" /><stop offset="1" stopColor="#ff2438" stopOpacity="0" />
      </radialGradient>
    </defs>
    <rect x="0" y="0" width="900" height="300" fill="url(#glow)" />
    <circle cx="120" cy="36" r="1.6" fill="#fff" opacity=".35" /><circle cx="300" cy="20" r="1.2" fill="#fff" opacity=".25" />
    <circle cx="700" cy="30" r="1.5" fill="#fff" opacity=".3" /><circle cx="820" cy="66" r="1.1" fill="#fff" opacity=".22" />
    <circle cx="520" cy="14" r="1.1" fill="#fff" opacity=".2" />
    <path d="M0 236 L150 196 L300 224 L430 178 L560 214 L720 190 L900 226 L900 300 L0 300 Z" fill="#0a0d12" opacity=".85" />
    <path d="M450 26 L528 128 L618 300 L282 300 L372 128 Z" fill="url(#mg)" />
    <path d="M450 26 L486 92 L450 118 L416 90 Z" fill="#232a38" />
    <path d="M450 60 C446 110 458 140 448 186 C442 216 452 250 446 292" stroke="#ff2438" strokeWidth="7" fill="none" opacity=".28" strokeLinecap="round" />
    <path d="M450 60 C446 110 458 140 448 186 C442 216 452 250 446 292" stroke="#ff4a3c" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    <path d="M470 130 C492 168 484 210 502 258" stroke="#ff2438" strokeWidth="5" fill="none" opacity=".22" strokeLinecap="round" />
    <path d="M470 130 C492 168 484 210 502 258" stroke="#ff6a4a" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    <path d="M428 150 C410 186 420 224 406 268" stroke="#ff2438" strokeWidth="4" fill="none" opacity=".18" strokeLinecap="round" />
    <path d="M648 70 l-20 50 h17 l-14 44 35-58 h-18 l18-36 z" fill="#ff2438" opacity=".8" />
    <path d="M0 300 L900 300 L900 268 C700 292 560 282 450 288 C320 295 160 290 0 272 Z" fill="#05070a" opacity=".65" />
  </svg>
);

const MODEL_SHORT: Record<string, string> = {
  'gemini-2.5-flash': 'Asi Fast',
  'gemini-2.5-pro': 'Asi Deep',
  'gemini-2.5-flash-lite': 'Asi Lite',
};
// (Menu rows only — the ONE label used everywhere else is
// modelShortLabel from types.ts, PROOF F14.)

function greetingFor(date: Date): string {
  const h = date.getHours();
  if (h < 5) return tr('greet.late');
  if (h < 12) return tr('greet.morning');
  if (h < 17) return tr('greet.afternoon');
  return tr('greet.evening');
}

function dayPart(date: Date): string {
  const h = date.getHours();
  if (h < 5) return 'night';
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}

/**
 * Chat surface — Variant B "Calm Premium": glass only on the top bar and
 * the pill composer; the conversation column is matte, calm, and
 * high-contrast. Header is a single non-overlapping row at any width
 * (menu · brand · honest meter · settings).
 */
export const ChatArea: React.FC<ChatAreaProps> = ({
  conversation,
  settings,
  onSendMessage,
  onStopGeneration,
  isStreaming,
  onOpenSidebar,
  onOpenSettings,
  onSelectImagePreview,
  onOpenWindow,
  onVideoTask,
  pendingVideoName,
  onGenerateImageDirectly,
  onToggleWebSearch,
  onChangeModel,
  usageUsed,
  dailyUsage,
  firstName,
  memoryNote,
  onOpenMemory,
  onOpenView,
  artifacts,
  onQuickAction,
  onExpandArtifact,
  onRegenerate,
  onRetryMessage,
  onEditAndResend,
  onContinue,
  onRenameArtifact,
  onDeleteArtifact,
  onDeleteMessage,
  onNewChat,
  ant,
  antApprovals,
  onApproveApproval,
  onDismissApproval,
  onRequestPostApproval,
  onOpenAnts,
  onOpenBrief,
  chiefStatusLine,
  needsYouCount,
  antsRoster,
  onIntakeFocus,
  onIntakeHandover,
  onIntakeHabitat,
  onIntakeDismiss,
  onIntakeCloseClear,
}) => {
  const { t } = useLang();
  const [inputText, setInputText] = useState('');
  const [attachedImage, setAttachedImage] = useState<ChatImage | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [reportOpenId, setReportOpenId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState<AiReportReason>('Wrong or misleading');
  const [reportNote, setReportNote] = useState('');
  const [reportSavedId, setReportSavedId] = useState<string | null>(null);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const { isProSubscriber } = useSubscription();
  const [voiceModeOpen, setVoiceModeOpen] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [attachedDoc, setAttachedDoc] = useState<{ name: string; text: string } | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [queuedText, setQueuedText] = useState<string | null>(null);
  const [showScrollDown, setShowScrollDown] = useState(false);
  const scrollRegionRef = useRef<HTMLDivElement>(null);
  const nearBottomRef = useRef(true);

  const submitReport = (message: Message) => {
    saveAiReport({
      messageId: message.id,
      messageTimestamp: message.timestamp,
      content: message.content,
      reason: reportReason,
      note: reportNote,
    });
    setReportSavedId(message.id);
    setReportNote('');
  };

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lastSpokenRef = useRef<string | null>(null);

  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  // White-system build: while the chat is mounted, the tree-level
  // share pill (#so-pill) lifts clear of the bottom name plate
  // (see the html.aa-chat-mounted rule in index.css).
  useEffect(() => {
    document.documentElement.classList.add('aa-chat-mounted');
    return () => document.documentElement.classList.remove('aa-chat-mounted');
  }, []);

  // Flush the offline queue as soon as connectivity returns.
  useEffect(() => {
    if (isOnline && queuedText) {
      const t = queuedText;
      setQueuedText(null);
      void onSendMessage(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline, queuedText]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAttachMenuOpen(false);
        setMoreMenuOpen(false);
        setEditingMessageId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const { speakingMessageId, isLoadingAudio, speakText, stopSpeaking } = useVoiceOutput(settings);

  const handleTranscript = (transcript: string) => {
    if (voiceModeOpen) {
      setVoiceTranscript(transcript);
      void onSendMessage(transcript);
      return;
    }
    setInputText((prev) => (prev ? `${prev} ${transcript}` : transcript));
    setVoiceNotice('Voice captured!');
    setTimeout(() => setVoiceNotice(null), 2500);
  };

  const handleVoiceError = (err: string) => {
    setVoiceNotice(err);
    setTimeout(() => setVoiceNotice(null), 4000);
  };

  const { isListening, audioLevel, toggleListening, stopListening } = useVoiceInput({
    onTranscript: handleTranscript,
    onError: handleVoiceError,
  });

  const messages = conversation?.messages || [];
  const lastMessage = messages[messages.length - 1];

  // Auto-scroll only while the reader is near the bottom (gap-closure:
  // streaming must not yank someone who scrolled up to re-read).
  useEffect(() => {
    if (nearBottomRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isStreaming]);

  const handleScrollRegion = () => {
    const el = scrollRegionRef.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 180;
    nearBottomRef.current = near;
    setShowScrollDown(!near);
  };
  const scrollToBottom = () => {
    nearBottomRef.current = true;
    setShowScrollDown(false);
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Auto-speak new assistant messages if autoSpeak is enabled in settings
  useEffect(() => {
    if (
      settings.autoSpeak &&
      lastMessage &&
      lastMessage.role === 'assistant' &&
      !lastMessage.isStreaming &&
      lastMessage.content &&
      lastMessage.id !== speakingMessageId
    ) {
      speakText(lastMessage.content, lastMessage.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastMessage?.isStreaming, settings.autoSpeak]);

  // In voice mode, speak each finished assistant reply once.
  useEffect(() => {
    if (
      voiceModeOpen &&
      lastMessage &&
      lastMessage.role === 'assistant' &&
      !lastMessage.isStreaming &&
      lastMessage.content &&
      lastMessage.id !== lastSpokenRef.current
    ) {
      lastSpokenRef.current = lastMessage.id;
      speakText(lastMessage.content, lastMessage.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceModeOpen, lastMessage?.isStreaming, lastMessage?.id]);

  // Adjust textarea height automatically
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 140)}px`;
    }
  }, [inputText]);

  const processDocFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '').slice(0, 20000);
      setAttachedDoc({ name: file.name, text });
    };
    reader.readAsText(file);
  };

  const processImageFile = (file: File) => {
    const isDoc =
      file.type.startsWith('text/') ||
      /\.(txt|md|markdown|json|csv|log)$/i.test(file.name);
    if (!file.type.startsWith('image/') && isDoc) {
      processDocFile(file);
      return;
    }
    if (!file.type.startsWith('image/')) {
      alert('Please select an image file (PNG, JPG, WEBP, GIF) or a text file (.txt, .md, .json, .csv).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64Data = result.split(',')[1];
      setAttachedImage({ data: base64Data, mimeType: file.type, previewUrl: result });
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processImageFile(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };
  const handleDragLeave = () => setIsDragging(false);
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processImageFile(file);
  };

  const handleSend = async () => {
    if (isStreaming) {
      onStopGeneration();
      return;
    }
    const trimmed = inputText.trim();
    if (!trimmed && !attachedImage && !attachedDoc) return;
    if (isListening) stopListening();
    const imageToSend = attachedImage || undefined;
    const doc = attachedDoc;
    const outbound = doc
      ? `${trimmed || 'Please read the attached file.'}\n\n---\n[Attached file: ${doc.name}]\n${doc.text}`
      : trimmed;
    setInputText('');
    setAttachedImage(null);
    setAttachedDoc(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    nearBottomRef.current = true;
    // Offline: queue instead of losing the message (gap-closure).
    if (!isOnline && !imageToSend) {
      setQueuedText(outbound);
      return;
    }
    await onSendMessage(outbound, imageToSend);
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const item = Array.from(e.clipboardData?.items || []).find((i) => i.type.startsWith('image/'));
    const file = item?.getAsFile();
    if (file) {
      e.preventDefault();
      processImageFile(file);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleCopyMessage = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const openVoiceMode = () => {
    setVoiceModeOpen(true);
    setVoiceTranscript('');
    // Begin listening as part of the same user gesture.
    if (!isListening) toggleListening();
  };

  const closeVoiceMode = () => {
    stopListening();
    stopSpeaking();
    setVoiceModeOpen(false);
  };

  const now = new Date();
  const greeting = greetingFor(now);
  const isHome = messages.length === 0;
  // PROOF F14: the shared helper — never a bare "Asi" fallback again.
  const modelShort = modelShortLabel(settings.model);
  // PROOF F20: who's active, when a non-default persona is on.
  const activePersonaName = personaDisplayName(settings.persona);

  const greetSub =
    dayPart(now) === 'morning'
      ? t('home.subMorning')
      : dayPart(now) === 'afternoon'
        ? t('home.subAfternoon')
        : dayPart(now) === 'evening'
          ? t('home.subEvening')
          : t('home.subAny');
  const dayWord =
    dayPart(now) === 'morning'
      ? t('day.morning')
      : dayPart(now) === 'afternoon'
        ? t('day.afternoon')
        : dayPart(now) === 'evening'
          ? t('day.evening')
          : t('day.night');

  const suggestionCards: { label: string; action: () => void }[] = [
    {
      label: t('sugg.weather'),
      action: () => void onSendMessage("What's the weather like in Saint Charles"),
    },
    {
      label: t('sugg.draft'),
      action: () => {
        setInputText(t('sugg.draftSeed'));
        textareaRef.current?.focus();
      },
    },
    {
      label: t('sugg.plan'),
      action: () => onOpenView('jobs'),
    },
    {
      label: t('sugg.image'),
      action: () => onOpenView('image'),
    },
  ];

  /* GrokBot rebuild: Ant-thread helpers — role chips become real tasks
     through the same quick-action lifecycle as the main chat, and the
     approval block renders the server-gated ACT cards in-thread. */
  const antTemplate = ant ? templateById(ant.templateId) : undefined;
  const handleAntChip = (chip: { label: string; prompt: string; kind: 'research' | 'draft' | 'estimate' | 'image' | 'chat' }) => {
    if (!chip.prompt) {
      onOpenBrief?.();
      return;
    }
    onQuickAction({
      title: chip.label,
      label: chip.label,
      prompt: chip.prompt,
      kind: chip.kind,
      icon: <Sparkles size={13} />,
    });
  };
  const visibleAntApprovals = (antApprovals ?? []).filter((a) => a.status !== 'dismissed');
  const approvalsBlock = ant ? (
    <div className="space-y-3">
      {ant.templateId === 'poster' &&
        conversation &&
        artifacts.some((a) => a.conversationId === conversation.id) && (
          <button
            onClick={() => onRequestPostApproval?.()}
            data-testid="request-post-approval"
            className="flex min-h-[44px] w-full items-center justify-center rounded-full border border-amber-400/40 bg-amber-400/[0.07] px-4 text-[13px] font-bold text-amber-200 transition hover:bg-amber-400/15 cursor-pointer"
          >
            Request approval to post the latest draft
          </button>
        )}
      {visibleAntApprovals.map((a) => (
        <ApprovalCard
          key={a.id}
          approval={a}
          onApprove={(x) => onApproveApproval?.(x)}
          onDismiss={(x) => onDismissApproval?.(x)}
        />
      ))}
    </div>
  ) : null;

  /* Creation flowchart blocks (Amendment 12): the starting status,
   *  the intake chain card, and its close card — thread-end, after
   *  the messages, before approvals. */
  const intakeBlock = ant && conversation ? (
    <div className="space-y-3">
      {conversation.starting && (
        <div
          data-testid="ant-starting"
          className="flex items-center gap-2.5 rounded-3xl border border-white/10 bg-[#0A0F22] px-4 py-3"
        >
          <AntAvatar color={ant.color} size={30} mood="working" />
          <p className="text-[13.5px] font-semibold text-slate-300">Starting the conversation…</p>
        </div>
      )}
      {!conversation.starting && conversation.intake === 'pending' && (
        <IntakeCard
          ant={ant}
          ants={antsRoster ?? []}
          conversation={conversation}
          onFocus={(id, opt) => onIntakeFocus?.(id, opt)}
          onHandover={(id, sib, opt) => onIntakeHandover?.(id, sib, opt)}
          onHabitat={(id, label) => onIntakeHabitat?.(id, label)}
          onDismiss={(id) => onIntakeDismiss?.(id)}
          onOpenView={onOpenView}
          onQuickAction={onQuickAction}
          onCloseClear={(id) => onIntakeCloseClear?.(id)}
        />
      )}
      {!conversation.starting && conversation.intake !== 'pending' && conversation.intakeClose && (
        <IntakeCard
          ant={ant}
          ants={antsRoster ?? []}
          conversation={conversation}
          onFocus={(id, opt) => onIntakeFocus?.(id, opt)}
          onHandover={(id, sib, opt) => onIntakeHandover?.(id, sib, opt)}
          onHabitat={(id, label) => onIntakeHabitat?.(id, label)}
          onDismiss={(id) => onIntakeDismiss?.(id)}
          onOpenView={onOpenView}
          onQuickAction={onQuickAction}
          onCloseClear={(id) => onIntakeCloseClear?.(id)}
        />
      )}
    </div>
  ) : null;

  const webHint =
    'Live facts are looked up automatically when an answer needs them \u2014 Web Search just forces it on. It never switches the web off.';
  const detectedUrl = (inputText.match(/https?:\/\/[^\s)]+/) || [null])[0];
  const detectedHost = detectedUrl
    ? (() => { try { return new URL(detectedUrl).hostname.replace(/^www\./, ''); } catch { return detectedUrl; } })()
    : null;

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="relative flex-1 flex flex-col h-full overflow-hidden select-text min-w-0"
    >
      {/* Drag overlay */}
      {isDragging && (
        <div className="absolute inset-0 z-50 bg-[#030306]/92 border-2 border-dashed border-[#2563EB] flex flex-col items-center justify-center p-6 text-center pointer-events-none">
          <ImageIcon size={48} className="text-[#93C5FD] mb-3 animate-bounce" />
          <h3 className="text-lg font-bold text-white mb-1">Drop Image to Analyze</h3>
          <p className="text-xs text-[#94A3B8]">Anthony ASI will inspect and discuss this image with you.</p>
        </div>
      )}

      {/* Top bar — SLIM (owner flip ruling, Oct 25 2026): hamburger +
          new-chat (+) + more (•••) only. The composer buttons live in
          the bottom composer pill again; the ••• menu still opens
          downward from here. */}
      <div className="relative shrink-0 z-20">
        <ChatTopBar
          onOpenSidebar={onOpenSidebar}
          onNewChatClick={() => onNewChat?.()}
          onMoreClick={() => {
            setMoreMenuOpen((v) => !v);
            setAttachMenuOpen(false);
          }}
          moreActive={moreMenuOpen}
        />
        {speakingMessageId && (
          <button
            onClick={stopSpeaking}
            className="absolute right-3 top-[68px] flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#2563EB]/20 border border-[#2563EB]/40 text-[#93C5FD] text-[11px] animate-pulse cursor-pointer z-30"
            title="Stop speaking"
          >
            <VolumeX size={12} />
            <span>Speaking…</span>
          </button>
        )}
        {moreMenuOpen && (
          <div
            className="absolute right-3 top-[64px] w-64 matte-card rounded-2xl p-1.5 z-30 animate-fadeIn"
            role="menu"
            data-testid="more-menu"
          >
            <button
              type="button"
              onClick={() => {
                setMoreMenuOpen(false);
                onOpenSettings();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-sm text-[#F8FAFC] hover:bg-white/5 transition-colors cursor-pointer"
              data-testid="more-persona"
              role="menuitem"
            >
              <CircleUserRound size={15} className="text-[#93C5FD]" />
              Persona
              <span className="text-[11px] text-[#64748B] ml-auto">Settings</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMoreMenuOpen(false);
                openVoiceMode();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-sm text-[#F8FAFC] hover:bg-white/5 transition-colors cursor-pointer"
              data-testid="more-voice-mode"
              role="menuitem"
            >
              <AudioLines size={15} className="text-[#93C5FD]" />
              Voice mode
              <span className="text-[11px] text-[#64748B] ml-auto">Hands-free</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onToggleWebSearch(!settings.webSearch);
                setMoreMenuOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-sm text-[#F8FAFC] hover:bg-white/5 transition-colors cursor-pointer"
              aria-pressed={!!settings.webSearch}
              data-testid="more-web-search"
              role="menuitem"
            >
              <Globe size={15} className="text-[#93C5FD]" />
              Web search
              <span className={`text-[11px] font-bold ml-auto ${settings.webSearch ? 'text-[#93C5FD]' : 'text-[#64748B]'}`}>
                {settings.webSearch ? 'FORCED ON' : 'AUTO'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMoreMenuOpen(false);
                onOpenSettings();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-sm text-[#F8FAFC] hover:bg-white/5 transition-colors cursor-pointer"
              data-testid="more-system-prompt"
              role="menuitem"
            >
              <FileText size={15} className="text-[#93C5FD]" />
              System prompt
              <span className="text-[11px] text-[#64748B] ml-auto">Settings</span>
            </button>
            <p className="px-3 py-2 text-[11px] leading-relaxed text-[#64748B] border-t border-white/10 mt-1">
              Model and Pro live in the menu now — open the drawer (☰) for Model,
              Anthony ASI Pro and your account.
            </p>
          </div>
        )}
      </div>

      {/* Messages / Home */}
      <div className="flex-1 overflow-y-auto z-10 relative" ref={scrollRegionRef} onScroll={handleScrollRegion}>
        {isHome ? (
          ant ? (
            <div className="relative min-h-full">
              <div className="home-backdrop" aria-hidden="true" />
              <div className="relative mx-auto w-full max-w-[700px] px-5 pb-10 pt-9 text-center">
                <div className="flex justify-center">
                  <AntAvatar shape={ant.shape} color={ant.color} size={88} chief={ant.system} paused={ant.paused} mood={isStreaming ? 'thinking' : 'idle'} />
                </div>
                <h1 className="mt-4 text-[30px] font-extrabold leading-tight text-white" data-testid="ant-intro-name">
                  {ant.name}
                </h1>
                <p className="mt-1 text-[12px] font-extrabold uppercase tracking-[0.16em] text-royal-300">
                  {ant.role}
                </p>
                <p className="mx-auto mt-3 max-w-[460px] text-[14px] leading-relaxed text-slate-300">
                  {ant.instructions}
                </p>
                {ant.paused && (
                  <p className="mx-auto mt-3 max-w-[460px] rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-[12.5px] text-amber-200">
                    This Ant is paused. Resume it from the Ants roster to put it back to work —
                    you can still chat here meanwhile.
                  </p>
                )}
                {antTemplate && antTemplate.chips.length > 0 && (
                  <div className="mt-6 flex flex-wrap justify-center gap-2">
                    {antTemplate.chips.map((chip) => (
                      <button
                        key={chip.label}
                        onClick={() => handleAntChip(chip)}
                        className="royal-neon-chip flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full px-4 text-[13px] font-medium text-white"
                      >
                        <Sparkles size={13} className="text-royal-300" />
                        <span>{chip.label}</span>
                      </button>
                    ))}
                  </div>
                )}
                <p className="mt-7 text-[12.5px] leading-relaxed text-slate-500">
                  Message {ant.name} below — work comes back in this thread. Anything that would
                  leave the app arrives as an approval card first.
                </p>
                {approvalsBlock && <div className="mt-6 text-left">{approvalsBlock}</div>}
                {intakeBlock && <div className="mt-6 text-left">{intakeBlock}</div>}
              </div>
            </div>
          ) : (
            <div className="relative min-h-full">
              <div className="home-backdrop" aria-hidden="true" />
              <div className="relative mx-auto w-full max-w-[700px] px-5 pb-10 pt-5">
                {/* Crew band — the glossy rendered crew wall (house
                    head art family; no stock insect photography,
                    owner ruling Oct 25 2026) */}
                <section className="relative overflow-hidden rounded-3xl" data-testid="home-hero">
                  <img
                    src="/images/crew-hero.jpg"
                    alt="The Anthony ASI ant crew — glossy rendered ant heads in crew colors"
                    className="h-[190px] w-full object-cover object-[center_30%] sm:h-[230px]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
                    <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-royal-300">
                      {dayWord} — {t('home.crewOn')}
                    </p>
                    <h1
                      className="mt-1 text-[34px] font-extrabold leading-[1.05] tracking-[-0.02em] text-white sm:text-[42px]"
                      data-testid="greeting"
                    >
                      {greeting}
                      {firstName ? `, ${firstName}` : ''}
                    </h1>
                    <p className="mt-1 text-[14.5px] text-slate-200">{greetSub}</p>
                  </div>
                </section>

                {activePersonaName && (
                  <p className="mt-3" data-testid="active-persona-chip">
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.06em] text-royal-300"
                      style={{ border: '1px solid rgba(59,130,246,.5)', background: 'rgba(37,99,235,.16)' }}
                    >
                      {`Active persona: ${activePersonaName}`}
                    </span>
                  </p>
                )}

                {/* Chief Ant — the way into the crew */}
                <button
                  onClick={() => onOpenAnts?.()}
                  data-testid="home-chief-card"
                  className="matte-card mt-4 flex w-full cursor-pointer items-center gap-3.5 rounded-3xl p-4 text-left transition hover:border-royal-400/50 active:scale-[0.99]"
                >
                  <AntAvatar shape="round" color="#111827" size={52} chief mood={typeof needsYouCount === 'number' && needsYouCount > 0 ? 'attention' : 'idle'} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="text-[16px] font-bold text-white">{t('home.chief')}</span>
                      {typeof needsYouCount === 'number' && needsYouCount > 0 && (
                        <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10.5px] font-extrabold text-black">
                          {t('home.needsYou').replace('{count}', String(needsYouCount))}
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block truncate text-[13px] text-slate-400">
                      {chiefStatusLine ?? t('home.chiefDefault')}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full bg-[var(--text)] px-3.5 py-2 text-[12px] font-bold text-[var(--bg0)]">
                    {t('home.meetCrew')}
                  </span>
                </button>

                {/* Suggestion cards — every one fires a real action */}
                <section className="mt-4 grid grid-cols-2 gap-2.5" aria-label="Suggested tasks">
                  {suggestionCards.map((card, i) => (
                    <button
                      key={i}
                      onClick={card.action}
                      className="glass-chrome flex min-h-[58px] cursor-pointer items-start gap-2 rounded-[20px] px-3.5 py-3.5 text-left text-[13.5px] leading-snug text-[#F8FAFC] transition-colors hover:border-[rgba(59,130,246,.45)]"
                    >
                      <span className="mt-0.5 shrink-0 text-royal-300">✦</span>
                      <span>{card.label}</span>
                    </button>
                  ))}
                </section>

                <p className="mt-5 text-center text-[12.5px] leading-relaxed text-slate-500">
                  {t('home.memoryLine')}{' '}
                  <button onClick={onOpenMemory} className="cursor-pointer text-royal-300 underline underline-offset-2">
                    {t('home.viewMemory')}
                  </button>
                </p>
              </div>
            </div>
          )
        ) : (
          <div className="max-w-[720px] mx-auto px-4 sm:px-5 py-6">
            {messages.map((message, msgIdx) => {
              const isUser = message.role === 'user';
              const isSpeakingThis = speakingMessageId === message.id;
              const isLast = msgIdx === messages.length - 1;

              if (isUser) {
                const isEditingThis = editingMessageId === message.id;
                return (
                  <div key={message.id} className="flex flex-col items-end mt-1.5 mb-5 group">
                    <div
                      className="royal-neon-bubble max-w-[86%] rounded-2xl px-4 py-3 text-[15px] leading-relaxed text-slate-100 [overflow-wrap:anywhere]"
                    >
                      {message.image && (
                        <img
                          src={message.image.previewUrl}
                          alt="Uploaded attachment"
                          onClick={() => onSelectImagePreview(message.image!.previewUrl)}
                          className="max-h-60 max-w-full rounded-lg border border-white/20 object-cover cursor-pointer hover:opacity-90 transition-opacity mb-2.5"
                        />
                      )}
                      {isEditingThis ? (
                        <span className="block min-w-[240px]">
                          <textarea
                            autoFocus
                            value={editDraft}
                            onChange={(e) => setEditDraft(e.target.value)}
                            rows={3}
                            aria-label="Edit your message"
                            data-testid="edit-message-input"
                            className="w-full bg-obsidian-900/90 border border-royal-400/60 rounded-lg p-2 text-sm text-white focus:outline-none resize-none"
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                if (editDraft.trim()) { onEditAndResend?.(message.id, editDraft.trim()); setEditingMessageId(null); }
                              }
                              if (e.key === 'Escape') setEditingMessageId(null);
                            }}
                          />
                          <span className="flex gap-2 mt-2">
                            <button
                              onClick={() => { if (editDraft.trim()) { onEditAndResend?.(message.id, editDraft.trim()); setEditingMessageId(null); } }}
                              data-testid="edit-resend-save"
                              className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-bold cursor-pointer"
                            >
                              Save &amp; resend
                            </button>
                            <button onClick={() => setEditingMessageId(null)} className="px-3 py-1.5 rounded-lg border border-white/20 text-xs text-slate-300 cursor-pointer">Cancel</button>
                          </span>
                          <span className="block text-[11px] text-slate-400 mt-1.5">Resending replaces this turn and everything after it.</span>
                        </span>
                      ) : (
                        <p className="whitespace-pre-wrap">{message.content}</p>
                      )}
                    </div>
                    {!isEditingThis && !isStreaming && (
                      <div className="flex items-center gap-1 mt-1.5 text-[11px] text-[#94A3B8] sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                        <button
                          onClick={() => handleCopyMessage(message.content, message.id)}
                          className="flex items-center gap-1 px-2 py-1 rounded-md hover:bg-white/5 hover:text-white cursor-pointer min-h-[28px]"
                          title="Copy your message"
                          data-testid="user-copy"
                        >
                          {copiedId === message.id ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                          <span>{copiedId === message.id ? 'Copied' : 'Copy'}</span>
                        </button>
                        {onEditAndResend && (
                          <button
                            onClick={() => { setEditingMessageId(message.id); setEditDraft(message.content); }}
                            className="flex items-center gap-1 px-2 py-1 rounded-md hover:bg-white/5 hover:text-white cursor-pointer min-h-[28px]"
                            title="Edit and resend"
                            data-testid="user-edit"
                          >
                            <Pencil size={11} />
                            <span>Edit &amp; resend</span>
                          </button>
                        )}
                        {onDeleteMessage && (
                          <button
                            onClick={() => onDeleteMessage(message.id)}
                            className="flex items-center gap-1 px-2 py-1 rounded-md hover:bg-red-500/10 text-red-300/90 hover:text-red-200 cursor-pointer min-h-[32px]"
                            title="Delete this message"
                            aria-label="Delete this message"
                            data-testid="user-delete"
                          >
                            <Trash2 size={11} />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              }

              /* Assistant — calm document column, no bubble */
              const parsed = parseSources(message.content);
              const streamingTail =
                message.isStreaming && hasPartialSourcesTail(message.content);
              const rawBody = streamingTail ? parsed.body : message.content;
              const sources = parsed.sources;
              const displayBody =
                sources.length > 0 && !message.isStreaming
                  ? addCitations(parsed.body, sources.length)
                  : rawBody;
              const showToolCard =
                sources.length > 0 ||
                (Boolean(message.isStreaming) && (settings.webSearch || message.content === 'Reading link…')) ||
                message.content === 'Reading link…';
              const weatherCard = sources.some((s) => s.title.includes('Open-Meteo'));

              return (
                <article key={message.id} className="mb-7 text-[15.5px] leading-[1.65] text-[#F8FAFC]">
                  {/* White-system build: the reply carries the Ant's
                      avatar and NO per-message name header — the name
                      lives in the bottom plate now (owner order). */}
                  <div className="flex items-center gap-2 mb-3">
                    {ant ? (
                      <AntAvatar shape={ant.shape} color={ant.color} size={26} chief={ant.system} mood={isStreaming ? 'thinking' : 'idle'} />
                    ) : (
                      <AntMark size={26} />
                    )}
                  </div>

                  {showToolCard && (
                    <div className="glass-chrome rounded-[18px] px-[15px] py-3.5 mb-4 text-[13.5px]" data-testid="tool-card">
                      <div className="font-bold flex gap-2 items-center text-[#F8FAFC]">
                        {message.isStreaming ? (
                          <span className="tool-dot-pulse w-[9px] h-[9px] rounded-full bg-[#3B82F6] inline-block shrink-0" />
                        ) : (
                          <span className="w-[9px] h-[9px] rounded-full bg-emerald-400 inline-block shrink-0" />
                        )}
                        {weatherCard
                          ? 'Live weather · Open-Meteo'
                          : message.content === 'Reading link…'
                            ? 'Reading link…'
                            : 'Searched the web'}
                        <span className="text-[#94A3B8] font-normal">
                          {message.isStreaming
                            ? '· working…'
                            : sources.length > 0
                              ? `· ${sources.length} source${sources.length === 1 ? '' : 's'} · done`
                              : '· done'}
                        </span>
                      </div>
                      {!message.isStreaming && sources.length > 0 && (
                        <div className="mt-2 space-y-1">
                          {weatherCard && (
                            <div className="text-[#94A3B8] flex gap-2">
                              <CheckCircle2 size={13} className="text-emerald-400 shrink-0 mt-0.5" />
                              Fetched current conditions and today's high/low
                            </div>
                          )}
                          {!weatherCard && (
                            <div className="text-[#94A3B8] flex gap-2">
                              <CheckCircle2 size={13} className="text-emerald-400 shrink-0 mt-0.5" />
                              Checked live sources for current information
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {message.generatedImage && (
                    <div className="mb-3.5">
                      <div className="relative group rounded-2xl overflow-hidden border border-[#2563EB]/40 max-w-md">
                        <img
                          src={message.generatedImage}
                          alt="Generated visual"
                          onClick={() => onSelectImagePreview(message.generatedImage!)}
                          className="max-h-72 w-full object-cover cursor-pointer group-hover:scale-[1.01] transition-transform"
                        />
                        <div className="absolute top-2 right-2 px-2 py-0.5 rounded bg-black/75 text-[10px] font-mono text-[#93C5FD] border border-[#2563EB]/40">
                          Gemini Image
                        </div>
                      </div>
                    </div>
                  )}

                  {message.generatedVideo && (
                    <div className="mb-3.5" data-testid="generated-video">
                      <div className="relative rounded-2xl overflow-hidden border border-[#2563EB]/40 max-w-md bg-black">
                        <video
                          src={message.generatedVideo}
                          controls
                          playsInline
                          className="max-h-72 w-full"
                        />
                        <div className="absolute top-2 right-2 px-2 py-0.5 rounded bg-black/75 text-[10px] font-mono text-[#93C5FD] border border-[#2563EB]/40">
                          Anthony ASI Video
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="[overflow-wrap:anywhere]">
                    {displayBody ? (
                      <MarkdownRenderer content={displayBody} sources={sources} />
                    ) : message.isStreaming ? (
                      <span className="block" data-testid="boot-skeleton">
                        <span className="flex items-center gap-2 text-[#94A3B8] text-sm mb-2.5">
                          <span className="boot-mark inline-block w-2.5 h-2.5 rounded-full bg-royal-500" />
                          {t('plate.working')}…
                        </span>
                        <span className="boot-skeleton block h-3.5 rounded-full w-11/12 mb-2" />
                        <span className="boot-skeleton block h-3.5 rounded-full w-3/4" />
                      </span>
                    ) : null}
                    {message.isStreaming && displayBody && (
                      <span className="inline-block w-2 h-4 ml-1 bg-[#2563EB] animate-pulse align-middle" />
                    )}
                  </div>

                  {message.error && (
                    <div className="mt-2.5 p-2.5 rounded-xl bg-[#2563EB]/10 border border-[#2563EB]/35 flex items-center gap-2 flex-wrap text-[#93C5FD] text-xs" data-testid="message-error">
                      <AlertCircle size={14} className="shrink-0" />
                      <span>That answer didn't finish.</span>
                      {onRetryMessage && (
                        <button
                          onClick={() => onRetryMessage(message.id)}
                          data-testid="message-retry"
                          className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#2563EB]/30 border border-[#2563EB]/50 font-bold cursor-pointer min-h-[28px]"
                        >
                          <RotateCcw size={11} /> Retry
                        </button>
                      )}
                    </div>
                  )}

                  {/* Obsidian Browser window card (Amendment 3): a
                      browser ask IS an action — the window rides in
                      the stream as the mini laptop; Open full expands
                      into the Browser surface. */}
                  {message.windowCard && (
                    <WindowCard
                      card={message.windowCard}
                      t={t}
                      onOpenFull={(url) => onOpenWindow?.(url)}
                    />
                  )}

                  {/* REAL artifact cards produced by this reply / its task */}
                  {artifacts
                    .filter((a) => a.messageId === message.id)
                    .map((a) => (
                      <ArtifactCard key={a.id} artifact={a} onExpand={onExpandArtifact} onRenameArtifact={onRenameArtifact} onDeleteArtifact={onDeleteArtifact} />
                    ))}

                  {/* Prompt chips under the latest reply — in an Ant thread
                      these are the Ant's own role chips; in the main chat
                      the standing quick actions. Each assigns real work. */}
                  {isLast && !message.isStreaming && message.content && (
                    <div className="pt-3 flex flex-wrap gap-2" data-testid="message-chips">
                      {ant && antTemplate
                        ? antTemplate.chips.map((chip) => (
                            <button
                              key={chip.label}
                              onClick={() => handleAntChip(chip)}
                              className="royal-neon-chip px-3.5 py-1.5 rounded-full text-xs font-medium text-white flex items-center gap-2 cursor-pointer min-h-[36px]"
                            >
                              <Sparkles size={13} className="text-royal-300" />
                              <span>{chip.label}</span>
                            </button>
                          ))
                        : QUICK_ACTIONS.slice(0, 3).map((a) => (
                            <button
                              key={a.title}
                              onClick={() => onQuickAction(a)}
                              className="royal-neon-chip px-3.5 py-1.5 rounded-full text-xs font-medium text-white flex items-center gap-2 cursor-pointer min-h-[36px]"
                            >
                              {a.icon}
                              <span>{a.label}</span>
                            </button>
                          ))}
                    </div>
                  )}

                  {/* Source chips strip */}
                  {sources.length > 0 && !message.isStreaming && (
                    <div className="flex flex-wrap gap-2 mt-3.5" data-testid="source-chips">
                      {sources.map((s, i) => (
                        <a
                          key={i}
                          href={s.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex gap-[7px] items-center text-xs text-[#94A3B8] border border-white/15 rounded-full px-2.5 py-1.5 hover:text-[#F8FAFC] hover:border-[#2563EB]/50 transition-colors max-w-full"
                        >
                          <span className="w-[17px] h-[17px] rounded-full grid place-items-center text-[10px] font-extrabold text-[#030306] bg-[#93C5FD] shrink-0">
                            {i + 1}
                          </span>
                          <span className="truncate max-w-[220px]">{s.title}</span>
                        </a>
                      ))}
                    </div>
                  )}

                  {/* Memory announcement for the latest reply */}
                  {isLast && memoryNote && !message.isStreaming && (
                    <div
                      className="border-l-[3px] border-[#2563EB] bg-[#2563EB]/10 px-3 py-2.5 rounded-r-xl text-[13.5px] mt-4 flex items-center gap-2 flex-wrap"
                      data-testid="memory-note"
                    >
                      <Brain size={14} className="text-[#93C5FD] shrink-0" />
                      <span className="text-[#F8FAFC]">Saved to memory — “{memoryNote}”</span>
                      <button onClick={onOpenMemory} className="text-[#93C5FD] underline underline-offset-2 cursor-pointer">
                        View
                      </button>
                    </div>
                  )}

                  {/* Minimal action row (owner law, Oct 24 2026 — competitor-
                      simple front): Listen + Copy stay as quiet 44px icon
                      targets; Regenerate / Continue / Report live behind ONE
                      overflow (•••) per message. No five-button labeled row. */}
                  {!message.isStreaming && message.content && (
                    <div className="mt-2 flex items-center gap-0.5 text-[#94A3B8]">
                      <button
                        onClick={() => speakText(displayBody || message.content, message.id)}
                        className={`w-11 h-11 grid place-items-center rounded-full transition-colors cursor-pointer ${
                          isSpeakingThis
                            ? 'bg-[#2563EB]/25 text-[#93C5FD]'
                            : 'hover:bg-white/5 hover:text-[#F8FAFC]'
                        }`}
                        title={isSpeakingThis ? 'Stop voice' : 'Listen'}
                        aria-label={isSpeakingThis ? 'Stop audio' : 'Listen to this reply'}
                      >
                        {isLoadingAudio && isSpeakingThis ? (
                          <Loader2 size={16} className="animate-spin text-[#93C5FD]" />
                        ) : isSpeakingThis ? (
                          <VolumeX size={16} className="text-[#93C5FD]" />
                        ) : (
                          <Volume2 size={16} />
                        )}
                      </button>

                      <button
                        onClick={() => handleCopyMessage(displayBody || message.content, message.id)}
                        className="w-11 h-11 grid place-items-center rounded-full hover:bg-white/5 hover:text-[#F8FAFC] transition-colors cursor-pointer"
                        title="Copy reply text"
                        aria-label="Copy reply text"
                      >
                        {copiedId === message.id ? (
                          <Check size={16} className="text-emerald-400" />
                        ) : (
                          <Copy size={16} />
                        )}
                      </button>

                      <div className="relative">
                        <button
                          onClick={() => setMenuOpenId(menuOpenId === message.id ? null : message.id)}
                          className={`w-11 h-11 grid place-items-center rounded-full transition-colors cursor-pointer ${
                            menuOpenId === message.id
                              ? 'bg-[#2563EB]/20 text-[#93C5FD]'
                              : 'hover:bg-white/5 hover:text-[#F8FAFC]'
                          }`}
                          title="More actions for this reply"
                          aria-label="More actions for this reply"
                          aria-haspopup="menu"
                          aria-expanded={menuOpenId === message.id}
                          data-testid="message-more"
                        >
                          <Ellipsis size={16} />
                        </button>
                        {menuOpenId === message.id && (
                          <div
                            className="absolute left-0 bottom-full mb-1 w-52 matte-card rounded-2xl p-1.5 z-30 animate-fadeIn"
                            role="menu"
                            data-testid="message-menu"
                          >
                            {onRegenerate && (
                              <button
                                onClick={() => {
                                  setMenuOpenId(null);
                                  onRegenerate(message.id);
                                }}
                                data-testid="message-regenerate"
                                className="w-full flex items-center gap-2.5 px-3 rounded-xl text-left text-sm text-[#F8FAFC] hover:bg-white/5 transition-colors cursor-pointer min-h-[44px]"
                                role="menuitem"
                              >
                                <RotateCcw size={15} className="text-[#93C5FD]" />
                                Regenerate
                              </button>
                            )}
                            {isLast && onContinue && !message.error && (
                              <button
                                onClick={() => {
                                  setMenuOpenId(null);
                                  onContinue();
                                }}
                                data-testid="message-continue"
                                className="w-full flex items-center gap-2.5 px-3 rounded-xl text-left text-sm text-[#F8FAFC] hover:bg-white/5 transition-colors cursor-pointer min-h-[44px]"
                                role="menuitem"
                              >
                                <Play size={15} className="text-[#93C5FD]" />
                                Continue
                              </button>
                            )}
                            <button
                              data-testid="message-report"
                              onClick={() => {
                                setMenuOpenId(null);
                                setReportSavedId(null);
                                setReportOpenId(reportOpenId === message.id ? null : message.id);
                              }}
                              className="w-full flex items-center gap-2.5 px-3 rounded-xl text-left text-sm text-[#F8FAFC] hover:bg-white/5 transition-colors cursor-pointer min-h-[44px]"
                              role="menuitem"
                            >
                              <Flag size={15} className="text-[#93C5FD]" />
                              Report
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {reportOpenId === message.id && (
                    <div
                      className="mt-2 p-3 rounded-xl bg-[#2563EB]/10 border border-[#2563EB]/30 text-[12px] text-[#F8FAFC]/90 animate-fadeIn max-w-md"
                      data-testid="report-dialog"
                      role="dialog"
                      aria-label="Report this AI response"
                    >
                      {reportSavedId === message.id ? (
                        <div data-testid="report-saved">
                          <p className="mb-2 leading-relaxed flex items-start gap-2">
                            <CheckCircle2 size={15} className="text-emerald-400 shrink-0 mt-0.5" />
                            <span>
                              Report saved on this device. Reports are stored on-device and
                              reviewed from device records — nothing was sent to a server,
                              because this app has no report server yet.
                            </span>
                          </p>
                          <button
                            onClick={() => {
                              setReportOpenId(null);
                              setReportSavedId(null);
                            }}
                            className="px-2.5 py-1.5 rounded-md bg-[#2563EB]/25 border border-[#2563EB]/45 text-[#93C5FD] font-semibold hover:bg-[#2563EB]/40 transition-colors cursor-pointer min-h-[36px]"
                          >
                            Done
                          </button>
                        </div>
                      ) : (
                        <>
                          <p className="mb-2 leading-relaxed font-semibold text-[13px] text-[#F8FAFC]">
                            Report this AI response
                          </p>
                          <p className="mb-2 leading-relaxed">
                            Tell us what is wrong with this response. Your report is stored
                            on this device only.
                          </p>
                          <div className="flex flex-wrap gap-1.5 mb-2" role="radiogroup" aria-label="Reason">
                            {AI_REPORT_REASONS.map((reason) => (
                              <button
                                key={reason}
                                role="radio"
                                aria-checked={reportReason === reason}
                                data-testid={`report-reason-${reason}`}
                                onClick={() => setReportReason(reason)}
                                className={`px-2.5 py-1.5 rounded-full border text-[11px] transition-colors cursor-pointer min-h-[32px] ${
                                  reportReason === reason
                                    ? 'bg-[#2563EB]/35 border-[#2563EB] text-white font-semibold'
                                    : 'border-white/15 text-[#CBD5E1] hover:bg-white/5'
                                }`}
                              >
                                {reason}
                              </button>
                            ))}
                          </div>
                          <textarea
                            value={reportNote}
                            onChange={(e) => setReportNote(e.target.value)}
                            placeholder="Add a note (optional)"
                            aria-label="Add a note (optional)"
                            data-testid="report-note"
                            rows={2}
                            className="w-full mb-2 px-2.5 py-2 rounded-lg bg-black/30 border border-white/15 text-[12px] text-[#F8FAFC] placeholder:text-[#64748B] outline-none focus:border-[#2563EB]"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => submitReport(message)}
                              data-testid="report-submit"
                              className="px-3 py-1.5 rounded-md bg-[#2563EB]/25 border border-[#2563EB]/45 text-[#93C5FD] font-semibold hover:bg-[#2563EB]/40 transition-colors cursor-pointer min-h-[36px]"
                            >
                              Submit report
                            </button>
                            <button
                              onClick={() => setReportOpenId(null)}
                              className="px-2.5 py-1.5 rounded-md hover:bg-white/5 text-[#94A3B8] transition-colors cursor-pointer min-h-[36px]"
                            >
                              Cancel
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
            {ant && intakeBlock && <div className="mt-2 mb-4">{intakeBlock}</div>}
            {ant && approvalsBlock && <div className="mt-2 mb-4">{approvalsBlock}</div>}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Offline / queued states (gap-closure) */}
      {!isOnline && (
        <div className="px-4 py-2 bg-[#1E3A8A]/25 border-t border-[#2563EB]/40 flex items-center gap-2 z-20" data-testid="offline-banner" role="status">
          <WifiOff size={14} className="text-[#93C5FD] shrink-0" />
          <span className="text-xs text-[#F8FAFC]">You are offline. {queuedText ? "Your message is queued and will send itself when you are back." : "Messages you send will queue and send when you are back."}</span>
        </div>
      )}
      {isOnline && queuedText && (
        <div className="px-4 py-2 bg-[#030306] border-t border-[#2563EB]/30 text-center text-xs text-[#93C5FD] z-20">Sending your queued message…</div>
      )}

      {/* Voice status banner */}
      {isListening && !voiceModeOpen && (
        <div className="px-4 py-2 bg-[#030306] border-t border-[#2563EB]/30 flex items-center justify-between z-20 animate-fadeIn">
          <div className="flex items-center gap-3">
            <div className="relative flex items-center justify-center">
              <span className="w-3 h-3 rounded-full bg-[#2563EB] animate-ping absolute" />
              <span className="w-3 h-3 rounded-full bg-[#2563EB] relative" />
            </div>
            <div className="text-xs text-[#F8FAFC] flex items-center gap-2">
              <span className="font-semibold text-[#93C5FD]">Listening to your voice…</span>
              <span className="text-[#94A3B8] hidden sm:inline">Speak directly — transcription fills your prompt.</span>
            </div>
          </div>
          <div className="flex items-center gap-1 h-4">
            {[0.4, 0.8, 1.2, 0.6, 0.9, 0.3].map((factor, i) => (
              <span
                key={i}
                className="w-1 bg-[#93C5FD] rounded-full transition-all duration-75"
                style={{ height: `${Math.max(4, audioLevel * factor * 20)}px` }}
              />
            ))}
          </div>
        </div>
      )}

      {voiceNotice && (
        <div className="px-4 py-1.5 bg-[#030306] border-t border-[#2563EB]/30 text-center text-xs text-[#93C5FD] z-20">
          {voiceNotice}
        </div>
      )}

      {/* Attached image strip */}
      {attachedImage && (
        <div className="px-4 py-2 bg-[#070911] border-t border-white/10 flex items-center justify-between z-20">
          <div className="flex items-center gap-2.5">
            <img src={attachedImage.previewUrl} alt="Attached preview" className="w-10 h-10 object-cover rounded-lg border border-[#2563EB]/40" />
            <div className="text-xs">
              <span className="font-semibold text-[#F8FAFC] block">Image Attached</span>
              <span className="text-[10px] text-[#93C5FD] font-mono">Multimodal vision enabled</span>
            </div>
          </div>
          <button
            onClick={() => setAttachedImage(null)}
            className="p-1 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="Remove image"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Attached text-file strip (gap-closure: attachments that attach) */}
      {attachedDoc && (
        <div className="px-4 py-2 bg-[#070911] border-t border-white/10 flex items-center justify-between z-20" data-testid="doc-chip">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText size={16} className="text-[#93C5FD] shrink-0" />
            <div className="text-xs min-w-0">
              <span className="font-semibold text-[#F8FAFC] block truncate">{attachedDoc.name}</span>
              <span className="text-[10px] text-[#93C5FD] font-mono">{attachedDoc.text.length.toLocaleString()} characters · will be read with your message</span>
            </div>
          </div>
          <button
            onClick={() => setAttachedDoc(null)}
            className="p-1 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="Remove file"
            data-testid="doc-remove"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Owner order (Oct 24 2026): NO save-progress card and NO Active
          Task panel in the chat stream — both live in the sidebar now.
          The stream stays: messages + composer, nothing else. */}
      {showScrollDown && !isHome && (
        <div className="flex justify-center pb-2 z-20">
          <button
            onClick={scrollToBottom}
            data-testid="scroll-bottom"
            className="glass-chrome flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs text-white cursor-pointer min-h-[36px]"
          >
            <ArrowDown size={13} /> Latest
          </button>
        </div>
      )}

      {/* Composer — mockup glass pill + controls row */}
      <div className="px-3 pb-3 pt-1 sm:px-4 sm:pb-4 z-20 shrink-0">
        <div className="max-w-[700px] mx-auto">
          {detectedUrl && (
            <div className="flex items-center gap-2 mb-2 px-3 py-2 rounded-xl bg-[#2563EB]/12 border border-[#2563EB]/40 text-xs" data-testid="url-chip">
              <Link2 size={13} className="text-[#93C5FD] shrink-0" />
              <span className="text-[#F8FAFC] truncate">Will read <b>{detectedHost}</b> with your message</span>
              <span className="text-[#64748B] truncate hidden sm:inline">{detectedUrl}</span>
              <button
                onClick={() => setInputText((t) => t.replace(detectedUrl, '').replace(/\s{2,}/g, ' ').trim())}
                className="ml-auto p-1 rounded-md text-[#94A3B8] hover:text-white cursor-pointer shrink-0"
                aria-label="Remove link"
                data-testid="url-chip-remove"
              >
                <X size={13} />
              </button>
            </div>
          )}
          <input ref={fileInputRef} type="file" accept="image/*,.txt,.md,.markdown,.json,.csv,.log,text/*" className="hidden" onChange={handleFileChange} />
          <input
            ref={videoInputRef}
            type="file"
            accept="video/*"
            className="hidden"
            data-testid="video-task-input"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onVideoTask?.(f);
              e.target.value = '';
            }}
          />

          {/* Composer — ONE pill, reunited (owner flip ruling,
              Oct 25 2026): attach (+) · text field · mic · send (↑),
              all together at the bottom like his reference. The
              attach menu opens UPWARD from the pill. */}
          <div className="relative">
            {attachMenuOpen && (
              <div className="absolute left-0 bottom-[calc(100%+8px)] w-64 matte-card rounded-2xl p-1.5 z-30 animate-fadeIn" data-testid="attach-menu">
                <button
                  onClick={() => {
                    setAttachMenuOpen(false);
                    fileInputRef.current?.click();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-sm text-[#F8FAFC] hover:bg-white/5 transition-colors cursor-pointer"
                >
                  <Paperclip size={15} className="text-[#93C5FD]" />
                  Attach image or text file
                  <span className="text-[11px] text-[#64748B] ml-auto">vision / text</span>
                </button>
                <button
                  onClick={() => {
                    setAttachMenuOpen(false);
                    videoInputRef.current?.click();
                  }}
                  data-testid="attach-video-task"
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-sm text-[#F8FAFC] hover:bg-white/5 transition-colors cursor-pointer"
                >
                  <span aria-hidden="true" className="text-[15px] leading-none">🎬</span>
                  Video task — upload your video
                  <span className="text-[11px] text-[#64748B] ml-auto">media</span>
                </button>
                <button
                  onClick={() => {
                    onToggleWebSearch(!settings.webSearch);
                    setAttachMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-sm text-[#F8FAFC] hover:bg-white/5 transition-colors cursor-pointer"
                  aria-pressed={!!settings.webSearch}
                >
                  <Globe size={15} className="text-[#93C5FD]" />
                  Web search
                  <span className={`text-[11px] font-bold ml-auto ${settings.webSearch ? 'text-[#93C5FD]' : 'text-[#64748B]'}`}>
                    {settings.webSearch ? 'FORCED ON' : 'AUTO'}
                  </span>
                </button>
                <p className="px-3 py-2 text-[11px] leading-relaxed text-[#64748B] border-t border-white/10 mt-1">
                  Paste any link and I'll read the page. Live facts are looked up automatically
                  when an answer needs them — this control only forces a live lookup on.
                </p>
              </div>
            )}
          {pendingVideoName && (
            <div
              data-testid="video-chip"
              className="mb-2 flex items-center gap-2 rounded-2xl border border-[#2563EB]/40 bg-[#2563EB]/10 px-3.5 py-2.5 text-[13px] font-semibold text-[#DCE7FF]"
            >
              <span aria-hidden="true">🎬</span>
              <span className="min-w-0 truncate">
                {t('video.attached')}: {pendingVideoName} — {t('video.tellMe')}
              </span>
            </div>
          )}
          <div className="aa-composer rounded-full min-h-[57px] flex items-center gap-1.5 pl-2 pr-2 py-1.5">
            <button
              type="button"
              onClick={() => {
                setAttachMenuOpen((v) => !v);
                setMoreMenuOpen(false);
              }}
              className="w-11 h-11 grid place-items-center rounded-full text-[#F8FAFC] hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              title={t('topbar.addTitle')}
              aria-label={t('topbar.add')}
              aria-expanded={attachMenuOpen}
              data-testid="attach-button"
            >
              <Plus size={18} />
            </button>
            <textarea
              ref={textareaRef}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              placeholder={
                isListening
                  ? t('composer.listening')
                  : ant
                    ? t('composer.askAnt').replace('{name}', ant.name)
                    : t('composer.placeholder')
              }
              rows={1}
              aria-label={t('composer.aria')}
              className="flex-1 bg-transparent border-0 resize-none text-white placeholder-slate-400 text-[15.5px] focus:outline-none py-2 max-h-[140px] min-h-[24px] font-sans min-w-0"
              data-testid="composer-input"
            />
            {inputText.toLowerCase().startsWith('/image ') && (
              <button
                type="button"
                onClick={() => {
                  const prompt = inputText.replace('/image ', '').trim();
                  if (prompt) {
                    onGenerateImageDirectly(prompt);
                    setInputText('');
                  }
                }}
                className="px-3 h-9 rounded-full bg-[#2563EB] text-white text-xs font-semibold cursor-pointer shrink-0 hover:bg-[#3B82F6] transition-all"
                title="Generate with Gemini Image"
              >
                Generate Image
              </button>
            )}
            {inputText.trim() && (
              <button
                type="button"
                onClick={() => setInputText('')}
                className="w-11 h-11 grid place-items-center rounded-full text-slate-400 hover:text-white cursor-pointer shrink-0"
                aria-label="Clear"
              >
                <X size={15} />
              </button>
            )}
            <button
              type="button"
              onClick={toggleListening}
              className={`w-11 h-11 grid place-items-center rounded-full transition-all cursor-pointer shrink-0 ${
                isListening
                  ? 'bg-[#2563EB]/25 text-[#93C5FD] border border-[#2563EB]/50 animate-pulse'
                  : 'text-[#F8FAFC] hover:bg-white/10'
              }`}
              title={isListening ? t('topbar.micStop') : t('topbar.micDictate')}
              aria-label={t('topbar.mic')}
              aria-pressed={isListening}
              data-testid="mic-button"
            >
              {isListening ? <MicOff size={17} /> : <Mic size={17} />}
            </button>
            <button
              type="button"
              onClick={handleSend}
              className="royal-send-btn w-[47px] h-[47px] grid place-items-center rounded-full text-white cursor-pointer shrink-0"
              title={isStreaming ? t('topbar.stopTitle') : t('topbar.sendTitle')}
              aria-label={isStreaming ? t('topbar.stop') : t('topbar.send')}
              data-testid="send-button"
            >
              {isStreaming ? <Square size={16} fill="currentColor" /> : <ArrowUp size={19} />}
            </button>
          </div>
          </div>


          {/* Hint line — full width under the field. */}
          <div className="text-[11px] text-[#64748B] mt-2" data-testid="web-hint">
            {webHint}
            <span className="hidden sm:inline">{` · ${modelShort} counts toward your weekly meter · Answers stream in live`}</span>
          </div>
        </div>
      </div>

      {/* Full-screen voice mode */}
      {voiceModeOpen && (
        <VoiceMode
          isListening={isListening}
          isSpeaking={Boolean(speakingMessageId)}
          audioLevel={audioLevel}
          transcript={voiceTranscript}
          onToggleListening={() => {
            if (speakingMessageId) {
              stopSpeaking();
              if (!isListening) toggleListening();
            } else {
              toggleListening();
            }
          }}
          onEnd={closeVoiceMode}
          onTypeInstead={closeVoiceMode}
        />
      )}
    </div>
  );
};
