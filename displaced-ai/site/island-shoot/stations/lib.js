// What every workstation shares: things to carry and push, places to put them, holds and dials, instruments, the crew member,
// and the bookkeeping for a task (started, done, changed, locked).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { C, Model, Face, Cable, prepare } from './model.js';
export * from './model.js';
export { THREE };

const wrap = a => { while (a > Math.PI) a -= 6.283185; while (a < -Math.PI) a += 6.283185; return a; };
export const ease = k => k * k * (3 - 2 * k), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Choices made at any station today, so one station's instrument can show what another has done.
export const chosen = {};
export const choices = G => ({ ...(G.game?.state?.choices ?? {}), ...chosen });

// ------------------------------------------------------------------ hands
// Bends the arms so that the hands meet the thing being used. It runs after the walking and working clips.
class Hands {
  constructor(G) { this.G = G; this.list = new Map(); }
  aim(actor, at, { both = true, spread = .16 } = {}) { const h = this.list.get(actor) || { w: 0 }; h.at = at; h.both = both; h.spread = spread; h.on = true; this.list.set(actor, h); }
  drop(actor) { const h = this.list.get(actor); if (h) h.on = false; }
  update(dt) {
    for (const [a, h] of this.list) { h.w += ((h.on ? 1 : 0) - h.w) * (1 - Math.exp(-dt * 9)); if (!h.on && h.w < .02) { this.list.delete(a); continue; } const B = a.bones; if (!B?.uaR || !B.laR || !B.handR) continue; const p = V(), s = V(), q = new THREE.Quaternion(); if (h.at.isObject3D) h.at.getWorldPosition(p); else p.copy(h.at); a.object.updateMatrixWorld(true); a.object.getWorldQuaternion(q); const right = V(-1, 0, 0).applyQuaternion(q);
      for (const [k, side] of h.both ? [['R', 1], ['L', -1]] : [['R', 1]]) { const t = p.clone().addScaledVector(right, side * (h.both ? h.spread : 0)); B['ua' + k].getWorldPosition(s); const far = s.distanceTo(t); if (far > 1.5) continue; this.solve(B['ua' + k], B['la' + k], B['hand' + k], t, h.w * clamp((1.5 - far) / .5)); } }
  }
  solve(ua, la, hand, T, w) {
    const S = ua.getWorldPosition(V()), E = la.getWorldPosition(V()), H = hand.getWorldPosition(V()), t = H.clone().lerp(T, w), a = S.distanceTo(E), b = E.distanceTo(H) + .05, d = clamp(S.distanceTo(t), Math.abs(a - b) + .02, (a + b) * .995), dir = t.clone().sub(S).normalize(); const pole = E.clone().sub(S); pole.y -= .1; pole.addScaledVector(dir, -pole.dot(dir)); if (pole.lengthSq() < 1e-5) pole.set(0, -1, 0); pole.normalize(); const ca = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), sa = Math.sqrt(1 - ca * ca), E2 = S.clone().addScaledVector(dir, a * ca).addScaledVector(pole, a * sa);
    this.turn(ua, E.sub(S).normalize(), E2.clone().sub(S).normalize()); la.getWorldPosition(E); hand.getWorldPosition(H); this.turn(la, H.sub(E).normalize(), S.clone().addScaledVector(dir, d).sub(E).normalize());
  }
  turn(bone, from, to) { const r = new THREE.Quaternion().setFromUnitVectors(from, to), pq = bone.parent.getWorldQuaternion(new THREE.Quaternion()); bone.quaternion.premultiply(pq.clone().invert().multiply(r).multiply(pq)); bone.updateMatrixWorld(true); }
}

// ------------------------------------------------------------------ one set of helpers for the whole game
let shared = null;
export async function open(G) {
  if (shared) return shared; await prepare(G); const hands = new Hands(G), S = shared = { G, hands, stations: {}, turn: null, tweens: new Set(), card: null, things: new WeakMap(), pushT: 0 };
  // Put down whatever is in the hands.
  G.events.on('input:drop', () => { const P = G.player, t = S.things.get(P.carrying?.object); if (!t || P.locked || P.driving) return; t.drop(); });
  G.events.on('carry', e => { const t = S.things.get(e.object); if (t) { t.place = 'hand'; t.free(); } }); G.events.on('cargo', e => { const t = S.things.get(e.object); if (t) { t.place = e.loaded ? 'cargo' : 'loose'; t.free(); } });
  G.loop.add(dt => {
    const P = G.player; S.dt = Math.min(.05, dt); if (S.turn && !P.driving) { const d = wrap(S.turn.yaw - P.yaw); P.yaw = wrap(P.yaw + clamp(d, -9 * dt, 9 * dt)); S.turn.t -= dt; if (Math.abs(d) < .02 || S.turn.t < 0 || (!P.locked && P.speed > .5)) S.turn = null; }
    for (const t of [...S.tweens]) { t.t += dt; const k = Math.min(1, t.t / t.secs); try { t.fn(t.ease === false ? k : ease(k), dt); } catch (e) { console.error('[island] station move', e); S.tweens.delete(t); t.ok(); continue; } if (k >= 1) { S.tweens.delete(t); t.ok(); } }
    // a cart or drum stays on the ground in front of the walker
    const c = P.carrying, th = c && S.things.get(c.object); if (th?.push) { const o = c.object, z = c.size.z / 2 + (th.push.gap ?? .34); o.position.x = 0; o.position.z = z; const w = o.parent ? P.object.localToWorld(V(0, 0, z)) : P.position; const g = G.physics.ground(w.x, w.z, P.position.y + .5).y; o.position.y += (clamp(g - P.position.y, -.4, .4) - o.position.y) * (1 - Math.exp(-dt * 20)); const v = P.speed; o.rotation.x = Math.atan2(P.position.y - g, z) * .8 + (th.push.tilt || 0) * -1; th.push.roll?.(v * dt, o); if (v > .3) { S.pushT += dt; if (S.pushT > .42 / (.5 + v * .4)) { S.pushT = 0; G.audio.play('tick', { at: o, gain: .5 }); } } }
    if (S.card) { const q = S.card.at, p = P.position; if (Math.hypot(q.x - p.x, q.z - p.z) > S.card.r || P.driving) { S.card = null; G.ui.inspect?.(null); } }
    hands.update(dt);
  });
  return S;
}
export const shareds = () => shared;

// ------------------------------------------------------------------ something that can be carried or pushed
const S_ready = t => t.S.ready && !t.S.instant;
class Thing {
  constructor(S, id, obj, o) { this.S = S; this.G = S.G; this.id = id; this.obj = obj; this.o = o; this.label = o.label; this.weight = o.weight ?? 5; this.push = o.push === true ? {} : o.push || null; this.home = o.home; this.place = 'home'; this.rm = null; shared.things.set(obj, this); this.to(o.home, 'home'); S.show(obj, o.far || 60); }
  free() { this.rm?.(); this.rm = null; }
  solid() { this.free(); const s = this.obj.userData.size || new THREE.Box3().setFromObject(this.obj).getSize(V()); if (this.o.solid !== false && this.obj.visible && (this.o.solid || Math.max(s.x, s.z) > .34 && s.y > .2)) { this.rm = this.G.physics.addBox(this.obj, { camera: false, walk: s.y > .5 ? undefined : true }); if (S_ready(this)) this.clear(s); } }
  // Whoever set it down is moved back a step, so nobody ends up inside it.
  clear(s) { const P = this.G.player, q = this.S.pos(this.obj), r = Math.min(Math.max(s.x, s.z) / 2, .6) + .32; if (P.driving || Math.abs(q.y - P.position.y) > 1) return; let dx = P.position.x - q.x, dz = P.position.z - q.z, d = Math.hypot(dx, dz); if (d >= r) return; if (d < .05) { dx = -Math.sin(P.yaw); dz = -Math.cos(P.yaw); d = 1; } P.position.x = q.x + dx / d * r; P.position.z = q.z + dz / d * r; }
  // Put it somewhere at once: {x, z, y?, yaw?, pitch?, roll?} in the world, or a name for the place.
  to(p, place = 'placed') { const G = this.G, o = this.obj, P = G.player; if (P.carrying?.object === o) P.carry(null); for (const v of [G.vehicles?.buggy, G.vehicles?.boat]) if (v?.cargo?.some(c => c.object === o)) v.unload(o); this.free(); if (p.parent) { p.parent.add(o); o.position.set(p.x || 0, p.y || 0, p.z || 0); } else { if (o.parent !== G.scene) { o.removeFromParent(); G.scene.add(o); } o.position.set(p.x, p.y ?? G.world.heightAt(p.x, p.z), p.z); } o.rotation.set(p.pitch || 0, p.yaw || 0, p.roll || 0, 'YXZ'); o.scale.setScalar(this.o.scale || 1); o.updateMatrixWorld(true); this.place = place; this.off = !!p.off; this.S.vis(o, !p.off); if (!p.off) this.solid(); this.o.moved?.(this); return this; }
  back() { return this.to(this.home, 'home'); }
  hide() { this.to({ ...this.home, off: true }, 'gone'); return this; }
  get held() { return this.G.player.carrying?.object === this.obj; }
  async take() { const P = this.G.player; if (P.carrying) return false; let got = false; const mark = () => { if (got) return; got = true; this.free(); if (this.obj.parent !== this.G.scene) this.G.scene.attach(this.obj); P.carry(this.obj, { label: this.label, weight: this.weight, offset: this.o.offset || 0 }); this.G.audio.play(this.o.sound || 'pickup', { at: this.obj, gain: .9 }); this.o.taken?.(this); }; const h = this.S.pos(this.obj).y - P.position.y; await this.S.clip(this.push || h > .62 ? 'use' : 'pickup', { at: this.obj, mark, secs: this.push || h > .62 ? .9 : 0 }); mark(); return true; }
  async drop() { const P = this.G.player, G = this.G; let done = false; const mark = () => { if (done || !this.held) return; done = true; const yaw = P.yaw + (this.o.turned || 0); if (this.push) { const p = this.S.pos(this.obj, true); P.carry(null); this.to({ x: p.x, z: p.z, y: G.physics.ground(p.x, p.z, P.position.y + .5).y, yaw }, 'loose'); } else { P.putDown(); this.place = 'loose'; this.solid(); this.o.moved?.(this); } G.audio.play('putdown', { at: this.obj }); this.o.dropped?.(this); }; await this.S.clip(this.push ? 'use' : 'putdown', { mark, secs: this.push ? .5 : 0 }); mark(); }
}

// ------------------------------------------------------------------ a station
export class Station {
  constructor(G, id, data) {
    this.G = G; this.id = id; this.data = data; this.area = data.areas.find(a => a.id === id); this.a = G.world.areas[id]; this.spots = this.a.spots; this.tasks = {}; this.things = {}; this.done = {}; this.started = {}; this.locked = {}; this.asked = {}; this.measured = {}; this.said = {}; this.vis_ = []; this.crew = {}; this.ticks = []; this.gauges = []; this.busyNow = 0; this.quiet = 0; this.t = 0; this.offs = []; this.kids = []; this.faces = []; this.still = []; this.settledOnce = ''; shared.stations[id] = this;
    G.loop.add(dt => this.update(dt)); const on = (n, f) => this.offs.push(G.events.on(n, f));
    on('task:auto', e => { if (e?.area === id || this.tasks[e?.task]) this.apply(e.task, e.choice); }); on('task:lock', e => { if (!this.tasks[e?.task]) return; const u = this.undone?.[e.task]; if (u && !this.done[e.task]) { if (this.G.player.carrying) this.back(e.task); this.apply(e.task, u); } this.locked[e.task] = true; }); on('game:event', e => { const f = this.events?.[e?.id]; if (f) try { f(e); } catch (x) { console.error('[island] event at ' + id, x); } });
    on('area:enter', e => { if (e.id === id && !this.said.hello) { this.said.hello = 1; const c = this.main; if (c && this.near(16) && !Object.values(this.done).some(Boolean)) this.say(c.role, this.area.hello); } });
  }
  model(name) { return new Model(this.G, this.id + '-' + name); }
  // ---- places. Local frame of the area: x to the right of its front, z out of the front.
  frame(x0, z0, yaw) { const c = Math.cos(yaw), s = Math.sin(yaw); return (x, z, r = 0, y) => ({ x: x0 + x * c + z * s, z: z0 - x * s + z * c, yaw: yaw + r, ...(y === undefined ? {} : { y }) }); }
  // Highest surface under a point, for putting things on tables and floors.
  top(p, from = 40) { return { ...p, y: this.G.physics.ground(p.x, p.z, from).y }; }
  pos(o, base = false) { if (o.isVector3) return o; if (!o.isObject3D) return V(o.x, o.y ?? this.G.world.heightAt(o.x, o.z) + 1, o.z); if (base) return o.getWorldPosition(V()); o.updateWorldMatrix(true, true); return new THREE.Box3().setFromObject(o).getCenter(V()); }
  near(r = 14, p = this.a) { const q = this.G.player.position; return Math.hypot(q.x - p.x, q.z - p.z) < r; }
  // ---- visibility
  show(o, far = 60) { this.vis_.push({ o, far, on: o.visible }); return o; }
  vis(o, on) { const v = this.vis_.find(k => k.o === o); if (v) v.on = on; o.visible = on; }
  put(o, p, { solid = true, far = 70, tag = 'wood', fixed = false, camera = false } = {}) { if (o.done) o = o.done(); this.G.scene.add(o); o.position.set(p.x, p.y ?? this.G.world.heightAt(p.x, p.z), p.z); o.rotation.set(p.pitch || 0, p.yaw || 0, p.roll || 0, 'YXZ'); o.updateMatrixWorld(true); this.still.push(o); if (solid) o.userData.solid = this.G.physics.addBox(o, { tag, camera }); if (fixed) o.traverse(m => { if (m.isMesh) m.layers.enable(1); }); this.show(o, far); return o; }
  // Joins everything that never moves into one mesh for each material, in patches so distant ones can be left out.
  bake(cell = 26) {
    const by = new Map(), box = new THREE.Box3(), p = V(); for (const o of this.still) { if (!o.parent || o.userData.moves || !o.userData.kit) continue; o.updateMatrixWorld(true); o.getWorldPosition(p); const v = this.vis_.find(k => k.o === o); for (const m of [...o.children]) if (m.isMesh && m.material.name.startsWith('kit') && !m.userData.moves) { const k = [Math.round((p.x - this.a.x) / cell), Math.round((p.z - this.a.z) / cell), m.material.name, v.far > 75 ? 1 : 0].join(); let l = by.get(k); if (!l) by.set(k, l = { g: [], m, far: 0 }); l.g.push(m.geometry.applyMatrix4(m.matrixWorld)); l.far = Math.max(l.far, v.far); m.removeFromParent(); } }
    for (const [, l] of by) { const g = l.g.length > 1 ? mergeGeometries(l.g) : l.g[0]; g.computeBoundingSphere(); const c = g.boundingSphere.center.clone(); g.translate(-c.x, -c.y, -c.z); const m = new THREE.Mesh(g, l.m.material); m.position.copy(c); m.castShadow = m.receiveShadow = true; m.name = this.id + '-still'; m.layers.enable(1); this.G.scene.add(m); this.show(m, l.far + g.boundingSphere.radius * .6); } this.still = []; this.G.sky?.far?.shadow && (this.G.sky.far.shadow.needsUpdate = true);
  }
  async prop(name, p, o = {}) { const m = await this.G.props.load(name); if (o.s) m.scale.setScalar(o.s); return this.put(m, p, o); }
  solid(w, h, d, p, tag = 'wood') { return this.G.physics.addBox({ x: p.x, y: p.y ?? this.G.world.heightAt(p.x, p.z), z: p.z, w, h, d, yaw: p.yaw || 0 }, { tag, camera: false }); }
  face(w, h, px, draw, o = {}) { const f = new Face(w, h, px, draw, o); this.faces.push(f); if (o.on) { o.on.add(f.mesh); this.show(f.mesh, o.far || 30); f.mesh.position.set(o.x || 0, o.y || 0, o.z || 0); f.mesh.rotation.set(o.pitch || 0, o.yaw || 0, 0, 'YXZ'); } else if (o.at) { this.put(f.mesh, o.at, { solid: false, far: o.far || 40 }); } return f; }
  cable(o) { const c = new Cable(this.G, o); this.kids.push(c); return c; }
  glow(geo, color = 0xffe2b0, o = {}) { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, toneMapped: false, side: THREE.DoubleSide })); const base = new THREE.Color(color), off = new THREE.Color(o.off ?? 0x2a2b2c); m.userData.set = (k, c) => { if (c !== undefined) base.set(c); m.material.color.copy(off).lerp(base, clamp(k)).multiplyScalar(k > 1 ? k : 1); }; m.userData.set(o.k ?? 0); m.name = 'glow'; return m; }
  // Puffs from an exhaust or a hot pan. set(0..1) turns it up and down.
  smoke(at, { color = 0x8d8f8e, n = 12, size = .55, rise = 1.1, life = 2.6 } = {}) {
    if (!shared.puff) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,.5)'); r.addColorStop(.5, 'rgba(255,255,255,.18)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); shared.puff = new THREE.CanvasTexture(c); }
    const geo = new THREE.BufferGeometry(), P = new Float32Array(n * 3), age = Array.from({ length: n }, (_, i) => i / n * life); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); const m = new THREE.Points(geo, new THREE.PointsMaterial({ map: shared.puff, color, size, transparent: true, depthWrite: false, opacity: 0 })); m.frustumCulled = false; m.name = 'smoke'; this.G.scene.add(m); this.show(m, 45); let k = 0; const o = { set: v => { k = v; }, at, mesh: m }; const w = V();
    this.tick(dt => { m.material.opacity += (k * .5 - m.material.opacity) * Math.min(1, dt * 2); if (m.material.opacity < .01) { m.material.opacity = 0; for (let i = 0; i < n; i++) P[i * 3 + 1] = -99; geo.attributes.position.needsUpdate = true; return; } this.pos(o.at, true) && w.copy(this.pos(o.at, true)); const W = this.G.weather.now; for (let i = 0; i < n; i++) { age[i] += dt; if (age[i] > life) age[i] -= life; const a = age[i]; P[i * 3] = w.x + Math.sin(i * 2.4) * .05 * (1 + a) + (W.dir?.x ?? .6) * W.wind * a * 1.4; P[i * 3 + 1] = w.y + a * rise * (1 - W.wind * .4); P[i * 3 + 2] = w.z + Math.cos(i * 3.1) * .05 * (1 + a) + (W.dir?.z ?? -.3) * W.wind * a * 1.4; } geo.attributes.position.needsUpdate = true; }, 40); return o;
  }
  // True once the student has put right what an event caused.
  mended(id) { return !!this.G.game?.state?.fired?.find?.(e => e.id === id)?.mended; }
  tick(f, r = 45) { this.ticks.push({ f, r }); }
  tween(secs, fn, o = {}) { return new Promise(ok => { if (secs <= 0) { fn(1, 0); ok(); return; } shared.tweens.add({ t: 0, secs, fn, ok, ...o }); }); }
  wait(secs) { return this.tween(secs, () => {}); }
  sound(name, at, gain = 1) { this.G.audio.play(name, { at, gain }); }

  // ---- the player's hands
  turnTo(at) { const p = this.G.player.position, q = this.pos(at), dx = q.x - p.x, dz = q.z - p.z; if (Math.hypot(dx, dz) > .12 && !this.G.player.driving) shared.turn = { yaw: Math.atan2(dx, dz), t: .7 }; }
  // One clip, with the hands going to `at`. secs sets its length; mark runs when the hands close.
  async clip(name, { at = null, secs = 0, mark, both = true } = {}) { const P = this.G.player, A = P.actor; if (this.instant) { mark?.(); return; } P.locked++; this.busyNow++; try { if (at) this.turnTo(at); const n = A.resolve(name), dur = A.mixer ? A.act[n]?.getClip().duration || 1.4 : 1.4; if (at && (name === 'use' || name === 'pickup')) shared.hands.aim(A, at.isObject3D ? this.pos(at).clone() : at, { both, spread: .15 }); await A.play(name, { once: true, speed: secs ? dur / secs : 1, mark: () => { mark?.(); } }); } finally { P.locked--; this.busyNow--; shared.hands.drop(A); } }

  // ---- things and places
  thing(id, obj, o) {
    if (obj.done) obj = obj.done(); const t = this.things[id] = new Thing(this, id, obj, o); t.item = this.act({ task: o.task, id, at: obj, radius: o.radius || 1.75, priority: typeof o.priority === 'function' ? () => o.priority(t) : o.priority || 0, height: 0, label: () => o.verb || (t.push ? 'Push ' : 'Pick up ') + t.label, if: () => !t.off && t.place !== 'cargo' && obj.visible && !this.G.player.carrying && !this.G.player.driving && (o.if?.(t) ?? true), use: () => t.take(), raw: true, sound: null, start: o.start ?? true }); return t;
  }
  // Somewhere that takes a carried thing. at: pose, or a function of the thing giving a pose.
  slot(o) {
    const accept = [].concat(o.accept), ok = t => t && (typeof o.accept === 'function' ? o.accept(t) : accept.includes(t.id)); const held = () => shared.things.get(this.G.player.carrying?.object); const pose = t => (typeof o.at === 'function' ? o.at(t || held()) : o.at);
    return this.act({ task: o.task, id: o.id, at: o.anchor || { get x() { return pose()?.x ?? 0; }, get z() { return pose()?.z ?? 0; }, get y() { const p = pose(); return p ? (p.y ?? 0) + .5 : 0; } }, radius: o.radius || 1.9, priority: .6, hold: o.hold || 0, label: () => (typeof o.label === 'function' ? o.label(held()) : o.label || 'Put down ' + held().label), raw: true, sound: null, if: () => ok(held()) && held().held && !!pose() && (o.if?.(held()) ?? true),
      use: async () => { const t = held(), p = pose(t); let done = false; const mark = () => { if (done) return; done = true; if (!t.held) return; t.to(p, o.id); this.sound(o.sound || 'putdown', t.obj); }; const high = (p.y ?? 0) - this.G.player.position.y > .5; await this.clip(high || t.push ? 'use' : 'putdown', { mark, secs: high || t.push ? .8 : 0, at: V(p.x, (p.y ?? this.G.world.heightAt(p.x, p.z)) + .15, p.z) }); mark(); await o.then?.(t); } });
  }
  // Anything else that is used. A hold can move something as it goes with progress(k). `raw` skips the working clip.
  act(o) {
    for (let q = o.at.isObject3D ? o.at : null; q; q = q.parent) q.userData.moves = true; const G = this.G, key = this.id + ':' + o.id; let on = false, mid = false; const A = () => G.player.actor; const target = () => (typeof o.hand === 'function' ? o.hand() : o.hand || (o.at.isObject3D ? o.at : V(o.at.x, o.at.y ?? G.world.heightAt(o.at.x, o.at.z) + 1, o.at.z)));
    const stop = () => { if (!on) return; on = false; o.loop && o._l?.stop(); o._l = null; if (A().once?.loop) A().once = null; shared.hands.drop(A()); };
    const it = { id: key, at: o.at, radius: o.radius || 1.8, priority: o.priority || 0, hold: o.every ? 999 : o.hold || 0, good: o.good, label: o.label, enabled: () => !this.instant && !this.busyNow && !G.player.driving && !(o.task && this.locked[o.task]) && (o.hands === 'any' || o.raw || !G.player.carrying) && (mid && G.input.use || (o.if ? !!o.if() : true)),
      progress: k => { mid = k > 0 && k < 1; if (k > 0 && !on && !o.raw && G.input.use) { on = true; this.turnTo(target()); A().play('use', { once: false }); const t = target(); shared.hands.aim(A(), t.isObject3D && !o.follow ? this.pos(t).clone() : t, { both: o.both ?? true }); if (o.loop) o._l = G.audio.play(o.loop, { at: o.at.isObject3D ? o.at : target(), loop: true, gain: o.gain ?? .7 }); this.begin(o.task); } if (on && !G.input.use) { stop(); o.release?.(); } if (o.every && on && k > 0) o.every(shared.dt || 1 / 60); o.progress?.(o.every ? k : ease(k)); },
      use: async () => { mid = false; stop(); if (o.start !== false) this.begin(o.task); if (!o.raw && !o.hold) { let m = false; const mark = () => { if (m) return; m = true; if (o.sound !== null) this.sound(o.sound || 'click', o.at.isObject3D ? o.at : target()); o.mark?.(); }; await this.clip('use', { at: target(), secs: o.secs || .85, mark, both: o.both ?? false }); mark(); } else if (o.sound !== null) this.sound(o.sound || 'click', o.at.isObject3D ? o.at : undefined); o.progress?.(1); return o.use?.(); } };
    const rm = G.interact.add(it), live = G.interact.items.get(key); for (const k of ['priority', 'radius']) if (typeof o[k] === 'function') Object.defineProperty(live, k, { get: o[k], configurable: true }); return rm;
  }
  // An instrument the student can read close up. lines() gives the same numbers in words.
  gauge(o) { this.gauges.push(o); const at = o.at.isObject3D ? this.pos(o.at).clone() : o.at; return this.act({ id: o.id, at, radius: o.radius || 2.1, priority: () => (this.G.player.carrying ? -1.6 : o.seen ? o.priority ?? -.35 : .3), /* an instrument nobody has read yet comes first */ raw: true, hands: 'any', sound: null, label: o.label, if: o.if, use: async () => { const G = this.G; o.seen = true; for (const t of [].concat(o.task || [])) { this.measured[t] = true; } this.turnTo(at); this.sound('tick', at); const n = o.normal; if (n && !G.settings.reducedMotion && !this.instant) { const d = o.dist || .9; await G.shot.cinematic([{ cut: false, pos: V(at.x + n[0] * d, at.y + (n[1] || .06), at.z + n[2] * d), look: at, fov: o.fov || 38, secs: .9 }, { pos: V(at.x + n[0] * d, at.y + (n[1] || .06), at.z + n[2] * d), look: at, fov: o.fov || 38, secs: 1.5 }], { skippable: true }); } this.card(o, at); await o.read?.(); } }); }
  card(o, at) { shared.card = { at: at.clone(), r: 3.4 }; this.G.ui.inspect?.({ title: o.title, lines: (typeof o.lines === 'function' ? o.lines() : o.lines).map(([label, value]) => ({ label, value: String(value) })), note: typeof o.note === 'function' ? o.note() : o.note, at }); }

  // ---- numbers
  now(extra) { return this.data.resolve({ ...choices(this.G), ...extra }); }
  preview(task, method) { return this.data.preview(choices(this.G), task, method); }

  // ---- crew
  person(role, figures, p, o = {}) {
    const G = this.G, D = this.data.crew[role] || { name: o.name || role }, c = this.crew[role] = { role, name: D.name.split(' ')[0], p, figures, o }; const spawn = f => { c.fig = f; c.h?.remove(); c.h = G.people.spawn(f, { x: p.x, z: p.z, yaw: p.yaw || 0, clip: 'idle' }); if (p.y !== undefined) c.h.object.position.y = p.y; if (o.hue) c.h.ready.then(() => dye(c.h, o.hue)); if (o.sit) c.h.actor.sitting = true; }; c.spawn = spawn; c.spawn2 = q => { p = q; spawn(c.fig); }; c.me = () => (typeof G.who?.avatar === 'string' ? G.who.avatar : G.who?.avatar?.name) || G.player.actor.info?.name; spawn(figures.find(f => f !== c.me()) || figures[0]); if (o.main) this.main = c; if (o.talk !== false) this.act({ id: 'talk-' + role, at: { get x() { return c.h.object.position.x; }, get y() { return c.h.object.position.y + 1.2; }, get z() { return c.h.object.position.z; } }, radius: 2.1, priority: -.15, raw: true, hands: 'any', sound: null, label: o.label || `Talk to ${c.name}`, if: o.if, use: () => (o.talk ? o.talk(c) : this.talk(c)) }); return c;
  }
  // Moves someone to another place while the student is well away from both.
  place(role, p) { const c = this.crew[role], q = this.G.player.position; if (!c || c.p === p || !this.instant && (Math.hypot(q.x - p.x, q.z - p.z) < 30 || Math.hypot(q.x - c.p.x, q.z - c.p.z) < 30)) return false; c.p = p; Object.assign(c.o, { sit: false }); c.spawn2(p); return true; }
  // The next thing this person has to say about a job that is still open.
  talk(c) {
    const T = this.area.tasks.filter(t => this.tasks[t.id] && (this.tasks[t.id].ask ?? this.area.crew) === c.role), open = T.filter(t => !this.done[t.id] && !this.locked[t.id] && (this.tasks[t.id].open?.() ?? true)); const rank = t => (this.started[t.id] ? -4 : 0) + (this.asked[t.id] ? 3 : 0) + (t.core ? 0 : 1) + t.by / 2000; const t = open.sort((a, b) => rank(a) - rank(b))[0]; if (t) { const again = this.asked[t.id]; this.asked[t.id] = true; this.say(c.role, again ? t.during : t.before); return; }
    const d = T.filter(t => this.done[t.id]).at(-1); this.say(c.role, d ? this.data.method(d.id, this.done[d.id]).after : this.area.hello);
  }
  say(role, text, o = {}) { const G = this.G, c = this.crew[role] || Object.values(shared.stations).map(s => s.crew[role]).find(Boolean), name = c?.name || this.data.crew[role]?.name.split(' ')[0] || role; if (this.instant) return Promise.resolve(); const q = c?.h.object.position, p = G.player.position, far = !q || Math.hypot(q.x - p.x, q.z - p.z) > 17; if (far) this.sound('radio', null, .6); else { try { c.h.play('talk', { once: true }); } catch { /* the figure is still loading */ } if (!o.still && !c.o.sit) c.h.face(p.x, p.z); c.h.lookAt(G.player.object); c.look = 6; } this.quiet = 5; return Promise.resolve(G.ui.say?.({ who: name + (far ? ', on the radio' : ''), text, ms: Math.max(2200, 900 + text.length * 62) })); }

  // One of the acts a method needs, in any order. The last one settles it.
  did(task, method, part, need, values) { const k = task + ':' + method, l = this.parts_ || (this.parts_ = {}), h = l[k] || (l[k] = new Set()); h.add(part); this.begin(task); if (need.every(n => h.has(n))) return this.commit(task, method, typeof values === 'function' ? values() : values); this.step(task, h.size); return false; }
  has(task, method, part) { return !!this.parts_?.[task + ':' + method]?.has(part); }
  undo(task, method, part) { const h = this.parts_?.[task + ':' + method]; if (h) part ? h.delete(part) : h.clear(); }

  // ---- tasks
  // def: {show(method or null), focus() -> {x, z, label}, values(method), how: {method: [ids]}, crew role in ask}
  task(id, def) { this.tasks[id] = def; def.t = this.data.task(id); return def; }
  begin(id) { if (id) this.trail = [id, ...(this.trail || []).filter(q => q !== id)]; if (!id || this.started[id] === 'on') return; const first = !this.started[id]; this.started[id] = 'on'; this.G.events.emit('task:start', { area: this.id, task: id }); if (first) this.step(id, 0); }
  step(id, n) { this.G.events.emit('task:step', { area: this.id, task: id, step: n }); const t = this.tasks[id]; if (n > 0 && t && !this.said['d' + id] && this.quiet <= 0 && this.crew[t.ask ?? this.area.crew]) { this.said['d' + id] = 1; this.say(t.ask ?? this.area.crew, t.t.during); } }
  // The act that settles a task. A second one for the same task replaces the first until the game locks it.
  commit(id, method, values = {}) {
    if (this.locked[id]) return false; const T = this.tasks[id], m = this.data.method(id, method); if (!m) { console.error('[island] no method', id, method); return false; } const same = this.done[id] === method; if (this.undone) delete this.undone[id]; this.trail = [id, ...(this.trail || []).filter(q => q !== id)]; this.started[id] = 'done'; this.done[id] = chosen[id] = method; this.show_(id, method); if (same) return false; const v = { ...(T.values?.(method) || {}), ...values }; if (this.measured[id]) v.measured = true; if (this.asked[id]) v.asked = this.asked[id]; this.G.events.emit('action', { area: this.id, task: id, choice: method, values: v }); this.quiet = 0; const who = T.after || T.ask || this.area.crew; if (this.crew[who]) this.say(who, m.after); this.settle(); return true;
  }
  // A clipboard on a stake. It puts the last job back to how it was, so a student can try another way.
  again(p, tasks) { const m = new Model(this.G, 'again'); m.box(.05, 1.12, .04, { c: C.pine, f: 'wood' }); m.at({ y: 1.12, z: .035, pitch: -.35 }, () => { m.box(.27, .36, .012, { mid: true, c: C.brown, f: 'wood' }); m.text('Take two\nHold here to put\nthe last job back\nand try another way', .24, .28, { y: -.015, z: .0075, bg: '#f6f2e6', edge: false }); m.box(.1, .03, .016, { mid: true, y: .165, z: .01, c: C.steel, f: 'steel' }); }); this.put(m, p, { solid: false, far: 40 }); const y = p.y ?? this.G.world.heightAt(p.x, p.z), last = () => (this.trail || []).find(id => (!tasks || tasks.includes(id)) && !this.locked[id] && (this.done[id] || this.started[id] === 'on')); return this.act({ id: 'again' + (tasks ? '-' + tasks[0] : ''), at: V(p.x, y + 1.1, p.z), radius: 1.6, priority: -.1, hold: 1.2, hands: 'any', start: false, sound: 'cloth', label: () => `Put "${this.data.task(last()).title}" back and try another way`, if: () => !!last(), use: () => this.back(last()) }); }
  async back(id) { if (!id) return; const G = this.G; if (!this.instant && !G.settings.reducedMotion) await G.fade?.(1, .3); this.undone = this.undone || {}; if (this.done[id]) this.undone[id] = this.done[id]; delete this.done[id]; delete this.started[id]; delete this.measured[id]; delete this.asked[id]; this.instant = true; this.show_(id, null); this.instant = false; await this.tasks[id].again?.(); this.trail = this.trail.filter(q => q !== id); if (!G.settings.reducedMotion) await G.fade?.(0, .3); }
  settle() { const open = Object.keys(this.started).some(k => this.started[k] === 'on'), k = Object.entries(this.done).map(e => e.join('=')).join(); if (!open && k && k !== this.settledOnce) { this.settledOnce = k; this.G.events.emit('area:done', { area: this.id }); } }
  show_(id, m) { for (const k in this.parts_ || {}) if (k.startsWith(id + ':')) this.parts_[k].clear(); try { this.tasks[id].show(m); } catch (e) { console.error('[island] showing ' + id + ' ' + m, e); } }
  apply(id, method) { const T = this.tasks[id]; if (!T || !this.data.method(id, method)) return false; this.instant = true; try { this.started[id] = 'done'; this.done[id] = chosen[id] = method; this.show_(id, method); } finally { this.instant = false; } return true; }
  // True while the student has begun a job here and not settled it.
  busy(id) { return this.started[id] === 'on' && this.near(26, this.focus(id) || this.a); }
  focus(id) { try { const f = this.tasks[id]?.focus?.(); if (f) return { x: f.x, z: f.z, label: f.label || this.tasks[id].t.title }; } catch (e) { console.error(e); } const s = this.spots.crew; return { x: s.x, z: s.z, label: this.tasks[id]?.t.title || this.area.name }; }
  reset() { this.done = {}; this.undone = {}; this.trail = []; this.instant = true; for (const id in this.tasks) delete chosen[id]; for (const id in this.tasks) this.show_(id, null); this.instant = false; this.started = {}; this.locked = {}; this.asked = {}; this.measured = {}; this.said = {}; this.settledOnce = ''; this.onReset?.(); }

  update(dt) {
    this.t += dt; if (this.quiet > 0) this.quiet -= dt; const c = this.G.camera.position, k = this.G.level.view * 55 / Math.max(20, this.G.camera.fov); this.vt = (this.vt || 0) - dt; if (this.vt <= 0 || this.G.shot.active) { this.vt = .25; const p = V(); for (const v of this.vis_) if (v.o.parent) { v.o.getWorldPosition(p); v.o.visible = v.on && p.distanceTo(c) < Math.max(22, v.far * k); } this.crewTick(.25); }
    for (const b of this.kids) if (b.live) b.update(); const d = Math.hypot(c.x - this.a.x, c.z - this.a.z), e = Math.hypot(this.G.player.position.x - this.a.x, this.G.player.position.z - this.a.z), n = Math.min(d, e); for (const t of this.ticks) if (n < t.r) t.f(dt, this.t);
  }
  // Far figures are not drawn, and only near ones throw a shadow. Each one costs six draws, and six more in the shadow.
  sparse(c) { const cam = this.G.camera, o = c.h.object, d = o.position.distanceTo(cam.position) * cam.fov / 55 / (this.G.level.view || 1), want = (d < 70 ? 2 : 0) + (d < 24 ? 1 : 0), n = c.h.object.children.length; if (c.thin === want && c.thinOf === o && c.thinN === n) return; c.thin = want; c.thinOf = o; c.thinN = n; o.traverse(m => { if (!m.isMesh) return; if (m.userData.casts === undefined) m.userData.casts = m.castShadow; m.visible = want > 1; m.castShadow = m.userData.casts && want === 3; }); }
  crewTick(dt) { const p = this.G.player.position; for (const k in this.crew) { const c = this.crew[k], q = c.h.object.position; this.sparse(c); if (c.fig === c.me() && c.figures.length > 1 && !c.keep) c.spawn(c.figures.find(f => f !== c.fig)); const near = Math.hypot(q.x - p.x, q.z - p.z) < 5.5; if (c.look > 0) { c.look -= dt; continue; } if (near !== !!c.watch) { c.watch = near; c.h.lookAt(near ? this.G.player.object : null); } } }
}

// Another colour for a jacket, so two people who share a figure do not look alike.
export function dye(h, turn) {
  h.object.traverse(o => { if (!o.isMesh || !/cloth/.test(o.material.name) || o.userData.dyed) return; o.userData.dyed = 1; const s = o.material, m = s.clone(); m.defines = { ...s.defines }; const b = s.onBeforeCompile; m.onBeforeCompile = (x, r) => { b?.call(s, x, r); x.fragmentShader = x.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n{ float a = ${turn.toFixed(3)}, c = cos( a ), s = sin( a ); vec3 k = vec3( .57735 ), v = diffuseColor.rgb; diffuseColor.rgb = clamp( v * c + cross( k, v ) * s + k * dot( k, v ) * ( 1. - c ), 0., 1. ); }`); }; m.customProgramCacheKey = () => 'dye' + turn + (s.customProgramCacheKey?.() || ''); o.material = m; });
}
