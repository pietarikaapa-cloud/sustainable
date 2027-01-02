#!/usr/bin/env node
// Build the password-locked Displacement Machine site.
//   DAI_PASSWORD='…' node tools/lock.mjs            src/ → site/  (every .html encrypted, other files copied)
//   DAI_PASSWORD='…' node tools/lock.mjs --backup   also writes source.tar.gz.enc (encrypted copy of src/, videos excluded)
//   DAI_PASSWORD='…' node tools/lock.mjs --open --backup   publish plain pages (no password); the source backup stays encrypted
// Restore the source in a fresh checkout:  DAI_PASSWORD='…' node tools/unlock-src.mjs
//
// Pages are AES-256-GCM encrypted with a key derived from the password (PBKDF2-SHA256). The browser asks for the
// password once, keeps the derived key on that device (localStorage, 30 days) and decrypts each page in place.
// Media files (images, video, scripts) are copied unencrypted but are only referenced from encrypted pages.
import { webcrypto as crypto } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, statSync, copyFileSync, existsSync, mkdtempSync } from 'node:fs';
import { join, dirname, relative, extname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'src'), OUT = join(ROOT, 'site');
const PASS = process.env.DAI_PASSWORD;
// --open publishes plain pages (no password); the password is then only needed for --backup
const OPEN = process.argv.includes('--open');
if (!PASS && (!OPEN || process.argv.includes('--backup'))) { console.error('Set DAI_PASSWORD'); process.exit(1); }
const ITER = 250000;
// one salt for the whole site so a key derived on one page opens all of them; it changes on every build
const SALT = crypto.getRandomValues(new Uint8Array(16));
const b64 = (u) => Buffer.from(u).toString('base64');

const keyMaterial = PASS && await crypto.subtle.importKey('raw', new TextEncoder().encode(PASS), 'PBKDF2', false, ['deriveKey']);
const key = PASS && await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: SALT, iterations: ITER, hash: 'SHA-256' }, keyMaterial, { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
// a check value lets the page tell a wrong password from a damaged file
async function enc(text) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text)));
  return b64(iv) + '.' + b64(ct);
}

function walk(dir, out = []) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (n === '.DS_Store' || n === 'BRIEF.md' || n === 'ISLAND-GAME.md' || /^ROUND\d*\.md$/.test(n)) continue;
    if (relative(SRC, p) === 'island-shoot' && !process.argv.includes('--island')) continue; // the 3D game stays out until it is ready to show
    if (/^island-shoot\/(data\/design\.md|engine\/(tools|API\.md|demo\.js)|ui\/bench\.(html|js))$/.test(relative(SRC, p))) continue; // working notes and test pages
    if (!COUNTER && relative(SRC, p) === 'shared/count.js') continue;
    if (relative(SRC, p) === 'retired') continue; // pages taken down, kept only in the encrypted backup
    if (relative(SRC, p) === 'resources/sustainable-set') continue; // the 3D walkthrough is withdrawn; a redirect is written below
    if (dir === SRC && n === 'drafts') continue; // unpublished drafts stay in the encrypted source only
    statSync(p).isDirectory() ? walk(p, out) : out.push(p);
  }
  return out;
}

const gate = (payload, title) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow,noarchive">
<title>${title}</title>
<style>
:root{color-scheme:dark}
html,body{margin:0;height:100%;background:#0b0c0c;color:#e9e7e1;font:16px/1.4 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
main{min-height:100%;display:grid;place-items:center;padding:24px;box-sizing:border-box}
form{width:min(340px,100%);display:grid;gap:14px}
h1{margin:0 0 4px;font-size:15px;letter-spacing:.18em;text-transform:uppercase;font-weight:600}
p{margin:0;color:#a7a49c;font-size:14px}
input[type=password]{font:inherit;padding:12px 14px;border-radius:2px;border:1px solid #4a4a46;background:#141514;color:inherit}
input[type=password]:focus{outline:2px solid #e9e7e1;outline-offset:2px}
label.r{display:flex;gap:8px;align-items:center;font-size:14px;color:#c9c6bd}
button{font:inherit;font-weight:600;padding:12px;border:0;border-radius:2px;background:#e9e7e1;color:#0b0c0c;cursor:pointer;min-height:44px}
button:focus-visible{outline:2px solid #e9e7e1;outline-offset:3px}
#err{color:#ff8a7a;min-height:1.2em}
</style></head>
<body><main hidden id="g"><form id="f">
<h1>The Displacement Machine</h1><p>This site is private. Enter the password to continue.</p>
<input type="password" id="pw" autocomplete="current-password" aria-label="Password" required>
<label class="r"><input type="checkbox" id="rm" checked> Remember on this device</label>
<button>Open</button><p id="err" role="alert"></p></form></main>
<script>
(async()=>{
const P=${JSON.stringify(payload)},S="${b64(SALT)}",I=${ITER},K="dai-key:"+S;
const d=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function open(key){const[iv,ct]=P.split(".");const pt=await crypto.subtle.decrypt({name:"AES-GCM",iv:d(iv)},key,d(ct));const h=new TextDecoder().decode(pt);if(document.readyState!=="complete")await new Promise(r=>addEventListener("load",r,{once:true}));document.open();document.write(h);document.close();}
async function fromStore(){let j=null;try{j=sessionStorage.getItem(K)||localStorage.getItem(K)}catch(e){}if(!j)return false;try{const o=JSON.parse(j);if(o.exp&&o.exp<Date.now())return false;const k=await crypto.subtle.importKey("jwk",o.jwk,"AES-GCM",true,["decrypt"]);await open(k);return true}catch(e){return false}}
if(await fromStore())return;
const g=document.getElementById("g");g.hidden=false;document.getElementById("pw").focus();
document.getElementById("f").addEventListener("submit",async e=>{e.preventDefault();const err=document.getElementById("err");err.textContent="Checking…";
try{const m=await crypto.subtle.importKey("raw",new TextEncoder().encode(document.getElementById("pw").value),"PBKDF2",false,["deriveKey"]);
const k=await crypto.subtle.deriveKey({name:"PBKDF2",salt:d(S),iterations:I,hash:"SHA-256"},m,{name:"AES-GCM",length:256},true,["decrypt"]);
const[iv,ct]=P.split(".");await crypto.subtle.decrypt({name:"AES-GCM",iv:d(iv)},k,d(ct));
const jwk=await crypto.subtle.exportKey("jwk",k);const v=JSON.stringify({jwk,exp:Date.now()+30*864e5});
try{sessionStorage.setItem(K,v);if(document.getElementById("rm").checked)localStorage.setItem(K,v)}catch(e){}
await open(k);
}catch(x){err.textContent="That password didn't work."}});
})();
</script></body></html>`;

// The public address, used for canonical links, link previews and the sitemap
const BASE = 'https://pietarikaapa-cloud.github.io/sustainable/displaced-ai/site/';
const esc = (s) => s.replace(/"/g, '&quot;');
// Visit counter: the GoatCounter site code. Empty means no page loads a counter.
const COUNTER = '';
const uncounted = /^(island-shoot\/|resources\/|eco-noir\/)/; // the games and the question tool
const sitemap = [];
function head(html, rel) {
  if (/name="robots" content="noindex|http-equiv="refresh"/.test(html)) return html; // redirects and unlisted pages
  const url = BASE + (rel === 'index.html' ? '' : rel.replace(/(^|\/)index\.html$/, '$1'));
  const up = '../'.repeat(rel.split('/').length - 1);
  const title = (html.match(/<title>([^<]*)/) || [])[1] || 'The Displacement Machine';
  const desc = (html.match(/name="description" content="([^"]*)/) || [])[1] || '';
  sitemap.push(url);
  const tags = [
    `<link rel="canonical" href="${url}">`,
    `<link rel="icon" type="image/svg+xml" href="${up}assets/favicon.svg">`,
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="The Displacement Machine">',
    `<meta property="og:title" content="${esc(title)}">`,
    desc && `<meta property="og:description" content="${desc}">`,
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:image" content="${BASE}assets/og.jpg">`,
    '<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="630">',
    '<meta property="og:image:alt" content="A power station beside a data centre, a frame from the project\'s film From Virtual Production to AI">',
    '<meta name="twitter:card" content="summary_large_image">',
  ].filter((x) => x && !(x.includes('canonical') && /rel="canonical"/.test(html)) && !(x.includes('rel="icon"') && /rel="icon"/.test(html)));
  if (COUNTER && !uncounted.test(rel)) tags.push(`<script src="${up}shared/count.js" defer data-root="${up || './'}" data-to="https://${COUNTER}.goatcounter.com/count"></script>`);
  return html.replace('</title>', '</title>\n' + tags.join('\n'));
}

// The Ledger download: the page, its clips and fonts as one folder that works offline
function ledgerZip() {
  const tmp = mkdtempSync(join(tmpdir(), 'ledger-')), dir = join(tmp, 'displacement-ledger');
  let h = readFileSync(join(SRC, 'ledger.html'), 'utf8');
  h = h.replace(/assets\/ledger\/clips\//g, 'clips/').replace(/assets\/fonts\//g, 'fonts/')
    .replace(/<script src="shared\/[^>]*><\/script>\s*/g, '')
    .replace(/href="(?=(?:project-design|films|home|policy|how-made|ethics\/[a-z0-9-]+)\.html)/g, `href="${BASE}`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), h);
  copyFileSync(join(SRC, 'assets/ledger/README.txt'), join(dir, 'README.txt'));
  for (const [a, b] of [['assets/ledger/clips', 'clips'], ['assets/fonts/archivo', 'fonts/archivo'], ['assets/fonts/atkinson-hyperlegible', 'fonts/atkinson-hyperlegible']]) {
    mkdirSync(join(dir, b), { recursive: true });
    for (const n of readdirSync(join(SRC, a))) copyFileSync(join(SRC, a, n), join(dir, b, n));
  }
  const zip = join(SRC, 'assets/ledger/displacement-ledger.zip');
  rmSync(zip, { force: true });
  execFileSync('zip', ['-qrX', zip, 'displacement-ledger'], { cwd: tmp });
  rmSync(tmp, { recursive: true, force: true });
}
if (OPEN) ledgerZip();

rmSync(OUT, { recursive: true, force: true });
let pages = 0, files = 0;
for (const f of walk(SRC)) {
  const rel = relative(SRC, f);
  if (rel.startsWith('content/') && extname(f) === '.md' && rel.includes('storyboard')) continue; // working notes stay private
  const dst = join(OUT, rel);
  mkdirSync(dirname(dst), { recursive: true });
  if (extname(f) === '.html') {
    const html = readFileSync(f, 'utf8');
    writeFileSync(dst, OPEN ? head(html, rel) : gate(await enc(html), 'The Displacement Machine'));
    pages++;
  } else { copyFileSync(f, dst); files++; }
}
if (OPEN) {
  const dir = join(OUT, 'resources/sustainable-set');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>The Displacement Machine</title>
<meta http-equiv="refresh" content="0;url=../../films.html#sustainable-set">
<style>body{margin:0;background:#0a0b0b;color:#ece6da;font:18px/1.5 system-ui,sans-serif;padding:40px 20px}a{color:inherit}</style></head>
<body><p>The 3D walkthrough has been withdrawn. <a href="../../films.html#sustainable-set">Watch the film made from it</a></p></body></html>
`);
  // the 360° island tour was taken down on 28 December 2026; old links go to the Virtual Classroom
  for (const [f, up] of [['walkthroughs.html', ''], ['resources/desert-island/index.html', '../../']]) {
    mkdirSync(dirname(join(OUT, f)), { recursive: true });
    writeFileSync(join(OUT, f), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>The Displacement Machine</title>
<meta http-equiv="refresh" content="0;url=${up}going-green.html">
<style>body{margin:0;background:#0a0b0b;color:#ece6da;font:18px/1.5 system-ui,sans-serif;padding:40px 20px}a{color:inherit}</style></head>
<body><p>The island tour has been taken down. <a href="${up}going-green.html">Go to the Virtual Classroom</a></p></body></html>
`);
  }
  writeFileSync(join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap.sort().map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);
}
writeFileSync(join(OUT, 'robots.txt'), OPEN ? `User-agent: *\nAllow: /\nSitemap: ${BASE}sitemap.xml\n` : 'User-agent: *\nDisallow: /\n');
console.log(`site/: ${pages} ${OPEN ? 'open' : 'encrypted'} pages, ${files} other files`);

if (process.argv.includes('--backup')) {
  const tar = execFileSync('tar', ['-czf', '-', '--exclude=videos', '--exclude=resources/sustainable-set/assets', '--exclude=resources/sustainable-set/vendor', '--exclude=island-shoot/assets', '--exclude=island-shoot/vendor', '-C', SRC, '.'], { maxBuffer: 1 << 30 });
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, tar));
  writeFileSync(join(ROOT, 'source.tar.gz.enc'), Buffer.concat([Buffer.from('DAI1'), Buffer.from(SALT), Buffer.from(iv), Buffer.from(ct)]));
  console.log(`source.tar.gz.enc: ${(ct.length / 1e6).toFixed(1)} MB (videos and the walkthrough’s models and libraries excluded)`);
}
