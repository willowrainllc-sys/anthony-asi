import type { AntShape } from '../lib/ants';

/*
 * AntAvatar — the Ant HEAD system (Amendment 10 + addenda, Oct 24
 * 2026). The owner rejected flat blobs ("They don't look like any
 * heads — fix"), then picked the head himself (his reference: a
 * glossy black ant head, front-on — big oval eyes, bent antennae,
 * small mandibles) and ordered "This but colors," then FULL bright
 * color, then "kill the discs": no medallion, no coin, no frame —
 * the head IS the shape, frameless, big enough that eyes / antennae
 * / mandibles read at arm's length.
 *
 * THE SET: one render per colorway, produced through the media
 * pipeline from the owner's picked head (generation logged in
 * grokbot-rebuild/images-src/SOURCES.md):
 *   head-chief.webp   glossy black — Chief, and the master identity
 *   head-royal.webp   Inbox blue · head-violet.webp  Poster purple
 *   head-emerald.webp Sales green · head-teal.webp   Support teal
 *   head-amber.webp   Money amber · head-red.webp    Collections red
 *   head-sky.webp     Shop sky
 * Every render sits on pure white and fills its frame, so on the
 * white welcome field the heads are literally frameless, and on the
 * dark app skin they read as bright, legible character tiles — no
 * dark disc anywhere. The remaining palette colors derive from the
 * nearest render with a small filter (orange/pink/slate/deep-amber).
 *
 * LIVING HEADS: the raster has no separate eyes to move, so the
 * glance is a micro head-turn — the whole head subtly rotates /
 * shifts by mood (transform-only), plus the wrapper bob and the
 * attention pulse. prefers-reduced-motion stills it all. Mood
 * timings live in index.css (.ant-head-img--*).
 */

export type AntMood = 'idle' | 'thinking' | 'working' | 'attention' | 'done';

const HEAD_FILES: Record<string, { src: string; filter?: string }> = {
  '#111827': { src: '/images/heads/head-chief.webp' }, // chief — black
  '#2563EB': { src: '/images/heads/head-royal.webp' }, // inbox — royal blue
  '#7C3AED': { src: '/images/heads/head-violet.webp' }, // poster — violet
  '#059669': { src: '/images/heads/head-emerald.webp' }, // sales — emerald
  '#0D9488': { src: '/images/heads/head-teal.webp' }, // support — teal
  '#D97706': { src: '/images/heads/head-amber.webp' }, // amber
  '#B45309': { src: '/images/heads/head-amber.webp', filter: 'saturate(1.18)' }, // money — deep amber (no brightness: it would grey the white field into a visible tile)
  '#EA580C': { src: '/images/heads/head-amber.webp', filter: 'hue-rotate(-10deg) saturate(1.12)' }, // orange
  '#DC2626': { src: '/images/heads/head-red.webp' }, // collections — red
  '#DB2777': { src: '/images/heads/head-red.webp', filter: 'hue-rotate(38deg) saturate(1.05)' }, // pink
  '#0284C7': { src: '/images/heads/head-sky.webp' }, // shop — sky
  '#64748B': { src: '/images/heads/head-chief.webp', filter: 'saturate(0.25) brightness(1.3)' }, // slate
};

export function headFor(color: string): { src: string; filter?: string } {
  return HEAD_FILES[color.toUpperCase()] ?? HEAD_FILES[color] ?? HEAD_FILES['#111827'];
}

export default function AntAvatar({
  color,
  size = 44,
  chief = false,
  paused = false,
  mood = 'idle',
  className = '',
}: {
  /** legacy blob shape — accepted for call-site compatibility; the
   *  rendered head replaced shapes (Amendment 10). */
  shape?: AntShape;
  color: string;
  size?: number;
  chief?: boolean;
  paused?: boolean;
  /** living-head state; ignored on small avatars */
  mood?: AntMood;
  className?: string;
}) {
  const alive = size >= 36 && !paused;
  const head = headFor(color);
  const filter = [head.filter, paused ? 'saturate(0.35)' : undefined].filter(Boolean).join(' ') || undefined;
  return (
    <span
      className={`relative inline-flex shrink-0 ${alive && size >= 44 ? 'ant-bob' : ''} ${
        alive && mood === 'attention' ? 'ant-attn' : ''
      } ${className}`}
      style={{ width: size, height: size, opacity: paused ? 0.5 : 1 }}
      aria-hidden="true"
    >
      <img
        src={head.src}
        alt=""
        width={size}
        height={size}
        draggable={false}
        className={`block select-none object-cover ${
          alive ? `ant-head-img ant-head-img--${mood}` : ''
        }`}
        style={{
          width: size,
          height: size,
          // Squircle tile — the render's own white field is the tile;
          // no disc, no ring, no dark frame behind the face.
          borderRadius: '26%',
          filter,
        }}
      />
      {chief && size <= 96 && (
        <span
          className="absolute -right-1 -top-1 grid place-items-center rounded-full text-[10px] leading-none text-white"
          style={{
            width: Math.min(24, Math.max(16, size * 0.38)),
            height: Math.min(24, Math.max(16, size * 0.38)),
            background: 'linear-gradient(135deg,#F59E0B,#D97706)',
            border: '2px solid var(--shell, #030306)',
          }}
        >
          ★
        </span>
      )}
    </span>
  );
}
