import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BrowserFetcher, sha256Hex } from '../src/browser-fetcher.js';
import { verifyBundleObject } from '../src/browser-verify.js';
import { sha256 } from '../src/fetcher.js';
import { buildDossier } from '../src/analyze.js';
import { dossierJson } from '../src/report-json.js';
import { verifyBundle, rebuildBundle } from '../src/bundle.js';
import { fakeFetch, MINT, AS_OF, tmp } from './helpers.js';

const browserFetcher = (calls = []) => new BrowserFetcher({ fetchImpl: fakeFetch({}, calls), now: () => Date.parse(AS_OF), sleep: async () => {} });

test('Web Crypto SHA-256 matches node:crypto', async () => {
  for (const s of ['', 'grounded', '{"data":{"x":"1.5"}}', 'ünïcødé ✓']) assert.equal(await sha256Hex(s), sha256(s));
});

test('the browser build produces a single-file bundle that the CLI verifies and rebuilds', async () => {
  const calls = [];
  const f = browserFetcher(calls);
  const d = await buildDossier(MINT, f, { asOf: AS_OF });
  assert.equal(calls.length, 5);
  assert.ok(calls.every((c) => !c.url.includes('mainnet-beta'))); // browser uses a CORS-friendly RPC node
  const file = join(tmp(), 'bundle.json');
  writeFileSync(file, JSON.stringify({ ...dossierJson(d), evidence: f.evidenceFor(d.ledger.receipts) }));
  const v = verifyBundle(file);
  assert.equal(v.ok, true, v.problems.join('\n'));
  assert.equal(v.checked, d.ledger.facts.length);
  const r = await rebuildBundle(file);
  assert.equal(r.ok, true, r.problems.join('\n'));
});

test('the browser fetcher caches responses and spaces calls to the free-tier limit', async () => {
  const calls = [];
  let t = Date.parse(AS_OF);
  const waits = [];
  const f = new BrowserFetcher({ fetchImpl: fakeFetch({}, calls), now: () => t, sleep: async (ms) => { waits.push(ms); t += ms; } });
  await buildDossier(MINT, f, { asOf: AS_OF });
  assert.deepEqual(waits, []); // a report's four CoinGecko calls fit in the burst allowance
  const ok = async () => ({ status: 200, ok: true, text: async () => '{}' });
  const g = new BrowserFetcher({ fetchImpl: ok, now: () => t, sleep: async (ms) => { waits.push(ms); t += ms; } });
  for (let k = 0; k < 7; k++) await g.onchain(`/x${k}`, { ttl: 60 });
  assert.deepEqual(waits, [10000, 10000, 10000]); // after a burst of 4, 6 a minute: never more than 10 in a minute
  const before = calls.length;
  await buildDossier(MINT, f, { asOf: AS_OF });
  assert.equal(calls.length, before); // all five from the session cache
  assert.equal(f.stats.cache, 5);
});

test('a 429 ends the burst allowance and widens the spacing', async () => {
  let t = Date.parse(AS_OF);
  const waits = [];
  let n = 0;
  const fetchImpl = async () => ({ status: n++ === 0 ? 429 : 200, ok: n > 1, text: async () => '{"data":{}}' });
  const f = new BrowserFetcher({ fetchImpl, now: () => t, sleep: async (ms) => { waits.push(ms); t += ms; } });
  await f.onchain('/a', { ttl: 60 });
  await f.onchain('/b', { ttl: 60 });
  await f.onchain('/c', { ttl: 60 });
  assert.equal(f.stats.retries, 1);
  assert.equal(f.next.get('gt').burst, 1);
  assert.equal(f.next.get('gt').interval, 15000);
  assert.ok(waits.slice(1).every((w) => w > 0), JSON.stringify(waits)); // no more back-to-back calls
});

test('static server serves the web app and source, but never dotfiles', async () => {
  const { startStaticServer } = await import('../src/static-server.js');
  const { fileURLToPath } = await import('node:url');
  const root = join(fileURLToPath(new URL('.', import.meta.url)), '..');
  const server = await startStaticServer(root, { port: 0 });
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    assert.equal((await fetch(`${base}/web/`)).status, 200);
    const js = await fetch(`${base}/src/analyze.js`);
    assert.equal(js.status, 200);
    assert.match(js.headers.get('content-type'), /javascript/);
    assert.equal((await fetch(`${base}/.gitignore`)).status, 404);
    assert.equal((await fetch(`${base}/test/..%2f..%2f..%2fetc/passwd`)).status, 404);
  } finally {
    server.close();
  }
});

test('a bare network error (429 without CORS headers) is retried with backoff', async () => {
  let n = 0;
  const inner = fakeFetch();
  const flaky = async (url, opts) => { if (++n <= 2) throw new TypeError('Failed to fetch'); return inner(url, opts); };
  const f = new BrowserFetcher({ fetchImpl: flaky, now: () => Date.parse(AS_OF), sleep: async () => {} });
  const r = await f.onchain(`/networks/solana/tokens/${MINT}/info`, { label: 'info' });
  assert.equal(r.json.data.attributes.symbol, 'TWO');
  assert.equal(f.stats.retries, 2);
});

test('the browser verifies a single-file bundle and catches an edited figure or edited evidence', async () => {
  const f = browserFetcher();
  const d = await buildDossier(MINT, f, { asOf: AS_OF });
  const bundle = JSON.parse(JSON.stringify({ ...dossierJson(d), evidence: f.evidenceFor(d.ledger.receipts) }));
  const ok = await verifyBundleObject(bundle);
  assert.equal(ok.ok, true, ok.problems.join('\n'));
  assert.equal(ok.checked, d.ledger.facts.length);
  // Edit one figure (the FDV) in the claims ledger.
  const forged = JSON.parse(JSON.stringify(bundle));
  const fdv = forged.ledger.facts.find((x) => x.label.startsWith('Fully diluted'));
  fdv.raw = String(Number(fdv.raw) * 2);
  const bad = await verifyBundleObject(forged);
  assert.equal(bad.ok, false);
  assert.ok(bad.problems.some((p) => p.startsWith(`${fdv.id}:`)), bad.problems.join('\n'));
  // Edit the saved response instead: its hash no longer matches.
  const edited = JSON.parse(JSON.stringify(bundle));
  const sha = edited.ledger.receipts[1].sha256;
  edited.evidence[sha] = edited.evidence[sha].replace(/"fdv_usd":"[\d.]+"/, '"fdv_usd":"1"');
  const bad2 = await verifyBundleObject(edited);
  assert.ok(bad2.problems.some((p) => p.includes('SHA-256 mismatch')), bad2.problems.join('\n'));
  await assert.rejects(verifyBundleObject({ hello: 1 }), /not a Grounded bundle/);
});

test('the rate-limit schedule survives a page load (following a link to another report)', async () => {
  let t = Date.parse(AS_OF);
  const waits = [];
  const store = new Map();
  const storage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) };
  const ok = async () => ({ status: 200, ok: true, text: async () => '{}' });
  const page = () => new BrowserFetcher({ fetchImpl: ok, storage, now: () => t, sleep: async (ms) => { waits.push(ms); t += ms; } });
  const first = page();
  for (let k = 0; k < 4; k++) await first.onchain(`/a${k}`, { ttl: 60 });
  assert.deepEqual(waits, []);
  const second = page(); // a new page in the same tab: no fresh burst
  await second.onchain('/b', { ttl: 60 });
  assert.deepEqual(waits, [10000]);
});
