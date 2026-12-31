// Rain on the windscreen of the touge car, and the wipers that clear it. The drops are small lenses: each shows the picture behind the glass upside down (post.js hands it over with the smoke).
// Nothing is kept for a drop: every spot of the glass works out when a blade last passed over it, and shows only the drops that fell since.
import * as THREE from 'three';
import * as smoke from './smoke.js';
import { LAMP, LIT } from './tougerain.js';
// the glass is measured in metres: u to the right, v up along the slope. The car is right-hand drive, so both arms are fixed right of their fields and rest pointing left
let ARMS = [[.60, -.035, .81], [.02, -.035, .75]]; const SWING = [.045, 1.62], N = 14;
let U = null, blades = null, on = null, others = null, ph = 0;
export function glass(model, phone, arms) {
  if (arms) ARMS = arms;
  // the windscreen is part of the mesh with all the windows: the faces that look forward
  model.group.updateMatrixWorld(true); const inv = model.body.matrixWorld.clone().invert(), A = new THREE.Vector3(), Nn = new THREE.Vector3(), M = new THREE.Matrix4(), T = [], SP = [], SQ = [];
  model.group.traverse(o => { const m = o.material; if (!o.isMesh || Array.isArray(m) || !m.transparent || m.opacity > .6 || m.opacity < .3) return; const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, ix = g.index; M.multiplyMatrices(inv, o.matrixWorld); for (let i = 0, c = ix ? ix.count : p.count; i < c; i += 3) { const t = [0, 1, 2].map(j => { const a = ix ? ix.getX(i + j) : i + j; return [A.fromBufferAttribute(p, a).applyMatrix4(M).clone(), Nn.fromBufferAttribute(n, a).transformDirection(M).clone()]; }); { const w = t[0][1].clone().add(t[1][1]).add(t[2][1]).normalize(), c = t.map(e => e[0]), back = w.z > .15 && c[0].z > .3; if (Math.abs(w.x) > .62 || back) for (const [e, m] of t) { SP.push(e.x + m.x * .004, e.y + m.y * .004, e.z + m.z * .004); SQ.push(...(back ? [e.x + 20, e.y * 1.6] : [e.z + (w.x > 0 ? 5 : 10), e.y])); } } if (t.every(([a, b]) => Math.abs(b.z) > .3 && a.z < .1 && Math.abs(b.x) < .75)) T.push(t.map(q => q[0])); } });
  if (!T.length) return null; const box = new THREE.Box3(); for (const t of T) for (const a of t) box.expandByPoint(a); const pick = (y, k) => { const L = T.flat().filter(a => Math.abs(a.x) < .25), R = L.filter(a => (a.y - y) * k < .04); if (R.length) return R; const e = k * Math.min(...L.map(a => a.y * k)); return L.filter(a => (a.y - e) * k < .04); }, low = pick(box.min.y, 1), top = pick(box.max.y, -1), mid = L => L.reduce((s, a) => s.add(a), new THREE.Vector3()).divideScalar(L.length), O = mid(low), E = mid(top); O.x = E.x = 0; const up = E.clone().sub(O), H = up.length(); up.normalize(); const out = new THREE.Vector3(0, -up.z, up.y).multiplyScalar(-1); if (out.z > 0) out.negate();
  const uv = a => { const d = a.clone().sub(O); return [d.x, d.dot(up), d.dot(out)]; }, P = [], Q = [], F = T.map(t => t.map(uv)); for (const t of T) for (const a of t) { const q = uv(a); P.push(a.x + out.x * .004, a.y + out.y * .004, a.z + out.z * .004); Q.push(q[0], q[1]); }
  // how far the curved glass stands out from the flat field at u, v
  const bulge = (x, y) => { for (const [a, b, c] of F) { const d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(d) < 1e-9) continue; const s = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / d, t = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / d; if (s >= -.01 && t >= -.01 && s + t <= 1.01) return a[2] + s * (b[2] - a[2]) + t * (c[2] - a[2]); } return null; };
  U = { ...smoke.shared(), ...LAMP, T: { value: 0 }, go: { value: 0 }, inner: { value: .1 }, fall: { value: 0 }, ang: { value: 0 }, way: { value: 1 }, ph: { value: 0 }, per: { value: 1.1 }, fast: { value: 0 }, wet: { value: 1 }, amb: { value: new THREE.Color(.05, .062, .085) } };
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Q, 2)); g.instanceCount = 1;
  const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: 2, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec2 q;varying vec3 w;varying float z;void main(){q=uv;vec4 a=modelMatrix*vec4(position,1.);w=a.xyz;a=viewMatrix*a;z=-a.z;gl_Position=projectionMatrix*a;}',
    fragmentShader: `uniform sampler2D dep,pic;uniform vec4 view;uniform float deep,T,ph,per,fast,wet,ang,way,go,fall,inner;uniform vec3 amb;varying vec2 q;varying vec3 w;varying float z;${LIT}
      float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
      vec2 h2(vec2 p){return vec2(h1(p),h1(p+71.7));}
      // seconds since the blade of this arm went over the spot; 1000 where it never goes. x: seconds, y: metres from its hub
      vec2 since(vec3 arm){ vec2 d=q-arm.xy; float r=length(d),a=atan(d.y,-d.x),k=(a-${SWING[0].toFixed(3)})/${(SWING[1] - SWING[0]).toFixed(3)}; if(r<.12||r>arm.z||k<0.||k>1.)return vec2(1000.,r); float p=acos(1.-2.*k)/6.28318; return vec2(min(fract(ph-p),fract(ph+p))*per,r); }
      // drops of one size: xy where the light comes from, z how solid
      vec3 drops(float c,float rate,float age,float seed){ vec3 o=vec3(0.); vec2 g=q/c; g.x+=.5*mod(floor(g.y),2.); vec2 id=floor(g),f=fract(g)-.5; float a=h1(id+seed),b=rate*(.55+.9*h1(id+seed+9.)),t=T*b+a*7.,n=floor(t),d=fract(t)/b; vec2 r=h2(id+seed+n*3.7); if(d>age||r.x>.66*wet)return o;
        float R=(.15+.20*r.y*r.y)*smoothstep(0.,.05,d)*(1.+.7*exp(-d*22.))*smoothstep(1.,.86,fract(t)); vec2 e=f-(r-.5)*(.92-2.*R); float tall=1.+.55*fast*r.y; e.y/=tall; e+=.05*vec2(sin(e.y*17.+r.x*9.),sin(e.x*15.+r.y*7.))*R*2.; float l=length(e)/R; if(l>1.)return o; return vec3(e/R,smoothstep(1.,.72,l)); }
      // drops that run. p.y is the way they take, far: how far the wind and their weight have carried them. Each column has its own pace, and the path of each winds a little
      vec3 run(vec2 p,float c,float far,float way,float some,float age,float seed){ float col=floor(p.x/c),a=h1(vec2(col,seed)),H=.30,y=p.y-far*(.55+.9*a)+a*7.; vec2 id=vec2(col,floor(y/H)+seed*13.),r=h2(id); if(r.x>some||age<900.&&age<per*1.2*h1(id+5.))return vec3(0.);
        float x=(col+.28+.44*r.y)*c+.0045*sin(p.y*41.+r.y*9.)+.002*sin(p.y*97.+a*5.),f=(fract(y/H)-.5)*H,R=c*(.10+.05*r.y); vec2 e=vec2(p.x-x,f*.62)/R; float l=length(e); if(l<1.)return vec3(e,smoothstep(1.,.7,l)); float t=-f*way,L=.05+.09*fast,w=R*.55*(1.-.6*t/L); if(t>0.&&t<L&&abs(p.x-x)<w)return vec3((p.x-x)/w,0.,.62*smoothstep(L,L*.2,t)*smoothstep(w,w*.5,abs(p.x-x))); return vec3(0.); }
      // where the blade itself is: x metres in front of its edge (below 0 behind it), y 1 on the arm
      vec2 blade(vec3 arm){ vec2 d=q-arm.xy; float r=length(d),a=(atan(d.y,-d.x)-ang)*way; return vec2(r*sin(clamp(a,-1.5,1.5)),step(.10,r)*step(r,arm.z)); }
      void main(){ if(deep>.5){ float s=texture2D(dep,gl_FragCoord.xy*view.xy).x; s=view.z*view.w/(view.w-s*(view.w-view.z))-z; if(s<inner)discard; }
        
        #ifdef SIDE
        // the other windows have no wiper: the small drops stay until a heavier one takes them, and the faster the car, the more of them run
        vec3 d=drops(.034,.10,1000.,1.),e=drops(.017,.14,1000.,40.); if(e.z>d.z)d=e; { vec2 p=vec2(q.x+q.y*.30*fast,q.y); float some=mix(.22,.85,fast); e=run(p,.040,fall,-1.,some,1000.,2.); if(e.z>d.z)d=e; e=run(p+.013,.026,fall*1.2,-1.,some*.8,1000.,5.); if(e.z>d.z)d=e; } float film=0.;
        #else
        vec2 s0=since(vec3(${ARMS[0]})),s1=since(vec3(${ARMS[1]})),s=s0.x<s1.x?s0:s1; float age=s.x; vec3 d=drops(.047,.26,age,1.); vec3 e=drops(.026,.30,age,40.); if(e.z>d.z)d=e; if(inner>0.){ e=drops(.013,.42,age,90.); if(e.z>d.z)d=e; } { float up=fast>.16?1.:-1.,some=mix(.16,.80,fast); e=run(q,.046,go,up,some,age,2.); if(e.z>d.z)d=e; e=run(q+.017,.029,go*1.15,up,some*.7,age,5.); if(e.z>d.z)d=e; }
        // under the rubber the glass is dry, and in front of it runs the water that it pushes along
        for(int i=0;i<2;i++){ vec2 b=blade(i==0?vec3(${ARMS[0]}):vec3(${ARMS[1]})); if(b.y>.5){ if(abs(b.x)<.0075)discard; float w=.004+.009*h1(vec2(floor(length(q-(i==0?vec2(${ARMS[0].slice(0, 2)}):vec2(${ARMS[1].slice(0, 2)})))*70.),floor(T*6.))); if(b.x>0.&&b.x<.0075+w)d=vec3(way*.8*(1.-2.*(b.x-.0075)/w),.3,.9); } }
        // the thin film a blade leaves, in fine arcs, gone in a moment
        float film=exp(-s.x*16.)*(.35+.65*h1(vec2(floor(s.y*260.),floor(T*.9))))*step(s.x,900.);
        #endif
        vec2 n=d.xy*d.z; float a=max(d.z*.94,film*.16); if(a<.01)discard;
        vec3 c; if(deep>.5){ vec2 p=gl_FragCoord.xy*view.xy,o=mix(vec2(film*.012,film*.02),-n*vec2(.20,.26)*(.55+.45*dot(n,n)),step(.01,d.z)); c=min(texture2D(pic,clamp(p+o,.002,.998)).rgb,vec3(6.)); c=c*(1.-.45*smoothstep(.55,1.,length(n)))+amb*.10*d.z; } else { c=amb*.6; a*=.42; }
        c+=(amb*.55+lit(w+vec3(0.,.4,0.))*.05)*d.z*smoothstep(.35,.0,length(d.xy-vec2(-.30,.48))); gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor=vec4(gl_FragColor.rgb*a,a); }` });
  if (SP.length) { const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(SP, 3)); h.setAttribute('uv', new THREE.Float32BufferAttribute(SQ, 2)); h.instanceCount = 1; const k = m.clone(); k.uniforms = U; k.defines = { SIDE: '' }; others = new THREE.Mesh(h, k); others.renderOrder = 10; others.frustumCulled = false; model.body.add(others); smoke.air.also.push(others); }
  on = new THREE.Mesh(g, m); on.renderOrder = 10; on.frustumCulled = false; model.body.add(on); smoke.air.also.push(on);
  // the arms: a thin blade that follows the curve of the glass, and the bent arm that holds it
  const bg = new THREE.BufferGeometry(), n = ARMS.length * 2 * (N + 1) * 4, I = []; bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); for (let r = 0; r < ARMS.length * 2; r++) for (let i = 0; i < N; i++) { const a = (r * (N + 1) + i) * 4, b = a + 4; for (let j = 0; j < 4; j++) { const e = (j + 1) % 4; I.push(a + j, b + j, a + e, a + e, b + j, b + e); } } bg.setIndex(I);
  const bm = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ color: 0x0a0b0c, roughness: .5, side: 2, flatShading: true })); bm.frustumCulled = false; model.body.add(bm); const at = (u, v, h) => { const b = bulge(u, v); return O.clone().addScaledVector(up, v).addScaledVector(out, (b ?? (blades.last || 0)) + h).setX(u); };
  blades = { bm, last: 0, set(angle) { const p = bg.attributes.position; let k = 0; for (const [hx, hy, L] of ARMS) { const c = -Math.cos(angle), s = Math.sin(angle); for (const [r0, r1, w, h0, h1] of [[.10, L, .0065, .003, .016], [-.02, L * .55, .008, .021, .032]]) for (let i = 0; i <= N; i++) { const r = r0 + (r1 - r0) * i / N, u = hx + c * r, v = hy + s * r, b = bulge(u, v); if (b !== null) this.last = b; for (const [e, h] of [[-w, h0], [w, h0], [w * .6, h1], [-w * .6, h1]]) { const q = at(u - s * e, v + c * e, h); p.setXYZ(k++, q.x, q.y, q.z); } } } p.needsUpdate = true; } };
  blades.set(SWING[0]); return others ? [on, others] : [on];
}
// v: speed. Faster wipers at speed, still when the event waits on its start screen
export function wipe(dt, v, near, close, inside) {
  if (!on) return; const per = v > 14 ? .74 : .95; U.T.value = (U.T.value + dt * (.8 + Math.min(1, v / 30))) % 5000; U.fast.value = Math.min(1, v / 26); U.go.value = (U.go.value + dt * (v < 4 ? -.05 : Math.min(1.1, (v - 4) * .045))) % 500; U.fall.value = (U.fall.value - dt * (.03 + Math.min(.62, v * .022))) % 500; if (others) { others.geometry.instanceCount = close ? 1 : 0; others.visible = close; } U.per.value = per; U.inner.value = inside ? .10 : -.012; U.wet.value = inside ? 1 : .5; ph = (ph + dt / per) % 1; U.ph.value = ph; on.geometry.instanceCount = near ? 1 : 0; on.visible = near; blades.bm.visible = near; U.ang.value = SWING[0] + (SWING[1] - SWING[0]) * (.5 - .5 * Math.cos(ph * 6.28318)); U.way.value = ph < .5 ? 1 : -1; if (near) blades.set(U.ang.value);
}
