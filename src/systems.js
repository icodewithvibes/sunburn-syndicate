// Registry of gameplay systems. Literal import paths: esbuild resolves/checks every one, and they resolve
// relative to this module, so they work under any subpath (GitHub Pages /<repo>/src/sys/...).
// A system that fails to load or install is reported loudly (console.error + on-screen toast), never skipped silently.
const LIST = {
  interact: () => import('./sys/interact.js'),
  traffic: () => import('./sys/traffic.js'),
  police: () => import('./sys/police.js'),
  stash: () => import('./sys/stash.js'),
};
export async function installSystems(S) {
  const ok = [], failed = [];
  for (const [n, load] of Object.entries(LIST)) {
    try { const m = await load(); m.install(S); ok.push(n); }
    catch (e) { failed.push(n); console.error('[systems] FAILED to load/install "' + n + '":', e); S.ui && S.ui.toast('⚠️ System failed: ' + n + ' (see console)', 8000); }
  }
  window.__game.systems = { ok, failed };
  console.info('[systems] installed:', ok.join(', ') || 'none', failed.length ? '| FAILED: ' + failed.join(', ') : '');
  return { ok, failed };
}
