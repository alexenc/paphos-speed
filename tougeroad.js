// The road of the touge event and the hill it lies on, as plain numbers: no three.js and nothing of the page, so the server can use it too.
// On /touge it stands in for world.js (an import map in touge.html, a plugin in server/build.mjs): physics.js, drift.js and antilag.js ask the same questions here as in Paphos.
// s: metres along the road from the top, d: metres from its middle, to the right on the way down.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), CELL = 8;
export const HW = 3.5, KERB = .13, WALK = 2.1;                             // half the width of the road, the kerb of the village and the width of its pavement
export const W = { up: () => 0, inMap: () => true, rivals: [], phone: false };
export const isLand = () => true, level = () => 0;
let D = null, X, Z, Y, TX, TZ, N = 0, grid, vill = [0, 0];
export const road = { len: 0, start: 24, finish: 0, splits: [], hair: [], village: [0, 0] };

// smooth noise, the same on every computer
const hash = (a, b) => { let h = Math.imul(a, 374761393) + Math.imul(b, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z); let u = x - i, v = z - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };

export function lay(d) {                                                   // from the points every 5 m to one every metre
  D = d; const n = d.p.length, cr = (a, b, c, e, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - e) * t * t + (3 * b - a - 3 * c + e) * t ** 3), at = (i, f) => f(clamp(i, 0, n - 1)), xs = [], zs = [], ys = [], S = [0], F = 20;
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < F; k++) { const t = k / F; for (const [L, f] of [[xs, q => d.p[q][0]], [zs, q => d.p[q][1]], [ys, q => d.h[q]]]) L.push(cr(at(i - 1, f), at(i, f), at(i + 1, f), at(i + 2, f), t)); }
  const five = [0]; for (let i = 1; i < xs.length; i++) { S.push(S[i - 1] + Math.hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1])); if (i % F === 0) five.push(S[i]); } five.push(S.at(-1));
  N = Math.floor(S.at(-1)) + 1; [X, Z, Y, TX, TZ] = Array.from({ length: 5 }, () => new Float64Array(N)); for (let i = 0, k = 0; i < N; i++) { while (k < S.length - 2 && S[k + 1] < i) k++; const t = clamp((i - S[k]) / (S[k + 1] - S[k]), 0, 1); X[i] = xs[k] + (xs[k + 1] - xs[k]) * t; Z[i] = zs[k] + (zs[k + 1] - zs[k]) * t; Y[i] = ys[k] + (ys[k + 1] - ys[k]) * t; }
  for (let i = 0; i < N; i++) { const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1), l = Math.hypot(X[b] - X[a], Z[b] - Z[a]); TX[i] = (X[b] - X[a]) / l; TZ[i] = (Z[b] - Z[a]) / l; }
  grid = new Map(); for (let i = 0; i < N; i++) { const k = Math.floor(X[i] / CELL) * 4096 + Math.floor(Z[i] / CELL); let c = grid.get(k); if (!c) grid.set(k, c = []); c.push(i); }
  vill = d.village.map(i => five[i]); Object.assign(road, { len: N - 1, start: five[d.lead || 0] + 24, finish: five[n - 1 - (d.tail || 0)] - 70, village: vill, hair: d.hair.map(i => five[i]), sea: d.sea }); road.splits = [vill[0], vill[1]]; W.x0 = d.x0; W.z0 = d.z0; return road;
}
// the nearest place on the road: s, d and the height of its middle; far: how many metres to look
export function near(x, z, far = 40) {
  const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), R = Math.ceil(far / CELL); let b = 1e18, at = -1;
  for (let r = 0; r <= R; r++) { if (at >= 0 && (r - 1) * CELL > Math.sqrt(b)) break; for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j += Math.abs(i) === r ? 1 : 2 * r || 1) { const c = grid.get((cx + i) * 4096 + cz + j); if (c) for (const k of c) { const q = (X[k] - x) ** 2 + (Z[k] - z) ** 2; if (q < b) { b = q; at = k; } } } }
  if (at < 0) return null; const s = clamp(at + (x - X[at]) * TX[at] + (z - Z[at]) * TZ[at], 0, N - 1), i = Math.min(N - 2, Math.floor(s)), t = s - i, dx = x - (X[i] + (X[i + 1] - X[i]) * t), dz = z - (Z[i] + (Z[i + 1] - Z[i]) * t), side = TX[at] * dz - TZ[at] * dx, d = Math.hypot(dx, dz);
  return { s, d: side < 0 ? -d : d, y: Y[i] + (Y[i + 1] - Y[i]) * t, i, t };
}
// a place on the road: s along it, off metres to the right, up above its surface
export function pt(s, off = 0, up = 0) { s = clamp(s, 0, N - 1.001); const i = Math.floor(s), t = s - i, l = (A) => A[i] + (A[i + 1] - A[i]) * t, tx = l(TX), tz = l(TZ); return { x: l(X) - tz * off, y: l(Y) + up, z: l(Z) + tx * off, tx, tz, th: Math.atan2(-tx, -tz), slope: Y[i + 1] - Y[i] }; }
// how sharp the road bends, to the right above 0, over the next metres
export const bend = (s, over = 12) => { const a = pt(s), b = pt(s + over); return Math.asin(clamp(a.tx * b.tz - a.tz * b.tx, -1, 1)) / over; };
export const inVillage = (s, m = 0) => s > vill[0] - m && s < vill[1] + m;
// an old road: long waves and small bumps, felt in the steering, and it falls off to the sides
export const bumps = (s, d) => (noise(s * .19, d * .3 + 50) - .5) * .05 + (noise(s * .55, d * .6) - .5) * .022 - Math.abs(d) * .012;
const onKerb = (s, d) => inVillage(s) && Math.abs(d) > HW ? KERB * clamp((Math.abs(d) - HW) / .12, 0, 1) : 0;
const dem = (x, z) => { const u = clamp((x - D.x0) / D.s, 0, D.nx - 1.01), v = clamp((z - D.z0) / D.s, 0, D.nz - 1.01), a = Math.floor(u), b = Math.floor(v), f = u - a, g = v - b, H = D.H, k = b * D.nx + a; return (H[k] * (1 - f) + H[k + 1] * f) * (1 - g) + (H[k + D.nx] * (1 - f) + H[k + D.nx + 1] * f) * g; };
export const hill = dem;
const smooth = k => (k = clamp(k, 0, 1)) * k * (3 - 2 * k);
// the ground: the hill, cut away above the road and filled up below it, with gullies, ledges and loose blocks in the cutting. e: metres from the edge of the road
export function land(x, z, q = near(x, z, 90)) {
  let g = dem(x, z); if (!q) return g; const a = Math.abs(q.d), e = Math.max(0, a - HW - 1.1), y = q.y - .05; g = Math.max(y - e * .85, Math.min(y + e * 1.35, g));
  if (a < HW + 1.1) return y - .16 + .06 * smooth((a - HW + .3) / 1.4);
  const rough = Math.min(1, e / 3); g += rough * ((noise(x * .22, z * .22) - .5) * 1.5 + (noise(x * .9, z * .9) - .5) * .5);
  if (a < 45) { const bank = clamp((g - y) / 1.2, 0, 1), k = Math.min(1, e / 1.6), r = q.d > 0 ? 3 : 0, m = q.s, c = Math.abs(noise(m * .42, r + e * .12) - .5) * 2, c2 = Math.abs(noise(m * 1.15 + 40, r + e * .3) - .5) * 2, f = (g * 1.15 + noise(x * .3, z * .3) * 2) % 1, l = f < 0 ? f + 1 : f; g += k * (bank * (-(1 - Math.min(1, c * 2.6)) * .95 - (1 - Math.min(1, c2 * 2.2)) * .4 + (l * l * (3 - 2 * l) - l) * .75 + (noise(x * 1.7, z * 1.7) - .5) * .55) + (noise(x * 2.6, z * 2.6) - .5) * .2); }
  if (inVillage(q.s, 14) && a < 38) { const k = smooth(1 - (a - 17) / 18) * smooth(Math.min(q.s - vill[0] + 14, vill[1] + 14 - q.s) / 14); g += (y + .03 + (noise(x * 1.3, z * 1.3) - .5) * .05 - g) * k; }     // level ground for the houses
  return g;
}
export function floorH(x, z) { const q = near(x, z); if (!q) return land(x, z, q); const a = Math.abs(q.d); return a < HW + (inVillage(q.s) ? WALK + .2 : 1.05) ? q.y + bumps(q.s, q.d) + onKerb(q.s, q.d) : land(x, z, q); }
export const groundH = floorH;
// how far to each side a car can go: the rail and the rock beside the road, in the village the walls of the houses
export const room = s => HW + .92 + (WALK - .3 - .92) * smooth(Math.min(s - vill[0], vill[1] - s) / 5);
export function hitWalls(x, z, r) {
  const q = near(x, z, 24); if (!q) return null; const T = pt(q.s); if (q.s < 3) return { nx: T.tx, nz: T.tz, push: 3 - q.s }; if (q.s > N - 4) return { nx: -T.tx, nz: -T.tz, push: q.s - N + 4 };
  const over = Math.abs(q.d) + r - room(q.s); if (over <= 0) return null; const k = -Math.sign(q.d) || 1; return { nx: -T.tz * k, nz: T.tx * k, push: over };
}
// as in world.js. k: metres past the edge; the pavement of the village is as firm as the road
const PAVED = { c: 4, w: HW * 2 };
export function nearRoad(x, z, far = 9) { const q = near(x, z, far + HW); if (!q || Math.abs(q.d) > far + HW) return null; const p = pt(q.s); return { k: inVillage(q.s) ? 0 : Math.max(0, Math.abs(q.d) - HW), e: PAVED, x: p.x, z: p.z, dx: p.tx, dz: p.tz, s: q.s, d: q.d }; }
