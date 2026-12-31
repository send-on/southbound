// One surprise in every battle royale, never the same one twice running. Pure rules, no drawing: the stage gives each its light, noise and words.
//   ice    the ship hits ice and leans over for a while        dark   every light aboard goes out
//   safe   the casino safe swings open with the good stuff     waddle a stampede of penguins on their bellies
//   eyes   the captain switches the deck cameras on, so everybody shows on the radar
const { abs, min, max, hypot, sin, cos, PI } = Math, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const TWISTS = ['ice', 'dark', 'safe', 'waddle', 'eyes'], SAFE = { x: 24.75, y: 7.18, z: -4.9 }, LEAN = 0.15;
const LONG = { ice: 32, dark: 32, safe: 45, waddle: 17, eyes: 24 }, LANES = [{ y: 7.18, z: 8.72, w: 0.3, x0: -44, x1: 36 }, { y: 7.18, z: -8.72, w: 0.3, x0: -39, x1: 36 }, { y: 10.18, z: 0.9, w: 0.35, x0: -35, x1: -9 }, { y: 16.18, z: 4.3, w: 0.6, x0: -31, x1: 0 }, { y: 16.18, z: -4.3, w: 0.6, x0: -31, x1: 0 }, { y: 7.18, z: 1.28, w: 0.18, x0: -29, x1: 19.4 }];
export class Twists {
  constructor(sim) { this.s = sim; this.last = null; this.clear(); }
  clear() { this.k = null; this.t = 0; this.at = 0; this.st = null; const s = this.s; s.tilt = 0; s.dark = 0; s.eyes = 0; s.vault = 0; this.run = null; }
  /** picks what will happen and when, at the start of a match */
  plan() { const s = this.s, L = TWISTS.filter((k) => k !== this.last); this.clear(); this.k = this.force || L[(s.R() * L.length) | 0]; this.last = this.k; this.at = 60 + s.R() * 42; }
  step(dt) {
    const s = this.s; if (!this.k) return; if (!this.st) { if (s.t < this.at || s.over || s.left < 3) return; if (this.k === 'safe' && s.zone && s.out(SAFE, s.zone.to || s.zone, 2)) { this.k = s.R() < 0.5 ? 'dark' : 'eyes'; this.last = this.k; } this.begin(this.k); return; }
    if (this.st === 'done') return; this.t += dt; const t = this.t; this[this.k](t, dt); if (t > LONG[this.k]) { this.st = 'done'; s.tilt = 0; s.dark = 0; s.eyes = 0; this.run = null; s.on('twist', { k: this.k, e: 'end' }); }
  }
  begin(k) { this.k = k; this.st = 'on'; this.t = 0; this.did = 0; this.side = this.s.R() < 0.5 ? -1 : 1; this.s.on('twist', { k, e: 'start', side: this.side }); }
  ice(t) {
    const s = this.s; if (t > 2.6 && !this.did) { this.did = 1; s.on('twist', { k: 'ice', e: 'hit', side: this.side }); for (const p of s.p) if (!p.out && !p.drop && !p.swim && p.ground && !p.limbo) { p.stagger = max(p.stagger, 0.7); p.vx += 4; p.vz += this.side * 3; if (p.ai && s.R() < 0.4) s.floor(p, 0.6, this.side, 1.3); } }
    s.tilt = this.side * LEAN * (ease((t - 2.6) / 3) - ease((t - 25) / 6)) * (1 + 0.1 * sin(t * 0.9));
  }
  dark(t) { this.s.dark = t < 0.9 ? (sin(t * 38) > 0 ? 0.85 : 0.15) : 1 - ease((t - 30) / 1.6); }
  eyes(t) { this.s.eyes = t > 1 && t < LONG.eyes - 1 ? 1 : 0; }
  safe(t) {
    const s = this.s; s.vault = ease((t - 2) / 1.6); if (t < 2.8 || this.did) return; this.did = 1; const c = (k, a, r) => s.drop(k, SAFE.x - 1.35 - cos(a) * r, SAFE.y, SAFE.z + sin(a) * r, { tier: 3, air: 1 }); c('albatross', 0, 0.9); c(s.R() < 0.5 ? 'flare' : 'orca', 1.1, 0.9); c('vest', -1.1, 0.9); c('cocoa', 0.5, 0.35); c('ammo', -0.5, 0.35); s.on('twist', { k: 'safe', e: 'open' });
    for (const b of s.p) if (b.ai && !b.out && !b.drop && !b.tgt && hypot(b.x - SAFE.x, b.z - SAFE.z) + abs(b.y - SAFE.y) * 3 < 38 && s.R() < 0.4) { b.path = null; s.go(b, { x: SAFE.x - 1.8, y: SAFE.y, z: SAFE.z }, 5); }
  }
  /** three rushes along whichever long decks people are nearest to */
  waddle(t, dt) {
    const s = this.s, B = s.beasts; if (!this.run) { this.run = []; const P = s.p.filter((p) => p.me && !p.out && !p.limbo), near = (l) => min(...(P.length ? P : [{ x: 0, y: 7, z: 0 }]).map((p) => abs(p.y - l.y) * 4 + abs(p.z - l.z) * 0.6 + max(0, l.x0 - p.x, p.x - l.x1))), L = LANES.slice().sort((a, b) => near(a) - near(b)); for (let i = 0; i < 3; i++) this.run.push({ l: L[i % 2], at: 1.6 + i * 3.6, dir: s.R() < 0.5 ? 1 : -1 }); s.on('twist', { k: 'waddle', e: 'lane', lane: this.run[0].l }); }
    for (const r of this.run) { if (r.on || t < r.at) continue; r.on = 1; for (let i = 0; i < 9; i++) { const b = B.make({ k: 'penguin', name: 'Emperor penguin', x: r.dir > 0 ? r.l.x0 : r.l.x1, y: r.l.y, z: r.l.z, s: 1.42 + s.R() * 0.16, flap: 0, belly: 1, yaw: r.dir * PI / 2, rush: { d: r.dir, z: r.l.z + (((i * 5) % 9) / 4 - 1) * r.l.w, end: r.dir > 0 ? r.l.x1 : r.l.x0, v: 7.4 + s.R() * 0.8, w: i * 0.16 } }); b.hide = true; B.l.push(b); } s.on('twist', { k: 'waddle', e: 'rush', x: r.dir > 0 ? r.l.x0 : r.l.x1, y: r.l.y, z: r.l.z }); }
    void dt;
  }
  /** one of the stampede: goes in a straight line and bowls over whoever is standing in it. Returns false once it has gone */
  slide(b, dt) {
    const s = this.s, r = b.rush; if ((r.w -= dt) > 0) return true; b.hide = false; b.x += r.d * r.v * dt; b.vx = r.d * r.v; b.vz = (r.z - b.z) * 3; b.z += b.vz * dt; b.belly = 1; b.wk = 1; const g = s.W.ground(b.x, b.z, b.y + 0.7); if (g > b.y - 1.2) b.y += (g - b.y) * min(1, dt * 14); b.yaw = Math.atan2(b.vx, b.vz); if ((b.x - r.end) * r.d > 0) return false;
    for (const p of s.p) { if (p.out || p.hide || p.drop || p.down || p.limbo || abs(p.y - b.y) > 1 || hypot(p.x - b.x, p.z - b.z) > 0.72 || p.bowl > s.t || p.y - b.y > 0.45) continue; p.bowl = s.t + 2.4; s.damage(p, 6, null, r.d, 0, { how: 'penguins', push: 4 }); if (p.hp > 0) { s.floor(p, r.d, 0, 1.15); p.vx = r.d * 6; p.vz = (p.z - b.z) * 3; } s.on('squawk', { p: b }); } return true;
  }
}
