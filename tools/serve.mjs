// Tiny static server: `npm start`, then open http://localhost:5173
import http from 'node:http'; import { readFile, stat } from 'node:fs/promises'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), port = +(process.env.PORT || 5173);
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };
http.createServer(async (q, s) => {
  try { let f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(root)) throw 0; if ((await stat(f)).isDirectory()) f = path.join(f, 'index.html'); const b = await readFile(f); s.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); s.end(b); }
  catch { s.writeHead(404); s.end('not found'); }
}).listen(port, () => console.log(`Supa Pro Wrestling: http://localhost:${port}`));
