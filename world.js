// Paphos: terrain, streets, buildings and street furniture, built from the JSON map files.
import * as THREE from './three.js';
import { merge, at } from './cars.js';
import { vehicle, paint } from './fleet.js';
import { HOTELS } from './real.js';
import { CORE, KTIMA, outside } from './ktima.js';
import { TEX, TEXF } from './tex.js';
import { mergeUV } from './district.js';
import { plantTrees } from './trees.js';
import { buildSea } from './sea.js';
import { Crowd, grow, spare } from './cells.js';

export const W = {};               // everything other modules need to know about the map
// phones get a lighter city: a browser tab there may use far less memory than on a computer
W.phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900 || location.hostname === 'localhost' && location.search.includes('phone');
export const drop = (t, cv) => { t.onUpdate = () => { t.onUpdate = null; cv.width = cv.height = 1; }; return t; };   // once the graphics card has the picture, the canvas can go
export const uni = { night: { value: 0 }, time: { value: 0 } };
const ROAD_UP = .17;
const rnd = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
export { rnd };

export async function loadData(progress) {
  const files = ['terrain', 'roads', 'buildings', 'areas', 'props', 'places', 'street']; let n = 0;
  const out = await Promise.all(files.map(async f => {
    const r = await fetch(`./${f}.json`); if (!r.ok) throw new Error(`${f}.json: ${r.status}`);
    const j = await r.json(); progress(++n / files.length); return j;
  }));
  const [terrain, roads, buildings, areas, props, places, street] = out; W.street = street;
  Object.assign(W, terrain[0]);
  W.H = new Float32Array(W.nx * W.nz);
  for (let j = 0; j < W.nz; j++) for (let i = 0; i < W.nx; i++) W.H[j * W.nx + i] = terrain[1 + j][i] / 20;
  W.mask = terrain[1 + W.nz]; W.coastTris = terrain[2 + W.nz]; W.coast = terrain.slice(3 + W.nz).map(ring);
  W.names = roads[0]; W.nodes = roads[1];
  W.buildings = buildings; W.areas = areas; W.trees = props[0]; W.parked = props[1]; W.signs = places[0].filter(s => Math.hypot(s[1] / 10 + 1101, s[2] / 10 - 1369) > 32); W.places = places[1];
  parseRoads(roads.slice(2));
  W.coastCells = new Map();
  for (let i = 0; i < W.coastTris.length; i += 6) {
    const t = W.coastTris, x = (t[i] + t[i + 2] + t[i + 4]) / 30, z = (t[i + 1] + t[i + 3] + t[i + 5]) / 30;
    const k = Math.floor((z - W.gz0) / W.G) * W.nx + Math.floor((x - W.gx0) / W.G);
    (W.coastCells.get(k) || W.coastCells.set(k, []).get(k)).push(i);
  }
}
export function ring(a) { const o = [[a[0] / 10, a[1] / 10]]; let x = a[0], z = a[1]; for (let i = 2; i < a.length; i += 2) { x += a[i]; z += a[i + 1]; o.push([x / 10, z / 10]); } return o; }

export function groundH(x, z) {
  if (W.terrace && (x > -460 && x < -200 && z > 1100 && z < 1250 || x > 14 && x < 90 && z > -1270 && z < -1175)) { const f = W.terrace(x, z); if (f !== null) return f; }   // the terraces of the municipal baths (bay.js) and of the old town (squares.js)
  const fx = (x - W.gx0) / W.G, fz = (z - W.gz0) / W.G;
  const i = Math.min(Math.max(Math.floor(fx), 0), W.nx - 2), j = Math.min(Math.max(Math.floor(fz), 0), W.nz - 2), u = fx - i, v = fz - j, H = W.H, k = j * W.nx + i;
  const a = H[k], b = H[k + 1], c = H[k + W.nx], d = H[k + W.nx + 1];
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
W.gh = groundH;
// The map is made of rectangles (rooms): the town, and Konia with its stretch of the A6 to the east.
W.inMap = (x, z, m = 5) => (W.rooms || [[W.x0, W.z0, W.x1, W.z1]]).some(r => x > r[0] + m && z > r[1] + m && x < r[2] - m && z < r[3] - m);
W.near = []; W.rivals = [];                                                            // cars of a race against the computer
// Bridges: the upper road keeps its height over the hollow that the lower road runs through. deckH: height of the bridge here, or null.
export function deckH(x, z, side = 0) {
  let h = null, bd = 1e9; for (const B of W.bridges || []) {
    if (Math.abs(x - B.c[0]) > 170 || Math.abs(z - B.c[1]) > 170) continue; const P = B.p;
    for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], dx = b[0] - a[0], dz = b[1] - a[1], t = ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz); if (t < -.2 || t > 1.2) continue; const d = Math.abs((x - a[0]) * dz - (z - a[1]) * dx) / Math.hypot(dx, dz); if (d <= B.w / 2 + side && d < bd) { bd = d; h = a[2] + (b[2] - a[2]) * t; } }
  } return h;
}
export const TOP = 1e9;                                                   // as height: "on the bridge"
// height of the floor for something at height y: on a bridge or under it
export function floorH(x, z, y) { const g = groundH(x, z), d = deckH(x, z); return d !== null && d > g && y > d - 2.6 ? d : g; }
export const level = (x, z) => deckH(x, z) !== null && nearRoad(x, z, 9)?.e.deck ? TOP : -TOP;
// the same for a car whose own height is not known, from the road it is lined up with; y: what to assume when that is not clear
export function levelOf(x, z, th, y) { if (deckH(x, z) === null) return -TOP; let b = .9, r = y; for (const s of W.roadHash.get(Math.floor(x / 40) * 100003 + Math.floor(z / 40)) || []) { const dx = s[2] - s[0], dz = s[3] - s[1], l = Math.hypot(dx, dz) || 1, a = Math.abs(dx * Math.sin(th) + dz * Math.cos(th)) / l, o = Math.abs((x - s[0]) * dz - (z - s[1]) * dx) / l, t = ((x - s[0]) * dx + (z - s[1]) * dz) / l; if (a > b && o < s[4].w / 2 + 1 && t > -3 && t < l + 3) { b = a; r = s[4].deck ? TOP : -TOP; } } return r; }
export const inPoly = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
W.inDist = (x, z) => (x + 686) ** 2 + (z - 1154) ** 2 < 2040 * 2040; W.up = (x, z) => .1;
export function isLand(x, z) {
  const i = Math.floor((x - W.gx0) / W.G), j = Math.floor((z - W.gz0) / W.G);
  if (i < 0 || j < 0 || i >= W.nx - 1 || j >= W.nz - 1) return false;
  if (W.decks && x > -1080 && x < -240 && z > 1130 && z < 1400) for (const D of W.decks) if (inPoly(D, x, z)) return true;
  const m = W.mask[j][i]; if (m === '1') return true; if (m === '0') return false;
  const t = W.coastTris, s = (a, b, c) => (x * 10 - t[c]) * (t[b + 1] - t[c + 1]) - (t[b] - t[c]) * (z * 10 - t[c + 1]);
  for (const q of W.coastCells.get(j * W.nx + i) || []) {
    const d1 = s(0, q, q + 2), d2 = s(0, q + 2, q + 4), d3 = s(0, q + 4, q);
    if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) return true;
  }
  return false;
}

// ---------- road network
export const SPEED = [70, 60, 55, 50, 38, 38, 24, 22, 15];      // km/h for traffic and routing, by class
// a road is on the bridge when it runs along it, not when it crosses
function spanned(p, cum, len, t) { const a = cut(p, cum, Math.max(0, len * t - 3), Math.min(len, len * t + 3)), b = a[a.length - 1], l = Math.hypot(b[0] - a[0][0], b[1] - a[0][1]) || 1; let k = 0; for (const B of W.bridges) for (let i = 1; i < B.p.length; i++) { const P = B.p[i - 1], Q = B.p[i], m = Math.hypot(Q[0] - P[0], Q[1] - P[1]); if (Math.hypot(P[0] - b[0], P[1] - b[1]) < 9) k = Math.max(k, Math.abs((Q[0] - P[0]) * (b[0] - a[0][0]) + (Q[1] - P[1]) * (b[1] - a[0][1])) / m / l); } return k > .97; }
function parseRoads(rows) {
  W.edges = []; W.adj = Array.from({ length: W.nodes.length / 2 }, () => []); W.roadHash = new Map();
  W.deg = new Uint8Array(W.nodes.length / 2);
  const loops = new Map(); W.isles = [];                                   // the big roundabouts: centre and radius of the island
  for (const r of rows) {
    const [a, b, c, w, ow0, n] = r, ow = ow0 || (/Junction$/.test(W.names?.[n] || '') ? 1 : 0), N = W.nodes, p = [[N[a * 2] / 10, N[a * 2 + 1] / 10]];
    if (r.length > 6) p.push(...ring(r.slice(6))); p.push([N[b * 2] / 10, N[b * 2 + 1] / 10]);
    const cum = [0]; for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const e = { i: W.edges.length, a, b, c, w: w / 10, ow, n, p, cum, len: cum[cum.length - 1] }; W.edges.push(e); if (W.hw?.includes(e.i)) e.hw = 1; if (e.i >= W.e0 && c <= 7) for (const t of [.05, .3, .5, .7, .95]) { const [x, z] = cut(p, cum, e.len * t, e.len * t)[0], d = deckH(x, z, -(W.bridges.find(B => Math.hypot(B.c[0] - x, B.c[1] - z) < 170)?.w || 0) / 2 + 2); if (d !== null && d > groundH(x, z) + .3 && spanned(p, cum, e.len, t)) e.deck = 1; } if (ow && !ow0) (loops.get(n) || loops.set(n, []).get(n)).push(e);
    if (c <= 7) {
      W.deg[a]++; W.deg[b]++;
      if (ow !== 2) W.adj[a].push({ e, to: b, d: 1 }); if (ow !== 1) W.adj[b].push({ e, to: a, d: -1 });
    }
    if (c <= 9) for (let i = 1; i < p.length; i++) {
      const [x1, z1] = p[i - 1], [x2, z2] = p[i], s = [x1, z1, x2, z2, e, i], pad = 8;
      for (let X = Math.floor((Math.min(x1, x2) - pad) / 40); X <= Math.floor((Math.max(x1, x2) + pad) / 40); X++)
        for (let Z = Math.floor((Math.min(z1, z2) - pad) / 40); Z <= Math.floor((Math.max(z1, z2) + pad) / 40); Z++) {
          const k = X * 100003 + Z; let L = W.roadHash.get(k); if (!L) W.roadHash.set(k, L = []); L.push(s);
        }
    }
  }
  for (const L of loops.values()) { const P = L.flatMap(e => e.p), x = P.reduce((a, p) => a + p[0], 0) / P.length, z = P.reduce((a, p) => a + p[1], 0) / P.length; W.isles.push([x, z, Math.min(...P.map(p => Math.hypot(p[0] - x, p[1] - z)))]); }
}
export function nearRoad(x, z, maxClass = 9, reach = 0) {         // closest street: distance to its centre line
  let S = null, k = 0, d = 0, t = 0; const X = Math.floor(x / 40), Z = Math.floor(z / 40);                     // asked for millions of times while the town is built: no objects until the end, and a square root only for what is closer than the best so far
  for (let i = -reach; i <= reach; i++) for (let j = -reach; j <= reach; j++) {
    const L = W.roadHash.get((X + i) * 100003 + Z + j); if (L) for (let q = 0; q < L.length; q++) {
      const s = L[q]; if (s[4].c > maxClass) continue; const x0 = s[0], z0 = s[1], dx = s[2] - x0, dz = s[3] - z0, u = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1))), a = x - x0 - dx * u, b = z - z0 - dz * u, d2 = a * a + b * b, w = s[4].w / 2, m = k + w + 1e-6;
      if (S && (m <= 0 || d2 > m * m)) continue; const D = Math.hypot(a, b); if (S && !(D - w < k)) continue; d = D; k = d - w; S = s; t = u;
    }
  }
  if (!S) return null; const dx = S[2] - S[0], dz = S[3] - S[1]; return { k, d, e: S[4], x: S[0] + dx * t, z: S[1] + dz * t, dx, dz, s: S[4].cum[S[5] - 1] + Math.sqrt(dx * dx + dz * dz || 1) * t };
}
// metres from the nearest painted asphalt edge (negative = on the carriageway); every lamp, sign and tree has to pass this
export function offRoad(x, z) {
  let b = 99; const L = W.roadHash.get(Math.floor(x / 40) * 100003 + Math.floor(z / 40)); if (L) for (let i = 0; i < L.length; i++) {
    const s = L[i], e = s[4]; if (e.c > 7) continue; const x0 = s[0], z0 = s[1], dx = s[2] - x0, dz = s[3] - z0, t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1))), p = x - x0 - dx * t, q = z - z0 - dz * t;
    if (e.pad === undefined) e.pad = e.c <= 5 && W.inDist(...e.p[e.p.length >> 1]) ? .85 : 0; const m = b + e.w / 2 + e.pad, d2 = p * p + q * q; if (m > 0 && d2 < m * m) b = Math.sqrt(d2) - e.w / 2 - e.pad;
  } return b;
}
// how far an awning on the wall a-q may reach out before it hangs over the carriageway, where cars would drive through it
export const awnRoom = (a, q) => Math.min(...[0, .5, 1].map(t => nearRoad(a[0] + (q[0] - a[0]) * t, a[1] + (q[1] - a[1]) * t, 7)?.k ?? 9)) - .15;
export function nudge(x, z, min = .35, far = 3) {               // the closest spot that is clear of the road, or null
  if (offRoad(x, z) >= min) return [x, z]; for (let r = .4; r <= far; r += .4) { let b = null, bk = min; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, k = offRoad(X, Z); if (k >= bk && !hitWalls(X, Z, .3) && isLand(X, Z)) { bk = k; b = [X, Z]; } } if (b) return b; } return null;
}
export function nearNode(x, z, maxClass = 5) {
  let r = null; for (let k = 0; k < 6 && !r; k++) r = nearRoad(x, z, maxClass, k);
  if (!r) return 0; return r.s < r.e.len / 2 ? r.e.a : r.e.b;
}
export function route(from, to) {                                 // A* over streets, respecting one-way streets
  const N = W.nodes, n = N.length / 2, g = new Float32Array(n).fill(1e9), prev = new Array(n), done = new Uint8Array(n), heap = [];
  const h = i => Math.hypot(N[i * 2] - N[to * 2], N[i * 2 + 1] - N[to * 2 + 1]) / 10 / 20;
  const push = (f, i) => { let k = heap.push([f, i]) - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break;[heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let k = 0; for (; ;) { let c = 2 * k + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[k][0] <= heap[c][0]) break;[heap[c], heap[k]] = [heap[k], heap[c]]; k = c; } } return r; };
  g[from] = 0; push(h(from), from);
  while (heap.length) {
    const [, i] = pop(); if (i === to) break; if (done[i]) continue; done[i] = 1;
    for (const l of W.adj[i]) { const c = g[i] + l.e.len / (SPEED[l.e.c] / 3.6) + .6; if (c < g[l.to]) { g[l.to] = c; prev[l.to] = [i, l]; push(c + h(l.to), l.to); } }
  }
  if (from !== to && !prev[to]) return null;
  const legs = []; for (let i = to; i !== from; i = prev[i][0]) legs.push(prev[i][1]); legs.reverse();
  const pts = [[N[from * 2] / 10, N[from * 2 + 1] / 10]]; for (const l of legs) { const p = l.d > 0 ? l.e.p : l.e.p.slice().reverse(); pts.push(...p.slice(1)); }
  return pts;
}

// ---------- geometry helpers
class Grow {                                                             // a typed array that grows: far lighter than a plain list of numbers
  constructor(T, n = 192) { this.T = T; this.a = new T(n); this.length = 0; }
  room(k) { if (this.length + k > this.a.length) this.a = grow(this.a, Math.max(this.a.length * 1.7 | 0, this.length + k)); }
  push(...v) { this.room(v.length); for (let i = 0; i < v.length; i++) this.a[this.length++] = v[i]; }
  done() { return this.a.slice(0, this.length); }
}
const FREE = function () { this.array = null; };                         // the graphics card has its own copy after the first draw
class Buf {
  constructor() { this.p = new Grow(Float32Array); this.n = new Grow(Int8Array); this.c = new Grow(Uint16Array); this.f = new Grow(Float32Array); this.d = new Grow(Float32Array); this.i = new Grow(Uint32Array); }
  v(x, y, z, nx, ny, nz, c, f, d) {
    const p = this.p, n = this.n, q = this.c; p.room(3); let k = p.length; p.a[k] = x; p.a[k + 1] = y; p.a[k + 2] = z; p.length += 3; n.room(4); k = n.length; n.a[k] = nx * 127; n.a[k + 1] = ny * 127; n.a[k + 2] = nz * 127; n.length += 4; q.room(4); k = q.length; q.a[k] = Math.min(1, c[0]) * 65535; q.a[k + 1] = Math.min(1, c[1]) * 65535; q.a[k + 2] = Math.min(1, c[2]) * 65535; q.a[k + 3] = 65535; q.length += 4;
    if (f) { const F = this.f; F.room(4); k = F.length; F.a[k] = f[0]; F.a[k + 1] = f[1]; F.a[k + 2] = f[2]; F.a[k + 3] = f[3]; F.length += 4; } if (d) { const D = this.d; D.room(3); k = D.length; D.a[k] = d[0]; D.a[k + 1] = d[1]; D.a[k + 2] = d[2]; D.length += 3; } return this.p.length / 3 - 1;
  }
  quad(a, b, c, d) { const I = this.i; I.room(6); const k = I.length, A = I.a; A[k] = a; A[k + 1] = b; A[k + 2] = c; A[k + 3] = a; A[k + 4] = c; A[k + 5] = d; I.length += 6; }
  mesh(mat) {
    const g = new THREE.BufferGeometry(), at = (n, a, k, z) => g.setAttribute(n, new THREE.BufferAttribute(a.done(), k, z));
    at('position', this.p, 3); at('normal', this.n, 4, true); at('color', this.c, 4, true); if (this.f.length) at('fac', this.f, 4); if (this.d.length) at('fad', this.d, 3);
    g.setIndex(new THREE.BufferAttribute(this.i.done(), 1)); g.computeBoundingSphere(); for (const k in g.attributes) g.attributes[k].onUpload(FREE); g.index.onUpload(FREE); for (const k of ['p', 'n', 'c', 'f', 'd', 'i']) { spare(this[k].a); this[k] = null; } const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.userData.still = true; return m;
  }
}
export const col = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export function patch(mat, vert, frag, extraV = '', extraF = '', emis = '') {
  mat.onBeforeCompile = s => {
    s.uniforms.uNight = uni.night; s.uniforms.uTime = uni.time; Object.assign(s.uniforms, TEX); if (mat.userData.u) Object.assign(s.uniforms, mat.userData.u);
    s.vertexShader = 'varying vec3 vW;' + extraV + '\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=(modelMatrix*vec4(position,1.)).xyz;' + vert);
    s.fragmentShader = 'varying vec3 vW;uniform float uNight,uTime;\n' + s.fragmentShader.replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\n' + TEXF + extraF).replace('#include <color_fragment>', '#include <color_fragment>\n' + frag).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + emis);
    if (mat.userData.n) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + mat.userData.n);
  };
  if (mat.userData.keep) { const o = mat.onBeforeCompile; mat.onBeforeCompile = s => { o(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }; }
  mat.customProgramCacheKey = () => frag + emis + (mat.userData.n || ''); return mat;
}

const AREA = { 1: '#7f8f5a', 2: '#a59a63', 3: '#b89d6c', 4: '#93925a', 5: '#e6d3a4', 6: '#8b8983', 7: '#cdbfa6', 8: '#4f8a5e', 9: '#b8694c', 10: '#3fb6d3', 11: '#a89c88' };
export { AREA };

export function buildGround(scene) {
  const { gx0, gz0, G, nx, nz } = W;
  const paint = (S, x0, z0, w, h, fine) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d'), sx = S / w, sz = S / h, q = 512 / S, near = b => Math.abs(b[3] / 10 - x0 - w / 2) < w / 2 + 60 && Math.abs(b[4] / 10 - z0 - h / 2) < h / 2 + 60;
    c.fillStyle = '#a99c7b'; c.fillRect(0, 0, S, S); c.setTransform(sx, 0, 0, sz, -x0 * sx, -z0 * sz);
    const u = document.createElement('canvas'); u.width = u.height = 512; const d = u.getContext('2d'); d.setTransform(sx * q, 0, 0, sz * q, -x0 * sx * q, -z0 * sz * q); d.fillStyle = '#b8ac93'; for (const b of W.buildings) if (near(b)) d.fillRect(b[3] / 10 - 20, b[4] / 10 - 20, 40, 40); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(u, 0, 0, S, S); c.restore();
    if (fine) for (const i in HOTELS) { const b = W.buildings[i]; if (!near(b)) continue; c.beginPath(); ring(b.slice(3)).forEach((q, k) => k ? c.lineTo(...q) : c.moveTo(...q)); c.closePath(); c.lineJoin = 'round'; c.strokeStyle = '#84935c'; c.lineWidth = 46; c.stroke(); }
    for (const a of W.areas) { c.fillStyle = a[0] === 6 ? '#66676b' : AREA[a[0]]; c.beginPath(); ring(a.slice(1)).forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.fill(); }
    if (fine) { c.lineJoin = 'miter'; for (const b of W.buildings) if (near(b)) { c.beginPath(); ring(b.slice(3)).forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.closePath(); const r = rnd(b[3], b[4]); c.strokeStyle = r < .4 ? '#c4bbaa' : r < .7 ? '#b5a996' : '#ad9f86'; c.lineWidth = b[0] === 0 ? 4.5 : 7; c.stroke(); } }
    c.strokeStyle = 'rgba(222,202,158,.8)'; c.lineWidth = 9; for (const l of W.coast) { c.beginPath(); l.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.stroke(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false; return drop(t, cv);
  };
  const tex = paint(W.lite ? 512 : W.phone ? 1024 : 2048, gx0, gz0, (nx - 1) * G, (nz - 1) * G), D0 = [-686 - 1650, 1154 - 2050], DS = 3700, tex2 = paint(W.lite ? 1024 : W.phone ? 2048 : 4096, D0[0], D0[1], DS, DS, true), D1 = [3130, -2500], DT = 800, tex3 = paint(W.phone ? 512 : 1024, D1[0], D1[1], DT, DT, true);
  const P = [], U = [], N = [], I = [];
  const vert = (x, z) => { const e = 8, dx = groundH(x + e, z) - groundH(x - e, z), dz = groundH(x, z + e) - groundH(x, z - e), l = Math.hypot(dx, 2 * e, dz); P.push(x, groundH(x, z), z); N.push(-dx / l, 2 * e / l, -dz / l); U.push((x - gx0) / ((nx - 1) * G), (z - gz0) / ((nz - 1) * G)); return P.length / 3 - 1; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) vert(gx0 + i * G, gz0 + j * G);
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) if (W.mask[j][i] === '1') { const k = j * nx + i; I.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1); }
  const t = W.coastTris; for (let i = 0; i < t.length; i += 2) I.push(vert(t[i] / 10, t[i + 1] / 10));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  const gm = new THREE.MeshLambertMaterial({ map: tex }); gm.userData.n = 'vec2 sn=texture2D(tSoilN,vW.xz*.2).rg-.5; vec2 gn=texture2D(tWall,vW.xz*1.3).gb-.5; normal=tilt(normal,-(sn*1.5*(1.-man)*(1.-.6*gr)+gn*.35*man+gn*.7*gr)*smoothstep(70.,10.,length(cameraPosition-vW)));'; gm.userData.u = { uD: { value: tex2 }, uK: { value: tex3 } };
  const mat = patch(gm, '', `vec2 du=(vW.xz-vec2(${D0[0].toFixed(1)},${D0[1].toFixed(1)}))/${DS.toFixed(1)}; vec2 de=min(du,1.-du); float dm=clamp(min(de.x,de.y)*60.,0.,1.); vec3 dc=texture2D(uD,du).rgb; if(dm>0.)diffuseColor.rgb=mix(diffuseColor.rgb,dc,dm); vec2 dv=(vW.xz-vec2(${D1[0].toFixed(1)},${D1[1].toFixed(1)}))/${DT.toFixed(1)}; vec2 dw=min(dv,1.-dv); float dn=clamp(min(dw.x,dw.y)*20.,0.,1.); vec3 dk=texture2D(uK,dv).rgb; if(dn>0.)diffuseColor.rgb=mix(diffuseColor.rgb,dk,dn);
   vec3 c=diffuseColor.rgb; vec2 w=vW.xz; float D=length(cameraPosition-vW); vec3 a3=vn3(w*.055),b3=vn3(w*.6+3.); float mx=max(c.r,max(c.g,c.b)),sat=(mx-min(c.r,min(c.g,c.b)))/max(mx,.01); gr=smoothstep(.0,.04,c.g-c.r); man=1.-smoothstep(.12,.22,sat);
   vec2 w2=vec2(w.x*.8-w.y*.6,w.x*.6+w.y*.8); float nr=smoothstep(60.,14.,D),hi=smoothstep(120.,480.,D);
   vec3 s1=texture2D(tSoil,w*.2).rgb,s2=texture2D(tSoil,w2*.061).rgb; vec3 sd=mix(mix(s2,s1,.35+.35*nr)/vec3(.30,.225,.13),vec3(1.),hi*.7);
   vec3 soil=mix(c,vec3(.36,.293,.200),.55)*sd*(.74+.5*a3.r); float weed=smoothstep(.50,.66,a3.g*.6+b3.r*.4); vec3 fd=vn3(w*.0075+11.); weed=mix(weed,.15+.5*smoothstep(.35,.7,fd.g)+.25*(a3.g-.5),hi*.85); vec3 wd=texture2D(tGrass,w*.27).rgb*vec3(3.2,2.0,2.2); soil=mix(soil,wd*vec3(.60,.60,.46),weed*.62); soil*=(.82+.36*b3.g)*mix(1.,.80+.4*fd.r,hi);
   vec3 g1=texture2D(tGrass,w*.33).rgb,g2=texture2D(tGrass,w2*.083).rgb; vec3 gd=mix(g2,g1,.3+.45*nr)/vec3(.074,.125,.016); vec3 lawn=mix(vec3(.105,.165,.032),vec3(.20,.20,.06),smoothstep(.5,.72,a3.b*.55+b3.b*.45)); vec3 grass=mix(c*.75,lawn,.72)*mix(vec3(1.),gd,.8)*(.82+.36*b3.r);
   float wl=texture2D(tWall,w*.4).r; vec3 pav=c*(.80+.4*wl)*(.80+.24*a3.r+.18*b3.g); diffuseColor.rgb=mix(mix(soil,grass,gr),pav,man);`, '', 'uniform sampler2D uD,uK;float gr=0.,man=0.;');
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.userData.still = true; m.renderOrder = 2.9; scene.add(m);
  buildSea(scene, W, groundH, isLand);
}

// ---------- streets
// asphalt: stone chips, darker wheel tracks and oil, dust along the edges, repairs, tar lines and cracks
const ROADF = `vec2 w=vW.xz; float rd=length(cameraPosition-vW),nr=smoothstep(130.,25.,rd); vec3 a3=vn3(w*.05),b3=vn3(w*.42+5.),c3=vn3(w*2.3); float as=texture2D(tAsph,w*.42).r,awx=fwidth(vF.x)+fwidth(vF.y*vF.z)+.01;
 vec3 c=diffuseColor.rgb*(.72+.50*smoothstep(.25,.75,a3.r)); c*=mix(1.,.38+1.24*as,smoothstep(70.,6.,rd)); c*=.88+.24*b3.g;
 if(vF.w>.99){ float W=floor(vF.z*20.+.5)*.05,x=vF.y*W,ln=W>5.?2.:1.,lw=W/ln,l=fract(vF.y*ln)*lw; float tr=exp(-pow((l-lw*.5+.78)*2.6,2.))+exp(-pow((l-lw*.5-.78)*2.6,2.)); c*=1.-(.13*tr*(.5+b3.r))*nr-.10*exp(-pow((l-lw*.5)*2.2,2.))*b3.b*nr;
  float ed=min(x,W-x); c=mix(c,vec3(.27,.235,.18),.42*smoothstep(.9,.0,ed+(b3.g-.5)*1.2)*(.35+c3.r)*nr);
  vec2 g=vec2(vF.x/11.,floor(vF.y*ln)),id=floor(g); float h=h21(id+W*7.); if(h>.80){ vec2 p=vec2(fract(g.x)*11.,l),k=vec2(1.2+6.*fract(h*37.),.35+fract(h*91.)*lw*.3),z=vec2(k.x+1.5+fract(h*53.)*3.,min(lw-.15,k.y+.8+fract(h*17.)*1.6)); vec2 q=min(p-k,z-p); float e=min(q.x,q.y),aw=min(awx,.25); float in_=smoothstep(-aw,aw,e); c=mix(c,vec3(.062,.063,.066)*(.55+.9*as),in_*.34*nr); c=mix(c,vec3(.025),(1.-smoothstep(.012,.02+aw,abs(e+(b3.r-.5)*.05)))*.42*nr*step(.88,h)); }
 }
 { float q2=abs(a3.b-.5+(b3.b-.5)*.12),aw2=fwidth(a3.b)+.0004; c=mix(c,vec3(.03,.03,.032),(1.-smoothstep(aw2*.25,aw2*1.1,q2))*smoothstep(.60,.68,a3.r)*.55*smoothstep(45.,8.,rd)); }
 diffuseColor.rgb=c;`;
function resample(p, step) { const o = [p[0]]; for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(d / step)); for (let k = 1; k <= n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } return o; }
let HH = groundH; const onDeck = (x, z) => floorH(x, z, TOP);                // what a ribbon lies on: the ground, or a bridge
export function ribbon(b, pts, w, up, c, off = 0, f, y0) {             // y0: height at the start, for a line that follows the road over or under a bridge
  const HR = y0 === undefined ? HH : (x, z) => y0 = floorH(x, z, y0);
  const q = resample(pts, 4); let L = -1, R = -1, s = 0;
  for (let i = 0; i < q.length; i++) {
    const a = q[Math.max(0, i - 1)], d = q[Math.min(q.length - 1, i + 1)]; let tx = d[0] - a[0], tz = d[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    let k = 1; if (i && i < q.length - 1) { const ux = q[i][0] - a[0], uz = q[i][1] - a[1], m = Math.hypot(ux, uz) || 1; k = Math.min(1.6, 1 / Math.max(.5, (ux * tx + uz * tz) / m)); s += m; }
    const x = q[i][0], z = q[i][1], lx = x + tz * (off + w / 2) * k, lz = z - tx * (off + w / 2) * k, rx = x + tz * (off - w / 2) * k, rz = z - tx * (off - w / 2) * k;
    const l2 = b.v(lx, HR(lx, lz) + up, lz, 0, 1, 0, c, f && [s, 0, f, 1]), r2 = b.v(rx, HR(rx, rz) + up, rz, 0, 1, 0, c, f && [s, 1, f, 1]);
    if (i) b.quad(L, R, r2, l2); L = l2; R = r2;
  }
}
function cut(p, cum, a, b) { const at = d => { let i = 1; while (i < cum.length - 1 && cum[i] < d) i++; const t = (d - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1); return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t]; }; const o = [at(a)]; for (let i = 0; i < p.length; i++) if (cum[i] > a && cum[i] < b) o.push(p[i]); o.push(at(b)); return o; }
export { cut, Buf };
export function buildRoads(scene) {   // asphalt vertices carry: metres along the street, 0..1 across it, its width, 1 (0 on junctions)
  const T = 700, tiles = new Map(), get = (x, z) => { const k = Math.floor(x / T) + ',' + Math.floor(z / T); if (!tiles.has(k)) tiles.set(k, [new Buf(), new Buf(), new Buf(), new Buf()]); return tiles.get(k); };
  const asphalt = col('#6f6f70'), serv = col('#787672'), track = col('#a78f68'), race = col('#4c4d50'), walk = col('#aaa39c'), foot = col('#c2b393'), white = col('#e9e8e4');
  const disc = (b, x, z, r, up, c, f) => { const m = b.v(x, HH(x, z) + up, z, 0, 1, 0, c, f); let l = -1; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI * 2, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r, v = b.v(X, HH(X, Z) + up, Z, 0, 1, 0, c, f); if (i) b.i.push(m, l, v); l = v; } }, NOF = [0, .5, 0, 0];
  const nodeW = new Float32Array(W.nodes.length / 2);
  for (const e of W.edges) if (e.c <= 7) { nodeW[e.a] = Math.max(nodeW[e.a], e.w); nodeW[e.b] = Math.max(nodeW[e.b], e.w); }
  for (const e of W.edges) {
    const m = e.p[e.p.length >> 1], [sw, as, mk, ft] = get(m[0], m[1]), c = e.c, D = W.inDist(m[0], m[1]), walks = c <= 5 && !D && !e.hw; if (D && c >= 9 || W.paved?.(e)) continue; HH = e.deck ? onDeck : W.base ? (x, z) => Math.min(groundH(x, z), W.base(x, z)) : groundH;   // under the raised terraces, not up on them
    if (c === 9 && inPoly(CORE, ...m)) continue; if (c >= 9 && inPoly(KTIMA, ...m)) { for (const q of outside(e.p)) ribbon(ft, q, e.w, .06, foot); continue; }
    if (c >= 8) { for (const q of e.parts || [e.p]) ribbon(ft, q, e.w, .06, c === 8 ? track : foot); continue; }
    const cc = e.track === 1 ? race : c === 7 && !e.drive ? serv : asphalt; { const wd = e.w + (D && c <= 5 ? 1.7 : 0); ribbon(as, e.p, wd, ROAD_UP + (7 - c) * .003 + (e.i % 4) * .0012, cc, 0, wd); }
    for (const n of [e.a, e.b]) { const x = W.nodes[n * 2] / 10, z = W.nodes[n * 2 + 1] / 10; disc(as, x, z, e.w / 2, ROAD_UP - .006, cc, NOF); if (walks) disc(sw, x, z, e.w / 2 + 1.5, .048, walk, NOF); }
    if (walks) ribbon(sw, e.p, e.w + 3, .05 + (e.i % 6) * .0014, walk, 0, e.w + 3);   // each at its own height, or two crossing pavements would flicker
    if (c <= 4 && e.len > 14) {
      const ta = W.deg[e.a] > 2 ? nodeW[e.a] / 2 + 2.5 : 0, tb = W.deg[e.b] > 2 ? nodeW[e.b] / 2 + 2.5 : 0; if (e.len - ta - tb < 6) continue;
      const q = cut(e.p, e.cum, ta, e.len - tb), L = e.len - ta - tb, qc = [0]; for (let i = 1; i < q.length; i++) qc.push(qc[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]));
      if (c <= 3) for (const s of [-1, 1]) ribbon(mk, q, .13, .215, white, s * (e.w / 2 - .3));
      if ((!e.hw || e.w > 7) && !(e.ow && e.w <= 6.4)) for (let d = 1; d + 3 < L; d += e.hw ? 9 : c <= 3 ? 7 : 10) ribbon(mk, cut(q, qc, d, d + 3), .13, .215, white);
      if (c <= 3 && L > 40 && !D && !e.hw) for (const [n, d0] of [[e.a, .3], [e.b, L - 2.8]]) if (W.deg[n] > 2 && rnd(n, 3) < .5) for (let o = -e.w / 2 + .7; o < e.w / 2 - .4; o += 1.1) ribbon(mk, cut(q, qc, d0, d0 + 2.5), .55, .217, white, o);
    }
  }
  HH = groundH; const M = (o, frag, n, road) => { const mt = road === true && !W.phone ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: 0, envMapIntensity: 1 }) : new THREE.MeshLambertMaterial({ vertexColors: true }); Object.assign(mt, { polygonOffset: true, polygonOffsetFactor: -o, polygonOffsetUnits: -o * 8 }); mt.userData.n = n; return road ? patch(mt, 'vF=fac;', frag, 'attribute vec4 fac;varying vec4 vF;', 'varying vec4 vF;') : patch(mt, '', frag); };
  const mats = [M(2, `float rd=length(cameraPosition-vW),tf=clamp(1.-rd/55.,0.,1.),W=vF.z,x=vF.y*W,ed=min(x,W-x); bool on=vF.w>.99; vec2 g=on?vec2(vF.x+step(W*.5,x)*.17,ed+.02):vW.xz; vec3 wl=texture2D(tWall,vW.xz*.9).rgb,b3=vn3(vW.xz*.9);
      vec2 tl=abs(fract(g/.6)-.5); float fw=fwidth(g.x)+fwidth(g.y),aw=min(.05,fw/.6); diffuseColor.rgb*=1.-.36*tf*clamp(1.25-fw*5.,.25,1.)*smoothstep(.478-aw,.490+aw*.3,max(tl.x,tl.y)); diffuseColor.rgb*=(.80+.32*vn(vW.xz*.6))*(.72+.56*wl.r)*(.92+.16*h21(floor(g/.6+.5)+floor(W))*tf);
      if(on){ float k=smoothstep(1.27,1.285+fw,ed)*tf; vec3 kc=vec3(.47,.455,.42)*(.72+.5*wl.r)*(.86+.2*h21(vec2(floor(vF.x/1.),W))); kc*=1.-.45*smoothstep(.485-aw*.4,.495,abs(fract(vF.x)-.5)); kc*=mix(1.,.55,smoothstep(1.43,1.5,ed)); diffuseColor.rgb=mix(diffuseColor.rgb,kc,k); diffuseColor.rgb*=1.-.30*tf*(1.-smoothstep(.0,.03+fw,abs(ed-1.275)));
        vec3 so=texture2D(tSoil,vW.xz*.2).rgb/vec3(.30,.225,.13)*mix(vec3(.30,.245,.165),vec3(.20,.21,.085),smoothstep(.45,.7,b3.g)); diffuseColor.rgb=mix(diffuseColor.rgb,so*(.75+.4*wl.r),smoothstep(.10,-.05,ed-.42*max(0.,b3.r*.65+wl.r*.35-.36))*(.4+.6*tf)); }`, 'normal=tilt(normal,-(texture2D(tWall,vW.xz*.9).gb-.5)*.6*smoothstep(40.,8.,length(cameraPosition-vW)));', 1),
    M(3, ROADF, 'normal=tilt(normal,-(texture2D(tAsph,vW.xz*.42).gb-.5)*1.1*smoothstep(38.,5.,length(cameraPosition-vW)));', true),
    M(4, 'float as=texture2D(tAsph,vW.xz*.42).r; vec3 pn=vn3(vW.xz*1.1); float wear=smoothstep(.50,.74,pn.r*.55+pn.g*.25+(.62-as)*.9*smoothstep(40.,6.,length(cameraPosition-vW))+.12); diffuseColor.rgb*=.78+.24*pn.b; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.13,.132),wear*.72);'), M(1, 'vec3 sq=texture2D(tSoil,vW.xz*.2).rgb/vec3(.30,.225,.13); diffuseColor.rgb*=sq*(.72+.5*vn(vW.xz*.8));')];
  const out = []; for (const t of tiles.values()) t.forEach((b, i) => { if (!b.i.length) return; const m = b.mesh(mats[i]); m.receiveShadow = true; m.renderOrder = i === 3 ? 0 : i + 1; scene.add(m); out.push(m); }); return out;
}

// ---------- walls you can bump into
export function hashWall(a, q, lo, hi) {                              // lo, hi: a wall that only counts between two heights, such as the rail of a bridge
  const s = lo === undefined ? [a[0], a[1], q[0], q[1]] : [a[0], a[1], q[0], q[1], lo, hi], x0 = Math.floor((Math.min(a[0], q[0]) - 2) / 20), x1 = Math.floor((Math.max(a[0], q[0]) + 2) / 20), z0 = Math.floor((Math.min(a[1], q[1]) - 2) / 20), z1 = Math.floor((Math.max(a[1], q[1]) + 2) / 20);
  for (let X = x0; X <= x1; X++) for (let Z = z0; Z <= z1; Z++) { const k = X * 100003 + Z; let L = W.wallHash.get(k); if (!L) W.wallHash.set(k, L = []); L.push(s); }
}
export function hitWalls(x, z, r, y) {                                // push a circle out of the nearest wall
  let best = null, r2 = r * r; const L = W.wallHash.get(Math.floor(x / 20) * 100003 + Math.floor(z / 20)); if (L) for (let i = 0; i < L.length; i++) {
    const s = L[i]; if (s.length > 4 && !(y > s[4] && y < s[5])) continue; const dx = s[2] - s[0], dz = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz))), px = x - s[0] - dx * t, pz = z - s[1] - dz * t, d2 = px * px + pz * pz;
    if (d2 > r2) continue; const d = Math.hypot(px, pz); if (d < r && (!best || d < best.d)) { r2 = d2 * 1.000001; best = { d, nx: px / (d || 1), nz: pz / (d || 1), push: r - d }; }
  } return best;
}

// ---------- trees, lamps, parked cars: only the ones around the player are drawn
const DUMMY = new THREE.Object3D(), TC = new THREE.Color();
const IM = new THREE.Matrix4();
export class Near {
  // far, D: a simpler model for beyond D metres, chosen anew for every picture
  constructor(scene, geo, mat, items, R, cap, place, tint, shadow = true, far = null, D = 0) {
    Object.assign(this, { items, R, place, tint, x: 1e9, z: 1e9, hash: new Map() });
    items.forEach((t, i) => { const k = Math.floor(t[0] / 100) * 1009 + Math.floor(t[1] / 100); (this.hash.get(k) || this.hash.set(k, []).get(k)).push(i); });
    this.m = new THREE.InstancedMesh(geo, mat, 1); this.crowd = new Crowd(this.m, cap, !!tint, far, D); this.crowd.start(W.renderer.getContext()); this.crowd.show(shadow); this.m.count = 0; this.cap = cap; this.live = []; scene.add(this.m);
  }
  update(x, z, force) {
    const R = this.fn ? this.fn() : this.R * (this.full ? 1 : W.quality ?? 1), step = this.fn ? 25 : Math.min(25, R * .1); if (!force && Math.hypot(x - this.x, z - this.z) < step) return false; this.x = x; this.z = z;
    const c = Math.ceil(R / 100), X = Math.floor(x / 100), Z = Math.floor(z / 100); const near = []; this.live.length = 0;
    for (let i = -c; i <= c; i++) for (let j = -c; j <= c; j++) for (const id of this.hash.get((X + i) * 1009 + Z + j) || []) {
      const t = this.items[id]; if (t.gone) continue; const D = Math.hypot(t[0] - x, t[1] - z); if (D > R) continue;
      near.push([D, id]);
    }
    // 14: the camera stands behind the player, and the list may be a few pictures late
    near.sort((a, b) => a[0] - b[0]); let n = Math.min(near.length, this.cap); if (!this.fn) this.crowd.F = (near.length > n ? near[n][0] : R) - step - 14; near.length = n; near.forEach(([, id], i) => { const t = this.items[id]; this.place(DUMMY, t, id); DUMMY.updateMatrix(); this.crowd.set(i, DUMMY.matrix, this.tint && TC.set(this.tint(t, id))); this.live.push(t); });
    this.m.count = this.crowd.n = n; return true;
  }
}
export const CARC = ['#f1f1ee', '#e9e9e6', '#c9ccd0', '#8d9299', '#3b3e44', '#a3232a', '#27466f', '#d8d3c4', '#5c6b52', '#f4f4f2'];
export const KINDN = ['hatch', 'suv', 'pickup', 'sedan', 'van', 'tnote'];
// what stands where, seen from above, 2 or 4 m to the pixel. red: inside a building, green: something paved or a wall close by, blue: near homes. Answers 1 inside, 2 paved, 4 near homes, 8 paved or kept (lawns, pools), 16 paved apart from the strip round each house
const siteGrid = () => { const m = W.phone ? 4 : 2.5; return [m, W.gx0, W.gz0, Math.ceil((W.nx - 1) * W.G / m), Math.ceil((W.nz - 1) * W.G / m)]; };
function siteMask() {
  const [m, x0, z0, w, h] = siteGrid(), cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d', { willReadFrequently: true }), path = p => { c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); }, B = W.buildings.map(b => ring(b.slice(3)));
  c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.setTransform(1 / m, 0, 0, 1 / m, -x0 / m, -z0 / m); c.globalCompositeOperation = 'lighter'; c.lineJoin = 'round'; c.fillStyle = '#00f'; for (const p of B) c.fillRect(p[0][0] - 28, p[0][1] - 28, 56, 56);
  c.fillStyle = c.strokeStyle = '#0f0'; for (const a of W.areas) if ([5, 6, 7, 8, 9, 10, 11].includes(a[0])) { path(ring(a.slice(1))); c.lineWidth = 3; c.closePath(); c.fill(); c.stroke(); } c.lineCap = 'round'; for (const e of W.edges) { path(e.p); c.lineWidth = e.w + (e.c <= 4 ? 7 : 3.5); c.stroke(); } c.lineCap = 'butt'; c.strokeStyle = '#006400'; for (const p of B) { path(p); c.closePath(); c.lineWidth = 3.4; c.stroke(); }
  // a faint green, too weak to count as paved: watered lawns and the surrounds of pools, where nothing grows wild
  c.fillStyle = c.strokeStyle = '#001800'; for (const i in HOTELS) if (B[i]) { path(B[i]); c.closePath(); c.lineWidth = 48; c.stroke(); } for (const a of W.areas) if (a[0] === 1 || a[0] === 10) { path(ring(a.slice(1))); c.closePath(); if (a[0] === 1) c.fill(); else { c.lineWidth = 16; c.stroke(); } }
  c.fillStyle = '#f00'; for (const p of B) { path(p); c.closePath(); c.fill(); } const d = c.getImageData(0, 0, w, h).data, A = new Uint8Array(w * h); cv.width = 1; for (let i = 0, k = 0; i < A.length; i++, k += 4) A[i] = (d[k + 1] > 224 ? 16 : 0) + (d[k] > 200 ? 1 : 0) + (d[k + 1] > 90 ? 2 : 0) + (d[k + 2] > 120 ? 4 : 0) + (d[k + 1] > 14 ? 8 : 0); return A;
}
export const siteMap = () => W.site ||= (() => { const [m, x0, z0, w, h] = siteGrid(), A = W.siteA ||= siteMask(); return (x, z) => { const i = Math.floor((x - x0) / m), j = Math.floor((z - z0) / m); return i < 0 || j < 0 || i >= w || j >= h ? 3 : A[j * w + i]; }; })();
// trees and bushes in gardens, yards and on open land, which the map does not know: [x, z, kind]
function gardens(have, site) {
  const G = new Map(), C = 5, key = (x, z) => Math.floor(x / C) * 100003 + Math.floor(z / C), taken = (x, z, r) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of G.get(key(x + i * C, z + j * C)) || []) if (Math.hypot(q[0] - x, q[1] - z) < r) return true; return false; }, add = q => { const k = key(q[0], q[1]); (G.get(k) || G.set(k, []).get(k)).push(q); }; have.forEach(add);
  const out = [], HOME = [[11, .27], [10, .35], [7, .57], [6, .71], [12, .81], [2, .87], [8, .92], [9, .95], [5, .985], [4, 1]], WILD = [[11, .55], [6, .80], [5, .90], [7, 1]], S = 10.5; let n = 0;
  for (let z = W.gz0 + 40; z < W.gz0 + (W.nz - 2) * W.G; z += S) for (let x = W.gx0 + 40; x < W.gx0 + (W.nx - 2) * W.G; x += S) { n++; const X = x + rnd(n, 3) * S, Z = z + rnd(n, 4) * S, s = site(X, Z), home = s & 4; if (s & 3 || offRoad(X, Z) < .8) continue; const grove = Math.sin(X * .011 + 1.7) * Math.cos(Z * .013) + Math.sin(X * .031 - Z * .027) * .5; if (rnd(n, 5) > (home ? .62 : grove > .55 ? .5 : .11)) continue;
    const h = rnd(n, 6), kind = (home ? HOME : WILD).find(q => h < q[1])[0], big = kind === 7 || kind === 5 || kind === 6 || kind === 4; if (big && (site(X + 2.5, Z) | site(X - 2.5, Z) | site(X, Z + 2.5) | site(X, Z - 2.5)) & 3) continue; if (!isLand(X, Z) || !isLand(X + 6, Z) || !isLand(X, Z + 6) || !isLand(X - 6, Z) || !isLand(X, Z - 6) || taken(X, Z, big ? 3.6 : 2.2) || hitWalls(X, Z, .8) || W.kept?.has(Math.floor(X) * 100003 + Math.floor(Z))) continue; const q = [X, Z, kind]; add(q); out.push(q); }
  return out;
}
// the models of the traffic and the parked cars ask nothing of the map: main.js has them made while it waits for the houses
const MODELS = {}, model = (k, low = false) => MODELS[k + low] ||= vehicle(k, low);
export async function buildModels(turn) { for (const k of ['bus', 'taxi', ...KINDN]) for (const low of [false, true]) { model(k, low); await turn(); } }
export function buildProps(scene) {
  const V = (o = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, ...o });
  const cyl = (a, b, h, s = 6) => new THREE.CylinderGeometry(a, b, h, s, 1, true), ico = r => new THREE.IcosahedronGeometry(r, 1);
  const lump = (r, s) => { const g = ico(r), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = .8 + .4 * rnd(Math.round(p.getX(i) * 50) + s, Math.round(p.getY(i) * 50) + Math.round(p.getZ(i) * 50) * 3); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); return g; };
  { const site = siteMap(), L = W.trees.map(q => [q[0] / 10, q[1] / 10, q[2], q[3]]).filter(q => q[3] || offRoad(q[0], q[1]) > .3 && !(site(q[0], q[1]) & 1)); const T = plantTrees(scene, W.renderer, [...L, ...gardens(L, site)].filter(q => !W.raceway?.(q[0], q[1])), { Near, y: groundH, rnd, phone: W.phone }); W.near.push(...T); W.farTrees = T.far; }
  // street lamps
  // each one stands on the pavement behind the kerb: spots that fall on another carriageway or a junction move across the street or are left out
  const lamps = [], lampAt = new Map(), cell = (x, z) => Math.floor(x / 12) * 10007 + Math.floor(z / 12), crowded = (x, z) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of lampAt.get(cell(x + i * 12, z + j * 12)) || []) if (Math.hypot(q[0] - x, q[1] - z) < 12) return true; return false; };
  const stand = (x, z, nx, nz, w, pad) => { let r = null; for (let o = w / 2 + pad + .4; o < w / 2 + pad + 2.7; o += .2) { const X = x + nx * o, Z = z + nz * o; if (offRoad(X, Z) < .38 || hitWalls(X, Z, .22) || !isLand(X, Z)) continue; if (W.up(X, Z) > .25) return [X, Z]; r ||= [X, Z]; } return r; };
  for (const e of W.edges) if (e.c <= 4 && e.len > 25 && !e.hw && !e.deck && !W.paved?.(e)) for (let d = 12; d < e.len - 8; d += e.c <= 3 ? 30 : 42) {
    const [a, b] = cut(e.p, e.cum, d, d + .5), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; offRoad(...a); const pad = W.inDist(...e.p[e.p.length >> 1]) ? .85 : 0;
    let s = 1, q = stand(a[0], a[1], nx, nz, e.w, pad); if (!q) { s = -1; q = stand(a[0], a[1], -nx, -nz, e.w, pad); } if (!q || crowded(...q)) continue;
    lamps.push([q[0], q[1], Math.atan2(nx * s, nz * s)]); const k = cell(...q); (lampAt.get(k) || lampAt.set(k, []).get(k)).push(q);
  }
W.lamps = lamps;
  const dk = '#3c4146'; const lg = merge([[cyl(.055, .085, 7, 10), dk, at(0, 3.5, 0)], [cyl(.11, .13, 1, 10), dk, at(0, .5, 0)], [cyl(.035, .045, 1.9, 8), dk, at(0, 7.1, -.85, Math.PI / 2 - .12)], [new THREE.BoxGeometry(.3, .07, .72), '#54595e', at(0, 7.2, -1.95, -.05)], [new THREE.BoxGeometry(.22, .02, .56), '#f4f0df', at(0, 7.155, -1.95, -.05)]]);
  const lp = (d, q) => { d.position.set(q[0], groundH(q[0], q[1]) + (W.up(q[0], q[1]) > .25 ? .28 : 0), q[1]); d.rotation.set(0, q[2], 0); d.scale.set(1, 1, 1); };
  W.near.push(new Near(scene, lg, V(), lamps, 380, 900, lp));
  const gc = document.createElement('canvas'); gc.width = gc.height = 128; const gx = gc.getContext('2d'), gr = gx.createRadialGradient(64, 64, 2, 64, 64, 64); gr.addColorStop(0, 'rgba(255,226,180,1)'); gr.addColorStop(.07, 'rgba(255,214,150,.75)'); gr.addColorStop(.2, 'rgba(255,190,110,.16)'); gr.addColorStop(.5, 'rgba(255,180,100,.04)'); gr.addColorStop(1, 'rgba(255,170,90,0)'); gx.fillStyle = gr; gx.fillRect(0, 0, 128, 128);
  const pool = new THREE.PlaneGeometry(15, 15).rotateX(-Math.PI / 2).translate(0, .03, -2.4), bulb = new THREE.PlaneGeometry(1.5, 1.5).translate(0, 6.95, -1.9), bulb2 = bulb.clone().translate(0, 0, 1.9).rotateY(Math.PI / 2).translate(0, 0, -1.9);
  W.glow = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(gc), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: .55, fog: false }); W.glowTex = W.glow.map;
  W.glowN = [bulb, bulb2].map(g => { const n = new Near(scene, g, W.glow, lamps, 330, 700, lp, null, false); W.near.push(n); return n; });
  // rooftop solar water heaters, on almost every roof in Cyprus
  const hg = merge([[new THREE.BoxGeometry(1.9, .06, 1.3), '#1d2b3d', at(0, .75, .3, .7)], [cyl(.28, .28, 1.7, 10).rotateZ(Math.PI / 2), '#e9eaea', at(0, 1.45, -.4)], [new THREE.BoxGeometry(.06, 1.4, .06), '#9aa', at(-.7, .7, -.4)], [new THREE.BoxGeometry(.06, 1.4, .06), '#9aa', at(.7, .7, -.4)]]);
  W.near.push(new Near(scene, hg, V(), W.heaters.map(h => [h[0], h[2], h[1]]), 330, 1800, (d, q) => { d.position.set(q[0], q[2], q[1]); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); }));
  W.parked = W.parked.filter(q => offRoad(q[0] / 10, q[1] / 10) > 0);
  // painted bays under parked cars
  W.near.push(new Near(scene, merge([[new THREE.PlaneGeometry(.1, 4.9).rotateX(-Math.PI / 2), '#e9e8e2', at(-1.25, 0, 0)], [new THREE.PlaneGeometry(.1, 4.9).rotateX(-Math.PI / 2), '#e9e8e2', at(1.25, 0, 0)]]), V({ polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -20 }), W.parked.map(q => [q[0] / 10, q[1] / 10, -q[2] / 100 - Math.PI / 2]), W.phone ? 230 : 300, 700, (d, q) => { d.position.set(q[0], groundH(q[0], q[1]) + .05, q[1]); d.rotation.set(0, q[2], 0); d.scale.set(1, 1, 1); }, null, false));
  // soft dark patch where a car meets the ground
  { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'); x.fillStyle = 'rgba(0,0,0,.075)'; for (let i = 0; i < 14; i++) { x.beginPath(); x.roundRect(4 + i * 1.35, 4 + i * 1.35, 56 - i * 2.7, 120 - i * 2.7, 14 - i * .7); x.fill(); } W.blobMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: 0x0a0d14, transparent: true, opacity: .85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -40 }); W.blobGeo = new THREE.PlaneGeometry(3.1, 6.3).rotateX(-Math.PI / 2).translate(0, .03, 0);
    W.near.push(new Near(scene, W.blobGeo, W.blobMat, W.parked.map(q => [q[0] / 10, q[1] / 10, -q[2] / 100 - Math.PI / 2]), W.phone ? 130 : 200, 400, (d, q) => { d.position.set(q[0], groundH(q[0], q[1]) + .05, q[1]); d.rotation.set(0, q[2], 0); d.scale.set(1, 1, 1); }, null, false)); }
  // parked cars
  W.makeCarMat = paint;
  W.kindGeo = { bus: model('bus'), taxi: model('taxi') }; W.kindFar = { bus: model('bus', true), taxi: model('taxi', true) }; W.parkedNear = [];
  const nt = j => rnd(j, 7) < .55 ? 5 : 0;                              // more than half of the small cars are Notes
  KINDN.forEach((k, i) => { W.kindGeo[k] = model(k); const cm = paint(k); const L = W.parked.map((q, j) => Object.assign([q[0] / 10, q[1] / 10, -q[2] / 100 - Math.PI / 2 + (j % 2) * Math.PI, [nt(j), nt(j), nt(j), 3, 1, 1, 2, rnd(j, 5) < .5 ? 4 : 3][q[3] % 8]], { id: j, color: CARC[Math.floor(rnd(j, 6) * CARC.length)] })).filter(q => q[3] === i).map(q => { if (k === 'van') q.color = '#ecebe6'; return q; }), pl = (d, q) => { d.position.set(q[0], groundH(q[0], q[1]) + .05, q[1]); d.rotation.set(0, q[2], 0); d.scale.set(1, 1, 1); };
    const n = new Near(scene, W.kindGeo[k], cm, L, W.phone ? 270 : 460, 400, pl, q => q.color, true, W.kindFar[k] = model(k, true), W.phone ? 42 : 70); n.full = true; W.near.push(n); W.parkedNear.push(n); });
}
// a few lists for each picture, so that no picture has to wait for all of them; after a jump all at once
export function updateNear(x, z, force) { let k = 0; for (const n of W.near) { const far = Math.hypot(x - n.x, z - n.z) > 60; if (n.update(x, z, force) && !far && !force && ++k > 7) break; } }

// ---------- shop signs with the real names, drawn as you get close
const SC = ['#b23a2e', '#1d5fa8', '#2f3e55', '#6b4a2d', '#1f7a5c'], NONE = new THREE.Matrix4().makeScale(0, 0, 0);
export class Signs {
  // all of them in one draw: the pictures lie one behind the other in a single texture, and each sign knows its layer
  constructor(scene) {
    const n = W.phone ? 50 : 120, k = this.k = W.phone ? .5 : 1, w = 512 * k, h = 96 * k, c = document.createElement('canvas'); c.width = w; c.height = h; this.pen = c.getContext('2d', { willReadFrequently: true }); this.on = new Map(); this.far = W.phone ? 150 : 260; this.free = Array.from({ length: n }, (_, i) => n - 1 - i);
    const t = this.t = new THREE.DataArrayTexture(new Uint8Array(w * h * 4 * n), w, h, n); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    const g = new THREE.BoxGeometry(1, 1, .12), m = new THREE.MeshLambertMaterial({ emissive: 0xffffff, emissiveIntensity: 0 }); g.setAttribute('layer', new THREE.InstancedBufferAttribute(new Float32Array(n).map((_, i) => i), 1));
    m.onBeforeCompile = s => { s.uniforms.tSign = { value: t }; s.vertexShader = 'attribute float layer;varying vec3 vSign;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvSign=vec3(uv.x,1.-uv.y,layer);');
      s.fragmentShader = 'precision highp sampler2DArray;uniform sampler2DArray tSign;varying vec3 vSign;\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec3 sign_=texture(tSign,vSign).rgb; diffuseColor.rgb*=sign_;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=sign_;'); };
    this.m = new THREE.InstancedMesh(g, m, n); this.m.instanceMatrix.array.fill(0); this.m.frustumCulled = false; scene.add(this.m); this.pool = [this.m];
  }
  hide(o) { this.m.setMatrixAt(o, NONE); this.m.instanceMatrix.needsUpdate = true; this.free.push(o); }
  update(x, z) {
    for (const [s, o] of this.on) if (Math.hypot(s[1] / 10 - x, s[2] / 10 - z) > this.far * 1.12) { this.on.delete(s); this.hide(o); }
    const D = s => Math.hypot(s[1] / 10 - x, s[2] / 10 - z), L = W.signs.filter(s => !s.hide && !this.on.has(s) && D(s) < this.far).sort((a, b) => D(a) - D(b)); let n = 0;
    for (const s of L) { if (n > (D(s) < 90 ? 3 : 1)) break; if (!this.free.length) { let w = null; for (const [q, o] of this.on) if (!w || D(q) > D(w[0])) w = [q, o]; if (D(w[0]) < D(s) + 20) break; this.on.delete(w[0]); this.free.push(w[1]); } const X = s[1] / 10, Z = s[2] / 10, o = this.free.pop(), g = this.pen, { width: pw, height: ph } = g.canvas; n++; g.setTransform(this.k, 0, 0, this.k, 0, 0);
      g.fillStyle = SC[s[5]]; g.fillRect(0, 0, 512, 96); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; let f = 54; do g.font = `700 ${f}px Saira, Arial`; while (g.measureText(s[0]).width > 480 && (f -= 3) > 16); g.fillText(s[0], 256, 50); this.t.image.data.set(g.getImageData(0, 0, pw, ph).data, o * pw * ph * 4); this.t.addLayerUpdate(o); this.t.needsUpdate = true;
      const w = s[4] / 10; DUMMY.position.set(X, groundH(X, Z) + 3.25, Z); DUMMY.rotation.set(0, s[3] / 100, 0); DUMMY.scale.set(w, w * .1875, 1); DUMMY.updateMatrix(); this.m.setMatrixAt(o, DUMMY.matrix); this.m.instanceMatrix.needsUpdate = true; this.on.set(s, o); }
  }
}

// ---------- landmarks modelled by hand
export const LAND = {
  castle: [-1103, 1366], light: [-1118, 442], odeon: [-1083, 637], kolones: [-852, 932], tombs: [-1290, -1090], chryso: [-455, 935], stadium: [1922, -355], town: [363, -912],
};
export function buildLandmarks(scene) {
  const add = (parts, x, z, ry = 0, dy = 0) => { const m = new THREE.Mesh(merge(parts), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.position.set(x, groundH(x, z) + dy, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, s = 16) => new THREE.CylinderGeometry(a, b, h, s), solid = (x, z, w, d, r) => { const c = Math.cos(r), s = Math.sin(r), P = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]); P.forEach((p, i) => hashWall(p, P[(i + 1) % 4])); };
  { // lighthouse
    const [x, z] = LAND.light, w = '#f3f1ea'; add([[cyl(2.1, 3.1, 15, 20), w, at(0, 7.5, 0)], [cyl(2.9, 2.9, .5, 20), w, at(0, 15.2, 0)], [cyl(1.5, 1.5, 2.4, 12), '#bfe0ea', at(0, 16.6, 0)], [new THREE.ConeGeometry(1.9, 1.5, 12), '#b8382f', at(0, 18.5, 0)], [box(9, 3.6, 6), w, at(-6, 1.8, 0)], [box(9.4, .3, 6.4), '#b5653f', at(-6, 3.7, 0)]], x, z); solid(x, z, 6, 6, 0); solid(x - 6, z, 9, 6, 0);
    W.beam = new THREE.Mesh(new THREE.ConeGeometry(9, 130, 20, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 65), new THREE.MeshBasicMaterial({ color: 0xfff2cf, transparent: true, opacity: .1, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); W.beam.position.set(x, groundH(x, z) + 16.6, z); scene.add(W.beam);
  }
  { const L = [], c = ['#d8c7a0', '#cbb88e']; for (let i = 0; i < 11; i++) L.push([new THREE.CylinderGeometry(9 + i * 1.5, 9 + i * 1.5, .55, 40, 1, true, -Math.PI / 2, Math.PI), c[1], at(0, .27 + i * .5, 0)], [new THREE.RingGeometry(9 + i * 1.5, 10.5 + i * 1.5, 40, 1, 0, Math.PI).rotateX(-Math.PI / 2).rotateY(Math.PI), c[i % 2], at(0, .5 + i * .5, 0)]); L.push([box(26, 1, 4), c[0], at(0, .5, -6)]); add(L, ...LAND.odeon, -2.2); }
  const col1 = (L, x, z, h, c = '#d9c9a5') => L.push([cyl(.32, .38, h, 10), c, at(x, h / 2, z)], [box(1, .3, 1), c, at(x, h, z)], [box(1.1, .3, 1.1), c, at(x, .15, z)]);
  { const L = []; for (let i = 0; i < 9; i++) col1(L, rnd(i, 1) * 40 - 20, rnd(i, 2) * 40 - 20, 1.6 + rnd(i, 3) * 3.4); for (let i = 0; i < 26; i++) L.push([box(1 + rnd(i, 4) * 3, .5 + rnd(i, 5), .8), '#c2ad82', at(rnd(i, 6) * 46 - 23, .3, rnd(i, 7) * 46 - 23, 0, rnd(i, 8) * 3)]); add(L, ...LAND.kolones); }
  { const L = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (i % 3 === 0 || j % 3 === 0) col1(L, i * 3.4 - 5.1, j * 3.4 - 5.1, 4.2, '#cdb27c'); for (const s of [-1, 1]) { L.push([box(12, .8, 1.2), '#cdb27c', at(0, 4.7, s * 5.1)], [box(1.2, .8, 12), '#cdb27c', at(s * 5.1, 4.7, 0)], [box(19, 3.4, 1), '#b99a63', at(0, 1.7, s * 9.5)], [box(1, 3.4, 9), '#b99a63', at(s * 9.5, 1.7, -5)]); } add(L, ...LAND.tombs); }
  W.boats = [];
}
