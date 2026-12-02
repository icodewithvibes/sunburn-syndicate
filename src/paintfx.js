// Painterly grass + brush-dab foliage for the first-person view.
// Adapted from Small Magic v2.2.1 by Patch (MIT) - src/grass.js (a tile of blades laid again and again round the eye,
// leaning in the wind and away from whoever walks through it) and src/paint.js (leaves as brush "dabs" facing the eye,
// lit by the CROWN's normal so a tree shades as the round thing it is). See vendor/small-magic-v2.2.1/LICENSE.
// Retuned for a sunny Florida coast: lawns, parks, swamp grass, dune grass on sand; palms painted as dab fronds.
import { TW } from './util.js';

const NOISE = /* glsl */ `
float pHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float pNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(pHash(i), pHash(i + vec2(1.0, 0.0)), f.x), mix(pHash(i + vec2(0.0, 1.0)), pHash(i + 1.0), f.x), f.y); }`;

// ground "kind" map: R = grass, G = sand/dry, B = flowers. 32 world units per texel.
export function kindTexture(T3, w) {
  const N = TW * 2, d = new Uint8Array(N * N * 4), L = 512;
  for (let cy = 0; cy < N; cy++) for (let cx = 0; cx < N; cx++) {
    const x = cx * 32 + 16, y = cy * 32 + 16, t = w.ter[(y >> 6) * TW + (x >> 6)];
    const grass = t === 3 || t === 10 || t === 4 || t === 7, sand = t === 2 || t === 6; if (!grass && !sand) continue;
    const fx = x - Math.round(x / L) * L, fy = y - Math.round(y / L) * L; if ((Math.abs(fx) < 100 || Math.abs(fy) < 100) && (w.roadAt(x + 24, y) || w.roadAt(x - 24, y) || w.roadAt(x, y + 24) || w.roadAt(x, y - 24))) continue;
    if (w.roadAt(x, y) || w.buildingAt(x, y)) continue;
    const o = (cy * N + cx) * 4; d[o] = grass ? 255 : 0; d[o + 1] = sand ? 255 : 0; d[o + 2] = t === 10 ? 255 : t === 3 ? 120 : t === 7 ? 70 : t === 4 ? 40 : 0; d[o + 3] = 255;
  }
  const tex = new T3.DataTexture(d, N, N, T3.RGBAFormat); tex.magFilter = T3.LinearFilter; tex.minFilter = T3.LinearFilter; tex.flipY = false; tex.needsUpdate = true; return tex;
}

export function createGrass(T3, kind, world, { count = 60000, tile = 480, fade = [170, 230, 50], size = [0.85, 10, 0.006], seed = 7 } = {}) {
  const segs = 4, pos = [], index = [];
  for (let j = 0; j < segs; j++) pos.push(-1, j / segs, 0, 1, j / segs, 0); pos.push(0, 1, 0);
  for (let j = 0; j < segs - 1; j++) { const a = j * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } { const a = (segs - 1) * 2; index.push(a, a + 1, a + 2); }
  const g = new T3.InstancedBufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setIndex(index);
  let s = seed; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, a = new Float32Array(count * 4); for (let i = 0; i < a.length; i++) a[i] = R();
  g.setAttribute('seed', new T3.InstancedBufferAttribute(a, 4)); g.instanceCount = count;
  const C = c => new T3.Color(c);
  const U = T3.UniformsUtils.merge([T3.UniformsLib.fog, {
    uTile: { value: tile }, uFade: { value: new T3.Vector3(...fade) }, uSize: { value: new T3.Vector3(...size) }, uWorld: { value: world }, tKind: { value: kind }, uNow: { value: 0 },
    uWind: { value: new T3.Vector3(0.8, 0.6, 1) }, uPush: { value: new T3.Vector3(0, 0, 34) }, uSun: { value: new T3.Vector3(-0.5, 0.7, -0.35).normalize() },
    uSunCol: { value: C(0xfff0d0) }, uAmb: { value: C(0x7f93b8) }, uRoot: { value: C(0x2f6a2c) }, uTip: { value: C(0xa8d85c) }, uSRoot: { value: C(0xa88f55) }, uSTip: { value: C(0xeadb9c) },
    uP0: { value: C(0xff6f9a) }, uP1: { value: C(0xffe14a) }, uP2: { value: C(0xfff6e4) }, uP3: { value: C(0xb98cff) } }]);
  U.tKind.value = kind;
  const m = new T3.ShaderMaterial({ uniforms: U, fog: true, side: T3.DoubleSide,
    vertexShader: /* glsl */ `attribute vec4 seed; uniform float uTile, uWorld, uNow; uniform vec3 uFade, uSize, uWind, uPush, uSun; uniform sampler2D tKind;
uniform vec3 uRoot, uTip, uSRoot, uSTip, uP0, uP1, uP2, uP3;
varying float vT, vGust, vBack, vFl; varying vec3 vRoot, vTip, vPetal;
#include <fog_pars_vertex>
${NOISE}
void main(){
  vec2 cell = seed.xy * uTile;
  vec2 gW = cell + floor((cameraPosition.xz - cell) / uTile + 0.5) * uTile;
  float dist = distance(gW, cameraPosition.xz);
  vec4 k = texture2D(tKind, gW / uWorld);
  float keep = 1.0 - smoothstep(uFade.x, uFade.y, dist + (seed.z - 0.5) * uFade.z);
  float isSand = step(k.r, 0.02), pick = fract(seed.z * 7.13 + seed.w * 3.7);
  float there = step(pick, max(k.r, k.g * 0.2)) * keep;
  float fl = step(0.988, seed.z) * k.b * (1.0 - isSand); fl = step(0.25, fl);
  float H = uSize.y * (0.5 + 0.8 * seed.w * seed.w + 0.25 * seed.z) * (0.75 + 0.6 * pNoise(gW * 0.004 + 9.0)) * there * (1.0 + 0.5 * isSand + 0.25 * fl);
  float Wd = uSize.x * (0.7 + 0.6 * seed.z) * (1.0 + dist * uSize.z) * step(0.001, H);
  float ang = seed.z * 18.85; vec2 face = vec2(cos(ang), sin(ang)), own = vec2(-face.y, face.x);
  float gust = pNoise(gW * 0.0025 - uWind.xy * uNow * 0.35); gust *= gust;
  float flutter = sin(uNow * (2.3 + seed.w * 1.7) + seed.z * 40.0 + gW.x * 0.03);
  vec2 lean = face * (0.16 + 0.26 * seed.w) + uWind.xy * uWind.z * (0.22 + 0.95 * gust) + own * flutter * 0.06 * uWind.z;
  vec2 dv = gW - uPush.xy; float dl = length(dv); lean += (dv / max(dl, 0.05)) * (1.0 - smoothstep(0.0, uPush.z, dl)) * 1.4;
  float LL = length(lean); if (LL > 1.5) { lean *= 1.5 / LL; LL = 1.5; }
  float t = position.y;
  vec2 toEye = normalize(cameraPosition.xz - gW + 1e-4), sq = vec2(-toEye.y, toEye.x);
  vec2 across = normalize(mix(own * sign(dot(own, sq) + 1e-4), sq, 0.6));
  float prof = fl > 0.5 ? (t > 0.6 ? 1.15 : 0.25) : pow(1.0 - t, 0.7);
  vec3 p = vec3(gW.x, 0.4, gW.y);
  p.xz += lean * t * t * H + across * position.x * Wd * prof;
  p.y += H * t * (1.0 - 0.3 * LL * LL * t);
  vRoot = mix(uRoot, uSRoot, isSand); vTip = mix(uTip, uSTip, isSand) * (0.8 + 0.4 * seed.w);
  vTip = mix(vTip, vTip * vec3(1.18, 1.06, 0.62), pNoise(gW * 0.003) * 0.7);
  float pi = floor(fract(seed.w * 37.0) * 4.0); vPetal = pi < 0.5 ? uP0 : pi < 1.5 ? uP1 : pi < 2.5 ? uP2 : uP3; vFl = fl;
  vT = t; vGust = gust; vBack = pow(max(dot(normalize(p - cameraPosition), uSun), 0.0), 2.0);
  vec4 mvPosition = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
    fragmentShader: /* glsl */ `uniform vec3 uSunCol, uAmb; varying float vT, vGust, vBack, vFl; varying vec3 vRoot, vTip, vPetal;
#include <fog_pars_fragment>
void main(){
  vec3 alb = mix(vRoot, vTip, smoothstep(0.0, 0.85, vT)); if (vFl > 0.5 && vT > 0.55) alb = vPetal;
  vec3 c = alb * (uAmb + uSunCol * (0.45 + 0.55 * vT) * 0.85);
  c += alb * uSunCol * vec3(0.85, 1.0, 0.3) * vBack * vT * 0.35 + uSunCol * 0.07 * vGust * vT * vT;
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
  #include <fog_fragment>
}` });
  const mesh = new T3.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 1; return mesh;
}

// ---- brush-dab foliage ----
export function dabMaterial(T3) {
  const U = T3.UniformsUtils.merge([T3.UniformsLib.fog, { uNow: { value: 0 }, uWind: { value: new T3.Vector3(0.8, 0.6, 1) }, uSun: { value: new T3.Vector3(-0.5, 0.7, -0.35).normalize() }, uLit: { value: new T3.Color(0xfff0d0) }, uShade: { value: new T3.Color(0x5a6a9a) } }]);
  return new T3.ShaderMaterial({ uniforms: U, fog: true, side: T3.DoubleSide,
    vertexShader: /* glsl */ `attribute vec3 offset; attribute vec3 nrm; attribute vec4 col; attribute vec3 sz; uniform float uNow; uniform vec3 uWind, uSun;
varying vec2 vC; varying vec3 vCol; varying float vSeed, vL;
#include <fog_pars_vertex>
void main(){
  vec3 p = offset; float g = sin(uNow * 1.3 + offset.x * 0.01 + offset.z * 0.013);
  p.xz += uWind.xy * uWind.z * sz.z * (0.6 + 2.2 * g * g);
  p.y += sz.z * 0.5 * sin(uNow * 2.1 + col.a * 40.0) * uWind.z;
  vec4 mvPosition = viewMatrix * vec4(p, 1.0);
  float a = col.a * 6.2832 + sz.z * 0.04 * sin(uNow * 1.7 + col.a * 30.0);
  vec2 o = position.xy * sz.xy; mvPosition.xy += vec2(cos(a) * o.x - sin(a) * o.y, sin(a) * o.x + cos(a) * o.y);
  gl_Position = projectionMatrix * mvPosition;
  vL = dot(normalize(nrm), uSun); vC = position.xy; vCol = col.rgb; vSeed = col.a;
  #include <fog_vertex>
}`,
    fragmentShader: /* glsl */ `uniform vec3 uLit, uShade; varying vec2 vC; varying vec3 vCol; varying float vSeed, vL;
#include <fog_pars_fragment>
void main(){
  float dR = 2.0, dTone = 0.0;
  for (int i = 0; i < 7; i++) { float fi = float(i); if (fi > 3.5 + vSeed * 3.5) break;
    vec3 h = fract(sin(vec3(fi * 12.9898 + vSeed * 91.7, fi * 78.233 + vSeed * 47.3, fi * 37.719 + vSeed * 13.1)) * 43758.5453);
    vec2 q = vC - (h.xy - 0.5) * 1.05; float a = (h.z - 0.5) * 1.9, ca = cos(a), sa = sin(a); q = vec2(ca * q.x - sa * q.y, sa * q.x + ca * q.y);
    float s = 0.3 + 0.16 * h.x, y = q.y / s;
    float r = abs(y) < 1.0 ? abs(q.x + 0.1 * s * sin(y * 2.5 + h.y * 9.0)) / (s * 0.5 * pow(1.0 - y * y, 0.7) + 0.004) : 2.0;
    if (r < dR) { dR = r; dTone = h.z * 2.0 - 1.0; } }
  if (dR > 1.0) discard;
  float lit = smoothstep(-0.25, 0.0, vL) * 0.45 + smoothstep(0.3, 0.55, vL) * 0.55;
  vec3 c = vCol * mix(uShade, uLit, lit) * (1.0 + 0.16 * dTone);
  c *= mix(1.0, 0.7, smoothstep(0.72, 1.0, dR));
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
  #include <fog_fragment>
}` });
}

// build the dab crowns for one chunk's trees/palms/cypress into one instanced mesh
export function buildDabs(T3, mat, P) {
  const off = [], nrm = [], col = [], sz = []; let rs = 1;
  const R = () => (rs = (rs * 16807) % 2147483647) / 2147483647, c3 = new T3.Color();
  const put = (x, y, z, nx, ny, nz, hex, warm, w, h, sway) => { off.push(x, y, z); const l = Math.hypot(nx, ny, nz) || 1; nrm.push(nx / l, ny / l, nz / l); c3.set(hex); c3.offsetHSL((R() - 0.5) * 0.03, 0, (R() - 0.5) * 0.08 + warm); col.push(c3.r, c3.g, c3.b, R()); sz.push(w, h, sway); };
  const rnd = p => ((p.x * 7.13 + p.y * 3.71) % 1 + 1) % 1;
  for (const p of P.tree) { rs = (p.x * 31 + p.y * 17) % 2147483646 + 1; const s = 44 + rnd(p) * 20, cy = 70 + s * 0.5, lobes = 4 + (R() * 2 | 0), pal = [0x4f9e3a, 0x5fae42, 0x3f8c3a][R() * 3 | 0];
    for (let L = 0; L < lobes; L++) { const la = R() * 6.28, lr = s * 0.45, lx = p.x + Math.cos(la) * lr * (L ? 1 : 0), lz = p.y + Math.sin(la) * lr * (L ? 1 : 0), ly = cy + (L ? (R() - 0.3) * s * 0.4 : s * 0.15), r = s * (L ? 0.55 : 0.75);
      for (let k = 0; k < 46; k++) { const u = R() * 2 - 1, th = R() * 6.28, q = Math.sqrt(1 - u * u), rr = r * (0.8 + 0.2 * R()); const x = lx + Math.cos(th) * q * rr, y = ly + u * rr * 0.85, z = lz + Math.sin(th) * q * rr; put(x, y, z, x - p.x, (y - cy) * 1.2, z - p.y, pal, (y - cy) / s * 0.12, 9 + R() * 5, 9 + R() * 5, 1.6); } } }
  for (const p of P.cypress) { rs = (p.x * 13 + p.y * 29) % 2147483646 + 1; const s = 50 + rnd(p) * 20, base = 60, top = base + s * 1.6;
    for (let k = 0; k < 150; k++) { const t = R(), y = base + t * (top - base), rr = s * 0.5 * (1 - t * 0.85) * (0.75 + 0.25 * R()), th = R() * 6.28; put(p.x + Math.cos(th) * rr, y, p.y + Math.sin(th) * rr, Math.cos(th), 0.5 + t, Math.sin(th), 0x4a7a3c, t * 0.08, 8 + R() * 4, 8 + R() * 4, 1.2); } }
  for (const p of P.palm) { rs = (p.x * 7 + p.y * 23) % 2147483646 + 1; const h = 150 + rnd(p) * 60, tx = p.x + 5, tz = p.y + 2, fr = 7 + (R() * 2 | 0), a0 = R() * 6.28;
    for (let f = 0; f < fr; f++) { const a = a0 + f / fr * 6.28 + (R() - 0.5) * 0.4, dx = Math.cos(a), dz = Math.sin(a), len = 62 + R() * 22, lift = 14 + R() * 10;
      for (let k = 0; k < 15; k++) { const s = (k + 0.5) / 15, x = tx + dx * len * s, z = tz + dz * len * s, y = h + lift * s * 2 - (lift * 2 + 26) * s * s; const side = (R() - 0.5) * 10 * (1 - s * 0.5);
        put(x - dz * side, y, z + dx * side, dx * 0.7, 1 - s * 0.6, dz * 0.7, s < 0.3 ? 0x3f9a40 : 0x58b048, (1 - s) * 0.04, 7 + R() * 3 - s * 2, 9 + R() * 4 - s * 3, 1.2 + s * 2.2); } }
    for (let k = 0; k < 5; k++) put(tx + (R() - 0.5) * 8, h - 4 - R() * 6, tz + (R() - 0.5) * 8, 0, 0.2, 0, 0x7a5a2a, 0, 5, 5, 0.2); }
  if (!off.length) return null;
  const g = new T3.InstancedBufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('offset', new T3.InstancedBufferAttribute(new Float32Array(off), 3)); g.setAttribute('nrm', new T3.InstancedBufferAttribute(new Float32Array(nrm), 3));
  g.setAttribute('col', new T3.InstancedBufferAttribute(new Float32Array(col), 4)); g.setAttribute('sz', new T3.InstancedBufferAttribute(new Float32Array(sz), 3)); g.instanceCount = off.length / 3;
  const m = new T3.Mesh(g, mat); m.frustumCulled = false; return m;
}
