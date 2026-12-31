// The car of the touge event: the standard STI on a wet mountain road, with fewer helpers. Only here: at Achna and in Paphos the car stays as it is.
// wild (physics.js): once the back is out, by the handbrake or a flick, the car keeps sliding on its own momentum for as long as you stay on the gas
// haul: the driven wheels pull the car round the bend while it slides, the handbrake turns it in harder, and hard braking throws the weight on the nose, which then runs wide
import { SPECS } from './physics.js';
export const KIND = 'sti', SPEC = { ...SPECS[KIND], mu: 1.3, bite: 1.3, wild: 1, haul: 1, rail: 1.1, lock: .2, hold: .2 };
// lock: how much further the wheels turn below 60 km/h, in radians, with grip to match: the hairpins are tighter than anything in Paphos
// rail: hitting or riding the wall costs speed, or full gas into the outside of every bend would be the fastest way down
// the second car, only for practice: a first-generation MX-5. Light, rear-wheel drive, half the power: it slides on momentum
export const CARS = { sti: { spec: SPEC, name: '2002 WRX STI, standard', short: 'WRX STI' }, mx5: { spec: { ...SPECS.mx5, mu: 1.18, bite: 1.38, tail: .16, wild: 1, haul: 1, rail: 1.1, lock: .2, hold: .2 }, name: '1990 Mazda MX-5, practice only', short: 'MX-5' } };
// the driving before haul came, to compare the two (key H)
export const BEFORE = { ...SPEC, haul: 0 };
