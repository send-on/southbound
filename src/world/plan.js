import { FLOOR, foot, deckHalf, hullAt } from './form.js';
// The ship as somewhere to run around in: where the doors, stairwells and railing gaps are.
// Shared by the modeller (which cuts the openings) and by the walls that people and bullets run into.
const mix = (a, b, t) => a + (b - a) * t;
export const LEVELS = [
  { id: 'A', y: 7, xa: -46, xf: 40, hb: 9.98, nose: 13, in: 1.9 }, { id: 'B', y: 10, xa: -40.5, xf: 37.2, hb: 9.98, nose: 13, in: 1.9 },
  { id: 'C', y: 13, xa: -34, xf: 34.6, hb: 9.98, nose: 13, in: 1.9 }, { id: 'D', y: 16, xa: -33, xf: 30.5, hb: 9.2, nose: 13.5, in: 1.9 },
];
export const VOID = { x0: -7, x1: 1, z: 2.4 };
/** openings through each deck, as [x0,x1,z0,z1] */
export const HOLES = { B: [[-7, 1, -2.4, 2.4]], C: [[-7, 1, -2.4, 2.4]], D: [[-6.5, 0.2, 5.6, 7.2], [-6.5, 0.2, -7.2, -5.6]] };
/** stairs rise from (x0,y0) to (x1,y1) between z0 and z1. grand: carpeted flights in the atrium */
export const STAIRS = [
  { x0: -7, y0: FLOOR.A, x1: 1, y1: FLOOR.B, z0: -2.3, z1: -0.25, grand: 1 }, { x0: 1, y0: FLOOR.B, x1: -7, y1: FLOOR.C, z0: 0.25, z1: 2.3, grand: 1 },
  { x0: 0.2, y0: FLOOR.C, x1: -6.5, y1: FLOOR.D, z0: 5.65, z1: 7.15 }, { x0: 0.2, y0: FLOOR.C, x1: -6.5, y1: FLOOR.D, z0: -7.15, z1: -5.65 },
  { x0: -46.4, y0: FLOOR.A, x1: -40.1, y1: FLOOR.B, z0: -9.5, z1: -8.15, out: 1 },
  { x0: -40.1, y0: FLOOR.B, x1: -33.4, y1: FLOOR.C, z0: 8.2, z1: 9.6, out: 1 }, { x0: -40.1, y0: FLOOR.B, x1: -33.4, y1: FLOOR.C, z0: -9.6, z1: -8.2, out: 1 },
  { x0: -65.9, y0: 1.32, x1: -59.7, y1: FLOOR.A, z0: 6.55, z1: 7.85, out: 1 }, { x0: -65.9, y0: 1.32, x1: -59.7, y1: FLOOR.A, z0: -7.85, z1: -6.55, out: 1 },
];
/** cabins on deck 5: [x0,x1,side] */
export const CABINS = [[-35.1, -26.7, 1], [-26.7, -18.3, 1], [-18.3, -9.9, 1], [-35.1, -26.7, -1], [-26.7, -18.3, -1], [-18.3, -9.9, -1], [4.15, 12.65, -1], [12.65, 20.2, 1], [12.65, 20.2, -1], [20.2, 27.9, 1], [20.2, 27.9, -1]];
/** doorways in the outer walls: [level, x, z, half width along the wall] */
export const DOORS = [
  ['A', -42.6, 0, 1.5], ['A', 36.8, 0, 1.3], ['A', -0.5, 8, 1.4], ['A', -0.5, -8, 1.4], ['A', 17, 8, 1.4], ['A', 17, -8, 1.4], ['A', -30, 8, 1.4], ['A', -30, -8, 1.4],
  ['B', -37.1, 0, 1.4], ...CABINS.map(([a, b, s]) => ['B', (a + b) / 2 + 0.6, 8 * s, 1.1]),
  ['C', -30.6, 0, 1.5], ['C', -14, 8, 1.3], ['C', -14, -8, 1.3], ['C', 12, 8, 1.3], ['C', 12, -8, 1.3], ['C', 21.5, 3.6, 1.0], ['C', 21.5, -3.6, 1.0],
];
export const doorAt = (id, x, z) => DOORS.some(([l, dx, dz, w]) => l === id && (Math.abs(dz) > 5 ? Math.abs(x - dx) < w && Math.sign(z) === Math.sign(dz) && Math.abs(z) > 5.5 : Math.abs(z - dz) < w && Math.abs(x - dx) < 1.2));
/** outer cabin wall of a level, resampled so every piece is about a metre long */
export function fineWall(L) {
  const wx = L.id === 'C' ? 21.5 : L.xf - 3.2, W = foot(L.xa + 3.4, wx, L.hb - L.in, L.id === 'C' ? 0.6 : 11.5, L.id === 'C' ? 6 : 2.3), w2 = [];
  for (let i = 0; i < W.length; i++) { const a = W[i], b = W[(i + 1) % W.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 1.05)); for (let k = 0; k < n; k++) w2.push([mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)]); } w2.push(w2[0]); return w2;
}
/** outline of a deck's own edge */
export const deckEdge = (L) => foot(L.xa, L.xf, L.hb, L.nose);
/** is this bit of railing left out so a stair can arrive? */
export const RAILGAP = (id, x, z) => STAIRS.some((s) => s.out && Math.abs(s.y1 - (L_Y[id] + 0.18)) < 0.1 && x < s.x1 + 0.7 && x > s.x1 - 1.4 && z > s.z0 - 0.15 && z < s.z1 + 0.15);
const L_Y = { A: 7, B: 10, C: 13, D: 16 };
/** outer wall of the lounge, and which pieces are open doorways */
export function loungeWall() { const F = foot(2, 27.4, 7.4, 10.5, 2.4, 0.4), f = [...F, F[0]], fine = []; for (let i = 0; i < f.length - 1; i++) { const l = Math.hypot(f[i + 1][0] - f[i][0], f[i + 1][1] - f[i][1]), n = Math.max(1, Math.round(l / 1.2)); for (let k = 0; k < n; k++) fine.push([mix(f[i][0], f[i + 1][0], k / n), mix(f[i][1], f[i + 1][1], k / n)]); } fine.push(fine[0]); return fine; }
export const loungeOpen = (a, b) => (a[0] + b[0]) / 2 < 2.4 && Math.abs(Math.abs((a[1] + b[1]) / 2) - 4.9) < 1.3;
/** glass front of the bridge */
export const bridgeFront = () => foot(21.5, 33.4, 9.98, 12.2, 3.2, 0.3).filter(([x]) => x > 21.6);
export { FLOOR, foot, deckHalf, hullAt };
