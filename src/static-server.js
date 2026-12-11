// Minimal static file server (node:http) for the web app in web/, which imports ../src/.
// Used by `grounded web` and the video recorder. Serves files under `root` only.
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, normalize, sep } from 'node:path';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.css': 'text/css', '.md': 'text/plain; charset=utf-8' };

export function startStaticServer(root, { port = 8788, host = '127.0.0.1' } = {}) {
  const base = normalize(root + sep);
  const server = createServer((req, res) => {
    let path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (path === '/') { res.writeHead(302, { location: '/web/' }); res.end(); return; }
    // Never serve dotfiles or dot-folders (.env, .git, .grounded-cache).
    if (path.split('/').some((seg) => seg.startsWith('.'))) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); return; }
    let file = normalize(join(root, path));
    if (file.startsWith(base) && existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!file.startsWith(base) || !existsSync(file)) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': TYPES[file.slice(file.lastIndexOf('.'))] || 'application/octet-stream' });
    res.end(readFileSync(file));
  });
  return new Promise((resolve) => server.listen(port, host, () => resolve(server)));
}
