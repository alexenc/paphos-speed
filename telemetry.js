// The full trace of a lap: what the car and the driver did, about twenty times a second. circuit.js records it, event.js sends it, the server keeps it (server/stats/race.js), and /admin and replay.js play it.
// One list for each column, as whole numbers, each as the difference to the one before: that packs well. No drawing and nothing of the browser here, because the server reads traces with the same file.
export const EVERY = .05, MOST = 4000;                                     // seconds between two samples; the most samples of one lap. A longer lap gets half as many a second
// a column: its name, and what a value is multiplied by before it is rounded. New ones go at the end, so that old laps can still be read
export const COLS = [['t', 1000], ['x', 100], ['z', 100], ['th', 1000], ['wx', 100], ['wz', 100], ['steer', 1000], ['gas', 100], ['brake', 100], ['bits', 1], ['gear', 1], ['rpm', .1], ['boost', 100], ['skid', 100], ['slip', 100], ['spinF', 100], ['spinR', 100], ['nos', 100]];
export const HAND = 1, ROAD = 2, SHIFT = 4, LIMIT = 8;                      // bits. gear: -1 is reverse, 0 the first
const N = COLS.length, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), num = v => Number.isFinite(v) ? v : 0;

// add() after every step of the car: the time of the lap, the state of the car (physics.js) and what the driver does
export function recorder() {
  let next = 0, every = EVERY; const L = [];
  return {
    list: L, add(t, s, inp) {
      if (t < next) return; next = t > next + every ? t + every : next + every;
      L.push([t, s.x, s.z, s.th, s.wx, s.wz, s.steer, inp.gas, inp.brake, (inp.hand ? HAND : 0) | (s.onRoad ? ROAD : 0) | (s.shift > 0 ? SHIFT : 0) | (s.lim ? LIMIT : 0), s.back ? -1 : s.gear, s.rpm, s.boost, s.skid, s.slip, s.spinF, s.spinR, s.nosOn]);
      if (L.length > MOST) { every *= 2; for (let i = 0; i < L.length; i++) if (i % 2 === 0) L[i / 2] = L[i]; L.length = Math.ceil(L.length / 2); }
    }
  };
}
export const pack = L => COLS.map(([, k], c) => { let was = 0; return L.map(r => { const v = Math.round(num(r[c]) * k), d = v - was; was = v; return d; }); });
// back to one list of real values for each column, { n, t, x, ... }, or null when it is no trace
export function unpack(c) {
  if (!Array.isArray(c) || c.length < N || c.length > N + 20 || !Array.isArray(c[0])) return null; const n = c[0].length, T = { n }; if (n < 10 || n > MOST + 1) return null;
  for (let i = 0; i < N; i++) { const q = c[i], o = new Array(n); if (!Array.isArray(q) || q.length !== n) return null; let v = 0; for (let j = 0; j < n; j++) { if (!Number.isSafeInteger(q[j])) return null; v += q[j]; if (Math.abs(v) > 1e7) return null; o[j] = v / COLS[i][1]; } T[COLS[i][0]] = o; }
  for (let j = 1; j < n; j++) if (!(T.t[j] > T.t[j - 1])) return null; return T;
}
// a lap of which only the path is known, [t, x, z] five times a second: direction and speed come from the path, the rest stays empty
export function fromWay(way) {
  const n = way.length, T = { n, rough: true }; for (const [k] of COLS) T[k] = new Array(n).fill(0); let th = 0;
  way.forEach(([t, x, z], i) => { const a = way[Math.max(0, i - 1)], b = way[Math.min(n - 1, i + 1)], d = Math.max(.001, b[0] - a[0]), wx = (b[1] - a[1]) / d, wz = (b[2] - a[2]) / d, h = Math.hypot(wx, wz) > .5 ? Math.atan2(-wx, -wz) : th; th += Math.atan2(Math.sin(h - th), Math.cos(h - th)); T.t[i] = t; T.x[i] = x; T.z[i] = z; T.th[i] = th; T.wx[i] = wx; T.wz[i] = wz; T.bits[i] = ROAD; }); return T;
}
// everything at one moment. The path between two samples is the curve that has the right speed at both ends
export function sample(T, t, o = {}) {
  let a = 0, b = T.n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (T.t[m] <= t) a = m; else b = m; } const h = T.t[b] - T.t[a], u = clamp((t - T.t[a]) / h, 0, 1), v = 1 - u, past = clamp(t - T.t[b], 0, .5) + clamp(t - T.t[a], -.5, 0);
  for (const [k] of COLS) o[k] = T[k][a] * v + T[k][b] * u; const near = u < .5 ? a : b; o.t = t; o.bits = T.bits[near]; o.gear = T.gear[near];
  for (const [p, w] of [['x', 'wx'], ['z', 'wz']]) o[p] = (1 + 2 * u) * v * v * T[p][a] + u * v * v * h * T[w][a] + u * u * (3 - 2 * u) * T[p][b] - u * u * v * h * T[w][b] + past * o[w];
  o.r = (T.th[b] - T.th[a]) / h; o.speed = Math.hypot(o.wx, o.wz); return o;
}
