// The solid world: what people stand on, bump into and shoot at, all in the ship's own coordinates.
// Three kinds of solid (box, post, thin wall) and a list of floors, bucketed in a coarse grid so every query stays tiny.
import { hullAt } from '../world/form.js';
export const MOVE = 1, SHOT = 2, TOP = 4; // stops people, stops bullets and sight, can be stood on
const G = 4, X0 = -72, Z0 = -16, NX = 36, NZ = 8, clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export class World {
  constructor() { this.s = []; this.f = []; this.cell = Array.from({ length: NX * NZ }, () => []); this.stamp = 0; this.hit = { t: 0, nx: 0, ny: 0, nz: 0, k: 0 }; }
  put(o, x0, x1, z0, z1) { o.id = this.s.length; o.st = 0; this.s.push(o); const a = clamp(Math.floor((x0 - X0 - 0.5) / G), 0, NX - 1), b = clamp(Math.floor((x1 - X0 + 0.5) / G), 0, NX - 1), c = clamp(Math.floor((z0 - Z0 - 0.5) / G), 0, NZ - 1), d = clamp(Math.floor((z1 - Z0 + 0.5) / G), 0, NZ - 1); for (let i = a; i <= b; i++) for (let k = c; k <= d; k++) this.cell[k * NX + i].push(o); return o; }
  box(x0, x1, y0, y1, z0, z1, m = MOVE | SHOT | TOP) { if (x1 < x0) [x0, x1] = [x1, x0]; if (z1 < z0) [z0, z1] = [z1, z0]; return this.put({ k: 0, x0, x1, y0, y1, z0, z1, m }, x0, x1, z0, z1); }
  /** box given by its middle and size, standing on y */
  crate(x, z, y, w, h, d, m) { return this.box(x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2, m); }
  post(x, z, r, y0, y1, m = MOVE | SHOT | TOP) { return this.put({ k: 1, x, z, r, y0, y1, m }, x - r, x + r, z - r, z + r); }
  seg(ax, az, bx, bz, y0, y1, m = MOVE | SHOT) { const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1e-6; return this.put({ k: 2, ax, az, dx: dx / l, dz: dz / l, l, y0, y1, m }, Math.min(ax, bx), Math.max(ax, bx), Math.min(az, bz), Math.max(az, bz)); }
  path(p, y0, y1, m) { for (let i = 0; i < p.length - 1; i++) this.seg(p[i][0], p[i][1], p[i + 1][0], p[i + 1][1], y0, y1, m); }
  /** flat floor: inside(x,z), height, thickness below it (0 for none) */
  floor(inside, y, bb, thick = 0.34, nav = 1) { this.f.push({ inside, y, bb, thick, nav }); }
  ramp(r) { const dir = Math.sign(r.x1 - r.x0), k = (r.y1 - r.y0) / (r.x1 - r.x0), a = Math.min(r.x0, r.x1), b = Math.max(r.x0, r.x1); this.f.push({ ramp: 1, bb: [a, b, r.z0, r.z1], at: (x) => r.y0 + (clamp(x, a, b) - r.x0) * k, k, x0: r.x0, y: 0, yy: r.y0, thick: 0.3, nav: 1, dir }); }
  near(x, z) { return this.cell[clamp(Math.floor((z - Z0) / G), 0, NZ - 1) * NX + clamp(Math.floor((x - X0) / G), 0, NX - 1)]; }
  /** highest thing to stand on that is no higher than top; -99 when there is only sea */
  ground(x, z, top) {
    let g = -99; for (const f of this.f) { const b = f.bb; if (x < b[0] || x > b[1] || z < b[2] || z > b[3]) continue; const y = f.ramp ? f.at(x) : f.y; if (y > top || y <= g) continue; if (f.ramp || !f.inside || f.inside(x, z)) g = y; }
    for (const s of this.near(x, z)) { if (!(s.m & TOP) || s.y1 > top || s.y1 <= g) continue; if (s.k === 0 ? x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 : s.k === 1 && (x - s.x) ** 2 + (z - s.z) ** 2 < s.r * s.r) g = s.y1; } return g;
  }
  /** lowest ceiling above y */
  ceil(x, z, y) { let c = 99; for (const f of this.f) { if (!f.thick || f.ramp) continue; const b = f.bb, u = f.y - f.thick; if (u < y || u >= c || x < b[0] || x > b[1] || z < b[2] || z > b[3]) continue; if (!f.inside || f.inside(x, z)) c = u; } return c; }
  /** pushes a standing circle out of everything it overlaps; p is changed in place. Returns true when something was touched. */
  push(p, r, y, h) {
    let hit = false; const lo = y + 0.4, hi = y + h; for (let it = 0; it < 2; it++) for (const s of this.near(p.x, p.z)) {
      if (!(s.m & MOVE) || s.y1 <= lo || s.y0 >= hi) continue;
      if (s.k === 0) { const cx = clamp(p.x, s.x0, s.x1), cz = clamp(p.z, s.z0, s.z1), dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz; if (d2 >= r * r) continue; hit = true; if (d2 > 1e-8) { const d = Math.sqrt(d2), k = r / d; p.x = cx + dx * k; p.z = cz + dz * k; } else { const a = p.x - s.x0, b = s.x1 - p.x, c = p.z - s.z0, e = s.z1 - p.z, m = Math.min(a, b, c, e); if (m === a) p.x = s.x0 - r; else if (m === b) p.x = s.x1 + r; else if (m === c) p.z = s.z0 - r; else p.z = s.z1 + r; } }
      else if (s.k === 1) { const dx = p.x - s.x, dz = p.z - s.z, R = r + s.r, d2 = dx * dx + dz * dz; if (d2 >= R * R) continue; hit = true; const d = Math.sqrt(d2) || 1e-4; p.x = s.x + (dx / d) * R; p.z = s.z + (dz / d) * R; }
      else { const ex = p.x - s.ax, ez = p.z - s.az, u = clamp(ex * s.dx + ez * s.dz, 0, s.l), dx = ex - s.dx * u, dz = ez - s.dz * u, R = r + 0.05, d2 = dx * dx + dz * dz; if (d2 >= R * R) continue; hit = true; const d = Math.sqrt(d2) || 1e-4; p.x = s.ax + s.dx * u + (dx / d) * R; p.z = s.az + s.dz * u + (dz / d) * R; }
    } return hit;
  }
  /** is there room to stand here? */
  free(x, z, y, r, h = 1.6) { const lo = y + 0.42, hi = y + h; for (const s of this.near(x, z)) { if (!(s.m & MOVE) || s.y1 <= lo || s.y0 >= hi) continue; if (s.k === 0) { const dx = x - clamp(x, s.x0, s.x1), dz = z - clamp(z, s.z0, s.z1); if (dx * dx + dz * dz < r * r) return false; } else if (s.k === 1) { if ((x - s.x) ** 2 + (z - s.z) ** 2 < (r + s.r) ** 2) return false; } else { const ex = x - s.ax, ez = z - s.az, u = clamp(ex * s.dx + ez * s.dz, 0, s.l), dx = ex - s.dx * u, dz = ez - s.dz * u; if (dx * dx + dz * dz < (r + 0.05) ** 2) return false; } } return true; }
  /** distance to the first solid along a ray (unit direction), at most max. this.hit carries the surface it met */
  ray(ox, oy, oz, dx, dy, dz, max, mask = SHOT) {
    const H = this.hit, st = ++this.stamp; let best = max; H.k = 0; H.nx = H.ny = H.nz = 0;
    const test = (s) => {
      if (s.st === st || !(s.m & mask)) return; s.st = st;
      if (s.k === 0) { let t0 = 0, t1 = best, nx = 0, ny = 0, nz = 0; if (Math.abs(dx) < 1e-9) { if (ox < s.x0 || ox > s.x1) return; } else { let a = (s.x0 - ox) / dx, b = (s.x1 - ox) / dx, n = -1; if (a > b) { const q = a; a = b; b = q; n = 1; } if (a > t0) { t0 = a; nx = n; ny = nz = 0; } if (b < t1) t1 = b; if (t0 > t1) return; } if (Math.abs(dy) < 1e-9) { if (oy < s.y0 || oy > s.y1) return; } else { let a = (s.y0 - oy) / dy, b = (s.y1 - oy) / dy, n = -1; if (a > b) { const q = a; a = b; b = q; n = 1; } if (a > t0) { t0 = a; ny = n; nx = nz = 0; } if (b < t1) t1 = b; if (t0 > t1) return; } if (Math.abs(dz) < 1e-9) { if (oz < s.z0 || oz > s.z1) return; } else { let a = (s.z0 - oz) / dz, b = (s.z1 - oz) / dz, n = -1; if (a > b) { const q = a; a = b; b = q; n = 1; } if (a > t0) { t0 = a; nz = n; nx = ny = 0; } if (b < t1) t1 = b; if (t0 > t1) return; } if (t0 <= 0 || t0 >= best) return; best = t0; H.nx = nx; H.ny = ny; H.nz = nz; H.k = 1; }
      else if (s.k === 1) { const ex = ox - s.x, ez = oz - s.z, a = dx * dx + dz * dz; if (a < 1e-9) return; const b = ex * dx + ez * dz, c = ex * ex + ez * ez - s.r * s.r, q = b * b - a * c; if (q < 0) return; const t = (-b - Math.sqrt(q)) / a; if (t <= 0 || t >= best) return; const y = oy + dy * t; if (y < s.y0 || y > s.y1) return; best = t; H.nx = (ex + dx * t) / s.r; H.nz = (ez + dz * t) / s.r; H.ny = 0; H.k = 1; }
      else { const nx = -s.dz, nz = s.dx, dn = dx * nx + dz * nz; if (Math.abs(dn) < 1e-9) return; const t = -((ox - s.ax) * nx + (oz - s.az) * nz) / dn; if (t <= 0.001 || t >= best) return; const u = (ox + dx * t - s.ax) * s.dx + (oz + dz * t - s.az) * s.dz; if (u < 0 || u > s.l) return; const y = oy + dy * t; if (y < s.y0 || y > s.y1) return; best = t; const g = dn > 0 ? -1 : 1; H.nx = nx * g; H.nz = nz * g; H.ny = 0; H.k = 1; }
    };
    // walk the grid
    let cx = Math.floor((ox - X0) / G), cz = Math.floor((oz - Z0) / G); const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, ix = Math.abs(dx) > 1e-9 ? 1 / Math.abs(dx) : 1e9, iz = Math.abs(dz) > 1e-9 ? 1 / Math.abs(dz) : 1e9; let tx = (dx > 0 ? X0 + (cx + 1) * G - ox : ox - (X0 + cx * G)) * ix, tz = (dz > 0 ? Z0 + (cz + 1) * G - oz : oz - (Z0 + cz * G)) * iz;
    for (let n = 0, t = 0; n < 60 && t < best; n++) { if (cx >= 0 && cx < NX && cz >= 0 && cz < NZ) for (const s of this.cell[cz * NX + cx]) test(s); if (tx < tz) { t = tx; tx += G * ix; cx += sx; } else { t = tz; tz += G * iz; cz += sz; } }
    for (const f of this.f) { if (f.ramp) { const y0 = f.yy + (ox - f.x0) * f.k, den = dy - dx * f.k; if (Math.abs(den) < 1e-6) continue; const t = (y0 - oy) / den; if (t <= 0.01 || t >= best) continue; const x = ox + dx * t, z = oz + dz * t, b = f.bb; if (x < b[0] || x > b[1] || z < b[2] || z > b[3]) continue; best = t; H.nx = H.nz = 0; H.ny = den < 0 ? 1 : -1; H.k = 2; continue; }
      if (Math.abs(dy) < 1e-6) continue; const Y = dy < 0 ? f.y : f.y - f.thick, t = (Y - oy) / dy; if (t <= 0 || t >= best) continue; const x = ox + dx * t, z = oz + dz * t, b = f.bb; if (x < b[0] || x > b[1] || z < b[2] || z > b[3] || (f.inside && !f.inside(x, z))) continue; best = t; H.nx = H.nz = 0; H.ny = dy < 0 ? 1 : -1; H.k = 2; }
    if (dy < 0) { const t = -oy / dy; if (t > 0 && t < best) { best = t; H.nx = H.nz = 0; H.ny = 1; H.k = 3; } }
    H.t = best; return best;
  }
  sees(a, b, ya = 1.5, yb = 1.2) { const dx = b.x - a.x, dy = b.y + yb - a.y - ya, dz = b.z - a.z, l = Math.hypot(dx, dy, dz); return l < 0.3 || this.ray(a.x, a.y + ya, a.z, dx / l, dy / l, dz / l, l - 0.2) >= l - 0.21; }
}
/** point in polygon */
export const inPoly = (P) => { const n = P.length, X = P.map((p) => p[0]), Z = P.map((p) => p[1]); return (x, z) => { let c = false; for (let i = 0, j = n - 1; i < n; j = i++) if (Z[i] > z !== Z[j] > z && x < ((X[j] - X[i]) * (z - Z[i])) / (Z[j] - Z[i]) + X[i]) c = !c; return c; }; };
export const bounds = (P) => [Math.min(...P.map((p) => p[0])), Math.max(...P.map((p) => p[0])), Math.min(...P.map((p) => p[1])), Math.max(...P.map((p) => p[1]))];

// ───────── finding a way round
const C = 0.7, GX = 188, GZ = 32, OX = -68.2, OZ = -11.2; // grid origin and size
/** A walkable grid on every deck joined by the stairs, searched a little each frame. */
export class Nav {
  constructor(W) {
    const col = Array.from({ length: GX * GZ }, () => []), N = (this.n = []); this.col = col;
    for (let k = 0; k < GZ; k++) for (let i = 0; i < GX; i++) { const x = OX + i * C, z = OZ + k * C, ys = []; for (const f of W.f) { if (!f.nav) continue; const b = f.bb; if (x < b[0] || x > b[1] || z < b[2] || z > b[3]) continue; const y = f.ramp ? f.at(x) : f.y; if (f.ramp || !f.inside || f.inside(x, z)) ys.push([y, f.ramp ? 1 : 0]); } for (const [y, r] of ys) { if (ys.some(([q]) => q > y + 0.01 && q < y + 0.5)) continue; if (!W.free(x, z, y, 0.3)) continue; col[k * GX + i].push(N.length); N.push({ x, y, z, r, e: [] }); } }
    const D = [[1, 0], [0, 1], [1, 1], [1, -1]]; for (let k = 0; k < GZ; k++) for (let i = 0; i < GX; i++) for (const a of col[k * GX + i]) for (const [u, v] of D) { const i2 = i + u, k2 = k + v; if (i2 >= GX || k2 < 0 || k2 >= GZ) continue; for (const b of col[k2 * GX + i2]) { const A = N[a], B = N[b], dy = Math.abs(A.y - B.y); if (dy > (A.r || B.r ? 0.95 : 0.7)) continue; let ok = true; for (const t of [0.33, 0.67]) { const x = A.x + (B.x - A.x) * t, z = A.z + (B.z - A.z) * t, y = A.y + (B.y - A.y) * t; if (!W.free(x, z, Math.max(y, W.ground(x, z, y + 0.6)), 0.27)) { ok = false; break; } } if (!ok) continue; const c = Math.hypot(u, v) * C + dy; A.e.push(b, c); B.e.push(a, c); } }
    // keep the biggest connected piece
    const comp = new Int32Array(N.length).fill(-1); let best = 0, bc = 0, c = 0; for (let i = 0; i < N.length; i++) { if (comp[i] >= 0) continue; const q = [i]; comp[i] = c; let n = 0; while (q.length) { const a = q.pop(); n++; for (let e = 0; e < N[a].e.length; e += 2) if (comp[N[a].e[e]] < 0) { comp[N[a].e[e]] = c; q.push(N[a].e[e]); } } if (n > best) { best = n; bc = c; } c++; } this.main = comp; this.mc = bc; this.size = best; this.comps = c;
    this.g = new Float32Array(N.length); this.from = new Int32Array(N.length); this.st = new Int32Array(N.length); this.done = new Uint8Array(N.length); this.run = 0; this.jobs = []; this.W = W;
  }
  /** the same map for another match, with its own queue and workings */
  fork() { const o = Object.create(this), n = this.n.length; o.g = new Float32Array(n); o.from = new Int32Array(n); o.st = new Int32Array(n); o.done = new Uint8Array(n); o.run = 0; o.jobs = []; return o; }
  /** nearest reachable node to a place */
  at(x, y, z) { const i0 = Math.round((x - OX) / C), k0 = Math.round((z - OZ) / C); let b = -1, bd = 1e9; for (let R = 0; R < 6 && b < 0; R++) for (let k = k0 - R; k <= k0 + R; k++) for (let i = i0 - R; i <= i0 + R; i++) { if (i < 0 || k < 0 || i >= GX || k >= GZ || (Math.abs(i - i0) < R && Math.abs(k - k0) < R)) continue; for (const n of this.col[k * GX + i]) { if (this.main[n] !== this.mc) continue; const N = this.n[n], d = Math.hypot(N.x - x, N.z - z) + Math.abs(N.y - y) * 3; if (Math.abs(N.y - y) < 1.4 && d < bd) { bd = d; b = n; } } } return b; }
  any(rnd = Math.random) { for (;;) { const i = (rnd() * this.n.length) | 0; if (this.main[i] === this.mc) return this.n[i]; } }
  /** asks for a route; the callback gets an array of points, or null */
  ask(a, b, cb) { const s = this.at(a.x, a.y, a.z), t = this.at(b.x, b.y, b.z); if (s < 0 || t < 0) { cb(null); return null; } const j = { s, t, cb, h: null, id: 0 }; this.jobs.push(j); return j; }
  drop(j) { const i = this.jobs.indexOf(j); if (i >= 0) this.jobs.splice(i, 1); }
  /** spends a fixed amount of work on the queue */
  tick(work = 900) {
    while (work > 0 && this.jobs.length) {
      const j = this.jobs[0], N = this.n, T = N[j.t], { g, from, st, done } = this, est = (n) => Math.hypot(N[n].x - T.x, N[n].z - T.z) + Math.abs(N[n].y - T.y) * 2;
      if (!j.h) { j.id = ++this.run; j.h = [j.s]; j.f = [est(j.s)]; g[j.s] = 0; from[j.s] = -1; st[j.s] = j.id; done[j.s] = 0; }
      const { h, f } = j; let end = false; while (work-- > 0 && h.length) {
        const a = h[0], lh = h.pop(), lf = f.pop(); if (h.length) { let i = 0; const n = h.length; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && f[c + 1] < f[c]) c++; if (f[c] >= lf) break; h[i] = h[c]; f[i] = f[c]; i = c; } h[i] = lh; f[i] = lf; }
        if (a === j.t) { end = true; break; } if (done[a]) continue; done[a] = 1; const E = N[a].e; for (let e = 0; e < E.length; e += 2) { const b = E[e]; if (st[b] !== j.id) { st[b] = j.id; g[b] = 1e9; done[b] = 0; } if (done[b]) continue; const c = g[a] + E[e + 1]; if (c < g[b]) { g[b] = c; from[b] = a; const F = c + est(b) * 1.15; let i = h.length; h.push(b); f.push(F); while (i > 0) { const p = (i - 1) >> 1; if (f[p] <= F) break; h[i] = h[p]; f[i] = f[p]; i = p; } h[i] = b; f[i] = F; } }
      }
      if (end) { const p = []; for (let n = j.t; n >= 0; n = from[n]) p.push(N[n]); p.reverse(); this.jobs.shift(); j.cb(this.smooth(p)); } else if (!h.length) { this.jobs.shift(); j.cb(null); }
    }
  }
  /** walks straight wherever nothing is in the way */
  smooth(p) { if (p.length < 3) return p.map((n) => ({ x: n.x, y: n.y, z: n.z })); const o = [p[0]]; let i = 0; while (i < p.length - 1) { let k = i + 1; for (let q = Math.min(p.length - 1, i + 14); q > i + 1; q--) if (this.clear(p[i], p[q])) { k = q; break; } o.push(p[k]); i = k; } return o.map((n) => ({ x: n.x, y: n.y, z: n.z })); }
  clear(a, b) { if (Math.abs(a.y - b.y) > 0.05) return false; const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.3); for (let i = 1; i < n; i++) { const t = i / n, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; if (!this.W.free(x, z, a.y, 0.3) || Math.abs(this.W.ground(x, z, a.y + 0.3) - a.y) > 0.12) return false; } return true; }
}
/** the outside of the ship at the waterline, for swimmers */
export const keel = (x) => (x < -60 || x > 62 ? 0 : hullAt(x, 0.4));
