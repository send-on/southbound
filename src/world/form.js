const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// ── hull form ──
export const LEN = { aft: -60, fwd: 66, hb: 10, draft: 5.4 };
export const stem = (y) => (y > 0 ? 63 + 3.4 * Math.pow(y / 10, 0.9) : 63 - 2.2 * (y / 5.4) ** 2);
export const trans = (y) => (y > 1 ? -60 : -60 + ((1 - y) / 6.4) ** 1.3 * 9);
export const sheer = (x) => 7.05 + 0.95 * ss(35, 40, x) + 1.5 * ss(47, 69, x) ** 1.3;
export const plan = (s, y) => { const d = 10 * (1 - Math.pow(clamp((s - 0.55) / 0.45), 2.5)) - 1.1 * clamp((0.25 - s) / 0.25) ** 2, w = 9.7 * (1 - Math.pow(clamp((s - 0.42) / 0.58), 1.95)) * (1 - 0.22 * clamp((0.22 - s) / 0.22) ** 1.6); if (y >= 0) return mix(w, d, Math.pow(clamp(y / 8.4), 1.25)); const u = Math.min(1, -y / 5.4); return w * Math.pow(Math.max(0, 1 - Math.pow(u, 2.6)), 0.5) * (1 - 0.12 * u); };
export const hullAt = (x, y) => { const a = trans(y), b = stem(y); return plan(clamp((x - a) / (b - a)), y); };
export const deckHalf = (x) => hullAt(x, 7.2);
export const FLOOR = { A: 7.18, B: 10.18, C: 13.18, D: 16.18 };
/** rounded-bow footprint polygon */
export const foot = (xa, xf, hb, nose, p = 2.3, ra = 1.2) => { const o = [], n = 22; const lim = (x) => Math.min(hb, deckHalf(x) - (hb > 9.5 ? 0.02 : 0)); for (let i = 0; i <= 4; i++) { const a = (i / 4) * Math.PI * 0.5; o.push([xa + ra - Math.cos(a) * ra, -(lim(xa) - ra + Math.sin(a) * ra)]); } for (let x = xa + 6; x < xf - nose - 2; x += 6) o.push([x, -lim(x)]); for (let i = 0; i <= n; i++) { const t = Math.sin((i / n) * Math.PI * 0.5), x = xf - nose + nose * t; o.push([x, -lim(xf - nose) * Math.pow(Math.max(0, 1 - Math.pow(t, p)), 1 / p)]); } const m = o.slice().reverse().map(([x, z]) => [x, -z]); m.shift(); return o.concat(m); };
