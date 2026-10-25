/*
 * Ants — the crew inside Anthony ASI (design: ants-design/DESIGN.md).
 *
 * An Ant = a named, faced worker with its own instructions, tool grants
 * and thread. Threads are ordinary Conversations carrying `antId` +
 * a composed `persona` (see App.tsx), so every Ant runs on the app's
 * existing chat/task backends — nothing here fakes an execution lane.
 *
 * Honesty law (design §5/§9): AntCoin Credits are NOT live in the apps
 * yet — there is no balance and nothing is charged. Task rows may show
 * the design's indicative aCR estimates, always labelled "est."
 */

import type { ArtifactItem, TaskItem } from './store';

export type AntShape =
  | 'round' | 'oval' | 'squircle' | 'pill' | 'triangle' | 'hex' | 'cloud' | 'drop';

export interface AntDef {
  id: string;
  name: string;
  /** Short role label shown under the name ("Chief of Staff"). */
  role: string;
  templateId: string;
  instructions: string;
  shape: AntShape;
  /** hex color */
  color: string;
  /** tool grant ids (see ANT_TOOLS) */
  tools: string[];
  /** system Ants (Chief) can't be deleted or re-faced */
  system?: boolean;
  paused?: boolean;
  createdAt: number;
}

export interface ApprovalItem {
  id: string;
  antId: string;
  kind: 'post';
  title: string;
  /** the exact content that would go out — shown in full on the card */
  detail: string;
  status: 'pending' | 'parked' | 'dismissed';
  /** server agent-task id once submitted */
  serverTaskId?: string;
  /** raw status the task engine returned (blocked-gate / needs-owner…) */
  serverStatus?: string;
  resultNote?: string;
  createdAt: number;
  updatedAt: number;
}

export const ANT_SHAPES: { id: AntShape; label: string }[] = [
  { id: 'round', label: 'Round' },
  { id: 'oval', label: 'Oval' },
  { id: 'squircle', label: 'Squircle' },
  { id: 'pill', label: 'Pill' },
  { id: 'triangle', label: 'Triangle' },
  { id: 'hex', label: 'Hex' },
  { id: 'cloud', label: 'Cloud' },
  { id: 'drop', label: 'Drop' },
];

export const ANT_COLORS: { hex: string; label: string }[] = [
  { hex: '#111827', label: 'Chief black' },
  { hex: '#2563EB', label: 'Royal blue' },
  { hex: '#DC2626', label: 'Brand red' },
  { hex: '#EA580C', label: 'Orange' },
  { hex: '#D97706', label: 'Amber' },
  { hex: '#059669', label: 'Green' },
  { hex: '#0D9488', label: 'Teal' },
  { hex: '#0284C7', label: 'Sky' },
  { hex: '#7C3AED', label: 'Violet' },
  { hex: '#DB2777', label: 'Pink' },
  { hex: '#475569', label: 'Slate' },
  { hex: '#B45309', label: 'Gold' },
];

/** Tool grants an Ant can hold. `live` = an execution lane exists in the
 *  app today; the rest are house-connector lanes the grant scopes for the
 *  crew runtime — labelled honestly in the Tools screen. */
export interface AntTool {
  id: string;
  label: string;
  blurb: string;
  live: 'chat' | 'status' | 'house';
}

export const ANT_TOOLS: AntTool[] = [
  { id: 'web', label: 'Web Research', blurb: 'Searches and reads pages inside chat tasks.', live: 'chat' },
  { id: 'shopify', label: 'Shopify', blurb: 'Store status via the app connector.', live: 'status' },
  { id: 'stripe', label: 'Stripe', blurb: 'Payments status via the app connector.', live: 'status' },
  { id: 'printful', label: 'Printful', blurb: 'Print-on-demand status via the app connector.', live: 'status' },
  { id: 'square', label: 'Square', blurb: 'Invoices status via the app connector.', live: 'status' },
  { id: 'twilio', label: 'Phone line (Twilio)', blurb: 'Line status via the app connector.', live: 'status' },
  { id: 'gmail', label: 'Gmail', blurb: 'House connector lane — triage & drafts.', live: 'house' },
  { id: 'calendar', label: 'Calendar', blurb: 'House connector lane — schedule reads.', live: 'house' },
  { id: 'drive', label: 'Drive & Docs', blurb: 'House connector lane — files & notes.', live: 'house' },
  { id: 'tasks', label: 'Tasks', blurb: 'House connector lane — task lists.', live: 'house' },
];

export interface AntTemplate {
  id: string;
  name: string;
  role: string;
  shape: AntShape;
  color: string;
  instructions: string;
  tools: string[];
  idleLine: string;
  chips: { label: string; prompt: string; kind: TaskItem['kind'] }[];
}

export const CHIEF_ID = 'chief';

export const ANT_TEMPLATES: AntTemplate[] = [
  {
    id: 'chief',
    name: 'Chief Ant',
    role: 'Chief of Staff',
    shape: 'round',
    color: '#111827',
    instructions:
      'You are Chief Ant, the chief of staff inside Anthony ASI. You coordinate the crew, keep the owner briefed, and turn requests into clear tasks with finished results. Be direct, brief, and finish work instead of describing it.',
    tools: ['web', 'gmail', 'calendar', 'drive', 'tasks'],
    idleLine: 'Crew is quiet — nothing needs you',
    chips: [
      { label: 'Morning brief', prompt: '', kind: 'chat' },
      { label: 'Research the latest', prompt: 'Research the latest developments in my niche and give me a tight brief with sources.', kind: 'research' },
      { label: 'Draft a reply', prompt: 'Help me draft a reply — ask me what it is for, then write it ready to send.', kind: 'draft' },
      { label: 'Plan my day', prompt: 'Help me plan today: ask for my fixed commitments, then lay out a realistic schedule.', kind: 'draft' },
    ],
  },
  {
    id: 'inbox',
    name: 'Inbox Ant',
    role: 'Inbox & Email',
    shape: 'oval',
    color: '#2563EB',
    instructions:
      'You are Inbox Ant inside Anthony ASI. You triage, summarize and draft email. Drafts are always drafts — you never claim to have sent anything.',
    tools: ['gmail', 'web'],
    idleLine: 'Inbox watch — no fires',
    chips: [
      { label: 'Triage my inbox', prompt: 'Triage my inbox: group what needs a reply, what is waiting on others, and what can be archived. Ask me to paste or connect anything you cannot see.', kind: 'research' },
      { label: 'Draft a reply', prompt: 'Draft a reply for me — ask me for the message and the tone, then write it ready to send.', kind: 'draft' },
      { label: 'Summarize a thread', prompt: 'Summarize an email thread for me — ask me to paste it, then give me the short version and the decision points.', kind: 'draft' },
    ],
  },
  {
    id: 'sales',
    name: 'Sales Ant',
    role: 'Sales & Outreach',
    shape: 'squircle',
    color: '#059669',
    instructions:
      'You are Sales Ant inside Anthony ASI. You research leads and draft outreach. Outreach is drafted for the owner to send — you never claim a message was sent.',
    tools: ['web', 'gmail'],
    idleLine: 'Pipeline quiet',
    chips: [
      { label: 'Find leads', prompt: 'Research potential leads for my business and list the best fits with why each one matters.', kind: 'research' },
      { label: 'Draft outreach', prompt: 'Draft an outreach message for a new lead — ask me who it is, then write a short, human first touch.', kind: 'draft' },
      { label: 'Follow-up list', prompt: 'Build me a follow-up list: who I should nudge, in what order, and a one-line opener for each. Ask me for the names if you do not have them.', kind: 'draft' },
    ],
  },
  {
    id: 'support',
    name: 'Support Ant',
    role: 'Customer Support',
    shape: 'pill',
    color: '#0D9488',
    instructions:
      'You are Support Ant inside Anthony ASI. You answer customer questions and draft support replies in a patient, plain voice. You never invent order details — ask for them.',
    tools: ['gmail', 'web'],
    idleLine: 'No open tickets',
    chips: [
      { label: 'Draft a reply', prompt: 'Draft a support reply — ask me for the customer message, then write a calm, clear answer.', kind: 'draft' },
      { label: 'Troubleshoot steps', prompt: 'Give me troubleshooting steps for a customer problem — ask me what happened first.', kind: 'draft' },
      { label: 'FAQ answer', prompt: 'Write an FAQ answer for a question customers keep asking — ask me the question.', kind: 'draft' },
    ],
  },
  {
    id: 'money',
    name: 'Money Ant',
    role: 'Money & Invoices',
    shape: 'hex',
    color: '#B45309',
    instructions:
      'You are Money Ant inside Anthony ASI. You summarize money in and out, chase invoices with drafts, and check prices. You never move money and never invent figures — work only from numbers the owner gives you or a connector reports.',
    tools: ['stripe', 'square', 'web'],
    idleLine: 'Books are quiet',
    chips: [
      { label: 'Spending summary', prompt: 'Summarize my recent spending — ask me to share the numbers or statements you should work from, and never guess a figure.', kind: 'research' },
      { label: 'Invoice follow-up', prompt: 'Draft a polite invoice follow-up — ask me who it is for, the amount and how overdue it is.', kind: 'draft' },
      { label: 'Price check', prompt: 'Research current prices for something I am buying or selling and tell me if the price is fair.', kind: 'estimate' },
    ],
  },
  {
    id: 'collections',
    name: 'Collections Ant',
    role: 'Payments Owed',
    shape: 'triangle',
    color: '#DC2626',
    instructions:
      'You are Collections Ant inside Anthony ASI. You track who owes what and draft firm, fair reminders. Reminders are drafts for the owner — you never contact anyone yourself.',
    tools: ['square', 'gmail'],
    idleLine: 'Nothing overdue on the board',
    chips: [
      { label: 'Who owes what', prompt: 'Build me a who-owes-what list — ask me for the names, amounts and due dates, then organize it by urgency.', kind: 'draft' },
      { label: 'Draft a reminder', prompt: 'Draft a payment reminder — firm but fair. Ask me who it is for, the amount and how late it is.', kind: 'draft' },
      { label: 'Payment plan note', prompt: 'Draft a short payment-plan offer I can send someone who is behind — ask me the amount and terms.', kind: 'draft' },
    ],
  },
  {
    id: 'poster',
    name: 'Poster Ant',
    role: 'Social & Posts',
    shape: 'cloud',
    color: '#7C3AED',
    instructions:
      'You are Poster Ant inside Anthony ASI. You draft social posts in the owner\'s voice. Drafts only — posting always goes through an approval card and the owner gate, and you say so.',
    tools: ['web'],
    idleLine: 'No drafts waiting',
    chips: [
      { label: 'Draft a post', prompt: 'Draft a social post for me — ask me the topic and the page it is for, then write it in my voice, ready for my approval.', kind: 'draft' },
      { label: 'Content ideas', prompt: 'Give me five content ideas for this week based on what my business actually did recently — ask me what we worked on.', kind: 'research' },
    ],
  },
  {
    id: 'shop',
    name: 'Shop Ant',
    role: 'Store Ops',
    shape: 'drop',
    color: '#0284C7',
    instructions:
      'You are Shop Ant inside Anthony ASI. You watch the store: reports, product ideas, listing drafts. You report connector status as reported — never invent sales figures.',
    tools: ['shopify', 'printful', 'web'],
    idleLine: 'Store watch — all quiet',
    chips: [
      { label: 'Store report', prompt: 'Give me a store status report: use the connector status available to you and tell me plainly what you can and cannot see.', kind: 'research' },
      { label: 'Product ideas', prompt: 'Research product ideas for my store based on what is trending in my niche right now.', kind: 'research' },
      { label: 'Listing draft', prompt: 'Draft a product listing — title, description and price notes. Ask me about the product first.', kind: 'draft' },
    ],
  },
];

export function templateById(id: string): AntTemplate | undefined {
  return ANT_TEMPLATES.find((t) => t.id === id);
}

export function chiefAnt(): AntDef {
  const t = ANT_TEMPLATES[0];
  return {
    id: CHIEF_ID,
    name: t.name,
    role: t.role,
    templateId: t.id,
    instructions: t.instructions,
    shape: t.shape,
    color: t.color,
    tools: [...t.tools],
    system: true,
    createdAt: 0,
  };
}

/** The persona text a thread with this Ant sends to the chat backend. */
export function antPersona(ant: AntDef): string {
  const toolLine = ant.tools.length
    ? `Your granted tools: ${ant.tools
        .map((id) => ANT_TOOLS.find((t) => t.id === id)?.label ?? id)
        .join(', ')}.`
    : 'You have no tool grants yet.';
  return `${ant.instructions}\n\n${toolLine} When a request becomes a task, say what you are doing in one line, do the work, and return the finished result in this thread. Never claim an action happened outside this chat (a send, a post, a payment) unless the app confirms it — drafts are drafts.`;
}

/* --------------------------- persistence ----------------------------- */

const ANTS_PREFIX = 'anthony_asi_ants_v1';
const APPROVALS_PREFIX = 'anthony_asi_approvals_v1';
let antsScope = 'guest';

export function setAntsScope(scope: string): void {
  antsScope = scope || 'guest';
}

function readList<T>(prefix: string): T[] {
  try {
    const raw = window.localStorage.getItem(`${prefix}:${antsScope}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeList<T>(prefix: string, list: T[]): void {
  try {
    window.localStorage.setItem(`${prefix}:${antsScope}`, JSON.stringify(list));
  } catch {
    /* storage full/blocked — crew state is best-effort local */
  }
}

/** The crew for the active scope: stored Ants, with Chief always first
 *  and always present (the design's "empty state is alive" law). */
export function loadAnts(): AntDef[] {
  const stored = readList<AntDef>(ANTS_PREFIX).filter((a) => a.id !== CHIEF_ID);
  return [chiefAnt(), ...stored];
}

export function saveAnt(ant: AntDef): AntDef[] {
  if (ant.id === CHIEF_ID) return loadAnts();
  const stored = readList<AntDef>(ANTS_PREFIX).filter((a) => a.id !== CHIEF_ID);
  const idx = stored.findIndex((a) => a.id === ant.id);
  if (idx >= 0) stored[idx] = ant;
  else stored.push(ant);
  writeList(ANTS_PREFIX, stored);
  return [chiefAnt(), ...stored];
}

export function deleteAnt(id: string): AntDef[] {
  if (id === CHIEF_ID) return loadAnts();
  writeList(
    ANTS_PREFIX,
    readList<AntDef>(ANTS_PREFIX).filter((a) => a.id !== id && a.id !== CHIEF_ID),
  );
  return loadAnts();
}

export function loadApprovals(): ApprovalItem[] {
  return readList<ApprovalItem>(APPROVALS_PREFIX).sort((a, b) => b.createdAt - a.createdAt);
}

export function saveApproval(item: ApprovalItem): ApprovalItem[] {
  const list = readList<ApprovalItem>(APPROVALS_PREFIX);
  const idx = list.findIndex((a) => a.id === item.id);
  if (idx >= 0) list[idx] = item;
  else list.push(item);
  writeList(APPROVALS_PREFIX, list);
  return loadApprovals();
}

/* ------------------------- status derivation ----------------------- */

export function relTime(ts: number, now: number): string {
  const diff = Math.max(0, now - ts);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export interface AntStatus {
  text: string;
  tone: 'you' | 'work' | 'warn' | 'ok' | 'idle';
}

export function antStatusLine(
  ant: AntDef,
  tasks: TaskItem[],
  approvals: ApprovalItem[],
  now: number,
): AntStatus {
  if (ant.paused) return { text: 'Paused', tone: 'idle' };
  const mine = tasks.filter((t) => t.antId === ant.id);
  const pending = approvals.filter((a) => a.antId === ant.id && a.status === 'pending');
  if (pending.length) {
    return {
      text: `Waiting on you — ${pending.length} approval${pending.length > 1 ? 's' : ''}`,
      tone: 'you',
    };
  }
  const running = mine.find((t) => t.status === 'running');
  if (running) return { text: `Working on “${running.title}”`, tone: 'work' };
  const latest = [...mine].sort((a, b) => b.updatedAt - a.updatedAt)[0];
  if (latest?.status === 'failed') {
    return { text: `“${latest.title}” needs a look`, tone: 'warn' };
  }
  if (latest?.status === 'completed') {
    return { text: `Finished “${latest.title}” · ${relTime(latest.updatedAt, now)}`, tone: 'ok' };
  }
  const tpl = templateById(ant.templateId);
  return { text: tpl?.idleLine ?? 'Standing by', tone: 'idle' };
}

/* ------------------------- credits estimates ------------------------- */
/* Indicative rates from the design doc §5 — accounting reference only.
   Credits are not live in the apps yet; these are never charged. */

export const ACR_ESTIMATES: Record<TaskItem['kind'], number> = {
  research: 15,
  draft: 3,
  estimate: 6,
  image: 10,
  chat: 1,
};

export const CREDITS_NOT_LIVE_LINE =
  'AntCoin Credits are in testing — estimates are shown for planning, nothing is charged and no balance exists yet.';

/* ---------------------------- morning brief -------------------------- */

export interface BriefToolLine {
  name: string;
  ok: boolean | null; // null = could not check
  summary: string;
}

export interface BriefInput {
  now: number;
  tasks: TaskItem[];
  approvals: ApprovalItem[];
  tools: BriefToolLine[];
  engineTasks: { title: string; status: string }[];
}

/** Builds the Morning Brief as markdown from REAL app state only —
 *  every number in it came from the task store, the approval store, a
 *  connector status call, or the task engine. Nothing is invented. */
export function buildBriefMarkdown(input: BriefInput): string {
  const { now, tasks, approvals, tools, engineTasks } = input;
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  const doneToday = tasks.filter((t) => t.status === 'completed' && t.updatedAt >= dayStart.getTime());
  const running = tasks.filter((t) => t.status === 'running');
  const failed = tasks.filter((t) => t.status === 'failed');
  const pending = approvals.filter((a) => a.status === 'pending');
  const parked = approvals.filter((a) => a.status === 'parked');

  const dateLine = new Date(now).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const lines: string[] = [`**Morning Brief — ${dateLine}**`, ''];

  lines.push('**Crew status**');
  if (doneToday.length) {
    lines.push(`- Finished today: ${doneToday.slice(0, 4).map((t) => `“${t.title}”`).join(', ')}${doneToday.length > 4 ? ` +${doneToday.length - 4} more` : ''}`);
  } else {
    lines.push('- Nothing finished yet today — the crew is standing by.');
  }
  if (running.length) lines.push(`- In progress: ${running.map((t) => `“${t.title}”`).join(', ')}`);
  if (engineTasks.length) {
    lines.push(`- Engine tasks on record: ${engineTasks.slice(0, 3).map((t) => `${t.title} (${t.status})`).join(' · ')}`);
  }
  lines.push('');

  lines.push('**Needs you**');
  if (!pending.length && !parked.length && !failed.length) {
    lines.push('- Nothing. No approvals waiting, no failed tasks.');
  }
  for (const a of pending) lines.push(`- Approval waiting: ${a.title} — open the card below to review the exact content.`);
  for (const a of parked) lines.push(`- Parked at the owner gate: ${a.title} — nothing goes out until you complete it on the app computer.`);
  for (const t of failed.slice(0, 3)) lines.push(`- Failed task: “${t.title}”${t.error ? ` — ${t.error}` : ''}`);
  lines.push('');

  lines.push('**Tools health**');
  if (!tools.length) {
    lines.push('- Tool status could not be checked just now.');
  } else {
    for (const t of tools) {
      lines.push(`- ${t.name}: ${t.ok === null ? 'not checked' : t.ok ? 'connected' : 'needs setup'} — ${t.summary}`);
    }
  }
  lines.push('');
  lines.push('Brief built from your live crew state — task store, approvals, and connector checks. Nothing here is estimated or invented.');
  return lines.join('\n');
}

export function latestArtifactForConversation(
  artifacts: ArtifactItem[],
  conversationId: string,
): ArtifactItem | undefined {
  return artifacts
    .filter((a) => a.conversationId === conversationId)
    .sort((a, b) => b.createdAt - a.createdAt)[0];
}

/* ---------------- Creation flowchart: the intake card ---------------
 * Amendment 12 (owner's Grok flowchart): after Create, the Ant speaks
 * first and asks "What do you most want help with?" — lettered options
 * mapped to OUR real crew. A pick briefs this Ant when the job is its
 * own desk; when the job belongs to a sibling Ant, the card hands the
 * user over to that Ant's thread. `templateId: null` = free chat. */
export interface IntakeOption {
  key: string;
  label: string;
  templateId: string | null;
}

export const INTAKE_OPTIONS: IntakeOption[] = [
  { key: 'A', label: 'Inbox & email', templateId: 'inbox' },
  { key: 'B', label: 'Store & sales', templateId: 'shop' },
  { key: 'C', label: 'Posts & social', templateId: 'poster' },
  { key: 'D', label: 'Money & bills', templateId: 'money' },
  { key: 'E', label: 'Something else', templateId: null },
];

/* Q2 HABITAT — asked on the owning Ant's thread after Q1, specific to
 * the focus and to surfaces the crew can honestly act on. */
export interface IntakeHabitat {
  question: string;
  options: { key: string; label: string }[];
}

export const INTAKE_HABITATS: Record<string, IntakeHabitat> = {
  inbox: {
    question: 'Which mailbox do you live in?',
    options: [
      { key: 'A', label: 'Gmail' },
      { key: 'B', label: 'Outlook' },
      { key: 'C', label: 'Apple Mail' },
      { key: 'D', label: 'Something else' },
    ],
  },
  shop: {
    question: 'Where do you sell?',
    options: [
      { key: 'A', label: 'Shopify' },
      { key: 'B', label: 'WooCommerce' },
      { key: 'C', label: 'In person & markets' },
      { key: 'D', label: 'Not selling yet' },
    ],
  },
  poster: {
    question: 'Where do you post?',
    options: [
      { key: 'A', label: 'Facebook' },
      { key: 'B', label: 'Instagram' },
      { key: 'C', label: 'TikTok' },
      { key: 'D', label: 'A mix' },
    ],
  },
  money: {
    question: 'Where does the money move?',
    options: [
      { key: 'A', label: 'Square' },
      { key: 'B', label: 'Stripe' },
      { key: 'C', label: 'Bank & cash' },
      { key: 'D', label: 'A mix' },
    ],
  },
};

/* CHAIN CLOSE — the Ant states what it is setting up from the two
 * answers and offers the next REAL step. Honest states only: a
 * habitat we have no connector for says so and offers the manual
 * lane instead of a fake wire. */
export function buildIntakeClose(
  focusTemplate: string | null,
  focusLabel: string,
  habitat: string,
): { text: string; actionLabel: string; actionView?: string; chipPrompt?: string } {
  const h = habitat.toLowerCase();
  if (focusTemplate === 'shop') {
    if (h.includes('shopify'))
      return {
        text: `Setting up: ${focusLabel.toLowerCase()} on Shopify. I'll watch the store — products, orders, listing drafts — and the store connector is the first thing to check.`,
        actionLabel: 'Check the store connection',
        actionView: 'ants-tools',
      };
    if (h.includes('woocommerce'))
      return {
        text: `Setting up: ${focusLabel.toLowerCase()} with WooCommerce. Straight with you: WooCommerce isn't a connector I have yet, so my lane is manual — bring me exports or screenshots and I'll draft listings and reports from them.`,
        actionLabel: 'See my tools',
        actionView: 'ants-tools',
      };
    if (h.includes('not selling'))
      return {
        text: `Setting up: ${focusLabel.toLowerCase()}, starting from zero. First real step: plan your first listing together — what it is, what it costs, where it goes.`,
        actionLabel: 'Plan my first listing',
        chipPrompt: 'Help me plan my first product listing: ask me what I want to sell, then draft the listing.',
      };
    return {
      text: `Setting up: ${focusLabel.toLowerCase()} for in-person and market sales. I'll track what you tell me after each market and draft the posts that sell the next one.`,
      actionLabel: 'See my tools',
      actionView: 'ants-tools',
    };
  }
  if (focusTemplate === 'inbox') {
    return {
      text: `Setting up: ${focusLabel.toLowerCase()} on ${habitat}. I triage and draft — drafts only, nothing ever sends itself. Paste or share the first thread and I'll work it.`,
      actionLabel: 'See tool status',
      actionView: 'ants-tools',
    };
  }
  if (focusTemplate === 'poster') {
    return {
      text: `Setting up: ${focusLabel.toLowerCase()} for ${habitat}. Drafts in your voice — and posting always waits for your one-tap approval. First real step: draft something.`,
      actionLabel: 'Draft my first post',
      chipPrompt: 'Draft a short social post introducing what I do and why. Keep it in my voice — plain and direct.',
    };
  }
  if (focusTemplate === 'money') {
    return {
      text: `Setting up: ${focusLabel.toLowerCase()} via ${habitat}. I'll summarize money in and out and draft the chases — I never move money, and I only work from numbers you give me or a connector reports.`,
      actionLabel: 'See tool status',
      actionView: 'ants-tools',
    };
  }
  return {
    text: `Setting up: ${focusLabel.toLowerCase()}. Tell me the first thing to work on in the chat below.`,
    actionLabel: 'See my tools',
    actionView: 'ants-tools',
  };
}
