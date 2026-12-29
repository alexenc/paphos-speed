// The workshop inside a garage: your car on a turntable, and every part you can fit to it. It has a scene of its own, so the town behind it isn't drawn meanwhile.
// makeTuneshop(G) gives: on, wear(car) (put the saved parts on a car: looks and numbers), open(car, pit), leave(), back(), render(dt).
import * as THREE from 'three';
import { W } from './world.js';
import { newState } from './physics.js';
import { RIDES, tints } from './garage.js';
import { PARTS, SLIDES, LOOKS, WHEELC, VINYLC, NEONC, BARS, stock, clean, price, worth, specOf, figures, lookOf } from './tune.js';
import { dress, glowU } from './dress.js';
import { wrench } from './pits.js';
import { stage } from './post.js';
import { pop, slide, roll } from './motion.js';
export const CASH = 75000;                                                // what everybody starts with: enough to build one car completely
const TEST_CASH = 300000;                                                 // while the game is being tested nobody starts a visit with less than this. Set it to 0 to go back to earning the money
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), euro = n => '€' + Math.round(n).toLocaleString('en-GB'), $ = i => document.getElementById(i);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; if (tag === 'button') e.type = 'button'; return e; };
const found = s => Object.values(s.cats || {}).filter(Boolean).length;       // hidden cats: some parts are a present for finding them (the fourth value in tune.js)
const TABS = [['perf', 'Performance', PARTS], ['set', 'Set-up', SLIDES], ['look', 'Looks', LOOKS]], IN = { wc: 'wh', vc: 'vy' };   // colours that are chosen together with something else
// where the camera goes for each part: angle round the car (0 is behind it), height, distance, what it looks at
const VIEW = { rest: [2.5, .34, 6.3, .55, 0], eng: [2.75, .55, 5, .6, -1], tur: [2.6, .4, 5, .6, -1], exh: [.45, .2, 4.4, .45, 1.2], gbx: [1.9, .45, 5.8, .6, 0], nos: [.7, .4, 5.6, .6, .6], tyr: [2.05, .16, 4, .4, -1], sus: [1.75, .12, 5.4, .45, 0], brk: [2.05, .16, 3.8, .4, -1], wgt: [2.3, .5, 6, .6, 0],
  set: [1.8, .14, 6, .5, 0], col: [2.4, .36, 6.2, .55, 0], wh: [2.0, .16, 4.2, .4, -.8], sp: [.62, .5, 4.7, .85, 1], kt: [2.5, .16, 5.6, .5, -.3], sc: [2.8, .75, 4.4, .75, -1], vy: [1.95, .3, 6.2, .55, 0], fi: [2.35, .4, 5.4, .6, 0], ti: [1.7, .3, 5, .85, 0], ne: [2.2, .22, 6.6, .4, 0] };

export function makeTuneshop(G) {
  const R = G.renderer, save = G.save, M = { on: false }; save.cash = Math.max(TEST_CASH, Number.isFinite(save.cash) ? Math.round(save.cash) : CASH); { const o = save.tune && typeof save.tune === 'object' ? save.tune : {}; save.tune = {}; for (const k in RIDES) if (o[k]) save.tune[k] = clean(o[k]); }
  const tuneOf = kind => save.tune[kind] || stock(), wardrobe = m => m.v ||= { kind: m.kind, g: m.group, body: m.body, wheels: m.wheels, paint: m.mats.paint, glass: m.glassG };
  const show = (c, t) => { c.model.kind = c.kind; dress(wardrobe(c.model), lookOf(t)); };
  M.wear = c => { const t = M.of(c); c.s.spec = specOf(c.kind, t); show(c, t); }; M.wearAs = (c, t, L) => { c.tuned = t; c.s.spec = specOf(c.kind, t); c.model.kind = c.kind; dress(wardrobe(c.model), L || lookOf(t)); }; /* a friend's car, with that friend's parts */ M.of = c => c.stock ? stock() : tuneOf(c.kind); M.pay = n => { save.cash += n; G.store(); };

  // ---------- the room
  let S = null, cam, floor, room, shade, ring, key, exp0 = 1, car = null, pit = null, t = null, tab = 0, cat = null, pre = null, clock = 0, idle = 0, kick = 0, dropFrom = 0, sure = 0, from = null, rows = null, wait = null; const V = { a: 2.5, h: .34, d: 6.3, y: .55, z: 0 }, turn = { a: 0, h: 0, d: 1 }, ptr = new Map(); let pinch = 0;
  const pic = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d', { willReadFrequently: true }), w, h); const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; return x; };
  function build() {
    S = new THREE.Scene(); cam = new THREE.PerspectiveCamera(34, 1, .1, 60);
    // what the paint reflects: long soft boxes over the car and at its sides
    const E = new THREE.Scene(), box = (w, h, x, y, z, k, c = '#fff') => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); E.add(m); }; E.background = new THREE.Color(.1, .11, .13); box(2.4, 13, 0, 8, 0, 11); box(1, 13, 5, 7, 0, 7); box(1, 13, -5, 7, 0, 7); box(4, 7, 12, 4, 3, 3); box(4, 7, -12, 4, -3, 3); box(10, 2, 0, 3.5, -14, 3); box(10, 2, 0, 3.5, 14, 2.4, '#ffd9a0'); box(40, 1.2, 0, .3, -12, .5, '#ffb52e'); const pm = new THREE.PMREMGenerator(R); S.environment = pm.fromScene(E, .02).texture; pm.dispose(); S.environmentIntensity = 1;
    key = new THREE.DirectionalLight('#fff4e2', 2.2); key.position.set(3, 8, -4); const rim = new THREE.DirectionalLight('#9fc4ff', .8); rim.position.set(-5, 3, 6); S.add(key, rim);
    room = new THREE.Group(); const wall = pic(2048, 384, (q, w, h) => {
      const g = q.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0d0f14'); g.addColorStop(.7, '#1b1f27'); g.addColorStop(1, '#0c0e12'); q.fillStyle = g; q.fillRect(0, 0, w, h); for (let i = 0; i < 32; i++) { q.fillStyle = i % 2 ? '#ffffff05' : '#00000030'; q.fillRect(i * 64, 0, 62, h); }
      for (let i = 0; i < 4; i++) { const x = i * 512; q.save(); q.beginPath(); q.rect(x, 0, 512, h); q.clip(); for (const [a, c] of [[14, '#ffb52e18'], [6, '#ffc21e55'], [2.5, '#ffe9b0']]) { q.strokeStyle = c; q.lineWidth = a; q.beginPath(); q.moveTo(x + 20, 70); q.lineTo(x + 180, 70); q.lineTo(x + 214, 104); q.lineTo(x + 492, 104); q.stroke(); } wrench(q, x + 88, 178, 46, '#c9d1dc'); q.textBaseline = 'middle'; q.font = 'italic 900 78px Saira, Arial'; q.fillStyle = '#d9dfe8'; q.fillText('PETRA', x + 154, 166, 200); q.fillStyle = '#ffd23e'; q.fillText('TUNING', x + 154, 226, 230); q.restore();
        q.fillStyle = '#8f1d18'; q.fillRect(x + 392, 262, 92, 122); q.fillStyle = '#d5d8dc'; for (let k = 0; k < 5; k++) q.fillRect(x + 398, 276 + k * 21, 80, 3); q.fillStyle = '#16181c'; for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) { q.fillRect(x + 20 + j * 46, 290 + k * 23, 42, 19); } } });
    wall.wrapS = THREE.RepeatWrapping; wall.repeat.x = -1; const cy = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 11.5, 6, 48, 1, true), new THREE.MeshBasicMaterial({ map: wall, side: THREE.BackSide })); cy.position.y = 3; room.add(cy);
    const roof = new THREE.Mesh(new THREE.CircleGeometry(11.6, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ map: pic(1024, 1024, (q, w) => { q.fillStyle = '#0b0d11'; q.fillRect(0, 0, w, w); q.lineCap = 'round'; for (const [lw, c] of [[22, '#dfeaff14'], [11, '#dfeaff40'], [6, '#ffffff']]) { q.lineWidth = lw; q.strokeStyle = c; q.beginPath(); for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const x = 512 + i * 105, y = 512 + (j + (i & 1) / 2) * 121; if (Math.hypot(x - 512, y - 512) > 400) continue; for (let k = 0; k <= 6; k++) { const a = k / 6 * 6.28319; k ? q.lineTo(x + Math.cos(a) * 70, y + Math.sin(a) * 70) : q.moveTo(x + 70, y); } } q.stroke(); } }) })); roof.position.y = 5.6; room.add(roof);
    floor = new THREE.Mesh(new THREE.CircleGeometry(11.5, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0c0e12, roughness: .55, metalness: 0, envMapIntensity: .28, transparent: true, opacity: W.phone ? 1 : .86 })); floor.renderOrder = -5;
    ring = new THREE.Mesh(new THREE.RingGeometry(2.95, 3, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc21e, transparent: true, opacity: .9 })); ring.position.y = .006; ring.renderOrder = -4;
    shade = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 5.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: pic(128, 256, (q, w, h) => { q.filter = 'blur(12px)'; q.fillStyle = 'rgba(0,0,0,.85)'; q.fillRect(26, 28, w - 52, h - 56); }) })); shade.position.y = .012; shade.renderOrder = -3; S.add(room, floor, ring, shade);
  }

  // ---------- opening and leaving
  M.open = (c, p) => {
    if (!S) build(); M.on = true; car = c; pit = p; t = { ...tuneOf(c.kind) }; cat = pre = from = null; tab = 0; sure = 0; clock = idle = 0; Object.assign(turn, { a: 0, h: 0, d: 1 }); G.openPanel('tuneP'); document.body.classList.add('shop'); exp0 = R.toneMappingExposure; G.scene.remove(c.g); S.add(c.g); c.model.driver.group.visible = false; enter(); aim('rest', true); $('tuneN').textContent = p.name; page(); figs(); G.sound(); $('tuneL').querySelector('button')?.focus({ focusVisible: false });
  };
  M.early = c => { if (!S) build(); return G.fitOut(S, [S, c.g], true); };
  const enter = () => { const w = wait = G.fitOut(S, [S]).then(() => { if (wait === w) wait = null; }); setTimeout(() => { if (wait === w) say('Your car is on its way in'); }, 400); };   // usually everything is there and the car stands on the turntable in the first picture
  M.leave = () => { if (!M.on) return; M.on = false; keep(); document.body.classList.remove('shop'); ptr.clear(); R.toneMappingExposure = exp0; S.remove(car.g); G.scene.add(car.g); car.g.visible = true; wait = null; M.wear(car); car.g.position.set(car.s.x, car.s.y, car.s.z); G.done(car, pit); car = null; };
  M.back = () => { if (!cat) return false; pick(null); return true; };
  const keep = () => { save.tune[car.kind] = t; G.store(); };
  function aim(k, now) { const [a, h, d, y, z] = VIEW[k] || VIEW.rest, big = { prado: 1.16, hilux: 1.24 }[car.kind] || 1; V.to = [a, h * (big > 1 ? 1.15 : 1), d * big, y * big, z]; Object.assign(turn, { a: 0, h: 0, d: 1 }); idle = 0; if (now) [V.a, V.h, V.d, V.y, V.z] = V.to; }

  // ---------- buying. A part that you take off gives all its money back, so trying things out never costs anything
  function fit(id, i) {
    if (t[id] === i) return; const d = price(id, i) - price(id, t[id]); if (d > save.cash) { G.beep(150, .12); say(`You need ${euro(d - save.cash)} more. Challenges and deliveries pay`); return; } save.cash -= d; t[id] = i; pre = null; kick = 1; keep(); show(car, t); figs(); page(true); pop($('tuneL').querySelector((id === cat ? '.opt[aria-pressed=true],' : '') + '.dots [aria-pressed=true]')); G.beep(d ? 740 : 560, .06); if (d) G.fitted(id); say(d > 0 ? `Fitted for ${euro(d)}` : d < 0 ? `${euro(-d)} back in your pocket` : '');
  }
  const say = s => { const e = $('tuneS'); e.textContent = s; clearTimeout(say.t); say.t = setTimeout(() => e.textContent = '', 2600); };
  const peek = (id, i) => { const n = id && t[id] !== i ? { ...t, [id]: i } : null; if (!n && !pre) return; pre = n; if (!M.on) return; if (LOOKS.some(q => q.id === id) || !n || ['sus', 'exh'].includes(id)) show(car, n || t); figs(); };

  // ---------- the panel
  function pick(k) { cat = k; pre = null; show(car, t); aim(k || (tab === 1 ? 'set' : 'rest')); page(); figs(); { const L = $('tuneL'); (L.querySelector('.opt[aria-pressed=true]') || L.querySelector('button,input'))?.focus({ focusVisible: false, preventScroll: true }); L.scrollTop = 0; } }
  function dots(q, cols) { const b = el('div', 'dots'); b.setAttribute('role', 'group'); b.setAttribute('aria-label', q.name); q.items.forEach(([n, cost], i) => { const o = el('button', cols[i] ? '' : 'none', cols[i] ? undefined : n); if (cols[i]) o.style.setProperty('--c', cols[i]); o.title = cost ? `${n}, ${euro(cost)}` : n; o.setAttribute('aria-label', o.title); o.setAttribute('aria-pressed', t[q.id] === i); over(o, q.id, i); o.onclick = () => fit(q.id, i); b.append(o); }); return b; }
  const over = (o, id, i) => { o.onpointerenter = e => { if (e.pointerType === 'mouse') peek(id, i); }; o.onpointerleave = e => { if (e.pointerType === 'mouse') peek(); }; };
  function page(stay) {
    const L = $('tuneL'), top = stay ? L.scrollTop : 0, at = stay && L.contains(document.activeElement) ? [...L.querySelectorAll('button')].indexOf(document.activeElement) : -1; L.textContent = ''; roll($('tuneC'), save.cash, euro); $('tuneK').textContent = RIDES[car.kind].name; [...$('tuneT').children].forEach((b, i) => b.setAttribute('aria-pressed', i === tab));
    const all = TABS[tab][2], q = all.find(o => o.id === cat);
    if (cat) { const h = el('button', 'back', `‹ ${cat === 'col' ? 'Paint' : q.name}`); h.setAttribute('aria-label', 'Back'); h.onclick = () => pick(null); L.append(h); }
    if (cat === 'col') { const b = el('div'); tints(b, car.kind, i => { G.setColour(i); if (i !== 'mix') { page(true); pop(L.querySelector('.tints [aria-pressed=true]')); G.beep(560, .06); } }); L.append(b, el('p', '', 'Colours are free. Custom mixes your own.')); }
    else if (cat && cat === 'ne') L.append(dots(q, NEONC), el('p', '', 'A strip of light under the car. It shows best at night.'));
    else if (cat) {
      q.items.forEach(([n, cost, about], i) => { const b = el('button', 'opt'), d = cost - price(cat, t[cat]), on = t[cat] === i; b.setAttribute('aria-pressed', on); b.append(el('b', '', n), el('i', d > save.cash ? 'dear' : '', on ? 'Fitted' : cost ? euro(cost) : 'Free')); if (about) b.append(el('span', '', about)); if (q.items[i][3] > found(save)) { b.disabled = true; b.lastChild.textContent = `Find ${q.items[i][3]} hidden cats`; } else { over(b, cat, i); b.onclick = () => fit(cat, i); } L.append(b); });
      const sub = Object.keys(IN).find(k => IN[k] === cat); if (sub && t[cat] && !(cat === 'vy' && t.vy === 8)) { const s = LOOKS.find(o => o.id === sub); L.insertBefore(dots(s, sub === 'wc' ? WHEELC : VINYLC), L.children[1]); }
    } else if (tab === 1) {
      for (const o of SLIDES) { const b = el('label', 'sld'), r = el('input'); r.type = 'range'; r.min = -5; r.max = 5; r.step = 1; r.value = t[o.id]; r.setAttribute('aria-label', o.name); const v = el('i', '', t[o.id] > 0 ? `+${t[o.id]}` : t[o.id]), e = el('div'); e.append(el('span', '', o.lo), el('span', '', o.hi)); b.append(el('b', '', o.name), v, r, e, el('p', '', o.about)); r.oninput = () => { t[o.id] = +r.value; v.textContent = t[o.id] > 0 ? `+${t[o.id]}` : t[o.id]; if (o.id === 'h') { kick = .5; show(car, t); } keep(); figs(); }; L.append(b); }
      const z = el('button', 'wide', 'Back to the middle'); z.onclick = () => { for (const o of SLIDES) t[o.id] = 0; keep(); show(car, t); figs(); page(true); }; L.append(z);
    } else {
      if (tab === 2) { const b = el('button', 'cat'); b.append(el('b', '', 'Paint'), el('span', '', G.paintName(car.kind))); b.onclick = () => pick('col'); L.append(b); }
      for (const o of all) { if (IN[o.id]) continue; const b = el('button', 'cat'), n = o.items.length - 1; b.append(el('b', '', o.name), el('span', t[o.id] ? 'on' : '', o.items[t[o.id]][0])); if (tab === 0 && o.id !== 'tyr' && o.id !== 'sus') { const p = el('u'); for (let i = 1; i <= n; i++) p.append(el('s', i <= t[o.id] ? 'on' : '')); b.append(p); } b.onclick = () => pick(o.id); L.append(b); }
      const w = worth(t); if (w) { const z = el('button', 'wide', sure ? 'Tap again to take everything off' : `Take everything off, ${euro(w)} back`); z.onclick = () => { if (!sure) { sure = 1; return page(true); } save.cash += w; t = { ...stock(), h: t.h, k: t.k, b: t.b, g: t.g }; kick = 1; sure = 0; keep(); show(car, t); figs(); page(); G.beep(420, .1); }; L.append(z); }
    }
    if (!stay && from) slide(L, 26 * Math.sign(tab - from[0] || !!cat - from[1])); from = [tab, !!cat];
    L.scrollTop = top; if (at >= 0) L.querySelectorAll('button')[at]?.focus({ focusVisible: false, preventScroll: true });
  }
  // the figures come from a test drive with the real physics, which takes a moment on a phone: so after the click has been drawn
  function figs() { clearTimeout(figs.t); figs.t = setTimeout(() => {
    if (!M.on) return; const a = figures(car.kind, t), b = pre ? figures(car.kind, pre) : a, F = $('tuneF'), N = [['Power', o => `${o.hp} hp`, 'hp', 1], ['0 to 100', o => `${o.t100.toFixed(1)} s`, 't100', -1], ['Top speed', o => `${o.top} km/h`, 'top', 1], ['Weight', o => `${o.kg.toLocaleString('en-GB')} kg`, 'kg', -1], ['100 to 0', o => `${Math.round(o.stop)} m`, 'stop', -1], ['Grip in bends', o => `${o.g.toFixed(2)} g`, 'g', 1]];
    if (!rows) { const B = el('div', 'bars'), D = el('dl'); rows = [BARS.map(n => { const r = el('div'), x = el('div'), m = el('i'), e = el('i'); x.append(m, e); r.append(el('span', '', n), x); B.append(r); return [m, e]; }), N.map(([n]) => { const c = el('div'), v = el('dd'); c.append(el('dt', '', n), v); D.append(c); return v; })]; F.append(B, D); }   // made once, so that the bars can glide
    rows[0].forEach(([m, e], i) => { const d = b.bars[i] - a.bars[i]; m.style.width = Math.min(a.bars[i], b.bars[i]) * 100 + '%'; e.style.width = Math.abs(d) * 100 + '%'; if (d) e.className = d > 0 ? 'up' : 'dn'; }); N.forEach(([, f, k, s], i) => { const d = (b[k] - a[k]) * s; rows[1][i].className = Math.abs(d) < (k === 'g' ? .006 : k === 't100' ? .05 : .5) ? '' : d > 0 ? 'up' : 'dn'; rows[1][i].textContent = f(b); });
  }, 30); }

  // ---------- turning the car with a finger or the mouse
  const P = $('tuneV'); P.addEventListener('pointerdown', e => { ptr.set(e.pointerId, [e.clientX, e.clientY]); try { P.setPointerCapture(e.pointerId); } catch { } pinch = 0; }); for (const k of ['pointerup', 'pointercancel']) P.addEventListener(k, e => { ptr.delete(e.pointerId); pinch = 0; });
  P.addEventListener('pointermove', e => { const o = ptr.get(e.pointerId); if (!o) return; idle = 0; if (ptr.size === 1) { turn.a -= (e.clientX - o[0]) * .008; turn.h = clamp(turn.h + (e.clientY - o[1]) * .004, -.5, 1); } ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) turn.d = clamp(turn.d * pinch / d, .6, 1.4); pinch = d; } });
  P.addEventListener('wheel', e => { turn.d = clamp(turn.d * Math.exp(e.deltaY * .001), .6, 1.4); idle = 0; }, { passive: true });
  TABS.forEach(([, n], i) => { const b = el('button', '', n); b.onclick = () => { tab = i; sure = 0; pick(null); }; $('tuneT').append(b); });
  $('tuneP').addEventListener('keydown', e => { const f = document.activeElement; if (f?.matches('input') || !/^Arrow(Up|Down|Left|Right)$/.test(e.key)) return; e.preventDefault(); if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { if (cat) { if (e.key === 'ArrowLeft') M.back(); return; } tab = (tab + (e.key === 'ArrowRight' ? 1 : 2)) % 3; return pick(null); } step(e.key === 'ArrowDown' ? 1 : -1); });
  $('tuneP').addEventListener('focusin', e => { const b = e.target; if (cat && b.matches?.(':focus-visible') && b.classList.contains('opt')) peek(cat, [...$('tuneL').querySelectorAll('.opt')].indexOf(b)); });
  function step(d) { const B = [...$('tuneL').querySelectorAll('button,input')], i = B.indexOf(document.activeElement), b = B[(i + d + B.length) % B.length]; b?.focus(); b?.scrollIntoView({ block: 'nearest' }); }
  const was = []; function gamepad() { const g = [...(navigator.getGamepads?.() || [])].find(q => q && q.connected); if (!g) return; const hit = (i, f) => { const p = !!g.buttons[i]?.pressed; if (p && was[i] === false) f(); was[i] = p; }; hit(12, () => step(-1)); hit(13, () => step(1)); hit(0, () => document.activeElement?.click?.()); hit(1, () => { if (!M.back()) G.closeP(); }); const side = d => { const f = document.activeElement; if (f?.matches('input')) { f.value = +f.value + d; f.oninput(); } else { tab = (tab + d + 3) % 3; pick(null); } }; hit(14, () => side(-1)); hit(15, () => side(1)); const x = g.axes[2] || 0, y = g.axes[3] || 0; if (Math.abs(x) > .15) { turn.a -= x * .04; idle = 0; } if (Math.abs(y) > .15) turn.h = clamp(turn.h + y * .02, -.5, 1); }

  // ---------- one picture
  const fake = {};
  M.render = dt => {
    gamepad(); clock += dt; idle += dt; kick = Math.max(0, kick - dt * 1.6); const w = innerWidth, h = innerHeight, m = car.model, k = 1 - Math.exp(-dt * 5), to = V.to; V.a += (to[0] - V.a) * k; V.h += (to[1] - V.h) * k; V.d += (to[2] - V.d) * k; V.y += (to[3] - V.y) * k; V.z += (to[4] - V.z) * k;
    // the car, held still. Its wheels turn to the camera when the camera looks at them
    m.pose(Object.assign(fake, newState(car.kind, 0, 0, 0), { steer: (['wh', 'brk', 'tyr'].includes(cat) ? -.4 : 0), rpm: 900 }), { wheel: 0, brake: false, hand: 0, lights: true, gear: 1, inside: false }); m.driver.group.visible = false; car.g.visible = floor.visible = shade.visible = !wait; car.g.position.set(0, .02, 0); car.g.rotation.set(0, 0, 0); m.body.rotation.set(Math.sin(kick * 14) * kick * .011, 0, Math.sin(kick * 11) * kick * .009);
    if (idle > 5 && !cat && !G.calm) turn.a += dt * .16; const a = V.a + turn.a, hh = clamp(V.h + turn.h, .06, 1.25), box = $('tuneA').getBoundingClientRect(), tall = w < h, fw = tall ? w : w - box.right, fh = tall ? box.top : h, asp = fw / fh, d = V.d * turn.d * clamp(1.75 / asp, 1, 2.1);
    cam.aspect = w / h; cam.fov = 34 * (tall ? Math.min(1.9, h / fh) : 1); const cx = tall ? w / 2 : box.right + fw / 2, cy = tall ? fh * .54 : h * .46; cam.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h); cam.position.set(Math.sin(a) * Math.cos(hh) * d, .25 + Math.sin(hh) * d + V.y * .4, V.z + Math.cos(a) * Math.cos(hh) * d); const rr = Math.hypot(cam.position.x, cam.position.z); if (rr > 11) { cam.position.x *= 11 / rr; cam.position.z *= 11 / rr; } cam.position.y = Math.min(5.3, cam.position.y); cam.lookAt(0, V.y, V.z); cam.updateProjectionMatrix();
    R.toneMappingExposure = 1; glowU.k.value = 1; const sh = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; if (!W.phone) stage.begin(R);
    // the floor is polished: first the car upside down, then the half-clear floor over it
    if (!W.phone && W.quality >= 1 && !wait) { for (const o of [room, floor, ring, shade]) o.visible = false; car.g.scale.y = -1; car.g.position.y = -.02; R.render(S, cam); car.g.scale.y = 1; car.g.position.y = .02; for (const o of [room, floor, ring, shade]) o.visible = true; R.autoClear = false; R.clearDepth(); R.render(S, cam); R.autoClear = true; } else R.render(S, cam); if (!W.phone) stage.end(R); R.shadowMap.autoUpdate = sh;
  };
  Object.defineProperty(M, 'state', { get: () => ({ t, tab, cat, pit, car }) }); M.pick = pick; M.fit = fit; M.tab = i => { tab = i; pick(null); }; M.peek = peek; return M;
}
