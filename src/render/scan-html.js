// HTML page for a screen of trending or new Solana pools.
import { CSS } from './html.js';
import { fmtValue, esc, sourceTag, shortAddr } from '../format.js';

export function renderScanHtml(s, { linkReports = false, reportHref = (a) => `/report?address=${a}` } = {}) {
  const L = s.ledger;
  const cell = (f) => (f ? `<span class="v">${esc(fmtValue(f))}</span><a class="cite" href="#${f.id}" title="${esc(f.kind === 'cited' ? `${f.id} · ${f.source} ${f.pointer}` : `${f.id} · ${f.formulaText}`)}">${esc(sourceTag(L, f))}</a>` : '<span class="note">n/a</span>');
  const auth = (f) => (!f ? '<span class="note">n/a</span>' : `<span class="v" style="color:${f.value === null ? 'var(--ok)' : 'var(--flag)'}">${f.value === null ? 'revoked' : 'LIVE'}</span><a class="cite" href="#${f.id}">${esc(sourceTag(L, f))}</a>`);
  const rows = s.rows.map((r) => `<tr><td><b>${esc(r.symbol?.value || shortAddr(r.address))}</b><div class="mono note">${linkReports ? `<a href="${esc(reportHref(r.address))}">${esc(shortAddr(r.address))} · full report</a>` : esc(shortAddr(r.address))}</div></td>
    <td class="num">${cell(r.reserve)}</td><td class="num">${cell(r.fdv)}</td><td class="num">${cell(r.liqFdv)}</td><td class="num">${cell(r.age)}</td><td class="num">${cell(r.holders)}</td><td class="num">${cell(r.top10)}</td><td>${auth(r.mintAuth)}</td><td>${auth(r.freezeAuth)}</td>
    <td>${r.flags.length ? r.flags.map((x) => `<span class="badge t-flag" style="padding:3px 6px;margin:0 4px 4px 0;display:inline-block">${esc(x)}</span>`).join('') : '<span class="badge t-ok" style="padding:3px 6px;display:inline-block">none</span>'}</td></tr>`).join('');
  const ledgerRows = L.facts.map((f) => `<tr id="${f.id}"><td class="mono"><b>${f.id}</b></td><td>${esc(f.label)}</td><td class="mono">${esc(fmtValue(f))}</td><td class="mono">${f.kind === 'cited' ? `${f.source} ${esc(f.pointer)}` : `${esc(f.formula)}(${f.inputs.join(', ')})`}</td></tr>`).join('');
  const sources = L.receipts.map((r) => `<tr><td class="mono"><b>${r.id}</b></td><td>${esc(r.label)}<div class="mono note">${esc(r.method)} ${esc(r.url)}</div></td><td class="mono">${esc(r.fetchedAt)}${r.fromCache ? ' (cache)' : ''}</td><td class="mono">${esc(r.sha256.slice(0, 16))}…</td></tr>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Grounded screen · ${s.list} Solana pools</title><link rel="icon" href="data:,"><style>${CSS} body{max-width:1240px}</style></head><body>
<div class="kicker">Grounded · long-tail screen</div><h1>${s.list === 'new' ? 'Newest' : 'Trending'} Solana pools, checked</h1>
<div class="meta">as of <b>${esc(s.asOf)}</b> · on-chain data: <b>${esc(s.source)}</b> + <b>Solana RPC</b> · ${L.facts.length} facts from ${L.receipts.length} API responses</div>
<section><h2>What the screen says</h2><ul>${s.findings.map((f) => `<li>${esc(f.text)}</li>`).join('')}</ul></section>
<section><table><tr><th>Token</th><th style="text-align:right">Liquidity</th><th style="text-align:right">FDV</th><th style="text-align:right">Liq / FDV</th><th style="text-align:right">Pool age</th><th style="text-align:right">Holders</th><th style="text-align:right">Top 10</th><th>Mint auth.</th><th>Freeze auth.</th><th>Flags</th></tr>${rows}</table></section>
<section><h2>Sources</h2><table><tr><th>ID</th><th>Request</th><th>Fetched</th><th>SHA-256</th></tr>${sources}</table></section>
<section><details><summary>Claims ledger: ${L.facts.length} facts</summary><table class="ledger">${ledgerRows}</table></details></section>
<footer><b>Powered by <a href="https://www.coingecko.com/en/api?utm_source=grounded&amp;utm_medium=referral">CoinGecko API</a></b> · On-chain data provided by <a href="https://www.geckoterminal.com/?utm_source=grounded&amp;utm_medium=referral">GeckoTerminal</a>. Mint accounts read from a Solana RPC node. Mechanical checks against published thresholds; not advice to buy, sell or hold anything.</footer>
<script>function openT(){var t=document.getElementById(location.hash.slice(1));if(!t)return;var d=t.closest('details');if(d)d.open=true;t.scrollIntoView({block:'center'})}addEventListener('hashchange',openT);openT();</script>
</body></html>`;
}
