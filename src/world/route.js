// The voyage: one closed loop of navigable water around a mountainous island.
// Shared by the offline terrain bake and the running game. Units are metres, +x east, +z south.
export const WORLD = 8192;
export const STOPS = [
  [-2350, 700, 640], [-1950, 1500, 520], [-1050, 2050, 330], [0, 2200, 215], [950, 2050, 165], [1720, 1500, 150], [2080, 640, 185],
  [2120, -340, 330], [1750, -1250, 520], [950, -1850, 600], [0, -2020, 480], [-1000, -1820, 420], [-1850, -1150, 560], [-2350, -250, 680],
];
export const BEACH = { x: -1560, z: 330, r: 250 };
const N = STOPS.length, S = 1400;
const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
export const PTS = new Float32Array(S * 4); // x, z, halfWidth, cumulative length
let len = 0;
for (let i = 0; i < S; i++) {
  const u = (i / S) * N, k = Math.floor(u), t = u - k, p = [-1, 0, 1, 2].map((o) => STOPS[(k + o + N) % N]);
  for (let c = 0; c < 3; c++) PTS[i * 4 + c] = cr(p[0][c], p[1][c], p[2][c], p[3][c], t);
  if (i) len += Math.hypot(PTS[i * 4] - PTS[i * 4 - 4], PTS[i * 4 + 1] - PTS[i * 4 - 3]);
  PTS[i * 4 + 3] = len;
}
export const LENGTH = len + Math.hypot(PTS[0] - PTS[S * 4 - 4], PTS[1] - PTS[S * 4 - 3]);
/** nearest point on the route: {i, d, s, hw} */
export function nearest(x, z) {
  let b = 1e18, bi = 0;
  for (let i = 0; i < S; i += 4) { const dx = PTS[i * 4] - x, dz = PTS[i * 4 + 1] - z, d = dx * dx + dz * dz; if (d < b) { b = d; bi = i; } }
  for (let j = bi - 4; j <= bi + 4; j++) { const i = (j + S) % S, dx = PTS[i * 4] - x, dz = PTS[i * 4 + 1] - z, d = dx * dx + dz * dz; if (d < b) { b = d; bi = i; } }
  return { i: bi, d: Math.sqrt(b), s: PTS[bi * 4 + 3], hw: PTS[bi * 4 + 2] };
}
/** position + heading at arc length s */
export function at(s) {
  s = ((s % LENGTH) + LENGTH) % LENGTH; let lo = 0, hi = S - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (PTS[m * 4 + 3] <= s) lo = m; else hi = m - 1; }
  const n = (lo + 1) % S, a = PTS[lo * 4 + 3], b = n ? PTS[n * 4 + 3] : LENGTH, t = (s - a) / Math.max(1e-3, b - a);
  const x = PTS[lo * 4] + (PTS[n * 4] - PTS[lo * 4]) * t, z = PTS[lo * 4 + 1] + (PTS[n * 4 + 1] - PTS[lo * 4 + 1]) * t;
  return { x, z, hx: (PTS[n * 4] - PTS[lo * 4]) / Math.max(1e-3, b - a), hz: (PTS[n * 4 + 1] - PTS[lo * 4 + 1]) / Math.max(1e-3, b - a), hw: PTS[lo * 4 + 2] };
}
