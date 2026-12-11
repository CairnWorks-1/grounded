// Compare two verified report bundles for the same token: what moved, which signals changed.
// Both bundles are verified first, so every number in the comparison is itself grounded.
import { verifyBundle } from './bundle.js';
import { fmtValue } from './format.js';

/** Figures compared by label. Labels are stable across runs; per-pool rows are not compared. */
export const DIFF_LABELS = [
  'Price',
  'Fully diluted valuation (FDV)',
  'Market cap',
  'Total reserve in pools (token-level)',
  'Liquidity as % of FDV',
  '24h trading volume',
  '24h volume ÷ liquidity',
  'Liquidity in listed pools',
  'Deepest pool share of listed liquidity',
  'Holder count',
  'Supply held by top 10 holders',
  'Developer wallet holding',
  'GeckoTerminal trust score',
  'Mint authority (on-chain)',
  'Freeze authority (on-chain)',
  'Token program (on-chain owner)',
  'Supply in the 10 largest token accounts (on-chain)',
];

const sourceOf = (ledger, f) => {
  if (f.kind === 'cited') return f.source;
  const seen = new Set();
  const walk = (x) => (x.kind === 'cited' ? [x.source] : x.inputs.flatMap((id) => walk(ledger.facts.find((y) => y.id === id))));
  for (const s of walk(f)) seen.add(s);
  return [...seen].join('+');
};

export function diffBundles(oldPath, newPath) {
  const a = verifyBundle(oldPath);
  const b = verifyBundle(newPath);
  const ra = a.report, rb = b.report;
  if (ra.address !== rb.address) throw new Error(`these reports are for different tokens (${ra.address} vs ${rb.address})`);
  const byLabel = (r) => new Map(r.ledger.facts.map((f) => [f.label, f]));
  const fa = byLabel(ra), fb = byLabel(rb);
  const figures = [];
  for (const label of DIFF_LABELS) {
    const x = fa.get(label), y = fb.get(label);
    if (!x && !y) continue;
    const row = { label, old: x || null, new: y || null, oldSource: x ? sourceOf(ra.ledger, x) : null, newSource: y ? sourceOf(rb.ledger, y) : null };
    if (x && y && typeof x.value === 'number' && typeof y.value === 'number') {
      row.change = y.value - x.value;
      row.changePct = x.value !== 0 ? (100 * (y.value - x.value)) / Math.abs(x.value) : null;
      if (x.unit === 'pct') row.changePoints = y.value - x.value;
    } else {
      row.changed = JSON.stringify(x?.value ?? null) !== JSON.stringify(y?.value ?? null);
    }
    figures.push(row);
  }
  const sigA = new Map(ra.signals.map((s) => [s.title, s.level]));
  const sigB = new Map(rb.signals.map((s) => [s.title, s.level]));
  const signals = [];
  for (const t of new Set([...sigA.keys(), ...sigB.keys()])) {
    const o = sigA.get(t) || null, n = sigB.get(t) || null;
    if (o !== n) signals.push({ title: t, old: o, new: n });
  }
  const hours = (Date.parse(rb.asOf) - Date.parse(ra.asOf)) / 3600000;
  return { address: ra.address, token: rb.token, oldAsOf: ra.asOf, newAsOf: rb.asOf, hours, verified: { old: a.ok, new: b.ok, oldProblems: a.problems, newProblems: b.problems, oldChecked: a.checked, newChecked: b.checked }, figures, signals };
}

export function renderDiffMarkdown(d) {
  const tag = (f, s) => (f ? `${fmtValue(f)} [${f.id}·${s}]` : 'n/a');
  const out = [`# ${d.token.name} (${d.token.symbol}): what changed`, '', `Mint \`${d.address}\` · ${d.oldAsOf} → ${d.newAsOf} (${d.hours.toFixed(1)} hours).`, `Both bundles verified: old ${d.verified.old ? 'yes' : 'NO'} (${d.verified.oldChecked} facts), new ${d.verified.new ? 'yes' : 'NO'} (${d.verified.newChecked} facts). Tags refer to each bundle's own ledger.`, '', '| Figure | Before | After | Change |', '| --- | --- | --- | --- |'];
  for (const r of d.figures) out.push(`| ${r.label} | ${tag(r.old, r.oldSource)} | ${tag(r.new, r.newSource)} | ${changeText(r)} |`);
  out.push('', '## Signal changes', '');
  if (!d.signals.length) out.push('- No signal changed level.');
  for (const s of d.signals) out.push(`- ${s.title}: ${s.old || 'none'} → ${s.new || 'none'}`);
  return out.join('\n');
}

export function changeText(r) {
  if (r.changePoints !== undefined) return `${r.changePoints >= 0 ? '+' : ''}${r.changePoints.toFixed(2)} points`;
  if (r.changePct !== undefined && r.changePct !== null) return `${r.changePct >= 0 ? '+' : ''}${r.changePct.toFixed(1)}%`;
  if (r.changed !== undefined) return r.changed ? 'CHANGED' : 'same';
  return '';
}
