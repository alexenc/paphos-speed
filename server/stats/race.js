// The event for the fastest lap on the circuit: it runs for some days, everybody can take part with any car, and every lap counts at once.
// lapcheck.js looks at each lap. What does not fit is written beside it for /admin, where a lap can be taken off the board and put back. Nobody has to approve anything.
// Each lap keeps its full trace (telemetry.js), so that it can be played again from /admin.
// A file of its own, race.db: names of players never get into the visitor statistics. No internet addresses are written down.
import fs from 'node:fs'; import path from 'node:path'; import { gzipSync, gunzipSync } from 'node:zlib'; import { randomBytes, createHash } from 'node:crypto'; import { DatabaseSync } from 'node:sqlite';
import { read, check, partsOf, traceOf, LINE } from './lapcheck.js';
const HOUR = 36e5, DAY = 864e5, SHOW = 14 * DAY, TOP = 20, ROWS = 25, ID = /^[0-9a-f]{32}$/;
export const COOKIE = 'paphos_racer', LAPMAX = 262144;                      // the longest message with a lap, in bytes
const text = (s, n) => typeof s === 'string' ? s.replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim().slice(0, n) : '';

// the days of an event are those of Cyprus. ROOM: how many bytes all traces together may take
const dayf = new Intl.DateTimeFormat('sv-SE', { timeZone: process.env.RACE_ZONE || 'Europe/Nicosia' }), dayOf = t => dayf.format(t), ROOM = (+process.env.TRACES_MB || 500) * 1e6;

export function makeRace(dir) {
  const db = new DatabaseSync(path.join(dir, 'race.db')); db.exec(`PRAGMA journal_mode=WAL; PRAGMA secure_delete=ON; PRAGMA synchronous=NORMAL;
CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT, start INTEGER, stop INTEGER);
CREATE TABLE IF NOT EXISTS racers(no INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE, name TEXT, at INTEGER, blocked INTEGER DEFAULT 0);
CREATE UNIQUE INDEX IF NOT EXISTS one_name ON racers(lower(name));
CREATE TABLE IF NOT EXISTS laps(id INTEGER PRIMARY KEY AUTOINCREMENT, event INTEGER, racer INTEGER, ms INTEGER, car TEXT, parts TEXT, at INTEGER, flags TEXT, sum TEXT, gone INTEGER DEFAULT 0, fine INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS lap_event ON laps(event, racer, ms); CREATE INDEX IF NOT EXISTS lap_sum ON laps(event, sum);
CREATE TABLE IF NOT EXISTS touge(id INTEGER PRIMARY KEY AUTOINCREMENT, road TEXT, racer INTEGER, day TEXT, at INTEGER, ms INTEGER, way BLOB);
CREATE INDEX IF NOT EXISTS touge_day ON touge(road, racer, day); CREATE INDEX IF NOT EXISTS touge_ms ON touge(road, ms);
CREATE TABLE IF NOT EXISTS traces(lap INTEGER PRIMARY KEY, whole INTEGER, data BLOB);
CREATE TRIGGER IF NOT EXISTS lap_deleted AFTER DELETE ON laps BEGIN DELETE FROM traces WHERE lap=old.id; END;`);
  db.function('low', { deterministic: true }, s => String(s).toLowerCase());        // lower() of SQLite knows no Greek
  const S = {}, sql = q => S[q] ||= db.prepare(q), all = (q, ...a) => sql(q).all(...a), one = (q, ...a) => sql(q).get(...a), run = (q, ...a) => sql(q).run(...a);
  const begun = new Map(); let boards = new Map();                          // begun: when each player crossed the line, by the server's clock, the last two times

  // ---------- limits: how often something may happen for one key in a span of time
  const count = new Map(), allow = (k, n, ms) => { const now = Date.now(), c = count.get(k); if (!c || now > c.until) { count.set(k, { n: 1, until: now + ms }); return true; } return ++c.n <= n; };
  setInterval(() => { const now = Date.now(); for (const [k, c] of count) if (now > c.until) count.delete(k); for (const [k, L] of begun) if (now - L.at(-1) > HOUR) begun.delete(k); }, 6e4).unref();

  // ---------- the event and its board
  const current = (now = Date.now()) => one('SELECT * FROM events WHERE start<=? AND stop>? ORDER BY start LIMIT 1', now, now) || one('SELECT * FROM events WHERE start>? ORDER BY start LIMIT 1', now) || one('SELECT * FROM events WHERE stop>? ORDER BY stop DESC LIMIT 1', now - SHOW);
  function board(e) {                                                       // the best lap of each player, fastest first
    let b = boards.get(e.id); if (!b) boards.set(e.id, b = all('SELECT * FROM (SELECT l.*, r.name, row_number() OVER (PARTITION BY l.racer ORDER BY l.ms, l.id) n FROM laps l JOIN racers r ON r.no=l.racer WHERE l.event=? AND l.gone=0 AND r.blocked=0) WHERE n=1 ORDER BY ms, id', e.id)); return b;
  }
  const who = id => ID.test(id || '') ? one('SELECT * FROM racers WHERE id=?', id) : undefined, row = l => ({ name: l.name, car: l.car, tuned: l.parts !== 'Standard', ms: l.ms });
  const mine = (e, r) => { const b = board(e), i = b.findIndex(l => l.racer === r.no); return { name: r.name, place: i + 1, ms: i < 0 ? 0 : b[i].ms }; };
  const cut = (L, page, n) => { const pages = Math.max(1, Math.ceil(L.length / n)), p = Math.min(pages, Math.max(1, Math.floor(page) || 1)); return { page: p, pages, found: L.length, from: (p - 1) * n, rows: L.slice((p - 1) * n, p * n) }; };
  function state(id, page = 1, find = '') {                                 // one page of the board; page 'me' is the one with your own place
    const now = Date.now(), e = current(now), r = who(id); if (!e) return { now, event: null }; const b = board(e), me = r ? mine(e, r) : null, f = text(find, 14).toLowerCase();
    if (me?.place > 1) { const l = b[me.place - 2]; me.next = { name: l.name, ms: l.ms }; }
    let L = b.map((l, i) => [l, i + 1]); if (f) L = L.filter(([l]) => l.name.toLowerCase().includes(f)); const c = cut(L, page === 'me' && me?.place ? Math.ceil(me.place / TOP) : page, TOP);
    return { now, event: { id: e.id, title: e.title, start: e.start, stop: e.stop }, total: b.length, best: b[0] ? row(b[0]) : null, page: c.page, pages: c.pages, found: c.found, from: c.from, top: c.rows.map(([l, i]) => ({ ...row(l), place: i, me: l.racer === r?.no })), me };
  }
  const look = net => allow('look ' + net, 600, 6e4);

  // ---------- what players send. Each gives [status, answer, new cookie]
  function join(id, net, b) {
    const name = text(b?.name, 14); if (!name) return [400, { error: 'Type a name first.' }]; let r = who(id); if (!allow('name ' + net, 30, HOUR)) return [429, { error: 'Too many new players from your network. Try again in an hour.' }];
    if (one('SELECT no FROM racers WHERE lower(name)=lower(?) AND no<>?', name, r?.no || 0)) return [409, { error: 'Somebody already has that name. Choose another one.' }];
    if (r) { run('UPDATE racers SET name=? WHERE no=?', name, r.no); for (const b of boards.values()) for (const l of b) if (l.racer === r.no) l.name = name; return [200, state(id)]; }
    const fresh = randomBytes(16).toString('hex'); run('INSERT INTO racers(id,name,at) VALUES(?,?,?)', fresh, name, Date.now()); return [200, state(fresh), fresh];
  }
  function begin(id, net) { const r = who(id); if (!r) return [401, { error: 'Join first' }]; if (!allow('line ' + r.no, 200, HOUR) || !allow('line ' + net, 2000, HOUR)) return [429, { error: 'Too many laps' }]; begun.set(r.no, [...(begun.get(r.no) || []), Date.now()].slice(-2)); return [200, { ok: 1 }]; }
  // Crossing the line ends a lap and begins the next one. The game says both at once, and the short message about the new lap often overtakes the long one with the finished lap.
  // So the lap belongs to whichever of the last two crossings fits its time better. Both are times of the server, so a lap still can't be shorter than what went by here
  const crossed = (no, ms, at) => { const L = (begun.get(no) || []).filter(t => t <= at), t = L.sort((a, b) => Math.abs(at - a - ms) - Math.abs(at - b - ms))[0]; if (t !== undefined) begun.set(no, begun.get(no).filter(q => q > t)); return t; };
  function lap(id, net, b, now = Date.now()) {                              // now: when the message began to arrive. A long one can take seconds on a phone
    const r = who(id); if (!r) return [401, { error: 'Join first' }]; if (!allow('lap ' + r.no, 100, HOUR) || !allow('lap ' + net, 1000, HOUR)) return [429, { error: 'Too many laps' }];
    const l = read(b), e = current(now); if (!l) return [400, { error: 'That is not a lap' }]; if (!e || now < e.start || now >= e.stop) return [410, { error: 'No event is running' }];
    const t = crossed(r.no, l.ms, now), flags = check(l, t === undefined ? null : now - t), tr = traceOf(b.r, l), sum = createHash('sha256').update(JSON.stringify(b.w)).digest('hex').slice(0, 24), old = one('SELECT racer FROM laps WHERE event=? AND sum=? LIMIT 1', e.id, sum); if (old) flags.push(old.racer === r.no ? 'The same recording was sent before' : `The same recording as player ${old.racer}`); if (tr.odd) flags.push(tr.odd);
    const was = mine(e, r), better = !r.blocked && (!was.ms || l.ms < was.ms), put = run('INSERT INTO laps(event,racer,ms,car,parts,at,flags,sum) VALUES(?,?,?,?,?,?,?,?)', e.id, r.no, l.ms, l.k, partsOf(l.k, l.t), now, flags.join('\n'), sum);
    run('INSERT INTO traces VALUES(?,?,?)', put.lastInsertRowid, tr.whole, gzipSync(JSON.stringify({ k: l.k, t: l.t, s: l.s, ...tr.data })));
    { const days = new Set(); all('SELECT id, at FROM laps WHERE event=? AND racer=? AND gone=0 ORDER BY ms, id', e.id, r.no).forEach((q, i) => { const d = dayOf(q.at); if (i >= 20 && days.has(d)) run('DELETE FROM laps WHERE id=?', q.id); days.add(d); }); }     // twenty are enough to fall back to, and the best one of each day stays for the fastest lap of the day
    if (better) {                                                           // the lap goes into the board that is there: making it anew for every lap would be slow with thousands of players
      const B = board(e), i = B.findIndex(q => q.racer === r.no); if (i >= 0) B.splice(i, 1); let a = 0, z = B.length; while (a < z) { const m = (a + z) >> 1; if (B[m].ms <= l.ms) a = m + 1; else z = m; } B.splice(a, 0, one('SELECT l.*, r.name FROM laps l JOIN racers r ON r.no=l.racer WHERE l.id=?', put.lastInsertRowid));
    }
    return [200, { ms: l.ms, better, total: board(e).length, me: mine(e, r) }];
  }
  const forget = id => { const r = who(id); if (!r) return 0; begun.delete(r.no); run('DELETE FROM laps WHERE racer=?', r.no); run('DELETE FROM touge WHERE racer=?', r.no); run('DELETE FROM racers WHERE no=?', r.no); boards = new Map(); return 1; };

  // ---------- replays, for /admin only
  const has = id => { const t = one('SELECT whole FROM traces WHERE lap=?', id); return t ? 1 + t.whole : 0; };      // 0: no replay, 1: only the path, 2: everything
  function trace(id) {
    const l = one('SELECT l.*, r.name FROM laps l JOIN racers r ON r.no=l.racer WHERE l.id=?', id), t = l && one('SELECT whole, data FROM traces WHERE lap=?', id); if (!t) return null;
    return { id: l.id, name: l.name, ms: l.ms, car: l.car, parts: l.parts, at: l.at, whole: !!t.whole, ...JSON.parse(gunzipSync(t.data).toString()), line: LINE };
  }
  // the fastest lap of each day, the newest day first. Grouped by the hour first, because working out the day of every single lap takes long
  function days(e) {
    const D = new Map(); for (const q of all('SELECT l.at/3600000 h, l.id, min(l.ms) ms FROM laps l JOIN racers r ON r.no=l.racer WHERE l.event=? AND l.gone=0 AND r.blocked=0 GROUP BY h ORDER BY h', e.id)) { const d = dayOf(q.h * HOUR), o = D.get(d); if (!o || q.ms < o.ms) D.set(d, q); }
    return [...D].reverse().map(([day, q]) => { const l = one('SELECT l.*, r.name FROM laps l JOIN racers r ON r.no=l.racer WHERE l.id=?', q.id); return { day, id: l.id, name: l.name, ms: l.ms, car: l.car, flag: !!l.flags && !l.fine, trace: has(l.id) }; });
  }

  // ---------- /admin
  // view: board (the best lap of each player), flag (those with a flag nobody has cleared), laps (every lap, newest first), off (taken off the board). find: a part of a name, or the number of a player, as 12 or #12
  function admin(id, view = 'board', page = 1, find = '') {
    const events = all('SELECT * FROM events ORDER BY start DESC LIMIT 50'), e = events.find(q => q.id === id) || current() || events[0]; if (!e) return { now: Date.now(), events, event: 0, view: 'board', page: 1, pages: 1, found: 0, from: 0, counts: { board: 0, flag: 0, laps: 0, off: 0 }, laps: [] };
    const B = board(e), place = new Map(B.map((l, i) => [l.id, i + 1])), odd = l => l.flags && !l.fine, f = text(find, 20).toLowerCase(), no = +(/^#?(\d{1,9})$/.exec(f)?.[1] || 0), name = f && f[0] !== '#' ? f : '';
    const OFF = '(l.gone=1 OR r.blocked=1)', from = w => `FROM laps l JOIN racers r ON r.no=l.racer WHERE l.event=? ${w}`, counts = { board: B.length, flag: B.filter(odd).length, laps: one(`SELECT count(*) n ${from('')}`, e.id).n, off: one(`SELECT count(*) n ${from('AND ' + OFF)}`, e.id).n }; let c;
    if (view === 'laps' || view === 'off') {
      const w = from((view === 'off' ? `AND ${OFF}` : '') + (f ? " AND (l.racer=? OR (?<>'' AND instr(low(r.name),?)>0))" : '')), v = f ? [e.id, no, name, name] : [e.id], n = one(`SELECT count(*) n ${w}`, ...v).n, pages = Math.max(1, Math.ceil(n / ROWS)), p = Math.min(pages, Math.max(1, Math.floor(page) || 1));
      c = { page: p, pages, found: n, from: (p - 1) * ROWS, rows: all(`SELECT l.*, r.name, r.blocked ${w} ORDER BY l.id DESC LIMIT ? OFFSET ?`, ...v, ROWS, (p - 1) * ROWS) };
    } else { view = view === 'flag' ? view : 'board'; c = cut(B.filter(l => (view === 'board' || odd(l)) && (!f || l.racer === no || name && l.name.toLowerCase().includes(name))), page, ROWS); }
    const { rows, ...at } = c; return { now: Date.now(), events, event: e.id, view, counts, days: days(e), ...at, laps: rows.map(l => ({ id: l.id, racer: l.racer, name: l.name, ms: l.ms, car: l.car, parts: l.parts, at: l.at, flags: l.flags ? l.flags.split('\n') : [], fine: l.fine, gone: l.gone, blocked: l.blocked || 0, place: place.get(l.id) || 0, trace: has(l.id) })) };
  }
  function change(b) {
    const n = +b?.id || 0; boards = new Map();
    if (b?.do === 'event') {
      const title = text(b.title, 40) || 'Fastest lap in Paphos', start = Math.round(+b.start), days = +b.days, stop = start + Math.round(days * DAY); if (!(start > 0) || !(days >= 1 && days <= 31)) return [400, { error: 'Give a start and 1 to 31 days.' }];
      if (one('SELECT id FROM events WHERE start<? AND stop>? AND id<>?', stop, start, n)) return [409, { error: 'Another event runs at that time.' }]; if (n) run('UPDATE events SET title=?, start=?, stop=? WHERE id=?', title, start, stop, n); else run('INSERT INTO events(title,start,stop) VALUES(?,?,?)', title, start, stop);
    } else if (b?.do === 'end') run('UPDATE events SET stop=min(stop,?) WHERE id=? AND start<=?', Date.now(), n, Date.now());
    else if (b?.do === 'delete') { run('DELETE FROM laps WHERE event=?', n); run('DELETE FROM events WHERE id=?', n); }
    else {                                                                  // one or many at once: laps for revoke and fine, players for block
      const q = { revoke: 'UPDATE laps SET gone=? WHERE id=?', fine: 'UPDATE laps SET fine=? WHERE id=?', block: 'UPDATE racers SET blocked=? WHERE no=?' }, ids = Array.isArray(b?.ids) ? b.ids.slice(0, 100) : [n]; if (!Object.hasOwn(q, b?.do)) return [400, { error: 'Unknown' }];
      db.exec('BEGIN'); try { for (const i of ids) run(q[b.do], b.on ? 1 : 0, +i || 0); db.exec('COMMIT'); } catch (x) { db.exec('ROLLBACK'); throw x; }
    }
    return [200, { ok: 1 }];
  }
  // players without a lap are forgotten after a month
  const tidy = () => run('DELETE FROM racers WHERE at<? AND blocked=0 AND no NOT IN (SELECT racer FROM laps) AND no NOT IN (SELECT racer FROM touge)', Date.now() - 30 * DAY);
  // if the traces ever take too much room, those of the slowest laps go first. The laps themselves stay
  const slim = () => { while (one('SELECT coalesce(sum(length(data)),0) n FROM traces').n > ROOM) if (!run('DELETE FROM traces WHERE lap IN (SELECT t.lap FROM traces t LEFT JOIN laps l ON l.id=t.lap ORDER BY l.ms DESC LIMIT 200)').changes) return; };
  // a copy of the laps once a day, on the same disk, as the statistics have in backup.db. An empty file never takes the place of a copy with laps
  const copy = path.join(dir, 'race-backup.db'), backup = () => { if (!one('SELECT id FROM laps LIMIT 1') && !one('SELECT id FROM touge LIMIT 1') || fs.existsSync(copy) && Date.now() - fs.statSync(copy).mtimeMs < DAY) return; fs.rmSync(copy + '.new', { force: true }); db.exec(`VACUUM INTO '${(copy + '.new').replaceAll("'", "''")}'`); fs.renameSync(copy + '.new', copy); }, daily = () => { for (const f of [tidy, slim, backup]) try { f(); } catch (e) { console.log('race: daily work failed:', e.message); } };
  daily(); setInterval(daily, HOUR).unref();
  const knows = id => !!who(id);
  return { db, person: who, allow, state, look, knows, join, begin, lap, trace, forget, admin, change, close: () => db.close() };
}
