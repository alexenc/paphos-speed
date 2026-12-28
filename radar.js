// Speed traps: a painted line, a camera a little further on that flashes you, a lit board and a card with your speed, stars and your best.
import * as THREE from 'three';
import { W as MAP, groundH, hashWall, offRoad, hitWalls } from './world.js';
import { merge, at } from './cars.js';
import { still } from './lean.js';

// lanes: a spot under the camera, the direction of travel and the width of the road; run: metres from the painted line to the camera; stars: km/h for one, two and three
export const TRAPS = [
  { id: 'a6', name: 'A6 highway', where: 'On the A6 between Paphos and Konia, in both directions.', stars: [190, 245, 300], run: 30, gantry: true, warn: 170, lanes: [{ x: 3196.1, z: -1600.9, dx: .718, dz: .696, w: 9.6 }, { x: 3187.2, z: -1591.7, dx: -.718, dz: -.696, w: 9.6 }] },
  { id: 'stadium', name: 'Stadium hill', where: 'On Europis Avenue, 200 m below the stadium roundabout, in both directions.', stars: [140, 185, 235], run: 17, warn: 46, lanes: [{ x: 1940.2, z: -1, dx: -.086, dz: .996, w: 7 }, { x: 1929.6, z: -36.3, dx: .14, dz: -.99, w: 7 }] },
];
const MIN = 20, GREY = '#8f959a', DARK = '#2b2f36', YEL = '#ffc91f', box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const starsFor = (T, v) => T.stars.filter(s => v >= s).length;
export const where = T => { const L = T.lanes[0]; return [L.x - L.dx * T.run, L.z - L.dz * T.run]; };

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { g: c.getContext('2d', { willReadFrequently: true }), t }; };
// the lit board next to the camera
function board() {
  const { g, t } = canvas(512, 192), m = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.5), new THREE.MeshBasicMaterial({ map: t }));
  m.userData.show = (big, small, col = '#ffb52e') => { g.fillStyle = '#0b0d10'; g.fillRect(0, 0, 512, 192); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 124px "Saira Condensed", Arial Narrow, Arial'; g.fillText(big, 256, 74, 480); g.font = '700 40px "Saira Condensed", Arial Narrow, Arial'; g.fillText(small, 256, 162, 480); t.needsUpdate = true; };
  return m;
}
// where the warning sign stands: back along the road itself, bends included, then out on the left-hand verge until its whole width is clear of every road
function verge(L, d) {
  let x = L.lx, z = L.lz, ux = L.dx, uz = L.dz, w = L.w; const step = () => {
    let b = null; for (const e of MAP.edges) if (e.c < 2 && e.ow) for (let i = 1; i < e.p.length; i++) { const [ax, az] = e.p[i - 1], dx = e.p[i][0] - ax, dz = e.p[i][1] - az, l = Math.hypot(dx, dz) || 1, k = e.ow === 2 ? -1 : 1; if ((dx * ux + dz * uz) * k / l < .8) continue; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l / l)), X = ax + dx * t, Z = az + dz * t, q = Math.hypot(x - X, z - Z); if (!b || q < b.q) b = { q, X, Z, ux: dx / l * k, uz: dz / l * k, w: e.w }; }
    if (b && b.q < 4) { x = b.X; z = b.Z; ux = b.ux; uz = b.uz; w = b.w; }
  };
  step(); for (let s = 0; s < d; s += 4) { x -= ux * 4; z -= uz * 4; step(); }
  let o = w / 2 + 1.5, X, Z; do { X = x + uz * o; Z = z - ux * o; o += .25; } while (o < w / 2 + 6 && (offRoad(X, Z) < .8 || hitWalls(X, Z, .3)));
  return { x: X, z: Z, th: Math.atan2(-ux, -uz) };
}
function warning() {
  const { g, t } = canvas(256, 256); g.fillStyle = '#1c4f9a'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#fff'; g.lineWidth = 9; g.strokeRect(12, 12, 232, 232); g.fillStyle = '#fff'; g.fillRect(56, 62, 112, 74); g.beginPath(); g.moveTo(168, 88); g.lineTo(206, 66); g.lineTo(206, 132); g.lineTo(168, 110); g.fill(); g.fillStyle = '#1c4f9a'; g.beginPath(); g.arc(112, 99, 20, 0, 7); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '700 44px "Saira Condensed", Arial Narrow, Arial'; g.fillText('SPEED TRAP', 128, 204, 216);
  return new THREE.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .25 });
}
// the painted lines across the road, laid over its slope
function lines(L) {
  const P = [], I = [], put = (s0, s1, o0, o1) => { const n = P.length / 3; for (const [s, o] of [[s0, o0], [s1, o0], [s1, o1], [s0, o1]]) { const x = L.lx + L.dx * s - L.dz * o, z = L.lz + L.dz * s + L.dx * o; P.push(x, groundH(x, z) + .225, z); } I.push(n, n + 2, n + 1, n, n + 3, n + 2); }, h = L.w / 2 - .45, n = Math.round(h * 2 / .6), k = h * 2 / n;
  for (let i = 0; i < n; i++) for (const r of [0, 1]) if ((i + r) % 2) put(r * .6, r * .6 + .6, -h + i * k, -h + (i + 1) * k);     // a chequered band
  for (const s of [-9, -6, -3.5]) for (let i = 0; i < 4; i++) put(s, s + .35, -h + i * h / 2, -h + (i + 1) * h / 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: '#e8e6df', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -40 })); m.receiveShadow = true; return m;
}
function glowTex() { const { g, t } = canvas(128, 128), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, '#fff'); q.addColorStop(.18, 'rgba(255,255,255,.85)'); q.addColorStop(.45, 'rgba(225,238,255,.22)'); q.addColorStop(1, 'rgba(200,225,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return t; }

export function makeRadar({ scene, me, save, store, calm, snd }) {
  const best = save.traps ||= {}, sites = [], posts = [], metal = new THREE.MeshLambertMaterial({ vertexColors: true }), sign = warning(), glow = glowTex(), M4 = THREE.Matrix4;
  const el = (t, k, x) => { const e = document.createElement(t); if (k) e.className = k; if (x) e.textContent = x; return e; };
  const card = el('div'), top = el('small', '', ''), num = el('b'), unit = el('i', '', 'km/h'), row = el('p'), stars = [0, 1, 2].map(() => el('span', '', '★')), note = el('em'), white = el('div'); card.id = 'trap'; card.hidden = true; card.setAttribute('role', 'status'); { const d = el('div'); d.append(num, unit); row.append(...stars); card.append(top, d, row, note); } white.id = 'trapFlash'; white.hidden = true; document.getElementById('toast').before(card); document.getElementById('hud').before(white);

  for (const T of TRAPS) {
    const S = { T, x: T.lanes[0].x, z: T.lanes[0].z, g: new THREE.Group(), lanes: T.lanes }, parts = []; sites.push(S); scene.add(S.g);
    const post = (x, z, r) => { for (const [a, b] of [[[-r, -r], [r, -r]], [[r, -r], [r, r]], [[r, r], [-r, r]], [[-r, r], [-r, -r]]]) hashWall([x + a[0], z + a[1]], [x + b[0], z + b[1]]); };
    for (const L of T.lanes) {
      L.lx = L.x - L.dx * T.run; L.lz = L.z - L.dz * T.run; L.th = Math.atan2(-L.dx, -L.dz); const y = T.gantry ? Math.max(...T.lanes.map(q => groundH(q.x, q.z))) : groundH(L.x, L.z), F = new M4().makeRotationY(L.th).setPosition(L.x, y, L.z), add = (g, c, m) => parts.push([g, c, F.clone().multiply(m)]), W = (x, z) => [L.x + Math.cos(L.th) * x + Math.sin(L.th) * z, L.z - Math.sin(L.th) * x + Math.cos(L.th) * z];
      const H = T.gantry ? 6.6 : 5.1, foot = -(L.w / 2 + (T.gantry ? 1.75 : 1.15)), end = T.gantry ? 6.45 : 1.6, r = T.gantry ? .17 : .12;                       // each half of the highway's gantry reaches the middle, where the halves meet
      add(new THREE.CylinderGeometry(r, r * 1.15, H + 3, 10), GREY, at(foot, H / 2 - 1.5, 0)); add(box(.7, .3, .7), '#b9b5ab', at(foot, groundH(...W(foot, 0)) - y + .1, 0)); post(...W(foot, 0), .28); posts.push([...W(foot, 0), .35, `${T.id} mast`]);
      const len = end - foot, mid = (end + foot) / 2; for (const h of T.gantry ? [0, .9] : [0]) add(box(len, .16, .16), GREY, at(mid, H - h, 0));
      if (T.gantry) for (let i = 0, n = 8; i < n; i++) { const w = len / n; add(box(Math.hypot(w, .9), .07, .07), GREY, at(foot + w * (i + .5), H - .45, 0, 0, 0, Math.atan2(.9, w) * (i % 2 ? 1 : -1))); }
      const bx = T.gantry ? 0 : -1, by = H - (T.gantry ? .45 : .95), cx = T.gantry ? 2.75 : 1.35, cy = T.gantry ? H - .5 : H - .42, k = T.gantry ? 1 : .8;
      add(box(4.2 * k, 1.7 * k, .2), DARK, at(bx, by, .14)); add(box(.62, .8, .7), YEL, at(cx, cy, .25)); add(box(.7, .08, .86), DARK, at(cx, cy + .44, .3)); add(new THREE.CylinderGeometry(.19, .19, .12, 16), '#10141a', at(cx, cy + .13, .63, Math.PI / 2)); add(box(.44, .2, .06), '#eef4ff', at(cx, cy - .24, .62));
      L.led = board(); L.led.scale.setScalar(k); L.led.applyMatrix4(F.clone().multiply(at(bx, by, .26))); L.flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false })); L.flare.visible = false; L.flare.position.set(cx, cy - .1, .95).applyMatrix4(F); S.g.add(L.led, L.flare, lines(L));
      L.idle = () => best[T.id] ? L.led.userData.show(Math.round(best[T.id]), 'BEST km/h') : L.led.userData.show('---', 'SPEED TRAP'); L.idle(); L.hot = 0; L.fl = 9; L.side = 0; L.wait = 0;
      { const { x, z, th } = verge(L, T.warn), G = new M4().makeRotationY(th).setPosition(x, groundH(x, z), z), s = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), sign); parts.push([new THREE.CylinderGeometry(.05, .05, 3.6, 8), GREY, G.clone().multiply(at(0, 1.5, 0))], [box(1.34, 1.34, .05), GREY, G.clone().multiply(at(0, 2.7, .05))]); s.applyMatrix4(G.clone().multiply(at(0, 2.7, .09))); S.g.add(s); post(x, z, .12); posts.push([x, z, .67, `${T.id} sign`]); }
    }
    const m = new THREE.Mesh(merge(parts), metal); m.castShadow = m.receiveShadow = true; S.g.add(m); still(S.g);
  }

  let shown = 9, speed = 0, got = 0, tick = 0, car = null, px = 0, pz = 0;
  function trip(T, L, v) {
    const old = best[T.id] || 0, n = starsFor(T, v), rec = Math.round(v) > Math.round(old); if (rec) { best[T.id] = v; store(); } speed = v; got = n; shown = 0; tick = 0; L.hot = 7; L.fl = 0; R.last = { id: T.id, v, stars: n, rec };
    top.textContent = `Speed trap: ${T.name}`; stars.forEach(s => s.className = ''); num.textContent = calm ? Math.round(v) : 0; const next = T.stars[n]; note.textContent = rec && old ? `New best, ${Math.round(v) - Math.round(old)} km/h faster` : rec ? next ? `${next} km/h for ${['one star', 'two stars', 'three stars'][n]}` : 'Three stars at the first try' : `Your best is ${Math.round(old)} km/h`; note.className = rec && old ? 'rec' : ''; card.hidden = false; white.hidden = false; card.classList.toggle('hot', n === 3);
    L.led.userData.show(Math.round(v), 'km/h', n === 3 ? '#ff5a46' : n ? '#ffd23e' : '#8dff9a'); snd.shutter?.();
  }
  const pulse = t => t < 0 ? 0 : Math.exp(-t * 16), light = t => calm ? pulse(t) * .4 : Math.max(pulse(t), pulse(t - .13) * .8);     // two quick flashes, or one soft one with reduced motion
  const R = {
    last: null, posts, dots: () => sites.map(S => where(S.T)), rows: () => TRAPS.map(T => { const b = best[T.id], n = b ? starsFor(T, b) : 0; return [`Speed trap: ${T.name}`, T.where, `Stars at ${T.stars.join(', ')} km/h`, `Speed trap, ${T.name}`, ...where(T), { id: T.id, best: b ? `Your best ${Math.round(b)} km/h ${'★'.repeat(n)}${'☆'.repeat(3 - n)}` : 'Not caught yet' }]; }),
    update(dt) {
      const c = me(), s = c?.s; if (s) {
        const dx = s.x - px, dz = s.z - pz, moved = Math.hypot(dx, dz), same = c === car && moved < 12;                                  // a jump on the map is not driving
        for (const { T, lanes } of sites) for (const L of lanes) {
          if (L.wait > 0) L.wait -= dt; const a = (px - L.lx) * L.dx + (pz - L.lz) * L.dz, b = (s.x - L.lx) * L.dx + (s.z - L.lz) * L.dz; if (!same || a >= 0 || b < 0 || L.wait > 0) continue;
          const o = Math.abs((s.x - L.lx) * L.dz - (s.z - L.lz) * L.dx); if (o > L.w / 2 + 1.2 || s.speed * 3.6 < MIN) continue; L.wait = 3; trip(T, L, s.speed * 3.6);
        }
        px = s.x; pz = s.z;
      } car = c;
      for (const S of sites) { S.g.visible = Math.hypot(S.x - px, S.z - pz) < 1300; for (const L of S.lanes) { if (L.hot > 0 && (L.hot -= dt) <= 0) L.idle(); if (L.fl < 1) { L.fl += dt; const k = light(L.fl); L.flare.visible = k > .02; L.flare.material.opacity = k; L.flare.scale.setScalar(3 + k * 11); } } }
      if (shown > 5) return; shown += dt; const k = light(shown); white.style.opacity = (k * .72).toFixed(3); if (k < .01 && shown > .4) white.hidden = true;
      if (!calm) num.textContent = Math.round(speed * Math.min(1, .55 + shown * 1.1)); while (tick < got && shown > .5 + tick * .22) { stars[tick].className = 'on'; snd.beep([784, 988, 1319][tick], tick === 2 ? .4 : .16); tick++; } card.classList.toggle('out', shown > 4.4); if (shown > 5) card.hidden = true;
    },
  };
  return R;
}
