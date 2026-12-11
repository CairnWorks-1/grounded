// HTTP client with a disk cache, a per-host rate limiter and a receipt for every response.
// A receipt records exactly which request produced a body, when, and the SHA-256 of the
// bytes, so every figure in a report can be traced to (and re-checked against) a response.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export const sha256 = (s) => createHash('sha256').update(s).digest('hex');

/** Remove credentials from a URL before it is shown or stored in a receipt. */
export function redactUrl(url) {
  try {
    const u = new URL(url);
    for (const k of [...u.searchParams.keys()]) {
      if (/^(api[-_]?key|apikey|key|access[-_]?token|secret|x[-_]cg[-_].*)$/i.test(k)) u.searchParams.set(k, 'REDACTED');
    }
    return u.toString();
  } catch {
    return url;
  }
}

export class RateLimiter {
  constructor(perMinute, { now = () => Date.now(), sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
    this.interval = Math.ceil(60000 / perMinute);
    this.next = 0;
    this.now = now;
    this.sleep = sleep;
  }
  async take() {
    const t = this.now();
    const wait = Math.max(0, this.next - t);
    this.next = Math.max(t, this.next) + this.interval;
    if (wait > 0) await this.sleep(wait);
    return wait;
  }
}

export class HttpError extends Error {
  constructor(status, url, body) {
    super(`HTTP ${status} for ${redactUrl(url)}${body ? `: ${String(body).slice(0, 200)}` : ''}`);
    this.status = status;
  }
}

export class Fetcher {
  /**
   * @param {object} o
   * @param {{name:string, base:string, headers:object, perMinute:number}} o.source CoinGecko on-chain source
   * @param {{url:string, perMinute:number}} o.rpc Solana JSON-RPC endpoint
   * @param {string} o.cacheDir
   * @param {'normal'|'fresh'|'offline'} [o.mode] offline = cache only (replay), fresh = skip cache reads
   */
  constructor({ source, rpc, cacheDir, mode = 'normal', fetchImpl = globalThis.fetch, now = () => Date.now(), sleep, log = () => {} }) {
    this.source = source;
    this.rpcConf = rpc;
    this.cacheDir = cacheDir;
    this.mode = mode;
    this.fetchImpl = fetchImpl;
    this.now = now;
    this.sleep = sleep || ((ms) => new Promise((r) => setTimeout(r, ms)));
    this.log = log;
    this.limiters = new Map();
    this.stats = { network: 0, cache: 0, waitedMs: 0, retries: 0 };
  }

  limiter(key, perMinute) {
    if (!this.limiters.has(key)) this.limiters.set(key, new RateLimiter(perMinute, { now: this.now, sleep: this.sleep }));
    return this.limiters.get(key);
  }

  rawPath(hash) {
    return join(this.cacheDir, 'raw', `${hash}.json`);
  }

  readRaw(hash) {
    return readFileSync(this.rawPath(hash), 'utf8');
  }

  /** Look up a cached response for a request key. Returns null when missing or stale. */
  cached(requestKey, ttlSec) {
    if (this.mode === 'fresh') return null;
    const idx = join(this.cacheDir, 'index', `${sha256(requestKey)}.json`);
    if (!existsSync(idx)) return null;
    const meta = JSON.parse(readFileSync(idx, 'utf8'));
    const age = (this.now() - Date.parse(meta.fetchedAt)) / 1000;
    if (this.mode !== 'offline' && age > ttlSec) return null;
    if (!existsSync(this.rawPath(meta.sha256))) return null;
    return { meta, text: this.readRaw(meta.sha256) };
  }

  store(requestKey, text, meta) {
    mkdirSync(join(this.cacheDir, 'raw'), { recursive: true });
    mkdirSync(join(this.cacheDir, 'index'), { recursive: true });
    writeFileSync(this.rawPath(meta.sha256), text);
    writeFileSync(join(this.cacheDir, 'index', `${sha256(requestKey)}.json`), JSON.stringify(meta, null, 2));
  }

  async request({ kind, url, method = 'GET', headers = {}, body, ttl, limiterKey, perMinute, label }) {
    const shownUrl = redactUrl(url);
    const requestKey = `${method} ${shownUrl}${body ? ` ${body}` : ''}`;
    const hit = this.cached(requestKey, ttl);
    if (hit) {
      this.stats.cache++;
      return {
        receipt: { kind, label, method, url: shownUrl, request: body ? JSON.parse(body) : undefined, source: hit.meta.source, fetchedAt: hit.meta.fetchedAt, status: hit.meta.status, sha256: hit.meta.sha256, bytes: hit.text.length, fromCache: true },
        json: JSON.parse(hit.text),
      };
    }
    if (this.mode === 'offline') throw new Error(`offline mode: no cached response for ${requestKey}`);

    let attempt = 0;
    for (;;) {
      this.stats.waitedMs += await this.limiter(limiterKey, perMinute).take();
      this.log(`fetch ${method} ${shownUrl}`);
      const res = await this.fetchImpl(url, { method, headers: { accept: 'application/json', ...headers }, body });
      this.stats.network++;
      const text = await res.text();
      if (res.status === 429 && attempt < 4) {
        attempt++;
        this.stats.retries++;
        const ra = Number(res.headers?.get?.('retry-after'));
        const waitMs = Number.isFinite(ra) && ra > 0 ? ra * 1000 : 2500 * 2 ** attempt; // 5, 10, 20, 40 s
        // Adapt: the server says we are too fast, so space later calls further apart.
        const lim = this.limiter(limiterKey, perMinute);
        lim.interval = Math.min(Math.round(lim.interval * 1.5), 15000);
        this.log(`429 from ${shownUrl}; waiting ${waitMs} ms`);
        await this.sleep(waitMs);
        continue;
      }
      if (!res.ok) throw new HttpError(res.status, url, text);
      const meta = { source: kind === 'solana-rpc' ? 'solana-rpc' : this.source.name, url: shownUrl, method, status: res.status, fetchedAt: new Date(this.now()).toISOString(), sha256: sha256(text) };
      this.store(requestKey, text, meta);
      const json = JSON.parse(text);
      return {
        receipt: { kind, label, method, url: shownUrl, request: body ? JSON.parse(body) : undefined, source: meta.source, fetchedAt: meta.fetchedAt, status: meta.status, sha256: meta.sha256, bytes: text.length, fromCache: false },
        json,
      };
    }
  }

  /** GET a CoinGecko on-chain path such as /networks/solana/tokens/{address}/info */
  onchain(path, { ttl, label }) {
    return this.request({
      kind: 'coingecko-onchain',
      url: this.source.base + path,
      headers: this.source.headers,
      ttl,
      label,
      limiterKey: this.source.name,
      perMinute: this.source.perMinute,
    });
  }

  /** Solana JSON-RPC call. JSON-RPC errors are returned in the body, not thrown. */
  rpc(method, params, { ttl, label }) {
    return this.request({
      kind: 'solana-rpc',
      url: this.rpcConf.url,
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
      ttl,
      label,
      limiterKey: 'solana-rpc',
      perMinute: this.rpcConf.perMinute,
    });
  }
}
