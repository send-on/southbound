// Somebody aboard, without any drawing: where they are, what they are doing, and the easing of every running motion.
const { sin, cos, min, max, hypot, PI } = Math, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const POSE = 29;
export class Person {
  constructor(o = {}) { Object.assign(this, { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, fit: 'parka', tint: 0, seed: Math.random() * 100, phase: 0, gv: 0, gf: 1, gs: 0, aim: 0, aimTo: 0, ap: 0, guard: 0, guardTo: 0, su: 1, sk: 0, sd: 0.4, rec: 0, rel: 0, wt: null, hurt: 0, hx: 0, hz: 1, down: 0, dt: 0, dx: 0, dz: 1, act: null, aw: 0, alert: false, hide: false, crouch: 0, land: 0, scale: 1, skin: 1 }, o); this.fall = 0; this.fv = 0; this.pose = new Float32Array(POSE); this.hand = [-0.05, 1.38, 0.45]; this.gdir = [0, 0, 1]; this.headAt = [0, 1.65, 0]; }
  strike(k, d) { this.sk = k; this.sd = d; this.su = 0; }
}
/** eases every running motion along */
export function advance(p, dt) {
    const v = hypot(p.vx, p.vz), fx = cos(p.yaw), fz = -sin(p.yaw); p.gv = damp(p.gv, p.ground === false || p.act ? (p.act === 'run' ? 3.2 : 0) : v, 12, dt); if (v > 0.15) { p.gf = damp(p.gf, (p.vx * fx + p.vz * fz) / v, 10, dt); p.gs = damp(p.gs, (p.vx * fz - p.vz * fx) / v, 10, dt); } if (p.act === 'run') p.gf = 1;
    const run = ss(2.6, 4.4, p.gv); p.phase += dt * (p.act === 'swim' ? 6 : (p.gv * PI) / max(0.42, mix(0.62, 1.15, run)) * 0.5 * 2 * 0.52); p.aim = damp(p.aim, p.aimTo, 14, dt); p.guard = damp(p.guard, p.guardTo, 9, dt); p.su = min(1, p.su + dt / p.sd); p.rec = max(0, p.rec - dt * (p.wt?.settle || 7)); if (p.rel > 0) p.rel = max(0, p.rel - dt / (p.relT || 1.4)); p.hurt = max(0, p.hurt - dt * 3.2); p.aw = damp(p.aw, p.act ? 1 : 0, 9, dt); if (p.act) p.la = p.act; p.land = max(0, p.land - dt * 3.5);
    if (p.down) { p.fv += dt * 13; p.fall = min(1.52, p.fall + p.fv * dt); if (p.fall >= 1.52 && p.fv > 1.5) { p.fv *= -0.22; } p.lie = ss(0.4, 1.5, p.fall) * 0.17; } else if (p.fall > 0) { p.fv = 0; p.fall = damp(p.fall, 0, 5, dt); if (p.fall < 0.01) p.fall = 0; p.lie = p.fall * 0.11; } else p.lie = 0;
}
