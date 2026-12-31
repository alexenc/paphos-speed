// the touge event: a computer driver goes down the road with the game's own physics, three tries a day, what is refused, the board, and the page at /touge. node test/touge.mjs (after npm run build)
import { spawn } from 'node:child_process'; import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { build } from 'esbuild';
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'touge-')), A = 8393, B = 8394, wait = ms => new Promise(r => setTimeout(r, ms)); let bad = 0; const ok = (n, v, x = '') => { console.log(v ? 'ok  ' : 'FAIL', n, x); if (!v) bad++; };
const hill = { name: 'hill', setup(b) { b.onResolve({ filter: /^\.\/(world|garage)\.js$/ }, a => a.path.includes('world') ? { path: path.resolve('src/tougeroad.js') } : { path: 'garage', namespace: 'bare' }); b.onLoad({ filter: /.*/, namespace: 'bare' }, () => ({ contents: 'export const RIDES = {};' })); } }, file = path.join(DATA, 'driver.mjs');
await build({ stdin: { contents: "export * as R from './src/tougeroad.js'; export * from './src/physics.js'; export { SPEC, CARS } from './src/tougecar.js'; export { check } from './stats/touge.js'; export { default as D } from './src/touge-platres.json';", resolveDir: '.' }, bundle: true, platform: 'node', format: 'esm', outfile: file, plugins: [hill], logLevel: 'error' });
const { R, D, newState, SPEC, CARS, step, surface, check } = await import(file), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), { road } = R; R.lay(D);

// daring: m/s2 in the bends that the driver aims for
export function drive(daring) {
  const q = R.pt(road.start, -1.6), s = Object.assign(newState('sti', q.x, q.z, q.th), { spec: SPEC }), inp = { steer: 0, gas: 0, brake: 0, hand: 0, nos: 0 }, dt = 1 / 120, w = [], S = []; let t = 0, at = 0, hits = 0, was = 0;
  for (let i = 0; t < 300; i++) {
    const n = R.near(s.x, s.z); while (S.length < 2 && n.s >= road.splits[S.length]) S.push(Math.round(t * 1000)); if (n.s >= road.finish) break;
    const p = R.pt(n.s + 5 + s.speed * .45), e = Math.atan2(s.x - p.x, s.z - p.z) - s.th; inp.steer += clamp(clamp(Math.atan2(Math.sin(e), Math.cos(e)) * 3.2, -1, 1) - inp.steer, -.035, .035); let v = 99; for (let d = 0; d < 70; d += 4) v = Math.min(v, Math.sqrt(daring / Math.max(.004, Math.abs(R.bend(n.s + d, 8))) + 12 * d));
    inp.gas = s.speed < v - .5 ? 1 : 0; inp.brake = s.speed > v + 1 ? 1 : 0; if (i % 2 === 0) surface(s); step(s, inp, dt); t += dt; if ((at -= dt) <= 0) { at += .25; w.push(Math.round(t * 1000), Math.round(s.x * 100), Math.round(s.z * 100)); } if (s.hit > .3 && was <= .3) hits++; was = s.hit;
  }
  return { ms: Math.round(t * 1000), s: S, w, hits };
}
// the handbrake and then gas has to bring the car round a hairpin: 17 m before it a pull of .4 s, then full gas. True if it touches nothing
const slide = (h, v, kind = 'sti') => {
  const q = R.pt(h - 38, 0), s = Object.assign(newState(kind, q.x, q.z, q.th), { spec: CARS[kind].spec, wx: q.tx * v, wz: q.tz * v, speed: v, vx: v, gear: 1, rpm: 4500 }), inp = { steer: 0, gas: .4, brake: 0, hand: 0 }; let pull = 0;
  for (let i = 0; i < 960; i++) {
    const n = R.near(s.x, s.z); if (n.s > h + 30) return true; const p = R.pt(n.s + 4 + s.speed * .4, 0), e = Math.atan2(s.x - p.x, s.z - p.z) - Math.atan2(-s.wx, -s.wz); inp.steer += clamp(clamp(Math.atan2(Math.sin(e), Math.cos(e)) * 3, -1, 1) - inp.steer, -.035, .035);
    if (n.s > h - 17) pull++; inp.hand = pull && pull < 48 ? 1 : 0; inp.gas = pull ? 1 - inp.hand : .4; surface(s); step(s, inp, 1 / 120); if (s.hit > .3) return false;
  } return false;
};
ok('handbrake and gas curl round every hairpin at 40 km/h', road.hair.every(h => slide(h, 11) && slide(h, 11, 'mx5')));
const runs = [7, 9, 10, 11].map(drive), [slow, , , fast] = runs, look = (b, gone = b.ms + 3400) => check('platres', b, gone);
{ const wall = drive(1e9); ok('full gas along the rail is slower than driving', wall.ms > fast.ms, `${(wall.ms / 1000).toFixed(1)} s, ${wall.hits} hits, against ${(fast.ms / 1000).toFixed(1)} s`); }
ok('every honest run is accepted', runs.every(r => !look(r) && r.hits < 2), runs.map(r => (r.ms / 1000).toFixed(1)).join(' ') + ' ' + runs.map(r => [look(r), r.hits]));
const no = (n, b, re, gone) => { const f = look(b, gone); ok(n, re.test(f), f || 'accepted'); }, quick = k => ({ ms: Math.round(fast.ms * k), s: fast.s.map(v => Math.round(v * k)), w: fast.w.map((v, i) => i % 3 ? v : Math.round(v * k)) });
no('faster than the clock here', fast, /possible/, fast.ms - 3000); no('only the time edited', { ...fast, ms: fast.ms - 9000 }, /road/); no('a whole run played faster', quick(.65), /possible/); { const h = road.hair[1], w = []; let cut = 0, p = null; for (let i = 0; i < fast.w.length; i += 3) { const s = R.near(fast.w[i + 1] / 100, fast.w[i + 2] / 100).s; if (p !== null && Math.abs(s - h) < 24) cut += (fast.w[i] - p) * .5; p = fast.w[i]; w.push(Math.round(p - cut), fast.w[i + 1], fast.w[i + 2]); } no('one hairpin too fast', { ms: Math.round(fast.ms - cut), s: fast.s.map(v => Math.round(v - cut)), w }, /possible/); }
no('half the road left out', { ...fast, w: fast.w.filter((_, i) => i < 300 || i >= 600) }, /road/); no('beside the road', { ...fast, w: fast.w.map((v, i) => i > 300 && i < 330 && i % 3 === 1 ? v + 900 : v) }, /road/); no('stopped before the line', { ...fast, w: fast.w.slice(0, -60) }, /road/); for (const [n, b] of [['nothing', null], ['no way', { ...fast, w: [] }], ['text', { ...fast, ms: '80000' }], ['broken numbers', { ...fast, w: fast.w.map(() => 1e300) }]]) no(n, b, /not a run/, 1e6);

// ---------- the server
const kid = (f, o) => spawn(process.execPath, [f], { env: { ...process.env, NODE_NO_WARNINGS: 1, ...o }, stdio: ['ignore', 'ignore', 'inherit'] }), kids = [kid('dist/stats/stats.mjs', { PORT: A, DATA, STATIC: 'dist/stats/admin' }), kid('dist/relay.cjs', { PORT: B, WEB: 'dist/web' })];
const ask = (p, b, c = '', port = A) => new Promise((yes, not) => { const q = http.request({ host: '127.0.0.1', port, path: p, method: b ? 'POST' : 'GET', headers: { host: 'x.test', origin: 'https://x.test', 'x-forwarded-for': '10.1.2.3', cookie: c } }, r => { let s = ''; r.on('data', d => s += d); r.on('end', () => { let j = null; try { j = JSON.parse(s); } catch { } yes({ code: r.statusCode, j, s, h: r.headers, c: (r.headers['set-cookie'] || []).map(v => v.split(';')[0]).join('; ') }); }); }); q.on('error', not); q.end(b ? JSON.stringify(b) : undefined); });
process.once('exit', () => { for (const k of kids) k.kill(); });
try {
  for (let i = 0; i < 50; i++) { try { await ask('/health'); await ask('/health', null, '', B); break; } catch { await wait(100); } }
  { const r = await ask('/touge', null, '', B); ok('the page at /touge', r.code === 200 && /touge-[0-9a-f]{10}\.js/.test(r.s) && r.h['cache-control'] === 'no-cache', r.h['content-type']); ok('/touge/ leads there', (await ask('/touge/', null, '', B)).h.location === '/touge'); for (const f of r.s.match(/(?:src|href)="\.\/[^"]+"|"touge[\w-]+\.(?:js|css|json)"/g) || []) { const u = '/' + /"(?:\.\/)?([^"]*)"/.exec(f)[1]; ok('there is ' + u, (await ask(u, null, '', B)).code === 200); } }
  let r = await ask('/stats/touge?road=platres'); ok('an empty board, three tries', r.code === 200 && r.j.left === 3 && !r.j.top.length && !r.j.name); ok('another road is not known', (await ask('/stats/touge?road=__proto__')).code === 404); ok('no start without a name', (await ask('/stats/touge/start', { road: 'platres' })).code === 401);
  r = await ask('/stats/touge/join', { name: 'Anna', road: 'platres' }); const a = r.c; ok('a name', r.code === 200 && r.j.name === 'Anna' && !!a); ok('the name is taken', (await ask('/stats/touge/join', { name: 'ANNA', road: 'platres' })).code === 409); const b = (await ask('/stats/touge/join', { name: 'Bill', road: 'platres' })).c;
  r = await ask('/stats/touge/start', { road: 'platres' }, a); ok('the first try', r.code === 200 && r.j.left === 2); const id = r.j.run; r = await ask('/stats/touge/finish', { run: id, ...fast }, a); ok('a run sent at once is refused', r.code === 422, r.j.error); ok('and it stays used up', (await ask('/stats/touge?road=platres', null, a)).j.left === 2);
  // the clock of the tries is put back, so that nobody has to wait for a minute and a half
  const { DatabaseSync } = await import('node:sqlite'), db = new DatabaseSync(path.join(DATA, 'race.db')), older = n => db.prepare('UPDATE touge SET at=at-? WHERE id=?').run(12e4, n);
  const go = async (c, f) => { const s = await ask('/stats/touge/start', { road: 'platres' }, c); older(s.j.run); return ask('/stats/touge/finish', { run: s.j.run, ms: f.ms, s: f.s, w: f.w }, c); };
  r = await go(a, slow); ok('an honest run counts', r.code === 200 && r.j.better && r.j.me.place === 1 && r.j.me.ms === slow.ms && r.j.left === 1, JSON.stringify(r.j.top)); r = await go(b, fast); ok('a faster player comes first', r.j.top[0].name === 'Bill' && r.j.top[1].name === 'Anna' && r.j.total === 2);
  const last = db.prepare('SELECT max(id) n FROM touge').get().n; r = await ask('/stats/touge/finish', { run: last, ms: fast.ms, s: fast.s, w: fast.w }, b); ok('sent twice, counted once', r.code === 200 && r.j.total === 2); ok('somebody else\'s run', (await ask('/stats/touge/finish', { run: last, ms: fast.ms }, a)).code === 404);
  r = await go(a, runs[1]); ok('the third try is the last', r.j.left === 0 && r.j.me.ms === runs[1].ms); r = await ask('/stats/touge/start', { road: 'platres' }, a); ok('no fourth one', r.code === 409, r.j.error); db.prepare("UPDATE touge SET day='2020-01-01' WHERE racer=(SELECT no FROM racers WHERE name='Anna')").run(); r = await ask('/stats/touge?road=platres', null, a); ok('three new ones the next day, the time stays', r.j.left === 3 && r.j.me.place === 2);
  r = await ask('/stats/touge/start', { road: 'platres' }, b); await ask('/stats/touge/drop', { run: r.j.run }, b); r = await ask('/stats/touge?road=platres', null, b); ok('giving up uses the try', r.j.left === 1); db.close();
} finally { for (const k of kids) k.kill(); await wait(200); fs.rmSync(DATA, { recursive: true, force: true }); }
console.log(bad ? `${bad} failed` : 'all good'); process.exit(bad ? 1 : 0);
