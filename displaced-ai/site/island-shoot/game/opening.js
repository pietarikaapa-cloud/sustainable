// The arrival: about fourteen seconds from the boat, then the student stands on the jetty. After it, a first minute that
// teaches looking, walking, carrying and the buggy by doing them. Nothing here blocks: starting a real job ends the lesson.
import { until } from './lane.js';
import * as W from './words.js';
const fill = (s, o) => String(s).replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');

export function* opening(g) {
  const G = g.G, boat = G.vehicles?.boat, J = [-134, 1.6, 82], st = g.state; G.player.setControl?.(false); G.fade?.(1, .01); g.views?.cinema?.(true); if (g.opt.opening === false || !boat?.go) { yield* land(g); return; }
  boat.set?.('away'); if (boat.len) { boat.state = 'away'; } yield .1; boat.go('jetty', { ride: true }); if (boat.len) { boat.s = boat.len - 118; boat.speed = 8; } yield .1; G.fade?.(0, 1.1);
  const O = st.day > 1 ? [st.rule ? { who: 'eluned', text: fill(W.SECOND_DAY.text, { rule: st.rule.text }) } : W.OPENING[0], W.OPENING[2]] : W.OPENING; const line = l => G.ui.say?.({ who: g.who(l.who) + (l.who === 'eluned' ? ', on the radio' : ''), text: l.text });
  const p = boat.object?.position || { x: -190, z: 132 }, k = t => [p.x + (J[0] - p.x) * t, p.z + (J[2] - p.z) * t]; const off = (t, s, y) => { const [x, z] = k(t), l = Math.hypot(J[0] - p.x, J[2] - p.z) || 1; return [x - (J[2] - p.z) / l * s, y, z + (J[0] - p.x) / l * s]; };
  G.shot.cinematic([{ pos: off(-.12, 8, 2.3), look: [-60, 13, 10], fov: 46, secs: 4.4 }, { pos: off(.17, 7.5, 2.9), look: [-70, 9, 20], fov: 44, secs: 4.4 }, { pos: off(.44, 7, 3), look: [-118, 4, 70], fov: 42, secs: 3.4 }], { skippable: true, back: true });
  yield .8; line(O[0]); yield until(() => !G.shot.active, 4.4); if (G.shot.active && O[1]) line(O[1]); yield until(() => !G.shot.active, 9); G.ui.say?.(null);
  G.fade?.(1, .35); yield .4; boat.set?.('jetty'); yield* land(g); if (O[2]) { const l = O[2]; yield* g.say(l.who, l.text); }
}
function* land(g) {
  const G = g.G, s = G.world?.spawn || { x: -140, z: 87.5, yaw: 2.2 }; if (G.player.driving) { G.vehicles?.boat?._ashore?.(); G.player.driving = null; if (G.vehicles?.boat) G.vehicles.boat.riders = null; G.player.object?.rotation?.set?.(0, 0, 0, 'YXZ'); }
  G.player.teleport?.(s.x, s.z, s.yaw); G.cam?.reset?.(); g.views?.cinema?.(false); G.fade?.(0, .7); G.player.setControl?.(true); g.ashore(); yield .4;
}

// Returns an object with next(dt) and the objective to show. Each step is ticked when the student has done it.
export function tutorial(g) {
  const G = g.G, T = W.TUTORIAL, dev = () => g.device(), keys = () => ['forward', 'left', 'back', 'right'].map(k => G.ui?.keyName?.(k) || { forward: 'W', left: 'A', back: 'S', right: 'D' }[k]).join(' '); const p0 = { x: G.player.position.x, z: G.player.position.z }; let yaw = G.cam?.yaw ?? 0, turned = 0, i = 0, t = 0, box = null, idle = 0, drove = 0, last = null, asked = {}, off = null;
  const spots = G.world?.areas?.transport?.spots || {}, buggy = () => G.vehicles?.buggy; const at = spots.crew ? { x: spots.crew.x - 2.2, z: spots.crew.z + 1.6 } : { x: -122, z: 74 };
  const place = async () => { try { box = await G.props.load('medical_box'); G.world.place(box, at.x, at.z, .6); off = G.interact.add({ id: 'game-box', at: box, radius: 1.9, priority: 1, label: 'Pick up the first-aid box', enabled: () => !G.player.carrying && !G.player.driving && !loaded(), use: () => { const take = () => G.player.carry(box, { label: 'the first-aid box', weight: 4 }); if (G.player.play) G.player.play('pickup', { mark: () => { if (!G.player.carrying) take(); } }); else take(); } }); } catch { box = null; } }; place();
  const loaded = () => !!box && !!buggy()?.cargo?.some?.(c => (c.object || c) === box);
  const moved = () => Math.hypot(G.player.position.x - p0.x, G.player.position.z - p0.z);
  const S = [
    { text: () => T.look[dev()], ok: () => turned > .7 || moved() > 9 },
    { text: () => fill(T.walk[dev()], { keys: keys() }), ok: () => moved() > 6 },
    { text: () => T.take, say: T.takeSay, ok: () => !box && t > 6 || G.player.carrying?.object === box && !!box || loaded(), mark: () => at },
    { text: () => T.load, ok: () => !box || loaded(), mark: () => buggy()?.object?.position },
    { text: () => T.drive, say: T.loadSay, ok: () => drove > 7, mark: () => buggy()?.object?.position }
  ];
  const me = { view: null, marks: [], next(dt) {
    t += dt; const y = G.cam?.yaw ?? 0; let d = y - yaw; if (d > 3.2) d -= 6.283; if (d < -3.2) d += 6.283; turned += Math.abs(d); yaw = y; if (G.player.driving === buggy() && G.player.driving) { const q = G.player.position; if (last) drove += Math.min(1, Math.hypot(q.x - last.x, q.z - last.z)); last = { x: q.x, z: q.z }; } else last = null;
    let s = S[i]; idle += dt; if (s && s.ok()) { i++; idle = 0; G.audio?.play?.('tick', { gain: .5 }); s = S[i]; }
    if (s?.say && !asked[i]) { asked[i] = 1; g.radio(s.say.who, s.say.text, { gap: .2 }); }
    me.view = { title: T.title, steps: S.map((q, n) => ({ text: q.text(), done: n < i })).slice(i < 2 ? 0 : 2, i < 2 ? 2 : 5) }; const m = s?.mark?.(); me.marks = m ? [{ id: 'lesson', icon: 'info', x: Math.round(m.x), z: Math.round(m.z), label: 'This way', done: false, first: 1 }] : [];
    const over = i >= S.length || idle > 75 || t > 200; if (over) { off?.(); if (i >= S.length) g.radio(T.driveSay.who, T.driveSay.text); if (box && !loaded() && G.player.carrying?.object !== box) { /* it stays where it is */ } } return { done: over };
  } }; me.next(0); return me;
}
