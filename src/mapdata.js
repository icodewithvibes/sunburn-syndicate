// Sunburn Syndicate: hand-designed road network for Gatoria (see MAP.md).
// Plain data, tile coords (0..400, 1 tile = 64 px, y grows south). Names are provisional (NAMES.md "Roads (provisional)").
// Conventions for the engine:
//  - Roads that share an exact point are joined there (at-grade for ground roads; hw+hw shared point = system interchange).
//  - A 'ramp' starts on/near a hw polyline and ends on/near an arterial: snap each end to the nearest road of that class within 3 tiles.
//  - Closed loops (first point == last point) are roundabouts / lake loops.
//  - Ground roads crossing a hw are overpasses EXCEPT the at-grade list in MAP.md.

const ring = (cx, cy, r, n = 8) => { const p = []; for (let i = 0; i <= n; i++) { const a = (i % n) / n * Math.PI * 2; p.push([Math.round((cx + Math.cos(a) * r) * 10) / 10, Math.round((cy + Math.sin(a) * r) * 10) / 10]); } return p; };

export const ROADS = [
  // ---------------- Expressways (one big chase ring: Spine + Crosstown + Turnpike) ----------------
  { name: 'Tan Line Expressway', cls: 'hw', curve: true, pts: [[246, 60], [236, 68], [222, 78], [212, 92], [210, 110], [210, 150], [210, 200]] },
  { name: 'Swampbelt Turnpike', cls: 'hw', curve: true, pts: [[210, 200], [208, 210], [198, 214], [176, 215], [150, 217], [110, 220], [70, 216], [40, 204], [26, 184], [24, 150]] },
  { name: 'Condoway Crosstown Tollway', cls: 'hw', curve: true, pts: [[24, 150], [60, 150], [100, 152], [140, 153], [178, 150], [210, 150], [240, 146], [270, 140], [294, 135], [306, 133], [316, 131]] },

  // ---------------- Ramps (14) ----------------
  { name: 'Base Gate Ramp', cls: 'ramp', curve: true, pts: [[246, 60], [252, 70], [256, 80]] },
  { name: 'Hairspray Exit (east)', cls: 'ramp', curve: true, pts: [[211, 96], [215, 101], [220, 104]] },
  { name: 'Hairspray Exit (west)', cls: 'ramp', curve: true, pts: [[209, 112], [205, 107], [200, 104]] },
  { name: 'Foreclosure Exit (east)', cls: 'ramp', curve: true, pts: [[211, 170], [215, 176], [220, 180]] },
  { name: 'Foreclosure Exit (west)', cls: 'ramp', curve: true, pts: [[209, 190], [205, 184], [200, 180]] },
  { name: 'Citrus Grudge Exit (north)', cls: 'ramp', curve: true, pts: [[50, 150], [56, 146], [60, 141]] },
  { name: 'Citrus Grudge Exit (south)', cls: 'ramp', curve: true, pts: [[70, 151], [64, 155], [60, 160]] },
  { name: 'Lawn Flamingo Exit (north)', cls: 'ramp', curve: true, pts: [[166, 152], [172, 147], [177, 141]] },
  { name: 'Lawn Flamingo Exit (south)', cls: 'ramp', curve: true, pts: [[190, 150], [183, 155], [177, 161]] },
  { name: 'Brochure Exit (north)', cls: 'ramp', curve: true, pts: [[242, 145], [248, 140], [252, 134]] },
  { name: 'Brochure Exit (south)', cls: 'ramp', curve: true, pts: [[262, 142], [257, 148], [252, 154]] },
  { name: 'Tollbooth Landing Ramp', cls: 'ramp', curve: true, pts: [[316, 131], [326, 130], [338, 128]] },
  { name: 'Bogside Exit (west)', cls: 'ramp', curve: true, pts: [[166, 216], [171, 221], [176, 226]] },
  { name: 'Bogside Exit (east)', cls: 'ramp', curve: true, pts: [[186, 214], [181, 209], [177, 204]] },

  // ---------------- Arterials / boulevards (4 lanes, palm median) ----------------
  { name: 'Cost Overrun Parkway', cls: 'art', curve: true, pts: [[14, 78], [60, 78], [112, 78], [176, 78], [212, 78], [252, 80], [264, 80], [292, 84]] },
  { name: 'Brochure Boulevard', cls: 'art', curve: false, pts: [[252, 80], [252, 104], [252, 121], [252, 127], [252, 180], [252, 210], [250, 236], [250, 262], [250, 288]] },
  { name: 'Yacht Envy Boulevard', cls: 'art', curve: true, pts: [[292, 84], [293, 104], [294, 124], [294, 160], [294, 180], [292, 210], [290, 240], [288, 264]] },
  { name: 'Hairspray Causeway', cls: 'art', curve: true, pts: [[196, 104], [230, 104], [252, 104], [293, 104], [306, 102], [320, 100], [338, 100]] },
  { name: 'Foreclosure Avenue', cls: 'art', curve: false, pts: [[176, 180], [210, 180], [252, 180], [294, 180]] },
  { name: 'Rusty Hinge Causeway', cls: 'art', curve: true, pts: [[250, 236], [290, 240], [304, 240], [320, 239], [338, 238]] },
  { name: 'Rubberneck Drive', cls: 'art', curve: true, pts: [[336, 38], [338, 60], [338, 100], [338, 128], [339, 180], [338, 238], [334, 258]] },
  { name: 'Lawn Flamingo Parkway', cls: 'art', curve: true, pts: [[176, 78], [176, 101], [176, 107], [177, 130], [178, 150], [177, 166], [177, 180], [176, 214], [176, 240]] },
  { name: 'Citrus Grudge Highway', cls: 'art', curve: true, pts: [[60, 20], [60, 66], [60, 78], [61, 112], [60, 130], [60, 150], [59, 192], [60, 236]] },
  { name: 'Getaway Diagonal', cls: 'art', curve: true, pts: [[252, 180], [240, 200], [226, 222], [216, 246], [212, 264], [212, 292]] },
  { name: 'Morning-After Highway', cls: 'art', curve: true, pts: [[212, 292], [214, 302], [204, 307], [188, 305], [176, 304], [175, 316], [176, 328], [160, 336], [142, 334], [128, 328], [127, 340], [128, 352], [112, 354], [100, 353], [88, 352], [88, 364], [88, 374]] },

  // ---------------- Collectors (2 lanes) ----------------
  { name: 'Minivan Mile', cls: 'col', curve: false, pts: [[112, 104], [124, 104], [150, 104], [173, 104]] },
  { name: 'Flamingo Circle', cls: 'col', curve: true, pts: ring(176, 104, 3) },
  { name: 'Beige Paint Way', cls: 'col', curve: true, pts: [[124, 78], [124, 104], [124, 130], [124, 168], [124, 196]] },
  { name: 'Sprinkler Run', cls: 'col', curve: true, pts: [[124, 168], [150, 172], [177, 166]] },
  { name: 'Gossip Diagonal', cls: 'col', curve: true, pts: [[124, 196], [146, 182], [160, 172], [177, 166]] },
  { name: 'Escrow Street', cls: 'col', curve: false, pts: [[214, 124], [249, 124]] },
  { name: 'Escrow Street East', cls: 'col', curve: false, pts: [[255, 124], [294, 124]] },
  { name: 'Plaza de los Permits', cls: 'col', curve: true, pts: ring(252, 124, 3) },
  { name: 'Margin Call Avenue', cls: 'col', curve: false, pts: [[272, 80], [272, 104], [272, 124], [272, 180], [272, 198]] },
  { name: 'Bayside Brag Avenue', cls: 'col', curve: true, pts: [[320, 40], [320, 100], [321, 130], [320, 180], [320, 239], [322, 256]] },
  { name: 'Pudding Causeway', cls: 'col', curve: true, pts: [[292, 84], [296, 68], [304, 58], [318, 48], [336, 38]] },
  { name: "Rent's Due Road", cls: 'col', curve: true, pts: [[14, 66], [60, 66], [112, 66], [160, 66], [212, 64]] },
  { name: 'Contrail Road', cls: 'col', curve: false, pts: [[60, 20], [60, 16], [112, 16], [176, 16], [212, 16]] },
  { name: 'Terminal Loop', cls: 'col', curve: false, pts: [[212, 78], [212, 64], [212, 16]] },
  { name: 'Classified Drive', cls: 'col', curve: true, pts: [[212, 16], [250, 16], [282, 20]] },
  { name: 'Mess Hall Road', cls: 'col', curve: true, pts: [[264, 80], [262, 56], [256, 36], [250, 16]] },
  { name: 'Rind Road', cls: 'col', curve: true, pts: [[12, 130], [36, 130], [60, 130], [92, 131], [124, 130]] },
  { name: 'Mosquito Trail', cls: 'col', curve: true, pts: [[8, 240], [58, 236], [60, 236], [100, 238], [140, 238], [176, 240], [190, 252], [200, 262]] },
  { name: 'Manifesto Way', cls: 'col', curve: true, pts: [[200, 262], [212, 264], [250, 262], [288, 264]] },
  { name: 'Hair of the Dog Bridge', cls: 'col', curve: true, pts: [[214, 302], [222, 310], [234, 320], [246, 330], [252, 334]] },
  { name: 'Lost Weekend Bridge', cls: 'col', curve: true, pts: [[252, 334], [258, 342], [270, 354], [286, 364], [300, 372]] },
  { name: 'Two Aspirin Bridge', cls: 'col', curve: true, pts: [[176, 328], [184, 338], [192, 348], [200, 357]] },
  { name: 'Mudflap Bridge', cls: 'col', curve: true, pts: [[88, 352], [76, 344], [64, 334], [57, 324], [56, 310], [58, 284]] },

  // ---------------- Residential / short named streets ----------------
  { name: 'Fine Print Lake Loop', cls: 'res', curve: true, pts: ring(150, 132, 11) },
  { name: 'Dock Envy Lane', cls: 'res', curve: false, pts: [[124, 130], [139, 132]] },
  { name: 'Terminal Drive', cls: 'res', curve: false, pts: [[176, 16], [176, 22]] },
  { name: 'Lighthouse Lane', cls: 'res', curve: true, pts: [[88, 374], [91, 379], [92, 382]] },
  { name: 'Bait Shop Row', cls: 'res', curve: true, pts: [[272, 263], [274, 272], [284, 276], [294, 278]] },
  { name: 'Shuffleboard Court', cls: 'res', curve: true, pts: [[338, 180], [328, 184], [321, 182]] },

  // ---------------- Alleys ----------------
  { name: 'Container Canyon', cls: 'alley', curve: false, pts: [[256, 263], [256, 276], [256, 290]] },
  { name: 'Velvet Rope Alley', cls: 'alley', curve: false, pts: [[330, 100], [330, 115], [330, 128]] },
  { name: 'Kickback Alley', cls: 'alley', curve: false, pts: [[262, 104], [262, 114], [262, 124]] },

  // ---------------- Dirt tracks / levees ----------------
  { name: 'Mesa Rim Trail', cls: 'dirt', curve: true, pts: [[14, 66], [12, 44], [22, 26], [40, 20], [60, 20]] },
  { name: 'Abduction Alley', cls: 'dirt', curve: true, pts: [[60, 40], [48, 46], [38, 52]] },
  { name: 'Blight Line Road', cls: 'dirt', curve: false, pts: [[36, 112], [36, 130], [36, 150], [36, 190]] },
  { name: 'Moonshine Run', cls: 'dirt', curve: true, pts: [[36, 190], [42, 212], [58, 236]] },
  { name: 'Gatorback Levee', cls: 'dirt', curve: false, pts: [[60, 236], [58, 262], [58, 284]] },
  { name: 'Squatch Spur', cls: 'dirt', curve: true, pts: [[58, 262], [50, 263], [45, 262]] },
  { name: 'Levee 13 (Unlucky)', cls: 'dirt', curve: true, pts: [[100, 238], [102, 260], [104, 278]] },
  { name: 'Airboat Landing Road', cls: 'dirt', curve: true, pts: [[104, 278], [124, 281], [140, 281]] },
];

export const GRIDS = [
  { id: 'down', rect: [214, 84, 298, 170], cls: 'col', step: 5, angle: 0, drop: 0.05, curvy: 0 },
  { id: 'down', rect: [214, 184, 298, 230], cls: 'res', step: 6, angle: 12, drop: 0.1, curvy: 0 },
  { id: 'sub', rect: [114, 74, 174, 210], cls: 'res', step: 8, angle: 0, drop: 0.35, curvy: 0.85 },
  { id: 'sub', rect: [180, 74, 206, 210], cls: 'res', step: 7, angle: 15, drop: 0.15, curvy: 0.2 },
  { id: 'beach', rect: [316, 30, 340, 266], cls: 'res', step: 6, angle: 0, drop: 0.05, curvy: 0 },
  { id: 'docks', rect: [196, 244, 254, 292], cls: 'col', step: 9, angle: 0, drop: 0.15, curvy: 0 },
  { id: 'docks', rect: [258, 244, 300, 292], cls: 'alley', step: 5, angle: 0, drop: 0.2, curvy: 0 },
  { id: 'base', rect: [216, 22, 298, 74], cls: 'col', step: 12, angle: 0, drop: 0.25, curvy: 0 },
  { id: 'desert', rect: [66, 72, 104, 104], cls: 'alley', step: 4, angle: 0, drop: 0.1, curvy: 0 },
  { id: 'desert', rect: [10, 22, 58, 110], cls: 'dirt', step: 16, angle: 0, drop: 0.4, curvy: 0.3 },
  { id: 'farm', rect: [10, 112, 112, 190], cls: 'dirt', step: 14, angle: 0, drop: 0.25, curvy: 0 },
  { id: 'swamp', rect: [8, 224, 150, 280], cls: 'dirt', step: 16, angle: 0, drop: 0.45, curvy: 0.6 },
  { id: 'keys', rect: [40, 292, 304, 392], cls: 'res', step: 7, angle: 0, drop: 0.2, curvy: 0.4 },
];

export const DISTRICTS = [
  { id: 'desert', name: 'Lot Rent Mesa', r: [8, 8, 112, 112], col: '#e3b874' },
  { id: 'air', name: 'Puddlejump Field', r: [112, 8, 208, 72], col: '#9fb0a0' },
  { id: 'base', name: 'Fort Overbudget', r: [208, 8, 304, 80], col: '#7d8a5a' },
  { id: 'farm', name: 'Orangegrief Acres', r: [8, 112, 112, 192], col: '#b4cf5a' },
  { id: 'sub', name: 'Cul-de-Sac Shores', r: [112, 72, 208, 200], col: '#8fd27a' },
  { id: 'down', name: 'Concrete Grove', r: [208, 80, 304, 200], col: '#a6a6b4' },
  { id: 'swamp', name: 'The Soggy Bottoms', r: [0, 192, 152, 300], col: '#5c8a46' },
  { id: 'docks', name: 'Rustwater Port', r: [152, 200, 304, 300], col: '#b08a6a' },
  { id: 'beach', name: 'Lido Lux', r: [306, 24, 380, 282], col: '#ff7fbf' },
  { id: 'keys', name: 'The Hangover Keys', r: [0, 300, 300, 400], col: '#5fd3c8' },
];

export const STUNTS = [
  { name: 'Rusty Hinge Drawbridge', x: 306, y: 240, kind: 'drawbridge', note: 'Bascule span over the bay channel on Rusty Hinge Causeway; raises on a timer, jump the gap at speed. Main escape from the port to Lido Lux.' },
  { name: 'Exit to Nowhere', x: 300, y: 134, kind: 'jump', note: 'Unfinished Condoway Tollway ramp stub on the north side near the bay shore; launches north over water toward Hairspray Causeway. Optional: build as a dead-end ramp prop, not a graph edge.' },
  { name: 'Fine Print Lake Leap', x: 138, y: 132, kind: 'jump', note: 'HOA kicker ramp on the west lawn of Fine Print Lake Loop; clear the lake eastbound to land near (162,132).' },
  { name: 'Pier Pressure', x: 356, y: 150, kind: 'jump', note: 'Neon pier at the end of a Lido Lux beach street; full speed off the end into the surf (boat pickup spot).' },
  { name: 'Levee Launch', x: 102, y: 258, kind: 'jump', note: 'Hump on Levee 13 over a culvert canal; big air and an airboat landing below.' },
  { name: 'Lighthouse Launch', x: 92, y: 384, kind: 'jump', note: 'Boat ramp at the end of Lighthouse Lane; launch toward the reef.' },
  { name: 'SwampCab Shortcut', x: 42, y: 212, kind: 'shortcut', note: 'Moonshine Run dirt levee cuts the Turnpike corner from the farm to Mosquito Trail, ducking under the expressway; cops lose sight under the overpass.' },
  { name: 'Container Canyon Cut', x: 256, y: 276, kind: 'shortcut', note: 'Alley between container stacks from Manifesto Way to the quay; too narrow for cruisers to follow side by side.' },
  { name: 'Runway Run', x: 162, y: 38, kind: 'shortcut', note: 'No road crosses the runway, but you can: smash the perimeter fence off Rent\'s Due Road and floor it down the strip.' },
  { name: 'Overbudget Fence Gap', x: 298, y: 76, kind: 'shortcut', note: 'Hole in the base fence from Yacht Envy Blvd to Mess Hall Road; trespassing raises heat by one star.' },
  { name: 'The Gnarl Ring', x: 210, y: 150, kind: 'loop', note: 'Expressway chase ring: Tan Line Expressway, Condoway Crosstown Tollway, Swampbelt Turnpike; system interchange "The Gnarl" at (210,150).' },
  { name: 'Lido Lap', x: 338, y: 160, kind: 'loop', note: 'Hairspray Causeway, Rubberneck Drive, Rusty Hinge Causeway, Yacht Envy Blvd: two bridges, one drawbridge, one beach strip.' },
  { name: 'Hangover Circuit', x: 128, y: 340, kind: 'loop', note: 'Getaway Diagonal, Morning-After Highway out to Mudflap Bridge, back via Gatorback Levee and Mosquito Trail.' },
];
