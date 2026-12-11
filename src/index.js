// Public entry points shared by the CLI, the web UI and the MCP server.
import { onchainSource, solanaRpc, cacheDir, loadDotEnv } from './config.js';
import { Fetcher } from './fetcher.js';

export { buildDossier, RULES, summarize } from './analyze.js';
export { verifyLedger } from './ledger.js';
export { scanPools } from './scan.js';

export function createFetcher({ env = process.env, mode = 'normal', log, cwd } = {}) {
  loadDotEnv(cwd, env);
  return new Fetcher({ source: onchainSource(env), rpc: solanaRpc(env), cacheDir: cacheDir(env), mode, log });
}
