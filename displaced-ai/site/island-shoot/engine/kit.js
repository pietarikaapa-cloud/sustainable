// Modelling kit for the built structures: bevelled boxes, tubes, cloth and lofts, merged into one mesh per material.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bakeGeometry } from './assets.js';

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);

// Box with chamfered edges and texture coordinates in metres.
export function bevelBox(w, h, d, b = .012) {
  b = Math.min(b, w * .3, h * .3, d * .3); const P = [], N = [], I = []; const H = [w / 2, h / 2, d / 2]; const quad = (a, c, e, f, n) => { const k = P.length / 3; for (const p of [a, c, e, f]) { P.push(...p); N.push(...n); } const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [e[0] - a[0], e[1] - a[1], e[2] - a[2]], cr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] > 0) I.push(k, k + 1, k + 2, k, k + 2, k + 3); else I.push(k, k + 2, k + 1, k, k + 3, k + 2); };
  for (let ax = 0; ax < 3; ax++) { const u = (ax + 1) % 3, v = (ax + 2) % 3; for (const s of [-1, 1]) { const p = (a, c) => { const o = [0, 0, 0]; o[ax] = s * H[ax]; o[u] = a * (H[u] - b); o[v] = c * (H[v] - b); return o; }, n = [0, 0, 0]; n[ax] = s; quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), n); } }
  if (b > 0) { for (let ax = 0; ax < 3; ax++) { const u = (ax + 1) % 3, v = (ax + 2) % 3; for (const s of [-1, 1]) for (const t of [-1, 1]) { const p = (k, e) => { const o = [0, 0, 0]; o[ax] = k * (H[ax] - b); o[u] = s * (H[u] - (e ? 0 : b)); o[v] = t * (H[v] - (e ? b : 0)); return o; }, n = [0, 0, 0]; n[u] = s * .7071; n[v] = t * .7071; quad(p(-1, 0), p(1, 0), p(1, 1), p(-1, 1), n); } }
    for (const a of [-1, 1]) for (const c of [-1, 1]) for (const e of [-1, 1]) { const k = P.length / 3, n = [a * .577, c * .577, e * .577]; P.push(a * H[0], c * (H[1] - b), e * (H[2] - b), a * (H[0] - b), c * H[1], e * (H[2] - b), a * (H[0] - b), c * (H[1] - b), e * H[2]); for (let q = 0; q < 3; q++) N.push(...n); if (a * c * e > 0) I.push(k, k + 1, k + 2); else I.push(k, k + 2, k + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return metreUV(g);
}
// Box-projected texture coordinates, one unit per metre.
export function metreUV(g, turn = false) { const p = g.attributes.position, n = g.attributes.normal, u = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i)); let s, t; if (b >= a && b >= c) { s = p.getX(i); t = p.getZ(i); } else if (a >= c) { s = p.getZ(i); t = p.getY(i); } else { s = p.getX(i); t = p.getY(i); } u[i * 2] = turn ? t : s; u[i * 2 + 1] = turn ? s : t; } g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); return g; }
export function tube(points, r, seg = 24, sides = 7) { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), seg, r, sides); return g; }
export function cyl(r, h, r2 = r, s = 14) { const g = new THREE.CylinderGeometry(r2, r, h, s, 1); return g; }
// Smooth surface from rows of points. rows[i][j] = [x,y,z]
export function sheet(rows, uvScale = 1) { const P = [], U = [], I = [], m = rows[0].length; let v = 0; rows.forEach((r, i) => { let u = 0; if (i) v += Math.hypot(...[0, 1, 2].map(k => r[0][k] - rows[i - 1][0][k])); r.forEach((p, j) => { if (j) u += Math.hypot(...[0, 1, 2].map(k => p[k] - r[j - 1][k])); P.push(...p); U.push(u * uvScale, v * uvScale); }); }); for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j; I.push(a, a + m, a + 1, a + 1, a + m, a + m + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g; }

// Collects parts in local space, then builds merged meshes and colliders at a place on the island.
export class Builder {
  constructor(G, name) { this.G = G; this.name = name; this.parts = new Map(); this.boxes = []; this.group = new THREE.Group(); this.group.name = name; this.seed = 7; }
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  // o: x,y,z, yaw, pitch, roll, tint (multiplier), dirt (darkens towards the ground), uv (scale)
  add(geo, mat, o = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) metreUV(g); const rep = (o.uv || 1) / (mat.userData.repeat || 1); const uv = g.attributes.uv; const sg = mat.userData.sign, ou = sg ? 0 : o.uo ?? this.rnd() * 3, ov = sg ? 0 : o.vo ?? this.rnd() * 3; for (let i = 0; i < uv.count; i++) { let u = uv.getX(i), v = uv.getY(i); if (o.turn) [u, v] = [v, u]; uv.setXY(i, u * rep + ou, v * rep + ov); }
    const m = new THREE.Matrix4().compose(new THREE.Vector3(o.x || 0, o.y || 0, o.z || 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.pitch || 0, o.yaw || 0, o.roll || 0, 'YXZ')), new THREE.Vector3(o.sx || 1, o.sy || 1, o.sz || 1)); g.applyMatrix4(m); if (o.m) g.applyMatrix4(o.m);
    const p = g.attributes.position, c = new Float32Array(p.count * 3), t = (o.tint ?? 1) * (1 + (this.rnd() - .5) * (o.vary ?? .10)); const col = o.color ? new THREE.Color(o.color) : null; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = t * (o.dirt === 0 ? 1 : 1 - (o.dirt ?? .22) * Math.exp(-Math.max(0, y) * 3.2)); c[i * 3] = k * (col ? col.r : 1); c[i * 3 + 1] = k * (col ? col.g : .995); c[i * 3 + 2] = k * (col ? col.b : .98); } g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    let l = this.parts.get(mat); if (!l) this.parts.set(mat, l = []); l.push(g); if (o.solid) { g.computeBoundingBox(); } return this;
  }
  box(w, h, d, mat, o = {}) { const y = (o.y || 0) + (o.centre ? 0 : h / 2); this.add(bevelBox(w, h, d, o.bevel), mat, { ...o, y }); if (o.solid) this.solid(w, h, d, { ...o, y: y - h / 2 }); return this; }
  // straight member between two points: timber, pole or rail
  bar(a, b, w, d, mat, o = {}) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), q = new THREE.Quaternion().setFromUnitVectors(Y, B.clone().sub(A).normalize()); const g = o.round ? cyl(w, L, w, o.sides || 10) : bevelBox(w, L, d, o.bevel ?? .006); if (o.twist) g.rotateY(o.twist); const m = new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5), q, new THREE.Vector3(1, 1, 1)); return this.add(g, mat, { ...o, m }); }
  solid(w, h, d, o = {}) { this.boxes.push({ w, h, d, x: o.x || 0, y: o.y || 0, z: o.z || 0, yaw: o.yaw || 0, pitch: o.pitch || 0, roll: o.roll || 0, tag: o.tag, camera: o.camera }); return this; }
  // Merge the parts into this.group, one mesh per material. For things that move, use the group as it is.
  build({ fixed = false } = {}) {
    const g = this.group; for (const [mat, l] of this.parts) { if (!mat.userData.vc) { mat.userData.vc = true; mat.vertexColors = true; mat.needsUpdate = true; } const m = new THREE.Mesh(mergeGeometries(l), mat); m.castShadow = !mat.transparent && !mat.userData.noShadow; m.receiveShadow = true; m.name = this.name + ':' + (mat.name || 'mat'); if (fixed) m.layers.enable(1); if (mat.transparent) m.userData.noTop = true; g.add(m); } this.parts.clear(); return g;
  }
  // Drop onto the island. Local z points out of the front.
  finish(x, z, yaw = 0, y = this.G.world.heightAt(x, z)) {
    const g = this.group; g.position.set(x, y, z); g.rotation.y = yaw; g.updateMatrixWorld(true); this.G.scene.add(g); this.build({ fixed: true }); g.updateMatrixWorld(true); let r = 0; g.children.forEach(m => { m.geometry.computeBoundingSphere(); r = Math.max(r, m.geometry.boundingSphere.radius); });
    // small parts are not drawn from far away
    for (const m of g.children) if (m.isMesh && /:(signs|glass|mesh|steel|matte|matteD|rope)$/.test(m.name) || /sign$/.test(this.name)) { m.userData.far = 110; m.userData.c = m.geometry.boundingSphere.center.clone().applyMatrix4(m.matrixWorld); m.userData.r = m.geometry.boundingSphere.radius; this.G.world.props.push(m); }
    const q = new THREE.Quaternion().setFromAxisAngle(Y, yaw), p = new THREE.Vector3(); for (const b of this.boxes) { p.set(b.x, b.y, b.z).applyQuaternion(q); this.G.physics.addBox({ x: x + p.x, y: y + p.y, z: z + p.z, w: b.w, h: b.h, d: b.d, yaw: yaw + b.yaw, pitch: b.pitch, roll: b.roll }, { tag: b.tag || 'wood', camera: b.camera }); } this.boxes.length = 0; return g;
  }
}

// Photoscanned props that never move: gives each its collider, then merges copies that share a material into one mesh.
export async function dress(G, list, { far = 95 } = {}) {
  const objs = await Promise.all(list.map(p => G.assets.prop(p[0]))); const by = new Map();
  list.forEach(([name, x, z, yaw = 0, o = {}], i) => { const m = objs[i]; m.scale.setScalar(o.s || 1); m.rotation.set(o.pitch || 0, yaw, o.roll || 0, 'YXZ'); m.position.set(x, o.y ?? G.world.heightAt(x, z) - .01, z); m.updateMatrixWorld(true); if (o.solid !== false) { const s = m.userData.size; G.physics.addBox(m, { tag: o.tag || 'wood', camera: s.y * (o.s || 1) > 1.5 && Math.min(s.x, s.z) > .3 }); }
    m.traverse(k => { if (k.isMesh) { let l = by.get(k.material); if (!l) by.set(k.material, l = []); const g = bakeGeometry(k); for (const n in g.attributes) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n); if (!g.index) { const ix = new Uint32Array(g.attributes.position.count).map((_, q) => q); g.setIndex(new THREE.BufferAttribute(ix, 1)); } l.push(g); } }); });
  for (const [mat, l] of by) { const g = l.length > 1 ? mergeGeometries(l) : l[0]; g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.castShadow = !mat.transparent; m.receiveShadow = true; m.layers.enable(1); m.name = 'dressing'; m.userData.far = far; m.userData.c = g.boundingSphere.center.clone(); m.userData.r = g.boundingSphere.radius; G.scene.add(m); G.world.props.push(m); }
}
