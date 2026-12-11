// Pure helper (also used in the browser).
/** Remove credentials from a URL before it is shown or stored in a receipt. */
export function redactUrl(url) {
  try {
    const u = new URL(url);
    for (const k of [...u.searchParams.keys()]) {
      if (/^(api[-_]?key|apikey|key|access[-_]?token|secret|x[-_]cg[-_].*)$/i.test(k)) u.searchParams.set(k, 'REDACTED');
    }
    return u.toString();
  } catch {
    return url;
  }
}
