// The day's totals as the student lived it: resolve() from the data, corrected for events that never got the chance to
// happen and for what the student put right. Pure functions, so they can be tested without a browser.
export const HIGH = ['quality', 'welfare', 'habitat'];
const PLUS = ['carbon', 'budget', 'minutes', 'quality', 'welfare', 'habitat', 'risk'];
const cap = n => Math.max(0, Math.min(100, Math.round(n)));

// What an answered event gives back: half of the harm it did. Money already spent stays spent.
export function mend(D, link) {
  const g = {}; for (const k of ['minutes', 'quality', 'welfare', 'habitat']) { const v = link.effects[k] || 0, bad = HIGH.includes(k) ? v < 0 : v > 0; if (bad) g[k] = -Math.trunc(v / 2); }
  if (link.litres) g.carbon = -Math.round(link.litres * D.day.power.dieselPoints / 2); return g;
}
const link = (D, id) => D.links.find(l => l.id === id);

// fired: [{id, mended}] in the order they happened. final: nothing more can happen today.
export function tally(D, choices, fired = [], final = false) {
  const r = D.resolve(choices), t = { ...r.totals }, seen = new Set(fired.map(f => f.id)); const cov = D.day.time.coverage;
  const was = cov.find(x => t.minutes <= x.upTo) || cov[cov.length - 1];
  const add = (fx, k) => { for (const m of PLUS) t[m] += (fx[m] || 0) * k; };
  // Before the end of the day the totals only hold what has already happened.
  for (const id of r.fired) if (!seen.has(id)) add(link(D, id).effects, -1);
  for (const f of fired) { const l = link(D, f.id); if (!r.fired.includes(f.id)) add(l.effects, 1); if (f.mended) add(mend(D, l), 1); }
  const now = cov.find(x => t.minutes <= x.upTo) || cov[cov.length - 1]; t.quality += now.quality - was.quality;
  for (const k of HIGH) t[k] = cap(t[k]); for (const k of ['carbon', 'budget', 'minutes', 'risk']) t[k] = Math.round(t[k]);
  return { ...r, totals: t, coverage: { id: now.id, label: now.label, say: now.say }, moneyLeft: D.day.pot - t.budget, fired: fired.map(f => f.id), final };
}

// Does the event happen whatever is chosen for the jobs still open? Then it is certain already.
function certain(D, choices, l) {
  const open = l.from.filter(id => !choices[id]); let sets = [choices]; for (const id of open) sets = sets.flatMap(c => D.task(id).methods.map(m => ({ ...c, [id]: m.id }))); return sets.every(c => D.resolve(c).fired.includes(l.id));
}
// Which events are due. Every choice an event looks at has to be settled, or make no difference.
export function due(D, choices, fired, minutes) {
  const seen = new Set(fired.map(f => f.id)), r = D.resolve(choices), out = [];
  for (const l of D.links) { if (l.kind !== 'event' || seen.has(l.id) || l.at > minutes || !r.fired.includes(l.id)) continue; if (l.id === 'missed-the-sun' && tally(D, choices, fired).totals.minutes <= D.day.time.coverage[0].upTo) continue; if (certain(D, choices, l)) out.push(l); }
  return out.sort((a, b) => a.at - b.at);
}
// Will the sun have gone by the time the unit is ready? Asked when last light begins.
export const sunMissed = (D, choices, fired) => choices['lighting-terrace'] === 'peg-the-sun' && tally(D, choices, fired).totals.minutes > D.day.time.coverage[0].upTo;

// The difference a method makes against the crew's usual way, in the day as it stands. Trouble that may follow is left out: nobody knows yet.
export function change(D, choices, taskId, methodId) {
  const rest = { ...choices }; delete rest[taskId]; const a = tally(D, rest).totals, b = tally(D, { ...rest, [taskId]: methodId }).totals, d = {}; for (const k of PLUS) d[k] = b[k] - a[k]; return d;
}
export const better = (k, d) => (HIGH.includes(k) ? d > 0 : d < 0);
