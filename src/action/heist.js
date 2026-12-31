// The casino job: five missions in free roam. Pure rules, no drawing: the stage shows what it says and the game runs the boats.
//   1 meet the crew   2 lift the keycard   3 cut the lights   4 crack the safe in the dark   5 get away by Zodiac

const { hypot, abs, min, max, sin, cos, atan2, PI } = Math, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), wrap = (a) => ((((a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
export const MISSIONS = [['The crew', 'Three strangers and a very good idea'], ['The keycard', 'Lift it from Chief Halvard without being seen'], ['Lights out', 'Three breakers on three decks, against the clock'], ['The safe', 'In the dark, past two guards with torches'], ['The getaway', 'Run for the marina. Fitz has the engine warm']];
const CREW = { odette: { name: 'Odette', fit: 'gown', tint: 1, at: [30.5, 10.18, 1.4, 2.4] }, juno: { name: 'Juno', fit: 'parka', tint: 4, at: [-23.4, 13.18, 3.5, 0.4] }, fitz: { name: 'Fitz', fit: 'parka', tint: 2, at: [-62.2, 1.32, 0.7, 1.4] } };
export const BOX = [{ x: -42.52, y: 7.18, z: -3.5, yaw: PI / 2, p: [-41.7, -3.5], where: 'the Krill Room, deck 4' }, { x: -22.7, y: 10.18, z: 2.4, yaw: PI, p: [-22.7, 1.5], where: 'the cabin corridor, deck 5' }, { x: 21.42, y: 13.18, z: 0.7, yaw: -PI / 2, p: [20.7, 0.7], where: 'Expedition base, deck 6' }];
export const TOOLS = { x: -21.6, y: 7.18, z: 4.2 }, FRONT = { x: 23.4, y: 7.18, z: -4.9 }, BOAT = { x: -62.6, y: 1.32, z: 2.6 }, SIGHT = { r: 7.2, a: 0.56 };
const CLOCK = 80, BEAT = [[10.2, 0], [15.8, 0.7], [20.7, 4.2], [13.7, 5.6]], NIGHT = [[[18, -3.4], [11, -3.4], [10.2, 0.2], [17.6, 0.8]], [[13.7, 5.6], [20.7, 4.2], [20.4, 0.4], [15.8, 0.7]]];
export class Heist {
  constructor(sim) { this.s = sim; this.m = 0; this.wins = 0; this.time = this.seen = 0; this.off(); }
  off() { this.on = false; this.st = 0; this.t = 0; this.crew = {}; this.watch = []; this.work = null; this.dial = null; this.sus = 0; this.fail = 0; this.next = 0; this.cut = [0, 0, 0]; this.clock = 0; this.told = 0; this.call = 9; this.boats = false; this.tries = 0; }
  get title() { return MISSIONS[this.m][0]; } say(who, t, ms) { this.s.on('heist', { e: 'say', who, t, ms }); } tell(e, o = {}) { this.s.on('heist', { e, m: this.m, ...o }); }
  /** the sim starts a fresh cruise */
  reset() { this.off(); }
  body(k) { const c = CREW[k]; if (this.crew[k]) return this.crew[k]; const s = this.s, [x, y, z, yaw] = c.at, p = s.person({ name: c.name, team: 'crew', fit: c.fit, tint: c.tint, x, y, z, home: [x, y, z, yaw + PI / 2], hact: 'stand', act: 'stand', yaw, nerve: 1, shield: 1e9, cast: k }); s.brain(p); return (this.crew[k] = p); }
  /** sets a mission going from its start; the last three run into each other */
  /** the same mission again, from its start. Meeting the crew carries on where it was */
  again() { this.tries++; const st = this.m ? 0 : this.st === 5 ? 4 : this.st; this.begin(this.m); this.st = st; this.tell('step'); }
  begin(m = this.m) {
    const s = this.s; this.clean(); if (!m || (m === 1 && this.wins)) this.time = this.seen = 0; this.m = m; this.on = true; this.st = 0; this.t = 0; this.fail = 0; this.next = 0; this.loud = 0; this.boats = false; s.jobs.offer = null; s.jobs.cur = null; this.tell('begin'); this.body('odette'); this.body('juno'); this.body('fitz');
    if (m === 1) { s.heat = 0; this.chief = this.guard('Chief Halvard', BEAT, 1.15, 1); this.chief.hp = 90; } if (m === 3 || m === 4) s.dark = 1; if (m === 3) { this.empty(); NIGHT.forEach((r, i) => this.guard(['Officer Bly', 'Officer Moss'][i], r, 1.3, 0)); } if (m === 4) { s.vault = 1; this.alarm(); }
  }
  /** where to pick it up again after a bad night */
  spot() { return this.m === 1 ? [4.6, 7.18, 0.6, 0] : this.m === 3 ? [6.6, 7.18, 0.8, 0] : this.m === 4 ? [FRONT.x, FRONT.y, FRONT.z, PI] : null; }
  guard(name, route, sp, chief) { const s = this.s, [x, z] = route[0], b = s.person({ name, team: 'watch', fit: 'guard', x, y: 7.18, z, yaw: 0, hp: 70, chief, route, ri: 0, rs: sp, wait: 1, face: 0, sus: 0, script: (q, dt) => this.patrol(q, dt) }); s.brain(b); this.watch.push(b); return b; }
  /** the casino is closed for the night */
  empty() { for (const p of this.s.p) if (p.team === 'guest' && !p.crook && abs(p.y - 7.3) < 1 && p.x > 7 && p.x < 26) { p.hide = true; p.out = true; p.shut = 1; } }
  clean() { const s = this.s; for (const q of [...this.watch, ...(this.thugs || [])]) { q.gone = true; if (q.job) { s.nav.drop(q.job); q.job = null; } const i = s.p.indexOf(q); if (i >= 0) s.p.splice(i, 1); } this.watch = []; this.thugs = null; this.chief = null; this.work = null; this.dial = null; this.sus = 0; this.cut = [0, 0, 0]; this.clock = 0; s.dark = 0; s.vault = 0; this.known = 0; for (const p of s.p) if (p.shut) { p.shut = 0; s.revive(p); } }
  stop() { this.clean(); this.on = false; this.call = 1e9; this.tell('stop'); }
  win() { const m = this.m, s = this.s; this.work = null; this.tries = 0; this.tell('done', { last: m === 4 }); if (m === 4) { this.wins++; this.clean(); this.on = false; this.m = 1; this.call = 40; return; } this.m = m + 1; this.tell('save'); if (m >= 2) this.next = m === 2 ? 3.2 : 0.01; else { this.clean(); this.on = false; this.call = 3; } void s; }
  lose(why) { if (this.fail) return; this.fail = 1; this.failT = 2.6; this.work = null; this.dial = null; this.tell('failed', { why }); }
  near(p, r) { const m = this.s.me; return abs(p.y - m.y) < 1.4 && hypot(p.x - m.x, p.z - m.z) < r; }

  // ───────── the people in it
  patrol(b, dt) {
    const s = this.s; if (b.down > 0 || b.out) { s.body(b, dt, 0, 0); return; } const me = s.me, at = b.look; let mv = null, face = null; if (at && (b.lookT -= dt) > 0) { const d = hypot(at.x - b.x, at.z - b.z); if (d > 2.4 && b.sus > 0.55) { s.go(b, at, 2.1); mv = s.follow(b, dt, 2.1); } else { b.path = null; } if (!mv) face = atan2(-(at.z - b.z), at.x - b.x); }
    else { b.look = null; if (b.wait > 0) { b.wait -= dt; face = b.face + sin(b.wait * 1.7 + b.id) * 0.75; } else if (!b.path && !b.job) { b.ri = (b.ri + 1) % b.route.length; const [x, z] = b.route[b.ri]; b.goal = null; s.go(b, { x, y: 7.18, z }, b.rs); b.going = 1; } else { mv = s.follow(b, dt, b.rs); if (!b.path && !b.job && b.going) { b.going = 0; b.wait = 1.6 + s.R() * 1.8; b.face = b.yaw; } } }
    s.body(b, dt, mv ? mv[0] : 0, mv ? mv[1] : 0, 8); const v = hypot(b.vx, b.vz); if (face != null) b.yaw += clamp(wrap(face - b.yaw), -dt * 2.6, dt * 2.6); else if (v > 0.3) b.yaw += wrap(atan2(-b.vz, b.vx) - b.yaw) * min(1, dt * 4.5);
    // does he see me?
    const dx = me.x - b.x, dz = me.z - b.z, d = hypot(dx, dz), a = abs(wrap(atan2(-dz, dx) - b.yaw)), low = me.crouch > 0.5, r = SIGHT.r * (low ? 0.8 : 1), eye = d < r && abs(me.y - b.y) < 1.4 && a < SIGHT.a && s.W.sees(b, me, 1.5, low ? 0.8 : 1.3), loud = d < 3 && hypot(me.vx, me.vz) > 4.3 && !low, shot = s.t - (me.lastShot ?? -9) < 0.4 && d < 24;
    if (eye || loud || shot) { b.sus = min(1, b.sus + dt * (shot ? 4 : eye ? (d < 3 ? 2.6 : 1.15) * (low ? 0.6 : 1) : 0.9)); b.look = { x: me.x, y: me.y, z: me.z }; b.lookT = 2.4; if (b.sus > 0.35 && !b.hm) { b.hm = 1; this.tell('hm', { p: b }); } } else { b.sus = max(0, b.sus - dt * 0.28); if (b.sus < 0.1) b.hm = 0; } b.eye = eye; if (b.calm) { b.sus = 0; b.look = null; if (b.hp >= 90) return; } if (b.sus >= 1 || b.hp < (b.chief ? 90 : 70)) this.caught(b);
  }
  noise(r = 11) { for (const b of this.watch) if (!b.down && hypot(b.x - this.s.me.x, b.z - this.s.me.z) < r) { b.look = { x: this.s.me.x, y: this.s.me.y, z: this.s.me.z }; b.lookT = 3.4; b.sus = max(b.sus, 0.6); } }
  /** seen: they stop being quiet about it */
  caught(b) { const s = this.s; this.seen++; for (const q of this.watch) { q.script = null; q.team = 'guard'; q.sus = 0; q.look = null; q.path = null; q.goal = null; if (q.job) { s.nav.drop(q.job); q.job = null; } q.tgt = null; if (!q.chief) s.give(q, 'petrel', 1); } s.heat = max(s.heat, this.m === 3 ? 2 : 1.4); s.seenT = 0; s.known = { x: s.me.x, y: s.me.y, z: s.me.z }; s.on('heat', { n: Math.ceil(s.heat), up: true }); this.dial = null; this.work = null; if (this.m === 3 && this.st === 1) this.st = 0; this.tell('caught', { p: b }); this.loud = 1; }
  alarm() { const s = this.s, m = s.me; this.hard = [2.4, 1.8, 1, 0.6][min(3, this.tries)]; s.heat = this.hard; s.seenT = 0; s.known = { x: m.x, y: m.y, z: m.z }; m.armor = 100; m.hp = 100; if (m.cocoa < 1) m.cocoa = 1; s.on('heat', { n: Math.ceil(s.heat), up: true }); this.tell('alarm'); }
  busy(label, dur, done, at, r = 1.6) { this.work = { t: 0, dur, label, done, at, r }; this.tell('work', { label }); }

  // ───────── what to do, where, and what the button says
  steps() { return [
    ['Meet Odette in the library, deck 5', 'Find Juno in the gym, deck 6', 'Fetch Juno’s toolbox from the Krill Room, deck 4', 'Take the toolbox back to Juno', 'Go down to Fitz at the marina', 'Deal with the two men leaning on Fitz', 'Talk to Fitz'],
    [this.loud ? 'Chief Halvard is awake to it. Knock him out for the card' : 'Get behind Chief Halvard in the casino. Stay out of his sight', this.s.heat > 0 ? 'Shake off security' : 'Take the card to Odette in the library'],
    [`Cut the first breaker: ${BOX[0].where}`, `Next breaker: ${BOX[1].where}`, `Last one: ${BOX[2].where}`, 'Lights out'],
    [this.loud ? 'They know. Get to the safe' : 'Slip past the torches to the safe', 'Tap when the needle is on gold', 'Take the bag'], ['Run for the marina. Fitz is waiting in the Zodiac', 'Lose the security boats']][this.m]; }
  what() { return this.steps()[this.st] || ''; }
  goal() {
    if (!this.on || this.fail) return null; const c = this.crew, m = this.m, s = this.st, P = (p) => ({ x: p.x, y: p.y, z: p.z }), h = (k) => { const [x, y, z] = CREW[k].at; return { x, y, z }; }; void c; if (m === 0) return [h('odette'), h('juno'), TOOLS, h('juno'), h('fitz'), this.thugs ? P(this.thugs.find((q) => q.hp > 0 && !(q.down > 3)) || this.thugs[0]) : h('fitz'), h('fitz')][s]; if (m === 1) return s === 0 ? (this.chief ? P(this.chief) : null) : this.s.heat > 0 ? null : h('odette'); if (m === 2) return BOX[s] ? { x: BOX[s].p[0], y: BOX[s].y, z: BOX[s].p[1] } : null; if (m === 3) return FRONT; return this.boats ? null : BOAT;
  }
  offer() {
    const s = this.s, me = s.me; if (!this.on) { if (this.call > 0 || s.heat > 0 || s.jobs?.cur || me.down || s.over) return null; return { d: 0.5, id: 'heist', label: this.m ? `${this.wins && this.m === 1 ? 'Do the casino job again' : `Casino job: ${MISSIONS[this.m][0]}`}` : 'Answer Odette’s call', act: () => this.begin() }; }
    if (this.fail || me.down || me.swim || this.work || this.dial) return null; const m = this.m, st = this.st, B = (label, act, d = 0) => ({ d, id: 'loot', label, act }), c = this.crew, talk = (k, L, then) => (this.near(c[k], 2.3) ? B(`Talk to ${c[k].name}`, () => { L.forEach(([w, t, ms]) => this.say(w, t, ms)); then(); }) : null);
    if (m === 0) {
      if (st === 0) return talk('odette', [['Odette', 'You have the face of someone nobody remembers. Good. The casino safe, tonight. I need a crew.', 6200], ['Odette', 'Juno does wires. She is in the gym, pretending to exercise.', 4600]], () => this.go(1)); if (st === 1) return talk('juno', [['Juno', 'Odette sent you? Fine. I need my toolbox. The cook in the Krill Room borrowed it to fix a soup machine.', 6000]], () => this.go(2));
      if (st === 2 && this.near(TOOLS, 1.8)) return B('Take the toolbox', () => { this.tell('got', { k: 'toolbox' }); this.go(3); }); if (st === 3) return talk('juno', [['Juno', 'Lovely. That is the lights. You still need a driver, and there is only one worth having. Fitz, down at the marina.', 6000]], () => this.go(4)); if (st === 6) return talk('fitz', [['Fitz', 'Owed them for a boat. It sank. Long story. Anyway, I am in. Meet you at the Zodiacs when it all goes loud.', 6500]], () => this.win());
    }
    if (m === 1 && st === 0 && this.chief && !this.loud && this.near(this.chief, 1.75)) { const b = this.chief, a = abs(wrap(atan2(-(me.z - b.z), me.x - b.x) - b.yaw)); if (a > 1.5) return B('Lift the keycard', () => this.busy('Easy does it', 1.1, () => { this.tell('got', { k: 'keycard' }); this.clear1(); this.go(1); }, b, 2.3)); }
    if (m === 1 && st === 0 && this.chief && (this.chief.down > 0 || this.chief.hp <= 0) && this.near(this.chief, 1.9)) return B('Take the keycard', () => { this.tell('got', { k: 'keycard' }); this.go(1); }); if (m === 1 && st === 1 && !(s.heat > 0)) return talk('odette', [['Odette', 'Still warm. You are wasted on whatever it is you do. Next we need the dark.', 5200]], () => this.win());
    if (m === 2 && BOX[st] && this.near({ x: BOX[st].p[0], y: BOX[st].y, z: BOX[st].p[1] }, 1.5)) return B('Pull the breaker', () => this.busy('Pulling the breaker', 1.3, () => { this.cut[st] = 1; if (!st) this.clock = CLOCK; this.tell('breaker', { i: st }); this.go(st + 1); if (st === 2) { s.dark = 1; this.clock = 0; this.tell('dark'); this.win(); } }, { x: BOX[st].p[0], y: BOX[st].y, z: BOX[st].p[1] }, 1.9));
    if (m === 3 && st === 0 && this.near(FRONT, 1.5)) return B('Use the keycard', () => { me.vx = me.vz = 0; this.dial = { pin: 0, a: 0, dir: 1, v: 2.3, z: 1.2, w: 0.42, ok: 0, miss: 0 }; this.st = 1; this.tell('dial'); }); if (m === 3 && st === 2 && this.near(FRONT, 1.9)) return B('Take the bag', () => { this.tell('got', { k: 'bag' }); this.win(); }); if (m === 4 && !this.boats && this.near(BOAT, 3.4)) return B('Jump in the Zodiac', () => { this.boats = true; this.st = 1; s.heat = 0; this.tell('boats'); }); return null;
  }
  clear1() { const b = this.chief; if (b) b.calm = 1; } go(n) { this.st = n; this.tell('step'); }

  // ───────── the dial: three pins, a needle, and one tap for each
  tap() { const d = this.dial; if (!d || d.hold > 0) return; if (abs(wrap(d.a - d.z)) < d.w) { d.pin++; d.hold = 0.35; d.ok = 1; this.tell('pin', { n: d.pin }); if (d.pin > 2) { d.open = 0.8; return; } d.dir *= -1; d.v = [2.3, 2.9, 3.5][d.pin]; d.w = [0.42, 0.34, 0.28][d.pin]; d.z = wrap(d.a + d.dir * (1.9 + this.s.R() * 1.8)); } else { d.miss++; d.hold = 0.6; d.bad = 1; this.tell('slip'); if (!this.loud) this.noise(9); } }
  leaveDial() { if (!this.dial || this.dial.open) return; this.dial = null; this.st = 0; }

  // ───────── the clock
  step(dt) {
    const s = this.s, me = s.me; if (!me || me.hide) return; if (!this.on) { if (this.call > 0 && !(s.heat > 0) && !s.jobs?.cur) { this.call -= dt; if (this.call <= 0) this.tell('call'); } return; } this.t += dt; this.time += dt; for (const k in this.crew) { const p = this.crew[k]; if (this.near(p, 3.2)) p.yaw += wrap(atan2(-(me.z - p.z), me.x - p.x) - p.yaw) * min(1, dt * 5); }
    if (this.next > 0) { this.next -= dt; if (this.next <= 0) this.begin(this.m); return; } if (this.fail) { this.failT -= dt; if (this.failT <= 0 && !s.over) { this.fail = 0; this.tell('again'); } return; } if (s.over) return; this.sus = this.watch.reduce((a, b) => max(a, b.script && !b.calm ? b.sus : 0), 0); if (this.m !== 1 && this.m !== 3) this.loud = 0;
    const w = this.work; if (w) { if (!this.near(w.at, w.r)) { this.work = null; this.tell('slipaway'); } else if ((w.t += dt) >= w.dur) { this.work = null; w.done(); } }
    if (this.m === 0) { if (this.st === 4 && this.near({ x: -61, y: 7.18, z: 0 }, 18) | this.near({ x: -62, y: 1.32, z: 0 }, 12)) this.heavies(); if (this.st === 5) { for (const q of this.thugs) q.mad = 20; if (this.thugs.every((q) => q.hp <= 0 || q.out || q.down > 3)) { for (const q of this.thugs) { q.mad = 0; q.scared = 0; } this.go(6); } } }
    if (this.m === 1 && this.st === 0 && this.chief && this.chief.hp <= 0) { this.chief.bye = 0; this.chief.down = max(this.chief.down, 4); }
    if (this.m === 1 && this.st === 0 && this.chief && (this.chief.hide || this.chief.out || this.chief.gone)) { this.lose('The chief got away'); } if (this.m === 2 && this.clock > 0) { this.clock -= dt; if (this.clock <= 0) { this.clock = 0; this.cut = [0, 0, 0]; this.st = 0; this.tell('failed', { why: 'The breakers reset themselves', soft: 1 }); this.tell('step'); } }
    if (this.m === 3) { s.dark = 1; const d = this.dial; if (d) { if (d.hold > 0) { d.hold -= dt; if (d.hold <= 0) d.ok = d.bad = 0; } else if (!d.open) d.a = wrap(d.a + d.dir * d.v * dt); if (d.open > 0 && (d.open -= dt) <= 0) { this.dial = null; this.st = 2; this.tell('open'); } } if (this.st === 2) s.vault = min(1, s.vault + dt * 0.8); if (s.over) this.dial = null; }
    if (this.m === 4) { s.dark = 1; s.vault = 1; if (!this.boats) { s.heat = max(s.heat, this.hard); s.seenT = 0; if ((this.known -= dt) < 0) { this.known = 2.5; s.known = { x: me.x, y: me.y, z: me.z }; } } }
  }
  heavies() { const s = this.s; this.thugs = [['Big Stig', -61.4, -2.4, 'parka', 5], ['Little Stig', -63.2, -2.2, 'tux', 0]].map(([name, x, z, fit, tint]) => { const b = s.person({ name, team: 'guest', fit, tint, x, y: 1.32, z, yaw: PI / 2, home: [x, 1.32, z, 0], hact: 'stand', act: 'stand', nerve: 1, crook: 1, hp: 56, skill: 0.22, mad: 20 }); s.brain(b); return b; }); this.say('Fitz', 'Gentlemen. My friend here has something to say to you.', 4200); this.go(5); }
}
