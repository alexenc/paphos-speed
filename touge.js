// The touge event: a page of its own at /touge, without the map of Paphos. A night road down the Troodos, one car with the same standard setup for everybody.
// Practice runs are free. An official run uses up one of the three tries of the day; the server counts them (server/stats/touge.js), and without one this browser does.
import * as THREE from 'three';
import { W, lay, road, near, pt, bend, land, floorH, inVillage, room, HW } from './tougeroad.js';
import { U as GU, Lamps, groundMap } from './gfx.js';
import { bake, MIST } from './tougemat.js';
import { ground, tar, forest, verge, edges, herd, Herd, MIRROR } from './tougeland.js';
import { Bag, materials, town, lamps, shops, lights } from './tougetown.js';
import { rain, weather, beams, patter, level, mixer, LAMP } from './tougerain.js';
import { crowd, people, honk, crowdStats, FLARES } from './tougecrowd.js';
import { spot, wreck, smoulder } from './tougewreck.js';
import { fog, drift as roll } from './tougefog.js';
import { Look, LOOKS } from './tougelook.js';
import { glass, wipe } from './tougeglass.js';
import { newState, step, surface, shiftGear } from './physics.js';
import { CARS } from './tougecar.js';
import { hardtop } from './tougetop.js';
import { loadLeaves, L as PLANTS } from './trees.js';
import { ride } from './garage.js';
import { Post } from './post.js';
import * as drift from './drift.js';
import * as snd from './sound.js';
import { feelCar, feelCam, shutter } from './feel.js';
const $ = i => document.getElementById(i), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TRACK = 'platres', TRIES = 3, H = 1 / 120;
const isTouch = matchMedia('(pointer:coarse)').matches, phone = isTouch && Math.min(screen.width, screen.height) < 820, calm = matchMedia('(prefers-reduced-motion:reduce)').matches; W.phone = phone;
export const fmt = t => { const k = Math.round(t * 1000); return `${Math.floor(k / 60000)}:${String(Math.floor(k / 1000) % 60).padStart(2, '0')}.${String(k % 1000).padStart(3, '0')}`; }, gap = d => `${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(2)}`;

// ---------- what this browser remembers. A key of its own: the saved game of Paphos is never touched
const KEY = 'paphos-touge', save = Object.assign({ q: 'auto', man: false, vol: .8, cam: 0, look: 'rally' }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })()), store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } };
const KIND = save.car in CARS ? save.car : 'sti', SPEC = CARS[KIND].spec, specNow = () => save.before ? { ...SPEC, haul: 0 } : SPEC, BEST = KIND === 'sti' ? 'best' : 'best_' + KIND, only = KIND !== 'sti';   // settled once, like the graphics: another car is another start. only: just for practice
const low = save.q === 'low', rich = !phone && !low;                      // settled once: other reflections or shadows would mean other shaders

// ---------- loading: the road comes out of the dark
let shown = 0; const pic = $('loadM');
function trace(p) {
  const w = pic.width = innerWidth * Math.min(2, devicePixelRatio), h = pic.height = innerHeight * Math.min(2, devicePixelRatio), x = pic.getContext('2d'); if (!road.len) return; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let s = road.start; s < road.finish; s += 10) { const q = pt(s); a = Math.min(a, q.x); b = Math.max(b, q.x); c = Math.min(c, q.z); d = Math.max(d, q.z); }
  const wide = w > h, k = Math.min(w * (wide ? .5 : .8) / (b - a), h * (wide ? .84 : .5) / (d - c)), ox = wide ? w * .70 - (a + b) / 2 * k : w * .5 - (a + b) / 2 * k, oz = wide ? h * .5 - (c + d) / 2 * k : h * .32 - (c + d) / 2 * k; x.lineJoin = x.lineCap = 'round';
  const line = (to, col, lw) => { x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); for (let s = road.start; s <= to; s += 2) { const q = pt(s); x.lineTo(q.x * k + ox, q.z * k + oz); } x.stroke(); }; line(road.finish, '#1c242c', h * .012);
  if (p > 0) { const to = lerp(road.start, road.finish, p); line(to, 'rgba(216,33,42,.22)', h * .034); line(to, '#e9ece9', h * .008); const q = pt(to); x.fillStyle = '#fff'; x.beginPath(); x.arc(q.x * k + ox, q.z * k + oz, h * .009, 0, 7); x.fill(); }
  const q = pt((road.village[0] + road.village[1]) / 2); if (lerp(road.start, road.finish, p) > road.village[0]) { x.fillStyle = '#e9ece9'; x.font = `600 ${h * .024}px Saira,sans-serif`; x.fillText('Platres', q.x * k + ox + h * .03, q.z * k + oz); }
}
const pipe = new MessageChannel(), wait = []; pipe.port1.onmessage = () => wait.shift()?.(); const breath = () => new Promise(r => { wait.push(r); pipe.port2.postMessage(0); }); let last = 0;
async function at(p, t) { if (t) $('loadT').textContent = t; p = Math.max(shown, p); if (t || performance.now() - last > 90) { shown = p; $('loadP').textContent = Math.floor(p * 100) + '%'; $('load').setAttribute('aria-valuenow', Math.floor(p * 100)); trace(p); await breath(); last = performance.now(); } }
const slowly = async (gen, a, b) => { for (const f of gen) await at(lerp(a, b, typeof f === 'number' ? f : .5)); };

// ---------- the picture
const canvas = $('view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: !rich, depth: !rich, alpha: false, powerPreference: 'high-performance' }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, .3, 900);
renderer.toneMapping = THREE.CustomToneMapping; const EX = 2.75; renderer.toneMappingExposure = EX; renderer.shadowMap.enabled = rich; renderer.shadowMap.type = THREE.PCFSoftShadowMap; scene.fog = new THREE.Fog(0, 1, 900); renderer.debug.checkShaderErrors = location.hostname === 'localhost'; renderer.info.autoReset = false;
const fogC = new THREE.Color(); GU.gAir.value.set(1, 1, 0, 0); GU.gLampR.value.w = 1.15; GU.gSun.value.set(.4, .6, .3).normalize(); GU.gSunC.value.set(.03, .04, .06);
// low clouds, a little lighter where the moon is behind them, and the same grey as the mist at the bottom
const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { gMist: MIST }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.9999999;}',
  fragmentShader: `uniform vec4 gMist;varying vec3 d;float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}float n(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec2 p=v.xz/(y+.22)*1.5;float c=n(p)*.5+n(p*2.1+5.)*.27+n(p*4.3+9.)*.15+n(p*8.9)*.08;float m=pow(max(dot(v,normalize(vec3(.4,.6,.3))),0.),5.);vec3 k=mix(vec3(.006,.009,.016),vec3(.030,.040,.058),smoothstep(.34,.78,c));k+=vec3(.06,.075,.095)*m*smoothstep(.3,.7,c);gl_FragColor=vec4(mix(gMist.rgb,k,smoothstep(.02,.34,v.y)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }` })); sky.frustumCulled = false; sky.renderOrder = 3; scene.add(sky);
const moon = new THREE.DirectionalLight(0x9fb4d6, .26); moon.position.set(40, 60, 30); const dusk = new THREE.HemisphereLight(0x64799a, 0x24211d, .52); scene.add(moon, moon.target, dusk);
// the headlights are one lamp with a picture in front of it: both beams, brighter below a soft edge
const beamPic = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d', { willReadFrequently: true }), d = x.createImageData(256, 256); for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const u = (i - 127.5) / 127.5, v = (127.5 - j) / 127.5; let e = 0; for (const k of [-.13, .13]) { const a = (u - k) / .46, b = (v + .10) / (v > -.10 ? .13 : .34); e += .60 * Math.exp(-a * a - b * b); const a2 = (u - k * .6) / .20, b2 = (v + .05) / .09; e += .34 * Math.exp(-a2 * a2 - b2 * b2); } e += .17 * Math.exp(-(u * u) / .6 - (v * v) / .30); const r = Math.hypot(u, v); e = Math.min(1, e) * clamp((1 - r) / .15, 0, 1) * 255; d.data.set([e, e * .96, e * .87, 255], (j * 256 + i) * 4); } x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); return t; })();
const head = new THREE.SpotLight(0xffffff, 0, 170, .78, .25, .95); head.map = beamPic; head.castShadow = rich; head.shadow.mapSize.set(1024, 1024); head.shadow.camera.near = .6; head.shadow.bias = -.002; head.shadow.normalBias = .03; scene.add(head, head.target);
const tail = new THREE.PointLight(0xff1408, 0, 9, 1.6); scene.add(tail); const warm = Array.from({ length: phone ? 1 : 3 }, () => { const l = new THREE.PointLight(0xffb060, 0, 24, 1.7); scene.add(l); return l; });

const film = rich ? new Look() : null; film?.set(save.look); const nextLook = () => { if (!film) return; const k = Object.keys(LOOKS); save.look = k[(k.indexOf(save.look) + 1) % k.length]; store(); film.set(save.look); look(); return LOOKS[save.look].name; };
let auto = 1, post = null, lampMap = null, rainy = [], cone = null, growing = [], tarM = null, car = null, model = null;
function resize() { renderer.setPixelRatio(Math.min(devicePixelRatio, low ? 1 : phone ? 1.4 : 1.5) * auto); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); if (road.len) drawWay(); }
addEventListener('resize', resize);
const pace = { t: 0, n: 0 }; function keepPace(ms) { if (ms > 300) return; pace.t += ms; if (++pace.n < 50) return; const m = pace.t / pace.n; pace.t = pace.n = 0; const was = auto; if (m > 20.5) auto = Math.max(.6, auto * .88); else if (m < 14 && auto < 1) auto = Math.min(1, auto * 1.06); if (auto !== was) resize(); }

// what the puddles mirror: the scene once more, at a small size, from below the road
const mirrored = rich && { rt: new THREE.WebGLRenderTarget(640, 360, { type: THREE.HalfFloatType }), cam: new THREE.PerspectiveCamera(), n: 0 }; if (mirrored) MIRROR.tM.value = mirrored.rt.texture;
function mirror() {
  if (!mirrored || mirrored.n++ % 2) return; const q = near(cam.position.x, cam.position.z), f = pt((q?.s ?? 0) + (cam.getWorldDirection(V()).dot(V(pt(q.s).tx, 0, pt(q.s).tz)) > 0 ? 9 : -9)), c = mirrored.cam, N = V(-f.tx * f.slope, 1, -f.tz * f.slope).normalize(), P0 = V(f.x, f.y, f.z);          // the mirror lies along the road, a few metres ahead
  MIRROR.mP.value.set(N.x, N.y, N.z, -N.dot(P0)); const flip = p => p.clone().addScaledVector(N, -2 * p.clone().sub(P0).dot(N)), pos = flip(cam.position), to = flip(cam.position.clone().add(cam.getWorldDirection(V()))), up = V(0, 1, 0).applyQuaternion(cam.quaternion), u2 = up.clone().addScaledVector(N, -2 * up.dot(N)).negate(); c.fov = cam.fov; c.aspect = cam.aspect; c.near = .3; c.far = 260; c.updateProjectionMatrix(); c.position.copy(pos); c.up.copy(u2); c.lookAt(to); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
  MIRROR.mM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
  const Pl = new THREE.Plane().setFromNormalAndCoplanarPoint(N, P0).applyMatrix4(c.matrixWorldInverse), k = new THREE.Vector4(Pl.normal.x, Pl.normal.y, Pl.normal.z, Pl.constant - .02), e = c.projectionMatrix.elements, w = new THREE.Vector4((Math.sign(k.x) + e[8]) / e[0], (Math.sign(k.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); k.multiplyScalar(2 / k.dot(w)); e[2] = k.x; e[6] = k.y; e[10] = k.z + 1; e[14] = k.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  const off = [tarM, ...rainy, ...growing].filter(o => o?.visible); for (const o of off) o.visible = false; const a = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(mirrored.rt); renderer.clear(); renderer.render(scene, c); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = a; for (const o of off) o.visible = true;
}

// ---------- the run
let mode = 'load', run = null, now = 0, ghosts = null, S0 = null; const inp = { steer: 0, gas: 0, brake: 0, hand: 0, nos: 0, manual: false }, keys = {}, touch = { x: 0, gas: 0, brake: 0, hand: 0 }, pad = { x: 0, gas: 0, brake: 0, hand: 0, b: [] };
const game = { get mode() { return mode; }, get run() { return run; }, get car() { return car; }, inp, keys, save, scene, cam, renderer, road, near, pt, bend, pilot: null, begin: k => begin(k), tick: d => tick(d), render: d => { hud(); render(d); }, snap() { camSnap = true; }, stop() { game.off = true; }, go() { game.off = false; }, shotCam: null, board: () => board, crowd: crowdStats, people, room, film };
if (location.hostname === 'localhost') window.game = game;
const toast = (t, s = 2.6) => { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), s * 1000); };
function grid() { const q = pt(road.start - 2.6, -1.55); Object.assign(car.s, newState(KIND, q.x, q.z, q.th), { kind: KIND, spec: specNow(), drift: 0, side: 0, nose: 0, daze: 0 }); car.s.pitch = Math.atan(q.slope); car.s.y = floorH(q.x, q.z); camSnap = true; for (const k in inp) if (k !== 'manual') inp[k] = 0; }
async function begin(kind) {
  if (only) kind = 'practice';
  if (mode === 'load' || begin.busy) return; begin.busy = true; let id = null;
  if (kind === 'official') { const r = await claim(); if (!r) { begin.busy = false; return; } id = r.run; } begin.busy = false;
  grid(); run = { kind, id, t: 0, cd: 3.2, splits: [], way: [], at: 0, hits: 0, top: 0 }; mode = 'count'; $('title').hidden = $('done').hidden = $('pause').hidden = true; $('hud').hidden = false; $('touch').hidden = !isTouch; $('clock').className = kind; $('kind').textContent = kind === 'official' ? 'Official run' : 'Practice'; $('split').textContent = ''; $('bAgain').hidden = kind === 'official'; document.activeElement?.blur(); sound(); told = -1;
}
function sound() { snd.startAudio(save.vol, phone); snd.setVol(save.vol); patter(save.vol); }
function toTitle() { if (run?.kind === 'official' && (mode === 'run' || mode === 'count' || mode === 'pause')) drop(run); run = null; grid(); mode = 'title'; $('hud').hidden = $('touch').hidden = $('done').hidden = $('pause').hidden = true; $('title').hidden = false; look(); $('goP').focus({ preventScroll: true }); }
function pause(on) { if (on && (mode === 'run' || mode === 'count')) { run.was = mode; mode = 'pause'; $('pNote').textContent = run.kind === 'official' ? 'This is an official run. Leaving it still uses the try, and the server’s clock keeps running while you pause.' : 'Practice runs don’t count.'; $('pAgain').hidden = run.kind === 'official'; $('pQuit').textContent = run.kind === 'official' ? 'Give up this try' : 'Menu'; $('pause').hidden = false; $('pGo').focus(); snd.pauseAudio(true); } else if (!on && mode === 'pause') { mode = run.was; $('pause').hidden = true; snd.pauseAudio(false); } }
let told = -1;
function tick(dt) {
  now += dt; pollPad(); if (mode === 'pause') return; const s = car.s; readInput(dt); if (mode === 'title' || mode === 'done') { inp.gas = 0; inp.brake = mode === 'done' ? .7 : 0; inp.steer = mode === 'done' ? clamp(-near(s.x, s.z).d * .05, -.2, .2) : 0; inp.hand = mode === 'title' || s.speed < 1 ? 1 : 0; }
  if (mode === 'count') { const a = Math.ceil(run.cd); if (a !== told && a <= 3) { told = a; $('count').textContent = a; $('count').className = ''; snd.beep(440, .16); } run.cd -= dt; inp.hand = 1; inp.brake = 0; if (run.cd <= 0) { dt = -run.cd; run.cd = 0; mode = 'run'; inp.hand = keys.Space ? 1 : 0; $('count').textContent = 'GO'; $('count').className = 'go'; setTimeout(() => { if (run) $('count').textContent = ''; }, 700); snd.beep(880, .4); } }
  inp.manual = save.man; surface(s); const n = Math.max(1, Math.ceil(dt / H - 1e-6)), h = dt / n;
  for (let i = 0; i < n; i++) { const a = near(s.x, s.z).s; step(s, inp, h); if (mode !== 'run') continue; const b = near(s.x, s.z).s, m = [...road.splits, road.finish][run.splits.length]; run.t += h; if (a < m && b >= m && b - a < 5) { const t = run.t - h * (b - m) / Math.max(1e-6, b - a); if (run.splits.length < 2) passed(t); else { finish(t); break; } } }
  if (mode === 'run') { if ((run.at -= dt) <= 0) { run.at += .25; run.way.push(Math.round(run.t * 1000), Math.round(s.x * 100), Math.round(s.z * 100)); } run.top = Math.max(run.top, s.speed); }
  if (s.hit > .25 && !s.hw) { snd.crash(s.hit, s.hs || 0); s.hw = 1; if (run) run.hits++; } if (s.hit < .1) s.hw = 0; if (s.bov) { snd.bov(s.bov); s.bov = 0; } if (s.pops) { snd.limiter(); s.pops = 0; }
  const live = mode !== 'title'; snd.engine(s.rpm, s.load, s.boost, s.skid * .8, s.speed, live, { kind: KIND, red: SPEC.red, inside: save.cam === 1, lim: s.lim, dirt: !s.onRoad, rub: s.rub, gear: s.back ? -1 : s.gear, shift: s.shift > 0 }); if (live) { snd.ambient({ green: .5, night: true, fast: clamp(s.speed / 18, 0, 1) }); snd.space(inVillage(near(s.x, s.z).s) ? .7 : .12); level(save.vol, s.speed); honk(mixer(), save.vol, dt); }
  drift.update(dt, [{ id: 'me', kind: KIND, s, skid: s.skid * .55, load: s.load }], cam, phone || low ? .5 : 1); model.driver.update(dt, car.wheel = lerp(car.wheel || 0, clamp(s.steer * 6, -7, 7), Math.min(1, dt * 14)), s, save.cam === 1);
}
function passed(t) { const i = run.splits.push(t) - 1, b = save[BEST]?.s?.[i], e = $('split'); e.textContent = `${fmt(t)}${b ? '  ' + gap(t - b) : ''}`; e.className = b ? t <= b ? 'good' : 'bad' : ''; clearTimeout(passed.t); passed.t = setTimeout(() => { e.textContent = ''; }, 3500); snd.gate(i + 1, 3); }
async function finish(t) {
  const r = run; r.t = t; r.splits.push(t); mode = 'done'; snd.win(); const old = save[BEST]?.t, best = !old || t < old, before = r.kind === 'official' ? board.me?.ms : 0; if (best) { save[BEST] = { t, s: r.splits }; store(); }
  $('dKind').textContent = r.kind === 'official' ? 'Official run' : 'Practice'; $('dTime').textContent = fmt(t); $('dNote').textContent = r.kind === 'practice' ? best ? old ? `Your best practice, ${gap(t - old)} s` : 'Your first time on this road' : `Your best is ${fmt(old)}, ${gap(t - old)} s` : 'Sending your time…'; const P = [0, ...r.splits], N = ['Top hairpins', 'Village', 'Bottom hairpins']; $('dSplits').replaceChildren(...N.map((n, i) => row(n, fmt(P[i + 1] - P[i]))), row('Top speed', `${Math.round(r.top * 3.6)} km/h`), row('Contacts', r.hits)); $('hud').hidden = $('touch').hidden = true; $('done').hidden = false; look(); $('dAgain').focus();
  if (r.kind === 'official') { $('dNote').textContent = await deliver(r, before); look(); }
}
const row = (a, b) => { const d = document.createElement('div'), t = document.createElement('dt'), e = document.createElement('dd'); t.textContent = a; e.textContent = b; d.append(t, e); return d; };

// ---------- the three tries of the day and the board
const day = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Nicosia' }).format(Date.now()); let board = { left: TRIES, top: [], me: null, total: 0, own: true };       // own: no server, so this browser counts by itself
const ask = async (p, b) => { const r = await fetch('./stats/touge' + p, { ...(b ? { method: 'POST', body: JSON.stringify(b) } : {}), signal: AbortSignal.timeout?.(12000) }), j = await r.json().catch(() => null); if (!j) throw Object.assign(new Error('No answer'), { none: r.status === 404 || r.ok }); if (!r.ok) throw Object.assign(new Error(j.error || 'No answer'), { status: r.status }); return j; };
function alone() { if (save.day !== day()) { save.day = day(); save.used = 0; store(); } board = { own: true, left: Math.max(0, TRIES - (save.used || 0)), top: [], me: save.official ? { ms: save.official } : null, total: 0 }; }
let online = false; async function load() { if (online || online === false && !load.once) { load.once = true; try { board = await ask(`?road=${TRACK}`); online = true; look(); return; } catch (e) { if (online) return; } } alone(); look(); }
async function claim() {
  if (!online) { alone(); if (!board.left) { note('No tries left today. Practise as much as you like, there are three new ones tomorrow.'); return null; } save.used = (save.used || 0) + 1; store(); alone(); look(); return { run: null }; }
  if (!board.name) { $('who').hidden = false; $('nick').focus(); note('Type the name that the board should show first.'); return null; }
  try { const r = await ask('/start', { road: TRACK }); board.left = r.left; look(); return r; } catch (e) { note(e.status ? e.message : 'No connection, so an official run can’t start now. Practice still works.'); if (mode === 'done') toTitle(); load(); return null; }
}
async function deliver(r) {
  const ms = Math.round(r.t * 1000); if (!online) { const old = save.official; if (!old || ms < old) save.official = ms; store(); alone(); return `${old && old <= ms ? `Your best official time stays ${fmt(old / 1000)}.` : 'Your best official time.'} ${left()} There is no server here, so nobody else sees it.`; }
  for (let i = 0; i < 4; i++) try { const j = await ask('/finish', { run: r.id, ms, s: r.splits.slice(0, 2).map(t => Math.round(t * 1000)), w: r.way }); board = j; return `${j.better ? `Place ${j.me.place} of ${j.total}.` : `Your best stays ${fmt(j.me.ms / 1000)}, place ${j.me.place} of ${j.total}.`} ${left()}`; } catch (e) { if (e.status) return `The time was not accepted: ${e.message}`; await new Promise(q => setTimeout(q, 1200 * (i + 1))); } return 'No connection, so this time could not be sent.';
}
const drop = r => { if (online && r.id) ask('/drop', { run: r.id }).catch(() => { }); }, left = () => board.left ? `${board.left} ${board.left === 1 ? 'try' : 'tries'} left today.` : 'No tries left today.';
const note = t => { $('note').textContent = t; };
function look() {
  $('fRoad').textContent = `${((road.finish - road.start) / 1000).toFixed(1)} km, ${road.hair.length} hairpins`; $('fBest').textContent = save[BEST] ? fmt(save[BEST].t) : 'None yet'; $('left').textContent = board.left ? `${board.left} of ${TRIES} left today` : 'No tries left today'; $('goP').disabled = mode === 'load'; $('goO').disabled = mode === 'load' || !board.left || only; if (only) $('left').textContent = 'Only in the WRX STI'; $('fCar').textContent = CARS[KIND].name; $('sCar').textContent = `Car: ${CARS[KIND].short}`; $('dOff').hidden = !board.left || only; $('dOff').textContent = `Official run (${board.left} left)`;
  $('sGear').textContent = save.man ? 'Gears: manual' : 'Gears: automatic'; $('sPhys').textContent = $('bPhysT').textContent = `Handling: ${save.before ? 'before' : 'new'}`; $('sQ').textContent = `Graphics: ${low ? 'light' : 'full'}`; if (film) $('sLook').textContent = `Look: ${LOOKS[save.look]?.name || LOOKS.none.name}`; else $('sLook').hidden = true; $('sSnd').textContent = save.vol ? 'Sound: on' : 'Sound: off'; const L = board.top || []; $('board').hidden = !L.length; if (L.length) $('top').replaceChildren(...L.slice(0, 8).map(l => { const e = document.createElement('li'), a = document.createElement('i'), b = document.createElement('b'), c = document.createElement('span'); a.textContent = l.place; b.textContent = l.name; c.textContent = fmt(l.ms / 1000); if (l.me) e.className = 'me'; e.append(a, b, c); return e; })); $('mine').textContent = board.me?.place ? `You are ${board.me.place} of ${board.total} with ${fmt(board.me.ms / 1000)}` : '';
  if (board.own && board.me) note(`Your best official time: ${fmt(board.me.ms / 1000)}`);
}
$('who').onsubmit = async e => { e.preventDefault(); const name = $('nick').value.trim(); if (!name) return; try { board = await ask('/join', { name, road: TRACK }); $('who').hidden = true; note(`You are on the board as ${board.name}. Your official run is ready.`); look(); } catch (x) { note(x.status ? x.message : 'No connection. Try again.'); } };

// ---------- controls
function readInput(dt) {
  if (game.pilot) return game.pilot(inp, dt);                             // the tests drive
  const k = (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0), t = k || -clamp(touch.x * 1.25, -1, 1) || -pad.x; inp.steer += clamp(t - inp.steer, -dt * (t ? 4.2 : 6.5), dt * (t ? 4.2 : 6.5));
  const g = Math.max(keys.KeyW || keys.ArrowUp ? 1 : 0, touch.gas, pad.gas), b = Math.max(keys.KeyS || keys.ArrowDown ? 1 : 0, touch.brake, pad.brake); inp.gas = lerp(inp.gas, g, Math.min(1, dt * 9)); if (!g && inp.gas < .02) inp.gas = 0; inp.brake = lerp(inp.brake, b, Math.min(1, dt * 12)); if (!b && inp.brake < .02) inp.brake = 0; inp.hand = keys.Space || touch.hand || pad.hand ? 1 : 0;
}
function pollPad() { const p = navigator.getGamepads?.()[0]; if (!p) return; const d = v => Math.abs(v) < .12 ? 0 : v, B = p.buttons.map(b => b.pressed), hit = i => B[i] && !pad.b[i]; pad.x = d(p.axes[0] || 0); pad.gas = p.buttons[7]?.value || 0; pad.brake = p.buttons[6]?.value || 0; pad.hand = B[0] ? 1 : 0; if (hit(3)) press('KeyC'); if (hit(9)) press('Escape'); if (hit(8)) press('KeyR'); if (hit(5)) press('KeyE'); if (hit(4)) press('KeyQ'); pad.b = B; }
function press(k) {
  if (k === 'KeyH') { save.before = !save.before; store(); car.s.spec = specNow(); look(); if (mode === 'run' || mode === 'count') toast(`Handling: ${save.before ? 'before' : 'new'}`); return; }   // to compare the two while driving is being worked on
  if (k === 'KeyL' && !film && !phone) { toast('The looks need Graphics: full'); return; }
  if (k === 'KeyL' && film) { const n = nextLook(); if (mode === 'run' || mode === 'count') toast(`Look: ${n}`); return; }
  if (k === 'Escape' || k === 'KeyP') return mode === 'pause' ? pause(false) : mode === 'done' ? toTitle() : pause(true); if (mode !== 'run' && mode !== 'count') { if (k === 'KeyR' && mode === 'done') again(); return; }
  if (k === 'KeyC') { save.cam = (save.cam + 1) % 3; store(); camSnap = true; } else if (k === 'KeyR') run.kind === 'official' ? toast('An official run can’t be started again. The menu lets you give it up') : begin('practice'); else if (k === 'KeyV') { save.man = !save.man; store(); toast(save.man ? 'Manual gears. Q down, E up' : 'Automatic gears'); } else if (save.man && (k === 'KeyQ' || k === 'KeyE')) { if (!shiftGear(car.s, k === 'KeyE' ? 1 : -1)) snd.beep(150, .06); }
}
const again = () => begin('practice');
addEventListener('keydown', e => { if (e.target.matches?.('input')) return; if (/^(Arrow|Space)/.test(e.code) && (mode === 'run' || mode === 'count')) e.preventDefault(); if (e.repeat) return; keys[e.code] = true; if (!e.ctrlKey && !e.metaKey) press(e.code); }); addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(true); level(0, 0); } });
$('goP').onclick = again; $('goO').onclick = $('dOff').onclick = () => begin('official'); $('dAgain').onclick = $('pAgain').onclick = $('bAgain').onclick = again; $('dMenu').onclick = $('pQuit').onclick = toTitle; $('pGo').onclick = () => pause(false); $('bMenu').onclick = () => pause(true); $('bCam').onclick = () => press('KeyC'); $('sGear').onclick = () => { save.man = !save.man; store(); look(); }; $('sLook').onclick = nextLook; $('sCar').onclick = () => { const k = Object.keys(CARS); save.car = k[(k.indexOf(KIND) + 1) % k.length]; store(); location.reload(); }; $('sPhys').onclick = $('bPhys').onclick = () => press('KeyH'); $('sSnd').onclick = () => { save.vol = save.vol ? 0 : .8; store(); snd.setVol(save.vol); look(); }; $('sQ').onclick = () => { save.q = low ? 'auto' : 'low'; store(); location.reload(); };
if (isTouch) { document.body.classList.add('touch'); for (const [i, k] of [['pGas', 'gas'], ['pBrake', 'brake'], ['pHand', 'hand']]) { const e = $(i); e.onpointerdown = q => { q.preventDefault(); e.setPointerCapture(q.pointerId); touch[k] = 1; }; e.onpointerup = e.onpointercancel = e.onlostpointercapture = () => { touch[k] = 0; }; } const st = $('stick'), dot = st.firstElementChild, mv = q => { const r = st.getBoundingClientRect(); touch.x = clamp((q.clientX - r.left - r.width / 2) / (r.width * .36), -1, 1); dot.style.translate = `${touch.x * r.width * .28}px 0`; }; st.onpointerdown = q => { q.preventDefault(); st.setPointerCapture(q.pointerId); mv(q); }; st.onpointermove = q => { if (st.hasPointerCapture(q.pointerId)) mv(q); }; st.onpointerup = st.onpointercancel = () => { touch.x = 0; dot.style.translate = '0 0'; }; }

// ---------- the driving screen
let wayBase = null; function drawWay() { const c = wayBase = document.createElement('canvas'); c.width = 300; c.height = 420; const x = c.getContext('2d'); let a = 1e9, b = -1e9, e = 1e9, d = -1e9; for (let s = road.start; s < road.finish; s += 10) { const q = pt(s); a = Math.min(a, q.x); b = Math.max(b, q.x); e = Math.min(e, q.z); d = Math.max(d, q.z); } const k = Math.min(270 / (b - a), 390 / (d - e)), f = q => [(q.x - (a + b) / 2) * k + 150, (q.z - (e + d) / 2) * k + 210]; c.f = f; x.lineJoin = 'round'; for (const [w, col] of [[13, 'rgba(8,10,14,.7)'], [6, '#e9ece9']]) { x.lineWidth = w; x.strokeStyle = col; x.beginPath(); for (let s = road.start; s <= road.finish; s += 4) x.lineTo(...f(pt(s))); x.stroke(); } }
let seen = 0; function hud() {
  if (!run) return; const s = car.s, c = SPEC; $('time').textContent = fmt(run.t).slice(0, -1); $('spd').textContent = Math.round(Math.abs(s.vx) * 3.6); $('gear').textContent = s.back || s.vx < -.5 ? 'R' : s.gear + 1; $('revs').firstElementChild.style.scale = `${clamp(s.rpm / c.red, 0, 1)} 1`; $('revs').classList.toggle('hot', s.rpm > c.red * .93);
  if (seen++ % 6 === 0) { const x = $('way').getContext('2d'); x.clearRect(0, 0, 300, 420); x.drawImage(wayBase, 0, 0); const [a, b] = wayBase.f(s); x.fillStyle = '#d8212a'; x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.arc(a, b, 12, 0, 7); x.fill(); x.stroke(); }
}

// ---------- each picture
let camYaw = 0, camY = 0, camSnap = true; const cp = V(), LAMPS = [];
const angd = (a, b) => { const d = (b - a) % 6.28319; return d > 3.14159 ? d - 6.28319 : d < -3.14159 ? d + 6.28319 : d; };
function camera(dt) {
  const s = car.s; let fov;
  if (game.shotCam) { const q = game.shotCam; cam.position.set(...q.at); cam.lookAt(...q.to); fov = q.fov || 60; }
  else if (mode === 'title' || mode === 'load') { const a = s.th + 2.62 + (calm ? 0 : Math.sin(now * .12) * .22), tall = innerWidth < innerHeight; cam.position.set(s.x + Math.sin(a) * 6.4, s.y + 1.25, s.z + Math.cos(a) * 6.4); cam.lookAt(s.x, s.y + (tall ? -.9 : .75), s.z); if (!tall) cam.rotateY(.26); fov = tall ? 66 : 46; }
  else if (save.cam === 0 || mode === 'done') {
    const F = feelCar(dt, s, !calm), vd = s.speed > 5 && s.vx > 0 ? s.th + clamp(angd(s.th, Math.atan2(-s.wx, -s.wz)), -.7, .7) * .55 : s.th; camYaw = camSnap ? s.th : camYaw + angd(camYaw, vd) * Math.min(1, dt * 5.5); const d = 5.0 + s.speed * .028 + F.back; cp.set(s.x + Math.sin(camYaw) * d, 0, s.z + Math.cos(camYaw) * d);
    // it stays over the road, so that neither rock nor house comes between
    const q = near(cp.x, cp.z), most = HW + (inVillage(q.s) ? 1.5 : .7); if (Math.abs(q.d) > most) { const w = pt(q.s, Math.sign(q.d) * most); cp.x = w.x; cp.z = w.z; } const y = Math.max(s.y + 1.75, floorH(cp.x, cp.z) + .8); camY = camSnap ? y : lerp(camY, y, Math.min(1, dt * 9)); cam.position.set(cp.x, camY, cp.z); cam.lookAt(s.x - Math.sin(camYaw) * 2, s.y + 1, s.z - Math.cos(camYaw) * 2); feelCam(cam, false); fov = 58 + Math.min(18, s.speed * .36) + F.fov;
  } else { const F = feelCar(dt, s, !calm); car.g.updateMatrixWorld(true); if (save.cam === 1) { cp.set(...model.eye); model.body.localToWorld(cp); } else { cp.set(0, 1.2, -1); car.g.localToWorld(cp); } cam.position.copy(cp); cam.rotation.set(s.pitch + s.bp - (save.cam === 1 ? .12 : .04), s.th, s.roll - s.br, 'YXZ'); feelCam(cam, true); fov = 68 + Math.min(8, s.speed * .16) + F.fov * .6; }
  const n = save.cam && (mode === 'run' || mode === 'count') ? .06 : .3; if (Math.abs(cam.fov - fov) > .05 || cam.near !== n) { cam.fov = camSnap || game.shotCam ? fov : lerp(cam.fov, fov, .2); cam.near = n; cam.updateProjectionMatrix(); } camSnap = false; cam.updateMatrixWorld();
}
function render(dt) {
  const s = car.s, m = model, inside = save.cam === 1 && (mode === 'run' || mode === 'count' || mode === 'pause') && !game.shotCam, brake = mode !== 'title' && (inp.brake > .1 && s.vx > .5 || inp.hand); renderer.info.reset(); car.g.position.set(s.x, s.y, s.z); car.g.rotation.set(s.pitch, s.th, s.roll); m.body.rotation.set(s.bp, 0, -s.br); m.driver.group.visible = true; m.pose(s, { wheel: car.wheel || 0, brake, hand: inp.hand, lights: true, gear: s.back ? 0 : s.gear + 1, inside });
  camera(dt); cone.value = mode === 'title' || mode === 'load' ? .02 : .075; sky.position.copy(cam.position); PLANTS.eye.value.copy(cam.position); PLANTS.time.value = now; PLANTS.lod.value = 1e4; MIRROR.time.value = now; herd(dt, cam, !!game.shotCam); smoulder(mode === 'pause' ? 0 : dt, cam, phone || low); roll(mode === 'pause' ? 0 : dt, now, cam); wipe(mode === 'pause' ? 0 : dt, s.speed, inside || cam.position.distanceTo(car.g.position) < 9 && !(save.cam === 0 && mode === 'run' && !game.shotCam), cam.position.distanceTo(car.g.position) < 11, inside); people(mode === 'pause' ? 0 : dt, cam, s, mode === 'run' || mode === 'count' || mode === 'done'); lampMap.update(renderer, s.x, s.z, 110); GU.gLampR.value.w = 1.15;
  const f = V(-Math.sin(s.th), 0, -Math.cos(s.th)); head.intensity = 330; head.position.set(s.x + f.x * 1.6, s.y + 1.65, s.z + f.z * 1.6); head.target.position.set(s.x + f.x * 24, s.y - .1 + Math.tan(s.pitch) * 24, s.z + f.z * 24); head.target.updateMatrixWorld(); tail.position.set(s.x - f.x * 2.7, s.y + .62, s.z - f.z * 2.7); tail.intensity = brake ? 2.4 : .6; LAMP.car.value.set(s.x + f.x * 2, s.y + .65, s.z + f.z * 2); LAMP.dir.value.set(f.x, Math.tan(s.pitch), f.z).normalize();
  // the nearest lanterns also shine as real lamps, for the gleam on wet tar and paint. They fade with the distance, so none of them jumps
  const o = game.shotCam ? cam.position.clone().addScaledVector(cam.getWorldDirection(V()), 12) : V(s.x + f.x * 9, s.y, s.z + f.z * 9), near4 = [...LAMPS, ...FLARES].map(l => [l.p || l, (l.p || l).distanceTo(o), l]).sort((a, b) => a[1] - b[1]).slice(0, 5), edge = near4[warm.length]?.[1] ?? 99; warm.forEach((l, i) => { const [p, d, e] = near4[i] || [], k = p ? clamp((edge - d) / 9, 0, 1) * clamp((60 - d) / 25, 0, 1) : 0; if (p) l.position.copy(p); l.color.setHex(e?.c ?? 0xffb060); l.intensity = k * 9 * (e?.k ?? 1); }); LAMP.warm.value.forEach((v, i) => { const [p, d, e] = near4[i] || []; p ? v.set(p.x, p.y, p.z, clamp((60 - d) / 25, 0, 1) * 1.1 * (e.k ?? 1)) : v.set(0, -99, 0, 0); LAMP.tone.value[i].setHex(e?.c ?? 0xffb060); });
  const vil = clamp(1 - Math.max(road.village[0] - near(s.x, s.z).s, near(s.x, s.z).s - road.village[1], 0) / 60, 0, 1); MIST.value.set(lerp(.011, .021, vil), lerp(.0145, .0175, vil), lerp(.021, .0185, vil), lerp(.0125, .0095, vil));
  if (mode !== 'pause') weather(dt, now, cam, s, phone, !vil, mode === 'title' || mode === 'load'); mirror();
  if (rich && !post) { post = new Post(renderer); post.last = film; } if (film) { film.u.time.value = now; film.u.speed.value = mode === 'run' && !calm ? s.speed : 0; } if (rich) post.render(scene, cam, EX, 1, 0, calm || mode !== 'run' ? 0 : shutter(dt, s.speed)); else renderer.render(scene, cam);
}
let was = 0; function frame(t) { requestAnimationFrame(frame); const raw = t - was, dt = Math.min(.05, raw / 1000 || 0); was = t; if (game.off || document.hidden || mode === 'load') return; try { tick(dt); hud(); render(dt); } catch (e) { if (!frame.told) { frame.told = true; console.error(e); toast('Something went wrong, the game goes on', 6); } } if (mode === 'run') keepPace(raw); }

// ---------- start
async function boot() {
  const d = await (await fetch('./touge-platres.json')).json(); lay(d); W.nx = d.nx; W.nz = d.nz; resize(); await at(.03, 'Drawing the mountain'); const leaves = loadLeaves(phone); await slowly((function* () { let i = 0; for (const _ of bake(renderer, phone || low)) yield ++i / 9; })(), .05, .16);
  await at(.16, 'Cutting the road into the rock'); await slowly(ground(scene, phone || low), .16, .45); tarM = tar(scene, rich); const B = new Bag();
  await at(.46, 'Lighting the windows of Platres'); await slowly(town(scene, B, rich), .46, .60); const bad = spot(); edges(scene, B, bad); const parts = B.close(scene, materials(), rich); await at(.62); { const G = 4, nx = Math.floor((d.nx - 1) * 8 / G), nz = Math.floor((d.nz - 1) * 8 / G), Hh = new Float32Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = d.x0 + i * G, z = d.z0 + j * G, q = near(x, z, 24); Hh[j * nx + i] = q ? floorH(x, z) : 0; } groundMap({ H: Hh, nx, nz, G, gx0: d.x0, gz0: d.z0 }); } lampMap = new Lamps(lamps, shops); LAMPS.push(...lights.map(l => V(...l)));
  await at(.64, 'Planting black pines'); await leaves; await slowly(forest(scene, renderer, phone || low, bad), .64, .84); const n0 = scene.children.length; await slowly(verge(scene, phone || low, bad), .84, .86); growing = scene.children.slice(n0); await at(.86, 'Calling the people out of Platres'); await slowly(crowd(scene, phone || low, bad.round, bad.people), .86, .89); wreck(scene, bad, phone || low);
  await at(.9, 'Warming up the engine'); drift.init(scene, moon, { color: new THREE.Color(.30, .34, .42), intensity: Math.PI * .16 }, phone); rainy = rain(scene, phone, !rich); await slowly(fog(scene, phone || low), .9, .92);
  { const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), k = sky.clone(); k.position.set(0, 0, 0); k.scale.setScalar(.1); s.add(k); const add = (w, h, x, y, z, c) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1), new THREE.MeshBasicMaterial({ color: c, fog: false })); o.position.set(x, y, z); o.lookAt(0, y, 0); s.add(o); }; const gr = new THREE.Mesh(new THREE.CircleGeometry(60, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x07080a, fog: false })); gr.position.y = -2; s.add(gr); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; add(9, 7 + 6 * Math.sin(i * 5.1) ** 2, Math.sin(a) * 34, 3, Math.cos(a) * 34, 0x04070a); } for (const [a, y, c] of [[.6, 5, [9, 5.5, 2.6]], [2.4, 4, [6, 3.6, 1.8]], [4.4, 6, [2.4, 2.8, 3.6]]]) add(2.4, .8, Math.sin(a) * 22, y, Math.cos(a) * 22, new THREE.Color(...c)); scene.environment = pm.fromScene(s, .01, .5, 200).texture; scene.environmentIntensity = 1.25; }
  model = ride(KIND); if (KIND === 'mx5') hardtop(model); car = { kind: KIND, s: newState(KIND, 0, 0, 0), g: model.group, wheel: 0 }; scene.add(car.g); const L = beams(phone, KIND === 'mx5' ? [.52, .70, -1.74] : undefined); cone = L[0].material.uniforms.k; for (const o of L) model.body.add(o); rainy.push(...L, ...glass(model, phone || low, KIND === 'mx5' ? [[.50, -.02, .60], [-.04, -.02, .58]] : undefined) || []); if (rich) car.g.traverse(o => { if (o.isMesh && !L.includes(o)) o.castShadow = false; }); grid(); snd.prepare(KIND); await at(.94);
  // the shaders are ordered now and finished in the background, while the page can still move
  cam.position.set(car.s.x, car.s.y + 2, car.s.z); renderer.compile(scene, cam); renderer.getContext().flush(); const end = performance.now() + 40000; for (; ;) { const P = renderer.info.programs, ok = P.filter(p => p.isReady()).length; await at(.94 + .05 * ok / P.length); if (ok === P.length || performance.now() > end) break; await new Promise(r => setTimeout(r, 30)); }
  now = 1; render(.016); render(.016); await at(1); mode = 'title'; await load(); if (online && !board.name) $('who').hidden = false; look(); $('title').inert = false; $('load').classList.add('off'); setTimeout(() => $('load').remove(), 900); game.ready = true; requestAnimationFrame(frame);
}
boot().catch(e => { console.error(e); $('loadT').textContent = 'The road could not be loaded. Please load the page again.'; });
