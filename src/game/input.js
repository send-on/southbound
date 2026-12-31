import { Pad } from './pad.js';
/** Keyboard, mouse, touch joystick and pinch, reduced to: move (x,y), look (dx,dy), zoom, and named presses. */
export class Input {
  constructor(el, stick) {
    this.keys = new Set(); this.look = [0, 0]; this.zoom = 0; this.press = new Set(); this.touch = matchMedia('(pointer: coarse)').matches; this.pad = new Pad(stick); this.pinch = false; this.lookAt = 0; this.el = el; this.sens = Math.min(5, Math.max(0.1, +localStorage.getItem('sb.sens') || 1)); this.auto = localStorage.getItem('sb.auto') !== '0'; this.steer = localStorage.getItem('sb.steer') === '0' ? 0 : 1; this.enabled = false; this.dragging = false; this.mb = {}; this.lockedAt = 0; document.addEventListener('pointerlockchange', () => { this.lockedAt = document.pointerLockElement === el ? performance.now() : 0; this.mb = {}; });
    addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT') return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault(); if (!e.repeat) this.press.add(e.code); this.keys.add(e.code); }); addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.mb = {}; });
    const P = new Map(); let pinch = 0; const pad = this.pad, gap = () => { const a = [...P.values()]; return Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); }; el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('mousedown', (e) => { if (document.pointerLockElement !== el) return; this.mb[e.button] = true; this.press.add('M' + e.button); }); addEventListener('mouseup', (e) => { this.mb[e.button] = false; });
    el.addEventListener('pointerdown', (e) => {
      if (document.pointerLockElement === el) return; try { el.setPointerCapture(e.pointerId); } catch {} if (this.touch && pad.id === null && pad.owns(e.clientX, e.clientY)) { pad.down(e.pointerId, e.clientX, e.clientY); return; }
      P.set(e.pointerId, [e.clientX, e.clientY]); this.dragging = true; this.moved = 0; if (P.size === 2) pinch = gap(); });
    el.addEventListener('pointermove', (e) => {
      if (document.pointerLockElement === el) { if (performance.now() - this.lockedAt < 90 || Math.abs(e.movementX) + Math.abs(e.movementY) > 700) return; this.look[0] += e.movementX; this.look[1] += e.movementY; return; }
      if (e.pointerId === pad.id) { pad.move(e.clientX, e.clientY); return; } const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (P.size === 2 && this.pinch) { const d = gap(); this.zoom += (d - pinch) * 0.006; pinch = d; return; } this.moved += Math.abs(dx) + Math.abs(dy); this.drag(dx, dy); });
    const up = (e) => { if (e.pointerId === pad.id) { if (pad.up()) this.press.add('Tap'); return; } if (!P.delete(e.pointerId)) return; this.dragging = P.size > 0; if (!this.dragging && this.moved < 6) this.press.add('Tap'); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', (e) => { if (e.pointerId === pad.id) pad.up(); }); addEventListener('blur', () => { if (pad.id !== null) pad.up(); P.clear(); this.dragging = false; }); el.addEventListener('wheel', (e) => { this.zoom -= Math.sign(e.deltaY) * 0.12; e.preventDefault(); }, { passive: false });
  }
  /** a finger or mouse dragging the view: small moves stay precise, a flick turns you right round */
  drag(dx, dy) { const now = performance.now(), dt = Math.min(60, Math.max(4, now - (this.dragT || 0))); this.dragT = this.lookAt = now; if (!this.touch) { this.look[0] += dx * 1.15; this.look[1] += dy * 1.15; return; } const v = (this.dragV = (this.dragV || 0) * 0.6 + (Math.hypot(dx, dy) / dt) * 0.4), k = 1.9 * (1 + Math.min(1.5, Math.max(0, v - 0.25) * 1.25)) * (this.steady ? 0.62 : 1); this.look[0] += dx * k; this.look[1] += dy * k * 0.78; }
  axis() { if (this.pad.id !== null && !this.pad.live) this.pad.up(); const k = (a, b) => (this.keys.has(a) || this.keys.has(b) ? 1 : 0); let x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + this.pad.v[0], y = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') + this.pad.v[1]; const l = Math.hypot(x, y); return l > 1 ? [x / l, y / l] : [x, y]; }
  run() { return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.pad.run; }
  hit(...c) { for (const k of c) if (this.press.has(k)) { this.press.delete(k); return true; } return false; }
  takeLook() { const l = this.look; this.look = [0, 0]; const k = 0.0027 * this.sens * (this.fine || 1); return [l[0] * k, l[1] * k]; }
  takeZoom() { const z = this.zoom; this.zoom = 0; return z; }
  end() { this.press.clear(); }
}
