# PayPal USD (PYUSD) · Grounded report

Mint `2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo` on Solana · as of 2026-12-11T15:32:06.561Z · data: geckoterminal-public + Solana RPC · 150 facts from 5 API responses.
Every figure is tagged [fact·source]. Sources are listed at the end; quote the tags when you repeat a figure.

## In brief

PayPal USD (PYUSD) trades at $1.0003 [F3·S2] with a fully diluted valuation of $671.15M [F4·S2]. CoinGecko puts its total reserve in pools at $15.41M [F6·S2], or 2.30% [F8·S2] of that valuation; 6 [F82·S3] pool(s) hold at least $10K. The listed pools report $28.22M [F80·S3] of liquidity between them, counting both sides of each pair; the liquidity checks use the lower, token-level figure. CoinGecko counts 59,276 [F89·S1] holders; the 10 largest hold 83.4% [F90·S1] of supply. On Solana, the mint authority is still set [F114·S5] and the freeze authority is still set [F115·S5]; the mint also carries 4 Token-2022 extension(s) that give someone extra powers. Its first listed pool opened 927 days [F84·S3] ago; the latest daily close is 3.20% [F149·S4] below the high of the last 30 [F147·S4] daily candles.

## Signals: 4 flag, 5 watch, 0 ok

- **FLAG · Holder concentration.** A small group of wallets holds a large share of supply. Some may be pool vaults or exchanges; check the addresses. Supply held by top 10 holders: 83.4% [F90·S1]; Holder count: 59,276 [F89·S1]. _Rule: flag > 50% · watch > 30% held by top 10._
- **FLAG · Mint authority.** Still set on-chain: the authority can create new tokens and dilute holders. Mint authority revoked: no [F114·S5]; Mint authority (on-chain): DRXA…wApX [F102·S5]. _Rule: read from the mint account on Solana._
- **FLAG · Freeze authority.** Still set on-chain: the authority can freeze holder accounts. Freeze authority revoked: no [F115·S5]; Freeze authority (on-chain): 2apB…YJjk [F103·S5]. _Rule: read from the mint account on Solana._
- **FLAG · Token-2022: permanentDelegate.** A permanent delegate can transfer or burn tokens from any holder account. Token-2022 extension: permanentDelegate [F107·S5]. _Rule: Token-2022 extension present on the mint._
- **WATCH · Liquidity depth.** Pool liquidity is small next to the quoted valuation, so the FDV rests on thin depth. Liquidity as % of FDV: 2.30% [F8·S2]; Total reserve in pools (token-level): $15.41M [F6·S2]; Fully diluted valuation (FDV): $671.15M [F4·S2]. _Rule: flag < 2% · watch < 5% of FDV._
- **WATCH · Token-2022: mintCloseAuthority.** An authority can close the mint account once supply is zero. Token-2022 extension: mintCloseAuthority [F106·S5]. _Rule: Token-2022 extension present on the mint._
- **WATCH · Token-2022: transferFeeConfig.** Transfers pay a fee to the fee authority; the rate can be changed. Token-2022 extension: transferFeeConfig [F108·S5]. _Rule: Token-2022 extension present on the mint._
- **WATCH · Token-2022: transferHook.** Every transfer calls an external program, which can block or alter transfers. Token-2022 extension: transferHook [F111·S5]. _Rule: Token-2022 extension present on the mint._
- **WATCH · Data mismatch: market cap above FDV.** Market cap should never exceed the fully diluted valuation of one supply. CoinGecko's market cap may count supply on other chains; read both with care. Market cap ÷ FDV: 3.7× [F150·S2]; Market cap: $2.47B [F5·S2]; Fully diluted valuation (FDV): $671.15M [F4·S2]. _Rule: market cap > 1.01 × FDV._

## Key figures

| Figure | Value |
| --- | --- |
| Price | $1.0003 [F3·S2] |
| FDV | $671.15M [F4·S2] |
| Market cap | $2.47B [F5·S2] |
| Total reserve in pools (token-level) | $15.41M [F6·S2] |
| Liquidity in listed pools | $28.22M [F80·S3] |
| Liquidity as % of FDV | 2.30% [F8·S2] |
| 24h volume | $14.42M [F7·S2] |
| 24h volume ÷ liquidity | 0.9× [F9·S2] |
| Days since first pool | 927 days [F84·S3] |
| Deepest pool share of liquidity | 56.2% [F81·S3] |
| Price spread across deep pools | 0.41% [F83·S3] |
| Holder count | 59,276 [F89·S1] |
| Top 10 holders | 83.4% [F90·S1] |
| GeckoTerminal score | 79 [F98·S1] |
| Mint authority (on-chain) | DRXA…wApX [F102·S5] |
| Freeze authority (on-chain) | 2apB…YJjk [F103·S5] |
| Token program | Token-2022 [F101·S5] |
| 30-day window high | $1.0346 [F148·S4] |
| Latest daily close | $1.0014 [F146·S4] |
| Drop from window high | 3.20% [F149·S4] |

Token-2022 extensions: mintCloseAuthority (watch), permanentDelegate (flag), transferFeeConfig (watch), confidentialTransferMint (info), confidentialTransferFeeConfig (info), transferHook (watch), metadataPointer (info), tokenMetadata (info).

## Deepest pools

| Pool | DEX | Liquidity | 24h volume |
| --- | --- | --- | --- |
| PYUSD / USDC | orca | $15.85M [F10·S3] | $7.41M [F51·S3] |
| PYUSD / PRIME | orca | $9.68M [F12·S3] | $1.36M [F55·S3] |
| USDe / PYUSD | orca | $2.13M [F14·S3] | $167.8K [F59·S3] |
| PYUSD / DAI | orca | $464.4K [F16·S3] | $2 [F63·S3] |
| PYUSD / USDT | raydium-clmm | $28.9K [F18·S3] | $34.0K [F67·S3] |

## Sources

- **S1** Token info: `GET https://api.geckoterminal.com/api/v2/networks/solana/tokens/2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo/info` · fetched 2026-12-11T15:29:04.880Z (cache) · sha256 f24c7a91f0c14d8a…
- **S2** Token market data: `GET https://api.geckoterminal.com/api/v2/networks/solana/tokens/2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo` · fetched 2026-12-11T15:32:06.926Z · sha256 c99be81c5d91cd9a…
- **S3** Pools for token: `GET https://api.geckoterminal.com/api/v2/networks/solana/tokens/2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo/pools?page=1` · fetched 2026-12-11T15:32:12.158Z · sha256 c3e8d26e23a1a195…
- **S4** Daily OHLCV, deepest pool: `GET https://api.geckoterminal.com/api/v2/networks/solana/pools/9tXiuRRw7kbejLhZXtxDxYs2REe43uH2e7k1kocgdM9B/ohlcv/day?aggregate=1&limit=30&currency=usd&token=2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo` · fetched 2026-12-11T15:29:49.602Z (cache) · sha256 217148b21ba7dd12…
- **S5** Mint account (Solana RPC): `POST https://api.mainnet-beta.solana.com/` `getAccountInfo` · fetched 2026-12-11T15:32:13.384Z · sha256 955694cec4721c1c…

## Derived figures

- F8 Liquidity as % of FDV = 2.30% = ratioPct(F6, F4)
- F9 24h volume ÷ liquidity = 0.9× = ratio(F7, F6)
- F80 Liquidity in listed pools = $28.22M = sum(F10, F12, F14, F16, F18, F20, F22, F24, F26, F28, F30, F32, F34, F36, F38, F40, F42, F44, F46)
- F81 Deepest pool share of listed liquidity = 56.2% = ratioPct(F10, F80)
- F82 Pools with ≥ $10,000 liquidity = 6 = countAtLeast(F10, F12, F14, F16, F18, F20, F22, F24, F26, F28, F30, F32, F34, F36, F38, F40, F42, F44, F46; 10000)
- F83 Price spread across deep pools = 0.41% = spreadPct(F50, F54, F62, F66, F70)
- F84 Days since first listed pool = 927 days = ageDays(F11, F13, F15, F17, F19, F21, F23, F25, F27, F29, F31, F33, F35, F37, F39, F41, F43, F45, F47; 2026-12-11T15:32:06.561Z)
- F114 Mint authority revoked = no = isNull(F102)
- F115 Freeze authority revoked = no = isNull(F103)
- F147 Days of price history (max 30) = 30 = count(F116, F117, F118, F119, F120, F121, F122, F123, F124, F125, F126, F127, F128, F129, F130, F131, F132, F133, F134, F135, F136, F137, F138, F139, F140, F141, F142, F143, F144, F145)
- F148 Highest daily high in window = $1.0346 = max(F116, F117, F118, F119, F120, F121, F122, F123, F124, F125, F126, F127, F128, F129, F130, F131, F132, F133, F134, F135, F136, F137, F138, F139, F140, F141, F142, F143, F144, F145)
- F149 Drop from window high to latest close = 3.20% = drawdownPct(F116, F117, F118, F119, F120, F121, F122, F123, F124, F125, F126, F127, F128, F129, F130, F131, F132, F133, F134, F135, F136, F137, F138, F139, F140, F141, F142, F143, F144, F145, F146)
- F150 Market cap ÷ FDV = 3.7× = ratio(F5, F4)

Powered by CoinGecko API (https://www.coingecko.com/en/api) · on-chain data provided by GeckoTerminal (https://www.geckoterminal.com). Research signals only, not financial advice.