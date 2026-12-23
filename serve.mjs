// Tiny local server for working on the page. Usage: node serve.mjs, then open http://localhost:5179
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const FILES = { '/': ['index.html', 'text/html'] }; for (const f of ['lang.js', 'lessons.js', 'work.js', 'asks.js', 'tagalog.js', 'stage.js', 'sound.js', 'app.js']) FILES['/' + f] = [f, 'text/javascript'];
createServer(async (q, r) => {
  const f = FILES[new URL(q.url, 'http://x').pathname]; if (!f) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': f[1] + '; charset=utf-8', 'cache-control': 'no-store' }); r.end(await readFile(new URL(f[0], import.meta.url)));
}).listen(5179, '127.0.0.1', () => console.log('http://localhost:5179'));
