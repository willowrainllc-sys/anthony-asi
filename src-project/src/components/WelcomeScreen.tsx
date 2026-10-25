import { useRef, useState } from 'react';
import AntAvatar from './AntAvatar';
import { useLang } from '../lib/lang';

/*
 * Welcome — the front door (owner amendments Oct 24 2026, modelled
 * on his Grok Bot screenshots; REDONE per Addenda 2–5 after the
 * owner failed the first version's visibility test: "I can see
 * them but I can't").
 *
 * THE REDO: the crew IS the welcome art. The owner's picked Ant
 * head in FULL BRIGHT colorways, FRAMELESS (no discs, no coins, no
 * medallions — the render's white field melts into the page's),
 * LARGE (84–150px — eyes, antennae and mandibles read at arm's
 * length), and spread across the WHOLE field — every edge and the
 * mid-field, ringing the title the way Grok's bots ring theirs —
 * never clustered at the top. They are ALIVE: idle float at varied
 * tempos and depths, pointer parallax, micro head-turns (Motion +
 * Life standard; prefers-reduced-motion stills them in place).
 * Below: "Anthony ASI" (capitals ASI — owner's styling order), one
 * line, ONE black pill. Nothing else.
 *
 * Deliberate deviation, flagged in the rebuild report: under the
 * pill sits a quiet "Continue as guest" text link. Grok's door is
 * a hard login wall; Anthony ASI's guest chat (free taste,
 * metered) already exists and is the funnel — walling it off
 * would regress the product. Signed-in users never see this
 * screen (App gates it on session + auth state).
 */

/** The whole crew, in an ORGANIC SWARM (owner placement ruling,
 *  Oct 25 2026: the old field read as two columns — "look in a
 *  row"). No two heads share a row line or a column line: every
 *  left and every top below is distinct, sizes jump around, each
 *  head carries a slight rotation, and the two lowest heads flank
 *  the title like a cluster closing in — while the title, tagline,
 *  pill and legal lines keep a clear field (nothing sits below
 *  ~56% except open space). left/top are % of the screen; depth
 *  drives parallax travel; rot is the head's resting tilt. */
const FACES: { color: string; size: number; left: string; top: string; delay: string; dur: number; depth: number; rot: number; chief?: boolean }[] = [
  { color: '#111827', size: 150, left: '6%', top: '2%', delay: '0s', dur: 6.2, depth: 12, rot: -6, chief: true },
  { color: '#2563EB', size: 92, left: '60%', top: '9.5%', delay: '0.7s', dur: 5.1, depth: 22, rot: 8 },
  { color: '#DC2626', size: 74, left: '27%', top: '15.5%', delay: '1.4s', dur: 4.6, depth: 17, rot: -12 },
  { color: '#0284C7', size: 96, left: '79%', top: '21%', delay: '1.9s', dur: 4.9, depth: 27, rot: 5 },
  { color: '#7C3AED', size: 118, left: '-14px', top: '27.5%', delay: '0.3s', dur: 5.8, depth: 10, rot: 7 },
  { color: '#B45309', size: 100, left: '55%', top: '33%', delay: '0.9s', dur: 5.3, depth: 9, rot: -7 },
  { color: '#059669', size: 84, left: '16%', top: '41%', delay: '1.1s', dur: 5.5, depth: 15, rot: 10 },
  { color: '#0D9488', size: 90, left: '67%', top: '45.5%', delay: '2.2s', dur: 6.6, depth: 24, rot: -9 },
];

export default function WelcomeScreen({
  onLogin,
  onGuest,
}: {
  onLogin: () => void;
  onGuest: () => void;
}) {
  const { t, lang, setLang } = useLang();
  // Pointer parallax: the face field has depth — nearer faces travel
  // further. Transform-only, rAF-throttled; touch devices simply
  // keep the idle float + head-turns.
  const [par, setPar] = useState({ x: 0, y: 0 });
  const frame = useRef(0);
  const handlePointer = (e: React.PointerEvent) => {
    const nx = (e.clientX / window.innerWidth - 0.5) * 2;
    const ny = (e.clientY / window.innerHeight - 0.5) * 2;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => setPar({ x: nx, y: ny }));
  };

  return (
    <div
      data-testid="welcome-screen"
      onPointerMove={handlePointer}
      className="fixed inset-0 z-[85] flex flex-col overflow-hidden bg-white text-slate-900"
    >
      <style>{`
        @keyframes aa-float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-10px); }
        }
        @media (prefers-reduced-motion: reduce) {
          .aa-float { animation: none !important; }
        }
      `}</style>

      {/* Living background (owner, Oct 25 2026): the same soft
          blue-white flow as the chat home, behind the swarm. */}
      <div className="asi-flow-bg pointer-events-none absolute inset-0" aria-hidden="true" />

      {/* Language switch — the door itself is bilingual (house law);
          the drawer carries the same switch inside the app. */}
      <div
        className="absolute right-4 top-4 z-10 flex items-center gap-1 rounded-full border border-slate-200 bg-white/85 p-1 backdrop-blur"
        role="group"
        aria-label={t('menu.language')}
        data-testid="welcome-lang-toggle"
      >
        {(['en', 'es'] as const).map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => setLang(l)}
            aria-pressed={lang === l}
            data-testid={`welcome-lang-${l}`}
            className={`min-h-[32px] rounded-full px-3 text-[12px] font-extrabold uppercase tracking-wide transition cursor-pointer ${
              lang === l ? 'bg-black text-white' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            {l}
          </button>
        ))}
      </div>

      {/* the crew, all over the page — frameless bright heads */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {FACES.map((f, i) => (
          <span
            key={i}
            className="absolute"
            style={{
              left: f.left,
              top: f.top,
              transform: `translate3d(${(par.x * f.depth).toFixed(1)}px, ${(par.y * f.depth * 0.6).toFixed(1)}px, 0)`,
              transition: 'transform 0.35s cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            <span className="block" style={{ transform: `rotate(${f.rot}deg)` }}>
              <span
                className="aa-float block"
                style={{ animation: `aa-float ${f.dur}s ease-in-out ${f.delay} infinite` }}
              >
                <AntAvatar color={f.color} size={f.size} chief={f.chief} />
              </span>
            </span>
          </span>
        ))}
      </div>

      <div className="relative flex flex-1 flex-col items-center justify-end px-6 pb-10">
        <h1 className="text-center text-[44px] font-extrabold leading-none tracking-tight">
          Anthony ASI
        </h1>
        <p className="mt-3 max-w-[300px] text-center text-[16px] leading-relaxed text-slate-600">
          {t('welcome.tagline')}
        </p>

        <button
          type="button"
          onClick={onLogin}
          className="mt-9 flex min-h-[56px] w-full max-w-[340px] items-center justify-center rounded-full bg-black text-[16px] font-bold text-white transition hover:bg-slate-900 active:scale-[0.99]"
        >
          {t('welcome.login')}
        </button>

        <button
          type="button"
          onClick={onGuest}
          className="mt-3 inline-flex min-h-[44px] items-center px-4 text-[14px] font-semibold text-slate-600 underline decoration-slate-300 underline-offset-4 transition hover:text-slate-900"
        >
          {t('welcome.guest')}
        </button>

        <p className="mt-5 max-w-[340px] text-center text-[11.5px] leading-relaxed text-slate-500">
          {t('welcome.termsPre')}{' '}
          <a href="/terms.html" target="_blank" rel="noreferrer" className="font-semibold text-slate-700 underline underline-offset-2">
            {t('welcome.terms')}
          </a>{' '}
          {t('welcome.and')}{' '}
          <a href="/privacy.html" target="_blank" rel="noreferrer" className="font-semibold text-slate-700 underline underline-offset-2">
            {t('welcome.privacy')}
          </a>
          . {t('welcome.seeAlso')}{' '}
          <a href="/privacy.html#cookies" target="_blank" rel="noreferrer" className="font-semibold text-slate-700 underline underline-offset-2">
            {t('welcome.cookie')}
          </a>
          .
        </p>
      </div>
    </div>
  );
}
