// Loading with progress, model cache and prop cloning.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

export const BASE = new URL('../', import.meta.url).href;

// Geometry in float, with the node transform applied. Packed files store quantised integers plus a scale on the node.
export function bakeGeometry(mesh, extra) {
  const s = mesh.geometry, g = new THREE.BufferGeometry(); if (s.index) g.setIndex(s.index);
  for (const n in s.attributes) { const a = s.attributes[n]; if (n === 'color') { g.setAttribute(n, a); continue; } const o = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) o[i * a.itemSize + k] = a.getComponent(i, k); g.setAttribute(n, new THREE.BufferAttribute(o, a.itemSize)); }
  mesh.updateWorldMatrix(true, false); g.applyMatrix4(mesh.matrixWorld); if (extra) g.applyMatrix4(extra); return g;
}

// Reduces a texture before upload. Colour maps keep the most detail and roughness the least; see `maps` in render.js.
async function shrink(t, max) {
  const im = t.image, s = im && max / Math.max(im.width, im.height); if (!im || s >= 1) return t;
  try { t.image = await createImageBitmap(im, { resizeWidth: Math.round(im.width * s), resizeHeight: Math.round(im.height * s), resizeQuality: 'medium', premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: t.flipY ? 'flipY' : 'none' }); if (t.flipY) t.flipY = false; t.needsUpdate = true; im.close?.(); } catch { /* keep the full size */ }
  return t;
}

export class Assets {
  constructor(G) {
    this.G = G; this.gltf = new GLTFLoader(); this.gltf.setMeshoptDecoder(MeshoptDecoder); this.cache = new Map(); this.done = 0; this.queued = 0; this.onProgress = null; this.missing = new Set(); this.manifest = {}; this.weight = 0;
  }
  _tick(p, w = 1) { this.queued += w; const f = () => { this.done += w; this.onProgress?.(this.done / Math.max(this.queued, this.expect || 1)); }; p.then(f, f); return p; }
  image(path) { return this._tick(new Promise((ok, no) => { const i = new Image(); i.decoding = 'async'; i.onload = () => (i.decode ? i.decode().then(() => ok(i), () => ok(i)) : ok(i)); i.onerror = () => no(new Error('image ' + path)); i.src = BASE + path; })); }
  async bin(path) { return this._tick(fetch(BASE + path).then(r => { if (!r.ok) throw new Error(path + ' ' + r.status); return r.arrayBuffer(); })); }
  async json(path) { const r = await fetch(BASE + path); if (!r.ok) throw new Error(path + ' ' + r.status); return r.json(); }
  glb(path) { let p = this.cache.get(path); if (!p) { p = this._tick(this.gltf.loadAsync(BASE + path).then(async g => { g.scene.updateMatrixWorld(true); const mats = new Set(); g.scene.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; const m = o.material; for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) m[k].anisotropy = this.G.level.aniso; if (m.transparent) { m.depthWrite = false; o.castShadow = false; } mats.add(m); } });
    const small = path.includes('/props/') && new THREE.Box3().setFromObject(g.scene).getSize(new THREE.Vector3()).length() < 1.3; const lim = this.G.level.maps.map(v => (small ? Math.max(256, v / 2) : v)), by = new Map(); for (const m of mats) for (const [k, l] of [['roughnessMap', lim[2]], ['metalnessMap', lim[2]], ['aoMap', lim[2]], ['normalMap', lim[1]], ['map', lim[0]], ['emissiveMap', lim[0]]]) if (m[k]) by.set(m[k].source, [m[k], l]);
    const sources = new Map(); await Promise.all([...by].map(async ([s, [t, l]]) => { const c = t.clone(); await shrink(c, l); sources.set(s, c.source); })); for (const m of mats) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) if (m[k] && sources.has(m[k].source)) { m[k].source = sources.get(m[k].source); m[k].needsUpdate = true; } return g; }), 2); this.cache.set(path, p); } return p; }

  // A tiling building material: colour, normal and roughness from assets/world/tex.
  async surface(name, { repeat = 1, color = 0xffffff, metalness = 0, normal = 1, roughness = 1 } = {}) {
    const l = async (s, srgb) => { const key = 'tex:' + name + s; let t = this.cache.get(key); if (!t) { t = this.image(`assets/world/tex/${name}_${s}.webp`).then(async im => { const t = new THREE.Texture(im); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = this.G.level.aniso; t.needsUpdate = true; return shrink(t, this.G.level.maps[s === 'd' ? 0 : s === 'n' ? 1 : 2]); }); this.cache.set(key, t); } return t; };
    const [d, n, r] = await Promise.all([l('d', true), l('n'), l('r')]); const m = new THREE.MeshStandardMaterial({ map: d, normalMap: n, roughnessMap: r, color, metalness, roughness }); m.normalScale.set(normal, normal); m.name = name; m.userData.repeat = repeat; return m;
  }

  async loadManifest() { try { this.manifest = await this.json('assets/props/props.json'); } catch { this.manifest = {}; } }
  names() { return Object.keys(this.manifest); }

  // Fresh copy of a prop. Geometry and materials are shared; pass {own:true} for private materials.
  async prop(name, { own = false } = {}) {
    const m = this.manifest[name] || { file: name + '.glb' }; let g;
    try { g = await this.glb('assets/props/' + m.file); } catch (e) {
      if (!this.missing.has(name)) { this.missing.add(name); console.warn('[island] prop not found, using a crate:', name); }
      const o = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(.5, .4, .4), new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: .8 })); b.position.y = .2; b.castShadow = b.receiveShadow = true; o.add(b); o.name = name; o.userData.size = new THREE.Vector3(.5, .4, .4); return o;
    }
    const src = m.node ? g.scene.getObjectByName(m.node) : g.scene; const o = new THREE.Group(); o.name = name; const c = cloneSkinned(src); c.position.x += m.x || 0; o.add(c);
    if (own) o.traverse(k => { if (k.isMesh) k.material = k.material.clone(); });
    o.updateMatrixWorld(true); o.userData.size = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()); return o;
  }
}
