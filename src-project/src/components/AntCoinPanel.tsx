/**
 * AntCoinPanel — Anthony Asi AntCoin surface (STAGED, not deployed).
 *
 * Rides the AA deploy package. Facts + wording are copied from the
 * canonical module ~/workspace/antcoin-payments/wiring/antcoin-info.js
 * (SPEC §3.2 copy law: no value/conversion/cash-out/returns promises,
 * no price talk, Credits never presented as the token or as a gate skip).
 *
 * Plan-neutral: both contracts are shown factually; the live-pool
 * contract's pair link leads because its pool is the active one.
 * The owner's primary-contract ruling changes emphasis only.
 *
 * Credits section states, driven by the Lane 1 engine API
 * (GET /v1/accounts/:userId/balance):
 *   - 'prelaunch'  → honest no-balances-yet copy (the launch truth today)
 *   - 'live'       → real balance + history link
 * The component NEVER invents a balance: if the engine is unreachable
 * or returns no account, it renders the prelaunch state.
 */

type CreditsState =
  | { status: 'prelaunch' }
  | { status: 'live'; balanceCredits: number; historyHref: string };

const COIN = {
  heading: 'AntCoin \u2014 the ecosystem coin',
  body:
    'AntCoin is the Willow Rain ecosystem\u2019s own token on BNB Chain. ' +
    'It exists as two contracts, both ours, listed below with their public ' +
    'addresses so anyone can verify them. These surfaces show the coin for ' +
    'information only: this is not financial advice, and we make no promise ' +
    'about price, value, conversion, or returns.',
  livePool: {
    label: 'Live-pool AntCoin',
    supply: '1,000,000,000 supply',
    contract: '0x00cf89ae8ce6283583fa6d25f548b57b0b334444',
    pairUrl: 'https://dexscreener.com/bsc/0x1837592e41e930ce3a0f53b11f1c34e774d5b131',
    pairLabel: 'View the live PancakeSwap pair',
    tokenUrl: 'https://bscscan.com/token/0x00cf89ae8ce6283583fa6d25f548b57b0b334444',
    note: 'The contract with the active PancakeSwap pool.',
  },
  original: {
    label: 'Original AntCoin',
    supply: '20,000,000 supply',
    contract: '0xf8da146144a1c207479320c410132b2772fcffc3',
    tokenUrl: 'https://bscscan.com/token/0xf8da146144a1c207479320c410132b2772fcffc3',
    note: 'The first AntCoin contract. Its pool is quiet \u2014 most activity is in the live-pool contract.',
  },
};

const CREDITS = {
  heading: 'AntCoin Credits \u2014 in-app only',
  body:
    'AntCoin Credits are a closed-loop balance earned and spent inside ' +
    'Willow Rain apps and stores. Credits are not the coin: they cannot be ' +
    'traded, withdrawn, cashed out, or converted into the token.',
  prelaunch:
    'The credits ledger is built and in testing. Credits are not live in ' +
    'the apps yet, and no balances exist until the in-app launch.',
  gateLine:
    'Credits may pay the Premium checkout only after the training course ' +
    'and test are passed. Credits never skip the course.',
};

export default function AntCoinPanel({ credits }: { credits: CreditsState }) {
  return (
    <section aria-label="AntCoin">
      <div>
        <h3>{COIN.heading}</h3>
        <p>{COIN.body}</p>
        <div>
          <p>
            <strong>{COIN.livePool.label}</strong> {'\u00b7'} {COIN.livePool.supply}
            <br />
            <code>{COIN.livePool.contract}</code>
            <br />
            {COIN.livePool.note}{' '}
            <a href={COIN.livePool.pairUrl} target="_blank" rel="noreferrer">
              {COIN.livePool.pairLabel}
            </a>
            {' \u00b7 '}
            <a href={COIN.livePool.tokenUrl} target="_blank" rel="noreferrer">
              Contract on BscScan
            </a>
          </p>
          <p>
            <strong>{COIN.original.label}</strong> {'\u00b7'} {COIN.original.supply}
            <br />
            <code>{COIN.original.contract}</code>
            <br />
            {COIN.original.note}{' '}
            <a href={COIN.original.tokenUrl} target="_blank" rel="noreferrer">
              Contract on BscScan
            </a>
          </p>
        </div>
      </div>

      <div>
        <h3>{CREDITS.heading}</h3>
        <p>{CREDITS.body}</p>
        {credits.status === 'live' ? (
          <p>
            Your balance: <strong>{credits.balanceCredits} Credits</strong>
            {' \u00b7 '}
            <a href={credits.historyHref}>History</a>
          </p>
        ) : (
          <p>{CREDITS.prelaunch}</p>
        )}
        <p>{CREDITS.gateLine}</p>
      </div>
    </section>
  );
}
