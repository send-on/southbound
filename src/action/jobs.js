// Paid odd jobs around the ship for free roam. Pure rules, no drawing: the simulation calls step(), the stage shows what it says.
const { hypot, abs, max, round } = Math, ROOMS = [['the lounge bar', 6.8, 16.18, 2.4], ['the casino', 15.6, 7.18, 1.2], ['Club Aurora', 27.2, 7.18, 3.6], ['the library', 30.6, 10.18, 1.6], ['the bridge', 24.6, 13.18, 1.6], ['the gym', -23.4, 13.18, 3.6], ['the spa', -21.4, 13.18, -4.4], ['the bow', 50, 7.8, 0], ['the marina', -61.6, 1.32, 1], ['the sun deck', -22, 16.18, 5]], CARGO = ['a cold champagne', 'someone’s lost monocle', 'soup, still hot', 'the wrong suitcase', 'an urgent cheese board', 'a very small dog bed'];
export class Jobs {
  constructor(sim) { this.s = sim; this.cur = null; this.next = 14; this.done = 0; this.offer = null; }
  spot(far = 18, near = 0) { const { nav, me, R } = this.s; for (let i = 0, b = null; i < 80; i++) { const q = nav.any(() => R()), d = hypot(q.x - me.x, q.z - me.z) + abs(q.y - me.y) * 2; b ||= q; if (!q.r && q.y > 1 && d > near && d < near + far) return { x: q.x, y: q.y, z: q.z }; if (i === 79) return { x: b.x, y: b.y, z: b.z }; } return null; }
  /** makes up something worth doing next */
  invent() {
    const s = this.s, me = s.me, pay = 60 + this.done * 15, kinds = ['run', 'chips', 'bounce', 'loud'].filter((k) => k !== this.was), k = s.pick(kinds);
    if (k === 'run') { const r = ROOMS.filter((q) => hypot(q[1] - me.x, q[3] - me.z) + abs(q[2] - me.y) * 2 > 22), q = s.pick(r.length ? r : ROOMS); return { k, title: 'Room service', what: `Bring ${s.pick(CARGO)} to ${q[0]}`, pay, x: q[1], y: q[2], z: q[3], room: q[0] }; }
    if (k === 'chips') return { k, title: 'Loose change', what: 'Pick up six dropped casino chips before anyone notices', pay: pay + 10, n: 6 };
    if (k === 'bounce') { const g = s.p.filter((q) => q.team === 'guest' && !q.hide && !q.out && !q.down && q.y > 1), q = g.length ? s.pick(g) : null; if (q) return { k, title: 'Bouncer', what: `${q.name} has been cheating at cards. Knock them out, no questions asked`, pay: pay + 40, who: q }; }
    return { k: 'loud', title: 'Red herring', what: 'Get two stars from security, then shake them off', pay: pay + 80 };
  }
  take() { const o = this.offer; if (!o) return; this.offer = null; this.was = o.k; const s = this.s; Object.assign(o, { t: o.k === 'run' ? 34 + (hypot(o.x - s.me.x, o.z - s.me.z) + abs(o.y - s.me.y) * 4) * 0.5 : o.k === 'chips' ? 80 : o.k === 'bounce' ? 100 : 180, got: 0, seen: 0 }); if (o.k === 'chips') { o.c = []; for (let i = 0; i < o.n; i++) { const q = this.spot(20, 3); o.c.push(q); } } this.cur = o; s.on('job', { o, e: 'start' }); }
  /** where the trail should lead */
  goal() { const o = this.cur; if (!o) return null; if (o.k === 'run') return o; if (o.k === 'bounce') return o.who; if (o.k === 'chips') { const m = this.s.me; return o.c.slice().sort((a, b) => hypot(a.x - m.x, a.z - m.z) + abs(a.y - m.y) * 3 - hypot(b.x - m.x, b.z - m.z) - abs(b.y - m.y) * 3)[0] || null; } return null; }
  end(ok) { const o = this.cur; this.cur = null; this.next = ok ? 7 : 12; if (ok) { this.done++; const tip = o.k === 'loud' ? 0 : max(0, round(o.t / 4) * 5); this.s.cash += o.pay + tip; this.s.on('job', { o, e: 'paid', n: o.pay + tip }); } else this.s.on('job', { o, e: 'failed' }); }
  step(dt) {
    const s = this.s, m = s.me, o = this.cur; if (!o) { if (s.heat > 0 || m.down || s.over) return; this.next -= dt; if (this.next < 0) { if (this.offer) { this.offer = null; this.next = 22; } else { this.offer = this.invent(); this.next = 16; s.on('job', { o: this.offer, e: 'offer' }); } } return; }
    o.t -= dt; if (s.over || o.t <= 0) return this.end(false); const by = (q, r) => abs(q.y - m.y) < 1.3 && hypot(q.x - m.x, q.z - m.z) < r;
    if (o.k === 'run' && by(o, 1.7)) this.end(true); else if (o.k === 'chips') { for (let i = o.c.length - 1; i >= 0; i--) if (by(o.c[i], 1.1)) { o.c.splice(i, 1); o.got++; s.on('job', { o, e: 'chip' }); } if (!o.c.length) this.end(true); } else if (o.k === 'bounce') { if (o.who.down > 3 || o.who.out || o.who.hp <= 0) this.end(true); else if (o.who.hide || o.who.gone) this.end(false); } else if (o.k === 'loud') { o.seen = max(o.seen, s.heat); if (o.seen > 1 && s.heat <= 0) this.end(true); }
  }
}
