// Configuration: API source selection, rate limits and cache location.
// Zero dependencies. Reads process.env and an optional .env file.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export const PUBLIC_SOLANA_RPC = 'https://api.mainnet-beta.solana.com';

/** Parse a minimal .env file (KEY=value, # comments). Does not override real env vars. */
export function loadDotEnv(dir = process.cwd(), env = process.env) {
  const file = join(dir, '.env');
  if (!existsSync(file)) return env;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!m || line.trim().startsWith('#')) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (env[m[1]] === undefined || env[m[1]] === '') env[m[1]] = v;
  }
  return env;
}

/**
 * Pick the CoinGecko on-chain data source.
 * - COINGECKO_PRO_API_KEY  -> pro-api.coingecko.com (Analyst key from the hackathon form, or any paid plan)
 * - COINGECKO_DEMO_API_KEY -> api.coingecko.com with the free Demo key
 * - neither                -> the keyless public GeckoTerminal API (CoinGecko's on-chain data)
 * The paths after the base URL are identical for all three.
 * perMinute is the steady rate. The limiter also allows a burst of 4 calls after a quiet spell, so
 * perMinute + 4 stays within each plan's published limit (keyless 10 a minute, Demo 30, Pro 250 and up).
 */
export function onchainSource(env = process.env) {
  if (env.COINGECKO_PRO_API_KEY) {
    return {
      name: 'coingecko-pro',
      base: 'https://pro-api.coingecko.com/api/v3/onchain',
      headers: { 'x-cg-pro-api-key': env.COINGECKO_PRO_API_KEY },
      secret: env.COINGECKO_PRO_API_KEY,
      perMinute: 240,
    };
  }
  if (env.COINGECKO_DEMO_API_KEY) {
    return {
      name: 'coingecko-demo',
      base: 'https://api.coingecko.com/api/v3/onchain',
      headers: { 'x-cg-demo-api-key': env.COINGECKO_DEMO_API_KEY },
      secret: env.COINGECKO_DEMO_API_KEY,
      perMinute: 25,
    };
  }
  return {
    name: 'geckoterminal-public',
    base: 'https://api.geckoterminal.com/api/v2',
    headers: {},
    secret: null,
    perMinute: 6, // + burst of 4 = at most 10 calls in any minute, the published keyless limit
  };
}

export function solanaRpc(env = process.env) {
  const url = env.SOLANA_RPC_URL || PUBLIC_SOLANA_RPC;
  return {
    url,
    isPublic: url === PUBLIC_SOLANA_RPC,
    perMinute: url === PUBLIC_SOLANA_RPC ? 30 : 300,
  };
}

export function cacheDir(env = process.env) {
  return env.GROUNDED_CACHE_DIR || join(process.cwd(), '.grounded-cache');
}

export { TTL } from './ttl.js';
