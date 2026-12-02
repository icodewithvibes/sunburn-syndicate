

# Review 2026-12-02 12:17
Review panel (2 critics). Images: C:\Users\monke\OneDrive\Desktop\open-world-2d\tests\shots\review-121437.png, C:\Users\monke\OneDrive\Desktop\open-world-2d\tests\shots\film-121440.jpg (fast filmstrip, 80 ms apart), C:\Users\monke\OneDrive\Desktop\open-world-2d\tests\shots\film-121442.jpg, C:\Users\monke\OneDrive\Desktop\open-world-2d\tests\shots\district-LastCallLighthouse.jpg (Last Call Lighthouse), C:\Users\monke\OneDrive\Desktop\open-world-2d\tests\shots\district-CrashSite51ish.jpg (Crash Site 51-ish), C:\Users\monke\OneDrive\Desktop\open-world-2d\tests\shots\district-BunkerPudding7.jpg (Bunker Pudding-7), C:\Users\monke\OneDrive\Desktop\open-world-2d\tests\shots\district-SunkenShrimpBoat.jpg (Sunken Shrimp Boat), C:\Users\monke\OneDrive\Desktop\open-world-2d\tests\shots\district-TheDeepRegret.jpg (The Deep Regret), C:\Users\monke\OneDrive\Desktop\open-world-2d\tests\shots\district-SquatchHollow.jpg (Squatch Hollow), C:\Users\monke\OneDrive\Desktop\open-world-2d\tests\shots\district-Runway4Lyfe.jpg (Runway 4-Lyfe), C:\Users\monke\OneDrive\Desktop\open-world-2d\tests\shots\district-HiddenRoom.jpg (Hidden Room)

===== ART DIRECTOR (art) =====
SCORE: 4/10

VERDICT: The painted skyline, clouds and facade textures show a good target, but the playable layer is mostly untextured low-poly placeholders. It has no cast shadows, noon lighting at 16:30, and a major camera-in-wall bug in the main shot, so overall it reads as a prototype, not a polished game.

RESEARCH:
1. Shedworks (Sable, GDC 2022): they added lighting first, kept the player casting shadows "as often as possible" so things stay grounded, treated outlines as a depth tool that fades with distance, and called distance fog "really, really key" for mid-to-long range. → In a flat-shaded world, shadows, outlines and fog are what tell the player where things are. → This game has no cast shadows (no `castShadow` anywhere in `src/fp3d.js`). Its outline hull has a fixed world-space thickness and doesn't fade. Fog (`Fog(…, 900, FAR)`) barely shows, so trees float and mid-range buildings look like cutouts. (gamedeveloper.com Sable article; GDC Vault "The Art of Sable")
2. Style guides and dev forums: stylized games look "cheap" when stylization covers for low effort, and one highly detailed object in a low-poly scene "stands out for the wrong reasons." → Players judge polish by consistency, not by detail. → This is the biggest problem here. The hand-painted skyline (`skyline_swamp/city.png`), the comic-ink phone hand and the photo-ish rusty facades sit next to bare icosahedron trees, 6-sided trunks, a yellow box lamp and box cars. The detailed assets make the placeholders look worse. (Unity art-style guide; 80.lv stylization deep dive)
3. Breath of the Wild (Takizawa, GDC 2017): the painterly style is described as "the reconciliation between playability and reality," built from one unified look (soft gradients and hazy distance applied to everything). → Painterly means every layer shares the same color treatment. → Here the distant painted billboards (`fog:false`) are sharper and more saturated than the near 3D trees, which is backwards from aerial perspective. (Zelda Universe / Nintendo Everything coverage of the GDC talk)
4. Genshin and stylized-environment practice: scenery uses a softer, less sharp toon ramp than characters, and stylized looks still rely on PBR-consistent light and shadow so the whole scene reads as one light. Skybox, fog and dynamic shadows change with time of day. → A toon ramp should create form, not crush it to black. → The tree crowns (`leaf` 0x3fae4a) render near black-green (~#1f3a1a) because the lowest ramp band is too dark. At 16:53–16:58 the sky is still saturated noon blue because `sunset` only starts at h>17. (miHoYo Unity Dojo slides; Unity open-project Shading Model wiki)
5. Players on Sable's Steam and itch.io pages praise the look because it "doesn't look like a simple toon shader," meaning a hand-made look. → Players value the custom touches, not the shader. → Here the facades and skyline have that hand-made quality. The trees, palms, lamps and cars look like the default three.js toon material on primitives.

PROBLEMS:
- Main shot (`review-121437`, Cul-de-Sac Shores): the camera is inside a building's outline shell. The flat navy slab at x≈265–445 is `outMat` (0x3a4466, `BackSide`, line 28) seen from inside. The house wall fills the rest of the screen, blurred because `house.png` is magnified far past its resolution at roughly 2 units away. There's no collision pushback, and the player can stand here.
- Fort Overbudget shot: navy slabs at building corners (x≈945–985 and 1170–1195) are the same hull. It's far too thick up close, so it reads as an untextured wall, not a rim.
- Filmstrips (`film-121440`, `film-121442`): nothing moves across 640 ms and 1.5 s except the clock. Grass sway (bottom-left) isn't visible, and there's no idle hand or view bob. A static screen in first person reads as frozen.
- Placeholder props:
  - Trees: `IcosahedronGeometry(1,1)` balls, dark and faceted (Lot Rent Mesa, Soggy Bottoms).
  - Palms: flat spike crowns on brown cylinders.
  - Lamps: `BoxGeometry(18,8,10)` `MeshBasic` 0xffe7a0 head, a glowing yellow brick at noon (Fort Overbudget, Puddlejump Field).
  - Vehicles: grey box with black discs at about (750,395) in the Hidden Room shot. `police_rear/front/side.png` return 404, so police cars are bare boxes too.
- No cast shadows. The only shadow is the blob under one palm in the Hidden Room shot. Trees, buildings and lamps float.
- Ground (Lot Rent Mesa, Soggy Bottoms): a large dark flat green with bright lime blob splotches. It reads as camo or mud, not lawn. Lot Rent Mesa's foreground is about 40% empty dark green.
- Water: a flat dark navy plane (Sunken Shrimp Boat, Deep Regret) with no fresnel, glint or shore foam. The beach is a hard-edged polygon (Hidden Room). The horizon is a hard 1-px seam with the painted island billboard sitting on it, and the same skyline ring sits behind every district, including open ocean.
- Repetition: Puddlejump Field shows four identical warehouses (same texture, height and grid spacing). Hangover Keys shows four identical houses in a row.
- Time of day: 16:30–16:58 should be warm late-afternoon light. Instead it's full noon (line 100's `sunset` window is 17–20).
- Style mismatch, odd ones out:
  - Comic-ink phone hand: high detail, black outlines.
  - Pixel-art minimap.
  - Painted skyline and clouds.
  - Photo-ish rusty corrugated facades.
  - Untextured flat props.
  
  That's five art languages on one screen.
- Phone screen is a blank lavender rectangle, a placeholder in the most prominent HUD element.
- District shots are labeled with the wrong districts. LastCallLighthouse, SunkenShrimpBoat and HiddenRoom all show "The Hangover Keys"; CrashSite51ish shows "Lot Rent Mesa"; Bunker shows "Fort Overbudget"; Runway shows "Puddlejump Field". Either the teleport targets are wrong or these are landmarks; the dev should check. (Also outside my lane: tab 1 is dead from `render.js` missing the `setPropFor` export.)

ADD / FIX / REPLACE:
1. FIX the camera clipping into walls and outline hulls. Set player collision radius to at least hull offset + near plane (2) + margin, so the camera can't get closer than about 12 units to a facade. Also fade the hull with distance, as Sable does: give `outMat` a small custom shader or `onBeforeCompile` that scales extrusion by view distance (thin at 0–60 units, full at 300+) and discards when the camera is inside. Bump facade texture resolution, or add a detail/noise layer for close range. Why: the main gameplay screenshot is currently 70% blurred wall and navy slab, which is the worst first impression possible.
2. REPLACE the placeholder props with one coherent painted-toon set.
   - Trees: 3–5 merged, slightly squashed icosahedrons per crown, with a vertex-color gradient (light yellow-green on top, cool blue-green underneath).
   - Palms: curved, drooping frond strips with a two-tone gradient, and a tapered, slightly bent trunk with ring bands.
   - Lamps: a curved arm and a small hood, `MeshToon` by day and emissive only after 18:00.
   - Cars: a body with cabin windows, wheel arches, and fixed `police_*.png` paths.
   
   Or make the trees painted billboard sprites in the same Codex style as `skyline_swamp.png`, so the nearest layer matches the best-looking layer. Why: research finding 2, where a detail mismatch reads as cheap.
3. ADD shadows and fix the ramp.
   - Shadows: turn on `renderer.shadowMap` (PCFSoft, 2048 map). Make the sun cast shadows with an ortho frustum of about ±700 units that follows the camera, with buildings, trees, palms and lamps casting and the ground and water receiving.
   - Ramp: raise the darkest band to about 0.55 and tint it cool (mix toward 0x6a7ab0), not toward black.
   - Time of day: start golden hour at 15:30 (warm sun at about 0xffc890, peach `sky.bot`, lower sun angle so shadows lengthen).
   
   Why: Sable's "lighting first for readability", Genshin's consistent light, and a 16:30 timestamp that currently looks like noon.
4. FIX the atmosphere and horizon.
   - Fog: start it at about 350 and let the skyline ring take fog, or lerp its color toward the fog color, so distance is hazier than the foreground.
   - Sky: add a horizon haze band in the sky shader that matches the fog color, to hide the 1-px seam.
   - Water: add fresnel (lighter turquoise at grazing angles, deep blue straight down), a scrolling sun-glint sparkle, and a soft foam strip along shorelines and the beach edge.
   - Ground: repaint the texture as a lighter, warmer green with sparse painterly strokes, not dark camo blobs.
   
   Why: aerial perspective is what makes "painterly" read (finding 3), and right now the far layer is more vivid than the near one.
5. ADD variety and motion.
   - Buildings: per-building hue/value jitter through vertex colors, 2–3 texture variants per facade type, ±1 floor height variation, and awnings, AC units or signs on some walls.
   - Movement: make grass sway amplitude visible (about 2× now), and add idle hand breathing (±3 px) and walk bob.
   - Phone: show a wallpaper or clock on the screen.
   - Style: pull the phone hand and minimap toward the world style (softer ink, same palette).
   
   Why: the filmstrip shows a frozen frame, rows of identical buildings read as procedural filler, and the HUD currently uses two more art styles than the world.

Sources:
- [How Shedworks refined the art of Sable in pursuit of readability](https://www.gamedeveloper.com/marketing/how-shedworks-refined-the-art-of-sable-in-pursuit-of-readability)
- [The Art of Sable: Imperfection (GDC Vault)](https://gdcvault.com/play/1027721/The-Art-of-Sable-Imperfection)
- [Sable Steam discussion](https://steamcommunity.com/app/757310/discussions/0/3079880882845833169/)
- [Unity: Finding a visual style for your game](https://unity.com/blog/game-art-styles-guide)
- [80.lv: Stylization in video games, a deep dive](https://80.lv/articles/stylization-in-video-games-a-deep-dive-analysis/)
- [Zelda Universe: Takizawa on Wind Waker HD inspiring BotW's style](https://zeldauniverse.net/2017/03/14/takizawa-explains-how-the-wind-waker-hd-inspired-the-visual-style-for-breath-of-the-wild/)
- [Nintendo Everything: BotW art director on the look](https://nintendoeverything.com/art-director-on-why-zeldas-art-style-constantly-changes-and-how-breath-of-the-wilds-look-was-made/)
- [miHoYo Unity Dojo slides (Genshin rendering)](https://es.slideshare.net/UnityTechnologiesJapan/210617-unity-dojo20211mihoyozhenzhongyi)
- [Unity open-project Shading Model wiki](https://github.com/UnityTechnologies/open-project-1/wiki/Shading-Model)
- [GDC Vault: 3D Toon Rendering in Hi-Fi Rush](https://gdcvault.com/play/1034330/3D-Toon-Rendering-in-Hi)

===== ANIMATION DIRECTOR (animation) =====
SCORE: 2

VERDICT: The only things that move in first person are the grass shader, the clouds, the water scroll and the police light bar. The camera, the phone hand, cars and remote players are all rigid, and the filmstrips show no motion at all.

WHAT THE FOOTAGE SHOWS
- All 15 frames (9 at 80 ms, 6 at 300 ms) are the same picture. The clock goes from 16:48 to 16:52, so the game is running, but nothing on screen moves. The phone hand doesn't drift or breathe and the camera doesn't bob, so I can't measure how smooth movement is.
- The player is pressed against a house wall. The ink-blue strip in the left third of the screen is the inside of the BackSide outline hull (`outMat`, 0x3a4466). The camera is inside it, so the near plane (2) is clipping the building. There is no camera collision or pushback in `render()`.

RESEARCH
1. Head bob. PC Gamer: "I didn't realize how important headbob was until I played an RPG without it." Without it, first-person walking reads as a camera sliding on rails. This game has no bob at all: `fp3d.js:96` sets the camera position and calls `lookAt` directly every frame. ([PC Gamer](https://www.pcgamer.com/games/rpg/i-didnt-realize-how-important-headbob-was-until-i-played-an-rpg-without-it))
2. Viewmodel sway. FPS animation guides say that without sway and spring-back, the held item "feels glued to the screen," and how fast it returns sets the sense of weight. The accessibility guidelines warn that stacking head bob on top of weapon bob, or letting them fall out of sync, causes motion sickness. Here the phone hand is a fixed overlay that stays still in every frame. Add one shared spring for bob and sway, plus a toggle to reduce it. ([MOCAP Online](https://mocaponline.com/blogs/mocap-news/first-person-animation-guide), [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/?p=3296), [Godot gist: sway+bob+tilt springs](https://gist.github.com/Lassi-Koykka/d097951489ea33cd3fdee5c53cc26636))
3. Sliding NPCs. Players call characters that glide without a walk cycle cheap ("NPCs gliding across the ground"; "characters without walking animation, just sliding on the ground"). Critics of Avowed say static NPCs make the world feel like it's "waiting for the player." Here, remote players are a sprite drawn once with pose 0 (`fp3d.js:117`, redrawn only when `rp.id` changes), and no pedestrians or animals appear in 3D at all. ([Ashes of Creation dev post](https://devtrackers.gg/ashes-of-creation/p/3b2371b1-steven-the-most-important-issue-right-now), [itch.io](https://itch.io/post/1789111), [PC Gamer on Avowed](https://www.pcgamer.com/games/rpg/avoweds-inert-cities-remind-me-just-how-good-we-had-it-in-skyrim-and-oblivion))
4. Few-frame sprites in 3D. Doom-style billboards get life from just 4 walk frames (A to D, alternating feet) times 8 rotations, mirrored to save art. The game already has `__drawPerson(g, x, y, h, look, frame?, dir?, ...)`, so a walk-frame and facing billboard is cheap to build. ([DoomWiki](https://doomwiki.org/wiki/Sprite), [ZDoom](https://zdoom.org/wiki/Sprite))
5. Juice and tweening. "Juice it or lose it" (Jonasson and Purho) showed that easing, short camera shakes of 0.1 to 0.3 s, and squash on impact turn a flat game into a responsive one. Juice should reinforce actions, not replace them. The only tween in this file is the 0.35 s CSS opacity fade on the canvas. ([Wikipedia: Game feel](https://www.wikipedia.org/wiki/Game_feel), [GameAnalytics](https://www.gameanalytics.com/blog/squeezing-more-juice-out-of-your-game-design), [Tweens/shake](https://bjamba.github.io/teach-me-engineering/learn-godot/module-06-juice-polish/lesson-01-tweens-feedback.html))

PROBLEMS
- `fp3d.js:96`: the camera is hard-set every frame. No bob, smoothing, roll, FOV change, landing dip or crouch ease, and no collision, which is why it clips into the wall in the screenshot.
- `fp3d.js:104-109`, cars:
  - Body is rigid and only yaws (`rotation.y = -v.a`).
  - Wheels never spin and front wheels never steer.
  - No suspension pitch or roll.
  - Planes don't bank.
  - Boats and jetskis don't bob on the water.
  - Height is a flat `base` value, so takeoff and landing just change Y.
- `fp3d.js:112,117`, remote players: a static billboard at a fixed y=34 with one frame and no facing. Pedestrians and animals never appear in the 3D view, so the city is empty.
- `fp3d.js:69-77`, trees: palm and tree instances are static. Only the grass gets the sway shader, so a 2 m grass clump moves in the wind while a 200-unit palm next to it doesn't.
- `fp3d.js:101`, clouds: `u.a += dt * 0.004` depends on the unit of `dt`. If `dt` is in ms the clouds orbit at 4 rad/s; if it's in seconds they barely move. Check the unit and write the rate as rad/s explicitly.
- `fp3d.js:89`, entering a car: there's no enter or exit animation. The 0.35 s opacity fade is the only transition.
- Phone overlay: it has no idle breathing, no bob, no raise or lower when you press P, and no lag behind mouse turns.
- `fp3d.js:116`: the billboard sprite is a fixed 34×68 with no squash or stretch.

ADD / FIX / REPLACE
1. Add a camera rig in `render()` that keeps all the state from point 2 in one place, written frame-rate independently with springs: `x += (target - x) * (1 - exp(-k*dt))`. This is the biggest gap, since bob is what makes first-person walking read as walking (PC Gamer).
   - Keep `walkPhase += speed*dt*freq` (about 1.8 Hz walking, 2.6 Hz sprinting).
   - Head bob: eye offset `y = sin(2φ)*2.5`, side offset `= sin(φ)*1.2`.
   - Landing dip: −6 units, spring back over 0.25 s.
   - Crouch: ease `eye` toward its target over about 0.15 s.
   - In a car: roll 2 to 4° against the turn direction, scaled by `v.steer*speed`.
   - FOV: ease from 72 to 80 while sprinting or boosting.
   - Shake on collisions: 0.15 s, amplitude scaled by impact speed.
   - Push the camera out of building AABBs: radius 12, or at least test eye position against `w.buildingAt` before calling `cam.position.set`.
2. Drive the phone hand from the same spring (point 2 says to sync it with the head bob, not stack a second one). Without this the most visible on-screen object stays a still image.
   - Lag behind mouse yaw/pitch: offset = −Δyaw × 40 px, springing back with k≈12.
   - Use the same φ for bob, at 1.5× amplitude, with a figure-8 path: x = sin φ, y = |sin φ|.
   - Idle breathing: 0.6 Hz, 2 px.
   - On P, raise and lower with an ease-out-back tween over 0.22 s; slide it down off screen when entering a car.
   - Add a reduce-motion slider.
3. Replace the frozen billboards with 4-frame by 8-direction sprites (the Doom method from point 4), and spawn pedestrians and animals in 3D. Right now characters glide, which is the top complaint in point 3.
   - Each frame, compute `dir = round((atan2(rp.y-camY, rp.x-camX) - rp.a)/(π/4)) & 7` and `frame = floor(distWalked/18) & 3`.
   - Redraw the canvas only when `(id, dir, frame)` changes, and cache 32 canvases per look.
   - Add a vertical bounce of `|sin(phase)|*3` and an x-scale squash of 0.95/1.05 on footfalls.
   - Feed `S.peds` and animals through the same billboard pool, with an idle frame (tiny 0.5 Hz scale breathing) when speed is near 0.
4. Animate vehicles in `fp3d.js:104-109`. Moving parts are what make vehicles read as driving rather than sliding.
   - Wheel spin: `wm.rotation.y += v.speed*dt/9`. The radius is 9; wrap each wheel in a pivot group so spin and the π/2 tilt don't fight.
   - Front-wheel steer: up to ±0.4 rad from `v.steer`.
   - Body: pitch proportional to acceleration (−0.04 rad under braking, +0.03 under throttle) and roll proportional to `steer*speed` (up to 0.06 rad), both springs with k≈8 and a little overshoot for follow-through.
   - Planes: bank up to 0.5 rad into turns.
   - Boats and jetskis: `y += sin(t*1.3 + v.x*0.01)*2`, plus 0.03 rad of pitch and roll noise.
   - Police light bar: OK as is (it already uses wall-clock time).
5. Sway the trees, and add a get-in/get-out tween.
   - Trees: reuse the grass `onBeforeCompile` on `M.leaf`, `leaf2` and `moss`, using low frequency (0.6 Hz) and an amplitude weighted by vertex height. Palm crowns should get about 3 units of sway plus a slight rotational nod. Right now the grass moving while the trees stand still makes the scene look broken.
   - Entering a car: tween the camera over 0.4 s with ease-in-out from eye height on foot to seat height and over to the door side, instead of cutting.
   - Exiting: run the tween in reverse with a small 4-unit overshoot.
   - This gives the action anticipation and follow-through, as point 5 recommends.

Also outside the motion lane: `police_*.png` returns 404, and tab 1 can't start because `render.js` doesn't export `setPropFor`.

Sources:
- [PC Gamer – headbob](https://www.pcgamer.com/games/rpg/i-didnt-realize-how-important-headbob-was-until-i-played-an-rpg-without-it)
- [MOCAP Online FPS animation guide](https://mocaponline.com/blogs/mocap-news/first-person-animation-guide)
- [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/?p=3296)
- [Godot sway/bob/tilt gist](https://gist.github.com/Lassi-Koykka/d097951489ea33cd3fdee5c53cc26636)
- [Ashes of Creation dev tracker](https://devtrackers.gg/ashes-of-creation/p/3b2371b1-steven-the-most-important-issue-right-now)
- [itch.io post](https://itch.io/post/1789111)
- [PC Gamer – Avowed inert cities](https://www.pcgamer.com/games/rpg/avoweds-inert-cities-remind-me-just-how-good-we-had-it-in-skyrim-and-oblivion)
- [DoomWiki – Sprite](https://doomwiki.org/wiki/Sprite)
- [ZDoom – Sprite](https://zdoom.org/wiki/Sprite)
- [Wikipedia – Game feel](https://www.wikipedia.org/wiki/Game_feel)
- [GameAnalytics – juice](https://www.gameanalytics.com/blog/squeezing-more-juice-out-of-your-game-design)
- [Tweens, Shake, and Feedback](https://bjamba.github.io/teach-me-engineering/learn-godot/module-06-juice-polish/lesson-01-tweens-feedback.html)


# Review 2026-12-02 12:41
Review panel (1 critic). Images: C:\Users\monke\OneDrive\Desktop\open-world-2d\tests\shots\roads-baseline.jpg

===== ROAD AND URBAN DESIGN CRITIC (roads) =====
SCORE: 3/10

VERDICT: The roads work, connect and route, but every district has the same 512 px grid of identical two-lane streets with zebra crosswalks on every corner. Nothing reads as a highway, boulevard, causeway or suburb, and nothing is fun to drive.

RESEARCH:
1. Critics remember GTA V for the variety of its roads: "long highways, winding country roads and small city streets," and the ability to drive "streets, highways, back roads and off-road routes without taking your foot off the gas" (Gamereactor, Digital Trends). Driving is fun when the road types change and flow into each other without stopping. Here every road is the same 128 px straight strip with a 4-way crossing every 512 px, so you can never build up speed and nothing ever changes.
2. Mafia III's New Bordeaux is praised because you "start in the city center with highways and grid streets, but soon … racing along the winding roads of the suburbs" (GamesRadar). Players notice a district by how its streets are laid out, not just by its buildings. Here the downtown, suburb and coast eagle-eye shots in the contact sheet are almost identical, with only the roofs changed. The minimaps are the same white grid in every row.
3. Fan analysis of Vice City's bridges and causeways says the single causeway to the beach is a chokepoint: one crash there can cut off the island, and missions and police chases use that (rockstar-files fan report). Water crossings that are few, long and visible create chase drama and landmarks. Here the beach links are three 3-node straight stubs at 90° (`HW` rows 12, 22 and 32 in `src/world.js:20`), and the Keys "Overseas" route is a staircase of right angles (`src/world.js:21`).
4. In real Miami, the grid starts at Flagler Street and Miami Avenue, but Brickell Avenue (US‑1) runs off-grid. The grid tilts NW–SE near Vizcaya, and The Roads neighbourhood is diagonal. Causeways (MacArthur, Venetian, Rickenbacker) curve out to the barrier islands (Wikipedia: Brickell Avenue; Miami New Times getting-around guide). Believable South Florida comes from a grid broken by diagonal arterials and curving causeways. This game has no diagonal and no curve anywhere.
5. Players say open-world driving from A to B is "as boring as in real life" unless something breaks it up (wethenerdy, on Watch Dogs). Long sweeping curves, jumps and shortcuts are what break it up. This map has none of them, plus intersections every 512 px.

PROBLEMS:
- **The highway is just a street.** Type 2 (`setPath(p, 2)`) uses the same ±64 px footprint in `roadAt()` (`src/world.js:100`) as local roads. The hw/fp shot shows a desert "highway" with a double yellow line and zebra crosswalks across it. It has no ramps, no overpasses and no shoulders, and it crosses every street at grade.
- **Highways sit on district borders instead of serving them.** The highway lines at x=26 and y=10/25 exactly trace the Concrete Grove rectangle (tiles 208–304, 80–200). Because they also fall on the lattice, they behave like normal cross streets.
- **Downtown has nothing that makes it downtown.** `fillGrid(26,10,37,25,1,0)` keeps 100% of the grid. Downtown (Concrete Grove) has no alleys, no wide boulevard, no one-way pairs, no parking lanes, no signals or stop bars, and no turn lanes. In down/fp, a two-lane street runs between 40-storey towers; real Brickell is 4–6 lanes with a planted median.
- **Cul-de-Sac Shores has zero cul-de-sacs.** It is a full grid with 12% of segments removed (`fillGrid(14,9,26,25,1,0.12)`). The sub/eagle shot shows the same crosswalks and dashed centre line as downtown on a residential street. There are no driveways or curb cuts.
- **Lido Lux is a 3-avenue ladder.** Line 81 sets x=40, 41 and 42 with a cross street every single row: a perfect ladder. There is no boardwalk/beach drive, no ocean-side promenade and no pedestrian street.
- **The ugliest road in the game is the Keys route.** `[[27,36],[27,38],[22,38],[22,41],[16,41],[16,44],[11,44],[11,47]]` makes six 90° turns over open water.
- **The causeways are the second ugliest.** `[[37,12],[40,12]]`, `[[37,22],[40,22]]` and `[[37,32],[40,32]]` are three straight, identical, flat stubs.
- **The FP and side views can't tell road types apart.** The highway gets zebra crosswalks in both hw/fp and hw/side. The hw/fp backdrop shows mangroves and water while the eagle view shows desert with cacti, so the backdrop doesn't match the district.
- **The minimap is a uniform white grid.** No road class or colour, so it's useless for planning a route.
- **Surfaces are flat and clean.** No wear, patches, oil stains, skid marks, potholes, manholes or lane arrows. The docks look as clean as downtown.
- **Small bug:** `onBridge()` uses ±70 px while `roadAt()` uses ±64 px, so a 6 px strip off the edge of every bridge counts as dry. `onBridge` also ignores the `HB`/`VB` flags it computes.
- **Outside my lane, but it blocks testing:** `src/sys/police.js` currently fails to load (`SyntaxError: Unexpected token ','`), so police chases on the road network can't be evaluated.

ADD / FIX / REPLACE (most important first):

1. **ADD: a freeform road layer of polylines on top of the lattice, with grade separation.**
   - What: add `world.ways = [{pts:[[x,y]...], type, lanes, width, z}]`, smoothed with Catmull-Rom curves. Index the segments in a spatial hash and have `roadAt` return the nearest way within width/2.
   - Highways get `z=1`: drawn above the surface with a drop shadow and pillar sprites. While on z=1 they skip ground collisions, and surface roads pass under them without intersecting.
   - Ramps are short ways that blend z from 0 to 1 and connect to chosen lattice nodes, about every 6 nodes.
   - Feed the ways into `route()` as graph edges, with cost divided by the speed class so the GPS prefers highways.
   - Why: this is the enabling change. Hierarchy, curves, causeways and long uninterrupted straights (research #1 and #5) are all impossible on a 0/1 lattice.

2. **REPLACE: the causeways and the Keys staircase with real, curved chokepoint crossings.**
   - What: build three distinct causeways to Lido Lux on the new layer:
     - a 6-lane causeway that arcs between two small islands;
     - a chain of tiny residential islands with low hump bridges, which give car jumps at speed;
     - a long southern causeway with a drawbridge that opens on a timer.
   - Rebuild the Keys route as one sweeping bridge that hops from key to key along the `ISLANDS` list, with 1–2 km straights and gentle curves.
   - Why: research #3 and #4. These become the scenic routes, the landmarks and the police-chase chokepoints the map currently lacks.

3. **ADD: a road hierarchy with type-specific width, markings and intersection control.**
   - Widths: alley 48 px, local 96 px (no centre line, parked cars along the curb), avenue 128 px (dashed line, signals), boulevard 192 px (planted palm median, turn pockets, signals), highway 256 px elevated (shoulders, solid edges, no crosswalks ever).
   - Intersections: crosswalks and stop bars only where an avenue or larger meets an urban street; stop signs elsewhere; nothing on rural or highway roads.
   - Render all of this in `render.js` and `views.js` too, so FP shows medians, lane count and signals.
   - Add a district edge-of-road boulevard, the US‑1 analogue, running through downtown and the docks.
   - Why: the shots show identical roads in every district and crosswalks on a desert highway, so road class can't be read anywhere.

4. **REPLACE: give each district its own street pattern in `genRoads()` instead of a `fillGrid` per district.**
   - Downtown (Concrete Grove): split each block into 256 px sub-blocks with service alleys. Add one off-grid diagonal avenue across the grid (the Brickell move) and one-way pairs.
   - Cul-de-Sac Shores: a curving collector loop around the lake, with dead-end looped streets coming off it (the name promises this) and driveways.
   - Lido Lux: three named avenues. The ocean-side one becomes a slow beach drive with angled parking. Add one pedestrian-only mall street, and cut cross streets to every other row.
   - Rustwater Port: wide truck aprons, container-yard aisles, a rail spur, and potholes.
   - Lot Rent Mesa and Orangegrief Acres: few roads, long straights that curve around dunes or groves, and dirt ramps for jumps.
   - Why: research #2 and #4. Each district's identity should come from its street layout, readable from the eagle view and the minimap.

5. **FIX: readability and surface texture.**
   - Minimap: draw roads by class (highway thick orange, boulevard white with a median line, local thin grey) and leave alleys off.
   - Surfaces: add seeded decals per road class and district: patch rectangles, oil stains in parking lanes, skid marks within about 80 px of signalized intersections, manholes, lane arrows in turn pockets, potholes and cracks in the docks and desert.
   - Fix the hw/fp backdrop so it is chosen by district, giving Lot Rent Mesa a desert skyline instead of mangroves.
   - Fix `onBridge` to use the same half-width as `roadAt` and to check `HB`/`VB`.
   - Why: the GPS and minimap are currently useless for planning, and the flat, clean, uniform asphalt is a big part of why every street looks the same.

Sources:
- [Vice City: Bridges and Causeways (fan report)](https://rockstar-files.pages.dev/reports/06_locations/0515_Vice_City_Bridges_Causeways.html)
- [Vice City: Highway Network (fan report)](https://rockstar-files.pages.dev/reports/06_locations/0514_Vice_City_Highway_Network.html)
- [GamesRadar: how Vice City came to life](https://gamesradar.com/with-gta-6-taking-us-back-to-miami-heres-how-the-original-gta-vice-city-came-to-life)
- [Gamereactor GTA V review](https://www.gamereactor.eu/grand-theft-auto-v-review/)
- [Digital Trends GTA V review](https://digitaltrends.com/game-reviews/grand-theft-auto-5-review)
- [GamesRadar: Mafia 3 open world](https://www.gamesradar.com/mafia-3-might-help-open-world-crime-reach-its-true-potential)
- [wethenerdy: Watch Dogs vs GTA V](https://wethenerdy.com/watch-dogs-is-succeeding-where-gta-v-failed/)
- [VICE: no room for suburbs in open-world games](https://vice.com/en/article/why-theres-no-room-for-suburbs-in-open-world-games)
- [Wikipedia: Brickell Avenue](https://en.wikipedia.org/wiki/Brickell_Avenue)
- [Miami New Times: beginner's guide to getting around Miami](https://www.miaminewtimes.com/news/a-beginners-guide-to-getting-around-miami-7925147/)
- [AARoads: Rickenbacker Causeway](https://www.aaroads.com/guides/fl-913/)


# Review 2026-12-02 12:59
Review panel (1 critic). Images: C:\Users\monke\OneDrive\Desktop\open-world-2d\tests\shots\roads-after.jpg

===== ROAD AND URBAN DESIGN CRITIC (roads) =====
SCORE: 5/10

VERDICT: Moving from the 512 px lattice to a hand-built road hierarchy is a real step up, so the network is now worth playing on. But at street level the city still looks like a clean CAD drawing. There are no signals, no yellow centerlines, no parking, no wear, houses don't face their streets, and downtown blocks are wider than its buildings. So the hierarchy shows up on the minimap more than in the city.

RESEARCH:
1. Critics say grid cities feel like "a grid of corridors" and suburbs are "dull to drive through." Players praise twisty roads with elevation changes (Forza Horizon, Test Drive Unlimited), and Midnight Club LA because it feels lived-in. -> What makes roads fun is variety in curve, grade and texture, not how much road there is. -> In the shots, the suburb curve and the coastal straight are good bones. Downtown and the highway crossing are still flat ribbons of the same colour with nothing to read (racinggames.gg, Slashdot/Vice "no room for suburbs", goooooouwa blog).
2. Fan commentary on the Vice City map: its strength is two landmasses joined by a few causeways, which act as chokepoints. The complaint is that its bridges are "largely straight and forgettable" and the map is flat. -> Causeways need a shape and a moment, like a hump, a drawbridge or a view. -> MAP.md plans this (Rusty Hinge drawbridge, Lost Weekend view of the wreck). In the coast shot, though, the causeway landing is just the arterial carried over the water, with its green median still on the bridge deck (Sportskeeda beta-vs-final; Sportskeeda map deep dive).
3. GTA 6 coverage says Rockstar made Vice City streets narrower and denser with traffic, so driving takes more skill. -> Road width relative to buildings sets both scale and difficulty. -> Here an arterial is about 4 lanes plus a median, next to 1-3 storey boxes on oversized concrete pads. Downtown reads as an office park, and threading traffic is too easy (gtabase "narrower roads in GTA 6").
4. Real Miami has an avenue/street grid split into quadrants. Miami Beach's grid lines up with the mainland's but has its own names. Causeways leave from major cross streets and land on the beach as 5th St or A1A. Coral Gables and The Roads are deliberately off-grid. -> Each district's pattern should come from a believable rule. -> The district table in MAP.md follows this well. The 12° tilted grid and Gossip Diagonal plaza are exactly right, but none of the four shots show them (Frommer's layout, Wikipedia: Miami Avenue / The Roads, Miami New Times: MacArthur Causeway).
5. Insomniac (Spider-Man GDC 2019) and Sunset Overdrive (GDC 2015) built their road networks with tools, then hand-tuned them for traversal and readability. Mafia DE used in-world signs. -> Readability comes from repeated, consistent street furniture (signals, signs, lane arrows) that players learn subconsciously. -> This game has zero signals, zero signs and zero lane arrows. Traffic (`src/sys/traffic.js`) picks random turns at nodes with no stop or yield logic (gamedeveloper.com Spider-Man and Sunset Overdrive talk summaries; 80.lv believable cities).

PROBLEMS:
- Centerlines are wrong for South Florida. Collectors use a white dashed centerline and arterials have no yellow (`render.js:91-92`). US two-way roads use a yellow centre with white lane lines, and highways have a yellow left edge. Right now it reads as a European town.
- Downtown (Concrete Grove, row 1):
  - Median ends are rounded green "pills" that stop short at junctions, with no nose or left-turn pocket.
  - Crosswalk placement is inconsistent: there's a crosswalk on the narrow north-south collector at about x=300 but none on its partner leg.
  - The diagonal street at about (200,240) meets the arterial at an acute angle, and the junction is a shapeless asphalt blob.
  - A car sits angled on the curb because there are no parking lanes. `curb()` exists in `roads.js:163`, but no parking markings are painted.
  - The concrete pads (`render.js:110`) give downtown more empty grey than buildings.
- Every asphalt surface uses one flat pattern (`pats.asph`). There are no patches, oil stains, tyre marks, cracks or lane-wear tracks, and no colour difference between highway, arterial and alley. Nothing on the surface tells you what kind of road you're on.
- Intersections have no signals, no stop signs, no turn arrows, and no yield logic in traffic. Lamps are the only furniture, placed by a corner offset rule at `roads.js:144`.
- Suburb (Cul-de-Sac Shores, row 2):
  - The curve has no markings, which is fine for a residential street. But the houses don't face it: they sit rotated arbitrarily in grass, with no driveways, mailboxes or front walks.
  - The pool sits outside its lot.
  - The lake shore is a visible staircase of tiles. "Frontage-based placement" doesn't come through.
- Causeway landing (row 3): the arterial carries its grass median onto the wet section. `render.js:92` doesn't check `e.wet`, and there's no bridge rail transition or abutment. The first-person coast view is a good long straight, but the bridge has no railing, light poles, hump or drawbridge machinery, so nothing makes it memorable.
- Highway (row 4):
  - The elevated expressway crosses the arterial with only a drop shadow. There are no piers or columns, no darker shade on the road underneath, and the arterial's lane markings keep running underneath.
  - The deck colour (#c3c7ce edge) is nearly the same as the sidewalk, so the deck doesn't read as higher.
  - Ramps have edge lines only. There are no gore chevrons, no "EXIT" or shield signs, and no merge taper (`render.js:93`).
  - The highway's first-person shot shows a surface street between buildings. Either the capture isn't on the expressway or the elevated deck isn't rendered in first person. Either way, the signature feature is missing from that view.
- Side view: the road is just a strip. Every row shows the same tile façades, which have nothing to do with the district or the road you're on. Two rows also show a blue water rectangle behind the buildings (downtown and highway).
- Plaza de los Permits, Flamingo Circle, the Gossip Diagonal plaza, the Gnarl interchange and the tilted downtown grid aren't in the contact sheet. The most distinctive pieces haven't been tested on camera.

ADD / FIX / REPLACE (most important first):
1. **US marking standard.** In `drawRoads`:
   - col/res: double yellow solid centre, two 3 px lines 6 px apart, colour #f2c230. Residential streets get no centre line.
   - art: yellow edge lines next to the median, white dashed lane lines, and a solid white edge.
   - hw/ramp: yellow left edge and white right edge.
   - Add white turn arrows painted 60 px before the stop bar on arterials.
   - Add gore chevrons (a white V-hatch triangle) where a ramp splits from a hw: take the first 120 px of the ramp polyline and the hw offset line, fill the gap with white diagonal hatching.

   WHY: this is the cheapest single change that makes the place read as South Florida (research 4) and makes lanes legible at speed (research 5).
2. **Signals and junction logic.**
   - At every node with deg ≥ 3 where any edge is art (or col×col in URBAN districts), place 2-4 mast-arm signals: a pole on the corner and an arm across the approach. Draw them in eagle eye as a dark arm with a red/amber/green dot, and in first person as boxes on a pole (billboard is OK).
   - Run a global phase clock per node: N-S green 8 s, amber 2 s, E-W green 8 s, offset by node id.
   - In traffic.js, AI stops at the stop bar on red. At col/res junctions without signals, add a 4-way stop: brief halt, first-come-first-go.
   - Roundabouts: AI yields to traffic already in the ring.

   WHY: right now traffic doesn't actually flow, it just passes through other cars. Running a red light is also a free crime hook for `police.js` (`crime(1,'red light')`).
3. **Surface texture and grime by class.** Bake a decal pass after the asphalt:
   - Arterials: two darker lane-wear tracks (rgba 0,0,0,.06, 18 px wide, at ±lane offset) and oil stains at stop bars (dark ellipses, 3-5 per approach).
   - Every road: random rectangular patches in a slightly different grey (1 per ~400 px, seeded).
   - Arterials and hw: hairline cracks.
   - Every curve sharper than 30°: skid-mark arcs.
   - Ramps: a lighter concrete colour. Bridges: an expansion-joint line every 160 px.
   - Alleys: darker, with puddles and dumpster stains.

   WHY: research 1. Midnight Club LA is praised for feeling lived-in, and texture is what sets one road class apart from another at a glance.
4. **Fix the overpass and causeway moments.**
   - Overpass: draw piers (24×24 dark squares with shadow) every 256 px under the hw. Darken the ground under the deck with a band of rgba(0,0,0,.35) the width of the deck, offset to match the shadow, and draw it after the ground roads. Darken the deck edge to #7d838d with a 6 px light jersey-barrier stripe on top so the deck reads as raised.
   - Causeway: suppress the grass median when `e.wet` (use a 12 px concrete jersey barrier instead) and add railings with light poles every 192 px.
   - Bridge profiles: give the Rusty Hinge drawbridge and Lost Weekend Bridge a visible hump (scale and shadow in eagle eye; v.h in first person) and a sign at each end naming the bridge.
   - First person: verify the elevated hw deck renders above the street with piers.

   WHY: research 2. The bridges are the map's chokepoints and set pieces, and a flat bridge is what critics called forgettable in Vice City.
5. **Street frontage and parking.**
   - Suburb: rotate each house so its front faces the nearest res edge (use the `dirAt` normal), add a concrete driveway rectangle from house to curb, and put a mailbox at the curb. Clip pools to the back yard.
   - Downtown:
     - Cut the concrete pads to a 14 px setback and push buildings to the sidewalk.
     - Narrow downtown collectors to 2 lanes plus 1 painted parking lane each side, with white T-marks every 96 px and some parked cars spawned from `curb()`.
     - Squash the downtown arterial median to a 10 px raised curb and give it a left-turn pocket 140 px long before each signal.
   - Then re-shoot the contact sheet at Plaza de los Permits, the tilted-grid / Getaway Diagonal junction, Flamingo Circle and the Gnarl.

   WHY: research 3 and 4. Narrower streets with buildings at the sidewalk give density and make driving take skill, and seeing building fronts face the street is what turns a road graph into a city. The distinctive district patterns are designed but haven't been proven in a single shot yet.

One caveat on the research: the searches turned up no Reddit threads. The player sentiment above comes from articles, blogs, forums and Steam threads.

Sources:
- [racinggames.gg – Four best open worlds in racing games](https://racinggames.gg/article/the-four-best-open-worlds-in-racing-games)
- [Vice – Why there's no room for suburbs in open world games](https://vice.com/en/article/why-theres-no-room-for-suburbs-in-open-world-games)
- [Slashdot discussion](https://games.slashdot.org/story/23/04/28/2256243/why-theres-no-room-for-suburbs-in-open-world-games)
- [My needs for an open world driving game](https://goooooouwa.github.io/gaming/2021/05/17/my-needs-for-a-driving-game.html)
- [Sportskeeda – Vice City beta map differences](https://www.sportskeeda.com/gta/5-noticeable-differences-gta-vice-city-s-final-beta-maps)
- [Sportskeeda – Vice City map deep dive](https://sportskeeda.com/gta/what-makes-gta-vice-city-map-best-one-far-a-deep-dive-location-inspiration-behind)
- [GTABase – Narrower roads in GTA 6](https://www.gtabase.com/articles/gta-6/how-narrower-roads-in-gta-6-are-going-to-affect-driving)
- [Frommer's – Miami city layout](https://www.frommers.com/destinations/miami/planning-a-trip/neighborhoods-in-brief)
- [Wikipedia – Miami Avenue](https://en.Wikipedia.com/wiki/Miami_Avenue)
- [Wikipedia – The Roads](https://en.wikipedia.com/wiki/The_Roads)
- [Miami New Times – MacArthur Causeway](https://www.miaminewtimes.com/uncategorized/macarthur-causeway-6364852/)
- [Game Developer – Procedurally creating Manhattan for Spider-Man](https://gamedeveloper.com/programming/video-procedurally-creating-manhattan-for-i-marvel-s-spider-man-i-)
- [Game Developer – Designing cities for high-speed traversal in Sunset Overdrive](https://gamedeveloper.com/design/video-designing-cities-for-high-speed-traversal-in-i-sunset-overdrive-i-)
- [80.lv – Hidden design decisions behind believable open world cities](https://80.lv/articles/hidden-design-decisions-behind-believable-open-world-cities)
