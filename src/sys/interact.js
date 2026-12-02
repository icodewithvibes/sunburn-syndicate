// One interaction system: register {x,y,r,label,use(S), hold?, holdLabel?, holdUse?(S), canUse?}.
// Nearest usable shows a prompt. Tap E = use; hold E (fills a ring) = holdUse.
import { audio } from '../audio.js';
export function install(S) {
  const list = S.interactables = []; let cur = null, held = 0, eDown = false, fired = false;
  S.addInteract = o => { list.push(o); return o; }; S.removeInteract = o => { const i = list.indexOf(o); if (i >= 0) list.splice(i, 1); };
  const shops = ['store', 'burger', 'coffee', 'diner', 'bar'];
  for (const p of S.world.pois) {
    const b = p.b; if (!shops.includes(p.type)) continue;
    S.addInteract({ x: b.x + b.w / 2, y: b.y + b.h / 2, r: Math.max(b.w, b.h) * 0.55, label: 'Buy a snack ($8)', holdLabel: 'Rob register', hold: 2.2,
      canUse: () => !S.me.veh,
      use: () => { if (S.save.cash < 8) { S.ui.toast('Not enough cash'); return; } S.save.cash -= 8; S.me.hp = Math.min(100, S.me.hp + 40); audio.cash(); S.ui.toast('🌭 ' + p.name + ': +40 health'); },
      holdUse: () => { if (p.robbedUntil > S.time.now) { S.ui.toast('The register is empty. Come back later.'); return; } const amt = 150 + Math.floor(Math.random() * 350); S.save.cash += amt; p.robbedUntil = S.time.now + 120000; audio.cash(); S.ui.toast('💰 Robbed ' + p.name + ' for $' + amt); S.events.emit('crime', 2, 'Armed robbery at ' + p.name, p.x, p.y); } });
  }
  S.input.keyboard.on('keydown-E', () => { if (S.typing() || S.ui.modal() || eDown) return; eDown = true; held = 0; fired = false; });
  S.input.keyboard.on('keyup-E', () => { if (eDown && cur && !fired && held < 0.35) cur.use && cur.use(S); eDown = false; held = 0; S.ui.ring(0); });
  S.hooks.push({ update(dt) {
    const me = S.me; let best = null, bd = 1e18;
    for (const o of list) { if (o.dead) continue; const dx = o.x - me.x, dy = o.y - me.y, d = dx * dx + dy * dy; if (d < o.r * o.r && d < bd && (!o.canUse || o.canUse(S))) { best = o; bd = d; } }
    if (best !== cur) { held = 0; S.ui.ring(0); } cur = best;
    S.ui.prompt(cur ? cur.label + (cur.holdUse ? '  ·  hold [E] ' + cur.holdLabel : '') : null);
    if (cur && cur.holdUse && eDown && !fired) { held += dt; if (held > 0.35) S.ui.ring((held - 0.35) / cur.hold); if (held - 0.35 >= cur.hold) { fired = true; S.ui.ring(0); cur.holdUse(S); } }
  } });
  window.__game.interact = { list, current: () => cur && cur.label, use: () => cur && cur.use(S), holdUse: () => cur && cur.holdUse && cur.holdUse(S) };
}
