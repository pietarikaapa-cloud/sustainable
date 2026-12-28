// Filming. The student stands by the camera, sees the slate, then the take through the viewfinder with the look their
// choices gave it, then hears what Oonagh thinks of it.
import { until } from './lane.js';
import * as W from './words.js';

// What the take looks and sounds like. Pure, so tests can read it.
export function look(D, state, id, total) {
  const c = state.choices, F = new Set(state.fired.map(f => f.id)), t = total.totals; const L = { id, light: 'day', wet: '', hum: 'quiet', picture: t.quality, tint: null, soft: 0, lines: [], shake: 0 };
  const src = c['power-source'], run = c['power-running']; L.hum = src === 'two-diesels' ? (run === 'leave-running' || !run ? 'loud' : 'some') : src === 'one-small-set' || F.has('spare-set-idling') ? 'some' : 'quiet';
  if (id === '12A') { L.light = F.has('kitchen-goes-dark') ? 'dark' : c['lighting-key'] || 'warm-mix'; L.tint = { 'tungsten-heads': ['#ffab58', .22], 'led-panels': ['#fff4e2', .1], 'daylight-and-boards': ['#ffe0a0', .16], 'warm-mix': ['#ffc27c', .16], dark: ['#6d8796', .42] }[L.light]; }
  if (id === '12C') { const late = !!state.scenes['12C']?.late; L.light = late ? 'late' : c['lighting-terrace'] || 'led-and-sheet'; L.tint = { 'big-daylight-lamp': ['#fff0c8', .2], 'walk-the-reflector': ['#ffc67a', .18], 'peg-the-sun': ['#ffb066', .2], 'led-and-sheet': ['#ffcf9a', .16], late: ['#4f6488', .46] }[L.light]; }
  if (id === '12B') { const how = c['weather-schedule'] || 'hold-the-plan', cover = c['weather-cover']; L.light = how; if (how === 'film-the-rain') { L.wet = cover === 'leave-it' ? 'soaked' : cover === 'plastic-and-tape' ? 'steam' : 'rain'; } L.tint = how === 'film-the-rain' ? ['#5b7688', .26] : how === 'swap-kitchen-forward' ? ['#cfe6ff', .1] : ['#fff2d8', .06]; }
  L.soft = L.wet === 'steam' ? 3.2 : L.wet === 'soaked' ? 1.6 : L.picture < 45 ? 1 : 0; L.grain = L.light === 'late' || L.light === 'dark' ? .5 : L.picture < 55 ? .35 : .12;
  const R = W.DIRECTOR[id]; L.said = R[L.wet === 'soaked' ? 'wet' : L.wet === 'steam' ? 'steam' : L.light] || R[c['weather-schedule']] || ''; L.lines = [['oisin', L.said]]; if (id === '12A' && W.WALLS[c['set-walls']]) L.lines.push(['oisin', W.WALLS[c['set-walls']]]); else if (id === '12B' && L.wet !== 'rain') L.lines.push(W.SOUND[L.hum]); if (id === '12C') { const w = D.day.time.coverage.find(x => x.id === total.coverage.id); L.lines.push(['oisin', w.say]); }
  L.caption = L.wet ? W.HUMCAP.rain : W.HUMCAP[L.hum]; return L;
}

export function* take(g, s) {
  const G = g.G, L = look(g.D, g.state, s.id, g.total()), V = g.views; g.state.scenes[s.id].said = L.said; g.state.scenes[s.id].light = L.light; G.player.setControl?.(false); if (G.player.carrying) G.player.putDown?.(); V?.cinema?.(true);
  const say = (who, text, ms) => G.ui.say?.({ who, text, ms }); G.fade?.(1, .35); yield .45; const F = V?.stage?.(s.id, L) || {}; yield until(() => F.ready !== false && (F.isReady?.() ?? true), 4); G.fade?.(0, .4);
  const hum = L.hum !== 'quiet' && G.audio?.play?.('generator', { loop: true, gain: L.hum === 'loud' ? .5 : .2 }); try {
    if (F.wide) G.shot.cinematic(F.wide, { skippable: false }); V?.slate?.(s.id); say(g.who('eluned'), W.SET.ready[1], 1900); yield 2.1; say(g.who('oisin'), W.SET.action[1], 1200); yield 1.3;
    V?.finder?.(true, L); if (F.close) G.shot.cinematic(F.close, { skippable: false }); F.act?.(0); yield 1; say('', L.caption, 1700); yield 1.9; for (const [n, [who, text]] of W.LINES[s.id].entries()) { F.act?.(n); say(who, text, 2200); yield 2.5; } yield 1.4; V?.finder?.(false);
    say(g.who('oisin'), W.SET.cut[1], 1100); if (F.crew) G.shot.cinematic(F.crew, { skippable: false }); yield 1.4; F.talk?.(); for (const [who, text] of L.lines) { const ms = Math.max(2400, 900 + text.length * 62); say(g.who(who), text, ms); yield ms / 1000 + .3; }
  } finally { hum?.stop?.(); V?.finder?.(false); }
  G.fade?.(1, .35); yield .4; if (G.shot?.active) { G.shot.skippable = true; G.shot.skip?.(); } F.clear?.(); const p = g.spot('set', 'camera'); G.player.teleport?.(p.x + (F.back?.x || 0), p.z + (F.back?.z || 0), F.yaw ?? G.player.yaw); G.cam?.reset?.(); V?.cinema?.(false); G.fade?.(0, .5); G.player.setControl?.(true); yield .5;
}
