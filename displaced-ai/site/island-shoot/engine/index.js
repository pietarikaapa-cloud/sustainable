// Island Shoot engine. createGame() returns the shared object G described in API.md.
import * as THREE from 'three';
import { patchChunks, shared } from './chunks.js';
import { Assets } from './assets.js';
import { Pipeline, LEVELS, guessQuality } from './render.js';
import { Weather, STATES } from './weather.js';
import { World, loadWorldData } from './world.js';
import { Physics } from './physics.js';
import { Input } from './input.js';
import { Player, ChaseCam } from './player.js';
import { People, peopleList } from './actor.js';
import { Interact } from './interact.js';
import { Shot } from './shot.js';
import { Sound } from './audio.js';
import { Save } from './save.js';
import { Lights } from './lights.js';
import { makeMats } from './mats.js';
import * as kit from './kit.js';
import { buildAreas } from './areas.js';
import { Vehicles } from './vehicles.js';
import { createPlainUI } from './plain-ui.js';

const SETTINGS = { quality: 'auto', reducedMotion: false, invertY: false, pointerLock: true, sensitivity: 1, textScale: 1 };

function events() { const m = new Map(), told = new WeakSet(); return { on(n, f) { let s = m.get(n); if (!s) m.set(n, s = new Set()); s.add(f); return () => s.delete(f); }, once(n, f) { const off = this.on(n, d => { off(); f(d); }); return off; }, emit(n, d = {}) { const s = m.get(n); if (s) for (const f of [...s]) try { f(d); } catch (e) { if (!told.has(f)) { told.add(f); console.error('[island] event', n, e); } } } }; }

export async function createGame({ canvas, uiRoot, quality, onProgress = () => {} }) {
  patchChunks(); const G = { THREE, kit, save: Save, events: events(), paused: false, ready: false, version: 1, later: [] };
  const mm = matchMedia('(prefers-reduced-motion: reduce)').matches; G.settings = { ...SETTINGS, reducedMotion: mm, ...(Save.get('settings') || {}) };
  G.set = (k, v) => { G.settings[k] = v; Save.set('settings', G.settings); if (k === 'sensitivity') G.input.sens = v; G.events.emit('setting', { key: k, value: v }); };
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); } catch (e) { const x = new Error('This browser cannot show 3D graphics (WebGL2).'); x.code = 'webgl'; x.cause = e; throw x; }
  const pick = quality && quality !== 'auto' ? quality : G.settings.quality !== 'auto' ? G.settings.quality : guessQuality(renderer.getContext()); G.quality = LEVELS[pick] ? pick : 'medium'; G.level = LEVELS[G.quality]; G.renderer = renderer; G.canvas = canvas; canvas.tabIndex = 0; canvas.style.touchAction = 'none'; canvas.style.outline = 'none';
  G.scene = new THREE.Scene(); G.camera = new THREE.PerspectiveCamera(55, 1, .08, 5000);
  const fns = new Set(); G.loop = { time: 20, frame: 0, add(f) { fns.add(f); return () => fns.delete(f); } };
  const A = G.assets = new Assets(G); A.expect = 90; let shown = 0; A.onProgress = f => { shown = Math.max(shown, Math.min(.92, f * .92)); onProgress(shown); };
  // clock: minutes since midnight. rate is game minutes per real second.
  G.time = { minutes: 420, rate: .43, running: false, set(m) { const j = Math.abs(m - this.minutes) > 6; this.minutes = m; this._last = Math.floor(m); this._end = m >= 1140; if (j && G.sky?.started) { G.sky.update(0); G.sky.refresh(); G.pipeline.exposure = G.pipeline.exposureFor(shared.uSun.value.y, G.weather.state); } G.events.emit('time', { minutes: m }); } };

  const [data] = await Promise.all([loadWorldData(A), A.loadManifest()]); G.weather = new Weather(G); G.physics = null; const world = new World(G, data); G.physics = new Physics(world); G.pipeline = new Pipeline(G);
  G.props = { load: async (n, o) => { const p = await A.prop(n, o); G.scene.add(p); p.visible = true; return p; }, names: () => A.names(), size: n => A.manifest[n]?.size || null };
  G.lights = new Lights(G); G.input = new Input(G, canvas); G.input.sens = G.settings.sensitivity; G.interact = new Interact(G); G.shot = new Shot(G); G.audio = new Sound(G); G.player = new Player(G); G.cam = new ChaseCam(G); G.people = new People(G); G.ui = createPlainUI(uiRoot || document.body, G); G.data = null; G.game = null;
  G.mats = await makeMats(G); world.keep.push({ x: -130, z: 79, r: 7 }, { x: world.dunes.x - 39, z: world.dunes.z, r: 1 }, { x: world.areas.set.x + 9, z: world.areas.set.z + 1, r: 10 });
  await Promise.all([world.plant(A), buildAreas(G), G.player.setAvatar(null)]); G.vehicles = new Vehicles(G); const bs = world.areas.transport.spots.buggy; G.vehicles.buggy.place(bs.x, bs.z, bs.yaw);

  // fades, pause, saving
  let fade = null; G.fade = (to, secs = .6) => new Promise(ok => { fade?.ok(); fade = { from: G.pipeline.fade, to, secs: Math.max(.01, secs), t: 0, ok }; });
  G.pause = () => { if (G.paused) return; G.paused = true; G.input.unlock(); G.input.keys.clear(); G.audio.suspend(); G.events.emit('pause'); }; G.resume = () => { if (!G.paused) return; G.paused = false; G.audio.resume(); last = 0; G.events.emit('resume'); }; G.togglePause = () => (G.paused ? G.resume() : G.pause());
  G.saveGame = (slot = 'auto') => { const p = G.player, b = G.vehicles.buggy, r = n => Math.round(n * 1e3) / 1e3; if (p.driving && p.driving !== b) return null; const s = { v: 1, at: Date.now(), player: [r(p.position.x), r(p.position.z), r(p.yaw)], driving: p.driving === b, buggy: [r(b.object.position.x), r(b.object.position.z), r(b.yaw), r(b.battery)], boat: G.vehicles.boat.state === 'moving' ? G.vehicles.boat.trip.to : G.vehicles.boat.state, minutes: r(G.time.minutes), weather: G.weather.name, wet: r(G.weather.wet), forecast: G.weather.forecast, auto: G.weather.auto, data: {} }; G.events.emit('save', s); Save.set('slot:' + slot, s); return s; };
  G.loadGame = (slot = 'auto') => { const s = Save.get('slot:' + slot); if (!s || s.v !== 1) return null; const p = G.player, b = G.vehicles.buggy; if (p.driving === b) b.exit(); p.driving = null; G.vehicles.boat.riders = null; G.weather.forecast = s.forecast; G.weather.auto = s.auto; G.weather.set(s.weather, 0); G.weather.wet = s.wet; G.time.set(s.minutes); G.vehicles.boat.set(s.boat); b.place(s.buggy[0], s.buggy[1], s.buggy[2]); b.battery = s.buggy[3]; if (s.driving) { b.enter(); G.cam.reset(); } else p.teleport(...s.player); G.events.emit('load', s); return s; };
  G.hasSave = (slot = 'auto') => !!Save.get('slot:' + slot);

  const f = new THREE.Vector3(); let last = 0, raf = 0, lost = false, hold = false;
  function tick(dt, draw = true) {
    const I = G.input; G.loop.frame++; I.poll(dt);
    if (!G.paused) {
      G.loop.time += dt; shared.uTime.value = G.loop.time; const T = G.time; if (T.running) { T.minutes += T.rate * dt; const m = Math.floor(T.minutes); if (m !== T._last) { T._last = m; G.events.emit('time', { minutes: T.minutes }); if (m >= 1140 && !T._end) { T._end = true; G.events.emit('day:end', {}); } } }
      G.weather.update(dt); const n = Math.max(1, Math.ceil(dt / .034)); for (let i = 0; i < n; i++) { G.vehicles.update(dt / n); G.player.update(dt / n); if (!i) { I.hits.delete('jump'); } } G.people.update(dt); G.interact.update(dt); G.shot.update(dt); G.cam.update(dt); for (const g of [...fns]) try { g(dt, G.loop.time); } catch (e) { fns.delete(g); console.error('[island] loop function removed after an error', e); }
    }
    if (fade) { fade.t += dt; const k = Math.min(1, fade.t / fade.secs); G.pipeline.fade = fade.from + (fade.to - fade.from) * k; if (k >= 1) { const o = fade.ok; fade = null; o(); } }
    I.end(); if (!draw) return; G.camera.getWorldDirection(f); G.sky.focus = (G.sky.focus || new THREE.Vector3()).copy(G.camera.position).addScaledVector(f, G.sky.nearR * .55); G.sky.update(G.paused ? 0 : dt); world.update(dt); G.lights.update(); G.audio.update(dt); G.pipeline.render(dt);
  }
  G.loop.step = (dt = 1 / 30, n = 1, draw = false) => { for (let i = 0; i < n; i++) tick(dt, draw && i === n - 1); }; // tests: run the game by hand
  G.loop.manual = on => { hold = on; last = 0; };
  function frame(now) { raf = requestAnimationFrame(frame); if (hold || lost) return; const dt = last ? Math.min(.1, (now - last) / 1000) : 1 / 60; const real = last ? (now - last) / 1000 : 0; last = now; tick(dt); if (!G.paused) { G.pipeline.adapt(real); if (G.pipeline.slow >= 2) { G.pipeline.slow = 0; if (G.pipeline.on.ao || G.pipeline.on.shafts) { G.pipeline.on.ao = G.pipeline.on.shafts = false; } else if (G.pipeline.on.bloom) G.pipeline.on.bloom = false; } } }

  const size = () => { const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; if (w < 2 || h < 2) return; G.camera.aspect = w / h; G.cam.fov = w < h ? 68 : 55; if (!G.shot.active) G.camera.fov = G.cam.fov; G.camera.updateProjectionMatrix(); G.pipeline.setSize(w, h, devicePixelRatio || 1); world.scatter.dirty = true; }; new ResizeObserver(size).observe(canvas); size(); G.resize = size;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; G.contextLost = true; G.events.emit('context:lost'); G.pause(); }); canvas.addEventListener('webglcontextrestored', () => { setTimeout(() => { lost = false; G.contextLost = false; world.terrain.restore(); G.pipeline.size.set(0, 0); G.pipeline._alloc(); G.sky.envRT = null; G.sky.pmrem = new THREE.PMREMGenerator(renderer); world.rain.bakeTop(); G.sky.refresh(); world.scatter.dirty = true; last = 0; G.events.emit('context:restored'); }, 0); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.ready && !hold) G.pause(); });
  G.events.on('input:pause', () => { if (G.shot.active) { G.shot.skip(); } });
  G.dispose = () => { cancelAnimationFrame(raf); renderer.dispose(); };

  // The rest of the island: far props and rocks, three at a time, with their textures sent to the graphics card in small portions.
  const stream = async () => {
    const jobs = G.later.sort((a, b) => a.d - b.d), rest = ms => new Promise(r => setTimeout(r, ms)); let i = 0; const seen = new Set(); G.scene.traverse(o => { if (o.isMesh) seen.add(o); });
    const work = async () => { while (i < jobs.length) { const j = jobs[i++]; try { await j.run(); } catch (e) { console.error('[island] part of the island did not load', e); } const tx = new Set(); G.scene.traverse(o => { if (!o.isMesh || seen.has(o)) return; seen.add(o); for (const m of [].concat(o.material)) for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]?.image) tx.add(m[k]); }); let t0 = performance.now(); for (const t of tx) { if (!lost) renderer.initTexture(t); if (performance.now() - t0 > 10) { await rest(0); t0 = performance.now(); } } } };
    await Promise.all([work(), work(), work()]); G.later = []; world.rain.bakeTop(); G.sky.far.shadow.needsUpdate = true; world.scatter.dirty = true; G.complete = true; G.events.emit('world:ready', {});
  };
  G.player.teleport(world.spawn.x, world.spawn.z, world.spawn.yaw); G.time.set(G.time.minutes); G.weather.set('clear', 0); G.sky.focus = G.player.position.clone(); G.cam.update(0); G.sky.update(0); world.rain.bakeTop(); G.sky.refresh(); G.pipeline.exposure = G.pipeline.exposureFor(shared.uSun.value.y, G.weather.state);
  onProgress(.95); try { await renderer.compileAsync(G.scene, G.camera); } catch { /* compiled on first draw instead */ } world.update(0); G.lights.update(); G.pipeline.render(0); onProgress(1); G.pipeline.dynamic = true; raf = requestAnimationFrame(frame); G.ready = true; G.events.emit('ready', {}); G.streamed = stream(); return G;
}
export { STATES as WEATHER, peopleList };
