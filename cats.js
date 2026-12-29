// The twenty hidden cats: where each one sits, what finding them unlocks, the panel with the hints and the cat that rides on the roof.
// Wraps the quests like the guests do (cameos.js). A cat is built when the camera comes near and taken down again far away. What you found is in save.cats.
import * as THREE from 'three';
import { makeQuests as base } from './cameos.js';
import { W, groundH } from './world.js';
import { makeCat } from './cat.js';
import { makeBubble } from './bubble.js';
import { sfx, catHorn } from './sound.js';

// at: [x, z, the way it looks as x and z]. paved: on slabs, which lie a little above the ground. hint: shown until it is found. says: what the cat thinks of it. The last one shows itself only when all the others are found.
export const CATS = [
  { id: 'captain', name: 'Captain', area: 'Harbour', at: [-1104, 1380, -.68, .73], pose: 'sit', coat: 'tuxedo', eyes: '#c9c04a', prop: 'crate', hint: 'He watches the boats from behind the castle.', says: 'The sea is mine. The fish too.' },
  { id: 'loukoumi', name: 'Loukoumi', area: 'Harbour', at: [-303.6, 1113.4, .16, .98], pose: 'sleep', coat: 'cream', eyes: '#c98f3a', hint: 'Everybody takes a picture of the front of the big letters. Nobody looks behind them.', says: 'I was in every photo. Nobody noticed.' },
  { id: 'flaouna', name: 'Flaouna', area: 'Harbour', at: [-579.8, 924.4, .05, -1], pose: 'loaf', coat: 'gingerplain', eyes: '#b7a83a', prop: 'cushion', hint: 'It smells of warm bread round the corner. Look for a loaf with ears.', says: 'I am not a loaf. I am resting my paws.' },
  { id: 'sardine', name: 'Sardine', area: 'Harbour', at: [-240, 1162, -.97, -.24], pose: 'stand', coat: 'silver', eyes: '#9dbb4a', prop: 'bowl', hint: 'She waits where people climb out of the water, near the municipal baths.', says: 'Swimming? No. I only come for lunch.' },
  { id: 'mosaic', name: 'Mosaic', area: 'Archaeological park', at: [-851, 931, -.7, .7], pose: 'lie', coat: 'calico', eyes: '#b7b23a', hint: 'Three colours among the old columns of Saranta Kolones.', says: 'Forty columns, and all of them are good for scratching.' },
  { id: 'maestro', name: 'Maestro', area: 'Archaeological park', at: [-1132, 624, 1, .07], pose: 'sit', coat: 'grey', eyes: '#d09a35', prop: 'stone', hint: 'He conducts to an empty house, near the Roman Odeon.', says: 'Please. No clapping between the movements.' },
  { id: 'halloumi', name: 'Halloumi', area: 'Kato Paphos', at: [-471, 917, .97, .23], pose: 'loaf', coat: 'white', eyes: '#6fb0dc', eye2: '#c9a43a', prop: 'stone', hint: 'White, a little salty, and on a pillar by Agia Kyriaki Chrysopolitissa.', says: 'One blue eye, one gold. Both see your sandwich.' },
  { id: 'pharaoh', name: 'Pharaoh', area: 'Tombs of the Kings', at: [-1287.6, -1092, .8, -.6], pose: 'sit', coat: 'points', eyes: '#4f9fe0', prop: 'stone', hint: 'Where else would a king sit?', says: 'You may bow.' },
  { id: 'friday', name: 'Black Friday', area: 'Kings Avenue', at: [-471, 70, -.87, -.49], pose: 'loaf', coat: 'black', eyes: '#d8b32c', prop: 'carton', hint: 'The best thing in the whole mall was the box it came in.', says: 'If I fits, I sits.' },
  { id: 'meze', name: 'Meze', area: 'Agioi Anargyroi', at: [-191, 444, -.32, .95], pose: 'lie', coat: 'tortie', eyes: '#c58a2e', hint: 'A little of everything, behind the church of the two doctors.', says: 'A bit of black, a bit of ginger, a bit more of your lunch.' },
  { id: 'sheftalia', name: 'Sheftalia', area: 'Old town', at: [17, -1384, -.85, .52], pose: 'stand', coat: 'brownwhite', eyes: '#93a83f', prop: 'bowl', hint: 'She knows every butcher at the Municipal Market by name.', says: 'Everybody feeds me. I tell nobody about the others.' },
  { id: 'mayor', name: 'The Mayor', area: 'Old town', at: [343, -908, -.76, -.65], pose: 'sit', coat: 'greywhite', eyes: '#b5a737', prop: 'cushion', hint: 'Office hours from ten to half past ten, at the Town Hall.', says: 'Your request was received. I am asleep now.' },
  { id: 'offside', name: 'Offside', area: 'Stadium', at: [1870, -387, .77, .63], pose: 'stand', coat: 'ginger', eyes: '#b7b23a', hint: 'The only one at Pafiako who never misses training.', says: 'I was level with the last defender.' },
  { id: 'splash', name: 'Splash', area: 'Stadium', at: [2151, -82, -.85, -.53], pose: 'lie', coat: 'van', eyes: '#5fa8dd', hint: 'Somebody left the paintball field without a spot of blue on the fur.', says: 'That orange on my head is natural.' },
  { id: 'doctor', name: 'The Doctor', area: 'Hospital', at: [2402, -2554, -.83, .55], pose: 'loaf', coat: 'greywhite', eyes: '#8bb24a', prop: 'carton', hint: 'On duty behind the General Hospital. Prescribes naps.', says: 'Two naps before lunch, three after.' },
  { id: 'zivania', name: 'Zivania', area: 'Konia', at: [3506, -2112, .93, .36], pose: 'sleep', coat: 'brown', eyes: '#b7b23a', prop: 'cushion', hint: 'Up in Konia somebody had one too many by the church.', says: 'Not so loud. What day is it?' },
  { id: 'professor', name: 'The Professor', area: 'University', at: [711, 1842, .49, -.87], pose: 'sit', coat: 'silver', eyes: '#c9a13a', prop: 'carton', hint: 'Has slept through more lectures at Neapolis than any student.', says: 'The exam is about fish. It always is.' },
  { id: 'flex', name: 'Flex', area: 'Paphos Point', at: [-1613.3, 1224.9, .96, .29], pose: 'stand', coat: 'brown', eyes: '#a8b440', hint: 'Does no pull-ups, but judges everybody who does.', says: 'Your form is poor. Mine is perfect.' },
  { id: 'turbo', name: 'Turbo', area: 'Achna Speedway', at: [-1436, 1254, -.79, .62], pose: 'loaf', coat: 'black', eyes: '#5fc46a', prop: 'tyres', hint: 'Warm tyres are the best bed. Look behind the garage at the circuit.', says: 'Zero to asleep in two seconds.' },
  { id: 'aphrodite', name: 'Aphrodite', area: 'Lighthouse', at: [-1125, 451, -.8, .6], paved: 1, pose: 'sit', coat: 'gold', prop: 'plinth', last: true, hint: 'She shows herself only to somebody who has found the other nineteen. Follow the light over the sea.', says: 'You found them all. Now take me for a drive.' },
];
const ALL = CATS.length, PAY = 1000, NEAR = W.phone ? 80 : 130, AWAY = NEAR + 60, HEAR = 45, TOUCH = 2.6, hyp = Math.hypot, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// what a number of cats unlocks
export const GIFTS = [[5, 'Meow horn', 'Your horn meows'], [10, 'Roof cat', 'A cat you have found rides on your roof'], [15, 'Paw print vinyl', 'Free at every Petra Tuning'], [ALL, 'The golden cat', 'Aphrodite on your roof, and €50,000']];
export const count = save => CATS.reduce((n, c) => n + (save.cats?.[c.id] ? 1 : 0), 0);

// Cat number i on the roof of a car, your own or a friend's: on the highest place of the body, found by looking down on it
export function rideOn(body, i) {
  const c = CATS[i], o = makeCat({ ...c, prop: null, pose: c.coat === 'gold' ? 'sit' : c.pose === 'stand' || c.pose === 'sit' ? 'lie' : c.pose, seed: 3 }), ray = new THREE.Raycaster(), up = new THREE.Vector3(), down = new THREE.Vector3(); body.updateWorldMatrix(true, true); let y = 0, z = 0;
  const solid = body.children.filter(q => q.isMesh && q.visible), top = Z => { up.set(0, 3, Z).applyMatrix4(body.matrixWorld); down.set(0, -1, 0).transformDirection(body.matrixWorld); ray.set(up, down); const h = ray.intersectObjects(solid, false)[0]; return h ? 3 - h.distance : 0; };
  for (let Z = -.2; Z < 1.05; Z += .15) { const h = Math.min(top(Z - .12), top(Z + .12)); if (h > y + .012) { y = h; z = Z; } } o.g.position.set(0, y - .012, z); o.g.scale.setScalar(1.3); o.g.userData.roofcat = true; body.add(o.g);
  return { o, body, i, id: c.id, drop() { o.g.removeFromParent(); o.drop(); } };
}

// G, besides what the quests take: pay(euros), own() (your own car with its model)
export function makeQuests(G) {
  const Q = base(G), { save } = G, $ = i => document.getElementById(i), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  if (!save.cats || typeof save.cats !== 'object' || Array.isArray(save.cats)) save.cats = {}; const has = c => !!save.cats[c.id], n = () => count(save), shown = c => !c.last || has(c) || n() >= ALL - 1;
  const all = CATS.map((c, i) => ({ c, i, o: null, call: 1 + i % 4, x: c.at[0], z: c.at[1], th: Math.atan2(-c.at[2], -c.at[3]) })), right = new THREE.Vector3(); let talk = null, who = null, rider = null;
  const horn = () => catHorn(save.horn === 'cat' && n() >= GIFTS[0][0]); horn();

  function meow(A, d, v = .6) { const cam = G.cam.position, dx = A.x - cam.x, dz = A.z - cam.z; right.setFromMatrixColumn(G.cam.matrixWorld, 0); sfx('meow', v / (1 + (d / 9) ** 2), { rate: .88 + (A.i * 37 % 10) * .028, pan: clamp((dx * right.x + dz * right.z) / Math.max(4, hyp(dx, dz)), -1, 1) * .8 }); }
  function stroke(A) {
    const { c } = A, first = !has(c); A.pet = true; sfx('purr', .5); talk ||= makeBubble(G, 'cat', ''); who = A;
    talk.show(c.says, '', { time: 7 }); $('cat').querySelector('b').textContent = c.name; if (!first) return;
    save.cats[c.id] = 1; const k = n(), gift = GIFTS.find(g => g[0] === k), all = k === ALL; G.pay(PAY + (all ? 50000 : 0)); if (gift && k === 5) save.horn = 'cat'; if (gift && k === 10) save.roof ||= c.id; if (all) save.roof = c.id; horn(); G.store(); G.win();
    G.toast(gift ? `${k} of ${ALL} cats. Unlocked: ${gift[1]}` : `${c.name} found. ${k} of ${ALL} cats, €${PAY.toLocaleString('en-GB')}`, gift ? 7 : 4.5);
  }
  const reach = p => all.find(A => A.o && A.o.g.visible && hyp(p.x - A.x, p.z - A.z) < TOUCH);
  function action(p, foot, inside, room) { const a = Q.action(p, foot, inside, room); if (a) return a; if (foot && !foot.ride && !inside) { const A = reach(foot); if (A) return [has(A.c) ? `Stroke ${A.c.name}` : 'Stroke the cat', () => stroke(A)]; } return a; }

  // the cat you have chosen, on your own car
  const chosen = () => n() >= GIFTS[1][0] ? CATS.findIndex(q => q.id === save.roof && has(q)) : -1;
  function ride() {
    const i = chosen(), body = i >= 0 && G.own()?.model?.body || null; if (rider && (rider.body !== body || rider.i !== i)) { rider.drop(); rider = null; } return rider ||= body && rideOn(body, i);
  }
  const sign = () => { const i = chosen(), h = save.horn === 'cat' && n() >= GIFTS[0][0]; return i >= 0 || h ? [i, h ? 1 : 0] : null; };   // what friends are told: which cat, and whether the horn meows

  let built = 0;
  function update(dt, me, foot, inside) {
    Q.update(dt, me, foot, inside); const c = G.cam.position, p = foot || me?.s; built = 0;
    for (const A of all) {
      const d = hyp(c.x - A.x, c.z - A.z), on = !inside && shown(A.c); if (A.o && (d > AWAY || !shown(A.c))) { A.o.g.removeFromParent(); A.o.drop(); A.o = null; } if (d > NEAR || !on) { if (A.o) A.o.g.visible = on; continue; }
      if (!A.o) { if (built++) continue; A.o = makeCat({ ...A.c, seed: A.i + 1 }); A.o.g.position.set(A.x, groundH(A.x, A.z) + (A.c.paved ? .1 : .005), A.z); A.o.g.rotation.y = A.th; A.o.g.userData.reach = 1; G.scene.add(A.o.g); }
      A.o.g.visible = true; const f = p ? hyp(p.x - A.x, p.z - A.z) : 1e9; if (d < 60) A.o.live(dt, { near: f < 9, look: p ? wrap(Math.atan2(A.x - p.x, A.z - p.z) - A.th) : 0, pet: A.pet }); A.pet = false;
      if (!has(A.c) && f < HEAR && !G.paused()) { A.call -= dt; if (A.call < 0) { A.call = 3.5 + Math.random() * 3.5; meow(A, f); } }
    }
    const r = ride(); if (r) r.o.live(dt, { near: false });
    if (talk?.open && who) { const f = foot ? hyp(foot.x - who.x, foot.z - who.z) : 99; if (f > 6 || !who.o) talk.close(); else talk.update(dt, who.x, who.o.g.position.y + who.o.top + .12, who.z); }
  }

  // ---- the panel: what is unlocked, and a card for every cat with its hint until it is found
  function panel() {
    const k = n(), L = $('catsL'), S = $('catsG'); $('catsN').textContent = `${k} of ${ALL} found`; S.replaceChildren(...GIFTS.map(([need, name, what]) => { const e = el('div', k >= need ? 'on' : ''); e.append(el('b', '', name), el('span', '', k >= need ? what : `${what}. Find ${need}`)); const press = (t, on, f) => { const b = el('button', '', t); b.type = 'button'; b.setAttribute('aria-pressed', on); b.onclick = f; e.append(b); };
      if (k >= need && need === 5) press(save.horn === 'cat' ? 'Meow horn is on' : 'Use it', save.horn === 'cat', () => { save.horn = save.horn === 'cat' ? '' : 'cat'; horn(); G.store(); if (save.horn) sfx('meow', .6); panel(); }); if (k >= need && need === 10) press(save.roof ? 'Take the cat off the roof' : 'Choose a cat below', !!save.roof, () => { save.roof = ''; G.store(); panel(); }); return e; }));
    L.replaceChildren(...CATS.map((c, i) => { const got = has(c), e = el('div', got ? 'on' : ''), pic = el('i'); pic.style.backgroundPosition = `${i % 5 * 25}% ${Math.floor(i / 5) * 100 / 3}%`; pic.style.backgroundImage = `url(${'./tex/cats.webp'})`; e.append(pic, el('b', '', got ? c.name : 'Not found yet'), el('small', '', c.area), el('span', '', got ? `“${c.says}”` : c.hint));
      if (got && k >= 10) { const on = save.roof === c.id, b = el('button', '', on ? 'On your roof' : 'Put on the roof'); b.type = 'button'; b.setAttribute('aria-pressed', on); b.onclick = () => { save.roof = on ? '' : c.id; G.store(); panel(); }; e.append(b); } return e; }));
  }
  return Object.create(Q, Object.getOwnPropertyDescriptors({ update, action, catsPanel: panel, get cats() { return { n: n(), of: ALL, all, stroke, sign, rideOn, get rider() { return rider; } }; } }));
}
