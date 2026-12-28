// The pause menu: a short list at the side, with the game still in view. Settings, controls and the player's own numbers open beside it.
import { glide } from './motion.js';
const $ = id => document.getElementById(id), el = (t, s, c) => { const e = document.createElement(t); if (s !== undefined) e.textContent = s; if (c) e.className = c; return e; };
const HELP = {
  touch: ['Touch', [
    ['Driving', [['Stick', 'Steer'], ['Gas', 'Drive'], ['Brake', 'Brake, then reverse'], ['Hand brake', 'Slide into a turn'], ['+|−', 'Gear up, down'], ['Nitro', 'Nitrous, if fitted'], ['Get out', 'Leave the car']]],
    ['On foot', [['Stick', 'Walk'], ['Run', 'Hold to run'], ['Use', 'Doors and counters'], ['Get in', 'Into the nearest car'], ['Emotes', 'Wave, dance and more']]],
    ['Both', [['Camera', 'Another view'], ['Drag', 'Look around']]]]],
  keys: ['Keyboard', [
    ['Driving', [['W|A|S|D', 'Drive, or the arrows'], ['Space', 'Handbrake'], ['Shift', 'Nitrous, if fitted'], ['Q|E', 'Gear down, up'], ['V', 'Manual or automatic'], ['C', 'Camera'], ['R', 'Back on the road'], ['L', 'Lights'], ['H', 'Horn']]],
    ['On foot', [['W|A|S|D', 'Walk, or the arrows'], ['Shift', 'Run'], ['Space', 'Jump'], ['E', 'Doors and counters'], ['F', 'In or out of a car'], ['1 to 9', 'Emotes'], ['B', 'List of emotes'], ['C', 'First or third person'], ['R', 'Back to your car']]],
    ['Open', [['Esc', 'This menu'], ['M', 'Map'], ['T', 'Challenges'], ['G', 'Cars'], ['N', 'Friends'], ['O', 'Your character']]]]],
  pad: ['Gamepad', [
    ['Driving', [['RT', 'Gas'], ['LT', 'Brake'], ['Left stick', 'Steer'], ['A', 'Handbrake'], ['Left stick', 'Press it: nitrous'], ['LB|RB', 'Gear down, up'], ['D-pad up', 'Manual or automatic']]],
    ['On foot', [['Left stick', 'Walk'], ['A', 'Run'], ['X', 'Doors and counters'], ['D-pad', 'Wave, sunbathe, laugh, dance']]],
    ['Both', [['Right stick', 'Look around'], ['Y', 'In or out of a car'], ['B', 'Camera'], ['View', 'Map']]]]],
};

export function makePause({ press, touch, auto }) {
  const box = $('optP'), subs = [...box.querySelectorAll('.sub')], buttons = [...box.querySelectorAll('[data-sub]')];
  const show = id => { for (const s of subs) s.hidden = s.id !== id; for (const b of buttons) if (b.dataset.sub) b.setAttribute('aria-expanded', b.dataset.sub === id); box.classList.toggle('more', !!id); };
  for (const b of buttons) b.onclick = () => show($(b.dataset.sub)?.hidden ? b.dataset.sub : '');
  for (const b of box.querySelectorAll('[data-key]')) b.onclick = () => press(b.dataset.key);
  // a row of buttons for each hidden select. The select keeps the value, and main.js listens to it
  const marks = [...box.querySelectorAll('select[hidden]')].map(s => {
    const g = el('div', undefined, 'segs'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', s.previousElementSibling.textContent);
    const B = [...s.options].map(o => { const b = el('button', o.text); b.type = 'button'; b.title = o.title; b.onclick = () => { if (s.value === o.value) return; s.value = o.value; s.dispatchEvent(new Event('change')); mark(); }; g.append(b); return b; });
    s.after(g); glide(g); return () => B.forEach((b, i) => b.setAttribute('aria-pressed', s.selectedIndex === i));
  }), mark = () => marks.forEach(f => f());
  // the controls, for what is in the player's hands
  const tabs = $('optK'), list = $('optH'), kinds = auto ? ['touch', 'pad'] : touch ? ['touch', 'keys', 'pad'] : ['keys', 'pad'];
  const help = k => {
    for (const b of tabs.children) b.setAttribute('aria-pressed', b.dataset.kind === k);
    list.replaceChildren(...HELP[k][1].map(([name, rows]) => { const d = el('div'), u = el('ul'); d.append(el('h4', name), u); for (const [keys, does] of rows) { if (auto && /^(Gear|Manual)/.test(does)) continue; const li = el('li'), s = el('span'); s.append(...keys.split('|').map(t => el('kbd', t))); li.append(s, el('span', does)); u.append(li); } return d; }));
  };
  for (const k of kinds) { const b = el('button', HELP[k][0]); b.type = 'button'; b.dataset.kind = k; b.onclick = () => help(k); tabs.append(b); }
  glide(tabs); glide(box.querySelector('nav'));
  // with friends the game goes on behind the menu
  return { open(friends, line) { $('optT').textContent = friends ? 'Menu' : 'Paused'; $('optN').textContent = line; show(''); mark(); help(touch ? 'touch' : [...(navigator.getGamepads?.() || [])].some(q => q?.connected) ? 'pad' : 'keys'); } };
}
