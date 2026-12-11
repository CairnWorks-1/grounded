// Builds a due-diligence dossier for one Solana token. Every figure is a ledger Fact.
// Signals are rule-based and the rule text travels with the signal, so a reader can see
// exactly why something was raised. These are research signals, not recommendations.
import { Ledger } from './ledger.js';
import { TTL } from './ttl.js';
import { parseMint, isSolanaAddress } from './solana.js';

/** Thresholds for every signal. Shown in reports and documented in the README. */
export const RULES = {
  liqToFdv: { flag: 2, watch: 5 },
  top10: { flag: 50, watch: 30 },
  devHolding: { watch: 5 },
  poolConcentration: { watch: 90 },
  priceSpread: { watch: 5 },
  minPoolLiquidityUsd: 10000,
  ageDays: { watch: 7 },
  turnover: { watch: 10 },
  drawdown: { watch: 70 },
};

const NET = 'solana';

async function safe(promise) {
  try {
    return await promise;
  } catch (e) {
    return { error: e };
  }
}

/**
 * @param {string} address Solana mint address
 * @param {import('./fetcher.js').Fetcher} fetcher
 * @param {{asOf?: string}} [opts]
 */
export async function buildDossier(address, fetcher, { asOf } = {}) {
  address = String(address || '').trim();
  if (!isSolanaAddress(address)) throw new Error(`"${address}" is not a Solana mint address (base58, 32 to 44 characters)`);
  const ledger = new Ledger({ asOf: asOf || new Date(fetcher.now()).toISOString() });
  const errors = [];
  const add = (res, what) => {
    if (!res || res.error) {
      errors.push(`${what}: ${res?.error?.message || 'failed'}`);
      return null;
    }
    return ledger.addReceipt(res.receipt, res.json);
  };

  // 1. CoinGecko on-chain token info: holders, authorities, score, launchpad.
  const infoR = add(await safe(fetcher.onchain(`/networks/${NET}/tokens/${address}/info`, { ttl: TTL.tokenInfo, label: 'Token info' })), 'token info');
  // 2. Token market data: price, FDV, market cap, total liquidity, 24h volume.
  const tokR = add(await safe(fetcher.onchain(`/networks/${NET}/tokens/${address}`, { ttl: TTL.token, label: 'Token market data' })), 'token data');
  if (!infoR && !tokR) throw new Error(`CoinGecko has no on-chain data for ${address}: ${errors.join('; ')}`);
  // 3. Pools that trade this token (top 20).
  const poolsR = add(await safe(fetcher.onchain(`/networks/${NET}/tokens/${address}/pools?page=1`, { ttl: TTL.pools, label: 'Pools for token' })), 'pools');
  const poolsBody = poolsR ? ledger.bodies.get(poolsR.id) : null;
  const pools = (poolsBody?.data || []).map((p, i) => ({ i, p })).filter(({ p }) => Number(p.attributes?.reserve_in_usd) > 0);
  pools.sort((a, b) => Number(b.p.attributes.reserve_in_usd) - Number(a.p.attributes.reserve_in_usd));
  // 4. Daily OHLCV for the deepest pool.
  let ohlcvR = null;
  const top = pools[0];
  if (top) {
    ohlcvR = add(await safe(fetcher.onchain(`/networks/${NET}/pools/${top.p.attributes.address}/ohlcv/day?aggregate=1&limit=30&currency=usd&token=${address}`, { ttl: TTL.ohlcv, label: 'Daily OHLCV, deepest pool' })), 'ohlcv');
  }
  // 5. Solana RPC: the mint account itself.
  const mintR = add(await safe(fetcher.rpc('getAccountInfo', [address, { encoding: 'jsonParsed', commitment: 'confirmed' }], { ttl: TTL.rpc, label: 'Mint account (Solana RPC)' })), 'solana rpc');

  // 6. Optional: the largest token accounts, straight from the chain. The public mainnet endpoint
  //    rate-limits this method heavily, so it only runs when SOLANA_RPC_URL points at your own node.
  let largestR = null;
  if (!fetcher.rpcConf.isPublic) {
    largestR = add(await safe(fetcher.rpc('getTokenLargestAccounts', [address, { commitment: 'confirmed' }], { ttl: TTL.rpc, label: 'Largest token accounts (Solana RPC)' })), 'largest accounts');
  }

  const info = infoR ? '/data/attributes' : null;
  const tok = tokR ? '/data/attributes' : null;
  const c = (r, p, label, o) => (r ? ledger.cite(r, p, label, o) : null);

  const name = c(infoR || tokR, '/data/attributes/name', 'Name');
  const symbol = c(infoR || tokR, '/data/attributes/symbol', 'Symbol');
  const imageUrl = infoR ? ledger.bodies.get(infoR.id)?.data?.attributes?.image_url : null;

  // ---- Market & liquidity
  const price = c(tokR, `${tok}/price_usd`, 'Price', { as: 'number', unit: 'price' });
  const fdv = c(tokR, `${tok}/fdv_usd`, 'Fully diluted valuation (FDV)', { as: 'number', unit: 'usd' });
  const mcap = c(tokR, `${tok}/market_cap_usd`, 'Market cap', { as: 'number', unit: 'usd' });
  const liq = c(tokR, `${tok}/total_reserve_in_usd`, 'Total reserve in pools (token-level)', { as: 'number', unit: 'usd' });
  const vol24 = c(tokR, `${tok}/volume_usd/h24`, '24h trading volume', { as: 'number', unit: 'usd' });
  const liqFdv = ledger.derive('Liquidity as % of FDV', 'ratioPct', [liq, fdv], { unit: 'pct' });
  const turnover = ledger.derive('24h volume ÷ liquidity', 'ratio', [vol24, liq], { unit: 'x' });

  // ---- Pools (each listed pool's liquidity and creation time is cited once)
  const cited = pools.map(({ i }) => ({
    reserve: c(poolsR, `/data/${i}/attributes/reserve_in_usd`, `Pool #${i + 1} liquidity`, { as: 'number', unit: 'usd' }),
    created: c(poolsR, `/data/${i}/attributes/pool_created_at`, `Pool #${i + 1} created`, { unit: 'time' }),
  }));
  const poolRows = pools.slice(0, 8).map(({ i, p }, k) => {
    const base = `/data/${i}/attributes`;
    const isBase = p.relationships?.base_token?.data?.id === `${NET}_${address}`;
    const pricePtr = p.attributes.token_price_usd !== undefined ? `${base}/token_price_usd` : `${base}/${isBase ? 'base' : 'quote'}_token_price_usd`;
    return {
      name: c(poolsR, `${base}/name`, `Pool #${i + 1} name`, { unit: 'text' }),
      dex: c(poolsR, `/data/${i}/relationships/dex/data/id`, `Pool #${i + 1} DEX`, { unit: 'text' }),
      address: p.attributes.address,
      isBase,
      reserve: cited[k].reserve,
      created: cited[k].created,
      price: c(poolsR, pricePtr, `Pool #${i + 1} token price`, { as: 'number', unit: 'price' }),
      vol24: c(poolsR, `${base}/volume_usd/h24`, `Pool #${i + 1} 24h volume`, { as: 'number', unit: 'usd' }),
    };
  });
  const allReserves = cited.map((x) => x.reserve);
  const listedLiq = pools.length ? ledger.derive('Liquidity in listed pools', 'sum', allReserves, { unit: 'usd' }) : null;
  const topShare = pools.length ? ledger.derive('Deepest pool share of listed liquidity', 'ratioPct', [poolRows[0].reserve, listedLiq], { unit: 'pct' }) : null;
  const deep = poolRows.filter((r) => r.isBase && r.reserve?.value >= RULES.minPoolLiquidityUsd && r.price);
  const deepCount = pools.length ? ledger.derive(`Pools with ≥ $${RULES.minPoolLiquidityUsd.toLocaleString('en-US')} liquidity`, 'countAtLeast', allReserves, { unit: 'count', constants: [RULES.minPoolLiquidityUsd] }) : null;
  const spread = deep.length >= 2 ? ledger.derive('Price spread across deep pools', 'spreadPct', deep.map((r) => r.price), { unit: 'pct' }) : null;
  const allCreated = cited.map((x) => x.created).filter(Boolean);
  const age = allCreated.length ? ledger.derive('Days since first listed pool', 'ageDays', allCreated, { unit: 'days', constants: [ledger.asOf] }) : null;
  const tx = top ? {
    buys: c(poolsR, `/data/${top.i}/attributes/transactions/h24/buys`, 'Deepest pool 24h buys', { as: 'number', unit: 'count' }),
    sells: c(poolsR, `/data/${top.i}/attributes/transactions/h24/sells`, 'Deepest pool 24h sells', { as: 'number', unit: 'count' }),
    buyers: c(poolsR, `/data/${top.i}/attributes/transactions/h24/buyers`, 'Deepest pool 24h unique buyers', { as: 'number', unit: 'count' }),
    sellers: c(poolsR, `/data/${top.i}/attributes/transactions/h24/sellers`, 'Deepest pool 24h unique sellers', { as: 'number', unit: 'count' }),
  } : {};

  // ---- Holders & authorities (CoinGecko)
  const holdersIndexed = infoR && ledger.bodies.get(infoR.id)?.data?.attributes?.holders?.distribution_percentage?.top_10 != null;
  if (infoR && !holdersIndexed) errors.push('holders: CoinGecko has not indexed holder data for this token yet');
  const holders = holdersIndexed ? c(infoR, `${info}/holders/count`, 'Holder count', { as: 'number', unit: 'count' }) : null;
  const top10 = c(infoR, `${info}/holders/distribution_percentage/top_10`, 'Supply held by top 10 holders', { as: 'number', unit: 'pct' });
  const h11 = c(infoR, `${info}/holders/distribution_percentage/11_20`, 'Supply held by holders 11–20', { as: 'number', unit: 'pct' })
    || c(infoR, `${info}/holders/distribution_percentage/11_30`, 'Supply held by holders 11–30', { as: 'number', unit: 'pct' });
  const h21 = c(infoR, `${info}/holders/distribution_percentage/21_40`, 'Supply held by holders 21–40', { as: 'number', unit: 'pct' })
    || c(infoR, `${info}/holders/distribution_percentage/31_50`, 'Supply held by holders 31–50', { as: 'number', unit: 'pct' });
  const hRest = c(infoR, `${info}/holders/distribution_percentage/rest`, 'Supply held by everyone else', { as: 'number', unit: 'pct' });
  const holdersUpdated = c(infoR, `${info}/holders/last_updated`, 'Holder data last updated', { unit: 'time' });
  const devPct = c(infoR, `${info}/developer_holding_percentage`, 'Developer wallet holding', { as: 'number', unit: 'pct' });
  const cgMint = c(infoR, `${info}/mint_authority`, 'Mint authority (CoinGecko)', { unit: 'text' });
  const cgFreeze = c(infoR, `${info}/freeze_authority`, 'Freeze authority (CoinGecko)', { unit: 'text' });
  const honeypot = c(infoR, `${info}/is_honeypot`, 'Honeypot check (CoinGecko)', { unit: 'text' });
  const gtScore = c(infoR, `${info}/gt_score`, 'GeckoTerminal trust score', { as: 'number', unit: 'score' });
  const gtVerified = c(infoR, `${info}/gt_verified`, 'GeckoTerminal verified', { unit: 'bool' });
  const launchDone = c(infoR, `${info}/launchpad_details/completed`, 'Launchpad graduation completed', { unit: 'bool' });
  const coinId = c(infoR, `${info}/coingecko_coin_id`, 'CoinGecko coin ID', { unit: 'text' });
  const categories = infoR ? (ledger.bodies.get(infoR.id)?.data?.attributes?.categories || []) : [];
  const catFacts = categories.slice(0, 4).map((_, k) => c(infoR, `${info}/categories/${k}`, `Category ${k + 1}`, { unit: 'text' }));

  // ---- Solana on-chain
  const mintBody = mintR ? ledger.bodies.get(mintR.id) : null;
  const mint = parseMint(mintBody);
  const mp = '/result/value/data/parsed/info';
  let chain = null;
  if (mint) {
    chain = {
      program: c(mintR, '/result/value/owner', 'Token program (on-chain owner)', { unit: 'program' }),
      mintAuth: c(mintR, `${mp}/mintAuthority`, 'Mint authority (on-chain)', { unit: 'addr' }),
      freezeAuth: c(mintR, `${mp}/freezeAuthority`, 'Freeze authority (on-chain)', { unit: 'addr' }),
      supply: c(mintR, `${mp}/supply`, 'Raw supply (on-chain, base units)', { unit: 'text' }),
      decimals: c(mintR, `${mp}/decimals`, 'Decimals (on-chain)', { unit: 'count' }),
      extensions: mint.extensions.map((e) => ({ ...e, fact: c(mintR, `${mp}/extensions/${e.index}/extension`, `Token-2022 extension`, { unit: 'text' }) })),
    };
    chain.mintRevoked = ledger.derive('Mint authority revoked', 'isNull', [chain.mintAuth], { unit: 'bool' });
    chain.freezeRevoked = ledger.derive('Freeze authority revoked', 'isNull', [chain.freezeAuth], { unit: 'bool' });
    if (cgMint && (cgMint.value === 'yes' || cgMint.value === 'no')) chain.mintAgrees = ledger.derive('CoinGecko and chain agree on mint authority', 'yesNoMatchesNull', [cgMint, chain.mintAuth], { unit: 'bool' });
    if (cgFreeze && (cgFreeze.value === 'yes' || cgFreeze.value === 'no')) chain.freezeAgrees = ledger.derive('CoinGecko and chain agree on freeze authority', 'yesNoMatchesNull', [cgFreeze, chain.freezeAuth], { unit: 'bool' });
    const largest = largestR ? ledger.bodies.get(largestR.id)?.result?.value : null;
    if (Array.isArray(largest) && largest.length) {
      const amounts = largest.slice(0, 10).map((_, k) => c(largestR, `/result/value/${k}/amount`, `Token account #${k + 1} balance (base units)`, { as: 'number', unit: 'count' }));
      const supplyNum = c(mintR, `${mp}/supply`, 'Supply (on-chain, base units)', { as: 'number', unit: 'count' });
      const top10Sum = ledger.derive('Top 10 token accounts, total (base units)', 'sum', amounts, { unit: 'count' });
      chain.top10Accounts = ledger.derive('Supply in the 10 largest token accounts (on-chain)', 'ratioPct', [top10Sum, supplyNum], { unit: 'pct' });
      chain.largestAccounts = largest.slice(0, 10).map((a) => a.address);
    } else if (largestR) {
      errors.push(`largest accounts: ${ledger.bodies.get(largestR.id)?.error?.message || 'no data'}`);
    }
  } else if (mintR) {
    const err = mintBody?.error?.message;
    errors.push(`solana rpc: ${err ? err : 'account is not an SPL mint'}`);
  }

  // ---- Price history (daily OHLCV of the deepest pool)
  let history = null;
  if (ohlcvR) {
    const list = ledger.bodies.get(ohlcvR.id)?.data?.attributes?.ohlcv_list || [];
    if (list.length) {
      // ohlcv_list is newest first: [timestamp, open, high, low, close, volume]
      const highs = list.map((_, k) => c(ohlcvR, `/data/attributes/ohlcv_list/${k}/2`, `Daily high ${k}`, { as: 'number', unit: 'price' }));
      const lastClose = c(ohlcvR, '/data/attributes/ohlcv_list/0/4', 'Latest daily close', { as: 'number', unit: 'price' });
      history = {
        days: ledger.derive('Days of price history (max 30)', 'count', highs, { unit: 'count' }),
        high: ledger.derive('Highest daily high in window', 'max', highs, { unit: 'price' }),
        lastClose,
        drawdown: ledger.derive('Drop from window high to latest close', 'drawdownPct', [...highs, lastClose], { unit: 'pct' }),
        series: list.slice().reverse().map((row) => ({ t: row[0], c: row[4], v: row[5] })),
      };
    }
  }

  // ---- Signals
  const signals = [];
  const sig = (level, title, text, facts, rule) => signals.push({ level, title, text, facts: facts.filter(Boolean).map((f) => f.id), rule });
  if (liqFdv) {
    const v = liqFdv.value;
    sig(v < RULES.liqToFdv.flag ? 'flag' : v < RULES.liqToFdv.watch ? 'watch' : 'ok', 'Liquidity depth',
      v < RULES.liqToFdv.watch ? 'Pool liquidity is small next to the quoted valuation, so the FDV rests on thin depth.' : 'Pool liquidity is a healthy share of the quoted valuation.',
      [liqFdv, liq, fdv], `flag < ${RULES.liqToFdv.flag}% · watch < ${RULES.liqToFdv.watch}% of FDV`);
  }
  if (top10) {
    const v = top10.value;
    sig(v > RULES.top10.flag ? 'flag' : v > RULES.top10.watch ? 'watch' : 'ok', 'Holder concentration',
      v > RULES.top10.watch ? 'A small group of wallets holds a large share of supply. Some may be pool vaults or exchanges; check the addresses.' : 'Supply is spread beyond the top 10 wallets.',
      [top10, holders], `flag > ${RULES.top10.flag}% · watch > ${RULES.top10.watch}% held by top 10`);
  }
  if (devPct && devPct.value > RULES.devHolding.watch) sig('watch', 'Developer holding', 'The deployer wallet still holds a notable share of supply.', [devPct], `watch > ${RULES.devHolding.watch}%`);
  if (chain) {
    sig(chain.mintRevoked?.value ? 'ok' : 'flag', 'Mint authority', chain.mintRevoked?.value ? 'Revoked on-chain: no one can create new tokens.' : 'Still set on-chain: the authority can create new tokens and dilute holders.', [chain.mintRevoked, chain.mintAuth], 'read from the mint account on Solana');
    sig(chain.freezeRevoked?.value ? 'ok' : 'flag', 'Freeze authority', chain.freezeRevoked?.value ? 'Revoked on-chain: holder accounts cannot be frozen.' : 'Still set on-chain: the authority can freeze holder accounts.', [chain.freezeRevoked, chain.freezeAuth], 'read from the mint account on Solana');
    for (const e of chain.extensions.filter((x) => x.level !== 'info')) sig(e.level, `Token-2022: ${e.name}`, e.text, [e.fact], 'Token-2022 extension present on the mint');
    for (const [k, label] of [['mintAgrees', 'mint'], ['freezeAgrees', 'freeze']]) {
      if (chain[k] && chain[k].value === false) sig('watch', `Data mismatch: ${label} authority`, `CoinGecko's ${label}-authority flag disagrees with the mint account read just now. Trust the chain; the index may lag.`, [chain[k]], 'cross-check CoinGecko vs Solana RPC');
    }
  }
  if (mcap && fdv && mcap.value > fdv.value * 1.01) {
    const ratio = ledger.derive('Market cap ÷ FDV', 'ratio', [mcap, fdv], { unit: 'x' });
    sig('watch', 'Data mismatch: market cap above FDV', 'Market cap should never exceed the fully diluted valuation of one supply. CoinGecko\'s market cap may count supply on other chains; read both with care.', [ratio, mcap, fdv], 'market cap > 1.01 × FDV');
  }
  if (honeypot && honeypot.value === 'yes') sig('flag', 'Honeypot', 'CoinGecko marks this token as a likely honeypot (buys work, sells fail).', [honeypot], 'CoinGecko is_honeypot = yes');
  if (topShare && topShare.value > RULES.poolConcentration.watch) sig('watch', 'Single-pool dependence', 'Almost all liquidity sits in one pool; if it is withdrawn, little remains.', [topShare], `watch > ${RULES.poolConcentration.watch}% in the deepest pool`);
  if (spread && spread.value > RULES.priceSpread.watch) sig('watch', 'Price disagreement', 'Deep pools quote noticeably different prices, a sign of thin or fragmented liquidity.', [spread], `watch > ${RULES.priceSpread.watch}% spread between pools with ≥ $${RULES.minPoolLiquidityUsd.toLocaleString('en-US')} where the token is the base asset`);
  if (age && age.value < RULES.ageDays.watch) sig('watch', 'Very new', 'The first pool is less than a week old; there is little history to judge.', [age], `watch < ${RULES.ageDays.watch} days since first pool`);
  if (turnover && turnover.value > RULES.turnover.watch) sig('watch', 'Volume far above depth', 'Daily volume is many times the pool depth. That can mean bot or wash trading as well as real interest.', [turnover, vol24, liq], `watch > ${RULES.turnover.watch}× liquidity per day`);
  if (history?.drawdown && history.drawdown.value > RULES.drawdown.watch) sig('watch', 'Deep drawdown', 'The latest close is far below the high of the window.', [history.drawdown, history.high, history.lastClose], `watch > ${RULES.drawdown.watch}% below the window high`);

  // ---- A plain-language summary built only from facts (segments are text or fact references)
  const summary = [];
  const say = (...parts) => { if (parts.every((x) => x !== null && x !== undefined)) summary.push(parts); };
  const tokenName = `${name?.value || 'This token'}${symbol?.value ? ` (${symbol.value})` : ''}`;
  if (price && fdv) say(`${tokenName} trades at `, price, ' with a fully diluted valuation of ', fdv, '.');
  if (liq && liqFdv) say('CoinGecko puts its total reserve in pools at ', liq, ', or ', liqFdv, ' of that valuation', ...(deepCount ? ['; ', deepCount, ` pool(s) hold at least $${RULES.minPoolLiquidityUsd / 1000}K.`] : ['.']));
  // The token-level reserve and the pools' own liquidity are measured differently; say so rather than
  // let a reader find two "liquidity" figures that disagree.
  if (liq && listedLiq && listedLiq.value > liq.value * 1.25) say('The listed pools report ', listedLiq, ' of liquidity between them, counting both sides of each pair; the liquidity checks use the lower, token-level figure.');
  if (holders && top10) say('CoinGecko counts ', holders, ' holders; the 10 largest hold ', top10, ' of supply.');
  if (chain?.mintRevoked && chain?.freezeRevoked) {
    const risky = chain.extensions.filter((e) => e.level !== 'info');
    say('On Solana, the mint authority is ', chain.mintRevoked.value ? 'revoked' : 'still set', { cite: chain.mintRevoked }, ' and the freeze authority is ', chain.freezeRevoked.value ? 'revoked' : 'still set', { cite: chain.freezeRevoked },
      risky.length ? `; the mint also carries ${risky.length} Token-2022 extension(s) that give someone extra powers.` : '.');
  }
  if (age) say('Its first listed pool opened ', age, ' ago', ...(history?.drawdown && history?.days ? ['; the latest daily close is ', history.drawdown, ' below the high of the last ', history.days, ' daily candles.'] : ['.']));

  return {
    address,
    network: NET,
    asOf: ledger.asOf,
    summary,
    source: fetcher.source.name,
    imageUrl,
    token: { name, symbol, coinId, categories: catFacts.filter(Boolean) },
    market: { price, fdv, mcap, liq, vol24, liqFdv, turnover },
    pools: { rows: poolRows, total: pools.length, listedLiq, topShare, deepCount, spread, age, tx },
    holders: { holders, top10, h11, h21, hRest, holdersUpdated, devPct },
    authorities: { cgMint, cgFreeze, honeypot },
    trust: { gtScore, gtVerified, launchDone },
    chain,
    history,
    signals,
    errors,
    ledger,
    stats: { ...fetcher.stats },
  };
}

export const LEVEL_ORDER = { flag: 0, watch: 1, ok: 2, info: 3 };
export function summarize(dossier) {
  const counts = { flag: 0, watch: 0, ok: 0 };
  for (const s of dossier.signals) if (counts[s.level] !== undefined) counts[s.level]++;
  return counts;
}
