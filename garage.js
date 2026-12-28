// The cars you can choose. Each model is built the first time it is needed, so a phone only pays for the car in use.
import * as THREE from 'three';
import { makeSTI } from './impreza.js';
import { makeCayman } from './cayman.js';
import { makeS2000 } from './s2000.js';
import { makeMX5 } from './mx5.js';
import { makeColt } from './colt.js';
import { makePrado } from './prado.js';
import { makeNote } from './note.js';
import { makeEvo } from './evo.js';
import { makeGC8 } from './gc8.js';
import { makeGolfR } from './golfr.js';
import { makeHilux } from './hilux.js';
import { makeWagon } from './wagon.js';
import { makeDriver } from './driver.js';
import { isHex } from './mixer.js';
import { onLook } from './avatar.js';
import { fewer } from './lean.js';

export const RIDES = {
  sti: { make: makeSTI, name: 'Subaru Impreza WRX STI', short: '2002 WRX STI', year: 2002, facts: ['265 hp, 2.0 turbo flat four', 'Four-wheel drive, 1,470 kg'], accel: 5.5, top: 244, feel: 'Steady, and the gas pulls it through bends' },
  cayman: { make: makeCayman, name: 'Porsche Cayman 2.7', short: '2007 Cayman 2.7', year: 2007, facts: ['245 hp, 2.7 flat six', 'Rear-wheel drive, 1,300 kg'], accel: 6.1, top: 258, feel: 'Lift off the gas and it tucks into the bend' },
  s2000: { make: makeS2000, name: 'Honda S2000', short: 'Honda S2000', year: 2000, facts: ['240 hp, 2.0 four that revs to 9,000', 'Rear-wheel drive, 1,270 kg'], accel: 6.2, top: 240, feel: 'Quickest to turn, and the tail slides on the gas' },
  mx5: { make: makeMX5, name: 'Mazda MX-5', short: 'Mazda MX-5', year: 1990, facts: ['115 hp, 1.6 four', 'Rear-wheel drive, 955 kg, pop-up headlights'], accel: 8.7, top: 185, feel: 'Light and playful, leans into every bend' },
  colt: { make: makeColt, name: 'Mitsubishi Colt 1.3', short: 'Mitsubishi Colt', year: 2005, facts: ['95 hp, 1.3 four', 'Front-wheel drive, 970 kg'], accel: 11.1, top: 180, feel: 'Small and easy, pulls wide if you floor it' },
  prado: { make: makePrado, name: 'Toyota Land Cruiser Prado', short: 'Land Cruiser Prado', year: 2007, facts: ['173 hp, 3.0 turbo diesel', 'Four-wheel drive, 2,100 kg'], accel: 11.2, top: 175, feel: 'Heavy and rolls in bends, hardly slows off the road' },
  note: { make: makeNote, name: 'Nissan Note 1.2', short: 'Nissan Note', year: 2013, facts: ['80 hp, 1.2 three', 'Front-wheel drive, 1,040 kg'], accel: 13.7, top: 170, feel: 'Gentle and easy, the everyday car of Paphos' },
  evo: { make: makeEvo, name: 'Mitsubishi Lancer Evo VI TME', short: 'Lancer Evo VI', year: 2000, facts: ['450 hp, 2.0 turbo with anti-lag', 'Four-wheel drive, 1,360 kg'], accel: 3.8, top: 260, feel: 'Savage pull that stays when you lift, with bangs and flames' },
  gc8: { make: makeGC8, name: 'Subaru Impreza 22B Rally', short: 'Impreza 22B', year: 1998, facts: ['450 hp, 2.2 turbo flat four with anti-lag', 'Four-wheel drive, 1,270 kg'], accel: 3.7, top: 260, feel: 'Lighter and livelier than the Evo, turns in on the lift' },
  wagon: { make: makeWagon, name: 'Subaru Impreza WRX Wagon', short: 'WRX Wagon', year: 2002, facts: ['218 hp, 2.0 turbo flat four', 'Four-wheel drive, 1,505 kg'], accel: 6.2, top: 225, feel: 'The boxer beat with room for a dog. Softer than the STI, sure-footed on any road' },
  golfr: { make: makeGolfR, name: 'Volkswagen Golf R', short: 'Golf R', year: 2021, facts: ['320 hp, 2.0 turbo, 7-speed DSG', 'Four-wheel drive, 1,551 kg'], accel: 4.7, top: 250, feel: 'Quick and calm, shifts in a blink and grips everywhere' },
  hilux: { make: makeHilux, name: 'Toyota Hilux 3.0', short: 'Toyota Hilux', year: 2012, facts: ['171 hp, 3.0 turbo diesel', 'Four-wheel drive, 1,920 kg, friends can ride in the bed'], accel: 12.1, top: 170, feel: 'Tall and slow to turn, goes anywhere with friends in the back' },
};
// colours to choose from; the first eight are those of the friends' games, in the same order
export const COLOURS = [['Blue', '#1c4590'], ['Red', '#9e1219'], ['Yellow', '#d39a0c'], ['Green', '#0f5f38'], ['Orange', '#e06c00'], ['Purple', '#43207a'], ['White', '#d9dde0'], ['Black', '#0b0c0f'], ['Silver', '#b0b5b9'], ['Grey', '#4c5257'], ['Light blue', '#4f86ad'], ['Sand', '#a08c66']];
export const paintOf = v => isHex(v) ? v : COLOURS[v]?.[1];                // a colour is a place in the list, or a hex code of your own
export const preview = (kind, c) => built[kind]?.mats?.paint?.color.set(c);
export const paintHex = kind => paintOf(mine[kind]) || '#' + (ride(kind).mats.paint.userData.own ?? 0x1c4590).toString(16).padStart(6, '0');   // what this car wears now
export const paintName = kind => isHex(mine[kind]) ? `Custom ${mine[kind].toUpperCase()}` : COLOURS[mine[kind]]?.[0] || 'Original';
let mine = {};                                                            // chosen colour of each car, kept with the saved game
export const colours = o => { mine = o; };
export function repaint(kind) { const p = built[kind]?.mats?.paint; if (!p) return; p.userData.own ??= p.color.getHex(); const c = paintOf(mine[kind]); c ? p.color.set(c) : p.color.setHex(p.userData.own); }
const built = {}; onLook(l => { for (const k in built) built[k].driver?.wear(l); });
// a new, independent copy of a car with its driver (for other players); ride() gives the one that you drive
export function build(kind) {
  const m = RIDES[kind].make(), seen = new Set(), glass = []; m.group.traverse(o => {
    if (!o.material) return; const q = o.material; if (q.envMapIntensity === 1) q.envMapIntensity = 1.1;
    if (!seen.has(q) && q.isMeshStandardMaterial) { seen.add(q); q.defines.STICK = 1; if (q.clearcoat && q.metalness > .05 && !q.transparent && q.emissive.getHex() === 0) paint(q); }
    if (q.name === 'mirror') { o.geometry.computeBoundingBox(); glass.push(o); }
  });
  fewer(m); m.mirrors = glass; m.group.rotation.order = 'YXZ'; m.driver = makeDriver(m); return m;
}
// car paint: a coloured base with fine metal flakes under clear lacquer
function paint(q) {
  q.onBeforeCompile = s => { s.vertexShader = 'varying vec3 vFlk;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlk=position;');
    s.fragmentShader = 'varying vec3 vFlk;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 c=floor(vFlk*620.),h=fract(sin(vec3(dot(c,vec3(127.1,311.7,74.7)),dot(c,vec3(269.5,183.3,246.1)),dot(c,vec3(113.5,271.9,124.6))))*43758.5453)-.5; float k=1.-smoothstep(.0006,.0022,length(fwidth(vFlk))); normal=normalize(normal+h*.16*k*metalnessFactor); }`).replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      #ifdef USE_CLEARCOAT
      { float up=smoothstep(-.12,.05,inverseTransformDirection(reflect(-geometryViewDir,geometryClearcoatNormal),viewMatrix).y); clearcoatRadiance*=mix(.75,2.,up); radiance*=mix(.9,1.15,up); }   // the lacquer: sky and houses stand out above a dark road
      #endif`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec3 sc=mix(vec3(1.),dot(gSunC,vec3(.2126,.7152,.0722))/max(gSunC,vec3(1e-3)),.55*(1.-gAir.y)); sc=min(sc,vec3(3.)); reflectedLight.directDiffuse*=sc; reflectedLight.directSpecular*=mix(vec3(1.),sc,.7); }   // a low orange sun would turn grey paint to bronze: the eye corrects for that`); };
}
// takes a car that is no longer driven out of memory; it is built again when it is chosen again
export function forget(kind) { const m = built[kind]; if (!m) return; delete built[kind]; scrap(m); }
export function scrap(m) { m.driver?.drop(); m.driver?.group.removeFromParent(); m.group.traverse(o => { o.geometry?.dispose(); for (const q of [].concat(o.material || [])) for (const k in q) if (q[k]?.isTexture && q[k] !== q.envMap) q[k].dispose(); }); }
export const ride = kind => { if (!built[kind]) { built[kind] = build(kind); repaint(kind); } return built[kind]; };

// the picker: one card per car, used on the start screen and in the game
export function cards(box, current, choose, tint) {
  box.textContent = ''; for (const [k, r] of Object.entries(RIDES)) { const b = document.createElement('button'), add = (t, x, c) => { const e = document.createElement(t); e.textContent = x; if (c) e.className = c; b.append(e); }; b.type = 'button'; b.className = 'ride'; b.dataset.car = k; b.setAttribute('aria-pressed', k === current);
    add('b', r.name); add('span', `0 to 100 in ${r.accel} s, ${r.top} km/h`, 'num'); for (const f of [...r.facts, r.feel]) add('span', f, 'more'); b.onclick = () => choose(k); box.append(b); }
  tints(box.appendChild(document.createElement('div')), current, tint);
}
// the row of colours for one car, also in the Friends panel
export function tints(T, current, tint) {
  T.textContent = ''; T.className = 'tints'; T.setAttribute('role', 'group'); T.setAttribute('aria-label', 'Car colour'); const now = mine[current] ?? -1, dot = (n, c, i) => { const b = document.createElement('button'); b.type = 'button'; b.title = n; b.setAttribute('aria-label', n); b.setAttribute('aria-pressed', i === now); if (c) b.style.setProperty('--c', c); else { b.className = 'own'; b.textContent = n; } b.onclick = () => tint(i); T.append(b); };
  dot('Original', '', -1); COLOURS.forEach(([n, c], i) => dot(n, c, i)); const m = document.createElement('button'), own = isHex(now); m.type = 'button'; m.className = 'own mix'; m.textContent = 'Custom'; m.setAttribute('aria-pressed', own); if (own) m.style.setProperty('--c', now); m.onclick = () => tint('mix'); T.append(m);
}
