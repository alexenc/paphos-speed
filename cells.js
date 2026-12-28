// The city as a few very large meshes. Everything that stands still is cut into cells of 140 to 175 m. Each picture, and each shadow map, asks for the
// cells it can see, nearest first, in a single call to the graphics card (WEBGL_multi_draw). Beyond 700 m whole blocks of 560 m are drawn in one piece,
// from a second list that holds only the parts thicker than 12 cm. Inside a cell the big walls come first and the small parts
// last, so a cell far away simply stops before the parts that would be thinner than half a pixel.
// Facades are also packed: 20 bytes per corner instead of 52. What a whole wall has in common (paint, kind of wall, measurements) is kept once, in a table.
import * as THREE from './three.js';

const STEP = [.03, .06, .12, .25, .5, 1], NC = STEP.length + 1;            // classes by the thinner side of a part, in metres; the last class is always drawn
const Q = 512, TX = 26, CELL = 175, BLOCK = 560, SPLIT = 700, THICK = 4, FAR = { value: 1e9 };                           // 512 steps to the metre: 1 mm at most between the plan and the model
export const cellFar = FAR;                                               // cells further away than this are not drawn
export const stats = { cells: 0, drawn: 0 };

// ---------- the table: 8 numbers per entry. colour r g b, code (kind of wall and square of the map), seed, and three measurements
const T = { n: 0, a: new Float32Array(8 * 4096), h: new Int32Array(16384).fill(-1), last: -1 }, F8 = new Float32Array(8), I8 = new Int32Array(F8.buffer);
export const table = { value: null };
function entry() {
  const a = T.a; let k = T.last; if (k >= 0) { const o = k * 8; if (a[o] === F8[0] && a[o + 1] === F8[1] && a[o + 2] === F8[2] && a[o + 3] === F8[3] && a[o + 4] === F8[4] && a[o + 5] === F8[5] && a[o + 6] === F8[6] && a[o + 7] === F8[7]) return k; }
  let h = 0; for (let i = 0; i < 8; i++) h = Math.imul(h ^ I8[i], 0x9E3779B1) ^ (h >>> 15); h ^= h >>> 13; let m = T.h.length - 1, p = h & m;
  for (; (k = T.h[p]) >= 0; p = p + 1 & m) { const o = k * 8; if (a[o] === F8[0] && a[o + 1] === F8[1] && a[o + 2] === F8[2] && a[o + 3] === F8[3] && a[o + 4] === F8[4] && a[o + 5] === F8[5] && a[o + 6] === F8[6] && a[o + 7] === F8[7]) return T.last = k; }
  k = T.n++; if (k * 8 + 8 > T.a.length) { const b = new Float32Array(T.a.length * 2); b.set(T.a); T.a = b; } T.a.set(F8, k * 8); T.h[p] = k;
  if (T.n * 2 > T.h.length) { const H = T.h = new Int32Array(T.h.length * 4).fill(-1), A = new Int32Array(T.a.buffer); m = H.length - 1; for (let j = 0; j < T.n; j++) { let g = 0; for (let i = 0; i < 8; i++) g = Math.imul(g ^ A[j * 8 + i], 0x9E3779B1) ^ (g >>> 15); g ^= g >>> 13; let q = g & m; while (H[q] >= 0) q = q + 1 & m; H[q] = j; } }
  return T.last = k;
}

const GROW = matchMedia('(pointer: coarse)').matches ? 1.6 : 3;            // a phone can't spare the memory, a computer saves the time for copying
// Arrays that became too small are used again by the next one that grows to that size. Left as rubbish they filled three times the memory of the city, more than a phone has
const POOL = new Map(), poolOf = (T, n) => { const k = T.name + n; return POOL.get(k) || POOL.set(k, []).get(k); };
export const spare = a => { if (a) poolOf(a.constructor, a.length).push(a); }, grow = (a, n) => { const b = poolOf(a.constructor, n).pop() || new a.constructor(n); b.set(a); spare(a); return b; }, dropSpare = () => POOL.clear();
const CUT = new Uint8Array(256); for (const k of [12, 47, 49, 50]) CUT[k] = 1;                                    // railings and grilles with holes: they go into a mesh of their own, so that solid walls can hide things early
// takes the same calls as Buf in world.js
export class Wall {
  constructor(one = false) {                                              // one: everything in here is a single cell
    this.one = one; this.near = false; this.capV = 256; this.capT = 512; this.n = 0; this.p = new Int16Array(1024); this.t = new Float32Array(512); this.m = new Int8Array(1024); this.nt = 0; this.x = new Uint32Array(1536); this.w = new Uint16Array(512); this.c = []; this.cm = new Map(); this.ring = new Float32Array(68 * 3); this.hole = 0; const S = this, H = [0, 0, 0]; let q = 0;
    this.i = { get length() { return S.nt * 3 + q; }, push(...v) { for (const k of v) { H[q++] = k; if (q === 3) { q = 0; S.tri(H[0], H[1], H[2], NC - 1); } } } };
  }
  v(x, y, z, nx, ny, nz, c, f, d) {
    const n = this.n++, X = Math.round(x * Q), Y = Math.round(y * Q), Z = Math.round(z * Q), tx = X >> 16, ty = Y >> 16, tz = Z >> 16; if (n >= this.capV) { const k = this.capV = this.capV * GROW | 0; this.p = grow(this.p, k * 4); this.m = grow(this.m, k * 4); this.t = grow(this.t, k * 2); }
    F8[0] = Math.min(1, c[0]); F8[1] = Math.min(1, c[1]); F8[2] = Math.min(1, c[2]); F8[3] = f[2] + 64 * (tx + TX) + 4096 * (tz + 32) + 262144 * (ty + 1); F8[4] = f[3]; F8[5] = d[0]; F8[6] = d[1]; F8[7] = d[2]; const id = entry(), k = n * 4, p = this.p, m = this.m;
    p[k] = (X & 65535) - 32768; p[k + 1] = (Y & 65535) - 32768; p[k + 2] = (Z & 65535) - 32768; p[k + 3] = (id & 65535) - 32768; m[k] = nx * 127; m[k + 1] = ny * 127; m[k + 2] = nz * 127; m[k + 3] = (id >> 16) - 128; this.t[n * 2] = f[0]; this.t[n * 2 + 1] = f[1];
    const r = (n & 63) * 3; this.ring[r] = x; this.ring[r + 1] = y; this.ring[r + 2] = z; this.hole = CUT[f[2]] || 0; return n;
  }
  slot(i, s) {                                                            // where the position of corner i can be read: the last 64 are at hand, older ones are unpacked into slot s
    if (this.n - i <= 64) return (i & 63) * 3; const r = (64 + s) * 3, k = i * 4, id = this.p[k + 3] + 32768 + (this.m[k + 3] + 128) * 65536, q = T.a[id * 8 + 3]; this.ring[r] = ((Math.floor(q / 64) % 64 - TX) * 65536 + this.p[k] + 32768) / Q; this.ring[r + 1] = ((Math.floor(q / 262144) - 1) * 65536 + this.p[k + 1] + 32768) / Q; this.ring[r + 2] = ((Math.floor(q / 4096) % 64 - 32) * 65536 + this.p[k + 2] + 32768) / Q; return r;
  }
  cell(a, b, c, d) {                                                      // the cell this part belongs to; its size grows with it
    const R = this.ring, A = this.slot(a, 0), B = this.slot(b, 1), C = this.slot(c, 2), D = this.slot(d, 3), x = (R[A] + R[C]) / 2, z = (R[A + 2] + R[C + 2]) / 2, k = this.one ? 0 : Math.floor(x / CELL) * 4096 + Math.floor(z / CELL); let i = this.cm.get(k); if (i === undefined) { this.cm.set(k, i = this.c.length); this.c.push([1e9, 1e9, 1e9, -1e9, -1e9, -1e9]); }
    const q = this.c[i]; for (const o of [A, B, C, D]) { const X = R[o], Y = R[o + 1], Z = R[o + 2]; if (X < q[0]) q[0] = X; if (Y < q[1]) q[1] = Y; if (Z < q[2]) q[2] = Z; if (X > q[3]) q[3] = X; if (Y > q[4]) q[4] = Y; if (Z > q[5]) q[5] = Z; } return i;
  }
  put(a, b, c, w) { const n = this.nt++; if (n >= this.capT) { const k = this.capT = this.capT * GROW | 0; this.w = grow(this.w, k); this.x = grow(this.x, k * 3); } const o = n * 3; this.x[o] = a; this.x[o + 1] = b; this.x[o + 2] = c; this.w[n] = w; }
  tri(a, b, c, k) { this.put(a, b, c, this.cell(a, b, c, c) << 4 | this.hole << 3 | k); }
  quad(a, b, c, d) {
    let k = NC - 1; if (this.n - a <= 64 && b === a + 1 && c === a + 2 && d === a + 3) { const R = this.ring, A = (a & 63) * 3, B = (b & 63) * 3, C = (c & 63) * 3, e = (R[A] - R[B]) ** 2 + (R[A + 1] - R[B + 1]) ** 2 + (R[A + 2] - R[B + 2]) ** 2, f = (R[C] - R[B]) ** 2 + (R[C + 1] - R[B + 1]) ** 2 + (R[C + 2] - R[B + 2]) ** 2, s = Math.min(e, f); for (k = 0; k < NC - 1 && s > STEP[k] * STEP[k]; k++);
      if (k < CITY.least && (k < 3 || Math.max(e, f) < 5) && !this.hole && this.n - a === 4) { this.n = a; return; } }                                          // a phone leaves the thinnest parts out
    const w = this.cell(a, b, c, d) << 4 | this.hole << 3 | k; this.put(a, b, c, w); this.put(a, c, d, w);
  }
  mesh() { return CITY.add(this); }
}

// ---------- choosing and drawing
const FR = new THREE.Frustum(), PM = new THREE.Matrix4(); let ord = new Float64Array(1024); const FL = new Float64Array(24);
const LAST = new Float64Array(32); let ofWhom = null;                     // the same view is asked for by every kind of thing in turn
const planes = cam => { const a = cam.projectionMatrix.elements, b = cam.matrixWorldInverse.elements; let k = cam === ofWhom ? 0 : 99; for (; k < 16; k++) if (LAST[k] !== a[k] || LAST[k + 16] !== b[k]) break; if (k === 16) return; ofWhom = cam; for (k = 0; k < 16; k++) { LAST[k] = a[k]; LAST[k + 16] = b[k]; }
  const P = FR.setFromProjectionMatrix(PM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)).planes; for (let j = 0, o = 0; j < 6; j++) { const p = P[j]; FL[o++] = p.normal.x; FL[o++] = p.normal.y; FL[o++] = p.normal.z; FL[o++] = p.constant; } };
// s: list of cells as flat numbers [x, y, z, r, start, n0..n6] where n are triangle counts up to and including each class, thick ones first
const W1 = 5 + NC;
export class Cells extends THREE.Mesh {
  constructor(geo, mat) { super(geo, mat); this.isBatchedMesh = true; this.colorTexture = this._colorsTexture = null; this._multiDrawInstances = null; this._multiDrawStarts = new Int32Array(0); this._multiDrawCounts = new Int32Array(0); this._multiDrawCount = 0; this.frustumCulled = false; this.matrixAutoUpdate = false; this.s = new Float32Array(0); this.own = []; this.k = .5; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); }
  list(rows, own, blocks = null) { this.blocks = blocks && new Float32Array(blocks.flat()); this.s = new Float32Array(rows.length * W1); rows.forEach((r, i) => this.s.set(r, i * W1)); this.own = own; this._multiDrawStarts = new Int32Array(rows.length); this._multiDrawCounts = new Int32Array(rows.length); stats.cells += rows.length; }
  onBeforeRender(r, scene, cam) { const h = r.getRenderTarget()?.height || r.domElement.height; this.pick(cam, cam.isPerspectiveCamera ? 2 * Math.tan(cam.fov * Math.PI / 360) / h * this.k : (cam.top - cam.bottom) / h * this.k, FAR.value); }
  onBeforeShadow(r, o, cam, light) { this.pick(light, (light.top - light.bottom) / r.getRenderTarget().height * .7, 1e9); }
  // blocks: [x, y, z, r, first cell, end of its cells, coarse row or -1]
  pick(cam, px, far) {
    planes(cam); const S = this.s, own = this.own, B = this.blocks, e = cam.matrixWorld.elements, cx = e[12], cy = e[13], cz = e[14], persp = cam.isPerspectiveCamera, st = this._multiDrawStarts, ct = this._multiDrawCounts; let k = 0;
    const seen = (A, o) => { const x = A[o], y = A[o + 1], z = A[o + 2], r = -A[o + 3]; for (let j = 0; j < 24; j += 4) if (FL[j] * x + FL[j + 1] * y + FL[j + 2] * z + FL[j + 3] < r) return false; return true; }, dist = (A, o) => { const X = A[o] - cx, Y = A[o + 1] - cy, Z = A[o + 2] - cz; return Math.max(0, Math.sqrt(X * X + Y * Y + Z * Z) - A[o + 3]); };
    if (!B) {                                                              // cells in the order of the buffer: neighbours become one piece, small gaps are drawn along
      let end = -1e9; for (let o = 0; o < S.length; o += W1) { if (!seen(S, o)) continue; const a = S[o + 4], n = S[o + W1 - 1]; if (a - end < 500) ct[k - 1] = (a + n) * 3 - st[k - 1] / 4; else { st[k] = a * 12; ct[k++] = n * 3; } end = a + n; } this._multiDrawCount = k; stats.drawn += k; return;
    }
    const n = S.length / W1; if (ord.length < n) ord = new Float64Array(n); let m = 0; const add = (i, d) => { ord[m++] = Math.floor(d * 16) * 65536 + i; };       // distance and number in one figure, so that they sort fast
    for (let b = 0; b < B.length; b += 7) {
      if (!seen(B, b)) continue; const d = persp ? dist(B, b) : 0; if (d > far) continue; if (d > SPLIT && CITY.whole) { if (B[b + 6] >= 0) add(B[b + 6], d); continue; }
      for (let i = B[b + 4], q = B[b + 5]; i < q; i++) { if (own[i].visible && seen(S, i * W1)) add(i, persp ? dist(S, i * W1) : 0); }
    }
    const L = ord.subarray(0, m); if (persp) L.sort();
    for (let j = 0; j < m; j++) { const v = L[j], i = v % 65536, o = i * W1, t = persp ? (v - i) / 1048576 * px : px; let c = NC - 1; while (c > 0 && STEP[NC - 1 - c] < t) c--; const q = S[o + 5 + c]; if (!q) continue; st[k] = S[o + 4] * 12; ct[k++] = q * 3; }
    this._multiDrawCount = k; stats.drawn += k;
  }
}

// ---------- the facades, gathered into meshes of at most a million corners
export const CITY = { whole: true, least: 0, on: [], mats: null, gl: null, scene: null, nv: 0, ni: 0, rows: [[], []], own: [[], []], far: [[], []], box: [[], []], MV: 1 << 20, MI: 5 << 20,
  // gathering (begin, add, flush, end) needs nothing of the page: town.js does it on another core, takes what `show` and `records` would get, and the page calls them
  fit(renderer, scene, solid, cut) { this.r = renderer; this.gl = renderer.getContext(); this.scene = scene; this.mats = [solid, cut]; },
  begin() { this.P = new Int16Array(this.MV * 4); this.M = new Int8Array(this.MV * 4); this.U = new Float32Array(this.MV * 2); this.X = new Uint32Array(this.MI); this.nv = this.ni = 0; },
  add(b) {
    const h = { visible: true, castShadow: true, receiveShadow: true }; if (!b.nt) return h; if (this.nv + b.n > this.MV || this.ni + b.nt * 3 > this.MI) this.flush(); if (b.n > this.MV || b.nt * 3 > this.MI) { this.MV = Math.max(this.MV, b.n); this.MI = Math.max(this.MI, b.nt * 3); this.begin(); }
    this.P.set(b.p.subarray(0, b.n * 4), this.nv * 4); this.M.set(b.m.subarray(0, b.n * 4), this.nv * 4); this.U.set(b.t.subarray(0, b.n * 2), this.nv * 2);
    const G = b.c.length * 2, cnt = new Uint32Array(G * NC), at = new Uint32Array(G * NC); for (let i = 0; i < b.nt; i++) { const w = b.w[i]; cnt[((w >> 4) * 2 + (w >> 3 & 1)) * NC + NC - 1 - (w & 7)]++; }
    for (let i = 0, s = 0; i < cnt.length; i++) { at[i] = s; s += cnt[i]; } const X = this.X, x = b.x, o0 = this.ni, v0 = this.nv; const to = at.slice(); for (let i = 0; i < b.nt; i++) { const w = b.w[i], o = o0 + to[((w >> 4) * 2 + (w >> 3 & 1)) * NC + NC - 1 - (w & 7)]++ * 3; X[o] = x[i * 3] + v0; X[o + 1] = x[i * 3 + 1] + v0; X[o + 2] = x[i * 3 + 2] + v0; }
    for (let g = 0; g < G; g++) { let s = 0; const N = []; for (let c = 0; c < NC; c++) N.push(s += cnt[g * NC + c]); if (!s) continue; const q = b.c[g >> 1], r = Math.hypot(q[3] - q[0], q[4] - q[1], q[5] - q[2]) / 2 + .01; this.rows[g & 1].push([(q[0] + q[3]) / 2, (q[1] + q[4]) / 2, (q[2] + q[5]) / 2, r, o0 / 3 + at[g * NC], ...N]); this.own[g & 1].push(h); this.far[g & 1].push(b.near ? 0 : 1); this.box[g & 1].push(q); }
    this.nv += b.n; this.ni += b.nt * 3; for (const a of [b.p, b.m, b.t, b.x, b.w]) spare(a); b.p = b.m = b.t = b.x = b.w = b.c = b.cm = null; return h;
  },
  flush() {
    if (!this.ni) return;
    // cells sorted into blocks, and the second list of indices for blocks far away
    let n2 = 0; const lists = [0, 1].map(c => {
      const R = this.rows[c], O = this.own[c], F = this.far[c], Q = this.box[c], key = R.map(q => Math.floor(q[0] / BLOCK) * 4096 + Math.floor(q[2] / BLOCK)), by = R.map((_, i) => i).sort((a, b) => key[a] - key[b] || a - b), rows = by.map(i => R[i]), own = by.map(i => O[i]), blocks = [], coarse = [];
      for (let a = 0; a < by.length;) { let e = a, q = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; const parts = []; for (; e < by.length && key[by[e]] === key[by[a]]; e++) { const w = Q[by[e]]; for (let k = 0; k < 3; k++) { q[k] = Math.min(q[k], w[k]); q[k + 3] = Math.max(q[k + 3], w[k + 3]); } if (this.whole && F[by[e]] && R[by[e]][4 + THICK] > 0) parts.push(R[by[e]]); }
        const ball = [(q[0] + q[3]) / 2, (q[1] + q[4]) / 2, (q[2] + q[5]) / 2, Math.hypot(q[3] - q[0], q[4] - q[1], q[5] - q[2]) / 2 + .01]; blocks.push([...ball, a, e, parts.length ? rows.length + coarse.length : -1]); if (parts.length) { coarse.push({ ball, parts }); for (const w of parts) n2 += w[4 + THICK]; } a = e; }
      return { rows, own, blocks, coarse };
    });
    const X = new Uint32Array(this.ni + n2 * 3); X.set(this.X.subarray(0, this.ni)); let at2 = this.ni / 3;
    for (const l of lists) { for (const { ball, parts } of l.coarse) { const w = [...ball, at2]; let n = 0; for (let c = 0; c < THICK; c++) { for (const q of parts) { const a = q[4] + (c ? q[4 + c] : 0), e = q[4] + q[5 + c]; X.set(this.X.subarray(a * 3, e * 3), at2 * 3); at2 += e - a; n += e - a; } w.push(n); } while (w.length < W1) w.push(n); l.rows.push(w); l.own.push(null); } }
    this.show({ P: this.P.subarray(0, this.nv * 4), M: this.M.subarray(0, this.nv * 4), U: this.U.subarray(0, this.nv * 2), X, nv: this.nv, lists: lists.map(({ rows, own, blocks }) => ({ rows, own, blocks })) });
    this.rows = [[], []]; this.own = [[], []]; this.far = [[], []]; this.box = [[], []]; this.nv = this.ni = 0;
  },
  show({ P, M, U, X, nv, lists }) {
    const gl = this.gl, buf = (t, a) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, a, gl.STATIC_DRAW); return b; }; this.r.resetState();
    const at = (a, type, k, size, norm) => { const q = new THREE.GLBufferAttribute(buf(gl.ARRAY_BUFFER, a), type, k, size, nv); q.normalized = !!norm; return q; }, A = { aP: at(P, gl.SHORT, 4, 2), aM: at(M, gl.BYTE, 4, 1), aU: at(U, gl.FLOAT, 2, 4) }, ix = new THREE.GLBufferAttribute(buf(gl.ELEMENT_ARRAY_BUFFER, X), gl.UNSIGNED_INT, 1, 4, X.length); gl.bindBuffer(gl.ARRAY_BUFFER, null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null); this.r.resetState();
    for (const c of [0, 1]) if (lists[c].rows.length) { const g = new THREE.BufferGeometry(); for (const k in A) g.setAttribute(k, A[k]); g.index = ix; const m = new Cells(g, this.mats[c]); m.customDepthMaterial = DEPTH; m.castShadow = m.receiveShadow = true; m.list(lists[c].rows, lists[c].own, lists[c].blocks); this.scene.add(m); this.on.push(m); }
  },
  end() { this.flush(); this.P = this.M = this.U = this.X = null; const a = new Float32Array(Math.ceil(T.n / 512) * 4096); a.set(T.a.subarray(0, T.n * 8)); this.records(a, T.n); T.a = T.h = null; dropSpare(); },
  records(a, n) { const w = 1024, h = a.length / 4 / w, t = table.value = new THREE.DataTexture(a, w, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; t.onUpdate = () => { t.image = { data: null, width: w, height: h }; }; stats.table = n; } };

const DECODE = `#undef USE_BATCHING
attribute vec4 aP,aM;attribute vec2 aU;uniform highp sampler2D tRec;vec3 cP,cN,cC;vec4 fac;vec3 fad;
void cell(){ int id=int(aP.w)+32768+(int(aM.w)+128)*65536; ivec2 q=ivec2((id&511)*2,id>>9); vec4 a=texelFetch(tRec,q,0),b=texelFetch(tRec,q+ivec2(1,0),0); int k=int(a.w); cP=vec3(ivec3((k>>6&63)-${TX},(k>>18)-1,(k>>12&63)-32)*65536+ivec3(aP.xyz)+32768)*${1 / Q}; cN=aM.xyz/127.; cC=a.rgb; fac=vec4(aU,float(k&63),b.x); fad=b.yzw; }
`;
// turns a facade material into one that reads packed corners
export function packed(m) {
  const o = m.onBeforeCompile; m.onBeforeCompile = s => { o.call(m, s); s.uniforms.tRec = table; s.vertexShader = DECODE + s.vertexShader.replace('attribute vec4 fac;attribute vec3 fad;', '').replace('vN2=normal;', 'vN2=cN;').replaceAll('vec4(position,1.)', 'vec4(cP,1.)').replace('void main() {', 'void main() { cell();').replace('#include <color_vertex>', 'vColor=cC;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal=cN;').replace('#include <begin_vertex>', 'vec3 transformed=cP;'); };
  const k = m.customProgramCacheKey; m.customProgramCacheKey = () => 'cells' + k.call(m); return m;
}
const DEPTH = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, colorWrite: false }); packed(DEPTH);

// ---------- everything else that never moves: meshes that share a material become one mesh of cells
const plainDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, colorWrite: false }); plainDepth.onBeforeCompile = s => { s.vertexShader = '#undef USE_BATCHING\n' + s.vertexShader; }; plainDepth.customProgramCacheKey = () => 'plainCells';
const unbatch = m => { if (m.userData.cells) return m; m.userData.cells = 1; const o = m.onBeforeCompile, k = m.customProgramCacheKey; m.onBeforeCompile = function (s, r) { o.call(m, s, r); s.vertexShader = '#undef USE_BATCHING\n' + s.vertexShader; }; const key = k === THREE.Material.prototype.customProgramCacheKey ? o.toString() : null; m.customProgramCacheKey = () => 'uc' + (key ?? k.call(m)); return m; };
const KIND = { Int8Array: 5120, Uint8Array: 5121, Int16Array: 5122, Uint16Array: 5123, Uint32Array: 5125, Float32Array: 5126 };
function sent(a, index) { const gl = CITY.gl, t = index ? gl.ELEMENT_ARRAY_BUFFER : gl.ARRAY_BUFFER, b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, a.array, gl.STATIC_DRAW); gl.bindBuffer(t, null); const q = new THREE.GLBufferAttribute(b, KIND[a.array.constructor.name], a.itemSize, a.array.BYTES_PER_ELEMENT, a.count); q.normalized = a.normalized; return q; }
const spread = v => { v = (v | v << 4) & 0xF0F; v = (v | v << 2) & 0x3333; return (v | v << 1) & 0x5555; }, curve = q => spread(Math.floor(q[0] / 330) + 64) | spread(Math.floor(q[2] / 330) + 64) << 1;    // neighbours on the map stay neighbours in the list
// now: send them to the graphics card at once. On a phone the first picture comes long after, and until then each would be kept twice
export function gather(scene, pickable, now = false, size = 330) {
  const by = new Map(); for (const m of scene.children) { if (!pickable(m)) continue; const g = m.geometry, k = [m.material.uuid, m.renderOrder, m.castShadow, m.receiveShadow, ...Object.keys(g.attributes).sort().map(k => k + g.attributes[k].itemSize + g.attributes[k].array.constructor.name)].join(); (by.get(k) || by.set(k, []).get(k)).push(m); }
  let gone = 0; for (const L of by.values()) {
    let nv = 0, ni = 0; for (const m of L) { nv += m.geometry.attributes.position.count; ni += m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count; } const A = {}, g0 = L[0].geometry; for (const k in g0.attributes) { const a = g0.attributes[k]; A[k] = new THREE.BufferAttribute(new a.array.constructor(nv * a.itemSize), a.itemSize, a.normalized); }
    const X = new Uint32Array(ni), rows = []; let v0 = 0, i0 = 0; const V = new THREE.Vector3(), N3 = new THREE.Matrix3();
    for (const m of L) {
      m.updateMatrixWorld(true); const g = m.geometry, p = g.attributes.position, n = p.count, same = m.matrixWorld.equals(I4); for (const k in A) A[k].array.set(g.attributes[k].array.subarray(0, n * A[k].itemSize), v0 * A[k].itemSize);
      if (!same) { const q = A.position, nn = A.normal; N3.getNormalMatrix(m.matrixWorld); for (let i = v0; i < v0 + n; i++) { V.fromBufferAttribute(q, i).applyMatrix4(m.matrixWorld); q.setXYZ(i, V.x, V.y, V.z); if (nn) { V.fromBufferAttribute(nn, i).applyNormalMatrix(N3); nn.setXYZ(i, V.x, V.y, V.z); } } }
      const P = A.position.array, ix = g.index?.array, nt = (ix ? ix.length : n) / 3, cm = new Map(), C = [], w = new Uint32Array(nt); for (let t = 0; t < nt; t++) { const a = (ix ? ix[t * 3] : t * 3) + v0, b = (ix ? ix[t * 3 + 1] : t * 3 + 1) + v0, c = (ix ? ix[t * 3 + 2] : t * 3 + 2) + v0, k = Math.floor((P[a * 3] + P[b * 3] + P[c * 3]) / 3 / size) * 65536 + Math.floor((P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3 / size); let i = cm.get(k); if (i === undefined) { cm.set(k, i = C.length); C.push([1e9, 1e9, 1e9, -1e9, -1e9, -1e9, 0]); } const q = C[i]; q[6]++; w[t] = i; for (let h = 0; h < 3; h++) { const j = (h ? h > 1 ? c : b : a) * 3; for (let e = 0; e < 3; e++) { const v = P[j + e]; if (v < q[e]) q[e] = v; if (v > q[e + 3]) q[e + 3] = v; } } }
      let s = i0 / 3; const to = []; C.map((q, i) => i).sort((a, b) => curve(C[a]) - curve(C[b])).forEach(i => { const q = C[i], a = s; s += q[6]; rows.push([(q[0] + q[3]) / 2, (q[1] + q[4]) / 2, (q[2] + q[5]) / 2, Math.hypot(q[3] - q[0], q[4] - q[1], q[5] - q[2]) / 2 + .05, a, ...Array(NC).fill(q[6])]); to[i] = a; }); for (let t = 0; t < nt; t++) { const o = to[w[t]]++ * 3; for (let e = 0; e < 3; e++) X[o + e] = (ix ? ix[t * 3 + e] : t * 3 + e) + v0; } v0 += n; i0 += nt * 3; scene.remove(m); if (!m.userData.shared) g.dispose(); gone++;
    }
    const g = new THREE.BufferGeometry(); if (now) CITY.r.resetState(); for (const k in A) { g.setAttribute(k, now ? sent(A[k]) : A[k]); A[k].onUpload(FREE); } const ix = new THREE.BufferAttribute(X, 1); if (now) { g.index = sent(ix, true); CITY.r.resetState(); } else { g.setIndex(ix); ix.onUpload(FREE); } const m = new Cells(g, unbatch(L[0].material)); m.customDepthMaterial = plainDepth; m.castShadow = L[0].castShadow; m.receiveShadow = L[0].receiveShadow; m.renderOrder = L[0].renderOrder; m.list(rows, []); scene.add(m); CITY.on.push(m);
  } return gone;
}
// For phones: a big model that never moves, with every corner kept once and in small numbers, sent to the graphics card at once and then forgotten. Half to a third of the memory there, and none here
export function compact(m) {
  const g = m.geometry, A = g.attributes, P = A.position.array, N = A.normal.array, C = A.color?.array, n = A.position.count; if (g.index || !P || !N || Object.keys(A).length > (C ? 3 : 2)) return; g.computeBoundingSphere();
  const p = new Float32Array(n * 3), q = new Int8Array(n * 4), c = C && new Uint8Array(n * 4), X = new Uint32Array(n), F = new Float32Array(3), I = new Int32Array(F.buffer), size = 1 << Math.ceil(Math.log2(n * 1.6)), H = new Int32Array(size).fill(-1); let k = 0;
  for (let i = 0, o = 0; i < n; i++, o += 3) {
    F[0] = P[o]; F[1] = P[o + 1]; F[2] = P[o + 2]; const a = Math.round(N[o] * 127), b = Math.round(N[o + 1] * 127), d = Math.round(N[o + 2] * 127), r = C ? Math.min(255, Math.round(C[o] * 255)) : 0, s = C ? Math.min(255, Math.round(C[o + 1] * 255)) : 0, t = C ? Math.min(255, Math.round(C[o + 2] * 255)) : 0;
    let h = Math.imul(I[0], 0x9E3779B1) ^ Math.imul(I[1], 0x85EBCA6B) ^ Math.imul(I[2], 0xC2B2AE35) ^ Math.imul(a + 128 | b + 128 << 8 | d + 128 << 16, 0x27D4EB2F) ^ Math.imul(r | s << 8 | t << 16, 0x165667B1); h = (h ^ h >>> 15) & size - 1;
    for (let j; (j = H[h]) >= 0; h = h + 1 & size - 1) if (p[j * 3] === F[0] && p[j * 3 + 1] === F[1] && p[j * 3 + 2] === F[2] && q[j * 4] === a && q[j * 4 + 1] === b && q[j * 4 + 2] === d && (!c || c[j * 4] === r && c[j * 4 + 1] === s && c[j * 4 + 2] === t)) break;
    if (H[h] < 0) { H[h] = k; p.set(F, k * 3); q[k * 4] = a; q[k * 4 + 1] = b; q[k * 4 + 2] = d; if (c) { c[k * 4] = r; c[k * 4 + 1] = s; c[k * 4 + 2] = t; c[k * 4 + 3] = 255; } k++; } X[i] = H[h];
  }
  const s = new THREE.BufferGeometry(); s.boundingSphere = g.boundingSphere; CITY.r.resetState(); s.setAttribute('position', sent(new THREE.BufferAttribute(p.subarray(0, k * 3), 3))); s.setAttribute('normal', sent(new THREE.BufferAttribute(q.subarray(0, k * 4), 4, true))); if (c) s.setAttribute('color', sent(new THREE.BufferAttribute(c.subarray(0, k * 4), 4, true))); s.index = sent(new THREE.BufferAttribute(X, 1), true); CITY.r.resetState(); g.dispose(); m.geometry = s;
}
// what gather() will make of a mesh, as far as its shader is concerned: main.js asks for the shader long before
export const later = m => Object.create(m, { material: { value: unbatch(m.material) }, isBatchedMesh: { value: true }, _colorsTexture: { value: null }, customDepthMaterial: { value: plainDepth } });
export const cellsOf = m => Object.assign(new Cells(new THREE.BufferGeometry(), m), { customDepthMaterial: DEPTH, castShadow: true });
const I4 = new THREE.Matrix4(), FREE = function () { this.array = null; };

// ---------- one model at many places: only the copies that a picture can really see are sent to it
export const eye = new THREE.Vector3();                                   // where the picture is taken from
const BALL = new THREE.Vector3(); let out = new Float32Array(16 * 256), tint = new Float32Array(3 * 256);
// m: InstancedMesh whose places are kept in A (16 numbers each), colours in C; n of them, S: [x, y, z, radius] of each
export class Crowd {
  // far: a simpler model for beyond D metres. F: where things have shrunk to nothing, so that none of them pops up or vanishes at full size
  constructor(m, cap, colours, far = null, D = 0) {
    this.F = 1e9;
    this.m = m; this.A = new Float32Array(cap * 16); this.S = new Float32Array(cap * 4); this.C = colours ? new Float32Array(cap * 3) : null; this.n = 0; const at = k => { const q = new THREE.GLBufferAttribute(null, 5126, k, 4, cap); q.isInstancedBufferAttribute = true; q.meshPerAttribute = 1; return q; };
    m.instanceMatrix = at(16); if (colours) m.instanceColor = at(3); m.frustumCulled = false; m.boundingSphere = new THREE.Sphere(BALL.clone(), 1e5); const all = () => { m.count = this.n; if (this.low) this.low.count = this.n; }; const g = m.geometry; g.boundingSphere || g.computeBoundingSphere(); const hook = (m, low) => { m.onBeforeRender = (r, s, cam) => this.pick(r, cam, m, low); m.onBeforeShadow = (r, o, cam, light) => this.pick(r, light, m, low, !!far && light.top > 40); m.onAfterRender = m.onAfterShadow = all; m.onBeforeShadow.crowd = this; }; hook(m, 0);
    const nt = (g.index ? g.index.count : g.attributes.position.count) / 3; this.D = 1e9; if (far || nt > 700 && !g.attributes.flex && !g.attributes.wheel) { this.D = far ? D : Math.max(26, Math.min(60, g.boundingSphere.radius * 9)); const l = this.low = new THREE.InstancedMesh(far || lighter(g, this.D * .0013), m.material, 1); l.instanceMatrix = m.instanceMatrix; l.instanceColor = m.instanceColor; l.frustumCulled = false; l.boundingSphere = m.boundingSphere; hook(l, 1); m.add(l); }
  }
  show(cast, get) { this.m.castShadow = cast; if (this.low) { this.low.castShadow = cast; this.low.receiveShadow = !!get; } }
  start(gl) { this.gl = gl; for (const q of [this.m.instanceMatrix, this.m.instanceColor]) if (q && !q.buffer) { q.buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q.buffer); gl.bufferData(gl.ARRAY_BUFFER, 64, gl.DYNAMIC_DRAW); } }
  set(i, M, c) { this.A.set(M.elements, i * 16); const b = this.m.geometry.boundingSphere, e = M.elements; BALL.copy(b.center).applyMatrix4(M); const o = i * 4; this.S[o] = BALL.x; this.S[o + 1] = BALL.y; this.S[o + 2] = BALL.z; this.S[o + 3] = b.radius * Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10])) + .3; if (c) { this.C[i * 3] = c.r; this.C[i * 3 + 1] = c.g; this.C[i * 3 + 2] = c.b; } }
  // is there anything to draw for this view? The same questions as in pick, but the first yes is enough
  any(cam) {
    const n = this.n, S = this.S, F2 = (this.F * .998) ** 2; planes(cam); for (let i = 0, o = 0; i < n; i++, o += 4) { const x = S[o], y = S[o + 1], z = S[o + 2], R = -S[o + 3]; let q = 0; for (; q < 16; q += 4) if (FL[q] * x + FL[q + 1] * y + FL[q + 2] * z + FL[q + 3] < R) break; if (q === 16 && (x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2 < F2) return true; } return false;
  }
  // coarse: only the simple model, for shadow maps with big dots
  pick(r, cam, m, low, coarse = false) {
    if (!this.n) { m.count = 0; return; }
    const D2 = coarse ? -1 : this.D * this.D, F = this.F, F0 = F * .8, F2 = F0 * F0, ex = eye.x, ey = eye.y, ez = eye.z, n = this.n, S = this.S, A = this.A, C = this.C; planes(cam); if (out.length < n * 16) { out = new Float32Array(n * 16); tint = new Float32Array(n * 3); } let k = 0;
    for (let i = 0, o = 0; i < n; i++, o += 4) { const x = S[o], y = S[o + 1], z = S[o + 2], R = -S[o + 3]; let q = 0; for (; q < 16; q += 4) if (FL[q] * x + FL[q + 1] * y + FL[q + 2] * z + FL[q + 3] < R) break; if (q < 16) continue; const d2 = (x - ex) ** 2 + (y - ey) ** 2 + (z - ez) ** 2; if (this.low && (d2 > D2 ? 1 : 0) !== low) continue; const a = i * 16, b = k * 16; let s = 1; if (d2 > F2 && (s = (F - Math.sqrt(d2)) / (F - F0)) <= .01) continue; for (let j = 0; j < 12; j++) out[b + j] = A[a + j] * s; for (let j = 12; j < 16; j++) out[b + j] = A[a + j]; if (C) { const c = i * 3, d = k * 3; tint[d] = C[c]; tint[d + 1] = C[c + 1]; tint[d + 2] = C[c + 2]; } k++; }
    m.count = k; if (!k) return; const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.m.instanceMatrix.buffer); gl.bufferData(gl.ARRAY_BUFFER, out, gl.DYNAMIC_DRAW, 0, k * 16); if (C) { gl.bindBuffer(gl.ARRAY_BUFFER, this.m.instanceColor.buffer); gl.bufferData(gl.ARRAY_BUFFER, tint, gl.DYNAMIC_DRAW, 0, k * 3); }
  }
}

// ---------- a lighter version of a model for further away: corners closer together than `cell` metres become one. Shares all corner data with the original.
export function thin(g, cell) {
  const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, ix = g.index, N = p.count, to = new Uint32Array(N), at = new Uint32Array(N), seen = new Map(), spots = new Map(), I = [], done = new Set(), q = v => Math.max(0, Math.min(2047, Math.round(v / cell) + 1024));
  for (let i = 0; i < N; i++) { const s = (q(p.getX(i)) * 2048 + q(p.getY(i))) * 2048 + q(p.getZ(i)), k = s * 8192 + (n ? (n.getX(i) > 0) + 2 * (n.getY(i) > 0) + 4 * (n.getZ(i) > 0) : 0) * 1024 + (c ? Math.min(9, c.getX(i) * 9 | 0) * 100 + Math.min(9, c.getY(i) * 9 | 0) * 10 + Math.min(9, c.getZ(i) * 9 | 0) : 0); let o = seen.get(k); if (o === undefined) seen.set(k, o = i); to[i] = o; o = spots.get(s); if (o === undefined) spots.set(s, o = spots.size); at[i] = o; }
  for (let i = 0, m = ix ? ix.count : N; i < m; i += 3) { const a = to[ix ? ix.getX(i) : i], b = to[ix ? ix.getX(i + 1) : i + 1], d = to[ix ? ix.getX(i + 2) : i + 2], A = at[a], B = at[b], D = at[d]; if (A === B || B === D || A === D) continue; const lo = Math.min(A, B, D), hi = Math.max(A, B, D), k = (lo * 131072 + (A + B + D - lo - hi)) * 131072 + hi; if (done.has(k)) continue; done.add(k); I.push(a, b, d); }
  const o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(I); o.boundingSphere = g.boundingSphere; o.boundingBox = g.boundingBox; return o;
}
const LOW = new WeakMap(), lighter = (g, cell) => { let l = LOW.get(g); if (!l) LOW.set(g, l = thin(g, cell)); return l; };
// the same for a body, without a gap anywhere: corners in one place share one spot, so seams stay closed, and a limb as thin as a cell keeps its front and its back. Never across the middle, or two legs become one
function slim(g, cell) {
  const A = g.attributes, p = A.position, n = A.normal, c = A.color, ix = g.index, N = p.count, to = new Uint32Array(N), seen = new Map(), spots = new Map(), from = [], S = [], I = [], done = new Set(), q = v => Math.round(v / cell) + 512;
  for (let i = 0; i < N; i++) {
    const s = ((Math.floor(p.getX(i) / cell) + 512) * 1024 + q(p.getY(i))) * 1024 + q(p.getZ(i)); let o = spots.get(s); if (!o) spots.set(s, o = { k: spots.size, n: 0, v: [0, 0, 0, 0, 0, 0] });
    o.n++; const v = o.v; v[0] += p.getX(i); v[1] += p.getY(i); v[2] += p.getZ(i); v[3] += n.getX(i); v[4] += n.getY(i); v[5] += n.getZ(i);
    const k = s * 1000 + Math.min(9, c.getX(i) * 9 | 0) * 100 + Math.min(9, c.getY(i) * 9 | 0) * 10 + Math.min(9, c.getZ(i) * 9 | 0); let t = seen.get(k); if (t === undefined) { seen.set(k, t = from.length); from.push(i); S.push(o); } to[i] = t;
  }
  for (let i = 0, m = ix ? ix.count : N; i < m; i += 3) {
    const a = to[ix ? ix.getX(i) : i], b = to[ix ? ix.getX(i + 1) : i + 1], d = to[ix ? ix.getX(i + 2) : i + 2], X = S[a].k, Y = S[b].k, Z = S[d].k; if (X === Y || Y === Z || X === Z) continue;
    const k = X < Y && X < Z ? [X, Y, Z] : Y < Z ? [Y, Z, X] : [Z, X, Y], key = (k[0] * 131072 + k[1]) * 131072 + k[2]; if (done.has(key)) continue; done.add(key); I.push(a, b, d);
  }
  const o = new THREE.BufferGeometry(); for (const k in A) { const w = A[k].itemSize, T = new A[k].array.constructor(from.length * w), B = new THREE.BufferAttribute(T, w, A[k].normalized); from.forEach((f, i) => { for (let j = 0; j < w; j++) B.setComponent(i, j, A[k].getComponent(f, j)); }); o.setAttribute(k, B); }
  S.forEach((s, i) => { const v = s.v, l = Math.hypot(v[3], v[4], v[5]); o.attributes.position.setXYZ(i, v[0] / s.n, v[1] / s.n, v[2] / s.n); if (l > s.n * .15) o.attributes.normal.setXYZ(i, v[3] / l, v[4] / l, v[5] / l); });
  o.setIndex(I); o.boundingSphere = g.boundingSphere; o.boundingBox = g.boundingBox; return o;
}
// people: three versions of the same body, by how far they are
let made = 0;                                                             // they are made one at a time when they are first needed; until then the full one is drawn
export function body(m, d) { const g = m.userData.full ||= m.geometry; let q = g; if (d >= 28) { const L = g.low ||= [], k = d < 70 ? 0 : 1; if (!L[k] && performance.now() - made > 40) { L[k] = slim(g, k ? .06 : .03); made = performance.now(); } q = L[k] || g; } m.geometry = q; }
