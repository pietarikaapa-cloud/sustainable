// The interface. createUI(root, G) returns the object the rest of the game calls as G.ui. See the notes at each call for its input.
import { el, icon, clamp, moveFocus } from './dom.js';
import { Chart } from './chart.js';
import { Hud } from './hud.js';
import { ChartPanel, Tablet, Pause, Results, Loading } from './panels.js';
import { Title } from './title.js';
const NAMES = { transport: 'Jetty', power: 'Power compound', lighting: 'Lighting store', camera: 'Camera tent', set: 'Villa set', catering: 'Field kitchen', weather: 'Lookout', data: 'Tech cabin' };

export function createUI(root, G) {
  if (!document.querySelector('link[data-island-ui]')) { const l = el('link', { rel: 'stylesheet', href: new URL('./style.css', import.meta.url).href, 'data-island-ui': '' }); document.head.append(l); }
  const box = el('div', { class: 'iui', style: 'pointer-events:none' }); root.append(box); G.settings ||= {};
  const ui = { G, root: box, who: null, panel: null, mode: 'play', _froze: false };
  ui.areaName = id => G.data?.areas?.[id]?.label || G.data?.areas?.[id]?.name || G.data?.[id]?.label || NAMES[id] || id;
  const KEYS = { forward: 'W', back: 'S', left: 'A', right: 'D', run: 'Shift', use: 'E', jump: 'Space', drop: 'Q', map: 'M', tablet: 'Tab', pause: 'Esc' }; ui.keyName = a => { const c = G.input?.bind?.[a]?.[0]; return c ? c.replace(/^Key|^Digit/, '').replace(/Left$|Right$/, m => (c.startsWith('Arrow') ? m : '')).replace('Escape', 'Esc').replace('Arrow', '') : KEYS[a]; };
  // Icons as images, for drawing on the chart.
  const glyphs = {}; ui.glyph = n => { if (!(n in glyphs)) { glyphs[n] = null; const svg = icon(n).firstChild; svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); svg.setAttribute('width', 48); svg.setAttribute('height', 48); svg.setAttribute('style', 'fill:none;stroke:#0b1517;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round'); const im = new Image(); im.onload = () => { glyphs[n] = im; }; im.src = 'data:image/svg+xml,' + encodeURIComponent(svg.outerHTML); } return glyphs[n]; };

  ui.chart = new Chart(G); const hud = ui.hud = new Hud(ui); const shade = el('div', { class: 'fade', 'aria-hidden': 'true' }); box.append(hud.root, shade); ui.chartPanel = new ChartPanel(ui); ui.tablet = new Tablet(ui); ui.pause = new Pause(ui); const res = new Results(ui), load = new Loading(ui), title = new Title(ui);

  // ---- calls used by the game
  ui.title = o => title.open(o);                         // {avatars} -> Promise {name, avatar, resume?}
  ui.prompt = p => hud.prompt(p);                        // {key,label,progress?,hold?,at?} or null
  ui.say = o => hud.say(o);                              // {who,text,ms?} -> Promise when the line has gone. Lines queue. null clears
  ui.objective = o => hud.objective(o);                  // {title, steps:[{text,done}]} or null
  ui.meters = m => hud.meters(m);                        // any of {carbon,budget,points,power:{load,capacity,unit?}}
  ui.clock = o => hud.clock(o || {});                    // {minutes, weather}
  ui.toast = (t, o) => { hud.toast(t, o); };             // kind: info, good, warn, bad, points or an area id
  ui.map = { markers: l => { hud.markers(l); if (ui.chartPanel.isOpen) { ui.chartPanel.fillList(); ui.chartPanel.draw(); } }, waypoint: id => hud.waypoint(id), open: () => ui.chartPanel.open(), close: () => ui.chartPanel.hide() };
  ui.inspect = o => hud.inspect(o);                      // {title, lines:[{label,value}], note?, at?} or null
  ui.results = r => { ui.panel?.hide(true); return res.open(r); }; // -> Promise 'again' or 'close'
  ui.loading = (f, t) => load.set(f, t);
  ui.peek = s => hud.peek(s);
  ui.fade = (to, secs = .6) => { if (G.fade) { box.classList.toggle('dark', to > .5); return G.fade(to, secs); } shade.style.transition = `opacity ${secs}s`; shade.style.opacity = to; return new Promise(r => setTimeout(r, secs * 1000)); };
  ui.setting = (k, v) => { if (k === 'volume') { if (G.audio?.setVolume) G.audio.setVolume(v); else G.save?.set('volume', v); } else if (G.set) G.set(k, v); else { G.settings[k] = v; G.save?.set('settings', G.settings); } apply(); };
  ui.leave = () => { ui.panel?.hide(); location.reload(); };
  ui.dispose = () => { cancelAnimationFrame(raf); offs.forEach(f => f?.()); box.remove(); };

  // ---- pausing while a panel is open
  ui.freeze = () => { if (ui._froze) return; ui._froze = true; ui._ctl = G.input?.enabled; if (G.input) G.input.enabled = false; G.input?.unlock?.(); if (ui.mode === 'play' && !G.paused) { if (G.pause) G.pause(); else G.events.emit('pause'); } };
  ui.thaw = () => { if (!ui._froze) return; ui._froze = false; if (ui.mode === 'title') { document.querySelector('.iui .title .tfoot button')?.focus(); return; } if (G.input) G.input.enabled = ui._ctl !== false; if (G.resume) G.resume(); else G.events.emit('resume'); (G.canvas || document.querySelector('canvas'))?.focus?.({ preventScroll: true }); };
  const apply = () => { const s = G.settings; box.style.setProperty('--ts', s.textScale || 1); box.classList.toggle('still', !!s.reducedMotion); }; apply();

  let stamp = 0; const once = f => () => { const n = performance.now(); if (n - stamp < 220) return; stamp = n; f(); }; const free = () => ui.mode === 'play' && !G.shot?.active; const pad = () => G.input?.device === 'gamepad';
  const flip = p => once(() => { if (ui.panel === p) { if (p !== ui.tablet || pad()) p.hide(); } else if (free() && !(ui.panel && !pad())) p.open(); });
  const offs = [G.events.on('input:map', flip(ui.chartPanel)), G.events.on('input:tablet', flip(ui.tablet)), G.events.on('input:pause', once(() => { if (ui.panel) ui.panel.close(); else if (free()) ui.pause.open(); })), G.events.on('time', d => hud.clock({ minutes: d.minutes, weather: G.weather?.name })), G.events.on('weather', d => hud.clock({ minutes: G.time?.minutes, weather: d.state })), G.events.on('area:enter', d => { hud.zone = d.id; if (hud.pw) { hud.power.hidden = false; hud.pwT = 8; } }), G.events.on('area:leave', () => { hud.zone = null; }), G.events.on('setting', apply),
    G.events.on('pause', () => { if (ui._froze) return; if (ui.mode === 'play' && !ui.panel) { ui.pause.open(); return; } const back = () => { if (!document.hidden) { document.removeEventListener('visibilitychange', back); if (!ui._froze || ui.mode === 'title') G.resume?.(); } }; document.addEventListener('visibilitychange', back); })];

  // ---- gamepad inside panels and on the title screen
  const P = {}; let rep = 0; const padNav = dt => {
    const g = navigator.getGamepads ? [...navigator.getGamepads()].find(p => p && p.connected) : null; const inTitle = ui.mode === 'title' && !ui.panel; const host = ui.panel?.box || (inTitle ? box.querySelector('.title') : null); if (!g) return; const now = i => !!g.buttons[i]?.pressed, edge = i => { const n = now(i), e = n && !P[i]; P[i] = n; return e; }; const A = edge(0), B = edge(1), L = edge(4), R = edge(5); if (!host) return;
    const ax = g.axes[0] || 0, ay = g.axes[1] || 0, dx = now(15) || ax > .6 ? 1 : now(14) || ax < -.6 ? -1 : 0, dy = now(13) || ay > .6 ? 1 : now(12) || ay < -.6 ? -1 : 0; rep -= dt; if (!dx && !dy) rep = 0; else if (rep <= 0) { rep = P.dir ? .16 : .34; P.dir = 1; box.classList.add('padnav'); moveFocus(host, dy ? 0 : dx, dy); } if (!dx && !dy) P.dir = 0; const sy = g.axes[3] || 0; if (Math.abs(sy) > .2) (host.querySelector('.page') || host).scrollBy(0, sy * 700 * dt);
    if (A) { const f = document.activeElement; if (host.contains(f)) { if (f.tagName === 'INPUT' && f.type === 'text') moveFocus(host, 0, 1); else f.click(); } } if (B && ui.panel) ui.panel.close(); if ((L || R) && ui.panel === ui.tablet) ui.tablet.step(R ? 1 : -1);
  };
  let raf = 0, last = 0; const frame = n => { raf = requestAnimationFrame(frame); const dt = last ? Math.min(.1, (n - last) / 1000) : 0; last = n; padNav(dt); if (!hud.root.hidden) hud.frame(dt, !G.paused && !ui.panel); }; raf = requestAnimationFrame(frame); ui.step = dt => hud.frame(dt, true);
  return ui;
}
