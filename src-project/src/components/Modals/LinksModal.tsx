import React from 'react';
import { X, ExternalLink, Disc, Coins, Building2, Sparkles, ArrowRight, ShieldCheck, Zap } from 'lucide-react';
import { AntLogo } from '../AntLogo';

export type LinkType = 'episodes' | 'antcoin' | 'willowrain';

interface LinksModalProps {
  type: LinkType | null;
  onClose: () => void;
}

export const LinksModal: React.FC<LinksModalProps> = ({ type, onClose }) => {
  if (!type) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fadeIn">
      <div
        className="relative w-full max-w-2xl bg-[#070911] border border-white/30 rounded-2xl shadow-2xl shadow-black/60 overflow-hidden text-[#F8FAFC] max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Storm electric top bar */}
        <div className="h-1 w-full bg-gradient-to-r from-[#1E3A8A] via-[#2563EB] to-[#93C5FD]" />

        {/* Modal Header */}
        <div className="flex items-center justify-between p-5 border-b border-white/15 bg-[#070911]">
          <div className="flex items-center gap-3">
            <AntLogo size={34} />
            <div>
              <span className="text-[11px] font-mono uppercase tracking-widest text-[#2563EB] font-semibold block">
                Anthony Asi Ecosystem
              </span>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                {type === 'episodes' && (
                  <>
                    <Disc className="text-[#2563EB]" size={20} />
                    ANTHONY AI Episodes
                  </>
                )}
                {type === 'antcoin' && (
                  <>
                    <Coins className="text-[#93C5FD]" size={20} />
                    AntCoin ($ANT)
                  </>
                )}
                {type === 'willowrain' && (
                  <>
                    <Building2 className="text-[#2563EB]" size={20} />
                    Willow Rain Company
                  </>
                )}
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-sm leading-relaxed">
          {type === 'episodes' && (
            <>
              <div className="p-4 rounded-xl bg-[#2563EB]/10 border border-white/20 text-[#F8FAFC]">
                <p className="font-medium text-[#F8FAFC] mb-1">
                  The Anthony Asi Audio & Video Dispatch
                </p>
                <p className="text-xs text-[#94A3B8]">
                  The series is in production now — nothing here streams yet. Episode One is being built first, and when the trailer is ready, it drops here first.
                </p>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-mono uppercase tracking-wider text-[#94A3B8] font-semibold">
                  Episode Slate
                </h4>

                {[
                  {
                    ep: 'EP 01',
                    title: 'Execution Over Talk: Building Without Corporate Slop',
                    status: 'In Production',
                    desc: 'Anthony breaks down why speed and direct technical craftsmanship beat bureaucracy every single time.',
                  },
                  {
                    ep: 'EP 02',
                    title: 'The Storm Engine: Local Reasoning Meets Cloud Gemini',
                    status: 'In Production',
                    desc: 'Deep dive into low-latency multimodal architectures, voice synthesis, and real-time builder workflows.',
                  },
                  {
                    ep: 'EP 03',
                    title: 'From Colony to Code: The Ant Philosophy of Scaling',
                    status: 'Upcoming',
                    desc: 'How decentralized micro-agents communicate, synchronize, and execute parallel engineering missions.',
                  },
                ].map((item, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl bg-[#070911] border border-white/15 hover:border-[#2563EB]/40 transition-all flex items-start justify-between gap-4 group"
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-white/20 text-[#93C5FD] border border-white/30">
                          {item.ep}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${
                            item.status === 'In Production'
                              ? 'bg-[#2563EB]/20 text-[#93C5FD] border-[#2563EB]/30'
                              : 'bg-slate-500/20 text-[#F8FAFC] border-slate-500/30'
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>
                      <h5 className="font-semibold text-[#F8FAFC] group-hover:text-[#93C5FD] transition-colors">
                        {item.title}
                      </h5>
                      <p className="text-xs text-[#94A3B8] mt-1">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {type === 'antcoin' && (
            <>
              <div className="p-4 rounded-xl bg-gradient-to-br from-[#2563EB]/10 via-white/10 to-white/10 border border-[#2563EB]/30">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono text-[#93C5FD] font-bold flex items-center gap-1.5">
                    <Coins size={16} /> $ANT • INSIDE THE STORY
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] bg-[#2563EB]/20 text-[#93C5FD] border border-[#2563EB]/30 font-medium">
                    Story Lore
                  </span>
                </div>
                <p className="text-xs text-[#F8FAFC]">
                  AntCoin is the currency of the ant colony inside the ANTHONY AI story world — the coin the characters earn, trade, and build with in the episodes and shorts. It's a piece of the fiction fans meet on screen, not a financial product: there is nothing here to buy, stake, or trade.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-[#070911] border border-white/15 text-center">
                  <span className="text-[10px] font-mono text-[#94A3B8] uppercase block">World</span>
                  <span className="text-base font-bold text-white font-mono">ANTHONY AI</span>
                </div>
                <div className="p-3 rounded-xl bg-[#070911] border border-white/15 text-center">
                  <span className="text-[10px] font-mono text-[#94A3B8] uppercase block">Role</span>
                  <span className="text-base font-bold text-[#2563EB] font-mono">Colony Currency</span>
                </div>
                <div className="p-3 rounded-xl bg-[#070911] border border-white/15 text-center">
                  <span className="text-[10px] font-mono text-[#94A3B8] uppercase block">Status</span>
                  <span className="text-base font-bold text-[#93C5FD] font-mono">Story Lore</span>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div className="p-3 rounded-lg bg-[#030306] border border-white/10 flex items-center justify-between">
                  <span className="text-[#94A3B8] font-mono">Where it lives:</span>
                  <span className="text-[#F8FAFC]">Inside the ANTHONY AI episodes & shorts</span>
                </div>
                <div className="p-3 rounded-lg bg-[#030306] border border-white/10 flex items-center justify-between">
                  <span className="text-[#94A3B8] font-mono">Real-world version:</span>
                  <span className="text-[#F8FAFC]">None — story lore, not a coin for sale</span>
                </div>
              </div>
            </>
          )}

          {type === 'willowrain' && (
            <>
              <div className="p-4 rounded-xl bg-gradient-to-r from-[#070911] to-[#1A2029] border border-white/25">
                <div className="flex items-center gap-2 mb-2">
                  <ShieldCheck className="text-[#2563EB]" size={18} />
                  <span className="font-bold text-white text-base">Willow Rain Company</span>
                </div>
                <p className="text-xs text-[#F8FAFC] leading-relaxed">
                  Willow Rain Company is the innovation studio and parent enterprise developing sovereign AI assistants, resilient distributed systems, and modern digital craft.
                </p>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-mono uppercase tracking-wider text-[#94A3B8] font-semibold">
                  Core Pillars
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-[#070911] border border-white/15">
                    <span className="font-semibold text-[#93C5FD] block mb-1 flex items-center gap-1.5">
                      <Zap size={14} /> Sovereign Intelligence
                    </span>
                    <p className="text-[#94A3B8] text-[11.5px]">
                      Building AI tools tailored for high-agency builders, engineers, and founders.
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#070911] border border-white/15">
                    <span className="font-semibold text-[#93C5FD] block mb-1 flex items-center gap-1.5">
                      <Sparkles size={14} /> Pragmatic Engineering
                    </span>
                    <p className="text-[#94A3B8] text-[11.5px]">
                      Zero bloatware, robust full-stack reliability, and uncompromising speed.
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#030306] border border-white/10 space-y-1.5 text-xs">
                  <div className="flex justify-between items-center text-[#94A3B8]">
                    <span>Contact Inquiry:</span>
                    <span className="text-[#93C5FD] font-mono font-medium">willow.rain.llc@gmail.com</span>
                  </div>
                  <div className="flex justify-between items-center text-[#94A3B8]">
                    <span>Headquarters:</span>
                    <span className="text-[#F8FAFC]">Mabelvale, Arkansas, USA</span>
                  </div>
                  <div className="flex justify-between items-center text-[#94A3B8]">
                    <span>Flagship Product:</span>
                    <span className="text-[#F8FAFC] font-semibold">Anthony Asi Builder AI</span>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-[#030306] border-t border-white/15 flex items-center justify-between text-xs text-[#94A3B8]">
          <span className="flex items-center gap-1.5 text-[#94A3B8]">
            <Sparkles size={14} className="text-[#2563EB]" />
            Official Anthony Asi Verified Link
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#93C5FD] text-[#030306] font-semibold transition-all cursor-pointer shadow-lg shadow-[#2563EB]/25"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
