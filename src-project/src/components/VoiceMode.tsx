import React, { useEffect } from 'react';
import { ChevronDown, Keyboard, Mic, MicOff, X } from 'lucide-react';

interface VoiceModeProps {
  isListening: boolean;
  isSpeaking: boolean;
  audioLevel: number;
  transcript: string;
  onToggleListening: () => void;
  onEnd: () => void;
  onTypeInstead: () => void;
}

/**
 * Full-screen voice mode (Variant B + Variant A's orb halo carried over).
 * The orb is the one place a heavier effect is affordable — a single
 * full-screen surface. Red system only: deep-black room, red volumetric orb,
 * red controls. Tap the orb to interrupt (stops speech / listening).
 */
export const VoiceMode: React.FC<VoiceModeProps> = ({
  isListening,
  isSpeaking,
  audioLevel,
  transcript,
  onToggleListening,
  onEnd,
  onTypeInstead,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onEnd();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onEnd]);

  const stateLabel = isSpeaking ? 'Speaking…' : isListening ? 'Listening…' : 'Tap the orb to talk';
  const scale = 1 + Math.min(audioLevel, 1) * 0.06;

  return (
    <div
      data-testid="voice-mode"
      className="fixed inset-0 z-[70] flex flex-col items-center px-6 pt-5 pb-8 overflow-hidden"
      style={{ background: 'linear-gradient(178deg, #0C0F15 0%, #030306 55%, #030306 100%)' }}
    >
      <header className="w-full flex items-center justify-between font-bold text-[#F8FAFC]">
        <button
          onClick={onEnd}
          className="w-9 h-9 grid place-items-center rounded-full hover:bg-white/10 transition-colors cursor-pointer"
          aria-label="Close voice mode"
        >
          <ChevronDown size={20} />
        </button>
        <span>Voice mode</span>
        <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#3B82F6]">
          <span className={`w-2 h-2 rounded-full bg-[#2563EB] ${isListening || isSpeaking ? 'animate-pulse' : ''}`} />
          LIVE
        </span>
      </header>

      {/* Orb stage — halo + rings carried over from Variant A */}
      <div className="relative w-[280px] h-[280px] mt-[5vh] grid place-items-center">
        <div
          className="absolute w-[250px] h-[250px] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(37,99,235,0.34), rgba(37,99,235,0.10) 48%, transparent 70%)',
            filter: 'blur(8px)',
          }}
          aria-hidden="true"
        />
        <div className="absolute w-[224px] h-[224px] rounded-full border border-[#2563EB]/40" aria-hidden="true" />
        <div className="absolute w-[272px] h-[272px] rounded-full border border-white/10" aria-hidden="true" />
        <button
          onClick={onToggleListening}
          aria-label={isListening ? 'Stop listening' : 'Start listening'}
          className="voice-orb relative w-[172px] h-[172px] rounded-full cursor-pointer"
          style={{
            transform: `scale(${scale})`,
            background:
              'radial-gradient(circle at 32% 26%, #FFD9DC 0%, #3B82F6 34%, #A30D22 62%, #2B0208 100%)',
            boxShadow:
              '0 30px 80px rgba(37,99,235,0.40), 0 18px 50px rgba(0,0,0,0.6), inset -18px -24px 50px rgba(0,0,0,0.5), inset 12px 14px 34px rgba(255,255,255,0.35)',
          }}
        >
          <span
            className="absolute rounded-full pointer-events-none"
            style={{
              inset: '28%',
              background:
                'radial-gradient(circle at 40% 32%, rgba(255,255,255,0.85), rgba(255,220,130,0.25) 55%, transparent 72%)',
              filter: 'blur(2px)',
            }}
            aria-hidden="true"
          />
          <span
            className="absolute rounded-full pointer-events-none"
            style={{
              top: '16%',
              left: '20%',
              width: '34%',
              height: '20%',
              background: 'rgba(255,255,255,0.5)',
              filter: 'blur(10px)',
              transform: 'rotate(-24deg)',
            }}
            aria-hidden="true"
          />
        </button>
      </div>

      <p className="font-serif-display text-[28px] text-[#F8FAFC] mt-2">{stateLabel}</p>
      <p className="text-[#94A3B8] text-center leading-relaxed max-w-[320px] mt-2.5 text-[15px] min-h-[48px]">
        {transcript
          ? `“${transcript}”`
          : isSpeaking
            ? 'Tap the orb to interrupt.'
            : 'Say anything — ask a question, dictate a note, or just talk.'}
      </p>

      {/* Waveform */}
      <div className="flex gap-[5px] items-center h-[30px] mt-4" aria-hidden="true">
        {[22, 12, 28, 14, 22, 12, 26, 14, 22].map((h, i) => (
          <span
            key={i}
            className="voice-wave-bar w-1 rounded-full bg-[#60A5FA]"
            style={{
              height: `${h}px`,
              animationDelay: `${(i % 4) * 0.15}s`,
              animationPlayState: isListening || isSpeaking ? 'running' : 'paused',
            }}
          />
        ))}
      </div>
      <p className="text-xs text-[#94A3B8] mt-3.5">Tap the orb to interrupt · Voice counts toward your weekly meter</p>

      <div className="mt-auto flex gap-6 items-end">
        <button
          onClick={onToggleListening}
          className="flex flex-col items-center gap-1 w-[62px] h-[62px] rounded-full justify-center glass-chrome text-[#F8FAFC] cursor-pointer"
          aria-label={isListening ? 'Mute microphone' : 'Unmute microphone'}
        >
          {isListening ? <Mic size={19} /> : <MicOff size={19} />}
          <small className="text-[10px] text-[#94A3B8]">{isListening ? 'Mute' : 'Muted'}</small>
        </button>
        <button
          onClick={onEnd}
          className="flex flex-col items-center gap-1 w-[70px] h-[70px] rounded-full justify-center text-white font-bold cursor-pointer"
          style={{
            background: 'radial-gradient(circle at 32% 28%, #60A5FA, #2563EB 58%, #1E3A8A)',
            boxShadow: '0 14px 30px rgba(37,99,235,0.35), inset 0 1px 0 rgba(255,255,255,0.5)',
          }}
          aria-label="End voice mode"
        >
          <X size={20} />
          <small className="text-[10px]">End</small>
        </button>
        <button
          onClick={onTypeInstead}
          className="flex flex-col items-center gap-1 w-[62px] h-[62px] rounded-full justify-center glass-chrome text-[#F8FAFC] cursor-pointer"
          aria-label="Type instead"
        >
          <Keyboard size={19} />
          <small className="text-[10px] text-[#94A3B8]">Type</small>
        </button>
      </div>
    </div>
  );
};
