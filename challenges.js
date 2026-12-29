// The Challenges panel: one card with a picture for each challenge, and buttons to show only one kind. main.js says what there is; this file only draws it.
// A new challenge needs a line in KIND and a picture of 400 x 225, tex/ch-<id>.webp.
import { arrive } from './motion.js';
const $ = i => document.getElementById(i), el = (t, x, c) => { const e = document.createElement(t); if (x !== undefined) e.textContent = x; if (c) e.className = c; return e; };
const KINDS = [['all', 'All'], ['race', 'Races'], ['time', 'Time trials'], ['job', 'Deliveries'], ['trap', 'Speed traps'], ['paint', 'Paintball'], ['find', 'To find']];
const KIND = { coffee: 'job', energy: 'job', bakery: 'job', konia: 'race', pelican: 'race', beerus: 'race', achna: 'race', a6: 'trap', stadium: 'trap', paintball: 'paint', event: 'race', cats: 'find' };   // the rest are time trials
const kindOf = id => KIND[id] || 'time', nameOf = k => ({ race: 'Race', time: 'Time trial', job: 'Delivery', trap: 'Speed trap', paint: 'Paintball', find: 'To find' })[k];
let shown = 'all';

// { id, n: name, d: what to do, km, t: [gold, silver, bronze] as text, s: more facts, best: your result, badge: gold | silver | bronze | won, b: text of the button, f: what it does }
export function card(o) {
  const r = el('div', undefined, 'reto'), pic = el('div', undefined, 'pic'), i = el('img'), k = el('button', o.b), kind = kindOf(o.id); r.dataset.kind = kind;
  i.loading = 'lazy'; i.decoding = 'async'; i.alt = ''; i.width = 400; i.height = 225; i.src = `./tex/ch-${o.id}.webp`; pic.append(i, el('span', nameOf(kind), 'kind')); pic.onclick = () => k.click();
  if (o.km) pic.append(el('span', `${(o.km / 1000).toFixed(1)} km`, 'km')); if (o.badge) pic.append(el('span', o.badge[0].toUpperCase() + o.badge.slice(1), `badge ${o.badge}`));
  const say = el('span', o.d, 'say'); say.onclick = () => say.classList.toggle('open');   // long texts are cut to a few lines, a press shows the rest
  r.append(pic, el('b', o.n), say); if (o.t) { const t = el('span', undefined, 'times'); o.t.forEach((x, j) => { const m = ['gold', 'silver', 'bronze'][j], e = el('span', x, m); e.setAttribute('aria-label', `${m} ${x}`); e.setAttribute('role', 'img'); t.append(e); }); r.append(t); }
  if (o.s) r.append(el('span', o.s, 'facts')); r.append(el('span', o.best, 'best')); k.type = 'button'; k.setAttribute('aria-label', `${o.b}: ${o.n}`); k.onclick = o.f; r.append(k); $('retosL').append(r); return r;
}
// after all the cards are there: the buttons above them, with how many there are of each kind
export function filters() {
  const L = $('retosL'), all = [...L.children], F = $('retosF');
  const pick = k => { shown = k; for (const r of all) r.hidden = k !== 'all' && r.dataset.kind !== k; for (const b of F.children) b.setAttribute('aria-pressed', String(b.dataset.kind === k)); L.scrollTop = 0; };
  F.replaceChildren(...KINDS.map(([k, n]) => { const b = el('button', n), c = k === 'all' ? all.length : all.filter(r => r.dataset.kind === k).length; b.type = 'button'; b.dataset.kind = k; b.append(el('i', c)); b.onclick = () => { pick(k); arrive(L, 300); }; return b; })); pick(shown);
}
