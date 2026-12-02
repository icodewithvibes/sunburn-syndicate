// Stash bags (narcotics / jewelry / marked bills) with a cash value. Carried bags live in save.stash.
// G drops your newest bag, E picks one up. Stash spots unlock through story flags (save.flags.stash_<id>).
// SECRET GLITCH: a bag dropped while CROUCHED and picked back up while CROUCHED doubles in value. Crouching only.
// Fence bags for cash at Two Wrenches Chop Shop or The Velvet Lagoon.
import { d2, fmt } from '../util.js';
import { audio } from '../audio.js';
export const KINDS = { narc: { name: 'Narcotics', tex: 'bag_narc', col: 0x2f8f3a, base: 800 }, jewel: { name: 'Jewelry', tex: 'bag_jewel', col: 0x9a4fd8, base: 1500 }, cash: { name: 'Marked bills', tex: 'bag_cash', col: 0x3fbf5a, base: 1000 } };
const CAP = 1e12;
export function install(S) {
  const save = S.save; save.stash = save.stash || []; save.flags = save.flags || {}; const world = S.world, ground = []; S.groundBags = ground;
  for (const k in KINDS) { const key = KINDS[k].tex; if (!S.textures.exists(key)) S.load.image(key, 'assets/items/' + key + '.png'); }
  S.load.once('complete', () => { for (const b of ground) b.spr.setTexture(texOf(b.kind)); }); S.load.start();
  const texOf = k => S.textures.exists(KINDS[k].tex) && S.textures.get(KINDS[k].tex).key !== '__MISSING' ? KINDS[k].tex : 'dot';
  const label = b => KINDS[b.kind].name + ' bag (' + fmt(b.value) + ')';
  function place(bag, x, y, crouchDrop) {
    const g = { ...bag, x, y, crouchDrop: !!crouchDrop }; g.spr = S.add.image(x, y, texOf(bag.kind)).setDepth(25).setScale(texOf(bag.kind) === 'dot' ? 1.2 : 0.9); if (texOf(bag.kind) === 'dot') g.spr.setTint(KINDS[bag.kind].col);
    g.it = S.addInteract({ x, y, r: 70, label: 'Pick up ' + label(g), canUse: () => !S.me.veh, use: () => pickup(g) }); ground.push(g); return g;
  }
  function pickup(g) {
    const me = S.me; let v = g.value;
    if (g.crouchDrop && me.crouch) { v = Math.min(CAP, v * 2); S.ui.toast('✨ ...wait, the bag feels heavier? ' + fmt(v)); S.events.emit('glitch', v); }
    g.spr.destroy(); S.removeInteract(g.it); ground.splice(ground.indexOf(g), 1);
    save.stash.push({ kind: g.kind, value: v, id: g.id }); audio.ding(); S.ui.toast('🎒 Picked up ' + KINDS[g.kind].name + ' (' + fmt(v) + ')'); if (g.spot) save.flags['looted_' + g.spot] = 1;
  }
  function drop() {
    const me = S.me; if (me.veh) { S.ui.toast('Get out of the vehicle to drop a bag'); return; } const b = save.stash.pop(); if (!b) { S.ui.toast('You are not carrying any stash'); return; }
    const x = me.x + Math.cos(me.a) * 30, y = me.y + Math.sin(me.a) * 30; place(b, x, y, me.crouch); audio.click(); S.ui.toast('Dropped ' + KINDS[b.kind].name + ' bag' + (me.crouch ? ' (quietly)' : ''));
  }
  S.events.on('key', k => { if (k === 'g') drop(); });
  // stash spots: 3 starters near the bait shop, more unlocked by story flags
  const sp = world.spawn, spots = [
    { id: 'bait_cooler', x: sp.x - 220, y: sp.y + 140, kind: 'cash', value: 1000 },
    { id: 'dock_crate', x: sp.x + 420, y: sp.y - 300, kind: 'narc', value: 800 },
    { id: 'dock_locker', x: sp.x - 520, y: sp.y - 160, kind: 'jewel', value: 1500 },
  ];
  for (const lm of world.landmarks) if (lm.id === 'secret' || lm.id === 'bunker' || lm.id === 'lighthouse') spots.push({ id: lm.id, x: lm.x + 40, y: lm.y + 40, kind: lm.id === 'bunker' ? 'cash' : 'jewel', value: 5000, flag: 'stash_' + lm.id });
  for (const s of spots) if (world.buildingAt(s.x, s.y)) { const c = S.curbSpot(s.x, s.y); if (c) { s.x = c.x + 60; s.y = c.y - 75; } } // never inside a wall
  S.stashSpots = spots;
  for (const s of spots) if (!save.flags['looted_' + s.id] && (!s.flag || save.flags[s.flag])) { const g = place({ kind: s.kind, value: s.value, id: s.id }, s.x, s.y, false); g.spot = s.id; }
  S.unlockStash = id => { save.flags['stash_' + id] = 1; const s = spots.find(s => s.id === id); if (s && !save.flags['looted_' + id]) { const g = place({ kind: s.kind, value: s.value, id }, s.x, s.y, false); g.spot = id; S.ui.toast('📍 New stash spot unlocked'); } };
  // fences
  for (const p of world.pois) if (p.type === 'chop' || p.type === 'club') { const b = p.b; S.addInteract({ x: b.x + b.w / 2, y: b.y + b.h / 2, r: Math.max(b.w, b.h) * 0.55 + 30, label: 'Fence stash bags', canUse: () => !S.me.veh && save.stash.length > 0, use: () => { const tot = save.stash.reduce((a, b) => a + b.value, 0); save.cash += tot; save.stash = []; audio.cash(); S.ui.toast('💵 Fenced your stash for ' + fmt(tot), 4000); S.events.emit('fenced', tot); } }); }
  // HUD line
  const el = document.createElement('div'); el.id = 'stashhud'; el.style.cssText = 'font-size:14px;margin-top:4px;color:#ffd23a'; document.getElementById('topright').appendChild(el);
  S.hooks.push({ render() { const n = save.stash.length; const txt = n ? '🎒 ' + n + ' bag' + (n > 1 ? 's' : '') + ' · ' + fmt(save.stash.reduce((a, b) => a + b.value, 0)) : ''; if (el.textContent !== txt) el.textContent = txt; const me = S.me; S.meSpr && me.crouch && !me.veh && S.meSpr.setTint(0xd8d8ff); if (!me.crouch) S.meSpr.clearTint(); } });
  window.__game.stash = { carried: () => save.stash, ground: () => ground.map(g => ({ kind: g.kind, value: g.value, x: Math.round(g.x), y: Math.round(g.y), crouchDrop: g.crouchDrop })), drop, give: (kind = 'cash', value = 1000) => save.stash.push({ kind, value }) };
}
