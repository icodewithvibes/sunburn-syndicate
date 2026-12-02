// Procedural chunk baking (static world) + minimap base map.
import { T, L, NL, NN, TW, WORLD, rng, hash2, hex } from './util.js';
import { TER, isWaterT, DISTRICTS } from './world.js';
export const CH = 1024;
const pats = {}; let imgs = {};
export function setImages(o) { imgs = o; }
function mkPat(base, specks, seed, extra) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 256, 256); const r = rng(seed);
  for (const [col, n, sz] of specks) { g.fillStyle = col; for (let k = 0; k < n; k++) { const x = r() * 256, y = r() * 256, s = sz * (0.5 + r()); for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { g.beginPath(); g.ellipse(x + ox, y + oy, s, s * 0.7, r() * 3, 0, 7); g.fill(); } } }
  if (extra) extra(g, r); return c;
}
export function initPatterns() {
  const P = {
    [TER.SAND]: mkPat('#f2dca2', [['#e6c98a', 120, 3], ['#fff0c4', 90, 2], ['#d9b97a', 30, 1.5]], 1),
    [TER.GRASS]: mkPat('#78c257', [['#6ab24c', 140, 6], ['#8fd46a', 120, 4], ['#5ea343', 60, 2], ['#a6e07a', 40, 1.5]], 2),
    [TER.SWAMP]: mkPat('#5c8a46', [['#4f7a3a', 140, 7], ['#6f9c52', 90, 4], ['#3f6530', 60, 3]], 3),
    [TER.DESERT]: mkPat('#e3b874', [['#d6a862', 120, 5], ['#f0cb8c', 100, 3], ['#c4935a', 40, 2]], 4),
    [TER.FARM]: mkPat('#9cbc4a', [], 5, (g) => { for (let y = 0; y < 256; y += 16) { g.fillStyle = '#7f9e38'; g.fillRect(0, y, 256, 7); g.fillStyle = '#5f8a2a'; for (let x = 6; x < 256; x += 18) { g.beginPath(); g.arc(x + (y % 32 ? 9 : 0), y + 3, 4, 0, 7); g.fill(); } } }),
    [TER.CONC]: mkPat('#b9b6ad', [['#aeaba2', 100, 6], ['#c6c3ba', 80, 4], ['#9f9c94', 20, 2]], 6, (g) => { g.strokeStyle = 'rgba(0,0,0,.07)'; for (let k = 0; k <= 256; k += 64) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 256); g.moveTo(0, k); g.lineTo(256, k); g.stroke(); } }),
    [TER.RUNWAY]: mkPat('#4a4c52', [['#55575e', 100, 5], ['#404247', 60, 3]], 7),
    [TER.PARK]: mkPat('#6dbb52', [['#5fae46', 120, 6], ['#86cf68', 80, 3]], 8),
    asph: mkPat('#3b3d45', [['#44474f', 160, 3], ['#33353c', 120, 2], ['#4d5058', 30, 1]], 9),
    dirt: mkPat('#a7825a', [['#94714c', 120, 4], ['#b8936a', 80, 3]], 10),
    walk: mkPat('#cfcabd', [['#c2bdb0', 60, 4]], 11, (g) => { g.strokeStyle = 'rgba(0,0,0,.08)'; for (let k = 0; k <= 256; k += 32) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 256); g.moveTo(0, k); g.lineTo(256, k); g.stroke(); } }),
    wood: mkPat('#b98a5a', [], 12, (g, r) => { for (let y = 0; y < 256; y += 16) { g.fillStyle = r() < .5 ? '#a97a4c' : '#c4966a'; g.fillRect(0, y, 256, 15); g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(0, y + 15, 256, 1); for (let x = (r() * 64) | 0; x < 256; x += 64) g.fillRect(x, y, 1, 16); } }),
    tile: mkPat('#e9e4da', [], 13, (g) => { for (let y = 0; y < 256; y += 32) for (let x = 0; x < 256; x += 32) { g.fillStyle = ((x + y) / 32) % 2 ? '#ddd6c8' : '#f2eee6'; g.fillRect(x, y, 32, 32); } }),
    checker: mkPat('#222', [], 14, (g) => { for (let y = 0; y < 256; y += 32) for (let x = 0; x < 256; x += 32) { g.fillStyle = ((x + y) / 32) % 2 ? '#1d1d24' : '#e8e8e8'; g.fillRect(x, y, 32, 32); } }),
    carpet: mkPat('#7a2f4f', [['#6a2443', 200, 3], ['#8c3a5e', 100, 2]], 15),
    water: mkPat('#1d64aa', [], 16, (g, r) => { g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 2; for (let k = 0; k < 40; k++) { const x = r() * 256, y = r() * 256, w = 10 + r() * 22; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - 4, x + w, y); g.stroke(); } g.fillStyle = 'rgba(255,255,255,.25)'; for (let k = 0; k < 18; k++) g.fillRect(r() * 256, r() * 256, 2, 2); }),
  };
  const g = document.createElement('canvas').getContext('2d'); for (const k in P) pats[k] = g.createPattern(P[k], 'repeat');
  pats.canvases = P; return P;
}
export const patOf = k => pats[k];
const LAYER = [TER.SWAMP, TER.DESERT, TER.FARM, TER.GRASS, TER.PARK, TER.CONC, TER.RUNWAY];
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function shade(c, f) { const r = Math.min(255, Math.max(0, ((c >> 16) & 255) * f)), gg = Math.min(255, Math.max(0, ((c >> 8) & 255) * f)), b = Math.min(255, Math.max(0, (c & 255) * f)); return `rgb(${r | 0},${gg | 0},${b | 0})`; }

export function drawChunk(g, w, cx, cy, noProps) { // noProps: ground-only bake for the 3D view (props are real 3D there)
  const ox = cx * CH, oy = cy * CH, tx0 = cx * 16 - 1, ty0 = cy * 16 - 1, tx1 = tx0 + 18, ty1 = ty0 + 18;
  g.setTransform(1, 0, 0, 1, -ox, -oy); g.clearRect(ox, oy, CH, CH);
  const ter = (tx, ty) => (tx < 0 || ty < 0 || tx >= TW || ty >= TW) ? TER.DEEP : w.ter[ty * TW + tx];
  // 1 water depth tint
  for (let ty = ty0; ty < ty1; ty++) for (let tx = tx0; tx < tx1; tx++) { const t = ter(tx, ty); if (!isWaterT(t)) continue; const sd = (tx < 0 || ty < 0 || tx >= TW || ty >= TW) ? 255 : w.sea[ty * TW + tx];
    if (t === TER.MUD) g.fillStyle = 'rgba(64,96,58,.88)'; else { const k = Math.min(1, sd / 110); g.fillStyle = `rgba(${(70 - 50 * k) | 0},${(214 - 120 * k) | 0},${(222 - 50 * k) | 0},${0.62 + 0.2 * k})`; }
    g.fillRect(tx * T, ty * T, T, T);
    if (t === TER.REEF) { const r = rng(tx * 31 + ty * 977); if (r() < 0.45) { const cx = tx * T + 10 + r() * 44, cy = ty * T + 10 + r() * 44; g.fillStyle = ['rgba(200,90,120,.32)', 'rgba(210,140,70,.3)', 'rgba(120,80,170,.3)', 'rgba(40,110,80,.35)'][(r() * 4) | 0]; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(cx + (r() - 0.5) * 14, cy + (r() - 0.5) * 14, 2 + r() * 3, 0, 7); g.fill(); } } }
    if (t === TER.MUD && hash2(tx, ty, 4) < 0.35) { g.fillStyle = '#4c8f3c'; g.beginPath(); g.arc(tx * T + 20 + hash2(tx, ty, 5) * 24, ty * T + 30, 9, 0.4, 6); g.fill(); }
  }
  // 2 foam + sand base
  g.fillStyle = 'rgba(255,255,255,.55)'; for (let ty = ty0; ty < ty1; ty++) for (let tx = tx0; tx < tx1; tx++) { const t = ter(tx, ty); if (!isWaterT(t)) { rr(g, tx * T - 9, ty * T - 9, T + 18, T + 18, 26); g.fill(); } }
  g.fillStyle = pats[TER.SAND]; for (let ty = ty0; ty < ty1; ty++) for (let tx = tx0; tx < tx1; tx++) { const t = ter(tx, ty); if (!isWaterT(t)) { rr(g, tx * T - 3, ty * T - 3, T + 6, T + 6, 22); g.fill(); } }
  for (const lt of LAYER) { g.fillStyle = pats[lt]; for (let ty = ty0; ty < ty1; ty++) for (let tx = tx0; tx < tx1; tx++) if (ter(tx, ty) === lt) { rr(g, tx * T - 4, ty * T - 4, T + 8, T + 8, 18); g.fill(); } }
  // runway markings
  for (const lm of w.landmarks) if (lm.id === 'runway' && Math.abs(lm.x - ox - 512) < 4000 && Math.abs(lm.y - oy - 512) < 1500) { g.fillStyle = '#f4f4f4'; for (let x = 120 * T + 200; x < 204 * T - 200; x += 260) g.fillRect(x, 38 * T - 6, 140, 12); for (const ex of [120 * T + 30, 204 * T - 130]) for (let k = 0; k < 8; k++) g.fillRect(ex, 34 * T + 40 + k * 58, 100, 26); g.fillStyle = '#ffd23a'; g.fillRect(120 * T, 34 * T + 6, 84 * T, 5); g.fillRect(120 * T, 42 * T - 11, 84 * T, 5); }
  // 3 roads
  const i0 = Math.floor(ox / L) - 1, j0 = Math.floor(oy / L) - 1, i1 = i0 + 4, j1 = j0 + 4;
  const segs = []; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const h = w.hasH(i, j), v = w.hasV(i, j); if (h) segs.push([i * L, j * L, (i + 1) * L, j * L, h, w.HB[j * NN + i]]); if (v) segs.push([i * L, j * L, i * L, (j + 1) * L, v, w.VB[j * NN + i]]); }
  const rect = (s, half, ext) => { const [x0, y0, x1, y1] = s; if (y0 === y1) return [x0 - ext, y0 - half, x1 - x0 + ext * 2, half * 2]; return [x0 - half, y0 - ext, half * 2, y1 - y0 + ext * 2]; };
  for (const s of segs) if (s[5]) { const [x, y, ww, hh] = rect(s, 78, 0); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 14, y + 18, ww, hh); g.fillStyle = '#8b8f98'; g.fillRect(x, y, ww, hh); g.fillStyle = '#5c6068'; if (s[1] === s[3]) { for (let k = x; k < x + ww; k += 128) g.fillRect(k, y + hh, 22, 30); } else for (let k = y; k < y + hh; k += 128) g.fillRect(x + ww, k, 30, 22); }
  for (const s of segs) if (s[4] !== 3 && !s[5]) { const [x, y, ww, hh] = rect(s, 86, 86); g.fillStyle = pats.walk; g.fillRect(x, y, ww, hh); g.fillStyle = '#9d988c'; }
  for (const s of segs) { const [x, y, ww, hh] = rect(s, s[4] === 3 ? 44 : 64, s[4] === 3 ? 44 : 64); g.fillStyle = s[4] === 3 ? pats.dirt : pats.asph; if (s[4] === 3) { rr(g, x, y, ww, hh, 30); g.fill(); } else g.fillRect(x, y, ww, hh); }
  for (const s of segs) { if (s[4] === 3) continue; const [x0, y0, x1, y1, ty] = s, hz = y0 === y1, a = hz ? x0 : y0, b = hz ? x1 : y1, deg0 = w.deg(Math.round(x0 / L), Math.round(y0 / L)) > 2, deg1 = w.deg(Math.round(x1 / L), Math.round(y1 / L)) > 2, st = a + (deg0 ? 96 : 0), en = b - (deg1 ? 96 : 0);
    if (ty === 2) { g.fillStyle = '#ffcf3a'; if (hz) { g.fillRect(st, y0 - 5, en - st, 3); g.fillRect(st, y0 + 2, en - st, 3); } else { g.fillRect(x0 - 5, st, 3, en - st); g.fillRect(x0 + 2, st, 3, en - st); } g.fillStyle = 'rgba(255,255,255,.85)'; if (hz) { g.fillRect(st, y0 - 60, en - st, 3); g.fillRect(st, y0 + 57, en - st, 3); } else { g.fillRect(x0 - 60, st, 3, en - st); g.fillRect(x0 + 57, st, 3, en - st); } }
    else { g.fillStyle = 'rgba(255,255,255,.8)'; for (let k = st + 10; k < en - 30; k += 56) hz ? g.fillRect(k, y0 - 2, 30, 4) : g.fillRect(x0 - 2, k, 4, 30); }
    if (s[5]) { g.fillStyle = '#dadde2'; if (hz) { g.fillRect(x0, y0 - 80, x1 - x0, 8); g.fillRect(x0, y0 + 72, x1 - x0, 8); } else { g.fillRect(x0 - 80, y0, 8, y1 - y0); g.fillRect(x0 + 72, y0, 8, y1 - y0); } }
    g.fillStyle = 'rgba(255,255,255,.75)'; for (const [nx, ny, dg, dir] of [[x0, y0, deg0, 1], [x1, y1, deg1, -1]]) if (dg) for (let k = -54; k <= 54; k += 18) hz ? g.fillRect(nx + dir * 70, ny + k, 18, 9) : g.fillRect(nx + k, ny + dir * 70, 9, 18);
  }
  // 4 blocks + buildings
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (i < 0 || j < 0 || i >= NL || j >= NL) continue; const blk = w.blocks[j * NL + i]; if (!blk) continue; drawBlock(g, w, blk); }
  // 5 props
  if (!noProps) drawProps(g, w, ox, oy);
  else { g.fillStyle = 'rgba(20,40,30,.22)'; for (let ty = oy / T; ty < oy / T + 16; ty++) for (let tx = ox / T; tx < ox / T + 16; tx++) { const p = propShadow(w, tx, ty); if (p) { g.beginPath(); g.ellipse(p[0] + 10, p[1] + 8, p[2], p[2] * 0.75, 0, 0, 7); g.fill(); } } }
  g.setTransform(1, 0, 0, 1, 0, 0);
}
function drawBlock(g, w, blk) {
  const x0 = blk.i * L + 84, y0 = blk.j * L + 84, S = 344, r = rng(blk.i * 131 + blk.j * 71);
  if (blk.id === 'down' || blk.id === 'beach') { g.fillStyle = blk.park ? pats[TER.PARK] : pats[TER.CONC]; g.fillRect(x0 - 16, y0 - 16, S + 32, S + 32); }
  if (blk.park) { g.strokeStyle = '#e8dcc0'; g.lineWidth = 18; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + S, y0 + S); g.moveTo(x0 + S, y0); g.lineTo(x0, y0 + S); g.stroke(); g.fillStyle = '#7fd0e8'; g.beginPath(); g.arc(x0 + S / 2, y0 + S / 2, 44, 0, 7); g.fill(); g.strokeStyle = '#ddd'; g.lineWidth = 6; g.stroke(); for (let k = 0; k < 9; k++) tree(g, x0 + 30 + r() * (S - 60), y0 + 30 + r() * (S - 60), 26 + r() * 10, r); }
  if (blk.cont) for (const c of blk.cont) { const { x, y, w: cw, h: chh } = c; g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x + 8, y + 8, cw, chh); g.fillStyle = hex(c.col); g.fillRect(x, y, cw, chh); g.fillStyle = 'rgba(0,0,0,.18)'; for (let k = 6; k < cw; k += 8) g.fillRect(x + k, y, 3, chh); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x, y, cw, 3); }
  for (const b of blk.lots) drawBuilding(g, b, r);
}
function tree(g, x, y, s, r) { g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.arc(x + s * 0.4, y + s * 0.4, s, 0, 7); g.fill(); g.fillStyle = '#3f8f3a'; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); g.fillStyle = '#56ad49'; g.beginPath(); g.arc(x - s * 0.25, y - s * 0.25, s * 0.65, 0, 7); g.fill(); g.fillStyle = '#7fcf62'; g.beginPath(); g.arc(x - s * 0.4, y - s * 0.4, s * 0.3, 0, 7); g.fill(); g.strokeStyle = 'rgba(20,50,20,.6)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, s, 0, 7); g.stroke(); }
function palm(g, x, y, s, r) { const im = imgs.palm; g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(x + s * 0.5, y + s * 0.5, s * 0.8, s * 0.7, 0, 0, 7); g.fill(); if (im) { g.save(); g.translate(x, y); g.rotate(r() * 6.28); g.drawImage(im, -s, -s, s * 2, s * 2); g.restore(); return; } g.strokeStyle = '#2f7d2f'; g.lineWidth = s * 0.28; g.lineCap = 'round'; for (let k = 0; k < 7; k++) { const a = k / 7 * 6.28 + r(); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * s * 0.6, y + Math.sin(a) * s * 0.6 - 6, x + Math.cos(a) * s, y + Math.sin(a) * s); g.stroke(); } g.fillStyle = '#7a5530'; g.beginPath(); g.arc(x, y, s * 0.14, 0, 7); g.fill(); }
export function drawBuilding(g, b, r) {
  const { x, y, w, h, ht, kind } = b, c = b.col, sh = 14 + ht * 46;
  if (kind === 'house' && b.pool) { const px = x + w + 6 < b.blk.i * L + 84 + 344 - 60 ? x + w + 8 : x - 64, py = y + 20; g.fillStyle = '#f4f1ea'; rr(g, px - 4, py - 4, 60, 76, 10); g.fill(); g.fillStyle = '#39c6e8'; rr(g, px, py, 52, 68, 8); g.fill(); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(px + 8, py + 10, 18, 3); }
  g.fillStyle = 'rgba(10,20,40,.28)'; g.beginPath(); g.moveTo(x + w, y); g.lineTo(x + w + sh, y + sh); g.lineTo(x + w + sh, y + h + sh); g.lineTo(x + sh, y + h + sh); g.lineTo(x, y + h); g.lineTo(x + w, y + h); g.fill();
  g.fillStyle = shade(c, 0.7); g.fillRect(x, y, w, h); g.fillStyle = hex(c); g.fillRect(x + 4, y + 4, w - 8, h - 8);
  const lt = shade(c, 1.12), dk = shade(c, 0.85);
  if (kind === 'house' || kind === 'shack' || kind === 'barn') { g.fillStyle = dk; g.beginPath(); g.moveTo(x + 4, y + h - 4); g.lineTo(x + w / 2, y + h / 2); g.lineTo(x + w - 4, y + h - 4); g.fill(); g.beginPath(); g.moveTo(x + w - 4, y + 4); g.lineTo(x + w / 2 + (w > h ? (w - h) / 2 : 0), y + h / 2); g.lineTo(x + w - 4, y + h - 4); g.fill(); g.fillStyle = lt; g.beginPath(); g.moveTo(x + 4, y + 4); g.lineTo(x + w - 4, y + 4); g.lineTo(x + w / 2 + (w > h ? (w - h) / 2 : 0), y + h / 2); g.lineTo(x + w / 2 - (w > h ? (w - h) / 2 : 0), y + h / 2); g.fill(); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + w / 2 - (w > h ? (w - h) / 2 : 0), y + h / 2); g.lineTo(x + w / 2 + (w > h ? (w - h) / 2 : 0), y + h / 2); g.stroke(); }
  else if (kind === 'warehouse' || kind === 'hangar') { g.fillStyle = 'rgba(0,0,0,.12)'; for (let k = x + 10; k < x + w - 6; k += 14) g.fillRect(k, y + 4, 5, h - 8); g.fillStyle = 'rgba(255,255,255,.35)'; for (let k = 0; k < 3; k++) g.fillRect(x + 20 + k * (w - 40) / 3, y + h / 2 - 12, 30, 24); }
  else if (kind === 'trailer') { g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x + 6, y + 6, w - 12, 6); g.fillStyle = 'rgba(0,0,0,.15)'; for (let k = x + 8; k < x + w - 8; k += 10) g.fillRect(k, y + 14, 4, h - 20); }
  else { // flat roofs
    g.fillStyle = lt; g.fillRect(x + 12, y + 12, w - 24, h - 24); g.fillStyle = hex(c); g.fillRect(x + 16, y + 16, w - 32, h - 32); const rnd = rng((b.seed * 1e6) | 0);
    if (kind === 'hotel' && w > 200) { g.fillStyle = '#e8e2d4'; g.fillRect(x + w / 2 - 70, y + h / 2 - 50, 140, 100); g.fillStyle = '#35c8ec'; rr(g, x + w / 2 - 55, y + h / 2 - 35, 110, 70, 14); g.fill(); }
    else if (kind === 'tower') { g.fillStyle = '#5b5f6a'; g.beginPath(); g.arc(x + w / 2, y + h / 2, 52, 0, 7); g.fill(); g.strokeStyle = '#ffd23a'; g.lineWidth = 6; g.stroke(); g.fillStyle = '#fff'; g.font = 'bold 56px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', x + w / 2, y + h / 2 + 3); }
    for (let k = 0; k < 2 + w * h / 12000; k++) { const ax = x + 24 + rnd() * (w - 70), ay = y + 24 + rnd() * (h - 60); if (kind === 'tower' && Math.abs(ax - x - w / 2) < 70 && Math.abs(ay - y - h / 2) < 70) continue; g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(ax + 5, ay + 5, 26, 20); g.fillStyle = '#d5d8dc'; g.fillRect(ax, ay, 26, 20); g.fillStyle = '#9aa0a8'; g.beginPath(); g.arc(ax + 13, ay + 10, 7, 0, 7); g.fill(); }
  }
  if (b.enter) { const d = b.door; g.fillStyle = b.poi ? '#ffcf3a' : '#7a4a2a'; if (d.side === 'S') g.fillRect(x + w / 2 - 26, y + h - 8, 52, 8); else if (d.side === 'N') g.fillRect(x + w / 2 - 26, y, 52, 8); else if (d.side === 'W') g.fillRect(x, y + h / 2 - 26, 8, 52); else g.fillRect(x + w - 8, y + h / 2 - 26, 8, 52); }
  if (b.poi) { const d = b.door; g.font = 'bold 15px Rubik, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const tw = g.measureText(b.poi.name).width + 16, sx = x + w / 2, sy = d.side === 'N' ? y + 22 : d.side === 'S' ? y + h - 24 : y + h / 2; g.fillStyle = 'rgba(15,20,40,.78)'; rr(g, sx - tw / 2, sy - 12, tw, 24, 8); g.fill(); g.fillStyle = '#fff'; g.fillText(b.poi.name, sx, sy + 1); }
}
function drawProps(g, w, ox, oy) {
  for (let ty = oy / T; ty < oy / T + 16; ty++) for (let tx = ox / T; tx < ox / T + 16; tx++) {
    const t = w.ter[ty * TW + tx], hsh = hash2(tx, ty, 77); if (t === undefined || isWaterT(t)) continue;
    const x = tx * T + 32 + (hash2(tx, ty, 78) - 0.5) * 40, y = ty * T + 32 + (hash2(tx, ty, 79) - 0.5) * 40;
    if (w.roadAt(x, y) || w.roadAt(x + 30, y) || w.roadAt(x, y + 30) || w.roadAt(x - 30, y) || w.roadAt(x, y - 30) || w.buildingAt(x, y) || w.buildingAt(x + 26, y + 26) || w.buildingAt(x - 26, y - 26)) continue;
    const blk = w.blocks[Math.floor(y / L) * NL + Math.floor(x / L)]; const d = w.district(x, y), id = d ? d.id : '';
    if (blk && (blk.id === 'down') && !blk.park) { if (hsh < 0.08) palm(g, x, y, 30, rng(tx * 9 + ty)); continue; }
    const r = rng(tx * 13 + ty * 7);
    if (t === TER.SAND) { if (id === 'beach' || id === 'keys') { if (hsh < 0.1) { g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.arc(x + 8, y + 8, 26, 0, 7); g.fill(); const cols = ['#ff4f7a', '#ffd23a', '#35c6ff', '#7cff6a']; for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#fff' : cols[(hsh * 40 | 0) % 4]; g.beginPath(); g.moveTo(x, y); g.arc(x, y, 26, k * 0.785, (k + 1) * 0.785); g.fill(); } } else if (hsh < 0.16) { g.fillStyle = ['#ff7fbf', '#5fd3ff', '#ffe066'][(hsh * 100 | 0) % 3]; g.save(); g.translate(x, y); g.rotate(hsh * 9); g.fillRect(-12, -24, 24, 48); g.restore(); } else if (hsh < 0.22) palm(g, x, y, 36, r); } else if (hsh < 0.08) palm(g, x, y, 34, r); }
    else if (t === TER.GRASS || t === TER.PARK) { if (hsh < (id === 'sub' ? 0.1 : 0.14)) (id === 'beach' || id === 'keys' || id === 'sub' || hsh < 0.05) ? palm(g, x, y, 32 + r() * 8, r) : tree(g, x, y, 22 + r() * 12, r); else if (hsh < 0.2) { g.fillStyle = '#4f9a3e'; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); g.fillStyle = ['#ff6fa0', '#ffd23a', '#fff'][(hsh * 300 | 0) % 3]; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x - 6 + r() * 12, y - 6 + r() * 12, 2.5, 0, 7); g.fill(); } } }
    else if (t === TER.SWAMP) { if (hsh < 0.22) { tree(g, x, y, 26 + r() * 16, r); g.strokeStyle = 'rgba(200,210,190,.45)'; g.lineWidth = 2; for (let k = 0; k < 5; k++) { const a = r() * 6.28; g.beginPath(); g.moveTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14); g.lineTo(x + Math.cos(a) * 22, y + Math.sin(a) * 22 + 10); g.stroke(); } } else if (hsh < 0.32) { g.strokeStyle = '#3e6b2a'; g.lineWidth = 3; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(x, y); g.lineTo(x - 10 + r() * 20, y - 16 - r() * 8); g.stroke(); } } }
    else if (t === TER.DESERT) { if (hsh < 0.06) { g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x - 4, y - 14, 18, 36); g.fillStyle = '#4f9a4a'; rr(g, x - 9, y - 20, 18, 40, 9); g.fill(); rr(g, x - 24, y - 6, 14, 22, 7); g.fill(); rr(g, x + 10, y - 14, 14, 20, 7); g.fill(); g.strokeStyle = '#2f6a2a'; g.lineWidth = 2; g.stroke(); } else if (hsh < 0.12) { g.fillStyle = '#b89060'; g.beginPath(); g.arc(x, y, 8 + r() * 8, 0, 7); g.fill(); g.fillStyle = '#9a7a50'; g.beginPath(); g.arc(x + 4, y + 3, 5, 0, 7); g.fill(); } else if (hsh < 0.16) { g.strokeStyle = '#a08a50'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 12, 0, 7); g.stroke(); } }
    else if (t === TER.FARM && hsh < 0.04) tree(g, x, y, 20, r);
    else if (t === TER.CONC && id === 'docks' && hsh < 0.03) { g.fillStyle = '#7a5a3a'; g.fillRect(x - 20, y - 20, 40, 40); g.strokeStyle = '#5a3a1a'; g.lineWidth = 3; g.strokeRect(x - 20, y - 20, 40, 40); g.beginPath(); g.moveTo(x - 20, y - 20); g.lineTo(x + 20, y + 20); g.stroke(); }
  }
}
let _propFor = null; export function setPropFor(f) { _propFor = f; }
function propShadow(w, tx, ty) { if (!_propFor || tx >= TW || ty >= TW) return null; const p = _propFor(w, tx, ty); if (!p || p.kind === 'lamp') return null; return [p.x, p.y, p.kind === 'palm' ? 34 : p.kind === 'umbrella' ? 30 : p.kind === 'cactus' ? 12 : 40]; }
// minimap: 2px per tile
export function makeBaseMap(w) {
  const S = 2, c = document.createElement('canvas'); c.width = c.height = TW * S; const g = c.getContext('2d'); const img = g.createImageData(TW * S, TW * S);
  const COL = { 0: [26, 95, 168], 1: [64, 196, 214], 2: [240, 218, 160], 3: [120, 190, 90], 4: [88, 135, 70], 5: [70, 105, 65], 6: [225, 185, 120], 7: [160, 190, 80], 8: [180, 178, 170], 9: [80, 82, 88], 10: [110, 185, 85], 11: [60, 170, 200] };
  for (let ty = 0; ty < TW; ty++) for (let tx = 0; tx < TW; tx++) { const t = w.ter[ty * TW + tx], col = COL[t], dk = t === 0 ? Math.max(0.6, 1 - w.sea[ty * TW + tx] / 300) : 1; for (let k = 0; k < 4; k++) { const p = ((ty * S + (k >> 1)) * TW * S + tx * S + (k & 1)) * 4; img.data[p] = col[0] * dk; img.data[p + 1] = col[1] * dk; img.data[p + 2] = col[2] * dk; img.data[p + 3] = 255; } }
  g.putImageData(img, 0, 0); const sc = S / T;
  g.fillStyle = 'rgba(70,70,80,.55)'; for (const b of w.buildings) g.fillRect(b.x * sc, b.y * sc, b.w * sc, b.h * sc);
  g.lineCap = 'square'; for (const [A, hz] of [[w.H, 1], [w.V, 0]]) for (let j = 0; j < NN; j++) for (let i = 0; i < NN; i++) { const t = A[j * NN + i]; if (!t) continue; g.strokeStyle = t === 2 ? '#ffd86a' : t === 3 ? '#b89468' : '#f4f4f4'; g.lineWidth = t === 2 ? 3 : 2; g.beginPath(); g.moveTo(i * L * sc, j * L * sc); g.lineTo((i + hz) * L * sc, (j + 1 - hz) * L * sc); g.stroke(); }
  return c;
}
