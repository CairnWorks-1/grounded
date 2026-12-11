import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHandler, TOOLS } from '../src/mcp.js';
import { scanPools } from '../src/scan.js';
import { renderScanHtml } from '../src/render/scan-html.js';
import { testFetcher, MINT, AS_OF, tmp } from './helpers.js';

test('MCP: initialize, list tools, unknown method', async () => {
  const h = createHandler(testFetcher(), { reportsDir: tmp() });
  const init = await h({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } });
  assert.equal(init.result.serverInfo.name, 'grounded');
  assert.ok(init.result.capabilities.tools);
  assert.equal(await h({ jsonrpc: '2.0', method: 'notifications/initialized' }), null);
  const list = await h({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  assert.deepEqual(list.result.tools.map((t) => t.name), TOOLS.map((t) => t.name));
  for (const t of list.result.tools) assert.equal(t.inputSchema.type, 'object');
  const bad = await h({ jsonrpc: '2.0', id: 3, method: 'nope' });
  assert.equal(bad.error.code, -32601);
});

test('MCP: token_report returns cited markdown, explain_fact traces a figure, verify_report passes', async () => {
  const h = createHandler(testFetcher(), { reportsDir: tmp() });
  const r = await h({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'token_report', arguments: { address: MINT } } });
  assert.equal(r.result.isError, false);
  const text = r.result.content[0].text;
  assert.match(text, /TwoStrangers \(TWO\)/);
  assert.match(text, /\[F\d+·S\d\]/);
  const json = text.match(/verify_report tool on (.+report\.json)/)[1];

  const fdvId = text.match(/Fully diluted valuation \(FDV\): [^[]+\[(F\d+)·S2\]/)[1];
  const e = await h({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'explain_fact', arguments: { address: MINT, fact_id: fdvId } } });
  assert.match(e.result.content[0].text, /JSON Pointer \/data\/attributes\/fdv_usd/);

  const derived = text.match(/Liquidity as % of FDV: [^[]+\[(F\d+)·S2\]/)[1];
  const e2 = await h({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'explain_fact', arguments: { address: MINT, fact_id: derived } } });
  assert.match(e2.result.content[0].text, /formula ratioPct/);
  assert.match(e2.result.content[0].text, /total_reserve_in_usd/);

  const v = await h({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'verify_report', arguments: { path: json } } });
  assert.match(v.result.content[0].text, /^Verified: \d+\/\d+ facts/);
});

test('MCP: tool errors are returned as isError results, not crashes', async () => {
  const h = createHandler(testFetcher(), { reportsDir: tmp() });
  const r = await h({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'token_report', arguments: { address: '0xdeadbeef' } } });
  assert.equal(r.result.isError, true);
  assert.match(r.result.content[0].text, /not a Solana mint address/);
});

test('scan: one list call, one RPC call for all mints, one info call per token', async () => {
  const calls = [];
  const s = await scanPools(testFetcher({ calls }), { list: 'trending', limit: 3, asOf: AS_OF });
  // The fixture list is TWO's own pools, so base tokens dedupe to a few unique mints.
  assert.ok(s.rows.length >= 1 && s.rows.length <= 3);
  const rpc = calls.filter((c) => c.opts.method === 'POST');
  assert.equal(rpc.length, 1);
  assert.equal(JSON.parse(rpc[0].opts.body).method, 'getMultipleAccounts');
  assert.equal(calls.length, 2 + s.rows.length);
  assert.equal(s.findings.length, 5);
  const row = s.rows[0];
  assert.ok(row.liqFdv && row.top10 && row.mintAuth !== undefined);
  assert.match(renderScanHtml(s), /Powered by <a href="https:\/\/www.coingecko.com\/en\/api/);
  await assert.rejects(scanPools(testFetcher(), { list: 'bogus' }), /trending/);
});
