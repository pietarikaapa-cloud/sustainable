// Short jobs with a place to go and one or two things to do: answers to events, and small favours for the crew.
export class Errands {
  constructor(g) { this.g = g; this.list = []; this.holding = null; }
  get count() { return this.list.length; }
  at(area) { return this.list.some(j => j.steps[j.i]?.at[0] === area); }
  start(o) { if (this.list.some(j => j.id === o.id)) return; const j = { ...o, i: o.i || 0 }; if (j.kind === 'reply' && !this.holding) this.list.unshift(j); else this.list.push(j); this.arm(j); this.persist(); this.g.refresh(); }
  arm(j) {
    const g = this.g, G = g.G, s = j.steps[j.i]; j.off?.(); j.off = null; if (!s || s.buggy) return; const at = g.spot(...s.at);
    j.off = G.interact?.add?.({ id: 'game-' + j.id, at, radius: 3, priority: 3, hold: s.hold || 0, label: s.label, enabled: () => !G.player.driving && (s.take ? !G.player.carrying : s.drop ? this.holding === j : !G.player.carrying), use: () => this.act(j) });
  }
  act(j) {
    const g = this.g, G = g.G, s = j.steps[j.i]; if (s.sound) G.audio?.play?.(s.sound, { at: g.spot(...s.at) });
    if (s.take) { this.holding = j; this.next(j); const put = o => { if (this.holding !== j) { o?.removeFromParent?.(); return; } j.object = o; G.player.carry(o, { label: s.carried, weight: s.weight }); }; const p = G.props?.load?.(s.take); if (p?.then) p.then(put).catch(() => put(null)); else put(p || {}); return; }
    if (s.drop) this.letGo(j); else g.gesture(G.player, 'use'); this.next(j);
  }
  next(j) { j.i++; if (j.i >= j.steps.length) { this.end(j); this.g.fixed(j); } else { this.arm(j); this.persist(); this.g.refresh(); } }
  letGo(j) { if (this.holding !== j) return; this.holding = null; const G = this.g.G; if (j.object) { if (G.player.carrying?.object === j.object) G.player.carry(null); j.object.removeFromParent?.(); j.object = null; } }
  end(j) { j.off?.(); j.off = null; j.pick?.(); j.pick = null; this.letGo(j); this.list = this.list.filter(x => x !== j); this.persist(); }
  tick() {
    const g = this.g, G = g.G; for (const j of [...this.list]) {
      const s = j.steps[j.i]; if (g.now > j.end && !(this.holding === j)) { this.end(j); g.refresh(); continue; }
      if (s?.buggy) { const b = G.vehicles?.buggy?.object?.position, p = g.spot(...s.at); if (b && Math.hypot(b.x - p.x, b.z - p.z) < s.buggy) this.next(j); }
      // Put down on the way: let the student pick it up again.
      if (this.holding === j && j.object && G.player.carrying?.object !== j.object) { if (!j.pick) j.pick = G.interact?.add?.({ id: 'game-pick-' + j.id, at: j.object, radius: 1.9, label: 'Take ' + j.steps[j.i - 1].carried, enabled: () => !G.player.carrying && !G.player.driving, use: () => { const t = j.steps[j.i - 1]; G.player.carry(j.object, { label: t.carried, weight: t.weight }); } }); } else if (j.pick) { j.pick(); j.pick = null; }
    }
  }
  view() { const j = this.list[0]; if (!j) return null; return { title: j.title, steps: j.steps.map((s, i) => ({ text: s.text, done: i < j.i })).concat(this.list.slice(1, 3).map(k => ({ text: k.steps[k.i].text, done: false }))) }; }
  markers() { return this.list.map((j, n) => { const s = j.steps[j.i], p = this.g.spot(...s.at); return { id: 'job-' + j.id, icon: j.kind === 'reply' ? 'warn' : 'info', x: Math.round(p.x * 10) / 10, z: Math.round(p.z * 10) / 10, label: j.title, done: false, first: n === 0 && j.kind === 'reply' ? 1 : 0, by: 0, side: j.kind !== 'reply' }; }); }
  persist() { this.g.state.jobs = this.list.map(j => ({ id: j.id, kind: j.kind, i: j.steps[j.i]?.drop ? 0 : j.i, end: j.end })); }
  restore() { this.clear(); const W = this.g.words; for (const s of [...(this.g.state.jobs || [])].reverse()) { const o = s.kind === 'reply' ? { ...W.REPLIES[s.id], id: s.id, kind: 'reply' } : { ...W.ERRANDS.find(e => e.id === s.id), kind: 'errand' }; if (o.steps) this.start({ ...o, i: s.i, end: s.end }); } }
  clear() { for (const j of [...this.list]) { j.off?.(); j.pick?.(); this.letGo(j); } this.list = []; this.holding = null; }
}
