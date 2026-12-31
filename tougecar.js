// The car of the touge event: the standard STI on a wet mountain road, with fewer helpers. Only here: at Achna and in Paphos the car stays as it is.
// wild (physics.js): once the back is out, by the handbrake or a flick, the car keeps sliding on its own momentum for as long as you stay on the gas
// haul: the driven wheels pull the car round the bend while it slides, the handbrake turns it in harder, and hard braking throws the weight on the nose, which then runs wide
import { SPECS } from './physics.js';
export const KIND = 'sti', SPEC = { ...SPECS[KIND], mu: 1.3, bite: 1.3, wild: 1, haul: 1, rail: 1.1, hold: .2 };
// rail: hitting or riding the wall costs speed, or full gas into the outside of every bend would be the fastest way down
// the driving before haul came, to compare the two (key H)
export const BEFORE = { ...SPEC, haul: 0 };
