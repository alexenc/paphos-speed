// The seven garages of Petra Tuning (a made-up name). Each one stands on a free lot beside the road, with an open bay that you drive into.
// prepareLots() has to run before the trees and lamps are planted, buildPits() after the houses. atPit() says when a car is inside a bay.
import * as THREE from 'three';
import { W, groundH, hashWall } from './world.js';
import { merge, at } from './cars.js';
import { still } from './lean.js';
export const NAME = 'Petra Tuning';
// x, z: the middle of the forecourt, 4.5 m from the kerb. n: the way to the road
export const PITS = [
  { area: 'Harbour', x: -621.3, z: 891, n: [-.995, -.105] }, { area: 'Kings Avenue', x: -526.1, z: 180.6, n: [-.523, -.852] }, { area: 'Stadium', x: 1984.5, z: -268.7, n: [.829, .559] },
  { area: 'Old town', x: 405.9, z: -907, n: [.633, -.775] }, { area: 'Seafront', x: 827.9, z: 1760.3, n: [-.876, -.483] }, { area: 'Konia', x: 3653.1, z: -2265.4, n: [-.2, -.98] },
  { area: 'Achna Speedway', x: -1424.6, z: 1249.2, n: [.786, -.619] },                                   // on the outside of the last bend before the arch
];
for (const p of PITS) { const l = Math.hypot(...p.n); p.n = p.n.map(v => v / l); p.name = `${NAME}, ${p.area}`; p.ry = Math.atan2(p.n[0], p.n[1]); }
// the building in its own measurements: +z is towards the road. HW half width, F front wall, B back wall, D half the width of the open door
const HW = 6.4, F = -3, B = -11.4, D = 2.75, TOP = 4.7, DOOR = 3.35;
export const world = (p, x, z) => [p.x + p.n[1] * x + p.n[0] * z, p.z - p.n[0] * x + p.n[1] * z];
export const local = (p, x, z) => { const a = x - p.x, b = z - p.z; return [a * p.n[1] - b * p.n[0], a * p.n[0] + b * p.n[1]]; };

export function prepareLots() {
  const free = q => { const X = q[0] / 10, Z = q[1] / 10; for (const p of PITS) if (Math.abs(X - p.x) + Math.abs(Z - p.z) < 40) { const [x, z] = local(p, X, Z); if (Math.abs(x) < HW + 2.2 && z > B - 2 && z < 6) return false; } return true; };
  W.trees = W.trees.filter(free); W.parked = W.parked.filter(free);
  for (const p of PITS) for (const [x0, z0, x1, z1] of [[-HW, F, -D, F], [D, F, HW, F], [-HW, F, -HW, B], [HW, F, HW, B], [-HW, B, HW, B], [-D - .1, F, -D - .1, B], [D + .1, F, D + .1, B], [HW + .1, 1.9, HW + .9, 1.9]]) hashWall(world(p, x0, z0), world(p, x1, z1));
}
// which garage a point is well inside of
export function atPit(x, z) { for (const p of PITS) if (Math.abs(x - p.x) + Math.abs(z - p.z) < 24) { const [a, b] = local(p, x, z); if (Math.abs(a) < D && b < F - 1.7 && b > B) return p; } return null; }
export const nearestPit = (x, z) => PITS.reduce((a, p) => Math.hypot(p.x - x, p.z - z) < Math.hypot(a.x - x, a.z - z) ? p : a);
// where a car stands after its visit: on the forecourt, nose to the road
export const wayOut = p => { const [x, z] = world(p, 0, -.9); return { x, z, th: Math.atan2(-p.n[0], -p.n[1]) }; };

const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d', { willReadFrequently: true }), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
export function wrench(g, x, y, s, col) {                                  // the mark of the garage: a wrench across a wheel
  g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = g.fillStyle = col; g.lineWidth = .16; g.beginPath(); g.arc(0, 0, .8, 0, 7); g.stroke(); g.lineWidth = .1; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + .3; g.beginPath(); g.moveTo(Math.cos(a) * .2, Math.sin(a) * .2); g.lineTo(Math.cos(a) * .74, Math.sin(a) * .74); g.stroke(); }
  g.rotate(-.78); g.fillStyle = '#ffd23e'; g.strokeStyle = '#11151d'; g.lineWidth = .07; g.beginPath(); g.moveTo(-.13, .75); g.lineTo(-.13, -.5); g.arc(0, -.8, .33, 2, -4 + .15, true); g.lineTo(-.1, -.78); g.lineTo(.1, -.78); g.arc(0, -.8, .33, -.95 + .3, 1.15); g.lineTo(.13, .75); g.arc(0, .75, .13, 0, 3.14); g.closePath(); g.stroke(); g.fill(); g.restore();
}
export function buildPits(scene) {
  for (const n of W.near) for (const q of n.items) for (const p of PITS) if (Math.abs(q[0] - p.x) + Math.abs(q[1] - p.z) < 24) { const [x, z] = local(p, q[0], q[1]); if (Math.abs(x) < HW + .4 && z > B - .4 && z < 2.7) { q.gone = true; n.x = 1e9; } }   // grass and shrubs that the map has here
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (r, h, n = 14) => new THREE.CylinderGeometry(r, r, h, n), b = (L, w, h, d, c, x, y, z, ry = 0) => L.push([box(w, h, d), c, at(x, y, z, 0, ry, 0)]);
  const wall = '#23272f', trim = '#ffc21e', steel = '#8b929a', solid = [], lit = [], inner = [];
  // outside: two flanks, a lintel, sides, back and a flat roof with an edge
  const fw = HW - D; for (const s of [-1, 1]) { const x = s * (D + fw / 2); b(solid, fw, .75, .3, wall, x, .1, F - .15); b(solid, fw, TOP - 3.2, .3, wall, x, 3.2 + (TOP - 3.2) / 2, F - .15); b(solid, .5, TOP + .6, .34, wall, s * (HW - .25), TOP / 2 - .3, F - .15); b(solid, .3, TOP + .6, .34, wall, s * (D + .15), TOP / 2 - .3, F - .15); b(solid, .3, TOP + .8, F - B - .6, '#d8d5cc', s * (HW - .16), TOP / 2 - .4, (F + B) / 2); }
  b(solid, D * 2, TOP - DOOR, .3, wall, 0, DOOR + (TOP - DOOR) / 2, F - .15); b(solid, HW * 2, TOP + .8, .3, '#d8d5cc', 0, TOP / 2 - .4, B + .15); b(solid, HW * 2 - .3, .2, F - B - .4, '#9a9a96', 0, TOP - .25, (F + B) / 2); for (const [w, d, x, z] of [[HW * 2 + .1, .3, 0, F - .1], [HW * 2 + .1, .3, 0, B + .1], [.3, F - B, -HW + .1, (F + B) / 2], [.3, F - B, HW - .1, (F + B) / 2]]) b(solid, w, .4, d, '#14171d', x, TOP + .15, z);
  b(solid, D * 2 + .5, .5, .62, steel, 0, DOOR + .02, F - .5); b(solid, 1.6, .8, 1.1, '#b9bdc0', -3.6, TOP + .4, -8); b(solid, .9, .9, .9, '#a9adb0', 3.9, TOP + .4, -6.2); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b(solid, .16, .17, .16, i % 2 ? '#14171d' : trim, s * (D + .32), .1 + i * .17, F + .14);
  // the lamps along the front, and the windows that glow from inside
  for (const s of [-1, 1]) { b(lit, .07, DOOR - .1, .08, '#ffd66b', s * (D + .05), DOOR / 2, F + .03); b(solid, .09, 2.5, .1, '#0d0f13', s * (D + fw / 2 - .1), 1.75, F - .05); } b(lit, D * 2 + .17, .07, .08, '#ffd66b', 0, DOOR + .02, F + .03); b(lit, HW * 2, .06, .06, '#ff9d1e', 0, TOP + .02, F + .08);
  // inside: painted light instead of real lamps, so that a garage costs next to nothing
  const deep = F - B - .3, mz = (F + B) / 2, w2 = HW - .3; b(inner, w2 * 2, TOP, .02, '#c9ccd0', 0, TOP / 2 - .3, B + .33); for (const s of [-1, 1]) { b(inner, .02, TOP, deep, '#b3b7bc', s * w2, TOP / 2 - .3, mz); } b(inner, w2 * 2, .02, deep, '#5d6269', 0, TOP - .4, mz); b(inner, w2 * 2, .5, .03, trim, 0, 1.25, B + .35); b(inner, w2 * 2, .1, .03, '#16191f', 0, .95, B + .35);
  for (const s of [-1, 1]) { b(inner, .16, 2.9, .3, '#c22a1e', s * (D + .32), 1.35, -7.2); b(inner, .5, .06, .1, '#d8b21c', s * (D + .1), .35, -7); b(inner, 1.5, .95, .5, '#b5201d', s * 4.6, .45, B + .7); for (let i = 0; i < 4; i++) b(inner, 1.4, .02, .02, '#ececec', s * 4.6, .15 + i * .22, B + .97); b(inner, 1.55, .05, .55, '#2a2d33', s * 4.6, .95, B + .7); }
  for (const x of [-4.6, 4.6]) for (let i = 0; i < 9; i++) b(inner, .05, .2 + i % 3 * .12, .03, ['#d9dde0', '#e4b81b', '#d9dde0'][i % 3], x - .6 + i * .15, 2.05, B + .37);
  for (let k = 0; k < 3; k++) for (let i = 0; i < 4; i++) { inner.push([cyl(.31, .22, 20), '#17191c', at(-4.0 - k * .72, .1 + i * .23, -4.3)], [cyl(.19, .225, 14), ['#c9ccd0', '#c49a35', '#e9ebec'][k], at(-4.0 - k * .72, .1 + i * .23, -4.3)]); }
  for (let i = 0; i < 3; i++) { inner.push([cyl(.33, .2, 24).rotateX(Math.PI / 2), '#17191c', at(3.9 + i * .85, 1.55, -3.9)], [cyl(.23, .21, 20).rotateX(Math.PI / 2), ['#c49a35', '#e9ebec', '#a5121a'][i], at(3.9 + i * .85, 1.55, -3.9)], [cyl(.06, .23, 10).rotateX(Math.PI / 2), '#23262b', at(3.9 + i * .85, 1.55, -3.9)]); b(inner, .1, 1.2, .1, '#8b929a', 3.9 + i * .85, .55, -4.05); }
  inner.push([cyl(.28, .9, 16), '#1d57b5', at(5.4, .4, -6)], [cyl(.28, .9, 16), '#c22a1e', at(5.4, .4, -6.8)]);
  for (const x of [-4.4, -1.5, 1.5, 4.4]) for (const z of [-4.8, -7.2, -9.6]) b(lit, .14, .05, 1.7, '#ffffff', x, TOP - .46, z);
  const g = merge(solid), gi = merge(inner), gl = merge(lit); { const p = gi.attributes, c = p.color, n = p.normal, q = p.position; for (let i = 0; i < c.count; i++) { const k = .62 + .22 * n.getY(i) + .1 * n.getZ(i) + .08 * Math.min(1, q.getY(i) / 4); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); } }
  const vm = new THREE.MeshLambertMaterial({ vertexColors: true }), im = new THREE.MeshBasicMaterial({ vertexColors: true }), lm = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), glass = new THREE.MeshLambertMaterial({ color: 0x2a3440, transparent: true, opacity: .32, depthWrite: false });
  const face = new THREE.MeshBasicMaterial({ map: canvas(1024, 128, (q, w, h) => { q.fillStyle = '#11151d'; q.fillRect(0, 0, w, h); q.fillStyle = '#ffd23e'; q.fillRect(0, h - 8, w, 8); wrench(q, 74, 60, 44, '#eef1f4'); q.font = 'italic 900 92px Saira, Arial'; q.textBaseline = 'middle'; q.fillStyle = '#eef1f4'; q.fillText('PETRA', 150, 64, 330); q.fillStyle = '#ffd23e'; q.fillText('TUNING', 500, 64, 400); q.font = '700 30px Saira, Arial'; q.fillStyle = '#aab4c3'; q.fillText('GARAGE', 905, 64, 112); }) });
  const mural = new THREE.MeshLambertMaterial({ map: canvas(1024, 512, (q, w, h) => { q.fillStyle = '#d8d5cc'; q.fillRect(0, 0, w, h); q.fillStyle = '#23272f'; q.beginPath(); q.moveTo(0, 330); q.lineTo(w, 190); q.lineTo(w, h); q.lineTo(0, h); q.fill(); q.fillStyle = '#ffc21e'; q.beginPath(); q.moveTo(0, 300); q.lineTo(w, 160); q.lineTo(w, 190); q.lineTo(0, 330); q.fill(); q.save(); q.translate(500, 345); q.rotate(-.136); wrench(q, -300, 0, 92, '#eef1f4'); q.textBaseline = 'middle'; q.font = 'italic 900 120px Saira, Arial'; q.fillStyle = '#eef1f4'; q.fillText('PETRA', -170, -48, 560); q.fillStyle = '#ffd23e'; q.fillText('TUNING', -170, 62, 560); q.restore(); }) }), side = new THREE.PlaneGeometry(F - B - .7, 4.05);
  const pole = new THREE.MeshBasicMaterial({ map: canvas(256, 512, (q, w, h) => { q.fillStyle = '#11151d'; q.fillRect(0, 0, w, h); q.strokeStyle = '#ffd23e'; q.lineWidth = 10; q.strokeRect(9, 9, w - 18, h - 18); wrench(q, 128, 140, 84, '#eef1f4'); q.textAlign = 'center'; q.fillStyle = '#eef1f4'; q.font = 'italic 900 68px Saira, Arial'; q.fillText('PETRA', 128, 322, 214); q.fillStyle = '#ffd23e'; q.fillText('TUNING', 128, 390, 214); q.fillStyle = '#aab4c3'; q.font = '700 30px Saira, Arial'; q.fillText('Drive in', 128, 455); }) });
  const floorMap = canvas(512, 640, (q, w, h) => { q.fillStyle = '#7b7f83'; q.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { q.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},.035)`; q.fillRect(Math.random() * w, Math.random() * h, 5 + Math.random() * 14, 3 + Math.random() * 9); } const X = x => (x + HW) / (HW * 2) * w, Z = z => (z - B) / (2.6 - B) * h; q.fillStyle = '#45494e'; q.fillRect(0, 0, w, Z(F)); q.fillStyle = '#ffc21e'; for (const s of [-1, 1]) q.fillRect(X(s * 2.2) - 3, Z(B + 1.2), 6, Z(F) - Z(B + 1.2)); q.fillRect(X(-2.2), Z(B + 1.2) - 3, X(2.2) - X(-2.2), 6);
    for (let x = 0; x < w; x += 32) { q.fillStyle = '#ffc21e'; q.beginPath(); q.moveTo(x, Z(F) + 12); q.lineTo(x + 16, Z(F) + 12); q.lineTo(x + 26, Z(F)); q.lineTo(x + 10, Z(F)); q.fill(); } q.fillStyle = 'rgba(255,255,255,.75)'; q.beginPath(); const cx = X(0), a = Z(-2.2), c = Z(1.8); q.moveTo(cx, a); q.lineTo(cx + 44, a + 62); q.lineTo(cx + 17, a + 62); q.lineTo(cx + 17, c); q.lineTo(cx - 17, c); q.lineTo(cx - 17, a + 62); q.lineTo(cx - 44, a + 62); q.fill(); });
  const fm = new THREE.MeshLambertMaterial({ map: floorMap, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -20 }), post = merge([[box(.14, 4.2, .14), '#23272f', at(-.72, 2, 0)], [box(.14, 4.2, .14), '#23272f', at(.72, 2, 0)], [box(1.9, .25, .7), '#5b6067', at(0, 0, 0)], [box(1.56, 2.96, .2), '#14171d', at(0, 4.7, 0)]]);
  const card = new THREE.PlaneGeometry(1.44, 2.88);
  for (const p of PITS) {
    const o = new THREE.Group(); let hi = -1e9, lo = 1e9; for (let x = -D; x <= D; x += D) for (let z = B; z <= F; z += 2) { const h = groundH(...world(p, x, z)); hi = Math.max(hi, h); lo = Math.min(lo, h); } o.position.set(p.x, p.y = hi + .02, p.z); o.rotation.y = p.ry;
    const add = (g, m, s) => { const q = new THREE.Mesh(g, m); q.castShadow = !!s; q.receiveShadow = !!s; o.add(q); return q; }; add(g, vm, 1); add(gi, im); add(gl, lm);
    const sg = add(new THREE.PlaneGeometry(8.6, 1.075), face); sg.position.set(0, TOP - .55, F + .13); const w = add(new THREE.PlaneGeometry(fw - .3, 2.75), glass); w.position.set(-D - fw / 2, 1.85, F - .1); const w1 = add(w.geometry, glass); w1.position.set(D + fw / 2, 1.85, F - .1);
    for (const s of [-1, 1]) { const m = add(side, mural); m.position.set(s * (HW + .005), 2.3, (F + B) / 2); m.rotation.y = s * Math.PI / 2; m.receiveShadow = true; }
    // the floor and the forecourt follow the ground, because the wheels do too
    const f = new THREE.PlaneGeometry(HW * 2, 2.6 - B, 12, 14).rotateX(-Math.PI / 2), q = f.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i) + (2.6 + B) / 2; q.setXYZ(i, x, groundH(...world(p, x, z)) - p.y + .045, z); } f.computeVertexNormals(); const fl = add(f, fm); fl.receiveShadow = true; fl.renderOrder = 2;
    const t = add(post, vm, 1), [px, pz] = world(p, HW + .5, 1.9), py = groundH(px, pz) - p.y; t.position.set(HW + .5, py, 1.9); for (const s of [0, Math.PI]) { const m = add(card, pole); m.position.set(HW + .5, py + 4.7, 1.9 + (s ? -.11 : .11)); m.rotation.y = s; }
    p.mesh = still(o); scene.add(o);
  }
}
// only the garages near the camera are drawn
export function showPits(x, z, far) { for (const p of PITS) if (p.mesh) p.mesh.visible = Math.hypot(p.x - x, p.z - z) < Math.min(far, 900); }
