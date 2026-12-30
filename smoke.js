// Smoke and dust: many soft puffs that read as one cloud.
// A puff has no shape of its own, so none can be picked out. The billows come from a block of noise that stands still in the world: where two puffs overlap
// they show the same billow, and there is no edge between them.
// post.js draws it after the scene, in a picture of its own (air), at half size on phones. There it can fade against whatever it touches, and corner shadows don't show
// through it. In mirrors, and on phones with the light settings, it is part of the scene and fades against the ground only.
import * as THREE from 'three';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
const N = 48, V = new THREE.Vector3(), GREY = new THREE.Color(), OLD = new THREE.Color(), S2 = new THREE.Vector2();
const pool = [], order = []; let mesh, geo, U, A, rt, next = 0, drawn = 0, clock = 0, part = 1, sunL, skyL;

// The block: soft balls of three sizes lying on each other, the same on every side so that it repeats. Red: how the light from above falls on it, green: how thick it is
function billows() {
  const n3 = N ** 3, h = new Float32Array(n3), d = new Uint8Array(n3 * 2), w = v => (v % N + N) % N; let seed = 11; const q = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (const [c, amp] of [[3, 1], [5, .42], [9, .2]]) {
    const s = new Float32Array(n3).fill(1), m = N / c;
    for (let i = 0; i < c ** 3; i++) {
      const X = (i % c + .5 + (q() - .5) * .8) * m, Y = ((i / c | 0) % c + .5 + (q() - .5) * .8) * m, Z = ((i / c / c | 0) + .5 + (q() - .5) * .8) * m, R = (.72 + .36 * q()) * m, tall = (.7 + .3 * q()) / .3;
      for (let z = Math.ceil(Z - R); z <= Z + R; z++) for (let y = Math.ceil(Y - R); y <= Y + R; y++) for (let x = Math.ceil(X - R); x <= X + R; x++) {
        const k = 1 - ((x - X) ** 2 + (y - Y) ** 2 + (z - Z) ** 2) / (R * R); if (k > 0) s[w(x) + N * (w(y) + N * w(z))] += Math.exp(k * tall) - 1;
      }
    }
    for (let i = 0; i < n3; i++) h[i] += amp * .3 * Math.log(s[i]) / 1.62;
  }
  let mean = 0; for (const v of h) mean += v / n3;
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const at = o => h[x + N * (w(y + o) + N * z)], i = x + N * (y + N * z), a = at(0);
    d[i * 2] = 255 * clamp(.52 + .5 * Math.tanh(2.3 * (a - at(3) + .5 * (a - at(7)))), 0, 1); d[i * 2 + 1] = 255 * (.5 + .5 * Math.tanh((a - mean) * 6.5));
  }
  const t = new THREE.Data3DTexture(d, N, N, N); t.format = THREE.RGFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}

// sun and sky: the lights of the scene, so that the smoke is lit like everything else, by day, at sunset and at night
export function init(scene, sun, sky, phone) {
  sunL = sun; skyL = sky; part = phone ? .5 : 1; const n = phone ? 130 : 420;
  U = { bil: { value: billows() }, dep: { value: null }, view: { value: new THREE.Vector4(1, 1, .1, 1000) }, deep: { value: 0 }, pic: { value: null }, sc: { value: new THREE.Color() }, ac: { value: new THREE.Color() }, time: { value: 0 } };
  geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.instanceCount = 0;
  // p: place and radius, c: colour and how much it hides, e: age 0 to 1, its own number 0 to 1, height of the ground under it
  A = {}; for (const k of ['p', 'c', 'e']) { const a = A[k] = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, a); }
  mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 p,c,e;varying vec2 u;varying vec4 k;varying vec3 w,f;
      void main(){u=position.xy;k=c;float t=e.y*6.2832;vec2 q=mat2(cos(t),sin(t),-sin(t),cos(t))*(u*vec2(.82+.36*fract(e.y*7.13),1.))*p.w;
      vec4 v=viewMatrix*vec4(p.xyz,1.);v.xy+=q;w=p.xyz+vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*q.x+vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*q.y;f=vec3(e.x,e.z,-v.z);gl_Position=projectionMatrix*v;}`,
    fragmentShader: `uniform highp sampler3D bil;uniform sampler2D dep;uniform vec4 view;uniform float deep,time;uniform vec3 sc,ac;varying vec2 u;varying vec4 k;varying vec3 w,f;
      void main(){float r=1.-dot(u,u);if(r<=0.)discard;
      vec2 b=texture(bil,(w-vec3(0.,time*.25,0.))/2.6).rg;
      // the thinnest goes first as it breaks up
      float eat=.22*f.x,a=clamp((r*r*b.g*2.5-eat)/(1.-eat),0.,1.)*k.a*.62;
      a*=smoothstep(-.05,.4,w.y-f.y)*smoothstep(1.2,3.6,f.z);
      if(deep>.5){float z=texture2D(dep,gl_FragCoord.xy*view.xy).x;a*=smoothstep(0.,.45,view.z*view.w/(view.w-z*(view.w-view.z))-f.z);}
      if(a<.003)discard;
      float l=clamp(.5+(b.r-.5)*3.6,0.,1.);
      gl_FragColor=vec4(k.rgb*(ac*mix(vec3(.28,.29,.35),vec3(.8),l)+sc*mix(.02,.5,l)),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor=vec4(gl_FragColor.rgb*a,a);}`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 9; mesh.visible = false; scene.add(mesh);
  for (let i = 0; i < n; i++) { pool.push({ l: 0 }); order.push(i); }
}

// one puff. o: a how much it hides, life in seconds, s its radius at first, grow metres more by its end, r g b its colour, ground the height it stands on
export function puff(x, y, z, vx, vz, o) {
  Object.assign(pool[next++ % pool.length], { l: 1, life: 1.9, x, y, z, vx: vx + rnd(-.9, .9), vy: rnd(.3, .9), vz: vz + rnd(-.9, .9), s: .35, grow: 1.5, a: .5, r: .9, g: .9, b: .9, own: Math.random(), ground: y }, o);
}

export function update(dt, cam) {
  if (!mesh) return; clock += dt; U.time.value = clock; const c = cam.position, slow = Math.exp(-dt * 1.5), lift = Math.exp(-dt * .6);
  for (const p of pool) {
    p.far = -1; if (p.l <= 0) continue; p.l -= dt / p.life; if (p.l <= 0) continue;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= slow; p.vz *= slow; p.vy *= lift; p.far = (p.x - c.x) ** 2 + (p.y - c.y) ** 2 + (p.z - c.z) ** 2;
  }
  order.sort((a, b) => pool[b].far - pool[a].far); drawn = 0;
  for (const i of order) {
    const p = pool[i]; if (p.l <= 0) break;                                // whoever is gone has far -1 and comes last
    const j = drawn++ * 4, t = 1 - p.l, R = p.s + p.grow * (1 - p.l ** 2.2), on = Math.min(1, t / .08);
    A.p.array.set([p.x, p.y + R * .5, p.z, R], j); A.c.array.set([p.r, p.g, p.b, p.a * on * on * (3 - 2 * on) * p.l ** 1.5], j); A.e.array.set([t, p.own, p.ground, 0], j);
  }
  U.sc.value.copy(sunL.color).multiplyScalar(sunL.intensity / Math.PI * clamp(V.copy(sunL.position).sub(sunL.target.position).normalize().y * 1.6, .35, 1)); U.ac.value.copy(skyL.color).multiplyScalar(skyL.intensity / Math.PI);
  for (const q of [U.sc.value, U.ac.value]) { const l = q.r * .21 + q.g * .72 + q.b * .07; q.lerp(GREY.setRGB(l, l, l), .6); }   // the light keeps some of its colour: warm at sunset, but still smoke
  light.copy(U.sc.value).multiplyScalar(.55).add(U.ac.value); geo.instanceCount = drawn; mesh.visible = drawn > 0; if (!drawn) return;
  for (const k in A) { A[k].clearUpdateRanges(); A[k].addUpdateRange(0, drawn * 4); A[k].needsUpdate = true; }
}
export const stats = () => ({ puffs: pool.filter(p => p.l > 0).length, drawn });

// how bright something small in the air is now, and what a material needs to be drawn in the same picture as the smoke: stones off the road (drift.js) stay sharp there, the blur of the road would wipe them out
export const light = new THREE.Color(), shared = () => ({ dep: U.dep, view: U.view, deep: U.deep, pic: U.pic, bil: U.bil });
// For post.js: hide() keeps it out of the scene's own picture, draw() returns its picture (colour already times alpha), or null when there is no smoke
export const air = {
  also: [], hide(on) { if (mesh) mesh.visible = !on && drawn > 0; for (const m of air.also) m.visible = !on && m.geometry.instanceCount > 0; },
  draw(r, cam, main) {
    const list = air.also.filter(m => m.visible); if (drawn) list.unshift(mesh); if (!list.length) return null; const x = Math.ceil(main.width * part), y = Math.ceil(main.height * part);
    if (!rt) rt = new THREE.WebGLRenderTarget(x, y, { type: THREE.HalfFloatType, depthBuffer: false }); else if (rt.width !== x || rt.height !== y) rt.setSize(x, y);
    U.dep.value = main.depthTexture; U.pic.value = main.texture; U.view.value.set(1 / x, 1 / y, cam.near, cam.far); U.deep.value = 1; r.getClearColor(OLD); const was = r.getClearAlpha();
    r.setClearColor(0, 0); r.setRenderTarget(rt); r.clear(); const auto = r.autoClear; r.autoClear = false; for (const m of list) r.render(m, cam); r.autoClear = auto; r.setClearColor(OLD, was); U.dep.value = U.pic.value = null; U.deep.value = 0; return rt.texture;
  },
};
