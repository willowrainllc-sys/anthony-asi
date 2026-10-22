import React, { useEffect, useState } from 'react';
import { CheckCircle2, Mail, X } from 'lucide-react';
import { signInWithEmail } from '../lib/supabase';

interface AuthModalProps {
  isOpen: boolean;
  /** 'save-progress' = prompt shown after the first answer (guest conversion). */
  context: 'save-progress' | 'account';
  onClose: () => void;
}

/**
 * Guest-first auth (blueprint §3): the app works fully as a guest; this
 * modal is the account ask — after the first answer ("save your work") or
 * from the account row. Email magic link via Supabase Auth.
 *
 * NOTE — no Google button here on purpose: every OAuth provider is
 * currently DISABLED in the Supabase project, so a "Continue with
 * Google" control navigated users to a raw provider error (a Broken
 * Functionality risk in Play review — see play-store-readiness.md
 * §4.5/§7). The control returns only when BOTH re-enable conditions
 * in the JSX below are met. Email magic link is the sign-in path
 * until then.
 */
export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, context, onClose }) => {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    if (isOpen) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleEmail = async () => {
    const value = email.trim();
    if (!value || !value.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await signInWithEmail(value);
      setSent(true);
    } catch (e: any) {
      setError(e?.message || 'Could not send the sign-in link. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/70 animate-fadeIn">
      <div className="relative w-full max-w-md rounded-3xl bg-[#070911] border border-white/10 shadow-2xl shadow-black/60 overflow-hidden text-[#F8FAFC]">
        <div className="h-1 w-full bg-gradient-to-r from-[#1E3A8A] via-[#2563EB] to-[#93C5FD]" />
        <div className="p-6">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="font-serif-display text-[22px] leading-snug">
                {context === 'save-progress' ? 'Save your work' : 'Your account'}
              </h2>
              <p className="text-sm text-[#94A3B8] leading-relaxed mt-1.5">
                {context === 'save-progress'
                  ? 'Create a free account and this conversation — plus everything you do as a guest — moves with you. Your memory stays visible and yours.'
                  : 'Sign in so your chats, memory, and meter follow you across devices. Guests keep everything on this device only.'}
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              aria-label="Close"
            >
              <X size={19} />
            </button>
          </div>

          {sent ? (
            <div className="mt-5 p-4 rounded-2xl bg-[#2563EB]/10 border border-[#2563EB]/40 flex gap-3" data-testid="magic-link-sent">
              <CheckCircle2 size={20} className="text-[#93C5FD] shrink-0 mt-0.5" />
              <div className="text-sm leading-relaxed">
                <p className="font-semibold text-[#F8FAFC]">Check your email</p>
                <p className="text-[#94A3B8] mt-0.5">
                  A sign-in link is on its way to <span className="text-[#F8FAFC]">{email.trim()}</span>.
                  Open it on this device and you'll be signed in — your guest chats and memory
                  come with you.
                </p>
                <button onClick={onClose} className="mt-3 px-4 py-2 rounded-lg bg-[#2563EB] text-[#030306] text-xs font-bold cursor-pointer">
                  Done
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-5 space-y-3">
              {/*
                RE-ENABLE GOOGLE SIGN-IN HERE only when both are true:
                  1. The Google provider is enabled in the Supabase
                     project's Auth settings (owner-side console step —
                     needs the Google OAuth client credentials), and
                  2. This app's origin is on the project's redirect-URL
                     whitelist.
                Then restore the "Continue with Google" button wired to
                signInWithGoogle() from lib/supabase.ts (kept dormant
                there). Until then the button stays hidden: showing it
                sends users to a provider error page.
              */}

              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleEmail()}
                    placeholder="you@example.com"
                    className="w-full pl-9 pr-3 py-3 rounded-xl bg-[#030306] border border-white/15 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#2563EB] transition-colors"
                  />
                </div>
                <button
                  onClick={handleEmail}
                  disabled={busy}
                  className="px-4 py-3 rounded-xl bg-[#2563EB] hover:bg-[#93C5FD] text-[#030306] text-sm font-bold transition-colors cursor-pointer disabled:opacity-60"
                >
                  {busy ? 'Sending…' : 'Email me a link'}
                </button>
              </div>

              {error && <p className="text-xs text-[#93C5FD]">{error}</p>}

              <p className="text-[11px] text-[#64748B] leading-relaxed">
                No password to remember — the link signs you in. Your chats are never used to
                train models.
              </p>
              <button onClick={onClose} className="text-xs text-[#94A3B8] hover:text-white transition-colors cursor-pointer">
                Not now — keep going as guest
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
