// The claims ledger. Every number or flag in a report is a Fact:
//  - a "cited" fact points at one API response (receipt) and a JSON Pointer inside it;
//  - a "derived" fact names a formula from FORMULAS and the facts it was computed from.
// verifyLedger() re-reads the saved response bodies, checks their SHA-256, resolves every
// pointer and recomputes every derived value, so nothing in a report can be invented.

/** RFC 6901 JSON Pointer lookup. Returns undefined when the path does not exist. */
export function getPointer(obj, pointer) {
  if (pointer === '' || pointer === '/') return obj;
  const parts = pointer.split('/').slice(1).map((p) => p.replace(/~1/g, '/').replace(/~0/g, '~'));
  let cur = obj;
  for (const p of parts) {
    if (cur === null || cur === undefined || typeof cur !== 'object') return undefined;
    cur = cur[Array.isArray(cur) ? Number(p) : p];
  }
  return cur;
}

const num = (x) => (x === null || x === undefined || x === '' ? null : Number(x));

/** Named, deterministic formulas. Derived facts store the name so they can be recomputed. */
export const FORMULAS = {
  ratioPct: { text: '100 × a ÷ b', fn: (a, b) => (num(b) ? (100 * num(a)) / num(b) : null) },
  ratio: { text: 'a ÷ b', fn: (a, b) => (num(b) ? num(a) / num(b) : null) },
  sum: { text: 'sum of inputs', fn: (...xs) => xs.reduce((s, x) => s + (num(x) || 0), 0) },
  max: { text: 'largest input', fn: (...xs) => Math.max(...xs.map(num).filter((x) => x !== null)) },
  min: { text: 'smallest input', fn: (...xs) => Math.min(...xs.map(num).filter((x) => x !== null)) },
  count: { text: 'number of inputs', fn: (...xs) => xs.length },
  countAtLeast: { text: 'inputs ≥ threshold (last input)', fn: (...xs) => { const t = num(xs.at(-1)); return xs.slice(0, -1).filter((x) => num(x) >= t).length; } },
  spreadPct: { text: '100 × (max ÷ min − 1)', fn: (...xs) => { const v = xs.map(num).filter((x) => x > 0); return v.length < 2 ? null : 100 * (Math.max(...v) / Math.min(...v) - 1); } },
  drawdownPct: { text: '100 × (1 − last ÷ max(highs)); inputs: highs…, last', fn: (...xs) => { const last = num(xs.at(-1)); const hi = Math.max(...xs.slice(0, -1).map(num)); return hi ? 100 * (1 - last / hi) : null; } },
  ageDays: { text: '(as-of time − earliest timestamp) in days; last input is as-of', fn: (...xs) => { const asOf = Date.parse(xs.at(-1)); const t = Math.min(...xs.slice(0, -1).map((x) => Date.parse(x))); return (asOf - t) / 86400000; } },
  isNull: { text: 'input is null (authority revoked)', fn: (a) => a === null },
  equals: { text: 'a equals b', fn: (a, b) => a === b },
  yesNoMatchesNull: { text: 'CoinGecko "no" ⇔ on-chain authority is null', fn: (cg, chain) => (cg === 'no') === (chain === null) },
};

export class Ledger {
  constructor({ asOf = new Date().toISOString() } = {}) {
    this.asOf = asOf;
    this.receipts = [];
    this.facts = [];
    this.bodies = new Map(); // receipt id -> parsed json
  }

  addReceipt(receipt, json) {
    const existing = this.receipts.find((r) => r.sha256 === receipt.sha256 && r.url === receipt.url);
    if (existing) return existing;
    const r = { id: `S${this.receipts.length + 1}`, ...receipt };
    this.receipts.push(r);
    this.bodies.set(r.id, json);
    return r;
  }

  /** Cite the value at `pointer` in a receipt's body. `as: 'number'` parses numeric strings. */
  cite(receipt, pointer, label, { as, unit } = {}) {
    const raw = getPointer(this.bodies.get(receipt.id), pointer);
    if (raw === undefined) return null;
    if (as === 'number' && (raw === null || raw === '' || !Number.isFinite(Number(raw)))) return null; // no number, no claim
    const value = as === 'number' ? num(raw) : raw;
    const f = { id: `F${this.facts.length + 1}`, kind: 'cited', label, value, raw, unit, source: receipt.id, pointer };
    this.facts.push(f);
    return f;
  }

  /** A fact computed with a named formula from other facts (and optional constants). */
  derive(label, formula, inputs, { unit, constants = [] } = {}) {
    if (!FORMULAS[formula]) throw new Error(`unknown formula ${formula}`);
    const ins = inputs.filter(Boolean);
    if (ins.length !== inputs.length) return null; // a missing input means we cannot claim this
    const value = FORMULAS[formula].fn(...ins.map((f) => f.value), ...constants);
    if (value === null || (typeof value === 'number' && !Number.isFinite(value))) return null;
    const f = { id: `F${this.facts.length + 1}`, kind: 'derived', label, value, unit, formula, formulaText: FORMULAS[formula].text, inputs: ins.map((x) => x.id), constants };
    this.facts.push(f);
    return f;
  }

  fact(id) {
    return this.facts.find((f) => f.id === id);
  }

  receipt(id) {
    return this.receipts.find((r) => r.id === id);
  }

  /** The receipts a fact ultimately rests on (follows derived inputs). */
  sourcesOf(fact, seen = new Set()) {
    if (!fact || seen.has(fact.id)) return [];
    seen.add(fact.id);
    if (fact.kind === 'cited') return [fact.source];
    return [...new Set(fact.inputs.flatMap((id) => this.sourcesOf(this.fact(id), seen)))];
  }

  toJSON() {
    return { asOf: this.asOf, receipts: this.receipts, facts: this.facts };
  }
}

const close = (a, b) => {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
  return JSON.stringify(a) === JSON.stringify(b);
};

/**
 * Verify a serialized ledger against raw response bodies.
 * @param {{receipts:object[], facts:object[]}} ledgerJson
 * @param {(sha:string)=>string|null} readBody returns the exact response text for a hash, or null
 * @param {(text:string)=>string} sha256 hex SHA-256 of a string (injected so this module runs in browsers too)
 */
export function verifyLedger(ledgerJson, readBody, sha256) {
  if (typeof sha256 !== 'function') throw new Error('verifyLedger needs a sha256 function');
  const problems = [];
  const bodies = new Map();
  for (const r of ledgerJson.receipts) {
    const text = readBody(r.sha256);
    if (text === null || text === undefined) { problems.push(`${r.id}: evidence file missing`); continue; }
    if (sha256(text) !== r.sha256) { problems.push(`${r.id}: SHA-256 mismatch`); continue; }
    bodies.set(r.id, JSON.parse(text));
  }
  const values = new Map();
  let checked = 0;
  for (const f of ledgerJson.facts) {
    if (f.kind === 'cited') {
      if (!bodies.has(f.source)) { problems.push(`${f.id}: source ${f.source} unavailable`); continue; }
      const raw = getPointer(bodies.get(f.source), f.pointer);
      if (!close(raw, f.raw)) { problems.push(`${f.id}: ${f.pointer} is ${JSON.stringify(raw)}, report says ${JSON.stringify(f.raw)}`); continue; }
      const value = typeof f.value === 'number' ? num(raw) : raw;
      if (!close(value, f.value)) { problems.push(`${f.id}: parsed value mismatch`); continue; }
      values.set(f.id, value);
    } else {
      const ins = f.inputs.map((id) => values.get(id));
      if (ins.some((v) => v === undefined)) { problems.push(`${f.id}: an input failed verification`); continue; }
      const v = FORMULAS[f.formula]?.fn(...ins, ...(f.constants || []));
      if (!close(v, f.value)) { problems.push(`${f.id}: recomputed ${v}, report says ${f.value}`); continue; }
      values.set(f.id, v);
    }
    checked++;
  }
  return { ok: problems.length === 0, checked, total: ledgerJson.facts.length, receipts: ledgerJson.receipts.length, problems };
}
