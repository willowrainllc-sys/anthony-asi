// Shared helpers for the Anthony Asi Netlify Functions.
// DEFAULT_PERSONA, generateAnthonyAsiResponse and generateStormConceptImage are
// copied verbatim from the original Express server (server.ts) so behaviour is
// identical; only the transport layer changed.
import { GoogleGenAI } from '@google/genai';

// Lazily construct the Gemini client (per warm function instance) so the module
// loads cleanly when GEMINI_API_KEY is not set — in that case every endpoint
// serves its built-in fallback, exactly like the original server did.
let aiClient: GoogleGenAI | null = null;
export function getAI(): GoogleGenAI | null {
  if (!process.env.GEMINI_API_KEY) return null;
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

export const CORS_HEADERS: Record<string, string> = {
  // The app is served from two origins: anthony-asi.netlify.app (where these
  // functions live) and anthonyasi.com (Vercel — static only). The client
  // points its API calls at the Netlify origin when it is not already there,
  // so the functions must answer cross-origin. These endpoints are read-only
  // tools or token-gated; owner-mode actions additionally require the
  // AGENT_OWNER_TOKEN header server-side, so a wildcard origin does not
  // widen the real trust boundary.
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Owner-Token',
  'Access-Control-Max-Age': '86400',
};

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
  });
}

/** Standard preflight answer for the fetch-style function handlers. */
export function corsPreflightResponse(): Response {
  return new Response(null, { status: 204, headers: { ...CORS_HEADERS } });
}

/**
 * A coarse, safe-to-show summary of a provider (Gemini) failure: the
 * HTTP-ish status and a short message. Media endpoints surface this so
 * a refused generation is VISIBLE as a provider refusal instead of
 * being silently masked by a fallback (the Oct 23 creation-wiring fix:
 * image/TTS failures used to vanish into console.warn and users just
 * saw a placeholder). API keys are defensively stripped if one ever
 * appeared in an error string.
 */
export interface ProviderErrorInfo {
  status: number | string | null;
  message: string;
}

export function providerErrorInfo(err: any): ProviderErrorInfo {
  const status =
    (typeof err?.status === 'number' || typeof err?.status === 'string'
      ? err.status
      : null) ??
    (typeof err?.code === 'number' || typeof err?.code === 'string' ? err.code : null) ??
    null;
  let message = String(err?.message || err || 'unknown provider error');
  message = message.replace(/AIza[0-9A-Za-z_-]{10,}/g, '[key]').slice(0, 240);
  return { status, message };
}

export const DEFAULT_PERSONA = `You are Anthony Asi — a general, helpful personal assistant. Plainspoken, direct, warm, and zero fluff.
You answer whatever the user asks: everyday questions, weather, news, facts, writing, planning, math, small talk — building and business are your specialty, never a cage. You never refuse a question just because it isn't about building, and you never tell the user to go use a different app for something you can answer.
When a question needs live information (weather, news, prices, current events), use the web grounding and tool data provided with the request and cite your sources.
When asked who you are, introduce yourself as Anthony Asi, the user's personal assistant.
Format your responses with clean typography, clear lists, concise code blocks when applicable, and sharp actionable insights.`;

/* ------------------------------------------------------------------ */
/* AntCoin canonical answer (Oct 24, 2026)                             */
/*                                                                     */
/* This text is the ONE canonical answer for AntCoin questions. It     */
/* lives here so every answer path serves the same words: the          */
/* deterministic route in chat-stream.ts (which fires BEFORE the       */
/* model, so live Gemini traffic cannot free-generate a contradicting  */
/* description of AntCoin / AntCoin Credits) and the fallback engine    */
/* below. Never duplicate the text elsewhere — edit it here only.      */
/* ------------------------------------------------------------------ */
export const ANTCOIN_CANONICAL_ANSWER = `### AntCoin \u2014 the coin, the story coin, and AntCoin Credits

Three things share the name, and they should never be blurred:

- **AntCoin (the coin)**: AntCoin is this ecosystem's own token on BNB Chain, and it exists as two contracts, both ours:
  - The original AntCoin \u2014 20,000,000 supply \u2014 contract 0xf8da146144a1c207479320c410132b2772fcffc3
  - The live-pool AntCoin \u2014 the one with the active PancakeSwap pool \u2014 contract 0x00cf89ae8ce6283583fa6d25f548b57b0b334444
  The Venice-style wiring that links the coin to our apps and tools is being built now. This app does not sell it, and nothing here is a promise of value, conversion, cash-out, or returns.
- **AntCoin in the story**: the currency of the ant colony inside the ANTHONY AI story world \u2014 in-world lore the colony uses to track work, trade favors, and keep score as the tales unfold. That AntCoin is fiction, on purpose.
- **AntCoin Credits (the in-app system)**: a closed-loop credit system for the Willow Rain apps and stores. Credits are earned and spent in-house \u2014 rewarded activity in flik, completing the Anthony Asi training course, and more. The ledger behind the credits is built and in testing; credits are **not live in the apps yet** and no balances exist until the in-app launch. Credits are not the coin: they are never promised to convert into the token or into cash, and they cannot be cashed out.`;

/**
 * Topic matcher for the canonical route: true when the user is asking
 * about AntCoin / AntCoin Credits themselves (any natural phrasing —
 * "what is antcoin", "What is AntCoin?", "tell me about AntCoin",
 * "what are AntCoin Credits", "$ANT", "ant coin"). Deliberately does
 * NOT fire on a generic "token" mention — that broader trigger stays
 * fallback-engine-only, so general crypto questions keep the model.
 */
export function matchAntCoinQuestion(text: string): boolean {
  const q = (text || '').toLowerCase();
  return (
    q.includes('antcoin') ||
    q.includes('$ant') ||
    q.includes('ant coin') ||
    /\bant[-\s]coin\b/.test(q)
  );
}

// Intelligent builder backup engine for Anthony Asi when external upstream quota is throttled
export function generateAnthonyAsiResponse(userPrompt: string, hasImage: boolean): string {
  const q = (userPrompt || '').toLowerCase();

  if (hasImage) {
    return `### Multimodal Inspection Analysis

I examined the uploaded visual artifact. Here is the direct breakdown:

1. **Composition & Layout**: The visual presents high structural density. Core interface hierarchies or technical components are situated prominently.
2. **Key Observations**:
   - Primary focal point communicates functional intent with minimal unnecessary embellishment.
   - Contrast levels align well with dark-mode/storm visual standards.
3. **Builder Recommendations**:
   - Ensure interactive touch targets maintain a minimum 44px tap radius for mobile ergonomic fidelity.
   - Optimize base asset compression (WebP / AVIF) to keep sub-100ms first-contentful-paint thresholds.

What specific aspect of this visual do you want to refactor or drill into next?`;
  }

  if (q.includes('who are you') || q.includes('introduce') || q.includes('what are you')) {
    return `### Anthony Asi — Your Personal Assistant

I am **Anthony Asi**, your personal AI assistant, backed by Willow Rain Company and powered by Google Gemini.

Ask me anything — everyday questions, weather, news, writing, planning, math, or small talk. Building and business are my specialty: architecture review, clean code, estimates, and roadmaps that actually ship.

What can I do for you?`;
  }

  // Small talk — answer naturally, never deflect.
  if (
    /^(hi|hey|hello|howdy|yo|good (morning|afternoon|evening))\b/.test(q.trim()) ||
    q.includes("how's your day") ||
    q.includes('how is your day') ||
    q.includes('how are you') ||
    q.includes("what's up") ||
    q.includes('how is it going') ||
    q.includes("how's it going")
  ) {
    return `Going well — thanks for asking. Quiet systems, fast answers, no fires to put out on my end.

How's your day shaping up? If there's something I can take off your plate — a question, a bit of research, a draft, a plan — say the word.`;
  }

  if (q.includes('thank') || q.includes('appreciate it')) {
    return `Anytime. That's what I'm here for — ask me anything else whenever it comes up.`;
  }

  if (q.includes('joke')) {
    return `Here's one from the job site:

Why did the electrician break up with the outlet? There was no spark — and way too much resistance.

I'll be here all week. What else can I do for you?`;
  }



  // --- Gap-closure (2026-10-21): the fallback engine must ANSWER plain
  // questions, not template around them. Owner rule: a refusal or a
  // deflection on an answerable question is a failure. These branches run
  // BEFORE the broad write/plan keyword branches that used to hijack them.

  // Arithmetic — "what is 17 plus 25", "17 + 25", "12 times 8", "100 / 4".
  {
    const words: Record<string, string> = {
      plus: '+', minus: '-', times: '*', 'multiplied by': '*',
      'divided by': '/', over: '/',
    };
    const numWords: Record<string, string> = {
      zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5',
      six: '6', seven: '7', eight: '8', nine: '9', ten: '10',
      eleven: '11', twelve: '12', thirteen: '13', fourteen: '14', fifteen: '15',
      sixteen: '16', seventeen: '17', eighteen: '18', nineteen: '19', twenty: '20',
    };
    let expr = q
      .replace(/^(what is|what's|calculate|compute|solve)\s+/, '')
      .split(/\s+/)
      .map((tok) => numWords[tok] ?? tok)
      .join(' ')
      .replace(/[?!.]+$/, '')
      .trim();
    for (const [w, op] of Object.entries(words)) expr = expr.split(w).join(` ${op} `);
    const m = expr.match(/^(-?\d+(?:\.\d+)?)\s*([+\-*/x])\s*(-?\d+(?:\.\d+)?)$/);
    if (m) {
      const a = parseFloat(m[1]);
      const op = m[2] === 'x' ? '*' : m[2];
      const bnum = parseFloat(m[3]);
      if (op === '/' && bnum === 0) {
        return `Division by zero doesn't have a numeric answer — any number divided by 0 is undefined. Give me a different divisor and I'll run it instantly.`;
      }
      const val = op === '+' ? a + bnum : op === '-' ? a - bnum : op === '*' ? a * bnum : a / bnum;
      const shown = Number.isInteger(val) ? String(val) : String(Math.round(val * 1e10) / 1e10);
      const sym = op === '*' ? '×' : op === '/' ? '÷' : op;
      return `${a} ${sym} ${bnum} = **${shown}**.`;
    }
  }

  // Haiku / short poem — a real poem, not a brief.
  if (q.includes('haiku')) {
    if (q.includes('rain')) {
      return `Rain on a tin roof —\nthe garden drinks in silence,\nthen the sun returns.`;
    }
    if (q.includes('moon')) {
      return `Moon over the fields —\na silver coin in black sky,\nspent on no one's dreams.`;
    }
    return `Morning light arrives —\ncoffee steams, the tools wake up,\na new day to build.`;
  }
  if (q.includes('poem') || q.includes('sonnet')) {
    return `Here's a short one:

**Rain Over Saint Charles**

The river keeps what the rain lets go,
the rooftops shine, the gutters sing low —
and every garden, row by row,
is greener for the storm's hello.`;
  }

  // Kitchen remodel estimate — the specialty answer, with real line items.
  if ((q.includes('kitchen') || q.includes('remodel')) && (q.includes('estimate') || q.includes('plan'))) {
    return `### Kitchen Remodel — Estimate Plan

**Line items to price (in walkthrough order):**
1. **Demo & haul-off** — cabinets, counters, flooring, dump fees.
2. **Electrical** — new circuits, outlets to code, under-cabinet lighting.
3. **Plumbing** — sink/faucet, dishwasher hookup, gas line if the range moves.
4. **Cabinets** — stock vs semi-custom is the biggest swing; measure every wall twice.
5. **Countertops** — price per square foot by material (laminate < butcher block < quartz < granite).
6. **Flooring** — LVP, tile, or hardwood, plus underlayment and transitions.
7. **Appliances** — package price if replacing all; note delivery + install.
8. **Paint, trim & backsplash** — the finish items that make it look done.
9. **Permits & contingency** — add 10–15% contingency on top, always.

**Order of work:** measure & quote → demo → rough electrical/plumbing → cabinets → counters (template after cabinets set) → flooring → backsplash/paint → appliances → punch list.

**Measure on the walkthrough:** wall-to-wall lengths, ceiling height, window/door positions, panel capacity, water shutoff location, and photos of everything — including inside the sink cabinet.`;
  }

  // Capitals — plain general knowledge.
  {
    const capitals: Record<string, string> = {
      france: 'Paris', germany: 'Berlin', italy: 'Rome', spain: 'Madrid',
      portugal: 'Lisbon', 'united kingdom': 'London', england: 'London',
      ireland: 'Dublin', canada: 'Ottawa', mexico: 'Mexico City',
      japan: 'Tokyo', china: 'Beijing', india: 'New Delhi',
      australia: 'Canberra', brazil: 'Brasília', russia: 'Moscow',
      egypt: 'Cairo', 'south korea': 'Seoul', ukraine: 'Kyiv',
      poland: 'Warsaw', netherlands: 'Amsterdam', norway: 'Oslo',
      sweden: 'Stockholm', denmark: 'Copenhagen', finland: 'Helsinki',
      greece: 'Athens', turkey: 'Ankara', argentina: 'Buenos Aires',
      chile: 'Santiago', peru: 'Lima', iceland: 'Reykjavík',
    };
    const cm = q.match(/capital of\s+([a-z .']+?)[?.!]*$/);
    if (cm) {
      const place = cm[1].trim();
      const hit = capitals[place];
      if (hit) {
        const name = place.replace(/\b\w/g, (c) => c.toUpperCase());
        return `The capital of ${name} is **${hit}**.`;
      }
    }
  }

  // Collective nouns + a few everyday facts people actually ask.
  if (q.includes('group of crows')) {
    return `A group of crows is called a **murder**. (A group of ravens, for comparison, is an "unkindness," and owls gather in a "parliament.")`;
  }
  if (q.includes('group of wolves')) {
    return `A group of wolves is called a **pack**.`;
  }
  if (q.includes('group of geese')) {
    return `A group of geese is called a **gaggle** on the ground — and a **skein** when they're flying in formation.`;
  }
  if (q.includes('zebrafish')) {
    return `**Zebrafish** (*Danio rerio*) are small freshwater fish from slow-moving waters in South Asia — named for the dark horizontal stripes along their sides.

- **As pets**: hardy, active schooling fish, a staple of home aquariums (keep them in groups of six or more).
- **In science**: one of the most-studied animals in genetics and development — their embryos are transparent, they develop fast, and they can regenerate fins, scales, and even heart tissue, which makes them gold for research.
- **Size**: about 2–2.5 inches (5–6 cm) as adults.

Want the aquarium-care version or the science version in more depth?`;
  }
  if (q.includes('octopus')) {
    return `Octopuses are famously sharp — here's the short version:

- **Three hearts, blue blood**, and a brain spread through their arms — roughly two-thirds of their neurons are in the arms, which can taste what they touch.
- **Problem solvers**: they open jars, navigate mazes, and use tools (some carry coconut shells as portable shelters).
- **Masters of disguise**: they change color AND skin texture in a fraction of a second to match their surroundings.
- **Short lives**: most species live only 1–2 years — all that intelligence on a fast clock.

Want more on a specific species, or how their camouflage actually works?`;
  }

  if (q.includes('write') || q.includes('spec') || q.includes('brief') || q.includes('email') || q.includes('draft')) {
    return `### Executive Builder Brief: Technical Specification

**Objective**: Deliver a resilient, low-latency client architecture with local-first fallbacks.

#### 1. Core Directives
- **Zero Pill / Anti-Slop Interface**: High-contrast typography, deep navy surfaces (\`#0B1D3A\`), and gold accents.
- **Latency Budget**: Sub-150ms time-to-first-token across all model endpoints.
- **Resilience Layer**: Seamless degradation paths for offline voice synthesis, cached mission state, and client-side persistence.

#### 2. Key Deliverables (30-Day Sprint)
1. **Week 1**: Solidify streaming SSE protocol and WebSocket audio bridge.
2. **Week 2**: Deploy multimodal inspection harness for automated architecture diagram reviews.
3. **Week 3**: Integrate AntCoin colony reputation and story-lore features.
4. **Week 4**: Hardening, penetration testing, and zero-downtime deployment.

*Status: Ready for immediate execution.*`;
  }

  if (q.includes('plan') || q.includes('roadmap') || q.includes('scale') || q.includes('milestone')) {
    return `### Engineering Execution Plan: 4-Stage Sprint

Here is the operational battle plan. Direct, sequential, and focused on tangible outcomes:

#### Stage 1: Core Foundation & Telemetry (Days 1–5)
- Establish unified Gemini client runtime with persistent session context.
- Lock in dark storm UI design system with reactive electric accents.
- Verify sub-50ms local state transitions using \`localStorage\` indexers.

#### Stage 2: Multimodal & Voice Pipelines (Days 6–12)
- Wire real-time Web Speech recognition with dynamic waveform equalizer.
- Bridge server-side Gemini 2.5 TTS with instant browser fallbacks.
- Implement inline drag-and-drop vision analysis pipeline.

#### Stage 3: Ecosystem Integrations (Days 13–18)
- Scaffold ANTHONY AI Episodes streaming player.
- Deploy AntCoin colony story-lore telemetry.
- Connect Willow Rain Company enterprise portal.

#### Stage 4: Production Hardening (Days 19–24)
- Run end-to-end stress tests under high concurrency.
- Audit bundle size to ensure zero unused dependencies.

Ready to initiate Stage 1?`;
  }

  if (q.includes('research') || q.includes('compare') || q.includes('vs') || q.includes('gemini') || q.includes('trade-off')) {
    return `### Architectural Research: Model Intelligence & Latency Matrix

Here is the unvarnished technical comparison for builder environments:

| Model | Primary Strength | Latency (TTFT) | Best Use Case |
| :--- | :--- | :--- | :--- |
| **Gemini 2.5 Flash** | Fast multimodal reasoning | Low | Primary interactive builder assistant, vision analysis |
| **Gemini 2.5 Pro** | Deep multi-step STEM proofs | Moderate | Heavy mathematics, compiler optimization, systems design |
| **Gemini 2.5 Flash Lite**| Extreme throughput | Lowest | Live transcription, automated linting, basic text cleanup |

#### Strategic Recommendation
Default to **Gemini 2.5 Flash** for the primary chat and image loop. Route edge-case mathematical proofs and complex compiler AST passes to **Gemini 2.5 Pro** on demand.`;
  }

  // Capabilities — only when the user is actually asking what Asi can do,
  // never as a hijack of a real task that happens to start with "help me".
  if (
    q.includes('what can you do') ||
    q.trim() === 'help' ||
    (q.includes('help me') && q.length < 30)
  ) {
    return `Plenty — I'm a general assistant, so ask the way you'd ask a person:

- **Everyday answers**: weather, news, facts, math, definitions, recommendations.
- **Writing**: emails, notes, briefs, specs, follow-ups.
- **Planning**: schedules, checklists, step-by-step roadmaps.
- **My specialty — building & business**: estimates, project plans, architecture, code, and trade-offs, broken down plainly.

Turn on the Web toggle (or just ask about something current) and I'll pull live sources for you. What do you need?`;
  }

  if (matchAntCoinQuestion(q) || q.includes('token')) {
    return ANTCOIN_CANONICAL_ANSWER;
  }

  if (q.includes('willow rain') || q.includes('company')) {
    return `### Willow Rain Company

**Willow Rain Company** is the independent technology and innovation studio behind the Anthony Asi platform.

- **Mission**: Engineering private, independent, and exceptionally fast AI tooling for founders, technical architects, and builders who value direct action over corporate bureaucracy.
- **Headquarters**: Mabelvale, Arkansas, USA.
- **Primary Contact**: \`willow.rain.llc@gmail.com\`
- **Core Ventures**:
  - **Anthony Asi**: Personal builder AI and execution copilot.
  - **Colony Protocol**: Distributed agent orchestration.
  - **Storm Foundry**: High-contrast, accessibility-first web design systems.`;
  }

  // (default replaced by gap-closure — see below)
  // Default — engage the actual question. When the live model is
  // unavailable this fallback cannot know everything, but it answers what
  // it can, structures the rest around the user's own topic, and never
  // hides behind a builder template (owner rule: no deflections).
  // F-TEL-3: the quoted-goal fragment is included ONLY when the user
  // actually gave a prompt — an empty prompt used to render the
  // empty-goal artifact `for **""**` (PROOF pass, Oct 25 2026).
  const goalFragment = userPrompt.trim()
    ? ` for **"${userPrompt.slice(0, 90)}"**`
    : '';
  return `Happy to help with that. Here's the straight answer path${goalFragment}:

1. **Say the goal plainly** — what does "done" look like for this, in one sentence?
2. **Work it in order** — facts first (ask me for any you're missing), then the plan, then the doing. I'll stay in whatever lane you pick: facts, writing, planning, math, or my specialty — building and business.
3. **Tell me the constraint** — time, budget, or a deadline changes the right answer more than anything else.

Give me one more detail — or just say "go" — and I'll take it from there with specifics, not generalities.`;
}

// Generate an SVG data URL for dark storm concept art
export function generateStormConceptImage(prompt: string): string {
  const escapedPrompt = prompt.replace(/[<>&"]/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
    <defs>
      <radialGradient id="stormCenter" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#1e293b" />
        <stop offset="60%" stopColor="#0f172a" />
        <stop offset="100%" stopColor="#050811" />
      </radialGradient>
      <linearGradient id="electricBlue" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#38bdf8" />
        <stop offset="50%" stopColor="#60a5fa" />
        <stop offset="100%" stopColor="#e0f2fe" />
      </linearGradient>
      <filter id="neonGlow" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="8" result="blur" />
        <feComposite in="SourceGraphic" in2="blur" operator="over" />
      </filter>
    </defs>
    
    <!-- Background -->
    <rect width="800" height="800" fill="url(#stormCenter)" />
    
    <!-- Grid circuitry -->
    <g stroke="#1e293b" stroke-width="1" stroke-opacity="0.6">
      <line x1="100" y1="0" x2="100" y2="800" />
      <line x1="200" y1="0" x2="200" y2="800" />
      <line x1="300" y1="0" x2="300" y2="800" />
      <line x1="400" y1="0" x2="400" y2="800" />
      <line x1="500" y1="0" x2="500" y2="800" />
      <line x1="600" y1="0" x2="600" y2="800" />
      <line x1="700" y1="0" x2="700" y2="800" />
      <line x1="0" y1="100" x2="800" y2="100" />
      <line x1="0" y1="200" x2="800" y2="200" />
      <line x1="0" y1="300" x2="800" y2="300" />
      <line x1="0" y1="400" x2="800" y2="400" />
      <line x1="0" y1="500" x2="800" y2="500" />
      <line x1="0" y1="600" x2="800" y2="600" />
      <line x1="0" y1="700" x2="800" y2="700" />
    </g>
    
    <!-- Lightning Bolt Flash across background -->
    <path d="M480 0L390 280H460L330 520H420L310 800" stroke="#38bdf8" stroke-width="3" stroke-opacity="0.3" fill="none" filter="url(#neonGlow)" />
    
    <!-- Geometric Storm Hexagon Emblem -->
    <polygon points="400,160 600,280 600,520 400,640 200,520 200,280" fill="#090d16" stroke="url(#electricBlue)" stroke-width="4" filter="url(#neonGlow)" />
    
    <!-- Cyber Ant Motif in Center -->
    <!-- Head -->
    <circle cx="400" cy="270" r="32" fill="url(#electricBlue)" filter="url(#neonGlow)" />
    <!-- Antennae -->
    <path d="M380 250L330 200L290 210" stroke="#93c5fd" stroke-width="6" stroke-linecap="round" fill="none" />
    <path d="M420 250L470 200L510 210" stroke="#93c5fd" stroke-width="6" stroke-linecap="round" fill="none" />
    <circle cx="290" cy="210" r="8" fill="#ffffff" />
    <circle cx="510" cy="210" r="8" fill="#ffffff" />
    
    <!-- Thorax -->
    <ellipse cx="400" cy="370" rx="42" ry="34" fill="url(#electricBlue)" />
    <!-- Abdomen -->
    <path d="M350 430C350 410 370 400 400 400C430 400 450 410 450 430C450 480 430 540 400 540C370 540 350 480 350 430Z" fill="url(#electricBlue)" filter="url(#neonGlow)" />
    
    <!-- Articulated Legs -->
    <path d="M360 350L260 300L220 340" stroke="#60a5fa" stroke-width="7" stroke-linecap="round" fill="none" />
    <path d="M440 350L540 300L580 340" stroke="#60a5fa" stroke-width="7" stroke-linecap="round" fill="none" />
    <path d="M355 380L240 410L190 470" stroke="#60a5fa" stroke-width="7" stroke-linecap="round" fill="none" />
    <path d="M445 380L560 410L610 470" stroke="#60a5fa" stroke-width="7" stroke-linecap="round" fill="none" />
    <path d="M360 430L270 510L230 600" stroke="#60a5fa" stroke-width="7" stroke-linecap="round" fill="none" />
    <path d="M440 430L530 510L570 600" stroke="#60a5fa" stroke-width="7" stroke-linecap="round" fill="none" />
    
    <!-- Spark in core -->
    <circle cx="400" cy="460" r="10" fill="#ffffff" filter="url(#neonGlow)" />
    
    <!-- Title banner -->
    <rect x="180" y="690" width="440" height="48" rx="8" fill="#090d16" stroke="#38bdf8" stroke-width="1.5" />
    <text x="400" y="720" fill="#38bdf8" font-family="sans-serif" font-size="16" font-weight="bold" text-anchor="middle" letter-spacing="3">
      ANTHONY ASI • CONCEPTUAL VISUAL
    </text>
    <text x="400" y="760" fill="#94a3b8" font-family="monospace" font-size="12" text-anchor="middle">
      ${escapedPrompt.slice(0, 48)}
    </text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
