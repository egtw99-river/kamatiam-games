// 本機預覽用。Date 標頭以網路時間校正，避免電腦時鐘不準時中繼站拒收訊息。
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = import.meta.dirname, port = 8774;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
let off = 0;
fetch('https://github.com', { method: 'HEAD' }).then(r => { off = new Date(r.headers.get('date')) - Date.now(); }).catch(() => {});
http.createServer((q, s) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p); if (!f.startsWith(root)) return s.writeHead(403).end();
  fs.readFile(f, (e, d) => { if (e) return s.writeHead(404).end(); s.sendDate = false; s.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store', Date: new Date(Date.now() + off).toUTCString() }).end(q.method === 'HEAD' ? undefined : d); });
}).listen(port, () => console.log('http://localhost:' + port));
