// The light of the whole game in one place: sun, sky light, air, long shadows and street lamps, put into every material at once.
// Three.js builds its shaders from named text blocks (ShaderChunk). They are changed here once, before the first material is compiled.
import * as THREE from './three.js';
import { picture } from './tex.js';

// a value that all materials share: three.js clones uniforms per material, so the clone is the same object
const same = o => { o.clone = () => o; return o; };
const LUT = 128, skyData = new Uint16Array(LUT * LUT * 4), skyTex = same(new THREE.DataTexture(skyData, LUT, LUT, THREE.RGBAFormat, THREE.HalfFloatType));
skyTex.minFilter = skyTex.magFilter = THREE.LinearFilter; skyTex.needsUpdate = true;
export const U = {
  gSky: { value: skyTex }, gSun: { value: same(new THREE.Vector3(0, 1, 0)) }, gSunC: { value: same(new THREE.Vector3(1, 1, 1)) },
  gAir: { value: same(new THREE.Vector4(1, 0, 0, 1)) },                    // x: how thick the air is, y: night 0..1, z: seconds, w: share of clouds
  gLampR: { value: same(new THREE.Vector4(0, 0, 1 / 360, 0)) },            // corner and scale of the lamp picture, w: strength
};
// the three shadow maps as depth pictures that the card compares itself
export const DEEP = [0, 1, 2].map(i => { const t = same(new THREE.DepthTexture(1, 1, THREE.UnsignedIntType)); t.compareFunction = THREE.LessEqualCompare; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; U['gSh' + i] = { value: t }; return t; });
U.gPeak = { value: same(new THREE.Vector4(1, 1, 1, 1)) }; U.gGrid = { value: same(new THREE.Vector4(0, 0, 1, 1)) };
// textures that get exchanged are held by a small stand-in whose source is swapped in place
const slot = () => same(new THREE.Texture()); 
export const cloudTex = slot(); cloudTex.wrapS = THREE.RepeatWrapping; cloudTex.minFilter = THREE.LinearMipmapLinearFilter; cloudTex.flipY = false;   // the sky itself reads the full picture; water and windows read a blurred copy
U.gCloud = { value: cloudTex };
export const lampRT = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, depthBuffer: false }); lampRT.texture.isRenderTargetTexture = false; lampRT.texture.version = 0; same(lampRT.texture); U.gLamp = { value: lampRT.texture };
const groundTex = same(new THREE.DataTexture(new Float32Array(1), 1, 1, THREE.RedFormat, THREE.FloatType)); U.gGround = { value: groundTex }; groundTex.needsUpdate = true;

export const SKYF = `
uniform sampler2D gSky,gCloud; uniform vec3 gSun,gSunC; uniform vec4 gAir,gPeak;
vec3 skyL(vec3 d){ float el=asin(clamp(d.y,0.,1.)),az=acos(clamp(dot(normalize(d.xz+1e-5),normalize(gSun.xz)),-1.,1.)); return texture2D(gSky,vec2(sqrt(az*.3183099),sqrt(el*.6366198))*.9921875+.00390625).rgb; }
vec4 cloudL(vec3 d){ if(d.y<=.0004)return vec4(0.); vec2 u=vec2(atan(d.x,d.z)*.1591549+.5,sqrt(d.y)*.499+.0005); vec3 c=textureLod(gCloud,u,0.).rgb; return vec4(c*c*gPeak.rgb,textureLod(gCloud,u+vec2(0.,.5),0.).r)*gAir.w; }
vec3 skyAll(vec3 d){ vec4 c=cloudL(d); return skyL(d)*(1.-c.a)+c.rgb; }
`;
const C = THREE.ShaderChunk, sub = (n, a, b) => { if (!C[n].includes(a)) throw new Error('gfx: ' + n); C[n] = C[n].replace(a, b); };
// ---- air: light scattered in from the sky in the direction you look, more of it the further away and the lower down
C.fog_pars_vertex = 'varying vec3 vAir;\n#ifdef USE_FOG\nvarying float vFogDepth;\n#endif';
C.fog_vertex = 'vAir=mvPosition.xyz*mat3(viewMatrix);\n#ifdef USE_FOG\nvFogDepth=-mvPosition.z;\n#endif';
C.fog_pars_fragment = `varying vec3 vAir;
float gDirect=1.,gStick=0.;
uniform sampler2D gLamp,gGround; uniform vec4 gLampR,gGrid;` + SKYF + `
#ifdef USE_FOG
uniform vec3 fogColor; varying float vFogDepth; uniform float fogNear,fogFar;
#endif
vec3 airOver(vec3 c,vec3 p){ float d=length(p); vec3 v=p/max(d,.001); float y0=max(cameraPosition.y,0.),dy=p.y,H=900.; float k=abs(dy)>1.?H*(1.-exp(-max(dy,-y0)/H))/dy:1.; float m=d*exp(-y0/H)*k*gAir.x; vec3 T=exp(-m*vec3(2.3e-5,3.1e-5,4.9e-5)); vec3 s=skyL(vec3(v.x,.012,v.z)); return c*T+s*(1.-T); }
// light of the street lamps, from a picture of the ground around the player
vec3 lampLight(vec3 w,vec3 n){ if(gAir.y<.2)return vec3(0.); vec2 u=(w.xz-gLampR.xy)*gLampR.z; if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return vec3(0.); vec4 q=texture2D(gLamp,vec2(u.x,1.-u.y)); float h=w.y-texture2D(gGround,(w.xz-gGrid.xy)*gGrid.zw).r; vec3 e=vec3(0.); if(q.r>.0001){ vec3 L=normalize(vec3(q.g/q.r,max(.08,(7.-h)/9.),q.b/q.r)); e+=vec3(1.,.76,.48)*q.r*(max(dot(n,L),0.)*1.25+.12)*(1.-smoothstep(4.5,9.,h)); } e+=vec3(1.,.72,.42)*q.a*(.35+.35*max(n.y,0.)+.3)*(1.-smoothstep(1.5,5.,h)); vec2 ed=smoothstep(vec2(0.),vec2(.09),u)*smoothstep(vec2(0.),vec2(.09),1.-u); return e*gLampR.w*ed.x*ed.y; }`;
C.fog_fragment = '';
C.opaque_fragment = `#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
#ifdef USE_FOG
outgoingLight=airOver(outgoingLight,vAir);
#endif
gl_FragColor = vec4( min(outgoingLight,vec3(60.)), diffuseColor.a );
#if defined(LAMBERT) || defined(STANDARD)
{ float dl=dot(reflectedLight.directDiffuse+reflectedLight.directSpecular+totalEmissiveRadiance,vec3(.3333)),al=dot(reflectedLight.indirectDiffuse+reflectedLight.indirectSpecular,vec3(.3333)); gDirect=dl/(dl+al+1e-4); }
#endif
#ifdef STICK
gStick=1.;
#endif
// one picture carries it all: the alpha of what is not see-through says how little of the light came straight from the lamps and the sun (1..2), plus 2 for what
// moves with the camera. A second output would make Windows build every shader again at its first draw.
#if defined(OPAQUE)
gl_FragColor.a=2.-gDirect+gStick*2.;
#elif defined(ALPHA_TO_COVERAGE)
if(diffuseColor.a>.999)gl_FragColor.a=2.-gDirect+gStick*2.;
#endif`;
// ---- one sun with three shadow maps: sharp by the car, wide for the street, very wide for the town
{ const s = C.lights_fragment_begin, a = s.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'), b = s.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )'); if (a < 0 || b < a) throw new Error('gfx: lights');
  // headlight beams: whoever stands close and upright in the beam would be burnt white, so near surfaces that face it get less; the road, lit at a low angle, keeps all of it. Not for the lamp of a room, which is a beam opened to a right angle
  const beam = 'getSpotLightInfo( spotLight, geometryPosition, directLight );'; if (!s.includes(beam)) throw new Error('gfx: beam');
  C.lights_fragment_begin = s.slice(0, a).replace(beam, beam + '\n\t\tdirectLight.color *= 1. - .74 * step( .01, spotLight.coneCos ) * smoothstep( .10, .7, dot( geometryNormal, directLight.direction ) ) * smoothstep( 66., 9., distance( spotLight.position, geometryPosition ) );') + `#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
  { getDirectionalLightInfo( directionalLights[ 0 ], directLight );
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  #ifdef LEAF
  if(receiveShadow)
  #else
  if(receiveShadow&&dot(geometryNormal,directLight.direction)>-.4)
  #endif
  directLight.color*=sunShadow();
  #endif
  RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  #ifdef LEAF
  { float th=max(0.,.35-dot(geometryNormal,directLight.direction)),bk=pow(max(0.,-dot(geometryViewDir,directLight.direction)),4.); float lf=smoothstep(-.004,.012,material.diffuseColor.g-material.diffuseColor.r); th*=lf; bk*=lf; reflectedLight.directDiffuse+=directLight.color*material.diffuseColor*vec3(1.,1.05,.42)*(.10*th+.16*bk); }
  #endif
  }
  { vec3 gW=cameraPosition+vAir,gN=inverseTransformDirection(geometryNormal,viewMatrix); reflectedLight.directDiffuse+=lampLight(gW,gN)*BRDF_Lambert(material.diffuseColor); }
#endif
` + s.slice(b); }
C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace(/#endif\s*$/, `
#if NUM_DIR_LIGHT_SHADOWS > 0
uniform highp sampler2DShadow gSh0,gSh1,gSh2;
float soft(highp sampler2DShadow s,vec2 n,vec3 p){ vec2 q=p.xy*n+.5,f=fract(q),b=floor(q)-.5,a=2.-f,c=1.+f,u=(b-1.+1./a)/n,v=(b+1.+f/c)/n; return (a.x*a.y*texture(s,vec3(u,p.z))+c.x*a.y*texture(s,vec3(v.x,u.y,p.z))+a.x*c.y*texture(s,vec3(u.x,v.y,p.z))+c.x*c.y*texture(s,vec3(v,p.z)))/9.; }
#define CAS(s,i) soft(s,directionalLightShadows[i].shadowMapSize,vDirectionalShadowCoord[i].xyz+vec3(0.,0.,directionalLightShadows[i].shadowBias))
#define EDGE(i) max(abs(vDirectionalShadowCoord[i].x-.5),abs(vDirectionalShadowCoord[i].y-.5))
// each map is looked up in one place only: Windows copies soft() into the shader for every call, and this stands in all of them
float sunShadow(){
 float e=EDGE(0),a=1.; if(e<.49)a=CAS(gSh0,0);
 #if NUM_DIR_LIGHT_SHADOWS > 1
 if(e>=.44){ float f=EDGE(1),b=1.; if(f<.49)b=CAS(gSh1,1);
 #if NUM_DIR_LIGHT_SHADOWS > 2
 if(f>=.45){ float g=EDGE(2),c=1.; if(g<.49)c=CAS(gSh2,2); b=mix(b,mix(c,1.,smoothstep(.4,.49,g)),smoothstep(.45,.485,f)); }
 #endif
 a=mix(a,b,smoothstep(.44,.485,e)); }
 #endif
 return a;
}
#endif
#endif`);
C.lights_fragment_maps = C.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', '');   // the sky light already comes from the light probe
// ---- from light to picture: the same curve with and without the post effects
export const FILM = `vec3 filmic(vec3 x){ x=max(x,0.); float l=dot(x,vec3(.2126,.7152,.0722)); x=mix(vec3(l),x,1.08); x=max(x,0.); vec3 c=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); float m=max(c.r,max(c.g,c.b)); return clamp(mix(c,vec3(dot(c,vec3(.3,.6,.1))),smoothstep(.82,1.05,m)*.25),0.,1.); }`;
sub('tonemapping_pars_fragment', 'vec3 CustomToneMapping( vec3 color ) { return color; }', FILM + 'vec3 CustomToneMapping( vec3 color ) { return filmic(color*toneMappingExposure); }');
for (const k in THREE.ShaderLib) if (THREE.ShaderLib[k].fragmentShader.includes('fog_pars_fragment')) Object.assign(THREE.ShaderLib[k].uniforms, U);

// ---------- the three skies (made by art/sky.c)
let SK = null; const imgs = {};
export async function loadSky(phone, first) {
  SK = await (await fetch('./sky.json')).json(); for (const k in SK) { const b = atob(SK[k].lut), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); SK[k].data = new Uint16Array(u.buffer); }
  SK.phone = phone; if (SK[first]) cloudImage(first);
}
const cloudImage = k => imgs[k] ||= picture(`./clouds_${k}.webp`, SK.phone).then(i => { if (!i || !SK.phone) return i; const c = document.createElement('canvas'); c.width = 2048; c.height = i.height * 2048 / i.width; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return c; });
// art direction on top of the computed skies. sky: colour of the open sky high up, sun and cloud: tints, fill: strength of the sky light and how grey it is, ex: exposure
const LOOK = {
  day: { sky: [1.02, 1.2, 1.42], sun: [1, 1.01, 1.06], cloud: [1, 1, 1.02], fill: 1.42, grey: .55, ex: .88, lamps: 0, add: 1 },
  sunset: { sky: [1.02, 1.05, 1.1], sun: [1, 1.13, 1.75], cloud: [.92, .96, 1.5], fill: 2.9, grey: .25, ex: .98, lamps: .4, add: 1 },
  night: { sky: [1.25, .98, .68], sun: [.66, .66, .66], cloud: [.42, .42, .40], fill: 1.0, grey: .3, ex: 2.6, lamps: 1.45, add: 2.2 },
};
// time of day k: fills every shared value; resolves when the clouds are in
export function useSky(k, probe) {
  const s = SK[k], t = s.tint, K = LOOK[k]; for (let i = 0; i < LUT * LUT; i++) for (let c = 0, hi = Math.min(1, i / LUT / LUT / .4); c < 3; c++) skyData[i * 4 + c] = THREE.DataUtils.toHalfFloat(THREE.DataUtils.fromHalfFloat(s.data[i * 3 + c]) * t[c] * (1 + (K.sky[c] - 1) * hi) + K.add * s.add[c] * Math.exp(-Math.floor(i / LUT) / 34)); skyTex.needsUpdate = true;
  U.gSun.value.set(...s.dir); U.gSunC.value.set(...s.sun.map((v, c) => v * t[c] * K.sun[c])); U.gAir.value.x = s.air; U.gAir.value.y = s.night; U.gAir.value.w = 0; U.gPeak.value.set(...t.map((v, c) => s.peak * v * K.cloud[c]), 1); U.gLampR.value.w = K.lamps;
  probe.sh.coefficients.forEach((v, i) => { const q = s.sh[i].map((q, c) => q * t[c] * K.fill), l = q[0] * .3 + q[1] * .59 + q[2] * .11; v.set(...q.map(x => x + (l - x) * K.grey)); });
  return cloudImage(k).then(i => { if (!i || useSky.k !== k) return false; cloudTex.image = i; cloudTex.needsUpdate = true; U.gAir.value.w = 1; return true; });
}
export const sky = k => Object.assign(SK[k], { ex: LOOK[k].ex });
export function groundMap(W) { groundTex.image = { data: W.H, width: W.nx, height: W.nz }; groundTex.format = THREE.RedFormat; groundTex.type = THREE.FloatType; groundTex.minFilter = groundTex.magFilter = THREE.NearestFilter; groundTex.needsUpdate = true; U.gGrid.value.set(W.gx0 - W.G / 2, W.gz0 - W.G / 2, 1 / (W.nx * W.G), 1 / (W.nz * W.G)); }

// ---------- sun shadows
const UP = new THREE.Vector3(0, 1, 0), R = new THREE.Vector3(), Q = new THREE.Vector3();
export class Sun {
  constructor(scene) {
    this.l = [0, 1, 2].map(i => { const l = new THREE.DirectionalLight(0xffffff, 1); l.castShadow = true; Object.assign(l.shadow.camera, { near: 5, far: 1400 }); l.shadow.autoUpdate = false; scene.add(l, l.target); return l; }); this.frame = 0; this.pace = 2; this.at = new THREE.Vector3(1e9, 0, 0);
  }
  // sizes in pixels per map, half widths in metres
  set(on, px, half) { this.half = half; this.l.forEach((l, i) => { l.visible = i === 0 || on && !!half[i]; l.castShadow = on && !!half[i]; const s = l.shadow; if (half[i]) { Object.assign(s.camera, { left: -half[i], right: half[i], top: half[i], bottom: -half[i] }); s.camera.updateProjectionMatrix(); s.bias = -[.00012, .0002, .0005][i]; s.normalBias = [.018, .05, .22][i] * (half[i] / [24, 85, 330][i]) * 2048 / px[i] * 1; } if (on && px[i] && (!s.map || s.mapSize.x !== px[i])) { s.mapSize.set(px[i], px[i]); s.map?.dispose(); const d = DEEP[i]; d.type = px[i] > 1024 ? THREE.UnsignedIntType : THREE.UnsignedShortType; d.image = { width: px[i], height: px[i] }; d.needsUpdate = true; s.map = new THREE.WebGLRenderTarget(px[i], px[i], { format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: d }); } }); this.at.x = 1e9; }
  color(dir, c) { this.dir = dir; this.l.forEach(l => { l.color.setRGB(c.x, c.y, c.z); }); this.at.x = 1e9; }
  // x, y, z: where the player is; fx, fz: where they look; wide: metres to cover (bird's eye)
  update(x, y, z, fx, fz, wide = 0) {
    this.frame++; R.crossVectors(UP, this.dir).normalize(); Q.crossVectors(this.dir, R); const far = Math.hypot(x - this.at.x, z - this.at.z) > 24 || this.frame % 40 === 0, jump = Math.hypot(x - (this.px ?? 1e9), z - this.pz) > 12; this.px = x; this.pz = z;
    // the middle map about 30 times a second, however fast the screen is
    const t = performance.now(), mid = jump || this.frame % this.pace === 0 && (this.pace === 1 || t - (this.t ?? 0) > 28); if (mid) this.t = t;
    this.l.forEach((l, i) => { if (!l.castShadow && i) return; if (!wide && (i === 2 && !far || i === 1 && !mid)) return; let h = this.half[i] || 60; if (wide) { h = [wide * .5, wide, wide * 1.7][i]; } const c = l.shadow.camera; if (Math.abs(c.right - h) > .01) { Object.assign(c, { left: -h, right: h, top: h, bottom: -h }); c.updateProjectionMatrix(); const s = l.shadow, k = [.018, .05, .22][i] * h / [24, 85, 330][i] * 2048 / s.mapSize.x; s.normalBias = wide ? Math.max(k, 2.4 * h / s.mapSize.x) : k; s.bias = wide ? -.0007 : -[.00012, .0002, .0005][i]; }
      const o = wide ? 0 : h * .62, X = x + fx * o, Z = z + fz * o, px = l.shadow.mapSize.x, t = 2 * h / px, a = Math.round((X * R.x + y * R.y + Z * R.z) / t) * t, b = Math.round((X * Q.x + y * Q.y + Z * Q.z) / t) * t, d = X * this.dir.x + y * this.dir.y + Z * this.dir.z;
      l.target.position.set(0, 0, 0).addScaledVector(R, a).addScaledVector(Q, b).addScaledVector(this.dir, d); l.position.copy(l.target.position).addScaledVector(this.dir, 700); l.shadow.needsUpdate = l.castShadow; });
    if (far) this.at.set(x, y, z);
  }
}

// ---------- the sky itself
export function dome() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(6000, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...U, disc: { value: 1 } }, vertexShader: 'varying vec3 d;void main(){d=(modelMatrix*vec4(position,0.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.9999999;}',
    fragmentShader: 'varying vec3 d;uniform float disc;' + SKYF + `float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    void main(){ vec3 v=normalize(d); vec3 c=skyL(vec3(v.x,max(v.y,.003),v.z)); vec4 q=cloudL(v); float s=dot(v,gSun);
     if(disc>.5){ float a=acos(clamp(s,-1.,1.)); if(gAir.y<.5){ c+=gSunC*smoothstep(.0062,.0048,a)*26.; c+=gSunC*(.055*exp(-a*26.)+.012*exp(-a*7.)); } else { float r=a/.0105; if(r<1.2){ vec3 R=normalize(cross(vec3(0.,1.,0.),gSun)),Q=cross(gSun,R); vec2 p=vec2(dot(v,R),dot(v,Q))*170.; float m=.78+.22*sin(p.x*3.1+1.)*sin(p.y*2.7+.4)+.12*sin(p.x*7.+p.y*5.); c=mix(c,vec3(1.,.96,.86)*2.2*m,smoothstep(1.02,.96,r)); } c+=vec3(.5,.6,.8)*(.10*exp(-a*30.)+.02*exp(-a*6.));
       vec3 g3=v*190.; vec3 id=floor(g3); float r1=h(id.xy+id.z*17.),r2=h(id.yz+id.x*31.); if(r1>.985){ vec3 o=fract(g3)-.5-(vec3(r2,fract(r2*17.),fract(r2*91.))-.5)*.6; float b=pow(r2,6.)*1.6+.06; c+=mix(vec3(.8,.88,1.),vec3(1.,.85,.7),fract(r1*977.))*b*smoothstep(.16,.0,length(o))*smoothstep(.02,.25,v.y); } } }
     c=c*(1.-q.a)+q.rgb; if(v.y<0.)c=mix(c,skyL(vec3(v.x,.003,v.z)),1.); gl_FragColor=vec4(c,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }` }));
  m.renderOrder = 3; m.frustumCulled = false; return m;
}

// ---------- street lamps: every lamp near the player is drawn as a soft spot into one picture seen from above
export class Lamps {
  constructor(list, shops) {
    const q = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), V = 'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}';
    const mat = f => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: f, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false, transparent: true, toneMapped: false });
    this.list = list; this.shops = shops; this.a = new THREE.InstancedMesh(q, mat('varying vec2 p;void main(){float r=length(p)*26.,w=1.-smoothstep(12.,26.,r);float e=w*340./pow(r*r+49.,1.5)*7.*.115;vec2 d=-p*26./sqrt(r*r+49.);gl_FragColor=vec4(e,e*d,0.);}'), 4000); this.b = new THREE.InstancedMesh(q, mat('varying vec2 p;void main(){vec2 k=1.-abs(p);float e=smoothstep(0.,.5,k.x)*smoothstep(0.,.9,k.y);gl_FragColor=vec4(0.,0.,0.,e*e*.9);}'), 2000);
    this.s = new THREE.Scene(); this.s.add(this.a, this.b); this.a.frustumCulled = this.b.frustumCulled = false; this.c = new THREE.OrthographicCamera(-180, 180, 180, -180, 1, 100); this.c.up.set(0, 0, -1); this.x = 1e9; this.z = 0; this.R = 180;
  }
  update(r, x, z, R = 180) {   // R: half width of the picture in metres
    if (U.gAir.value.y < .2 || R === this.R && Math.hypot(x - this.x, z - this.z) < R / 10) return; Object.assign(this.c, { left: -R, right: R, top: R, bottom: -R }); this.c.updateProjectionMatrix(); this.R = R; this.x = x; this.z = z; const M = new THREE.Matrix4(), e = new THREE.Euler(), k = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(); let n = 0;
    for (const l of this.list) if (n < 4000 && Math.abs(l[0] - x) < R + 26 && Math.abs(l[1] - z) < R + 26) this.a.setMatrixAt(n++, M.compose(p.set(l[0] - Math.sin(l[2]) * 1.95, 0, l[1] - Math.cos(l[2]) * 1.95), k.identity(), s.set(26, 1, 26))); this.a.count = n; this.a.instanceMatrix.needsUpdate = true; n = 0;
    for (const [a, b] of this.shops) { const X = (a[0] + b[0]) / 2, Z = (a[1] + b[1]) / 2; if (n > 1999 || Math.abs(X - x) > R + 10 || Math.abs(Z - z) > R + 10) continue; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); this.b.setMatrixAt(n++, M.compose(p.set(X, 0, Z), k.setFromEuler(e.set(0, -Math.atan2(b[1] - a[1], b[0] - a[0]), 0)), s.set(l / 2 + 1, 1, 6))); } this.b.count = n; this.b.instanceMatrix.needsUpdate = true;
    this.c.position.set(x, 50, z); this.c.lookAt(x, 0, z); this.c.updateMatrixWorld(); const t = r.getRenderTarget(), cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(), sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(lampRT); r.setClearColor(0, 0); r.clear(); r.render(this.s, this.c); r.setRenderTarget(t); r.setClearColor(cc, ca); r.shadowMap.autoUpdate = sh; U.gLampR.value.x = x - R; U.gLampR.value.y = z - R; U.gLampR.value.z = .5 / R;
  }
}
