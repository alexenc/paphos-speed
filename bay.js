// The municipal baths and the seafront around them, from photos (paphoslife.com 2022 to 2026, a drone picture among them) and a street picture:
// the sea pool behind its wall, the bathing platforms, the covered bays, the restaurant on the water, the wave-pattern floor,
// the stepped terraces, the pebble beach, the changing rooms, and the buildings behind: Alea, Caffè Nero, the apartments and Tea for Two.
import * as THREE from './three.js';
import { W, rnd, groundH, inPoly, hashWall, isLand } from './world.js';
import { C, ccw, inset, boulder } from './kit.js';
import { REAL, CUSTOM } from './real.js';

const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, hyp = Math.hypot;
const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz));

// ---- the plan. Two rulers: P along the bay from its corner and inland; R along the covered bays (eastwards) and out to sea
const E = [.853, .521], IN = [.521, -.853], CORNER = [-326.6, 1141], U = [.850, -.527], SEA = [.527, .850], BAYS = [-394.2, 1165.3];
export const P = (a, o) => [CORNER[0] + E[0] * a + IN[0] * o, CORNER[1] + E[1] * a + IN[1] * o];
export const R = (s, t) => [BAYS[0] + U[0] * s + SEA[0] * t, BAYS[1] + U[1] * s + SEA[1] * t];
const back = (x, z) => [(x - CORNER[0]) * E[0] + (z - CORNER[1]) * E[1], (x - CORNER[0]) * IN[0] + (z - CORNER[1]) * IN[1]];
const wide = a => 1 + .3 * clamp(a, 0, 90) / 80, span = (a0, a1, o0, o1, n = 6) => { const f = [], b = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; f.push(P(a, o0 * (o0 > 7 ? wide(a) : 1))); b.unshift(P(a, o1 * (o1 > 7 ? wide(a) : 1))); } return [...f, ...b]; };
const edgeW = s => [CORNER[0] - .884 * s, CORNER[1] + .467 * s], curve = Array.from({ length: 13 }, (_, i) => { const t = i / 12, a = edgeW(24), b = P(24, 0); return [0, 1].map(k => a[k] * (1 - t) ** 2 + 2 * CORNER[k] * t * (1 - t) + b[k] * t * t); });
const LOW = 1.35, FLOOR = 1.7, STEP = [2.05, 2.4, 2.75], HIGH = 2.75;
const sand = '#d3c39c', ochre = '#c8ad72', grey = '#a9a69f', pale = '#e9e6dd';
// the squares lie just above the map's own pavements (WALK in district.js), which run on underneath, so that no gap can open between them
const LIFT = .36;
// [outline, height or a function of the place, colour, surface, draped]; a later one lies on top of an earlier one
const inland = (x, z, y, o) => { const c = W.base(x, z) + LIFT; return Math.max(c, y + (c - y) * smooth((o - 27) / 13)); };
// the squares: level with the terraces in the east and with the covered bays in the west, rising to the streets behind; one height for both, so that they meet
const east = (x, z) => { const [a, o] = back(x, z); return a > 5.5 && o > 24 ? inland(x, z, HIGH, o / wide(a)) : inland(x, z, clamp(LOW + (o - 2) * .061, LOW, HIGH), o); };
const west = (x, z) => { const t = -((x - BAYS[0]) * SEA[0] + (z - BAYS[1]) * SEA[1]), c = W.base(x, z) + LIFT; return Math.max(c, 1.78 + (c - 1.78) * smooth((t - 8) / 10)); };
const square = (x, z) => { const w = smooth((x + 342) / 20); return w === 0 ? west(x, z) : w === 1 ? east(x, z) : west(x, z) * (1 - w) + east(x, z) * w; };
const ZONES = [
  ['cobble', [P(5, 11), P(5, 25), P(6, 25.6), P(80, 32.5), [-233, 1150.5], [-219, 1156], [-223, 1130], [-262, 1110], [-285, 1110], [-291, 1109], [-296, 1106.5], [-303, 1108], [-306.5, 1108.8], [-309.5, 1108.7], [-312.3, 1107.4], [-316, 1105], [-331, 1118], [-345, 1123], [-348, 1131], [-340, 1138], [-333, 1141], P(-3, -1), P(6, 5)], square, grey, 52, 3],
  ['cobble', [R(-62, -9), R(-58, -8.4), R(-19.5, -4.3), R(-4, -4.9), R(33, -4.9), [-348, 1132], [-331, 1121.5], [-316, 1109], [-316.5, 1100.2], [-369, 1122.3], [-423, 1147], [-436, 1155], [-455, 1165]], square, grey, 52, 3],
  ['walk', [R(-19.5, -4.6), R(-19.5, 4.2), R(28.8, 4.2), R(28.8, -.2), R(.2, -.2), R(.2, -4.9)], 1.75, '#b7b2a7', 51],
  ['deck', [R(-18.4, 5.3), R(-18.4, 4.2), R(28.8, 4.2), R(28.8, 12.2), R(-10.5, 9.6)], LOW, sand, 51],
  ['pool wall', [R(-18.4, 5.2), R(-45, 5.6), R(-45.6, 7.6), R(-45, 9.6), R(-10.3, 9.6), R(-12, 5.2)], LOW, sand, 51],
  ['pool side', [R(-58, -8.6), R(-19.4, -4.6), R(-19.4, -1.6), R(-58, -5.4)], LOW, ochre, 51],
  ['walk by the restaurant', [R(28, 8.4), R(28, 12.2), ...curve, P(24, 5.8), P(-4, 5.8), [-331, 1137], [-333, 1136.6]], LOW, sand, 51],
  ['coast walk', [...span(20, 60, 0, 5.8), P(20, 5.8)], LOW, sand, 51],
  ['coast walk east', [P(59.9, 0), P(62, 0), P(62.4, 3.4), P(82, 6), P(83, 9), P(59.9, 5.8)], LOW, sand, 51],
  ['floor', span(6, 62, 5.8, 14.5), FLOOR, '#8f8f8d', 51], ['timber', span(62, 80, 5.8, 14.5), FLOOR, '#8d8171', 44],
  ...[0, 1, 2].map(i => ['terrace', span(6, 80, 14.5 + i * 3.5, 18 + i * 3.5), STEP[i], sand, 51]),
  ['side wall', [P(3.4, 11.2), P(6.1, 11.2), P(6.1, 25.7), P(3.4, 25.7)], HIGH + .12, ochre, 51],
  ['walk to the changing rooms', [P(80, 5.8), P(80, 32.5), [-233, 1150.5], [-229, 1160], [-232, 1173], [-236, 1195], [-241, 1226], [-250.5, 1226], [-247.6, 1196], [-246.6, 1186]], (x, z) => Math.max(1.55, W.base(x, z) + LIFT, z < 1172 ? HIGH - (z - 1150) * .055 : 0), '#a39c8f', 51, 2.5],
  ['beach', [P(62.2, 3.6), P(61, -6), P(70, -9), P(80, -9), [-258, 1196], [-248.5, 1200], [-247, 1190], [-246.6, 1185], P(82, 6)], (x, z) => { const [a, o] = back(x, z), q = o + Math.max(0, a - 58.5) * .262; return q > 0 ? W.base(x, z) + .15 + q * .025 : Math.max(-.6, .95 + q * .24); }, '#c4bdad', 54, 1.5],
  ['platform', [R(18.6, 9), R(18.6, 21.5), R(23.4, 21.5), R(23.4, 9)], 1.2, '#b9a679', 51],
  ['west platform', [R(-6.6, 8), R(-6.6, 13.5), R(-1.4, 13.5), R(-1.4, 8)], 1.25, '#b9a679', 51],
  ['ramp', [R(-5.6, 13.4), R(-5.6, 22), R(-3.4, 22), R(-3.4, 13.4)], (x, z) => { const t = (x - BAYS[0]) * SEA[0] + (z - BAYS[1]) * SEA[1]; return 1.25 - clamp(t - 13.4, 0, 9) * .165; }, '#8f8672', 51, 1.2],
  ['jetty', [P(31, .5), P(31.4, -8.5), P(35, -8.5), P(35.2, .5)], 1.05, '#d9cfb4', 51],
];
const DECKS = ZONES.filter(z => /curve|walk|beach|platform|jetty|deck|pool|ramp/.test(z[0])).map(z => z[1]);

// ---- the land. The map's heights are 32 m apart and put this shore 3 to 7 m above the sea; in the photos it is little more than one
export function lowerShore() {
  const { G, nx, gx0, gz0, H } = W, X0 = -800, X1 = 90, Z0 = 720, Z1 = 1420, near = W.coast.flatMap(l => l.slice(1).map((q, i) => [l[i], q])).filter(([a]) => a[0] > -700 && a[0] < 0 && a[1] > 1000 && a[1] < 1500), cells = [], drop = new Map();
  for (let j = Math.ceil((Z0 - gz0) / G); j <= (Z1 - gz0) / G; j++) for (let i = Math.ceil((X0 - gx0) / G); i <= (X1 - gx0) / G; i++) {
    const x = gx0 + i * G, z = gz0 + j * G, k = j * nx + i; let d = 1e9;
    for (const [a, b] of near) { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); d = Math.min(d, hyp(x - a[0] - dx * t, z - a[1] - dz * t)); }
    if (!isLand(x, z)) d = 0; const fix = x > -500 && x < -200 && z > 1090 && z < 1300 && d < 52; if (!fix) cells.push(k); drop.set(k, fix ? Math.max(0, H[k] - .75 - .045 * Math.max(0, d - 8)) : 0);
  }
  // the drop at the shore fades out evenly over the blocks behind, so that no street gets steep
  for (let n = 0; n < 400; n++) for (const k of cells) { const a = drop.get(k - 1), b = drop.get(k + 1), c = drop.get(k - nx), d = drop.get(k + nx); if (a !== undefined && b !== undefined && c !== undefined && d !== undefined) drop.set(k, (a + b + c + d) / 4); }
  for (const [k, v] of drop) H[k] = Math.max(Math.min(H[k], .85), H[k] - v);
}
// after the ground is drawn: the terraces become the floor that everything stands on
export function bayFloor() {
  const X = -460, Z = 1100, D = .5, NX = 520, NZ = 300, F = new Float32Array(NX * NZ).fill(NaN); W.base = (x, z) => { const t = W.terrace; W.terrace = null; const h = groundH(x, z); W.terrace = t; return h; };
  for (const [, p, y] of ZONES) { const xs = p.map(q => q[0]), zs = p.map(q => q[1]); for (let j = Math.max(0, Math.floor((Math.min(...zs) - Z) / D)); j <= Math.min(NZ - 1, (Math.max(...zs) - Z) / D); j++) for (let i = Math.max(0, Math.floor((Math.min(...xs) - X) / D)); i <= Math.min(NX - 1, (Math.max(...xs) - X) / D); i++) { const x = X + i * D, z = Z + j * D; if (inPoly(p, x, z)) F[j * NX + i] = typeof y === 'function' ? y(x, z) : Math.max(y, W.base(x, z) + .03); } }
  const zone = (x, z) => { const i = Math.round((x - X) / D), j = Math.round((z - Z) / D); return i >= 0 && j >= 0 && i < NX && j < NZ && F[j * NX + i] === F[j * NX + i]; };
  // drop what the map had put here: kerbs, benches, bushes. Its pavements stay and pass underneath (ground() in district.js)
  const S = W.street;
  for (const q of S[0]) { const V = q[1], I = q[2], keep = [], at = (a, b) => zone((V[a * 2] + V[b * 2]) / 40 - 686, (V[a * 2 + 1] + V[b * 2 + 1]) / 40 + 1154); for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i], I[i + 1], I[i + 2]]; if (!(at(a, a) && at(b, b) && at(c, c) && at(a, b) && at(b, c) && at(c, a))) keep.push(a, b, c); } q[2] = keep; }   // what lies wholly under the squares can go
  for (const k of ['bench', 'info', 'bike', 'recy']) S[2][k] = (S[2][k] || []).filter(q => !zone(q[0] / 10, q[1] / 10)); S[1] = S[1].flatMap(q => { const out = []; let x = 0, z = 0, cur = null, px = 0, pz = 0; for (let i = 1; i < q.length; i += 2) { x += q[i]; z += q[i + 1]; if (zone(x / 20, z / 20)) cur = null; else if (cur) cur.push(x - px, z - pz); else out.push(cur = [q[0], x, z]); px = x; pz = z; } return out.filter(k => k.length > 4); }); W.trees = W.trees.filter(q => !zone(q[0] / 10, q[1] / 10) && !(q[2] === 3 && hyp(q[0] / 10 + 254.7, q[1] / 10 - 1187.8) < 4));
  S[5] = S[5].filter(q => !zone(q[0] / 10, q[1] / 10));
  W.decks = [...DECKS];
  // height at a place on the terraces, or null
  W.terrace = (x, z) => { const u = (x - X) / D, v = (z - Z) / D, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= NX - 1 || j >= NZ - 1) return null; const k = j * NX + i, a = F[k], b = F[k + 1], c = F[k + NX], d = F[k + NX + 1]; if (a !== a && b !== b && c !== c && d !== d) return null; const p = u - i, q = v - j, g = p < .5 ? q < .5 ? a : c : q < .5 ? b : d; if (a + b + c + d !== a + b + c + d) return g === g ? g : null; return (a * (1 - p) + b * p) * (1 - q) + (c * (1 - p) + d * p) * q; };
}

// ---- styles for the neighbours, and what is built by hand below
for (const i of [2934, 2939, 2946, 2850, 2847, 2846]) CUSTOM.add(i);
const GLASS = 13;
REAL[2941] = { fl: 3, gh: 3.7, fh: 3.1, wc: '#f5f4f0', bay: 4.4, t: (i, n, f) => i % 2 ? { t: 'win', w: 1.6, h: 1.5, fc: '#1f2123' } : { t: 'log', rail: GLASS, pier: .7, beam: .5, d: 1.3, back: '#eceae4', fc: '#1f2123' }, g: { t: 'glass', fc: '#f0efeb', awn: '#c8372f', awd: 2.2, band: '#f7f5f0' }, letters: ['Tea for Two', '#b3222c', 1.1, 'italic 700 1em Georgia, serif'] };
REAL[2848] = { fl: 4, gh: 3.3, fh: 3.15, wc: '#f4f3f0', bay: 4.9, t: (i, n, f) => f > 1 ? { t: 'log', frame: f % 2 ? '#8d7461' : '#9b8370', fd: .5, fw: .3, pier: .7, beam: .5, d: 1.7, rail: GLASS, back: '#e9e6df', fc: '#23282c', gl: .1, gr: .1 } : { t: 'log', pier: .5, beam: .45, d: 1.5, rail: GLASS, back: '#efede8', fc: '#23282c', gl: .1, gr: .1 }, g: { t: 'glass', fc: '#23282c', h: 2.7 }, par: .5, band: { c: '#fbfaf7', top: 1 }, pent: { d: 2.6, S: { fl: 1, gh: 3.1, fh: 3, wc: '#f7f6f3', bay: 4.2, par: .35, g: { t: 'glass', h: 2.6, fc: '#23282c' } } } };
REAL[2933] = { fl: 3, gh: 3.7, fh: 2.95, wc: '#f3f2ee', bay: 3.8, t: (i, n, f) => i % 3 === 1 ? { t: 'win', w: 1.7, h: 1.4, fc: '#2b2e31' } : { t: 'log', rail: i % 2 ? GLASS : 'solid', railc: '#f3f2ee', pier: .4, beam: .45, d: 1.3, fc: '#2b2e31' }, g: { t: 'glass', fc: '#2b2e31', band: '#f7f5f0', bh: .8, bd: .9 }, band: { c: '#ffffff' } };

export function bay({ Q, kit, tile, palm, lawn }) {
  const K = kit(Q.get(2934)), K2 = kit(Q.get(2850)), y = (x, z) => groundH(x, z), wood = C['#7a5236'], white = C['#f3f1eb'], steel = C['#c9ccce'], rust = C['#7d6a55'];
  // ---- floors, with their edges going down to the ground or into the water
  for (const [name, p, h, c, k, step] of ZONES) {
    const B = p[0][0] < -340 && name !== 'cobble' ? K : K2, q = ccw(p); B.sd = .3; if (step) { const t = W.terrace; W.terrace = h; lawn(B, p, .025, C[c], k, step); W.terrace = t; } else B.cap(q, h + .025, C[c], k);
    if (name === 'beach') continue; const rim = typeof h === 'number' ? q : q.flatMap((a, i) => { const b = q[(i + 1) % q.length], n = Math.ceil(hyp(b[0] - a[0], b[1] - a[1]) / 1.5); return Array.from({ length: n }, (_, j) => [a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); }); for (let i = 0; i < rim.length; i++) { const a = rim[i], b = rim[(i + 1) % rim.length], F = B.F(a, b, 0); if (F.l < .3) continue; const ya = typeof h === 'number' ? h : h(...a), yb = typeof h === 'number' ? h : h(...b); B.q(F, [[0, -1.6, 0], [0, ya + .025, 0], [F.l, yb + .025, 0], [F.l, -1.6, 0]], [0, 0, 1], C[name === 'cobble' ? '#c6bfb7' : ochre], 51); }
  }
  const G = (k, g, m, c, t = 15) => k.geo(g, m, C[c], t), box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n), TU = Math.atan2(-U[1], U[0]), TE = Math.atan2(-E[1], E[0]);   // turns that line things up with the two rulers
  const put = (k, g, [x, z], h, th, c, t) => G(k, g, M4(x, h, z, 0, th, 0), c, t);
  const line = (k, a, b, h, r, c) => k.beam([a[0], h, a[1]], [b[0], h, b[1]], r, C[c]);
  // ochre kerbs in front of each terrace, and the low one between the coast walk and the floor
  for (const o of [5.8, 14.5, 18, 21.5]) { const Y = { 5.8: FLOOR, 14.5: STEP[0], 18: STEP[1], 21.5: STEP[2] }[o]; for (let a = 6; a < 80; a += 6.2) { const p = P(a, o * (o > 7 ? wide(a) : 1)), q = P(Math.min(80, a + 6.2), o * (o > 7 ? wide(a + 6.2) : 1)), l = hyp(q[0] - p[0], q[1] - p[1]); put(K2, box(l, .1, .38), [(p[0] + q[0]) / 2 + IN[0] * .18, (p[1] + q[1]) / 2 + IN[1] * .18], Y + .03, Math.atan2(-(q[1] - p[1]), q[0] - p[0]), ochre, 51); } }
  // the wave: white floor breaking into the grey in a row of curls
  { const fl = (L, yy) => { const T = THREE.ShapeUtils.triangulateShape(L.map(q => new THREE.Vector2(...q)), []), id = L.map(q => { const p = P(...q); return K2.B.v(p[0], yy, p[1], 0, 1, 0, white, [q[0], q[1], 51, .3], [1, 3, 1]); }); for (const t of T) K2.B.i.push(id[t[0]], id[t[1]], id[t[2]], id[t[0]], id[t[2]], id[t[1]]); };
    const O = 9.4, N = 17, w = 52 / N, curl = [[0, 0], [.1, .2], [.18, .5], [.32, .8], [.55, .97], [.8, .9], [.96, .66], [.95, .4], [.82, .27], [.7, .33], [.69, .47], [.77, .53], [.76, .66], [.62, .7], [.5, .58], [.46, .36], [.52, .14], [.68, 0]];
    for (let i = 0; i < N; i++) { const a = 8 + i * w; fl(curl.map(([u, v]) => [a + u * w, O - v * 2.5]), FLOOR + .045); fl([[a, O - .01], [a, 14.5 * wide(a) - .1], [a + w, 14.5 * wide(a + w) - .1], [a + w, O - .01]], FLOOR + .045); } }
  // the square ochre basin at the head of the floor
  for (const [a0, a1, o0, o1] of [[2, 8, 6.4, 6.9], [2, 8, 10.6, 11.1], [2, 2.5, 6.9, 10.6], [7.5, 8, 6.9, 10.6]]) put(K2, box(a1 - a0, 1.15, o1 - o0), P((a0 + a1) / 2, (o0 + o1) / 2), FLOOR + .35, TE, ochre, 51); K2.cap(ccw([P(2.4, 6.8), P(7.6, 6.8), P(7.6, 10.7), P(2.4, 10.7)]), FLOOR + .8, C['#8a7a63'], 54);
  // round white planters and round seats along the promenade
  const bowl = new THREE.LatheGeometry([[0, .02], [.9, .02], [1.3, .22], [1.62, .5], [1.66, .56], [1.55, .58], [1.4, .5], [0, .46]].map(p => new THREE.Vector2(...p)), 26), seat = new THREE.LatheGeometry([[.42, .02], [.55, .16], [.58, .34], [.5, .44], [0, .46]].map(p => new THREE.Vector2(...p)), 18), leaf = new THREE.IcosahedronGeometry(.42, 1); let r = 0;
  const planter = ([x, z], big) => { const h = y(x, z) + .02; r++; G(K2, (big ? bowl : seat).clone(), M4(x, h, z), '#f3f1ec'); if (big) for (let i = 0; i < 5; i++) G(K2, leaf, M4(x + (rnd(r, i) - .5) * 1.7, h + .6, z + (rnd(r, i + 9) - .5) * 1.7, i, r, 0, 1, .75, 1), ['#6d8a45', '#587638', '#8a6a7c'][i % 3], 54); };
  for (let a = 12, i = 0; a < 80; a += 3.9, i++) if (i !== 4 && i !== 9) planter(P(a, 28.2 * wide(a)), i % 2 === 0); for (const q of [[-3, 14], [-7, 17], [-2, 20], [-9, 22]]) planter(P(...q), (q[0] & 1) === 0);
  // ---- pools of palms, as in the pictures: slim fan palms by the terraces and behind the covered bays
  for (const [x, z] of [[-298, 1122.5], [-292.5, 1125.5], [-287, 1128.5], [-277.5, 1131.5], [-275.5, 1128], [-272.8, 1131], [-256, 1130.5], [-248, 1130.5], [-243.5, 1133], [-238, 1136], [-232.5, 1138.5], [-227, 1141], [-222.5, 1149], ...[-14, -6, 3, 11, 19, 27].map((s, i) => R(s, -8 - i % 2 * 2.6)), ...[-30, -44, -54].map(s => R(s, -13))]) palm(x, z);
  // ---- lamps: grey poles with one long arm, along the promenade
  const lamp = (x, z, th) => { const h = y(x, z), f = [Math.sin(th), Math.cos(th)]; G(K2, cyl(.06, .1, 8, 10), M4(x, h + 4, z), '#9da1a3'); K2.beam([x, h + 7.4, z], [x + f[0] * 2.1, h + 7.15, z + f[1] * 2.1], .045, C['#9da1a3']); K2.beam([x, h + 8, z], [x + f[0] * 1.7, h + 7.2, z + f[1] * 1.7], .015, C['#9da1a3']); G(K2, new THREE.SphereGeometry(.34, 14, 8), M4(x + f[0] * 2.2, h + 7.1, z + f[1] * 2.2, 0, 0, 0, 1, .3, 1), '#dfe2e2'); };
  for (const a of [10, 30, 50, 70]) lamp(...P(a, 26.6 * wide(a)), Math.atan2(IN[0], IN[1])); for (const s of [-50, -34, -10, 8, 26]) lamp(...R(s, -7), Math.atan2(-SEA[0], -SEA[1]));

  baysHouse(K); restaurant(K, Q.get(2934)); platforms(); poolside(); changing(kit(Q.get(2846)), Q); alea(K2, Q.get(2946)); nero(K2, Q.get(2850));

  // the covered bays: a white roof on square pillars, benches and changing cabins in the shade behind
  function baysHouse(K) {
    const F = K.F(R(28.8, 0), R(0, 0), 1.77), L = F.l, n = 7, w = L / n; K.sd = .4; K.box(F, -.2, L + .2, 2.95, 3.5, -5.1, .35, white, 40); K.box(F, 0, L, 2.7, 2.95, -.45, -.02, white, 40);
    K.box(F, 0, .3, -.5, 2.95, -5, 0, white, 40); K.box(F, L - .3, L, -.5, 2.95, -5, 0, white, 40); K.box(F, 0, L, -.5, 2.95, -5, -3.7, C['#8f8a80'], 40);
    for (let i = 0; i <= n; i++) { const s = clamp(i * w, .3, L - .3); K.box(F, s - .27, s + .27, -.4, 2.95, -.5, .02, C['#d9d5ca'], 40, 'tb'); if (i < n) { const m = (i + .5) * w; if (i % 3 === 0) { K.box(F, m - 1.5, m + 1.5, .05, 2.1, -3.7, -3.62, C['#5b4a3c'], 44); } else if (i % 3 === 1) { for (const e of [-.95, .05, 1.05]) K.box(F, m + e - .42, m + e + .42, .05, 2, -3.7, -3.64, C['#6f7f86'], 45); } else K.box(F, m - 1.7, m + 1.7, .7, 1.9, -3.7, -3.64, C['#2d3236'], 43); K.box(F, m - 1.3, m + 1.3, .4, .47, -3.3, -2.8, wood, 44); for (const e of [-1.1, 1.1]) K.box(F, m + e - .05, m + e + .05, 0, .4, -3.2, -2.9, C['#3a3d40'], 15, 'tb'); } }
    // the light canopy in front, on white poles, and the long stone benches at the edge of the walk
    K.box(F, 0, L, 2.86, 2.93, .35, 2.1, C['#e7e4db'], 15); for (let i = 0; i <= 5; i++) { const p = K.pt(F, .3 + i * (L - .6) / 5, 2); K.column(p[0], p[1], 1.7, 4.65, .05, white); G(K, box(.5, .1, .16), M4(p[0], 4.95, p[1], 0, TU, 0), '#eceae4'); }
    for (let s = -12; s < 27; s += 6.3) stone(R(s + 2, 3.7), 1.77, TU);
    hashWall(R(0, -3.7), R(28.8, -3.7)); hashWall(R(0, -5), R(28.8, -5)); hashWall(R(0, 0), R(0, -5)); for (let i = 0; i <= n; i++) { const s = clamp(i * w, .3, L - .3); hashWall(R(s - .2, -.25), R(s + .2, -.25)); }
  }
  function stone([x, z], h, th) { const c = Math.cos(th), s = -Math.sin(th); G(K, box(3.7, .16, .52), M4(x, h + .47, z, 0, th, 0), '#d9d4c6', 51); for (const e of [-1.45, 1.45]) G(K, box(.4, .4, .46), M4(x + c * e, h + .2, z + s * e, 0, th, 0), '#cdc7b7', 51); }
  // the restaurant on the water: a pink stone plinth, glass between olive posts, cream awnings hanging out over the walk
  function restaurant(K, q) {
    const O = ccw(q.p), base = LOW, H = 3.35; K.sd = .35; for (let i = 0; i < O.length; i++) {
      const F = K.F(O[i], O[(i + 1) % O.length], base), sea = F.nx * SEA[0] + F.nz * SEA[1] > .5 || F.nx * U[0] + F.nz * U[1] > .8 && F.l < 9; if (F.l < .3) continue; K.box(F, -.25, F.l + .25, H, H + .42, -.6, .55, C['#6a5647'], 44);
      if (sea) { K.front(F, 0, F.l, -1.2, 1, 0, C['#cda28a'], 51); K.box(F, -.03, F.l + .03, 1, 1.08, -.2, .08, C['#dcb8a2'], 15); const n = Math.max(2, Math.round(F.l / 2.6)), w = F.l / n; K.pane(F, { a: 0, b: F.l, c: 1.08, d: H }, -.12, C['#4d5140'], 43, w / 2, 0);
        for (let j = 0; j <= n; j++) K.box(F, j * w - .07, j * w + .07, 1.08, H, -.1, .06, C['#a39a55'], 15, 'tb'); for (let j = 0; j < n; j++) { const d = 1.15 + .25 * rnd(j, 5), f = .75 + .35 * rnd(j, 8), a = j * w + .1, b = a + w - .2; for (const e of [1, -1]) K.q(F, [[a, H - .03, .1], [a, H - f, d], [b, H - f, d], [b, H - .03, .1]], [0, e * .8, e * .6], C['#e6dfcd'], 40); K.front(F, a, b, H - f - .2, H - f, d, C['#ddd5c0'], 40); } }
      else { K.front(F, 0, F.l, -1.2, H, 0, white, 40); if (F.l > 5) { const n = Math.round(F.l / 4), w = F.l / n; for (let j = 0; j < n; j++) K.pane(F, { a: j * w + .5, b: j * w + w - .5, c: 1.6, d: 3 }, .03, C['#efede6'], 43, 1); } }
    }
    const top = base + H + .42; K.cap(inset(O, -.5), top + .01, C['#e6e3da'], 42); K.cope(inset(O, -.5), top + .1, C['#6a5647'], .02, .12); { const F = K.F(R(52, 1), R(43, 1), top); K.box(F, 0, 9, 0, 1.5, -4.2, 0, white, 40); K.pane(F, { a: .5, b: 8.5, c: .35, d: 1.2 }, .02, C['#d9d7d0'], 43, 1.4); }
    const S = O.map((p, i) => K.F(p, O[(i + 1) % O.length], base)).sort((a, b) => b.l - a.l).slice(0, 2); for (const F of S) K.text(F, F.l * .5, H + .2, .58, .38, 'TA BANIA', { c: '#f2e6cf', f: '600 1em Georgia, serif', w: 3 });
    // tables in the shade at its west end
    for (const [s, t] of [[25.4, 6], [22.2, 6.2], [26.4, 9.4], [23.4, 9.6]]) W.deck.push([...R(s, t), TU + s, 1 + (s | 0) % 4, LOW + .03]); for (const [s, t] of [[23.8, 6.1], [24.9, 9.5]]) W.shade.push([...R(s, t), TU, 0, LOW + .03]);
  }
  // steel handrail through points [x, z, height]
  function rail(pts, c = steel, r = .032) { for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], l = hyp(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 1.7)); for (const h of [1, .55]) K.beam([a[0], a[2] + h, a[1]], [b[0], b[2] + h, b[1]], h === 1 ? r : r * .7, c); for (let j = i > 1 ? 1 : 0; j <= n; j++) { const t = j / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, h = a[2] + (b[2] - a[2]) * t; K.beam([x, h - .1, z], [x, h + 1, z], r, c); } } }
  function ladder([s, t], dir, h) {                                         // steps going down into the water; dir: along the bays (+1, -1)
    const at = (k, w) => R(s + dir * k, t + w); for (let i = 0; i < 6; i++) { const [x, z] = at(.25 + i * .32, 0); G(K, box(.3, .05, 1.05), M4(x, h - .12 - i * .27, z, 0, TU, 0), '#8b7f6d'); } for (const w of [-.55, .55]) { const a = at(0, w), b = at(2.1, w); K.beam([a[0], h + .95, a[1]], [b[0], h - .75, b[1]], .035, steel); K.beam([a[0], h - .1, a[1]], [a[0], h + .95, a[1]], .035, steel); K.beam([b[0], h - 1.7, b[1]], [b[0], h - .75, b[1]], .035, steel); K.beam([a[0], h - .1, a[1]], [b[0], h - 1.75, b[1]], .03, steel); } }
  function platforms() {
    const e = (s, t, h) => [...R(s, t), h], mat = (s0, s1, t0, t1, h) => K.cap(ccw([R(s0, t0), R(s1, t0), R(s1, t1), R(s0, t1)]), h + .05, C['#2f6fd0'], 45);
    mat(18.7, 19.8, 11, 21.4, 1.2); mat(22.2, 23.3, 11, 21.4, 1.2); mat(19.8, 22.2, 19.9, 21.4, 1.2); rail([e(18.75, 12.6, 1.2), e(18.75, 18.4, 1.2)]); rail([e(18.75, 19.9, 1.2), e(18.75, 21.3, 1.2), e(21, 21.35, 1.2)]); rail([e(23.25, 12.6, 1.2), e(23.25, 17.4, 1.2)]); ladder([23.4, 18.6], 1, 1.2); ladder([18.6, 19.15], -1, 1.2);
    rail([e(-6.5, 8.6, 1.25), e(-6.5, 13.4, 1.25)], rust); rail([e(-1.5, 10.6, 1.25), e(-1.5, 13.4, 1.25), e(-3.3, 13.4, 1.25)], rust); for (const s of [-5.5, -3.5]) rail([e(s, 13.5, 1.25), e(s, 21.8, -.05)], rust);
    for (const o of [-2.5, -7.6]) for (const a of [31.9, 34.5]) K2.column(...P(a, o), -1.6, 1.05, .28, C['#a99b7c']); for (let i = 1; i < 4; i++) { const p = P(31.2, -i * 2.1), q = P(35.1, -i * 2.1); line(K2, p, q, 1.075, .02, '#8f8468'); }
    // two flagpoles on the wave floor and one by the platforms
    for (const [p, c] of [[P(30, 7.2), '#2a66c4'], [P(31.6, 7.2), '#f0c23c'], [R(12, 5), '#2a66c4']]) { const h = y(...p); K2.beam([p[0], h, p[1]], [p[0], h + 6.4, p[1]], .045, white); const F = K2.at(p[0] + .72, p[1], 0, 1.4, h); for (const d of [1, -1]) K2.q(F, [[0, 5.2, 0], [0, 6.2, 0], [1.4, 6.1, .12 * d], [1.4, 5.15, .12 * d]], [0, 0, d], C[c], 40); }
    // rocks, brown and worn flat, wherever the sea meets the shore
    const rock = [1, 2, 3, 4].map(i => boulder(2, i)); let k = 0; const rocks = (n, f, size, k0 = K) => { for (let i = 0; i < n; i++) { const j = ++k, [x, z] = f(i, rnd(j, 1), rnd(j, 2)), s = size * (.55 + rnd(j, 3) * .9); G(k0, rock[j % 4], M4(x, .1 + s * .12 + rnd(j, 5) * .2, z, rnd(j, 6) * .4, rnd(j, 7) * 6, rnd(j, 8) * .4, s * 1.45, s * .52, s * 1.1), ['#8b7a60', '#9c8a6b', '#74664f', '#aa9a7a'][(j >> 2) % 4], 55); } };
    rocks(9, (i, a, b) => R(-1 + a * 15, 13 + b * 2.5), 2.3); rocks(6, (i, a, b) => R(-13 + a * 5, 11 + b * 3), 2);
    rocks(26, (i, a, b) => R(-10 + a * 29, 10.6 + b * 2.6), 1.25); rocks(12, (i, a, b) => R(-46.5 - a * 5, 5.5 + b * 5), 1.35); rocks(14, (i, a, b) => R(25 + a * 14, 13.6 + b * 2), .95); rocks(34, (i, a, b) => P(37 + a * 26, -1 - b * 3.4), .9, K2); rocks(16, (i, a, b) => P(6 + a * 24, -7 - b * 3 + Math.abs(a - .5) * 7), .7, K2);
    rocks(80, (i, a, b) => [-257.5 + b * 10.5, 1191 + a * 37], 1.7, K2); rocks(26, (i, a, b) => [-262 + b * 6, 1190 + a * 34], 1.1, K2);
  }
  function poolside() {
    // two ochre steps along the pool, a ladder, the shade roof and its benches
    for (const [t, h, d] of [[0, 1.6, .5]]) { const F = K.F(R(-19.6, -1.6 - 3 + t), R(-57, -5.4 - 3.2 + t), 0); K.box(F, 0, F.l, .9, h, -.2, d, C[ochre], 51); }
    { const a = R(-19.7, .7), b = R(-19.7, 1.3); for (const p of [a, b]) K.beam([p[0], -1, p[1]], [p[0], 2, p[1]], .03, steel); for (let i = 0; i < 6; i++) line(K, a, b, -.6 + i * .32, .022, '#c9ccce'); }
    const F = K.F(R(-22, -9.6), R(-38, -11.2), 1.8); K.box(F, 0, F.l, 2.75, 2.85, -1.6, 1.9, C['#8d9194'], 42); for (let s = .2; s < F.l; s += 3.1) for (const o of [-1.4, 1.7]) { const p = K.pt(F, s, o); K.column(p[0], p[1], 1.3, 4.6, .055, C['#7d8285']); } for (const s of [-24.5, -29.5, -34.5]) stone(R(s, -9.6 + (s + 22) * .1), 1.8, TU - .1);
    for (const [s, t] of [[-15, 3.4], [16.2, 3.4]]) { const [x, z] = R(s, t); G(K, cyl(.24, .2, .85, 14), M4(x, 2.2, z), '#2b6fae'); G(K, cyl(.26, .26, .08, 14), M4(x, 2.66, z), '#1f4e80'); }
    // the bronze boy with a fish under his arm, looking inland from the edge of the deck
    { const [x, z] = R(9, 9.4), b = '#4b5140', q = Math.atan2(-SEA[0], -SEA[1]), g = (geo, X, Y, Z, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) => K.geo(geo, M4(x, LOW + .52, z, 0, q, 0).multiply(M4(X, Y, Z, rx, 0, rz, sx, sy, sz)), C[b], 55); G(K, box(1.15, .5, .9), M4(x, LOW + .27, z, 0, q, 0), '#8f8a80', 51); const cap = (a, l) => new THREE.CapsuleGeometry(a, l, 4, 10);
      for (const s of [-1, 1]) { g(cap(.062, .3), s * .1, .28, 0, 0, s * .06); g(cap(.075, .26), s * .085, .66, .01, 0, s * .04); g(box(.09, .06, .22), s * .11, .03, .05); g(cap(.043, .5), s * .245, .98, .02, .06, s * .08); } g(cap(.145, .34), 0, 1.06, 0, 0, 0, 1.15, 1, .72); g(cap(.15, .06), 0, .86, 0, 0, 0, 1.05, 1, .75); g(cap(.045, .06), 0, 1.38, 0); g(new THREE.SphereGeometry(.125, 14, 12), 0, 1.53, .01, 0, 0, .9, 1.15, 1); g(cap(.085, .5), .04, .86, -.17, 0, PI / 2, 1.2, 1, .7); g(new THREE.ConeGeometry(.15, .2, 4), .5, .86, -.17, 0, PI / 2, 1, 1, .3); hashWall([x - .5, z], [x + .5, z]); }
    // people in the water up to their shoulders, and others on towels in the sun
    { const skin = ['#d9a07a', '#c98a63', '#e3b592', '#a86e4c'], hair = ['#3a2a20', '#6b4a2c', '#c9a35c', '#8d8a86'], head = new THREE.SphereGeometry(.12, 12, 10), limb = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 8), suit = ['#1f4f8a', '#c23b3b', '#2c2c30', '#e0b437', '#2f8a78'];
      [[-28, 1.5], [-34, 2.8], [-41, 1], [27, 19], [30, 22], [14, 23], [44, 20], [48, 17.5], [-14, 19]].forEach(([s, t], i) => { const [x, z] = R(s, t), a = i * 2.3, g = (geo, X, Y, Z, rx = 0, rz = 0, c = skin[i % 4], sx = 1, sy = 1, sz = 1) => K.geo(geo, M4(x, .27, z, 0, a, 0).multiply(M4(X, Y, Z, rx, 0, rz, sx, sy, sz)), C[c], 15); g(head, 0, .3, 0, 0, 0, undefined, .92, 1.18, 1); g(head, 0, .335, -.025, 0, 0, hair[i % 4], 1, 1.1, 1.02); g(limb(.06, .06), 0, .14, 0); g(limb(.13, .2), 0, -.02, 0, 0, PI / 2); g(limb(.07, .2), 0, .06, -.01, 0, PI / 2);
        const F = M4(x, .27, z, 0, a, 0), seg = (r, p, q) => { const A = new THREE.Vector3(...p), D = new THREE.Vector3(...q).sub(A), l = D.length(); K.geo(limb(r, l), F.clone().multiply(new THREE.Matrix4().compose(A.addScaledVector(D, .5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.normalize()), new THREE.Vector3(1, 1, 1))), C[skin[i % 4]], 15); };
        for (const e of [-1, 1]) { const up = i % 3 === 1 && e > 0 ? .1 : 0; seg(.05, [e * .2, .01, 0], [e * .36, -.045 + up * .5, .17]); seg(.038, [e * .36, -.045 + up * .5, .17], [e * .24, -.03 + up, .4]); seg(.03, [e * .24, -.03 + up, .43], [e * .23, -.03 + up, .5]); } });   // shoulder, elbow, hand
      [[P(24, 16.4 * wide(24)), 0], [P(33, 16.4 * wide(33)), 1], [P(35, 16.4 * wide(35)), 2], [P(51, 20 * wide(51)), 3], [P(44, 16.4 * wide(44)), 4], [R(4, 6.6), 5], [R(14, 7), 6], [R(-31, 7.6), 7]].forEach(([[x, z], i]) => { const h = y(x, z) + .03, a = TE + (i % 3 - 1) * .2, g = (geo, X, Y, Z, rx = 0, rz = 0, c = skin[(i + 1) % 4], sx = 1, sy = 1, sz = 1) => K2.geo(geo, M4(x, h, z, 0, a, 0).multiply(M4(X, Y, Z, rx, 0, rz, sx, sy, sz)), C[c], 15); g(box(.95, .025, 2), 0, .02, 0, 0, 0, ['#2f79c2', '#e4e0d4', '#d8653f', '#3f9c86'][i % 4]); g(limb(.15, .32), 0, .15, -.32, PI / 2, 0, undefined, 1.2, 1, .75); g(limb(.155, .08), 0, .15, .05, PI / 2, 0, suit[i % 5], 1.15, 1, .75); g(head, 0, .15, -.83, 0, 0, hair[(i + 2) % 4]); g(head, 0, .175, -.81, 0, 0, undefined, .9, 1, 1); for (const e of [-1, 1]) { g(limb(.065, .72), e * .1, .1, .56, PI / 2); g(limb(.045, .5), e * .27, .08, -.24, PI / 2, e * .12); } }); }
    // exercise machines in green on the wave floor, and a lifeguard's tower of dark timber further along
    for (const [a, o] of [[47, 11], [50.5, 12.6], [53.5, 10.6], [57, 12.4]]) { const p = P(a, o), m = FLOOR + .04; G(K2, cyl(.07, .07, 1.5, 10), M4(p[0], m + .75, p[1]), '#235a3c'); G(K2, box(1.5, .07, .4), M4(p[0], m + .42, p[1], 0, a, 0), '#235a3c'); G(K2, box(.9, .05, .05), M4(p[0], m + 1.45, p[1], 0, a + 1.57, 0), '#d8b13c'); for (const e of [-.55, .55]) G(K2, cyl(.035, .035, .9, 8), M4(p[0] + Math.cos(a) * e, m + .75, p[1] - Math.sin(a) * e, .2, a, 0), '#2f6e4c'); }
    { const x = -245.5, z = 1231, h = y(x, z), D = '#4a3022'; G(K2, box(2.6, .7, 2.6), M4(x, h + .2, z), '#d8d2c4', 51); for (const a of [-1, 1]) for (const b of [-1, 1]) G(K2, box(.2, 5.2, .2), M4(x + a * .95, h + 3, z + b * .95, b * -.05, 0, a * .05), D, 44); G(K2, box(2, 1.9, 2), M4(x, h + 1.5, z), D, 44); G(K2, box(2.3, .14, 2.3), M4(x, h + 2.9, z), D, 44); for (const s of [-1, 1]) for (const e of [3.4, 3.9]) { G(K2, box(2.1, .08, .06), M4(x, h + e, z + s * 1), D); G(K2, box(.06, .08, 2.1), M4(x + s, h + e, z), D); } G(K2, box(3, .14, 3), M4(x, h + 5.7, z, .06, 0, 0), D, 44); G(K2, cyl(.03, .03, 2.4, 6), M4(x + 1.1, h + 6.4, z), '#f0f0ec'); G(K2, box(.7, .45, .03), M4(x + 1.5, h + 7.2, z), '#f0c23c'); G(K2, new THREE.CapsuleGeometry(.27, 2.1, 4, 12), M4(x - 1.2, h + 1.9, z - .3, 0, 0, .06, .3, 1, 1), '#eedc4c'); }
  }
  // the changing rooms: low white blocks under dark flat roofs, brown louvred doors towards the sea
  function changing(K, Q) {
    for (const i of [2846, 2847]) { const O = ccw(Q.get(i).p), b = Math.max(...O.map(p => y(...p))), H = 2.95; K.sd = .3; O.forEach((p, j) => { const F = K.F(p, O[(j + 1) % O.length], b); K.front(F, 0, F.l, -1.6, H, 0, white, 40); K.box(F, -.45, F.l + .45, H, H + .3, -.5, .45, C['#e9e6de'], 15); const n = Math.max(1, Math.round(F.l / 2.5)), w = F.l / n; if (F.nx < -.5) for (let e = 0; e < n; e++) { K.box(F, e * w + .3, e * w + w - .3, .05, 2.35, 0, .05, C['#6d4632'], 45); K.box(F, e * w - .12, e * w + .12, 0, H, 0, .22, white, 40, 'tb'); } else for (let e = 0; e < n; e++) K.pane(F, { a: e * w + .5, b: e * w + w - .5, c: 2, d: 2.6 }, .03, C['#e9e9e6'], 43, .8); if (i === 2846 && F.nx < -.5) K.text(F, F.l / 2, H + .72, .1, .5, 'ΔΗΜΟΤΙΚΑ ΜΠΑΝΙΑ  ·  MUNICIPAL BATHS', { c: '#1f5b93', f: '700 1em Arial, sans-serif', w: 10.5 }); }); K.cap(inset(O, -.45), b + H + .31, C['#4b4743'], 40); const c = O.reduce((a, p) => [a[0] + p[0] / O.length, a[1] + p[1] / O.length], [0, 0]); for (const e of i === 2846 ? [-6, 0, 6] : [0]) G(K, cyl(.35, .42, .5, 12), M4(c[0] - e * .18, b + H + .5, c[1] + e * .98), '#d9cfa8'); }
  }
  // Alea: a glazed ground floor behind a garden of cream parasols, pale stone floors above with white slabs
  function alea(K, q) {
    const O = ccw(q.p), b = Math.max(...O.map(p => y(...p))); K.mass(O, b, { fl: 1, gh: 3.6, fh: 3, wc: '#f4f2ec', bay: 4, par: .35, g: { t: 'glass', fc: '#3b3029', h: 2.9, band: '#6f4636', bh: .5, bd: .35 }, rc: '#d9d4c8' }, { bi: 2946, lo: -1 });
    const S = { fl: 1, gh: 3.1, fh: 3, wc: '#dccbb0', bay: 3.6, par: .3, co: .55, ct: .3, cor: '#f8f7f3', g: { t: 'win', w: 1.7, h: 2.1, sill: .1, fc: '#e9e6de' } }; const L1 = inset(O, 1.15); K.mass(L1, b + 3.6, { ...S, g: { t: 'glass', pier: 1.5, h: 2.3, fc: '#e9e6de' } }, { bi: 2946, lo: 0, g0: .05 });
    const cen = O.reduce((a, p) => [a[0] + p[0] / 3, a[1] + p[1] / 3], [0, 0]), sm = L1.map(p => [cen[0] + (p[0] - cen[0]) * .62 + 1.5, cen[1] + (p[1] - cen[1]) * .62 - .3]); K.mass(sm, b + 6.9, S, { bi: 2946, lo: 0, g0: .05 }); for (let i = 0; i < 3; i++) W.heaters.push([cen[0] + i * 2 - 1, b + 10.1, cen[1] + .3 * i]);
    const F = O.map((p, i) => K.F(p, O[(i + 1) % 3], b)).sort((u, v) => v.nz - u.nz)[0], th = Math.atan2(F.nx, F.nz); K.text(F, F.l / 2, 4, .5, .8, 'ALEA', { c: '#f8f4ea', f: '400 1em Georgia, serif', w: 3.4 }); for (let i = 0; i < 6; i++) for (const o of [2.4, 6]) { const p = K.pt(F, 1.8 + i * 3.5, o); if ((i + o) % 5 < 4.4) { W.shade.push([...p, th, 0]); W.deck.push([...p, th + i, (i + (o | 0)) % 5, y(...p) + .04]); } }
    for (let s = .5; s < F.l + 1; s += 1.1) { const p = K.pt(F, s, 8.4); if (Math.abs(s - F.l / 2) < 1.4) continue; G(K, box(.95, .5, .5), M4(p[0], y(...p) + .27, p[1], 0, Math.atan2(-F.uz, F.ux), 0), '#ece9e0'); G(K, leaf, M4(p[0], y(...p) + .75, p[1], s, s, 0, 1.1, .9, .9), s % 2 < 1 ? '#54713a' : '#6b8744', 54); }
  }
  // Caffè Nero and Pizza Hut: dark steel floors stacked with open terraces, a louvred side, and the tall sign on its pole
  function nero(K, q) {
    const O = ccw(q.p), b = Math.max(...O.map(p => y(...p))) + .05, dark = C['#38383a'], S = O.map((p, i) => K.F(p, O[(i + 1) % 4], b)), F = S.find(f => f.nz > .7), I = S.indexOf(F), L = F.l, D = S[(I + 1) % 4].l, east = S.find(f => f.nx > .7), west = S.find(f => f.nx < -.7), north = S.find(f => f.nz < -.7), h = [0, 3.5, 7, 10.3]; K.sd = .45;
    for (const f of S) f.l > 1 && K.front(f, 0, f.l, -1.5, .05, 0, dark, 51);
    for (let i = 0; i < 3; i++) { const y0 = h[i], y1 = h[i + 1] - .35, set = i ? 3.1 : 1.2;                      // sea side: glass well back under each slab
      K.pane(F, { a: .3, b: L - .3, c: y0, d: y1 }, -set, C['#1d1f21'], 43, 1.7, 2.4); K.flat(F, 0, L, y0 + .02, -set, i ? .1 : 0, C['#7c5a42'], 44); for (const s of [.25, L / 2, L - .25]) K.box(F, s - .13, s + .13, y0, y1, -.45, -.18, dark, 15, 'tb');
      const out = [2.5, 1.7, 2.7][i]; K.box(F, -.5, L + .5, y1, h[i + 1], -set - .2, out, dark, 15); if (i < 2) { const G2 = K.F(O[I], O[(I + 1) % 4], b + h[i + 1] + .02); K.front(G2, -.4, L + .4, 0, 1.05, out - .1, C['#dfe7ea'], GLASS); K.flat(F, -.4, L + .4, h[i + 1] + .02, -.2, out, C['#7c5a42'], 44); for (const s of [2.6, 6.2, 9.8, 13]) if (s < L) W.deck.push([...K.pt(F, s, .2), s, 1 + (s | 0) % 4, b + h[i + 1] + .03]); }
      for (const f of [north]) { K.front(f, 0, f.l, y1, h[i + 1], .05, dark, 15); K.pane(f, { a: .3, b: f.l - .3, c: y0, d: y1 }, -.1, C['#1d1f21'], 43, 1.6, 2.4); }
      for (const [f, c, k] of [[east, '#c9c0ae', 44], [west, '#e4e0d6', 40]]) { const back = f === east ? [set, f.l] : [0, f.l - set]; K.front(f, ...back, y0, h[i + 1], 0, C[c], k); if (f === west && i) K.pane(f, { a: 5, b: 9, c: y0 + .6, d: y1 - .3 }, .03, C['#1d1f21'], 43, 1.3); }
    }
    // cream awning over the ground floor terrace, roof terrace beams, the tanks on top
    for (const e of [1, -1]) K.q(F, [[.2, 3.1, 2.5], [.2, 2.6, 5.2], [L - .2, 2.6, 5.2], [L - .2, 3.1, 2.5]], [0, e, .2], C['#e9e4d6'], 40); for (const s of [.4, L - .4]) { const p = K.pt(F, s, 5.1); K.column(p[0], p[1], b, b + 2.6, .05, dark); } K.cap(O, b + 10.32, C['#8a8781'], 40); K.box(F, .5, L - 5, 10.3, 12.6, -12.5, -6.5, C['#d9ccb2'], 40); for (let i = 0; i < 5; i++) { const p = K.pt(F, 2 + i * 1.7, -5); G(K, new THREE.SphereGeometry(.62, 14, 10), M4(p[0], b + 11.1, p[1]), '#eceae4'); G(K, cyl(.4, .4, .5), M4(p[0], b + 10.5, p[1]), '#9a9a98'); }
    K.text(F, L * .32, 3.32, 2.53, .3, 'PIZZA HUT', { c: '#f2f2ee', bg: '#a31d25', w: 2.4 }); K.text(F, L * .62, 6.83, 1.73, .3, 'CAFFÈ NERO', { c: '#f4f6f6', w: 2.8 }); K.text(north, north.l * .5, 3.32, .3, .75, 'CAFFÈ NERO', { c: '#14222c', bg: '#6fb1dc', w: 5 });
    // the tall sign: blue board above a black one with a red disc
    { const p = K.pt(F, 2.2, 9), g = y(...p), T = K.at(p[0], p[1], Math.atan2(F.nx, -F.nz), 2.3, g); K.column(p[0], p[1], g, g + 5, .11, C['#1c1d1f']); for (const [u, v, d] of [[T, 1, .17], [K.at(p[0], p[1], Math.atan2(F.nx, -F.nz) + PI, 2.3, g), 1, .17]]) { K.box(u, 0, 2.3, 5, 7.1, 0, d, C['#74b4de'], 15); K.text(u, 1.15, 6.55, d + .03, .42, 'CAFFÈ', { c: '#13222d', w: 1.5 }); K.text(u, 1.15, 5.8, d + .03, .85, 'NERO', { c: '#13222d', w: 2 }); K.box(u, .15, 2.15, 2.8, 4.8, 0, d, C['#1b1b1d'], 15); const [x, z] = K.pt(u, 1.15, d + .02), m = M4(x, g + 3.8, z, 0, Math.atan2(u.nx, u.nz), 0).multiply(M4(0, 0, 0, PI / 2, 0, 0)); G(K, cyl(.82, .82, .03, 28), m, '#c4202b'); K.text(u, 1.15, 3.98, d + .06, .4, 'PIZZA', { c: '#ffffff', w: 1.25 }); K.text(u, 1.15, 3.56, d + .06, .4, 'HUT', { c: '#ffffff', w: .85 }); } }
    // terrace in front: low white wall, dark parasols' tables, a pale glass screen on the east side
    const th = Math.atan2(F.nx, F.nz); for (const s of [2.2, 5.8, 9.4, 13]) { W.deck.push([...K.pt(F, s, 3.6), s, 1 + (s | 0) % 4, y(...K.pt(F, s, 3.6)) + .04]); if (s > 3) W.deck.push([...K.pt(F, s, 7.2), s, (s | 0) % 5, y(...K.pt(F, s, 7.2)) + .04]); } W.shade.push([...K.pt(F, 7.6, 7.2), th, 0], [...K.pt(F, 11.4, 7.2), th, 0]); { const a = K.pt(F, -.3, .4), c = K.pt(F, -.3, 8.6), X = K.F(c, a, b), Y = K.F(a, c, b), pane = [K.F(c, a, b + .82), K.F(a, c, b + .82)]; for (const s of [X, Y]) { K.front(s, 0, s.l, -.6, .8, .08, white, 40); } for (const s of pane) K.front(s, 0, s.l, 0, 1, .02, C['#cfe3dd'], GLASS); K.box(X, 0, X.l, .8, .82, -.08, .08, white, 40); hashWall(a, c); }
  }
  // cream parasols and loungers on the timber deck and the first terrace above it
  for (let a = 63.5; a < 79; a += 3.7) for (const [o, h] of [[8.4, FLOOR], [12.4, FLOOR], [17.6, STEP[0]]]) { const p = P(a, o * (o > 14 ? wide(a) : 1)); W.shade.push([...p, TE, 0, h + .04]); for (const e of [-.85, .85]) W.beds.push([p[0] + E[0] * e, p[1] + E[1] * e, Math.atan2(IN[0], IN[1]), 0, h + .04]); }
}
