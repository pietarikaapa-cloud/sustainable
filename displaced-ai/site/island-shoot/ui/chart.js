// The island chart. Drawn from the same height field the game walks on, so it always matches the ground.
import { clamp } from './dom.js';
export const SPAN = 400; // metres covered by the chart, centred on 0,0
const DAY = { deep: [240, 243, 238], mid: [214, 230, 232], shoal: [170, 207, 217], dry: [203, 211, 170], land: [232, 216, 164], high: [221, 199, 140], line: [140, 113, 62], coast: [40, 48, 44], sea: [122, 160, 172], path: '#7b5b2c', zone: '#a3246e', ink: '#10201f' };
const NIGHT = { deep: [16, 34, 40], mid: [22, 47, 55], shoal: [34, 68, 77], dry: [66, 82, 70], land: [88, 90, 68], high: [112, 109, 80], line: [128, 125, 95], coast: [218, 210, 180], sea: [44, 82, 92], path: '#eadfb8', zone: '#ff9ccf', ink: '#f3efe0' };

export class Chart {
  constructor(G, px = 880) { this.G = G; this.px = px; this.day = null; this.night = null; this.ready = this._build(); }
  // Reads the height field a few rows at a time, so the game does not stall.
  async _build() {
    const G = this.G, N = this.px, H = new Float32Array(N * N), W = G.world; if (!W?.heightAt) return; const m = i => (i + .5) / N * SPAN - SPAN / 2; let t = performance.now();
    for (let j = 0; j < N; j++) { const z = m(j); for (let i = 0; i < N; i++) { const x = m(i); let h; try { h = W.heightAt(x, z); } catch { h = -8; } H[j * N + i] = Number.isFinite(h) ? h : -8; } if (performance.now() - t > 9) { await new Promise(r => setTimeout(r)); t = performance.now(); } }
    this.h = H; for (const [k, C] of [['day', DAY], ['night', NIGHT]]) { this[k] = this._paint(C, k === 'night'); await new Promise(r => setTimeout(r)); }
  }
  _paint(C, night) {
    const N = this.px, H = this.h, cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d'), im = c.createImageData(N, N), D = im.data, mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; const s = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const o = j * N + i, h = H[o], hx = H[j * N + Math.min(N - 1, i + 1)] - H[j * N + Math.max(0, i - 1)], hy = H[Math.min(N - 1, j + 1) * N + i] - H[Math.max(0, j - 1) * N + i], g = Math.hypot(hx, hy) / 2 + 1e-4;
      let col = h < 0 ? (h < -7 ? C.deep : h < -2.5 ? C.mid : C.shoal) : h < 1 ? C.dry : mix(C.land, C.high, s(6, 24, h)); const near = lev => clamp(1.150 - Math.abs(h - lev) / g, 0, 1);
      if (h > 1) { const st = 4, q = Math.round(h / st) * st; if (q > 0) col = mix(col, C.line, near(q) * (q % 8 ? .34 : .62)); const sh = clamp((-hx * .8 - hy * .6) * (night ? .35 : .22), -.14, .14); col = col.map(v => v * (1 + sh)); } else if (h < -.6) { col = mix(col, C.sea, Math.max(near(-2.5), near(-7)) * .7); }
      col = mix(col, C.coast, near(0) * (night ? .9 : 1)); D[o * 4] = col[0]; D[o * 4 + 1] = col[1]; D[o * 4 + 2] = col[2]; D[o * 4 + 3] = 255;
    }
    c.putImageData(im, 0, 0); const k = N / SPAN, X = x => (x + SPAN / 2) * k, W = this.G.world; c.lineCap = c.lineJoin = 'round';
    for (const p of W.paths || []) { const pts = p.pts || p; c.beginPath(); pts.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](X(q[0]), X(q[1]))); c.strokeStyle = C.path; c.lineWidth = (night ? 2.2 : 1.5) * k; if (!night) c.setLineDash([3.2 * k, 2 * k]); c.globalAlpha = night ? .8 : 1; c.stroke(); c.setLineDash([]); c.globalAlpha = 1; }
    const d = W.dunes; if (d) { c.save(); c.beginPath(); c.arc(X(d.x), X(d.z), d.r * k, 0, 7); c.clip(); c.strokeStyle = C.zone; c.globalAlpha = night ? .4 : .26; c.lineWidth = .55 * k; c.beginPath(); for (let a = -d.r * 2; a < d.r * 2; a += 5) { c.moveTo(X(d.x + a - d.r), X(d.z + d.r)); c.lineTo(X(d.x + a + d.r), X(d.z - d.r)); } c.stroke(); c.restore(); c.strokeStyle = C.zone; c.lineWidth = 1.1 * k; c.setLineDash([3.5 * k, 2.2 * k]); c.beginPath(); c.arc(X(d.x), X(d.z), d.r * k, 0, 7); c.stroke(); c.setLineDash([]); }
    if (!night) { c.fillStyle = `rgb(${C.sea})`; c.font = `italic 400 ${3.8 * k}px "Atkinson Hyperlegible",sans-serif`; c.textAlign = 'center'; for (let z = -180; z <= 180; z += 24) for (let x = -184 + (z % 48 ? 13 : 0); x <= 184; x += 27) { const i = clamp(Math.round(X(x)), 0, N - 1), j = clamp(Math.round(X(z)), 0, N - 1), h = H[j * N + i]; if (h < -1.2) c.fillText(Math.max(1, Math.round(-h)), X(x), X(z)); } }
    return cv;
  }
  // Shortest way along the paths from a to b, as a list of points.
  route(ax, az, bx, bz) {
    const W = this.G.world; if (!this.net) { const V = [], E = [], key = new Map(); const node = (x, z) => { const k = Math.round(x) + ',' + Math.round(z); if (!key.has(k)) { key.set(k, V.length); V.push([x, z]); E.push([]); } return key.get(k); }; for (const p of W.paths || []) { let a = -1; for (const q of p.pts || p) { const n = node(q[0], q[1]); if (a >= 0 && n !== a) { const d = Math.hypot(V[a][0] - V[n][0], V[a][1] - V[n][1]); E[a].push([n, d]); E[n].push([a, d]); } a = n; } } this.net = { V, E }; }
    const { V, E } = this.net; if (!V.length) return [[ax, az], [bx, bz]]; const near = (x, z) => { let b = 0, s = 1e9; V.forEach((v, i) => { const d = (v[0] - x) ** 2 + (v[1] - z) ** 2; if (d < s) { s = d; b = i; } }); return b; }; const s = near(ax, az), t = near(bx, bz), D = new Float64Array(V.length).fill(1e9), from = new Int32Array(V.length).fill(-1), Q = [s]; D[s] = 0;
    while (Q.length) { let bi = 0; for (let i = 1; i < Q.length; i++) if (D[Q[i]] < D[Q[bi]]) bi = i; const u = Q.splice(bi, 1)[0]; if (u === t) break; for (const [v, d] of E[u]) if (D[u] + d < D[v]) { D[v] = D[u] + d; from[v] = u; if (!Q.includes(v)) Q.push(v); } }
    const out = [[bx, bz]]; let i = t; while (i >= 0) { out.push(V[i]); i = from[i]; } out.push([ax, az]); return out.reverse();
  }
}
export const routeLength = r => { let d = 0; for (let i = 1; i < r.length; i++) d += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); return d; };
// Player arrow, drawn at the current origin and pointing up.
export function arrow(c, s, fillc = '#ffc72b', edge = '#0b1517') { c.beginPath(); c.moveTo(0, -s); c.lineTo(s * .72, s * .78); c.lineTo(0, s * .38); c.lineTo(-s * .72, s * .78); c.closePath(); c.lineJoin = 'round'; c.lineWidth = s * .42; c.strokeStyle = edge; c.stroke(); c.fillStyle = fillc; c.fill(); }
