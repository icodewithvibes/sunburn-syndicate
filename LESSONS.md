# Lessons learned

- **Never overwrite Phaser's `scene.sys`**: storing our hook list there broke `queueDepthSort`. Ours is `S.hooks`.
- **Dynamic imports**: glob patterns (`import('./sys/*.js')`) don't work in the browser or esbuild. Use a literal list (src/systems.js) and fail loudly (console.error + toast + `__game.systems.failed`). Relative paths work on the GitHub Pages subpath.
- **Stale module cache** mixes old and new modules during testing. Force-refresh the changed files before reload. `net::ERR_ABORTED` in the console is just requests cancelled by a reload, not a bug.
- **PowerShell `R` is an alias for Invoke-History**: a helper function named R silently did nothing. Use the Edit tool for code edits, and give helpers Verb-Noun names.
- **A `//` comment inside a one-line statement swallows the rest of the line** (police.js heli bug). Use `/* */` in dense one-liners, and run `node --check file.js` after edits.
- **High-refresh screens**: a variable dt with one step stutters at 240 Hz. Use a semi-fixed timestep (sub-steps ≤ 1/60 s).
- **Police escape needs fog of war**: if cops and the chopper always know your exact position, you can never escape. They now only know your last-seen spot when you're out of sight, and the chopper is capped at 560 px/s.
- **Spawns**: the starter car once landed on a roof and stash spots inside walls. Snap spawns to the curb (`curbSpot`) and test with `buildingAt`.
- **HUD under view canvases**: the first-person/side canvases are fixed overlays, so the HUD needs a higher z-index. The creator and pause menu are z 20+.
- **Direction changes**: the user's rule is that the game stays 2D in every view. Keep experimental renderers behind a flag (`?fp3d`) rather than deleting work.
