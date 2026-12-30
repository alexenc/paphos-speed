// Serves the game folder on this computer: node tests/serve.js [port]. HOST=0.0.0.0 lets other devices in the same network open it.
const http = require('http'), fs = require('fs'), p = require('path');
const root = p.join(__dirname, '..'), port = +(process.argv[2] || 8123), host = process.env.HOST || '127.0.0.1';
const TY = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg' };
http.createServer((q, r) => {
  let u; try { u = p.posix.normalize(decodeURIComponent(q.url.split('?')[0])); } catch { r.writeHead(400); return r.end(); }
  if (u === '/') u = '/index.html'; if (u === '/touge') u = '/touge.html'; if (u.split('/').some(s => s.startsWith('.'))) { r.writeHead(404); return r.end(); }
  const f = p.join(root, u.startsWith('/three/') ? 'node_modules/three/build/' + p.posix.basename(u) : u);
  fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': TY[p.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); r.end(d); });
}).listen(port, host, () => console.log(`Aphrodite Speed: http://localhost:${port}/`));
