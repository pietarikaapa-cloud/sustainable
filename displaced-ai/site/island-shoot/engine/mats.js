// Shared materials. Everything made with the kit uses these, so a built area costs only a few draw calls.
import * as THREE from 'three';

function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

export async function makeMats(G) {
  const A = G.assets, S = (n, o) => A.surface(n, o); const std = (o, name) => { const m = new THREE.MeshStandardMaterial(o); m.name = name; return m; };
  const [plank, timber, ply, plaster, tiles, linen, iron, container, blue, stone, plate] = await Promise.all([S('weathered_planks', { repeat: 2.2, color: 0xffffff }), S('plywood', { repeat: 1.8 }), S('plywood', { repeat: 1.8 }), S('white_plaster_rough_01', { repeat: 2.4, normal: .8, color: 0xfff4e2 }), S('clay_roof_tiles', { repeat: 2, normal: .5 }), S('rough_linen', { repeat: .7, normal: .5 }), S('corrugated_iron_02', { repeat: 2.2, metalness: .35 }), S('container_side', { repeat: 2.6, metalness: .2 }), S('blue_painted_planks', { repeat: 1.8 }), S('stone_wall_04', { repeat: 2.2 }), S('metal_plate', { repeat: 1, metalness: .55 })]);
  linen.side = THREE.DoubleSide; linen.name = 'canvas'; // light through the cloth
  linen.map = null; linen.emissive.setRGB(.045, .043, .038); tiles.side = THREE.DoubleSide;
  // a little grain keeps painted things from looking like plastic
  const grain = canvasTex(256, 256, (g, w, h) => { const d = g.createImageData(w, h); for (let i = 0; i < w * h; i++) { const v = 205 + Math.random() * 30 + 14 * Math.sin(i * .013) * Math.sin(i / w * .07); d.data.set([v, v, v, 255], i * 4); } g.putImageData(d, 0, 0); g.globalAlpha = .10; for (let i = 0; i < 90; i++) { g.strokeStyle = Math.random() < .5 ? '#fff' : '#333'; g.beginPath(); const x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); g.lineTo(x + Math.random() * 40 - 20, y + Math.random() * 12 - 6); g.stroke(); } }, false);
  const paint = std({ roughness: .52, roughnessMap: grain }, 'paint'), paintD = std({ roughness: .52, roughnessMap: grain, side: THREE.DoubleSide }, 'paintD'), matte = std({ roughness: .92, roughnessMap: grain }, 'matte'), matteD = std({ roughness: .92, side: THREE.DoubleSide }, 'matteD'), steel = std({ roughness: .42, metalness: .88, roughnessMap: grain }, 'steel');
  for (const m of [paint, paintD, matte, steel]) m.userData.repeat = .8;
  const glass = std({ color: 0xaac4c4, roughness: .06, metalness: 0, transparent: true, opacity: .22, depthWrite: false, side: THREE.DoubleSide }, 'glass'); const lens = std({ color: 0xffffff, roughness: .12, emissive: 0xfff0d0, emissiveIntensity: .7 }, 'lens');
  const glow = new THREE.MeshBasicMaterial({ toneMapped: false }); glow.name = 'glow'; glow.userData.noShadow = true;
  const mesh = std({ transparent: true, roughness: .5, metalness: .6, side: THREE.DoubleSide, depthWrite: false, map: canvasTex(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#c4cacc'; g.lineWidth = 5; for (let i = 0; i <= 4; i++) { const p = i * w / 4; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, h); g.stroke(); } g.lineWidth = 4; g.beginPath(); g.moveTo(0, 1); g.lineTo(w, 1); g.moveTo(0, h - 1); g.lineTo(w, h - 1); g.stroke(); }) }, 'mesh'); mesh.userData.repeat = .2; mesh.userData.noShadow = true;
  plank.color.setRGB(2.9, 2.75, 2.6); plaster.color.setRGB(3.05, 3.15, 4.15); timber.color.setRGB(2.1, 2.3, 3.0); ply.color.setRGB(1.6, 1.75, 2.1); stone.color.setRGB(1.7, 1.75, 1.8); tiles.color.setRGB(1.9, 1.9, 2.0); iron.color.setRGB(1.7, 1.7, 1.7); plate.color.setRGB(3, 3.7, 6);
  const shell = container.clone(); shell.name = 'shell'; shell.map = null; shell.metalness = .1; shell.userData = { repeat: 2.6 };
  return { shell, plank, timber, ply, plaster, tiles, canvas: linen, iron, container, blue, stone, plate, paint, paintD, matte, matteD, steel, glass, lens, glow, mesh };
}

// One texture that holds every sign on the island.
const SIGNS = [['Jetty', 'Boats and supplies'], ['Power compound', 'Authorised crew only'], ['Lighting store', 'Lamps, stands, reflectors'], ['Camera tent', 'Please keep the sand out'], ['Villa set', 'Working set, watch your step'], ['Field kitchen', 'Breakfast from 06:00'], ['Lookout', 'Weather and schedule'], ['Tech cabin', 'Cards, backups, network'], ['Crew camp', 'Quiet after 21:00'], ['Nesting shore', 'Keep out of the dunes'], ['Fuel store', 'No smoking'], ['Fire point', 'Extinguisher']];
export const signIndex = { transport: 0, power: 1, lighting: 2, camera: 3, set: 4, catering: 5, weather: 6, data: 7, camp: 8, dunes: 9, fuel: 10, fire: 11 };
export function signMaterial() {
  const W = 1024, H = 1152, t = canvasTex(W, H, g => { SIGNS.forEach(([a, b], i) => { const x = (i % 2) * 512, y = Math.floor(i / 2) * 192, warn = i === 9 || i === 10; g.save(); g.translate(x, y); g.fillStyle = warn ? '#e8dcc0' : '#efe8d8'; g.fillRect(0, 0, 512, 192); g.fillStyle = warn ? '#a8401f' : '#1f4b40'; g.fillRect(0, 0, 512, 14); g.fillRect(0, 178, 512, 14); g.fillStyle = '#20282a'; g.textBaseline = 'middle'; g.font = '700 58px "Trebuchet MS", Verdana, sans-serif'; g.fillText(a, 30, 78, 452); g.font = '400 32px "Trebuchet MS", Verdana, sans-serif'; g.fillStyle = '#4a5355'; g.fillText(b, 30, 132, 452); g.globalAlpha = .07; for (let k = 0; k < 160; k++) { g.fillStyle = k % 2 ? '#000' : '#7a5a30'; g.fillRect(Math.random() * 512, Math.random() * 192, Math.random() * 60, 1.5); } g.restore(); }); });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; const m = new THREE.MeshStandardMaterial({ map: t, roughness: .7 }); m.name = 'signs'; m.userData.sign = true; return m;
}
export function signFace(i, w = .96, h = .36) { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let k = 0; k < 4; k++) u.setXY(k, (i % 2) * .5 + u.getX(k) * .5, 1 - (Math.floor(i / 2) + 1) / 6 + u.getY(k) / 6); return g; }
