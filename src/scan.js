// Screen: take Solana's trending or newest pools from CoinGecko, then check each base token's
// holder concentration (CoinGecko token info) and mint/freeze authorities (one Solana RPC call
// for all mints). Every cell is a ledger fact, so the screen is as checkable as a full report.
import { Ledger } from './ledger.js';
import { TTL } from './config.js';
import { parseMint } from './solana.js';
import { RULES } from './analyze.js';

const NET = 'solana';
const QUOTES = new Set(['So11111111111111111111111111111111111111112', 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB']);

export async function scanPools(fetcher, { list = 'trending', limit = 8, asOf } = {}) {
  if (!['trending', 'new'].includes(list)) throw new Error('list must be "trending" or "new"');
  limit = Math.max(1, Math.min(20, Number(limit) || 8));
  const ledger = new Ledger({ asOf: asOf || new Date(fetcher.now()).toISOString() });
  const path = list === 'new' ? `/networks/${NET}/new_pools?page=1` : `/networks/${NET}/trending_pools?page=1`;
  const res = await fetcher.onchain(path, { ttl: TTL.list, label: list === 'new' ? 'Newest Solana pools' : 'Trending Solana pools' });
  const listR = ledger.addReceipt(res.receipt, res.json);
  const seen = new Set();
  const picks = [];
  (res.json.data || []).forEach((p, i) => {
    let tok = p.relationships?.base_token?.data?.id?.replace(`${NET}_`, '');
    if (QUOTES.has(tok)) tok = p.relationships?.quote_token?.data?.id?.replace(`${NET}_`, '');
    if (!tok || seen.has(tok) || QUOTES.has(tok) || picks.length >= limit) return;
    seen.add(tok);
    picks.push({ i, address: tok });
  });

  // One RPC call reads every mint account.
  let mintsR = null;
  try {
    const r = await fetcher.rpc('getMultipleAccounts', [picks.map((x) => x.address), { encoding: 'jsonParsed', commitment: 'confirmed' }], { ttl: TTL.rpc, label: 'Mint accounts (Solana RPC)' });
    mintsR = ledger.addReceipt(r.receipt, r.json);
  } catch { /* screen still works without the chain check */ }

  const rows = [];
  for (const [k, pick] of picks.entries()) {
    const base = `/data/${pick.i}/attributes`;
    const row = {
      address: pick.address,
      pool: ledger.cite(listR, `${base}/name`, `Pool ${pick.i + 1} name`, { unit: 'text' }),
      reserve: ledger.cite(listR, `${base}/reserve_in_usd`, `Pool ${pick.i + 1} liquidity`, { as: 'number', unit: 'usd' }),
      fdv: ledger.cite(listR, `${base}/fdv_usd`, `Pool ${pick.i + 1} FDV`, { as: 'number', unit: 'usd' }),
      created: ledger.cite(listR, `${base}/pool_created_at`, `Pool ${pick.i + 1} created`, { unit: 'time' }),
      vol24: ledger.cite(listR, `${base}/volume_usd/h24`, `Pool ${pick.i + 1} 24h volume`, { as: 'number', unit: 'usd' }),
    };
    row.liqFdv = ledger.derive(`Pool ${pick.i + 1} liquidity as % of FDV`, 'ratioPct', [row.reserve, row.fdv], { unit: 'pct' });
    row.age = ledger.derive(`Pool ${pick.i + 1} age`, 'ageDays', [row.created], { unit: 'days', constants: [ledger.asOf] });
    try {
      const r = await fetcher.onchain(`/networks/${NET}/tokens/${pick.address}/info`, { ttl: TTL.tokenInfo, label: `Token info ${k + 1}` });
      const infoR = ledger.addReceipt(r.receipt, r.json);
      const a = '/data/attributes';
      row.symbol = ledger.cite(infoR, `${a}/symbol`, `Token ${k + 1} symbol`, { unit: 'text' });
      // Brand-new tokens report holders.count = 0 until CoinGecko indexes them; show n/a, not 0.
      if (r.json?.data?.attributes?.holders?.distribution_percentage?.top_10 != null) {
        row.holders = ledger.cite(infoR, `${a}/holders/count`, `Token ${k + 1} holders`, { as: 'number', unit: 'count' });
        row.top10 = ledger.cite(infoR, `${a}/holders/distribution_percentage/top_10`, `Token ${k + 1} top-10 share`, { as: 'number', unit: 'pct' });
      }
      row.cgMint = ledger.cite(infoR, `${a}/mint_authority`, `Token ${k + 1} mint authority (CoinGecko)`, { unit: 'text' });
      row.cgFreeze = ledger.cite(infoR, `${a}/freeze_authority`, `Token ${k + 1} freeze authority (CoinGecko)`, { unit: 'text' });
    } catch (e) {
      row.error = e.message;
    }
    if (mintsR) {
      const acct = ledger.bodies.get(mintsR.id)?.result?.value?.[k];
      if (parseMint({ result: { value: acct } })) {
        const mp = `/result/value/${k}/data/parsed/info`;
        row.mintAuth = ledger.cite(mintsR, `${mp}/mintAuthority`, `Token ${k + 1} mint authority (on-chain)`, { unit: 'addr' });
        row.freezeAuth = ledger.cite(mintsR, `${mp}/freezeAuthority`, `Token ${k + 1} freeze authority (on-chain)`, { unit: 'addr' });
        row.program = ledger.cite(mintsR, `/result/value/${k}/owner`, `Token ${k + 1} token program`, { unit: 'program' });
      }
    }
    row.flags = [];
    if (row.liqFdv && row.liqFdv.value < RULES.liqToFdv.flag) row.flags.push('thin liquidity');
    if (row.top10 && row.top10.value > RULES.top10.flag) row.flags.push('top-10 > 50%');
    if (row.mintAuth && row.mintAuth.value !== null) row.flags.push('mint authority live');
    if (row.freezeAuth && row.freezeAuth.value !== null) row.flags.push('freeze authority live');
    if (row.age && row.age.value < 1) row.flags.push('< 24h old');
    rows.push(row);
  }

  const n = rows.length;
  const countOf = (fn) => rows.filter(fn).length;
  const findings = [
    { text: `${countOf((r) => r.top10?.value > RULES.top10.flag)} of ${n} have more than ${RULES.top10.flag}% of supply in the top 10 wallets` },
    { text: `${countOf((r) => r.liqFdv?.value < RULES.liqToFdv.flag)} of ${n} have pool liquidity under ${RULES.liqToFdv.flag}% of FDV` },
    { text: `${countOf((r) => r.mintAuth && r.mintAuth.value !== null)} of ${n} still have a live mint authority on-chain` },
    { text: `${countOf((r) => r.freezeAuth && r.freezeAuth.value !== null)} of ${n} still have a live freeze authority on-chain` },
    { text: `${countOf((r) => r.age?.value < 1)} of ${n} pools are less than a day old` },
  ];
  return { list, asOf: ledger.asOf, source: fetcher.source.name, rows, findings, ledger, stats: { ...fetcher.stats } };
}
