// The calisthenics park on Paphos Point: a round sand pit with blue posts, two ladders of bars at different heights and a climbing frame, with the coast path curving round it.
// Measured from a photo: spans of 3.1 m, 1.9 m wide, bars at 2.4 and 3.05 m.
import * as THREE from 'three';
import { W, Buf, groundH, hashWall, patch, col } from './world.js';
import { merge, at } from './cars.js';

export const PARK = { name: 'Calisthenics park', x: -1645, z: 1228, r: 8.6 };
const U = [.743, -.669], V = [-.669, -.743];                              // to the right and straight ahead in the photo, which looks towards Peyia
const world = (a, b) => [PARK.x + U[0] * a + V[0] * b, PARK.z + U[1] * a + V[1] * b];
const POSTS = [[-2.8, -1.6, 2.8], [-1.83, -3.2, 2.85], [-.2, 0, 3.42], [.74, -1.6, 3.46], [2.45, 1.6, 3.43], [3.4, 0, 3.43]];
// the free side of the low ladder, where somebody can hang: both ends of the bar, and its height (set once the park stands)
export const RAIL = { ends: [world(POSTS[1][0], POSTS[1][1]), world(POSTS[3][0], POSTS[3][1])], y: 0 };
export const parkClear = [PARK.x, PARK.z, 13.2];

export function buildPark(scene) {
  for (const n of W.near) for (const q of n.items) if (Math.hypot(q[0] - PARK.x, q[1] - PARK.z) < 13) { q.gone = true; n.x = 1e9; }
  // rings laid over the ground: sand, the strip of earth, the thin edging and the pale path
  const lay = (b, r0, r1, up0, up1, c, N = 72) => { let A = -1, B = -1; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, v = (r, up) => { const x = PARK.x + Math.sin(a) * r, z = PARK.z + Math.cos(a) * r; return b.v(x, groundH(x, z) + up, z, 0, 1, 0, c); }, p = v(r0, up0), q = v(r1, up1); if (i) b.quad(A, B, q, p); A = p; B = q; } };
  const mat = (o, f, n) => { const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -o, polygonOffsetUnits: -o * 8 }); m.userData.n = n; return patch(m, '', f); }, add = (b, m, o) => { const q = b.mesh(m); q.receiveShadow = true; q.renderOrder = o; scene.add(q); };
  const sand = new Buf(); for (let i = 0; i < 6; i++) lay(sand, PARK.r * i / 6, PARK.r * (i + 1) / 6, .1, .1, col('#cbb184')); lay(sand, PARK.r, 9.3, .1, .07, col('#8a6a50'));
  add(sand, mat(3, 'vec3 a3=vn3(vW.xz*.5),b3=vn3(vW.xz*2.6); diffuseColor.rgb*=(.84+.22*a3.r)*(.8+.4*b3.g)*(texture2D(tSoil,vW.xz*.45).rgb/vec3(.30,.225,.13)*.4+.6);', 'vec2 sn=texture2D(tSoilN,vW.xz*.42).rg-.5; normal=tilt(normal,-(sn*1.5+(vn3(vW.xz*3.1).rg-.5)*.9)*smoothstep(45.,8.,length(cameraPosition-vW)));'), 2);
  const path = new Buf(); lay(path, 9.3, 12.1, .13, .13, col('#d6c39f'), 96);
  add(path, mat(4, `vec2 d=vW.xz-vec2(${PARK.x.toFixed(1)},${PARK.z.toFixed(1)}); float a=atan(d.x,d.y)*3.183,e=abs(fract(a)-.5); diffuseColor.rgb*=(.84+.24*vn(vW.xz*.8))*(.86+.28*texture2D(tWall,vW.xz*.7).r)*(1.-.4*smoothstep(.488,.496,e)*smoothstep(50.,12.,length(cameraPosition-vW)));`), 3);

  const L = [], F = new THREE.Matrix4().makeRotationY(Math.atan2(-U[1], U[0])), y0 = Math.min(...POSTS.map(([a, b]) => groundH(...world(a, b)))) + .1, put = (g, c, m) => L.push([g, c, m]), tube = (r, l, n = 10) => new THREE.CylinderGeometry(r, r, l, n), blue = '#0a45b5', white = '#eef0f0';
  RAIL.y = y0 + 2.4;
  const loc = (a, b, y) => new THREE.Vector3(a, y, -b), bar = (p, q, r, c = white) => { const d = q.clone().sub(p), m = new THREE.Matrix4().compose(p.clone().add(q).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), new THREE.Vector3(1, 1, 1)); put(tube(r, d.length()), c, m); };
  for (const [a, b, h] of POSTS) { put(tube(.057, h + .4, 18), blue, at(a, h / 2 - .2, -b)); put(tube(.059, .02, 18), '#0b2c6b', at(a, h, -b)); const [x, z] = world(a, b); hashWall([x - .06, z], [x + .06, z]); }
  const clamp = (i, y) => put(tube(.082, .075, 18), white, at(POSTS[i][0], y, -POSTS[i][1])), P = (i, y) => loc(POSTS[i][0], POSTS[i][1], y);
  // a ladder of bars between two pairs of posts
  for (const [i, j, k, l, y] of [[0, 1, 2, 3, 2.4], [2, 3, 4, 5, 3.05]]) { for (const q of [i, j, k, l]) clamp(q, y); const a0 = P(i, y), b0 = P(j, y), a1 = P(k, y), b1 = P(l, y); bar(a0, a1, .024); bar(b0, b1, .024); for (let n = 1; n < 9; n++) bar(a0.clone().lerp(a1, n / 9), b0.clone().lerp(b1, n / 9), .017); }
  // the climbing frame between the last two posts: two uprights that bend over at the top, a bottom rail and two rungs
  { for (const y of [.42, 2.36]) { clamp(4, y); clamp(5, y); } const f = (t, y) => P(4, y).lerp(P(5, y), t); bar(f(0, .42), f(1, .42), .022); for (const [t, e] of [[.3, 0], [.7, 1]]) { bar(f(t, .42), f(t, 2.14), .022); const s = t < .5 ? -1 : 1; let p = f(t, 2.14); for (let i = 1; i <= 5; i++) { const a = i / 5 * Math.PI / 2, q = f(t + s * .11 * (1 - Math.cos(a)), 2.14 + .22 * Math.sin(a)); bar(p, q, .022); p = q; } bar(p, f(e, 2.36), .022); } for (const y of [1, 1.55]) bar(f(.3, y), f(.7, y), .02); }
  // the strap that hangs on one post in the photo
  { const a = P(1, 1.36); put(new THREE.TorusGeometry(.063, .012, 6, 14).rotateX(Math.PI / 2), '#33221d', at(a.x, a.y, a.z)); for (const o of [-.03, .03]) bar(new THREE.Vector3(a.x + o - .045, 1.34, a.z + .055), new THREE.Vector3(a.x + o * .3 - .05, .62, a.z + .06), .008, '#4a2c24'); }
  // the edging of the pit
  for (let i = 0; i < 60; i++) { const a = (i + .5) / 60 * Math.PI * 2, x = Math.sin(a) * PARK.r, z = Math.cos(a) * PARK.r, g = groundH(PARK.x + x, PARK.z + z); L.push([new THREE.BoxGeometry(PARK.r * Math.PI / 30 + .01, .16, .025), '#8f938f', F.clone().invert().multiply(at(x, g - y0 + .06, z, 0, a))]); }
  const m = new THREE.Mesh(merge(L), new THREE.MeshLambertMaterial({ vertexColors: true })); m.applyMatrix4(F); m.position.set(PARK.x, y0, PARK.z); m.castShadow = m.receiveShadow = true; scene.add(m); return m;
}
