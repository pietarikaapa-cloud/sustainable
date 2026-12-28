// Things the player can use. The best one in reach and in front shows its prompt.
import * as THREE from 'three';

export class Interact {
  constructor(G) { this.G = G; this.items = new Map(); this.cur = null; this.hold = 0; this.latch = false; this.n = 0; this.v = new THREE.Vector3(); this.f = new THREE.Vector3(); this.shown = ''; }
  add(o) { const id = o.id || 'use' + (this.n++); const it = { radius: 1.8, hold: 0, enabled: () => true, height: 0, ...o, id }; this.items.set(id, it); return () => { if (this.items.get(id) === it) this.items.delete(id); if (this.cur === it) this.cur = null; }; }
  // World position of an item's anchor. Objects use the centre of their bounding box.
  where(it, out) { const a = it.at; if (a.isVector3) return out.copy(a); if (!a.isObject3D) return out.set(a.x, a.y ?? this.G.world.heightAt(a.x, a.z) + 1, a.z); a.updateWorldMatrix(true, false); if (!it._c) { const b = new THREE.Box3().setFromObject(a); it._c = b.isEmpty() ? new THREE.Vector3() : a.worldToLocal(b.getCenter(new THREE.Vector3())); } return out.copy(it._c).applyMatrix4(a.matrixWorld); }
  // Asks an item for its label or whether it is on. One that throws is reported once and taken out.
  _ask(it, k, d) { const f = it[k]; if (typeof f !== 'function') return f; try { return f(this.G); } catch (e) { this.items.delete(it.id); console.error('[island] interaction ' + it.id + ' removed after an error', e); return d; } }
  // How far a point is from the middle of the view, in metres. Looking at a thing is what picks it from its neighbours.
  _aim(v) { const c = this.G.camera, r = this.r ||= new THREE.Vector3(), f = this.f; f.set(0, 0, -1).applyQuaternion(c.quaternion); r.copy(v).sub(c.position); const t = Math.max(0, r.dot(f)); return Math.min(1.6, r.addScaledVector(f, -t).length()); }
  update(dt) {
    const G = this.G, P = G.player, I = G.input; const free = P.control && !P.locked && !G.shot.active && !G.paused; let best = null, bs = 1e9;
    if (free) { const p = P.position; if (P.driving) { best = P.driving.exitItem; } else for (const it of this.items.values()) { this.where(it, this.v); const dx = this.v.x - p.x, dz = this.v.z - p.z, dy = this.v.y - (p.y + .9), d = Math.hypot(dx, dz); if (d > it.radius || Math.abs(dy) > 2.2) continue; if (!this._ask(it, 'enabled', false)) continue; const front = d < .45 ? 1 : (dx * Math.sin(P.yaw) + dz * Math.cos(P.yaw)) / d; if (front < -.05 && d > .8) continue; const s = d * (1.7 - front) * .5 + this._aim(this.v) * 1.3 + (it.priority ? -it.priority : 0) - (it === this.cur ? .12 : 0); if (s < bs) { bs = s; best = it; } } }
    if (best !== this.cur) { this.cur = best; this.hold = 0; } const it = this.cur;
    if (!I.use) this.latch = false; if (it && I.use && !this.latch) { if (it.hold > 0) { this.hold += dt; it.progress?.(Math.min(1, this.hold / it.hold)); if (this.hold >= it.hold) { this._use(it); } } else this._use(it); } else if (this.hold > 0) { this.hold = Math.max(0, this.hold - dt * 3); it?.progress?.(this.hold / it.hold); }
    const lab = it && this.cur === it ? this._ask(it, 'label', '') : ''; const pr = it && it.hold ? Math.min(1, this.hold / it.hold) : 0; const key = lab ? lab + '|' + I.device + '|' + Math.round(pr * 50) : ''; if (key !== this.shown) { this.shown = key; G.ui?.prompt?.(lab ? { key: I.label('use'), label: lab, progress: it.hold ? pr : undefined, hold: !!it.hold } : null); }
  }
  _use(it) { this.hold = 0; this.latch = true; this.shown = ' '; try { const r = it.use(this.G); r?.catch?.(e => console.error('[island] interaction', it.id, e)); } catch (e) { console.error('[island] interaction', it.id, e); } }
  // For tests and for on-screen buttons: use an item by id, ignoring distance.
  trigger(id) { const it = this.items.get(id); if (it && it.enabled(this.G)) { this._use(it); return true; } return false; }
}
