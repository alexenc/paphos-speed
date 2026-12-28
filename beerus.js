// Beerus, the black and white cat who runs the Mansion of Stavroula in Konia. Two of him: sitting on his chair at the entrance, and at the wheel of his car.
// makeBeerus() gives { cat, seat, pose }. cat: origin on the ground under the chair, looks along -z. seat: origin at the hips, -z ahead, fits the Colt.
import * as THREE from './three.js';
import { W } from './world.js';
import { cap, join, surface } from './blob.js';

export const HOME = { x: 3614.4, z: -2125.9, face: [3614.8, -2117] };
const CHAIR = .475, SIZE = 1.3, hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), PI = Math.PI;
const BLACK = [.016, .015, .016], WHITE = [.78, .74, .67];
const egg = (x, y, z, c, r) => { const u = (x - c[0]) / r[0], v = (y - c[1]) / r[1], w = (z - c[2]) / r[2], k = hyp(u, v, w), g = hyp(u / r[0], v / r[1], w / r[2]) || 1e-6; return k * (k - 1) / g; };
const rope = (x, y, z, L) => { let d = 9; for (let i = 1; i < L.length; i++) d = Math.min(d, cap(x, y, z, L[i - 1], L[i], L[i - 1][3], L[i][3])); return d; };
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---- shapes: negative inside
const head = (x, y, z) => {
  const X = Math.abs(x); let d = egg(x, y, z, [0, .037, -.018], [.058, .05, .058]); d = join(d, egg(X, y, z, [.027, .02, -.04], [.03, .027, .034]), .02); d = join(d, cap(x, y, z, [0, .05, -.058], [0, .029, -.09], .018, .0115), .016);
  d = join(d, egg(X, y, z, [.0125, .013, -.08], [.0175, .0135, .0185]), .008); d = join(d, egg(x, y, z, [0, -.002, -.073], [.016, .012, .017]), .008); d = Math.max(d, .013 - hyp(X - .0275, y - .045, z + .0705));       // sockets
  const e = cap(X, y, z * 1.7, [.034, .062, 0], [.05, .121, .012], .027, .003), hollow = cap(X, y, z * 1.7, [.036, .07, -.03], [.0495, .114, -.01], .0205, .001); return join(d, Math.max(e, -hollow), .012);
};
const HEADC = (x, y, z) => {
  const X = Math.abs(x), n = (h3(Math.round(x * 400), Math.round(y * 400), 1) - .5) * .006; if (y > .062 && X > .022) { const inner = z < -.002 && y > .07 && y < .108 ? smooth(.012, .004, Math.abs(X - .034 - (y - .07) * .22)) : 0; return [0, 1, 2].map(i => BLACK[i] + ([.2, .13, .115][i] - BLACK[i]) * inner + inner * (h3(Math.round(x * 900), 3, 5) > .62 ? .25 : 0)); }
  let w = smooth(.004, -.004, y - (.018 - smooth(-.085, -.02, z) * .03) + n); w *= smooth(-.004, .004, .03 - z) || 0; w = Math.max(w, X < .03 && z < -.082 && y < .02 ? smooth(.021, .016, y + n) : 0); const chin = smooth(.0165, .0115, hyp((x - .003) * .8, y + .003, z + .084)); return [0, 1, 2].map(i => BLACK[i] + (WHITE[i] - BLACK[i]) * w * (1 - chin));
};
const TAIL = [[0, .035, .17, .021], [.07, .026, .185, .021], [.125, .023, .13, .021], [.142, .022, .05, .02], [.125, .022, -.03, .019], [.085, .02, -.092, .016]];
const body = (x, y, z) => {
  const X = Math.abs(x); let d = egg(x, y, z, [0, .1, .085], [.094, .1, .115]); d = join(d, cap(x, y, z, [0, .13, .06], [0, .255, -.025], .082, .062), .05); d = join(d, egg(x, y, z, [0, .222, -.045], [.056, .075, .046]), .03); d = join(d, cap(x, y, z, [0, .26, -.03], [0, .365, -.05], .055, .046), .035);
  d = join(d, egg(X, y, z, [.073, .078, .035], [.044, .072, .086]), .02); return join(d, cap(X, y, z, [.082, .017, .04], [.088, .016, -.078], .018, .0195), .016);
};
const BODYC = (x, y, z) => { const X = Math.abs(x), n = (h3(Math.round(x * 300), Math.round(y * 160), 2) - .5) * .016; let w = smooth(.01, -.01, z + .018 + (y > .3 ? .02 : 0) + X * .55 - Math.max(0, .16 - y) * .1 + n) * smooth(.052, .078, y + (X < .05 ? .05 : 0)); if (y < .045 && z < -.045) w = Math.max(w, smooth(-.04, -.06, z)); return [0, 1, 2].map(i => BLACK[i] + (WHITE[i] - BLACK[i]) * w); };
const leg = (x, y, z) => join(cap(x, y, z, [0, .012, .004], [0, -.17, -.026], .031, .0195), egg(x, y, z, [0, -.186, -.038], [.023, .0165, .03]), .014);
const LEGC = (x, y, z) => { const w = .96 + .1 * h3(Math.round(x * 300), Math.round(y * 90), 1), toe = y < -.186 && z < -.056 && Math.abs(Math.abs(x) - .0065) < .0018 ? .45 : 1; return WHITE.map(v => v * w * toe); };
const sat = (x, y, z) => {                                                  // at the wheel: upright, legs ahead
  const X = Math.abs(x); let d = cap(x, y, z, [0, .04, .03], [0, .34, .02], .135, .1); d = join(d, egg(x, y, z, [0, .29, -.05], [.09, .13, .075]), .05); d = join(d, cap(x, y, z, [0, .36, .01], [0, .48, -.01], .09, .072), .05); d = join(d, cap(X, y, z, [.08, .01, -.02], [.115, .055, -.25], .08, .05), .05); d = join(d, cap(X, y, z, [.115, .055, -.25], [.12, -.17, -.4], .045, .032), .03); return join(d, egg(X, y, z, [.12, -.185, -.44], [.038, .028, .06]), .02);
};
const SATC = (x, y, z) => { const X = Math.abs(x), n = (h3(Math.round(x * 200), Math.round(y * 100), 2) - .5) * .02; const w = Math.max(z < -.1 ? 0 : smooth(.012, -.012, z + .035 + X * .5 + n), z < -.37 ? smooth(-.37, -.4, z) : 0); return [0, 1, 2].map(i => BLACK[i] + (WHITE[i] - BLACK[i]) * w); };

function skin(f, c, lo, hi, h, rough) {                                      // mesh with painted points; the normals are ruffled a little, which reads as fur
  const m = surface(f, lo, hi, h), P = [], N = [], K = []; m.P.forEach((p, i) => { const q = m.N[i], r = rough, a = h3(Math.round(p[0] * 260), Math.round(p[1] * 90), Math.round(p[2] * 260)) - .5, b = h3(Math.round(p[2] * 260), Math.round(p[0] * 260), Math.round(p[1] * 90)) - .5; P.push(...p); N.push(q[0] + a * r, q[1] - r * .25, q[2] + b * r); K.push(...c(...p)); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(m.I); g.normalizeNormals(); return g;
}

export function makeBeerus() {
  const k = W.phone ? 1.35 : 1, fur = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, side: THREE.DoubleSide, envMapIntensity: .8 }), wet = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .12, envMapIntensity: 1.2 }), hair = new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: .5 });
  const mesh = (g, m, to) => { const o = new THREE.Mesh(g, m); o.castShadow = m === fur; o.receiveShadow = true; to.add(o); return o; };
  const HG = skin(head, HEADC, [-.085, -.03, -.115], [.085, .135, .055], .0056 * k, .35), eyeG = new THREE.SphereGeometry(.0142, 20, 14), noseG = new THREE.SphereGeometry(1, 12, 8), tint = (g, f) => { const p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) c.push(...f(p.getX(i), p.getY(i), p.getZ(i))); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; };
  tint(eyeG, (x, y, z) => { const r = hyp(x, y) / .0142; return r > .93 || z > 0 ? [.01, .01, .01] : [.42 + .2 * r, .5 + .12 * r, .16 + .05 * r]; }); tint(noseG, () => [.012, .011, .012]);
  const wire = []; for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) { const a = -.5 + i * .16, r = .075 + .02 * h3(i, s, 1); wire.push([[s * .02, .012 + (i % 3) * .004, -.088], [s * (.03 + r * .55), .01 + a * r * .35, -.088 + .006 * i], [s * (.02 + r), .004 + a * r * .95 - .012, -.07 + .009 * i], .0009]); } for (let i = 0; i < 3; i++) wire.push([[s * .024, .062, -.062], [s * (.03 + i * .006), .088, -.068], [s * (.036 + i * .014), .112 - i * .006, -.058], .0007]); }
  const whisk = (() => { const P = [], I = []; for (const [a, b, c, r] of wire) { const o = P.length / 3; for (let j = 0; j <= 6; j++) { const t = j / 6, q = [0, 1, 2].map(n => (1 - t) ** 2 * a[n] + 2 * t * (1 - t) * b[n] + t * t * c[n]), w = r * (1 - t * .75); P.push(q[0], q[1] + w, q[2], q[0], q[1] - w * .5, q[2] + w, q[0], q[1] - w * .5, q[2] - w); if (j) for (let n = 0; n < 3; n++) { const A = o + (j - 1) * 3 + n, B = o + (j - 1) * 3 + (n + 1) % 3; I.push(A, B, A + 3, B, B + 3, A + 3); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; })();
  function face(to) {                                                       // one head with its own eyes, so that he can blink
    const g = new THREE.Group(), lids = []; to.add(g); mesh(HG, fur, g); mesh(whisk, hair, g); const n = mesh(noseG, wet, g); n.position.set(0, .0275, -.0985); n.scale.set(.0085, .006, .0055);
    for (const s of [-1, 1]) { const e = new THREE.Group(); g.add(e); e.position.set(s * .0268, .0445, -.0628); e.rotation.set(.05, s * -.42, s * .18); const b = mesh(eyeG, wet, e); b.scale.set(1, .88, 1); const p = mesh(noseG, wet, e); p.scale.set(.0021, .0088, .003); p.position.z = -.0125; lids.push(e); }
    return { g, lids };
  }
  // ---- on his chair
  const cat = new THREE.Group(), sit = new THREE.Group(); cat.add(sit); sit.position.y = CHAIR; sit.position.z = .02; sit.scale.setScalar(SIZE);
  mesh(skin(body, BODYC, [-.13, -.01, -.13], [.13, .43, .22], .0088 * k, .4), fur, sit); const tail = mesh(skin((x, y, z) => rope(x, y, z, TAIL), () => BLACK, [-.03, -.005, -.12], [.175, .065, .22], .0086 * k, .4), fur, sit), LG = skin(leg, LEGC, [-.045, -.215, -.08], [.045, .055, .05], .007 * k, .3), legs = [-1, 1].map(s => { const o = mesh(LG, fur, sit); o.position.set(s * .036, .203, -.06); return o; });
  const A = face(sit); A.g.position.set(0, .352, -.05);
  // ---- at the wheel
  const seat = new THREE.Group(), torso = new THREE.Group(); seat.add(torso); mesh(skin(sat, SATC, [-.19, -.25, -.53], [.19, .55, .2], .016 * k, .35), fur, torso); const D = face(torso); D.g.position.set(0, .47, -.02); D.g.scale.setScalar(1.8);
  const AG = skin((x, y, z) => join(cap(x, y, z, [0, 0, 0], [0, -.42, 0], .05, .033), egg(x, y, z, [0, -.435, -.004], [.042, .04, .046]), .02), (x, y, z) => { const w = smooth(-.24, -.29, y); return [0, 1, 2].map(i => BLACK[i] + (WHITE[i] - BLACK[i]) * w); }, [-.065, -.49, -.065], [.065, .065, .065], .014 * k, .3), arms = [-1, 1].map(s => { const o = mesh(AG, fur, torso); o.position.set(s * .1, .34, -.03); return o; });
  const RIM = [0, .315, -.44], RR = .175, v = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0);
  let t = 0, yaw = 0, nod = 0, wave = 0, blink = 2, w = 0;
  // o: look (head to the side, radians), near (the player is close), greet (start a greeting), steer (angle of the wheel, left positive)
  function pose(dt, o = {}) {
    t += dt; if (o.greet && wave <= 0) wave = 1.9; wave = Math.max(0, wave - dt); blink -= dt; if (blink < -.16) blink = 1.6 + 3.4 * h3(Math.floor(t * 7), 1, 2); const lid = blink < 0 ? .12 : o.near ? .94 : .72, idle = Math.sin(t * .43) * .5 + Math.sin(t * .27 + 2) * .4;
    yaw += (clamp(o.near ? o.look || 0 : idle, -1.25, 1.25) - yaw) * Math.min(1, dt * 5); nod += ((o.near ? .1 : -.02) - nod) * Math.min(1, dt * 3);
    if (cat.visible && cat.parent) {
      A.g.rotation.set(nod + Math.sin(t * 1.1) * .015, yaw, yaw * -.12 + Math.sin(t * .6) * .03, 'YXZ'); for (const e of A.lids) e.scale.y = lid; sit.children[0].scale.set(1 + Math.sin(t * 2.1) * .008, 1, 1 + Math.sin(t * 2.1) * .012);
      const q = wave > 0 ? Math.min(1, (1.9 - wave) * 4, wave * 4) : 0, l = legs[1]; l.rotation.set(q * (1.95 + Math.sin(t * 11) * .22), 0, q * .28); tail.rotation.y = Math.sin(t * 1.7) * .05; tail.rotation.z = Math.max(0, Math.sin(t * .9)) * .05;
    }
    if (seat.visible && seat.parent) {
      w += (clamp(o.steer || 0, -1.6, 1.6) - w) * Math.min(1, dt * 14); torso.rotation.z = clamp(w * .06, -.08, .08); D.g.rotation.set(-.04 + Math.sin(t * 9) * .006, clamp((o.look ?? w * .45), -.7, .7), -w * .05, 'YXZ'); for (const e of D.lids) e.scale.y = blink < 0 ? .12 : .8;
      arms.forEach((a, i) => { const g = (i ? .5 : PI - .5) + w * .8, x = RIM[0] + Math.cos(g) * RR, y = RIM[1] + Math.sin(g) * RR * .93, z = RIM[2] - Math.sin(g) * RR * .36; v.set(x, y, z).sub(a.position); a.scale.set(1, v.length() / .435, 1); a.quaternion.setFromUnitVectors(down, v.normalize()); });
    }
  }
  return { cat, seat, pose };
}
