// Visitor statistics of the game and the page behind /admin. It runs beside the game server, on its own, and keeps one SQLite file.
// Internet addresses are used for a moment (place, limits, counting a player once a day) and never written down.
//   node stats.mjs             serve
//   node stats.mjs password    set the password of /admin (typed in, never shown)
//   node stats.mjs unlock NAME a new password for a player who forgot theirs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { randomBytes, createHash, createHmac, scryptSync, scrypt, timingSafeEqual } from 'node:crypto'; import { DatabaseSync } from 'node:sqlite'; import { Reader } from 'mmdb-lib';
import { QUESTS } from './spots.js'; import { makeRace, COOKIE, LAPMAX } from './race.js'; import { makeTouge, WAYMAX } from './touge.js'; import { makeAccounts, ACCOUNT, SAVEMAX } from './accounts.js';
const DATA = path.resolve(process.env.DATA || 'data'), WEB = path.resolve(process.env.STATIC || 'admin'), GEO = process.env.GEO || 'geo', PORT = +process.env.PORT || 8080, ZONE = process.env.ZONE || 'UTC', CONTACT = process.env.CONTACT || '';
const HOUR = 36e5, DAY = 864e5, KEEP = 365 * DAY, PASS = path.join(DATA, 'password'), LIVE = 75e3;
fs.mkdirSync(DATA, { recursive: true });

if (process.argv[2] === 'password') { await setPassword(); process.exit(); }
if (process.argv[2] === 'unlock') { const a = makeAccounts(DATA, null), pw = await a.unlock(process.argv.slice(3).join(' ')); console.log(pw ? `The new password is ${pw}\nThe player can change it in the game. All their devices are signed out.` : 'Nobody has that username.'); a.close(); process.exit(pw ? 0 : 1); }
async function setPassword() {
  const ask = q => new Promise(ok => { process.stdout.write(q); let s = ''; const i = process.stdin; i.setRawMode?.(true); i.setEncoding('utf8'); const f = d => { for (const c of d) { if (c === '\r' || c === '\n') { i.off('data', f); i.setRawMode?.(false); i.pause(); process.stdout.write('\n'); return ok(s); } if (c === '\x03') process.exit(1); s = c === '\x7f' || c === '\b' ? s.slice(0, -1) : s + c; } }; i.on('data', f); i.resume(); });
  const a = await ask('New password for /admin (at least 10 characters, nothing is shown while you type): '); if (a.length < 10) { console.log('Too short, nothing changed.'); process.exit(1); }
  if (process.stdin.isTTY && await ask('Once more: ') !== a) { console.log('Those two differ, nothing changed.'); process.exit(1); }
  const salt = randomBytes(16); fs.writeFileSync(PASS, `${salt.toString('hex')}:${scryptSync(a, salt, 32).toString('hex')}\n`, { mode: 0o600 }); console.log('The password is set. Everyone who was signed in has to sign in again.');
}

// ---------- the database
const db = new DatabaseSync(path.join(DATA, 'stats.db')); db.exec(`PRAGMA journal_mode=WAL; PRAGMA secure_delete=ON; PRAGMA synchronous=NORMAL;
CREATE TABLE IF NOT EXISTS visits(id TEXT PRIMARY KEY, start INTEGER, seen INTEGER, secs INTEGER, day TEXT, who TEXT, v TEXT, drove INTEGER, friends INTEGER, car TEXT, cc TEXT, city TEXT, dev TEXT, app TEXT, src TEXT) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS vday ON visits(day); CREATE INDEX IF NOT EXISTS vseen ON visits(seen); CREATE INDEX IF NOT EXISTS vv ON visits(v);
CREATE TABLE IF NOT EXISTS players(no INTEGER PRIMARY KEY AUTOINCREMENT, v TEXT UNIQUE, first INTEGER, note TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS events(v TEXT, visit TEXT, at INTEGER, kind TEXT, what TEXT); CREATE INDEX IF NOT EXISTS ev ON events(v, at);
CREATE TABLE IF NOT EXISTS places(day TEXT, name TEXT, passed INTEGER DEFAULT 0, stopped INTEGER DEFAULT 0, entered INTEGER DEFAULT 0, PRIMARY KEY(day, name)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS quests(day TEXT, id TEXT, started INTEGER DEFAULT 0, finished INTEGER DEFAULT 0, PRIMARY KEY(day, id)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS stops(day TEXT, step TEXT, why TEXT, panel TEXT, light INTEGER, app TEXT, n INTEGER, PRIMARY KEY(day, step, why, panel, light, app)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS old(day TEXT PRIMARY KEY, visits INTEGER, players INTEGER, drove INTEGER, secs INTEGER) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, x TEXT) WITHOUT ROWID; CREATE TABLE IF NOT EXISTS logins(token TEXT PRIMARY KEY, until INTEGER) WITHOUT ROWID;`);
const S = {}, sql = q => S[q] ||= db.prepare(q), all = (q, ...a) => sql(q).all(...a), one = (q, ...a) => sql(q).get(...a), run = (q, ...a) => sql(q).run(...a);
const tx = f => { db.exec('BEGIN'); try { f(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } };
const dayf = new Intl.DateTimeFormat('sv-SE', { timeZone: ZONE }), dayOf = t => dayf.format(t), shift = (d, n) => new Date(Date.parse(d + 'T12:00Z') + n * DAY).toISOString().slice(0, 10);

// ---------- public games: the game server reports them, the start screen reads them. A file of its own, so that names of games never get into the daily copy
const FRESH = 90e3, SWEEP = +process.env.SWEEP || 3e5; db.exec(`ATTACH '${path.join(DATA, 'rooms.db').replaceAll("'", "''")}' AS live; PRAGMA live.secure_delete=ON;
CREATE TABLE IF NOT EXISTS live.rooms(code TEXT PRIMARY KEY, title TEXT, players INTEGER, max INTEGER, at INTEGER, seen INTEGER) WITHOUT ROWID;`);
function report(L) {                                                      // everything that is open now; what is missing has nobody left
  const now = Date.now(), n = (v, a, b) => Math.max(a, Math.min(b, Math.round(+v) || 0)); run('UPDATE live.rooms SET players=0');
  for (const r of L.slice(0, 500)) if (r && /^[a-z]{4}$/.test(r.code)) run('INSERT INTO live.rooms VALUES(?,?,?,?,?,?) ON CONFLICT(code) DO UPDATE SET title=excluded.title, players=excluded.players, max=excluded.max, at=excluded.at, seen=excluded.seen', r.code, String(r.title ?? '').slice(0, 24), n(r.players, 0, 8), n(r.max, 2, 8), n(r.at, 0, now), now);
}
const open = () => all('SELECT code, title, players, max FROM live.rooms WHERE players>0 AND seen>? ORDER BY players>=max, players DESC, at DESC LIMIT 30', Date.now() - FRESH);
// every five minutes: games without players are deleted, and so are those the game server no longer talks about
const sweep = () => run('DELETE FROM live.rooms WHERE players=0 OR seen<?', Date.now() - FRESH); sweep(); setInterval(() => { try { sweep(); } catch (e) { console.log('sweep failed:', e.message); } }, SWEEP).unref();

// ---------- where an address is, from files on this computer
const race = makeRace(DATA), touge = makeTouge(race), accounts = makeAccounts(DATA, race);
const known = new Set(JSON.parse(fs.readFileSync(path.join(WEB, 'names.json'), 'utf8'))), files = {}; let geo = [];
const loadGeo = () => { try { geo = fs.readdirSync(GEO).filter(f => f.endsWith('.mmdb')).map(f => new Reader(fs.readFileSync(path.join(GEO, f)))); } catch (e) { console.log('no location file:', e.code || e.message); } }; loadGeo();
const place = ip => { for (const r of geo) { try { const g = r.get(ip); if (g) return [g.country_code || g.country?.iso_code || '', String(g.city?.names?.en || (typeof g.city === 'string' ? g.city : '')).slice(0, 60)]; } catch { } } return ['', '']; };

// ---------- one signal from a game
const addr = q => { const a = String(q.headers['x-forwarded-for'] || q.socket.remoteAddress).split(',').pop().trim().replace(/^::ffff:/, ''); return a; }, net = a => a.includes(':') ? a.split(':').slice(0, 4).join(':') : a;
function device(ua, touch) {
  const dev = /iPad|Tablet|Android(?!.*Mobile)/i.test(ua) || /Macintosh/.test(ua) && touch ? 'tablet' : /Mobi|iPhone|Android/i.test(ua) ? 'phone' : 'computer';
  const os = /iPhone|iPad/.test(ua) || dev === 'tablet' && /Macintosh/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : '';
  const br = /Edg/.test(ua) ? 'Edge' : /OPR|Opera/.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung' : /Instagram/.test(ua) ? 'Instagram' : /FBA[NV]/.test(ua) ? 'Facebook' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : ''; return [dev, [br, os].filter(Boolean).join(', ')];
}
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|curl|wget|python/i;
const SITE = [[/instagram/, 'Instagram'], [/facebook|^fb\b/, 'Facebook'], [/(^|\.)google\./, 'Google'], [/whatsapp/, 'WhatsApp'], [/t\.me|telegram/, 'Telegram'], [/tiktok/, 'TikTok'], [/youtu/, 'YouTube'], [/reddit/, 'Reddit'], [/^(t\.co|x\.com|twitter)/, 'X'], [/bing\./, 'Bing'], [/duckduckgo/, 'DuckDuckGo'], [/discord/, 'Discord']];
const source = r => { r = String(r || '').toLowerCase().replace(/[^a-z0-9.\- ]/g, '').replace(/^www\./, '').slice(0, 40); return SITE.find(s => s[0].test(r))?.[1] || r; };
const daily = who => { const d = dayOf(Date.now()); let k = one("SELECT x FROM kv WHERE k='key'")?.x; if (!k?.startsWith(d)) { k = `${d}:${randomBytes(32).toString('hex')}`; run("INSERT INTO kv VALUES('key',?) ON CONFLICT(k) DO UPDATE SET x=excluded.x", k); } return 'd' + createHmac('sha256', k).update(who).digest('hex').slice(0, 24); };
const live = new Map(), fresh = new Map(); let today = '', made = 0;                       // what each running visit has counted already; new visits per address and hour
const ID = /^[0-9a-f]{24}$/, VID = /^[0-9a-f]{32}$/;
const STEPS = { loading: 'While loading', title: 'On the start screen', 'changing cars': 'While changing cars', starting: 'In the first 8 seconds after Drive', play: 'While driving' };
function hit(b, ip, ua) {
  if (!b || typeof b !== 'object' || !ID.test(b.s) || BOT.test(ua)) return; const now = Date.now(), day = dayOf(now), v = VID.test(b.v) ? b.v : null; let r = one('SELECT * FROM visits WHERE id=?', b.s);
  if (r && now - r.seen > 2 * HOUR) return; const who = v || r?.who || daily(net(ip) + ua), car = typeof b.c === 'string' && /^[a-z0-9]{1,12}$/.test(b.c) ? b.c : null, secs = Math.max(0, Math.min(+b.t || 0, r ? (now - r.start) / 1000 + 40 : 40)) | 0;
  if (!r) {
    const n = (fresh.get(net(ip)) || 0) + 1; if (today !== day) { today = day; made = 0; } if (n > 60 || ++made > 20000) return; fresh.set(net(ip), n);
    const [cc, city] = place(ip), [dev, app] = device(ua, b.m); run('INSERT INTO visits VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', b.s, now, now, secs, day, who, v, b.p ? 1 : 0, b.f ? 1 : 0, car, cc, city, dev, app, source(b.r));
  } else run('UPDATE visits SET seen=?, secs=max(secs,?), who=?, v=coalesce(?,v), drove=max(drove,?), friends=max(friends,?), car=coalesce(?,car) WHERE id=?', now, secs, who, v, b.p ? 1 : 0, b.f ? 1 : 0, car, b.s);
  if (v) run('INSERT OR IGNORE INTO players(v,first) VALUES(?,?)', v, now);
  let L = live.get(b.s); if (!L) live.set(b.s, L = { done: new Set(), q: 0 }); L.at = now; const list = x => Array.isArray(x) ? x.slice(0, 40) : [], note = (kind, what) => v && run('INSERT INTO events VALUES(?,?,?,?,?)', v, b.s, now, kind, what);
  // places and quests are added up for everybody without saying who it was; only players who said yes get a history
  for (const [k, col] of [['n', 'passed'], ['h', 'stopped'], ['i', 'entered']]) for (const x of list(b[k])) { if (!known.has(x) || L.done.has(k + x)) continue; L.done.add(k + x); run(`INSERT INTO places(day,name,${col}) VALUES(?,?,1) ON CONFLICT DO UPDATE SET ${col}=${col}+1`, day, x); if (k !== 'n') note(col, x); }
  // a phone that closed the game last time says so once with its next visit: a total per day, step and browser, with nothing about who it was
  const x = b.x; if (!L.fell && Array.isArray(x) && Object.hasOwn(STEPS, x[0]) && ['graphics', 'closed'].includes(x[1])) { L.fell = 1; run('INSERT INTO stops VALUES(?,?,?,?,?,?,1) ON CONFLICT DO UPDATE SET n=n+1', day, x[0], x[1], typeof x[2] === 'string' && /^[a-zA-Z]{1,12}$/.test(x[2]) ? x[2] : '', x[3] ? 1 : 0, device(ua, b.m)[1]); }
  for (const x of list(b.q)) { if (!Array.isArray(x) || !Object.hasOwn(QUESTS, x[0]) || !['s', 'f'].includes(x[1]) || ++L.q > 200) continue; const col = x[1] === 's' ? 'started' : 'finished'; run(`INSERT INTO quests(day,id,${col}) VALUES(?,?,1) ON CONFLICT DO UPDATE SET ${col}=${col}+1`, day, x[0]); note(col, QUESTS[x[0]][0]); }
}

// ---------- housekeeping: once an hour
function tidy() {
  const now = Date.now(), end = dayOf(now - KEEP); fresh.clear(); for (const [k, L] of live) if (now - L.at > 2 * HOUR) live.delete(k);
  tx(() => {
    if (!one("SELECT x FROM kv WHERE k='key'")?.x.startsWith(dayOf(now))) run("DELETE FROM kv WHERE k='key'");                                  // yesterday's key: from now on nobody can tell who a day code was
    run('INSERT OR IGNORE INTO old SELECT day,count(*),count(DISTINCT who),sum(drove),sum(secs) FROM visits WHERE day<? GROUP BY day', end); run('DELETE FROM visits WHERE day<?', end); run('DELETE FROM events WHERE at<?', now - KEEP); run('DELETE FROM stops WHERE day<?', end);
    run('DELETE FROM players WHERE v NOT IN (SELECT v FROM visits WHERE v IS NOT NULL)'); run('DELETE FROM logins WHERE until<?', now);
  });
  const f = path.join(DATA, 'backup.db'); try { if (!fs.existsSync(f) || now - fs.statSync(f).mtimeMs > DAY) { fs.rmSync(f + '.new', { force: true }); db.exec(`VACUUM INTO '${(f + '.new').replaceAll("'", "''")}'`); fs.renameSync(f + '.new', f); } } catch (e) { console.log('backup failed:', e.message); }
}
tidy(); setInterval(() => { try { tidy(); } catch (e) { console.log('tidy failed:', e.message); } }, HOUR).unref();

// ---------- what the page behind /admin shows
const land = new Intl.DisplayNames(['en'], { type: 'region' }), country = c => { try { return c ? land.of(c) : ''; } catch { return c; } };
function summary(n) {
  const to = dayOf(Date.now()), a = shift(to, 1 - n), top = (c, x = '') => all(`SELECT ${c} k, count(*) n FROM visits WHERE day>=? ${x} GROUP BY ${c} ORDER BY n DESC LIMIT 100`, a), L = all('SELECT secs FROM visits WHERE day>=? ORDER BY secs', a), D = new Map(all('SELECT day, count(*) n, sum(drove) d, sum(secs) s, count(DISTINCT who) w FROM visits WHERE day>=? GROUP BY day', a).map(r => [r.day, r]));
  const T = one('SELECT count(*) visits, coalesce(sum(drove),0) drove, coalesce(sum(secs),0) secs, count(DISTINCT v) known, coalesce(sum(friends),0) friends FROM visits WHERE day>=?', a), O = one('SELECT coalesce(sum(visits),0) n, coalesce(sum(secs),0) s, min(day) d FROM old'), A = one('SELECT count(*) n, coalesce(sum(secs),0) s, min(day) d FROM visits');
  return {
    ...T, median: L.length ? L[L.length >> 1].secs : 0, now: one('SELECT count(*) n FROM visits WHERE seen>?', Date.now() - LIVE).n, back: one('SELECT count(*) n FROM (SELECT v FROM visits WHERE v IN (SELECT v FROM visits WHERE day>=? AND v IS NOT NULL) GROUP BY v HAVING count(DISTINCT day)>1)', a).n,
    days: Array.from({ length: n }, (_, i) => { const d = shift(a, i), r = D.get(d); return [d, r?.n || 0, r?.d || 0, r?.s || 0, r?.w || 0]; }),
    where: all('SELECT cc, city, count(*) n FROM visits WHERE day>=? GROUP BY cc, city ORDER BY n DESC LIMIT 100', a).map(r => [[r.city, country(r.cc)].filter(Boolean).join(', ') || 'Unknown', r.n]), src: top('src').map(r => [r.k || 'Direct or a chat link', r.n]), dev: top('dev').map(r => [r.k, r.n]), cars: top('car', 'AND car IS NOT NULL').map(r => [r.k, r.n]),
    places: all('SELECT name, sum(passed) p, sum(stopped) s, sum(entered) e FROM places WHERE day>=? GROUP BY name ORDER BY p DESC', a).map(r => [r.name, r.p, r.s, r.e]),
    quests: Object.entries(QUESTS).map(([id, [t, w]]) => { const r = one('SELECT coalesce(sum(started),0) s, coalesce(sum(finished),0) f FROM quests WHERE id=? AND day>=?', id, a); return [t, w, r.s, r.f]; }),
    phones: one("SELECT count(*) n FROM visits WHERE dev='phone' AND day>=?", a).n, stops: all('SELECT step, why, panel, light, app, sum(n) n FROM stops WHERE day>=? GROUP BY step, why, panel, light, app ORDER BY n DESC LIMIT 200', a).map(r => [STEPS[r.step] || r.step, r.why, r.panel, r.light, r.app, r.n]),
    players: all('SELECT p.no, p.note, max(v.seen) seen, count(*) n, sum(v.secs) secs FROM visits v JOIN players p ON p.v=v.v GROUP BY v.v HAVING max(v.day)>=? ORDER BY seen DESC LIMIT 300', a).map(r => { const q = one('SELECT cc, city, dev FROM visits WHERE v=(SELECT v FROM players WHERE no=?) ORDER BY seen DESC LIMIT 1', r.no); return { ...r, place: q.city || country(q.cc) || 'Unknown', dev: q.dev }; }),
    latest: all('SELECT v.start, v.seen, v.secs, v.drove, v.friends, v.car, v.cc, v.city, v.dev, v.app, v.src, p.no FROM visits v LEFT JOIN players p ON p.v=v.v WHERE v.day>=? ORDER BY v.start DESC LIMIT 100', a).map(r => ({ ...r, place: r.city || country(r.cc) || 'Unknown' })),
    ever: { visits: O.n + A.n, secs: O.s + A.s, since: O.d || A.d }
  };
}
function player(no) {
  const p = one('SELECT * FROM players WHERE no=?', no); if (!p) return null;
  return { no: p.no, note: p.note, first: p.first, visits: all('SELECT id, start, secs, drove, friends, car, cc, city, dev, app, src FROM visits WHERE v=? ORDER BY start DESC LIMIT 100', p.v).map(({ id, ...r }) => ({ ...r, place: [r.city, country(r.cc)].filter(Boolean).join(', ') || 'Unknown', did: all('SELECT at, kind, what FROM events WHERE v=? AND visit=? ORDER BY at LIMIT 100', p.v, id) })) };
}

// ---------- signing in
const sha = s => createHash('sha256').update(s).digest('hex'), cookie = (q, k) => String(q.headers.cookie || '').split(/; */).find(c => c.startsWith(k + '='))?.slice(k.length + 1), stamp = () => { try { return fs.readFileSync(PASS, 'utf8').trim(); } catch { return ''; } };
const signed = q => { const t = cookie(q, 'paphos_admin'); return !!t && !!stamp() && one('SELECT until FROM logins WHERE token=?', sha(t + stamp()))?.until > Date.now(); };      // a new password makes every older sign-in useless
const wrong = new Map(); let busy = 0;
async function login(q, pw) {
  const a = net(addr(q)), w = wrong.get(a), P = stamp(); if (!P) return [503, 'No password has been set yet.']; if (w && w.n >= 5 && Date.now() < w.until) return [429, 'Too many wrong tries. Wait 15 minutes.']; if (busy >= 4) return [429, 'Busy. Try again in a moment.'];
  const n = w && Date.now() < w.until ? w.n + 1 : 1; if (wrong.size > 5000) wrong.clear(); wrong.set(a, { n, until: Date.now() + 9e5 }); busy++;                                          // counted before the slow check, so that many at once don't slip through
  try { const [s, h] = P.split(':'), k = await new Promise((ok, no) => scrypt(String(pw).slice(0, 200), Buffer.from(s, 'hex'), 32, (e, k) => e ? no(e) : ok(k))); if (!timingSafeEqual(k, Buffer.from(h, 'hex'))) return [401, n >= 5 ? 'Too many wrong tries. Wait 15 minutes.' : 'That is not the password.']; } finally { busy--; }
  wrong.delete(a); const t = randomBytes(32).toString('hex'); run('INSERT INTO logins VALUES(?,?)', sha(t + P), Date.now() + 30 * DAY); return [200, t];
}

// ---------- the web side
const SAFE = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" };
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2' };
for (const f of fs.readdirSync(WEB)) if (TYPE[path.extname(f)]) files[f] = fs.readFileSync(path.join(WEB, f));
const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`); files['privacy.html'] = Buffer.from(String(files['privacy.html']).replace('%CONTACT%', () => CONTACT ? `Write to <a href="mailto:${esc(CONTACT)}">${esc(CONTACT)}</a>.` : ''));
const OPEN = { '/admin': 'admin.html', '/admin/': 'admin.html', '/admin/admin.js': 'admin.js', '/admin/lap.js': 'lap.js', '/admin/admin.css': 'admin.css', '/admin/saira-500.woff2': 'saira-500.woff2', '/admin/saira-700.woff2': 'saira-700.woff2', '/stats/privacy': 'privacy.html', '/stats/privacy.js': 'privacy.js' };
const body = (q, max) => new Promise((ok, no) => { let n = 0; const L = []; q.on('data', d => { n += d.length; if (n > max) { no(Object.assign(new Error('too large'), { code: 413 })); q.destroy(); } else L.push(d); }); q.on('end', () => ok(Buffer.concat(L).toString())); q.on('error', no); });
const ours = q => { try { return new URL(q.headers.origin).host === q.headers.host; } catch { return false; } }, json = s => { try { return JSON.parse(s); } catch { return null; } };
const flood = new Map(); setInterval(() => flood.clear(), 6e4).unref();
const web = http.createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x'), p = u.pathname, out = (c, d, h = {}) => { r.writeHead(c, { ...SAFE, 'Content-Type': 'application/json', ...h }); r.end(typeof d === 'string' || Buffer.isBuffer(d) ? d : JSON.stringify(d)); };
  try {
    if (p === '/health') return out(200, 'ok', { 'Content-Type': 'text/plain' });
    if (p === '/inside/rooms') {                                         // only the game server, on the inner network: whatever Caddy passes on carries the visitor's address
      if (q.method !== 'POST' || q.headers['x-forwarded-for']) return out(404, { error: 'Not found' }); const L = json(await body(q, 131072)); if (!Array.isArray(L)) return out(400, { error: 'A list' }); tx(() => report(L)); return out(200, { ok: 1 });
    }
    if (q.method === 'GET' && p === '/stats/rooms') return out(200, { rooms: open() });
    if (q.method === 'GET' && Object.hasOwn(OPEN, p)) return out(200, files[OPEN[p]], { 'Content-Type': TYPE[path.extname(OPEN[p])], ...(p.endsWith('woff2') ? { 'Cache-Control': 'public, max-age=604800' } : {}) });
    const secure = `Path=/; Secure; HttpOnly; SameSite=Lax`, a = net(addr(q)), token = cookie(q, ACCOUNT), me = accounts.who(token), racer = me ? me.racer : cookie(q, COOKIE), device = (k, v, age = 31536000) => `${k}=${v}; Max-Age=${age}; ${secure}`;     // with a username you are its player on every device
    if (q.method === 'GET' && p === '/stats/race') return race.look(a) ? out(200, race.state(racer, u.searchParams.get('page') || 1, u.searchParams.get('find') || '')) : out(429, { error: 'Too much' });                                             // the event and its board
    if (q.method === 'GET' && p === '/stats/touge') return race.look(a) ? out(...touge.state(racer, u.searchParams.get('road'))) : out(429, { error: 'Too much' });                                                                      // the touge event (touge.js)
    if (q.method === 'GET' && p === '/stats/me') return race.look(a) ? me ? out(...accounts.me(me, a, +u.searchParams.get('rev'))) : out(200, { name: null }) : out(429, { error: 'Too much' });
    if (q.method === 'POST') {
      if (!ours(q)) return out(403, { error: 'Not from this site' }); const n = (flood.get(a) || 0) + 1; flood.set(a, n); if (n > 600) return out(429, { error: 'Too much' });
      if (p === '/stats/hit') { const b = json(await body(q, 8192)); if (!cookie(q, 'paphos_skip')) tx(() => hit(b, addr(q), String(q.headers['user-agent'] || ''))); r.writeHead(204, SAFE); return r.end(); }
      if (p === '/stats/race/join' || p === '/stats/touge/join') {
        const b = json(await body(q, 1000)); if (!accounts.mayUse(me, b?.name)) return out(409, { error: me ? `On the board you are ${me.name}.` : 'That name is somebody\'s username. If it is yours, sign in first.' });
        const [c, x, id] = race.join(racer, a, me ? { name: me.name } : b); if (id && me) accounts.bind(me.no, id); const T = p === '/stats/touge/join' && c === 200 ? touge.state(id || racer, b?.road) : [c, x]; return out(...T, id && !me ? { 'Set-Cookie': device(COOKIE, id) } : {});
      }
      if (p === '/stats/me/claim') { const [c, x, t] = await accounts.claim(me ? '' : racer, a, json(await body(q, SAVEMAX + 2000))); return out(c, x, t ? { 'Set-Cookie': [device(ACCOUNT, t), device(COOKIE, '', 0)] } : {}); }
      if (p === '/stats/me/enter') { const [c, x, t] = await accounts.enter(a, json(await body(q, 2000))); return out(c, x, t ? { 'Set-Cookie': device(ACCOUNT, t) } : {}); }
      if (p === '/stats/me/leave') { if (token) accounts.leave(token); return out(200, { ok: 1 }, { 'Set-Cookie': device(ACCOUNT, '', 0) }); }
      if (p.startsWith('/stats/me/')) {
        if (!me) return out(401, { error: 'Sign in' }); const b = json(await body(q, p === '/stats/me/save' ? SAVEMAX + 2000 : 2000));
        if (p === '/stats/me/save') return out(...accounts.keep(accounts.who(token) || me, b));
        if (p === '/stats/me/password') { const [c, x, t] = await accounts.change(me, a, b); return out(c, x, t ? { 'Set-Cookie': device(ACCOUNT, t) } : {}); }
        if (p === '/stats/me/delete') { const [c, x] = await accounts.remove(me, a, b); return out(c, x, c === 200 ? { 'Set-Cookie': device(ACCOUNT, '', 0) } : {}); }
        return out(404, { error: 'Not found' });
      }
      if (p === '/stats/touge/start') return out(...touge.start(racer, a, json(await body(q, 1000))));
      if (p === '/stats/touge/finish') { const at = Date.now(); return out(...touge.finish(racer, json(await body(q, WAYMAX)), at)); }
      if (p === '/stats/touge/drop') return out(...touge.drop(racer, json(await body(q, 1000))));
      if (p === '/stats/race/start') return out(...race.begin(racer, a));
      if (p === '/stats/race/lap') { const at = Date.now(); return out(...race.lap(racer, a, json(await body(q, LAPMAX)), at)); }
      // a username stays with its laps and progress: this only signs the device out. Deleting a username is in the game
      if (p === '/stats/forget') {                                         // from the privacy page: delete what is known about this device, and stop counting it if asked
        const b = json(await body(q, 1000)); let n = 0; tx(() => { if (VID.test(b?.v)) { n = run('DELETE FROM visits WHERE v=?', b.v).changes; run('DELETE FROM events WHERE v=?', b.v); run('DELETE FROM players WHERE v=?', b.v); } n += run('DELETE FROM visits WHERE who=?', daily(a + String(q.headers['user-agent'] || ''))).changes; });
        if (!me) n += race.forget(racer); return out(200, { deleted: Number(n) }, { 'Set-Cookie': [device(COOKIE, '', 0), ...(me ? [device(ACCOUNT, '', 0)] : []), ...(b?.stop ? [`paphos_skip=1; Max-Age=31536000; ${secure}`] : [])] });
      }
      if (p === '/stats/count') return out(200, { ok: 1 }, { 'Set-Cookie': `paphos_skip=; Max-Age=0; ${secure}` });               // the player changed their mind and may be counted again
      if (p === '/admin/login') { const b = json(await body(q, 1000)), [c, x] = await login(q, b?.password ?? ''); return c === 200 ? out(200, { ok: 1 }, { 'Set-Cookie': `paphos_admin=${x}; Max-Age=2592000; ${secure}` }) : out(c, { error: x }); }
      if (!signed(q)) return out(401, { error: 'Sign in' });
      if (p === '/admin/logout') { run('DELETE FROM logins WHERE token=?', sha(cookie(q, 'paphos_admin') + stamp())); return out(200, { ok: 1 }, { 'Set-Cookie': `paphos_admin=; Max-Age=0; ${secure}` }); }
      if (p === '/admin/race') return out(...race.change(json(await body(q, 2000))));
      if (p === '/admin/me') { const b = json(await body(q, 1000)); return out(200, { ok: 1 }, { 'Set-Cookie': b?.count ? `paphos_skip=; Max-Age=0; ${secure}` : `paphos_skip=1; Max-Age=31536000; ${secure}` }); }
      if (p === '/admin/note') { const b = json(await body(q, 2000)); run('UPDATE players SET note=? WHERE no=?', String(b?.note ?? '').slice(0, 200), +b?.no || 0); return out(200, { ok: 1 }); }
    }
    if (q.method === 'GET' && p === '/admin/data') return signed(q) ? out(200, { ...summary([1, 7, 30, 365].includes(+u.searchParams.get('days')) ? +u.searchParams.get('days') : 7), skipped: !!cookie(q, 'paphos_skip') }) : out(401, { error: 'Sign in' });
    if (q.method === 'GET' && p === '/admin/race') return signed(q) ? out(200, race.admin(+u.searchParams.get('event') || 0, u.searchParams.get('view') || 'board', u.searchParams.get('page') || 1, u.searchParams.get('find') || '')) : out(401, { error: 'Sign in' });
    if (q.method === 'GET' && p === '/admin/race/trace') { if (!signed(q)) return out(401, { error: 'Sign in' }); const x = race.trace(+u.searchParams.get('id') || 0); return x ? out(200, x) : out(404, { error: 'This lap has no replay' }); }
    if (q.method === 'GET' && p === '/admin/player') { if (!signed(q)) return out(401, { error: 'Sign in' }); const x = player(+u.searchParams.get('no') || 0); return x ? out(200, x) : out(404, { error: 'Gone' }); }
    out(404, { error: 'Not found' });
  } catch (e) { if (!r.headersSent && !r.destroyed) out(e.code === 413 ? 413 : 500, { error: 'That did not work' }); if (e.code !== 413) console.log('error:', p, e.message); }
});
web.listen(PORT, () => console.log(`ready, ${known.size} places, ${geo.length} location files${stamp() ? '' : ', no password set yet'}`));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { web.close(); try { db.close(); race.close(); accounts.close(); } catch { } process.exit(0); });
