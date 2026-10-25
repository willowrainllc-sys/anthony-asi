import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { useLang } from '../lib/lang';

/**
 * UnlockedGateModal — the ONE clear 18+ prompt (Amendment 4,
 * Venice-style): confirm 18+, agree to the rules of use, and read
 * the honest availability state before deciding. Agree stores the
 * consent (per user) so it is never asked per message; declining
 * keeps the standard lane and the held ask does not send.
 */
export const UnlockedGateModal: React.FC<{
  open: boolean;
  onAgree: () => void;
  onDecline: () => void;
}> = ({ open, onAgree, onDecline }) => {
  const { t } = useLang();
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[95] flex items-end justify-center bg-black/60 p-4 sm:items-center"
      data-testid="unlocked-gate"
      role="dialog"
      aria-modal="true"
      aria-label={t('unlocked.title')}
    >
      <div className="w-full max-w-[430px] rounded-3xl bg-white p-5 shadow-2xl">
        <div className="flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-amber-400/20 text-amber-500">
            <ShieldAlert size={18} />
          </span>
          <h2 className="text-[17px] font-extrabold text-[#0D1526]">{t('unlocked.title')}</h2>
        </div>
        <p className="mt-3 text-[13.5px] leading-relaxed text-[#26334D]">{t('unlocked.body')}</p>
        <p className="mt-2.5 rounded-xl bg-[#F4F6FA] px-3 py-2.5 text-[12.5px] leading-relaxed text-[#5B6B84]">
          {t('unlocked.availability')}
        </p>
        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={onAgree}
            data-testid="unlocked-agree"
            className="min-h-[48px] cursor-pointer rounded-full bg-[#2563EB] px-4 text-[14.5px] font-bold text-white transition active:scale-[0.98]"
          >
            {t('unlocked.agree')}
          </button>
          <button
            type="button"
            onClick={onDecline}
            data-testid="unlocked-decline"
            className="min-h-[44px] cursor-pointer rounded-full border border-[#E4E7EE] bg-white px-4 text-[14px] font-semibold text-[#0D1526] transition active:scale-[0.98]"
          >
            {t('unlocked.decline')}
          </button>
        </div>
      </div>
    </div>
  );
};
