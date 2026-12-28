// Car models, built entirely from code. Front of every car points to -Z.
import * as THREE from './three.js';
import { crease } from './sti.js';

const lerp = (a, b, t) => a + (b - a) * t;
function curve(keys) {            // smooth interpolation through [z, value] keys
  return z => {
    if (z <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) if (z <= keys[i][0]) {
      const [a, va] = keys[i - 1], [b, vb] = keys[i], t = (z - a) / (b - a);
      return lerp(va, vb, t);
    }
    return keys[keys.length - 1][1];
  };
}
function gridGeo(rows, pick) {    // rows of [x,y,z]; pick(i,j) keeps a face
  const pos = [], idx = [], n = rows[0].length;
  rows.forEach(r => r.forEach(p => pos.push(...p)));
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) {
    if (pick && !pick(i, j)) continue;
    const a = i * n + j, b = a + 1, c = a + n, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
export function merge(list) {     // [geometry, colour, matrix?] -> one geometry with vertex colours
  const P = [], N = [], C = [], c = new THREE.Color();
  for (let [g, col, m] of list) {
    g = g.index ? g.toNonIndexed() : g.clone(); if (m) g.applyMatrix4(m);
    if (!g.attributes.normal) g.computeVertexNormals();
    const p = g.attributes.position.array, n = g.attributes.normal.array; c.set(col);
    for (let i = 0; i < p.length; i += 3) { P.push(p[i], p[i + 1], p[i + 2]); N.push(n[i], n[i + 1], n[i + 2]); C.push(c.r, c.g, c.b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return g;
}
export const at = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

// Lower body: one cross-section per station along the car, with cut wheel arches.
function bodyShell(p, step) {
  const top = curve(p.top), wid = curve(p.wid), bot = curve(p.bot), Z = new Set();
  const z0 = p.top[0][0], z1 = p.top[p.top.length - 1][0];
  for (let z = z0; z < z1; z += step) Z.add(+z.toFixed(3));
  [...p.top, ...p.wid].forEach(k => Z.add(k[0])); Z.add(z1);
  for (const ax of p.axles) for (let a = 0; a <= 12; a++) Z.add(+(ax + Math.cos(a / 12 * Math.PI) * p.arch).toFixed(3));
  const zs = [...Z].filter(z => z >= z0 && z <= z1).sort((a, b) => a - b), rows = [];
  for (const z of zs) {
    let b = bot(z), w = wid(z), t = top(z);
    for (const ax of p.axles) {
      const d = Math.abs(z - ax);
      if (d <= p.arch + 1e-4) b = Math.max(b, p.wheelR + Math.sqrt(Math.max(0, p.arch ** 2 - d * d)));
      w += .018 * Math.exp(-(((d - p.arch) / .07) ** 2)) + (d < p.arch ? .018 : 0);
    }
    b = Math.min(b, t - .1);
    const r = p.round, half = [], s = t - r;
    for (let k = 0; k <= 5; k++) {
      const y = lerp(b, s, k / 5), f = (y - .3) / .6;
      half.push([w * (1 - .05 * Math.max(0, f - .3) ** 2 - .035 * Math.max(0, .25 - f)) , y, z]);
    }
    const ws = half[5][0];
    for (let k = 1; k <= 5; k++) { const a = k / 5 * Math.PI / 2; half.push([ws - r * 1.35 * (1 - Math.cos(a)), s + r * Math.sin(a), z]); }
    const we = half[10][0];
    for (let k = 1; k <= 5; k++) { const u = 1 - k / 5; half.push([we * u, t + p.crown * (1 - u * u), z]); }
    rows.push([...half, ...half.slice(0, -1).reverse().map(q => [-q[0], q[1], q[2]])]);
  }
  const shell = gridGeo(rows);
  const cap = (row, f) => { const s = new THREE.BufferGeometry(), v = [], m = row.length; const cy = (row[0][1] + row[(m - 1) / 2][1]) / 2; for (let j = 0; j < m; j++) { const a = row[j], b = row[(j + 1) % m]; const q = [[0, cy, a[2]], a, b]; if (f) q.reverse(); q.forEach(e => v.push(...e)); } s.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); s.computeVertexNormals(); return s; };
  return [shell, cap(rows[0], true), cap(rows[rows.length - 1], false)];
}
// Cabin: same idea, then faces are sorted into glass and painted pillars/roof.
function cabin(p, step) {
  const H = curve(p.roof), zs = [], z0 = p.roof[0][0], z1 = p.roof[p.roof.length - 1][0];
  for (let z = z0; z < z1 - .01; z += step) zs.push(z); zs.push(z1);
  p.roof.concat(p.pillars.map(q => [q[0]]), p.pillars.map(q => [q[1]])).forEach(k => zs.push(k[0]));
  const S = [...new Set(zs.map(z => +z.toFixed(3)))].sort((a, b) => a - b);
  const wAt = y => lerp(p.beltW, p.roofW, Math.min(1, (y - p.beltY) / (p.roofY - p.beltY)));
  const rows = S.map(z => {
    const t = Math.max(H(z), p.beltY + .005), h = t - p.beltY, r = Math.min(.07, h * .4), half = [];
    for (let k = 0; k <= 4; k++) { const y = p.beltY - .03 + (h + .03 - r) * k / 4; half.push([wAt(y), y, z]); }
    const ws = half[4][0]; for (let k = 1; k <= 4; k++) { const a = k / 4 * Math.PI / 2; half.push([ws - r * 1.1 * (1 - Math.cos(a)), t - r + r * Math.sin(a), z]); }
    const we = half[8][0]; for (let k = 1; k <= 5; k++) { const u = 1 - k / 5; half.push([we * u, t + .02 * (1 - u * u) * Math.min(1, h * 3), z]); }
    return [...half, ...half.slice(0, -1).reverse().map(q => [-q[0], q[1], q[2]])];
  });
  const n = rows[0].length, mid = (i) => (S[i] + S[i + 1]) / 2;
  const paint = (i, j) => {
    const z = mid(i), J = Math.min(j, n - 2 - j);
    if (J >= 8) return z > p.shield && z < p.back;           // roof skin
    if (J >= 4) return true;                                  // rail + A/C pillars
    if (J < 1 && false) return true;
    return p.pillars.some(([a, b]) => z > a && z < b);
  };
  return [gridGeo(rows, paint), gridGeo(rows, (i, j) => !paint(i, j))];
}

function wheelParts(R, W, seg, spokes) {
  const L = (pts, s = seg) => new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(q[0], q[1])), s).rotateZ(Math.PI / 2);
  const h = W / 2, r = R * .735;
  const tyre = L([[r, -h], [R * .93, -h], [R * .985, -h * .8], [R, -h * .5], [R, h * .5], [R * .985, h * .8], [R * .93, h], [r, h]]);
  const rim = L([[r * .86, -h * .7], [r * .9, h * .55], [r * 1.0, h * .98], [r * 1.02, h * 1.02], [r * 1.01, h * .7]]);
  const s = [];
  for (let i = 0; i < spokes; i++) {
    const a = i / spokes * Math.PI * 2, b = new THREE.BoxGeometry(.04, r * .9, .036);
    b.translate(0, r * .52, 0); b.applyMatrix4(at(h * .62, 0, 0, a, 0, 0)); s.push(b);
  }
  const hub = L([[0, h * .85], [.055, h * .85], [.07, h * .6], [.07, 0]], 14);
  const disc = L([[.03, 0], [r * .74, 0], [r * .74, .02], [.03, .02]], 24);
  return { tyre, rim, spokes: s, hub, disc };
}

function textPlate(w, h, draw) {
  const c = document.createElement('canvas'); c.width = 256; c.height = Math.round(256 * h / w);
  draw(c.getContext('2d', { willReadFrequently: true }), c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 }));
}

// 2002 Impreza WRX STI sedan: round headlights, tall bonnet scoop, high rear wing, gold wheels.
export function makeSTI() {
  const P = {
    top: [[-2.2, .5], [-2.17, .6], [-2.1, .68], [-1.98, .735], [-1.6, .81], [-1.2, .875], [-.9, .925], [-.4, .945], [.6, .955], [1.3, .985], [1.85, .985], [2.06, .965], [2.14, .9], [2.19, .72], [2.2, .55]],
    wid: [[-2.2, .6], [-2.15, .69], [-2.05, .765], [-1.85, .82], [-1.6, .85], [-1.32, .862], [-.9, .85], [0, .85], [.8, .853], [1.205, .866], [1.6, .848], [1.95, .8], [2.12, .735], [2.2, .67]],
    bot: [[-2.2, .2], [-1.7, .19], [-.9, .2], [.8, .21], [1.7, .24], [2.2, .3]],
    axles: [-1.32, 1.205], arch: .355, wheelR: .316, round: .075, crown: .035,
  };
  const Cb = {
    roof: [[-.98, .93], [-.62, 1.16], [-.24, 1.375], [.0, 1.415], [.35, 1.43], [.7, 1.41], [.92, 1.365], [1.2, 1.2], [1.52, .985]],
    beltY: .93, roofY: 1.38, beltW: .775, roofW: .565, shield: -.25, back: .9,
    pillars: [[-1, -.72], [.2, .27], [.98, 1.52]],
  };
  const paint = new THREE.MeshPhysicalMaterial({ color: 0x0c3fae, metalness: .45, roughness: .34, clearcoat: 1, clearcoatRoughness: .06, side: THREE.DoubleSide });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0b1116, metalness: .2, roughness: .06, side: THREE.DoubleSide });
  const black = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: .75 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xc79a3a, metalness: .75, roughness: .32 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xaeb4ba, metalness: .9, roughness: .3 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0x8d959c, metalness: .9, roughness: .25 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x14151a, roughness: .92 });
  const lens = new THREE.MeshPhysicalMaterial({ color: 0xb9c6cf, metalness: .55, roughness: .1, clearcoat: 1, emissive: 0xfff2d8, emissiveIntensity: 0 });
  const amber = new THREE.MeshStandardMaterial({ color: 0xff8a1c, roughness: .25, emissive: 0xff7a00, emissiveIntensity: .1 });
  const tail = new THREE.MeshPhysicalMaterial({ color: 0xb30d14, roughness: .15, clearcoat: 1, emissive: 0xff1010, emissiveIntensity: .15 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: .4 });
  const car = new THREE.Group(), body = new THREE.Group(); car.add(body);
  const add = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; body.add(o); return o; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const shell = bodyShell(P, .06); for (const g of shell) add(g, paint);
  const [rf, gl] = cabin(Cb, .06); add(rf, paint); add(gl, glass);
  add(box(1.2, .5, 4.0), black, 0, .47, 0);                                 // floor and wheel wells
  add(box(1.36, .06, 3.9), black, 0, .2, .05);
  // nose
  add(box(1.02, .13, .06), black, 0, .33, -2.185);                          // lower intake
  add(box(.5, .1, .06), black, 0, .575, -2.155, -.35);                     // grille
  add(box(.5, .012, .07), steel, 0, .58, -2.165, -.35);
  add(new THREE.SphereGeometry(.03, 12, 8), steel, 0, .6, -2.18).scale.set(1.7, 1, .4);
  for (const s of [-1, 1]) {
    const hl = add(new THREE.SphereGeometry(.145, 28, 18), lens, s * .555, .615, -2.055, 0, s * -.32); hl.scale.set(1.12, .86, .62);
    const ring = add(new THREE.TorusGeometry(.142, .013, 8, 36), black, s * .557, .615, -2.075, 0, s * -.32); ring.scale.set(1.12, .86, 1);
    add(new THREE.TorusGeometry(.078, .009, 8, 28), chrome, s * .535, .62, -2.128, .12, s * -.32);
    add(new THREE.SphereGeometry(.07, 18, 12), lens, s * .535, .62, -2.1, 0, s * -.32);
    const ind = add(new THREE.SphereGeometry(.06, 14, 10), amber, s * .705, .6, -1.985, 0, s * -.7); ind.scale.set(1, .85, .5);
    add(new THREE.CylinderGeometry(.095, .095, .05, 24), black, s * .585, .37, -2.175, Math.PI / 2, 0, s * .25);
    add(new THREE.CylinderGeometry(.082, .082, .06, 24), white, s * .585, .37, -2.185, Math.PI / 2, 0, s * .25);
    // tail lights
    const tl = add(new THREE.SphereGeometry(.13, 18, 12), tail, s * .57, .8, 2.13, 0, s * .32); tl.scale.set(1.4, .85, .55);
    add(new THREE.SphereGeometry(.045, 12, 8), lens, s * .47, .79, 2.185).scale.set(1.2, 1, .4);
    // mirrors
    const mi = add(new THREE.SphereGeometry(.1, 14, 10), paint, s * .9, .99, -.62); mi.scale.set(1.05, .68, .6);
    add(box(.1, .03, .05), black, s * .82, .955, -.62);
    // door gaps and handles
    for (const z of [-.82, .235]) add(box(.006, .56, .009), black, s * .852, .62, z);
    add(box(.006, .4, .009), black, s * .852, .72, .93);
    for (const z of [.12, .82]) add(box(.02, .025, .13), paint, s * .852, .79, z);
    add(box(.03, .07, 1.75), paint, s * .845, .23, -.06);                      // skirt
    // wing uprights
    add(box(.035, .27, .2), paint, s * .6, 1.09, 1.93, -.18);
    // wipers
    add(box(.42, .012, .015), black, s * .28 - .1, .955, -.93, 0, .12);
    const st = textPlate(.34, .12, (c, w, h) => { c.font = `italic 900 ${h * .95}px Arial`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ee5a94'; c.fillText('STi', w / 2, h * .54); });
    st.position.set(s * .864, .5, -.62); st.rotation.y = s * Math.PI / 2; body.add(st);
  }
  add(box(1.36, .028, .23), paint, 0, 1.235, 1.96, -.1);                     // wing blade
  add(box(.5, .02, .03), tail, 0, 1.21, 2.07);
  // bonnet scoop
  const sc = new THREE.BufferGeometry(), a = .3, b = .25, sv = [[-a, 0, -.28], [a, 0, -.28], [b, .1, -.26], [-b, .1, -.26], [-a, 0, .3], [a, 0, .3], [b, .035, .3], [-b, .035, .3], [b, .115, -.06], [-b, .115, -.06]];
  const quad = q => { const [i, j, k, l] = q; return [i, j, k, i, k, l]; };
  const S = [[3, 9, 8, 2], [9, 7, 6, 8], [0, 4, 7, 3], [3, 7, 9, 3], [5, 1, 2, 6], [2, 8, 6, 2]].flatMap(quad).flatMap(i => sv[i]);
  sc.setAttribute('position', new THREE.Float32BufferAttribute(S, 3)); sc.computeVertexNormals();
  add(sc, paint, 0, .9, -1.2, -.15);
  add(box(.49, .07, .02), black, 0, .908, -1.478, -.15);
  // rear
  add(box(1.24, .007, .012), black, 0, .545, 2.2);
  add(box(1.0, .12, .05), black, 0, .33, 2.17);
  add(new THREE.CylinderGeometry(.06, .06, .16, 20, 1, true), Object.assign(steel.clone(), { side: THREE.DoubleSide }), .48, .29, 2.17, Math.PI / 2);
  add(new THREE.CylinderGeometry(.052, .052, .1, 16), black, .48, .29, 2.17, Math.PI / 2);
  const plate = (bg) => textPlate(.5, .115, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = '#123c9c'; c.fillRect(0, 0, 26, h); c.fillStyle = '#111'; c.font = `bold ${h * .78}px Arial`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('PFO 047', w / 2 + 12, h * .55); });
  const pf = plate('#f4f4f0'); pf.position.set(0, .45, -2.215); pf.rotation.y = Math.PI; body.add(pf);
  const pr = plate('#f2c81e'); pr.position.set(0, .62, 2.207); body.add(pr);
  // cockpit seen from the driver's seat (right-hand drive)
  const cock = new THREE.Group(); cock.visible = false; car.add(cock);
  const cadd = (g, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); cock.add(o); return o; };
  const dash = new THREE.MeshStandardMaterial({ color: 0x24262b, roughness: .9 });
  cadd(box(1.45, .2, .42), dash, 0, .82, -.62, .12); cadd(box(.42, .1, .2), dash, .36, .94, -.55, .25);
  const hood = shell[0].clone(), hp = hood.attributes.position, hi = [...hood.index.array]; hood.setIndex(hi.filter((_, i) => { const t = i - i % 3; return hp.getZ(hi[t]) < -.9 && hp.getZ(hi[t + 1]) < -.9 && hp.getZ(hi[t + 2]) < -.9; })); cadd(hood, paint, 0, 0, 0);
  const post = (a, b, w) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), m = new THREE.Mesh(box(w, w, A.distanceTo(B)), dash); m.position.copy(A).add(B).multiplyScalar(.5); m.lookAt(B); cock.add(m); };
  for (const s of [-1, 1]) { post([s * .72, .92, -.93], [s * .56, 1.38, -.22], .045); post([s * .56, 1.38, -.22], [s * .56, 1.4, .8], .06); post([s * .77, .9, -.93], [s * .77, .92, .9], .07); }
  cadd(box(1.14, .03, .1), dash, 0, 1.4, -.2);
  cadd(sc.clone(), paint, 0, .9, -1.2, -.15);
  const wheelS = new THREE.Group(); wheelS.position.set(.36, .9, -.38); wheelS.rotation.x = -.38; cock.add(wheelS);
  const wr = new THREE.Group(); wheelS.add(wr);
  wr.add(new THREE.Mesh(new THREE.TorusGeometry(.175, .017, 10, 40), rubber));
  for (const r of [0, 2.1, 4.2]) { const m = new THREE.Mesh(box(.17, .035, .012), dash); m.position.set(Math.cos(r + .52) * .085, Math.sin(r + .52) * .085, 0); m.rotation.z = r + .52; wr.add(m); }
  const pink = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .03, 20), new THREE.MeshStandardMaterial({ color: 0xe0457f })); pink.rotation.x = Math.PI / 2; wr.add(pink);
  // wheels
  const W = wheelParts(.316, .225, 36, 10), wheels = [];
  for (const [x, z, f] of [[-.745, -1.32, 1], [.745, -1.32, 1], [-.745, 1.205, 0], [.745, 1.205, 0]]) {
    const steer = new THREE.Group(), spin = new THREE.Group(); steer.position.set(x, .316, z); steer.add(spin); car.add(steer);
    const M = (g, m, p = spin) => { const o = new THREE.Mesh(g, m); o.castShadow = m === rubber; p.add(o); return o; };
    M(W.tyre, rubber); M(W.rim, gold); W.spokes.forEach(s => M(s, gold)); M(W.hub, gold); M(W.disc, steel);
    M(box(.05, .15, .08), gold, steer).position.set(.03, .02, f ? .15 : -.15);
    if (x < 0) steer.scale.x = -1;
    wheels.push({ steer, spin, front: !!f, y: .316 });
  }
  return { group: car, body, cock, wheels, wheelS: wr, lens, tail, L: 2.525 };
}

// Low-detail cars for traffic and parking. White paint is tinted per instance.
const KINDS = {
  hatch: { b: { top: [[-1.9, .5], [-1.85, .66], [-1.4, .82], [-.85, .93], [1.6, .95], [1.88, .85], [1.92, .5]], wid: [[-1.9, .62], [-1.75, .78], [-1.1, .84], [1.2, .84], [1.8, .78], [1.92, .68]], bot: [[-1.9, .24], [1.92, .26]], axles: [-1.18, 1.22], arch: .34, wheelR: .3, round: .08, crown: .03 }, c: { roof: [[-1.0, .93], [-.25, 1.42], [.4, 1.5], [1.2, 1.44], [1.8, .97]], beltY: .92, roofY: 1.45, beltW: .78, roofW: .6, shield: -.28, back: 1.3, pillars: [[.2, .28], [1.15, 1.8]] } },
  suv: { b: { top: [[-2.15, .6], [-2.1, .84], [-1.6, .98], [-1.0, 1.08], [1.9, 1.1], [2.12, 1.0], [2.16, .6]], wid: [[-2.15, .72], [-2.0, .84], [-1.3, .9], [1.4, .9], [2.0, .84], [2.16, .76]], bot: [[-2.15, .34], [2.16, .36]], axles: [-1.33, 1.32], arch: .41, wheelR: .36, round: .08, crown: .03 }, c: { roof: [[-1.1, 1.08], [-.4, 1.6], [.4, 1.68], [1.6, 1.62], [2.05, 1.12]], beltY: 1.07, roofY: 1.62, beltW: .84, roofW: .66, shield: -.42, back: 1.65, pillars: [[.2, .28], [1.2, 1.3], [1.75, 2.05]] } },
  pickup: { b: { top: [[-2.5, .6], [-2.45, .86], [-1.9, 1.0], [-1.3, 1.08], [.55, 1.1], [2.4, 1.1], [2.5, 1.05], [2.52, .6]], wid: [[-2.5, .74], [-2.3, .86], [-1.5, .9], [2.4, .88], [2.52, .84]], bot: [[-2.5, .4], [2.52, .44]], axles: [-1.55, 1.5], arch: .43, wheelR: .38, round: .06, crown: .01 }, c: { roof: [[-1.35, 1.08], [-.65, 1.66], [0, 1.74], [.55, 1.7], [.8, 1.1]], beltY: 1.07, roofY: 1.68, beltW: .83, roofW: .66, shield: -.67, back: .56, pillars: [[-.12, -.04], [.5, .8]] } },
};
export function makeKind(kind, low = false) {
  const { b, c } = KINDS[kind], L = [], z0 = b.top[0][0], z1 = b.top[b.top.length - 1][0], pk = kind === 'pickup', suv = kind === 'suv', K = '#121417', wd = curve(b.wid), tp = curve(b.top);
  const st = low ? .5 : .22, shell = bodyShell(b, st); L.push([crease(shell[0], 20), '#ffffff'], [shell[1], '#ffffff'], [shell[2], '#ffffff']);
  const [rf, gl] = cabin(c, st); L.push([crease(rf, 26), '#ffffff'], [crease(gl, 30), '#141c23']);
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cy = (r, h, n = 20) => new THREE.CylinderGeometry(r, r, h, n).rotateZ(Math.PI / 2), ell = (x, y, z) => new THREE.SphereGeometry(1, low ? 6 : 14, low ? 4 : 10).scale(x, y, z), R = b.wheelR, by = b.bot[0][1];
  L.push([box(1.25, .4, z1 - z0 - .3), '#0c0d0f', at(0, .5, 0)]);
  const ly = b.top[1][1] - .02, side = z => wd(z) + .004, sil = c.beltY - .03;
  for (const s of [-1, 1]) {
    // lamps with a dark housing, a clear reflector and an indicator, wrapped round the corner
    L.push([box(.42, .15, .1), K, at(s * .54, ly - .07, z0 + .05, -.18, s * -.3)], [ell(.09, .06, .05), '#f4f8fb', at(s * .46, ly - .07, z0 - .005, 0, s * -.2)], [ell(.07, .055, .05), '#dfe6ea', at(s * .62, ly - .06, z0 + .045, 0, s * -.4)], [box(.09, .1, .1), '#e8871e', at(s * (b.wid[1][1] - .045), ly - .06, z0 + .16, 0, s * -.9)]);
    L.push([box(.2, suv || pk ? .34 : .26, .1), '#b0121a', at(s * (b.wid[b.wid.length - 1][1] - .02), ly - .02, z1 - .04, 0, s * .25)], [box(.17, .06, .105), '#f0ece6', at(s * (b.wid[b.wid.length - 1][1] - .02), ly - .1, z1 - .038, 0, s * .25)]);
    L.push([ell(.1, .075, .07), '#ffffff', at(s * (c.beltW + .15), c.beltY + .1, c.shield - .42)], [box(.12, .03, .05), K, at(s * (c.beltW + .05), c.beltY + .04, c.shield - .42)], [box(.13, .09, .01), '#aab6be', at(s * (c.beltW + .15), c.beltY + .1, c.shield - .37)]);
    if (low) { for (const z of b.axles) L.push([cy(R, .22, 12), '#1a1b1e', at(s * (wd(z) - .105), R, z)], [cy(R * .62, .235, 8), '#9aa0a5', at(s * (wd(z) - .105), R, z)]); continue; }
    // door gaps, handles, belt line and sill
    const f = c.shield - .5, m = c.pillars[0][0] + .03, r = pk ? c.back + .12 : c.pillars[1][0] - .1; for (const z of [f, m, r]) L.push([box(.008, sil - by - .16, .012), '#1a1c1f', at(s * side(z), (sil + by) / 2 + .02, z)]);
    for (const z of [m - .2, r - .2]) L.push([box(.03, .03, .16), K, at(s * (side(z) + .004), sil - .13, z)]); L.push([box(.02, .025, r - f + .25), K, at(s * (c.beltW + .035), c.beltY + .004, (r + f) / 2)], [box(.05, .1, b.axles[1] - b.axles[0] - b.arch * 2), K, at(s * (side(0) - .02), by + .04, (b.axles[0] + b.axles[1]) / 2)]);
    for (const z of b.axles) {
      const x = wd(z) - .105, tyre = new THREE.LatheGeometry([[R * .66, -.1], [R * .92, -.115], [R * .985, -.095], [R, -.06], [R, .06], [R * .985, .095], [R * .92, .115], [R * .66, .1]].map(q => new THREE.Vector2(...q)), 26).rotateZ(-Math.PI / 2);
      L.push([tyre, '#1a1b1e', at(s * x, R, z)], [cy(R * .67, .12, 22), '#1f2226', at(s * x, R, z)], [cy(R * .17, .215, 12), '#b9bfc4', at(s * x, R, z)], [new THREE.TorusGeometry(R * .64, .016, 6, 26).rotateY(Math.PI / 2), '#c3c8cc', at(s * (x + .098), R, z)]); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; L.push([box(.03, R * .56, .055), '#b9bfc4', at(s * (x + .088), R + Math.cos(a) * R * .36, z + Math.sin(a) * R * .36, a)]); }
      if (suv || pk) L.push([new THREE.TorusGeometry(b.arch + .03, .035, 6, 18, Math.PI).rotateY(Math.PI / 2), '#24272b', at(s * (wd(z) + .012), R, z)]);
    }
  }
  L.push([box(.62, suv || pk ? .19 : .1, .05), K, at(0, ly - .08, z0 + .012, -.1)], [box(.6, .012, .02), '#c9ced2', at(0, ly - .055, z0 - .015)], [box(.6, .012, .02), '#c9ced2', at(0, ly - .1, z0 - .018)], [ell(.05, .05, .015), '#d8dcdf', at(0, ly - .078, z0 - .025)], [box(1.1, .15, .06), K, at(0, by + .15, z0 - .004)], [box(1.24, .012, .03), '#26282c', at(0, by + .3, z0 + .005)]);
  L.push([box(1.1, .1, .05), K, at(0, by + .08, z1 - .005)], [box(.54, .13, .02), K, at(0, ly - .14, z1 + .004)], [box(.5, .11, .02), '#f0c822', at(0, ly - .14, z1 + .012)], [box(.5, .11, .02), '#eeeeea', at(0, by + .22, z0 - .03)], [box(.5, .012, .02), K, at(-.28, c.beltY + .02, c.roof[0][0] - .02, 0, .12)], [box(.5, .012, .02), K, at(.28, c.beltY + .02, c.roof[0][0] - .02, 0, .12)], [box(1.24, .01, .012), '#1a1c1f', at(0, by + .32, z1 + .004)]);
  if (pk) L.push([box(1.5, .02, 1.65), '#1a1c1f', at(0, 1.125, 1.6)], [box(.05, .3, .05), K, at(-.6, 1.3, .78)], [box(.05, .3, .05), K, at(.6, 1.3, .78)], [box(1.25, .05, .05), K, at(0, 1.45, .78)]); else if (suv) for (const s of [-1, 1]) L.push([box(.03, .04, 1.7), K, at(s * .56, 1.72, .55)]);
  return merge(L);
}

// Town bus, white over green like the ones in Paphos
export function makeBus() {
  const L = [], box = (w, h, d) => new THREE.BoxGeometry(w, h, d), K = '#15191d', sh = new THREE.Shape(), w = 1.22, h = 2.75, r = .2; sh.moveTo(-w, 0); sh.lineTo(w, 0); sh.lineTo(w, h - r); sh.quadraticCurveTo(w, h, w - r, h); sh.lineTo(-w + r, h); sh.quadraticCurveTo(-w, h, -w, h - r); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: 10.4, bevelThickness: .12, bevelSize: .1, bevelSegments: 3, curveSegments: 5 }).toNonIndexed(); g.translate(0, .38, -5.2); g.deleteAttribute('uv'); L.push([g, '#f3f4f0']); L.push([box(2.665, .62, 10.2), '#1f8a4c', at(0, .72, 0)], [box(2.67, 1.02, 8.9), K, at(0, 2.05, .3)], [box(2.2, 1.3, .1), K, at(0, 2, -5.3)], [box(1.9, .26, .1), '#101316', at(0, 2.95, -5.29)], [box(1.7, .16, .1), '#ffb325', at(0, 2.95, -5.3)], [box(2.1, .95, .1), K, at(0, 2.1, 5.3)]);
  for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) L.push([box(2.69, 1.02, .07), '#e9ebe7', at(0, 2.05, -3.9 + i * 1.6)]); L.push([new THREE.SphereGeometry(.14, 14, 8), '#f4f8fb', at(s * .85, .95, -5.3, 0, 0, 0, 1.3, 1, .4)], [box(.3, .3, .08), '#b0121a', at(s * 1, 1.1, 5.3)], [box(.16, .36, .1), K, at(s * 1.45, 2.3, -5.35)]); for (const z of [-3.3, 3.1]) L.push([new THREE.CylinderGeometry(.62, .62, .06, 22).rotateZ(Math.PI / 2), '#0d0e10', at(s * 1.32, .5, z)], [new THREE.CylinderGeometry(.48, .48, .3, 24).rotateZ(Math.PI / 2), '#1a1b1e', at(s * 1.2, .48, z)], [new THREE.CylinderGeometry(.27, .27, .32, 16).rotateZ(Math.PI / 2), '#aeb4b8', at(s * 1.2, .48, z)]); }
  L.push([box(.05, 2.1, 1.15), '#20262b', at(-1.33, 1.5, -4.1)], [box(.05, 2.1, 1.15), '#20262b', at(-1.33, 1.5, .6)], [box(2.2, .3, .1), '#1f8a4c', at(0, .6, -5.31)], [box(1.6, .3, 3), '#e2e4e0', at(0, 3.28, 1)]); return merge(L);
}
