import * as THREE from 'three'; import { U } from './shared.js';
// Lamplight indoors, worked out once: every lamp on board lights a small map of each deck, with walls and furniture casting shadow, and every surface reads it.
// It costs one or two texture reads however many lamps there are, so a phone gets real pools of light where it used to get two lamps at a time.
const NX = 232, NZ = 52, X0 = -46, X1 = 46.8, Z0 = -10.4, Z1 = 10.4, DECKS = [7.18, 10.18, 13.18, 16.18], TOP = 5;
export const ROOMS = { x0: X0, x1: X1, z0: Z0, z1: Z1, n: DECKS.length };
/** lamps: [[x,y,z], reach, [r,g,b]] · night: the same for lamps that only burn after dark · W: the solid world, for shadows */
export function bakeRooms(W, lamps, night = []) {
  const N = DECKS.length, c = new Float32Array(NX * NZ * N * 4), at = (i, k, d) => (((d * NZ + k) * NX + i) << 2), dx = (X1 - X0) / NX, dz = (Z1 - Z0) / NZ;
  const shine = ([p, reach, col], ch) => { const R = reach * 1.25; for (let d = 0; d < N; d++) { const f = DECKS[d]; if (p[1] < f - 0.3 || p[1] > f + 3) continue; const i0 = Math.max(0, Math.floor((p[0] - R - X0) / dx)), i1 = Math.min(NX - 1, Math.ceil((p[0] + R - X0) / dx)), k0 = Math.max(0, Math.floor((p[2] - R - Z0) / dz)), k1 = Math.min(NZ - 1, Math.ceil((p[2] + R - Z0) / dz)); for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) { const x = X0 + (i + 0.5) * dx, z = Z0 + (k + 0.5) * dz, y = f + 1.15, ax = x - p[0], ay = y - p[1], az = z - p[2], l = Math.hypot(ax, ay, az) || 1e-3; if (l > R) continue; if (W.ray(p[0], p[1], p[2], ax / l, ay / l, az / l, l) < l - 0.05) continue; let a = 1 - l / R; a = (a * a) / (1 + l * l * 0.13); const o = at(i, k, d); if (ch === 3) c[o + 3] += a * 1.6; else for (let q = 0; q < 3; q++) c[o + q] += col[q] * a; } } };
  for (const l of lamps) shine(l, 0); for (const l of night) shine(l, 3);
  // soften, and let light creep a little way into spots a ray could not reach, so no edge is hard and no wall base is black
  let s = c; for (let r = 0; r < 2; r++) { const t = new Float32Array(s.length); for (let d = 0; d < N; d++) for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) { const o = at(i, k, d); let w = 0; const v = [0, 0, 0, 0]; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const I = i + a, K = k + b; if (I < 0 || K < 0 || I >= NX || K >= NZ) continue; const g = (a ? 1 : 2) * (b ? 1 : 2); w += g; const q = at(I, K, d); for (let h = 0; h < 4; h++) v[h] += s[q + h] * g; } for (let h = 0; h < 4; h++) t[o + h] = v[h] / w; } s = t; }
  const px = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) px[i] = Math.min(255, Math.sqrt(Math.max(0, s[i]) / TOP) * 255); const T = new THREE.DataTexture(px, NX, NZ * N, THREE.RGBAFormat); T.minFilter = T.magFilter = THREE.LinearFilter; T.generateMipmaps = false; T.needsUpdate = true; U.uRoom.value = T; return T;
}
/** p, n in the ship's own space. Returns warm light arriving there; w is the part that only burns at night */
export const ROOMLIGHT = /* glsl */`
uniform sampler2D uRoom; uniform vec2 uRoomK; uniform mat4 uShipInv;
vec4 roomTap(vec2 q,float d){ vec2 u=vec2((q.x-(${X0.toFixed(1)}))/${(X1 - X0).toFixed(1)},(q.y-(${Z0.toFixed(1)}))/${(Z1 - Z0).toFixed(1)}); if(u.x<.004||u.x>.996||u.y<.0||u.y>1.) return vec4(0.); u.y=(d+clamp(u.y,.012,.988))/${N()}; vec4 c=textureLod(uRoom,u,0.); return c*c*${TOP.toFixed(1)}; }
vec4 roomLight(vec3 p,vec3 n,out float h){ float y=(p.y-7.0)/3., d=floor(y); h=fract(y); if(d<0.||d>3.) return vec4(0.); vec4 c=roomTap(p.xz+n.xz*.55,d); return c*(n.y>.5?1.:n.y<-.5?.30:mix(.62,1.12,smoothstep(.1,.75,h))*(.75+.25*n.y)); }
`;
function N() { return DECKS.length.toFixed(1); }
