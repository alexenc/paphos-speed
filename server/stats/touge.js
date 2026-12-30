// The touge event: its own page (../touge.js), one car for everybody, three official tries a day for each player and road, practice without limit and without this service.
// A try is used up when it starts, so closing the page doesn't give it back. The days are those of Cyprus. The players are those of the event at Achna (race.js), with the same names, in the same file.
// check() refuses what can't be a drive down this road: the way that came with it has to go all along the road, in the time that went by here. It doesn't catch a program that drives a possible run.
import { gzipSync } from 'node:zlib';
import { lay, near, road, room } from '../src/tougeroad.js'; import platres from '../src/touge-platres.json' with { type: 'json' };
export const TRIES = 3, WAYMAX = 65536; const HOUR = 36e5, TOP = 10, ROADS = { platres }, LEAST = { platres: 62e3 };       // LEAST: nobody is that fast. A careful computer driver takes 97 s, a daring one 81 s
const dayf = new Intl.DateTimeFormat('sv-SE', { timeZone: process.env.RACE_ZONE || 'Europe/Nicosia' }), dayOf = t => dayf.format(t), int = Number.isSafeInteger;
let laid = ''; const road_ = id => { if (laid !== id) { lay(ROADS[id]); laid = id; } return road; };

// what is wrong with a run, or '' : { ms, s: the times at the two gates, w: places as ms, cm, cm }. gone: ms since it started, by the server's clock
export function check(id, b, gone) {
  if (!b || !int(b.ms) || !Array.isArray(b.s) || b.s.length !== 2 || !b.s.every(int) || !Array.isArray(b.w) || b.w.length % 3 || b.w.length < 60 || b.w.length > 12000 || !b.w.every(int)) return 'That is not a run';
  if (b.ms > 6e5) return 'That took too long'; if (b.ms < LEAST[id] || gone < b.ms - 1500) return 'That time isn’t possible'; const R = road_(id), P = [], W = b.w, no = 'The way doesn’t fit the road';
  for (let i = 0; i < W.length; i += 3) {
    const t = W[i] / 1000, x = W[i + 1] / 100, z = W[i + 2] / 100, p = P.at(-1); if (Math.abs(x) > 1e5 || Math.abs(z) > 1e5) return no; const q = near(x, z, 24); if (!q || Math.abs(q.d) > room(q.s) + .5) return no;
    if (p) { const dt = t - p.t; if (!(dt > .05 && dt < 1.2)) return no; if (Math.hypot(x - p.x, z - p.z) > dt * 62 + 1 || q.s - p.s > dt * 75 + 3) return no; } P.push({ t, x, z, s: q.s });
  }
  const T = b.ms / 1000, when = s => { for (let i = 1; i < P.length; i++) if (P[i].s >= s) { const a = P[i - 1], c = P[i], k = (s - a.s) / (c.s - a.s || 1); return a.t + (c.t - a.t) * Math.max(0, Math.min(1, k)); } return null; };
  if (P[0].t > .6 || P[0].s > R.start + 12 || P.at(-1).s < R.finish - 40 || Math.abs(P.at(-1).t - T) > 1) return no; for (let i = 0; i < 2; i++) { const t = when(R.splits[i]); if (t === null || Math.abs(t - b.s[i] / 1000) > .6) return no; }
  for (const h of R.hair) { const a = when(h - 15), c = when(h + 15); if (a === null || c === null || c - a < 30 / HAIR) return 'That time isn’t possible'; } return '';
}
const HAIR = 19;                                                            // m/s, the most through 30 m around a hairpin. The daring computer driver does 14

export function makeTouge(race) {
  const { db, person, allow } = race;                                   // the table is made in race.js. ms: 0 while it is being driven, -1 given up or refused
  const S = {}, sql = q => S[q] ||= db.prepare(q), all = (q, ...a) => sql(q).all(...a), one = (q, ...a) => sql(q).get(...a), run = (q, ...a) => sql(q).run(...a), known = id => typeof id === 'string' && Object.hasOwn(ROADS, id);
  const used = (id, no) => one('SELECT count(*) n FROM touge WHERE road=? AND racer=? AND day=?', id, no, dayOf(Date.now())).n, BEST = 'SELECT t.racer, min(t.ms) ms, min(t.id) id, r.name FROM touge t JOIN racers r ON r.no=t.racer WHERE t.road=? AND t.ms>0 AND r.blocked=0 GROUP BY t.racer';
  const boards = new Map(), board = id => { const o = boards.get(id); if (o && Date.now() - o.at < 3000) return o.L; const L = all(`${BEST} ORDER BY ms, id`, id); boards.set(id, { at: Date.now(), L }); return L; };      // made anew after a run, and every three seconds for names and blocked players
  function state(racer, id) {
    if (!known(id)) return [404, { error: 'No such road' }]; const r = person(racer), L = board(id), i = r ? L.findIndex(l => l.racer === r.no) : -1;
    return [200, { name: r?.name || null, left: r ? Math.max(0, TRIES - used(id, r.no)) : TRIES, tries: TRIES, total: L.length, top: L.slice(0, TOP).map((l, k) => ({ place: k + 1, name: l.name, ms: l.ms, me: l.racer === r?.no })), me: i < 0 ? null : { place: i + 1, ms: L[i].ms } }];
  }
  function start(racer, net, b) {
    const r = person(racer); if (!r) return [401, { error: 'Type your name first.' }]; if (!known(b?.road)) return [404, { error: 'No such road' }]; if (!allow('touge ' + net, 300, HOUR)) return [429, { error: 'Too many runs from your network. Try again in an hour.' }];
    const n = used(b.road, r.no); if (n >= TRIES) return [409, { error: 'No tries left today. There are three new ones tomorrow.', left: 0 }]; const now = Date.now();
    return [200, { run: Number(run('INSERT INTO touge(road,racer,day,at,ms) VALUES(?,?,?,?,0)', b.road, r.no, dayOf(now), now).lastInsertRowid), left: TRIES - n - 1 }];
  }
  const mine = (racer, b) => { const r = person(racer); return r && int(b?.run) ? one('SELECT * FROM touge WHERE id=? AND racer=?', b.run, r.no) : undefined; };
  function finish(racer, b, now = Date.now()) {
    const t = mine(racer, b); if (!t) return [404, { error: 'This run is not known.' }]; if (t.ms > 0 && t.ms === b.ms) return [200, { ...state(racer, t.road)[1], better: false }];      // the answer got lost and the game sends it again
    if (t.ms || now - t.at > HOUR) return [409, { error: 'This run is over.' }]; const bad = check(t.road, b, now - t.at); if (bad) { run('UPDATE touge SET ms=-1 WHERE id=?', t.id); return [422, { error: bad }]; }
    const old = one('SELECT min(ms) ms FROM touge WHERE road=? AND racer=? AND ms>0', t.road, t.racer).ms; run('UPDATE touge SET ms=?, way=? WHERE id=?', b.ms, gzipSync(JSON.stringify(b.w)), t.id); boards.delete(t.road); return [200, { ...state(racer, t.road)[1], better: !old || b.ms < old }];
  }
  const drop = (racer, b) => { const t = mine(racer, b); if (t && !t.ms) run('UPDATE touge SET ms=-1 WHERE id=?', t.id); return [200, { ok: 1 }]; };
  return { state, start, finish, drop };
}
