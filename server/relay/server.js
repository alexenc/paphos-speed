// Serves the built game and passes messages between the players of one game. It keeps nothing on disk and logs no names or addresses.
// Public games are reported to the statistics service beside it, which keeps the list for the start screen (ROOMS, empty turns it off).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { randomBytes, createHash, timingSafeEqual } from 'node:crypto'; import { WebSocketServer } from 'ws';
const DIR = path.resolve(process.env.WEB || 'web'), PORT = +process.env.PORT || 8080, GRACE = +process.env.GRACE || 10000;
const MAXROOM = 12, MAXROOMS = 500, MAXIP = 40, MAXALL = 1000, MAXMSG = 8192, MAXSTATE = 6144, MAXPUB = 3, OPENS = [6, 40], OPEN = [4, 16], CALLS = 120, GETS = 1500, TRIES = 10, ROOMS = process.env.ROOMS ?? 'http://paphos-stats:8080/inside/rooms';       // a game opened by the page keeps to its own limit of 2 to 8. OPENS: new games in ten minutes, OPEN: games open at once, each for one browser and for one address, which a whole school or phone network can share. CALLS, GETS: connections and files a minute for one address

// ---------- limits. A browser is known by a random cookie; one without it shares a place with all others at its address that have none
const used = new Map(), allow = (k, n, ms) => { const now = Date.now(), c = used.get(k); if (!c || now > c.until) { used.set(k, { n: 1, until: now + ms }); return true; } return ++c.n <= n; }; setInterval(() => { const now = Date.now(); for (const [k, c] of used) if (now > c.until) used.delete(k); }, 6e4).unref();
const addr = q => String(q.headers['x-forwarded-for'] || q.socket.remoteAddress).split(',').pop().trim(), net = a => a.includes(':') && !a.startsWith('::ffff:') ? a.split(':').slice(0, 4).join(':') : a;      // an IPv6 line has a whole block of addresses
const browser = q => /(?:^|; *)paphos_browser=([0-9a-f]{24})(?:;|$)/.exec(q.headers.cookie || '')?.[1];

// ---------- the files, all in memory, compressed when they were built
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' }, files = new Map();
for (const f of fs.readdirSync(DIR, { recursive: true })) { const p = path.join(DIR, f); if (!fs.statSync(p).isFile()) continue; const n = '/' + f.replaceAll('\\', '/'), m = n.match(/^(.*?)(\.br|\.gz)?$/), o = files.get(m[1]) || {}; o[m[2] || 'raw'] = fs.readFileSync(p); files.set(m[1], o); }
const SAFE = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'SAMEORIGIN', 'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'" };
const web = http.createServer((q, r) => {
  const u = q.url.split('?')[0], n = u === '/' ? '/index.html' : u === '/touge' ? '/touge.html' : u, page = n === '/index.html' || n === '/touge.html'; if (u === '/health') return r.end('ok'); if (u === '/touge/') { r.writeHead(301, { ...SAFE, Location: '/touge' }); return r.end(); }
  if (!allow('get ' + net(addr(q)), GETS, 6e4)) { r.writeHead(429, { ...SAFE, 'Content-Type': 'text/plain', 'Retry-After': '60' }); return r.end('Too many requests'); }
  const o = files.get(n); if (!o || !['GET', 'HEAD'].includes(q.method)) { r.writeHead(o ? 405 : 404, { ...SAFE, 'Content-Type': 'text/plain' }); return r.end(o ? 'Not allowed' : 'Not found'); }
  const a = String(q.headers['accept-encoding'] || ''), e = o['.br'] && /\bbr\b/.test(a) ? '.br' : o['.gz'] && /\bgzip\b/.test(a) ? '.gz' : 'raw', h = { ...SAFE, 'Content-Type': TYPE[path.extname(n)] || 'application/octet-stream', 'Content-Length': o[e].length, 'Cache-Control': page ? 'no-cache' : 'public, max-age=31536000, immutable', Vary: 'Accept-Encoding' };
  if (page && !browser(q)) h['Set-Cookie'] = `paphos_browser=${randomBytes(12).toString('hex')}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax`;
  if (e !== 'raw') h['Content-Encoding'] = e === '.br' ? 'br' : 'gzip'; r.writeHead(200, h); r.end(q.method === 'HEAD' ? undefined : o[e]);
});

// ---------- the games
const rooms = new Map(), ips = new Map(), wss = new WebSocketServer({ noServer: true, maxPayload: MAXMSG, perMessageDeflate: false });
const refuse = (s, c) => { s.end(`HTTP/1.1 ${c}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`); };
web.on('upgrade', (q, s, head) => {
  s.on('error', () => { }); const u = new URL(q.url, 'http://x'), name = u.searchParams.get('room') || ''; let from; try { from = new URL(q.headers.origin).host; } catch { }
  if (u.pathname !== '/ws' || from !== q.headers.host || !/^paphos-[a-z]{4}$/.test(name)) return refuse(s, '403 Forbidden');
  const ip = net(addr(q)), from1 = browser(q) || 'none ' + ip; if (!allow('call ' + ip, CALLS, 6e4) || (ips.get(ip) || 0) >= MAXIP || wss.clients.size >= MAXALL || !rooms.has(name) && rooms.size >= MAXROOMS) return refuse(s, '429 Too Many Requests');
  wss.handleUpgrade(q, s, head, w => {
    ips.set(ip, (ips.get(ip) || 0) + 1); w.alive = true; w.on('error', () => { }); w.on('pong', () => { w.alive = true; }); w.on('close', () => { const k = ips.get(ip) - 1; k > 0 ? ips.set(ip, k) : ips.delete(ip); });
    const id = u.searchParams.get('id'); if (id || !u.searchParams.has('hi')) return join(w, name, ip, from1, id, u.searchParams.get('key'), {});
    // the page first says what it wants, in a message and not in the address, because a password can be in it. A slow phone may need seconds: it is still building the city
    const slow = setTimeout(() => w.close(4003), 20000); w.on('close', () => clearTimeout(slow));
    w.once('message', (raw, bin) => { clearTimeout(slow); let h; try { h = bin ? null : JSON.parse(raw); } catch { } if (!h || typeof h !== 'object' || Array.isArray(h)) return w.close(4003); join(w, name, ip, from1, null, null, { ...h, hi: 1 }); });
  });
});
const FULL = 65536, say = (w, m) => { if (w?.readyState === 1) w.send(m); };
function tell(R, p, patch) {                                              // a player on a slow line skips messages and then gets the whole state once
  let part, full; for (const o of R.values()) { if (o === p || o.ws?.readyState !== 1) continue; if (o.ws.bufferedAmount > FULL) { o.behind.add(p.id); continue; }
    if (o.behind.delete(p.id)) say(o.ws, full ||= JSON.stringify({ p: p.id, f: 1, d: p.state })); else say(o.ws, part ||= JSON.stringify({ p: p.id, d: patch })); }
}
function drop(name, R, p) { clearTimeout(p.gone); if (R.get(p.id) !== p) return; R.delete(p.id); for (const o of R.values()) { o.behind.delete(p.id); say(o.ws, JSON.stringify({ bye: p.id })); } if (!R.size) rooms.delete(name); if (R.pub) report(); }

// ---------- the settings of a game: who may come in, and the list of public ones
const sha = s => createHash('sha256').update(s).digest(), wrong = new Map(); setInterval(() => wrong.clear(), 6e5).unref();
const text = s => typeof s === 'string' ? s.replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24) : '';
function refusal(R, name, ip, h) {                                        // why this player can't come in, as a close code, or 0
  if (h.create) return R ? 4006 : h.pub && [...rooms.values()].filter(o => o.pub && o.ip === ip).length >= MAXPUB ? 4007 : 0; if (h.hi && !R) return 4004; if (!R) return 0;
  if (R.pass) { const k = `${name} ${ip}`, n = wrong.get(k) || 0; if (n >= TRIES) return 4009; if (typeof h.pass !== 'string' || !h.pass) return 4005; if (!timingSafeEqual(sha(name + h.pass), R.pass)) { wrong.set(k, n + 1); return 4005; } }
  return R.size >= (R.max || MAXROOM) ? 4002 : 0;
}
function crowded(ip, who) { let a = 0, b = 0; for (const o of rooms.values()) { if (o.who === who) a++; if (o.ip === ip) b++; } return a >= OPEN[0] || b >= OPEN[1] ? 4010 : !allow('open ' + who, OPENS[0], 6e5) || !allow('open ' + ip, OPENS[1], 6e5) ? 4010 : 0; }     // too many new games from one place
let due = null, sending = false, down = false;
function report() { if (ROOMS) due ||= setTimeout(send, 300); }
async function send() {
  due = null; if (sending) return report(); sending = true; const L = [...rooms].filter(([, R]) => R.pub).map(([n, R]) => ({ code: n.slice(7), title: R.title, players: R.size, max: R.max, at: R.at }));
  try { const r = await fetch(ROOMS, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(L), signal: AbortSignal.timeout(4000) }); if (!r.ok) throw new Error(r.status); down = false; } catch (e) { if (!down) console.log('the list of public games was not taken:', e.message); down = true; } sending = false;
}
if (ROOMS) { report(); setInterval(report, 30000).unref(); }                // also a sign of life: games that are not repeated drop off the list
function join(ws, name, ip, who, id, key, h) {
  let R = rooms.get(name), p = id && R?.get(id); if (id && (!p || p.key !== key)) return ws.close(4001); const no = id ? 0 : refusal(R, name, ip, h) || (R ? 0 : crowded(ip, who)); if (no) return ws.close(no);
  if (!R) { rooms.set(name, R = new Map()); R.ip = ip; R.who = who; if (h.create) { const pub = h.pub === true, pass = !pub && typeof h.pass === 'string' ? h.pass.slice(0, 60) : ''; Object.assign(R, { pub, title: pub ? text(h.title) || 'Paphos drive' : '', max: Math.max(2, Math.min(8, Math.round(+h.max) || 8)), pass: pass ? sha(name + pass) : null, at: Date.now() }); } }
  if (p) { clearTimeout(p.gone); const old = p.ws; p.ws = ws; p.behind.clear(); old?.terminate(); } else { p = { id: randomBytes(8).toString('hex'), key: randomBytes(16).toString('hex'), ws, state: {}, behind: new Set() }; R.set(p.id, p); }
  if (R.pub) report(); let left = 90, at = Date.now();
  say(ws, JSON.stringify({ id: p.id, key: p.key, all: [...R.values()].filter(o => o !== p).map(o => [o.id, o.state]), room: { title: R.title, max: R.max, pub: !!R.pub, lock: !!R.pass } }));
  ws.on('message', (raw, bin) => {
    if (p.ws !== ws) return; const n = Date.now(); left = Math.min(90, left + (n - at) * .045); at = n; if (--left < 0) return ws.close(4008);      // the game sends 15 to 30 a second
    let d; try { d = bin ? null : JSON.parse(raw); } catch { } if (!d || typeof d !== 'object' || Array.isArray(d)) return ws.close(4003);
    const s = { ...p.state }; for (const k of Object.keys(d)) { if (!/^[a-zA-Z]$/.test(k)) return ws.close(4003); if (d[k] === null) delete s[k]; else s[k] = d[k]; } if (JSON.stringify(s).length > MAXSTATE) return ws.close(4003);
    p.state = s; tell(R, p, d);
  });
  ws.on('close', c => { if (p.ws !== ws) return; p.ws = null; if (c === 1000 || c === 1001 || c >= 4000) drop(name, R, p); else p.gone = setTimeout(drop, GRACE, name, R, p); });
}
setInterval(() => { for (const w of wss.clients) { if (!w.alive) { w.terminate(); continue; } w.alive = false; w.ping(); } }, 8000).unref();
web.listen(PORT, () => console.log(`ready, ${files.size} files`));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { for (const w of wss.clients) w.close(4000); web.close(); setTimeout(() => process.exit(0), 300); });
