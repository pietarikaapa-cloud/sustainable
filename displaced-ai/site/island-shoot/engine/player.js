// The player: a weighted walk on a floating capsule, carrying, and the third-person camera.
import * as THREE from 'three';
import { shared } from './chunks.js';
import { Actor } from './actor.js';

const wrap = a => { while (a > Math.PI) a -= 6.283185; while (a < -Math.PI) a += 6.283185; return a; };
const R = .28, STEP = .42, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export class Player {
  constructor(G) {
    this.G = G; this.actor = new Actor(G); this.object = this.actor.object; this.object.name = 'player'; this.position = this.object.position; this.velocity = new THREE.Vector3(); this.speed = 0; this.vy = 0; this.grounded = true; this.control = true; this.driving = null; this.carrying = null; this.locked = 0; this.surface = 'path'; this.zone = undefined; this.stepT = 0; this.g = {}; this.distance = 0; this.autopilot = null; this.air = 0;
    G.scene.add(this.object);
  }
  get yaw() { return this.object.rotation.y; } set yaw(v) { this.object.rotation.y = v; }
  async setAvatar(name) { await this.actor.load(name); this.G.scatter && 0; return this.actor.info; }
  setControl(on) { this.control = !!on; if (!on) this.autopilot = null; }
  teleport(x, z, yaw = this.yaw) { const y = this.G.physics.ground(x, z, 60).y; this.position.set(x, y, z); this.yaw = yaw; this.speed = 0; this.vy = 0; this.velocity.set(0, 0, 0); this.object.updateMatrixWorld(true); this.G.cam.reset(); this._zones(true); }
  // One-off clip that holds the player still until it ends.
  play(clip, { once = true, then, mark, move = false } = {}) { if (!move && once) this.locked++; let f = false; const end = () => { if (!f) { f = true; if (!move && once) this.locked--; then?.(); } }; return this.actor.play(clip, { once, then: end, mark }); }

  // Hold an object in the hands. weight in kg slows walking. carry(null) lets go; the object is returned and left in the scene where it was.
  carry(obj, { label = '', weight = 5, offset = 0 } = {}) {
    const prev = this.carrying; if (prev) { const o = prev.object; const p = new THREE.Vector3(), q = new THREE.Quaternion(); o.updateWorldMatrix(true, false); o.getWorldPosition(p); o.getWorldQuaternion(q); o.removeFromParent(); this.G.scene.add(o); o.position.copy(p); o.quaternion.copy(q); this.carrying = null; this.actor.carry = false; if (!obj) { this.G.events.emit('carry', { object: null }); return o; } }
    if (!obj) return null; obj.removeFromParent(); this.object.add(obj); obj.rotation.set(0, 0, 0); obj.position.set(0, 0, 0); this.object.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(obj), inv = this.object.matrixWorld.clone().invert(); b.applyMatrix4(inv); const s = b.getSize(new THREE.Vector3()); if (s.x < s.z * .8 && s.z > .5) { obj.rotation.y = Math.PI / 2; [s.x, s.z] = [s.z, s.x]; }
    this.carrying = { object: obj, label, weight, size: s, lift: (b.min.y + b.max.y) / 2 + offset }; this.actor.carry = true; this._hold(0); this.G.events.emit('carry', { object: obj, label, weight }); return obj;
  }
  // Puts the carried object on the ground, or on whatever is there, just in front. Returns it.
  putDown({ x, z, yaw } = {}) { const c = this.carrying; if (!c) return null; const f = .35 + c.size.z / 2 + R; x ??= this.position.x + Math.sin(this.yaw) * f; z ??= this.position.z + Math.cos(this.yaw) * f; const o = this.carry(null); const y = this.G.physics.ground(x, z, this.position.y + 1.3).y; o.rotation.set(0, yaw ?? this.yaw, 0); o.position.set(x, y, z); o.updateMatrixWorld(true); return o; }
  _hold(dt) { const c = this.carrying; if (!c) return; const h = this._h || (this._h = new THREE.Vector3()), t = this._t || (this._t = new THREE.Vector3()); this.actor.hands(h); t.set(0, Math.max(.12, Math.min(1.25, h.y)) - c.lift + Math.min(.08, c.size.y * .2), Math.max(h.z, .17 + c.size.z / 2)); if (dt > 0 && c.on) c.object.position.lerp(t, 1 - Math.exp(-dt * 18)); else { c.object.position.copy(t); c.on = true; } }

  _zones(force) {
    const z = this.G.world.zoneAt(this.position.x, this.position.z); if (z === this.zone && !force) return; const old = this.zone, A = this.G.world.areas; if (z === old) return; this.zone = z; const ev = this.G.events;
    if (old) A[old] ? ev.emit('area:leave', { id: old }) : ev.emit('zone:leave', { zone: old }); if (z) A[z] ? ev.emit('area:enter', { id: z }) : ev.emit('zone:enter', { zone: z });
  }

  update(dt) {
    const G = this.G, I = G.input, P = this.position, ph = G.physics; shared.uPlayer.value.copy(P);
    if (this.driving) { this.actor.speed = 0; this.actor.update(dt); this._zones(); return; }
    let mx = 0, mz = 0, run = false, amt = 0; const free = this.control && !this.locked && !G.shot.active;
    if (this.autopilot && !this.locked) { const a = this.autopilot, dx = a.x - P.x, dz = a.z - P.z, d = Math.hypot(dx, dz); if (d < (a.r || .25)) { this.autopilot = null; a.ok?.(true); } else { mx = dx / d; mz = dz / d; amt = 1; run = a.run; } }
    else if (free) { const y = G.cam.yaw, s = Math.sin(y), c = Math.cos(y); mx = -c * I.move.x + s * I.move.y; mz = s * I.move.x + c * I.move.y; amt = Math.min(1, Math.hypot(mx, mz)); run = I.run; if (amt > .01) { mx /= amt; mz /= amt; } if (I.hit('jump') && this.grounded && !this.carrying) { this.vy = 3.9; this.grounded = false; this.air = .01; } }
    // weight in the hands slows everything
    const w = this.carrying ? this.carrying.weight : 0, slow = 1 / (1 + w / 38); const deep = Math.max(0, -G.world.heightAt(P.x, P.z)), wade = P.y < .02 ? 1 - Math.min(.6, deep * .75) : 1; const top = (run ? (w > 14 ? 2.7 : 4.9) : 1.95) * slow * wade; let want = amt * top;
    if (amt > .01) { const hd = Math.atan2(mx, mz), off = wrap(hd - this.yaw), rate = (this.speed > 3 ? 7.5 : 11) * (.7 + .3 * slow); const turn = off * (1 - Math.exp(-rate * dt)); this.yaw = wrap(this.yaw + THREE.MathUtils.clamp(turn, -9 * dt, 9 * dt)); this.actor.yawRate = damp(this.actor.yawRate, turn / Math.max(dt, .001), 8, dt); want *= Math.max(.12, Math.cos(Math.min(1.45, Math.abs(off) * .85))); } else this.actor.yawRate = damp(this.actor.yawRate, 0, 8, dt);
    const acc = want > this.speed ? (run ? 7.5 : 8.5) * slow : 11; this.speed += THREE.MathUtils.clamp(want - this.speed, -acc * dt, acc * dt); if (this.speed < .02 && want === 0) this.speed = 0;
    const vx = Math.sin(this.yaw) * this.speed, vz = Math.cos(this.yaw) * this.speed, dist = this.speed * dt, n = Math.max(1, Math.ceil(dist / .1)); const x0 = P.x, z0 = P.z;
    for (let i = 0; i < n; i++) {
      const px = P.x, pz = P.z; P.x += vx * dt / n; P.z += vz * dt / n; ph.push(P, R, P.y + STEP, P.y + 1.68);
      const g = this._ground(P.x, P.z, P.y + STEP); const rise = g.y - P.y, run2 = Math.hypot(P.x - px, P.z - pz); // too steep on bare terrain: slide along the contour
      if (this.grounded && !g.collider && run2 > 1e-5) { const nn = G.world.normalAt(P.x, P.z, this._n || (this._n = new THREE.Vector3())); if (nn.y < .66 && rise > 0) { const k = (P.x - px) * nn.x + (P.z - pz) * nn.z, l2 = nn.x * nn.x + nn.z * nn.z; if (k < 0) { P.x = px + (P.x - px) - k / l2 * nn.x; P.z = pz + (P.z - pz) - k / l2 * nn.z; } } }
      if (this._drop(px, pz)) { const nx = P.x, nz = P.z; P.z = pz; if (this._drop(px, pz)) { P.x = px; P.z = nz; if (this._drop(px, pz)) P.z = pz; } }
      const bed = G.world.heightAt(P.x, P.z); if (bed < -.95 && this._ground(P.x, P.z, P.y + STEP).y < -.6 && bed < G.world.heightAt(px, pz)) { P.x = px; P.z = pz; }
    }
    const g = this._ground(P.x, P.z, P.y + STEP); this.g = g;
    if (this.grounded) { if (g.y < P.y - .5) { this.grounded = false; this.vy = 0; this.air = 0; } else { const d = g.y - P.y; P.y = Math.abs(d) < .001 ? g.y : damp(P.y, g.y, d > 0 ? 15 : 18, dt); if (d > .3) P.y = Math.max(P.y, g.y - .3); } }
    else { this.air += dt; this.vy -= 12.5 * dt; P.y += this.vy * dt; if (this.vy <= 0 && P.y <= g.y) { P.y = g.y; this.grounded = true; const hard = this.vy; this.vy = 0; G.audio?.step(this._surf(g), Math.min(1.4, -hard * .22)); } }
    const real = Math.hypot(P.x - x0, P.z - z0); this.velocity.set((P.x - x0) / Math.max(dt, 1e-4), 0, (P.z - z0) / Math.max(dt, 1e-4)); const rs = real / Math.max(dt, 1e-4); if (rs < this.speed * .55) this.speed = damp(this.speed, Math.max(rs, want * .25), 12, dt); this.distance += real;
    this.actor.speed = damp(this.actor.speed, Math.min(rs, this.speed + .2), 14, dt); this.actor.update(dt); const b = this.actor.body; if (b) { this._lean = damp(this._lean || 0, THREE.MathUtils.clamp(-this.actor.yawRate * this.speed * .012, -.16, .16), 7, dt); b.rotation.z = this._lean; }
    this._hold(dt); this.surface = this._surf(g); this.stepT += real; const st = this.speed > 3 ? 1.25 : .74; if (this.grounded && this.stepT > st) { this.stepT = 0; G.audio?.step(this.surface, this.speed > 3 ? 1 : .62); G.events.emit('step', { surface: this.surface, x: P.x, z: P.z }); } this._zones();
  }
  // True when this step leads over an edge higher than a person would step down.
  _drop(px, pz) { const P = this.position, dx = P.x - px, dz = P.z - pz, l = Math.hypot(dx, dz); if (l < 1e-5) return false; const y = this.grounded ? P.y : Math.min(P.y, this._edge ?? P.y); if (this.grounded) this._edge = P.y; return y - this.G.physics.ground(P.x + dx / l * .8, P.z + dz / l * .8, P.y + STEP, this._q2 || (this._q2 = {})).y > 1.1; }
  _surf(g) { return g.collider ? (g.tag || 'wood') : this.G.world.surfaceAt(this.position.x, this.position.z); }
  _ground(x, z, top) { const ph = this.G.physics, o = ph.ground(x, z, top, {}); const e = R * .55; for (const [a, b] of [[e, 0], [-e, 0], [0, e], [0, -e]]) { const q = ph.ground(x + a, z + b, top, this._q || (this._q = {})); if (q.collider && q.y > o.y + .02) { o.y = q.y; o.collider = q.collider; o.tag = q.tag; } } return o; }
  walkTo(x, z, { run = false, r } = {}) { return new Promise(ok => { this.autopilot?.ok?.(false); this.autopilot = { x, z, run, r, ok }; }); }
}

export class ChaseCam {
  constructor(G) { this.G = G; this.yaw = 0; this.pitch = .16; this.dist = 3.5; this.want = 3.5; this.tgt = new THREE.Vector3(); this.idle = 9; this.shoulder = .42; this.fov = 55; this.cur = 3.5; this.bob = 0; this.shake = 0; this._v = new THREE.Vector3(); this._d = new THREE.Vector3(); this._o = new THREE.Vector3(); this.side = 1; }
  reset() { this.yaw = this.G.player.yaw; this.pitch = .16; this.snap = true; }
  focus(out) { const p = this.G.player, d = p.driving; if (d) return out.copy(d.object.position).add(this._v.set(0, 1.35, 0)); return out.copy(p.position).add(this._v.set(0, p.actor.height * .86, 0)); }
  update(dt) {
    const G = this.G, I = G.input, p = G.player, c = G.camera, drv = p.driving, k = .0026 * I.sens; if (G.shot.active) return;
    if (I.look.x || I.look.y) { this.yaw = wrap(this.yaw - I.look.x * k); this.pitch = THREE.MathUtils.clamp(this.pitch + I.look.y * k * .85 * (G.settings.invertY ? -1 : 1), -.55, 1.15); this.idle = 0; } else this.idle += dt;
    if (I.zoom) this.want = THREE.MathUtils.clamp(this.want * (1 + I.zoom * .12), 1.7, 9);
    // drift back behind the walker when the mouse is left alone
    const sp = drv ? Math.abs(drv.speed) : p.speed, moving = sp > .6; if (moving && this.idle > (drv ? .7 : 1.4) && I.device !== 'none') { const beh = drv ? (drv.speed < -.4 ? null : drv.yaw) : p.yaw; if (beh !== null) { const off = wrap(beh - this.yaw); if (Math.abs(off) < 2.4) this.yaw = wrap(this.yaw + off * (1 - Math.exp(-dt * (drv ? 2.2 : (I.move.y >= 0 ? .9 : 0) * Math.min(1, sp / 2))))); const goal = drv ? .22 : .16; this.pitch = damp(this.pitch, goal, .5, dt); } }
    const f = this.focus(this._f || (this._f = new THREE.Vector3())); if (this.snap || this.tgt.distanceToSquared(f) > 64) { this.tgt.copy(f); this.snap = false; this.cur = this.want; } else { this.tgt.x = damp(this.tgt.x, f.x, 14, dt); this.tgt.z = damp(this.tgt.z, f.z, 14, dt); this.tgt.y = damp(this.tgt.y, f.y, 8, dt); }
    const cp = Math.cos(this.pitch), sx = Math.sin(this.yaw), cz = Math.cos(this.yaw), d = this._d.set(-sx * cp, Math.sin(this.pitch), -cz * cp); const base = drv ? Math.max(5.4, this.want * 1.6) : this.want * (sp > 3.2 ? 1.1 : 1); this.dist = damp(this.dist, base, 4, dt);
    const sh = (drv ? 0 : this.shoulder) * this.side * Math.min(1, this.cur / 2.2); const o = this._o.copy(this.tgt); const right = this._v.set(-cz, 0, sx); let sd = G.physics.ray(o, sh >= 0 ? right : right.negate(), Math.abs(sh) + .22, { camera: true }) - .22; sd = Math.max(0, Math.min(Math.abs(sh), sd)); o.addScaledVector(right, sd);
    // fan of rays so thin edges do not pop the view
    let hit = this.dist; const up = this._u || (this._u = new THREE.Vector3()), e = this._e || (this._e = new THREE.Vector3()); for (const [a, b] of [[0, 0], [.2, 0], [-.2, 0], [0, .16], [0, -.16]]) { e.copy(o).addScaledVector(right, a * (sh < 0 ? -1 : 1)); e.y += b; hit = Math.min(hit, G.physics.ray(e, d, this.dist + .25, { camera: true }) - .25); } hit = Math.max(.35, hit);
    this.cur = hit < this.cur ? damp(this.cur, hit, 28, dt) : damp(this.cur, hit, 3.2, dt); if (this.cur > hit + .35) this.cur = hit + .35;
    c.position.copy(o).addScaledVector(d, this.cur); const minY = G.world.heightAt(c.position.x, c.position.z) + .28; if (c.position.y < minY) c.position.y = minY; const seaY = G.world.sea.heightAt(c.position.x, c.position.z) + .25; if (c.position.y < seaY) c.position.y = seaY;
    if (!G.settings.reducedMotion) { const w = G.weather.state.wind, t = G.loop.time; this.bob = p.stepT; const a = (.0016 + .004 * Math.max(0, w - .5)) + this.shake; c.position.y += Math.sin(t * 1.3) * a * 3; this.shake = damp(this.shake, 0, 5, dt); up.set(o.x + Math.sin(t * .9) * a, o.y + Math.sin(t * 1.7) * a, o.z); } else up.copy(o);
    c.lookAt(up); const fov = this.fov + (G.settings.reducedMotion ? 0 : (drv ? Math.min(9, sp * .9) : sp > 3.2 ? 4 : 0)); if (Math.abs(c.fov - fov) > .02) { c.fov = damp(c.fov, fov, 4, dt); c.updateProjectionMatrix(); }
    p.object.visible = this.cur > .62 || !!drv; c.updateMatrixWorld();
  }
}
