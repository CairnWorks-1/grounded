import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMint, isSolanaAddress, TOKEN_PROGRAM } from '../src/solana.js';
import { fixture, riskyMint } from './helpers.js';

test('parses a real Token-2022 mint with only metadata extensions', () => {
  const m = parseMint(JSON.parse(fixture('mint.json')));
  assert.equal(m.program, 'spl-token-2022');
  assert.equal(m.mintAuthority, null);
  assert.equal(m.freezeAuthority, null);
  assert.deepEqual(m.extensions.map((e) => [e.name, e.level]), [['metadataPointer', 'info'], ['tokenMetadata', 'info']]);
});

test('flags risky Token-2022 extensions and downgrades harmless configurations', () => {
  const m = parseMint(riskyMint());
  assert.equal(m.mintAuthority, 'Auth1111111111111111111111111111111111111111');
  const lv = Object.fromEntries(m.extensions.map((e) => [e.name, e.level]));
  assert.equal(lv.permanentDelegate, 'flag');
  assert.equal(lv.transferFeeConfig, 'watch');
  assert.equal(lv.defaultAccountState, 'info'); // not frozen by default
  assert.equal(lv.somethingNew, 'watch'); // unknown extensions are surfaced, not hidden
});

test('classic SPL token and non-mint accounts', () => {
  const classic = { result: { value: { owner: TOKEN_PROGRAM, data: { program: 'spl-token', parsed: { type: 'mint', info: { decimals: 6, supply: '5', mintAuthority: null, freezeAuthority: null } } } } } };
  assert.equal(parseMint(classic).program, 'spl-token');
  assert.equal(parseMint({ result: { value: null } }), null);
  assert.equal(parseMint({ error: { code: 403 } }), null);
  assert.equal(parseMint({ result: { value: { data: { parsed: { type: 'account' } } } } }), null);
});

test('address validation', () => {
  assert.ok(isSolanaAddress('7jHGjfwer6d7eMjvPuHJdxpRxsQk7TDZ7BxVyHEFpump'));
  assert.ok(!isSolanaAddress('0x1234'));
  assert.ok(!isSolanaAddress('7jHGjfwer6d7eMjvPuHJdxpRxsQk7TDZ7BxVyHEFpum0')); // 0 is not base58
});
