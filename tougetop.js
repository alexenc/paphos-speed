// A hardtop for the MX-5 of the touge: in Paphos it drives with the roof down, here it rains. Measures as in mx5.js: the top starts at the frame of the windscreen and sits on the deck behind the seats.
import * as THREE from 'three';
import { sheet, crease, bar, lerp, clamp } from './coachwork.js';
const Z0 = -.045, Z1 = .6, Z2 = 1.2, belt = z => lerp(.803, .865, clamp((z + .1) / 1.3, 0, 1));
const roof = (t, k) => { const z = lerp(Z0, Z1, k), w = lerp(.565, .575, k); return [t * w, 1.192 + .032 * Math.sin(Math.PI * (.12 + k * .72)) - .022 * t * t - .022 * Math.abs(t) ** 7, z + .05 * t * t * (1 - k)]; };
const back = (t, k) => { const a = roof(t, 1), w = lerp(.575, .665, k ** 1.2), z = lerp(Z1, Z2, k), e = belt(Z2) - .012 * t * t; return [t * w, lerp(a[1], e, k ** 1.35) + .012 * Math.sin(k * Math.PI), z - .10 * t * t * k]; };
const grid = (f, nx, ny, t0 = -1, t1 = 1, k0 = 0, k1 = 1) => Array.from({ length: ny + 1 }, (_, j) => Array.from({ length: nx + 1 }, (_, i) => f(lerp(t0, t1, i / nx), lerp(k0, k1, j / ny))));
export function hardtop(model) {
  let glass = null; model.group.traverse(o => { const m = o.material; if (o.isMesh && m && !Array.isArray(m) && m.transparent && m.opacity > .3 && m.opacity < .6) glass ||= m; });
  const own = model.mats.paint, paint = own.clone(); paint.onBeforeCompile = own.onBeforeCompile; paint.customProgramCacheKey = own.customProgramCacheKey; paint.defines = { ...own.defines }; paint.side = THREE.DoubleSide;
  const black = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: .8, side: 2 }), lining = new THREE.MeshStandardMaterial({ color: 0x2b2c2e, roughness: 1, side: 2 }), put = (g, m) => { const o = new THREE.Mesh(g, m); model.body.add(o); return o; }, skin = (r, m) => put(crease(sheet(r), 40), m);
  const low = f => (t, k) => { const p = f(t, k); return [p[0] * .985, p[1] - .02, p[2] - .012]; };
  skin(grid(roof, 20, 10), paint); skin(grid(low(roof), 10, 6), lining);
  // the rear window in its frame
  const T = .74, A = .13, B = .80; for (const [t0, t1, k0, k1] of [[-1, 1, 0, A], [-1, 1, B, 1], [-1, -T, A, B], [T, 1, A, B]]) { skin(grid(back, t1 - t0 > 1 ? 20 : 4, 8, t0, t1, k0, k1), paint); skin(grid(low(back), t1 - t0 > 1 ? 20 : 4, 8, t0, t1, k0, k1), lining); } if (glass) skin(grid((t, k) => { const p = back(t, k); return [p[0], p[1] - .004, p[2] - .002]; }, 12, 8, -T, T, A, B), glass);
  const ring = [...Array.from({ length: 13 }, (_, i) => back(lerp(-T, T, i / 12), A)), ...Array.from({ length: 7 }, (_, i) => back(T, lerp(A, B, (i + 1) / 7))), ...Array.from({ length: 12 }, (_, i) => back(lerp(T, -T, (i + 1) / 12), B)), ...Array.from({ length: 7 }, (_, i) => back(-T, lerp(B, A, (i + 1) / 7)))]; put(bar(ring.map(p => [p[0], p[1] + .003, p[2] + .002]), .016, .008), black);
  for (const s of [-1, 1]) {
    const foot = u => { const z = lerp(Z1 + .015, Z2 - .10, u); return [s * lerp(.69, .665, u), belt(z) - .006, z]; }, top = u => back(s, u);
    for (const [d, m] of [[0, paint], [.022, lining]]) skin(Array.from({ length: 7 }, (_, j) => Array.from({ length: 11 }, (_, i) => { const a = foot(i / 10), b = top(i / 10), k = j / 6; return a.map((v, c) => lerp(v, b[c], k) + (c === 0 ? s * (.014 * Math.sin(k * Math.PI) - d) : 0)); })), m);
    // the side window, wound up
    const w0 = z => [s * .672, belt(z) - .004, z], w1 = k => { const p = roof(s, k); return [p[0] * .992, p[1] - .012, p[2]]; }; if (glass) skin(Array.from({ length: 5 }, (_, j) => Array.from({ length: 9 }, (_, i) => { const a = w0(lerp(-.12, Z1 + .01, i / 8)), b = w1(lerp(.06, 1, i / 8)), k = j / 4; return a.map((v, c) => lerp(v, b[c], k) + (c === 0 ? s * .012 * Math.sin(k * Math.PI) : 0)); })), glass);
    put(bar(Array.from({ length: 9 }, (_, i) => { const p = roof(s, i / 8); return [p[0] * 1.002, p[1] - .010, p[2]]; }), .014, .016), black); put(bar([foot(0), top(0)].map(p => [p[0] * .998, p[1], p[2] - .008]), .014, .018), black);
  }
}
