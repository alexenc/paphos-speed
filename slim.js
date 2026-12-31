// A lighter version of a person's body, for people further away. cells.js and tougecrowd.js use it.
import * as THREE from './three.js';
// the same for a body, without a gap anywhere: corners in one place share one spot, so seams stay closed, and a limb as thin as a cell keeps its front and its back. Never across the middle, or two legs become one
export function slim(g, cell) {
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
