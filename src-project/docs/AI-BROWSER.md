# Anthony ASI — Obscura AI browser (whole system, stripped)

Anthony's pick (2026-12-23): Obscura as the AI browser across the whole
system, stripped for team automation. Authorized/public only, robots
obeyed, no stealth evasion, no login/session automation on others' sites.

## How ASI uses it
- Obscura is a native Rust binary; it cannot run inside a Vercel function.
  The team host runs it (CLI / CDP serve / MCP HTTP) and ASI delegates
  when `OBSCURA_MCP_URL` is set in the Vercel `src-project` env.
- Until that env is set, `/api/browse` + `/api/fetch-url` (rewritten to
  `api/restore`) answer with the stripped authorized reader: public
  http(s) only, SSRF-guarded, robots.txt obeyed, full BrowseData shape
  (title/description/og/text/links/images/price/framing). Responses carry
  `via: "stripped-reader"` so nobody mistakes it for live Obscura.
- Connectors screen lists Obscura first; `/api/connectors/all` and
  `/api/connectors/obscura` report `connected:false` + missing
  `OBSCURA_MCP_URL` until the team host is wired. Other connectors
  (Shopify/Printful/Square/Twilio/Stripe/GitHub/Supabase) likewise report
  owner-setup missing env names; env presence alone is never claimed as
  a live connection.
- Agent tasks: browse/scrape/connector run synchronously (ephemeral, no
  persistent queue); post/login-check return `needs-owner`.

## To make Obscura live on ASI
1. Team host: run Obscura MCP HTTP on an always-on tower, reachable over
   the team mesh/tunnel with auth.
2. Set `OBSCURA_MCP_URL` in Vercel src-project (secure env flow only).
3. Add the MCP client call in `api/restore` readPage delegation, redeploy,
   verify `/api/browse` returns `via` from the team host on a public page
   and robots-blocked pages still refuse.
