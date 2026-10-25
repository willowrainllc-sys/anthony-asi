import React from 'react';
import { X, ExternalLink, Disc, Coins, Building2, Sparkles, ShieldCheck, Zap, Youtube, ShoppingBag, Home, Globe, Mail } from 'lucide-react';
import { AntLogo } from '../AntLogo';
import AntCoinPanel from '../AntCoinPanel';

export type LinkType = 'episodes' | 'antcoin' | 'willowrain';

interface LinksModalProps {
  type: LinkType | null;
  onClose: () => void;
}

/*
 * Ecosystem link destinations — every URL below was verified live (HTTP 200)
 * on 2026-10-24 before being wired in:
 *   Episodes   → the family channel, Willow Rain Company LLC on YouTube
 *   Willow Rain→ the company store, the cleaning-services site, Obsidian City
 *   AntCoin    → the coin + the credits, per LINKSMODAL-CARD-V2 (which
 *                supersedes the Oct 24 patch — its "no AntCoin token has
 *                been minted" claim became false on Oct 25, 2026). The
 *                coin is the ecosystem's own token on BNB Chain (two
 *                owner-confirmed contracts; verification links only, no
 *                buy/stake/trade call to action). AntCoin Credits are a
 *                separate, closed-loop in-app system, not live yet.
 *                Facts: ~/workspace/antcoin-payments/wiring/antcoin-info.js
 *                is the single source of truth for both.
 */
const YOUTUBE_CHANNEL_URL = 'https://www.youtube.com/@willowrainco';
const STORE_URL = 'https://crazytownclothing.com';
const CLEANING_URL = 'https://willowraincompanycleaning.com';
const OBSIDIAN_URL = 'https://obsidian.city';
const CONTACT_EMAIL = 'willow.rain.llc@gmail.com';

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
                Anthony ASI Ecosystem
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
                    AntCoin Credits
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
                  The Anthony ASI Audio & Video Dispatch
                </p>
                <p className="text-xs text-[#94A3B8]">
                  The series is in production now. Episode One is being built first — follow the family channel below so you catch every drop the day it lands.
                </p>
              </div>

              <a
                href={YOUTUBE_CHANNEL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="p-4 rounded-xl bg-[#070911] border border-white/20 hover:border-[#2563EB]/60 transition-all flex items-center gap-4 group cursor-pointer"
              >
                <span className="shrink-0 w-11 h-11 rounded-xl bg-[#2563EB]/20 border border-[#2563EB]/30 flex items-center justify-center">
                  <Youtube className="text-[#93C5FD]" size={22} />
                </span>
                <span className="flex-1">
                  <span className="font-semibold text-[#F8FAFC] group-hover:text-[#93C5FD] transition-colors block">
                    Watch the family channel — Willow Rain Company LLC on YouTube
                  </span>
                  <span className="text-xs text-[#94A3B8] block mt-0.5">
                    The family's episodes, adventures, and shorts live there. New videos drop on the channel first.
                  </span>
                </span>
                <ExternalLink className="text-[#94A3B8] group-hover:text-[#93C5FD] transition-colors shrink-0" size={18} />
              </a>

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
                    className="p-3.5 rounded-xl bg-[#070911] border border-white/15 flex items-start justify-between gap-4"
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
                      <h5 className="font-semibold text-[#F8FAFC]">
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
              {/* Block 1 — the coin (LINKSMODAL-CARD-V2; facts copied from
                  wiring/antcoin-info.js, the single source of truth) */}
              <div className="p-4 rounded-xl bg-[#070911] border border-white/20">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono text-[#93C5FD] font-bold flex items-center gap-1.5">
                    <Coins size={16} /> ANTCOIN — THE ECOSYSTEM COIN
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] bg-white/10 text-[#F8FAFC] border border-white/20 font-medium">
                    BNB Chain
                  </span>
                </div>
                <p className="text-xs text-[#F8FAFC] mb-3">
                  AntCoin is the Willow Rain ecosystem's own token on BNB Chain. It exists as two contracts, both ours:
                </p>
                <div className="space-y-2 text-xs">
                  <div className="p-3 rounded-lg bg-[#030306] border border-white/10">
                    <span className="font-semibold text-[#F8FAFC] block">Live-pool AntCoin — 1,000,000,000 supply</span>
                    <span className="font-mono text-[#93C5FD] break-all block mt-0.5">0x00cf89ae8ce6283583fa6d25f548b57b0b334444</span>
                    <span className="text-[#94A3B8] block mt-0.5">
                      The contract with the active PancakeSwap pool.{' '}
                      <a href="https://dexscreener.com/bsc/0x1837592e41e930ce3a0f53b11f1c34e774d5b131" target="_blank" rel="noopener noreferrer" className="text-[#93C5FD] hover:text-white underline underline-offset-2">View the live pair</a>
                      {' · '}
                      <a href="https://bscscan.com/token/0x00cf89ae8ce6283583fa6d25f548b57b0b334444" target="_blank" rel="noopener noreferrer" className="text-[#93C5FD] hover:text-white underline underline-offset-2">Contract on BscScan</a>
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-[#030306] border border-white/10">
                    <span className="font-semibold text-[#F8FAFC] block">Original AntCoin — 20,000,000 supply</span>
                    <span className="font-mono text-[#93C5FD] break-all block mt-0.5">0xf8da146144a1c207479320c410132b2772fcffc3</span>
                    <span className="text-[#94A3B8] block mt-0.5">
                      The first AntCoin contract; its pool is quiet.{' '}
                      <a href="https://bscscan.com/token/0xf8da146144a1c207479320c410132b2772fcffc3" target="_blank" rel="noopener noreferrer" className="text-[#93C5FD] hover:text-white underline underline-offset-2">Contract on BscScan</a>
                    </span>
                  </div>
                </div>
                <p className="text-xs text-[#94A3B8] mt-3">
                  Shown for information only — not financial advice, and no promise about price, value, conversion, or returns.
                </p>
              </div>

              {/* Block 2 — the credits (LINKSMODAL-CARD-V2, verbatim copy;
                  replaces the Oct 24 patch paragraph in full) */}
              <div className="p-4 rounded-xl bg-gradient-to-br from-[#2563EB]/10 via-white/10 to-white/10 border border-[#2563EB]/30">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono text-[#93C5FD] font-bold flex items-center gap-1.5">
                    <Coins size={16} /> ANTCOIN CREDITS — IN-APP ONLY
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] bg-[#2563EB]/20 text-[#93C5FD] border border-[#2563EB]/30 font-medium">
                    In Development
                  </span>
                </div>
                <p className="text-xs text-[#F8FAFC]">
                  AntCoin Credits are a closed-loop credit system for the Willow Rain apps (Anthony Asi, flik Mobile, My Town 360) and stores, earned and spent in-house. The ledger behind the credits is built and in testing; credits are not live in the apps yet, and no balances exist until the in-app launch. Credits are not the coin: they cannot be bought, sold, traded, staked, withdrawn, cashed out, or converted into the token — and nothing here promises future value.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-[#070911] border border-white/15 text-center">
                  <span className="text-[10px] font-mono text-[#94A3B8] uppercase block">Ecosystem</span>
                  <span className="text-base font-bold text-white font-mono">Willow Rain</span>
                </div>
                <div className="p-3 rounded-xl bg-[#070911] border border-white/15 text-center">
                  <span className="text-[10px] font-mono text-[#94A3B8] uppercase block">Role</span>
                  <span className="text-base font-bold text-[#2563EB] font-mono">In-House Credits</span>
                </div>
                <div className="p-3 rounded-xl bg-[#070911] border border-white/15 text-center">
                  <span className="text-[10px] font-mono text-[#94A3B8] uppercase block">Status</span>
                  <span className="text-base font-bold text-[#93C5FD] font-mono">In Development</span>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div className="p-3 rounded-lg bg-[#030306] border border-white/10 flex items-center justify-between gap-3">
                  <span className="text-[#94A3B8] font-mono shrink-0">Where they'll live:</span>
                  <span className="text-[#F8FAFC] text-right">Inside Willow Rain apps & stores — a closed loop</span>
                </div>
                <div className="p-3 rounded-lg bg-[#030306] border border-white/10 flex items-center justify-between gap-3">
                  <span className="text-[#94A3B8] font-mono shrink-0">Credits on a blockchain:</span>
                  <span className="text-[#F8FAFC] text-right">No — credits are an in-app ledger, separate from the coin</span>
                </div>
                <div className="p-3 rounded-lg bg-[#030306] border border-white/10 flex items-center justify-between gap-3">
                  <span className="text-[#94A3B8] font-mono shrink-0">Credits for sale:</span>
                  <span className="text-[#F8FAFC] text-right">No — earned and spent in-house only</span>
                </div>
              </div>

              <p className="text-xs text-[#94A3B8] leading-relaxed">
                When AntCoin Credits launch, they launch inside the apps first — and this card will say so.
              </p>

              {/* AntCoin panel (wiring/aa/AntCoinPanel.tsx, per
                  AA-SURFACE-SPEC: Ecosystem/Links surface, next to the
                  Credits card). Engine not yet hosted, so it renders its
                  honest prelaunch state — no balance is ever invented. */}
              <div className="p-4 rounded-xl bg-[#070911] border border-white/15 [&_h3]:text-sm [&_h3]:font-bold [&_h3]:text-white [&_h3]:mb-1.5 [&_p]:text-xs [&_p]:text-[#CBD5E1] [&_p]:leading-relaxed [&_a]:text-[#93C5FD] [&_a]:underline [&_a]:underline-offset-2 [&_code]:font-mono [&_code]:text-[#93C5FD] [&_code]:break-all [&_section>div]:mb-4 [&_section>div:last-child]:mb-0">
                <AntCoinPanel credits={{ status: 'prelaunch' }} />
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
                  Willow Rain Company is the innovation studio and parent enterprise developing independent AI assistants, resilient distributed systems, and modern digital craft.
                </p>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-mono uppercase tracking-wider text-[#94A3B8] font-semibold">
                  Visit Willow Rain
                </h4>

                {[
                  {
                    href: STORE_URL,
                    icon: ShoppingBag,
                    label: 'Crazy Town — the company store',
                    desc: 'Streetwear & merch by Willow Rain Company LLC. SAME CITY / DIFFERENT MINDSET.',
                  },
                  {
                    href: CLEANING_URL,
                    icon: Home,
                    label: 'Willow Rain Company Cleaning',
                    desc: 'Home services — painting, hauling, tree work & more · St. Charles, MO.',
                  },
                  {
                    href: OBSIDIAN_URL,
                    icon: Globe,
                    label: 'Obsidian City',
                    desc: 'Domains & digital storefronts, sold by Willow Rain Company LLC.',
                  },
                ].map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-3.5 rounded-xl bg-[#070911] border border-white/15 hover:border-[#2563EB]/50 transition-all flex items-center gap-3.5 group cursor-pointer"
                  >
                    <span className="shrink-0 w-10 h-10 rounded-lg bg-[#2563EB]/15 border border-[#2563EB]/25 flex items-center justify-center">
                      <link.icon className="text-[#93C5FD]" size={19} />
                    </span>
                    <span className="flex-1">
                      <span className="font-semibold text-[#F8FAFC] group-hover:text-[#93C5FD] transition-colors block">
                        {link.label}
                      </span>
                      <span className="text-xs text-[#94A3B8] block mt-0.5">{link.desc}</span>
                    </span>
                    <ExternalLink className="text-[#94A3B8] group-hover:text-[#93C5FD] transition-colors shrink-0" size={17} />
                  </a>
                ))}
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-mono uppercase tracking-wider text-[#94A3B8] font-semibold">
                  Core Pillars
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-[#070911] border border-white/15">
                    <span className="font-semibold text-[#93C5FD] block mb-1 flex items-center gap-1.5">
                      <Zap size={14} /> Independent Intelligence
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
                    <a
                      href={`mailto:${CONTACT_EMAIL}`}
                      className="text-[#93C5FD] hover:text-white font-mono font-medium transition-colors inline-flex items-center gap-1.5"
                    >
                      <Mail size={13} /> {CONTACT_EMAIL}
                    </a>
                  </div>
                  <div className="flex justify-between items-center text-[#94A3B8]">
                    <span>Headquarters:</span>
                    <span className="text-[#F8FAFC]">Mabelvale, Arkansas, USA</span>
                  </div>
                  <div className="flex justify-between items-center text-[#94A3B8]">
                    <span>Flagship Product:</span>
                    <span className="text-[#F8FAFC] font-semibold">Anthony ASI Builder AI</span>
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
            {type === 'episodes' && 'Episodes live on Willow Rain Co. · YouTube'}
            {type === 'antcoin' && 'AntCoin — the ecosystem coin · AntCoin Credits — in development'}
            {type === 'willowrain' && 'Willow Rain Company LLC — official links'}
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
