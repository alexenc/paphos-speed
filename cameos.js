// Two guests who say hello: Marc Lou at the calisthenics park and Rico with his laptop in the sun at the harbour's Caffè Nero.
// They greet whoever walks up, and again with E. Wraps the quests like Pablo does. Both are built only when the camera first comes near.
import * as THREE from 'three';
import { makeQuests as base } from './pablo.js';
import { groundH } from './world.js';
import { merge, at } from './cars.js';
import { makeBubble } from './bubble.js';
import { avatar, pack, standard, BUILDS, HAIRS, BEARDS, TOPS, LOWS } from './avatar.js';
import { PARK, RAIL } from './park.js';
import { SPINE, HEAD, ARM, FORE, THIGH, SHIN, FOOT } from './folk.js';

const nth = (L, n) => L.findIndex(q => q.n === n), look = o => pack({ ...standard(), ...o });
// ---- what they look like, in the choices of the wardrobe (avatar.js), and what they say: [words, small print]
const MARC = {
  name: 'Marc Lou', look: look({ fit: nth(BUILDS, 'Very strong'), skin: '#cf9a78', face: '63365653', eye: 1, hair: nth(HAIRS, 'Swept up'), hc: '#6a4629', beard: nth(BEARDS, 'Moustache and stubble'), top: nth(TOPS, 'No shirt'), low: nth(LOWS, 'Shorts'), lc: '#23252b', sc: '#f2f1ed' }),
  says: [['Hi, I’m Marc Lou. Locked in, in Paphos.']],
};
const RICO = {
  name: 'Rico', look: look({ fit: nth(BUILDS, 'Strong'), skin: '#d3a283', face: '54345636', eye: 4, hair: nth(HAIRS, 'Short and messy'), hc: '#a07a4a', beard: nth(BEARDS, 'None'), top: nth(TOPS, 'Long-sleeved shirt'), tc: '#f2f1ed', low: nth(LOWS, 'Shorts'), lc: '#b79f78', sc: '#f2f1ed' }),
  says: [['Ela re malaka! Cyprus is the best. Fuck taxes, reee malaka!', '“Ela re malaka”: “Come on, mate!” in Greek, between friends'], ['Paphos is the best!']],
};
const TABLE = [-270.5, 1130.9], SEAWARD = Math.atan2(.497, -.87);        // Rico's table, and the way he looks: over the promenade to the sea
const NEAR = 170, HEAR = 4.2, PI = Math.PI, hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), soft = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

export function makeQuests(G) {
  const Q = base(G), box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n);
  const solid = L => { const m = new THREE.Mesh(merge(L), new THREE.MeshLambertMaterial({ vertexColors: true })); m.castShadow = m.receiveShadow = true; return m; };
  const guest = (who, id, spot, make, live) => ({ ...who, id, spot, make, live, g: null, n: 0, met: false });
  const all = [guest(MARC, 'marc', [PARK.x, PARK.z], makeMarc, liveMarc), guest(RICO, 'rico', TABLE, makeRico, liveRico)];

  function speak(A) { const [t, s] = A.says[A.n++ % A.says.length]; A.talk.show(t, s || '', { time: 9 }); A.met = true; A.hi = 0; G.beep(280, .1); }
  const where = A => (A.set || A.g).position, far = (A, p) => A.g ? hyp(p.x - where(A).x, p.z - where(A).z) : 1e9;
  function action(p, foot, inside, room) { if (foot && !inside) for (const A of all) if (A.ready && far(A, foot) < HEAR) return [`Say hi to ${A.name}`, () => speak(A)]; return Q.action(p, foot, inside, room); }

  // ---- Marc: pull-ups on the low ladder of bars; for a visitor he drops down and walks over
  function makeMarc(A) { const [a, b] = RAIL.ends; A.bar = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; const l = hyp(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l], s = n[0] * (PARK.x - A.bar[0]) + n[1] * (PARK.z - A.bar[1]) > 0 ? -1 : 1; A.out = [n[0] * s, n[1] * s]; A.th = A.face = Math.atan2(-A.out[0], -A.out[1]); A.floor = groundH(...A.bar) + .11; A.mode = 'bar'; A.t = 0; A.hang = 1; A.x = A.bar[0]; A.z = A.bar[1]; }
  function pull(A, k) {                                                     // the hands stay on the bar and the elbows bend: k 0 hanging, 1 chin over the bar
    const { bones: B, joints: J } = A.g.userData, up = J[ARM][1] - J[FORE][1], low = J[FORE][1] - .775, d = (up + low) * .985 - k * .37, a = Math.acos(clamp((up * up + d * d - low * low) / (2 * up * d), -1, 1)), c = Math.acos(clamp((low * low + d * d - up * up) / (2 * low * d), -1, 1));
    for (const b of B) b.rotation.set(0, 0, 0); for (const i of [0, 1]) { B[ARM + i].rotation.set(PI - a, 0, (i ? 1 : -1) * .04); B[FORE + i].rotation.x = a + c; B[THIGH + i].rotation.x = .12 + .16 * k; B[SHIN + i].rotation.x = -1.15 - .2 * k + i * .22; B[FOOT + i].rotation.x = -.5; } B[HEAD].rotation.x = .3 - .25 * k; B[SPINE].rotation.x = -.05; return RAIL.y - d - J[ARM][1];
  }
  function flex(A, w) { const B = A.g.userData.bones, on = (i, x, y, z) => { const r = B[i].rotation; r.set(r.x + (x - r.x) * w, r.y + (y - r.y) * w, r.z + (z - r.z) * w); }, k = Math.sin(G.now() * 3) * .08; for (const s of [0, 1]) { const q = s ? 1 : -1; on(ARM + s, 0, 0, q * 1.5); on(FORE + s, 0, 0, q * (1.95 + k)); } }
  function wave(A, w) { const B = A.g.userData.bones, a = B[ARM + 1].rotation, f = B[FORE + 1].rotation, s = Math.sin(G.now() * 9) * .28; a.x += (.25 - a.x) * w; a.z += (1.75 - a.z) * w; f.x += (0 - f.x) * w; f.z += (1.15 + s - f.z) * w; }
  function liveMarc(A, dt, p, d) {
    A.t += dt; const g = A.g, spot = [A.bar[0] + A.out[0] * 1.5, A.bar[1] + A.out[1] * 1.5]; A.ready = A.mode === 'stand';
    if (A.mode === 'bar') { const k = (1 - Math.cos(A.t * 2.1)) / 2, y = pull(A, soft(k)); A.y = y; A.x = A.bar[0]; A.z = A.bar[1]; A.th = A.face; if (d < 13 && k < .06) { A.mode = 'drop'; A.t = 0; A.from = y; } }
    else if (A.mode === 'drop') { const k = clamp(A.t / .3, 0, 1); g.userData.idle(G.now(), 0); const B = g.userData.bones; for (const i of [0, 1]) { B[ARM + i].rotation.x = 2.9 * (1 - k); B[THIGH + i].rotation.x = .5 * (1 - k); B[SHIN + i].rotation.x = -1 * (1 - k); } A.y = A.from + (A.floor - A.from) * k * k; if (k >= 1) A.mode = 'out'; }
    else if (A.mode === 'out' || A.mode === 'back') { const to = A.mode === 'out' ? spot : A.bar, dx = to[0] - A.x, dz = to[1] - A.z, l = hyp(dx, dz), s = Math.min(l, 1.3 * dt); if (l > .02) { A.th = wrap(A.th + clamp(wrap(Math.atan2(-dx, -dz) - A.th), -6 * dt, 6 * dt)); A.x += dx / l * s; A.z += dz / l * s; g.userData.move(dt, 1.3); A.y = groundH(A.x, A.z) + .11; } else { A.mode = A.mode === 'out' ? 'stand' : 'bar'; A.t = 0; } }
    else { A.y = groundH(A.x, A.z) + .11; if (p) A.th = wrap(A.th + clamp(wrap(Math.atan2(A.x - p.x, A.z - p.z) - A.th), -3 * dt, 3 * dt)); g.userData.idle(G.now(), 0); if (A.hi < 2.4) wave(A, soft(Math.min(A.hi, 2.4 - A.hi) * 4)); else { const c = (A.t % 9) - 5; if (c > 0) flex(A, soft(Math.min(c, 4 - c) * 2.5)); } A.away = d > 22 ? (A.away || 0) + dt : 0; if (A.away > 1.5) { A.away = 0; A.mode = 'back'; } }
    g.position.set(A.x, A.y, A.z); g.rotation.y = A.th;
  }

  // ---- Rico: a table of his own, a silver laptop and a coffee. He types, takes a sip now and then, and looks up at visitors
  function makeRico(A) {
    const L = [], put = (g, c, ...m) => L.push([g, c, at(...m)]), dark = '#2b2d30', wood = '#b88a55', silver = '#c9ccd1';
    put(cyl(.41, .41, .035, 28), '#f1ece0', 0, .745, 0); put(cyl(.03, .03, .72, 10), dark, 0, .37, 0); put(cyl(.23, .25, .025, 20), dark, 0, .015, 0);
    put(box(.44, .035, .44), wood, 0, .46, .72); put(box(.44, .3, .03), wood, 0, .8, .945, .12); for (const s of [-.19, .19]) { put(cyl(.013, .013, .46, 8), dark, s, .23, .54); put(cyl(.013, .013, .95, 8), dark, s, .47, .92, .05); }
    // the laptop: a flat body with black keys and a touchpad, and the lid leaning away from him with its lit screen
    put(box(.31, .014, .215), silver, -.02, .77, .13); put(box(.27, .003, .1), '#1b1c1f', -.02, .778, .1); put(box(.11, .002, .06), '#b5b8be', -.02, .778, .195); put(box(.31, .21, .007), silver, -.02, .872, -.012, -.28); put(box(.292, .188, .002), '#16202b', -.02, .8735, -.0075, -.28); for (let i = 0; i < 6; i++) put(box([.12, .17, .09, .15, .2, .11][i], .009, .001), ['#8fd3a8', '#e9eef2', '#e0b45c', '#e9eef2', '#7fb2e6', '#e9eef2'][i], -.145 + [.12, .17, .09, .15, .2, .11][i] / 2, .944 - i * .026, -.0265 + i * .0075, -.28);
    put(cyl(.07, .06, .009, 20), '#fbfaf6', .27, .767, .08); A.set = solid(L); A.set.position.set(TABLE[0], groundH(...TABLE) + .03, TABLE[1]); A.set.rotation.y = SEAWARD; G.scene.add(A.set);
    A.cup = solid([[cyl(.036, .026, .06, 18), '#fbfaf6', at(0, .03, 0)], [cyl(.032, .032, .002, 16), '#4a2c1a', at(0, .0605, 0)], [new THREE.TorusGeometry(.016, .005, 6, 14), '#fbfaf6', at(.045, .032, 0)]]); A.set.add(A.cup);
    A.set.add(A.g); A.home = new THREE.Vector3(.27, .772, .08); A.ready = true; A.t = 0; A.turn = 0; A.hand = new THREE.Vector3(); A.at = new THREE.Vector3();
  }
  function liveRico(A, dt, p, d) {
    A.t += dt; const g = A.g, { bones: B, joints: J } = g.userData, r = i => B[i].rotation, talk = A.hi < 2.4 ? soft(Math.min(A.hi, 2.4 - A.hi) * 4) : 0, c = A.t % 14, sip = talk ? 0 : soft((c - 8.5) / 1.1) * soft((13 - c) / 1.1), n = G.now(), type = (1 - sip) * (1 - talk);
    g.position.set(0, -.375, .69); for (const b of B) b.rotation.set(0, 0, 0); for (const i of [0, 1]) { const s = i ? 1 : -1; r(THIGH + i).set(1.5, 0, s * .1); r(SHIN + i).x = -1.42; r(FOOT + i).x = -.08; r(ARM + i).set(.62, 0, s * .06); r(FORE + i).set(1.0 + Math.sin(n * 13 + i * 2.1) * .025 * type, 0, -s * .22); }
    r(SPINE).x = -.07 + Math.sin(n * 1.3) * .008;
    const turn = d < 9 && p ? clamp(wrap(Math.atan2(where(A).x - p.x, where(A).z - p.z) - SEAWARD), -1.15, 1.15) : 0; A.turn += (turn - A.turn) * Math.min(1, dt * 4); r(HEAD).set(-.2 * (d < 9 ? .2 : 1) * (1 - sip) + .06 * sip, A.turn * .8, 0); r(SPINE).y = A.turn * .2;
    // the right hand goes to the cup, lifts it to his mouth and puts it back
    if (sip > 0) { const a = r(ARM + 1), f = r(FORE + 1); a.x += (.88 - a.x) * sip; a.z += (.1 - a.z) * sip; f.x += (2.3 - f.x) * sip; f.z += (-.5 - f.z) * sip; } if (talk) wave(A, talk);
    if (sip > .02) { g.updateWorldMatrix(true, true); A.hand.set(J[FORE + 1][0] + .03, .8, -.05); A.hand.x -= J[FORE + 1][0]; A.hand.y -= J[FORE + 1][1]; B[FORE + 1].localToWorld(A.hand); A.set.worldToLocal(A.hand); A.cup.position.lerpVectors(A.home, A.hand, soft(sip * 2.2)); A.cup.rotation.x = .35 * soft((sip - .8) * 5); } else { A.cup.position.copy(A.home); A.cup.rotation.x = 0; }
  }

  function update(dt, me, foot, inside) {
    Q.update(dt, me, foot, inside); const c = G.cam.position, p = foot && !inside ? foot : null;
    for (const A of all) {
      const near = !inside && hyp(c.x - A.spot[0], c.z - A.spot[1]) < NEAR; if (!near && !A.g) continue;
      if (!A.g) { A.g = avatar(A.look); A.hi = 9; A.talk = makeBubble(G, A.id, A.name); A.make(A); if (!A.set) G.scene.add(A.g); }
      (A.set || A.g).visible = near; if (!near) { A.talk.close(); A.met = false; continue; }
      const w = where(A), d = p ? hyp(p.x - w.x, p.z - w.z) : 1e9; A.hi += dt; A.live(A, dt, p, d);
      if (A.ready && d < HEAR && !A.met) speak(A); if (d > 12) A.met = false;    // once for each visit
      if (A.talk.open) { if (d > 9) A.talk.close(); else A.talk.update(dt, w.x, w.y + (A.set ? 1.62 : 1.98), w.z); }
    }
  }
  return Object.create(Q, Object.getOwnPropertyDescriptors({ update, action, get cameos() { return all; } }));
}
