import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BrowserFetcher, sha256Hex } from '../src/browser-fetcher.js';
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
  assert.ok(waits.length >= 3 && waits.every((w) => w <= 5000), JSON.stringify(waits));
  const before = calls.length;
  await buildDossier(MINT, f, { asOf: AS_OF });
  assert.equal(calls.length, before); // all five from the session cache
  assert.equal(f.stats.cache, 5);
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
