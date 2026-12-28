// Small helpers shared by the interface: elements, icons, focus and button-by-button movement.
export function el(tag, props, ...kids) {
  const e = document.createElement(tag); if (props) for (const k in props) { const v = props[k]; if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style') e.style.cssText = v; else if (k in e && k !== 'list' && k !== 'role' && !k.includes('-')) { try { e[k] = v; } catch { e.setAttribute(k, v); } } else e.setAttribute(k, v === true ? '' : v); }
  add(e, kids); return e;
}
export function add(e, kids) { for (const k of kids.flat(3)) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k))); return e; }
export const fill = (e, ...kids) => { e.replaceChildren(); return add(e, kids); };

// Line icons, drawn on a 24 grid.
const P = {
  jetty: '<path d="M3 9h18M5 9v9M12 9v9M19 9v9M2 21c2 0 2-1.4 4-1.4S8 21 10 21s2-1.4 4-1.4S16 21 18 21s2-1.4 4-1.4M8 9V4h6l3 5"/>',
  power: '<path d="M13 2.5 5 13.5h6L10 21.5l9-12h-6.4z"/>',
  lighting: '<path d="M6 4h9l3 4-3 4H6zM10.5 12v3M10.5 15l-5 6M10.5 15l5 6M10.5 15v6M21 4.5l1.5-1M21.5 8H23M21 11.5l1.5 1"/>',
  camera: '<path d="M3 10h11v8H3zM14 13l6-3v8l-6-3"/><circle cx="5.8" cy="6.5" r="2.6"/><circle cx="11.5" cy="6.5" r="2.6"/>',
  set: '<path d="M3 11 12 4l9 7M5.5 9.5V20h13V9.5M10 20v-6h4v6"/>',
  catering: '<path d="M4 11h16v3a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6zM2.5 11h19M9 8c-1.5-1.5 1-2.5 0-4.5M14 8c-1.5-1.5 1-2.5 0-4.5"/>',
  weather: '<path d="M7 16a4 4 0 0 1-.3-8 5.5 5.5 0 0 1 10.5 1.3A3.5 3.5 0 0 1 17 16zM8 18.5l-1 3M12.5 18.5l-1 3M17 18.5l-1 3"/>',
  data: '<path d="M4 4h16v6H4zM4 14h16v6H4zM7.5 7h.01M7.5 17h.01M12 7h5M12 17h5"/>',
  camp: '<path d="M2.5 20 12 5l9.5 15zM12 5l1.5-2.5M9 20l3-6 3 6"/>',
  tick: '<path d="m4.5 12.5 5 5 10-11"/>', cross: '<path d="M6 6l12 12M18 6 6 18"/>', warn: '<path d="M12 3 2 20.5h20zM12 9.5v5.5M12 17.8v.2"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5v.2"/>',
  star: '<path d="m12 3 2.7 5.8 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3.1 1.2-6.2L3 9.6l6.3-.8z"/>', map: '<path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20zM9 4v13.5M15 6.5V20"/>',
  tablet: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>', pause: '<path d="M8 5v14M16 5v14"/>', hand: '<path d="M8 12V5.5a1.5 1.5 0 0 1 3 0V11V4a1.5 1.5 0 0 1 3 0v7-5.5a1.5 1.5 0 0 1 3 0V14c0 4-2 7-6 7-3 0-4.5-1.5-6-4.5L3.5 13c-.6-1.5 1.2-2.5 2.3-1.2z"/>',
  drop: '<path d="M12 3v11M7 10l5 5 5-5M4 20h16"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', turn: '<path d="M4 12a8 8 0 0 1 14-5.3M18 2.5v4.5h-4.5M20 12a8 8 0 0 1-14 5.3M6 21.5V17h4.5"/>',
  clear: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3 7 7M17 17l1.7 1.7M5.3 18.7 7 17M17 7l1.7-1.7"/>',
  overcast: '<path d="M7 18a4.3 4.3 0 0 1-.3-8.6 5.8 5.8 0 0 1 11 1.4A3.6 3.6 0 0 1 17.5 18z"/>', windy: '<path d="M3 9h11a2.8 2.8 0 1 0-2.7-3.6M3 13h15.5a2.6 2.6 0 1 1-2.5 3.4M3 17h7.5a2.3 2.3 0 1 1-2.2 3"/>',
  rain: '<path d="M7 15a4 4 0 0 1-.3-8 5.5 5.5 0 0 1 10.5 1.3A3.5 3.5 0 0 1 17 15zM8 17.5l-1 3.5M12.5 17.5l-1 3.5M17 17.5l-1 3.5"/>', squall: '<path d="M7 13.5a4 4 0 0 1-.3-8 5.5 5.5 0 0 1 10.5 1.3 3.5 3.5 0 0 1-.2 6.7zM3 17h12a2 2 0 1 1-1.9 2.7M8 20.5H4"/>',
  run: '<path d="M5 6l6 6-6 6M12 6l6 6-6 6"/>',
};
const ALIAS = { transport: 'jetty', good: 'tick', done: 'tick', bad: 'warn', points: 'star' };
export const hasIcon = n => !!P[ALIAS[n] || n];
export const icon = (n, size) => { const s = el('span', { class: 'i', 'aria-hidden': 'true', html: `<svg viewBox="0 0 24 24">${P[ALIAS[n] || n] || P.info}</svg>` }); if (size) s.style.setProperty('--s', size); return s; };

export const two = n => String(Math.floor(n)).padStart(2, '0');
export const hhmm = m => two(m / 60) + ':' + two(m % 60 + 1e-6);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const FOCUS = 'button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],summary,[tabindex="0"]';
export const focusables = box => [...box.querySelectorAll(FOCUS)].filter(e => !e.closest('[hidden],[inert]') && e.getClientRects().length && !(e.type === 'radio' && !e.checked && e.name && box.querySelector(`input[name="${e.name}"]:checked`)));
// Keeps Tab inside an open panel.
export function trap(box, e) { if (e.key !== 'Tab') return; const f = focusables(box); if (!f.length) { e.preventDefault(); return; } const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && (i === -1 || i === f.length - 1)) { e.preventDefault(); f[0].focus(); } }
// Moves focus to the nearest control in a direction, for the gamepad.
export function moveFocus(box, dx, dy) {
  const all = [...box.querySelectorAll(FOCUS)].filter(e => !e.closest('[hidden],[inert]') && e.getClientRects().length), cur = all.includes(document.activeElement) ? document.activeElement : null; const rc = e => { const r = (e.type === 'radio' ? e.closest('label') || e : e).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; };
  const go = e => { e.focus(); if (e.type === 'radio') { e.checked = true; e.dispatchEvent(new Event('change', { bubbles: true })); } e.scrollIntoView?.({ block: 'nearest' }); };
  if (!cur) { if (all[0]) go(all[0]); return; }
  if (cur.type === 'range' && dx) { cur.stepUp(dx); cur.dispatchEvent(new Event('input', { bubbles: true })); return; } if (cur.tagName === 'SELECT' && dx) { cur.selectedIndex = clamp(cur.selectedIndex + dx, 0, cur.options.length - 1); cur.dispatchEvent(new Event('change', { bubbles: true })); return; }
  const a = rc(cur); let best = null, bs = 1e9; for (const e of all) { if (e === cur) continue; const b = rc(e), ox = b.x - a.x, oy = b.y - a.y, along = ox * dx + oy * dy, off = Math.abs(ox * dy) + Math.abs(oy * dx) - (dy ? Math.max(a.w, b.w) : Math.max(a.h, b.h)) / 2; if (along < 6) continue; const s = along + Math.max(0, off) * 2.6; if (s < bs) { bs = s; best = e; } } if (best) go(best);
}
