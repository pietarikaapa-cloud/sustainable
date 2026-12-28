// Keyboard, mouse (drag or pointer lock), gamepad and touch, reduced to one state object.
const DEFAULT = { forward: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], run: ['ShiftLeft', 'ShiftRight'], use: ['KeyE'], jump: ['Space'], drop: ['KeyQ'], map: ['KeyM'], tablet: ['Tab'], pause: ['Escape', 'KeyP'], camera: ['KeyC'] };

export class Input {
  constructor(G, canvas) {
    this.G = G; this.canvas = canvas; this.keys = new Set(); this.move = { x: 0, y: 0 }; this.look = { x: 0, y: 0 }; this.zoom = 0; this.run = false; this.use = false; this.pad = false; this.device = 'keyboard';
    this.bind = { ...DEFAULT, ...(G.save.get('keys') || {}) }; this.touch = { active: false, x: 0, y: 0, ox: 0, oy: 0, id: null, look: null, run: false, use: false }; this.hits = new Set(); this.enabled = true; this.sens = 1; this._pads = {};
    const on = (t, e, f, o) => t.addEventListener(e, f, o); const typing = e => /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || '');
    on(window, 'keydown', e => { if (typing(e)) return; const a = this.actionOf(e.code); if (a && ['use', 'jump', 'tablet', 'forward', 'back', 'left', 'right'].includes(a) && this.enabled && !(e.target?.closest?.('button,a,[role=dialog]') && a !== 'tablet')) e.preventDefault(); this.device = 'keyboard'; if (e.repeat) return; this.keys.add(e.code); if (a) { this.hits.add(a); this.G.events.emit('input:' + a, {}); } });
    on(window, 'keyup', e => this.keys.delete(e.code)); on(window, 'blur', () => { this.keys.clear(); this.touch.use = false; });
    let drag = null; this.lockWanted = false;
    on(canvas, 'pointerdown', e => { if (!this.enabled) return; if (e.pointerType === 'touch') return this._touchDown(e); canvas.focus?.({ preventScroll: true }); drag = { x: e.clientX, y: e.clientY }; this.moved = 0; try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic event */ } });
    on(canvas, 'pointermove', e => { if (e.pointerType === 'touch') return this._touchMove(e); if (document.pointerLockElement === canvas) { this.look.x += e.movementX; this.look.y += e.movementY; } else if (drag) { this.look.x += e.clientX - drag.x; this.look.y += e.clientY - drag.y; this.moved += Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; } });
    const up = e => { if (e.pointerType === 'touch') return this._touchUp(e); if (drag && this.moved < 4 && this.enabled && G.settings.pointerLock && !document.pointerLockElement) this.lock(); drag = null; };
    on(canvas, 'pointerup', up); on(canvas, 'pointercancel', up); on(canvas, 'contextmenu', e => e.preventDefault());
    on(canvas, 'wheel', e => { e.preventDefault(); this.zoom += Math.sign(e.deltaY); }, { passive: false });
    on(document, 'pointerlockchange', () => { if (!document.pointerLockElement && this.lockWanted) { this.lockWanted = false; if (this.enabled) this.G.events.emit('input:pause', {}); } });
  }
  actionOf(code) { for (const a in this.bind) if (this.bind[a].includes(code)) return a; return null; }
  rebind(action, codes) { this.bind[action] = [].concat(codes); this.G.save.set('keys', this.bind); }
  // Text for a prompt, following the device last used.
  label(action) { if (this.device === 'gamepad') return { use: 'A', run: 'LB', drop: 'B', jump: 'Y' }[action] || action; if (this.device === 'touch') return 'Tap'; return this.bind[action][0].replace(/^Key|^Digit/, '').replace('ShiftLeft', 'Shift'); }
  lock() { try { const p = this.canvas.requestPointerLock?.(); this.lockWanted = true; p?.catch?.(() => { this.lockWanted = false; }); } catch { this.lockWanted = false; } }
  unlock() { this.lockWanted = false; if (document.pointerLockElement) document.exitPointerLock(); }
  held(a) { return this.bind[a].some(k => this.keys.has(k)); }
  hit(a) { const h = this.hits.has(a); return h; }
  _touchDown(e) { const T = this.touch, r = this.canvas.getBoundingClientRect(); this.device = 'touch'; T.active = true; this.G.events.emit('input:touch', {}); if (e.clientX - r.left < r.width * .45 && T.id === null) { T.id = e.pointerId; T.ox = e.clientX; T.oy = e.clientY; T.x = T.y = 0; } else { T.look = { id: e.pointerId, x: e.clientX, y: e.clientY }; } try { this.canvas.setPointerCapture(e.pointerId); } catch { /* synthetic event */ } }
  _touchMove(e) { const T = this.touch; if (e.pointerId === T.id) { const R = 56; let dx = (e.clientX - T.ox) / R, dy = (e.clientY - T.oy) / R; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } T.x = dx; T.y = dy; T.run = l > 1.35; } else if (T.look && e.pointerId === T.look.id) { this.look.x += (e.clientX - T.look.x) * 1.7; this.look.y += (e.clientY - T.look.y) * 1.7; T.look.x = e.clientX; T.look.y = e.clientY; } }
  _touchUp(e) { const T = this.touch; if (e.pointerId === T.id) { T.id = null; T.x = T.y = 0; T.run = false; } else if (T.look && e.pointerId === T.look.id) T.look = null; }
  poll(dt) {
    const m = this.move; m.x = (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0); m.y = (this.held('forward') ? 1 : 0) - (this.held('back') ? 1 : 0); this.run = this.held('run'); this.use = this.held('use') || this.touch.use; const T = this.touch;
    if (T.id !== null) { m.x = T.x; m.y = -T.y; this.run = this.run || T.run; } if (this.script) { m.x = this.script.x; m.y = this.script.y; this.run = !!this.script.run; this.use = !!this.script.use; }
    const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(p => p && p.connected) : null;
    if (gp) { const dz = v => Math.abs(v) < .16 ? 0 : (v - Math.sign(v) * .16) / .84, x = dz(gp.axes[0] || 0), y = dz(gp.axes[1] || 0), rx = dz(gp.axes[2] || 0), ry = dz(gp.axes[3] || 0), B = i => !!gp.buttons[i]?.pressed; if (x || y || rx || ry || gp.buttons.some(b => b.pressed)) this.device = 'gamepad'; if (x || y) { m.x = x; m.y = -y; } this.look.x += rx * Math.abs(rx) * 900 * dt; this.look.y += ry * Math.abs(ry) * 620 * dt; this.run = this.run || B(4) || B(10) || (gp.buttons[7]?.value || 0) > .4; this.use = this.use || B(0); const edge = (i, a) => { if (B(i) && !this._pads[i]) { this.hits.add(a); this.G.events.emit('input:' + a, {}); } this._pads[i] = B(i); }; edge(0, 'use'); edge(1, 'drop'); edge(3, 'jump'); edge(9, 'pause'); edge(8, 'map'); edge(2, 'tablet'); }
    const l = Math.hypot(m.x, m.y); if (l > 1) { m.x /= l; m.y /= l; } if (!this.enabled) { m.x = m.y = 0; this.run = this.use = false; this.look.x = this.look.y = 0; }
  }
  end() { this.look.x = this.look.y = 0; this.zoom = 0; this.hits.clear(); }
}
