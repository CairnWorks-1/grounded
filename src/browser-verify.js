// Verifies a single-file bundle (report.json plus inline evidence) in the browser: the same checks
// as `grounded verify`, with Web Crypto for the SHA-256. verifyLedger() needs a synchronous hash,
// so every evidence body is hashed first.
import { verifyLedger } from './ledger.js';
import { sha256Hex } from './browser-fetcher.js';

/**
 * @param {{ledger:{receipts:object[], facts:object[]}, signals?:object[], evidence?:Object<string,string>}} bundle
 * @returns {Promise<{ok:boolean, checked:number, total:number, receipts:number, problems:string[]}>}
 */
export async function verifyBundleObject(bundle) {
  if (!Array.isArray(bundle?.ledger?.receipts) || !Array.isArray(bundle?.ledger?.facts)) throw new Error('this file is not a Grounded bundle (no claims ledger)');
  const evidence = bundle.evidence && typeof bundle.evidence === 'object' ? bundle.evidence : {};
  const hashes = new Map();
  for (const text of Object.values(evidence)) if (typeof text === 'string' && !hashes.has(text)) hashes.set(text, await sha256Hex(text));
  const result = verifyLedger(bundle.ledger, (sha) => (typeof evidence[sha] === 'string' ? evidence[sha] : null), (text) => hashes.get(text));
  // Signals may only reference facts that exist in the ledger.
  const ids = new Set(bundle.ledger.facts.map((f) => f.id));
  for (const s of bundle.signals || []) for (const id of s.facts || []) if (!ids.has(id)) result.problems.push(`signal "${s.title}" cites unknown fact ${id}`);
  result.ok = result.problems.length === 0;
  return result;
}
