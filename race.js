// The dinner race: from the start of the A6 to the car park behind Konia church, against three cars driven by the computer.
// It wraps the quests, so the menu, the goal panel, cancelling and the result card work as they do for a quest.
import * as THREE from 'three';
import { makeQuests as base } from './quests.js';
import { PARKING } from './konia.js';
import { W, uni, nearNode, nearRoad, route, cut } from './world.js';
import { SPECS, newState, step, surface } from './physics.js';
import { traffic, spawnTraffic } from './life.js';
import { RIDES, build } from './garage.js';

const VIA = [[2449, -1938, 3], [3400, -1395, 3], [3512, -1295, 5], [3541.7, -2124.4, 7], [3544.6, -2158.4, 7]];   // A6, exit, Kinyra, Demitraki Savva, the church, the car park
const GRID = 48, STEP = 3, TITLE = 'Dinner in Konia', LAST = 'last one pays for dinner';
const FIELD = [{ pace: .93 }, { pace: .97 }, { pace: 1 }];                   // how close to the limit each rival drives
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hyp = Math.hypot, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`, nth = n => ['1st', '2nd', '3rd', '4th'][n - 1];

export function makeQuests(G) {
  let R = null, T = null, all = []; const models = {};                      // R: the race that is on; T: the track; all: the rivals on the map
  const Q = base({ ...G, stopOthers() { stop(); G.stopOthers(); } }), rec = G.save.race ||= { n: 0, won: 0, best: 0, place: 0 };

  // ---- the track: a sample every few metres with direction, road width and the speed a bend allows
  function track() {
    if (T) return T; const n = VIA.map(v => nearNode(...v)), pts = []; for (let i = 1; i < n.length; i++) { const r = route(n[i - 1], n[i]); if (!r) return null; for (const p of pts.length ? r.slice(1) : r) pts.push(p); }
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = cum[cum.length - 1], S = []; for (let s = 0; s <= total; s += STEP) { const [x, z] = cut(pts, cum, s, s)[0]; S.push({ x, z, k: 0, w: 6, ow: 0, hw: 0 }); }
    S.forEach((q, i) => { const a = S[Math.max(0, i - 2)], b = S[Math.min(S.length - 1, i + 2)], l = hyp(b.x - a.x, b.z - a.z) || 1; q.tx = (b.x - a.x) / l; q.tz = (b.z - a.z) / l; const e = nearRoad(q.x, q.z, 7)?.e; if (e) { q.w = e.w; q.ow = e.ow; q.hw = e.hw ? 1 : 0; } });
    S.forEach((q, i) => { const a = S[Math.max(0, i - 3)], b = S[Math.min(S.length - 1, i + 3)]; q.k = Math.abs(wrap(Math.atan2(b.tx, b.tz) - Math.atan2(a.tx, a.tz))) / (6 * STEP); });
    const end = S.reduce((b, q, i) => hyp(q.x - PARKING.x, q.z - PARKING.z) < hyp(S[b].x - PARKING.x, S[b].z - PARKING.z) ? i : b, 0) * STEP;
    // places that have to be passed, so that nobody goes through the town instead
    const gates = [.3, S.findIndex((q, i) => i > 300 && !q.hw) * STEP / end + .02, .68, .92].map(f => { const i = Math.round(f * end / STEP); return { s: i * STEP, x: S[i].x, z: S[i].z }; });
    return T = { S, pts, end, len: end - GRID, gates };
  }
  const smp = s => T.S[clamp(Math.round(s / STEP), 0, T.S.length - 1)];
  const lane = q => q.w / 4;                                                // left of the middle, as everybody drives in Cyprus
  const spot = (s, o) => { const q = smp(s), d = s - Math.round(s / STEP) * STEP; return [q.x + q.tx * d + q.tz * o, q.z + q.tz * d - q.tx * o]; };
  function locate(x, z, s, back = 24, on = 60) {                             // place along the track, and metres to the left of its middle
    let b = null, bd = 1e9; const m = Math.round(s / STEP); for (let i = Math.max(0, m - Math.ceil(back / STEP)), e = Math.min(T.S.length - 1, m + Math.ceil(on / STEP)); i <= e; i++) { const q = T.S[i], d = (x - q.x) ** 2 + (z - q.z) ** 2; if (d < bd) { bd = d; b = i; } }
    const q = T.S[b]; return { s: b * STEP + (x - q.x) * q.tx + (z - q.z) * q.tz, o: (x - q.x) * q.tz - (z - q.z) * q.tx, d: Math.sqrt(bd) };
  }

  // ---- the rivals
  function body(kind) {
    if (!W.phone && RIDES[kind]) return models[kind] ||= build(kind);
    const k = W.kindGeo[kind] ? kind : 'sedan'; return models[k + kind] ||= { mesh: (() => { const m = new THREE.Mesh(W.kindGeo[k], W.makeCarMat(k)); m.material.color.set({ cayman: '#1b1c20', s2000: '#8b9096', sti: '#2350a8' }[kind] || '#8c1f28'); m.castShadow = true; m.rotation.order = 'YXZ'; return m; })() };
  }
  function pose(c) {
    const s = c.s, night = uni.night.value > .45, brake = c.inp.brake > .15 && s.vx > .5; c.g.position.set(s.x, s.y, s.z);
    if (c.model) { const m = c.model; c.wheel += clamp(s.steer * 6 - c.wheel, -.2, .2); m.driver.group.visible = true; m.driver.update(1 / 60, c.wheel, s, false); c.g.rotation.set(s.pitch, s.th, s.roll); m.body.rotation.set(s.bp, 0, -s.br); m.pose(s, { wheel: c.wheel, brake, hand: false, lights: night && !c.home, gear: s.gear + 1, inside: false }); }
    else { c.g.rotation.set(s.pitch + s.bp, s.th, s.roll - s.br); const u = c.g.material.userData.u; u.spin.value = s.spin % 6.28319; u.steer.value = s.steer; u.lamp.value.set(night && !c.home ? 1 : 0, brake ? 1 : 0, 0, 0); }
  }
  function clear() { for (const c of all) G.scene.remove(c.g); all = []; W.rivals.length = 0; }
  function place(s, slot) { const q = smp(s - Math.floor(slot / 2) * 9), at = spot(s - Math.floor(slot / 2) * 9, slot % 2 ? -2.3 : 2.3); return [...at, Math.atan2(-q.tx, -q.tz)]; }

  function start() {
    if (G.friends?.()) return G.toast('Your friends are here. Open Challenges and race them to Konia', 4);
    if (!track()) return G.toast('No road leads to Konia'); Q.end(); stop(); clear(); G.stopOthers();
    const S = T.S, i = Math.round(GRID / STEP); G.placeCar(S[i].x, S[i].z, S[i + 6].x, S[i + 6].z);
    for (const t of traffic) if (t.e && hyp(t.x - S[i].x, t.z - S[i].z) < 90) spawnTraffic(t, false);
    R = { cd: 4, t: 0, s: GRID, gate: 0, kind: null, place: 4, off: 0 }; aim(); G.toast(`Race to the car park behind Konia church: ${LAST}`, 4);
  }
  function field(me) {                                                      // the grid is filled once it is known which car the player drives
    R.kind = me.kind; const own = Object.keys(RIDES).filter(k => k !== me.kind), kinds = [own[0], 'sedan', own[1]];
    kinds.forEach((kind, i) => { const [x, z, th] = place(GRID, i), b = body(kind), k = SPECS[kind] ? kind : 'sedan', g = b.mesh || b.group, c = { s: newState(k, x, z, th), kind: k, g, model: b.mesh ? null : b, rival: true, inp: { gas: 0, brake: 0, steer: 0, hand: 0, calm: 1 }, at: GRID, o: i % 2 ? -2.3 : 2.3, wheel: 0, pace: FIELD[i].pace, slow: 0, home: 0, t: 0, bay: i }; g.visible = true; G.scene.add(g); surface(c.s); all.push(c); W.rivals.push(c); pose(c); });
    const [x, z, th] = place(GRID, 3); Object.assign(me.s, newState(me.kind, x, z, th)); surface(me.s);
  }
  function aim() { const g = T.gates[R.gate], last = !g; G.setGuide(last ? 'the car park behind the church' : 'Konia', last ? PARKING.x : g.x, last ? PARKING.z : g.z, 7, T.pts); if (last) G.mark(PARKING.x, PARKING.z, PARKING.r, 16); else G.mark(g.x, g.z, 6, 16); }

  // steering, gas and brake of one rival
  function drive(c, me, dt) {
    const s = c.s, L = locate(s.x, s.z, c.at); c.at = Math.max(c.at, L.s); const v = s.speed || 0, q = smp(c.at + v * .5), grip = SPECS[s.kind].mu * (SPECS[s.kind].lat || 1) * 9.81;
    // a rival who is far ahead eases off a little, one who is far behind tries harder
    const pull = R ? clamp((R.s - c.at) / 260, -.08, .07) : 0, A = grip * .6 * (c.pace + pull) ** 2; let lim = 60;
    for (let u = 0; u < 30 + v * 2.6; u += STEP * 2) { const w = smp(c.at + u), top = (w.hw ? 45 : w.w < 5 ? 9 : 21) * (c.pace + pull), b = Math.min(top, Math.sqrt(A / Math.max(w.k, 1e-3))); lim = Math.min(lim, Math.sqrt(b * b + 2 * 5.2 * Math.max(0, u - 5))); }
    // who is in the way: keep to the own lane, or pass on the other one when it is free
    const near = [], see = (x, z, vx, vz, y, half) => { const dx = x - s.x, dz = z - s.z; if (dx * dx + dz * dz > 14400 || Math.abs(y - s.y) > 4) return; const k = locate(x, z, c.at, 24, 126); if (k.d > 9) return; const w = smp(k.s); near.push({ g: k.s - c.at - half - 2.2, o: k.o, v: vx * w.tx + vz * w.tz }); };
    for (const t of traffic) if (t.e) see(t.x, t.z, -Math.sin(t.th) * t.v, -Math.cos(t.th) * t.v, t.g.position.y, t.k === 'bus' ? 5.6 : 2.2); if (me && me.s !== s) see(me.s.x, me.s.z, me.s.wx, me.s.wz, me.s.y, 2.2); for (const r of all) if (r !== c && !r.home) see(r.s.x, r.s.z, r.s.wx, r.s.wz, r.s.y, 2.2);
    const home = lane(q), own = q.ow ? (c.o < 0 ? -home : home) : home; let best = own, cost = 1e9, cap = 60;
    for (const o of [own, -own]) {
      let k = o === own ? 0 : q.ow ? 1.5 : 5, m = 60; if (o !== own && !q.ow && (q.k > .012 || q.w < 6 || smp(c.at + 40).k > .02)) continue;
      for (const n of near) { if (Math.abs(n.o - o) > 2 || n.g < -4.6 || Math.abs(L.o - o) < 1 && n.g < -2.2) continue; if (n.g < 0) { k += 40; continue; } const close = v - n.v; if (close > .5 && n.g < 6 + close * (n.v < -2 ? 3.4 : 2.6)) { k += 10 + 20 / (1 + n.g * .1); m = Math.min(m, Math.max(0, n.v) + Math.max(0, n.g - 3) * .55); } }
      if (Math.abs(o - c.o) > 1) k += 1; if (k < cost) { cost = k; best = o; cap = m; }
    }
    c.o += clamp(best - c.o, -dt * 3.6, dt * 3.6); lim = Math.min(lim, cap);
    const la = spot(L.s + 5 + v * .42, c.o * Math.min(1, q.w / 5)), e = wrap(Math.atan2(-(la[0] - s.x), -(la[1] - s.z)) - s.th); c.inp.steer = clamp(e * 3.2, -1, 1);
    c.inp.gas = v < lim ? clamp((lim - v) * .6, 0, 1) : 0; c.inp.brake = v > lim + .5 ? clamp((v - lim) * .35, 0, 1) : 0; if (s.vx < 1 && c.inp.brake) c.inp.brake = 0;
    // stuck behind something or off the road: back onto the track
    c.slow = v < 1.2 ? c.slow + dt : Math.max(0, c.slow - dt * 2); if (L.d > 14 || c.slow > (cap < 2 ? 7 : 2.5)) { c.slow = 0; const w = c.at + 5, p = spot(w, lane(smp(w))), t = smp(w); if (![...traffic, ...(me ? [me.s] : [])].some(o => hyp(o.x - p[0], o.z - p[1]) < 6)) { Object.assign(s, newState(s.kind, ...p, Math.atan2(-t.tx, -t.tz))); s.wx = t.tx * 4; s.wz = t.tz * 4; } }
  }
  // behind the church every rival turns into a bay
  function park(c, dt) {
    const s = c.s; if (!c.path) { const [bx, bz] = PARKING.bays[c.bay], out = bx > PARKING.x ? -1 : 1, f = [-Math.sin(s.th), -Math.cos(s.th)], l = clamp(hyp(bx - s.x, bz - s.z) * .55, 3, 9); c.path = [[s.x, s.z], [s.x + f[0] * l, s.z + f[1] * l], [bx + out * 5.5, bz], [bx, bz]]; c.len = 0; let p = c.path[0]; for (let i = 1; i <= 12; i++) { const n = bez(c.path, i / 12); c.len += hyp(n[0] - p[0], n[1] - p[1]); p = n; } c.u = 0; c.v = Math.max(3, s.speed || 0); }
    const left = (1 - c.u) * c.len; c.v += clamp(Math.min(5.5, Math.sqrt(2 * 2.2 * left) + .15) - c.v, -7 * dt, 2 * dt); c.u = Math.min(1, c.u + c.v * dt / c.len); const a = bez(c.path, c.u), b = bez(c.path, Math.min(1, c.u + .02)), d = hyp(b[0] - a[0], b[1] - a[1]); s.x = a[0]; s.z = a[1]; if (d > .01) { const th = Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])), e = wrap(th - s.th); s.th += clamp(e, -dt * 2.4, dt * 2.4); s.steer += clamp(clamp(e * 2, -.5, .5) - s.steer, -dt * 2, dt * 2); }
    s.wx = -Math.sin(s.th) * c.v; s.wz = -Math.cos(s.th) * c.v; s.vx = s.speed = c.v; s.spin += c.v / SPECS[s.kind].R * dt; s.y += (W.gh(s.x, s.z) + .19 - s.y) * Math.min(1, dt * 12); s.pitch *= 1 - dt * 3; s.bp *= 1 - dt * 4; s.br *= 1 - dt * 4; c.inp.brake = c.v < 5 ? .3 : 0; if (c.u >= 1) { c.home = 2; s.wx = s.wz = s.vx = s.speed = 0; s.steer = 0; c.inp.brake = 0; }
  }
  const bez = (P, t) => { const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t; return [0, 1].map(i => a * P[0][i] + b * P[1][i] + c * P[2][i] + d * P[3][i]); };

  // two cars that touch push each other away: three circles along each car
  function touch(a, b, fixed) {
    if (Math.abs(a.x - b.x) > 6 || Math.abs(a.z - b.z) > 6 || Math.abs(a.y - b.y) > 2.5) return 0; const f = [-Math.sin(a.th), -Math.cos(a.th)], g = [-Math.sin(b.th), -Math.cos(b.th)];
    for (const u of [-1.2, 0, 1.2]) for (const w of [-1.2, 0, 1.2]) { const dx = a.x + f[0] * u - b.x - g[0] * w, dz = a.z + f[1] * u - b.z - g[1] * w, d = hyp(dx, dz) || .01; if (d >= 1.78) continue; const nx = dx / d, nz = dz / d, p = (1.78 - d) * (fixed ? .6 : .35); a.x += nx * p; a.z += nz * p; if (!fixed) { b.x -= nx * p; b.z -= nz * p; } const v = (a.wx - (b.wx || 0)) * nx + (a.wz - (b.wz || 0)) * nz; if (v < 0) { const j = v * (fixed ? .8 : .6); a.wx -= nx * j; a.wz -= nz * j; if (!fixed) { b.wx += nx * j; b.wz += nz * j; } } return Math.min(0, v); } return 0;
  }
  function bumps(me) {
    all.forEach((c, i) => { const s = c.s; if (me) { const v = touch(me.s, s, c.home > 0); if (v < -1.5) me.s.hit = Math.max(me.s.hit, -v / 9); } if (c.home) return; for (let j = i + 1; j < all.length; j++) touch(s, all[j].s, all[j].home > 0);
      for (const t of traffic) if (t.e && Math.abs(t.g.position.y - s.y) < 2.5) for (const o of t.k === 'bus' ? [-3, 0, 3] : [0]) { const q = { x: t.x - Math.sin(t.th) * o, z: t.z - Math.cos(t.th) * o, y: s.y, th: t.th, wx: -Math.sin(t.th) * t.v, wz: -Math.cos(t.th) * t.v }, v = touch(s, q, true); if (v < -1) { t.stun = Math.max(t.stun || 0, 1.2); t.v *= .6; } } });
  }

  function update(dt, me, foot, inside) {
    Q.update(dt, me, foot, inside); if (!R && !all.length) return;
    if (R) {
      if (!me) return stop('Race cancelled: you left the car'); if (!R.kind) field(me); else if (R.kind !== me.kind) return stop('Race cancelled: you changed cars');
      if (R.cd > 0) { const o = Math.ceil(R.cd - 1); R.cd -= dt; const n = Math.ceil(R.cd - 1); if (n !== o && n < 4) G.beep(n > 0 ? 520 : 1040, n > 0 ? .15 : .45); count(n > 3 || R.cd <= 0 ? '' : n > 0 ? n : 'Go'); }
      if (R.cd <= 1) R.t += dt;
    }
    if (!R || R.cd <= 1) { const n = Math.max(1, Math.ceil(dt * (W.phone ? 60 : 120) - .01)); for (const c of all) { if (c.home === 2) continue; if (c.home) { park(c, dt); continue; } if (R) c.t = R.t; else c.t += dt; surface(c.s); drive(c, me, dt); for (let i = 0; i < n; i++) step(c.s, c.inp, dt / n); if (c.at >= T.end - 7) { c.home = 1; c.s.wx = c.s.wz = 0; if (R) G.toast(`${nth(all.filter(q => q.home).length)} place is taken`, 2); } } }
    else for (const c of all) c.s.rpm = 900;
    bumps(me); for (const c of all) if (c.home !== 3) { pose(c); if (c.home === 2) c.home = 3; }
    if (R) race(me); else if (me || foot) { const p = me ? me.s : foot; if (hyp(p.x - PARKING.x, p.z - PARKING.z) > 260) clear(); }
  }
  function race(me) {
    const p = me.s, L = locate(p.x, p.z, R.s, 60, 90); if (L.d < 25) { R.s = L.s; R.off = 0; } else if ((R.off += 1) % 30 === 0) { const w = locate(p.x, p.z, T.end / 2, T.end, T.end); if (w.d < 25) R.s = Math.min(w.s, T.gates[R.gate]?.s ?? T.end); }
    const g = T.gates[R.gate]; if (g && (hyp(p.x - g.x, p.z - g.z) < 24 || L.d < 12 && L.s > g.s && L.s < g.s + 60)) { R.gate++; G.gate(R.gate, T.gates.length); aim(); }
    R.place = 1 + all.filter(c => c.home || c.at > R.s).length; if (R.gate >= T.gates.length && hyp(p.x - PARKING.x, p.z - PARKING.z) < PARKING.r) finish();
  }
  function finish() {
    const t = R.t, n = 1 + all.filter(c => c.home).length, first = !rec.best, best = first || t < rec.best, old = rec.best, ahead = all.filter(c => c.home).sort((a, b) => a.t - b.t)[0]; rec.n++; if (n === 1) rec.won++; rec.place = rec.place ? Math.min(rec.place, n) : n; if (best) rec.best = t; G.store();
    R = null; G.clearGuide(); count(''); if (n === 1) G.win(); else G.beep(880, .5); const say = ['“Table for four? The others are still looking for a space. They’re paying.”', '“So close. You pick the starters, the winner picks your seat.”', '“Third. You don’t pay, but you’re not choosing the wine either.”', '“We already ordered. You’re paying, by the way.”'][n - 1];
    G.result({ title: n === 1 ? `${TITLE}: you won` : `${TITLE}: ${nth(n)} of 4`, say, rows: [['Time', fmt(t) + (best ? first ? ', your first' : ', a new best' : `, best ${fmt(old)}`)], [n === 1 ? 'Won so far' : 'Behind the winner', n === 1 ? `${rec.won} of ${rec.n}` : `${(t - ahead.t).toFixed(1)} s`]], stars: [['Made it to dinner', 1], ['First or second', n <= 2 ? 1 : 0], ['Won the race', n === 1 ? 1 : 0]], again: start });
  }
  const count = x => { const e = document.getElementById('count'); if (e) e.textContent = x; };
  function stop(msg) { if (!R) return; R = null; count(''); G.clearGuide(); clear(); if (msg) G.toast(msg, 4); }
  function reset() {                                                        // R puts the car back on the track, where it left it
    if (!R) return Q.reset(); if (R.cd > 1) return true; const w = smp(R.s), [x, z] = spot(R.s, lane(w)); R.to = [x, z, Math.atan2(-w.tx, -w.tz)]; return true;
  }
  function hud(left) {
    if (!R) return Q.hud(left); if (R.cd > 1) return ['Get ready', `To the car park behind the church, ${LAST}`]; const m = Math.max(0, T.end - R.s);
    return [`${nth(R.place)} of 4`, `${fmt(R.t)}, ${m > 950 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 10) * 10} m`} to the church car park`];
  }
  const row = () => { track(); return [TITLE, 'Race three cars along the A6 and up through Konia to the car park behind the church. The last one there pays for dinner.', `${((T?.len || 0) / 1000).toFixed(1)} km. ${rec.best ? `Your best ${fmt(rec.best)}, ${nth(rec.place)} place, won ${rec.won} of ${rec.n}` : 'Not finished yet'}`, start, { id: 'konia', km: T?.len, best: rec.best ? `Your best ${fmt(rec.best)}, ${nth(rec.place)} place, won ${rec.won} of ${rec.n}` : 'Not finished yet', badge: rec.won ? 'won' : '' }]; };
  return { ...Q, update(dt, me, foot, inside) { if (R?.to && me) { Object.assign(me.s, newState(me.kind, ...R.to)); R.to = null; } update(dt, me, foot, inside); }, hud, reset, rows: () => G.friends?.() ? Q.rows() : [...Q.rows(), row()], end(msg) { stop(msg === 'Quest cancelled' ? 'Race cancelled' : msg); if (Q.on) Q.end(msg); }, start(d, place) { return d === 'dinner' ? start() : Q.start(d, place); }, get on() { return R || Q.on; }, get hold() { return !!R && R.cd > 1; }, get rivals() { return all; }, drive, get track() { return track(); } };
}
