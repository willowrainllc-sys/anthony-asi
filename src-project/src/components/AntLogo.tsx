import React from 'react';

interface AntLogoProps {
  className?: string;
  /** Font size of the wordmark in px. */
  size?: number;
  glow?: boolean;
}

/**
 * ANTASi wordmark: "ANT" in white, "ASi" in royal blue (mockup build —
 * the app UI's accent is Royal Blue #2563EB; the red wordmark lives on
 * the desktop hero board only).
 */
export const AntLogo: React.FC<AntLogoProps> = ({ className = '', size = 27 }) => {
  return (
    <span
      data-testid="wordmark"
      className={`inline-block select-none whitespace-nowrap leading-none ${className}`}
      style={{ fontSize: size, fontWeight: 900, letterSpacing: '0.01em', color: 'var(--text)' }}
      aria-label="ANTASi"
    >
      ANT<span style={{ color: 'var(--royal-soft)' }}>ASi</span>
    </span>
  );
};

/** The mockup's glowing royal-blue 'M' emblem (sidebar / headers / splash). */
export const MEmblem: React.FC<{ size?: number }> = ({ size = 36 }) => (
  <span
    className="m-emblem relative flex items-center justify-center rounded-xl bg-obsidian-950 border border-royal-400/50 shrink-0"
    style={{ width: size, height: size, boxShadow: '0 0 18px rgba(37,99,235,0.65)' }}
    aria-hidden="true"
  >
    <span
      className="font-black bg-gradient-to-r from-royal-600 via-royal-400 to-white bg-clip-text text-transparent"
      style={{ fontSize: Math.round(size * 0.58) }}
    >
      M
    </span>
  </span>
);

/** The mockup's glowing robot avatar (visor + eyes), pure CSS/divs. */
export const RobotAvatar: React.FC<{ size?: number }> = ({ size = 36 }) => (
  <span
    className="rounded-full bg-gradient-to-b from-royal-400 to-royal-800 p-[1.5px] robot-avatar-glow shrink-0 inline-block"
    style={{ width: size, height: size }}
    aria-hidden="true"
  >
    <span className="robot-face w-full h-full rounded-full bg-obsidian-950 flex flex-col items-center justify-center relative overflow-hidden">
      <span
        className="rounded-full bg-royal-950 border border-royal-400/80 flex items-center justify-center shadow-[inset_0_0_6px_#3b82f6]"
        style={{ width: size * 0.66, height: size * 0.38, gap: size * 0.16 }}
      >
        <span className="rounded-full bg-sky-300 shadow-[0_0_6px_#7dd3fc]" style={{ width: size * 0.15, height: size * 0.15 }} />
        <span className="rounded-full bg-sky-300 shadow-[0_0_6px_#7dd3fc]" style={{ width: size * 0.15, height: size * 0.15 }} />
      </span>
      <span
        className="rounded-t-full bg-gradient-to-r from-royal-600 to-royal-400"
        style={{ width: size * 0.44, height: size * 0.16, marginTop: 2 }}
      />
    </span>
  </span>
);

/** Small round avatar-style mark used in message headers. */
export const AntMark: React.FC<{ size?: number }> = ({ size = 26 }) => <RobotAvatar size={size} />;
