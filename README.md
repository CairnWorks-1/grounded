# Grounded

**Due diligence for long-tail Solana tokens, where every figure has a receipt.**

Give Grounded a Solana mint address. It pulls CoinGecko's on-chain data (pools, liquidity, holders, authorities, OHLCV) and reads the token's mint account straight from Solana. It then runs a set of published checks and writes a report in which **every number is cited to the API response it came from**. The raw responses are saved byte for byte, and `grounded verify` re-checks the whole report offline. A figure cannot be invented or edited without verification failing.

It runs as a static web app (no backend), a CLI, and an MCP server, so Claude Desktop, Claude Code or any MCP client can write memos from cited facts using the reader's own model. **No API key is needed** to try it.

**Live demo:** https://cairnworks-1.github.io/grounded/web/ (paste any Solana mint address; a first report takes a few seconds on the keyless API). Example: [Etchy](https://cairnworks-1.github.io/grounded/web/?address=GM8EysYT8NRSsoULdeYShbRsUdhoUoiB9EN4eW3YETCH).

![Report: signals with citation chips](docs/screenshots/report.png)

## Who it is for

People who look at small Solana tokens before they write about them, list them, cover them or hold them: researchers, newsletter writers, community moderators, and AI agents that need facts they can cite. A token page shows numbers. Grounded shows where each number came from, whether the chain agrees with the index, and which powers (mint, freeze, permanent delegate, transfer hook) someone still holds.

## Quickstart (no key, about a minute)

Requires Node.js 20 or later. There are no dependencies to install. (Optional: run `npm link` once to get a `grounded` command instead of `node bin/grounded.js`.)

```bash
git clone https://github.com/CairnWorks-1/grounded.git
cd grounded

# 1. A cited report for one token (Etchy, a long-tail Solana token)
node bin/grounded.js report GM8EysYT8NRSsoULdeYShbRsUdhoUoiB9EN4eW3YETCH

# 2. Re-check every figure against the saved API responses
node bin/grounded.js verify reports/ETCHY-GM8Eys/report.json

#    ...or regenerate the whole report from its saved evidence, with no network
node bin/grounded.js rebuild reports/ETCHY-GM8Eys/report.json

# 3. Later: what changed since an earlier verified report? (here, the bundled sample)
node bin/grounded.js diff docs/examples/ETCHY/report.json reports/ETCHY-GM8Eys/report.json

# 4. The web app (the same page as the live demo), served locally
node bin/grounded.js web            # then open http://localhost:8788/web/
#    or the Node-rendered UI, which also uses your API keys
node bin/grounded.js serve          # http://localhost:8787

# 5. Screen today's trending (or newest) Solana pools
node bin/grounded.js scan --list trending --limit 8 --out reports/scan.html

# 6. Tests (offline, against real recorded API responses)
npm test
```

![The CLI: signals and key figures, each tagged with its fact and source](docs/screenshots/terminal.png)

Report bundles go to `reports/<SYMBOL>-<mint prefix>/`: `report.html` (self-contained, shareable), `report.md`, `report.json` (the claims ledger) and `evidence/` (every raw response, named by its SHA-256).

Nothing to run? Open the sample bundles in [`docs/examples/`](docs/examples/), and verify one yourself with `node bin/grounded.js verify docs/examples/ETCHY/report.json`.

### Optional keys

Copy `.env.example` to `.env`. Every setting is optional.

| Setting | Effect |
| --- | --- |
| *(nothing)* | Keyless public GeckoTerminal API (CoinGecko's on-chain data), held to its published limit of 10 calls a minute (a burst of 4, then one every 10 s) |
| `COINGECKO_DEMO_API_KEY` | Free CoinGecko Demo key on `api.coingecko.com/api/v3/onchain`, 25 calls a minute |
| `COINGECKO_PRO_API_KEY` | Hackathon Analyst key or any paid plan on `pro-api.coingecko.com/api/v3/onchain`, 240 calls a minute |
| `SOLANA_RPC_URL` | Your own Solana RPC node (a free Helius or QuickNode URL works). Adds an on-chain top-10 token-account check that the public endpoint rate-limits |

The endpoint paths are the same for all three CoinGecko sources, so switching is just a key.

### Use it from Claude (MCP)

Grounded ships a dependency-free MCP server over stdio. Your own Claude does the writing; Grounded supplies the cited facts. This project needs no LLM API key.

Claude Code:

```bash
claude mcp add grounded -- node /absolute/path/to/grounded/bin/grounded.js mcp
```

Claude Desktop (`claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "grounded": { "command": "node", "args": ["/absolute/path/to/grounded/bin/grounded.js", "mcp"] }
  }
}
```

Then ask, for example: *"Use grounded to check GM8EysYT8NRSsoULdeYShbRsUdhoUoiB9EN4eW3YETCH and write a five-line memo. Keep the citation tags."*

| Tool | What it does |
| --- | --- |
| `token_report` | Full cited report for one mint (Markdown, every figure tagged `[F#·S#]`), and saves a verifiable bundle |
| `screen_pools` | Screens trending or newest Solana pools |
| `explain_fact` | Traces one figure to its API request, fetch time, SHA-256 and JSON Pointer, or to its formula and inputs |
| `compare_reports` | Verifies two bundles of the same token and lists what changed, with citations from each |
| `verify_report` | Re-checks a saved bundle offline |

The server's instructions tell the model to use only figures from tool output, keep their tags, and not turn signals into buy or sell advice. `node scripts/mcp-demo.mjs` drives the server over stdio exactly as a client would.

## How CoinGecko API is used

CoinGecko's on-chain API is the core data source. One report makes four CoinGecko calls (network `solana`):

| Endpoint | Used for |
| --- | --- |
| `/networks/solana/tokens/{address}/info` | Holder count and distribution (top 10, 11–20, 21–40, rest), mint and freeze authority flags, honeypot flag, developer holding, GeckoTerminal score, launchpad graduation, categories |
| `/networks/solana/tokens/{address}` | Price, FDV, market cap, total reserve in pools, 24h volume |
| `/networks/solana/tokens/{address}/pools` | Every pool's liquidity, DEX, creation time, token price, 24h volume and buyers and sellers. Drives pool concentration, price spread across pools and token age |
| `/networks/solana/pools/{pool}/ohlcv/day` | 30 daily candles of the deepest pool: window high, latest close, drawdown, price chart |

The screen adds `/networks/solana/trending_pools` or `/networks/solana/new_pools` plus one `/tokens/{address}/info` call per token.

The client throttles itself within each plan's published limit: a burst of 4 calls after a quiet spell (so a single report does not wait), then a steady rate of 6 a minute keyless, 25 with Demo and 240 with Pro, which keeps any minute at or under 10, 30 and 250 calls. It retries HTTP 429 with backoff, then stops bursting and slows down, and caches every response on disk (`.grounded-cache/`, 2 to 15 minutes depending on the endpoint). Re-opening a report costs no calls, and `--offline` replays from the cache only.

## How Solana is used

Grounded reads the token's **mint account directly from a Solana RPC node** (`getAccountInfo`, `jsonParsed`). For the screen it uses one `getMultipleAccounts` call for all mints. From the mint account it:

- confirms the **token program** (SPL Token or Token-2022), decimals and raw supply;
- reads the **mint authority** and **freeze authority** from the chain and **cross-checks CoinGecko's flags** against them, raising a "data mismatch" signal if the index and the chain disagree;
- surfaces **Token-2022 extensions** that market data does not show, and explains each one: permanent delegate, transfer fee (with its rate and authority), transfer hook, pausable, default-frozen accounts, non-transferable, mint close authority and others. Unknown extensions are shown rather than hidden;
- with `SOLANA_RPC_URL` set to your own node, reads `getTokenLargestAccounts` and computes the share of supply in the 10 largest token accounts, as an on-chain check on CoinGecko's holder data.

Every on-chain figure is a cited fact like any other, so the Solana RPC response is saved and verified too. The browser app reads mint accounts through a public node that allows browser requests (`solana-rpc.publicnode.com`), because the public mainnet-beta endpoint refuses them.

## How grounding works

- **Receipts.** Every HTTP response gets a receipt: method, URL (keys redacted), request body for RPC, fetch time, status and the SHA-256 of the exact bytes.
- **Cited facts.** A figure is a fact that points at a receipt and a JSON Pointer (RFC 6901) into its body, for example `S2 /data/attributes/fdv_usd`. If the path is missing there is no fact, and nothing is shown in its place.
- **Derived facts.** Ratios, sums, ages and drawdowns name a formula from a small fixed registry (`ratioPct`, `sum`, `ageDays`, `drawdownPct` and so on) and the facts they were computed from.
- **Verification.** `grounded verify` re-hashes every saved response, resolves every pointer, compares raw values, and recomputes every formula from its verified inputs. Any edit to a number, a formula result or the evidence fails verification and names the fact.
- **Signals** cite the facts behind them and print the rule that raised them.
- **Reproducible.** `grounded rebuild` replays the saved responses through the same analysis code, offline, and checks that every fact and signal comes out identical. A report is a pure function of its evidence. (Rebuild runs today's code, so a bundle made by another version of Grounded may not rebuild identically; `verify` does not depend on the version.)
- **In brief.** The plain-language summary at the top of each report is assembled from ledger facts only, so each figure in it keeps its citation.
- **In the browser too.** The web app runs the same analysis code client-side, re-verifies each report it builds, and offers a single-file bundle (report plus every raw response) that `grounded verify`, `rebuild` and `diff` accept. *Verify a bundle file* on the page runs the same checks in the browser, with no network.
- **Snapshots you can compare.** `grounded diff old/report.json new/report.json` verifies both bundles, then shows how each key figure and signal moved, so a token can be tracked over time without trusting anyone's screenshots.

![Claims ledger opened at a derived figure](docs/screenshots/ledger.png)

## Signals and thresholds

Signals are mechanical checks, not judgments or advice. Thresholds live in `RULES` in `src/analyze.js`.

| Signal | Raised when |
| --- | --- |
| Liquidity depth | Total reserve in pools is under 2% of FDV (flag) or under 5% (watch) |
| Holder concentration | Top 10 holders own over 50% (flag) or over 30% (watch). Pool vaults and exchanges can be among them |
| Developer holding | The deployer wallet holds over 5% |
| Mint authority / Freeze authority | Still set on-chain (flag) |
| Token-2022 extension | Permanent delegate, pausable or non-transferable (flag); transfer fee, transfer hook, default-frozen accounts, mint close authority (watch) |
| Data mismatch | CoinGecko's authority flag disagrees with the mint account, or market cap exceeds FDV |
| Honeypot | CoinGecko marks the token as a likely honeypot |
| Single-pool dependence | Over 90% of listed liquidity sits in one pool |
| Price disagreement | Pools with at least $10K liquidity, where the token is the base asset, quote prices more than 5% apart |
| Very new | The first pool is under 7 days old |
| Volume far above depth | 24h volume is over 10 times the total reserve |
| Deep drawdown | Latest close is over 70% below the 30-day window high |

![Screen of trending Solana pools](docs/screenshots/scan.png)

## Project layout

```
bin/grounded.js        CLI (report, scan, verify, rebuild, diff, web, serve, mcp)
web/                   static web app (GitHub Pages); imports ../src/
src/fetcher.js         HTTP client: disk cache, rate limiter, 429 backoff, receipts
src/ledger.js          claims ledger, JSON Pointer, formula registry, verification
src/analyze.js         the dossier and its signals
src/solana.js          mint parsing and Token-2022 extension notes
src/scan.js            trending and new pool screen
src/diff.js            compare two verified bundles
src/render/            HTML, Markdown and terminal renderers
src/serve.js           Node-rendered web UI (node:http)
src/browser-fetcher.js browser client: Web Crypto hashes, session cache, single-file bundles
src/static-server.js   serves web/ locally (`grounded web`)
src/mcp.js             MCP server over stdio
test/                  node:test suite; fixtures are real recorded API responses
scripts/mcp-demo.mjs   drives the MCP server as a client would
scripts/video/         records the demo video from real runs (Chrome DevTools Protocol + ffmpeg)
docs/examples/         sample report bundles you can verify
```

## Tests

`npm test` runs 49 tests with Node's built-in runner, offline, against real API responses recorded from CoinGecko and Solana RPC (`test/fixtures/`). They cover JSON Pointer resolution, formula edge cases, tamper detection (edited figure, edited formula result, edited or missing evidence), caching, offline replay, the rate limiter's burst and its minute budget, 429 backoff, key redaction, source selection, mint and Token-2022 parsing, risky-token signals, RPC failure handling, the bundle round trip, MCP protocol handling, the screen, report comparison, offline rebuilds, and the browser client (Web Crypto hashes, session cache, single-file bundles the CLI verifies, and in-browser verification that catches an edited figure or edited evidence).

## Limitations

- Holder figures are CoinGecko's. Top holders can include pool vaults, exchanges and burn addresses, and Grounded does not label wallets.
- The keyless API allows 10 calls a minute, so a single report is quick but a screen of 8 tokens takes about a minute the first time, and back-to-back reports slow down. A free Demo key triples that budget.
- Very new tokens may have no holder data yet; the report then shows a data gap instead of a zero.
- Signals cover what the data can show. They say nothing about a team, a product or a price.
- Verification proves that every figure matches the saved responses. It cannot prove the responses came from CoinGecko, because API responses are not signed. To check that, build a fresh report and compare the two with `grounded diff`.

## Built for Long Tail

Grounded is a new project, written from scratch during the Long Tail hackathon (December 2026). There is no earlier codebase.

**AI assistance.** Cairn Works is a small studio whose code is written by an AI coding agent (Anthropic's Claude, working in Claude Code) under human direction. The design, code, tests, documentation and demo video in this repository were produced that way. Every figure shown in the demo comes from real runs against the live APIs.

## Attribution and disclaimer

Powered by [CoinGecko API](https://www.coingecko.com/en/api). On-chain data provided by [GeckoTerminal](https://www.geckoterminal.com). Mint accounts are read from a Solana RPC node. Grounded is not affiliated with or endorsed by CoinGecko.

Grounded is a data and research tool. Its signals are mechanical checks against published thresholds and are not financial advice or a recommendation to buy, sell or hold anything.

MIT licensed. © 2026 Cairn Works.
