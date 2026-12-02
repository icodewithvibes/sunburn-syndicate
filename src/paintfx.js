// The painter's light, sky, water, grass, brush-dab foliage and piece-built buildings for the first-person view.
// Adapted from Small Magic v2.2.1 by Patch (MIT): src/air.js (one shared light: warm sun + blue sky fill, aerial
// perspective, one wind and one clock; lit()/air(); shadowed() = a Lambert material used only for shadows, the
// painting is ours), src/grass.js (a tile of blades laid round the eye), src/paint.js (leaves as brush dabs lit by the
// crown's normal; solids as flat colour planes with dark joint lines, lighter on the sun side), src/meadow/world.js (sky
// sphere). See vendor/small-magic-v2.2.1/LICENSE. Retuned for a Florida coast: hotter sun, turquoise water,
// pink-orange sunsets, neon night lamps.
import { TW } from './util.js';

const lin = (T3, hex, k = 1) => new T3.Color(hex).multiplyScalar(k);

export function createAir(T3) {
  const V3 = (x, y, z) => new T3.Vector3(x, y, z), uniforms = {
    uNow: { value: 0 }, uSun: { value: V3(-0.5, 0.7, -0.35).normalize() }, uSunCol: { value: lin(T3, '#fff0d2', 1.3) }, uSkyCol: { value: lin(T3, '#7c92ff', 0.72) },
    uHaze: { value: lin(T3, '#8fbdf6') }, uHazeSun: { value: lin(T3, '#ffe7c8') }, uAirK: { value: 0.0011 }, uSkyLow: { value: lin(T3, '#9fd4ff') }, uSkyHigh: { value: lin(T3, '#2f7fe8') },
    uWind: { value: new T3.Vector4(0.86, 0.5, 0.8, 0) }, uPush: { value: new T3.Vector4(0, 0, 34, 1.4) }, uLampOn: { value: 0 },
    uLamp: { value: [0, 1, 2, 3].map(() => new T3.Vector4(0, -999, 0, 1)) }, uLampCol: { value: ['#ff4fb0', '#3ff0ff', '#ffb040', '#b06bff'].map(c => V3(...new T3.Color(c).toArray()).multiplyScalar(1.6)) },
  };
  return { uniforms, share(s) { for (const k in uniforms) s.uniforms[k] = uniforms[k]; } };
}

const AIR = /* glsl */ `
uniform float uNow; uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uSkyCol; uniform vec3 uHaze; uniform vec3 uHazeSun; uniform float uAirK;
uniform vec3 uSkyLow; uniform vec3 uSkyHigh; uniform vec4 uWind; uniform vec4 uPush; uniform float uLampOn; uniform vec4 uLamp[4]; uniform vec3 uLampCol[4];
varying vec3 vWorld; varying vec3 vWN;
float aHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float aNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(aHash(i), aHash(i + vec2(1, 0)), f.x), mix(aHash(i + vec2(0, 1)), aHash(i + vec2(1, 1)), f.x), f.y); }
// the air between the eye and a place: farther = paler and bluer
vec3 air(vec3 col, vec3 world) { vec3 v = world - cameraPosition; float d = length(v); float f = (1.0 - exp(-d * uAirK)) * 0.97;
  vec3 haze = mix(uHaze, uHazeSun, pow(max(dot(v / max(d, 1e-3), uSun), 0.0), 3.0) * 0.6); return mix(col, haze, f); }
// neon lamps nearby (4 slots)
vec3 lamps(vec3 world) { vec3 s = vec3(0.0); if (uLampOn < 0.5) return s;
  for (int i = 0; i < 4; i++) { float d = distance(world, uLamp[i].xyz) / max(uLamp[i].w, 0.001); s += uLampCol[i] * (1.0 - smoothstep(0.6, 1.0, d)) / (1.0 + 7.0 * d * d); } return s; }
// a thing's colour under so much sun (0..1) and so much open sky (0..1): shade goes cool, never grey
vec3 lit(vec3 albedo, float sun, float sky) { return albedo * (uSunCol * sun + uSkyCol * (0.42 + 0.58 * sky)); }
`;
const WORLDV = `
#ifdef USE_INSTANCING
  mat4 pmw = modelMatrix * instanceMatrix;
#else
  mat4 pmw = modelMatrix;
#endif
  vWorld = (pmw * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(pmw) * objectNormal);`;
// generic painted solid: flat planes, lighter on the sun side
const SOLID = /* glsl */ `
  vec3 alb = diffuseColor.rgb; float sh = clamp(outgoingLight.g / max(diffuseColor.g, 0.004), 0.0, 1.0);
  vec3 N = normalize(vWN); float sun = sh * (0.3 + 0.7 * smoothstep(0.0, 0.2, dot(N, uSun)));
  vec3 c = lit(alb, sun, 0.55 + 0.45 * N.y) + alb * lamps(vWorld);
  gl_FragColor = vec4(air(c, vWorld), diffuseColor.a);`;

/** A Lambert material used only for what three.js does (shadows): outgoingLight / albedo = how much sun reaches. The painting is ours.
 *  The scene's sun must be white with intensity PI and there must be no other lights. */
export function shadowed(air, { base = {}, vertexPars = '', vertex = 'vec3 transformed = vec3(position);', project = null, fragmentPars = '', fragment = SOLID, key } = {}) {
  const T3 = window.THREE, m = new T3.MeshLambertMaterial(base);
  m.onBeforeCompile = (s) => {
    air.share(s);
    let vs = s.vertexShader.replace('#include <begin_vertex>', vertex).replace('#include <fog_vertex>', '#include <fog_vertex>\n' + WORLDV);
    if (project) vs = vs.replace('#include <project_vertex>', project);
    s.vertexShader = AIR + vertexPars + '\n' + vs;
    s.fragmentShader = AIR + fragmentPars + '\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = directionalLights[0].direction;').replace('#include <opaque_fragment>', fragment);
  };
  m.customProgramCacheKey = () => (key || 'solid') + (base.map ? 'm' : '') + (base.vertexColors ? 'v' : '') + (base.alphaTest ? 'a' : '');
  return m;
}

// ---- sky: big sphere, gradient + painted clouds + sun ----
export function createSky(T3, air, R) {
  const m = new T3.ShaderMaterial({ side: T3.BackSide, depthWrite: false, fog: false, uniforms: { uCloud: { value: 1 } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: AIR + /* glsl */ `uniform float uCloud; varying vec3 vDir;
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * aNoise(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
void main(){ vec3 d = normalize(vDir); float h = d.y;
  vec3 c = mix(uHaze, uSkyLow, smoothstep(-0.03, 0.14, h)); c = mix(c, uSkyHigh, smoothstep(0.12, 0.75, h));
  float s = max(dot(d, uSun), 0.0); c += uSunCol * (pow(s, 900.0) * 4.0 + pow(s, 10.0) * 0.22);
  if (h > 0.0) { vec2 p = d.xz / (h + 0.12) * 1.4 + vec2(uNow * 0.006, uNow * 0.002); float n = fbm(p);
    float cl = smoothstep(0.52, 0.64, n) * smoothstep(0.0, 0.18, h) * uCloud;
    float top = smoothstep(0.55, 0.8, fbm(p + uSun.xz * 0.12));
    vec3 cc = mix(uSkyCol * 1.1 + uHaze * 0.35, uSunCol * 0.85 + uHaze * 0.25, 1.0 - top * 0.6);
    c = mix(c, cc, cl * 0.92); }
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}` });
  air.share({ uniforms: m.uniforms }); const sky = new T3.Mesh(new T3.SphereGeometry(R, 32, 16), m); sky.renderOrder = -10; sky.frustumCulled = false; return sky;
}

// ---- water: turquoise, reflects the sky colours, animated toon highlights ----
export function createWater(T3, air, size) {
  const m = new T3.ShaderMaterial({ uniforms: { uTurq: { value: lin(T3, '#1fb8c8') }, uDeep: { value: lin(T3, '#0a6f9a') } },
    vertexShader: 'varying vec3 vWorld; varying vec3 vWN; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vWN = vec3(0.,1.,0.); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: AIR + /* glsl */ `uniform vec3 uTurq, uDeep;
void main(){ vec3 v = normalize(cameraPosition - vWorld); float fr = pow(1.0 - max(v.y, 0.0), 3.0);
  float n = aNoise(vWorld.xz * 0.018 + vec2(uNow * 0.25, uNow * 0.1)) + 0.6 * aNoise(vWorld.xz * 0.045 - vec2(uNow * 0.35, -uNow * 0.2));
  vec3 c = mix(uTurq, uDeep, smoothstep(0.4, 1.2, n) * 0.5);
  c = lit(c, 0.75, 1.0) * 0.8; c = mix(c, mix(uSkyLow, uSkyHigh, 0.35), fr * 0.75);
  vec3 r = reflect(-v, vec3(0.0, 1.0, 0.0)); float g = pow(max(dot(r, uSun), 0.0), 60.0);
  c += uSunCol * (step(1.18, n) * 0.35 + step(0.5, g * n) * 0.8);
  c += lamps(vWorld) * 0.4;
  gl_FragColor = vec4(air(c, vWorld), 1.0);
  #include <colorspace_fragment>
}` });
  air.share({ uniforms: m.uniforms }); const w = new T3.Mesh(new T3.PlaneGeometry(size, size), m); w.rotation.x = -Math.PI / 2; return w;
}

// ---- ground kind map: R = grass, G = sand/dry, B = flowers. 32 units per texel ----
export function kindTexture(T3, w) {
  const N = TW * 2, d = new Uint8Array(N * N * 4), L = 512;
  for (let cy = 0; cy < N; cy++) for (let cx = 0; cx < N; cx++) {
    const x = cx * 32 + 16, y = cy * 32 + 16, t = w.ter[(y >> 6) * TW + (x >> 6)];
    const grass = t === 3 || t === 10 || t === 4 || t === 7, sand = t === 2 || t === 6; if (!grass && !sand) continue;
    const fx = x - Math.round(x / L) * L, fy = y - Math.round(y / L) * L; if ((Math.abs(fx) < 100 || Math.abs(fy) < 100) && (w.roadAt(x + 24, y) || w.roadAt(x - 24, y) || w.roadAt(x, y + 24) || w.roadAt(x, y - 24))) continue;
    if (w.roadAt(x, y) || w.buildingAt(x, y)) continue;
    const o = (cy * N + cx) * 4; d[o] = grass ? 255 : 0; d[o + 1] = sand ? 255 : 0; d[o + 2] = t === 10 ? 255 : t === 3 ? 120 : t === 7 ? 70 : t === 4 ? 40 : 0; d[o + 3] = 255;
  }
  const tex = new T3.DataTexture(d, N, N, T3.RGBAFormat); tex.magFilter = tex.minFilter = T3.LinearFilter; tex.needsUpdate = true; return tex;
}

// ---- grass: blades in a tile round the eye (grass.js) ----
export function createGrass(T3, air, kind, world, { count = 60000, tile = 480, fade = [170, 230, 50], size = [0.85, 10, 0.006], seed = 7 } = {}) {
  const segs = 4, pos = [], index = [];
  for (let j = 0; j < segs; j++) pos.push(-1, j / segs, 0, 1, j / segs, 0); pos.push(0, 1, 0);
  for (let j = 0; j < segs - 1; j++) { const a = j * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } { const a = (segs - 1) * 2; index.push(a, a + 1, a + 2); }
  const g = new T3.InstancedBufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setIndex(index);
  let s = seed; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, a = new Float32Array(count * 4); for (let i = 0; i < a.length; i++) a[i] = R();
  g.setAttribute('seed', new T3.InstancedBufferAttribute(a, 4)); g.instanceCount = count;
  const own = { uTile: { value: tile }, uFade: { value: new T3.Vector3(...fade) }, uSize: { value: new T3.Vector3(...size) }, uWorldSz: { value: world }, tKind: { value: kind },
    uRoot: { value: lin(T3, '#2a6a30') }, uTip: { value: lin(T3, '#9ad04a') }, uTip2: { value: lin(T3, '#cfd058') }, uSRoot: { value: lin(T3, '#a88f55') }, uSTip: { value: lin(T3, '#eadb9c') },
    uP: { value: ['#ff5f9a', '#ffe14a', '#fff6e4', '#b98cff'].map(c => lin(T3, c)) } };
  const m = shadowed(air, { key: 'grass', base: { side: T3.DoubleSide },
    vertexPars: 'attribute vec4 seed; uniform float uTile, uWorldSz; uniform vec3 uFade, uSize, uRoot, uTip, uTip2, uSRoot, uSTip, uP[4]; uniform sampler2D tKind; varying float vT, vGust, vBack, vFl; varying vec3 vRoot, vTip, vPetal;',
    vertex: /* glsl */ `
  vec2 cell = seed.xy * uTile; vec2 gW = cell + floor((cameraPosition.xz - cell) / uTile + 0.5) * uTile; float dist = distance(gW, cameraPosition.xz);
  vec4 k = texture2D(tKind, gW / uWorldSz);
  float keep = 1.0 - smoothstep(uFade.x, uFade.y, dist + (seed.z - 0.5) * uFade.z);
  float isSand = step(k.r, 0.02), pick = fract(seed.z * 7.13 + seed.w * 3.7), there = step(pick, max(k.r, k.g * 0.2)) * keep;
  float fl = step(0.25, step(0.988, seed.z) * k.b * (1.0 - isSand));
  float H = uSize.y * (0.5 + 0.8 * seed.w * seed.w + 0.25 * seed.z) * (0.75 + 0.6 * aNoise(gW * 0.004 + 9.0)) * there * (1.0 + 0.5 * isSand + 0.25 * fl);
  float Wd = uSize.x * (0.7 + 0.6 * seed.z) * (1.0 + dist * uSize.z) * step(0.001, H);
  float ang = seed.z * 18.85; vec2 face = vec2(cos(ang), sin(ang)), own = vec2(-face.y, face.x);
  float gust = aNoise(gW * 0.0025 - uWind.xy * uNow * 0.35); gust *= gust;
  float flutter = sin(uNow * (2.3 + seed.w * 1.7) + seed.z * 40.0 + gW.x * 0.03);
  vec2 lean = face * (0.16 + 0.26 * seed.w) + uWind.xy * uWind.z * (0.22 + 0.95 * gust) + own * flutter * 0.06 * uWind.z;
  vec2 dv = gW - uPush.xy; float dl = length(dv); lean += (dv / max(dl, 0.05)) * (1.0 - smoothstep(0.0, uPush.z, dl)) * uPush.w;
  float LL = length(lean); if (LL > 1.5) { lean *= 1.5 / LL; LL = 1.5; }
  float t = position.y; vec2 toEye = normalize(cameraPosition.xz - gW + 1e-4), sq = vec2(-toEye.y, toEye.x);
  vec2 across = normalize(mix(own * sign(dot(own, sq) + 1e-4), sq, 0.6));
  float prof = fl > 0.5 ? (t > 0.6 ? 1.15 : 0.25) : pow(1.0 - t, 0.7);
  vec3 transformed = vec3(gW.x, 0.4, gW.y);
  transformed.xz += lean * t * t * H + across * position.x * Wd * prof; transformed.y += H * t * (1.0 - 0.3 * LL * LL * t);
  float a1 = aNoise(gW * 0.004 + 3.0) * 0.65 + aNoise(gW * 0.012 + 31.0) * 0.35;
  vTip = mix(uTip, uTip2, smoothstep(0.55, 0.85, a1) * 0.6); vRoot = vTip * vec3(0.25, 0.45, 0.5);
  vRoot = mix(vRoot, uSRoot, isSand); vTip = mix(vTip, uSTip, isSand) * (0.8 + 0.4 * seed.w);
  float pi = floor(fract(seed.w * 37.0) * 4.0); vPetal = pi < 0.5 ? uP[0] : pi < 1.5 ? uP[1] : pi < 2.5 ? uP[2] : uP[3]; vFl = fl;
  vT = t; vGust = gust; vBack = pow(max(dot(normalize(transformed - cameraPosition), uSun), 0.0), 2.0);`,
    fragmentPars: 'varying float vT, vGust, vBack, vFl; varying vec3 vRoot, vTip, vPetal;',
    fragment: /* glsl */ `
  float sh = clamp(outgoingLight.g, 0.0, 1.0);
  vec3 alb = mix(vRoot, vTip, smoothstep(0.0, 0.85, vT)); if (vFl > 0.5 && vT > 0.55) alb = vPetal;
  vec3 c = lit(alb, sh * (0.5 + 0.5 * vT), 0.3 + 0.7 * vT);
  c += alb * uSunCol * vec3(0.85, 1.0, 0.3) * vBack * sh * vT * 0.3 + uSunCol * 0.07 * sh * vGust * vT * vT + alb * lamps(vWorld) * (0.35 + 0.65 * vT);
  gl_FragColor = vec4(air(c, vWorld), 1.0);` });
  const ob = m.onBeforeCompile; m.onBeforeCompile = sh => { ob(sh); Object.assign(sh.uniforms, own); };
  const mesh = new T3.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; return mesh;
}

// ---- brush-dab foliage (paint.js) ----
export function dabMaterial(T3, air) {
  return shadowed(air, { key: 'dab', base: { side: T3.DoubleSide },
    vertexPars: 'attribute vec3 offset; attribute vec3 nrm; attribute vec4 col; attribute vec3 sz; varying vec2 vC; varying vec3 vCol; varying float vSeed, vL;',
    vertex: /* glsl */ `
  vec3 transformed = offset; float g = sin(uNow * 1.3 + offset.x * 0.01 + offset.z * 0.013);
  transformed.xz += uWind.xy * uWind.z * sz.z * (0.6 + 2.2 * g * g); transformed.y += sz.z * 0.5 * sin(uNow * 2.1 + col.a * 40.0) * uWind.z;
  vL = dot(normalize(nrm), uSun); vC = position.xy; vCol = col.rgb; vSeed = col.a;`,
    project: /* glsl */ `
  vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
  { float a = col.a * 6.2832 + sz.z * 0.04 * sin(uNow * 1.7 + col.a * 30.0); vec2 o = position.xy * sz.xy;
    mvPosition.xy += vec2(cos(a) * o.x - sin(a) * o.y, sin(a) * o.x + cos(a) * o.y); }
  gl_Position = projectionMatrix * mvPosition;`,
    fragmentPars: 'varying vec2 vC; varying vec3 vCol; varying float vSeed, vL;',
    fragment: /* glsl */ `
  float dR = 2.0, dTone = 0.0;
  for (int i = 0; i < 7; i++) { float fi = float(i); if (fi > 3.5 + vSeed * 3.5) break;
    vec3 h = fract(sin(vec3(fi * 12.9898 + vSeed * 91.7, fi * 78.233 + vSeed * 47.3, fi * 37.719 + vSeed * 13.1)) * 43758.5453);
    vec2 q = vC - (h.xy - 0.5) * 1.05; float a = (h.z - 0.5) * 1.9, ca = cos(a), sa = sin(a); q = vec2(ca * q.x - sa * q.y, sa * q.x + ca * q.y);
    float s = 0.3 + 0.16 * h.x, y = q.y / s;
    float r = abs(y) < 1.0 ? abs(q.x + 0.1 * s * sin(y * 2.5 + h.y * 9.0)) / (s * 0.5 * pow(1.0 - y * y, 0.7) + 0.004) : 2.0;
    if (r < dR) { dR = r; dTone = h.z * 2.0 - 1.0; } }
  if (dR > 1.0) discard;
  float sh = clamp(outgoingLight.g, 0.0, 1.0);
  float sun = sh * (smoothstep(-0.25, 0.0, vL) * 0.4 + smoothstep(0.3, 0.55, vL) * 0.6);
  vec3 c = lit(vCol * (1.0 + 0.16 * dTone), sun, 0.5 + 0.5 * vL) * mix(1.0, 0.7, smoothstep(0.72, 1.0, dR)) + vCol * lamps(vWorld);
  gl_FragColor = vec4(air(c, vWorld), 1.0);` });
}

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
  // bushes: low dab mounds along lot edges
  for (const p of P.bush || []) { rs = (p.x * 5 + p.y * 11) % 2147483646 + 1; const s = 16 + R() * 10;
    for (let k = 0; k < 40; k++) { const u = R(), th = R() * 6.28, rr = s * Math.sqrt(1 - u * u); put(p.x + Math.cos(th) * rr, 4 + u * s * 0.9, p.y + Math.sin(th) * rr, Math.cos(th), u + 0.3, Math.sin(th), R() < 0.15 ? 0xff5fa0 : 0x3f8f3a, u * 0.06, 6 + R() * 3, 6 + R() * 3, 0.5); } }
  if (!off.length) return null;
  const g = new T3.InstancedBufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('offset', new T3.InstancedBufferAttribute(new Float32Array(off), 3)); g.setAttribute('nrm', new T3.InstancedBufferAttribute(new Float32Array(nrm), 3));
  g.setAttribute('col', new T3.InstancedBufferAttribute(new Float32Array(col), 4)); g.setAttribute('sz', new T3.InstancedBufferAttribute(new Float32Array(sz), 3)); g.instanceCount = off.length / 3;
  const m = new T3.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; return m;
}

// ---- buildings, built piece by piece (structures.js idea): stucco body, base band, floor trims, parapet, awnings, balconies ----
export function buildingMaterial(T3, air) {
  return shadowed(air, { key: 'bld', base: { vertexColors: true },
    vertexPars: 'attribute vec4 paint; attribute float kind; varying vec4 vPaint; varying float vKind;',
    vertex: 'vec3 transformed = vec3(position); vPaint = paint; vKind = kind;',
    fragmentPars: 'varying vec4 vPaint; varying float vKind;',
    fragment: /* glsl */ `
  vec3 alb = diffuseColor.rgb; float sh = clamp(outgoingLight.g / max(diffuseColor.g, 0.004), 0.0, 1.0);
  vec3 N = normalize(vWN); float u = vPaint.x, v = vPaint.y, W = vPaint.z, Hh = vPaint.w, k = vKind;
  float edge = min(min(u, W - u), min(v, Hh - v)), lw = 0.8 + distance(vWorld, cameraPosition) * 0.0016;
  float win = 0.0; vec3 wc = vec3(0.0);
  if (k < 0.5 && abs(N.y) < 0.5 && Hh > 40.0) {
    float fl = 64.0, fy = mod(v, fl), cols = max(1.0, floor(W / 46.0)), cw = W / cols, fx = mod(u, cw);
    float x0 = cw * 0.27, x1 = cw * 0.73, inW = step(x0, fx) * step(fx, x1) * step(20.0, fy) * step(fy, 50.0) * step(14.0, v) * step(v, Hh - 12.0);
    if (inW > 0.5) { float we = min(min(fx - x0, x1 - fx), min(fy - 20.0, 50.0 - fy));
      vec2 cell = floor(vec2(u / cw, v / fl)) + floor(vWorld.xz * 0.013);
      wc = mix(mix(uSkyLow, uSkyHigh, clamp((fy - 20.0) / 30.0, 0.0, 1.0)) * 0.75, vec3(1.7, 1.2, 0.62), step(0.45, aHash(cell)) * uLampOn);
      win = we < lw * 1.4 ? 2.0 : 1.0; } }
  if (k > 2.5 && k < 3.5) alb = mix(alb, vec3(0.92, 0.9, 0.85), step(0.5, fract(u / 10.0)));
  if (k > 3.5) alb *= 0.82 + 0.18 * step(0.5, fract(u / 7.0));
  float sun = sh * (0.3 + 0.7 * smoothstep(0.0, 0.2, dot(N, uSun)));
  vec3 c = lit(alb, sun, 0.55 + 0.45 * N.y);
  if (win > 1.5) c = lit(alb * 0.3, sun, 0.5); else if (win > 0.5) c = wc + lit(wc * 0.1, sun, 0.5);
  c *= mix(0.5, 1.0, smoothstep(lw * 0.5, lw, edge));
  c += alb * lamps(vWorld);
  gl_FragColor = vec4(air(c, vWorld), 1.0);` });
}

export function buildBuildings(T3, mat, lots, conts) {
  const A = { p: [], n: [], c: [], pt: [], k: [] }, white = new T3.Color(1, 1, 1);
  const face = (V, nx, ny, nz, col, w, h, kind) => { const U = [[0, 0], [w, 0], [w, h], [0, h]]; for (const i of [0, 1, 2, 0, 2, 3]) { A.p.push(...V[i]); A.n.push(nx, ny, nz); A.c.push(col.r, col.g, col.b); A.pt.push(U[i][0], U[i][1], w, h); A.k.push(kind); } };
  const box = (x0, y0, z0, x1, y1, z1, col, kind, topCol) => { const W = x1 - x0, D = z1 - z0, H = y1 - y0;
    face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], 0, 0, 1, col, W, H, kind); face([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], 0, 0, -1, col, W, H, kind);
    face([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], 1, 0, 0, col, D, H, kind); face([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], -1, 0, 0, col, D, H, kind);
    face([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], 0, 1, 0, topCol || col, W, D, kind ? kind : 2); };
  const trim = new T3.Color(0xf6f1e7), terra = new T3.Color(0xd06a40);
  for (const b of lots) { const H = b.H, x0 = b.x, z0 = b.y, x1 = b.x + b.w, z1 = b.y + b.h, base = new T3.Color(b.col).lerp(white, 0.42), dark = base.clone().multiplyScalar(0.72);
    const house = b.fk === 'house' || b.fk === 'trailer', tall = H > 200;
    box(x0, 0, z0, x1, H, z1, base, 0, base.clone().multiplyScalar(0.85));
    box(x0 - 1.5, 0, z0 - 1.5, x1 + 1.5, 8, z1 + 1.5, dark, 1);
    if (tall) for (let y = 64; y < H - 30; y += 64) box(x0 - 1.8, y - 3, z0 - 1.8, x1 + 1.8, y + 3, z1 + 1.8, trim, 1);
    box(x0 - 2.5, H, z0 - 2.5, x1 + 2.5, H + (house ? 7 : 12), z1 + 2.5, house ? terra : trim, 1);
    // front = side nearest its block edge
    const i = Math.floor(b.x / 512), j = Math.floor(b.y / 512), d = [b.x - i * 512, (i + 1) * 512 - x1, b.y - j * 512, (j + 1) * 512 - z1], f = d.indexOf(Math.min(...d));
    const slab = (y, dep, th, col, kind, inset) => { const e = inset; if (f === 0) box(x0 - dep, y, z0 + e, x0, y + th, z1 - e, col, kind); else if (f === 1) box(x1, y, z0 + e, x1 + dep, y + th, z1 - e, col, kind); else if (f === 2) box(x0 + e, y, z0 - dep, x1 - e, y + th, z0, col, kind); else box(x0 + e, y, z1, x1 - e, y + th, z1 + dep, col, kind); };
    if (b.fk === 'shop') slab(50, 16, 3, new T3.Color(['#ff5f8a', '#2fc6c0', '#ffb43a', '#7a6cff'][(b.seed >>> 0) % 4] || '#ff5f8a'), 3, 6);
    if (b.fk === 'hotel') for (let y = 70; y < H - 40; y += 64) { slab(y, 11, 3, trim, 1, 10); }
    if (house) slab(56, 12, 3, terra, 1, 8);
  }
  for (const k of conts || []) box(k.x, 0, k.y, k.x + k.w, 70, k.y + k.h, new T3.Color(k.col), 4);
  if (!A.p.length) return null;
  const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(A.p, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(A.n, 3));
  g.setAttribute('color', new T3.Float32BufferAttribute(A.c, 3)); g.setAttribute('paint', new T3.Float32BufferAttribute(A.pt, 4)); g.setAttribute('kind', new T3.Float32BufferAttribute(A.k, 1));
  const m = new T3.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}

// per-hour painter's light for a Florida coast
export function setAirFor(T3, air, h, dk, rain, sk) {
  const u = air.uniforms, sunset = h > 15.3 && h < 20 ? Math.max(0, 1 - Math.abs(h - 18.4) / 2.6) : 0, day = 1 - dk, c = new T3.Color();
  u.uSunCol.value.set('#fff0d2').lerp(c.set('#ff9a5a'), sunset * 0.8).multiplyScalar((1.05 - sunset * 0.15) * Math.max(0.06, day) * (1 - rain * 0.5));
  u.uSkyCol.value.set('#7c92ff').lerp(c.set('#b07ad0'), sunset * 0.5).lerp(c.set('#1a2458'), dk).multiplyScalar(0.6 * (1 - dk * 0.45));
  u.uSkyLow.value.setRGB(sk[1][0] / 255, sk[1][1] / 255, sk[1][2] / 255, T3.SRGBColorSpace); u.uSkyHigh.value.setRGB(sk[0][0] / 255, sk[0][1] / 255, sk[0][2] / 255, T3.SRGBColorSpace);
  u.uHaze.value.copy(u.uSkyLow.value).lerp(c.set('#8fbdf6').multiplyScalar(day * 0.9 + 0.1), 0.45).lerp(c.set('#ff9a7a'), sunset * 0.35);
  u.uHazeSun.value.set('#ffe7c8').lerp(c.set('#ffb27a'), sunset).multiplyScalar(Math.max(0.12, day));
  u.uAirK.value = 0.00055 + rain * 0.0012; u.uLampOn.value = dk > 0.35 ? 1 : 0; u.uWind.value.z = 0.8 + rain * 1.6;
}
