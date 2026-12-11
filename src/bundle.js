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
