// Less bookkeeping for each picture. A frame is held up by one processor core, not by the graphics card: three.js walks through every object several times
// (places, picture, each shadow map) and sets up every draw. Here it is spared the work that changes nothing on the screen. Nothing looks different with it.
import * as THREE from 'three';

export const lean = { on: true, seen: 0 };                                // on: false draws the plain way, to compare (tests/lean.js)
const LONG = 26;                                                          // metres: how far beyond the edge of the picture something can stand and still throw its shadow into it
const P3 = new THREE.Vector3(), BALL = new THREE.Sphere(), VIEW = new THREE.Frustum(), M4 = new THREE.Matrix4(), plain = THREE.Object3D.prototype.updateMatrixWorld;

// ---------- one material, several versions
// three.js keeps one shader for each material and looks it up again whenever the next thing needs another one: a body with bones after a wall, or glass, which is drawn from behind and then
// from the front and counts as a changed material both times. A version is a view of the same material with a memory of its own, so nothing has to be looked up twice.
const views = new WeakMap();
function view(m, key, side) {
  let L = views.get(m); if (!L) { views.set(m, L = {}); m.addEventListener('dispose', () => { for (const k in L) L[k].dispatchEvent({ type: 'dispose' }); views.delete(m); }); }
  return L[key] ||= Object.create(m, { id: { value: new THREE.Material().id }, _listeners: { value: undefined, writable: true }, ...(side === undefined ? {} : { side: { value: side }, version: { value: 0, writable: true } }) });
}
let glass = null; const count = new WeakMap(), first = new WeakMap();
const kind = o => o.isSkinnedMesh ? 'bones' : o.isInstancedMesh ? o.instanceColor ? 'tinted' : 'many' : o.isBatchedMesh ? 'cells' : 'one';
THREE.Material.prototype.onBeforeRender = function () { glass = this.transparent && this.side === THREE.DoubleSide && !this.forceSinglePass ? this : null; };     // three.js asks this just before it draws

// ---------- places
// what is hidden needs no place until it is shown, and people out of sight need no bones
function place(o, force) {
  if (o.updateMatrixWorld !== plain) { if (o.isSkinnedMesh) { if (o.matrixAutoUpdate) o.updateMatrix(); o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); o.matrixWorldNeedsUpdate = false; if (o.bindMode === THREE.AttachedBindMode) o.bindMatrixInverse.copy(o.matrixWorld).invert(); force = true; } else return o.updateMatrixWorld(force); }
  else { if (o.matrixAutoUpdate) o.updateMatrix(); if (o.matrixWorldNeedsUpdate || force) { if (o.matrixWorldAutoUpdate) o.parent ? o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix) : o.matrixWorld.copy(o.matrix); o.matrixWorldNeedsUpdate = false; force = true; } }
  const L = o.children; for (let i = 0; i < L.length; i++) { const c = L[i]; if (c.visible || !c.matrixAutoUpdate) place(c, force); }
}

// ---------- light
// a shader keeps what it was sent, but three.js sends it all lights and shadow maps' places again each time it comes back to it. Within one picture they are always the same
const LIGHTS = new Set(['directionalShadowMatrix', 'spotLightMatrix', 'pointShadowMatrix', 'lightProbe']), known = new WeakSet(); let turn = 0;
function once(program) {
  known.add(program); for (const u of program.getUniforms().seq) if (LIGHTS.has(u.id.replace(/\[0\]$/, ''))) { const send = u.setValue; let sent = -1; u.setValue = function (gl, v, t) { if (sent === turn && lean.on) return; sent = turn; send.call(this, gl, v, t); }; }
}

// ---------- what a picture and a shadow map have to look at
// userData.reach: how far something stretches from its own place, in metres. Single meshes answer for themselves; groups without it are always looked through
// userData.ball: the same for a group that never moves, worked out once by still(). dot: how large something of a metre at a metre's distance is in the picture, in half pixels; what is smaller than one pixel stays away
export function still(g) { g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g).getBoundingSphere(new THREE.Sphere()); b.radius += .5; g.userData.ball = b; return g; }
let dot = 0; const EYE = new THREE.Vector3(), seen = (F, more) => { if (dot && BALL.radius * dot < BALL.center.distanceTo(EYE)) return false; BALL.radius += more; return F.intersectsSphere(BALL); };
const near = (o, F, more) => { let r = o.userData.reach; if (o.userData.ball) { BALL.copy(o.userData.ball); return seen(F, more); } if (r === undefined) { if (!o.isMesh || o.children.length || !o.frustumCulled || !o.matrixAutoUpdate || o.isInstancedMesh || o.isBatchedMesh || o.isSkinnedMesh) return true; const b = o.geometry.boundingSphere; if (!b) return true; if (o.quaternion.w === 1) { BALL.center.copy(b.center).multiply(o.scale).add(o.position); BALL.radius = b.radius * Math.max(o.scale.x, o.scale.y, o.scale.z); return seen(F, more); } r = (b.center.length() + b.radius) * o.scale.length(); } BALL.center.copy(o.position); BALL.radius = r; return seen(F, more); };
export function setup(R, scene) {
  const draw = R.render, direct = R.renderBufferDirect, shadows = R.shadowMap.render, list = [], casters = [], props = R.properties; let inside = false, F = null;
  // solid things in the order of their shaders, so that each shader is taken up once
  const shader = q => { if (q.turn !== turn) { q.turn = turn; const m = q.material, f = first.get(m), k = kind(q.object); q.shader = props.get(f === undefined || f === k ? m : view(m, k)).currentProgram?.id ?? 0; } return q.shader; };
  R.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || lean.on && shader(a) - shader(b) || a.material.id - b.material.id || a.z - b.z || a.id - b.id);
  // stands in for the scene while a shadow map is drawn: only what throws shadows, and only near that map
  const stage = { visible: true, layers: scene.layers, get children() { const S = F.getFrustum(), wide = F.camera.top > 120; casters.length = 0; for (let i = 0; i < list.length; i++) { const o = list[i]; if (o.isLight || !o.castShadow && !o.children.length || wide && o.userData.small || !near(o, S, 1) || o.onBeforeShadow.crowd && !o.onBeforeShadow.crowd.any(F.camera)) continue; casters.push(o); } return casters; } };
  R.shadowMap.render = function (lights, s, cam) {
    if (!lean.on || !inside || s !== scene) return shadows.call(this, lights, s, cam); if (!this.enabled || !this.autoUpdate && !this.needsUpdate) return;
    for (const l of lights) if (l.shadow.autoUpdate || l.shadow.needsUpdate) { F = l.shadow; shadows.call(this, [l], stage, cam); }
  };
  R.render = function (s, cam) { turn++; try { picture.call(this, s, cam); } finally { turn++; } };
  function picture(s, cam) {
    if (!lean.on || s !== scene || inside) return draw.call(this, s, cam);
    if (cam.parent === null) cam.updateMatrixWorld(); VIEW.setFromProjectionMatrix(M4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const all = scene.children, auto = scene.matrixWorldAutoUpdate;
    dot = cam.isPerspectiveCamera ? cam.projectionMatrix.elements[5] * (R.getRenderTarget()?.height || R.domElement.height) : 0; EYE.setFromMatrixPosition(cam.matrixWorld);
    list.length = 0; for (let i = 0; i < all.length; i++) { const o = all[i]; if (!o.visible) continue; if (!(o.userData.seen = near(o, VIEW, LONG)) || !o.castShadow && o.onBeforeShadow.crowd && !o.onBeforeShadow.crowd.any(cam)) continue; list.push(o); } dot = 0;
    if (scene.matrixAutoUpdate) scene.updateMatrix(); const moved = scene.matrixWorldNeedsUpdate && !scene.matrixWorld.equals(scene.matrix); if (moved) scene.matrixWorld.copy(scene.matrix); scene.matrixWorldNeedsUpdate = false;
    for (let i = 0; i < list.length; i++) place(list[i], moved); lean.seen = list.length; scene.children = list; scene.matrixWorldAutoUpdate = false; inside = true;
    try { draw.call(this, s, cam); } finally { scene.children = all; scene.matrixWorldAutoUpdate = auto; inside = false; }
  }
  R.renderBufferDirect = function (cam, s, g, m, o, part) {
    if (lean.on) {
      if (m === glass && m.side !== THREE.DoubleSide) {                   // the back, then the front of a pane. three.js counts both as a change; anything beyond that is a real one
        const back = m.side === THREE.BackSide, v = view(m, back ? 'back' : 'front', m.side); if (back) { const c = count.get(m); if (c !== undefined && m.version !== c + 1) { v.version++; view(m, 'front', THREE.FrontSide).version++; } count.set(m, m.version + 1); }
        m = v;
      } else { const k = kind(o), f = first.get(m); if (f === undefined) first.set(m, k); else if (f !== k) m = view(m, k); }
    }
    direct.call(this, cam, s, g, m, o, part); const P = props.get(m).currentProgram; if (P && !known.has(P)) once(P);
  };
}

// ---------- fewer pieces
// A car has some hundred parts, and most differ only in plain colour, roughness and shine. Those go into the corners of the model, so that everything that never moves against each other is one draw.
// Kept as it is: what the car holds on to (paint, lamps, mirrors), and whatever changes when it is steered, braked or lit
const done = new Map(), KINDS = ['castShadow', 'receiveShadow', 'renderOrder'], MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap', 'aoMap', 'bumpMap', 'envMap', 'lightMap', 'displacementMap'];
const flat = q => q.type === 'MeshStandardMaterial' && !q.name && !q.transparent && !q.alphaTest && !q.emissive.getHex() && !q.vertexColors && !MAPS.some(k => q[k]);
const box = o => { o.geometry.boundingBox || o.geometry.computeBoundingBox(); return o.geometry.boundingBox; };
export function fewer(m) {
  if (!lean.on) return; const held = new Set(), all = [], mats = new Set(), pot = new Map(), spins = new Set((m.wheels || []).map(w => w.spin));
  (function hold(v, d) { if (!v || typeof v !== 'object' || d > 3 || ArrayBuffer.isView(v)) return; if (v.isMaterial || v.isMesh) held.add(v); if (v.isMaterial || v.isObject3D || v.isTexture || v.isBufferGeometry) return; for (const k in v) hold(v[k], d + 1); })(m, 0);
  m.group.traverse(o => { all.push(o); if (o.material) for (const q of [].concat(o.material)) mats.add(q); });
  const place = o => [o.visible, ...o.position, ...o.quaternion, ...o.scale].join(), look = q => [q.color?.getHex(), q.emissive?.getHex(), q.emissiveIntensity, q.roughness, q.metalness, q.opacity].join();
  const was = all.map(o => [o, place(o), o.visible, o.position.clone(), o.quaternion.clone(), o.scale.clone()]), had = [...mats].map(q => [q, look(q), q.color?.clone(), q.emissiveIntensity]);
  if (m.pose) for (const on of [true, false]) { m.pose({ spin: 1, steer: .3, rpm: 4000, speed: 20, boost: .5, gear: 2, vx: 20 }, { wheel: 1, brake: on, lights: on, hand: on, gear: on ? 3 : 1, inside: !on, still: true }); for (const q of was) if (place(q[0]) !== q[1]) held.add(q[0]); for (const q of had) if (look(q[0]) !== q[1]) held.add(q[0]); }
  if (m.pose) for (let i = 0; i < 2; i++) m.pose({ spin: 0, steer: 0, rpm: 0, speed: 0, boost: 0, gear: 0, vx: 0 }, { wheel: 0, gear: 0, inside: true, still: true });      // the needles back to zero; dials are painted every other time
  for (const [o, , v, p, r, s] of was) { o.visible = v; o.position.copy(p); o.quaternion.copy(r); o.scale.copy(s); } for (const [q, , c, e] of had) { if (c) q.color.copy(c); if (e !== undefined) q.emissiveIntensity = e; }
  for (const g of all) {
    if (g.isMesh || !g.children.length) continue; let same = () => 0;
    if (spins.has(g)) { let R = 0; for (const o of g.children) if (o.isMesh) R = Math.max(R, box(o).max.y); same = o => box(o).max.y >= R * .95 ? o.uuid : box(o).max.x + o.position.x > .03; }          // other rims take the place of some of these, by their size (dress.js)
    else if (g === m.body) same = o => { o.updateMatrix(); return o.matrix.elements.every((v, i) => Math.abs(v - (i % 5 ? 0 : 1)) < 1e-6) ? 0 : o.uuid; }, same.front = -1;                                             // a bigger wing cuts into these, piece by piece
    join(g, same, held, pot);
  }
}
function join(group, same, held, pot) {
  const by = new Map(); for (const o of group.children) {
    const m = o.material; if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || o.children.length || !o.visible || held.has(o) || Array.isArray(m) || m.transparent && (m.map || same.front === undefined || box(o).max.z + o.position.z > same.front) || m.name === 'mirror' || Object.keys(o.userData).length || Object.keys(o.geometry.morphAttributes).length) continue;
    const k = [flat(m) && !held.has(m) ? ['flat', m.side, m.envMapIntensity, m.flatShading, m.polygonOffset, m.depthWrite, m.customProgramCacheKey()].join() : m.uuid, ...KINDS.map(q => o[q]), same(o)].join('|'); (by.get(k) || by.set(k, []).get(k)).push(o);
  }
  for (const [k, L] of by) {
    if (L.length < 2) continue; for (const o of L) o.updateMatrix(); if (L.some(o => o.matrix.determinant() < 0)) continue; const mix = L.some(o => o.material !== L[0].material);
    const id = L.map(o => o.geometry.uuid + o.material.uuid + o.matrix.elements.map(v => v.toFixed(4))).join(); let g = done.get(id); if (!g) { g = joined(L, mix); if (!g) continue; done.set(id, g); g.addEventListener('dispose', () => done.delete(id)); }
    let q = L[0].material; if (mix) { const n = k.split('|')[0]; q = pot.get(n); if (!q) pot.set(n, q = mixed(L[0].material)); }
    const m = new THREE.Mesh(g, q); for (const n of KINDS) m[n] = L[0][n]; for (const o of L) o.removeFromParent(); group.add(m);
  }
}
// the same for parts of one material that were just made (dress.js). Answers the new mesh, or nothing if they don't fit together
export function together(L) { if (!lean.on || L.length < 2) return null; for (const o of L) o.updateMatrix(); if (L.some(o => o.matrix.determinant() < 0 || o.geometry.morphAttributes.position)) return null; const g = joined(L, false); if (!g) return null; const m = new THREE.Mesh(g, L[0].material); for (const n of KINDS) m[n] = L[0][n]; return m; }
// colour in three numbers of aMix, roughness and shine packed into the fourth
function mixed(m) {
  const q = m.clone(), own = m.onBeforeCompile, key = m.customProgramCacheKey() + 'mix'; q.color.set(0xffffff); q.defines = { ...m.defines };
  q.onBeforeCompile = (s, r) => { own.call(m, s, r); s.vertexShader = 'attribute vec4 aMix;varying vec3 vMix;varying vec2 vMixR;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float k=floor(aMix.w*65535.+.5),a=floor(k/256.); vMix=aMix.rgb; vMixR=vec2(a,k-a*256.)/255.; }');
    s.fragmentShader = 'varying vec3 vMix;varying vec2 vMixR;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=vMix;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=vMixR.x;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=vMixR.y;'); };
  q.customProgramCacheKey = () => key; return q;
}
function joined(L, mix) {
  const kinds = {}; let nv = 0, ni = 0; for (const { geometry: g } of L) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; for (const k in g.attributes) { const a = g.attributes[k], q = kinds[k] ||= a; if (a.isInterleavedBufferAttribute || !a.array || q.itemSize !== a.itemSize || q.normalized !== a.normalized || q.array.constructor !== a.array.constructor) return null; } }
  if (mix) { delete kinds.uv; delete kinds.color; }
  const G = new THREE.BufferGeometry(), A = {}, I = new (nv > 65535 ? Uint32Array : Uint16Array)(ni), N = new THREE.Matrix3(), C = mix && new Uint16Array(nv * 4); let v0 = 0, i0 = 0;
  for (const k in kinds) { const q = kinds[k], w = q.itemSize, a = A[k] = new THREE.BufferAttribute(new q.array.constructor(nv * w), w, q.normalized); if (w === 4) for (let i = 3; i < a.array.length; i += 4) a.array[i] = q.normalized ? { Int16Array: 32767, Int8Array: 127, Uint8Array: 255, Uint16Array: 65535 }[q.array.constructor.name] : 1; G.setAttribute(k, a); }        // what a part never had reads as 0, 0, 0, 1, as the graphics card does it
  for (const o of L) {
    const g = o.geometry, n = g.attributes.position.count, ix = g.index, m = ix ? ix.count : n; for (const k in A) if (g.attributes[k]) A[k].array.set(g.attributes[k].array.subarray(0, n * A[k].itemSize), v0 * A[k].itemSize); N.getNormalMatrix(o.matrix);
    for (let i = v0; i < v0 + n; i++) { P3.fromBufferAttribute(A.position, i).applyMatrix4(o.matrix); A.position.setXYZ(i, P3.x, P3.y, P3.z); if (g.attributes.normal) { P3.fromBufferAttribute(A.normal, i).applyMatrix3(N).normalize(); A.normal.setXYZ(i, P3.x, P3.y, P3.z); } }
    if (mix) { const q = o.material, u = v => Math.round(Math.max(0, Math.min(1, v)) * 65535), b = v => Math.round(Math.max(0, Math.min(1, v)) * 255), r = u(q.color.r), s = u(q.color.g), t = u(q.color.b), w = b(q.roughness) * 256 + b(q.metalness); for (let i = v0 * 4; i < (v0 + n) * 4; i += 4) { C[i] = r; C[i + 1] = s; C[i + 2] = t; C[i + 3] = w; } }
    for (let i = 0; i < m; i++) I[i0 + i] = (ix ? ix.getX(i) : i) + v0; v0 += n; i0 += m;
  }
  if (mix) G.setAttribute('aMix', new THREE.BufferAttribute(C, 4, true)); G.setIndex(new THREE.BufferAttribute(I, 1)); if (L.some(o => o.geometry.userData.soil)) G.userData.soil = L[0].geometry.userData.soil || 'joined'; return G;
}
