// Trees, shrubs and rocks: many copies of a few scanned models, each copy picks one of three levels of detail.
import * as THREE from 'three';
import { foliageMaterial } from './chunks.js';

export class Scatter {
  constructor(G) { this.G = G; this.types = {}; this.last = new THREE.Vector3(1e9, 0, 0); this.q = new THREE.Quaternion(); this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4(); this.sp = new THREE.Sphere(); this.total = 0; }

  // gltf has nodes lod0, lod1, lod2. dist: distances where the next level starts; far: distance where it stops.
  add(name, gltf, list, { dist = [22, 55], far = 1e9, foliage = false, cast = true, sway = 1, shadowLod = 2, tint } = {}) {
    if (!list.length) return; const lods = []; const G = this.G;
    for (let L = 0; L < 3; L++) { const n = gltf.scene.getObjectByName('lod' + L); if (!n) break; const ms = []; n.traverse(m => { if (m.isMesh) ms.push(m); }); lods.push(ms); }
    const T = this.types[name] = { name, n: list.length, dist, far, lods: [], mats: new Float32Array(list.length * 16), pos: list, foliage };
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), Sc = new THREE.Vector3();
    const box = new THREE.Box3(); lods[0].forEach(m => { m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld)); }); T.r = box.getSize(P).length() * .5; T.cy = (box.min.y + box.max.y) / 2; T.box = box.clone();
    list.forEach((o, i) => { E.set(o.rx || 0, o.yaw || 0, o.rz || 0, 'YXZ'); Q.setFromEuler(E); const s = o.s || 1; M.compose(P.set(o.x, o.y, o.z), Q, Sc.set(s * (o.sx || 1), s * (o.sy || 1), s * (o.sz || 1))); M.toArray(T.mats, i * 16); o.m = M.clone(); o.r = T.r * Math.max(Sc.x, Sc.y, Sc.z); });
    const seen = new Map();
    const prep = m => { let k = seen.get(m.material); if (k) return k; k = m.material; if (tint) k.color.multiply(new THREE.Color(...tint)); if (foliage) { const leaf = k.name === 'leaf'; if (leaf) { k.side = THREE.DoubleSide; k.transparent = false; k.alphaTest = .38; k.roughness = .72; if (G.level.samples) { k.alphaToCoverage = true; k.defines = { ...(k.defines || {}), A2C: '' }; } if (k.map) k.map.anisotropy = 4; } foliageMaterial(k, { leaf, sway }); } else if (k.map) k.map.anisotropy = G.level.aniso; seen.set(m.material, k); return k; };
    lods.forEach((ms, L) => { T.lods.push(ms.map(m => { let g = m.geometry; if (!m.matrixWorld.equals(new THREE.Matrix4()) && L >= 0) { g = g.clone(); g.applyMatrix4(m.matrixWorld); } if (foliage && g.attributes.color) { g.setAttribute('aData', g.attributes.color); g.deleteAttribute('color'); }
      const mat = prep(m); mat.vertexColors = false; const im = new THREE.InstancedMesh(g, mat, list.length); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.count = 0; im.frustumCulled = false; im.castShadow = cast && L < 2; im.receiveShadow = true; im.raycast = () => {}; im.name = name + L; G.scene.add(im); return im; })); });
    if (cast) { const L = Math.min(shadowLod, lods.length - 1); T.lods[L].forEach(im => { const s = new THREE.InstancedMesh(im.geometry, im.material, list.length); s.instanceMatrix.array.set(T.mats); s.layers.set(1); s.castShadow = true; s.frustumCulled = false; s.raycast = () => {}; s.userData.noTop = !!foliage; G.scene.add(s); }); }
    this.total += list.length; return T;
  }

  update(cam, focus) {
    if (this.last.distanceToSquared(cam.position) < .09 && Math.abs(this.q.dot(cam.quaternion)) > .99996 && !this.dirty) return; this.dirty = false; this.last.copy(cam.position); this.q.copy(cam.quaternion);
    this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.fr.setFromProjectionMatrix(this.pm); const sp = this.sp, k = this.G.level.view, c = cam.position;
    for (const n in this.types) {
      const T = this.types[n], cnt = T.lods.map(() => 0);
      for (let i = 0; i < T.n; i++) { const o = T.pos[i], d = Math.hypot(o.x - c.x, o.y + T.cy - c.y, o.z - c.z) - o.r * .6; if (d > T.far * k) continue; const near = Math.hypot(o.x - focus.x, o.z - focus.z) < 30 + o.r; sp.center.set(o.x, o.y + T.cy * (o.s || 1), o.z); sp.radius = o.r * 1.1; if (!near && !this.fr.intersectsSphere(sp)) continue;
        let L = d < T.dist[0] * k ? 0 : d < T.dist[1] * k ? 1 : 2; if (L >= T.lods.length) L = T.lods.length - 1; const j = cnt[L]++; for (const im of T.lods[L]) im.instanceMatrix.array.set(T.mats.subarray(i * 16, i * 16 + 16), j * 16); }
      T.lods.forEach((ms, L) => ms.forEach(im => { im.count = cnt[L]; im.visible = cnt[L] > 0; if (cnt[L]) { im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, cnt[L] * 16); im.instanceMatrix.needsUpdate = true; } }));
    }
  }
}
