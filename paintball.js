// Paintball: whoever walks onto the field gets a mask, a vest and a paint gun, and plays. Three hits, or one on the mask, and you are out for a moment;
// each player put out is a point. Computer players fill the field when there are few people.
// In a shared game there is no referee. Every player tells the others about itself (presence key `w`): the match it knows, its shots, whom it hit, and who put it out.
// The shooter decides about a hit, the one who was hit counts it, and points follow from who says "that one put me out". The player with the lowest tag runs the computer players.
import * as THREE from 'three';
import { W, groundH, hitWalls } from './world.js';
import { FIELD, SPAWNS, cover, inField, ray, clear, path } from './pbfield.js';
import { person, HERO, SPINE, HEAD } from './folk.js';
import { bin } from './avatar.js';
import { animate, newMove } from './pbmove.js';
import { merge, at } from './cars.js';
import { num, enc, dec } from './net.js';

const V3 = THREE.Vector3, { PI, sin, cos, hypot, abs, min, max } = Math, clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t, step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const angd = (a, b) => { let d = (b - a) % 6.28319; return d > PI ? d - 6.28319 : d < -PI ? d + 6.28319 : d; }, r2 = v => Math.round(v * 100) / 100, $ = i => document.getElementById(i);
export const RULES = { len: 300, solo: 15, team: 25, lead: 5, rest: 12, back: 3, safe: 2, hp: 3, mag: 40 };
const SPEED = 62, FALL = 5, LIFE = 1.7, RATE = .135, RELOAD = 1.5, X0 = FIELD.x - 60, Z0 = FIELD.z - 80, NOBODY = '0000';
const PAL = ['#ff3b30', '#2f8bff', '#ffcc1a', '#2ecc5e', '#ff5fb0', '#ff8a1f', '#a66bff', '#22d3d8'], TEAMS = [{ n: 'Blue', c: '#2f8bff' }, { n: 'Red', c: '#ff3b30' }], BOTS = ['Stavros', 'Eleni', 'Kostas', 'Despo', 'Panikos', 'Androulla', 'Yiannis'], LOOKS = [903, 12, 905, 31, 44, 58, 67];
const tagOf = id => { let h = 2166136261; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619); return enc((h >>> 0) % 16777213 + 1, 4); };
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;

// ---------- the gun, the mask and the vest
let gear = null;
function things() {
  if (gear) return gear; const cyl = (r, l, n = 12, r1 = r) => new THREE.CylinderGeometry(r, r1, l, n).rotateX(PI / 2), box = (w, h, d) => new THREE.BoxGeometry(w, h, d), ball = r => new THREE.SphereGeometry(r, 14, 10);
  // the muzzle points to -z; 0,0,0 is the top of the grip
  const gun = merge([[box(.036, .058, .2), '#23262c', at(0, .034, -.05)], [box(.03, .02, .16), '#c9ced6', at(0, .069, -.05)], [cyl(.0125, .3), '#15171b', at(0, .042, -.29)], [cyl(.016, .07), '#8f959e', at(0, .042, -.17)], [cyl(.0155, .035), '#8f959e', at(0, .042, -.43)], [box(.028, .1, .038), '#17191d', at(0, -.035, .012, .22)], [box(.026, .085, .034), '#17191d', at(0, -.03, -.135, -.1)], [box(.012, .008, .07), '#3a3f47', at(0, -.018, -.045)], [box(.02, .03, .05), '#3a3f47', at(0, .09, -.075)], [ball(.058), '#2a2e35', at(0, .148, -.055, 0, 0, 0, .8, .85, 1.35)], [box(.05, .012, .085), '#14161a', at(0, .192, -.05)], [cyl(.032, .19, 16), '#b9bfc8', at(.0, -.028, .17, .18)], [ball(.032), '#b9bfc8', at(0, -.045, .265)], [cyl(.014, .05), '#6d737c', at(0, -.008, .06, .18)]]);
  // the same gun as you see it through your own eyes: a flat hopper that leaves the view free, and two gloves
  const near = merge([[box(.036, .058, .2), '#23262c', at(0, .034, -.05)], [box(.026, .014, .19), '#c9ced6', at(0, .068, -.05)], [cyl(.0125, .3), '#15171b', at(0, .042, -.29)], [cyl(.016, .07), '#8f959e', at(0, .042, -.17)], [cyl(.0155, .035), '#8f959e', at(0, .042, -.43)], [box(.028, .1, .038), '#17191d', at(0, -.035, .012, .22)], [box(.026, .085, .034), '#17191d', at(0, -.03, -.135, -.1)], [box(.018, .02, .04), '#3a3f47', at(0, .082, -.075)], [ball(.05), '#3b424c', at(0, .112, -.08, 0, 0, 0, .72, .55, 1.3)], [box(.038, .006, .06), '#ff8a1f', at(0, .139, -.08)], ...[[0, -.045, .012, .22, 1], [0, -.05, -.137, -.1, -1]].flatMap(([x, y, z, a, s]) => [[new THREE.CapsuleGeometry(.03, .035, 5, 12), '#3a3f48', at(x, y, z, a, 0, 0, .95, 1, 1.05)], ...[0, 1, 2, 3].map(i => [new THREE.CapsuleGeometry(.0095, .034, 4, 8).rotateZ(PI / 2), '#2b2f36', at(x - .004 * s, y + .03 - i * .02, z - .03, a)]), [new THREE.CapsuleGeometry(.032, .3, 5, 12).rotateX(1.2), '#59616d', at(x + s * .035, y - .085, z + .185, 0, s * .2)]])]);
  // measured from the joint of the neck: the eyes are at about .13
  const mask = merge([[new THREE.SphereGeometry(.112, 20, 12, 0, PI * 2, 0, PI).scale(.93, .72, 1), '#17191d', at(0, .098, -.03)], [box(.13, .02, .05), '#24272d', at(0, .183, -.095, .35)], [box(.09, .05, .05), '#202329', at(0, .045, -.12, -.25)], ...[-1, 1].flatMap(s => [0, 1, 2].map(i => [box(.03, .006, .02), '#5b616b', at(s * .035, .064 - i * .013, -.139 + i * .004, -.25, s * -.35)])), ...[-1, 1].map(s => [new THREE.CylinderGeometry(.03, .03, .014, 14).rotateZ(PI / 2), '#2c3037', at(s * .098, .115, .0)])]);
  const lens = new THREE.SphereGeometry(.1, 18, 8, PI * 1.18, PI * .64, PI * .36, PI * .24).rotateY(0).scale(1.02, 1, 1.22);
  const std = (o = {}) => new THREE.MeshStandardMaterial({ roughness: .55, metalness: 0, ...o });
  return gear = { gun, near, mask, lens, dark: std({ vertexColors: true, roughness: .42 }), glass: std({ color: '#ff9a2e', roughness: .08, metalness: .75 }), cloth: std({ roughness: .85, side: THREE.DoubleSide }), blob: new THREE.SphereGeometry(1, 8, 6), wet: new THREE.MeshStandardMaterial({ roughness: .2 }) };
}
// the vest: rings around the chest, pushed out until they lie over whatever this body wears (but not over a backpack)
const vests = new WeakMap(), RINGS = [[1.0, .176, .122], [1.03, .19, .134], [1.12, .195, .138], [1.21, .2, .142], [1.3, .204, .142], [1.37, .19, .136], [1.41, .165, .124], [1.445, .115, .1]];
function vestOf(body) {
  const g = body.children[0].geometry; let v = vests.get(g); if (v) return v; const p = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, n = 28, R = RINGS.map(() => new Float32Array(n));
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < .96 || y > 1.48) continue; let b = 0, w = 0; for (let k = 0; k < 4; k++) { const q = sw.getComponent(i, k); if (q > w) { w = q; b = si.getComponent(i, k); } } if (b > SPINE) continue; const x = p.getX(i), z = p.getZ(i), r = hypot(x, z), a = (Math.atan2(z, x) / (2 * PI) + 1) * n; for (let j = 0; j < R.length; j++) if (abs(y - RINGS[j][0]) < .05) for (const k of [Math.floor(a), Math.floor(a) + 1]) if (r > R[j][k % n]) R[j][k % n] = r; }
  const P = [], I = []; RINGS.forEach(([y, w, d], j) => { const base = Array.from({ length: n }, (_, i) => { const c = cos(i / n * 2 * PI), s = sin(i / n * 2 * PI); return (abs(c / w) ** 2.7 + abs(s / d) ** 2.7) ** (-1 / 2.7); }), r = base.map((b, i) => clamp(R[j][i] + .015, b * .84, b * (j > 5 ? 1.25 : 1.42))); for (let i = 0; i < n; i++) { const q = max(r[i], (r[(i + 1) % n] + r[(i + n - 1) % n]) / 2), a = i / n * 2 * PI; P.push(cos(a) * q, y, sin(a) * q); } });
  for (let j = 0; j < RINGS.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; I.push(a, a + n, b, b, a + n, b + n); } v = new THREE.BufferGeometry(); v.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); v.setIndex(I); v.computeVertexNormals(); g.addEventListener('dispose', () => v.dispose()); vests.set(g, v); return v;
}
const kits = new WeakMap(), all = new Set();
function kit(body) {                                                       // what this body wears on the field; made once and then shown or hidden
  let k = kits.get(body); if (k) return k; const T = things(), B = body.userData.bones, m = (g, a, b) => { const o = new THREE.Mesh(g, a); o.castShadow = true; b.add(o); return o; }, cloth = T.cloth.clone();
  k = { body, cloth, gun: m(T.gun, T.dark, B[SPINE]), vest: m(vestOf(body), cloth, B[SPINE]), mask: m(T.mask, T.dark, B[HEAD]), lens: m(T.lens, T.glass, B[HEAD]), dots: [], on: true }; k.lens.position.set(0, .118, -.012); fit(k); kits.set(body, k); all.add(k); return k;
}
// to the size of the body, which changes with the look the player picks
function fit(k) { const J = k.J = k.body.userData.joints, s = J[SPINE]; k.vest.geometry = vestOf(k.body); k.vest.position.set(-s[0], -s[1], -s[2]); }
function wear(body, on, color) {
  const k = kits.get(body); if (!on && !k?.on) return; const q = k || kit(body); if (q.J !== body.userData.joints) fit(q); if (q.on !== on || q.c !== color) { q.on = on; for (const o of [q.gun, q.vest, q.mask, q.lens]) o.visible = on; if (color) q.cloth.color.set(q.c = color); if (!on) { wipe(q); body.rotation.x = 0; const p = body.userData.bones[0].position; p.x = p.z = 0; } }
  body.userData.bones[HEAD].children.forEach(o => { if (o.userData.hat) o.visible = !on; }); return q;
}
const wipe = k => { for (const o of k.dots) { o.parent?.remove(o); o.material.dispose(); } k.dots.length = 0; };
function stain(body, x, y, z, color) {                                    // paint on the vest or the mask, where the ball came from
  const k = kits.get(body); if (!k?.on) return; const T = things(), head = y > 1.5, a = Math.atan2(x, z), B = body.userData.bones, o = new THREE.Mesh(T.blob, T.wet.clone()); o.material.color.set(color); if (head) { o.position.set(sin(a) * .1, .1, cos(a) * .118 - .03); o.scale.set(.045, .045, .02); } else { o.position.set(sin(a) * .19, clamp(y, 1.05, 1.38) - body.userData.joints[SPINE][1], cos(a) * .137 + .004); o.scale.set(.06, .055, .014); } o.rotation.y = a; B[head ? HEAD : SPINE].add(o); k.dots.push(o); if (k.dots.length > 6) { const q = k.dots.shift(); q.parent.remove(q); q.material.dispose(); }
}

const qh = new THREE.Quaternion();
export function makePaintball(G) {
  const { scene, look } = G, cfg = G.save.pb = Object.assign({ mode: 0, bots: -1, wins: 0, pts: 0, games: 0 }, G.save.pb);
  const mk = (tag, bot = -1) => ({ tag, bot, name: '', color: '#fff', x: 0, y: 0, z: 0, up: 0, th: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, crouch: 0, low: 0, down: 0, hp: RULES.hp, D: 0, by: NOBODY, safe: 0, back: 0, pts: 0, team: 0, n: 0, shots: [], alive: true, seenD: null, body: null });
  const me = mk('me00'), P = new Map(), bots = [], balls = [], shared = { net: undefined }; let on = false, M = null, over = null, reload = 0, ammo = RULES.mag, wait = 0, H = 0, hits = [], feed = [], now = 0, bloom = 0, kick = 0, crouch = false, joined = 0, uiT = 0, mark = 0, hurt = 0, paid = null, tip = 0, told = null, keeper = null, even = 0, near = 0;
  const T = { fire: 0, zoom: 0, lock: true }, heard = new Map(), clk = () => { const m = G.multi(); return m?.on ? m.clk() : now; }, F = () => [...(on ? [me] : []), ...P.values(), ...bots], humans = () => (on ? 1 : 0) + P.size;
  const phase = t => !M ? 'none' : M.end || t > M.k + RULES.len ? 'over' : t < M.k ? 'ready' : 'play', ends = () => M.end || M.k + RULES.len, enemy = (a, b) => a !== b && !(M?.mode && a.team === b.team);
  const colorOf = f => M?.mode ? TEAMS[f.team].c : f.color, nameOf = t => t === me.tag ? 'You' : F().find(f => f.tag === t)?.name || 'Somebody';

  // ---------- paint: flying balls, drops and splashes on things. Copies of one shape each
  const many = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.count = 0; o.setColorAt(0, new THREE.Color()); scene.add(o); return o; }, MX = new THREE.Matrix4(), QT = new THREE.Quaternion(), CO = new THREE.Color(), va = new V3(), vb = new V3(), vc = new V3(), UPZ = new V3(0, 0, 1);
  const flying = many(new THREE.SphereGeometry(.05, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: true }), 160), drops = many(new THREE.SphereGeometry(.028, 6, 4), new THREE.MeshStandardMaterial({ roughness: .3 }), 240), SN = W.phone ? 260 : 900, spray = [];
  const blot = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647; g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.283, q = 27 * (.8 + .4 * r()); g.lineTo(64 + cos(a) * q, 64 + sin(a) * q); } g.fill(); for (let i = 0; i < 17; i++) { const a = r() * 6.283, l = 26 + r() * 28, w = 2 + r() * 5; g.lineCap = 'round'; g.lineWidth = w * .8; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(64 + cos(a) * 20, 64 + sin(a) * 20); g.lineTo(64 + cos(a) * l, 64 + sin(a) * l); if (i % 2) g.stroke(); g.beginPath(); g.arc(64 + cos(a) * l, 64 + sin(a) * l, w, 0, 7); g.fill(); } const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; })();
  const marks = many(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ alphaMap: blot, alphaTest: .5, roughness: .28, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -32, side: THREE.DoubleSide }), SN); marks.receiveShadow = true; marks.material.alphaMap.channel = 0; let mi = 0, kept = 0;
  function splat(x, y, z, n, color, old) {
    if (mi < kept && !old || mi >= SN) mi = kept; const s = .24 + Math.random() * .2; QT.setFromUnitVectors(UPZ, n); qh.setFromAxisAngle(UPZ, Math.random() * 6.28); QT.multiply(qh); marks.setMatrixAt(mi, MX.compose(va.set(x, y, z).addScaledVector(n, .012), QT, vb.set(s, s, s))); marks.setColorAt(mi, CO.set(color)); mi++; if (old) kept = min(mi, SN >> 1); marks.count = max(marks.count, mi); marks.instanceMatrix.needsUpdate = marks.instanceColor.needsUpdate = true;
  }
  function burst(x, y, z, n, color, k = 7) { for (let i = 0; i < k && spray.length < 240; i++) spray.push({ x, y, z, vx: n.x * 2.4 + gauss() * 2.4, vy: n.y * 2.4 + 1.2 + gauss() * 1.8, vz: n.z * 2.4 + gauss() * 2.4, t: .55, c: color }); }
  function drawPaint(dt) {
    let i = 0; for (const b of balls) { if (i >= 160) break; va.set(b.x, b.y, b.z); vb.set(b.vx, b.vy, b.vz).normalize(); flying.setMatrixAt(i, MX.compose(va, QT.setFromUnitVectors(UPZ, vb), vc.set(1, 1, 3.2))); flying.setColorAt(i++, CO.set(b.c)); } flying.count = i; flying.instanceMatrix.needsUpdate = true; flying.instanceColor.needsUpdate = true; i = 0;
    for (let k = spray.length; k--;) { const s = spray[k]; if ((s.t -= dt) <= 0) { spray.splice(k, 1); continue; } s.vy -= 11 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; const q = min(1, s.t * 4); drops.setMatrixAt(i, MX.compose(va.set(s.x, s.y, s.z), QT.identity(), vb.set(q, q, q))); drops.setColorAt(i++, CO.set(s.c)); } drops.count = i; drops.instanceMatrix.needsUpdate = drops.instanceColor.needsUpdate = true;
  }
  const ear = (x, y, z) => { const c = G.cam.position; return 1 / (1 + (hypot(x - c.x, y - c.y, z - c.z) / 9) ** 1.5); };

  // ---------- shots
  function launch(f, x, y, z, yaw, pitch, age = 0) {
    const c = cos(pitch), b = { x, y, z, vx: -sin(yaw) * c * SPEED, vy: sin(pitch) * SPEED, vz: -cos(yaw) * c * SPEED, t: 0, f, c: colorOf(f) }; balls.push(b); if (balls.length > 160) balls.shift(); f.flash = .05; const v = ear(x, y, z); if (v > .03) G.snd.marker(f === me ? .5 : v * .5); if (age > .01) fly(b, min(age, .5)); return b;
  }
  function fire(f, x, y, z, yaw, pitch) { f.n++; f.shots.push([clk(), x, y, z, yaw, pitch]); if (f.shots.length > (f.bot < 0 ? 7 : 3)) f.shots.shift(); launch(f, x, y, z, yaw, pitch); }
  const packShots = f => f.shots.map(([t, x, y, z, a, p]) => enc(Math.round(t * 100) % 262144, 3) + enc((x - X0) * 20, 2) + enc((y - y0 + 20) * 50, 2) + enc((z - Z0) * 20, 2) + enc((angd(0, a) + PI) * 650, 2) + enc((p + PI / 2) * 1300, 2)).join(''), y0 = groundH(FIELD.x, FIELD.z);
  function readShots(f, n, s) {
    if (typeof s !== 'string') return; const k = Math.floor(s.length / 13), T = clk(), fresh = f.got === undefined ? 0 : clamp(n - f.got, 0, k); f.got = n;
    for (let i = k - fresh; i < k; i++) { const o = i * 13, t = dec(s, o, 3) / 100; let age = (T - t) % 2621.44; if (age < 0) age += 2621.44; if (age > 2620) age = 0; if (age > 1.2) continue; launch(f, dec(s, o + 3, 2) / 20 + X0, dec(s, o + 5, 2) / 50 + y0 - 20, dec(s, o + 7, 2) / 20 + Z0, dec(s, o + 9, 2) / 650 - PI, dec(s, o + 11, 2) / 1300 - PI / 2, age); }
  }
  // the nearest player that a straight piece of flight touches
  function touch(b, dx, dy, dz, tm) {
    let best = null; for (const f of F()) {
      if (f === b.f || !f.alive || !enemy(b.f, f)) continue; const top = f.y + mix(1.8, 1.34, f.low), lo = f.y + .15, r = .3 + (b.f === me && G.isTouch() ? .1 : .03), fx = f.x - b.x, fz = f.z - b.z, h2 = dx * dx + dz * dz || 1e-9, t = clamp((fx * dx + fz * dz) / h2, 0, 1); if (t > tm) continue; const ex = b.x + dx * t - f.x, ez = b.z + dz * t - f.z, d = hypot(ex, ez), y = b.y + dy * t; if (d > r || y < lo || y > top) continue; const back = Math.sqrt(max(0, r * r - d * d) / h2), t1 = max(0, t - back); if (!best || t1 < best.t) best = { t: t1, f, head: y > top - .29, y: y - f.y };
    } return best;
  }
  function fly(b, dt) {
    let left = dt; while (left > 1e-5 && !b.dead) {
      const h = min(left, 1 / 90); left -= h; b.t += h; b.vy -= FALL * h; const dx = b.vx * h, dy = b.vy * h, dz = b.vz * h, w = ray(b.x, b.y, b.z, dx, dy, dz), tm = w ? w.t : 1, q = touch(b, dx, dy, dz, tm);
      if (q) { b.dead = 1; const x = b.x + dx * q.t, y = b.y + dy * q.t, z = b.z + dz * q.t; struck(b, q, x, y, z); return; } if (w) { b.dead = 1; const x = b.x + dx * w.t, y = b.y + dy * w.t, z = b.z + dz * w.t; splat(x, y, z, w.n, b.c); burst(x, y, z, w.n, b.c, 5); const v = ear(x, y, z); if (v > .06) G.snd.splat(v * .35); return; }
      b.x += dx; b.y += dy; b.z += dz; const g = groundH(b.x, b.z) + W.up(b.x, b.z); if (b.y < g) { b.dead = 1; va.set(0, 1, 0); const n = va.clone(); splat(b.x, g, b.z, n, b.c); burst(b.x, g + .03, b.z, n, b.c, 4); return; }
      if (b.t > LIFE || !inField(b.x, b.z, .05) && b.y < g + FIELD.net + .2) { b.dead = 1; vc.set(-Math.sign(b.x - FIELD.x), 0, 0); burst(b.x, b.y, b.z, vc, b.c, 3); }
    }
  }
  function struck(b, q, x, y, z) {
    const f = q.f, n = new V3(-b.vx, 1, -b.vz).normalize(); burst(x, y, z, n, b.c, 11); const v = ear(x, y, z); if (v > .05) G.snd.splat(v * (f === me ? .9 : .6)); if (f.body && f.safe < clk()) { const a = -f.yaw, ox = -b.vx / SPEED, oz = -b.vz / SPEED; stain(f.body, ox * cos(a) + oz * sin(a), q.y, -ox * sin(a) + oz * cos(a), b.c); }
    const T = clk(), live = phase(T) === 'play'; if (!live || f.safe > T) return; const mine = b.f === me, bot = b.f.bot >= 0;
    if (mine) { mark = .16; if (q.head) mark = .3; G.snd.tick(q.head ? 1 : 0); }
    if (f === me) { if (bot) damage(me, b.f.tag, q.head); }                      // a person who shot at me tells me so: see readHits
    else if (f.bot >= 0) { if (keeper === me && (mine || bot)) damage(f, b.f.tag, q.head); else if (mine) tell(f, q.head); }
    else if (mine) tell(f, q.head);
  }
  const tell = (f, head) => { hits.push([++H, f.tag, f.D, head ? 1 : 0]); if (hits.length > 6) hits.shift(); };
  function damage(f, by, head) {
    if (!f.alive || by === f.tag) return; f.hp -= head ? RULES.hp : 1; if (f === me) { hurt = 1; if (!G.calm) kick = 1; const s = document.createElement('i'), side = Math.floor(Math.random() * 4), c = colorOf(F().find(q => q.tag === by) || me); s.style.cssText = `--c:${c};left:${side < 2 ? side * 100 + (1 - side * 2) * (4 + Math.random() * 16) : 25 + Math.random() * 50}%;top:${side < 2 ? 10 + Math.random() * 70 : side < 3 ? 6 : 92}%;--s:${(.7 + Math.random() * .9).toFixed(2)};--r:${Math.random() * 360 | 0}deg`; $('pbV').append(s); setTimeout(() => s.remove(), 4200); while ($('pbV').children.length > 7) $('pbV').firstChild.remove(); }
    else { f.scare = 1.4; f.path = null; } if (f.hp <= 0) out(f, by);
  }
  function out(f, by) { f.hp = 0; f.alive = false; f.D++; f.by = by; f.back = clk() + RULES.back; if (f === me) { crouch = false; T.fire = 0; G.snd.thump(.7); } }

  // ---------- who is on the field, and what the others say
  function readPeer(p) {
    const w = p.w; if (!Array.isArray(w) || w.length < 16 || !p.st || p.st.X === undefined || !p.foot || !G.multi().awake(p.id)) return null; const tag = tagOf(p.id); let f = P.get(tag); if (!f) P.set(tag, f = mk(tag)); const o = p.st;
    Object.assign(f, { name: p.name, x: o.X, z: o.Z, th: o.T, vx: o.wx, vz: o.wz, body: p.body, peer: p }); f.up = num(w[11], 0, 3); f.y = groundH(f.x, f.z) + W.up(f.x, f.z) + f.up; f.aim = [num(w[7], -7, 7), num(w[8], -1.6, 1.6)]; if (f.w === w) return f; f.w = w;
    f.D = num(w[3], 0, 1e6) | 0; f.by = String(w[4]).slice(0, 4); f.hp = num(w[5], 0, 9); const g = num(w[6], 0, 63) | 0; f.alive = !!(g & 1); f.crouch = g & 2 ? 1 : 0; f.safe = g & 4 ? 1e12 : 0; f.aiming = g & 8; f.fill = g & 16; f.k = num(w[0], 0, 1e9); f.pts = f.k === M?.k ? num(w[9], 0, 999) | 0 : 0; f.team = num(w[10], 0, 1) | 0; readShots(f, num(w[12], 0, 1e9), w[13]);
    const m = { k: f.k, mode: num(w[1], 0, 1) | 0, end: num(w[2], 0, 1e9) }; if (m.k && m.k < clk() + 20) { if (!M || m.k > M.k) begin(m); else if (m.k === M.k && m.end && (!M.end || m.end < M.end)) M.end = m.end; }
    const Hn = num(w[14], 0, 1e9), s = typeof w[15] === 'string' ? w[15] : '', k = Math.floor(s.length / 11), was = heard.get(tag); heard.set(tag, Hn); if (was !== undefined && Hn > was) for (let i = max(0, k - (Hn - was)); i < k; i++) { const t = s.slice(i * 11 + 3, i * 11 + 7), life = dec(s, i * 11 + 7, 3), head = s[i * 11 + 10] === '1', q = t === me.tag ? on ? me : null : keeper === me ? bots.find(b => b.tag === t) : null; if (q && q.alive && q.D === life && q.safe < clk() && phase(clk()) === 'play') damage(q, tag, head); }
    return f;
  }
  const flags = (f, t) => (f.alive ? 1 : 0) | (f.crouch ? 2 : 0) | (f.safe > t ? 4 : 0) | (f.aiming ? 8 : 0) | (f.loading > 0 ? 16 : 0);
  const packBot = (b, t) => enc(b.D, 3) + b.by + enc(b.hp, 1) + enc(flags(b, t), 1) + enc((b.x - X0) * 20, 2) + enc((b.z - Z0) * 20, 2) + enc((angd(0, b.th) + PI) * 650, 2) + enc((angd(0, b.yaw) + PI) * 650, 2) + enc((b.pitch + PI / 2) * 1300, 2) + enc(b.pts, 2) + b.team + enc(b.n, 3) + packShots(b);
  function readBots(L) {                                                   // the computer players as the keeper sees them
    const n = Array.isArray(L) ? min(L.length, 7) : 0; setBots(n); for (let i = 0; i < n; i++) {
      const s = String(L[i]), b = bots[i]; if (s.length < 25 || s === b.s) continue; b.s = s; const t = clk(), x = dec(s, 9, 2) / 20 + X0, z = dec(s, 11, 2) / 20 + Z0, dt = t - (b.at || 0), jump = b.to === undefined || hypot(x - b.x, z - b.z) > 5; if (dt > .02) { const k = dt < .6 && !jump; b.vx = k ? mix(b.vx, (x - b.to[0]) / dt, .6) : 0; b.vz = k ? mix(b.vz, (z - b.to[1]) / dt, .6) : 0; b.at = t; b.to = [x, z]; } if (jump) { b.x = x; b.z = z; }
      b.D = dec(s, 0, 3); b.by = s.slice(3, 7); b.hp = dec(s, 7, 1); const g = dec(s, 8, 1); b.alive = !!(g & 1); b.crouch = g & 2 ? 1 : 0; b.safe = g & 4 ? 1e12 : 0; b.fill = g & 16; b.dir = dec(s, 13, 2) / 650 - PI; b.aim = [dec(s, 15, 2) / 650 - PI, dec(s, 17, 2) / 1300 - PI / 2]; b.pts = dec(s, 19, 2); b.team = min(1, dec(s, 21, 1)); readShots(b, dec(s, 22, 3), s.slice(25));
    }
  }
  const pack = t => { if (!on || !M) return null; return [M.k, M.mode, M.end, me.D, me.by, me.hp, flags(me, t), r2(angd(0, look.yaw)), r2(look.pitch), me.pts, me.team, r2(me.up), me.n, packShots(me), H, hits.map(h => enc(h[0], 3) + h[1] + enc(h[2], 3) + h[3]).join(''), keeper === me && bots.length ? bots.map(b => packBot(b, t)) : 0]; };

  // ---------- the match
  function setBots(n) {
    while (bots.length > n) { const b = bots.pop(); scene.remove(b.body); bin(b.body); b.body.traverse(o => o.skeleton?.dispose()); all.delete(kits.get(b.body)); }
    while (bots.length < n) { const i = bots.length, b = mk(`_b${i}_`, i); b.name = BOTS[i]; b.color = PAL[7 - i % 8]; b.body = person(LOOKS[i], i % 2 ? undefined : { ...HERO, c: { ...HERO.c, 5: ['#5d6b52', 0, '#8a3f3a', 0, '#39465c', 0, '#6b5a45'][i], 6: ['#3b3f36', 0, '#23252b', 0, '#5a6a45', 0, '#2b3a57'][i] } }); b.body.visible = false; scene.add(b.body); bots.push(b); place(b, i + 3); if (M?.mode) b.team = smaller(b); }
  }
  const wanted = () => { const n = humans(); if (cfg.bots >= 0) return min(cfg.bots, 7); return n <= 1 ? W.phone ? 4 : 5 : max(0, 6 - n - (n > 3 ? 1 : 0)); };
  const smaller = f => { const c = [0, 0], p = [0, 0]; for (const q of F()) if (q !== f) { c[q.team]++; if (q.bot < 0) p[q.team]++; } return f.bot < 0 && p[0] !== p[1] ? p[0] < p[1] ? 0 : 1 : c[0] <= c[1] ? 0 : 1; };   // people are split first, computer players fill up
  function begin(m) {                                                      // a new match, called here or heard from somebody
    const first = !M; M = m; over = null; paid = null; me.pts = 0; const L = [...(on ? [me] : []), ...P.values()].sort((a, b) => a.tag < b.tag ? -1 : 1), i = L.indexOf(me), late = clk() > m.k + 2; if (on) { me.team = M.mode ? late || first && P.size ? smaller(me) : i % 2 : 0; revive(me, late ? -1 : i); }
    if (keeper === me || !keeper) bots.forEach((b, j) => { b.pts = 0; b.team = (L.length + j) % 2; revive(b, L.length + j); }); if (!first || !on) balls.length = 0; for (const f of P.values()) if (f.k !== m.k) f.pts = 0;
  }
  function start() { begin({ k: Math.round((clk() + RULES.lead) * 1000) / 1000, mode: cfg.mode, end: 0 }); }
  function place(f, i = -1) {
    let S = SPAWNS; if (M?.mode) S = S.filter((_, j) => j % 2 === f.team); let p; if (i >= 0) p = S[(M?.mode ? i >> 1 : i) % S.length]; else { const E = F().filter(q => q !== f && q.alive && enemy(q, f)); let b = -1e9; for (const s of S) { const x = FIELD.x + s[0], z = FIELD.z + s[1], y = groundH(x, z) + 1.4; let k = Math.random() * 9; let d = 60; for (const e of E) { const q = hypot(e.x - x, e.z - z); d = min(d, q); if (q < 50 && clear([x, y, z], [e.x, e.y + 1.4, e.z])) k -= 14; } k += d; if (k > b) { b = k; p = s; } } }
    const x = FIELD.x + p[0] + gauss() * .4, z = FIELD.z + p[1] + gauss() * .3; Object.assign(f, { x, z, y: groundH(x, z) + W.up(x, z), up: 0, vx: 0, vz: 0, path: null, tgt: null, to: undefined }); f.yaw = f.th = Math.atan2(x - FIELD.x, z - FIELD.z); f.pitch = 0; if (f === me) { const q = G.foot(); Object.assign(q, { x, z, y: f.y, vy: 0, v: 0, th: f.yaw, dir: f.yaw }); look.yaw = f.yaw; look.pitch = -.05; }
  }
  function revive(f, i = -1) { f.hp = RULES.hp; f.alive = true; f.crouch = 0; f.safe = max(clk(), M ? M.k : 0) + RULES.safe; f.mag = 30; const k = f.body && kits.get(f.body); if (k) wipe(k); place(f, i); if (f === me) { ammo = RULES.mag; reload = 0; crouch = false; bloom = 0; } }
  function referee(t) {
    const L = [...(on ? [me] : []), ...P.values()]; keeper = L.reduce((a, f) => !a || f.tag < a.tag ? f : a, null); if (keeper && keeper !== me) readBots(keeper.w?.[16]); else if (!keeper) setBots(0); if (!on) return;
    if (keeper === me && now > joined) { const n = wanted(); if (bots.length !== n) setBots(n); if (!M || phase(t) === 'over' && t > ends() + RULES.rest || M.k > t + 20) start(); }
    if (!M) return; if (M.mode && now > even) balance(t); if (phase(t) === 'play') { const lim = M.mode ? RULES.team : RULES.solo, s = score(); if (s.some(q => q >= lim)) M.end = Math.round(t * 1000) / 1000; }
    if (phase(t) === 'over' && t > ends() + .5 && over !== M.k) { over = M.k; const L = table(), won = M.mode ? score()[me.team] > score()[1 - me.team] : L[0] === me && me.pts > 0; cfg.games++; cfg.pts += me.pts; if (won) cfg.wins++; const cash = me.pts * 100 + (won ? 1500 : 0); paid = { won, cash }; if (cash) G.pay(cash); G.store(); G.beep(won ? 1040 : 520, .4); }
  }
  // two sides of the same size: before the start people change over first (the one with the highest tag), computer players fill up. Slowly, so that everybody has seen the last change
  function balance(t) {
    even = now + .7; const c = [0, 0], p = [0, 0], ready = phase(t) === 'ready'; for (const f of F()) { c[f.team]++; if (f.bot < 0) p[f.team]++; } const crowd = p[0] > p[1] ? 0 : 1, big = c[0] > c[1] ? 0 : 1;
    if (ready && abs(p[0] - p[1]) > 1) { if (me.team === crowd && ![...P.values()].some(f => f.team === crowd && f.tag > me.tag)) { me.team = 1 - crowd; place(me); } return; }
    const b = abs(c[0] - c[1]) > 1 && keeper === me && bots.find(q => q.team === big); if (b) { b.team = 1 - big; b.tgt = b.path = null; if (ready) place(b); }
  }
  const score = () => M?.mode ? F().reduce((s, f) => { s[f.team] += f.pts; return s; }, [0, 0]) : F().map(f => f.pts), table = () => F().sort((a, b) => b.pts - a.pts || (a.tag < b.tag ? -1 : 1));
  function points() {                                                      // whoever was put out names who did it
    for (const f of F()) { const was = f.seenD; f.seenD = f.D; if (was === null || f.D <= was) continue; const a = f.by, mine = a === me.tag; if (mine) me.pts++; if (keeper === me) { const b = bots.find(q => q.tag === a); if (b) b.pts++; } if (!on && G.pos && hypot(G.pos().x - FIELD.x, G.pos().z - FIELD.z) > 90) continue; const k = F().find(q => q.tag === a); feed.push({ t: now + 5, a: nameOf(a), ac: k ? colorOf(k) : '#fff', b: nameOf(f.tag), bc: colorOf(f), me: mine || f === me }); if (feed.length > 4) feed.shift(); if (mine) { told = { t: now + 1.8, s: `You got ${f.name}` }; G.beep(1180, .12); } }
  }

  // ---------- your own player
  function enter() {
    on = true; joined = now + (G.multi()?.on ? .8 : 0); me.tag = G.multi()?.on && G.multi().net.me ? tagOf(G.multi().net.me) : 'me00'; me.name = G.multi()?.net?.name || 'You'; me.seenD = me.D; ammo = RULES.mag; reload = 0; me.alive = true; me.hp = RULES.hp; me.safe = clk() + 3; M = null; over = null; for (const f of P.values()) f.w = null; crouch = false; document.body.classList.add('pb'); $('pb').hidden = false; $('pbT').hidden = !G.isTouch(); G.guided(); G.hush(); tip = now + 11;
  }
  function leave(walk) { if (!on) return; on = false; T.fire = T.zoom = 0; document.body.classList.remove('pb'); $('pb').hidden = true; const h = G.hero(); if (kits.get(h)) wear(h, false); me.body = null; gunV.visible = false; me.down = me.low = 0; if (walk) { const f = G.foot(); if (f) Object.assign(f, { x: FIELD.x, z: FIELD.z - FIELD.hl - 3, vy: 0, v: 0, th: 0, dir: 0 }), f.y = groundH(f.x, f.z), look.yaw = 0; } if (!P.size) { M = null; setBots(0); balls.length = 0; } feed.length = 0; }
  const muzzle = new V3(), aim = new V3(), dirV = new V3();
  function shoot(t) {
    const cy = cos(look.yaw), sy = sin(look.yaw), y = me.y + 1.36 - .36 * me.low; muzzle.set(me.x + cy * .1 - sy * .62, y + sin(look.pitch) * .6, me.z - sy * .1 - cy * .62); const w = ray(me.x, y, me.z, muzzle.x - me.x, muzzle.y - y, muzzle.z - me.z); if (w) muzzle.set(me.x, y, me.z).addScaledVector(dirV.set(-sy, 0, -cy), .05);
    // where the cross on the screen points: the first thing in the way, seen from the camera
    const c = cos(look.pitch), D = [-sy * c, sin(look.pitch), -cy * c], C = eyeAt; let far = 55; const q = ray(C.x, C.y, C.z, D[0] * far, D[1] * far, D[2] * far); if (q) far *= q.t; const near = max(1.2, G.first() ? 1 : 2.9); let gd = far; for (let d = 3; d < gd; d += 1) if (C.y + D[1] * d < groundH(C.x + D[0] * d, C.z + D[2] * d)) { gd = d; break; } far = max(near, min(far, gd)); let best = null; for (const f of F()) { if (!f.alive || !enemy(me, f)) continue; const ex = f.x - C.x, ey = f.y + mix(1.15, .8, f.low) - C.y, ez = f.z - C.z, l = hypot(ex, ey, ez), dot = (ex * D[0] + ey * D[1] + ez * D[2]) / l, off = Math.acos(clamp(dot, -1, 1)); if (l > 2 && l < far + 1 && off * l < .55 && (!best || l < best.l)) best = { l }; if (G.isTouch() && off < .075 && l < 45 && clear([muzzle.x, muzzle.y, muzzle.z], [f.x, f.y + 1.1, f.z]) && (!best || !best.f || off < best.off)) best = { l, f, off }; }
    if (best) far = best.l; aim.set(C.x + D[0] * far, C.y + D[1] * far, C.z + D[2] * far); if (best?.f) { const f = best.f, k = far / SPEED * .8; aim.lerp(va.set(f.x + f.vx * k, f.y + mix(1.15, .8, f.low), f.z + f.vz * k), .7); } dirV.copy(aim).sub(muzzle); const l = dirV.length(), tm = l / SPEED; dirV.y += .5 * FALL * tm * tm; dirV.normalize(); const sp = (.004 + bloom * .022 + (me.run ? .02 : 0)) * (T.zoom ? .5 : 1) * (me.low > .5 ? .6 : 1);
    fire(me, muzzle.x, muzzle.y, muzzle.z, Math.atan2(-dirV.x, -dirV.z) + gauss() * sp, Math.asin(clamp(dirV.y, -1, 1)) + gauss() * sp); ammo--; bloom = min(1, bloom + .16); me.safe = min(me.safe, t); if (!G.calm) look.pitch = min(.9, look.pitch + .0022);
  }
  const loadUp = () => { if (!reload && ammo < RULES.mag && me.alive) { reload = RELOAD; G.snd.rattle(); } };
  function own(dt, t) {
    const f = G.foot(); me.color = PAL[rank()]; me.x = f.x; me.z = f.z; me.y = f.y; me.up = max(0, f.y - groundH(f.x, f.z) - W.up(f.x, f.z)); me.yaw = look.yaw; me.pitch = clamp(look.pitch, -1.1, .9); me.body = G.hero(); me.crouch = crouch ? 1 : 0; wait -= dt; bloom = max(0, bloom - dt * 1.7); if (!me.alive) { if (phase(t) !== 'over' && t > me.back) revive(me); return; }
    if (reload) { reload -= dt; if (reload <= 0) { reload = 0; ammo = RULES.mag; } } const held = (T.fire || G.trigger()) && !G.openP(); if (!held) return; if (G.emotes().on) return G.emotes().stop(true); if (phase(t) === 'ready') return; if (!ammo) return loadUp(); if (reload || wait > 0) return; wait = max(-dt, wait) + RATE; shoot(t);
  }
  const rank = () => { const m = G.multi(); if (!m?.on) return 0; let i = 0; for (const p of m.remotes.values()) if (p.j < m.net.j || p.j === m.net.j && p.id < m.net.me) i++; return i % 8; }, rankOf = p => { const m = G.multi(); let i = m.net.j < p.j || m.net.j === p.j && m.net.me < p.id ? 1 : 0; for (const q of m.remotes.values()) if (q !== p && (q.j < p.j || q.j === p.j && q.id < p.id)) i++; return i % 8; };
  // walking on the field: faster than in town, always facing where the gun points, and backwards too
  function walk(f, dt, mx, my, run) {
    const t = clk(), m = min(1, hypot(mx, my)), dead = !me.alive || phase(t) === 'ready', go = m > .1 && !dead; me.run = go && run && !crouch && my > .3 && !T.fire && !T.zoom; const want = go ? (crouch ? 1.9 : T.zoom ? 2.7 : me.run ? 6.5 : 4.5) * m * (my < -.3 ? .78 : my < .3 ? .88 : 1) : 0, sky = f.vy || f.y > groundH(f.x, f.z) + W.up(f.x, f.z) + .08 ? .2 : 1, a = look.yaw + Math.atan2(-mx, my), body = G.hero(); if (go) { const k = min(1, dt * 10 * sky); f.wx = mix(f.wx || 0, -sin(a) * want, k); f.wz = mix(f.wz || 0, -cos(a) * want, k); } else { const k = min(1, dt * 11 * sky); f.wx = mix(f.wx || 0, 0, k); f.wz = mix(f.wz || 0, 0, k); }
    f.v = hypot(f.wx, f.wz); if (f.v > .2) f.dir = Math.atan2(-f.wx, -f.wz); const ox = f.x, oz = f.z; f.x += f.wx * dt; f.z += f.wz * dt; for (let i = 0; i < 2; i++) { const h = hitWalls(f.x, f.z, .38, f.y); if (h) { f.x += h.nx * h.push; f.z += h.nz * h.push; } } if (hypot(f.x - ox, f.z - oz) > .6) { f.x = ox; f.z = oz; }
    const g = groundH(f.x, f.z) + W.up(f.x, f.z); f.vy -= 14 * dt; f.y += f.vy * dt; if (f.y <= g || f.vy <= 0 && f.y < g + .3) { f.y = g; f.vy = 0; if (G.keys.Space && !dead) { f.vy = 4.7; crouch = false; } } me.vx = f.wx; me.vz = f.wz; if (me.mo) f.th = me.mo.hip;
    { const p = Math.floor((me.mo?.ph || 0) * 2); if (p !== me.foot && f.v > .8 && !f.vy) G.snd.foot(crouch ? 0 : f.v / 7, true); me.foot = p; }
    body.position.set(f.x, f.y, f.z); body.rotation.y = f.th; body.visible = !G.first() || !me.alive;
  }

  // ---------- the computer players, on the screen of the keeper
  function think(b, dt, t) {
    if (!b.alive) { b.vx = b.vz = 0; if (phase(t) === 'play' && t > b.back + .5) revive(b); return; } if (phase(t) !== 'play') { b.vx = b.vz = 0; b.tgt = null; b.crouch = 0; return; }
    b.scare = max(0, (b.scare || 0) - dt); b.look = (b.look || 0) - dt; const eye = [b.x, b.y + 1.5 - .36 * b.low, b.z]; if (b.look <= 0) { b.look = .18 + Math.random() * .1; let best = null, bd = 48; for (const f of F()) { if (!f.alive || !enemy(b, f)) continue; const d = hypot(f.x - b.x, f.z - b.z) + (f === b.tgt ? -5 : 0), front = abs(angd(b.yaw, Math.atan2(b.x - f.x, b.z - f.z))) < 1.25; if (d < bd && (front || d < 7 || b.scare) && clear(eye, [f.x, f.y + mix(1.3, .95, f.low), f.z])) { bd = d; best = f; } } if (best !== b.tgt) { b.tgt = best; b.react = .32 + Math.random() * .45; } }
    // where to: from cover to cover, never far from somebody
    b.stay = (b.stay || 0) - dt; if (!b.path && b.stay <= 0) { const E = F().filter(f => f.alive && enemy(b, f)); let e = E[Math.floor(Math.random() * E.length)], k = -1e9, g = null; for (const f of E) if (e && hypot(f.x - b.x, f.z - b.z) < hypot(e.x - b.x, e.z - b.z) && Math.random() < .6) e = f; const COVER = cover(); for (let i = 0; i < 14; i++) { const c = COVER[Math.floor(Math.random() * COVER.length)], x = FIELD.x - FIELD.hw + c % (FIELD.hw * 2) + .5, z = FIELD.z - FIELD.hl + Math.floor(c / (FIELD.hw * 2)) + .5, d = hypot(x - b.x, z - b.z), q = e ? hypot(x - e.x, z - e.z) : 15; let s = -abs(q - 13) - abs(d - (b.scare ? 6 : 13)) * .7 + Math.random() * 5; if (b.scare && e && !clear([x, b.y + 1, z], [e.x, e.y + 1.3, e.z])) s += 14; if (s > k) { k = s; g = [x, z]; } } b.path = g && path(b.x, b.z, ...g); b.pi = 1; if (!b.path) b.stay = .5; }
    let vx = 0, vz = 0; if (b.path) { const q = b.path[b.pi]; if (!q) { b.path = null; b.stay = b.tgt ? .5 + Math.random() * 1.6 : .3 + Math.random() * 1.1; b.crouch = Math.random() < .35 ? 1 : 0; } else { const dx = q[0] - b.x, dz = q[1] - b.z, d = hypot(dx, dz); if (d < .35) b.pi++; else { const v = b.scare ? 5.4 : b.tgt ? 2.5 : 4.2; b.crouch = 0; vx = dx / d * v; vz = dz / d * v; } } } else if (b.stay < 0) b.crouch = 0;
    const kv = min(1, dt * 8); b.vx = mix(b.vx, vx, kv); b.vz = mix(b.vz, vz, kv); let X = b.x + b.vx * dt, Z = b.z + b.vz * dt; for (const f of F()) if (f !== b && f.alive) { const d = hypot(X - f.x, Z - f.z); if (d < .75 && d > .01) { X += (X - f.x) / d * (.75 - d) * .5; Z += (Z - f.z) / d * (.75 - d) * .5; } } for (let i = 0; i < 2; i++) { const h = hitWalls(X, Z, .36, b.y); if (h) { X += h.nx * h.push; Z += h.nz * h.push; } } b.stuck = hypot(X - b.x, Z - b.z) < .3 * dt && b.path ? (b.stuck || 0) + dt : 0; if (b.stuck > .8) { b.path = null; b.stay = 0; b.stuck = 0; } if (inField(X, Z, .3)) { b.x = X; b.z = Z; } b.y = groundH(b.x, b.z) + W.up(b.x, b.z);
    const f = b.tgt; let ty = hypot(b.vx, b.vz) > .4 ? Math.atan2(-b.vx, -b.vz) + sin(now * 1.3 + b.bot * 2) * .5 : b.yaw + sin(now * .9 + b.bot) * dt * 1.2, tp = 0; if (f) { const d = hypot(f.x - b.x, f.z - b.z), k = d / SPEED; if ((b.wob = (b.wob || 0) - dt) <= 0) { b.wob = .22; b.ex = gauss() * .036; b.ey = gauss() * .024; } ty = Math.atan2(b.x - f.x - f.vx * k * .7, b.z - f.z - f.vz * k * .7) + b.ex; tp = Math.atan2(f.y + mix(1.12, .8, f.low) - eye[1] + .15 + .5 * FALL * k * k, d) + b.ey; }
    b.yaw += clamp(angd(b.yaw, ty), -7 * dt, 7 * dt); b.pitch += (tp - b.pitch) * min(1, dt * 9); if (!f) { b.burst = 0; return; } b.react -= dt; b.cool = (b.cool || 0) - dt; if (b.react > 0 || b.cool > 0 || abs(angd(b.yaw, ty)) > .12 || f.safe > t) return; if (b.mag <= 0) { b.mag = 30; b.cool = 1.8; b.fill = 1; return; } b.fill = 0; if (!(b.burst > 0)) b.burst = 2 + Math.floor(Math.random() * 4); b.burst--; b.mag--; b.cool = b.burst ? .17 : .55 + Math.random() * .75; const y = b.y + 1.36 - .36 * b.low; let mx = b.x + cos(b.yaw) * .1 - sin(b.yaw) * .6, mz = b.z - sin(b.yaw) * .1 - cos(b.yaw) * .6; if (ray(b.x, y, b.z, mx - b.x, 0, mz - b.z)) { b.path = null; b.stay = 0; return; } b.safe = min(b.safe, t); fire(b, mx, y, mz, b.yaw, b.pitch);
  }
  function follow(b, dt, t) { if (!b.to) return; const a = clamp(t - b.at, 0, .35), k = min(1, dt * 13); b.x += (b.to[0] + b.vx * a - b.x) * k; b.z += (b.to[1] + b.vz * a - b.z) * k; b.y = groundH(b.x, b.z) + W.up(b.x, b.z); }

  // ---------- the bodies of everybody on the field
  function dress(dt, t) {
    const seen = new Set(); for (const f of F()) {
      const b = f.body; if (!b) continue; seen.add(b); const c = colorOf(f); wear(b, true, c); if (f.aim) { const k = min(1, dt * 14); f.yaw += angd(f.yaw, f.aim[0]) * k; f.pitch += (f.aim[1] - f.pitch) * k; } f.low += ((f.crouch && f.alive ? 1 : 0) - f.low) * min(1, dt * 11); f.down = f.alive ? 0 : min(1, f.down + dt * 1.65);
      if (f.bot >= 0) { b.visible = hypot(G.cam.position.x - f.x, G.cam.position.z - f.z) < 260; b.position.set(f.x, f.y, f.z); }
      else if (f !== me) { b.position.y = f.y; if (on && f.peer.tag && !(M?.mode && f.team === me.team)) f.peer.tag.visible = false; }
      const k = kits.get(b), busy = f === me ? G.emotes().on : !!f.peer?.act; k.gun.visible = !busy; if (busy) { f.mo = null; continue; }
      if (f === me) { f.aiming = T.zoom; f.loading = reload ? 1 - reload / RELOAD : 0; } else { f.fillT = f.fill && f.alive ? min(1, (f.fillT || 0) + dt / RELOAD) : 0; f.loading = f.fillT < 1 ? f.fillT : 0; }
      if (!f.mo || f.mo.x === undefined || hypot(f.mo.x - f.x, f.mo.z - f.z) > 3) f.mo = newMove(f.yaw); f.mo.x = f.x; f.mo.z = f.z; animate(b, k.gun, f.mo, f, dt, now); f.th = f.mo.hip; if (f.safe > t && f.alive && M && t > M.k - 1) k.cloth.emissive.set(c).multiplyScalar(.35 + .35 * sin(now * 14)); else k.cloth.emissive.set(0);
    }
    for (const k of all) if (k.on && !seen.has(k.body)) wear(k.body, false);
  }

  // ---------- the camera over the shoulder, and through the eyes
  const eyeAt = new V3(), gunV = new THREE.Group(); { const g = things(), m = new THREE.Mesh(g.near, g.dark); gunV.add(m); gunV.visible = false; scene.add(gunV); }
  function camera(cam, dt) {
    const f = G.foot(), sy = sin(look.yaw), cy = cos(look.yaw), first = G.first() && me.alive, hy = f.y + 1.62 - .4 * me.low; kick = max(0, kick - dt * 5); const jolt = kick * .02 * sin(now * 60), mo = me.mo, dip = mo ? mo.d * .55 : 0; near += (T.zoom - near) * min(1, dt * 13);
    if (first) cam.position.set(f.x, hy + dip + (mo ? cos(mo.ph * 4 * PI) * -.012 * mo.k * (G.calm ? 0 : 1) : 0), f.z); else { const c = cos(look.pitch), D = me.alive ? 2.5 - near : 4, side = me.alive ? .55 : 0; let sx = f.x + cy * side, sz = f.z - sy * side, sY = hy + .06 + dip * .6; const s = ray(f.x, sY, f.z, cy * side * 1.35, 0, -sy * side * 1.35); if (s) { const k = max(0, s.t * 1.35 - .3); sx = f.x + cy * side * k; sz = f.z - sy * side * k; } const dx = sy * c * D, dy = -sin(look.pitch) * D + .1, dz = cy * c * D, q = ray(sx, sY, sz, dx * 1.12, dy * 1.12, dz * 1.12), k = q ? max(.12, q.t * 1.12 - .12) : 1; cam.position.set(sx + dx * k, sY + dy * k, sz + dz * k); cam.position.y = max(cam.position.y, groundH(cam.position.x, cam.position.z) + .25); G.hero().visible = k > .3; }
    cam.rotation.set(look.pitch, look.yaw, jolt, 'YXZ'); eyeAt.copy(cam.position); gunV.visible = first && !G.emotes().on; if (gunV.visible) { gunV.quaternion.copy(cam.quaternion); const c = mo ? cos(mo.ph * 2 * PI) * mo.k : 0, b = mo ? cos(mo.ph * 4 * PI) * mo.k * .006 * (1 - near * .7) + mo.d * .3 : 0, spr = mo ? mo.spr : 0, r = reload ? sin(PI * clamp(1 - reload / RELOAD, 0, 1)) : 0; gunV.position.set(mix(.17, 0, near) + c * .008 * (1 - near) - spr * .05, -.19 - .005 * near + b - r * .12 - spr * .07, -.46 + (mo ? mo.rec * .022 : 0)).applyQuaternion(cam.quaternion).add(cam.position); gunV.rotateX(-r * .6 - spr * .35); gunV.rotateY(spr * .7); gunV.rotateZ(c * .015); }
    return T.zoom ? 44 : 64;
  }

  // ---------- the screen
  const el = (t, id, x = '') => { const e = document.createElement(t); if (id) e.id = id; e.innerHTML = x; return e; };
  { const h = el('div', 'pb', '<div id="pbV" aria-hidden="true"></div><div id="pbX" aria-hidden="true"><i></i><i></i><i></i><i></i></div><div id="pbS"><b id="pbC"></b><span id="pbN"></span></div><ol id="pbL"></ol><ul id="pbF"></ul><p id="pbM" role="status"></p><div id="pbH"><div id="pbHp" role="img"></div><b id="pbA"></b></div><p id="pbK"></p><section id="pbR" hidden><h2></h2><ol></ol><p></p></section>'); h.hidden = true; $('hud').append(h); $('pbV').style.setProperty('--m', `url(${blot.image.toDataURL()})`); const t = el('div', 'pbT', '<button id="pbFire" aria-label="Shoot">Shoot</button><button id="pbLoad">Reload</button><button id="pbLow">Crouch</button><button id="pbJump">Jump</button>'); t.hidden = true; $('touch').append(t); const x = el('button', 'pbOut', 'Leave the field<kbd>L</kbd>'); h.append(x); x.onclick = () => { x.blur(); leave(true); }; }
  // mouse events, not pointer events: with one button held down a second one gives no new pointerdown, so nobody could shoot while aiming
  { const v = G.view; v.addEventListener('mousedown', e => { if (!on || G.isTouch()) return; const l = document.pointerLockElement === v; if (e.button === 2) T.zoom = 1; else if (!l && T.lock) setTimeout(() => { if (document.pointerLockElement !== v) T.lock = false; }, 700); else if (e.button === 0) T.fire = 1; }); addEventListener('mouseup', e => { if (e.button === 2) T.zoom = 0; else if (e.button === 0 && !G.isTouch()) T.fire = 0; }); addEventListener('blur', () => { T.fire = T.zoom = 0; }); }
  { let q = null; const b = $('pbFire'); b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); T.fire = 1; q = [e.clientX, e.clientY]; }); b.addEventListener('pointermove', e => { if (!q || !b.hasPointerCapture(e.pointerId)) return; look.yaw -= (e.clientX - q[0]) * .0055; look.pitch = clamp(look.pitch - (e.clientY - q[1]) * .0055, -1.1, .9); q = [e.clientX, e.clientY]; }); for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => { T.fire = 0; q = null; }); $('pbLoad').onclick = loadUp; $('pbLow').onclick = () => { if (me.alive) crouch = !crouch; }; const j = $('pbJump'); j.addEventListener('pointerdown', () => { G.keys.Space = true; }); for (const t of ['pointerup', 'pointercancel']) j.addEventListener(t, () => { G.keys.Space = false; }); }
  const text = (e, s) => { if (e.textContent !== s) e.textContent = s; }, clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function rows(E, L, big) { while (E.children.length > L.length) E.lastChild.remove(); L.forEach((f, i) => { let r = E.children[i]; if (!r) { r = el('li', '', '<i></i><b></b><span></span>'); E.append(r); } r.className = f === me ? 'me' : ''; r.children[0].style.background = colorOf(f); text(r.children[1], (big ? `${i + 1}  ` : '') + (f === me ? 'You' : f.name)); text(r.children[2], String(f.pts)); }); }
  function hud(dt, t) {
    mark = max(0, mark - dt); hurt = max(0, hurt - dt * 2); $('pbX').className = mark > 0 ? mark > .16 ? 'hit head' : 'hit' : ''; $('pbX').style.setProperty('--g', `${(5 + bloom * 13 + (me.run ? 9 : 0)) * (T.zoom ? .6 : 1)}px`); $('pbX').style.opacity = me.alive && !me.run ? 1 : .35; uiT -= dt; if (uiT > 0) return; uiT = .08; const p = phase(t), lim = M?.mode ? RULES.team : RULES.solo;
    text($('pbC'), !M ? '' : p === 'ready' ? clock(RULES.len) : clock(max(0, ends() - t > RULES.len ? RULES.len : M.end ? 0 : ends() - t))); $('pbC').className = p === 'play' && ends() - t < 30 ? 'late' : ''; const S = score(), best = max(0, ...F().filter(f => f !== me).map(f => f.pts)); if (M?.mode) { if ($('pbN').dataset.k !== S.join() + me.team) { $('pbN').dataset.k = S.join() + me.team; $('pbN').innerHTML = `<b style="--c:${TEAMS[0].c}">Blue ${S[0]}</b><b style="--c:${TEAMS[1].c}">Red ${S[1]}</b>`; } } else { $('pbN').dataset.k = ''; text($('pbN'), `You ${me.pts}, best rival ${best}. First to ${lim}`); }
    const L = table(); rows($('pbL'), L.length > 5 ? [...new Set([...L.slice(0, 4), me])].concat(L.slice(4).filter(f => f !== me)).slice(0, 5) : L); const hp = $('pbHp'); if (hp.dataset.k !== `${me.hp}`) { hp.dataset.k = me.hp; hp.innerHTML = Array.from({ length: RULES.hp }, (_, i) => `<i class="${i < me.hp ? 'on' : ''}"></i>`).join(''); hp.setAttribute('aria-label', `${me.hp} of ${RULES.hp} hits left`); } text($('pbA'), reload ? 'Reloading' : `${ammo}`); $('pbA').className = !reload && ammo < 9 ? 'late' : '';
    feed = feed.filter(q => q.t > now); const E = $('pbF'); while (E.children.length > feed.length) E.firstChild.remove(); feed.forEach((q, i) => { let r = E.children[i]; if (!r) { r = el('li', '', '<b></b><i></i><b></b>'); E.append(r); } r.className = q.me ? 'me' : ''; r.children[0].style.color = q.ac; r.children[2].style.color = q.bc; text(r.children[0], q.a); text(r.children[2], q.b); });
    let s = ''; if (p === 'ready') { const n = Math.ceil(M.k - t); s = n > 3 ? `Get ready${M.mode ? `. You are ${TEAMS[me.team].n}` : ''}` : `${n}`; if (n !== told?.n && n < 4) { G.beep(520, .12); told = { n, t: 0 }; } } else if (p === 'play' && t < M.k + 1) { s = 'Go'; if (told?.n) { told = null; G.beep(1040, .4); } } else if (!me.alive && p === 'play') s = `${nameOf(me.by)} got you. Back in ${max(1, Math.ceil(me.back - t))}`; else if (told?.t > now) s = told.s; text($('pbM'), s); $('pbM').className = p === 'ready' && s.length < 3 ? 'big' : '';
    text($('pbK'), now < tip && !G.isTouch() ? 'Click to shoot, right click to aim, R reload, X crouch, Space jump, L leave' : ''); $('pbLow').classList.toggle('on', crouch); const R = $('pbR'); R.hidden = p !== 'over'; if (p === 'over') { const w = M.mode ? S[0] === S[1] ? 'A draw' : `${TEAMS[S[0] > S[1] ? 0 : 1].n} won` : !L[0]?.pts ? 'Nobody scored' : L[0] === me ? 'You won' : `${L[0].name} won`; text(R.children[0], w); rows(R.children[1], L.slice(0, 8), true); text(R.children[2], `${paid?.cash ? `€${paid.cash.toLocaleString('en-GB')} for your garage account. ` : ''}Next match in ${max(0, Math.ceil(ends() + RULES.rest + .2 - t))} s`); }
  }

  // ---------- every frame
  function update(dt) {
    now += dt; const m = G.multi(), f = G.foot(), net = m?.on ? m.net : null; if (net !== shared.net) { shared.net = net; const was = on; if (was) { on = false; } P.clear(); heard.clear(); hits = []; M = null; setBots(0); balls.length = 0; if (was) enter(); }
    const here = !!f && !f.ride && !G.inside() && inField(f.x, f.z, .2); if (here && !on) enter(); else if (!here && on) leave(false); const t = clk();
    if (net) { if (on && me.tag === 'me00' && net.me) me.tag = tagOf(net.me); const live = new Set(); for (const p of m.remotes.values()) { const q = readPeer(p); if (q) { q.color = PAL[rankOf(p)]; live.add(q.tag); } } for (const k of [...P.keys()]) if (!live.has(k)) { P.delete(k); } }
    if (!on && !P.size) { if (bots.length) setBots(0); M = null; keeper = null; if (balls.length || spray.length || flying.count || drops.count) { balls.length = 0; drawPaint(dt); } for (const k of all) if (k.on) wear(k.body, false); return; }
    if (on) own(dt, t); referee(t); for (const b of bots) if (keeper === me) think(b, dt, t); else follow(b, dt, t); for (const b of balls) if (!b.dead) fly(b, dt); for (let i = balls.length; i--;) if (balls[i].dead) balls.splice(i, 1); points(); for (const q of F()) q.flash = max(0, (q.flash || 0) - dt); dress(dt, t); drawPaint(dt); if (on) hud(dt, t);
  }
  const A = { update, walk, camera, pack, splat, leave, get on() { return on; }, get M() { return M; }, get me() { return me; }, get bots() { return bots; }, get players() { return P; }, get balls() { return balls; }, get keeper() { return keeper === me; }, get phase() { return phase(clk()); }, get ammo() { return ammo; }, get marks() { return marks.count; }, T, cfg, start,
    key(k) { if (k === 'KeyR') loadUp(); else if (k === 'KeyX' || k === 'ControlLeft') { if (me.alive) crouch = !crouch; } else if (k === 'KeyL') leave(true); else if (k === 'KeyF') G.toast('Press L to leave the field'); else return false; return true; },
    set(k, v) { cfg[k] = v; G.store(); if (on && k === 'mode') start(); },
    // friends on the maps: on the field only those of your own team, or it would show where the others hide
    hides: name => on && [...P.values()].some(f => f.name === name && !(M?.mode && f.team === me.team)) };
  return A;
}
