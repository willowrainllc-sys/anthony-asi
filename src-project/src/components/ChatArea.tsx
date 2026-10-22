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
  Link2,
  FileText,
  ArrowDown,
  WifiOff,
  Play,
  Ellipsis,
  Lock,
} from 'lucide-react';
import { Conversation, Message, AppSettings, ChatImage, AVAILABLE_MODELS } from '../types';
import { AntMark } from './AntLogo';
import { TopBar } from './TopBar';
import { MarkdownRenderer } from './MarkdownRenderer';
import { VoiceMode } from './VoiceMode';
import { useVoiceInput } from '../hooks/useVoiceInput';
import { useVoiceOutput } from '../hooks/useVoiceOutput';
import { parseSources, addCitations, hasPartialSourcesTail } from '../lib/citations';
import { ArtifactCard, MobileTaskCard, QUICK_ACTIONS, agencySpecArtifact } from './TaskPanel';
import { downloadArtifact } from '../lib/store';
import { useSubscription, PRO_MODEL_ID } from '../lib/subscription';

interface ChatAreaProps {
  conversation: Conversation | null;
  settings: AppSettings;
  onSendMessage: (text: string, image?: ChatImage) => Promise<void>;
  onStopGeneration: () => void;
  isStreaming: boolean;
  onOpenSidebar: () => void;
  onOpenSettings: () => void;
  onSelectImagePreview: (url: string) => void;
  onGenerateImageDirectly: (prompt: string) => Promise<void>;
  onToggleWebSearch: (enabled: boolean) => void;
  onChangeModel: (modelId: string) => void;
  usageUsed: number;
  firstName: string | null;
  memoryNote: string | null;
  onOpenMemory: () => void;
  onOpenView: (view: string) => void;
  showSavePrompt: boolean;
  onSavePrompt: () => void;
  onDismissSavePrompt: () => void;
  /* Mockup-build: real tasks + artifacts (agent's own computer) */
  tasks: import('../lib/store').TaskItem[];
  artifacts: import('../lib/store').ArtifactItem[];
  onQuickAction: (a: import('./TaskPanel').QuickAction) => void;
  onExpandArtifact: (a: import('../lib/store').ArtifactItem) => void;
  onOpenConversation: (id: string) => void;
  /* Gap-closure: message-level + task/artifact management */
  onRegenerate?: (assistantMessageId: string) => void;
  onRetryMessage?: (assistantMessageId: string) => void;
  onEditAndResend?: (userMessageId: string, newText: string) => void;
  onContinue?: () => void;
  onCancelTask?: (id: string) => void;
  onRetryTask?: (id: string) => void;
  onDeleteTask?: (id: string) => void;
  onRenameArtifact?: (id: string, title: string) => void;
  onDeleteArtifact?: (id: string) => void;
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

function greetingFor(date: Date): string {
  const h = date.getHours();
  if (h < 5) return 'Up late';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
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
  onGenerateImageDirectly,
  onToggleWebSearch,
  onChangeModel,
  usageUsed,
  firstName,
  memoryNote,
  onOpenMemory,
  onOpenView,
  showSavePrompt,
  onSavePrompt,
  onDismissSavePrompt,
  tasks,
  artifacts,
  onQuickAction,
  onExpandArtifact,
  onOpenConversation,
  onRegenerate,
  onRetryMessage,
  onEditAndResend,
  onContinue,
  onCancelTask,
  onRetryTask,
  onDeleteTask,
  onRenameArtifact,
  onDeleteArtifact,
}) => {
  const [inputText, setInputText] = useState('');
  const [attachedImage, setAttachedImage] = useState<ChatImage | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [reportOpenId, setReportOpenId] = useState<string | null>(null);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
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

  const buildReportHref = (message: Message) => {
    const subject = encodeURIComponent('Report: Anthony Asi AI response');
    const body = encodeURIComponent(
      `I'd like to report an AI-generated response in Anthony Asi.\n\nMessage ID: ${message.id}\nTime: ${new Date(message.timestamp).toISOString()}\n\nResponse excerpt:\n"""${message.content.slice(0, 800)}"""\n\nReason (optional):\n`
    );
    return `mailto:willow.rain.llc@gmail.com?subject=${subject}&body=${body}`;
  };

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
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
        setModelMenuOpen(false);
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
  const modelShort = MODEL_SHORT[settings.model] || 'Asi';

  const greetSub =
    dayPart(now) === 'morning'
      ? 'What would you like to do this morning?'
      : dayPart(now) === 'afternoon'
        ? 'What would you like to do this afternoon?'
        : dayPart(now) === 'evening'
          ? 'What would you like to do tonight?'
          : 'What would you like to do?';

  const suggestionCards: { label: string; action: () => void }[] = [
    {
      label: 'Weather in Saint Charles, looked up live',
      action: () => void onSendMessage("What's the weather like in Saint Charles"),
    },
    {
      label: 'Draft a follow-up note in my voice',
      action: () => {
        setInputText('Draft a polite follow-up note for a customer: ');
        textareaRef.current?.focus();
      },
    },
    {
      label: 'Plan tomorrow from my Jobs',
      action: () => onOpenView('jobs'),
    },
    {
      label: 'Make an image of the Ash Vale',
      action: () => onOpenView('image'),
    },
  ];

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
          <p className="text-xs text-[#94A3B8]">Anthony Asi will inspect and discuss this image with you.</p>
        </div>
      )}

      {/* Top bar — Model pill + Pro toggle + honest meter, ONE row */}
      <div className="relative shrink-0 z-20">
        <TopBar
          onOpenSidebar={onOpenSidebar}
          modelShort={modelShort}
          usageUsed={usageUsed}
          isPro={settings.model === 'gemini-2.5-pro'}
          onTogglePro={() =>
            onChangeModel(settings.model === 'gemini-2.5-pro' ? 'gemini-2.5-flash' : 'gemini-2.5-pro')
          }
          initial={firstName ? firstName.charAt(0).toUpperCase() : 'G'}
          onAvatarClick={onOpenSettings}
          onModelClick={() => {
            setModelMenuOpen((v) => !v);
            setAttachMenuOpen(false);
            setMoreMenuOpen(false);
          }}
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
        {modelMenuOpen && (
          <div className="absolute left-3 top-[64px] w-72 matte-card rounded-2xl p-1.5 z-30 animate-fadeIn" data-testid="model-menu">
            {AVAILABLE_MODELS.map((m) => {
              const selected = settings.model === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => {
                    onChangeModel(m.id);
                    setModelMenuOpen(false);
                  }}
                  data-testid={`model-option-${m.id}`}
                  className={`w-full text-left px-3 py-2.5 rounded-xl transition-colors cursor-pointer ${
                    selected ? 'bg-[#2563EB]/12' : 'hover:bg-white/5'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span className="text-sm font-bold text-[#F8FAFC]">{MODEL_SHORT[m.id] || m.name}</span>
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold bg-[#2563EB]/20 text-[#93C5FD] border border-[#2563EB]/35">
                      {m.tag}
                    </span>
                    {selected ? (
                      <Check size={14} className="text-[#93C5FD] ml-auto" />
                    ) : m.id === PRO_MODEL_ID && !isProSubscriber ? (
                      <span className="flex items-center gap-1 text-[10px] font-bold text-[#93C5FD] ml-auto">
                        <Lock size={11} /> PRO PLAN
                      </span>
                    ) : null}
                  </span>
                  <span className="block text-[11px] text-[#94A3B8] mt-0.5 leading-snug">
                    {m.name} — {m.description}
                  </span>
                </button>
              );
            })}
            <p className="px-3 py-2 text-[11px] leading-relaxed text-[#64748B] border-t border-white/10 mt-1" data-testid="model-menu-note">
              Same assistant in every row — Deep reasons longer, Lite answers fastest. Every reply counts 1 toward your weekly meter; weather and live lookups are included, not extra.
            </p>
          </div>
        )}
      </div>

      {/* Messages / Home */}
      <div className="flex-1 overflow-y-auto z-10 relative" ref={scrollRegionRef} onScroll={handleScrollRegion}>
        {isHome ? (
          <div className="relative min-h-full">
            <div className="home-backdrop" aria-hidden="true" />
            {/* Hero — volcano art, time-aware greeting, glass ovals */}
            <section className="relative text-center px-5 pt-[26px] pb-[104px] overflow-hidden">
              <VolcanoArt className="absolute left-0 right-0 bottom-0 w-full h-[230px]" />
              <div className="relative z-[2]">
                <p className="text-[11.5px] tracking-[0.16em] uppercase text-[#93C5FD] font-extrabold">
                  {greeting.replace('Good ', '')} in the Vale
                </p>
                <h1
                  className="text-[42px] sm:text-[54px] leading-[1.05] font-extrabold text-white mt-2.5 tracking-[-0.02em]"
                  style={{ textShadow: '0 6px 30px rgba(0,0,0,.8)' }}
                  data-testid="greeting"
                >
                  {greeting}
                  {firstName ? `, ${firstName}` : ''}
                </h1>
                <p className="text-[#C9CDD6] text-[15.5px] mt-2" style={{ textShadow: '0 2px 12px rgba(0,0,0,.9)' }}>
                  {greetSub}
                </p>
                <div className="flex gap-3 justify-center mt-6">
                  {[
                    { cap: 'Chat', glyph: '▦', label: 'Start a chat', action: () => textareaRef.current?.focus(), testid: 'oval-chat' },
                    { cap: 'Write', glyph: '☰', label: 'Write something', action: () => { setInputText('Write '); textareaRef.current?.focus(); }, testid: 'oval-write' },
                    { cap: 'Image', glyph: '▦', label: 'Make an image', action: () => onOpenView('image'), testid: 'oval-image' },
                    { cap: 'Voice', glyph: '◎', label: 'Talk by voice', action: openVoiceMode, testid: 'oval-voice' },
                  ].map((o) => (
                    <div key={o.cap} className="flex flex-col items-center gap-1.5">
                      <button
                        onClick={o.action}
                        aria-label={o.label}
                        data-testid={o.testid}
                        className="glass-chrome w-[64px] h-[44px] sm:w-[74px] sm:h-[50px] rounded-full grid place-items-center text-[17px] text-white cursor-pointer shadow-[0_14px_34px_rgba(0,0,0,0.45)]"
                      >
                        {o.glyph}
                      </button>
                      <span className="text-[9.5px] tracking-[0.08em] uppercase text-[#94A3B8]">{o.cap}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div
                className="absolute left-0 right-0 bottom-0 h-[96px] z-[1] pointer-events-none"
                style={{ background: 'linear-gradient(180deg, rgba(10,12,16,0), rgba(10,12,16,.88))' }}
                aria-hidden="true"
              />
            </section>

            <div className="relative max-w-[700px] mx-auto px-5 pb-10 -mt-[72px] z-[5]">
              {/* Suggestion cards — glass, 2×2 */}
              <section className="grid grid-cols-2 gap-2.5" aria-label="Suggested tasks">
                {suggestionCards.map((card, i) => (
                  <button
                    key={i}
                    onClick={card.action}
                    className="glass-chrome text-left rounded-[20px] px-3.5 py-3.5 text-[13.5px] leading-snug flex gap-2 items-start min-h-[58px] text-[#F8FAFC] hover:border-[rgba(59,130,246,.45)] transition-colors cursor-pointer"
                  >
                    <span className="text-[#93C5FD] mt-0.5 shrink-0">✦</span>
                    <span>{card.label}</span>
                  </button>
                ))}
              </section>

              {/* CREATE BEYOND moodboard card (the mockup's hero card) —
                  Download/Expand act on the real spec artifact. */}
              <div className="moodboard-outer-glow mt-4 select-none" data-testid="moodboard-card">
                <div className="p-3 bg-gradient-to-br from-royal-600/50 via-royal-500/30 to-cyan-500/40 relative">
                  <div className="rounded-xl bg-[#04060e] border border-royal-400/30 p-3.5 shadow-2xl relative overflow-hidden">
                    <div className="absolute -top-10 -left-10 w-36 h-36 bg-royal-600/30 rounded-full blur-2xl pointer-events-none" />
                    <div className="flex items-center justify-between pb-3 border-b border-white/5 text-[9px] text-slate-400">
                      <div className="flex items-center gap-1.5 font-bold text-white text-[10px]">
                        <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-tr from-royal-500 to-cyan-400 inline-block" />
                        <span>Agency</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-royal-600 text-white font-semibold text-[8px] shadow-[0_0_10px_#2563eb]">Get Started</span>
                    </div>
                    <div className="grid grid-cols-12 gap-2.5 pt-3 items-center">
                      <div className="col-span-7 space-y-2">
                        <h3 className="text-lg sm:text-xl font-black tracking-tight text-white leading-[1.05]">
                          CREATE<br />BEYOND
                        </h3>
                        <p className="text-[8px] text-slate-400 leading-relaxed">
                          Next-generation digital experiences crafted in deep obsidian &amp; royal neon architecture.
                        </p>
                        <div className="flex items-center gap-1.5 pt-1">
                          <button
                            onClick={() => onQuickAction(QUICK_ACTIONS[0])}
                            className="px-2.5 py-1 rounded-full bg-gradient-to-r from-royal-600 to-royal-400 text-[8px] font-bold text-white shadow-[0_0_10px_#3b82f6] cursor-pointer min-h-[24px]"
                          >
                            Explore Work
                          </button>
                          <button
                            onClick={() => onExpandArtifact(agencySpecArtifact())}
                            className="px-2.5 py-1 rounded-full bg-cyan-400/90 text-obsidian-950 text-[8px] font-extrabold shadow-[0_0_10px_#22d3ee] cursor-pointer min-h-[24px]"
                          >
                            Live Demo
                          </button>
                        </div>
                      </div>
                      <div className="col-span-5 grid grid-cols-2 gap-1.5">
                        <div className="p-1.5 rounded-lg bg-obsidian-800/90 border border-royal-500/30 flex flex-col justify-between h-14">
                          <span className="text-[7px] text-slate-400">Velocity</span>
                          <svg className="w-full h-6 stroke-royal-400 fill-none" viewBox="0 0 60 24">
                            <path d="M2 20 Q 15 6, 28 14 T 58 4" strokeWidth="2.5" strokeLinecap="round" />
                          </svg>
                        </div>
                        <div className="p-1.5 rounded-lg bg-obsidian-800/90 border border-royal-500/30 flex flex-col justify-between h-14">
                          <span className="text-[7px] text-slate-400">Metrics</span>
                          <div className="flex items-end gap-1 h-7 pt-1">
                            <div className="w-1.5 h-3 bg-royal-600 rounded-t" />
                            <div className="w-1.5 h-5 bg-royal-400 rounded-t" />
                            <div className="w-1.5 h-4 bg-cyan-400 rounded-t" />
                            <div className="w-1.5 h-6 bg-royal-300 rounded-t" />
                          </div>
                        </div>
                        <div className="col-span-2 p-1.5 rounded-lg bg-obsidian-800/90 border border-royal-500/30 flex items-center justify-between">
                          <div>
                            <div className="text-[7px] text-slate-300 font-semibold">Interactive UI</div>
                            <div className="text-[6px] text-royal-400">+98.4% Engagement</div>
                          </div>
                          <span className="px-1.5 py-0.5 rounded bg-royal-600 text-[7px] text-white font-bold">PRO</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="px-3 py-2 bg-obsidian-900/95 border-t border-royal-500/25 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <ImageIcon size={14} className="text-slate-400 shrink-0" />
                    <span className="text-[11px] text-slate-300 truncate font-medium">creative-agency-moodboard.png</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => downloadArtifact(agencySpecArtifact())}
                      data-testid="moodboard-download"
                      className="px-2.5 py-1 rounded-lg bg-obsidian-800 hover:bg-royal-900/50 border border-white/10 hover:border-royal-400/50 text-[10px] font-medium text-slate-200 flex items-center gap-1 transition cursor-pointer min-h-[28px]"
                    >
                      <Download size={12} className="text-royal-400" />
                      <span>Download</span>
                    </button>
                    <button
                      onClick={() => onExpandArtifact(agencySpecArtifact())}
                      data-testid="moodboard-expand"
                      className="px-2.5 py-1 rounded-lg bg-obsidian-800 hover:bg-royal-900/50 border border-white/10 hover:border-royal-400/50 text-[10px] font-medium text-slate-200 flex items-center gap-1 transition cursor-pointer min-h-[28px]"
                    >
                      <Expand size={12} className="text-royal-400" />
                      <span>Expand</span>
                    </button>
                  </div>
                </div>
              </div>

              <p className="text-[12.5px] text-[#64748B] leading-relaxed mt-5 text-center">
                Your memory is visible and yours — nothing is remembered in secret.{' '}
                <button onClick={onOpenMemory} className="text-[#93C5FD] underline underline-offset-2 cursor-pointer">
                  View Memory
                </button>{' '}
                · Deep answers count toward the weekly meter shown up top.
              </p>
            </div>
          </div>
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
                  <div className="flex items-center gap-2 mb-3">
                    <AntMark size={26} />
                    <span className="font-bold text-sm text-white">Anthony Asi</span>
                    <span className="text-[11px] text-[#93C5FD] border border-[rgba(59,130,246,.45)] bg-[#2563EB]/[0.14] px-2 py-[3px] rounded-full font-bold">
                      {modelShort}
                    </span>
                    <span className="text-[11px] text-[#64748B]">
                      {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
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

                  <div className="[overflow-wrap:anywhere]">
                    {displayBody ? (
                      <MarkdownRenderer content={displayBody} sources={sources} />
                    ) : message.isStreaming ? (
                      <span className="block" data-testid="boot-skeleton">
                        <span className="flex items-center gap-2 text-[#94A3B8] text-sm mb-2.5">
                          <span className="boot-mark inline-block w-2.5 h-2.5 rounded-full bg-royal-500" />
                          Anthony Asi is working…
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

                  {/* REAL artifact cards produced by this reply / its task */}
                  {artifacts
                    .filter((a) => a.messageId === message.id)
                    .map((a) => (
                      <ArtifactCard key={a.id} artifact={a} onExpand={onExpandArtifact} onRenameArtifact={onRenameArtifact} onDeleteArtifact={onDeleteArtifact} />
                    ))}

                  {/* Mockup prompt chips under the latest reply — each assigns real work */}
                  {isLast && !message.isStreaming && message.content && (
                    <div className="pt-3 flex flex-wrap gap-2" data-testid="message-chips">
                      {QUICK_ACTIONS.slice(0, 3).map((a) => (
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

                  {!message.isStreaming && message.content && (
                    <div className="mt-3 flex items-center gap-1 text-xs text-[#94A3B8]">
                      <button
                        onClick={() => speakText(displayBody || message.content, message.id)}
                        className={`flex items-center gap-1.5 px-2 py-1 rounded-md transition-colors cursor-pointer text-[11px] ${
                          isSpeakingThis
                            ? 'bg-[#2563EB]/25 text-[#93C5FD] border border-[#2563EB]/40 font-medium'
                            : 'hover:bg-white/5 hover:text-[#F8FAFC]'
                        }`}
                        title={isSpeakingThis ? 'Stop voice' : 'Listen'}
                      >
                        {isLoadingAudio && isSpeakingThis ? (
                          <Loader2 size={12} className="animate-spin text-[#93C5FD]" />
                        ) : isSpeakingThis ? (
                          <VolumeX size={12} className="text-[#93C5FD]" />
                        ) : (
                          <Volume2 size={12} />
                        )}
                        <span>{isSpeakingThis ? 'Stop Audio' : 'Listen'}</span>
                      </button>

                      <button
                        onClick={() => handleCopyMessage(displayBody || message.content, message.id)}
                        className="flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-white/5 hover:text-[#F8FAFC] transition-colors cursor-pointer text-[11px]"
                        title="Copy reply text"
                      >
                        {copiedId === message.id ? (
                          <>
                            <Check size={12} className="text-emerald-400" />
                            <span className="text-emerald-400 font-medium">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy size={12} />
                            <span>Copy</span>
                          </>
                        )}
                      </button>

                      {onRegenerate && (
                        <button
                          onClick={() => onRegenerate(message.id)}
                          data-testid="message-regenerate"
                          className="flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-white/5 hover:text-[#F8FAFC] transition-colors cursor-pointer text-[11px]"
                          title="Regenerate this reply (replaces it)"
                        >
                          <RotateCcw size={12} />
                          <span>Regenerate</span>
                        </button>
                      )}

                      {isLast && onContinue && !message.error && (
                        <button
                          onClick={() => onContinue()}
                          data-testid="message-continue"
                          className="flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-white/5 hover:text-[#F8FAFC] transition-colors cursor-pointer text-[11px]"
                          title="Continue this answer"
                        >
                          <Play size={12} />
                          <span>Continue</span>
                        </button>
                      )}

                      <button
                        onClick={() => setReportOpenId(reportOpenId === message.id ? null : message.id)}
                        className={`flex items-center gap-1.5 px-2 py-1 rounded-md transition-colors cursor-pointer text-[11px] ${
                          reportOpenId === message.id
                            ? 'bg-[#2563EB]/20 text-[#93C5FD] border border-[#2563EB]/35 font-medium'
                            : 'hover:bg-white/5 hover:text-[#F8FAFC]'
                        }`}
                        title="Report this AI response"
                      >
                        <Flag size={12} />
                        <span>Report</span>
                      </button>
                    </div>
                  )}

                  {reportOpenId === message.id && (
                    <div className="mt-2 p-2.5 rounded-xl bg-[#2563EB]/10 border border-[#2563EB]/30 text-[11px] text-[#F8FAFC]/90 animate-fadeIn max-w-md">
                      <p className="mb-2 leading-relaxed">
                        Report this AI-generated response? It opens your email app addressed to
                        Willow Rain Company with the response attached for review.
                      </p>
                      <div className="flex items-center gap-2">
                        <a
                          href={buildReportHref(message)}
                          onClick={() => setReportOpenId(null)}
                          className="px-2.5 py-1 rounded-md bg-[#2563EB]/25 border border-[#2563EB]/45 text-[#93C5FD] font-semibold hover:bg-[#2563EB]/40 transition-colors"
                        >
                          Email report
                        </a>
                        <button
                          onClick={() => setReportOpenId(null)}
                          className="px-2.5 py-1 rounded-md hover:bg-white/5 text-[#94A3B8] transition-colors cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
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

      {/* Save-progress prompt (guest conversion, after the first answer) */}
      {showSavePrompt && (
        <div className="px-3 sm:px-4 pb-2 z-20" data-testid="save-prompt">
          <div className="max-w-[720px] mx-auto matte-card rounded-2xl px-4 py-3 flex items-center gap-3 flex-wrap">
            <p className="text-[13px] text-[#F8FAFC] flex-1 min-w-[200px]">
              Want to keep this conversation? Create a free account and it moves with you.
            </p>
            <button
              onClick={onSavePrompt}
              className="px-3.5 py-1.5 rounded-full bg-[#2563EB] hover:bg-[#3B82F6] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              Save my work
            </button>
            <button onClick={onDismissSavePrompt} className="text-xs text-[#94A3B8] hover:text-white cursor-pointer">
              Not now
            </button>
          </div>
        </div>
      )}

      {/* Mobile Active Task & Resources card (mockup in-chat card) */}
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

      <MobileTaskCard
        tasks={tasks}
        artifacts={artifacts}
        onQuickAction={onQuickAction}
        onExpandArtifact={onExpandArtifact}
        onOpenConversation={onOpenConversation}
        onCancelTask={onCancelTask}
        onRetryTask={onRetryTask}
        onDeleteTask={onDeleteTask}
        onRenameArtifact={onRenameArtifact}
        onDeleteArtifact={onDeleteArtifact}
      />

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

          {/* Mockup glass composer pill (dark, royal border + glow) */}
          <div
            className="glass-header rounded-full min-h-[57px] flex items-center gap-2.5 pl-[19px] pr-2 py-1.5 border border-royal-500/40 shadow-[0_0_25px_rgba(29,78,216,0.25)]"
          >
            <Search size={16} className="text-royal-300 shrink-0" />
            <textarea
              ref={textareaRef}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              placeholder={isListening ? 'Listening to your voice…' : 'Ask anything…'}
              rows={1}
              aria-label="Message Anthony Asi"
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
                className="w-[34px] h-[34px] grid place-items-center rounded-full text-slate-400 hover:text-white cursor-pointer shrink-0"
                aria-label="Clear"
              >
                <X size={15} />
              </button>
            )}
          </div>

          {/* Controls row — ONE aligned line: + · More · mic · send.
              Everything secondary (Persona, Voice mode, Web Search,
              System prompt) lives in the More panel; Pro lives only in
              the top-bar toggle (paywall-gated) — no duplicate chip. */}
          <div className="flex items-center gap-2 mt-3 flex-nowrap">
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => {
                  setAttachMenuOpen((v) => !v);
                  setModelMenuOpen(false);
                  setMoreMenuOpen(false);
                }}
                className="glass-chrome w-[38px] h-[38px] grid place-items-center rounded-full text-[#F8FAFC] hover:bg-white/10 transition-colors cursor-pointer"
                title="Add — attach an image or read a link"
                aria-label="Add"
                data-testid="attach-button"
              >
                <Plus size={17} />
              </button>
              {attachMenuOpen && (
                <div className="absolute bottom-full left-0 mb-2 w-64 matte-card rounded-2xl p-1.5 z-30 animate-fadeIn">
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
            </div>

            {/* More — the single overflow for every secondary control */}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => {
                  setMoreMenuOpen((v) => !v);
                  setAttachMenuOpen(false);
                  setModelMenuOpen(false);
                }}
                className="glass-chrome w-[38px] h-[38px] grid place-items-center rounded-full text-[#F8FAFC] hover:bg-white/10 transition-colors cursor-pointer"
                title="More — persona, voice mode, web search, system prompt"
                aria-label="More actions"
                aria-haspopup="menu"
                aria-expanded={moreMenuOpen}
                data-testid="more-button"
              >
                <Ellipsis size={17} />
              </button>
              {moreMenuOpen && (
                <div
                  className="absolute bottom-full left-0 mb-2 w-64 matte-card rounded-2xl p-1.5 z-30 animate-fadeIn"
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
                    Pro lives in the top bar — the toggle beside your meter. Flip it there and
                    Asi Deep turns on with a Pro plan.
                  </p>
                </div>
              )}
            </div>

            <span className="flex-1" />

            <button
              type="button"
              onClick={toggleListening}
              className={`w-[38px] h-[38px] grid place-items-center rounded-full transition-all cursor-pointer shrink-0 ${
                isListening
                  ? 'bg-[#2563EB]/25 text-[#93C5FD] border border-[#2563EB]/50 animate-pulse'
                  : 'text-[#F8FAFC] hover:bg-white/10'
              }`}
              title={isListening ? 'Stop recording' : 'Dictate'}
              aria-label="Microphone"
              data-testid="mic-button"
            >
              {isListening ? <MicOff size={17} /> : <Mic size={17} />}
            </button>

            <button
              type="button"
              onClick={handleSend}
              className="royal-send-btn w-[47px] h-[47px] grid place-items-center rounded-full text-white cursor-pointer shrink-0"
              title={isStreaming ? 'Stop generating' : 'Send'}
              aria-label={isStreaming ? 'Stop generating' : 'Send message'}
              data-testid="send-button"
            >
              {isStreaming ? <Square size={16} fill="currentColor" /> : <ArrowUp size={19} />}
            </button>

          </div>

          {/* Hint line — full width UNDER the toolbar row (it used to ride
              the row's flex-wrap; with the single-row toolbar it gets its
              own line again). */}
          <div className="text-[11px] text-[#64748B] mt-2" data-testid="web-hint">
            {webHint}
            <span className="hidden sm:inline"> · {modelShort} counts toward your weekly meter · Answers stream in live</span>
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
