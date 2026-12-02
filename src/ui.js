// HUD, minimap, big map + GPS, toasts, chat, dialog. DOM-based; game reads ui.modal() to block input.
import { L, WORLD, fmt, clamp } from './util.js';
import { VT } from './vehicles.js';
import { audio } from './audio.js';
const $ = id => document.getElementById(id);
export class UI {
  constructor(S) {
    this.S = S; S.ui = this; audio.ui = this; this.mm = $('minimap').getContext('2d'); this.shownCash = 0; this.gps = null; this.route = null; this.routeT = 0; this.bubbles = []; this.blips = [];
    $('hud').classList.remove('hidden'); this.big = $('bigmapc');
    this.big.addEventListener('click', e => { const p = this.bigToWorld(e); this.setWaypoint(p.x, p.y); this.drawBig(); });
    this.big.addEventListener('contextmenu', e => { e.preventDefault(); this.setWaypoint(null); this.drawBig(); });
    $('chatin').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { const t = $('chatin').value.trim().slice(0, 120); $('chatin').value = ''; $('chatin').classList.add('hidden'); $('chatin').blur(); if (t) S.events.emit('chat', t); } if (e.key === 'Escape') { $('chatin').classList.add('hidden'); $('chatin').blur(); } });
    window.addEventListener('keydown', e => { if (this.S.typing()) return; if (e.key === 'Enter' && !this.modal()) { e.preventDefault(); $('chatin').classList.remove('hidden'); setTimeout(() => $('chatin').focus(), 0); } if (e.key.toLowerCase() === 'm' && !this.dialogOpen()) this.toggleBig(); if (e.key === 'Escape') { if (!$('bigmap').classList.contains('hidden')) this.toggleBig(); } });
  }
  modal() { return !$('bigmap').classList.contains('hidden') || this.dialogOpen() || !$('phone').classList.contains('hidden'); }
  dialogOpen() { return !$('dialog').classList.contains('hidden'); }
  toast(t, ms = 2600) { const d = document.createElement('div'); d.textContent = t; $('toast').appendChild(d); setTimeout(() => d.remove(), ms); while ($('toast').children.length > 4) $('toast').firstChild.remove(); }
  radioLabel(n) { $('radio').textContent = '📻 ' + n; }
  mission(t) { $('mission').classList.toggle('hidden', !t); $('mission').textContent = t || ''; }
  prompt(t) { $('prompt').classList.toggle('hidden', !t); if (t && this._pt !== t) { $('prompt').innerHTML = ''; const b = document.createElement('b'); b.textContent = '[E] '; $('prompt').append(b, t); } this._pt = t; }
  ring(k) { $('ring').classList.toggle('hidden', !(k > 0)); if (k > 0) $('ring').querySelector('circle').style.strokeDashoffset = 100 - k * 100; }
  chatLine(name, t, col = '#fff') { const d = document.createElement('div'); const b = document.createElement('b'); b.style.color = col; b.textContent = name + ': '; d.append(b, t); $('chatlog').appendChild(d); while ($('chatlog').children.length > 7) $('chatlog').firstChild.remove(); setTimeout(() => d.remove(), 20000); }
  bubble(target, text) { const S = this.S; const t = S.add.text(0, 0, text, { font: '600 15px Rubik', color: '#111', backgroundColor: '#fff', padding: { x: 8, y: 5 }, wordWrap: { width: 240 } }).setOrigin(0.5, 1).setDepth(980); this.bubbles.push({ t, target, until: S.time.now + 5000 }); }
  setWaypoint(x, y, label) { if (x == null) { this.gps = null; this.route = null; this.toast('Waypoint cleared'); return; } this.gps = { x, y, label }; this.routeT = 0; audio.ding(); this.toast('📍 GPS set' + (label ? ': ' + label : '')); }
  toggleBig() { const el = $('bigmap'); el.classList.toggle('hidden'); if (!el.classList.contains('hidden')) this.drawBig(); }
  bigToWorld(e) { const r = this.big.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * WORLD, y: (e.clientY - r.top) / r.height * WORLD }; }
  drawBig() {
    const c = this.big, s = Math.min(innerWidth, innerHeight) - 80; c.width = c.height = s; const g = c.getContext('2d'), k = s / WORLD; g.drawImage(this.S.baseMap, 0, 0, s, s);
    g.font = '18px "Bebas Neue"'; g.textAlign = 'center'; for (const d of this.S.world.constructor.DIST || []) { }
    for (const d of (window.__DISTRICTS || [])) { const [x0, y0, x1, y1] = d.r; g.fillStyle = 'rgba(0,0,0,.55)'; g.fillText(d.name.toUpperCase(), (x0 + x1) / 2 * 64 * k + 1, (y0 + y1) / 2 * 64 * k + 1); g.fillStyle = '#fff'; g.fillText(d.name.toUpperCase(), (x0 + x1) / 2 * 64 * k, (y0 + y1) / 2 * 64 * k); }
    g.font = '13px Rubik'; for (const b of this.allBlips()) { g.fillStyle = b.col; g.beginPath(); g.arc(b.x * k, b.y * k, b.r || 5, 0, 7); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1.5; g.stroke(); if (b.label && b.big) { g.fillStyle = '#fff'; g.fillText(b.label, b.x * k, b.y * k - 9); } }
    if (this.route) { g.strokeStyle = '#c34dff'; g.lineWidth = 3; g.beginPath(); this.route.forEach((p, i) => i ? g.lineTo(p[0] * k, p[1] * k) : g.moveTo(p[0] * k, p[1] * k)); g.stroke(); }
    if (this.gps) { g.fillStyle = '#c34dff'; g.beginPath(); g.arc(this.gps.x * k, this.gps.y * k, 8, 0, 7); g.fill(); }
  }
  allBlips() { const S = this.S, out = []; const me = S.me; out.push({ x: me.x, y: me.y, col: '#ffffff', r: 7, label: 'You', big: 1 }); for (const b of this.blips) out.push(b); for (const f of (S.net?.remotes ? S.net.remotes.values() : [])) out.push({ x: f.x, y: f.y, col: '#ff4fa3', r: 7, label: f.look?.name || 'Partner', big: 1, friend: 1 }); return out; }
  frame(dt) {
    const S = this.S, me = S.me, v = me.veh;
    // money count-up
    const cash = S.save.cash; this.shownCash += (cash - this.shownCash) * Math.min(1, dt * 6); if (Math.abs(cash - this.shownCash) < 2) this.shownCash = cash; $('cash').textContent = fmt(Math.round(this.shownCash)); $('bank').textContent = 'Bank ' + fmt(S.save.bank || 0); $('clock').textContent = S.clockStr();
    $('weather').textContent = { sun: '☀️ Sunny', rain: '🌧️ Rain', storm: '⛈️ Storm', fog: '🌫️ Haze' }[S.weather] || '';
    const ar = S.world.district(me.x, me.y); const an = ar ? ar.name : 'Open Water'; if (an !== S.areaName) { S.areaName = an; $('area').textContent = an; this.toast('— ' + an + ' —', 2000); }
    $('vehbox').classList.toggle('hidden', !v); if (v) { $('vname').textContent = VT[v.type].name; $('speed').textContent = Math.round(Math.abs(v.speed || 0) / 9); $('hpbar').style.width = clamp(v.hp / v.P.hp * 100, 0, 100) + '%'; $('nosbar').style.width = v.nos * 100 + '%'; if (v.P.air) $('vname').textContent += ' · ALT ' + Math.round(v.alt * 1000) + 'ft'; audio.updEngine(v); }
    if (G_fps()) $('fps').textContent = `FPS ${Math.round(S.game.loop.actualFps)} · chunks ${S.chunks.size} · veh ${S.vehicles.length}`;
    for (let i = this.bubbles.length - 1; i >= 0; i--) { const b = this.bubbles[i]; if (S.time.now > b.until) { b.t.destroy(); this.bubbles.splice(i, 1); continue; } b.t.setPosition(b.target.x, b.target.y - 46).setRotation(-S.camRot).setScale(1 / S.zoom * 0.9); }
    // GPS route refresh
    if (this.gps) { if (this.gps.follow) { this.gps.x = this.gps.follow.x; this.gps.y = this.gps.follow.y; } this.routeT -= dt; if (this.routeT <= 0) { this.routeT = 1; this.route = S.world.route(me.x, me.y, this.gps.x, this.gps.y) || [[me.x, me.y], [this.gps.x, this.gps.y]]; } if (Math.hypot(me.x - this.gps.x, me.y - this.gps.y) < 200 && !this.gps.follow) { this.toast('📍 You have arrived'); this.gps = null; this.route = null; } }
    this.mmT = (this.mmT || 0) - dt; if (this.mmT <= 0) { this.mmT = 1 / 30; this.drawMini(); }
  }
  drawMini() {
    const S = this.S, g = this.mm, me = S.me, W = 220, scale = 0.06 * (me.veh ? clamp(1 - Math.abs(me.veh.speed || 0) / 2500, 0.55, 1) : 1) * (me.veh?.P.air ? 0.5 : 1), bm = S.baseMap, k = bm.width / WORLD;
    g.save(); g.clearRect(0, 0, W, W); g.beginPath(); g.arc(W / 2, W / 2, W / 2, 0, 7); g.clip(); g.fillStyle = '#1a5fa0'; g.fillRect(0, 0, W, W);
    g.translate(W / 2, W / 2); const rot = S.camRot || 0; g.rotate(rot); const sz = W / scale; g.imageSmoothingEnabled = true;
    g.drawImage(bm, (me.x - sz / 2) * k, (me.y - sz / 2) * k, sz * k, sz * k, -W / 2 / 1, -W / 2, W, W);
    const tw = (x, y) => [(x - me.x) * scale * (W / W), (y - me.y) * scale];
    if (this.route) { g.strokeStyle = '#c34dff'; g.lineWidth = 4; g.lineJoin = 'round'; g.beginPath(); this.route.forEach((p, i) => { const [x, y] = tw(p[0], p[1]); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); }
    for (const b of this.allBlips()) { if (b.label === 'You') continue; let [x, y] = tw(b.x, b.y); const d = Math.hypot(x, y), R = W / 2 - 10; if (d > R) { if (!b.friend && !b.edge) continue; x = x / d * R; y = y / d * R; } g.fillStyle = b.col; g.beginPath(); g.arc(x, y, b.friend ? 6 : 4.5, 0, 7); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1.5; g.stroke(); }
    if (this.gps) { let [x, y] = tw(this.gps.x, this.gps.y); const d = Math.hypot(x, y), R = W / 2 - 10; if (d > R) { x = x / d * R; y = y / d * R; } g.fillStyle = '#c34dff'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
    g.restore(); g.save(); g.translate(W / 2, W / 2); g.rotate((me.veh ? me.veh.a : me.a) + rot + Math.PI / 2); g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -9); g.lineTo(7, 7); g.lineTo(0, 3); g.lineTo(-7, 7); g.closePath(); g.fill(); g.stroke(); g.restore();
    g.fillStyle = '#fff'; g.font = 'bold 14px Rubik'; g.textAlign = 'center'; g.save(); g.translate(W / 2, W / 2); g.rotate(rot); g.fillText('N', 0, -W / 2 + 16); g.restore();
  }
  dialog(name, text, opts) { return new Promise(res => { $('dialog').classList.remove('hidden'); $('dlgname').textContent = name; $('dlgtext').textContent = text; const o = $('dlgopts'); o.innerHTML = ''; (opts || ['Continue']).forEach((t, i) => { const b = document.createElement('button'); b.textContent = (i + 1) + '. ' + t; b.onclick = () => { audio.click(); $('dialog').classList.add('hidden'); window.removeEventListener('keydown', kh, true); res(i); }; o.appendChild(b); }); const kh = e => { const n = parseInt(e.key); if (n >= 1 && n <= o.children.length) { e.stopPropagation(); o.children[n - 1].click(); } if ((e.key === 'Enter' || e.key === ' ' || e.key === 'e') && o.children.length === 1) { e.stopPropagation(); e.preventDefault(); o.children[0].click(); } }; setTimeout(() => window.addEventListener('keydown', kh, true), 150); }); }
}
const G_fps = () => window.__game.showFps;
