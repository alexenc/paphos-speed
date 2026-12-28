// Neapolis University Pafos and its neighbours, modelled from photographs: the white and peach wings round the pool court,
// the timber porch on Danais Avenue, the grey shingled spire, and the hotel, tavern and bars next door.
import * as THREE from './three.js';
import { W, rnd, groundH, nearRoad, hashWall, hitWalls, inPoly } from './world.js';
import { C, inset, ccw } from './kit.js';
import { lawn, ell, M4, palm, cyp, boug, fronts } from './custom.js';

const T3 = THREE, WH = '#f8f6f0', TILE = '#bd6b42', WOOD = '#5a3424', PEACH = '#efd2ac', CREAM = '#f6ecd8';
const tree = (x, z) => W.trees.push([Math.round(x * 10), Math.round(z * 10), 1]);
const free = (x, z, r = 1) => !hitWalls(x, z, r) && (nearRoad(x, z, 9)?.k ?? 9) > .7;
const ball = (K, x, z, r, sy = 1, c = '#4f6a35') => K.geo(new T3.IcosahedronGeometry(r, 2), M4(x, groundH(x, z) + r * sy * .8, z, 0, 0, 0, 1, sy, 1), C[c], 54);
const rock = (K, x, z, y, r, i) => K.geo(new T3.IcosahedronGeometry(r, 0), M4(x, y, z, i, i * 2.1, i * .7, 1.2, .8, 1), C[['#b9ad97', '#a89c88', '#c7bca8'][i % 3]], 55);

// a wide segmental dormer in the roof: glazed timber front, curved tiled back. s along F, y0 sill, o = where its face stands
function dormer(K, F, s, y0, o, w = 4.6, h = 1.15, back = 4) {
  const n = 10, P = Array.from({ length: n + 1 }, (_, i) => { const t = i / n * 2 - 1; return [s + t * w / 2, y0 + .28 + (1 - t * t) * h]; }), wd = C[WOOD], tl = C[TILE]; K.sd = .3;
  for (let i = 0; i < n; i++) {
    const [a, b] = [P[i], P[i + 1]], nx = -(b[1] - a[1]), ny = b[0] - a[0], l = Math.hypot(nx, ny), N = [nx / l, ny / l, 0];
    K.q(F, [[a[0], y0, o], [a[0], a[1], o], [b[0], b[1], o], [b[0], y0, o]], [0, 0, 1], C['#4a5560'], 43, [[a[0], 0], [a[0], a[1] - y0], [b[0], b[1] - y0], [b[0], 0]], [w / 6, .62, 9]);
    K.q(F, [[a[0], a[1], o + .35], [a[0], a[1] + .24, o + .35], [b[0], b[1] + .24, o + .35], [b[0], b[1], o + .35]], [0, 0, 1], wd); K.q(F, [[a[0], a[1], o + .35], [a[0], a[1], o - .1], [b[0], b[1], o - .1], [b[0], b[1], o + .35]], [0, -1, .3], wd);
    K.q(F, [[a[0], a[1] + .24, o + .42], [a[0], a[1] + .24, o - back], [b[0], b[1] + .24, o - back], [b[0], b[1] + .24, o + .42]], N, tl, 8, [[0, a[0]], [back, a[0]], [back, b[0]], [0, b[0]]].map(([u, v]) => [v, u]));
  }
  K.box(F, s - w / 2 - .1, s + w / 2 + .1, y0 - .16, y0 + .06, o - .3, o + .2, wd, 44); for (const k of [-.3, 0, .3]) K.box(F, s + k * w - .05, s + k * w + .05, y0, y0 + .28 + (1 - 4 * k * k) * h, o, o + .07, wd, 15, 'tb');
}
// round-headed openings along a wall that is already standing: a frame, dark glass
const archwin = (K, F, s, w, c, d, o, gl = '#5a4636') => { const h = { a: s - w / 2, b: s + w / 2, c, d, arch: w * .42 }; K.pane(F, { a: h.a - .14, b: h.b + .14, c: c - .1, d: d + .14, arch: w * .42 + .1 }, o + .02, C['#fbf8f0'], 40); K.pane(F, h, o + .05, C[gl], 43, .7, 1.4); };
function chair(K, x, z, a, c) { const f = K.at(x, z, a, .46, groundH(x, z) + .08), m = C[c]; K.box(f, 0, .46, .42, .47, -.22, .22, m, 15); K.box(f, .02, .44, .47, .92, -.24, -.2, m, 15, '+b'); for (const s of [0, .42]) { K.box(f, s, s + .04, .47, .68, -.2, .16, m, 15, '+b'); for (const o of [-.2, .16]) K.box(f, s, s + .03, 0, .42, o, o + .03, C['#c9ccce'], 15, '+tb'); } }
const table = (K, x, z, a) => { const f = K.at(x, z, a, .9, groundH(x, z) + .08); K.box(f, 0, .9, .7, .74, -.45, .45, C['#b7bcc0'], 15); K.box(f, .42, .48, 0, .7, -.03, .03, C['#8d9296'], 15, '+tb'); };
const lamp = (K, x, z) => { const y = groundH(x, z); K.column(x, z, y, y + 2.5, .045, C['#1f2123']); K.geo(new T3.CylinderGeometry(.16, .1, .34, 6), M4(x, y + 2.66, z), C['#f2efe2']); K.geo(new T3.ConeGeometry(.22, .18, 6), M4(x, y + 2.92, z), C['#1f2123']); };
function feather(K, x, z, a) { const y = groundH(x, z), f = K.at(x, z, a, 1, y), bl = C['#1f6fb5']; K.column(x, z, y, y + 3.6, .025, C['#d9dbda']); for (const d of [-1, 1]) K.q(f, [[.5, .7, .01 * d], [.5, 3.6, .01 * d], [1.05, 3.35, .01 * d], [1.25, 2.7, .01 * d], [1.2, .75, .01 * d]].slice(0, 4), [0, 0, d], bl); for (const d of [-1, 1]) K.q(f, [[.5, .7, .01 * d], [1.25, 2.7, .01 * d], [1.2, .75, .01 * d]], [0, 0, d], bl); K.text(f, .86, 2.5, .03, .24, 'Neapolis', { c: '#ffffff', w: .66 }); K.text(f, .86, 2.2, .03, .2, 'University', { c: '#ffffff', w: .66 }); }

// the gym's own way in, on the ground floor of the sea-side wing where it really is: a dark glass double door, some kit outside
function gymDoor(K, F) {
  const n = Math.max(1, Math.round(F.l / 3.9)), w = F.l / n, m = (Math.floor(((635 - F.x) * F.ux + (1883.4 - F.z) * F.uz) / w) + .5) * w, g = groundH(...K.pt(F, m, .8)) - F.y + .04, dk = C['#23262a'], gl = C['#5b6770']; W.gymDoor = [...K.pt(F, m, .7), F.nx, F.nz];
  K.box(F, m - 1.3, m + 1.3, g - .3, g + 2.62, 0, .05, dk); for (const s of [-1, 1]) { K.pane(F, { a: m + s * .62 - .53, b: m + s * .62 + .53, c: g + .1, d: g + 2.1 }, .065, gl, 43, 1.1, 2); K.box(F, m + s * .13 - .02, m + s * .13 + .02, g + .8, g + 1.5, .06, .12, C['#d5d9db']); } K.pane(F, { a: m - 1.15, b: m + 1.15, c: g + 2.2, d: g + 2.52 }, .065, gl, 43, 1.2, 2);
  K.box(F, m - 1.3, m + 1.3, g + 2.62, g + 3.2, 0, .07, dk); K.text(F, m, g + 2.92, .085, .36, 'GYM', { c: '#ffffff', w: 1.4 }); K.box(F, m - 1.1, m + 1.1, g - .3, g + .03, .05, 1.1, C['#34373a']);
  const put = (s, o, y, geo, c, rx = 0, ry = 0, rz = 0) => { const [x, z] = K.pt(F, s, o); K.geo(geo, M4(x, groundH(x, z) + y, z, rx, ry, rz), C[c]); };
  { const a = Math.atan2(F.ux, F.uz); put(m - 2.5, .42, .56, new T3.TorusGeometry(.42, .15, 8, 20), '#26282b', 0, a + Math.PI / 2, 0); for (const [s, o, c] of [[1.75, .5, '#c8503c'], [2.15, .75, '#e0a13c'], [2.5, .42, '#2f6fb0']]) { put(m + s, o, .13, new T3.SphereGeometry(.13, 10, 8), c); put(m + s, o, .29, new T3.TorusGeometry(.075, .02, 6, 12), '#34373a', 0, a + Math.PI / 2, 0); } }
}

export function neapolis(K, q) {
  const YARD = [[651, 1820], [711, 1858], [697, 1862], [678, 1896], [645, 1878], [655, 1862], [637, 1851]]; W.trees = W.trees.filter(([x, z]) => !inPoly(YARD, x / 10, z / 10) && Math.hypot(x / 10 - 731, z / 10 - 1887) > 13);   // the mapped trees would stand in the pool
  const b = q.base, lo = q.lo - b - .8, pts = (F, a) => a.map(([s, o]) => K.pt(F, s, o));
  const solid = { t: 'bal', gap: 0, rail: 'solid', railc: '#fcfbf7', slab: '#fcfbf7', w: 1.75, h: 2.15, fc: '#4a525a', d: 1.35, fin: 1, th: .34 }, small = { t: 'win', w: .85, h: 1.1, sill: 1.1, fc: '#6d7f90' }, plain = { t: 'plain' };
  const white = { fl: 3, gh: 3.35, fh: 3.05, wc: WH, bay: 3.9, par: .35, live: 1, t: solid, g: { t: 'glass', h: 2.3, pier: 1.7, fc: '#4a525a', mul: .9 } }, ends = { ...white, t: (i, n) => i === n >> 1 ? small : plain, g: { t: 'plain' } };
  const dark = (F, y, o, s0 = 0, s1 = F.l) => K.rail(F, s0, s1, y, o, 12, C['#3a3431'], .28);                       // thin dark rail on top of the white balcony wall
  // 1. the long white wing across the pool, three rows of continuous balconies under a strip of tiles
  { const P = ccw([[651.1, 1819.8], [663.9, 1798.1], [670.2, 1801.7], [665.9, 1810.3], [682.3, 1817.5], [693.1, 1797.6], [705.2, 1803.8], [691.3, 1831.6], [721.4, 1848.6], [710.6, 1857.3]]);
    K.mass(P, b, { ...white, tile: { d: 1.5, r: .7, e: .75, c: TILE, fas: '#fbfaf6' }, rc: '#d8d3c8' }, { bi: 4842, lo, edge: (i, F) => F.l < 16 ? { S: ends } : {} });
    P.forEach((p, i) => { const F = K.F(p, P[(i + 1) % P.length], b); if (F.l < 16) return; for (let f = 0; f < 2; f++) dark(F, 3.35 + f * 3.05 + 1, 1.3); }); }
  // 2. the main wing between the pool and the avenue: higher, pitched tiled roof with broad curved dormers
  const M = K.F([696.9, 1861.3], [678.4, 1895.7], b), G0 = groundH(...K.pt(M, 20, 24)) - b;                       // s from the lobby end to the sea end, o from the court out to the street
  const wing = (s0, s1, y1, seed) => {
    const P = ccw(pts(M, [[s0, 5.6], [s1, 5.6], [s1, 21.4], [s0, 21.4]])), gh = y1 - 6.1; K.mass(P, b, { ...white, fl: 3, gh, tile: { d: 7.4, r: 3.1, e: .85, c: TILE } }, { bi: seed, lo, edge: (i, F) => {
      const st = F.nx * M.nx + F.nz * M.nz; if (F.l < 16.2) return { S: ends };
      return st > .9 ? { S: { ...white, gh, wc: PEACH, t: (i, n, f) => ({ ...solid, railc: CREAM, slab: CREAM, fc: '#8fb0cc' }), g: { t: 'arch', w: 1.5, h: 2.4, rise: .7, fc: '#4b3a30' } } } : { S: { ...white, gh, t: (i, n, f) => ({ ...solid, fc: '#7f96aa', w: 1.5, h: 1.95 }), g: { t: 'plain' } } }; } });
    for (const p of [0, 1]) { const A = p ? K.pt(M, s0, 21.4) : K.pt(M, s1, 5.6), B = p ? K.pt(M, s1, 21.4) : K.pt(M, s0, 5.6), F = p ? K.F(B, A, b) : K.F(B, A, b), sgn = F.nx * M.nx + F.nz * M.nz, want = p ? 1 : -1, f = sgn * want > 0 ? F : K.F(A, B, b), n = Math.max(1, Math.round((s1 - s0) / 9)); for (let i = 0; i < n; i++) dormer(K, f, (i + .5) * f.l / n, y1 + 1.25, -1.35, 4.8, 1.05, 4.6); for (let k = 0; k < 2; k++) dark(f, gh + k * 3.05 + 1, 1.3); }
  };
  wing(0, 20.5, 10.35, 4842); wing(20.5, 41.5, 9.75, 4843);
  // 3. the tower block where the wings meet, then the lower tail towards the hotel next door
  K.mass(pts(M, [[41.5, 1.4], [48.6, 1.4], [48.6, 14.6], [41.5, 14.6]]), b, { fl: 4, gh: 3.35, fh: 3.05, wc: '#f5e8da', bay: 3.4, par: .3, t: small, g: { t: 'win', w: .85, h: 1.1 }, tile: { d: 3.3, r: 1.5, e: .7, c: TILE } }, { bi: 41, lo });
  K.mass(pts(M, [[48.6, 1], [58.4, 1], [59.3, 13.2], [48.6, 13.2]]), b, { ...white, wc: PEACH, tile: { d: 5.6, r: 2.2, e: .7, c: TILE }, t: (i, n) => n < 3 ? small : { ...solid, railc: CREAM } }, { bi: 42, lo });
  // 4. the two-storey wing on the sea side, with the tall blank gable at its end
  { const P = ccw([[622.3, 1875.5], [633.6, 1857.5], [651.3, 1868.5], [645.6, 1877.5], [679, 1896], [673.7, 1907.4]]); K.mass(P, b, { ...white, fl: 2, gh: 3.4, tile: { d: 6.4, r: 2.5, e: .8, c: TILE } }, { bi: 43, lo, edge: (i, F) => F.l < 13 ? { S: { ...ends, fl: 2, gh: 3.4 } } : {} }); P.forEach((p, i) => { const F = K.F(p, P[(i + 1) % P.length], b); if (F.l > 14) dark(F, 4.4, 1.3); if (F.l > 40 && F.nz > .7) gymDoor(K, F); });
    const Y = [637.6, 1851.2], Z = [655.2, 1862.2], F = K.F(Y, Z, b), w = F.l, d = -9, H = 8.2, R = 10.9, c = C['#fbfaf7'], sg = s => 6.2 * 0 + (s < 0 ? 0 : 0); void sg;
    // tall monopitch block: high along the outer side, tiled slope falling back to the wing
    const t0 = w - 8.2; K.sd = .2; K.front(F, 0, t0, lo, 6.6, 0, c, 40); K.front(F, t0, w, lo, H, 0, c, 40); K.q(F, [[t0, H, 0], [t0 + 4.1, R, 0], [w, H, 0]], [0, 0, 1], c, 40); K.side(F, 0, lo, 6.6, d, 0, c, 40, -1); K.side(F, w, lo, H, d, 0, c, 40, 1); K.side(F, t0, 6.4, H, d, 0, c, 40, -1); K.front(F, t0, w, 6, H, d, c, 40); K.q(F, [[t0, 6, d], [t0, H, d], [t0 + 4.1, R, d], [w, H, d], [w, 6, d]].slice(1, 4), [0, 0, -1], c, 40); K.q(F, [[t0, 6, d], [t0, H, d], [w, H, d], [w, 6, d]], [0, 0, -1], c, 40);
    for (const s of [-1, 1]) { const m = t0 + 4.1, e = m + s * 4.5, y = H - .25, l = Math.hypot(4.5, R - y); K.q(F, [[e, y + .12, .35], [e, y + .12, d - .3], [m, R + .16, d - .3], [m, R + .16, .35]], [s * (R - y) / l, 4.5 / l, 0], C[TILE], 8, [[0, 0], [9.6, 0], [9.6, l], [0, l]]); K.q(F, [[e, y - .1, .36], [e, y + .14, .36], [m, R + .18, .36], [m, R - .06, .36]], [0, 0, 1], C['#fbfaf6']); }
    K.tiles(pts(F, [[0, 0], [t0, 0], [t0, d], [0, d]]), b + 6.6, C[TILE], { d: 4.2, r: 1.8, e: .6 }); K.pane(F, { a: 2.6, b: 3.5, c: 4.4, d: 5.6 }, .02, C['#6d7f90'], 43); K.pane(F, { a: 7.6, b: 8.5, c: 4.4, d: 5.6 }, .02, C['#6d7f90'], 43); for (const y of [1.1, 4.4]) K.pane(F, { a: w - 1.9, b: w - 1.2, c: y, d: y + 1.1 }, .02, C['#6d7f90'], 43); }
  // 5. lobby, low tiled roofs round it, and the two-storey wing along the avenue
  K.mass([[696.9, 1861.3], [705.6, 1865.7], [710.6, 1857.3], [721.4, 1848.6], [730.6, 1853.5], [736.8, 1866.9], [723.2, 1870.4], [721.1, 1874.1], [712.2, 1881.2]], b, { fl: 1, gh: 4.3, fh: 3, wc: '#f8efe0', bay: 4, par: .2, g: { t: 'glass', h: 2.9, pier: 1.4, fc: '#5a4636' }, tile: { d: 4.4, r: 1.6, e: .8, c: TILE } }, { bi: 44, lo });
  { const P = ccw([[721.4, 1848.6], [730.6, 1853.5], [743.9, 1832.5], [721.2, 1821.3], [728.2, 1808.4], [760, 1827], [736.8, 1866.9]]); K.mass(P, b, { ...white, fl: 2, gh: 3.4, wc: '#f6e9d3', t: { ...solid, railc: CREAM, slab: CREAM }, tile: { d: 6, r: 2.3, e: .8, c: TILE } }, { bi: 45, lo, edge: (i, F) => F.l < 16 ? { S: { ...ends, fl: 2, gh: 3.4, wc: '#f6e9d3' } } : {} }); P.forEach((p, i) => { const F = K.F(p, P[(i + 1) % P.length], b); if (F.l > 16) dark(F, 4.4, 1.3); }); }
  // 6. square cream tower with the grey shingled spire
  { const x = 718.2, z = 1866.6, a = Math.atan2(.848, -.53), T = K.at(x, z, a, 5.4, b), h = 13.6, w = 2.7, sq = ccw(pts(T, [[0, w], [5.4, w], [5.4, -w], [0, -w]])); K.sd = .5; sq.forEach((p, i) => { const f = K.F(p, sq[(i + 1) % 4], b); K.front(f, 0, f.l, 3, h, 0, C['#f3eadd'], 40); K.box(f, -.22, f.l + .22, h - .12, h + .16, -.1, .24, C['#e7dccb'], 15, 's'); });
    const ring = [[2.95, 0], [2.35, .55], [1.7, 1.45], [1.05, 2.6], [.5, 3.75], [.08, 4.9]]; for (let i = 0; i < 5; i++) { const [r0, y0] = ring[i], [r1, y1] = ring[i + 1]; for (let k = 0; k < 4; k++) { const f = K.at(x, z, a + k * Math.PI / 2, 0, b + h + .16); for (let j = 0; j < 3; j++) { const m = (u, v) => u + (v - u) * j / 3, m2 = (u, v) => u + (v - u) * (j + 1) / 3, ra = m(r0, r1), rb = m2(r0, r1) + .05, ya = m(y0, y1), yb = m2(y0, y1), sl = Math.hypot(ra - rb, yb - ya); K.sd = rnd(i * 3 + j, k); K.q(f, [[-ra, ya, ra], [-rb, yb, rb], [rb, yb, rb], [ra, ya, ra]], [0, (ra - rb) / sl, (yb - ya) / sl], C[(i * 3 + j) % 2 ? '#7e8286' : '#8c9094'], 51, [[-ra, 0], [-rb, sl], [rb, sl], [ra, 0]]); } } }
    K.column(x, z, b + h + 4.8, b + h + 9.4, .05, C['#3a3d41']); K.geo(new T3.SphereGeometry(.16, 10, 8), M4(x, b + h + 5.3, z), C['#3a3d41']); }
  // 7. the porch: two heavy white columns under a big dark timber gable
  porch(K, b);
  // 8. cafe under a timber canopy along the pool side of the main wing
  { const F = K.F([678.4, 1895.7], [696.9, 1861.3], b), L = F.l, wall = -5.6, g = groundH(...K.pt(F, L / 2, 1)) - b + .08, wd = C[WOOD]; K.sd = .4; K.front(F, 0, L, lo, 4.2, wall, C['#e9d8bd'], 40); for (let s = 3; s < L - 2; s += 4.1) archwin(K, F, s, 2, g + .1, g + 2.55, wall);
    K.box(F, -.6, L + .3, 3.42, 3.78, wall, 2, wd, 44, ''); K.box(F, -.75, L + .45, 3.3, 3.92, 1.9, 2.12, wd, 44, ''); for (let s = 0; s < L; s += 1.3) K.box(F, s, s + .16, 3.18, 3.42, wall, 1.9, wd, 15, 't'); K.flat(F, -.6, L + .3, 3.8, wall, 2, C['#8f6a52'], 42, 1);
    for (let s = .3; s < L; s += 5.3) for (const o of [1.55, -2.2]) K.box(F, s, s + .55, lo, 3.25, o - .55, o, C[WH], 40, '+tb');
    const cs = ['#c8402e', '#1f3f86', '#c8402e', '#d9dcd8']; for (let i = 0; i < 9; i++) for (const o of [-3.6, .2]) { const s = 3 + i * 3.9, [x, z] = K.pt(F, s, o), a = rnd(i, o * 9 + 40) * 1.5; if (s > L - 2) continue; table(K, x, z, a); for (let j = 0; j < 4; j++) { const t = a + j * Math.PI / 2; chair(K, x + Math.sin(t) * .85, z - Math.cos(t) * .85, t + Math.PI, cs[(i + j + (o > 0 ? 1 : 0)) % 4]); } }
    for (const s of [9, 21, 33]) { const [x, z] = K.pt(F, s, 4.2); feather(K, x, z, Math.atan2(F.nx, -F.nz)); } }
  court(K, b);
  street(K);
}

function porch(K, b) {
  const F = K.at(727.4, 1884.9, Math.atan2(.848, -.53), 11.6, b), wd = C[WOOD], w2 = C['#8c4f35'], g = groundH(...K.pt(F, 5.8, 0)) - b, e = 4.85, R = 7.9, back = -13; K.sd = .35;
  // back wall with glazed doors, beige, and the floor
  K.flat(F, .3, 11.3, g + .12, -10, .6, C['#d9c6a8'], 51); K.front(F, 0, 11.6, -.6, e + .2, -8.6, C['#efe2c8'], 40); K.box(F, 2.4, 9.2, g + .1, g + 3.1, -8.6, -8.45, C['#6b5a48'], 15, 'b'); K.pane(F, { a: 2.55, b: 9.05, c: g + .12, d: g + 2.95 }, -8.42, C['#9aa4a4'], 43, 1.6, 2.2); for (const s of [2.4, 5.66, 9]) K.box(F, s, s + .2, g + .1, g + 3, -8.45, -8.3, C['#e9e4d8'], 15);
  for (const s of [.45, 10.15]) for (const o of [0, -5.4]) { K.box(F, s, s + 1, -.7, e - .62, o - 1, o, C['#ffffff'], 40, '+tb'); K.box(F, s - .12, s + 1.12, e - .62, e - .3, o - 1.12, o + .12, wd, 44, '+'); }
  // beams: the name board across the front, and one along each side
  K.box(F, -.6, 12.2, e - .5, e + .98, -.65, -.2, w2, 44, '+'); K.box(F, -.9, 12.5, e + .98, e + 1.14, -.75, -.08, wd, 44, '+'); for (const s of [.6, 10.5]) K.box(F, s, s + .5, e - .3, e + .1, back, 1.5, wd, 44, '+');
  K.text(F, 5.8, e + .47, -.15, .74, 'Neapolis University', { c: '#a8e0ff', w: 6.6, f: '500 1em "Trebuchet MS", "Gill Sans", sans-serif' }); K.text(F, 5.8, e - .2, -.15, .56, 'Pafos', { c: '#a8e0ff', w: 1.7, f: '500 1em "Trebuchet MS", "Gill Sans", sans-serif' });
  // the roof: broad low gable, tiles above, boards and rafters below, wide dark verge boards
  const m = 5.8, hw = 8, ye = e - .45, front = 1.9, l = Math.hypot(hw, R - ye), th = .2;
  for (const s of [-1, 1]) {
    const N = [s * (R - ye) / l, hw / l, 0], x0 = m + s * hw; K.q(F, [[x0, ye + th, front], [x0, ye + th, back], [m, R + th, back], [m, R + th, front]], N, C['#b9653f'], 8, [[0, 0], [front - back, 0], [front - back, l], [0, l]]); K.q(F, [[x0, ye, front], [x0, ye, back], [m, R, back], [m, R, front]], [-N[0], -N[1], 0], w2, 44, [[0, 0], [front - back, 0], [front - back, l], [0, l]]);
    K.q(F, [[x0, ye - .22, front + .02], [x0, ye + th + .06, front + .02], [m, R + th + .06, front + .02], [m, R - .2, front + .02]], [0, 0, 1], wd, 44); K.q(F, [[x0, ye - .22, front - .14], [x0, ye + th, front - .14], [m, R + th, front - .14], [m, R - .2, front - .14]], [0, 0, -1], wd, 44); K.q(F, [[x0, ye - .1, front], [x0, ye + th + .02, front], [x0, ye + th + .02, back], [x0, ye - .1, back]], [s, 0, 0], wd, 44);
    for (let o = front - .9; o > back; o -= 1.15) { const p = (t, d) => [x0 + (m - x0) * t, ye + (R - ye) * t - d, 0]; for (const [dz, nz] of [[.07, 1], [-.07, -1]]) K.q(F, [p(0, .2), p(0, 0), p(1, 0), p(1, .2)].map(v => [v[0], v[1], o + dz]), [0, 0, nz], wd, 15); K.q(F, [[...p(0, .2).slice(0, 2), o - .07], [...p(0, .2).slice(0, 2), o + .07], [...p(1, .2).slice(0, 2), o + .07], [...p(1, .2).slice(0, 2), o - .07]], [0, -1, 0], wd, 15); }
  }
  K.box(F, m - .16, m + .16, R - .5, R - .05, back, front - .1, wd, 44, 't'); K.box(F, m - .15, m + .15, e + 1.1, R - .3, -.6, -.3, wd, 44, '+tb'); K.q(F, [[m - 5.2, e + 1.14, -.62], [m, R - .55, -.62], [m + 5.2, e + 1.14, -.62]], [0, 0, 1], C['#4a2b1e'], 44); K.box(F, m - .16, m + .16, R + th - .02, R + th + .16, back, front + .1, C['#a9552f'], 8, '');
  // planting either side of the drive: flowering shrubs, rocks, an agave, tall dark cypresses on the left
  const pl = (s, o, f) => { const [x, z] = K.pt(F, s, o); if (free(x, z, .4)) f(x, z); };
  [[-1.6, 1.5], [-3, 2.2], [-4.6, 1.6], [-2.4, -1.5], [-4, -3.4], [13.4, 1.4], [14.8, 2.4], [13.2, -2.2], [15, -.6], [-6, 2.6], [-7.6, 1.8], [16.4, 1.6]].forEach(([s, o], i) => pl(s, o, (x, z) => ball(K, x, z, .62 + rnd(i, 3) * .35, .85, ['#6f8f3a', '#54723a', '#a8a83c', '#5d7f36'][i % 4])));
  for (let i = 0; i < 22; i++) pl(i % 2 ? 12.6 + rnd(i, 1) * 5 : -1 - rnd(i, 1) * 7, 2.6 + rnd(i, 2) * 1.2, (x, z) => rock(K, x, z, groundH(x, z) + .12, .22 + rnd(i, 4) * .22, i));
  pl(14, 3, (x, z) => { const y = groundH(x, z); for (let i = 0; i < 14; i++) { const t = i * 2.4, u = .5 + (i % 3) * .25; K.beam([x, y + .1, z], [x + Math.cos(t) * u, y + .9 + (i % 3) * .2, z + Math.sin(t) * u], .05, C['#a9b96a']); } });
  { const M = K.F([696.9, 1861.3], [678.4, 1895.7], b); for (const [t, o] of [[.5, 24.2], [2.6, 25.6], [5.2, 23.6], [8, 25]]) { const [x, z] = K.pt(M, t, o); if (hitWalls(x, z, .8)) continue; const y = groundH(x, z), h = 7 + rnd(t, 2) * 3.4; K.geo(new T3.ConeGeometry(1.5, h, 12), M4(x, y + h / 2, z), C['#4a6836'], 54); K.geo(new T3.ConeGeometry(1.15, h * .72, 9), M4(x + .6, y + h * .4, z + .3, .05, 1), C['#577a3e'], 54); } }
}

// the pool court. u = metres from the cafe towards the open side, v = from the long white wing towards the sea wing
function court(K, b) {
  const U = [-.88, -.474], V = [-.474, .88], O = [700, 1857], P = (u, v) => [O[0] + U[0] * u + V[0] * v, O[1] + U[1] * u + V[1] * v], a0 = Math.atan2(U[1], U[0]), G = [P(1, -3.5), P(34, 1), P(58, 6), P(56, 22), P(37, 26), P(36, 42), P(1, 43)];
  lawn(K, G, .05, C['#7d9a4a'], 54, 6);
  const cu = 21, cv = 19, R = t => 1 + .13 * Math.cos(2 * t + .5) + .11 * Math.cos(3 * t - .8) + .05 * Math.sin(5 * t), blob = (k, d, n = 56) => Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2, r = R(t) * k; return P(cu + Math.cos(t) * (14.6 * r + d), cv + Math.sin(t) * (11.4 * r + d)); });
  // pink paving round the pool out to the cafe, white kerbs
  const pave = Array.from({ length: 48 }, (_, i) => { const t = i / 48 * Math.PI * 2, r = R(t + .3); return P(Math.max(1.8, cu - 1.5 + Math.cos(t) * 20.5 * r), Math.min(41.5, Math.max(-2, cv + Math.sin(t) * 17.5 * r))); }); lawn(K, pave, .09, C['#dcae93'], 51, 5); pave.forEach((p, i) => { const q = pave[(i + 1) % pave.length], F = K.F(p, q, (groundH(...p) + groundH(...q)) / 2); K.box(F, 0, F.l, -.2, .2, -.14, .14, C['#f4efe6'], 15, '+b'); });
  let y = -9; const E = blob(1, 0); for (const p of E) y = Math.max(y, groundH(...p)); y += .22; const Pc = ccw(E);
  Pc.forEach((p, i) => { const q = Pc[(i + 1) % Pc.length], F = K.F(p, q, y); K.box(F, -.12, F.l + .12, -1.3, .05, -.08, .75, C['#f1e6d6'], 15, 's'); hashWall(p, q); }); K.cap(E, y - .08, C['#36b9d6'], 53); K.cap(blob(.72, 0), y - .07, C['#2aa7cc'], 53);
  // step ends: pale rings where the pool runs out to nothing
  for (const [u, v] of [[34.2, 14], [9, 27.6]]) for (let i = 0; i < 3; i++) { const p = P(u, v); K.geo(new T3.RingGeometry(1.1 + i * .7, 1.25 + i * .7, 26, 1, 0, 6.3), M4(p[0], y - .055 + i * .004, p[1], -Math.PI / 2), C['#d9f1f5'], 15); }
  // island with the stone goblet
  { const [x, z] = P(20, 14.5); K.geo(new T3.CylinderGeometry(3, 3, .75, 26), M4(x, y + .2, z), C['#3f8fb0'], 41); K.geo(new T3.CylinderGeometry(3.12, 3.12, .12, 26), M4(x, y + .62, z), C['#f1ede2']); K.geo(new T3.CylinderGeometry(2.7, 2.7, .1, 22), M4(x, y + .66, z), C['#c9bda6'], 55);
    const pr = [[1.15, .6], [.85, 1.3], [.78, 2.4], [.95, 3.1], [1.6, 3.8], [2.25, 4.35], [2.35, 4.75]]; for (let i = 0; i < 6; i++) K.geo(new T3.CylinderGeometry(pr[i + 1][0], pr[i][0], pr[i + 1][1] - pr[i][1], 14, 1, true), M4(x, y + (pr[i][1] + pr[i + 1][1]) / 2, z), C['#b8b3a2'], 55); K.geo(new T3.CircleGeometry(2.3, 18), M4(x, y + 4.55, z, -Math.PI / 2), C['#7fb3a8'], 53);
    for (let i = 0; i < 46; i++) { const t = i * 2.399, h = .7 + (i / 46) * 3.9, k = pr.findIndex(p => p[1] >= h), a = pr[Math.max(0, k - 1)], c = pr[Math.max(1, k)], r = a[0] + (c[0] - a[0]) * (h - a[1]) / (c[1] - a[1]); rock(K, x + Math.cos(t) * r, z + Math.sin(t) * r, y + h, .24 + rnd(i, 7) * .12, i); } for (let i = 0; i < 9; i++) { const t = i * .7; ball(K, x + Math.cos(t) * 2.1, z + Math.sin(t) * 2.1, .1); }
    // arched white bridge with dark rails, from the island to the near side
    const A = P(17.2, 13), B = P(6.2, 10.5), L = Math.hypot(B[0] - A[0], B[1] - A[1]), F = K.F(A, B, y), n = 16, w = 1.05, hh = s => .55 + Math.sin(Math.PI * s / L) * 1; for (let i = 0; i < n; i++) { const s0 = i * L / n, s1 = s0 + L / n, h0 = hh(s0), h1 = hh(s1), c = C['#f6f3ec']; K.q(F, [[s0, h0, -w], [s0, h0, w], [s1, h1, w], [s1, h1, -w]], [0, 1, 0], C['#e6dccb'], 51); for (const o of [-w, w]) { const d = Math.sign(o), u0 = i < 2 || i > n - 3 ? -.6 : h0 - .34, u1 = i < 1 || i > n - 4 ? -.6 : h1 - .34; K.q(F, [[s0, Math.min(u0, h0), o], [s0, h0 + .06, o], [s1, h1 + .06, o], [s1, Math.min(u1, h1), o]], [0, 0, d], c, 40); for (const hr of [.95, .5]) K.q(F, [[s0, h0 + hr, o], [s0, h0 + hr + .07, o], [s1, h1 + hr + .07, o], [s1, h1 + hr, o]], [0, 0, d], C['#2c2624']); K.box(F, s0 - .03, s0 + .03, h0, h0 + 1, o - .03, o + .03, C['#2c2624'], 15, '+tb'); K.q(F, [[s0, h0 + .06, o], [s0, h0 + .12, o], [s1, h1 + .95, o], [s1, h1 + .89, o]], [0, 0, d], C['#2c2624']); } } }
  // planter islands: blue tiled walls, boulders, low plants
  for (const [u, v, r, k] of [[11, 24.5, 3.1, 1.5], [30, 22, 2.3, 1.3], [24, 28, 2, 1.2]]) { const E2 = ccw(ell(...P(u, v), r * k, r, a0 + u, 22)); E2.forEach((p, i) => { const F = K.F(p, E2[(i + 1) % 22], y); K.box(F, -.02, F.l + .02, -.6, .42, -.1, .1, C['#3f8fb0'], 41, 's'); rock(K, p[0], p[1], y + .5, .3 + rnd(i, u) * .16, i); }); K.cap(E2, y + .4, C['#8a7a55'], 55); for (let i = 0; i < 9; i++) { const t = i * 2.4, m = r * .55 * Math.sqrt(rnd(i, u + 3)) + .2, [x, z] = P(u, v); K.geo(new T3.IcosahedronGeometry(.42, 1), M4(x + Math.cos(t) * m * k, y + .7, z + Math.sin(t) * m, 0, t), C[['#7c8b45', '#8f7f45', '#5f7a3a'][i % 3]], 54); } }
  // three tall palms in their white planter, clipped shrubs, lamps, loungers, big trees at the open end
  { const [x, z] = P(3.6, 1.4), E3 = ccw(ell(x, z, 2.5, 1.7, a0, 20)); E3.forEach((p, i) => { const F = K.F(p, E3[(i + 1) % 20], groundH(x, z)); K.box(F, -.02, F.l + .02, -.2, .55, -.18, .1, C['#f4f1e8'], 15, 's'); }); lawn(K, E3, .45, C['#8a7a55'], 55, 6); for (const [a, c] of [[-1.3, .2], [.1, -.4], [1.4, .3]]) palm(x + U[0] * a + V[0] * c, z + U[1] * a + V[1] * c); }
  for (const [u, v] of [[37, 9], [30, 4], [18, -.5], [33, 33], [13, 39.5], [46, 12], [50, 19], [27, 38], [3, 40]]) { const p = P(u, v); if (free(...p, 1)) palm(...p); }
  for (const [u, v] of [[41, 6], [44, 17], [52, 11], [55, 17], [39, 21], [34, 38], [48, 6]]) { const p = P(u, v); if (free(...p, 1.4)) tree(...p); }
  for (const [u, v, r] of [[6, .4, .9], [10, -1.4, 1], [14, -1.8, .8], [24, .5, 1], [28, 1.8, .8], [35, 6, 1.1], [35, 24, .9], [30, 40, 1], [22, 41, .9], [17, 40.5, 1.1], [8, 41, .9], [35, 30, .9]]) { const [x, z] = P(u, v); if (free(x, z, .6)) { ball(K, x, z, r, 1.05, '#486332'); hashWall([x - .4, z], [x + .4, z]); } }
  for (const [u, v] of [[20, -.8], [33, 3.6], [32, 36], [11, 40.6]]) boug(...P(u, v));
  for (const [u, v] of [[4, 6], [12, 2], [27, 3.6], [36, 13], [33, 27], [16, 36], [5, 34]]) { const p = P(u, v); lamp(K, ...p); }
  for (let i = 0; i < 9; i++) { const t = 3.3 + i * .27, u = cu + Math.cos(t) * 18, v = cv + Math.sin(t) * 14.6, p = P(u, v); if (u > 6 && v > 0) { W.beds.push([...p, Math.atan2(p[0] - P(cu, cv)[0], p[1] - P(cu, cv)[1]), 0]); } }
  // bird-of-paradise clumps on the lawn
  for (const [u, v] of [[8, 3.2], [40, 14], [30, 34]]) { const [x, z] = P(u, v), g = groundH(x, z); for (let i = 0; i < 18; i++) { const t = i * 2.399, r = .5 + rnd(i, u) * .6, h = 1 + rnd(i, v) * .6; K.beam([x, g, z], [x + Math.cos(t) * r, g + h, z + Math.sin(t) * r], .045, C['#4f7a3a']); if (i % 3 === 0) K.geo(new T3.ConeGeometry(.07, .3, 4), M4(x + Math.cos(t) * r, g + h + .12, z + Math.sin(t) * r, .7), C['#e8842a']); } } void b;
}

// along Danais Avenue: low white wall, hedge, name sign and flags
function street(K) {
  const a = [762.5, 1829], c = [738.6, 1869], F = K.F(a, c, 0), sgn = 1; void sgn; const out = F.nx > 0 ? 1 : -1;
  for (let s = 1; s < F.l - 1; s += 1.2) { const [x, z] = K.pt(F, s, 1.1 * out); if (free(x, z, .3)) W.street[4].push([Math.round(x * 10), Math.round(z * 10)]); } for (let s = 4; s < F.l; s += 9) { const [x, z] = K.pt(F, s, 1.4 * out); if (free(x, z, .4)) (s % 2 ? palm : boug)(x, z); }
  const x = 734.8, z = 1893.6; if (free(x, z, .8)) { const f = K.at(x, z, Math.atan2(.85, .5), 5, groundH(x, z)); K.box(f, 0, 5, -.4, 1.5, -.22, .22, C['#fbfaf5'], 40, '+b'); K.box(f, -.1, 5.1, 1.5, 1.62, -.3, .3, C[TILE], 8, '+'); for (const d of [0]) { void d; K.text(f, 2.5, .98, .25, .52, 'Neapolis University', { c: '#1f5f9f', w: 4.2 }); K.text(f, 2.5, .45, .25, .36, 'Pafos', { c: '#1f5f9f', w: 1.1 }); } hashWall(K.pt(f, 0, 0), K.pt(f, 5, 0)); }
  ['#274b9b', '#f3f2ee', '#1f6fb5'].forEach((k, i) => { const X = 738.6 + i * 1.1, Z = 1876.5 - i * 1.9; if (!free(X, Z, .3)) return; const y = groundH(X, Z); K.column(X, Z, y, y + 7.5, .05, C['#e9e9e6']); K.geo(new T3.PlaneGeometry(1.6, 1, 4, 1), M4(X + .85, y + 6.9, Z, 0, .25), C[k]); if (i === 1) K.geo(new T3.CircleGeometry(.24, 10), M4(X + .85, y + 6.95, Z + .02, 0, .25), C['#d98a2b']); });
}

// ---- next door: the porch of the Veronica Hotel, the corner taverns
export function neighbours({ realQ, kit }) {
  const of = (bi, f) => { const q = realQ.find(e => e.bi === bi); if (q) f(kit(q), q); };
  of(4909, (K, q) => {                                                     // sand coloured fascia on square stone columns
    const P = ccw(q.p), F = fronts(K, P, q.base).filter(f => f.nx * -.6 + f.nz * -.8 > .6).sort((a, c) => c.l - a.l)[0], m = F.l / 2, w = Math.min(24, F.l - 1), D = 3.4, g = groundH(...K.pt(F, m, D)) - q.base, y = 3.7; K.sd = .4; K.box(F, m - w / 2, m + w / 2, y, y + 1.15, .1, D, C['#d9b981'], 51, ''); for (let i = 0; i <= 5; i++) { const s = m - w / 2 + .5 + i * (w - 1.9) / 5; K.box(F, s, s + .9, g - .4, y, D - 1, D - .1, C['#c9b088'], 41, '+tb'); }
    K.text(F, m + 2, y + .58, D + .03, .78, 'Veronica Hotel', { c: '#ffffff', w: 6.4 }); for (const s of [m - 4.5, m + 1.5]) { for (let i = 0; i < 4; i++) K.box(F, s, s + 2.6, g - .3, g + .16 * (4 - i), .1, .5 + i * .32, C['#2b2d30'], 15, ''); } for (const s of [-10, -4, 5, 11]) { const [x, z] = K.pt(F, m + s, D + 2); if (free(x, z, 1)) palm(x, z); } });
  of(4845, (K, q) => {                                                     // Romeos: a curved cream corner with a long lettered fascia and a low stone wall
    const P = ccw(q.p), kindOf = F => F.nx > .7 ? 0 : F.nz < -.7 ? 1 : F.nz > .7 ? 2 : 3, FR = fronts(K, P, q.base).filter(F => kindOf(F) < 3).sort((a, c) => kindOf(a) - kindOf(c)); FR.slice(0, 3).forEach((F, i) => { const D = 1.9, y = 3.05, g = Math.max(0, groundH(...K.pt(F, F.l / 2, D)) - q.base); for (const [x, z] of [K.pt(F, F.l / 2, D + 1)]) if ((nearRoad(x, z, 7)?.k ?? 9) < .3 || hitWalls(x, z, .4)) return; const c = C['#ead3a4']; K.sd = .3;
      K.box(F, 0, F.l, y, y + 1, .02, D, c, 40); K.box(F, 0, F.l, g - .5, g + .75, D - .3, D, C['#cdb288'], 41, ''); for (let k = 0, n = Math.max(2, Math.round(F.l / 3.4)); k <= n; k++) { const s = Math.min(F.l - .3, k * F.l / n); K.box(F, s, s + .28, g, y, D - .3, D, C[k % 2 ? '#4a2f22' : '#ead3a4'], 15, '+tb'); }
      K.text(F, F.l / 2, y + .5, D + .03, .72, ['CYPRUS  ROMEOS  TAVERN', 'CROCODILE PUB', 'PEGASUS PUB'][i], i === 1 ? { c: '#f2cf2e', bg: '#1b1c1e', w: 7 } : { c: '#4a2c20', f: '700 1em Georgia, serif', w: Math.min(F.l * .8, 11) }); }); });
  of(4855, (K, q) => { const F = fronts(K, ccw(q.p), q.base)[0]; K.sd = .3; K.box(F, F.l * .06, F.l * .5, 2.95, 3.95, .05, 1.6, C['#1d1e20'], 15); K.text(F, F.l * .36, 3.47, 1.64, .7, 'RIMINI  Resto·Bar', { c: '#e6d3a0', f: '700 1em Georgia, serif', w: 6.4 }); K.text(F, F.l * .15, 3.47, 1.64, .46, 'Pool Tables · Darts', { c: '#f2f2ee', f: 'italic 700 1em Georgia, serif', w: 4 }); K.box(F, F.l * .54, F.l * .94, 2.95, 3.85, .05, 1.5, C['#5b2f24'], 44); K.text(F, F.l * .74, 3.42, 1.54, .66, 'JUMANJI', { c: '#f0c23a', w: 4.4 }); });
}
