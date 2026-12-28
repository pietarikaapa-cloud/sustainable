// Starts the engine, then attaches the interface, content, stations and game when they are present.
// The title appears as soon as the jetty can be drawn. The rest of the island and the stations load behind it.
import { createGame, peopleList } from './index.js';
const Q = new URLSearchParams(location.search), boot = document.getElementById('boot'), msg = document.getElementById('msg'), root = document.getElementById('ui'), test = Q.has('test');
const fail = (what, e) => console.error('[island] ' + what, e);
// A part that is not there yet is skipped. A part that is there and broken is reported once, and the game goes on without it.
async function part(path) { const url = new URL('../' + path, import.meta.url).href; try { const r = await fetch(url); if (!r.ok) throw 0; } catch { console.warn('[island] ' + path + ' is missing, going on without it'); return null; } try { return await import(url); } catch (e) { fail(path + ' did not load', e); return null; } }
const within = (p, ms, what) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error(what + ' took too long')), ms); })]).finally(() => clearTimeout(t)); };

async function buildStations(G, st, onStep = () => {}) {
  const ids = Object.keys(st); let n = 0;
  for (const id of ids) { try { await within(Promise.resolve(st[id].build(G, G.data)), 30000, 'building'); } catch (e) { fail('station ' + id + ' failed', e); } onStep(++n / ids.length); }
}
async function start() {
  const parts = Promise.all(['ui/index.js', 'data/areas.js', 'stations/index.js', 'game/index.js'].map(part));
  const G = await createGame({ canvas: document.getElementById('view'), uiRoot: root, quality: Q.get('q') || undefined, onProgress: f => { if (f < .95) return; boot.grow?.(f); msg.textContent = 'Setting the light'; } }); window.G = G;
  const [ui, data, stations, game] = await parts;
  if (ui?.createUI) try { const plain = G.ui; root.replaceChildren(); G.ui = plain; const u = ui.createUI(root, G); G.ui = u || plain; } catch (e) { fail('interface failed', e); }
  if (data) G.data = data.default || data; const st = stations?.stations || {}; G.stations = st;
  if (game?.createGame) try { G.game = await game.createGame(G, G.data); } catch (e) { fail('game failed', e); G.game = null; }
  let k = 0; const built = buildStations(G, st, f => { k = f; }), all = Promise.all([built, G.streamed]); G.built = all;
  if (test) await all; // tests get the whole island at once
  boot.classList.add('off'); setTimeout(() => boot.remove(), 600);

  if (test) return;
  const avatars = (await peopleList(G)).filter(p => p.avatar !== false); let who = null; try { who = await G.ui.title({ avatars }); } catch (e) { fail('title failed', e); }
  G.who = who; if (who?.avatar) await G.player.setAvatar(typeof who.avatar === 'string' ? who.avatar : who.avatar.name);
  // Stations have to stand before play begins. A saved game may start anywhere, so it also waits for the rest of the island.
  const need = who?.resume ? all : built; let wait = true; need.then(() => { wait = false; }); await Promise.race([need, new Promise(r => setTimeout(r, 60))]);
  if (wait) { const t = setInterval(() => G.ui.loading?.(Math.min(.98, .1 + k * .85), 'Setting up the island'), 120); await need; clearInterval(t); G.ui.loading?.(1); }
  let resume = false; if (who?.resume) try { resume = !!G.loadGame('auto'); } catch (e) { fail('the saved game did not load', e); }
  G.time.running = true; G.player.setControl(true);
  if (G.game?.begin) try { await G.game.begin({ resume }); } catch (e) { fail('game stopped', e); }
}
start().catch(e => { console.error(e); boot.classList.remove('off'); msg.textContent = e.code === 'webgl' ? 'This browser cannot show the 3D island. Try a current version of your browser with graphics acceleration on.' : 'The island did not load. Refresh the page to try again.'; });
