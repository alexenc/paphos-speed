// Seamless pictures for ground and walls (painted by art/textures.py), shared by all materials through patch() in world.js.
import * as THREE from './three.js';
const blank = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };
export const TEX = { tAsph: { value: blank(128, 128, 128) }, tSoil: { value: blank(150, 130, 100) }, tSoilN: { value: blank(128, 128, 128) }, tGrass: { value: blank(80, 110, 40) }, tWall: { value: blank(128, 128, 128) }, tNoise: { value: blank(128, 128, 128) }, tWater: { value: blank(128, 128, 128) } };
const FILES = { tAsph: 'asphalt', tSoil: 'soil', tSoilN: 'soil_n', tGrass: 'grass', tWall: 'wall', tNoise: 'noise', tWater: 'water' }, COLOUR = ['tSoil', 'tGrass'];
// a picture for the graphics card. A computer unpacks it on another core: with an <img> the page stands still for that when the picture is sent (0.7 s for all of them). null when it can't be had
const image = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
export const picture = (src, phone) => phone || !window.createImageBitmap ? image(src) : fetch(src).then(r => r.ok ? r.blob() : Promise.reject()).then(b => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).catch(() => image(src));
export const once = t => { t.onUpdate = () => { t.image?.close?.(); t.onUpdate = null; }; return t; };                     // sent once, its unpacked copy can go
export function loadTextures(phone) {
  return Promise.all(Object.entries(FILES).map(async ([k, f]) => { const i = await picture(`./tex/${f}.webp`, phone); if (!i) return; let s = i; if (phone && i.width > 512) { s = document.createElement('canvas'); s.width = s.height = 512; s.getContext('2d').drawImage(i, 0, 0, 512, 512); } const t = new THREE.Texture(s); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = phone ? 4 : 8; t.flipY = false; if (COLOUR.includes(k)) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; TEX[k].value = once(t); }));
}
export const TEXF = `uniform sampler2D tAsph,tSoil,tSoilN,tGrass,tWall,tNoise,tWater;
float h21(vec2 p){p=mod(p,431.);p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){return clamp((texture2D(tNoise,p*.13).r-.5)*1.25+.5,0.,1.);}
vec3 vn3(vec2 p){return texture2D(tNoise,p*.13).rgb;}
vec3 tilt(vec3 n,vec2 d){vec3 w=(vec4(n,0.)*viewMatrix).xyz;return normalize((viewMatrix*vec4(normalize(w+vec3(d.x,0.,d.y)),0.)).xyz);}
`;
