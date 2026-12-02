// Alternate views rendered from the SAME world data as the top-down map.
//  view 1 = FIRST PERSON: raycast boxes (buildings, containers, cars) + Mode-7 perspective floor + billboards.
//  view 2 = SIDE VIEW: same engine, camera fixed south of the player looking north, geometry between camera and
//           player cut away (a street cross-section); buildings you stand in render as cut-open rooms.
// Renders into a low-res canvas (CSS-scaled, smoothed) + a full-res overlay for hand/phone/dashboard.
import { T, L, NL, TW, WORLD, hash2, clamp, angDiff } from './util.js';
import { TER, isWaterT } from './world.js';
import { SKINS, HAIRC, CLOTH } from './look.js';
import { FP3D, loadThree } from './fp3d.js';
const FP3D_OPT = /[?&]fp3d\b/.test(location.search);
const $ = id => document.getElementById(id);
const FOG = 2600, NEAR = 4, TS = 160; // TS = world px covered by one facade image tile
const FAC = { tower: 'office', office: 'office', hotel: 'hotel', shop: 'shop', house: 'house', warehouse: 'warehouse', hangar: 'warehouse', trailer: 'trailer', barn: 'barn', shack: 'barn' };
// terrain colors [r,g,b]
const TC = { [TER.DEEP]: [28, 98, 170], [TER.SHAL]: [64, 196, 214], [TER.SAND]: [240, 218, 160], [TER.GRASS]: [118, 190, 88], [TER.SWAMP]: [88, 135, 70], [TER.MUD]: [70, 105, 62], [TER.DESERT]: [226, 184, 118], [TER.FARM]: [150, 186, 76], [TER.CONC]: [186, 183, 174], [TER.RUNWAY]: [74, 76, 82], [TER.PARK]: [108, 186, 84], [TER.REEF]: [56, 170, 196] };
export class Views {
  constructor(S) {
    this.S = S; this.w = S.world; this.mode = +(localStorage.getItem('sunburn_view') || 0); if (!(this.mode >= 0 && this.mode <= 2)) this.mode = 0;
    const c = this.cv = document.createElement('canvas'); c.id = 'view3d'; c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;opacity:0;transition:opacity .35s ease;pointer-events:none;z-index:1'; document.body.insertBefore(c, $('hud'));
    const o = this.ov = document.createElement('canvas'); o.id = 'viewov'; o.style.cssText = c.style.cssText; document.body.insertBefore(o, $('hud'));
    this.g = c.getContext('2d'); this.og = o.getContext('2d'); this.resize(); window.addEventListener('resize', () => this.resize());
    this.propCache = new Map(); this.camA = -Math.PI / 2; this.camX = 0; this.camY = 0; this.bob = 0; this.hits = []; this.imgs = {};
    for (const k of ['palm', 'tree', 'cactus', 'umbrella', 'cypress', 'lamp', 'car_rear', 'car_front', 'car_side', 'skyline_city', 'skyline_beach', 'skyline_swamp', 'dash', 'hand_phone', 'police_rear', 'police_front', 'police_side']) { const im = new Image(); im.onload = () => { this.imgs[k] = im; }; im.src = 'assets/fp/' + k + '.png'; }
    // Codex facade images -> raw pixel arrays for the column renderer
    this.tex = {}; for (const k of ['office', 'hotel', 'shop', 'house', 'warehouse', 'trailer', 'barn', 'interior']) { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); this.tex[k] = { w: im.width, h: im.height, d: new Uint32Array(g.getImageData(0, 0, im.width, im.height).data.buffer) }; }; im.src = 'assets/facade/' + k + '.png'; }
    this.tintCache = new Map();
    this.fallback = makeFallbackBillboards(); this.apply(true);
  }
  resize() { const ar = innerHeight / innerWidth; this.RW = 420; this.RH = Math.max(120, Math.round(420 * ar)); this.cv.width = this.RW; this.cv.height = this.RH; this.img = this.g.createImageData(this.RW, this.RH); this.buf = new Uint32Array(this.img.data.buffer); this.zb = new Float32Array(this.RW); this.ov.width = innerWidth; this.ov.height = innerHeight; }
  name() { return ['Eagle eye', 'First person', 'Side view'][this.mode]; }
  cycle() { this.mode = (this.mode + 1) % 3; localStorage.setItem('sunburn_view', this.mode); this.apply(); this.S.ui.toast('🎥 ' + this.name() + ' (V to switch)'); }
  apply(init) { const on = this.mode > 0, fp3 = this.mode === 1 && this.fp; this.cv.style.opacity = on && !fp3 ? 1 : 0; this.ov.style.opacity = on ? 1 : 0; if (this.fp) this.fp.cv.style.opacity = fp3 ? 1 : 0; clearTimeout(this._t); if (on) this._t = setTimeout(() => { this.S.cam.setVisible(false); }, init ? 0 : 360); else this.S.cam.setVisible(true); const me = this.S.me; this.camX = me.x; this.camY = me.y; this.camA = this.mode === 2 ? -Math.PI / 2 : (me.veh ? me.veh.a : me.a); }
  // ---------- floor color (packed ABGR) ----------
  floor(x, y, now, inside) {
    const w = this.w; if (x < 0 || y < 0 || x >= WORLD || y >= WORLD) return pack(28, 98, 170);
    if (inside) { const b = w.buildingAt(x, y); if (b) { const ch = ((x >> 5) + (y >> 5)) & 1; return b.kind === 'house' ? pack(ch ? 170 : 160, ch ? 120 : 112, 80) : pack(ch ? 232 : 214, ch ? 226 : 208, ch ? 214 : 196); } }
    const i = Math.round(x / L), j = Math.round(y / L), fx = x - i * L, fy = y - j * L, ax = fx < 0 ? -fx : fx, ay = fy < 0 ? -fy : fy;
    const hT = ay < 64 ? w.hasH(fx >= 0 ? i : i - 1, j) : 0, vT = ax < 64 ? w.hasV(i, fy >= 0 ? j : j - 1) : 0, inter = ax < 64 && ay < 64 && w.deg(i, j) > 0;
    if (hT || vT || inter) {
      const ty = hT || vT || 1; if (ty === 3) return pack(167, 130, 90);
      const n = hash2(x >> 3, y >> 3, 3) * 10 | 0; let r = 58 + n, g = 60 + n, b = 68 + n;
      if (!inter || (ax > 64 || ay > 64)) { const along = hT ? x : y, across = hT ? ay : ax, sgn = hT ? fy : fx;
        if (ty === 2) { if (across > 1.5 && across < 5) { r = 255; g = 207; b = 58; } else if (across > 56 && across < 60) { r = g = b = 235; } }
        else if (across < 2.5 && (((along | 0) & 63) < 34)) { r = g = b = 240; } }
      if (!inter && ((hT && ax > 66 && ax < 92) || (vT && ay > 66 && ay < 92))) { const k = hT ? y : x; if (((k | 0) % 18 + 18) % 18 < 9) { r = g = b = 236; } }
      return pack(r, g, b);
    }
    const t = w.ter[(y >> 6) * TW + (x >> 6)];
    if (!isWaterT(t) && ((ay < 86 && w.hasH(fx >= 0 ? i : i - 1, j)) || (ax < 86 && w.hasV(i, fy >= 0 ? j : j - 1)))) { const c = ((x >> 5) + (y >> 5)) & 1 ? 200 : 210; return pack(c, c - 4, c - 14); }
    const c = TC[t] || TC[0];
    if (isWaterT(t)) { const s = Math.sin(x * 0.03 + now * 1.6) + Math.sin(y * 0.041 - now * 1.3); const k = s > 1.6 ? 40 : s * 6; return pack(c[0] + k, c[1] + k, c[2] + k); }
    const n = (hash2(x >> 4, y >> 4, 1) - 0.5) * 22; return pack(c[0] + n, c[1] + n, c[2] + n * 0.6);
  }
  // ---------- gather geometry near the camera ----------
  gather(cx, cy, clipY) {
    const w = this.w, boxes = this.boxes || (this.boxes = []); boxes.length = 0; const R = FOG, i0 = Math.max(0, Math.floor((cx - R) / L)), i1 = Math.min(NL - 1, Math.floor((cx + R) / L)), j0 = Math.max(0, Math.floor((cy - R) / L)), j1 = Math.min(NL - 1, Math.floor((cy + R) / L));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const blk = w.blocks[j * NL + i]; if (!blk) continue; for (const b of blk.lots) { if (b.y > this.skipY) continue; boxes.push({ x: b.x, y: b.y, w: b.w, h: b.h, H: b.kind === 'house' ? 150 : b.kind === 'trailer' ? 90 : b.kind === 'shack' ? 110 : 90 + b.ht * 520, col: b.col, b, win: b.kind !== 'house' && b.kind !== 'trailer' && b.kind !== 'shack' && b.kind !== 'barn', seed: b.seed, rot: 0, fac: FAC[b.kind] || 'office' }); } if (blk.cont) for (const c of blk.cont) if (c.y <= clipY) boxes.push({ x: c.x, y: c.y, w: c.w, h: c.h, H: 70, col: c.col, rot: 0, cont: 1 }); }
    for (const v of this.S.vehicles) { if ((this.mode === 1 && v === this.S.me.veh) || v.sunk || v.alt > 0.05 || (v.x - cx) ** 2 + (v.y - cy) ** 2 > 2200 * 2200 || v.y - v.P.len / 2 > clipY) continue; if (v.P.air === 'plane') { boxes.push(carBox(v, v.P.len * 0.12, v.P.len * 0.95, 44, 0.85)); boxes.push(carBox(v, v.P.wid * 0.95, v.P.len * 0.16, 30, 1, -0.05)); continue; }
      if (!v.P.water && this.imgs.car_rear && this.imgs.car_side && this.imgs.car_front) continue; // drawn as Codex car sprites
      const len = v.P.len * 0.95, wid = v.P.wid * (v.P.bike ? 0.9 : 1); boxes.push(carBox(v, wid, len, v.P.bike ? 34 : v.P.water ? 22 : 30, 1)); if (!v.P.bike && v.type !== 'jetski') boxes.push(carBox(v, wid * 0.82, len * 0.46, v.P.water ? 40 : 52, 0.55, -0.04)); }
    return boxes;
  }
  // ---------- main render ----------
  render(dt) {
    if (!this.mode) return; const S = this.S, me = S.me, v = me.veh, now = S.time.now / 1000, side = this.mode === 2;
    const dk = S.darkness(), light = 1 - dk * 0.62, hr = S.clock / 60;
    // camera
    let tx, ty, ta, camH, fov, pitch;
    if (side) { const sp = v ? Math.hypot(v.vx, v.vy) : 0; ta = -Math.PI / 2; tx = me.x + (v ? v.vx * 0.25 : 0); ty = me.y + 2200; camH = 240; fov = 0.36; pitch = 0.3; } // telephoto: near-orthographic side-on street
    else { ta = v ? v.a : me.a; tx = me.x; ty = me.y; camH = v ? (v.P.air ? 60 + v.alt * 1500 : v.P.bike ? 44 : 50) : (me.crouch ? 26 : me.swim ? 10 : 46); fov = 1.25; pitch = v && v.P.air ? 0.42 + v.alt * 0.25 : 0.5; if (!v) { this.bob += dt * (me.walk ? 9 : 0); camH += me.walk ? Math.sin(this.bob) * 2.2 : 0; } }
    const k = 1 - Math.exp(-dt * (side ? 6 : 14)); this.camX += (tx - this.camX) * k; this.camY += (ty - this.camY) * k; this.camA += angDiff(this.camA, ta) * (1 - Math.exp(-dt * (side ? 6 : 12)));
    // first person is 2D pseudo-3D by default (road strips + scaled 2D sprites + 2D backdrops); the three.js painterly view is opt-in only (?fp3d)
    if (!side && !this.fpFail && FP3D_OPT) {
      if (!this.fp) { if (!this._ld) this._ld = loadThree().then(() => { this.fp = new FP3D(S); this.apply(true); }).catch(e => { console.error('[fp3d]', e); this.fpFail = 1; S.ui.toast('3D view unavailable — using 2D first person'); }); }
      else { this.cv.style.opacity = 0; this.fp.cv.style.opacity = 1; this.fp.render(dt, this.camX, this.camY, this.camA, camH + 6, me); this.overlay(dt, false, now); return; }
    }
    const px = this.camX, py = this.camY, a = this.camA, RW = this.RW, RH = this.RH, buf = this.buf, zb = this.zb;
    const hor = Math.round(RH * pitch), focal = RW / 2 / Math.tan(fov / 2), dx = Math.cos(a), dy = Math.sin(a), plx = -dy * Math.tan(fov / 2), ply = dx * Math.tan(fov / 2);
    // side view cut: if you're inside a building, slice through it (cut-open room); otherwise drop everything south of you
    const inB = side ? this.w.buildingAt(me.x, me.y) : null, clipY = side ? (inB ? me.y + 40 : me.y + 24) : 1e9; this.skipY = side ? (inB ? clipY : me.y) : 1e9; const fb = side ? 2150 : 0, gcx = px, gcy = side ? me.y - 1200 : py;
    // sky region left transparent (alpha 0): the sky gradient + Codex skyline are painted BEHIND the buffer afterwards
    const cutRow = side ? Math.round(hor + camH * focal / Math.max(1, py - clipY)) : 0; // screen row where the cross-section cut meets the ground
    buf.fill(0, 0, (hor + 1) * RW); const needIn = side || !!this.w.buildingAt(px, py); // interior floors only matter when you can see inside
    const sky = skyCols(hr, S.rain), fogc = sky[1];
    // floor (Mode 7 strips)
    for (let y = hor + 1; y < RH; y++) { const rd = camH * focal / (y - hor); if (rd - fb > FOG) { buf.fill(0, y * RW, y * RW + RW); continue; } // beyond fog: leave transparent -> skyline + sky show through (no haze hole)
      const f = Math.min(1, Math.max(0, rd - fb) / FOG), lf = light * (1 - f * 0.15); let wx = px + (dx - plx) * rd, wy = py + (dy - ply) * rd; const sx = 2 * plx * rd / RW, sy = 2 * ply * rd / RW; let o = y * RW;
      for (let x = 0; x < RW; x++, wx += sx, wy += sy, o++) { if (side && wy > clipY) { const dd = y - cutRow; buf[o] = dd < 3 ? pack(150 * lf, 146 * lf, 136 * lf) : dd < 6 ? pack(70 * lf, 70 * lf, 76 * lf) : (hash2(x >> 2, y >> 2, 9) < 0.08 ? pack(90 * lf, 66 * lf, 48 * lf) : pack(122 * lf - dd, 92 * lf - dd, 64 * lf - dd)); continue; } const c = this.floor(wx, wy, now, needIn); buf[o] = shadeMix(c, lf, fogc, f * f); } }
    // walls / boxes (painter's per column)
    const boxes = this.gather(gcx, gcy, clipY); const hits = this.hits, TX = this.tex, cov = this.cov && this.cov.length === RH ? this.cov : (this.cov = new Uint8Array(RH));
    // project each box's corners once -> screen column span; drop boxes entirely behind the camera or off-screen
    const tf = Math.tan(fov / 2); let nb = 0;
    for (let q = 0; q < boxes.length; q++) { const B = boxes[q]; let c0 = 1e9, c1 = -1e9, behind = 0, front = 0;
      for (let k2 = 0; k2 < 4; k2++) { let cx2, cy2; if (B.rot) { const sx = k2 & 1 ? B.hw : -B.hw, sy = k2 & 2 ? B.hl : -B.hl, cs = Math.cos(B.rot), sn = Math.sin(B.rot); cx2 = B.cx + sx * cs - sy * sn; cy2 = B.cy + sx * sn + sy * cs; } else { cx2 = k2 & 1 ? B.x + B.w : B.x; cy2 = k2 & 2 ? B.y + B.h : B.y; }
        const rx2 = cx2 - px, ry2 = cy2 - py, dd = rx2 * dx + ry2 * dy, ll = -rx2 * dy + ry2 * dx; if (dd <= NEAR) { behind++; continue; } front++; const sc = RW / 2 + ll / dd / tf * (RW / 2); if (sc < c0) c0 = sc; if (sc > c1) c1 = sc; }
      if (!front) continue; if (behind) { c0 = 0; c1 = RW; } if (c1 < 0 || c0 > RW) continue; B.c0 = c0 - 1; B.c1 = c1 + 1; boxes[nb++] = B; }
    boxes.length = nb;
    for (let c = 0; c < RW; c++) {
      const cam = 2 * c / RW - 1, rx = dx + plx * cam, ry = dy + ply * cam; hits.length = 0; let zmin = 1e9;
      for (let q = 0; q < boxes.length; q++) { const B = boxes[q]; if (c < B.c0 || c > B.c1) continue; let ox = px, oy = py, vx = rx, vy = ry, x0 = B.x, y0 = B.y, x1 = B.x + B.w, y1 = B.y + B.h;
        if (B.rot) { const cs = Math.cos(-B.rot), sn = Math.sin(-B.rot), qx = px - B.cx, qy = py - B.cy; ox = qx * cs - qy * sn; oy = qx * sn + qy * cs; vx = rx * cs - ry * sn; vy = rx * sn + ry * cs; x0 = -B.hw; x1 = B.hw; y0 = -B.hl; y1 = B.hl; }
        let tmin = -1e9, tmax = 1e9, fA = 0, fB = 0;
        if (Math.abs(vx) < 1e-9) { if (ox < x0 || ox > x1) continue; } else { let t1 = (x0 - ox) / vx, t2 = (x1 - ox) / vx; if (t1 > t2) { const s = t1; t1 = t2; t2 = s; } if (t1 > tmin) { tmin = t1; fA = 0; } if (t2 < tmax) { tmax = t2; fB = 0; } }
        if (Math.abs(vy) < 1e-9) { if (oy < y0 || oy > y1) continue; } else { let t1 = (y0 - oy) / vy, t2 = (y1 - oy) / vy; if (t1 > t2) { const s = t1; t1 = t2; t2 = s; } if (t1 > tmin) { tmin = t1; fA = 1; } if (t2 < tmax) { tmax = t2; fB = 1; } }
        if (tmax < NEAR || tmin > tmax || tmin > FOG + fb) continue;
        let t = tmin, face = fA, interior = 0; if (t < NEAR) { t = tmax; face = fB; interior = 1; } // camera inside the box: see its far walls from inside
        if (side && !B.rot && py + ry * t > clipY + 0.5) { if (py + ry * tmax <= clipY) { t = tmax; face = fB; interior = 1; } else continue; } // cross-section cut
        const hx = px + rx * t, hy = py + ry * t; let door = 0; const bb = B.b; if (bb && bb.enter) { const sd = bb.door.side; if ((sd === 'S' && face === 1 && Math.abs(hy - bb.y - bb.h) < 3 && Math.abs(hx - bb.x - bb.w / 2) < 30) || (sd === 'N' && face === 1 && Math.abs(hy - bb.y) < 3 && Math.abs(hx - bb.x - bb.w / 2) < 30) || (sd === 'W' && face === 0 && Math.abs(hx - bb.x) < 3 && Math.abs(hy - bb.y - bb.h / 2) < 30) || (sd === 'E' && face === 0 && Math.abs(hx - bb.x - bb.w) < 3 && Math.abs(hy - bb.y - bb.h / 2) < 30)) door = 1; }
        hits.push(t, q, face, interior + door * 2, face === 0 ? hy : hx); if ((interior || B.H > 100) && !door && t < zmin) zmin = t; }
      zb[c] = zmin;
      // sort hits NEAR->far; draw front-to-back with a coverage mask so every pixel is shaded once
      cov.fill(0); let limit = RH;
      const n = hits.length / 5; for (let i = 1; i < n; i++) for (let j2 = i; j2 > 0 && hits[(j2 - 1) * 5] > hits[j2 * 5]; j2--) for (let m = 0; m < 5; m++) { const s = hits[(j2 - 1) * 5 + m]; hits[(j2 - 1) * 5 + m] = hits[j2 * 5 + m]; hits[j2 * 5 + m] = s; }
      for (let h = 0; h < n; h++) { const t = hits[h * 5], B = boxes[hits[h * 5 + 1]], face = hits[h * 5 + 2], inter = hits[h * 5 + 3] & 1, door = hits[h * 5 + 3] & 2, u = hits[h * 5 + 4];
        const yb = Math.min(RH - 1, limit - 1, Math.round(hor + (camH - (B.base || 0)) * focal / t)), ytop = Math.round(hor - (B.H - camH) * focal / t), y0 = Math.max(0, ytop); if (yb < 0 || y0 > yb) continue; if (!door) limit = Math.min(limit, y0);
        const f = Math.min(1, Math.max(0, t - fb) / FOG), sh = (face ? 1 : 0.78) * light * (inter ? 0.92 : 1), col = B.col; let R0 = (col >> 16) & 255, G0 = (col >> 8) & 255, B0 = col & 255; if (inter) { R0 = 236; G0 = 222; B0 = 196; }
        const tx = inter ? TX.interior : B.fac ? (B.fac === 'shop' ? TX.shop : TX[B.fac]) : null, upper = B.fac === 'shop' ? TX.office : null, tu = ((u % TS) + TS) % TS / TS;
        for (let y = y0; y <= yb; y++) { if (cov[y]) continue; const hv = camH + (hor - y) * t / focal; let r = R0, g = G0, b = B0, s2 = sh; if (door && hv < 72 && inter) continue; cov[y] = 1; if (door && hv < 72 && !tx) { r = 60; g = 40; b = 30; if (hv > 68) { r = 255; g = 207; b = 58; } buf[y * RW + c] = shadeMix(pack(r, g, b), s2, fogc, f * f); continue; }
          const T2 = upper && hv > TS ? upper : tx;
          if (T2) { // textured facade (Codex art), tiles TS world px, aligned to the ground
            const vv = ((hv % TS) + TS) % TS / TS, p = T2.d[((1 - vv) * (T2.h - 1) | 0) * T2.w + (tu * (T2.w - 1) | 0)]; r = p & 255; g = (p >> 8) & 255; b = (p >> 16) & 255;
            if (!inter && !B.cont) { r = r * 0.8 + R0 * 0.2; g = g * 0.8 + G0 * 0.2; b = b * 0.8 + B0 * 0.2; }
            if (dk > 0.3 && b > r + 30 && b > 120 && hash2(Math.floor(u / 40), Math.floor(hv / 50), B.seed * 1e4 | 0) < 0.5) { r = 255; g = 214; b = 120; s2 = Math.max(s2, 0.95); }
            if (hv > B.H - 6) s2 *= 0.7; buf[y * RW + c] = shadeMix(pack(r, g, b), s2, fogc, f * f); continue; }
          if (B.carTop && hv > B.glassFrom) { r = 40; g = 60; b = 90; }
          else if (B.win && !inter) { const uu = ((u % 48) + 48) % 48, vv = hv % 56; if (uu > 12 && uu < 36 && vv > 18 && vv < 44 && hv > 40 && hv < B.H - 14) { const lit = dk > 0.3 && hash2(Math.floor(u / 48), Math.floor(hv / 56), B.seed * 1e4 | 0) < 0.55; if (lit) { r = 255; g = 214; b = 120; s2 = 1; } else { r = 120; g = 170; b = 210; } } }
          else if (B.cont) { if ((((u | 0) % 10) + 10) % 10 < 3) s2 *= 0.8; }
          else if (inter) { if (hv < 14) { r = 120; g = 90; b = 60; } else if (hv > 50 && hv < 100 && (((u | 0) % 140) + 140) % 140 < 60) { r = 255; g = 220; b = 160; } }
          else if (B.b && hv > B.H - 30) { s2 *= 0.75; }
          if (hv < 8 && !inter) s2 *= 0.7;
          buf[y * RW + c] = shadeMix(pack(r, g, b), s2, fogc, f * f); } }
    }
    this.g.putImageData(this.img, 0, 0);
    // billboards: props, remote players, (side view) the local player
    const spr = this.sprites || (this.sprites = []); spr.length = 0; this.gatherProps(gcx, side ? me.y - 600 : py, a, spr);
    if (this.imgs.car_rear && this.imgs.car_side && this.imgs.car_front) for (const vv of S.vehicles) { if (vv.P.water || vv.sunk || vv.alt > 0.05 || (this.mode === 1 && vv === v) || (side && vv.y - 30 > clipY)) continue; const ddx = vv.x - px, ddy = vv.y - py; if (ddx * ddx + ddy * ddy > (FOG + fb) ** 2) continue;
      const rel = angDiff(Math.atan2(ddy, ddx), vv.a), ar = Math.abs(rel), kind = ar < 0.62 ? 'car_rear' : ar > 2.52 ? 'car_front' : 'car_side', sideW = vv.P.len * (vv.P.bike ? 1.1 : 1.05);
      const ww = kind === 'car_side' ? sideW : vv.P.wid * 1.15, hh = kind === 'car_side' ? sideW * 0.375 : ww * 0.6, pk = 'police' + kind.slice(3), cop = vv.type === 'police' && this.imgs[pk];
      spr.push({ x: vv.x, y: vv.y, kind: cop ? pk : kind, w: ww, h: hh, tint: cop ? 0xffffff : carCol(vv), flip: kind === 'car_side' && rel > 0 }); }
    if (S.net) for (const r of S.net.remotes.values()) if (!r.car && !r.dead) spr.push({ x: r.x, y: r.y, kind: 'person', look: r.look, walk: 1, w: 30, h: 64 });
    if (side && !v) spr.push({ x: me.x, y: me.y, kind: 'person', look: S.look, walk: me.walk, crouch: me.crouch, w: 30, h: me.crouch ? 48 : 64, face: Math.cos(me.a) });
    const g = this.g; for (const s of spr) { const rx2 = s.x - px, ry2 = s.y - py; s.d = rx2 * dx + ry2 * dy; s.l = -rx2 * dy + ry2 * dx; } spr.sort((p, q) => q.d - p.d);
    for (const s of spr) { if (s.d < 20 || s.d > FOG + fb || (side && s.y > clipY + 30 && s.kind !== 'person')) continue; const scx = RW / 2 + s.l / s.d * focal / Math.tan(fov / 2) * Math.tan(fov / 2), hpx = s.h * focal / s.d, wpx = s.w * focal / s.d, yb = hor + camH * focal / s.d;
      const c0 = Math.max(0, Math.floor(scx - wpx / 2)), c1 = Math.min(RW - 1, Math.ceil(scx + wpx / 2)); if (c1 < 0 || c0 >= RW) continue; let vis = false; for (let c = c0; c <= c1; c++) if (zb[c] > s.d) { vis = true; break; } if (!vis) continue;
      const fog = Math.min(1, Math.max(0, s.d - fb) / FOG); g.globalAlpha = 1 - fog * fog * 0.8;
      if (s.kind === 'person') drawPerson(g, scx, yb, hpx, s.look, now, s.walk, s.face); else { let im = this.imgs[s.kind] || this.fallback[s.kind]; if (im && s.tint != null) im = this.tinted(s.kind, im, s.tint, s.flip); if (im) { // clip by z per column strip
          let cs = c0; while (cs <= c1) { while (cs <= c1 && zb[cs] <= s.d) cs++; let ce = cs; while (ce <= c1 && zb[ce] > s.d) ce++; if (ce > cs) { const sx0 = (cs - (scx - wpx / 2)) / wpx * im.width, sw = (ce - cs) / wpx * im.width; g.drawImage(im, sx0, 0, sw, im.height, cs, yb - hpx, ce - cs, hpx); } cs = ce; } } } }
    g.globalAlpha = 1;
    // behind everything: Codex skyline for the district (parallax with heading / position), then the sky gradient
    g.globalCompositeOperation = 'destination-over'; const dId = (this.w.district(me.x, me.y) || {}).id, sk = this.imgs[dId === 'beach' || dId === 'keys' || !dId ? 'skyline_beach' : dId === 'swamp' || dId === 'farm' || dId === 'desert' ? 'skyline_swamp' : 'skyline_city'];
    if (sk) { const sh2 = Math.round(RH * 0.3), sw2 = Math.round(sh2 * sk.width / sk.height), off = side ? -(px * 0.04) : -(a / (Math.PI * 2)) * sw2 * 3; let x0 = ((off % sw2) + sw2) % sw2 - sw2; g.globalAlpha = 0.85; for (; x0 < RW; x0 += sw2) g.drawImage(sk, x0, hor - sh2 + 2, sw2, sh2); g.globalAlpha = 1; }
    const gr = g.createLinearGradient(0, 0, 0, hor + 2); gr.addColorStop(0, `rgb(${sky[0].map(Math.round)})`); gr.addColorStop(1, `rgb(${sky[1].map(Math.round)})`); g.fillStyle = gr; g.fillRect(0, 0, RW, hor + 2); g.globalCompositeOperation = 'source-over';
    if (dk > 0.05) { g.fillStyle = `rgba(10,20,60,${dk * 0.18})`; g.fillRect(0, 0, RW, RH); }
    if (S.rain > 0.05) { g.strokeStyle = `rgba(200,220,255,${0.35 * S.rain})`; g.lineWidth = 1; g.beginPath(); for (let i = 0; i < 90 * S.rain; i++) { const x = (hash2(i, 1) * RW + now * 40) % RW, y = (hash2(i, 2) * RH + now * 300) % RH; g.moveTo(x, y); g.lineTo(x - 3, y + 10); } g.stroke(); }
    this.overlay(dt, side, now);
  }
  tinted(kind, im, col, flip) { // white Codex art * paint colour (cached per kind/colour/flip)
    const key = kind + col + (flip ? 'f' : ''); let c = this.tintCache.get(key); if (c) return c; c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d');
    if (flip) { g.translate(c.width, 0); g.scale(-1, 1); } g.drawImage(im, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#' + col.toString(16).padStart(6, '0'); g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'destination-in'; if (flip) { g.translate(c.width, 0); g.scale(-1, 1); } g.drawImage(im, 0, 0); this.tintCache.set(key, c); return c;
  }
  gatherProps(px, py, a, out) {
    const R = 1500, t0x = Math.max(0, ((px - R) >> 6)), t1x = Math.min(TW - 1, ((px + R) >> 6)), t0y = Math.max(0, ((py - R) >> 6)), t1y = Math.min(TW - 1, ((py + R) >> 6)), dx = Math.cos(a), dy = Math.sin(a);
    for (let ty = t0y; ty <= t1y; ty++) for (let tx = t0x; tx <= t1x; tx++) { const cx = tx * 64 + 32 - px, cy = ty * 64 + 32 - py; if (cx * dx + cy * dy < -64) continue; const key = ty * TW + tx; let p = this.propCache.get(key); if (p === undefined) { p = propFor(this.w, tx, ty); this.propCache.set(key, p); if (this.propCache.size > 60000) this.propCache.clear(); } if (p) out.push(p); }
    // street lamps at intersections
    const i0 = Math.floor((px - R) / L), i1 = Math.ceil((px + R) / L), j0 = Math.floor((py - R) / L), j1 = Math.ceil((py + R) / L);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (this.w.deg(i, j) > 2) out.push({ x: i * L + 80, y: j * L + 80, kind: 'lamp', w: 24, h: 150 });
  }
  overlay(dt, side, now) {
    const S = this.S, g = this.og, W = this.ov.width, H = this.ov.height, me = S.me, v = me.veh; g.clearRect(0, 0, W, H); if (side) return;
    if (v && !v.P.water && !v.P.bike && this.imgs.dash) { const im = this.imgs.dash, dh = W * im.height / im.width; g.drawImage(im, 0, H - dh, W, dh); return; }
    if (!v && this.imgs.hand_phone) { const im = this.imgs.hand_phone, sw = me.walk ? Math.sin(this.bob) * 10 : 0, s = Math.min(W, H) * 0.42; g.drawImage(im, W - s * 1.02 + sw, H - s * 0.95 + Math.abs(sw) * 0.6, s, s); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(W / 2, H * 0.5, 3, 0, 7); g.fill(); return; }
    if (v && !v.P.water && v.type !== 'jetski' && !v.P.bike) { // dashboard (procedural fallback until Codex dash.png loads)
      const dh = H * 0.24, top = H - dh; const gr = g.createLinearGradient(0, top, 0, H); gr.addColorStop(0, '#2a2d38'); gr.addColorStop(1, '#0d0f16'); g.fillStyle = gr; g.beginPath(); g.moveTo(0, top + dh * 0.25); g.quadraticCurveTo(W / 2, top - dh * 0.15, W, top + dh * 0.25); g.lineTo(W, H); g.lineTo(0, H); g.fill();
      const cx = W / 2 - W * 0.12, cy = H - dh * 0.3, R = Math.min(dh * 0.9, W * 0.12), st = S.ui ? (S.input_().steer || 0) : 0; this.wheel = (this.wheel || 0) + (st * 1.6 - (this.wheel || 0)) * Math.min(1, dt * 8);
      g.save(); g.translate(cx, cy + R * 0.35); g.rotate(this.wheel); g.strokeStyle = '#111'; g.lineWidth = R * 0.16; g.beginPath(); g.arc(0, 0, R, Math.PI * 1.05, Math.PI * 1.95); g.stroke(); g.lineWidth = R * 0.12; g.beginPath(); g.moveTo(-R, 0); g.lineTo(R, 0); g.stroke(); g.fillStyle = '#ff4fa3'; g.beginPath(); g.arc(0, 0, R * 0.18, 0, 7); g.fill(); g.restore();
      const sx = W / 2 + W * 0.14, sy = H - dh * 0.42, sr = dh * 0.38, spd = Math.abs(v.speed || 0) / 9; g.fillStyle = '#0a0c12'; g.beginPath(); g.arc(sx, sy, sr, 0, 7); g.fill(); g.strokeStyle = '#35f0ff'; g.lineWidth = 3; g.beginPath(); g.arc(sx, sy, sr * 0.86, Math.PI * 0.75, Math.PI * 2.25); g.stroke();
      const ang = Math.PI * 0.75 + Math.min(1, spd / 160) * Math.PI * 1.5; g.strokeStyle = '#ff4fa3'; g.lineWidth = 4; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(ang) * sr * 0.8, sy + Math.sin(ang) * sr * 0.8); g.stroke(); g.fillStyle = '#fff'; g.font = `${sr * 0.45}px "Bebas Neue"`; g.textAlign = 'center'; g.fillText(Math.round(spd), sx, sy + sr * 0.6);
      return; }
    if (v) return; // bikes/boats: clean view
    // on foot: hand holding a phone (bottom right), sways while walking
    const sw = me.walk ? Math.sin(this.bob) * 10 : 0, bx = W - W * 0.17 + sw, by = H - H * 0.02 + Math.abs(sw) * 0.6, sz = Math.min(W, H) * 0.28, skin = '#' + SKINS[S.look.skin].toString(16).padStart(6, '0');
    g.save(); g.translate(bx, by); g.rotate(-0.18); g.fillStyle = '#' + CLOTH[S.look.topCol].toString(16).padStart(6, '0'); g.beginPath(); g.roundRect(-sz * 0.2, -sz * 0.1, sz * 0.5, sz * 0.7, 14); g.fill();
    g.fillStyle = '#16182a'; g.beginPath(); g.roundRect(-sz * 0.22, -sz * 0.75, sz * 0.4, sz * 0.72, 12); g.fill(); g.fillStyle = '#ff4fa3'; g.beginPath(); g.roundRect(-sz * 0.19, -sz * 0.71, sz * 0.34, sz * 0.62, 8); g.fill(); g.fillStyle = '#fff'; g.font = `${sz * 0.09}px "Bebas Neue"`; g.textAlign = 'center'; g.fillText(S.clockStr(), -sz * 0.02, -sz * 0.6);
    g.fillStyle = skin; g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 2; g.beginPath(); g.roundRect(-sz * 0.26, -sz * 0.25, sz * 0.5, sz * 0.32, 16); g.fill(); g.stroke(); g.beginPath(); g.roundRect(-sz * 0.29, -sz * 0.42, sz * 0.12, sz * 0.24, 8); g.fill(); g.stroke(); g.restore();
    // crosshair dot
    g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(W / 2, H * 0.5, 3, 0, 7); g.fill();
  }
}
function carBox(v, wid, len, H, top, base) { const c = v.color === 0xffffff ? (v.type === 'taxi' ? 0x3fbf5a : v.type === 'tow' ? 0xff8a2a : v.type === 'police' ? 0xf0f0f0 : 0xf4f4f4) : v.color; return { rot: v.a + Math.PI / 2, cx: v.x, cy: v.y, hw: wid / 2, hl: len / 2, H, col: top < 1 ? shadeInt(c, 0.9) : c, carTop: top < 1, glassFrom: H - 22, base: 0 }; }
function carCol(v) { return v.type === 'police' ? 0xe8ecf4 : v.type === 'taxi' ? 0x4fcf6a : v.type === 'tow' ? 0xff8a2a : (v.color ?? 0xffffff); }
function shadeInt(c, f) { return (Math.min(255, ((c >> 16) & 255) * f) << 16) | (Math.min(255, ((c >> 8) & 255) * f) << 8) | Math.min(255, (c & 255) * f); }
function pack(r, g, b) { return (255 << 24) | ((b < 0 ? 0 : b > 255 ? 255 : b | 0) << 16) | ((g < 0 ? 0 : g > 255 ? 255 : g | 0) << 8) | (r < 0 ? 0 : r > 255 ? 255 : r | 0); }
function shadeMix(p, s, fc, f) { const r = (p & 255) * s, g = ((p >> 8) & 255) * s, b = ((p >> 16) & 255) * s; return pack(r + (fc[0] - r) * f, g + (fc[1] - g) * f, b + (fc[2] - b) * f); }
export function skyCols(h, rain) { let top, bot; if (h < 5 || h > 21) { top = [8, 14, 40]; bot = [30, 40, 80]; } else if (h < 7) { const t = (h - 5) / 2; top = mix([8, 14, 40], [70, 140, 230], t); bot = mix([30, 40, 80], [255, 170, 120], t); } else if (h < 17.5) { top = [64, 148, 236]; bot = [190, 226, 250]; } else { const t = Math.min(1, (h - 17.5) / 3.5); top = mix([64, 148, 236], [40, 30, 90], t); bot = mix([190, 226, 250], [255, 140, 90], Math.min(1, t * 1.6)); if (t > 0.7) bot = mix(bot, [30, 40, 80], (t - 0.7) / 0.3); } if (rain > 0.1) { top = mix(top, [90, 100, 115], rain * 0.7); bot = mix(bot, [150, 158, 168], rain * 0.7); } return [top, bot]; }
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
// same placement rules as render.drawProps so every view shows the same trees
export function propFor(w, tx, ty) {
  const t = w.ter[ty * TW + tx], hsh = hash2(tx, ty, 77); if (t === undefined || isWaterT(t)) return null;
  const x = tx * T + 32 + (hash2(tx, ty, 78) - 0.5) * 40, y = ty * T + 32 + (hash2(tx, ty, 79) - 0.5) * 40;
  if (w.roadAt(x, y) || w.roadAt(x + 30, y) || w.roadAt(x, y + 30) || w.roadAt(x - 30, y) || w.roadAt(x, y - 30) || w.buildingAt(x, y) || w.buildingAt(x + 26, y + 26) || w.buildingAt(x - 26, y - 26)) return null;
  const blk = w.blocks[Math.floor(y / L) * NL + Math.floor(x / L)], d = w.district(x, y), id = d ? d.id : '', P = (kind, s) => ({ x, y, kind, w: kind === 'palm' ? s * 1.6 : kind === 'tree' ? s * 3.4 : kind === 'cypress' ? s * 3 : kind === 'cactus' ? 40 : 90, h: kind === 'palm' ? s * 5 : kind === 'tree' ? s * 4.4 : kind === 'cypress' ? s * 4.6 : kind === 'cactus' ? 70 : 90 });
  if (blk && blk.id === 'down' && !blk.park) return hsh < 0.08 ? P('palm', 30) : null;
  if (t === TER.SAND) { if (id === 'beach' || id === 'keys') { if (hsh < 0.1) return P('umbrella'); if (hsh < 0.16) return null; if (hsh < 0.22) return P('palm', 36); return null; } return hsh < 0.08 ? P('palm', 34) : null; }
  if (t === TER.GRASS || t === TER.PARK) { if (hsh < (id === 'sub' ? 0.1 : 0.14)) return (id === 'beach' || id === 'keys' || id === 'sub' || hsh < 0.05) ? P('palm', 34) : P('tree', 28); return null; }
  if (t === TER.SWAMP) return hsh < 0.22 ? P('cypress', 32) : null;
  if (t === TER.DESERT) return hsh < 0.06 ? P('cactus') : null;
  if (t === TER.FARM) return hsh < 0.04 ? P('tree', 22) : null;
  return null;
}
window.__drawPerson = (...a) => drawPerson(...a);
function drawPerson(g, cx, yb, h, L, now, walk, face) {
  const hx = c => '#' + c.toString(16).padStart(6, '0'), s = h / 64, ph = walk ? Math.sin(now * 10) * 0.5 : 0; L = L || {};
  g.save(); g.translate(cx, yb); g.scale(s * (face < 0 ? -1 : 1), s); g.lineWidth = 1.5 / Math.max(0.3, s); g.strokeStyle = '#1a1a22';
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(0, 0, 14, 3, 0, 0, 7); g.fill();
  g.fillStyle = hx(CLOTH[L.botCol ?? 1]); for (const sg of [-1, 1]) { g.save(); g.translate(0, -30); g.rotate(ph * sg); g.beginPath(); g.roundRect(-4, 0, 8, 30, 3); g.fill(); g.stroke(); g.fillStyle = hx(CLOTH[L.shoeCol ?? 0]); g.beginPath(); g.roundRect(-4, 26, 11, 5, 2); g.fill(); g.stroke(); g.restore(); g.fillStyle = hx(CLOTH[L.botCol ?? 1]); }
  g.fillStyle = hx(CLOTH[L.topCol ?? 0]); g.beginPath(); g.roundRect(-9, -52, 18, 25, 5); g.fill(); g.stroke();
  g.fillStyle = hx(SKINS[L.skin ?? 2]); g.save(); g.translate(0, -50); g.rotate(-ph); g.beginPath(); g.roundRect(-3, 0, 6, 20, 3); g.fill(); g.stroke(); g.restore();
  g.beginPath(); g.arc(0, -60, 8, 0, 7); g.fill(); g.stroke(); g.fillStyle = hx(HAIRC[L.hairCol ?? 0]); if (L.hair) { g.beginPath(); g.arc(0, -62, 8, Math.PI * 0.95, Math.PI * 2.05); g.fill(); if (L.hair === 2) g.fillRect(-8, -62, 4, 14); }
  if (L.glasses) { g.fillStyle = L.glasses === 2 ? '#ff4fa3' : '#111'; g.fillRect(2, -63, 7, 3); }
  g.restore();
}
function makeFallbackBillboards() { // used only until the Codex billboards in assets/fp/ load
  const mk = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; };
  return {
    palm: mk(64, 160, (g, w, h) => { g.strokeStyle = '#8a6238'; g.lineWidth = 7; g.beginPath(); g.moveTo(w / 2, h); g.quadraticCurveTo(w / 2 + 10, h / 2, w / 2, 30); g.stroke(); g.strokeStyle = '#2f8a3a'; g.lineWidth = 6; for (let k = 0; k < 7; k++) { const a = Math.PI + k / 6 * Math.PI; g.beginPath(); g.moveTo(w / 2, 30); g.quadraticCurveTo(w / 2 + Math.cos(a) * 20, 30 + Math.sin(a) * 20 - 6, w / 2 + Math.cos(a) * 30, 40 + Math.abs(Math.cos(a)) * 14); g.stroke(); } }),
    tree: mk(96, 120, (g, w, h) => { g.fillStyle = '#7a5530'; g.fillRect(w / 2 - 5, h * 0.55, 10, h * 0.45); g.fillStyle = '#3f8f3a'; g.beginPath(); g.arc(w / 2, h * 0.38, w * 0.42, 0, 7); g.fill(); g.fillStyle = '#5fae4a'; g.beginPath(); g.arc(w / 2 - 10, h * 0.32, w * 0.24, 0, 7); g.fill(); }),
    cypress: mk(80, 130, (g, w, h) => { g.fillStyle = '#6a5038'; g.fillRect(w / 2 - 6, h * 0.4, 12, h * 0.6); g.fillStyle = '#3f6a30'; g.beginPath(); g.ellipse(w / 2, h * 0.35, w * 0.4, h * 0.3, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(200,210,190,.7)'; for (let k = 0; k < 9; k++) { g.beginPath(); g.moveTo(10 + k * 7, h * 0.45); g.lineTo(10 + k * 7, h * 0.65); g.stroke(); } }),
    cactus: mk(48, 80, (g, w, h) => { g.fillStyle = '#4f9a4a'; g.beginPath(); g.roundRect(w / 2 - 7, 6, 14, h - 6, 7); g.fill(); g.beginPath(); g.roundRect(4, 26, 10, 24, 5); g.fill(); g.beginPath(); g.roundRect(w - 14, 18, 10, 22, 5); g.fill(); }),
    umbrella: mk(90, 90, (g, w, h) => { g.fillStyle = '#ddd'; g.fillRect(w / 2 - 2, 20, 4, h - 20); for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? '#fff' : '#ff4f7a'; g.beginPath(); g.moveTo(w / 2, 8); g.lineTo(k * w / 6, 30); g.lineTo((k + 1) * w / 6, 30); g.fill(); } }),
    lamp: mk(24, 150, (g, w, h) => { g.fillStyle = '#555'; g.fillRect(w / 2 - 2, 10, 4, h - 10); g.fillStyle = '#ffe9a8'; g.fillRect(2, 4, w - 4, 8); }),
  };
}
