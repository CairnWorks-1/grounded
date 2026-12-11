// Display formatting shared by the HTML, Markdown and terminal renderers.

export function fmtUsd(v) {
  if (v === null || v === undefined || !Number.isFinite(v)) return 'n/a';
  const a = Math.abs(v);
  if (a >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  if (a >= 1e4) return `$${(v / 1e3).toFixed(1)}K`;
  return `$${v.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

export function fmtPrice(v) {
  if (v === null || v === undefined || !Number.isFinite(v)) return 'n/a';
  if (v === 0) return '$0';
  if (Math.abs(v) >= 1) return `$${v.toLocaleString('en-US', { maximumFractionDigits: 4 })}`;
  return `$${v.toPrecision(4)}`;
}

export function fmtValue(fact) {
  if (!fact) return 'n/a';
  const v = fact.value;
  if ((v === null || v === undefined) && ['usd', 'price', 'pct', 'x', 'days', 'count', 'score'].includes(fact.unit)) return 'n/a';
  switch (fact.unit) {
    case 'usd': return fmtUsd(v);
    case 'price': return fmtPrice(v);
    case 'pct': return `${v.toFixed(v >= 10 ? 1 : 2)}%`;
    case 'x': return `${v.toFixed(1)}×`;
    case 'days': { const d = Math.max(0, v); return d < 1 / 24 ? `${Math.round(d * 1440)} min` : d < 2 ? `${(d * 24).toFixed(0)} hours` : `${d.toFixed(0)} days`; }
    case 'count': return Number(v).toLocaleString('en-US');
    case 'score': return Number(v).toFixed(0);
    case 'bool': return v ? 'yes' : 'no';
    case 'time': return String(v).replace('T', ' ').replace(/(:\d\d)(\.\d+)?Z$/, '$1 UTC');
    case 'addr': return v === null ? 'none (revoked)' : shortAddr(v);
    case 'program': return v === 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb' ? 'Token-2022' : v === 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA' ? 'SPL Token' : shortAddr(v);
    default: return v === null ? 'not reported' : String(v);
  }
}

export const shortAddr = (a) => (typeof a === 'string' && a.length > 12 ? `${a.slice(0, 4)}…${a.slice(-4)}` : String(a));

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

/** The source ids a fact rests on, as a compact string such as "S2" or "S2+S3". */
export function sourceTag(ledger, fact) {
  if (!fact) return '';
  return ledger.sourcesOf(fact).join('+');
}

export const LEVEL_LABEL = { flag: 'FLAG', watch: 'WATCH', ok: 'OK', info: 'INFO' };
