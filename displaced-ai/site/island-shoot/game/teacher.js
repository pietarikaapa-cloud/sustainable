// Reads notebooks saved by students. Everything stays in this page: files are opened with FileReader and shown as plain text.
import { areas, measures, method } from '../data/areas.js';
const $ = id => document.getElementById(id), el = (t, x, ...k) => { const e = document.createElement(t); if (typeof x === 'string' || typeof x === 'number') e.textContent = x; else if (x) Object.assign(e, x); e.append(...k); return e; };
export function readNotebook(html) { const d = new DOMParser().parseFromString(html, 'text/html').getElementById('island-day'); if (!d) return null; try { const j = JSON.parse(d.textContent); return j && j.island === 1 && Array.isArray(j.questions) && Array.isArray(j.measures) ? j : null; } catch { return null; } }
$('files').addEventListener('change', async e => {
  const good = [], bad = []; for (const f of e.target.files) { const j = f.size < 4e6 ? readNotebook(await f.text()) : null; if (j) good.push({ ...j, name: String(j.name || f.name) }); else bad.push(f.name); }
  $('msg').textContent = `${good.length} ${good.length === 1 ? 'notebook' : 'notebooks'} read.` + (bad.length ? ` Could not read: ${bad.join(', ')}.` : ''); show(good.sort((a, b) => a.name.localeCompare(b.name)));
});
function table(head, rows) { const t = el('table', null), h = el('tr', null, ...head.map(x => Object.assign(el('th', x), { scope: 'col' }))); t.append(el('thead', null, h), el('tbody', null, ...rows)); return el('div', { className: 'wrap' }, t); }
function show(L) {
  const O = $('out'); O.replaceChildren(); if (!L.length) return; const last = j => j.questions[j.questions.length - 1] || {}, th = x => Object.assign(el('th', x), { scope: 'row' });
  O.append(el('h2', 'One thing they will do differently'), ...L.map(j => el('p', null, el('b', j.name + ': '), last(j).a || 'nothing written')));
  O.append(el('h2', 'The measures'), table(['Student', 'Day', ...Object.values(measures).map(m => m.label), 'Points'], L.map(j => el('tr', null, th(j.name), el('td', j.day), ...Object.keys(measures).map(k => el('td', { className: 'n', textContent: j.measures.find(m => m.id === k)?.value ?? '' })), el('td', { className: 'n', textContent: j.points?.total ?? '' })))), el('p', { className: 's', textContent: 'The points show how each student worked: measuring, asking, changing a plan, giving reasons. They are not a mark for the day.' }));
  O.append(el('h2', 'What they chose'), table(['Job', 'Methods, and who chose them'], areas.flatMap(a => a.tasks).map(t => { const by = {}; for (const j of L) { const m = method(t.id, j.choices?.[t.id]); if (m && j.by?.[t.id] === 'you') (by[m.name] ||= []).push(j.name); } const td = el('td', null); for (const k in by) td.append(el('div', `${k}: ${by[k].join(', ')}`)); if (!td.childNodes.length) td.textContent = 'Left to the crew'; return el('tr', null, th(t.title), td); })));
  O.append(el('h2', 'Their answers')); const n = L[0].questions.length; for (let i = 0; i < n - 1; i++) { O.append(el('p', null, el('b', L[0].questions[i].q))); for (const j of L) if (j.questions[i]?.a) O.append(el('blockquote', `${j.name}: ${j.questions[i].a}`)); }
}
