import * as THREE from 'three';
import { U as GU, dome, Sun, Lamps, loadSky, useSky, sky as skyOf, groundMap } from './gfx.js';
import { W, uni, rnd, loadData, groundH, floorH, deckH, ring, inPoly, isLand, nearRoad, nearNode, route, buildGround, buildRoads, buildProps, buildModels, buildLandmarks, updateNear, Signs, siteMap, hitWalls, ribbon, cut, Buf, CARC, KINDN, SPEED, AREA, LAND } from './world.js';
import { merge, at } from './cars.js';
import { buildBuildings, sky as facSky } from './facade.js';
import * as loading from './loading.js'; import { makeHandset } from './handset.js'; import { makePause } from './pause.js';
import { buildStreets, buildFurniture, seatGuests } from './district.js';
import { person } from './folk.js';
import { avatar, wear, setLook, onLook, myLook, tidy, STANDARD } from './avatar.js';
import { makeWardrobe } from './heroshop.js';
import { makeEmotes } from './emote.js';
import { traffic, people, buildLife, makeTraffic, spawnTraffic, updTraffic, makePeople, spawnPerson, updPeople, lifeStats } from './life.js';
import { buildHarbour } from './harbour.js'; import { buildScrub } from './scrub.js';
import { buildDoors } from './yards.js'; import { greenery } from './konia.js';
import { layLand, layTerraces } from './land.js';
import { buildJets } from './squares.js';
import * as antilag from './antilag.js'; import { packAll, unpackAll } from './tune.js';
import { makeTuneshop } from './tuneshop.js';
import { prepareLots, buildPits, showPits, atPit, nearestPit, wayOut, PITS } from './pits.js';
import { glowU } from './dress.js';
import { RIDES, ride, cards, colours, repaint, preview, paintOf, paintHex, paintName, tints, COLOURS, forget, build, scrap } from './garage.js';
import { mix } from './mixer.js';
import { SPECS, newState, shiftGear, step, surface } from './physics.js';
import * as snd from './sound.js';
import { draft } from './draft.js';
import * as drift from './drift.js';
import { card, filters } from './challenges.js';
import { Post } from './post.js';
import { mirrors } from './mirror.js';
import { gather, later, eye, cellFar, CITY, dropSpare } from './cells.js';
import { buildHills } from './hills.js';
import { lean, setup as makeLean } from './lean.js';
import { loadTextures } from './tex.js';
import { L as PLANTS, loadLeaves } from './trees.js';
import { speedAmount, speedfx } from './speedfx.js';
import { feelCar, feelCam, shutter } from './feel.js';
import { FILTERS, setFilter } from './filters.js';
import { makeQuests } from './cats.js';
import { makeMulti } from './multi.js';
import { makeMenu } from './menu.js'; import { makeEvent } from './event.js'; import { ready, makeAccount } from './account.js'; import { makeReplay, fetchLap, wanted as WATCH } from './replay.js';
import { showCredit } from './credit.js';
import { arrive, pop, glide, beat } from './motion.js';
import { makeBall } from './ball.js';
import { makeRadar } from './radar.js';
import { FIELD, buildField } from './pbfield.js';
import { makePaintball } from './paintball.js';
import { PARK, buildPark } from './park.js';
import { buildCircuit, makeCircuit, raceRoute, LAPS, lapTime, C as TRACK } from './circuit.js';
import { buildBakery, ROOM as BAKERY, atCounter, atExit } from './bakery.js';
import { ROOM as MARKET } from './market.js';

const $ = i => document.getElementById(i), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, isTouch = matchMedia('(pointer: coarse)').matches;
await ready;                                                              // somebody with a username may have played on another device: account.js has then put the newer game in place
let account = null; const KEY = 'paphos-speed-1', save = Object.assign({ time: 'day', q: 'auto', foot: '3', traffic: 18, vol: .6, best: {}, km: 0, secs: 0, top: 0, zones: {}, earned: 0, orders: 0, car: 'sti', manual: false, rush: !calm }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })());
const store = () => { if (WATCH || account?.hold) return; account?.touch(); try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } };

// Phones close a page that takes too much memory, without telling it, and Safari loads it again from the start. So the game writes down how far it got;
// when the last visit ended like that, this one starts with the light settings and says so.
const RUN = 'paphos-run', run = (() => { try { return JSON.parse(localStorage.getItem(RUN)) || {}; } catch { return {}; } })(), died = W.phone && (run.at || run.lost) && (run.at || run.lost) + (run.open ? `, ${run.open}` : '') || ''; const lost = run.lost; delete run.lost;
// A phone with little memory gets the light city from the start: settling that later would mean loading again. Android says how much there is (8 at most); of iPhones only the shape of the screen is known, and the narrow and the old wide ones have 3 or 4 GB
const weak = () => { const m = navigator.deviceMemory, a = Math.min(screen.width, screen.height), b = Math.max(screen.width, screen.height); return m ? m <= 4 : /iPhone/.test(navigator.userAgent) && (a <= 375 || a === 414 && b === 896 || a === 414 && b === 736); };
if (died) { run.lite = 1; if (save.q === 'high') save.q = 'auto'; } W.lite = W.phone && !!(run.lite || save.q === 'low' || save.q === 'auto' && weak()); let phase = 'loading', openP = null;
const fell = died ? [lost || run.at, lost ? 'graphics' : 'closed', run.open || '', run.light ? 1 : 0] : null; run.light = W.lite;         // for the totals in /admin: where phones stop
const reach = k => { if (k) phase = k; if (!W.phone) return; run.at = document.hidden ? '' : phase; run.open = openP; try { localStorage.setItem(RUN, JSON.stringify(run)); } catch { } };
reach(); document.addEventListener('visibilitychange', () => reach()); addEventListener('pagehide', () => { run.at = ''; try { W.phone && localStorage.setItem(RUN, JSON.stringify(run)); } catch { } }); addEventListener('pageshow', () => reach());

// ---------- renderer, sky, light
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: W.phone && !W.lite, depth: W.phone, alpha: false, powerPreference: 'high-performance' });
// Plants, lamps and city cells choose what is in view just before they are drawn (cells.js), and often that is nothing. three.js would still set up everything for them, so they are left out here.
// The first time they are drawn all the same: that readies their shader, which would otherwise hold up the game when they come into view.
{ const draw = renderer.renderBufferDirect, met = new WeakMap(); renderer.renderBufferDirect = function (c, s, g, mat, o, part) {
  if (o.isInstancedMesh && !o.count || o.isBatchedMesh && !o._multiDrawCount) {
    let m = met.get(o); if (!m) met.set(o, m = new WeakSet()); if (m.has(mat)) return; m.add(mat);
    if (trying && o.isInstancedMesh) { o.count = 1; try { draw.call(this, c, s, g, mat, o, part); } finally { o.count = 0; } return; }
    if (trying && o._multiDrawCounts.length) { const n = o._multiDrawCounts[0], a = o._multiDrawStarts[0]; o._multiDrawCounts[0] = 3; o._multiDrawStarts[0] = 0; o._multiDrawCount = 1; try { draw.call(this, c, s, g, mat, o, part); } finally { o._multiDrawCounts[0] = n; o._multiDrawStarts[0] = a; o._multiDrawCount = 0; } return; }
  }
  return draw.call(this, c, s, g, mat, o, part);
}; }
let trying = false;                                                       // see tryOut
renderer.toneMapping = THREE.CustomToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// the friends' game you are in is written down, so that after a crash or a reload Drive takes you back to it
const BACK = 'paphos-back', back = (() => { try { const b = JSON.parse(sessionStorage.getItem(BACK)); return b && Date.now() - b.at < 6e5 ? b : null; } catch { return null; } })();
const keepBack = () => { try { const n = multi?.net, p = me ? me.s : foot; if (n && p) sessionStorage.setItem(BACK, JSON.stringify({ at: Date.now(), code: n.code, name: n.name, pass: n.pass || undefined, x: inside ? shop.x : p.x, z: inside ? shop.z : p.z })); else sessionStorage.removeItem(BACK); } catch { } };
if (!W.phone) $('view').addEventListener('webglcontextlost', () => {        // a computer can lose its graphics too (driver restart, too much in use), and the city can't be sent again without loading
  noteError(Error('graphics lost')); if (mode === 'play') { store(); keepBack(); } let last = 0; try { last = +sessionStorage.getItem('paphos-lost') || 0; sessionStorage.setItem('paphos-lost', Date.now()); } catch { }
  if (Date.now() - last > 12e4) return location.reload(); loading.done(); $('title').hidden = false; $('start').disabled = true; $('start').textContent = 'The graphics stopped'; $('loadMsg').textContent = 'The browser closed the graphics twice in a short time. Close other tabs and games, then load the page again.';
});
if (W.phone) $('view').addEventListener('webglcontextlost', () => {         // the graphics part of the phone's browser was closed: the city can't be sent to it again without loading
  noteError(Error('graphics lost')); if (mode === 'play') { store(); keepBack(); } const soon = Date.now() - (run.when || 0) < 12e4; if (!document.hidden) run.when = Date.now();
  if (run.lite && !document.hidden && (phase !== 'play' || soon)) { run.lost = phase; reach(); mode = 'title'; $('hud').hidden = true; syncTouch(); loading.done(); $('title').hidden = false; $('start').disabled = true; $('start').textContent = 'The graphics stopped'; $('loadMsg').textContent = 'This phone ran out of graphics memory. Close other tabs and load the page again.'; return; }
  if (!document.hidden) { run.lite = 1; run.lost = phase; reach(); } const again = () => { if (!document.hidden) location.reload(); }; again(); document.addEventListener('visibilitychange', again);
});
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, .4, 6500); scene.fog = new THREE.Fog(0xbfd6e4, 500, 3600);
makeLean(renderer, scene);
const probe = new THREE.LightProbe(), suns = new Sun(scene); scene.add(probe); const skyLight = { color: new THREE.Color(), intensity: Math.PI };
const sky = dome(); scene.add(sky);
const pm = new THREE.PMREMGenerator(renderer); let env = null;
const TIMES = ['day', 'sunset', 'night']; let exposure = 1;
let streetT = null; const skyline = () => streetT ||= (() => {                // houses, trees and gaps around you, as a blurred band for reflections
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = 1024; c.height = 128; const R = i => { const v = Math.sin(i * 91.7) * 4375.85; return v - Math.floor(v); };
  for (let i = 0, a = 0; a < 1024; i++) { const w = 14 + R(i) * 60, k = R(i + 500), h = 74 + R(i + 900) * (k < .55 ? 40 : 18); if (k < .55) { const l = 150 + R(i + 300) * 100; x.fillStyle = `rgb(${l},${l * .97},${l * .92})`; x.fillRect(a, 128 - h, w, h); x.fillStyle = 'rgba(30,36,44,.75)'; for (let y = 128 - h + 6; y < 82; y += 10) for (let q = a + 4; q < a + w - 6; q += 11) x.fillRect(q, y, 6, 5); } else if (k < .85) { x.fillStyle = `rgb(${34 + R(i) * 20},${50 + R(i) * 22},26)`; for (let j = 0; j < 6; j++) { x.beginPath(); x.ellipse(a + w * (j + .5) / 6, 128 - h * .72, w * .2, h * .3 * (.7 + R(i * 7 + j) * .5), 0, 0, 7); x.fill(); } x.fillRect(a, 128 - h * .7, w, h * .7); } a += w * .9; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t; })();
function bakeEnv(k) {                                                     // what shiny things mirror: the sky with its clouds over pale ground
  const s = new THREE.Scene(), old = env, d = sky.clone(), t = skyOf(k); d.material = sky.material.clone(); d.material.uniforms = { ...sky.material.uniforms, disc: { value: 0 } }; d.position.set(0, 0, 0); s.add(d); const gr = new THREE.Mesh(new THREE.CircleGeometry(5000, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ fog: false, color: new THREE.Color(...t.ground.map((q, i) => q * t.tint[i] * .55)) })); gr.position.y = -60; s.add(gr); const gc = gr.material.color, road = new THREE.Mesh(new THREE.CircleGeometry(230, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ fog: false, color: gc.clone().multiplyScalar(.42) })); road.position.y = -58; s.add(road); s.add(new THREE.Mesh(new THREE.CylinderGeometry(900, 900, 300, 64, 1, true), new THREE.MeshBasicMaterial({ map: skyline(), fog: false, side: THREE.BackSide, transparent: true, color: gc.clone().multiplyScalar(1.7) }))); env = pm.fromScene(s, 0, 1, 7000); scene.environment = env.texture; if (old) old.dispose();
}
function setTime(k) {
  if (!TIMES.includes(k)) k = 'day'; useSky.k = save.time = k; const t = { n: skyOf(k).night }; exposure = skyOf(k).ex; renderer.toneMappingExposure = exposure; uni.night.value = t.n;
  const ready = useSky(k, probe); { const q = probe.sh.coefficients[0]; skyLight.color.setRGB(q.x * .282, q.y * .282, q.z * .282, THREE.LinearSRGBColorSpace); } suns.color(GU.gSun.value, GU.gSunC.value); facSky.sun.value.copy(GU.gSun.value); bakeEnv(k); ready.then(ok => { if (ok) bakeEnv(k); if (W.phone) pm._pingPongRenderTarget?.dispose(); }); shine(t.n); store(); return ready;
}
function shine(n) {                                                       // the lamps, signs and lit windows for this time of day
  if (W.lampMap) W.lampMap.x = 1e9; const t = { n }, on = n > .3; if (W.glow) { W.glow.opacity = t.n * .5; W.glowN.forEach(n => n.m.visible = on); W.beam.visible = on; signs.pool.forEach(m => m.material.emissiveIntensity = t.n * .75); W.txMat.emissiveIntensity = t.n * .85; traffic.forEach(q => q.lights.visible = on); } lights = on;
}
let far = 2600, auto = W.lite ? 0 : 1, post = null, noPost = false;
// Automatic quality: when frames take too long, first a little less resolution, then the lighter settings. When there is room again the resolution comes back.
const pace = { s: 1, t: 0, n: 0, skip: 2, was: 0, calm: 0, wait: 12, up: 0, stuck: 0, rest: 40, from: 1, avg: 16, bad: 0 };
function sharp(s) { pace.s = s; pace.skip = 1; renderer.setPixelRatio(pixels() * s); }
function keepPace(raw) {
  pace.t += raw; if (++pace.n < 45 && (pace.n < 12 || pace.t < 1500)) return; const ms = pace.t / pace.n; pace.t = pace.n = 0; if (pace.skip) { pace.skip--; return; } if (pace.stuck) pace.stuck--;
  pace.bad = ms > 45 ? pace.bad + 1 : 0; if (auto && pace.bad > 1) { pace.bad = pace.was = 0; auto = auto === 1 && ms < 90 ? .5 : 0; quality(); pace.skip = 2; return; }     // far too slow: not one small step after the other, which took a minute
  if (ms > 19.5) {
    if (pace.up && pace.up < 4) pace.wait = Math.min(200, pace.wait * 2); pace.up = pace.calm = 0; const low = auto === 1 ? .7 : .6, idle = pace.was && ms > pace.was * .95;       // idle: fewer pixels did not help last time, so the pixels are not what takes the time
    if (idle) { pace.was = 0; pace.stuck = pace.rest; pace.rest = Math.min(600, pace.rest * 3); if (pace.s !== pace.from) sharp(pace.from); }
    else if (!pace.stuck && pace.s > low + .01) { pace.was = ms; pace.from = pace.s; return sharp(Math.max(low, pace.s * Math.max(.82, Math.min(.93, Math.sqrt(17 / ms))))); }
    if (auto && ms > (auto === 1 ? 24 : 36)) { pace.was = 0; auto = auto === 1 ? .5 : 0; quality(); pace.skip = 2; }
  } else { pace.was = 0; if (pace.up) pace.up++; if (pace.s < 1 && ms < 17.6 && ++pace.calm > pace.wait) { pace.calm = 0; pace.up = 1; sharp(Math.min(1, pace.s * 1.1)); } }
}
const pixels = () => { const q = save.q, low = q === 'low' || (q === 'auto' && auto === 0), mid = q === 'auto' && auto === .5; return Math.min(devicePixelRatio, low || mid ? (W.phone ? 1.2 : 1) : q === 'high' ? 2 : 1.5); };
// With or without shadows, and with or without the picture effects, every shader is another one. A phone would have to build them all at once, right after Drive when the game notices that it is slow,
// and then the browser closes the page. So on phones both are settled when the game loads, and until the next time only the resolution, the distance and how often shadows are drawn change
let fixed = null; const waits = () => W.phone && fixed && (fixed.shade !== (save.q !== 'low') || fixed.post !== (save.q === 'high'));
function setQuality() {
  const q = save.q, low = q === 'low' || (q === 'auto' && auto === 0), mid = q === 'auto' && auto === .5, hi = q === 'high'; if (W.phone) fixed ||= { shade: !low, post: hi }; const shade = W.phone ? fixed.shade : !low; W.quality = low ? .5 : W.phone && !hi ? .7 : 1; far = low ? 1100 : hi ? 3400 : mid ? 1500 : 2000; if (W.phone) far = Math.min(far, hi ? 1800 : 1300);
  if (q !== 'auto') pace.s = 1; renderer.setPixelRatio(pixels() * pace.s); renderer.shadowMap.enabled = shade; suns.pace = W.phone ? low ? 8 : 4 : hi ? 1 : 2; suns.set(shade, W.phone ? [1024, 1024] : hi ? [4096, 2048, 2048] : [2048, 2048, 2048], W.phone ? [20, 85] : [24, 85, 330]); fitShops(); resize();
}
// The panels that hide the whole game. On a phone nothing is drawn behind them, and the canvas keeps its size until they close: the keyboard changes the window several times,
// and each new size makes all the pictures of the graphics card again, when memory is already short
const COVER = ['netP', 'retosP', 'carsP', 'eventP', 'meP', 'catsP'], covered = () => W.phone && COVER.some(id => !$(id).hidden); let sized = '';
function resize() { if (covered()) return; const w = innerWidth, h = innerHeight; if (W.phone && sized === w + 'x' + h) return; sized = w + 'x' + h; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); if (!$('mapP').hidden) drawBig(); }
addEventListener('resize', resize);

// ---------- game state
let signs, lights = false, camMode = 0, mode = 'title', paused = false, foot = null, shop = null, venue = null, quest = null, inside = false, dest = null, guide = null, chal = null, job = null, routeMesh = null, now = 0;
let tuner = null, closet = null, pitSaid = false;                                        // the workshop inside the garages
const figs = s => s.spec || SPECS[s.kind];                                 // the numbers of a car, with its tuning
let multi = null, seat = null, lastCar = null; const cars = []; let me = null;               // cars: every car you can use; me: the one you are in
let radar = null, circuit = null, watch = null; let paint = null, ball = null;                                                          // the beach ball in the stadium
const keys = {}, touch = { x: 0, y: 0, gas: 0, brake: 0, hand: 0, run: 0 }, look = { yaw: 0, pitch: .0, t: 0 };
const PLACES = [['Paphos Castle', [-1078, 1345]], ['Paphos Lighthouse', LAND.light], ['Roman Odeon', LAND.odeon], ['Saranta Kolones', LAND.kolones], ['Tombs of the Kings', LAND.tombs], ['Agia Kyriaki Chrysopolitissa', LAND.chryso], ['Agioi Anargyroi church', [-205, 409]], ['Pafiako Stadium', LAND.stadium], ['Paphos Town Hall', LAND.town], ['Kings Avenue Mall', [-503, 23]], ['I Love Pafos sign', [-304, 1108]], ['Municipal Market', [8, -1375]], ['Paphos General Hospital', [2446, -2512]], ['Harbour Bus Station', [-700, 1070]], ['Municipal Baths beach', [-272, 1153]], ['Konia church', [3522, -2094]], ['Konia square', [3570, -2110]], ['Speed trap: A6 highway', [3174.6, -1621.8]], ['Speed trap: Stadium hill', [1941.7, -17.9]]];

function toast(t, s = 2.6) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), s * 1000); }
function placeOnRoad(x, z, tx, tz) {                                    // a sensible spot on the left-hand lane
  let r = null; for (let k = 0; k < 8 && !r; k++) r = nearRoad(x, z, 5, k); if (!r) return { x, z, th: 0 };
  let dx = r.dx, dz = r.dz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; if (r.e.ow === 2 || (!r.e.ow && tx !== undefined && dx * (tx - x) + dz * (tz - z) < 0)) { dx = -dx; dz = -dz; }
  const o = r.e.w / 4; return { x: r.x + dz * o, z: r.z - dx * o, th: Math.atan2(-dx, -dz) };
}
function addCar(kind, x, z, th, color) {
  const s = newState(kind, x, z, th), c = { s, kind }; if (RIDES[kind]) { c.model = ride(kind); c.g = c.model.group; c.own = true; } else { const m = new THREE.Mesh(W.kindGeo[kind], W.makeCarMat(kind)); m.material.color.set(color); m.castShadow = true; c.g = m; } c.g.rotation.order = 'YXZ'; scene.add(c.g); if (c.own) tuner.wear(c); cars.push(c); poseCar(c); return c;
}
// change your own car for another one, on the spot
function setRide(kind) {
  const c = cars.find(q => q.own); if (chal && (c?.kind !== kind || c.stock)) endChal('Challenge cancelled: you changed cars'); if (c?.stock) { lent = null; c.stock = false; delete save.lent; if (c.kind === kind) tuner.wear(c); } swapRide(kind);
}
// a race where everybody drives the same standard car: yours waits, with its tuning, until the race is over
let lent = null;
function intoStock(kind) { const c = cars.find(q => q.own); if (!RIDES[kind] || c.stock && c.kind === kind) return; if (!lent) save.lent = lent = c.kind; c.stock = true; if (c.kind === kind) tuner.wear(c); else swapRide(kind); }
function leaveStock() { const c = cars.find(q => q.own), k = lent; if (!k || chal) return; lent = null; delete save.lent; c.stock = false; const { wx, wz } = c.s; if (c.kind === k) { tuner.wear(c); store(); } else { swapRide(k); Object.assign(c.s, { wx, wz }); } }
function swapRide(kind) {
  const c = cars.find(q => q.own); save.car = kind; store(); if (!c || c.kind === kind) return; const was = phase; reach('changing cars'); setTimeout(() => phase === 'changing cars' && reach(was), 1500);
  scene.remove(c.g); if (W.phone) forget(c.kind); const { x, z, th } = c.s; c.kind = kind; c.model = ride(kind); c.g = c.model.group; c.wheel = 0; Object.assign(c.s, newState(kind, x, z, th), { kind }); scene.add(c.g); tuner.wear(c); poseCar(c); snd.prepare(kind); if (mode === 'play') toast(RIDES[kind].name); showCars('.ride');
}
// chosen: what the player just picked, .ride or .tints button. The cards are new ones each time, so it is shown here
function showCars(chosen) { for (const id of ['carsL', 'carsT']) cards($(id), save.car, k => { setRide(k); if (openP === 'carsP') closeP(); }, setColour); tints($('netCols'), save.car, setColour); $('netColN').textContent = paintName(save.car); if (chosen) for (const e of document.querySelectorAll(chosen + '[aria-pressed=true]')) pop(e); }
function setColour(i) { if (i === 'mix') { const k = save.car, own = ride(k).mats.paint.color; return mix(paintOf(save.paint[k]) || save.mix || `#${own.getHexString()}`, c => { if (!c) return repaint(k); save.mix = c; const n = COLOURS.findIndex(q => q[1] === c); setColour(n < 0 ? c : n); }, c => preview(k, c)); } if (i < 0) delete save.paint[save.car]; else save.paint[save.car] = i; store(); repaint(save.car); showCars('.tints button'); }
function poseCar(c) {
  const s = c.s; c.g.position.set(s.x, s.y, s.z); if (c.model) { const m = c.model; const D = c.drv; m.driver.group.visible = c === me || !!D; c.g.rotation.set(s.pitch, s.th, s.roll); m.body.rotation.set(s.bp, 0, -s.br); m.pose(s, { wheel: c.wheel, brake: c === me && (inp.brake > .1 && (s.vx > .5 || inp.manual) || inp.hand) || !!D?.brake, hand: c === me && inp.hand, lights: lights && c === me || !!D?.lights, gear: s.back || s.vx < -.5 ? 0 : s.gear + 1, inside: (c === me || !!seat && seat.front && seat.g === c.g && !!foot?.ride) && camMode === 1 && mode === 'play' }); }
  else { c.g.rotation.set(s.pitch + s.bp, s.th, s.roll - s.br); const u = c.g.material.userData.u; u.spin.value = s.spin % 6.28319; u.steer.value = s.steer; u.lamp.value.set(lights && c === me || c.drv?.lights ? 1 : 0, c === me && (inp.brake > .1 && s.vx > .5 || inp.hand) || c.drv?.brake ? 1 : 0, 0, 0); }
}

function along(e, s) { let i = 1; const c = e.cum; while (i < c.length - 1 && c[i] < s) i++; const a = e.p[i - 1], b = e.p[i], l = c[i] - c[i - 1] || 1, t = (s - c[i - 1]) / l; return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, tx: (b[0] - a[0]) / l, tz: (b[1] - a[1]) / l }; }
const angd = (a, b) => { let d = (b - a) % 6.28319; return d > 3.14159 ? d - 6.28319 : d < -3.14159 ? d + 6.28319 : d; };
const flow = () => { const n = Math.round(save.traffic / 3 * (W.phone ? .55 : 1)); return multi ? multi.flow(n) : n; }, crowd = () => save.traffic ? Math.round((save.traffic > 24 ? 62 : 46) * (W.phone ? .42 : W.quality < 1 ? .55 : 1)) : W.phone ? 8 : 12;
function collideCars() {
  if (!me) return; const s = me.s, f = [-Math.sin(s.th), -Math.cos(s.th)];
  const push = (x, z, th, hit, bus) => { const g = [-Math.sin(th), -Math.cos(th)]; for (const a of [-1.2, 0, 1.2]) for (const b of bus ? [-4.6, -3, -1.5, 0, 1.5, 3, 4.6] : [-1.2, 0, 1.2]) { const dx = s.x + f[0] * a - x - g[0] * b, dz = s.z + f[1] * a - z - g[1] * b, d = Math.hypot(dx, dz) || .01; if (d < 1.78) { const nx = dx / d, nz = dz / d; s.x += nx * (1.78 - d) * .6; s.z += nz * (1.78 - d) * .6; hit(nx, nz); return; } } };
  const bump = (nx, nz, ovx = 0, ovz = 0, k = .7) => { const v = (s.wx - ovx) * nx + (s.wz - ovz) * nz; if (v < 0) { s.wx -= nx * v * k; s.wz -= nz * v * k; if (v < -1.5) { s.hit = Math.max(s.hit, -v / 9); s.hs = nx * f[1] - nz * f[0]; } } return v; };
  for (const t of traffic) if (t.e && Math.abs(t.x - s.x) < 9 && Math.abs(t.z - s.z) < 9 && Math.abs(t.g.position.y - s.y) < 2.5) push(t.x, t.z, t.th, (nx, nz) => { const v = bump(nx, nz, -Math.sin(t.th) * t.v, -Math.cos(t.th) * t.v); if (v < 0) { t.kx += nx * v * .7; t.kz += nz * v * .7; t.stun = Math.max(t.stun, 1.8 - v * .12); t.v *= .5; t.yaw = clamp((t.yaw || 0) + (Math.random() - .5) * v * .04, -.4, .4); } }, t.k === 'bus');
  for (const n of W.parkedNear) for (const q of n.live) if (!q.gone && Math.abs(q[0] - s.x) < 6 && Math.abs(q[1] - s.z) < 6) push(q[0], q[1], q[2], (nx, nz) => bump(nx, nz, 0, 0, 1.15));
  for (const c of cars) if (c !== me && Math.abs(c.s.x - s.x) < 6 && Math.abs(c.s.z - s.z) < 6) push(c.s.x, c.s.z, c.s.th, (nx, nz) => bump(nx, nz, 0, 0, 1.15));
  if (!multi.ghosts) for (const c of multi.cars()) if (Math.abs(c.s.x - s.x) < 6 && Math.abs(c.s.z - s.z) < 6) push(c.s.x, c.s.z, c.s.th, (nx, nz) => bump(nx, nz, c.s.wx, c.s.wz, .75));
}

// ---------- on foot
const P = () => foot ? foot : me ? me.s : { x: 0, z: 0 };
function getOut() {
  if (!me || me.s.speed > 3) { toast('Stop the car first'); return; } if (chal) endChal('Challenge cancelled: you left the car'); const s = me.s, l = [-Math.cos(s.th), Math.sin(s.th)]; let x, z; for (const o of [-1.7, 1.7, -2.6, 2.6]) { x = s.x + l[0] * o; z = s.z + l[1] * o; if (!hitWalls(x, z, .5)) break; }
  s.wx = s.wz = s.r = 0; foot = { x, z, y: floorH(x, z, s.y), th: s.th, vy: 0, v: 0, ph: 0 }; look.yaw = s.th; look.pitch = -.12; const c = me; me = null; if (c.loan) handBack(c); else { lastCar = c; poseCar(c); } hero.visible = true; snd.door(false); toast('On foot'); syncTouch();
}
function nearestCar() { let b = null, bd = 3.6; for (const c of cars) { if (c.drv) continue; const d = Math.hypot(c.s.x - foot.x, c.s.z - foot.z); if (d < bd) { bd = d; b = { c }; } } for (const n of W.parkedNear) for (const q of n.live) { const d = Math.hypot(q[0] - foot.x, q[1] - foot.z); if (!q.gone && d < bd) { bd = d; b = { q }; } } const r = multi.lift(foot.x, foot.z, Math.min(3.6, bd + .8));   // a friend's car before a parked one that is just as near
  return r ? { r } : b; }
function getIn() {
  const b = nearestCar(); if (!b || inside) return; if (b.r) return b.r.drive ? driveFriend(b.r) : rideWith(b.r); let c = b.c; if (b.q) { const q = b.q; q.gone = true; c = addCar(KINDN[q[3]], q[0], q[1], q[2], q.color); c.pid = q.id; W.parkedNear.forEach(n => n.x = 1e9); } sitIn(c);
}
function sitIn(c) {
  me = c; foot = null; hero.visible = false; snd.door(true); document.exitPointerLock?.(); look.t = 0; toast(RIDES[c.kind]?.name || { tnote: 'Nissan Note', hatch: 'City hatchback', suv: 'Family SUV', pickup: 'Double-cab pickup', sedan: 'Family saloon', van: 'Delivery van' }[c.kind]); syncTouch();
}
// at the wheel of a friend's car, while nobody else is. You drive a copy of it with the friend's paint and parts; for everybody else the friend's own car moves (multi.js)
let spare = null;
function driveFriend(r) {
  const q = multi.lend(r.ride); if (!q) return; const c = { s: newState(q.kind, q.x, q.z, q.th), kind: q.kind, loan: r.ride };
  if (RIDES[q.kind]) { if (spare?.kind !== q.kind) { if (spare) scrap(spare.m); spare = { kind: q.kind, m: build(q.kind) }; } c.model = spare.m; c.model.driver.wear(myLook()); c.g = c.model.group; c.model.mats.paint.color.set(q.paint); tuner.wearAs(c, q.parts, q.look); } else { const m = new THREE.Mesh(W.kindGeo[q.kind], W.makeCarMat(q.kind)); m.material.color.set(q.paint); m.castShadow = true; c.g = m; }
  c.g.rotation.order = 'YXZ'; scene.add(c.g); cars.push(c); snd.prepare(q.kind); poseCar(c); multi.took(c); sitIn(c); camSnap = true; toast(`You drive ${r.name}'s car`);
}
function handBack(c) { multi.gave(c); cars.splice(cars.indexOf(c), 1); scene.remove(c.g); if (W.phone && spare) { scrap(spare.m); spare = null; } }
function dropLoan() { if (!me?.loan) return; const c = me; me = cars.find(q => q.own) || cars[0]; handBack(c); }   // before something that needs your own car
// straight back into the car you left, however far away it is
const leftCar = () => foot && !foot.ride && !inside ? cars.includes(lastCar) ? lastCar : cars.find(c => c.own) : null;
function backToCar() { const c = leftCar(); if (!c) return; sitIn(c); camSnap = true; updateNear(c.s.x, c.s.z, true); }
// copilot in a friend's car. You still count as on foot, but foot.ride names the car and seat is that car on this screen
function rideWith(r) {
  if (r.full) { toast(r.bed ? 'Every place in that car is taken' : `The seat next to ${r.name} is taken`); return; } if (r.speed > 3) { toast(`${r.name} has to stop first`); return; }
  Object.assign(foot, { ride: r.ride, v: 0, vy: 0 }); seat = multi.seat(r.ride); hero.visible = false; snd.door(true); document.exitPointerLock?.(); if (camMode === 1 && !seat.model) camMode = 0; look.yaw = look.pitch = look.t = 0; camSnap = true; toast(r.ride[2] ? `You are in the back of ${r.name}'s car` : `You are in ${r.name}'s car`); syncTouch();
}
function leaveRide(msg) {
  const s = seat?.s || foot; if (!msg && s.speed > 3) { toast(`Ask ${seat.name} to stop first`); return; } let x = s.x, z = s.z; if (seat) for (const o of [1.7, -1.7, 2.6, -2.6]) { x = s.x - Math.cos(s.th) * o; z = s.z + Math.sin(s.th) * o; if (!hitWalls(x, z, .5)) break; }
  Object.assign(foot, { ride: null, x, z, y: floorH(x, z, s.y), th: s.th, dir: s.th, v: 0, vy: 0 }); seat = null; look.yaw = s.th; look.pitch = -.12; hero.visible = true; snd.door(false); toast(msg || 'On foot'); syncTouch();
}
function updRide() {
  let c = multi.seat(foot.ride); if (c?.taken) { const k = multi.freePlace(foot.ride); if (k !== null) { foot.ride = [foot.ride[0], foot.ride[1], k]; c = multi.seat(foot.ride); } } if (!c || c.taken) return leaveRide(c ? 'Somebody else got in first' : 'That car is gone, so you are on foot'); seat = c; const s = c.s; if (Math.hypot(s.x - foot.x, s.z - foot.z) > 12) camSnap = true; Object.assign(foot, { x: s.x, z: s.z, y: s.y, th: s.th });
  snd.engine(c.rpm, c.load, 0, c.skid, s.speed, c.on, { kind: c.kind, red: SPECS[c.kind]?.red, inside: camMode === 1, running: true });
}
const facing = () => me ? me.s.th : foot?.ride ? foot.th : foot ? look.yaw : 0;
let hero, emotes, clearK = '';
// what you walk on, for the sound of the steps: roads, pavements, squares and the ground along a house are hard; sand, grass and earth are soft
let plots = null; const softFloor = ({ x, z }) => {
  if (inside || W.up(x, z) > .05 || hitWalls(x, z, 2.5)) return false; const r = nearRoad(x, z, 9); if (r && r.k < 3.2) return false;
  plots ||= W.areas.map(a => { const p = ring(a.slice(1)), X = p.map(q => q[0]), Z = p.map(q => q[1]); return { p, soft: ![6, 7, 9, 11].includes(a[0]), x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Z), z1: Math.max(...Z) }; });
  let soft = true; for (const q of plots) if (x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && inPoly(q.p, x, z)) soft = q.soft; return soft;
};
function updFoot(dt) {
  if (paint?.on && !emotes.on) { const run = keys.ShiftLeft || touch.run || pad.hand; paint.walk(foot, dt, (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + touch.x + pad.x, (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - touch.y - pad.y, run); emotes.pose(hero, dt); return; }
  const f = foot; let mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + touch.x + pad.x, my = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - touch.y - pad.y; let m = Math.min(1, Math.hypot(mx, my)); if (m > .1 || keys.Space) emotes.stop(true); if (emotes.held) m = 0; emotes.turn(f, dt); const run = keys.ShiftLeft || touch.run || pad.hand;
  const want = m > .1 ? (run ? 6.4 : 2.6) * m : 0; f.v = lerp(f.v, want, Math.min(1, dt * 9)); if (m > .1) { const a = look.yaw + Math.atan2(-mx, my); f.th += angd(f.th, a) * Math.min(1, dt * 12); f.dir = a; }
  const ox = f.x, oz = f.z, d = f.dir ?? f.th; f.x -= Math.sin(d) * f.v * dt; f.z -= Math.cos(d) * f.v * dt;
  if (inside) { const R = venue.room; f.x = clamp(f.x, R.x + R.x0, R.x + R.x1); f.z = clamp(f.z, R.z + R.z0, R.z + R.z1); f.y = R.y; for (const [a, b, c, d] of R.blocks) { const x = f.x - R.x, z = f.z - R.z, q = [x - a + .3, c + .3 - x, z - b + .3, d + .3 - z], m = Math.min(...q); if (m > 0) { const i = q.indexOf(m); if (i < 2) f.x += i ? m : -m; else f.z += i === 3 ? m : -m; } } }
  else { for (let i = 0; i < 2; i++) { const h = hitWalls(f.x, f.z, .38, f.y); if (h) { f.x += h.nx * h.push; f.z += h.nz * h.push; } } if (!isLand(f.x, f.z) || !W.inMap(f.x, f.z)) { f.x = ox; f.z = oz; } const g = floorH(f.x, f.z, f.y) + W.up(f.x, f.z); f.vy -= 14 * dt; f.y += f.vy * dt; if (f.y <= g || (f.vy <= 0 && f.y < g + .3)) { if (f.vy < -3) snd.land(-f.vy / 9, softFloor(f)); f.y = g; f.vy = 0; if (keys.Space && !emotes.held) f.vy = 4.6; } }
  hero.position.set(f.x, f.y, f.z); hero.rotation.y = f.th; if (f.v < .08 && !f.vy) hero.userData.idle(now); else { const air = f.y > floorH(f.x, f.z, f.y) + W.up(f.x, f.z) + .08 && !inside; hero.userData.move(dt, f.v, air); const p = Math.floor(hero.userData.ph * 2); if (p !== f.step && !air && f.v > .5) snd.foot((f.v - 2) / 4.4, softFloor(f)); f.step = p; } emotes.pose(hero, dt); hero.visible = save.foot !== '1' || emotes.on;
}

// ---------- the harbour bakery: a real door, an interior and deliveries
const ROOM = { x: 0, y: -300, z: 0, x0: -4.4, x1: 4.4, z0: -1.4, z1: 3.9, w: 4.9, d: 4.3, back: -1.9, start: [0, 3.2], cam: 2.1, blocks: [], lamp: [0, 1.6, 18, 9] };
Object.assign(BAKERY, { lamp: [.6, .6, 34, 16], build: buildBakery, atCounter, atExit, desk: [.55, .92, -2.6] }); const ROOMS = { bakery: BAKERY, market: MARKET };   // rooms a quest can lead into, built on the first visit
function buildShop() {
  let best = null; for (const L of W.wallHash.values()) for (const s of L) { const mx = (s[0] + s[2]) / 2, mz = (s[1] + s[3]) / 2, l = Math.hypot(s[2] - s[0], s[3] - s[1]), d = Math.hypot(mx + 560, mz - 960); if (l < 6 || d > 190) continue; let nx = (s[3] - s[1]) / l, nz = -(s[2] - s[0]) / l; const r = nearRoad(mx, mz, 5); if (!r) continue; if (nx * (r.x - mx) + nz * (r.z - mz) < 0) { nx = -nx; nz = -nz; } if (hitWalls(mx + nx * 2, mz + nz * 2, 1.6)) continue; const k = r.d + d * .05; if (!best || k < best.k) best = { k, mx, mz, nx, nz }; }
  const b = best || { mx: -560, mz: 960, nx: 0, nz: 1 }; shop = { x: b.mx + b.nx * 1.1, z: b.mz + b.nz * 1.1, nx: b.nx, nz: b.nz, name: 'Harbour Bakery', room: ROOM }; venue = shop; const ry = Math.atan2(b.nx, b.nz), g = groundH(shop.x, shop.z), box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const sign = (w, h, txt, bg, fg) => { const c = document.createElement('canvas'); c.width = 1024; c.height = 1024 * h / w; const q = c.getContext('2d', { willReadFrequently: true }); q.fillStyle = bg; q.fillRect(0, 0, c.width, c.height); q.fillStyle = fg; q.font = `700 ${c.height * .52}px Saira, Arial`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(txt, 512, c.height * .54, 960); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.Mesh(box(w, h, .1), new THREE.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .25 })); };
  const front = new THREE.Group(); front.add(new THREE.Mesh(merge([[box(1.3, 2.3, .12), '#7b4a28', at(0, 1.15, 0)], [box(1.0, 1.4, .14), '#bfe0ea', at(0, 1.4, 0)], [box(4.6, .08, 1.3), '#d0402f', at(0, 2.65, .6, .22)], [box(1.6, 1.4, .1), '#ffe2a8', at(-1.7, 1.3, 0)], [box(1.6, 1.4, .1), '#ffe2a8', at(1.7, 1.3, 0)]]), new THREE.MeshLambertMaterial({ vertexColors: true }))); const sg = sign(4.6, .8, 'Harbour Bakery', '#8f2f22', '#fff3d8'); sg.position.set(0, 3.35, .1); front.add(sg); front.position.set(b.mx + b.nx * .1, g, b.mz + b.nz * .1); front.rotation.y = ry; scene.add(front);
  const R = [], wall = '#f4e6cb', wood = '#a9713f'; R.push([box(10, .1, 6.4), '#c98d63', at(0, -.05, 1.2)], [box(10, 3.2, .1), wall, at(0, 1.6, -2)], [box(10, 3.2, .1), wall, at(0, 1.6, 4.4)], [box(.1, 3.2, 6.4), wall, at(-5, 1.6, 1.2)], [box(.1, 3.2, 6.4), wall, at(5, 1.6, 1.2)], [box(10, .1, 6.4), '#fbf4e4', at(0, 3.2, 1.2)], [box(7, 1.05, .7), wood, at(0, .52, -.1 + -.2)], [box(7.1, .06, .85), '#f1ece1', at(0, 1.08, -.3)], [box(1.3, 2.2, .14), '#7b4a28', at(0, 1.1, 4.33)], [box(1, 1.2, .16), '#cfeaf5', at(0, 1.45, 4.32)]);
  for (let r = 0; r < 3; r++) { R.push([box(8, .06, .5), wood, at(0, 1.35 + r * .55, -1.7)]); for (let i = 0; i < 17; i++) { const k = (i + r) % 3; R.push([k === 0 ? new THREE.SphereGeometry(.17, 10, 8) : k === 1 ? new THREE.CapsuleGeometry(.09, .3, 4, 8).rotateX(Math.PI / 2) : new THREE.TorusGeometry(.12, .05, 8, 14).rotateX(1.2), ['#c98b45', '#d9a35b', '#b87434'][k], at(-3.8 + i * .475, 1.35 + r * .55 + .17, -1.68, 0, 0, 0, 1, k ? 1 : .7, 1)]); } }
  for (let i = 0; i < 6; i++) R.push([new THREE.CylinderGeometry(.13, .15, .08, 12), ['#e7c17e', '#f3e3c1', '#c77f3b'][i % 3], at(-2.8 + i * .5, 1.15, -.3)]);
  const room = new THREE.Mesh(merge(R), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); room.position.set(ROOM.x, ROOM.y, ROOM.z);
  { const p = room.geometry.attributes, c = p.color, n = p.normal; for (let i = 0; i < c.count; i++) { const k = .72 + .2 * n.getY(i) + .1 * n.getZ(i) + .06 * n.getX(i); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); } } scene.add(room);
  const keeper = person(5); keeper.position.set(1.2, ROOM.y, -1); keeper.rotation.y = Math.PI; scene.add(keeper); shop.lamp = { position: new THREE.Vector3(), intensity: 18, distance: 9, visible: false };
  PLACES.push(['Harbour Bakery', [shop.x, shop.z]]);
}
function enter(r) {
  venue = r; if (r.place) { r.room = ROOMS[r.place]; r.room.live ||= r.room.build(scene); } for (const o of Object.values(ROOMS)) if (o.live) o.live.root.visible = o === r.room; const R = r.room, [lx, lz, li, ld] = R.lamp; shop.lamp.position.set(R.x + lx, R.y + 2.7, R.z + lz); shop.lamp.intensity = li; shop.lamp.distance = ld;
  inside = true; shop.lamp.visible = true; Object.assign(foot, { x: R.x + R.start[0], z: R.z + R.start[1], y: R.y, th: 0, dir: 0 }); look.yaw = 0; look.pitch = -.1;
}
function useAction() {                                                    // what E would do right here
  if (foot?.ride) return null; const p = P(), qa = quest.action(p, foot, inside, venue); if (qa) return qa; if (foot && inside) { if (p.z < 1.3 && !venue.quest) return job ? ['Your order is packed. Off you go', () => { }] : [`Pick up an order`, startJob]; if (venue.quest ? venue.room.atExit(p) : p.z > 2.6) return [venue.quest ? `Leave ${venue.of}` : 'Leave the bakery', () => { inside = false; shop.lamp.visible = false; Object.assign(foot, { x: venue.x + venue.nx * .6, z: venue.z + venue.nz * .6, th: Math.atan2(-venue.nx, -venue.nz), vy: 0 }); foot.y = groundH(foot.x, foot.z); look.yaw = foot.th; guideJob(); }]; return null; }
  if (foot && Math.hypot(p.x - shop.x, p.z - shop.z) < 2.2) return ['Enter the Harbour Bakery', () => enter(shop)];
  if (job && Math.hypot(p.x - job.x, p.z - job.z) < 9 && (!me || me.s.speed < 2)) return [`Hand over: ${job.items}`, deliver]; return null;
}
function startJob() {
  if (quest.on) quest.end();
  let t = null; for (let i = 0; i < 80 && !t; i++) { const e = W.edges[Math.floor(Math.random() * W.edges.length)]; if (e.c !== 4 || !e.n || e.len < 20) continue; const q = along(e, e.len / 2), d = Math.hypot(q.x - shop.x, q.z - shop.z); if (d > 450 && d < 2300 && route(nearNode(shop.x, shop.z), nearNode(q.x, q.z))) t = { x: q.x, z: q.z, d, name: W.names[e.n] }; } if (!t) return;
  const it = ['four koulouria', 'two tahini pies', 'a tray of flaounes', 'six olive pies', 'a warm daktyla loaf'][Math.floor(Math.random() * 5)]; job = { ...t, items: it, left: Math.round(45 + t.d * .13), pay: Math.round(4 + t.d / 260) }; toast(`${it[0].toUpperCase() + it.slice(1)} for ${t.name}. Leave the bakery and drive.`, 5); snd.beep(880);
}
function guideJob() { if (job && !quest.on) setGuide(job.name, job.x, job.z); }
function deliver() { const tip = job.left > 0 ? Math.ceil(job.left / 12) : 0; save.earned += job.pay + tip; tuner.pay((job.pay + tip) * 20); save.orders++; store(); toast(`${tip ? `Delivered. €${job.pay} and a €${tip} tip` : `Delivered late. €${job.pay}, no tip`}. €${(job.pay + tip) * 20} for your garage account`, 4); job = null; clearGuide(); snd.beep(990, .3); }

// a quest starts with the player's own car at the kerb
function questCar(x, z, tx, tz) { dropLoan(); if (foot) { inside = false; shop.lamp.visible = false; foot = null; hero.visible = false; } me = cars.find(c => c.own) || me || cars[0]; const p = placeOnRoad(x, z, tx, tz), o = nearRoad(x, z, 5)?.e.w / 4 - 1.05 || 0; Object.assign(me.s, newState(me.kind, p.x - Math.cos(p.th) * o, p.z + Math.sin(p.th) * o, p.th)); look.t = 0; camSnap = true; syncTouch(); updateNear(p.x, p.z, true); for (const t of traffic) spawnTraffic(t, true); for (const q of people) if (!q.lead) spawnPerson(q, true); }
function showResult(r) {
  const won = r.stars.filter(q => q[1]).length * 1000; if (won) { tuner.pay(won); r.rows.push(['For your garage account', `€${won.toLocaleString('en-GB')}`]); }
  const put = (id, L, f) => { const e = $(id); e.textContent = ''; for (const q of L) e.append(...f(q)); }, el = (t, x, c) => { const e = document.createElement(t); e.textContent = x; if (c) e.className = c; return e; };
  $('questT').textContent = r.title; $('questSay').textContent = r.say; put('questD', r.rows, ([a, b]) => [el('dt', a), el('dd', b)]); put('questS', r.stars, ([t, on]) => [el('li', `${on ? '★' : '☆'} ${t}`, on ? 'on' : '')]); $('questAgain').onclick = () => { closeP(); r.again(); }; openPanel('questP'); $('questAgain').focus({ focusVisible: false });
}

// ---------- guide and world markers
const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 28, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { k: { value: .75 }, c: { value: new THREE.Color('#ff3d8b') } }, vertexShader: 'varying float y;void main(){y=position.y+.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float y;uniform vec3 c;uniform float k;void main(){gl_FragColor=vec4(c,(1.-y)*(1.-y)*k);}' })); pillar.visible = false; scene.add(pillar);
const shopMark = new THREE.Mesh(new THREE.OctahedronGeometry(.45), new THREE.MeshBasicMaterial({ color: 0xffb52e })); scene.add(shopMark);
const rMat = new THREE.MeshBasicMaterial({ color: 0x1f8bff, transparent: true, opacity: .62, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -48, depthWrite: false });
function mark(x, z, r = 7, h = 16) { pillar.visible = true; pillar.scale.set(r, h, r); pillar.position.set(x, groundH(x, z) + h / 2, z); }
function setGuide(name, x, z, pts, cls = 5) { if (name === TRACK.name && !pts) { [x, z] = TRACK.door; cls = 7; } guide = { name, x, z, cls, pts: pts || route(nearNode(P().x, P().z), nearNode(x, z, cls)), at: 0 }; if (!guide.pts) { toast('No road reaches that spot'); guide.pts = [[x, z]]; } drawRoute(true); if (!chal) mark(x, z); }
function clearGuide() { guide = null; pillar.visible = false; if (routeMesh) { scene.remove(routeMesh); routeMesh.geometry.dispose(); routeMesh = null; } }
function drawRoute(force) {                                               // paint the next stretch of the route on the road
  if (!guide || guide.pts.length < 2) return; const p = P(); let b = 0, bd = 1e9; for (let i = 0; i < guide.pts.length; i++) { const d = Math.hypot(guide.pts[i][0] - p.x, guide.pts[i][1] - p.z); if (d < bd) { bd = d; b = i; } }
  if (!chal && bd > 130 && !force && now - (guide.re || 0) > 4) { guide.re = now; const r = route(nearNode(p.x, p.z), nearNode(guide.x, guide.z, guide.cls)); if (r) { guide.pts = r; return drawRoute(true); } } if (b === guide.at && !force && routeMesh) return; guide.at = b;
  const q = []; let l = 0; for (let i = b; i < guide.pts.length && l < 420; i++) { if (q.length) l += Math.hypot(guide.pts[i][0] - q[q.length - 1][0], guide.pts[i][1] - q[q.length - 1][1]); q.push(guide.pts[i]); } if (routeMesh) { scene.remove(routeMesh); routeMesh.geometry.dispose(); routeMesh = null; } if (q.length < 2) return; const u = new Buf(); ribbon(u, q, 1.1, guide.pts.up || .26, [1, 1, 1], 0, 0, P().y); routeMesh = u.mesh(rMat); routeMesh.renderOrder = 6; scene.add(routeMesh);
}
const routeLeft = () => { if (!guide) return 0; let l = Math.hypot((guide.pts[guide.at] || [guide.x, guide.z])[0] - P().x, (guide.pts[guide.at] || [guide.x, guide.z])[1] - P().z); for (let i = guide.at + 1; i < guide.pts.length; i++) l += Math.hypot(guide.pts[i][0] - guide.pts[i - 1][0], guide.pts[i][1] - guide.pts[i - 1][1]); return l; };

// ---------- timed challenges
const CH = [
  { id: 'old', n: 'Harbour to the old town', d: 'Climb Apostolou Pavlou from the bus station to the Town Hall.', w: [[-700, 1070], [363, -880]] },
  { id: 'sea', n: 'Seafront dash', d: 'Poseidonos Avenue, past the beaches and the big hotels.', w: [[-548, 1021], [209, 1358], [1392, 1898]] },
  { id: 'kings', n: 'Tombs of the Kings run', d: 'From Kings Avenue Mall, north along the coast road.', w: [[-523, 170], [-1259, -2299]] },
  { id: 'hill', n: 'Hospital hill climb', d: 'From the stadium up to the General Hospital, the highest point on the map.', w: [[1850, -300], [2300, -2450]] },
  { id: 'loop', n: 'Paphos grand tour', d: 'Harbour, tombs, market, stadium and the seafront, back to the harbour.', w: [[-644, 1009], [-979, -1021], [1, -1308], [1972, -247], [1470, 1972], [-419, 1075]] },
  { id: 'down', n: 'Old town descent', d: 'Downhill all the way, from the Town Hall to the harbour.', w: [[363, -880], [-644, 1009]] },
  { id: 'uni', n: 'University run', d: 'From Kings Avenue Mall down to Neapolis University.', w: [[-523, 170], [740, 1863]] },
  { id: 'stad', n: 'Mall to the stadium', d: 'Across the town, from Kings Avenue Mall to Pafiako Stadium.', w: [[-503, 23], [1850, -300]] },
  { id: 'hdown', n: 'Hospital to the sea', d: 'From the top of the map, past the stadium and down to the big hotels.', w: [[2300, -2450], [1850, -300], [1392, 1898]] },
  { id: 'lap', n: 'City lap', d: 'One long lap: harbour, Kings Avenue Mall, stadium, seafront and back.', w: [[-644, 1009], [-503, 23], [1850, -300], [209, 1358], [-644, 1009]] },
];
CH.push({ id: 'konia', n: 'Dinner in Konia', d: 'Along the A6 and up through Konia to the car park behind the church. The last one there pays for dinner.', friends: true, w: [[2449, -1937, 1], [3400, -1395], [3512, -1295, 5], [3541.7, -2124.4, 7], [3544.6, -2158.4, 7]] });
CH.push({ id: 'pelican', n: 'Race the pelican', d: 'One lap through the town and home along the seafront, against the pelican on his motorbike.', friends: true, line: true });
CH.push({ id: 'beerus', n: 'Beat Beerus', d: 'From the Mansion in Konia down to Caffè Nero in the old town, against Beerus the cat in his tuned Colt. He is the boss.', friends: true, line: true });
CH.push({ id: 'achna', n: 'Achna Speedway race', d: `Everybody drives the same standard car. First one qualifying lap as ghosts, then ${LAPS} laps with the fastest in front. Leave the track in qualifying and you start last.`, friends: true, ring: true });
function chRoute(c) { if (c.pts) return c; if (c.ring) return raceRoute(c); if (c.line) { const D = quest[c.id], T = D.T; Object.assign(c, { pts: Object.assign(T.pts.slice(0, T.end / 2 + 1), { up: .34 }), len: T.end, cum: T.pts.slice(0, T.end / 2 + 1).map((_, i) => i * 2), cps: T.all.map(g => [g.x, g.z, 0]), hit: (i, x, z) => D.through(T.all[i], x, z) }); c.gold = D.C.gold || Math.round(c.len / 16 + 4); c.silver = Math.round(c.gold * 1.22); c.bronze = Math.round(c.gold * 1.55); return c; } const n = c.w.map(q => nearNode(q[0], q[1], q[2] || 3)); c.pts = []; for (let i = 1; i < n.length; i++) { const r = route(n[i - 1], n[i]); if (r) c.pts.push(...(c.pts.length ? r.slice(1) : r)); } c.len = 0; c.cum = [0]; for (let i = 1; i < c.pts.length; i++) c.cum.push(c.len += Math.hypot(c.pts[i][0] - c.pts[i - 1][0], c.pts[i][1] - c.pts[i - 1][1])); c.gold = Math.round(c.len / 16 + 4); c.silver = Math.round(c.gold * 1.22); c.bronze = Math.round(c.gold * 1.55); c.cps = []; const k = Math.max(3, Math.round(c.len / 260)); for (let i = 1; i <= k; i++) c.cps.push(cut(c.pts, c.cum, 0, c.len * i / k).pop()); return c; }
const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
// the start of a race with friends: two columns, on the first stretch of the route where all the cars fit
function gridPlace(c, slot, count) {
  const rows = Math.ceil(count / 2), put = (s0, i) => { const s = s0 + Math.floor(i / 2) * 7, a = cut(c.pts, c.cum, 0, Math.max(.1, s - 2)).pop(), b = cut(c.pts, c.cum, 0, s + 3).pop(), q = cut(c.pts, c.cum, 0, s).pop(), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, side = i % 2 ? -1.4 : 1.7; return { x: q[0] + dz * side, z: q[1] - dx * side, th: Math.atan2(-dx, -dz) }; };
  c.grids ||= {}; if (c.grids[rows] === undefined) { let best = 1e9; for (let s0 = 3; s0 < 120; s0 += 3) { const G = Array.from({ length: rows * 2 }, (_, i) => put(s0, i)); let k = s0 * .02; for (const [i, p] of G.entries()) { const f = [Math.sin(p.th) * 1.4, Math.cos(p.th) * 1.4]; for (const o of [-1, 0, 1]) if (hitWalls(p.x + f[0] * o, p.z + f[1] * o, 1.05)) k += 10; if (i > 1) k += Math.abs(angd(G[i - 2].th, p.th)) * 4 + Math.max(0, 6 - Math.hypot(G[i - 2].x - p.x, G[i - 2].z - p.z)) * 5; } if (k < best) { best = k; c.grids[rows] = s0; } } c.gridK = best; }
  return put(c.grids[rows], slot);
}
function startChal(c, slot = 0, race = null) {                              // race: a multiplayer race, where every player has a place on the grid
  if (c.ring && !race) return toast('This race needs a friend who is free to drive', 4);
  dropLoan(); chRoute(c); if (quest.on) quest.end(); if (foot) { inside = false; shop.lamp.visible = false; const s = cars.find(q => q.own); me = s; foot = null; hero.visible = false; syncTouch(); } job = null;
  const row = Math.floor(slot / 2) * 7, side = slot % 2 ? -1.4 : 1.7, a = row ? cut(c.pts, c.cum, 0, row).pop() : c.pts[0], q = cut(c.pts, c.cum, 0, 9 + row).pop(), dx = q[0] - a[0], dz = q[1] - a[1], l = Math.hypot(dx, dz), p = { x: a[0] + dx / l * 3 + dz / l * side, z: a[1] + dz / l * 3 - dx / l * side, th: Math.atan2(-dx, -dz) }; if (race) Object.assign(p, gridPlace(c, slot, race.g.length));
  if (c.ring) {                                                            // the circuit: a qualifying lap, then the race from the painted grid
    if (race.car) intoStock(race.car); circuit.fresh(); const quali = race.ph === 1, [x, z, th] = quali ? circuit.grid() : circuit.box(slot); Object.assign(me.s, newState(me.kind, x, z, th)); clearGuide(); chal = { c, i: 0, t: 0, cd: 3.99, net: race, quali }; if (!quali) mark(...c.cps[0], 8, 14); look.t = 0; camSnap = true; updateNear(x, z, true); if (quali) toast('Qualifying: one lap. Stay on the track or you start last', 5); return;
  }
  Object.assign(me.s, newState(me.kind, p.x, p.z, p.th)); chal = { c, i: 0, t: 0, cd: 3.99, net: race }; setGuide(c.n, ...c.pts[c.pts.length - 1], c.pts); mark(...c.cps[0], 8, 14); look.t = 0; camSnap = true;
}
function endChal(msg, keep) { chal = null; clearGuide(); if (!keep) leaveStock(); $('count').textContent = ''; if (msg) toast(msg, 4); }
function updChal(dt) {
  const h = chal; if (h.net) { const l = multi.left(h.net); h.cd = l > -1 ? l + 1 + dt : 0; if (!h.cd) $('count').textContent = ''; h.t = Math.max(0, -l - dt); } if (h.cd > 0) { const o = Math.ceil(h.cd - 1); h.cd -= dt; const n = Math.ceil(h.cd - 1); if (n !== o && n < 4) snd.beep(n > 0 ? 520 : 1040, n > 0 ? .15 : .45); $('count').textContent = n > 3 ? '' : n > 0 ? n : 'Go'; if (h.cd <= 0) $('count').textContent = ''; if (n > 0) return; } h.t += dt; if (h.quali) return;
  const q = h.c.cps[h.i]; if (h.c.hit ? h.c.hit(h.i, me.s.x, me.s.z) : Math.hypot(me.s.x - q[0], me.s.z - q[1]) < 13) { h.i++; if (h.i < h.c.cps.length) snd.gate(h.i, h.c.cps.length); if (h.i >= h.c.cps.length) { const t = h.t, b = save.best[h.c.id], m = t <= h.c.gold ? 'Gold' : t <= h.c.silver ? 'Silver' : t <= h.c.bronze ? 'Bronze' : 'Finished'; if (!b || t < b) save.best[h.c.id] = t; const won = { Gold: 5000, Silver: 3000, Bronze: 1500, Finished: 500 }[m]; tuner.pay(won); snd.win(); if (h.net) multi.finish(t); return endChal(`${m}: ${fmt(t)}${!b || t < b ? ', a new best' : `. Your best is ${fmt(b)}`}. You won €${won.toLocaleString('en-GB')}`, true); } mark(...h.c.cps[h.i], 8, 14); }
}
function fillRetos() {
  const L = $('retosL'), F = multi.friends, off = () => { if (chal) endChal(); if (quest.on) quest.end(); }; L.textContent = '';
  { const e = event.card(); if (e) card(e); }
  for (const [n, d, , go, m] of quest.rows()) card({ n, d, ...m, b: 'Start', f: () => { closeP(); go(); } });
  { const c = CH.find(c => c.ring); chRoute(c); const r = card({ id: c.id, n: c.n, d: c.d, km: c.len, best: F ? 'You choose the car for everybody:' : 'Needs at least one friend in your game', b: F ? 'Race friends' : 'Invite friends', f: () => { closeP(); F ? multi.startRace(CH.indexOf(c)) : openPanel('netP'); } }); if (F) { const q = document.createElement('select'); q.setAttribute('aria-label', 'Car for everybody'); for (const k in RIDES) q.append(new Option(RIDES[k].name, k, false, k === (save.raceCar || save.car))); q.onchange = () => { save.raceCar = q.value; store(); }; r.querySelector('button').before(q); } }
  for (const c of CH) { if (c.ring || c.friends && !F) continue; chRoute(c); const t = save.best[c.id]; card({ id: c.id, n: c.n, d: c.d, km: c.len, t: [c.gold, c.silver, c.bronze].map(t => fmt(t).slice(0, -2)), best: t ? `Your best ${fmt(t)}` : 'Not finished yet', badge: t && (t <= c.gold ? 'gold' : t <= c.silver ? 'silver' : t <= c.bronze ? 'bronze' : ''), b: F ? 'Race friends' : 'Start', f: () => { closeP(); if (multi.friends) multi.startRace(CH.indexOf(c)); else startChal(c); } }); }
  { const c = paint.cfg, r = card({ id: 'paintball', n: FIELD.name, d: 'Walk onto the field by the stadium roundabout and you get a paint gun. Three hits, or one on the mask, and you are out for three seconds. Everybody you put out is a point.', s: 'Friends on the field play the same match', best: c.games ? `${c.wins} of ${c.games} matches won, ${c.pts} points in all` : 'Not played yet', badge: c.wins ? 'won' : '', b: paint.on ? 'Back to it' : 'Go there', f: () => { closeP(); if (!paint.on) toField(); } }), b = r.querySelector('button'), pick = (label, list, k) => { const q = document.createElement('select'); q.setAttribute('aria-label', label); for (const [v, t] of list) q.append(new Option(t, v, false, +v === c[k])); q.onchange = () => paint.set(k, +q.value); b.before(q); }; pick('Teams', [[0, 'Everyone for themselves'], [1, 'Blue against Red']], 'mode'); pick('Computer players', [[-1, 'Computer players: automatic'], [0, 'No computer players'], ...[1, 2, 3, 4, 5, 6, 7].map(n => [n, `${n} computer player${n > 1 ? 's' : ''}`])], 'bots'); }
  { const c = quest.cats; card({ id: 'cats', n: 'Hidden cats', d: `${c.of} cats hide around Paphos. Listen for them, get out and stroke them. They unlock a horn, a vinyl and a cat for your roof.`, best: c.n ? `${c.n} of ${c.of} found` : 'None found yet', badge: c.n === c.of ? 'won' : '', b: 'Hints', f: () => openPanel('catsP') }); }
  for (const [n, d, best, km] of circuit.rows()) card({ id: 'circuit', n, d, km, best, b: 'Drive it', f: () => { closeP(); toTrack(); } });
  for (const [n, d, s, g, x, z, m] of radar.rows()) card({ n, d, s, ...m, b: 'Guide me', f: () => { closeP(); off(); job = null; setGuide(g, x, z); } });
  card({ id: 'bakery', n: 'Bakery deliveries', d: 'Walk into the Harbour Bakery, pick up an order and take it to the address while it is warm.', best: `${save.orders} delivered, €${save.earned} earned`, b: 'Guide me', f: () => { closeP(); off(); setGuide('Harbour Bakery', shop.x, shop.z); } });
  filters();
}

// ---------- input
const inp = { steer: 0, gas: 0, brake: 0, hand: 0, nos: 0 }, pad = { x: 0, y: 0, gas: 0, brake: 0, hand: 0, b: [] };
function readPad() { const g = [...(navigator.getGamepads?.() || [])].find(q => q && q.connected); if (!g) { pad.x = pad.y = pad.gas = pad.brake = pad.hand = pad.nos = 0; return; } const d = v => Math.abs(v) < .12 ? 0 : v; pad.x = d(g.axes[0] || 0); pad.y = d(g.axes[1] || 0); pad.gas = g.buttons[7]?.value || 0; pad.brake = g.buttons[6]?.value || 0; pad.hand = g.buttons[0]?.pressed ? 1 : 0; pad.nos = g.buttons[10]?.pressed ? 1 : 0; look.yaw -= d(g.axes[2] || 0) * .045; look.pitch = clamp(look.pitch - d(g.axes[3] || 0) * .03, -1.2, 1); if (d(g.axes[2] || 0)) look.t = 1.5; [[3, 'KeyF'], [2, 'Use'], [8, 'KeyM'], [1, 'KeyC'], ...(me ? [[12, 'KeyV'], [4, 'KeyQ'], [5, 'KeyE']] : [[12, 'Digit1'], [13, 'Digit4'], [14, 'Digit2'], [15, 'Digit5']])].forEach(([i, k]) => { const p = g.buttons[i]?.pressed; if (p && !pad.b[i]) press(k); pad.b[i] = p; }); }
function readInput(dt) {
  const k = (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0), t = k || -clamp(touch.x * 1.25, -1, 1) || -pad.x; inp.steer += clamp(t - inp.steer, -dt * (t ? 4.2 : 6.5), dt * (t ? 4.2 : 6.5));
  const g = Math.max(keys.KeyW || keys.ArrowUp ? 1 : 0, touch.gas, pad.gas), b = Math.max(keys.KeyS || keys.ArrowDown ? 1 : 0, touch.brake, pad.brake), hold = chal && chal.cd > 1 || quest?.hold; inp.gas = hold ? 0 : lerp(inp.gas, g, Math.min(1, dt * 9)); if (g === 0 && inp.gas < .02) inp.gas = 0; inp.brake = hold ? 0 : lerp(inp.brake, b, Math.min(1, dt * 12)); if (b === 0 && inp.brake < .02) inp.brake = 0; inp.hand = keys.Space || touch.hand || pad.hand || hold ? 1 : 0; inp.nos = !hold && (keys.ShiftLeft || keys.ShiftRight || touch.nos || pad.nos) ? 1 : 0;
}
function press(k) {
  if (watch?.on) return watch.key(k);
  if (closet?.on) { if (k === 'Escape' || k === 'KeyO') closeP(); return; }
  if (mode !== 'play') return; if (k === 'Escape') { if (emotes.hide()) return; if (openP) { if (!tuner.on || !tuner.back()) closeP(); } else openPanel('optP'); return; }
  if (tuner.on) return; if (k === 'KeyM') return openP === 'mapP' ? closeP() : openPanel('mapP'); if (k === 'KeyT') return openP === 'retosP' ? closeP() : openPanel('retosP'); if (k === 'KeyJ' && multi.on) return multi.answer(1); if (k === 'KeyN') return openP === 'netP' ? closeP() : openPanel('netP'); if (k === 'KeyO') return closet.open(); if (k === 'KeyG') return openP === 'carsP' ? closeP() : openPanel('carsP'); if (openP) return;
  if (paint?.on && foot && paint.key(k)) return; if (k === 'KeyB') return emotes.toggle(); if (/^(Digit|Numpad)[1-9]$/.test(k)) { if (foot) emotes.start(k.at(-1) - 1); return; }
  if (k === 'KeyF') foot?.ride ? leaveRide() : foot ? getIn() : getOut(); else if (k === 'KeyV') { if (me && !W.phone) { setGears(!save.manual); store(); toast(save.manual ? isTouch ? 'Manual gears' : 'Manual gears. Q down, E up' : 'Automatic gears'); } } else if (k === 'Use' || k === 'KeyE' && useAction()) useAction()?.[1](); else if (k === 'KeyQ' || k === 'KeyE') { if (me && !inp.manual) W.phone || toast(`The gears are automatic. ${isTouch ? 'Choose Manual in the menu' : 'Press V for manual'}`); else if (me && !shiftGear(me.s, k === 'KeyE' ? 1 : -1)) { snd.beep(150, .06); if (k === 'KeyQ' && !me.s.back && !me.s.gear) toast('Slow down below 5 km/h for reverse'); } } else if (k === 'KeyC') { if (foot && !foot.ride) save.foot = save.foot === '1' ? '3' : '1'; else { camMode = (camMode + 1) % 3; if (camMode === 1 && !(me || seat).model) camMode = 2; camSnap = true; } } else if (k === 'KeyL') lights = !lights; else if (k === 'KeyR' && !me) backToCar(); else if (k === 'KeyR') { if (chal?.c.ring) { if (chal.cd <= 1) { const p = circuit.reset() || circuit.grid(); Object.assign(me.s, newState(me.kind, ...p)); camSnap = true; } } else if (chal) { const h = chal, i = h.i ? h.c.cps[h.i - 1] : h.c.pts[0], n = h.c.cps[h.i]; respawn(i, n); } else if (!quest.reset()) { const p = !circuit.timed && circuit.reset(); if (circuit.timed) { Object.assign(me.s, circuit.relaunch(me.s, figs(me.s))); look.t = 0; camSnap = true; updateNear(me.s.x, me.s.z, true); snd.beep(880, .12); } else if (p) { Object.assign(me.s, newState(me.kind, ...p)); camSnap = true; } else respawn(); } }
}
// onto the paintball field on foot; your car waits where it is
function toField() {
  if (chal) endChal(); if (quest.on) quest.end('Quest cancelled'); job = null; dropLoan(); if (foot?.ride) leaveRide('You left the car'); inside = false; shop.lamp.visible = false; if (me) { const s = me.s; Object.assign(s, { wx: 0, wz: 0, r: 0, speed: 0 }); lastCar = me; me = null; poseCar(lastCar); hero.visible = true; }
  foot = { x: FIELD.x, z: FIELD.z - FIELD.hl + 1.2, y: groundH(FIELD.x, FIELD.z - FIELD.hl + 1.2), th: Math.PI, vy: 0, v: 0, ph: 0 }; look.yaw = Math.PI; look.pitch = -.05; clearGuide(); camSnap = true; syncTouch(); updateNear(foot.x, foot.z, true);
}
// onto the circuit in your own car: rolling up to the start line, or standing right at it
function toTrack(line) {
  if (chal) endChal(); if (quest.on) quest.end('Quest cancelled'); job = null; dropLoan(); if (foot?.ride) leaveRide('You left the car'); if (foot) { inside = false; shop.lamp.visible = false; foot = null; hero.visible = false; } me = cars.find(c => c.own) || me || cars[0]; circuit.fresh(); const [x, z, th] = line ? circuit.line() : circuit.grid(); Object.assign(me.s, newState(me.kind, x, z, th)); clearGuide(); look.t = 0; camSnap = true; syncTouch(); updateNear(x, z, true);
}
function respawn(a, n) { const s = me.s, p = a ? placeOnRoad(...a, ...n) : placeOnRoad(s.x, s.z); Object.assign(s, newState(s.kind, p.x, p.z, p.th)); camSnap = true; }
addEventListener('keydown', e => { if (e.target.matches?.('input,select')) { if (e.key === 'Escape') { e.target.blur(); closeP(); } return; } if (/^(Arrow|Space|Tab)/.test(e.code) && !openP && mode === 'play') e.preventDefault(); if (!e.repeat) { keys[e.code] = true; if (e.code === 'KeyH' && !WATCH) snd.horn(true); if (!e.ctrlKey && !e.metaKey) press(e.code); } });
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'KeyH') snd.horn(false); }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; snd.horn(false); });
document.addEventListener('visibilitychange', () => { snd.pauseAudio(document.hidden || paused); if (document.hidden) store(); });
const view = $('view'), ptr = new Map(); view.addEventListener('contextmenu', e => e.preventDefault());
view.addEventListener('pointerdown', e => { ptr.set(e.pointerId, [e.clientX, e.clientY]); try { view.setPointerCapture(e.pointerId); } catch { } if (foot && !foot.ride && e.pointerType === 'mouse') try { view.requestPointerLock?.()?.catch?.(() => { }); } catch { } });
view.addEventListener('pointermove', e => { const lock = document.pointerLockElement === view, o = ptr.get(e.pointerId); if (!lock && !o) return; const dx = lock ? e.movementX : e.clientX - o[0], dy = lock ? e.movementY : e.clientY - o[1]; if (o) ptr.set(e.pointerId, [e.clientX, e.clientY]); const s = e.pointerType === 'touch' ? .0065 : .0032; look.yaw -= dx * s; look.pitch = clamp(look.pitch - dy * s, -1.1, .9); look.t = 2; });
for (const t of ['pointerup', 'pointercancel']) view.addEventListener(t, e => { ptr.delete(e.pointerId); });
view.addEventListener('wheel', e => { camDist = clamp(camDist * Math.exp(e.deltaY * .001), .7, 2.2); }, { passive: true });
// touch
const useTouch = () => { if (document.body.classList.contains('touch')) return; document.body.classList.add('touch'); syncTouch(); }; addEventListener('pointerdown', e => { if (e.pointerType === 'touch') useTouch(); }, true);
function syncTouch() { const f = !!foot; $('touch').hidden = !document.body.classList.contains('touch') || mode !== 'play'; for (const i of ['pGas', 'pBrake', 'pHand', 'pGear']) $(i).hidden = f; $('pRun').hidden = $('pEmo').hidden = $('bEmo').hidden = !f || !!foot.ride; if (!f || foot.ride) emotes?.hide(); if (!inp.manual) $('pGear').hidden = true; $('pNos').hidden = f || !me?.s.spec?.nos; $('stick').hidden = !!foot?.ride; $('pF').textContent = f && !foot.ride ? 'Get in' : 'Get out'; Object.assign(touch, { x: 0, y: 0, gas: 0, brake: 0, hand: 0, run: 0, nos: 0 }); }
{ const s = $('stick'), n = s.firstElementChild, mv = e => { const r = s.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / (R * .8), y = (e.clientY - r.top - R) / (R * .8); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } touch.x = x; touch.y = y; n.style.transform = `translate(${x * 44}px,${y * 44}px)`; }; s.addEventListener('pointerdown', e => { s.setPointerCapture(e.pointerId); mv(e); }); s.addEventListener('pointermove', e => { if (s.hasPointerCapture(e.pointerId)) mv(e); }); for (const t of ['pointerup', 'pointercancel']) s.addEventListener(t, () => { touch.x = touch.y = 0; n.style.transform = ''; });
  const hold = (i, k) => { const b = $(i); b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); touch[k] = 1; }); for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => { touch[k] = 0; if (k === 'gas') touch.hand = 0; }); }; hold('pGas', 'gas'); hold('pBrake', 'brake'); hold('pHand', 'hand'); hold('pRun', 'run'); hold('pNos', 'nos');
  $('pGas').addEventListener('pointermove', e => { if (!$('pGas').hasPointerCapture(e.pointerId)) return; touch.hand = e.clientY < $('pGas').getBoundingClientRect().top - 8 ? 1 : 0; });   // slide the thumb up for the handbrake
  $('pF').onclick = () => press('KeyF'); $('pE').onclick = () => press('Use'); for (const [i, k] of [['pUp', 'KeyE'], ['pDn', 'KeyQ']]) $(i).addEventListener('pointerdown', e => { e.preventDefault(); press(k); }); $('pC').onclick = () => press('KeyC'); }
for (const [i, k] of [['bRetos', 'KeyT'], ['bNet', 'KeyN'], ['bCars', 'KeyG'], ['bMap', 'KeyM'], ['bCam', 'KeyC'], ['bReset', 'KeyR'], ['bBack', 'KeyR'], ['bLap', 'KeyR'], ['bF', 'KeyF'], ['bEmo', 'KeyB'], ['pEmo', 'KeyB'], ['bOpt', 'Escape']]) $(i).onclick = e => { press(k); e.currentTarget.blur(); };
$('goalX').onclick = () => { if (chal) endChal('Challenge cancelled'); else if (quest.on) quest.end('Quest cancelled'); else { job = null; clearGuide(); } };

// ---------- panels
function openPanel(id) { closeP(true); snd.ui('up'); document.exitPointerLock?.(); openP = id; reach(); paused = !multi?.on; snd.pauseAudio(paused); $(id).hidden = false; arrive($(id)); for (const k in keys) keys[k] = false; if (id === 'mapP') openMap(); if (id === 'retosP') fillRetos(); if (id === 'catsP') quest.catsPanel(); if (id === 'netP') { multi.races(); multi.open(); menu.look(); } if (id === 'optP') { fillStats(); pause.open(!!multi?.on, save.secs < 60 ? '' : `${Math.round(save.km)} km driven in ${played()}`); } }
function closeP(next) { if (openP) { $(openP).hidden = true; if (next !== true) { snd.ui('down'); if ($(openP).contains(document.activeElement)) document.activeElement.blur(); } } if (openP === 'tuneP') tuner.leave(); if (openP === 'heroP') closet.leave(); openP = null; reach(); if (W.phone && next !== true) resize(); paused = false; if (mode === 'play') snd.pauseAudio(false); store(); }
document.querySelectorAll('[data-close]').forEach(b => b.onclick = closeP); for (const id of ['retosF', 'tuneT', 'heroT']) glide($(id)); beat($('count'));
// every button clicks, and ticks softly under the mouse. The first touch of the page is what lets a browser make sound
const wake = () => { if (!snd.ready) snd.startAudio(save.vol, W.phone); }, pressable = e => { const b = e.target.closest?.('button,label,select'); return b && !b.disabled && !b.closest('#touch') ? b : null; }; let under = null;
for (const k of ['pointerdown', 'keydown']) addEventListener(k, wake, { once: true, capture: true });
addEventListener('click', e => { if (pressable(e)) snd.ui(); }, true); addEventListener('pointerover', e => { if (e.pointerType !== 'mouse' || document.pointerLockElement) return; const b = pressable(e); if (b && b !== under) snd.ui('click', .3); under = b; });
$('bTime').onclick = e => { const o = ['day', 'sunset', 'night'], k = o[(o.indexOf(save.time) + 1) % 3]; setTime(k); toast({ day: 'Afternoon', sunset: 'Sunset', night: 'Night' }[k]); e.currentTarget.blur(); };
const played = () => { const m = Math.round(save.secs / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
function fillStats() { const L = $('stats'); L.textContent = ''; const z = Object.entries(save.zones).sort((a, b) => b[1] - a[1])[0]; for (const [k, v] of [['Time played', played()], ['Distance driven', `${(save.km).toFixed(1)} km`], ['Top speed', `${Math.round(save.top)} km/h`], ['Favourite area', z ? z[0] : 'None yet'], ['Bakery earnings', `€${save.earned}`]]) { const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; L.append(a, b); } $('oTime').value = save.time; $('oQ').value = save.q; $('oFoot').value = save.foot; $('oTraf').value = save.traffic; $('oVol').value = save.vol; }
$('oTime').onchange = e => setTime(e.target.value); $('oQ').onchange = e => { save.q = e.target.value; auto = 1; run.lite = 0; reach(); quality(true); store(); if (waits()) toast('Shadows and effects change the next time you load the game', 5); }; const setGears = m => { if (W.phone) m = false; else save.manual = m; inp.manual = m; if (m && me?.s.vx < -.5) me.s.back = true; document.body.classList.toggle('manual', m); $('tMan').checked = m; $('oGear').value = m ? '1' : '0'; syncTouch(); }; setGears(!!save.manual); if (W.phone) for (const e of [$('gearT'), $('oGear').parentNode, $('manTip'), $('driftG')]) e.hidden = true;   // phones have automatic gears only; the choice made on a computer stays saved
$('tMan').onchange = e => { setGears(e.target.checked); store(); }; $('oGear').onchange = e => { setGears(e.target.value === '1'); store(); }; $('oFoot').onchange = e => save.foot = e.target.value; $('oTraf').onchange = e => { save.traffic = +e.target.value; makeTraffic(flow()); makePeople(crowd()); }; $('oRush').value = save.rush ? '1' : '0'; $('oRush').onchange = e => { save.rush = e.target.value === '1'; store(); }; $('oVol').oninput = e => { save.vol = +e.target.value; snd.setVol(save.vol); };
for (const k in FILTERS) $('oLook').add(new Option(FILTERS[k].name, k)); if (!FILTERS[save.look]) save.look = 'none'; $('oLook').value = save.look; setFilter(save.look); $('oLook').onchange = e => { save.look = e.target.value; setFilter(save.look); store(); }; $('oLook').parentNode.hidden = W.phone;   // phones draw without post.js
const pause = makePause({ press, touch: isTouch, auto: W.phone });

// ---------- 2D map
const M2 = { base: null, S: W.phone ? 3.5 : 2, view: { x: 0, z: 0, k: .2 } };
const line = (g, p) => p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]));
const unring = a => { const o = [[a[0] / 10, a[1] / 10]]; let x = a[0], z = a[1]; for (let i = 2; i < a.length; i += 2) { x += a[i]; z += a[i + 1]; o.push([x / 10, z / 10]); } return o; };
const RC = [['#f0a34a', 9], ['#f3bb62', 8.5], ['#f6d27c', 8.5], ['#fff', 7.6], ['#fff', 6.4], ['#fff', 6], ['#fff', 5.5], ['#f3efe6', 4], ['#cdb48b', 2.5]];
function mapPaths() { const land = new Path2D(), b = new Path2D(), ar = {}, rd = RC.map(() => new Path2D()), ft = new Path2D(), add = (p, q) => { q.forEach((v, i) => i ? p.lineTo(...v) : p.moveTo(...v)); }; const { G, gx0, gz0 } = W; for (let j = 0; j < W.nz - 1; j++) { let s = -1; for (let i = 0; i <= W.nx - 1; i++) { const on = i < W.nx - 1 && W.mask[j][i] === '1'; if (on && s < 0) s = i; if (!on && s >= 0) { land.rect(gx0 + s * G - .3, gz0 + j * G - .3, (i - s) * G + .6, G + .6); s = -1; } } } const t = W.coastTris; for (let i = 0; i < t.length; i += 6) { land.moveTo(t[i] / 10, t[i + 1] / 10); land.lineTo(t[i + 2] / 10, t[i + 3] / 10); land.lineTo(t[i + 4] / 10, t[i + 5] / 10); land.closePath(); } for (const a of W.areas) { const p = ar[a[0]] ||= new Path2D(); add(p, unring(a.slice(1))); p.closePath(); } for (const q of W.buildings) add(b, unring(q.slice(3))); /* only filled: closing 13,000 rings one by one takes the browser a second */ for (const e of W.edges) add(e.c <= 8 ? rd[e.c] : ft, e.p); M2.paths = { land, b, ar, rd, ft }; }
function paintMap(g, k) { const p = M2.paths; g.fillStyle = '#eee5d2'; g.strokeStyle = '#eee5d2'; g.lineWidth = .8; g.fill(p.land); g.stroke(p.land); for (const a in p.ar) { g.globalAlpha = .55; g.fillStyle = AREA[a]; g.fill(p.ar[a]); } g.globalAlpha = 1; if (k > .16) { g.fillStyle = '#d5c4a8'; g.fill(p.b); } g.lineCap = g.lineJoin = 'round'; const mn = 1.1 / k; if (k > .3) { g.strokeStyle = '#c9b594'; g.lineWidth = 1.4; g.stroke(p.ft); } for (let i = 8; i >= 0; i--) { if (k < .22 && i >= 6) continue; g.strokeStyle = '#9d9078'; g.lineWidth = Math.max(RC[i][1], mn * (i < 3 ? 2.2 : 1)) + 1.4 / k; g.stroke(p.rd[i]); } for (let i = 8; i >= 0; i--) { if (k < .22 && i >= 6) continue; g.strokeStyle = RC[i][0]; g.lineWidth = Math.max(RC[i][1], mn * (i < 3 ? 2.2 : 1)); g.stroke(p.rd[i]); } }
function bakeMini() { const S = M2.S, c = document.createElement('canvas'); c.width = Math.ceil((W.x1 - W.x0) / S); c.height = Math.ceil((W.z1 - W.z0) / S); const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#8fc7da'; g.fillRect(0, 0, c.width, c.height); g.scale(1 / S, 1 / S); g.translate(-W.x0, -W.z0); paintMap(g, .5); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'difference'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'color'; g.fillStyle = '#3d5478'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'lighter'; g.fillStyle = '#101826'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over'; g.setTransform(1 / S, 0, 0, 1 / S, -W.x0 / S, -W.z0 / S); g.lineCap = g.lineJoin = 'round'; for (let i = 7; i >= 0; i--) { g.strokeStyle = i < 4 ? '#dfe6ee' : '#aab6c6'; g.lineWidth = RC[i][1] * (i < 4 ? 1 : .75); g.stroke(M2.paths.rd[i]); } M2.base = c; }
const dot = (g, x, y, r, c) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r + 3, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const arrow = (g, x, y, a, s, c = '#e0357c') => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.strokeStyle = c === '#e0357c' ? '#fff' : '#151c2b'; g.lineWidth = s * .28; g.beginPath(); g.moveTo(0, -s); g.lineTo(s * .75, s * .8); g.lineTo(0, s * .4); g.lineTo(-s * .75, s * .8); g.closePath(); g.stroke(); g.fill(); g.restore(); };
function drawMini() { const c = $('mini'), g = c.getContext('2d'), p = inside ? shop : P(), th = facing(), c0 = me || foot?.ride && seat, k = c0 ? lerp(1.15, .62, clamp(c0.s.speed / 35, 0, 1)) : 1.5; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#26364f'; g.fillRect(0, 0, 360, 360); g.translate(180, 205); g.rotate(th); g.scale(k, k); g.translate(-p.x, -p.z); g.drawImage(M2.base, W.x0, W.z0, M2.base.width * M2.S, M2.base.height * M2.S); if (guide) { g.strokeStyle = '#ffd23e'; g.lineWidth = 7 / k; g.lineJoin = 'round'; g.beginPath(); line(g, guide.pts.slice(guide.at)); g.stroke(); } const w = (x, z, r, col) => dot(g, x, z, r / k, col); w(shop.x, shop.z, 6, '#d98a14'); for (const q of PITS) w(q.x, q.z, 7, '#ffd23e'); if (chal && !chal.quali) w(...chal.c.cps[chal.i], 9, '#e0357c'); else if (guide) w(guide.x, guide.z, 9, '#e0357c'); if (foot && !foot.ride) for (const q of cars) w(q.s.x, q.s.z, 6, '#0b46b8'); w(...ball.dot(), 8, '#ffc91f'); for (const [x, z] of radar.dots()) w(x, z, 7, '#ff5a36'); for (const [x, z, c, n] of multi.dots()) if (!paint.hides(n)) w(x, z, 9, c); arrow(g, p.x, p.z, -th, 17 / k, '#ffd23e'); }
function openMap() { const v = M2.view, p = inside ? shop : P(); v.x = p.x; v.z = p.z; v.k = innerWidth < 700 ? .35 : .5; $('q').value = ''; $('hits').textContent = ''; $('pick').hidden = true; dest = null; drawBig(); }
function drawBig() {
  const c = $('big'), r = Math.min(devicePixelRatio, 2), w = innerWidth, h = innerHeight, v = M2.view; if (c.width !== Math.round(w * r)) c.width = Math.round(w * r); if (c.height !== Math.round(h * r)) c.height = Math.round(h * r); const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#8fc7da'; g.fillRect(0, 0, c.width, c.height); g.setTransform(r * v.k, 0, 0, r * v.k, r * (w / 2 - v.x * v.k), r * (h / 2 - v.z * v.k)); paintMap(g, v.k); if (guide) { g.strokeStyle = '#1f6fe0'; g.lineWidth = 6 / v.k; g.beginPath(); line(g, guide.pts.slice(guide.at)); g.stroke(); }
  g.setTransform(r, 0, 0, r, 0, 0); const X = x => (x - v.x) * v.k + w / 2, Y = z => (z - v.z) * v.k + h / 2, used = [], fits = (x, y, a, b) => { if (x < -a || y < 0 || x > w + a || y > h) return false; for (const u of used) if (Math.abs(u[0] - x) < (u[2] + a) / 2 + 6 && Math.abs(u[1] - y) < (u[3] + b) / 2 + 3) return false; used.push([x, y, a, b]); return true; };
  const txt = (s, x, y, f, c, a = 0) => { g.font = f; const m = g.measureText(s).width; if (!fits(x, y, a ? m * Math.abs(Math.cos(a)) + 12 : m, a ? m * Math.abs(Math.sin(a)) + 12 : 16)) return false; g.save(); g.translate(x, y); g.rotate(a); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = '#fffdf7'; g.lineJoin = 'round'; g.strokeText(s, 0, 0); g.fillStyle = c; g.fillText(s, 0, 0); g.restore(); return true; };
  { g.beginPath(); TRACK.S.forEach((p, i) => i ? g.lineTo(X(p.x), Y(p.z)) : g.moveTo(X(p.x), Y(p.z))); g.closePath(); g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.lineWidth = Math.max(6, 15 * v.k); g.stroke(); g.strokeStyle = '#c4161c'; g.lineWidth = Math.max(3, 9 * v.k); g.stroke(); }
  for (const [n, [x, z]] of PLACES) if (txt(n, X(x), Y(z) - 16, '700 15px Saira, Arial', '#8c1f4e')) dot(g, X(x), Y(z), 4, '#e0357c'); const seen = {}; if (v.k > .3) for (const e of W.edges) { if (!e.n || e.c > (v.k > 1.1 ? 5 : v.k > .6 ? 4 : 3) || e.len * v.k < 40) continue; const q = along(e, e.len / 2), x = X(q.x), y = Y(q.z); if (x < 0 || y < 0 || x > w || y > h) continue; const n = W.names[e.n], s = seen[n] ||= []; if (s.some(u => Math.hypot(u[0] - x, u[1] - y) < 260)) continue; let a = Math.atan2(q.tz, q.tx); if (a > 1.571) a -= Math.PI; if (a < -1.571) a += Math.PI; if (txt(n, x, y, '600 13px Saira, Arial', '#3b3a36', a)) s.push([x, y]); }
  if (v.k > 1.3) for (const q of W.places) if (Math.abs(X(q[1]) - w / 2) < w / 2 && Math.abs(Y(q[2]) - h / 2) < h / 2) txt(q[0], X(q[1]), Y(q[2]), '500 12px Saira, Arial', ['#a03a22', '#1d5fa8', '#3a4a63', '#8c1f4e', '#1f7a5c'][q[3]]);
  if (guide) dot(g, X(guide.x), Y(guide.z), 7, '#1f6fe0'); if (dest) dot(g, X(dest.x), Y(dest.z), 8, '#e0357c'); { const [x, z] = ball.dot(); dot(g, X(x), Y(z), 7, '#ffc91f'); txt('Beach ball', X(x), Y(z) + 20, '700 15px Saira, Arial', '#13223c'); } for (const [x, z, c, n] of multi.dots()) { if (paint.hides(n)) continue; dot(g, X(x), Y(z), 8, c); txt(n, X(x), Y(z) - 18, '700 15px Saira, Arial', '#13223c'); } const p = inside ? shop : P(); arrow(g, X(p.x), Y(p.z), -(foot ? foot.th : me.s.th), 13);
}
let bigT = 0; const redraw = () => { if (!bigT) bigT = requestAnimationFrame(() => { bigT = 0; drawBig(); }); };
{ const c = $('big'), q = new Map(); let mv = 0, pd = 0; const zoom = (f, x, y) => { const v = M2.view, k = clamp(v.k * f, .12, 5), wx = (x - innerWidth / 2) / v.k + v.x, wz = (y - innerHeight / 2) / v.k + v.z; v.x = wx - (x - innerWidth / 2) / k; v.z = wz - (y - innerHeight / 2) / k; v.k = k; redraw(); };
  c.addEventListener('pointerdown', e => { q.set(e.pointerId, [e.clientX, e.clientY]); c.setPointerCapture(e.pointerId); if (q.size === 1) mv = 0; pd = 0; $('q').blur(); }); c.addEventListener('pointermove', e => { const o = q.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; mv += Math.abs(dx) + Math.abs(dy); q.set(e.pointerId, [e.clientX, e.clientY]); if (q.size === 2) { const [a, b] = [...q.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pd) zoom(d / pd, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pd = d; mv = 99; } else { M2.view.x -= dx / M2.view.k; M2.view.z -= dy / M2.view.k; redraw(); } });
  c.addEventListener('pointerup', e => { q.delete(e.pointerId); pd = 0; if (mv < 8) { const v = M2.view, x = (e.clientX - innerWidth / 2) / v.k + v.x, z = (e.clientY - innerHeight / 2) / v.k + v.z; if (!W.inMap(x, z, 0) || !isLand(x, z)) return; const n = PLACES.find(s => Math.hypot(s[1][0] - x, s[1][1] - z) * v.k < 22), r = nearRoad(x, z, 5, 1); choose(n ? n[0] : r?.e.n ? W.names[r.e.n] : 'This spot', n ? n[1][0] : x, n ? n[1][1] : z); } }); c.addEventListener('pointercancel', e => q.delete(e.pointerId)); c.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * .0015), e.clientX, e.clientY); }, { passive: false }); }
function choose(n, x, z, go) { dest = { n, x, z }; $('pickN').textContent = n; const r = route(nearNode(P().x, P().z), n === TRACK.name ? nearNode(...TRACK.door, 7) : nearNode(x, z)); let l = 0; if (r) for (let i = 1; i < r.length; i++) l += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); $('pickD').textContent = r ? `${(l / 1000).toFixed(1)} km by road` : 'No road route'; $('pick').hidden = false; if (go) { M2.view.x = x; M2.view.z = z; M2.view.k = Math.max(M2.view.k, 1.4); } redraw(); }
$('pickGo').onclick = () => { if (chal) endChal(); if (quest.on) quest.end(); job = null; const d = dest; closeP(); setGuide(d.n, d.x, d.z); }; $('pickJump').onclick = () => { if (chal) endChal(); if (quest.on) quest.end('Quest cancelled'); const d = dest; closeP(); if (d.n === TRACK.name) return toTrack(); jump(d.x, d.z); };
function jump(x, z) { if (foot?.ride) leaveRide('You left the car'); const p = placeOnRoad(x, z, x, z); if (foot) { inside = false; shop.lamp.visible = false; foot.x = p.x; foot.z = p.z; foot.y = groundH(p.x, p.z); } else Object.assign(me.s, newState(me.kind, p.x, p.z, p.th)); camSnap = true; updateNear(p.x, p.z, true); if (!multi.on) for (const t of traffic) t.e = null; for (const p of people) p.L = null; for (const t of traffic) spawnTraffic(t, true); for (const p of people) if (!p.lead) spawnPerson(p, true); }
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); let index = null;
$('q').oninput = () => { index ||= [...PLACES.map(p => [p[0], ...p[1], 'Sight']), ...W.names.map((n, i) => { if (!n) return; const e = W.edges.filter(q => q.n === i && q.c <= 7).sort((a, b) => b.len - a.len)[0]; if (!e) return; const q = along(e, e.len / 2); return [n, q.x, q.z, 'Street']; }).filter(Boolean), ...W.places.map(p => [p[0], p[1], p[2], ['Food', 'Shop', 'Hotel', 'Sight', 'Service'][p[3]]])]; const s = norm($('q').value.trim()), H = $('hits'); H.textContent = ''; if (s.length < 2) return; const R = index.filter(q => norm(q[0]).includes(s)).sort((a, b) => norm(a[0]).indexOf(s) - norm(b[0]).indexOf(s)).slice(0, 12); for (const q of R) { const l = document.createElement('li'), b = document.createElement('button'); b.textContent = `${q[0]}, ${q[3].toLowerCase()}`; b.onclick = () => { H.textContent = ''; $('q').value = q[0]; $('q').blur(); choose(q[0], q[1], q[2], true); }; l.append(b); H.append(l); } if (!R.length) { const l = document.createElement('li'); l.textContent = 'Nothing found on this map'; l.style.padding = '10px 16px'; H.append(l); } };

// ---------- HUD
function drawTach() {
  const T = $('tach'), R = foot?.ride && seat; T.style.visibility = foot && !R || me && camMode === 1 ? 'hidden' : ''; $('kF').textContent = $('bF').textContent = foot && !R ? 'Get in' : 'Get out'; if (foot && !R) return; const s = me ? me.s : { ...R.s, rpm: R.on ? R.rpm : 0, kind: R.kind }, q = figs(s) || SPECS.sti; $('nos').hidden = !(me && q.nos); if (me && q.nos) { $('nos').firstElementChild.style.transform = `scaleX(${(s.nos ?? 1).toFixed(3)})`; $('nos').classList.toggle('hot', s.nosOn > .3); }
  $('spd').textContent = Math.round(s.speed * 3.6); $('gear').textContent = R ? '' : inp.manual ? s.back ? 'R' : s.gear + 1 : s.vx < -.5 ? 'R' : s.speed < .4 && !inp.gas ? 'N' : s.gear + 1; $('gear').classList.toggle('man', inp.manual && !R); $('pG').textContent = $('gear').textContent; const f = clamp(s.rpm / q.red, 0, 1), r = $('rev'); r.style.transform = `scaleX(${f.toFixed(3)})`; r.style.background = f > .92 ? '#ff4d3d' : '#ffd23e';
}
function zone(x, z) { const Z = [['Harbour', -850, 1150], ['Kato Paphos', -150, 700], ['Tombs of the Kings', -1200, -1100], ['Kings Avenue', -500, 50], ['Old town (Ktima)', 200, -1000], ['Moutallos', -350, -1450], ['Poseidonos', 700, 1650], ['Geroskipou', 2300, 200], ['Universal', 900, 700], ['Agios Theodoros', 1100, -800], ['Hospital hill', 2200, -2300], ['Chloraka road', -1500, -2200], ['Anavargos', 1100, -2200], ['Konia', 3500, -2150], ['A6 highway', 2950, -1640], ['A6 highway', 3500, -1290], ['Kinyra', 3750, -1000]]; let b, d = 1e9; for (const q of Z) { const e = Math.hypot(q[1] - x, q[2] - z); if (e < d) { d = e; b = q[0]; } } return b; }
let hudT = 0, lastName = '';
function hud(dt) {
  if (watch?.on) return;
  hudT -= dt; if (hudT > 0) return; hudT = .05; const p = inside ? venue : P(), r = nearRoad(p.x, p.z, 6); if (r && r.k < 6 && r.e.n) lastName = W.names[r.e.n]; if (circuit.C.near(p.x, p.z) && circuit.locate(p.x, p.z).d < 30) lastName = TRACK.name; $('streetName').textContent = inside ? venue.name : lastName || 'Paphos'; const z = zone(p.x, p.z); $('area').textContent = z; save.zones[z] = (save.zones[z] || 0) + .05;
  drawMini(); drawTach(); const a = useAction(), n = foot && !foot.ride && !a && !inside && nearestCar(), t = a ? `E  ${a[0]}` : n ? n.r ? (n.r.drive ? `F  Drive ${n.r.name}'s car` : n.r.ride[2] ? `F  Get in the back of ${n.r.name}'s car` : `F  Ride with ${n.r.name}`) : 'F  Get in' : ''; const far = leftCar(); $('bBack').hidden = !far || Math.hypot(far.s.x - foot.x, far.s.z - foot.z) < 25; $('bLap').hidden = !me || !!chal || quest.on || !circuit.lost; $('prompt').hidden = !t; if (t) $('prompt').textContent = isTouch ? t.slice(3) : t; handset?.buttons(now);
  const G = $('goal'), qh = quest.hud(guide ? routeLeft() : 0), show = chal || guide || qh; G.hidden = !show; if (qh) { $('goalT').textContent = qh[0]; $('goalS').textContent = qh[1]; } else if (chal?.quali) { const [a, b] = multi.quali(); $('goalT').textContent = a === 'Qualifying' && circuit.lap ? fmt(circuit.lap.t) : a; $('goalS').textContent = a === 'Qualifying' && circuit.lap ? 'Qualifying, stay on the track' : b; } else if (chal) { $('goalT').textContent = fmt(chal.t); $('goalS').textContent = chal.c.ring ? `${multi.place()}, lap ${chal.c.lap(chal.i)} of ${LAPS}` : `${chal.net ? multi.place() : chal.c.n}, gate ${chal.i + 1} of ${chal.c.cps.length}`; } else if (job && guide) { $('goalT').textContent = job.left > 0 ? fmt(job.left) : 'Late'; $('goalS').textContent = `${job.items} to ${job.name}, ${Math.round(routeLeft() / 10) * 10} m`; } else if (guide) { const l = routeLeft(); $('goalT').textContent = l > 950 ? `${(l / 1000).toFixed(1)} km` : `${Math.round(l / 10) * 10} m`; $('goalS').textContent = guide.name; }
  { const k = G.hidden ? '' : $('goalS').textContent + innerWidth; if (k !== clearK) { clearK = k; const T = $('toast'); T.style.marginTop = 0; const y = T.offsetTop, a = G.offsetTop, b = a + G.offsetHeight; if (k && a < y + 12 && b + 6 > y) T.style.marginTop = b + 6 - y + 'px'; } }   // messages stay clear of the goal panel
}

// ---------- cameras
let camSnap = true, camDist = 1; const cp = new THREE.Vector3(), ct = new THREE.Vector3(), v3 = new THREE.Vector3(); let camYaw = 0;
function camera(dt) {
  let fov = 62, seen = null; if (mode === 'title') { const s = me.s, a = s.th + 2.55 + (calm ? 0 : Math.sin(now * .1) * .5), g = groundH(s.x, s.z); cam.position.set(s.x + Math.sin(a) * 6.2, g + 1.35, s.z + Math.cos(a) * 6.2); cam.lookAt(s.x, g + (innerWidth < innerHeight ? -.4 : .55), s.z); fov = innerWidth < innerHeight ? 70 : 46; handset?.stage(cam); } else if (cam.view?.enabled) cam.clearViewOffset();
  else if (game.shotCam) { const q = game.shotCam; cam.position.set(q.x, groundH(q.x, q.z) + q.eye, q.z); cam.rotation.set(q.pitch || 0, q.yaw, 0, 'YXZ'); }   // a fixed camera for test pictures
  else if (watch?.on && (seen = watch.camera(cam, dt)) !== null) fov = seen;
  else if (foot && paint?.on && !emotes.on && !emotes.swing) fov = paint.camera(cam, dt);
  else if (foot && !(foot.ride && seat)) { const f = foot, d = save.foot === '1' && !emotes.on ? 0 : inside ? venue.room.cam : 3.6 * camDist, yaw = look.yaw + emotes.swing, pitch = look.pitch + emotes.dip; if (d === 0) { cam.position.set(f.x, f.y + 1.62, f.z); cam.rotation.set(look.pitch, look.yaw, 0, 'YXZ'); } else { const cy = Math.cos(pitch), hx = f.x, hy = f.y + 1.55 - .85 * emotes.low, hz = f.z; let x = hx, y = hy, z = hz; for (let i = 1; i <= 8; i++) { const nx = hx + Math.sin(yaw) * cy * d * i / 8, nz = hz + Math.cos(yaw) * cy * d * i / 8; if (inside ? Math.abs(nx - venue.room.x) > venue.room.w - .2 || nz - venue.room.z > venue.room.d - .2 || nz - venue.room.z < (venue.room.back || -venue.room.d) + .2 : hitWalls(nx, nz, .3)) break; x = nx; z = nz; y = hy + .25 - Math.sin(pitch) * d * i / 8; } if (!inside) y = Math.max(y, groundH(x, z) + .3); cam.position.set(x, y, z); cam.rotation.set(pitch, yaw, 0, 'YXZ'); } }
  else { const A = me || seat, s = A.s, F = feelCar(dt, s, save.rush && !calm && mode === 'play'); look.t -= dt; if (look.t <= 0) { look.yaw = lerp(look.yaw, 0, Math.min(1, dt * 4)); look.pitch = lerp(look.pitch, 0, Math.min(1, dt * 4)); }
    if (camMode === 0) { const vd = s.speed > 5 && s.vx > 0 ? s.th + clamp(angd(s.th, Math.atan2(-s.wx, -s.wz)), -.7, .7) * .55 : s.th; camYaw = camSnap ? s.th : camYaw + angd(camYaw, vd) * Math.min(1, dt * 5.5); const a = camYaw + look.yaw, big = A.kind === 'pickup' ? 1.2 : 1, d = (5.3 + s.speed * .028 + F.back) * camDist * big, h = (1.95 + look.pitch * -4) * big; let k = 1; for (let i = 3; i <= 8; i++) if (hitWalls(s.x + Math.sin(a) * d * i / 8, s.z + Math.cos(a) * d * i / 8, .3)) { k = Math.max(.3, (i - 1) / 8); break; } cp.set(s.x + Math.sin(a) * d * k, 0, s.z + Math.cos(a) * d * k); const hy = Math.max(s.y + h, groundH(cp.x, cp.z) + .7); camera.y = camSnap || !isFinite(camera.y) ? hy : lerp(camera.y ?? hy, hy, Math.min(1, dt * 9)); cam.position.set(cp.x, camera.y, cp.z); cam.lookAt(s.x - Math.sin(a) * 2, s.y + 1.0, s.z - Math.cos(a) * 2); fov = 58 + Math.min(18, s.speed * .33); if (s.hit > .3 && !calm && !save.rush) cam.position.y += Math.sin(now * 70) * .04 * s.hit; }
    else { A.g.updateMatrixWorld(true); if (camMode === 1 && A.model) { v3.set(...A.model.eye); A.model.body.localToWorld(v3); } else { v3.set(0, ...(HOOD[A.kind] || [1.2, -1])); A.g.localToWorld(v3); } cam.position.copy(v3); cam.rotation.set(s.pitch + s.bp + look.pitch - (camMode === 1 ? .15 : 0), s.th + look.yaw, s.roll - s.br, 'YXZ'); fov = 70 + Math.min(8, s.speed * .14); } feelCam(cam, camMode !== 0); fov += F.fov * (camMode ? .6 : 1); camSnap = false; }
  { const A = mode === 'play' && save.rush && (me || foot?.ride && seat); fov += speedAmount(dt, A ? A.s.vx ?? A.s.speed : 0, A ? A.s.tow : 0) * 5; }
  if (me && mode === 'play' && !calm) fov += (me.s.tow || 0) * 5;
  const walk = foot && !(foot.ride && seat), near = !walk && mode === 'play' && camMode ? .06 : walk ? .15 : .4; if (Math.abs(cam.fov - fov) > .05 || cam.near !== near) { cam.fov = lerp(cam.fov, fov, walk || mode === 'title' ? 1 : .2); cam.near = near; cam.updateProjectionMatrix(); }
}
// what flies off the tyres (drift.js): your car, friends and race rivals
drift.init(scene, suns.l[0], skyLight, W.phone);
function updSmoke(dt) {
  const L = W.rivals.filter(c => c.s).map((c, i) => ({ id: 'r' + i, kind: c.kind, s: c.s, skid: c.s.skid || 0 }));
  if (me) L.push({ id: 'me', kind: me.kind, s: me.s, skid: me.s.skid, load: me.s.load });
  if (multi?.on) for (const [id, p] of multi.remotes) { const o = p.st, v = o && !p.foot && !p.ride && multi.awake(id) && multi.carBy(p); if (v) L.push({ id, kind: o.kind, s: v.s, skid: o.skid, load: o.load }); }
  drift.update(dt, L, cam, W.quality);
}
antilag.init(scene, v => snd.bang(v)); let farCars = [];
// one beam per headlamp: how far each lamp sits from the middle of the car, and its height
const LAMP = { sti: [.59, .63], cayman: [.59, .67], s2000: [.58, .57], mx5: [.52, .7], colt: [.53, .68], prado: [.59, .93], note: [.52, .76], evo: [.45, .61], gc8: [.53, .61], golfr: [.68, .67], hilux: [.66, 1.05], wagon: [.61, .66] };
// where the bonnet camera sits on cars that are taller or have a shorter bonnet: height and distance ahead of the middle
const HOOD = { mx5: [1.12, -.72], s2000: [1.08, -.92], cayman: [1.14, -1], colt: [1.19, -1.15], note: [1.22, -1.17], prado: [1.45, -1.2], hilux: [1.62, -1.3], suv: [1.33, -1.2], tnote: [1.25, -1.25], pickup: [1.42, -1.5], van: [1.52, -1.9] };
const beams = [-1, 1].map(k => { const l = new THREE.SpotLight(0xffecd0, 0, 130, .37, 1, .45); l.k = k; scene.add(l, l.target); return l; });
// The lamp in a room is made of these two beams, one opened wide upwards and one downwards. Every shader is made for a certain number of lights, so with a light of its own the first visit to the bakery stopped the game for 18 seconds
function bulb({ visible: on, position, intensity, distance }) { for (const l of beams) { l.color.set(on ? 0xffe2b0 : 0xffecd0); Object.assign(l, on ? { angle: Math.PI / 2, penumbra: .01, decay: 2, distance, intensity } : { angle: .37, penumbra: 1, decay: .45, distance: 130 }); if (on) { l.position.copy(position); l.target.position.copy(position).y += l.k; } } }

// ---------- main loop
let last = 0; const H = 1 / 120;
// a recorded lap (replay.js): its car, and what goes on around it. No timing, no challenges and nobody to play with
function showLap() {
  const { lap } = watch, c = { s: newState(lap.k, TRACK.S[0].x, TRACK.S[0].z, 0), kind: lap.k, model: build(lap.k) }; c.g = c.model.group; c.g.rotation.order = 'YXZ'; if (lap.paint) c.model.mats.paint.color.set(lap.paint); c.model.driver.wear(tidy(lap.hero)); tuner.wearAs(c, unpackAll(lap.t));
  for (const o of cars) scene.remove(o.g); cars.length = 0; cars.push(c); me = c; scene.add(c.g); snd.prepare(lap.k); $('hud').hidden = $('touch').hidden = true; clearGuide(); watch.begin(c); poseCar(c); updateNear(c.s.x, c.s.z, true);
}
function tickLap(dt) {
  const d = watch.step(dt), s = me.s; if (d) { now += d; uni.time.value = now; } const w = me.wheel || 0; me.wheel = d ? w + clamp(s.steer * 6 - w, -d * 12, d * 12) : w; me.model.driver.update(d, me.wheel, s, camMode === 1); poseCar(me);
  antilag.update(d, [{ id: 'me', kind: me.kind, s, rpm: s.rpm, load: s.load, red: figs(s).red, al: s.spec?.al, nos: s.nosOn, shift: s.shift > 0, d: 0 }]); if (s.bov) { snd.bov(s.bov); s.bov = 0; }
  snd.engine(s.rpm, s.load, figs(s).turbo * s.boost, s.skid, s.speed, d > 0, { kind: s.kind, red: figs(s).red, exh: s.spec?.loud, nos: s.nosOn, inside: camMode === 1, lim: s.lim, dirt: !s.onRoad, gear: s.back ? -1 : s.gear, shift: s.shift > 0 }); if (d) { updTraffic(d); updPeople(d); W.jets(s.x, s.z, d); updSmoke(d); } listen(dt);
}
function tick(dt) {
  if (watch?.on) return tickLap(dt);
  now += dt; uni.time.value = now; save.secs += dt; readPad();
  draft(dt, me, scene, calm, traffic, W.rivals, multi.ghosts ? [] : multi.cars());
  if (me) { const s = me.s; readInput(dt); surface(s); { const n = Math.max(1, Math.ceil(dt / H)); for (let i = 0; i < n; i++) step(s, inp, dt / n); } collideCars(); if (s.wet) { snd.splash(); if (s.speed > 2) toast('Into the sea. Back to the road you go'); respawn(); } if (s.edge) { s.edge = false; toast('This is the edge of the map'); } if (s.hit > .25 && !s.hw) { snd.crash(s.hit, s.hs || 0); s.hw = 1; } if (s.hit < .1) s.hw = 0; if (s.bov) { if (!antilag.has(s)) snd.bov(s.bov); s.bov = 0; } if (s.pops) { snd.limiter(); s.pops = 0; } save.km += s.speed * dt / 1000; save.top = Math.max(save.top, s.speed * 3.6); snd.engine(s.rpm, s.load, figs(s).turbo * s.boost, s.skid, s.speed, true, { kind: s.kind, red: figs(s).red, exh: s.spec?.loud, nos: s.nosOn, inside: camMode === 1, tow: s.tow, lim: s.lim, dirt: !s.onRoad, rub: s.rub, gear: s.back ? -1 : s.gear, shift: s.shift > 0, vent: !antilag.has(s) }); { const q = chal || me.stock || quest.on || openP ? null : atPit(s.x, s.z); if (!q) pitSaid = false; else if (me.own && s.speed < 9) tuner.open(me, q); else if (!me.own && !pitSaid) { pitSaid = true; toast('They only work on your own cars here'); } } if (me.model) { const w = me.wheel || 0; me.wheel = w + clamp(s.steer * 6 - w, -dt * 12, dt * 12); me.model.driver.update(dt, me.wheel, s, camMode === 1 && mode === 'play'); } poseCar(me); if (chal) updChal(dt); }
  if (antilag.update(dt, [...(me ? [{ id: 'me', kind: me.kind, s: me.s, rpm: me.s.rpm, load: me.s.load, red: figs(me.s).red, al: me.s.spec?.al, nos: me.s.nosOn, shift: me.s.shift > 0, d: 0 }] : []), ...(multi?.on ? farCars : []), ...(quest?.flames?.() || [])]) && me) me.s.boost = Math.max(me.s.boost, .95);
  if (me || foot.ride) emotes.clear(); else { updFoot(dt); snd.engine(800, 0, 0, 0, 0, false); }
  if (multi.on && openP) for (const k in keys) keys[k] = false; multi.update(dt); if (me?.loan) { const w = multi.lost(me.loan); if (w) { me.s.speed = 0; getOut(); toast(w); } } if (foot?.ride) updRide(); updTraffic(dt); updPeople(dt); ball.update(dt); paint.update(dt); radar.update(dt); circuit.update(dt); W.jets(P().x, P().z, dt); if (job) { const a = Math.ceil(job.left); job.left -= dt; const b = Math.ceil(job.left); if (b !== a && b > 0 && b <= 10) snd.clock(b); } quest.update(dt, me, foot, inside); if (inside) venue.room.live?.update(now); if (guide && !chal && !quest.on) { const l = Math.hypot(P().x - guide.x, P().z - guide.z); if (!job && l < 14) { toast(`You have arrived: ${guide.name}`); clearGuide(); snd.beep(990, .25); } } updSmoke(dt); listen(dt);
}
// what there is to hear around you: the traffic, and four times a second the sea, the country and how close the walls stand
const right = new THREE.Vector3(), SIZE = { bus: .72, van: .86, pickup: .92, suv: .95 }; let heardAt = 0;
function listen(dt) {
  const c = cam.position, m = cam.matrixWorld.elements, p = P(), vx = me?.s.wx || 0, vz = me?.s.wz || 0; right.setFromMatrixColumn(cam.matrixWorld, 0); if (!isFinite(c.x + right.x)) return; const room = inside || !!tuner?.on;
  snd.traffic(room ? [] : traffic.filter(t => t.e && Math.abs(t.x - c.x) < 70 && Math.abs(t.z - c.z) < 70).map(t => { const dx = t.x - c.x, dz = t.z - c.z, d = Math.hypot(dx, t.g.position.y - c.y, dz) || .1, wx = -Math.sin(t.th) * t.v - vx, wz = -Math.cos(t.th) * t.v - vz; return { id: t.id, v: t.v, size: SIZE[t.k] || 1, d, pan: (dx * right.x + dz * right.z) / Math.max(d, 4), away: (wx * dx + wz * dz) / d, front: -(dx * m[8] + dz * m[10]), rel: Math.hypot(wx, wz) }; }));
  if ((heardAt -= dt) > 0) return; heardAt = .25; let sea = 0, sx = 0, sz = 0, walls = 0;
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, x = Math.sin(a), z = Math.cos(a); for (const r of [12, 30, 60, 110]) if (!isLand(p.x + x * r, p.z + z * r)) { const k = 1 - r / 150; sea = Math.max(sea, k); sx += x * k; sz += z * k; break; } if (hitWalls(p.x + x * 7, p.z + z * 7, 4, p.y)) walls++; }
  const deck = deckH(p.x, p.z), under = deck !== null && deck > p.y + 2.5; snd.space(room ? .7 : under ? 1 : clamp((walls - 1) / 6, .06, .75)); snd.ambient({ sea, from: (sx * right.x + sz * right.z) / (Math.hypot(sx, sz) || 1), green: clamp(1 - walls / 5, 0, 1), night: uni.night.value > .5, fast: me ? clamp(me.s.speed / 18, 0, 1) : 0, room });
}
let blobs = null; const BM = new THREE.Matrix4(), BS = new THREE.Vector3(), BW = { sti: [1, 1], cayman: [1.03, .98], s2000: [1, .94], mx5: [.97, .9], colt: [.98, .89], prado: [1.1, 1.08], note: [.98, .93], evo: [1.02, .99], gc8: [1.02, .99], golfr: [1.03, .98], hilux: [1.08, 1.17], wagon: [1, 1], hatch: [1, .8], tnote: [.98, .82], sedan: [1, .92], suv: [1.06, .9], pickup: [1.06, 1.04], van: [1.1, 1.05], bus: [1.4, 2.15], bike: [.42, .55] };
function underCars() {
  if (!blobs) { blobs = new THREE.InstancedMesh(W.blobGeo, W.blobMat, 160); blobs.frustumCulled = false; blobs.renderOrder = 6; scene.add(blobs); } let n = 0;
  const put = (o, k) => { if (n < 100 && o.visible) blobs.setMatrixAt(n++, BM.compose(o.position, o.quaternion, BS.set((BW[k] || BW.sti)[0], 1, (BW[k] || BW.sti)[1]))); };
  for (const c of W.rivals) put(c.g, c.kind); if (me && !me.s.air) put(me.g, me.s.kind); for (const t of traffic) put(t.g, t.k); for (const c of multi.cars()) put(c.g, c.kind); for (const p of people) if (n < 159 && p.g.visible) blobs.setMatrixAt(n++, BM.compose(p.g.position, p.g.quaternion, BS.set(.25, 1, .125))); if (foot && !foot.ride && !inside && hero.visible) blobs.setMatrixAt(n++, BM.compose(hero.position, hero.quaternion, BS.set(.25, 1, .125 + .3 * emotes.low))); blobs.count = n; blobs.instanceMatrix.needsUpdate = true;
}
function render(dt) {
  if (tuner?.on) return tuner.render(dt); if (closet?.on) return closet.render(dt); glowU.k.value = .16 + .42 * uni.night.value; showPits(P().x, P().z, far);
  underCars();
  camera(dt); const p = inside ? venue : P(), cx = cam.position.x, cz = cam.position.z; sky.position.copy(cam.position); const g = groundH(p.x, p.z), yaw = foot ? look.yaw + emotes.swing : camMode === 0 && me ? camYaw + look.yaw : me?.s.th ?? 0; suns.update(p.x, g, p.z, -Math.sin(yaw), -Math.cos(yaw)); W.lampMap?.update(renderer, p.x, p.z);
  PLANTS.eye.value.copy(cam.position); eye.copy(cam.position); cellFar.value = save.q === 'high' ? 1e9 : far; PLANTS.time.value = now; PLANTS.lod.value = W.phone ? 32 : W.quality < 1 ? 45 : 72; updateNear(p.x, p.z); W.lod(p.x, p.z); signs.update(p.x, p.z); const F = far; scene.fog.near = F * .22; scene.fog.far = F * 1.25; for (const t of W.tiles.values()) t.mesh.visible = save.q === 'high' || Math.hypot(t.x - cx, t.z - cz) < F; if (W.phone) for (const m of W.farTrees) { const b = m.geometry.boundingSphere; m.visible = Math.hypot(b.center.x - cx, b.center.z - cz) < F * .75 + b.radius; }
  // set a little above the real lamps: asphalt throws light back at the driver, which plain shading leaves out
  bulb(shop.lamp); if (!shop.lamp.visible) for (const l of beams) { if (!lights || !me) { l.intensity = 0; continue; } const s = me.s, n = Math.sin(s.th), c = Math.cos(s.th), [w, h] = LAMP[s.kind] || LAMP.sti, x = l.k * w, X = l.k * (w + 2.6); l.intensity = save.time === 'night' ? 13 : save.time === 'sunset' ? 5.5 : 20; l.position.set(s.x - n * 2.3 + c * x, s.y + h + 1.2, s.z - c * 2.3 - n * x); l.target.position.set(s.x - n * 24 + c * X, s.y - .4 + s.pitch * 21, s.z - c * 24 - n * X); }
  if (W.beam.visible) W.beam.rotation.y = now * .6; shopMark.position.set(shop.x + shop.nx, groundH(shop.x, shop.z) + 4.7 + Math.sin(now * 2) * .15, shop.z + shop.nz); shopMark.rotation.y = now * 1.5; W.tickBoats(now, p.x, p.z); { const A = me || seat; if (A?.model) mirrors(renderer, scene, cam, A.model, camMode === 1 && !(foot && !foot.ride) && W.quality >= 1 && !W.phone); } if (W.phone && !fixed.post) renderer.render(scene, cam); else (post ||= new Post(renderer)).render(scene, cam, exposure, uni.night.value, save.time === 'sunset' ? 1 : 0, W.quality < 1 || save.rush === false || calm || foot || mode !== 'play' || !me ? 0 : shutter(dt, me.s.speed), W.quality < 1 || noPost);
  speedfx(renderer, camMode === 1, W.phone);
}
// An error in one picture must not stop the game. It is kept (localStorage 'paphos-errors') and shown once, so that it can be passed on.
const ERR = 'paphos-errors', told = new Set(); let failed = 0;
function noteError(e, part = '') {
  const at = (e?.stack || '').match(/(\w+\.js[^:]*:\d+:\d+)/)?.[1] || '', k = `${part} ${e?.message || e} ${at}`.trim(); if (told.has(k) || told.size > 20) return; told.add(k); console.error(e);
  try { const L = JSON.parse(localStorage.getItem(ERR)) || []; L.push({ when: new Date().toISOString(), what: k, stack: String(e?.stack || '').slice(0, 700), car: me?.kind, riding: !!foot?.ride, friends: multi?.remotes?.size || 0, secs: Math.round(now) }); localStorage.setItem(ERR, JSON.stringify(L.slice(-8))); } catch { }
  if (mode === 'play' && part) toast(`Something went wrong, the game goes on. Please send this: ${k}`, 12);
}
function safely(part, f) {
  try { f(); return true; } catch (e) { noteError(e, part); if (++failed > 20) { failed = 0; if (foot?.ride) try { leaveRide('You left the car, because something went wrong in it'); } catch (q) { noteError(q, 'ride'); } } return false; }
}
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (t - last) / 1000 || 0), raw = t - last; last = t; if (raw < 400) pace.avg += (raw - pace.avg) * .03; if (openP === 'mapP' && !multi.on || document.hidden) return;
  if (mode === 'play' && save.q === 'auto' && raw < 400 && openP !== 'mapP' && !covered()) keepPace(raw);   // before drawing: a new resolution wipes the canvas, and after drawing that would show as a black flash
  let ok = true; if (mode === 'play' && !paused) { ok = safely('tick', () => tick(dt)); ok = safely('hud', () => { drawRoute(); hud(dt); }) && ok; } else now += dt * .5, uni.time.value = now; if (openP !== 'mapP' && !covered()) ok = safely('draw', () => render(dt)) && ok; if (ok) failed = 0;
}

// ---------- start
renderer.debug.checkShaderErrors = location.hostname === 'localhost';
// shaders are built several at a time in the background: first what is in view, which the start waits for, then the rest of the map and the furnished shop windows
const nap = ms => new Promise(r => setTimeout(r, ms)), lines = o => o.isMesh || o.isPoints || o.isLine || o.isSprite;
function prepare(list, light = scene) {
  const old = renderer.getRenderTarget(); if (!W.phone || fixed.post) { post ||= new Post(renderer); post.resize(); renderer.setRenderTarget(post.rt); }
  renderer.compile({ traverse: f => list.forEach(f), traverseVisible() {} }, cam, light); renderer.setRenderTarget(old);
}
// On a computer every shader is asked for as soon as the first thing that wears it exists, while the town is still being built: the processor's other cores have nothing to do then.
// Shadows have shaders of their own. three.js picks them only while it draws (getDepthMaterial), so the same choice is made here
const asked = new WeakMap(), SHADE = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), BACK_TO_FRONT = [THREE.BackSide, THREE.FrontSide, THREE.DoubleSide], dark = { traverseVisible: f => scene.traverseVisible(f) };
const wears = (o, material) => Object.create(o, { material: { value: material } }), sort = o => [o.isSkinnedMesh, o.isInstancedMesh, !!o.instanceColor, o.isBatchedMesh, o.castShadow].map(Number).join('');
const shade = (o, m) => Object.create(o.customDepthMaterial || SHADE, { id: { value: new THREE.Material().id }, _listeners: { value: undefined, writable: true }, side: { value: m.shadowSide ?? BACK_TO_FRONT[m.side] }, alphaTest: { value: m.alphaTest }, map: { value: m.map }, alphaMap: { value: m.alphaMap } });
function ahead(list) {
  const L = [], D = []; for (let o of list) for (const m of [].concat(o.material)) {
    if (o.userData.still) o = later(o); const k = sort(o); let had = asked.get(m); if (!had) asked.set(m, had = new Set()); if (had.has(k)) continue; had.add(k); L.push(wears(o, m)); if (!o.castShadow || !renderer.shadowMap.enabled) continue;
    D.push(wears(o, shade(o, m)));
  }
  if (L.length) prepare(L); if (D.length) prepare(D, dark); if (L.length) renderer.getContext().flush();                                 // otherwise the browser keeps the order to itself until the next picture
}
// Light has no shadows, and every shader is made for a certain number of them, so all of them are different there. Built when they are needed, they stop the game for 40 seconds on a fast computer. So the game goes on as it is until they are ready
const own = (m, more) => Object.create(m, { id: { value: new THREE.Material().id }, _listeners: { value: undefined, writable: true }, ...more });                                    // a view of a material: the one in use stays as it is
const made = new Set(); let wish = 0; const bare = m => CITY.mats[CITY.rich?.indexOf(m)] || m;
function fitShops() { if (CITY.ready) for (const m of CITY.on) { const from = W.quality < 1 ? CITY.rich : CITY.mats, i = from.indexOf(m.material); if (i >= 0) m.material = (W.quality < 1 ? CITY.mats : CITY.rich)[i]; } }
async function quality(said) {
  const low = save.q === 'low' || save.q === 'auto' && auto === 0, me_ = ++wish; if (W.ahead && renderer.shadowMap.enabled === low && !made.has(low)) {
    if (said) toast(low ? 'Getting the lighter graphics ready' : 'Getting the full graphics ready', 6); const L = [], got = new Set(), lamps = [], A = [], B = []; scene.traverse(o => { if (lines(o)) L.push(o); }); scene.traverseVisible(o => { if (o.isLight && !suns.l.includes(o)) lamps.push(o); });
    for (const l of low ? suns.l.slice(0, 1) : suns.l) lamps.push(Object.create(l, { castShadow: { value: !low } })); const lit = Object.create(scene, { traverseVisible: { value: f => lamps.forEach(f) } }), night = { traverseVisible: f => lamps.forEach(f) };
    for (const o of L) for (let m of [].concat(o.material)) { m = bare(m); const k = sort(o) + m.id; if (got.has(k)) continue; got.add(k); A.push(wears(o, own(m))); if (!low && o.castShadow) B.push(wears(o, shade(o, m))); }
    const was = renderer.shadowMap.enabled, some = (l, t) => { renderer.shadowMap.enabled = !low; try { prepare(l, t); } finally { renderer.shadowMap.enabled = was; } };
    const rest = share(.6); for (const [M, t] of [[A, lit], [B, night]]) for (const q of M) { some([q], t); await rest(); }
    await built(120000); await learn(renderer.info.programs, share(.6));
    if (me_ !== wish) return; made.add(low);                               // something else was chosen in the meantime
  }
  setQuality(); if (me) updateNear(P().x, P().z, true);
}
let orderAt = 0;                                                         // looking through everything takes a while and is asked for at every pause, so it gets a twentieth of the time at most
const order = now => { const t = performance.now(); if (!W.ahead || !now && t < orderAt) return; const L = []; scene.traverse(o => { if (lines(o)) L.push(o); }); ahead(L); const end = performance.now(); orderAt = end + (end - t) * 20; };
// work in the background takes a share of the time of each picture. Not a fixed amount: a slow computer draws few pictures a second, so more has to be done between two of them
const share = k => { let from = performance.now(); return async () => { if (performance.now() - from < pace.avg * k) return; await nap(4); from = performance.now(); }; };
const learn = async (list, rest) => { for (const p of [...list]) if (!p.told) { p.told = 1; p.getUniforms(); p.getAttributes(); await rest?.(); } };
// The workshop and the looks have light of their own, so everything in them needs shaders of its own. They are asked for in the background after the start, and once more when the door opens: whatever is missing then holds up the car on the turntable and not the game
let like = null;
async function fitOut(S, list, gently) {
  if (W.phone) return; const got = new Set(), A = [], P = new Set(); for (const g of list) g.traverse(o => { if (lines(o)) for (const m of [].concat(o.material)) { const k = sort(o) + m.id; if (!got.has(k)) { got.add(k); A.push(wears(o, own(m))); } } });
  if (!like) { like = new THREE.WebGLRenderTarget(4, 4); like.isXRRenderTarget = true; like.texture.colorSpace = THREE.SRGBColorSpace; }                                                 // small, but for the shaders the same as the `stage` those rooms are drawn on
  const rest = gently && share(.4); for (const q of A) { const old = renderer.getRenderTarget(); renderer.setRenderTarget(like); renderer.compile({ traverse: f => f(q), traverseVisible() {} }, cam, S); renderer.setRenderTarget(old); for (const p of renderer.properties.get(q.material).programs.values()) P.add(p); if (rest) await rest(); }
  renderer.getContext().flush(); await built(60000, null, P); await learn(P, rest);
}
async function built(most, tell, which = renderer.info.programs) { const end = performance.now() + most, left = new Set(which), all = left.size; for (;;) { for (const p of left) if (p.isReady()) left.delete(p); tell?.(1 - left.size / all); if (!left.size || performance.now() > end) return !left.size; await nap(15); } }
// without a graphics card the processor draws, so a trial picture costs seconds and has nothing to get ready
const drawsItself = () => { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); return !!x && /swiftshader|llvmpipe|softpipe|basic render/i.test(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)); };
async function warm() {
  camera(.02); cam.updateMatrixWorld(); scene.updateMatrixWorld(); const view = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), seen = [];
  scene.traverseVisible(o => { if (lines(o) && (o.isSprite || !o.frustumCulled || view.intersectsObject(o))) seen.push(o); }); await loading.turn(.4); if (!W.ahead) prepare(seen); await built(10000, f => loading.part(.5 + .3 * f)); if (!W.ahead) return;
  for (const p of [...renderer.info.programs]) { p.getUniforms(); p.getAttributes(); await loading.turn(.8); } if (drawsItself()) return; tryOut(); await drawn(4000); loading.part(.92); for (let i = 0; i < 2; i++) { safely('draw', () => render(.016)); await drawn(2000); }
}
// waits until the graphics card has done everything it was given so far
async function drawn(most) { const gl = renderer.getContext(), s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), end = performance.now() + most; gl.flush(); do await nap(5); while (gl.getSyncParameter(s, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() < end); gl.deleteSync(s); }
// The first time a shader is used the graphics driver finishes it, and that takes far longer than drawing. So behind the loading screen one thing of each kind is drawn, wherever it stands and even if it is still hidden; otherwise the game would stop for each when it first comes into view
function tryOut() {
  const kinds = new Map(), all = [], lamps = new Set(), props = renderer.properties; scene.traverseVisible(o => { if (o.isLight) lamps.add(o); });
  scene.traverse(o => {
    all.push([o, o.visible, o.layers.mask, o.frustumCulled]); if (!lines(o) || Array.isArray(o.material) || !o.geometry?.attributes) return; const m = o.material, A = o.geometry.attributes, n = o.geometry.index?.count || A.position?.count || 0;
    const k = [sort(o), props.get(m).currentProgram?.id, m.side, m.transparent, m.alphaTest > 0, o.customDepthMaterial?.id, ...Object.keys(A).map(q => q + A[q].itemSize + (A[q].array?.constructor.name || A[q].type))].join(), had = kinds.get(k); if (!had || n < had.n) kinds.set(k, { o, n });
  });
  const show = new Set([...kinds.values()].map(q => q.o)), old = renderer.getRenderTarget();
  try {
    for (const [o] of all) { if (!o.isLight) o.visible = true; if (show.has(o)) o.frustumCulled = false; else if (!lamps.has(o)) o.layers.mask = 0; } for (const l of suns.l) l.shadow.needsUpdate = l.castShadow;
    trying = true; lean.on = false; renderer.setRenderTarget(post.rt); renderer.render(scene, cam);
  } catch (e) { noteError(e, 'try'); } finally { trying = false; lean.on = true; renderer.setRenderTarget(old); for (const [o, v, l, f] of all) { o.visible = v; o.layers.mask = l; o.frustumCulled = f; } }
}
async function furnish() {
  if (W.lite) return; if (!W.ahead) await nap(1500); const rest = [], done = new Set(); scene.traverse(o => { if (!W.ahead && lines(o) && !Array.isArray(o.material) && !done.has(o.material)) { done.add(o.material); rest.push(o); } }); for (let i = 0; i < rest.length; i += 3) { while (W.phone && phase !== 'title' && phase !== 'play') await nap(300); prepare(rest.slice(i, i + 3)); await built(1500); }   // a few at a time, so that a small processor keeps cores for driving
  if (!CITY.rich) return;                                                // phones leave the shops as they are
  // Windows needs 18 seconds for this one shader. So only for a computer that keeps up with the game, and not for Light, which leaves the shops as they are too
  if (W.ahead) { await nap(2500); while (W.quality < 1 || save.q === 'auto' && pace.avg > 28) await nap(2000); }
  const poor = CITY.mats, walls = CITY.on.filter(m => poor.includes(m.material)); await built(30000);
  prepare(walls.map(m => Object.create(m, { material: { value: CITY.rich[poor.indexOf(m.material)] } }))); if (W.ahead) { renderer.getContext().flush(); await nap(600); if (me) await tuner.early(me); await closet.early(); } if (!await built(120000)) return;
  for (const m of CITY.rich) { const p = renderer.properties.get(m).currentProgram; p?.getUniforms(); p?.getAttributes(); await nap(30); } CITY.ready = true; fitShops();
}
async function boot() {
  const step = i => { order(true); return loading.step(i); }, turn = f => { order(); return loading.turn(f); }, rest = f => { if (!W.phone) return turn(f); loading.part(f); return nap(40); };                              // a phone can only take back unused memory between two steps, not during one
  const pics = Promise.all([loadSky(W.phone, save.time), loadTextures(W.phone), loadLeaves(W.phone)]); await loadData(loading.part); await step(1); await pics; W.renderer = renderer; W.scene = scene;
  snd.early(RIDES[save.car] ? save.car : 'sti'); if (!W.phone) { setQuality(); W.quality = undefined; setTime(save.time); W.ahead = ahead; }                               // light, sky and shadows decide which shaders there are, so they come before everything that is asked for ahead. While the town is built the quality counts as not known yet, as before
  layLand(); groundMap(W); buildGround(scene); await turn(.7); layTerraces(); await buildHills(scene, W); await step(2); buildRoads(scene); await step(3); const houses = buildBuildings(scene), meanwhile = () => turn(houses.at); await meanwhile();
  // The houses are on their way from another core. Until they are here comes everything that doesn't ask where they stand, first what the player sees at once
  buildStreets(scene); await meanwhile(); if (W.phone) { gather(scene, m => m.userData.still, true); dropSpare(); await rest(.1); }
  if (save.lent) { save.car = save.lent; delete save.lent; } if (!RIDES[save.car]) save.car = 'sti'; colours(save.paint ||= {});
  setLook(save.hero || STANDARD); closet = makeWardrobe({ renderer, fitOut, save, store, calm, beep: snd.beep, openPanel, closeP }); for (const b of ['bHero', 'tHero', 'mHero']) $(b).onclick = () => { $(b).blur(); closet.open(); };
  tuner = makeTuneshop({ renderer, fitOut, scene, save, store, calm, beep: snd.beep, fitted: snd.fitted, setColour, paintName, openPanel, closeP, sound: () => { snd.pauseAudio(false); snd.engine(800, 0, 0, 0, 0, false); snd.traffic([]); snd.ambient({ room: true }); snd.space(.7); }, done: (c, p) => { const o = wayOut(p); Object.assign(c.s, newState(c.kind, o.x, o.z, o.th)); poseCar(c); look.t = 0; camSnap = true; syncTouch(); drawTach(); if (c.s.spec.nos && !save.nosTip) { save.nosTip = 1; store(); toast(document.body.classList.contains('touch') ? 'Hold Nitro for the nitrous' : 'Hold Shift for the nitrous', 5); } } });
  $('pitGo').onclick = () => { const p = nearestPit(P().x, P().z); if (chal) endChal(); if (quest.on) quest.end(); job = null; closeP(); setGuide(p.name, p.x, p.z); }; $('pitJump').onclick = () => { const p = nearestPit(P().x, P().z); if (chal) endChal(); if (quest.on) quest.end('Quest cancelled'); closeP(); if (foot) backToCar(); jump(p.x, p.z); if (me) { const o = wayOut(p); Object.assign(me.s, newState(me.kind, o.x, o.z, o.th + Math.PI)); if (me.own) tuner.open(me, p); } }; hero = avatar(); hero.visible = false; scene.add(hero); onLook(() => wear(hero));
  emotes = makeEmotes({ foot: () => foot, inside: () => inside, yaw: () => look.yaw, toast, ground: (x, z) => floorH(x, z, foot.y) + W.up(x, z), free: (x, z) => isLand(x, z) && !hitWalls(x, z, .3, foot.y), busy: () => quest.on && quest.on.step !== 'fetch' ? 'Your hands are full' : '', watched: () => !!multi?.on && [...multi.remotes.values()].some(p => p.x !== undefined && Math.hypot(p.x - foot.x, p.z - foot.z) < 15) });
  quest = makeQuests({ pay: n => tuner.pay(n), own: () => cars.find(c => c.own), friends: () => !!(multi?.friends ?? multi?.on), cam, places: PLACES, chal: () => chal, paused: () => paused, openP: openPanel, closeP, raceFriends: id => multi.startRace(CH.findIndex(c => c.id === id)), hear: () => { if (!multi?.on) snd.others(quest.heard(), 1); }, scene, save, store, toast, beep: snd.beep, gate: snd.gate, win: snd.win, setGuide: (n, x, z, cls, pts) => setGuide(n[0].toUpperCase() + n.slice(1), x, z, pts, cls), clearGuide, mark, enter, desk: k => { const R = ROOMS[k]; return [R.x + R.desk[0], R.y + R.desk[1], R.z + R.desk[2]]; }, atCounter: p => venue.room.atCounter(p), hero: () => hero, dimMark: p => { pillar.material.uniforms.k.value = p ? .75 * clamp((Math.hypot(p.x - pillar.position.x, p.z - pillar.position.z) - 4) / 14, 0, 1) : .75; }, now: () => now, touch: () => document.body.classList.contains('touch'), placeCar: questCar, stopOthers: () => { if (chal) endChal(); job = null; }, result: showResult }); quest.build(); await meanwhile(); mapPaths(); bakeMini(); await meanwhile(); const kept = window.claude?.hot?.data, a = kept?.x !== undefined ? kept : placeOnRoad(-690, 1080, -400, 1100); me = addCar(save.car, a.x, a.z, a.th); showCars(); poseCar(me); order(true); makePeople(crowd(), scene); await meanwhile(); buildHarbour(scene); await meanwhile(); await buildModels(meanwhile); await seatGuests(meanwhile);
  await houses.done(turn); prepareLots(); await step(4); buildProps(scene); await turn(.5); buildFurniture(scene); await rest(.55); buildDoors(scene); buildLandmarks(scene); greenery(scene); await rest(.65); buildScrub(scene, siteMap()); await rest(.75); buildPits(scene); buildCircuit(scene); buildPark(scene); const oldPaint = []; buildField(scene, (...a) => oldPaint.push([...a.slice(0, 3), a[3].clone(), ...a.slice(4)])); PLACES.push([FIELD.name, [FIELD.x, FIELD.z]]); PLACES.push([PARK.name, [PARK.x, PARK.z]], [TRACK.name, [TRACK.S[0].x, TRACK.S[0].z]]); PLACES.unshift(PLACES.pop()); for (const q of PITS) PLACES.push([q.name, [q.x, q.z]]); signs = new Signs(scene); buildJets(scene); W.lampMap = new Lamps([...W.lamps, ...W.lamps2], W.shopWalls); await step(5); buildShop(); W.quality = W.phone ? .7 : 1;
  await rest(.2); multi = makeMulti({ paint: t => paint?.pack(t) || null, emote: t => emotes.pack(t), lap: () => circuit?.pack() || null, cats: quest.cats.of, catSign: () => quest.cats.sign(), roof: quest.cats.rideOn, tune: c => tuner.of(c), raceOver: leaveStock, raceCar: () => RIDES[save.raceCar] ? save.raceCar : save.car, carName: k => RIDES[k]?.name || k, fmt3: lapTime, colour: () => paintHex(save.car), scene, cam, save, store, toast, fmt, CH, chRoute, inp, beep: snd.beep, owns: k => Object.hasOwn(RIDES, k), model: k => Object.hasOwn(RIDES, k) ? ride(k) : null, parts: c => tuner.of(c), pose: poseCar, me: () => me, foot: () => foot, inside: () => inside, cars: () => cars, pos: () => inside ? venue : P(), lights: () => lights, night: () => uni.night.value, chal: () => chal, endChal, openP: () => openP, openPanel, closeP, startRace: startChal, ball: () => ball?.pack() || null, horn: () => !!keys.KeyH, sounds: (L, n = 3) => { farCars = L.filter(q => q.s && SPECS[q.kind]).map(q => ({ ...q, red: SPECS[q.kind].red })); snd.others([...L, ...quest.heard()], n + 1); }, prepare: snd.prepare, inCab: () => camMode === 1 && mode === 'play', back: d => { const s = me.s, p = placeOnRoad(s.x + Math.sin(s.th) * d, s.z + Math.cos(s.th) * d, s.x, s.z); Object.assign(s, newState(s.kind, p.x, p.z, p.th)); camSnap = true; }, flow });
  circuit = makeCircuit({ me: () => me, inp, save, store, toast, beep: snd.beep, multi: () => multi, names: k => RIDES[k]?.short || 'Another car', racing: () => !!chal, lapped: l => { multi?.qualified(l.dirty ? -1 : l.t); event.lap(l, me); }, started: () => event.started(), event: () => event.place(), strayed: () => multi?.qualified(-1), hidden: () => !!chal && !chal.c.ring || quest.on || inside });
  radar = makeRadar({ scene, me: () => me, save, store, calm, snd });
  ball = makeBall({ scene, me: () => me, foot: () => foot, cars: () => cars, multi: () => multi, inside: () => inside, pos: P, night: () => uni.night.value, beep: snd.beep, bonk: snd.bonk });
  paint = makePaintball({ scene, cam, look, keys, view: $('view'), foot: () => foot, inside: () => inside, multi: () => multi, hero: () => hero, emotes: () => emotes, openP: () => openP, pos: P, first: () => save.foot === '1', trigger: () => pad.gas > .4, isTouch: () => document.body.classList.contains('touch'), calm, save, store, toast, beep: snd.beep, snd, pay: n => tuner.pay(n), guided: () => { if (guide?.name === FIELD.name) clearGuide(); }, hush: () => { $('toast').classList.remove('on'); emotes.hide(); emotes.clear(); } }); for (const q of oldPaint) paint.splat(...q);
  buildLife(scene, { multi: () => multi.on ? multi : null, pos: P, me: () => me, foot: () => foot?.ride ? null : foot, inside: () => inside, cars: () => multi.on ? [...cars, ...multi.cars()] : cars, night: () => uni.night.value, cam: () => { const d = cam.getWorldDirection(v3); return { x: cam.position.x, z: cam.position.z, fx: d.x, fz: d.z }; } }); await rest(.25); gather(scene, m => m.userData.still, W.phone); dropSpare(); await rest(.3); makeTraffic(flow()); await turn(.35); for (const t of traffic) spawnTraffic(t, true); for (const p of people) spawnPerson(p, true); if (W.ahead) shine(uni.night.value); else setTime(save.time); setQuality(); updateNear(me.s.x, me.s.z, true); resize(); window.claude?.hot?.snapshot?.(() => ({ x: (me || cars[0]).s.x, z: (me || cars[0]).s.z, th: (me || cars[0]).s.th }));
  order(true); await warm(); made.add(!renderer.shadowMap.enabled); loading.done(); $('start').disabled = false; reach('title'); if (died) $('loadMsg').textContent = `Last time the phone closed the game (${died}). It now uses lighter graphics.`; if (back) $('loadMsg').textContent = `${died ? $('loadMsg').textContent + ' ' : ''}Drive takes you back to your friends' game ${back.code.toUpperCase()}.`; if (!document.activeElement?.closest('#menu')) $('start').focus({ focusVisible: false, preventScroll: W.phone }); requestAnimationFrame(frame); setTimeout(() => snd.prepare(save.car), 300); furnish();
}
$('start').onclick = () => { if (mode !== 'title') return; mode = 'play'; reach('starting'); setTimeout(() => reach('play'), 8000); $('title').hidden = true; $('hud').hidden = false; if (isTouch) document.body.classList.add('touch'); syncTouch(); snd.startAudio(save.vol, W.phone); camSnap = true; $('start').blur(); if (watch) return showLap(); setTimeout(() => $('keys').style.opacity = 0, 14000); setInterval(store, 15000);
  // connect after the first pictures: they can hold up a slow phone for so long that the server gives up waiting
  const to = menu.wish, join = r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => multi.go(false, r)))); if (to) { $('netName').value = save.name || ''; if (to.open) openPanel('netP'); else join(to); } else if (back) { jump(back.x, back.z); $('netName').value = back.name === 'Driver' ? '' : back.name; join(back); } setInterval(keepBack, 3000);
};
showCredit($('title').firstElementChild);
const handset = W.phone ? makeHandset({ me: () => me, foot: () => foot, inp, timed: () => circuit.timed && !chal, near: () => !!foot && !inside && !!nearestCar(), act: useAction, press, closeP }) : null;
// the games anybody can join and what is new, beside the start button while the city loads. A game picked too early is joined as soon as the city stands
// the event for the fastest lap. From the start screen its button begins the game first
let andThen = null; const event = makeEvent({ save, store, toast, names: k => RIDES[k]?.short || 'Another car', tune: c => packAll(c.tuned || tuner.of(c)), looks: () => ({ paint: paintHex(save.car), hero: myLook() }), openP: () => openP, openPanel, closeP, user: () => account?.name, drive: () => toTrack(true), start: f => { if (mode !== 'title') return f(); if ($('start').disabled) { andThen = f; $('loadMsg').textContent = 'The event opens as soon as the city is ready.'; } else { $('start').click(); f(); } } });
account = makeAccount({ save, store, toast, openPanel, closeP, watching: !!WATCH, event: () => event.look(), changed: () => { const c = cars.find(q => q.own); if (c?.model && !tuner?.on) tuner?.wear(c); } });
const menu = makeMenu({ save, store, playing: () => mode !== 'title', inLobby: () => openP === 'netP' && !multi.on, go: r => { if (mode !== 'title') multi.go(false, r); else if (!$('start').disabled) $('start').click(); } });
// /?replay=12 shows a recorded lap instead of the game. It waits for the button, because a browser gives no sound before the first click
async function openLap() {
  const b = $('start'), said = $('loadMsg'); document.body.classList.add('watching'); b.disabled = true; try { const lap = await fetchLap(WATCH); watch = makeReplay(lap, { inp, look, name: RIDES[lap.k].name, view: (m, rush) => { camMode = m; save.rush = rush && fast; }, snap: () => { camSnap = true; }, time: () => setTime(TIMES[(TIMES.indexOf(save.time) + 1) % 3]) }); b.textContent = 'Watch the lap'; said.textContent = `${lap.name}, ${lapTime(lap.ms / 1000)} with the ${RIDES[lap.k].name}. Space stops and goes on, C changes the camera, L the light, H hides the buttons.`; b.disabled = false; b.focus({ focusVisible: false }); } catch (e) { b.textContent = 'No replay'; said.textContent = e.message; }
}
const fast = save.rush; boot().then(() => { if (WATCH) return openLap(); if (menu.wish || andThen) $('start').click(); andThen?.(); }).catch(e => { console.error(e); loading.done(); $('start').textContent = 'The game could not load'; $('loadMsg').textContent = /WebGL/i.test(e.message) ? 'This browser has 3D graphics (WebGL) turned off.' : `Reload the page to try again. (${e.message})`; });
export const game = { fell, event, account, get circuit() { return circuit; }, get watch() { return watch; }, toTrack, gridPlace, W, scene, cam, renderer, cars, traffic, people, look, keys, inp, tick, render, hud, jump, press, startChal, CH, chRoute, setTime, setGuide, clearGuide, useAction, camera, save, lifeStats, get signs() { return signs; }, lean, get me() { return me; }, get foot() { return foot; }, get chal() { return chal; }, get job() { return job; }, get shop() { return shop; }, get quest() { return quest; }, get openP() { return openP; }, get emotes() { return emotes; }, get camMode() { return camMode; }, get driver() { return cars.find(c => c.own)?.model.driver; }, setRide, closeP, get tuner() { return tuner; }, get closet() { return closet; }, get hero() { return hero; }, get guide() { return guide; }, get multi() { return multi; }, get ball() { return ball; }, get paint() { return paint; }, toField, get radar() { return radar; }, antilag, drift, get inside() { return inside; }, get seat() { return foot?.ride ? seat : null; }, snd, stop() { window.requestAnimationFrame = () => 0; } };
if (location.hostname === 'localhost') window.game = game;
