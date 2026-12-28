// The day clock. It drives G.time.rate: a walking pace that suits the work left, quick jumps when a job is finished,
// and complete stops while something is being said, filmed or finished. The agenda holds everything with a fixed time.
export class DayClock {
  constructor(G, pace) { this.G = G; this.pace = pace; this.holds = new Set(); this.debt = 0; this.items = []; this.done = {}; this.waited = 0; this.on = false; }
  hold(k) { this.holds.add(k); } free(k) { this.holds.delete(k); }
  jump(m) { if (m > 0) this.debt += m; }
  add(o) { this.items = this.items.filter(i => i.id !== o.id); this.items.push({ prio: 0, ...o }); this.items.sort((a, b) => a.at - b.at || b.prio - a.prio); }
  finish(id) { this.done[id] = 1; }
  next() { return this.items.find(i => !this.done[i.id]); }
  tick(dt) {
    const T = this.G.time; if (!this.on) { T.rate = 0; return; } T.running = true;
    if (this.holds.size) { T.rate = 0; return; }
    for (let n = 0; n < 60; n++) {
      const i = this.next(); if (!i || T.minutes < i.at - 1e-6) break;
      if (i.ready && !i.ready(this.waited)) { this.waited += dt; T.minutes = i.at - .01; T.rate = 0; return; } this.waited = 0;
      if (!i.keep) this.done[i.id] = 1; i.run(i); if (this.holds.size) { T.minutes = Math.min(T.minutes, i.at + .01); T.rate = 0; return; }
      if (i.keep && !this.done[i.id]) break;
    }
    if (this.debt > 0) { const r = Math.max(8, Math.min(24, this.debt / 1.6)); T.rate = Math.min(r, this.debt / Math.max(dt, .001), .9 / Math.max(dt, .001)); this.debt = Math.max(0, this.debt - T.rate * dt); if (this.debt < .02) this.debt = 0; } else T.rate = this.pace(T.minutes);
  }
}
