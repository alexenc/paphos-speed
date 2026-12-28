// The wardrobe: your character on a small round stage, and every choice for body, face, hair and clothes. A scene of its own, like the garage.
// makeWardrobe(G) gives: on, open(), leave(), render(dt). The choices themselves are in avatar.js.
import * as THREE from 'three';
import { W } from './world.js';
import { CHOICES, FACE, avatar, wear, bin, pack, unpack, clean, standard, lucky, setLook, myLook } from './avatar.js';
import { act, rest } from './emote.js';
import { mix as mixer } from './mixer.js';
import { stage } from './post.js';
import { pop, slide } from './motion.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), $ = i => document.getElementById(i), by = Object.fromEntries(CHOICES.map(c => [c.id, c]));
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; if (tag === 'button') e.type = 'button'; return e; };
const TABS = [['Body', ['sex', 'fit', 'age', 'skin']], ['Face', ['eye', 'lip', 'face']], ['Hair', ['hair', 'hc', 'beard']], ['Clothes', ['top', 'tc', 'two', 'low', 'lc', 'shoe', 'sc']], ['Extras', ['hat', 'hac', 'gl', 'gc', 'watch', 'neck', 'ear', 'bag', 'bc']]];
// where the camera goes: angle round the body (0 is in front), height, distance, what it looks at
const FULL = [.42, .1, 4.5, .9], TOP = [.5, .06, 1.5, 1.6], FEET = [.75, .28, 2.2, .3], VIEW = { face: TOP, eye: [.28, .04, 1.2, 1.61], lip: [.28, .02, 1.2, 1.59], beard: [.45, .02, 1.35, 1.57], hair: TOP, hc: TOP, hat: TOP, hac: TOP, gl: TOP, gc: TOP, ear: [.95, .04, 1.2, 1.59], neck: [.25, .06, 1.7, 1.45], shoe: FEET, sc: FEET, low: [.55, .08, 3.4, .6], lc: [.55, .08, 3.4, .6], watch: [-1.1, .12, 1.9, .95], bag: [2.35, .16, 3.4, 1.12], bc: [2.35, .16, 3.4, 1.12], top: [.42, .1, 2.9, 1.2], tc: [.42, .1, 2.9, 1.2], two: [.42, .1, 2.9, 1.2] }, HOME = [FULL, TOP, TOP, FULL, FULL];

export function makeWardrobe(G) {
  const R = G.renderer, M = { on: false }; let S = null, cam, floor, due = null, doll = null, l = standard(), tab = 0, fresh = false, wait = 0, clock = 0, hello = 0, lamp = 1, pinch = 0; const V = [...FULL], turn = { a: 0, h: 0, d: 1 }, ptr = new Map(); let to = FULL;
  const pic = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d', { willReadFrequently: true }), w, h); const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; return x; };
  function build() {
    S = new THREE.Scene(); cam = new THREE.PerspectiveCamera(30, 1, .1, 60);
    const E = new THREE.Scene(), box = (w, h, x, y, z, k, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); E.add(m); }; E.background = new THREE.Color('#8f9aa8'); box(9, 6, 6, 5, -9, 3.2, '#fff1dc'); box(5, 8, -9, 3, -2, 1.7, '#cfe2ff'); box(30, 8, 0, -7, 0, .5, '#c9a077'); const pm = new THREE.PMREMGenerator(R); S.environment = pm.fromScene(E, .04).texture; pm.dispose(); E.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
    const key = new THREE.DirectionalLight('#fff0dc', 2.5), rim = new THREE.DirectionalLight('#ffc98a', 1.5), fill = new THREE.DirectionalLight('#a9c8ff', .55); key.position.set(2.6, 4.2, -4); rim.position.set(-2.6, 3, 4); fill.position.set(-4, 1.5, -2.5); S.add(key, rim, fill, new THREE.HemisphereLight('#dbe8ff', '#b08d68', .75));
    // an evening by the sea behind the stage: sky, sun, water, the castle and the breakwater as dark shapes
    const back = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 15, 48, 1, true), new THREE.MeshBasicMaterial({ side: THREE.BackSide, map: pic(W.phone ? 1024 : 2048, 512, (q, w, h) => {
      const g = q.createLinearGradient(0, 0, 0, h * .62), z = h * .62; for (const [t, c] of [[0, '#1b3a63'], [.45, '#4f7397'], [.75, '#c79a86'], [.95, '#f0b679'], [1, '#f6c78d']]) g.addColorStop(t, c); q.fillStyle = g; q.fillRect(0, 0, w, z); const s = q.createLinearGradient(0, z, 0, h); s.addColorStop(0, '#c08e74'); s.addColorStop(.12, '#5d7488'); s.addColorStop(1, '#16324f'); q.fillStyle = s; q.fillRect(0, z, w, h - z);
      for (let i = 0; i < 700; i++) { const d = (i / 700) ** 2, y = z + 2 + d * (h - z); q.fillStyle = `rgba(255,214,160,${.2 * (1 - d) ** 2})`; q.fillRect((i * 733.7) % w, y, 8 + d * 40, 1); }
      for (const o of [0, w / 2]) { q.fillStyle = '#2a3548'; q.fillRect(o + w * .2, z - 5, w * .17, 8); q.fillRect(o + w * .235, z - 34, w * .034, 32); q.fillRect(o + w * .231, z - 37, w * .042, 5); q.fillRect(o + w * .262, z - 45, w * .011, 12); q.fillStyle = '#ffd99a'; q.fillRect(o + w * .249, z - 20, 5, 9); }
    }) })); back.position.y = 3.1; back.rotation.y = -.3; S.background = new THREE.Color('#0d2a47'); S.add(back);
    floor = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.56, .12, 64), new THREE.MeshStandardMaterial({ color: '#d9c7a6', roughness: .75, envMapIntensity: .5 })); floor.position.y = -.06; const edge = new THREE.Mesh(new THREE.TorusGeometry(1.5, .012, 8, 72).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd23e' })); edge.position.y = .002;
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: pic(128, 128, (q, w) => { const g = q.createRadialGradient(64, 64, 6, 64, 64, 62); g.addColorStop(0, 'rgba(20,12,6,.75)'); g.addColorStop(.45, 'rgba(20,12,6,.34)'); g.addColorStop(1, 'rgba(20,12,6,0)'); q.fillStyle = g; q.fillRect(0, 0, w, w); }) })); shade.position.y = .004; S.add(floor, edge, shade);
  }

  M.open = () => {
    if (M.on) return; if (!S) build(); G.openPanel('heroP'); M.on = true; document.body.classList.add('shop', 'wardrobe'); l = unpack(myLook()); doll = avatar(myLook()); S.add(doll); const d = due = G.fitOut(S, [S]).then(() => { if (due === d) due = null; }); fresh = false; wait = 0; clock = 0; hello = G.calm ? -9 : .5; lamp = R.toneMappingExposure; Object.assign(turn, { a: 0, h: 0, d: 1 }); to = HOME[tab]; V.splice(0, 4, ...to); page(); $('heroT').children[tab].focus({ focusVisible: false });
  };
  M.early = async () => { if (!S) build(); const d = avatar(myLook()); await G.fitOut(S, [S, d], true); bin(d); d.traverse(o => o.skeleton?.dispose()); };
  M.leave = () => { if (!M.on) return; M.on = false; keep(); document.body.classList.remove('shop', 'wardrobe'); ptr.clear(); R.toneMappingExposure = lamp; S.remove(doll); bin(doll); doll.traverse(o => o.skeleton?.dispose()); doll = null; };
  const keep = () => { wait = 0; const c = pack(l); if (c === myLook()) return; setLook(c); G.save.hero = c; G.store(); };
  // the figure on the stage changes at the next picture; the game, the save and the friends follow a moment later
  const put = (id, v, quiet) => { l = clean({ ...l, [id]: v }); fresh = true; wait = .5; if (!quiet) { look(id); page(true); pop($('heroL').querySelector(`[data-id=${id}] [aria-pressed=true]`)); G.beep(560, .05); } };
  const still = () => { if (hello > -5) { hello = -9; rest(doll); } };          // no waving arm in front of the face
  const look = id => { still(); const v = VIEW[id] || HOME[tab]; if (v !== to) { to = v; Object.assign(turn, { a: 0, h: 0, d: 1 }); } };

  function dots(c) {
    const b = el('div', 'dots'), v = l[c.id], own = typeof v === 'string'; c.items.forEach(([n, x], i) => { const o = el('button'); o.style.setProperty('--c', x); o.title = n; o.setAttribute('aria-label', n); o.setAttribute('aria-pressed', v === i); o.onclick = () => put(c.id, i); b.append(o); });
    const m = el('button', 'mix', 'Custom'); m.setAttribute('aria-pressed', own); if (own) m.style.setProperty('--c', v); m.onclick = () => { look(c.id); mixer(own ? v : c.items[v][1], x => { put(c.id, x ?? v); }, x => put(c.id, x, true)); }; b.append(m); return b;
  }
  function chips(c) { const b = el('div', 'chips'); c.items.forEach((n, i) => { if (c.id === 'top' && l.sex && n === 'No shirt') return; const o = el('button', '', n); o.setAttribute('aria-pressed', l[c.id] === i); o.onclick = () => put(c.id, i); b.append(o); }); return b; }
  function sliders() {
    const F = document.createDocumentFragment(); FACE.forEach(([n, a, b], i) => { const o = el('label', 'sld'), r = el('input'), e = el('div'); r.type = 'range'; r.min = 0; r.max = 8; r.step = 1; r.value = l.face[i]; r.setAttribute('aria-label', n); e.append(el('span', '', a), el('span', '', b)); o.append(el('b', '', n), r, e); r.oninput = () => { look('face'); put('face', l.face.slice(0, i) + r.value + l.face.slice(i + 1), true); }; F.append(o); }); return F;
  }
  function page(stay) {
    const L = $('heroL'), top = stay ? L.scrollTop : 0, f = document.activeElement, at = stay && L.contains(f) ? [f.closest('section')?.dataset.id, [...f.parentElement.children].indexOf(f)] : null; L.textContent = ''; [...$('heroT').children].forEach((b, i) => b.setAttribute('aria-pressed', i === tab));
    for (const id of TABS[tab][1]) {
      const c = by[id]; if (c.when && !c.when(l)) continue; const s = el('section'), now = c.kind === 'colour' ? typeof l[id] === 'string' ? l[id].toUpperCase() : c.items[l[id]][0] : c.kind === 'list' ? c.items[l[id]] : ''; s.dataset.id = id; const h = el('h3', '', c.name); if (c.kind === 'colour') h.append(el('span', '', now)); s.append(h, c.kind === 'list' ? chips(c) : c.kind === 'colour' ? dots(c) : sliders()); for (const g of s.querySelectorAll('.dots,.chips')) { g.setAttribute('role', 'group'); g.setAttribute('aria-label', c.name); } L.append(s);
    }
    L.scrollTop = top; if (at?.[0]) L.querySelector(`[data-id=${at[0]}]`)?.lastChild.children?.[at[1]]?.focus({ focusVisible: false, preventScroll: true });
  }
  TABS.forEach(([n], i) => { const b = el('button', '', n); b.onclick = () => { const from = tab; tab = i; to = HOME[i]; if (M.on) still(); Object.assign(turn, { a: 0, h: 0, d: 1 }); page(); slide($('heroL'), 26 * Math.sign(i - from)); }; $('heroT').append(b); });
  const all = n => { l = clean(n); fresh = true; wait = .5; to = FULL; Object.assign(turn, { a: 0, h: 0, d: 1 }); page(true); G.beep(740, .06); };
  $('heroR').onclick = () => all(lucky()); $('heroS').onclick = () => all(standard());

  // ---------- turning the figure with a finger, the mouse or a gamepad
  const P = $('heroV'); P.addEventListener('pointerdown', e => { ptr.set(e.pointerId, [e.clientX, e.clientY]); try { P.setPointerCapture(e.pointerId); } catch { } pinch = 0; }); for (const k of ['pointerup', 'pointercancel']) P.addEventListener(k, e => { ptr.delete(e.pointerId); pinch = 0; });
  P.addEventListener('pointermove', e => { const o = ptr.get(e.pointerId); if (!o) return; if (ptr.size === 1) { turn.a += (e.clientX - o[0]) * -.009; turn.h = clamp(turn.h + (e.clientY - o[1]) * .004, -.3, .8); } ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) turn.d = clamp(turn.d * pinch / d, .5, 1.5); pinch = d; } });
  P.addEventListener('wheel', e => { turn.d = clamp(turn.d * Math.exp(e.deltaY * .001), .5, 1.5); }, { passive: true });
  const step = d => { const B = [...$('heroL').querySelectorAll('button,input')], b = B[(B.indexOf(document.activeElement) + d + B.length) % B.length]; b?.focus(); b?.scrollIntoView({ block: 'nearest' }); }, side = d => $('heroT').children[(tab + d + TABS.length) % TABS.length].click();
  $('heroP').addEventListener('keydown', e => { if (document.activeElement?.matches('input') || !/^Arrow/.test(e.key)) return; e.preventDefault(); e.key === 'ArrowLeft' ? side(-1) : e.key === 'ArrowRight' ? side(1) : step(e.key === 'ArrowDown' ? 1 : -1); });
  const was = []; function gamepad() { const g = [...(navigator.getGamepads?.() || [])].find(q => q && q.connected); if (!g) return; const hit = (i, f) => { const p = !!g.buttons[i]?.pressed; if (p && was[i] === false) f(); was[i] = p; }, slide = d => { const f = document.activeElement; if (f?.matches('input')) { f.value = +f.value + d; f.oninput(); } else side(d); }; hit(12, () => step(-1)); hit(13, () => step(1)); hit(14, () => slide(-1)); hit(15, () => slide(1)); hit(4, () => side(-1)); hit(5, () => side(1)); hit(0, () => document.activeElement?.click?.()); hit(1, () => G.closeP()); const x = g.axes[2] || 0; if (Math.abs(x) > .15) turn.a += x * .04; }

  // ---------- one picture
  M.render = dt => {
    gamepad(); if (!M.on) return; clock += dt; if (fresh) { fresh = false; wear(doll, pack(l)); } if (wait > 0 && (wait -= dt) <= 0) keep();
    doll.visible = floor.visible = !due; doll.userData.idle(clock, 0); if (hello > -5) { hello -= dt; if (hello < 0) act(doll, 0, -hello, null, null); }
    const w = innerWidth, h = innerHeight, k = 1 - Math.exp(-dt * 5); for (let i = 0; i < 4; i++) V[i] += (to[i] - V[i]) * k; const A = $('heroA').getBoundingClientRect(), tall = w < h, fw = tall ? w : w - A.right, fh = tall ? A.top : h, a = V[0] + turn.a, hh = clamp(V[1] + turn.h, -.12, 1), d = V[2] * turn.d * clamp(.62 / (fw / fh), 1, 2);
    cam.aspect = w / h; cam.fov = 2 * Math.atan(Math.tan(.262) * h / fh) * 57.296; const cx = tall ? w / 2 : A.right + fw / 2, cy = tall ? fh * .52 : h * .5; cam.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h); cam.position.set(Math.sin(a) * Math.cos(hh) * d, Math.max(.06, V[3] + Math.sin(hh) * d), -Math.cos(a) * Math.cos(hh) * d); cam.lookAt(0, V[3], 0); cam.updateProjectionMatrix();
    R.toneMappingExposure = 1; const sh = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; if (!W.phone) stage.begin(R); R.render(S, cam); if (!W.phone) stage.end(R); R.shadowMap.autoUpdate = sh;
  };
  Object.defineProperty(M, 'look', { get: () => ({ ...l }) }); M.put = put; M.tab = i => $('heroT').children[i].click(); return M;
}
