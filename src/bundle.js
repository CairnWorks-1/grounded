// Writes a report bundle: report.html, report.md, report.json and evidence/<sha256>.json
// (the exact bytes of every API response), and verifies a bundle offline.
import { mkdirSync, writeFileSync, readFileSync, existsSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { renderHtml } from './render/html.js';
import { renderMarkdown } from './render/markdown.js';
import { verifyLedger } from './ledger.js';
import { summarize, RULES } from './analyze.js';

export function dossierJson(d) {
  return {
    tool: 'grounded',
    version: 1,
    address: d.address,
    network: d.network,
    asOf: d.asOf,
    source: d.source,
    token: { name: d.token.name?.value ?? null, symbol: d.token.symbol?.value ?? null },
    summary: summarize(d),
    signals: d.signals,
    errors: d.errors,
    rules: RULES,
    ledger: d.ledger.toJSON(),
  };
}

export function writeBundle(d, outDir, fetcher) {
  mkdirSync(join(outDir, 'evidence'), { recursive: true });
  for (const r of d.ledger.receipts) copyFileSync(fetcher.rawPath(r.sha256), join(outDir, 'evidence', `${r.sha256}.json`));
  writeFileSync(join(outDir, 'report.html'), renderHtml(d));
  writeFileSync(join(outDir, 'report.md'), renderMarkdown(d));
  writeFileSync(join(outDir, 'report.json'), JSON.stringify(dossierJson(d), null, 2));
  return { html: join(outDir, 'report.html'), md: join(outDir, 'report.md'), json: join(outDir, 'report.json') };
}

/** Verify report.json against the evidence/ folder next to it. */
export function verifyBundle(reportJsonPath) {
  const report = JSON.parse(readFileSync(reportJsonPath, 'utf8'));
  const ev = join(dirname(reportJsonPath), 'evidence');
  const result = verifyLedger(report.ledger, (sha) => {
    const f = join(ev, `${sha}.json`);
    return existsSync(f) ? readFileSync(f, 'utf8') : null;
  });
  // Signals may only reference facts that exist in the ledger.
  const ids = new Set(report.ledger.facts.map((f) => f.id));
  for (const s of report.signals) for (const id of s.facts) if (!ids.has(id)) result.problems.push(`signal "${s.title}" cites unknown fact ${id}`);
  result.ok = result.problems.length === 0;
  return { ...result, report };
}

/**
 * Rebuild a report from its own evidence folder, with no network: replay every saved response
 * through the same analysis code, check that the ledger and signals come out identical, and
 * (optionally) re-render the bundle. This shows a report is a pure function of its evidence.
 */
export async function rebuildBundle(reportJsonPath, { outDir } = {}) {
  const { Fetcher, redactUrl } = await import('./fetcher.js');
  const { buildDossier } = await import('./analyze.js');
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const report = JSON.parse(readFileSync(reportJsonPath, 'utf8'));
  const ev = join(dirname(reportJsonPath), 'evidence');
  const receipts = report.ledger.receipts;
  const keyOf = (method, url, body) => `${method} ${redactUrl(url)}${body ? ` ${body}` : ''}`;
  const byKey = new Map(receipts.map((r) => [keyOf(r.method, r.url, r.request ? JSON.stringify(r.request) : ''), r]));
  const fetchImpl = async (url, opts = {}) => {
    const r = byKey.get(keyOf(opts.method || 'GET', url, opts.body || ''));
    const text = r ? readFileSync(join(ev, `${r.sha256}.json`), 'utf8') : '{"error":"not in evidence"}';
    return { status: r ? 200 : 404, ok: !!r, text: async () => text, headers: { get: () => null } };
  };
  const cg = receipts.find((r) => r.kind === 'coingecko-onchain');
  const rpc = receipts.find((r) => r.kind === 'solana-rpc');
  const base = cg ? cg.url.slice(0, cg.url.indexOf('/networks/')) : 'https://api.geckoterminal.com/api/v2';
  const fetcher = new Fetcher({
    source: { name: report.source, base, headers: {}, perMinute: 1e6 },
    rpc: { url: rpc ? rpc.url : 'https://api.mainnet-beta.solana.com', isPublic: !receipts.some((r) => r.request?.method === 'getTokenLargestAccounts'), perMinute: 1e6 },
    cacheDir: mkdtempSync(join(tmpdir(), 'grounded-rebuild-')),
    mode: 'fresh',
    fetchImpl,
    now: () => Date.parse(report.asOf),
    sleep: async () => {},
  });
  const d = await buildDossier(report.address, fetcher, { asOf: report.asOf });
  // Keep the original fetch metadata on the replayed receipts.
  for (const r of d.ledger.receipts) {
    const o = receipts.find((x) => x.sha256 === r.sha256);
    if (o) Object.assign(r, { fetchedAt: o.fetchedAt, fromCache: o.fromCache });
  }
  const strip = (f) => JSON.stringify({ ...f, formulaText: undefined });
  const problems = [];
  const a = report.ledger.facts, b = d.ledger.facts;
  if (a.length !== b.length) problems.push(`fact count differs: report has ${a.length}, rebuild has ${b.length}`);
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (strip(a[i]) !== strip(b[i])) problems.push(`${a[i].id} differs: ${a[i].label}`);
  if (JSON.stringify(report.signals) !== JSON.stringify(d.signals)) problems.push('signals differ');
  const files = outDir && problems.length === 0 ? writeBundle(d, outDir, fetcher) : null;
  return { ok: problems.length === 0, problems, facts: b.length, signals: d.signals.length, dossier: d, files };
}
