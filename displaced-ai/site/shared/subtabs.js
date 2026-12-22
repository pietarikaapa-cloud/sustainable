// Section sub-tabs for The Displacement Machine: each section has its main page and an
// "Ethics and footprint" page; Project Design pairs with the Displacement Ledger. Include with <script src="(../)shared/subtabs.js" defer data-root="(../)"></script>
// on both. The section comes from <body data-page>, the current sub-tab from <body data-sub="ethics">.
(() => {
  const s = document.currentScript; const root = (s && s.dataset.root) || './';
  const map = {
    'teach-1': ['going-green.html', 'Teaching resource', 'going-green'],
    'teach-2': ['walkthroughs.html', 'Walkthrough', 'virtual-sets'],
    'podcast': ['podcast.html', 'Episodes', 'podcast'],
  };
  const b = document.body; const pg = b.dataset.page || '';
  const bar = document.createElement('nav'); bar.id = 'dai-sub'; bar.setAttribute('aria-label', 'Section');
  if (pg === 'design') {
    // Project Design has its own pair: the research page and the Displacement Ledger briefing tool
    const onLedger = b.dataset.sub === 'ledger';
    bar.innerHTML = `<div class="in"><a href="${root}project-design.html"${onLedger ? '' : ' aria-current="page"'}>Project Design</a><a href="${root}ledger.html"${onLedger ? ' aria-current="page"' : ''}>Displacement Ledger</a><a class="pd" href="${root}assets/ledger/displacement-ledger.zip" download>Download the ledger<span class="sr"> (zip, 2.8 MB)</span></a></div>`;
  } else if (/^film(s|-[12])$/.test(pg)) {
    // one page holds the three films; the two film ethics pages sit beside it
    const cur = id => pg === id ? ' aria-current="page"' : '';
    bar.innerHTML = `<div class="in"><a href="${root}films.html"${cur('films')}>Films</a><a href="${root}ethics/film-2.html"${cur('film-2')}>Ethics: The Displaced Shoot</a><a href="${root}ethics/film-1.html"${cur('film-1')}>Ethics: The Sustainable Set</a><a class="pd" href="${root}project-design.html#${pg === 'film-1' ? 'film-1' : 'film-2'}">Project Design<span class="sr"> section for the films</span> →</a></div>`;
  } else {
  const m = map[pg]; if (!m) return;
  const onEthics = b.dataset.sub === 'ethics';
  const [main, label, id] = m;
  bar.innerHTML = `<div class="in"><a href="${root}${main}"${onEthics ? '' : ' aria-current="page"'}>${label}</a><a href="${root}ethics/${id}.html"${onEthics ? ' aria-current="page"' : ''}>Ethics and footprint</a><a class="pd" href="${root}project-design.html#${id}">Project Design<span class="sr"> section for this part</span> →</a></div>`;
  }
  const st = document.createElement('style');
  st.textContent = `#dai-sub{position:relative;z-index:50;background:#0b0c0b;border-bottom:1px solid #2a2b28;font:500 14px/1 "Inter","Inter Tight",system-ui,sans-serif;letter-spacing:.005em}
  #dai-sub .in{display:flex;align-items:center;gap:4px;width:min(1200px,100% - 2*clamp(16px,3vw,40px));margin-inline:auto;padding:6px 0;flex-wrap:wrap}
  #dai-sub a{color:#cfcabf;text-decoration:none;padding:9px 12px;border-radius:999px;min-height:36px;display:inline-flex;align-items:center}
  #dai-sub a:hover{color:#fff;background:rgba(255,255,255,.07)}
  #dai-sub a[aria-current=page]{background:#ece8df;color:#111}
  #dai-sub a.pd{margin-left:auto;color:#e2b15b}
  #dai-sub a:focus-visible{outline:2px solid #e2b15b;outline-offset:2px}
  #dai-sub .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
  @media (max-width:520px){#dai-sub a{padding:8px 9px;font-size:13px}#dai-sub a.pd{margin-left:0}}
  @media print{#dai-sub{display:none}}`;
  document.head.appendChild(st);
  b.insertBefore(bar, b.firstChild);
  // let pages size full-screen heroes to the space below this bar
  const setH = () => document.documentElement.style.setProperty('--dai-sub-h', bar.offsetHeight + 'px');
  setH(); addEventListener('resize', setH);
})();
