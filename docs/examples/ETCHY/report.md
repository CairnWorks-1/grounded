# Etchy (ETCHY) · Grounded report

Mint `GM8EysYT8NRSsoULdeYShbRsUdhoUoiB9EN4eW3YETCH` on Solana · as of 2026-12-11T15:04:46.502Z · data: geckoterminal-public + Solana RPC · 144 facts from 5 API responses.
Every figure is tagged [fact·source]. Sources are listed at the end; quote the tags when you repeat a figure.

## In brief

Etchy (ETCHY) trades at $0.004549 [F3·S2] with a fully diluted valuation of $3.99M [F4·S2]. CoinGecko puts its total reserve in pools at $156.7K [F6·S2], or 3.93% [F8·S2] of that valuation; 4 [F84·S3] pool(s) hold at least $10K. The listed pools report $476.9K [F82·S3] of liquidity between them, counting both sides of each pair; the liquidity checks use the lower, token-level figure. CoinGecko counts 3,918 [F91·S1] holders; the 10 largest hold 46.3% [F92·S1] of supply. On Solana, the mint authority is revoked [F109·S5] and the freeze authority is revoked [F110·S5]. Its first listed pool opened 59 days [F86·S3] ago; the latest daily close is 34.0% [F144·S4] below the high of the last 30 [F142·S4] daily candles.

## Signals: 0 flag, 3 watch, 2 ok

- **WATCH · Liquidity depth.** Pool liquidity is small next to the quoted valuation, so the FDV rests on thin depth. Liquidity as % of FDV: 3.93% [F8·S2]; Total reserve in pools (token-level): $156.7K [F6·S2]; Fully diluted valuation (FDV): $3.99M [F4·S2]. _Rule: flag < 2% · watch < 5% of FDV._
- **WATCH · Holder concentration.** A small group of wallets holds a large share of supply. Some may be pool vaults or exchanges; check the addresses. Supply held by top 10 holders: 46.3% [F92·S1]; Holder count: 3,918 [F91·S1]. _Rule: flag > 50% · watch > 30% held by top 10._
- **WATCH · Volume far above depth.** Daily volume is many times the pool depth. That can mean bot or wash trading as well as real interest. 24h volume ÷ liquidity: 11.3× [F9·S2]; 24h trading volume: $1.76M [F7·S2]; Total reserve in pools (token-level): $156.7K [F6·S2]. _Rule: watch > 10× liquidity per day._
- **OK · Mint authority.** Revoked on-chain: no one can create new tokens. Mint authority revoked: yes [F109·S5]; Mint authority (on-chain): none (revoked) [F105·S5]. _Rule: read from the mint account on Solana._
- **OK · Freeze authority.** Revoked on-chain: holder accounts cannot be frozen. Freeze authority revoked: yes [F110·S5]; Freeze authority (on-chain): none (revoked) [F106·S5]. _Rule: read from the mint account on Solana._

## Key figures

| Figure | Value |
| --- | --- |
| Price | $0.004549 [F3·S2] |
| FDV | $3.99M [F4·S2] |
| Market cap | $3.99M [F5·S2] |
| Total reserve in pools (token-level) | $156.7K [F6·S2] |
| Liquidity in listed pools | $476.9K [F82·S3] |
| Liquidity as % of FDV | 3.93% [F8·S2] |
| 24h volume | $1.76M [F7·S2] |
| 24h volume ÷ liquidity | 11.3× [F9·S2] |
| Days since first pool | 59 days [F86·S3] |
| Deepest pool share of liquidity | 39.3% [F83·S3] |
| Price spread across deep pools | 0.45% [F85·S3] |
| Holder count | 3,918 [F91·S1] |
| Top 10 holders | 46.3% [F92·S1] |
| GeckoTerminal score | 45 [F100·S1] |
| Mint authority (on-chain) | none (revoked) [F105·S5] |
| Freeze authority (on-chain) | none (revoked) [F106·S5] |
| Token program | SPL Token [F104·S5] |
| 30-day window high | $0.007032 [F143·S4] |
| Latest daily close | $0.004639 [F141·S4] |
| Drop from window high | 34.0% [F144·S4] |

## Deepest pools

| Pool | DEX | Liquidity | 24h volume |
| --- | --- | --- | --- |
| ETCHY / WBTC | meteora-damm-v2 | $187.3K [F10·S3] | $454.1K [F53·S3] |
| ETCHY / SOL | meteora | $181.5K [F12·S3] | $1.13M [F57·S3] |
| YHCTE / ETCHY | meteora-dbc | $35.8K [F14·S3] | $2,214 [F61·S3] |
| EI / ETCHY | meteora-dbc | $28.0K [F16·S3] | $780 [F65·S3] |
| ETCHY / SOL | meteora | $9,139 [F18·S3] | $8,537 [F69·S3] |

## Sources

- **S1** Token info: `GET https://api.geckoterminal.com/api/v2/networks/solana/tokens/GM8EysYT8NRSsoULdeYShbRsUdhoUoiB9EN4eW3YETCH/info` · fetched 2026-12-11T14:59:09.688Z (cache) · sha256 bfb341a1ac6a6869…
- **S2** Token market data: `GET https://api.geckoterminal.com/api/v2/networks/solana/tokens/GM8EysYT8NRSsoULdeYShbRsUdhoUoiB9EN4eW3YETCH` · fetched 2026-12-11T15:04:47.033Z · sha256 968a1b4fcf894632…
- **S3** Pools for token: `GET https://api.geckoterminal.com/api/v2/networks/solana/tokens/GM8EysYT8NRSsoULdeYShbRsUdhoUoiB9EN4eW3YETCH/pools?page=1` · fetched 2026-12-11T15:04:51.791Z · sha256 b3cb9be3605cf7d5…
- **S4** Daily OHLCV, deepest pool: `GET https://api.geckoterminal.com/api/v2/networks/solana/pools/A17Ssu23iAdcwLx5YkZ7QxpgdLptpcsegfL9dBZJPhx2/ohlcv/day?aggregate=1&limit=30&currency=usd&token=GM8EysYT8NRSsoULdeYShbRsUdhoUoiB9EN4eW3YETCH` · fetched 2026-12-11T14:59:24.895Z (cache) · sha256 da85cbfaae5f820c…
- **S5** Mint account (Solana RPC): `POST https://api.mainnet-beta.solana.com/` `getAccountInfo` · fetched 2026-12-11T15:04:52.826Z · sha256 6c1991955d1c0d54…

## Derived figures

- F8 Liquidity as % of FDV = 3.93% = ratioPct(F6, F4)
- F9 24h volume ÷ liquidity = 11.3× = ratio(F7, F6)
- F82 Liquidity in listed pools = $476.9K = sum(F10, F12, F14, F16, F18, F20, F22, F24, F26, F28, F30, F32, F34, F36, F38, F40, F42, F44, F46, F48)
- F83 Deepest pool share of listed liquidity = 39.3% = ratioPct(F10, F82)
- F84 Pools with ≥ $10,000 liquidity = 4 = countAtLeast(F10, F12, F14, F16, F18, F20, F22, F24, F26, F28, F30, F32, F34, F36, F38, F40, F42, F44, F46, F48; 10000)
- F85 Price spread across deep pools = 0.45% = spreadPct(F52, F56)
- F86 Days since first listed pool = 59 days = ageDays(F11, F13, F15, F17, F19, F21, F23, F25, F27, F29, F31, F33, F35, F37, F39, F41, F43, F45, F47, F49; 2026-12-11T15:04:46.502Z)
- F109 Mint authority revoked = yes = isNull(F105)
- F110 Freeze authority revoked = yes = isNull(F106)
- F142 Days of price history (max 30) = 30 = count(F111, F112, F113, F114, F115, F116, F117, F118, F119, F120, F121, F122, F123, F124, F125, F126, F127, F128, F129, F130, F131, F132, F133, F134, F135, F136, F137, F138, F139, F140)
- F143 Highest daily high in window = $0.007032 = max(F111, F112, F113, F114, F115, F116, F117, F118, F119, F120, F121, F122, F123, F124, F125, F126, F127, F128, F129, F130, F131, F132, F133, F134, F135, F136, F137, F138, F139, F140)
- F144 Drop from window high to latest close = 34.0% = drawdownPct(F111, F112, F113, F114, F115, F116, F117, F118, F119, F120, F121, F122, F123, F124, F125, F126, F127, F128, F129, F130, F131, F132, F133, F134, F135, F136, F137, F138, F139, F140, F141)

Powered by CoinGecko API (https://www.coingecko.com/en/api) · on-chain data provided by GeckoTerminal (https://www.geckoterminal.com). Research signals only, not financial advice.