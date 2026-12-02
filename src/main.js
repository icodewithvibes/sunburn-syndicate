// Entry: menu, character creator, save/load, boot Phaser + systems.
import { World, DISTRICTS } from './world.js';
import { Main } from './game.js';
import { UI } from './ui.js';
import { audio } from './audio.js';
import { randomLook, OPTS, SKINS, HAIRC, CLOTH, drawFigure } from './look.js';
import { Net } from './net.js';
const $ = id => document.getElementById(id); window.__DISTRICTS = DISTRICTS;
const SAVE_KEY = 'sunburn_save_v1', LOOK_KEY = 'sunburn_look_v1';
let look = JSON.parse(localStorage.getItem(LOOK_KEY) || 'null') || randomLook(Math.random, 'Outlaw');
let save = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null') || newSave();
function newSave() { return { cash: 500, bank: 0, clock: 9 * 60, pos: null, flags: {}, stats: {}, owned: [], eggs: {}, story: 0, stash: [] }; }
export function persist(S) { if (S) { save.pos = { x: Math.round(S.me.x), y: Math.round(S.me.y) }; save.clock = S.clock; } localStorage.setItem(SAVE_KEY, JSON.stringify(save)); }
const world = new World(1337); window.__world = world;
// ---------- character creator ----------
let rotDir = 0; const prev = $('cprevc').getContext('2d');
function drawPrev() { prev.clearRect(0, 0, 256, 256); prev.save(); prev.translate(128, 128); prev.rotate(rotDir * Math.PI / 2 + Math.PI); prev.translate(-128, -128); prev.scale(4, 4); drawFigure(prev, look, (Date.now() / 300 | 0) % 3); prev.restore(); }
setInterval(() => { if (!$('creator').classList.contains('hidden')) drawPrev(); }, 120);
function buildCreator() {
  const o = $('copts'); o.innerHTML = ''; const row = (label, el) => { const l = document.createElement('b'); l.textContent = label; o.append(l, el); };
  const name = document.createElement('input'); name.maxLength = 14; name.value = look.name; name.oninput = () => { look.name = name.value.replace(/[^\w .'-]/g, '').slice(0, 14) || 'Outlaw'; }; row('Name', name);
  const opt = (label, key, arr) => { const d = document.createElement('div'); d.className = 'opt'; arr.forEach((t, i) => { const b = document.createElement('b'); b.textContent = t; if (look[key] === i) b.className = 'on'; b.onclick = () => { look[key] = i; audio.init(); audio.click(); buildCreator(); }; d.appendChild(b); }); row(label, d); };
  const sw = (label, key, arr) => { const d = document.createElement('div'); d.className = 'sw'; arr.forEach((c, i) => { const b = document.createElement('i'); b.style.background = '#' + c.toString(16).padStart(6, '0'); if (look[key] === i) b.className = 'on'; b.onclick = () => { look[key] = i; audio.init(); audio.click(); buildCreator(); }; d.appendChild(b); }); row(label, d); };
  opt('Body', 'body', OPTS.body); sw('Skin', 'skin', SKINS); opt('Hair', 'hair', OPTS.hair); sw('Hair color', 'hairCol', HAIRC); opt('Hat', 'hat', OPTS.hat); opt('Glasses', 'glasses', OPTS.glasses); opt('Top', 'top', OPTS.top); sw('Top color', 'topCol', CLOTH); opt('Bottom', 'bottom', OPTS.bottom); sw('Bottom color', 'botCol', CLOTH); sw('Shoes', 'shoeCol', CLOTH);
}
$('cRotL').onclick = () => { rotDir = (rotDir + 3) % 4; }; $('cRotR').onclick = () => { rotDir = (rotDir + 1) % 4; };
$('cRand').onclick = () => { const n = look.name; look = randomLook(Math.random, n); buildCreator(); };
let afterCreator = null;
$('cDone').onclick = () => { localStorage.setItem(LOOK_KEY, JSON.stringify(look)); $('creator').classList.add('hidden'); if (afterCreator) { const f = afterCreator; afterCreator = null; f(); } else $('menu').classList.remove('hidden'); };
function openCreator(then) { afterCreator = then; $('menu').classList.add('hidden'); $('creator').classList.remove('hidden'); buildCreator(); }
$('bChar').onclick = () => openCreator();
$('bNew').onclick = () => { if (confirm('Start a new game? Your saved progress will be erased.')) { save = newSave(); persist(); $('menuMsg').textContent = 'Fresh start. Pick Solo or Host.'; } };
// ---------- boot ----------
let booted = false;
function boot(mode, code) {
  if (booted) return; booted = true; audio.init(); $('menu').classList.add('hidden');
  const game = new Phaser.Game({ type: Phaser.WEBGL, parent: 'game', backgroundColor: '#1d64aa', scale: { mode: Phaser.Scale.RESIZE, width: innerWidth, height: innerHeight }, resolution: Math.min(devicePixelRatio, 2), render: { antialias: true, powerPreference: 'high-performance' }, fps: { target: 60 }, scene: [] });
  game.scene.add('main', Main, true, { world, save, look, onReady: S => {
    const ui = new UI(S); S.persist = () => persist(S); S.events.on('chat', t => { ui.chatLine(look.name, t, '#ffd23a'); ui.bubble(S.me, t); S.net && S.net.send({ t: 'chat', text: t }); });
    S.events.on('wasted', why => { ui.toast('💀 WASTED — ' + why, 4000); const lost = Math.floor(save.cash * 0.2); save.cash -= lost; S.cam.fade(600, 0, 0, 0); setTimeout(() => { const h = world.pois.filter(p => p.type === 'hospital').sort((a, b) => Math.hypot(a.x - S.me.x, a.y - S.me.y) - Math.hypot(b.x - S.me.x, b.y - S.me.y))[0]; if (S.me.veh) { S.me.veh.driver = null; S.me.veh = null; } S.me.x = h.x; S.me.y = h.y + 30; S.me.hp = 100; S.cam.fadeIn(600); ui.toast(`🏥 St. Sunburn Mercy billed you $${lost}`); S.events.emit('respawn'); }, 700); });
    S.net = new Net(S, mode, code); window.__game.net = S.net;
    import('./systems.js').then(m => m.installSystems(S)).catch(e => console.warn('systems', e));
    setInterval(() => persist(S), 10000); window.addEventListener('beforeunload', () => persist(S));
    ui.toast('Welcome to Gatoria, ' + look.name + '!', 3500);
  } });
  window.__phaser = game;
}
const go = (mode, code) => { if (!localStorage.getItem(LOOK_KEY)) openCreator(() => boot(mode, code)); else boot(mode, code); };
$('bSolo').onclick = () => go('solo'); $('bHost').onclick = () => go('host');
$('bJoin').onclick = () => { const c = $('joinCode').value.trim().toUpperCase(); if (c.length !== 4) { $('menuMsg').textContent = 'Enter the 4-letter code from your partner.'; return; } go('join', c); };
window.__boot = (mode, code, name) => { if (name) { look.name = name; localStorage.setItem(LOOK_KEY, JSON.stringify(look)); } boot(mode || 'solo', code); };
window.__game = window.__game || {}; window.__game.save = save;
