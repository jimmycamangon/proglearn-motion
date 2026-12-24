// Tiny local server for working on the page. Usage: node serve.mjs, then open http://localhost:5179 (or give another port)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const FILES = { '/': ['index.html', 'text/html'] }; for (const f of ['lang.js', 'lessons.js', 'work.js', 'about.js', 'asks.js', 'tagalog.js', 'stage.js', 'sound.js', 'app.js']) FILES['/' + f] = [f, 'text/javascript'];
const port = +process.argv[2] || 5179;
createServer(async (q, r) => {
  const f = FILES[new URL(q.url, 'http://x').pathname]; if (!f) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': f[1] + '; charset=utf-8', 'cache-control': 'no-store' }); r.end(await readFile(new URL(f[0], import.meta.url)));
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
