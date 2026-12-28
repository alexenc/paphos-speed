// Quests: jobs with a fixed start, a cargo and a finish. A new quest is one more entry in LIST.
// The state machine only talks to the game through the object it is given in makeQuests().
import * as THREE from 'three';
import { W, groundH, nearNode, route, hitWalls } from './world.js';
import { person, ARM, FORE, SPINE, GRIP } from './folk.js';
import { can } from './market.js';

// No business has agreed to appear by name yet, so quest text says "the bakery". Put a place's real name in `real` and set agreed to true once its owner says yes.
export const PLACES = {
  bakery: { neutral: 'the bakery on Apostolou Pavlou', short: 'the bakery', real: 'Zorbas', agreed: false, door: [-109.9, -481.8], out: [-.336, .942], stop: [-125, -488], face: [-122, -470], room: 'bakery', above: [5.1, .6] },
  market: { neutral: 'the supermarket by the harbour', short: 'the supermarket', real: 'Sklavenitis', agreed: false, door: [-513.2, 1045.9], out: [.441, -.897], stop: [-506, 1041], face: [-493, 1049], room: 'market', above: [5.9, 2.1] },
  gym: { neutral: 'the gym at the university', short: 'the gym', real: 'FIIT Paphos', agreed: false, spot: [634.2, 1885.3], look: [646, 1896], cls: 7 },
  beach: { neutral: 'the beach club on Poseidonos', short: 'the beach club', real: 'Antasia', agreed: false, spot: [272.5, 1771.5], look: [280, 1772], cls: 7 },
  harbour: { neutral: 'the harbour', short: 'the harbour', agreed: true, real: 'the harbour', spot: [-700, 1078], look: [-690, 1085], cls: 7 },
};
const coach = () => 'the coach';
const nm = (k, long) => { const p = PLACES[k]; return p.agreed ? p.real : long ? p.neutral : p.short; };
// the coach: a dark sports shirt, shorts and trainers, a made-up look
const TRAINER = { r: { 1: .9, 3: .5, 8: .9, 9: .1, 10: .5, 11: .5, 12: .9, 14: .2, 18: .9, 20: .9, 22: .9, 28: .9, 31: .1, 32: .9 }, c: { 2: '#c98f66', 4: '#3a2a20', 5: '#22262c', 6: '#3b4048', 7: '#e3493c', 21: '#4a3322' } };
export const LIST = [{
  id: 'coffee', title: 'Coffee run', from: 'bakery', to: 'beach',            // move the finish by changing `to`
  meter: 'cup', bump: 'Careful, that spilled', left: v => ['Coffee left', `${v} %`], good: v => v >= 80, goal: 'At least 80 % of the coffee', tip: v => Math.round(v / 100 * 6),
  ready: 'The coffees are ready. Off you go', last: () => `take them to the people at ${nm('beach')}`, lost: () => `Both cups are empty. Go back to ${nm('bakery')} for two more`, crew: [[-1.3, -.7, 12], [-.5, -1.6, 21]],
  cargo: 'two iced coffees', pick: 'Pick up two iced coffees', give: 'Hand over the coffees', extra: 8, base: 8,
  about: () => `Pick up two iced coffees at ${nm('bakery', 1)} and race them to ${nm('beach', 1)}. Hard braking, sharp turns and bumps spill them.`,
  hello: () => `“They’re waiting at ${nm('beach')}. Don’t spill it.”`,
  thanks: (c, m) => c >= 80 ? (m === 'Gold' ? '“Still cold, and hardly a drop missing. How?”' : '“Nearly full. You took your time, but we forgive you.”') : c >= 45 ? '“Close enough. The rest is on your seats, I suppose?”' : '“Is this an iced coffee or an ice cube?”',
}, {
  id: 'energy', title: 'Energy delivery', from: 'market', to: 'gym',
  meter: 'fizz', bump: 'Careful, that shook the can', left: v => ['Fizz', `${v} %`], good: v => v < 30, goal: 'Fizz under 30 % when you hand it over', tip: v => v < 30 ? 6 : v <= 70 ? 3 : 0,
  ready: 'You have the can. Off you go', last: () => `hand it to ${coach()} outside ${nm('gym')}`, lost: () => `The can burst in the car. Go back to ${nm('market')} for another one`, crew: [[.35, -.55, 903, TRAINER]],
  cargo: 'a cold energy drink', pick: 'Pick up a cold energy drink', give: 'Hand over the drink', extra: 8, base: 8,
  about: () => `Bring ${coach()} at ${nm('gym', 1)} an energy drink from ${nm('market', 1)} before class. Hard driving and bumps shake the can. Drive calmly and it settles again.`,
  hello: () => `“For ${coach()}? Then don’t shake it. That gets remembered.”`,
  thanks: (v, m) => m === 'Finished' ? '“Class is over. I did it on water.”' : v < 30 ? '“Ice cold, no foam. You’re in my class now. That wasn’t a question.”' : v <= 70 ? '“Half for me, half for the floor. Ten burpees.”' : '“I wanted to drink it, not shower in it. Twenty burpees.”',
}];
// how much a car's movement spills: nothing up to CALM (m/s²), then faster and faster
const CALM = { cup: 8, fizz: 5 }, RATE = { cup: .6, fizz: .9 }, SETTLE = 2.5;   // SETTLE: points of fizz a can loses per calm second
const at = t => `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`;
const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

export function makeQuests(G) {
  let q = null, ghost = null, cup, tray, drink; const marks = [], orders = []; const save = G.save.quests ||= {}, rec = id => save[id] ||= { n: 0, best: 0, cup: 0, stars: [0, 0, 0] };
  const plan = d => { if (d.len) return d; const a = PLACES[d.from], b = PLACES[d.to], r = route(nearNode(...a.stop), nearNode(...b.spot, b.cls)); d.len = 0; if (r) for (let i = 1; i < r.length; i++) d.len += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); d.gold = Math.round(d.len / 16 + 4 + d.extra); d.silver = Math.round(d.gold * 1.22); d.bronze = Math.round(d.gold * 1.55); return d; };
  const medal = (d, t) => t <= d.gold ? 'Gold' : t <= d.silver ? 'Silver' : t <= d.bronze ? 'Bronze' : 'Finished';
  const near = (p, x, z, r) => Math.hypot(p.x - x, p.z - z) < r;

  function build() {
    // what is waiting inside turns above each shop's door: a takeaway cup, a can
    const sign = f => { const g = new THREE.Group(); f(g); g.userData.reach = 3; G.scene.add(g); return g; }, cy = (g, a, b, h, y, c) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, 20), new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: .35 })); m.position.y = y; g.add(m); return m; };
    marks.push([PLACES.bakery, sign(g => { cy(g, .34, .25, .8, 0, 0xf6efe2); cy(g, .355, .3, .32, -.02, 0xb5713a); cy(g, .38, .38, .07, .43, 0xffffff); cy(g, .03, .03, .5, .62, 0xff3d8b).rotation.z = .25; })]);
    marks.push([PLACES.market, sign(g => { const m = new THREE.Mesh(can(7.5), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x0a4a48, emissiveIntensity: .6 })); m.position.y = -.55; g.add(m); })]);
    // the two iced coffees in their carrier, on the counter first and then in the player's hands
    tray = new THREE.Group(); const part = (g, c, x, y, z, o = 1) => { const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: c, transparent: o < 1, opacity: o })); m.position.set(x, y, z); tray.add(m); };
    part(new THREE.BoxGeometry(.3, .05, .16), 0xb08a5c, 0, 0, 0); for (const x of [-.075, .075]) { part(new THREE.CylinderGeometry(.043, .032, .13, 14), 0x9a5f34, x, .075, 0); part(new THREE.CylinderGeometry(.046, .043, .035, 14), 0xf3e6d2, x, .157, 0); part(new THREE.CylinderGeometry(.048, .048, .01, 14), 0xffffff, x, .18, 0); part(new THREE.CylinderGeometry(.006, .006, .1, 6), 0xff3d8b, x + .012, .23, 0); }
    drink = new THREE.Mesh(can(1.15), new THREE.MeshLambertMaterial({ vertexColors: true }));
    for (const d of LIST) { const o = (d.meter === 'fizz' ? drink : tray).clone(); o.position.set(...G.desk(PLACES[d.from].room)); o.visible = false; G.scene.add(o); orders.push([d, o]); }
    // the people who ordered, waiting at the finish
    for (const d of LIST) { const b = PLACES[d.to]; for (const [dx, dz, k, look] of d.crew) { const p = person(k, look), x = b.spot[0] + dx, z = b.spot[1] + dz; p.position.set(x, groundH(x, z) + (W.up?.(x, z) || 0), z); p.rotation.y = Math.atan2(-(b.look[0] - x), -(b.look[1] - z)); p.userData.walk?.(0, 0); if (look) towel(p); G.scene.add(p); } }
    cup = document.getElementById('cup');
  }
  function towel(p) {                                                       // a white towel over the left shoulder
    const g = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ color: 0xf4f3ee }), bar = (w, h, d, y, z, rx, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), c ? new THREE.MeshLambertMaterial({ color: c }) : mat); m.position.set(-.115, y, z); m.rotation.x = rx; g.add(m); };
    bar(.13, .022, .2, 1.452, .002, 0); bar(.13, .32, .02, 1.3, -.121, .06); bar(.13, .24, .02, 1.34, .118, -.06); bar(.132, .03, .022, 1.18, -.129, .06, 0x12b5b0); g.position.y = -p.userData.joints[SPINE][1]; p.userData.bones[SPINE].add(g);
  }
  function end(msg) { q = null; if (ghost) ghost.visible = false; G.clearGuide(); showCup(); if (msg) G.toast(msg, 4); }
  function start(d, place = true) {                                        // from the menu the car is put outside the bakery
    plan(d); G.stopOthers(); q = { d, step: 'fetch', t: 0, cup: 100, fizz: 0, slosh: 0, hit: 0, rec: [], best: rec(d.id).best }; const a = PLACES[d.from];
    if (place) G.placeCar(...a.stop, ...a.face); G.setGuide(`Walk into ${nm(d.from)}`, ...a.door, 5, [a.stop, a.door]); G.mark(...a.door, 1.6, 9); showCup();
    if (place) G.toast(`${d.title}. Get out and walk into ${nm(d.from)}`, 5);
  }
  function pick(d) { if (!q || q.d !== d) start(d, false); q.step = 'carry'; G.toast(d.hello(), 5); G.beep(880); showCup(); }
  function toFinish() { const b = PLACES[q.d.to]; G.setGuide(nm(q.d.to), ...b.spot, b.cls); G.mark(...b.spot, 2.6, 14); }
  function finish() {
    const { d, t } = q, c = Math.round(q[d.meter]), m = medal(d, t), r = rec(d.id), st = [1, t <= d.gold ? 1 : 0, d.good(c) ? 1 : 0], first = !r.best, isBest = first || t < r.best;
    const tip = { Gold: 6, Silver: 4, Bronze: 2, Finished: 0 }[m] + d.tip(c), old = r.best; r.n++; if (d.meter === 'cup') r.cup = Math.max(r.cup, c); else r.fizz = Math.min(r.fizz ?? 100, c); r.stars = r.stars.map((v, i) => v || st[i]); if (isBest) { r.best = t; r.ghost = q.rec; } G.save.earned += d.base + tip; G.store(); end(); G.beep(1320, .5);
    G.result({ title: `${d.title}: ${m === 'Finished' ? 'delivered' : m.toLowerCase()}`, say: d.thanks(c, m), rows: [['Time', fmt(t) + (isBest ? (first ? ', your first' : ', a new best') : `, best ${fmt(old)}`)], d.left(c), ['Pay', `€${d.base} and a €${tip} tip`]], stars: [['Delivered', st[0]], [`Under ${at(d.gold)}`, st[1]], [d.goal, st[2]]], again: () => start(d) });
  }
  // what the E key does here, if a quest has something to say
  function action(p, foot, inside, room) {
    for (const d of LIST) {
      const a = PLACES[d.from];
      if (foot && inside && room.quest === d.id) { if (G.atCounter(p)) return q && q.d === d && q.step !== 'fetch' ? [d.ready, () => { }] : [d.pick, () => pick(d)]; continue; }
      if (foot && !inside && near(p, ...a.door, 2.4)) return [`Enter ${nm(d.from)}`, () => G.enter({ x: a.door[0], z: a.door[1], nx: a.out[0], nz: a.out[1], quest: d.id, place: a.room, of: nm(d.from), name: nm(d.from)[0].toUpperCase() + nm(d.from).slice(1) })];
    }
    if (q && q.step === 'run' && foot && !inside && near(p, ...PLACES[q.d.to].spot, 3)) return [q.d.give, finish]; return null;
  }
  function lose() { G.beep(180, .5); const d = q.d; end(`${d.lost()}, or press ${G.touch() ? 'Challenges' : 'T'} to start again`); return true; }
  function spill(n) {                                                      // a cup only empties; a can shakes up and calms down again
    if (q.d.meter === 'cup') { q.cup = Math.max(0, q.cup - n); return q.cup < 5 && lose(); } q.fizz = Math.min(100, q.fizz + n); return q.fizz >= 100 && lose();
  }
  function carry(foot, inside) {                                           // coffees in front with both hands, the can in the right fist
    for (const [d, o] of orders) o.visible = inside && (!q || q.d !== d || q.step === 'fetch'); const hold = !!(q && q.step !== 'fetch' && foot), H = G.hero(), cupQ = hold && q.d.meter === 'cup'; if (!H) return; const B = H.userData.bones, J = H.userData.joints;
    if (!tray.parent) { H.add(tray); drink.rotation.x = -Math.PI / 2; B[FORE + 1].add(drink); } if (hold) { const g = GRIP(1, J); drink.position.set(g[0] - J[FORE + 1][0], g[1] - J[FORE + 1][1], g[2] - J[FORE + 1][2] + .075); } tray.visible = cupQ; drink.visible = hold && !cupQ; if (!hold) return;
    if (!cupQ) { B[ARM + 1].rotation.set(.28, 0, .05); B[FORE + 1].rotation.x = 1.2; return; }
    tray.position.set(0, 1.06, -.36); for (const k of [0, 1]) { B[ARM + k].rotation.set(.42, 0, (k ? 1 : -1) * -.06); B[FORE + k].rotation.x = 1.12; }
  }
  function update(dt, me, foot, inside) {
    carry(foot, inside); G.dimMark(foot);
    for (const [a, m] of marks) { const [up, o] = a.above; m.position.set(a.door[0] + a.out[0] * o, groundH(...a.door) + up + Math.sin(G.now() * 2) * .12, a.door[1] + a.out[1] * o); m.rotation.y = G.now() * 1.4; }
    if (!q) return; if (q.step === 'carry' && !inside) { if (!q.told) { q.told = 1; toFinish(); G.toast('Back to the car. The clock starts when you drive off', 4); } const a = PLACES[q.d.from]; if (me && me.s.speed > 1 || foot && !near(foot, ...a.door, 60)) { q.step = 'run'; G.beep(1040, .3); } }
    if (q.step !== 'run') return; q.t += dt; const p = me ? me.s : foot;
    if (q.rec.length < q.t * 4 && q.rec.length < 2400) q.rec.push([Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10, Math.round((me ? p.th % 6.28319 : 0) * 100) / 100]);
    playGhost(); if (!me) { q.lat = 0; settle(dt); return; }
    const s = me.s, lat = s.r * s.vx, a = Math.hypot(lat, s.ax || 0); q.lat = lat; q.slosh += (a - q.slosh) * Math.min(1, dt * 5); let n = Math.max(0, q.slosh - CALM[q.d.meter]) ** 1.25 * RATE[q.d.meter] * dt; if (!s.onRoad && s.speed > 4) n += Math.min(3, s.speed * .12) * dt;
    q.hit -= dt; if (s.hit > .2) { if (q.hit <= 0) { n += (2 + Math.min(7, s.hit * 7)) * (q.d.meter === 'fizz' ? 2 : 1); G.toast(q.d.bump, 1.4); } q.hit = 1; } if (n > 0) spill(n); else settle(dt);
  }
  function settle(dt) { q.fizz = Math.max(0, q.fizz - SETTLE * dt); }
  function playGhost() {                                                   // a see-through car on your best run
    const R = rec(q.d.id).ghost; if (!R) return; if (!ghost) { ghost = new THREE.Mesh(W.kindGeo.sedan || W.kindGeo.hatch, new THREE.MeshBasicMaterial({ color: 0x7fd4ff, transparent: true, opacity: .34, depthWrite: false })); ghost.rotation.order = 'YXZ'; G.scene.add(ghost); }
    const k = q.t * 4, i = Math.floor(k), a = R[i], b = R[i + 1]; ghost.visible = !!b; if (!b) return; const t = k - i, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; let h = b[2] - a[2]; h -= Math.round(h / 6.28319) * 6.28319; ghost.position.set(x, groundH(x, z) + .17, z); ghost.rotation.y = a[2] + h * t;
  }
  function showCup() {                                                     // the small gauge in the goal panel: a cup that empties or a can that fills with bubbles
    if (!cup) return; cup.hidden = !q || q.step === 'fetch'; if (cup.hidden) return; const fizz = q.d.meter === 'fizz', v = (fizz ? q.fizz : q.cup) / 100, [A, B] = cup.querySelectorAll('svg'), f = (fizz ? B : A).querySelector('.fill'), y = (fizz ? 32 - 27 * v : 30 - 20 * v).toFixed(1); A.style.display = fizz ? 'none' : ''; B.style.display = fizz ? '' : 'none';
    f.setAttribute('y', y); f.setAttribute('transform', `rotate(${Math.max(-14, Math.min(14, (q.lat || 0) * -1.6)).toFixed(1)} 13 ${y})`); cup.lastElementChild.textContent = Math.round(v * 100) + '%'; cup.classList.toggle('low', fizz ? v > .7 : v < .45);
    if (fizz) B.querySelectorAll('circle').forEach((c, i) => { const h = 27 * v, t = (G.now() * (.35 + i * .07) + i * .37) % 1; c.setAttribute('cy', (32 - h * t).toFixed(1)); c.style.opacity = h > 3 ? 1 : 0; });
  }
  function hud(left) {                                                     // the two lines of the goal panel
    showCup(); if (!q) return null; const far = left > 950 ? `${(left / 1000).toFixed(1)} km` : `${Math.round(left / 10) * 10} m`;
    if (q.step === 'fetch') return [q.d.title, `Walk into ${nm(q.d.from)} and pick up ${q.d.cargo}`]; if (q.step === 'carry') return ['Ready', `Gold under ${at(q.d.gold)}. The clock starts when you drive off`];
    const aim = [['Gold', q.d.gold], ['Silver', q.d.silver], ['Bronze', q.d.bronze]].find(a => q.t <= a[1]);
    return [fmt(q.t), left < 45 ? `Stop, get out and ${q.d.last()}` : `${far} to ${nm(q.d.to)}${aim ? `. ${aim[0]} until ${at(aim[1])}` : ''}`];
  }
  const rows = () => LIST.map(d => { plan(d); const r = rec(d.id); return [d.title, d.about(), `${(d.len / 1000).toFixed(1)} km. Gold ${at(d.gold)}, silver ${at(d.silver)}, bronze ${at(d.bronze)}. ${r.best ? `Your best ${fmt(r.best)}, ${r.stars.reduce((a, b) => a + b, 0)} of 3 stars` : 'Not finished yet'}`, () => start(d), { id: d.id, km: d.len, t: [d.gold, d.silver, d.bronze].map(at), best: r.best ? `Your best ${fmt(r.best)}, ${r.stars.reduce((a, b) => a + b, 0)} of 3 stars` : 'Not finished yet', badge: r.best ? medal(d, r.best).toLowerCase().replace('finished', '') : '' }]; });
  return { build, start, update, action, hud, rows, end, finish, spill, plan, get on() { return q; }, reset() { if (q) spill(8); } };
}
