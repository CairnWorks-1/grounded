import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RateLimiter, redactUrl } from '../src/fetcher.js';
import { onchainSource } from '../src/config.js';
import { testFetcher, MINT } from './helpers.js';

test('rate limiter spaces calls to the per-minute budget', async () => {
  let t = 0;
  const waits = [];
  const rl = new RateLimiter(30, { now: () => t, sleep: async (ms) => { waits.push(ms); } });
  await rl.take(); await rl.take(); await rl.take();
  assert.deepEqual(waits, [2000, 4000]);
  t = 10000; // after a quiet period no wait is needed
  assert.equal(await rl.take(), 0);
});

test('rate limiter burst: the first calls go out together, the long-run rate stays at the budget', async () => {
  let t = 0;
  const waits = [];
  const rl = new RateLimiter(12, { burst: 4, now: () => t, sleep: async (ms) => { waits.push(ms); t += ms; } });
  for (let k = 0; k < 4; k++) await rl.take();
  assert.deepEqual(waits, []);
  for (let k = 0; k < 12; k++) await rl.take();
  assert.equal(waits.length, 12);
  assert.ok(waits.every((w) => w === 5000));
  assert.ok(t <= 60000, `16 calls took ${t} ms`); // burst + perMinute calls in the first minute, no more
  assert.ok(await rl.take() > 0); // the 17th waits
  t += 60000; // after a quiet minute the burst allowance is back
  waits.length = 0;
  for (let k = 0; k < 4; k++) await rl.take();
  assert.deepEqual(waits, []);
});

test('second request is served from the disk cache', async () => {
  const calls = [];
  const f = testFetcher({ calls });
  const a = await f.onchain(`/networks/solana/tokens/${MINT}/info`, { ttl: 60, label: 'info' });
  const b = await f.onchain(`/networks/solana/tokens/${MINT}/info`, { ttl: 60, label: 'info' });
  assert.equal(calls.length, 1);
  assert.equal(a.receipt.fromCache, false);
  assert.equal(b.receipt.fromCache, true);
  assert.equal(a.receipt.sha256, b.receipt.sha256);
  assert.deepEqual(f.stats, { network: 1, cache: 1, waitedMs: 0, retries: 0 });
});

test('offline mode never touches the network', async () => {
  const calls = [];
  const f = testFetcher({ calls, mode: 'offline' });
  await assert.rejects(f.onchain('/networks/solana/tokens/x/info', { ttl: 60 }), /offline mode/);
  assert.equal(calls.length, 0);
});

test('429 responses are retried with backoff and slow the limiter down', async () => {
  let n = 0;
  const fetchImpl = async () => {
    n++;
    if (n < 3) return { status: 429, ok: false, text: async () => 'slow down', headers: { get: () => null } };
    return { status: 200, ok: true, text: async () => '{"ok":true}', headers: { get: () => null } };
  };
  const f = testFetcher({ fetchImpl });
  const before = 10; // 6000 per minute
  const r = await f.onchain('/x', { ttl: 1 });
  assert.equal(r.json.ok, true);
  assert.equal(f.stats.retries, 2);
  assert.ok(f.limiter('geckoterminal-public', 6000).interval > before);
});

test('non-2xx responses throw with the status code', async () => {
  const f = testFetcher({ fetchImpl: async () => ({ status: 404, ok: false, text: async () => 'nope', headers: { get: () => null } }) });
  await assert.rejects(f.onchain('/missing', { ttl: 1 }), /HTTP 404/);
});

test('API keys never appear in receipts', () => {
  assert.equal(redactUrl('https://rpc.example.com/?api-key=abc123&x=1'), 'https://rpc.example.com/?api-key=REDACTED&x=1');
  assert.equal(redactUrl('https://x.io/ohlcv/day?token=So111'), 'https://x.io/ohlcv/day?token=So111');
});

test('source selection: pro key, then demo key, then keyless GeckoTerminal', () => {
  assert.equal(onchainSource({ COINGECKO_PRO_API_KEY: 'p', COINGECKO_DEMO_API_KEY: 'd' }).base, 'https://pro-api.coingecko.com/api/v3/onchain');
  assert.equal(onchainSource({ COINGECKO_DEMO_API_KEY: 'd' }).headers['x-cg-demo-api-key'], 'd');
  const pub = onchainSource({});
  assert.equal(pub.base, 'https://api.geckoterminal.com/api/v2');
  assert.deepEqual(pub.headers, {});
});
