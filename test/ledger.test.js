import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getPointer, Ledger, verifyLedger, FORMULAS } from '../src/ledger.js';
import { sha256 } from '../src/fetcher.js';

test('getPointer follows RFC 6901, including arrays and escapes', () => {
  const doc = { a: { 'b/c': [10, { 'd~e': 'x' }] } };
  assert.equal(getPointer(doc, '/a/b~1c/0'), 10);
  assert.equal(getPointer(doc, '/a/b~1c/1/d~0e'), 'x');
  assert.equal(getPointer(doc, '/a/missing/0'), undefined);
  assert.equal(getPointer(doc, ''), doc);
});

function sample() {
  const body = JSON.stringify({ data: { attributes: { fdv_usd: '1000000', total_reserve_in_usd: '25000', mint: null } } });
  const l = new Ledger({ asOf: '2026-12-11T00:00:00.000Z' });
  const r = l.addReceipt({ url: 'https://x/api', method: 'GET', sha256: sha256(body), fetchedAt: '2026-12-11T00:00:00.000Z' }, JSON.parse(body));
  const fdv = l.cite(r, '/data/attributes/fdv_usd', 'FDV', { as: 'number', unit: 'usd' });
  const liq = l.cite(r, '/data/attributes/total_reserve_in_usd', 'Liquidity', { as: 'number', unit: 'usd' });
  const pct = l.derive('Liquidity % of FDV', 'ratioPct', [liq, fdv], { unit: 'pct' });
  const mint = l.cite(r, '/data/attributes/mint', 'Mint authority');
  const revoked = l.derive('Revoked', 'isNull', [mint]);
  return { body, l, r, fdv, liq, pct, mint, revoked };
}

test('cite parses numbers and keeps the raw value; derive records formula and inputs', () => {
  const { fdv, pct, revoked, l } = sample();
  assert.equal(fdv.value, 1000000);
  assert.equal(fdv.raw, '1000000');
  assert.equal(pct.value, 2.5);
  assert.deepEqual(pct.inputs, ['F2', 'F1']);
  assert.equal(revoked.value, true);
  assert.deepEqual(l.sourcesOf(pct), ['S1']);
});

test('cite returns null for a missing path, so nothing is ever invented', () => {
  const { l, r } = sample();
  assert.equal(l.cite(r, '/data/attributes/nope', 'Nope'), null);
  assert.equal(l.derive('Needs a missing input', 'ratio', [null, l.fact('F1')]), null);
});

test('identical responses are registered once', () => {
  const { l, r, body } = sample();
  const again = l.addReceipt({ url: 'https://x/api', method: 'GET', sha256: sha256(body) }, JSON.parse(body));
  assert.equal(again.id, r.id);
  assert.equal(l.receipts.length, 1);
});

test('verifyLedger passes on untouched evidence', () => {
  const { l, body } = sample();
  const v = verifyLedger(JSON.parse(JSON.stringify(l)), () => body, sha256);
  assert.equal(v.ok, true, v.problems.join('\n'));
  assert.equal(v.checked, 5);
});

test('verifyLedger catches an edited figure, an edited formula result and edited evidence', () => {
  const { l, body } = sample();
  const json = JSON.parse(JSON.stringify(l));
  json.facts[0].raw = '2000000';
  json.facts[0].value = 2000000;
  assert.match(verifyLedger(json, () => body, sha256).problems.join(), /F1: \/data\/attributes\/fdv_usd/);

  const json2 = JSON.parse(JSON.stringify(l));
  json2.facts[2].value = 9.9;
  assert.match(verifyLedger(json2, () => body, sha256).problems.join(), /F3: recomputed 2.5/);

  const v3 = verifyLedger(JSON.parse(JSON.stringify(l)), () => body.replace('25000', '95000'), sha256);
  assert.equal(v3.ok, false);
  assert.match(v3.problems[0], /SHA-256 mismatch/);

  const v4 = verifyLedger(JSON.parse(JSON.stringify(l)), () => null, sha256);
  assert.match(v4.problems[0], /evidence file missing/);
});

test('formulas behave at the edges', () => {
  assert.equal(FORMULAS.ratioPct.fn(1, 0), null);
  assert.equal(FORMULAS.spreadPct.fn(1), null);
  assert.equal(FORMULAS.spreadPct.fn(1, 1.1).toFixed(6), '10.000000');
  assert.equal(FORMULAS.drawdownPct.fn(2, 4, 1), 75);
  assert.equal(FORMULAS.countAtLeast.fn(5, 15, 20, 10), 2);
  assert.equal(FORMULAS.ageDays.fn('2026-12-01T00:00:00Z', '2026-12-05T00:00:00Z', '2026-12-11T00:00:00Z'), 10);
  assert.equal(FORMULAS.yesNoMatchesNull.fn('no', null), true);
  assert.equal(FORMULAS.yesNoMatchesNull.fn('no', 'SomeAuthority111'), false);
});
