// Static web app: the same analysis code as the CLI, running in the browser.
import { buildDossier } from '../src/analyze.js';
import { scanPools } from '../src/scan.js';
import { renderHtml, CSS } from '../src/render/html.js';
import { renderScanHtml } from '../src/render/scan-html.js';
import { renderMarkdown } from '../src/render/markdown.js';
import { dossierJson } from '../src/report-json.js';
import { BrowserFetcher } from '../src/browser-fetcher.js';
import { verifyBundleObject } from '../src/browser-verify.js';
import { esc } from '../src/format.js';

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
  $('hint').style.display = 'none';
  logEl.textContent = '';
  $('addr').value = address;
  log(`building a report for ${address}`);
  const t0 = performance.now();
  try {
    const d = await buildDossier(address, fetcher);
    current = d;
    show(renderHtml(d, { verifyHint: false }));
    const cached = d.ledger.receipts.filter((r) => r.fromCache).length;
    log(`done in ${((performance.now() - t0) / 1000).toFixed(1)} s: ${d.ledger.facts.length} facts from ${d.ledger.receipts.length} API responses${cached ? ` (${cached} from this session's cache)` : ''}`);
    // Re-check the bundle the page offers for download, exactly as `grounded verify` would.
    const v = await verifyBundleObject(currentBundle());
    log(v.ok ? `verified in this browser: ${v.checked}/${v.total} figures match the SHA-256 of ${v.receipts} saved responses` : `verification problem: ${v.problems[0]}`);
    $('how').style.display = 'none';
    $('hint').style.display = 'block';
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
  log(`screening ${list} Solana pools (a burst of four calls, then one every 10 seconds to stay under the free tier's 10 a minute)`);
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

const currentBundle = () => ({ ...dossierJson(current), evidence: fetcher.evidenceFor(current.ledger.receipts) });

$('vf').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  logEl.textContent = '';
  log(`verifying ${file.name} in this browser (no network)`);
  let html;
  try {
    const bundle = JSON.parse(await file.text());
    const v = await verifyBundleObject(bundle);
    const who = `${bundle.token?.name || 'Token'}${bundle.token?.symbol ? ` (${bundle.token.symbol})` : ''}, mint ${bundle.address || '?'}, as of ${bundle.asOf || '?'}`;
    log(v.ok ? `VERIFIED: ${v.checked}/${v.total} facts match ${v.receipts} saved API responses` : `FAILED: ${v.problems.length} problem(s)`);
    html = v.ok
      ? `<section class="vres good"><h2>Verified: ${v.checked}/${v.total} figures</h2><p>${esc(who)}.</p><p>Every saved response matched its SHA-256, every cited figure matched the value at its JSON Pointer, and every derived figure recomputed from its inputs: no figure in this report differs from the responses it cites.</p></section>`
      : `<section class="vres bad"><h2>Failed: ${v.problems.length} problem(s)</h2><p>${esc(who)}.</p><ul>${v.problems.slice(0, 30).map((p) => `<li>${esc(p)}</li>`).join('')}</ul></section>`;
  } catch (err) {
    log(`error: ${err.message}`);
    html = `<section class="vres bad"><h2>Not verified</h2><p>${esc(err.message)}</p></section>`;
  }
  $('out').innerHTML = html;
});

$('dl').addEventListener('click', () => {
  if (!current) return;
  const bundle = currentBundle();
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
