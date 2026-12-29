// The parts you can see on a tuned car: wheels, spoiler, body kit, bonnet scoop, vinyls, paint finish, window tint, underglow, exhaust and ride height.
// They are fitted to the finished car model by measuring its surface, so one design fits all nine cars. dress() works on your own car and on a friend's copy of it; undress() takes everything off again.
import * as THREE from 'three';
import { cbox, plate, sheet, join, bar } from './sti.js';
import { crease, lathe, at } from './coachwork.js';
import { WHEELC, VINYLC, NEONC } from './tune.js';
import { together } from './lean.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, S = THREE.DoubleSide;
// scoop: where a wide factory scoop starts, half its width and its height, so that a new one covers it
// where the exhaust ends; twin: one on each side. cut: the factory wing that a different spoiler replaces, everything behind z and above y (the third number lifts y towards the rear window)
export const FIT = {
  sti: { pipe: [-.36, .2, 2.22], cut: [1.6, 1.022] }, cayman: { pipe: [0, .292, 2.12] }, s2000: { pipe: [.5, .262, 2.04], twin: true }, mx5: { pipe: [.5, .235, 2.0] }, colt: { pipe: [.35, .255, 1.83], hatch: true }, prado: { pipe: [.55, .4, 2.28], hatch: true },
  wagon: { pipe: [-.36, .29, 2.17], hatch: true, scoop: [-1.575, .365, .1] },
  golfr: { pipe: [.6, .285, 2.05], twin: true, hatch: true }, hilux: { pipe: [.55, .42, 2.67] },
  note: { pipe: [.4, .27, 1.93], hatch: true }, evo: { pipe: [-.47, .315, 2.25], cut: [1.71, 1.03, .22] }, gc8: { pipe: [-.375, .262, 2.23], cut: [1.53, 1.035] },
};
const stick = m => { m.defines.STICK = 1; return m; }, std = o => stick(new THREE.MeshStandardMaterial(o)), phys = o => stick(new THREE.MeshPhysicalMaterial(o)),   // STICK: moves with the camera, so no motion blur
  lazy = f => { let v; return () => v ||= f(); };
const carbon = lazy(() => phys({ color: 0x17191c, metalness: .35, roughness: .42, clearcoat: .8, clearcoatRoughness: .12, side: S })), metal = lazy(() => std({ color: 0xb9bec4, metalness: .9, roughness: .28, side: S })), dark = lazy(() => std({ color: 0x0b0c0e, roughness: .85, side: S })), lampM = lazy(() => std({ color: 0xf4f0dc, emissive: 0xfff1c8, emissiveIntensity: .7, roughness: .2 })), burnt = lazy(() => std({ color: 0x6d6a86, metalness: .95, roughness: .25, side: S }));
const rimM = new Map(), wheelMat = i => { if (!rimM.has(i)) rimM.set(i, std({ color: WHEELC[i], side: S, ...(i === 8 ? { metalness: 1, roughness: .07 } : i === 1 ? { metalness: .3, roughness: .4 } : i === 2 ? { metalness: .1, roughness: .4 } : { metalness: .65, roughness: .3 }) })); return rimM.get(i); };

// ---------- wheels. r: rim radius, h: half the tyre's width; made once for each size
const rims = new Map();
function rim(design, r, h) {
  const id = [design, Math.round(r * 500), Math.round(h * 500)].join(); if (rims.has(id)) return rims.get(id); const L = (P, n = 44) => { const g = new THREE.LatheGeometry(P.map(q => new THREE.Vector2(...q)), n).rotateZ(-Math.PI / 2); g.deleteAttribute('uv'); return g; }, face = h * .7, G = [];
  // a spoke stands on +y; x is the way out of the car. tilt leans its outer end out or in
  const spoke = (P, d, x, a, tilt = .05, twist = 0) => G.push([plate(P, d, .004), new THREE.Matrix4().makeRotationX(a).multiply(at(x, 0, 0, 0, Math.PI / 2, 0)).multiply(at(0, 0, 0, tilt, twist, 0))]), ring = (n, f) => { for (let i = 0; i < n; i++) f(i / n * 6.28319, i); };
  const barrel = deep => crease(L([[r * .9, -h * .85], [r * .88, deep ? -h * .1 : h * .3], [r * .95, h * .72], [r * .965, h * .95], [r * 1.02, h * .98], [r * 1.02, h * .8]]), 30), hub = x => G.push([L([[0, x + h * .16], [r * .12, x + h * .16], [r * .14, x + h * .1], [r * .26, x + h * .04], [r * .28, x - h * .25]], 20), null]); let cap = face;
  if (design === 1) ring(5, a => spoke([[-.034, .03], [.034, .03], [.02, r * .55], [.03, r * .97], [-.03, r * .97], [-.02, r * .55]], .026, face, a));
  else if (design === 2) { ring(9, a => { for (const s of [-1, 1]) spoke([[-.0075, .035], [.0075, .035], [.0075 + s * r * .3, r * .97], [-.0075 + s * r * .3, r * .97]], .014, face, a); }); G.push([L([[r * .52, face + .004], [r * .56, face + .01], [r * .6, face + .004], [r * .56, face - .008]]), null]); }
  else if (design === 3) { cap = h * .3; ring(5, a => { spoke([[-.03, .03], [.03, .03], [.034, r * .9], [-.034, r * .9]], .024, cap, a, -.02); }); ring(20, a => G.push([new THREE.CylinderGeometry(.006, .006, .012, 6).rotateZ(Math.PI / 2), at(h * .2, Math.cos(a) * r * .84, Math.sin(a) * r * .84)])); }
  else if (design === 4) ring(10, a => spoke([[-.016, .035], [.016, .035], [.009, r * .6], [.0125, r * .97], [-.0125, r * .97], [-.009, r * .6]], .022, face, a, .07));
  else if (design === 5) ring(14, a => spoke([[-.004, r * .22], [.022, r * .22], [.052, r * .97], [.018, r * .97]], .008, face - .004, a, .02, .5));
  else { ring(6, a => spoke([[-.045, .03], [.045, .03], [.034, r * .7], [.05, r * .97], [-.05, r * .97], [-.034, r * .7]], .02, face, a, .02)); }
  hub(cap); G.push([barrel(design === 3), null]); ring(5, a => G.push([new THREE.CylinderGeometry(.008, .008, .016, 6).rotateZ(Math.PI / 2), at(cap + h * .06, Math.cos(a + .6) * r * .2, Math.sin(a + .6) * r * .2)])); const g = join(G); rims.set(id, g); return g;
}
function wheels(v, L, put, hide) {
  if (!L.wh) return; const mat = wheelMat(L.wc);
  for (const w of v.wheels) {
    let r = 0, h = 0, WR = 0; const kids = w.spin.children.filter(o => o.isMesh && !o.userData.tuned), box = o => { o.geometry.boundingBox || o.geometry.computeBoundingBox(); return o.geometry.boundingBox; };
    for (const o of kids) if (box(o).max.y > WR) { WR = box(o).max.y; h = box(o).max.x; } for (const o of kids) if (box(o).max.y < WR * .95) r = Math.max(r, box(o).max.y / 1.02);
    for (const o of kids) if (box(o).max.y < WR * .95 && box(o).max.x + o.position.x > .03) hide(o); const m = new THREE.Mesh(rim(L.wh, r, h), mat); put(m, w.spin);
  }
}

// ---------- the surface of a car as four pictures: how high it is seen from the top, how wide from the side, how far forward from the front and back from the rear
const winged = (c, y, z) => z > c[0] && y > c[1] + (c[2] || 0) * Math.max(0, 1.9 - z);
const CELL = .025, maps = new Map();
function measure(kind, body) {
  if (maps.has(kind)) return maps.get(kind); const M = { top: new Map(), side: new Map(), front: new Map(), rear: new Map() }, set = (m, a, b, w) => { const k = Math.round(a / CELL) * 1000 + Math.round(b / CELL) + 200; const o = m.get(k); if (o === undefined || w > o) m.set(k, w); }, c = FIT[kind]?.cut, V = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], q = new THREE.Vector3();
  body.updateWorldMatrix(true, false); const inv = body.matrixWorld.clone().invert(), m4 = new THREE.Matrix4();
  for (const o of body.children) {
    if (!o.isMesh || o.userData.tuned || o.userData.wing && c || o.material.map || o.material.transparent && !o.material.isMeshPhysicalMaterial) continue; o.updateMatrix(); m4.copy(o.matrix); const p = (o.userData.whole || o.geometry).attributes.position, I = (o.userData.whole || o.geometry).index, n = I ? I.count : p.count;
    for (let i = 0; i < n; i += 3) {
      let far = 0; for (let k = 0; k < 3; k++) V[k].fromBufferAttribute(p, I ? I.getX(i + k) : i + k).applyMatrix4(m4); if (c && winged(c, (V[0].y + V[1].y + V[2].y) / 3, (V[0].z + V[1].z + V[2].z) / 3)) continue;
      for (let k = 0; k < 3; k++) far = Math.max(far, V[k].distanceTo(V[(k + 1) % 3])); const N = Math.min(24, Math.ceil(far / CELL / .8));
      for (let a = 0; a <= N; a++) for (let b = 0; b <= N - a; b++) { q.copy(V[0]).multiplyScalar(N - a - b).addScaledVector(V[1], a).addScaledVector(V[2], b).multiplyScalar(1 / N); const x = Math.abs(q.x); if (q.y > .1) { set(M.top, x, q.z, q.y); set(M.side, q.z + 3, q.y, x); if (q.y < 1) { set(M.front, x, q.y, -q.z); set(M.rear, x, q.y, q.z); } } }
    }
  }
  const get = (m, a, b) => { for (let r = 0; r < 4; r++) { let s; for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const w = m.get((Math.round(a / CELL) + i) * 1000 + Math.round(b / CELL) + j + 200); if (w !== undefined && (s === undefined || w > s)) s = w; } if (s !== undefined) return s; } return null; };
  const z = [Infinity, -Infinity]; for (const w of M.front.values()) z[0] = Math.min(z[0], -w); for (const w of M.rear.values()) z[1] = Math.max(z[1], w);
  const o = { top: (x, z) => get(M.top, Math.abs(x), z), side: (z, y) => get(M.side, z + 3, y), front: (x, a, b) => { let s = -9; for (let y = a; y <= b; y += CELL) s = Math.max(s, get(M.front, Math.abs(x), y) ?? -9); return -s; }, rear: (x, a, b) => { let s = -9; for (let y = a; y <= b; y += CELL) s = Math.max(s, get(M.rear, Math.abs(x), y) ?? -9); return s; }, z };
  // the lowest edge at the front, the sides and the back
  const low = (f, y0 = .12) => { for (let y = y0; y < .8; y += CELL) if (f(y)) return y; return .2; }; o.lowF = low(y => { const w = M.front.get(Math.round(.3 / CELL) * 1000 + Math.round(y / CELL) + 200); return w !== undefined && w > -z[0] - .22; }); o.lowS = low(y => { const w = M.side.get(Math.round(3 / CELL) * 1000 + Math.round(y / CELL) + 200); return w > .74; }); o.lowR = low(y => { const w = M.rear.get(Math.round(.2 / CELL) * 1000 + Math.round(y / CELL) + 200); return w !== undefined && w > z[1] - .25; });
  maps.set(kind, o); return o;
}
const smoothed = (A, n = 2) => { for (let k = 0; k < n; k++) A = A.map((v, i) => (A[Math.max(0, i - 1)] + v * 2 + A[Math.min(A.length - 1, i + 1)]) / 4); return A; };
const both = f => [-1, 1].map(f);

// ---------- spoilers
// the edge that the boot or the roof ends in: how far back and how high at each distance from the middle
function edge(kind, F) {
  const hatch = FIT[kind].hatch, z0 = F.z[1]; let zr = 0, y0 = 0; if (hatch) { y0 = F.top(.3, .9); for (let z = .9; z < z0; z += .02) if (F.top(.3, z) > y0 - .1) zr = z; } else { zr = z0 - .22; y0 = F.top(.3, zr); }
  const hw = hatch ? .52 : { mx5: .56, cayman: .5, s2000: .58 }[kind] || .62, X = Array.from({ length: 7 }, (_, i) => i / 6 * hw), Z = [], Y = []; for (const x of X) { let e = zr - .1; for (let z = zr - .3; z < z0 + .05; z += .0125) { const y = F.top(x, z); if (y && y > y0 - (hatch ? .11 : .075)) e = z; } Z.push(e); Y.push(F.top(x, e - .03) || y0); }
  // where the measuring fell through a gap (around a lamp, the brake light), the point takes the height of its neighbours
  for (const A of [Z, Y]) for (let i = 1; i < A.length - 1; i++) A[i] = Math.max(A[i], Math.min(A[i - 1], A[i + 1]));
  // one even curve through what was measured: lamps and gaps in the edge must not show in the spoiler
  const fit = A => { const n = X.length, u = X.map(x => x * x), mu = u.reduce((a, b) => a + b) / n, ma = A.reduce((a, b) => a + b) / n, k = u.reduce((s, q, i) => s + (q - mu) * (A[i] - ma), 0) / u.reduce((s, q) => s + (q - mu) ** 2, 0); return x => ma + Math.min(0, k) * (x * x - mu); }; return { hatch, hw, z: fit(Z), y: fit(Y) };
}
const foil = (c, t) => [[0, 0], [.04, .45], [.18, .9], [.42, 1], [.75, .6], [1, .12], [1, -.12], [.75, -.25], [.4, -.5], [.12, -.45], [0, 0]].map(([a, b]) => [a * c, b * t]);
function spoiler(v, L, F, put) {
  if (L.sp < 2) return; const E = edge(v.kind, F), P = [], wide = Array.from({ length: 25 }, (_, i) => (i / 12 - 1)), paint = v.paint, add = (g, m, x = 0, y = 0, z = 0, ry = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.y = ry; put(o, v.body); return o; };
  const strip = (prof, m, hw = E.hw + .04) => add(crease(sheet(wide.map(t => { const x = t * hw, e = Math.sqrt(clamp((1 - Math.abs(t)) / .16, 0, 1)), z = E.z(x), y = E.y(x); return prof.map(([a, b]) => [x, y + (b > 0 ? b * (.25 + .75 * e) : b), z + a]); })), 38), m);
  if (L.sp === 2) strip([[-.13, -.004], [-.06, .012], [.01, .035], [.016, .03], [0, -.012]], paint);
  else if (L.sp === 3) strip(E.hatch ? [[-.16, -.004], [-.04, .024], [.1, .034], [.15, .046], [.15, .036], [.02, -.03], [-.02, -.04]] : [[-.26, -.004], [-.14, .026], [-.03, .072], [.03, .108], [.036, .1], [.012, .04], [0, -.02]], paint);
  else {
    const race = L.sp === 5, up = E.hatch ? (race ? .19 : .1) : race ? .3 : .17, hw = race ? Math.min(.84, E.hw + .2) : E.hw + .05, c = race ? .27 : .2, z0 = E.z(0) + (E.hatch ? -.02 : -.17), y0 = E.y(0) + up, m = race ? carbon() : paint;
    add(crease(sheet(wide.map(t => { const x = t * hw, y = race ? 0 : -.03 * t * t; return foil(c, race ? .022 : .028).map(([a, b]) => [x, y0 + y + b + a * .16, z0 + a]); })), 34), m);
    if (race) { add(crease(sheet(wide.map(t => foil(.1, .012).map(([a, b]) => [t * hw, y0 + .062 + b + a * .5, z0 + c * .82 + a]))), 34), m); both(s => add(plate([[-.015, -.075], [.25, -.06], [.3, .01], [.3, .085], [.06, .075], [-.015, .025]].map(([z, y]) => [-z, y]), .008, .003), v.paint, s * (hw + .004), y0 + .02, z0, Math.PI / 2)); }
    // uprights: they lean forward a little and stand on the boot or roof
    both(s => { const x = s * (race ? .34 : E.hw * .66), zf = E.z(x) - (E.hatch ? .16 : .14), yf = E.y(x) - .03, top = y0 + (race ? .005 : -.01); add(plate([[zf - .07, yf], [zf + .1, yf], [z0 + c * .62, top + .012], [z0 + c * .16, top]].map(([z, y]) => [-z, y]), race ? .01 : .018, .004), race ? metal() : m, x, 0, 0, Math.PI / 2); });
    if (!race && !E.hatch) both(s => { const x = s * hw, yf = E.y(x) - .02; add(crease(sheet([[y0 - .03, 0, 1], [lerp(yf, y0, .5), .015, .92], [yf, -.03, .8]].map(([y, o, k]) => foil(c * k, .022).map(([a, b]) => [x + s * (o + b * .8), y + a * .16 * (y > yf + .1 ? 1 : 0), z0 + a + (1 - k) * .06]))), 34), m); });
  }
}
// what a replaced factory wing leaves behind: the same mesh without the triangles of the wing
const cuts = new WeakMap();
function noWing(v, L, hide) {
  const c = FIT[v.kind]?.cut; if (!c || !L.sp) return; const box = new THREE.Box3(), mid = new THREE.Vector3();
  for (const o of [...v.body.children]) {
    if (!o.isMesh || o.userData.tuned) continue; if (o.userData.wing) { hide(o); continue; } const g = o.geometry; g.boundingBox || g.computeBoundingBox(); o.updateMatrix(); box.copy(g.boundingBox).applyMatrix4(o.matrix); if (box.max.z < c[0] || box.max.y < c[1]) continue;
    box.getCenter(mid); if (o.material.map || o.material.transparent) { if (mid.z > c[0] && mid.y > c[1]) hide(o); continue; }
    if (o.position.lengthSq() > 1e-6) { if (mid.z > c[0] && mid.y > c[1]) hide(o); continue; }
    let q = cuts.get(g); if (!q) { const G = g.index ? g.toNonIndexed() : g, p = G.attributes.position, n = G.attributes.normal, m = G.attributes.aMix, P = [], N = [], K = []; for (let i = 0; i < p.count; i += 3) { if (winged(c, (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3)) continue; for (let k = 0; k < 3; k++) { P.push(p.getX(i + k), p.getY(i + k), p.getZ(i + k)); N.push(n.getX(i + k), n.getY(i + k), n.getZ(i + k)); if (m) K.push(...m.array.subarray((i + k) * 4, (i + k) * 4 + 4)); } } q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); if (m) q.setAttribute('aMix', new THREE.Uint16BufferAttribute(K, 4, true)); cuts.set(g, q); }
    v.dress.geo.push([o, g]); o.userData.whole = g; o.geometry = q;
  }
}

// ---------- body kits
function kit(v, L, F, put) {
  if (!L.kt) return; const race = L.kt === 2, m = race ? carbon() : v.paint, add = (g, q, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, q); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); put(o, v.body); return o; }, axles = v.wheels.map(w => w.steer.position.z), zf = Math.min(...axles), zr = Math.max(...axles), WR = v.wheels[0].steer.position.y;
  const W = .8, X = Array.from({ length: 23 }, (_, i) => (i / 11 - 1) * W), line = f => smoothed(X.map(f), 2), front = line(x => F.front(x, F.lowF, F.lowF + .2)), rear = line(x => F.rear(x, F.lowR, F.lowR + .25)), y0 = F.lowF, ys = F.lowS, yr = F.lowR;
  if (L.kt < 3) {
    const d = race ? .075 : .03, t = race ? .016 : .045, end = x => 1 - .55 * clamp((Math.abs(x) - W * .8) / (W * .2), 0, 1);
    // front lip or splitter, following the nose
    add(crease(sheet(X.map((x, i) => { const z = front[i], e = end(x); return race ? [[x, y0 + .012, z + .3], [x, y0 + .012, z - d * e], [x, y0 + .012 - t, z - d * e + .004], [x, y0 - .008, z + .3]] : [[x, y0 + .075, z + .02], [x, y0 + .05, z - .012], [x, y0 + .012, z - d * e], [x, y0 - .012, z - d * e + .008], [x, y0 - .008, z + .2]]; })), 30), m);
    if (race) { both(s => { const x = s * .3, i = Math.round((x / W + 1) * 11); add(new THREE.CylinderGeometry(.005, .005, .15, 8), metal(), x, y0 + .075, front[i] - .028, .35); }); both(s => { const z = zf - .42, x = F.side(z, .45) || .8; for (const k of [0, 1]) add(plate([[-.13, 0], [.1, 0], [.12, .012], [-.1, .06]], .006, .002), m, s * (x + .035), .36 + k * .13, z - .02 + k * .03, -.25, s * -.25 + Math.PI / 2, 0); }); }
    // side skirts between the wheel arches
    const a = zf + WR + .1, b = zr - WR - .1, Z = Array.from({ length: 13 }, (_, i) => lerp(a, b, i / 12)), xs = smoothed(Z.map(z => Math.max(F.side(z, ys + .08) || .8, F.side(z, ys + .16) || .8)), 3), o = race ? .055 : .03;
    both(s => { add(crease(sheet(Z.map((z, i) => { const x = xs[i], e = Math.min(1, Math.min(i, 12 - i) / 1.5 + .35); return [[x - .012, ys + .15], [x + o * .45 * e, ys + .1], [x + o * e, ys + .03], [x + o * e, ys - .015], [x - .1, ys - .03]].map(([X, y]) => [s * X, y, z]); })), 30), m); if (race) { add(plate([[-(b - .3), 0], [-(b - .02), 0], [-(b - .02), .13], [-(b - .1), .13]], .006, .002), m, s * (xs[11] + o - .005), ys, 0, 0, Math.PI / 2); } });
    // back: a lower edge in paint, or a diffuser with fins
    if (race) { const zz = x => rear[clamp(Math.round((x / W + 1) * 11), 0, 22)]; add(crease(sheet([-.52, -.5, 0, .5, .52].map((x, i) => { const z = zz(x), k = i % 4 ? 0 : .02; return [[x, yr - .03 + k, z - .4], [x, yr + .07, z + .035], [x, yr + .085, z + .035], [x, yr + .04, z - .4]]; })), 30), m); for (let i = -3; i <= 3; i++) { const x = i * .155, z = zz(x); add(plate([[z - .3, yr - .025], [z + .05, yr - .03], [z + .055, yr + .07], [z - .3, yr + .0]].map(([q, y]) => [-q, y]), .006, .002), m, x, 0, 0, 0, Math.PI / 2); } }
    else both(s => add(crease(sheet(X.filter(x => x * s > .4).sort((a, b) => a - b).map((x, i, A) => { const z = rear[Math.round((x / W + 1) * 11)], e = i % (A.length - 1) ? 1 : .3; return [[x, yr + .1, z - .006], [x, yr + .05, z + .02 * e], [x, yr - .008, z + .024 * e], [x, yr - .014, z - .12]]; })), 30), m));
  } else {
    // off-road: a tube bar, a skid plate, four lamps, mud flaps
    const tube = (P, r = .022, q = dark()) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(...p)), false, 'centripetal'), 24, r, 8), q), n = i => front[clamp(i, 0, 22)], y = y0 + .02; tube([[-.62, y + .1, n(2) - .02], [-.5, y + .13, n(4) - .075], [0, y + .14, n(11) - .09], [.5, y + .13, n(18) - .075], [.62, y + .1, n(20) - .02]]); tube([[-.34, y + .12, n(7) - .085], [-.32, y + .32, n(7) - .09], [-.24, y + .4, n(8) - .08], [0, y + .41, n(11) - .09], [.24, y + .4, n(14) - .08], [.32, y + .32, n(15) - .09], [.34, y + .12, n(15) - .085]]);
    add(crease(sheet([-.4, .4].map(x => [[x, y + .1, n(11) - .05], [x, y - .03, n(11) + .02], [x, y - .05, n(11) + .45]])), 20), metal()); const roof = F.top(.3, .15); let ly, lz; if (roof > 1.1) { lz = -.1; ly = F.top(.3, lz) + .085; tube([[-.5, ly - .1, lz], [-.48, ly - .055, lz], [0, ly - .045, lz], [.48, ly - .055, lz], [.5, ly - .1, lz]], .013); } else { ly = y + .47; lz = n(11) - .06; }
    for (const x of roof > 1.1 ? [-.36, -.12, .12, .36] : [-.17, .17]) { add(lathe([[0, .05], [.045, .045], [.068, .02], [.07, -.01], [.064, -.014]], 24).rotateX(Math.PI / 2), dark(), x, ly, lz); add(new THREE.CircleGeometry(.062, 24).rotateY(Math.PI), lampM(), x, ly, lz - .011); }
    for (const z of [zf, zr]) both(s => add(cbox(.24, .24, .008, .002), dark(), s * .74, WR - .13, z + WR + .07, .06));
  }
}

// ---------- bonnet scoops
function scoop(v, L, F, put) {
  if (!L.sc) return; const zf = Math.min(...v.wheels.map(w => w.steer.position.z)), h = (x, z) => F.top(x, z) || .8, add = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); put(o, v.body); };
  const own = FIT[v.kind].scoop; let z1 = zf - .15; while (z1 < zf + .3 && h(.34, z1 + .12) - h(.34, z1 + .04) < .034) z1 += .02; if (own) z1 = own[0] + .42; const z0 = z1 - .42;           // it ends before the windscreen
  // the bonnet round the scoop as a smooth sheet, measured beside any factory scoop
  const a0 = h(.46, z0), a1 = h(.46, z1), rise = clamp(h(.3, z1) - a1, .004, .02), base = (x, z) => lerp(a0, a1, (z - z0) / (z1 - z0)) + rise * (1 - (x / .46) ** 2), has = v.kind === 'sti' || v.kind === 'gc8' ? .1 : 0;
  if (L.sc === 3) return both(s => { for (let i = 0; i < 5; i++) { const z = lerp(z0 - .02, z1 - .02, i / 4), w = .085; add(crease(sheet([-1, -.8, 0, .8, 1].map((t, k) => { const x = s * (own ? .43 : .29) + t * w, y = base(x, z) + .002, e = k % 4 ? 1 : .1; return [[x, y - .004, z - .035], [x, y + .02 * e, z + .012], [x, y + .017 * e, z + .02]]; })), 30), v.paint); add(plate([[-w * .85, 0], [w * .85, 0], [w * .85, .014], [-w * .85, .014]], .002, .0005), dark(), s * (own ? .43 : .29), base(own ? .43 : .29, z) + .001, z + .015); } });
  const w = own ? own[1] + (L.sc === 1 ? 0 : .035) : L.sc === 1 ? .16 : .27, H = own ? own[2] + (L.sc === 1 ? 0 : .035) : Math.max(L.sc === 1 ? .062 : .085, has + .02), Z = Array.from({ length: 9 }, (_, i) => i / 8), X = Array.from({ length: 17 }, (_, i) => i / 8 - 1), y = (t, x) => H * Math.pow(1 - t, .62) * Math.pow(clamp(1 - Math.abs(x) ** 5, 0, 1), .8);
  const R = Z.map(t => X.map(x => { const X = x * w * (1 - .12 * t), z = lerp(z0, z1 + .06, t); return [X, base(X, z) - .006 + y(t, x) + .006 * (1 - t), z]; })); add(crease(sheet(R), 36), v.paint);
  const f = R[0], g = f.map(([x, q, z]) => [x * .97, Math.min(q, q - .008), z + .012]); add(crease(sheet([f, g.map(p => [p[0], p[1], p[2] - .01])]), 36), v.paint); add(sheet([g.map(p => [p[0], p[1], z0 + .035]), g.map(p => [p[0], base(p[0], z0) - .01, z0 + .035])]), dark());
}

// ---------- vinyls: a second, see-through skin over the paint. Where the pattern is not, nothing is drawn
const vinyls = new Map(), PATTERN = `
  float ln(float d,float w){float e=fwidth(d)+.0008;return smoothstep(w+e,w-e,abs(d));} float ab(float d){float e=fwidth(d)+.0008;return smoothstep(-e,e,d);}
  float hs(float n){return fract(sin(n*91.7)*4375.85);} float ns(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(hs(i),hs(i+1.),f);}
  vec4 vinyl(vec3 p,vec3 n,vec3 c){ float up=smoothstep(.35,.6,abs(n.y)+abs(n.z)*step(abs(p.x),.62)),sd=smoothstep(.5,.75,abs(n.x)),x=abs(p.x),z=p.z;
    #if VINYL==1
      return vec4(c,up*ln(x-.15,.085));
    #elif VINYL==2
      return vec4(c,up*max(ln(p.x-.24,.13),ln(p.x-.06,.014)));
    #elif VINYL==3
      float y=p.y-(.5+.035*z);return vec4(c,sd*max(ln(y,.045),ln(y-.075,.009)));
    #elif VINYL==4
      float t=(z+1.9)/3.7,w=.07*(1.-t)+.02,y=p.y-(.62+.06*sin(z*2.6+1.)),a=ln(y,w*(.6+.4*sin(z*5.)));a=max(a,ln(y-.11+.05*sin(z*3.4),w*.42)*ab(1.1-z));a=max(a,ln(y+.12-.05*sin(z*2.9+2.),w*.5)*ab(z+1.3)*ab(1.5-z));float q=p.z+1.7,b=ln(x-.12-.18*q-.05*sin(q*9.),.03+.03*sin(q*9.))*ab(1.05-q)*ab(q);return vec4(c,max(sd*a,up*b*step(z,-.6)));
    #elif VINYL==5
      float k=mix(p.y*9.,x*11.,up*(1.-sd)),f=ns(k+3.)*.75+ns(k*2.3)*.35,tip=-1.15+1.15*pow(f,1.6)*1.7-.25*up*(1.-sd),d=tip-z;float core=ab(d);return vec4(mix(c,vec3(1.,.8,.25),.75*(1.-smoothstep(0.,.32,d))),core*step(z,1.2));
    #elif VINYL==6
      vec2 g=vec2(z,mix(p.y,p.x,up*(1.-sd)))/.105;float s=(sin(g.x*3.14159)*sin(g.y*3.14159));float a=ab(s*.2);float fade=step(hs(floor(g.x)*3.1+floor(g.y)*7.7),smoothstep(-.4,1.5,z));return vec4(c,a*fade*max(sd*step(p.y,.95),up*(1.-sd)*step(1.,p.y)));
    #elif VINYL==7
      float r=p.y*17.,i=floor(r),l=.9+1.6*hs(i+3.),s=-1.5+1.6*hs(i*1.7);float a=ln(fract(r)-.5,.3)*ab(z-s)*ab(s+l+.6-z);a*=step(.32,hs(i*5.3+1.));return vec4(c,sd*a*step(p.y,.98));
    #elif VINYL==9
      vec2 g=vec2(z,mix(p.y,p.x+.12,up*(1.-sd)))/.27;g.y+=.5*step(1.,mod(floor(g.x),2.));vec2 i=floor(g),f=fract(g)-.5;float r=(hs(i.x*3.1+i.y*7.7)-.5)*1.1-1.57,s=.85+.3*hs(i.x+i.y*5.3);f=mat2(cos(r),-sin(r),sin(r),cos(r))*f/s;float q=abs(f.x);
      float d=min(length((f+vec2(0.,.1))*vec2(1.,1.25))-.15,min(length((vec2(q,f.y)-vec2(.065,.16))*vec2(1.25,1.))-.062,length((vec2(q,f.y)-vec2(.175,.06))*vec2(1.2,1.))-.055));return vec4(c,ab(-d)*max(sd,up*(1.-sd))*step(.3,p.y)*step(.18,hs(i.x*5.7+i.y*2.3)));
    #else
      float t=clamp((p.y-.2)/.75,0.,1.);vec3 sky=mix(vec3(.93,.19,.05),vec3(.32,.03,.3),smoothstep(.35,1.,t));sky=mix(vec3(1.,.5,.08),sky,smoothstep(.12,.55,t));float sun=ab(.2-length(vec2(z-.1,(p.y-.52))));sky=mix(sky,vec3(1.,.82,.3),sun*(1.-step(p.y,.52)*step(.5,fract(p.y*22.))));float wv=ab(.36+.022*sin(z*8.)+.012*sin(z*19.)-p.y);sky=mix(sky,vec3(.015,.09,.19),wv);return vec4(sky,sd*ab(.88-.05*z-p.y));
    #endif
  }`;
function vinylMat(i, c) {
  const id = i * 100 + (i === 8 ? 0 : c); if (vinyls.has(id)) return vinyls.get(id); const m = phys({ color: 0xffffff, metalness: .05, roughness: .32, clearcoat: 1, clearcoatRoughness: .05, side: S, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), col = new THREE.Color(VINYLC[c]); if (c === 8) m.metalness = .6;
  m.onBeforeCompile = s => { s.uniforms.vin = { value: col }; s.vertexShader = 'varying vec3 vP,vN3;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;vN3=normal;'); s.fragmentShader = `#define VINYL ${i}\nvarying vec3 vP,vN3;uniform vec3 vin;\n` + s.fragmentShader.replace('void main() {', PATTERN + '\nvoid main() {').replace('#include <color_fragment>', '#include <color_fragment>\n{vec4 v=vinyl(vP,normalize(vN3),vin);if(v.a<.01)discard;diffuseColor=vec4(v.rgb,v.a);}'); }; m.customProgramCacheKey = () => 'vinyl' + i; vinyls.set(id, m); return m;
}
// ---------- finish, tint, light under the car
const FINISH = [null, { metalness: .05, roughness: .2, clearcoat: 1, clearcoatRoughness: .03 }, { metalness: .62, roughness: .3, clearcoat: 1, clearcoatRoughness: .05 }, { metalness: .1, roughness: .72, clearcoat: 0, clearcoatRoughness: .5 }, { metalness: .95, roughness: .26, clearcoat: .35, clearcoatRoughness: .3 }];
const KEEP = ['metalness', 'roughness', 'clearcoat', 'clearcoatRoughness'], TINT = [null, ['#0c1014', .72], ['#040506', .94], ['#0b2a63', .72], ['#5a3006', .7]], tints = new Map();
function tintOf(m, i) { const id = m.uuid + i; if (!tints.has(id)) { const q = m.clone(); q.color.set(TINT[i][0]); q.opacity = Math.max(m.opacity, TINT[i][1]); tints.set(id, q); } return tints.get(id); }
export const glowU = { k: { value: .35 } }; const glows = new Map(); let pad = null;    // k: how strong the underglow is, set by the time of day
function glow(i) { if (!glows.has(i)) glows.set(i, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -30, uniforms: { c: { value: new THREE.Color(NEONC[i]) }, k: glowU.k }, vertexShader: 'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 p;uniform vec3 c;uniform float k;void main(){vec2 q=max(abs(p)-vec2(.72,1.85),0.);float d=length(q),a=exp(-d*d*7.)*smoothstep(1.,.55,d);vec2 e=abs(abs(p)-vec2(.72,1.85));float tube=exp(-min(abs(p.x)<.75?e.y:9.,abs(p.y)<1.9?e.x:9.)*14.)*.7;gl_FragColor=vec4(c*(a*.8+tube*a)*k,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); return glows.get(i); }

// ---------- on and off. v: { kind, g, body, wheels, paint, glass } of any copy of a car; L: the look, from tune.js
export function undress(v) {
  const d = v.dress; if (!d) return; v.dress = null; for (const o of d.add) o.removeFromParent(); for (const o of d.hide) o.visible = true; for (const [o, g] of d.geo) { o.geometry = g; delete o.userData.whole; } for (const [o, m] of d.mat) o.material = m; for (const g of d.own) g.dispose(); v.body.position.y = 0; for (const w of v.wheels) w.steer.rotation.z = 0;
}
export function dress(v, L) {
  undress(v); const d = v.dress = { add: [], hide: [], geo: [], mat: [], own: [], L }, shared = new Set(); if (!L) return; const put = (o, to) => { o.userData.tuned = true; o.castShadow = !o.material.transparent; to.add(o); d.add.push(o); if (to === v.body && !shared.has(o.geometry)) d.own.push(o.geometry); }, hide = o => { if (o.visible) { o.visible = false; d.hide.push(o); } };
  const p = v.paint; if (p) { const f = p.userData.factory ||= Object.fromEntries(KEEP.map(k => [k, p[k]])), had = p.clearcoat > 0; Object.assign(p, FINISH[L.fi] || f); if (had !== p.clearcoat > 0) p.needsUpdate = true; }
  noWing(v, L, hide); wheels(v, L, put, hide);
  if (L.sp > 1 || L.kt || L.sc) { const F = measure(v.kind, v.body); spoiler(v, L, F, put); kit(v, L, F, put); scoop(v, L, F, put); }
  if (L.vy) { const m = vinylMat(L.vy, L.vc); const P = []; for (const o of v.body.children) if (o.isMesh && o.material.map && o.material.transparent && !o.userData.tuned) { o.material.depthWrite = false; o.renderOrder = 2; }   // badges and lettering lie on top of the vinyl; their clear corners must not keep it off the paint
    v.body.traverse(o => { if (o.isMesh && o.material === p && !o.userData.tuned && (o.parent === v.body || o.parent.position.lengthSq() < 1e-6 && o.parent.parent === v.body)) P.push(o); }); for (const o of P) { const q = new THREE.Mesh(o.geometry, m); shared.add(o.geometry); q.position.copy(o.position); q.rotation.copy(o.rotation); q.renderOrder = 1; put(q, o.parent); q.castShadow = false; } }   // headlamp lids too; the skin sits beside the paint so that it hides with it
  if (L.ti && v.glass) for (const o of v.glass.children) if (o.isMesh && o.material.transparent) { d.mat.push([o, o.material]); o.material = tintOf(o.material, L.ti); }
  if (L.ne) { pad ||= new THREE.PlaneGeometry(3.5, 5.8).rotateX(-Math.PI / 2); const o = new THREE.Mesh(pad, glow(L.ne)); o.position.y = .03; o.renderOrder = 7; put(o, v.g); o.castShadow = false; }
  if (L.exh) { const F = FIT[v.kind], [x, y, z] = F.pipe, r = L.exh === 2 ? .062 : .05; for (const X of F.twin ? [x, -x] : L.exh === 2 && Math.abs(x) > .1 ? [x, x - Math.sign(x) * .14] : [x]) { const o = new THREE.Mesh(lathe([[r * .84, -.02], [r * .9, .045], [r, .05], [r * 1.02, .03], [r * .98, -.14], [r * .7, -.2]], 28).rotateX(Math.PI / 2), L.exh === 2 ? burnt() : metal()); o.position.set(X, y, z + .03); put(o, v.body); const b = new THREE.Mesh(new THREE.CircleGeometry(r * .86, 20), dark()); b.position.set(X, y, z + .012); put(b, v.body); } }
  // what was put on the body becomes one piece for each material
  const by = new Map(); for (const o of d.add) if (o.parent === v.body && !o.children.length && !o.material.transparent && !shared.has(o.geometry)) { const k = o.material.uuid + o.castShadow + o.renderOrder; (by.get(k) || by.set(k, []).get(k)).push(o); }
  for (const l of by.values()) { const m = together(l); if (!m) continue; for (const o of l) { o.removeFromParent(); d.add.splice(d.add.indexOf(o), 1); } m.userData.tuned = true; v.body.add(m); d.add.push(m); d.own.push(m.geometry); }
  v.body.position.y = -L.low; for (const w of v.wheels) w.steer.rotation.z = (w.steer.position.x < 0 ? -1 : 1) * clamp(L.low, 0, .1) * .75;
}
