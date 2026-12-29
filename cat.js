// The hidden cats: one maker for all of them. makeCat({ pose, coat, eyes, prop }) gives { g, live(dt, o) }.
// g: origin on the ground, the cat looks along -z. Shapes are distance fields (blob.js), made once for each pose; the coat is painted on the points.
import * as THREE from 'three';
import { W } from './world.js';
import { cap, join, surface } from './blob.js';
import { merge, at } from './cars.js';

const { hypot: hyp, sin, cos, abs, max, min, floor, PI } = Math, clamp = (v, a, b) => max(a, min(b, v)), SIZE = 1.32;   // a little larger than life, or nobody would see them from a car
const egg = (x, y, z, c, r) => { const u = (x - c[0]) / r[0], v = (y - c[1]) / r[1], w = (z - c[2]) / r[2], k = hyp(u, v, w), g = hyp(u / r[0], v / r[1], w / r[2]) || 1e-6; return k * (k - 1) / g; };
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const h3 = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - floor(s); };
const noise = (x, y, z) => { const X = floor(x), Y = floor(y), Z = floor(z), u = x - X, v = y - Y, w = z - Z, s = t => t * t * (3 - 2 * t), l = (a, b, t) => a + (b - a) * t, q = (i, j, k) => h3(X + i, Y + j, Z + k); return l(l(l(q(0, 0, 0), q(1, 0, 0), s(u)), l(q(0, 1, 0), q(1, 1, 0), s(u)), s(v)), l(l(q(0, 0, 1), q(1, 0, 1), s(u)), l(q(0, 1, 1), q(1, 1, 1), s(u)), s(v)), s(w)); };
const rope = (x, y, z, L, k = .02) => { let d = 9; for (let i = 1; i < L.length; i++) d = i > 1 ? join(d, cap(x, y, z, L[i - 1], L[i], L[i - 1][3], L[i][3]), k) : cap(x, y, z, L[0], L[1], L[0][3], L[1][3]); return d; };
// how far along a line the nearest point is, 0 to 1
const along = (x, y, z, L) => { let b = 9, s = 0; const n = L.length - 1; for (let i = 0; i < n; i++) { const p = L[i], q = L[i + 1], u = q[0] - p[0], v = q[1] - p[1], w = q[2] - p[2], t = clamp(((x - p[0]) * u + (y - p[1]) * v + (z - p[2]) * w) / (u * u + v * v + w * w), 0, 1), d = hyp(x - p[0] - u * t, y - p[1] - v * t, z - p[2] - w * t); if (d < b) { b = d; s = (i + t) / n; } } return s; };
const paw = (X, y, z, a, b, c) => join(cap(X, y, z, a, b, a[3], b[3]), egg(X, y, z, [c[0], .014, c[1]], [.02, .0155, .027]), .014);

// ---- poses. spine: from the neck to the root of the tail (the stripes run across it). head: place and turn. feet: for white socks. box: size of the grid
const POSES = {
  sit: { head: [0, .372, -.062], spine: [[0, .33, -.05], [0, .22, .03], [0, .1, .13]], chest: [0, .22, -.085], feet: [[.036, 0, -.085], [.08, 0, -.05]], box: [[-.15, -.01, -.15], [.15, .4, .24]],
    tail: [[0, .035, .19, .02], [.08, .024, .2, .021], [.14, .023, .13, .021], [.15, .022, .04, .02], [.125, .022, -.05, .018], [.08, .02, -.1, .015]],
    f: (x, y, z) => { const X = abs(x); let d = egg(x, y, z, [0, .105, .085], [.1, .105, .118]); d = join(d, cap(x, y, z, [0, .14, .055], [0, .26, -.03], .09, .066), .05); d = join(d, egg(x, y, z, [0, .225, -.052], [.062, .08, .05]), .03); d = join(d, cap(x, y, z, [0, .27, -.03], [0, .35, -.05], .058, .05), .035); d = join(d, egg(X, y, z, [.076, .08, .035], [.048, .075, .09]), .022); d = join(d, cap(X, y, z, [.084, .017, .03], [.086, .016, -.06], .019, .02), .016); return join(d, paw(X, y, z, [.04, .2, -.055, .032], [.036, .03, -.075, .0185], [.036, -.09]), .018); } },
  loaf: { head: [0, .2, -.155], spine: [[0, .17, -.12], [0, .18, 0], [0, .15, .15]], chest: [0, .09, -.16], feet: [[.035, 0, -.16]], box: [[-.15, -.01, -.21], [.15, .26, .25]],
    tail: [[0, .04, .2, .021], [.1, .025, .2, .021], [.15, .023, .1, .021], [.155, .022, -.01, .019], [.14, .022, -.09, .015]],
    f: (x, y, z) => { const X = abs(x); let d = egg(x, y, z, [0, .1, .06], [.118, .108, .165]); d = join(d, egg(x, y, z, [0, .095, -.07], [.098, .096, .11]), .05); d = join(d, cap(x, y, z, [0, .12, -.09], [0, .18, -.13], .065, .052), .04); d = join(d, egg(X, y, z, [.085, .06, .09], [.045, .062, .09]), .025); d = join(d, egg(X, y, z, [.038, .018, -.145], [.03, .019, .034]), .016); return max(d, .002 - y); } },
  stand: { head: [0, .335, -.21], spine: [[0, .3, -.15], [0, .275, 0], [0, .275, .17]], chest: [0, .2, -.16], feet: [[.045, 0, -.13], [.048, 0, .16]], box: [[-.12, -.01, -.25], [.12, .38, .26]], up: 1,
    tail: [[0, .29, .19, .02], [0, .36, .235, .019], [0, .45, .245, .018], [.005, .53, .235, .017], [.012, .585, .205, .015], [.018, .6, .165, .012]],
    f: (x, y, z) => { const X = abs(x); let d = cap(x, y, z, [0, .235, -.1], [0, .24, .12], .074, .076); d = join(d, egg(x, y, z, [0, .222, .02], [.074, .072, .13]), .03); d = join(d, cap(x, y, z, [0, .25, -.12], [0, .31, -.185], .062, .05), .04); d = join(d, egg(X, y, z, [.044, .2, .145], [.044, .078, .062]), .025); d = join(d, paw(X, y, z, [.042, .2, -.12, .034], [.043, .03, -.12, .0185], [.043, -.135]), .025); d = join(d, cap(X, y, z, [.05, .17, .15], [.05, .1, .19], .034, .021), .02); return join(d, paw(X, y, z, [.05, .1, .188, .02], [.049, .028, .165, .0175], [.049, .15]), .012); } },
  lie: { head: [0, .255, -.17], spine: [[0, .2, -.13], [0, .16, .02], [0, .12, .19]], chest: [0, .13, -.16], feet: [[.045, 0, -.3], [.1, 0, .05]], box: [[-.17, -.01, -.35], [.17, .29, .29]],
    tail: [[0, .04, .23, .021], [-.08, .025, .3, .021], [-.17, .023, .31, .02], [-.25, .022, .27, .018], [-.3, .02, .2, .014]],
    f: (x, y, z) => { const X = abs(x); let d = cap(x, y, z, [0, .1, -.09], [0, .095, .13], .083, .095); d = join(d, egg(x, y, z, [0, .125, -.12], [.07, .095, .065]), .04); d = join(d, cap(x, y, z, [0, .15, -.12], [0, .225, -.15], .06, .05), .04); d = join(d, egg(X, y, z, [.085, .075, .12], [.05, .073, .095]), .025); d = join(d, cap(X, y, z, [.105, .02, .1], [.112, .017, .015], .02, .0195), .016); d = join(d, cap(X, y, z, [.05, .06, -.13], [.045, .021, -.2], .03, .021), .025); d = join(d, cap(X, y, z, [.045, .021, -.2], [.043, .017, -.3], .02, .0175), .012); return max(join(d, egg(X, y, z, [.043, .016, -.31], [.021, .017, .028]), .012), .001 - y); } },
  sleep: { head: [-.07, .075, -.125], turn: [.1, -1.15, .32], asleep: 1, spine: [[-.13, .1, -.06], [-.05, .13, .1], [.1, .13, .07], [.14, .1, -.07]], chest: [-.02, .04, -.12], feet: [[0, 0, -.1]], box: [[-.25, -.01, -.23], [.25, .19, .23]],
    tail: [[.15, .035, -.06, .024], [.13, .03, -.15, .023], [.06, .027, -.2, .022], [-.03, .026, -.215, .02], [-.1, .024, -.205, .016]],
    f: (x, y, z) => { const L = [[-.12, .065, -.05, .062], [-.1, .078, .05, .078], [-.01, .085, .1, .088], [.085, .085, .045, .09], [.105, .07, -.055, .072]]; let d = rope(x, y, z, L, .05); d = join(d, egg(x, y, z, [0, .05, -.02], [.1, .055, .09]), .04); d = join(d, cap(x, y, z, [.08, .03, -.1], [-.01, .022, -.135], .028, .02), .02); return max(d, .001 - y); } },
};

// ---- the head: round, with full cheeks and a calm mouth
const eyeAt = [.0265, .046, -.056];
const HEAD = (x, y, z) => {
  const X = abs(x); let d = egg(x, y, z, [0, .04, -.012], [.061, .053, .058]); d = join(d, egg(X, y, z, [.032, .022, -.032], [.032, .028, .034]), .02); d = join(d, cap(x, y, z, [0, .05, -.05], [0, .029, -.077], .018, .012), .016);
  d = join(d, egg(X, y, z, [.0125, .0145, -.068], [.0178, .0135, .018]), .008); d = join(d, egg(x, y, z, [0, .001, -.06], [.0165, .0125, .017]), .008); d = max(d, .0145 - hyp(X - eyeAt[0], y - eyeAt[1], z - eyeAt[2] + .004));
  const e = cap(X, y, z * 1.7, [.036, .066, .004], [.052, .118, .012], .027, .0075), hollow = cap(X, y, z * 1.7, [.038, .074, -.028], [.0515, .108, -.012], .02, .003); return join(d, max(e, -hollow), .012);
};
const HEADBOX = [[-.09, -.03, -.105], [.09, .146, .062]], PINK = [.52, .27, .23], rgb = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

// ---- coats. base, dark: colour and colour of the pattern; white: how much white there is (0 none to 1); kind: tabby, solid, points, patches, gold
export const COATS = {
  ginger: { base: '#d98a45', dark: '#a9541d', kind: 'tabby', white: .35, nose: '#c9786a' }, gingerplain: { base: '#e2a062', dark: '#bd6c2c', kind: 'tabby', white: 0, nose: '#c9786a' }, brown: { base: '#8d7355', dark: '#2f241a', kind: 'tabby', white: 0, nose: '#8e4b3e' }, brownwhite: { base: '#94785a', dark: '#33271c', kind: 'tabby', white: .7, nose: '#c08074' },
  silver: { base: '#a9adb0', dark: '#3b3f44', kind: 'tabby', white: .2, nose: '#a56558' }, black: { base: '#1b191a', dark: '#1b191a', kind: 'solid', white: 0, nose: '#151314' }, tuxedo: { base: '#1c1a1b', dark: '#1c1a1b', kind: 'solid', white: .5, nose: '#2a2224' }, white: { base: '#efe9df', dark: '#efe9df', kind: 'solid', white: 0, nose: '#d99a90' },
  grey: { base: '#6d7680', dark: '#6d7680', kind: 'solid', white: 0, nose: '#4a4f57' }, greywhite: { base: '#747b84', dark: '#747b84', kind: 'solid', white: .6, nose: '#c88f86' }, cream: { base: '#e8cfa9', dark: '#cfa873', kind: 'tabby', white: .25, nose: '#d2938a' }, points: { base: '#dccbb2', dark: '#3b2a22', kind: 'points', white: 0, nose: '#2c1f1a' },
  calico: { base: '#eee7dc', dark: '#c4712e', third: '#221e1d', kind: 'patches', white: 0, nose: '#d08f86' }, tortie: { base: '#2a2321', dark: '#a85a26', third: '#1b1716', kind: 'patches', white: 0, nose: '#33292a' }, van: { base: '#f1ece2', dark: '#c98144', kind: 'van', white: 0, nose: '#d99a90' }, gold: { base: '#f2b632', dark: '#f2b632', kind: 'gold', white: 0, nose: '#f2b632' },
};
const WHITE = rgb('#ece7de');
function painter(name, seed) {
  const C = COATS[name], base = rgb(C.base), dark = rgb(C.dark), third = C.third ? rgb(C.third) : dark, light = blend(base, [.9, .82, .7], .3), fine = (x, y, z) => .93 + .14 * h3(floor(x * 420), floor(y * 160), floor(z * 420));
  const patch = (x, y, z, k) => { const a = noise(x * 9 + seed, y * 9, z * 9 + seed * 2), b = noise(x * 8 - seed, y * 8 + 7, z * 8); let c = base; c = blend(c, dark, smooth(k, k + .04, a)); return blend(c, third, smooth(k + .02, k + .06, b)); };
  const done = (c, x, y, z) => { const f = C.kind === 'gold' ? 1 : fine(x, y, z); return c.map(v => v * f); };
  return {
    head(x, y, z) {
      const X = abs(x), n = (h3(floor(x * 400), floor(y * 400), 1) - .5) * .005, ear = y > .066 && X > .02; let c = base;
      if (C.kind === 'tabby') { const m = max(smooth(.35, .75, sin(X * 330 + (y - .06) * 60)) * smooth(.054, .066, y) * smooth(.04, .03, X) * smooth(.02, -.02, z), smooth(.4, .8, sin((y - .03 - (X - .03) * .6) * 330)) * smooth(.036, .046, X) * (ear ? 0 : 1), smooth(.45, .8, sin(X * 210 + 1.4)) * smooth(-.005, .02, z)); c = blend(blend(base, light, smooth(.03, .01, y) * .7 + smooth(.019, .014, abs(hyp(X - eyeAt[0], y - eyeAt[1]) - .006)) * .4), dark, m * .85); }
      else if (C.kind === 'points') c = blend(base, dark, max(smooth(.062, .036, hyp(x, y - .025, (z + .07) * .8)), ear ? smooth(.066, .085, y) : 0) * .95); else if (C.kind === 'patches') c = patch(x * 1.6, y * 1.6, z * 1.6, name === 'tortie' ? .47 : .5); else if (C.kind === 'van') c = blend(base, dark, smooth(.055, .062, y + n) * smooth(.008, .014, X));
      if (C.white) { const w = max(smooth(.004, -.004, y - (.012 + C.white * .012 - smooth(-.07, -.01, z) * .04) + n), z < -.045 ? smooth(.004, -.004, X - .007 * C.white - max(0, .058 - y) * .42 + n) * smooth(.08, .05, y) * (C.white > .3 ? 1 : 0) : 0, hyp(X - .0125, y - .012) < .02 && z < -.066 ? 1 : 0); c = blend(c, WHITE, w); }
      if (y > .076 && z < .002 && C.kind !== 'gold') { const q = smooth(.013, .005, abs(X - .038 - (y - .074) * .3)) * smooth(.118, .1, y); c = blend(c, PINK, q * .8); }
      if (C.kind !== 'gold' && z < -.068 && y < .0215 && X < .0011) c = c.map(v => v * .35); if (C.kind !== 'gold' && z < -.06 && abs(y - .0075 + X * .1) < .0012 && X < .013) c = c.map(v => v * .45); const rim = smooth(.0195, .016, hyp(X - eyeAt[0], (y - eyeAt[1]) * 1.12, (z - eyeAt[2]) * .6)); if (C.kind !== 'gold') c = blend(c, [.02, .016, .015], rim * .7); return done(c, x, y, z);   // the line under the nose and a straight mouth
    },
    body(P) { return (x, y, z) => {
      const s = along(x, y, z, P.spine), n = (noise(x * 40, y * 40, z * 40) - .5), X = abs(x); let c = base, foot = 9; for (const f of P.feet) foot = min(foot, hyp(X - f[0], (y - f[1]) * .8, z - f[2]));
      const top = smooth(.0, .1, y);
      if (C.kind === 'tabby') { const q = sin(s * 27 + n * 3.4 + X * 9), leg = sin(y * 190 + n * 3); c = blend(blend(light, base, smooth(.02, .12, y)), dark, max(smooth(.25, .75, q) * top * .8, smooth(.35, .8, leg) * smooth(.13, .09, y) * smooth(.16, .1, foot) * .7, smooth(.016, .006, X) * smooth(.1, .2, y) * .75)); }
      else if (C.kind === 'points') c = blend(base, dark, smooth(.12, .05, foot) * .9 + smooth(.8, 1, s) * .12); else if (C.kind === 'patches') c = patch(x, y, z, name === 'tortie' ? .47 : .53); else if (C.kind === 'van') c = blend(base, dark, smooth(.62, .66, noise(x * 7 + seed, y * 7, z * 7)) * smooth(.6, .8, s));
      if (C.white) { const k = P.chest, w = max(smooth(.035 + C.white * .07, .02 + C.white * .055, hyp(x - k[0], (y - k[1]) * .6, z - k[2]) + n * .012), smooth(.03 + C.white * .05, .02 + C.white * .04, foot + n * .01), C.white > .55 ? smooth(.07, .05, y + n * .02) : 0); c = blend(c, WHITE, w); }
      return done(c, x, y, z); }; },
    tail(P) { return (x, y, z) => { const s = along(x, y, z, P.tail); let c = base; if (C.kind === 'tabby') c = blend(base, dark, max(smooth(.1, .6, sin(s * 34)), smooth(.86, .9, s)) * .85); else if (C.kind === 'points') c = dark; else if (C.kind === 'van') c = blend(dark, blend(dark, [0, 0, 0], .3), smooth(0, .5, sin(s * 30)) * .5); else if (C.kind === 'patches') c = patch(x * 1.4, y * 1.4, z * 1.4, .45); if (C.white > .3) c = blend(c, WHITE, smooth(.88, .92, s)); return done(c, x, y, z); }; },
  };
}

// ---- shapes are kept: every cat with the same pose uses the same points
const shapes = new Map(), shape = (id, f, box, h) => { if (!shapes.has(id)) shapes.set(id, surface(f, ...box, h)); return shapes.get(id); };
function painted(m, paint, rough) {
  const n = m.P.length, P = new Float32Array(n * 3), N = new Float32Array(n * 3), K = new Float32Array(n * 3); m.P.forEach((p, i) => { const q = m.N[i], a = h3(floor(p[0] * 260), floor(p[1] * 90), floor(p[2] * 260)) - .5, b = h3(floor(p[2] * 260), floor(p[0] * 260), floor(p[1] * 90)) - .5; P.set(p, i * 3); N.set([q[0] + a * rough, q[1] - rough * .22, q[2] + b * rough], i * 3); K.set(paint(...p), i * 3); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(K, 3)); g.setIndex(m.I); g.normalizeNormals(); return g;
}
const once = f => { let v; return () => v ||= f(); };
const fur = once(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, side: THREE.DoubleSide, envMapIntensity: .8 })), wet = once(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .1, envMapIntensity: 1.2 })), hair = once(() => new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: .5 })), gold = once(() => new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: .22, side: THREE.DoubleSide, envMapIntensity: 1.5 }));
const ink = once(() => new THREE.MeshStandardMaterial({ color: '#0b0909', roughness: .6 }));
// the line of a shut eye: a shallow arc that lies on the lid
const seam = once(() => { const g = new THREE.TorusGeometry(.0128, .0012, 6, 16, PI).rotateZ(PI).scale(1, .45, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + .0051 - Math.sqrt(max(0, .0162 ** 2 - p.getX(i) ** 2 - p.getY(i) ** 2))); return g; });
const whiskers = once(() => {
  const P = [], I = []; for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const a = -.45 + i * .18, r = .068 + .02 * h3(i, s, 1), A = [s * .02, .013 + (i % 3) * .004, -.074], B = [s * (.03 + r * .55), .012 + a * r * .35, -.076 + .006 * i], C = [s * (.02 + r), .004 + a * r * .95 - .012, -.06 + .009 * i], o = P.length / 3; for (let j = 0; j <= 5; j++) { const t = j / 5, q = [0, 1, 2].map(n => (1 - t) ** 2 * A[n] + 2 * t * (1 - t) * B[n] + t * t * C[n]), w = .0009 * (1 - t * .7); P.push(q[0], q[1] + w, q[2], q[0], q[1] - w * .5, q[2] + w, q[0], q[1] - w * .5, q[2] - w); if (j) for (let n = 0; n < 3; n++) { const u = o + (j - 1) * 3 + n, v = o + (j - 1) * 3 + (n + 1) % 3; I.push(u, v, u + 3, v, v + 3, u + 3); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
});
const tint = (g, f) => { const p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) c.push(...f(p.getX(i), p.getY(i), p.getZ(i))); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; };
const eyeball = c => { const q = rgb(c); return tint(new THREE.SphereGeometry(.0162, 22, 16), (x, y, z) => { const r = hyp(x, y) / .0162; return r > .95 || z > 0 ? [.01, .01, .01] : q.map(v => v * (.75 + .5 * r)); }); };
const dot = c => tint(new THREE.SphereGeometry(1, 14, 10), () => rgb(c));

// ---- what some of them sit in or on. lift: how high the cat is in it
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 18) => new THREE.CylinderGeometry(a, b, h, n);
const PROPS = {
  carton: { lift: .03, make() { const c = '#b98d5c', i = '#96703f', L = [[box(.5, .02, .56), i, at(0, .015, 0)]]; for (const s of [-1, 1]) { L.push([box(.016, .24, .56), c, at(s * .25, .13, 0)], [box(.5, .24, .016), c, at(0, .13, s * .28)], [box(.17, .01, .54), c, at(s * .325, .225, 0, 0, 0, -s * .42)], [box(.48, .01, .15), c, at(0, .222, s * .35, s * .42, 0, 0)]); } L.push([box(.05, .241, .003), '#d9c79a', at(0, .13, -.29)], [box(.16, .08, .002), '#7a5a34', at(.13, .11, -.2895)]); return L; } },
  crate: { lift: .3, make() { const L = [], c = ['#2f6fa8', '#2b669c']; for (const y of [.04, .13, .22]) for (const s of [-1, 1]) { L.push([box(.62, .06, .02), c[0], at(0, y, s * .2)], [box(.02, .06, .4), c[1], at(s * .3, y, 0)]); } for (const s of [-1, 1]) for (const t of [-1, 1]) L.push([box(.035, .28, .035), c[1], at(s * .295, .14, t * .195)]); L.push([box(.6, .02, .4), '#3b7ab2', at(0, .28, 0)], [box(.42, .012, .26), '#d9cfae', at(0, .294, 0, 0, .12, 0)]); return L; } },
  tyres: { lift: .4, make() { const L = []; [0, 1].forEach(i => { L.push([new THREE.TorusGeometry(.24, .095, 12, 28).rotateX(PI / 2).scale(1, 1.05, 1), '#17181a', at(i * .02, .1 + i * .2, i * .015)]); }); L.push([cyl(.23, .23, .02, 24), '#1d1e20', at(.02, .385, .01)]); return L; } },
  cushion: { lift: .07, make() { return [[new THREE.SphereGeometry(.3, 24, 14).scale(1, .16, .95), '#a8324a', at(0, .045, 0)], [new THREE.TorusGeometry(.285, .012, 8, 32).rotateX(PI / 2).scale(1, 1, .95), '#e4c27a', at(0, .045, 0)]]; } },
  bowl: { lift: 0, make() { const L = []; [['#d8dde0', -.09, '#7b4a2a'], ['#4f8fc0', .1, '#9cc9dc']].forEach(([c, x, f]) => L.push([cyl(.075, .06, .045, 22), c, at(x, .023, -.42)], [cyl(.062, .062, .004, 20), f, at(x, .046, -.42)])); return L; } },
  stone: { lift: .335, make() { const c = '#cdbb95', L = [[cyl(.27, .29, .08, 22), c, at(0, .04, 0)], [cyl(.225, .235, .24, 22), '#c3b088', at(0, .2, 0)], [cyl(.25, .235, .025, 22), c, at(0, .322, 0)]]; for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; L.push([cyl(.02, .02, .22, 6), '#b29e78', at(cos(a) * .228, .2, sin(a) * .228)]); } return L; } },
  plinth: { lift: .5, make() { return [[box(.72, .1, .72), '#e9e4d8', at(0, .05, 0)], [box(.56, .34, .56), '#f3efe6', at(0, .27, 0)], [box(.66, .06, .66), '#e9e4d8', at(0, .47, 0)], [box(.3, .1, .006), '#c99a2e', at(0, .28, -.283)]]; } },
};

export function makeCat({ pose = 'sit', coat = 'ginger', eyes = '#b7b23a', eye2, prop, seed = 1, size = 1 }) {
  const P = POSES[pose], k = W.phone ? 1.45 : 1, paint = painter(coat, seed), m = coat === 'gold' ? gold() : fur(), g = new THREE.Group(), cat = new THREE.Group(), mesh = (geo, mat, to) => { const o = new THREE.Mesh(geo, mat); o.castShadow = mat === m; o.receiveShadow = true; to.add(o); return o; }, rough = coat === 'gold' ? 0 : .34;
  if (prop) { const o = new THREE.Mesh(merge(PROPS[prop].make()), new THREE.MeshLambertMaterial({ vertexColors: true })); o.castShadow = o.receiveShadow = true; g.add(o); cat.position.y = PROPS[prop].lift; }
  g.add(cat); cat.scale.setScalar(SIZE * size); const trunk = mesh(painted(shape(pose, P.f, P.box, .01 * k), paint.body(P), rough), m, cat);
  const T = P.tail, lo = [0, 1, 2].map(i => min(...T.map(q => q[i])) - .035), hi = [0, 1, 2].map(i => max(...T.map(q => q[i])) + .035), tail = new THREE.Group(), root = T[0]; tail.position.set(root[0], root[1], root[2]); cat.add(tail); { const t = mesh(painted(shape(pose + 'tail', (x, y, z) => rope(x, y, z, T, .004), [lo, hi], .0085 * k), paint.tail(P), rough), m, tail); t.position.set(-root[0], -root[1], -root[2]); }
  const head = new THREE.Group(), lids = []; head.position.set(...P.head); head.scale.setScalar(1.24); head.rotation.order = 'YXZ'; cat.add(head); mesh(painted(shape('head', HEAD, HEADBOX, .0058 * k), paint.head, rough), m, head);
  if (coat !== 'gold') mesh(whiskers(), hair(), head); const nose = mesh(dot(COATS[coat].nose), coat === 'gold' ? m : wet(), head); nose.position.set(0, .0282, -.0865); nose.scale.set(.0088, .0062, .0055);
  const black = dot('#050505'); [-1, 1].forEach((s, i) => { const e = new THREE.Group(); head.add(e); e.position.set(s * eyeAt[0], eyeAt[1], eyeAt[2] + .0068); e.rotation.set(.05, s * -.4, s * .2); const b = mesh(eyeball(coat === 'gold' ? '#1fa39a' : i && eye2 || eyes), wet(), e); b.scale.set(1, .84, 1); const p = mesh(black, wet(), e); p.scale.set(.0036, .0098, .003); p.position.z = -.0147; lids.push(e);
    const skin = coat === 'gold' ? rgb(COATS.gold.base) : paint.head(s * .043, .055, -.03), shut = new THREE.Group(), lid = mesh(dot('#fff'), m, shut), line = mesh(seam(), ink(), shut);
    tint(lid.geometry, () => skin.map(v => v * .86)); lid.scale.set(.0186, .0168, .0162); lid.position.z = .0052; lid.castShadow = line.castShadow = false; shut.position.copy(e.position); shut.rotation.copy(e.rotation); head.add(shut); e.userData.shut = shut; });
  const rest = P.turn || [0, 0, 0]; head.rotation.set(...rest); let t = seed * 7, yaw = 0, nod = 0, blink = 1 + seed % 3, joy = 0, wake = 0;
  // o: look (where the visitor is, radians to the cat's left), near, pet (it has just been stroked)
  function live(dt, o = {}) {
    t += dt; blink -= dt; if (blink < -.16) blink = 1.8 + 3.6 * h3(floor(t * 7), seed, 2); joy = o.pet ? 3 : max(0, joy - dt); wake += ((P.asleep && !o.near && !joy ? 0 : 1) - wake) * min(1, dt * 2.5);
    const sleepy = P.asleep ? wake : 1, lid = blink < 0 || joy > .4 ? .12 : (o.near ? .98 : .8) * sleepy; for (const e of lids) { e.scale.y = max(.12, lid); e.visible = lid > .2; e.userData.shut.visible = !e.visible; }
    const idle = sin(t * .41 + seed) * .45 + sin(t * .27 + 2) * .35;
    yaw += (clamp(o.near ? o.look || 0 : P.asleep ? 0 : idle, -1.15, 1.15) - yaw) * min(1, dt * 4.5); nod += ((joy > 0 ? -.22 : o.near ? .12 : 0) - nod) * min(1, dt * 3);
    const k = P.asleep ? 1 - wake * .75 : 0; head.rotation.set(rest[0] * k + nod * sleepy + sin(t * 1.1) * .012, rest[1] * (P.asleep ? k : 1) + yaw * sleepy, rest[2] * k + (joy > 0 ? sin(t * 3) * .12 : sin(t * .6) * .03) * sleepy); if (P.asleep) head.position.y = P.head[1] + wake * .035;
    trunk.scale.set(1 + sin(t * 2) * .009, 1 + sin(t * 2) * .004, 1); if (P.up) tail.rotation.set(sin(t * 1.3) * .08, 0, sin(t * 1.9) * .13 + (joy > 0 ? sin(t * 9) * .05 : 0)); else tail.rotation.y = sin(t * 1.6) * .05;
  }
  live(0); return { g, cat, live, top: (prop ? PROPS[prop].lift : 0) + (P.head[1] + .15) * SIZE * size, drop() { g.traverse(o => { if (o.isMesh && o.geometry !== whiskers() && o.geometry !== seam()) o.geometry.dispose(); }); } };
}
