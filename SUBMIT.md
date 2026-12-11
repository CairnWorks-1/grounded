# Owner checklist: submitting Grounded to Long Tail

Everything left between this folder and a complete entry. All of it needs a person: accounts, the API key form, GitHub, YouTube and the Superteam form. The submission itself must be made by a human (the listing is marked human-only).

## Status (12 Dec 2026, about 02:55 AEDT)

- **Built:** Grounded, a static web app (GitHub Pages, no backend), a CLI and an MCP server for cited due-diligence reports on Solana tokens (`report`, `scan`, `verify`, `rebuild`, `diff`, `web`, `serve`, `mcp`). Zero dependencies, Node 20+, runs with no API key.
- **Tests:** 49 passing (`npm test`), offline, against real recorded API responses. A fresh clone was checked: tests pass, the samples verify, and a live report runs with no key.
- **Video:** `video/grounded-demo.mp4`, 2:33, captioned, recorded from real runs (not in git; upload it).
- **Video slightly stale (review pass, 12 Dec ~04:10 AEDT).** After the video was recorded, the web app gained a three-step "how to check it" strip on the first screen, in-browser verification (each report is re-verified, and *Verify a bundle file* checks a downloaded bundle with no network), a faster first report (a burst of 4 calls, then the keyless limit of 10 a minute) and a mobile layout fix; the report's brief now names both liquidity figures (CoinGecko's token-level reserve and the listed pools' total). Nothing in the video is false, but it does not show these. Testing note: in repeated test runs the keyless API sometimes blocked the 6th or 7th call within a minute, below its published 10. The app backs off and finishes (a report then takes 30 to 60 seconds), so wait a minute between test runs before recording or demoing. Optional: re-record with `node scripts/video/record.mjs` (about 3 minutes, refreshes the README screenshots too) before uploading.
- **Ready to paste:** `SUBMISSION.md` (every form field, plus the AI-assistance disclosure).
- **Not done (needs you):** the Analyst key form (optional), an X handle, creating and pushing the GitHub repo, turning on GitHub Pages, uploading the video, and submitting the form.
- **Track:** Analytics, Data & Media. The product is a report people read and share, and the track's lens ("is the insight original and accurate") matches the verifiable-citation angle. The AI Agents track lists this exact due-diligence idea as a starter prompt, so it will be crowded with LLM agents. We have no runtime LLM; the MCP server lets the reader's own Claude use the tool instead.
- **Honest odds:** perhaps 10 to 20% of a cash place (3 per track), and a somewhat better chance of 4th or 5th (API plan only). In our favour: it works end to end from the README with no key, every figure is checkable, it reads the chain directly, and the docs and tests are thorough. Against us: the live demo depends on you enabling GitHub Pages, the keyless API allows only 10 calls a minute (a single report now takes 2 to 3 seconds, but a screen or back-to-back reports take up to a minute), and Solana use limited to on-chain data (no wallet or transactions). Entry counts are not public.

## Deadlines (AEDT)

| When | What |
| --- | --- |
| **Sun 13 Dec, 10:59 AEDT** (12 Dec 23:59 UTC) | **Analyst API key form closes.** Optional, but recommended |
| **Wed 16 Dec, 10:59 AEDT** (15 Dec 23:59:59 UTC) | **Submissions close.** Aim to submit by Tue 15 Dec evening |
| Tue 22 Dec, 23:00 AEDT (22 Dec 12:00 UTC) | Winners announced |

## Verified rules (checked 12 Dec 2026 against the official listing)

- Five tracks: AI Agents; Analytics, Data & Media; Consumer Apps; Trading & Financial Markets; Seeker Mobile Apps. Each pays 1st $3,000, 2nd $2,000, 3rd $1,250 in USDC, plus a one-year CoinGecko API Lite plan. 4th and 5th get an API plan only, no cash. Places can go unawarded.
- Judging: usefulness; CoinGecko data at work; execution (runs end to end from the README); meaningful Solana integration; design and demo (clear three-minute story). This track's lens: "is the insight original and accurate, and would people share it?"
- Submit: public GitHub repo; demo video of 3 minutes or less on YouTube, Loom or X, viewable by anyone with the link; README with setup steps, `.env.example`, "How Coingecko API is used", "How Solana is used" and 2 to 4 screenshots; CoinGecko attribution wherever data is shown; **team members' X handles**. All of this is ready except the links and the handle.
- Eligibility: individuals and teams worldwide, subject to Superteam Earn's terms and CoinGecko's excluded-countries list. Australia is not excluded. Projects must be built from 1 Dec. One project per track.
- **No special key is required.** The free public GeckoTerminal API (CoinGecko's on-chain data) and a free Demo key both work. The Analyst key gives higher limits and extra endpoints that Grounded does not need.
- Payment: USDC paid by Superteam through Earn. Earn usually asks winners to complete KYC before payout, and you will need a Solana wallet address for the USDC. Grounded itself never touches wallets or funds.
- Disqualifiers to avoid: committing API keys, fabricated results, entering the same project in two tracks.

## 1. Optional, by Sun 13 Dec 10:59 AEDT: claim the Analyst key

1. Open https://tally.so/r/4arjxO and fill it in. The key arrives by email and works until 31 Dec.
2. To test with it, put it in a local `.env` file (already ignored by git), never in a committed file:
   ```bash
   cp .env.example .env
   # edit .env: COINGECKO_PRO_API_KEY=your-key
   node bin/grounded.js report GM8EysYT8NRSsoULdeYShbRsUdhoUoiB9EN4eW3YETCH --fresh
   ```
   The report header should then say `coingecko-pro` instead of `geckoterminal-public`.
3. Do not share or publish the key.

## 2. X handle (required on the form)

The form asks for team members' X handles. Use an X account for Cairn Works, not a personal one, so the public entry stays under the studio name. If there is no Cairn Works X account yet, create one before submitting. Optional: post about the build and tag @coingecko_api and @superteam (the listing encourages building in public).

## 3. Publish the code

1. On GitHub, signed in as **CairnWorks-1**, create a **public**, empty repository named `grounded` (no README, licence or .gitignore; this folder has them).
2. From this folder:
   ```bash
   git remote add origin https://github.com/CairnWorks-1/grounded.git
   git push -u origin main
   ```
3. **Turn on the live demo (recommended, 2 minutes):** Settings, Pages, "Deploy from a branch", branch `main`, folder **`/ (root)`**, Save. After a minute or two the web app is at `https://cairnworks-1.github.io/grounded/web/` (the README links to it) and the sample reports at `https://cairnworks-1.github.io/grounded/docs/`. Open the web app, click "Etchy", and check that a report appears within about 30 seconds.
4. Check in a fresh clone that the quickstart works:
   ```bash
   git clone https://github.com/CairnWorks-1/grounded.git /tmp/grounded-check && cd /tmp/grounded-check
   npm test
   node bin/grounded.js verify docs/examples/ETCHY/report.json
   node bin/grounded.js report GM8EysYT8NRSsoULdeYShbRsUdhoUoiB9EN4eW3YETCH
   ```

If you pick a different repository name, update the clone and live-demo URLs in `README.md` and `SUBMISSION.md`, the end card text in `scripts/video/record.mjs` if you re-record, and field 1 in `SUBMISSION.md`.

## 4. Upload the video

- File: `video/grounded-demo.mp4` (about 2 minutes 33 seconds, 1920×1080, captioned, no audio). It is kept out of git on purpose; upload the local file.
- YouTube, signed in to a Cairn Works channel: visibility **Unlisted** or **Public** (both are "viewable by anyone with the link").
- Title: `Grounded: cited due diligence for long-tail Solana tokens (Long Tail hackathon)`
- Description: the one-line pitch from SUBMISSION.md, the GitHub link, and "Powered by CoinGecko API. On-chain data provided by GeckoTerminal. Research tool, not financial advice."
- The video was recorded on 12 Dec AEDT from live data. To re-record with fresh data (takes about 3 minutes, needs Chrome and ffmpeg): `node scripts/video/record.mjs`. It also refreshes the four README screenshots.

## 5. Submit on Superteam Earn

1. Sign in to Superteam Earn with the account that will receive the prize (the payout and KYC go to that account).
2. Open the Analytics track: https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data
3. Paste the fields from `SUBMISSION.md`, with the GitHub link, the YouTube link and the X handle filled in.
4. Submit before **Wed 16 Dec, 10:59 AEDT**. If Earn lets you edit a submission, you can still fix links until the deadline.

## 6. After submitting

- Keep the repository public and unchanged in substance until judging ends (22 Dec). Small fixes are fine.
- If you win: Superteam contacts the winner through Earn for KYC and the USDC payout. Within 14 days of the announcement CoinGecko sends a private form for the account that should receive the API plan.
