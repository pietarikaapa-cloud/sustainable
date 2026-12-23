// Shared tab bar for page of The Displacement Machine. Include with <script src="(../)shared/nav.js" defer data-root="(../)"></script>.
// It injects a fixed, self-styled tab bar (scoped under #dai-nav) so each page can keep its own visual style.
(() => {
  const s = document.currentScript; const root = (s && s.dataset.root) || './';
  const tabs = [
    ['home.html', 'The Displacement Machine', 'home', 'Home'],
    ['going-green.html', 'Going Green', 'teach-1', 'Going Green', 'Green'],
    ['walkthroughs.html', 'Island location shoot', 'teach-2', 'Location', 'Island'],
    ['films.html', 'Films', 'films', 'Films'],
    ['eco-noir.html', 'Eco Noir', 'eco-noir', 'Eco Noir', 'Game'],
    ['ledger.html', 'Ledger', 'ledger', 'Ledger'],
    ['policy.html', 'Policy', 'policy', 'Policy'],
    ['project-design.html', 'Project Design', 'design', 'Design'],
  ];
  const here = document.body.dataset.sub === 'ledger' ? 'ledger' : (document.body.dataset.page || '').replace(/^film-[12]$/, 'films'); // the two film ethics pages belong to the Films tab
  const nav = document.createElement('nav'); nav.id = 'dai-nav'; nav.setAttribute('aria-label', 'The Displacement Machine');
  nav.innerHTML = tabs.map(([href, label, id, short, xs]) => `<a href="${root}${href}" data-id="${id}" aria-label="${label}"${id === here ? ' aria-current="page"' : ''}><span class="l">${label}</span><span class="s" aria-hidden="true">${short}</span><span class="x" aria-hidden="true">${xs || short}</span></a>`).join('');
  const st = document.createElement('style');
  st.textContent = `#dai-nav{position:fixed;z-index:9999;left:50%;bottom:14px;transform:translateX(-50%);display:flex;gap:2px;padding:4px;max-width:calc(100vw - 24px);overflow-x:auto;scrollbar-width:none;
  background:rgba(12,12,12,.72);backdrop-filter:blur(14px) saturate(1.3);-webkit-backdrop-filter:blur(14px) saturate(1.3);border:1px solid rgba(255,255,255,.14);border-radius:999px;font:500 13px/1 "Inter Tight",system-ui,sans-serif;letter-spacing:.01em}
  #dai-nav::-webkit-scrollbar{display:none}
  #dai-nav a{flex:none;color:rgba(255,255,255,.78);text-decoration:none;padding:10px 14px;border-radius:999px;white-space:nowrap;min-height:36px;display:flex;align-items:center}
  #dai-nav a:hover{color:#fff;background:rgba(255,255,255,.08)}
  #dai-nav a[aria-current=page]{color:#111;background:#f2f0ea}
  #dai-nav a:focus-visible{outline:2px solid #fff;outline-offset:2px}
  #dai-nav .s,#dai-nav .x{display:none}
  @media (max-width:1340px){#dai-nav .l{display:none}#dai-nav .s{display:inline}}
  @media (max-width:640px){#dai-nav{bottom:10px;font-size:12px}#dai-nav a{padding:9px 11px}}
  @media (max-width:480px){#dai-nav{gap:0;padding:3px;font-size:11.5px;letter-spacing:0}#dai-nav .s{display:none}#dai-nav .x{display:inline}#dai-nav a{padding:9px 5px}}
  @media (max-width:374px){#dai-nav a{padding:9px 3px;font-size:11px}}
  #dai-nav{transition:transform .28s ease,opacity .28s ease}
  #dai-nav.away:not(:focus-within){transform:translate(-50%,calc(100% + 24px));opacity:0;pointer-events:none}
  @media (prefers-reduced-motion:reduce){#dai-nav{transition:none}}
  @media print{#dai-nav{display:none}}`;
  document.head.appendChild(st);
  (document.body || document.documentElement).appendChild(nav);
  { const cur = nav.querySelector('[aria-current]'); if (cur && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = cur.offsetLeft - (nav.clientWidth - cur.offsetWidth) / 2; }
  // slide the bar out of the way while the reader scrolls down, so it never sits over a picture or a
  // player they are scrolling to; bring it back on any scroll up, near the top and at the end of the page
  let lastY = scrollY, ticking = false;
  addEventListener('scroll', () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const y = scrollY, dy = y - lastY;
      const atEnd = innerHeight + y >= document.documentElement.scrollHeight - 48;
      if (y < 120 || atEnd || dy < -6) nav.classList.remove('away');
      else if (dy > 6) nav.classList.add('away');
      if (Math.abs(dy) > 6) lastY = y;
    });
  }, { passive: true });
})();
