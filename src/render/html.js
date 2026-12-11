// Self-contained HTML report. Every figure carries a citation chip that links to its row in the
// claims ledger, which names the API response (S#) and JSON Pointer, or the formula and inputs.
import { fmtValue, fmtPrice, esc, sourceTag, shortAddr, LEVEL_LABEL } from '../format.js';
import { summarize, RULES } from '../analyze.js';

export const ATTR = '<b>Powered by <a href="https://www.coingecko.com/en/api?utm_source=grounded&amp;utm_medium=referral">CoinGecko API</a></b> · On-chain data provided by <a href="https://www.geckoterminal.com/?utm_source=grounded&amp;utm_medium=referral">GeckoTerminal</a>';

export const CSS = `
:root{--paper:#f6f4ee;--card:#fffdf8;--ink:#1c1b17;--muted:#6b675c;--line:#e2ddcf;--cite:#0f5f5c;--flag:#b42318;--watch:#a15c07;--ok:#1f7a4a;--mono:ui-monospace,"SF Mono","JetBrains Mono",Menlo,Consolas,monospace}
*{box-sizing:border-box}html{background:var(--paper)}body{margin:0 auto;max-width:1040px;padding:36px 28px 80px;color:var(--ink);font:15px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif}
a{color:var(--cite)}h1,h2{font-family:"Iowan Old Style","Palatino Linotype",Georgia,serif;font-weight:600;letter-spacing:-.01em}
h1{font-size:38px;margin:0;line-height:1.1}h2{font-size:22px;margin:0 0 14px;padding-bottom:8px;border-bottom:1px solid var(--line)}
header{display:flex;gap:18px;align-items:center;margin-bottom:6px}header img{width:56px;height:56px;border-radius:50%;border:1px solid var(--line);background:#fff}
.kicker{font:600 12px/1 var(--mono);letter-spacing:.12em;text-transform:uppercase;color:var(--muted);margin-bottom:8px}
.meta{font:13px/1.6 var(--mono);color:var(--muted);margin:10px 0 26px}.meta b{color:var(--ink);font-weight:600}
section{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:20px 22px;margin:18px 0}
.tally{display:flex;gap:10px;margin:0 0 16px}.tally span{font:600 13px var(--mono);padding:5px 10px;border-radius:6px;border:1px solid}
.t-flag{color:var(--flag);border-color:#f1c4bf;background:#fdf1ef}.t-watch{color:var(--watch);border-color:#f0d6ad;background:#fdf6ea}.t-ok{color:var(--ok);border-color:#bfe1cc;background:#eff8f2}
.sig{display:grid;grid-template-columns:78px 1fr;gap:4px 14px;padding:12px 0;border-top:1px dashed var(--line)}.sig:first-of-type{border-top:0}
.badge{font:700 11px/1 var(--mono);letter-spacing:.08em;padding:6px 0;text-align:center;border-radius:5px;height:fit-content;border:1px solid}
.sig h3{margin:0;font-size:16px}.sig p{margin:2px 0}.figs{font:13px var(--mono)}.figs span{display:inline-block;margin-right:16px;white-space:nowrap}.rule{font:12px var(--mono);color:var(--muted)}
.v{font-family:var(--mono);font-weight:600}.cite{font:600 10px var(--mono);color:var(--cite);text-decoration:none;vertical-align:super;margin-left:2px;padding:0 3px;border:1px solid #b7d6d3;border-radius:3px;background:#eef6f5}
.cite:hover{background:var(--cite);color:#fff}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}.cell{border:1px solid var(--line);border-radius:8px;padding:10px 12px;background:#fff}.cell .l{font-size:12px;color:var(--muted)}.cell .v{font-size:19px}
table{width:100%;border-collapse:collapse;font-size:13.5px}th,td{text-align:left;padding:7px 8px;border-bottom:1px solid var(--line);vertical-align:top}th{font:600 11px var(--mono);letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}
td.num{text-align:right;font-family:var(--mono)}.mono{font-family:var(--mono);font-size:12.5px;word-break:break-all}
.bar{display:flex;height:26px;border-radius:6px;overflow:hidden;border:1px solid var(--line);margin:8px 0 6px}.bar div{display:flex;align-items:center;justify-content:center;font:600 11px var(--mono);color:#fff;white-space:nowrap;overflow:hidden}
.legend{font:12px var(--mono);color:var(--muted)}.legend i{display:inline-block;width:10px;height:10px;border-radius:2px;margin:0 5px 0 12px;vertical-align:-1px}
.spark{width:100%;height:120px;display:block}.note{font-size:13px;color:var(--muted)}
.ledger td{font-size:12.5px}.ledger tr:target{background:#fff4c2}.ledger tr:target td:first-child{box-shadow:inset 3px 0 var(--cite)}
details summary{cursor:pointer;font-weight:600;margin:4px 0 10px}
footer{margin-top:28px;font-size:12.5px;color:var(--muted);border-top:1px solid var(--line);padding-top:14px}footer b{color:var(--ink)}
.err{color:var(--flag);font:13px var(--mono)}
.lede p{font-size:17px;line-height:1.7;margin:0}.lede .v{font-size:15px}
.sig>div{min-width:0}.figs span{max-width:100%}
@media (max-width:640px){body{padding:22px 14px 60px}h1{font-size:30px}section{padding:16px 14px}.sig{grid-template-columns:1fr}.badge{width:72px}.figs span{display:block;white-space:normal}.grid{grid-template-columns:repeat(auto-fill,minmax(140px,1fr))}table{display:block;overflow-x:auto}.lede p{font-size:16px}}
`;

export function renderHtml(d, { title, verifyHint = true } = {}) {
  const L = d.ledger;
  const cite = (f) => {
    if (!f) return '';
    const tag = sourceTag(L, f);
    const tip = f.kind === 'cited' ? `${f.id} · ${f.source} ${f.pointer}` : `${f.id} · ${f.formulaText} of ${f.inputs.join(', ')}`;
    return `<a class="cite" href="#${f.id}" title="${esc(tip)}">${esc(tag)}</a>`;
  };
  const val = (f) => (f ? `<span class="v">${esc(fmtValue(f))}</span>${cite(f)}` : '<span class="v">n/a</span>');
  const cell = (label, f) => `<div class="cell"><div class="l">${esc(label)}</div>${val(f)}</div>`;
  const name = d.token.name?.value || 'Unknown token';
  const sym = d.token.symbol?.value || '';
  const counts = summarize(d);
  const order = { flag: 0, watch: 1, ok: 2, info: 3 };
  const signals = [...d.signals].sort((a, b) => order[a.level] - order[b.level]);

  const sigHtml = signals.map((s) => `
    <div class="sig"><span class="badge t-${s.level}">${LEVEL_LABEL[s.level]}</span>
      <div><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p>
      <div class="figs">${s.facts.map((id) => { const f = L.fact(id); return `<span>${esc(f.label)}: ${val(f)}</span>`; }).join('')}</div>
      <div class="rule">rule: ${esc(s.rule)}</div></div></div>`).join('');

  const h = d.holders;
  const segs = [[h.top10, 'Top 10', '#b42318'], [h.h11, h.h11?.label.includes('30') ? '11–30' : '11–20', '#d9822b'], [h.h21, h.h21?.label.includes('50') ? '31–50' : '21–40', '#c9a227'], [h.hRest, 'Rest', '#4f7d6e']].filter(([f]) => f);
  const holderBar = segs.length ? `<div class="bar">${segs.map(([f, l, col]) => `<div style="width:${Math.max(0, f.value)}%;background:${col}" title="${esc(l)} ${f.value}%">${f.value >= 7 ? `${f.value.toFixed(0)}%` : ''}</div>`).join('')}</div>
    <div class="legend">${segs.map(([f, l, col]) => `<i style="background:${col}"></i>${esc(l)} ${val(f)}`).join('')}</div>` : '<p class="note">CoinGecko has no holder distribution for this token.</p>';

  const ch = d.chain;
  const chainHtml = ch ? `
    <div class="grid">${cell('Token program', ch.program)}${cell('Mint authority', ch.mintAuth)}${cell('Freeze authority', ch.freezeAuth)}${cell('Decimals', ch.decimals)}</div>
    <table style="margin-top:14px"><tr><th>Check</th><th>CoinGecko says</th><th>Solana RPC says</th><th>Agree?</th></tr>
      <tr><td>Mint authority</td><td>${val(d.authorities.cgMint)}</td><td>${val(ch.mintAuth)}</td><td>${val(ch.mintAgrees)}</td></tr>
      <tr><td>Freeze authority</td><td>${val(d.authorities.cgFreeze)}</td><td>${val(ch.freezeAuth)}</td><td>${val(ch.freezeAgrees)}</td></tr></table>
    ${ch.extensions.length ? `<table style="margin-top:14px"><tr><th>Token-2022 extension</th><th>Level</th><th>What it means</th></tr>${ch.extensions.map((e) => `<tr><td>${val(e.fact)}</td><td><span class="badge t-${e.level === 'info' ? 'ok' : e.level}" style="padding:3px 6px">${LEVEL_LABEL[e.level]}</span></td><td>${esc(e.text)}</td></tr>`).join('')}</table>` : `<p class="note">No Token-2022 extensions: ${ch.program?.value === 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA' ? 'this is a classic SPL token.' : 'none present on the mint.'}</p>`}`
    : '<p class="err">The mint account could not be read from Solana RPC.</p>';

  const p = d.pools;
  const poolHtml = p.rows.length ? `<table><tr><th>Pool</th><th>DEX</th><th style="text-align:right">Liquidity</th><th style="text-align:right">24h volume</th><th style="text-align:right">Token price</th><th>Created</th></tr>
    ${p.rows.map((r) => `<tr><td>${esc(r.name?.value)}<div class="mono note">${esc(shortAddr(r.address))}</div></td><td>${esc(r.dex?.value)}</td><td class="num">${val(r.reserve)}</td><td class="num">${val(r.vol24)}</td><td class="num">${val(r.price)}</td><td>${val(r.created)}</td></tr>`).join('')}</table>
    <p class="note">Showing the ${p.rows.length} deepest of ${p.total} pools with liquidity in CoinGecko's top-20 list for this token. Pool liquidity counts both sides of each pool, so it can exceed the token-level total reserve that CoinGecko reports separately (used for the liquidity-to-FDV check).</p>` : '<p class="note">No pools with liquidity found.</p>';

  const hist = d.history;
  let histHtml = '<p class="note">No daily OHLCV available for the deepest pool.</p>';
  if (hist && hist.series.length >= 2) {
    const cs = hist.series.map((x) => x.c);
    const lo = Math.min(...cs), hi = Math.max(...cs);
    const pts = cs.map((c, k) => `${((k / (cs.length - 1)) * 1000).toFixed(1)},${(110 - ((c - lo) / (hi - lo || 1)) * 100).toFixed(1)}`).join(' ');
    const d0 = new Date(hist.series[0].t * 1000).toISOString().slice(0, 10), d1 = new Date(hist.series.at(-1).t * 1000).toISOString().slice(0, 10);
    histHtml = `<svg class="spark" viewBox="0 0 1000 120" preserveAspectRatio="none" role="img" aria-label="Daily closing price"><polyline fill="none" stroke="#0f5f5c" stroke-width="2.5" vector-effect="non-scaling-stroke" points="${pts}"/></svg>
      <div class="legend" style="display:flex;justify-content:space-between"><span>${d0} · low close ${esc(fmtPrice(lo))}</span><span>high close ${esc(fmtPrice(hi))} · ${d1}</span></div>
      <div class="grid" style="margin-top:12px">${cell('Days of history', hist.days)}${cell('Window high', hist.high)}${cell('Latest daily close', hist.lastClose)}${cell('Drop from window high', hist.drawdown)}</div>
      <p class="note">Daily candles of the deepest pool from CoinGecko on-chain OHLCV (${esc(sourceTag(L, hist.lastClose))}).</p>`;
  }

  const sources = L.receipts.map((r) => `<tr id="${r.id}"><td class="mono"><b>${r.id}</b></td><td>${esc(r.label)}<div class="mono note">${esc(r.method)} ${esc(r.url)}${r.request ? `<br>${esc(JSON.stringify({ method: r.request.method, params: r.request.params }))}` : ''}</div></td><td class="mono">${esc(r.source)}</td><td class="mono">${esc(r.fetchedAt)}${r.fromCache ? '<br>(from cache)' : ''}</td><td class="mono">${esc(r.sha256.slice(0, 16))}…</td></tr>`).join('');
  const ledgerRows = L.facts.map((f) => `<tr id="${f.id}"><td class="mono"><b>${f.id}</b></td><td>${esc(f.label)}</td><td class="mono">${esc(fmtValue(f))}</td><td class="mono">${f.kind === 'cited' ? `<a href="#${f.source}">${f.source}</a> ${esc(f.pointer)}` : `${esc(f.formula)}(${f.inputs.map((i) => `<a href="#${i}">${i}</a>`).join(', ')}${f.constants?.length ? `; ${esc(f.constants.join(', '))}` : ''})`}</td></tr>`).join('');

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title || `${name} (${sym}) · Grounded report`)}</title><link rel="icon" href="data:,"><style>${CSS}</style></head><body>
<div class="kicker">Grounded · Solana token due-diligence report</div>
<header>${d.imageUrl ? `<img src="${esc(d.imageUrl)}" alt="">` : ''}<div><h1>${esc(name)} <span style="color:var(--muted)">${esc(sym)}</span></h1></div></header>
<div class="meta">mint <b>${esc(d.address)}</b><br>as of <b>${esc(d.asOf)}</b> · on-chain data: <b>${esc(d.source)}</b> + <b>Solana RPC</b> · ${L.facts.length} facts from ${L.receipts.length} API responses<br>${ATTR}${d.token.categories.length ? `<br>categories: ${d.token.categories.map((f) => `${esc(f.value)}${cite(f)}`).join(', ')}` : ''}</div>
${d.errors.length ? `<section><h2>Data gaps</h2>${d.errors.map((e) => `<div class="err">${esc(e)}</div>`).join('')}</section>` : ''}
${d.summary?.length ? `<section class="lede"><h2>In brief</h2><p>${d.summary.map((parts) => parts.map((x) => (typeof x === 'string' ? esc(x) : x.cite ? cite(x.cite) : val(x))).join('')).join(' ')}</p></section>` : ''}
<section><h2>Signals</h2><div class="tally"><span class="t-flag">${counts.flag} flag</span><span class="t-watch">${counts.watch} watch</span><span class="t-ok">${counts.ok} ok</span></div>${sigHtml || '<p class="note">Not enough data to raise signals.</p>'}</section>
<section><h2>Market and liquidity</h2><div class="grid">${cell('Price', d.market.price)}${cell('FDV', d.market.fdv)}${cell('Market cap', d.market.mcap)}${cell('Total reserve in pools (token-level)', d.market.liq)}${cell('Liquidity in listed pools', p.listedLiq)}${cell('Liquidity as % of FDV', d.market.liqFdv)}${cell('24h volume', d.market.vol24)}${cell('24h volume ÷ liquidity', d.market.turnover)}${cell('Days since first pool', p.age)}${cell('Deepest pool share', p.topShare)}${cell(`Pools ≥ $${RULES.minPoolLiquidityUsd / 1000}K liquidity`, p.deepCount)}${cell('Price spread, deep pools', p.spread)}${cell('Deepest pool 24h buyers', p.tx.buyers)}${cell('Deepest pool 24h sellers', p.tx.sellers)}</div></section>
<section><h2>Holders</h2><div class="grid">${cell('Holder count', h.holders)}${cell('Top 10 hold', h.top10)}${cell('Developer wallet holds', h.devPct)}${cell('GeckoTerminal score', d.trust.gtScore)}${d.chain?.top10Accounts ? cell('10 largest token accounts (on-chain)', d.chain.top10Accounts) : ''}</div>${holderBar}<p class="note">Holder data last updated ${val(h.holdersUpdated)}. Top holders can include liquidity-pool vaults, exchanges and burn addresses.${d.chain?.top10Accounts ? ' The on-chain figure counts token accounts, not wallets, read with getTokenLargestAccounts.' : ' Set SOLANA_RPC_URL to your own RPC node to add an on-chain top-10 cross-check.'}</p></section>
<section><h2>On Solana: the mint account</h2>${chainHtml}</section>
<section><h2>Pools</h2>${poolHtml}</section>
<section><h2>Price history</h2>${histHtml}</section>
<section><h2>Sources</h2><p class="note">Each source is one API response, saved byte for byte. Its SHA-256 is recorded so the report can be re-checked${verifyHint ? ' with <code>grounded verify report.json</code>' : ''}.</p>
<table><tr><th>ID</th><th>Request</th><th>Source</th><th>Fetched</th><th>SHA-256</th></tr>${sources}</table></section>
<section><details><summary>Claims ledger: all ${L.facts.length} facts and where each came from</summary><table class="ledger"><tr><th>Fact</th><th>Claim</th><th>Value</th><th>Source + JSON Pointer, or formula</th></tr>${ledgerRows}</table></details></section>
<footer><b>Powered by <a href="https://www.coingecko.com/en/api?utm_source=grounded&amp;utm_medium=referral">CoinGecko API</a></b> · On-chain data provided by <a href="https://www.geckoterminal.com/?utm_source=grounded&amp;utm_medium=referral">GeckoTerminal</a>. Mint accounts read from a Solana RPC node. Generated by Grounded, an open-source research tool by Cairn Works. Signals are mechanical checks against published thresholds, not advice to buy, sell or hold anything. Always check the sources.</footer>
<script>function openT(){var t=document.getElementById(location.hash.slice(1));if(!t)return;var d=t.closest('details');if(d)d.open=true;t.scrollIntoView({block:'center'})}addEventListener('hashchange',openT);openT();</script>
</body></html>`;
}
