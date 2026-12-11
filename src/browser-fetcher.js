// Browser version of the Fetcher: same receipts and rate limiting, Web Crypto for SHA-256,
// sessionStorage for the cache, and every response body kept so the page can offer a
// single-file, verifiable bundle. Used by the static web app in web/.
import { TTL } from './ttl.js';
import { redactUrl } from './redact.js';
import { RateLimiter, BURST } from './ratelimit.js';

export const PUBLIC_GECKOTERMINAL = 'https://api.geckoterminal.com/api/v2';
// The public mainnet-beta endpoint refuses browser origins; this public node allows CORS.
export const BROWSER_SOLANA_RPC = 'https://solana-rpc.publicnode.com';

export async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const memoryStorage = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};

export class BrowserFetcher {
  constructor({ rpcUrl = BROWSER_SOLANA_RPC, fetchImpl = (...a) => globalThis.fetch(...a), storage, now = () => Date.now(), sleep, log = () => {}, burst = BURST } = {}) {
    this.source = { name: 'geckoterminal-public', base: PUBLIC_GECKOTERMINAL, headers: {}, perMinute: 6 }; // + burst of 4: at most 10 calls a minute, the published keyless limit
    this.rpcConf = { url: rpcUrl, isPublic: true, perMinute: 60 };
    this.fetchImpl = fetchImpl;
    this.storage = storage || (typeof sessionStorage !== 'undefined' ? sessionStorage : memoryStorage());
    this.now = now;
    this.sleep = sleep || ((ms) => new Promise((r) => setTimeout(r, ms)));
    this.log = log;
    this.next = new Map(); // limiter key -> RateLimiter
    this.burst = burst;
    this.bodies = new Map(); // sha256 -> exact response text
    this.stats = { network: 0, cache: 0, waitedMs: 0, retries: 0 };
  }

  async take(key, perMinute) {
    // The limiter's schedule is kept in session storage, so following a link to another report
    // (a new page load) does not reset the budget.
    const stateKey = `grounded:limiter:${key}`;
    if (!this.next.has(key)) {
      const lim = new RateLimiter(perMinute, { burst: this.burst, now: this.now });
      try { lim.next = Number(JSON.parse(this.storage.getItem(stateKey) || 'null')?.next) || 0; } catch { /* no saved schedule */ }
      this.next.set(key, lim);
    }
    const wait = this.next.get(key).delay();
    try { this.storage.setItem(stateKey, JSON.stringify({ next: this.next.get(key).next })); } catch { /* storage unavailable */ }
    if (wait > 0) {
      this.log(`waiting ${(wait / 1000).toFixed(1)} s (free-tier rate limit)`);
      this.stats.waitedMs += wait;
      await this.sleep(wait);
    }
  }

  /** After a 429 (or a blocked request), stop bursting and space calls further apart. */
  slowDown(key) {
    const lim = this.next.get(key);
    if (!lim) return;
    lim.burst = 1;
    lim.interval = Math.min(Math.round(lim.interval * 1.5), 15000);
    lim.next = this.now(); // the retry waits out the backoff; later calls keep the wider spacing
  }

  async request({ kind, url, method = 'GET', headers = {}, body, ttl, label, limiterKey, perMinute }) {
    const shownUrl = redactUrl(url);
    const key = `grounded:${method} ${shownUrl}${body ? ` ${body}` : ''}`;
    let hit = null;
    try { hit = JSON.parse(this.storage.getItem(key) || 'null'); } catch { hit = null; }
    if (hit && (this.now() - Date.parse(hit.fetchedAt)) / 1000 <= ttl) {
      this.stats.cache++;
      this.bodies.set(hit.sha256, hit.text);
      return { receipt: { kind, label, method, url: shownUrl, request: body ? JSON.parse(body) : undefined, source: hit.source, fetchedAt: hit.fetchedAt, status: hit.status, sha256: hit.sha256, bytes: hit.text.length, fromCache: true }, json: JSON.parse(hit.text) };
    }
    for (let attempt = 0; ; attempt++) {
      await this.take(limiterKey, perMinute);
      this.log(`${method} ${shownUrl.replace(/^https:\/\//, '')}`);
      let res;
      try {
        res = await this.fetchImpl(url, { method, headers: { accept: 'application/json', ...headers }, body });
      } catch (e) {
        // A rate-limit (429) reply without CORS headers reaches the page as a bare network error.
        if (attempt >= 4) throw new Error(`${e.message} (${shownUrl}); the free API may be rate limiting, try again in a minute`);
        this.stats.retries++;
        this.slowDown(limiterKey);
        const waitMs = 2500 * 2 ** (attempt + 1);
        this.log(`request blocked (likely rate limited); retrying in ${waitMs / 1000} s`);
        await this.sleep(waitMs);
        continue;
      }
      this.stats.network++;
      const text = await res.text();
      if (res.status === 429 && attempt < 4) {
        this.stats.retries++;
        this.slowDown(limiterKey);
        const waitMs = 2500 * 2 ** (attempt + 1);
        this.log(`rate limited; retrying in ${waitMs / 1000} s`);
        await this.sleep(waitMs);
        continue;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${shownUrl}`);
      const meta = { source: kind === 'solana-rpc' ? 'solana-rpc' : this.source.name, fetchedAt: new Date(this.now()).toISOString(), status: res.status, sha256: await sha256Hex(text) };
      this.bodies.set(meta.sha256, text);
      try { this.storage.setItem(key, JSON.stringify({ ...meta, text })); } catch { /* storage full: skip caching */ }
      return { receipt: { kind, label, method, url: shownUrl, request: body ? JSON.parse(body) : undefined, source: meta.source, fetchedAt: meta.fetchedAt, status: meta.status, sha256: meta.sha256, bytes: text.length, fromCache: false }, json: JSON.parse(text) };
    }
  }

  onchain(path, { ttl = TTL.token, label } = {}) {
    return this.request({ kind: 'coingecko-onchain', url: this.source.base + path, ttl, label, limiterKey: 'gt', perMinute: this.source.perMinute });
  }

  rpc(method, params, { ttl = TTL.rpc, label } = {}) {
    return this.request({ kind: 'solana-rpc', url: this.rpcConf.url, method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), ttl, label, limiterKey: 'rpc', perMinute: this.rpcConf.perMinute });
  }

  /** Exact bodies of the given receipts, keyed by SHA-256, for a single-file bundle. */
  evidenceFor(receipts) {
    return Object.fromEntries(receipts.map((r) => [r.sha256, this.bodies.get(r.sha256)]));
  }
}
