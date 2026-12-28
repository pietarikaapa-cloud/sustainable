// Models for the workstations. Each object is one mesh with one shared material: colour, metal, roughness and glow are stored
// per vertex, printed labels sit in one shared texture, and a fine grain is worked out in the shader so nothing looks like plastic.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const Y = new THREE.Vector3(0, 1, 0);
export const C = { black: 0x1d1f20, dark: 0x2b2f31, grey: 0x6d7376, pale: 0xb9bdbb, white: 0xe9e7df, cream: 0xe3dbc6, red: 0xa93226, orange: 0xd2691e, yellow: 0xe0a92e, green: 0x3f6b4c, leaf: 0x5d8a3a, blue: 0x2f5d7c, navy: 0x22333f, teal: 0x2d6f6a, wood: 0xa9794a, pine: 0xd0a56c, ply: 0xc99a62, brown: 0x6b4a30, brass: 0xb58a3c, steel: 0xb4b9bb, card: 0xb98d5b, skin: 0xd9b48f, tape: 0xe6dcc0 };

// ------------------------------------------------------------------ one texture for every printed label
class Atlas {
  constructor(size) {
    this.n = size; this.k = size / 2048; const c = this.canvas = document.createElement('canvas'); c.width = size; c.height = size * 2; const g = this.g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, size, size * 2); g.scale(this.k, this.k);
    this.x = 68; this.y = 0; this.row = 0; this.map = new Map(); const t = this.tex = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; this.full = false;
  }
  // Text on a plate. Returns [u0, v0, u1, v1].
  put(text, w, h, { bg = '#efe9da', fg = '#1d2324', px = 0, bold = true, align = 'center', edge = true, pad = .1 } = {}) {
    const key = [text, w, h, bg, fg, align, px].join('|'); const old = this.map.get(key); if (old) return old; const lines = String(text).split('\n'); let H = px || Math.min(240, Math.max(56, 52 * lines.length)), W = Math.round(H * w / h); if (W > 900) { H = Math.round(H * 900 / W); W = 900; }
    if (this.x + W + 4 > 2048) { this.x = 68; this.y += this.row + 4; this.row = 0; } if (this.y + H + 4 > 4096) { if (!this.full) { this.full = true; console.warn('[island] label texture is full'); } return this.white; } const g = this.g, x = this.x, y = this.y; this.x += W + 4; this.row = Math.max(this.row, H);
    g.save(); g.beginPath(); g.rect(x, y, W, H); g.clip(); g.fillStyle = bg; g.fillRect(x, y, W, H); if (edge) { g.globalAlpha = .22; g.strokeStyle = fg; g.lineWidth = Math.max(2, H * .03); g.strokeRect(x + H * .05, y + H * .05, W - H * .1, H - H * .1); g.globalAlpha = 1; }
    g.fillStyle = fg; g.textBaseline = 'middle'; g.textAlign = align; const lh = H * (1 - pad * 2) / lines.length; let fs = lh * .8; const font = f => { g.font = `${bold ? 700 : 400} ${f}px "Atkinson Hyperlegible", "Trebuchet MS", sans-serif`; }; font(fs); const mw = Math.max(...lines.map(l => g.measureText(l).width)), room = W * .9; if (mw > room) { fs *= room / mw; font(fs); }
    lines.forEach((l, i) => g.fillText(l, align === 'left' ? x + W * .06 : x + W / 2, y + H * pad + lh * (i + .54))); g.globalAlpha = .08; for (let i = 0; i < 26; i++) { g.fillStyle = i % 2 ? '#000' : '#fff'; g.fillRect(x + Math.random() * W, y + Math.random() * H, Math.random() * W * .2, 1.5); } g.restore(); this.tex.needsUpdate = true;
    const p = .8, r = [(x + p) / 2048, 1 - (y + H - p) / 4096, (x + W - p) / 2048, 1 - (y + p) / 4096]; this.map.set(key, r); return r;
  }
  get white() { return [.008, .986, .012, .992]; }
}

let atlas = null, mats = null;
export async function prepare(G) {
  if (atlas) return; try { const f = new FontFace('Atkinson Hyperlegible', `url(${new URL('../assets/ui/fonts/atkinson-hyperlegible-latin-700-normal.woff2', import.meta.url).href})`, { weight: '700' }); document.fonts.add(await f.load()); } catch { /* a system font is used instead */ }
  atlas = new Atlas(G.quality === 'low' ? 1024 : 2048);
  const make = side => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: atlas.tex, roughness: 1, metalness: 1, side }); m.name = 'kit' + side; m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aS; varying vec4 vS; varying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = aS; vO = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vS; varying vec3 vO;
float h31( vec3 p ) { p = fract( p * vec3( .1031, .1130, .1370 ) ); p += dot( p, p.yzx + 19.19 ); return fract( ( p.x + p.y ) * p.z ); }
float n3( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( mix( h31( i ), h31( i + vec3( 1, 0, 0 ) ), f.x ), mix( h31( i + vec3( 0, 1, 0 ) ), h31( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( h31( i + vec3( 0, 0, 1 ) ), h31( i + vec3( 1, 0, 1 ) ), f.x ), mix( h31( i + vec3( 0, 1, 1 ) ), h31( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float gA = n3( vO * 7. + 3.7 ), gB = n3( vO * vec3( 41., 23., 41. ) ), gC = n3( vO * vec3( 9., 190., 9. ) ); float gK = vS.w;
diffuseColor.rgb *= 1. + gK * ( ( gA - .5 ) * .30 + ( gB - .5 ) * .16 + ( gC - .5 ) * .10 );`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp( vS.y + gK * ( ( gA - .5 ) * .26 + ( gB - .5 ) * .16 ), .05, 1. );')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vS.x;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vS.z;');
  }; m.customProgramCacheKey = () => 'stationkit'; return m; };
  mats = [make(THREE.FrontSide), make(THREE.DoubleSide)];
}
export const labelTexture = () => atlas;

// ------------------------------------------------------------------ parts
// Finishes: [metal, roughness, grain, edge wear]
const FIN = { paint: [0, .5, .8, .28], matte: [0, .88, 1, .10], rubber: [0, .8, .5, .06], plastic: [0, .42, .35, .10], steel: [.85, .38, .7, .18], dull: [.7, .58, 1, .2], chrome: [.95, .16, .2, .05], wood: [0, .78, 1.6, .22], cloth: [0, .95, 1, 0], glass: [0, .06, 0, 0], card: [0, .92, 1, .15], glow: [0, .5, 0, 0], food: [0, .55, 1, 0] };

export class Model {
  constructor(G, name) { this.G = G; this.name = name; this.a = []; this.b = []; this.seed = 11; for (const ch of name) this.seed = (this.seed * 31 + ch.charCodeAt(0)) % 99991; }
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  // o: x y z yaw pitch roll, c colour, f finish, e glow, two (both sides), dirt, m (Matrix4 applied last), sx sy sz
  add(geo, o = {}) {
    const g = geo.index ? geo : (() => { const q = geo.clone(); q.setIndex([...Array(geo.attributes.position.count).keys()]); return q; })(); const p = g.attributes.position, n = p.count; const [me, ro, gr, we] = FIN[o.f || 'paint']; if (!g.attributes.normal) g.computeVertexNormals();
    const m = new THREE.Matrix4().compose(new THREE.Vector3(o.x || 0, o.y || 0, o.z || 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.pitch || 0, o.yaw || 0, o.roll || 0, 'YXZ')), new THREE.Vector3(o.sx || 1, o.sy || 1, o.sz || 1)); if (o.m) m.premultiply(o.m); if (this.base) m.premultiply(this.base);
    const out = new THREE.BufferGeometry(); out.setIndex(g.index.clone()); out.setAttribute('position', p.clone()); out.setAttribute('normal', g.attributes.normal.clone()); out.applyMatrix4(m); if (m.determinant() < 0) { const ix = out.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } }
    const col = new THREE.Color(o.c ?? C.grey), cs = new Float32Array(n * 3), s = new Float32Array(n * 4), uv = new Float32Array(n * 2), W = atlas.white, v = 1 + (this.rnd() - .5) * (o.vary ?? .07), P = out.attributes.position, dirt = o.dirt ?? .16; const wear = geo.userData.edge && we ? we * (o.wear ?? 1) : 0;
    for (let i = 0; i < n; i++) { const e = wear && i >= geo.userData.edge ? wear : 0, d = o.uv ? 1 : v * (1 - dirt * Math.exp(-Math.max(0, P.getY(i)) * 5)); cs[i * 3] = (col.r + (.75 - col.r) * e) * d; cs[i * 3 + 1] = (col.g + (.72 - col.g) * e) * d; cs[i * 3 + 2] = (col.b + (.68 - col.b) * e) * d; s[i * 4] = o.metal ?? me; s[i * 4 + 1] = o.rough ?? ro; s[i * 4 + 2] = o.e || 0; s[i * 4 + 3] = (o.uv ? .15 : gr) * (o.grain ?? 1); if (o.uv) { uv[i * 2] = o.uv[0] + (o.uv[2] - o.uv[0]) * g.attributes.uv.getX(i); uv[i * 2 + 1] = o.uv[1] + (o.uv[3] - o.uv[1]) * g.attributes.uv.getY(i); } else { uv[i * 2] = W[0]; uv[i * 2 + 1] = W[1]; } }
    out.setAttribute('color', new THREE.BufferAttribute(cs, 3)); out.setAttribute('aS', new THREE.BufferAttribute(s, 4)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); (o.two ? this.b : this.a).push(out); return this;
  }
  // y is the underside unless o.mid is set
  box(w, h, d, o = {}) { const g = this.G.kit.bevelBox(w, h, d, o.bevel ?? Math.min(.012, w * .12, h * .12, d * .12)); g.userData.edge = 24; return this.add(g, { ...o, y: (o.y || 0) + (o.mid ? 0 : h / 2) }); }
  cyl(r, h, o = {}) { return this.add(new THREE.CylinderGeometry(o.r2 ?? r, r, h, o.s || 18, 1, !!o.open), { ...o, y: (o.y || 0) + (o.mid ? 0 : h / 2) }); }
  // a round or square bar between two points
  bar(a, b, r, o = {}) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B); const q = new THREE.Quaternion().setFromUnitVectors(Y, B.clone().sub(A).normalize()), g = o.sq ? this.G.kit.bevelBox(r * 2, L, (o.d ?? r) * 2, .003) : new THREE.CylinderGeometry(o.r2 ?? r, r, L, o.s || 8, 1); if (o.sq) g.userData.edge = 24; return this.add(g, { ...o, m: new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5), q, new THREE.Vector3(1, 1, 1)) }); }
  tube(pts, r, o = {}) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), o.seg || pts.length * 5, r, o.s || 6), o); }
  ball(r, o = {}) { return this.add(new THREE.SphereGeometry(r, o.s || 14, o.t || 10), o); }
  ring(r, t, o = {}) { return this.add(new THREE.TorusGeometry(r, t, o.t || 6, o.s || 20, o.arc || 6.2832), o); }
  lathe(prof, o = {}) { return this.add(new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])), o.s || 22), o); }
  sheet(rows, o = {}) { return this.add(this.G.kit.sheet(rows), { two: true, ...o }); }
  plane(w, h, o = {}) { return this.add(new THREE.PlaneGeometry(w, h), o); }
  // a printed plate facing +z
  text(str, w, h, o = {}) { return this.add(new THREE.PlaneGeometry(w, h), { f: 'matte', dirt: 0, vary: 0, c: 0xffffff, ...o, uv: atlas.put(str, w, h, o) }); }
  // several copies of a part set with one transform
  at(o, fn) { const old = this.base, m = new THREE.Matrix4().compose(new THREE.Vector3(o.x || 0, o.y || 0, o.z || 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.pitch || 0, o.yaw || 0, o.roll || 0, 'YXZ')), new THREE.Vector3(o.k || 1, o.k || 1, o.k || 1)); this.base = old ? old.clone().multiply(m) : m; fn(this); this.base = old; return this; }
  wheel(r, w, o = {}) { const y = { ...o, roll: Math.PI / 2, mid: true }; this.cyl(r, w, { ...y, c: C.black, f: 'rubber', s: 22 }); this.cyl(r * .58, w * 1.06, { ...y, c: o.hub ?? C.pale, f: 'dull', s: 16 }); return this.cyl(r * .16, w * 1.25, { ...y, c: C.grey, f: 'steel', s: 8 }); }
  done({ shadow = true } = {}) {
    const g = new THREE.Group(); g.name = this.name; [this.a, this.b].forEach((l, i) => { if (!l.length) return; const m = new THREE.Mesh(l.length > 1 ? mergeGeometries(l) : l[0], mats[i]); m.castShadow = shadow; m.receiveShadow = true; m.name = this.name; g.add(m); }); this.a = []; this.b = [];
    g.updateMatrixWorld(true); const z = g.userData.size = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3()); g.userData.kit = true; if (Math.max(z.x, z.y, z.z) < .4) g.children.forEach(m => { m.castShadow = false; }); return g;
  }
}

// ------------------------------------------------------------------ surfaces that change: dials, screens and chalk boards
export class Face {
  // lit: glows like a screen. draw(ctx, W, H, data)
  constructor(w, h, px, draw, { lit = false, data = {}, bg = null } = {}) {
    const c = this.canvas = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w); this.g = c.getContext('2d'); this.draw = draw; this.bg = bg; this.key = ''; const t = this.tex = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = lit ? new THREE.MeshStandardMaterial({ color: 0x0a0c0d, roughness: .25, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .95 }) : new THREE.MeshStandardMaterial({ map: t, roughness: .86 }); this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); this.mesh.receiveShadow = !lit; this.mesh.name = 'face'; this.set(data);
  }
  set(data) { const k = JSON.stringify(data); if (k === this.key) return; this.key = k; this.data = data; const g = this.g, W = this.canvas.width, H = this.canvas.height; g.save(); g.clearRect(0, 0, W, H); if (this.bg) { g.fillStyle = this.bg; g.fillRect(0, 0, W, H); } this.draw(g, W, H, data); g.restore(); this.tex.needsUpdate = true; }
}
export const font = (g, px, bold = true) => { g.font = `${bold ? 700 : 400} ${px}px "Atkinson Hyperlegible", "Trebuchet MS", sans-serif`; };
export function chalk(g, W, H, { title = '', lines = [], colour = '#e9e6da', size = 0 } = {}) {
  g.fillStyle = '#27332f'; g.fillRect(0, 0, W, H); g.globalAlpha = .05; g.fillStyle = '#fff'; for (let i = 0; i < 24; i++) g.fillRect(((i * 97) % 100) / 100 * W, ((i * 53) % 100) / 100 * H, W * .3, 3); g.globalAlpha = 1; g.fillStyle = colour; g.textBaseline = 'middle'; const n = lines.length + 1.5, lh = size || Math.min(H / n, W / 9); font(g, lh * .72); g.textAlign = 'left'; const pad = W * .06; g.fillText(title, pad, lh * .85, W - pad * 2); g.fillRect(pad, lh * 1.35, W - pad * 2, 2);
  lines.forEach((l, i) => { const y = lh * (2 + i), a = Array.isArray(l) ? l : [l]; font(g, lh * .62); g.textAlign = 'left'; g.fillStyle = a[2] || colour; g.fillText(a[0], pad, y, W * (a[1] !== undefined ? .62 : .9)); if (a[1] !== undefined) { g.textAlign = 'right'; g.fillText(a[1], W - pad, y, W * .36); } });
}
// A round dial. d: {v, max, unit, title, from, marks}
export function dial(g, W, H, d) {
  const cx = W / 2, cy = H * .54, R = Math.min(W, H) * .43; g.fillStyle = d.bg || '#f1ecdd'; g.fillRect(0, 0, W, H); g.strokeStyle = '#1e2527'; g.fillStyle = '#1e2527'; g.lineWidth = R * .035; const A = v => Math.PI * (.80 + 1.4 * Math.max(0, Math.min(1, v / d.max))); g.beginPath(); g.arc(cx, cy, R, A(0), A(d.max)); g.stroke();
  const n = d.ticks || 5; for (let i = 0; i <= n * 5; i++) { const a = A(d.max * i / (n * 5)), big = i % 5 === 0; g.lineWidth = R * (big ? .035 : .015); g.beginPath(); g.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.lineTo(cx + Math.cos(a) * R * (big ? .84 : .91), cy + Math.sin(a) * R * (big ? .84 : .91)); g.stroke(); if (big) { font(g, R * .19); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(Math.round(d.max * i / (n * 5))), cx + Math.cos(a) * R * .68, cy + Math.sin(a) * R * .68); } }
  if (d.limit) { g.strokeStyle = '#a8321f'; g.lineWidth = R * .07; g.beginPath(); g.arc(cx, cy, R * .95, A(d.limit), A(d.max)); g.stroke(); } const a = A(d.v); g.strokeStyle = '#a8321f'; g.lineWidth = R * .05; g.beginPath(); g.moveTo(cx - Math.cos(a) * R * .16, cy - Math.sin(a) * R * .16); g.lineTo(cx + Math.cos(a) * R * .82, cy + Math.sin(a) * R * .82); g.stroke(); g.fillStyle = '#1e2527'; g.beginPath(); g.arc(cx, cy, R * .08, 0, 7); g.fill();
  font(g, R * .30); g.textAlign = 'center'; g.fillText((d.text ?? (Math.round(d.v * 10) / 10)) + (d.unit ? ' ' + d.unit : ''), cx, cy + R * .52); if (d.title) { font(g, R * .19); g.fillText(d.title, cx, cy + R * .84, W * .92); }
}
// A plain meter screen: rows of label and value, with an optional bar. d: {title, rows:[[label, value]], bar:{v,max,limit,text}}
export function screen(g, W, H, d) {
  g.fillStyle = '#0d1716'; g.fillRect(0, 0, W, H); g.fillStyle = '#a9d6c4'; g.textBaseline = 'middle'; const rows = d.rows || [], n = rows.length + (d.bar ? 1.6 : 0) + 1.3, lh = Math.min(H / n, W / 5.5); font(g, lh * .52); g.textAlign = 'left'; const p = W * .05; g.fillText(d.title || '', p, lh * .7, W - 2 * p); g.globalAlpha = .4; g.fillRect(p, lh * 1.14, W - 2 * p, 2); g.globalAlpha = 1;
  rows.forEach((r, i) => { const y = lh * (1.75 + i); font(g, lh * .5); g.textAlign = 'left'; g.fillStyle = '#a9d6c4'; g.fillText(r[0], p, y, W * .56); font(g, lh * .66); g.textAlign = 'right'; g.fillStyle = r[2] || '#f3f6ee'; g.fillText(String(r[1]), W - p, y, W * .44); });
  if (d.bar) { const y = H - lh * 1.25, w = W - 2 * p, k = v => Math.max(0, Math.min(1, v / d.bar.max)); g.fillStyle = '#24312f'; g.fillRect(p, y, w, lh * .62); const hot = d.bar.limit && d.bar.v > d.bar.limit; g.fillStyle = hot ? '#e2653f' : '#8fcfb4'; g.fillRect(p, y, w * k(d.bar.v), lh * .62); if (d.bar.limit) { g.fillStyle = '#f3e3b0'; g.fillRect(p + w * k(d.bar.limit) - 2, y - lh * .12, 4, lh * .86); } if (d.bar.text) { font(g, lh * .42); g.textAlign = 'left'; g.fillStyle = '#f3f6ee'; g.fillText(d.bar.text, p + lh * .15, y + lh * .33, w * .94); } }
}

// ------------------------------------------------------------------ a cable between two ends, lying on the ground in between
export class Cable {
  constructor(G, { r = .014, color = 0x1a1b1c, seg = 34, sides = 6, slack = .5, far = 60 } = {}) {
    this.G = G; this.r = r; this.n = seg; this.k = sides; this.slack = slack; const N = (seg + 1) * (sides + 1), g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); const I = []; for (let i = 0; i < seg; i++) for (let j = 0; j < sides; j++) { const a = i * (sides + 1) + j, b = a + sides + 1; I.push(a, a + 1, b, b, a + 1, b + 1); } g.setIndex(I);
    this.mesh = new THREE.Mesh(g, Cable.mat(color)); this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.frustumCulled = true; this.mesh.name = 'cable'; this.mesh.visible = false; G.scene.add(this.mesh); this.a = null; this.b = null; this.live = false; this.via = [];
  }
  static mat(c) { const m = (Cable.m = Cable.m || {}); return m[c] || (m[c] = new THREE.MeshStandardMaterial({ color: c, roughness: .62 })); }
  // Ends are Vector3 or Object3D. out: direction the plug points, as [x, y, z].
  set(a, b, { live = false, via = [] } = {}) { this.a = a; this.b = b; this.live = live; this.via = via; this.mesh.visible = !!(a && b); if (a && b) this.update(); return this; }
  off() { this.a = this.b = null; this.live = false; this.mesh.visible = false; }
  _p(o, v) { return o.isObject3D ? o.getWorldPosition(v) : v.copy(o); }
  update() {
    if (!this.a || !this.b) return; const G = this.G, V = THREE.Vector3, A = this._p(this.a, new V()), B = this._p(this.b, new V()), pts = [A]; const stops = [A, ...this.via.map(p => new V(p[0], 0, p[1])), B]; const gy = (x, z, top) => G.physics.ground(x, z, top).y + this.r + .004;
    for (let s = 0; s < stops.length - 1; s++) { const P = stops[s], Q = stops[s + 1], D = Math.hypot(Q.x - P.x, Q.z - P.z), n = Math.max(3, Math.min(14, Math.round(D / .5))), nx = (Q.z - P.z) / (D || 1), nz = -(Q.x - P.x) / (D || 1); for (let i = 1; i <= n - (s === stops.length - 2 ? 1 : 0); i++) { const t = i / n, w = Math.sin(t * Math.PI * Math.max(1, Math.round(D / 2.6))) * Math.min(.22, D * .06) * this.slack * Math.sin(t * Math.PI), x = P.x + (Q.x - P.x) * t + nx * w, z = P.z + (Q.z - P.z) * t + nz * w; const top = Math.min(A.y, B.y) + .4, g = gy(x, z, Math.max(top, G.world.heightAt(x, z) + .5)); const da = Math.hypot(x - A.x, z - A.z), db = Math.hypot(x - B.x, z - B.z), ha = Math.max(0, A.y - g), hb = Math.max(0, B.y - g); const y = Math.max(g, g + ha * Math.max(0, 1 - da / (.25 + ha * .55)) ** 2, g + hb * Math.max(0, 1 - db / (.25 + hb * .55)) ** 2); pts.push(new V(x, y, z)); } }
    pts.push(B); const cv = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), P = this.geo.attributes.position, N = this.geo.attributes.normal, t = new V(), n = new V(), b = new V(), p = new V(), up = new V(); let q = 0; for (let i = 0; i <= this.n; i++) { const u = i / this.n; cv.getPoint(u, p); cv.getTangent(u, t); up.set(0, 1, 0); if (Math.abs(t.y) > .9) up.set(1, 0, 0); b.crossVectors(t, up).normalize(); n.crossVectors(b, t); for (let j = 0; j <= this.k; j++) { const a = j / this.k * 6.2832, c = Math.cos(a), s = Math.sin(a), x = b.x * c + n.x * s, y = b.y * c + n.y * s, z = b.z * c + n.z * s; P.setXYZ(q, p.x + x * this.r, p.y + y * this.r, p.z + z * this.r); N.setXYZ(q++, x, y, z); } } P.needsUpdate = N.needsUpdate = true; this.geo.computeBoundingSphere();
  }
  remove() { this.mesh.removeFromParent(); this.geo.dispose(); }
}
