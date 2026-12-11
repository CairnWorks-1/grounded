import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { buildDossier } from '../src/analyze.js';
import { writeBundle } from '../src/bundle.js';
import { diffBundles, renderDiffMarkdown, changeText } from '../src/diff.js';
import { createHandler } from '../src/mcp.js';
import { testFetcher, fixture, MINT, AS_OF, tmp, riskyMint } from './helpers.js';

async function bundle(overrides, asOf = AS_OF) {
  const f = testFetcher({ overrides });
  const d = await buildDossier(MINT, f, { asOf });
  return writeBundle(d, tmp(), f).json;
}

test('diff: verifies both bundles, reports figure changes and signal changes', async () => {
  const oldJson = await bundle({});
  const token = JSON.parse(fixture('token.json'));
  token.data.attributes.fdv_usd = String(Number(token.data.attributes.fdv_usd) * 2);
  const newJson = await bundle({ token: JSON.stringify(token), mint: JSON.stringify(riskyMint()) }, '2026-12-12T14:47:00.000Z');
  const d = diffBundles(oldJson, newJson);
  assert.equal(d.verified.old && d.verified.new, true);
  assert.equal(d.hours, 24);
  const fdv = d.figures.find((r) => r.label === 'Fully diluted valuation (FDV)');
  assert.ok(Math.abs(fdv.changePct - 100) < 1e-9);
  assert.equal(changeText(fdv), '+100.0%');
  const mint = d.figures.find((r) => r.label === 'Mint authority (on-chain)');
  assert.equal(mint.changed, true);
  assert.deepEqual(d.signals.find((s) => s.title === 'Mint authority'), { title: 'Mint authority', old: 'ok', new: 'flag' });
  assert.ok(d.signals.some((s) => s.title === 'Token-2022: permanentDelegate' && s.old === null && s.new === 'flag'));
  assert.match(renderDiffMarkdown(d), /\| Fully diluted valuation \(FDV\) \| .+\[F\d+·S2\] \| .+\[F\d+·S2\] \| \+100.0% \|/);
});

test('diff: a tampered bundle is reported as failing verification', async () => {
  const oldJson = await bundle({});
  const newJson = await bundle({});
  const r = JSON.parse(readFileSync(newJson, 'utf8'));
  r.ledger.facts[2].raw = '1'; r.ledger.facts[2].value = 1;
  writeFileSync(newJson, JSON.stringify(r));
  const d = diffBundles(oldJson, newJson);
  assert.equal(d.verified.new, false);
  assert.ok(d.verified.newProblems.length > 0);
});

test('diff: refuses to compare different tokens; MCP compare_reports works', async () => {
  const a = await bundle({});
  const b = await bundle({});
  const r = JSON.parse(readFileSync(b, 'utf8'));
  r.address = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';
  writeFileSync(b, JSON.stringify(r));
  assert.throws(() => diffBundles(a, b), /different tokens/);
  const h = createHandler(testFetcher(), { reportsDir: tmp() });
  const res = await h({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'compare_reports', arguments: { old_path: a, new_path: await bundle({}) } } });
  assert.equal(res.result.isError, false);
  assert.match(res.result.content[0].text, /what changed/);
});

test('rebuild: a bundle regenerates exactly from its evidence; an edited report does not', async () => {
  const { rebuildBundle } = await import('../src/bundle.js');
  const json = await bundle({ mint: JSON.stringify(riskyMint()) });
  const r = await rebuildBundle(json);
  assert.equal(r.ok, true, r.problems.join('\n'));
  assert.ok(r.facts > 100 && r.signals > 5);
  const report = JSON.parse(readFileSync(json, 'utf8'));
  report.signals[0].level = report.signals[0].level === 'ok' ? 'flag' : 'ok';
  writeFileSync(json, JSON.stringify(report));
  const bad = await rebuildBundle(json);
  assert.equal(bad.ok, false);
  assert.ok(bad.problems.includes('signals differ'));
});
