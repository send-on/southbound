// The last chance: the first time a person is knocked out early on, they come round in the medical bay with a flare gun and twenty seconds.
// Getting under open sky and firing it puts them back in the match. Pure rules; the simulation calls step() and the stage shows what it says.
const { hypot, abs, max } = Math;
export const BAY = { x: 8.6, y: 13.18, z: -4.4, yaw: 1.57 }, LIMIT = 20, SKY = { x: -10.5, y: 16.18, z: -6 };
export class Chance {
  constructor(sim) { this.s = sim; }
  /** early means there is still a real match to come back to */
  open(p, how) { const s = this.s; return !!p.me && !p.used && !p.off && s.mode === 'br' && !s.over && how !== 'late' && s.left > max(4, s.total * 0.3); }
  /** out cold, but not out of the match. p.limbo: { s: 'cold' | 'run', t } */
  start(p, by, how, dx, dz) {
    const s = this.s; p.used = 1; p.hp = 0; p.limbo = { s: 'cold', t: 2.1 }; if (by && by !== p) { by.kos++; if (by.me) by.hp = Math.min(100, by.hp + 12); }
    if (how !== 'sea') { s.floor(p, dx || Math.cos(p.yaw), dz || -Math.sin(p.yaw), 1e9); s.spill(p); } p.slots = [null, null]; p.res = {}; p.cocoa = 0; p.armor = 0; p.sip = 0; p.pend = null; s.equip(p, 2); s.on('spared', { p, by, how });
  }
  /** wakes them up on a bed with the Beacon in hand */
  wake(p) {
    const s = this.s; p.limbo = { s: 'run', t: LIMIT }; Object.assign(p, { x: BAY.x, y: BAY.y, z: BAY.z, yaw: BAY.yaw, look: BAY.yaw, hp: 100, down: 0, fall: 0, fv: 0, vx: 0, vy: 0, vz: 0, act: null, swim: false, ground: true, drop: 0, chute: 0, stagger: 0, toss: 0, top: BAY.y, cold: 0, wet: 0, tby: null, last: -99, crouch: 0 });
    p.slots = [{ k: 'flare', mag: 1 }, null]; p.res = { flare: 3 }; s.equip(p, 0); s.on('bay', { p });
  }
  sky(p) { return p.y > 6 && !p.swim && this.s.W.ceil(p.x, p.z, p.y + 1) > 90; }
  /** a flare in the open: back in. Returns true when it counted */
  signal(p) {
    if (p.limbo?.s !== 'run') return false; if (!this.sky(p)) { if (!(p.nag > this.s.t)) { p.nag = this.s.t + 1.6; this.s.on('indoors', { p }); } return false; }
    p.limbo = null; p.hp = 85; p.armor = 40; const t = this.s.t; p.safe = t + 8; p.shield = t + 3; p.snug = t + 14; p.last = t; this.s.on('back', { p }); return true;
  }
  step(dt) { const s = this.s; for (const p of s.p) { const l = p.limbo; if (!l || p.out) continue; if (s.over) { p.limbo = null; continue; } l.t -= dt; if (l.t > 0) continue; if (l.s === 'cold') this.wake(p); else { p.limbo = null; s.eliminate(p, null, 'late'); } } }
}
void hypot; void abs;
