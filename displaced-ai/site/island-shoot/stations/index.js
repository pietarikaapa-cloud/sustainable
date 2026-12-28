// The eight workstations. Each area is built by its own file; one that fails to load leaves its work to the crew.
import { open } from './lib.js';
const S = {};
const area = (id, load) => ({
  async build(G, data) { await open(G); const m = await load(); S[id] = await m.build(G, data); },
  reset() { S[id]?.reset(); }, apply(task, method) { return S[id]?.apply(task, method) ?? false; }, current() { return { ...(S[id]?.done || {}) }; },
  focus(task) { return S[id]?.focus(task) || null; }, busy(task) { return !!S[id]?.busy(task); }, get station() { return S[id]; }
});
export const stations = {
  transport: area('transport', () => import('./transport.js')),
  power: area('power', () => import('./power.js')),
  lighting: area('lighting', () => import('./lighting.js')),
  camera: area('camera', () => import('./camera.js')),
  set: area('set', () => import('./set.js')),
  weather: area('weather', () => import('./weather.js')),
  catering: area('catering', () => import('./catering.js')),
  data: area('data', () => import('./data.js'))
};
