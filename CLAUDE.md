# Sunburn Syndicate: notes for agents

Original 2D top-down open-world crime game for 2 players (online co-op) in the browser. Live: https://icodewithvibes.github.io/sunburn-syndicate/

## Hard rules
- **The game is 2D in every view.** First person is classic 2D pseudo-3D (Mode-7 road/floor strips, scaled 2D sprites, layered 2D skyline backdrops, Codex facade textures) in `src/views.js`. No 3D models or 3D engine by default.
  - `src/fp3d.js` + `src/paintfx.js` (three.js painterly view adapted from Small Magic v2.2.1, MIT) exist **opt-in only via `?fp3d`**, pending the user's decision. Don't make it default.
- All art comes from `make_art` (Codex); all names from `name_things` (NAMES.md). Character/NPC art goes to the character-designer agent, then `python $env:USERPROFILE\.kestrel\tools\char_check.py .`
- Original content only. Keep `vendor/small-magic-v2.2.1/LICENSE`; only v2.2.1 may be used; never add its Mixamo wizard or Sonniss audio. Credits line on the menu (index.html).
- Reference images (`~/.kestrel/reference/...`) never go into the repo.
- Run `game_check` after every change; check `playtest_notes` first each round.

## Stack
Phaser 3.80.1 (CDN), PeerJS 1.5.4 (peer id `sunburnsyndicate-XXXX`), plain ES modules, no build step. Seeded world (seed 1337), 400x400 tiles of 64 px; road lattice node every 512 px (NL=50).

## Files
- `src/main.js`: menu, creator, save (`sunburn_save_v1`) / look (`sunburn_look_v1`) in localStorage, boot, Esc pause menu (Resume / Edit Character / New Game / Save & Quit).
- `src/game.js`: Main scene (semi-fixed timestep ≤1/60 s, chunks, vehicles, day/night, rain, `?capture` hand-stepped clock via `__game.step(ms)`).
- `src/world.js`: terrain, roads, lots, landmarks, collision, `route()`. `src/render.js`: chunk baking (eagle eye).
- `src/views.js`: V cycles eagle eye / first person / side view (remembered in `sunburn_view`).
- `src/vehicles.js`, `src/look.js`, `src/audio.js`, `src/ui.js`, `src/net.js`.
- `src/systems.js`: literal `import()` list; systems in `src/sys/`: interact, traffic, police, stash.

## Debug API (window.__game)
`stats() teleport(x,y) setTime(h) setWeather setView(m) vehicles me save systems{ok,failed} stash{carried,ground,drop,give} wanted cops() crime(n,why) scene net`; `window.__boot(mode, code, name)`, `window.__world`.

## Testing tips
- Module cache: `await fetch(file,{cache:'reload'})` for changed files, then `location.reload()`.
- Teleport to sidewalks: `n = __world.nearestNode(x,y); teleport(n[0]*512+250, n[1]*512+74)`; never into buildings.
- Add a test car right next to the player (`scene.addVehicle(type, me.x+40, me.y, a, color)`), then press F.
- `confirm()` blocks automation: stub `window.confirm = () => true` first.
- Co-op test: tab 0 `__boot('host')`, read `__game.net.code`; open a new tab and `__boot('join', code, 'Mo')`.
