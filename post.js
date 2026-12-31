// The picture after the 3D: corner shadows worked out from depth (only on light that comes from the sky), motion blur, glow around bright things,
// the film curve and smooth edges.
import * as THREE from 'three';
import { FILM } from './gfx.js';
import { air } from './smoke.js';
import { road } from './feel.js';
import { look } from './filters.js';
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', V2 = () => ({ value: new THREE.Vector2() }), M4 = () => ({ value: new THREE.Matrix4() }), TX = () => ({ value: null });
const ONE = new THREE.Vector3(1, 1, 1); let own = null, page = null;
export const stage = {
  begin(r) { const s = r.getDrawingBufferSize(new THREE.Vector2()); if (!own || own.width !== s.x || own.height !== s.y) { own?.dispose(); own = new THREE.WebGLRenderTarget(s.x, s.y, { samples: 4 }); own.isXRRenderTarget = true; own.texture.colorSpace = THREE.SRGBColorSpace; own.texture.internalFormat = 'RGBA8'; } r.setRenderTarget(own); },     // the flag makes three.js finish the colours here as it does for the page
  end(r) { r.setRenderTarget(null); if (!page) { const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 u;uniform sampler2D c;void main(){gl_FragColor=vec4(texture2D(c,u).rgb,1.);}', uniforms: { c: TX() }, depthTest: false, depthWrite: false, toneMapped: false }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; page = { m, s: new THREE.Scene(), cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) }; page.s.add(q); } page.m.uniforms.c.value = own.texture; r.render(page.s, page.cam); },
};
// see-through things leave the alpha behind them as it is (see gfx.js)
let hold = false;
const holdAlpha = (r, on) => { const gl = r.getContext(); if (!gl.kept) { const F = gl.blendFuncSeparate.bind(gl), B = gl.blendFunc.bind(gl); gl.kept = true; gl.blendFuncSeparate = (a, b, c, d) => hold ? F(a, b, gl.ZERO, gl.ONE) : F(a, b, c, d); gl.blendFunc = (a, b) => hold ? F(a, b, gl.ZERO, gl.ONE) : B(a, b); } hold = on; r.state.setBlending(THREE.MultiplyBlending); r.state.setBlending(THREE.NoBlending); };   // the first call makes three.js forget the blending it has set
export class Post {
  constructor(r) {
    this.r = r; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new THREE.Scene(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad); this.size = new THREE.Vector2(); this.was = { p: new THREE.Vector3(), q: new THREE.Quaternion() }; this.n = 0;
    const S = (f, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
    const D = this.D = { d: TX(), inv: M4(), proj: M4(), px: V2(), nf: V2() }, lin = 'uniform sampler2D d;uniform vec2 nf;float lz(vec2 p){float z=texture2D(d,p).x;return nf.x*nf.y/(nf.y-z*(nf.y-nf.x));}\n';
    this.ao = S(lin + `varying vec2 u;uniform mat4 inv,proj;uniform vec2 px;vec3 vp(vec2 p){float z=texture2D(d,p).x;vec4 q=inv*vec4(p*2.-1.,z*2.-1.,1.);return q.xyz/q.w;}
      void main(){vec3 P=vp(u);float dist=-P.z;if(dist>420.){gl_FragColor=vec4(1.);return;}
      vec3 r=vp(u+vec2(px.x,0.))-P,l=P-vp(u-vec2(px.x,0.)),t=vp(u+vec2(0.,px.y))-P,b=P-vp(u-vec2(0.,px.y));vec3 N=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b)),V=-normalize(P);
      float h=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),oc=0.;
      // horizon search in 3 directions, near and far steps; what the horizon hides is lost sky light
      for(int s=0;s<3;s++){ float a=(float(s)+h)*1.0471976; vec2 dr=vec2(cos(a),sin(a)); for(int g=0;g<2;g++){ dr=-dr; float hz=0.; for(int i=0;i<5;i++){ float k=(float(i)+fract(h*7.+float(s)*.37))/5.; float R=.06+k*k*(2.6+dist*.035); vec2 o=dr*R*proj[1][1]*.5/dist; o.x*=px.x/px.y; if(max(abs(o.x),abs(o.y))>.22)o*=.22/max(abs(o.x),abs(o.y)); vec3 Q=vp(u+o)-P; float L=length(Q); float f=dot(Q,N)/max(L,1e-4)-.05-.0009*dist; hz=max(hz,f*smoothstep(3.4+dist*.05,.4,L)); } oc+=hz*hz*.55+hz*.45; } }
      gl_FragColor=vec4(clamp(1.-oc/6.*1.45,0.,1.),0.,0.,1.);}`, D);
    this.blur = S(lin + `varying vec2 u;uniform sampler2D a;uniform vec2 px,dir;void main(){float z=lz(u),s=0.,w=0.;for(int i=-3;i<=3;i++){vec2 p=u+dir*px*float(i);float k=exp(-float(i*i)*.11)*exp(-abs(lz(p)-z)/(.05+z*.02));s+=texture2D(a,p).x*k;w+=k;}gl_FragColor=vec4(s/w,0.,0.,1.);}`, { ...D, a: TX(), dir: V2() });
    this.down = S(`varying vec2 u;uniform sampler2D c;uniform vec2 t;uniform float first;vec3 s(vec2 o){vec3 q=texture2D(c,u+o*t).rgb;return q;}
      void main(){vec3 a=s(vec2(0.)),b=s(vec2(-1.,-1.)),e=s(vec2(1.,-1.)),f=s(vec2(-1.,1.)),g=s(vec2(1.,1.));if(first>.5){vec3 r=vec3(0.);float w=0.;
      vec3 v[5]=vec3[5](a,b,e,f,g);for(int i=0;i<5;i++){vec3 q=min(v[i],vec3(40.));float m=max(q.r,max(q.g,q.b)),k=1./(1.+m);r+=q*k;w+=k;}r/=w;gl_FragColor=vec4(r,1.);}else gl_FragColor=vec4(a*.36+(b+e+f+g)*.16,1.);}`, { c: TX(), t: V2(), first: { value: 0 } });
    this.up = S(`varying vec2 u;uniform sampler2D c,b;uniform vec2 t;uniform float k;void main(){vec3 s=texture2D(b,u).rgb*4.;s+=(texture2D(b,u+vec2(t.x,0.)).rgb+texture2D(b,u-vec2(t.x,0.)).rgb+texture2D(b,u+vec2(0.,t.y)).rgb+texture2D(b,u-vec2(0.,t.y)).rgb)*2.;s+=texture2D(b,u+t).rgb+texture2D(b,u-t).rgb+texture2D(b,u+vec2(t.x,-t.y)).rgb+texture2D(b,u+vec2(-t.x,t.y)).rgb;gl_FragColor=vec4(mix(texture2D(c,u).rgb,s/16.,k),1.);}`, { c: TX(), b: TX(), t: V2(), k: { value: .6 } });
    this.fin = S(lin + FILM + `varying vec2 u;uniform sampler2D c,a,bl,sm;uniform vec2 full;uniform mat4 inv,back;uniform float ex,night,ao,mb,warm,smk,rk,fl; uniform mat4 rm; uniform vec3 flo,fhi,fli; uniform vec4 fp;
      float hs(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); } float vn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x),mix(hs(i+vec2(0.,1.)),hs(i+vec2(1.,1.)),f.x),f.y); }
      void main(){ float A=texture2D(c,u).a; vec2 G=vec2(0.,step(2.5,A)); G.x=clamp(2.+G.y*2.-A,0.,1.); vec3 m; float z=texture2D(d,u).x;
      vec2 vel=vec2(0.); if(mb>0.&&G.y<.5&&lz(u)>1.6){ vec4 w=back*vec4(u*2.-1.,z*2.-1.,1.); vel=(u-(w.xy/w.w*.5+.5))*mb; float l=length(vel); vel*=min(1.,.05/max(l,1e-5)); }
      if(length(vel/full)>1.2){ float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5; vec3 s=vec3(0.); float w=0.; for(int i=0;i<13;i++){ vec2 p=u+vel*((float(i)+j)/12.-.5); vec4 C=texture2D(c,p); float k=1.-step(2.5,C.a); k=max(k,i==6?1.:0.); s+=min(C.rgb,vec3(12.))*k; w+=k; } m=s/w; } else m=texture2D(c,u).rgb;
      if(z<.99999&&mb<=0.||z<.99999&&length(vel/full)<=1.2){ vec3 e0=texture2D(c,u+vec2(full.x,0.)).rgb,e1=texture2D(c,u-vec2(full.x,0.)).rgb,e2=texture2D(c,u+vec2(0.,full.y)).rgb,e3=texture2D(c,u-vec2(0.,full.y)).rgb; const vec3 L=vec3(.3,.59,.11); float l0=dot(e0,L),l1=dot(e1,L),l2=dot(e2,L),l3=dot(e3,L),lm=dot(m,L),hx=max(l0,l1),hy=max(l2,l3),lo=min(min(l0,l1),min(l2,l3)); if(lm>max(hx,min(hy,hx*3.))*1.7+.06||lm<lo*.45)m=(e0+e1+e2+e3)*.25; }
      // the road at speed: long streaks that lie on the ground and come towards you. Blurred tarmac alone is an even grey, which looks as if it stood still
      if(rk>0.&&G.y<.5&&z<.99999){ vec4 q=inv*vec4(u*2.-1.,z*2.-1.,1.); q/=q.w; float far=-q.z; vec3 g=(rm*q).xyz; float on=rk*exp(-far*.05)*smoothstep(.3+far*.03,.1+far*.02,abs(g.y)); if(on>.01) m*=1.+on*((vn(vec2(g.x*6.,g.z*.11))-.5)*.54+(vn(vec2(g.x*17.+40.,g.z*.27))-.5)*.5*smoothstep(26.,8.,far)); }
      m=max(m,0.); float o=mix(1.,texture2D(a,u).x,ao); o=mix(o,1.,G.x*.82); vec3 k=mix(vec3(.12,.12,.13),vec3(1.),o); m*=k; if(smk>.5){ vec4 s=texture2D(sm,u); m=m*(1.-s.a)+s.rgb; }
      vec3 b=texture2D(bl,u).rgb; m=mix(m,b,min(.3,mix(.045,.085,night)*fp.w)); m*=ex; vec2 q=u-.5; m*=1.-dot(q,q)*.2;
      m=filmic(m); float l=dot(m,vec3(.2126,.7152,.0722)); m=mix(m,m*vec3(1.02,1.,.97)+vec3(0.,.001,.004)*(1.-l),1.-night); m=pow(max(m,0.),vec3(1./2.2));
      if(fl>.5){ float y=dot(m,vec3(.299,.587,.114)); m=mix(vec3(y),m,fp.y); float late=max(night,warm*.55); m=mix(m,m*m*(3.-2.*m),fp.x*(1.-.75*late)); m=m*mix(flo,fhi,smoothstep(.12,.75,y))*(1.+.2*late)+fli*(1.-y)*(1.-y); m=clamp(m*(1.-dot(q,q)*fp.z*(1.-.4*late)),0.,1.); }
      gl_FragColor=vec4(m,dot(m,vec3(.299,.587,.114))); }`, { ...D, c: TX(), a: TX(), bl: TX(), full: V2(), back: M4(), ex: { value: 1 }, night: { value: 0 }, ao: { value: 1 }, mb: { value: 0 }, warm: { value: 0 }, sm: TX(), smk: { value: 0 }, rm: M4(), rk: { value: 0 }, fl: { value: 0 }, flo: { value: look.lo }, fhi: { value: look.hi }, fli: { value: look.lift }, fp: { value: look.p } });
    // smooth the steps that are left on bright edges (after FXAA by T. Lottes), then a touch of sharpness
    this.aa = S(`varying vec2 u;uniform sampler2D c;uniform vec2 t;void main(){vec4 m=texture2D(c,u);float n=texture2D(c,u+vec2(0.,t.y)).a,s=texture2D(c,u-vec2(0.,t.y)).a,e=texture2D(c,u+vec2(t.x,0.)).a,w=texture2D(c,u-vec2(t.x,0.)).a,hi=max(m.a,max(max(n,s),max(e,w))),lo=min(m.a,min(min(n,s),min(e,w))),r=hi-lo,th=max(.04,hi*.13);vec3 o=m.rgb;
      if(r>th){float a=texture2D(c,u+vec2(-t.x,t.y)).a,b=texture2D(c,u+t).a,f=texture2D(c,u-t).a,g=texture2D(c,u+vec2(t.x,-t.y)).a;vec2 dr=vec2(-((a+b)-(f+g)),(a+f)-(b+g));float k=max((a+b+f+g)*.03125,.0078125),q=1./(min(abs(dr.x),abs(dr.y))+k);dr=clamp(dr*q,-8.,8.)*t;vec3 A=.5*(texture2D(c,u+dr*(1./3.-.5)).rgb+texture2D(c,u+dr*(2./3.-.5)).rgb),B=A*.5+.25*(texture2D(c,u-dr*.5).rgb+texture2D(c,u+dr*.5).rgb);float L=dot(B,vec3(.299,.587,.114));o=mix(o,(L<lo||L>hi)?A:B,smoothstep(1.,1.7,r/th));}
      else{float av=(n+s+e+w)*.25;o*=1.+clamp((m.a-av)*.45,-.04,.04)*(1.-smoothstep(.35,1.,r/th))/max(m.a,.05);}
      o+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;gl_FragColor=vec4(o,1.);}`, { c: TX(), t: V2() });
  }
  resize() {
    const s = this.r.getDrawingBufferSize(new THREE.Vector2()); if (s.equals(this.size) && this.rt) return; this.size.copy(s); for (const k of ['rt', 'a1', 'a2', 'out', 'fine']) this[k]?.dispose(); this.fine = null; this.b?.forEach(q => q.dispose()); this.u?.forEach(q => q.dispose());
    const dt = new THREE.DepthTexture(s.x, s.y); dt.type = THREE.UnsignedIntType; const rt = this.rt = new THREE.WebGLRenderTarget(s.x, s.y, { type: THREE.HalfFloatType, samples: 4, depthTexture: dt }); rt.texture.minFilter = rt.texture.magFilter = THREE.LinearFilter;
    const h = [Math.ceil(s.x / 2), Math.ceil(s.y / 2)], o = { type: THREE.UnsignedByteType, format: THREE.RedFormat, depthBuffer: false }; this.a1 = new THREE.WebGLRenderTarget(...h, o); this.a2 = new THREE.WebGLRenderTarget(...h, o); this.out = new THREE.WebGLRenderTarget(s.x, s.y, { depthBuffer: false }); this.D.px.value.set(1 / h[0], 1 / h[1]);
    this.b = []; this.u = []; let w = s.x, q = s.y; for (let i = 0; i < 6 && Math.min(w, q) > 12; i++) { w = Math.ceil(w / 2); q = Math.ceil(q / 2); const f = { type: THREE.HalfFloatType, depthBuffer: false }; this.b.push(new THREE.WebGLRenderTarget(w, q, f)); this.u.push(new THREE.WebGLRenderTarget(w, q, f)); }
  }
  pass(m, t) { this.quad.material = m; this.r.setRenderTarget(t); this.r.render(this.scene, this.cam); }
  // blur: 0..1, how much of a frame the shutter is open
  render(scene, cam, ex, night, warm, blur = 0, plain = false) {
    this.resize(); const r = this.r, sh = r.shadowMap.autoUpdate, { D } = this; r.setRenderTarget(this.rt); holdAlpha(r, true); air.hide(true); r.render(scene, cam); air.hide(false); holdAlpha(r, false); r.shadowMap.autoUpdate = false; const smoke = air.draw(r, cam, this.rt);
    D.d.value = this.rt.depthTexture; D.proj.value.copy(cam.projectionMatrix); D.inv.value.copy(cam.projectionMatrixInverse); D.nf.value.set(cam.near, cam.far);
    if (!plain) { this.pass(this.ao, this.a1); const b = this.blur.uniforms; b.a.value = this.a1.texture; b.dir.value.set(1, 0); this.pass(this.blur, this.a2); b.a.value = this.a2.texture; b.dir.value.set(0, 1); this.pass(this.blur, this.a1);
    const d = this.down.uniforms; let src = this.rt.texture, sw = this.size.x, sq = this.size.y; this.b.forEach((t, i) => { d.c.value = src; d.t.value.set(1 / sw, 1 / sq); d.first.value = i ? 0 : 1; this.pass(this.down, t); src = t.texture; sw = t.width; sq = t.height; });
    const u = this.up.uniforms; for (let i = this.b.length - 2; i >= 0; i--) { const lo = i === this.b.length - 2 ? this.b[i + 1] : this.u[i + 1]; u.c.value = this.b[i].texture; u.b.value = lo.texture; u.t.value.set(1 / lo.width, 1 / lo.height); this.pass(this.up, this.u[i]); } }
    const f = this.fin.uniforms, vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); f.c.value = this.rt.texture; f.a.value = this.a1.texture; f.ao.value = plain ? 0 : 1; f.bl.value = plain ? this.rt.texture : this.u[0].texture; f.full.value.set(1 / this.size.x, 1 / this.size.y); f.ex.value = ex; f.night.value = night; f.sm.value = smoke; f.smk.value = smoke ? 1 : 0; f.warm.value = warm; f.rk.value = blur > 0 ? road.k : 0; f.rm.value.multiplyMatrices(road.m, cam.matrixWorld); f.fl.value = look.on; f.mb.value = this.n++ ? blur : 0; { const w = this.was, P = new THREE.Vector3(), Q = new THREE.Quaternion(); cam.matrixWorld.decompose(P, Q, new THREE.Vector3()); w.q.slerp(Q, .85); f.back.value.compose(w.p, w.q, ONE).invert().premultiply(cam.projectionMatrix).multiply(vp.invert()); w.p.copy(P); w.q.copy(Q); }   // the way you travel smears the picture, the camera turning hardly does: otherwise every slow corner would be a blur
     this.pass(this.fin, this.out);
    const a = this.aa.uniforms; a.c.value = this.out.texture; a.t.value.copy(f.full.value); { const L = !plain && this.last?.on ? this.last : null; if (L && !this.fine) this.fine = new THREE.WebGLRenderTarget(this.size.x, this.size.y, { depthBuffer: false }); this.pass(this.aa, L ? this.fine : null); if (L) { L.feed(this.fine.texture, this.u, this.size); this.pass(L.m, null); } } r.shadowMap.autoUpdate = sh;
  }
}
