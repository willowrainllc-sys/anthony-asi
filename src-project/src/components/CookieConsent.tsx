import { useEffect, useState } from 'react';
import { Cookie, X } from 'lucide-react';
import { readConsent, writeConsent, type ConsentRecord } from '../lib/cookies';

/*
 * CookieConsent — the consent layer (owner amendment, Oct 24 2026,
 * modelled on his xAI screenshot): plain-language banner, black pills,
 * Reject All / Accept All / Cookies Settings, Essential always on.
 *
 * Behavior:
 *  - Shows until a choice is stored in the aa_consent cookie.
 *  - ✕ dismisses for this visit only (essential-only); the banner
 *    returns next session — a dismissal is never stored as consent.
 *  - Settings lets the user toggle Functional and Analytics; Essential
 *    is locked on and labelled as such.
 *  - `forceOpen` (the sidebar "Cookies" link) reopens the settings view
 *    any time so the choice can be changed.
 */

export default function CookieConsent({
  forceOpen,
  onCloseForce,
}: {
  forceOpen: boolean;
  onCloseForce: () => void;
}) {
  const [visible, setVisible] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [functional, setFunctional] = useState(true);
  const [analytics, setAnalytics] = useState(false);

  useEffect(() => {
    const existing = readConsent();
    if (forceOpen) {
      setVisible(true);
      setSettingsOpen(true);
      setFunctional(existing?.functional ?? true);
      setAnalytics(existing?.analytics ?? false);
    } else if (!existing) {
      const t = window.setTimeout(() => setVisible(true), 900);
      return () => window.clearTimeout(t);
    }
  }, [forceOpen]);

  if (!visible) return null;

  const finish = (record: ConsentRecord) => {
    writeConsent(record);
    setVisible(false);
    setSettingsOpen(false);
    onCloseForce();
  };

  const dismissForNow = () => {
    // Not a stored choice: essential-only this visit, ask again later.
    setVisible(false);
    setSettingsOpen(false);
    onCloseForce();
  };

  return (
    <div
      data-testid="cookie-consent"
      className="fixed inset-x-0 bottom-0 z-[80] px-3 pb-3 sm:px-5 sm:pb-5"
      role="dialog"
      aria-label="Cookie consent"
    >
      <div className="mx-auto w-full max-w-xl rounded-3xl bg-white p-5 text-slate-900 shadow-[0_18px_60px_rgba(0,0,0,0.45)] ring-1 ring-slate-900/10">
        <div className="flex items-start justify-between gap-3">
          <p className="flex items-center gap-2 text-[15px] font-extrabold">
            <Cookie size={17} className="text-slate-700" /> Cookies on Anthony ASI
          </p>
          <button
            type="button"
            onClick={dismissForNow}
            aria-label="Dismiss for now — essential cookies only"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <X size={17} />
          </button>
        </div>

        {!settingsOpen ? (
          <>
            <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">
              Essential cookies keep the site working and stay on — they carry your sign-in and
              security. With your OK, functional cookies remember your preferences and keep your
              counters and course progress on this device, and analytics cookies help us see
              what is used. All first-party, on our own domains.{' '}
              <a href="/privacy.html#cookies" target="_blank" rel="noreferrer" className="font-semibold text-slate-800 underline underline-offset-2">
                Cookie Policy
              </a>
            </p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() =>
                  finish({ v: 1, ts: Date.now(), functional: false, analytics: false, via: 'reject-all' })
                }
                className="min-h-[48px] flex-1 rounded-full bg-black px-4 text-[14px] font-bold text-white transition hover:bg-slate-900 active:scale-[0.98]"
              >
                Reject All
              </button>
              <button
                type="button"
                onClick={() =>
                  finish({ v: 1, ts: Date.now(), functional: true, analytics: true, via: 'accept-all' })
                }
                className="min-h-[48px] flex-1 rounded-full bg-black px-4 text-[14px] font-bold text-white transition hover:bg-slate-900 active:scale-[0.98]"
              >
                Accept All Cookies
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="min-h-[48px] flex-1 rounded-full border-[1.5px] border-slate-900 px-4 text-[14px] font-bold text-slate-900 transition hover:bg-slate-100"
              >
                Cookies Settings
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="mt-3 space-y-2.5">
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-4 py-3 ring-1 ring-slate-900/5">
                <div>
                  <p className="text-[13.5px] font-bold">Essential</p>
                  <p className="text-[12px] leading-relaxed text-slate-500">
                    Sign-in, security, and this consent choice itself. Always on.
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-slate-900 px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide text-white">
                  Always on
                </span>
              </div>
              <ToggleRow
                title="Functional"
                body="Preferences, usage counters and course progress kept on this device, mirrored so they survive cleared site storage."
                on={functional}
                onChange={setFunctional}
              />
              <ToggleRow
                title="Analytics"
                body="Helps us see which features get used. No analytics provider is wired in today — accepting records your permission and collects nothing until one is."
                on={analytics}
                onChange={setAnalytics}
              />
            </div>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() =>
                  finish({ v: 1, ts: Date.now(), functional, analytics, via: 'settings' })
                }
                className="min-h-[48px] flex-1 rounded-full bg-black px-4 text-[14px] font-bold text-white transition hover:bg-slate-900 active:scale-[0.98]"
              >
                Save my choices
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="min-h-[48px] flex-1 rounded-full border-[1.5px] border-slate-300 px-4 text-[14px] font-bold text-slate-700 transition hover:bg-slate-100"
              >
                Back
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function ToggleRow({
  title,
  body,
  on,
  onChange,
}: {
  title: string;
  body: string;
  on: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-4 py-3 ring-1 ring-slate-900/5">
      <div className="min-w-0">
        <p className="text-[13.5px] font-bold">{title}</p>
        <p className="text-[12px] leading-relaxed text-slate-500">{body}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={title}
        onClick={() => onChange(!on)}
        className={`relative h-[30px] w-[52px] shrink-0 rounded-full transition ${on ? 'bg-slate-900' : 'bg-slate-300'}`}
      >
        <span
          className={`absolute top-[3px] h-6 w-6 rounded-full bg-white shadow transition-all ${on ? 'left-[25px]' : 'left-[3px]'}`}
        />
      </button>
    </div>
  );
}
