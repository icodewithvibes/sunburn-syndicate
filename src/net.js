// PeerJS co-op. Each client simulates its own player/vehicle and sends state at 20 Hz; others interpolated ~100 ms behind.
// Host owns shared world events (missions, wanted broadcast, story flags). Reliable events on the same connection.
import { ensureLookTexture } from './look.js';
import { VT } from './vehicles.js';
const PREFIX = 'sunburnsyndicate-'; const $ = id => document.getElementById(id);
export class Net {
  constructor(S, mode, code) {
    this.S = S; this.mode = mode; this.remotes = new Map(); this.conns = []; this.code = code; this.handlers = {}; this.t = 0;
    if (mode === 'solo') return; if (typeof Peer === 'undefined') { S.ui.toast('Multiplayer library failed to load'); return; }
    if (mode === 'host') this.host(); else this.join(code);
    S.events.on('update', () => {}); S.time.addEvent({ delay: 50, loop: true, callback: () => this.tick() });
  }
  badge(t) { $('netbadge').textContent = t; }
  host(tries = 0) {
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; const code = Array.from({ length: 4 }, () => A[(Math.random() * A.length) | 0]).join(''); this.code = code;
    const p = this.peer = new Peer(PREFIX + code); p.on('open', () => { this.badge('🌐 Hosting · code ' + code); this.S.ui.toast('Room code: ' + code + ' — send it to your partner!', 8000); });
    p.on('error', e => { if (e.type === 'unavailable-id' && tries < 4) { p.destroy(); this.host(tries + 1); } else { this.badge('⚠️ ' + e.type); console.warn('peer', e.type); } });
    p.on('connection', c => this.wire(c));
  }
  join(code) {
    const p = this.peer = new Peer(); this.badge('Connecting to ' + code + '…');
    p.on('open', () => { const c = p.connect(PREFIX + code, { reliable: true }); this.wire(c); });
    p.on('error', e => { this.badge('⚠️ Could not join ' + code + ' (' + e.type + ')'); console.warn('peer', e.type); });
  }
  wire(c) {
    c.on('open', () => { this.conns.push(c); this.badge((this.mode === 'host' ? '🌐 Host ' + this.code : '🌐 Joined ' + this.code) + ' · partner online'); c.send({ t: 'hello', look: this.S.look, clock: this.S.clock, weather: this.S.weather }); });
    c.on('data', d => this.recv(c, d)); c.on('close', () => this.drop(c)); c.on('error', () => this.drop(c));
  }
  drop(c) { this.conns = this.conns.filter(x => x !== c); const r = this.remotes.get(c.peer); if (r) { this.S.ui.toast((r.look?.name || 'Partner') + ' left'); this.kill(r); this.remotes.delete(c.peer); } this.badge(this.mode === 'host' ? '🌐 Hosting · code ' + this.code + ' · waiting' : '⚠️ Disconnected'); }
  send(m) { for (const c of this.conns) if (c.open) c.send(m); }
  on(t, f) { (this.handlers[t] = this.handlers[t] || []).push(f); }
  tick() {
    const S = this.S, me = S.me, v = me.veh; if (!this.conns.length) return;
    this.send({ t: 's', x: Math.round(me.x), y: Math.round(me.y), a: +(v ? v.a : me.a).toFixed(3), v: v ? v.type : 0, vc: v ? v.color : 0, alt: v ? +v.alt.toFixed(2) : 0, cr: me.crouch ? 1 : 0, sw: me.swim ? 1 : 0, w: me.walk ? 1 : 0, ts: performance.now(), hp: Math.round(me.hp), wanted: S.wanted?.level || 0 });
    if (this.mode === 'host') this.send({ t: 'world', clock: S.clock, weather: S.weather });
  }
  recv(c, d) {
    const S = this.S; let r = this.remotes.get(c.peer);
    if (d.t === 'hello') { if (!r) { r = this.spawn(c.peer, d.look); } r.look = d.look; this.retex(r); S.ui.toast('🤝 ' + d.look.name + ' joined the crew!', 4000); if (this.mode !== 'host') { S.clock = d.clock; S.weather = d.weather; } }
    else if (d.t === 's') { if (!r) r = this.spawn(c.peer, { name: 'Partner' }); r.buf.push({ ...d, rt: performance.now() }); if (r.buf.length > 20) r.buf.shift(); r.wanted = d.wanted; }
    else if (d.t === 'world' && this.mode !== 'host') { if (Math.abs(S.clock - d.clock) > 3) S.clock = d.clock; S.weather = d.weather; }
    else if (d.t === 'chat') { const n = r?.look?.name || 'Partner'; S.ui.chatLine(n, String(d.text).slice(0, 120), '#ff7fbf'); if (r) S.ui.bubble(r, String(d.text).slice(0, 120)); }
    else if (d.t === 'look' && r) { r.look = d.look; this.retex(r); }
    if (this.mode === 'host' && this.conns.length > 1 && d.t !== 'hello') for (const o of this.conns) if (o !== c && o.open) o.send(d);
    for (const f of this.handlers[d.t] || []) f(d, r);
  }
  spawn(id, look) {
    const S = this.S; const r = { id, look, x: 0, y: 0, a: 0, buf: [], spr: S.add.sprite(0, 0, ensureLookTexture(S, { ...defLook, ...look }), 0).setDepth(29), name: S.add.text(0, 0, look.name || 'Partner', { font: '600 13px Rubik', color: '#ff9fd0', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5).setDepth(60), car: null };
    this.remotes.set(id, r); S.hooks.push({ render: () => this.renderRemote(r) }); return r;
  }
  retex(r) { r.spr.setTexture(ensureLookTexture(this.S, { ...defLook, ...r.look }), 0); r.name.setText(r.look.name || 'Partner'); }
  kill(r) { r.spr.destroy(); r.name.destroy(); if (r.car) { this.S.vehicles.splice(this.S.vehicles.indexOf(r.car), 1); this.S.freeSpr(r.car); } r.dead = 1; }
  renderRemote(r) {
    if (r.dead) return; const S = this.S, now = performance.now() - 110, b = r.buf; if (b.length < 1) return;
    let a = b[0], c = b[b.length - 1]; for (let i = 0; i < b.length - 1; i++) if (b[i].rt <= now && b[i + 1].rt >= now) { a = b[i]; c = b[i + 1]; break; }
    const k = c.rt > a.rt ? Math.min(1, Math.max(0, (now - a.rt) / (c.rt - a.rt))) : 1; r.x = a.x + (c.x - a.x) * k; r.y = a.y + (c.y - a.y) * k; let da = c.a - a.a; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; r.a = a.a + da * k;
    if (c.v) { if (!r.car || r.car.type !== c.v) { if (r.car) { S.vehicles.splice(S.vehicles.indexOf(r.car), 1); S.freeSpr(r.car); } r.car = S.addVehicle(c.v, r.x, r.y, r.a, c.vc); r.car.driver = 'remote'; } const pv = r.car; pv.vx = (r.x - pv.x) * 20; pv.vy = (r.y - pv.y) * 20; pv.x = r.x; pv.y = r.y; pv.a = r.a; pv.alt = c.alt; pv.speed = Math.hypot(pv.vx, pv.vy); r.spr.setVisible(false); }
    else { if (r.car) { r.car.driver = null; r.car.vx = r.car.vy = 0; r.car = null; } r.spr.setVisible(true).setPosition(r.x, r.y).setRotation(r.a + Math.PI / 2).setScale(c.cr ? 0.8 : 1).setAlpha(c.sw ? 0.75 : 1).setFrame(c.w ? ((S.time.now / 180 | 0) % 2) + 1 : 0); }
    r.name.setPosition(r.x, r.y - 40).setRotation(-S.camRot);
  }
}
const defLook = { body: 1, skin: 2, hair: 1, hairCol: 0, hat: 0, glasses: 0, top: 0, topCol: 0, bottom: 0, botCol: 1, shoeCol: 0 };
