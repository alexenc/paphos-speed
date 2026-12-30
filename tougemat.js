// The surfaces of the touge event: asphalt, rock, soil, stone walls, paving, plaster, tiles, wood. Nothing is a photo: each is worked out once by the graphics card
// while the page loads, into a picture of colours and one of its bumps, both with smaller copies for the distance. Working all this out again in every picture, as the
// first pictures of the event did, is too much for a phone and shimmers far away.
import * as THREE from 'three';
import { U } from './gfx.js';
// ---------- the air: mist that swallows the light, instead of the clear air of Paphos. And no lamp of the city's sort but the pictures of light on the ground
const C = THREE.ShaderChunk, same = o => { o.clone = () => o; return o; };
export const MIST = { value: same(new THREE.Vector4(.012, .015, .021, .013)) };   // colour, and how thick
C.fog_pars_fragment = C.fog_pars_fragment.replace(/vec3 airOver\(vec3 c,vec3 p\)\{.*\}\n/, 'uniform vec4 gMist;\nvec3 airOver(vec3 c,vec3 p){ return mix(gMist.rgb,c,exp(-length(p)*gMist.w)); }\n'); if (!C.fog_pars_fragment.includes('gMist')) throw new Error('touge: air');
for (const k in THREE.ShaderLib) if (THREE.ShaderLib[k].fragmentShader.includes('fog_pars_fragment')) THREE.ShaderLib[k].uniforms.gMist = MIST;
U.gMist = MIST;

// noise that repeats after `per` cells, so that the pictures have no seams
const LIB = `
uint pg(uvec2 v){ v=v*1664525u+1013904223u; v.x+=v.y*1664525u; v.y+=v.x*1664525u; v^=v>>16u; v.x+=v.y*1664525u; v.y+=v.x*1664525u; v^=v>>16u; return v.x; }
float h(vec2 p,vec2 per,float s){ vec2 q=mod(p,per); return float(pg(uvec2(q)+uvec2(s*131.,s*57.))>>8u)/16777216.; }
float n(vec2 p,vec2 per,float s){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(h(i,per,s),h(i+vec2(1,0),per,s),f.x),mix(h(i+vec2(0,1),per,s),h(i+vec2(1,1),per,s),f.x),f.y); }
float fb(vec2 p,vec2 per,float s){ float a=.5,v=0.; for(int i=0;i<5;i++){ v+=a*n(p,per,s+float(i)); p*=2.; per*=2.; a*=.5; } return v/.97; }
// nearest stone: its distance, the way to the next one, its own two numbers
vec4 stones(vec2 p,vec2 per,float s,float j){ vec2 i=floor(p),f=p-i,id=vec2(0.); float a=9.,b=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),o=.5+(vec2(h(i+g,per,s),h(i+g,per,s+7.))-.5)*j; float d=length(g+o-f); if(d<a){ b=a; a=d; id=i+g; } else if(d<b)b=d; } return vec4(a,b-a,h(id,per,s+13.),h(id,per,s+17.)); }
`;
// S(p): p in metres on a square (or strip) of T metres. c: colour, z: height in metres
const SURF = {
  asphalt: [[2, 2], 1024, `
    vec4 a=stones(p*52.,T*52.,1.,.95),b=stones(p*96.+.3,T*96.,2.,.95); float m=fb(p*3.,T*3.,3.),w=fb(p*11.,T*11.,4.); float da=smoothstep(.62,.12,a.x),db=smoothstep(.6,.15,b.x)*(1.-da*.8),bare=smoothstep(.30,.62,m+w*.35-.1);
    vec3 tar=vec3(.018,.018,.019)*(.7+.7*w); vec3 s1=mix(vec3(.045,.045,.046),mix(vec3(.17,.165,.155),vec3(.12,.105,.09),a.w),a.z*a.z),s2=mix(vec3(.04),vec3(.11,.105,.098),b.z);
    c=mix(tar,s1,da*mix(.35,1.,bare)); c=mix(c,s2,db*mix(.25,.9,bare)); c*=.8+.45*n(p*210.,T*210.,6.); z=da*.0021*(.5+a.z)+db*.0011+w*.0012+m*.002;`],
  rock: [[4, 4], 1024, `
    vec2 w=vec2(fb(p*1.5,T*1.5,1.),fb(p*1.5,T*1.5,9.))-.5; vec2 q=p+w*.7; float L=q.y*3.+q.x*.75,id=floor(L),bed=fract(L),t=h(vec2(id,3.),vec2(16.5,64.),40.); float lay=smoothstep(0.,.85,bed)-smoothstep(.86,1.,bed);
    // broken faces: folds of two sizes, blocks that stand out, grain
    float f1=1.-abs(2.*fb(q*vec2(1.5,2.),T*vec2(1.5,2.),20.)-1.),f2=1.-abs(2.*fb(p*vec2(5.,7.)+w*3.,T*vec2(5.,7.),26.)-1.),g=fb(p*14.,T*14.,30.),gr=n(p*150.,T*150.,36.); vec4 k=stones(q*vec2(2.25,3.)+w,T*vec2(2.25,3.),21.,1.); float crack=smoothstep(.055,.0,k.y)*step(.45,k.w);
    z=lay*.075*(.35+t)+smoothstep(.55,1.,f1)*-.075+(k.z-.5)*.075*smoothstep(0.,.12,k.y)-smoothstep(.72,1.,f2)*.03+g*.034+gr*.0024-crack*.03;
    c=mix(vec3(.105,.103,.095),vec3(.235,.212,.18),k.w*.45+t*.5); c=mix(c,vec3(.25,.145,.08),smoothstep(.54,.74,fb(p*2.,T*2.,50.))*.5); c*=.5+.95*g; c*=.82+.36*gr; c*=1.-.55*crack; c*=1.-.45*smoothstep(.78,1.,f1)-.25*smoothstep(.8,1.,f2); c*=.72+.4*lay; c=mix(c,vec3(.065,.08,.04),smoothstep(.60,.74,fb(p*4.,T*4.,60.))*.55); c=mix(c,vec3(.32,.32,.27),smoothstep(.70,.76,fb(p*9.,T*9.,66.))*.45);`],
  soil: [[3, 3], 1024, `
    float a=fb(p*2.,T*2.,1.),b=fb(p*9.,T*9.,6.); c=mix(vec3(.045,.030,.019),vec3(.13,.092,.06),b)*(.7+.6*a); z=a*.035+b*.018; vec4 k=stones(p*9.,T*9.,12.,.9); float st=step(.86,k.z)*smoothstep(.34,.26,k.x+b*.1); c=mix(c,vec3(.17,.16,.14)*(.6+.8*k.w),st); z+=st*.02*(1.-k.x*2.);
    // fallen pine needles, one by one, in five layers
    for(int l=0;l<5;l++){ float s=20.+float(l)*5.; vec2 G=p*14.,GP=T*14.,i=floor(G); float best=0.,tn=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=i+vec2(x,y); vec2 o=g+vec2(h(g,GP,s),h(g,GP,s+1.)); float an=h(g,GP,s+2.)*3.1416,r=.35+.4*h(g,GP,s+3.); vec2 d=G-o,u=vec2(cos(an),sin(an)); float al=dot(d,u),ac=abs(dot(d,vec2(-u.y,u.x))+al*al*.12); float v=smoothstep(.052,.018,ac)*smoothstep(r,r-.06,abs(al)); if(v>best){ best=v; tn=h(g,GP,s+4.); } } float on=best*step(.30,a*.8+tn*.35); c=mix(c,mix(vec3(.12,.062,.030),vec3(.33,.20,.10),tn)*(.75+.12*float(l)),on); z+=on*.0035; }
    c=mix(c,vec3(.055,.075,.026)*(.6+.9*n(p*90.,T*90.,70.)),smoothstep(.60,.72,fb(p*3.,T*3.,80.))*.7);`],
  // a wall of quarried stone in uneven courses: straight faces, chipped edges, thin sunken joints
  wall: [[3.2, 3.2], 1024, `
    float R=15.,y=p.y/T.y*R,r0=floor(y),fy=y-r0; float ra=.62*(h(vec2(r0,1.),vec2(R,8.),2.)-.5),rb=1.+.62*(h(vec2(r0+1.,1.),vec2(R,8.),2.)-.5); if(fy<ra){ r0-=1.; fy+=1.; rb=1.+ra; ra=.62*(h(vec2(r0,1.),vec2(R,8.),2.)-.5); } else if(fy>rb){ r0+=1.; fy-=1.; ra=rb-1.; rb=1.+.62*(h(vec2(r0+1.,1.),vec2(R,8.),2.)-.5); }
    float r=mod(r0,R),N=floor(6.+6.*h(vec2(r,2.),vec2(R,8.),3.)); float x=p.x/T.x*N+h(vec2(r,3.),vec2(R,8.),4.)*N; float i=floor(x),f=x-i; vec2 P=vec2(N,R*8.);
    #define J(k) .66*(h(vec2(k,r),P,5.)-.5)
    float ea=J(i),eb=1.+J(i+1.); if(f<ea){ i-=1.; f+=1.; eb=1.+ea; ea=J(i); } else if(f>eb){ i+=1.; f-=1.; ea=eb-1.; eb=1.+J(i+1.); }
    float mx=T.x/N,my=T.y/R,t=h(vec2(i,r),P,6.),t2=h(vec2(i,r),P,7.),t3=h(vec2(i,r),P,8.); float ch=fb(p*22.,T*22.,10.)-.5,fi=n(p*130.,T*130.,20.),mid=fb(p*7.,T*7.,14.);
    float dx=min(f-ea,eb-f)*mx,dy=min(fy-ra+(f-.5)*.10*(t3-.5),rb-fy+(f-.5)*.10*(t2-.5))*my; float ed=min(dx,dy)-.007-.004*t+ch*.016; float cor=length(max(vec2(.03)-vec2(dx,dy),0.)); ed=min(ed,.024-cor+ch*.014); float in_=smoothstep(-.001,.003,ed),rnd_=smoothstep(0.,.028,ed);
    vec3 s=mix(vec3(.165,.155,.14),vec3(.30,.262,.21),t); s=mix(s,vec3(.21,.215,.215),step(.62,t2)*.8); s=mix(s,vec3(.27,.175,.115),step(.86,t3)*.6); s*=.58+.62*mid+.35*ch; s*=.80+.40*fi; s*=mix(.62,1.,rnd_); s=mix(s,vec3(.36,.35,.31),smoothstep(.68,.76,fb(p*13.,T*13.,40.))*.35);
    float jf=fb(p*40.,T*40.,30.); vec3 mo=vec3(.205,.19,.165)*(.55+.7*jf)*(.85+.3*fi); c=mix(mo,s,in_); z=in_*(.010+.012*rnd_+.010*(t2-.5)+ch*.012+mid*.008)+fi*.0011+jf*.002; c*=.86+.28*fb(p*1.25,T*1.25,50.);`],
  // the pavement: worn slabs in rows, grey, with dirt in the joints
  walk: [[2.4, 2.4], 1024, `
    float R=8.,yb=floor(p.y/T.y*R),fy=p.y/T.y*R-yb,r=mod(yb,R),N=5.; float x=p.x/T.x*N+.5*mod(r,2.)+.24*h(vec2(r,2.),vec2(R,8.),1.); float i=floor(x),f=x-i; vec2 P=vec2(N,R*8.); float t=h(vec2(i,r),P,3.),t2=h(vec2(i,r),P,4.);
    float ch=fb(p*30.,T*30.,5.)-.5,fi=n(p*170.,T*170.,11.),mid=fb(p*5.,T*5.,12.),gr=fb(p*60.,T*60.,17.); float d=min(min(f,1.-f)*T.x/N,min(fy,1.-fy)*T.y/R)-.005+ch*.008; float in_=smoothstep(0.,.003,d),ed=smoothstep(0.,.014,d);
    vec3 s=mix(vec3(.14,.138,.132),vec3(.215,.205,.188),t)*(.62+.72*mid)*(.76+.5*gr)*(.86+.28*fi); s*=mix(.7,1.,ed); s*=1.-.45*smoothstep(.62,.70,fb(p*8.,T*8.,30.)); float ck=smoothstep(.012,.003,stones(p*1.25+vec2(ch,gr)*.35,T*1.25,40.,.9).y)*step(.56,mid); s*=1.-.7*ck;
    vec3 jo=vec3(.045,.038,.028)*(.6+.8*gr); jo=mix(jo,vec3(.05,.07,.025),smoothstep(.55,.7,fb(p*4.,T*4.,33.))); c=mix(jo,s,in_); z=in_*(.006+.0025*ed+(t2-.5)*.004)+gr*.0016+fi*.0004-ck*.003;`],
  plaster: [[3, 3], 1024, `
    float a=fb(p*2.,T*2.,1.),b=fb(p*14.,T*14.,6.),g=n(p*160.,T*160.,12.),g2=n(p*80.,T*80.,14.); c=vec3(.50)*(.70+.34*a)*(.86+.28*b)*(.88+.2*g); float ck=smoothstep(.012,.003,stones(p*.6667+vec2(b,a)*.25,T*.6667,20.,.95).y)*step(.45,a); c*=1.-.55*ck; float pe=smoothstep(.665,.68,fb(p*3.,T*3.,30.)); c=mix(c,vec3(.27,.235,.19)*(.6+.8*b),pe*.8); z=a*.012+b*.005+g*.0011+g2*.0013-ck*.002-pe*.004;`],
  tile: [[2, 2], 512, `
    float u=p.x*5.,v=p.y*3.,i=floor(u),j=floor(v),f=fract(u)-.5,k=fract(v); float t=h(vec2(i,j),T*vec2(5.,3.),1.),t2=h(vec2(i,j),T*vec2(5.,3.),2.); float ro=sqrt(max(0.,1.-f*f*4.)); float b=fb(p*10.,T*10.,4.),g=n(p*120.,T*120.,9.); z=ro*.055+(1.-k)*.022+b*.006+t2*.006; c=mix(vec3(.24,.085,.045),vec3(.40,.18,.095),t)*(.55+.7*b)*(.35+.65*ro)*(.84+.3*g); c*=.6+.4*smoothstep(0.,.10,k); c=mix(c,vec3(.13,.12,.09),smoothstep(.55,.7,fb(p*3.,T*3.,20.))*.65);`],
  wood: [[1.2, 1.2], 512, `
    float i=floor(p.x*7.5),f=fract(p.x*7.5),t=h(vec2(i,1.),vec2(9.,4.),1.); float g=fb(vec2(p.x*60.,p.y*2.5+t*9.),vec2(72.,3.),3.),g2=n(vec2(p.x*150.,p.y*7.5),vec2(180.,9.),9.); float j=smoothstep(0.,.05,min(f,1.-f)); c=vec3(.30)*(.5+.7*g)*(.75+.4*g2)*(.75+.5*t)*mix(.25,1.,j); z=j*.004+g*.0025+g2*.0008;`],
  // what the years left on the road, 7.2 m across and 36 m along. c.r: how light the tar is (patches, seams, cracks, wheel marks), c.g: paint that is left, c.b: grit and needles; z: steps, cracks and holes
  wear: [[7.2, 36], [1024, 4096], `
    float x=p.x-3.6,ax=abs(x); float mid=fb(p*vec2(2.5,2.5),T*2.5,1.),wh=exp(-pow((abs(ax-1.7)-.75)*2.4,2.)); float A=1.; z=0.;
    vec2 pc=vec2(floor(p.x/2.4),floor(p.y/6.)),pf=vec2(mod(p.x,2.4),mod(p.y,6.)); vec2 PP=vec2(3.,6.); float ph=h(pc,PP,11.); vec2 p0=vec2(.12+.4*h(pc,PP,3.),.4+2.*h(pc,PP,4.)),p1=vec2(2.28-.4*h(pc,PP,5.),5.7-2.*h(pc,PP,6.)),wo=(vec2(n(p*5.,T*5.,21.),n(p*5.,T*5.,22.))-.5)*.07; vec2 dd=min(pf+wo-p0,p1-pf-wo); float de=min(dd.x,dd.y);
    if(ph>.60){ float in_=smoothstep(-.008,.012,de); A*=mix(1.,ph>.80?.50:1.38,in_); A=mix(A,.16,smoothstep(.034,.016,abs(de)+.012*(mid-.5))); z+=in_*.006; }
    vec2 cw=p+(vec2(fb(p*2.5,T*2.5,31.),fb(p*2.5,T*2.5,32.))-.5)*.55; float c1=smoothstep(.022,.005,stones(cw*.41667,T*.41667,33.,.95).y)*step(.40,n(p*.41667,T*.41667,34.)); float net=smoothstep(.56,.66,fb(p*vec2(.41667),T*.41667,35.)+wh*.10); float c2=smoothstep(.085,.02,stones(cw*5.,T*5.,36.,.9).y)*net; float cr=max(c1,c2); A*=1.-.82*cr; z-=cr*.010; A*=mix(1.,.86,net);
    float seam=smoothstep(.030,.010,abs(x-.14+(n(vec2(p.x*0.+1.,p.y*1.5),vec2(8.,54.),41.)-.5)*.08)); A=mix(A,.22,seam*.8*step(.25,n(vec2(1.,p.y*.5),vec2(8.,18.),42.)));
    vec4 hv=stones(p*.41667,T*.41667,51.,.8); float hol=smoothstep(.155,.12,hv.x+(mid-.5)*.12)*step(.80,hv.z); z-=hol*.035;
    float sk=0.; for(int i=0;i<4;i++){ float f=float(i),cx=sin((p.y/36.+f*.21)*6.2832*(1.+mod(f,2.)))*1.25+(f-1.5)*.35; for(int j=0;j<2;j++){ float d=abs(x-cx-(float(j)-.5)*1.46); sk=max(sk,smoothstep(.115,.075,d)*smoothstep(.52,.66,n(vec2(f,p.y*.25),vec2(8.,9.),60.))); } } A*=1.-.52*sk*(.65+.35*n(vec2(p.x*35.,p.y*2.),vec2(252.,72.),66.)); A*=1.-.16*wh;
    float chip=smoothstep(.36,.54,fb(p*5.,T*5.,71.)+.24*n(p*40.,T*40.,76.)-.14*wh),eL=smoothstep(.062,.050,abs(ax-3.06)),mL=smoothstep(.062,.050,abs(x))*step(fract(p.y/9.),.45); float pa=max(eL,mL)*chip*(1.-hol)*(1.-cr*.9);
    float e=smoothstep(2.3,3.5,ax+(fb(p*1.6667,T*1.6667,81.)-.5)*1.7),gr=clamp(e*smoothstep(.15,.6,n(p*35.,T*35.,82.)+e*.55)+hol*.9,0.,1.); c=vec3(A*.5,pa,gr); z+=gr*n(p*45.,T*45.,83.)*.005;`],
};
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
export const M = {}, SIZE = Object.fromEntries(Object.entries(SURF).map(([k, v]) => [k, v[0]]));
// one surface after the other, so that the loading screen can move in between
export function* bake(r, phone) {
  const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), mat = (f, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false }); q.frustumCulled = false; sc.add(q);
  const pass = (m, t) => { q.material = m; r.setRenderTarget(t); r.render(sc, cam); r.setRenderTarget(null); }, aniso = Math.min(phone ? 4 : 8, r.capabilities.getMaxAnisotropy());
  const copy = mat('varying vec2 u;uniform sampler2D a;void main(){vec4 t=texture2D(a,u);gl_FragColor=vec4(max(t.rgb,0.),1.);}', { a: { value: null } }), bump = mat('varying vec2 u;uniform sampler2D a;uniform vec2 d,m;void main(){float x=texture2D(a,u+vec2(d.x,0.)).a-texture2D(a,u-vec2(d.x,0.)).a,y=texture2D(a,u+vec2(0.,d.y)).a-texture2D(a,u-vec2(0.,d.y)).a;gl_FragColor=vec4(normalize(vec3(-x/m.x,-y/m.y,1.))*.5+.5,1.);}', { a: { value: null }, d: { value: new THREE.Vector2() }, m: { value: new THREE.Vector2() } });
  for (const [k, [T, px, f]] of Object.entries(SURF)) {
    const [w, h] = [].concat(px, px).slice(0, 2).map(v => phone ? v / 2 : v), raw = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
    const m = mat(`precision highp float;varying vec2 u;${LIB}\nvoid main(){ const vec2 T=vec2(${T.map(v => v.toFixed(4))}); vec2 p=u*T; vec3 c=vec3(0.); float z=0.;${f}\n gl_FragColor=vec4(c,z); }`, {}); pass(m, raw);
    const out = srgb => { const t = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: aniso }); if (srgb) t.texture.colorSpace = THREE.SRGBColorSpace; return t; };
    const a = out(k !== 'wear'), b = out(false); copy.uniforms.a.value = raw.texture; pass(copy, a); bump.uniforms.a.value = raw.texture; bump.uniforms.d.value.set(1 / w, 1 / h); bump.uniforms.m.value.set(2 * T[0] / w, 2 * T[1] / h); pass(bump, b); raw.dispose(); m.dispose(); M[k] = { map: a.texture, normalMap: b.texture }; yield k;
  }
  copy.dispose(); bump.dispose();
}
export const surface = (k, color, rough, o = {}) => new THREE.MeshStandardMaterial({ ...M[k], color, roughness: rough, ...o });
