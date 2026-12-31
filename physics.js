// Vehicle dynamics: two-axle tyre model with combined grip, turbo torque curve and automatic gears.
import { floorH, level, nearRoad, hitWalls, isLand, W } from './world.js';
// The three cars you choose from follow the real ones. tc: torque curve [rpm, Nm]; eff: what reaches the road; rot: effort that goes into spinning up the engine in low gears; sh: time for a gear change; up and dn: gear change points at full throttle (part of
// the red line); launch: revs held at a standstill; lat: cornering grip as a part of braking grip; iz: resistance to turning; sr: how fast the driver turns the wheel; ag: how quickly the car takes up a turn (5 if not given).
// What makes each car its own: bite: extra cornering grip for the game, on top of lat, less at high speed; pull: grip gained on the gas (four-wheel drive drags the nose in); tuck: grip gained off the gas (engine in the middle); tail: how far the back steps out on the gas; hold: slide angle allowed before the car is caught; dirt: grip off the road; rl and pt: body roll and pitch.
export const SPECS = {
  sti: { m: 1470, a: 1.05, b: 1.475, tq: 343, tc: [[800, 120], [2000, 205], [3000, 300], [3600, 338], [4000, 343], [5000, 334], [6000, 310], [7000, 255], [7600, 205]], eff: .875, rot: .0009, sh: .28, red: 7600, idle: 850, gears: [3.636, 2.375, 1.761, 1.346, 1.062, .842], fin: 3.9, R: .316, mu: 1.4, lat: .6, drag: .48, awd: .5, turbo: 1, up: .95, launch: 3800, iz: 1.5, sr: 3.6, ag: 5, bite: 1.36, pull: .18, dirt: .88, rl: .0062, pt: .0056 },
  cayman: { m: 1300, a: 1.328, b: 1.087, tq: 273, tc: [[800, 150], [2000, 215], [3000, 238], [4000, 262], [4600, 273], [6000, 273], [6500, 264], [7000, 238], [7300, 215]], eff: .885, rot: .0014, sh: .32, red: 7300, idle: 750, gears: [3.5, 2.118, 1.429, 1.091, .838], fin: 3.56, R: .324, mu: 1.52, lat: .58, drag: .37, awd: 0, turbo: 0, up: .97, dn: .5, launch: 4200, iz: 1.3, sr: 4.6, ag: 7.5, bite: 1.56, tuck: .14, rl: .0032, pt: .0036 },
  s2000: { m: 1270, a: 1.224, b: 1.176, tq: 208, tc: [[800, 110], [2000, 155], [3000, 178], [4000, 188], [5500, 190], [6200, 200], [7500, 208], [8300, 203], [8800, 188], [9000, 175]], eff: .87, rot: .0009, sh: .28, red: 9000, idle: 850, gears: [3.133, 2.045, 1.481, 1.161, .971, .811], fin: 4.756, R: .308, mu: 1.33, lat: .74, drag: .45, awd: 0, turbo: 0, up: .98, dn: .58, launch: 6000, iz: 1.35, sr: 6, ag: 10, bite: 1.5, tail: .42, hold: .26, rl: .0044, pt: .0048 },
  mx5: { m: 965, a: 1.14, b: 1.125, tq: 135, tc: [[800, 80], [2000, 108], [3000, 118], [4000, 126], [5500, 135], [6500, 124], [7000, 112], [7200, 100]], eff: .895, rot: .0011, sh: .26, red: 7200, idle: 850, gears: [3.136, 1.888, 1.33, 1, .814], fin: 4.3, R: .289, mu: 1.24, lat: .72, drag: .475, awd: 0, turbo: 0, up: .97, dn: .56, launch: 5000, iz: 1.2, sr: 6.4, ag: 10.5, bite: 1.46, tail: .34, hold: .22, rl: .0074, pt: .0062 },
  colt: { m: 1000, a: 1.05, b: 1.45, tq: 125, tc: [[800, 80], [2000, 108], [3000, 119], [4000, 125], [5000, 120], [6000, 111], [6500, 100]], eff: .875, rot: .001, sh: .3, red: 6500, idle: 800, gears: [3.55, 1.95, 1.28, .95, .77], fin: 4.05, R: .293, mu: 1.17, lat: .72, drag: .4, awd: 1, turbo: 0, up: .95, dn: .52, launch: 3200, iz: 1.3, sr: 5, ag: 8, bite: 1.5, pull: -.1, tuck: .06, rl: .0082, pt: .0068 },
  prado: { m: 2120, a: 1.36, b: 1.43, tq: 410, tc: [[700, 220], [1200, 330], [1600, 410], [2800, 410], [3400, 357], [4000, 285], [4300, 230]], eff: .94, rot: .0018, sh: .34, red: 4300, idle: 700, gears: [3.52, 2.042, 1.4, 1, .716], fin: 3.727, R: .382, mu: 1.12, lat: .72, drag: .88, awd: .5, turbo: .5, up: .9, dn: .42, launch: 1900, iz: 1.55, sr: 4, ag: 5.5, bite: 1.32, pull: .06, dirt: .97, rl: .0098, pt: .0082 },
  note: { m: 1110, a: 1.08, b: 1.52, tq: 110, tc: [[800, 72], [2000, 98], [3000, 106], [4000, 110], [5000, 104], [6000, 93], [6400, 84]], eff: .925, rot: .001, sh: .3, red: 6400, idle: 750, gears: [3.727, 2.048, 1.393, 1.029, .821], fin: 4.067, R: .306, mu: 1.14, lat: .71, drag: .385, awd: 1, turbo: 0, up: .95, dn: .52, launch: 3000, iz: 1.35, sr: 4.7, ag: 7.2, bite: 1.45, pull: -.08, tuck: .06, rl: .0088, pt: .0072 },
  tnote: { m: 1110, a: 1.08, b: 1.52, tq: 110, tc: [[800, 72], [2000, 98], [3000, 106], [4000, 110], [5000, 104], [6000, 93], [6400, 84]], eff: .925, rot: .001, sh: .3, red: 6400, idle: 750, gears: [3.727, 2.048, 1.393, 1.029, .821], fin: 4.067, R: .306, mu: 1.14, lat: .71, drag: .385, awd: 1, turbo: 0, up: .95, dn: .52, launch: 3000, iz: 1.35, sr: 4.7, ag: 7.2, bite: 1.45, pull: -.08, tuck: .06, rl: .0088, pt: .0072 },
  evo: { m: 1435, a: 1.004, b: 1.506, tq: 560, tc: [[800, 130], [2000, 230], [3000, 420], [3600, 540], [4500, 560], [5500, 540], [6500, 493], [7200, 430], [7800, 350]], eff: .86, rot: .0019, sh: .2, red: 7600, idle: 950, gears: [2.785, 1.95, 1.407, 1.031, .761], fin: 4.529, R: .317, mu: 1.45, lat: .62, drag: .5, awd: .5, turbo: 1, up: .97, launch: 4400, iz: 1.42, sr: 4.4, ag: 6.5, bite: 1.44, pull: .2, tuck: .04, dirt: .9, rl: .0045, pt: .0048 },
  gc8: { m: 1345, a: 1.045, b: 1.475, tq: 560, tc: [[800, 150], [2000, 270], [2700, 440], [3300, 545], [4000, 560], [5000, 552], [6000, 527], [6700, 465], [7400, 380]], eff: .79, rot: .0019, sh: .24, red: 7400, idle: 900, gears: [3.083, 2.062, 1.545, 1.151, .825], fin: 4, R: .31, mu: 1.43, lat: .63, drag: .49, awd: .5, turbo: 1, up: .97, launch: 4200, iz: 1.34, sr: 5, ag: 7.8, bite: 1.42, pull: .08, tuck: .12, dirt: .94, rl: .0056, pt: .0054 },
  golfr: { m: 1625, a: 1.08, b: 1.548, tq: 420, tc: [[800, 150], [1500, 290], [2100, 420], [5350, 420], [5600, 402], [6200, 352], [6500, 320], [6800, 270]], eff: .925, rot: .0012, sh: .1, red: 6800, idle: 800, gears: [3.4, 2.265, 1.51, 1.09, .84, .69, .57], fin: 4.4, R: .322, mu: 1.47, lat: .62, drag: .56, awd: .5, turbo: 1, up: .95, launch: 3400, iz: 1.42, sr: 4.4, ag: 6.4, bite: 1.42, pull: .14, tuck: .06, dirt: .84, rl: .0046, pt: .0048 },
  hilux: { m: 2000, a: 1.4, b: 1.685, tq: 343, tc: [[700, 190], [1100, 290], [1400, 343], [3400, 343], [3600, 334], [4000, 280], [4300, 220]], eff: .975, rot: .0018, sh: .36, red: 4300, idle: 700, gears: [4.313, 2.33, 1.436, 1, .838], fin: 3.583, R: .384, mu: 1.1, lat: .7, drag: 1.0, awd: .5, turbo: .5, up: .9, dn: .42, launch: 1900, iz: 1.68, sr: 3.7, ag: 5.1, bite: 1.32, pull: .05, dirt: .98, rl: .0102, pt: .0086 },
  wagon: { m: 1580, a: 1.1, b: 1.425, tq: 292, tc: [[800, 115], [2000, 185], [2800, 262], [3600, 292], [4500, 287], [5600, 277], [6400, 238], [7000, 196], [7200, 180]], eff: .97, rot: .0008, sh: .3, red: 7200, idle: 800, gears: [3.454, 1.947, 1.366, .972, .738], fin: 3.9, R: .309, mu: 1.3, lat: .62, drag: .582, awd: .5, turbo: 1, up: .95, launch: 3800, iz: 1.55, sr: 3.8, ag: 5.4, bite: 1.36, pull: .14, tuck: .05, dirt: .9, rl: .0072, pt: .0062 },
  hatch: { m: 1100, a: 1.1, b: 1.35, tq: 130, red: 6400, idle: 800, gears: [3.5, 1.95, 1.3, .95, .76], fin: 4.1, R: .3, mu: 1.08, drag: .4, awd: 1, turbo: 0 },
  suv: { m: 1650, a: 1.3, b: 1.35, tq: 250, red: 5600, idle: 780, gears: [3.8, 2.1, 1.4, 1, .77], fin: 3.9, R: .36, mu: 1.04, drag: .5, awd: .5, turbo: .4 },
  sedan: { m: 1480, a: 1.25, b: 1.45, tq: 270, red: 6000, idle: 760, gears: [4.0, 2.4, 1.6, 1.19, 1, .8], fin: 3.3, R: .32, mu: 1.12, drag: .4, awd: 0, turbo: .5 },
  van: { m: 2000, a: 1.5, b: 1.7, tq: 340, red: 4500, idle: 760, gears: [4.1, 2.2, 1.45, 1, .75], fin: 3.9, R: .34, mu: .98, drag: .75, awd: 1, turbo: .4 },
  pickup: { m: 1950, a: 1.45, b: 1.6, tq: 360, red: 4600, idle: 760, gears: [4.1, 2.3, 1.45, 1, .75], fin: 3.7, R: .38, mu: 1, drag: .62, awd: 0, turbo: .5 },
};
const torque = (T, r) => { let i = 1; while (i < T.length - 1 && r > T[i][0]) i++; const a = T[i - 1], b = T[i]; return lerp(a[1], b[1], clamp((r - a[0]) / (b[0] - a[0]), 0, 1)); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, G = 9.81;
export function newState(kind, x, z, th) { return { kind, x, z, th, wx: 0, wz: 0, speed: 0, r: 0, steer: 0, gear: 0, rpm: 850, boost: 0, shift: 0, y: floorH(x, z, level(x, z)) + .17, pitch: 0, roll: 0, bp: 0, br: 0, bvp: 0, bvr: 0, spin: 0, skid: 0, slip: 0, hit: 0, road: null, onRoad: true, vx: 0, load: 0, back: false, pw: 0, dn: 0, ws: 0, wash: 0, spinF: 0, spinR: 0, hot: 0 }; }

// manual gears (inp.manual): Q and E, the buttons or a gamepad; d is -1 or 1. Below first comes reverse (s.back), only below CREEP. false: that gear is not possible now
export const CREEP = 5 / 3.6;
export function shiftGear(s, d) {
  const c = s.spec || SPECS[s.kind], g = s.gear + d; if (s.back) { if (d < 0 || s.vx < -CREEP) return false; s.back = false; s.shift = .15; return true; }
  if (g < 0) { if (Math.abs(s.vx) > CREEP) return false; s.back = true; s.shift = .15; return true; }
  if (g >= c.gears.length || d < 0 && Math.abs(s.vx) / c.R * 9.549 * c.gears[g] * c.fin > c.red * 1.02) return false;   // would over-rev the engine
  s.gear = g; s.shift = d > 0 ? (c.sh || .2) * .8 : .12; if (d > 0 && c.turbo && s.boost > .5) s.bov = s.boost; return true;
}

// Losing traction. All of it follows from one number, u: the force that the engine's Nm put on the road through the gears, as a part of the grip of the driven wheels (their share of the weight; all of it with four-wheel drive).
// s.ws: wheels spinning when you pull away; s.pw: the back slides on the gas; s.dn: turning on the spot in a donut; s.wash: spinning front wheels that no longer steer. s.spinF, s.spinR: how much the front and the rear tyres spin, for smoke. All 0 to 1
// s.spec: the numbers of a tuned car (tune.js), used instead of SPECS. What they can add: lag: how much pull is missing until the turbo is up; bal: -1 nose runs wide to 1.7 back steps out; br: brakes; ks: spring stiffness; nos, nosT: push of the nitrous in m/s2 and seconds in the bottle (inp.nos, s.nos 0 to 1 left, s.nosOn).
// s.lab: a test drive on an endless flat road, for the figures in the tuning shop
export const DR = { lat: .4, on: .6, kick: .4, four: .14, donut: 2.1 };
const pull1 = (c, tq, g) => { const r = c.gears[g] * c.fin, L = c.a + c.b; return tq * r / c.R * (c.eff || .88) / (1 + (c.rot || 0) * r * r) / (c.m * G * c.mu * (c.awd === .5 ? 1 : (c.awd ? c.b : c.a) / L)); };
const slideOf = c => c.slide ||= c.awd ? { a: .34, push: 0 } : (u => ({ a: clamp(.46 + (u - .72) * 1.14, .3, .66), push: clamp(.6 + (u - .72) * 10, 0, 2) }))(pull1(c, c.tq, 0));   // angle that the slide settles at, and a push along it (m/s2) so that it carries its speed
function traction(s, c, inp, dt) {
  const to = (k, v, up, down) => s[k] = clamp((s[k] || 0) + (v > (s[k] || 0) ? up : -down) * dt, Math.min(s[k] || 0, v), Math.max(s[k] || 0, v)), four = c.awd === .5, front = c.awd === 1, still = Math.abs(s.vx) < 1.2;
  // hot: the engine was revving when the handbrake let the car go, so the flywheel hits the tyres on top of its torque
  if (inp.hand && still) s.hot = clamp((s.rpm / c.red - .6) / .25, 0, 1); else s.hot = inp.gas < .3 || s.gear ? 0 : Math.max(0, (s.hot || 0) - dt * .7);
  const go = !inp.calm && !s.back && s.vx > -.3 && inp.brake < .1 && !(inp.hand && still) ? clamp((Math.max(s.gas || 0, s.hot ? inp.gas : 0) - .55) / .35, 0, 1) : 0, st = Math.abs(inp.steer), rpm = Math.max(s.rpm, c.red * .55);
  const u = go ? pull1(c, (c.tc ? torque(c.tc, rpm) : c.tq) * (1 - c.turbo * (c.lag || .35) * (1 - s.boost)), s.gear) / (s.onRoad ? 1 : c.dirt || .74) : 0, U = u + DR.kick * s.hot, ws = to('ws', go * clamp((U - .92) / .2, 0, 1), 6, 2.5);
  const w = U - (four ? DR.four : 0), ask = clamp((st - .75 + .45 * ws) / .2, 0, 1) * clamp((w - .56) / .14, 0, 1);                   // four driven wheels share the work and the front ones pull the car straight again
  to('wash', front ? Math.max(ws, .5 * ask) * go : 0, 5, 3); if (front) { s.pw = s.dn = 0; return; }
  const side = Math.atan2(s.wx * -Math.cos(s.th) + s.wz * Math.sin(s.th), Math.max(2.5, s.vx)), slide = clamp((Math.abs(side) - .16) / .14, 0, 1), keep = slide * clamp((w - (four ? .42 : .3)) / .12, 0, 1) * (inp.steer * side > .02 ? .45 : 1);
  const p = to('pw', s.vx > .5 ? go * Math.max(ask, keep) : 0, ws > .5 ? 5 : 2.6, go ? 1.6 : 3.5);
  to('dn', p > .7 && st > .75 && s.speed < 11 && ask > .5 ? four ? .6 : 1 : 0, s.hot ? 3 : 1.1, 2.6);
}

// wild (the touge event, tougecar.js): a slide that has begun goes on, also with four driven wheels. s.side: the angle of the slide, s.drift: how much of one it is, 0 to 1.
// It ends when you come off the gas, brake or steer out of it. Cars without wild drive as if none of this were here
function drifting(s, c, inp, dt) {
  if (!c.wild) return 0; const side = s.side || 0, d = s.drift || 0, on = s.vx > 4.5 && inp.brake < .1 && (inp.hand || inp.gas > .25) && inp.steer * side < .05 ? clamp((Math.abs(side) - (d ? .07 : c.lock && !inp.hand ? .24 : .15)) / .13, 0, 1) : 0;
  return s.drift = clamp(d + clamp(on - d, -dt * 1.7, dt * 6), 0, 1);
}

// rail (the touge event): a wall costs more than braking for the bend would have. The harder the car goes in, the more speed is lost along the wall too, and for a moment the engine can't pull
function scrape(s, c, vn, dt) {
  const v = Math.hypot(s.wx, s.wz), k = v > .1 ? Math.max(0, v - c.rail * vn * 1.3 - 14 * dt * Math.min(1, v / 8)) / v : 1; s.wx *= k; s.wz *= k; s.daze = Math.max(s.daze || 0, Math.min(.95, .25 + vn * .14) * Math.min(1, v / 6));
}

export function step(s, inp, dt) {
  const c = s.spec || SPECS[s.kind], wild = c.wild || 0, haul = c.haul || 0, drift = drifting(s, c, inp, dt), L = c.a + c.b, bal = c.bal || 0, br = c.br || 1, dirt = c.dirt || .74, ds = (traction(s, c, inp, dt), slideOf(c)), pw = s.pw, dn = s.dn, ws = s.ws, hold = lerp(lerp(lerp(c.hold || .1, ds.a, pw), .62, drift), .95, dn), sn = Math.sin(s.th), cs = Math.cos(s.th), fx = -sn, fz = -cs, lx = -cs, lz = sn;
  let vx = s.wx * fx + s.wz * fz, vy = s.wx * lx + s.wz * lz; const sp = Math.hypot(vx, vy), av = Math.abs(vx);
  const gas = s.gas = lerp(s.gas || 0, vx > 0 ? inp.gas : 0, Math.min(1, dt * 6)), free = s.free = inp.hand ? 1 : Math.max(wild * (.25 + .6 * drift), (s.free || 0) - dt * 1.5), nose = haul ? s.nose = clamp((s.nose || 0) + clamp(clamp((inp.brake - .4) / .4, 0, 1) - (s.nose || 0), -dt * 3, dt * 2.5), 0, 1) : 0, lat = (c.lat || 1) * (c.lock ? 1 + c.lock * 1.5 * clamp((17 - sp) / 9, 0, 1) : 1) * (1 + ((c.bite || 1) - 1) * (1 - free * (1 - .8 * haul)) * (1 - .45 * clamp((av - 22) / 28, 0, 1))) * (1 + (c.pull || 0) * gas + (c.tuck || 0) * (1 - gas));   // sideways grip as a part of braking grip
  // steering: never more lock than the front tyres can use, plus help catching slides
  const slow = c.lock ? clamp((17 - sp) / 9, 0, 1) : 0, g0 = c.mu * lat * (s.onRoad ? 1 : dirt) * G;                 // free: how loose the driver has asked the car to be with the handbrake
  const max = Math.min(.58 + (c.lock || 0), slow * (c.lock || 0) + L * g0 / Math.max(9, sp * sp) * 1.05 + .075 + free * (inp.hand ? .1 + .16 * haul : .1)), beta = Math.atan2(vy - c.b * s.r, Math.max(av, 2.5)) * clamp((av - 1.5) / 2.5, 0, 1); let want = inp.steer * max; if (vx > 4 && Math.abs(beta) > hold) want = clamp(want + (beta - Math.sign(beta) * hold) * .9, -.6 - (c.lock || 0), .6 + (c.lock || 0));
  s.steer += clamp(want - s.steer, -dt * (c.sr || 3.4), dt * (c.sr || 3.4));
  // engine and gearbox
  const ratio = c.gears[s.gear] * c.fin, wr = av / c.R * 9.549 * ratio; let th = inp.gas, brk = inp.brake, rev = false;
  const man = inp.manual; if (!man) s.back = false;
  if (s.back) { th = 0; if (inp.gas > 0) { if (vx < .8) { rev = true; th = inp.gas * .75; } else brk = Math.max(brk, inp.gas); } } else {
    if (!man && inp.brake > 0 && vx < .8) { rev = true; th = inp.brake * .75; brk = 0; } if (inp.gas > 0 && vx < -.8) { brk = Math.max(brk, inp.gas); th = 0; } }
  if (s.shift > 0) s.shift -= dt; else if (!rev && !man) {
    const up = lerp(c.red * .42, c.red * (c.up || .93), th), dn = lerp(c.red * .2, c.red * (c.dn || .46), th);
    if (wr > up && s.gear < c.gears.length - 1) { s.gear++; s.shift = c.sh || .2; if (c.turbo && s.boost > .5) s.bov = s.boost; } else if (wr < dn && s.gear > 0 && c.gears[s.gear - 1] / c.gears[s.gear] * wr < c.red * .86) { s.gear--; s.shift = .12; }
  }
  if (rev) s.gear = 0; const neutral = inp.hand && av < 1.2 && (!rev || man);                    // handbrake on and standing still: out of gear, the engine revs freely
  if (neutral && !man) s.gear = 0;
  const tr = Math.max(wr * (1 + .2 * pw), c.red * .82 * Math.max(ws, dn), c.idle, th * (c.launch || Math.min(c.red * .5, 3400)) * (s.gear === 0 ? 1 : 0)); if (neutral) { const go = c.idle + th * (c.red * 1.06 - c.idle); s.rpm = Math.min(c.red, s.rpm + (go - s.rpm) * Math.min(1, dt * (go > s.rpm ? 3.4 : 2.1))); } else s.rpm += (Math.min(tr, c.red) - s.rpm) * Math.min(1, dt * (s.rpm > tr + 1500 ? 6 : 14));
  // rev limiter: the needle stays up at the red line and bounces there while the ignition cuts in and out, about nine times a second, for as long as you keep the gas down
  if (th > .5 && !rev && s.shift <= 0 && (neutral ? s.lim || s.rpm >= c.red - 5 : wr >= c.red * (s.lim ? .965 : .992))) { const q = s.lim ? s.lt + dt : 0; if (!s.lim || q >= .11) s.pops = (s.pops || 0) + 1; s.lim = true; s.lt = q % .11; s.cut = s.lt < .055; s.rpm = c.red - 330 * (s.cut ? s.lt / .055 : 2 - s.lt / .055); } else s.lim = s.cut = false;
  const n = s.rpm / c.red, curve = clamp(.42 + 1.5 * n - 1.05 * n * n, .3, 1); s.boost += ((th > .3 && s.rpm > 2600 ? 1 : 0) - s.boost) * dt * (th > .3 ? 2.6 : 7); s.load = s.cut ? 0 : th;
  let F = s.shift > 0 ? 0 : th * (c.tc ? torque(c.tc, s.rpm) : c.tq * curve) * (1 - c.turbo * (c.lag || .35) * (1 - s.boost)) * ratio / c.R * (c.eff || .88) / (1 + (c.rot || 0) * ratio * ratio); if (wr > c.red || neutral || s.cut) F = 0; if (rev && !neutral) F = vx > -11 ? -F * .7 : 0; F *= (1 - .15 * ws) * (1 - .45 * dn); if (c.rail && !rev) F *= 1 - (s.daze = Math.max(0, (s.daze || 0) - dt * 1.1));   // a spinning tyre pushes less
  // nitrous: a push of its own, so that it works even where the tyres have no more to give. The bottle fills up again while you drive
  const shot = c.nos && inp.nos && th > .3 && !rev && !brk && !inp.hand && vx > 1.5 && wr < c.red * 1.05 && (s.nos ?? 1) > (s.nosOn > .1 ? 0 : .06); if (c.nos) { s.nosOn = clamp((s.nosOn || 0) + (shot ? 5 : -4) * dt, 0, 1); s.nos = clamp((s.nos ?? 1) + (shot ? -dt / c.nosT : av > 4 && !inp.nos ? dt / 22 : 0), 0, 1); } else s.nosOn = 0;
  // surface
  const mu = c.mu * (s.onRoad ? 1 : dirt), Fzf = c.m * G * c.b / L * (1 - clamp(s.ax || 0, -9, 9) * .035), Fzr = c.m * G - Fzf, dir = Math.sign(vx) || 1;
  const eng = vx * -(s.shift > 0 || th > .05 ? 0 : 260 * c.gears[s.gear] / 3.6) * (man ? .4 : .12), B = brk * c.m * G * 1.05 * br;
  let Xf = F * (c.awd === 1 ? 1 : c.awd === .5 ? .45 : 0) - dir * B * .68 * Math.min(1, av / .4), Xr = F * (c.awd === 1 ? 0 : c.awd === .5 ? .55 : 1) - dir * B * .32 * Math.min(1, av / .4) + eng, latR = 1;
  if (inp.hand) { Xr = -dir * mu * Fzr * .62 * Math.min(1, av / .5); latR = .78 - .2 * haul; if (haul) Xf += F * .3; } else if (c.tail) latR = 1 - c.tail * gas * clamp((vx - 9) / 6, 0, 1) * Math.min(1, Math.abs(s.steer) / Math.max(.05, max)) * (s.shift > 0 ? .6 : 1); const four = c.awd === .5 ? .55 : 1; latR *= (1 - DR.lat * four * pw) * (1 - .35 * dn) * (c.awd === 1 ? 1 : 1 - .2 * ws) * (1 - (bal > 0 ? .1 : .05) * bal); const latF = (1 - .4 * s.wash) * (1 + (bal > 0 ? .03 : .13) * bal) * (1 - .4 * nose);
  const mf = mu * Fzf, mr = mu * Fzr * 1.07, slide = Math.min(1, Math.max(0, Math.abs(beta) - (c.hold ? hold * .6 : .04)) * 7) * (1 - free), pull = Math.max(.35, 1 - slide * .6 - Math.min(c.lat ? .42 : .25, Math.abs(s.steer) / Math.max(.05, max) * (c.lat ? .42 : .25) * clamp((av - 5) / 8, 0, 1)) * (1 - free)); if (!brk && !inp.hand) { const lim = F > 0 ? lerp(pull, 1, pw) : 1; Xf = clamp(Xf, -mf * lim, mf * lim); Xr = clamp(Xr, -mr * lim, mr * lim); }   // traction control: sideways grip comes first
  Xf = clamp(Xf, -mf * .98, mf * .98); Xr = clamp(Xr, -mr * .98, mr * .98);
  if (brk > 0 && !inp.hand) { Xf = clamp(Xf, -mf * Math.min(.98, .82 * br), mf); Xr = clamp(Xr, -mr * Math.min(.86, .66 * br), mr); }          // ABS: the pedal never locks a wheel, so steering stays alive
  const tyre = (al, D) => D * Math.sin(1.22 * Math.atan(11 * al)), den = Math.max(av, 2.5), cf = Math.cos(s.steer), sf = Math.sin(s.steer), af = Math.atan2((vy + c.a * s.r) * cf - vx * sf, Math.max(den, av * cf + Math.abs((vy + c.a * s.r) * sf))), ar = Math.atan2(vy - c.b * s.r, den);
  const Yf = -lat * latF * tyre(af, Math.sqrt(Math.max(0, mf * mf - Xf * Xf * .75))), Yr = -lat * tyre(ar, Math.sqrt(Math.max(0, mr * mr - Xr * Xr * .75))) * latR * (1 - .22 * drift);
  const e = 1.3, floor = s.lab ? () => 0 : floorH, hf = floor(s.x + fx * e, s.z + fz * e, s.y), hb = floor(s.x - fx * e, s.z - fz * e, s.y), hl = floor(s.x + lx * .75, s.z + lz * .75, s.y), hr = floor(s.x - lx * .75, s.z - lz * .75, s.y), slope = (hf - hb) / (2 * e);
  // slipstream (draft.js sets tow, 0 to 1): half the air drag and a push on the gas, stronger than in real life so that you can feel it at town speeds
  const tow = s.tow || 0, sling = tow && gas > .2 && !brk && !inp.hand && vx > 0 ? c.m * 1.4 * tow * gas * clamp((vx - 14) / 8, 0, 1) * (1 - .6 * clamp((vx - 42) / 25, 0, 1)) : 0;
  const roll = s.onRoad ? .014 : .075, Fx = Xf * Math.cos(s.steer) - Yf * Math.sin(s.steer) + Xr + sling + (s.nosOn ? c.m * c.nos * s.nosOn * (1 - .5 * clamp((vx - 45) / 40, 0, 1)) : 0) + c.m * ds.push * (1 - dn) * pw * Math.min(1, Math.abs(beta) * 2.5) + (drift && !inp.hand ? c.m * 3.2 * drift * gas * Math.min(1, Math.abs(beta) * 2.5) : 0) - c.drag * (1 - .5 * tow) * vx * av - dir * c.m * G * roll * Math.min(1, av / .5) - c.m * G * slope * (av < .3 && !th ? 0 : 1), Fy = Yf * Math.cos(s.steer) + Xf * Math.sin(s.steer) + Yr;
  // haul: with the nose inside the bend the four driven wheels pull the car round it, the more the further you steer in and the slower you are. On the handbrake alone the front tyres do it, with less
  const into = clamp(-inp.steer * Math.sign(beta), 0, 1), curl = haul && sp > 4.5 && vx > 0 ? haul * drift * (1 - nose) * Math.min(1, Math.abs(beta) * 2.2) * (inp.hand ? 2.5 + 1.5 * gas : gas * (.8 + 4.2 * into) * (1 - .55 * clamp((sp - 13) / 13, 0, 1))) * Math.sign(beta) / sp : 0;
  const ax = Fx / c.m + vy * curl, ay = Fy / c.m - vx * curl; s.ax = lerp(s.ax || 0, ax, Math.min(1, dt * 10));
  s.wx += (fx * ax + lx * ay) * dt; s.wz += (fz * ax + lz * ay) * dt; s.r += (c.a * Yf * Math.cos(s.steer) - c.b * Yr) / (c.m * (c.iz || 1.45)) * dt;
  if (!inp.hand && av > 2) {                                              // stability control: brings the nose back to where the wheels point and bleeds off the slide; the handbrake switches it off for a moment
    const on = (1 - free) ** 2 * (1 - DR.on * pw) * (1 - .9 * dn) * (1 - .3 * Math.max(0, bal)) * (1 - .8 * nose), lim = mu * lat * latF * G * .97 / Math.max(5, sp), tgt = clamp(vx * Math.tan(s.steer - (vx > 0 && Math.abs(beta) > hold ? (beta - Math.sign(beta) * hold) * .9 : 0)) / L, -lim, lim), k = Math.min(1, dt * ((c.ag || 5) + brk * 3)) * on;
    s.r = lerp(s.r, tgt, k); const v2 = s.wx * lx + s.wz * lz, h = (Math.abs(beta) > (gas > .3 ? hold * .5 : .05) || brk ? Math.min(1, dt * (2.2 + brk * 4)) : 0) * on, d = (v2 - c.b * s.r) * h; s.wx -= lx * d; s.wz -= lz * d; const v = Math.abs(d) * Math.abs(beta) * .8; s.wx += fx * v * dir; s.wz += fz * v * dir;
  }
  if (drift && !inp.hand && sp > 4.5) {                                   // in a long slide the wheel sets its angle: into the bend about 38 degrees, let go about 24, against it the car comes straight. turn: how fast the way itself bends
    const k = Math.sign(beta), turn = (vx * ay - vy * ax) / (sp * sp), aim = k * (.42 - .25 * inp.steer * k); s.r = lerp(s.r, turn - (aim - beta) * 3.2, Math.min(1, dt * 7 * drift));
  }
  if (dn > 0) { const j = Math.min(1, dt * 3.5 * dn), v = 4.7, l = -Math.sin(.75 * inp.steer) * v, f = Math.cos(.75 * inp.steer) * v; s.r = lerp(s.r, inp.steer * DR.donut, j * 1.4); s.wx += (fx * f + lx * l - s.wx) * j; s.wz += (fz * f + lz * l - s.wz) * j; }   // donut: the spinning rear wheels swing the back round the front and their push bends its path into a small circle
  // at parking speeds the car simply follows its wheels
  const k = clamp(1 - (sp - 1.5) / 4, 0, 1) * (1 - pw); if (k > 0) { vx = s.wx * fx + s.wz * fz; vy = s.wx * lx + s.wz * lz; s.r = lerp(s.r, vx * Math.tan(s.steer) / L, k); const d = (vy - c.b * s.r) * k * Math.min(1, dt * 18); s.wx -= lx * d; s.wz -= lz * d; }
  if (sp < .25 && !th && !rev) { s.wx *= .8; s.wz *= .8; s.r *= .8; }
  s.th += s.r * dt; const ox = s.x, oz = s.z; s.x += s.wx * dt; s.z += s.wz * dt;
  // walls
  s.hit = Math.max(0, s.hit - dt * 5); s.rub = Math.max(0, (s.rub || 0) - dt * 9); const len = s.kind === 'pickup' ? 1.6 : 1.3;
  if (!s.lab) for (const o of [-len, 0, len]) { const px = s.x + fx * o, pz = s.z + fz * o, h = hitWalls(px, pz, .92, s.y); if (!h) continue; s.x += h.nx * h.push; s.z += h.nz * h.push; const vn = s.wx * h.nx + s.wz * h.nz; if (vn < 0) { s.wx -= h.nx * vn * 1.25; s.wz -= h.nz * vn * 1.25; s.wx *= .985; s.wz *= .985; if (c.rail) scrape(s, c, -vn, dt); s.r += clamp(o * (h.nx * lx + h.nz * lz) * -vn * .12, -1.5, 1.5); s.rub = 1; if (vn < -2) { s.hit = Math.max(s.hit, -vn / 10); s.hs = h.nx * lx + h.nz * lz; } } }   // rub, hs: for the sound. It slides along something; the side it was hit on, 1 is the right
  if (!s.lab && !W.inMap(s.x, s.z)) { s.x = ox; s.z = oz; s.wx *= -.3; s.wz *= -.3; s.edge = true; }
  s.side = beta; s.vx = vx; s.speed = Math.hypot(s.wx, s.wz); s.slip = av > 3 ? Math.max(Math.abs(ar), Math.abs(af) * .8) : 0; s.skid = clamp((s.slip - .11) * 5, 0, 1) * (s.onRoad ? 1 : .35); if (inp.hand && av > 3) s.skid = Math.max(s.skid, .7); if (Math.max(pw, ws, s.wash) > .3) s.skid = Math.max(s.skid, Math.max(pw * .65, ws * .9, dn, s.wash * .8) * (s.onRoad ? 1 : .35)); s.spinF = Math.max(s.wash, c.awd === .5 ? Math.max(ws, pw * .5) : 0); s.spinR = c.awd === 1 ? 0 : Math.max(ws, dn, pw * .7); if (brk > 0 && !inp.hand) s.skid *= .3;
  // suspension and attitude
  s.pitch = lerp(s.pitch, Math.atan2(hf - hb, 2 * e), Math.min(1, dt * 14)); s.roll = lerp(s.roll, Math.atan2(hr - hl, 1.5), Math.min(1, dt * 14)); s.y = lerp(s.y, (hf + hb) / 2 + (s.up ?? .17), Math.min(1, dt * 22));
  const ks = c.ks || 1, kd = 12 * Math.sqrt(ks); s.bvp += ((ax * (c.pt || .0052) - s.bp) * 130 * ks - s.bvp * kd) * dt; s.bp += s.bvp * dt; s.bvr += ((ay * (c.rl || .0068) - s.br) * 130 * ks - s.bvr * kd) * dt; s.br += s.bvr * dt; s.spin += vx / c.R * (1 + .5 * pw) * dt + Math.max(ws, dn) * 30 * dt;
}
export function surface(s) { const r = nearRoad(s.x, s.z, 9); s.road = r; s.onRoad = !!r && r.k < .4 && r.e.c !== 8; s.wet = !isLand(s.x, s.z); s.up = W.up(s.x, s.z, r && r.e.c <= 7 ? r : null); }
