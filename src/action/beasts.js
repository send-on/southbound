// Emperor penguins and a polar bear that have the run of the ship. The rules live in wild.js, the drawing here.
// Penguins can't be hurt: they squawk, slide off on their bellies and get back in line. The bear minds its own business until somebody gets too close.
import * as THREE from 'three'; import { creature, herd } from '../world/life.js'; import { areaOf } from './inside.js';
const { sin, cos, abs, min, max, hypot, atan2, sqrt, PI, exp } = Math, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), damp = (a, b, k, dt) => a + (b - a) * (1 - exp(-k * dt)), wrap = (a) => ((((a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI, turn = (a, b, r) => a + clamp(wrap(b - a), -r, r);
export { Beasts } from './wild.js';
const E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), M = new THREE.Matrix4();
export class Zoo {
  constructor(pack, parent, lite) {
    const G = pack.geo, pm = creature('penguin'), bm = creature('bear', { rough: 0.95 }), dm = new THREE.MeshDepthMaterial(); dm.onBeforeCompile = (s) => { s.uniforms.uTime = { value: 0 }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iA,aux; attribute vec3 iT; uniform float uTime;').replace('#include <begin_vertex>', `vec3 transformed=position; float bT=0.; { ${creature.bear} }`); }; dm.customProgramCacheKey = () => 'beardepth';
    this.lite = lite; this.group = new THREE.Group(); parent.add(this.group); this.m = { p: herd(G.emperor, pm, 14), pl: herd(G.emperor_lo, pm, 44), b: herd(G.bear, bm, 1), bl: herd(G.bear_lo, bm, 1) }; for (const k in this.m) { const m = this.m[k]; m.count = 0; m.visible = false; this.group.add(m); } this.m.b.customDepthMaterial = this.m.bl.customDepthMaterial = dm;
  }
  /** spot: puts a soft shadow under each pair of feet */
  update(list, time, eye, view, spot) {
    const m = this.m; for (const k in m) m[k].count = 0; let hi = 0; for (const b of list) { if (b.hide) continue; const d = hypot(b.x - eye.x, b.y + 0.7 - eye.y, b.z - eye.z); if (d > (this.lite ? 75 : 130)) continue; if (view && d > 4) { const f = (b.x - eye.x) * view.x + (b.y + 0.7 - eye.y) * view.y + (b.z - eye.z) * view.z, side = sqrt(max(0, d * d - f * f)); if (f < -7 || side > max(0, f) * view.k + (d < 12 ? 5 : 1.8)) continue; if (abs(b.y + 1.6 - eye.y) > 2.5 && !(eye.x > -11 && eye.x < 5 && abs(eye.z) < 9) && (view.inside || b.roofed)) continue; }
      if (b.k === 'bear') { const I = d < (this.lite ? 9 : 22) ? m.b : m.bl; M.compose(P.set(b.x, b.y, b.z), Q.setFromEuler(E.set(0, b.yaw, 0, 'YXZ')), S.setScalar(b.s)); I.setMatrixAt(0, M); I.A.setXYZW(0, b.ph % 64, b.wk, b.rear, b.look); I.T.setXYZ(0, b.swipe > 0 ? sin(b.swipe * PI) : 0, b.mode === 'charge' ? 0.12 : b.wk > 0.1 ? -0.1 : 0, b.lie); I.count = 1; spot?.(b.x - sin(b.yaw) * 0.1, b.y, b.z - cos(b.yaw) * 0.1, 1.7, 0.9); continue; }
      const I = d < (this.lite ? 5 : 10) && hi++ < (this.lite ? 3 : 8) ? m.p : m.pl, i = I.count++, k = b.belly || 0; M.compose(P.set(b.x, b.y + k * 0.17, b.z), Q.setFromEuler(E.set(k * 1.42, b.yaw, 0, 'YXZ')), S.setScalar(b.s)); I.setMatrixAt(i, M); I.A.setXYZW(i, b.ph, b.wk, b.flap > 0 ? 0.55 * sin(min(1, b.flap) * PI) * (1 + sin(time * 17) * 0.45) : 0, b.look); spot?.(b.x, b.y, b.z, 0.62, 0.85); }
    for (const k in m) { const I = m[k]; I.visible = I.count > 0; if (I.count) I.instanceMatrix.needsUpdate = I.A.needsUpdate = I.T.needsUpdate = true; }
  }
  roof(list) { for (const b of list) b.roofed = !!areaOf(b.x, b.y, b.z)?.[6]; }
}
