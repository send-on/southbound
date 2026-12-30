// Small deterministic noise toolkit used by the offline bakes.
export function rng(seed = 1) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const P = new Uint8Array(1024), r = rng(90210);
{ const a = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 1024; i++) P[i] = a[i & 255]; }
const G2 = new Float64Array(512), G3 = new Float64Array(768);
for (let i = 0; i < 256; i++) { const a = r() * Math.PI * 2; G2[i * 2] = Math.cos(a) * 1.42; G2[i * 2 + 1] = Math.sin(a) * 1.42; const z = r() * 2 - 1, b = r() * Math.PI * 2, s = Math.sqrt(1 - z * z); G3[i * 3] = Math.cos(b) * s * 1.6; G3[i * 3 + 1] = Math.sin(b) * s * 1.6; G3[i * 3 + 2] = z * 1.6; }
const F = (t) => t * t * t * (t * (t * 6 - 15) + 10);
export function n2(x, y) { const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, xi = X & 255, yi = Y & 255; const u = F(fx), v = F(fy);
  const g = (i, dx, dy) => G2[i * 2] * dx + G2[i * 2 + 1] * dy; const A = P[xi] + yi, B = P[xi + 1] + yi;
  const a = g(P[A], fx, fy), b = g(P[B], fx - 1, fy), c = g(P[A + 1], fx, fy - 1), d = g(P[B + 1], fx - 1, fy - 1);
  return a + u * (b - a) + v * (c + u * (d - c) - a - u * (b - a)); }
export function n3(x, y, z, per = 0) { let X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); const fx = x - X, fy = y - Y, fz = z - Z; let X1 = X + 1, Y1 = Y + 1, Z1 = Z + 1;
  if (per) { const m = (a) => ((a % per) + per) % per; X = m(X); Y = m(Y); Z = m(Z); X1 = m(X1); Y1 = m(Y1); Z1 = m(Z1); }
  X &= 255; Y &= 255; Z &= 255; X1 &= 255; Y1 &= 255; Z1 &= 255; const u = F(fx), v = F(fy), w = F(fz);
  const h = (a, b, c, dx, dy, dz) => { const i = P[P[P[a] + b] + c] * 3; return G3[i] * dx + G3[i + 1] * dy + G3[i + 2] * dz; }; const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(h(X, Y, Z, fx, fy, fz), h(X1, Y, Z, fx - 1, fy, fz), u), L(h(X, Y1, Z, fx, fy - 1, fz), h(X1, Y1, Z, fx - 1, fy - 1, fz), u), v), L(L(h(X, Y, Z1, fx, fy, fz - 1), h(X1, Y, Z1, fx - 1, fy, fz - 1), u), L(h(X, Y1, Z1, fx, fy - 1, fz - 1), h(X1, Y1, Z1, fx - 1, fy - 1, fz - 1), u), v), w); }
export function fbm2(x, y, o = 5, g = 0.5, l = 2.03) { let a = 1, s = 0, n = 0; for (let i = 0; i < o; i++) { s += a * n2(x, y); n += a; a *= g; const t = x * 0.8 - y * 0.6; y = (x * 0.6 + y * 0.8) * l + 17.3; x = t * l + 5.1; } return s / n; }
export function fbm3(x, y, z, o = 4, g = 0.5) { let a = 1, s = 0, n = 0; for (let i = 0; i < o; i++) { s += a * n3(x, y, z); n += a; a *= g; x = x * 2.02 + 7.7; y = y * 2.02 + 3.1; z = z * 2.02 + 11.9; } return s / n; }
export function worley3(x, y, z, per) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let m = 9; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const w = (a) => ((a % per) + per) % per; const h = P[P[P[w(X + i)] + w(Y + j)] + w(Z + k)]; const px = X + i + P[h] / 255, py = Y + j + P[h + 1] / 255, pz = Z + k + P[h + 2] / 255; const d = (px - x) ** 2 + (py - y) ** 2 + (pz - z) ** 2; if (d < m) m = d; } return Math.sqrt(m); }
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)); export const mix = (a, b, t) => a + (b - a) * t; export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
