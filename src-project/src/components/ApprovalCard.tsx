import { ShieldAlert, X } from 'lucide-react';
import type { ApprovalItem } from '../lib/ants';
import { EmojiObjectButton } from './EmojiObjectButton';

/*
 * ApprovalCard — design §3.7: an ACT-class action rendered as a card
 * with the exact action + full content + Approve / Dismiss.
 *
 * Honest mechanics: approving submits the action to the app's task
 * engine (/api/agent/tasks). Posting is owner-gated there by design —
 * the task parks as needs-owner/blocked-gate and NOTHING goes live.
 * The card says exactly that, before and after the tap.
 */
export default function ApprovalCard({
  approval,
  onApprove,
  onDismiss,
}: {
  approval: ApprovalItem;
  onApprove: (a: ApprovalItem) => void;
  onDismiss: (a: ApprovalItem) => void;
}) {
  if (approval.status === 'dismissed') return null;

  if (approval.status === 'parked') {
    return (
      <div
        data-testid="approval-card-parked"
        className="animate-fadeIn rounded-2xl border border-royal-500/35 bg-royal-500/10 p-4"
      >
        <div className="flex items-start gap-3">
          <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-royal-600/25 text-royal-300">
            <ShieldAlert size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold text-white">Parked at the owner gate</p>
            <p className="mt-0.5 text-[12.5px] leading-relaxed text-slate-300">{approval.title}</p>
            <p className="mt-1.5 text-[12px] leading-relaxed text-slate-400">
              {approval.resultNote ??
                'Submitted to the task engine. Posting stays owner-gated — nothing was posted. Complete it from the owner controls to finish.'}
            </p>
            {approval.serverStatus && (
              <p className="mt-1 font-mono text-[10.5px] uppercase tracking-wider text-slate-500">
                engine status: {approval.serverStatus}
              </p>
            )}
            <button
              type="button"
              onClick={() => onDismiss(approval)}
              className="mt-2.5 inline-flex min-h-[36px] items-center rounded-full border border-white/15 px-3.5 text-[12px] font-semibold text-slate-200 transition hover:bg-white/10"
            >
              Clear card
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="approval-card"
      className="animate-fadeIn rounded-2xl border border-amber-400/40 bg-amber-400/[0.07] p-4"
    >
      <div className="flex items-center gap-2">
        <span className="grid h-6 w-6 place-items-center rounded-full bg-amber-400/20 text-amber-300">
          <ShieldAlert size={14} />
        </span>
        <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-amber-200">
          Needs your approval
        </p>
      </div>
      <p className="mt-2 text-[14px] font-bold leading-snug text-white">{approval.title}</p>
      <div className="mt-2 max-h-44 overflow-y-auto whitespace-pre-wrap rounded-xl border border-white/10 bg-black/30 p-3 text-[13px] leading-relaxed text-slate-200">
        {approval.detail}
      </div>
      <p className="mt-2 text-[11.5px] leading-relaxed text-slate-400">
        Approving hands this exact content to the task engine. Posting is owner-gated there —
        it will park for the owner step, and nothing goes live silently.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <EmojiObjectButton
          kind="approve"
          label="Approve & submit"
          runningLabel="Submitting…"
          doneLabel="Submitted"
          testId="approval-approve"
          onFire={() => onApprove(approval)}
        />
        <button
          type="button"
          onClick={() => onDismiss(approval)}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-white/15 px-4 text-[13px] font-semibold text-slate-200 transition hover:bg-white/10"
        >
          <X size={15} /> Dismiss
        </button>
      </div>
    </div>
  );
}
