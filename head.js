// A modelled head for people seen up close: one grid of points, dense around the nose, eyes and mouth, pushed in and out of the plain skull,
// with the colour of lips, cheeks and shadows painted on its points. Real eyeballs sit in the sockets behind lids. Faces look towards -Z.
import * as THREE from './three.js';

const mix = (a, b, t) => a + (b - a) * t, step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const G = (x, s) => Math.exp(-(x / s) * (x / s)), C = c => new THREE.Color(c), D = Math.PI / 180;
const line = (T, y) => { if (y >= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (y >= T[i][0]) return mix(T[i][1], T[i - 1][1], step(T[i][0], T[i - 1][0], y)); return T.at(-1)[1]; };
export const EYE = [.0305, .011], MOUTH = -.0568;

// what makes one face differ from the next; q(k) draws a number from 0 to 1
export const traits = (F, old, q) => ({ F, old, nose: mix(.86, 1.16, q(51)), wide: mix(.88, 1.18, q(52)) * (F ? .92 : 1.06), lips: mix(.75, 1.2, q(53)) * (F ? 1.15 : .9), smile: mix(-.2, 1, q(54)), cheek: mix(.6, 1.3, q(55)), chin: mix(.6, 1.3, q(56)) * (F ? .7 : 1.1), lid: mix(.82, 1.08, q(57)), brow: F ? .35 : 1 });
const lipY = (t, x) => MOUTH + (.0012 + .0026 * t.smile) * Math.min(1, (x / .0235) ** 2);             // the line between the lips, turned up in a smile

// how far the face stands out from the skull at x, y (measured from the middle of the head)
const NOSE = [[.04, 0], [.024, .0028], [.012, .0062], [0, .0112], [-.011, .0158], [-.0185, .0186], [-.0238, .0158], [-.0278, .0045], [-.032, 0]], NW = [[.03, .0052], [.01, .0048], [-.008, .0064], [-.02, .0082], [-.03, .0088]];
export function relief(t, x, y) {
  const a = Math.abs(x); if (a > .066 || y > .06 || y < -.118) return 0;
  let d = line(NOSE, y / (y < 0 ? 1 : 1)) * t.nose * G(x, line(NW, y) * t.wide) + .0072 * G(a - .0112 * t.wide, .0046) * G(y + .0198, .0052) - .0012 * G(a - .0155 * t.wide, .003) * G(y + .017, .006);
  d -= .0078 * G(a - .031, .0165) * G(y - .0115, .0112); d += .0034 * t.brow * G(a - .027, .021) * G(y - .0285, .0068); d -= .0012 * t.brow * G(x, .007) * G(y - .03, .006);
  d += .0038 * t.cheek * G(a - .043, .015) * G(y + .017, .015) - .0026 * t.cheek * G(a - .052, .012) * G(y + .052, .016);
  const m = lipY(t, x), w = Math.sqrt(Math.max(0, 1 - (x / .0255) ** 2)); d += .0032 * G(x, .024) * G(y + .056, .02) - .0011 * G(x, .0036) * G(y + .038, .0068);
  d += w * t.lips * (.0034 * G(y - m - .0048, .0042) + .0044 * G(y - m + .0056, .0048)) - .0036 * w * G(y - m, .0017) - .0012 * G(a - .026, .0036) * G(y - m, .0042);
  d -= .0024 * G(x, .018) * G(y + .0755, .0052); d += .0046 * t.chin * G(x, .0145) * G(y + .092, .0098); d -= .0011 * (t.old ? 2 : 1) * G(a - .0225 - (-.02 - y) * .28, .0034) * step(-.018, -.028, y) * step(-.056, -.046, y);
  if (t.old) d -= .0014 * G(a - .031, .013) * G(y + .0045, .0024) + .0009 * (G(y - .045, .0017) + G(y - .053, .0017)) * G(x, .03);
  return d;
}

const COLS = (() => { const h = []; for (let u = 0; u < 1.05; u += .13) h.push(u); for (let u = 1.25; u < 2.4; u += .2) h.push(u); h.push(2.75, 3.2, 3.7, 4.4, 5.4, 6.6); return [...h, 8, ...h.slice(1).reverse().map(u => 16 - u)]; })();
const ROWS = [.112, .108, .1, .088, .072, .057, .046, .038, .0325, .027, .0215, .016, .011, .006, .001, -.0035, -.008, -.012, -.0155, -.0185, -.0212, -.0238, -.0262, -.0288, -.032, -.036, -.04, -.0437, -.047, -.0498, -.0524, -.0546, -.0568, -.059, -.0614, -.064, -.067, -.0705, -.0745, -.079, -.084, -.0895, -.095, -.1, -.1045, -.1085, -.112];

// o: face(u, y, off) and front(x, y) of the skull with its relief, skin, lip, iris, hair (colours), HY, HW, t (traits), stubble 0..1, shades, HEAD (its joint), lash
export function head(B, o) {
  const { face, front, t, HY, HEAD } = o, skin = C(o.skin), red = C('#b8402c'), lip = C(o.lip), beard = C(o.hair), dark = skin.clone().multiplyScalar(.45), k = new THREE.Color(), n = COLS.length, m = ROWS.length;
  const put = (P, I, col, skinny) => {                                      // smooth normals from the triangles around each point
    const N = new Float32Array(P.length * 3), base = B.p.length / 3; for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [P[I[i]], P[I[i + 1]], P[I[i + 2]]], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (let j = 0; j < 3; j++) { const q = I[i + j] * 3; N[q] += x; N[q + 1] += y; N[q + 2] += z; } }
    P.forEach((p, i) => { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; col(k, i, p); B.p.push(p[0], p[1], p[2]); B.n.push(N[i * 3] / l, l === 1 ? 1 : N[i * 3 + 1] / l, N[i * 3 + 2] / l); B.c.push(k.r, k.g, k.b, skinny); B.b.push(HEAD, 0, 0, 0); B.w.push(1, 0, 0, 0); }); for (const i of I) B.i.push(i + base);
  };
  // ---- the skin
  { const P = [], I = []; for (const y of ROWS) for (const u of COLS) P.push(face(u, y)); for (let i = 0; i < m - 1; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; I.push(a, a + n, b, b, a + n, b + n); } for (let j = 1; j < n - 1; j++) I.push(0, j, j + 1, (m - 1) * n, (m - 1) * n + j + 1, (m - 1) * n + j);
    put(P, I, (k, i, p) => {
      const x = p[0], y = p[1] - HY, a = Math.abs(x), f = p[2] < -.03 ? 1 : 0; k.copy(skin); if (!f) { if (y < -.09) k.multiplyScalar(.86); return; }
      k.lerp(red, .13 * G(a - .043, .017) * G(y + .02, .016) + .09 * G(x, .012) * G(y + .018, .009)); k.multiplyScalar(1 - .16 * G(a - .029, .015) * G(y - .012, .009) - .13 * G(a - .016, .005) * G(y - .01, .009) - .1 * G(x, .018) * G(y + .076, .004) - .12 * step(-.094, -.112, y));
      if (o.stubble) k.lerp(beard, o.stubble * Math.max(step(-.05, -.07, y) , step(.045, .06, a) * step(.0, -.03, y), G(y + .0415, .0062) * step(.034, .022, a) * (a < .004 ? .6 : 1)) * step(-.115, -.1, y));
      const c = lipY(t, x), w = Math.sqrt(Math.max(0, 1 - (x / .0245) ** 2)), up = c + w * (.0068 + .0022 * G(a - .0065, .004)) * mix(.8, 1.1, t.lips - .5), lo = c - w * .0098 * mix(.75, 1.15, t.lips - .5); k.lerp(lip, step(.0014, -.0008, Math.max(y - up, lo - y)) * (w > .05 ? 1 : 0)); k.lerp(dark, .75 * G(y - c, .0013) * step(.0265, .021, a));
      k.lerp(dark, .85 * G(a - .0062 * t.wide, .0032) * G(y + .0264, .0019) + .22 * G(a - .0185 * t.wide, .003) * G(y + .02, .006));
    }, 1); }
  // ---- the eyes
  const R = .0138, white = C('#e4dcd2'), iris = C(o.iris), black = C('#0b0909'), lash = C(o.lash); if (!o.shades) for (const s of [-1, 1]) {
    const ex = s * EYE[0], ey = HY + EYE[1], ez = front(EYE[0], EYE[1]) - .0044 + R, at = (lon, lat, r) => [ex + s * Math.sin(lon) * Math.cos(lat) * r, ey + Math.sin(lat) * r, ez - Math.cos(lon) * Math.cos(lat) * r], flip = I => { if (s < 0) for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]]; return I; };
    { const Q = [[0, black], [9.5, black], [11, iris], [19, iris], [23.5, iris.clone().multiplyScalar(.35)], [26, white], [44, white], [72, white]], S = 14, P = [], I = []; for (const [a] of Q) for (let j = 0; j < S; j++) { const b = j / S * Math.PI * 2, r = R * (a < 20 ? 1.012 : 1); P.push([ex + Math.sin(a * D) * Math.cos(b) * r, ey + Math.sin(a * D) * Math.sin(b) * r, ez - Math.cos(a * D) * r]); } for (let i = 0; i < Q.length - 1; i++) for (let j = 0; j < S; j++) { const a = i * S + j, b = i * S + (j + 1) % S; I.push(a, a + S, b, b, a + S, b + S); }
      put(P, I, (k, i, p) => { k.copy(Q[i / S | 0][1]).multiplyScalar(1 - .5 * step(.0015, .0068, p[1] - ey) - .22 * step(.008, .0125, Math.abs(p[0] - ex))); if (i / S | 0 === 3) k.multiplyScalar(1.25); }, 0); }
    B.box(.0022, .0022, .0006, '#ffffff', HEAD, new THREE.Matrix4().makeTranslation(ex - .0024, ey + .0028, ez - R * 1.0 + .0002));
    // lids: from the rim of the opening to under the skin of the socket
    for (const v of [1, -1]) { const A = 10, L = 5, P = [], I = [], open = a => (v > 0 ? 30 * t.lid : -20) * Math.max(0, 1 - Math.abs(a * .97 + .04) ** (v > 0 ? 2.3 : 2)) + 3 * a; for (let l = 0; l <= L; l++) for (let i = 0; i <= A; i++) { const a = i / A * 2 - 1, e = open(a), lat = l < 2 ? e + v * l * 2.4 : mix(e, v * 74, (l - 1) / (L - 1)); P.push(at(a * 66 * D, lat * D, R * (l === 0 ? 1.004 : l === 1 ? 1.085 : 1.1 - (l - 2) * .012))); }
      for (let l = 0; l < L; l++) for (let i = 0; i < A; i++) { const a = l * (A + 1) + i; v > 0 ? I.push(a, a + 1, a + A + 1, a + 1, a + A + 2, a + A + 1) : I.push(a, a + A + 1, a + 1, a + 1, a + A + 1, a + A + 2); } flip(I);
      put(P, I, (k, i) => { const l = i / (A + 1) | 0; v > 0 ? l === 0 ? k.copy(lash) : l === 1 ? k.copy(skin).lerp(lash, t.F ? .8 : .45) : k.copy(skin).multiplyScalar(l === 2 ? .84 : .8) : l === 0 ? k.copy(skin).lerp(red, .25).multiplyScalar(.8) : k.copy(skin).multiplyScalar(l < 3 ? .95 : .9); }, 1); }
    // brows: a thin strip of hair along the edge of the forehead
    { const A = 8, P = [], I = [], th = t.F ? .0024 : .0038; for (let i = 0; i <= A; i++) { const a = i / A, x = mix(.0125, .0475, a), y = .0288 + (t.F ? .0058 : .0032) * Math.sin(Math.min(1, a * 1.3) * 1.75) - .0068 * step(.55, 1, a), h = th * (.75 + .5 * step(0, .3, a)) * (1 - .8 * step(.45, 1, a)); for (const q of [-1, 0, 1]) P.push([s * x, HY + y + q * h, front(x, y + q * h) - (q ? -.0004 : .0016)]); } for (let i = 0; i < A; i++) for (const q of [0, 1]) { const a = i * 3 + q; I.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } flip(I); const b = C(o.brow).lerp(skin, .12); put(P, I, k => k.copy(b), .3); }
  }
  // ---- the ears: a rim, a fold and a dark hollow
  for (const s of [-1, 1]) { const S = 14, Q = [[1, -.002, 1], [1.02, .0085, 1], [.9, .0112, 1.02], [.74, .0072, .84], [.52, .0082, .92], [.3, .003, .6], [.02, .0015, .5]], P = [], I = []; for (const [r, h] of Q) for (let j = 0; j < S; j++) { const a = j / S * Math.PI * 2, c = Math.cos(a), y = Math.sin(a), z = c * .0165 * (1 + .18 * y) * r, out = h * mix(.35, 1.15, (c * r + 1) / 2) + (c * r + 1) * .0045; P.push([s * (.0712 * o.HW + out), HY - .004 + y * .0305 * r + (y < 0 ? .003 * r : 0), .012 + z + y * .003]); } for (let i = 0; i < Q.length - 1; i++) for (let j = 0; j < S; j++) { const a = i * S + j, b = i * S + (j + 1) % S; s > 0 ? I.push(a, b, a + S, b, b + S, a + S) : I.push(a, a + S, b, b, a + S, b + S); } put(P, I, (k, i) => k.copy(skin).lerp(red, .1).multiplyScalar(Q[i / S | 0][2]), 1); }
}
