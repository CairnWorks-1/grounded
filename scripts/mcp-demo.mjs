#!/usr/bin/env node
// Drives the Grounded MCP server over stdio exactly as Claude Desktop / Claude Code would,
// and prints each JSON-RPC request with a short view of the response.
// Usage: node scripts/mcp-demo.mjs <mint address>
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const mint = process.argv[2] || 'GM8EysYT8NRSsoULdeYShbRsUdhoUoiB9EN4eW3YETCH';
const bin = join(dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'grounded.js');
const child = spawn(process.execPath, [bin, 'mcp'], { stdio: ['pipe', 'pipe', 'inherit'] });
const rl = createInterface({ input: child.stdout });
const pending = new Map();
rl.on('line', (line) => {
  const msg = JSON.parse(line);
  pending.get(msg.id)?.(msg);
});
let nextId = 1;
const call = (method, params) => new Promise((resolve) => {
  const id = nextId++;
  pending.set(id, resolve);
  const req = { jsonrpc: '2.0', id, method, params };
  console.log(`\x1b[36m→ ${method}${params?.name ? ` ${params.name}` : ''}${params?.arguments ? ` ${JSON.stringify(params.arguments)}` : ''}\x1b[0m`);
  child.stdin.write(`${JSON.stringify(req)}\n`);
});

const init = await call('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'mcp-demo', version: '1' } });
console.log(`  server: ${init.result.serverInfo.name} ${init.result.serverInfo.version}`);
child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
const list = await call('tools/list');
console.log(`  tools: ${list.result.tools.map((t) => t.name).join(', ')}`);
const rep = await call('tools/call', { name: 'token_report', arguments: { address: mint } });
const text = rep.result.content[0].text;
const lines = text.split('\n');
const sig = lines.filter((l) => l.startsWith('- **')).slice(0, 3);
console.log(`  ${lines[0]}`);
for (const l of sig) console.log(`  ${l.length > 150 ? `${l.slice(0, 147)}...` : l}`);
const m = text.match(/Liquidity as % of FDV: [^[]+\[(F\d+)·S\d\]/);
if (m) {
  const ex = await call('tools/call', { name: 'explain_fact', arguments: { address: mint, fact_id: m[1] } });
  for (const l of ex.result.content[0].text.split('\n')) console.log(`  ${l.length > 150 ? `${l.slice(0, 147)}...` : l}`);
}
child.kill();
