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
 * Auth — the plain plumbing layer (owner amendment, Oct 24 2026,
 * modelled on the xAI sign-in page behind Grok Bot): a clean white
 * surface, the legal text first, then stacked sign-in pills. No chrome,
 * no clutter — the mobile face stays pristine because this layer carries
 * the legal + consent load.
 *
 * PROVIDER REALITY (gap review, not faked): email magic link is the
 * ONLY live provider. Google/X/Apple/GitHub buttons are NOT rendered —
 * every OAuth provider is disabled in the Supabase project today, and a
 * pill that navigates to a raw provider error is a broken function.
 * Each provider returns here as a real pill the day it is enabled
 * (Google: see the re-enable note in the JSX).
 */
export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, context, onClose }) => {
  const [email, setEmail] = useState('');
  const [emailOpen, setEmailOpen] = useState(false);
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
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 animate-fadeIn sm:items-center sm:p-4">
      <div
        data-testid="auth-modal"
        className="relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-6 text-slate-900 shadow-2xl sm:rounded-3xl"
      >
        <button
          onClick={onClose}
          className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          aria-label="Close"
        >
          <X size={19} />
        </button>

        <h2 className="text-[24px] font-extrabold leading-tight tracking-tight">
          {context === 'save-progress' ? 'Save your work' : 'Log in or sign up'}
        </h2>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-600">
          {context === 'save-progress'
            ? 'Create a free account and this conversation — plus everything you did as a guest — moves with you.'
            : 'Sign in so your chats, memory and crew follow you across devices. Guests keep everything on this device only.'}
        </p>

        {/* Legal block — the plumbing layer carries it, like the reference. */}
        <p className="mt-4 text-[12px] leading-relaxed text-slate-500">
          By continuing, you agree to Anthony ASI's{' '}
          <a href="/terms.html" target="_blank" rel="noreferrer" className="font-semibold text-slate-800 underline underline-offset-2">
            Terms of Service
          </a>{' '}
          and{' '}
          <a href="/privacy.html" target="_blank" rel="noreferrer" className="font-semibold text-slate-800 underline underline-offset-2">
            Privacy Policy
          </a>
          , and acknowledge the{' '}
          <a href="/privacy.html#cookies" target="_blank" rel="noreferrer" className="font-semibold text-slate-800 underline underline-offset-2">
            Cookie Policy
          </a>
          . Essential cookies keep the site working and stay on.
        </p>

        {sent ? (
          <div className="mt-5 flex gap-3 rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-900/10" data-testid="magic-link-sent">
            <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-slate-900" />
            <div className="text-sm leading-relaxed">
              <p className="font-bold">Check your email</p>
              <p className="mt-0.5 text-slate-600">
                A sign-in link is on its way to{' '}
                <span className="font-semibold text-slate-900">{email.trim()}</span>. Open it on
                this device and you'll be signed in — your guest chats and memory come with you.
              </p>
              <button
                onClick={onClose}
                className="mt-3 min-h-[42px] rounded-full bg-black px-5 text-[13px] font-bold text-white transition hover:bg-slate-900"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5">
            {/*
              RE-ENABLE GOOGLE SIGN-IN HERE only when both are true:
                1. The Google provider is enabled in the Supabase
                   project's Auth settings (owner-side console step —
                   needs the Google OAuth client credentials), and
                2. This app's origin is on the project's redirect-URL
                   whitelist.
              Then add a "Continue with Google" pill above the email pill,
              wired to signInWithGoogle() from lib/supabase.ts (kept
              dormant there). X / Apple / GitHub pills join the stack the
              same way, one per provider actually enabled server-side.
              Until then the pills stay hidden: a pill that lands on a
              provider error page is a broken function, not a feature.
            */}
            {!emailOpen ? (
              <button
                type="button"
                onClick={() => setEmailOpen(true)}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-black text-[15px] font-bold text-white transition hover:bg-slate-900"
              >
                <Mail size={17} /> Log in with email
              </button>
            ) : (
              <div className="animate-fadeIn">
                <label htmlFor="aa-auth-email" className="text-[12px] font-bold uppercase tracking-wide text-slate-500">
                  Email for your sign-in link
                </label>
                <input
                  id="aa-auth-email"
                  type="email"
                  autoFocus
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleEmail()}
                  placeholder="you@example.com"
                  className="mt-1.5 min-h-[52px] w-full rounded-2xl border-[1.5px] border-slate-300 px-4 text-[15px] text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                />
                {error && <p className="mt-2 text-[12.5px] font-medium text-red-600">{error}</p>}
                <button
                  type="button"
                  onClick={handleEmail}
                  disabled={busy}
                  className="mt-3 flex min-h-[52px] w-full items-center justify-center rounded-full bg-black text-[15px] font-bold text-white transition hover:bg-slate-900 disabled:opacity-50"
                >
                  {busy ? 'Sending…' : 'Email me a sign-in link'}
                </button>
                <p className="mt-2.5 text-center text-[12px] leading-relaxed text-slate-500">
                  No password to remember — the link signs you in. Your chats are never used to
                  train models.
                </p>
              </div>
            )}

            <button
              onClick={onClose}
              className="mt-4 flex min-h-[44px] w-full items-center justify-center text-[13.5px] font-semibold text-slate-600 underline decoration-slate-300 underline-offset-4 transition hover:text-slate-900"
            >
              Not now — keep going as guest
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
