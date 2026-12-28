// Short camera moves. Each key eases to the next; the player waits meanwhile.
import * as THREE from 'three';
const V = a => a?.isObject3D ? a.getWorldPosition(new THREE.Vector3()) : a?.isVector3 ? a.clone() : Array.isArray(a) ? new THREE.Vector3(...a) : new THREE.Vector3(a.x, a.y, a.z);
export class Shot {
  constructor(G) { this.G = G; this.active = false; }
  cinematic(keys, { skippable = true, back = true } = {}) {
    if (this.active) this._end(false); const G = this.G, c = G.camera; const first = { pos: c.position.clone(), look: c.position.clone().add(c.getWorldDirection(new THREE.Vector3()).multiplyScalar(6)), fov: c.fov, secs: 0 }; const ks = keys.map(k => ({ ...k, pos: V(k.pos), look: V(k.look), fov: k.fov || 45, secs: k.secs ?? 3 })); if (!ks.length) return Promise.resolve();
    this.keys = ks[0].cut === false ? [first, ...ks] : ks; this.i = 0; this.t = 0; this.active = true; this.skippable = skippable; this.back = back; this.from = first; G.events.emit('shot:start', {}); this.lk = new THREE.Vector3(); this._hit = 0; return new Promise(ok => { this.ok = ok; });
  }
  _end(done = true) { const G = this.G; this.active = false; if (this.back) { G.camera.fov = G.cam.fov; G.camera.updateProjectionMatrix(); G.cam.snap = true; } const ok = this.ok; this.ok = null; G.events.emit('shot:end', {}); ok?.(done); }
  skip() { if (this.active && this.skippable) this._end(false); }
  update(dt) {
    if (!this.active) return; const G = this.G, c = G.camera; this.t += dt; const K = this.keys, a = K[this.i], b = K[Math.min(K.length - 1, this.i + 1)], k = Math.min(1, this.t / Math.max(.01, a.secs)), e = G.settings.reducedMotion ? 0 : (a.ease === 'linear' ? k : k * k * (3 - 2 * k)); const last = this.i === K.length - 1;
    if (last) { const d = this.lk.copy(a.look).sub(a.pos).normalize(); c.position.copy(a.pos).addScaledVector(d, G.settings.reducedMotion ? 0 : k * .25); this.lk.copy(a.look); } else { c.position.lerpVectors(a.pos, b.pos, e); this.lk.lerpVectors(a.look, b.look, e); } const y = G.world.heightAt(c.position.x, c.position.z) + .15; if (c.position.y < y) c.position.y = y; c.lookAt(this.lk); const f = last ? a.fov : a.fov + (b.fov - a.fov) * e; if (Math.abs(f - c.fov) > .01) { c.fov = f; c.updateProjectionMatrix(); } c.updateMatrixWorld();
    if (this.skippable && this.t + this.i > .4 && (G.input.hit('use') || G.input.hit('jump'))) return this._end(false); if (k >= 1) { this.t = 0; if (++this.i >= K.length) this._end(true); }
  }
}
