# Superteam Earn submission: Grounded

**Hackathon:** Long Tail: a CoinGecko API Hackathon on Solana
**Track:** Analytics, Data & Media with CoinGecko Data
(https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data)
**Deadline:** 15 Dec 2026 23:59:59 UTC (Wednesday 16 Dec, 10:59 AEDT)

Each field below matches a question on the submission form, in order. Paste the text as it is, after filling in the two links and the X handle.

---

## 1. Public GitHub repository

```
https://github.com/CairnWorks-1/grounded
```

## 2. Demo video, up to 3 minutes (YouTube, Loom or X), viewable by anyone with the link

```
<YouTube link: upload video/grounded-demo.mp4 as Unlisted or Public>
```

## 3. Project name and one-line pitch

```
Grounded: due-diligence reports for long-tail Solana tokens where every figure is cited to the CoinGecko or Solana RPC response it came from, and the whole report can be re-verified offline. Live demo, no key: https://cairnworks-1.github.io/grounded/web/
```

## 4. What role does Coingecko API play in your project?

```
CoinGecko's on-chain API is the core data source. Each report makes four CoinGecko calls on the solana network: token info (holder count and distribution, mint and freeze authority flags, honeypot flag, developer holding, GeckoTerminal score, launchpad status), token market data (price, FDV, market cap, total reserve, 24h volume), the token's pools (liquidity, DEX, creation time, price and 24h buyers and sellers per pool) and daily OHLCV for the deepest pool. The screen adds trending_pools or new_pools plus token info for each token.

From that data Grounded computes liquidity against FDV, pool concentration, price spread across deep pools, token age, volume against depth, holder concentration and 30-day drawdown, and raises signals against published thresholds. Every figure is a fact that points at one saved CoinGecko response and a JSON Pointer inside it, or names a formula and its inputs. The raw responses ship with each report (named by SHA-256), so `grounded verify` can re-check every number offline and `grounded rebuild` can regenerate the whole report from the saved responses. A plain-language brief at the top of each report is assembled only from these cited facts, and `grounded diff` compares two verified snapshots of a token.

It works with no key (public GeckoTerminal API), a free Demo key or a Pro/Analyst key, throttles itself under each plan's rate limit, backs off on 429s and caches responses on disk. Attribution follows CoinGecko's guide: "Powered by CoinGecko API" and "On-chain data provided by GeckoTerminal" on every report.
```

## 5. How does your project use Solana?

```
Grounded reads each token's mint account directly from a Solana RPC node (getAccountInfo, jsonParsed; getMultipleAccounts for the screen). From the chain it confirms the token program (SPL Token or Token-2022), decimals and supply, reads the mint and freeze authorities, and cross-checks CoinGecko's authority flags against them, raising a "data mismatch" signal when the index and the chain disagree. It also surfaces Token-2022 extensions that market data does not show, such as permanent delegate, transfer fee, transfer hook, pausable and default-frozen accounts, and explains what power each one gives. With your own RPC node it adds getTokenLargestAccounts to check holder concentration on-chain. Every on-chain figure is cited to the saved RPC response and verified like the CoinGecko data. The subject of every report is a Solana token, and the screen covers Solana's trending and newest pools.
```

## 6. Team members' X handles

```
<Cairn Works X handle, e.g. @handle>
```

## 7. Any feedback on building with Coingecko API? (optional)

```
The on-chain endpoints are excellent for long-tail work: token info alone (holders, authorities, launchpad status) saves several other API calls, and having identical paths across the keyless GeckoTerminal API, Demo and Pro made it easy to support all three. Three small requests from building this: (1) document how a token's total_reserve_in_usd relates to the reserve_in_usd of its pools (the token figure can be lower than its deepest pool's reserve, which surprised us); (2) for brand-new tokens holders.count is 0 before indexing, so a field saying "not indexed yet" would help tools avoid showing a misleading zero; (3) send CORS headers on 429 replies from the keyless API: without them a browser app sees a bare network error and cannot read Retry-After, so it has to guess when to retry. We keep to the published 10 calls a minute (a burst of four, then one every 10 seconds).
```

---

## Notes for the form

- **Why this track.** The track asks for research tools and reports people read and share, and for insight that is "original and accurate". Grounded's output is a report meant to be read and shared, and its distinctive feature is that accuracy can be proven: every figure is traceable and the bundle is verifiable. It also ships an MCP server, but the product is the report, so Analytics fits better than AI Agents under the track guidance ("If people mainly read what it produces, enter Analytics").
- **Live demo link.** The form has no separate field, so the link is in the pitch (field 3) and at the top of the README. It works once GitHub Pages is on (SUBMIT.md, step 3). The web app is static and calls the keyless API from the reader's browser, as the FAQ allows ("A static site that calls the API, with caching, is fine").
- **Built during the hackathon.** Grounded is a new project written from scratch in December 2026. There is no earlier codebase.
- **AI-assistance disclosure (also in the README).** Cairn Works is a small studio whose code is written by an AI coding agent (Anthropic's Claude, in Claude Code) under human direction. The design, code, tests, documentation and demo video were produced that way. The demo video shows real runs against the live APIs, recorded with a headless browser and rendered with ffmpeg; its captions were written for the video and no figures were edited. The hackathon encourages AI tools.
- **Not financial advice.** Grounded is presented as a data and research tool. Signals are mechanical checks against published thresholds.
