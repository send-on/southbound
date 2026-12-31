// Turns a running match into small binary updates and back. It walks whatever lists, numbers and flags the view object holds,
// so a new item or field travels by itself. (Same design as the author's other online games.)
const SCALE = 200, enc = new TextEncoder(), dec = new TextDecoder();
export class Writer {
  constructor(n = 4096) { this.b = new Uint8Array(n); this.n = 0; }
  need(k) { if (this.n + k > this.b.length) { const b = new Uint8Array(Math.max(this.b.length * 2, this.n + k)); b.set(this.b); this.b = b; } }
  u8(v) { this.need(1); this.b[this.n++] = v; }
  u(v) { this.need(8); while (v > 127) { this.b[this.n++] = (v % 128) | 128; v = Math.floor(v / 128); } this.b[this.n++] = v; }
  i(v) { this.u(v < 0 ? -v * 2 - 1 : v * 2); }
  f64(v) { this.need(8); new DataView(this.b.buffer).setFloat64(this.n, v); this.n += 8; }
  s(t) { const e = enc.encode(t); this.u(e.length); this.need(e.length); this.b.set(e, this.n); this.n += e.length; }
  raw(a) { this.need(a.length); this.b.set(a, this.n); this.n += a.length; }
  done() { return this.b.slice(0, this.n); }
}
export class Reader {
  constructor(b) { this.b = b instanceof Uint8Array ? b : new Uint8Array(b); this.n = 0; }
  u8() { if (this.n >= this.b.length) throw new RangeError('short message'); return this.b[this.n++]; }
  i8() { const v = this.u8(); return v > 127 ? v - 256 : v; }
  u() { let v = 0, m = 1; for (let i = 0; i < 8; i++) { const c = this.u8(); v += (c & 127) * m; if (c < 128) return v; m *= 128; } throw new RangeError('bad number'); }
  i() { const v = this.u(); return v % 2 ? -(v + 1) / 2 : v / 2; }
  f64() { const v = new DataView(this.b.buffer, this.b.byteOffset).getFloat64(this.n); this.n += 8; return v; }
  s() { const l = this.u(); if (this.n + l > this.b.length) throw new RangeError('short message'); const t = dec.decode(this.b.subarray(this.n, this.n + l)); this.n += l; return t; }
}
const plain = (v) => v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype;
const NONE = Symbol('none');

// The match itself is list "" with one entry; every array of objects on it is a list of its own.
export class Sender {
  constructor(match) { this.m = match; this.names = []; this.nid = new Map(); this.recs = new Map(); this.lists = new Map(); this.sentNames = 0; this.w = new Writer(); this.scan(null); }
  id(n) { let i = this.nid.get(n); if (i == null) { i = this.names.length; this.names.push(n); this.nid.set(n, i); } return i; }
  list(n) { let l = this.lists.get(n); if (!l) this.lists.set(n, (l = { n, next: 0, live: new Map() })); return l; }
  rec(l, o) { let r = this.recs.get(o); if (!r) { r = { o, l, id: l.next++, v: new Map(), sub: new Map(), stamp: 0 }; this.recs.set(o, r); l.live.set(r.id, r); } return r; }
  // registers what is new, then notes every value that changed since last time. out: [list, removed ids, [[rec, changes]]]
  scan(out) {
    const m = this.m, st = (this.st = (this.st || 0) + 1), G = [[this.list(''), [m]]]; for (const k in m) { const v = m[k]; if (Array.isArray(v) && (v.length === 0 || (v[0] && typeof v[0] === 'object'))) { if (!v.length && !this.lists.has(k)) continue; G.push([this.list(k), v]); } }
    for (const [l, a] of G) for (const o of a) this.rec(l, o).stamp = st;
    for (const [l, a] of G) { const gone = []; for (const r of l.live.values()) if (r.stamp !== st) { gone.push(r.id); l.live.delete(r.id); this.dead = this.dead || []; this.dead.push(r); } const ch = []; for (const o of a) { const r = this.recs.get(o), c = []; this.diff(r, o, '', c); if (c.length || r.fresh !== false) ch.push([r, c]); r.fresh = false; } if (out && (gone.length || ch.length)) out.push([l, gone, ch]); }
  }
  diff(r, o, pre, c) {
    for (const k in o) { const v = o[k], t = typeof v; const n = pre + k; let q; if (t === 'number') q = Math.abs(v) < 1e7 ? Math.round(v * SCALE) : Number.isFinite(v) ? { f: v } : null; else if (t === 'boolean' || t === 'string') q = v; else if (v == null) q = null; else if (t === 'object') { const e = this.recs.get(v); if (e) q = e; else if (!pre && plain(v)) { const i = this.id(n); if (r.v.get(i) !== NONE || r.sub.get(i) !== v) { this.drop(r, n); r.v.set(i, NONE); r.sub.set(i, v); c.push([i, NONE]); } this.diff(r, v, n + '.', c); continue; } else continue; } else continue;
      const i = this.id(n), p = r.v.get(i); if (p === q || (p?.f != null && p.f === q?.f)) continue; if (p === NONE) this.drop(r, n); r.v.set(i, q); c.push([i, q, typeof p === 'number' ? p : 0]); }
  }
  drop(r, n) { for (const j of r.v.keys()) if (this.names[j].startsWith(n + '.')) r.v.delete(j); }
  val(w, i, q, p) { if (typeof q === 'number') { w.u(i * 2); w.i(q - p); return; } w.u(i * 2 + 1); if (q === null) w.u8(0); else if (q === true) w.u8(1); else if (q === false) w.u8(2); else if (typeof q === 'string') { w.u8(3); w.s(q); } else if (q === NONE) w.u8(5); else if (q.f != null) { w.u8(6); w.f64(q.f); } else { w.u8(4); w.u(this.id(q.l.n)); w.u(q.id); } }
  body(w, G) { w.u(G.length); for (const [l, gone, ch] of G) { w.u(this.id(l.n)); w.u(gone.length); for (const g of gone) w.u(g); w.u(ch.length); for (const [r, c] of ch) { w.u(r.id); w.u(c.length); for (const [i, q, p = 0] of c) this.val(w, i, q, p); } } }
  names_(w, from) { w.u(from); w.u(this.names.length - from); for (let i = from; i < this.names.length; i++) w.s(this.names[i]); }
  events(ev) { return ev.length ? JSON.stringify(ev, (k, v) => { if (v && typeof v === 'object' && !Array.isArray(v)) { const r = this.recs.get(v); if (r) return ['@', r.l.n, r.id]; } return typeof v === 'number' ? Math.round(v * 1000) / 1000 : v; }) : ''; }
  // what changed since the last call, for everyone who is up to date
  delta(tick, ev = []) { const G = [], w = this.w; this.scan(G); for (const [l] of G) this.id(l.n); const e = this.events(ev); w.n = 0; w.u8(0); w.u(tick); const b = new Writer(1024); this.body(b, G); this.names_(w, this.sentNames); this.sentNames = this.names.length; w.raw(b.b.subarray(0, b.n)); w.s(e); if (this.dead) { for (const r of this.dead) this.recs.delete(r.o); this.dead = null; } return w.done(); }
  // everything as of the last delta, for someone who has just arrived
  full(tick) { const G = [], w = new Writer(16384), b = new Writer(16384); for (const l of this.lists.values()) G.push([l, [], [...l.live.values()].map((r) => [r, [...r.v].map(([i, q]) => [i, q, 0])])]); this.body(b, G); w.u8(1); w.u(tick); this.names_(w, 0); w.raw(b.b.subarray(0, b.n)); w.s(''); return w.done(); }
}

// Reads the updates. Values are kept per entry so that small differences can be added up.
export class Receiver {
  constructor() { this.names = []; this.v = new Map(); }
  read(bytes) {
    const r = bytes instanceof Reader ? bytes : new Reader(bytes), full = r.u8() === 1, tick = r.u(), N = this.names; if (full) { N.length = 0; this.v.clear(); } const at = r.u(); for (let n = r.u(), i = 0; i < n; i++) N[at + i] = r.s(); const ops = [];
    for (let g = r.u(); g > 0; g--) { const list = N[r.u()], gone = [], set = []; for (let n = r.u(); n > 0; n--) { const id = r.u(); gone.push(id); this.v.delete(list + '|' + id); } for (let n = r.u(); n > 0; n--) { const id = r.u(), key = list + '|' + id; let V = this.v.get(key); if (!V) this.v.set(key, (V = new Map())); const c = []; for (let f = r.u(); f > 0; f--) { const h = r.u(), i = Math.floor(h / 2), name = N[i]; let v; if (h % 2 === 0) { const q = (V.get(i) || 0) + r.i(); V.set(i, q); v = q / SCALE; } else { V.delete(i); const t = r.u8(); if (t === 0 || t === 5) { v = t ? SUB : null; for (const j of V.keys()) if (N[j].startsWith(name + '.')) V.delete(j); } else if (t === 1) v = true; else if (t === 2) v = false; else if (t === 3) v = r.s(); else if (t === 4) v = { ref: [N[r.u()], r.u()] }; else v = r.f64(); } c.push([name, v]); } set.push([id, c]); } ops.push([list, gone, set]); }
    const e = r.s(); return { full, tick, ops, ev: e ? JSON.parse(e) : [] };
  }
}
export const SUB = Symbol('sub');


// What a phone tells the server about its own player, ten or so times a second: where they stand, how they look, and what they just did.
export const ACTS = [null, 'swim', 'fall', 'chute', 'air', 'win'], FL = { ground: 1, swim: 2, drop: 4, chute: 8, aim: 16, guard: 32, crouch: 64 };
export function packMe(o, acts) { const w = new Writer(256), h = (v, k) => w.i(Math.round((v || 0) * k)); w.u8(1); w.u(o.seq); w.u(o.warp || 0); w.u(o.iv || 0); w.u8(o.f); h(o.x, 100); h(o.y, 100); h(o.z, 100); h(o.vx, 10); h(o.vz, 10); h(o.yaw, 100); h(o.look, 100); h(o.ap, 100); w.u8(o.act); w.u8(o.sel); w.s(acts.length ? JSON.stringify(acts) : ''); return w.done(); }
export function readMe(bytes) { const r = new Reader(bytes); if (r.u8() !== 1) throw new RangeError('unknown message'); const o = { seq: r.u(), warp: r.u(), iv: r.u(), f: r.u8(), x: r.i() / 100, y: r.i() / 100, z: r.i() / 100, vx: r.i() / 10, vz: r.i() / 10, yaw: r.i() / 100, look: r.i() / 100, ap: r.i() / 100, act: r.u8(), sel: r.u8() }, s = r.s(); o.acts = s ? JSON.parse(s) : []; return o; }
