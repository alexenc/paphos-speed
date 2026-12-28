// The line of the circuit: a sample every STEP metres, and where on it a car is. No drawing here: the server checks the laps of an event with the same file (server/stats/lapcheck.js).
import { NAME, SITE, WIDTH, LINE, SECTORS } from './achna.js';

const STEP = 2, hyp = Math.hypot, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const HALF = WIDTH / 2, OUT = HALF + 1.1;                           // OUT: from here on all four wheels are off the track
export const C = { name: NAME, S: [], len: 0, gates: [] };                  // S: a sample every STEP metres: place, direction, bend (positive turns right)

export function trace() {
  if (C.S.length) return; const n = LINE.length, c = Math.cos(SITE.turn), s = Math.sin(SITE.turn), P = LINE.map(([x, z]) => [SITE.x + x * c - z * s, SITE.z + x * s + z * c]), fine = [];
  // a smooth closed curve through the points (centripetal Catmull-Rom, which makes no loops)
  for (let i = 0; i < n; i++) { const p = [-1, 0, 1, 2].map(k => P[(i + k + n) % n]), t = [0]; for (let k = 1; k < 4; k++) t.push(t[k - 1] + Math.sqrt(hyp(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]))); const mix = (a, b, ta, tb, u) => [0, 1].map(j => (a[j] * (tb - u) + b[j] * (u - ta)) / (tb - ta)), m = Math.ceil(hyp(p[2][0] - p[1][0], p[2][1] - p[1][1]) * 2); for (let k = 0; k < m; k++) { const u = t[1] + (t[2] - t[1]) * k / m, A = mix(p[0], p[1], t[0], t[1], u), B = mix(p[1], p[2], t[1], t[2], u), D = mix(p[2], p[3], t[2], t[3], u); fine.push(mix(mix(A, B, t[0], t[2], u), mix(B, D, t[1], t[3], u), t[1], t[2], u)); } }
  fine.push(fine[0]); const cum = [0]; for (let i = 1; i < fine.length; i++) cum.push(cum[i - 1] + hyp(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1])); C.len = cum[cum.length - 1]; const N = Math.round(C.len / STEP); C.step = C.len / N;
  for (let i = 0, j = 1; i < N; i++) { const d = i * C.step; while (cum[j] < d) j++; const u = (d - cum[j - 1]) / (cum[j] - cum[j - 1] || 1); C.S.push({ x: fine[j - 1][0] + (fine[j][0] - fine[j - 1][0]) * u, z: fine[j - 1][1] + (fine[j][1] - fine[j - 1][1]) * u, s: d }); }
  const q = i => C.S[(i + N) % N]; C.S.forEach((p, i) => { const a = q(i - 1), b = q(i + 1), l = hyp(b.x - a.x, b.z - a.z); p.tx = (b.x - a.x) / l; p.tz = (b.z - a.z) / l; }); C.S.forEach((p, i) => { const a = q(i - 3), b = q(i + 3); p.k = wrap(Math.atan2(b.tz, b.tx) - Math.atan2(a.tz, a.tx)) / (6 * C.step); });
  C.gates = [0, ...SECTORS].map(f => ({ s: f * C.len, ...q(Math.round(f * N)) })); C.at = i => q(i); C.near = near; C.box = [Math.min(...C.S.map(p => p.x)), Math.min(...C.S.map(p => p.z)), Math.max(...C.S.map(p => p.x)), Math.max(...C.S.map(p => p.z))];
}
// the closest sample; from: where the last search ended, or nothing to look at the whole lap
export function locate(x, z, from) {
  const N = C.S.length; let b = 0, bd = 1e9; const see = i => { const p = C.S[(i + N) % N], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; b = (i + N) % N; } };
  if (from === undefined) for (let i = 0; i < N; i++) see(i); else { for (let i = from - 20; i <= from + 40; i++) see(i); if (bd > 900) return locate(x, z); }
  const p = C.S[b], along = (x - p.x) * p.tx + (z - p.z) * p.tz; return { i: b, s: (p.s + along + C.len) % C.len, o: (z - p.z) * p.tx - (x - p.x) * p.tz, d: Math.sqrt(bd) };   // o: metres to the right of the middle
}
export const near = (x, z, m = 60) => C.S.length > 0 && x > C.box[0] - m && x < C.box[2] + m && z > C.box[1] - m && z < C.box[3] + m;
