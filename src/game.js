// Main Phaser scene: streaming world, player, vehicles, camera, lighting, HUD glue.
import { L, NL, WORLD, clamp, lerp, angDiff, d2, fmt, rng, hash2 } from './util.js';
import { TER, isWaterT } from './world.js';
import { CH, drawChunk, initPatterns, setImages, makeBaseMap, patOf } from './render.js';
import { VT, PAINT, CAR_TYPES, newVehicle, stepVehicle, collideVehicles, placeholder } from './vehicles.js';
import { ensureLookTexture } from './look.js';
import { audio } from './audio.js';
import { Views } from './views.js';
export const G = { scene: null }; window.__game = G;
const VEH_ART = ['sedan', 'sports', 'muscle', 'pickup', 'van', 'police', 'taxi', 'tow', 'bike', 'boat', 'jetski', 'plane', 'jet', 'heli', 'atv'];
const ANI_ART = ['gator', 'shark', 'whale', 'fish', 'flamingo', 'gull', 'dolphin', 'turtle'];
const CAPTURE = /[?&]capture/.test(location.search);
export class Main extends Phaser.Scene {
  constructor() { super('main'); }
  init(d) { this.opts = d; }
  preload() {
    this.load.on('loaderror', f => console.warn('art missing (placeholder used):', f.key));
    for (const k of VEH_ART) this.load.image('v_' + k, 'assets/veh/' + k + '.png'); for (const k of ANI_ART) this.load.image('a_' + k, 'assets/ani/' + k + '.png'); this.load.image('palm', 'assets/props/palm.png');
  }
  create() {
    const S = this, w = S.world = S.opts.world; G.scene = S; G.world = w; S.save = S.opts.save; S.look = S.opts.look;
    for (const k of VEH_ART) if (!S.textures.exists('v_' + k)) S.textures.addCanvas('v_' + k, placeholder(k));
    setImages({ palm: S.textures.exists('palm') ? S.textures.get('palm').getSourceImage() : null });
    S.makeFx(); const P = initPatterns(); S.textures.addCanvas('waterpat', P.water);
    S.water = S.add.tileSprite(0, 0, 4000, 4000, 'waterpat').setDepth(0).setOrigin(0.5);
    S.chunks = new Map(); S.chunkPool = []; S.bakeQ = [];
    S.baseMap = makeBaseMap(w); G.baseMap = S.baseMap;
    S.vehicles = []; S.vehSprites = new Map(); S.time0 = 0; S.clock = S.save.clock ?? 9 * 60; S.weather = 'sun'; S.rain = 0; S.wantedHook = null;
    let sp = S.save.pos || w.spawn; if (S.save.pos && (w.buildingAt(sp.x, sp.y) || (isWaterT(w.ter_(sp.x, sp.y)) && !w.onBridge(sp.x, sp.y)))) { const c = w.curb(sp.x, sp.y, 4000); sp = c ? { x: c.x, y: c.y } : w.spawn; } /* old saves from the lattice map: never load inside a building or the sea */ S.me = { x: sp.x, y: sp.y, a: -Math.PI / 2, hp: 100, veh: null, crouch: false, frame: 0, walk: 0, swim: false, id: 'me', look: S.look };
    S.meSpr = S.add.sprite(S.me.x, S.me.y, ensureLookTexture(S, S.look), 0).setDepth(30); S.meName = S.add.text(0, 0, S.look.name, { font: '600 13px Rubik', color: '#fff', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5).setDepth(60);
    S.cam = S.cameras.main; S.cam.setBackgroundColor('#1d64aa'); S.camMode = 1; S.zoom = 1; S.camRot = 0; S.look2 = { x: 0, y: 0 };
    S.night = S.add.rectangle(0, 0, 10, 10, 0x0b1636, 0).setDepth(900).setOrigin(0.5); S.rainG = S.add.graphics().setDepth(950);
    S.keys = S.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SPACE,SHIFT,F,E,C,G,H,R,V,P,M,Q,Z,TAB,F3,ESC,J'); S.input.keyboard.addCapture('TAB,SPACE');
    S.input.keyboard.on('keydown', e => S.onKey(e));
    S.spawnStatics(); S.acc = 0; S.fpsS = []; S.hooks = []; S.env = { rain: false, impact: (v, imp, x, y, o) => S.onImpact(v, imp, x, y, o), crash: v => S.explode(v) };
    G.me = S.me; G.vehicles = S.vehicles; G.districts = w.landmarks.map(l => ({ name: l.name, x: l.x, y: l.y })).concat(w.pois.filter((p, i) => i % 3 === 0).map(p => ({ name: p.name, x: p.x, y: p.y })));
    G.teleport = (x, y) => { const t = S.me.veh || S.me; t.x = x; t.y = y; if (S.me.veh) { S.me.veh.vx = S.me.veh.vy = 0; } return [x, y]; };
    G.stats = () => ({ fps: Math.round(S.game.loop.actualFps), chunks: S.chunks.size, vehicles: S.vehicles.length, x: Math.round(S.me.x), y: Math.round(S.me.y), inVeh: S.me.veh ? S.me.veh.type : null, area: S.areaName, clock: S.clockStr(), cam: S.camMode });
    G.setTime = h => { S.clock = h * 60; }; G.setWeather = wv => { S.weather = wv; };
    S.views = new Views(S); G.views = S.views; G.setView = m => { S.views.mode = (m + 2) % 3; S.views.cycle(); return S.views.name(); };
    S.events.emit('ready'); S.opts.onReady && S.opts.onReady(S);
    document.addEventListener('visibilitychange', () => { if (document.hidden) S.game.loop.sleep(); else S.game.loop.wake(); });
  }
  makeFx() {
    const mk = (key, s, fn) => { const t = this.textures.createCanvas(key, s, s), g = t.getContext(); fn(g, s); t.refresh(); };
    mk('dot', 32, (g, s) => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); });
    mk('glow', 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,230,170,.9)'); gr.addColorStop(0.4, 'rgba(255,200,120,.35)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
    mk('cone', 256, (g) => { const gr = g.createRadialGradient(0, 128, 0, 0, 128, 256); gr.addColorStop(0, 'rgba(255,250,220,.75)'); gr.addColorStop(1, 'rgba(255,250,220,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(0, 128); g.lineTo(256, 40); g.lineTo(256, 216); g.fill(); });
    mk('px', 4, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 4, 4); });
    this.parts = []; for (let i = 0; i < 160; i++) this.parts.push(this.add.image(0, 0, 'dot').setVisible(false).setDepth(40));
    this.skids = []; this.skidI = 0; for (let i = 0; i < 500; i++) this.skids.push(this.add.image(0, 0, 'px').setVisible(false).setDepth(2).setTint(0x15151a).setScale(2.2, 2.2));
    this.lights = []; for (let i = 0; i < 70; i++) this.lights.push(this.add.image(0, 0, 'glow').setVisible(false).setDepth(901).setBlendMode(Phaser.BlendModes.ADD));
    this.cones = []; for (let i = 0; i < 24; i++) this.cones.push(this.add.image(0, 0, 'cone').setVisible(false).setDepth(901).setOrigin(0, 0.5).setBlendMode(Phaser.BlendModes.ADD).setScale(1.4, 0.9));
  }
  puff(x, y, col, life, size, vx = 0, vy = 0, alpha = 0.6, depth = 40) { const p = this.parts.find(p => !p.visible); if (!p) return; p.setPosition(x, y).setVisible(true).setTint(col).setAlpha(alpha).setScale(size / 32).setDepth(depth); p.life = life; p.max = life; p.vx = vx; p.vy = vy; p.sz = size; }
  skid(x, y, a) { const s = this.skids[this.skidI++ % this.skids.length]; s.setPosition(x, y).setRotation(a).setVisible(true).setAlpha(0.5); s.t = 14; }
  // ---------- world statics ----------
  spawnStatics() {
    const w = this.world, r = rng(42);
    for (const p of w.pois) { if (r() < 0.6 || ['dealer', 'taxi', 'tow', 'depot', 'police'].includes(p.type)) { const t = p.type === 'taxi' ? 'taxi' : p.type === 'tow' ? 'tow' : p.type === 'depot' ? 'van' : p.type === 'police' ? 'police' : p.type === 'dealer' ? 'sports' : CAR_TYPES[(r() * CAR_TYPES.length) | 0]; const sp = this.curbSpot(p.x + 120, p.y); if (sp) this.addVehicle(t, sp.x, sp.y, sp.a, PAINT[(r() * PAINT.length) | 0]); } }
    // airfield planes + heli, docks boats, beach jetskis, swamp ATVs
    this.addVehicle('plane', 130 * 64, 38 * 64, 0); this.addVehicle('jet', 160 * 64, 26 * 64, 0); this.addVehicle('plane', 175 * 64, 26 * 64, 0); this.addVehicle('heli', 190 * 64, 25 * 64, -1.57); this.addVehicle('heli', 30 * 512 + 256, 15 * 512 - 300, 0);
    for (const [tx, ty] of [[238, 290], [266, 292], [300, 140], [304, 60], [362, 120], [362, 200], [100, 300], [222, 312]]) { this.addVehicle(tx > 350 ? 'jetski' : 'boat', tx * 64, ty * 64, 1.57); }
    for (const [tx, ty] of [[60, 250], [100, 230], [40, 210], [130, 260]]) this.addVehicle('atv', tx * 64, ty * 64, 0, 0x6a8a3a);
    const sp = this.world.spawn, cs = this.curbSpot(sp.x, sp.y + 120) || { x: sp.x, y: sp.y + 120, a: 0 }; this.addVehicle('muscle', cs.x, cs.y, cs.a, 0xff4fa3); this.addVehicle('jetski', 240 * 64, 296 * 64, 1.57);
  }
  curbSpot(x, y) { const c = this.world.curb(x, y); return c ? { x: c.x, y: c.y, a: c.a } : null; }
  addVehicle(type, x, y, a, color) { const v = newVehicle(type, x, y, a, color ?? 0xffffff); this.vehicles.push(v); return v; }
  sprFor(v) { let s = this.vehSprites.get(v); if (!s) { const key = 'v_' + v.type, tex = this.textures.get(key).getSourceImage(), sc = Math.max(v.P.len / tex.height, (v.P.air ? v.P.wid : v.P.wid) / tex.width * (v.P.air ? 1 : 0.85)); s = { body: this.add.image(v.x, v.y, key).setScale(sc).setDepth(v.P.air ? 70 : 20), sh: this.add.image(v.x, v.y, key).setScale(sc).setTint(0x000000).setAlpha(0.3).setDepth(v.P.air ? 19 : 19), sc }; if (VT[v.type].tint && v.color !== 0xffffff) s.body.setTint(v.color); if (v.type === 'heli') s.rotor = this.add.rectangle(v.x, v.y, 150, 8, 0x222222, 0.55).setDepth(71); this.vehSprites.set(v, s); } return s; }
  freeSpr(v) { const s = this.vehSprites.get(v); if (s) { s.body.destroy(); s.sh.destroy(); s.rotor && s.rotor.destroy(); this.vehSprites.delete(v); } }
  // ---------- chunks ----------
  updateChunks() {
    const cam = this.cam, cx = cam.midPoint.x, cy = cam.midPoint.y, rad = Math.hypot(cam.width, cam.height) / 2 / cam.zoom + 300;
    const c0 = Math.max(0, Math.floor((cx - rad) / CH)), c1 = Math.min(WORLD / CH - 1, Math.floor((cx + rad) / CH)), r0 = Math.max(0, Math.floor((cy - rad) / CH)), r1 = Math.min(WORLD / CH - 1, Math.floor((cy + rad) / CH));
    const need = []; for (let j = r0; j <= r1; j++) for (let i = c0; i <= c1; i++) { const k = j * 100 + i, ch = this.chunks.get(k); if (ch) ch.used = this.time.now; else need.push([i, j, (i * CH + 512 - cx) ** 2 + (j * CH + 512 - cy) ** 2]); }
    need.sort((a, b) => a[2] - b[2]); let budget = this.chunks.size < 4 ? 12 : 1;
    for (const [i, j] of need) { if (budget-- <= 0) break; this.bake(i, j); }
    if (this.chunks.size > 48) { const arr = [...this.chunks.entries()].sort((a, b) => a[1].used - b[1].used); for (let k = 0; k < this.chunks.size - 44; k++) { const [key, ch] = arr[k]; ch.img.setVisible(false); this.chunkPool.push(ch); this.chunks.delete(key); } }
  }
  bake(i, j) {
    let ch = this.chunkPool.pop(); if (!ch) { const key = 'chunk' + (this.chunkN = (this.chunkN || 0) + 1), tex = this.textures.createCanvas(key, CH, CH); ch = { tex, img: this.add.image(0, 0, key).setOrigin(0).setDepth(1) }; }
    drawChunk(ch.tex.getContext(), this.world, i, j); ch.tex.refresh(); ch.img.setPosition(i * CH, j * CH).setVisible(true); ch.used = this.time.now; this.chunks.set(j * 100 + i, ch);
  }
  // ---------- input ----------
  typing() { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA'); }
  onKey(e) {
    if (this.typing() || this.ui?.modal()) return; const k = e.key.toLowerCase();
    if (k === 'f') this.toggleVehicle(); else if (k === 'v') this.views.cycle();
    else if (k === 'c' && !this.me.veh) { this.me.crouch = !this.me.crouch; } else if (k === 'r' && this.me.veh) audio.nextStation(this.ui); else if (k === 'h' && this.me.veh) audio.horn();
    else if (k === 'f3') { G.showFps = !G.showFps; document.getElementById('fps').classList.toggle('hidden', !G.showFps); }
    this.events.emit('key', k, e);
  }
  input_() {
    if (this.typing() || this.ui?.modal()) return NOI; const K = this.keys, i = INP;
    i.up_ = K.W.isDown || K.UP.isDown; i.dn_ = K.S.isDown || K.DOWN.isDown; i.lf = K.A.isDown || K.LEFT.isDown; i.rt = K.D.isDown || K.RIGHT.isDown;
    i.spin = 0; i.thr = i.up_ ? 1 : 0; i.brk = i.dn_ ? 1 : 0; i.steer = (i.rt ? 1 : 0) - (i.lf ? 1 : 0); i.hb = K.SPACE.isDown; i.boost = K.SHIFT.isDown; i.up = K.SPACE.isDown; i.down = K.SHIFT.isDown;
    const v = this.me.veh;
    // side view: drive toward the held direction (left/right along the street, up/down to change street)
    if (v && this.views && this.views.mode === 2 && !v.P.air) { const mx = (i.rt ? 1 : 0) - (i.lf ? 1 : 0), my = (i.dn_ ? 1 : 0) - (i.up_ ? 1 : 0); if (mx || my) { const da = angDiff(v.a, Math.atan2(my, mx)), slow = Math.abs(v.speed || 0) < 140; i.spin = (Math.abs(da) > 0.9 && slow) || (v._spinning && Math.abs(da) > 0.25) ? Math.sign(da) : 0; v._spinning = !!i.spin; // slow + wrong way: J-turn on the spot
        i.steer = clamp(da * 2.2, -1, 1); i.thr = i.spin && Math.abs(da) > 1.6 ? 0.3 : (Math.abs(da) > 1.7 && (v.speed || 0) > 150 ? 0 : 1); i.brk = !slow && Math.abs(da) > 1.7 ? 1 : 0; } else { i.thr = 0; i.brk = 0; i.steer = 0; } }
    if (v && v.P.air) { i.hb = 0; i.boost = 0; } if (v && v.P.air === 'plane' && v.alt > 0) { i.brk = i.dn_ ? 1 : 0; }
    return i;
  }
  toggleVehicle() {
    const me = this.me;
    if (me.veh) { const v = me.veh; if (v.P.air && v.alt > 0.1) { this.ui.toast('Too high to bail out!'); return; } if (Math.abs(v.speed) > 300) { this.ui.toast('Slow down to get out'); return; }
      v.driver = null; const fx = Math.cos(v.a + Math.PI / 2), fy = Math.sin(v.a + Math.PI / 2); me.x = v.x - fx * (v.P.wid * 0.5 + 24); me.y = v.y - fy * (v.P.wid * 0.5 + 24); me.veh = null; audio.engine(null); this.events.emit('exitVeh', v); return; }
    let best = null, bd = 110 ** 2; for (const v of this.vehicles) { if (v.driver === 'remote' || v.hp <= 0) continue; const d = d2(v.x, v.y, me.x, me.y), r = (v.P.len / 2 + 50) ** 2; if (d < Math.max(bd, r) && (!best || d < bd)) { best = v; bd = d; } }
    if (!best) return; if (best.driver === 'ai') this.events.emit('carjack', best); best.driver = 'me'; best.ai = null; me.veh = best; me.crouch = false; audio.engine(best); this.ui.toast(VT[best.type].name); this.events.emit('enterVeh', best);
  }
  // ---------- update ----------
  update(time, dms) {
    // ?capture: hand-stepped clock (window.__game.step(ms)) so test stills/films are deterministic (pattern from Small Magic)
    if (CAPTURE) { dms = this._capQ || 0; this._capQ = 0; if (window.__game && !window.__game.step) window.__game.step = ms => { this._capQ = (this._capQ || 0) + ms; return ms; }; }
    // semi-fixed timestep: simulate exactly the frame's dt in sub-steps of <= 1/60 s (smooth on 60/120/144/240 Hz screens)
    const dt0 = Math.min(dms, 100) / 1000; let rem = dt0, n = 0;
    while (rem > 1e-5 && n < 6) { const st = Math.min(rem, 1 / 60); this.fixed(st); rem -= st; n++; }
    this.render_(dt0); this.fpsS.push(dms); if (this.fpsS.length > 60) this.fpsS.shift();
  }
  fixed(dt) {
    const S = this, me = S.me, w = S.world, inp = S.input_();
    S.clock = (S.clock + dt * 1.0) % 1440; S.env.rain = S.rain > 0.3;
    if (me.veh) { if (inp.spin) { me.veh.a += inp.spin * 3.4 * dt; } stepVehicle(me.veh, inp, dt, w, S.env); me.x = me.veh.x; me.y = me.veh.y; if (me.veh.sink > 1.6 && !me.veh.P.water) { S.ui.toast('Your ride sank! Swim!'); const v = me.veh; me.veh = null; v.driver = null; v.hp = 0; v.sunk = 1; audio.engine(null); } if (me.veh && me.veh.hp <= 0 && !me.veh.fire) { me.veh.fire = 4; S.ui.toast('🔥 Engine fire! Get out!'); } }
    else S.walk(inp, dt);
    for (const v of S.vehicles) { if (v === me.veh || v.driver === 'remote') continue; if (v.ai) continue; if (Math.abs(v.vx) + Math.abs(v.vy) > 2 || v.alt > 0) { if (d2(v.x, v.y, me.x, me.y) < 4000 ** 2) stepVehicle(v, NOI, dt, w, S.env); } if (v.fire > 0) { v.fire -= dt; if (v.fire <= 0) S.explode(v); } }
    if (me.veh && me.veh.fire > 0) { me.veh.fire -= dt; if (me.veh.fire <= 0) S.explode(me.veh); }
    for (const s of S.hooks) s.update && s.update(dt);
    // vehicle-vehicle collisions near player
    const vs = S.vehicles; for (let i = 0; i < vs.length; i++) { const a = vs[i]; if (Math.abs(a.x - me.x) > 1500 || Math.abs(a.y - me.y) > 1500) continue; for (let j = i + 1; j < vs.length; j++) { const b = vs[j]; if (Math.abs(a.x - b.x) < 160 && Math.abs(a.y - b.y) < 160) collideVehicles(a, b, S.env); } }
  }
  walk(inp, dt) {
    const me = this.me, w = this.world; let mx = (inp.rt ? 1 : 0) - (inp.lf ? 1 : 0), my = (inp.dn_ ? 1 : 0) - (inp.up_ ? 1 : 0);
    if (this.views && this.views.mode === 1) { // first person: A/D turn, W/S forward/back along facing
      me.a += ((inp.rt ? 1 : 0) - (inp.lf ? 1 : 0)) * 2.6 * dt; const f = (inp.up_ ? 1 : 0) - (inp.dn_ ? 0.6 : 0); mx = Math.cos(me.a) * f; my = Math.sin(me.a) * f;
      if (f) { const sp = me.swim ? 120 : me.crouch ? 110 : inp.boost ? 330 : 210; me.x += mx * sp * dt; me.y += my * sp * dt; me.walk += dt * sp / 40; } else me.walk = 0; mx = my = 0; }
    else if (this.camMode > 0 && this.camRot) { const c = Math.cos(-this.camRot), s = Math.sin(-this.camRot), x2 = mx * c - my * s; my = mx * s + my * c; mx = x2; }
    const t = w.ter_(me.x, me.y); me.swim = isWaterT(t) && !w.onBridge(me.x, me.y); const sp = me.swim ? 120 : me.crouch ? 110 : inp.boost ? 330 : 210; const l = Math.hypot(mx, my);
    if (l > 0) { me.x += mx / l * sp * dt; me.y += my / l * sp * dt; me.a = Math.atan2(my, mx); me.walk += dt * sp / 40; } else if (!(this.views && this.views.mode === 1)) me.walk = 0;
    const o = {}; if (w.collide(me.x, me.y, 14, o)) { me.x = o.x; me.y = o.y; }
    for (const v of this.vehicles) { const r = v.P.wid * 0.5 + 14; if (v.alt < 0.05 && d2(v.x, v.y, me.x, me.y) < r * r * 1.4) { const dx = me.x - v.x, dy = me.y - v.y, d = Math.hypot(dx, dy) || 1; const spd = Math.hypot(v.vx, v.vy); if (spd > 220 && !this.ragdoll) { this.hurt(spd * 0.08, 'Hit by a car'); } me.x = v.x + dx / d * r * 1.2; me.y = v.y + dy / d * r * 1.2; } }
    me.x = clamp(me.x, 40, WORLD - 40); me.y = clamp(me.y, 40, WORLD - 40);
  }
  hurt(n, why) { const me = this.me; me.hp -= n; this.cam.shake(120, 0.006); this.cam.flash(80, 255, 60, 60); if (me.hp <= 0) this.events.emit('wasted', why); }
  onImpact(v, imp, x, y, o) { if (v === this.me.veh || o === this.me.veh) { this.cam.shake(100 + imp * 0.2, Math.min(0.015, imp / 40000)); audio.crash(imp); } for (let k = 0; k < 6; k++) this.puff(x, y, 0xffd080, 0.3, 6, (Math.random() - 0.5) * 400, (Math.random() - 0.5) * 400, 1, 45); this.events.emit('impact', v, imp, o); }
  explode(v) { v.hp = 0; v.fire = 0; v.dead = 1; for (let k = 0; k < 26; k++) this.puff(v.x, v.y, k < 12 ? 0xff9a3a : 0x333333, 1 + Math.random(), 30 + Math.random() * 40, (Math.random() - 0.5) * 300, (Math.random() - 0.5) * 300, 0.9, 46); audio.boom(); if (d2(v.x, v.y, this.me.x, this.me.y) < 200 ** 2) this.hurt(v === this.me.veh ? 120 : 40, 'Explosion'); if (v === this.me.veh) { this.me.veh = null; audio.engine(null); } const s = this.sprFor(v); s.body.setTint(0x2a2a2a); this.cam.shake(300, 0.01); this.events.emit('explode', v); }
  clockStr() { const h = Math.floor(this.clock / 60), m = Math.floor(this.clock % 60); return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); }
  darkness() { const h = this.clock / 60; let d = h < 5 ? 1 : h < 7.5 ? 1 - (h - 5) / 2.5 : h < 18.5 ? 0 : h < 21 ? (h - 18.5) / 2.5 : 1; return d; }
  // ---------- render ----------
  render_(dt) {
    const S = this, me = S.me, cam = S.cam, v = me.veh;
    // camera
    const spd = v ? Math.hypot(v.vx, v.vy) : 0, base = Math.min(cam.width, cam.height) / 820;
    let tz = S.camMode === 0 ? 0.5 : S.camMode === 2 ? 1.25 : (v ? clamp(1.05 - spd / 1700, 0.5, 1.05) : 1.1);
    if (v && v.P.air) tz = clamp(0.75 - v.alt * 0.45, 0.28, 0.75) * (S.camMode === 2 ? 1.6 : 1);
    S.zoom = lerp(S.zoom, tz * base, 1 - Math.exp(-dt * 2.5)); cam.setZoom(S.zoom);
    const rotWant = (S.camMode >= 1 && v && S.camMode === 2) || (S.camMode === 1 && v && v.P.air !== 'plane' && false) ? -(v.a + Math.PI / 2) : 0;
    S.camRot += angDiff(S.camRot, rotWant) * (1 - Math.exp(-dt * 4)); cam.setRotation(S.camRot);
    const la = v ? 0.35 : 0; S.look2.x = lerp(S.look2.x, (v ? v.vx : 0) * la, 1 - Math.exp(-dt * 3)); S.look2.y = lerp(S.look2.y, (v ? v.vy : 0) * la, 1 - Math.exp(-dt * 3));
    cam.centerOn(me.x + S.look2.x, me.y + S.look2.y);
    S.updateChunks();
    const rad = Math.hypot(cam.width, cam.height) / cam.zoom + 400; S.water.setPosition(cam.midPoint.x, cam.midPoint.y).setSize(rad, rad); S.water.tilePositionX = cam.midPoint.x - rad / 2 + Math.sin(S.time.now / 1800) * 20; S.water.tilePositionY = cam.midPoint.y - rad / 2 + S.time.now / 120;
    // vehicles
    const vx0 = cam.midPoint.x, vy0 = cam.midPoint.y, R2 = (rad * 0.6) ** 2;
    for (const vv of S.vehicles) { const near = d2(vv.x, vv.y, vx0, vy0) < R2; if (!near) { if (S.vehSprites.has(vv)) S.freeSpr(vv); continue; } const s = S.sprFor(vv), alt = vv.alt || 0, bob = vv.P.water && vv.bob ? Math.sin(vv.bob) * 0.03 : 0, sc = s.sc * (1 + alt * 0.6 + bob);
      s.body.setPosition(vv.x, vv.y).setRotation(vv.a + Math.PI / 2).setScale(sc); s.sh.setPosition(vv.x + 6 + alt * 140, vv.y + 8 + alt * 140).setRotation(vv.a + Math.PI / 2).setScale(s.sc * (1 + alt * 0.2)).setAlpha(vv.sunk ? 0 : 0.3 - alt * 0.15); s.body.setAlpha(vv.sunk ? 0.25 : 1);
      s.body.setDepth(alt > 0.05 ? 70 + alt : (vv.h || 0) > 0.5 ? 26 : 20); if (vv.h > 0.05 && !alt) s.body.setScale(sc * (1 + vv.h * 0.1)); if (s.rotor) { s.rotor.setPosition(vv.x, vv.y).setRotation(S.time.now / (alt > 0 || vv.driver ? 40 : 400)).setScale(1 + alt * 0.6).setDepth(71 + alt); }
      if (vv.slip > 140 && !vv.P.water && !vv.alt && Math.random() < 0.9) { const fx = Math.cos(vv.a), fy = Math.sin(vv.a), rx = -fy, ry = fx, bl = vv.P.len * 0.3, hw = vv.P.wid * 0.38; S.skid(vv.x - fx * bl + rx * hw, vv.y - fy * bl + ry * hw, vv.a); S.skid(vv.x - fx * bl - rx * hw, vv.y - fy * bl - ry * hw, vv.a); if (Math.random() < 0.35) S.puff(vv.x - fx * bl, vv.y - fy * bl, 0xdddddd, 0.8, 26, -vv.vx * 0.1, -vv.vy * 0.1, 0.45); }
      if (vv.P.water && Math.abs(vv.speed) > 80 && Math.random() < 0.6 && !isWaterT(0) ) { const fx = Math.cos(vv.a), fy = Math.sin(vv.a); S.puff(vv.x - fx * vv.P.len * 0.45, vv.y - fy * vv.P.len * 0.45, 0xffffff, 1.1, 16 + Math.abs(vv.speed) / 30, (Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60, 0.55, 18); }
      if (vv.hp < vv.P.hp * 0.3 && Math.random() < 0.25) S.puff(vv.x, vv.y, vv.hp <= 0 ? 0x222222 : 0x888888, 1.2, 22, 20, -30, 0.5); if (vv.fire > 0 && Math.random() < 0.6) S.puff(vv.x + (Math.random() - .5) * 30, vv.y, 0xff8a2a, 0.5, 20, 0, -40, 0.9, 46);
      if (alt > 0.05 && Math.random() < 0.02) {} }
    // player sprite
    const ms = S.meSpr; ms.setVisible(!v); if (!v) { ms.setPosition(me.x, me.y).setRotation(me.a + Math.PI / 2).setFrame(me.walk ? (Math.floor(me.walk) % 2) + 1 : 0).setScale(me.crouch ? 0.8 : me.swim ? 0.85 : 1); ms.setAlpha(me.swim ? 0.75 : 1); if (me.swim && Math.random() < 0.1) S.puff(me.x, me.y, 0xffffff, 0.8, 20, 0, 0, 0.4, 18); }
    S.meName.setPosition(me.x, me.y - 40).setRotation(-S.camRot).setVisible(!v || !v.P.air);
    // particles + skids
    for (const p of S.parts) if (p.visible) { p.life -= dt; if (p.life <= 0) { p.setVisible(false); continue; } p.x += p.vx * dt; p.y += p.vy * dt; const k = p.life / p.max; p.setAlpha(k * 0.6).setScale((p.sz / 32) * (1.8 - k)); }
    for (const s of S.skids) if (s.visible) { s.t -= dt; if (s.t <= 0) s.setVisible(false); else if (s.t < 4) s.setAlpha(s.t / 8); }
    // day/night + lights
    const dk = S.darkness(), h = S.clock / 60, sunset = h > 17 && h < 20 ? 1 - Math.abs(h - 18.7) / 1.7 : 0;
    S.night.setPosition(cam.midPoint.x, cam.midPoint.y).setSize(rad * 1.5, rad * 1.5).setFillStyle(sunset > 0.1 && dk < 0.6 ? 0xff7a3a : 0x0b1636, Math.max(dk * 0.62, sunset * 0.22) + S.rain * 0.18);
    S.updateLights(dk); S.updateRain(dt);
    for (const s of S.hooks) s.render && s.render(dt, dk);
    S.ui && S.ui.frame(dt);
    if (S.views) S.views.render(dt);
  }
  updateLights(dk) {
    const S = this, cam = S.cam; let li = 0, ci = 0; const on = dk > 0.15, a = Math.min(1, dk * 1.2);
    if (on) { const cx = cam.midPoint.x, cy = cam.midPoint.y, R = Math.hypot(cam.width, cam.height) / 2 / cam.zoom; const i0 = Math.floor((cx - R) / L), i1 = Math.ceil((cx + R) / L), j0 = Math.floor((cy - R) / L), j1 = Math.ceil((cy + R) / L);
      for (const lp of S.world.lampsNear(cam.midPoint.x, cam.midPoint.y, 1400)) { if (li >= 50) break; const lg = S.lights[li++]; lg.setPosition(lp.x, lp.y).setVisible(true).setAlpha(a * 0.85).setScale(2.4).setTint(0xffd9a0); }
      for (const v of S.vehicles) { if (ci >= S.cones.length) break; if (!S.vehSprites.has(v) || v.hp <= 0 || !(v.driver || v.ai) || v.P.water) continue; const c = S.cones[ci++]; c.setPosition(v.x + Math.cos(v.a) * v.P.len * 0.45, v.y + Math.sin(v.a) * v.P.len * 0.45).setRotation(v.a).setVisible(true).setAlpha(a * 0.8); }
      for (const p of S.world.pois) { if (li >= S.lights.length) break; if (Math.abs(p.x - cx) > R || Math.abs(p.y - cy) > R) continue; const lg = S.lights[li++]; lg.setPosition(p.x, p.y - 30).setVisible(true).setAlpha(a).setScale(2).setTint([0xff4fa3, 0x35f0ff, 0xffd23a][p.name.length % 3]); }
      if (!S.me.veh && li < S.lights.length) { S.lights[li++].setPosition(S.me.x, S.me.y).setVisible(true).setAlpha(a * 0.35).setScale(2.5).setTint(0xffffff); } }
    for (; li < S.lights.length; li++) S.lights[li].setVisible(false); for (; ci < S.cones.length; ci++) S.cones[ci].setVisible(false);
  }
  updateRain(dt) {
    const S = this, g = S.rainG; g.clear(); const want = S.weather === 'rain' ? 0.7 : S.weather === 'storm' ? 1 : 0; S.rain = lerp(S.rain, want, dt * 0.3); if (S.rain < 0.05) return;
    const cam = S.cam, cx = cam.midPoint.x, cy = cam.midPoint.y, R = Math.hypot(cam.width, cam.height) / 2 / cam.zoom; g.lineStyle(2 / cam.zoom, 0xbfd8ff, 0.5 * S.rain); const t = S.time.now;
    for (let k = 0; k < 160 * S.rain; k++) { const x = cx - R + hash2(k, 1) * 2 * R + ((t * 0.3 + k * 37) % 200), y = cy - R + ((hash2(k, 2) * 2 * R + t * 1.6 / cam.zoom * 0.5) % (2 * R)); g.lineBetween(x, y, x - 8 / cam.zoom, y + 26 / cam.zoom); }
    if (S.weather === 'storm' && Math.random() < 0.002) { S.cam.flash(120, 220, 230, 255); audio.thunder(); }
  }
}
const INP = { thr: 0, brk: 0, steer: 0, hb: 0, boost: 0, up: 0, down: 0 }; export const NOI = { thr: 0, brk: 0, steer: 0, hb: 0, boost: 0, up: 0, down: 0 };
