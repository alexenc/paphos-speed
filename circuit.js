// The race track: its ground, asphalt, kerbs and buildings, the lap timing in three sectors, and the scoreboard with everybody's best laps.
import * as THREE from './three.js';
import { W, Buf, ring, groundH, hashWall, offRoad, hitWalls } from './world.js';
import { merge, at } from './cars.js';
import { buildEntrance, ARCH } from './entrance.js';
import { NAME, WIDTH, SECTORS, LANES, ACCESS } from './achna.js';
import { C, HALF, OUT, trace, locate, near } from './track.js';
import { recorder } from './telemetry.js';
import { newState } from './physics.js';
import { compact } from './cells.js';

const RUNUP = 140, BEND = 45, TRACE = 20, TRAIL = .2;                      // RUNUP: metres before the line where a restarted lap begins, on the straight before the last bend. BEND: about the radius of that bend
// TRACE: metres between two noted times of a lap. TRAIL: seconds between two noted places, for the event (event.js)
const hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lapTime = t => { const k = Math.round(t * 1000); return `${Math.floor(k / 60000)}:${String(Math.floor(k / 1000) % 60).padStart(2, '0')}.${String(k % 1000).padStart(3, '0')}`; };
const sec = t => t.toFixed(3), gap = d => `${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(3)}`;
export { C, locate, near };

const spot = (p, o) => [p.x - p.tz * o, p.z + p.tx * o];                      // o metres to the right

// ---------- before the ground is drawn: the track as a street that nobody else uses, and the way in
export function prepareCircuit() {
  trace(); const S = C.S;
  // nobody is sent over the track: it has a node of its own and no neighbours
  const node = (x, z) => { W.nodes.push(Math.round(x * 10), Math.round(z * 10)); W.adj.push([]); return W.nodes.length / 2 - 1; };
  const edge = (a, b, p, w, more) => { const cum = [0]; for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const e = { i: W.edges.length, a, b, c: 7, w, ow: 0, n: W.names.indexOf(NAME), p, cum, len: cum[cum.length - 1], ...more }; W.edges.push(e); for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], q = [ax, az, bx, bz, e, i]; for (let X = Math.floor((Math.min(ax, bx) - 8) / 40); X <= Math.floor((Math.max(ax, bx) + 8) / 40); X++) for (let Z = Math.floor((Math.min(az, bz) - 8) / 40); Z <= Math.floor((Math.max(az, bz) + 8) / 40); Z++) { const k = X * 100003 + Z; (W.roadHash.get(k) || W.roadHash.set(k, []).get(k)).push(q); } } return e; };
  if (!W.names.includes(NAME)) W.names.push(NAME); const g = node(S[0].x, S[0].z); edge(g, g, [...S.filter((_, i) => i % 2 === 0), S[0]].map(p => [p.x, p.z]), WIDTH, { track: 1 });
  // the road there: the harbour lanes from the small roundabout get the width they have room for and fresh asphalt, then a new road runs along the coast to the track
  const at0 = ([x, z]) => { let b = 0, d = 1e9; for (let i = 0; i < W.nodes.length / 2; i++) { const q = hyp(W.nodes[i * 2] / 10 - x, W.nodes[i * 2 + 1] / 10 - z); if (q < d) { d = q; b = i; } } return b; }, L = LANES.map(at0); C.way = [];
  for (let i = 1; i < L.length; i++) { const l = W.adj[L[i - 1]].find(q => q.to === L[i]); if (!l) continue; l.e.w = Math.max(l.e.w, 4.7); l.e.drive = 1; C.way.push(...(l.d > 0 ? l.e.p : l.e.p.slice().reverse())); }
  let P = [LANES[LANES.length - 1], ...ACCESS]; for (let k = 0; k < 3; k++) P = P.flatMap((p, i) => i === P.length - 1 ? [p] : i === 0 ? [p, [p[0] * .25 + P[1][0] * .75, p[1] * .25 + P[1][1] * .75]] : [[p[0] * .75 + P[i + 1][0] * .25, p[1] * .75 + P[i + 1][1] * .25], [p[0] * .25 + P[i + 1][0] * .75, p[1] * .25 + P[i + 1][1] * .75]]);
  { const from = L[L.length - 1], to = node(...P[P.length - 1]), e = edge(from, to, P, 6.4, { drive: 1 }); W.adj[from].push({ e, to, d: 1 }); W.adj[to].push({ e, to: from, d: -1 }); C.road = e; C.door = P[P.length - 4]; }
  // the arch stands where the road enters the circuit, 24 m before the track
  { let d = 24, i = P.length - 1; for (; i > 1; i--) { const l = hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (d <= l) break; d -= l; } const [a, b] = [P[i - 1], P[i]], l = hyp(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l; C.arch = { x: b[0] - tx * d, z: b[1] - tz * d, tx, tz }; } const byArch = (x, z, m = 0) => hyp(x - C.arch.x, z - C.arch.z) < ARCH.IN + ARCH.R * 2 + 1.5 + m;
  const roadD = (x, z) => { let d = 1e18; const p = C.road.p; for (let i = 1; i < p.length; i++) { const a = p[i - 1], ax = a[0], az = a[1], dx = p[i][0] - ax, dz = p[i][1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), u = x - ax - dx * t, v = z - az - dz * t, q = u * u + v * v; if (q < d) d = q; } return Math.sqrt(d); };
  // what is left of a line across this land when it stops m metres before the track
  const beyond = (p, m, r = 0) => { const parts = []; let run = null, hit = false; for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], n = Math.max(1, Math.ceil(hyp(bx - ax, bz - az) / 2)); for (let k = i > 1 ? 1 : 0; k <= n; k++) { const q = [ax + (bx - ax) * k / n, az + (bz - az) * k / n]; if (near(...q, 20) && locate(...q).d < HALF + m || r && (roadD(...q) < r || byArch(...q))) { hit = true; run = null; } else { if (!run) parts.push(run = []); run.push(q); } } } return hit ? parts.filter(p => p.length > 1) : null; };
  // footpaths and gravel lanes that crossed it (e.parts is drawn instead); nobody walks or drives there any more
  const shut = new Set(); for (const e of W.edges) if (e.c >= 8 && near(...e.p[0], 1500)) { const q = beyond(e.p, 7); if (q) shut.add(e); const v = beyond(e.p, 7, 4); if (v) e.parts = v; }
  // walls, fences and hedges, and small things along the paths
  const pack = (k, p) => { const o = [k]; let x = 0, z = 0; for (const [a, b] of p) { const X = Math.round(a * 10), Z = Math.round(b * 10); o.push(X - x, Z - z); x = X; z = Z; } return o; };
  W.street[3] = W.street[3].flatMap(w => { const p = ring(w.slice(1)); if (!near(...p[0], 300)) return [w]; const q = beyond(p, 5, 4.6); return q ? q.map(r => pack(w[0], r)) : [w]; });
  const away = q => { const x = q[0] / 10, z = q[1] / 10; return (!near(x, z, 30) || locate(x, z).d > HALF + 6) && roadD(x, z) > 4.6 && !byArch(x, z); }; for (const k in W.street[2]) if (Array.isArray(W.street[2][k])) W.street[2][k] = W.street[2][k].filter(away);
  W.adj.forEach((L, i) => { if (L.some(q => shut.has(q.e))) W.adj[i] = L.filter(q => !shut.has(q.e)); });
  const deg = new Uint8Array(W.nodes.length / 2); deg.set(W.deg); W.deg = deg;
  // no tree within 11 m of the edge, and none where the pits, the stand and the tower come (world.js asks this too, for what it sows itself)
  W.raceway = (x, z) => { if (roadD(x, z) < 6 || byArch(x, z, 3)) return true; if (!near(x, z, 40)) return false; const q = locate(x, z); return q.d < HALF + (q.s > C.len - 80 || q.s < 50 ? 22 : 11); };
  const clear = q => !W.raceway(q[0] / 10, q[1] / 10); W.trees = W.trees.filter(clear); W.parked = W.parked.filter(clear);
}

// ---------- what stands on and around it
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { g: c.getContext('2d', { willReadFrequently: true }), t }; };
const FONT = '"Saira Condensed", Saira, Arial Narrow, Arial';
export function buildCircuit(scene) {
  const S = C.S, N = S.length, box = (w, h, d) => new THREE.BoxGeometry(w, h, d), paint = (o, col) => { const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -o, polygonOffsetUnits: -o * 8 }); return m; };
  // white lines along both edges, and red and white kerbs where it bends
  const lines = new Buf(), kerbs = new Buf(), white = [.82, .82, .8], red = [.62, .045, .04], strip = (b, i, o0, o1, up0, up1, c) => { const p = S[i], q = S[(i + 1) % N], v = (r, o, up) => { const [x, z] = spot(r, o); return b.v(x, groundH(x, z) + up, z, 0, 1, 0, c); }; b.quad(v(p, o0, up0), v(p, o1, up1), v(q, o1, up1), v(q, o0, up0)); };
  const bent = S.map((p, i) => { let m = 0; for (let j = -5; j <= 5; j++) m = Math.max(m, Math.abs(S[(i + j + N) % N].k)); return m > 1 / 75; });
  for (let i = 0; i < N; i++) for (const s of [-1, 1]) { const a = s * (HALF - .22), b = s * (HALF - .06); strip(lines, i, Math.min(a, b), Math.max(a, b), .222, .222, white); if (bent[i]) { const c = Math.floor(i / 1) % 2 ? white : red, e0 = s * (HALF - .05), e1 = s * (HALF + 1); s > 0 ? strip(kerbs, i, e0, e1, .2, .245, c) : strip(kerbs, i, e1, e0, .245, .2, c); } }
  // the road to the track: a line along both edges
  { const p = C.road.p, w = 3.2, D = p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }); for (let i = 2; i < p.length; i++) for (const s of [-1, 1]) { const v = (k, o) => { const x = p[k][0] - D[k][1] * o, z = p[k][1] + D[k][0] * o; return lines.v(x, groundH(x, z) + .225, z, 0, 1, 0, white); }, a = Math.min(s * (w - .28), s * (w - .16)), b = Math.max(s * (w - .28), s * (w - .16)), n = Math.max(1, Math.ceil(hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) / 6)), u = (t, o) => { const X = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, Z = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t, dx = D[i - 1][0] + (D[i][0] - D[i - 1][0]) * t, dz = D[i - 1][1] + (D[i][1] - D[i - 1][1]) * t, x = X - dz * o, z = Z + dx * o; if (locate(x, z).d < HALF) return null; return [x, groundH(x, z) + .225, z]; }; for (let k = 0; k < n; k++) { const q = [u(k / n, a), u(k / n, b), u((k + 1) / n, b), u((k + 1) / n, a)]; if (q.every(Boolean)) lines.quad(...q.map(r => lines.v(...r, 0, 1, 0, white))); } } }
  // the start line in black and white squares, the grid, and a line where each sector begins
  const patch = (s0, s1, o0, o1, c) => { const f = s => { const i = Math.floor(s / C.step), u = s / C.step - i, p = C.at(i + N), q = C.at(i + 1 + N); return { x: p.x + (q.x - p.x) * u, z: p.z + (q.z - p.z) * u, tx: p.tx, tz: p.tz }; }, v = (s, o) => { const [x, z] = spot(f(s), o); return lines.v(x, groundH(x, z) + .226, z, 0, 1, 0, c); }; lines.quad(v(s0, o0), v(s0, o1), v(s1, o1), v(s1, o0)); }, dark = [.02, .02, .022];
  const SQ = (WIDTH - .6) / 16; for (let r = 0; r < 3; r++) for (let i = 0; i < 16; i++) patch(-.9 + r * .6, -.3 + r * .6, -HALF + .3 + i * SQ, -HALF + .3 + (i + 1) * SQ, (i + r) % 2 ? dark : white);
  for (let i = 0; i < 8; i++) { const s = -8 - i * 8, o = i % 2 ? 2.6 : -2.6; patch(s, s + .2, o - 1.3, o + 1.3, white); for (const e of [-1.3, 1.15]) patch(s - 1.4, s, o + e, o + e + .15, white); }
  for (const g of C.gates.slice(1)) patch(g.s, g.s + .3, -HALF + .3, HALF - .3, [.75, .56, .04]);
  for (const [b, o] of [[lines, 5], [kerbs, 4]]) { const m = b.mesh(paint(o)); m.receiveShadow = true; m.renderOrder = 4; scene.add(m); }

  const solid = [], lit = [], put = (L, x, z, ry, y = 0) => { const F = new THREE.Matrix4().makeRotationY(ry).setPosition(x, groundH(x, z) + y, z); return (g, c, m) => L.push([g, c, F.clone().multiply(m)]); }, free = (x, z, m) => locate(x, z).d > HALF + m && offRoad(x, z) > .6 && !hitWalls(x, z, .8);
  const block = (x, z, ry, w, d) => { const c = Math.cos(ry), s = Math.sin(ry), P = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]); P.forEach((p, i) => hashWall(p, P[(i + 1) % 4])); };
  // tyre walls outside the tight bends, broken off wherever another part of the track comes close
  const tyre = new THREE.CylinderGeometry(.42, .42, 1.05, 9), cap = new THREE.CylinderGeometry(.425, .425, .34, 9); let last = null, count = 0;
  for (let i = 0; i < N; i++) { const p = S[i]; let k = 0; for (let j = -4; j <= 9; j++) { const q = S[(i - j + N) % N].k; if (Math.abs(q) > Math.abs(k)) k = q; } if (Math.abs(k) < 1 / 48) { last = null; continue; } const [x, z] = spot(p, -Math.sign(k) * (HALF + 10)); if (!free(x, z, 8.5)) { last = null; continue; } const gone = last ? hyp(x - last[0], z - last[1]) : 9; if (gone < .84) continue; const m = gone < 6 ? Math.round(gone / .88) || 1 : 1; for (let j = 1; j <= m; j++) { const u = gone < 6 ? j / m : 1, y = put(solid, last ? last[0] + (x - last[0]) * u : x, last ? last[1] + (z - last[1]) * u : z, 0); y(tyre, '#17181b', at(0, .5, 0)); y(cap, count++ % 6 < 3 ? '#c8221c' : '#e8e6df', at(0, .68, 0)); } if (gone < 6) hashWall(last, [x, z]); last = [x, z]; }
  // the gantry over the start line
  const g0 = S[0], th = Math.atan2(-g0.tx, -g0.tz), G = put(solid, g0.x, g0.z, th), w = HALF + 2.2; for (const s of [-1, 1]) { G(new THREE.CylinderGeometry(.17, .2, 8.4, 10), '#8b929a', at(s * w, 3.2, 0)); G(new THREE.CylinderGeometry(.17, .2, 8.4, 10), '#8b929a', at(s * w, 3.2, 1.1)); const [x, z] = spot(g0, s * w); block(x, z, th, .7, 1.6); } G(box(w * 2 + .8, 1.6, 1.1), '#1b2230', at(0, 6.6, .55)); for (let i = 0; i < 5; i++) G(box(.7, .5, .12), '#0c0e12', at(-2 + i, 5.5, 1.15));
  const banner = (text, sub, W0, H0, bg, fg) => { const { g, t } = canvas(1024, Math.round(1024 * H0 / W0)), h = g.canvas.height; g.fillStyle = bg; g.fillRect(0, 0, 1024, h); for (let i = 0; i < 6; i++) for (let r = 0; r < 4; r++) { g.fillStyle = (i + r) % 2 ? '#f3f2ec' : '#101318'; const u = h / 4; g.fillRect(i * u, r * u, u, u); g.fillRect(1024 - (i + 1) * u, r * u, u, u); } g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${h * .62}px ${FONT}`; g.fillText(text, 512, h * .54, 700); t.needsUpdate = true; return new THREE.Mesh(new THREE.PlaneGeometry(W0, H0), new THREE.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .3 })); };
  const F0 = new THREE.Matrix4().makeRotationY(th).setPosition(g0.x, groundH(g0.x, g0.z), g0.z); for (const [z, ry] of [[1.12, 0], [-.02, Math.PI]]) { const m = banner('ACHNA SPEEDWAY', '', w * 2 + .6, 1.4, '#c4161c', '#fff'); m.applyMatrix4(F0.clone().multiply(at(0, 6.6, z, 0, ry))); scene.add(m); }
  buildEntrance(scene, C, (x, z, ry) => put(solid, x, z, ry));
  // posts with the number of the sector that starts there
  for (const [i, g] of C.gates.slice(1).entries()) for (const s of [-1, 1]) { const [x, z] = spot(g, s * (HALF + 2.4)), ry = Math.atan2(-g.tx, -g.tz); if (!free(x, z, 1.8)) continue; const y = put(solid, x, z, ry); y(new THREE.CylinderGeometry(.06, .06, 2.4, 8), '#8b929a', at(0, 1.1, 0)); const { g: q, t } = canvas(128, 128); q.fillStyle = '#ffc91f'; q.fillRect(0, 0, 128, 128); q.fillStyle = '#12151b'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = `800 92px ${FONT}`; q.fillText(`S${i + 2}`, 64, 70); const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .25 })); m.applyMatrix4(new THREE.Matrix4().makeRotationY(ry).setPosition(x, groundH(x, z) + 2.3, z).multiply(at(0, 0, .08))); scene.add(m); hashWall([x - .1, z], [x + .1, z]); }
  // the timing tower, the pit building and the stand beside the start straight: each on the side and at the distance where it fits
  const fit = (s0, len, deep, gaps = [7, 9, 12, 16], ends = 1.5) => { for (const m of gaps) for (const side of [1, -1]) for (const ds of [0, -12, 12, -24, 24, -40]) { const p = C.at(Math.round((s0 + ds) / C.step) + N), o = side * (HALF + m + deep / 2), [x, z] = spot(p, o), rx = p.tx, rz = p.tz, nx = -p.tz * side, nz = p.tx * side; let ok = true; for (let a = -len / 2 - ends; a <= len / 2 + ends && ok; a += 2) for (let b = -deep / 2; b <= deep / 2 && ok; b += 2) if (!free(x + rx * a + nx * b, z + rz * a + nz * b, m - 1.2) || taken.some(q => hyp(q[0] - x - rx * a - nx * b, q[1] - z - rz * a - nz * b) < q[2])) ok = false; if (ok) { taken.push([x, z, len / 2 + 2]); return { x, z, ry: Math.atan2(-nx, -nz), side }; } } return null; }, taken = [];   // ry: the front looks at the track
  const pit = fit(-34, 46, 9), stand = fit(-20, 30, 8), tower = fit(26, 6.4, 2, [5, 7, 9]); if (tower) tower.ry += tower.side * .7; C.places = { pit, stand, tower };
  if (pit) { const y = put(solid, pit.x, pit.z, pit.ry); block(pit.x, pit.z, pit.ry, 46, 9); y(box(46, 5, 8.6), '#e9e7e1', at(0, 2.4, 0)); y(box(47.4, .35, 11), '#c4161c', at(0, 5.05, .9)); y(box(47.4, .12, .12), '#8b929a', at(0, 6.2, 6.2)); for (let i = 0; i < 25; i++) y(box(.07, 1.1, .07), '#8b929a', at(-23.6 + i * 1.967, 5.7, 6.2)); for (let i = 0; i < 9; i++) { const x = -20 + i * 5; y(box(4.1, 3.4, .12), i % 3 === 1 ? '#14171d' : '#59616c', at(x, 1.7, 4.33)); if (i % 3 !== 1) for (let j = 1; j < 6; j++) y(box(4.1, .05, .05), '#3d434c', at(x, j * .56, 4.41)); y(box(.7, .7, .06), '#1b2230', at(x, 4.1, 4.34)); } y(box(12, 2.8, 5), '#cfd6dc', at(8, 6.6, -1.4)); y(box(11.4, 1.5, .1), '#22394c', at(8, 6.9, 1.13)); y(box(12.8, .25, 6), '#c4161c', at(8, 8.1, -1.2)); y(box(46, .12, 9), '#9b9994', at(0, .03, 8.8)); }
  if (stand) { const y = put(solid, stand.x, stand.z, stand.ry), seat = ['#c4161c', '#e8e6df', '#2350a8']; block(stand.x, stand.z, stand.ry, 30, 8); for (let r = 0; r < 6; r++) { y(box(30, .5 + r * .5, 1.25), '#a9a69e', at(0, .25 + r * .25, 3.3 - r * 1.25)); for (let i = 0; i < 36; i++) if (Math.abs(i - 17.5) > 1) y(box(.52, .4, .1), seat[Math.floor(i / 6) % 3], at(-14.6 + i * .834, .85 + r * .5, 2.95 - r * 1.25)); } for (const x of [-14.5, -5, 5, 14.5]) y(box(.2, 7, .2), '#7b828b', at(x, 3.5, -4)); y(box(31, .16, 8.6), '#e8e6df', at(0, 7, -.2, .07)); }
  if (tower) { const y = put(solid, tower.x, tower.z, tower.ry); block(tower.x, tower.z, tower.ry, 6.4, 1); for (const x of [-2.7, 2.7]) y(box(.28, 8.6, .28), '#5c636c', at(x, 4, -.3)); y(box(6.5, 5.1, .4), '#12151b', at(0, 6, 0)); const { g, t } = canvas(640, 480); C.led = { g, t }; const m = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 4.65), new THREE.MeshBasicMaterial({ map: t })); m.applyMatrix4(new THREE.Matrix4().makeRotationY(tower.ry).setPosition(tower.x, groundH(tower.x, tower.z) + 6, tower.z).multiply(at(0, 0, .23))); scene.add(m); }
  // floodlights: masts around the outside, with real light on the ground at night
  for (let i = 0; i < 26; i++) { const p = C.at(Math.round(N * (i + .25) / 26)); for (const s of [1, -1]) { const [x, z] = spot(p, s * (HALF + 4.2)); if (!free(x, z, 3.6)) continue; const ry = Math.atan2(p.x - x, p.z - z), y = put(solid, x, z, ry); y(new THREE.CylinderGeometry(.09, .15, 11, 8), '#8b929a', at(0, 5, 0)); y(box(1.9, .5, .25), '#3d434c', at(0, 10.4, .15)); for (const k of [-.6, 0, .6]) y(box(.5, .36, .06), '#fbf6e2', at(k, 10.4, .3)); hashWall([x - .15, z], [x + .15, z]); (W.lamps2 ||= []).push([x + (p.x - x) * .45, z + (p.z - z) * .45, 0]); break; } }
  const m = new THREE.Mesh(merge(solid), new THREE.MeshLambertMaterial({ vertexColors: true })); m.castShadow = m.receiveShadow = true; if (W.phone) compact(m); scene.add(m); C.built = m;
}

// ---------- timing
// G: scene, me(), inp (what the driver does), save, store, toast, beep, multi(), names(kind), hidden()
export function makeCircuit(G) {
  const rec = G.save.circuit ||= {}; rec.own ||= {}; rec.pals ||= {}; rec.sec ||= [0, 0, 0]; rec.laps ||= 0;   // own: your best lap with each car; pals: the best lap of each friend you have driven with; sec: your best sectors
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }, valid = t => typeof t === 'number' && isFinite(t) && t > 20 && t < 1800;
  const panel = el('div'), head = el('header'), lapN = el('b'), flag = el('span'), clock = el('strong'), delta = el('em'), cells = [1, 2, 3].map(i => { const d = el('div'), b = el('b', '', '–'); d.append(el('small', '', `S${i}`), b); d.val = b; return d; }), row = el('div', 'secs'), facts = el('dl'), board = el('ol'); panel.id = 'lap'; panel.hidden = true; head.append(lapN, flag); row.append(...cells); const fact = n => { const d = el('dd', '', '–'); facts.append(el('dt', '', n), d); return d; }, fLast = fact('Last'), fBest = fact('Your best'), fRec = fact('Record'), fEv = fact('Event'); panel.append(head, clock, delta, row, facts, board); document.getElementById('toast').before(panel);
  let L = null, lost = false, prev = [], pi, px, pz, lastLap = null, show = 0, uiT = 0, pals = 0, marks = [], drawn = '', n = 0, back = null, freeze = 0, seen = new Map(), armed = false;     // armed: restarted, and the line isn't crossed yet

  // everybody's best lap, fastest first: your own with each car, and one for each friend
  const entries = () => [...Object.entries(rec.own).map(([k, r]) => ({ me: true, n: 'You', k, t: r.t, s: r.s })), ...Object.entries(rec.pals).map(([n, r]) => ({ n, k: r.k, t: r.t, s: r.s }))].sort((a, b) => a.t - b.t);
  const best = () => entries()[0], mine = () => entries().find(e => e.me), topSec = i => Math.min(...[rec.sec[i], ...Object.values(rec.pals).map(r => r.s[i])].filter(v => v > 0));
  const start = t => { n++; armed = false; L = { n, t, i: 0, split: [], from: 0, dirty: false, tr: [0], way: [], rec: recorder() }; marks = []; G.started?.(); };
  const off = () => { L = null; n = 0; marks = []; lastLap = null; };
  function split(i, t) {                                                    // violet: faster than anybody; green: your own best; yellow: slower
    const v = t - L.from; L.from = t; L.split[i] = v; const top = topSec(i), own = rec.sec[i]; marks[i] = L.dirty ? 'bad' : !(v > top) ? 'top' : !own || v < own ? 'own' : 'slow'; if (!L.dirty && (!own || v < own)) rec.sec[i] = v; G.beep(marks[i] === 'top' ? 1240 : 940, .1);
  }
  function finish(t) {
    split(2, t); const kind = G.me().kind, lap = { t, s: L.split.slice(), k: kind, dirty: L.dirty, m: marks.slice(), d: L.tr, way: L.way, rec: L.rec.list }; lastLap = lap; rec.laps++; freeze = 4; const old = rec.own[kind], rcd = best(), was = mine(); lap.gap = old ? t - old.t : null;
    if (!lap.dirty && valid(t)) { if (!old || t < old.t) rec.own[kind] = { t: +t.toFixed(3), s: lap.s.map(v => +v.toFixed(3)), d: L.tr.map(v => +v.toFixed(2)) }; const top = !rcd || t < rcd.t; lap.news = top ? 'Track record' : !was || t < was.t ? 'Your best lap' : !old || t < old.t ? `Best lap with the ${G.names(kind)}` : ''; if (lap.news) { G.toast(`${lap.news}: ${lapTime(t)}`, 4); G.beep(top ? 1480 : 1180, .5); } }
    else G.toast(`${lapTime(t)}, not counted: you left the track`, 3.5); G.store(); led(); G.lapped?.(lap);
  }
  function hearFriends() {                                                  // the others send their best lap along with their car; it stays on your board after they leave
    const M = G.multi(); if (!M?.on) { pals = 0; return; } pals = M.remotes.size; for (const p of M.remotes.values()) { const q = p.lap; if (!q || !p.name) continue; const old = rec.pals[p.name], top = best(); if (old && old.t <= q.t) { seen.set(p.id, 1); continue; } rec.pals[p.name] = { t: q.t, s: q.s, k: q.k }; const L = Object.entries(rec.pals).sort((a, b) => a[1].t - b[1].t); if (L.length > 20) delete rec.pals[L[20][0]]; G.store(); led(); if (seen.has(p.id) || q.n > 0) { if (!top || q.t < top.t) { G.toast(`${p.name} takes the track record: ${lapTime(q.t)}`, 4); G.beep(700, .3); } } seen.set(p.id, 1); }
  }
  function led() {                                                          // the lit board on the tower
    const q = C.led; if (!q) return; const { g, t } = q, E = entries().slice(0, 7); g.fillStyle = '#07090c'; g.fillRect(0, 0, 640, 480); g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#ffb52e'; g.font = `800 50px ${FONT}`; g.fillText('BEST LAPS', 24, 40); g.font = `700 44px ${FONT}`; if (!E.length) { g.fillStyle = '#8b929a'; g.fillText('No lap yet. Set the first one', 24, 130, 590); }
    E.forEach((e, i) => { const y = 104 + i * 54; g.fillStyle = i ? '#e9edf2' : '#c79bff'; g.textAlign = 'left'; g.fillText(i + 1, 24, y); g.fillText(e.n, 76, y, 170); g.fillStyle = '#8b929a'; g.fillText(G.names(e.k), 256, y, 210); g.fillStyle = i ? '#e9edf2' : '#c79bff'; g.textAlign = 'right'; g.fillText(lapTime(e.t), 616, y); }); t.needsUpdate = true;
  }
  const text = (e, x) => { if (e.textContent !== x) e.textContent = x; }, cls = (e, x) => { if (e.className !== x) e.className = x; };
  function draw() {
    const hold = freeze > 0 && lastLap, t = hold ? lastLap.t : L?.t ?? 0, race = G.racing(), list = document.getElementById('netL'); panel.classList.toggle('race', race); panel.style.top = race && innerWidth > 820 && innerHeight > 480 && !list.hidden ? `${list.offsetTop + list.offsetHeight + 8}px` : ''; panel.classList.toggle('dirty', !!(hold ? lastLap.dirty : L?.dirty)); text(lapN, L ? `Lap ${hold ? lastLap.nr ?? L.n - 1 : L.n}` : NAME); text(flag, (hold ? lastLap.dirty : L?.dirty) ? 'Off the track, not counted' : hold && lastLap.news ? lastLap.news : L ? '' : 'Cross the line to start'); text(clock, hold ? lapTime(t) : L ? lapTime(t).slice(0, -2) : '0:00.0');
    const own = rec.own[G.me()?.kind]; let d = null; if (hold) d = lastLap.gap; else if (L && own?.d) { const u = L.s / TRACE, i = Math.floor(u), a = own.d[i], b = own.d[i + 1] ?? own.t; if (a !== undefined) d = L.t - a - (b - a) * (u - i); } text(delta, d === null || d === undefined ? '' : gap(d)); cls(delta, d < 0 ? 'fast' : 'late');
    const V = hold ? lastLap.s : L?.split || [], M = hold ? lastLap.m : marks; cells.forEach((c, i) => { const now = L && !hold && i === L.i; text(c.val, V[i] !== undefined ? sec(V[i]) : now ? (L.t - L.from).toFixed(1) : '–'); cls(c, V[i] !== undefined ? M[i] : now ? 'now' : ''); });
    const m = own, r = best(); text(fLast, lastLap ? lapTime(lastLap.t) + (lastLap.dirty ? ' off' : '') : '–'); text(fBest, m ? lapTime(m.t) : '–'); text(fRec, r ? `${lapTime(r.t)} ${r.n}` : '–'); { const e = G.event?.() || ''; text(fEv, e); fEv.hidden = fEv.previousSibling.hidden = !e; }
    const E = entries(), key = JSON.stringify(E.map(e => [e.n, e.k, e.t])) + pals + G.me()?.kind; if (key === drawn) return; drawn = key; const T = E.slice(0, 5), k = E.findIndex(e => e.me && e.k === G.me()?.kind); if (k > 4) T[4] = E[k]; board.replaceChildren(...T.map(e => { const li = el('li', `${e.me ? 'me' : ''}${e === E[0] ? ' first' : ''}`); li.append(el('i', '', E.indexOf(e) + 1), el('b', '', e.n), el('span', '', G.names(e.k)), el('u', '', lapTime(e.t))); return li; })); board.hidden = !T.length;
  }
  function update(dt) {
    uiT -= dt; if (freeze > 0) freeze -= dt; if (uiT <= 0) hearFriends(); const c = G.me(), s = c?.s, here = s && near(s.x, s.z); if (!here) { if (L) off(); armed = false; pi = undefined; prev = []; panel.hidden = true; if (uiT <= 0) uiT = .25; return; }
    const jump = px !== undefined && hyp(s.x - px, s.z - pz) > 12 + s.speed * dt * 2; if (jump || L && L.kind !== c.kind) { if (L) off(); prev = []; pi = undefined; } px = s.x; pz = s.z; const q = locate(s.x, s.z, pi); pi = q.i; if (L) L.t += dt;
    if (L && q.d > OUT && !L.dirty) { L.dirty = true; G.beep(220, .25); G.strayed?.(); } if (q.d < HALF) back = q.i; lost = q.d > OUT;
    // the exact moment of a crossing lies between two pictures
    C.gates.forEach((g, i) => { const d = (s.x - g.x) * g.tx + (s.z - g.z) * g.tz, o = Math.abs((s.z - g.z) * g.tx - (s.x - g.x) * g.tz), a = prev[i]; prev[i] = o < HALF + 14 && Math.abs(d) < 40 ? d : undefined; if (a === undefined || prev[i] === undefined || Math.sign(a) === Math.sign(d) && d !== 0) return; const late = dt * d / (d - a || 1);
      if (a < 0 && d >= 0) { if (i === 0) { if (L && L.i === 2) finish(L.t - late); start(late); L.kind = c.kind; } else if (L && L.i === i - 1) { split(i - 1, L.t - late); L.i = i; } } else if (i === 0 && a >= 0 && d < 0 && L) off(); });
    if (L) { L.s = L.i === 0 && q.s > C.len * .6 ? 0 : L.i === 2 && q.s < C.len * .3 ? C.len : q.s; const k = Math.floor(L.s / TRACE); if (k === L.tr.length) L.tr.push(L.t - (L.s - k * TRACE) / Math.max(3, s.speed)); else if (k > L.tr.length && k < L.tr.length + 4) while (L.tr.length <= k) L.tr.push(L.t); }
    if (L && L.t >= L.way.length / 3 * TRAIL && L.way.length < 6000) L.way.push(L.t, s.x, s.z);
    if (L && !L.dirty) L.rec.add(L.t, s, G.inp);
    show = q.d < 45 && !G.hidden(); panel.hidden = !show; if (show && uiT <= 0) draw(); if (uiT <= 0) uiT = .05;
  }
  led();
  const place = (i, o = 0) => { const p = C.at(i + C.S.length), [x, z] = spot(p, o); return [x, z, Math.atan2(-p.tx, -p.tz)]; };
  return {
    update, fresh() { off(); prev = []; pi = px = undefined; freeze = 0; }, get lap() { return L; }, get last() { return lastLap; }, get rec() { return rec; }, entries, C, locate,
    grid: () => place(-Math.round(70 / C.step)),                                // a flying start: 70 m before the line
    line: () => place(-Math.round(6 / C.step)),                                 // standing right at the start and finish line
    box: i => place(-Math.round((10.6 + i * 8) / C.step), i % 2 ? 2.6 : -2.6),   // the painted boxes of the starting grid, 0 is pole position
    reset() { const s = G.me()?.s; if (!s || back === null || !near(s.x, s.z) || locate(s.x, s.z).d > 45) return null; if (L && !L.dirty) { L.dirty = true; G.strayed?.(); } px = undefined; return place(back); },
    // a lap that was given up begins again before the last bend, already rolling. The speed is what a car can hold in that bend and no more, so the line is crossed with a speed that was driven, never with one that was given: no restarted lap has an edge over a flying one
    get timed() { return !!L || armed; }, get lost() { return !!L?.dirty || armed && lost; },
    relaunch(s, c) { L = null; n = 0; marks = []; prev = []; pi = px = undefined; freeze = 0; armed = true; lost = false; const [x, z, th] = place(-Math.round(RUNUP / C.step)), v = Math.min(40, Math.sqrt(c.mu * (c.lat || 1) * 9.81 * BEND)), rpm = g => v / c.R * 9.549 * c.gears[g] * c.fin; let g = 0; while (g < c.gears.length - 1 && rpm(g) > c.red * .8) g++; return { ...newState(s.kind, x, z, th), wx: -Math.sin(th) * v, wz: -Math.cos(th) * v, vx: v, speed: v, gear: g, rpm: rpm(g), boost: c.turbo ? .7 : 0, nos: 1, nosOn: 0 }; },
    pack() { const m = mine(); return m ? [m.t, ...m.s, m.k, L ? L.n : 0] : null; },
    rows: () => { const m = mine(), r = best(); return [[NAME, `A closed circuit with ${SECTORS.length + 1} timed sectors. The clock starts when you cross the line. Leave the track with all four wheels and the lap does not count: Restart lap puts you back before the line, already rolling. Friends in your game share the scoreboard.`, `${m ? `Your best ${lapTime(m.t)} with the ${G.names(m.k)}` : 'No lap yet'}${r && !r.me ? `. Record ${lapTime(r.t)} by ${r.n}` : ''}`, C.len]]; },
  };
}
// the race as a list of gates, for main.js: LAPS rounds with GATES gates each, the last one being the line
const GATES = 6; export const LAPS = 3;
export function raceRoute(c) {
  const N = C.S.length, all = Array.from({ length: LAPS * GATES }, (_, i) => C.at(Math.round(N * ((i + 1) % GATES) / GATES))); c.pts = [...C.S, C.S[0]].map(p => [p.x, p.z]); c.cum = c.pts.map((_, i) => i * C.step); c.len = C.len * LAPS; c.cps = all.map(p => [p.x, p.z, 0]);
  c.left = (i, x, z) => i < all.length ? (all[i].s - locate(x, z).s + C.len) % C.len : 0;   // metres of track to the next gate
  c.hit = (i, x, z) => { const q = locate(x, z), d = (q.s - all[i].s + C.len) % C.len; return q.d < HALF + 8 && d < 40; }; c.lap = i => Math.min(LAPS, Math.floor(i / GATES) + 1); c.gold = Math.round(c.len / 21); c.silver = Math.round(c.gold * 1.15); c.bronze = Math.round(c.gold * 1.4); return c;
}
// what a friend's game says about their best lap, or null when it makes no sense
export function readLap(a) { if (!Array.isArray(a) || a.length < 6) return null; const [t, x, y, z, k, n] = a, ok = v => typeof v === 'number' && isFinite(v) && v > 1 && v < 1800; return ok(t) && t > 20 && ok(x) && ok(y) && ok(z) && Math.abs(x + y + z - t) < .1 ? { t, s: [x, y, z], k: String(k).slice(0, 12), n: n > 0 ? 1 : 0 } : null; }
