// MCP server over stdio (newline-delimited JSON-RPC 2.0), written without dependencies.
// Lets Claude Desktop, Claude Code or any MCP client build cited reports with the user's own LLM:
// the tool output tags every figure [fact·source], and explain_fact shows where a figure came from.
import { createInterface } from 'node:readline';
import { join, relative } from 'node:path';
import { buildDossier } from './analyze.js';
import { scanPools } from './scan.js';
import { renderMarkdown, renderScanMarkdown } from './render/markdown.js';
import { writeBundle, verifyBundle } from './bundle.js';
import { fmtValue } from './format.js';
import { diffBundles, renderDiffMarkdown } from './diff.js';

export const SERVER_INFO = { name: 'grounded', version: '0.1.0' };

const INSTRUCTIONS = 'Grounded builds due-diligence reports for Solana tokens from CoinGecko on-chain data and the Solana mint account. Every figure in tool output is tagged [F#·S#] (fact id · API source). When you write about a token, use only figures from tool output, keep their tags, and call explain_fact if asked where a number came from. Signals are mechanical checks, not investment advice; do not turn them into buy or sell recommendations.';

export const TOOLS = [
  {
    name: 'token_report',
    description: 'Build a cited due-diligence report for one Solana token (by mint address): liquidity vs FDV, pools, holder concentration, on-chain mint and freeze authorities, Token-2022 extensions, 30-day price history, and rule-based signals. Every figure is tagged [fact·source]. Saves an HTML/JSON bundle with the raw API responses so the report can be verified later.',
    inputSchema: { type: 'object', properties: { address: { type: 'string', description: 'Solana token mint address (base58)' } }, required: ['address'] },
  },
  {
    name: 'screen_pools',
    description: "Screen Solana's trending or newest pools from CoinGecko: for each base token, liquidity vs FDV, pool age, holder count, top-10 share and on-chain mint/freeze authority. Returns a cited table plus summary findings.",
    inputSchema: { type: 'object', properties: { list: { type: 'string', enum: ['trending', 'new'], default: 'trending' }, limit: { type: 'integer', minimum: 1, maximum: 20, default: 8 } } },
  },
  {
    name: 'explain_fact',
    description: 'Show exactly where a figure from an earlier token_report came from: the API request, fetch time, response SHA-256 and JSON Pointer, or for derived figures the formula and each input.',
    inputSchema: { type: 'object', properties: { address: { type: 'string', description: 'mint address used in token_report' }, fact_id: { type: 'string', description: 'e.g. F12' } }, required: ['address', 'fact_id'] },
  },
  {
    name: 'compare_reports',
    description: 'Compare two saved report bundles of the same token (older and newer report.json): verifies both, then lists how each key figure and signal changed, with citation tags from each bundle.',
    inputSchema: { type: 'object', properties: { old_path: { type: 'string' }, new_path: { type: 'string' } }, required: ['old_path', 'new_path'] },
  },
  {
    name: 'verify_report',
    description: 'Re-check a saved report bundle offline: SHA-256 of every saved API response, every JSON Pointer, and every derived formula.',
    inputSchema: { type: 'object', properties: { path: { type: 'string', description: 'path to report.json' } }, required: ['path'] },
  },
];

export function createHandler(fetcher, { reportsDir = join(process.cwd(), 'reports') } = {}) {
  const recent = new Map(); // address -> dossier

  function explain(d, id, depth = 0) {
    const f = d.ledger.fact(id);
    if (!f) return `${id}: no such fact in the latest report for this token`;
    const ind = '  '.repeat(depth);
    if (f.kind === 'cited') {
      const r = d.ledger.receipt(f.source);
      return `${ind}${f.id} ${f.label} = ${fmtValue(f)} (raw ${JSON.stringify(f.raw)})\n${ind}  from ${r.id}: ${r.method} ${r.url}${r.request ? ` ${JSON.stringify(r.request)}` : ''}\n${ind}  JSON Pointer ${f.pointer}\n${ind}  fetched ${r.fetchedAt} · sha256 ${r.sha256}`;
    }
    return `${ind}${f.id} ${f.label} = ${fmtValue(f)}\n${ind}  formula ${f.formula}: ${f.formulaText}${f.constants?.length ? ` (constants ${f.constants.join(', ')})` : ''}\n${f.inputs.slice(0, 12).map((i) => explain(d, i, depth + 1)).join('\n')}${f.inputs.length > 12 ? `\n${ind}  …and ${f.inputs.length - 12} more inputs` : ''}`;
  }

  async function callTool(name, args = {}) {
    if (name === 'token_report') {
      const d = await buildDossier(args.address, fetcher);
      recent.set(d.address, d);
      const dir = join(reportsDir, `${(d.token.symbol?.value || 'token').replace(/[^A-Za-z0-9_-]/g, '')}-${d.address.slice(0, 6)}`);
      writeBundle(d, dir, fetcher);
      const shown = (p) => relative(process.cwd(), p) || p;
      return `${renderMarkdown(d)}\n\nSaved bundle: ${shown(join(dir, 'report.html'))} (verify with the verify_report tool on ${shown(join(dir, 'report.json'))}).`;
    }
    if (name === 'screen_pools') return renderScanMarkdown(await scanPools(fetcher, { list: args.list || 'trending', limit: args.limit || 8 }));
    if (name === 'explain_fact') {
      const d = recent.get(String(args.address || '').trim());
      if (!d) throw new Error('Run token_report for this address first.');
      return explain(d, String(args.fact_id || '').trim().toUpperCase());
    }
    if (name === 'compare_reports') return renderDiffMarkdown(diffBundles(args.old_path, args.new_path));
    if (name === 'verify_report') {
      const v = verifyBundle(args.path);
      return v.ok ? `Verified: ${v.checked}/${v.total} facts match ${v.receipts} saved API responses (SHA-256, JSON Pointers and formulas).` : `Verification FAILED (${v.problems.length} problems):\n${v.problems.slice(0, 20).join('\n')}`;
    }
    throw new Error(`Unknown tool ${name}`);
  }

  /** Handle one JSON-RPC message. Returns a response object, or null for notifications. */
  return async function handle(msg) {
    const { id, method, params } = msg;
    const isNote = id === undefined || id === null;
    const ok = (result) => (isNote ? null : { jsonrpc: '2.0', id, result });
    const fail = (code, message) => (isNote ? null : { jsonrpc: '2.0', id, error: { code, message } });
    switch (method) {
      case 'initialize':
        return ok({ protocolVersion: params?.protocolVersion || '2025-06-18', capabilities: { tools: { listChanged: false } }, serverInfo: SERVER_INFO, instructions: INSTRUCTIONS });
      case 'notifications/initialized':
      case 'notifications/cancelled':
        return null;
      case 'ping':
        return ok({});
      case 'tools/list':
        return ok({ tools: TOOLS });
      case 'tools/call':
        try {
          const text = await callTool(params?.name, params?.arguments || {});
          return ok({ content: [{ type: 'text', text }], isError: false });
        } catch (e) {
          return ok({ content: [{ type: 'text', text: `Error: ${e.message}` }], isError: true });
        }
      default:
        return fail(-32601, `Method not found: ${method}`);
    }
  };
}

export function runStdio(fetcher, opts) {
  const handle = createHandler(fetcher, opts);
  const rl = createInterface({ input: process.stdin });
  let queue = Promise.resolve(); // handle messages in order, so explain_fact sees the report before it
  rl.on('line', (line) => {
    if (!line.trim()) return;
    let msg;
    try {
      msg = JSON.parse(line);
    } catch {
      process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } })}\n`);
      return;
    }
    queue = queue.then(async () => {
      const res = await handle(msg);
      if (res) process.stdout.write(`${JSON.stringify(res)}\n`);
    }).catch((e) => process.stderr.write(`grounded mcp: ${e.message}\n`));
  });
}
