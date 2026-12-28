// An animated person: a generated character from assets/people when there is one, otherwise a plain stand-in.
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { bakeGeometry } from './assets.js';

const FALL = { carry_idle: ['idle'], carry_walk: ['walk'], pickup: ['use', 'idle'], putdown: ['use', 'pickup', 'idle'], talk: ['idle'], wave: ['talk', 'idle'], use: ['idle'], run: ['walk'], walk: [], idle: [], sit: ['idle'] };
let list = null;
export async function peopleList(G) { if (list) return list; try { const j = await G.assets.json('assets/people/people.json'); list = Array.isArray(j) ? j : j.people || Object.values(j); } catch { list = []; } return list; }

function standIn(seed = 0) {
  const g = new THREE.Group(), M = (c, r = .8) => new THREE.MeshStandardMaterial({ color: c, roughness: r }); const jackets = [0xd2622a, 0x2f5d7c, 0x4d6b3c, 0x8a3b3b, 0x5b5b63]; const skins = [0xc99472, 0x8a5a3c, 0xe0b08f, 0x6b4430]; const ja = M(jackets[seed % 5]), tr = M(0x343a42), sk = M(skins[seed % 4], .6), bo = M(0x2a211b, .7);
  const cap = (r, l, m) => { const x = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 6, 14), m); x.castShadow = x.receiveShadow = true; return x; }; const j = {}; const node = (n, p, x, y, z) => { const o = new THREE.Group(); o.position.set(x, y, z); p.add(o); return (j[n] = o); };
  const hips = node('hips', g, 0, .95, 0), chest = node('chest', hips, 0, .12, 0); let m = cap(.145, .12, tr); m.scale.set(1.1, 1, .8); hips.add(m); m = cap(.165, .30, ja); m.position.y = .24; m.scale.set(1.12, 1, .74); chest.add(m); const head = node('head', chest, 0, .62, 0); m = new THREE.Mesh(new THREE.SphereGeometry(.105, 20, 16), sk); m.scale.set(.9, 1.16, 1); m.position.y = .08; m.castShadow = true; head.add(m); m = cap(.05, .06, sk); m.position.y = -.05; head.add(m); m = new THREE.Mesh(new THREE.SphereGeometry(.113, 20, 12, 0, 6.3, 0, 1.6), bo); m.position.set(0, .1, -.008); head.add(m);
  for (const s of [-1, 1]) { const k = s < 0 ? 'R' : 'L'; const ul = node('ul' + k, hips, s * .095, -.03, 0), ll = node('ll' + k, ul, 0, -.42, 0); m = cap(.075, .30, tr); m.position.y = -.2; ul.add(m); m = cap(.055, .30, tr); m.position.y = -.19; ll.add(m); m = cap(.05, .15, bo); m.rotation.x = Math.PI / 2; m.position.set(0, -.44, .055); ll.add(m); const ua = node('ua' + k, chest, s * .205, .42, 0), la = node('la' + k, ua, 0, -.28, 0); m = cap(.05, .2, ja); m.position.y = -.13; ua.add(m); m = cap(.042, .18, ja); m.position.y = -.11; la.add(m); m = new THREE.Mesh(new THREE.SphereGeometry(.048, 12, 10), sk); m.position.y = -.27; la.add(m); node('hand' + k, la, 0, -.27, 0); }
  g.userData.joints = j; return g;
}

export class Actor {
  constructor(G) { this.G = G; this.object = new THREE.Group(); this.speed = 0; this.phase = 0; this.motion = 'idle'; this.carry = false; this.once = null; this.look = null; this.lookW = 0; this.yawRate = 0; this.lean = 0; this.sitting = false; this.act = {}; this.w = {}; this.nat = {}; this.y0 = 0; }

  async load(name, seed = 0) {
    const L = await peopleList(this.G); const p = L.find(x => x.name === name) || (name && L.length ? L[seed % L.length] : L[0]); this.info = p || null;
    if (p) try { const g = await this.G.assets.glb('assets/people/' + (p.file || p.name + '.glb')); this._use(g, p); return this; } catch (e) { console.warn('[island] person model failed, using the stand-in', p.name, e.message); }
    this._stand(seed); return this;
  }
  _clear() { if (this.body) this.object.remove(this.body); this.mixer = null; this.act = {}; this.w = {}; this.nat = {}; this.bones = null; this.joints = null; this.socket = null; }
  _stand(seed) { this._clear(); this.body = standIn(seed); this.joints = this.body.userData.joints; this.object.add(this.body); this.clips = ['idle', 'walk', 'run', 'carry_idle', 'carry_walk', 'pickup', 'putdown', 'use', 'talk', 'wave', 'sit']; this.height = 1.75; }
  _use(g, p) {
    this._clear(); const b = this.body = cloneSkinned(g.scene); this.object.add(b); b.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; for (const m of [].concat(o.material)) if (m.defines && !('FACE_FILL' in m.defines)) { m.defines = { ...m.defines, FACE_FILL: '' }; m.needsUpdate = true; } } }); b.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(b, true), h = bb.max.y - bb.min.y; if (p.height && h > .1 && Math.abs(h - p.height) / p.height > .15) b.scale.multiplyScalar(p.height / h); this.height = p.height || h;
    this.mixer = new THREE.AnimationMixer(b); const cm = p.clips && !Array.isArray(p.clips) ? p.clips : null; for (const c of g.animations) { let n = c.name; if (cm) for (const k in cm) if (cm[k] === c.name) n = k; const a = this.mixer.clipAction(c); a.play(); a.setEffectiveWeight(0); this.act[n] = a; this.w[n] = 0; } this.clips = Object.keys(this.act);
    const B = this.bones = {}; this.socket = b.getObjectByName('socket_carry') || null; b.traverse(o => { if (!o.isBone) return; const n = o.name.toLowerCase().replace(/^mixamorig[:_]?/, '').replace(/[^a-z0-9]/g, ''), left = /left|^l(?=[a-z])|l$|l\d*$/.test(n), k = /left/.test(n) ? 'L' : /right/.test(n) ? 'R' : /(^|[^a-z])l([^a-z]|$)|\.l$|_l$/.test(o.name.toLowerCase()) ? 'L' : /(^|[^a-z])r([^a-z]|$)|\.r$|_r$/.test(o.name.toLowerCase()) ? 'R' : left ? 'L' : ''; const set = (q) => { if (!B[q]) B[q] = o; }; if (/hand/.test(n) && !/thumb|index|middle|ring|pinky|finger/.test(n)) set('hand' + k); else if (/toe/.test(n) && !/end/.test(n)) set('toe' + k); else if (/foot|ankle/.test(n)) set('foot' + k); else if (/upleg|thigh|upperleg/.test(n)) set('ul' + k); else if (/leg|calf|shin/.test(n)) set('ll' + k); else if (/^head$/.test(n)) set('head'); else if (/neck/.test(n)) set('neck'); else if (/hips|pelvis|^root$/.test(n)) set('hips'); else if (/spine/.test(n)) B.spine = o; else if (/forearm|lowerarm/.test(n)) set('la' + k); else if (/upperarm|uparm|(left|right)arm$/.test(n)) set('ua' + k); });
    for (const n of ['walk', 'run', 'carry_walk']) if (this.act[n]) this.nat[n] = p.speeds?.[n] || this._natural(n);
    this._weights('idle', 1); this.mixer.update(0);
  }
  // Ground speed at which a walking clip does not slide: the backward speed of the foot that is on the ground.
  _natural(n) {
    const a = this.act[n], d = a.getClip().duration, F = ['L', 'R'].map(k => this.bones['toe' + k] || this.bones['foot' + k]).filter(Boolean); if (!F.length) return n === 'run' ? 3.6 : 1.35;
    for (const k in this.act) this.act[k].setEffectiveWeight(k === n ? 1 : 0); const N = 40, pos = F.map(() => []); const inv = new THREE.Matrix4(), v = new THREE.Vector3(); this.object.updateWorldMatrix(true, true); inv.copy(this.object.matrixWorld).invert();
    for (let i = 0; i <= N; i++) { a.time = d * i / N * .9999; this.mixer.update(0); this.body.updateMatrixWorld(true); F.forEach((f, j) => pos[j].push(v.setFromMatrixPosition(f.matrixWorld).applyMatrix4(inv).clone())); }
    const sp = []; pos.forEach(p => { const lo = Math.min(...p.map(q => q.y)), hi = Math.max(...p.map(q => q.y)); for (let i = 0; i < N; i++) if ((p[i].y + p[i + 1].y) / 2 < lo + (hi - lo) * .18) sp.push(-(p[i + 1].z - p[i].z) / (d / N)); }); sp.sort((x, y) => x - y); const m = sp[sp.length >> 1]; a.time = 0; return m > .3 ? m : (n === 'run' ? 3.6 : 1.35);
  }
  has(n) { return this.clips.includes(n); }
  resolve(n) { if (this.has(n)) return n; for (const f of FALL[n] || ['idle']) if (this.has(f)) return f; return 'idle'; }
  _weights(n, v) { this.w[n] = v; this.act[n]?.setEffectiveWeight(v); }

  // Play a clip. once: runs through and returns to walking or standing. Resolves when done.
  play(name, { once = false, then, mark, speed = 1 } = {}) {
    const n = this.resolve(name); if (!this.body || this.mixer && !this.act[n]) { mark?.(); then?.(); return Promise.resolve(); } return new Promise(ok => { const done = () => { const m = this._late; this._late = null; m?.(); then?.(); ok(); }; if (this.once) this.once.done(); if (name === 'idle' || !name) { this.once = null; done(); return; } const dur = this.mixer ? this.act[n].getClip().duration / speed : ({ pickup: 1, putdown: 1, use: 1.4, wave: 1.8, talk: 3 }[name] || 1.4); if (this.mixer) { this.act[n].time = 0; this.act[n].setEffectiveTimeScale(speed); } const ev = this.info?.events?.[n], at = ev ? Object.values(ev)[0] / speed : dur * .5; this.once = { n, name, t: 0, dur, at, mark, loop: !once, done: () => { if (!done.x) { done.x = 1; done(); } } }; if (!once) ok(); });
  }
  stop() { if (this.once) { const o = this.once; this._late = o.mark; this.once = null; o.done(); } }

  update(dt) {
    const v = this.speed, run = 2.6; const o = this.once; if (o) { o.t += dt; if (o.mark && o.t >= o.at) { const m = o.mark; o.mark = null; m(); } if (!o.loop && o.t >= o.dur - .12) { this._late = o.mark; this.once = null; o.done(); } else if (v > .5 && o.loop) this.once = null; }
    if (this.mixer) {
      const W = {}; if (this.once) W[this.once.n] = 1; else { const idle = this.resolve(this.carry ? 'carry_idle' : 'idle'), walk = this.resolve(this.carry ? 'carry_walk' : 'walk'), rn = this.resolve('run'); const nw = this.nat[walk] || 1.35, nr = this.nat[rn] || 3.6; const kw = Math.min(1, v / Math.min(1.0, nw * .75)); const kr = this.carry || rn === walk ? 0 : THREE.MathUtils.smoothstep(v, nw * 1.35, nr * .85); W[idle] = 1 - kw; W[walk] = (W[walk] || 0) + kw * (1 - kr); if (kr > 0) W[rn] = (W[rn] || 0) + kw * kr;
        // walk and run share one phase, advanced by distance, so feet stay planted
        const stride = c => (this.nat[c] || 1.35) * this.act[c].getClip().duration; const S = stride(walk) * (1 - kr) + (kr > 0 ? stride(rn) * kr : 0); this.phase = (this.phase + v * dt / S) % 1; for (const c of new Set([walk, rn])) if (this.act[c] && (c !== idle)) { this.act[c].setEffectiveTimeScale(0); this.act[c].time = this.phase * this.act[c].getClip().duration; } }
      const k = 1 - Math.exp(-dt * (this.once ? 9 : 11)); for (const n in this.act) { const t = W[n] || 0; let w = this.w[n] + (t - this.w[n]) * k; if (w < .002) w = 0; this._weights(n, w); if (this.once && this.once.n === n) this.act[n].setEffectiveTimeScale(1); } this.mixer.update(dt); this._after(dt);
    } else if (this.joints) this._procedural(dt);
  }
  _after(dt) { // sitting, looking and leaning on top of the clip
    const B = this.bones; if (this.sitting && !this.has('sit')) { for (const k of ['L', 'R']) { B['ul' + k]?.rotateX(-1.42); B['ll' + k]?.rotateX(1.45); } if (this.steering) { this.object.updateMatrixWorld(true); const ax = this._ax || (this._ax = new THREE.Vector3()); ax.set(1, 0, 0).transformDirection(this.object.matrixWorld); for (const k of ['L', 'R']) { this._turn(B['ua' + k], ax, -.72); this._turn(B['la' + k], ax, -.78); } } }
    const h = B.head || B.neck; if (h && this.lookW > .01) { const hp = this._hp || (this._hp = new THREE.Vector3()); h.getWorldPosition(hp); const t = this._lt || (this._lt = new THREE.Vector3()); t.copy(this.look || hp).sub(hp); const yaw = THREE.MathUtils.clamp(this._wrap(Math.atan2(t.x, t.z) - this._worldYaw()), -1.1, 1.1), pit = THREE.MathUtils.clamp(-Math.atan2(t.y, Math.hypot(t.x, t.z)), -.5, .5); if (this.look) { this._ly = yaw; this._lp = pit; } const q = this._lq || (this._lq = new THREE.Quaternion()); const pq = h.parent.getWorldQuaternion(new THREE.Quaternion()), bq = this.object.getWorldQuaternion(new THREE.Quaternion()); q.setFromEuler(new THREE.Euler((this._lp || 0) * this.lookW, (this._ly || 0) * this.lookW * .8, 0, 'YXZ')); const wq = bq.clone().multiply(q).multiply(bq.clone().invert()); h.quaternion.premultiply(pq.clone().invert().multiply(wq).multiply(pq)); }
    const g = this.look ? 1 : 0; this.lookW += (g - this.lookW) * (1 - Math.exp(-dt * 5));
  }
  // Turn a bone about an axis given in world space.
  _turn(b, axis, a) { if (!b) return; const q = b.parent.getWorldQuaternion(new THREE.Quaternion()), i = q.clone().invert(), r = new THREE.Quaternion().setFromAxisAngle(axis, a); b.quaternion.premultiply(i.multiply(r).multiply(q)); b.updateMatrixWorld(true); }
  _worldYaw() { const e = this._e || (this._e = new THREE.Euler()); e.setFromQuaternion(this.object.getWorldQuaternion(new THREE.Quaternion()), 'YXZ'); return e.y; }
  _wrap(a) { while (a > Math.PI) a -= 6.283185; while (a < -Math.PI) a += 6.283185; return a; }
  _procedural(dt) {
    const j = this.joints, v = this.speed, kr = THREE.MathUtils.smoothstep(v, 2.2, 4), stride = 1.45 + 1.1 * kr; this.phase = (this.phase + v * dt / stride) % 1; const kw = this._kw = (this._kw || 0) + (Math.min(1, v / .9) - (this._kw || 0)) * (1 - Math.exp(-dt * 12)); const p = this.phase * 6.2832, t = this.G.loop.time; const A = (.52 + .38 * kr) * kw;
    for (const [k, s] of [['L', 0], ['R', Math.PI]]) { const f = Math.sin(p + s); j['ul' + k].rotation.x = -f * A - .08 * kr; j['ll' + k].rotation.x = Math.max(0, Math.cos(p + s + .4)) * (.75 + .75 * kr) * kw + .06; j['ua' + k].rotation.x = f * A * .85; j['la' + k].rotation.x = -.18 - 1.1 * kr * kw; j['ua' + k].rotation.z = (k === 'L' ? 1 : -1) * .09; }
    j.hips.position.y = .95 + Math.abs(Math.cos(p)) * (.035 + .03 * kr) * kw - .02 * kw + Math.sin(t * 1.6) * .004; j.chest.rotation.x = .05 * kw + .16 * kr; j.chest.rotation.y = Math.sin(p) * .1 * kw; j.head.rotation.set(0, 0, 0);
    const arm = (ux, lx, uz = .1) => { for (const k of ['L', 'R']) { j['ua' + k].rotation.x = ux; j['la' + k].rotation.x = lx; j['ua' + k].rotation.z = (k === 'L' ? 1 : -1) * uz; } }; if (this.carry) arm(-.55, -1.05, .02); if (this.sitting) { for (const k of ['L', 'R']) { j['ul' + k].rotation.x = -1.45; j['ll' + k].rotation.x = 1.35; } arm(-.8, -.6, .05); j.chest.rotation.x = 0; }
    const o = this.once; if (o) { const f = Math.min(1, o.t / o.dur), b = Math.sin(f * Math.PI); if (o.name === 'pickup' || o.name === 'putdown') { j.chest.rotation.x = b * 1.0; j.hips.position.y = .95 - b * .28; for (const k of ['L', 'R']) { j['ul' + k].rotation.x = -b * 1.0; j['ll' + k].rotation.x = b * 1.35; } arm(-.5 - b * .4, -.5, .02); } else if (o.name === 'wave') { j.uaR.rotation.z = -2.5 * b; j.laR.rotation.x = -.3 - .4 * Math.sin(t * 9); } else if (o.name === 'talk') { j.laR.rotation.x = -.9 + .25 * Math.sin(t * 4); j.laL.rotation.x = -.6 + .2 * Math.sin(t * 3.1); } else arm(-.95, -.55 + .12 * Math.sin(t * 9), .02); }
    if (this.look) { const hp = this._hp || (this._hp = new THREE.Vector3()); j.head.getWorldPosition(hp); j.head.rotation.y = THREE.MathUtils.clamp(this._wrap(Math.atan2(this.look.x - hp.x, this.look.z - hp.z) - this._worldYaw()), -1, 1); }
  }
  // Midpoint between the hands in the actor's own space, used to hold carried things.
  hands(out) { if (this.socket) return this.object.worldToLocal(this.socket.getWorldPosition(out)); const a = this._ha || (this._ha = new THREE.Vector3()), B = this.bones, j = this.joints; const L = B ? B.handL : j?.handL, R = B ? B.handR : j?.handR; if (!L || !R) return out.set(0, this.height * .6, .35); L.getWorldPosition(out); R.getWorldPosition(a); out.add(a).multiplyScalar(.5); return this.object.worldToLocal(out); }
}

export class People {
  constructor(G) { this.G = G; this.all = new Set(); this.n = 0; }
  names() { return peopleList(this.G); }
  // Returns at once; the model fades in when loaded. handle.ready resolves then.
  spawn(name, { x = 0, z = 0, yaw = 0, clip = 'idle', solid = true } = {}) {
    const G = this.G, a = new Actor(G), o = a.object, seed = this.n++; o.name = 'person:' + name; G.world.place(o, x, z, yaw); const g = G.physics.ground(x, z, o.position.y + 1.2); o.position.y = g.y; let path = null, rm = solid ? G.physics.addCylinder(x, z, .28, g.y, g.y + 1.7, { camera: false, walk: false }) : null; let col = rm;
    const h = { name, object: o, actor: a, speed: 1.35, play: (c, opt) => { path = null; return a.play(c, { once: false, ...opt }); }, stop: () => a.stop(), lookAt: v => { a.look = v ? (v.isObject3D ? v.getWorldPosition(new THREE.Vector3()) : v.isVector3 ? v : new THREE.Vector3(v.x, v.y ?? 1.6, v.z)) : null; h._lookObj = v?.isObject3D ? v : null; }, face: (fx, fz) => { h._face = Math.atan2(fx - o.position.x, fz - o.position.z); },
      walkTo: (tx, tz, { speed = 1.35, run = false } = {}) => new Promise(ok => { col?.(); col = null; a.stop(); path?.ok(false); path = { tx, tz, s: run ? 3.4 : speed, ok, stuck: 0 }; }),
      remove: () => { col?.(); o.removeFromParent(); this.all.delete(h); path?.ok(false); path = null; },
      update: dt => { const d2 = o.position.distanceToSquared(G.camera.position); if (h._lookObj) { h._lookObj.getWorldPosition(a.look); a.look.y += h._lookObj === G.player?.object ? 1.55 : 0; } let sp = 0; if (path) { const dx = path.tx - o.position.x, dz = path.tz - o.position.z, d = Math.hypot(dx, dz); if (d < .12) { const p = path; path = null; if (solid) col = G.physics.addCylinder(o.position.x, o.position.z, .28, o.position.y, o.position.y + 1.7, { camera: false, walk: false }); p.ok(true); } else { const y = Math.atan2(dx, dz), t = a._wrap(y - o.rotation.y); o.rotation.y += THREE.MathUtils.clamp(t, -4 * dt, 4 * dt); sp = Math.min(path.s, d * 3) * Math.max(.15, Math.cos(Math.min(1.5, Math.abs(t)))); const px = o.position.x, pz = o.position.z; o.position.x += Math.sin(o.rotation.y) * sp * dt; o.position.z += Math.cos(o.rotation.y) * sp * dt; G.physics.push(o.position, .26, o.position.y + .4, o.position.y + 1.6); const g = G.physics.ground(o.position.x, o.position.z, o.position.y + .45); o.position.y += (g.y - o.position.y) * (1 - Math.exp(-dt * 14)); path.stuck = Math.hypot(o.position.x - px, o.position.z - pz) < sp * dt * .2 ? path.stuck + dt : 0; if (path.stuck > 1.2) o.position.x += (Math.random() - .5) * .6, o.position.z += (Math.random() - .5) * .6, path.stuck = 0; } } else if (h._face !== undefined) { const t = a._wrap(h._face - o.rotation.y); o.rotation.y += THREE.MathUtils.clamp(t, -3 * dt, 3 * dt); if (Math.abs(t) < .02) delete h._face; }
        a.speed += (sp - a.speed) * (1 - Math.exp(-dt * 10)); o.visible = d2 < 160 * 160; h._acc = (h._acc || 0) + dt; const every = d2 > 60 * 60 ? .1 : d2 > 30 * 30 ? .045 : 0; if (h._acc >= every && o.visible) { a.update(h._acc); h._acc = 0; } } };
    h.ready = a.load(name, seed).then(() => { if (clip && clip !== 'idle') a.play(clip); if (a.mixer) for (const k in a.act) a.act[k].time = Math.random() * a.act[k].getClip().duration; return h; }); this.all.add(h); return h;
  }
  update(dt) { for (const h of this.all) h.update(dt); }
}
