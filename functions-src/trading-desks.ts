// House trading desks for Anthony Asi — wiring branch feat/connector-wiring.
// Lane: house wiring run, Dec 30, 2026 (Tony's direct orders Dec 29-30).
//
// Descriptor module: binds this app's trading surfaces to the HOUSE
// systems of record. No execution code, no credentials, no env values.
// Vision (vison-os) is the primary desk build; this file keeps Anthony
// Asi's surfaces pointed at the same records with the same labels.
//
// LAW STATE (Dec 30, 2026): Tony lifted the Nov 18, 2026 paper-only law
// by name in his own chat. Live trading in the apps is authorized.
// HARD LIMITS that did NOT lift: crew never holds/enters/stores seed
// phrases or private keys; execution runs through Tony's own signed-in
// account sessions and a wallet Tony names (NOT yet named in chat — the
// first live trade waits on that naming, plus a deploy decision); burner
// wallet on hold; taking funds from other people's wallets refused
// permanently. Wallet surfaces show PUBLIC ADDRESSES ONLY.
//
// LABEL RULE: PAPER stays on every surface below until it is genuinely
// bound to the live path in Vision AND the wallet is named AND deployed.
// Every entry carries source + asOf for widget source/freshness stamps.

export interface HouseDesk {
  id: string;
  name: string;
  label: 'PAPER' | 'RESEARCH' | 'PIPELINE' | 'LIVE-PATH';
  state: 'WIRED-IN-VISION' | 'PAPER-RECORD' | 'SPEC-ONLY' | 'PATH-PRESENT-UNARMED';
  source: string;
  asOf: string;
  gap: string;
}

export const GUARDIAN_RAILS = {
  perTradeSizePct: [0.25, 0.5],
  dailyStopPct: -2,
  killFromPeakPct: 10,
  source: 'House paper trading record (Leo via Selena consolidation, via Ghost), Dec 28-29, 2026',
  asOf: '2026-12-30',
} as const;

export const HOUSE_DESKS: HouseDesk[] = [
  {
    id: 'trading-desk',
    name: 'Trading Desk (stocks / crypto majors)',
    label: 'PAPER',
    state: 'PAPER-RECORD',
    source: 'House Day Trading Desk paper journal (house seat: day-trading-desk/PAPER-JOURNAL.md). Market data in Vision via api/_lib/trading.js (DexScreener / Coinbase / Yahoo, public, no keys).',
    asOf: '2026-12-30',
    gap: 'No desk surface in this app yet; Vision is the primary build. A house-seat feed endpoint for the journal is owed.',
  },
  {
    id: 'memecoin-desk',
    name: 'Memecoin Trading Desk',
    label: 'PAPER',
    state: 'PAPER-RECORD',
    source: 'Spike Finder paper ledger (house seat record, Dec 28, 2026): 1 closed paper trade, -56.88%, win rate 0/1; scanner blind ~2 days. Paper edge NOT proven.',
    asOf: '2026-12-30',
    gap: 'Live size stays at guardian-rails minimum until the paper record improves; feed egress fix owed house-side.',
  },
  {
    id: 'agentpit-lane',
    name: 'AgentPit Lane',
    label: 'PAPER',
    state: 'SPEC-ONLY',
    source: 'AgentPit hosted MCP (Muse-side connector): OpenTundra paper portfolio, ~$69,802.38, rank 294/358 (Dec 30, 2026 00:00 CST).',
    asOf: '2026-12-30',
    gap: 'Read via the Muse-side connector; no in-app binding.',
  },
  {
    id: 'prediction-desk',
    name: 'Prediction Desk',
    label: 'PAPER',
    state: 'SPEC-ONLY',
    source: 'Prophecy AI (Muse-side connector, connected Dec 30, 2026): MLB/NFL/NBA/NHL schedules, standings, lineups, stats, box scores. Tony flagged it Dec 30 as the prediction/trading data lane. Research input only, never a trade signal by itself.',
    asOf: '2026-12-30',
    gap: 'Muse platform connection; no app-side route established.',
  },
  {
    id: 'instaport-research',
    name: 'Instaport Research',
    label: 'RESEARCH',
    state: 'SPEC-ONLY',
    source: 'Instaport hosted MCP https://mcp.instaport.ai/mcp — read-only research; proof-called on the Muse side Dec 29, 2026 (market data COMPLETE; portfolio UNPROVEN).',
    asOf: '2026-12-30',
    gap: 'App-side MCP auth arrangement does not exist on record — no key invented.',
  },
  {
    id: 'live-executor',
    name: 'Live Executor Path',
    label: 'LIVE-PATH',
    state: 'PATH-PRESENT-UNARMED',
    source: 'The live executor lives in Vision (vison-os vision-trading-executor.js: Jupiter / PumpPortal / ParaSwap / Coinbase, wallet-signed). This app holds no executor and no keys.',
    asOf: '2026-12-30',
    gap: 'First real trade waits on: Tony naming the wallet + signed-in account, signed limits seated in Vision\u2019s wallet module (defaults unarmed), and a deploy decision.',
  },
];
