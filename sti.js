// The panel tools for all cars: smooth curves, surfaces from rows of points, rounded boxes and plates, and cutting lamps, windows and flaps
// out of a finished surface. The cars themselves are in impreza.js and in the files that use coachwork.js. Front points to -Z.
import * as THREE from './three.js';

const V3 = THREE.Vector3, lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const curve = K => z => { if (z <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (z <= K[i][0]) { const t = (z - K[i - 1][0]) / (K[i][0] - K[i - 1][0]); return lerp(K[i - 1][1], K[i][1], t); } return K[K.length - 1][1]; };
const smooth = K => { const f = curve(K); return z => (f(z - .05) + f(z) * 2 + f(z + .05)) / 4; };

// Split normals wherever two faces meet at more than `deg`: this is what gives panels a crisp edge.
// These helpers run hundreds of times for one car, so they work in typed arrays: with small objects one car left up to 1.7 GB of rubbish, and an iPhone closes the page for that.
export function crease(g, deg = 24) {
  g = g.index ? g.toNonIndexed() : g; const P = g.attributes.position.array, n = g.attributes.position.count, nf = n / 3, F = new Float64Array(n), U = new Float64Array(n), id = new Int32Array(n), next = new Int32Array(n).fill(-1), head = new Int32Array(n), tail = new Int32Array(n), M = new Map(), c = Math.cos(deg * Math.PI / 180), N = new Float32Array(n * 3);
  for (let f = 0; f < nf; f++) {
    const o = f * 9, k = f * 3, bx = P[o + 3] - P[o], by = P[o + 4] - P[o + 1], bz = P[o + 5] - P[o + 2], dx = P[o + 6] - P[o], dy = P[o + 7] - P[o + 1], dz = P[o + 8] - P[o + 2], x = by * dz - bz * dy, y = bz * dx - bx * dz, z = bx * dy - by * dx, l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    F[k] = x; F[k + 1] = y; F[k + 2] = z; U[k] = x * l; U[k + 1] = y * l; U[k + 2] = z * l;
  }
  // corners in the same quarter of a millimetre belong together; the key holds up to 16 m either way
  for (let i = 0, m = 0; i < n; i++) { const o = i * 3, k = ((Math.round(P[o] * 4000) + 65536) * 131072 + Math.round(P[o + 1] * 4000) + 65536) * 131072 + Math.round(P[o + 2] * 4000) + 65536; let q = M.get(k); if (q === undefined) { M.set(k, q = m++); head[q] = i; } else next[tail[q]] = i; tail[q] = i; id[i] = q; }
  for (let i = 0; i < n; i++) {
    const k = i - i % 3, ux = U[k], uy = U[k + 1], uz = U[k + 2]; let x = 0, y = 0, z = 0; for (let j = head[id[i]]; j >= 0; j = next[j]) { const q = j - j % 3; if (U[q] * ux + U[q + 1] * uy + U[q + 2] * uz > c) { x += F[q]; y += F[q + 1]; z += F[q + 2]; } }
    const l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1), o = i * 3; N[o] = x * l; N[o + 1] = y * l; N[o + 2] = z * l;
  }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.deleteAttribute('uv'); return g;
}
function sheet(rows, pick) {
  const n = rows[0].length, P = new Float32Array((rows.length - 1) * (n - 1) * 18); let o = 0; const put = q => { P[o++] = q[0]; P[o++] = q[1]; P[o++] = q[2]; };
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) { if (pick && !pick(i, j)) continue; const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j], d = rows[i + 1][j + 1]; put(a); put(b); put(c); put(b); put(d); put(c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(o === P.length ? P : P.slice(0, o), 3)); g.computeVertexNormals(); return g;
}
// the arrays are copied, not spread into push(): Safari allows only about 65,000 arguments in one call
const join = L => { const G = L.map(([g, m]) => { g = g.index ? g.toNonIndexed() : g.clone(); if (m) g.applyMatrix4(m); return g.attributes; }), out = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) { const a = new Float32Array(G.reduce((n, q) => n + q[k].array.length, 0)); let o = 0; for (const q of G) { a.set(q[k].array, o); o += q[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(a, 3)); } return out; };
// a box with chamfered edges, so every trim part catches the light
function cbox(w, h, d, b = .012) { b = Math.min(b, w / 2.2, h / 2.2, d / 2.2); const s = new THREE.Shape(), x = w / 2 - b, y = h / 2 - b; s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelThickness: b, bevelSize: b, bevelSegments: 1 }); g.translate(0, 0, -d / 2 + b); g.deleteAttribute('uv'); return g; }
function plate(pts, d, b = .008) { const s = new THREE.Shape(pts.map(q => new THREE.Vector2(...q))), g = new THREE.ExtrudeGeometry(s, { depth: d, bevelThickness: b, bevelSize: b, bevelSegments: 1, curveSegments: 10 }); g.translate(0, 0, -d / 2); g.deleteAttribute('uv'); return g; }
const canvasTex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d', { willReadFrequently: true }), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

const spline = (P, n) => new THREE.CatmullRomCurve3(P.map(([x, z]) => new V3(x, 0, z)), false, 'centripetal').getSpacedPoints(n).map(p => [p.x, p.z]);

// Lamps, grilles, plates and flaps are cut out of the finished surface instead of being placed over it.
// A frame F looks at the surface along its axis n; cut() splits a mesh along a convex outline in that view.
function frame(o, n) { const N = new V3(...n).normalize(), u = new V3(0, 1, 0).cross(N).normalize(), v = N.clone().cross(u); return { o: new V3(...o), u, v, n: N }; }
const into = (F, p) => { const x = p[0] - F.o.x, y = p[1] - F.o.y, z = p[2] - F.o.z; return [x * F.u.x + y * F.u.y + z * F.u.z, x * F.v.x + y * F.v.y + z * F.v.z, x * F.n.x + y * F.n.y + z * F.n.z]; };
const out = (F, [a, b, d]) => [F.o.x + F.u.x * a + F.v.x * b + F.n.x * d, F.o.y + F.u.y * a + F.v.y * b + F.n.y * d, F.o.z + F.u.z * a + F.v.z * b + F.n.z * d];
const ccw = P => { let a = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; }); return a < 0 ? [...P].reverse() : P; };
const outline = (F, pts) => ccw(pts.map(p => into(F, p).slice(0, 2)));
// room for the two halves of a cut, used again by every cut: corners of 6 numbers (place, normal)
const HALF = [0, 1].map(() => ({ a: new Float32Array(6 * 4096), n: 0 })), POLY = [0, 1, 2].map(() => new Float64Array(9 * 64));
const half = h => { const n = h.n / 6, P = new Float32Array(n * 3), N = new Float32Array(n * 3), a = h.a; for (let i = 0, o = 0, k = 0; i < n; i++, o += 3, k += 6) { P[o] = a[k]; P[o + 1] = a[k + 1]; P[o + 2] = a[k + 2]; N[o] = a[k + 3]; N[o + 1] = a[k + 4]; N[o + 2] = a[k + 5]; } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return q; };
function fan(h, S, n) {                                 // a convex piece of n corners as triangles
  if (h.n + (n - 2) * 18 > h.a.length) { const b = new Float32Array(h.a.length * 2); b.set(h.a.subarray(0, h.n)); h.a = b; }
  const a = h.a; let o = h.n; for (let k = 1; k < n - 1; k++) for (let e = 0; e < 3; e++) { const q = (e ? k + e - 1 : 0) * 9; for (let j = 3; j < 9; j++) a[o++] = S[q + j]; } h.n = o;
}
function cut(g, F, poly, range = .22) {
  const p = g.attributes.position, P = p.array, N = g.attributes.normal.array, [O, I] = HALF, m = poly.length, { o: fo, u, v, n: w } = F; O.n = I.n = 0; const { x: ux, y: uy, z: uz } = u, { x: vx, y: vy, z: vz } = v, { x: wx, y: wy, z: wz } = w; let x0 = 1e99, x1 = -1e99, y0 = 1e99, y1 = -1e99; for (const [x, y] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  for (let i = 0; i < p.count; i += 3) {
    // most triangles lie outside the outline: they are found and copied before anything else is worked out
    const i0 = i * 3, ax = P[i0] - fo.x, ay = P[i0 + 1] - fo.y, az = P[i0 + 2] - fo.z, bx = P[i0 + 3] - fo.x, by = P[i0 + 4] - fo.y, bz = P[i0 + 5] - fo.z, cx = P[i0 + 6] - fo.x, cy = P[i0 + 7] - fo.y, cz = P[i0 + 8] - fo.z, au = ax * ux + ay * uy + az * uz, bu = bx * ux + by * uy + bz * uz, cu = cx * ux + cy * uy + cz * uz;
    let off = au < x0 && bu < x0 && cu < x0 || au > x1 && bu > x1 && cu > x1, av, bv, cv, aw, bw, cw; if (!off) { av = ax * vx + ay * vy + az * vz; bv = bx * vx + by * vy + bz * vz; cv = cx * vx + cy * vy + cz * vz; off = av < y0 && bv < y0 && cv < y0 || av > y1 && bv > y1 && cv > y1; } if (!off) { aw = ax * wx + ay * wy + az * wz; bw = bx * wx + by * wy + bz * wz; cw = cx * wx + cy * wy + cz * wz; off = Math.abs(aw) > range && Math.abs(bw) > range && Math.abs(cw) > range; }
    if (off) { if (O.n + 18 > O.a.length) { const q = new Float32Array(O.a.length * 2); q.set(O.a.subarray(0, O.n)); O.a = q; } const a = O.a; let o = O.n; for (let q = i0; q < i0 + 9; q += 3) { a[o] = P[q]; a[o + 1] = P[q + 1]; a[o + 2] = P[q + 2]; a[o + 3] = N[q]; a[o + 4] = N[q + 1]; a[o + 5] = N[q + 2]; o += 6; } O.n = o; continue; }
    let [S, A, B] = POLY, n = 3; S[0] = au; S[1] = av; S[2] = aw; S[9] = bu; S[10] = bv; S[11] = bw; S[18] = cu; S[19] = cv; S[20] = cw; for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) { S[k * 9 + 3 + j] = P[i0 + k * 3 + j]; S[k * 9 + 6 + j] = N[i0 + k * 3 + j]; }
    for (let e = 0; e < m && n > 2; e++) {
      const a = poly[e], b = poly[(e + 1) % m], ex = b[0] - a[0], ey = b[1] - a[1]; let na = 0, nb = 0;
      for (let k = 0; k < n; k++) {
        const q = k * 9, r = (k + 1) % n * 9, fq = ex * (S[q + 1] - a[1]) - ey * (S[q] - a[0]), fr = ex * (S[r + 1] - a[1]) - ey * (S[r] - a[0]); if (fq >= 0) { for (let j = 0; j < 9; j++) A[na * 9 + j] = S[q + j]; na++; } else { for (let j = 0; j < 9; j++) B[nb * 9 + j] = S[q + j]; nb++; }
        if (fq >= 0 !== fr >= 0) { const t = fq / (fq - fr); for (let j = 0; j < 9; j++) A[na * 9 + j] = B[nb * 9 + j] = S[q + j] + (S[r + j] - S[q + j]) * t; na++; nb++; }
      }
      if (nb > 2) fan(O, B, nb); const s = S; S = A; A = s; n = na;
    }
    if (n > 2) fan(I, S, n);
  }
  return [half(O), half(I)];
}
// depth of the surface below a point of the frame. box: [x0, x1, y0, y1] where the points will lie; only that part is read, and the rest when a point turns out to lie elsewhere
function probe(g, F, range = .22, box) {
  const { array: P, count } = g.attributes.position, { x: ox, y: oy, z: oz } = F.o, { x: ux, y: uy, z: uz } = F.u, { x: vx, y: vy, z: vz } = F.v, { x: wx, y: wy, z: wz } = F.n, Q = 48; let T, L, at, x0, x1, y0, y1, sx, sy, asked = 0;
  const read = () => {                                  // the triangles in the coordinates of the frame
    let A = new Float64Array(9 * 1024), k = 0; L = null; asked = 0;
    for (let i = 0; i < count * 3; i += 9) {
      const ax = P[i] - ox, ay = P[i + 1] - oy, az = P[i + 2] - oz, bx = P[i + 3] - ox, by = P[i + 4] - oy, bz = P[i + 5] - oz, cx = P[i + 6] - ox, cy = P[i + 7] - oy, cz = P[i + 8] - oz, au = ax * ux + ay * uy + az * uz, bu = bx * ux + by * uy + bz * uz, cu = cx * ux + cy * uy + cz * uz; if (box && (au < box[0] && bu < box[0] && cu < box[0] || au > box[1] && bu > box[1] && cu > box[1])) continue;
      const aw = ax * wx + ay * wy + az * wz, bw = bx * wx + by * wy + bz * wz, cw = cx * wx + cy * wy + cz * wz; if (!(Math.abs(aw) < range || Math.abs(bw) < range || Math.abs(cw) < range)) continue;
      const av = ax * vx + ay * vy + az * vz, bv = bx * vx + by * vy + bz * vz, cv = cx * vx + cy * vy + cz * vz; if (box && (av < box[2] && bv < box[2] && cv < box[2] || av > box[3] && bv > box[3] && cv > box[3])) continue;
      if (k + 9 > A.length) { const q = new Float64Array(A.length * 2); q.set(A); A = q; } A[k] = au; A[k + 1] = av; A[k + 2] = aw; A[k + 3] = bu; A[k + 4] = bv; A[k + 5] = bw; A[k + 6] = cu; A[k + 7] = cv; A[k + 8] = cw; k += 9;
    } T = A.subarray(0, k);
  };
  // the triangles sorted into squares, so that a point only looks at those above it. at[c]: where square c starts in L. A few points do not pay for the sorting
  const sq = (v, o, k) => Math.max(0, Math.min(Q - 1, Math.floor((v - o) * k))), sort = () => {
    x0 = y0 = 1e99; x1 = y1 = -1e99; for (let i = 0; i < T.length; i += 3) { x0 = Math.min(x0, T[i]); x1 = Math.max(x1, T[i]); y0 = Math.min(y0, T[i + 1]); y1 = Math.max(y1, T[i + 1]); } sx = Q / (x1 - x0 + 1e-9); sy = Q / (y1 - y0 + 1e-9); at = new Int32Array(Q * Q + 1);
    const each = f => { for (let i = 0; i < T.length; i += 9) { const e = 1e-3, xa = sq(Math.min(T[i], T[i + 3], T[i + 6]) - e, x0, sx), xb = sq(Math.max(T[i], T[i + 3], T[i + 6]) + e, x0, sx), ya = sq(Math.min(T[i + 1], T[i + 4], T[i + 7]) - e, y0, sy), yb = sq(Math.max(T[i + 1], T[i + 4], T[i + 7]) + e, y0, sy); for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) f(y * Q + x, i); } };
    each(c => at[c + 1]++); for (let c = 0; c < Q * Q; c++) at[c + 1] += at[c]; L = new Int32Array(at[Q * Q]); const w = at.slice(); each((c, i) => { L[w[c]++] = i; });
  };
  const ask = (a, b) => {
    let best = null, near = 1e9, nd = 0; if (!L && ++asked > 40) sort(); const c = L ? sq(b, y0, sy) * Q + sq(a, x0, sx) : 0; for (let all = L ? 0 : 1; all < 2 && best === null; all++) for (let j = all ? 0 : at[c], end = all ? T.length / 9 : at[c + 1]; j < end; j++) {   // nothing above it: the nearest corner of all
      const i = all ? j * 9 : L[j], Ax = T[i], Ay = T[i + 1], Bx = T[i + 3], By = T[i + 4], Cx = T[i + 6], Cy = T[i + 7], D = (By - Cy) * (Ax - Cx) + (Cx - Bx) * (Ay - Cy); if (Math.abs(D) < 1e-10) continue; const U = ((By - Cy) * (a - Cx) + (Cx - Bx) * (b - Cy)) / D, V = ((Cy - Ay) * (a - Cx) + (Ax - Cx) * (b - Cy)) / D, W = 1 - U - V;
      if (U > -1e-4 && V > -1e-4 && W > -1e-4) { const d = U * T[i + 2] + V * T[i + 5] + W * T[i + 8]; if (best === null || d > best) best = d; } else if (all) { const e = (Ax - a) ** 2 + (Ay - b) ** 2; if (e < near) { near = e; nd = T[i + 2]; } }
    } if (best === null && box) { box = null; read(); return ask(a, b); } return best === null ? nd : best;
  };
  read(); return (a, b) => { if (box && (a < box[0] || a > box[1] || b < box[2] || b > box[3])) { box = null; read(); } return ask(a, b); };
}
// the box around points of a frame, a little larger
const around = (pts, e = .04) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [x0 - e, x1 + e, y0 - e, y1 + e]; };
const subdiv = (P, l = .02) => P.flatMap((p, i) => { const q = P[(i + 1) % P.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / l)); return Array.from({ length: n }, (_, k) => [lerp(p[0], q[0], k / n), lerp(p[1], q[1], k / n)]); });
const normals2 = P => P.map((p, i) => { const n = P.length, a = P[(i + n - 1) % n], b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
// closed moulding that follows a cut edge; prof = [outward offset, height above the surface]
function ring(F, loop, prof) { const N = normals2(loop), R = loop.map((p, i) => prof.map(([o, y]) => out(F, [p[0] + N[i][0] * o, p[1] + N[i][1] * o, p[2] + y]))); R.push(R[0]); return crease(sheet(R), 38); }
function fill(F, loop) { const c = [0, 1, 2].map(k => loop.reduce((s, p) => s + p[k], 0) / loop.length), P = []; loop.forEach((p, i) => P.push(...out(F, c), ...out(F, p), ...out(F, loop[(i + 1) % loop.length]))); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g; }
// bar of rectangular section through a list of points on (or behind) a surface
function bar(pts, w, d, up = [0, 1, 0]) { const U = new V3(...up), R = pts.map((p, i) => { const a = new V3(...pts[Math.max(0, i - 1)]), b = new V3(...pts[Math.min(pts.length - 1, i + 1)]), t = b.sub(a).normalize(), n = t.clone().cross(U).normalize(), q = n.clone().cross(t), c = new V3(...p); return [[1, 1], [1, -1], [-1, -1], [-1, 1], [1, 1]].map(([x, y]) => c.clone().addScaledVector(q, x * w / 2).addScaledVector(n, y * d / 2).toArray()); }); return crease(sheet(R), 30); }

export { curve, smooth, sheet, join, cbox, plate, canvasTex, spline, frame, into, out, ccw, outline, cut, probe, around, subdiv, normals2, ring, fill, bar };   // the panel tools, also used by coachwork.js
