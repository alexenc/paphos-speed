// Multiplayer for up to eight: the other players' cars, traffic run by the host, races with one start and one result, and the lobby.
// The host is the player who opened the game. If the host leaves or falls asleep, the next player takes over.
import * as THREE from 'three';
import { W, groundH, floorH, levelOf } from './world.js';
import { avatar, wear as clothe, bin, tidy, myLook } from './avatar.js';
import { makeDriver } from './driver.js';
import { makeStander } from './rider.js';
import { traffic, makeTraffic, lifeClock, adoptTraffic } from './life.js';
import { mix, isHex, bright } from './mixer.js';
import { pack, unpack, packAll, unpackAll, lookOf } from './tune.js';
import { dress, undress } from './dress.js';
import { bare } from './mirror.js';
import { readLap } from './circuit.js';
import { act, rest, EMOTES } from './emote.js';
import { Net, MAX, available, cleanCode, cleanName, cleanTitle, num, enc, dec } from './net.js';

const $ = i => document.getElementById(i), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
const angd = (a, b) => { let d = (b - a) % 6.28319; return d > 3.14159 ? d - 6.28319 : d < -3.14159 ? d + 6.28319 : d; };
const TINT = [{ n: 'Blue', paint: '#1c4590', ui: '#4b9bff' }, { n: 'Red', paint: '#9e1219', ui: '#ff5a52' }, { n: 'Yellow', paint: '#d39a0c', ui: '#ffd23e' }, { n: 'Green', paint: '#0f5f38', ui: '#3ddc84' }, { n: 'Orange', paint: '#e06c00', ui: '#ff8f2e' }, { n: 'Purple', paint: '#43207a', ui: '#b98aff' }, { n: 'White', paint: '#d9dde0', ui: '#ffffff' }, { n: 'Black', paint: '#0b0c0f', ui: '#7d8794' }];
// a player's colour is the paint of their own car, as a hex code; ui is the same colour for the name tags and lists
const looks = new Map(), look = c => isHex(c) ? looks.get(c) || looks.set(c, { paint: c, ui: TINT.find(t => t.paint === c)?.ui || bright(c) }).get(c) : TINT[0];
const RATE = 1 / 15, STALE = 3.5, FOOT = 1, BRAKE = 2, LIGHTS = 4, HORN = 8, RIDE = 16, NOS = 32, NOCAR = 65535;
const el = (t, x, c) => { const e = document.createElement(t); if (x !== undefined) e.textContent = x; if (c) e.className = c; return e; };

// where something is now, from the last thing heard about it: it keeps its speed and its turn for a moment
function ahead(o, age) { const a = clamp(age, 0, .6), d = clamp(o.r * a, -1, 1), c = Math.cos(d / 2), s = Math.sin(d / 2); return [o.x + (o.wx * c + o.wz * s) * a, o.z + (o.wz * c - o.wx * s) * a, o.th + d]; }
// follow the prediction without jumps: the difference to what is on screen fades away
function settle(o, p, dt, k = 9) { const f = Math.exp(-dt * k); o.ex *= f; o.ez *= f; o.et *= f; o.X = p[0] + o.ex; o.Z = p[1] + o.ez; o.T = p[2] + o.et; }
function heard(o, p) { if (o.X === undefined || Math.hypot(o.X - p[0], o.Z - p[1]) > 12) { o.ex = o.ez = o.et = 0; } else { o.ex = o.X - p[0]; o.ez = o.Z - p[1]; o.et = angd(p[2], o.T); } }

export function makeMulti(G) {
  let net = null, host = false, busy = '', note = '', off = null, seq = 0, sendT = 0, uiT = 0, slot = 0, takeT = 0, hostId = null, lastT = null, race = null, mine = null, hits = [], hitSeq = 0, seen = new Map(), started = 0, goneKey = '', lastRes = null, fresh = false, ask = null, reply = null, tried = new Map(), loan = null;
  const R = new Map(), bodies = [], walkers = [], riders = new Map(), M = { get on() { return !!net; }, get friends() { return !!net && R.size > 0; }, get puppet() { return !!net && !host; }, cars: () => bodies, walkers: () => walkers, get remotes() { return R; }, get host() { return host; }, get race() { return race; }, get ghosts() { return !!net && race?.ph === 1 && !race.z && !!mine && !mine.out; }, get net() { return net; } };

  // ---------- the other players' cars and people
  const cap = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  function tag(name, color) {
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), f = '700 40px Saira, Arial'; cap.font = f; const w = Math.ceil(cap.measureText(name).width) + 44; c.width = w; c.height = 64; g.fillStyle = '#151c2be0'; g.beginPath(); g.roundRect(0, 0, w, 58, 14); g.fill(); g.fillStyle = color; g.fillRect(14, 50, w - 28, 5); g.font = f; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, w / 2, 27);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, sizeAttenuation: false, depthWrite: false, depthTest: false, fog: false, toneMapped: false, transparent: true })); s.scale.set(.042 * w / 64, .042, 1); s.center.set(.5, 0); s.renderOrder = 50; return s;
  }
  function detailed(kind, tint, hero) {                                         // a copy of the player's own model: same shapes, own paint, wheels and lights
    const src = G.model(kind); if (!src?.wheels || !src.group) return null; const cat = src.body.children.find(o => o.userData.roofcat); if (cat) src.body.remove(cat); /* your own cat is not part of the car either */ const worn = src.v?.dress?.L; if (worn) undress(src.v); /* the copy starts from the standard car: your own parts come off for a moment */ const D = src.driver?.group, home = D?.parent, away = home ? home.children.filter(o => o === D || o.userData.rider) : []; for (const o of away) home.remove(o); const g = src.group.clone(true), a = [], b = []; src.group.traverse(o => a.push(o)); g.traverse(o => b.push(o)); for (const o of away) home.add(o); if (worn) dress(src.v, worn); if (cat) src.body.add(cat);
    const to = o => b[a.indexOf(o)], own = new Map(); for (const k of ['paint', 'tail', 'bulb']) if (src.mats?.[k]) { const m = src.mats[k].clone(); m.onBeforeCompile = src.mats[k].onBeforeCompile; m.customProgramCacheKey = src.mats[k].customProgramCacheKey; own.set(src.mats[k], m); } b.forEach(o => { if (own.has(o.material)) o.material = own.get(o.material); });
    const v = { g, own: [...own.values()], paint: own.get(src.mats?.paint), tail: own.get(src.mats?.tail), bulb: own.get(src.mats?.bulb), body: to(src.body), wheels: src.wheels.map(w => ({ ...w, steer: to(w.steer), spin: to(w.spin) })) }; if (src.glassG) { v.glass = to(src.glassG); v.glass.visible = true; } v.mirrors = (src.mirrors || []).map(o => { const m = to(o); if (m) m.material = bare(o); return m; }).filter(Boolean); if (src.pop) v.pop = { up: 0, angle: src.pop.angle, pods: src.pop.pods.map(to), lamps: src.pop.lamps.map(to), shut: src.pop.shut.map(to) }; v.paint?.color.set(tint); v.body.rotation.set(0, 0, 0); g.visible = true;
    if (src.cab && src.column && src.eye) { const column = to(src.column); v.eye = src.eye; v.sit = { ...src, cab: to(src.cab), column }; v.rim = column.children.find(o => o.isGroup); if (!W.phone) v.driver = makeDriver(v.sit, false, hero); } return v;
  }
  // the parts that this player has fitted, from the short code that arrives with everything else
  function wear(p, v) { if (!v.near || !G.owns(v.kind) || v.code === p.code) return; v.code = p.code; v.near.kind = v.kind; dress(v.near, p.look); }
  // the hidden cat that this player has put on the roof (cats.js). At most one is made in each picture
  function carry(p, v, dt, free) {
    const q = v.near, want = q && G.owns(v.kind) ? p.cat : -1; if (q && q.cat && q.cat.i !== want) { q.cat.drop(); q.cat = null; } if (want < 0) return 0;
    if (!q.cat) { if (!free || v.ghost || !v.g.visible) return 0; q.cat = G.roof(q.body, want); return 1; } if (v.g.visible && Math.hypot(G.cam.position.x - v.s.x, G.cam.position.z - v.s.z) < 60) q.cat.o.live(dt, { near: false }); return 0;
  }
  function plain(kind, color) { const m = new THREE.Mesh(W.kindGeo[kind] || W.kindGeo.sedan, W.makeCarMat(W.kindGeo[kind] ? kind : 'sedan')); m.material.color.set(color); m.castShadow = true; return { g: m, own: [m.material], u: m.material.userData.u }; }
  function vehicle(p, i, kind, color) {
    if (!G.owns(kind) && !Object.hasOwn(W.kindGeo, kind)) kind = 'sedan';   // a name this game does not know
    let v = p.cars.get(i); if (v && v.kind === kind) { if (v.slot !== p.slot) { v.slot = p.slot; v.near?.paint?.color.set(look(p.slot).paint); } return v; } if (v) dropCar(p, i); G.prepare(kind); const full = detailed(kind, look(p.slot).paint, p.hero); v = { kind, slot: p.slot, near: full, far: full ? null : plain(kind, color), s: { kind, x: 0, z: 0, y: 0, th: 0, wx: 0, wz: 0, speed: 0 }, net: true, spin: 0, px: 0, rx: 0, rz: 0 }; v.g = (v.near || v.far).g;
    for (const q of [v.near, v.far]) if (q) { q.g.rotation.order = 'YXZ'; q.g.visible = false; G.scene.add(q.g); } p.cars.set(i, v); wear(p, v); return v;
  }
  const free = q => { if (!q) return; q.driver?.drop(); q.cat?.drop(); if (q.dress) undress(q); G.scene.remove(q.g); q.own.forEach(m => m.dispose()); };
  function dropCar(p, i) { const v = p.cars.get(i); free(v.near); free(v.far); p.cars.delete(i); }
  function pose(v, x, z, th, st, brake, light, dt) {                     // stand the car on the ground and move what moves
    const s = v.s, fx = -Math.sin(th), fz = -Math.cos(th), e = 1.3, up = W.up(x, z) + .02, y0 = levelOf(x, z, th, v.y ?? 0), a = floorH(x + fx * e, z + fz * e, y0), b = floorH(x - fx * e, z - fz * e, y0), l = floorH(x + fz * .75, z - fx * .75, y0), r = floorH(x - fz * .75, z + fx * .75, y0), k = v.set ? Math.min(1, dt * 14) : 1; v.set = 1;
    v.y = v.y === undefined || k === 1 ? (a + b) / 2 + up : v.y + ((a + b) / 2 + up - v.y) * k; v.rx += (Math.atan2(a - b, 2 * e) - v.rx) * k; v.rz += (Math.atan2(r - l, 1.5) - v.rz) * k; const al = s.wx * fx + s.wz * fz; v.spin += al * dt / .316; Object.assign(s, { x, z, y: v.y, th, speed: Math.hypot(s.wx, s.wz), vx: al, steer: st });
    const c = G.cam.position, d = Math.hypot(c.x - x, c.z - z), low = !v.near, q = v.near || v.far; q.g.visible = d < (W.phone ? 450 : 700);   // your friends' cars are always drawn as the real model, near or far
    if (W.phone && q.sit) q.sit.cab.visible = d < 90;                    // the car is some 15 pixels wide there; its cabin is a third of its parts
    v.g = q.g; q.g.position.set(x, v.y, z); q.g.rotation.set(v.rx, th, v.rz);
    if (low) { if (q.u) { q.u.spin.value = v.spin % 6.28319; q.u.steer.value = st; q.u.lamp.value.set(light ? 1 : 0, brake ? 1 : 0, 0, 0); } }
    else { for (const w of q.wheels) { w.spin.rotation.x = -v.spin * w.dir; if (w.front) w.steer.rotation.y = st; } if (q.tail) q.tail.emissiveIntensity = brake ? 2.6 : light ? .8 : .12; if (q.bulb) q.bulb.emissiveIntensity = light ? 3 : .05; if (q.pop) { const u = q.pop; u.up += ((light ? 1 : 0) - u.up) * Math.min(1, dt * 9); for (const o of u.pods) o.rotation.x = u.up * u.angle; for (const o of u.lamps) o.visible = u.up > .02; for (const o of u.shut) o.visible = u.up <= .02; } }
  }
  // a ghost: the same car, but you see through it (and drive through it: collideCars in main.js)
  let mist = null; function haunt(v, on) { const g = (v.near || v.far).g; if (!!v.ghost === on) return; if (on) { mist ||= new THREE.MeshLambertMaterial({ color: '#9fc4ff', emissive: '#4f86d8', emissiveIntensity: .35, transparent: true, opacity: .34 }); v.ghost = new Map(); g.traverse(o => { if (o.isMesh) { v.ghost.set(o, [o.material, o.castShadow]); o.material = mist; o.castShadow = false; } }); } else { for (const [o, [m, c]] of v.ghost) { o.material = m; o.castShadow = c; } v.ghost = null; } }
  function newPeer(id) { return { id, name: '', slot: -1, cars: new Map(), code: undefined, look: null, hero: tidy(), cat: -1, meow: false, u: undefined, st: null, tag: null, body: null, foot: false, ph: 0, seenT: performance.now() / 1000, last: null, gap: 0 }; }
  function dropPeer(p) { unseat(p.id); for (const i of [...p.cars.keys()]) dropCar(p, i); if (p.tag) { G.scene.remove(p.tag); p.tag.material.map.dispose(); p.tag.material.dispose(); } if (p.body) { G.scene.remove(p.body); bin(p.body); } R.delete(p.id); }

  // ---------- what the others say
  function readPeer(p, q) {
    const d = q.presence; if (d === p.last) return; p.last = d; const name = cleanName(d.n), sl = isHex(d.c) ? d.c : TINT[0].paint; p.lap = readLap(d.l); p.act = Array.isArray(d.y) ? [num(d.y[0], 0, EMOTES.length - 1) | 0, num(d.y[1], -1e6, 1e9), d.y[2] === null ? null : num(d.y[2], 0, 1e6)] : null; p.j = num(d.j, 0, 1e15); p.h = num(d.h, 0, 1e15); if (d.m !== p.code) { p.look = unpack(d.m); p.code = d.m; for (const v of p.cars.values()) wear(p, v); }
    p.cat = Array.isArray(d.i) ? num(d.i[0], -1, G.cats - 1, -1) | 0 : -1; p.meow = Array.isArray(d.i) && d.i[1] === 1;   // the presents from the hidden cats: roof and horn
    if (d.u !== p.u) { p.u = d.u; p.hero = tidy(d.u); if (p.body) clothe(p.body, p.hero); for (const v of p.cars.values()) v.near?.driver?.wear(p.hero); }   // what this player looks like
    if (name !== p.name || sl !== p.slot) { p.name = name; p.slot = sl; if (p.tag) { G.scene.remove(p.tag); p.tag.material.map.dispose(); p.tag.material.dispose(); } p.tag = tag(name, look(sl).ui); p.tag.visible = false; G.scene.add(p.tag); }
    if (Array.isArray(d.r)) p.race = { id: num(d.r[0], 0, 1e15), gate: num(d.r[1], 0, 999), left: num(d.r[2], 0, 1e6), t: d.r[3] === null ? null : num(d.r[3], 0, 1e5), out: !!d.r[4], q: Number.isFinite(d.r[5]) ? num(d.r[5], -1, 1e4) : null }; else p.race = null;
    p.ask = Array.isArray(d.q) ? [num(d.q[0], 0, 1e15), num(d.q[1], 0, 1e9), num(d.q[2], 0, 999) | 0, G.owns(String(d.q[3])) ? String(d.q[3]) : null] : null; p.reply = Array.isArray(d.a) ? [num(d.a[0], 0, 1e15), num(d.a[1], 0, 2) | 0] : null; const v = d.v, ride = Array.isArray(v) && typeof v[0] === 'string' ? [v[0].slice(0, 64), num(v[1], 0, NOCAR - 1) | 0, num(v[2], 0, 20) | 0] : null, my = myCar(), mineToo = r => !!r && same(r, my), was = mineToo(p.ride); p.parts = d.x; readLoan(p, d.z); if (mineToo(ride) !== was && p.seen) G.toast(was ? `${p.name} got out` : `${p.name} got in with you`); p.ride = ride; p.seen = 1; p.b = d.b; p.w = d.w; p.gone = Array.isArray(d.g) ? d.g.slice(0, 12).filter(Number.isInteger) : [];
    const s = d.s; if (Array.isArray(s) && s[0] !== p.t && s.length >= 12) {
      p.seenT = performance.now() / 1000; p.t = s[0]; const o = p.st ||= {}; Object.assign(o, { t: num(s[0], 0, 1e9), i: num(s[1], 0, NOCAR), kind: String(s[2]).slice(0, 12), color: /^[0-9a-f]{6}$/.test(s[3]) ? '#' + s[3] : '#cccccc', x: num(s[4], W.x0, W.x1), z: num(s[5], W.z0, W.z1), th: num(s[6], -1e4, 1e4), wx: num(s[7], -120, 120), wz: num(s[8], -120, 120), r: num(s[9], -8, 8), steer: num(s[10], -.7, .7), f: num(s[11], 0, 255) | 0, rpm: num(s[12], 0, 500) * 20, load: num(s[13], 0, 10) / 10, skid: num(s[14], 0, 10) / 10 }); o.th = angd(0, o.th);
      if (!!(o.f & FOOT) !== p.foot) { p.foot = !!(o.f & FOOT); o.X = undefined; } heard(o, ahead(o, net.clk() - o.t)); if (host) net.stamp(p.id, d.p);
    }
    if (Array.isArray(d.o)) { const keep = new Set(p.st && !p.foot ? [p.st.i] : []); for (const a of d.o.slice(0, 4)) if (Array.isArray(a)) { const i = num(a[0], 0, NOCAR - 1); keep.add(i); const v = vehicle(p, i, String(a[1]).slice(0, 12), /^[0-9a-f]{6}$/.test(a[2]) ? '#' + a[2] : '#cccccc'); v.rest = [num(a[3], W.x0, W.x1), num(a[4], W.z0, W.z1), num(a[5], -10, 10)]; } for (const i of [...p.cars.keys()]) if (!keep.has(i)) dropCar(p, i); }
    if (host && Array.isArray(d.k)) for (const a of d.k.slice(0, 8)) { if (!Array.isArray(a) || !(a[0] > (seen.get(p.id) || 0))) continue; seen.set(p.id, a[0]); const t = traffic[a[1]]; if (!t?.e) continue; t.kx += num(a[2], -15, 15); t.kz += num(a[3], -15, 15); t.stun = Math.max(t.stun, num(a[4], 0, 4)); t.v *= .5; }
  }
  function showPeer(p, dt) {
    const o = p.st; if (!o) return; settle(o, ahead(o, net.clk() - o.t), dt); let hx = o.X, hz = o.Z, hy;
    for (const [i, v] of p.cars) if (p.foot || i !== o.i) {
      const h = holder([p.id, i]); if (h?.p && h.busy) continue; if (v.near?.driver) v.near.driver.group.visible = false; if (h && h.busy) { v.g.visible = false; continue; }   // somebody else drives it: drawn with that player, or as your own car when that is you
      const at = h ? h.at : v.rest; if (!at) continue; v.s.wx = v.s.wz = 0; pose(v, ...at, 0, false, false, dt); bodies.push(v);
    }
    if (p.ride) { if (p.body) p.body.visible = false; return; }             // sits in somebody's car: see showRiders
    if (p.foot) {
      if (!p.body) { p.body = avatar(p.hero); G.scene.add(p.body); } const sp = Math.hypot(o.wx, o.wz); hy = groundH(o.X, o.Z) + W.up(o.X, o.Z); p.body.visible = true; p.body.position.set(o.X, hy, o.Z); p.body.rotation.y = o.T; if (sp > .15) p.body.userData.move(dt, sp); else p.body.userData.idle(net.clk(), 0); const E = p.act; let low = 0; if (E) low = act(p.body, E[0], Math.max(0, net.clk() - E[1]), E[2], (x, z) => groundH(x, z) + W.up(x, z)); else rest(p.body); walkers.push({ x: o.X, z: o.Z }); hy += 2 - 1.1 * low;
    } else {
      if (p.body) p.body.visible = false; if (p.loan) { const c = driven(p); if (!c) return place(p, hx, groundH(hx, hz) + 1.75, hz); if (c.own) { follow(c.own, p, dt); return place(p, hx, c.own.s.y + 1.75, hz); } }
      const v = p.loan ? driven(p) : vehicle(p, o.i, o.kind, o.color), q = v.near; v.s.wx = o.wx; v.s.wz = o.wz; if (net.clk() - o.t > .9) v.s.wx = v.s.wz = 0; if (!p.loan) v.rest = null; const thin = M.ghosts && p.race?.id === race.k; haunt(v, thin); pose(v, o.X, o.Z, o.T, o.steer, o.f & BRAKE, o.f & LIGHTS, dt); if (thin && Math.hypot(o.X - G.pos().x, o.Z - G.pos().z) < 4.5) v.g.visible = false; bodies.push(v); hy = v.y + (q?.cat ? 2.25 : 1.75);
      if (q?.driver) { q.driver.wear(p.hero); q.driver.group.visible = q.g.visible; if (q.g.visible) { v.wheel = (v.wheel || 0) + clamp(o.steer * 6 - (v.wheel || 0), -dt * 12, dt * 12); if (q.rim) q.rim.rotation.z = v.wheel; q.driver.update(Math.max(dt, .001), v.wheel, { r: o.r, vx: v.s.vx, steer: o.steer }, false); } }
    }
    place(p, hx, hy, hz);
  }
  function place(p, hx, hy, hz, up = 0) {                                 // where the player is, and the name above
    p.tag.center.y = -1.15 * up; p.x = hx; p.z = hz; const c = G.cam.position, d = Math.hypot(c.x - hx, c.z - hz); p.tag.visible = d < 450; p.tag.position.set(hx, hy, hz); p.tag.material.opacity = clamp((460 - d) / 160, 0, 1) * (awake(p) ? 1 : .45);
  }

  // ---------- copilots: a player on foot can sit in a friend's car. ride = [whose car, which of that player's cars]
  const same = (a, b) => a && b && a[0] === b[0] && a[1] === b[1];
  function carOf(ride) { const [id, i] = ride; if (loan?.on && same(loan.ride, ride)) { const c = loan.c; return { s: c.s, sit: c.model, g: c.g }; } if (id === net.me) { const c = G.cars()[i]; return c && { s: c.s, sit: c.model, g: c.g }; } const v = R.get(id)?.cars.get(i); return v && { s: v.s, sit: v.near?.sit, g: v.g, v }; }
  const drives = p => p.st && !p.foot && !p.ride;
  const older = q => q.j < net.j || q.j === net.j && q.id < net.me;

  // ---------- at the wheel of a friend's car. The car stays the friend's: same paint, same parts, same place in the list. The driver sends z = [whose, which, x, z, turn],
  // and keeps sending it after getting out until the owner has the new place. The owner is always first at the wheel of the own car, then whoever joined the game first.
  const myCar = () => { const c = G.me(); return c ? c.loan || [net.me, G.cars().indexOf(c)] : null; };
  function readLoan(p, u) {
    const was = p.loan, on = Array.isArray(u) && typeof u[0] === 'string' && u[0] !== p.id; p.loan = on ? [u[0].slice(0, 64), num(u[1], 0, NOCAR - 1) | 0] : null; p.left = on ? [num(u[2], W.x0, W.x1), num(u[3], W.z0, W.z1), num(u[4], -10, 10)] : null;
    if (p.loan?.[0] === net.me && !same(was, p.loan) && p.seen) G.toast(`${p.name} is driving your car`);
  }
  const ownerDrives = ([id, i]) => { if (id === net.me) return !!G.me() && G.cars()[i] === G.me(); const p = R.get(id); return !!p && !!drives(p) && p.st.i === i; };
  function holder(ride) {                                                 // who drives, or was the last to park, a car that belongs to somebody else. busy: at the wheel now
    if (ownerDrives(ride)) return null; let b = null; const see = q => { if (!b || q.busy > b.busy || q.busy === b.busy && (q.j < b.j || q.j === b.j && q.id < b.id)) b = q; };
    if (loan && same(loan.ride, ride)) see({ me: true, busy: loan.on ? 1 : 0, j: net.j, id: net.me, at: loan.at }); for (const p of R.values()) if (same(p.loan, ride)) see({ p, busy: drives(p) && awake(p) ? 1 : 0, j: p.j, id: p.id, at: p.left }); return b;
  }
  function wheel(ride) {                                                  // the player at the wheel of this car, or null
    if (ownerDrives(ride)) return ride[0] === net.me ? { me: true } : awake(R.get(ride[0])) ? { p: R.get(ride[0]) } : null; const h = holder(ride); return h?.busy ? h : null;
  }
  function driven(p) {                                                    // the friend's car that p drives, as it stands on this screen
    if (!p.loan || wheel(p.loan)?.p !== p) return null; const [id, i] = p.loan; if (id === net.me) { const c = G.cars()[i]; return c && !c.loan ? { own: c } : null; } return R.get(id)?.cars.get(i) || null;
  }
  function stand(c, x, z, th, st, dt) {                                   // your own car, moved by somebody else
    const v = c.fit ||= { s: c.s, far: { g: c.g }, spin: 0, rx: 0, rz: 0 }; v.far.g = c.g; pose(v, x, z, th, st, false, false, dt); Object.assign(c.s, { pitch: v.rx, roll: v.rz, spin: v.spin, bp: 0, br: 0 });
  }
  function follow(c, p, dt) {
    const o = p.st, s = c.s, still = net.clk() - o.t > .9; c.drv = { p, brake: !!(o.f & BRAKE), lights: !!(o.f & LIGHTS) }; s.wx = still ? 0 : o.wx; s.wz = still ? 0 : o.wz; s.r = o.r; s.rpm = o.rpm; s.gear = 0; stand(c, o.X, o.Z, o.T, o.steer, dt); c.wheel = (c.wheel || 0) + clamp(o.steer * 6 - (c.wheel || 0), -dt * 12, dt * 12);
    if (c.model) c.model.driver.wear(p.hero); if (c.model && c.g.visible) c.model.driver.update(Math.max(dt, .001), c.wheel, s, false); G.pose(c);
  }
  function mind(dt) {                                                     // your own cars: who has them, and where they were left
    G.cars().forEach((c, i) => {
      if (c.loan) return; const h = holder([net.me, i]); if (h?.busy) return; if (!c.drv && !h) { if (c.fit) c.fit = null; return; } if (c.drv) c.model?.driver.wear(myLook()); if (c === G.me()) { c.drv = c.fit = null; c.g.visible = true; return; }
      const at = h ? h.at : [c.s.x, c.s.z, c.s.th]; if (c.drv || Math.hypot(at[0] - c.s.x, at[1] - c.s.z) > .02) { c.drv = null; Object.assign(c.s, { wx: 0, wz: 0, r: 0, rpm: 850, steer: 0 }); stand(c, ...at, 0, dt); G.pose(c); }
    });
    if (loan && !loan.on) { const [id, i] = loan.ride, p = R.get(id), v = p?.cars.get(i); if (!v || ownerDrives(loan.ride) || !holder(loan.ride)?.me || v.rest && Math.hypot(v.rest[0] - loan.at[0], v.rest[1] - loan.at[1]) < .3) loan = null; }
  }
  M.carBy = p => p.loan ? driven(p)?.own || driven(p) : p.cars.get(p.st.i);
  M.lend = ride => { const p = R.get(ride[0]), v = p?.cars.get(ride[1]); if (!v?.set || wheel(ride)) return null; return { kind: v.kind, x: v.s.x, z: v.s.z, th: v.s.th, paint: v.near ? look(p.slot).paint : '#' + v.far.g.material.color.getHexString(), look: G.owns(v.kind) ? p.look : null, parts: unpackAll(p.parts) }; };
  M.took = c => { loan = { ride: c.loan, c, on: true, at: [c.s.x, c.s.z, c.s.th] }; sendT = 0; };
  M.gave = c => { if (loan?.c !== c) return; loan.on = false; loan.at = [r2(c.s.x), r2(c.s.z), r3(angd(0, c.s.th))]; loan.c = null; sendT = 0; };
  M.lost = ride => { const p = net && R.get(ride[0]), v = p?.cars.get(ride[1]); if (!v || !loan) return 'That car is gone, so you are on foot'; if (ownerDrives(ride)) return `${p.name} took the wheel`; if (v.kind !== loan.c.kind) return `${p.name} changed cars`; const h = holder(ride); return h?.me ? '' : `${h?.p?.name || 'Somebody'} got in first`; };

  // places in a car: 0 is the seat next to the driver, 1 and up are those in an open bed
  const beds = sit => sit?.bed?.spots.length || 0, sat = (ride, k) => [...R.values()].some(q => same(q.ride, ride) && q.ride[2] === k);
  function seatIn(ride, back) { const n = beds(carOf(ride)?.sit), L = [...Array(n).keys()].map(i => i + 1); for (const k of back ? [...L, 0] : [0, ...L]) if (!sat(ride, k)) return k; return null; }
  M.freePlace = ride => seatIn(ride, ride[2] > 0);
  M.lift = (x, z, max) => {                                               // the nearest friend's car that you could get into, and as what
    if (!net) return null; let b = null; const see = (ride, name, s, sit) => {
      const f = -((x - s.x) * -Math.sin(s.th) + (z - s.z) * -Math.cos(s.th)), bed = sit?.bed, m = bed ? (bed.z[0] + bed.z[1]) / 2 : 0, back = !!bed && f > bed.z[0] - .1, d = Math.min(Math.hypot(s.x - x, s.z - z), bed ? Math.hypot(s.x + Math.sin(s.th) * m - x, s.z + Math.cos(s.th) * m - z) : 1e9); if (d >= max) return; max = d;
      const w = wheel(ride), k = seatIn(ride, back); b = { ride: [ride[0], ride[1], k || 0], name: w?.p?.name || name, speed: s.speed, drive: !w && !back, full: k === null, bed: !!bed }; if (b.drive) b.name = name;
    };
    for (const p of R.values()) for (const [i, v] of p.cars) if (v.set) see([p.id, i], p.name, v.s, v.near?.sit); G.cars().forEach((c, i) => { if (c.drv) see([net.me, i], 'your friend', c.s, c.model); }); return b;
  };
  M.seat = ride => {                                                      // the car you ride in, as this screen shows it
    if (!net) return null; const k = ride[2] || 0, own = ride[0] === net.me && G.cars()[ride[1]], p = R.get(ride[0]), v = own || p?.cars.get(ride[1]); if (!v || !own && !v.set) return null; const w = wheel(ride), o = w?.p?.st, n = own ? own.model : v.near, spot = n && k ? (own ? n : n.sit)?.bed?.spots[k - 1] : null; if (k && !spot) return null; if (!own) Object.assign(v.s, { pitch: v.rx, roll: v.rz, bp: 0, br: 0 }); v.s.hit = 0;
    const eye = n?.eye && (spot ? [spot.at[0], spot.at[1] + (spot.pose === 'sit' ? .82 : 1.54), spot.at[2] - (spot.pose === 'sit' ? 0 : .06)] : [-n.eye[0], n.eye[1], n.eye[2]]);
    return { s: v.s, g: v.g, kind: v.kind, front: !k, name: w?.p?.name || p?.name || 'your friend', on: !!o, rpm: o ? o.rpm : 0, load: o ? o.load : 0, skid: o ? o.skid : 0, model: eye ? { eye, body: n.body, group: own ? n.group : n.g, mirrors: k ? [] : n.mirrors } : null, taken: [...R.values()].some(q => same(q.ride, ride) && q.ride[2] === k && older(q)) };
  };
  function unseat(id) { const q = riders.get(id); if (!q) return; riders.delete(id); q.body.drop(); q.body.group.parent?.remove(q.body.group); q.body.group.traverse(o => o.skeleton?.dispose()); }
  function showRiders(dt) {
    const mine = G.foot()?.ride, all = [...R.values()].filter(p => p.ride).map(p => [p.id, p.ride, p]); if (mine) all.push([net.me, mine, null]); const on = new Set();
    for (const [id, ride, p] of all) {
      const c = carOf(ride); if (!c) { if (p?.st) place(p, p.st.X ?? p.st.x, groundH(p.st.x, p.st.z) + 2, p.st.z); continue; } const k = ride[2] || 0, spot = k ? c.sit?.bed?.spots[k - 1] : null; if (p) { if (spot) { const [X, , Z] = spot.at, a = Math.cos(c.s.th), e = Math.sin(c.s.th); place(p, c.s.x + X * a + Z * e, c.s.y + spot.at[1] + (spot.pose === 'sit' ? 1.15 : 1.95), c.s.z - X * e + Z * a); } else place(p, c.s.x, c.s.y + 1.75, c.s.z, 1); } if (!c.sit?.cab || k && !spot) continue; on.add(id);
      let q = riders.get(id); if (q && (q.cab !== c.sit.cab || q.k !== k)) { unseat(id); q = null; } if (!q) { q = { cab: c.sit.cab, k, body: spot ? makeStander(c.sit, spot, p ? p.hero : myLook()) : makeDriver(c.sit, true, p ? p.hero : myLook()) }; q.body.group.userData.rider = true; q.body.group.visible = true; riders.set(id, q); if (c.v && !c.v.near.driver) c.v.near.driver = makeDriver(c.sit, false, R.get(ride[0])?.hero); } q.body.wear(p ? p.hero : myLook());
      if (c.g.visible) q.body.update(Math.max(dt, .001), 0, { r: c.s.r || 0, vx: c.s.vx || 0, steer: c.s.steer || 0 }, !p && G.inCab()); if (!p && c.v?.near.glass) c.v.near.glass.visible = !!k || !G.inCab();
    }
    for (const id of [...riders.keys()]) if (!on.has(id)) { const q = riders.get(id); if (id === net.me) for (const p of R.values()) for (const v of p.cars.values()) if (v.near?.glass) v.near.glass.visible = true; unseat(id); }
  }

  // ---------- what the other cars sound like from here
  const rt = new THREE.Vector3();
  function hear() {
    const c = G.cam.position, ride = G.foot()?.ride, L = [], m = G.me()?.s, mx = m?.wx || 0, mz = m?.wz || 0; rt.setFromMatrixColumn(G.cam.matrixWorld, 0);
    if (!G.inside() && isFinite(c.x + c.y + rt.x)) for (const p of R.values()) { const o = p.st; if (!drives(p) || net.clk() - o.t > .9 || same(ride, p.loan || [p.id, o.i])) continue; const s = M.carBy(p)?.s, lk = !p.loan ? p.look : p.loan[0] === net.me ? lookOf(G.parts(G.cars()[p.loan[1]])) : R.get(p.loan[0])?.look; if (!s) continue; const dx = s.x - c.x, dy = (s.y || 0) - c.y, dz = s.z - c.z, d = Math.hypot(dx, dy, dz) || .1; L.push({ id: p.id, s, kind: s.kind, rpm: o.rpm, load: o.load, skid: o.skid, al: lk?.al, exh: lk?.exh, nos: o.f & NOS ? 1 : 0, horn: o.f & HORN, meow: p.meow, d, pan: (dx * rt.x + dz * rt.z) / Math.max(d, 4), away: ((s.wx - mx) * dx + (s.wz - mz) * dz) / d }); }
    G.sounds(L, W.phone ? 3 : 5);
  }
  const awake = p => performance.now() / 1000 - p.seenT < STALE; M.awake = id => { const p = R.get(id); return !!p && awake(p); };

  // ---------- traffic: the host drives it, everybody else shows it
  const near = 9;
  function packTraffic() { let s = ''; for (const t of traffic) { const u = t.g.material.userData.u?.lamp.value; s += t.e ? enc((t.x - W.x0) * 10, 3) + enc((t.z - W.z0) * 10, 3) + enc((angd(0, t.th) + Math.PI) * 650, 2) + enc(t.v * 50, 2) + enc(((t.st || 0) + .6) * 50, 1) + enc((u?.y ? 1 : 0) + (u?.z ? 2 : 0) + (u?.w ? 4 : 0) + (t.stun > 0 ? 8 : 0), 1) : '------------'; } return s; }
  function readTraffic(T) {
    if (!Array.isArray(T) || typeof T[1] !== 'string' || T === lastT) return; lastT = T; const s = T[1], n = Math.min(60, Math.floor(s.length / 12)), at = num(T[0], 0, 1e9); if (traffic.length !== n) makeTraffic(n); lifeClock(num(T[2], 0, 1e9) + clamp(net.clk() - at, 0, 1)); T = at;
    for (let i = 0; i < n; i++) { const t = traffic[i], k = i * 12, o = t.net ||= { r: 0 }; if (s[k] === '-' && s.startsWith('------------', k)) { o.no = 1; continue; } const th = dec(s, k + 6, 2) / 650 - Math.PI, v = dec(s, k + 8, 2) / 50, f = dec(s, k + 11, 1), dT = at - (o.t || 0), was = o.no; o.no = 0; o.r = !was && dT > .01 && dT < .6 ? o.r * .4 + clamp(angd(o.th, th) / dT, -1.5, 1.5) * .6 : 0; Object.assign(o, { t: at, th, v, x: dec(s, k, 3) / 10 + W.x0, z: dec(s, k + 3, 3) / 10 + W.z0, wx: -Math.sin(th) * v, wz: -Math.cos(th) * v, st: dec(s, k + 10, 1) / 50 - .6, f }); if (was) o.X = undefined; heard(o, ahead(o, net.clk() - at)); }
  }
  M.traffic = dt => {                                                     // called instead of the traffic simulation on a guest's computer
    const P = G.pos(); for (const t of traffic) {
      const o = t.net; if (!o || o.no || o.x === undefined) { t.e = null; t.g.visible = false; continue; }
      if (t.kx || t.kz) { hits.push([++hitSeq, t.id, r2(t.kx), r2(t.kz), r2(Math.max(0, t.stun)), performance.now()]); o.ex += t.kx * .06; o.ez += t.kz * .06; t.kx = t.kz = t.stun = 0; }
      settle(o, ahead(o, net.clk() - o.t), dt, 8); t.e = 1; t.x = o.X; t.z = o.Z; t.th = o.T; t.v = o.v; const d = Math.hypot(t.x - P.x, t.z - P.z), g = t.g; g.visible = d < (W.phone ? 340 : 440); if (!g.visible) continue;
      const L = t.wb, fx = -Math.sin(t.th), fz = -Math.cos(t.th), y0 = levelOf(t.x, t.z, t.th, g.position.y), a = floorH(t.x + fx * L, t.z + fz * L, y0), b = floorH(t.x - fx * L, t.z - fz * L, y0); g.position.set(t.x, (a + b) / 2 + .165, t.z); g.rotation.set(Math.atan2(a - b, 2 * L), t.th, 0); t.spin += t.v * dt / .32; const u = g.material.userData.u; if (u) { u.spin.value = t.spin % 6.28319; u.steer.value = o.st; u.lamp.value.set(G.night() > .25 ? 1 : 0, o.f & 1 ? 1 : 0, o.f & 2 ? 1 : 0, o.f & 4 ? 1 : 0); }
    }
  };
  const spots = () => [G.pos(), ...[...R.values()].filter(p => p.x !== undefined)];
  M.spots = spots; M.anchor = i => { const S = spots(); return S[i % S.length]; };          // traffic is shared out between the players
  M.dist = (x, z) => { let d = 1e9; for (const q of spots()) d = Math.min(d, Math.hypot(q.x - x, q.z - z)); return d; };
  M.flow = n => !net ? n : host ? Math.min(W.phone ? 24 : 40, Math.round(n * (1 + .25 * R.size))) : traffic.length;

  // ---------- who is the host
  function become(h) { host = true; hostId = net.me; net.synced = true; net.h = h; for (const [id, p] of R) if (p.last) net.stamp(id, p.last.p); net.set({ h }); if (h !== net.h0) { adoptTraffic(); G.toast('You are hosting the game now'); } makeTraffic(G.flow()); if (race && !race.z) race.hostT = null; }
  function checkHost() {
    let top = null; for (const p of R.values()) if (p.h && (!top || p.h > top.h)) top = p;
    if (host) { if (top && top.h > net.h) { host = false; hostId = top.id; net.S = []; net.synced = false; net.set({ h: 0, H: null, e: null, T: null, R: null }); lastT = null; } return; }
    if (top && awake(top)) { hostId = top.id; takeT = 0; return; } takeT ||= net.raw(); if (net.raw() - takeT < (top ? .5 : 1.5)) return;
    const next = [...R.values()].filter(p => awake(p) && p !== top).reduce((a, p) => Math.min(a, p.j), 1e16); if (net.j <= next) { takeT = 0; become(Date.now()); }
  }

  // ---------- races
  const order = () => {                                                   // first place first
    if (!race) return []; const L = race.g.map(id => { const me = id === net.me, p = me ? null : R.get(id), q = me ? mine : p?.race?.id === race.k ? p.race : null; return { id, me, name: me ? net.name : p?.name || race.n[id] || 'Driver', slot: me ? slot : p?.slot ?? 0, gate: q?.gate || 0, left: q?.left ?? 1e6, t: q?.t ?? null, out: q ? q.out : !me && !p || net.clk() - race.t0 > 6 }; });
    return L.sort((a, b) => (a.t ?? 1e9) - (b.t ?? 1e9) || a.out - b.out || b.gate - a.gate || a.left - b.left);
  };
  // Any player can call a race. The host turns the call into an invitation, waits for the answers and sets the start.
  const INVITE = 20, live = () => race && !race.z, open = () => live() && race.t0 === null;
  M.startRace = i => {                                                    // on the circuit the caller also chooses the one car for everybody
    if (!net || !G.CH[i]) return; G.closeP(); if (G.CH[i].ring && (live() || !R.size)) { G.toast(R.size ? 'Your friends are in a race already' : 'This race needs at least one friend', 4); return; } if (live() || !R.size) { if (R.size) G.toast('Your friends are in a race already, so you drive this one alone', 4); G.startRace(G.CH[i]); return; }
    ask = [Date.now(), r3(net.clk()), i, G.CH[i].ring ? G.raceCar() : null]; sendT = 0;
  };
  M.answer = v => { if (!open()) return; const mineToo = race.by === net.me; if (mineToo && v === 1) v = 2; reply = [race.k, v]; sendT = 0; showAsk(); };   // 1 joins, 0 says no; from the player who called it: 2 starts now, 0 calls it off
  function runInvite() {                                                  // host only
    const calls = [[net.me, ask], ...[...R.values()].map(p => [p.id, p.ask])]; for (const [id, q] of calls) { if (!q || tried.get(id) === q[0]) continue; tried.set(id, q[0]); if (live() || Math.abs(net.clk() - q[1]) > 6 || !G.CH[q[2]]) continue; enterRace({ k: Math.max(Date.now(), (race?.k || 0) + 1), c: q[2], by: id, end: r3(net.clk() + INVITE), t0: null, g: [], n: {}, z: null, ph: G.CH[q[2]].ring ? 1 : 0, car: G.CH[q[2]].ring ? q[3] : null, q: null }); }
    if (!open()) return; const say = id => { const a = id === net.me ? reply : R.get(id)?.reply; return a && a[0] === race.k ? a[1] : null; }, on = [...R.values()].filter(awake).map(p => p.id), all = [net.me, ...on], first = race.by, yes = all.filter(id => id !== first && say(id) === 1), wait = all.filter(id => id !== first && say(id) === null);
    race.g = [first, ...yes]; if (!all.includes(first) || say(first) === 0) { race.z = []; return; } if (wait.length && net.clk() < race.end && say(first) !== 2) return;
    const g = race.g, n = {}; for (const id of g) n[id] = id === net.me ? net.name : R.get(id).name; for (let a = g.length - 1; a > 0; a--) { const b = Math.floor(Math.random() * (a + 1)); [g[a], g[b]] = [g[b], g[a]]; }
    race.n = n; race.t0 = r3(net.clk() + (race.ph ? 8 : 6)); begin(); sendT = 0; const [x, z] = G.CH[race.c].pts[0]; for (const t of traffic) if (t.e && Math.hypot(t.x - x, t.z - z) < 150) t.e = null;
  }
  // Qualifying: everybody drives one lap at the same time and nobody can touch anybody. q: the lap time, -1 after leaving the track, null while driving.
  M.qualified = v => { if (!net || race?.ph !== 1 || race.z || !mine || mine.out || mine.q !== null || net.clk() < race.t0) return; mine.q = v < 0 ? -1 : r3(v); sendT = 0; G.toast(v < 0 ? 'You left the track, so you start at the back' : `Qualified with ${G.fmt3(v)}`, 4); };
  const slow = () => race.g.filter(id => { const p = id === net.me ? mine : R.get(id)?.race; return id === net.me ? mine && !mine.out && mine.q === null : R.has(id) && awake(R.get(id)) && (p?.id !== race.k ? net.clk() - race.t0 < 6 : !p.out && p.q === null); });
  M.quali = () => { const n = race && net ? slow().length : 0; return !mine || mine.q === null ? ['Qualifying', net && net.clk() < race?.t0 ? 'One lap, starts in a moment' : 'One lap, stay on the track'] : [mine.q < 0 ? 'You start at the back' : G.fmt3(mine.q), n ? `Waiting for ${n} ${n === 1 ? 'friend' : 'friends'}` : 'The race starts in a moment']; };
  function runQuali() {                                                   // host only: when all have a time, the grid; the slow ones get 90 s after the first
    const say = id => id === net.me ? mine : R.get(id)?.race, wait = slow(), done = race.g.some(id => say(id)?.id === race.k && say(id).q > 0); if (done) race.qT ??= net.clk(); if (net.clk() < race.t0 + 3 || wait.length && !(race.qT && net.clk() - race.qT > 90) && net.clk() - race.t0 < 300) return;
    const L = race.g.filter(id => { const p = say(id); return p?.id === race.k && !p.out && (id === net.me || R.has(id)); }).map((id, i) => ({ id, i, t: say(id).q > 0 ? say(id).q : null })); if (!L.length) { race.z = []; return; }
    L.sort((a, b) => (a.t ?? 1e9) - (b.t ?? 1e9) || a.i - b.i); race.g = L.map(q => q.id); race.q = L.map(q => q.t); race.ph = 2; race.t0 = r3(net.clk() + 10); race.hostT = null; begin(); sendT = 0;
  }
  const lineUp = () => live() && race.ph === 2 && net.clk() < race.t0 - 3 && race.g.includes(net.me);
  function enterRace(q) { race = q; mine = null; if (q.by === net.me) ask = null; if (q.t0 !== null) begin(); else if (!q.z) { G.chRoute(G.CH[q.c]); if (q.by !== net.me) G.beep(880, .3); } showAsk(); }
  function begin() { const q = race, s = q.g.indexOf(net.me); showAsk(); if (s < 0 || q.z || net.clk() - q.t0 > 5 || q.ph === 2 && mine?.out) return; mine = { id: q.k, gate: 0, left: 1e6, t: null, out: false, q: null }; G.closeP(); G.startRace(G.CH[q.c], s, q); }
  function showAsk() {                                                    // the invitation, over whatever the player is doing
    const E = $('netAsk'); if (net && lineUp()) { E.hidden = false; $('netYes').hidden = $('netNo').hidden = true; $('netAskT').textContent = 'Starting grid'; $('netAskS').textContent = race.g.map((id, i) => `${i + 1} ${id === net.me ? 'You' : race.n[id] || 'Driver'} ${race.q?.[i] ? G.fmt3(race.q[i]) : 'no time'}`).join(' · '); return; } $('netNo').hidden = false; if (!net || !open()) { E.hidden = true; return; } const me = race.by === net.me, c = race.car ? { ...G.CH[race.c], n: `${G.CH[race.c].n}, ${G.carName(race.car)}` } : G.CH[race.c], a = reply?.[0] === race.k ? reply[1] : null, left = Math.max(0, Math.ceil(race.end - net.clk())), k = race.g.filter(id => id !== race.by).length, who = R.get(race.by)?.name || 'A friend'; if (!me && a === 0) { E.hidden = true; return; } E.hidden = false;
    $('netAskT').textContent = me ? c.n : `${who} starts a race`; $('netAskS').textContent = me ? `${k ? `${k} ${k === 1 ? 'friend is' : 'friends are'} in` : 'Waiting for your friends'}. Starts in ${left} s` : a === 1 ? `${c.n}. You are in, starts within ${left} s` : `${c.n}, ${(c.len / 1000).toFixed(1)} km. Join within ${left} s`;
    $('netYes').hidden = !me && a === 1; $('netYes').textContent = me ? 'Start now' : document.body.classList.contains('touch') ? 'Join' : 'Join (J)'; $('netNo').textContent = me ? 'Call it off' : a === 1 ? 'Leave it' : 'Not now';
  }
  $('netYes').onclick = e => { M.answer(1); e.currentTarget.blur(); }; $('netNo').onclick = e => { M.answer(0); e.currentTarget.blur(); };
  M.left = t => t0(t); const t0 = q => q.t0 - net.clk();
  M.clk = () => net ? net.clk() : 0;
  M.finish = t => { if (mine && race) { mine.t = r3(t); mine.left = 0; sendT = 0; } };
  function readRace(q) {
    if (!q || typeof q !== 'object' || !Array.isArray(q.g) || !G.CH[q.c]) return; const n = {}; for (const id of q.g.slice(0, MAX)) n[id] = cleanName(q.n?.[id]); const z = Array.isArray(q.z) ? q.z.slice(0, MAX).filter(Array.isArray).map(a => [String(a[0]).slice(0, 40), a[1] === null ? null : num(a[1], 0, 1e5)]) : null;
    const ph = num(q.ph, 0, 2) | 0, car = G.owns(String(q.car)) ? String(q.car) : null, qt = Array.isArray(q.q) ? q.q.slice(0, MAX).map(t => Number.isFinite(t) ? num(t, 0, 1e4) : null) : null, k = num(q.k, 0, 1e15), g = q.g.slice(0, MAX).map(String), t0 = q.t0 === null ? null : num(q.t0, 0, 1e9); if (!race || race.k !== k) { if (race && k < race.k) return; enterRace({ k, c: q.c | 0, by: String(q.by), end: num(q.end, 0, 1e9), t0, g, n, z, ph, car, q: qt }); if (z) lastRes = k; return; }
    if (race.t0 === null) { race.g = g; if (t0 !== null) { race.n = n; race.t0 = t0; race.ph = ph; race.q = qt; begin(); } } else if (ph === 2 && race.ph === 1 && t0 !== null) { Object.assign(race, { g, t0, ph, q: qt }); begin(); } if (z && !race.z) { race.z = z; showAsk(); }
  }
  function updRace() {
    if (host) runInvite(); if (ask && net.clk() - ask[1] > 5) { const c = G.CH[ask[2]]; ask = null; G.toast('Your friends could not be asked, so you drive alone'); G.startRace(c); } if (open() || race?.ph === 2) showAsk(); if (host && live() && race.ph === 1 && race.t0 !== null) runQuali(); if (!race || race.t0 === null && !race.z) return; if (mine && mine.t === null) { const c = G.chal(); if (c?.net === race) { mine.gate = c.i; const q = c.c.cps[c.i], p = G.pos(); mine.left = c.c.left ? Math.round(c.c.left(c.i, p.x, p.z)) : q ? Math.round(Math.hypot(p.x - q[0], p.z - q[1])) : 0; } else mine.out = true; }
    if (host && !race.z && race.t0 !== null && race.ph !== 1) { const L = order(), first = L.find(q => q.t !== null); if (first) race.hostT ??= net.clk(); if (L.every(q => q.t !== null || q.out) || first && net.clk() - race.hostT > 90) race.z = L.map(q => [q.id, q.t]); }
    if (race.z && lastRes !== race.k) { lastRes = race.k; showAsk(); if (G.chal()?.net === race) G.endChal(''); G.raceOver(); if (race.t0 !== null && race.g.length > 1 && race.g.includes(net.me)) results(); }
  }
  function results() {
    const L = $('netRes'); L.textContent = ''; race.z.forEach(([id, t], i) => { const me = id === net.me, li = el('li', undefined, me ? 'me' : ''); li.append(el('b', t === null ? '–' : `${i + 1}`), el('span', me ? `${net.name} (you)` : race.n[id] || 'Driver'), el('i', t === null ? 'Did not finish' : G.fmt(t))); L.append(li); }); const w = race.z[0]; $('netResT').textContent = !w || w[1] === null ? 'Race over' : w[0] === net.me ? 'You won' : `${race.n[w[0]] || 'Driver'} won`; $('netResS').textContent = G.CH[race.c].n; $('netAgain').onclick = () => M.startRace(race.c); G.openPanel('netResP'); G.beep(1040, .4);
  }

  // ---------- sending and the frame
  function send() {
    const me = G.me(), f = G.foot(), C = G.cars(), hex = c => c.model ? '1c4590' : c.g.material.color.getHexString(), at = c => C.indexOf(c), t = r3(net.clk()); let s; const sit = f?.ride && G.pos();
    if (sit) s = [t, NOCAR, '', '', r2(sit.x), r2(sit.z), r3(angd(0, sit.th)), 0, 0, 0, 0, FOOT | RIDE]; else if (f) { const v = G.inside() ? 0 : f.v, d = f.dir ?? f.th, p = G.pos(); s = [t, NOCAR, '', '', r2(p.x), r2(p.z), r3(angd(0, f.th)), r2(-Math.sin(d) * v), r2(-Math.cos(d) * v), 0, 0, FOOT]; } else { const q = me.s; s = [t, me.loan ? NOCAR : at(me), me.kind, hex(me), r2(q.x), r2(q.z), r3(angd(0, q.th)), r2(q.wx), r2(q.wz), r2(q.r), r3(q.steer), (G.inp.brake > .1 && q.vx > .5 || G.inp.hand ? BRAKE : 0) | (G.lights() ? LIGHTS : 0) | (G.horn() ? HORN : 0) | (q.nosOn > .3 ? NOS : 0), Math.round((q.rpm || 0) / 20), Math.round(clamp(q.load || 0, 0, 1) * 10), Math.round(clamp(q.skid || 0, 0, 1) * 10)]; }
    if (loan?.on) loan.at = [r2(loan.c.s.x), r2(loan.c.s.z), r3(angd(0, loan.c.s.th))];
    const o = C.filter(c => c !== me && !c.loan).slice(-4).map(c => [at(c), c.kind, hex(c), r2(c.s.x), r2(c.s.z), r3(angd(0, c.s.th))]), m = { s, o, p: net.raw(), c: slot, v: f?.ride || null, z: loan ? [...loan.ride.slice(0, 2), ...loan.at] : null, g: C.map(c => c.pid).filter(Number.isInteger).slice(-12), q: ask, a: reply, r: mine ? [mine.id, mine.gate, mine.left, mine.t, mine.out ? 1 : 0, mine.q] : null, b: G.ball(), w: G.paint(t), l: G.lap(), u: myLook(), y: f && !sit ? G.emote(t) : null }, T = performance.now(); hits = hits.filter(h => T - h[5] < 1200).slice(-8); m.k = hits.length ? hits.map(h => h.slice(0, 5)) : null; { const c = C.find(c => c.own); m.m = c ? pack(G.tune(c)) : null; const w = c && packAll(G.tune(c)); m.x = w?.some(Boolean) ? w : null; m.i = G.catSign(); }
    if (host) { m.H = t; m.e = net.echoes(R.keys()); if (seq % 2 === 0) m.T = [t, packTraffic(), r3(lifeClock())]; m.R = race ? { k: race.k, c: race.c, by: race.by, end: race.end, t0: race.t0, g: race.g, n: race.n, z: race.z, ph: race.ph, car: race.car, q: race.q } : null; } seq++; net.set(m);
  }
  M.update = dt => {
    if (!net) return; if (net.dead) { stop('The connection to the game was lost.'); return; } const L = net.others(); net.me ||= net.room.peers().find(p => p.sameTab)?.peer;
    // one player too many, who slipped in at the same moment, steps back
    if (L.filter(q => q.presence.j < net.j).length >= net.max) { stop(`That game already has ${net.max} players.`); return; }
    for (const q of L) { let p = R.get(q.peer); if (!p) { p = newPeer(q.peer); R.set(q.peer, p); readPeer(p, q); if (net.raw() - started > 2) G.toast(`${p.name} joined`); makeTraffic(G.flow()); } else readPeer(p, q); } const ids = new Set(L.map(q => q.peer)); for (const p of [...R.values()]) if (!ids.has(p.id)) { G.toast(`${p.name} left`); dropPeer(p); if (host) makeTraffic(G.flow()); }
    slot = G.colour(); if (fresh && !host && [...R.values()].some(p => p.x !== undefined)) { fresh = false; const c = G.me(); if (c && bodies.some(v => Math.hypot(v.s.x - c.s.x, v.s.z - c.s.z) < 5)) G.back(8 * Math.max(1, [...R.values()].filter(p => p.j < net.j).length)); }   // everybody starts at the same kerb: do not appear inside a friend's car
    checkHost(); if (!host) { const h = R.get(hostId)?.last; if (h) { if (h.H !== net.lastH) { net.lastH = h.H; net.sync(h.H, h.e?.[net.me]); } readTraffic(h.T); readRace(h.R); } }
    bodies.length = walkers.length = 0; for (const p of R.values()) showPeer(p, dt); { let made = 0; for (const p of R.values()) for (const v of p.cars.values()) made += carry(p, v, dt, !made); } mind(dt); showRiders(dt); hear();
    const g = [...R.values()].flatMap(p => p.gone || []), key = g.join(); if (key !== goneKey) { goneKey = key; const S = new Set(g); for (const n of W.parkedNear) for (const q of n.items) if (S.has(q.id) && !q.gone) { q.gone = true; n.x = 1e9; } }
    updRace(); sendT -= dt; if (sendT <= 0) { sendT = Math.max(sendT + RATE, 0); send(); } uiT -= dt; if (uiT <= 0) { uiT = .25; list(); if (G.openP() === 'netP') drawLobby(); }
  };
  M.dots = () => { const L = [...R.values()].filter(p => p.x !== undefined), up = p => p.ride && carOf(p.ride) && !!wheel(p.ride); return L.filter(p => !up(p)).map(p => [p.x, p.z, look(p.slot).ui, [p, ...L.filter(q => up(q) && wheel(q.ride).p === p)].map(q => q.name).join(' + ')]); };

  // ---------- lobby
  function reset() { G.sounds([]); for (const p of [...R.values()]) dropPeer(p); bodies.length = walkers.length = 0; if (G.chal()?.net) G.endChal(''); race = mine = lastT = ask = reply = null; tried.clear(); $('netAsk').hidden = true; hits = []; seen = new Map(); goneKey = ''; loan = null; for (const c of G.cars()) if (c.drv) { c.model?.driver.wear(myLook()); c.drv = c.fit = null; c.s.wx = c.s.wz = 0; c.g.visible = true; G.pose(c); } const guest = !host; host = false; hostId = null; for (const t of traffic) t.net = null; if (guest) adoptTraffic(); makeTraffic(G.flow()); $('netL').hidden = true; }
  function stop(msg) { const n = net; net = null; n?.leave(); reset(); G.raceOver(); note = msg || ''; if (msg) G.toast(msg, 4); drawLobby(); }
  // how the new game is set up: private with a code and maybe a password, or public and listed on the start screen
  const setup = () => { const pub = own && $('netPub').checked; return { create: true, pub, title: pub ? cleanTitle($('netTitle').value) : '', max: num(+$('netMax').value, 2, MAX, MAX), pass: pub ? '' : $('netPass').value.trim() }; };
  async function go(create, to) {                                         // to: a game from the public list, or the one to go back to: { code, pass }
    if (busy || net) return; const name = cleanName($('netName').value), code = to?.code || cleanCode($('netCode').value), pass = to ? to.pass || '' : $('netKey').value.trim(); if (!create && code.length < 4) { note = 'The code has four letters.'; return drawLobby(); } G.save.name = name === 'Driver' && !$('netName').value.trim() ? '' : name; G.store(); busy = create ? 'Opening a game' : 'Looking for that game'; note = ''; drawLobby();
    try { const n = await Net.open(code, name, create ? setup() : { pass }); lockAsk(false); slot = G.colour(); net = n; started = n.raw(); fresh = !create; sendT = seq = 0; if (create) { net.h0 = n.j; become(n.j); } if (G.openP()) G.openPanel(G.openP()); if (!create) G.toast('You are in. Look for your friends on the map', 4); }
    catch (e) { note = { off: OFF, none: `No game found with the code ${code.toUpperCase()}. Check it with your friend.`, full: 'That game is full.', locked: pass ? 'That is not the password.' : 'This game has a password. Ask your friend for it.', tries: 'Too many wrong passwords. Wait ten minutes.', many: 'You already have three public games open.', often: 'You opened a lot of games. Wait ten minutes.' }[e.message] || (e.code === 'limit_reached' ? 'Too many games are open right now. Try again in a minute.' : e.code === 'not_permitted' || e.code === 'not_granted' ? OFF : 'Could not connect. Try again.'); if (!['none', 'full', 'off', 'locked', 'tries', 'many'].includes(e.message)) console.warn('multiplayer', e); if (to) $('netCode').value = code.toUpperCase(); if (e.message === 'locked') { lockAsk(true); $('netKeyT').textContent = pass ? 'Wrong password, try again' : 'Password'; } else if (e.message === 'tries') $('netKeyT').textContent = 'Wait ten minutes'; if (to && G.openP() !== 'netP') G.toast(note, 5); } busy = ''; drawLobby();
  }
  let own = false;                                                        // our own server: it can list games and keep passwords, claude.ai's rooms can not
  const lockAsk = on => { $('netKeyL').hidden = !on; if (on) { if (G.openP() === 'netP') $('netKey').focus(); } else $('netKey').value = ''; };
  function drawSetup() { const pub = $('netPub').checked; $('netSet').hidden = !own; $('netTitleL').hidden = !pub; $('netPassL').hidden = pub; $('netNewT').textContent = pub ? 'Your game is listed on the start screen, and anybody can join while there is a free place.' : own ? 'You get a code of four letters. Only friends with the code can join.' : 'You get a code of four letters. Up to seven friends can join with it.'; }
  const OFF = 'Playing together needs you to be signed in to Claude, and invited to this game by its owner. You can still play alone.';
  function drawLobby() {
    const on = !!net; $('netOut').hidden = on; $('netIn').hidden = !on; $('netNote').textContent = busy ? `${busy}…` : note || (off ? OFF : ''); for (const i of ['netNew', 'netJoin']) $(i).disabled = !!busy || !!off; $('bNetN').textContent = on ? `${R.size + 1}/${net.max}` : ''; if (!on) return;
    $('netKind').textContent = net.pub ? `Public game: ${net.title}` : net.lock ? 'Private game with a password' : 'Private game'; $('netKind').hidden = !own; $('netBig').textContent = net.code.toUpperCase(); const L = $('netWho'), row = (name, s, x) => { const li = el('li'), d = el('i'); d.style.background = look(s).ui; li.append(d, el('b', name), el('span', x)); return li; }; L.replaceChildren(row(`${net.name} (you)`, slot, host ? 'Host' : ''), ...[...R.values()].sort((a, b) => a.j - b.j).map(p => row(p.name, p.slot, awake(p) ? p.id === hostId ? 'Host' : '' : 'Away'))); const left = net.max - R.size - 1; if (left) L.append(el('li', left === 1 ? '1 free place' : `${left} free places`, 'free'));
    const on2 = live(); $('netHow').textContent = on2 ? `Race on: ${G.CH[race.c].n}` : 'Choose a race. Your friends are asked if they want to join, and everybody who does starts together.'; $('netRaces').hidden = !!on2; $('netStop').hidden = !host || !on2 || race.t0 === null;
  }
  function list() {                                                       // the small list on the driving screen
    const E = $('netL'), live = race && !race.z && race.t0 !== null && race.g.includes(net.me), P = G.pos(); E.hidden = false; const rows = live ? race.ph === 1 ? race.g.map(id => { const me = id === net.me, p = R.get(id), q = me ? mine : p?.race?.id === race.k ? p.race : null; return [me ? slot : p?.slot ?? 0, me ? 'You' : p?.name || race.n[id] || 'Driver', q?.out || !me && !p ? 'Out' : !q || q.q === null ? 'Driving' : q.q < 0 ? 'Off' : G.fmt(q.q), me]; }) : order().map((q, i) => [q.slot, `${i + 1}  ${q.me ? 'You' : q.name}`, q.t !== null ? G.fmt(q.t) : q.out ? 'Out' : race.ph ? `Lap ${G.CH[race.c].lap(q.gate)}` : `Gate ${q.gate + 1}`, q.me]) : [[slot, 'You', net.code.toUpperCase(), 1], ...[...R.values()].map(p => { const w = p.ride && (wheel(p.ride)?.me || p.ride[0] === net.me && !wheel(p.ride) ? 'With you' : `With ${wheel(p.ride)?.p.name || R.get(p.ride[0])?.name || 'a friend'}`); if (w) return [p.slot, p.name, w]; const d = p.x === undefined ? 0 : Math.hypot(p.x - P.x, p.z - P.z); return [p.slot, p.name, !awake(p) ? 'Away' : d > 950 ? `${(d / 1000).toFixed(1)} km` : `${Math.round(d / 10) * 10} m`]; })]; const cap = innerHeight <= 480 && document.body.classList.contains('touch') ? 4 : MAX;
    if (rows.length > cap) { if (live) { const i = clamp(rows.findIndex(r => r[3]) - 2, 0, rows.length - cap); rows.splice(0, i); } else { const near = p => p.x === undefined ? 1e9 : Math.hypot(p.x - P.x, p.z - P.z), L = [...R.values()], own = rows.shift(); rows.splice(0, rows.length, own, ...rows.map((r, i) => [near(L[i]), r]).sort((a, b) => a[0] - b[0]).map(q => q[1])); } rows.length = cap; }   // a phone held sideways has room for four: the nearest, or the places around yours
    while (E.children.length > rows.length) E.lastChild.remove(); rows.forEach(([s, n, x, me], i) => { let r = E.children[i]; if (!r) { r = el('li'); r.append(el('i'), el('b'), el('span')); E.append(r); } r.className = me ? 'me' : ''; r.children[0].style.background = look(s).ui; r.children[1].textContent = n; r.children[2].textContent = x; }); $('bNetN').textContent = `${R.size + 1}/${net.max}`;
  }
  M.place = () => { const L = order(), i = L.findIndex(q => q.me); return i < 0 ? '' : `Position ${i + 1} of ${L.length}`; };
  M.open = () => { $('netName').value ||= G.save.name || ''; drawLobby(); available().then(r => { off = !r; own = !!r?.list; drawSetup(); drawLobby(); }); };
  $('netNew').onclick = () => go(true); $('netJoin').onclick = () => go(false); $('netCode').onkeydown = $('netKey').onkeydown = e => { if (e.key === 'Enter') go(false); }; $('netCode').oninput = () => lockAsk(false); $('netPub').onchange = $('netPriv').onchange = drawSetup; $('netLeave').onclick = () => stop('You left the game.'); $('netStop').onclick = () => { if (race && !race.z) race.z = order().map(q => [q.id, q.t]); drawLobby(); };
  $('netCopy').onclick = async () => { try { await navigator.clipboard.writeText(net.code.toUpperCase()); G.toast('Code copied'); } catch { G.toast(`The code is ${net.code.toUpperCase()}`); } };
  M.races = () => { const S = $('netRaces'); if (S.children.length) return; G.CH.forEach((c, i) => { G.chRoute(c); const b = el('button'); b.append(el('b', c.n), el('span', `${(c.len / 1000).toFixed(1)} km`)); b.onclick = () => M.startRace(i); S.append(b); }); }; M.stop = stop; M.go = go;
  addEventListener('pagehide', () => net?.leave()); return M;
}
