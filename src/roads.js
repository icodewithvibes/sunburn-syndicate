// Road network: polyline roads with a class hierarchy (hw / ramp / art / col / res / alley / dirt), planar junctions,
// grade-separated elevated highways (reachable only by ramps), procedural local street grids, and a 16 px raster
// (class, sidewalk, bridge, median, junction, elevation) for fast lookups. Deterministic: same map on every machine.
import { T, TW, WORLD, clamp } from './util.js';

// half = half road width (px); walk = sidewalk width; lanes = lane-centre offsets from the centreline (right side of travel); spd = routing speed
export const CLS = {
  res: { code: 1, half: 44, walk: 22, lanes: [22], spd: 1, rank: 2 },
  hw: { code: 2, half: 118, walk: 0, lanes: [26, 60, 94], spd: 2.4, rank: 6 },
  dirt: { code: 3, half: 38, walk: 0, lanes: [19], spd: 0.75, rank: 0 },
  art: { code: 4, half: 92, walk: 26, lanes: [32, 68], spd: 1.6, rank: 4 },
  col: { code: 5, half: 56, walk: 24, lanes: [28], spd: 1.25, rank: 3 },
  alley: { code: 6, half: 26, walk: 0, lanes: [0], spd: 0.6, rank: 1 },
  ramp: { code: 7, half: 40, walk: 0, lanes: [0], spd: 1.5, rank: 5 },
};
export const CODE2CLS = {}; for (const k in CLS) CODE2CLS[CLS[k].code] = k;
export const GS = 16, GN = WORLD / GS; // raster cell size / cells per side
export const F = { WALK: 1, BRIDGE: 2, ELEV: 4, MEDIAN: 8, JUNC: 16 };

// ---------- geometry helpers ----------
function catmull(P) {
  const out = []; for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)], n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 24));
    for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; out.push([0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3), 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)]); }
  } out.push(P[P.length - 1].slice()); return out;
}
export function resample(P, step) {
  const out = [P[0].slice()]; let carry = 0;
  for (let i = 0; i < P.length - 1; i++) { const [x0, y0] = P[i], [x1, y1] = P[i + 1], L = Math.hypot(x1 - x0, y1 - y0); let d = step - carry; while (d <= L) { out.push([x0 + (x1 - x0) * d / L, y0 + (y1 - y0) * d / L]); d += step; } carry = L - (d - step); }
  const last = P[P.length - 1], o = out[out.length - 1]; if (Math.hypot(last[0] - o[0], last[1] - o[1]) > step * 0.35) out.push(last.slice()); else out[out.length - 1] = last.slice(); return out;
}
function segX(a, b, c, d) { // segment intersection -> [t,u] or null
  const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], den = rx * sy - ry * sx; if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / den, u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / den; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [t, u] : null;
}
function proj(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1; const t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2, 0, 1); return [t, a[0] + dx * t, a[1] + dy * t]; }
export function polyLen(P) { let s = 0; for (let i = 0; i < P.length - 1; i++) s += Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); return s; }

// ---------- the network ----------
export class Net {
  constructor(w, data, rand) {
    this.w = w; this.nodes = []; this.edges = []; this.lamps = [];
    this.rg = new Uint8Array(GN * GN); this.rf = new Uint8Array(GN * GN); this.rz = new Uint8Array(GN * GN); this.re = new Int32Array(GN * GN).fill(-1);
    this.nh = new Map(); // node hash (256 px)
    this.build(data, rand); this.connect(); this.raster(); this.index();
  }
  comps() { const comp = new Int32Array(this.nodes.length).fill(-1), size = []; for (let s = 0; s < this.nodes.length; s++) { if (comp[s] >= 0 || !this.nodes[s].e.some(i => !this.edges[i].dead)) continue; const id = size.length; let c = 0; const st = [s]; comp[s] = id; while (st.length) { const k = st.pop(); c++; for (const ei of this.nodes[k].e) { const e = this.edges[ei]; if (e.dead) continue; const n = this.other(e, k); if (comp[n] < 0) { comp[n] = id; st.push(n); } } } size.push(c); } let main = 0; size.forEach((v, i) => { if (v > size[main]) main = i; }); return { comp, size, main }; }
  // join stray street fragments to the main network with short connector streets (no water, never onto hw/ramps)
  connect() {
    for (let pass = 0; pass < 3; pass++) { const { comp, size, main } = this.comps(); const mainEdges = this.edges.filter(e => !e.dead && comp[e.a] === main && e.cls !== 'hw' && e.cls !== 'ramp'); let joined = 0;
      for (let c = 0; c < size.length; c++) { if (c === main) continue; let best = null;
        for (const n of this.nodes) { if (comp[n.id] !== c) continue; for (const e of mainEdges) { const p0 = e.pts[0]; if (Math.abs(p0[0] - n.x) > e.len + 700 || Math.abs(p0[1] - n.y) > e.len + 700) continue;
          for (let s = 0; s < e.pts.length - 1; s++) { const [t, x, y] = proj([n.x, n.y], e.pts[s], e.pts[s + 1]), d = (x - n.x) ** 2 + (y - n.y) ** 2; if (d < 700 * 700 && (!best || d < best.d)) { let wet = false; for (let k = 1; k < 8; k++) if (this.water(n.x + (x - n.x) * k / 8, n.y + (y - n.y) * k / 8)) { wet = true; break; } if (!wet) best = { d, n, e, s, t, x, y }; } } } }
        if (!best) continue; const cls = this.edges[best.n.e.find(i => !this.edges[i].dead)].cls, j = this.splitEdge(best.e, best.s, best.t, best.x, best.y); if (j !== best.n.id) { this.addEdge(best.n.id, j, cls === 'dirt' ? 'dirt' : cls === 'alley' ? 'res' : cls, '', resample([[best.n.x, best.n.y], [this.nodes[j].x, this.nodes[j].y]], 32)); joined++; } }
      if (!joined) break; }
    const { comp, main } = this.comps(); for (const n of this.nodes) n.main = comp[n.id] === main;
  }
  // node registry with merge radius
  node(x, y, r = 30) { const cx = Math.floor(x / 256), cy = Math.floor(y / 256); for (let j = cy - 1; j <= cy + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) { const b = this.nh.get(j * 1000 + i); if (b) for (const id of b) { const n = this.nodes[id]; if ((n.x - x) ** 2 + (n.y - y) ** 2 < r * r) return id; } }
    const id = this.nodes.length; this.nodes.push({ id, x, y, e: [] }); const k = cy * 1000 + cx; if (!this.nh.has(k)) this.nh.set(k, []); this.nh.get(k).push(id); return id; }
  water(x, y) { const t = this.w.ter_(x, y); return t === 0 || t === 1 || t === 5 || t === 11; }
  build(data, rand) {
    const w = this.w;
    // 1. major roads as dense polylines
    const P = []; for (const r of data.ROADS) { if (!CLS[r.cls] || !r.pts || r.pts.length < 2) continue; let pts = r.pts.map(([x, y]) => [clamp(x, 1, TW - 1) * T, clamp(y, 1, TW - 1) * T]); if (r.curve && pts.length > 2) pts = catmull(pts); P.push({ cls: r.cls, name: r.name || '', pts: resample(pts, 32), cuts: [] }); }
    // keep-out band around majors (local grids stop short of them and T-join instead of running alongside)
    const ko = this.ko = new Uint8Array(GN * GN); for (const p of P) if (p.cls !== 'ramp') this.stampPoly(p.pts, CLS[p.cls].half + (p.cls === 'hw' ? 110 : 64), (i) => { ko[i] = 1; });
    // 2. crossings between majors (hw only meets hw; ramps only meet hw at their ends)
    const SH = new Map(), put = (k, v) => { if (!SH.has(k)) SH.set(k, []); SH.get(k).push(v); };
    P.forEach((p, pi) => { for (let s = 0; s < p.pts.length - 1; s++) { const a = p.pts[s], b = p.pts[s + 1]; for (let cy = Math.floor(Math.min(a[1], b[1]) / 128); cy <= Math.floor(Math.max(a[1], b[1]) / 128); cy++) for (let cx = Math.floor(Math.min(a[0], b[0]) / 128); cx <= Math.floor(Math.max(a[0], b[0]) / 128); cx++) put(cy * 1000 + cx, [pi, s]); } });
    const ok = (A, B) => (A === 'hw') === (B === 'hw') && A !== 'ramp' && B !== 'ramp' || (A === 'hw' && B === 'hw');
    const seen = new Set();
    for (const list of SH.values()) for (let x = 0; x < list.length; x++) for (let y = x + 1; y < list.length; y++) {
      const [pi, si] = list[x], [pj, sj] = list[y]; if (pi === pj && Math.abs(si - sj) < 3) continue; const key = pi < pj ? `${pi}:${si}:${pj}:${sj}` : `${pj}:${sj}:${pi}:${si}`; if (seen.has(key)) continue; seen.add(key);
      const A = P[pi], B = P[pj]; if (!ok(A.cls, B.cls)) continue; const r = segX(A.pts[si], A.pts[si + 1], B.pts[sj], B.pts[sj + 1]); if (!r) continue;
      const a = A.pts[si], b = A.pts[si + 1], id = this.node(a[0] + (b[0] - a[0]) * r[0], a[1] + (b[1] - a[1]) * r[0]); A.cuts.push([si + r[0], id]); B.cuts.push([sj + r[1], id]);
    }
    // 3. major road ends: join the nearest compatible road (T-junction) or stand alone
    const nearestOn = (pt, skip, accept, maxD) => { let best = null; P.forEach((q, qi) => { if (qi === skip || !accept(q.cls)) return; for (let s = 0; s < q.pts.length - 1; s++) { const [t, x, y] = proj(pt, q.pts[s], q.pts[s + 1]), d = (x - pt[0]) ** 2 + (y - pt[1]) ** 2; if (d < maxD * maxD && (!best || d < best.d)) best = { d, qi, s: s + t, x, y }; } }); return best; };
    P.forEach((p, pi) => { for (const end of [0, 1]) { const pt = end ? p.pts[p.pts.length - 1] : p.pts[0];
      const acc = p.cls === 'ramp' ? (c) => c !== 'ramp' : p.cls === 'hw' ? (c) => c === 'hw' : (c) => c !== 'hw' && c !== 'ramp';
      const hit = nearestOn(pt, pi, acc, p.cls === 'ramp' ? 260 : 200); let id;
      if (hit) { id = this.node(hit.x, hit.y); P[hit.qi].cuts.push([hit.s, id]); const n = this.nodes[id]; if (end) p.pts.push([n.x, n.y]); else p.pts.unshift([n.x, n.y]); }
      else id = this.node(pt[0], pt[1]);
      p.cuts.push([end ? p.pts.length - 1 : 0, id]); if (!end) for (const c of p.cuts) if (c[1] !== id && hit) c[0] += 1; } });
    // 4. split majors at their cuts into edges
    for (const p of P) { p.cuts.sort((a, b) => a[0] - b[0]); for (let k = 0; k < p.cuts.length - 1; k++) { const [s0, a] = p.cuts[k], [s1, b] = p.cuts[k + 1]; if (a === b) continue; const pts = [[this.nodes[a].x, this.nodes[a].y]]; for (let s = Math.floor(s0) + 1; s <= Math.ceil(s1) - 1; s++) if (s > s0 && s < s1) pts.push(p.pts[s]); pts.push([this.nodes[b].x, this.nodes[b].y]); this.addEdge(a, b, p.cls, p.name, pts); } }
    // 5. procedural local grids
    for (const gd of data.GRIDS || []) this.grid(gd, rand, P);
    // 6. drop isolated scraps
    for (const e of this.edges) if (e.len < 6) e.dead = 1;
  }
  addEdge(a, b, cls, name, pts) { const e = { id: this.edges.length, a, b, cls, name, pts, len: polyLen(pts), half: CLS[cls].half }; this.edges.push(e); this.nodes[a].e.push(e.id); this.nodes[b].e.push(e.id); return e; }
  grid(gd, rand, P) {
    const w = this.w, minStep = { down: 6, beach: 6, sub: 6, keys: 6, docks: 7 }[gd.id] || 8, step = Math.max(gd.step || 8, minStep) * T, [tx0, ty0, tx1, ty1] = gd.rect, X0 = tx0 * T, Y0 = ty0 * T, X1 = tx1 * T, Y1 = ty1 * T;
    const cx = (X0 + X1) / 2, cy = (Y0 + Y1) / 2, ang = (gd.angle || 0) * Math.PI / 180, ca = Math.cos(ang), sa = Math.sin(ang), R = Math.hypot(X1 - X0, Y1 - Y0) / 2, n = Math.ceil(R / step);
    const toW = (u, v) => [cx + u * ca - v * sa, cy + u * sa + v * ca], inside = (p) => p[0] >= X0 && p[0] <= X1 && p[1] >= Y0 && p[1] <= Y1;
    const bad = (p) => { const i = (p[1] / GS | 0) * GN + (p[0] / GS | 0); return !inside(p) || this.water(p[0], p[1]) || this.ko[i] || this.excluded(p[0], p[1]); };
    const ids = new Map(), front = new Set(), curvy = gd.curvy || 0;
    const nodeAt = (a, b) => { const k = a * 1000 + b; if (ids.has(k)) return ids.get(k); const p = toW(a * step, b * step); const id = bad(p) ? -1 : this.node(p[0], p[1], 8); ids.set(k, id); return id; };
    for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (const [da, db] of [[1, 0], [0, 1]]) {
      const A = nodeAt(a, b), B = nodeAt(a + da, b + db); if (A < 0 && B < 0) continue;
      if (A < 0 || B < 0) { front.add(A < 0 ? B : A); continue; }
      if (rand() < (gd.drop || 0)) continue;
      const pts = []; let okp = true; for (let k = 0; k <= 8; k++) { const t = k / 8, wob = curvy * step * 0.22 * Math.sin(Math.PI * t) * Math.sin(a * 1.7 + b * 2.3 + (da ? 0 : 1.1)); const u = (a + da * t) * step + (db ? wob : 0), v = (b + db * t) * step + (da ? wob : 0), p = toW(u, v); if (k > 0 && k < 8 && bad(p)) { okp = false; break; } pts.push(p); }
      if (!okp) { front.add(A); front.add(B); continue; }
      const nA = this.nodes[A], nB = this.nodes[B]; pts[0] = [nA.x, nA.y]; pts[8] = [nB.x, nB.y]; this.addEdge(A, B, gd.cls || 'res', gd.name || '', resample(pts, 32));
    }
    // frontier nodes T-join the nearest major (not hw/ramp) if close; otherwise they stay as cul-de-sacs
    for (const id of front) { if (id < 0) continue; const nd = this.nodes[id]; let best = null;
      for (const e of this.edges) { if (e.cls === 'hw' || e.cls === 'ramp' || e.dead || e.a === id || e.b === id || !CLS[e.cls] || CLS[e.cls].rank <= CLS[gd.cls || 'res'].rank && e.grid !== undefined) continue; if (Math.abs(e.pts[0][0] - nd.x) > 4000 && Math.abs(e.pts[0][1] - nd.y) > 4000 && e.len < 3000) continue;
        for (let s = 0; s < e.pts.length - 1; s++) { const [t, x, y] = proj([nd.x, nd.y], e.pts[s], e.pts[s + 1]), d = (x - nd.x) ** 2 + (y - nd.y) ** 2; if (d < (e.half + 150) ** 2 && (!best || d < best.d)) best = { d, e, s, t, x, y }; } }
      if (!best) continue; const pts = [[nd.x, nd.y], [best.x, best.y]]; let wet = false; for (let k = 1; k < 6; k++) if (this.water(nd.x + (best.x - nd.x) * k / 6, nd.y + (best.y - nd.y) * k / 6)) wet = true; if (wet) continue;
      const j = this.splitEdge(best.e, best.s, best.t, best.x, best.y); if (j !== id) this.addEdge(id, j, gd.cls || 'res', gd.name || '', resample(pts, 32)).grid = 1; }
  }
  splitEdge(e, s, t, x, y) { // insert a node into edge e at segment s, param t
    const id = this.node(x, y, 26); if (id === e.a || id === e.b) return id; const n = this.nodes[id];
    const A = e.pts.slice(0, s + 1).concat([[n.x, n.y]]), B = [[n.x, n.y]].concat(e.pts.slice(s + 1));
    const nb = this.nodes[e.b]; nb.e.splice(nb.e.indexOf(e.id), 1); e.pts = A; e.len = polyLen(A); const oldB = e.b; e.b = id; n.e.push(e.id);
    this.addEdge(id, oldB, e.cls, e.name, B); return id;
  }
  excluded(x, y) { const tx = x / T, ty = y / T; return (tx > 116 && tx < 208 && ty > 32 && ty < 44) || (tx > 148 && tx < 202 && ty > 20 && ty < 31) || (tx - 150) ** 2 + (ty - 132) ** 2 < 64; }
  stampPoly(pts, half, fn) { for (let s = 0; s < pts.length - 1; s++) this.stampSeg(pts[s], pts[s + 1], half, (i, t) => fn(i, s, t)); }
  stampSeg(a, b, half, fn) {
    const x0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - half) / GS)), x1 = Math.min(GN - 1, Math.floor((Math.max(a[0], b[0]) + half) / GS)), y0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - half) / GS)), y1 = Math.min(GN - 1, Math.floor((Math.max(a[1], b[1]) + half) / GS));
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) { const p = [cx * GS + 8, cy * GS + 8], [t, x, y] = proj(p, a, b); if ((x - p[0]) ** 2 + (y - p[1]) ** 2 <= half * half) fn(cy * GN + cx, t); }
  }
  raster() {
    const { rg, rf, rz, re } = this; const live = this.edges.filter(e => !e.dead);
    for (const n of this.nodes) { n.deg = n.e.filter(i => !this.edges[i].dead).length; n.hw = n.e.some(i => this.edges[i].cls === 'hw'); }
    for (const e of live) { // ramps climb from ground to the highway end
      if (e.cls !== 'ramp') continue; const ha = this.nodes[e.a].hw, hb = this.nodes[e.b].hw; e.z0 = ha ? 255 : 0; e.z1 = hb ? 255 : 0; }
    // sidewalks first (only where no road ends up), then ground roads by rank, then the elevated layer
    for (const e of live) { const c = CLS[e.cls]; if (!c.walk) continue; this.stampPoly(e.pts, c.half + c.walk, (i) => { if (!this.water((i % GN) * GS + 8, ((i / GN) | 0) * GS + 8)) rf[i] |= F.WALK; }); }
    const order = live.filter(e => e.cls !== 'hw').sort((a, b) => CLS[a.cls].rank - CLS[b.cls].rank);
    for (const e of order) { const c = CLS[e.cls], cum = this.cum(e); this.stampPoly(e.pts, c.half, (i, s, t) => {
      if (e.cls === 'ramp') { const f = (cum[s] + t * (cum[s + 1] - cum[s])) / (e.len || 1), z = Math.round(e.z0 + (e.z1 - e.z0) * f); if (z > 8) { rz[i] = Math.max(rz[i], z); rf[i] |= F.ELEV; if (!rg[i]) re[i] = e.id; return; } }
      if (CLS[CODE2CLS[rg[i]]] && CLS[CODE2CLS[rg[i]]].rank > c.rank) return; rg[i] = c.code; re[i] = e.id; rf[i] &= ~F.WALK; }); }
    for (const e of live) if (e.cls === 'hw') this.stampPoly(e.pts, CLS.hw.half, (i) => { rf[i] |= F.ELEV; rz[i] = 255; if (!rg[i]) re[i] = e.id; rf[i] &= ~F.WALK; });
    for (const e of live) if (e.cls === 'art') this.stampPoly(e.pts, 13, (i) => { rf[i] |= F.MEDIAN; });
    for (const n of this.nodes) if (n.deg >= 3) { const h = Math.max(...n.e.map(i => this.edges[i].half)); this.stampSeg([n.x, n.y], [n.x, n.y], h + 6, (i) => { if (rg[i]) { rf[i] |= F.JUNC; rf[i] &= ~F.MEDIAN; } }); }
    for (let i = 0; i < rg.length; i++) if ((rg[i] || rf[i] & F.ELEV) && this.water((i % GN) * GS + 8, ((i / GN) | 0) * GS + 8)) rf[i] |= F.BRIDGE;
    // street lamps at urban junctions
    const URB = new Set(['res', 'col', 'art']); for (const n of this.nodes) if (n.deg >= 3 && n.e.some(i => URB.has(this.edges[i].cls)) && !n.hw) { const h = Math.max(...n.e.map(i => this.edges[i].half)); this.lamps.push({ x: n.x + h + 16, y: n.y + h + 16 }); }
  }
  cum(e) { const c = [0]; for (let i = 0; i < e.pts.length - 1; i++) c.push(c[i] + Math.hypot(e.pts[i + 1][0] - e.pts[i][0], e.pts[i + 1][1] - e.pts[i][1])); return c; }
  index() { // buckets for nodes, edge points, lamps (512 px)
    this.eh = new Map(); this.lh = new Map(); const put = (M, k, v) => { if (!M.has(k)) M.set(k, []); M.get(k).push(v); };
    for (const e of this.edges) { if (e.dead) continue; e.wet = e.pts.some(p => this.water(p[0], p[1])); e.bb = [1e9, 1e9, -1e9, -1e9]; e.pts.forEach((p, k) => { put(this.eh, Math.floor(p[1] / 512) * 1000 + Math.floor(p[0] / 512), [e.id, k]); e.bb[0] = Math.min(e.bb[0], p[0]); e.bb[1] = Math.min(e.bb[1], p[1]); e.bb[2] = Math.max(e.bb[2], p[0]); e.bb[3] = Math.max(e.bb[3], p[1]); }); }
    for (const l of this.lamps) put(this.lh, Math.floor(l.y / 512) * 1000 + Math.floor(l.x / 512), l);
  }
  // ---------- queries ----------
  cell(x, y) { const cx = x / GS | 0, cy = y / GS | 0; return cx < 0 || cy < 0 || cx >= GN || cy >= GN ? -1 : cy * GN + cx; }
  roadAt(x, y) { const i = this.cell(x, y); return i < 0 ? 0 : this.rg[i] || (this.rf[i] & F.ELEV ? 2 : 0); }
  groundRoadAt(x, y) { const i = this.cell(x, y); return i < 0 ? 0 : this.rg[i]; }
  flags(x, y) { const i = this.cell(x, y); return i < 0 ? 0 : this.rf[i]; }
  zAt(x, y) { const i = this.cell(x, y); return i < 0 ? 0 : this.rz[i]; }
  nearestNode(x, y, filter) { let best = null, bd = 1e18; for (let R = 1; R <= 6 && !best; R += 2) { const cx = Math.floor(x / 256), cy = Math.floor(y / 256); for (let j = cy - R; j <= cy + R; j++) for (let i = cx - R; i <= cx + R; i++) { const b = this.nh.get(j * 1000 + i); if (b) for (const id of b) { const n = this.nodes[id]; if (!n.deg || !n.main || (filter && !filter(n))) continue; const d = (n.x - x) ** 2 + (n.y - y) ** 2; if (d < bd) { bd = d; best = n; } } } } return best; }
  nearestEdgePt(x, y, filter, maxR = 1500) { let best = null, bd = maxR * maxR; const cx = Math.floor(x / 512), cy = Math.floor(y / 512), R = Math.ceil(maxR / 512);
    for (let j = cy - R; j <= cy + R; j++) for (let i = cx - R; i <= cx + R; i++) { const b = this.eh.get(j * 1000 + i); if (b) for (const [id, k] of b) { const e = this.edges[id]; if (filter && !filter(e)) continue; const p = e.pts[k], d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < bd) { bd = d; best = { e, k }; } } } return best; }
  dirAt(e, k) { const a = e.pts[Math.max(0, k - 1)], b = e.pts[Math.min(e.pts.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }
  // a parking spot at the curb of the nearest street (right side), facing along the street
  curb(x, y, maxR = 1500) { const h = this.nearestEdgePt(x, y, e => e.cls !== 'hw' && e.cls !== 'ramp' && !this.isBridgeEdgePt(e), maxR); if (!h) return null; const { e, k } = h, [dx, dy] = this.dirAt(e, k), p = e.pts[k], off = CLS[e.cls].half - 20, s = ((x - p[0]) * -dy + (y - p[1]) * dx) >= 0 ? 1 : -1;
    return { x: p[0] - dy * off * s, y: p[1] + dx * off * s, a: Math.atan2(dy, dx) + (s < 0 ? Math.PI : 0), e }; }
  isBridgeEdgePt(e) { return false; }
  lampsNear(x, y, R) { const out = [], cx = Math.floor(x / 512), cy = Math.floor(y / 512), n = Math.ceil(R / 512); for (let j = cy - n; j <= cy + n; j++) for (let i = cx - n; i <= cx + n; i++) { const b = this.lh.get(j * 1000 + i); if (b) for (const l of b) if (Math.abs(l.x - x) < R && Math.abs(l.y - y) < R) out.push(l); } return out; }
  edgesIn(x0, y0, x1, y1) { const out = []; for (const e of this.edges) if (!e.dead && e.bb[2] >= x0 && e.bb[0] <= x1 && e.bb[3] >= y0 && e.bb[1] <= y1) out.push(e); return out; }
  other(e, id) { return e.a === id ? e.b : e.a; }
  // A* over the graph weighted by travel time; returns a dense polyline [[x,y]...] following the roads
  route(ax, ay, bx, by) {
    const s = this.nearestNode(ax, ay), g = this.nearestNode(bx, by); if (!s || !g) return null; if (s === g) return [[ax, ay], [s.x, s.y], [bx, by]];
    const N = this.nodes.length, gs = new Float64Array(N).fill(1e18), from = new Int32Array(N).fill(-1), via = new Int32Array(N).fill(-1), closed = new Uint8Array(N), open = [s.id], vmax = 2.4; gs[s.id] = 0;
    const h = id => Math.hypot(this.nodes[id].x - g.x, this.nodes[id].y - g.y) / vmax; let it = 0;
    while (open.length && it++ < 60000) { let bi = 0, bf = 1e18; for (let q = 0; q < open.length; q++) { const f = gs[open[q]] + h(open[q]); if (f < bf) { bf = f; bi = q; } } const k = open[bi]; open[bi] = open[open.length - 1]; open.pop(); if (k === g.id) break; if (closed[k]) continue; closed[k] = 1;
      for (const ei of this.nodes[k].e) { const e = this.edges[ei]; if (e.dead) continue; const n = this.other(e, k), c = gs[k] + e.len / CLS[e.cls].spd; if (c < gs[n]) { gs[n] = c; from[n] = k; via[n] = ei; open.push(n); } } }
    if (from[g.id] < 0) return null;
    const chain = []; for (let k = g.id; k !== s.id; k = from[k]) chain.push([via[k], from[k]]); chain.reverse();
    const out = [[ax, ay]]; for (const [ei, fromId] of chain) { const e = this.edges[ei], pts = e.a === fromId ? e.pts : e.pts.slice().reverse(); for (const p of pts) out.push(p); } out.push([bx, by]); return out;
  }
}
