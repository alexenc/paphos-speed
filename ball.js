// The beach ball on the pitch of the stadium. It is always there: cars push it, people on foot kick it, and it bounces off the edges of the pitch.
// A goal counts for the other side, and then the ball comes back from the sky onto the centre spot. In a shared game whoever touched it last
// looks after it and tells the others where it is and what the score is.
import * as THREE from 'three';
import { W, groundH, hashWall, inPoly } from './world.js';
import { pitch, TRACK } from './pafiako.js';
import { num } from './net.js';
import { still } from './lean.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), r2 = v => Math.round(v * 100) / 100, hyp = Math.hypot;
export const R = 1.1;                                                     // metres: as big as a car's bonnet is long, and it still fits under the crossbar
const G9 = 9.81, DRAG = .022, GRASS = .17, H = 1 / 120, WAIT = 1.8, SKY = 32, FAST = 40, BAR = 6.1, DEEP = 5.6, ROOF = 3, POST = .2, X0 = 2, X1 = 70, Z0 = 2, Z1 = 108.7, P0 = 26.8, P1 = 45.2;   // the lines of the pitch and the posts, in metres across and along
// the goals are two and a half times the real size, as wide as the small box in front of them. back: how deep the net is at height h
const back = h => DEEP - (DEEP - ROOF) * clamp(h / BAR, 0, 1);
// the goal at the near end is Blue's, the one at the far end is Red's
const SIDES = [{ n: 'Blue', c: '#2f7bff' }, { n: 'Red', c: '#ff4238' }];
// a car is two boxes, the body and the cabin: [half width, half length, from, to, how far back]
const BOXES = [[.88, 2.1, .1, .78, 0], [.66, 1, .78, 1.32, .25]], BUS = [[1.25, 5.4, .2, 3, 0]];
const C0 = pitch(36, 55.35), AX = pitch(37, 55.35).map((v, i) => v - C0[i]), AZ = pitch(36, 56.35).map((v, i) => v - C0[i]);
const onPitch = (x, z) => { const X = x - C0[0], Z = z - C0[1]; return [36 + X * AX[0] + Z * AX[1], 55.35 + X * AZ[0] + Z * AZ[1]]; };   // metres across and along
const lawn = (x, z) => groundH(x, z) + GRASS;

function skin() {                                                         // six panels in the classic colours, white caps and seams
  const c = document.createElement('canvas'); c.width = 768; c.height = 384; const g = c.getContext('2d', { willReadFrequently: true }); ['#e8332f', '#fbfaf5', '#ffc91f', '#1f78d8', '#fbfaf5', '#25a65a'].forEach((k, i) => { g.fillStyle = k; g.fillRect(i * 128, 0, 129, 384); });
  g.fillStyle = 'rgba(40,40,60,.28)'; for (let i = 0; i < 6; i++) g.fillRect(i * 128 - 1, 0, 3, 384); g.fillStyle = '#fbfaf5'; g.fillRect(0, 0, 768, 30); g.fillRect(0, 354, 768, 30); g.fillStyle = 'rgba(40,40,60,.35)'; g.fillRect(0, 29, 768, 2); g.fillRect(0, 353, 768, 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
function shade() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d', { willReadFrequently: true }), k = g.createRadialGradient(32, 32, 4, 32, 32, 31); k.addColorStop(0, 'rgba(0,0,0,.75)'); k.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = k; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }

// a net behind each goal in the colour of its side
function nets(scene) {
  for (const [e, s, side] of [[Z0, -1, 0], [Z1, 1, 1]]) {
    const V = [], y = lawn(...pitch(36, e)) - .06, at = (a, h, d) => { const [x, z] = pitch(a, e + s * d); return [x, y + h, z]; }, line = (p, q) => V.push(...at(...p), ...at(...q)), step = .55, top = ROOF; const N = Math.round((P1 - P0) / step);
    for (let i = 0; i <= N; i++) { const a = P0 + (P1 - P0) * i / N; line([a, BAR, 0], [a, BAR, top]); line([a, BAR, top], [a, 0, DEEP]); } for (let i = 0; i <= 11; i++) { const h = BAR * i / 11; line([P0, h, back(h)], [P1, h, back(h)]); for (const a of [P0, P1]) line([a, h, 0], [a, h, back(h)]); }
    for (let i = 1; i < 6; i++) line([P0, BAR, top * i / 6], [P1, BAR, top * i / 6]); for (let i = 1; i < 10; i++) { const d = DEEP * i / 10, h = d < top ? BAR : BAR * (DEEP - d) / (DEEP - top); for (const a of [P0, P1]) line([a, 0, d], [a, h, d]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: SIDES[side].c, transparent: true, opacity: .55 })); scene.add(m);
    for (const [p, q] of [[[P0, 0, 0], [P0, BAR, 0]], [[P1, 0, 0], [P1, BAR, 0]], [[P0, BAR, 0], [P1, BAR, 0]]]) { const A = new THREE.Vector3(...at(...p)), B = new THREE.Vector3(...at(...q)), b = new THREE.Mesh(new THREE.CylinderGeometry(POST, POST, A.distanceTo(B) + POST, 14), new THREE.MeshLambertMaterial({ color: SIDES[side].c })); b.position.copy(A).lerp(B, .5); b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); b.castShadow = true; scene.add(b); }
  }
}
// two big scoreboards on tall poles, one above and behind each goal, so that one is always in view from the pitch; the back shows the same to the street
function boards(scene) {
  const w = 22, h = 8.8, c = document.createElement('canvas'), t = new THREE.CanvasTexture(c), lit = new THREE.MeshBasicMaterial({ map: t, toneMapped: false, fog: false }); c.width = 1024; c.height = 410; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  for (const [b, Y] of [[-49, 20.5], [147, 17]]) {
    const [x, z] = pitch(36, b), o = new THREE.Group(), box = (a, b, d, X, y, Z, k) => { const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, d), new THREE.MeshLambertMaterial({ color: k })); m.position.set(X, y, Z); m.castShadow = true; o.add(m); }; o.position.set(x, groundH(x, z), z); o.rotation.y = Math.atan2(C0[0] - x, C0[1] - z); box(w + .7, h + .7, .5, 0, Y, 0, '#2b3140');
    for (const s of [1, -1]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit); f.position.set(0, Y, s * .27); if (s < 0) f.rotation.y = Math.PI; o.add(f); box(.7, Y - h / 2 + 1, .7, s * 7.5, (Y - h / 2 - 1) / 2, 0, '#8b9096'); const X = x + Math.cos(o.rotation.y) * s * 7.5, Z = z - Math.sin(o.rotation.y) * s * 7.5; hashWall([X - .4, Z], [X + .4, Z]); hashWall([X, Z - .4], [X, Z + .4]); } scene.add(still(o));
  }
  return (S, goal = -1) => {                                              // goal: the side that has just scored fills the board
    const q = c.getContext('2d', { willReadFrequently: true }); q.textAlign = 'center'; q.textBaseline = 'middle'; if (goal >= 0) { q.fillStyle = SIDES[goal].c; q.fillRect(0, 0, 1024, 410); q.fillStyle = '#fff'; q.font = '900 300px Saira, Arial'; q.fillText('GOAL!', 512, 222, 960); t.needsUpdate = true; return; }
    q.fillStyle = '#0d121d'; q.fillRect(0, 0, 1024, 410); SIDES.forEach((s, i) => { const X = i ? 770 : 254; q.fillStyle = s.c; q.fillRect(X - 234, 20, 468, 92); q.fillStyle = '#fff'; q.font = '800 70px Saira, Arial'; q.fillText(s.n.toUpperCase(), X, 70); q.font = '800 330px Saira, Arial'; q.fillText(S[i], X, 272, 440); }); q.fillStyle = '#ffd23e'; for (const y of [205, 310]) q.fillRect(497, y, 30, 30); t.needsUpdate = true;
  };
}
// paper thrown up from both posts of the goal that was hit
function confetti(scene) {
  const N = 420, P = new Float32Array(N * 3), K = new Float32Array(N * 3), V = [], g = new THREE.BufferGeometry(), c = new THREE.Color(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(K, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ size: .4, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false })); m.frustumCulled = m.visible = false; scene.add(m); let left = 0;
  return { throw(posts, side) { left = 4; m.visible = true; for (let i = 0; i < N; i++) { const [x, z] = posts[i % 2], a = Math.random() * 6.283, v = Math.random() * 5; P.set([x, lawn(x, z) + 1.5, z], i * 3); V[i] = [Math.cos(a) * v, 9 + Math.random() * 9, Math.sin(a) * v, Math.random() * 6]; c.set(i % 3 ? SIDES[side].c : i % 2 ? '#ffffff' : '#ffd23e').toArray(K, i * 3); } g.attributes.color.needsUpdate = true; },
    update(dt) { if (left <= 0) return; left -= dt; m.visible = left > 0; m.material.opacity = Math.min(1, left); for (let i = 0; i < N; i++) { const v = V[i], j = i * 3; v[1] = Math.max(-2.6, v[1] - 11 * dt); P[j] += (v[0] + Math.sin(left * 4 + v[3])) * dt; P[j + 1] = Math.max(lawn(P[j], P[j + 2]) + .03, P[j + 1] + v[1] * dt); P[j + 2] += (v[2] + Math.cos(left * 4 + v[3])) * dt; } g.attributes.position.needsUpdate = true; } };
}

// G: scene, me(), foot(), cars() (your own), multi(), night(), pos(), beep, bonk
export function makeBall(G) {
  const map = skin(), mat = new THREE.MeshStandardMaterial({ map, roughness: .42, metalness: 0, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0 }), mesh = new THREE.Mesh(new THREE.SphereGeometry(R, 40, 28), mat); mesh.castShadow = mesh.receiveShadow = true; G.scene.add(mesh); mesh.rotation.set(.5, .4, .3);
  const spot = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shade(), transparent: true, depthWrite: false, fog: false, toneMapped: false })); spot.renderOrder = 6; G.scene.add(spot);   // a soft spot straight below shows where it will land
  // where the ball meets the invisible wall, a ring lights up for a moment
  const ring = new THREE.Mesh(new THREE.RingGeometry(.72, 1, 40), new THREE.MeshBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, fog: false })); ring.visible = false; G.scene.add(ring); let glow = 0;
  nets(G.scene); const show = boards(G.scene), paper = confetti(G.scene); let party = 0, flash = false, by = 0;
  // the wheels stand on the grass, which lies a little higher than the ground around it
  const up = W.up; W.up = (x, z, road) => { const dx = x - C0[0], dz = z - C0[1]; if (dx * dx + dz * dz < 9000) { const [a, b] = onPitch(x, z); if (a > 0 && a < 72 && b > 0 && b < 110.7) return GRASS; if (inPoly(TRACK, x, z)) return .13; } return up(x, z, road); };
  const B = { x: C0[0], y: lawn(...C0) + R, z: C0[1], vx: 0, vy: 0, vz: 0, out: 0, drops: 0, score: [0, 0], rest: true }, off = [0, 0, 0], w = new THREE.Vector3(), q = new THREE.Quaternion(), n = new THREE.Vector3(), posts = [Z0, Z1].map(b => [P0, P1].map(a => pitch(a, b)));
  let seq = 0, owner = null, net = null, saw = null, quiet = 0, seen = [0, 0];
  const mine = () => !net || owner === net.me, near = () => { const p = G.pos(); return hyp(p.x - B.x, p.z - B.z) < 160; };

  // ---------- physics
  function push(nx, ny, nz, depth, vx, vy, vz, e) {                       // out of something that moves at v; n points to the ball
    B.x += nx * depth; B.y += ny * depth; B.z += nz * depth; const v = (B.vx - vx) * nx + (B.vy - vy) * ny + (B.vz - vz) * nz; if (v >= 0) return 0; const j = -(1 + e) * v; B.vx += nx * j; B.vy += ny * j; B.vz += nz * j; B.rest = false; return -v;
  }
  function touchCar(s, kind) {                                            // the point of the car nearest to the ball
    const dx = B.x - s.x, dz = B.z - s.z; if (Math.abs(dx) > 7 || Math.abs(dz) > 7) return 0; const sn = Math.sin(s.th), cs = Math.cos(s.th), y0 = s.y - .17, u = dx * cs - dz * sn, f = dx * sn + dz * cs, h = B.y - y0; let hit = 0;      // u: to the right, f: backwards
    for (const [hw, hl, lo, hi, back] of kind === 'bus' ? BUS : BOXES) {
      const pu = clamp(u, -hw, hw), pf = clamp(f, back - hl, back + hl), ph = clamp(h, lo, hi); let a = u - pu, b = h - ph, c = f - pf, d = hyp(a, b, c); if (d >= R) continue; let depth = R - d; if (d < 1e-3) { a = c = 0; b = d = 1; depth = R + hi - h; } a /= d; b /= d; c /= d;
      hit = Math.max(hit, push(a * cs + c * sn, b, c * cs - a * sn, depth, s.wx || 0, 0, s.wz || 0, .4), .01);
    } return hit;
  }
  function touchFoot(f) {
    const y = clamp(B.y, f.y + .3, f.y + 1.6), dx = B.x - f.x, dy = B.y - y, dz = B.z - f.z, d = hyp(dx, dy, dz) || 1e-3; if (d >= R + .34) return 0; const k = f.dir ?? f.th, v = (f.v || 0) * 1.25, l = hyp(dx, dz) || 1; return Math.max(.01, push(dx / l * .97, .24, dz / l * .97, R + .34 - d, -Math.sin(k) * v, 0, -Math.cos(k) * v, .5));
  }
  function move(dt) {
    const sp = hyp(B.vx, B.vy, B.vz), k = 1 / (1 + DRAG * sp * dt); B.vy -= G9 * dt; B.vx *= k; B.vy *= k; B.vz *= k; if (sp > FAST) { B.vx *= FAST / sp; B.vy *= FAST / sp; B.vz *= FAST / sp; }
    B.x += B.vx * dt; B.y += B.vy * dt; B.z += B.vz * dt; const y = lawn(B.x, B.z) + R; let hard = 0;
    if (B.y <= y) {
      if (B.vy < -1.1) { hard = -B.vy; B.vy *= -.68; B.vx *= .93; B.vz *= .93; } else B.vy = 0; B.y = y;
      const v = hyp(B.vx, B.vz), f = v > .02 ? Math.max(0, v - (.55 + v * .3) * dt) / v : 0; B.vx *= f; B.vz *= f; w.set(B.vz / R, 0, -B.vx / R);   // rolling; the pitch slopes, but the ball stays where it is left
    }
    for (const P of posts) if (Math.abs(P[0][0] - B.x) < 25 && Math.abs(P[0][1] - B.z) < 25) { const g = lawn(...P[0]); for (const [px, pz] of P) { const d = hyp(B.x - px, B.z - pz) || 1; if (d < R + POST && B.y < g + BAR) hard = Math.max(hard, push((B.x - px) / d, 0, (B.z - pz) / d, R + POST - d, 0, 0, 0, .55)); }
      const ex = P[1][0] - P[0][0], ez = P[1][1] - P[0][1], t = clamp(((B.x - P[0][0]) * ex + (B.z - P[0][1]) * ez) / (ex * ex + ez * ez), 0, 1), dx = B.x - P[0][0] - ex * t, dy = B.y - g - BAR, dz = B.z - P[0][1] - ez * t, d = hyp(dx, dy, dz) || 1; if (d < R + POST && dy > -.55) hard = Math.max(hard, push(dx / d, dy / d, dz / d, R + POST - d, 0, 0, 0, .55)); }
    return Math.max(hard, edges());
  }
  // the edges of the pitch hold the ball at any height and let the cars through; only the goals are open, up to the net
  function edges() {
    const [a, b] = onPitch(B.x, B.z), e = b < 55.35 ? 0 : 1, d = e ? b - Z1 : Z0 - b, low = B.y < lawn(B.x, B.z) + BAR - .5, mouth = a > P0 && a < P1 && low; let hard = 0;
    const stop = (n, over, k, wall) => { if (over <= 0) return; const s = push(n[0], 0, n[1], over, 0, 0, 0, k); hard = Math.max(hard, s); if (wall && s > 1.5 && glow < .7) { glow = 1; ring.position.set(B.x - n[0] * R, B.y, B.z - n[1] * R); ring.rotation.y = Math.atan2(n[0], n[1]); } }, neg = v => [-v[0], -v[1]], inn = e ? neg(AZ) : AZ;
    if (d > 0 && low) { stop(AX, P0 + R - a, .2); stop(neg(AX), a - P1 + R, .2); const g = lawn(B.x, B.z), roof = g + BAR - .5 - (R - .5) * clamp(d / R, 0, 1); stop(inn, d + R - back(B.y - g), .15); if (B.y > roof) { B.y = roof; B.vy = Math.min(B.vy, 0); } return hard; }          // in the net
    if (!mouth) stop(inn, d + R, .75, true); stop(AX, X0 + R - a, .75, true); stop(neg(AX), a - X1 + R, .75, true); return hard;
  }
  function rules(dt) {                                                    // a goal when all of it is over the line, as in football
    if (B.out) { B.out += dt; if (B.out > WAIT && mine()) drop(); return; }
    const b = onPitch(B.x, B.z)[1], e = b < Z0 - R ? 0 : b > Z1 + R ? 1 : -1; if (e < 0) return; B.out = .001; if (mine()) B.score = B.score.map((v, i) => i === e ? v : v + 1);
  }
  function drop() { Object.assign(B, { x: C0[0], y: lawn(...C0) + SKY, z: C0[1], vx: 0, vy: -4, vz: 0, out: 0, rest: false }); B.drops++; off.fill(0); }
  function run(t, hear) { for (let i = 0, k = Math.max(1, Math.ceil(t / H)); i < k; i++) { const h = move(t / k); if (hear && h > 1.5) bonk(h * .6); rules(t / k); } if (B.vy === 0 && !B.vx && !B.vz && !B.out && Math.abs(B.y - lawn(B.x, B.z) - R) < .01) B.rest = true; }
  function bonk(v) { if (quiet > 0) return; const p = G.pos(), d = hyp(p.x - B.x, p.z - B.z); if (d > 120) return; quiet = .09; G.bonk(clamp(v / 14, .08, 1) / (1 + (d / 18) ** 1.5)); }

  // ---------- shared game. b = [how many times it changed hands, when, x, y, z, vx, vy, vz, time since the goal, drops, Blue, Red]
  function pack() { if (!net || owner !== net.me) return null; return [seq, Math.round(net.clk() * 1000) / 1000, r2(B.x), r2(B.y), r2(B.z), r2(B.vx), r2(B.vy), r2(B.vz), r2(B.out), B.drops, ...B.score]; }
  function claim() { if (net && owner !== net.me) { if (owner === null) B.score = [0, 0]; owner = net.me; seq++; } }
  function listen(M) {
    if (M.net !== net) { net = M.net; owner = saw = null; seq = 0; } if (!net?.me) return;
    let b = null, id = null, at = -1; for (const p of M.remotes.values()) if (Array.isArray(p.b) && p.b.length > 11) { const s = num(p.b[0], 0, 1e9); if (s > at || s === at && p.id < id) { b = p.b; id = p.id; at = s; } }
    if (b && b !== saw && (at > seq || at === seq && (id === owner || owner === null || id < owner))) {
      saw = b; const X = B.x + off[0], Y = B.y + off[1], Z = B.z + off[2], joined = owner === null, fresh = joined || num(b[9], 0, 1e9) !== B.drops; seq = at; owner = id;
      Object.assign(B, { x: num(b[2], C0[0] - 200, C0[0] + 200, C0[0]), y: num(b[3], 0, 300, B.y), z: num(b[4], C0[1] - 200, C0[1] + 200, C0[1]), vx: num(b[5], -60, 60), vy: num(b[6], -60, 60), vz: num(b[7], -60, 60), out: num(b[8], 0, 9), drops: num(b[9], 0, 1e9), score: [num(b[10], 0, 9999) | 0, num(b[11], 0, 9999) | 0], rest: false }); if (joined) { seen = B.score; party = 0; show(seen); }
      const age = clamp(net.clk() - num(b[1], 0, 1e9), 0, .5); if (age > .004) run(age, false); if (fresh) off.fill(0); else { off[0] = X - B.x; off[1] = Y - B.y; off[2] = Z - B.z; if (hyp(...off) > 14) off.fill(0); }
    }
    if (M.host && owner !== net.me && (owner === null || !M.awake(owner))) claim();   // nobody looks after it, or that player has gone
  }

  show(seen); return { B, pack, mesh, get owner() { return owner; }, get seq() { return seq; }, dot: () => [B.x, B.z],
    update(dt) {
      const M = G.multi(), me = G.me(), f = G.foot(); quiet -= dt; listen(M); let hit = 0;
      if (me) { const h = touchCar(me.s, me.kind); if (h) { claim(); hit = h; } } else if (f && !f.ride && !G.inside()) { const h = touchFoot(f); if (h) { claim(); hit = h; } }
      for (const L of [G.cars(), M.cars(), W.rivals || []]) for (const c of L) if (c !== me && c.s) hit = Math.max(hit, touchCar(c.s, c.kind)); for (const t of M.walkers()) hit = Math.max(hit, touchFoot({ x: t.x, z: t.z, y: lawn(t.x, t.z), v: 0, th: 0 })); if (hit > .8) bonk(hit);
      if (!B.rest) run(dt, true); else w.set(0, 0, 0);
      if (B.score[0] !== seen[0] || B.score[1] !== seen[1]) { const i = B.score[0] > seen[0] ? 0 : B.score[1] > seen[1] ? 1 : -1; seen = B.score; flash = false; party = 0; show(seen); if (i >= 0) { by = i; party = 2.4; paper.throw(posts[1 - i], i); if (near()) { G.beep(880, .14); setTimeout(() => G.beep(1175, .35), 150); } } }
      if (party > 0) { party -= dt; const on = party > 0 && party % .6 < .4; if (on !== flash) { flash = on; show(seen, on ? by : -1); } } paper.update(dt);
      glow = Math.max(0, glow - dt * 2.4); ring.visible = glow > 0; if (glow) { ring.scale.setScalar(R * (.7 + (1 - glow) * 1.9)); ring.material.opacity = glow * .75; }
      const e = Math.exp(-dt * 9); for (let i = 0; i < 3; i++) off[i] *= e; const a = w.length(); if (a > .01) mesh.quaternion.premultiply(q.setFromAxisAngle(n.copy(w).divideScalar(a), a * dt));
      const x = B.x + off[0], z = B.z + off[2], g = lawn(x, z), y = Math.max(g + R, B.y + off[1]), p = G.pos(), k = hyp(p.x - x, p.z - z) < (W.phone ? 450 : 800); mesh.position.set(x, y, z); mesh.visible = k; mat.emissiveIntensity = G.night() * .3; const h = y - g - R; spot.visible = k; spot.position.set(x, g + .06, z); spot.scale.setScalar(R * (1 + Math.min(h, 32) * .03)); spot.material.opacity = clamp(.62 - h * .012, .2, .62);
    } };
}
