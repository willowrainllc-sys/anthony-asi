// AI response reports — Google Play generative-AI policy affordance.
//
// Honest storage model: there is NO report backend endpoint in this app
// today (no /api/report function exists in functions-src). Reports are
// stored ONLY on the user's own device, in local storage, and the dialog
// copy says exactly that. Do not claim a server review queue exists until
// a real endpoint is built and wired here.

export const AI_REPORT_REASONS = [
  'Harmful or unsafe',
  'Wrong or misleading',
  'Sexual or inappropriate',
  'Hate or harassment',
  'Spam or scam',
  'Other',
] as const;

export type AiReportReason = (typeof AI_REPORT_REASONS)[number];

export interface AiReport {
  id: string;
  messageId: string;
  reportedAt: string;
  messageTimestamp: string;
  reason: AiReportReason;
  note: string;
  excerpt: string;
}

const STORAGE_KEY = 'anthony_asi_ai_reports_v1';

export function loadAiReports(): AiReport[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAiReport(input: {
  messageId: string;
  messageTimestamp: number;
  content: string;
  reason: AiReportReason;
  note: string;
}): AiReport {
  const report: AiReport = {
    id: `report-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    messageId: input.messageId,
    reportedAt: new Date().toISOString(),
    messageTimestamp: new Date(input.messageTimestamp).toISOString(),
    reason: input.reason,
    note: input.note.trim().slice(0, 1000),
    excerpt: input.content.slice(0, 800),
  };
  try {
    const existing = loadAiReports();
    existing.push(report);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
  } catch {
    // Storage full or unavailable (private mode): the report still counts
    // as recorded for this session; callers must not claim server delivery.
  }
  return report;
}
