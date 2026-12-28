// Plays a recorded lap in the real game, for watching it and for making videos: /?replay=<number of the lap>. Only the owner can open one, because the trace comes from /admin (server/stats/race.js).
// The car is moved by its trace (telemetry.js) and not by physics.js. Everything else, the sound, the smoke and the light, goes on as if somebody drove it. While a lap is shown nothing is saved and nothing is sent.
import { SPECS, surface } from './physics.js';
import { floorH, hitWalls, groundH, isLand } from './world.js';
import { C, locate, lapTime } from './circuit.js';
import { HALF } from './track.js';
import { unpack, fromWay, sample, HAND, ROAD, SHIFT, LIMIT } from './telemetry.js';

export const wanted = (() => { const n = +new URLSearchParams(location.search).get('replay'); return Number.isSafeInteger(n) && n > 0 ? n : 0; })();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, H = 1 / 120, el = (t, x, c) => { const e = document.createElement(t); if (x !== undefined) e.textContent = x; if (c) e.className = c; return e; };
const VIEWS = [['mix', 'Mixed'], ['track', 'Trackside'], ['air', 'Helicopter'], ['chase', 'Behind'], ['front', 'In front'], ['cab', 'Inside'], ['hood', 'Bonnet']], CUTS = ['track', 'track', 'chase', 'track', 'air', 'track', 'front', 'track', 'hood'], SPOTS = 14, SPEEDS = [.25, .5, 1];

// what the server has about a lap: { id, name, ms, car, parts, k, t, s, c or w, paint, hero }
export async function fetchLap(id) {
  const r = await fetch(`./admin/race/trace?id=${id}`).catch(() => null); if (!r) throw new Error('No connection. Load the page again.');
  if (r.status === 401) throw new Error('Sign in at /admin first, then load this page again.'); if (!r.ok) throw new Error('This lap has no replay.'); return r.json();
}

// G: inp, look, view(mode, rush) (sets the camera of the game), snap(), time() (next time of day), rush (speed effects are on)
export function makeReplay(lap, G) {
  const T = lap.c ? unpack(lap.c) : fromWay(lap.w), end = lap.ms / 1000, q = {}, M = { lap, on: false, t: 0, speed: 1, playing: true, view: 'mix', car: null }; let snap = true, cut = '', spots = null, near, hide = 0, air = null, eye = null;
  if (!T) throw new Error('This replay can not be read.');

  // ---------- the car
  // A lap that only has its path: the gear and the revs that this car would have at that speed
  function guess(s, c) { const v = Math.abs(s.vx) / c.R * 9.549 * c.fin; let g = c.gears.findIndex(r => r * v < c.red * .92); if (g < 0) g = c.gears.length - 1; q.gear = g; q.rpm = Math.max(c.idle, v * c.gears[g]); q.gas = s.ax > -.5 ? 1 : 0; q.brake = s.ax < -3 ? 1 : 0; q.steer = clamp(Math.atan2(q.r * (c.a + c.b), Math.max(4, s.vx)), -.5, .5); }
  function put(d) {                                                         // d: seconds that passed in the lap, 0 after a jump
    const s = M.car.s, c = s.spec || SPECS[s.kind], inp = G.inp, vx0 = s.vx; sample(T, M.t, q); const fx = -Math.sin(q.th), fz = -Math.cos(q.th), lx = fz, lz = -fx, vx = q.wx * fx + q.wz * fz;
    Object.assign(s, { x: q.x, z: q.z, th: q.th, wx: q.wx, wz: q.wz, r: q.r, vx, speed: q.speed }); if (d) s.ax = lerp(s.ax || 0, clamp((vx - vx0) / d, -14, 14), Math.min(1, d * 10)); else s.ax = 0; if (T.rough) guess(s, c);
    const up = q.gear > s.gear && d; Object.assign(s, { steer: q.steer, back: q.gear < 0, gear: Math.max(0, q.gear), rpm: q.rpm, boost: q.boost, skid: q.skid, slip: q.slip, spinF: q.spinF, spinR: q.spinR, nosOn: q.nos, gas: q.gas, load: q.gas, shift: q.bits & SHIFT ? .1 : 0, lim: !!(q.bits & LIMIT), bov: up && c.turbo && q.boost > .5 ? q.boost : 0 });
    Object.assign(inp, { gas: q.gas, brake: q.brake, hand: q.bits & HAND ? 1 : 0, steer: clamp(q.steer / .4, -1, 1), nos: q.nos > .3 ? 1 : 0 }); surface(s); s.onRoad = !!(q.bits & ROAD); s.wet = false;
    // how the car lies on the ground and leans, as in physics.js
    const e = 1.3, h = (x, z) => floorH(x, z, s.y), hf = h(s.x + fx * e, s.z + fz * e), hb = h(s.x - fx * e, s.z - fz * e), hl = h(s.x + lx * .75, s.z + lz * .75), hr = h(s.x - lx * .75, s.z - lz * .75), k = d ? Math.min(1, d * 14) : 1, ks = c.ks || 1, kd = 12 * Math.sqrt(ks);
    s.pitch = lerp(s.pitch, Math.atan2(hf - hb, 2 * e), k); s.roll = lerp(s.roll, Math.atan2(hr - hl, 1.5), k); s.y = lerp(s.y, (hf + hb) / 2 + (s.up ?? .17), d ? Math.min(1, d * 22) : 1);
    if (!d) s.bp = s.br = s.bvp = s.bvr = 0; for (let n = Math.ceil(d / H), i = 0, j = d / n; i < n; i++) { s.bvp += ((s.ax * (c.pt || .0052) - s.bp) * 130 * ks - s.bvp * kd) * j; s.bp += s.bvp * j; s.bvr += ((vx * q.r * (c.rl || .0068) - s.br) * 130 * ks - s.bvr * kd) * j; s.br += s.bvr * j; }
    s.spin += (vx / c.R + s.spinR * 30) * d;
  }
  M.seek = t => { M.t = clamp(t, 0, end); snap = true; if (M.car) { put(0); G.snap(); } show(); };
  // one step of the game. Gives back how many seconds of the lap went by
  M.step = dt => { let d = M.playing ? Math.min(dt * M.speed, end - M.t) : 0; if (d > 0) { M.t += d; put(d); if (M.t >= end) M.playing = false; } else d = 0; show(); return d; };
  M.toggle = () => { if (M.t >= end) M.seek(0); M.playing = !M.playing; show(); };

  // ---------- the cameras. Trackside there are SPOTS of them outside the bends, and the one that the car is coming to has it in view
  function setUp() {
    const N = C.S.length; spots = Array.from({ length: SPOTS }, (_, i) => {
      const at = (i + .5) * N / SPOTS; for (const j of [0, 4, -4, 9, -9, 15, -15]) for (const o of [HALF + 7, HALF + 10, HALF + 5]) for (const f of [1, -1]) {
        const p = C.at(Math.round(at) + j + N), side = (p.k > 0 ? -1 : 1) * f, x = p.x - p.tz * o * side, z = p.z + p.tx * o * side; if (locate(x, z).d > HALF + 3 && isLand(x, z) && !hitWalls(x, z, 1.2)) return { x, z, y: groundH(x, z) + (i % 3 ? 2.2 : 4.6), s: p.s };
      } const p = C.at(Math.round(at)); return { x: p.x, z: p.z, y: groundH(p.x, p.z) + 7, s: p.s };
    });
  }
  // the camera for this picture: its field of view, or null when one of the game's own cameras does it
  M.camera = (cam, dt) => {
    const s = M.car.s, w = locate(s.x, s.z, near); near = w.i; if (!spots) setUp(); let k = spots.findIndex(p => p.s > w.s - 45); if (k < 0) k = 0; const v = M.view === 'mix' ? CUTS[k % CUTS.length] : M.view, now = v === 'track' ? v + k : v;
    if (now !== cut) { cut = now; snap = true; G.view(v === 'cab' ? 1 : v === 'hood' ? 2 : 0, v !== 'track' && v !== 'air'); G.snap(); if (v !== 'front') G.look.yaw = G.look.t = 0; }
    if (v === 'front') { G.look.yaw = Math.PI - .35; G.look.pitch = .12; G.look.t = 1; } if (v !== 'track' && v !== 'air') { snap = false; return null; }
    const a = snap ? 1 : Math.min(1, dt * 14); if (snap || !eye) eye = { x: s.x, y: s.y + .7, z: s.z }; eye.x = lerp(eye.x + s.wx * dt * M.speed * M.playing, s.x, a); eye.z = lerp(eye.z + s.wz * dt * M.speed * M.playing, s.z, a); eye.y = lerp(eye.y, s.y + .7, a); let f;
    if (v === 'track') { const p = spots[k]; cam.position.set(p.x, p.y, p.z); f = clamp(2 * Math.atan(4.6 / Math.hypot(p.x - s.x, p.z - s.z)) * 57.3, 7, 58); }
    else { const h = Math.atan2(-s.wx, -s.wz); air = snap || air === null ? h : air + Math.atan2(Math.sin(h - air), Math.cos(h - air)) * Math.min(1, dt * .9); cam.position.set(s.x + Math.sin(air + .5) * 30, s.y + 19, s.z + Math.cos(air + .5) * 30); f = 36; }
    cam.lookAt(eye.x, eye.y, eye.z); snap = false; if (Math.abs(cam.fov - f) > .01) { cam.fov = f; cam.updateProjectionMatrix(); } return f;
  };

  // ---------- what stands on the picture: the title, the clock, the pedals, and below it the buttons
  const box = el('div'), title = el('div', undefined, 'ti'), clock = el('strong'), secs = el('span'), dash = el('div', undefined, 'da'), kmh = el('b'), gear = el('i'), gas = el('i'), brake = el('i'), bar = el('div', undefined, 'ba'), play = el('button'), line = el('input'), views = el('select'), speeds = el('select'), time = el('button', 'Light'), off = el('button', 'Hide');
  box.id = 'watch'; box.hidden = true; title.append(el('b', lap.name), el('span', `${G.name}${lap.parts && lap.parts !== 'Standard' ? ', tuned' : ''}`), clock, secs); { const g = el('u'), b = el('u'); g.append(gas); b.append(brake); g.className = 'g'; b.className = 'b'; const n = el('p'); n.append(kmh, 'km/h', gear); dash.append(n, el('small', 'Gas'), g, el('small', 'Brake'), b); dash.classList.toggle('rough', !!T.rough); }
  Object.assign(line, { type: 'range', min: 0, max: end, step: .01 }); line.setAttribute('aria-label', 'Place in the lap'); views.setAttribute('aria-label', 'Camera'); speeds.setAttribute('aria-label', 'Speed'); for (const [k, n] of VIEWS) views.add(new Option(n, k)); for (const v of SPEEDS) speeds.add(new Option(v === 1 ? 'Full speed' : `Speed ${v}`, v)); speeds.value = 1; off.title = 'H: first the buttons, then everything'; bar.append(play, line, views, speeds, time, off); box.append(title, dash, bar); document.getElementById('hud').after(box);
  const text = (e, x) => { if (e.textContent !== x) e.textContent = x; };
  function show() {
    text(clock, lapTime(M.t)); text(play, M.playing ? 'Pause' : M.t >= end ? 'Again' : 'Play'); if (document.activeElement !== line || M.playing) line.value = M.t; let a = 0; const L = []; for (const v of lap.s) { a += v / 1000; if (M.t >= a - .001) L.push(`S${L.length + 1} ${(v / 1000).toFixed(3)}`); } text(secs, L.join('  '));
    const s = M.car?.s; if (!s) return; text(kmh, String(Math.round(s.speed * 3.6))); text(gear, s.back ? 'R' : String(s.gear + 1)); gas.style.transform = `scaleX(${q.gas || 0})`; brake.style.transform = `scaleX(${q.brake || 0})`;
  }
  const next = () => { hide = (hide + 1) % 3; bar.hidden = hide > 0; title.hidden = dash.hidden = hide > 1; }, pick = v => { M.view = v; views.value = v; };
  play.onclick = () => M.toggle(); line.oninput = () => { M.playing = false; M.seek(+line.value); }; line.onchange = () => line.blur(); views.onchange = () => { pick(views.value); views.blur(); }; speeds.onchange = () => { M.speed = +speeds.value; speeds.blur(); }; time.onclick = () => G.time(); off.onclick = next;
  for (const b of [play, time, off]) b.addEventListener('click', () => b.blur()); document.getElementById('view').addEventListener('click', () => { if (hide) { hide = 2; next(); } });
  M.key = k => { if (k === 'Space' || k === 'KeyK') M.toggle(); else if (k === 'ArrowLeft' || k === 'ArrowRight') M.seek(M.t + (k === 'ArrowLeft' ? -3 : 3)); else if (k === 'KeyH') next(); else if (k === 'KeyL') G.time(); else if (k === 'KeyC') pick(VIEWS[(VIEWS.findIndex(v => v[0] === M.view) + 1) % VIEWS.length][0]); else if (k === 'KeyR') { M.seek(0); M.playing = true; } };
  M.begin = car => { M.car = car; M.on = true; box.hidden = false; M.seek(0); };
  return M;
}
