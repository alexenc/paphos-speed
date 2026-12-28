// What makes a box a home: a paved foot, steps and a front door under a canopy, rain pipes, and a garden behind a low wall, a railing or a hedge with a gate.
// Only for the ordinary houses of facade.js. It is all plain geometry in the walls' own material, so the wall shader stays as small as it is.
// Doors are the same few models everywhere, so only the ones near the player are drawn (buildDoors).
import * as THREE from './three.js';
import { W, Near, rnd, groundH, isLand, hashWall, hitWalls, offRoad, nearRoad, siteMap } from './world.js';
import { merge, at } from './cars.js';
import { Kit, C, inset } from './kit.js';

const HC = [-686, 1154], HR = 2050, H2 = 57, IRON = 12, SLAB = 51, STONE = 41, WALL = 40;
const RENDER = ['#efe6d4', '#e6d8bd', '#f3efe6', '#dccbb0', '#d9d2c6'], DOORS = ['#6b4226', '#7d5232', '#2f5d50', '#2c4f73', '#8a2f2a', '#e9e6df', '#4a3a30'], PAVE = ['#c3b8a3', '#b9b2a6', '#c9b496', '#aea79b'];

// raised pavements of the district, 2 m to the cell: known here before they are built
function pavements() {
  if (!W.street) return () => 0; const R = 2, S = Math.ceil(2 * HR / R), cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d', { willReadFrequently: true }); c.setTransform(1 / R, 0, 0, 1 / R, HR / R, HR / R); c.fillStyle = '#fff';
  for (const [, V, I] of W.street[0]) { c.beginPath(); for (let i = 0; i < I.length; i += 3) { for (let j = 0; j < 3; j++) { const k = I[i + j] * 2; j ? c.lineTo(V[k] / 20, V[k + 1] / 20) : c.moveTo(V[k] / 20, V[k + 1] / 20); } c.closePath(); } c.fill(); }
  const d = c.getImageData(0, 0, S, S).data, A = new Uint8Array(S * S); for (let i = 0; i < A.length; i++) A[i] = d[i * 4 + 3] > 30 ? 1 : 0; cv.width = 1;
  return (x, z) => { const i = Math.floor((x - HC[0] + HR) / R), j = Math.floor((z - HC[1] + HR) / R); return i < 0 || j < 0 || i >= S || j >= S ? 0 : A[j * S + i]; };
}

export async function buildYards(homes, tile, turn) {
  const T0 = performance.now();
  const site = siteMap(), pave = pavements(), things = new Map(), key = (x, z) => Math.floor(x / 4) * 100003 + Math.floor(z / 4); W.kept = new Set(); W.doors = []; W.yards = { homes: homes.length, gardens: 0, doors: 0, gates: [] };
  const T1 = performance.now(); for (const [L, r] of [[W.parked, 3], [W.trees, 1.1]]) for (const q of L) { const x = q[0] / 10, z = q[1] / 10, k = key(x, z); (things.get(k) || things.set(k, []).get(k)).push([x, z, r]); }
  const blocked = (x, z) => {
    if (site(x, z) & 17 || pave(x, z) || offRoad(x, z) < 1.7 || !isLand(x, z)) return true;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of things.get(key(x + i * 4, z + j * 4)) || []) if (Math.hypot(q[0] - x, q[1] - z) < q[2]) return true; return false;
  };
  let done = 0; for (const h of homes) {
    await turn(done++ / homes.length);
    const { bi, p, base, kind, fh, top, wc, pitched, walls, shop } = h, n = p.length, K = new Kit(tile(h.cx, h.cz)), r = i => rnd(bi + 7, i), G = (x, z) => groundH(x, z) - base; K.sd = .5; if (h.h < 2.4 || (nearRoad(h.cx, h.cz, 7, 1)?.k ?? 99) > 55) continue; // ---- the paved foot, a metre wide, following the ground
    const pc = C[PAVE[Math.floor(r(1) * 4)]], out = inset(p, -(.75 + r(2) * .5)); if (!W.phone) for (let i = 0; i < n; i++) {
      const a = p[i], q = p[(i + 1) % n], A = out[i], D = out[(i + 1) % n], F = K.F(a, q, 0); if (F.l < 1.2) continue; const m = [(A[0] + D[0]) / 2, (A[1] + D[1]) / 2]; if (pave(...m) || offRoad(...m) < .5 || hitWalls(m[0], m[1], .3) || (nearRoad(m[0], m[1], 7)?.k ?? 99) > 30) continue; const c = Math.max(1, Math.round(F.l / 9)), u = ([x, z]) => [(x - F.x) * F.ux + (z - F.z) * F.uz, (x - F.x) * F.nx + (z - F.z) * F.nz], at = (s, e, t) => { const x = s[0] + (e[0] - s[0]) * t, z = s[1] + (e[1] - s[1]) * t, w = u([x, z]); return [w[0], groundH(x, z) + .09, w[1]]; };
      for (let k = 0; k < c; k++) { const i0 = at(a, q, k / c), i1 = at(a, q, (k + 1) / c), o0 = at(A, D, k / c), o1 = at(A, D, (k + 1) / c), Y = Math.max(i0[1], o0[1]), Z = Math.max(i1[1], o1[1]); i0[1] = o0[1] = Y; i1[1] = o1[1] = Z; K.q(F, [i0, o0, o1, i1], [0, 1, 0], pc, 9); K.q(F, [[o0[0], Y - .5, o0[2]], o0, o1, [o1[0], Z - .5, o1[2]]], [0, 0, 1], pc, 9); }
    }
    // ---- the front: the long wall with the nearest road before it
    let front = null, bd = 1e9; for (const w of walls) { if (w[0] < 4 || w[7]) continue; const F = K.F(w[1], w[2], base), d = nearRoad(...K.pt(F, F.l / 2, 4), 7, 1); if (!d || d.k > 32 || hitWalls(...K.pt(F, F.l / 2, 1.6), 1.2)) continue; const v = d.k - Math.min(6, w[0] * .4); if (v < bd) { bd = v; front = [F, w]; } }
    if (!front) continue; const [F, w] = front, bays = w[5], bw = w[6], wall = C[RENDER[Math.floor(r(3) * 5)]], white = C['#efece4'], iron = C['#2a2c30'], grey = C['#cfccc4'];
    // rain pipes at the ends of the front
    if (!W.phone) for (const s of [.16, F.l - .24]) { if (r(s > 1 ? 5 : 4) < .45) continue; const t = top - base - (pitched ? .28 : .05); K.box(F, s, s + .08, G(...K.pt(F, s, .1)) + .1, t, .02, .1, grey, 15, 'tb'); }
    // ---- the door, between two windows, or in the middle bay of a block of flats
    let ds = F.l / 2, dw = .5; const flats = kind > 0; if (!flats && bays > 1) ds = Math.max(1, Math.min(bays - 1, Math.round(bays * (.3 + r(6) * .4)))) * bw; else if (flats) ds = (Math.floor(bays / 2) + .5) * bw;
    const dg = Math.max(G(...K.pt(F, ds - .6, .8)), G(...K.pt(F, ds + .6, .8)), G(...K.pt(F, ds, .1))), up = .16 + (r(7) < .5 ? .16 : 0), y = dg + up, tall = Math.min(2.15, fh - .35 - Math.max(0, y)), noDoor = shop || tall < 1.9 || hitWalls(...K.pt(F, ds, 1.5), 1); if (!noDoor) {
      const q = K.pt(F, ds, 0), cap = y + 2.75 < top - base && r(11) < .85; W.yards.doors++; W.doors.push([q[0], q[1], base + y, Math.atan2(F.nx, F.nz), flats ? 2 : r(10) < .5 ? 0 : 1, DOORS[Math.floor(r(9) * 7)], cap, tall / 2.15, flats ? Math.min(1.25, bw * .42) / 1.25 : 1]);
      if (!flats) for (const k of [-1, 1]) { const g = K.pt(F, ds + k * 1.5, .75); if (r(13 + k) < .35 && ds + k * 1.5 > .3 && ds + k * 1.5 < F.l - .3 && !blocked(...g)) W.trees.push([Math.round(g[0] * 10), Math.round(g[1] * 10), r(16) < .5 ? 11 : 10, 1]); }
    }
    // ---- the garden: as deep as there is room for
    if (W.phone || kind > 1 || shop || r(20) < .12) continue;
    let d = 0; const max = kind ? 5 : 3.2 + r(21) * 4.2; for (let o = .8; o <= max + .4; o += .4) { let bad = false; for (let s = 0; s <= F.l + .01 && !bad; s += Math.min(2.5, F.l / 4)) { const q = K.pt(F, s, o); if (blocked(q[0], q[1]) || hitWalls(q[0], q[1], .5) && o > .9) bad = true; } if (bad) break; d = o; } d -= .4; if (d < 2.2) continue;
    // how far it reaches past the house on both sides
    const reach = k => { let e = 0; const want = r(22 + k) < .4 ? 0 : 1.2 + r(24 + k) * 3; for (let x = .8; x <= want + .5; x += .5) { let bad = false; for (let o = -1.6; o <= d + .3 && !bad; o += 1) { const s = k ? F.l + x : -x, q = K.pt(F, s, o); if (blocked(q[0], q[1]) || hitWalls(q[0], q[1], .6) && x > .9) bad = true; } if (bad) break; e = x; } return e < 1.4 ? 0 : e - .5; };
    const e0 = reach(0), e1 = reach(1), s0 = -e0, s1 = F.l + e1, ty = r(30) < .32 ? 0 : r(30) < .67 ? 1 : r(30) < .88 ? 2 : 3, gs = Math.max(s0 + 1.2, Math.min(s1 - 1.2, noDoor ? F.l * .5 : ds)), gw = kind ? 1 : .6;   // ty: rendered wall, wall with a railing, natural stone, hedge
    W.yards.gardens++; const HT = [.95, .5, .8, .35][ty] + (ty === 1 ? 0 : r(31) * .2), ck = ty === 2 ? STONE : WALL, cc = ty === 2 ? C['#cdb389'] : r(32) < .5 ? wc : wall;
    const run = (a, b) => {                                              // one straight piece of the garden wall, stepped with the ground
      const E = K.F(a, b, base), rise = Math.abs(G(...a) - G(...b)) + Math.abs(G(...a) + G(...b) - 2 * G(...K.pt(E, E.l / 2, 0))), c = Math.max(1, Math.round(E.l / (rise > .15 ? 2.6 : 6.5))); if (E.l < .25) return; hashWall(a, b); const t = .1;
      for (let k = 0; k < c; k++) { const u = E.l * k / c, v = E.l * (k + 1) / c, g0 = G(...K.pt(E, u, 0)), g1 = G(...K.pt(E, v, 0)), lo = Math.min(g0, g1) - .35, y1 = Math.max(g0, g1) + HT; K.box(E, u, v, lo, y1, -t, t, cc, ck, ty < 3 ? '+tbs' : '+bs'); if (!k || Math.abs(g1 - g0) > .04) K.side(E, u, lo, y1, -t, t, cc, ck, -1); if (k === c - 1 || Math.abs(g1 - g0) > .04) K.side(E, v, lo, y1, -t, t, cc, ck, 1);
        if (ty < 3) K.box(E, u, v, y1, y1 + .06, -t - .04, t + .04, white, 15, '+bs');
        if (ty === 1) { K.front(E, u, v, y1 + .02, y1 + 1.0, 0, iron, IRON, undefined, u, y1); K.box(E, u, u + .06, y1, y1 + 1.03, -.03, .03, iron, 15, '+tbs'); }
        if (ty === 3) K.box(E, u, v, y1 - .1, y1 + .85 + rnd(bi + k, 33) * .12, -.3, .3, C['#3c5229'], H2, '+b'); }
    };
    const P = (s, o) => K.pt(F, s, o), back = -1.5; run(P(s0, d), P(gs - gw, d)); run(P(gs + gw, d), P(s1, d)); if (e0) { run(P(s0, back), P(s0, d)); run(P(0, back), P(s0, back)); } else run(P(s0, 0), P(s0, d)); if (e1) { run(P(s1, d), P(s1, back)); run(P(s1, back), P(F.l, back)); } else run(P(s1, d), P(s1, 0));
    // gate: two posts and a railing
    const gg = Math.max(G(...P(gs - gw, d)), G(...P(gs + gw, d))); for (const s of [gs - gw - .3, gs + gw]) { K.box(F, s, s + .3, gg - .6, gg + 1.25, d - .15, d + .15, cc, ck, '+tb'); K.box(F, s - .04, s + .34, gg + 1.25, gg + 1.33, d - .19, d + .19, white, 15, '+'); } K.front(F, gs - gw, gs + gw, gg + .06, gg + 1.05, d, iron, IRON, undefined, gs - gw, gg + .05); hashWall(P(gs - gw, d), P(gs + gw, d)); W.yards.gates.push([...P(gs, d + 1), bi]);
    // the way to the door, or a yard that is paved all over
    const all = r(34) < .4, a0 = all ? s0 : gs - gw, a1 = all ? s1 : gs + gw, c = Math.max(1, Math.round(d / 1.6)), m = Math.max(1, Math.round((a1 - a0) / 3)); for (let i = 0; i < m; i++) for (let k = 0; k < c; k++) { const u = a0 + (a1 - a0) * i / m, v = a0 + (a1 - a0) * (i + 1) / m, o0 = d * k / c, o1 = d * (k + 1) / c, g = (s, o) => G(...P(s, o)) + .06; K.q(F, [[u, g(u, o0), o0], [u, g(u, o1), o1], [v, g(v, o1), o1], [v, g(v, o0), o0]], [0, 1, 0], pc, SLAB, [[u, o0], [u, o1], [v, o1], [v, o0]]); }
    for (let s = a0 - .3; s <= a1 + .3; s += .7) for (let o = 0; o <= d; o += .7) { const q = P(s, o); W.kept.add(Math.floor(q[0]) * 100003 + Math.floor(q[1])); }
  }
  W.yards.ms = [T1 - T0, performance.now() - T1];
}

// ---------- front doors: x along the wall, y up from the threshold, z out from the wall
export function buildDoors(scene) {
  const b = (x0, x1, y0, y1, z0, z1, c) => [new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), c, at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)], w = '#e9e4d8', st = '#cbc2b1', V = () => new THREE.MeshLambertMaterial({ vertexColors: true });
  const frame = (f, h, d) => [b(-f, -f + .13, -.5, h + .14, -.02, d, w), b(f - .13, f, -.5, h + .14, -.02, d, w), b(-f + .13, f - .13, h, h + .14, -.02, d, w)];
  const steps = f => [b(-f - .15, f + .15, -.6, 0, -.02, .55, st), b(-f - .45, f + .45, -.8, -.16, -.02, .87, st), b(-f - .75, f + .75, -1, -.32, -.02, 1.19, st)];
  const lamp = b(.76, .86, 1.72, 1.92, 0, .1, '#f6ebcb'), knob = b(.35, .38, .92, 1.1, .05, .1, '#c2ab72'), hall = '#262b30';
  const trim = [[...frame(.62, 2.15, .13), ...steps(.62), lamp, knob], [...frame(.62, 2.15, .13), ...steps(.62), lamp, knob, b(-.36, -.07, 1.12, 2.0, .02, .044, hall), b(.07, .36, 1.12, 2.0, .02, .044, hall)], [...frame(1.25, 2.3, .16), ...steps(1.25), b(-1.12, 1.12, 0, 2.3, 0, .03, hall), b(-.03, .03, 0, 2.3, .02, .07, '#d5d2ca'), b(-1.12, 1.12, 2.02, 2.08, .02, .07, '#d5d2ca'), b(-1.12, 1.12, 0, .09, .02, .07, '#d5d2ca'), b(-.2, -.17, .85, 1.35, .05, .11, '#c9c9c6'), b(.17, .2, .85, 1.35, .05, .11, '#c9c9c6'), b(.72, 1.02, 1.2, 1.55, .02, .06, '#b9b9b4')]];
  const leaf = [0, 1].map(k => { const L = [b(-.49, .49, 0, 2.15, -.01, .025, '#b4b4b4')], P = '#ffffff'; for (const [x, y] of [[-.43, -.03], [.03, .43]]) { L.push(b(x, y, .12, .95, .02, .05, P)); if (k) for (const q of [[x, y, 1.06, 1.12], [x, y, 2, 2.06], [x, x + .06, 1.12, 2], [y - .06, y, 1.12, 2]]) L.push(b(q[0], q[1], q[2], q[3], .02, .05, P)); else L.push(b(x, y, 1.07, 2.04, .02, .05, P)); } return L; });
  const roof = [[b(-.95, .95, 2.42, 2.54, -.02, 1.05, w), b(-.85, -.79, 2.1, 2.42, -.02, .06, '#54585c'), b(.79, .85, 2.1, 2.42, -.02, .06, '#54585c')], [b(-1.6, 1.6, 2.58, 2.76, -.02, 1.5, w), b(-1.5, -1.36, -1, 2.58, 1.25, 1.39, w), b(1.36, 1.5, -1, 2.58, 1.25, 1.39, w)]];
  const put = (d, q) => { d.position.set(q[0], q[2], q[1]); d.rotation.set(0, q[3], 0); d.scale.set(q[8], q[7], 1); }, add = (g, L, tint) => { if (!L.length) return; const n = new Near(scene, merge(g), V(), L, W.phone ? 130 : 240, W.phone ? 160 : 320, put, tint); n.full = true; W.near.push(n); };
  for (const k of [0, 1, 2]) { const L = W.doors.filter(q => q[4] === k); add(trim[k], L); if (k < 2) add(leaf[k], L, q => q[5]); } for (const k of [0, 1]) add(roof[k], W.doors.filter(q => q[6] && (q[4] === 2) === !!k));
}
