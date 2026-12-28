// Collision: terrain heights, oriented boxes, upright cylinders and triangle meshes in one spatial grid.
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';

const CELL = 8, v = () => new THREE.Vector3();
const _a = v(), _b = v(), _c = v(), _d = v(), _e = v(), _p = v(), _q = v(), _box = new THREE.Box3(), _seg = new THREE.Line3(), _ray = new THREE.Ray(), _m = new THREE.Matrix4();

export class Physics {
  constructor(world) { this.world = world; this.grid = new Map(); this.bvh = new WeakMap(); this.stamp = 0; this.all = new Set(); }
  _cells(c, fn) { const b = c.box; for (let i = Math.floor(b.min.x / CELL); i <= Math.floor(b.max.x / CELL); i++) for (let j = Math.floor(b.min.z / CELL); j <= Math.floor(b.max.z / CELL); j++) fn(i * 4096 + j); }
  _add(c) { c.stamp = 0; c.cells = []; this._cells(c, k => { let s = this.grid.get(k); if (!s) this.grid.set(k, s = new Set()); s.add(c); c.cells.push(s); }); this.all.add(c); }
  _del(c) { c.cells.forEach(s => s.delete(c)); this.all.delete(c); }
  near(x0, z0, x1, z1, fn) { const st = ++this.stamp; for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) { const s = this.grid.get(i * 4096 + j); if (s) for (const c of s) if (c.stamp !== st) { c.stamp = st; if (c.on !== false) fn(c); } } }

  // Accepts an Object3D (its bounding box, turned with it), a Box3, or {x,y,z,w,h,d,yaw}. Returns remove(); remove.update() follows a moved object.
  addBox(o, opt = {}) {
    const c = { type: 'box', p: v(), q: new THREE.Quaternion(), iq: new THREE.Quaternion(), h: v(), box: new THREE.Box3(), tag: opt.tag, camera: opt.camera !== false, walk: opt.walk !== false };
    const set = () => {
      if (o.isBox3) { o.getCenter(c.p); o.getSize(c.h).multiplyScalar(.5); c.q.identity(); }
      else if (o.isObject3D) { o.updateWorldMatrix(true, true); const inv = _m.copy(o.matrixWorld).invert(), b = new THREE.Box3(), t = new THREE.Box3(), mm = new THREE.Matrix4(); o.traverse(k => { if (k.isMesh && k.visible) { if (!k.geometry.boundingBox) k.geometry.computeBoundingBox(); t.copy(k.geometry.boundingBox).applyMatrix4(mm.multiplyMatrices(inv, k.matrixWorld)); b.union(t); } }); if (b.isEmpty()) b.set(_a.set(-.1, 0, -.1), _b.set(.1, .2, .1)); const s = v(); o.matrixWorld.decompose(_c, c.q, s); b.getCenter(c.p).applyMatrix4(o.matrixWorld); b.getSize(c.h).multiply(s).multiplyScalar(.5); c.h.set(Math.abs(c.h.x), Math.abs(c.h.y), Math.abs(c.h.z)); }
      else { c.p.set(o.x, o.y + o.h / 2, o.z); c.h.set(o.w / 2, o.h / 2, o.d / 2); c.q.setFromEuler(new THREE.Euler(o.pitch || 0, o.yaw || 0, o.roll || 0, 'YXZ')); }
      if (opt.pad) c.h.addScalar(opt.pad); c.iq.copy(c.q).invert(); c.box.makeEmpty(); for (let i = 0; i < 8; i++) c.box.expandByPoint(_a.set(i & 1 ? c.h.x : -c.h.x, i & 2 ? c.h.y : -c.h.y, i & 4 ? c.h.z : -c.h.z).applyQuaternion(c.q).add(c.p));
    };
    set(); this._add(c); let live = true; const rm = () => { if (live) { live = false; this._del(c); } }; rm.update = () => { if (live) { this._del(c); set(); this._add(c); } }; rm.collider = c; return rm;
  }
  addCylinder(x, z, r, y0, y1, opt = {}) { const c = { type: 'cyl', x, z, r, y0, y1, box: new THREE.Box3(v().set(x - r, y0, z - r), v().set(x + r, y1, z + r)), camera: r > .3 && opt.camera !== false, walk: opt.walk !== false, tag: opt.tag }; this._add(c); let live = true; const rm = () => { if (live) { live = false; this._del(c); } }; rm.collider = c; return rm; }
  addGeometry(geometry, matrix, opt = {}) {
    let bvh = this.bvh.get(geometry); if (!bvh) { bvh = new MeshBVH(geometry, { indirect: true }); this.bvh.set(geometry, bvh); } if (!geometry.boundingBox) geometry.computeBoundingBox();
    const m = matrix.clone(), c = { type: 'mesh', bvh, m, inv: m.clone().invert(), box: geometry.boundingBox.clone().applyMatrix4(m), camera: opt.camera !== false, walk: opt.walk !== false, tag: opt.tag, geometry }; this._add(c); let live = true; const rm = () => { if (live) { live = false; this._del(c); } }; rm.collider = c; return rm;
  }
  // Exact triangles of a mesh (or every mesh under an object). For things people stand on or walk through.
  addMesh(obj, opt) { const l = []; obj.updateWorldMatrix(true, true); obj.traverse(m => { if (m.isMesh) l.push(this.addGeometry(m.geometry, m.matrixWorld, opt)); }); return () => l.forEach(f => f()); }

  _rayBox(c, o, d, max) { const p = _a.copy(o).sub(c.p).applyQuaternion(c.iq), r = _b.copy(d).applyQuaternion(c.iq); let t0 = 0, t1 = max, ax = -1, sg = 0; for (const k of ['x', 'y', 'z']) { const h = c.h[k]; if (Math.abs(r[k]) < 1e-8) { if (Math.abs(p[k]) > h) return -1; continue; } let a = (-h - p[k]) / r[k], b = (h - p[k]) / r[k], s = -1; if (a > b) { const t = a; a = b; b = t; s = 1; } if (a > t0) { t0 = a; ax = k; sg = s; } if (b < t1) t1 = b; if (t0 > t1) return -1; } this.hitN = ax === -1 ? null : { ax, sg, q: c.q }; return ax === -1 ? 0 : t0; }

  // Highest thing to stand on at x,z that is not above yTop. Terrain, box tops, cylinders and mesh faces.
  ground(x, z, yTop, out = {}) {
    let y = this.world.heightAt(x, z); out.tag = null; out.collider = null; if (y > yTop + 2) y = Math.max(y, -99);
    this.near(x, z, x, z, c => {
      if (!c.walk || c.box.min.y > yTop || c.box.max.y < y || x < c.box.min.x || x > c.box.max.x || z < c.box.min.z || z > c.box.max.z) return; let g = -1e9;
      if (c.type === 'box') { _c.set(x, yTop, z); const t = this._rayBox(c, _c, _d.set(0, -1, 0), 400); if (t > 0 || (t === 0 && c.box.max.y - yTop < .02)) g = yTop - t; }
      else if (c.type === 'cyl') { if ((x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r && c.y1 <= yTop) g = c.y1; }
      else { _ray.origin.set(x, yTop, z); _ray.direction.set(0, -1, 0); _ray.applyMatrix4(c.inv); const h = c.bvh.raycastFirst(_ray, THREE.DoubleSide); if (h) g = _c.copy(h.point).applyMatrix4(c.m).y; }
      if (g > y && g <= yTop + .001) { y = g; out.tag = c.tag; out.collider = c; }
    }); out.y = y; return out;
  }

  // Push a vertical capsule (feet y0, head y1) out of everything it touches. Changes pos.x and pos.z only. Returns the push length.
  push(pos, r, y0, y1, ignore) {
    let total = 0; const a0 = y0 + r, a1 = Math.max(a0, y1 - r);
    for (let it = 0; it < 3; it++) { let moved = 0;
      this.near(pos.x - r, pos.z - r, pos.x + r, pos.z + r, c => {
        if (c === ignore || !c.walk && c.walk !== undefined && c.soft || c.box.min.y > y1 || c.box.max.y < y0 || pos.x + r < c.box.min.x || pos.x - r > c.box.max.x || pos.z + r < c.box.min.z || pos.z - r > c.box.max.z) return;
        if (c.type === 'cyl') { const dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz) || 1e-4, o = r + c.r - d; if (o > 0) { pos.x += dx / d * o; pos.z += dz / d * o; moved += o; } return; }
        if (c.type === 'box') { const n = a1 - a0 > .3 ? 3 : 2; for (let k = 0; k < n; k++) { _a.set(pos.x, a0 + (a1 - a0) * k / (n - 1), pos.z); _b.copy(_a).sub(c.p).applyQuaternion(c.iq); _c.copy(_b); _c.x = Math.max(-c.h.x, Math.min(c.h.x, _c.x)); _c.y = Math.max(-c.h.y, Math.min(c.h.y, _c.y)); _c.z = Math.max(-c.h.z, Math.min(c.h.z, _c.z)); _d.copy(_b).sub(_c); let L = _d.length(); if (L >= r) continue; if (L < 1e-5) { const px = c.h.x - Math.abs(_b.x), pz = c.h.z - Math.abs(_b.z); if (px < pz) _d.set(Math.sign(_b.x) || 1, 0, 0); else _d.set(0, 0, Math.sign(_b.z) || 1); L = -Math.min(px, pz); } else _d.divideScalar(L); _d.applyQuaternion(c.q); const h = Math.hypot(_d.x, _d.z); if (h < .25) continue; const o = (r - L) * Math.min(1.6, 1 / h); pos.x += _d.x / h * o * h; pos.z += _d.z / h * o * h; moved += o; } return; }
        _seg.start.set(pos.x, a0, pos.z); _seg.end.set(pos.x, a1, pos.z); _box.makeEmpty().expandByPoint(_seg.start).expandByPoint(_seg.end).expandByScalar(r).applyMatrix4(c.inv);
        c.bvh.shapecast({ intersectsBounds: b => b.intersectsBox(_box), intersectsTriangle: t => { t.a.applyMatrix4(c.m); t.b.applyMatrix4(c.m); t.c.applyMatrix4(c.m); t.needsUpdate = true; const d = t.closestPointToSegment(_seg, _p, _q); if (d < r) { _d.copy(_q).sub(_p); const L = _d.length(); if (L < 1e-6) { t.getNormal(_d); } else _d.divideScalar(L); const h = Math.hypot(_d.x, _d.z); if (h < .35) return false; const o = r - d; _d.x *= o; _d.z *= o; pos.x += _d.x; pos.z += _d.z; _seg.start.x += _d.x; _seg.end.x += _d.x; _seg.start.z += _d.z; _seg.end.z += _d.z; moved += o; } return false; } });
      }); total += moved; if (moved < .002) break; }
    return total;
  }

  // Distance to the first hit along a ray, or max. For the camera, line of sight and picking.
  ray(o, d, max, { camera = false } = {}) {
    let best = max; const x1 = o.x + d.x * max, z1 = o.z + d.z * max;
    this.near(Math.min(o.x, x1), Math.min(o.z, z1), Math.max(o.x, x1), Math.max(o.z, z1), c => {
      if (camera && !c.camera) return; let t = -1;
      if (c.type === 'box') t = this._rayBox(c, o, d, best);
      else if (c.type === 'cyl') { const dx = o.x - c.x, dz = o.z - c.z, A = d.x * d.x + d.z * d.z, B = dx * d.x + dz * d.z, C = dx * dx + dz * dz - c.r * c.r, D = B * B - A * C; if (D > 0 && A > 1e-8) { const q = (-B - Math.sqrt(D)) / A, y = o.y + d.y * q; if (q > 0 && y > c.y0 && y < c.y1) t = q; } }
      else { _ray.origin.copy(o); _ray.direction.copy(d); if (!_ray.intersectsBox(c.box)) return; _ray.applyMatrix4(c.inv); const h = c.bvh.raycastFirst(_ray, THREE.DoubleSide); if (h) t = _e.copy(h.point).applyMatrix4(c.m).distanceTo(o); }
      if (t >= 0 && t < best) best = t;
    });
    const n = Math.ceil(best / .5); let pt = 0; for (let i = 1; i <= n; i++) { const t = Math.min(best, i * .5); if (o.y + d.y * t < this.world.heightAt(o.x + d.x * t, o.z + d.z * t) + .02) { let a = pt, b = t; for (let k = 0; k < 6; k++) { const m = (a + b) / 2; if (o.y + d.y * m < this.world.heightAt(o.x + d.x * m, o.z + d.z * m) + .02) b = m; else a = m; } best = a; break; } pt = t; }
    return best;
  }
}
