// The event for the fastest lap on the circuit: it runs for some days, everybody can take part with any car, and every lap counts at once.
// lapcheck.js looks at each lap. What does not fit is written beside it for /admin, where a lap can be taken off the board and put back. Nobody has to approve anything.
// A file of its own, race.db: names of players never get into the visitor statistics. No internet addresses are written down.
import path from 'node:path'; import { randomBytes, createHash } from 'node:crypto'; import { DatabaseSync } from 'node:sqlite';
import { read, check, partsOf } from './lapcheck.js';
const HOUR = 36e5, DAY = 864e5, SHOW = 14 * DAY, TOP = 50, ID = /^[0-9a-f]{32}$/;
export const COOKIE = 'paphos_racer', LAPMAX = 65536;                       // the longest message with a lap, in bytes
const text = (s, n) => typeof s === 'string' ? s.replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim().slice(0, n) : '';

export function makeRace(dir) {
  const db = new DatabaseSync(path.join(dir, 'race.db')); db.exec(`PRAGMA journal_mode=WAL; PRAGMA secure_delete=ON; PRAGMA synchronous=NORMAL;
CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT, start INTEGER, stop INTEGER);
CREATE TABLE IF NOT EXISTS racers(no INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE, name TEXT, at INTEGER, blocked INTEGER DEFAULT 0);
CREATE UNIQUE INDEX IF NOT EXISTS one_name ON racers(lower(name));
CREATE TABLE IF NOT EXISTS laps(id INTEGER PRIMARY KEY AUTOINCREMENT, event INTEGER, racer INTEGER, ms INTEGER, car TEXT, parts TEXT, at INTEGER, flags TEXT, sum TEXT, gone INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS lap_event ON laps(event, racer, ms); CREATE INDEX IF NOT EXISTS lap_sum ON laps(event, sum);`);
  const S = {}, sql = q => S[q] ||= db.prepare(q), all = (q, ...a) => sql(q).all(...a), one = (q, ...a) => sql(q).get(...a), run = (q, ...a) => sql(q).run(...a);
  const begun = new Map(); let boards = new Map();                          // begun: when each player last crossed the line, by the server's clock

  // ---------- limits: how often something may happen for one key in a span of time
  const count = new Map(), allow = (k, n, ms) => { const now = Date.now(), c = count.get(k); if (!c || now > c.until) { count.set(k, { n: 1, until: now + ms }); return true; } return ++c.n <= n; };
  setInterval(() => { const now = Date.now(); for (const [k, c] of count) if (now > c.until) count.delete(k); for (const [k, t] of begun) if (now - t > HOUR) begun.delete(k); }, 6e4).unref();

  // ---------- the event and its board
  const current = (now = Date.now()) => one('SELECT * FROM events WHERE start<=? AND stop>? ORDER BY start LIMIT 1', now, now) || one('SELECT * FROM events WHERE start>? ORDER BY start LIMIT 1', now) || one('SELECT * FROM events WHERE stop>? ORDER BY stop DESC LIMIT 1', now - SHOW);
  function board(e) {                                                       // the best lap of each player, fastest first
    let b = boards.get(e.id); if (!b) boards.set(e.id, b = all('SELECT * FROM (SELECT l.*, r.name, row_number() OVER (PARTITION BY l.racer ORDER BY l.ms, l.id) n FROM laps l JOIN racers r ON r.no=l.racer WHERE l.event=? AND l.gone=0 AND r.blocked=0) WHERE n=1 ORDER BY ms, id', e.id)); return b;
  }
  const who = id => ID.test(id || '') ? one('SELECT * FROM racers WHERE id=?', id) : undefined, row = l => ({ name: l.name, car: l.car, tuned: l.parts !== 'Standard', ms: l.ms });
  const mine = (e, r) => { const b = board(e), i = b.findIndex(l => l.racer === r.no); return { name: r.name, place: i + 1, ms: i < 0 ? 0 : b[i].ms }; };
  function state(id) {
    const now = Date.now(), e = current(now), r = who(id); if (!e) return { now, event: null }; const b = board(e);
    return { now, event: { id: e.id, title: e.title, start: e.start, stop: e.stop }, total: b.length, top: b.slice(0, TOP).map(l => ({ ...row(l), me: l.racer === r?.no })), me: r ? mine(e, r) : null };
  }

  // ---------- what players send. Each gives [status, answer, new cookie]
  function join(id, net, b) {
    const name = text(b?.name, 14); if (!name) return [400, { error: 'Type a name first.' }]; let r = who(id); if (!allow('name ' + net, 30, HOUR)) return [429, { error: 'Too many new players from your network. Try again in an hour.' }];
    if (one('SELECT no FROM racers WHERE lower(name)=lower(?) AND no<>?', name, r?.no || 0)) return [409, { error: 'Somebody already has that name. Choose another one.' }];
    if (r) { run('UPDATE racers SET name=? WHERE no=?', name, r.no); boards = new Map(); return [200, state(id)]; }
    const fresh = randomBytes(16).toString('hex'); run('INSERT INTO racers(id,name,at) VALUES(?,?,?)', fresh, name, Date.now()); return [200, state(fresh), fresh];
  }
  function begin(id, net) { const r = who(id); if (!r) return [401, { error: 'Join first' }]; if (!allow('line ' + r.no, 200, HOUR) || !allow('line ' + net, 2000, HOUR)) return [429, { error: 'Too many laps' }]; begun.set(r.no, Date.now()); return [200, { ok: 1 }]; }
  function lap(id, net, b) {
    const now = Date.now(), r = who(id); if (!r) return [401, { error: 'Join first' }]; if (!allow('lap ' + r.no, 100, HOUR) || !allow('lap ' + net, 1000, HOUR)) return [429, { error: 'Too many laps' }];
    const l = read(b), e = current(now); if (!l) return [400, { error: 'That is not a lap' }]; if (!e || now < e.start || now > e.stop) return [410, { error: 'No event is running' }];
    const t = begun.get(r.no); begun.delete(r.no); const flags = check(l, t === undefined ? null : now - t), sum = createHash('sha256').update(JSON.stringify(b.w)).digest('hex').slice(0, 24), old = one('SELECT racer FROM laps WHERE event=? AND sum=? LIMIT 1', e.id, sum); if (old) flags.push(old.racer === r.no ? 'The same recording was sent before' : `The same recording as player ${old.racer}`);
    const was = mine(e, r); run('INSERT INTO laps(event,racer,ms,car,parts,at,flags,sum) VALUES(?,?,?,?,?,?,?,?)', e.id, r.no, l.ms, l.k, partsOf(l.k, l.t), now, flags.join('\n'), sum);
    run('DELETE FROM laps WHERE event=? AND racer=? AND gone=0 AND id NOT IN (SELECT id FROM laps WHERE event=? AND racer=? AND gone=0 ORDER BY ms, id LIMIT 20)', e.id, r.no, e.id, r.no);     // twenty are enough to fall back to
    boards.delete(e.id); return [200, { ms: l.ms, better: !r.blocked && (!was.ms || l.ms < was.ms), total: board(e).length, me: mine(e, r) }];
  }
  const forget = id => { const r = who(id); if (!r) return 0; begun.delete(r.no); run('DELETE FROM laps WHERE racer=?', r.no); run('DELETE FROM racers WHERE no=?', r.no); boards = new Map(); return 1; };

  // ---------- /admin
  function admin(id) {
    const events = all('SELECT * FROM events ORDER BY start DESC LIMIT 50'), e = events.find(q => q.id === id) || current() || events[0], full = l => ({ id: l.id, racer: l.racer, name: l.name, ms: l.ms, car: l.car, parts: l.parts, at: l.at, flags: l.flags ? l.flags.split('\n') : [], blocked: l.blocked });
    return { now: Date.now(), events, event: e?.id || 0, laps: e ? board(e).slice(0, 300).map(full) : [], off: e ? all('SELECT l.*, r.name, r.blocked FROM laps l JOIN racers r ON r.no=l.racer WHERE l.event=? AND (l.gone=1 OR r.blocked=1) ORDER BY l.ms LIMIT 200', e.id).map(full) : [] };
  }
  function change(b) {
    const n = +b?.id || 0; boards = new Map();
    if (b?.do === 'event') {
      const title = text(b.title, 40) || 'Fastest lap in Paphos', start = Math.round(+b.start), days = +b.days, stop = start + Math.round(days * DAY); if (!(start > 0) || !(days >= 1 && days <= 31)) return [400, { error: 'Give a start and 1 to 31 days.' }];
      if (one('SELECT id FROM events WHERE start<? AND stop>? AND id<>?', stop, start, n)) return [409, { error: 'Another event runs at that time.' }]; if (n) run('UPDATE events SET title=?, start=?, stop=? WHERE id=?', title, start, stop, n); else run('INSERT INTO events(title,start,stop) VALUES(?,?,?)', title, start, stop);
    } else if (b?.do === 'end') run('UPDATE events SET stop=min(stop,?) WHERE id=? AND start<=?', Date.now(), n, Date.now());
    else if (b?.do === 'delete') { run('DELETE FROM laps WHERE event=?', n); run('DELETE FROM events WHERE id=?', n); }
    else if (b?.do === 'revoke') run('UPDATE laps SET gone=? WHERE id=?', b.on ? 1 : 0, n); else if (b?.do === 'block') run('UPDATE racers SET blocked=? WHERE no=?', b.on ? 1 : 0, n); else return [400, { error: 'Unknown' }];
    return [200, { ok: 1 }];
  }
  // players without a lap are forgotten after a month
  const tidy = () => run('DELETE FROM racers WHERE at<? AND blocked=0 AND no NOT IN (SELECT racer FROM laps)', Date.now() - 30 * DAY); tidy(); setInterval(() => { try { tidy(); } catch (e) { console.log('race tidy failed:', e.message); } }, HOUR).unref();
  return { state, join, begin, lap, forget, admin, change, close: () => db.close() };
}
