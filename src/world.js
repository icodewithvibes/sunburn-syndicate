// Seeded world generator: same world on every machine.
import { T, L, NL, NN, TW, WORLD, rng, hash2, fbm, clamp } from './util.js';
import { Net, CLS, F, GS, GN } from './roads.js';
import * as MAP from './mapdata.js';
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
    this.blocks = new Array(NL * NL); this.bidx = new Array(NL * NL); this.cols = Array.from({ length: NL * NL }, () => []);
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
  // ---------- roads: polyline network with a class hierarchy (src/roads.js, data in src/mapdata.js) ----------
  genRoads() { this.net = new Net(this, MAP, rng(this.seed + 5)); this.nodes = this.net.nodes; this.edges = this.net.edges; this.lamps = this.net.lamps; }
  roadAt(x, y) { return this.net.roadAt(x, y); } // road class code under a point (0 none, 2 highway/elevated, 3 dirt)
  walkAt(x, y) { return !!(this.net.flags(x, y) & F.WALK); }
  deckAt(x, y, h = 0) { const i = this.net.cell(x, y); if (i < 0) return false; return h > 0.5 ? !!(this.net.rf[i] & F.ELEV) : this.net.rg[i] > 0; } // a drivable surface at this level
  onBridge(x, y) { return this.deckAt(x, y, 0); }
  zAt(x, y) { return this.net.zAt(x, y); }
  curb(x, y, R) { return this.net.curb(x, y, R); }
  lampsNear(x, y, R) { return this.net.lampsNear(x, y, R); }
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
  doorFor(b) { // door on the street-facing side (b.front), 22 px outside the wall
    const best = b.front || 'S', cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const p = best === 'S' ? [cx, b.y + b.h + 22] : best === 'N' ? [cx, b.y - 22] : best === 'W' ? [b.x - 22, cy] : [b.x + b.w + 22, cy];
    return { side: best, x: p[0], y: p[1], ix: best === 'S' || best === 'N' ? cx : best === 'W' ? b.x + 40 : b.x + b.w - 40, iy: best === 'S' ? b.y + b.h - 40 : best === 'N' ? b.y + 40 : cy };
  }
  // buildings line the streets: walk every street, place lots on both sides behind the sidewalk (frontage), never on roads/sidewalks/water
  genBuildings() {
    const PAL = { down: [0x8fa3b8, 0x6d7c99, 0xb7a58c, 0x9aa7a0, 0x7f8fb0, 0xc0b5a5], sub: [0xe8b4a0, 0xf0d29a, 0xa9cfe0, 0xc7e0a0, 0xf2a9b8, 0xe6e0d0], beach: [0xff9ec4, 0x8ff0e8, 0xfff0a8, 0xb9a8ff, 0xffc89a, 0xffffff], docks: [0x8a6f5a, 0x6f8a8a, 0xa0503c, 0x4f6f9a, 0x9a8a5a], desert: [0xd8d0c0, 0xc9b79a, 0xa8b0b8], base: [0x6f7a55, 0x80886a], farm: [0xa0402c, 0xd8c8a0], swamp: [0x7a5f44, 0x8a7a5a], keys: [0xfff0d0, 0x9fe8ff, 0xffc0c0, 0xc0ffc0], air: [0xb0b8c0, 0x909aa8] };
    const net = this.net, occ = this.occ = new Uint8Array(GN * GN), r = rng(this.seed + 17), U = (a, b) => a + r() * (b - a);
    for (let k = 0; k < NL * NL; k++) { this.blocks[k] = { i: k % NL, j: (k / NL) | 0, id: null, lots: [] }; this.bidx[k] = []; }
    const LMK = [[84, 384], [30, 58], [290, 14], [40, 262], [206, 362]];
    const free = (x, y, w, h, pad = 10) => { if (x < 80 || y < 80 || x + w > WORLD - 80 || y + h > WORLD - 80) return false;
      for (let cy = Math.floor((y - pad) / GS); cy <= Math.floor((y + h + pad) / GS); cy++) for (let cx = Math.floor((x - pad) / GS); cx <= Math.floor((x + w + pad) / GS); cx++) { const i = cy * GN + cx; if (net.rg[i] || (net.rf[i] & (F.WALK | F.ELEV)) || occ[i]) return false; }
      for (const [px, py] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h], [x + w / 2, y + h / 2], [x + w / 2, y], [x + w / 2, y + h]]) if (isWaterT(this.ter_(px, py))) return false;
      if (net.excluded(x + w / 2, y + h / 2)) return false; for (const lm of LMK) if ((lm[0] * T - x - w / 2) ** 2 + (lm[1] * T - y - h / 2) ** 2 < 300 * 300) return false; return true; };
    const claim = (x, y, w, h) => { for (let cy = Math.floor((y - 6) / GS); cy <= Math.floor((y + h + 6) / GS); cy++) for (let cx = Math.floor((x - 6) / GS); cx <= Math.floor((x + w + 6) / GS); cx++) occ[cy * GN + cx] = 1; };
    const bucket = (x, y) => this.blocks[clamp(Math.floor(y / L), 0, NL - 1) * NL + clamp(Math.floor(x / L), 0, NL - 1)];
    const place = (b, did) => { claim(b.x, b.y, b.w, b.h); const blk = bucket(b.x + b.w / 2, b.y + b.h / 2); blk.id = blk.id || did; b.blk = blk; b.did = did; b.col = (PAL[did] || [0xcccccc])[(r() * (PAL[did] || [0]).length) | 0]; b.seed = r(); blk.lots.push(b);
      for (let j = Math.floor(b.y / L); j <= Math.floor((b.y + b.h) / L); j++) for (let i = Math.floor(b.x / L); i <= Math.floor((b.x + b.w) / L); i++) if (i >= 0 && j >= 0 && i < NL && j < NL) this.bidx[j * NL + i].push(b); return b; };
    // what gets built along which street, per district: [kind, frontage, depth, setback, gap, chance, height]
    const prog = (id, cls) => {
      const major = cls === 'art' || cls === 'col';
      if (id === 'down') return major ? (r() < 0.42 ? ['tower', U(230, 320), U(230, 300), 8, 16, 1, U(0.8, 1.4)] : ['office', U(200, 280), U(150, 210), 8, 16, 1, U(0.45, 0.85)]) : cls === 'alley' ? null : ['shop', U(140, 180), U(120, 150), 8, 14, 0.9, U(0.3, 0.6)];
      if (id === 'beach') return major ? (r() < 0.55 ? ['hotel', U(240, 320), U(200, 280), 14, 22, 0.95, U(0.7, 1.3)] : ['shop', U(150, 190), U(130, 160), 10, 18, 0.9, 0.35]) : ['house', U(112, 136), U(96, 118), 28, 30, 0.85, 0.25];
      if (id === 'sub' || id === 'keys') return cls === 'art' ? ['shop', U(170, 210), U(130, 150), 18, 26, 0.7, 0.3] : cls === 'dirt' ? null : ['house', U(112, 140), U(96, 122), 34, 34, 0.9, 0.25];
      if (id === 'docks') return cls === 'dirt' ? null : ['warehouse', U(260, 360), U(200, 280), 20, 44, 0.8, 0.45];
      if (id === 'desert') return ['trailer', 120, 44, U(36, 60), U(50, 90), 0.55, 0.15];
      if (id === 'base') return ['hangar', U(260, 320), 180, 40, 90, 0.7, 0.5];
      if (id === 'air') return ['hangar', U(240, 300), 200, 40, 120, 0.45, 0.5];
      if (id === 'farm') return ['barn', 170, 120, 70, 420, 0.35, 0.35];
      if (id === 'swamp') return ['shack', 120, 100, 50, 320, 0.35, 0.2];
      return null;
    };
    for (const e of this.edges) { if (e.dead || e.cls === 'hw' || e.cls === 'ramp') continue; const c = CLS[e.cls], cum = net.cum(e); let a = 40, k = 0;
      while (a < e.len - 40) { while (k < cum.length - 2 && cum[k + 1] < a) k++; const t = (a - cum[k]) / ((cum[k + 1] - cum[k]) || 1), p0 = e.pts[k], p1 = e.pts[k + 1], px = p0[0] + (p1[0] - p0[0]) * t, py = p0[1] + (p1[1] - p0[1]) * t;
        let tx = p1[0] - p0[0], ty = p1[1] - p0[1]; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl; const d = this.district(px, py), pg = d && prog(d.id, e.cls); if (!pg) { a += 180; continue; }
        const [kind, fw, dp, sb, gap, chance, ht] = pg, horiz = Math.abs(tx) >= Math.abs(ty);
        for (const side of [1, -1]) { if (r() > chance) continue; const nx = -ty * side, ny = tx * side;
          for (const depth of [dp, dp * 0.75, dp * 0.55]) { if (depth < 40) break; const off = c.half + c.walk + sb + depth / 2, cx = px + nx * off, cy = py + ny * off, w = horiz ? fw : depth, h = horiz ? depth : fw, x = cx - w / 2, y = cy - h / 2;
            if (!free(x, y, w, h)) continue; const front = horiz ? (ny > 0 ? 'N' : 'S') : (nx > 0 ? 'W' : 'E');
            const b = place({ x, y, w, h, kind, ht, front }, d.id); if (kind === 'house') b.pool = r() < 0.35; break; } }
        a += fw + gap; } }
    // container yards on open dock land
    const CC = [0xd9573f, 0x3f7fd9, 0x3fae6a, 0xe0b03a, 0x8a4fc0]; let yards = 0;
    for (let y = 200 * T; y < 300 * T && yards < 40; y += 160) for (let x = 152 * T; x < 304 * T && yards < 40; x += 200) { const d = this.district(x + 170, y + 95); if (!d || d.id !== 'docks' || !free(x, y, 340, 190, 24)) continue; yards++; claim(x, y, 340, 190); const blk = bucket(x + 170, y + 95); blk.id = blk.id || 'docks'; blk.cont = blk.cont || [];
      for (let yy = y + 10; yy < y + 190 - 32; yy += 42) for (let xx = x + 10; xx < x + 340 - 100; xx += 110) { if (r() < 0.22) continue; const c = { x: xx, y: yy, w: 100, h: 32, col: CC[(r() * 5) | 0] }; blk.cont.push(c); this.addCol({ x: xx, y: yy, w: 100, h: 32 }, null); } }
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
    for (const blk of this.blocks) if (blk) for (const b of blk.lots) (lots[b.did] = lots[b.did] || []).push(b);
    const r = rng(this.seed + 99); for (const k in lots) lots[k].sort(() => r() - 0.5);
    const used = new Set();
    for (const [type, name, ds] of SPEC) for (const did of ds) {
      const arr = lots[did] || []; const b = arr.find(b => !used.has(b) && b.w >= 110 && b.h >= 90) || arr.find(b => !used.has(b)); if (!b) continue;
      if (b.h < 90) { b.h = 96; b.y -= 26; } used.add(b);
      b.enter = { type, name }; b.door = this.doorFor(b); this.pois.push({ type, name, x: b.door.x, y: b.door.y, b });
    }
    const IN = ['house', 'house', 'diner', 'bar', 'shop'];
    for (const blk of this.blocks) if (blk) for (const b of blk.lots) {
      if (!b.enter && b.w >= 110 && b.h >= 90 && b.seed < 0.45 && b.kind !== 'tower') { const ty = b.kind === 'house' || b.kind === 'trailer' || b.kind === 'shack' ? 'house' : b.kind === 'warehouse' || b.kind === 'hangar' || b.kind === 'barn' ? 'warehouse' : IN[(b.seed * 100 | 0) % IN.length]; b.enter = { type: ty, name: ty === 'house' ? 'Residence' : ty === 'warehouse' ? 'Warehouse' : ty === 'diner' ? 'Diner' : ty === 'bar' ? 'Dive Bar' : 'Corner Shop' }; b.door = this.doorFor(b); }
      this.addBuilding(b);
    }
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
  buildingAt(x, y) { const ci = Math.floor(x / L), cj = Math.floor(y / L); if (ci < 0 || cj < 0 || ci >= NL || cj >= NL) return null; for (const b of this.bidx[cj * NL + ci]) if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) return b; return null; }
  nearestNode(x, y) { return this.net.nearestNode(x, y, n => !n.hw); } // street node {id,x,y,e,deg}
  route(ax, ay, bx, by) { return this.net.route(ax, ay, bx, by); } // dense polyline following the roads (GPS, police)
}
