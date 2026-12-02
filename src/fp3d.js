// FIRST PERSON = cel-shaded stylized 3D (three.js, loaded lazily the first time you switch to it).
// Renders the SAME world data as the 2D map: ground = the very same baked chunk images (roads, markings, sand, water),
// buildings = extruded lot footprints wrapped in the Codex facade textures, props from propFor(), vehicles as low-poly toon cars,
// characters as camera-facing sprites. World units = 2D pixels; 2D (x, y) -> 3D (x, z); height -> y.
import { L, NL, TW, WORLD } from './util.js';
import { CH, drawChunk, setPropFor } from './render.js';
import { propFor, skyCols } from './views.js';
import { createAir, shadowed, createSky, createWater, kindTexture, createGrass, dabMaterial, buildDabs, buildingMaterial, buildBuildings, setAirFor } from './paintfx.js';
setPropFor(propFor);
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.158.0/build/three.min.js';
const TS = 160, R_CH = 2, FAR = 2700;
const FAC = { tower: 'office', office: 'office', hotel: 'hotel', shop: 'shop', house: 'house', warehouse: 'warehouse', hangar: 'warehouse', trailer: 'trailer', barn: 'barn', shack: 'barn' };
let loading = null;
export function loadThree() { if (window.THREE) return Promise.resolve(); if (loading) return loading; loading = new Promise((res, rej) => { const s = document.createElement('script'); s.src = THREE_URL; s.onload = res; s.onerror = () => rej(new Error('three.js failed to load')); document.head.appendChild(s); }); return loading; }
export class FP3D {
  constructor(S) {
    const T3 = window.THREE; this.S = S; this.w = S.world; this.T = T3;
    const cv = this.cv = document.createElement('canvas'); cv.id = 'fp3d'; cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;opacity:0;transition:opacity .35s ease;pointer-events:none;z-index:1'; document.body.insertBefore(cv, document.getElementById('viewov'));
    const r = this.r = new T3.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); r.setPixelRatio(Math.min(devicePixelRatio, 1.5)); r.setSize(innerWidth, innerHeight, false); r.outputColorSpace = T3.SRGBColorSpace;
    window.addEventListener('resize', () => { r.setSize(innerWidth, innerHeight, false); this.cam.aspect = innerWidth / innerHeight; this.cam.updateProjectionMatrix(); });
    const sc = this.scene = new T3.Scene(); this.cam = new T3.PerspectiveCamera(72, innerWidth / innerHeight, 2, FAR + 600); sc.fog = null; r.shadowMap.enabled = true; r.shadowMap.type = T3.PCFShadowMap; this.air = createAir(T3);
    // toon ramp (3 steps) shared by every material
    const ramp = new Uint8Array([150, 160, 195, 255, 192, 196, 214, 255, 228, 228, 232, 255, 255, 255, 255, 255]); this.grad = new T3.DataTexture(ramp, 4, 1, T3.RGBAFormat); // soft painterly 4-step ramp this.grad.minFilter = this.grad.magFilter = T3.NearestFilter; this.grad.needsUpdate = true;
    // one white sun of intensity PI used only for shadows (Small Magic's shadowed()); the painting is done by the shared air
    this.sun = new T3.DirectionalLight(0xffffff, Math.PI); this.sun.castShadow = true; const shc = this.sun.shadow.camera; shc.left = shc.bottom = -650; shc.right = shc.top = 650; shc.near = 10; shc.far = 4000; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0006; sc.add(this.sun, this.sun.target);
    this.toon = (o) => shadowed(this.air, { base: o });
    // facade textures (Codex), roofs via vertex colours
    this.facMat = {}; const ld = new T3.TextureLoader();
    for (const k of ['office', 'hotel', 'shop', 'house', 'warehouse', 'trailer', 'barn']) { const t = ld.load('assets/facade/' + k + '.png'); t.wrapS = t.wrapT = T3.RepeatWrapping; t.colorSpace = T3.SRGBColorSpace; t.anisotropy = 4; this.facMat[k] = this.toon({ map: t, vertexColors: true }); }
    this.roofMat = this.toon({ vertexColors: true }); this.outMat = new T3.MeshBasicMaterial({ color: 0x3a4466, side: T3.BackSide }); // soft ink-blue rim, not hard black
    // dense wind-swaying grass clumps (instanced, shader sway) + distant hazy skyline ring
    this.time = { value: 0 }; this.grassMat = this.toon({ vertexColors: true, side: T3.DoubleSide }); this.grassMat.onBeforeCompile = sh => { sh.uniforms.uT = this.time; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vec4 ip = instanceMatrix * vec4(0.,0.,0.,1.); float sw = sin(uT*1.7 + ip.x*0.013 + ip.z*0.011) * 0.35 + sin(uT*3.1 + ip.x*0.05) * 0.1; transformed.x += sw * position.y * 0.35; transformed.z += sw * position.y * 0.18;'); };
    this.G_grass = grassClump(T3);
    // painterly grass tile round the eye + brush-dab foliage (adapted from Small Magic v2.2.1, MIT)
    this.kind = kindTexture(T3, S.world); this.grass = createGrass(T3, this.air, this.kind, WORLD); sc.add(this.grass); this.dabMat = dabMaterial(T3, this.air); this.bldMat = buildingMaterial(T3, this.air); this.bob = 0; this.lx = 0; this.ly = 0; this.simT = 0;
    this.ring = []; for (let k = 0; k < 8; k++) { const t = ld.load('assets/fp/' + ['skyline_city', 'skyline_beach', 'skyline_swamp', 'skyline_city'][k % 4] + '.png'); t.colorSpace = T3.SRGBColorSpace; const m = new T3.Mesh(new T3.PlaneGeometry(1900, 480), new T3.MeshBasicMaterial({ map: t, transparent: true, fog: false, opacity: 0.55, depthWrite: false, color: 0xb8d4f0 })); m.userData.a = k / 8 * Math.PI * 2; m.renderOrder = -5; sc.add(m); this.ring.push(m); }
    // sky dome (painted gradient) + clouds + sun
    this.skyU = { top: { value: new T3.Color() }, bot: { value: new T3.Color() } };
    const sky = new T3.Mesh(new T3.SphereGeometry(FAR + 300, 24, 12), new T3.ShaderMaterial({ uniforms: this.skyU, side: T3.BackSide, depthWrite: false, fog: false, vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} ', fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying float h; void main(){ float t = smoothstep(-0.05, 0.55, h); gl_FragColor = vec4(mix(bot, top, t), 1.0);} ' }));
    this.sky = createSky(T3, this.air, FAR + 300); sc.add(this.sky);
    this.clouds = []; for (let i = 0; i < 0; i++) { const sm = new T3.SpriteMaterial({ map: ld.load('assets/fp/cloud' + (i % 2 + 1) + '.png'), fog: false, transparent: true, depthWrite: false, opacity: 0.95 }); const s = new T3.Sprite(sm); s.userData = { a: i / 9 * Math.PI * 2 + Math.random() * 0.4, h: 900 + Math.random() * 500, d: FAR - 100, w: 700 + Math.random() * 500 }; s.scale.set(s.userData.w, s.userData.w * 0.45, 1); sc.add(s); this.clouds.push(s); }
    // water plane under the ground (ground chunks carry the shore tint + foam)
    const wt = new T3.CanvasTexture(S.textures.get('waterpat').getSourceImage()); wt.wrapS = wt.wrapT = T3.RepeatWrapping; wt.repeat.set(24, 24); wt.colorSpace = T3.SRGBColorSpace; this.waterTex = wt;
    this.water = createWater(T3, this.air, FAR * 3); this.water.position.y = -3; sc.add(this.water);
    // prop meshes (shared geometries; instanced per chunk)
    this.G = { trunk: new T3.CylinderGeometry(4, 6, 1, 6), frond: palmCrown(T3), ball: new T3.IcosahedronGeometry(1, 1), cone: new T3.ConeGeometry(1, 1, 7), pole: new T3.CylinderGeometry(2.5, 3, 1, 6), lampHead: new T3.BoxGeometry(18, 8, 10) };
    this.M = { trunk: this.toon({ color: 0x9a6a3a }), leaf: this.toon({ color: 0x3fae4a }), leaf2: this.toon({ color: 0x2f8f3a }), moss: this.toon({ color: 0x4f7a3a }), cactus: this.toon({ color: 0x4f9a4a }), pole: this.toon({ color: 0x2f8f7a }), lamp: new T3.MeshBasicMaterial({ color: 0xffe7a0 }), umb: this.toon({ color: 0xff4f7a }) };
    this.chunks = new Map(); this.queue = []; this.carPool = []; this.billboards = []; this.ready = true;
  }
  // ---------- chunk build ----------
  buildChunk(ci, cj) {
    const T3 = this.T, w = this.w, grp = new T3.Group(), ox = ci * CH, oz = cj * CH;
    // ground = the baked 2D chunk image (same roads/markings/sand/water art as eagle eye)
    const c = document.createElement('canvas'); c.width = c.height = CH; drawChunk(c.getContext('2d'), w, ci, cj, true); const tex = new T3.CanvasTexture(c); tex.colorSpace = T3.SRGBColorSpace; tex.anisotropy = 8;
    const gm = new T3.Mesh(new T3.PlaneGeometry(CH, CH), this.toon({ map: tex, transparent: true, alphaTest: 0.02 })); gm.rotation.x = -Math.PI / 2; gm.position.set(ox + CH / 2, 0, oz + CH / 2); grp.add(gm);
    // buildings: one merged geometry per facade kind + roofs + outline hulls
    const sides = {}, roof = newArr(), out = newArr();
    for (let j = Math.floor(oz / L); j < Math.floor((oz + CH) / L); j++) for (let i = Math.floor(ox / L); i < Math.floor((ox + CH) / L); i++) { const blk = w.blocks[j * NL + i]; if (!blk) continue;
      for (const b of blk.lots) { const H = b.kind === 'house' ? 150 : b.kind === 'trailer' ? 90 : b.kind === 'shack' ? 110 : 90 + b.ht * 520, fk = FAC[b.kind] || 'office', col = new T3.Color(b.col);
        boxSides(sides[fk] = sides[fk] || newArr(), b.x, b.y, b.x + b.w, b.y + b.h, H, col); boxTop(roof, b.x, b.y, b.x + b.w, b.y + b.h, H, col.clone().multiplyScalar(0.92)); boxTop(out, b.x - 1.5, b.y - 1.5, b.x + b.w + 1.5, b.y + b.h + 1.5, H - 3, null); }
      if (blk.cont) for (const k of blk.cont) { const col = new T3.Color(k.col); boxSides(sides.warehouse = sides.warehouse || newArr(), k.x, k.y, k.x + k.w, k.y + k.h, 70, col); boxTop(roof, k.x, k.y, k.x + k.w, k.y + k.h, 70, col); } }
    gm.receiveShadow = true; const lots = [], conts = []; for (let j = Math.floor(oz / L); j < Math.floor((oz + CH) / L); j++) for (let i = Math.floor(ox / L); i < Math.floor((ox + CH) / L); i++) { const blk = w.blocks[j * NL + i]; if (!blk) continue;
      for (const b of blk.lots) lots.push({ x: b.x, y: b.y, w: b.w, h: b.h, col: b.col, seed: b.seed || 0, fk: FAC[b.kind] || 'office', H: b.kind === 'house' ? 150 : b.kind === 'trailer' ? 90 : b.kind === 'shack' ? 110 : 90 + b.ht * 520 }); if (blk.cont) conts.push(...blk.cont); }
    const bm = buildBuildings(T3, this.bldMat, lots, conts); if (bm) grp.add(bm);
    // props (instanced): palms, trees, cypress, cactus, umbrellas, lamps
    const P = { palm: [], tree: [], cypress: [], cactus: [], umbrella: [], lamp: [] };
    for (let ty = oz >> 6; ty < (oz + CH) >> 6; ty++) for (let tx = ox >> 6; tx < (ox + CH) >> 6; tx++) { if (tx >= TW || ty >= TW) continue; const p = propFor(w, tx, ty); if (p && P[p.kind]) P[p.kind].push(p); }
    for (let j = Math.ceil(oz / L); j * L < oz + CH; j++) for (let i = Math.ceil(ox / L); i * L < ox + CH; i++) if (w.deg(i, j) > 2) P.lamp.push({ x: i * L + 80, y: j * L + 80 });
    // grass clumps on grassy tiles (not on roads/sidewalks/buildings)
    const m4 = new T3.Matrix4(), q = new T3.Quaternion(), v1 = new T3.Vector3(), s1 = new T3.Vector3(), up = new T3.Vector3(0, 1, 0);
    const inst = (geo, mat, list, f) => { if (!list.length) return; const im = new T3.InstancedMesh(geo, mat, list.length); list.forEach((p, n) => { f(p, n); m4.compose(v1, q, s1); im.setMatrixAt(n, m4); }); im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; grp.add(im); };
    const rnd = p => ((p.x * 7.13 + p.y * 3.71) % 1 + 1) % 1;
    inst(this.G.trunk, this.M.trunk, P.palm, p => { const h = 150 + rnd(p) * 60; q.setFromAxisAngle(new T3.Vector3(1, 0, 0.4).normalize(), 0.07); v1.set(p.x, h / 2, p.y); s1.set(1, h, 1); });
    const dabs = buildDabs(T3, this.dabMat, P); if (dabs) grp.add(dabs);
    inst(this.G.trunk, this.M.trunk, P.tree.concat(P.cypress), p => { q.identity(); v1.set(p.x, 30, p.y); s1.set(1.4, 60, 1.4); });
    inst(this.G.pole, this.M.cactus, P.cactus, p => { q.identity(); v1.set(p.x, 36, p.y); s1.set(3.4, 72, 3.4); });
    inst(this.G.pole, this.M.pole, P.umbrella.concat(P.lamp.map(l => ({ ...l, lamp: 1 }))), p => { q.identity(); const h = p.lamp ? 150 : 70; v1.set(p.x, h / 2, p.y); s1.set(1, h, 1); });
    inst(this.G.cone, this.M.umb, P.umbrella, p => { q.identity(); v1.set(p.x, 74, p.y); s1.set(48, 16, 48); });
    inst(this.G.lampHead, this.M.lamp, P.lamp, p => { q.identity(); v1.set(p.x - 6, 150, p.y); s1.set(1, 1, 1); });
    this.scene.add(grp); return { grp, tex };
  }
  updateChunks(px, pz) {
    const ci0 = Math.floor(px / CH), cj0 = Math.floor(pz / CH), want = new Set(); let built = 0;
    const order = []; for (let dj = -R_CH; dj <= R_CH; dj++) for (let di = -R_CH; di <= R_CH; di++) { const ci = ci0 + di, cj = cj0 + dj; if (ci < 0 || cj < 0 || ci >= WORLD / CH || cj >= WORLD / CH) continue; want.add(cj * 100 + ci); order.push([ci, cj, di * di + dj * dj]); }
    order.sort((a, b) => a[2] - b[2]);
    for (const [ci, cj] of order) { const k = cj * 100 + ci; if (this.chunks.has(k)) continue; if (built++ >= (this.chunks.size < 4 ? 9 : 1)) break; this.chunks.set(k, this.buildChunk(ci, cj)); }
    for (const [k, ch] of this.chunks) if (!want.has(k)) { this.scene.remove(ch.grp); ch.grp.traverse(o => { if (o.geometry && !Object.values(this.G).includes(o.geometry)) o.geometry.dispose(); if (o.material && o.material.map === ch.tex) o.material.dispose(); }); ch.tex.dispose(); this.chunks.delete(k); }
  }
  // ---------- vehicles (low-poly toon cars) ----------
  car(i) { let c = this.carPool[i]; if (c) return c; const T3 = this.T, g = new T3.Group(); const body = new T3.Mesh(new T3.BoxGeometry(1, 1, 1), this.toon({ color: 0xffffff })), cab = new T3.Mesh(new T3.BoxGeometry(1, 1, 1), this.toon({ color: 0x2a3a5a })), hull = new T3.Mesh(new T3.BoxGeometry(1, 1, 1), this.outMat);
    const wheels = []; for (let k = 0; k < 4; k++) { const wm = new T3.Mesh(new T3.CylinderGeometry(9, 9, 7, 10), this.toon({ color: 0x1a1a1f })); wm.rotation.x = Math.PI / 2; g.add(wm); wheels.push(wm); } const bar = new T3.Mesh(new T3.BoxGeometry(1, 1, 1), new T3.MeshBasicMaterial({ color: 0xff3040 }));
    g.add(body, cab, hull, bar); c = { g, body, cab, hull, wheels, bar }; this.scene.add(g); this.carPool[i] = c; return c; }
  // ---------- frame ----------
  render(dt, camX, camY, camA, eye, me) {
    const T3 = this.T, S = this.S, h = S.clock / 60, dk = S.darkness();
    this.updateChunks(camX, camY);
    // head bob on foot (walk phase from distance moved), painterly grass/dab uniforms on a sim clock
    const mv = Math.hypot(camX - this.lx, camY - this.ly); this.lx = camX; this.ly = camY; this.simT += dt;
    if (!me.veh && mv < 40) { this.bob += mv * 0.09; } const bobA = me.veh ? 0 : Math.min(1, mv / Math.max(dt, 1e-3) / 200);
    eye += Math.sin(this.bob) * 2.2 * bobA; const sway = Math.cos(this.bob * 0.5) * 1.2 * bobA;
    const au = this.air.uniforms; au.uNow.value = this.simT; au.uPush.value.set(camX, camY, 34, 1.4);
    const cam = this.cam, look = me.veh && me.veh.P.air ? -0.25 - me.veh.alt * 0.4 : -0.06; cam.position.set(camX - Math.sin(camA) * sway, eye, camY + Math.cos(camA) * sway); cam.lookAt(camX + Math.cos(camA) * 100, eye + look * 100, camY + Math.sin(camA) * 100);
    // sky, fog, light by time of day
    const sk = skyCols(h, S.rain); this.skyU.top.value.setRGB(sk[0][0] / 255, sk[0][1] / 255, sk[0][2] / 255, T3.SRGBColorSpace); this.skyU.bot.value.setRGB(sk[1][0] / 255, sk[1][1] / 255, sk[1][2] / 255, T3.SRGBColorSpace); this.sky.position.copy(cam.position);
    setAirFor(T3, this.air, h, dk, S.rain || 0, sk); this.time.value = S.time.now / 1000; // hazy blue atmosphere
    for (const m of this.ring) { const a = m.userData.a; m.position.set(camX + Math.cos(a) * (FAR - 150), 170, camY + Math.sin(a) * (FAR - 150)); m.lookAt(camX, 170, camY); }
    const sa = (h - 6) / 12 * Math.PI, sd = au.uSun.value.set(-Math.cos(sa) * 0.8, Math.max(0.18, Math.sin(sa)), -0.35).normalize();
    const sx = Math.round(camX / 16) * 16, sz = Math.round(camY / 16) * 16; this.sun.target.position.set(sx, 0, sz); this.sun.position.set(sx + sd.x * 1500, sd.y * 1500, sz + sd.z * 1500);
    // neon lamps: the 4 nearest junction lamps
    if (au.uLampOn.value) { let k = 0; const i0 = Math.round(camX / L), j0 = Math.round(camY / L); for (let dj = -1; dj <= 1 && k < 4; dj++) for (let di = -1; di <= 1 && k < 4; di++) { const i = i0 + di, j = j0 + dj; if (Math.abs(di) + Math.abs(dj) > 1 || !this.w.deg(i, j)) continue; au.uLamp.value[k++].set(i * L + 74, 150, j * L + 80, 260); } }
    for (const cl of this.clouds) { const u = cl.userData; u.a += dt * 0.004; cl.position.set(camX + Math.cos(u.a) * u.d, u.h, camY + Math.sin(u.a) * u.d); cl.material.opacity = 0.95 * (1 - dk * 0.7); }
    this.water.position.set(camX, -3, camY); this.waterTex.offset.set(camX / (FAR * 3) * 24 + S.time.now / 40000, camY / (FAR * 3) * 24 + S.time.now / 25000);
    // vehicles near the camera
    let n = 0; for (const v of S.vehicles) { if (v === me.veh || v.sunk || (v.x - camX) ** 2 + (v.y - camY) ** 2 > 2200 ** 2) continue; const c = this.car(n++), P = v.P, len = P.len, wid = P.wid, air = P.air === 'plane', bh = P.bike ? 30 : P.water ? 18 : air ? 20 : 26, base = (v.alt || 0) * 1400 + (P.water ? -4 : 9);
      c.g.visible = true; c.g.position.set(v.x, base, v.y); c.g.rotation.y = -v.a; const col = v.type === 'police' ? 0xf2f4f8 : v.type === 'taxi' ? 0x4fcf6a : v.type === 'tow' ? 0xff8a2a : (v.color ?? 0xffffff);
      c.body.material.color.setHex(col); c.body.scale.set(len, bh, air ? wid * 0.16 : wid); c.body.position.set(0, bh / 2 + 4, 0); c.hull.scale.set(len + 4, bh + 4, (air ? wid * 0.16 : wid) + 4); c.hull.position.copy(c.body.position);
      c.cab.visible = !P.bike && v.type !== 'jetski'; c.cab.scale.set(air ? len * 0.12 : len * 0.48, 18, air ? wid : wid * 0.84); c.cab.position.set(air ? len * 0.1 : -len * 0.05, bh + 13, 0); if (air) c.cab.material = c.body.material;
      c.wheels.forEach((wm, k) => { wm.visible = !P.water && !air; wm.position.set((k & 1 ? 1 : -1) * len * 0.32, 9, (k & 2 ? 1 : -1) * wid * 0.48); });
      c.bar.visible = v.type === 'police'; if (c.bar.visible) { c.bar.scale.set(8, 5, wid * 0.7); c.bar.position.set(-len * 0.05, bh + 25, 0); c.bar.material.color.setHex(((S.time.now / 160) | 0) % 2 ? 0xff3040 : 0x3060ff); } }
    for (let i = n; i < this.carPool.length; i++) this.carPool[i].g.visible = false;
    // characters as camera-facing sprites (remote players)
    let b = 0; if (S.net) for (const rp of S.net.remotes.values()) { if (rp.car || rp.dead) continue; const sp = this.billboard(b++, rp); sp.position.set(rp.x, 34, rp.y); sp.visible = true; }
    for (let i = b; i < this.billboards.length; i++) this.billboards[i].visible = false;
    this.r.render(this.scene, cam);
  }
  billboard(i, rp) { let s = this.billboards[i]; const T3 = this.T; if (!s) { const c = document.createElement('canvas'); c.width = 64; c.height = 128; s = new T3.Sprite(new T3.SpriteMaterial({ map: new T3.CanvasTexture(c) })); s.scale.set(34, 68, 1); s.userData.c = c; this.scene.add(s); this.billboards[i] = s; }
    if (s.userData.key !== rp.id) { s.userData.key = rp.id; const g = s.userData.c.getContext('2d'); g.clearRect(0, 0, 64, 128); window.__drawPerson && window.__drawPerson(g, 32, 124, 120, rp.look, 0, 0, 1); s.material.map.needsUpdate = true; } return s; }
}
// ---------- geometry helpers ----------
function newArr() { return { p: [], n: [], u: [], c: [] }; }
function quad(A, a, b, c2, d, nx, ny, nz, uv, col) { for (const v of [a, b, c2, a, c2, d]) A.p.push(v[0], v[1], v[2]); for (let k = 0; k < 6; k++) { A.n.push(nx, ny, nz); if (col) A.c.push(col.r, col.g, col.b); else A.c.push(1, 1, 1); } const U = [uv[0], uv[1], uv[2], uv[0], uv[2], uv[3]]; for (const t of U) A.u.push(t[0], t[1]); }
function boxSides(A, x0, z0, x1, z1, H, col) { const c = col ? col.clone().lerp({ r: 1, g: 1, b: 1, isColor: true }, 0.75) : null, w = (x1 - x0) / TS, d = (z1 - z0) / TS, hh = H / TS;
  quad(A, [x0, 0, z1], [x1, 0, z1], [x1, H, z1], [x0, H, z1], 0, 0, 1, [[0, 0], [w, 0], [w, hh], [0, hh]], c); // south
  quad(A, [x1, 0, z0], [x0, 0, z0], [x0, H, z0], [x1, H, z0], 0, 0, -1, [[0, 0], [w, 0], [w, hh], [0, hh]], c); // north
  quad(A, [x1, 0, z1], [x1, 0, z0], [x1, H, z0], [x1, H, z1], 1, 0, 0, [[0, 0], [d, 0], [d, hh], [0, hh]], c); // east
  quad(A, [x0, 0, z0], [x0, 0, z1], [x0, H, z1], [x0, H, z0], -1, 0, 0, [[0, 0], [d, 0], [d, hh], [0, hh]], c); }
function boxTop(A, x0, z0, x1, z1, H, col) { quad(A, [x0, H, z1], [x1, H, z1], [x1, H, z0], [x0, H, z0], 0, 1, 0, [[0, 0], [1, 0], [1, 1], [0, 1]], col); }
function toGeo(T3, A) { const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(A.p, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(A.n, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(A.u, 2)); g.setAttribute('color', new T3.Float32BufferAttribute(A.c, 3)); return g; }
function grassClump(T3) { // 7 curved blades + 2 flower specks, vertex-coloured dark root -> bright tip
  const p = [], c = []; const push = (x, y, z, r, g, b) => { p.push(x, y, z); c.push(r, g, b); };
  for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2, d = 5 + (k % 3) * 3, h = 16 + (k % 4) * 5, bx = Math.cos(a) * d, bz = Math.sin(a) * d, nx = -Math.sin(a) * 2.2, nz = Math.cos(a) * 2.2, tx = bx * 1.6, tz = bz * 1.6;
    push(bx - nx, 0, bz - nz, 0.18, 0.42, 0.12); push(bx + nx, 0, bz + nz, 0.18, 0.42, 0.12); push(tx, h, tz, 0.55, 0.85, 0.25); }
  for (const [x, z, col] of [[3, -4, [1, 0.55, 0.75]], [-5, 2, [1, 0.95, 0.5]]]) { push(x - 1.6, 9, z, ...col); push(x + 1.6, 9, z, ...col); push(x, 12.5, z, ...col); }
  const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g; }
function palmCrown(T3) { const parts = []; for (let k = 0; k < 7; k++) { const g = new T3.ConeGeometry(9, 70, 4); g.scale(1, 1, 0.25); g.translate(0, 35, 0); g.rotateZ(-1.15 - (k % 2) * 0.2); g.rotateY(k / 7 * Math.PI * 2); parts.push(g); } const p = [], n = []; for (const g of parts) { const gg = g.toNonIndexed(); p.push(...gg.attributes.position.array); n.push(...gg.attributes.normal.array); } const geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); geo.setAttribute('normal', new T3.Float32BufferAttribute(n, 3)); return geo; }
