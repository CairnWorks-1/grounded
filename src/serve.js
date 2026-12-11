// A small local web UI (node:http, no dependencies): type a mint address, get a cited report.
import { createServer } from 'node:http';
import { buildDossier } from './analyze.js';
import { scanPools } from './scan.js';
import { renderHtml, CSS } from './render/html.js';
import { renderScanHtml } from './render/scan-html.js';
import { dossierJson } from './bundle.js';
import { esc } from './format.js';

const EXAMPLES = [
  ['JUP', 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN'],
  ['BONK', 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'],
];

function home(source) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Grounded</title><style>${CSS}
form{display:flex;gap:10px;margin:18px 0}input{flex:1;font:15px var(--mono);padding:12px 14px;border:1px solid var(--line);border-radius:8px;background:#fff}button,.btn{font:600 14px system-ui;padding:12px 18px;border-radius:8px;border:1px solid var(--cite);background:var(--cite);color:#fff;cursor:pointer;text-decoration:none}.btn.alt{background:#fff;color:var(--cite)}</style></head><body>
<div class="kicker">Grounded · Solana token due diligence</div><h1>Every figure, with its receipt.</h1>
<p style="max-width:680px;font-size:17px">Paste a Solana token mint address. Grounded pulls CoinGecko on-chain data and the mint account from Solana, runs published checks on liquidity, holder concentration and authorities, and cites the exact API response behind every number.</p>
<form action="/report"><input name="address" placeholder="Solana mint address, e.g. 7jHG…pump" autofocus required pattern="[1-9A-HJ-NP-Za-km-z]{32,44}"><button>Build report</button></form>
<p><a class="btn alt" href="/scan?list=trending">Screen trending pools</a> <a class="btn alt" href="/scan?list=new">Screen newest pools</a></p>
<p class="note">Examples: ${EXAMPLES.map(([s, a]) => `<a href="/report?address=${a}">${s}</a>`).join(' · ')} · data source: <b>${esc(source)}</b></p>
<footer><b>Data provided by <a href="https://www.coingecko.com/en/api">CoinGecko</a></b>. Research tool; not financial advice.</footer></body></html>`;
}

export function startServer(fetcher, { port = 8787, host = '127.0.0.1', log = console.error } = {}) {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const send = (code, body, type = 'text/html; charset=utf-8') => { res.writeHead(code, { 'content-type': type }); res.end(body); };
    try {
      if (url.pathname === '/') return send(200, home(fetcher.source.name));
      if (url.pathname === '/report' || url.pathname === '/api/report') {
        const d = await buildDossier(url.searchParams.get('address'), fetcher);
        if (url.pathname === '/api/report') return send(200, JSON.stringify(dossierJson(d), null, 2), 'application/json');
        return send(200, renderHtml(d, { verifyHint: false }));
      }
      if (url.pathname === '/scan') {
        const s = await scanPools(fetcher, { list: url.searchParams.get('list') || 'trending', limit: url.searchParams.get('limit') || 8 });
        return send(200, renderScanHtml(s, { linkReports: true }));
      }
      return send(404, 'not found', 'text/plain');
    } catch (e) {
      log(`error: ${e.message}`);
      return send(400, `<!doctype html><meta charset="utf-8"><style>${CSS}</style><div class="kicker">Grounded</div><h1>Could not build that</h1><p class="err">${esc(e.message)}</p><p><a href="/">Back</a></p>`);
    }
  });
  return new Promise((resolve) => server.listen(port, host, () => resolve(server)));
}
