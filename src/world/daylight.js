import * as THREE from 'three'; import { U } from '../gfx/shared.js'; import { sunlight } from '../gfx/sky.js';
const S = Math.sin, C = Math.cos, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
/** Clock, weather and every light in the scene. hour 0–24. Low polar sun; a short true night so the aurora has a stage. */
export class Daylight {
  constructor(sun) { this.hour = 19.2; this.speed = 1 / 75; this.cover = this.coverT = 0.46; this.fog = this.fogT = 1; this.mist = this.mistT = 1; this.snow = this.snowT = 0; this.aur = this.aurT = 0.0; this.sun = sun || new THREE.DirectionalLight(0xffffff, 1); this.exposure = 1; }
  elevation(h) { const x = ((h - 13) / 24) * Math.PI * 2; return 0.135 + 0.36 * C(x) - 0.02; }
  update(dt) {
    this.hour = (this.hour + dt * this.speed * (this.hour < 4.5 || this.hour > 22.7 ? 1.6 : 1)) % 24; const k = Math.min(1, dt * 0.25); for (const n of ['cover', 'fog', 'mist', 'snow', 'aur']) this[n] += (this[n + 'T'] - this[n]) * k;
    const el = this.elevation(this.hour), az = ((this.hour - 19.2) / 24) * Math.PI * 2 * -1 + Math.PI * 1.03; const sun = U.uSunTrue.value.set(C(el) * C(az), S(el), C(el) * S(az)); this.el = el;
    const night = ss(-0.07, -0.2, el); U.uNight.value = night; const moon = this.moon || (this.moon = new THREE.Vector3(-0.62, 0.36, 0.7).normalize()); const over = 1 - this.snow * 0.72;
    const sg = sunlight(Math.max(S(el), -0.03), 60), sh = sunlight(Math.max(S(el), -0.045), 2200); const low = ss(-0.03, 0.03, el); U.uSunHigh.value.set(...sh).multiplyScalar(ss(-0.075, -0.01, el) * over); const E = 21 * over;
    if (el > -0.055) { U.uSunDir.value.copy(sun); if (sun.y < 0.022) { U.uSunDir.value.y = 0.022; U.uSunDir.value.normalize(); } U.uSunCol.value.set(sg[0] * E * low, sg[1] * E * low, sg[2] * E * low); } else { U.uSunDir.value.copy(moon); const m = ss(-0.09, -0.2, el) * 0.115 * over; U.uSunCol.value.set(0.62 * m, 0.76 * m, 1.0 * m); }
    const d = ss(-0.22, 0.32, el), tw = Math.exp(-(((el + 0.02) / 0.11) ** 2)); const amb = [mix(0.0052, 0.62, d ** 1.7) + tw * 0.05, mix(0.0098, 1.0, d ** 1.7) + tw * 0.075, mix(0.0205, 1.72, d ** 1.7) + tw * 0.15]; const a = this.snow; U.uAmb.value.set(mix(amb[0], amb[1] * 1.15, a), mix(amb[1], amb[1] * 1.2, a), mix(amb[2], amb[1] * 1.35, a)); U.uAmb.value.y += U.uAurora.value * night * 0.006;
    U.uHorizon.value.set(mix(0.012, 1.4, d ** 1.4) + tw * 0.55 + sg[0] * low * 0.8, mix(0.02, 1.7, d ** 1.4) + tw * 0.32 + sg[1] * low * 0.8, mix(0.034, 2.1, d ** 1.4) + tw * 0.3 + sg[2] * low * 0.8).multiplyScalar(0.55 * mix(1, 0.8, a));
    U.uCover.value = this.cover; U.uFog.value = this.fog; U.uMist.value = this.mist; U.uSnowfall.value = this.snow; U.uAurora.value = this.aur * ss(-0.1, -0.24, el);
    const L = this.sun; L.color.setRGB(U.uSunCol.value.x, U.uSunCol.value.y, U.uSunCol.value.z, THREE.LinearSRGBColorSpace); L.intensity = 1.25;
    // the eye adapts
    this.exposure = mix(mix(0.62, 0.22, ss(-0.06, 0.1, el)), mix(0.235, 0.2, ss(0.12, 0.42, el)), ss(0.08, 0.16, el)); this.exposure = mix(this.exposure, 4.3, ss(-0.05, -0.2, el)) * mix(1, 1.15, this.snow);
    // colour grade: warm highlights over blue-green shade by day, violet shade at dusk, cold and slightly bleached in snow, silver at night
    const G = (this.grade ||= { lo: new THREE.Vector3(), hi: new THREE.Vector3(), con: 1, sat: 1 }), gold = ss(0.3, 0.06, el) * ss(-0.05, 0.03, el), dusk = tw * (1 - gold * 0.7), sn = this.snow; const g3 = (v, a, b, c, d, e) => v.set(...[0, 1, 2].map((i) => mix(mix(mix(mix(a[i], b[i], gold), c[i], Math.min(1, dusk)), d[i], night), e[i], sn)));
    g3(G.lo, [0.93, 1.0, 1.07], [0.9, 0.99, 1.1], [0.97, 0.95, 1.12], [0.86, 1.0, 1.12], [0.96, 1.0, 1.05]); g3(G.hi, [1.01, 1.0, 0.98], [1.05, 1.0, 0.92], [1.05, 0.98, 0.97], [0.98, 1.0, 1.02], [0.99, 1.0, 1.01]); G.con = mix(mix(1.03, 1.035, gold), 0.98, sn); G.sat = mix(mix(1.1, 1.14, gold), 0.94, sn);
    this.stamp = Math.round(el * 260) + Math.round(this.snow * 8) * 1000 + Math.round(this.cover * 12) * 1e5;
  }
  set(p) { Object.assign(this, p); for (const n of ['cover', 'fog', 'mist', 'snow', 'aur']) if (p[n] !== undefined) this[n + 'T'] = p[n]; }
}
