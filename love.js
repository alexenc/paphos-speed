// The "I ♥ PAFOS" letters at the top of the seafront: big rounded white letters and a red heart, the design we chose,
// in the surroundings of two photos from 2025: a white planter with red geraniums, a slatted bench, bollards and palms.
import * as THREE from './three.js';
import { W, groundH, hashWall, rnd } from './world.js';
import { C } from './kit.js';
import { plantGeo, foliage, fit } from './trees.js';

export const LOVE = { x: -304.4, z: 1111, front: [[-298.6, 1109.7], [-304.7, 1111.2], [-309.9, 1110.6]], h: 1.4, wall: .82, deep: 1.5 };   // the wall towards the road, east to west: its middle steps back
const PI = Math.PI, arc = (cx, cy, rx, ry, a, b, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]; });
// letters one unit tall: [width, outline, holes]
const ring = (cx, rx, ry) => arc(cx, .5, rx, ry, 0, PI * 2, 44).slice(0, -1), GLYPH = {
  I: [.27, [[0, 0], [.27, 0], [.27, 1], [0, 1]]],
  P: [.77, [[0, 0], [.27, 0], [.27, .33], [.43, .33], ...arc(.43, .665, .34, .335, -PI / 2, PI / 2, 18), [0, 1]], [[[.27, .54], ...arc(.42, .665, .11, .125, -PI / 2, PI / 2, 12), [.27, .79]]]],
  A: [1.02, [[0, 0], [.28, 0], [.345, .19], [.675, .19], [.74, 0], [1.02, 0], [.67, 1], [.35, 1]], [[[.41, .39], [.61, .39], [.51, .71]]]],
  F: [.7, [[0, 0], [.27, 0], [.27, .37], [.62, .37], [.62, .59], [.27, .59], [.27, .78], [.7, .78], [.7, 1], [0, 1]]],
  O: [1.02, ring(.51, .51, .515), [ring(.51, .245, .285)]],
  S: [.76, (() => { const c = [...arc(.38, .7, .245, .185, .3, PI * 1.5, 18), ...arc(.38, .315, .25, .2, PI / 2, -PI + .3, 18).slice(1)], t = .122, L = [], R = []; c.forEach((p, i) => { const a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / l * t, (b[0] - a[0]) / l * t]; L.push([p[0] + n[0], p[1] + n[1]]); R.unshift([p[0] - n[0], p[1] - n[1]]); }); return [...L, ...R]; })()],
  '♥': [1.08, Array.from({ length: 56 }, (_, i) => { const t = PI - i / 56 * PI * 2, x = Math.sin(t) ** 3, y = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16; return [.54 + x * .54, .58 + y * .56]; })],
};
export function lovePafos(K, palm) {
  const { front: A, h, wall, deep } = LOVE, y = groundH(LOVE.x, LOVE.z) + .1, S = [], white = C['#f3f1ea'], M4 = (x, y, z, ry = 0, rx = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')), new THREE.Vector3(1, 1, 1));
  let L = 0; for (let i = 0; i < A.length - 1; i++) { const a = A[i], b = A[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l; S.push({ a, l, ux, uz, s: L, th: Math.atan2(-uz, ux) }); L += l; }
  // a point s metres along the front and o metres in front of it (towards the road)
  const at = (s, o) => { const q = S.find(q => s <= q.s + q.l) || S[S.length - 1], t = s - q.s; return { x: q.a[0] + q.ux * t - q.uz * o, z: q.a[1] + q.uz * t + q.ux * o, th: q.th }; };
  const bar = (s0, s1, o, w, y0, y1, c, k) => { for (const q of S) { const a = Math.max(s0, q.s), b = Math.min(s1, q.s + q.l); if (b - a < .02) continue; const e = o < 0 ? .03 + Math.abs(o) * .24 : 0, e0 = a > s0 + .01 ? e : 0, e1 = b < s1 - .01 ? e : 0, m = (a + b) / 2, p = at(m, o), k2 = (e1 - e0) / 2; p.x += q.ux * k2; p.z += q.uz * k2; K.geo(new THREE.BoxGeometry(b - a + e0 + e1, y1 - y0, w), M4(p.x, y + (y0 + y1) / 2, p.z, p.th), C[c], k); } };
  // planter: front, back and end walls, a coping, the soil
  bar(0, L, -.11, .22, -.5, wall, '#f1eee6'); bar(0, L, -deep + .1, .2, -.5, wall, '#efece4'); for (const s of [.1, L - .1]) { const p = at(s, -deep / 2); K.geo(new THREE.BoxGeometry(.2, wall + .5, deep), M4(p.x, y + (wall - .5) / 2, p.z, p.th), C['#efece4']); } bar(.16, L - .16, -deep / 2, deep - .3, -.4, wall - .1, '#5d4a36');
  // geraniums: leaves below, red heads on top
  { const P = []; let r = 0; for (let s = .36; s < L - .28; s += .24) for (const o of [-.42, -.82, -1.24]) { const j = r++, p = at(s + (rnd(j, 1) - .5) * .16, o + (rnd(j, 2) - .5) * .16); P.push(new THREE.Matrix4().compose(new THREE.Vector3(p.x, y + wall - .1, p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rnd(j, 3) * 6.28, 0)), new THREE.Vector3().setScalar(.95 + rnd(j, 4) * .45))); }
    W.geraniums = P.flatMap(q => q.elements); }                        // planted by `bloom`: the bed itself may have been built on another core
  // slatted bench on dark brackets, along the wall
  const b0 = 1.5, b1 = L - .35; for (let i = 0; i < 6; i++) bar(b0, b1, .07 + i * .08, .062, .41, .455, i % 2 ? '#8a5a3c' : '#7d5035'); bar(b0, b1, .5, .03, .33, .41, '#2b2b2d'); for (let s = b0 + .1; s < b1; s += 1.45) { const p = at(s, .24); K.geo(new THREE.BoxGeometry(.05, .08, .5), M4(p.x, y + .37, p.z, p.th), C['#2b2b2d']); }
  // the letters, read from the road, on a white base that rises out of the flowers
  const str = 'I♥PAFOS', gap = .13, w = [...str].reduce((a, c) => a + GLYPH[c][0] + gap, -gap) * h, bev = .05; let u = (L - w) / 2; bar(u - .3, u + w + .3, -.84, .62, wall - .2, wall + .3, '#f1f0ec');
  for (const c of str) { const [gw, out, holes = []] = GLYPH[c], v = p => new THREE.Vector2((p[0] - gw / 2) * h, p[1] * h), s = new THREE.Shape(out.map(v)); for (const q of holes) s.holes.push(new THREE.Path(q.map(v))); const p = at(u + gw * h / 2, -.84);
    K.geo(new THREE.ExtrudeGeometry(s, { depth: .3, bevelSize: bev, bevelThickness: bev, bevelOffset: -bev, bevelSegments: 3 }), M4(p.x, y + wall + .3, p.z, p.th).multiply(new THREE.Matrix4().makeTranslation(0, 0, -.15)), C[c === '♥' ? '#d0202c' : '#f6f5f1']); u += (gw + gap) * h; }
  // steel bollards with slanted heads along the kerb
  for (const [x, z] of [[-298.9, 1106.9], [-302.2, 1107.8], [-305.6, 1108.5], [-309, 1108.2]]) { const g = new THREE.CylinderGeometry(.062, .062, 1, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > .4) p.setY(i, .5 + p.getX(i) * .8); g.computeVertexNormals(); K.geo(g, M4(x, groundH(x, z) + W.up(x, z) + .48, z, 1), C['#b9bdc0']); }
  const e = [at(0, .55), at(L * .54, .55), at(L, .55), at(L, -deep), at(L * .54, -deep), at(0, -deep)].map(p => [p.x, p.z]); e.forEach((p, i) => hashWall(p, e[(i + 1) % e.length])); for (const [x, z] of [[-298.4, 1113.4], [-301.8, 1114.6]]) palm(x, z);
}
export function bloom(scene) { const L = W.geraniums; if (!L) return; const m = fit({ m: new THREE.InstancedMesh(plantGeo('geran'), foliage(), L.length / 16) }).m; m.instanceMatrix.array.set(L); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); }
