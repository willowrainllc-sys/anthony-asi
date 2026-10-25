/*
 * AresVisual — the rendered face of "your computer, working for you"
 * (connector-card amendment, Oct 24 2026; direction set by the owner's
 * approved concept: a rendered Ant head — black/red AA identity —
 * glancing inside a dark obsidian frame, live state pill overlapping
 * the frame corner). This is the in-build vector production of that
 * direction: domed armored cranium, antennae, mandible, one glowing
 * red eye — drawn as inline SVG, no image assets, no shipped concept art.
 *
 * The eye carries the rebuild's glance language (same CSS system as
 * the Ant heads), driven by REAL state passed in by the surface:
 *   idle      slow glance — waiting / standing by
 *   thinking  eye drifts up/side — a check or sign-in is in flight
 *   working   steady sweep — a task is running
 *   done      settled + soft squash — connected / finished
 *   attention locked-on + amber ring — needs the owner
 * Transform/opacity only; prefers-reduced-motion stills it.
 */

export type AresState = 'idle' | 'thinking' | 'working' | 'done' | 'attention';

const RING_SPEED: Record<AresState, string> = {
  idle: '38s',
  thinking: '20s',
  working: '9s',
  done: '46s',
  attention: '16s',
};

export default function AresVisual({
  state = 'idle',
  variant = 'hero',
}: {
  state?: AresState;
  variant?: 'hero' | 'mini';
}) {
  if (variant === 'mini') {
    return (
      <span
        className="relative inline-flex shrink-0 overflow-hidden rounded-[14px]"
        style={{
          width: 46,
          height: 46,
          background:
            'radial-gradient(circle at 38% 30%, rgba(220,38,38,0.28), rgba(7,9,17,1) 72%)',
          border: '1px solid rgba(59,130,246,0.4)',
        }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 100 100" width={46} height={46}>
          {/* antennae */}
          <path d="M38 26 C30 12 20 10 14 14" fill="none" stroke="#1F2937" strokeWidth="5" strokeLinecap="round" />
          <path d="M60 22 C58 8 66 2 74 4" fill="none" stroke="#1F2937" strokeWidth="5" strokeLinecap="round" />
          {/* head */}
          <circle cx="50" cy="56" r="34" fill="#0B0E14" stroke="#374151" strokeWidth="2" />
          <ellipse cx="38" cy="42" rx="13" ry="8" fill="#fff" opacity="0.14" />
          {/* the red eye, glancing */}
          <g className={`ant-eyes ant-eyes--${state}`}>
            <circle cx="40" cy="56" r="8.5" fill="#DC2626" />
            <circle cx="40" cy="56" r="3.6" fill="#FECACA" />
          </g>
          <circle cx="63" cy="60" r="4.5" fill="#fff" opacity="0.9" />
        </svg>
      </span>
    );
  }

  const ringStroke = state === 'attention' ? '#F59E0B' : '#2563EB';
  return (
    <div
      className="relative w-full overflow-hidden rounded-[18px]"
      style={{
        aspectRatio: '16 / 8.6',
        background:
          'radial-gradient(430px 210px at 30% 0%, rgba(220,38,38,0.13), transparent 65%), radial-gradient(420px 200px at 78% 0%, rgba(29,78,216,0.26), transparent 70%), linear-gradient(180deg, #070911 0%, #030306 100%)',
        border: '1px solid rgba(59,130,246,0.32)',
      }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 320 172" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id="ares-head-glow" cx="0.42" cy="0.4" r="0.6">
            <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#3B82F6" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="ares-eye-glow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0%" stopColor="#EF4444" stopOpacity="0.95" />
            <stop offset="55%" stopColor="#DC2626" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#DC2626" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="ares-shell" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1B2231" />
            <stop offset="58%" stopColor="#0B0E14" />
            <stop offset="100%" stopColor="#05070A" />
          </linearGradient>
        </defs>

        {/* grid floor */}
        <g stroke="rgba(59,130,246,0.15)" strokeWidth="1">
          <path d="M0 140 H320" />
          <path d="M0 152 H320" />
          <path d="M0 164 H320" />
          <path d="M112 132 L88 172" />
          <path d="M162 132 L162 172" />
          <path d="M212 132 L238 172" />
        </g>
        <ellipse cx="158" cy="86" rx="126" ry="80" fill="url(#ares-head-glow)" />

        {/* orbit ring behind the head */}
        <g
          className="ares-ring"
          style={{ animationDuration: RING_SPEED[state], transformOrigin: '160px 84px' }}
        >
          <ellipse cx="160" cy="84" rx="118" ry="46" fill="none" stroke={ringStroke} strokeOpacity="0.38" strokeWidth="1.4" strokeDasharray="3 7" />
          <circle cx="278" cy="84" r="4" fill="#93C5FD" />
          <circle cx="42" cy="84" r="3" fill="#2563EB" />
        </g>

        {/* ===== the Ant head — profile, glancing left ===== */}
        <g>
          {/* neck + shoulder hint */}
          <path d="M196 118 L226 118 L238 148 L188 148 Z" fill="#0B0E14" stroke="#26314A" strokeWidth="1.6" />
          <circle cx="216" cy="132" r="7" fill="#111827" stroke="#3B82F6" strokeWidth="1.6" />
          {/* antennae */}
          <path d="M138 44 C128 20 108 10 92 16" fill="none" stroke="#111827" strokeWidth="7" strokeLinecap="round" />
          <path d="M138 44 C128 20 108 10 92 16" fill="none" stroke="#374151" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
          <path d="M176 34 C176 12 190 2 206 6" fill="none" stroke="#111827" strokeWidth="7" strokeLinecap="round" />
          <path d="M176 34 C176 12 190 2 206 6" fill="none" stroke="#374151" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
          <circle cx="92" cy="16" r="4.4" fill="#1F2937" />
          <circle cx="206" cy="6" r="4.4" fill="#1F2937" />
          {/* cranium dome */}
          <path
            d="M96 96 C88 58 116 30 156 28 C198 26 226 52 224 88 C222 116 198 132 164 132 C128 132 102 122 96 96 Z"
            fill="url(#ares-shell)"
            stroke="#2A3448"
            strokeWidth="1.8"
          />
          {/* red rim light, left edge */}
          <path d="M100 92 C94 62 116 38 148 31" fill="none" stroke="#DC2626" strokeWidth="2.6" strokeLinecap="round" opacity="0.85" />
          {/* royal rim light, right edge */}
          <path d="M196 36 C218 50 226 68 224 90" fill="none" stroke="#3B82F6" strokeWidth="2.2" strokeLinecap="round" opacity="0.8" />
          {/* panel lines */}
          <path d="M118 62 C140 48 176 46 202 60" fill="none" stroke="rgba(147,197,253,0.22)" strokeWidth="1.4" />
          <path d="M112 108 C140 120 182 120 206 106" fill="none" stroke="rgba(147,197,253,0.14)" strokeWidth="1.4" />
          {/* specular sweep */}
          <ellipse cx="140" cy="48" rx="30" ry="12" fill="#fff" opacity="0.1" transform="rotate(-14 140 48)" />
          {/* mandible */}
          <path d="M100 104 C88 112 84 126 90 140 C98 132 104 122 106 112 Z" fill="#0B0E14" stroke="#374151" strokeWidth="1.6" />
          <path d="M118 122 C112 132 112 142 118 150 C124 140 126 130 124 122 Z" fill="#0B0E14" stroke="#374151" strokeWidth="1.6" />
          {/* THE EYE — almond socket, glowing red core that glances */}
          <path
            d="M104 82 C118 68 146 66 158 78 C146 92 118 94 104 82 Z"
            fill="#05070A"
            stroke="#451A1A"
            strokeWidth="1.6"
          />
          <ellipse cx="131" cy="80" rx="27" ry="17" fill="url(#ares-eye-glow)" />
          <g className={`ant-eyes ant-eyes--${state}`}>
            <g className="ant-eyes-inner">
              <circle cx="128" cy="80" r="7.6" fill="#EF4444" />
              <circle cx="128" cy="80" r="3.1" fill="#FECACA" />
            </g>
          </g>
          {/* small secondary sensor eye */}
          <circle cx="186" cy="86" r="4.6" fill="#E5E7EB" opacity="0.92" />
          <circle cx="186" cy="86" r="9" fill="none" stroke="rgba(147,197,253,0.35)" strokeWidth="1.2" />
        </g>

        {/* status beacon */}
        <circle
          cx="160"
          cy="160"
          r="3.4"
          fill={state === 'attention' ? '#F59E0B' : state === 'done' ? '#34D399' : '#60A5FA'}
        >
          {state === 'working' && (
            <animate attributeName="opacity" values="1;0.25;1" dur="1.1s" repeatCount="indefinite" />
          )}
        </circle>
      </svg>
      <span className="absolute left-3 top-2.5 text-[9.5px] font-extrabold uppercase tracking-[0.22em] text-royal-300/90">
        ARES · Computer
      </span>
      <span className="absolute bottom-2.5 left-3 text-[9.5px] font-bold uppercase tracking-[0.18em] text-slate-500">
        Willow Rain Co
      </span>
    </div>
  );
}
