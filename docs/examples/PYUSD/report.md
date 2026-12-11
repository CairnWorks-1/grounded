# PayPal USD (PYUSD) · Grounded report

Mint `2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo` on Solana · as of 2026-12-11T15:04:53.023Z · data: geckoterminal-public + Solana RPC · 149 facts from 5 API responses.
Every figure is tagged [fact·source]. Sources are listed at the end; quote the tags when you repeat a figure.

## In brief

PayPal USD (PYUSD) trades at $1.001 [F3·S2] with a fully diluted valuation of $671.60M [F4·S2]. Its pools hold $15.40M [F6·S2] in reserves, 2.29% [F8·S2] of that valuation, with 6 [F82·S3] pool(s) holding at least $10K. CoinGecko counts 59,276 [F89·S1] holders; the 10 largest hold 83.4% [F90·S1] of supply. On Solana, the mint authority is still set [F114·S5] and the freeze authority is still set [F115·S5]; the mint also carries 4 Token-2022 extension(s) that give someone extra powers. Its first listed pool opened 926 days [F84·S3] ago; the latest daily close is 3.27% [F149·S4] below the high of the last 30 [F147·S4] daily candles.

## Signals: 4 flag, 4 watch, 0 ok

- **FLAG · Holder concentration.** A small group of wallets holds a large share of supply. Some may be pool vaults or exchanges; check the addresses. Supply held by top 10 holders: 83.4% [F90·S1]; Holder count: 59,276 [F89·S1]. _Rule: flag > 50% · watch > 30% held by top 10._
- **FLAG · Mint authority.** Still set on-chain: the authority can create new tokens and dilute holders. Mint authority revoked: no [F114·S5]; Mint authority (on-chain): DRXA…wApX [F102·S5]. _Rule: read from the mint account on Solana._
- **FLAG · Freeze authority.** Still set on-chain: the authority can freeze holder accounts. Freeze authority revoked: no [F115·S5]; Freeze authority (on-chain): 2apB…YJjk [F103·S5]. _Rule: read from the mint account on Solana._
- **FLAG · Token-2022: permanentDelegate.** A permanent delegate can transfer or burn tokens from any holder account. Token-2022 extension: permanentDelegate [F107·S5]. _Rule: Token-2022 extension present on the mint._
- **WATCH · Liquidity depth.** Pool liquidity is small next to the quoted valuation, so the FDV rests on thin depth. Liquidity as % of FDV: 2.29% [F8·S2]; Total reserve in pools (token-level): $15.40M [F6·S2]; Fully diluted valuation (FDV): $671.60M [F4·S2]. _Rule: flag < 2% · watch < 5% of FDV._
- **WATCH · Token-2022: mintCloseAuthority.** An authority can close the mint account once supply is zero. Token-2022 extension: mintCloseAuthority [F106·S5]. _Rule: Token-2022 extension present on the mint._
- **WATCH · Token-2022: transferFeeConfig.** Transfers pay a fee to the fee authority; the rate can be changed. Token-2022 extension: transferFeeConfig [F108·S5]. _Rule: Token-2022 extension present on the mint._
- **WATCH · Token-2022: transferHook.** Every transfer calls an external program, which can block or alter transfers. Token-2022 extension: transferHook [F111·S5]. _Rule: Token-2022 extension present on the mint._

## Key figures

| Figure | Value |
| --- | --- |
| Price | $1.001 [F3·S2] |
| FDV | $671.60M [F4·S2] |
| Market cap | $2.47B [F5·S2] |
| Total reserve in pools (token-level) | $15.40M [F6·S2] |
| Liquidity as % of FDV | 2.29% [F8·S2] |
| 24h volume | $14.38M [F7·S2] |
| 24h volume ÷ liquidity | 0.9× [F9·S2] |
| Days since first pool | 926 days [F84·S3] |
| Deepest pool share of liquidity | 56.2% [F81·S3] |
| Price spread across deep pools | 0.38% [F83·S3] |
| Holder count | 59,276 [F89·S1] |
| Top 10 holders | 83.4% [F90·S1] |
| GeckoTerminal score | 79 [F98·S1] |
| Mint authority (on-chain) | DRXA…wApX [F102·S5] |
| Freeze authority (on-chain) | 2apB…YJjk [F103·S5] |
| Token program | Token-2022 [F101·S5] |
| 30-day window high | $1.0346 [F148·S4] |
| Latest daily close | $1.0007 [F146·S4] |
| Drop from window high | 3.27% [F149·S4] |

Token-2022 extensions: mintCloseAuthority (watch), permanentDelegate (flag), transferFeeConfig (watch), confidentialTransferMint (info), confidentialTransferFeeConfig (info), transferHook (watch), metadataPointer (info), tokenMetadata (info).

## Deepest pools

| Pool | DEX | Liquidity | 24h volume |
| --- | --- | --- | --- |
| PYUSD / USDC | orca | $15.81M [F10·S3] | $7.42M [F51·S3] |
| PYUSD / PRIME | orca | $9.64M [F12·S3] | $1.38M [F55·S3] |
| USDe / PYUSD | orca | $2.13M [F14·S3] | $167.8K [F59·S3] |
| PYUSD / DAI | orca | $464.4K [F16·S3] | $2 [F63·S3] |
| PYUSD / USDT | raydium-clmm | $28.9K [F18·S3] | $34.1K [F67·S3] |

## Sources

- **S1** Token info: `GET https://api.geckoterminal.com/api/v2/networks/solana/tokens/2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo/info` · fetched 2026-12-11T14:54:58.521Z (cache) · sha256 db43f8579c637732…
- **S2** Token market data: `GET https://api.geckoterminal.com/api/v2/networks/solana/tokens/2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo` · fetched 2026-12-11T15:04:53.363Z · sha256 c1df408b88d3c20f…
- **S3** Pools for token: `GET https://api.geckoterminal.com/api/v2/networks/solana/tokens/2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo/pools?page=1` · fetched 2026-12-11T15:04:58.505Z · sha256 c84682229009f4bf…
- **S4** Daily OHLCV, deepest pool: `GET https://api.geckoterminal.com/api/v2/networks/solana/pools/9tXiuRRw7kbejLhZXtxDxYs2REe43uH2e7k1kocgdM9B/ohlcv/day?aggregate=1&limit=30&currency=usd&token=2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo` · fetched 2026-12-11T14:55:36.158Z (cache) · sha256 70560bf287eb92ff…
- **S5** Mint account (Solana RPC): `POST https://api.mainnet-beta.solana.com/` `getAccountInfo` · fetched 2026-12-11T15:04:59.559Z · sha256 abfee5953494f5b3…

## Derived figures

- F8 Liquidity as % of FDV = 2.29% = ratioPct(F6, F4)
- F9 24h volume ÷ liquidity = 0.9× = ratio(F7, F6)
- F80 Liquidity in listed pools = $28.14M = sum(F10, F12, F14, F16, F18, F20, F22, F24, F26, F28, F30, F32, F34, F36, F38, F40, F42, F44, F46)
- F81 Deepest pool share of listed liquidity = 56.2% = ratioPct(F10, F80)
- F82 Pools with ≥ $10,000 liquidity = 6 = countAtLeast(F10, F12, F14, F16, F18, F20, F22, F24, F26, F28, F30, F32, F34, F36, F38, F40, F42, F44, F46; 10000)
- F83 Price spread across deep pools = 0.38% = spreadPct(F50, F54, F62, F66, F70)
- F84 Days since first listed pool = 926 days = ageDays(F11, F13, F15, F17, F19, F21, F23, F25, F27, F29, F31, F33, F35, F37, F39, F41, F43, F45, F47; 2026-12-11T15:04:53.023Z)
- F114 Mint authority revoked = no = isNull(F102)
- F115 Freeze authority revoked = no = isNull(F103)
- F147 Days of price history (max 30) = 30 = count(F116, F117, F118, F119, F120, F121, F122, F123, F124, F125, F126, F127, F128, F129, F130, F131, F132, F133, F134, F135, F136, F137, F138, F139, F140, F141, F142, F143, F144, F145)
- F148 Highest daily high in window = $1.0346 = max(F116, F117, F118, F119, F120, F121, F122, F123, F124, F125, F126, F127, F128, F129, F130, F131, F132, F133, F134, F135, F136, F137, F138, F139, F140, F141, F142, F143, F144, F145)
- F149 Drop from window high to latest close = 3.27% = drawdownPct(F116, F117, F118, F119, F120, F121, F122, F123, F124, F125, F126, F127, F128, F129, F130, F131, F132, F133, F134, F135, F136, F137, F138, F139, F140, F141, F142, F143, F144, F145, F146)

Powered by CoinGecko API (https://www.coingecko.com/en/api) · on-chain data provided by GeckoTerminal (https://www.geckoterminal.com). Research signals only, not financial advice.