// Traffic: AI cars follow the road graph (src/roads.js) in a right-hand lane chosen by road class, take random turns at
// junctions (no U-turns unless it's a dead end), brake for cars and people ahead, and despawn far away.
import { d2, angDiff, clamp } from '../util.js';
import { CLS } from '../roads.js';
import { CAR_TYPES, PAINT, stepVehicle } from '../vehicles.js';
const MAX = 18;
export function install(S) {
  const w = S.world, E = w.edges, N = w.nodes; let spawnT = 0;
  const inp = () => ({ thr: 0, brk: 0, steer: 0, hb: 0, boost: 0, up: 0, down: 0 });
  const laneOf = (e, ai) => { const L = CLS[e.cls].lanes; return L[Math.min(ai.lane, L.length - 1)]; };
  // point k on the current edge, in travel direction, shifted into the lane
  function target(ai) { const e = E[ai.e], P = e.pts, n = P.length, i = ai.fwd ? ai.k : n - 1 - ai.k, a = P[Math.max(0, Math.min(n - 1, ai.fwd ? i - 1 : i + 1))], b = P[Math.max(0, Math.min(n - 1, ai.fwd ? i + 1 : i - 1))];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1, off = laneOf(e, ai); dx /= l; dy /= l; return [P[i][0] - dy * off, P[i][1] + dx * off, speedOf(e)]; }
  const speedOf = e => ({ hw: 640, art: 430, col: 360, res: 280, ramp: 420, alley: 160, dirt: 220 })[e.cls] || 300;
  function nextEdge(ai) { const e = E[ai.e], node = ai.fwd ? e.b : e.a, opts = N[node].e.filter(i => i !== ai.e && !E[i].dead && E[i].cls !== 'alley');
    const pick = opts.length ? opts[(Math.random() * opts.length) | 0] : ai.e; const ne = E[pick]; ai.fwd = pick === ai.e ? !ai.fwd : ne.a === node; ai.e = pick; ai.k = 1; ai.lane = Math.min(ai.lane, CLS[ne.cls].lanes.length - 1); }
  function spawn() {
    const me = S.me, ang = Math.random() * 6.283, dist = 1300 + Math.random() * 700, x0 = me.x + Math.cos(ang) * dist, y0 = me.y + Math.sin(ang) * dist;
    const h = w.net.nearestEdgePt(x0, y0, e => e.cls !== 'alley' && e.cls !== 'dirt' && e.len > 200, 900); if (!h) return; const e = h.e, ai = { e: e.id, fwd: Math.random() < 0.5, k: 0, lane: (Math.random() * CLS[e.cls].lanes.length) | 0, inp: inp(), want: 1 };
    ai.k = ai.fwd ? h.k : e.pts.length - 1 - h.k; if (ai.k >= e.pts.length - 2) return; const [x, y] = target(ai), [x2, y2] = (ai.k++, target(ai));
    for (const v of S.vehicles) if (d2(v.x, v.y, x, y) < 200 * 200) return;
    const sx = Math.abs(x - S.cam.midPoint.x), sy = Math.abs(y - S.cam.midPoint.y); if (sx < S.cam.width / S.zoom / 2 + 100 && sy < S.cam.height / S.zoom / 2 + 100) return;
    const v = S.addVehicle(CAR_TYPES[(Math.random() * CAR_TYPES.length) | 0], x, y, Math.atan2(y2 - y, x2 - x), PAINT[(Math.random() * PAINT.length) | 0]); v.ai = ai; v.driver = 'ai'; v.traffic = 1; v.h = w.zAt(x, y) / 255; ai.want = 0.85 + Math.random() * 0.25;
  }
  S.driveAI = (v, dt) => { // generic lane follower (also used by police when not pursuing)
    const ai = v.ai; if (ai.e === undefined) return; let [tx, ty, top] = target(ai);
    while (d2(v.x, v.y, tx, ty) < 64 * 64) { ai.k++; if (ai.k >= E[ai.e].pts.length) nextEdge(ai); [tx, ty, top] = target(ai); }
    const want = Math.atan2(ty - v.y, tx - v.x), da = angDiff(v.a, want), I = ai.inp;
    I.steer = clamp(da * 2.5, -1, 1); let spd = top * ai.want * (Math.abs(da) > 0.5 ? 0.45 : 1);
    const fx = Math.cos(v.a), fy = Math.sin(v.a); ai.block = 0; ai.ghost = Math.max(0, (ai.ghost || 0) - dt);
    if (!ai.ghost) for (const o of S.vehicles) { if (o === v || o.sunk || Math.abs((o.h || 0) - (v.h || 0)) > 0.3) continue; const rx = o.x - v.x, ry = o.y - v.y; if (Math.abs(rx) > 220 || Math.abs(ry) > 220) continue; const f = rx * fx + ry * fy; if (f > 0 && f < 190 && Math.abs(-rx * fy + ry * fx) < 40) { spd = Math.min(spd, (f - 90) * 2); ai.block = 1; } }
    const me = S.me; if (!me.veh && !(v.h > 0.5)) { const rx = me.x - v.x, ry = me.y - v.y, f = rx * fx + ry * fy; if (f > 0 && f < 160 && Math.abs(-rx * fy + ry * fx) < 40) spd = 0; }
    const vf = v.speed || 0; ai.stall = vf < 25 ? (ai.stall || 0) + dt : 0; if (ai.stall > 2.5) { ai.ghost = 2; ai.stall = 0; } // deadlock breaker: after 2.5 s stuck, ignore other cars briefly
    I.thr = vf < spd ? 1 : 0; I.brk = vf > spd + 40 ? 1 : 0; I.hb = 0;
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
