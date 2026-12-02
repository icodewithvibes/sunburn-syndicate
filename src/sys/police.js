// GBPD: wanted level 1-5. Crimes raise it; cops spawn off-screen and pursue; roadblocks at 3+, helicopter at 4+.
// Escape by staying out of sight (no cop within SIGHT) until the timer runs out. Busted = caught while stopped.
import { L, d2, angDiff, clamp } from '../util.js';
import { stepVehicle } from '../vehicles.js';
import { audio } from '../audio.js';
const SIGHT = 750, NB = [];
export function install(S) {
  const w = S.world, W = S.wanted = { level: 0, unseen: 0, bust: 0 }, cops = [], starsEl = document.getElementById('stars'); let spawnT = 0, heli = null, heliLight = null;
  const setLevel = (n, why) => { n = clamp(n, 0, 5); if (n > W.level) { S.ui.toast('🚨 ' + (why || 'Crime') + ' — wanted ' + '★'.repeat(n)); audio.siren(true); } W.level = n; W.unseen = 0; if (n === 0) clear(); };
  S.events.on('crime', (lvl, why) => { setLevel(Math.max(W.level + (W.level ? 1 : 0), lvl), why); S.events.emit('crimeReported', why); });
  S.events.on('impact', (v, imp, o) => { if ((v.cop && o === S.me.veh) || (o && o.cop && v === S.me.veh)) if (imp > 150) S.events.emit('crime', 1, 'Assaulting an officer'); });
  S.events.on('explode', v => { if (v.cop) S.events.emit('crime', 3, 'Cop car destroyed'); });
  S.events.on('enterVeh', v => { if (v.cop) S.events.emit('crime', 2, 'Stole a police cruiser'); });
  S.events.on('respawn', () => setLevel(0));
  function clear() { for (const c of cops) { c.cop = 0; c.siren = false; c.ai = null; c.driver = c.parked ? null : c.driver; if (!c.parked) { S.freeSpr(c); const i = S.vehicles.indexOf(c); if (i >= 0) S.vehicles.splice(i, 1); } } cops.length = 0; if (heli) { heli.destroy(); heliLight.destroy(); heli = null; } audio.siren(false); }
  function spawnCop(road) {
    const P = S.me, v = P.veh, hx = v ? Math.cos(v.a) : 0, hy = v ? Math.sin(v.a) : 0, me = W.unseen > 0.5 ? { x: W.lx ?? P.x, y: W.ly ?? P.y } : P; // out of sight: reinforcements go to the last-seen spot
    const ang = road ? Math.atan2(hy, hx) : Math.random() * 6.283, dist = road ? 1100 : 1000 + Math.random() * 400, n = w.nearestNode(me.x + Math.cos(ang) * dist, me.y + Math.sin(ang) * dist); if (!n) return;
    const x = n[0] * L, y = n[1] * L; if (d2(x, y, me.x, me.y) < 700 * 700) return;
    if (road) { for (const s of [-1, 1]) { const c = S.addVehicle('police', x + s * 50 * Math.abs(hy) , y + s * 50 * Math.abs(hx), ang + Math.PI / 2); c.cop = 1; c.parked = 1; c.siren = true; c.driver = 'ai'; cops.push(c); } S.ui.toast('🚧 Roadblock ahead!'); return; }
    const c = S.addVehicle('police', x, y, Math.atan2(me.y - y, me.x - x)); c.cop = 1; c.siren = true; c.driver = 'ai'; c.pin = { thr: 0, brk: 0, steer: 0, hb: 0, boost: 0, up: 0, down: 0 }; cops.push(c);
  }
  function pursue(c, dt) {
    // cops chase what they can see; out of sight they only know your LAST-SEEN spot and search there
    const me0 = S.me, vis = W.unseen < 0.5, me = vis ? me0 : { x: W.lx ?? me0.x, y: W.ly ?? me0.y }, t = vis ? (me0.veh || me0) : {}, lead = vis && me0.veh ? 0.45 : 0, far = d2(c.x, c.y, me.x, me.y) > 650 * 650;
    // far away: follow a road route (never straight across water/buildings); close: direct pursuit
    let tx = me.x + (t.vx || 0) * lead, ty = me.y + (t.vy || 0) * lead;
    if (far) { c.rt = (c.rt || 0) - dt; if (c.rt <= 0 || !c.route) { c.rt = 1.2; c.route = w.route(c.x, c.y, me.x, me.y); c.ri = 1; } const r = c.route; if (r) { while (c.ri < r.length - 1 && d2(c.x, c.y, r[c.ri][0], r[c.ri][1]) < 110 * 110) c.ri++; tx = r[c.ri][0]; ty = r[c.ri][1]; } }
    else if (!vis) { const a = (c.sa = (c.sa ?? Math.random() * 6.28) + dt * 0.5); tx = me.x + Math.cos(a) * 380; ty = me.y + Math.sin(a) * 380; } // circle the search area
    const want = Math.atan2(ty - c.y, tx - c.x), da = angDiff(c.a, want), I = c.pin, dist = Math.sqrt(d2(c.x, c.y, me.x, me.y));
    I.steer = clamp(da * 3, -1, 1); const close = dist < 170; I.thr = close && !me0.veh ? 0 : 1; I.brk = (Math.abs(da) > 1.9 && (c.speed || 0) > 250) || (close && !me0.veh) ? 1 : 0; I.hb = Math.abs(da) > 1.2 && (c.speed || 0) > 350 ? 1 : 0; I.boost = W.level >= 3 && dist > 500 ? 1 : 0;
    if (Math.abs(da) > 2.4 && (c.speed || 0) < 60) { I.thr = 0; I.brk = 1; I.steer = -I.steer; } // reverse out when stuck facing away
    c.stuck = (c.speed || 0) < 20 && I.thr ? (c.stuck || 0) + dt : 0; if (c.stuck > 2.5) { c.a += Math.PI * 0.6; c.stuck = 0; }
    stepVehicle(c, I, dt, w, S.env);
  }
  S.hooks.push({ update(dt) {
    const me = S.me; if (!W.level) return;
    for (let i = cops.length - 1; i >= 0; i--) { const c = cops[i]; if (c.hp <= 0 || c.driver === 'me') { cops.splice(i, 1); c.cop = c.driver === 'me' ? c.cop : 0; continue; } if (!c.parked) pursue(c, dt); if (d2(c.x, c.y, me.x, me.y) > 3500 * 3500 && !c.parked) { S.freeSpr(c); S.vehicles.splice(S.vehicles.indexOf(c), 1); cops.splice(i, 1); } }
    const want = [0, 1, 2, 4, 5, 7][W.level]; spawnT -= dt; if (spawnT <= 0 && cops.filter(c => !c.parked).length < want) { spawnT = 2.5; spawnCop(false); }
    if (W.level >= 3 && !cops.some(c => c.parked) && me.veh && Math.abs(me.veh.speed || 0) > 300 && Math.random() < dt * 0.1) spawnCop(true);
    let seen = false; for (const c of cops) if (d2(c.x, c.y, me.x, me.y) < SIGHT * SIGHT) { seen = true; break; }
    if (W.level >= 4) { if (!heli) { heli = S.add.image(me.x - 900, me.y - 900, 'v_heli').setDepth(80).setScale(1.1); heliLight = S.add.image(me.x, me.y, 'glow').setDepth(902).setScale(3).setBlendMode(Phaser.BlendModes.ADD); S.ui.toast('🚁 GBPD chopper inbound!'); } const t = S.time.now / 1000, ax = W.unseen > 0.5 ? (W.lx ?? me.x) : me.x, ay = W.unseen > 0.5 ? (W.ly ?? me.y) : me.y, hx = ax + Math.cos(t * 0.6) * 260, hy = ay + Math.sin(t * 0.6) * 260; { const ddx = hx - heli.x, ddy = hy - heli.y, dd = Math.hypot(ddx, ddy) || 1, st = Math.min(dd, 560 * dt); heli.x += ddx / dd * st; heli.y += ddy / dd * st; /* chopper tops out at 560 px/s: a fast car can outrun it */ } heli.rotation = t * 0.6 + Math.PI; heliLight.setPosition(heli.x + Math.sin(t * 2) * 60, heli.y + 120 + Math.cos(t * 1.7) * 60).setAlpha(0.6); if (d2(heli.x, heli.y, me.x, me.y) < 520 * 520) seen = true; }
    const lose = 6 + W.level * 3; if (seen) { W.unseen = 0; W.lx = me.x; W.ly = me.y; } else { W.unseen += dt; if (W.unseen > lose) { S.ui.toast('😎 You lost the cops'); setLevel(0); S.events.emit('evaded'); return; } }
    // busted: a cop is right on you and you're (nearly) stopped
    const stopped = !me.veh || Math.abs(me.veh.speed || 0) < 40; let near = false; for (const c of cops) if (!c.parked && d2(c.x, c.y, me.x, me.y) < 190 * 190 && Math.abs(c.speed || 0) < 120) near = true;
    W.bust = near && stopped ? W.bust + dt : Math.max(0, W.bust - dt); if (W.bust > 2.5) busted();
  }, render() {
    starsEl.textContent = W.level ? '★'.repeat(W.level) + '☆'.repeat(5 - W.level) : ''; starsEl.classList.toggle('blink', W.level > 0 && W.unseen > 0.5);
    const t = S.time.now; for (const c of cops) { const s = S.vehSprites.get(c); if (s) s.body.setTint(((t / 160) | 0) % 2 ? 0xffd0d0 : 0xd0d8ff); }
    if (W.bust > 0.3) { S.ui.mission('🚓 Getting busted… MOVE!'); W.msg = 1; } else if (W.msg) { S.ui.mission(null); W.msg = 0; }
  } });
  function busted() {
    const me = S.me, fine = Math.floor(S.save.cash * 0.1) + 100 * W.level; S.save.cash = Math.max(0, S.save.cash - fine); const lostBags = (S.save.stash || []).length; S.save.stash = [];
    if (me.veh) { me.veh.driver = null; me.veh = null; audio.engine(null); }
    const st = w.pois.filter(p => p.type === 'police').sort((a, b) => d2(a.x, a.y, me.x, me.y) - d2(b.x, b.y, me.x, me.y))[0]; S.cam.fade(500, 0, 0, 0);
    setTimeout(() => { me.x = st.x; me.y = st.y + 40; S.cam.fadeIn(600); S.ui.toast('🚔 BUSTED. Fine: $' + fine + (lostBags ? ' · stash confiscated' : ''), 5000); S.ui.mission(null); }, 550); W.bust = 0; setLevel(0); S.events.emit('busted');
  }
  window.__game.wanted = W; window.__game.cops = () => cops.length; window.__game.crime = (n, why) => S.events.emit('crime', n || 1, why || 'Debug crime');
}
