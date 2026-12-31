// The match server on Cloudflare: one small room per match. Nothing about players is stored; a code and its settings are kept for a quarter of an hour.
import { DurableObject } from 'cloudflare:workers'; import { SHIP, VERSION } from './gen/ship.js'; import { makeGame } from './match.js'; import { Room, CODE, codeOk, KEEP } from './room.js';
const game = makeGame(SHIP, VERSION), HEAD = { 'access-control-allow-origin': '*', 'cache-control': 'no-store' };
const allowed = (o, env) => { try { const u = new URL(o); return (env.ORIGINS || '').split(' ').some((p) => (p.startsWith('*') ? u.hostname.endsWith(p.slice(1)) : u.hostname === p || u.host === p)); } catch { return false; } };
const makeCode = () => { const b = crypto.getRandomValues(new Uint8Array(20)); let s = ''; for (const v of b) if (v < 240 && s.length < 5) s += CODE[v % 20]; return s.length === 5 ? s : makeCode(); };
// how often one address may knock, kept only in memory
const seen = new Map(); function knocks(ip) { const n = Date.now(); if (seen.size > 5000) seen.clear(); const k = seen.get(ip) || { t: n, c: 0 }; if (n - k.t > 60e3) { k.t = n; k.c = 0; } k.c++; seen.set(ip, k); return k.c > 60; }
const refuse = (why) => { const [a, b] = Object.values(new WebSocketPair()); b.accept(); b.send(JSON.stringify({ t: 'err', why })); b.close(4000, why); return new Response(null, { status: 101, webSocket: a }); };
export default {
  async fetch(req, env) {
    const u = new URL(req.url); if (u.pathname === '/' || u.pathname === '/version') return Response.json({ game: 'southbound', version: VERSION }, { headers: HEAD }); const ws = req.headers.get('upgrade')?.toLowerCase() === 'websocket', m = /^\/(new|join)(?:\/([A-Za-z]{5}))?$/.exec(u.pathname); if (!m || !ws) return new Response('Not found', { status: 404, headers: HEAD }); if (!allowed(req.headers.get('origin'), env)) return new Response('Not allowed', { status: 403 }); if (knocks(req.headers.get('cf-connecting-ip') || '?')) return refuse('busy');
    if (m[1] === 'join') { const c = (m[2] || '').toUpperCase(); if (!codeOk(c)) return refuse('code'); return env.ROOMS.get(env.ROOMS.idFromName(c)).fetch('https://room/join/' + c, { headers: { upgrade: 'websocket' } }); }
    for (let i = 0; i < 5; i++) { const c = makeCode(), r = await env.ROOMS.get(env.ROOMS.idFromName(c)).fetch('https://room/new/' + c, { headers: { upgrade: 'websocket' } }); if (r.status !== 409) return r; } return refuse('busy');
  },
};
export class SouthboundRoom extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.room = null; ctx.blockConcurrencyWhile(async () => { this.saved = (await ctx.storage.get('room')) || null; }); }
  env_() { const s = this.ctx.storage; return { now: () => Date.now(), every: (ms, f) => { const t = setInterval(f, ms); return () => clearInterval(t); }, id: () => crypto.randomUUID(), seed: () => crypto.getRandomValues(new Uint32Array(1))[0] >>> 1, save: (o) => { this.saved = { ...o, until: Date.now() + KEEP }; s.put('room', this.saved); s.setAlarm(Date.now() + KEEP); }, gone: () => { const o = this.room?.opts; this.room = null; if (o) { this.saved = { opts: o, until: Date.now() + KEEP }; s.put('room', this.saved); s.setAlarm(Date.now() + KEEP); } } }; }
  async alarm() { if (this.room) { this.ctx.storage.setAlarm(Date.now() + KEEP); return; } this.saved = null; await this.ctx.storage.deleteAll(); }
  async fetch(req) {
    const [, how, code] = new URL(req.url).pathname.split('/'), live = this.room || (this.saved && this.saved.until > Date.now()); if (how === 'new' && live) return new Response(null, { status: 409 }); if (how === 'join' && !live) return refuse('code'); if (!this.room) this.room = new Room(game, this.env_(), code, this.saved);
    const [a, sock] = Object.values(new WebSocketPair()); sock.accept(); sock.binaryType = 'arraybuffer'; let in_ = false; const room = this.room, out = (why) => { try { sock.send(JSON.stringify({ t: 'err', why })); sock.close(4000, why); } catch { /* gone */ } }, late = setTimeout(() => !in_ && out('hello'), 8000);
    sock.addEventListener('message', (e) => { if (room.closed) return out('code'); if (!in_) { let m = null; try { if (typeof e.data === 'string' && e.data.length < 600) m = JSON.parse(e.data); } catch { /* not ours */ } const r = room.join(sock, m); if (typeof r === 'string') return out(r); in_ = true; clearTimeout(late); return; } const why = room.message(sock, e.data); if (why) { room.lost(sock); out(why); } }); const bye = () => { clearTimeout(late); room.lost(sock); try { sock.close(); } catch { /* fine */ } }; sock.addEventListener('close', bye); sock.addEventListener('error', bye);
    return new Response(null, { status: 101, webSocket: a });
  }
}
