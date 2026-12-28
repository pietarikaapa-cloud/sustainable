// Points. Every entry says what it was for, and the total is always the sum of the entries.
import { MEASURED, POINTS, RESULT, KINDS } from './words.js';
import { change, better } from './tally.js';
export const VALUE = { job: 20, measured: 20, asked: 20, change: 15, fix: 20, errand: 15, offered: 10, reason: 15, answer: 15, spoken: 5, commit: 25, set: 15, usual: 8, rule: 40 };
const CAP = { change: 4, fix: 5 }; // how many in a day still count, so nobody breaks things in order to mend them
const EACH = 8, WEIGHT = 34;        // most points one measure can give for one choice, and how steeply it climbs

export class Points {
  constructor(D, list = []) { this.D = D; this.list = list; }
  get total() { return this.list.reduce((s, e) => s + e.pts, 0); }
  has(id) { return this.list.some(e => e.id === id); }
  count(kind) { return this.list.filter(e => e.kind === kind).length; }
  add(e) { if (!e.pts || this.has(e.id) || (CAP[e.kind] && this.count(e.kind) >= CAP[e.kind])) return null; this.list.push(e); return e; }
  drop(f) { for (let i = this.list.length - 1; i >= 0; i--) if (f(this.list[i])) this.list.splice(i, 1); }

  // What one choice changed, measure by measure. Only the gains earn points and each measure stays separate.
  results(choices, taskId, methodId, at) {
    const M = this.D.measures, d = change(this.D, choices, taskId, methodId), out = [];
    for (const k in d) { if (!d[k] || !better(k, d[k])) continue; const pts = Math.min(EACH, Math.round(Math.abs(d[k]) / Math.abs(M[k].good - M[k].poor) * WEIGHT)); if (pts < 1) continue; out.push({ id: `result:${taskId}:${k}`, kind: 'result', task: taskId, measure: k, at, pts, why: resultText(k, d[k]) }); }
    return out.sort((a, b) => b.pts - a.pts);
  }
  byKind() { const o = []; for (const k in KINDS) { const items = this.list.filter(e => (e.group || e.kind) === k); if (items.length) o.push({ id: k, label: KINDS[k], total: items.reduce((s, e) => s + e.pts, 0), items }); } return o; }
}
export function resultText(k, d) { const n = Math.abs(Math.round(d)).toLocaleString('en-GB'); return RESULT[k][better(k, d) ? 0 : 1].replace('{n}', n); }
export const measuredText = id => MEASURED[id] || 'Measured first';
export const pointText = (k, o = {}) => POINTS[k].replace(/\{(\w+)\}/g, (_, n) => o[n] ?? '');
export const upper = s => s.charAt(0).toUpperCase() + s.slice(1);
