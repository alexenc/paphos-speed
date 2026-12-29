// This file plays and mixes all sound: the engines (engine.js, worked out in code) and everything else (recordings from audio/takes.bin, or sfx.js where there is none).
//   engines, tyres, wind, sea, other cars -> bed: steps back for a moment when something hits (duck)  \
//   crashes, bangs, doors, steps          -> hits, with an echo from the houses around you (space)      > world: goes dull and fades while the game is paused -> out
//   beeps and buttons                     -> ui: always clear                                        -> out -> limiter
// Whatever happens often is never played twice the same: sfx() takes another take, a little higher or lower, louder or softer. Notes that mean something (beep, gate, win) stay in tune.
import { RATE, LEVELS, loop } from './engine.js';
import { BANKS, LOOPS, LIST, take } from './sfx.js';
let ac, out, o = {}; export let ready = false;
const SETS = {}, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a), semi = n => 2 ** (n / 12), setOf = kind => ({ sti: 'sti', cayman: 'six', s2000: 'vtec', evo: 'evo', gc8: 'gc8', golfr: 'golf', wagon: 'wrx', bike: 'vtec' })[kind] || 'four';
// the loops of one engine. Another core works them out (engine.js as a worker); where that is not possible they are made here, a few at a time. now: they are needed at once
const LOOPN = LEVELS.length * 2, put = (S, i, q) => { if (S.L[i]) return; S.L[i] = { data: q.data, rpm: q.rpm, on: !(i & 1), k: i >> 1 }; if (++S.n === LOOPN) S.done = true; }; let helper;
function build(set, now) {
  const S = SETS[set] ||= { L: [], done: false, n: 0 }; if (S.done) return S; const step = () => { for (let i = 0; i < LOOPN; i++) if (!S.L[i]) { put(S, i, loop(set, LEVELS[i >> 1], !(i & 1))); return; } }, slow = () => { if (S.done) return; step(); setTimeout(slow, 8); };
  if (now) { while (!S.done) step(); return S; } if (S.asked) return S; S.asked = true;
  if (helper === undefined) try { helper = new Worker('./engine.js', { type: 'module' }); helper.onmessage = e => put(SETS[e.data.kind], e.data.i, e.data); helper.onerror = e => { e.preventDefault?.(); helper = null; for (const k in SETS) if (SETS[k].asked && !SETS[k].done) { SETS[k].asked = false; build(k); } }; } catch { helper = null; }
  if (helper) helper.postMessage(set); else setTimeout(slow, 8); return S;
}
const live = () => !(ac instanceof OfflineAudioContext);                  // the tests work out sound ahead of time and can't wait
// The recordings, all in one file that art/takes.py makes. The file is not in the repository (see CREDITS.md): without it everything comes from sfx.js.
const REC = new Map(); let asked = null;
export const recordings = () => asked ||= (async () => {
  try {
    const r = await fetch('./audio/takes.bin'); if (!r.ok) return 0; const b = await r.arrayBuffer(), n = new DataView(b).getUint32(0, true), I = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
    const x = (await new OfflineAudioContext(1, 1, I.rate).decodeAudioData(b.slice(4 + n))).getChannelData(0); let d = 0; for (let i = 0; i < I.click * 2.5; i++) if (Math.abs(x[i]) > Math.abs(x[d])) d = i; d -= I.click;          // some browsers leave silence in front: the click tells how much
    const cut = ([at, len, g]) => { const q = new AudioBuffer({ length: len, sampleRate: I.rate }), y = q.getChannelData(0); for (let i = 0; i < len; i++) y[i] = (x[at + d + i] || 0) * g; return q; };
    for (const [k, v] of Object.entries(I.takes)) REC.set(k, v[0].length ? v.map(cut) : cut(v));
    if (ac && o.live) { for (const k in o.live) if (REC.has(k)) { const L = o.live[k]; delete o.live[k]; L.g.gain.setTargetAtTime(0, ac.currentTime, .05); L.s.stop(ac.currentTime + .4); } traffic([]); others([]); } return REC.size;          // what is already playing starts again with the recording
  } catch { return 0; }
})();
// the other sounds of sfx.js, one at a time in the same way
const TAKES = new Map(), have = k => REC.has(k) || TAKES.has(k); let filled = 0, filling = false;
const sample = (k, i) => { const r = REC.get(k); if (r) return i === undefined ? r : r[i]; const id = i === undefined ? k : k + i; let b = TAKES.get(id); if (!b) TAKES.set(id, b = i === undefined ? LOOPS[k]() : take(k, i)); if (b instanceof Float32Array && ac) TAKES.set(id, b = buf(ac, b)); return b; };
function fill() { if (filling) return; filling = true; const step = () => { let q; do q = LIST[filled++]; while (q && REC.has(q[0])); if (!q) return; sample(...q); setTimeout(step, 12); }; Promise.race([recordings(), new Promise(r => setTimeout(r, 4000))]).then(() => setTimeout(step, 400)); }
export const early = kind => { build(setOf(kind)); };                       // while the game loads
export const prepare = (kind = 'sti') => { build(setOf(kind)); setTimeout(() => build('four'), 1500); fill(); };
const buf = (A, x) => { const b = A.createBuffer(1, x.length, RATE); b.getChannelData(0).set(x); return b; };

// A playing engine: all loops run in step and only their loudness changes. They must start at their right speed: any that starts slower or faster falls out of step
// for good, and then two of them cancel each other out and the engine goes quiet at some speeds.
export function voice(A, set, to, rpm = 850) {
  const S = build(set, true), g = A.createGain(), t = A.currentTime + .02, x0 = clamp(rpm, 500, 9200); g.gain.value = 0; g.connect(to); const L = S.L.map(q => { const s = A.createBufferSource(), v = A.createGain(); if (!q.buf) { q.buf = buf(A, q.data); q.data = null; } s.buffer = q.buf; s.loop = true; s.playbackRate.value = x0 / q.rpm; v.gain.value = 0; s.connect(v).connect(g); s.start(t); return { ...q, s, v }; });
  return { set, g, stop() { for (const q of L) { q.s.stop(); q.v.disconnect(); } g.disconnect(); }, play(t, rpm, load, vol, ease = .03) {
    const x = clamp(rpm, 500, 9200); let k = 0; while (k < LEVELS.length - 2 && x > LEVELS[k + 1]) k++; const f = clamp(Math.log(x / LEVELS[k]) / Math.log(LEVELS[k + 1] / LEVELS[k]), 0, 1);
    for (const q of L) { q.s.playbackRate.setTargetAtTime(x / q.rpm, t, ease); q.v.gain.setTargetAtTime((q.k === k ? 1 - f : q.k === k + 1 ? f : 0) * (q.on ? load : 1 - load), t, ease); } g.gain.setTargetAtTime(vol, t, Math.min(.05, ease * 1.7));
  } };
}
// what the engine does at time t after the key is turned: cranking, catching with a flare, settling to idle
export const CRANK = .82, flare = t => t < CRANK ? 0 : 1250 * Math.exp(-(t - CRANK) / .42) * (1 - Math.exp(-(t - CRANK) / .06)) + 260 * Math.exp(-(t - CRANK) / 3.5);

// ---------- the mixer
const gain = (v = 0, to = out) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; };
const filt = (type, f, q, to) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
const osc = (type, to) => { const s = ac.createOscillator(); s.type = type; s.connect(to); s.start(); return s; };
const hiss = to => { const s = ac.createBufferSource(); s.buffer = o.nb; s.loop = true; s.connect(to); s.start(); return s; };
const side = (p, to) => { const n = ac.createStereoPanner?.(); if (!n) return to; n.pan.value = clamp(p, -1, 1); n.connect(to); return n; };
// light: for phones, without the echo and with fewer cars
export function startAudio(vol, light) {
  if (ac) { pauseAudio(false); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  ac = new A(); wire(ac, vol, light); ready = true; fill();
}
export function wire(ctx, vol, light = false) {                            // also used by the tests, with an offline context
  ac = ctx; o = { light, last: {}, live: {}, n: 0 }; far.clear(); near.clear(); const lim = ac.createDynamicsCompressor(); lim.threshold.value = -11; lim.knee.value = 8; lim.ratio.value = 14; lim.attack.value = .002; lim.release.value = .16; lim.connect(ac.destination); out = gain(vol, lim);
  const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; o.nb = nb;
  o.ui = gain(1, out); o.world = gain(1, out); o.dull = filt('lowpass', 20000, .5, o.world); o.bed = gain(1, o.dull); o.hits = gain(1, o.dull); o.hull = filt('lowpass', 18000, .5, o.bed);    // hull: what the cabin keeps out
  o.cab = filt('lowpass', 9000, .5, o.bed); o.boom = filt('lowshelf', 130, 1, o.cab); o.boom.gain.value = 0; o.eng = o.boom; { const w = ac.createWaveShaper(); w.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 7 + .6) - Math.tanh(.6)); w.connect(filt('highpass', 240, .7, filt('lowpass', 1300, .7, gain(.3, o.cab)))); o.boom.connect(filt('lowpass', 230, .7, w)); }   // overtones of the deepest notes: a small speaker can't play those notes, but the ear adds them when it hears their overtones
  o.v = null; o.on = false; o.t0 = -9; o.load = 0; o.peak = 0; o.gear = null;
  if (!light) { const c = ac.createConvolver(); c.buffer = street(); c.connect(o.dull); o.send = gain(0, c); o.hits.connect(o.send); o.cab.connect(gain(.3, o.send)); }
  o.turboG = gain(0, o.bed); o.turbo = osc('sine', o.turboG); o.spoolG = gain(0, o.bed); o.spool = filt('bandpass', 2500, 7, o.spoolG); hiss(o.spool); o.windG = gain(0, o.hull); o.wf = filt('lowpass', 500, .4, o.windG); hiss(o.wf);
  o.nosG = gain(0, o.bed); hiss(filt('bandpass', 6200, .7, o.nosG)); hiss(filt('bandpass', 900, 2, o.nosG)); o.bovG = gain(0, o.cab); o.bf = filt('bandpass', 3000, .8, o.bovG); hiss(o.bf);
  o.sea = side(0, o.hull);
}
// what comes back from walls on both sides of a street: a few clear echoes, then a short blur
function street() {
  const n = Math.round(ac.sampleRate * .75), b = ac.createBuffer(2, n, ac.sampleRate); for (const c of [0, 1]) { const x = b.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const t = i / ac.sampleRate; l += ((Math.random() * 2 - 1) * Math.exp(-t / .13) * Math.min(1, t / .03) - l) * .32; x[i] = l; } for (const [t, g] of [[.019, .8], [.031, .62], [.047, .5], [.068, .36], [.096, .24]]) x[Math.round((t + c * .0043) * ac.sampleRate)] += g; } return b;
}
export function setVol(v) { if (out) out.gain.value = v; }
// a paused game goes dull and fades while the buttons stay clear; a page nobody sees makes no sound at all
export function pauseAudio(p) { if (!ac || !o.world) return; if (document.hidden) { ac.suspend(); return; } ac.resume(); const t = ac.currentTime; o.dull.frequency.setTargetAtTime(p ? 260 : 20000, t, p ? .07 : .12); o.world.gain.setTargetAtTime(p ? 0 : 1, p ? t + .06 : t, p ? .2 : .05); }
// everything that goes on all the time steps back by k (0 to 1) for hold seconds, so that a blow is heard without being loud
function duck(k, hold = .08) { const g = o.bed.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(1 - clamp(k, 0, .8), t, .006); g.setTargetAtTime(1, t + .02 + hold, .14); }
// one sound out of a bank. Never the same take twice running, and not again before its gap is over
export function sfx(k, v = 1, { rate = 1, vary = 1, pan = 0, at = 0, to = o.hits } = {}) {
  if (!ac || !to || v < .004) return; const O = o, B = BANKS[k], t = ac.currentTime + at, l = O.last[k]; if (l && Math.abs(t - l.t) < B.gap || O.n > 40) return; const n = REC.get(k)?.length ?? B.n; let i = Math.floor(Math.random() * n); if (l?.i === i && n > 1) i = (i + 1) % n; O.last[k] = { t, i };
  const s = ac.createBufferSource(), p = pan ? side(pan, to) : to, g = gain(v * rnd(.86, 1.14), p); s.buffer = sample(k, i); s.playbackRate.value = rate * semi(rnd(-1, 1) * B.spread * vary); s.connect(g); s.start(t); O.n++; s.onended = () => { O.n--; g.disconnect(); if (p !== to) p.disconnect(); };
}
// a loop that only gets louder or softer, higher or lower
function level(k, v, rate, t, ease = .06, to = o.hull) { let L = o.live[k]; if (!L) { if (v < .003 || ready && !have(k)) return; const s = ac.createBufferSource(), g = gain(0, to); s.buffer = sample(k); s.loop = true; s.playbackRate.value = rate; s.connect(g); s.start(); L = o.live[k] = { s, g }; } L.g.gain.setTargetAtTime(v, t, ease); L.s.playbackRate.setTargetAtTime(rate, t, .07); }

// ---------- the player's car
const loud = (set, rpm, load) => .64 * (set === 'sti' || set === 'evo' || set === 'gc8' ? 1 : set === 'wrx' ? .85 : set === 'six' ? .85 : set === 'vtec' ? .72 + .3 * clamp((rpm - 5800) / 500, 0, 1) * load : .6) * (.55 + .32 * Math.min(1, rpm / 6500) + .5 * load);
// dirt: off the road. rub: 1 while the car slides along something. gear: for the sound of the lever. vent: the turbo lets its pressure go when you lift off. shift: the clutch is down, so the engine eases off
export function engine(rpm, load, boost, skid, speed, on, { kind = 'sti', red = 7600, inside = false, running = false, tow = 0, lim = false, exh = 0, nos = 0, dirt = false, rub = 0, gear = null, vent = false, shift = false, t = ac?.currentTime } = {}) {
  if (!ac) return; const set = setOf(kind), sti = set === 'sti', dt = clamp(t - (o.lt ?? t - 1 / 60), .001, .1), ease = k => 1 - Math.exp(-dt * k); o.lt = t;
  if (on && !build(set, !live()).done) on = false;                         // its sound is still being worked out: the engine starts in a moment
  if (on && (!o.on || o.v?.set !== set)) { if (o.v && o.v.set !== set) { const w = o.v; w.g.gain.setTargetAtTime(0, t, .03); setTimeout(() => w.stop(), 400); o.v = null; } o.v ||= voice(ac, set, o.eng, rpm); o.t0 = running ? -9 : Math.max(t, o.belt || 0); if (!running) sfx('start', sti ? .5 : .4, { rate: sti ? 1 : 1.12, at: Math.max(0, o.t0 - ac.currentTime), to: o.eng }); o.gear = gear; } o.on = on;
  if (o.v) {
    const age = t - o.t0, crank = on && age < CRANK, wob = rpm < 1300 ? Math.sin(t * 5.1) * 9 + Math.sin(t * 13.7) * 7 : 0, r = Math.max(rpm, on ? Math.min(rpm + flare(age), 2300) : 0) + wob; let l = Math.max(shift ? 0 : load, age < CRANK + .3 && !crank ? .6 : 0);
    if (vent && boost > .35 && o.load > .5 && load < .2 && !lim && t - (o.vt ?? -9) > .8) bov(.75);
    o.load += (l - o.load) * ease(lim ? 138 : 26);   // on the limiter the load jumps between full and nothing
    o.v.play(t, on ? r : 420, clamp(o.load, 0, 1), !on || crank ? 0 : loud(set, rpm, o.load) * (1 + .22 * exh) * (lim && load < .1 ? .3 : 1), lim ? .008 : on ? .03 : .16);
    if (sti || exh === 2) { o.peak = Math.max(o.peak - dt * 1.2, load > .6 && rpm > 3900 ? 1 : 0); if (o.peak > .5 && load < .15 && !lim) { o.peak = 0; const n = 2 + Math.floor(Math.random() * 4); let at = .07; for (let i = 0; i < n; i++) { sfx('pop', rnd(.16, .38), { at, to: o.eng, rate: rnd(.85, 1.25) }); at += rnd(.05, .18); } } }   // crackle when you lift off
    if (on && gear !== o.gear) { if (gear !== null && o.gear !== null) sfx('shift', inside ? .3 : .13, { rate: gear > o.gear ? 1.06 : .94 }); o.gear = gear; }
  }
  o.cab.frequency.setTargetAtTime(inside ? 1500 : 9000, t, .08); o.hull.frequency.setTargetAtTime(inside ? 2400 : 18000, t, .08); o.boom.gain.setTargetAtTime((inside ? 4 : 0) + exh * 3, t, .08); o.nosG.gain.setTargetAtTime((nos || 0) * .16, t, .04);
  o.turbo.frequency.setTargetAtTime(1900 + boost * 5600 + rpm * .12, t, .12); o.turboG.gain.setTargetAtTime(on ? boost * boost * .006 : 0, t, .1); o.spool.frequency.setTargetAtTime(1500 + boost * 3800, t, .12); o.spoolG.gain.setTargetAtTime(on ? boost * (.03 + (shift ? 0 : load) * .09) : 0, t, .1);
  // the tyres: their voice rises with the speed of the slide. Off the road they throw stones instead
  level('squeal', dirt ? 0 : skid ** 1.2 * .55, .8 + .32 * Math.min(1, speed / 34) + .05 * skid + Math.sin(t * 7.3) * .012, t, .045); level('gravel', dirt ? Math.min(.55, speed / 26) + Math.min(.5, skid) * Math.min(1, speed / 6) : 0, .72 + Math.min(.6, speed / 50), t); level('road', dirt ? 0 : Math.min(.42, (speed / 50) ** 1.4 * .4), .62 + Math.min(.8, speed / 60), t, .1); level('scrape', rub * Math.min(1, speed / 14) * .55, .8 + Math.min(.5, speed / 60), t, .03);
  o.windG.gain.setTargetAtTime(Math.min(.28, speed * speed * .00012) * (1 - .65 * tow) * (1 + .12 * Math.sin(t * 1.9) * Math.sin(t * .73)), t, .1); o.wf.frequency.setTargetAtTime(250 + speed * 16, t, .1);
}

// The cars of the other players: the nearest few, each from its own side, duller and quieter with distance.
// q: id, kind, rpm, load, skid, horn, meow (the horn meows), d (metres from the camera), pan (-1 left to 1 right), away (m/s, for the pitch as it passes)
const REACH = 170, far = new Map(), near = new Map(), doppler = v => 343 / (343 + clamp(v || 0, -90, 90));
function farCar(set, rpm) {
  const pan = side(0, o.hull), air = filt('lowpass', 6000, .5, pan), skid = gain(0, air), horn = gain(0, air), src = [], soft = filt('lowpass', 2600, .7, horn); for (const [k, rate, to] of [['squeal', 1, skid], ['horn', .89, soft]]) { const s = ac.createBufferSource(); s.buffer = sample(k); s.loop = true; s.playbackRate.value = rate; s.connect(to); s.start(0, Math.random() * s.buffer.duration); src.push(s); }
  return { set, v: voice(ac, set, air, rpm), air, pan, skid, horn, load: 0, end() { const t = ac.currentTime; for (const g of [this.v.g, skid, horn]) g.gain.setTargetAtTime(0, t, .08); setTimeout(() => { this.v.stop(); src.forEach(s => s.stop()); air.disconnect(); if (pan !== o.hull) pan.disconnect(); }, 600); } };
}
export function others(list, max = 5) {
  if (!ac || !o.nb) return; const t = ac.currentTime, L = list.filter(q => q.d < REACH && isFinite(q.pan)).sort((a, b) => a.d - b.d).slice(0, max), keep = new Set();
  for (const q of L) {
    const set = setOf(q.kind), dop = doppler(q.away); if (!SETS[set]?.done) { if (!SETS[set]) build(set); continue; } let c = far.get(q.id); if (c && c.set !== set) { c.end(); c = null; } if (!c) far.set(q.id, c = farCar(set, q.rpm * dop)); keep.add(q.id);
    const g = clamp((REACH - q.d) / 50, 0, 1) / (1 + (q.d / 14) ** 1.4); c.load += (clamp(q.load, 0, 1) - c.load) * .2; c.v.play(t, q.rpm * dop, c.load, loud(set, q.rpm, c.load) * (1 + .22 * (q.exh || 0)) * g, .06);
    c.air.frequency.setTargetAtTime(700 + 7300 / (1 + (q.d / 40) ** 2), t, .1); c.pan.pan?.setTargetAtTime(clamp(q.pan, -1, 1) * .8, t, .08); c.skid.gain.setTargetAtTime(clamp(q.skid, 0, 1) * .5 * g, t, .06); c.horn.gain.setTargetAtTime(q.horn && !q.meow ? .8 * g : 0, t, .02);
    const mew = !!(q.horn && q.meow); if (mew && !c.mew) sfx('meow', .95 * g, { rate: .95, pan: q.pan * .8 }); c.mew = mew;   // the horn from the hidden cats: one meow each time it is pressed
  }
  for (const [id, c] of far) if (!keep.has(id)) { c.end(); far.delete(id); }
}
export const heardCars = () => [...far.keys()];
// The traffic: one loop for each of the nearest cars. q: id, v (m/s), size (1 is a car, less is bigger), d, pan, away, front (m ahead of you, less than 0 behind), rel (m/s between you and it)
export function traffic(list) {
  if (!ac || !o.hull || ready && !have('passing')) return; const t = ac.currentTime, keep = new Set();
  for (const q of list.filter(q => q.d < 70 && isFinite(q.pan)).sort((a, b) => a.d - b.d).slice(0, o.light ? 2 : 5)) {
    let c = near.get(q.id); if (!c) { const pan = side(q.pan * .8, o.hull), g = gain(0, pan), air = filt('lowpass', 3000, .5, g), s = ac.createBufferSource(); s.buffer = sample('passing'); s.loop = true; s.connect(air); s.start(0, Math.random() * 1.4); near.set(q.id, c = { s, g, air, pan, front: q.front }); } keep.add(q.id);
    const go = Math.min(1, q.v / 14); c.g.gain.setTargetAtTime((.1 + .55 * go) * clamp((70 - q.d) / 25, 0, 1) / (1 + (q.d / 8) ** 1.5), t, .08); c.s.playbackRate.setTargetAtTime(q.size * (.6 + .5 * go) * doppler(q.away), t, .06); c.air.frequency.setTargetAtTime(500 + 6500 / (1 + (q.d / 18) ** 2), t, .1); c.pan.pan?.setTargetAtTime(clamp(q.pan, -1, 1) * .85, t, .06);
    if (c.front > 0 && q.front <= 0 && q.d < 9 && q.rel > 11) sfx('whoosh', Math.min(.55, (q.rel - 6) / 50), { pan: q.pan, rate: (.8 + q.rel / 110) * q.size, to: o.hull }); c.front = q.front;          // the rush of air as you pass each other
  }
  for (const [id, c] of near) if (!keep.has(id)) { c.g.gain.setTargetAtTime(0, t, .1); setTimeout(() => { c.s.stop(); c.g.disconnect(); if (c.pan !== o.hull) c.pan.disconnect(); }, 600); near.delete(id); }
}

// ---------- the place around you
// sea, green: 0 to 1, how close they are. from: the side the sea is on. fast: 0 to 1, driving. room: inside a building
export function ambient({ sea = 0, from = 0, green = 0, night = false, fast = 0, room = false }) {
  if (!ac || !o.hull) return; const t = ac.currentTime, k = (room ? .12 : 1) * (1 - .75 * fast); o.sea.pan?.setTargetAtTime(clamp(from, -1, 1) * .7, t, .3); level('waves', sea ** 1.5 * .5 * k, .95 + .06 * Math.sin(t * .11), t, .5, o.sea); level('day', night ? 0 : green * .055 * k, 1 + .03 * Math.sin(t * .07), t, .8); level('night', night ? green * .075 * k : 0, 1, t, .8);
  if (!night && green * k > .15 && t > (o.tweet ?? t + 1)) { sfx('bird', rnd(.05, .16) * green * k, { pan: rnd(-.9, .9), to: o.hull }); o.tweet = t + rnd(1.5, 8); } o.tweet ??= t + 2;
}
export const space = k => o.send?.gain.setTargetAtTime(clamp(k, 0, 1) * .6, ac.currentTime, .2);          // 0 open country, 1 a narrow street, a room or under a bridge

// ---------- things that happen
// a crash, v 0 to 1.6. More of it the harder it is: a knock, then bent metal, then glass; the harder, the deeper
export function crash(v, pan = 0) {
  if (!ac || !o.hits) return; v = clamp(v, 0, 1.6); const hard = clamp((v - .3) / .9, 0, 1), rate = 1.14 - .24 * hard; pan *= .7; sfx('bump', .5 + .8 * Math.min(1, v), { rate, pan: pan * .5 }); if (v > .42) sfx('crunch', .5 + 1.1 * hard, { rate, pan }); if (v > .75) sfx('glass', .2 + .5 * hard, { pan, at: rnd(.03, .07) }); duck(.3 + .45 * hard, .05 + .17 * hard);
}
export const thump = v => { if (ac && o.hits) { sfx('bump', Math.min(1, v), { rate: .72 }); duck(.4 * v, .1); } }, splash = () => { if (ac && o.hits) { sfx('splash', .8); duck(.5, .3); } };
let meows = false; export const catHorn = v => { meows = v; };                // the horn that the hidden cats give you (cats.js)
export const horn = on => { if (meows) return on && sfx('meow', .95, { rate: .95 }); if (ac && o.hits) level('horn', on ? .68 : 0, 1, ac.currentTime, on ? .008 : .025, o.hits); };
// getting in: door, then the key. Getting out: open, then shut
export function door(into) { if (!ac || !o.hits) return; sfx('open', into ? .3 : .38); sfx('shut', into ? .6 : .5, { at: into ? .24 : .46 }); o.belt = into ? ac.currentTime + .44 : 0; }
export function foot(run, soft) { if (!ac || !o.hits) return; o.leg = !o.leg; sfx(soft ? 'soft' : 'step', .1 + .14 * clamp(run, 0, 1), { rate: (o.leg ? 1.03 : .97) * (1 + .08 * run), pan: o.leg ? .09 : -.09 }); }
export function land(v, soft) { if (!ac || !o.hits) return; sfx(soft ? 'soft' : 'step', .2 + .25 * clamp(v, 0, 1), { rate: .8 }); sfx('bump', .12 * clamp(v, 0, 1), { rate: 1.25 }); }
const blip = (g, v, d) => { if (!ac) return; const t = ac.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); };
// the pressure let go between gears: air that swells for a moment and sinks. If it started at once it would sound like a small explosion
export function bov(v) {
  if (!o.bovG) return; const t = ac.currentTime; if (t - (o.vt ?? -9) < .2) return; o.vt = t; if (REC.has('bov')) return sfx('bov', v, { to: o.cab }); const k = semi(rnd(-2.5, 2.5)), f = o.bf.frequency, g = o.bovG.gain;
  f.cancelScheduledValues(t); f.setValueAtTime(4600 * k, t); f.exponentialRampToValueAtTime(1700 * k, t + .45); g.cancelScheduledValues(t); g.setValueAtTime(0, t); g.linearRampToValueAtTime(v * rnd(.19, .24), t + .03); g.setTargetAtTime(0, t + .07, rnd(.11, .15));
}
// one ignition cut on the rev limiter
export const limiter = () => { if (ac) sfx('pop', .6, { rate: .91, vary: .5, to: o.eng }); };
export const bang = v => { if (ac && o.hits && v > .02) { sfx('pop', v * .95, { rate: .6 }); sfx('pop', v * .4, { rate: 1.2, at: .012 }); if (v > .3) duck(.3 * v, .02); } };   // anti-lag: a deep bang with a crack on top

// ---------- notes and buttons. A note is a small bell: its upper tones die first
function note(f, d, v = .27, at = 0) { const t = ac.currentTime + at; for (const [m, g, k] of [[1, 1, 1], [2, .32, .6], [3.01, .13, .35]]) { if (f * m > 12000) continue; const s = ac.createOscillator(), a = ac.createGain(); s.frequency.value = f * m; s.connect(a).connect(o.ui); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(v * g, t + .004); a.gain.exponentialRampToValueAtTime(.0001, t + .004 + d * k + .05); s.start(t); s.stop(t + d * k + .08); s.onended = () => a.disconnect(); } }
// low notes mean no: they are dull and sink
export function beep(f = 660, d = .15) { if (!ac || !o.ui) return; if (f >= 320) return note(f, d); const t = ac.currentTime, s = ac.createOscillator(), g = ac.createGain(); s.type = 'triangle'; s.frequency.setValueAtTime(f * 1.12, t); s.frequency.exponentialRampToValueAtTime(f * .88, t + d + .04); s.connect(g).connect(o.ui); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.34, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + d + .06); s.start(t); s.stop(t + d + .08); }
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
// gate i of n (from 1): every one is a step higher than the last, so you hear how far you have come
export function gate(i, n = 10) { if (!ac || !o.ui) return; const k = Math.min(10, Math.round(n > 11 ? (i - 1) / (n - 1) * 10 : i - 1)), f = 587 * semi(SCALE[Math.max(0, k)]); note(f, .16, .22); note(f * 1.5, .2, .13, .055); }
export function win() { if (!ac || !o.ui) return; duck(.45, .7); [0, 4, 7, 12].forEach((s, i) => note(659 * semi(s), i === 3 ? .7 : .2, .2, i * .095)); [4, 7].forEach(s => note(659 * semi(s), .6, .09, .285)); }
export const ui = (k = 'click', v = 1) => { if (ac && o.ui) sfx(k, .2 * v, { to: o.ui }); };
export const clock = n => { if (ac && o.ui) sfx('click', .4, { rate: n % 2 ? .8 : .62, vary: 0, to: o.ui }); };               // the last seconds
// a big ball full of air: a hollow note that falls, v 0 to 1
export function bonk(v) { if (!ac || !o.hits) return; const t = ac.currentTime, k = semi(rnd(-1.8, 1.8)), s = ac.createOscillator(), g = ac.createGain(); s.type = 'triangle'; s.frequency.setValueAtTime((250 + v * 130) * k, t); s.frequency.exponentialRampToValueAtTime(95 * k, t + .16); s.connect(g).connect(o.hits); s.start(); blip(g, .05 + v * .5, .24); s.stop(t + .3); sfx('step', .1 + v * .2, { rate: .8 }); }
// noise in one band, gliding from f to to
const puff = (f, q, v, d, at = 0, to = f, out = o.hits) => { if (!ac || !o.nb) return; const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = o.nb; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + d); s.connect(b).connect(g).connect(out); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.start(t, Math.random()); s.stop(t + d + .02); s.onended = () => g.disconnect(); };
// a speed camera: the click of the shutter and the whine of the flash charging again
export function shutter() { if (!ac || !o.nb) return; const k = semi(rnd(-1, 1)); if (REC.has('shutter')) sfx('shutter', .7); else for (const [d, f, v] of [[0, 3800, .5], [.07, 2600, .36], [.14, 4200, .3]]) puff(f * k, 1.2, v, .045, d); const t = ac.currentTime, w = ac.createOscillator(), g = ac.createGain(); w.frequency.setValueAtTime(2400, t + .2); w.frequency.exponentialRampToValueAtTime(7200, t + .9); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.012, t + .3); g.gain.linearRampToValueAtTime(0, t + .95); w.connect(g).connect(o.hits); w.start(t); w.stop(t + 1); }
// a part going on in the workshop: the rattle of an air wrench, then the clunk
export function fitted(id) { if (!ac || !o.nb) return; const k = semi(rnd(-2, 2)); if (!/^(vy|fi|ti|ne)$/.test(id)) for (const [a, n] of [[0, 9], [.38, 7]]) for (let i = 0; i < n; i++) puff((2300 + i * 90) * k, 2, .5, .03, a + i * .032); else puff(5200 * k, 2, .2, .5); puff(240 * k, 2, 1.1, .16, .72); sfx('shut', .3, { at: .72, rate: 1.2 }); }
// paintball: the gun, the ball that bursts, the mark of a hit and the hopper being filled
export const marker = v => { const k = semi(rnd(-1.6, 1.6)), l = rnd(.88, 1.1) * v; puff(1500 * k, .8, l * 1.1, .07, 0, 420 * k); puff(190 * k, 1.6, l * 1.5, .06); puff(5200 * k, .7, l * .3, .035); }, splat = v => { const k = semi(rnd(-3, 3)); puff(900 * k, .9, v * 1.3, .1, 0, 260 * k); puff(3600 * k, 1.4, v * .4, .05); }, tick = k => { puff(k ? 5200 : 3900, 9, .9, .05, 0, undefined, o.ui); if (k) puff(6400, 9, .8, .08, .06, undefined, o.ui); }, rattle = () => { for (let i = 0; i < 12; i++) puff(rnd(2300, 4000), 7, .22, .03, .12 + i * .075 + Math.random() * .03); puff(700, 3, .6, .05, 1.3); };
