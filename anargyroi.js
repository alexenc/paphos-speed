// The church of Agioi Anargyroi (Saints Cosmas and Damian) at the crossing below Kings Avenue Mall, from a street picture and visitors' pictures of all four sides.
// One ruler for the whole building: s runs from the front with the two bell towers to the apse in the east, v goes from the middle to the north side.
import * as THREE from './three.js';
import { W, groundH, hashWall, nearRoad } from './world.js';
import { C } from './kit.js';
import { CUSTOM, REAL } from './real.js';
import { lawn, M4 } from './custom.js';

const PI = Math.PI, ST = '#dfbd88', TRIM = '#e6cfa2', TILE = '#a35c41', LAT = '#87714f', DARK = '#2a2724', DRUM = '#efe6d2', DOOR = '#3d2a20';
const L = 35.4, HW = 10.4, TW = 5.2, MID = 20.2, WALL = 9.6;             // length, half the width, tower, middle of the domes, height of the long walls
CUSTOM.add(2815);
REAL[2816] = { fl: 2, gh: 3.5, fh: 3.2, wc: '#f4f2ec', bay: 4.2, par: .2, t: { t: 'win', w: 1.7, h: 1.4, fc: '#3b3029' }, g: { t: 'win', w: 1.7, h: 1.6, fc: '#3b3029' }, tile: { d: 6, r: 1.9, e: .6, c: '#b5603c' } };   // the white parish house behind it

export function anargyroi(K, q) {
  const y = q.base, lo = q.lo - y - .8, O = [-190.25, 423], U = [.9436, .331], N = [.331, -.9436], at = (s, v) => [O[0] + U[0] * s + N[0] * v, O[1] + U[1] * s + N[1] * v], F = (s0, v0, s1, v1) => K.F(at(s0, v0), at(s1, v1), y), M = F(0, 0, L, 0); K.sd = .35;
  const geo = (g, s, v, h, c, k = 15, ry = 0, sy = 1) => { const [x, z] = at(s, v); K.geo(g, M4(x, y + h, z, 0, -Math.atan2(U[1], U[0]) + ry, 0, 1, sy, 1), C[c], k); };
  const drum = (s, v, r, h0, h1, c, k = 15, n = 28) => geo(new THREE.CylinderGeometry(r, r, h1 - h0, n, 1, true), s, v, (h0 + h1) / 2, c, k), ringOf = (s, v, r, h, t, c, k = 15) => geo(new THREE.CylinderGeometry(r, r, t, 28), s, v, h, c, k);
  // a dome of tiles whose ridges run together at the top; sy: how high it is against its radius
  const dome = (s, v, r, h, sy, n = 26, m = 6) => { const up = r * Math.PI / 2, P = (i, j) => { const a = i / n * PI * 2, t = j / m * PI / 2; return [s + Math.cos(a) * Math.cos(t) * r, h + Math.sin(t) * r * sy, v + Math.sin(a) * Math.cos(t) * r]; }; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = (i + .5) / n * PI * 2, t = (j + .5) / m * PI / 2, u = [i, i + 1].map(k => k / n * PI * 2 * r); K.q(M, [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)], [Math.cos(a) * Math.cos(t) * sy, Math.sin(t), Math.sin(a) * Math.cos(t) * sy], C[TILE], 8, [[u[0], j / m * up], [u[0], (j + 1) / m * up], [u[1], (j + 1) / m * up], [u[1], j / m * up]]); } };
  const cone = (s, v, r, h, H, n = 16) => { for (let i = 0; i < n; i++) { const [a, b] = [i, i + 1].map(k => k / n * PI * 2), l = Math.hypot(r, H); K.q(M, [[s + Math.cos(a) * r, h, v + Math.sin(a) * r], [s, h + H, v], [s, h + H, v], [s + Math.cos(b) * r, h, v + Math.sin(b) * r]], [Math.cos((a + b) / 2) * H / l, r / l, Math.sin((a + b) / 2) * H / l], C[TILE], 8, [[a * r, 0], [a * r, l], [b * r, l], [b * r, 0]]); } };
  const cross = (s, v, h, z = 1) => { geo(new THREE.BoxGeometry(.13 * z, 1.5 * z, .13 * z), s, v, h + .75 * z, '#f4f2ea'); geo(new THREE.BoxGeometry(.13 * z, .13 * z, .95 * z), s, v, h + 1 * z, '#f4f2ea'); };
  // a round-headed window filled with a pierced slab, in a flat stone frame
  const win = (f, m, w, c, d, o = 0, lat = true) => { const h = { a: m - w / 2, b: m + w / 2, c, d, arch: w / 2 }, g = { a: h.a - .15, b: h.b + .15, c, d: d + .15, arch: w / 2 + .15 }; K.pane(f, g, o + .03, C[TRIM], 15); K.pane(f, h, o + .05, C[DARK], lat ? 15 : 43, .8); if (lat) K.pane(f, h, o + .08, C[LAT], 47, 1.2); };
  const pierced = (f, s0, s1, y0, y1, H, o, c, k, D) => { let s = s0; H.forEach((h, i) => { const e = i === H.length - 1 ? s1 : (h.b + H[i + 1].a) / 2; K.hole(f, s, e, y0, y1, h, o, C[c], k, D); s = e; }); };
  const course = (f, h, t = .18, o = .1, e = .1) => K.box(f, -e, f.l + e, h, h + t, 0, o, C[TRIM], 15);
  // a wall under a curved top, and a tiled roof that follows such a curve. P: [place, height]
  const under = (f, P, y0, o = 0) => { for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]]; K.q(f, [[a[0], y0, o], [a[0], a[1], o], [b[0], b[1], o], [b[0], y0, o]], [0, 0, 1], C[ST], 41); } };
  const vault = (P, a, b, along) => { let l = 0; for (let i = 1; i < P.length; i++) { const p = P[i - 1], r = P[i], d = Math.hypot(r[0] - p[0], r[1] - p[1]), e = l + d, n = [-(r[1] - p[1]) / d, (r[0] - p[0]) / d], sg = n[1] < 0 ? -1 : 1, V = (t, w) => along ? [w, t[1], t[0]] : [t[0], t[1], w]; K.q(M, [V(p, a), V(p, b), V(r, b), V(r, a)], along ? [0, n[1] * sg, n[0] * sg] : [n[0] * sg, n[1] * sg, 0], C[TILE], 8, [[a, l], [b, l], [b, e], [a, e]]); l = e; } };
  const arch = (m, r, h, n = 14, t0 = 0, t1 = PI) => Array.from({ length: n + 1 }, (_, i) => { const t = t1 + (t0 - t1) * i / n; return [m + Math.cos(t) * r, h + Math.sin(t) * r]; });

  // the long sides: seven tall blind arches with two rows of windows, a door under the triple window in the middle
  for (const side of [1, -1]) {
    const f = side > 0 ? F(TW, HW, L, HW) : F(L, -HW, TW, -HW), w = f.l / 7, H = [], door = side > 0 ? 3 : 3; K.front(f, 0, f.l, lo, .3, .08, C[TRIM], 41); K.flat(f, 0, f.l, .3, 0, .08, C[TRIM]);
    for (let i = 0; i < 7; i++) H.push({ a: (i + .5) * w - 1.45, b: (i + .5) * w + 1.45, c: .3, d: 8.7, arch: 1.45 }); pierced(f, 0, f.l, .3, WALL, H, 0, ST, 41, .28); K.front(f, .2, f.l - .2, .3, 8.8, -.28, C[ST], 41);
    H.forEach((h, i) => { const m = (h.a + h.b) / 2; if (i === door) { const g = groundH(...K.pt(f, m, .6)) - y + .15; K.pane(f, { a: m - .95, b: m + .95, c: .3, d: Math.max(3.6, g + 3.2), arch: .95 }, -.22, C[TRIM], 15); K.pane(f, { a: m - .75, b: m + .75, c: .3, d: Math.max(3.4, g + 3), arch: .75 }, -.18, C[DOOR], 44, .75); K.box(f, m - 1.3, m + 1.3, lo, g, 0, 1, C[TRIM], 15); for (const [d, t] of [[-.62, 7.3], [0, 7.9], [.62, 7.3]]) win(f, m + d, .46, 5.4, t, -.28); } else { win(f, m, .95, 1.9, 4.2, -.28); win(f, m, .95, 5.4, 7.7, -.28); } });
    // the raised gable over the middle
    const c = side > 0 ? MID - TW : L - MID; under(f, [[c - 6.4, WALL], [c - 4.7, 10.9], [c - 2.7, 12.5], [c + 2.7, 12.5], [c + 4.7, 10.9], [c + 6.4, WALL]], WALL - .02); K.box(f, -.1, c - 6.4, WALL - .02, WALL + .14, -.3, .18, C[TILE], 15); K.box(f, c + 6.4, f.l + .1, WALL - .02, WALL + .14, -.3, .18, C[TILE], 15);
  }
  { const P = [[MID - 6.7, WALL], [MID - 4.8, 11.05], [MID - 2.8, 12.65], [MID + 2.8, 12.65], [MID + 4.8, 11.05], [MID + 6.7, WALL]]; vault(P, -HW - .22, HW + .22); }

  // roofs of the nave and the aisles
  vault(arch(0, 5.3, 6.8), 2.5, MID, true); for (const e of [1, -1]) vault([[e * (HW + .2), WALL + .05], [e * 3.8, 10.5]], TW - .1, MID - 6, true);
  const nave = arch(0, 5.4, 7.2, 14, .3, PI - .3), aisle = e => [[HW, 9.2], [9.7, 9.85], [8.8, 10.3], [7.7, 10.45], [6.6, 10.3], [5.7, 9.75], [5.15, 9]].map(([v, h]) => [e * v, h]);
  vault(nave.map(([a, b]) => [a, b + .12]), MID + 5, L + .22, true); for (const e of [1, -1]) vault(aisle(e).map(([a, b]) => [a * 1.012, b + .12]), MID + 5, L + .22, true);

  // the east end: three gables, a round window, the big apse and two small ones
  { const f = F(L, HW, L, -HW), T = P => P.map(([v, h]) => [HW - v, h]).sort((a, b) => a[0] - b[0]); K.front(f, 0, f.l, lo, 9, 0, C[ST], 41); under(f, T(nave), 8.98); for (const e of [1, -1]) under(f, T(aisle(e)), 8.98); const [x, z] = K.pt(f, HW, .05), rot = Math.atan2(f.nx, f.nz); K.geo(new THREE.CircleGeometry(.62, 18), M4(x, y + 11.55, z, 0, rot), C[TRIM]); K.geo(new THREE.CircleGeometry(.45, 18), M4(x + f.nx * .03, y + 11.55, z + f.nz * .03, 0, rot), C[DARK]);
    const apse = (v, r, h, sy, W0) => { drum(L, v, r, lo, h, ST, 41); ringOf(L, v, r + .16, h, .22, TRIM); r > 2 ? dome(L, v, r + .3, h + .1, sy) : cone(L, v, r + .3, h + .1, 1.35); for (const [a, w, c, d] of W0) { const [x2, z2] = [at(L, v)[0] + (U[0] * Math.cos(a) + N[0] * Math.sin(a)) * r, at(L, v)[1] + (U[1] * Math.cos(a) + N[1] * Math.sin(a)) * r], nx = U[0] * Math.cos(a) + N[0] * Math.sin(a), nz = U[1] * Math.cos(a) + N[1] * Math.sin(a); win(K.at(x2, z2, Math.atan2(nx, -nz), w, y), w / 2, w, c, d, .03); } };
    apse(0, 3.6, 8.6, .62, [[0, .9, 2, 5.6], [.95, .9, 2, 5.6], [-.95, .9, 2, 5.6]]); for (const e of [1, -1]) apse(e * 7.6, 1.6, 5.6, .85, [[0, .7, 1.7, 4.2]]); }

  // the domes: four round lobes with rings of windows, stepped tiles between them, and the high dome in the middle
  const ring = (s, v, r, n, w, c, d, keep = () => true) => { for (let i = 0; i < n; i++) { const a = (i + .5) / n * PI * 2, cs = Math.cos(a), sn = Math.sin(a); if (!keep(s + cs * r, v + sn * r)) continue; const [x, z] = at(s + cs * r, v + sn * r), nx = U[0] * cs + N[0] * sn, nz = U[1] * cs + N[1] * sn; win(K.at(x, z, Math.atan2(nx, -nz), w, y), w / 2, w, c, d, .02); } };
  const D = 5.6, R = 4.2, lobes = [[MID - D, 0], [MID + D, 0], [MID, D], [MID, -D]]; geo(new THREE.BoxGeometry(12.6, 4.5, 12.6), MID, 0, 11.4, ST, 41); geo(new THREE.BoxGeometry(13.6, .35, 13.6), MID, 0, 13.2, TILE, 8);
  for (const [s, v] of lobes) { drum(s, v, R, 9.6, 15.3, DRUM); ringOf(s, v, R + .22, 13.05, .28, DRUM); ringOf(s, v, R + .3, 15.25, .2, DRUM); ringOf(s, v, R + .5, 15.42, .16, TILE); dome(s, v, R + .42, 15.45, .4); ring(s, v, R, 18, .72, 13.4, 14.95, (a, b) => Math.hypot(a - MID, b) > 6.4); }
  for (const [w, h] of [[11.2, 14.4], [10.3, 15.2], [9.4, 16]]) { geo(new THREE.BoxGeometry(w - .5, .8, w - .5), MID, 0, h - .45, DRUM); geo(new THREE.BoxGeometry(w, .18, w), MID, 0, h, TILE, 8); }
  drum(MID, 0, 5, 14.5, 19, DRUM, 15, 36); ringOf(MID, 0, 5.22, 16.75, .3, DRUM); ringOf(MID, 0, 5.32, 18.95, .22, DRUM); ringOf(MID, 0, 5.55, 19.14, .18, TILE); dome(MID, 0, 5.45, 19.18, .42); ring(MID, 0, 5, 26, .72, 17.1, 18.7); cross(MID, 0, 21.4);

  // the front: a great arch with five tall windows, set back above a porch of three arches
  { const f = F(2.6, -TW, 2.6, TW), m = TW, P = arch(m, TW, 6.8, 16); K.front(f, 0, f.l, lo, 6.82, 0, C[ST], 41); under(f, P, 6.8); for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], k = p => [m + (p[0] - m) * 1.04, 6.8 + (p[1] - 6.8) * 1.04]; K.q(f, [[...a, .14], [...k(a), .14], [...k(b), .14], [...b, .14]], [0, 0, 1], C[TRIM]); K.q(f, [[...k(a), -.3], [...k(a), .14], [...k(b), .14], [...k(b), -.3]], [(a[0] + b[0]) / 2 - m, (a[1] + b[1]) / 2 - 6.8, 0], C[TRIM]); }
    [[-3, 8.6], [-1.5, 10], [0, 10.9], [1.5, 10], [3, 8.6]].forEach(([d, t]) => win(f, m + d, .95, 5.85, t, 0, false)); for (const d of [-3.3, 0, 3.3]) { K.pane(f, { a: m + d - .95, b: m + d + .95, c: .5, d: 3.5, arch: .95 }, .04, C[TRIM], 15); K.pane(f, { a: m + d - .78, b: m + d + .78, c: .5, d: 3.3, arch: .78 }, .08, C[DOOR], 44, .78); }
    const p = F(0, -TW, 0, TW); pierced(p, 0, p.l, .4, 4.5, [-3.35, 0, 3.35].map(d => ({ a: m + d - 1.4, b: m + d + 1.4, c: .42, d: 3.8, arch: 1.4 })), 0, ST, 41, .55); K.flat(p, 0, p.l, .45, -2.6, 0, C['#cbb9a0'], 51); K.flat(p, 0, p.l, 4.4, -2.6, 0, C[TRIM], 15, -1); course(p, 4.42, .16, .22, 0);
    K.q(p, [[0, 4.6, .35], [0, 5.5, -2.6], [p.l, 5.5, -2.6], [p.l, 4.6, .35]], [0, .95, .3], C[TILE], 8, [[0, 0], [0, 3.1], [p.l, 3.1], [p.l, 0]]); for (let i = 0; i < 3; i++) K.box(p, .2 - i * .1, p.l - .2 + i * .1, lo, .42 - i * .16, 0, .4 + i * .36, C['#d8ccb4'], 15); }

  // the bell towers: three pairs of slits, then two open storeys of arches under a low tiled dome
  for (const e of [1, -1]) {
    const v0 = e > 0 ? TW : -HW, v1 = v0 + TW, box = i => [F(i, v0 + i, i, v1 - i), F(i, v1 - i, TW - i, v1 - i), F(TW - i, v1 - i, TW - i, v0 + i), F(TW - i, v0 + i, i, v0 + i)], c = v0 + TW / 2;
    for (const f of box(0)) { const m = f.l / 2; K.front(f, 0, f.l, lo, 13.6, 0, C[ST], 41); course(f, 9.45); course(f, 13.55, .22, .16, .16); for (const [a, b] of [[2, 3.8], [5.7, 7.4], [10.2, 12]]) for (const d of [-.42, .42]) win(f, m + d, .5, a, b); }
    const storey = (i, y0, y1, w, tall, low) => { for (const f of box(i)) { const m = f.l / 2; pierced(f, 0, f.l, y0, y1, [[-w * 1.5, low], [0, tall], [w * 1.5, low]].map(([d, t], j) => ({ a: m + d - (j === 1 ? w * .56 : w * .4), b: m + d + (j === 1 ? w * .56 : w * .4), c: y0 + .25, d: t, arch: j === 1 ? w * .56 : w * .4 })), 0, ST, 41, .5); course(f, y1 - .1, .2, .14, .14); } };
    storey(.12, 13.6, 18.3, 1.05, 17.6, 16.5); storey(.45, 18.3, 22, .92, 21.4, 20.5); for (const h of [13.8, 18.2, 22]) geo(new THREE.BoxGeometry(TW - .6, .1, TW - .6), TW / 2, c, h, TRIM);
    geo(new THREE.CylinderGeometry(.18, .5, .8, 12), TW / 2, c, 16.2, '#4a4c46', 42); geo(new THREE.BoxGeometry(.12, .12, TW - .8), TW / 2, c, 16.75, '#4a3a2c');
    geo(new THREE.CylinderGeometry(.5, 3.55, 1.5, 4, 1), TW / 2, c, 22.8, TILE, 8, PI / 4); dome(TW / 2, c, 1.8, 23, .55, 14, 3); cross(TW / 2, c, 23.9, .8);
  }

  // outside: the reddish forecourt with posts and chains, the gravel, the flag, palms
  const lay = (P, up, c, k) => lawn(K, P.map(p => at(...p)), up, C[c], k, 4); lay([[-13, -9], [-13, 13], [-5, 17], [36, 17], [38, 11], [38, -11], [-1, -12.5]], .035, '#cdc2aa', 54); lay([[-5, -11.5], [-5, 12.6], [38, 12.6], [38, HW], [0, HW], [0, -11.5]], .075, '#c79a80', 51);
  const post = (s, v) => { const [x, z] = at(s, v), g = groundH(x, z); if ((nearRoad(x, z, 9)?.k ?? 9) < .5) return null; K.geo(new THREE.CylinderGeometry(.05, .05, .95, 6), M4(x, g + .5, z), C['#eceae4'], 15); return [x, g + .85, z]; }, R0 = []; for (let v = -11; v <= 12.4; v += 2.6) R0.push([-4.9, v]); for (let s = -2.5; s < 37; s += 3) if (Math.abs(s - MID) > 1.6) R0.push([s, 12.5]); let last = null, ls = null;
  for (const r of R0) { const p = post(...r); if (p && last && Math.hypot(r[0] - ls[0], r[1] - ls[1]) < 3.8 && !(r[0] < -4 && Math.abs(r[1]) < 1.5)) { const m = [(p[0] + last[0]) / 2, (p[1] + last[1]) / 2 - .22, (p[2] + last[2]) / 2]; K.beam(last, m, .018, C['#d9d7d0']); K.beam(m, p, .018, C['#d9d7d0']); } last = p; ls = r; }
  { const [x, z] = at(39.5, 13.4), g = groundH(x, z); K.beam([x, g, z], [x, g + 8, z], .05, C['#e9e9e6']); const f = K.at(x + U[0] * .85, z + U[1] * .85, Math.atan2(N[0], -N[1]), 1.6, g + 6.8); for (let i = 0; i < 9; i++) K.front(f, 0, 1.6, i * .12, (i + 1) * .12, 0, C[i % 2 ? '#f4f4f2' : '#2b5fae'], 15); }
  W.trees = W.trees.filter(t => { const dx = t[0] / 10 - O[0], dz = t[1] / 10 - O[1], s = dx * U[0] + dz * U[1], v = dx * N[0] + dz * N[1]; return !(s > -14 && s < 41 && Math.abs(v) < 17); }); const tree = (s, v, k, h) => { const [x, z] = at(s, v); W.trees.push([Math.round(x * 10), Math.round(z * 10), k, h]); }; tree(42.4, 7.5, 0, 5); tree(42.8, 4.8, 0, 6.5); tree(41, -8, 12, 5); for (const v of [-3.5, 0, 3.5]) tree(40.8, v, 2, 2.6);
  W.kept ||= new Set(); for (let s = -14; s < 42; s += .5) for (let v = -13; v < 17.5; v += .5) { const [x, z] = at(s, v); W.kept.add(Math.floor(x) * 100003 + Math.floor(z)); }
  // the apses stand outside the mapped walls
  const wall = P => { for (let i = 1; i < P.length; i++) hashWall(P[i - 1], P[i]); }; for (const [v, r] of [[0, 3.6], [7.6, 1.6], [-7.6, 1.6]]) wall(Array.from({ length: 9 }, (_, i) => { const a = -PI / 2 + i / 8 * PI; return at(L + Math.cos(a) * r, v + Math.sin(a) * r); }));
}
