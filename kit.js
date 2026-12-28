// Facade kit: real openings, arches, balconies, shutters, stone, metal and tiled roofs, built on the mapped footprints.
// Everything is measured along the wall (s), up from the building's base (y) and out from the wall (o), in metres.
import * as THREE from './three.js';
import { W, drop, rnd, groundH, hitWalls, col, awnRoom } from './world.js';
import { crease } from './sti.js';

const soft = c => { const m = Math.max(...c); if (m < .3) return c; const l = c[0] * .3 + c[1] * .59 + c[2] * .11; return c.map(v => l + (v - l) * .8); };  // tone mapping adds saturation: take some out of the paints
export const C = new Proxy({}, { get: (t, k) => t[k] || (t[k] = soft(col(k))) });
export const TX = [];                                                     // lettering, drawn from one shared atlas
const arcN = 8;
export const area = P => { let a = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; }); return a / 2; };
export const ccw = P => area(P) < 0 ? [...P].reverse() : P;
export function inset(P, d) {                                             // move every side inwards by d (outwards when negative)
  const n = P.length, L = P.map((a, i) => { const q = P[(i + 1) % n], dx = q[0] - a[0], dz = q[1] - a[1], l = Math.hypot(dx, dz) || 1; return [a[0] - dz / l * d, a[1] + dx / l * d, dx / l, dz / l]; });
  return P.map((p, i) => { const a = L[(i + n - 1) % n], b = L[i], cr = a[2] * b[3] - a[3] * b[2]; if (Math.abs(cr) < .08) return [b[0], b[1]]; const t = ((b[0] - a[0]) * b[3] - (b[1] - a[1]) * b[2]) / cr; let x = a[0] + a[2] * t, z = a[1] + a[3] * t; const m = Math.hypot(x - p[0], z - p[1]), M = Math.abs(d) * 2.2; if (m > M) { x = p[0] + (x - p[0]) * M / m; z = p[1] + (z - p[1]) * M / m; } return [x, z]; });
}
export const fillet = (P, i, r, n = 10) => { const p = P[i], a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length], u = [a[0] - p[0], a[1] - p[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u), lv = Math.hypot(...v), k = Math.min(r, lu * .95, lv * .95), A = [p[0] + u[0] / lu * k, p[1] + u[1] / lu * k], B = [p[0] + v[0] / lv * k, p[1] + v[1] / lv * k], o = []; for (let j = 0; j <= n; j++) { const t = j / n; o.push([A[0] * (1 - t) ** 2 + 2 * p[0] * t * (1 - t) + B[0] * t * t, A[1] * (1 - t) ** 2 + 2 * p[1] * t * (1 - t) + B[1] * t * t]); } return o; };

const f4 = [0, 0, 0, 0], id4 = [0, 0, 0, 0], PLAIN = [1, 3, 1];            // v() takes the numbers out at once, so one list serves all corners
export class Kit {
  constructor(B) { this.B = B; this.sd = .5; }
  F(a, q, y) { const dx = q[0] - a[0], dz = q[1] - a[1], l = Math.hypot(dx, dz) || 1e-3; return { a, q, x: a[0], z: a[1], ux: dx / l, uz: dz / l, nx: dz / l, nz: -dx / l, l, y }; }
  // a frame standing free: centre, direction it faces (radians, 0 = north), width
  at(x, z, face, w, y) { const nx = Math.sin(face), nz = -Math.cos(face), ux = -nz, uz = nx; return { a: [x - ux * w / 2, z - uz * w / 2], x: x - ux * w / 2, z: z - uz * w / 2, ux, uz, nx, nz, l: w, y }; }
  pt(F, s, o) { return [F.x + F.ux * s + F.nx * o, F.z + F.uz * s + F.nz * o]; }
  q(F, P, N, c, k = 15, uv, d = [1, 3, 1]) { const nx = F.ux * N[0] + F.nx * N[2], nz = F.uz * N[0] + F.nz * N[2], B = this.B, n = P.length; f4[2] = k; f4[3] = this.sd; for (let i = 0; i < n; i++) { const p = P[i], t = uv ? uv[i] : p; f4[0] = t[0]; f4[1] = t[1]; id4[i] = B.v(F.x + F.ux * p[0] + F.nx * p[2], F.y + p[1], F.z + F.uz * p[0] + F.nz * p[2], nx, N[1], nz, c, f4, d); } if (n === 3) B.i.push(id4[0], id4[1], id4[2]); else B.quad(id4[0], id4[1], id4[2], id4[3]); }
  // the same for the usual rectangles, without a list for every corner: a town has millions of them. a..d: along, up and out of the wall for each corner, with its place in the pattern
  r(F, nx, ny, nz, c, k, d, a0, a1, a2, u0, v0, b0, b1, b2, u1, v1, c0, c1, c2, u2, v2, d0, d1, d2, u3, v3) {
    const B = this.B, x = F.x, y = F.y, z = F.z, ux = F.ux, uz = F.uz, ox = F.nx, oz = F.nz; f4[2] = k; f4[3] = this.sd;
    f4[0] = u0; f4[1] = v0; const a = B.v(x + ux * a0 + ox * a2, y + a1, z + uz * a0 + oz * a2, nx, ny, nz, c, f4, d); f4[0] = u1; f4[1] = v1; const b = B.v(x + ux * b0 + ox * b2, y + b1, z + uz * b0 + oz * b2, nx, ny, nz, c, f4, d);
    f4[0] = u2; f4[1] = v2; const e = B.v(x + ux * c0 + ox * c2, y + c1, z + uz * c0 + oz * c2, nx, ny, nz, c, f4, d); f4[0] = u3; f4[1] = v3; B.quad(a, b, e, B.v(x + ux * d0 + ox * d2, y + d1, z + uz * d0 + oz * d2, nx, ny, nz, c, f4, d));
  }
  front(F, s0, s1, y0, y1, o, c, k, d, u0 = 0, v0 = 0) { if (s1 - s0 < .01 || y1 - y0 < .01) return; const e = .004; s0 -= e; s1 += e; y0 -= e; y1 += e;   // neighbours overlap a little: no pinholes along the seams
    this.r(F, F.nx, 0, F.nz, c, k ?? 15, d || PLAIN, s0, y0, o, s0 - u0, y0 - v0, s0, y1, o, s0 - u0, y1 - v0, s1, y1, o, s1 - u0, y1 - v0, s1, y0, o, s1 - u0, y0 - v0); }
  side(F, s, y0, y1, o0, o1, c, k, dir, d, v0 = 0) { const w = Math.abs(o1 - o0); this.r(F, F.ux * dir, 0, F.uz * dir, c, k ?? 15, d || PLAIN, s, y0, o0, 0, y0 - v0, s, y1, o0, 0, y1 - v0, s, y1, o1, w, y1 - v0, s, y0, o1, w, y0 - v0); }
  flat(F, s0, s1, y, o0, o1, c, k, dir = 1) { const n = dir > 0 ? 0 : .95; this.r(F, F.nx * n, dir > 0 ? 1 : -.3, F.nz * n, c, k ?? 15, PLAIN, s0, y, o0, s0, o0, s0, y, o1, s0, o1, s1, y, o1, s1, o1, s1, y, o0, s1, o0); }
  box(F, s0, s1, y0, y1, o0, o1, c, k = 15, skip = '') { this.front(F, s0, s1, y0, y1, o1, c, k); if (!skip.includes('t')) this.flat(F, s0, s1, y1, o0, o1, c, k === 42 || k === 41 ? 15 : k, 1); if (!skip.includes('b')) this.flat(F, s0, s1, y0, o0, o1, c, 15, -1); if (!skip.includes('s')) { this.side(F, s0, y0, y1, o0, o1, c, k, -1); this.side(F, s1, y0, y1, o0, o1, c, k, 1); } if (skip.includes('+')) this.q(F, [[s0, y0, o0], [s0, y1, o0], [s1, y1, o0], [s1, y0, o0]], [0, 0, -1], c, k); }
  arc(h) { const m = (h.a + h.b) / 2, r = (h.b - h.a) / 2, y = h.d - h.arch, o = []; for (let i = 0; i <= arcN; i++) { const t = Math.PI * (1 - i / arcN); o.push([m + Math.cos(t) * r, y + Math.sin(t) * h.arch]); } return o; }
  // one wall panel with one opening (a..b along, c..d up; arch = rise of the curved head), its reveals D deep
  hole(F, s0, s1, y0, y1, h, o, c, k, D, rc = c, d) {
    this.front(F, s0, h.a, y0, y1, o, c, k, d); this.front(F, h.b, s1, y0, y1, o, c, k, d); this.front(F, h.a, h.b, y0, h.c, o, c, k, d); const sp = h.arch ? h.d - h.arch : h.d;
    if (h.arch) { const A = this.arc(h); for (let i = 0; i < arcN; i++) { const [p, q] = [A[i], A[i + 1]]; this.q(F, [[p[0], p[1], o], [p[0], y1, o], [q[0], y1, o], [q[0], q[1], o]], [0, 0, 1], c, k); const nx = -(q[1] - p[1]), ny = q[0] - p[0], l = Math.hypot(nx, ny); this.q(F, [[p[0], p[1], o], [p[0], p[1], o - D], [q[0], q[1], o - D], [q[0], q[1], o]], [-nx / l, -ny / l, 0], rc); } }
    else { this.front(F, h.a, h.b, h.d, y1, o, c, k, d); this.flat(F, h.a, h.b, h.d, o - D, o, rc, 15, -1); }
    this.side(F, h.a, h.c, sp, o - D, o, rc, k === 41 ? 41 : 15, 1); this.side(F, h.b, h.c, sp, o - D, o, rc, k === 41 ? 41 : 15, -1); if (h.c > y0 + .02) this.flat(F, h.a, h.b, h.c, o - D, o, rc, 15, 1);
  }
  pane(F, h, o, c, k = 43, mul = 1.2, tr = 0) { const H = h.d - h.c, n = Math.max(1, Math.round((h.b - h.a) / mul)), d = [(h.b - h.a) / n, tr, H]; if (h.arch) { const A = this.arc(h); for (let i = 0; i < arcN; i++) { const [p, q] = [A[i], A[i + 1]]; this.q(F, [[p[0], h.c, o], [p[0], p[1], o], [q[0], q[1], o], [q[0], h.c, o]], [0, 0, 1], c, k, [[p[0] - h.a, 0], [p[0] - h.a, p[1] - h.c], [q[0] - h.a, q[1] - h.c], [q[0] - h.a, 0]], [d[0], tr || h.d - h.arch - h.c, H + 1]); } } else this.front(F, h.a, h.b, h.c, h.d, o, c, k, d, h.a, h.c); }
  rail(F, s0, s1, y, o, t, c, y1 = 1) { if (t === 'solid') this.box(F, s0, s1, y, y + y1, o - .12, o, c, 40, '+b'); else if (t) { this.front(F, s0, s1, y, y + y1, o, c, t, undefined, s0, y); if (t === 49) this.box(F, s0, s1, y + y1 - .02, y + y1 + .08, o - .1, o + .08, c, 15, 's'); } }
  railS(F, s, o0, o1, y, t, c, dir) { if (!t || o1 - o0 < .1) return; if (t === 'solid') { this.side(F, s, y, y + 1, o0, o1, c, 40, dir); this.side(F, s - dir * .12, y, y + 1, o0, o1, c, 40, -dir); this.flat(F, Math.min(s, s - dir * .12), Math.max(s, s - dir * .12), y + 1, o0, o1, c, 15); } else this.side(F, s, y, y + 1, o0, o1, c, t, dir, undefined, y); }
  slab(F, s0, s1, y, d, c, th = .2) { this.box(F, s0, s1, y - th, y + .02, 0, d, c, 15); }
  shutters(F, h, o, c) { const w = Math.min(.62, (h.b - h.a) / 2 + .05); for (const [a, b] of [[h.a - w - .03, h.a - .03], [h.b + .03, h.b + w + .03]]) this.box(F, a, b, h.c, h.d - (h.arch || 0), o, o + .05, c, 45, 'tb'); }
  pergola(F, s0, s1, y, o0, o1, h, c, posts = 3.4) { const n = Math.max(1, Math.round((s1 - s0) / posts)); for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0 - .14) * i / n; for (const o of [o0 + .14, o1]) this.box(F, s, s + .14, y, y + h, o - .14, o, c, 15, '+tb'); } for (const o of [o0 + .15, o1]) this.box(F, s0 - .3, s1 + .3, y + h - .02, y + h + .18, o - .1, o, c, 15, '+'); this.flat(F, s0 - .2, s1 + .2, y + h + .2, o0 - .3, o1 + .4, c, 50, 1); }
  cap(P, y, c, k = 9) { const T = THREE.ShapeUtils.triangulateShape(P.map(q => new THREE.Vector2(...q)), []), B = this.B, o = P.map(q => B.v(q[0], y, q[1], 0, 1, 0, c, [q[0], q[1], k, this.sd], [1, 3, 1])); for (const t of T) B.i.push(o[t[0]], o[t[1]], o[t[2]]); }
  cope(P, y, c, o = .08, th = .14) { const n = P.length; for (let i = 0; i < n; i++) { const F = this.F(P[i], P[(i + 1) % n], 0); if (F.l > .15) { this.box(F, -o, F.l + o, y - th, y + .04, -.2, o, c, 15, 's'); this.front(F, 0, F.l, y - .8, y, -.2, c, 15); } } }
  // tiled roof around any outline: eaves out by e, rising r over a run of d, the middle left flat
  tiles(P, y, c, { e = .55, d = 4, r = 1.7, fas = '#f1efe9' } = {}) {
    for (let k = 0; k < 9 && d > .7; k++) { const u = area(inset(P, d)), v = area(inset(P, d * .75)); if (u > 0 && u < v && v < area(P)) break; d *= .8; }  // narrow wings: stop at the ridge
    const A = inset(P, -e), Bq = inset(P, d), n = P.length, ok = area(Bq) > 6; const ctr = P.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n], [0, 0]);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, F = this.F(A[i], A[j], y); if (F.l < .1) continue; const g = p => { const x = p[0] - F.x, z = p[1] - F.z; return [x * F.ux + z * F.uz, x * F.nx + z * F.nz]; }, u = ok ? g(Bq[i]) : g(ctr), v = ok ? g(Bq[j]) : u, L = Math.hypot(d + e, r), N = [0, .92, .4]; this.q(F, ok ? [[0, 0, 0], [u[0], r, u[1]], [v[0], r, v[1]], [F.l, 0, 0]] : [[0, 0, 0], [u[0], r, u[1]], [F.l, 0, 0]], N, c, 8, ok ? [[0, 0], [u[0], L], [v[0], L], [F.l, 0]] : [[0, 0], [u[0], L], [F.l, 0]]); this.front(F, 0, F.l, -.2, 0, 0, C[fas], 15); this.q(F, [[0, -.2, 0], [e, -.2, -e - .05], [F.l - e, -.2, -e - .05], [F.l, -.2, 0]], [0, -1, 0], C[fas]); }
    if (ok) this.cap(Bq, y + r, C['#c2b9aa']);
  }
  geo(g, M, c, k = 15) { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), w = new THREE.Vector3(), N3 = new THREE.Matrix3().getNormalMatrix(M); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); w.fromBufferAttribute(n, i).applyMatrix3(N3).normalize(); this.B.i.push(this.B.v(v.x, v.y, v.z, w.x, w.y, w.z, c, [v.x * .7 + v.z * .7, v.y, k, this.sd], [1, 3, 1])); } }
  column(x, z, y0, y1, r, c, r2 = r) { this.geo(new THREE.CylinderGeometry(r2, r, y1 - y0, 12, 1, true), new THREE.Matrix4().makeTranslation(x, (y0 + y1) / 2, z), c); }
  beam(a, b, r, c) { const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b), l = A.distanceTo(D); this.geo(new THREE.CylinderGeometry(r, r, l, 8, 1, true), new THREE.Matrix4().compose(A.clone().add(D).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.sub(A).normalize()), new THREE.Vector3(1, 1, 1)), c); }
  // lettering h metres tall, centred at s; bg = board colour, none for free-standing letters
  text(F, s, y, o, h, str, { c = '#ffffff', bg = null, f = '700 1em Arial, sans-serif', w, pad = .35, glow = .8, back = true } = {}) { TX.push({ F, s, y, o, h, str, c, bg, f, w, pad, glow }); if (bg && back) { const L = w || str.length * h * .34 + h; this.box(F, s - L / 2, s + L / 2, y - h / 2, y + h / 2, Math.max(0, o - .16), o - .01, C[bg], 15); } }

  // what guests leave out on a balcony: a table, chairs, towels over the rail
  lived(F, a, b, y, o0, o1, rail, r) {
    if (r > .46 || b - a < 1.5) return; const m = a + (b - a) * (.3 + r * .6), o = (o0 + o1) / 2, wood = C[r < .2 ? '#8a6a48' : r < .42 ? '#eeece6' : '#5b5650'], w = .24;
    this.box(F, m - .27, m + .27, y + .66, y + .7, o - .27, o + .27, wood, 15); this.box(F, m - .03, m + .03, y, y + .66, o - .03, o + .03, wood, 15, '+tb');
    for (const s of [-1, 1]) { const c = m + s * .62; if (c - w < a + .05 || c + w > b - .05) continue; this.box(F, c - w, c + w, y + .4, y + .46, o - .23, o + .23, wood, 15); this.box(F, c + s * .2, c + s * .25, y + .46, y + .9, o - .23, o + .23, wood, 15, '+b'); this.box(F, c - .2, c + .2, y, y + .4, o - .19, o + .19, wood, 47, '+tb'); }
    if (r < .17) { const c = C[['#3f8fb0', '#e8b04a', '#c9574a', '#f4f2ec'][Math.floor(r * 23.5)]], s = a + (b - a) * (.62 + r); this.front(F, s, Math.min(b - .1, s + .7), y + .38, y + 1.05, o1 + .07, c, 40); this.flat(F, s, Math.min(b - .1, s + .7), y + 1.05, o1 - .12, o1 + .07, c, 40); } void rail;
  }

  // ---- whole walls
  clear(F, s, d) { const [x, z] = this.pt(F, s, d + .9); return !hitWalls(x, z, .8); }
  cell(F, T, s0, s1, y0, y1, S, i, f, seed) {
    const w = s1 - s0, m = (s0 + s1) / 2, H = y1 - y0, wc = C[T.wc || S.wc], k = T.wk || S.wk || 40, fc = C[T.fc || S.fc || '#f0efeb'], t = T.t, D = T.D ?? .16; this.sd = rnd(seed, i * 7 + f * 131);
    if (t === 'plain' || w < .9) return this.front(F, s0, s1, y0, y1, 0, wc, k);
    if (t === 'win') { const hw = Math.min(T.w || 1.3, w - .5) / 2, c = y0 + (T.sill ?? .95), h = { a: m - hw, b: m + hw, c, d: Math.min(y1 - .28, c + (T.h || 1.3)), arch: T.arch || 0 }; this.hole(F, s0, s1, y0, y1, h, 0, wc, k, D, T.rc ? C[T.rc] : wc); this.pane(F, h, -D, fc, T.glass || 43, T.mul || .8, T.tr || 0); if (T.sh) this.shutters(F, h, 0, C[T.sh]); if (T.frame) { const g = C[T.frame], z = T.fw || .14, e = T.fd || .1; this.box(F, h.a - z, h.b + z, h.d, h.d + z, 0, e, g, 15); this.box(F, h.a - z, h.b + z, h.c - z, h.c, 0, e, g, 15); this.box(F, h.a - z, h.a, h.c, h.d, 0, e, g, 15, 'tb'); this.box(F, h.b, h.b + z, h.c, h.d, 0, e, g, 15, 'tb'); } else if (h.c > y0 + .3 && !T.arch) this.box(F, h.a - .08, h.b + .08, h.c - .08, h.c, 0, .07, C['#e9e5db'], 15, 'b'); if (T.rail) { this.rail(F, h.a - .1, h.b + .1, h.c, .25, T.rail, C[T.railc || '#26282c']); this.railS(F, h.a - .1, 0, .25, h.c, T.rail, C[T.railc || '#26282c'], -1); this.railS(F, h.b + .1, 0, .25, h.c, T.rail, C[T.railc || '#26282c'], 1); } return; }
    if (t === 'bal') {
      const hw = Math.min(T.w || 2, w - .5) / 2, h = { a: m - hw, b: m + hw, c: y0 + .06, d: Math.min(y1 - .3, y0 + (T.h || 2.25)), arch: T.arch || 0 }, d = T.d || 1.35, g = T.gap ?? .25, a = s0 + g, b = s1 - g, rc = C[T.railc || '#26282c'], sc = C[T.slab || '#efece4']; this.hole(F, s0, s1, y0, y1, h, 0, wc, k, D); this.pane(F, h, -D, fc, T.glass || 43, 1); if (T.sh) this.shutters(F, h, 0, C[T.sh]);
      if (T.open === false || !this.clear(F, m, d)) return; if (S.live) this.lived(F, a, b, y0, .1, d, T.rail, rnd(seed + 3, i * 11 + f * 5)); this.slab(F, a, b, y0, d, sc, T.th); this.rail(F, a, b, y0, d, T.rail || 12, rc); if (g > 0 || i === 0) this.railS(F, a, 0, d, y0, T.rail || 12, rc, -1); if (g > 0 || i === S._n - 1) this.railS(F, b, 0, d, y0, T.rail || 12, rc, 1); if (T.fin) this.side(F, a + .02, y0, y1 - .2, 0, d, wc, 40, 1); return;
    }
    if (t === 'log') {                                                    // balcony set into the building
      const p = T.pier ?? .3, d = T.d || 1.5, h = { a: s0 + p / 2, b: s1 - p / 2, c: y0 + (T.c || 0), d: y1 - (T.beam ?? .35), arch: T.arch || 0 }, bk = T.back ? C[T.back] : wc; this.hole(F, s0, s1, y0, y1, h, 0, wc, k, d, T.rc ? C[T.rc] : wc);
      const g = { a: h.a + (T.gl || .35), b: h.b - (T.gr || .35), c: h.c + .02, d: Math.min(h.d - .1, h.c + 2.3) }; this.front(F, h.a, g.a, h.c, h.d, -d, bk, 40); this.front(F, g.b, h.b, h.c, h.d, -d, bk, 40); this.front(F, g.a, g.b, g.d, h.d, -d, bk, 40); this.pane(F, g, -d, fc, T.glass || 43, 1.1); if (h.c < y0 + .02) this.flat(F, h.a, h.b, h.c + .01, -d, 0, C['#cfc6b6'], 15);
      if (S.live && h.c < y0 + .02) this.lived(F, h.a, h.b, h.c, -d, -.1, T.rail, rnd(seed + 3, i * 11 + f * 5)); if (T.scr) this.front(F, h.a, h.a + (h.b - h.a) * T.scr, h.c, h.d, -.04, C[T.scrc || '#f4f2ec'], 47); this.rail(F, h.a, h.b, h.c, T.ro ?? -.05, T.rail || 13, C[T.railc || '#f0efeb']); if (T.frame) { const e = T.fd || .3, z = T.fw || .18, q = C[T.frame]; this.box(F, h.a - z, h.b + z, h.d - .02, h.d + z, 0, e, q, 15); this.box(F, h.a - z, h.b + z, h.c - z, h.c + .02, 0, e, q, 15); this.box(F, h.a - z, h.a + .02, h.c, h.d, 0, e, q, 15, 'tb'); this.box(F, h.b - .02, h.b + z, h.c, h.d, 0, e, q, 15, 'tb'); } return;
    }
    if (t === 'ribbon') { const c = y0 + (T.sill ?? .9), d = y1 - (T.beam ?? .55), z = .3; this.front(F, s0, s1, y0, c, 0, wc, k); this.front(F, s0, s1, d, y1, 0, wc, k); this.flat(F, s0, s1, c, -z, 0, wc, 15); this.flat(F, s0, s1, d, -z, 0, wc, 15, -1); this.pane(F, { a: s0, b: s1, c, d }, -z, fc, T.glass || 43, T.mul || 1.2); if (T.pier !== 0) this.box(F, s0, s0 + (T.pier || .25), c, d, -z, T.po || 0, wc, 15, 'tb'); if (T.rail) this.rail(F, s0, s1, c, .02, T.rail, C[T.railc || '#26282c']); return; }
    if (t === 'glass') { const sp = T.sp ?? .5; this.front(F, s0, s1, y1 - sp, y1, .06, T.spc ? C[T.spc] : wc, T.spk || 15); this.pane(F, { a: s0, b: s1, c: y0, d: y1 - sp }, 0, fc, T.glass || 43, T.mul || 1.4, T.tr || 0); return; }
    if (t === 'louvre') { this.front(F, s0, s1, y0, y1, 0, wc, k); this.box(F, s0 + .15, s1 - .15, y0 + .25, y1 - .25, 0, .22, C[T.lc || '#7a5138'], 44); return; }
  }
  ground(F, S, yb, y1, g0, seed) {                                         // ground floor of one wall; g0 = pavement height
    const G = S.g || {}, wc = C[G.wc || S.wc], k = G.wk || S.wk || 40, l = F.l, n = Math.max(1, Math.round(l / (G.bay || S.bay || 4))), w = l / n, fc = C[G.fc || '#2b2a29'], c = Math.max(yb, g0 + .04), t = l < 2 || y1 - c < 2 ? 'plain' : G.t || 'win';
    for (let i = 0; i < n; i++) {
      const s0 = i * w, s1 = s0 + w, m = (s0 + s1) / 2; this.sd = rnd(seed + 9, i); let T = t, a0 = s0; if (G.alt && i % G.alt[0] === G.alt[1]) T = G.alt[2];
      if (T === 'plain') this.front(F, s0, s1, yb, y1, 0, wc, k);
      else if (T === 'arch' || T === 'arcade') { const hw = Math.min(G.w || 3, w - .7) / 2, d = Math.min(y1 - .35, c + (G.h || 3)), h = { a: m - hw, b: m + hw, c, d, arch: Math.min(G.rise ?? hw, d - c - 1) }, D = T === 'arcade' ? 2.4 : .35; this.hole(F, s0, s1, yb, y1, h, 0, wc, k, D); if (T === 'arcade') { this.flat(F, h.a, h.b, c + .01, -D, 0, C['#c8b89a'], 15); this.front(F, h.a, h.b, c + 2.4, y1, -D, wc, 40); this.pane(F, { a: h.a, b: h.b, c, d: Math.min(c + 2.4, h.d) }, -D, fc, 43, 1.1, 2); } else this.pane(F, h, -D, fc, 43, 1.1); if (G.sill) this.box(F, h.a - .1, h.b + .1, c, c + .5, -.3, .05, wc, k, 'b'); }
      else if (T === 'glass') { const p = G.pier ?? .35, h = { a: s0 + p / 2, b: s1 - p / 2, c, d: Math.min(y1 - .2, c + (G.h || 2.9)) }; this.hole(F, s0, s1, yb, y1, h, 0, wc, k, .3); this.pane(F, h, -.3, fc, 43, G.mul || 1.3, 2.2); }
      else if (T === 'shop') { this.front(F, s0, s1, yb, c, 0, wc, k); this.front(F, s0, s1, c, Math.max(c + 3, y1), 0, wc, 20 + (G.st ?? 6), [w, y1, 1], s0, c); }
      else if (T === 'garage') { const h = { a: s0 + .4, b: s1 - .4, c, d: Math.min(y1 - .3, c + 2.4) }; this.hole(F, s0, s1, yb, y1, h, 0, wc, k, .2); this.front(F, h.a, h.b, h.c, h.d, -.2, C['#b9b6ae'], 45); }
      else { const hw = Math.min(G.w || 1.2, w - .5) / 2, sill = G.sill ?? .9, h = { a: m - hw, b: m + hw, c: c + sill, d: Math.min(y1 - .25, c + sill + (G.h || 1.3)) }; if (h.d < h.c + .5) { this.front(F, s0, s1, yb, y1, 0, wc, k); continue; } this.hole(F, s0, s1, yb, y1, h, 0, wc, k, .16); this.pane(F, h, -.16, fc, 43, .8); if (G.sh) this.shutters(F, h, 0, C[G.sh]); }
      if (G.perg && i === 0) { }
    }
    if (G.band) this.box(F, -.02, l + .02, y1 - (G.bh || .5), y1 + (G.bu || 0), 0, G.bd || .35, C[G.band], G.bk || 15);
    if (G.awn && l > 5) for (let i = 0; i < n; i++) { const s0 = i * w + .15, s1 = s0 + w - .3, D = Math.min(G.awd || 1.8, awnRoom(this.pt(F, s0, 0), this.pt(F, s1, 0))), y = Math.min(y1 - .2, c + 3); if (D < .5 || !this.clear(F, (s0 + s1) / 2, D)) continue; this.sd = .7; this.q(F, [[s0, y, 0], [s0, y - .5, D], [s1, y - .5, D], [s1, y, 0]], [0, .97, .25], C[G.awn], 14); this.front(F, s0, s1, y - .75, y - .5, D, C[G.awn], 14); }
    if (G.perg && l > 6 && this.clear(F, l / 2, 2.6)) this.pergola(F, .5, l - .5, c, .1, 2.6, 2.7, C[G.perg]);
  }
  // S: fl floors, gh ground-floor height, fh floor height, t(i,n,f,e) or t object = what each bay is
  face(F, S, o) {
    const { yb, g0 = 0, bi = 0, e = 0, cheap, y1 = S.gh + (S.fl - 1) * S.fh } = o, top = y1 + (S.par ?? .8), l = F.l, wc = C[S.wc]; let y = S.gh; const seed = bi * 13 + e;
    if (l < .02) return; if (o.units) { y = Math.max(y, o.units); if (y > S.gh + .01) this.front(F, 0, l, S.gh, y, 0, wc, 40); } else if (l < 1.3 || S.g === 'same') this.front(F, 0, l, yb, y, 0, S.g && S.g.wc ? C[S.g.wc] : wc, S.g && S.g.wk || S.wk || 40); else if (cheap) { this.sd = rnd(bi, 5) * .8; this.front(F, 0, l, yb, y, 0, S.g && S.g.wc ? C[S.g.wc] : wc, 1, [l / Math.max(1, Math.round(l / 3.6)), S.gh, 1], 0, 0); } else this.ground(F, S, yb, S.gh, g0, seed);
    const n = S._n = Math.max(1, Math.round(l / (S.bay || 3.6))), w = l / n;
    for (let f = 1; f < S.fl; f++) { const y0 = S.gh + (f - 1) * S.fh, y2 = y0 + S.fh; if (y2 < y + .3) continue; if (cheap || l < 1.6) { this.sd = rnd(bi, 5) * .8; this.front(F, 0, l, Math.max(y0, y), y2, 0, wc, l < 1.6 ? S.wk || 40 : 1, [w, S.fh, S.fl], 0, y0 - S.fh * f); continue; }
      for (let i = 0; i < n; i++) { let T = typeof S.t === 'function' ? S.t(i, n, f, e, l) : S.t; if (y0 < y - .3) T = { t: 'plain' }; this.cell(F, T, i * w, i * w + w, Math.max(y0, y0 < y - .3 ? y : y0), y2, S, i, f, seed); } }
    this.front(F, 0, l, Math.max(y1, y), top, 0, C[S.pc || S.wc], S.pk || S.wk || 40);
    if (S.band) for (let f = 1; f < S.fl + (S.band.top ? 1 : 0); f++) { const yy = S.gh + (f - 1) * S.fh; if (yy > y - .2) this.box(F, -.03, l + .03, yy - .12, yy + .1, 0, S.band.d || .09, C[S.band.c || '#f4f2ec'], 15, 's'); }
  }
  mass(P, base, S, o = {}) {                                               // a complete building block on any outline
    P = ccw(P); const n = P.length, y1 = S.gh + (S.fl - 1) * S.fh, top = y1 + (S.par ?? .8), lo = o.lo ?? -.6; for (let i = 0; i < n; i++) { const F = this.F(P[i], P[(i + 1) % n], base), e = o.e0 ? o.e0 + i : i, m = this.pt(F, F.l / 2, 1); if (F.l < .02) continue; const ex = o.edge?.(i, F) || {}, g0 = o.g0 ?? (Math.max(groundH(...this.pt(F, 0, 1)), groundH(...this.pt(F, F.l, 1))) + (W.up ? .3 : 0) - base); if (S.vary && F.l > 22 && !ex.units && !ex.S) { const m = Math.round(F.l / 15), a = P[i], q = P[(i + 1) % n], at = t => [a[0] + (q[0] - a[0]) * t, a[1] + (q[1] - a[1]) * t]; for (let j = 0; j < m; j++) { const V = { ...S, ...S.vary[(j + e * 2) % S.vary.length] }, G = this.F(at(j / m), at((j + 1) / m), base); this.face(G, V, { yb: lo, g0: Math.min(g0, S.gh - 2.2), bi: o.bi || 0, e: e * 7 + j, ...ex }); this.box(G, -.12, .12, 0, y1 + (V.par ?? .8), 0, .1, C[V.wc], 40, 'b'); } } else this.face(F, ex.S || S, { yb: lo, g0: Math.min(g0, S.gh - 2.2), bi: o.bi || 0, e, ...ex }); }
    if (S.tile) { const T = S.tile; this.tiles(P, base + top, C[T.c || '#b9623a'], T); } else { this.cap(P, base + y1 + .05, C[S.rc || '#cbc6bb']); this.cope(P, base + top, C[S.cor || '#f3f1ea'], S.co ?? .08, S.ct ?? .14); }
    return base + (S.tile ? top + (S.tile.r || 1.7) : y1);
  }
}

// ---------- lettering atlas
export function buildText(scene) {
  if (!TX.length) return; const S = W.lite ? 1024 : W.phone ? 1536 : 2048, R = W.lite ? 32 : W.phone ? 48 : 64, cv = document.createElement('canvas'); cv.width = S; cv.height = S * 2; const g = cv.getContext('2d', { willReadFrequently: true }); g.textBaseline = 'middle'; g.textAlign = 'center'; let x = 0, y = 0; const seen = new Map(), P = [], U = [], N = [], I = [];
  for (const t of TX) {
    const key = [t.str, t.c, t.bg, t.f, t.w && (t.w / t.h).toFixed(2)].join('|'); let u = seen.get(key);
    if (!u) { const px = Math.round(R * (t.bg ? .62 : .9)), f = t.f.replace('1em', px + 'px'); g.font = f; const tw = g.measureText(t.str).width + R * t.pad; let w = Math.min(S, Math.ceil(t.w ? t.w / t.h * R : tw)); if (x + w > S) { x = 0; y += R + 2; } if (y + R > S * 2) { console.warn('atlas full', t.str); continue; }
      if (t.bg) { g.fillStyle = t.bg; g.fillRect(x, y, w, R); } g.save(); g.beginPath(); g.rect(x, y, w, R); g.clip(); g.font = f; g.fillStyle = Array.isArray(t.c) ? t.c[0] : t.c; const sq = Math.min(1, (w - 6) / Math.max(1, tw - R * t.pad)); g.translate(x + w / 2, y + R / 2 + 2); g.scale(sq, 1);
      if (Array.isArray(t.c)) { let tot = g.measureText(t.str).width, cx = -tot / 2; g.textAlign = 'left'; [...t.str].forEach((ch, i) => { g.fillStyle = t.c[i % t.c.length]; g.fillText(ch, cx, 0); cx += g.measureText(ch).width; }); g.textAlign = 'center'; } else g.fillText(t.str, 0, 0); g.restore(); u = [x / S, 1 - y / S / 2, (x + w) / S, 1 - (y + R) / S / 2, w / R]; x += w + 2; seen.set(key, u); }
    const F = t.F, h = t.h, w = t.w || h * u[4], i = P.length / 3, v = (s, yy, a, b) => { P.push(F.x + F.ux * s + F.nx * t.o, F.y + yy, F.z + F.uz * s + F.nz * t.o); N.push(F.nx, 0, F.nz); U.push(a, b); };
    // seen from outside, "along the wall" runs to the viewer's right-hand side or left depending on winding: keep the text readable
    const flip = -1; v(t.s - flip * -w / 2, t.y - h / 2, u[2], u[3]); v(t.s - flip * -w / 2, t.y + h / 2, u[2], u[1]); v(t.s + flip * -w / 2, t.y + h / 2, u[0], u[1]); v(t.s + flip * -w / 2, t.y - h / 2, u[0], u[3]); I.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.setIndex(I);
  const tx = drop(new THREE.CanvasTexture(cv), cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; W.txMat = new THREE.MeshLambertMaterial({ map: tx, alphaTest: .45, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: 0 }); const m = new THREE.Mesh(G, W.txMat); m.userData.still = true; scene.add(m);
}
// a boulder worn by the sea: a ball cut by a few blunt planes, then dented. Smooth where it is worn, crisp only at the sharp cuts
export function boulder(detail, seed, deg = 38) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, h = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7 + seed * 74.7) * 43758.5453; return s - Math.floor(s); }, v = new THREE.Vector3(), cut = [];
  for (let i = 0; i < 9; i++) { const y = h(i, 1) * 1.7 - .7, a = h(i, 2) * 6.283, r = Math.sqrt(Math.max(0, 1 - y * y)); cut.push([new THREE.Vector3(r * Math.cos(a), y, r * Math.sin(a)).normalize(), .62 + h(i, 3) * .26]); }
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let r = 1; for (const [n, d] of cut) { const c = v.dot(n); if (c > .05) r = Math.min(r, d / c); }
    r *= 1 + .07 * Math.sin(v.x * 4.1 + seed) * Math.sin(v.z * 3.7 + seed * 2.3) + .035 * Math.sin(v.x * 9.3 + v.y * 7.1 + seed) * Math.sin(v.z * 8.9 - v.y * 5.3); p.setXYZ(i, v.x * r, v.y * r, v.z * r); }
  g.deleteAttribute('normal'); g.deleteAttribute('uv'); return crease(g, deg);
}
