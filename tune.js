// Tuning: the parts you can fit, what each one does to a car's numbers, and the short code that tells friends what a car looks like.
// physics.js drives a car by s.spec when there is one, so everything here changes the real behaviour, not just the figures on the screen.
import { SPECS, newState, step } from './physics.js';
import { RIDES } from './garage.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- parts that change how the car drives. Every list starts with the standard part. cost in euros; about is what you notice at the wheel
export const PARTS = [
  { id: 'eng', name: 'Engine', items: [['Standard', 0, 'The engine it left the factory with'], ['Street cams and ECU', 2500, '10% more pull, revs a little higher'], ['Forged pistons', 6000, '22% more pull, 450 rpm more'], ['Race engine', 11000, '36% more pull, 800 rpm more. First gear gets hard to hold']] },
  { id: 'tur', name: 'Turbo', items: [['Standard', 0, 'No change'], ['Small turbo', 3000, 'More pull as soon as the pressure builds'], ['Big turbo', 7000, 'A shove in the back, after a short wait'], ['Race turbo with anti-lag', 12000, 'Brutal. Bangs and flames keep the pressure up when you lift']] },
  { id: 'exh', name: 'Exhaust', items: [['Standard', 0, 'Quiet'], ['Sport exhaust', 700, 'Louder, and 3% more pull'], ['Open race exhaust', 1800, 'Very loud, crackles when you lift, 7% more pull']] },
  { id: 'gbx', name: 'Gearbox', items: [['Standard', 0, 'No change'], ['Short shifter', 1200, 'Changes gear a third faster'], ['Close-ratio box', 3500, 'Twice as fast, and one more gear for top speed'], ['Sequential race box', 7000, 'Hardly any gap between gears']] },
  { id: 'nos', name: 'Nitrous', items: [['None', 0, 'No bottle'], ['Small bottle', 1500, '3 seconds of extra push. It fills up again as you drive'], ['Medium bottle', 3500, '4.5 seconds, and it pushes harder'], ['Large bottle', 6500, '6 seconds of violent push']] },
  { id: 'tyr', name: 'Tyres', items: [['Standard', 0, 'All-round road tyres'], ['Sport tyres', 900, '7% more grip on the road'], ['Semi-slicks', 2200, '15% more grip, poor off the road'], ['Slicks', 4200, '24% more grip, hopeless off the road'], ['Drift tyres', 1100, 'The back lets go early and slides wide'], ['Gravel tyres', 1500, 'Dirt and grass grip almost like the road']] },
  { id: 'sus', name: 'Suspension', items: [['Standard', 0, 'Soft and comfortable'], ['Sport springs', 1000, '2 cm lower, leans a quarter less'], ['Coilovers', 2800, '3.5 cm lower, leans half as much, turns in faster'], ['Race suspension', 5500, '5 cm lower, stays flat, turns in at once. Bumpy off the road'], ['Rally suspension', 3200, '5 cm higher and soft, for tracks and kerbs']] },
  { id: 'brk', name: 'Brakes', items: [['Standard', 0, 'No change'], ['Sport pads', 600, 'Stops a little shorter'], ['Big discs', 1900, 'Stops clearly shorter'], ['Race brakes', 4000, 'Stops as hard as the tyres allow']] },
  { id: 'wgt', name: 'Weight', items: [['Standard', 0, 'Full weight'], ['Light seats', 900, '5% lighter'], ['Stripped inside', 2600, '10% lighter: faster, sharper, stops sooner'], ['Carbon panels', 6000, '16% lighter, you feel it everywhere']] },
];
// settings you can move freely, from -5 to 5
export const SLIDES = [
  { id: 'h', name: 'Ride height', lo: 'Low', hi: 'High', about: 'Low corners flatter. High is better on dirt and kerbs.' },
  { id: 'k', name: 'Stiffness', lo: 'Soft', hi: 'Hard', about: 'Hard leans less and answers faster. Soft is calmer on rough ground.' },
  { id: 'b', name: 'Balance', lo: 'Safe', hi: 'Loose', about: 'Safe pushes the nose wide. Loose lets the back step out.' },
  { id: 'g', name: 'Gearing', lo: 'Acceleration', hi: 'Top speed', about: 'Short gears jump off the line. Long gears go faster in the end.' },
];
// ---------- parts that change how it looks. Their place in the list is what goes to friends
export const LOOKS = [
  { id: 'wh', name: 'Wheels', items: [['Original', 0], ['Five spoke', 900], ['Mesh', 1300], ['Deep dish', 1500], ['Ten spoke', 1100], ['Turbine', 1400], ['Rally', 1000]] },
  { id: 'wc', name: 'Wheel colour', items: [['Silver', 0], ['Black', 0], ['White', 0], ['Gold', 0], ['Bronze', 0], ['Red', 0], ['Blue', 0], ['Lime', 0], ['Chrome', 0]] },
  { id: 'sp', name: 'Spoiler', items: [['Original', 0], ['None', 0], ['Lip', 400], ['Ducktail', 800], ['Street wing', 1300], ['Big race wing', 2200]] },
  { id: 'kt', name: 'Body kit', items: [['Original', 0], ['Street kit', 1800], ['Race kit', 3600], ['Off-road kit', 1600]] },
  { id: 'sc', name: 'Bonnet scoop', items: [['Original', 0], ['Small scoop', 500], ['Wide scoop', 800], ['Twin vents', 700]] },
  { id: 'vy', name: 'Vinyl', items: [['None', 0], ['Twin stripes', 400], ['Single stripe', 350], ['Side stripes', 400], ['Tribal waves', 700], ['Flames', 700], ['Chequers', 600], ['Speed lines', 500], ['Island sunset', 800], ['Paw prints', 0, 'A present from the hidden cats', 15]] },
  { id: 'vc', name: 'Vinyl colour', items: [['White', 0], ['Black', 0], ['Red', 0], ['Yellow', 0], ['Blue', 0], ['Orange', 0], ['Lime', 0], ['Pink', 0], ['Silver', 0]] },
  { id: 'fi', name: 'Paint finish', items: [['Original', 0], ['Gloss', 200], ['Metallic', 500], ['Matt', 900], ['Satin chrome', 1500]] },
  { id: 'ti', name: 'Window tint', items: [['Original', 0], ['Dark', 200], ['Black', 300], ['Blue', 300], ['Amber', 300]] },
  { id: 'ne', name: 'Underglow', items: [['None', 0], ['Blue', 600], ['Pink', 600], ['Green', 600], ['Red', 600], ['White', 600], ['Purple', 600]] },
];
export const WHEELC = ['#c3c7cb', '#131417', '#e9ebec', '#c39a3c', '#7c5230', '#a5121a', '#1b4fb0', '#8fd21f', '#f0f3f5'], VINYLC = ['#f2f3f3', '#0c0d0f', '#b3121a', '#f0b80e', '#1546a8', '#ef6a08', '#93d81c', '#ec3f92', '#b4babf'], NEONC = [null, '#1d6bff', '#ff2f9c', '#22ff5a', '#ff2418', '#dfe9ff', '#9a35ff'];
const ALL = [...PARTS, ...LOOKS], BY = Object.fromEntries(ALL.map(q => [q.id, q]));

export const stock = () => ({ ...Object.fromEntries(ALL.map(q => [q.id, 0])), h: 0, k: 0, b: 0, g: 0 });
// whatever is in the saved game, made safe
export function clean(t) { const o = stock(); if (t && typeof t === 'object') for (const k in o) { const v = t[k]; if (Number.isInteger(v)) o[k] = BY[k] ? (v >= 0 && v < BY[k].items.length ? v : 0) : clamp(v, -5, 5); } return o; }
export const price = (id, i) => BY[id].items[i][1];
export const worth = t => ALL.reduce((a, q) => a + price(q.id, t[q.id]), 0);
export const lowBy = t => [0, .02, .035, .05, -.05][t.sus] - t.h * .008 - (t.kt === 3 ? .03 : 0);   // metres that the body sits lower than standard

// ---------- the numbers of a tuned car
const cache = new Map();
export function specOf(kind, t) {
  const base = SPECS[kind], id = kind + [...PARTS, ...SLIDES].map(q => t[q.id]).join() + (t.kt === 3); if (cache.has(id)) return cache.get(id); const c = { ...base, slide: undefined, low: lowBy(t) }; if (cache.size > 200) cache.clear(); cache.set(id, c);
  if (PARTS.every(q => !t[q.id]) && SLIDES.every(q => !t[q.id]) && t.kt !== 3) return c;
  // engine: the torque curve grows and stretches to the new red line; a turbo on an engine without one brings lag with it
  const blown = base.turbo >= .5, revs = [0, 200, 450, 800][t.eng] * base.red / 7500, up = (base.red + revs) / base.red;
  const k = [1, 1.1, 1.22, 1.36][t.eng] * (blown ? [1, 1.12, 1.27, 1.45] : [1, 1.22, 1.42, 1.66])[t.tur] * [1, 1.03, 1.07][t.exh];
  c.red = Math.round(base.red + revs); c.tc = base.tc.map(([r, n], i, L) => [Math.round(r * (1 + (up - 1) * i / (L.length - 1))), n * (1 + (k - 1) * (t.tur && !blown ? .25 + .75 * clamp(i / (L.length * .45), 0, 1) : 1))]); c.tq = Math.max(...c.tc.map(q => q[1]));
  c.turbo = blown ? base.turbo : [0, .5, .8, 1][t.tur]; c.lag = [.35, .37, .43, .47][t.tur]; c.al = t.tur === 3; c.loud = t.exh;
  if (base.launch) c.launch = Math.min(c.red * .7, base.launch * (1 + .06 * t.eng));
  // gearbox
  c.sh = base.sh * [1, .67, .45, .2][t.gbx]; c.eff = base.eff * [1, 1.01, 1.02, 1.03][t.gbx]; if (t.gbx > 1) c.gears = [...base.gears, base.gears[base.gears.length - 1] * .81]; c.fin = base.fin * (1 - .036 * t.g);
  // weight
  c.m = Math.round(base.m * [1, .95, .9, .84][t.wgt]); c.iz = base.iz * [1, .97, .93, .88][t.wgt];
  // tyres and suspension
  const T = t.tyr, S = t.sus, low = c.low, dirt = base.dirt || .74, loose = Math.min(1.3, t.b / 5 + (T === 4 ? .65 : 0));
  c.mu = base.mu * [1, 1.07, 1.15, 1.24, .97, .96][T]; c.dirt = clamp((T === 5 ? Math.max(.97, dirt + .1) : dirt * [1, .97, .86, .74, .95][T]) * (1 - low * 2.6) * (S === 3 ? .95 : S === 4 ? 1.06 : 1) * (1 - .012 * t.k), .4, 1.06);
  c.bite = base.bite * [1, 1.04, 1.08, 1.12, .99][S] * (1 - .008 * t.h) * (1 + .006 * t.k) * (T === 4 ? .96 : 1); c.sr = base.sr * [1, 1.1, 1.22, 1.36, 1.02][S] * [1, 1.02, 1.05, 1.1][t.wgt]; c.ag = base.ag * [1, 1.12, 1.26, 1.45, 1][S] * (1 + .03 * t.k) * [1, 1.03, 1.06, 1.1][t.wgt];
  const lean = [1, .74, .5, .3, 1.2][S] * (1 - .08 * t.k) * (1 + .04 * t.h); c.rl = base.rl * lean; c.pt = base.pt * lean; c.ks = [1, 1.35, 1.8, 2.5, .8][S] * (1 + .1 * t.k);
  c.bal = loose; if (loose > .05) { c.tail = (base.tail || 0) + .22 * loose; c.hold = (base.hold || .1) + .13 * loose; }
  c.br = [1, 1.07, 1.14, 1.2][t.brk]; if (t.nos) { c.nos = [0, 2.8, 4, 5.4][t.nos]; c.nosT = [0, 3, 4.5, 6][t.nos]; } return c;
}

// ---------- measured, not guessed: a test drive of the real physics on an endless flat road
const runs = new Map(), H = 1 / 120, pedals = o => ({ steer: 0, gas: 0, brake: 0, hand: 0, ...o });
function drive(c, kind) {
  if (runs.has(c)) return runs.get(c); if (runs.size > 300) runs.clear(); const s = Object.assign(newState(kind, 0, 0, 0), { spec: c, lab: true, onRoad: true, y: 0 }), go = pedals({ gas: 1 }); let t = 0, t100 = 0, v0 = 0;
  for (let i = 0; i < 9600; i++) { step(s, go, H); t += H; if (!t100 && s.vx > 100 / 3.6) t100 = t; if (i % 360 === 359) { if (t100 && s.vx - v0 < .12) break; v0 = s.vx; } } const top = s.vx * 3.6, at = (v, o) => { const q = Object.assign(newState(kind, 0, 0, 0), { spec: c, lab: true, onRoad: true, y: 0 }); q.wz = -v / 3.6; q.vx = q.speed = v / 3.6; q.gear = Math.max(0, c.gears.findIndex(g => q.vx / c.R * 9.549 * g * c.fin < c.red * .8)); return [q, pedals(o)]; };
  let [q, o] = at(100, { brake: 1 }), d = 0; while (q.vx > .5 && d < 200) { step(q, o, H); d += q.vx * H; }
  let g = 0; [q, o] = at(90, { steer: 1 }); for (let i = 0; i < 240; i++) { o.gas = q.speed < 24 ? .5 : 0; const a = Math.atan2(q.wx, q.wz); step(q, o, H); let e = Math.atan2(q.wx, q.wz) - a; e -= Math.round(e / 6.28319) * 6.28319; if (i >= 60) g += Math.abs(e) / H * q.speed / 9.81 / 180; }   // how fast the path itself bends, so that a slide doesn't count as grip
  const r = { t100, top, stop: d, g, hp: Math.max(...c.tc.map(([n, T]) => T * n)) / 7023.5 }; runs.set(c, r); return r;
}
// figures of a car with these parts. The standard car keeps the figures on its card; parts move them by what the test drive says
export function figures(kind, t) {
  const R = RIDES[kind], a = drive(specOf(kind, stock()), kind), c = specOf(kind, t), b = drive(c, kind), hp = +R.facts[0].match(/\d+/)[0], kg = +R.facts[1].match(/([\d,]+) kg/)[1].replace(',', '');
  const o = { hp: Math.round(hp * b.hp / a.hp), kg: Math.round(kg * c.m / SPECS[kind].m), t100: R.accel * b.t100 / a.t100, top: Math.round(R.top * b.top / a.top), stop: b.stop, g: b.g, nos: c.nosT || 0 };
  o.bars = [clamp((o.top - 130) / 230, .03, 1), clamp((15.5 - o.t100) / 13.4, .03, 1), clamp((b.g - .9) / 1.15 + (c.ag / (c.rl * 1000) - 1) * .035, .03, 1), clamp((62 - b.stop) / 40, .03, 1)]; return o;
}
export const BARS = ['Top speed', 'Acceleration', 'Handling', 'Brakes'];

// ---------- what friends need to know: one character for each visual part, then the height of the body in steps of 5 mm, then the exhaust and anti-lag
const C36 = '0123456789abcdefghijklmnopqrstuvwxyz';
export const pack = t => LOOKS.map(q => C36[t[q.id]]).join('') + C36[clamp(Math.round(lowBy(t) / .005) + 18, 0, 35)] + C36[t.exh + (t.tur === 3 ? 3 : 0)];
export function unpack(s) {
  if (typeof s !== 'string' || s.length !== LOOKS.length + 2) return null; const o = {}; for (const [i, q] of LOOKS.entries()) { const v = C36.indexOf(s[i]); if (v < 0 || v >= q.items.length) return null; o[q.id] = v; }
  const l = C36.indexOf(s[LOOKS.length]), e = C36.indexOf(s[LOOKS.length + 1]); if (l < 0 || e < 0 || e > 5) return null; o.low = (l - 18) * .005; o.exh = e % 3; o.al = e > 2; return o;
}
export const lookOf = t => unpack(pack(t));
// the parts under the skin, for a friend who drives your car: the numbers in the order of stock()
export const packAll = t => Object.keys(stock()).map(k => t[k] || 0);
export const unpackAll = a => clean(Array.isArray(a) ? Object.fromEntries(Object.keys(stock()).map((k, i) => [k, a[i]])) : null);
