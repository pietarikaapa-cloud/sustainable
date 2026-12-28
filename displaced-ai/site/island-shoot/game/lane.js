// One thing at a time: speech, events, filming and the opening are generator functions that wait their turn here.
// A step may yield a number (seconds) or {until: fn, max: seconds}. Runs on the game loop, so a paused game waits.
export const until = (fn, max = 1e9) => ({ until: fn, max });
export class Lane {
  constructor(free) { this.free = free; this.q = []; this.cur = null; this.quiet = 0; this.n = 0; }
  // o: {id, run: generator function, prio, hold (stops the day clock), gap (seconds of quiet wanted first), when, until (loop time after which it is dropped)}
  push(o) { if (o.id && (this.cur?.id === o.id || this.q.some(j => j.id === o.id))) return false; this.q.push({ prio: 0, hold: true, gap: .6, n: this.n++, ...o }); return true; }
  remove(id) { this.q = this.q.filter(j => j.id !== id); }
  clear() { this.q.length = 0; this.cur = null; }
  get holds() { return !!this.cur?.hold || this.q.some(j => j.hold); }
  get idle() { return !this.cur && !this.q.length; }
  tick(dt, t) {
    if (!this.cur) {
      this.q = this.q.filter(j => !(j.until && t > j.until)); if (!this.q.length) return void (this.quiet += dt); if (!this.free()) return void (this.quiet = 0); this.quiet += dt;
      const j = this.q.filter(j => this.quiet >= j.gap && (!j.when || j.when())).sort((a, b) => b.prio - a.prio || a.n - b.n)[0]; if (!j) return; this.q.splice(this.q.indexOf(j), 1); this.cur = j; j.it = j.run(); j.w = null;
    }
    const j = this.cur; for (let n = 0; n < 50; n++) {
      if (j.w) { j.t += dt; if (j.w.until ? !(j.w.until() || j.t >= j.w.max) : j.t < j.w.s) return; dt = 0; }
      let r; try { r = j.it.next(); } catch (e) { console.error('[island] ' + (j.id || 'step'), e); r = { done: true }; }
      if (this.cur !== j) return; if (r.done) { this.cur = null; this.quiet = 0; j.after?.(); return; } j.w = typeof r.value === 'number' ? { s: r.value } : r.value; j.t = 0;
    }
  }
}
