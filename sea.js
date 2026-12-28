// The sea: water colour from the depth (guessed from the distance to the shore), waves in four sizes, the real sky mirrored in it,
// sun glitter, light nets on the sand and foam where the swell breaks.
import * as THREE from './three.js';
import { patch } from './world.js';

// distance to the nearest land, in metres, on a grid (P. Felzenszwalb and D. Huttenlocher, 2004)
function distances(land, w, h) {
  const INF = 1e12, D = new Float32Array(w * h), n = Math.max(w, h), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  const run = m => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < m; q++) { let s; do { const p = v[k]; s = (f[q] + q * q - f[p] - p * p) / (2 * q - 2 * p); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; } k = 0; for (let q = 0; q < m; q++) { while (z[k + 1] < q) k++; const p = v[k]; d[q] = (q - p) * (q - p) + f[p]; } };
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = land[(y * w + x) * 4] > 127 ? 0 : 1e9; run(h); for (let y = 0; y < h; y++) D[y * w + x] = d[y]; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = D[y * w + x]; run(w); for (let x = 0; x < w; x++) D[y * w + x] = Math.sqrt(d[x]); }
  return D;
}
// the rocky edge of the land: a weathered shelf that steps down into the water; an upright wall inside the harbour
function buildShore(scene, W, groundH, isLand) {
  const P = [], I = [], n2 = (x, z) => { const f = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }, i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, q = u * u * (3 - 2 * u), r = v * v * (3 - 2 * v); return (f(i, j) * (1 - q) + f(i + 1, j) * q) * (1 - r) + (f(i, j + 1) * (1 - q) + f(i + 1, j + 1) * q) * r; };
  const OFF = [-.6, .5, 1.5, 2.6, 3.8, 5.4, 7.6], add = (x, y, z) => { P.push(x, y, z); return P.length / 3 - 1; };
  for (const l of W.coast) { let last = null; for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = Math.max(1, Math.round(d / 1.7)); for (let k = i > 1 ? 1 : 0; k <= n; k++) {
    const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n, A = k === 0 && i > 1 ? l[i - 2] : a, B = k === n && i < l.length - 1 ? l[i + 1] : b, L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1; let nx = (B[1] - A[1]) / L, nz = -(B[0] - A[0]) / L; if (isLand(x + nx * 1.2, z + nz * 1.2) && !isLand(x - nx * 1.2, z - nz * 1.2)) { nx = -nx; nz = -nz; }
    const hb = Math.min(1, Math.max(0, 1.6 - Math.hypot((x + 990) / 130, (z - 1290) / 150) * 1.25)), k2 = 1 - (hb > .3 ? 1 : 0), g = groundH(x, z), row = OFF.map((o, m) => { const t = m / (OFF.length - 1), w = k2 ? o * (1 + .5 * (n2(x * .07, z * .07) - .4)) : o > .1 ? .02 + t * .05 : 0, X = x + nx * w, Z = z + nz * w, r = n2(X * .55, Z * .55) - .5, r2 = n2(X * 1.7 + 9, Z * 1.7) - .5, step = Math.max(0, (o + .6) / 8.2 - .10 * n2(x * .11 + 3, z * .11)); const y = m === 0 ? g + .02 : k2 ? Math.min(g + .22 * (r + .3), g + (-1.3 - g) * Math.min(1, step ** .62 * 1.05)) + (r * 1.15 + r2 * .55) * (m < 6 ? 1 : .3) : m === 1 ? g + .02 : g + (-2 - g) * (m - 1) / 5; return add(X + (k2 && m ? nz * r2 * .9 : 0), y, Z - (k2 && m ? nx * r2 * .9 : 0)); });
    if (last) for (let m = 0; m < row.length - 1; m++) I.push(last[m], last[m + 1], row[m + 1], last[m], row[m + 1], row[m]); last = row; } } }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); if (!W.phone) g = g.toNonIndexed(); g.computeVertexNormals(); { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); }
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, flatShading: !!W.phone }); m.userData.keep = true; m.userData.n = 'vec2 sn=texture2D(tSoilN,vW.xz*.31+vW.y*.2).rg-.5; normal=tilt(normal,-sn*1.6*smoothstep(60.,8.,length(cameraPosition-vW)));';
  patch(m, '', `vec3 a3=vn3(vW.xz*.16+vW.y*.3),b3=vn3(vec2(vW.x-vW.z,vW.y*2.2)*.9+vW.zx*.35),c3=vn3(vec2(vW.x+vW.z,vW.y*3.)*.8); vec3 s1=texture2D(tSoil,vec2(vW.x+vW.z,vW.y*1.6)*.23+vW.zx*.06).rgb; vec3 c=mix(vec3(.40,.33,.23),vec3(.26,.20,.135),smoothstep(.35,.65,a3.r))*(.55+.75*b3.r)*(.65+.55*c3.g); c=mix(c,c*s1/vec3(.30,.225,.13),.6); c*=1.-.32*smoothstep(.48,.76,b3.g); float wet=smoothstep(1.35,.45,vW.y+(b3.b-.5)*.9); c=mix(c,c*vec3(.30,.31,.28),wet); c=mix(c,vec3(.055,.065,.03),smoothstep(.75,.3,vW.y)*smoothstep(.45,.6,a3.g)*.8); diffuseColor.rgb=c;`);
  const me = new THREE.Mesh(g, m); me.castShadow = me.receiveShadow = true; me.userData.still = true; scene.add(me);
}
export function buildSea(scene, W, groundH, isLand) {
  buildShore(scene, W, groundH, isLand);
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const l of W.coast) for (const q of l) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); } x0 -= 300; x1 += 300; z0 -= 300; z1 += 300;
  const m = Math.max(W.phone ? 8 : 4, (x1 - x0) / 2048, (z1 - z0) / 2048), w = Math.ceil((x1 - x0) / m), h = Math.ceil((z1 - z0) / m), cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d', { willReadFrequently: true });
  c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.setTransform(1 / m, 0, 0, 1 / m, -x0 / m, -z0 / m); c.fillStyle = '#fff'; for (let j = 0; j < W.nz - 1; j++) for (let i = 0; i < W.nx - 1; i++) if (W.mask[j][i] === '1') c.fillRect(W.gx0 + i * W.G - .5, W.gz0 + j * W.G - .5, W.G + 1, W.G + 1);
  c.beginPath(); const t = W.coastTris; for (let i = 0; i < t.length; i += 6) { c.moveTo(t[i] / 10, t[i + 1] / 10); c.lineTo(t[i + 2] / 10, t[i + 3] / 10); c.lineTo(t[i + 4] / 10, t[i + 5] / 10); c.closePath(); } c.fill(); c.strokeStyle = '#fff'; c.lineWidth = m * .4; c.stroke();
  const D = distances(c.getImageData(0, 0, w, h).data, w, h), tex = new THREE.DataTexture(Uint8Array.from(D, v => Math.min(255, Math.sqrt(Math.max(0, v - .5) * m / 240) * 255)), w, h, THREE.RedFormat); tex.unpackAlignment = 1; tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true; cv.width = 1;
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff }); mat.userData.u = { uShore: { value: tex } };
  patch(mat, '', `vec2 w=vW.xz; vec3 E=cameraPosition-vW; float D=length(E); E/=D; vec2 su=(w-vec2(${x0.toFixed(1)},${z0.toFixed(1)}))/vec2(${(w * m).toFixed(1)},${(h * m).toFixed(1)}); float far=smoothstep(0.,.04,min(min(su.x,su.y),min(1.-su.x,1.-su.y))),sd=texture2D(uShore,su).r; sd=mix(240.,sd*sd*240.,far);
   float calm=smoothstep(1.,.72,length((w-vec2(-990.,1290.))/vec2(130.,150.))),T=uTime; vec3 n3=vn3(w*.045),n4=vn3(w*.35+T*.02);
   sd=max(0.,sd-(1.-calm)*4.);
   float shore=smoothstep(60.,4.,sd)*(1.-calm);
   // waves: slopes of four sizes that travel at their own speed, the small ones fade with distance
   vec2 a=texture2D(tWater,w/61.+vec2(.011,.016)*T).rg-.5,b=texture2D(tWater,(w.yx*vec2(1.,-1.))/23.+vec2(-.024,.03)*T).rg-.5,c=texture2D(tWater,w/7.3+vec2(.07,-.05)*T).rg-.5,e=texture2D(tWater,(w.yx*vec2(-1.,1.))/2.3+vec2(.11,.13)*T).rg-.5;
   float k1=1./(1.+D*.0022),k2=1./(1.+D*.010),k3=1./(1.+D*.035); float gust=.55+.9*smoothstep(.3,.7,vn(w*.012+T*.01)); vec2 sl=(a*.30+vec2(-b.y,b.x)*.34*k1+c*.36*k2*gust+vec2(e.y,-e.x)*.26*k3*gust)*mix(1.,.38,calm);
   // swell that turns towards the shore and breaks there
   vec2 px=vec2(${(m * 1.5 / (w * m)).toFixed(7)},0.),pz=vec2(0.,${(m * 1.5 / (h * m)).toFixed(7)}); float gx=texture2D(uShore,su+px).r-texture2D(uShore,su-px).r,gz=texture2D(uShore,su+pz).r-texture2D(uShore,su-pz).r; vec2 to=vec2(gx,gz); to/=max(length(to),1e-4);
   float wob=(n3.r-.5)*26.+(n3.g-.5)*9.,ph=(sd+wob)*.42+T*.95,cr=sin(ph),sw=smoothstep(75.,6.,sd)*(1.-calm); sl+=to*cos(ph)*.16*sw*k1;
   vec3 N=normalize(vec3(-sl.x,1.,-sl.y)); float nv=max(dot(N,E),0.);
   // under water: sand, then turquoise, then dark blue; dark fields of sea grass and rock
   float dep=.25+sd*.07+max(0.,sd-60.)*.05+calm*3.5; dep*=.7+.6*n3.b; float bed=smoothstep(.47,.60,vn3(w*.016+7.).r*.62+n3.g*.38)*smoothstep(8.,30.,sd)*(1.-calm); vec3 sand=mix(vec3(.50,.42,.29),vec3(.055,.065,.04),bed*.88);
   vec2 q=w*.42+(a+b)*.5; float net=texture2D(tWater,q*.21+T*.013,3.2).b-texture2D(tWater,q.yx*.17-T*.016,3.2).b; net=pow(1.-min(1.,abs(net)*6.),2.5)*smoothstep(.12,.6,gSun.y)*(1.-uNight);   // bent by the big waves only: the small ones would tear the light net into a maze
   sand*=.86+.8*net*exp(-dep*.5)*k2;
   float path=dep*(1.+1./max(.35,nv+.25)); vec3 tr=exp(-path*vec3(.48,.105,.080)); vec3 deep=mix(vec3(.004,.030,.066),vec3(.008,.078,.108),exp(-dep*.16)); deep=mix(deep,vec3(.012,.055,.06),calm*.7);
   vec3 body=sand*tr+deep*(1.-tr); body+=vec3(.0,.035,.035)*max(0.,cr)*sw;
   // foam: lines of breaking swell, lace that drifts behind them, and the edge at the rocks
   float lace=smoothstep(.42,.64,vn(w*.55+to*T*.12+n4.rg)*.55+vn(w*1.7-T*.05)*.45),fine=vn3(w*2.7+n4.gb*.6).g; float brk=smoothstep(.62,.98,cr+.25*(n4.r-.5))*smoothstep(30.,5.,sd+wob*.4)*smoothstep(.40,.60,n3.g+.10); float trail=smoothstep(-.9,.6,cr)*smoothstep(20.,2.,sd)*.55; float rim=smoothstep(4.2,.4,sd+(n4.g-.5)*5.+sin(T*.7+wob)*.8);
   vec2 fq=w*.9+to*T*.10+(n4.rg-.5)*1.6; float cell=abs(vn(fq)-.5)+.6*abs(vn(fq*2.3+3.1)-.5)+.35*abs(vn(fq*5.1+7.7)-.5),web=smoothstep(.26,.05,cell); float cov=clamp(brk*1.35+trail*lace*.55+rim*.95,0.,1.);
   float foam=clamp(smoothstep(1.-cov,1.35-cov*.75,web*.55+fine*.38+cov*.28)*smoothstep(0.,.12,cov)*mix(.75,1.,web),0.,1.)*(1.-calm*.93); foam=mix(foam,cov*(.35+.4*lace)*(1.-calm*.93),smoothstep(60.,260.,D));
   diffuseColor.rgb=mix(body,vec3(.80,.84,.86),foam*.92);
   // mirrored sky; far away the many small slopes lift the mirrored spot up the sky
   float rough=1.-k2; float F=.02+.98*pow(1.-max(nv,.02),5.)*(1.-.45*rough); vec3 R=reflect(-E,N); R.y=sqrt(R.y*R.y+.012)+.14*rough; R=normalize(R); vec3 mir=skyL(R)*(1.-.18*rough); { vec3 cd=normalize(R+vec3(0.,.02,0.)); vec2 cu=vec2(atan(cd.x,cd.z)*.1591549+.5,min(sqrt(cd.y)*.499,.485)+.008); float cb=2.8+1.4*rough; vec3 cl=textureLod(gCloud,cu,cb).rgb; vec4 cq=vec4(cl*cl*gPeak.rgb,textureLod(gCloud,cu+vec2(0.,.5),cb).r)*gAir.w; mir=mix(mir,min(cq.rgb,vec3(1.6))+mir*(1.-cq.a),.5*(1.-.8*rough)); }
   vec3 H=normalize(E+gSun); float nh=max(dot(N,H),0.),pw=mix(1500.,140.,rough); float gl=pow(nh,pw)*(pw+8.)*.0398*(.02+.98*pow(1.-max(dot(E,H),0.),5.)); vec3 wsea=(mir*F+gSunC*min(gl,14.)*max(gSun.y,.05))*(1.-foam*.85);`, '', 'uniform sampler2D uShore;', 'totalEmissiveRadiance+=wsea;');
  // cut into pieces, small ones over the town: across one 24 km triangle the depth of the water is off by half a metre, and rocks seem to float on it
  const cut = []; for (let v = -3500; v <= 3500; v += 250) cut.push(v); cut.unshift(-12000, -7000, -4700); cut.push(4700, 7000, 12000);
  const sg = new THREE.PlaneGeometry(1, 1, cut.length - 1, cut.length - 1).rotateX(-Math.PI / 2), sp = sg.attributes.position; for (let i = 0; i < sp.count; i++) sp.setXYZ(i, cut[i % cut.length], 0, cut[Math.floor(i / cut.length)]); sg.computeBoundingSphere();
  const sea = new THREE.Mesh(sg, mat); sea.receiveShadow = true; sea.renderOrder = 2.95; sea.position.set((W.x0 + W.x1) / 2, .25, (W.z0 + W.z1) / 2); scene.add(sea); return sea;
}
