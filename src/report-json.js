// The machine-readable report (claims ledger + signals). Pure module (also used in the browser).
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
