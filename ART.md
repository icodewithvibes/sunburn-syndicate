# Art direction

**Style string for every make_art call:** "bright stylized 2D game art, clean bold outlines, soft cel shading, sunny saturated Florida palette (turquoise, flamingo pink, sunset orange, palm green, sand), playful satirical tone, crisp readable shapes"

- **Eagle eye:** top-down (straight down for tiles and roofs, slight 3/4 for characters and vehicles), soft drop shadows to the lower right.
- **First person and side view:** front/side/rear sprites of vehicles (`assets/fp/car_*`, `police_*`), props (`assets/fp/*`), facades (`assets/facade/*`), skyline backdrops (`assets/fp/skyline_*`), and HUD overlays (`dash.png`, `hand_phone.png`). Every view is 2D.
- **Palette anchors:** sea #1fb8c8, sky #2f7fe8→#9fd4ff, flamingo #ff4fa3, sunset #ff9a5a, palm #3f9a40, sand #eadb9c, stucco pastels (peach, lilac, mint, butter).
- **Characters:** a base model plus layered clothing, all from the same reference so any combination lines up; owned by the character-designer agent; check with char_check.py.
- **Names on signs and brands:** only from NAMES.md.
- **Reference (look only, never in the repo):** `~/.kestrel/reference/small_magic/`, for painterly softness, warm sun, hazy blue distance and lush vegetation.
