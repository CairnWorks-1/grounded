# Demo video

`video/grounded-demo.mp4`: about 2 minutes 33 seconds, 1920×1080, captioned, no audio. The file is not in git; upload it to YouTube (see SUBMIT.md).

## How it was made

`node scripts/video/record.mjs` records the whole video from real runs, in one pass:

- **Terminal scenes** run the real commands (`report --fresh` against the live keyless API, `verify`, a `sed` edit of a copy of the report, `verify` on the edited copy, `scripts/mcp-demo.mjs`, `npm test`), capture their actual output, and replay it line by line in a terminal-styled page. Nothing in the output is edited.
- **Browser scenes** serve the real static web app (`web/`) locally and drive a headless Chrome through the DevTools Protocol: page loads, scrolling, and a real click on a citation chip. The arrow cursor is drawn so viewers can see where the click lands.
- **Title and end cards** are plain HTML text. No AI-generated images, video or voice.
- Captions are burned into the frames, and ffmpeg stitches the frames together.
- The same run saves the four README screenshots in `docs/screenshots/`.

Figures in the video come from CoinGecko's live on-chain API and Solana RPC at recording time (12 Dec 2026 AEDT), so a re-recording will show different numbers.

## Scenes and captions

| # | On screen | Caption |
| --- | --- | --- |
| 1 | Title card | A research tool for long-tail Solana tokens, built on CoinGecko on-chain data. |
| 2 | Problem card | (card text: a token page shows numbers, rarely where each came from or whether the chain agrees) |
| 3 | `report` on Etchy (ETCHY), live, no key | Paste a Solana mint address. No API key is needed: this run uses the keyless public API. / Five API calls: four to CoinGecko on-chain endpoints, one to the token's mint account on Solana. / Every figure carries a tag: its fact ID and the API response (S1 to S5) it came from. / Signals are mechanical checks against published thresholds. Here: thin liquidity, concentrated holders. |
| 4 | `verify`, `rebuild`, then forge the FDV with `sed`, then `verify` again | The report bundle keeps every API response byte for byte. verify re-checks the whole report offline. / rebuild goes further: it replays the saved responses offline and regenerates every fact and signal exactly. / Now forge one number: change the FDV in a copy of the report. / Verification fails and names the fact. A figure cannot be invented or edited without it showing. |
| 4b | `diff` of the bundled 11 Dec sample against the report just made | Because snapshots are verifiable, you can track a token over time. diff compares an earlier report with today's. / Both bundles are verified first, and every before and after figure keeps its citation. |
| 5 | The static web app building the ETCHY report live: brief, signals, market, holders, mint account, a click on a citation chip, sources | No install needed: the same code runs as a static web page, live against the keyless API. / It opens with a brief assembled only from cited facts: every number keeps its citation chip. / Signals first, each with its figures, citation chips and the exact rule that raised it. / Market and liquidity: depth against valuation, pool spread, volume against depth. / Holder concentration from CoinGecko token info, with the top-10 share and the developer wallet. / On Solana: mint and freeze authority read from the mint account, and cross-checked against CoinGecko. / Click any citation chip... / ...and the claims ledger opens at that fact: its formula and inputs, each traced to a source and JSON Pointer. / Sources: each request, when it was fetched, and the SHA-256 of the saved response. |
| 6 | The web app's report for PayPal USD (PYUSD) | Token-2022 powers show up too. PayPal USD, a regulated stablecoin, carries several. / Permanent delegate, transfer hook, live mint and freeze authorities: read straight from the chain. / Grounded shows who holds which powers. Whether that is acceptable is the reader's call. |
| 7 | The web app's screen of trending Solana pools | Screen: today's trending Solana pools, each checked for holders, liquidity and on-chain authorities. / Every cell is cited, so the screen is as checkable as a full report. |
| 8 | `scripts/mcp-demo.mjs`: the MCP server driven over stdio | MCP server: Claude Desktop or Claude Code drive Grounded with the user's own model. No LLM key in this project. / explain_fact traces any figure back to its formula, API response and JSON Pointer, so an agent can show its sources. |
| 9 | `npm test` | (n) tests pass, offline, against real recorded API responses, including forged-report checks. |
| 10 | End card | (card text: "Every figure, with its receipt.", key options, CoinGecko attribution, not financial advice) |

## If you record your own voiceover

Read the captions. Do not add claims that the video does not show, and do not describe signals as buy or sell advice.
