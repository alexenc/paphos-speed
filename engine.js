// Engine sound, worked out from the engine itself: one pressure pulse per cylinder, sent through the exhaust.
// The rumble of the STI comes from its headers: the pipes of the left bank are longer, so with firing order 1-3-2-4 two
// strong pulses are followed by two late, weaker, duller ones. The other cars fire evenly.
// Everything is rendered once into short loops, one per engine speed and throttle, and sound.js blends them.
export const RATE = 32000, LEVELS = [850, 1100, 1450, 1900, 2500, 3250, 4200, 5400, 6900];
const KIND = {
  sti: { late: .0024, weak: .52, dull: 1, peaks: [[62, 1.6, 5], [118, 2, 7], [215, 2.2, 5], [410, 1.8, 3], [900, 1.1, 2]], pipe: .0148, refl: -.42, head: .0047, back: .34, low: 2400, open: 3200, rough: 1 },
  // the WRX wagon: the same uneven beat through a longer, quieter road exhaust
  wrx: { late: .0024, weak: .56, dull: 1, peaks: [[58, 1.6, 5], [112, 2, 6], [205, 2.1, 4], [390, 1.6, 2.4], [820, 1, 1.4]], pipe: .0156, refl: -.38, head: .0047, back: .3, low: 2100, open: 2900, rough: .85 },
  // flat six: six even pulses, three on each side, each side with its own silencer; and a four with short, open pipes that turns to 9,000
  six: { n: 6, late: 0, weak: .8, dull: 0, peaks: [[130, 1.6, 4], [265, 2, 6], [520, 1.8, 5], [1050, 1.4, 4]], pipe: .0098, refl: -.36, head: .0034, back: .28, low: 2100, open: 3300, rough: .35 },
  // the Evo's turbo four through a wide-open pipe
  evo: { late: 0, weak: .92, dull: 0, peaks: [[82, 1.6, 6], [165, 1.8, 7], [335, 1.8, 6], [720, 1.4, 4], [1700, 1.2, 3]], pipe: .0135, refl: -.4, head: .0038, back: .32, low: 2300, open: 3900, rough: .9 },
  // the 22B: the same uneven beat as the STI, deeper, through an open rally pipe
  gc8: { late: .0027, weak: .5, dull: 1, peaks: [[54, 1.6, 6], [104, 2, 8], [196, 2.2, 6], [390, 1.7, 4], [980, 1.1, 4], [1900, 1.2, 2]], pipe: .0162, refl: -.44, head: .0052, back: .36, low: 2600, open: 3900, rough: 1.1 },
  // the Golf R: an even turbo four behind four pipes, deep and smooth
  golf: { late: 0, weak: .95, dull: 0, peaks: [[74, 1.6, 6], [148, 1.9, 7], [300, 1.8, 5], [620, 1.4, 2]], pipe: .0142, refl: -.36, head: .0036, back: .26, low: 1900, open: 3100, rough: .55 },
  vtec: { late: 0, weak: .97, dull: 0, peaks: [[115, 1.6, 2], [290, 2, 5], [640, 1.8, 5], [1500, 1.3, 5]], pipe: .0086, refl: -.34, head: .0026, back: .3, low: 2300, open: 4300, rough: .4 },
  four: { late: 0, weak: 1, dull: 0, peaks: [[95, 1.5, 3], [190, 1.8, 4], [380, 1.6, 2]], pipe: .012, refl: -.25, head: .003, back: .15, low: 1500, open: 2100, rough: .5 },
};
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rand = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// second-order filters run in place; the loop is gone through twice so that its end meets its beginning
export function biquad(x, type, f, q, gain = 0) {
  const w = 2 * Math.PI * Math.min(f, RATE * .45) / RATE, c = Math.cos(w), a = Math.sin(w) / 2 / q, A = 10 ** (gain / 40); let b0, b1, b2, a0, a1 = -2 * c, a2;
  if (type === 'low') { b1 = 1 - c; b0 = b2 = b1 / 2; a0 = 1 + a; a2 = 1 - a; } else if (type === 'high') { b1 = -1 - c; b0 = b2 = -b1 / 2; a0 = 1 + a; a2 = 1 - a; } else if (type === 'band') { b0 = a; b1 = 0; b2 = -a; a0 = 1 + a; a2 = 1 - a; } else { b0 = 1 + a * A; b1 = a1; b2 = 1 - a * A; a0 = 1 + a / A; a2 = 1 - a / A; }
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; const n = x.length, o = new Float32Array(n);
  for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; o[i] = y; } x.set(o); return x;
}
function echo(x, d, g, cut) { const n = x.length, D = Math.round(d * RATE), o = new Float32Array(n); let l = 0; for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) { l += (o[(i - D % n + n) % n] - l) * cut; o[i] = x[i] + g * l; } x.set(o); return x; }   // a pipe: what comes back from its end

export function loop(kind, level, on) {
  const S = KIND[kind], cycles = Math.max(on ? 14 : 18, Math.ceil(.9 * level / 120)), n = Math.round(cycles * 120 / level * RATE), rpm = cycles * 120 * RATE / n, T = n / cycles, r = rand(level * 7 + (on ? 3 : 0) + (S.late ? 1 : 2)), idle = clamp((1700 - level) / 850, 0, 1);
  const hot = new Float32Array(n), dull = new Float32Array(n), flow = new Float32Array(n), deg = 1 / 6 / rpm, rise = clamp(10 * deg, .00016, .0009), fall = clamp(38 * deg, .0011, .0042), wide = clamp(95 * deg, .0022, .014);
  const N = S.n || 4; for (let c = 0; c < cycles; c++) for (let k = 0; k < N; k++) {
    const left = N === 6 ? k % 2 === 1 : k > 1, late = left ? S.late * (.75 + .25 * (1 - level / 8000)) : 0, j = S.rough * (idle * .16 + .035), amp = (left ? S.weak : 1) * (k % 2 ? .93 : 1) * (1 + (r() - .5) * 2 * j) * (on ? 1 : lerp(.55, .8, idle)), t0 = (c + k / N) * T + (late + (r() - .5) * S.rough * idle * .0016) * RATE, m = Math.round(.05 * RATE);
    for (let i = 0; i < m; i++) { const t = i / RATE, p = amp * ((Math.exp(-t / fall) - Math.exp(-t / rise)) * 1.25 - .36 * (Math.exp(-t / wide) - Math.exp(-t / fall))); if (i > 60 && Math.abs(p) < 1e-4) break; const q = ((Math.floor(t0) + i) % n + n) % n; (left && S.dull ? dull : hot)[q] += p; flow[q] += amp * Math.exp(-t / (fall * 1.6)); }
  }
  if (S.dull) { biquad(dull, 'low', lerp(700, 1500, level / 7000), .7); }
  const x = hot; for (let i = 0; i < n; i++) x[i] += dull[i];
  echo(x, S.head, S.back, .5); echo(x, S.pipe, S.refl, .22);
  const hiss = Float32Array.from({ length: n }, () => r() * 2 - 1), rasp = Float32Array.from(hiss); biquad(hiss, 'band', 1300, .6); biquad(rasp, 'band', 420, .8); const air = (on ? .5 : .26) * lerp(.35, 1, level / 6500); for (let i = 0; i < n; i++) x[i] += (hiss[i] * .8 + rasp[i]) * flow[i] * air;
  if (S.late) { const tick = new Float32Array(n), N = cycles * 8; for (let k = 0; k < N; k++) { const at = Math.round((k + .3 * (k % 2)) / N * n), a = .5 + r() * .5; for (let i = 0; i < 90; i++) tick[(at + i) % n] += (r() * 2 - 1) * a * Math.exp(-i / 22); } biquad(tick, 'band', 2600, 1.4); for (let i = 0; i < n; i++) x[i] += tick[i] * (.05 + .09 * idle); }   // injectors and valve gear, clear at idle
  for (const [f, q, g] of S.peaks) biquad(x, 'peak', f, q, g); biquad(x, 'high', 46, .75);
  let e = 0; for (const v of x) e += v * v; e = Math.sqrt(e / n) || 1; const drive = on ? 1.5 : .8; for (let i = 0; i < n; i++) x[i] = Math.tanh(x[i] / e * drive * .55 + .12) - Math.tanh(.12);   // the harder it works, the more it growls
  biquad(x, 'low', lerp(on ? S.open * .62 : S.low * .7, on ? S.open * 1.5 : S.low * 1.3, level / 7000), .65); biquad(x, 'high', 24, .7);
  e = 0; for (const v of x) e += v * v; e = Math.sqrt(e / n) || 1; for (let i = 0; i < n; i++) x[i] *= .2 / e; return { data: x, rpm };
}
// the starter turning the engine over: a geared whine that strains on every compression, and dull puffs
export function starter(len = .95) {
  const n = Math.round(len * RATE), x = new Float32Array(n), r = rand(9); let ph = 0, cr = 0; for (let i = 0; i < n; i++) { const t = i / RATE, up = 1 - Math.exp(-t / .07), load = .5 + .5 * Math.cos(cr * 2 * Math.PI), v = up * (1 - .16 * load); cr += 7.6 * v / RATE; ph += 455 * v / RATE; const a = ph * 2 * Math.PI; x[i] = (Math.sin(a) * .3 + Math.sin(a * 2.01) * .22 + Math.sin(a * 3) * .14 + Math.sin(a * 5.02) * .07 + (r() * 2 - 1) * .1) * (.55 + .45 * load) * up; }
  biquad(x, 'band', 850, .5); const p = new Float32Array(n); for (let k = 0; k < 7; k++) { const s = Math.round((.09 + k * .131) * RATE); for (let i = 0; i < 2600 && s + i < n; i++) p[s + i] += Math.sin(i / RATE * 2 * Math.PI * 58) * Math.exp(-i / 700) * .5; } { const c = Math.round(.012 * RATE); for (let i = 0; i < c; i++) x[i] += (r() * 2 - 1) * .5 * (1 - i / c); } for (let i = 0; i < n; i++) x[i] = (x[i] + p[i]) * Math.min(1, (n - i) / (.05 * RATE)); return x;
}
export function pop(seed = 31) { const n = Math.round(.13 * RATE), x = new Float32Array(n), r = rand(seed); for (let i = 0; i < n; i++) x[i] = (r() * 2 - 1) * Math.exp(-i / RATE / .009) * 1.4 + Math.sin(2 * Math.PI * 95 * i / RATE) * Math.exp(-i / RATE / .03) * .7; biquad(x, 'low', 1500, .8); return x; }   // unburnt fuel going off in the exhaust
// This file also runs as a worker: sound.js sends it the name of an engine and gets its loops back one by one, without the game standing still for them
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) onmessage = ({ data: kind }) => { for (let i = 0; i < LEVELS.length * 2; i++) { const q = loop(kind, LEVELS[i >> 1], !(i & 1)); postMessage({ kind, i, ...q }, [q.data.buffer]); } };
