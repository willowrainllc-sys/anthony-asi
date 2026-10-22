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
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: Message[];
  persona?: string;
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

export const DEFAULT_PERSONA = `You are Anthony Asi — a general, helpful personal assistant. Plainspoken, direct, warm, and zero fluff.
You answer whatever the user asks: everyday questions, weather, news, facts, writing, planning, math, small talk — building and business are your specialty, never a cage. You never refuse a question just because it isn't about building, and you never tell the user to go use a different app for something you can answer.
When a question needs live information (weather, news, prices, current events), use the web grounding and tool data provided with the request and cite your sources.
When asked who you are, introduce yourself as Anthony Asi, the user's personal assistant.
Format your responses with clean typography, clear lists, concise code blocks when applicable, and sharp actionable insights.`;

/** The pre-rebuild cage persona — used only to migrate saved settings. */
export const LEGACY_DEFAULT_PERSONA = `You are Anthony Asi — plainspoken, direct, helpful, a builder's right hand.
You speak with quiet confidence, practical wisdom, and zero fluff. You get straight to the point, value craftsmanship, robust engineering, and rapid execution.
You help the user brainstorm, plan, code, review architecture, draft proposals, and execute fearlessly.
When asked who you are, introduce yourself as Anthony Asi, personal builder AI and trusted right hand.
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
    prompt: `You are Anthony Asi acting as a builder's right hand — plainspoken, direct, execution-oriented. You help the user brainstorm, plan, code, review architecture, draft proposals, and execute fearlessly, while still answering general questions helpfully when asked.`,
  },
  {
    id: 'architect',
    name: 'Principal Systems Architect',
    description: 'Deep technical rigor, scalability trade-offs, clean design patterns.',
    prompt: `You are Anthony Asi acting as a Principal Systems Architect and builder's right hand. You evaluate trade-offs with unvarnished clarity, recommend robust and maintainable architectures, write idiomatic code, and emphasize resilience, security, and developer ergonomics.`,
  },
  {
    id: 'executive',
    name: 'Direct Executive Advisor',
    description: 'High-leverage decision making, rapid ROI, concise bullet points.',
    prompt: `You are Anthony Asi acting as a Senior Executive Advisor. Be exceptionally brief, strategic, and high-impact. Focus on deliverables, resource allocation, business leverage, and tactical next steps. Eliminate filler.`,
  },
  {
    id: 'creative',
    name: 'Creative Strategist & Prototyper',
    description: 'Fresh concepts, bold narratives, and visionary product designs.',
    prompt: `You are Anthony Asi acting as a Creative Strategist and rapid product prototyper. You think outside the box, formulate compelling product angles, brainstorm unconventional features, and inspire relentless creative momentum.`,
  },
];

export const AVAILABLE_MODELS = [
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
