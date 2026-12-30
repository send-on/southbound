// Builds the island and the channel walls, then lets water and frost carve them.
import fs from 'fs'; import zlib from 'zlib';
import { n2, fbm2, rng, clamp, mix, ss } from './noise.mjs';
import { nearest, WORLD, BEACH } from '../src/world/route.js';
const N = 1024, C = WORLD / N, H = new Float32Array(N * N), S = new Float32Array(N * N), ICE = new Float32Array(N * N), DEP = new Float32Array(N * N);
const ridged = (x, y, o) => { let a = 1, s = 0, n = 0, w = 1; for (let i = 0; i < o; i++) { let v = 1 - Math.abs(n2(x, y)) * 1.35; v = Math.max(0, v); v *= v; v *= w; w = clamp(v * 1.7); s += v * a; n += a; a *= 0.5; const t = x * 0.8 - y * 0.6; y = (x * 0.6 + y * 0.8) * 2.03 + 9.2; x = t * 2.03 + 3.7; } return s / n; };
console.time('shape');
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const x = (i + 0.5) * C - WORLD / 2, z = (j + 0.5) * C - WORLD / 2, k = j * N + i, r = nearest(x, z);
  const wob = fbm2(x / 760 + 5, z / 760 + 2, 6, 0.56) * 620 + fbm2(x / 90 + 40, z / 90, 3) * 30;
  let s = r.d - r.hw + wob * clamp(r.hw / 420, 0.42, 1) + 20; s = Math.min(s, (r.d - r.hw * 0.62) * 1.0);
  s = Math.min(s, x + 2950 + fbm2(x / 800 + 9, z / 800, 3) * 420);
  // the landing site: a low, rounded point on the island's west shore
  const db = Math.hypot(x - BEACH.x, (z - BEACH.z) * 0.8) + fbm2(x / 110, z / 110, 3) * 46, sb = BEACH.r - db; s = Math.max(s, sb);
  S[k] = s;
  if (s < 0) { H[k] = Math.max(-70, s * 0.42 + fbm2(x / 60, z / 60, 3) * 4 - 1.5); continue; }
  const wx = x + fbm2(x / 700 + 3, z / 700, 3) * 260, wz = z + fbm2(x / 700, z / 700 + 8, 3) * 260;
  const env = 1 - Math.exp(-Math.pow(s / 330, 1.25)), glac = ss(0.02, 0.3, fbm2(x / 1150 + 21, z / 1150 + 4, 3) + 0.06);
  let m = Math.pow(ridged(wx / 1500 + 2.2, wz / 1500 + 7.1, 7), 1.3) * 1280 * (0.8 + 0.45 * fbm2(x / 2100, z / 2100 + 30, 2));
  m *= env * mix(1, 0.24, glac); const cl = mix(10, 44, ss(-0.25, 0.45, fbm2(x / 330 + 70, z / 330, 3))) * mix(0.55, 1.15, glac);
  let h = ss(-2, 14, s) * cl + m + s * 0.06;
  // crevasse steps on the glaciers
  const crev = Math.abs(n2(x / 34 + fbm2(x / 160, z / 160, 2) * 3, z / 90)); h -= glac * ss(0.16, 0, crev) * 9 * ss(20, 90, s) * ss(700, 200, h);
  const gentle = 0.5 + Math.max(0, s) * 0.045 + fbm2(x / 42, z / 42, 3) * 1.4 * ss(0, 50, s), bw = ss(-10, 70, sb); h = mix(h, Math.min(h, gentle) , bw);
  H[k] = h; ICE[k] = clamp(ss(70, 0, s) + glac * 0.9) * (1 - bw);
}
console.timeEnd('shape'); console.time('erode');
{ // droplet erosion in cell units
  const R = rng(7), h = H, E = 520000, brush = []; const rad = 2; let tot = 0; for (let y = -rad; y <= rad; y++) for (let x = -rad; x <= rad; x++) { const d = Math.hypot(x, y); if (d <= rad) { const w = 1 - d / (rad + 0.5); brush.push([y * N + x, w]); tot += w; } } brush.forEach((b) => (b[1] /= tot));
  for (let i = 0; i < h.length; i++) h[i] /= C;
  for (let e = 0; e < E; e++) { let px = R() * (N - 9) + 4, py = R() * (N - 9) + 4, dx = 0, dy = 0, sp = 1, w = 1, sed = 0; const s0 = S[(py | 0) * N + (px | 0)]; if (s0 < 60) continue;
    for (let l = 0; l < 46; l++) { const cx = px | 0, cy = py | 0, u = px - cx, v = py - cy, k = cy * N + cx; const a = h[k], b = h[k + 1], c = h[k + N], d = h[k + N + 1]; const gx = (b - a) * (1 - v) + (d - c) * v, gy = (c - a) * (1 - u) + (d - b) * u, H0 = a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
      dx = dx * 0.08 - gx * 0.92; dy = dy * 0.08 - gy * 0.92; const q = Math.hypot(dx, dy); if (q < 1e-6) break; dx /= q; dy /= q; px += dx; py += dy; if (px < 4 || py < 4 || px > N - 5 || py > N - 5) break; const n = (py | 0) * N + (px | 0); if (S[n] < 24) break;
      const U = px - (px | 0), V = py - (py | 0), H1 = h[n] * (1 - U) * (1 - V) + h[n + 1] * U * (1 - V) + h[n + N] * (1 - U) * V + h[n + N + 1] * U * V, dh = H1 - H0, cap = Math.max(-dh * sp * w * 5, 0.01);
      if (sed > cap || dh > 0) { const dep = dh > 0 ? Math.min(dh, sed) : (sed - cap) * 0.3; sed -= dep; h[k] += dep * (1 - u) * (1 - v); h[k + 1] += dep * u * (1 - v); h[k + N] += dep * (1 - u) * v; h[k + N + 1] += dep * u * v; DEP[k] += dep; } else { const er = Math.min((cap - sed) * 0.3, -dh); for (const [o, bw] of brush) h[k + o] -= er * bw; sed += er; DEP[k] -= er * 0.6; }
      sp = Math.sqrt(Math.max(0, sp * sp - dh * 4)); w *= 0.985; } }
  for (let i = 0; i < h.length; i++) h[i] *= C;
  // frost: slump anything steeper than rock can hold
  for (let it = 0; it < 14; it++) for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const k = y * N + x; if (S[k] < 30) continue; let lo = 0, ln = k; for (const o of [1, -1, N, -N]) { const d = h[k] - h[k + o]; if (d > lo) { lo = d; ln = k + o; } } const T = C * 1.75; if (lo > T && S[ln] > 20) { const m = (lo - T) * 0.28; h[k] -= m; h[ln] += m; DEP[ln] += m * 0.05; } }
}
// crags: jagged small-scale rock where the wind keeps snow off
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = y * N + x; if (S[k] < 40) continue; const gx = H[k] - H[Math.min(N * N - 1, k + 1)], gz = H[k] - H[Math.min(N * N - 1, k + N)], sl = Math.hypot(gx, gz) / C; const r = 1 - Math.abs(n2(x / 9.3 + fbm2(x / 20, y / 20, 2), y / 9.3)) * 2, r2 = 1 - Math.abs(n2(x / 4.1 + 30, y / 4.1)) * 2; H[k] += (r * 15 + r2 * 7) * ss(0.45, 1.5, sl) * ss(40, 160, S[k]); }
  { const T = H.slice(); for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const k = y * N + x; if (S[k] > 24) H[k] = T[k] * 0.44 + (T[k - 1] + T[k + 1] + T[k - N] + T[k + N]) * 0.1 + (T[k - 1 - N] + T[k + 1 - N] + T[k - 1 + N] + T[k + 1 + N]) * 0.04; } }
console.timeEnd('erode'); console.time('ao');
const AO = new Uint8Array(N * N); { const D = 12, dirs = [...Array(D).keys()].map((i) => [Math.cos((i / D) * 6.2832), Math.sin((i / D) * 6.2832)]), st = [1, 2, 3, 5, 8, 12, 18, 27, 40]; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = y * N + x, h0 = Math.max(0, H[k]); let s = 0; for (const [a, b] of dirs) { let m = 0; for (const t of st) { const X = Math.round(x + a * t), Y = Math.round(y + b * t); if (X < 0 || Y < 0 || X >= N || Y >= N) break; const q = (H[Y * N + X] - h0) / (t * C); if (q > m) m = q; } s += 1 - m / Math.sqrt(1 + m * m); } AO[k] = clamp(s / D) * 255; } }
console.timeEnd('ao');
let mx = 0; for (const v of H) mx = Math.max(mx, v); console.log('max height', mx);
const h16 = new Uint16Array(N * N), M = new Uint8Array(N * N * 4); for (let k = 0; k < N * N; k++) { h16[k] = clamp((H[k] + 100) / 1500) * 65535; M[k * 4] = AO[k]; M[k * 4 + 1] = clamp(0.5 + DEP[k] * 0.55) * 255; M[k * 4 + 2] = clamp(ICE[k]) * 255; M[k * 4 + 3] = clamp(0.5 + S[k] / 400) * 255; }
fs.mkdirSync('.bake', { recursive: true }); fs.writeFileSync('.bake/height.bin', Buffer.from(h16.buffer)); fs.writeFileSync('.bake/mask.bin', M);
// preview
const W = N, img = Buffer.alloc((W * 3 + 1) * W); for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const k = y * N + x, l = clamp(0.55 + (H[k] - H[Math.max(0, k - 1 - N)]) / 22), o = y * (W * 3 + 1) + 1 + x * 3; const c = H[k] < 0 ? [20 + H[k] * 0.2, 60 + H[k] * 0.4, 90 + H[k] * 0.4] : [l * 230, l * 235, l * 245]; for (let q = 0; q < 3; q++) img[o + q] = clamp(c[q], 0, 255); }
const crc = (b) => { let c = ~0; for (const v of b) { c ^= v; for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; }; const ch = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), e = Buffer.alloc(4); l.writeUInt32BE(d.length); e.writeUInt32BE(crc(b)); return Buffer.concat([l, b, e]); }; const ih = Buffer.alloc(13); ih.writeUInt32BE(W, 0); ih.writeUInt32BE(W, 4); ih[8] = 8; ih[9] = 2;
fs.writeFileSync('.bake/map.png', Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', ih), ch('IDAT', zlib.deflateSync(img)), ch('IEND', Buffer.alloc(0))]));
