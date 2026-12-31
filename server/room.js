// A game room with no idea which game it runs. It keeps the lobby, the host, invites, drop-outs and the clock,
// and hands the playing to a `game` object. To reuse it for another game, write another game object (see match.js).
//
// game: { max, hz, version, hello(msg, player), opts(new, old), ready(players, opts) -> reason or null, create(players, opts, seed) -> match }
// match: { start(player), step(ticks) -> send now?, frame() -> bytes, head(player) -> bytes, full() -> bytes, input(player, bytes), away(player), back(player),
//          forfeit(player), over -> bool, people -> number still playing, results() -> { [seat]: {...} }, end() }
const LOBBY_IDLE = 30 * 60e3, EMPTY = 15 * 60e3, GONE_LOBBY = 3 * 60e3, GONE_MATCH = 45e3, HOST_WAIT = 12e3, AFTER = 4500;
export const CODE = 'BCDFGHJKLMNPQRSTVWXZ', codeOk = (c) => /^[BCDFGHJKLMNPQRSTVWXZ]{5}$/.test(c || '');
export class Room {
  // env: { now(), every(ms, fn) -> stop, after(ms, fn) -> stop, save(obj|null), id() -> secret, seed() -> int, log(text) }
  constructor(game, env, code, saved = null) { this.g = game; this.env = env; this.code = code; this.players = new Map(); this.opts = game.opts(saved?.opts || {}); this.state = 'lobby'; this.match = null; this.last = null; this.host = null; this.nid = 1; this.touch = env.now(); this.stopBeat = env.every(1000, () => this.beat()); env.save({ opts: this.opts }); }
  on() { return [...this.players.values()].filter((p) => p.sock); }
  tell(p, o) { if (p.sock) try { p.sock.send(typeof o === 'string' || o instanceof Uint8Array ? o : JSON.stringify(o)); } catch { this.lost(p.sock); } }
  all(o) { const s = typeof o === 'string' || o instanceof Uint8Array ? o : JSON.stringify(o); for (const p of this.players.values()) this.tell(p, s); }
  view(p) { return { t: 'room', code: this.code, you: p.id, host: this.host, state: this.state, opts: this.opts, max: this.g.max, last: this.last, players: [...this.players.values()].map((q) => ({ id: q.id, name: q.name, tint: q.tint, wins: q.wins, on: !!q.sock, in: q.seat != null })) }; }
  share() { for (const p of this.players.values()) this.tell(p, this.view(p)); }
  // the first message on a new connection. Returns the player, or the reason it was turned away.
  join(sock, m) {
    if (m?.t !== 'hi') return 'hello'; if (m.v !== this.g.version) return 'version'; this.touch = this.env.now(); let p = m.token ? [...this.players.values()].find((q) => q.token === m.token) : null;
    if (p) { const old = p.sock; p.sock = null; if (old && old !== sock) { this.by(old, null); try { old.close(4001, 'elsewhere'); } catch { /* already gone */ } } } else { if (this.players.size >= this.g.max) { const q = [...this.players.values()].find((x) => !x.sock && x.seat == null); if (!q) return 'full'; this.players.delete(q.id); } p = { id: this.nid++, token: this.env.id(), wins: 0, seat: null, sock: null }; this.players.set(p.id, p); this.g.hello(m, p, [...this.players.values()]); }
    p.sock = sock; p.gone = 0; this.by(sock, p); if (this.host == null || !this.players.get(this.host)) this.host = p.id; this.tell(p, { t: 'you', token: p.token, id: p.id, code: this.code }); this.share(); if (this.match && p.seat != null) { this.match.back(p); this.enter(p); if (!this.stop) this.run(); } return p;
  }
  by(sock, p) { this.socks = this.socks || new Map(); p ? this.socks.set(sock, p) : this.socks.delete(sock); }
  enter(p) { this.tell(p, { t: 'start', ...this.match.start(p) }); this.tell(p, join(this.match.head(p), this.match.full())); }
  lost(sock) { const p = this.socks?.get(sock); if (!p) return; this.by(sock, null); if (p.sock !== sock) return; p.sock = null; p.gone = this.env.now(); this.match && p.seat != null && this.match.away(p, 'lost'); this.share(); }
  leave(p) { if (this.match && p.seat != null) this.match.forfeit(p); if (p.sock) { this.by(p.sock, null); const s = p.sock; p.sock = null; try { s.close(1000, 'bye'); } catch { /* fine */ } } this.players.delete(p.id); if (this.host === p.id) this.rehost(); this.share(); }
  rehost() { const on = this.on(); this.host = (on.find((p) => p.seat != null) || on[0] || [...this.players.values()][0])?.id ?? null; }
  // returns a reason to close the connection, or nothing
  message(sock, data) {
    const p = this.socks?.get(sock); if (!p) return 'hello'; const n = this.env.now(); p.tokens = Math.min(80, (p.tokens ?? 80) + ((n - (p.tm || n)) / 1000) * 32); p.tm = n; if ((p.tokens -= 1) < 0) return 'flood';
    if (typeof data !== 'string') { if (data.byteLength > 2000) return 'size'; if (this.match && p.seat != null) { this.touch = n; try { this.match.input(p, new Uint8Array(data)); } catch { return 'garbled'; } } return; }
    if (data.length > 600) return 'size'; let m; try { m = JSON.parse(data); } catch { return 'garbled'; } if (!m || typeof m !== 'object') return 'garbled'; this.touch = n; const boss = p.id === this.host;
    if (m.t === 'me') { if (p.seat != null && this.match) return; this.g.hello(m, p, [...this.players.values()]); this.share(); } else if (m.t === 'opts' && boss && this.state === 'lobby') { this.opts = this.g.opts(m, this.opts); this.env.save({ opts: this.opts }); this.share(); } else if (m.t === 'go' && boss && this.state === 'lobby') { const why = this.g.ready(this.on(), this.opts); if (why) this.tell(p, { t: 'no', why }); else this.begin(); } else if (m.t === 'ping') this.tell(p, { t: 'pong' }); else if (m.t === 'bye') this.leave(p); else if (m.t === 'away' && this.match && p.seat != null) this.match.away(p, 'hidden');
  }
  begin() { const P = this.on().slice(0, this.g.max); for (const p of this.players.values()) p.seat = null; P.forEach((p, i) => (p.seat = i)); this.match = this.g.create(P, this.opts, this.env.seed()); this.state = 'playing'; this.last = null; this.fast = 0; this.overAt = 0; this.ticks = 0; this.share(); this.first = this.match.full(); for (const p of P) this.enter(p); this.run(); }
  run() { this.t0 = this.env.now() - (this.ticks * 1000) / this.g.hz; this.stop = this.env.every(Math.floor(1000 / this.g.hz), () => { try { this.loop(); } catch (e) { console.error('match stopped', e); if (this.match) this.finish(); else this.halt(); } }); } // a fault ends the match and brings everyone back to the lobby
  halt() { this.stop?.(); this.stop = null; }
  loop() {
    const M = this.match, now = this.env.now(); if (!M) return this.halt(); let n = Math.floor(((now - this.t0) * this.g.hz) / 1000) - this.ticks; if (n <= 0) return; if (n > 30) { this.t0 += ((n - 6) * 1000) / this.g.hz; n = 6; } this.ticks += n;
    if (this.fast) { for (let i = 0; i < 40 && !M.over; i++) M.step(6); if (M.over) this.finish(); return; }
    for (let i = 0; i < n; i++) if (M.step(1)) { const f = M.frame(); for (const p of this.players.values()) if (p.sock && p.seat != null) this.tell(p, join(M.head(p), f)); }
    if (M.over) { this.overAt = this.overAt || now; if (now - this.overAt > AFTER) this.finish(); } else if (!M.people) { this.lonely = this.lonely || now; if (now - this.lonely > 4000) this.fast = 1; } else this.lonely = 0;
  }
  finish() { this.halt(); const M = this.match, R = M.results(); this.last = { board: R.board, won: null }; for (const p of this.players.values()) if (p.seat != null) { const c = R.board.find((q) => q.seat === p.seat); if (c) { c.id = p.id; if (c.place === 1) { p.wins++; this.last.won = p.id; } } p.seat = null; } M.end(); this.match = null; this.state = 'lobby'; this.lonely = 0; this.touch = this.env.now(); this.share(); }
  // once a second: tidy up after people who left, and close the room when nobody is there
  beat() {
    const n = this.env.now(), on = this.on(); for (const p of [...this.players.values()]) if (!p.sock && n - p.gone > (this.match && p.seat != null ? GONE_MATCH : GONE_LOBBY)) { if (this.match && p.seat != null) this.match.forfeit(p); this.players.delete(p.id); if (this.host === p.id) this.rehost(); this.share(); }
    const h = this.players.get(this.host); if (on.length && (!h || (!h.sock && n - h.gone > HOST_WAIT))) { this.host = on[0].id; this.share(); }
    if (!on.length) { if (this.stop) this.halt(); this.quiet = this.quiet || n; if (n - this.quiet > GONE_MATCH) { this.close('empty'); } return; } this.quiet = 0; if (this.match && !this.stop) this.run();
    if (n - this.touch > LOBBY_IDLE) this.close('idle');
  }
  close(why) { this.halt(); this.stopBeat(); this.match?.end(); this.match = null; this.closed = true; for (const p of this.players.values()) if (p.sock) try { p.sock.close(4002, why); } catch { /* fine */ } this.players.clear(); this.env.gone?.(why); }
}
export const KEEP = EMPTY;
const join = (a, b) => { const o = new Uint8Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; };
