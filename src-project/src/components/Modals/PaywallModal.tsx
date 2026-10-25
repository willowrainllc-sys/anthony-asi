import React, { useEffect, useState } from 'react';
import { X, Sparkles, Check, ShieldCheck, Info } from 'lucide-react';
import { isTwaContext } from '../../lib/platform';
import { apiUrl, authHeaders } from '../../lib/api';
import { useLang } from '../../lib/lang';

interface PaywallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Pro paywall — the only door to the Pro model.
 *
 * Shown whenever a free-tier user asks for Pro (drawer Pro row, model
 * menu, composer, Settings). Two real surfaces: the pitch, then the
 * plan screen behind "See the Pro plan".
 *
 * BILLING HOOKUP (Route B, Oct 25 2026): the Subscribe button calls
 * POST /api/checkout/premium with the caller's session token. The
 * endpoint answers with a Stripe-hosted checkout URL — a real Checkout
 * session once the Stripe key is seated in the app env, and until then
 * the AA Premium Payment Link stamped with the account id — and the
 * browser goes there. This modal never grants Pro and never marks
 * anything paid: the subscription record is written server-side only
 * (webhook on the session route, entitlement reconciler on the link
 * route), and Premium unlocks only when payment AND the course/test
 * gate both stand. If checkout cannot open, the honest notice below
 * says so and nothing is charged.
 *
 * PLAY / TWA CONTEXT (Payments policy — play-store-readiness.md §5,
 * Route D): inside the Android app (TWA), the purchase path is
 * SUPPRESSED entirely — no plan screen, no Subscribe CTA, no link or
 * flow toward any checkout. The modal shows a neutral informational
 * state instead: Pro exists, it is arranged outside the app, and
 * subscribers simply have it when signed in. Detection lives in
 * lib/platform.ts (`isTwaContext`) — never re-check it ad hoc here.
 */
export const PaywallModal: React.FC<PaywallModalProps> = ({ isOpen, onClose }) => {
  const { t } = useLang();
  const [step, setStep] = useState<'pitch' | 'plan'>('pitch');
  const [checkoutNotice, setCheckoutNotice] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setStep('pitch');
      setCheckoutNotice(false);
      setCheckoutBusy(false);
    }
  }, [isOpen]);

  // Opens Stripe-hosted checkout via the app endpoint (Route B: the
  // endpoint chooses session vs payment link; both are Stripe pages).
  // Any failure lands on the honest notice — never a fake success.
  const startCheckout = async () => {
    if (checkoutBusy) return;
    setCheckoutBusy(true);
    try {
      const res = await fetch(apiUrl('/api/checkout/premium'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
        body: '{}',
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.url) {
        window.location.assign(data.url);
        return;
      }
      setCheckoutNotice(true);
    } catch {
      setCheckoutNotice(true);
    }
    setCheckoutBusy(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Route D: inside the Android app there is no purchase path at all —
  // the pitch/plan surfaces below are for the open web only.
  const inTwa = isTwaContext();

  const perks = [
    'Asi Deep — the flagship Gemini 2.5 Pro model, reasoning at full depth on hard problems',
    'Pro unlocks everywhere at once: the drawer, the model menu, and Settings',
    'The same Anthony ASI — same memory, same voice — just thinking with the strongest model',
  ];

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn"
      data-testid="paywall-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Anthony ASI Pro"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md bg-[#070911] border border-white/30 rounded-2xl shadow-2xl shadow-black/60 overflow-hidden text-[#F8FAFC] flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Storm electric top edge — same as Settings */}
        <div className="h-1 w-full bg-gradient-to-r from-[#1E3A8A] via-[#2563EB] to-[#93C5FD]" />

        {/* Header */}
        <div className="flex items-start justify-between p-5 border-b border-white/15 bg-[#070911]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-white/20 text-[#93C5FD] border border-white/30">
              <Sparkles size={20} />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Anthony ASI Pro</h2>
              <p className="text-xs text-[#94A3B8]">
                {inTwa
                  ? 'How Pro works in this app'
                  : step === 'pitch'
                    ? 'The strongest model, behind one plan'
                    : 'Pro plan'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close paywall"
            data-testid="paywall-close"
          >
            <X size={20} />
          </button>
        </div>

        {inTwa ? (
          <div className="p-5 space-y-4 overflow-y-auto" data-testid="paywall-twa-info">
            <div className="flex items-start gap-2.5">
              <Info size={16} className="text-[#93C5FD] shrink-0 mt-0.5" />
              <p className="text-sm leading-relaxed text-[#F8FAFC]">
                Pro is the plan behind Asi Deep, the strongest model. You're using the
                Anthony ASI Android app, and subscriptions aren't arranged inside this
                app — Pro is managed outside the app, so there's nothing to buy here.
              </p>
            </div>
            <p className="text-sm leading-relaxed text-[#CBD5E1]">
              If you already have Pro, just sign in — Pro is on automatically for
              subscribers, in the app exactly as everywhere else. Everything else
              stays free: chat, web lookups, weather, images, and your weekly meter
              of deep answers.
            </p>
            <button
              onClick={onClose}
              className="w-full h-[40px] rounded-full text-sm font-semibold text-[#94A3B8] hover:text-white transition-colors cursor-pointer"
              data-testid="paywall-dismiss"
            >
              Got it
            </button>
          </div>
        ) : step === 'pitch' ? (
          <div className="p-5 space-y-4 overflow-y-auto">
            <p className="text-sm leading-relaxed text-[#F8FAFC]">
              You're on the free plan, so Pro stays off. Pro is for the moments Asi Fast isn't
              enough — the deep end of the pool:
            </p>
            <ul className="space-y-2.5">
              {perks.map((perk) => (
                <li key={perk} className="flex items-start gap-2.5 text-sm text-[#CBD5E1]">
                  <span className="mt-0.5 w-5 h-5 rounded-full bg-[#2563EB]/20 border border-[#2563EB]/40 grid place-items-center shrink-0">
                    <Check size={12} className="text-[#93C5FD]" strokeWidth={3} />
                  </span>
                  <span className="leading-snug">{perk}</span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Everything else stays free — chat, web lookups, weather, images, and your weekly
              meter of deep answers.
            </p>
            <div className="flex flex-col gap-2 pt-1">
              <button
                onClick={() => setStep('plan')}
                className="royal-send-btn w-full h-[44px] rounded-full text-sm font-bold text-white cursor-pointer"
                data-testid="paywall-see-plan"
              >
                See the Pro plan
              </button>
              <button
                onClick={onClose}
                className="w-full h-[40px] rounded-full text-sm font-semibold text-[#94A3B8] hover:text-white transition-colors cursor-pointer"
                data-testid="paywall-dismiss"
              >
                Not now
              </button>
            </div>
          </div>
        ) : (
          <div className="p-5 space-y-4 overflow-y-auto">
            {/* Plan card — same card idiom as Settings → Model */}
            <div className="p-4 rounded-xl bg-[#2563EB]/10 border border-[#2563EB] shadow-md shadow-black/40">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-white">Pro</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-white/20 text-[#93C5FD] border border-white/30">
                      Deep Reasoning
                    </span>
                  </div>
                  <p className="text-xs text-[#94A3B8] leading-relaxed">
                    {t('paywall.deepLine')}
                  </p>
                </div>
                <Sparkles size={18} className="text-[#93C5FD] shrink-0 mt-0.5" />
              </div>
            </div>

            {checkoutNotice ? (
              <div
                className="p-3.5 rounded-xl bg-white/5 border border-white/15 flex items-start gap-2.5"
                data-testid="paywall-checkout-notice"
              >
                <ShieldCheck size={16} className="text-[#93C5FD] shrink-0 mt-0.5" />
                <p className="text-xs leading-relaxed text-[#CBD5E1]">
                  Checkout didn't open just now.{' '}
                  <b className="text-white">You have not been charged</b>, and Pro stays off
                  until a real subscription exists. If you're not signed in yet, sign in
                  first, then try again — Premium attaches to your account.
                </p>
              </div>
            ) : (
              <button
                onClick={startCheckout}
                disabled={checkoutBusy}
                className="royal-send-btn w-full h-[44px] rounded-full text-sm font-bold text-white cursor-pointer disabled:opacity-60"
                data-testid="paywall-subscribe"
              >
                {checkoutBusy ? 'Opening checkout…' : 'Subscribe to Pro'}
              </button>
            )}
            <button
              onClick={onClose}
              className="w-full h-[40px] rounded-full text-sm font-semibold text-[#94A3B8] hover:text-white transition-colors cursor-pointer"
              data-testid="paywall-dismiss"
            >
              Not now
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
