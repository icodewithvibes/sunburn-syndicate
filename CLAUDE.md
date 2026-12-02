# Sunburn Syndicate: notes for agents

Original 2D top-down open-world crime game for 2 players (online co-op) in the browser. Live: https://icodewithvibes.github.io/sunburn-syndicate/

## Hard rules
- **Views:** eagle eye and side view are 2D. **First person = the painterly three.js view** (user decision): `src/fp3d.js` + `src/paintfx.js`, adapted from Small Magic v2.2.1 (MIT): shared painter's light (lit/air), shader sky, sky-reflecting water, PCF shadows, wind grass, brush-dab trees/palms, piece-built stucco buildings. Characters stay 2D billboards for now.
  - The 2D pseudo-3D renderer in `src/views.js` is the automatic fallback (if three.js fails) and can be forced with `?fp2d`.
- All art comes from `make_art` (Codex); all names from `name_things` (NAMES.md). Character/NPC art goes to the character-designer agent, then `python $env:USERPROFILE\.kestrel\tools\char_check.py .`
- Original content only. Keep `vendor/small-magic-v2.2.1/LICENSE`; only v2.2.1 may be used; never add its Mixamo wizard or Sonniss audio. Credits line on the menu (index.html).
- Reference images (`~/.kestrel/reference/...`) never go into the repo.
- Run `game_check` after every change; check `playtest_notes` first each round.

## Stack
Phaser 3.80.1 (CDN), PeerJS 1.5.4 (peer id `sunburnsyndicate-XXXX`), plain ES modules, no build step. Seeded world (seed 1337), 400x400 tiles of 64 px. Roads are a hand-designed polyline graph (no lattice): `src/mapdata.js` (ROADS/GRIDS/DISTRICTS/STUNTS, see MAP.md) built by `src/roads.js` `Net` (classes hw/ramp/art/col/res/alley/dirt, 16 px raster rg/rf/rz, A* `route()`, `curb()`, `lampsNear()`, `nearestEdgePt()`). Highways are elevated (z=255); vehicles carry `v.h` (0 ground..1 deck). L=512/NL=50 remain only as spatial buckets (blocks, bidx).

## Files
- `src/main.js`: menu, creator, save (`sunburn_save_v1`) / look (`sunburn_look_v1`) in localStorage, boot, Esc pause menu (Resume / Edit Character / New Game / Save & Quit).
- `src/game.js`: Main scene (semi-fixed timestep ≤1/60 s, chunks, vehicles, day/night, rain, `?capture` hand-stepped clock via `__game.step(ms)`).
- `src/world.js`: terrain, roads (wraps `net`), frontage-based lots (`b.front` N/S/E/W), landmarks, collision, `route()`, `curb()`. Old saves inside a building/water are moved to the nearest curb on load. `src/render.js`: chunk baking (eagle eye).
- `src/views.js`: V cycles eagle eye / first person / side view (remembered in `sunburn_view`).
- `src/vehicles.js`, `src/look.js`, `src/audio.js`, `src/ui.js`, `src/net.js`.
- `src/systems.js`: literal `import()` list; systems in `src/sys/`: interact, traffic (edge-following lanes, deadlock breaker, `S.driveAI`), police, stash.
- **Mixamo 3D people** in `assets/people/` (11 .glb + 18 anim clips, `people.json`, loader demo `tests/people_check.html`): GITIGNORED, must never be committed to a public repo. Needs MeshoptDecoder, bone-name retargeting, and root-motion stripping.

## Debug API (window.__game)
`stats() teleport(x,y) setTime(h) setWeather setView(m) vehicles me save systems{ok,failed} stash{carried,ground,drop,give} wanted cops() crime(n,why) scene net`; `window.__boot(mode, code, name)`, `window.__world`.

## Testing tips
- Edit big files with node splice scripts, not PowerShell list inserts. After editing, `fetch(file,{cache:'reload'})`; the autosave on unload overwrites `sunburn_save_v1` unless you stub `Storage.prototype.setItem`.
- Module cache: `await fetch(file,{cache:'reload'})` for changed files, then `location.reload()`.
- Teleport to sidewalks: `n = __world.nearestNode(x,y); teleport(n[0]*512+250, n[1]*512+74)`; never into buildings.
- Add a test car right next to the player (`scene.addVehicle(type, me.x+40, me.y, a, color)`), then press F.
- `confirm()` blocks automation: stub `window.confirm = () => true` first.
- Co-op test: tab 0 `__boot('host')`, read `__game.net.code`; open a new tab and `__boot('join', code, 'Mo')`.
