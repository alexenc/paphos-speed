// The fog under the pines of the touge road: a thin layer that lies on the ground of the forest and leaves the road clear. Many wide, soft sheets stand among the trunks and always face the camera; each one asks how much light reaches every one of its points,
// so together they show the beams of the headlights, the red of the flares and the lanterns as light in the air. They are drawn with the smoke (air in smoke.js) and fade against whatever they touch.
import * as THREE from 'three';
import * as smoke from './smoke.js';
import { LAMP, LIT } from './tougerain.js';
import { HW, near, land, noise, inVillage, road, W } from './tougeroad.js';
const CELL = 24, GRID = new Map(), S = []; let mesh = null, most = 0, wait = 0, far = 80; const last = new THREE.Vector3(1e9, 0, 0), look = new THREE.Vector3(), U = { time: { value: 0 }, amb: { value: new THREE.Color(.027, .035, .049) }, reach: { value: 80 } };
export function* fog(scene, phone) {
  most = phone ? 26 : 96; far = U.reach.value = phone ? 55 : 84; const step = phone ? 9 : 6.4, x1 = W.x0 + (W.nx - 1) * 8 - 40, z1 = W.z0 + (W.nz - 1) * 8 - 40; let n = 0;
  for (let x = W.x0 + 40; x < x1; x += step) { yield (x - W.x0) / (x1 - W.x0); for (let z = W.z0 + 40; z < z1; z += step) {
    const a = noise(x * 1.7, z * 1.7), b = noise(x * 2.3 + 40, z * 2.3), X = x + (a - .5) * step, Z = z + (b - .5) * step, q = near(X, Z, 60); if (!q) continue; const d = Math.abs(q.d), thick = noise(X * .035 + 7, Z * .035); if (d < HW + 4.5 || d > 52 || inVillage(q.s, 22) || thick < .28) continue;
    const r = 3.8 + 3.4 * b, k = (Math.floor(X / CELL)) * 4096 + Math.floor(Z / CELL), o = [X, land(X, Z), Z, Math.min(r, d - HW - .5), .35 + .65 * Math.min(1, (thick - .28) * 3.2), a]; let c = GRID.get(k); if (!c) GRID.set(k, c = []); c.push(o); n++; } }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0; for (const k of ['p', 'e']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
  mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...smoke.shared(), ...LAMP, ...U }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'attribute vec4 p,e;varying vec2 u;varying vec4 k;varying vec3 w;void main(){u=position.xy;vec3 R=vec3(viewMatrix[0][0],0.,viewMatrix[2][0]);R=normalize(R+vec3(1e-5));w=vec3(p.x,p.y+p.w*.22,p.z)+R*u.x*p.w*1.25+vec3(0.,1.,0.)*u.y*p.w*.40;vec4 v=viewMatrix*vec4(w,1.);k=vec4(e.x,e.y,p.y,-v.z);gl_Position=projectionMatrix*v;}',
    fragmentShader: `uniform highp sampler3D bil;uniform sampler2D dep;uniform vec4 view;uniform float deep,time,reach;uniform vec3 amb;varying vec2 u;varying vec4 k;varying vec3 w;${LIT}
      void main(){ float r=1.-dot(u,u); if(r<=0.)discard; vec3 q=w+vec3(time*.42,k.y*9.,time*.27); float n=texture(bil,q/7.5).g*.62+texture(bil,q.zyx/3.1+vec3(0.,time*.02,0.)).g*.38;
      float a=r*r*smoothstep(.22,.80,n+.22*r)*k.x*.74; a*=smoothstep(-.3,.7,w.y-k.z)*exp(-max(0.,w.y-k.z-.5)*.75)*smoothstep(2.,8.,k.w)*smoothstep(reach,reach*.7,k.w);
      if(deep>.5){ float z=texture2D(dep,gl_FragCoord.xy*view.xy).x; a*=smoothstep(0.,1.6,view.z*view.w/(view.w-z*(view.w-view.z))-k.w); } if(a<.003)discard;
      vec3 c=amb*(.75+.5*n)+min(lit(w),vec3(1.6))*.27; gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor=vec4(gl_FragColor.rgb*a,a); }` })); mesh.frustumCulled = false; mesh.renderOrder = 8; scene.add(mesh); smoke.air.also.push(mesh); yield 1; return n;
}
// the nearest sheets in view, the furthest first. Chosen a few times a second: at the edge of the reach they have faded out, so none appears at once
export function drift(dt, time, cam) {
  if (!mesh) return; U.time.value = time; const c = cam.position; cam.getWorldDirection(look); if ((wait -= dt) > 0 && c.distanceTo(last) < 1.5) return; wait = .12; last.copy(c); S.length = 0; const R = Math.ceil(far / CELL), X = Math.floor(c.x / CELL), Z = Math.floor(c.z / CELL), l = Math.hypot(look.x, look.z) || 1;
  for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) for (const o of GRID.get((X + i) * 4096 + Z + j) || []) { const x = o[0] - c.x, z = o[2] - c.z, d = Math.hypot(x, z); if (d < far && (x * look.x + z * look.z) / l > d * .35 - 7) S.push([d, o]); }
  S.sort((a, b) => a[0] - b[0]); const n = Math.min(most, S.length), A = mesh.geometry.attributes; const edge = S.length > most ? S[most - 1][0] : 1e9; for (let i = 0; i < n; i++) { const [d, o] = S[n - 1 - i]; A.p.array.set([o[0], o[1], o[2], o[3]], i * 4); A.e.array.set([o[4] * Math.min(1, Math.max(0, (edge - d) / 6)), o[5], 0, 0], i * 4); }
  for (const k of ['p', 'e']) { A[k].clearUpdateRanges(); A[k].addUpdateRange(0, n * 4); A[k].needsUpdate = true; } mesh.geometry.instanceCount = n; mesh.visible = n > 0;
}
