// The people beside the touge road, as at the rallies of the eighties: they stand in the bends, some of them on the tar until the car is nearly there, wave, take pictures and hold up red flares.
// Their movements are worked out once and kept in a small picture per body; the graphics card bends every body by it, so a hundred people cost a few draws.
import * as THREE from 'three';
import { crowdBody, GRIP, HIP, SPINE, HEAD, ARM, FORE, THIGH, SHIN, FOOT } from './folk.js';
import { slim } from './slim.js';
import * as smoke from './smoke.js';
import { HW, near, pt, land, floorH, bend, inVillage, road } from './tougeroad.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), M4 = THREE.Matrix4, { sin, cos, PI } = Math;
let seed = 4711; const R = (a = 0, b = 1) => { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647; };

// ---------- movements: p runs from 0 to 2 pi. E: the turn of each joint, O: how far the body is lifted
const CLIPS = {
  stand(p, E, O) { for (const k of [0, 1]) { E[ARM + k] = [.30, 0, (k ? 1 : -1) * .10]; E[FORE + k] = [1.35, 0, (k ? -1 : 1) * .55]; } E[SPINE] = [.02 * sin(p), .05 * sin(p), .02 * sin(p)]; E[HEAD] = [0, .12 * sin(p + 1), 0]; O[1] = -.004 + .004 * cos(p); },
  cheer(p, E, O) { const j = Math.max(0, sin(p * 2)), a = Math.max(0, -sin(p * 2)); for (const k of [0, 1]) { const s = k ? 1 : -1; E[ARM + k] = [2.75 + .22 * sin(p * 2 + k), 0, s * (.42 + .12 * cos(p * 2))]; E[FORE + k] = [.25 + .25 * a, 0, 0]; E[THIGH + k] = [a * .35 + j * .1, 0, s * .06]; E[SHIN + k] = [-a * .7 - j * .3, 0, 0]; E[FOOT + k] = [a * .35 - j * .45, 0, 0]; } E[HEAD] = [.12, .15 * sin(p), 0]; O[1] = j * .17 - a * .05; },
  wave(p, E) { E[ARM + 1] = [2.7, 0, .35 + .22 * sin(p * 3)]; E[FORE + 1] = [.2, 0, .35 * sin(p * 3 - .5)]; E[ARM] = [.15, 0, -.12]; E[FORE] = [.35, 0, 0]; E[SPINE] = [0, .1 * sin(p), -.05 * sin(p * 3)]; E[HEAD] = [.03, .1 * sin(p), 0]; },
  clap(p, E, O) { const c = Math.abs(sin(p * 3)); for (const k of [0, 1]) { const s = k ? 1 : -1; E[ARM + k] = [.72, 0, s * (.08 + .22 * c)]; E[FORE + k] = [1.6, 0, -s * (.50 - .22 * c)]; } O[1] = -.015 * c; E[HEAD] = [0, .1 * sin(p), 0]; },
  photo(p, E) { for (const k of [0, 1]) { const s = k ? 1 : -1; E[ARM + k] = [1.12, 0, s * .12]; E[FORE + k] = [1.12, 0, -s * .48]; } E[SPINE] = [-.04, .03 * sin(p), 0]; E[HEAD] = [-.03, 0, 0]; E[THIGH] = [.1, 0, -.05]; E[SHIN] = [-.15, 0, 0]; },
  flare(p, E) { E[ARM + 1] = [2.55 + .12 * sin(p * 2), 0, .30 + .34 * sin(p)]; E[FORE + 1] = [.12, 0, .12 * sin(p - .4)]; E[ARM] = [.9 + .3 * sin(p * 3), 0, -.35]; E[FORE] = [1.5, 0, .3]; E[SPINE] = [.03, .1 * sin(p), -.06 * sin(p)]; E[HEAD] = [.06, 0, 0]; E[THIGH] = [.14, 0, -.09]; E[SHIN] = [-.1, 0, 0]; E[THIGH + 1] = [-.1, 0, .09]; },
  back(p, E, O) { for (const k of [0, 1]) { const f = p * 2 + k * PI, s = k ? 1 : -1; E[THIGH + k] = [.42 * sin(f), 0, 0]; E[SHIN + k] = [-.3 - .55 * Math.max(0, cos(f)), 0, 0]; E[FOOT + k] = [.1, 0, 0]; E[ARM + k] = [.9 + .25 * sin(f), 0, s * .75]; E[FORE + k] = [.7, 0, 0]; } E[SPINE] = [.10, 0, 0]; O[1] = -.05 + .02 * cos(p * 4); },
  shield(p, E) { E[ARM + 1] = [.62, 0, .10]; E[FORE + 1] = [1.62, 0, -.25]; E[ARM] = [.12, 0, -.08]; E[FORE] = [.5, 0, .2]; E[SPINE] = [0, .06 * sin(p), .015 * sin(p)]; E[HEAD] = [0, .15 * sin(p + 1), 0]; },
  fist(p, E, O) { const u = .5 + .5 * sin(p * 3); E[ARM + 1] = [1.9 + .8 * u, 0, .22]; E[FORE + 1] = [1.1 - .9 * u, 0, 0]; E[ARM] = [.2, 0, -.2]; E[FORE] = [.9, 0, .3]; E[SPINE] = [-.05 + .08 * u, -.15, 0]; O[1] = -.02 + .03 * u; },
  dismay(p, E) { for (const k of [0, 1]) { const s = k ? 1 : -1; E[ARM + k] = [1.55, 0, s * .95]; E[FORE + k] = [2.25, 0, -s * .55]; } E[SPINE] = [-.09, .06 * sin(p), 0]; E[HEAD] = [-.14, .2 * sin(p), 0]; },
}, NAMES = Object.keys(CLIPS), F = 24, ROWS = NAMES.length * (F + 1), at = (c, ph) => (NAMES.indexOf(c) * (F + 1) + .5 + (ph % 1) * F) / ROWS;
// every movement as matrices, one row for each moment; the last moment is the first again, so the card may blend between two rows
function moves(J, PARENT) {
  const D = new Float32Array(39 * ROWS * 4), M = J.map(() => new M4()), q = new THREE.Quaternion(), e = new THREE.Euler(), one = V(1, 1, 1), t = new M4();
  NAMES.forEach((n, c) => { for (let f = 0; f <= F; f++) { const E = J.map(() => [0, 0, 0]), O = [0, 0, 0]; CLIPS[n](f / F * 2 * PI, E, O); J.forEach((p, i) => { const h = PARENT[i], o = h < 0 ? V(p[0] + O[0], p[1] + O[1], p[2] + O[2]) : V(p[0] - J[h][0], p[1] - J[h][1], p[2] - J[h][2]); M[i].compose(o, q.setFromEuler(e.set(...E[i])), one); if (h >= 0) M[i].premultiply(M[h]); const k = t.copy(M[i]).multiply(new M4().makeTranslation(-p[0], -p[1], -p[2])).elements, w = ((c * (F + 1) + f) * 39 + i * 3) * 4; for (let r = 0; r < 3; r++) for (let j = 0; j < 4; j++) D[w + r * 4 + j] = k[j * 4 + r]; }); } });
  const H = new Uint16Array(D.length); for (let i = 0; i < D.length; i++) H[i] = THREE.DataUtils.toHalfFloat(D[i]); const T = new THREE.DataTexture(H, 39, ROWS, THREE.RGBAFormat, THREE.HalfFloatType); T.minFilter = T.magFilter = THREE.LinearFilter; T.needsUpdate = true; return { D, T };
}
const BONES = `attribute vec4 skinIndex,skinWeight,act; uniform highp sampler2D mv; varying float vT;
mat4 bone(float b,float r){ float x=b*3.; return transpose(mat4(texture2D(mv,vec2((x+.5)/39.,r)),texture2D(mv,vec2((x+1.5)/39.,r)),texture2D(mv,vec2((x+2.5)/39.,r)),vec4(0.,0.,0.,1.))); }
mat4 body(float r){ mat4 m=bone(skinIndex.x,r)*skinWeight.x; if(skinWeight.y>0.)m+=bone(skinIndex.y,r)*skinWeight.y; if(skinWeight.z>0.)m+=bone(skinIndex.z,r)*skinWeight.z; return m; }
mat4 posed(){ mat4 m=body(act.x); if(act.z>0.)m=m*(1.-act.z)+body(act.y)*act.z; return m; }\n`;
function cloth(T) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .74, side: 2 }), u = { mv: { value: T } }; m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = BONES + s.vertexShader.replace('#include <beginnormal_vertex>', 'mat4 pose=posed(); vT=act.w; vec3 objectNormal=mat3(pose)*normal;').replace('#include <begin_vertex>', 'vec3 transformed=(pose*vec4(position,1.)).xyz;');
    s.fragmentShader = 'varying float vT;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n{ float h=vT*6.2832; vec3 t=vec3(.5)+.5*cos(h+vec3(0.,2.1,4.2)); float l=dot(diffuseColor.rgb,vec3(.3,.6,.1)); vec3 coat=mix(vec3(.5),t,.6*fract(vT*7.3))*(.05+.34*fract(vT*13.7)*fract(vT*13.7)+l*.12),leg=mix(vec3(.035,.045,.075),vec3(.075,.068,.058),step(.5,fract(vT*5.1)))*(.6+l); diffuseColor.rgb=mix(mix(coat,leg,smoothstep(.1,.2,vColor.a)),diffuseColor.rgb,smoothstep(.5,.7,vColor.a)); }').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.62,.5,step(.6,vColor.a));');
  }; m.customProgramCacheKey = () => 'touge-crowd';
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: 2 }); d.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = BONES + s.vertexShader.replace('#include <begin_vertex>', 'vT=0.; vec3 transformed=(posed()*vec4(position,1.)).xyz;'); }; d.customProgramCacheKey = () => 'touge-crowd-depth'; return { m, d };
}

// what is a jacket, what are trousers and what is skin or hair, in the fourth part of the colour: it is a cold night, so everybody wears long sleeves
function dressed(g0) {
  const g = g0.clone(), c = g.attributes.color, p = g.attributes.position, b = g.attributes.skinIndex, w = g.attributes.skinWeight, C = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) { let j = 0; for (let k = 1; k < 3; k++) if (w.getComponent(i, k) > w.getComponent(i, j)) j = k; const o = b.getComponent(i, j), y = p.getY(i); C.set([c.getX(i), c.getY(i), c.getZ(i), o === HEAD || (o === FORE || o === FORE + 1) && y < .875 || y < .09 ? 1 : o >= THIGH || o === HIP && y < .93 ? .3 : y > 1.47 && Math.abs(p.getX(i)) < .07 ? 1 : 0], i * 4); }
  g.setAttribute('color', new THREE.BufferAttribute(C, 4)); return g;
}

// ---------- who stands where
const L = [], KINDS = [], tips = []; export const FLARES = [];             // FLARES: lights for touge.js, { p, c, k }
let glow, sticks, shades, phonesG, light = false, clock = 0;
// is there a rail on this side? Then people stand behind it. The same question as in edges() of tougeland.js
const drop = (s, k) => { const a = pt(s, k * 13); return land(a.x, a.z) < a.y - 1.1; };
export function* crowd(scene, phone, avoid = [], others = []) {
  light = phone; const seeds = phone ? [1, 4, 6, 10] : [1, 4, 5, 6, 9, 10, 14, 16], used = [], least = 1.42;
  const add = (s, d, o = {}) => {                                          // s along the road, d metres from its middle
    if (s < 4 || s > road.len - 5) return; const k = Math.sign(d), town = inVillage(s, 2), a = pt(s, d), q = near(a.x, a.z), far = Math.abs(q?.d ?? 0); if (!q || Math.sign(q.d) !== k) return; const safe = town ? HW + 1.95 : Math.max(HW + least, far);
    if (town && !inVillage(s, -2)) return; const h = pt(s, k * safe), w = near(h.x, h.z); if (Math.abs(w.d) < safe - .25 || used.some(u => Math.hypot(u[0] - h.x, u[1] - h.z) < .52) || avoid.some(u => Math.hypot(u[0] - h.x, u[1] - h.z) < u[2])) return;
    const y = floorH(h.x, h.z), g = V(-pt(s).tz, 0, pt(s).tx); if (!town && (Math.abs(y - a.y) > 1.5 || Math.abs(land(h.x + g.x * .4, h.z + g.z * .4) - land(h.x - g.x * .4, h.z - g.z * .4)) > .62)) return; used.push([h.x, h.z]);
    const r = R(); L.push({ s: q.s, k, safe, out: Math.min(safe, far), d: Math.min(safe, far), kind: Math.floor(R(0, seeds.length - .001)), size: R(.95, 1.04), th: Math.atan2(k * -pt(s).tz, k * pt(s).tx), ph: R(), v: R(.42, .62), tint: R(), calm: r < .42 ? 'stand' : r < .62 ? 'photo' : r < .80 ? 'shield' : 'wave', wild: r > .42 && r < .62 ? 'photo' : r < .30 ? 'cheer' : r < .42 ? 'clap' : r > .62 && r < .80 ? 'shield' : r < .9 ? 'fist' : 'cheer', e: 0, back: 0, lead: R(.9, 1.35), flash: R(0, 3), ...o });
  };
  const n = phone ? .45 : 1, open = (s, k) => !drop(s, k) && !inVillage(s, 4);
  const line = (a, b, k, rows, thick) => { for (let r = 0; r < rows; r++) for (let s = a + R(0, 1); s < b; s += R(.75, 1.5) / (thick * n)) { const j = near(pt(s, 0).x, pt(s, 0).z), post = road.hair.some(h => [-3, -2, -1, 0, 1, 2, 3].some(e => Math.abs(j.s - h - e * 4.2) < .55)); if (post && r) continue; const lean = open(s, k) && !r && R() < .55; add(s, k * (lean ? HW + R(-.55, .7) : HW + 1.5 + r * .78 + R(0, .28))); } };
  const torch = (s, k, e) => { const m = L.length; for (let i = 0; i < 8 && L.length === m; i++) add(s + i * .7, k * (HW + (e ?? 1.62)), { calm: 'flare', wild: 'flare', flare: true, v: .32 }); };
  for (const h of road.hair) { const k = bend(h - 4, 8) > 0 ? -1 : 1; torch(h - 8, k); torch(h + 7, k); line(h - 17, h + 19, k, 3, .95); line(h - 5, h + 6, -k, 1, .6); torch(h + 1, -k); yield .3 * L.length / 300; }
  torch(road.start + 11, 1); torch(road.start + 16, -1); line(road.start - 8, road.start + 34, 1, 2, .8); line(road.start - 8, road.start + 34, -1, 2, .8); torch(road.finish + 5, 1); torch(road.finish - 9, -1); line(road.finish - 26, road.finish + 16, 1, 2, .8); line(road.finish - 26, road.finish + 16, -1, 2, .8);
  const [a, b] = road.village; torch(a + 14, 1); torch((a + b) / 2, -1); torch(b - 20, 1); for (const k of [-1, 1]) for (let s = a + 4; s < b - 4; s += R(1.1, 4.6) / n) if (R() < .72) add(s, k * (HW + (R() < .4 ? R(-.3, .5) : R(.7, 1.9))));
  for (let s = road.start + 66; s < road.finish - 45; s += R(48, 85)) { if (inVillage(s, 14) || road.hair.some(h => Math.abs(h - s) < 34)) continue; const k = R() < .5 ? -1 : 1; if (R() < .6) torch(s + 4, k); line(s, s + 11, k, 1, .7); }
  for (const [s, d, o] of others) add(s, d, o);
  yield .4;
  for (const [i, S] of seeds.entries()) {
    const { geo: bare, J, PARENT } = crowdBody(S), geo = dressed(bare), { D, T } = moves(J, PARENT), { m, d } = cloth(T), own = L.filter(p => p.kind === i).length, K = { D, J, grip: GRIP(1, J), lod: [] };
    for (const g0 of phone ? [slim(geo, .035)] : [dressed(crowdBody(S, true).geo), geo, slim(geo, .035)]) { const g = new THREE.BufferGeometry(); for (const k in g0.attributes) g.setAttribute(k, g0.attributes[k]); g.setIndex(g0.index); const act = new THREE.InstancedBufferAttribute(new Float32Array(own * 4), 4); act.setUsage(THREE.DynamicDrawUsage); g.setAttribute('act', act); const o = new THREE.InstancedMesh(g, m, Math.max(1, own)); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.customDepthMaterial = d; o.castShadow = !phone && K.lod.length < 2; o.receiveShadow = true; o.frustumCulled = false; o.count = 0; scene.add(o); K.lod.push({ o, act, n: 0 }); }
    KINDS.push(K); yield .4 + .55 * (i + 1) / seeds.length;
  }
  // what they hold: burning sticks, umbrellas, telephones; and the lights of it, always turned to the camera
  const held = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.frustumCulled = false; o.count = 0; scene.add(o); return o; }, nF = L.filter(p => p.flare).length, nU = L.filter(p => p.calm === 'shield').length, nP = L.filter(p => p.calm === 'photo').length;
  sticks = held(new THREE.CylinderGeometry(.016, .018, .30, 7).translate(0, .08, 0), new THREE.MeshStandardMaterial({ color: 0x7d1512, emissive: 0xff2010, emissiveIntensity: .35, roughness: .7 }), Math.max(1, nF)); phonesG = held(new THREE.BoxGeometry(.075, .15, .009), [1, 1, 1, 1, 1, 0].map(k => new THREE.MeshStandardMaterial(k ? { color: 0x08090b, roughness: .3 } : { color: 0x08090b, roughness: .3 })), Math.max(1, nP)); phonesG.material[4].emissive.set(0x9fc4ff); phonesG.material[4].emissiveIntensity = .9;
  { const P = [0, .30, 0], N = 8, I = [], C = [.8, .8, .8]; for (const [r, y] of [[.26, .24], [.47, .10]]) for (let i = 0; i < N; i++) { const a = i / N * 2 * PI; P.push(cos(a) * r, y, sin(a) * r); C.push(...(i % 2 ? [1, 1, 1] : [.62, .62, .62])); } for (let i = 0; i < N; i++) { const j = (i + 1) % N; I.push(0, 1 + j, 1 + i, 1 + i, 1 + j, 1 + N + i, 1 + j, 1 + N + j, 1 + N + i); } const o = P.length / 3; for (const [y, r] of [[-.62, .009], [.30, .009]]) for (let i = 0; i < 4; i++) { P.push(cos(i * PI / 2) * r, y, sin(i * PI / 2) * r); C.push(.12, .12, .12); } for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; I.push(o + i, o + 4 + i, o + j, o + j, o + 4 + i, o + 4 + j); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); shades = held(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: 2, roughness: .42 }), Math.max(1, nU)); shades.setColorAt(0, new THREE.Color()); shades.castShadow = !phone; }
  const m = nF + 40, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const k of ['p', 'c']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(m * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } g.instanceCount = 0;
  glow = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, vertexShader: 'attribute vec4 p,c;varying vec2 u;varying vec4 k;void main(){u=position.xy;k=c;vec4 v=viewMatrix*vec4(p.xyz,1.);v.xy+=u*p.w;v.z+=.12;gl_Position=projectionMatrix*v;}',
    fragmentShader: 'varying vec2 u;varying vec4 k;void main(){float r=length(u);if(r>1.)discard;float f=1.-r,core=smoothstep(.09,.03,r);gl_FragColor=vec4(k.rgb*(f*f*f*f*.5+f*f*f*.06)*k.a+mix(k.rgb,vec3(1.),.62)*core*7.*k.a,1.);}' })); glow.frustumCulled = false; glow.renderOrder = 8; scene.add(glow); yield 1;
}
export const lamps = [], extras = [];                                                 // more lights in the air that others switch: { p, c, a, s }, such as the lamps of the wreck

// ---------- each picture. s: the car, or null when nobody drives
const X = new M4(), Y = new M4(), Qn = new THREE.Quaternion(), Eu = new THREE.Euler(), Vp = V(), Vs = V(), tint = new THREE.Color(), look = V(); let noise = 0, pan = 0;
export function people(dt, cam, s, live) {
  if (!glow) return; clock += dt; const cs = near(s.x, s.z)?.s ?? 0, c = cam.position, f = cam.getWorldDirection(look), most = light ? 60 : 105; for (const K of KINDS) for (const l of K.lod) l.n = 0; let nS = 0, nU = 0, nP = 0, nG = 0, loud = 0, side = 0; FLARES.length = 0;
  const G = glow.geometry.attributes, gl = (x, y, z, w, r, g, b, a) => { if (nG * 4 + 3 >= G.p.array.length) return; G.p.array.set([x, y, z, w], nG * 4); G.c.array.set([r, g, b, a], nG++ * 4); };
  for (const p of L) {
    const ds = p.s - cs, dc = Math.abs(ds); if (dc > 260 && !p.flare) continue; const close = dc < 70;
    // the car comes: whoever stands on the road steps back in time, and comes forward again behind it
    const warn = live && ds > -5 && ds < 13 + s.speed * 1.45 * p.lead, to = warn || Math.abs(ds) < 9 ? p.safe : p.out, gap = to - p.d, was = p.d; p.d += clamp(gap, -dt * 1.1, dt * 3.1); const step = Math.abs(p.d - was) / Math.max(dt, 1e-3);
    p.back += clamp((step > .4 ? 1 : 0) - p.back, -dt * 5, dt * 7); p.e += clamp((live && ds > -28 && ds < 62 ? 1 : 0) - p.e, -dt * .7, dt * 2.2); if (dc < 45) { const w = p.e * Math.max(0, 1 - dc / 45); loud += w; side += w * p.k; }
    const q = p.at ||= [0, 0, 0, 9]; if (Math.abs(q[3] - p.d) > .004) { const a = pt(p.s, p.k * p.d); q[0] = a.x; q[2] = a.z; q[1] = floorH(a.x, a.z); q[3] = p.d; }
    const dx = q[0] - c.x, dz = q[2] - c.z, r2 = dx * dx + dz * dz, front = dx * f.x + dz * f.z; p.ph = (p.ph + dt * p.v * (1 + .5 * p.e)) % 1; const seen = r2 < most * most && (front > -3 || r2 < 30);
    if (!seen && !p.flare) continue;
    if (close) { const w = Math.atan2(q[0] - s.x, q[2] - s.z); let d = (w - p.th) % (2 * PI); d = d > PI ? d - 2 * PI : d < -PI ? d + 2 * PI : d; p.th += clamp(d, -dt * 3.2, dt * 3.2); }
    const K = KINDS[p.kind], A = p.back > .5 ? 'back' : p.e > .5 ? p.wild : p.calm, mixing = p.last && p.last !== A; if (!p.last) p.last = A; if (mixing) { p.t = (p.t || 0) + dt * 5; if (p.t >= 1) { p.last = A; p.t = 0; } } const a0 = at(p.last, p.ph), a1 = at(A, p.ph), mx = mixing ? p.t : 0;
    X.compose(Vp.set(...q), Qn.setFromEuler(Eu.set(0, p.th, 0)), Vs.setScalar(p.size));
    if (seen) { const l = K.lod[light ? 0 : r2 < 42 ? 0 : r2 < 196 ? 1 : 2], i = l.n++; X.toArray(l.o.instanceMatrix.array, i * 16); l.act.array.set([a0, a1, mx, p.tint], i * 4); }
    if (!p.flare && p.calm !== 'shield' && p.calm !== 'photo') continue;
    // the right hand, from the same table that the card uses
    const row = Math.round((mx > .5 ? a1 : a0) * ROWS - .5) * 39 + (FORE + 1) * 3, D = K.D; Y.set(...D.subarray(row * 4, row * 4 + 12), 0, 0, 0, 1).premultiply(X); Vp.set(...K.grip).applyMatrix4(Y);
    if (p.flare) {
      const fl = .82 + .18 * sin(clock * 31 + p.s) * sin(clock * 17.3 + p.s * 2) + .1 * sin(clock * 7 + p.s); Eu.set(.15, p.th, -.15); Y.compose(Vp, Qn.setFromEuler(Eu), Vs.setScalar(1)); if (seen) sticks.setMatrixAt(nS++, Y); const x = Vp.x, y = Vp.y + .27, z = Vp.z, dist = Math.sqrt(r2); if (dist < 380) gl(x, y, z, clamp(.62 + dist * .022, .6, 3.2), 5.2 * fl, .62 * fl, .36 * fl, clamp(1.25 - dist / 330, 0, 1));
      const F = p.light ||= { p: V(), c: 0xff2a14, k: 0 }; F.p.set(x, y + .1, z); F.k = 1.75 * fl; FLARES.push(F); if (dist < (light ? 45 : 85)) { p.owe = (p.owe || 0) + dt * (light ? 2.2 : 5.5); while (p.owe >= 1) { p.owe--; smoke.puff(x, y + .05, z, .55, .35, { r: 4.6, g: .62, b: .46, a: .30, life: 2.4, s: .12, grow: 1.5, ground: y - 2 }); } }
    } else if (A === 'shield') { Y.compose(Vp.set(Vp.x, Vp.y + .55, Vp.z), Qn.setFromEuler(Eu.set(.08, p.th, .1)), Vs.setScalar(1.25)); shades.setMatrixAt(nU, Y); shades.setColorAt(nU++, tint.setHSL(p.tint, p.tint > .5 ? .55 : .06, .10 + p.tint * .12)); }
    else if (A === 'photo') { const hx = Vp.x - sin(p.th) * .03, hz = Vp.z - cos(p.th) * .03, mid = p.size * .16; Y.compose(Vp.set(hx - cos(p.th) * mid, Vp.y + .06, hz + sin(p.th) * mid), Qn.setFromEuler(Eu.set(0, p.th, PI / 2)), Vs.setScalar(1)); phonesG.setMatrixAt(nP++, Y); if (live && p.e > .3 && (p.flash -= dt) < 0) { if (p.flash < -.07) p.flash = R(.7, 3.4); else gl(Vp.x - sin(p.th) * .06, Vp.y, Vp.z - cos(p.th) * .06, 1.1, 5, 5.6, 7, 1); } }
  }
  FLARES.push(...lamps); for (const e of extras) if (e.a > 0) gl(e.p.x, e.p.y, e.p.z, e.s, e.c[0], e.c[1], e.c[2], e.a);
  for (const K of KINDS) for (const l of K.lod) { l.o.count = l.n; l.o.visible = l.n > 0; if (!l.n) continue; for (const [a, w] of [[l.o.instanceMatrix, 16], [l.act, 4]]) { a.clearUpdateRanges(); a.addUpdateRange(0, l.n * w); a.needsUpdate = true; } }
  for (const [o, n] of [[sticks, nS], [shades, nU], [phonesG, nP]]) { o.count = n; o.visible = n > 0; if (n) { o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; } } glow.geometry.instanceCount = nG; glow.visible = nG > 0; for (const k of ['p', 'c']) G[k].needsUpdate = true;
  noise = clamp(loud / 9, 0, 1); pan = loud ? side / loud : 0;
}
export const crowdStats = () => ({ all: L.length, flares: L.filter(p => p.flare).length, drawn: KINDS.map(K => K.lod.map(l => l.n)), L });

// ---------- their sound: some thirty voices that shout and hold a vowel, a few whistles, and now and then an air horn. Louder the more of them stand near
const RATE = 22050, LONG = 6; let voices = null, out = null, side = null, horn = 3;
export function* rehearse() {
  const n = RATE * LONG, b = [new Float32Array(n), new Float32Array(n)], VOW = [[730, 1090], [570, 840], [530, 1840], [300, 870], [640, 1190]];
  for (let v = 0; v < 34; v++) {
    const f0 = Math.random() < .35 ? 240 + Math.random() * 170 : 130 + Math.random() * 110, len = Math.floor(RATE * (.5 + Math.random() * 1.5)), t0 = Math.floor(Math.random() * n), [a, c] = VOW[Math.floor(Math.random() * VOW.length)], up = .1 + Math.random() * .35, p = .15 + Math.random() * .7, g = .10 + Math.random() * .12; let ph = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    const R1 = .985, R2 = .978, k1 = 2 * R1 * cos(2 * PI * a / RATE), k2 = 2 * R2 * cos(2 * PI * c / RATE);
    for (let i = 0; i < len; i++) { const t = i / len; ph += f0 * (1 + up * sin(PI * Math.min(1, t * 1.4)) + .012 * sin(i * .0016 + v)) / RATE; ph -= Math.floor(ph); const s = (ph < .5 ? 1 - ph * 4 : 0) + (Math.random() - .5) * .5, e = Math.min(1, t * 9) * (1 - t) ** .6, u = s + k1 * x1 - R1 * R1 * x2, w = s + k2 * y1 - R2 * R2 * y2; x2 = x1; x1 = u; y2 = y1; y1 = w; const o = (u * .035 + w * .03) * e * g, j = (t0 + i) % n; b[0][j] += o * (1 - p); b[1][j] += o * p; }
    yield v / 34;
  }
  for (let w = 0; w < 4; w++) { const t0 = Math.floor(Math.random() * n), len = RATE * .55, f = 2100 + Math.random() * 700; let ph = 0; for (let i = 0; i < len; i++) { const t = i / len; ph += 2 * PI * (f + 520 * sin(PI * t * 1.5)) / RATE; const o = sin(ph) * sin(PI * t) * .035; b[w % 2][(t0 + i) % n] += o; b[1 - w % 2][(t0 + i) % n] += o * .4; } }
  voices = b;
}
export function shout(ac, vol, dt) {
  if (!ac || !voices) return; if (!out) { const q = ac.createBuffer(2, voices[0].length, RATE); q.copyToChannel(voices[0], 0); q.copyToChannel(voices[1], 1); const s = ac.createBufferSource(); s.buffer = q; s.loop = true; out = ac.createGain(); out.gain.value = 0; side = ac.createStereoPanner(); s.connect(out).connect(side).connect(ac.destination); s.start(); }
  out.gain.setTargetAtTime(document.hidden ? 0 : vol * noise ** 1.2 * .8, ac.currentTime, .18); side.pan.setTargetAtTime(pan * .5, ac.currentTime, .2);
  if (noise > .35 && (horn -= dt) < 0) { horn = 5 + Math.random() * 7; const g = ac.createGain(), f = ac.createBiquadFilter(), t = ac.currentTime; f.type = 'lowpass'; f.frequency.value = 2600; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * .035, t + .03); g.gain.setValueAtTime(vol * .035, t + .7); g.gain.linearRampToValueAtTime(0, t + .85); for (const h of [466, 554]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = h; o.connect(f); o.start(t); o.stop(t + .9); } f.connect(g).connect(side); }
}
