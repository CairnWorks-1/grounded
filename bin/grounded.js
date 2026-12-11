#!/usr/bin/env node
// Grounded CLI: cited due-diligence reports for long-tail Solana tokens.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, relative, basename } from 'node:path';
import { createFetcher, buildDossier, scanPools } from '../src/index.js';
import { writeBundle, verifyBundle, rebuildBundle } from '../src/bundle.js';
import { renderTerminal, renderScanTerminal, renderDiffTerminal, C } from '../src/render/terminal.js';
import { diffBundles, changeText } from '../src/diff.js';
import { renderScanHtml } from '../src/render/scan-html.js';
import { renderScanMarkdown } from '../src/render/markdown.js';
import { startServer } from '../src/serve.js';
import { startStaticServer } from '../src/static-server.js';
import { fileURLToPath } from 'node:url';
import { runStdio } from '../src/mcp.js';

const HELP = `grounded: cited due-diligence reports for long-tail Solana tokens (CoinGecko on-chain data + Solana RPC)

Usage
  grounded report <mint> [--out DIR]       build a report bundle (HTML, Markdown, JSON, raw evidence)
  grounded scan [--list trending|new] [--limit N] [--out FILE.html|FILE.md]
                                           screen trending or newest Solana pools
  grounded verify <report.json>            re-check every figure against the saved API responses
  grounded diff <old.json> <new.json>      what changed between two verified reports of one token
  grounded rebuild <report.json> [--out DIR]
                                           replay the saved evidence offline and check the report regenerates exactly
  grounded web [--port 8788]               the static browser app (web/), served locally
  grounded serve [--port 8787]             local web UI rendered by Node (supports API keys)
  grounded mcp                             MCP server on stdio (for Claude Desktop / Claude Code)

Options
  --fresh      ignore the cache          --offline   use only cached responses (replay)
  --quiet      no request log

Environment (all optional; see .env.example)
  COINGECKO_PRO_API_KEY   use pro-api.coingecko.com (e.g. the hackathon Analyst key)
  COINGECKO_DEMO_API_KEY  use api.coingecko.com with a free Demo key
  (neither)               use the keyless public GeckoTerminal API
  SOLANA_RPC_URL          Solana RPC endpoint (default: the public mainnet-beta endpoint)
  GROUNDED_CACHE_DIR      cache folder (default ./.grounded-cache)`;

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const [k, v] = a.slice(2).split('=');
      if (v !== undefined) args[k] = v;
      else if (argv[i + 1] && !argv[i + 1].startsWith('--') && ['out', 'list', 'limit', 'port'].includes(k)) args[k] = argv[++i];
      else args[k] = true;
    } else args._.push(a);
  }
  return args;
}

const rel = (p) => relative(process.cwd(), p) || '.';
// How the user invoked us, so printed hints can be pasted back as they are.
const SELF = basename(process.argv[1] || '') === 'grounded' ? 'grounded' : `node ${rel(process.argv[1] || 'bin/grounded.js')}`;

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const cmd = args._[0];
  const mode = args.offline ? 'offline' : args.fresh ? 'fresh' : 'normal';
  const quiet = args.quiet || cmd === 'mcp' || cmd === 'rebuild';
  const fetcher = createFetcher({ mode, log: quiet ? () => {} : (m) => process.stderr.write(`${C.dim(`  · ${m}`)}\n`) });

  if (!cmd || args.help || cmd === 'help') return console.log(HELP);

  if (cmd === 'report') {
    if (!args._[1]) throw new Error('usage: grounded report <mint address>');
    const d = await buildDossier(args._[1], fetcher);
    const out = args.out || join('reports', `${(d.token.symbol?.value || 'token').replace(/[^A-Za-z0-9_-]/g, '')}-${d.address.slice(0, 6)}`);
    const files = writeBundle(d, out, fetcher);
    console.log(renderTerminal(d));
    console.log(`\n${C.bold('Wrote')} ${rel(files.html)}  (+ report.md, report.json, evidence/)`);
    console.log(`${C.bold('Check it')}  ${SELF} verify ${rel(files.json)}`);
    return;
  }
  if (cmd === 'scan') {
    const s = await scanPools(fetcher, { list: args.list || 'trending', limit: args.limit || 8 });
    console.log(renderScanTerminal(s));
    if (args.out) {
      mkdirSync(dirname(args.out), { recursive: true });
      writeFileSync(args.out, args.out.endsWith('.md') ? renderScanMarkdown(s) : renderScanHtml(s));
      console.log(`\n${C.bold('Wrote')} ${rel(args.out)}`);
    }
    return;
  }
  if (cmd === 'verify') {
    if (!args._[1]) throw new Error('usage: grounded verify <report.json>');
    const v = verifyBundle(args._[1]);
    if (v.ok) {
      console.log(`${C.green(C.bold('VERIFIED'))}  ${v.checked}/${v.total} facts match ${v.receipts} saved API responses`);
      console.log(C.dim('  every SHA-256 matched, every JSON Pointer resolved to the reported value, every formula recomputed'));
    } else {
      console.log(`${C.red(C.bold('FAILED'))}  ${v.problems.length} problem(s):`);
      for (const p of v.problems.slice(0, 30)) console.log(`  ${C.red('✗')} ${p}`);
      process.exitCode = 1;
    }
    return;
  }
  if (cmd === 'diff') {
    if (!args._[2]) throw new Error('usage: grounded diff <old report.json> <new report.json>');
    const d = diffBundles(args._[1], args._[2]);
    console.log(renderDiffTerminal(d, changeText));
    if (!d.verified.old || !d.verified.new) process.exitCode = 1;
    return;
  }
  if (cmd === 'rebuild') {
    if (!args._[1]) throw new Error('usage: grounded rebuild <report.json> [--out DIR]');
    const r = await rebuildBundle(args._[1], { outDir: args.out });
    if (r.ok) {
      console.log(`${C.green(C.bold('REBUILT'))}  ${r.facts} facts and ${r.signals} signals regenerated exactly from the saved evidence, with no network`);
      if (r.files) console.log(`${C.bold('Wrote')} ${rel(r.files.html)}  (+ report.md, report.json, evidence/)`);
    } else {
      console.log(`${C.red(C.bold('DIFFERENT'))}  the evidence does not regenerate this report:`);
      for (const p of r.problems.slice(0, 20)) console.log(`  ${C.red('✗')} ${p}`);
      process.exitCode = 1;
    }
    return;
  }
  if (cmd === 'web') {
    const port = Number(args.port || 8788);
    await startStaticServer(join(dirname(fileURLToPath(import.meta.url)), '..'), { port });
    console.log(`Grounded web app: http://localhost:${port}/web/  (runs in your browser against the keyless public API)`);
    return;
  }
  if (cmd === 'serve') {
    const port = Number(args.port || process.env.PORT || 8787);
    await startServer(fetcher, { port });
    console.log(`Grounded is running at http://localhost:${port}  (data source: ${fetcher.source.name})`);
    return;
  }
  if (cmd === 'mcp') return runStdio(fetcher);
  throw new Error(`unknown command "${cmd}". Run grounded --help`);
}

main().catch((e) => {
  console.error(`${C.red('error:')} ${e.message}`);
  process.exitCode = 1;
});
