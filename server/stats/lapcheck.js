// Is this lap possible? check() looks at what a game sent about a lap and says in plain words what does not fit. It never refuses a lap: the reasons are shown to the owner in /admin.
// It uses the game's own files, so new cars and parts are known here by themselves: the line of the track, the numbers of every car and what each part does to them.
// The limits are generous on purpose. They catch edited times, edited cars and slowed-down games, not a program that drives a possible lap.
import { C, OUT, HALF, trace, locate } from '../src/track.js';
import { unpack, sample } from '../src/telemetry.js';
import { SECTORS } from '../src/achna.js';
import { SPECS } from '../src/physics.js';
import { PARTS, SLIDES, stock, unpackAll, specOf } from '../src/tune.js';
trace();
const G = 9.81, STEP = 4, hyp = Math.hypot, int = Number.isSafeInteger;
export const CARS = Object.keys(SPECS), LOW = 20e3, HIGH = 6e5;             // a lap has between 20 seconds and 10 minutes
const ASIDE = .3, FAST = 1.2, EARLY = 1500, SLOW = 8000;                   // metres past the edge; share of the possible speed: a test driver with 18 cars and 7 set-ups reached 1.17, because sliding cars get a push; and how far the server's clock may differ

// what came in, or null when it isn't a lap at all: { k: car, t: its parts, ms, s: three sectors in ms, w: places as [ms, cm, cm] each as the difference to the one before }
export function read(b) {
  if (!b || typeof b !== 'object' || !CARS.includes(b.k) || !int(b.ms) || b.ms < LOW || b.ms > HIGH || !Array.isArray(b.s) || b.s.length !== 3 || !b.s.every(int)) return null;
  if (!Array.isArray(b.w) || b.w.length % 3 || b.w.length < 30 || b.w.length > 9100 || !b.w.every(int)) return null;
  const way = []; let t = 0, x = 0, z = 0; for (let i = 0; i < b.w.length; i += 3) { t += b.w[i]; x += b.w[i + 1]; z += b.w[i + 2]; if (Math.abs(x) > 1e7 || Math.abs(z) > 1e7) return null; way.push([t / 1000, x / 100, z / 100]); }
  return { k: b.k, t: Array.isArray(b.t) ? b.t.slice(0, 40).map(v => int(v) ? v : -99) : [], ms: b.ms, s: b.s, way };
}

// the full trace that came with a lap, made safe: what to keep, whether it is whole, and what is odd about it. An older game sends only the path, and then the path is kept.
// The path is what gets checked, so the trace has to show the same drive
export function traceOf(r, lap) {
  const c = r && typeof r === 'object' ? r.c : null, T = unpack(c), end = lap.ms / 1000; if (!T) return { whole: 0, data: { w: lap.way }, odd: r === undefined ? '' : 'The trace for the replay can not be read' };
  const o = {}, far = lap.way.some(([t, x, z]) => { sample(T, t, o); return hyp(o.x - x, o.z - z) > 3; }), same = !far && T.t[0] < .5 && Math.abs(T.t[T.n - 1] - end) < .6;
  if (!same) return { whole: 0, data: { w: lap.way }, odd: 'The trace for the replay shows another drive' };
  return { whole: 1, data: { c, paint: /^#[0-9a-f]{6}$/i.test(r.paint) ? r.paint : '', hero: typeof r.hero === 'string' && /^[\w.]{1,260}$/.test(r.hero) ? r.hero : '' }, odd: '' };
}
// the track, for the map beside a replay
export const LINE = { half: +HALF.toFixed(2), p: C.S.filter((_, i) => i % 3 === 0).map(p => [+p.x.toFixed(1), +p.z.toFixed(1)]), gates: C.gates.map(g => [+g.x.toFixed(1), +g.z.toFixed(1), +g.tx.toFixed(3), +g.tz.toFixed(3)]) };

const torque = (T, r) => { let i = 1; while (i < T.length - 1 && r > T[i][0]) i++; const [a, p] = T[i - 1], [b, q] = T[i]; return p + (q - p) * Math.max(0, Math.min(1, (r - a) / (b - a))); };
// the most a car can do: push in m/s2 at a speed, grip in bends and grip when braking
function limits(c) {
  const push = v => { let F = 0; for (const g of c.gears) { const r = g * c.fin, rpm = v / c.R * 9.549 * r; if (rpm > c.red) continue; F = Math.max(F, (c.tc ? torque(c.tc, Math.max(rpm, c.red * .5)) : c.tq) * r / c.R * (c.eff || .88) / (1 + (c.rot || 0) * r * r)); } return Math.min(F / c.m, c.mu * G * 1.05) + (c.nos || 0) - c.drag * v * v / c.m; };
  return { push, side: c.mu * G * (c.lat || 1) * (c.bite || 1) * (1 + Math.max(c.pull || 0, c.tuck || 0, 0)) * 1.05, brake: v => c.mu * G * 1.05 + c.drag * v * v / c.m };
}
// how fast the car could have been at every point of the path that was driven, with a flying start
function possible(P, c) {
  const L = limits(c), n = P.length, V = P.map((p, i) => { const a = P[Math.max(0, i - 3)], b = P[Math.min(n - 1, i + 3)], h = Math.atan2(p[1] - a[1], p[0] - a[0]), g = Math.atan2(b[1] - p[1], b[0] - p[0]), l = (hyp(p[0] - a[0], p[1] - a[1]) + hyp(b[0] - p[0], b[1] - p[1])) / 2, k = i > 2 && i < n - 3 ? Math.abs(Math.atan2(Math.sin(g - h), Math.cos(g - h))) / l : 0; return Math.min(110, Math.sqrt(L.side / Math.max(k, 1e-4))); });
  for (let i = 1; i < n; i++) V[i] = Math.min(V[i], Math.sqrt(Math.max(1, V[i - 1] ** 2 + 2 * STEP * L.push(V[i - 1])))); for (let i = n - 2; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[i + 1] ** 2 + 2 * STEP * L.brake(V[i + 1]))); return V;
}

// what is wrong with a car: parts or settings that the game doesn't have
export function carOf(k, t) {
  const fits = JSON.stringify(unpackAll(t)) === JSON.stringify(Object.fromEntries(Object.keys(stock()).map((q, i) => [q, t[i]]))) && t.length === Object.keys(stock()).length, tune = fits ? unpackAll(t) : stock(), tuned = [...PARTS, ...SLIDES].some(q => tune[q.id]);
  if (!fits) return { spec: SPECS[k], tuned: true, odd: 'Upgrades that the game does not have' }; if (tuned && !SPECS[k].tc) return { spec: SPECS[k], tuned, odd: 'Upgrades on a car that can not be tuned' }; return { spec: SPECS[k].tc ? specOf(k, tune) : SPECS[k], tuned, tune };
}
export const partsOf = (k, t) => { const c = carOf(k, t); return c.odd ? 'not possible' : [...PARTS.filter(q => c.tune[q.id]).map(q => q.items[c.tune[q.id]][0]), ...SLIDES.filter(q => c.tune[q.id]).map(q => `${q.name} ${c.tune[q.id] > 0 ? '+' : ''}${c.tune[q.id]}`)].join(', ') || 'Standard'; };

// lap: from read(). gone: ms since the server heard that the lap began, or null
export function check(lap, gone) {
  const no = [], { way, ms, s } = lap, T = ms / 1000, sec = v => `${(v / 1000).toFixed(1)} s`, car = carOf(lap.k, lap.t); if (car.odd) no.push(car.odd);
  if (gone === null) no.push('The game did not say when the lap began'); else if (gone < ms - EARLY) no.push(`Only ${sec(gone)} went by on the server for this lap`); else if (gone > ms + Math.max(SLOW, ms * .1)) no.push(`${sec(gone)} went by on the server: the game was paused or ran slowly`);
  if (Math.abs(s[0] + s[1] + s[2] - ms) > 5 || s.some(v => v < 2000)) no.push('The sectors do not add up to the lap time');
  // the path: on the track, all the way round, without jumps, and in the time that was sent
  let off = 0, jump = 0, holes = 0, at = null, sum = 0; const cross = [], S = [];
  way.forEach(([t, x, z], i) => { const q = locate(x, z, at?.i); if (q.d > OUT + ASIDE) off++; if (!i) { sum = q.s > C.len / 2 ? q.s - C.len : q.s; at = q; S.push(sum); return; } const [t0, x0, z0] = way[i - 1], d = hyp(x - x0, z - z0); let ds = q.s - at.s; ds -= Math.round(ds / C.len) * C.len; if (!(t > t0) || t - t0 > 1) holes++; if (d > 130 * Math.max(.02, t - t0) || Math.abs(ds) > d * 2.6 + 4) jump++;
    for (const f of SECTORS) if (sum < f * C.len && sum + ds >= f * C.len) cross.push((t0 + (t - t0) * (f * C.len - sum) / (ds || 1)) * 1000); sum += ds; at = q; S.push(sum); });
  if (off) no.push('Left the track'); const last = way[way.length - 1]; if (holes || way[0][0] > .5 || Math.abs(last[0] - T) > .6) no.push('The recording does not match the lap time'); if (jump || Math.abs(S[0]) > 40 || sum < C.len - 70 || sum > C.len + 5) no.push('Did not drive the whole lap');
  else if (cross.length !== 2 || Math.abs(cross[0] - s[0]) > 400 || Math.abs(cross[1] - s[0] - s[1]) > 400) no.push('The sector times do not match the recording');
  // the speed: the same path at evenly spaced points, against what this car can do there
  if (!jump && !holes) {
    const P = []; let want = 0, run = 0; for (let i = 1; i < way.length; i++) { const [t0, x0, z0] = way[i - 1], [t, x, z] = way[i], d = hyp(x - x0, z - z0); while (want <= run + d && d > 0) { const u = (want - run) / d; P.push([x0 + (x - x0) * u, z0 + (z - z0) * u, t0 + (t - t0) * u]); want += STEP; } run += d; }
    if (P.length > 20) { const V = possible(P, car.spec); let most = 0, need = 0; for (let i = 4; i < P.length - 4; i++) { need += STEP / V[i]; most = Math.max(most, 8 * STEP / (P[i + 4][2] - P[i - 4][2]) / (V.slice(i - 4, i + 5).reduce((a, v) => a + v, 0) / 9)); } const took = P[P.length - 5][2] - P[4][2]; check.last = { most, share: need / took }; if (most > FAST || need > took) no.push(`Faster than this car can go: ${Math.round(Math.max(most, need / took) * 100)}% of its limit`); }
  } return no;
}
