// Everything on screen while walking about: chart in the corner, objective, meters, prompts, subtitles, notices, touch controls.
import { el, fill, icon, hasIcon, clamp, hhmm } from './dom.js';
import { SPAN, arrow, routeLength } from './chart.js';
const WX = { clear: 'Clear', overcast: 'Overcast', windy: 'Windy', rain: 'Rain', squall: 'Squall' };

export class Hud {
  constructor(ui) {
    this.ui = ui; const G = this.G = ui.G; this.t = 0; this.values = {}; this.items = {}; this.shown = {}; this.marks = []; this.way = null; this.lines = []; this.line = null; this.obj = null; this.v = null;
    this.root = el('div', { class: 'hud' },
      this.top = el('div', { class: 'tl' }, this.menu = el('div', { class: 'tmenu', hidden: true }, this._tb('pause', 'Pause', () => ui.pause.open()), this._tb('map', 'Map', () => ui.chartPanel.open()), this._tb('tablet', 'Tablet', () => ui.tablet.open())), this.meterBox = el('div', { class: 'meters', role: 'status', 'aria-label': 'Totals' })),
      this.objBox = el('section', { class: 'obj', 'aria-label': 'What to do now', hidden: true }),
      this.left = el('div', { class: 'bl' }, this.toasts = el('div', { class: 'toasts', role: 'log', 'aria-live': 'polite', 'aria-label': 'Notices' }), this.power = el('div', { class: 'power', hidden: true }), this.mini = el('button', { class: 'mini', type: 'button', 'aria-label': 'Open the map', tabIndex: -1, onclick: () => ui.chartPanel.open() }, this.cv = el('canvas', { 'aria-hidden': 'true' })), this.clk = el('div', { class: 'clk', role: 'timer', 'aria-label': 'Time and weather' })),
      this.subs = el('div', { class: 'subs', 'aria-live': 'polite', role: 'log', 'aria-label': 'Subtitles', hidden: true }),
      this.pr = el('div', { class: 'prompt', role: 'status', hidden: true }, this.dot = el('i', { class: 'dot' }), this.prIn = el('div', { class: 'pin' }, this.key = el('kbd', {}), this.lab = el('span', { class: 'lab' }))),
      this.card = el('aside', { class: 'inspect', hidden: true, 'aria-live': 'polite' }),
      this.touch = el('div', { class: 'touch', hidden: true }, this.stick = el('div', { class: 'stick' }, this.knob = el('i')), this.dropB = el('button', { type: 'button', class: 'tdrop', hidden: true, 'aria-label': 'Put down' }, icon('drop')), this.useB = el('button', { type: 'button', class: 'tuse', hidden: true }, icon('hand'), this.useL = el('span'))),
      this.credit = null);
    this.key.style.setProperty('--p', 0); const I = () => G.input; const down = e => { e.preventDefault(); if (I()?.touch) { I().device = 'touch'; I().touch.use = true; } else ui.fakeUse?.(true); this.useB.classList.add('on'); this.useB.setPointerCapture?.(e.pointerId); }, up = () => { if (I()?.touch) I().touch.use = false; else ui.fakeUse?.(false); this.useB.classList.remove('on'); };
    this.useB.addEventListener('pointerdown', down); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) this.useB.addEventListener(n, up); this.useB.addEventListener('contextmenu', e => e.preventDefault());
    this.dropB.addEventListener('click', () => { G.input?.hits?.add('drop'); G.events.emit('input:drop', {}); });
    this.last = {}; const coarse = matchMedia('(pointer: coarse)').matches; if (coarse) { if (G.input) G.input.device = 'touch'; this.setTouch(true); } G.events.on('input:touch', () => this.setTouch(true)); G.events.on('carry', d => { this.dropB.hidden = !d?.object; });
  }
  _tb(ic, label, f) { return el('button', { type: 'button', class: 'tb', 'aria-label': label, onclick: f }, icon(ic)); }
  setTouch(on) { this.isTouch = on; this.touch.hidden = !on; this.menu.hidden = !on; this.ui.root.classList.toggle('is-touch', on); if (this.last.prompt) this.prompt(this.last.prompt); }

  // ---- prompt by the object
  prompt(p) {
    this.last.prompt = p; if (!p) { this.pr.hidden = true; this.useB.hidden = true; return; }
    const touch = this.isTouch && (G => !G.input || G.input.device === 'touch')(this.G); const at = p.at || null; this.prAt = at;
    if (touch) { this.useB.hidden = false; if (this.useL.textContent !== p.label) { this.useL.textContent = p.label; this.useB.setAttribute('aria-label', p.label + (p.hold || p.progress != null ? ', hold' : '')); } this.useB.style.setProperty('--p', p.progress || 0); this.useB.classList.toggle('hold', p.progress != null || !!p.hold); this.pr.hidden = false; this.pr.classList.add('dotonly'); return; }
    this.pr.classList.remove('dotonly'); this.useB.hidden = true; const was = this.pr.hidden; this.pr.hidden = false; let k = String(p.key ?? 'E'); if (this.G.input?.device === 'gamepad') k = { E: 'A', Q: 'B' }[k] || k; if (this.key.textContent !== k) this.key.textContent = k; this.key.classList.toggle('pad', /^(A|B|X|Y|LB|RB)$/.test(k) && this.G.input?.device === 'gamepad');
    const hold = p.progress != null || p.hold, tx = p.label + (hold ? '|h' : ''); if (this.lab.dataset.t !== tx) { this.lab.dataset.t = tx; fill(this.lab, p.label, hold ? el('small', {}, 'Hold') : null); } this.key.classList.toggle('hold', !!hold); this.key.style.setProperty('--p', p.progress || 0); if (was) this._place(true);
  }
  _project(at, out) {
    const G = this.G; if (!at || !G.camera || !G.THREE) return null; const v = this.v || (this.v = new G.THREE.Vector3()); if (at.isObject3D) at.getWorldPosition(v); else v.set(at.x, at.y ?? 1, at.z); v.project(G.camera); if (v.z > 1 || v.z < -1) return null; const w = this.root.clientWidth, h = this.root.clientHeight; out.x = (v.x * .5 + .5) * w; out.y = (-v.y * .5 + .5) * h; return out.x > -40 && out.x < w + 40 && out.y > -40 && out.y < h + 40 ? out : null;
  }
  _anchor() { const it = this.G.interact, c = it?.cur; if (c && it.where) { const T = this.G.THREE; const v = this._av || (this._av = new T.Vector3()); try { it.where(c, v); return v; } catch { return null; } } return null; }
  _place() {
    const w = this.root.clientWidth, h = this.root.clientHeight, q = this._q || (this._q = { x: 0, y: 0 }); const wide = w > 620;
    if (!this.pr.hidden) { const s0 = this._project(this.prAt || this._anchor(), q), s = s0 && { x: s0.x, y: s0.y }; const b = this.prIn.offsetWidth, bh = this.prIn.offsetHeight; let x, y; if (s) { const floor = h - (wide ? 150 : 210); x = clamp(s.x, 24, w - 24); y = clamp(s.y, 90, floor); this.dot.hidden = false; const pl = this.G.player?.position, me = s && pl ? this._project(this._pv = Object.assign(this._pv || {}, { x: pl.x, y: pl.y + 1, z: pl.z }), this._q2 || (this._q2 = { x: 0, y: 0 })) : null; let right = !me || x >= me.x; if (right && x + 30 + b > w - 16) right = false; else if (!right && x - 30 - b < 16) right = true; let up = -bh / 2; if (!right && !this.isTouch && this.toasts.childElementCount) { const t = this.toasts.getBoundingClientRect(), o = this.root.getBoundingClientRect(); if (x - 26 - b < t.right - o.left + 8 && y + bh / 2 > t.top - o.top - 8) up = Math.max(80 - y, t.top - o.top - 10 - bh - y); } this.prIn.style.transform = `translate(${right ? 26 : -26 - b}px,${up}px)`; this.pr.classList.toggle('flip', !right); } else { x = w / 2; y = h - (this.isTouch ? (wide ? 150 : 300) : this.subs?.childElementCount ? 60 + this.subs.offsetHeight + bh / 2 : 150); this.dot.hidden = true; this.prIn.style.transform = `translate(${-b / 2}px,${-bh / 2}px)`; } this.pr.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
    if (!this.card.hidden) { const s = this._project(this.cardAt || this._anchor(), q), cw = this.card.offsetWidth, ch = this.card.offsetHeight; let x, y; if (s && wide) { const pl = this.G.player?.position, sx = s.x, sy = s.y, me = pl ? this._project({ x: pl.x, y: pl.y + 1, z: pl.z }, this._q2 || (this._q2 = { x: 0, y: 0 })) : null; s.x = sx; s.y = sy; const right = me ? (s.x >= me.x ? s.x + 70 + cw < w : s.x - 70 - cw < 0) : s.x < w * .55; x = right ? s.x + 60 : s.x - 60 - cw; y = s.y - ch - 34; } else { x = wide ? w - cw - 28 : (w - cw) / 2; y = wide ? h * .5 - ch / 2 : 152; } const lim = this.isTouch && wide ? w - 180 : w; this.card.style.transform = `translate(${clamp(x, 12, Math.max(12, lim - cw - 12)).toFixed(1)}px,${clamp(y, wide ? 24 : 152, Math.max(24, h - ch - 200)).toFixed(1)}px)`; }
  }
  inspect(o) { if (!o) { this.card.hidden = true; return; } this.cardAt = o.at || null; fill(this.card, el('h3', {}, o.title), el('dl', {}, (o.lines || []).map(l => el('div', {}, el('dt', {}, l.label), el('dd', {}, l.value)))), o.note ? el('p', {}, o.note) : null); this.card.hidden = false; this._place(); }

  // ---- subtitles: one line at a time, in order
  say(o) {
    if (!o) { this.lines.length = 0; this._next(); return Promise.resolve(); } const text = String(o.text || ''); const ms = o.ms || clamp(900 + text.length * 62, 1800, 9000);
    return new Promise(done => { this.lines.push({ who: o.who || '', text, ms, done }); if (!this.line) this._next(); });
  }
  _next() { if (this.line) { this.line.done(); this.line = null; } const l = this.lines.shift(); if (!l) { this.subs.hidden = true; return; } this.line = l; this.lineT = l.ms / 1000; fill(this.subs, el('p', {}, l.who ? el('b', {}, l.who) : null, l.who ? ' ' : null, l.text)); this.subs.hidden = false; }

  // ---- objective: the whole list when it changes, then only the step in hand
  objective(o) {
    if (!o) { this.obj = null; this.objBox.hidden = true; return; } const old = this.obj; this.obj = { title: o.title || '', steps: (o.steps || []).map(s => ({ ...s })) }; const isNew = !old || old.title !== this.obj.title; const st = this.obj.steps, cur = st.findIndex(s => !s.done);
    const was = old && !isNew ? old.steps.map(s => !!s.done) : []; fill(this.objBox, el('h2', { class: 'sign' }, this.obj.title), el('ol', {}, st.map((s, i) => el('li', { class: (s.done ? 'done' : i === cur ? 'cur' : '') + (s.done && was[i] === false ? ' just' : '') }, el('span', { class: 'box', 'aria-hidden': 'true' }, s.done ? icon('tick') : null), el('span', {}, s.text, s.done ? el('span', { class: 'sr' }, ' (done)') : null))))); this.objBox.hidden = false; this.objT = isNew ? 9 : 5; this.objBox.classList.remove('slim'); if (isNew) { this.objBox.classList.remove('in'); void this.objBox.offsetWidth; this.objBox.classList.add('in'); }
  }

  // ---- totals: on screen for a few seconds after they change
  meters(m) {
    if (!m) return; const D = { points: { icon: 'star', name: 'Points' }, carbon: { icon: 'overcast', name: 'Carbon', unit: 'kg CO2e', rise: 'bad' }, budget: { icon: 'info', name: 'Budget left', pre: '£', rise: 'good' } }; let any = false;
    for (const k in D) if (m[k] != null) { const raw = m[k], o = typeof raw === 'object' ? raw : { value: raw }; const d = { ...D[k], ...(o.unit != null ? { unit: o.unit } : {}), ...(o.name ? { name: o.name } : {}) }; const v = o.value, old = this.values[k]; this.values[k] = v; let it = this.items[k]; if (!it) { it = this.items[k] = { el: el('div', { class: 'meter ' + k }, el('span', { class: 'mn' }, d.name), el('b', {}), el('em', {})), n: typeof v === 'number' ? v : 0 }; this.meterBox.append(it.el); } it.d = d; if (typeof v !== 'number') { it.to = null; it.el.children[1].textContent = v; it.el.children[2].textContent = ''; if (old !== v) any = it.hot = true; continue; } if (old == null) { it.n = it.to = v; this._num(it, k); } else if (v !== old) { it.from = it.n; it.to = v; it.k = 0; const df = v - old; it.el.children[2].textContent = (df > 0 ? '+' : '−') + this._fmt(Math.abs(df), k, true); it.el.classList.remove('good', 'bad'); it.el.classList.add(k === 'carbon' ? (df > 0 ? 'bad' : 'good') : df > 0 ? 'good' : 'bad'); any = true; it.hot = true; } }
    if (any) { this.meterT = 6; this.meterBox.classList.add('on'); for (const k in this.items) { this.items[k].el.classList.toggle('hot', !!this.items[k].hot); this.items[k].hot = false; } }
    if ('power' in m) this._power(m.power);
  }
  _fmt(v, k, short) { const s = Math.round(v).toLocaleString('en-GB'); return k === 'budget' ? '£' + s : k === 'carbon' && !short ? s + ' kg' : s; }
  _num(it, k) { it.el.children[1].textContent = this._fmt(it.n, k); }
  _power(p) {
    if (!p || !p.capacity) { this.power.hidden = true; this.pw = null; return; } const r = p.load / p.capacity, st = p.off ? ['over', 'Breaker open', 'warn'] : r > 1 ? ['over', 'Overloaded', 'warn'] : r > .85 ? ['near', 'Close to the limit', 'warn'] : ['ok', 'Within capacity', 'tick']; const ch = !this.pw || this.pw.load !== p.load || this.pw.capacity !== p.capacity || !!this.pw.off !== !!p.off; this.pw = { ...p, r }; if (ch) this.pwT = 8; this.power.className = 'power ' + st[0]; const f = v => (Math.round(v * 10) / 10).toLocaleString('en-GB');
    fill(this.power, el('div', { class: 'pt' }, icon('power'), el('span', {}, `${f(p.load)} of ${f(p.capacity)} ${p.unit || 'kW'}`), el('span', { class: 'ps' }, icon(st[2]), el('span', { class: 'pw' }, st[1]))), el('div', { class: 'bar', 'aria-hidden': 'true' }, el('i', { style: `width:${clamp(r, 0, 1) * 100}%` }))); this.power.hidden = false;
  }
  clock({ minutes, weather } = {}) {
    const w = typeof weather === 'string' ? { state: weather } : weather || {}; const G = this.G, st = w.state || G.weather?.name; this.mins = minutes; const ws = w.windSpeed ?? G.weather?.now?.windSpeed; const t = hhmm(minutes ?? 0), key = t + st + Math.round(ws || 0); if (key === this.last.clk) return; this.last.clk = key; fill(this.clk, el('b', {}, t), st ? el('span', {}, icon(hasIcon(st) ? st : 'weather'), WX[st] || st) : null, ws ? el('span', { class: 'ws' }, `${Math.round(ws)} m/s`) : null);
  }
  toast(text, { kind = 'info', ms } = {}) {
    if (!text) return; const t = el('div', { class: 'toast ' + kind }, icon(hasIcon(kind) ? kind : 'info'), el('p', {}, text)); this.toasts.append(t); while (this.toasts.children.length > (this.isTouch ? 2 : 4)) this.toasts.firstChild.remove(); const life = ms || clamp(2600 + String(text).length * 45, 3200, 8000); setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 350); }, life); return t;
  }
  // Totals and lists stay up while a panel wants them.
  peek(secs = 6) { this.meterT = secs; this.objT = secs; this.meterBox.classList.add('on'); for (const k in this.items) this.items[k].el.classList.add('hot'); this.objBox.classList.remove('slim'); }

  markers(list) { this.marks = (list || []).map(m => ({ ...m })); if (this.way && !this.marks.some(m => m.id === this.way && !m.done)) this.waypoint(null); }
  waypoint(id) { this.way = id || null; this.rt = null; this.rtT = 0; this.G.events.emit('waypoint', { id: this.way }); }
  target() { const m = this.marks.find(q => q.id === this.way); if (m) return m; const a = this.way && this.G.world?.areas?.[this.way]; return a ? { id: this.way, x: a.x, z: a.z, label: this.way } : null; }

  _mini() {
    const C = this.ui.chart, r = this.mini.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(r.width * dpr), H = Math.round(r.height * dpr); if (!W || !H) return; const cv = this.cv; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } const c = cv.getContext('2d'), p = this.G.player?.position; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#102228'; c.fillRect(0, 0, W, H); if (!p) return;
    const cam = this.G.cam, still = this.G.settings?.reducedMotion, rot = still ? 0 : -Math.PI + (cam?.yaw ?? this.G.player.yaw ?? 0); const sp = this.G.player.driving ? 1 : 0; this.zm = (this.zm ?? 1) + ((sp ? .62 : 1) - (this.zm ?? 1)) * .1; const k = W / 105 * this.zm, cx = W / 2, cy = still ? H / 2 : H * .62; const im = C.night;
    c.translate(cx, cy); c.rotate(rot); c.scale(k, k); c.translate(-p.x, -p.z); if (im) c.drawImage(im, -SPAN / 2, -SPAN / 2, SPAN, SPAN); const g = this.target(); if (g) { this.rtT -= .07; if (!this.rt || this.rtT <= 0) { this.rt = C.route(p.x, p.z, g.x, g.z); this.rtT = 1; if (Math.hypot(p.x - g.x, p.z - g.z) < 11) { this.waypoint(null); } } if (this.rt) { c.beginPath(); this.rt.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1])); c.lineWidth = 2.6; c.lineJoin = c.lineCap = 'round'; c.strokeStyle = '#ffc72b'; c.stroke(); } }
    c.setTransform(1, 0, 0, 1, 0, 0); const cs = Math.cos(rot), sn = Math.sin(rot), pad = 13 * dpr; const pt = (x, z) => { const dx = (x - p.x) * k, dz = (z - p.z) * k; return [cx + dx * cs - dz * sn, cy + dx * sn + dz * cs]; }; const u = dpr * 9;
    const ms = this.marks.filter(m => m.id !== this.way); if (g) ms.push(g); for (const m of ms) { let [x, y] = pt(m.x, m.z); const off = x < pad || y < pad || x > W - pad || y > H - pad; const hot = m.id === this.way; if (off) { if (!hot) continue; x = clamp(x, pad, W - pad); y = clamp(y, pad, H - pad); } const s = u; c.beginPath(); c.roundRect(x - s, y - s, s * 2, s * 2, s * .4); c.fillStyle = m.done ? '#d8ddd2' : hot ? '#ffc72b' : '#f4f1e4'; c.fill(); c.lineWidth = dpr * 1.5; c.strokeStyle = '#0b1517'; c.stroke(); this._glyph(c, m, x, y, s * 1.45); }
    for (const [n, a] of [['N', 0]]) { const [dx, dy] = [Math.sin(-a) * 1, -1]; const vx = dx * cs - dy * sn, vy = dx * sn + dy * cs, q = Math.min((W / 2 - pad) / Math.max(.01, Math.abs(vx)), (vy < 0 ? cy - pad : H - cy - pad) / Math.max(.01, Math.abs(vy))); const x = cx + vx * q, y = cy + vy * q; c.font = `700 ${13 * dpr}px "Atkinson Hyperlegible",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 3.5 * dpr; c.strokeStyle = '#0b1517'; c.lineJoin = 'round'; c.strokeText(n, x, y); c.fillStyle = '#fff'; c.fillText(n, x, y); }
    c.save(); c.translate(cx, cy); c.rotate(rot + Math.PI - (this.G.player.driving?.yaw ?? this.G.player.yaw ?? 0)); arrow(c, 8.5 * dpr); c.restore();
  }
  // Area icons on the canvas, taken from the same line drawings.
  _glyph(c, m, x, y, s) { const id = m.done ? 'tick' : m.icon || m.id; const im = this.ui.glyph(id); if (im) c.drawImage(im, x - s / 2, y - s / 2, s, s); }

  frame(dt, live) {
    this.t += dt; if (live) { if (this.line) { this.lineT -= dt; if (this.lineT <= 0) this._next(); } if (this.objT > 0) { this.objT -= dt; if (this.objT <= 0) this.objBox.classList.add('slim'); } if (this.meterT > 0) { this.meterT -= dt; if (this.meterT <= 0) this.meterBox.classList.remove('on'); }
      if (this.pwT > 0) { this.pwT -= dt; if (this.pwT <= 0 && this.pw && this.pw.r <= .85 && !['power', 'lighting'].includes(this.zone)) this.power.hidden = true; } }
    for (const k in this.items) { const it = this.items[k]; if (it.to != null && it.n !== it.to) { it.k = Math.min(1, (it.k || 0) + dt / .7); const e = this.G.settings?.reducedMotion ? 1 : 1 - (1 - it.k) ** 3; it.n = it.from + (it.to - it.from) * e; if (it.k >= 1 || e === 1) it.n = it.to; this._num(it, k); } }
    this._place(); this.miniT = (this.miniT || 0) - dt; if (this.miniT <= 0 && !this.root.hidden) { this.miniT = .045; this._mini(); }
    if (this.isTouch) { const T = this.G.input?.touch, on = T && T.id != null; this.stick.classList.toggle('on', !!on); if (on) { const r = this.root.getBoundingClientRect(); this.stick.style.left = T.ox - r.left + 'px'; this.stick.style.top = T.oy - r.top + 'px'; this.stick.style.bottom = 'auto'; this.knob.style.transform = `translate(${T.x * 40}px,${T.y * 40}px)`; this.stick.classList.toggle('run', !!T.run); } else { this.stick.style.cssText = ''; this.knob.style.transform = ''; } }
    if (this.mins == null && this.G.time) this.clock({ minutes: this.G.time.minutes, weather: this.G.weather?.name });
  }
}
export { routeLength, WX };
