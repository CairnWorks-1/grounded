// Test helpers: a fake fetch that serves real API responses saved in test/fixtures.
import { readFileSync, mkdtempSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Fetcher } from '../src/fetcher.js';
import { TOKEN_2022_PROGRAM } from '../src/solana.js';

const here = dirname(fileURLToPath(import.meta.url));
export const fixture = (name) => readFileSync(join(here, 'fixtures', name), 'utf8');
export const MINT = '7jHGjfwer6d7eMjvPuHJdxpRxsQk7TDZ7BxVyHEFpump';
export const AS_OF = '2026-12-11T14:47:00.000Z';

const response = (status, text, headers = {}) => ({ status, ok: status >= 200 && status < 300, text: async () => text, headers: { get: (k) => headers[k.toLowerCase()] ?? null } });

/** overrides: { info, token, pools, ohlcv, mint } replace a fixture's text. */
export function fakeFetch(overrides = {}, calls = []) {
  const get = (k, file) => overrides[k] ?? fixture(file);
  return async (url, opts = {}) => {
    calls.push({ url, opts });
    if (opts.method === 'POST') {
      const body = JSON.parse(opts.body);
      const mint = JSON.parse(get('mint', 'mint.json'));
      if (body.method === 'getAccountInfo') return response(200, JSON.stringify(mint));
      if (body.method === 'getTokenLargestAccounts') {
        const supply = Number(mint.result.value.data.parsed.info.supply);
        const value = Array.from({ length: 12 }, (_, k) => ({ address: `Acct${k}111111111111111111111111111111111111`, amount: String(Math.floor(supply * (k === 0 ? 0.2 : 0.01))), decimals: 6, uiAmount: 0, uiAmountString: '0' }));
        return response(200, JSON.stringify({ jsonrpc: '2.0', id: 1, result: { context: { slot: 1 }, value } }));
      }
      if (body.method === 'getMultipleAccounts') return response(200, JSON.stringify({ jsonrpc: '2.0', id: 1, result: { context: mint.result.context, value: body.params[0].map(() => mint.result.value) } }));
      return response(200, JSON.stringify({ jsonrpc: '2.0', id: 1, error: { code: -32601, message: 'nope' } }));
    }
    if (/\/(trending_pools|new_pools)/.test(url)) return response(200, get('list', 'pools.json'));
    if (/\/tokens\/[^/]+\/info/.test(url)) return response(200, get('info', 'info.json'));
    if (/\/tokens\/[^/]+\/pools/.test(url)) return response(200, get('pools', 'pools.json'));
    if (/\/ohlcv\//.test(url)) return response(200, get('ohlcv', 'ohlcv.json'));
    if (/\/tokens\/[^/?]+$/.test(url)) return response(200, get('token', 'token.json'));
    return response(404, '{"errors":[{"status":"404"}]}');
  };
}

export function testFetcher({ overrides, calls, mode = 'normal', fetchImpl, source, rpc } = {}) {
  return new Fetcher({
    source: source || { name: 'geckoterminal-public', base: 'https://api.geckoterminal.com/api/v2', headers: {}, perMinute: 6000 },
    rpc: rpc || { url: 'https://api.mainnet-beta.solana.com', isPublic: true, perMinute: 6000 },
    cacheDir: mkdtempSync(join(tmpdir(), 'grounded-test-')),
    mode,
    fetchImpl: fetchImpl || fakeFetch(overrides, calls),
    now: () => Date.parse(AS_OF),
    sleep: async () => {},
  });
}

export const tmp = () => mkdtempSync(join(tmpdir(), 'grounded-out-'));

/** A synthetic Token-2022 mint with live authorities and risky extensions. */
export function riskyMint() {
  return {
    jsonrpc: '2.0', id: 1,
    result: { context: { slot: 1 }, value: { owner: TOKEN_2022_PROGRAM, data: { program: 'spl-token-2022', parsed: { type: 'mint', info: {
      decimals: 9, supply: '1000', isInitialized: true, mintAuthority: 'Auth1111111111111111111111111111111111111111', freezeAuthority: 'Frz11111111111111111111111111111111111111111',
      extensions: [
        { extension: 'permanentDelegate', state: { delegate: 'Del11111111111111111111111111111111111111111' } },
        { extension: 'transferFeeConfig', state: { transferFeeConfigAuthority: 'Fee11111111111111111111111111111111111111111', newerTransferFee: { transferFeeBasisPoints: 500 } } },
        { extension: 'defaultAccountState', state: { accountState: 'initialized' } },
        { extension: 'somethingNew', state: {} },
      ],
    } } } } },
  };
}

