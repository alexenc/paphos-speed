// The look of the player: every choice, its short code (saved, and sent to friends) and the body made from it.
// A code is the choices joined with dots: a place in a list, or a colour as six hex digits. Anything unknown in it falls back to the standard look.
import { person, redress, drop } from './folk.js';
import { rest } from './emote.js';

const mix = (a, b, t) => a + (b - a) * t;
const SKIN = [['Porcelain', '#ecd0bd'], ['Fair', '#e0b79c'], ['Light', '#dcb095'], ['Tanned', '#cd9d80'], ['Olive', '#c08f71'], ['Bronze', '#ad7c5f'], ['Brown', '#84573e'], ['Dark', '#5d3b2a']];
const HAIRC = [['Black', '#191514'], ['Dark brown', '#2e2019'], ['Brown', '#4a3020'], ['Chestnut', '#5b2c1a'], ['Light brown', '#7d5230'], ['Blond', '#c79a5b'], ['Platinum', '#e6dcc4'], ['Red', '#a34a1e'], ['Grey', '#8f8a86'], ['White', '#e4e0da'], ['Blue', '#2a5fb0'], ['Pink', '#d0588c']];
const EYES = [['Dark brown', '#2f2018'], ['Brown', '#4a3322'], ['Hazel', '#6b5a2e'], ['Green', '#4f6b45'], ['Blue', '#3f6a8c'], ['Grey', '#6c7780']];
const CLOTH = [['White', '#f2f1ed'], ['Light grey', '#c9ccd2'], ['Grey', '#7f848c'], ['Black', '#23252b'], ['Navy', '#2b3a57'], ['Blue', '#1f5fae'], ['Sky blue', '#93aab4'], ['Green', '#2f6b45'], ['Olive', '#5a6a45'], ['Sand', '#b79f78'], ['Brown', '#6b4630'], ['Yellow', '#e0b02c'], ['Orange', '#d8702a'], ['Red', '#b33a3a'], ['Wine', '#6d2430'], ['Pink', '#d58aa0'], ['Purple', '#5d4684'], ['Turquoise', '#1f8c8c']];
const at = (L, hex) => L.findIndex(c => c[1] === hex);

export const HAIRS = [
  { n: 'Swept up', st: .1 }, { n: 'Side parting', st: .4 }, { n: 'Short and messy', st: .6 }, { n: 'Curls', st: .78 }, { n: 'Afro', st: .78, big: true }, { n: 'Buzz cut', st: .9 }, { n: 'Mohawk', st: .9, hawk: true },
  { n: 'Long', st: .2, long: true }, { n: 'Long curls', st: .95, long: true }, { n: 'Bob', st: .45, long: true }, { n: 'Bun', st: .6, long: true }, { n: 'Ponytail', st: .75, long: true }, { n: 'Bald on top', st: .1, bald: true }, { n: 'Shaved head', st: .1, bald: true, none: true },
];
// stub: hair painted on the skin. full: how far round the beard goes. lip: a moustache. long: a beard down to the chest
export const BEARDS = [{ n: 'None', stub: .03 }, { n: 'Stubble', stub: .3 }, { n: 'Moustache', stub: .08, lip: 1 }, { n: 'Goatee', stub: .14, lip: 1, full: 1.35 }, { n: 'Short beard', stub: .72 }, { n: 'Full beard', stub: .85, lip: 1, full: 4.1 }, { n: 'Long beard', stub: .85, lip: 1, full: 4.1, long: 1 }, { n: 'Moustache and stubble', stub: .4, lip: 1 }];
export const TOPS = [
  { n: 'Hoodie', k: 'hoodie', sl: 2 }, { n: 'T-shirt', k: 'tee', sl: 1 }, { n: 'T-shirt with a print', k: 'tee', sl: 1, print: .2, two: 'Print' }, { n: 'T-shirt with a band', k: 'tee', sl: 1, print: .9, two: 'Band' }, { n: 'Striped T-shirt', k: 'tee', sl: 1, stripes: 1, two: 'Stripes' }, { n: 'Polo shirt', k: 'polo', sl: 1 },
  { n: 'Short-sleeved shirt', k: 'shirt', sl: 1 }, { n: 'Long-sleeved shirt', k: 'shirt', sl: 2 }, { n: 'Jacket', k: 'jacket', sl: 2, two: 'T-shirt' }, { n: 'Tank top', k: 'tank', sl: 0 }, { n: 'Racing overalls', k: 'suit', sl: 2, two: 'Bands', whole: 1 }, { n: 'Dress', k: 'dress', sl: 0, whole: 1 }, { n: 'No shirt', k: 'bare', sl: 0, man: 1 },
];
export const LOWS = [{ n: 'Jeans with turn-ups', k: 'cuffs' }, { n: 'Trousers', k: 'plain' }, { n: 'Joggers', k: 'joggers' }, { n: 'Shorts', k: 'shorts' }, { n: 'Skirt', k: 'skirt' }];
const SHOES = [{ n: 'Trainers', k: 'trainers' }, { n: 'Boots', k: 'boots' }, { n: 'Sandals', k: 'sandals' }], HATS = [{ n: 'None', k: '' }, { n: 'Cap', k: 'cap' }, { n: 'Cap, back to front', k: 'back' }, { n: 'Beanie', k: 'beanie' }, { n: 'Straw hat', k: 'sun' }, { n: 'Racing helmet', k: 'helmet', two: 'Stripe' }];
const LIPS = [{ n: 'Natural' }, { n: 'Rose', c: '#b8505c' }, { n: 'Red', c: '#a3121f' }, { n: 'Plum', c: '#5e1f3a' }]; export const BUILDS = [{ n: 'Slim', fat: .92, arm: .9 }, { n: 'Average', fat: 1.03, arm: 1 }, { n: 'Strong', fat: 1, arm: 1.2 }, { n: 'Big', fat: 1.24, arm: 1.12 }, { n: 'Very strong', fat: .97, arm: 1.38 }];
const names = L => L.map(q => q.n || q);
export const FACE = [['Nose length', 'Short', 'Long'], ['Nose width', 'Narrow', 'Wide'], ['Lips', 'Thin', 'Full'], ['Mouth', 'Serious', 'Smiling'], ['Cheeks', 'Flat', 'High'], ['Chin', 'Soft', 'Strong'], ['Eyes', 'Narrow', 'Open'], ['Jaw', 'Narrow', 'Wide']];

// every choice: its letter in a look, name, kind (list, colour or face) and what the standard player has. when(look) says whether it does anything now
const list = (id, name, L, d = 0, when) => ({ id, name, kind: 'list', items: names(L), d, when }), colour = (id, name, L, hex, when) => ({ id, name, kind: 'colour', items: L, d: at(L, hex), when });
export const CHOICES = [
  list('sex', 'Body', ['Man', 'Woman']), list('fit', 'Build', BUILDS, 1), list('age', 'Age', ['Younger', 'Older']), colour('skin', 'Skin', SKIN, '#cd9d80'),
  { id: 'face', name: 'Face', kind: 'face', d: '44444444' }, colour('eye', 'Eyes', EYES, '#4a3322'), list('lip', 'Lipstick', LIPS),
  list('hair', 'Hair', HAIRS), colour('hc', 'Hair colour', HAIRC, '#2e2019'), list('beard', 'Beard', BEARDS, 1, l => !l.sex),
  list('top', 'Top', TOPS), colour('tc', 'Colour', CLOTH, '#7f848c', l => TOPS[l.top].k !== 'bare'), colour('two', 'Second colour', CLOTH, '#23252b', l => TOPS[l.top].two || HATS[l.hat].two),
  list('low', 'Bottoms', LOWS, 0, l => !TOPS[l.top].whole), colour('lc', 'Colour', CLOTH, '#2b3a57', l => !TOPS[l.top].whole), list('shoe', 'Shoes', SHOES), colour('sc', 'Colour', CLOTH, '#f2f1ed'),
  list('hat', 'Hat', HATS), colour('hac', 'Hat colour', CLOTH, '#b33a3a', l => l.hat), list('gl', 'Glasses', ['None', 'Glasses', 'Sunglasses']), colour('gc', 'Frame', CLOTH, '#23252b', l => l.gl),
  list('watch', 'Watch', ['None', 'Silver', 'Gold']), list('neck', 'Chain', ['None', 'Gold chain'], 0, l => !['bare', 'hoodie', 'shirt', 'polo', 'suit'].includes(TOPS[l.top].k) || TOPS[l.top].k === 'bare'), list('ear', 'Earrings', ['None', 'Gold studs']), list('bag', 'Bag', ['None', 'Backpack', 'Shoulder bag']), colour('bc', 'Bag colour', CLOTH, '#6b4630', l => l.bag),
];
export const standard = () => Object.fromEntries(CHOICES.map(c => [c.id, c.d]));
const good = (c, v) => c.kind === 'face' ? typeof v === 'string' && /^[0-8]{8}$/.test(v) : Number.isInteger(v) && v >= 0 && v < c.items.length || c.kind === 'colour' && typeof v === 'string' && /^#[0-9a-f]{6}$/.test(v);
export function clean(l) { const o = standard(); for (const c of CHOICES) if (l && good(c, l[c.id])) o[c.id] = l[c.id]; if (o.sex && TOPS[o.top].man) o.top = TOPS.findIndex(t => t.k === 'tank'); return o; }
export const pack = l => '1.' + CHOICES.map(c => String(l[c.id]).replace('#', '')).join('.');
export function unpack(s) {
  if (typeof s !== 'string' || s.length > 260 || !s.startsWith('1.')) return standard(); const P = s.split('.').slice(1);
  return clean(Object.fromEntries(CHOICES.map((c, i) => { const v = P[i] ?? ''; return [c.id, c.kind === 'face' ? v : c.kind === 'colour' && /^[0-9a-f]{6}$/.test(v) ? '#' + v : /^\d{1,2}$/.test(v) ? +v : null]; })));
}
const hex = (id, v) => typeof v === 'string' ? v : CHOICES.find(c => c.id === id).items[v][1];

// what build() in folk.js needs to know. r and c take the place of its draws by lot
function plan(code, fist) {
  const l = unpack(code), T = TOPS[l.top], hat = HATS[l.hat].k, low = T.k === 'suit' ? 'plain' : LOWS[l.low].k, b = l.sex ? BEARDS[0] : BEARDS[l.beard], fit = BUILDS[l.fit], C = id => hex(id, l[id]), F = [...l.face].map(v => .5 + (v / 8 - .5) * 1.8);
  return { key: code + (fist ? '/f' : ''), fist, arm: fit.arm, short: low === 'shorts' ? .5 : 0,
    a: { top: T.k, trim: C('two'), low, shoe: SHOES[l.shoe].k, hat, hair: HAIRS[l.hair], stub: l.sex ? 0 : b.stub, full: b.full, lip: b.lip, long: b.long, face: F.slice(0, 7), jaw: F[7], lips: LIPS[l.lip].c, chain: l.neck && CHOICES.find(c => c.id === 'neck').when(l) },
    r: { 1: l.sex ? .1 : .9, 3: l.age ? .1 : .5, 8: T.k === 'dress' ? .1 : low === 'skirt' && !T.whole ? .4 : .9, 9: low === 'shorts' ? .1 : .9, 10: T.sl === 2 ? .1 : T.sl ? .5 : .95, 11: .5, 12: T.stripes ? .1 : .9, 14: .1, 15: .6, 17: .3, 18: l.watch ? .1 : .9, 20: l.gl === 2 ? .1 : l.gl ? .3 : .9, 28: l.bag === 1 ? .1 : l.bag ? .4 : .9, 32: T.print ? .1 : .9, 34: T.print || 0, 35: .1, 36: .9, 37: .9, 39: l.watch === 2 ? .9 : .1, 40: l.ear ? .1 : .9 },
    c: { 2: C('skin'), 4: C('hc'), 5: T.k === 'bare' ? C('skin') : C('tc'), 6: T.k === 'suit' ? C('tc') : C('lc'), 7: C('sc'), 21: C('eye'), 26: C('hac'), 29: C('bc'), 30: C('bc'), 33: C('two'), 38: C('two'), 41: C('gc') }, fat: fit.fat };
}
export const STANDARD = pack(standard());
let mine = STANDARD; const heard = new Set();
export const myLook = () => mine, tidy = s => pack(unpack(s));             // tidy: a code from a save or from a friend, made safe
export function setLook(code) { mine = tidy(code); for (const f of heard) f(mine); }
export const onLook = f => heard.add(f);

// a standing, walking body with that look, and the same body changed to another look. fist: gloved, closed hands for the wheel
export const avatar = (code = mine, fist = false) => person(901, plan(code, fist));
export function wear(g, code = mine, fist = false) { if (g.userData.key === code + (fist ? '/f' : '')) return false; if (!fist) rest(g); redress(g, 901, plan(code, fist)); return true; }
export const bin = drop;

// a whole look by lot, with colours that go together
export function lucky(l = {}) {
  const R = Math.random, p = n => Math.floor(R() * n), o = standard(), sex = p(2), cl = h => at(CLOTH, h), calm = ['#23252b', '#2b3a57', '#7f848c', '#b79f78', '#5a6a45', '#c9ccd2'].map(cl);
  Object.assign(o, { sex, fit: p(4), age: R() < .2 ? 1 : 0, skin: p(SKIN.length), face: Array.from({ length: 8 }, () => Math.round(mix(1, 7, (R() + R()) / 2))).join(''), eye: p(EYES.length), lip: sex && R() < .5 ? 1 + p(3) : 0, hair: sex ? R() < .8 ? 7 + p(5) : p(5) : R() < .8 ? p(7) : 7 + p(7), hc: R() < .9 ? p(10) : 10 + p(2), beard: p(BEARDS.length), top: p(sex ? TOPS.length - 1 : TOPS.length - 2), tc: p(CLOTH.length), low: p(sex ? 5 : 4), lc: calm[p(calm.length)], shoe: p(3), sc: [cl('#f2f1ed'), cl('#23252b'), cl('#6b4630'), p(CLOTH.length)][p(4)], hat: R() < .4 ? 1 + p(5) : 0, hac: p(CLOTH.length), gl: R() < .35 ? 1 + p(2) : 0, gc: 3, watch: p(3), neck: p(2), ear: sex && R() < .5 ? 1 : 0, bag: R() < .25 ? 1 + p(2) : 0, bc: p(CLOTH.length) });
  if (!sex && R() < .06) o.top = TOPS.length - 1; o.two = p(CLOTH.length); if (o.two === o.tc) o.two = (o.two + 5) % CLOTH.length; return clean(o);
}
