// The seafront off Poseidonos Avenue: Antasia Beach Club, with its two curved concrete decks, and the Soho Resort towers.
import * as THREE from './three.js';
import { W, groundH, nearRoad, hitWalls, hashWall, isLand, rnd } from './world.js';
import { C, inset, ccw } from './kit.js';
import { soho, SD, SF } from './sites.js';

const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
W.deck = []; W.shade = []; W.beds = [];                                    // set tables, square parasols and sunbeds that stand on these buildings: [x, z, turn, kind, height]

// closed smooth outline through a few points
export function smooth(P, n = 6) { const o = [], m = P.length; for (let i = 0; i < m; i++) { const [a, b, c, d] = [-1, 0, 1, 2].map(k => P[(i + k + m) % m]); for (let j = 0; j < n; j++) { const t = j / n, f = k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); o.push([f(0), f(1)]); } } return ccw(o); }
const normals = P => P.map((p, i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length], x = b[1] - a[1], z = a[0] - b[0], l = Math.hypot(x, z) || 1; return [x / l, z / l]; });
// carry a profile [out, up] round an outline, shaded smoothly
export function loft(K, P, prof, c, k = 40, wrap = true) {
  const N = normals(P), n = P.length, R = prof.map(([o, y], j) => { const a = prof[Math.max(0, j - 1)], b = prof[Math.min(prof.length - 1, j + 1)], dx = b[1] - a[1], dy = a[0] - b[0], l = Math.hypot(dx, dy) || 1; let s = 0; return P.map((p, i) => { if (i) s += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]); return K.B.v(p[0] + N[i][0] * o, y, p[1] + N[i][1] * o, N[i][0] * dx / l, dy / l, N[i][1] * dx / l, c, [s, y, k, K.sd], [1, 3, 1]); }); });
  for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < (wrap ? n : n - 1); i++) K.B.quad(R[j][i], R[j + 1][i], R[j + 1][(i + 1) % n], R[j][(i + 1) % n]);
}
// glass, rails or panels standing on an outline
function skin(K, P, y0, y1, c, k, bay = 1.5, o = 0) { const n = P.length; let s = 0; const Q = o ? inset(P, -o) : P; for (let i = 0; i < n; i++) { const F = K.F(Q[i], Q[(i + 1) % n], 0); K.front(F, 0, F.l, y0, y1, 0, c, k, [bay, 2.4, y1 - y0], -s, y0); s += F.l; } }
const lid = (K, P, y, c, k = 9) => K.cap(P, y, c, k);
const under = (K, P, y, c) => { const T = THREE.ShapeUtils.triangulateShape(P.map(q => new THREE.Vector2(...q)), []), o = P.map(q => K.B.v(q[0], y, q[1], 0, -1, 0, c, [q[0], q[1], 15, K.sd], [1, 3, 1])); for (const t of T) K.B.i.push(o[t[0]], o[t[2]], o[t[1]]); };

export function antasia(K, q) {
  const A = [250.5, 1743], B = [283.5, 1797.5], L = Math.hypot(B[0] - A[0], B[1] - A[1]), u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], n = [-u[1], u[0]], at = (s, o) => [A[0] + u[0] * s + n[0] * o, A[1] + u[1] * s + n[1] * o], out = P => smooth(P.map(p => at(...p)));
  let y = -9; for (let s = 4; s < L; s += 6) y = Math.max(y, groundH(...at(s, .5))); y += .12; const con = C['#b9b2a8'], pale = C['#cbc5bb'], white = C['#f4f2ee'], bronze = C['#5a4334'], floor = C['#a59d92']; K.sd = .37;
  const lower = out([[1, .6], [12, .8], [30, .8], [50, .8], [61, 1.6], [57, 8], [48, 11.5], [38, 13.5], [29, 18], [19, 20.5], [9, 17], [3, 9]]), glass = out([[8, 1.6], [20, 1.4], [36, 1.4], [50, 2], [47, 6.2], [38, 8], [28, 10.8], [18, 12], [10, 9]]), upper = out([[2.5, .4], [14, -.6], [30, -.4], [46, .1], [56, 1.6], [53, 7.6], [43, 10.2], [34, 12], [26, 16.2], [16, 17], [7, 12.6], [3, 6]]), canopy = out([[17, 2.2], [28, 1.6], [40, 2], [50, 3], [48.5, 7], [41, 8.6], [33, 10.4], [25, 13.4], [17.5, 12.6], [15, 7]]);
  // sea terrace on its curved concrete wall
  let lo = 9; for (const p of lower) lo = Math.min(lo, groundH(...p)); lid(K, lower, y, floor, 51); loft(K, lower, [[.5, lo - 1.4], [.34, y - .4], [.12, y + .5], [.06, y + .98], [-.12, y + 1.02], [-.2, y + .96], [-.2, y]], con, 51);
  // glazed restaurant, round concrete columns, dark soffit
  skin(K, glass, y, y + 3.75, C['#4b4038'], 43, 2.3); const y1 = y + 3.75; under(K, inset(upper, 1.2), y1, C['#a79f94']);
  for (const [s, o] of [[10, 14.2], [19, 15.4], [28, 13], [36, 10], [45, 8.2], [53, 5.2]]) { const [x, z] = at(s, o); K.column(x, z, y, y1, .42, pale); K.geo(new THREE.CylinderGeometry(1.15, .42, .8, 20, 1, true), M4(x, y1 - .4, z), pale); }
  // the sweeping upper deck: a thick lip that swells and curls over, glass on top
  const y2 = y1 + .62; loft(K, upper, [[-1.7, y1], [-.8, y1 + .05], [.15, y1 + .3], [.62, y1 + .78], [.6, y1 + 1.18], [.36, y1 + 1.36], [.1, y1 + 1.3], [0, y2]], pale, 51); lid(K, upper, y2, C['#a88b69'], 14); skin(K, upper, y1 + 1.32, y1 + 1.95, C['#dfe7ea'], 13, 1.4, -.1);
  // white mushroom columns under a thin scalloped roof
  const y3 = y2 + 3.35, stem = new THREE.LatheGeometry([[.2, 0], [.17, .8], [.18, 1.7], [.27, 2.4], [.52, 2.95], [1.05, 3.24], [1.5, 3.33]].map(p => new THREE.Vector2(...p)), 22); for (const [s, o] of [[20, 4.2], [20.5, 10.6], [27.5, 3.6], [27.5, 10.4], [35, 3.8], [35.5, 8.4], [42.5, 4], [43.5, 7], [48, 4.8]]) { const [x, z] = at(s, o); K.geo(stem.clone(), M4(x, y2, z), white); }
  const N = canopy.length, scal = canopy.map((p, i) => { const c = canopy.reduce((a, r) => [a[0] + r[0] / N, a[1] + r[1] / N], [0, 0]), d = [p[0] - c[0], p[1] - c[1]], l = Math.hypot(...d), w = 1 + .5 * Math.abs(Math.sin(i / N * Math.PI * 9)) / l * 1.2; return [c[0] + d[0] * w, c[1] + d[1] * w]; }); lid(K, scal, y3 + .2, white); under(K, scal, y3, white); loft(K, scal, [[0, y3], [.07, y3 + .1], [0, y3 + .2]], white);
  // bronze ribbon stair winding up to the lookout
  { const [cx, cz] = at(8.6, 6.6), T = 46, turn = 1.85, r = 2.5, H = 6.9, P = i => { const t = i / T, a = t * turn * Math.PI * 2 + 1.1, R = r + (t > .86 ? (t - .86) * 3 : 0); return [Math.cos(a) * R, y + .2 + (y2 - y + H - .5) * Math.min(1, t * 1.08), Math.sin(a) * R, a]; };
    const rib = (rad, h0, h1) => { for (let i = 0; i < T; i++) { const a = P(i), b = P(i + 1), k0 = rad / r, v = (p, h) => K.B.v(cx + p[0] * k0, p[1] + h, cz + p[2] * k0, Math.cos(p[3]), 0, Math.sin(p[3]), bronze, [p[3] * r, h, 40, .4], [1, 3, 1]); K.B.quad(v(a, h0), v(b, h0), v(b, h1), v(a, h1)); } }; rib(r, -.25, 1.02); rib(1.35, -.25, .95);
    for (let i = 0; i < T; i++) { const p = P(i), m = M4(cx + p[0] * .77, p[1] - .06, cz + p[2] * .77, 0, -p[3], 0); K.geo(new THREE.BoxGeometry(1.16, .07, .42), m, C['#6b523f']); }
    K.column(cx, cz, y, y2 + H + .6, .16, bronze); const top = y2 + 3.55, ring = Array.from({ length: 26 }, (_, i) => [cx + Math.cos(i / 26 * 6.2832) * 3.1, cz + Math.sin(i / 26 * 6.2832) * 3.1]); void top; const R = ccw(ring), yt = y2 + H - .45; lid(K, R, yt, C['#8d765d'], 14); under(K, R, yt - .22, bronze); loft(K, R, [[0, yt - .22], [.1, yt - .1], [0, yt + .04]], bronze); skin(K, R, yt, yt + 1.05, C['#dfe7ea'], 13, 1.2);
    for (let i = 0; i < 30; i++) { const a = i / 30 * 5.2 + .4, b = (i + 1) / 30 * 5.2 + .4, h = t => yt + 1.2 + 1.25 * Math.sin((t - .4) / 5.2 * Math.PI) , p = t => [cx + Math.cos(t) * 3.1, h(t), cz + Math.sin(t) * 3.1]; K.beam(p(a), p(b), .13, bronze); } }
  // land side: curved wall with planting, a tall opening, the sail with the name
  { const F = K.F(at(L - 1, .3), at(1, .3), y), G = K.F(at(1, .3), at(L - 1, .3), y); void F; for (const f of [F.nx * n[0] + F.nz * n[1] < 0 ? F : G]) { K.front(f, 3, 21, -1.5, 3.7, .05, pale, 51); K.front(f, 27, f.l - 9, -1.5, 3.7, .05, pale, 51); K.pane(f, { a: 21, b: 27, c: 0, d: 3.2 }, -.2, C['#4b4038'], 43, 1.5); K.box(f, 20.6, 27.4, 3.1, 3.4, -.2, 2.2, white); for (let i = 0; i < 14; i++) { const [x, z] = K.pt(f, 4 + i * 1.2, .7); K.geo(new THREE.IcosahedronGeometry(.62, 1), M4(x, groundH(x, z) + .35, z, i, i, 0, 1, .8, 1), C[i % 3 ? '#5f7d3f' : '#74904b'], 54); }
      const S = 29.6, w = 6.6, pts = [[0, 0], [0, 3.1], [.25, 3.75], [.8, 4.15], [1.5, 4.2], [2.2, 3.95], [w, 1.55], [w, 0]]; for (const [o, d] of [[1.25, 1], [1.02, -1]]) { const ids = pts.map(([a, h]) => { const [x, z] = K.pt(f, S + (d > 0 ? a : a), o); return K.B.v(x, y + h - .1, z, f.nx * d, 0, f.nz * d, white, [a, h, 15, .4], [1, 3, 1]); }); for (let i = 1; i < pts.length - 1; i++) K.B.i.push(ids[0], ids[i], ids[i + 1]); } K.text(f, S + 2.55, 2.45, 1.29, 1, 'ANTASIA', { c: '#8a5b3c', f: '400 1em Arial, sans-serif', w: 4.4 }); K.text(f, S + 2.55, 1.6, 1.29, .5, 'restaurant', { c: '#8a5b3c', f: '400 1em Arial, sans-serif', w: 2.5 }); K.text(f, 24, 3.75, 1.9, .8, 'ANTASIA BEACH CLUB', { c: '#8a5b3c', f: '400 1em Arial, sans-serif', w: 7.4 }); } }
  // tables: under parasols by the sea wall, and up on the deck
  const turn = Math.atan2(n[0], n[1]); for (const [i, [s, o]] of [[6.5, 13.4], [11.5, 16.4], [17.5, 18], [23.5, 17], [29.5, 14.6], [35.5, 11.8], [41.5, 10.4], [47.5, 9.2], [53, 7.4]].entries()) { const [x, z] = at(s, o); W.deck.push([x, z, turn + i, i % 5, y]); W.shade.push([x, z, turn + .1 * i, 0, y]); }
  for (const [i, [s, o]] of [[13, 13.6], [16.5, 8], [24, 7.4], [24.2, 12.8], [31, 6], [31, 11], [39, 5.6], [39, 8.8], [46, 7.6], [51.5, 5]].entries()) W.deck.push([...at(s, o), turn + i * .7, (i * 2 + 1) % 5, y2]);
  // rows of white parasols and sunbeds along the sand
  for (let s = -58; s < 100; s += 5.2) for (let o = 4; o < 34; o += 4.6) { const [x, z] = at(s, o + 1.5 * Math.sin(s * .07)); if (s > -4 && s < 64 && o < 23 || !isLand(x, z) || !isLand(...at(s, o + 5)) || hitWalls(x, z, 2) || (nearRoad(x, z, 9)?.k ?? 9) < 2.4 || groundH(x, z) > y + .8) continue; W.shade.push([x, z, turn, 0]); for (const k of [-1, 1]) W.beds.push([x + u[0] * k * .85, z + u[1] * k * .85, turn, 0]); }
  hashWall(at(2, .2), at(21, .2)); hashWall(at(27, .2), at(58, .2));
}

// ---- Soho Resort: white balcony plates stacked between two full-height piers, terracotta walls behind, a louvred canopy at the foot
export function sohoResort(K, q) {
  void q; const wh = C['#f3f1ec'], cream = C['#e6e0d5'], red = C['#a5694c'], taupe = C['#8b8078'], dk = C['#3b3632'], gl = C['#c9dbe0'], deckC = C['#8a5a42'];
  const planter = (x, y, z, r) => { K.geo(new THREE.CylinderGeometry(.24, .18, .42, 8), M4(x, y + .21, z), C['#efece6']); K.geo(new THREE.IcosahedronGeometry(r, 1), M4(x, y + .42 + r * .7, z), C['#64803f'], 54); };
  const tower = (c, L, D, fl, seed) => {                                   // c: middle along the avenue; long front towards it
    const R = [[c - L / 2, D / 2], [c + L / 2, D / 2], [c + L / 2, -D / 2], [c - L / 2, -D / 2]], P = ccw(R.map(p => soho(...p))); let g = -9; for (const p of P) g = Math.max(g, groundH(...p)); g += .3; const gh = 5.4, fh = 3.25, H = gh + fl * fh, sides = P.map((p, i) => K.F(p, P[(i + 1) % 4], g)), long = sides.filter(F => F.l > D + 5), ends = sides.filter(F => F.l <= D + 5);
    P.forEach((p, i) => hashWall(p, P[(i + 1) % 4])); K.sd = .33;
    for (const F of long) {
      const front = F.nx * SF[0] + F.nz * SF[1] > 0, p0 = L * .215, p1 = L * .785, pw = 1.9;
      K.front(F, 0, L, -3, .05, 0, cream, 40); for (let i = 0, n = Math.round(L / 6); i < n; i++) { const w = L / n, h = { a: i * w + .7, b: i * w + w - .7, c: .1, d: 4.5 }; K.sd = rnd(seed, i); K.hole(F, i * w, i * w + w, .05, gh, h, 0, wh, 40, .35); K.pane(F, h, -.35, dk, 43, 1.55, 3.2); }
      for (const p of [p0, p1]) K.box(F, p - pw / 2, p + pw / 2, 0, H + 1.5, 0, front ? 3.3 : 2.4, wh, 40, 'b');
      for (let f = 0; f <= fl; f++) {
        const y = gh + f * fh, top = f === fl, o = front ? 2.6 : 2, eo = [3.7, 3.1, 4.1, 2.8][(f + seed) % 4], ex = top ? 2.4 : [2.7, 1.9, 3.1, 1.6][(f + seed) % 4];
        K.box(F, p0 + pw / 2, p1 - pw / 2, y - .42, y, 0, top ? 3.1 : o, wh, 15); if (!top) K.front(F, p0 + pw / 2, p1 - pw / 2, y, y + 1.02, o - .06, gl, 13);
        for (const s of [0, 1]) { const a = s ? p1 + pw / 2 : -ex, b = s ? L + ex : p0 - pw / 2; K.box(F, a, b, y - .46, y, top ? -4 : 0, top ? 4.2 : eo, wh, 15); if (!top) { K.front(F, a, b, y, y + 1.02, eo - .06, gl, 13); K.side(F, s ? b - .06 : a + .06, y, y + 1.02, -.1, eo - .06, gl, 13, s ? 1 : -1); } }
        if (top) continue; const n = 7, w = (p1 - p0 - pw) / n, z = y + fh - .42;
        for (let i = 0; i < n; i++) { const a = p0 + pw / 2 + i * w; K.sd = rnd(seed * 31 + f, i); K.front(F, a, a + .7, y, z, 0, wh, 40); K.pane(F, { a: a + .7, b: a + w - .7, c: y + .03, d: y + 2.55 }, 0, dk, 43, 1.25); K.front(F, a + .7, a + w - .7, y + 2.55, z, 0, wh, 40); K.front(F, a + w - .7, a + w, y, z, 0, wh, 40); if (i && i % 2 === 1) K.box(F, a - .09, a + .09, y, z, 0, o - .15, wh, 40, 'tb'); if (front || f < 5) K.lived(F, a + .2, a + w - .2, y, .2, o - .2, 13, rnd(seed + f * 3, i)); if (rnd(f, i + seed) < .16) { const [x, zz] = K.pt(F, a + .5, o - .5); planter(x, g + y, zz, .4); } }
        for (const [a, b] of [[0, p0 - pw / 2], [p1 + pw / 2, L]]) { K.sd = rnd(seed * 17 + f, a); const m = (b - a) * .3, in0 = a < 1 ? a + .15 : a + m, in1 = a < 1 ? b - m : b - .15; K.front(F, a, b, y, z, 0, red, 44); K.pane(F, { a: in0, b: in1, c: y + .03, d: y + 2.6 }, .05, dk, 43, 1.4); K.lived(F, a + .6, b - .6, y, .4, eo - .4, 13, rnd(seed + f * 7, a)); if (rnd(f + 40, a + seed) < .5) { const [x, zz] = K.pt(F, a < 1 ? b - 1 : a + 1, eo - .6); planter(x, g + y, zz, .55); } }
      }
      // recessed penthouse, then the big roof plate
      K.front(F, .2, L - .2, H, H + 1, -2.5, wh, 40); 
    }
    for (const F of ends) {                                                // taupe blade with a slot of glass, balconies turning the corner
      const W0 = F.l, a = W0 * .36, b = W0 * .64; K.front(F, 0, W0, -3, gh, 0, wh, 40);
      for (let f = 0; f < fl; f++) { const y = gh + f * fh, ex = [2.7, 1.9, 3.1, 1.6][(f + seed) % 4], z = y + fh - .42; for (const [u, v] of [[0, a], [b, W0]]) { K.sd = rnd(seed + f, u); K.front(F, u, v, y - .42, y + fh - .42, 0, red, 44); K.pane(F, { a: u + .4, b: v - .4, c: y + .03, d: y + 2.6 }, .05, dk, 43, 1.3); K.box(F, u, v, y - .46, y, 0, ex, wh, 15); K.front(F, u, v, y, y + 1.02, ex - .06, gl, 13); void z; } K.box(F, a, b, y - .1, y + .1, 0, .2, taupe, 15); }
      K.box(F, a, a + (b - a) * .42, 0, H + 3.4, 0, 3.6, taupe, 51); K.pane(F, { a: a + (b - a) * .42, b: a + (b - a) * .62, c: .3, d: H + .5 }, .5, dk, 48, 1.2, 3.25); K.box(F, a + (b - a) * .62, b, 0, H + 1.6, 0, 2.6, taupe, 51);
    }
    const slab = (d, y, t, c) => { const Q = inset(P, d); K.cap(Q, g + y + t, c); for (let i = 0; i < 4; i++) { const F = K.F(Q[i], Q[(i + 1) % 4], g); K.front(F, 0, F.l, y, y + t, 0, c, 15); } const T = Q.map(p => K.B.v(p[0], g + y, p[1], 0, -1, 0, c, [p[0], p[1], 15, .3], [1, 3, 1])); K.B.i.push(T[0], T[2], T[1], T[0], T[3], T[2]); };
    slab(-1.6, H + 1, .5, wh); slab(3.4, H + 1.5, 1.5, taupe); slab(2.6, H + 3, .22, wh);
    // white louvred canopy along the foot, on slim posts
    const F = long.find(e => e.nx * SF[0] + e.nz * SF[1] > 0), o0 = 3.3, o1 = 8.6, y = 4.85; K.box(F, -3, L + 3, y, y + .5, o1 - .3, o1, wh, 15); K.box(F, -3, L + 3, y, y + .5, 0, o0, wh, 15); for (let s = -3; s <= L + 3; s += (L + 6) / 11) K.box(F, s - .12, s + .12, y + .05, y + .45, o0, o1, wh, 15); for (let i = 0; i < 9; i++) K.box(F, -3, L + 3, y + .16, y + .34, o0 + .3 + i * .54, o0 + .5 + i * .54, wh, 15, 's'); for (let s = 2; s < L; s += (L - 4) / 6) K.box(F, s - .14, s + .14, -3, y, o1 - .55, o1 - .27, wh, 15, '+tb');
    return { F, g, H };
  };
  const A = tower(0, 52, 17, 15, 1), B = tower(71, 60, 16, 16, 2);
  K.text(A.F, 26, 5.75, 8.65, .95, 'SOHO RESORT', { c: '#6b4a34', f: '400 1em Arial, sans-serif', w: 8.5 }); K.text(B.F, 30, 5.75, 8.65, .95, 'SOHO RESORT', { c: '#6b4a34', f: '400 1em Arial, sans-serif', w: 8.5 });
  // the glass pavilion between them under a wide slatted roof
  { const P = ccw([[30, 13], [38.5, 13], [38.5, -9], [30, -9]].map(p => soho(...p))), g = Math.max(...P.map(p => groundH(...p))) + .2; for (let i = 0; i < 4; i++) { const F = K.F(P[i], P[(i + 1) % 4], g); hashWall(P[i], P[(i + 1) % 4]); K.front(F, 0, F.l, -3, .05, 0, cream, 40); K.pane(F, { a: 0, b: F.l, c: .05, d: 4.4 }, 0, C['#e9e6df'], 43, 1.6, 3.2); }
    const O = inset(P, -4.2); for (let i = 0; i < 4; i++) { const F = K.F(O[i], O[(i + 1) % 4], g); K.front(F, 0, F.l, 4.7, 5.2, 0, wh, 15); K.front(F, 0, F.l, 4.7, 5.2, -.3, wh, 15); if (F.l > 20) for (let s = .5; s < F.l; s += .55) K.box(F, s, s + .2, 4.85, 5.05, -4.2, -.3, wh, 15, 's'); } K.cap(inset(P, -.2), g + 5.2, C['#d6d2c9']); K.cap(P, g + 4.4, wh); for (const p of inset(P, -3.6)) K.column(p[0], p[1], g - 2, g + 4.8, .13, wh); }
  // timber terrace with tables and loungers, purple hedges, palms, lawns, the plaza and the pool
  const pave = (a0, a1, o0, o1, up, c, k) => { for (let a = a0; a < a1; a += 5) for (let o = o0; o < o1; o += 5) { const Q = [[a, o], [Math.min(a1, a + 5), o], [Math.min(a1, a + 5), Math.min(o1, o + 5)], [a, Math.min(o1, o + 5)]].map(p => soho(...p)), v = Q.map(p => K.B.v(p[0], groundH(...p) + up, p[1], 0, 1, 0, c, [(p[0] - 479) * SD[0] + (p[1] - 1716) * SD[1], (p[0] - 479) * SF[0] + (p[1] - 1716) * SF[1], k, .3], [1, 3, 1])); K.B.quad(...v); } };
  pave(-28, 104, 8, 18, .16, deckC, 44); pave(-24, 6, 24, 40, .14, C['#cfc6b6'], 51); pave(6, 12, 18, 44, .14, C['#cfc6b6'], 51); pave(-26, 26, -12, -9, .14, C['#cfc6b6'], 51); pave(-2, 2, -34, -12, .14, C['#cfc6b6'], 51); pave(-16, 26, -62, -36, .13, C['#9a7a5e'], 44);
  const face = Math.atan2(SF[0], SF[1]); for (let a = -25; a < 100; a += 3.4) { if (a > 5 && a < 13) continue; const [x, z] = soho(a, 13.8), y = groundH(x, z) + .17; if (Math.round(a / 3.4) % 3 === 0) W.shade.push([x, z, face, 0, y]); if (hitWalls(x, z, 1.4)) continue; W.deck.push([x, z, face + a, Math.abs(Math.round(a / 3.4)) % 5, y]); }
  const H = (a, o, fl) => { const p = soho(a, o); if ((nearRoad(...p, 9)?.k ?? 9) < 1 || hitWalls(...p, .7)) return; W.street[4].push([Math.round(p[0] * 10), Math.round(p[1] * 10)]); if (fl) W.trees.push([Math.round(p[0] * 10), Math.round(p[1] * 10), 3]); };
  for (let a = -28; a < 104; a += 1.15) { if (a > 4.5 && a < 13.5) continue; H(a, 19.2, Math.round(a) % 9 === 0); H(a, 20.2); } for (let o = -34; o < -13; o += 1.15) for (const a of [-3, 3]) H(a, o); for (let a = -26; a < 27; a += 1.15) if (Math.abs(a) > 3) { H(a, -13); H(a, -34.5); }
  const T = (a, o, k = 0) => { const p = soho(a, o); if ((nearRoad(...p, 9)?.k ?? 9) > 1 && !hitWalls(...p, 1.3)) W.trees.push([Math.round(p[0] * 10), Math.round(p[1] * 10), k]); };
  for (let a = -27; a < 104; a += 7.4) if (a < 4 || a > 14) T(a, 21.6); for (let a = 55; a < 112; a += 9) { T(a, 28.6); T(a, 46); } for (const [a, o] of [[-18, 28], [-10, 28], [-18, 36], [-10, 36], [-14, -20], [14, -20], [-14, -28], [14, -28], [40, -30], [52, -24], [66, -26], [80, -22], [36, -46], [48, -52]]) T(a, o, 1); for (const [a, o] of [[-20, -38], [30, -38], [30, -60], [-20, -60], [4, -64]]) T(a, o);
  for (let i = 0; i < 46; i++) { const a = -40 + rnd(i, 71) * 150, o = 50 + rnd(i, 72) * 38; T(a, o, i % 5 === 0 ? 0 : i % 5 === 4 ? 3 : 1); } for (let a = -40; a < 112; a += 1.15) if (Math.floor(a / 14) % 2) H(a, 52 + 3 * Math.sin(a * .08), Math.round(a) % 11 === 0);
  for (const [a0, a1, o0, o1] of [[-11, 8, -56, -44], [10, 17, -54, -47]]) { const P = ccw([[a0, o0], [a1, o0], [a1, o1], [a0, o1]].map(p => soho(...p))); let y = -9; for (const p of P) y = Math.max(y, groundH(...p)); y += .2; P.forEach((p, i) => { const F = K.F(p, P[(i + 1) % 4], y); K.box(F, -.3, F.l + .3, -1.4, .05, -.05, .7, C['#ece7dc'], 15, 's'); hashWall(p, P[(i + 1) % 4]); }); K.cap(P, y - .06, C['#3fb6d3'], 53); }
  for (let a = -12; a < 22; a += 2.4) for (const [o, t] of [[-41.6, 0], [-58.6, Math.PI]]) { const [x, z] = soho(a, o); if (hitWalls(x, z, .9)) continue; W.beds.push([x, z, face + t, 0]); if (Math.round(a / 2.4) % 2) { const [X, Z] = soho(a + 1.2, o); W.shade.push([X, Z, face, 0]); } }
}
