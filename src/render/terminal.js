// Terminal output for the CLI.
import { fmtValue, sourceTag, shortAddr, LEVEL_LABEL } from '../format.js';
import { summarize } from '../analyze.js';

const useColor = () => !process.env.NO_COLOR && (process.stdout.isTTY || process.env.FORCE_COLOR);
const paint = (code) => (s) => (useColor() ? `\x1b[${code}m${s}\x1b[0m` : String(s));
export const C = { bold: paint('1'), dim: paint('2'), red: paint('31'), yellow: paint('33'), green: paint('32'), cyan: paint('36'), inv: paint('7') };
const LV = { flag: (s) => C.red(C.bold(s)), watch: (s) => C.yellow(C.bold(s)), ok: (s) => C.green(C.bold(s)), info: (s) => C.dim(s) };
const pad = (s, n) => (String(s).length >= n ? String(s) : String(s) + ' '.repeat(n - String(s).length));

export function renderTerminal(d) {
  const L = d.ledger;
  const tag = (f) => (f ? C.cyan(`[${f.id}·${sourceTag(L, f)}]`) : '');
  const v = (f) => (f ? `${C.bold(fmtValue(f))} ${tag(f)}` : C.dim('n/a'));
  const c = summarize(d);
  const out = [];
  out.push(`${C.bold('Grounded')} · ${C.bold(d.token.name?.value || '?')} (${d.token.symbol?.value || '?'})  ${C.dim(d.address)}`);
  out.push(C.dim(`as of ${d.asOf} · ${d.source} + Solana RPC · ${L.facts.length} facts from ${L.receipts.length} responses (${d.stats.network} fetched, ${d.stats.cache} from cache)`));
  if (d.errors.length) out.push(C.red(`data gaps: ${d.errors.join('; ')}`));
  out.push('', `${C.bold('SIGNALS')}  ${C.red(`${c.flag} flag`)} · ${C.yellow(`${c.watch} watch`)} · ${C.green(`${c.ok} ok`)}`);
  const order = { flag: 0, watch: 1, ok: 2, info: 3 };
  for (const s of [...d.signals].sort((a, b) => order[a.level] - order[b.level])) {
    const f = L.fact(s.facts[0]);
    out.push(` ${LV[s.level](pad(LEVEL_LABEL[s.level], 6))} ${pad(s.title, 26)} ${f ? `${f.label}: ${v(f)}` : ''}`);
  }
  const m = d.market, p = d.pools, h = d.holders;
  out.push('', C.bold('KEY FIGURES'));
  for (const [label, f] of [['Price', m.price], ['FDV', m.fdv], ['Total reserve in pools', m.liq], ['Liquidity / FDV', m.liqFdv], ['24h volume', m.vol24], ['Holders', h.holders], ['Top 10 hold', h.top10], ['Top 10 accounts (chain)', d.chain?.top10Accounts], ['Mint authority (chain)', d.chain?.mintAuth], ['Freeze authority (chain)', d.chain?.freezeAuth], ['Token program', d.chain?.program], ['First pool', p.age], ['Drop from window high', d.history?.drawdown]]) {
    if (f) out.push(` ${pad(label, 26)} ${v(f)}`);
  }
  out.push('', C.bold('SOURCES'));
  for (const r of L.receipts) out.push(` ${C.cyan(r.id)} ${pad(r.label, 28)} ${C.dim(`${r.method} ${r.url.replace(/^https:\/\//, '')}`.slice(0, 110))}${r.fromCache ? C.dim(' (cache)') : ''}`);
  return out.join('\n');
}

export function renderScanTerminal(s) {
  const L = s.ledger;
  const out = [];
  out.push(`${C.bold('Grounded screen')} · ${s.list === 'new' ? 'newest' : 'trending'} Solana pools · ${C.dim(`as of ${s.asOf} · ${s.source} + Solana RPC · ${L.facts.length} facts from ${L.receipts.length} responses`)}`);
  out.push('');
  out.push(C.dim(` ${pad('TOKEN', 12)}${pad('LIQUIDITY', 11)}${pad('FDV', 10)}${pad('LIQ/FDV', 9)}${pad('AGE', 10)}${pad('HOLDERS', 9)}${pad('TOP10', 8)}${pad('MINT', 6)}${pad('FREEZE', 7)}FLAGS`));
  for (const r of s.rows) {
    const auth = (f) => (!f ? 'n/a' : f.value === null ? 'off' : 'LIVE');
    const fl = r.flags.length ? C.red(r.flags.join(', ')) : C.green('none');
    out.push(` ${pad((r.symbol?.value || shortAddr(r.address)).slice(0, 11), 12)}${pad(fmtValue(r.reserve), 11)}${pad(fmtValue(r.fdv), 10)}${pad(r.liqFdv ? fmtValue(r.liqFdv) : 'n/a', 9)}${pad(r.age ? fmtValue(r.age) : 'n/a', 10)}${pad(r.holders ? fmtValue(r.holders) : 'n/a', 9)}${pad(r.top10 ? fmtValue(r.top10) : 'n/a', 8)}${pad(auth(r.mintAuth), 6)}${pad(auth(r.freezeAuth), 7)}${fl}`);
  }
  out.push('', C.bold('WHAT THE SCREEN SAYS'));
  for (const f of s.findings) out.push(` · ${f.text}`);
  out.push('', C.dim(`Sources: ${L.receipts.map((r) => `${r.id} ${r.label}`).join(' · ')}`));
  return out.join('\n');
}
