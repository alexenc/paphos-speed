// The hillside of the touge event: ground, road, rails and signs, forest. Heights and the line of the road come from tougeroad.js, the surfaces from tougemat.js.
import * as THREE from 'three';
import { M, SIZE, surface } from './tougemat.js';
import { plantGeo, foliage } from './trees.js';
import { HW, near, pt, land, hill, bumps, bend, inVillage, noise, road, W } from './tougeroad.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), lerp = (a, b, t) => a + (b - a) * t;
let seed = 7; const R = (a = 0, b = 1) => { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647; };
const NOISE = `float th(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); } float tn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(th(i),th(i+vec2(1,0)),f.x),mix(th(i+vec2(0,1)),th(i+vec2(1,1)),f.x),f.y); }\n`;

// ---------- the ground: squares of 32 m, fine beside the road and coarse further off. Every square hangs a little apron down, so no gap shows between two sizes
export function* ground(scene, phone) {
  const Q = 32, D = 8, x0 = W.x0, z0 = W.z0, nx = Math.floor((W.nx - 1) * D / Q), nz = Math.floor((W.nz - 1) * D / Q), mat = groundMat(), far = [];
  for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
    const X = x0 + a * Q, Z = z0 + b * Q, q = near(X + Q / 2, Z + Q / 2, 96), dist = q ? Math.abs(q.d) : 99, n = dist < 34 ? phone ? 26 : 50 : dist < 66 ? 14 : 4, h = Q / n, w = n + 3, H = new Float32Array(w * w), E = new Float32Array(w * w);
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const x = X + (i - 1) * h, z = Z + (j - 1) * h, r = n > 4 ? near(x, z, 90) : null; H[j * w + i] = n > 4 ? land(x, z, r) : hill(x, z); E[j * w + i] = r ? Math.min(9, Math.max(0, Math.abs(r.d) - HW)) + (inVillage(r.s, 4) && Math.abs(r.d) < 17 ? 20 : 0) : 9; }
    const m = n + 1, P = [], N = [], K = [], I = []; const put = (i, j, drop) => { const o = (j + 1) * w + i + 1, dx = (H[o - 1] - H[o + 1]) / (2 * h), dz = (H[o - w] - H[o + w]) / (2 * h), l = Math.hypot(dx, 1, dz); P.push(X + i * h, H[o] - drop, Z + j * h); N.push(dx / l, 1 / l, dz / l); K.push(E[o]); };
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) put(i, j, 0); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = j * m + i; (i + j) % 2 ? I.push(o, o + m, o + 1, o + 1, o + m, o + m + 1) : I.push(o, o + m, o + m + 1, o, o + m + 1, o + 1); }
    for (const [f, flip] of [[i => [i, 0], 1], [i => [i, n], 0], [i => [0, i], 0], [i => [n, i], 1]]) { const s = P.length / 3; for (let i = 0; i < m; i++) put(...f(i), h * .6 + .3); for (let i = 0; i < n; i++) { const [p, q] = f(i), [p2, q2] = f(i + 1), A = q * m + p, B = q2 * m + p2; flip ? I.push(A, B, s + i, B, s + i + 1, s + i) : I.push(A, s + i, B, B, s + i, s + i + 1); } }
    if (n === 4) { far.push([P, N, K, I]); continue; } const o = new THREE.Mesh(geo(P, N, K, I), mat); o.receiveShadow = true; scene.add(o); if (b === 0 || n > 20) yield a / nx;
  }
  const P = [], N = [], K = [], I = []; for (const [p, n, k, i] of far) { const o = P.length / 3; for (const v of p) P.push(v); for (const v of n) N.push(v); for (const v of k) K.push(v); for (const v of i) I.push(v + o); } scene.add(new THREE.Mesh(geo(P, N, K, I), mat));
}
function geo(P, N, K, I) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); if (K) g.setAttribute('edge', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I); return g; }
function groundMat() {                                                     // rock where it is steep, from two sides, and pine needles where it is flat
  const m = new THREE.MeshStandardMaterial({ roughness: .93 }); m.onBeforeCompile = s => {
    for (const k of ['rock', 'soil']) { s.uniforms['t_' + k] = { value: M[k].map }; s.uniforms['n_' + k] = { value: M[k].normalMap }; }
    s.vertexShader = 'attribute float edge;varying float vE;varying vec3 vP;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvE=edge;vP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = 'varying float vE;varying vec3 vP;uniform sampler2D t_rock,n_rock,t_soil,n_soil;\n' + NOISE + s.fragmentShader.replace('#include <normal_fragment_maps>', `
      { vec3 N=inverseTransformDirection(normal,viewMatrix),b=abs(N); float wx=smoothstep(.35,.65,b.x/(b.x+b.z+1e-4)); vec2 ux=vP.zy*.25,uz=vP.xy*.25+.37,us=vP.xz*.3333; float big=tn(vP.xz*.21+vP.y*.13);
        vec3 r=mix(texture2D(t_rock,uz).rgb,texture2D(t_rock,ux).rgb,wx),q=texture2D(t_soil,us).rgb; vec3 nx=texture2D(n_rock,ux).xyz*2.-1.,nz=texture2D(n_rock,uz).xyz*2.-1.,ns=texture2D(n_soil,us).xyz*2.-1.;
        float st=smoothstep(.86,.66,N.y+(tn(vP.xz*1.7+vP.y)-.5)*.34); vec3 nr=mix(vec3(nz.xy,0.),vec3(0.,nx.y,nx.x),wx);
        float yard=step(15.,vE),e=vE-20.*yard,gravel=smoothstep(1.5,.3,e+(big-.5)*1.4)*(1.-st); vec3 g=mix(q,vec3(.135,.12,.10)*(.45+q.g*7.),gravel*.75); g=mix(g,vec3(.10,.095,.085)*(.55+.9*big+q.g*3.),yard*.8);
        g*=vec3(.90,.78,.66); vec3 col=mix(g,r,st)*(.72+.5*big); N=normalize(N+mix(vec3(ns.x,0.,ns.y),nr,st)); normal=normalize((viewMatrix*vec4(N,0.)).xyz); diffuseColor.rgb=col*.86; roughnessFactor=mix(.9,.7,st); }`);
  }; m.customProgramCacheKey = () => 'touge-ground'; return m;
}

// ---------- the road
export const MIRROR = { tM: { value: null }, mM: { value: new THREE.Matrix4() }, mP: { value: new THREE.Vector4(0, 1, 0, 0) }, time: { value: 0 } };
export function tar(scene, shiny) {
  const P = [], U = [], T = [], I = [], K = 14, n = Math.floor(road.len); for (let s = 0; s <= n; s++) for (let j = 0; j <= K; j++) { const d = (j / K * 2 - 1) * (HW + .1), q = pt(s, d); P.push(q.x, q.y + bumps(s, d) + .012, q.z); U.push(d, s); T.push(-q.tz, q.tx); if (s && j < K) { const a = (s - 1) * (K + 1) + j, b = a + K + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('side', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ roughness: .8 }); m.defines.USE_UV = ''; if (shiny) m.defines.MIRROR = ''; m.onBeforeCompile = s => {
    for (const [k, f] of [['asphalt', 1], ['wear', 1], ['soil', 0]]) { s.uniforms['t_' + k] = { value: M[k].map }; if (f) s.uniforms['n_' + k] = { value: M[k].normalMap }; } Object.assign(s.uniforms, MIRROR);
    s.vertexShader = 'attribute vec2 side;varying vec3 vP;varying vec2 vS;uniform mat4 mM;varying vec4 vM;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wP=modelMatrix*vec4(transformed,1.);vP=wP.xyz;vS=side;vM=mM*wP;');
    s.fragmentShader = 'varying vec3 vP;varying vec2 vS;varying vec4 vM;uniform sampler2D t_asphalt,n_asphalt,t_wear,n_wear,t_soil,tM;uniform float time;uniform vec4 mP;float gW=0.;\n' + NOISE + s.fragmentShader.replace('#include <normal_fragment_maps>', `
      { vec2 r=vUv; float big=tn(vP.xz*.55),mid=tn(vP.xz*2.3); vec2 uw=vec2(r.x/7.2+.5,r.y/36.); vec4 w=texture2D(t_wear,uw); vec3 a=mix(texture2D(t_asphalt,vP.xz*.5).rgb,texture2D(t_asphalt,vP.zx*.185+.3).rgb,.35);
        if(abs(r.x)>3.52-mid*.16-big*.30-tn(vP.xz*9.)*.05)discard;
        float old=mix(.62,1.,smoothstep(.2,.8,tn(vP.xz*.09))); vec3 c=a*mix(1.,w.r*2.,old)*1.15; c=mix(c,vec3(.40,.39,.35)*(.75+.5*mid),w.g*.88); c=mix(c,texture2D(t_soil,vP.xz*.62).rgb*1.05,w.b*.85);
        // Water stands only here and there: in dips by the edge and where the wheels have pressed the road down. Around it the tar is dark and damp, the rest has nearly dried
        float some=smoothstep(.42,.62,tn(vec2(r.y*.045,3.))+.10*tn(vec2(r.y*.31,9.))),dip=tn(vec2(r.x*.95+1.7,r.y*.36)+2.)*.60+tn(vec2(r.x*2.1,r.y*1.05)+9.)*.28+mid*.06+.07*smoothstep(1.6,3.1,abs(r.x))+.05*exp(-pow((abs(abs(r.x)-1.7)-.75)*2.6,2.)); dip-=(1.-some)*.20;
        float px=length(fwidth(r))*.02; gW=smoothstep(.598,.613+px,dip)*(1.-w.g*.4); float damp=smoothstep(.36,.598,dip);
        vec3 N=inverseTransformDirection(normal,viewMatrix),rt=vec3(vS.x,0.,vS.y),fw=vec3(vS.y,0.,-vS.x); vec3 na=texture2D(n_asphalt,vP.xz*.5).xyz*2.-1.,nw=texture2D(n_wear,uw).xyz*2.-1.;
        vec2 rip=vec2(tn(vP.xz*8.+time*1.6)-.5,tn(vP.zx*8.-time*1.4)-.5)*.022; N=normalize(N+(vec3(na.x,0.,na.y)*1.25+(rt*nw.x+fw*nw.y)*1.1)*(1.-gW)+vec3(rip.x,0.,rip.y)*gW); normal=normalize((viewMatrix*vec4(N,0.)).xyz);
        c*=mix(.80,.52,damp); c=mix(c,c*.45,gW); diffuseColor.rgb=c; roughnessFactor=mix(mix(.80,.70,mid),.50,damp); roughnessFactor=mix(roughnessFactor,.85,w.b*.7); roughnessFactor=mix(roughnessFactor,.20,gW); }`)
      .replace('#include <opaque_fragment>', `
      { float ca=clamp(dot(normalize(vViewPosition),normal),0.,1.),F=.05+.95*pow(1.-ca,4.);
      #ifdef MIRROR
        vec2 rp=(vec2(tn(vP.xz*8.+time*1.6),tn(vP.zx*8.-time*1.4))-.5)*.010; vec3 q=min(texture2D(tM,vM.xy/vM.w+rp).rgb,vec3(5.)); outgoingLight=mix(outgoingLight,q,gW*min(1.,F*1.35)*smoothstep(.5,.15,abs(dot(mP.xyz,vP)+mP.w)));
      #else
        outgoingLight+=vec3(.020,.024,.034)*gW*F;
      #endif
      }
      #include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => 'touge-road' + !!shiny; const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.frustumCulled = false; scene.add(o); return o;
}

// ---------- many of one thing: which of them are drawn, and whether the full model or a flat picture of it, is chosen a few times a second around the camera
const herds = []; let at = V(1e9, 0, 0), dir = V(0, 0, 0), wait = 0;
export class Herd {
  // full, flat: [geometry, material]; near: metres up to which the full model is drawn; far: up to which anything is
  constructor(scene, full, flat, near, far, shadow) { this.L = []; this.near = near; this.far = far; this.parts = [[full, near], [flat, far]].filter(q => q[0]).map(([[g, m]]) => ({ g, m })); this.scene = scene; this.shadow = shadow; herds.push(this); }
  add(x, y, z, turn, size, tall = size, tilt = 0, back = false) { this.L.push(x, y, z, back ? 1 : 0, ...new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, turn, tilt * .7)), V(size, tall, size)).elements); }
  close(most) { this.L = new Float32Array(this.L); const n = Math.min(most, this.L.length / 20); for (const [i, p] of this.parts.entries()) { const k = i || this.parts.length === 1 ? n : Math.min(n, 700); p.o = new THREE.InstancedMesh(p.g, p.m, Math.max(1, k)); p.o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); p.o.frustumCulled = false; p.o.count = 0; p.max = k; p.o.castShadow = this.shadow && !i; p.o.receiveShadow = !i; if (p.m.userData.depth) p.o.customDepthMaterial = p.m.userData.depth; this.scene.add(p.o); } }
  pick(c, d) {
    const L = this.L, [a, b] = this.parts, A = a.o.instanceMatrix.array, B = b?.o.instanceMatrix.array, n2 = this.near ** 2, f2 = this.far ** 2; let i1 = 0, i2 = 0;
    for (let i = 0; i < L.length; i += 20) { const x = L[i] - c.x, z = L[i + 2] - c.z, q = x * x + z * z; if (q > (b ? f2 : n2) || q > 500 && x * d.x + z * d.z < Math.sqrt(q) * .12) continue; if (q < n2 && !L[i + 3] && i1 < a.max) { A.set(L.subarray(i + 4, i + 20), i1++ * 16); } else if (b && i2 < b.max) B.set(L.subarray(i + 4, i + 20), i2++ * 16); }
    for (const [p, n] of [[a, i1], [b, i2]]) if (p) { p.o.count = n; p.o.visible = n > 0; const q = p.o.instanceMatrix; q.clearUpdateRanges(); q.addUpdateRange(0, n * 16); q.needsUpdate = true; }
  }
}
export function herd(dt, cam, now) { const d = cam.getWorldDirection(V()); d.y = 0; d.normalize(); if (!now && (wait -= dt) > 0 && d.dot(dir) > .97 && cam.position.distanceTo(at) < 6) return; wait = .3; at.copy(cam.position); dir.copy(d); for (const h of herds) h.pick(at, dir); }

// ---------- the forest: black pines, each kind once as a model and once as a picture on two crossed planes for the distance
function flatten(r, kinds) {
  const px = 512, rt = new THREE.WebGLRenderTarget(px * 3, px * 2, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); rt.texture.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Scene(), m = new THREE.MeshBasicMaterial({ map: foliage().map, vertexColors: true, side: 2, alphaTest: .45, fog: false }), o = new THREE.Mesh(plantGeo(kinds[0]), m), out = []; s.add(o);
  const old = r.getClearColor(new THREE.Color()), a = r.getClearAlpha(); r.setRenderTarget(rt); r.setClearColor(0x10160c, 0); r.clear(); rt.scissorTest = true;
  kinds.forEach((k, i) => { const g = o.geometry = plantGeo(k); g.computeBoundingBox(); const b = g.boundingBox, w = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z), h = b.max.y, c = new THREE.OrthographicCamera(-w, w, h, 0, 0, 60); c.position.set(0, 0, 30); rt.viewport.set(i * px, 0, px, px * 2); rt.scissor.set(i * px, 0, px, px * 2); r.setRenderTarget(rt); r.render(s, c);
    const P = [], N = [], U = [], I = []; for (const t of [0, 1]) { const x = t ? 0 : 1, z = t ? 1 : 0, q = P.length / 3; for (const [e, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(x * e * w, y * h, z * e * w); N.push(x * e * .5, .75, z * e * .5); U.push((i + .5 + e * .5) / 3, y); } I.push(q, q + 1, q + 2, q, q + 2, q + 3); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); q.setIndex(I); out.push(q); });
  r.setRenderTarget(null); r.setClearColor(old, a); m.dispose(); return [out, rt.texture];
}
const leaf = (color, tag) => { const f = foliage(), m = new THREE.MeshLambertMaterial({ map: f.map, vertexColors: true, side: 2, alphaTest: .5, alphaToCoverage: true, color }); m.defines = { LEAF: '' }; m.onBeforeCompile = f.onBeforeCompile; m.customProgramCacheKey = () => 'touge-leaf'; m.userData.depth = f.userData.depth; return m; };
export function* forest(scene, r, phone, wreck) {
  const kinds = ['bp1', 'bp2', 'bp3'], [G, map] = flatten(r, kinds), flat = new THREE.MeshLambertMaterial({ map, alphaTest: .42, side: 2 }), full = leaf(0xffffff), H = kinds.map((k, i) => new Herd(scene, [plantGeo(k), full], [G[i], flat], phone ? 26 : 62, phone ? 130 : 240, !phone)); yield 0;
  const step = phone ? 6.2 : 4.6, x1 = W.x0 + (W.nx - 1) * 8, z1 = W.z0 + (W.nz - 1) * 8;
  for (let x = W.x0 + 90; x < x1 - 90; x += step) { yield (x - W.x0) / (x1 - W.x0); for (let z = W.z0 + 90; z < z1 - 90; z += step) { const X = x + R(-.5, .5) * step, Z = z + R(-.5, .5) * step, q = near(X, Z, 110); if (!q) continue; const a = Math.abs(q.d), v = inVillage(q.s, 8); if (a < HW + 3.4 || v && a < 24 || R() < .16 + .42 * noise(X * .05, Z * .05) + (a > 45 ? .2 : 0)) continue; const s = R(.72, 1.28), h = H[Math.floor(R(0, 2.999))]; if (!clear(X, Z, wreck)) h.add(X, land(X, Z, near(X, Z, 90)) - .25, Z, R(0, 6.28), s, s * R(.9, 1.15), R(-.04, .04), a > 26); } }
  if (wreck) H[1].add(wreck.tree[0], land(...wreck.tree) - .25, wreck.tree[1], 1, 1.12); for (const h of H) h.close(phone ? 1500 : 4500); yield 1;
}
const clear = (x, z, wreck) => wreck?.round.some(([a, b, r]) => Math.hypot(a - x, b - z) < r);
// what grows and lies beside the road
export function* verge(scene, phone, wreck) {
  const k = phone ? .4 : 1, low = leaf(0xb3a87c), P = [['grass', 5.5, .5, 1.3, .1, 34], ['stalk', 1.8, .5, 1.1, .5, 44], ['scrub', .9, .5, 1.2, 1.5, 60], ['shrub', .24, .4, .9, 2.6, 70]].map(([g, n, lo, hi, from, far]) => [new Herd(scene, [plantGeo(g), low], null, far * (phone ? .7 : 1), 0, false), n * k, lo, hi, from]);
  const stone = new THREE.IcosahedronGeometry(1, 4), p = stone.attributes.position, uv = stone.attributes.uv; for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i), q = .7 + .55 * noise(v.x * 1.9 + 9, v.z * 1.9 + v.y * 2.6 + 5); uv.setXY(i, v.x * .4 + v.z * .23, v.y * .4 + v.z * .2); p.setXYZ(i, v.x * q, v.y * q * .75, v.z * q); } stone.computeVertexNormals(); const rocks = new Herd(scene, [stone, surface('rock', 0xffffff, .85)], null, phone ? 45 : 90, 0, !phone);
  for (let s = 2; s < road.len - 2; s++) { if (s % 60 === 0) yield s / road.len; if (inVillage(s, 3)) continue; for (const side of [-1, 1]) {
    for (const [h, n, lo, hi, from] of P) for (let c = n + R(); c >= 1; c--) { const q = pt(s + R(), side * (HW + from + R() ** 1.8 * 10)); if (noise(q.x * .5, q.z * .5) < .38) continue; const w = near(q.x, q.z); if (Math.abs(w.d) < HW + from || clear(q.x, q.z, wreck)) continue; const z = R(lo, hi); h.add(q.x, land(q.x, q.z) - .04, q.z, R(0, 6.28), z); }
    if (R() < .55 * k) { const big = R() ** 7, q = pt(s + R(), side * (HW + .15 + R() ** 1.7 * 7 + big * 2)), w = near(q.x, q.z), z = .05 + R() ** 3 * .16 + big * .75; if (Math.abs(w.d) > HW + z * .8 + .05 && !clear(q.x, q.z, wreck)) rocks.add(q.x, land(q.x, q.z) + z * .2, q.z, R(0, 6.28), z, z * R(.7, 1), R(-.5, .5)); } } }
  for (const [h] of P) h.close(phone ? 700 : 2600); rocks.close(500);
}

// ---------- rails, parapets and signs
const sign = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d', { willReadFrequently: true })); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const plate = (map, k = .1) => new THREE.MeshStandardMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: k, roughness: .55 });
export function edges(scene, B, wreck) {                                          // B: the bag of boxes from tougetown.js, for the low stone walls
  const P = [], U = [], I = [], prof = [[0, .40], [.055, .45], [.055, .53], [0, .585], [.055, .64], [.055, .72], [0, .77]], posts = [], eyes = [], falls = (s, k) => { const a = pt(s, k * 13); return hill(a.x, a.z) < a.y - 1.1; };
  for (const k of [1, -1]) { let last = -1; for (let s = 1; s < road.len - 1; s += .5) {
    const own = near(pt(s, k * (HW + 1)).x, pt(s, k * (HW + 1)).z); if (inVillage(s, 1) || !falls(s, k) || Math.abs(own.d) < HW + .6) { last = -1; continue; }
    if (inVillage(s, 55) || Math.abs(bend(s, 6)) > .045 && noise(Math.floor(s / 160) + 3, 5) > .5) { last = -1; const q = pt(s + .25, k * (HW + 1.24)); B.put('wall', .42, 1.5, .56, q.x, q.y - .10, q.z, q.th, Math.atan(q.slope), 0xffffff, s); B.put('plaster', .54, .53, .11, q.x, q.y + .45, q.z, q.th, Math.atan(q.slope), 0xa8a294, s); continue; }
    const q = pt(s, k * (HW + 1)), o = P.length / 3; prof.forEach(([a, y], j) => { P.push(q.x + q.tz * k * a, q.y + y, q.z - q.tx * k * a); U.push(s / 3, j / 6 * .16); }); if (last >= 0) for (let j = 0; j < 6; j++) k > 0 ? I.push(last + j, o + j, last + j + 1, last + j + 1, o + j, o + j + 1) : I.push(last + j, last + j + 1, o + j, last + j + 1, o + j + 1, o + j); last = o; if (s % 4 === 1) posts.push([q, k]); if (s % 8 === 1) eyes.push([q, k]);
  } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const steel = surface('plaster', 0xd6dade, .46, { metalness: .5, side: 2 }), rail = new THREE.Mesh(g, steel); rail.castShadow = rail.receiveShadow = true; scene.add(rail);
  const E = new THREE.Matrix4(), many = (g, m, L, f) => { const o = new THREE.InstancedMesh(g, m, L.length); L.forEach((q, i) => o.setMatrixAt(i, f(...q))); o.frustumCulled = false; scene.add(o); return o; };
  many(new THREE.BoxGeometry(.1, 1.2, .13), surface('plaster', 0x8d9194, .6, { metalness: .4 }), posts, (q, k) => E.clone().makeRotationY(q.th).setPosition(q.x - q.tz * k * .08, q.y + .18, q.z + q.tx * k * .08)); many(new THREE.BoxGeometry(.05, .11, .035), new THREE.MeshStandardMaterial({ color: 0x100500, emissive: 0xff5a10, emissiveIntensity: .9 }), eyes, (q, k) => E.clone().makeRotationY(q.th).setPosition(q.x + q.tz * k * .07, q.y + .84, q.z - q.tx * k * .07));
  // red and white arrows around the outside of the hairpins, and the round mirror in the middle
  const arrow = flip => sign(128, 128, x => { x.fillStyle = '#e6e4dc'; x.fillRect(0, 0, 128, 128); if (flip) { x.translate(128, 0); x.scale(-1, 1); } x.fillStyle = '#b3141b'; x.beginPath(); for (const [a, b] of [[22, 8], [62, 8], [110, 64], [62, 120], [22, 120], [70, 64]]) x.lineTo(a, b); x.fill(); }), arrows = [plate(arrow(false)), plate(arrow(true))], pole = surface('plaster', 0x9a9da0, .5, { metalness: .4 }), orange = new THREE.MeshStandardMaterial({ color: 0xd9520c, emissive: 0xd9520c, emissiveIntensity: .05, roughness: .5 }), glass = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: .06 });
  const panel = (s, d, w, h, y, m, look = 14) => { const q = pt(s, d), c = pt(s - look, 0), o = new THREE.Mesh(new THREE.BoxGeometry(w, h, .03), [pole, pole, pole, pole, m, pole]), g0 = land(q.x, q.z); o.position.set(q.x, Math.max(q.y, g0) + y, q.z); o.lookAt(c.x, o.position.y, c.z); for (const k of w > 1.2 ? [-.36, .36] : [0]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, y + h / 2 + .6, 8), pole); p.position.set(k * w, -(y + .6 - h / 2) / 2, -.04); o.add(p); } o.traverse(e => { e.castShadow = true; }); scene.add(o); return o; };
  const red = sign(256, 256, x => { x.fillStyle = '#e9e7df'; x.fillRect(0, 0, 256, 256); });
  for (const h of road.hair) { const right = bend(h - 4, 8) > 0, k = right ? -1 : 1; for (let j = -3; j <= 3; j++) { const e = pt(h + j * 4.2, k * (HW + 1.95)); if (!clear(e.x, e.z, wreck)) panel(h + j * 4.2, k * (HW + 1.95), .78, .78, 1.35, arrows[right ? 0 : 1], 9); }
    const q = pt(h, k * (HW + 2.2)), c = pt(h - 8), p = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 3.4, 10), orange), ring = new THREE.Mesh(new THREE.TorusGeometry(.42, .05, 8, 28), orange), eye = new THREE.Mesh(new THREE.SphereGeometry(.7, 24, 10, 0, 6.3, 0, .62).rotateX(Math.PI / 2).translate(0, 0, -.55), glass); p.position.set(q.x, q.y + 1.5, q.z); for (const e of [ring, eye]) { e.position.set(q.x, q.y + 3, q.z); e.lookAt(c.x, q.y + 1.4, c.z); } if (!clear(q.x, q.z, wreck)) scene.add(p, ring, eye);
    // the warning before it
    const w = sign(256, 256, x => { x.fillStyle = '#d9b71a'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#111'; x.lineWidth = 12; x.strokeRect(14, 14, 228, 228); if (!right) { x.translate(256, 0); x.scale(-1, 1); } x.lineWidth = 26; x.lineCap = 'butt'; x.beginPath(); x.moveTo(92, 214); x.lineTo(92, 108); x.arc(130, 108, 38, Math.PI, 0); x.lineTo(168, 140); x.stroke(); x.fillStyle = '#111'; x.beginPath(); x.moveTo(132, 138); x.lineTo(204, 138); x.lineTo(168, 196); x.fill(); }); const o = panel(h - 62, -(HW + 1.7), .8, .8, 1.75, plate(w)); o.rotateZ(0); }
  const name = (a, b, bg, fg) => sign(1024, 320, x => { x.fillStyle = bg; x.fillRect(0, 0, 1024, 320); x.strokeStyle = fg; x.lineWidth = 10; x.strokeRect(16, 16, 992, 288); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 118px Saira, Arial, sans-serif'; x.fillText(a, 512, 106); x.font = '600 96px Saira, Arial, sans-serif'; x.fillText(b, 512, 222); });
  const G = '#123f7c', Wt = '#f2f2ee'; panel(road.village[0] - 16, -(HW + 2.1), 2.5, .78, 1.75, plate(name('ΠΛΑΤΡΕΣ', 'PLATRES', G, Wt), .13)); panel(road.start + 26, -(HW + 2.1), 2.5, .78, 1.75, plate(name('ΠΛΑΤΡΕΣ  1 km', 'PLATRES', G, Wt), .13)); panel(road.start + 60, HW + 2.1, 2.5, .78, 1.75, plate(name('ΑΣΤΕΡΟΣΚΟΠΕΙΟ', 'OBSERVATORY', '#5c3312', Wt), .13), -14);
  // start and finish, painted across the road
  const line = (s, two) => { const t = sign(512, 64, x => { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { x.fillStyle = two && (i + j) % 2 ? '#0d0d0e' : '#d8d6cf'; x.fillRect(i * 32, j * 32, 32, 32); } x.fillStyle = '#3b3b3d'; for (let i = 0; i < 1500; i++) { const r = Math.random(); x.globalAlpha = .08 + r * r * .5; x.fillRect(Math.random() * 512, Math.random() * 64, .6 + r * 1.2, .8 + Math.random() * 2.4); } }), g = new THREE.PlaneGeometry(HW * 2 - .9, two ? .9 : .45, 40, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const d = p.getX(i), a = s + p.getY(i), q = pt(a, d); p.setXYZ(i, q.x, q.y + bumps(a, d) + .012, q.z); } g.computeVertexNormals(); const o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, roughness: .7, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); o.receiveShadow = true; scene.add(o); }; line(road.start, false); line(road.finish, true);
}
