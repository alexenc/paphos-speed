// Every sound that is not an engine, worked out in code: crashes, tyres, steps, doors, the sea, insects.
// They carry most of their weight between 300 and 3000 Hz, because the speakers of a laptop or a phone play almost nothing below 200.
// Each one has several takes that differ in their details, so that the same thing never sounds the same twice. sound.js plays them.
// Where audio/takes.bin has a recording of a sound, sound.js plays that instead and this one is the spare.
import { RATE, biquad, pop, starter } from './engine.js';
const TAU = 2 * Math.PI, lerp = (a, b, t) => a + (b - a) * t;
const rand = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const make = s => new Float32Array(Math.round(s * RATE)), hiss = (n, r) => Float32Array.from({ length: n }, () => r() * 2 - 1);
const add = (x, y, g = 1, at = 0) => { const o = Math.round(at * RATE); for (let i = 0; i < y.length && i + o < x.length; i++) x[i + o] += y[i] * g; return x; };
// a burst of noise in one band that dies away
function burst(r, len, f, q, fall, type = 'band') { const x = hiss(Math.round(len * RATE), r); for (let i = 0; i < x.length; i++) x[i] *= Math.exp(-i / RATE / fall); return biquad(x, type, f, q); }
// a struck body: each part rings at its own pitch f for a time t (seconds), g is how loud it is
function ring(x, at, modes, v) { const o = Math.round(at * RATE); for (const [f, t, g, p] of modes) { const n = Math.min(x.length - o, Math.round(t * 7 * RATE)), w = TAU * f / RATE; for (let i = 0; i < n; i++) x[o + i] += Math.sin(w * i + p) * Math.exp(-i / RATE / t) * g * v * Math.min(1, i / 12); } return x; }
// a dull blow: a note that falls while it fades
function blow(x, at, f0, f1, fall, v) { const o = Math.round(at * RATE), n = Math.min(x.length - o, Math.round(fall * 6 * RATE)); let p = 0; for (let i = 0; i < n; i++) { const t = i / RATE; p += TAU * lerp(f1, f0, Math.exp(-t / (fall * .4))) / RATE; x[o + i] += Math.sin(p) * Math.exp(-t / fall) * v * Math.min(1, i / 24); } return x; }
// the end of a take: no click at the edges, and always the same peak
function shot(x) { let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); const n = x.length, e = Math.round(.012 * RATE); for (let i = 0; i < n; i++) x[i] *= .9 / (p || 1) * Math.min(1, (n - 1 - i) / e); return x; }
// a loop: its last part is blended into its beginning, and it always has the same loudness
function loop(x, blend = .25) { const m = Math.round(blend * RATE), n = x.length - m, o = x.slice(0, n); for (let i = 0; i < m; i++) { const t = i / m; o[i] = x[i] * Math.sqrt(t) + x[n + i] * Math.sqrt(1 - t); } let e = 0; for (const v of o) e += v * v; e = Math.sqrt(e / n) || 1; for (let i = 0; i < n; i++) o[i] *= .2 / e; return o; }
const sheet = (r, n, lo, hi, tl, th) => Array.from({ length: n }, () => { const k = r(); return [lo * (hi / lo) ** k, lerp(tl, th, k) * (.6 + r() * .8), (1 - k * .6) * (.5 + r() * .5), r() * TAU]; });   // the ringing parts of a piece of sheet metal: low ones last longer

function step(r, soft) {
  const x = make(soft ? .24 : .17), roll = soft ? .05 + r() * .02 : .035 + r() * .02;
  if (soft) { add(x, burst(r, .1, 520 + r() * 200, .8, .028), 1.2); for (let i = 0; i < 16; i++) add(x, burst(r, .02, 1500 + r() * 2600, 1.4, .004), .3 + r() * .5, r() * .1); add(x, burst(r, .09, 900, .7, .03), .5, roll); }          // sand and grass: grains, no click
  else { blow(x, 0, 170, 90, .016, .5); add(x, burst(r, .04, 1300 + r() * 500, 1.1, .007), 1); add(x, burst(r, .05, 2500 + r() * 900, .9, .009), .55, roll); add(x, burst(r, .06, 420, .9, .014), .7, roll); }                          // heel, then the ball of the foot
  return shot(x);
}
function door(r, shut) {
  const x = make(shut ? .42 : .3), latch = (at, v) => ring(x, at, sheet(r, 6, 900, 4200, .016, .006), v * .3);
  if (shut) { latch(0, .7); latch(.016 + r() * .006, 1); blow(x, .004, 150, 85, .035, .4); add(x, burst(r, .16, 480, .7, .03), 2.4); ring(x, .006, sheet(r, 8, 260, 1200, .04, .016), .3); add(x, burst(r, .1, 1300, .8, .016), 1.8); }
  else { latch(0, 1); latch(.05 + r() * .02, .7); add(x, burst(r, .12, 700, .7, .03), .5, .05); blow(x, .05, 110, 80, .03, .5); }
  return shot(x);
}
// bent metal: the first blow, then smaller ones as panels fold, and trim that breaks
function crunch(r) {
  const x = make(.85), M = sheet(r, 16, 150, 3400, .085, .014); blow(x, 0, 150, 58, .07, .8); add(x, burst(r, .3, 850, .5, .045), 2.6); let at = 0;
  for (let i = 0; i < 9; i++) { const v = Math.exp(-at / .11); ring(x, at, M.map(m => [m[0] * (.92 + r() * .16), m[1] * (.5 + r() * .7), m[2], r() * TAU]), .34 * v * (.6 + r() * .6)); add(x, burst(r, .06, 900 + r() * 2400, .7, .014), 1.7 * v, at); at += .012 + r() * .05; }
  for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * 1.1); return shot(x);
}
function bump(r) { const x = make(.34); blow(x, 0, 175 + r() * 30, 90, .035, .45); add(x, burst(r, .14, 560 + r() * 180, .6, .026), 2); ring(x, 0, sheet(r, 7, 240, 1700, .04, .012), .3); add(x, burst(r, .05, 1700, .8, .01), 1); return shot(x); }
function glass(r) { const x = make(1); add(x, burst(r, .12, 5200, .5, .02), 1); for (let i = 0; i < 46; i++) { const at = Math.min(.8, -Math.log(1 - r() * .98) * .17), f = 2600 + r() * 7000; ring(x, at, [[f, .012 + r() * .03, 1, 0], [f * (1.35 + r() * .5), .008 + r() * .015, .6, 0]], .3 * (.3 + r()) * Math.exp(-at / .4)); } return shot(x); }
function splash(r) { const x = make(1.3), n = hiss(x.length, r), m = Float32Array.from(n); biquad(n, 'low', 900, .6); biquad(m, 'band', 2800, .5); for (let i = 0; i < x.length; i++) { const t = i / RATE; x[i] = n[i] * 2 * Math.min(1, t / .012) * Math.exp(-t / .2) + m[i] * Math.min(1, t / .07) * Math.exp(-t / .33); } blow(x, 0, 90, 38, .12, 1.2); for (let i = 0; i < 18; i++) { const f = 380 + r() * 900; blow(x, .15 + r() * .8, f, f * 1.7, .02, .16 * r()); } return shot(x); }
function whoosh(r) { const x = make(.62), n = hiss(x.length, r), m = Float32Array.from(n), c = .24 + r() * .05; biquad(n, 'band', 420, .6); biquad(m, 'band', 1500, .5); for (let i = 0; i < x.length; i++) { const t = i / RATE - c, e = Math.exp(-((t / (t < 0 ? .085 : .13)) ** 2)); x[i] = (n[i] * 1.5 + m[i] * e) * e; } return shot(x); }
function shift(r) { const x = make(.16); ring(x, 0, sheet(r, 7, 420, 2600, .014, .006), .3); ring(x, .038 + r() * .014, sheet(r, 8, 240, 1900, .022, .008), .45); blow(x, .04, 140, 85, .02, .8); add(x, burst(r, .05, 1600, .8, .008), .5, .038); return shot(x); }
function click(r) { const x = make(.05); ring(x, 0, [[1850 + r() * 160, .005, 1, 0], [3700 + r() * 300, .003, .5, 0], [620, .007, .7, 0]], .5); return shot(x); }
function sweep(r, up) { const x = make(.16), n = hiss(x.length, r), a = biquad(Float32Array.from(n), 'band', up ? 900 : 2100, .9), b = biquad(n, 'band', up ? 2300 : 800, .9); for (let i = 0; i < x.length; i++) { const t = i / x.length; x[i] = (a[i] * (1 - t) + b[i] * t) * Math.sin(Math.PI * t) ** 1.4; } return shot(ring(x, up ? .1 : .02, [[up ? 1500 : 980, .012, 1, 0]], .25)); }
function bird(r) { const x = make(.9), f = 2700 + r() * 1500, n = 2 + Math.floor(r() * 4); let at = .02; for (let k = 0; k < n; k++) { const len = .05 + r() * .07, up = (r() - .4) * 1100, m = Math.round(len * RATE), o = Math.round(at * RATE); let p = 0; for (let i = 0; i < m && o + i < x.length; i++) { const t = i / m; p += TAU * (f + up * t + 260 * Math.sin(t * 19)) / RATE; x[o + i] += Math.sin(p) * Math.sin(Math.PI * t) ** 1.5 * (.6 + r() * .02); } at += len + .03 + r() * .09; } return shot(x); }

// a cat: a buzzing voice whose mouth opens and closes, so that the sound goes from "ee" over "a" to "oo"
function meow(r) {
  const len = .55 + r() * .3, x = make(len), top = 560 + r() * 160, turn = .28 + r() * .14, air = biquad(hiss(x.length, r), 'band', 2600, .8), at = (t, a, b, c) => t < turn ? lerp(a, b, t / turn) : lerp(b, c, (t - turn) / (1 - turn)); let p = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i / x.length, f = at(t, top * .82, top, top * .62) * (1 + .012 * Math.sin(TAU * 7 * i / RATE)), a = at(t, 420, 1050, 520), b = at(t, 2500, 1750, 950), e = Math.min(1, t / .1) * Math.min(1, (1 - t) / .4) ** 1.3; p += f / RATE; let s = 0;
    for (let k = 1; k * f < 6500; k++) { const h = k * f; s += Math.sin(TAU * k * p) * (Math.exp(-(((h - a) / 260) ** 2)) + .55 * Math.exp(-(((h - b) / 380) ** 2)) + .16 * Math.exp(-(((h - 3400) / 600) ** 2)) + .05) / k ** .35; } x[i] = (s + air[i] * .12) * e;
  }
  return shot(x);
}
// purring: breath that is cut about 26 times a second, in and out
function purr(r) { const x = make(2.2), n = biquad(hiss(x.length, r), 'band', 420, .6), m = biquad(hiss(x.length, r), 'band', 950, .8); let p = 0; for (let i = 0; i < x.length; i++) { const t = i / RATE, inn = (t / 1.1) % 1; p += (inn < .5 ? 27 : 24) / RATE; const k = Math.exp(-(p % 1) * 5); x[i] = (n[i] * 1.6 + m[i] * .7) * k * (inn < .5 ? .75 : 1) * Math.sin(Math.PI * Math.min(1, inn < .5 ? inn * 2 : inn * 2 - 1)) ** .4 * Math.min(1, (2.2 - t) * 2); } return shot(x); }

// ---------- loops
// a tyre that slides: rubber that sticks and lets go hundreds of times a second, never quite evenly. That gives a voice, where plain noise only hisses
function squeal() {
  const r = rand(77), x = make(2.25), V = [[610, 1], [742, .8], [905, .55], [1235, .3]].map(([f, g]) => ({ f, g, p: r(), j: 0, a: 1, b: 1 })), air = biquad(hiss(x.length, r), 'band', 1500, .7);
  for (let i = 0; i < x.length; i++) { let s = 0; for (const v of V) { if (!(i % 64)) { v.j += (r() - .5) * .022 - v.j * .05; v.b += (r() - .5) * .3 + (1 - v.b) * .06; v.a += (Math.max(.1, v.b) - v.a) * .12; } v.p = (v.p + v.f * (1 + v.j) / RATE) % 1; s += (1 - 2 * v.p + .3 * Math.sin(TAU * 2 * v.p)) * v.g * v.a; } x[i] = s * .5 + air[i] * 1.1; }
  biquad(x, 'band', 1050, .55); biquad(x, 'low', 4200, .7); return loop(x);
}
function gravel() { const r = rand(5), x = biquad(hiss(Math.round(1.85 * RATE), r), 'low', 420, .6); for (let i = 0; i < x.length; i++) x[i] *= 2.2; for (let k = 0; k < 620; k++) add(x, burst(r, .012, 700 + r() * 3600, 1.6, .0025), (.25 + r() ** 3 * 2) * 1.2, r() * 1.8); return loop(x); }
function road() { const r = rand(6), x = hiss(Math.round(2.05 * RATE), r), y = Float32Array.from(x); biquad(x, 'low', 210, .8); biquad(y, 'band', 760, .7); for (let i = 0; i < x.length; i++) x[i] = x[i] * 2.4 + y[i] * .8; return loop(x); }
function scrape() { const r = rand(8), n = Math.round(1.55 * RATE), x = new Float32Array(n), s = hiss(n, r); let g = 1; for (let i = 0; i < n; i++) { if (!(i % 180)) g = .25 + r() ** 2 * 1.6; s[i] *= g; } for (const [f, q, v] of [[340, 5, 1.2], [820, 9, 1.3], [1420, 12, 1.2], [2350, 14, 1], [3900, 8, .7]]) add(x, biquad(Float32Array.from(s), 'band', f, q), v * Math.sqrt(q)); return loop(x); }
// an ordinary car going past: tyres on asphalt over a quiet engine
function passing() { const r = rand(12), n = Math.round(1.75 * RATE), x = hiss(n, r), y = Float32Array.from(x); biquad(x, 'band', 900, .45); biquad(y, 'low', 240, .8); let p = 0; for (let i = 0; i < n; i++) { p = (p + 74 * (1 + .004 * Math.sin(i / 3000)) / RATE) % 1; x[i] = x[i] * .9 + y[i] * 1.4 + (Math.exp(-p * 9) - .11) * .32; } return loop(biquad(x, 'low', 3800, .7)); }
function waves() { const r = rand(21), n = Math.round(5 * RATE), a = hiss(n, r), b = Float32Array.from(a), x = new Float32Array(n); biquad(a, 'low', 480, .6); biquad(b, 'band', 2300, .45); for (let i = 0; i < n; i++) { const t = i / RATE, w = k => { const p = ((t / 4.5 + k) % 1 + 1) % 1; return p < .3 ? (p / .3) ** 2 : Math.exp(-(p - .3) * 4.6); }; x[i] = a[i] * 2.2 * (.32 + .7 * w(0)) + b[i] * (.08 + .85 * w(-.06) ** 1.6 + .3 * w(.45)); } return loop(x, .5); }
function insects(night) { const r = rand(night ? 31 : 32), n = Math.round(3.3 * RATE), x = new Float32Array(n); for (const [f, beat, g] of night ? [[4250, 2.6, 1], [4700, 3.3, .6]] : [[5100, 0, 1], [6300, 0, .7]]) { let p = r() * TAU; const o = r(), air = night ? null : biquad(hiss(n, r), 'band', f, 5); for (let i = 0; i < n; i++) { const t = i / RATE, c = night ? ((t * beat + o) % 1) : 0, e = night ? (c < .34 ? Math.sin(c / .34 * Math.PI * 3) ** 2 : 0) : (.55 + .45 * Math.sin(TAU * (88 + f / 700) * t)) * (.75 + .25 * Math.sin(TAU * t / 1.52 + o * 6)); p += TAU * f / RATE; x[i] += (night ? Math.sin(p) : air[i] * 2.4) * e * g; } } return loop(x, .3); }

// a car horn: two notes, a third apart. Both fit into one second a whole number of times, so the loop has no seam
function horn() { const x = make(1); for (const f of [415, 523]) for (let k = 1; k * f < 7000; k++) { const h = k * f, g = (1 + 1.8 * Math.exp(-((Math.log2(h / 1150) / .5) ** 2))) / k / (1 + (h / 3200) ** 4) ** .5; for (let i = 0; i < x.length; i++) x[i] += Math.sin(TAU * h * i / RATE) * g; } return loop(x, 0); }

// n: how many takes. spread: how far a take may be moved up or down, in semitones. gap: the least time between two of them, in seconds
const many = (n, spread, gap, f) => ({ n, spread, gap, f });
export const BANKS = {
  bump: many(4, 2.2, .07, bump), crunch: many(4, 2, .12, crunch), glass: many(3, 2, .2, glass), splash: many(2, 1.5, .4, splash), whoosh: many(3, 2.5, .12, whoosh), shift: many(4, 1.2, .06, shift), pop: many(4, 2.5, 0, (r, i) => { const x = pop(31 + i * 7).map(v => v * .5); add(x, burst(r, .1, 950, .5, .014), 5); add(x, burst(r, .04, 2600, .7, .005), 3); return shot(x); }),
  step: many(6, 1.6, .1, r => step(r)), soft: many(6, 1.6, .1, r => step(r, 1)), open: many(2, .8, .2, r => door(r)), shut: many(3, .8, .2, r => door(r, 1)), click: many(3, .5, .025, click), up: many(2, .4, .05, r => sweep(r, 1)), down: many(2, .4, .05, r => sweep(r)), bird: many(5, 2.5, .3, bird), start: many(1, .4, 0, () => starter()), meow: many(4, 1.6, .25, meow), purr: many(2, 1, 1.2, purr),
  shutter: many(0, 1, .1), bov: many(0, 1.5, .2)                // only as recordings: without them sound.js makes its own
};
export const LOOPS = { squeal, gravel, road, scrape, passing, waves, day: () => insects(), night: () => insects(1), horn };
export const take = (name, i) => BANKS[name].f(rand(name.length * 977 + name.charCodeAt(0) * 31 + i * 101), i);
// everything there is to work out, in the order in which it is wanted
export const LIST = [...['start', 'click', 'up', 'down', 'pop', 'shut', 'open', 'shift', 'bump', 'crunch', 'step', 'soft', 'whoosh', 'glass', 'splash'].flatMap(k => Array.from({ length: BANKS[k].n }, (_, i) => [k, i])), ...['horn', 'squeal', 'road', 'gravel', 'passing', 'scrape', 'waves', 'night', 'day'].map(k => [k]), ...Array.from({ length: BANKS.bird.n }, (_, i) => ['bird', i]), ...['meow', 'purr'].flatMap(k => Array.from({ length: BANKS[k].n }, (_, i) => [k, i]))];
