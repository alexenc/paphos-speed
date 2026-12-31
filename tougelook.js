// The last layer of the touge picture: what a camera, its film and its lens would do. post.js draws it when it has one (`last`); the main game has none.
// All looks are one shader with other numbers, so changing between them costs nothing. L changes the look while you drive.
import * as THREE from 'three';
const D = { lo: [1, 1, 1], hi: [1, 1, 1], lift: [0, 0, 0], con: 0, sat: 1, red: 0, ex: 1, vig: 0, hal: [0, 0, 0], mist: 0, streak: [0, 0, 0], grain: 0, split: 0, clear: 0, tape: 0, rush: 0 };
// lo, hi: tint of dark and bright parts. lift: added to black. con: contrast. sat: colour. red: how much of the red stays when the rest loses colour. ex: brightness. vig: dark corners.
// hal: the glow that film shows around lights. mist: a soft veil over everything. streak: a line of light across lamps, as wide film lenses draw it. grain. split: colours part towards the edge.
// clear: small contrasts, for texture. tape: lines and smeared colour of a video cassette. rush: the edges stretch with the speed
export const LOOKS = {
  none: { name: 'Clean' },
  rally: { name: 'Rally 86', lo: [.86, 1.0, 1.06], hi: [1.13, 1.0, .84], lift: [.012, .014, .018], con: .55, sat: .86, red: .25, ex: 1.3, vig: 0.55, hal: [.62, .15, .05], mist: .10, grain: .062, split: .0005, clear: .35, rush: .5 },
  midnight: { name: 'Midnight', lo: [.70, .94, 1.30], hi: [.95, 1.03, 1.12], lift: [0, .006, .020], con: .70, sat: 1.06, red: .2, ex: 1.32, vig: 0.6, hal: [.10, .16, .30], mist: .05, streak: [.16, .34, .80], grain: .022, split: .0008, clear: .45, rush: 1 },
  street: { name: 'Street 05', lo: [.84, 1.05, .92], hi: [1.12, 1.08, .78], lift: [.008, .014, .004], con: .80, sat: .80, ex: 1.36, vig: 0.7, hal: [.32, .28, .14], mist: .16, grain: .030, split: .0004, clear: .55, rush: 1 },
  tape: { name: 'Onboard tape', lo: [1.02, .96, 1.10], hi: [1.02, 1.03, .94], lift: [.035, .030, .045], con: .28, sat: .92, ex: 1.2, vig: 0.4, hal: [.24, .18, .22], mist: .18, grain: .075, split: .0018, tape: 1, rush: .3 },
  dread: { name: 'Dead forest', lo: [.86, .97, 1.05], hi: [1.03, 1.01, .97], lift: [0, 0, .002], con: 1.05, sat: .24, red: .95, ex: 1.42, vig: 0.95, hal: [.50, .07, .04], mist: .04, grain: .055, split: .0004, clear: .70, rush: .8 },
};
const V3 = () => ({ value: new THREE.Vector3() }), F = (v = 0) => ({ value: v }), T = () => ({ value: null });
export class Look {
  constructor() {
    this.on = false; this.u = { c: T(), b1: T(), b2: T(), px: { value: new THREE.Vector2() }, time: F(), speed: F(), aspect: F(1), lo: V3(), hi: V3(), lift: V3(), hal: V3(), streak: V3(), con: F(), sat: F(), red: F(), ex: F(), vig: F(), mist: F(), grain: F(), split: F(), clear: F(), tape: F(), rush: F() };
    this.m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: this.u, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 u;uniform sampler2D c,b1,b2;uniform vec2 px;uniform float time,speed,aspect,con,sat,red,ex,vig,mist,grain,split,clear,tape,rush;uniform vec3 lo,hi,lift,hal,streak;
      float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
      float n(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      vec3 soft(vec3 x){return x/(1.+max(x.r,max(x.g,x.b)));}
      void main(){ vec2 q=u-.5,p=u; float r2=dot(q*vec2(aspect,1.),q*vec2(aspect,1.)); vec3 l=vec3(.299,.587,.114);
        // the tape shakes a little from line to line, and now and then a band of it runs up the picture
        float line=floor(u.y*288.),band=smoothstep(.985,1.,sin(u.y*2.3-time*.9)); p.x+=tape*((h(vec2(line,floor(time*25.)))-.5)*.0011+band*(h(vec2(line,floor(time*25.)+7.))-.5)*.010);
        // colours part towards the edge, and at speed the edges are drawn along the way
        vec2 dir=q*(split*(1.+3.*r2)*2.+0.); vec3 s=vec3(texture2D(c,p+dir).r,texture2D(c,p).g,texture2D(c,p-dir).b);
        float go=rush*smoothstep(18.,48.,speed)*smoothstep(.12,.55,r2); if(go>.01){ vec3 a=s; for(int i=1;i<6;i++)a+=texture2D(c,p-q*go*.013*float(i)).rgb; s=a/6.; }
        if(tape>.5){ vec3 y=vec3(0.); for(int i=0;i<5;i++)y+=texture2D(c,p-vec2(float(i)*.0022,0.)).rgb; y/=5.; float Y=dot(s,l); s=vec3(Y)+(y-vec3(dot(y,l))); s*=.95+.05*sin(u.y*288.*6.2832); }
        if(clear>0.){ vec3 a=(texture2D(c,p+vec2(px.x,px.y)*1.6).rgb+texture2D(c,p-vec2(px.x,px.y)*1.6).rgb+texture2D(c,p+vec2(px.x,-px.y)*1.6).rgb+texture2D(c,p-vec2(px.x,-px.y)*1.6).rgb)*.25; float d=dot(s-a,l); s*=1.+clamp(d*clear,-.09,.09)/max(dot(s,l),.08)*(1.-min(1.,go*2.)); }
        vec3 g1=texture2D(b1,p).rgb,g2=texture2D(b2,p).rgb; float hot=max(dot(g1,l)-.05,0.); s=s*ex; s=mix(s,max(s,pow(soft(g2*3.),vec3(.4545))),mist);
        vec3 add=hal*(1.-exp(-(hot*1.5+max(dot(g2,l)-.03,0.)*1.7)));
        if(streak.z>0.){ float a=0.; for(int i=-9;i<=9;i++){ float x=float(i)+h(gl_FragCoord.xy)-.5; a+=max(dot(texture2D(b1,p+vec2(x*.022,0.)).rgb,l)-.55,0.)*exp(-abs(x)*.30); } add+=streak*(1.-exp(-a*.55)); }
        s=1.-(1.-clamp(s,0.,1.))*(1.-add);
        float y=dot(s,l),keep=clamp((s.r-max(s.g,s.b))*3.2/max(s.r,.12),0.,1.); s=mix(vec3(y),s,mix(sat,max(sat,1.1),red*keep)); s=mix(s,s*s*(3.-2.*s),con*.62); s*=mix(lo,hi,smoothstep(.04,.68,y)); s+=lift*(1.-y)*(1.-y);
        s*=1.-vig*smoothstep(.10,1.15,r2)*.95;
        // grain sits in the middle tones and is a little larger than a pixel
        float t=floor(time*24.),gr=(n(gl_FragCoord.xy*.62+vec2(t*17.3,t*9.1))-.5)*.65+(h(gl_FragCoord.xy+t*3.7)-.5)*.5; s+=gr*grain*2.*(.35+.65*smoothstep(0.,.25,y))*(1.-.6*y); if(tape>.5)s+=band*.05*h(vec2(floor(u.x*160.),line+t));
        gl_FragColor=vec4(clamp(s,0.,1.),1.); }` });
  }
  set(id) { const f = { ...D, ...LOOKS[id] }; this.on = id !== 'none' && !!LOOKS[id]; for (const k in D) Array.isArray(f[k]) ? this.u[k].value.set(...f[k]) : this.u[k].value = f[k]; }
  feed(c, blur, size) { const u = this.u; u.c.value = c; u.b1.value = blur[1]?.texture || blur[0].texture; u.b2.value = blur[3]?.texture || u.b1.value; u.px.value.set(1 / size.x, 1 / size.y); u.aspect.value = size.x / size.y; }
}
