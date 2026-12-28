// Title screen: the chosen figure stands on the jetty in the real scene and turns; the form sits beside it.
import { el, fill, icon, clamp, hhmm } from './dom.js';

// Points the game camera at the player's figure. Works through G.loop, after the chase camera has moved.
class Stage {
  constructor(G) { this.G = G; this.turn = 0; this.spin = 0; this.busy = null; this.off = null; this.k = 0; }
  start() {
    const G = this.G, p = G.player; if (!p?.position || !G.loop) return; this.yaw0 = p.yaw ?? 0; this.vis = p.object?.visible; const c = G.camera; this.fov = c.fov; const T = G.THREE; this.pos = new T.Vector3(); this.look = new T.Vector3();
    this.off = G.loop.add(dt => {
      const still = G.settings?.reducedMotion; if (!this.drag) { if (!still) this.turn += dt * .32; this.turn += this.spin; this.spin *= Math.exp(-dt * 5); } const wide = c.aspect > 1.15, q = p.position, h = p.actor?.height || 1.72, y0 = this.yaw0;
      const fx = Math.sin(y0), fz = Math.cos(y0), rx = -fz, rz = fx; const dist = wide ? 5.4 : 6.4, fov = wide ? 27 : 34; const shift = wide ? -clamp(.42 * c.aspect, .3, .82) : 0, lift = wide ? h * .53 : h * .16; // camera behind the figure's first heading, looking inland
      this.pos.set(q.x - fx * dist + rx * .1, q.y + h * .74, q.z - fz * dist + rz * .1); this.look.set(q.x + rx * shift, q.y + lift, q.z + rz * shift); c.position.copy(this.pos); if (G.world?.heightAt) c.position.y = Math.max(c.position.y, G.world.heightAt(c.position.x, c.position.z) + .5); c.lookAt(this.look); if (Math.abs(c.fov - fov) > .01) { c.fov = fov; c.updateProjectionMatrix(); }
      p.yaw = y0 + Math.PI + .35 + this.turn; if (p.object) p.object.rotation.y = p.yaw;
    });
  }
  // One change at a time, always ending on the last one asked for.
  async wear(name) { this.want = name; if (this.busy) return this.busy; this.busy = (async () => { while (this.on !== this.want) { const n = this.want; try { await this.G.player?.setAvatar?.(n); } catch (e) { console.warn('[island] avatar', n, e); } this.on = n; this.lift(1.7); } this.busy = null; })(); return this.busy; }
  // The jetty is backlit at this hour, so the figure is lifted a little while the title is up.
  lift(k) { const old = this.lit || []; for (const m of old) m.color.multiplyScalar(1 / this.lk); this.lit = []; this.lk = k; if (k === 1) return; const seen = new Set(); this.G.player?.object?.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (m?.color && !seen.has(m)) { seen.add(m); m.color.multiplyScalar(k); } }); this.lit = [...seen]; }
  stop() { this.lift(1); this.off?.(); this.off = null; const G = this.G, p = G.player; if (!p) return; p.yaw = this.yaw0 ?? p.yaw; if (p.object) p.object.rotation.y = p.yaw; if (G.camera && this.fov) { G.camera.fov = this.fov; G.camera.updateProjectionMatrix(); } G.cam?.reset?.(); }
}

export class Title {
  constructor(ui) { this.ui = ui; this.G = ui.G; }
  open({ avatars = [] } = {}) {
    const G = this.G, ui = this.ui, S = G.save, last = S?.get('who') || {}; const list = avatars.length ? avatars : [{ name: 'player', label: 'Crew' }]; let pick = list.find(a => a.name === last.avatar) || list[0]; const stage = this.stage = new Stage(G); G.player?.setControl?.(false); ui.hud.root.hidden = true; if (G.input) G.input.enabled = false;
    const slot = S?.get('slot:auto'); const can = !!(G.loadGame && slot && slot.v); const nm = el('input', { id: 'pname', type: 'text', maxLength: 24, autocomplete: 'off', spellcheck: false, value: last.name && last.name !== 'You' ? last.name : '' }); const about = el('p', { class: 'about', 'aria-live': 'polite' });
    const radios = el('div', { class: 'cast', role: 'radiogroup', 'aria-label': 'Who you play' }, list.map(a => { const i = el('input', { type: 'radio', name: 'avatar', value: a.name, checked: a === pick, 'aria-label': `${a.label || a.name}. ${a.about || ''}`, onchange: () => { pick = a; show(); } }); const face = new URL('../assets/ui/face-' + a.name + '.webp', import.meta.url).href; return el('label', { class: 'face' }, i, el('span', { class: 'ph' }, el('img', { src: face, alt: '', width: 72, height: 90, onerror: e => e.target.remove() })), el('b', { 'aria-hidden': 'true' }, a.label || a.name)); })); const show = () => { about.textContent = pick.about || ''; stage.wear(pick.name); };
    return new Promise(ok => {
      const go = resume => { if (this.gone) return; this.gone = true; const name = nm.value.trim() || 'You', who = { name, avatar: pick.name }; if (resume) who.resume = true; S?.set('who', { name, avatar: pick.name }); ui.who = who; (async () => { await stage.busy; await ui.fade(1, .35); stage.stop(); this.box.remove(); ui.mode = 'play'; ui.hud.root.hidden = false; if (G.input) G.input.enabled = true; G.canvas?.focus?.({ preventScroll: true }); ui.fade(0, .6); ok(who); })(); };
      this.gone = false; const f = el('form', { class: 'tform', onsubmit: e => { e.preventDefault(); go(false); } }, el('label', { for: 'pname' }, 'Your name'), nm, radios, about, el('div', { class: 'tgo' }, el('button', { type: 'submit', class: 'go' }, 'Start the day'), can ? el('button', { type: 'button', class: 'plain', onclick: () => go(true) }, `Carry on from ${hhmm(slot.minutes || 360)}`) : null));
      this.box = el('main', { class: 'title' }, el('div', { class: 'spinz', 'aria-hidden': 'true' }), el('div', { class: 'tcol' }, el('h1', { class: 'logo' }, el('span', {}, 'Island'), ' ', el('span', {}, 'Shoot')), el('p', { class: 'intro' }, 'One shoot day on an island. The unit has a scene to film before the light goes, and you look after its footprint.'), f, el('div', { class: 'tfoot' }, el('button', { type: 'button', class: 'link', onclick: () => ui.pause.open('settings') }, 'Settings'), el('button', { type: 'button', class: 'link', onclick: () => ui.pause.open('controls') }, 'Controls'), el('button', { type: 'button', class: 'link', 'aria-label': 'Turn the figure', onclick: () => { stage.spin = .06; } }, 'Turn around'))));
      const z = this.box.firstChild; let d = null; z.addEventListener('pointerdown', e => { d = e.clientX; stage.drag = true; z.setPointerCapture(e.pointerId); }); z.addEventListener('pointermove', e => { if (d == null) return; const m = (e.clientX - d) * .011; stage.turn += m; stage.last = m; d = e.clientX; }); for (const n of ['pointerup', 'pointercancel']) z.addEventListener(n, () => { if (d == null) return; d = null; stage.drag = false; stage.spin = clamp(stage.last || 0, -.12, .12) * .6; });
      ui.root.append(this.box); ui.mode = 'title'; stage.start(); show(); if (!matchMedia('(pointer: coarse)').matches) nm.focus({ preventScroll: true });
    });
  }
}
