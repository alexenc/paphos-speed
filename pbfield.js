// The paintball field on the open plot south-east of the stadium roundabout: nets, bunkers, huts and the gate. Everything solid is a convex block,
// so that a paintball, a look and a step all meet the same shape. u runs across the field (east), v along it (south), in metres from its middle.
import * as THREE from './three.js';
import { W, groundH, hashWall, hitWalls } from './world.js';
import { merge, at } from './cars.js';
import { compact } from './cells.js';

export const FIELD = { name: 'Paphos Paintball', x: 2117, z: -100, hw: 28, hl: 47, net: 5, gate: .85 };
export const inField = (x, z, m = 0) => Math.abs(x - FIELD.x) < FIELD.hw - m && Math.abs(z - FIELD.z) < FIELD.hl - m;
const { x: CX, z: CZ, hw: HW, hl: HL, net: NET } = FIELD, { PI, cos, sin, hypot } = Math, V3 = THREE.Vector3;

// ---------- what stands on the field. Half of it; the other half is the same turned by 180 degrees, so that both ends are worth the same
// [kind, u, v, turn, size, colour]
const HALF = [
  ['box', 17, 10, .35, 0], ['box', -15, 23, 1.42, 1],
  ['can', 8.5, 7.5, 0, 0, 0], ['can', -9.5, 6, 0, 0, 1], ['can', 2, 13, 0, 0, 2], ['can', -3.5, 18.5, 0, 0, 0], ['can', 12, 20.5, 0, 0, 1], ['can', -22.5, 13, 0, 0, 2], ['can', 23, 24, 0, 0, 0], ['can', 0, 27.5, 0, 0, 1], ['can', -21, 34, 0, 0, 0], ['can', 16, 35.5, 0, 0, 2],
  ['tent', -14.5, 10.5, .5, 0, 0], ['tent', 5.5, 20.5, -.4, 0, 2], ['tent', 23, 15.5, 1.3, 0, 1], ['tent', -7.5, 36, .15, 0, 2], ['tent', 7.5, 37, -.15, 0, 1],
  ['pyr', -7, 28.5, .4, 0, 1], ['pyr', 9, 29, .2, 0, 0],
  ['snake', -25.3, 20.5, PI / 2, 0, 0], ['snake', 25.3, 4.5, PI / 2, 0, 0],
  ['crate', -19, 3.5, .3, 0], ['crate', -17.6, 4.5, .75, 0], ['tyres', 10.6, 13.2, 0, 0], ['tyres', -5.2, 10, 0, 0], ['tyres', 11.8, 13.7, 0, 0],
  ['hay', -12.5, 31.5, .2, 0], ['hay', 14.2, 27, 1.2, 0], ['wall', -1.6, 22.8, .1, 0], ['wall', 18.6, 29.2, 1.45, 0], ['wall', -21.5, 28.4, -.3, 0],
  ['base', 0, 42, 0, 0], ['base', -14, 41, .12, 0], ['base', 14, 41, -.12, 0],
];
const FORT = [[-2.35, 3, 0, 2.3], [2.35, 3, 0, 2.3], [-2.35, -3, 0, 2.3], [2.35, -3, 0, 2.3]];
export const SPAWNS = [[-20, 43.4], [-7, 43.6], [7, 43.6], [20, 43.4], [-25, 8], [25, 33]].flatMap(([u, v]) => [[u, v], [-u, -v]]);

// ---------- solid blocks: { c: centre, r: radius around it, P: planes [nx, ny, nz, d] with n·p <= d inside, low: can be looked over }
export const SOLID = []; let y00 = 0;
const plane = (n, p) => [n.x, n.y, n.z, n.dot(p)];
function convex(pts, faces, low) {                                       // pts: V3 in world space; faces: lists of three corners, any winding
  const c = pts.reduce((a, p) => a.add(p), new V3()).multiplyScalar(1 / pts.length), P = faces.map(([i, j, k]) => { const n = pts[j].clone().sub(pts[i]).cross(pts[k].clone().sub(pts[i])).normalize(); if (n.dot(c) > n.dot(pts[i])) n.negate(); return plane(n, pts[i]); });
  SOLID.push({ c, r: Math.max(...pts.map(p => p.distanceTo(c))), P, low });
}
// a block that stands on a footprint: Q is the outline at y0, T the outline at y1 (the same when left out)
function block(Q, y0, y1, low, T = Q) { const n = Q.length, pts = [...Q.map(p => new V3(p[0], y0, p[1])), ...T.map(p => new V3(p[0], y1, p[1]))], F = Q.map((_, i) => [i, (i + 1) % n, n + i]); F.push([0, 1, 2], [n, n + 1, n + 2]); convex(pts, F, low); }
const turn = (x, z, ry, L) => L.map(([a, b]) => [x + a * cos(ry) + b * sin(ry), z - a * sin(ry) + b * cos(ry)]), rect = (w, d) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], round = (r, n = 10) => Array.from({ length: n }, (_, i) => [cos(i / n * 2 * PI) * r, sin(i / n * 2 * PI) * r]);
// people and cars stop at the outline; what can be looked over does not stop the camera
const fence = Q => Q.forEach((p, i) => hashWall(p, Q[(i + 1) % Q.length], -1e8, 1e8));

// the first block that a straight line meets, or null: t from 0 to 1 along d, and the way its side faces
const hit = { t: 0, n: new V3() };
export function ray(px, py, pz, dx, dy, dz, only) {
  const l2 = dx * dx + dy * dy + dz * dz || 1e-9; let b = 1, f = false;
  for (const S of SOLID) {
    if (only && S.low) continue; const ex = S.c.x - px, ey = S.c.y - py, ez = S.c.z - pz, k = Math.max(0, Math.min(1, (ex * dx + ey * dy + ez * dz) / l2)), qx = ex - dx * k, qy = ey - dy * k, qz = ez - dz * k; if (qx * qx + qy * qy + qz * qz > S.r * S.r) continue;
    let a = 0, z = b, n = null, out = false; for (const p of S.P) { const s = p[0] * px + p[1] * py + p[2] * pz - p[3], v = p[0] * dx + p[1] * dy + p[2] * dz; if (Math.abs(v) < 1e-9) { if (s > 0) { out = true; break; } continue; } const t = -s / v; if (v < 0) { if (t > a) { a = t; n = p; } } else if (t < z) z = t; if (a > z) { out = true; break; } }
    if (!out && n) { b = a; f = true; hit.n.set(n[0], n[1], n[2]); }
  } if (!f) return null; hit.t = b; return hit;
}
export const clear = (a, b) => !ray(a[0], a[1], a[2], b[0] - a[0], b[1] - a[1], b[2] - a[2]);

// ---------- the ways over the field, for the computer players: squares of a metre
const NX = HW * 2, NZ = HL * 2, free = new Uint8Array(NX * NZ), COVER = [];
export const cell = (x, z) => { const i = Math.floor(x - CX + HW), j = Math.floor(z - CZ + HL); return i < 0 || j < 0 || i >= NX || j >= NZ ? -1 : j * NX + i; }, spot = k => [CX - HW + k % NX + .5, CZ - HL + Math.floor(k / NX) + .5];
let surveyed = false; export const cover = () => { survey(); return COVER; };
function survey() {                                                       // takes a quarter of a second, so not before somebody plays here
  if (surveyed) return; surveyed = true;
  for (let k = 0; k < NX * NZ; k++) { const [x, z] = spot(k); free[k] = inField(x, z, .9) && !hitWalls(x, z, .62, groundH(x, z)) && !SOLID.some(S => S.P.every(p => p[0] * x + p[1] * (groundH(x, z) + .6) + p[2] * z < p[3])) ? 1 : 0; }
  for (let k = 0; k < NX * NZ; k++) if (free[k]) { const [x, z] = spot(k); let near = false; for (const S of SOLID) if (hypot(S.c.x - x, S.c.z - z) < S.r + 1.1 && S.r < 5) { near = true; break; } if (near) COVER.push(k); }
}
const from = new Int32Array(NX * NZ), queue = new Int32Array(NX * NZ);
export function path(x0, z0, x1, z1) {                                    // around everything, or null
  survey();   const near = k => { if (k < 0) return -1; if (free[k]) return k; for (let r = 1; r < 5; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const q = k + j * NX + i; if (q >= 0 && q < NX * NZ && free[q] && Math.abs(q % NX - k % NX) <= r) return q; } return -1; }, a = near(cell(x0, z0)), b = near(cell(x1, z1)); if (a < 0 || b < 0) return null;
  from.fill(-1); from[b] = b; let h = 0, t = 0; queue[t++] = b; while (h < t && from[a] < 0) { const k = queue[h++], i = k % NX; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { if (i + di < 0 || i + di >= NX) continue; const q = k + dj * NX + di; if (q < 0 || q >= NX * NZ || !free[q] || from[q] >= 0 || di && dj && !(free[k + di] && free[k + dj * NX])) continue; from[q] = k; queue[t++] = q; } }
  if (from[a] < 0) return null; const L = []; for (let k = a; ; k = from[k]) { L.push(spot(k)); if (k === b) break; } const O = [L[0]]; for (let i = 0; i < L.length - 1;) { let j = Math.min(L.length - 1, i + 14); while (j > i + 1 && !open(L[i], L[j])) j--; O.push(L[i = j]); } return O;
}
function open(a, b) { const l = hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l * 2.5); for (let i = 1; i < n; i++) for (const s of [-.3, .3]) if (!free[cell(a[0] + (b[0] - a[0]) * i / n - (b[1] - a[1]) / l * s, a[1] + (b[1] - a[1]) * i / n + (b[0] - a[0]) / l * s)]) return false; return true; }
export const isFree = (x, z) => { survey(); const k = cell(x, z); return k >= 0 && !!free[k]; };

// ---------- before the city is planted: no trees, bushes or parked cars on the field
export function prepareField() { const old = W.raceway, on = (x, z) => Math.abs(x - CX) < HW + 4 && z > CZ - HL - 13 && z < CZ + HL + 4; W.raceway = (x, z) => on(x, z) || !!old?.(x, z); const ok = q => !on(q[0] / 10, q[1] / 10); W.trees = W.trees.filter(ok); W.parked = W.parked.filter(ok); }

const INK = ['#d9342b', '#1f66d6', '#f0b416'], DARK = ['#a3221b', '#15499c', '#bd8a0c'];
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return [c.getContext('2d', { willReadFrequently: true }), t]; }
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

export function buildField(scene, splat) {
  const S = [], A = [], g = (u, v) => groundH(CX + u, CZ + v), box = (w, h, d) => new THREE.BoxGeometry(w, h, d); y00 = g(0, 0);
  const put = (L, x, z, y, ry) => { const M = at(x, y, z, 0, ry); return (geo, c, m) => L.push([geo, c, m ? M.clone().multiply(m) : M]); };
  const low = Q => Math.min(...Q.map(p => groundH(...p))), stand = (Q, h, l, T) => { const y = low(Q); block(Q, y - .4, y + h, l, T); fence(Q); return y; };
  const make = {
    can(x, z, ry, _, c) { const Q = turn(x, z, 0, round(.78)), y = stand(Q, 1.95, false), p = put(A, x, z, y, 0), G = (r0, r1, h) => new THREE.CylinderGeometry(r0, r1, h, 22, 1); p(G(.78, .78, .5), INK[c], at(0, .2, 0)); p(G(.78, .78, .62), '#eceae2', at(0, .76, 0)); p(G(.78, .78, .62), INK[c], at(0, 1.38, 0)); p(G(.62, .78, .2), INK[c], at(0, 1.79, 0)); p(G(.2, .62, .08), DARK[c], at(0, 1.92, 0)); },
    tent(x, z, ry, _, c) { const w = 2.7, d = 1.5, h = 1.45, Q = turn(x, z, ry, rect(w, d)), y = stand(Q, h, true, turn(x, z, ry, rect(w * .82, .16))), p = put(A, x, z, y, ry), prism = (w, d, h, k, e) => { const s = new THREE.CylinderGeometry(.08, d / 2, h, 4, 1).rotateY(PI / 4), q = s.attributes.position; for (let i = 0; i < q.count; i++) { const up = q.getY(i) > 0; q.setXYZ(i, Math.sign(q.getX(i)) * w / 2 * (up ? k : 1), q.getY(i), Math.sign(q.getZ(i)) * ((up ? .08 : d / 2) + e)); } const n = s.toNonIndexed(); n.computeVertexNormals(); return n; }; p(prism(w, d, h, .82, 0), INK[c], at(0, h / 2, 0)); p(prism(w * .3, d, h, 1, .014), '#eceae2', at(0, h / 2 + .012, 0)); },
    pyr(x, z, ry, _, c) { const Q = turn(x, z, ry, rect(2.2, 2.2)), y = stand(Q, 1.95, false, turn(x, z, ry, rect(.9, .9))), p = put(A, x, z, y, ry), f = (a, b, h, k, at0) => p(new THREE.CylinderGeometry(a * .7071, b * .7071, h, 4, 1).rotateY(PI / 4).toNonIndexed(), k, at(0, at0, 0)); f(1.77, 2.2, .65, INK[c], .325); f(1.33, 1.77, .65, '#eceae2', .975); f(.9, 1.33, .65, INK[c], 1.625); },
    snake(x, z, ry) { for (let i = -2; i <= 2; i++) { const [[X, Z]] = turn(x, z, ry, [[i * 2.15, i % 2 ? .35 : -.2]]), Q = turn(X, Z, ry, rect(2.1, .95)), y = stand(Q, .92, true), p = put(A, X, Z, y, ry), c = i % 2 ? '#eceae2' : INK[1]; p(new THREE.CapsuleGeometry(.46, 1.2, 6, 16).rotateZ(PI / 2), c, at(0, .46, 0)); p(box(1.7, .5, .92), c, at(0, .2, 0)); } },
    box(x, z, ry, k) { const w = 6.05, d = 2.44, h = 2.59, Q = turn(x, z, ry, rect(w, d)), y = stand(Q, h, false), p = put(S, x, z, y, ry), c = ['#2f6d8c', '#9a4a2c'][k], e = ['#275a74', '#7f3b22'][k]; p(box(w - .1, h - .1, d - .1), e, at(0, h / 2, 0)); for (const s of [-1, 1]) { for (let i = 0; i < 20; i++) p(box(.15, h - .36, .06), c, at(-w / 2 + .3 + i * .287, h / 2, s * (d / 2 - .05))); for (const Y of [.09, h - .09]) p(box(w, .18, .16), c, at(0, Y, s * (d / 2 - .07))); for (let i = 0; i < 8; i++) p(box(.06, h - .36, .15), c, at(s * (w / 2 - .05), h / 2, -d / 2 + .3 + i * .264)); for (const Z of [-1, 1]) p(box(.16, h, .16), c, at(s * (w / 2 - .08), h / 2, Z * (d / 2 - .08))); } p(box(w - .2, .05, d - .2), c, at(0, h - .02, 0)); },
    crate(x, z, ry) { const s = 1.25, Q = turn(x, z, ry, rect(s, s)), y = stand(Q, s, true), p = put(S, x, z, y, ry), w = ['#b98d56', '#a87c47', '#c39a62']; p(box(s - .08, s - .06, s - .08), '#8a6437', at(0, s / 2, 0)); for (const [a, r] of [[1, 0], [-1, 0], [1, PI / 2], [-1, PI / 2]]) { const M = at(0, 0, 0, 0, r); for (let i = 0; i < 5; i++) p(box(s - .1, .2, .03), w[i % 3], M.clone().multiply(at(0, .15 + i * .238, a * (s / 2 - .03)))); for (const e of [-1, 1]) p(box(.13, s, .05), '#9b7140', M.clone().multiply(at(e * (s / 2 - .06), s / 2, a * (s / 2 - .01)))); p(box(.12, s * 1.2, .04), '#9b7140', M.clone().multiply(at(0, s / 2, a * (s / 2 - .008), 0, 0, .79))); } for (let i = 0; i < 5; i++) p(box(s, .04, .23), w[(i + 1) % 3], at(0, s, -.5 + i * .25)); },
    tyres(x, z) { const Q = turn(x, z, 0, round(.52, 8)), y = stand(Q, 1.18, true), p = put(S, x, z, y, 0); for (let i = 0; i < 5; i++) p(new THREE.TorusGeometry(.37, .15, 8, 20).rotateX(PI / 2), i % 2 ? '#1c1d20' : '#26282b', at((rnd() - .5) * .07, .13 + i * .232, (rnd() - .5) * .07)); },
    hay(x, z, ry) { for (const [a, b, r, h] of [[-.72, 0, 0, 0], [.72, .05, .06, 0], [.05, 0, -.05, .52]]) { const [[X, Z]] = turn(x, z, ry, [[a, b]]), Q = turn(X, Z, ry + r, rect(1.36, .82)), y = low(turn(x, z, ry, rect(2.8, .9))); block(Q, y + h - (h ? 0 : .4), y + h + .53, true); if (!h) fence(Q); const p = put(S, X, Z, y + h, ry + r); p(box(1.34, .5, .8), '#c9a552', at(0, .26, 0)); for (const s of [-.36, .36]) p(box(.035, .515, .815), '#7a5a2a', at(s, .26, 0)); for (let i = 0; i < 9; i++) p(box(.5 + rnd() * .5, .03, .02), i % 2 ? '#dcbb6c' : '#b28f41', at((rnd() - .5) * .5, .05 + rnd() * .42, (i % 2 ? 1 : -1) * .405, 0, 0, (rnd() - .5) * .3)); } },
    wall(x, z, ry, len = 0) { const w = len || 4.4, win = len ? 0 : 1, H = 2.15, Q = turn(x, z, ry, rect(w, .16)), y = low(Q), part = (a, b, y0, y1) => { block(turn(x, z, ry, [[a, -.08], [b, -.08], [b, .08], [a, .08]]), y + y0 - (y0 ? 0 : .4), y + y1, false); }; if (win) { part(-w / 2, -.65, 0, H); part(.65, w / 2, 0, H); part(-.65, .65, 0, 1.05); part(-.65, .65, 1.68, H); } else part(-w / 2, w / 2, 0, H); fence(Q); const p = put(S, x, z, y, ry), n = Math.round(w / .2), c = ['#a87e4d', '#b98f5c', '#987040', '#b0854f'];
      for (let i = 0; i < n; i++) { const X = -w / 2 + (i + .5) * w / n, k = c[Math.floor(rnd() * 4)], h = H - rnd() * .05; if (win && Math.abs(X) < .65) { p(box(w / n - .012, 1.05, .05), k, at(X, .525, 0)); p(box(w / n - .012, h - 1.68, .05), k, at(X, (h + 1.68) / 2, 0)); } else p(box(w / n - .012, h + .3, .05), k, at(X, h / 2 - .15, 0)); } for (const Y of win ? [.4, 1.02, 1.72] : [.45, 1.75]) for (const s of [-1, 1]) p(box(w, .1, .05), '#83602f', at(0, Y, s * .05)); for (const X of [-w / 2, w / 2]) p(box(.12, H + .35, .15), '#7a572b', at(X, H / 2 - .12, 0)); },
    base(x, z, ry) { const w = 4.6, Q = turn(x, z, ry, rect(w, .7)), y = stand(Q, 1.12, true), p = put(S, x, z, y, ry); for (let r = 0; r < 5; r++) for (let i = 0; i < 7 - r % 2; i++) p(new THREE.CapsuleGeometry(.13, .4, 4, 8).rotateZ(PI / 2).scale(1, .92, 2.35), ['#b7a578', '#a99769', '#c1b086'][Math.floor(rnd() * 3)], at(-w / 2 + .34 + i * .655 + (r % 2 ? .33 : 0), .12 + r * .218, 0, 0, (rnd() - .5) * .08)); },
  };
  for (const [k, u, v, ry, a, c] of HALF) for (const s of [1, -1]) make[k](CX + s * u, CZ + s * v, ry + (s < 0 ? PI : 0), a, c);
  for (const [u, v, ry, l] of FORT) make.wall(CX + u, CZ + v, ry, l); for (const s of [-1, 1]) make.wall(CX + s * 3.5, CZ, PI / 2, 0);
  { const Y = Math.max(g(-3.5, 0), g(3.5, 0)) + 2.42, p = put(S, CX, CZ, Y, 0); for (let i = 0; i < 9; i++) p(box(.82, .05, 7), i % 2 ? '#7f8c5a' : '#6d7a4b', at(-3.44 + i * .86, 0, 0)); for (const s of [-1, 1]) p(box(7.7, .12, .1), '#7a572b', at(0, -.08, s * 3.05)); block(turn(CX, CZ, 0, rect(7.8, 7)), Y - .06, Y + .06, false); for (const a of [-1, 1]) for (const b of [-1, 1]) { const y = g(a * 3.5, b * 3); p(box(.14, Y - y + .3, .14), '#7a572b', at(a * 3.5, (y - Y) / 2 - .1, b * 3.02)); } }

  // the nets on their poles, open at the two gates
  const poles = [], P4 = [[-HW, -HL], [HW, -HL], [HW, HL], [-HW, HL]], NV = [], NU = []; let run = 0;
  const net = (a, b, y0 = 0) => { const l = hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 2)); for (let i = 0; i < n; i++) { const q = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], p0 = q(i / n), p1 = q((i + 1) / n), h0 = g(...p0), h1 = g(...p1), s0 = run + l * i / n, s1 = run + l * (i + 1) / n; for (const [p, h, s, t] of [[p0, h0 + y0, s0, y0], [p1, h1 + y0, s1, y0], [p1, h1 + NET, s1, NET], [p0, h0 + y0, s0, y0], [p1, h1 + NET, s1, NET], [p0, h0 + NET, s0, NET]]) { NV.push(CX + p[0], h, CZ + p[1]); NU.push(s / .8, t / .8); } } run += l; if (!y0) hashWall([CX + a[0], CZ + a[1]], [CX + b[0], CZ + b[1]], -1e8, 1e8); };
  P4.forEach((a, i) => { const b = P4[(i + 1) % 4], l = hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / 9.4); for (let k = 0; k < n; k++) poles.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); if (i % 2) net(a, b); else { const s = Math.sign(b[0] - a[0]), G = FIELD.gate + .1; net(a, [-s * G, a[1]]); net([-s * G, a[1]], [s * G, a[1]], 2.3); net([s * G, a[1]], b); poles.push([-G, a[1]], [G, a[1]]); } });
  for (const [u, v] of poles) { const p = put(S, CX + u, CZ + v, g(u, v), 0); p(new THREE.CylinderGeometry(.055, .065, NET + .5, 10), '#5b6470', at(0, NET / 2 - .2, 0)); p(new THREE.SphereGeometry(.08, 8, 6), '#2f3640', at(0, NET + .06, 0)); }
  P4.forEach((a, i) => { const b = P4[(i + 1) % 4], n = 12; for (let k = 0; k < n; k++) { const q = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], p = q(k / n), r = q((k + 1) / n), A0 = new V3(CX + p[0], g(...p) + NET, CZ + p[1]), B0 = new V3(CX + r[0], g(...r) + NET, CZ + r[1]), l = A0.distanceTo(B0), m = new THREE.Matrix4().compose(A0.clone().add(B0).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), B0.sub(A0).normalize()), new V3(1, 1, 1)); S.push([new THREE.CylinderGeometry(.02, .02, l, 5), '#2f3640', m]); } });
  { const [q, t] = canvas(128, 128); q.clearRect(0, 0, 128, 128); q.strokeStyle = 'rgba(20,24,28,.95)'; q.lineWidth = 3; for (let i = 0; i <= 128; i += 16) { q.beginPath(); q.moveTo(i, 0); q.lineTo(i, 128); q.moveTo(0, i); q.lineTo(128, i); q.stroke(); } t.wrapS = t.wrapT = THREE.RepeatWrapping; const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(NV, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(NU, 2)); const m = new THREE.Mesh(G, new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: .62, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 7; scene.add(m); }

  // the gates: a frame with a banner, the big one towards the avenue
  const banner = (v, back, w, h, y, big) => {
    const [q, t] = canvas(1024, Math.round(1024 * h / w)), H = q.canvas.height; q.fillStyle = '#12161f'; q.fillRect(0, 0, 1024, H); for (let i = 0; i < 46; i++) { q.fillStyle = [...INK, '#2fae5b', '#e8468f', '#ff7a1a'][i % 6]; const X = i % 2 ? rnd() * 190 : 1024 - rnd() * 190, Y = rnd() * H, R = 5 + rnd() * rnd() * 52; q.beginPath(); for (let a = 0; a <= 22; a++) { const e = a / 22 * 6.283, r = R * (.72 + rnd() * .5); q.lineTo(X + cos(e) * r, Y + sin(e) * r); } q.fill(); }
    q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineJoin = 'round'; q.strokeStyle = '#12161f'; q.fillStyle = '#fff'; if (big) { q.font = `900 ${H * .5}px Saira, Arial`; q.lineWidth = 26; q.strokeText('PAINTBALL', 512, H * .37, 960); q.fillText('PAINTBALL', 512, H * .37, 960); q.fillStyle = '#ffd23e'; q.font = `700 ${H * .2}px Saira, Arial`; q.strokeText('ΠΑΦΟΣ · PAPHOS', 512, H * .8, 900); q.fillText('ΠΑΦΟΣ · PAPHOS', 512, H * .8, 900); } else { q.font = `900 ${H * .62}px Saira, Arial`; q.lineWidth = 26; q.strokeText('PAINTBALL', 512, H * .54, 960); q.fillText('PAINTBALL', 512, H * .54, 960); }
    const Y = g(0, v) + y, m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .12 })); for (const s of [0, 1]) { const o = s ? m.clone() : m; o.position.set(CX, Y, CZ + v + (s ? -1 : 1) * .09 * back); o.rotation.y = back * (s ? -1 : 1) > 0 ? 0 : PI; scene.add(o); }
    const p = put(S, CX, CZ + v, Y, 0); p(box(w + .16, h + .16, .14), '#2f3640'); for (const s of [-1, 1]) { const X = s * (w / 2 - .25), gy = g(X, v) - Y; p(new THREE.CylinderGeometry(.09, .11, h / 2 - gy + .3, 10), '#3a424e', at(X, (gy + h / 2) / 2 - .15, 0)); hashWall([CX + X - .1, CZ + v], [CX + X + .1, CZ + v], -1e8, 1e8); }
  };
  banner(-HL - .35, -1, 9.6, 2.9, 4.35, true); banner(HL + .3, 1, 3.6, .8, 2.85, false);
  // the hut by the gate, where the guns hang
  { const x = CX - 9.5, z = CZ - HL - 3.6, Q = turn(x, z, 0, rect(4.6, 2.6)), y = low(Q), top = Math.max(...Q.map(p => groundH(...p))) - y, p = put(S, x, z, y, 0), w = '#a9814e', d = '#7a572b'; fence(Q); block(Q, y - .4, y + 2.9, false); p(box(4.6, top + .2, 2.6), '#8d8778', at(0, top / 2 - .05, 0)); const f = top + .05; for (let i = 0; i < 13; i++) { const Y = f + .1 + i * .185; p(box(4.5, .175, .06), i % 2 ? w : '#b48b57', at(0, Y, 1.25)); for (const s of [-1, 1]) p(box(.06, .175, 2.5), i % 2 ? '#b48b57' : w, at(s * 2.22, Y, 0)); if (i < 5) p(box(4.5, .175, .06), i % 2 ? w : '#b48b57', at(0, Y, -1.25)); } p(box(4.8, .07, .5), '#c9a26b', at(0, f + 1.05, -1.32)); p(box(5.2, .1, 3.3), '#4d5a3a', at(0, f + 2.55, -.1, .07)); for (const s of [-1, 1]) p(box(.12, 2.5, .12), d, at(s * 2.22, f + 1.25, -1.25));
    for (let i = 0; i < 5; i++) { const X = -1.6 + i * .8; p(box(.05, .09, .62), '#1b1d21', at(X, f + 1.62, 1.12, 1.35)); p(new THREE.SphereGeometry(.1, 10, 8), '#25282d', at(X, f + 1.86, 1.08)); p(new THREE.SphereGeometry(.16, 12, 10), [...INK, '#2fae5b', '#1b1d21'][i], at(X, f + 1.2, -1.32, 0, 0, 0, 1, .95, .9)); } }

  // white lines round the field and the worn earth between the bunkers
  { const V = [], C = [], strip = (a, b, w, c, up) => { const l = hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 3), nx = -(b[1] - a[1]) / l * w / 2, nz = (b[0] - a[0]) / l * w / 2, k = new THREE.Color(c); for (let i = 0; i < n; i++) { const q = (t, s) => { const u = a[0] + (b[0] - a[0]) * t + nx * s, v = a[1] + (b[1] - a[1]) * t + nz * s; return [CX + u, g(u, v) + up, CZ + v]; }, p = [q(i / n, 1), q((i + 1) / n, 1), q((i + 1) / n, -1), q(i / n, -1)]; for (const j of [0, 1, 2, 0, 2, 3]) { V.push(...p[j]); C.push(k.r, k.g, k.b); } } };
    P4.forEach((a, i) => { const b = P4[(i + 1) % 4], k = [(HW - 1.2) / HW, (HL - 1.2) / HL]; strip([a[0] * k[0], a[1] * k[1]], [b[0] * k[0], b[1] * k[1]], .12, '#eef0ea', .1); }); strip([-HW + 1.2, 0], [-4, 0], .12, '#eef0ea', .1); strip([4, 0], [HW - 1.2, 0], .12, '#eef0ea', .1); strip([0, -HL - 12], [0, -HL + 1.2], 2.4, '#b39c74', .09);
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(V.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); const m = new THREE.Mesh(G, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -32 })); m.receiveShadow = true; m.renderOrder = 3; scene.add(m); }
  for (const [L, r] of [[A, .42], [S, .86]]) { const m = new THREE.Mesh(merge(L), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: 0 })); m.castShadow = m.receiveShadow = true; if (W.phone) compact(m); scene.add(m); }
  // floodlights at night
  for (const [u, v] of poles) if (Math.abs(u) > HW - 1 && Math.abs(v) < HL - 1) for (const k of [4, 13]) (W.lamps2 ||= []).push([CX + u - Math.sign(u) * k, CZ + v, 0]);
  for (let i = 0; i < 26; i++) (W.lamps2 ||= []).push([CX - 14 + i % 3 * 14, CZ - 42 + Math.floor(i / 3) * 10.5, 0]);
  // splashes from earlier games
  for (let i = 0; i < 260; i++) { const u = (rnd() - .5) * 50, v = (rnd() - .5) * 88, a = rnd() * 6.283, x = CX + u, z = CZ + v, y = groundH(x, z) + .5 + rnd() * 1.2, h = ray(x, y, z, cos(a) * 14, 0, sin(a) * 14); if (h) splat(x + cos(a) * 14 * h.t, y, z + sin(a) * 14 * h.t, h.n, [...INK, '#2fae5b', '#e8468f', '#ff7a1a'][i % 6], true); }
}
