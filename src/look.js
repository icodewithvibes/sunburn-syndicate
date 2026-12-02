// Character looks: Codex base-model layers composed per direction (falls back to a simple drawn figure while art loads).
export const SKINS = [0xffe0c4, 0xf2c6a0, 0xe0a878, 0xc68a5c, 0x9c6a44, 0x6e4a30, 0x4a3020];
export const HAIRC = [0x1a1410, 0x4a2e1a, 0x8a5a2a, 0xd8b060, 0xf0e0b0, 0xb03a2a, 0xff5fa8, 0x35d6e8, 0xe8e8e8];
export const CLOTH = [0xffffff, 0x222428, 0xe83a3a, 0x2f6fe8, 0xffd23a, 0x3fcf6a, 0xff7fbf, 0x35d6e8, 0xff8a2a, 0x8a4fd8, 0x7a5a3a, 0x6a7a4a];
export const OPTS = { body: ['Slim', 'Average', 'Broad'], hair: ['Bald', 'Buzz', 'Long', 'Bun', 'Mohawk', 'Curly'], hat: ['None', 'Cap', 'Sun hat', 'Visor'], glasses: ['None', 'Shades', 'Neon shades'], top: ['Tee', 'Tank', 'Hawaiian', 'Hoodie'], bottom: ['Shorts', 'Jeans', 'Skirt'] };
export function randomLook(r = Math.random, name) { const p = a => a[Math.floor(r() * a.length)]; return { name: name || 'Outlaw', body: (r() * 3) | 0, skin: (r() * SKINS.length) | 0, hair: (r() * 6) | 0, hairCol: (r() * HAIRC.length) | 0, hat: r() < 0.3 ? 1 + (r() * 3 | 0) : 0, glasses: r() < 0.4 ? 1 + (r() * 2 | 0) : 0, top: (r() * 4) | 0, topCol: (r() * CLOTH.length) | 0, bottom: (r() * 3) | 0, botCol: (r() * CLOTH.length) | 0, shoeCol: (r() * CLOTH.length) | 0, brand: null }; }
const hx = c => '#' + c.toString(16).padStart(6, '0');
// top-down figure, facing UP in texture (rotated in game). 64x64.
export function drawFigure(g, L, frame = 0, S = 64) {
  const s = S / 64, bw = [0.85, 1, 1.18][L.body]; g.save(); g.scale(s, s); g.translate(32, 34);
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(4, 5, 17 * bw, 13, 0, 0, 7); g.fill();
  const leg = frame === 1 ? 7 : frame === 2 ? -7 : 0; g.fillStyle = hx(CLOTH[L.botCol]); g.strokeStyle = '#1a1a22'; g.lineWidth = 2;
  for (const [sx, o] of [[-6, leg], [6, -leg]]) { g.beginPath(); g.roundRect(sx - 4, -2 - o, 8, 16, 4); g.fill(); g.stroke(); g.fillStyle = hx(CLOTH[L.shoeCol]); g.beginPath(); g.ellipse(sx, -6 - o, 4, 5, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = hx(CLOTH[L.botCol]); }
  g.fillStyle = hx(SKINS[L.skin]); for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(sx * 15 * bw, 2 + (sx * leg) / 2, 4, 7, 0, 0, 7); g.fill(); g.stroke(); }
  g.fillStyle = hx(CLOTH[L.topCol]); g.beginPath(); g.ellipse(0, 3, 14 * bw, 9, 0, 0, 7); g.fill(); g.stroke();
  if (L.top === 2) { g.fillStyle = 'rgba(255,255,255,.7)'; for (const [a, b] of [[-6, 0], [5, 4], [0, 8], [8, -2]]) { g.beginPath(); g.arc(a, b, 2.4, 0, 7); g.fill(); } }
  if (L.top === 3) { g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(0, 9, 8, 4, 0, 0, 7); g.fill(); }
  g.fillStyle = hx(SKINS[L.skin]); g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fill(); g.stroke();
  const hc = hx(HAIRC[L.hairCol]); g.fillStyle = hc;
  if (L.hair === 1) { g.globalAlpha = 0.6; g.beginPath(); g.arc(0, 1, 8.5, 0, 7); g.fill(); g.globalAlpha = 1; }
  if (L.hair === 2) { g.beginPath(); g.ellipse(0, 4, 10, 12, 0, 0, 7); g.fill(); g.stroke(); }
  if (L.hair === 3) { g.beginPath(); g.arc(0, 1, 9, 0, 7); g.fill(); g.beginPath(); g.arc(0, 8, 5, 0, 7); g.fill(); g.stroke(); }
  if (L.hair === 4) { g.fillRect(-2.5, -9, 5, 18); }
  if (L.hair === 5) { for (let k = 0; k < 8; k++) { g.beginPath(); g.arc(Math.cos(k) * 6, Math.sin(k) * 6 + 1, 4.5, 0, 7); g.fill(); } }
  if (L.hat) { g.fillStyle = L.hat === 2 ? '#e8d6a0' : hx(CLOTH[(L.topCol + 3) % CLOTH.length]); if (L.hat === 2) { g.beginPath(); g.arc(0, 1, 15, 0, 7); g.fill(); g.stroke(); } g.beginPath(); g.arc(0, 1, 9, 0, 7); g.fill(); g.stroke(); if (L.hat !== 2) { g.beginPath(); g.ellipse(0, -9, 7, 5, 0, Math.PI, 0); g.fill(); g.stroke(); } }
  if (L.glasses) { g.fillStyle = L.glasses === 2 ? '#ff4fa3' : '#111'; g.fillRect(-7, -8, 14, 3); }
  g.restore();
}
export function lookKey(L) { return 'ch_' + [L.body, L.skin, L.hair, L.hairCol, L.hat, L.glasses, L.top, L.topCol, L.bottom, L.botCol, L.shoeCol].join('_'); }
export function ensureLookTexture(scene, L) {
  const key = lookKey(L); if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, 192, 64), g = tex.getContext(); for (let f = 0; f < 3; f++) { g.save(); g.translate(f * 64, 0); drawFigure(g, L, f); g.restore(); tex.add(f, 0, f * 64, 0, 64, 64); } tex.refresh(); return key;
}
