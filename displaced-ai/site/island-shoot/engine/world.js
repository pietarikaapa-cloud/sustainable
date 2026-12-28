// The island: loads the baked data and puts terrain, sea, sky, plants and rocks together.
import * as THREE from 'three';
import { Terrain, Grass } from './terrain.js';
import { Sea } from './sea.js';
import { Sky } from './sky.js';
import { Rain } from './weather.js';
import { Scatter } from './scatter.js';
import { bakeGeometry } from './assets.js';

const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const W = 'assets/world/';

export async function loadWorldData(A) {
  const range = n => [...Array(n).keys()];
  const [world, height, noise, maskA, maskB, water, ...rest] = await Promise.all([A.json(W + 'world.json'), A.bin(W + 'height.bin'), A.bin(W + 'noise3d.bin'), A.image(W + 'maskA.webp'), A.image(W + 'maskB.webp'), A.image(W + 'water_n.webp'), ...range(8).map(i => A.image(W + `ground/a${i}.webp`)), ...range(8).map(i => A.image(W + `ground/n${i}.webp`))]);
  return { world, height: new Uint16Array(height), noise: new Uint8Array(noise), maskA, maskB, water, ground: { a: rest.slice(0, 8), n: rest.slice(8) } };
}

export class World {
  constructor(G, data) {
    this.G = G; this.data = data.world; G.world = this; const w = data.world;
    G.sky = new Sky(G, data.noise); this.terrain = new Terrain(G, data); this.sea = new Sea(G, this.terrain, data.water); this.grass = new Grass(G, this.terrain); this.rain = new Rain(G); this.scatter = new Scatter(G);
    this.areas = {}; for (const k in w.areas) this.areas[k] = { x: w.areas[k].x, z: w.areas[k].z, r: w.areas[k].r, y: this.heightAt(w.areas[k].x, w.areas[k].z) };
    this.camp = { ...w.camp }; this.dunes = { ...w.dunes }; this.paths = w.paths; this.spawn = w.spawn; this.size = w.size; this.props = []; this.keep = []; // discs kept clear of plants
  }
  heightAt(x, z) { return this.terrain.heightAt(x, z); }
  normalAt(x, z, out) { return this.terrain.normalAt(x, z, out); }
  surfaceAt(x, z) { return this.terrain.surfaceAt(x, z); }
  // Sits an object on the ground at x,z facing yaw. {align:true} tilts it with the slope, {y} adds height.
  place(obj, x, z, yaw = 0, { align = false, y = 0 } = {}) {
    obj.position.set(x, this.heightAt(x, z) + y, z); obj.rotation.set(0, yaw, 0);
    if (align) { const n = this.normalAt(x, z), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n); obj.quaternion.premultiply(q); }
    if (!obj.parent) this.G.scene.add(obj); obj.updateMatrixWorld(true); return obj;
  }
  zoneAt(x, z) {
    for (const k in this.areas) { const a = this.areas[k]; if ((x - a.x) ** 2 + (z - a.z) ** 2 < a.r * a.r) return k; }
    if ((x - this.dunes.x) ** 2 + (z - this.dunes.z) ** 2 < this.dunes.r ** 2) return 'dunes';
    return this.heightAt(x, z) < 0 ? 'sea' : null;
  }

  async plant(A) {
    const G = this.G, T = this.terrain, S = this.scatter, R = rng(4242), hs = (x, z) => T.heightAt(x, z);
    const N = ['tree_island_a', 'tree_island_b', 'tree_umbrella', 'shrub_searsia', 'shrub_othonna', 'shrub_didelta', 'shrub_rooibos', 'shrub_sorrel', 'grass_tuft_a', 'boulder_a', 'boulder_01', 'coast_rocks_05', 'coast_land_rocks_02', 'coast_land_rocks_03', 'coastal_cliff_01', 'coastal_cliff_02', 'coastal_cliff_04'];
    // Rocks that are far from the jetty are placed now and fetched after the title is up.
    const LATER = ['coast_rocks_05', 'coastal_cliff_02', 'coastal_cliff_01', 'coastal_cliff_04', 'coast_land_rocks_02', 'coast_land_rocks_03'], TOP = { coastal_cliff_01: 10.193, coastal_cliff_02: 9.989, coastal_cliff_04: 10.585 };
    const get = async n => { const g = await A.glb(W + n + '.glb'); g.scene.traverse(m => { if (m.isMesh) { m.geometry = bakeGeometry(m); m.position.set(0, 0, 0); } }); g.scene.traverse(m => { m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.set(1, 1, 1); }); g.scene.updateMatrixWorld(true); return g; };
    const first = N.filter(n => !LATER.includes(n)), gl = Object.fromEntries(await Promise.all(first.map(async n => [n, await get(n)])));
    const n2 = (x, z, f, s) => { const q = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); }; x = x * f + 100; z = z * f + 100; const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, U = u * u * (3 - 2 * u), V = v * v * (3 - 2 * v); return (q(i, j) * (1 - U) + q(i + 1, j) * U) * (1 - V) + (q(i, j + 1) * (1 - U) + q(i + 1, j + 1) * U) * V; };
    const discs = [...Object.values(this.areas).map(a => ({ x: a.x, z: a.z, r: 15.5 })), { x: this.camp.x, z: this.camp.z, r: 14 }, ...this.keep];
    const clear = (x, z, pad) => { for (const d of discs) if (Math.hypot(x - d.x, z - d.z) < d.r + pad) return false; for (const [a, b] of [[0, 0], [pad, 0], [-pad, 0], [0, pad], [0, -pad]]) if (T.pathAt(x + a, z + b) > .12) return false; return true; };
    const inDune = (x, z, m = 0) => Math.hypot(x - this.dunes.x, z - this.dunes.z) < this.dunes.r + m; const out = {}; const put = (k, o) => { (out[k] = out[k] || []).push(o); return o; }; const trees = [];
    const slope = (x, z) => 1 - T.normalAt(x, z).y;
    // trees: small woods, thinner on the crest, none on the lookout, the beaches or the dunes
    for (let i = 0; i < 5200 && trees.length < 165; i++) { const x = (R() - .5) * 320, z = (R() - .5) * 250, h = hs(x, z); if (h < 4 || inDune(x, z, 8) || !clear(x, z, 2.4)) continue; const wd = n2(x, z, .022, 3) * .7 + n2(x, z, .06, 9) * .3, edge = Math.hypot(x - 85, z + 75) < 40 ? .25 : 0; if (wd < .50 + edge || slope(x, z) > .2 || T.grassAt(x, z) < .5) continue; const s = .95 + R() * .75, k = R() < .42 ? 'tree_umbrella' : R() < .55 ? 'tree_island_a' : 'tree_island_b'; const rad = k === 'tree_umbrella' ? 3.4 : 3.8; if (trees.some(t => (t.x - x) ** 2 + (t.z - z) ** 2 < (rad * (.62 + .5 * R())) ** 2 * 1.3)) continue;
      const o = put(k, { x, z, y: h - .08 - slope(x, z) * .8, yaw: R() * 6.28, s: k === 'tree_umbrella' ? s * 1.25 : s * 1.08, sy: .95 + R() * .25 }); trees.push(o); this.G.physics?.addCylinder(x, z, (k === 'tree_umbrella' ? .16 : .34) * o.s, h - .5, h + 4); }
    this.trees = trees;
    const sh = [['shrub_searsia', .8, 1.0], ['shrub_othonna', .75, .8], ['shrub_didelta', .7, .7], ['shrub_rooibos', 1.1, .4], ['shrub_sorrel', 1.7, .3]];
    for (let i = 0, c = 0; i < 9000 && c < 640; i++) { const x = (R() - .5) * 330, z = (R() - .5) * 262, h = hs(x, z); if (h < 2.7) continue; const du = inDune(x, z, 3); if (du && R() < .82) continue; const f = n2(x, z, .05, 21) * .6 + n2(x, z, .17, 5) * .4; if (f < .52 || slope(x, z) > .3 || (T.grassAt(x, z) < .3 && !du)) continue; const [k, s, rad] = du ? sh[3] : sh[(n2(x, z, .03, 33) * 2.2 + R() * 3.6) | 0] || sh[0]; if (!clear(x, z, rad + .5)) continue; put(k, { x, z, y: h - .05, yaw: R() * 6.28, s: s * (.7 + R() * .75), sy: .85 + R() * .3 }); c++; }
    // grass tussocks, thick on the dunes
    for (let i = 0, c = 0; i < 16000 && c < 1500; i++) { const du = i % 2; const a = R() * 6.28, r = Math.sqrt(R()) * 48; const x = du ? this.dunes.x + Math.cos(a) * r : (R() - .5) * 330, z = du ? this.dunes.z + Math.sin(a) * r : (R() - .5) * 262, h = hs(x, z); if (h < 1.9) continue; const f = n2(x, z, .11, 41); if (f < (du ? .42 : .6) || T.rockAt(x, z) > .5 || !clear(x, z, .4)) continue; put('grass_tuft_a', { x, z, y: h - .03, yaw: R() * 6.28, s: 1.3 + R() * 1.3 }); c++; }
    // cliffs: scanned faces set into the steep north and east shore
    const shoreR = (th, lev) => { const c = Math.cos(th), s = Math.sin(th); for (let r = 200; r > 60; r -= .5) if (hs(c * r, s * r) > lev) return r; return 60; };
    const D = Math.PI / 180; let k = 0; const cl = [];
    for (let th = -160 * D; th < 6 * D;) { const lev = 3.2, r = shoreR(th, lev), x = Math.cos(th) * r, z = Math.sin(th) * r, e = 3.5 * D, r1 = shoreR(th + e, lev), r0 = shoreR(th - e, lev); const tx = Math.cos(th + e) * r1 - Math.cos(th - e) * r0, tz = Math.sin(th + e) * r1 - Math.sin(th - e) * r0, L = Math.hypot(tx, tz); let nx = tz / L, nz = -tx / L; if (nx * x + nz * z < 0) { nx = -nx; nz = -nz; } const at = (a, d) => hs(x + nx * a - nz * d, z + nz * a + nx * d);
      const rim = Math.min(at(-5, 0), at(-5, 7), at(-5, -7)), foot = Math.max(at(4, 0), at(5, 6), at(5, -6)); if (rim < 5.6 || rim - foot < 5) { th += 4 / r; continue; }
      const kind = ['coastal_cliff_02', 'coastal_cliff_01', 'coastal_cliff_04'][k % 3], len = kind === 'coastal_cliff_02' ? 30 : kind === 'coastal_cliff_01' ? 40 : 38, s = kind === 'coastal_cliff_02' ? .85 + R() * .12 : kind === 'coastal_cliff_01' ? .54 : .53, H0 = TOP[kind] - .8;
      // narrow the face until both of its ends are backed by ground, so it follows a curving shore
      const backed = w => Math.min(at(-3.5, len * s * w * .47), at(-3.5, -len * s * w * .47)) > rim * .72; const sx = backed(1) ? 1 : backed(.75) ? .75 : backed(.52) ? .52 : 0; if (!sx) { th += 4 / r; continue; } let top = 99; for (let q = -4; q <= 4; q++) for (const a of [-2.5, -5]) top = Math.min(top, at(a, q / 8 * len * s * sx)); const sy = Math.max(.42, Math.min(1.9, (Math.max(top, rim * .72) + 1.4) / (H0 * s)));
      const o = put(kind, { sx, x: x - nx * 1.5, z: z - nz * 1.5, y: -1.5, yaw: Math.atan2(nx, nz) + (R() - .5) * .12, s, sy, sz: 1.05 }); cl.push(o); th += len * s * sx * .62 / r; k++; }
    // broken rock at the foot of the cliffs, on the cove arms and scattered up the beaches
    for (let i = 0, c = 0; i < 9000 && c < 150; i++) { const th = R() * 6.283, r = shoreR(th, .2) + (R() - .38) * 11, x = Math.cos(th) * r, z = Math.sin(th) * r, h = hs(x, z); if (h < -2.6 || h > 3.4) continue; const dg = th / D > 180 ? th / D - 360 : th / D; const rocky = T.rockAt(x, z) > .35 || (dg > -155 && dg < 6); const cove = Math.hypot(x + 135, z - 82) < 24, du = inDune(x, z, 6); if (cove || (du && R() < .93)) continue; if (!rocky && R() < .93) continue; const big = R(); const kd = big < .34 ? 'boulder_a' : big < .62 ? 'boulder_01' : big < .80 ? 'coast_rocks_05' : big < .9 ? 'coast_land_rocks_02' : 'coast_land_rocks_03'; const s = kd === 'boulder_a' ? .5 + R() * 1.1 : kd === 'boulder_01' ? .7 + R() * 1.7 : .7 + R() * .5; put(kd, { x, z, y: h - (kd[0] === 'b' ? .28 * s : .30), yaw: R() * 6.28, s, rx: kd[0] === 'b' ? (R() - .5) * .5 : 0, rz: kd[0] === 'b' ? (R() - .5) * .5 : 0 }); c++; }
    // outcrops and boulders inland
    for (let i = 0, c = 0; i < 4000 && c < 95; i++) { const x = (R() - .5) * 300, z = (R() - .5) * 235, h = hs(x, z); if (h < 4 || inDune(x, z, 5) || !clear(x, z, 2.2) || slope(x, z) > .22 || (T.rockAt(x, z) < .45 && R() < .985)) continue; const kd = R() < .5 ? 'boulder_a' : 'boulder_01', s = .35 + R() * R() * 1.5; put(kd, { x, z, y: h - .35 * s, yaw: R() * 6.28, s, rx: (R() - .5) * .6, rz: (R() - .5) * .6 }); c++; }
    const opt = { tree_island_a: { foliage: true, dist: [19, 58], sway: .16 }, tree_island_b: { foliage: true, dist: [19, 58], sway: .16 }, tree_umbrella: { foliage: true, dist: [20, 60], sway: .22 }, shrub_searsia: { foliage: true, dist: [13, 34], far: 170, sway: .10 }, shrub_othonna: { foliage: true, dist: [13, 34], far: 160, sway: .07 }, shrub_didelta: { foliage: true, dist: [11, 30], far: 140, sway: .07 }, shrub_rooibos: { foliage: true, dist: [10, 24], far: 90, sway: .05 }, shrub_sorrel: { foliage: true, dist: [9, 20], far: 70, sway: .05 }, grass_tuft_a: { foliage: true, dist: [9, 20], far: 85, sway: .22 },
      boulder_a: { dist: [12, 40] }, boulder_01: { dist: [12, 40] }, coast_rocks_05: { dist: [18, 60] }, coast_land_rocks_02: { dist: [24, 80] }, coast_land_rocks_03: { dist: [24, 80] }, coastal_cliff_01: { dist: [35, 130] }, coastal_cliff_02: { dist: [35, 130] }, coastal_cliff_04: { dist: [35, 130] } };
    const wetRock = [.80, .84, .90]; const show = (n, g) => { const ph = !opt[n].foliage; S.add(n, g, out[n], { ...opt[n], tint: /coastal_cliff/.test(n) ? [1.65, 1.52, 1.40] : ph && /coast|boulder/.test(n) ? wetRock : n === 'shrub_rooibos' ? [3.2, 3.0, 2.2] : undefined }); S.dirty = true;
      const P = G.physics; if (P && ph) { let m = null; g.scene.getObjectByName(/cliff/.test(n) ? 'lod2' : 'lod1').traverse(o => { if (o.isMesh) m = m || o; }); for (const o of out[n]) if (/cliff/.test(n) || o.r > .45) P.addGeometry(m.geometry, o.m); } };
    this.placed = out; for (const n in out) if (gl[n]) show(n, gl[n]); else G.later.push({ d: 60 + LATER.indexOf(n) * 12, run: async () => show(n, await get(n)) });
  }

  update(dt) { const G = this.G; this.terrain.update(G.camera); this.grass.update(G.camera); this.scatter.update(G.camera, G.sky.focus || G.camera.position); this.sea.update(dt); this.rain.update(dt);
    const c = G.camera.position, k = G.level.view * (55 / G.camera.fov); for (const m of this.props) m.visible = m.userData.c.distanceTo(c) - m.userData.r < m.userData.far * k; }
}
