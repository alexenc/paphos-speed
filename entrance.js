// The way to the circuit: one billboard at the small roundabout, three painted arrows, and an inflatable arch where the road enters the circuit. no more signs than that
import * as THREE from './three.js';
import { W, groundH, hashWall } from './world.js';

const hyp = Math.hypot, PI = Math.PI, FONT = '"Saira Condensed", Saira, Arial Narrow, Arial', RED = '#e0121b', YEL = '#ffd400', INK = '#0d1016';
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d', { willReadFrequently: true })); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const lit = (map, k, more) => new THREE.MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: k, ...more });
const check = (g, x, y, w, h, n, m) => { for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { g.fillStyle = (i + j) % 2 ? '#fff' : INK; g.fillRect(x + i * w / n, y + j * h / m, w / n + .5, h / m + .5); } };

// ---------- the arch: one inflated tube, pinched at its seams. R: thickness, IN: half the free width, UP: the free height
export const ARCH = { R: .95, IN: 5.1, UP: 5.4 };
function arch(scene, solid, x, z, ry, box) {
  const { R, IN, UP } = ARCH, X = IN + R, Y = UP + R, K = 2.1, P = [[-X, 0], [-X, Y - K], [-X + K, Y], [X - K, Y], [X, Y - K], [X, 0]], seg = P.slice(1).map((p, i) => hyp(p[0] - P[i][0], p[1] - P[i][1])), L = seg.reduce((a, b) => a + b), N = 150, M = 24;
  const at = s => { for (let i = 0; i < seg.length; i++) { if (s <= seg[i] || i === seg.length - 1) { const u = s / seg[i]; return [P[i][0] + (P[i + 1][0] - P[i][0]) * u, P[i][1] + (P[i + 1][1] - P[i][1]) * u]; } s -= seg[i]; } }, soft = s => { let a = 0, b = 0; for (let k = -4; k <= 4; k++) { const q = at(Math.max(0, Math.min(L, s + k * .16))); a += q[0]; b += q[1]; } return [a / 9, b / 9]; };
  // the print runs along the tube and round it: front in the middle of the lower half, back in the middle of the upper half
  const px = 2048 / L, H = 512, map = canvas(2048, H, g => {
    g.fillStyle = RED; g.fillRect(0, 0, 2048, H); const band = (a, b, c) => { g.fillStyle = c; g.fillRect(a * px, 0, (b - a) * px, H); };
    for (const s of [0, 1]) { const at0 = v => s ? L - v : v, B = (a, b, c) => band(Math.min(at0(a), at0(b)), Math.max(at0(a), at0(b)), c); B(0, 1.2, INK); B(3.2, 3.55, YEL); const q = Math.min(at0(1.2), at0(3.2)); check(g, q * px, 0, 2 * px, H, 4, 12); B(6.35, 6.7, YEL); }
    const text = (y, turn) => { g.save(); g.translate(1024, y); g.rotate(turn); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 124px ${FONT}`; g.lineWidth = 14; g.lineJoin = 'round'; g.strokeStyle = INK; g.strokeText('ACHNA SPEEDWAY', 0, 4, 6.9 * px); g.fillStyle = '#fff'; g.fillText('ACHNA SPEEDWAY', 0, 4, 6.9 * px); g.restore(); }; text(H * .75, 0); text(H * .25, PI);
  });
  const pos = [], uv = [], idx = [], seam = 1.55, n = Math.round(L / seam); for (let i = 0; i <= N; i++) { const s = L * i / N, [cx, cy] = soft(s), a = soft(Math.max(0, s - .1)), b = soft(Math.min(L, s + .1)), l = hyp(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, r = R * (.9 + .1 * Math.pow(Math.abs(Math.sin(PI * n * s / L)), .45)); for (let j = 0; j <= M; j++) { const t = j / M * 2 * PI, o = -Math.cos(t) * r, f = Math.sin(t) * r; /* from the inside over the front to the outside and round the back */ pos.push(cx + nx * o, cy + ny * o, f); uv.push(i / N, .0 + j / M); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const y0 = Math.min(...[-X, X].map(k => groundH(x + Math.cos(ry) * k, z - Math.sin(ry) * k))) - .1, m = new THREE.Mesh(g, lit(map, .3, { side: THREE.DoubleSide })); m.position.set(x, y0, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; scene.add(m);
  // feet, ropes and the fan that keeps it up
  const w = (a, b) => [x + Math.cos(ry) * a + Math.sin(ry) * b, z - Math.sin(ry) * a + Math.cos(ry) * b]; for (const s of [-1, 1]) { const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => w(s * X + a * R, b * R)); c.forEach((p, i) => hashWall(p, c[(i + 1) % 4])); const y = solid(...w(s * X, 0), ry); y(new THREE.CylinderGeometry(R * 1.08, R * 1.16, .34, 20), INK, [0, .1, 0]); for (const f of [-1, 1]) y(new THREE.CylinderGeometry(.018, .018, 5.6, 5), '#e8e6df', [s * .55, 2.35, f * 1.75, f * -.6, 0]); }
  const y = solid(...w(X + 1.75, -.9), ry); y(new THREE.CylinderGeometry(.36, .36, .5, 14).rotateX(PI / 2), YEL, [0, .42, 0]); y(new THREE.BoxGeometry(.7, .1, .6), INK, [0, .05, 0]); y(new THREE.CylinderGeometry(.17, .17, 1.1, 10).rotateZ(PI / 2), '#3a3f47', [-.75, .4, .2]); return [x, z];
}

// ---------- the billboard at the small roundabout: 12.8 by 6.4 m, the road to the circuit leaves to its left. The picture is made by art/achna_ad.py
const BILL = { x: -896.6, z: 1109.6, tx: -868, tz: 1118.5, w: 12.8, h: 6.4, up: 2.9 };
function billboard(scene, solid, C) {
  const { x, z, tx, tz, w, h, up } = BILL, ry = Math.atan2(tx - x, tz - z), y = solid(x, z, ry), mid = up + h / 2, c = Math.cos(ry), s = Math.sin(ry), map = new THREE.TextureLoader().load('tex/achna.webp'); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit(map, .38)); m.position.set(x + s * .16, groundH(x, z) + mid, z + c * .16); m.rotation.y = ry; m.receiveShadow = true; scene.add(m);
  y(new THREE.BoxGeometry(w + .4, h + .4, .24), INK, [0, mid, 0]); y(new THREE.BoxGeometry(w + .4, .08, .8), '#4a5058', [0, up - .3, .5]);
  for (const k of [-3.6, 3.6]) { y(new THREE.BoxGeometry(.42, up + h, .42), '#59616b', [k, (up + h) / 2 - .5, -.34]); y(new THREE.BoxGeometry(1, .5, 1), '#a9a7a0', [k, .05, -.34]); const X = x + c * k - s * .34, Z = z - s * k - c * .34, q = [[-.4, -.4], [.4, -.4], [.4, .4], [-.4, .4]].map(([a, b]) => [X + a, Z + b]); q.forEach((p, i) => hashWall(p, q[(i + 1) % 4])); }
  for (const k of [-4.6, -1.55, 1.55, 4.6]) { y(new THREE.CylinderGeometry(.03, .03, 1.3, 6).rotateX(PI / 2), INK, [k, up + h + .3, .6]); y(new THREE.BoxGeometry(.5, .14, .26), '#dfe3e6', [k, up + h + .25, 1.25]); }
  (W.lamps2 ||= []).push([x + s * 3, z + c * 3, 0]); C.bill = [x, z];
}

// ---------- everything. C: the circuit (way, road, arch); put: adds a shape to the shared model
export function buildEntrance(scene, C, put) {
  const solid = (x, z, ry) => { const y = put(x, z, ry); return (g, c, [a, b, d, rx = 0, rz = 0]) => y(g, c, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz)).setPosition(a, b, d)); };
  const A = C.arch; arch(scene, solid, A.x, A.z, Math.atan2(-A.tx, -A.tz)); (W.lamps2 ||= []).push([A.x - A.tx * 5, A.z - A.tz * 5, 0], [A.x + A.tx * 3, A.z + A.tz * 3, 0]);

  // the way from the roundabout to the circuit: a point every 2 m
  const raw = [...C.way, ...C.road.p.slice(1)], D = []; for (let i = 1; i < raw.length; i++) { const [a, b] = [raw[i - 1], raw[i]], l = hyp(b[0] - a[0], b[1] - a[1]); if (l < .1) continue; const n = Math.max(1, Math.round(l / 2)); for (let k = 0; k < n; k++) D.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
  const dir = i => { const a = D[Math.max(0, i - 1)], b = D[Math.min(D.length - 1, i + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const arrow = (g, x, y, s, t) => { g.save(); g.translate(x, y); g.rotate(t * PI / 2); g.beginPath(); for (const [a, b] of [[0, -1], [.82, -.12], [.34, -.12], [.34, .95], [-.34, .95], [-.34, -.12], [-.82, -.12]]) g.lineTo(a * s, b * s); g.closePath(); g.fill(); g.restore(); };
  billboard(scene, solid, C);
  // arrows and the name on the asphalt, only where the way leaves a road
  const paint = {}, ink = t => paint[t] ||= new THREE.MeshLambertMaterial({ map: canvas(256, 512, g => { g.clearRect(0, 0, 256, 512); g.fillStyle = '#ffd21a'; arrow(g, 128, 150, 118, t); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 150px ${FONT}`; g.save(); g.translate(128, 400); g.scale(1, 1.25); g.fillText('ACHNA', 0, 0, 246); g.restore(); }), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -48 });
  C.paint = []; for (const d of [8, 44, 236]) { const i = Math.round(d / 2); if (i + 4 >= D.length) continue; const pos = [], uv = [], idx = [], n = 8; for (let k = 0; k <= n; k++) { const u = k / n * 5.6 / 2, a = D[i + Math.floor(u)], b = D[i + Math.floor(u) + 1], f = u % 1, X = a[0] + (b[0] - a[0]) * f, Z = a[1] + (b[1] - a[1]) * f, [tx, tz] = dir(i + 1); for (const o of [-1.4, 0, 1.4]) { const x = X - tz * o, z = Z + tx * o; pos.push(x, groundH(x, z) + .228, z); uv.push(o / 2.8 + .5, k / n); } } for (let k = 0; k < n; k++) for (const o of [0, 1]) { const a = k * 3 + o; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, k) => k % 3 === 1 ? 1 : 0), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); const m = new THREE.Mesh(g, ink(0)); m.receiveShadow = true; m.renderOrder = 4; scene.add(m); C.paint.push(D[i]); }
}
