# TwoStrangers (TWO) · Grounded report

Mint `7jHGjfwer6d7eMjvPuHJdxpRxsQk7TDZ7BxVyHEFpump` on Solana · as of 2026-12-11T15:04:59.733Z · data: geckoterminal-public + Solana RPC · 123 facts from 5 API responses.
Every figure is tagged [fact·source]. Sources are listed at the end; quote the tags when you repeat a figure.

## In brief

TwoStrangers (TWO) trades at $0.001151 [F3·S2] with a fully diluted valuation of $1.10M [F4·S2]. CoinGecko puts its total reserve in pools at $54.1K [F6·S2], or 4.90% [F8·S2] of that valuation; 4 [F84·S3] pool(s) hold at least $10K. The listed pools report $208.0K [F82·S3] of liquidity between them, counting both sides of each pair; the liquidity checks use the lower, token-level figure. CoinGecko counts 7,255 [F91·S1] holders; the 10 largest hold 19.2% [F92·S1] of supply. On Solana, the mint authority is revoked [F113·S5] and the freeze authority is revoked [F114·S5]. Its first listed pool opened 2 days [F86·S3] ago; the latest daily close is 59.9% [F123·S4] below the high of the last 3 [F121·S4] daily candles.

## Signals: 0 flag, 4 watch, 3 ok

- **WATCH · Liquidity depth.** Pool liquidity is small next to the quoted valuation, so the FDV rests on thin depth. Liquidity as % of FDV: 4.90% [F8·S2]; Total reserve in pools (token-level): $54.1K [F6·S2]; Fully diluted valuation (FDV): $1.10M [F4·S2]. _Rule: flag < 2% · watch < 5% of FDV._
- **WATCH · Price disagreement.** Deep pools quote noticeably different prices, a sign of thin or fragmented liquidity. Price spread across deep pools: 7.64% [F85·S3]. _Rule: watch > 5% spread between pools with ≥ $10,000 where the token is the base asset._
- **WATCH · Very new.** The first pool is less than a week old; there is little history to judge. Days since first listed pool: 2 days [F86·S3]. _Rule: watch < 7 days since first pool._
- **WATCH · Volume far above depth.** Daily volume is many times the pool depth. That can mean bot or wash trading as well as real interest. 24h volume ÷ liquidity: 63.0× [F9·S2]; 24h trading volume: $3.41M [F7·S2]; Total reserve in pools (token-level): $54.1K [F6·S2]. _Rule: watch > 10× liquidity per day._
- **OK · Holder concentration.** Supply is spread beyond the top 10 wallets. Supply held by top 10 holders: 19.2% [F92·S1]; Holder count: 7,255 [F91·S1]. _Rule: flag > 50% · watch > 30% held by top 10._
- **OK · Mint authority.** Revoked on-chain: no one can create new tokens. Mint authority revoked: yes [F113·S5]; Mint authority (on-chain): none (revoked) [F107·S5]. _Rule: read from the mint account on Solana._
- **OK · Freeze authority.** Revoked on-chain: holder accounts cannot be frozen. Freeze authority revoked: yes [F114·S5]; Freeze authority (on-chain): none (revoked) [F108·S5]. _Rule: read from the mint account on Solana._

## Key figures

| Figure | Value |
| --- | --- |
| Price | $0.001151 [F3·S2] |
| FDV | $1.10M [F4·S2] |
| Market cap | $1.10M [F5·S2] |
| Total reserve in pools (token-level) | $54.1K [F6·S2] |
| Liquidity in listed pools | $208.0K [F82·S3] |
| Liquidity as % of FDV | 4.90% [F8·S2] |
| 24h volume | $3.41M [F7·S2] |
| 24h volume ÷ liquidity | 63.0× [F9·S2] |
| Days since first pool | 2 days [F86·S3] |
| Deepest pool share of liquidity | 41.3% [F83·S3] |
| Price spread across deep pools | 7.64% [F85·S3] |
| Holder count | 7,255 [F91·S1] |
| Top 10 holders | 19.2% [F92·S1] |
| Developer wallet | 0.04% [F97·S1] |
| GeckoTerminal score | 82 [F101·S1] |
| Mint authority (on-chain) | none (revoked) [F107·S5] |
| Freeze authority (on-chain) | none (revoked) [F108·S5] |
| Token program | Token-2022 [F106·S5] |
| 30-day window high | $0.002921 [F122·S4] |
| Latest daily close | $0.001171 [F120·S4] |
| Drop from window high | 59.9% [F123·S4] |

Token-2022 extensions: metadataPointer (info), tokenMetadata (info).

## Deepest pools

| Pool | DEX | Liquidity | 24h volume |
| --- | --- | --- | --- |
| TWO / SOL | pumpswap | $86.0K [F10·S3] | $2.02M [F53·S3] |
| TWO / SOL | meteora | $59.5K [F12·S3] | $896.6K [F57·S3] |
| twocats / TWO | pump-fun | $20.8K [F14·S3] | $6 [F61·S3] |
| TWO / USDC | meteora-dlmm-pro | $11.3K [F16·S3] | $44.1K [F65·S3] |
| TWO / SOL | meteora-dlmm-pro | $7,907 [F18·S3] | $133.1K [F69·S3] |

## Sources

- **S1** Token info: `GET https://api.geckoterminal.com/api/v2/networks/solana/tokens/7jHGjfwer6d7eMjvPuHJdxpRxsQk7TDZ7BxVyHEFpump/info` · fetched 2026-12-11T15:05:00.181Z · sha256 6848835edf27e708…
- **S2** Token market data: `GET https://api.geckoterminal.com/api/v2/networks/solana/tokens/7jHGjfwer6d7eMjvPuHJdxpRxsQk7TDZ7BxVyHEFpump` · fetched 2026-12-11T15:05:34.178Z · sha256 49fcb3174c248ed2…
- **S3** Pools for token: `GET https://api.geckoterminal.com/api/v2/networks/solana/tokens/7jHGjfwer6d7eMjvPuHJdxpRxsQk7TDZ7BxVyHEFpump/pools?page=1` · fetched 2026-12-11T15:05:49.181Z · sha256 395d68ea9b2123f2…
- **S4** Daily OHLCV, deepest pool: `GET https://api.geckoterminal.com/api/v2/networks/solana/pools/HdngvFTYVLFETcmv5ND3G3upH4yNR5r6NLyFUJtYD5mo/ohlcv/day?aggregate=1&limit=30&currency=usd&token=7jHGjfwer6d7eMjvPuHJdxpRxsQk7TDZ7BxVyHEFpump` · fetched 2026-12-11T15:06:04.453Z · sha256 b9de572772544087…
- **S5** Mint account (Solana RPC): `POST https://api.mainnet-beta.solana.com/` `getAccountInfo` · fetched 2026-12-11T15:06:05.472Z · sha256 7f521166c0d4b372…

## Derived figures

- F8 Liquidity as % of FDV = 4.90% = ratioPct(F6, F4)
- F9 24h volume ÷ liquidity = 63.0× = ratio(F7, F6)
- F82 Liquidity in listed pools = $208.0K = sum(F10, F12, F14, F16, F18, F20, F22, F24, F26, F28, F30, F32, F34, F36, F38, F40, F42, F44, F46, F48)
- F83 Deepest pool share of listed liquidity = 41.3% = ratioPct(F10, F82)
- F84 Pools with ≥ $10,000 liquidity = 4 = countAtLeast(F10, F12, F14, F16, F18, F20, F22, F24, F26, F28, F30, F32, F34, F36, F38, F40, F42, F44, F46, F48; 10000)
- F85 Price spread across deep pools = 7.64% = spreadPct(F52, F56, F64)
- F86 Days since first listed pool = 2 days = ageDays(F11, F13, F15, F17, F19, F21, F23, F25, F27, F29, F31, F33, F35, F37, F39, F41, F43, F45, F47, F49; 2026-12-11T15:04:59.733Z)
- F113 Mint authority revoked = yes = isNull(F107)
- F114 Freeze authority revoked = yes = isNull(F108)
- F115 CoinGecko and chain agree on mint authority = yes = yesNoMatchesNull(F98, F107)
- F116 CoinGecko and chain agree on freeze authority = yes = yesNoMatchesNull(F99, F108)
- F121 Days of price history (max 30) = 3 = count(F117, F118, F119)
- F122 Highest daily high in window = $0.002921 = max(F117, F118, F119)
- F123 Drop from window high to latest close = 59.9% = drawdownPct(F117, F118, F119, F120)

Powered by CoinGecko API (https://www.coingecko.com/en/api) · on-chain data provided by GeckoTerminal (https://www.geckoterminal.com). Research signals only, not financial advice.