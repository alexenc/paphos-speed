// What the map needs before the first house stands. The page and town.js, which puts up the houses on another core, both have to start from the same map: a new step of this kind goes in here and nowhere else.
import { W } from './world.js';
import { lowerShore, bayFloor } from './bay.js';
import { layTerrace } from './squares.js';
import { prepareCircuit } from './circuit.js';
import { prepareField } from './pbfield.js';
import { siteAreas } from './sites.js';
export function layLand() { lowerShore(); prepareCircuit(); prepareField(); siteAreas(W); }
export function layTerraces() { bayFloor(); layTerrace(); }                // after buildGround(): the ground itself doesn't follow them
