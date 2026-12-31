// Runs the real battle royale for a room: the same rules as playing alone, with several people in it.
// Each phone moves its own player and says what they hit; this side runs the rivals, the damage, the loot, the storm and the surprises.
import { World } from '../src/action/world.js'; import { Nav } from '../src/action/world.js'; import { floors } from '../src/action/areas.js'; import { Sim } from '../src/action/sim.js'; import { advance } from '../src/action/body.js'; import { GUNS } from '../src/action/arms.js';
import { Sender, readMe, ACTS, FL } from '../src/net/wire.js'; import { HZ, SEND, MAX, CAST, LEVELS, cleanName, cleanOpts, rng, ORDER } from '../src/net/rules.js';
const { hypot, abs, min, max, round } = Math, STILL = HZ * 4, r2 = (v) => round(v * 100) / 100;
let base = null; const ship = (S) => { if (base) return base; const W = new World(); floors(W); for (const [k, ...a] of S.solids) k === 0 ? W.box(...a) : k === 1 ? W.post(...a) : W.seg(...a); return (base = { W, nav: new Nav(W), loot: S.loot }); };
export const makeGame = (SHIP, version) => ({
  max: MAX, hz: HZ, version, opts: cleanOpts, ready: () => null, create: (P, o, seed) => new Fight(ship(SHIP), P, o, seed),
  hello(m, p, all) { let n = cleanName(m.name ?? p.name, p.name || 'Guest ' + p.id); const same = (x) => all.some((q) => q !== p && q.name?.toLowerCase() === x.toLowerCase()); if (same(n)) for (let i = 2; i < 9; i++) { const t = [...n].slice(0, 12).join('') + ' ' + i; if (!same(t)) { n = t; break; } } p.name = n; if (p.tint == null) p.tint = ORDER.find((t) => !all.some((q) => q !== p && q.tint === t)) ?? 0; },
});
/** the rules with several real people in them */
class Party extends Sim {
  /** whoever is really playing moves on their own phone; here they only pick things up and get better */
  people(dt) { for (const p of this.p) if (p.me && !p.ai && !p.out) this.keep(p, dt); }
  nigh(b) { let n = null, d = 1e9; for (const p of this.p) if (p.me && !p.out && !p.limbo) { const q = hypot(p.x - b.x, p.z - b.z) + abs(p.y - b.y) * 2; if (q < d) { d = q; n = p; } } return n; }
  ended(t, by, how) { if (t.me) this.on('lost', { p: t, place: t.place, by, how }); if (this.over) return; const on = this.p.filter((q) => !q.out), us = on.filter((q) => q.me && !q.off); if (this.left > 1 && !(this.pals && us.length && on.length === us.length)) return; this.over = 'done'; for (const w of on) { w.act = 'win'; w.limbo = null; w.place = 1; this.on('won', { p: w }); } }
}
class Fight {
  constructor(B, players, opts, seed) {
    const R = rng(seed), s = (this.s = new Party({ W: B.W, loot: B.loot, stands: [], seats: [], dance: [] }, B.nav.fork(), R)); this.info = { opts }; this.tick = 0; this.ev = []; s.on = (e, d) => this.told(e, d); s.ease = LEVELS[opts.level].ease; s.pals = opts.side === 'team'; s.royale(CAST, players.map((p) => ({ name: p.name, tint: p.tint })));
    this.seats = players.map((p, i) => ({ p: s.p[i], seen: 0, auto: 0, off: 0 })); for (const { p } of this.seats) { p.warp = 0; p.iv = 0; } this.v = { p: [], loot: [], shots: [], beasts: [] }; this.m = new Map(); this.look(); this.out = new Sender(this.v); this.ev.length = 0;
  }
  start(p) { return { ...this.info, seat: p.seat, tick: this.tick }; }
  seat(p) { return this.seats[p.seat]; }
  // ───────── what the phones see: a plain copy of everything worth drawing
  look() {
    const s = this.s, v = this.v, z = s.zone, keep = (o, f) => { let m = this.m.get(o); if (!m) this.m.set(o, (m = { id: o.id })); f(m, o); m.seen = 0; return m; };
    v.t = s.t; v.left = s.left; v.total = s.total; v.tilt = s.tilt; v.dark = s.dark; v.eyes = s.eyes; v.vault = s.vault; v.hush = max(0, round(s.hush)); v.pals = !!s.pals; v.zone = { x: z.x, y: z.y, z: z.z, r: z.r, i: z.i, s: z.s, t: round(z.t * 10) / 10 }; v.next = z.to ? { x: z.to.x, y: z.to.y, z: z.to.z, r: z.to.r } : null; const c = s.crate; v.crate = c ? { x: c.x, y: r2(c.y), z: c.z, to: c.to, down: c.down || 0 } : null;
    v.p = s.p.map((p) => keep(p, person)); v.loot = s.loot.map((l) => keep(l, loot)); v.shots = s.shots.map((b) => keep(b, shot)); let n = 0; v.beasts = s.beasts.l.map((b) => { b.nid ||= ++this.bid || (this.bid = 1); void n; return keep(b, beast); }); if (this.m.size > 600) { const live = new Set([...s.p, ...s.loot, ...s.shots, ...s.beasts.l]); for (const k of this.m.keys()) if (!live.has(k)) this.m.delete(k); }
  }
  told(e, d) {
    const id = (p) => (p ? (p.beast ? -p.nid || 0 : p.id) : 0), E = (o) => this.ev.push({ e, ...o }), at = (q) => [r2(q.x), r2(q.y), r2(q.z)], mine = (p) => { if (p?.me && p.warp != null && !p.ai) this.stock(p); };
    switch (e) {
      case 'fire': return E({ p: id(d.p), k: d.p.gk, n: d.ends.slice(0, 6).map((q) => [r2(q.x), r2(q.y), r2(q.z), id(q.p), q.n[3], round(q.n[0]), round(q.n[1]), round(q.n[2])]) });
      case 'whoosh': return E({ p: id(d.p), k: d.p.sk, s: d.p.sd }); case 'reload': return E({ p: id(d.p) });
      case 'hurt': return E({ t: id(d.t), by: id(d.by), d: round(d.d), how: d.how, h: d.head ? 1 : 0, b: d.big ? 1 : 0, a: d.armor ? 1 : 0, ...(d.at ? { at: at(d.at) } : {}) });
      case 'boom': return E({ at: at(d) }); case 'take': mine(d.p); return d.p.me ? E({ p: id(d.p), k: d.l.k, i: d.l.tier }) : null; case 'drank': case 'sip': return d.p.me ? E({ p: id(d.p) }) : null; case 'splash': case 'back': case 'squawk': case 'swipe': return E({ p: id(d.p), ...(d.soft ? { soft: 1 } : {}) });
      case 'growl': case 'roar': return E({ p: id(d.p), t: id(d.t) }); case 'bearDown': return E({ p: id(d.p), by: id(d.by) }); case 'gone': return E({ at: at(d.p) }); case 'won': return E({ p: id(d.p) });
      case 'out': case 'lost': return E({ p: id(d.p), by: id(d.by), how: d.how, left: d.left, place: d.place }); case 'spared': mine(d.p); return E({ p: id(d.p), by: id(d.by), how: d.how }); case 'bay': this.put(d.p); mine(d.p); return E({ p: id(d.p) });
      case 'crate': case 'crateDown': return E({ x: r2(d.x), y: r2(d.y), z: r2(d.z), to: d.to }); case 'closing': case 'calm': return E({ i: d.i }); case 'twist': return E({ k: d.k, w: d.e, side: d.side, x: d.x, y: d.y, z: d.z });
      default: return null;
    }
  }
  /** private words for one phone: their pockets, and where they have been put */
  stock(p) { p.iv++; this.ev.push({ e: 'inv', p: p.id, iv: p.iv, s: p.slots.map((q) => (q ? [q.k, q.mag] : 0)), r: { ...p.res }, i: p.sel }); }
  put(p) { p.warp++; this.ev.push({ e: 'put', p: p.id, w: p.warp, at: [r2(p.x), r2(p.y), r2(p.z)], yaw: r2(p.yaw), drop: p.drop ? 1 : 0 }); }
  // ───────── what a phone says
  input(who, bytes) {
    const s = this.s, q = this.seat(who); if (!q || q.off) return; const o = readMe(bytes), p = q.p; q.seen = this.tick; if (q.auto) this.wake(q); if (p.out) return;
    if (o.warp === p.warp && !(p.limbo?.s === 'cold')) { const f = o.f, was = p.drop; Object.assign(p, { x: max(-90, min(90, o.x)), y: max(-3, min(260, o.y)), z: max(-120, min(140, o.z)), yaw: o.yaw, look: o.look, ap: o.ap, act: ACTS[o.act] || null, ground: !!(f & FL.ground), drop: p.drop && f & FL.drop ? 1 : 0, chute: f & FL.chute ? 1 : 0, aimTo: f & FL.aim ? 1 : 0, guardTo: f & FL.guard ? 1 : 0, crouch: f & FL.crouch ? 1 : 0 }); const sw = !!(f & FL.swim); if (sw && !p.swim) s.on('splash', { p }); p.swim = sw; if (was && !p.drop) p.safe = s.t + 9 + 7 * s.ease; }
    if (o.iv === p.iv && o.sel !== p.sel && o.sel < 3 && (o.sel === 2 || p.slots[o.sel])) s.equip(p, o.sel); for (const a of Array.isArray(o.acts) ? o.acts.slice(0, 24) : []) if (Array.isArray(a)) this.act(p, a);
  }
  act(p, [k, a, b, c]) {
    const s = this.s, num = (v, l) => (Number.isFinite(v) ? max(-l, min(l, v)) : 0), hits = (L) => { for (const [kind, id, d, how, f, push, dx, dz] of Array.isArray(L) ? L.slice(0, 12) : []) { const t = kind ? s.beasts.l.find((x) => x.nid === id) : s.p.find((x) => x.id === id); if (!t || t === p || (!GUNS[how] && how !== 'fists')) continue; s.damage(t, max(0, num(d, 170)), p, num(dx, 1), num(dz, 1), { how, head: !!(f & 1), big: !!(f & 2), push: max(0, num(push, 9)) }); } };
    if (p.down || p.hp <= 0) { if (k !== 'o') return; }
    if (k === 's') { const g = GUNS[a]; if (!g || g.melee || p.drop || p.limbo) return; if (p.gun?.k === a) p.gun.mag = max(0, p.gun.mag - 1); p.rec = 1; p.lastShot = s.t; p.safe = 0; s.noise.push({ x: p.x, y: p.y, z: p.z, p, t: s.t }); if (s.noise.length > 12) s.noise.shift(); this.ev.push({ e: 'fire', p: p.id, k: a, n: (Array.isArray(b) ? b : []).slice(0, 6).map((q) => q.slice(0, 8).map((v) => num(v, 400))) }); hits(c); if (p.gun?.mag <= 0) p.auto = 0.35; }
    else if (k === 'f') { if (p.gun?.k !== 'flare' || p.limbo) return; p.gun.mag = 0; p.auto = 0.35; p.lastShot = s.t; p.safe = 0; const [x, y, z] = a.map((v) => num(v, 300)), [vx, vy, vz] = b.map((v) => num(v, 60)); s.shots.push({ id: ++s.id, x, y, z, vx, vy, vz, p, t: 3 }); this.ev.push({ e: 'fire', p: p.id, k: 'flare', n: [] }); }
    else if (k === 'k') { p.strike(num(a, 4), max(0.2, num(b, 1))); s.on('whoosh', { p }); } else if (k === 'h') hits(a); else if (k === 'r') s.reload(p); else if (k === 't') { const l = s.loot.find((q) => q.id === a); if (l && !p.limbo && hypot(l.x - p.x, l.z - p.z) < 4 && abs(l.y - p.y) < 2) s.take(p, l, true); } else if (k === 'd') s.drink(p);
    else if (k === 'o') s.damage(p, max(0, num(a, 200)), b === 'fall' ? p.tby : null, 0, 0, { how: b === 'sea' ? 'sea' : 'fall' }); else if (k === 'g' && p.limbo?.s === 'run') { if (s.chance.signal(p)) { s.shots.push({ id: ++s.id, x: p.x, y: p.y + 1.7, z: p.z, vx: 4, vy: 44, vz: 2, p, t: 2.4 }); this.stock(p); } }
  }
  // ───────── people who drop out: a computer plays on for them until they are back
  sleep(q) { const p = q.p; if (q.auto || p.out || p.limbo) return; q.auto = 1; this.s.brain(p); p.team = 'rival'; p.skill = 0.45; p.to = { x: -13, y: 16.2, z: 4 }; p.swim = false; if (p.y < 1) { p.y = 7.18; p.x = 18; p.z = 0; } p.ground = !p.drop; }
  wake(q) { const p = q.p; if (!q.auto || q.off) return; q.auto = 0; Object.assign(p, { ai: 0, team: 'me', path: null, tgt: null, side: null }); if (p.job) { this.s.nav.drop(p.job); p.job = null; } this.put(p); this.stock(p); }
  away(who) { const q = this.seat(who); if (q) q.gone = this.tick; } back(who) { const q = this.seat(who); if (!q) return; q.gone = 0; q.seen = this.tick; if (!q.p.out && !q.auto) { this.put(q.p); this.stock(q.p); } }
  forfeit(who) { const q = this.seat(who); if (!q || q.off) return; q.off = 1; q.p.off = 1; if (!q.p.out && !this.over) { q.p.limbo = null; this.s.eliminate(q.p, null, 'left'); } }
  get people() { return this.seats.filter((q) => !q.p.out && !q.off).length; }
  get over() { return !!this.s.over || (this.alone > HZ * 2.5); }
  step(n) {
    const s = this.s, dt = 1 / HZ; let send = false; for (let k = 0; k < n; k++) {
      this.tick++; if (!this.people) this.alone = (this.alone || 0) + 1; const H = this.seats.map((q) => q.p).filter((p) => !p.ai && !p.out), D = H.map((p) => { p.vx = p.vy = p.vz = p.toss = p.stagger = 0; return p.down; });
      s.step(dt); for (const p of s.p) if (!p.hide) advance(p, dt);
      H.forEach((p, i) => { if (!p.ai && (p.vx || p.vz || p.vy || p.toss || p.stagger || p.down > D[i])) this.ev.push({ e: 'shove', p: p.id, v: [r2(p.vx), r2(p.vy), r2(p.vz)], down: p.down > D[i] ? min(p.down, 1e6) : 0, st: p.stagger, toss: p.toss, dx: r2(p.dx), dz: r2(p.dz) }); });
      for (const q of this.seats) if (!q.off && !q.auto && !q.p.out && this.tick - max(q.seen, q.gone ? q.gone - STILL + HZ : 0) > STILL) this.sleep(q); if (this.tick % SEND === 0) send = true;
    } if (this.ev.length > 500) this.ev.splice(0, this.ev.length - 500); return send;
  }
  frame() { this.look(); const b = this.out.delta(this.tick, this.ev); this.ev.length = 0; return b; }
  full() { return this.out.full(this.tick); }
  head(who) { return Uint8Array.of(this.seat(who)?.auto ? 1 : 0); }
  results() { const s = this.s, L = this.seats.map((q, i) => ({ seat: i, name: q.p.name, tint: q.p.tint, place: q.p.out ? q.p.place : 1, kos: q.p.kos, dealt: round(q.p.dealt) })); return { board: L.sort((a, b) => a.place - b.place || b.kos - a.kos), secs: round(s.t) }; }
  end() { this.s.reset(); this.m.clear(); }
}
const person = (m, p) => { m.name = p.name; m.fit = p.fit; m.tint = p.tint; m.hu = p.seat != null ? p.seat + 1 : 0; m.x = p.x; m.y = p.y; m.z = p.z; m.yaw = r2(p.yaw % 6.2832); m.hp = round(p.hp); m.armor = round(p.armor); m.gk = p.gk || null; m.aimTo = p.aimTo ? 1 : 0; m.guardTo = p.guardTo ? 1 : 0; m.ap = p.aimTo ? round(p.ap * 20) / 20 : 0; m.act = p.act || null; m.down = p.down > 0 ? 1 : 0; m.dx = p.down ? r2(p.dx) : 0; m.dz = p.down ? r2(p.dz) : 1; m.cr = p.crouch > 0.5 ? 1 : 0; m.out = !!p.out; m.hide = !!p.hide; m.drop = p.drop ? 1 : 0; m.chute = p.chute ? 1 : 0; m.swim = !!p.swim; m.air = p.ground === false ? 1 : 0; m.kos = p.kos; m.place = p.place || 0; m.cocoa = p.cocoa || 0; m.lim = p.limbo ? (p.limbo.s === 'cold' ? 1 : 2) : 0; m.limT = p.limbo ? round(p.limbo.t * 5) / 5 : 0; m.used = p.used ? 1 : 0; m.alert = p.alert ? 1 : 0; m.on = p.ai || p.off ? 0 : 1; },
  loot = (m, l) => { m.k = l.k; m.x = l.x; m.y = l.y; m.z = l.z; m.tier = l.tier; m.n = l.n || 0; m.mag = l.mag || 0; m.res = l.res || 0; m.wait = l.wait ? 1 : 0; }, shot = (m, b) => { m.id = b.id ||= 1e6 + ++SID; m.x = b.x; m.y = b.y; m.z = b.z; },
  beast = (m, b) => { m.id = b.nid; m.k = b.k; m.x = b.x; m.y = b.y; m.z = b.z; m.yaw = r2(b.yaw % 6.2832); m.s = b.s; m.belly = b.belly > 0.5 ? 1 : 0; m.mode = b.mode || null; m.down = b.down > 0 ? 1 : 0; m.swipe = b.swipe > 0 ? 1 : 0; m.hp = round(b.hp); m.hide = !!b.hide; m.name = b.name; };
let SID = 0;
