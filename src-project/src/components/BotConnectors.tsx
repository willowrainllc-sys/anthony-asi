/*
 * BotConnectors — the Bot Connector roster (Amendment 3, Oct 24
 * 2026; DESIGN.md addendum 18:24 CDT). A headline USER feature,
 * presented as a showcase — THE TRIPLE THREAT:
 *   LOGO — the rendered Ant (ARES visual) rides every card;
 *   AD   — this roster is a promoted feature showcase, not a
 *          settings list (plus the promo strip on the Ants home);
 *   PUSH — Connect drives the user OUT to their bot's own sign-in
 *          and the link pulls the bot back onto the crew wall here.
 *
 * Per-bot pattern (the owner's own flow, run by him on this app):
 * Computer card → Take over → sign in on the Bot's own page → the
 * session persists THERE. Honest states only (lib/bots.ts): Connect
 * is real, Take over really opens the platform, I'm done records the
 * link on this device, and the card states plainly that Anthony
 * cannot see or verify the platform session. No fake wires.
 */

import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Check, ExternalLink } from 'lucide-react';
import AresVisual, { type AresState } from './AresVisual';
import {
  BOT_ROSTER,
  botLinkState,
  loadBotLinks,
  saveBotLinks,
  type BotDef,
  type BotLink,
  type BotLinkState,
} from '../lib/bots';

const PILL: Record<BotLinkState, { label: (b: BotDef) => string; bg: string; ares: AresState }> = {
  unconnected: { label: () => 'NOT CONNECTED', bg: '#475569', ares: 'idle' },
  waiting: { label: () => 'WAITING FOR SIGN-IN', bg: '#B45309', ares: 'attention' },
  'signing-in': { label: () => 'SIGNING IN…', bg: '#2563EB', ares: 'thinking' },
  linked: { label: (b) => `LINKED ON ${b.host.toUpperCase()}`, bg: '#059669', ares: 'done' },
};

function openPlatform(bot: BotDef) {
  window.open(bot.platformUrl, '_blank', 'noopener,noreferrer');
}

export default function BotConnectors({ onBackToChat }: { onBackToChat: () => void }) {
  const [links, setLinks] = useState<BotLink[]>(() => loadBotLinks());

  useEffect(() => {
    saveBotLinks(links);
  }, [links]);

  const setState = (botId: string, state: BotLinkState) =>
    setLinks((prev) => {
      const rest = prev.filter((l) => l.botId !== botId);
      if (state === 'unconnected') return rest;
      return [
        ...rest,
        { botId, state, linkedAt: state === 'linked' ? Date.now() : prev.find((l) => l.botId === botId)?.linkedAt },
      ];
    });

  return (
    <div className="flex-1 overflow-y-auto bg-[var(--shell)] px-4 pb-16 pt-4 sm:px-6">
      <div className="mx-auto w-full max-w-2xl">
        <button
          type="button"
          onClick={onBackToChat}
          data-testid="bots-to-chat"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full pr-3 text-[13px] font-semibold text-royal-300 transition hover:text-royal-200"
        >
          <ArrowLeft size={16} /> Chat
        </button>

        <h1 className="text-[30px] font-extrabold leading-tight text-white">Bot Connectors</h1>
        <p className="mt-1 text-[14px] leading-relaxed text-slate-400">
          The bots you already use — on your crew.
        </p>

        {/* THE AD — the showcase hero: the crew itself, glossy
            artist-rendered 3D CGI (the house head art family,
            composed into a banner — no stock insect photography,
            no text baked into the art; the headline is real page
            text under the frame, owner ruling Oct 25 2026). */}
        <div className="mt-4" data-testid="bots-hero">
          <div className="relative">
            <div className="relative h-40 w-full overflow-hidden rounded-[20px] border border-white/10">
              <img
                src="/images/crew-hero.jpg"
                alt="The Anthony ASI ant crew — glossy rendered ant heads in crew colors"
                className="h-full w-full object-cover"
              />
            </div>
            <span className="absolute -bottom-3 right-4 inline-flex items-center gap-1.5 rounded-full bg-[#2563EB] px-3 py-1.5 text-[11px] font-extrabold tracking-wide text-white shadow-[0_8px_26px_rgba(37,99,235,0.55)]">
              NEW IN ANTHONY ASI
            </span>
          </div>
          <h2 className="mt-5 text-[23px] font-extrabold leading-tight text-white">
            Your bots. One crew.
          </h2>
          <p className="mt-2 text-[14px] leading-relaxed text-slate-400">
            Connect the assistants you already run — Muse, Grok — and keep them one tap from
            your Ants. The big assistants wall you into one bot. Anthony plugs into yours.
            They don't offer that.
          </p>
        </div>

        {/* THE ROSTER */}
        <div className="mt-6 grid gap-3">
          {BOT_ROSTER.map((bot) => {
            const state = botLinkState(links, bot.id);
            const pill = PILL[state];
            const link = links.find((l) => l.botId === bot.id);
            const handoffOpen = state === 'waiting' || state === 'signing-in';
            return (
              <section
                key={bot.id}
                data-testid={`bot-card-${bot.id}`}
                className="matte-card rounded-[20px] p-4"
              >
                <div className="flex items-center gap-3">
                  {/* The guest's OWN official logo, untouched
                      (Amendment 5) — their mark names their service
                      inside our frame. */}
                  <span
                    className="grid h-[46px] w-[46px] shrink-0 place-items-center overflow-hidden rounded-[13px]"
                    style={{ background: bot.logoTileBg, border: '1px solid rgba(255,255,255,0.14)' }}
                  >
                    <img
                      src={bot.logo}
                      alt={`${bot.name} logo`}
                      className={bot.logoFit === 'cover' ? 'h-full w-full object-cover' : 'h-[34px] w-[34px] object-contain'}
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] font-extrabold leading-tight text-white">
                      {bot.name}
                    </span>
                    <span className="block text-[12.5px] leading-tight text-slate-400">
                      {bot.tagline}
                    </span>
                  </span>
                  <span
                    className="shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white"
                    style={{ background: pill.bg }}
                    data-testid={`bot-pill-${bot.id}`}
                  >
                    {pill.label(bot)}
                  </span>
                </div>
                <p className="mt-2.5 text-[13px] leading-relaxed text-slate-400">{bot.blurb}</p>

                {state === 'unconnected' && (
                  <button
                    type="button"
                    onClick={() => setState(bot.id, 'waiting')}
                    data-testid={`bot-connect-${bot.id}`}
                    className="mt-3.5 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-white text-[14.5px] font-extrabold text-[#0A0F1E] transition hover:opacity-90 active:scale-[0.99]"
                  >
                    Connect {bot.name} <ArrowUpRight size={16} />
                  </button>
                )}

                {handoffOpen && (
                  /* The sign-in handoff — Amendment 1/2 card treatment:
                     ARES visual + state pill, the platform's own
                     sign-in (never framed, never faked), Take over /
                     I'm done / Skip exactly as the owner ran them. */
                  <div className="mt-4" data-testid={`bot-handoff-${bot.id}`}>
                    <p className="mb-2.5 flex items-center gap-2 text-[14px] font-extrabold text-white">
                      <img
                        src={bot.logo}
                        alt=""
                        className="h-[22px] w-[22px] rounded-[6px] object-cover"
                        style={{ background: bot.logoTileBg }}
                      />
                      Sign in to {bot.name}
                    </p>
                    <div className="relative">
                      <AresVisual state={pill.ares} />
                      <span
                        className="absolute -bottom-3 right-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-extrabold tracking-wide text-white"
                        style={{ background: pill.bg, boxShadow: '0 8px 26px rgba(0,0,0,0.45)' }}
                      >
                        <span className="h-[7px] w-[7px] rounded-full bg-white" />
                        {pill.label(bot)}
                      </span>
                    </div>
                    <p className="mt-4 text-[13px] leading-relaxed text-slate-400">
                      {state === 'waiting' ? (
                        <>
                          Sign in on <strong className="text-slate-200">{bot.name}’s own page</strong> —
                          the session lives on {bot.host}, on the Bot’s computer, not inside
                          Anthony. Take over opens it; finish there, then come back and tap
                          I’m done.
                        </>
                      ) : (
                        <>
                          Your {bot.name} sign-in is open in your other tab. Finish there —
                          passkeys and codes stay between you and {bot.name} — then tap I’m done.
                        </>
                      )}
                    </p>
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          openPlatform(bot);
                          setState(bot.id, 'signing-in');
                        }}
                        data-testid={`bot-takeover-${bot.id}`}
                        className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-full bg-black text-[14px] font-extrabold text-white ring-1 ring-white/25 transition hover:bg-[#111] active:scale-[0.99]"
                      >
                        Take over
                      </button>
                      <button
                        type="button"
                        onClick={() => setState(bot.id, 'linked')}
                        data-testid={`bot-done-${bot.id}`}
                        className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-full bg-white text-[14px] font-extrabold text-[#0A0F1E] transition hover:opacity-90 active:scale-[0.99]"
                      >
                        <Check size={16} /> I’m done
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setState(bot.id, 'unconnected')}
                      data-testid={`bot-skip-${bot.id}`}
                      className="mt-1 inline-flex min-h-[40px] w-full items-center justify-center text-[13px] font-semibold text-slate-400 transition hover:text-slate-200"
                    >
                      Skip
                    </button>
                  </div>
                )}

                {state === 'linked' && (
                  <>
                    <p className="mt-3 rounded-[12px] px-3 py-2.5 text-[12.5px] leading-relaxed text-emerald-200/90" style={{ background: 'rgba(5,150,105,0.12)', border: '1px solid rgba(5,150,105,0.35)' }}>
                      Linked on this device
                      {link?.linkedAt
                        ? ` · ${new Date(link.linkedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`
                        : ''}
                      . The session itself lives on {bot.host} — Anthony can’t see or verify it
                      from here, and won’t pretend to.
                    </p>
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => openPlatform(bot)}
                        data-testid={`bot-open-${bot.id}`}
                        className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-full bg-white text-[14px] font-extrabold text-[#0A0F1E] transition hover:opacity-90 active:scale-[0.99]"
                      >
                        Open {bot.name} <ExternalLink size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setState(bot.id, 'unconnected')}
                        data-testid={`bot-disconnect-${bot.id}`}
                        className="inline-flex min-h-[46px] items-center justify-center rounded-full px-4 text-[13.5px] font-bold text-slate-300 ring-1 ring-white/20 transition hover:text-white active:scale-[0.99]"
                      >
                        Disconnect
                      </button>
                    </div>
                  </>
                )}
              </section>
            );
          })}

          {/* Honest placeholder — not a control, no fake entries. */}
          <div className="rounded-[20px] border border-dashed border-white/15 px-4 py-4">
            <p className="text-[13.5px] font-bold text-slate-300">More bots are coming</p>
            <p className="mt-0.5 text-[12.5px] leading-relaxed text-slate-500">
              The roster grows bot by bot — Muse and Grok are first because they’re the ones
              this crew actually runs. A bot joins this list when its connector is real, never
              before.
            </p>
          </div>
        </div>

        {/* THE PUSH — how the loop works, stated honestly */}
        <p className="mt-5 text-[12.5px] leading-relaxed text-slate-500">
          How it works: Connect pushes you out to your bot’s own sign-in (the Bot’s computer —
          the session persists there, Take over any time). Your linked bots wait here, one tap
          away. The deep session bridge — Anthony working inside those sessions — is in
          development; links are device-local today, and this screen will say so until that
          changes.
        </p>
      </div>
    </div>
  );
}
