// Where everything is, as plain shapes: the named places aboard and every floor and flight of stairs. No drawing, so the match server shares it.
import { FLOOR, LEVELS, HOLES, STAIRS, deckEdge, deckHalf, hullAt, foot } from '../world/plan.js'; import { inPoly, bounds } from './world.js';
const { A, B: BB, C: CC, D: DD } = FLOOR, BOW = 7.77, SEA = 1.32, ROOF = 19.34;
export const AREAS = [ // name, floor, x0, x1, z0, z1, indoors
  ['The Krill Room', A, -42.6, -15, -8.1, 8.1, 1], ['The galley', A, -26, -15, 2.6, 8.1, 1], ['Grand atrium', A, -15, 8, -8.1, 8.1, 1], ['Lucky Penguin Casino', A, 8, 25.5, -8.1, 8.1, 1], ['Club Aurora', A, 25.5, 36.8, -8.1, 8.1, 1], ['Stern terrace', A, -60, -42.6, -10, 10, 0], ['Foredeck', BOW, 40, 66, -10, 10, 0], ['Promenade', A, -47, 41, -10, 10, 0],
  ['Atrium gallery', BB, -9.9, 4.15, -8.1, 8.1, 1], ['Your suite', BB, 4.15, 12.65, 2.45, 7.75, 1], ['The library', BB, 27.9, 34, -8, 8, 1], ['Deck 5 gallery', BB, -37.1, 28, -2.45, 2.45, 1], ['Guest cabins', BB, -35.1, 27.9, -8.1, 8.1, 1], ['Deck 5 balconies', BB, -41, 38, -10, 10, 0],
  ['Spa and gym', CC, -30.6, -12, -8.1, 8.1, 1], ['Upper atrium', CC, -12, 4, -8.1, 8.1, 1], ['Expedition base', CC, 4, 21.5, -8.1, 8.1, 1], ['The bridge', CC, 21.5, 34, -9.9, 9.9, 1], ['Deck 6 walkway', CC, -35, 22, -10, 10, 0],
  ['Horizon Lounge', DD, 2, 27.4, -7.4, 7.4, 1], ['Sun deck', DD, -33, 2, -9.3, 9.3, 0], ['Forward lookout', DD, 2, 31, -9.3, 9.3, 0], ['Lounge roof', ROOF, -1, 30, -9, 9, 0], ['The marina', SEA, -67, -59, -8, 8, 0],
];
export function areaOf(x, y, z) { for (const a of AREAS) if (Math.abs(y - a[1]) < 1.6 && x > a[2] && x < a[3] && z > a[4] && z < a[5]) return a; return null; }
/** everything there is to stand on, apart from furniture */
export function floors(W) {
  const edge = Object.fromEntries(LEVELS.map((L) => [L.id, deckEdge(L)])), inh = (id, x, z) => (HOLES[id] || []).some(([a, b, c, d]) => x > a && x < b && z > c && z < d);
  W.floor((x, z) => Math.abs(z) < deckHalf(x), A, [-60, 40.4, -10, 10]); W.floor((x, z) => Math.abs(z) < hullAt(x, 7.75) - 0.3, BOW, [40.4, 65, -10, 10], 0.5);
  for (const id of ['B', 'C', 'D']) { const f = inPoly(edge[id]); W.floor((x, z) => f(x, z) && !inh(id, x, z), FLOOR[id], bounds(edge[id])); }
  { const R = foot(-0.5, 29.6, 8.5, 12, 2.3, 1.2); W.floor(inPoly(R), ROOF, bounds(R), 0.34, 0); } W.floor(null, SEA, [-66.8, -59.6, -8, 8], 0.5); W.floor((x, z) => Math.abs(z) < 9.8, CC + 2.68, [30.5, 33.8, -9.8, 9.8], 0.26, 0);
  for (const s of STAIRS) W.ramp(s); W.ramp({ x0: 39.3, y0: A, x1: 40.45, y1: BOW, z0: -6.6, z1: 6.6 });
}
