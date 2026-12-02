// Traffic: AI cars drive the road lattice in the right-hand lane, brake for cars ahead, despawn far away.
import { L, NL, d2, angDiff, clamp } from '../util.js';
import { CAR_TYPES, PAINT, stepVehicle } from '../vehicles.js';
const MAX = 16, LANE = 32, NB = [];
export function install(S) {
  const w = S.world; let spawnT = 0;
  const inp = () => ({ thr: 0, brk: 0, steer: 0, hb: 0, boost: 0, up: 0, down: 0 });
  function pickNext(ai) { w.nbrs(ai.ti, ai.tj, NB); const opts = []; for (let k = 0; k < NB.length; k += 2) if (!(NB[k] === ai.fi && NB[k + 1] === ai.fj)) opts.push([NB[k], NB[k + 1]]); const n = opts.length ? opts[(Math.random() * opts.length) | 0] : [ai.fi, ai.fj]; ai.fi = ai.ti; ai.fj = ai.tj; ai.ti = n[0]; ai.tj = n[1]; }
  function target(ai) { const dx = ai.ti - ai.fi, dy = ai.tj - ai.fj; return [ai.ti * L - dy * LANE, ai.tj * L + dx * LANE]; } // right-hand lane
  function spawn() {
    const me = S.me, ang = Math.random() * 6.283, dist = 1300 + Math.random() * 700, n = w.nearestNode(me.x + Math.cos(ang) * dist, me.y + Math.sin(ang) * dist); if (!n) return;
    w.nbrs(n[0], n[1], NB); if (!NB.length) return; const k = ((Math.random() * NB.length / 2) | 0) * 2, ai = { fi: n[0], fj: n[1], ti: NB[k], tj: NB[k + 1], inp: inp(), want: 300 + Math.random() * 140 };
    const dx = ai.ti - ai.fi, dy = ai.tj - ai.fj, x = n[0] * L - dy * LANE + dx * 110, y = n[1] * L + dx * LANE + dy * 110;
    for (const v of S.vehicles) if (d2(v.x, v.y, x, y) < 200 * 200) return;
    if (w.HB[0] === undefined) return; const sx = Math.abs(x - S.cam.midPoint.x), sy = Math.abs(y - S.cam.midPoint.y); if (sx < S.cam.width / S.zoom / 2 + 100 && sy < S.cam.height / S.zoom / 2 + 100) return;
    const v = S.addVehicle(CAR_TYPES[(Math.random() * CAR_TYPES.length) | 0], x, y, Math.atan2(dy, dx), PAINT[(Math.random() * PAINT.length) | 0]); v.ai = ai; v.driver = 'ai'; v.traffic = 1;
  }
  S.driveAI = (v, dt) => { // generic lane follower (also used by police when not pursuing)
    const ai = v.ai, [tx, ty] = target(ai); if (d2(v.x, v.y, tx, ty) < 70 * 70) pickNext(ai);
    const [gx, gy] = target(ai), want = Math.atan2(gy - v.y, gx - v.x), da = angDiff(v.a, want), I = ai.inp;
    I.steer = clamp(da * 2.5, -1, 1); let spd = ai.want * (Math.abs(da) > 0.5 ? 0.45 : 1);
    const fx = Math.cos(v.a), fy = Math.sin(v.a); ai.block = 0;
    for (const o of S.vehicles) { if (o === v || o.sunk) continue; const rx = o.x - v.x, ry = o.y - v.y, f = rx * fx + ry * fy; if (f > 0 && f < 190 && Math.abs(-rx * fy + ry * fx) < 46) { spd = Math.min(spd, (f - 90) * 2); ai.block = 1; } }
    const me = S.me; if (!me.veh) { const rx = me.x - v.x, ry = me.y - v.y, f = rx * fx + ry * fy; if (f > 0 && f < 160 && Math.abs(-rx * fy + ry * fx) < 40) { spd = 0; if (!ai.honk || ai.honk < S.time.now) { ai.honk = S.time.now + 3000; } } }
    const vf = v.speed || 0; I.thr = vf < spd ? 1 : 0; I.brk = vf > spd + 40 ? 1 : 0; I.hb = 0;
    stepVehicle(v, I, dt, w, S.env);
  };
  S.events.on('carjack', v => { if (v.traffic) { v.traffic = 0; S.ui.toast('You yanked the driver out!'); S.events.emit('crime', 1, 'Carjacking', v.x, v.y); } });
  S.events.on('enterVeh', v => { v.ai = null; v.traffic = 0; });
  S.hooks.push({ update(dt) {
    spawnT -= dt; const me = S.me; let n = 0;
    for (let i = S.vehicles.length - 1; i >= 0; i--) { const v = S.vehicles[i]; if (!v.traffic) continue; if (v.hp <= 0 || d2(v.x, v.y, me.x, me.y) > 2600 * 2600) { if (v.hp <= 0 && d2(v.x, v.y, me.x, me.y) < 2600 * 2600) { v.ai = null; v.traffic = 0; v.driver = null; continue; } S.freeSpr(v); S.vehicles.splice(i, 1); continue; } n++; S.driveAI(v, dt); }
    if (spawnT <= 0 && n < MAX) { spawnT = 0.25; spawn(); }
  } });
  window.__game.traffic = () => S.vehicles.filter(v => v.traffic).length;
}
