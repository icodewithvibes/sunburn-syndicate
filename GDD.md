# Sunburn Syndicate: Game Design Doc

**Pitch:** two outlaws, one sunburnt state, zero SPF. An original 2D top-down open-world crime comedy set in Gatoria, a satirical Florida-style state, played solo or in 2-player online co-op in the browser.

## Pillars
1. **Together:** co-op first. Host/Join with a 4-letter code, partner on the minimap and big map, GPS to your partner, chat with speech bubbles.
2. **Freedom:** walk, drive, fly, boat or jetski anywhere; enter buildings; steal anything.
3. **Sunburnt satire:** neon beach glamour against swamp weirdness; original brands, radio and story (NAMES.md).

## Camera views (V, remembered per player). All 2D.
- **Eagle eye:** top-down Phaser view (default).
- **First person:** 2D pseudo-3D. Mode-7 ground strips, textured facade walls, scaled Codex sprites, layered skyline backdrops; a phone in hand on foot, the dashboard in cars.
- **Side view:** 2D side-on telephoto cross-section of the street.

## World
400x400 tiles (25,600 px). Districts: Lido Lux (beach city), Concrete Grove (downtown), Cul-de-Sac Shores (suburbs), Rustwater Port (docks), The Soggy Bottoms (swamp), The Hangover Keys (islands and bridges), Lot Rent Mesa (desert trailer town), Puddlejump Field (airfield), Fort Overbudget, Orangegrief Acres. Traffic, pedestrians, day/night, weather, ocean life, animals. Landmarks and easter eggs: lighthouse ghost, UFO crash site, Bunker Pudding-7, sunken shrimp boat, sea monster trench, Squatch Hollow, hidden room.

## Systems: status
| System | Status |
|---|---|
| Walking (sprint, crouch, swim), collision | ✅ verified |
| Driving (drift, handbrake, boost, reverse, damage), 15 vehicle types incl. planes, heli, boats, jetski | ✅ verified (cars); air and water partly |
| Traffic AI on lanes, carjacking | ✅ |
| Police: wanted 0–5, chase, roadblocks (3★), chopper (4★), last-seen search, escape, busted | ✅ verified (escape fixed this round) |
| Stash bags (narcotics, jewelry, marked bills); story-unlocked stash spots; fences | ✅ |
| **Secret:** drop a bag while crouched, pick it up while crouched → value doubles (cap) | ✅ verified ($1,000 → $2,000; standing doesn't double) |
| Store interactions (snack, rob register) | ✅ |
| Character creator; Esc pause menu with Edit Character, New Game, Save & Quit | ✅ verified |
| Co-op (PeerJS): position, look, chat | ✅ verified with two tabs |
| Save/continue (localStorage, every 10 s and on unload) | ✅ |
| Radio (5 stations, WebAudio + talk station) | ✅ |
| Phone (map, contacts, texts, bank, social feed, camera, easter-egg checklist) | ⏳ todo |
| Story campaign: Low Tide / Storm Surge / Landfall, final heist The Sinkhole Score | ⏳ todo |
| Jobs, races, car flipping, heists, businesses | ⏳ todo |
| Enterable interiors, plane theft flow, ocean life in play | ⏳ partial |
| AAA road hierarchy (highways, ramps, boulevards, medians) | ⏳ todo (map-designer) |

## Economy (start)
Start with $500. Snack $8 (heals 40). Robbing a register pays $150–500 (+2★, 2-minute cooldown). Busted: fine of 10% + $100 per star, stash confiscated. Wasted: lose 20% of cash, respawn at the hospital.
