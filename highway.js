// The A6 at the edge of Paphos: guard rails, green signs and the two bridges (one over the highway, one that carries it over Kinyra Street).
import * as THREE from './three.js';
import { W, groundH, deckH, hashWall, cut } from './world.js';
import { C } from './kit.js';

const CON = '#b9b5ab', RAIL = '#aab0b5', hyp = Math.hypot;
// is this spot clear of every other road at the same height?
function clearOf(x, z, own, up, m = .5) { const over = deckH(x, z) !== null; for (const s of W.roadHash.get(Math.floor(x / 40) * 100003 + Math.floor(z / 40)) || []) { const e = s[4]; if (e === own || e.c > 7 || !!(e.deck && over) !== up) continue; const dx = s[2] - s[0], dz = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1))); if (hyp(x - s[0] - dx * t, z - s[1] - dz * t) < e.w / 2 + m) return false; } return true; }

export function highway(kit) {
  // nothing stands on or beside the banks of the bridges
  const free = (x, z, m) => { const d = deckH(x, z, m); return d === null || d < groundH(x, z) + .5; }; W.parked = W.parked.filter(q => free(q[0] / 10, q[1] / 10, 9)); W.trees = W.trees.filter(q => free(q[0] / 10, q[1] / 10, 3));
  for (const B of (W.bridges || []).slice(0, 3)) bridge(kit, B); for (const e of W.edges) if (e.hw) rails(kit, e); signs(kit);
}

function rails(kit, e) {
  const step = 4, n = Math.floor(e.len / step), pts = []; for (let i = 0; i <= n; i++) pts.push(cut(e.p, e.cum, i * step, Math.min(e.len, i * step + .5)));
  for (const side of [-1, 1]) {
    let last = null; for (const q of pts) {
      const a = q[0], b = q[q.length - 1], l = hyp(b[0] - a[0], b[1] - a[1]) || 1, o = e.w / 2 + .75, x = a[0] - (b[1] - a[1]) / l * o * side, z = a[1] + (b[0] - a[0]) / l * o * side, d = deckH(x, z), g = groundH(x, z);
      if (!W.inMap(x, z, -500) || !clearOf(x, z, e, !!e.deck && d !== null, .9) || e.deck && d !== null && d > g + .3) { last = null; continue; }          // bridges have their own rail
      const P = [x, g, z]; if (last) {
        const K = kit({ cx: x, cz: z }), dx = P[0] - last[0], dz = P[2] - last[2], L = hyp(dx, dz), nx = -dz / L * side, nz = dx / L * side, v = (p, y, w, k) => K.B.v(p[0] - nx * w, p[1] + y, p[2] - nz * w, -nx * (k ? 0 : 1), k ? 1 : 0, -nz * (k ? 0 : 1), C[RAIL], [0, y, 42, .4], [1, 3, 1]);
        K.B.quad(v(last, .42, .06), v(last, .74, .06), v(P, .74, .06), v(P, .42, .06)); K.B.quad(v(last, .74, .06, 1), v(last, .74, -.04, 1), v(P, .74, -.04, 1), v(P, .74, .06, 1)); K.B.quad(v(last, .42, -.04), v(last, .74, -.04), v(P, .74, -.04), v(P, .42, -.04));
        const F = K.at(x, z, Math.atan2(-nx, nz), .12, g); K.box(F, 0, .12, -.3, .7, -.12, 0, C['#8d9398'], 15, 'b+'); hashWall([last[0], last[2]], [x, z], g - 1, g + 2.5);
      } last = P;
    }
  }
}

function bridge(kit, B) {
  const P = B.p, h = B.w / 2, m = P.reduce((b, p, i) => { const d = hyp(p[0] - B.c[0], p[1] - B.c[1]); return d < b[0] ? [d, i] : b; }, [1e9, 0])[1], K = kit({ cx: B.c[0], cz: B.c[1] }), con = C[CON], dark = C['#8f8b82']; K.sd = .5; let s = 0; const S = P.map((p, i) => s += i ? hyp(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0), sm = S[m], N = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = hyp(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  // the bridge line in short steps, so that the open span begins exactly where it should
  const at = t => { let i = 1; while (i < S.length - 1 && S[i] < t) i++; const k = (t - S[i - 1]) / (S[i] - S[i - 1]), a = P[i - 1], b = P[i], n = N[i - 1], q = N[i]; return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, y: a[2] + (b[2] - a[2]) * k, nx: n[0] + (q[0] - n[0]) * k, nz: n[1] + (q[1] - n[1]) * k }; };
  const T = [...new Set([0, ...S, sm - B.o, sm + B.o])].sort((a, b) => a - b), D = 1.15;
  const quad = (a, b, c, d, n, k = 40, col = con) => { const L = hyp(b[0] - a[0], b[2] - a[2]), v = (p, u) => K.B.v(...p, ...n, col, [u, p[1] - a[1], k, .5], [1, 3, 1]); K.B.quad(v(a, 0), v(d, 0), v(c, L), v(b, L)); };
  for (let i = 1; i < T.length; i++) {
    const a = at(T[i - 1]), b = at(T[i]), mid = (T[i - 1] + T[i]) / 2, open = Math.abs(mid - sm) < B.o, ga = groundH(a.x, a.z), gb = groundH(b.x, b.z), lift = Math.max(a.y - ga, b.y - gb); if (T[i] - T[i - 1] < .05) continue;
    quad([a.x + a.nx * h, a.y + .03, a.z + a.nz * h], [b.x + b.nx * h, b.y + .03, b.z + b.nz * h], [b.x - b.nx * h, b.y + .03, b.z - b.nz * h], [a.x - a.nx * h, a.y + .03, a.z - a.nz * h], [0, 1, 0]);
    if (open) quad([a.x + a.nx * h, a.y - D, a.z + a.nz * h], [b.x + b.nx * h, b.y - D, b.z + b.nz * h], [b.x - b.nx * h, b.y - D, b.z - b.nz * h], [a.x - a.nx * h, a.y - D, a.z - a.nz * h], [0, -1, 0], 40, dark);
    for (const e of [-1, 1]) {
      const p = [a.x + a.nx * h * e, a.z + a.nz * h * e], q = [b.x + b.nx * h * e, b.z + b.nz * h * e], n = [a.nx * e, 0, a.nz * e], lo = (r, y) => open ? y - D : Math.min(groundH(...r) - .8, y);
      quad([p[0], lo(p, a.y), p[1]], [q[0], lo(q, b.y), q[1]], [q[0], b.y + .1, q[1]], [p[0], a.y + .1, p[1]], n, open ? 40 : 41);
      if (lift < .45) continue; if (!open) hashWall(p, q, -1e9, Math.min(a.y, b.y) - .4);
      if (!clearOf((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, null, false, 1.5) && !open) continue;                // a side street comes in here
      hashWall(p, q, Math.min(a.y, b.y) - 1, Math.max(a.y, b.y) + 3); const w = [a.nx * -.28 * e, a.nz * -.28 * e], up = (r, y, d, o) => [r[0] + w[0] * o, y + d, r[1] + w[1] * o];
      quad(up(p, a.y, 0, 0), up(q, b.y, 0, 0), up(q, b.y, .55, 0), up(p, a.y, .55, 0), n); quad(up(p, a.y, 0, 1), up(q, b.y, 0, 1), up(q, b.y, .55, 1), up(p, a.y, .55, 1), n.map(v => -v)); quad(up(p, a.y, .55, 0), up(q, b.y, .55, 0), up(q, b.y, .55, 1), up(p, a.y, .55, 1), [0, 1, 0]);
      for (const y of [.8, 1.05]) K.beam(up(p, a.y, y, .5), up(q, b.y, y, .5), .04, C[RAIL]); K.beam(up(p, a.y, .5, .5), up(p, a.y, 1.05, .5), .04, C[RAIL]);
    }
  }
  for (const t of [sm - B.o, sm + B.o]) { const a = at(t), A = [a.x + a.nx * h, a.z + a.nz * h], Z = [a.x - a.nx * h, a.z - a.nz * h], g = Math.min(groundH(...A), groundH(...Z)) - 1, f = t < sm ? 1 : -1, n = [a.nz * f, 0, -a.nx * f]; quad([A[0], g, A[1]], [Z[0], g, Z[1]], [Z[0], a.y - .1, Z[1]], [A[0], a.y - .1, A[1]], n, 41); hashWall(A, Z, -1e9, a.y - 1.5); }
  if (B.o > 18) { const a = at(sm); for (const o of [-h * .55, h * .55]) { const x = a.x + a.nx * o, z = a.z + a.nz * o; K.column(x, z, groundH(x, z) - .5, a.y - D, .5, con); hashWall([x - .4, z], [x + .4, z], -1e9, a.y - 1.5); hashWall([x, z - .4], [x, z + .4], -1e9, a.y - 1.5); } }
}

// green highway signs, beside the left-hand lane (Cyprus drives on the left)
function signs(kit) {
  const G = '#0b6b3f', main = W.edges.filter(e => e.hw && e.w > 7), east = main.find(e => hyp(e.p[0][0] - 2449, e.p[0][1] + 1938) < 40), west = main.find(e => { const p = e.p[e.p.length - 1]; return hyp(p[0] - 2437, p[1] + 1875) < 40; });
  const put = (e, d, lines, w, bg = G) => {
    const [a, b] = cut(e.p, e.cum, d, d + 2), l = hyp(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, o = e.w / 2 + 2.4 + w / 2, x = a[0] + uz * o, z = a[1] - ux * o; if (!clearOf(x, z, null, false, w / 2)) return;
    const K = kit({ cx: x, cz: z }), g = groundH(x, z), h = lines.length * .8 + .5, F = K.at(x, z, Math.atan2(-ux, uz), w, g); for (const s of [w * .2, w * .8]) K.box(F, s - .07, s + .07, -.4, 2 + h, -.25, -.1, C['#8f959a'], 42, 'b+');
    K.box(F, -.08, w + .08, 1.92, 2.08 + h, -.1, -.02, C['#f2f3f1'], 15, 'b+'); K.box(F, 0, w, 2, 2 + h, -.05, .02, C[bg], 15, 'b'); lines.forEach((t, i) => K.text(F, w / 2, 2 + h - .65 - i * .8, .05, .72, t, { c: i % 2 ? '#ffffff' : '#f6e27a', w: Math.min(w - .4, t.length * .42) })); hashWall(K.pt(F, 0, 0), K.pt(F, w, 0));
  };
  if (east) { put(east, 120, ['ΛΕΜΕΣΟΣ', 'Lemesos  A6'], 5.6); put(east, east.len - 520, ['ΚΟΝΙΑ', 'Konia  500 m'], 5.6); put(east, east.len - 60, ['ΕΞΟΔΟΣ  ΚΟΝΙΑ', 'Exit  Konia'], 6.4); }
  if (west) { put(west, 330, ['ΠΑΦΟΣ', 'Pafos'], 4.6); put(west, west.len - 160, ['ΤΕΛΟΣ ΑΥΤΟΚ/ΜΟΥ', 'End of highway'], 6.4, '#1c4f9a'); }
}
