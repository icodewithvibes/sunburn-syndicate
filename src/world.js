// Seeded world generator: same world on every machine.
import { T, L, NL, NN, TW, WORLD, rng, hash2, fbm, clamp } from './util.js';
export const TER = { DEEP: 0, SHAL: 1, SAND: 2, GRASS: 3, SWAMP: 4, MUD: 5, DESERT: 6, FARM: 7, CONC: 8, RUNWAY: 9, PARK: 10, REEF: 11 };
export const isWaterT = t => t === 0 || t === 1 || t === 5 || t === 11;
export const DISTRICTS = [
  { id: 'desert', name: 'Lot Rent Mesa', r: [8, 8, 112, 112], col: '#e3b874' },
  { id: 'air', name: 'Puddlejump Field', r: [112, 8, 208, 72], col: '#9fb0a0' },
  { id: 'base', name: 'Fort Overbudget', r: [208, 8, 304, 80], col: '#7d8a5a' },
  { id: 'farm', name: 'Orangegrief Acres', r: [8, 112, 112, 192], col: '#b4cf5a' },
  { id: 'sub', name: 'Cul-de-Sac Shores', r: [112, 72, 208, 200], col: '#8fd27a' },
  { id: 'down', name: 'Concrete Grove', r: [208, 80, 304, 200], col: '#a6a6b4' },
  { id: 'swamp', name: 'The Soggy Bottoms', r: [0, 192, 152, 300], col: '#5c8a46' },
  { id: 'docks', name: 'Rustwater Port', r: [152, 200, 304, 300], col: '#b08a6a' },
  { id: 'beach', name: 'Lido Lux', r: [306, 24, 380, 282], col: '#ff7fbf' },
  { id: 'keys', name: 'The Hangover Keys', r: [0, 300, 300, 400], col: '#5fd3c8' },
];
const ISLANDS = [[216, 304, 11], [176, 304, 10], [176, 328, 10], [128, 328, 11], [128, 352, 10], [88, 352, 10], [88, 378, 13], [252, 334, 7], [56, 326, 6], [206, 362, 8], [300, 372, 5]];
const HW = [
  [[1, 1], [37, 1]], [[1, 10], [37, 10]], [[2, 25], [37, 25]], [[14, 1], [14, 36]], [[26, 1], [26, 36]], [[37, 1], [37, 36]],
  [[37, 12], [40, 12]], [[37, 22], [40, 22]], [[37, 32], [40, 32]], [[6, 1], [6, 25]], [[19, 25], [19, 36]],
  [[27, 36], [27, 38], [22, 38], [22, 41], [16, 41], [16, 44], [11, 44], [11, 47]],
  [[22, 38], [22, 37]], [[31, 36], [31, 41], [32, 41]], [[26, 45], [26, 44]],
];
const DIRT = [[[4, 14], [4, 24]], [[8, 14], [8, 24]], [[12, 14], [12, 24]], [[1, 18], [14, 18]], [[1, 22], [14, 22]], [[8, 25], [8, 35]], [[2, 30], [19, 30]], [[4, 34], [14, 34]], [[3, 4], [9, 4]], [[3, 7], [9, 7]], [[9, 4], [9, 9]], [[3, 4], [3, 9]], [[3, 9], [9, 9]], [[5, 13], [5, 10]]];

export class World {
  constructor(seed = 1337) {
    this.seed = seed; this.size = WORLD; const r = this.r = rng(seed);
    this.ter = new Uint8Array(TW * TW); this.dis = new Uint8Array(TW * TW); this.sea = new Uint8Array(TW * TW);
    this.H = new Uint8Array(NN * NN); this.V = new Uint8Array(NN * NN); this.HB = new Uint8Array(NN * NN); this.VB = new Uint8Array(NN * NN);
    this.blocks = new Array(NL * NL); this.cols = Array.from({ length: NL * NL }, () => []);
    this.pois = []; this.buildings = []; this.landmarks = [];
    this.genTerrain(); this.genRoads(); this.genBuildings(); this.genLandmarks();
  }
  districtAtTile(tx, ty) { for (let i = 0; i < DISTRICTS.length; i++) { const d = DISTRICTS[i].r; if (tx >= d[0] && tx < d[2] && ty >= d[1] && ty < d[3]) return i + 1; } return 0; }
  landTile(tx, ty) {
    const n = (fbm(tx * 0.06, ty * 0.06, 1) - 0.5) * 12;
    if (tx > 4 + n * 0.4 && ty > 4 + n * 0.3) {
      const southC = tx < 152 ? 292 + (fbm(tx * 0.09, ty * 0.09, 3) - 0.5) * 26 : 296 + n * 0.5;
      if (tx < 301 + n * 0.5 && ty < southC) {
        if ((tx - 150) ** 2 + (ty - 132) ** 2 < 42 + n * 3) return false; // suburb lake
        if (tx >= 234 && tx < 242 && ty > 278) return false; // dock slip
        if (tx >= 262 && tx < 270 && ty > 280) return false;
        return true;
      }
    }
    if (tx > 314 + n * 0.3 && tx < 358 + n * 0.4 && ty > 28 + n && ty < 268 + n) return true; // barrier island
    for (const [cx, cy, rr] of ISLANDS) if ((tx - cx) ** 2 + (ty - cy) ** 2 < (rr + n * 0.25) ** 2) return true;
    return false;
  }
  genTerrain() {
    const { ter, dis } = this; const land = new Uint8Array(TW * TW);
    for (let ty = 0; ty < TW; ty++) for (let tx = 0; tx < TW; tx++) { const i = ty * TW + tx; land[i] = this.landTile(tx, ty) ? 1 : 0; dis[i] = this.districtAtTile(tx, ty); }
    // distance to land (water) and to water (land), up to 14
    const dist = new Uint8Array(TW * TW).fill(255); const q = [];
    for (let i = 0; i < TW * TW; i++) { const x = i % TW, y = (i / TW) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < TW && ny < TW && land[ny * TW + nx] !== land[i]) { dist[i] = 1; q.push(i); break; } } }
    for (let h = 0; h < q.length; h++) { const i = q[h], x = i % TW, y = (i / TW) | 0, dd = dist[i]; if (dd >= 30) continue; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= TW || ny >= TW) continue; const j = ny * TW + nx; if (land[j] === land[i] && dist[j] > dd + 1) { dist[j] = dd + 1; q.push(j); } } }
    for (let ty = 0; ty < TW; ty++) for (let tx = 0; tx < TW; tx++) {
      const i = ty * TW + tx, d = DISTRICTS[dis[i] - 1], id = d ? d.id : 'sea', dd = dist[i];
      if (!land[i]) { this.sea[i] = Math.min(255, dd * 8); const reef = fbm(tx * 0.07, ty * 0.07, 9) > 0.6; ter[i] = dd <= 2 ? TER.SHAL : (dd < 12 && reef) ? TER.REEF : TER.DEEP; if (id === 'swamp' && dd < 6) ter[i] = TER.MUD; continue; }
      let t = TER.GRASS; const nz = fbm(tx * 0.08, ty * 0.08, 5);
      if (id === 'desert') t = nz > 0.62 ? TER.SAND : TER.DESERT;
      else if (id === 'farm') t = nz > 0.66 ? TER.GRASS : TER.FARM;
      else if (id === 'swamp') t = nz > 0.56 ? TER.MUD : TER.SWAMP;
      else if (id === 'docks' || id === 'base') t = nz > 0.6 ? TER.GRASS : TER.CONC;
      else if (id === 'beach') t = tx >= 340 ? TER.SAND : TER.GRASS;
      else if (id === 'keys') t = dd <= 3 ? TER.SAND : TER.GRASS;
      else if (id === 'down') t = TER.CONC;
      if (id === 'air' && ty >= 34 && ty < 42 && tx >= 120 && tx < 204) t = TER.RUNWAY;
      if (id === 'air' && ty >= 22 && ty < 30 && tx >= 150 && tx < 200) t = TER.CONC;
      if (dd <= 2 && t !== TER.CONC && t !== TER.MUD && id !== 'swamp') t = TER.SAND;
      ter[i] = t;
    }
  }
  ter_(x, y) { const tx = (x / T) | 0, ty = (y / T) | 0; if (tx < 0 || ty < 0 || tx >= TW || ty >= TW) return TER.DEEP; return this.ter[ty * TW + tx]; }
  district(x, y) { const tx = (x / T) | 0, ty = (y / T) | 0; if (tx < 0 || ty < 0 || tx >= TW || ty >= TW) return null; const d = this.dis[ty * TW + tx]; return d ? DISTRICTS[d - 1] : null; }
  setPath(pts, type) { for (let k = 0; k < pts.length - 1; k++) { let [i0, j0] = pts[k], [i1, j1] = pts[k + 1]; if (j0 === j1) { for (let i = Math.min(i0, i1); i < Math.max(i0, i1); i++) this.H[j0 * NN + i] = Math.max(this.H[j0 * NN + i], type); } else for (let j = Math.min(j0, j1); j < Math.max(j0, j1); j++) this.V[j * NN + i0] = Math.max(this.V[j * NN + i0], type); } }
  fillGrid(i0, j0, i1, j1, type, rem) { const r = this.r; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (i < i1 && r() >= rem) this.H[j * NN + i] = this.H[j * NN + i] || type; if (j < j1 && r() >= rem) this.V[j * NN + i] = this.V[j * NN + i] || type; } }
  genRoads() {
    this.fillGrid(26, 10, 37, 25, 1, 0); this.fillGrid(14, 9, 26, 25, 1, 0.12); this.fillGrid(19, 26, 37, 36, 1, 0.18); this.fillGrid(27, 2, 36, 9, 1, 0.35); this.fillGrid(15, 2, 25, 4, 1, 0.3);
    for (let j = 4; j <= 33; j++) { this.H[j * NN + 40] = 1; this.H[j * NN + 41] = 1; } this.setPath([[40, 4], [40, 33]], 1); this.setPath([[42, 4], [42, 33]], 1); this.setPath([[41, 4], [41, 33]], 1);
    for (const p of HW) this.setPath(p, 2); for (const p of DIRT) this.setPath(p, 3);
    const nodeWater = (i, j) => isWaterT(this.ter_(i * L, j * L));
    for (let j = 0; j < NN; j++) for (let i = 0; i < NN; i++) {
      const k = j * NN + i;
      for (const [A, B, di, dj] of [[this.H, this.HB, 1, 0], [this.V, this.VB, 0, 1]]) {
        if (!A[k]) continue; if (i + di > NL || j + dj > NL) { A[k] = 0; continue; }
        let wet = 0; for (let s = 0; s <= 8; s++) if (isWaterT(this.ter_((i + di * s / 8) * L, (j + dj * s / 8) * L))) wet++;
        if (wet && A[k] !== 2 && (nodeWater(i, j) || nodeWater(i + di, j + dj)) && A[k] !== 3) { if (wet > 4) { A[k] = 0; continue; } }
        if (wet) B[k] = 1;
      }
    }
  }
  hasH(i, j) { return i >= 0 && j >= 0 && i < NL && j <= NL ? this.H[j * NN + i] : 0; }
  hasV(i, j) { return i >= 0 && j >= 0 && i <= NL && j < NL ? this.V[j * NN + i] : 0; }
  nbrs(i, j, out) { out.length = 0; if (this.hasH(i, j)) out.push(i + 1, j); if (this.hasH(i - 1, j)) out.push(i - 1, j); if (this.hasV(i, j)) out.push(i, j + 1); if (this.hasV(i, j - 1)) out.push(i, j - 1); return out; }
  deg(i, j) { return (this.hasH(i, j) ? 1 : 0) + (this.hasH(i - 1, j) ? 1 : 0) + (this.hasV(i, j) ? 1 : 0) + (this.hasV(i, j - 1) ? 1 : 0); }
  roadAt(x, y) { // returns road type under point (0 none)
    const i = Math.round(x / L), j = Math.round(y / L), fx = x - i * L, fy = y - j * L;
    if (Math.abs(fy) < 64) { const ii = fx >= 0 ? i : i - 1; const t = this.hasH(ii, j); if (t) return t; if (Math.abs(fx) < 64 && this.deg(i, j)) return 1; }
    if (Math.abs(fx) < 64) { const jj = fy >= 0 ? j : j - 1; const t = this.hasV(i, jj); if (t) return t; }
    return 0;
  }
  onBridge(x, y) { const i = Math.round(x / L), j = Math.round(y / L), fx = x - i * L, fy = y - j * L; if (Math.abs(fy) < 70) { const ii = fx >= 0 ? i : i - 1; if (this.hasH(ii, j)) return true; } if (Math.abs(fx) < 70) { const jj = fy >= 0 ? j : j - 1; if (this.hasV(i, jj)) return true; } return Math.abs(fx) < 70 && Math.abs(fy) < 70 && this.deg(i, j) > 0; }
  // ---------- buildings ----------
  addCol(rc, ref) { const i0 = clamp(Math.floor(rc.x / L), 0, NL - 1), i1 = clamp(Math.floor((rc.x + rc.w) / L), 0, NL - 1), j0 = clamp(Math.floor(rc.y / L), 0, NL - 1), j1 = clamp(Math.floor((rc.y + rc.h) / L), 0, NL - 1); rc.ref = ref; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.cols[j * NL + i].push(rc); }
  addBuilding(b) {
    this.buildings.push(b); b.id = this.buildings.length - 1;
    if (b.solid === false) return b;
    if (!b.enter) { this.addCol({ x: b.x, y: b.y, w: b.w, h: b.h }, b); return b; }
    const t = 10, g = 30, { x, y, w, h } = b, s = b.door.side; // walls with a door gap
    const walls = [];
    if (s === 'S') { walls.push({ x, y: y + h - t, w: w / 2 - g, h: t }, { x: x + w / 2 + g, y: y + h - t, w: w / 2 - g, h: t }); } else walls.push({ x, y: y + h - t, w, h: t });
    if (s === 'N') { walls.push({ x, y, w: w / 2 - g, h: t }, { x: x + w / 2 + g, y, w: w / 2 - g, h: t }); } else walls.push({ x, y, w, h: t });
    if (s === 'W') { walls.push({ x, y, w: t, h: h / 2 - g }, { x, y: y + h / 2 + g, w: t, h: h / 2 - g }); } else walls.push({ x, y, w: t, h });
    if (s === 'E') { walls.push({ x: x + w - t, y, w: t, h: h / 2 - g }, { x: x + w - t, y: y + h / 2 + g, w: t, h: h / 2 - g }); } else walls.push({ x: x + w - t, y, w: t, h });
    for (const wl of walls) this.addCol(wl, b); return b;
  }
  doorFor(b, i, j) { // face the nearest road
    const sides = []; if (this.hasH(i, j + 1)) sides.push('S'); if (this.hasH(i, j)) sides.push('N'); if (this.hasV(i, j)) sides.push('W'); if (this.hasV(i + 1, j)) sides.push('E');
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2, bx = i * L, by = j * L; let best = 'S', bd = 1e9;
    for (const s of sides) { const d = s === 'S' ? by + L - (b.y + b.h) : s === 'N' ? b.y - by : s === 'W' ? b.x - bx : bx + L - (b.x + b.w); if (d < bd) { bd = d; best = s; } }
    const p = best === 'S' ? [cx, b.y + b.h + 22] : best === 'N' ? [cx, b.y - 22] : best === 'W' ? [b.x - 22, cy] : [b.x + b.w + 22, cy];
    return { side: best, x: p[0], y: p[1], ix: best === 'S' ? cx : best === 'N' ? cx : best === 'W' ? b.x + 40 : b.x + b.w - 40, iy: best === 'S' ? b.y + b.h - 40 : best === 'N' ? b.y + 40 : cy };
  }
  genBuildings() {
    const PAL = { down: [0x8fa3b8, 0x6d7c99, 0xb7a58c, 0x9aa7a0, 0x7f8fb0, 0xc0b5a5], sub: [0xe8b4a0, 0xf0d29a, 0xa9cfe0, 0xc7e0a0, 0xf2a9b8, 0xe6e0d0], beach: [0xff9ec4, 0x8ff0e8, 0xfff0a8, 0xb9a8ff, 0xffc89a, 0xffffff], docks: [0x8a6f5a, 0x6f8a8a, 0xa0503c, 0x4f6f9a, 0x9a8a5a], desert: [0xd8d0c0, 0xc9b79a, 0xa8b0b8], base: [0x6f7a55, 0x80886a], farm: [0xa0402c, 0xd8c8a0], swamp: [0x7a5f44, 0x8a7a5a], keys: [0xfff0d0, 0x9fe8ff, 0xffc0c0, 0xc0ffc0], air: [0xb0b8c0, 0x909aa8] };
    for (let j = 0; j < NL; j++) for (let i = 0; i < NL; i++) {
      const roads = (this.hasH(i, j) ? 1 : 0) + (this.hasH(i, j + 1) ? 1 : 0) + (this.hasV(i, j) ? 1 : 0) + (this.hasV(i + 1, j) ? 1 : 0);
      const cx = i * L + 256, cy = j * L + 256, d = this.district(cx, cy); if (!d || !roads) continue;
      let ok = true; for (const [ox, oy] of [[-140, -140], [140, -140], [-140, 140], [140, 140], [0, 0]]) if (isWaterT(this.ter_(cx + ox, cy + oy))) ok = false; if (!ok) continue;
      if (d.id === 'air' && j >= 4 && j <= 5) continue;
      const r = rng(i * 7919 + j * 104729 + 3), id = d.id, pal = PAL[id] || [0xcccccc], x0 = i * L + 84, y0 = j * L + 84, S = 344;
      const blk = { i, j, id, lots: [] }; this.blocks[j * NL + i] = blk;
      const mk = (x, y, w, h, kind, ht) => { const b = { x, y, w, h, kind, ht, col: pal[Math.floor(r() * pal.length)], seed: r(), blk }; blk.lots.push(b); return b; };
      if (id === 'down') { if (r() < 0.12) { blk.park = true; continue; } const n = r(); if (n < 0.3) mk(x0, y0, S, S, 'tower', 0.8 + r() * 0.6); else if (n < 0.65) { mk(x0, y0, S, 160, 'office', 0.5 + r() * 0.4); mk(x0, y0 + 184, S, 160, 'office', 0.4 + r() * 0.4); } else { for (const [a, b2] of [[0, 0], [1, 0], [0, 1], [1, 1]]) mk(x0 + a * 180, y0 + b2 * 180, 164, 164, 'shop', 0.3 + r() * 0.4); } }
      else if (id === 'sub' || id === 'keys') { for (const [a, b2] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { if (r() < 0.15) continue; const w = 110 + r() * 30, h = 96 + r() * 26; const b = mk(x0 + a * 186 + 20 + r() * 10, y0 + b2 * 186 + 20 + r() * 10, w, h, 'house', 0.25); b.pool = r() < 0.35; } }
      else if (id === 'beach') { if (r() < 0.5) mk(x0 + 10, y0 + 10, S - 20, S - 20, 'hotel', 0.7 + r() * 0.6); else { mk(x0, y0, S, 160, 'shop', 0.35); mk(x0, y0 + 184, S, 160, 'shop', 0.35); } }
      else if (id === 'docks') { if (r() < 0.55) mk(x0, y0 + 20, S, S - 60, 'warehouse', 0.45); else { blk.containers = true; mk(x0 + 10, y0 + 10, 160, 140, 'warehouse', 0.4); } }
      else if (id === 'desert') { const n = 2 + (r() * 4 | 0); for (let k = 0; k < n; k++) mk(x0 + r() * (S - 130), y0 + (k / n) * (S - 50), 120, 44, 'trailer', 0.15); }
      else if (id === 'base') { mk(x0 + 30, y0 + 40, S - 60, 180, 'hangar', 0.5); }
      else if (id === 'farm') { if (r() < 0.5) mk(x0 + 60, y0 + 80, 170, 120, 'barn', 0.35); }
      else if (id === 'swamp') { if (r() < 0.55) mk(x0 + 80 + r() * 80, y0 + 80 + r() * 80, 120, 100, 'shack', 0.2); }
      else if (id === 'air') { if (j < 4) mk(x0 + 20, y0 + 40, S - 40, 220, 'hangar', 0.5); }
      else if (id === 'farm') { }
    }
  }
  genLandmarks() {
    const SPEC = [
      ['police', 'GBPD Precinct', ['down', 'beach', 'sub', 'docks', 'desert']], ['hospital', 'St. Sunburn Mercy', ['down', 'sub', 'docks']],
      ['clothes', 'HurriKicks', ['beach']], ['clothes', 'Saltcrust Surf Co.', ['keys', 'beach']], ['clothes', 'Pastel Felony', ['beach']], ['clothes', 'Early Bird Couture', ['sub']], ['clothes', 'Gatorhide', ['swamp', 'docks']], ['clothes', 'Condo Couture', ['down']], ['clothes', 'Mosquito Coast Co.', ['swamp']],
      ['store', 'Stop-N-Sweat', ['down', 'down', 'beach', 'sub', 'sub', 'docks', 'desert', 'keys', 'farm', 'swamp']], ['burger', 'Gatorbite Burgers', ['down', 'beach', 'sub', 'docks', 'keys']], ['coffee', 'Humid Bean', ['down', 'beach', 'sub']],
      ['bank', 'Quicksand Savings & Loan', ['down']], ['chop', 'Two Wrenches Chop Shop', ['docks']], ['bait', "Pops Crankbait's Bait & Tackle", ['docks']], ['club', 'The Velvet Lagoon', ['beach']], ['tower', 'Condoway Tower', ['down']],
      ['arcade', 'Pixel Pelican Arcade', ['beach']], ['gym', 'Swole Coast Gym', ['beach', 'down']], ['bar', 'The Rusty Anchor', ['docks']], ['bar', "Moonshine Marge's", ['swamp']], ['bar', 'Tiki Regret', ['keys']],
      ['motel', 'Sundowner Motel', ['down', 'desert', 'keys', 'sub']], ['terminal', 'Puddlejump Terminal', ['air']], ['dealer', 'Palmetti Motors', ['sub']], ['taxi', 'SwampCab Depot', ['down']], ['depot', 'Wetboxx Depot', ['docks']], ['tow', 'Hook & Crook Towing', ['docks']],
      ['prof', "Prof. Skyward's Trailer", ['desert']], ['hunter', "Darlene's Blind", ['swamp']], ['fixer', 'Clipboard Consulting', ['down']], ['diner', 'Early Bird Diner', ['sub', 'keys', 'desert']], ['mansion', 'Condoway Estate', ['keys']],
    ];
    const byD = {}; for (const b of this.buildings) { } const lots = {};
    for (const blk of this.blocks) if (blk) for (const b of blk.lots) (lots[blk.id] = lots[blk.id] || []).push(b);
    const r = rng(this.seed + 99); for (const k in lots) lots[k].sort(() => r() - 0.5);
    const used = new Set();
    for (const [type, name, ds] of SPEC) for (const did of ds) {
      const arr = lots[did] || []; const b = arr.find(b => !used.has(b) && b.w >= 110 && b.h >= 90) || arr.find(b => !used.has(b)); if (!b) continue;
      if (b.h < 90) { b.h = 96; b.y -= 26; } used.add(b);
      b.enter = { type, name }; b.door = this.doorFor(b, b.blk.i, b.blk.j); this.pois.push({ type, name, x: b.door.x, y: b.door.y, b });
    }
    const IN = ['house', 'house', 'diner', 'bar', 'shop'];
    for (const blk of this.blocks) if (blk) for (const b of blk.lots) {
      if (!b.enter && b.w >= 110 && b.h >= 90 && b.seed < 0.45 && b.kind !== 'tower') { const ty = b.kind === 'house' || b.kind === 'trailer' || b.kind === 'shack' ? 'house' : b.kind === 'warehouse' || b.kind === 'hangar' || b.kind === 'barn' ? 'warehouse' : IN[(b.seed * 100 | 0) % IN.length]; b.enter = { type: ty, name: ty === 'house' ? 'Residence' : ty === 'warehouse' ? 'Warehouse' : ty === 'diner' ? 'Diner' : ty === 'bar' ? 'Dive Bar' : 'Corner Shop' }; b.door = this.doorFor(b, blk.i, blk.j); }
      this.addBuilding(b);
    }
    // shipping containers: solid, stored on the block so render + collision agree
    const CC = [0xd9573f, 0x3f7fd9, 0x3fae6a, 0xe0b03a, 0x8a4fc0];
    for (const blk of this.blocks) if (blk && blk.containers) { const r = rng(blk.i * 131 + blk.j * 71), x0 = blk.i * L + 84, y0 = blk.j * L + 84; blk.cont = [];
      for (let y = y0 + 170; y < y0 + 344 - 40; y += 40) for (let x = x0 + 10; x < x0 + 344 - 100; x += 110) { if (r() < 0.25) continue; const c = { x, y, w: 100, h: 32, col: CC[(r() * 5) | 0] }; blk.cont.push(c); this.addCol({ x, y, w: 100, h: 32 }, null); } }
    const lm = (id, name, tx, ty, extra) => { const o = Object.assign({ id, name, x: tx * T, y: ty * T }, extra); this.landmarks.push(o); return o; };
    lm('lighthouse', 'Last Call Lighthouse', 84, 384); lm('ufo', 'Crash Site 51-ish', 30, 58); lm('bunker', 'Bunker Pudding-7', 290, 14); lm('wreck', 'Sunken Shrimp Boat', 270, 340); lm('trench', 'The Deep Regret', 372, 360); lm('bigfoot', 'Squatch Hollow', 40, 262); lm('runway', 'Runway 4-Lyfe', 162, 38);
    lm('secret', 'Hidden Room', 206, 362);
    this.spawn = (() => { const p = this.pois.find(p => p.type === 'bait'); return p ? { x: p.x, y: p.y + 40 } : { x: 27 * L, y: 30 * L }; })();
    for (const p of this.pois) p.b.poi = p;
  }
  collide(x, y, rad, out) { // push circle out of buildings; returns count & normal in out
    const ci = Math.floor(x / L), cj = Math.floor(y / L); let hit = 0; out.nx = 0; out.ny = 0;
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
      if (i < 0 || j < 0 || i >= NL || j >= NL) continue; const arr = this.cols[j * NL + i];
      for (let k = 0; k < arr.length; k++) { const c = arr[k]; const px = x < c.x ? c.x : x > c.x + c.w ? c.x + c.w : x, py = y < c.y ? c.y : y > c.y + c.h ? c.y + c.h : y; let dx = x - px, dy = y - py; const dd = dx * dx + dy * dy;
        if (dd < rad * rad) { let dl = Math.sqrt(dd); if (dl < 0.001) { const l = x - c.x, rr = c.x + c.w - x, t = y - c.y, bb = c.y + c.h - y, m = Math.min(l, rr, t, bb); dx = m === l ? -1 : m === rr ? 1 : 0; dy = m === t ? -1 : m === bb ? 1 : 0; dl = 1; x += dx * (m + rad); y += dy * (m + rad); } else { const p = rad - dl; x += dx / dl * p; y += dy / dl * p; } out.nx += dx / dl; out.ny += dy / dl; hit++; } }
    }
    out.x = x; out.y = y; return hit;
  }
  buildingAt(x, y) { const ci = Math.floor(x / L), cj = Math.floor(y / L); const blk = this.blocks[cj * NL + ci]; if (!blk) return null; for (const b of blk.lots) if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) return b; return null; }
  nearestNode(x, y) { let bi = Math.round(x / L), bj = Math.round(y / L), best = null, bd = 1e18; for (let j = bj - 3; j <= bj + 3; j++) for (let i = bi - 3; i <= bi + 3; i++) { if (i < 0 || j < 0 || i > NL || j > NL || !this.deg(i, j)) continue; const d = (i * L - x) ** 2 + (j * L - y) ** 2; if (d < bd) { bd = d; best = [i, j]; } } return best; }
  route(ax, ay, bx, by) { // A* on lattice; returns array of [x,y]
    const s = this.nearestNode(ax, ay), g = this.nearestNode(bx, by); if (!s || !g) return null;
    const N = NN * NN, gs = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), open = [s[1] * NN + s[0]], closed = new Uint8Array(N); gs[open[0]] = 0; const goal = g[1] * NN + g[0]; const nb = [];
    const h = k => (Math.abs(k % NN - g[0]) + Math.abs(((k / NN) | 0) - g[1])) * L;
    while (open.length) { let bi = 0, bf = 1e18; for (let q = 0; q < open.length; q++) { const f = gs[open[q]] + h(open[q]); if (f < bf) { bf = f; bi = q; } } const k = open[bi]; open[bi] = open[open.length - 1]; open.pop(); if (k === goal) break; if (closed[k]) continue; closed[k] = 1;
      this.nbrs(k % NN, (k / NN) | 0, nb); for (let q = 0; q < nb.length; q += 2) { const n = nb[q + 1] * NN + nb[q]; const cost = gs[k] + L; if (cost < gs[n]) { gs[n] = cost; from[n] = k; open.push(n); } } }
    if (from[goal] < 0 && goal !== open[0]) { if (s[0] !== g[0] || s[1] !== g[1]) return null; }
    const path = [[bx, by]]; let k = goal; while (k >= 0) { path.push([(k % NN) * L, ((k / NN) | 0) * L]); k = from[k]; } path.reverse(); return path;
  }
}
