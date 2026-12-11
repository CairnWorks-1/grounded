// Static web app: the same analysis code as the CLI, running in the browser.
import { buildDossier } from '../src/analyze.js';
import { scanPools } from '../src/scan.js';
import { renderHtml, CSS } from '../src/render/html.js';
import { renderScanHtml } from '../src/render/scan-html.js';
import { renderMarkdown } from '../src/render/markdown.js';
import { dossierJson } from '../src/report-json.js';
import { BrowserFetcher } from '../src/browser-fetcher.js';

const $ = (id) => document.getElementById(id);
const style = document.createElement('style');
style.textContent = CSS;
document.head.prepend(style);

const logEl = $('log');
const log = (m) => { logEl.textContent += `${m}\n`; logEl.scrollTop = logEl.scrollHeight; };
const fetcher = new BrowserFetcher({ log });
let current = null;

function show(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  $('out').innerHTML = doc.body.innerHTML.replace(/<script[\s\S]*?<\/script>/gi, '');
}

// Citation chips and ledger links: open the ledger and scroll to the row.
$('out').addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const t = document.getElementById(a.getAttribute('href').slice(1));
  if (!t) return;
  e.preventDefault();
  const det = t.closest('details');
  if (det) det.open = true;
  document.querySelectorAll('.ledger tr.hit').forEach((r) => { r.classList.remove('hit'); r.style.background = ''; });
  t.classList.add('hit');
  t.style.background = '#fff4c2';
  t.scrollIntoView({ block: 'center', behavior: 'smooth' });
});

async function runReport(address) {
  $('go').disabled = true;
  $('tools').style.display = 'none';
  logEl.textContent = '';
  $('addr').value = address;
  log(`building a report for ${address}`);
  try {
    const d = await buildDossier(address, fetcher);
    current = d;
    show(renderHtml(d, { verifyHint: false }));
    log(`done: ${d.ledger.facts.length} facts from ${d.ledger.receipts.length} API responses (${d.stats.cache} from cache)`);
    $('tools').style.display = 'flex';
    $('link').href = `?address=${d.address}`;
    document.title = `${d.token.name?.value || 'Token'} · Grounded`;
  } catch (e) {
    log(`error: ${e.message}`);
    $('out').innerHTML = '';
  } finally {
    $('go').disabled = false;
  }
}

async function runScan(list) {
  $('go').disabled = true;
  logEl.textContent = '';
  log(`screening ${list} Solana pools (about one call every 5 seconds on the free tier)`);
  try {
    const s = await scanPools(fetcher, { list, limit: 8 });
    show(renderScanHtml(s, { linkReports: true, reportHref: (a) => `?address=${a}` }));
    log(`done: ${s.ledger.facts.length} facts from ${s.ledger.receipts.length} API responses`);
  } catch (e) {
    log(`error: ${e.message}`);
  } finally {
    $('go').disabled = false;
  }
}

$('dl').addEventListener('click', () => {
  if (!current) return;
  const bundle = { ...dossierJson(current), evidence: fetcher.evidenceFor(current.ledger.receipts) };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' }));
  a.download = `grounded-${current.token.symbol?.value || 'token'}-${current.address.slice(0, 6)}.json`;
  a.click();
});
$('md').addEventListener('click', async () => {
  if (!current) return;
  await navigator.clipboard.writeText(renderMarkdown(current));
  $('md').textContent = 'Copied';
  setTimeout(() => { $('md').textContent = 'Copy as Markdown'; }, 1500);
});
$('f').addEventListener('submit', (e) => {
  e.preventDefault();
  const a = $('addr').value.trim();
  history.pushState(null, '', `?address=${a}`);
  runReport(a);
});

const q = new URLSearchParams(location.search);
if (q.get('address')) runReport(q.get('address'));
else if (q.get('scan')) runScan(q.get('scan') === 'new' ? 'new' : 'trending');
