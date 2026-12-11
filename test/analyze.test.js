import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier, RULES } from '../src/analyze.js';
import { writeBundle, verifyBundle } from '../src/bundle.js';
import { renderHtml } from '../src/render/html.js';
import { renderMarkdown } from '../src/render/markdown.js';
import { testFetcher, fixture, MINT, AS_OF, tmp, riskyMint } from './helpers.js';

const levels = (d) => Object.fromEntries(d.signals.map((s) => [s.title, s.level]));

test('builds a full dossier from five real API responses', async () => {
  const calls = [];
  const d = await buildDossier(MINT, testFetcher({ calls }), { asOf: AS_OF });
  assert.equal(calls.length, 5);
  assert.equal(d.token.symbol.value, 'TWO');
  assert.equal(d.ledger.receipts.length, 5);
  assert.ok(d.ledger.facts.length > 100);
  assert.deepEqual(d.errors, []);
  assert.equal(d.chain.program.value, 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb');
  assert.equal(d.chain.mintAgrees.value, true);
  const lv = levels(d);
  assert.equal(lv['Mint authority'], 'ok');
  assert.equal(lv['Freeze authority'], 'ok');
  assert.equal(lv['Holder concentration'], 'ok');
  assert.equal(lv['Very new'], 'watch');
  assert.equal(lv['Volume far above depth'], 'watch');
});

test('every signal cites only facts that exist, and every derived fact rests on a source', async () => {
  const d = await buildDossier(MINT, testFetcher(), { asOf: AS_OF });
  for (const s of d.signals) {
    assert.ok(s.facts.length > 0, s.title);
    for (const id of s.facts) assert.ok(d.ledger.fact(id), `${s.title} -> ${id}`);
    assert.ok(s.rule.length > 0);
  }
  for (const f of d.ledger.facts) assert.ok(d.ledger.sourcesOf(f).length > 0, f.id);
});

test('liquidity-to-FDV is computed from the cited figures', async () => {
  const d = await buildDossier(MINT, testFetcher(), { asOf: AS_OF });
  const tok = JSON.parse(fixture('token.json')).data.attributes;
  assert.equal(d.market.liqFdv.value, (100 * Number(tok.total_reserve_in_usd)) / Number(tok.fdv_usd));
  assert.deepEqual(d.market.liqFdv.inputs, [d.market.liq.id, d.market.fdv.id]);
});

test('risky token: live authorities, concentrated holders and a permanent delegate are flagged', async () => {
  const info = JSON.parse(fixture('info.json'));
  info.data.attributes.holders.distribution_percentage.top_10 = '72.5';
  info.data.attributes.mint_authority = 'no'; // CoinGecko says revoked, chain says otherwise
  const token = JSON.parse(fixture('token.json'));
  token.data.attributes.total_reserve_in_usd = '5000';
  const d = await buildDossier(MINT, testFetcher({ overrides: { info: JSON.stringify(info), token: JSON.stringify(token), mint: JSON.stringify(riskyMint()) } }), { asOf: AS_OF });
  const lv = levels(d);
  assert.equal(lv['Holder concentration'], 'flag');
  assert.equal(lv['Liquidity depth'], 'flag');
  assert.equal(lv['Mint authority'], 'flag');
  assert.equal(lv['Freeze authority'], 'flag');
  assert.equal(lv['Token-2022: permanentDelegate'], 'flag');
  assert.equal(lv['Token-2022: transferFeeConfig'], 'watch');
  assert.equal(lv['Data mismatch: mint authority'], 'watch');
  assert.ok(d.market.liqFdv.value < RULES.liqToFdv.flag);
});

test('a token CoinGecko does not know fails clearly; a bad address is rejected before any call', async () => {
  const calls = [];
  const notFound = async (url, o) => { calls.push(url); return { status: 404, ok: false, text: async () => '{"errors":[{"status":"404","title":"Not Found"}]}', headers: { get: () => null } }; };
  await assert.rejects(buildDossier(MINT, testFetcher({ fetchImpl: notFound }), { asOf: AS_OF }), /no on-chain data/);
  await assert.rejects(buildDossier('not-an-address', testFetcher({ calls }), { asOf: AS_OF }), /not a Solana mint address/);
});

test('RPC failure degrades to a data gap instead of failing the report', async () => {
  const d = await buildDossier(MINT, testFetcher({ overrides: { mint: JSON.stringify({ jsonrpc: '2.0', id: 1, error: { code: 403, message: 'Access forbidden' } }) } }), { asOf: AS_OF });
  assert.equal(d.chain, null);
  assert.match(d.errors.join(), /Access forbidden/);
  assert.ok(d.market.fdv);
});

test('bundle round trip: write, verify, then catch tampering', async () => {
  const f = testFetcher();
  const d = await buildDossier(MINT, f, { asOf: AS_OF });
  const out = tmp();
  const files = writeBundle(d, out, f);
  assert.equal(readdirSync(join(out, 'evidence')).length, 5);
  const v = verifyBundle(files.json);
  assert.equal(v.ok, true, v.problems.join('\n'));
  assert.equal(v.checked, d.ledger.facts.length);

  // Edit a number in the report: caught.
  const report = JSON.parse(readFileSync(files.json, 'utf8'));
  const fdv = report.ledger.facts.find((x) => x.label.startsWith('Fully diluted'));
  fdv.raw = '99999999'; fdv.value = 99999999;
  writeFileSync(files.json, JSON.stringify(report));
  const bad = verifyBundle(files.json);
  assert.equal(bad.ok, false);
  assert.ok(bad.problems.some((p) => p.startsWith(fdv.id)));
});

test('HTML and Markdown carry CoinGecko attribution, citations and no advice language', async () => {
  const d = await buildDossier(MINT, testFetcher(), { asOf: AS_OF });
  const html = renderHtml(d);
  assert.match(html, /Powered by <a href="https:\/\/www.coingecko.com\/en\/api[^"]*">CoinGecko API<\/a>/);
  assert.match(html, /On-chain data provided by <a href="https:\/\/www.geckoterminal.com/);
  assert.match(html, /class="cite" href="#F\d+"/);
  assert.ok(html.includes(`id="${d.ledger.facts.at(-1).id}"`));
  const md = renderMarkdown(d);
  assert.match(md, /\[F\d+·S\d\]/);
  assert.match(md, /Powered by CoinGecko API/);
  assert.doesNotMatch(`${html}\n${md}`.toLowerCase(), /\b(buy now|strong buy|price target|guaranteed)\b/);
});

test('with a private RPC node, top-10 token accounts are read on-chain and cited', async () => {
  const calls = [];
  const d = await buildDossier(MINT, testFetcher({ calls, rpc: { url: 'https://my-node.example.com/?api-key=secret', isPublic: false, perMinute: 6000 } }), { asOf: AS_OF });
  assert.equal(calls.length, 6);
  // 20% + 9 × 1% of supply (floored), computed from cited balances and the cited on-chain supply
  assert.ok(Math.abs(d.chain.top10Accounts.value - 29) < 0.001, String(d.chain.top10Accounts.value));
  const r = d.ledger.receipts.find((x) => x.label.startsWith('Largest'));
  assert.equal(r.url, 'https://my-node.example.com/?api-key=REDACTED');
  const out = tmp();
  const f2 = testFetcher({ rpc: { url: 'https://my-node.example.com/?api-key=secret', isPublic: false, perMinute: 6000 } });
  const d2 = await buildDossier(MINT, f2, { asOf: AS_OF });
  const v = verifyBundle(writeBundle(d2, out, f2).json);
  assert.equal(v.ok, true, v.problems.join('\n'));
});

test('with the public RPC endpoint, the rate-limited largest-accounts call is skipped', async () => {
  const calls = [];
  await buildDossier(MINT, testFetcher({ calls }), { asOf: AS_OF });
  assert.ok(!calls.some((c) => c.opts.body && JSON.parse(c.opts.body).method === 'getTokenLargestAccounts'));
});

test('the summary uses only ledger facts for its figures', async () => {
  const d = await buildDossier(MINT, testFetcher(), { asOf: AS_OF });
  assert.ok(d.summary.length >= 4);
  for (const parts of d.summary) {
    for (const x of parts) {
      if (typeof x === 'string') {
        if (!x.includes('at least')) assert.doesNotMatch(x, /\d[\d,.]*\s*(%|K\b|M\b|B\b)/, `literal figure in summary text: ${x}`);
      } else assert.ok(d.ledger.fact((x.cite || x).id), 'summary references a fact that is not in the ledger');
    }
  }
  assert.match(renderMarkdown(d), /## In brief\n\nTwoStrangers \(TWO\) trades at \$[\d.]+ \[F3·S2\]/);
});

test('the summary names both liquidity figures when CoinGecko\'s token-level reserve and the pools disagree', async () => {
  const d = await buildDossier(MINT, testFetcher(), { asOf: AS_OF });
  assert.ok(d.pools.listedLiq.value > d.market.liq.value * 1.25); // true of the recorded fixture
  const md = renderMarkdown(d);
  assert.match(md, /CoinGecko puts its total reserve in pools at \$[\d.]+K \[F\d+·S2\]/);
  assert.match(md, /The listed pools report \$[\d.]+K \[F\d+·S3\] of liquidity between them/);
  // When the two figures are close, the extra sentence is left out.
  const token = JSON.parse(fixture('token.json'));
  token.data.attributes.total_reserve_in_usd = String(d.pools.listedLiq.value);
  const d2 = await buildDossier(MINT, testFetcher({ overrides: { token: JSON.stringify(token) } }), { asOf: AS_OF });
  assert.doesNotMatch(renderMarkdown(d2), /The listed pools report/);
});

test('market cap above FDV is raised as a data mismatch', async () => {
  const token = JSON.parse(fixture('token.json'));
  token.data.attributes.market_cap_usd = String(Number(token.data.attributes.fdv_usd) * 3);
  const d = await buildDossier(MINT, testFetcher({ overrides: { token: JSON.stringify(token) } }), { asOf: AS_OF });
  const s = d.signals.find((x) => x.title === 'Data mismatch: market cap above FDV');
  assert.equal(s.level, 'watch');
  assert.ok(Math.abs(d.ledger.fact(s.facts[0]).value - 3) < 1e-9);
});
