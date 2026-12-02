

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
