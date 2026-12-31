/**
 * A thumb stick that starts wherever the thumb lands. The whole lower left of the screen is the stick: touch anywhere there and the ring appears under
 * the thumb. If the thumb wanders past the ring, the ring comes along, so turning back is always a short move. Near an edge the ring's reach shrinks to
 * what the thumb can still travel, so full speed is possible in every direction.
 */
const R = 52, DEAD = 0.13, FULL = 0.72, RUN = 0.8, WALK = 0.6;
export class Pad {
  constructor(el) { this.el = el; this.knob = el.firstElementChild; this.id = null; this.v = [0, 0]; this.run = false; this.x = this.y = this.cx = this.cy = 0; }
  get live() { return this.el.classList.contains('on'); }
  /** the part of the screen that belongs to the left thumb */
  owns(x, y) { const w = innerWidth, h = innerHeight, wide = w > h; return this.live && x < w * (wide ? 0.44 : 0.52) && y > h * (wide ? 0.3 : 0.36); }
  down(id, x, y) { this.id = id; this.cx = this.x = x; this.cy = this.y = y; this.from = [x, y]; this.t = performance.now(); this.far = 0; this.el.classList.add('held'); this.move(x, y); }
  move(x, y) {
    this.x = x; this.y = y; let dx = x - this.cx, dy = y - this.cy; const l = Math.hypot(dx, dy), max = R * 1.3; this.far = Math.max(this.far, Math.hypot(x - this.from[0], y - this.from[1]));
    if (l > max) { this.cx += dx * (1 - max / l); this.cy += dy * (1 - max / l); dx = x - this.cx; dy = y - this.cy; }
    const room = (d) => Math.min(R, Math.max(20, d - 6)), rx = dx < 0 ? room(this.cx) : R, ry = dy > 0 ? room(innerHeight - this.cy) : R; let u = dx / rx, w = dy / ry; const m = Math.hypot(u, w), k = m > DEAD ? Math.min(1, (m - DEAD) / (FULL - DEAD)) / m : 0;
    this.run = m > RUN || (this.run && m > WALK); u *= k; w *= k; this.v = [Math.sign(u) * Math.max(0, Math.abs(u) - 0.07) / 0.93, -w]; const s = Math.min(1, m) / (m || 1); this.draw((dx / rx) * s * R * 0.78, (dy / ry) * s * R * 0.78);
  }
  /** true when it was only a quick tap */
  up() { this.id = null; this.v = [0, 0]; this.run = false; this.el.classList.remove('held', 'fast'); this.el.style.left = this.el.style.top = this.el.style.bottom = ''; this.knob.style.transform = ''; return this.far < 7 && performance.now() - this.t < 260; }
  draw(x, y) { const s = this.el.style; s.left = this.cx + 'px'; s.top = this.cy + 'px'; s.bottom = 'auto'; this.knob.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; this.el.classList.toggle('fast', this.run); }
}
