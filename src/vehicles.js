// Vehicle types, arcade-real physics, placeholder textures.
import { clamp, angDiff } from './util.js';
import { TER, isWaterT } from './world.js';
export const VT = {
  sedan: { name: 'Leisuro Blinkmaster', len: 92, wid: 46, acc: 520, brake: 900, max: 560, grip: 7, turn: 2.6, mass: 1.1, hp: 100, tint: 1, price: 900 },
  sports: { name: 'Palmetti Tanlinea', len: 94, wid: 46, acc: 860, brake: 1200, max: 900, grip: 8.5, turn: 3.0, mass: 0.9, hp: 80, tint: 1, price: 4000 },
  muscle: { name: 'Hurrikane Eyewall', len: 98, wid: 48, acc: 800, brake: 950, max: 820, grip: 5.6, turn: 2.6, mass: 1.2, hp: 110, tint: 1, over: 1, price: 2500 },
  pickup: { name: 'Bogwagon Hushpuppy', len: 104, wid: 52, acc: 560, brake: 850, max: 600, grip: 6, turn: 2.3, mass: 1.6, hp: 150, tint: 1, offroad: 1, price: 1400 },
  van: { name: 'Sunvex HOAsis', len: 100, wid: 50, acc: 460, brake: 800, max: 520, grip: 6.5, turn: 2.2, mass: 1.5, hp: 130, tint: 1, price: 800 },
  police: { name: 'Leisuro Sirenade', len: 94, wid: 46, acc: 760, brake: 1100, max: 840, grip: 8, turn: 2.9, mass: 1.3, hp: 140, price: 0 },
  taxi: { name: 'Pelican Shortcut', len: 92, wid: 46, acc: 560, brake: 950, max: 600, grip: 7, turn: 2.7, mass: 1.1, hp: 100, price: 700 },
  tow: { name: 'Hookline Finders Keepers', len: 112, wid: 52, acc: 480, brake: 800, max: 540, grip: 6.5, turn: 2.1, mass: 1.9, hp: 170, price: 1000 },
  bike: { name: 'Skidmark Flatline', len: 60, wid: 24, acc: 980, brake: 1200, max: 880, grip: 9, turn: 3.4, mass: 0.5, hp: 60, tint: 1, bike: 1, price: 1800 },
  atv: { name: 'Muckrat Squelchmaster', len: 66, wid: 40, acc: 640, brake: 900, max: 520, grip: 7.5, turn: 3.2, mass: 0.7, hp: 80, offroad: 1, price: 900 },
  boat: { name: 'Salt Lick Tax Shelter', len: 130, wid: 56, acc: 520, brake: 400, max: 760, grip: 1.6, turn: 1.9, mass: 1.5, hp: 150, water: 1, price: 3000 },
  jetski: { name: 'Wakewasp Spring Break', len: 70, wid: 34, acc: 760, brake: 500, max: 720, grip: 1.3, turn: 3.1, mass: 0.5, hp: 70, water: 1, price: 1200 },
  plane: { name: 'Crophopper Manifesto', len: 150, wid: 180, acc: 300, brake: 300, max: 1100, grip: 5, turn: 1.3, mass: 2, hp: 120, air: 'plane', takeoff: 520, stall: 380, price: 9000 },
  jet: { name: 'Offshore Loophole', len: 200, wid: 200, acc: 380, brake: 300, max: 1700, grip: 5, turn: 0.9, mass: 3, hp: 160, air: 'plane', takeoff: 700, stall: 540, price: 25000 },
  heli: { name: 'Hoverly Gawker', len: 140, wid: 76, acc: 520, brake: 500, max: 720, grip: 3, turn: 2.2, mass: 1.6, hp: 140, air: 'heli', price: 12000 },
};
export const CAR_TYPES = ['sedan', 'sedan', 'sedan', 'sports', 'muscle', 'pickup', 'van', 'van', 'taxi', 'bike'];
export const PAINT = [0xffffff, 0xe83a3a, 0x2f6fe8, 0x111318, 0xffd23a, 0x3fcf6a, 0xff7fbf, 0x35d6e8, 0xb0b4bc, 0xff8a2a, 0x8a4fd8, 0xf2ead8];
const SURF = { [TER.SAND]: [0.55, 0.55], [TER.GRASS]: [0.65, 0.7], [TER.PARK]: [0.65, 0.7], [TER.SWAMP]: [0.55, 0.55], [TER.MUD]: [0.4, 0.4], [TER.DESERT]: [0.7, 0.7], [TER.FARM]: [0.6, 0.65], [TER.CONC]: [1, 1], [TER.RUNWAY]: [1, 1] };
// returns [grip, top] multipliers
export function surface(w, x, y, wet, P) {
  if (w.roadAt(x, y)) { const t = w.roadAt(x, y); return t === 3 ? [0.75, 0.8] : [wet ? 0.72 : 1, 1]; }
  const s = SURF[w.ter_(x, y)] || [1, 1]; return P.offroad ? [Math.max(s[0], 0.85), Math.max(s[1], 0.9)] : s;
}
export function newVehicle(type, x, y, a, color) { const P = VT[type]; return { type, P, x, y, a, vx: 0, vy: 0, av: 0, hp: P.hp, nos: 1, color: color ?? 0xffffff, alt: 0, driver: null, fire: 0, slip: 0, sink: 0, air: 0, id: Math.random().toString(36).slice(2, 8), lights: false, siren: false, rpm: 0, gear: 1 }; }
const tmp = {};
export function stepVehicle(v, inp, dt, w, env) {
  const P = v.P; if (v.hp <= 0) { inp = NO; }
  if (P.air === 'heli') return stepHeli(v, inp, dt, w);
  const fx = Math.cos(v.a), fy = Math.sin(v.a); let vf = v.vx * fx + v.vy * fy, vl = -v.vx * fy + v.vy * fx;
  const t = w.ter_(v.x, v.y), onRoad = w.roadAt(v.x, v.y) > 0, wet = isWaterT(t) && (P.water || !w.deckAt(v.x, v.y, v.h || 0));
  let grip = 1, top = 1;
  if (P.water) { if (wet) { grip = 1; top = 1; v.bob = (v.bob || 0) + dt * (2 + Math.abs(vf) / 200); } else { grip = 3; top = 0.08; } }
  else if (P.air === 'plane' && v.alt > 0) { grip = 2; top = 1; }
  else { [grip, top] = surface(w, v.x, v.y, env.rain, P); if (wet && !v.alt) { v.sink += dt; top = 0.15; } else v.sink = 0; }
  const boost = inp.boost && v.nos > 0 && inp.thr > 0; if (boost) v.nos = Math.max(0, v.nos - dt * 0.35); else v.nos = Math.min(1, v.nos + dt * 0.06);
  const max = P.max * top * (boost ? 1.4 : 1);
  if (inp.thr > 0) { const f = P.acc * (1 - 0.85 * clamp(vf / max, 0, 1) ** 2) * (boost ? 1.8 : 1); if (vf < max) vf += f * dt * inp.thr; }
  if (inp.brk > 0) { if (vf > 15) vf -= P.brake * dt; else if (vf > -max * 0.35) vf -= P.acc * 0.6 * dt; }
  if (inp.thr <= 0 && inp.brk <= 0) vf -= vf * 0.9 * dt;
  vf -= vf * Math.abs(vf) * 0.00035 * dt + vf * (0.22 + (1 - top) * 1.4) * dt;
  let g = P.grip * grip; if (inp.brk && vf > 60) g *= 1.15; if (P.over && inp.thr && Math.abs(inp.steer) > 0.3 && Math.abs(vf) > 200) g *= 0.5; if (inp.hb) { g = P.water ? 0.6 : 1.1; vf -= vf * 0.9 * dt; }
  vl -= vl * Math.min(1, g * dt); v.slip = Math.abs(vl);
  const sp = clamp(Math.abs(vf) / 200, 0, 1) * (1 - clamp((Math.abs(vf) - 450) / 1000, 0, 0.5)), dir = vf >= 0 ? 1 : -1;
  const tav = inp.steer * P.turn * sp * dir * (inp.hb ? 1.5 : 1); v.av += (tav - v.av) * Math.min(1, 9 * dt); v.a += v.av * dt;
  if (P.air === 'plane') { // altitude
    if (v.alt <= 0) { if (vf > P.takeoff && inp.up) v.alt = 0.02; }
    else { if (inp.up) v.alt = Math.min(1, v.alt + dt * 0.35); if (inp.down) v.alt -= dt * 0.35; if (vf < P.stall) v.alt -= dt * 0.25; vf = Math.max(vf, P.stall * 0.6);
      if (v.alt <= 0) { v.alt = 0; const ok = (t === TER.RUNWAY || onRoad || t === TER.CONC) && vf < P.takeoff * 1.25; if (!ok) { v.hp = 0; env.crash && env.crash(v); } } }
  }
  v.vx = fx * vf - fy * vl; v.vy = fy * vf + fx * vl; v.x += v.vx * dt; v.y += v.vy * dt; v.speed = vf; v.rpm = clamp(Math.abs(vf) / max, 0, 1);
  if (!P.air && !P.water) { const z = w.zAt(v.x, v.y) / 255, h = v.h || 0; if (Math.abs(z - h) < 0.3) v.h = z; else if (z < h) { v.h = Math.max(z, h - dt * 2.2); if (v.h <= z + 0.01 && h - z > 0.4) { v.hp -= 8; env.impact && env.impact(v, 300, v.x, v.y); } } } // elevated highways: follow ramps up, pass under overpasses, fall off edges
  if ((!P.air || v.alt < 0.05) && (v.h || 0) < 0.3) collideWorld(v, w, env);
  v.x = clamp(v.x, 40, w.size - 40); v.y = clamp(v.y, 40, w.size - 40);
}
const NO = { thr: 0, brk: 0, steer: 0, hb: 1, boost: 0, up: 0, down: 0 };
function stepHeli(v, inp, dt, w) {
  if (inp.up) v.alt = Math.min(1, v.alt + dt * 0.5); if (inp.down) v.alt = Math.max(0, v.alt - dt * 0.5);
  const fly = v.alt > 0.08, fx = Math.cos(v.a), fy = Math.sin(v.a);
  if (fly) { v.av += (inp.steer * v.P.turn - v.av) * Math.min(1, 6 * dt); v.a += v.av * dt; const ac = (inp.thr - inp.brk * 0.6) * v.P.acc; v.vx += fx * ac * dt; v.vy += fy * ac * dt; }
  else { v.av = 0; v.vx *= 0.9; v.vy *= 0.9; }
  v.vx -= v.vx * 0.9 * dt; v.vy -= v.vy * 0.9 * dt; v.x += v.vx * dt; v.y += v.vy * dt; v.speed = Math.hypot(v.vx, v.vy); v.rpm = v.alt > 0 ? 0.6 + v.speed / 1500 : 0.2; v.slip = 0;
  v.x = clamp(v.x, 40, w.size - 40); v.y = clamp(v.y, 40, w.size - 40);
}
export function collideWorld(v, w, env) {
  const P = v.P, fx = Math.cos(v.a), fy = Math.sin(v.a), off = P.len * 0.27, rad = P.wid * 0.55; let imp = 0;
  for (const s of [1, -1]) { const cx = v.x + fx * off * s, cy = v.y + fy * off * s; if (w.collide(cx, cy, rad, tmp)) { const nl = Math.hypot(tmp.nx, tmp.ny) || 1, nx = tmp.nx / nl, ny = tmp.ny / nl; v.x += tmp.x - cx; v.y += tmp.y - cy; const vn = v.vx * nx + v.vy * ny; if (vn < 0) { v.vx -= 1.35 * vn * nx; v.vy -= 1.35 * vn * ny; v.vx *= 0.8; v.vy *= 0.8; imp = Math.max(imp, -vn); v.av += s * (fx * ny - fy * nx) * vn * 0.004; } } }
  if (imp > 140) { v.hp -= (imp - 140) * 0.07 / P.mass; env.impact && env.impact(v, imp, v.x, v.y); }
}
export function collideVehicles(a, b, env) {
  if ((a.alt > 0.05) !== (b.alt > 0.05)) return; if (a.alt > 0.05) return; if (Math.abs((a.h || 0) - (b.h || 0)) > 0.3) return;
  const ra = (a.P.len + a.P.wid) * 0.27, rb = (b.P.len + b.P.wid) * 0.27, dx = b.x - a.x, dy = b.y - a.y, dd = dx * dx + dy * dy, R = ra + rb; if (dd >= R * R || dd < 1) return;
  const d = Math.sqrt(dd), nx = dx / d, ny = dy / d, pen = R - d, ma = a.P.mass, mb = b.P.mass, tm = ma + mb; a.x -= nx * pen * mb / tm; a.y -= ny * pen * mb / tm; b.x += nx * pen * ma / tm; b.y += ny * pen * ma / tm;
  const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (rv > 0) return; const j = -(1.3) * rv / (1 / ma + 1 / mb); a.vx -= j * nx / ma; a.vy -= j * ny / ma; b.vx += j * nx / mb; b.vy += j * ny / mb;
  if (-rv > 120) { a.hp -= (-rv - 120) * 0.05 / ma; b.hp -= (-rv - 120) * 0.05 / mb; env.impact && env.impact(a, -rv, (a.x + b.x) / 2, (a.y + b.y) / 2, b); }
}
// placeholder art until Codex finishes (front points up, white paint)
export function placeholder(type) {
  const P = VT[type], W = Math.ceil(P.wid * 1.4), H = Math.ceil(P.len * 1.4), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), cx = W / 2;
  if (P.air === 'plane') { g.fillStyle = '#eee'; g.fillRect(4, H * 0.35, W - 8, H * 0.14); g.fillRect(cx - W * 0.18, H * 0.82, W * 0.36, H * 0.08); g.beginPath(); g.ellipse(cx, H / 2, W * 0.07, H * 0.45, 0, 0, 7); g.fill(); g.strokeStyle = '#333'; g.lineWidth = 2; g.stroke(); return c; }
  g.fillStyle = '#222'; const ww = P.wid * 1.2, ll = P.len * 1.2, x0 = cx - ww / 2, y0 = H / 2 - ll / 2;
  if (!P.water && !P.air) for (const [a, b] of [[0.12, 0.15], [0.12, 0.75], [0.88, 0.15], [0.88, 0.75]]) g.fillRect(x0 + ww * a - 5, y0 + ll * b, 10, ll * 0.14);
  g.fillStyle = type === 'police' ? '#f4f4f4' : type === 'taxi' ? '#3fbf5a' : type === 'tow' ? '#ff8a2a' : '#f4f4f4'; g.strokeStyle = '#1a1a22'; g.lineWidth = 3; g.beginPath(); g.roundRect(x0 + 4, y0, ww - 8, ll, P.water ? [ww / 2, ww / 2, 8, 8] : 12); g.fill(); g.stroke();
  g.fillStyle = '#26324a'; g.beginPath(); g.roundRect(x0 + 9, y0 + ll * 0.22, ww - 18, ll * 0.18, 5); g.fill(); g.beginPath(); g.roundRect(x0 + 9, y0 + ll * 0.66, ww - 18, ll * 0.12, 5); g.fill();
  if (type === 'police') { g.fillStyle = '#e33'; g.fillRect(cx - 12, y0 + ll * 0.48, 12, 7); g.fillStyle = '#36f'; g.fillRect(cx, y0 + ll * 0.48, 12, 7); }
  if (type === 'heli') { g.fillStyle = '#ddd'; g.fillRect(cx - 4, y0 + ll * 0.6, 8, ll * 0.45); }
  return c;
}
