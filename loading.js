// The loading screen: the street map of Paphos. Its streets light up from the castle outwards while the town is built. art/loadmap.js draws the two pictures.
// Building takes many seconds on one thread, and while that is busy nothing on the page moves. So the long loops call `turn`: about seven times a second it moves the light on and lets the browser draw.
import { arrive } from './motion.js';
const box = document.getElementById('load'), title = document.getElementById('title'), num = document.getElementById('loadP'), text = document.getElementById('loadT'), lit = box.querySelector('.lit'), spots = [...box.querySelectorAll('[data-at]')];
// where each step begins, in percent. Set by how long the steps take on a computer with a graphics card, so that the light spreads evenly
const STEPS = [[0, 'Tracing the streets of Paphos'], [8, 'Raising the hills'], [16, 'Paving the streets'], [19, 'Building 13,000 houses'], [58, 'Planting the palms'], [74, 'Warming up the engine'], [100]];
let from = 0, to = STEPS[1][0], at = -1, last = 0;
// not a timer: a tab that is not in front gets those only once a second
const pipe = new MessageChannel(), waiting = []; pipe.port1.onmessage = () => { last = performance.now(); waiting.shift()?.(); };
const draw = () => new Promise(r => { waiting.push(r); pipe.port2.postMessage(0); });
function show(p) {
  p = Math.min(100, Math.floor(p)); if (p <= at) return; at = p; num.textContent = p + '%'; box.setAttribute('aria-valuenow', p); lit.style.setProperty('--r', p * .0082); for (const s of spots) s.classList.toggle('on', p >= +s.dataset.at);
}
// how far the present step is, 0 to 1
export const part = f => show(from + (to - from) * f);
export const turn = f => { if (performance.now() - last > 140) { part(f); return draw(); } };
export const step = i => { from = STEPS[i][0]; to = STEPS[i + 1][0]; text.textContent = STEPS[i][1]; show(from); return draw(); };
// also when something went wrong: the message stands on the start screen underneath
export function done() { title.inert = false; if (box.classList.contains('off')) return; show(100); box.classList.add('off'); arrive(title, 1300); setTimeout(() => box.remove(), 900); }
