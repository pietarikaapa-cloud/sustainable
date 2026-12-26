/* Draws the board from rules.js. Makes no network requests and stores nothing. */
{
  const $ = id => document.getElementById(id);
  const SEL = Object.keys(OPTIONS), CHK = ['style', 'recog', 'brand'];
  const DEFAULT = { medium: 'image', human: 'prompt', source: 'none', person: 'none', real: 'no', purpose: 'creative', use: 'class', review: 'no', label: 'no', prompt: '' };
  const NAMES = { style: 'Named style', recog: 'Recognisable work or character', brand: 'Logo or brand' };
  let row = 'out', before = null, url = null, scan = 0;

  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
  const question = id => document.querySelector(`label[for=${id}]`).textContent.trim();
  const chosen = id => $(id).selectedOptions[0].textContent;
  const echoes = () => CHK.filter(c => $(c).checked).map(c => NAMES[c]).join(', ') || 'Nothing borrowed';

  for (const id of SEL) for (const [v, t] of OPTIONS[id]) $(id).add(new Option(t, v));

  const answers = () => { const a = {}; SEL.forEach(i => a[i] = $(i).value); CHK.forEach(i => a[i] = $(i).checked); return a; };
  const worst = list => list.reduce((m, x) => x.level > m.level ? x : m);
  const evaluate = () => { const a = answers(), r = {}; for (const x of ROWS) for (const p of PLACES) r[x.id + p] = x[p](a); return r; };
  const reviewShown = () => $('medium').value === 'text' && $('use').value === 'news';

  function links(src) {
    const p = el('p', null, 'src');
    for (const k of src) { const a = el('a', SRC[k][0]); a.href = SRC[k][1]; a.target = '_blank'; a.rel = 'noopener noreferrer'; p.append(a); }
    return p;
  }

  function draw(reason) {
    $('reviewbox').hidden = !reviewShown();
    const res = evaluate(), board = $('board'), focus = document.activeElement?.dataset?.k;
    const moved = before && reason ? Object.keys(res).filter(k => worst(res[k]).level !== worst(before[k]).level) : [];
    board.replaceChildren(el('div', '', 'h corner'), ...PLACES.map(p => el('div', p, 'h')));
    for (const x of ROWS) {
      board.append(el('div', x.q, 'q'));
      for (const p of PLACES) {
        const k = x.id + p, w = worst(res[k]), b = el('button', LEVELS[w.level], 'cell l' + w.level);
        b.type = 'button'; b.dataset.k = k; b.setAttribute('aria-pressed', x.id === row);
        b.setAttribute('aria-label', `${x.q} ${p}: ${LEVELS[w.level]}`);
        if (moved.includes(k)) { b.append(el('small', 'was ' + LEVELS[worst(before[k]).level].toLowerCase())); }
        b.onclick = () => { row = x.id; draw(); };
        board.append(b);
      }
    }
    if (focus) board.querySelector(`[data-k=${focus}]`)?.focus();
    if (reason) $('moved').textContent = `${reason} changed ${moved.length} of ${Object.keys(res).length} squares.`;
    else if (!before) $('moved').textContent = 'Select a square to read the reasoning. Change one answer at a time to see what moves.';
    before = res;
    $('out').hidden = true; $('copied').textContent = '';
    detail(res);
  }

  function detail(res) {
    const x = ROWS.find(r => r.id === row), d = $('detail'), cols = el('div', null, 'cols');
    const facts = x.deps.filter(k => k !== 'review' || reviewShown()).map(k => k === 'resemble' ? echoes() : chosen(k));
    for (const p of PLACES) {
      const c = el('div'); c.append(el('h3', p));
      for (const i of res[x.id + p]) {
        const b = el('div', null, 'find');
        b.append(el('span', LEVELS[i.level], 'tag l' + i.level), el('h3', i.head), el('p', i.text), links(i.src));
        c.append(b);
      }
      cols.append(c);
    }
    d.replaceChildren(el('h2', x.q), el('p', 'Based on your answers: ' + facts.join('; ') + '.', 'mute'), cols, el('p', 'To discuss: ' + x.ask, 'ask'));
  }

  function cues() {
    const t = $('prompt').value, box = $('cues'); box.replaceChildren();
    for (const [re, id, val, msg] of CUES) {
      const m = t.match(re); if (!m) continue;
      const done = val === true ? $(id).checked : $(id).value !== 'none'; if (done) continue;
      const h = el('div', `“${m[0]}”: ${msg}`, 'hint'), b = el('button', 'Add this to my answers'); b.type = 'button';
      b.onclick = () => { val === true ? $(id).checked = true : $(id).value = val; clearCase(); draw(val === true ? NAMES[id] : question(id).replace(/\?$/, '')); cues(); };
      h.append(document.createElement('br'), b); box.append(h);
    }
  }

  async function openFile() {
    const file = $('file').files[0], mine = ++scan;
    if (url) URL.revokeObjectURL(url); url = null;
    $('preview').replaceChildren(); $('meta').replaceChildren();
    if (!file) return;
    url = URL.createObjectURL(file);
    const kind = file.type.split('/')[0], m = el(kind === 'image' ? 'img' : kind === 'video' ? 'video' : 'audio');
    m.src = url; if (kind === 'image') m.alt = 'The file you opened'; else m.controls = true;
    $('preview').append(m);
    // Look for provenance marks in the first and last 8 MB, which is where they normally sit.
    const n = 8e6, parts = file.size > 2 * n ? [file.slice(0, n), file.slice(-n)] : [file];
    let s = '';
    try { for (const p of parts) s += new TextDecoder('latin1').decode(await p.arrayBuffer()); } catch { s = null; }
    if (mine !== scan) return;
    const found = [];
    if (s && /c2pa\.(assert|claim|sign|action|hash)/.test(s)) found.push('a Content Credentials (C2PA) record');
    if (s && /trainedAlgorithmicMedia/i.test(s)) found.push('a standard tag marking AI-generated media');
    if (s && /Stable Diffusion|Midjourney|Adobe Firefly|DALL[·-]E|ElevenLabs|suno\.(com|ai)|udio\.com/.test(s)) found.push('the name of an AI service');
    $('meta').append(el('div', s === null ? 'This file could not be read.' : found.length
      ? `Hidden in the file: ${found.join(', and ')}. This is the kind of machine-readable marking the EU asks AI companies to add. It has not been verified here, and it can be stripped out by a screenshot.`
      : 'No recognised provenance marking was found. That proves little, because marks are often lost on export or upload, and invisible watermarks need special software to detect.', 'hint'));
  }

  const clearCase = () => document.querySelectorAll('#cases button').forEach(b => b.setAttribute('aria-pressed', false));
  function load(a) {
    const v = { ...DEFAULT, ...a };
    SEL.forEach(i => $(i).value = v[i]); CHK.forEach(i => $(i).checked = !!v[i]); $('prompt').value = v.prompt;
    $('file').value = ''; openFile(); before = null; draw(); cues();
  }
  CASES.forEach(([name, a]) => {
    const b = el('button', name); b.type = 'button';
    b.onclick = () => { load(a); clearCase(); b.setAttribute('aria-pressed', true); };
    $('cases').append(b);
  });
  const own = el('button', 'My own work'); own.type = 'button'; $('cases').append(own);
  own.onclick = () => { load({}); clearCase(); own.setAttribute('aria-pressed', true); };

  function report() {
    const res = evaluate(), out = ['AI RIGHTS WORKBENCH REPORT', `Legal positions last checked ${CHECKED}. Teaching aid, not legal advice.`, '', 'THE WORK'];
    for (const i of SEL) if (i !== 'review' || reviewShown()) out.push(`${question(i)} ${chosen(i)}`);
    out.push('Contains or echoes: ' + echoes());
    if ($('prompt').value.trim()) out.push('Prompt or text: ' + $('prompt').value.trim());
    for (const x of ROWS) {
      out.push('', x.q.toUpperCase());
      for (const p of PLACES) for (const i of res[x.id + p]) out.push(`${p} [${LEVELS[i.level]}] ${i.head}. ${i.text}`, '   Sources: ' + i.src.map(k => SRC[k].join(' ')).join(' | '));
    }
    out.push('', 'MY ARGUMENT', $('notes').value.trim() || '(not written yet)');
    return out.join('\n');
  }
  $('copy').onclick = async () => {
    const t = report(), o = $('out'); o.value = t; o.hidden = false;
    try { await navigator.clipboard.writeText(t); $('copied').textContent = 'Copied, and shown below as well.'; }
    catch { o.focus(); o.select(); $('copied').textContent = 'Your browser blocked copying, so select the text below and copy it yourself.'; }
  };
  $('clear').onclick = () => { $('notes').value = ''; $('out').value = ''; $('out').hidden = true; own.click(); $('copied').textContent = 'Cleared.'; };
  $('f').onsubmit = e => e.preventDefault();
  $('prompt').oninput = () => { clearCase(); cues(); };
  $('file').onchange = openFile;
  for (const i of [...SEL, ...CHK]) $(i).onchange = () => { clearCase(); draw(NAMES[i] || question(i).replace(/\?$/, '')); cues(); };

  const mv = [el('dl'), el('dl')];
  MOVING.forEach(([t, d, s], i) => { const dd = el('dd', d); dd.append(links([s])); mv[i < 3 ? 0 : 1].append(el('dt', t), dd); });
  $('moving').append(...mv);
  $('cases').firstChild.click();
}
