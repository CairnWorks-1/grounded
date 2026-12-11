// Markdown report: compact enough for an LLM's context window, with a [F#·S#] tag on every figure.
import { fmtValue, sourceTag, LEVEL_LABEL } from '../format.js';
import { summarize } from '../analyze.js';

export function renderMarkdown(d, { ledger = true } = {}) {
  const L = d.ledger;
  const t = (f) => (f ? `${fmtValue(f)} [${f.id}·${sourceTag(L, f)}]` : 'n/a');
  const name = d.token.name?.value || 'Unknown token';
  const c = summarize(d);
  const order = { flag: 0, watch: 1, ok: 2, info: 3 };
  const out = [];
  out.push(`# ${name} (${d.token.symbol?.value || '?'}) · Grounded report`);
  out.push('');
  out.push(`Mint \`${d.address}\` on Solana · as of ${d.asOf} · data: ${d.source} + Solana RPC · ${L.facts.length} facts from ${L.receipts.length} API responses.`);
  out.push('Every figure is tagged [fact·source]. Sources are listed at the end; quote the tags when you repeat a figure.');
  if (d.errors.length) out.push('', `Data gaps: ${d.errors.join('; ')}`);
  if (d.summary?.length) out.push('', '## In brief', '', d.summary.map((parts) => parts.map((x) => (typeof x === 'string' ? x : x.cite ? ` [${x.cite.id}·${sourceTag(L, x.cite)}]` : t(x))).join('')).join(' '));
  out.push('', `## Signals: ${c.flag} flag, ${c.watch} watch, ${c.ok} ok`, '');
  for (const s of [...d.signals].sort((a, b) => order[a.level] - order[b.level])) {
    out.push(`- **${LEVEL_LABEL[s.level]} · ${s.title}.** ${s.text} ${s.facts.map((id) => `${L.fact(id).label}: ${t(L.fact(id))}`).join('; ')}. _Rule: ${s.rule}._`);
  }
  const m = d.market, p = d.pools, h = d.holders;
  out.push('', '## Key figures', '', '| Figure | Value |', '| --- | --- |');
  const rows = [
    ['Price', m.price], ['FDV', m.fdv], ['Market cap', m.mcap], ['Total reserve in pools (token-level)', m.liq], ['Liquidity in listed pools', p.listedLiq], ['Liquidity as % of FDV', m.liqFdv],
    ['24h volume', m.vol24], ['24h volume ÷ liquidity', m.turnover], ['Days since first pool', p.age], ['Deepest pool share of liquidity', p.topShare],
    ['Price spread across deep pools', p.spread], ['Holder count', h.holders], ['Top 10 holders', h.top10], ['10 largest token accounts (on-chain)', d.chain?.top10Accounts], ['Developer wallet', h.devPct],
    ['GeckoTerminal score', d.trust.gtScore], ['Mint authority (on-chain)', d.chain?.mintAuth], ['Freeze authority (on-chain)', d.chain?.freezeAuth],
    ['Token program', d.chain?.program], ['30-day window high', d.history?.high], ['Latest daily close', d.history?.lastClose], ['Drop from window high', d.history?.drawdown],
  ];
  for (const [label, f] of rows) if (f) out.push(`| ${label} | ${t(f)} |`);
  if (d.chain?.extensions?.length) out.push('', `Token-2022 extensions: ${d.chain.extensions.map((e) => `${e.name} (${e.level})`).join(', ')}.`);
  if (p.rows.length) {
    out.push('', '## Deepest pools', '', '| Pool | DEX | Liquidity | 24h volume |', '| --- | --- | --- | --- |');
    for (const r of p.rows.slice(0, 5)) out.push(`| ${r.name?.value} | ${r.dex?.value} | ${t(r.reserve)} | ${t(r.vol24)} |`);
  }
  out.push('', '## Sources', '');
  for (const r of L.receipts) out.push(`- **${r.id}** ${r.label}: \`${r.method} ${r.url}\`${r.request ? ` \`${r.request.method}\`` : ''} · fetched ${r.fetchedAt}${r.fromCache ? ' (cache)' : ''} · sha256 ${r.sha256.slice(0, 16)}…`);
  if (ledger) {
    out.push('', '## Derived figures', '');
    for (const f of L.facts.filter((x) => x.kind === 'derived')) out.push(`- ${f.id} ${f.label} = ${fmtValue(f)} = ${f.formula}(${f.inputs.join(', ')}${f.constants?.length ? `; ${f.constants.join(', ')}` : ''})`);
  }
  out.push('', 'Powered by CoinGecko API (https://www.coingecko.com/en/api) · on-chain data provided by GeckoTerminal (https://www.geckoterminal.com). Research signals only, not financial advice.');
  return out.join('\n');
}

export function renderScanMarkdown(s) {
  const L = s.ledger;
  const t = (f) => (f ? `${fmtValue(f)} [${f.id}·${sourceTag(L, f)}]` : 'n/a');
  const auth = (f) => (!f ? 'n/a' : `${f.value === null ? 'revoked' : 'LIVE'} [${f.id}·${sourceTag(L, f)}]`);
  const out = [`# Grounded screen: ${s.list === 'new' ? 'newest' : 'trending'} Solana pools`, '', `As of ${s.asOf} · data: ${s.source} + Solana RPC · ${L.facts.length} facts from ${L.receipts.length} API responses. Figures are tagged [fact·source].`, '', '## Findings', ''];
  for (const f of s.findings) out.push(`- ${f.text}`);
  out.push('', '| Token | Mint | Liquidity | FDV | Liq/FDV | Pool age | Holders | Top 10 | Mint auth. | Freeze auth. | Flags |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const r of s.rows) out.push(`| ${r.symbol?.value || '?'} | \`${r.address}\` | ${t(r.reserve)} | ${t(r.fdv)} | ${t(r.liqFdv)} | ${t(r.age)} | ${t(r.holders)} | ${t(r.top10)} | ${auth(r.mintAuth)} | ${auth(r.freezeAuth)} | ${r.flags.join(', ') || 'none'} |`);
  out.push('', '## Sources', '');
  for (const r of L.receipts) out.push(`- **${r.id}** ${r.label}: \`${r.method} ${r.url}\` · fetched ${r.fetchedAt} · sha256 ${r.sha256.slice(0, 16)}…`);
  out.push('', 'Powered by CoinGecko API (https://www.coingecko.com/en/api) · on-chain data provided by GeckoTerminal (https://www.geckoterminal.com). Research signals only, not financial advice.');
  return out.join('\n');
}
