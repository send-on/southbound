// The connection to a match room: opens it, keeps it, and gets it back after a tunnel, a lock screen or a lost signal.
export const WHY = { code: 'No match has that code. Check it, or ask for a new link.', full: 'That match is full.', version: 'The game has just been updated. Reload the page to play online.', busy: 'Too many tries. Wait a minute, then try again.', idle: 'The room closed because nobody was playing.', empty: 'That match has ended.', elsewhere: 'You joined this match somewhere else.', down: 'The match server is not answering. You can still play on your own.' };
const OVER = new Set(['code', 'full', 'version', 'busy', 'hello', 'flood', 'size', 'garbled']);
export class Link {
  constructor(base, version, on) { this.base = base; this.v = version; this.on = on; this.code = null; this.token = null; this.live = false; this.tries = 0; }
  open(code, who) { this.who = who; this.code = code; this.shut = false; this.tries = 0; this.since = 0; this.dial(); }
  dial() {
    clearTimeout(this.timer); if (this.shut) return; let ws; const first = !this.id; try { ws = new WebSocket(`${this.base}/${this.code ? 'join/' + this.code : 'new'}`); } catch { return this.fail('down'); } this.ws = ws; ws.binaryType = 'arraybuffer'; const slow = setTimeout(() => ws.readyState !== 1 && ws.close(), 9000);
    ws.onopen = () => { clearTimeout(slow); ws.send(JSON.stringify({ t: 'hi', v: this.v, token: this.token || undefined, ...this.who })); };
    ws.onmessage = (e) => { if (this.ws !== ws) return; this.heard = performance.now(); if (typeof e.data !== 'string') { this.on.data?.(e.data, performance.now()); return; } const m = JSON.parse(e.data); if (m.t === 'err') { this.why = m.why; return; } if (m.t === 'you') { this.token = m.token; this.id = m.id; this.code = m.code; this.tries = 0; this.since = 0; this.live = true; this.on.up?.(first); } this.on[m.t]?.(m); };
    ws.onclose = (e) => { clearTimeout(slow); if (this.ws !== ws || this.shut) return; this.live = false; const why = this.why || (e.code >= 4000 ? e.reason : ''); this.why = null; if (e.code === 4001 || e.code === 4002 || OVER.has(why)) return this.fail(why || 'empty'); if (!this.id) return ++this.tries < 3 ? (this.timer = setTimeout(() => this.dial(), 700)) : this.fail('down'); this.since = this.since || Date.now(); if (Date.now() - this.since > 90e3) return this.fail('down'); this.on.lost?.(); this.timer = setTimeout(() => this.dial(), Math.min(4000, 250 * 2 ** this.tries++)); };
  }
  // back from the lock screen: do not wait for the next try. A line can look open and be dead, so ask, and dial again if nobody answers.
  nudge() { if (this.shut || !this.id) return; if (!this.ws || this.ws.readyState > 1) { this.tries = 0; this.dial(); return; } const t = performance.now(); this.say({ t: 'ping' }); clearTimeout(this.ask); this.ask = setTimeout(() => { if (!this.shut && (this.heard || 0) < t) this.again(); }, 2500); }
  again() { const w = this.ws; this.ws = null; this.live = false; try { w?.close(); } catch { /* already gone */ } this.tries = 0; this.since = this.since || Date.now(); this.on.lost?.(); this.dial(); }
  // called often during a match, when something should arrive twenty times a second
  watch() { if (this.live && performance.now() - (this.heard || 0) > 4000) this.again(); }
  fail(why) { this.close(); this.on.gone?.(why); }
  say(o) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(o)); } bytes(b) { if (this.ws?.readyState === 1 && this.live && this.ws.bufferedAmount < 4000) this.ws.send(b); }
  close(bye) { if (bye) this.say({ t: 'bye' }); this.shut = true; this.live = false; clearTimeout(this.timer); clearTimeout(this.ask); const w = this.ws; this.ws = null; try { w?.close(); } catch { /* already gone */ } }
}
