// The day at Island Shoot: clock, objectives, points, events, filming, notebook and debrief.
// createGame(G, data) -> {begin(), state, report()}. Logic runs on G.loop and never needs a browser; what is drawn sits in views.js.
import * as W from './words.js';
import { Lane, until } from './lane.js';
import { DayClock } from './clock.js';
import { Points, VALUE, measuredText, pointText, resultText, upper } from './points.js';
import { tally, due, change, better, sunMissed } from './tally.js';
import { opening, tutorial } from './opening.js';
import { take } from './takes.js';
import { Errands } from './errands.js';
import { makeReport, credits, checkRule, notebookFile } from './report.js';

const hhmm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(Math.floor(m % 60 + 1e-6)).padStart(2, '0');
const fill = (s, o) => String(s).replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');
const WX = [[360, 'clear'], [660, 'overcast'], [840, 'windy'], [860, 'squall'], [908, 'rain'], [914, 'overcast'], [965, 'clear']];
const FULL = 1140, QGAP = 300;

export function createGame(G, data) { return new Game(G, data); }

export class Game {
  constructor(G, D) {
    this.G = G; this.D = D; this.words = W; let q; try { q = new URLSearchParams(globalThis.location?.search || ''); } catch { q = new URLSearchParams(); }
    this.opt = { full: /^(full|long|all)$/.test(q.get('day') || ''), rule: q.get('rule') || '', slow: { slow: 1.5, slower: 2.2 }[q.get('pace')] || 1, questions: q.get('questions') !== 'off', opening: q.get('opening') !== 'off' };
    this.t = 0; this.offs = []; this.views = null; this.state = this.fresh(); this.lane = new Lane(() => this.quiet()); this.clock = new DayClock(G, m => this.pace(m)); this.errands = new Errands(this); this.hands = {}; this.busyArea = null; this.toasts = []; this.toastT = 0; this.stage = 'off'; this.minute = -1; this.people = {};
    const on = (n, f) => this.offs.push(G.events.on(n, f));
    on('action', a => this.action(a)); on('area:done', a => this.areaDone(a?.area)); on('carry', e => { if (e?.object) this.touch(); }); on('cargo', () => this.touch()); on('input:use', () => { if (G.interact?.cur) this.touch(); }); on('task:step', s => this.step(s));
    on('zone:enter', z => z?.zone === 'dunes' && this.dunes()); on('waypoint', w => { if (w?.id && w.id !== this.wayMine) this.wayOwn = w.id; else if (!w?.id) this.wayOwn = null; });
    on('save', s => { if (this.stage === 'day' || this.stage === 'debrief') { const { end, ...done } = this.clock.done; this.state.clock = done; s.data.game = JSON.parse(JSON.stringify(this.state)); } }); on('load', s => { if (s?.data?.game) this.restore(s.data.game); });
    this.offs.push(G.loop.add(dt => this.tick(dt))); if (typeof document !== 'undefined') this.loading = import('./views.js').then(m => { this.views ||= new m.Views(this); }).catch(e => console.error('[island] game screens did not load', e));
  }
  fresh(day = 1, rule = null) { return { v: 1, day, full: this.opt.full, rule, choices: {}, settled: {}, locked: {}, fired: [], scenes: {}, order: null, ledger: [], pages: [], offered: {}, taken: {}, nudged: {}, errands: {}, doneAreas: {}, totals: false, answers: [], lastQ: -1e9, qAsked: [], played: 0, dunes: 0, knows: null, minutes: 360 }; }
  get choices() { return this.state.choices; }
  get tasks() { return this._tasks || (this._tasks = this.D.areas.flatMap(a => a.tasks)); }
  get now() { return this.G.time.minutes; }
  has(area) { const s = this.G.stations?.[area]; return !!s && (!('station' in s) || !!s.station); } // a station that is missing or failed to build leaves its work to the crew
  open(t) { return this.has(t.area) && !this.state.settled[t.id]; }
  main(t) { return t.core || this.state.full; }
  who(id) { const c = this.D.crew[id]; return c ? c.name.split(' ')[0] : id; }
  crewOf(taskId) { return this.D.areas.find(a => a.id === this.D.task(taskId).area).crew; }

  // ---------------------------------------------------------------- start, resume, second day
  // resume: the saved day was loaded before this call, so `restore` has already run.
  begin({ resume = false } = {}) {
    if (this.begun) return; if (this.loading) { const l = this.loading; this.G.fade?.(1, .01); l.then(() => { this.loading = null; this.G.fade?.(0, .01); this.begin({ resume }); }); return; } this.begun = true; const G = this.G; this.views ||= this.makeViews(); if (!resume && this.state.rule == null && this.opt.rule) { const r = W.RULES.find(x => x.id === this.opt.rule); this.state.rule = r && r.text ? { id: r.id, text: r.text } : { id: 'own', text: this.opt.rule.slice(0, 120) }; }
    this.points = new Points(this.D, this.state.ledger); this.crowd();
    if (resume && this.stage === 'day') { this.notes(); this.refresh(); this.lane.push({ id: 'resume', gap: 1, run: () => this.say(W.RESUME.who, W.RESUME.text) }); return; }
    this.startDay();
  }
  startDay() {
    const G = this.G; this.plan(); G.time.set?.(360); if (!G.time.set) G.time.minutes = 360; G.weather.forecast = WX.map(([minutes, state]) => ({ minutes, state })); G.weather.auto = true; G.weather.set?.('clear', 0); this.forecast(); this.clock.on = true; this.stage = 'day';
    G.ui.meters?.({ points: this.points.total }); this.clock.hold('opening'); this.lane.push({ id: 'opening', gap: 0, prio: 9, run: () => opening(this) }); this.notes(); this.refresh();
  }
  // Called by the opening when the student is on the jetty and free to move.
  ashore() { this.clock.free('opening'); this.tut = this.state.day > 1 ? null : tutorial(this); this.refresh(); }
  restore(s) {
    this.state = { ...this.fresh(), ...s }; this.points = new Points(this.D, this.state.ledger); this.lane.clear(); this.clock.done = { ...(s.clock || {}) }; this.clock.debt = 0; this.clock.holds.clear(); this.tut = null; this.plan(); if (this.state.order) this.planScenes(); this.clock.on = true; this.stage = 'day'; this.stageScene = null; if (!this.loading) this.views ||= this.makeViews();
    for (const t of this.tasks) { const c = this.choices[t.id]; if (c) this.apply(t, c); } for (const id in this.state.locked) this.G.events.emit('task:lock', { task: id });
    this.errands.restore(); this.G.ui.meters?.({ points: this.points.total }); this.meters(); this.forecast(); this.notes(); this.refresh();
  }
  apply(t, c) { try { this.G.stations?.[t.area]?.apply?.(t.id, c); } catch (e) { console.error('[island] apply ' + t.id, e); } }
  another(rule) {
    const G = this.G, day = this.state.day + 1; this.lane.clear(); this.errands.clear(); this.stageScene = null; this.clock.done = {}; this.clock.items = []; this.clock.debt = 0; this.clock.holds.clear(); this.clock.on = false; this.hands = {}; this.wayOwn = this.wayMine = null; this._sig = this._msig = '';
    this.state = this.fresh(day, rule); this.points = new Points(this.D, this.state.ledger); this.stage = 'off'; this.toasts.length = 0; this.steps = {}; this.cand = null; this.lastAct = this.offerT = this.t; this.duneT = -99; for (const id in G.stations || {}) try { G.stations[id].reset?.(G); } catch (e) { console.error('[island] reset ' + id, e); }
    if (G.player.carrying) { const o = G.player.carry(null); o?.removeFromParent?.(); } const s = G.world?.areas?.transport?.spots?.buggy, b = G.vehicles?.buggy; if (b?.driver) b.exit(); if (s && b?.place) b.place(s.x, s.z, s.yaw); G.save?.set('notes', ''); const H = G.ui?.hud; for (const k of ['carbon', 'budget']) if (H?.items?.[k]) { H.items[k].el.remove(); delete H.items[k]; delete H.values[k]; } G.ui.meters?.({ power: null }); this.startDay();
  }
  stop() { for (const f of this.offs) f?.(); this.errands.clear(); this.views?.dispose?.(); }
  makeViews() { return { question: q => q.done(null), debrief: (r, h) => h.done('close'), finder: () => null, beacon: () => {} }; }
  save() { if ((this.stage === 'day' || this.stage === 'debrief') && !this.stageScene && !this.clock.holds.has('opening')) this.G.saveGame?.('auto'); }

  // ---------------------------------------------------------------- the agenda
  plan() {
    const c = this.clock, D = this.D; c.items = []; for (const t of this.tasks) {
      c.add({ id: 'by:' + t.id, at: t.by, prio: t.core ? 5 : 4, ready: w => !this.busy(t) || w > 240, run: () => this.byTime(t) });
      if (this.main(t) && W.NUDGE[t.id]) c.add({ id: 'nudge:' + t.id, at: t.by - (t.id === 'weather-schedule' ? 8 : t.id === 'weather-cover' ? 6 : t.id === 'weather-read' ? 30 : t.id === 'transport-crossing' ? 30 : 25), run: () => this.nudge(t) });
      if (!this.main(t) && W.OFFERS[t.id]) c.add({ id: 'offer:' + t.id, at: W.OFFERS[t.id].from, run: () => { this.state.offered[t.id] = 'open'; } });
    }
    for (const e of W.ERRANDS) c.add({ id: 'errand:' + e.id, at: e.from, run: () => { if (!e.when || e.when(this.choices)) this.state.errands[e.id] = 'open'; } });
    c.add({ id: 'lunch', at: 781, run: () => this.radio('tevita', 'Lunch is up. I have kept you a plate.') });
    c.add({ id: 'order', at: 825, prio: -1, run: () => this.lockOrder() }); c.add({ id: 'squall', at: 860, prio: 9, run: () => this.G.weather.set?.('squall', 7) });
    c.add({ id: 'end', at: FULL, keep: true, ready: () => this.lane.idle && !this.stageScene, run: () => this.wrap() });
  }
  lockOrder() { const how = this.choices['weather-schedule'] || 'hold-the-plan'; const O = { 'swap-kitchen-forward': [['12A', 840], ['12B', 960]], 'hold-the-plan': [['12B', 840], ['12A', 960]], 'film-the-rain': [['12B', 876], ['12A', 975]], 'shorten-the-terrace': [['12B', 829], ['12A', 960]] }; this.state.order = [...O[how], ['12C', 1070]].map(([id, at]) => ({ id, at })); this.planScenes(); this.tabletPlan(); }
  planScenes() { for (const s of this.state.order) { const c = this.clock; c.add({ id: 'soon:' + s.id, at: s.at - 9, prio: 1, run: () => { if (!this.near('set', 26) && !this.pending(s.at).length) this.radio(W.SET.soon[0], fill(W.SET.soon[1], { id: s.id, place: W.SCENE_PLACES[s.id] })); this.refresh(); } }); c.add({ id: 'scene:' + s.id, at: s.at, keep: true, ready: () => this.lane.idle, run: () => this.callScene(s) }); } }

  // ---------------------------------------------------------------- how fast the day goes
  ripe(t) { return this.now >= (W.OPENS[t.id] || 0); }
  pending(before = 1e9) { return this.tasks.filter(t => this.main(t) && this.open(t) && t.by <= before).sort((a, b) => a.by - b.by); }
  pace(m) {
    if (this.tut) return .06; const P = this.pending().filter(t => this.ripe(t)), S = 98 * this.opt.slow; let r = 1e9; P.forEach((t, i) => { r = Math.min(r, (t.by - m) / (S * (i + 1))); });
    if (m >= 857 && m < 912) r = Math.min(r, .32); const away = this.t - (this.lastAct ?? 0) > 210; // nobody at the controls: the day moves on without them
    return Math.max(away ? .34 : .13, Math.min(P.length ? .5 : .7, r)) / (P.length ? 1 : this.opt.slow);
  }
  near(area, d = 14) { const p = this.G.player.position, a = this.G.world?.areas?.[area]; return !!(p && a) && Math.hypot(p.x - a.x, p.z - a.z) < d; }
  touch(area = this.zone()) { this.lastAct = this.t; if (!area) return; this.hands[area] = this.t; this.busyArea = area; }
  zone() { const z = this.G.player.zone; if (z && this.G.world?.areas?.[z]) return z; for (const id in this.G.world?.areas || {}) if (this.near(id, 17)) return id; return this.busyArea && this.G.player.carrying ? this.busyArea : null; }
  // Is the student in the middle of this task? Then the clock waits at its last moment.
  busy(t) {
    if (this.state.settled[t.id] || !this.has(t.area)) return false; const st = this.G.stations[t.area]; if (st.busy) { try { return !!st.busy(t.id) && this.t - (this.lastAct ?? 0) < 60; } catch { return false; } }
    const h = this.hands[t.area]; if (h == null) return false; if (this.G.player.carrying && this.busyArea === t.area && !this.errands.holding) return this.t - h < 200; return this.near(t.area, 18) && this.t - h < 45;
  }

  // ---------------------------------------------------------------- every frame
  tick(dt) {
    this.t += dt; if (this.stage !== 'day') return; if (!this.begun) { this.G.time.rate = 0; return; } const st = this.state; st.played += dt; if (this.tut) { const r = this.tut.next(dt); if (r.done) { this.tut = null; this.refresh(); this.opened(); } }
    const hold = this.lane.holds; if (hold) this.clock.hold('lane'); else this.clock.free('lane'); this.clock.tick(dt); this.lane.tick(dt, this.t); this.errands.tick(dt); this.flush(dt);
    const m = Math.floor(this.now); if (m !== this.minute) { this.minute = m; st.minutes = this.now; this.events(); this.offers(); }
    this.slowT = (this.slowT || 0) - dt; if (this.slowT <= 0) { this.slowT = .4; this.refresh(); { const z = this.D.areas.find(a => this.near(a.id, 16))?.id || null; if (z !== this.inArea) { this.inArea = z; this.inT = this.t; } } this.offers(); this.ask(); this.views?.beacon?.(this); } if (this.stageScene) this.sceneTick(dt);
  }
  quiet() { const G = this.G; return !G.paused && !G.ui?.panel && !G.shot?.active && !G.ui?.hud?.line && !G.ui?.hud?.lines?.length; }

  // ---------------------------------------------------------------- speech and notices
  // A crew member stands at their own station when that is built, and is placed by the game when it is not.
  person(who) { if (this.people[who]) return this.people[who]; for (const id in this.G.stations || {}) { const h = this.G.stations[id]?.station?.crew?.[who]?.h; if (h) return h; } return null; }
  gesture(h, clip) { try { h?.play?.(clip, { once: true }); } catch { /* the figure is still loading */ } }
  *say(who, text, { ms } = {}) {
    const far = who && !this.nearCrew(who), name = who ? this.D.crew[who] ? this.who(who) + (far ? ', on the radio' : '') : who : ''; if (far) this.G.audio?.play?.('radio', { gain: .5 }); else this.gesture(this.person(who), 'talk');
    const len = ms || Math.max(1800, Math.min(9000, 900 + text.length * 62)); this.G.ui.say?.({ who: name, text, ms: len }); yield len / 1000 + .25;
  }
  radio(who, text, o = {}) { this.lane.push({ id: 'say:' + text, hold: false, gap: 1.2, until: this.t + 40, ...o, run: () => this.say(who, text) }); }
  nearCrew(who) { const p = this.person(who)?.object?.position, q = this.G.player.position; if (p && q) return Math.hypot(p.x - q.x, p.z - q.z) < 16; const a = this.D.crew[who]?.area; return who !== 'rukhsana' && a ? this.near(a, a === 'transport' ? 34 : 18) : false; }
  toast(text, kind = 'info') { if (text && this.stage === 'day') this.toasts.push({ text, kind }); }
  flush(dt) { this.toastT -= dt; if (this.toasts.length && this.toastT <= 0 && !this.G.shot?.active) { const t = this.toasts.shift(); this.G.ui.toast?.(t.text, { kind: t.kind }); this.toastT = Math.min(4.5, 1.6 + t.text.length * .03); } }
  award(list, lead = '') { // one notice for everything earned by one act
    const got = list.map(e => this.points.add({ at: this.now, ...e })).filter(Boolean); if (got.length) { this.toast((lead ? lead + ' ' : '') + upper(got.map(e => `${e.why} (+${e.pts})`).join('. ')), 'points'); this.G.ui.meters?.({ points: this.points.total }); } return got;
  }

  // ---------------------------------------------------------------- choices
  action({ area, task: id, choice, values = {} } = {}) {
    const D = this.D, t = D.task(id), m = D.method(id, choice), st = this.state; if (!t || !m) { console.warn('[island] unknown choice', id, choice); return; } if (this.stage !== 'day') return; if (this.tut) { this.tut = null; }
    this.touch(t.area); const was = st.settled[id]; if (was && was.method === choice) { was.values = { ...was.values, ...values }; return; } if (st.locked[id]) { this.toast(`${t.title}: too late to change that today.`); this.apply(t, st.choices[id]); return; }
    const v = { ...was?.values, ...values }, basis = !!(v.measured || v.asked || was?.reason); st.settled[id] = { method: choice, at: Math.round(this.now), by: 'you', first: was?.first || choice, values: v, reason: was?.reason || '', changes: (was?.changes || 0) + (was ? 1 : 0) }; st.choices[id] = choice;
    const got = []; if (!was) got.push({ id: 'job:' + id, kind: 'job', task: id, pts: VALUE.job, why: t.title }); if (st.offered[id] === 'called') { got.push({ id: 'offer:' + id, kind: 'offered', group: 'job', task: id, pts: VALUE.offered, why: pointText('offered', { who: this.who(W.OFFERS[id].who) }) }); }
    if (v.measured) got.push({ id: 'measured:' + id, kind: 'measured', task: id, pts: VALUE.measured, why: measuredText(id) }); if (v.asked) got.push({ id: 'asked:' + id, kind: 'asked', task: id, pts: VALUE.asked, why: pointText('asked', { who: this.who(typeof v.asked === 'string' ? v.asked : this.crewOf(id)) }) });
    if (was) got.push({ id: 'change:' + id, kind: 'change', task: id, pts: VALUE.change, why: pointText('change') });
    st.offered[id] = 'done'; this.award(got); this.results(id, basis); this.page(id); this.clock.jump(Math.min(Math.max(0, m.effects.minutes - (was ? D.method(id, was.method).effects.minutes : 0)), Math.max(0, this.roomBefore(t) - 12)));
    if (id === 'weather-read') this.learn(choice); if (id === 'weather-schedule') this.tabletPlan(); if (id === 'power-source' || st.settled['power-source']) this.power(); this.settle(t.area); this.candidate({ kind: 'task', task: id, t: this.t }); this.meters(); this.refresh(); this.save();
  }
  // Minutes until the next thing that would run out, so finishing one job never takes the next one away.
  roomBefore(t) { const n = this.pending().find(x => x.id !== t.id && x.by > this.now); const s = this.state.order?.find(x => !this.state.scenes[x.id]); return Math.min(n ? n.by : 1e9, s ? s.at + 8 : 1e9, FULL) - this.now; }
  results(id, basis, silent) {
    const st = this.state, s = st.settled[id], D = this.D; const old = this.points.list.filter(e => e.task === id && (e.kind === 'result' || e.kind === 'usual')).length; this.points.drop(e => e.task === id && (e.kind === 'result' || e.kind === 'usual')); const usual = D.task(id).usual === s.method; s.waiting = false;
    if (usual) { if (basis) this.award([{ id: 'usual:' + id, kind: 'usual', group: 'result', task: id, pts: VALUE.usual, why: pointText('usual') }]); } else { const R = this.points.results(st.choices, id, s.method, this.now), d = change(D, st.choices, id, s.method); const worse = Object.keys(d).filter(k => k !== 'risk' && d[k] && !better(k, d[k])).sort((a, b) => this.size(b, d) - this.size(a, d)).slice(0, 1).map(k => resultText(k, d[k]));
      if (basis) { const got = R.map(e => this.points.add(e)).filter(Boolean); if (!silent && (got.length || worse.length)) this.toast(upper([...got.slice(0, 3).map(e => `${e.why} (+${e.pts})`), ...worse].join(', ')) + '.', got.length ? 'points' : 'info'); } else if (R.length) { s.waiting = true; if (!silent) this.toast(upper([...R.slice(0, 2).map(e => e.why), ...worse].join(', ')) + '.' + ((this.state.told = (this.state.told || 0) + 1) <= 2 ? ' ' + W.RESULT_WAIT : '')); } else if (!silent && worse.length) this.toast(upper(worse.join(', ')) + '.'); }
    if (old || basis) this.G.ui.meters?.({ points: this.points.total });
  }
  size(k, d) { const M = this.D.measures[k]; return Math.abs(d[k] / (M.good - M.poor)); }
  // A reason in the notebook makes the result count.
  reason(id, text) { const s = this.state.settled[id]; if (!s) return; const first = !s.reason; s.reason = String(text || '').slice(0, 600); if (!enough(s.reason)) return; if (first || !this.points.has('reason:' + id)) this.award([{ id: 'reason:' + id, kind: 'reason', task: id, pts: VALUE.reason, why: pointText('reason') }]); if (s.waiting) this.results(id, true); this.notes(); this.save(); }
  byTime(t) { const st = this.state; if (!st.settled[t.id]) { st.choices[t.id] = t.usual; st.settled[t.id] = { method: t.usual, at: t.by, by: 'crew', first: t.usual, values: {} }; st.offered[t.id] = 'gone'; this.G.events.emit('task:auto', { area: t.area, task: t.id, choice: t.usual }); if (this.main(t) && W.BY_CREW[t.id]) this.radio(...W.BY_CREW[t.id]); if (t.id === 'weather-read') this.learn(t.usual); if (st.settled['power-source']) this.power(); this.page(t.id); this.settle(t.area); this.meters(); } if (!st.locked[t.id]) { st.locked[t.id] = Math.round(this.now); this.G.events.emit('task:lock', { task: t.id }); } this.refresh(); }
  nudge(t) { if (!this.open(t) || this.busy(t) || this.near(t.area, 20) || (t.id === 'weather-schedule' && !this.state.settled['weather-read'])) return; this.radio(...W.NUDGE[t.id]); }
  settle(area) { const a = this.D.areas.find(x => x.id === area); if (a.tasks.filter(t => this.main(t)).every(t => this.state.settled[t.id])) this.state.doneAreas[area] = 1; if (this.state.doneAreas[area] && a.tasks.some(t => this.state.settled[t.id]?.by === 'you')) this.state.totals = true; }
  areaDone(area) { if (!area || this.stage !== 'day') return; this.state.totals = true; this.meters(); this.refresh(); }
  step(s) { if (s?.task) { this.touch(this.D.task(s.task)?.area); (this.steps ||= {})[s.task] = Math.max(this.steps?.[s.task] || 0, s.step ?? 0); this.refresh(); } }
  total(final) { return tally(this.D, this.choices, this.state.fired, final); }
  meters() { this.power(); if (!this.state.totals) return; const r = this.total(); this.G.ui.meters?.({ carbon: { value: r.totals.carbon, name: 'Carbon today' }, budget: { value: r.moneyLeft, name: 'Money left' } }); }
  // After the breaker trips there is no load until it is pushed back, and then the spare lamps and the kettle stay off.
  power() { if (!this.state.settled['power-source']) return; const p = this.D.resolve(this.choices).power, b = this.state.fired.find(f => f.id === 'breaker-trips'), load = !b?.shown ? p.load : b.mended ? Math.min(p.load, Math.floor(p.capacity * .8)) : 0; this.G.ui.meters?.({ power: { load, capacity: p.capacity, off: !!b?.shown && !b.mended } }); }

  // What the student knows about the weather. The tablet shows only that.
  learn(how) { this.state.knows = how; this.forecast(); }
  forecast() { const k = this.state.knows, F = { 'check-a-phone': { forecast: [{ minutes: 360, state: 'clear' }, { minutes: 660, state: 'overcast' }, { minutes: 960, state: 'rain', note: 'Regional forecast, forty miles away' }], note: 'From a phone. It covers the whole coast.' }, 'ask-the-harbour': { forecast: [{ minutes: 360, state: 'clear' }, { minutes: 660, state: 'overcast' }, { minutes: 845, state: 'squall', note: 'Early this afternoon, says Baptiste' }, { minutes: 960, state: 'clear' }], note: 'From the harbour. He gave no exact time.' } }; const local = { forecast: [{ minutes: 360, state: 'clear' }, { minutes: 660, state: 'overcast' }, { minutes: 840, state: 'windy' }, { minutes: 860, state: 'squall', note: k === 'forecast-tool' ? '14:20, eighty per cent' : 'About 14:20, from your log' }, { minutes: 910, state: 'overcast' }, { minutes: 965, state: 'clear' }], note: 'Wind figures are illustrative.' }; this.G.ui.tablet?.set?.('forecast', !k ? { forecast: [] } : F[k] || local); }

  // ---------------------------------------------------------------- offers and errands
  opened() { const t = W.TUTORIAL.mapTip; this.toast(fill(t[this.device()] || t.keyboard, { map: this.key('map'), tablet: this.key('tablet') })); }
  device() { return this.G.input?.device === 'touch' ? 'touch' : this.G.input?.device === 'gamepad' ? 'gamepad' : 'keyboard'; }
  key(a) { return this.G.ui?.keyName?.(a) || { map: 'M', tablet: 'Tab' }[a] || a; }
  offers() { // one call at a time, when the student is near or has nothing else running out
    const st = this.state; if (this.tut || this.stageScene || !this.lane.idle || this.clock.holds.size || !st.choices['transport-crossing'] || this.t - (this.offerT || -99) < 70 || this.G.player.carrying || this.G.shot?.active) return; const spare = !this.pending(this.now + 45).length;
    if (Object.keys(st.offered).some(id => st.offered[id] === 'called') || this.errands.count > 1) return;
    for (const id in st.offered) { const t = this.D.task(id), o = W.OFFERS[id]; if (st.offered[id] !== 'open' || !this.open(t) || t.by - this.now < 14) continue; if (this.near(t.area, 24) || spare) { st.offered[id] = 'called'; this.offerT = this.t; this.gesture(this.person(o.who), 'wave'); this.radio(o.who, o.text); this.refresh(); return; } }
    for (const e of W.ERRANDS) if (st.errands[e.id] === 'open' && this.now < e.to - 10 && spare) { st.errands[e.id] = 'called'; this.offerT = this.t; this.radio(e.who, e.text); this.errands.start({ ...e, kind: 'errand', end: e.to }); return; }
  }
  dunes() { const st = this.state; if (this.stage !== 'day' || this.t - (this.duneT ?? -99) < 45 || this.errands.at('dunes')) return; this.duneT = this.t; const L = W.DUNES; this.radio(L.who, this.G.player.driving ? L.drive : st.dunes ? L.again : L.first, { prio: 3 }); st.dunes++; }

  // ---------------------------------------------------------------- events
  events() { for (const l of due(this.D, this.choices, this.state.fired, this.now)) { if (l.id === 'missed-the-sun' && !this.state.scenes['12C']?.late) continue; const e = { id: l.id, at: Math.round(Math.max(l.at, Math.min(this.now, FULL))), mended: false }; this.state.fired.push(e); for (const id of l.from) if (this.state.settled[id] && !this.state.locked[id]) { this.state.locked[id] = Math.round(this.now); this.G.events.emit('task:lock', { task: id }); } this.lane.push({ id: 'event:' + l.id, prio: 5 - this.state.fired.length * .01, gap: 1, run: () => this.happen(l, e) }); } }
  cause(l) { return l.from.map(id => { const s = this.state.settled[id], m = s && this.D.method(id, s.method); return m && { task: id, method: m.name, at: s.at, by: s.by }; }).filter(Boolean); }
  causeText(l) { return fill(W.CAUSE, { list: this.cause(l).map(c => fill(c.by === 'you' ? W.CAUSE_YOU : W.CAUSE_CREW, { method: c.method, time: hhmm(c.at) })).join('; ') }) + '.'; }
  *happen(l, e) {
    const G = this.G; this.clock.debt = 0; e.shown = Math.round(this.now); G.events.emit('game:event', { id: l.id, link: l }); this.power(); const wet = l.id === 'terrace-rained-off'; if (wet) G.weather.set?.('squall', 0); if (/breaker|rained-off/.test(l.id) && !this.near('set', 34) && !G.settings?.reducedMotion && !G.player.driving && !G.player.carrying) { const a = G.world?.areas?.set, f = this.views?.shotFrom?.('set'); if (a && f) { if (wet) this.huddle = this.views.huddle?.(); this.views.cinema?.(true); G.shot.cinematic(f, { skippable: true }); yield .3; } }
    yield* this.say('', l.see); yield until(() => !G.shot?.active, 6); this.views?.cinema?.(false); this.huddle?.(); this.huddle = null; yield* this.say(l.who, l.say); this.toast(this.causeText(l), l.to); this.meters(); this.pageEvent(l, e); const r = W.REPLIES[l.id]; if (r) { if (r.ask) yield* this.say(...r.ask); this.errands.start({ ...r, id: l.id, kind: 'reply', who: l.who, end: Math.min(this.now + 95, 1136) }); }
    this.candidate({ kind: r ? 'trouble' : 'success', link: l.id, t: this.t }); this.refresh(); this.save();
  }
  // People the game looks after: the director, the ecologist, and a crew member wherever a station is not there to bring its own.
  crowd() {
    const G = this.G; if (!G.people?.spawn || this.people.oisin) return; const me = typeof G.who?.avatar === 'string' ? G.who.avatar : G.who?.avatar?.name, put = (id, fig, x, z, yaw) => { try { this.people[id] = G.people.spawn(fig, { x, z, yaw, solid: id !== 'oisin' }); } catch (e) { console.warn('[island] ' + id, e); } };
    const v = this.spot('set', 'crew'), d = this.spot('dunes', 'edge'), look = (x, z, p) => Math.atan2(p.x - x, p.z - z); const own = this.person('oisin'); this.home = own ? { x: own.object.position.x, z: own.object.position.z, yaw: own.object.rotation.y } : { x: v.x + 1.6, z: v.z + 1.2, yaw: look(v.x, v.z, this.spot('set', 'terrace')) + .5 }; if (own) this.people.oisin = own; else put('oisin', 'director', this.home.x, this.home.z, this.home.yaw); if (!this.person('anahera')) put('anahera', me === 'heather' ? 'bracken' : 'heather', d.x - 1.2, d.z - 2, 1.2);
    const F = { transport: 'skipper', lighting: 'gaffer', camera: 'camera', catering: 'cook', data: 'data' }; for (const a of this.D.areas) if (!this.has(a.id) && F[a.id]) { const p = this.spot(a.id, 'crew'); put(a.crew, F[a.id], p.x, p.z, G.world.areas[a.id].spots?.crew?.yaw ?? 0); }
  }
  // Something was put right.
  fixed(j) {
    if (j.kind === 'reply') { const e = this.state.fired.find(f => f.id === j.id); if (e) { e.mended = true; e.mendedAt = Math.round(this.now); } this.award([{ id: 'fix:' + j.id, kind: 'fix', pts: VALUE.fix, why: pointText('fix', { what: j.what }) }]); const p = this.state.pages.find(x => x.id === 'event:' + j.id); if (p) p.mended = j.what; } else { this.state.errands[j.id] = 'done'; this.award([{ id: 'errand:' + j.id, kind: 'errand', group: 'fix', pts: VALUE.errand, why: j.what }]); }
    if (j.done) this.radio(j.done[0], j.done[1], { gap: .3 }); this.meters(); this.notes(); this.refresh(); this.save();
  }

  // ---------------------------------------------------------------- filming
  callScene(s) {
    if (this.stageScene) return; const miss = s.id === '12C' && !s.held && sunMissed(this.D, this.choices, this.state.fired); if (miss) { s.held = true; s.at = 1096; this.clock.items.find(i => i.id === 'scene:12C').at = 1096; this.clock.items.sort((a, b) => a.at - b.at || b.prio - a.prio); this.radio(...W.SET.waitSun); return; }
    this.clock.debt = 0; this.stageScene = { ...s, t: 0, late: false, off: null }; this.clock.hold('scene'); const p = this.spot('set', 'camera'); this.stageScene.off = this.G.interact?.add?.({ id: 'game-take', at: p, radius: 4, priority: 4, label: W.SET.use, enabled: () => !this.G.player.driving && !!this.stageScene && !this.stageScene.on, use: () => this.roll(true) });
    if (!this.near('set', 22)) this.radio(W.SET.call[0], fill(W.SET.call[1], { id: s.id }), { prio: 6 }); this.refresh();
  }
  sceneTick(dt) { const s = this.stageScene; if (s.on) return; if (this.lane.holds || Object.values(this.D.areas).some(a => a.tasks.some(t => this.busy(t)))) return; s.t += dt; if (this.near('set', 16) ? s.t > 45 : s.t > 85 * this.opt.slow) this.roll(this.near('set', 16)); }
  roll(there) { const s = this.stageScene; if (!s || s.on) return; s.on = true; s.off?.(); this.lane.push({ id: 'take:' + s.id, prio: 8, gap: .2, run: () => this.film(s, there) }); }
  *film(s, there) {
    this.state.scenes[s.id] = { at: Math.round(this.now), there, late: !!s.held }; if (there) yield* take(this, s); else yield* this.say(W.SET.without[0], fill(W.SET.without[1], { id: s.id })); if (there) this.award([{ id: 'set:' + s.id, kind: 'set', pts: VALUE.set, why: pointText('set', { scene: s.id }) }]);
    this.clock.finish('scene:' + s.id); this.stageScene = null; this.clock.free('scene'); if (s.at >= 915) this.clock.jump(s.id === '12C' ? 14 : 30); this.pageScene(s.id); this.tabletPlan(); this.refresh(); this.save();
  }
  // The next scene can be called early when nothing is left to do before it.
  nextAt() { const st = this.state, s = st.order?.find(x => !st.scenes[x.id]); let at = s ? s.at : st.order ? FULL : 826; for (const t of this.tasks) if (this.main(t) && this.open(t) && W.OPENS[t.id] > this.now) at = Math.min(at, W.OPENS[t.id]); return at; }
  bell() { if (this.tut || this.stageScene || this.errands.count || this.now > 826 && this.now < 914 && (!this.state.order || Object.keys(this.state.scenes).length)) return null; const at = this.nextAt(); return at - this.now < 14 || this.pending(at).some(t => this.ripe(t)) ? null : at; }
  spot(area, name) { const w = this.G.world || {}, a = w.areas?.[area]; let s = a?.spots?.[name] || a; if (area === 'dunes' && w.dunes) s = { x: w.dunes.x - w.dunes.r - 1.5, z: w.dunes.z }; if (area === 'camp' && w.camp) s = { x: w.camp.x + 3.4, z: w.camp.z - 4.2 }; s ||= { x: 0, z: 0 }; const y = (s.y ?? w.heightAt?.(s.x, s.z) ?? 0) + 1; return this.G.THREE ? new this.G.THREE.Vector3(s.x, y, s.z) : { x: s.x, y, z: s.z, isVector3: true }; }

  // ---------------------------------------------------------------- objective, markers, tablet
  block() { return W.BLOCKS.find(b => b.tasks.some(id => { const t = this.D.task(id); return this.main(t) && this.open(t) && this.ripe(t); })); }
  focus(t) { let f = null; try { f = this.G.stations?.[t.area]?.focus?.(t.id); } catch { /* fall back to the pad */ } const a = this.G.world?.areas?.[t.area] || { x: 0, z: 0 }; return { x: f?.x ?? a.x, z: f?.z ?? a.z, label: f?.label }; }
  refresh() {
    if (this.stage !== 'day' || this.clock.holds.has('opening')) return; const o = this.tut?.view || this.objective(), sig = JSON.stringify(o); if (sig !== this._sig) { this._sig = sig; this.G.ui.objective?.(o); } const M = this.markers(), ms = JSON.stringify(M); if (ms !== this._msig) { this._msig = ms; this.G.ui.map?.markers?.(M); } this.way(M); this.setBell();
  }
  objective() {
    const s = this.stageScene, st = this.state; if (s) return { title: fill(W.SET.objective, { id: s.id, place: W.SCENE_PLACES[s.id] }), steps: [{ text: W.SET.go, done: this.near('set', 17) }, { text: W.SET.stand, done: !!s.on }] }; const r = this.errands.view(); if (r) return r;
    const here = this.D.areas.find(a => a.id === this.inArea && this.t - this.inT > 1.4), T = here?.tasks.filter(t => this.open(t) && this.ripe(t) && (this.main(t) || st.offered[t.id] === 'called')).sort((a, b) => a.by - b.by)[0]; if (T) { const k = this.steps?.[T.id] || 0; return { title: T.title, steps: T.steps.map((text, i) => ({ text, done: i < k })) }; }
    const b = this.block(), call = Object.keys(st.offered).find(id => st.offered[id] === 'called' && this.open(this.D.task(id))); const line = t => `${t.title} (${W.PLACES[t.area]})`, extra = call ? [{ text: 'If you have time: ' + lower(this.D.task(call).title) + ` (${W.PLACES[this.D.task(call).area]})`, done: false }] : [];
    if (b) { const L = b.tasks.map(id => this.D.task(id)).filter(t => this.main(t) && this.has(t.area)), open = L.filter(t => !st.settled[t.id] && this.ripe(t)), shut = L.filter(t => st.settled[t.id]); return { title: b.title, steps: [...(L.length > 4 ? shut.slice(-1) : L.filter(t => st.settled[t.id])).map(t => ({ text: line(t), done: true })), ...open.slice(0, 4).map(t => ({ text: line(t), done: false })), ...extra] }; }
    const at = this.nextAt(), n = st.order?.find(x => !st.scenes[x.id]); return { title: at === FULL ? 'The last boat is at 19:00' : n && n.at === at ? `Scene ${n.id} at ${hhmm(at)}` : `Clear until ${hhmm(at)}`, steps: [...extra, { text: W.SET.spare, done: false }] };
  }
  markers() {
    const st = this.state, M = []; if (this.tut) return this.tut.marks || []; if (this.stageScene) { const p = this.spot('set', 'camera'); M.push({ id: 'scene', icon: 'camera', x: p.x, z: p.z, label: 'Scene ' + this.stageScene.id, done: false, first: 1 }); } M.push(...this.errands.markers());
    for (const a of this.D.areas) { const T = a.tasks.filter(t => this.main(t) || st.offered[t.id] === 'called'), open = T.filter(t => this.open(t) && this.ripe(t)).sort((x, y) => x.by - y.by); const w = this.G.world?.areas?.[a.id]; if (!w) continue; if (open.length) { const f = this.focus(open[0]); M.push({ id: a.id, x: round(f.x), z: round(f.z), label: a.name, done: false, by: open[0].by, side: !this.main(open[0]) }); } else M.push({ id: a.id, x: w.x, z: w.z, label: a.name, done: !T.some(t => this.open(t)), later: T.some(t => this.open(t)) || undefined }); }
    if (this.bellOff && !M.some(m => !m.done && !m.later)) { const p = this.views?.bellAt?.() || this.spot('set', 'workbench'); M.push({ id: 'bell', icon: 'run', x: round(p.x), z: round(p.z), label: 'Megaphone', done: false, side: true }); }
    return M;
  }
  way(M) { // point at the next useful place unless the student has marked their own
    const hud = this.G.ui?.hud, open = M.filter(m => !m.done && !m.later); if (this.wayOwn && open.some(m => m.id === this.wayOwn)) return; const p = this.G.player.position; const best = open.filter(m => m.first)[0] || open.filter(m => !m.side).sort((a, b) => (a.by ?? 0) - (b.by ?? 0) || dist(a, p) - dist(b, p))[0] || open[0]; this.goal = best || null; const id = best && dist(best, p) > 13 ? best.id : null; if (id === this.wayMine && (!hud || hud.way === id || !id)) return; this.wayMine = id; this.wayOwn = null; this.G.ui.map?.waypoint?.(id); this.target = best && id ? best : null;
  }
  setBell() { const at = this.bell(); if (!!at === !!this.bellOff) return; if (at) { const p = this.views?.bellAt?.() || this.spot('set', 'workbench'); this.bellOff = this.G.interact?.add?.({ id: 'game-bell', at: p, radius: 2.6, label: () => { const a = this.bell(); return a === FULL ? W.SET.boat : fill(W.SET.bell, { time: hhmm(a || 0) }); }, enabled: () => !!this.bell() && !this.G.player.carrying, use: () => { const a = this.bell(); if (a) { this.G.audio?.play?.('beep'); this.clock.jump(a - this.now - 1); } } }) || (() => {}); } else { this.bellOff?.(); this.bellOff = null; } }
  tabletPlan() { const D = this.D, st = this.state, S = []; S.push({ time: 360, text: 'Unit call' }, { time: 780, text: 'Lunch' }); if (st.order) for (const s of st.order) S.push({ time: s.at, text: `Scene ${s.id}, ${W.SCENE_PLACES[s.id]}`, done: !!st.scenes[s.id] }); else S.push({ time: 840, text: 'Scene 12B, the terrace' }, { time: 960, text: 'Scene 12A, the kitchen' }, { time: 1070, text: 'Scene 12C, last light' }); S.push({ time: 1140, text: 'Last boat' }); this.G.ui.tablet?.set?.('plan', { schedule: S.sort((a, b) => a.time - b.time) }); }

  // ---------------------------------------------------------------- notebook and questions
  page(id) { const st = this.state, i = st.pages.findIndex(p => p.id === 'task:' + id), p = { id: 'task:' + id, kind: 'task', task: id, at: st.settled[id].at }; if (i >= 0) st.pages[i] = p; else st.pages.push(p); this.notes(); }
  pageEvent(l, e) { this.state.pages.push({ id: 'event:' + l.id, kind: 'event', link: l.id, at: e.shown, cause: this.cause(l) }); this.notes(); }
  pageScene(id) { this.state.pages.push({ id: 'scene:' + id, kind: 'scene', scene: id, at: this.state.scenes[id].at, said: this.state.scenes[id].said || '' }); this.notes(); }
  notes() { this.tabletPlan(); this.G.ui.tablet?.set?.('notes', { items: (this.views?.pages?.(this) || this.state.pages.map(p => ({ time: p.at, who: '', text: this.pageText(p) }))).slice() }); }
  pageText(p) { const D = this.D; if (p.kind === 'task') { const s = this.state.settled[p.task], m = D.method(p.task, s.method); return `${D.task(p.task).title}: ${m.name}. ${m.note}`; } if (p.kind === 'event') { const l = D.links.find(x => x.id === p.link); return `${l.see} ${l.note} ${this.causeText(l)}`; } return `Scene ${p.scene}. ${p.said || ''}`; }
  candidate(c) { if (!this.opt.questions) return; if (this.cand && this.cand.kind !== 'task' && c.kind === 'task') return; this.cand = c; }
  ask() {
    const c = this.cand, st = this.state; if (!c || this.tut || this.stageScene || !this.lane.idle || this.G.player.carrying || this.G.player.driving || this.errands.count || this.clock.debt) return; if (this.t - c.t > 170) { this.cand = null; return; } if (this.t - c.t < 9 || this.t - st.lastQ < QGAP || st.played < 240 || !this.quiet() || this.toasts.length) return;
    const R = this.D.reflection, n = st.qAsked.length; let q, who, line, why = false; if (c.kind === 'task') { const t = this.D.task(c.task), m = this.D.method(c.task, this.choices[c.task]); who = this.crewOf(c.task); line = m.after; why = !!st.settled[c.task]?.waiting; q = why ? W.WHY : t.ask; } else { const l = this.D.links.find(x => x.id === c.link), A = c.kind === 'trouble' ? R.afterTrouble : R.afterSuccess; q = A[n % A.length]; who = l.who; line = l.say; }
    this.cand = null; st.lastQ = this.t; st.qAsked.push({ at: Math.round(this.now), q, t: Math.round(st.played) }); const item = st.qAsked[st.qAsked.length - 1];
    this.lane.push({ id: 'question', gap: 0, until: this.t + 20, run: () => this.question({ q, who, line, about: c, item, why }) });
  }
  *question({ q, who, line, about, item, why }) { let open = true; this.views.question({ q, who: this.who(who), line, title: W.QUESTION.title, done: a => { open = false; if (!a) return; item.a = a.said ? '' : String(a.text || '').slice(0, 600); item.said = !!a.said; if (a.said) this.award([{ id: 'spoken:' + item.t, kind: 'spoken', group: 'reason', pts: VALUE.spoken, why: pointText('spoken') }]); else if (why) this.reason(about.task, item.a); else if (enough(item.a)) this.award([{ id: 'answer:' + item.t, kind: 'answer', group: 'reason', pts: VALUE.answer, why: pointText('answer') }]); this.notes(); } }); yield until(() => !open, 1e9); this.save(); }

  // ---------------------------------------------------------------- the end of the day
  wrap() {
    if (this.stage === 'debrief') return; for (const t of this.tasks) if (!this.state.settled[t.id] || !this.state.locked[t.id]) this.byTime(t); this.events(); if (!this.lane.idle) return; this.clock.finish('end'); this.stage = 'debrief'; this.clock.on = false; this.G.time.running = false; this.G.time.rate = 0; this.errands.clear(); this.bellOff?.(); this.bellOff = null; this.G.player.setControl?.(false);
    const st = this.state; st.end = this.total(true); st.credits = credits(this); if (st.rule) st.rule.kept = checkRule(this, st.end); if (st.rule?.kept) this.award([{ id: 'rule', kind: 'rule', pts: VALUE.rule, why: pointText('rule') }]); this.toasts.length = 0; if (!st.kept) { this.records(); st.kept = 1; } this.G.ui.meters?.({ points: this.points.total }); this.save(); this.G.events.emit('day:debrief', {});
    this.views.debrief(this.report(), { answer: (i, text, extra) => this.answer(i, text, extra), kept: v => this.ownRule(v), file: () => notebookFile(this), report: () => this.report(), done: (v, rule) => { this.G.save?.remove?.('slot:auto'); if (v === 'again') this.another(rule || null); else { this.stage = 'over'; this.G.ui.leave?.(); } } });
  }
  answer(i, text) { const st = this.state, last = i === this.D.reflection.debrief.length - 1; st.answers[i] = String(text || '').slice(0, 1200); if (enough(st.answers[i])) this.award([{ id: 'debrief:' + i, kind: 'answer', group: 'reason', pts: last ? VALUE.commit : VALUE.answer, why: last ? pointText('commit') : pointText('answer') }]); this.save(); return this.points.total; }
  ownRule(v) { const r = this.state.rule; if (!r || r.id !== 'own') return; r.kept = v; if (v) this.award([{ id: 'rule', kind: 'rule', pts: VALUE.rule, why: pointText('rule') }]); else this.points.drop(e => e.id === 'rule'); }
  records() { const S = this.G.save, R = S?.get('records', {}) || {}, t = this.state.end.totals, M = this.D.measures; this.state.best = {}; for (const k in M) { const b = R[k], v = t[k], win = !b || (M[k].better === 'higher' ? v > b.value : v < b.value); if (b) this.state.best[k] = { value: b.value, day: b.day, now: win }; if (win) R[k] = { value: v, day: (S?.get('days', 0) || 0) + 1 }; } S?.set('records', R); S?.set('days', (S?.get('days', 0) || 0) + 1); }
  report() { return makeReport(this); }
}
const round = n => Math.round(n * 10) / 10, dist = (a, p) => Math.hypot(a.x - p.x, a.z - p.z), lower = s => s.charAt(0).toLowerCase() + s.slice(1);
export const enough = s => (String(s || '').trim().match(/\p{L}{2,}/gu) || []).length >= 3;
export { hhmm, fill };
