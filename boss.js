// Beerus, the black and white cat at the Mansion in Konia, and the hardest race of the game: down from Konia to the terrace of Caffè Nero in the old town.
// He drives a Mitsubishi Colt with every tuning part there is and green light underneath. The race itself is in duel.js.
import { groundH } from './world.js';
import * as THREE from 'three';
import { makeQuests as base } from './pelican.js';
import { makeDuel } from './duel.js';
import { SPECS } from './physics.js';
import { stock, specOf, lookOf } from './tune.js';
import { dress } from './dress.js';
import { build } from './garage.js';
import { HOME, makeBeerus } from './beerus.js';
import { LINE, GATES } from './beerusline.js';

const HARD = .965;                                                         // his run against a clean, fast run in the car you brought, tuning and nitrous included (lower is harder)
const MAX = { ...stock(), eng: 3, tur: 3, exh: 2, gbx: 3, nos: 3, tyr: 3, sus: 3, brk: 3, wgt: 3, wh: 6, wc: 3, sp: 4, kt: 2, sc: 3, ti: 1, ne: 3 }, SPEC = specOf('colt', MAX);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// him at his table, and the Colt. The car is only made when you come near Konia or race him
function make(G, HOME) {
  const cat = makeBeerus(), ride = new THREE.Group(), board = new THREE.Group(); ride.rotation.order = 'YXZ'; G.scene.add(ride, cat.cat, board); ride.userData.reach = 4; board.userData.reach = 4; let car = null, wheel = 0, riding = false, yaw = 0, near = false, hello = 0;
  function fetch() {
    car = build('colt'); car.mats.paint.color.set('#0a0b0d'); car.driver.group.visible = false; cat.seat.position.set(car.eye[0], ...car.seat.hip); car.cab.add(cat.seat); cat.seat.visible = riding; ride.add(car.group);
    car.group.traverse(o => { if (o.isMesh) o.castShadow = o.castShadow && !o.material.transparent; }); dress({ kind: 'colt', g: car.group, body: car.body, wheels: car.wheels, paint: car.mats.paint, glass: car.glassG }, lookOf(MAX));
  }
  return {
    ride, him: cat.cat, board,
    mount(on) { riding = on; if (on && !car) fetch(); cat.cat.scale.setScalar(on ? 1e-4 : 1); cat.seat.visible = on; },   // he is in the car or at the table, never both
    look(a, n) { yaw += (a - yaw) * .08; near = n; }, greet() { hello = 1.6; },
    pose(dt, B, on, night) {
      const s = B.s, c = G.cam.position; if (!car) { if (Math.hypot(c.x - HOME.x, c.z - HOME.z) > 170) return; fetch(); }
      const far = Math.hypot(c.x - (on ? s.x : HOME.x), c.z - (on ? s.z : HOME.z)) > 70; if (far) cat.cat.visible = false; cat.seat.visible = on && !far;   // too small to see from there
      hello = Math.max(0, hello - dt); wheel += clamp(s.steer * 6 - wheel, -.2, .2); ride.rotation.set(s.pitch, s.th + Math.sin(B.t * 15) * B.wob * .07, 0); car.body.rotation.set(s.bp * .7, 0, clamp(-B.roll * .05, -.045, .045));
      car.pose(s, { wheel, brake: on && (B.acc || 0) < -2, hand: !on, lights: on && night, gear: s.gear + 1, inside: false }); cat.pose(dt, { look: yaw, near, greet: hello > 0, steer: wheel });
    },
  };
}

// his gears: up at the red line, down when the engine falls asleep. The nitrous burns when he comes out of a bend
function revs(B, dt, wait) {
  const s = B.s, up = SPEC.gears, at = g => B.v / SPEC.R * 9.549 * up[g] * SPEC.fin; s.shift = Math.max(0, (s.shift || 0) - dt); s.load = (B.acc || 0) > .5 ? 1 : .1; B.nos = !wait && (B.acc || 0) > 3 && B.v > 12 ? 1 : 0;
  if (wait) { s.gear = 0; s.rpm = 1600 + 3400 * Math.max(0, Math.sin(B.t * 5)); s.load = Math.sin(B.t * 5) > .3 ? .8 : .1; return; }
  if (s.gear < up.length - 1 && at(s.gear) > SPEC.red * .96) { s.gear++; s.shift = .12; } else if (s.gear > 0 && at(s.gear - 1) < SPEC.red * .8) s.gear--; s.rpm = clamp(at(s.gear), 1100, SPEC.red);
}

export const makeQuests = G => makeDuel(G, base, {
  id: 'beerus', short: 'bee', name: 'Beerus', him: 'Beerus', title: 'Beat Beerus', text: 'Beerus the cat sits at the Mansion in Konia. His Colt has every part there is. Race him down to Caffè Nero in the old town. He is the boss, so bring a tuned car.',
  HOME: { ...HOME, get y() { return groundH(HOME.x, HOME.z) + .27; } }, PARK: { x: 3627, z: -2127.6, th: 1.4 }, LINE, GATES, TOP: 66, FRIENDS: 106, gold: 112, fit: [32, .79], car: SPEC, colour: '#22ff5a',
  target: (mine, clean) => Math.min(clean(SPEC), mine * HARD),            // never slower than the Colt can go, so a standard car has no chance, and faster still when you bring something stronger
  make, kind: 'colt', engine: 'evo', exh: 2, red: SPEC.red, revs, wheel: SPECS.colt.R, half: 1.25, up: .17, up2: 0, head: 1.5, wide: .55, touch: { at: [-1.2, 0, 1.2], r: 1.78, give: .6 }, pull: [-.012, .02], stay: 2.2, made: 'Made it to the terrace', voice: 520,
  HELLO: ['“A visitor. Is that what you drove up in? I have seen faster milk.”', '“Still here? The road goes down from here. So will you.”'],
  LOST: ['“I ordered, drank and slept. Then you arrived.”', '“Come back with more horsepower. Or fewer mistakes. Both, ideally.”'], WON: ['“I let you win. Cats do that. Once.”', '“I had a hair in my eye. My own, but still. Again.”'],
  DEAL: 'From here down to Caffè Nero, on the terrace in the old town. Every part in my Colt is the expensive one.',
  BUMP: ['“Mind the paint!”', '“I have nine lives. How many do you have?”', '“Touch my car again and I scratch yours.”', '“Hiss!”'],
  rule: 'Through every gate, first one to the terrace wins', go: 'Follow the blue line down to the old town', home: 'Beerus is at the terrace. He has the sunny table',
  beaten: ['“Hm. Nobody has done that before. Sit down, the coffee is on me. Do not tell anyone.”', '“Twice is not luck. I need a bigger turbo.”'], wins: ['“Close enough to smell your brakes. Not close enough.”', '“I had time to wash both ears. Come back when you are faster.”'],
});
