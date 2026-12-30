// The car of the touge event: the standard STI on a wet mountain road, with fewer helpers. Only here: at Achna and in Paphos the car stays as it is.
// wild (physics.js): once the back is out, by the handbrake or a flick, the car keeps sliding on its own momentum for as long as you stay on the gas
import { SPECS } from './physics.js';
export const KIND = 'sti', SPEC = { ...SPECS[KIND], mu: 1.3, bite: 1.3, wild: 1, hold: .2 };
