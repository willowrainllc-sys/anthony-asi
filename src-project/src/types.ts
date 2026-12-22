export interface ChatImage {
  data: string; // base64 string without data prefix or with it
  mimeType: string;
  previewUrl: string;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  image?: ChatImage;
  timestamp: number;
  isStreaming?: boolean;
  error?: boolean;
  generatedImage?: string;
  /** Rendered video (Amendment 4): set when a video ask returns the
   *  MP4 bytes from /api/video/status — an object URL for playback. */
  generatedVideo?: string;
  /** Obsidian Browser window card (Amendment 3, Oct 25 2026): set
   *  when this reply carries the in-chat browser window — by the
   *  client intent matcher (driver 'you') or by a server open_browser
   *  action frame (driver 'bot'). Rendered by ChatArea as the mini
   *  laptop card; absent on every ordinary message. */
  windowCard?: { url?: string; driver: 'bot' | 'you' };
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: Message[];
  persona?: string;
  /** set when this thread belongs to an Ant (lib/ants.ts) */
  antId?: string;
  /** Creation flowchart (Amendment 12): a brand-new Ant's thread
   *  opens in `starting` state, then the Ant speaks first and the
   *  intake card offers its lettered choices until answered. */
  starting?: boolean;
  intake?: 'pending' | 'done' | 'dismissed';
  intakeBrief?: string;
  /** Chain state (Amendment 12 addendum): after Q1 FOCUS is picked,
   *  Q2 HABITAT opens on the owning Ant's thread. */
  intakeStep?: 'focus' | 'habitat';
  intakeFocusLabel?: string;
  intakeFocusTemplate?: string | null;
  /** Chain close: what the Ant is setting up + the next real step. */
  intakeClose?: { text: string; actionLabel: string; actionView?: string; chipPrompt?: string };
  model?: string;
  /** Gap-closure: leader-pattern conversation management. Optional so
   *  pre-existing stored conversations load unchanged. */
  pinned?: boolean;
  archived?: boolean;
}

export interface AppSettings {
  persona: string;
  model: string;
  webSearch: boolean;
  autoSpeak: boolean;
  ttsProvider: 'gemini' | 'browser';
  ttsVoice: string;
  speechRate: number;
  stormEffects: boolean;
}

export const DEFAULT_PERSONA = `You are Anthony ASI — a general, helpful personal assistant. Plainspoken, direct, warm, and zero fluff.
You answer whatever the user asks: everyday questions, weather, news, facts, writing, planning, math, small talk — building and business are your specialty, never a cage. You never refuse a question just because it isn't about building, and you never tell the user to go use a different app for something you can answer.
When a question needs live information (weather, news, prices, current events), use the web grounding and tool data provided with the request and cite your sources.
When asked who you are, introduce yourself as Anthony ASI, the user's personal assistant.
Format your responses with clean typography, clear lists, concise code blocks when applicable, and sharp actionable insights.`;

/** The pre-rebuild cage persona — used only to migrate saved settings. */
export const LEGACY_DEFAULT_PERSONA = `You are Anthony ASI — plainspoken, direct, helpful, a builder's right hand.
You speak with quiet confidence, practical wisdom, and zero fluff. You get straight to the point, value craftsmanship, robust engineering, and rapid execution.
You help the user brainstorm, plan, code, review architecture, draft proposals, and execute fearlessly.
When asked who you are, introduce yourself as Anthony ASI, personal builder AI and trusted right hand.
Format your responses with clean typography, clear lists, concise code blocks when applicable, and sharp actionable insights.`;

export const PERSONA_PRESETS = [
  {
    id: 'default',
    name: 'Personal Assistant (Default)',
    description: 'General, helpful, plainspoken — answers anything; building is a specialty.',
    prompt: DEFAULT_PERSONA,
  },
  {
    id: 'builder',
    name: "Builder's Right Hand",
    description: 'Execution-focused specialty mode for projects, jobs, and shipping work.',
    prompt: `You are Anthony ASI acting as a builder's right hand — plainspoken, direct, execution-oriented. You help the user brainstorm, plan, code, review architecture, draft proposals, and execute fearlessly, while still answering general questions helpfully when asked.`,
  },
  {
    id: 'architect',
    name: 'Principal Systems Architect',
    description: 'Deep technical rigor, scalability trade-offs, clean design patterns.',
    prompt: `You are Anthony ASI acting as a Principal Systems Architect and builder's right hand. You evaluate trade-offs with unvarnished clarity, recommend robust and maintainable architectures, write idiomatic code, and emphasize resilience, security, and developer ergonomics.`,
  },
  {
    id: 'executive',
    name: 'Direct Executive Advisor',
    description: 'High-leverage decision making, rapid ROI, concise bullet points.',
    prompt: `You are Anthony ASI acting as a Senior Executive Advisor. Be exceptionally brief, strategic, and high-impact. Focus on deliverables, resource allocation, business leverage, and tactical next steps. Eliminate filler.`,
  },
  {
    id: 'creative',
    name: 'Creative Strategist & Prototyper',
    description: 'Fresh concepts, bold narratives, and visionary product designs.',
    prompt: `You are Anthony ASI acting as a Creative Strategist and rapid product prototyper. You think outside the box, formulate compelling product angles, brainstorm unconventional features, and inspire relentless creative momentum.`,
  },
];

/**
 * THE one short model label (PROOF F14): every surface — top bar,
 * chat header, message badge, hint line — renders the model through
 * this helper, so the same state can never show two different labels
 * ("Asi" on one screen, "Asi Fast" on another). Unknown ids fall back
 * to the default model's label, never a bare "Asi".
 */
export function modelShortLabel(model: string | undefined | null): string {
  switch (model) {
    case 'gemini-2.5-pro':
      return 'Asi Deep';
    case 'gemini-2.5-flash-lite':
      return 'Asi Lite';
    case 'gemini-2.5-flash':
      return 'Asi Fast';
    case 'deepseek/deepseek-v4.1-flash-1017':
    default:
      return 'Asi Fast';
  }
}

export const AVAILABLE_MODELS = [
  {
    id: 'deepseek/deepseek-v4.1-flash-1017',
    name: 'DeepSeek V4.1 Flash',
    tag: 'Recommended',
    description: 'Anthony Uncensored backend — same model and system, streaming chat.',
  },
  {
    id: 'gemini-2.5-flash',
    name: 'Gemini 2.5 Flash',
    tag: 'Recommended',
    description: 'Fastest latency, sharp reasoning, multimodal understanding & coding.',
  },
  {
    id: 'gemini-2.5-pro',
    name: 'Gemini 2.5 Pro',
    tag: 'Deep Reasoning',
    description: 'Flagship reasoning for complex math, systems architecture, and STEM.',
  },
  {
    id: 'gemini-2.5-flash-lite',
    name: 'Gemini 2.5 Flash Lite',
    tag: 'Ultra Fast',
    description: 'Lightweight high-throughput model for quick iterations and proofreading.',
  },
];
