// Every graphics choice in one place. A preset sets how much work each stage does; a switch turns a whole stage on or off while playing.
const PRESETS = {
  // textures of light and weather · resolution · shadows (near = sharp map that follows the eye, shadow = single map) · per-pixel stages (0 = off)
  ultra: { name: 'Ultra', pr: 1.75, msaa: 4, clouds: 2048, cloudTiles: 16, cloudSteps: 96, cloudPeriod: 14, tilesPerFrame: 2, aurora: 768, waves: 256, ripple: 640, oceanA: 288, oceanR: 200, aniso: 12, fogSteps: 28, fogScale: 0.5, reflScale: 0.6, shadowRes: 1024, bloomLevels: 7, env: 256, terrainErr: 2.2, terrainTiles: 10, floes: 3400, bergLod: 520, shadow: 2048, near: 3072, penguins: 260, people: 1, ao: 18, shafts: 26, ssr: 34, dof: 26, coat: 1, lens: 1, lampN: 4, motes: 1500 },
  high: { name: 'High', pr: 1.35, msaa: 4, clouds: 2048, cloudTiles: 16, cloudSteps: 80, cloudPeriod: 16, tilesPerFrame: 1, aurora: 512, waves: 256, ripple: 512, oceanA: 224, oceanR: 160, aniso: 8, fogSteps: 18, fogScale: 0.5, reflScale: 0.5, shadowRes: 1024, bloomLevels: 6, env: 256, terrainErr: 3.2, terrainTiles: 8, floes: 2600, bergLod: 380, shadow: 2048, near: 2048, penguins: 220, people: 1, ao: 11, shafts: 16, ssr: 22, dof: 14, coat: 1, lens: 1, lampN: 4, motes: 1100 },
  balanced: { name: 'Balanced', pr: 1.1, msaa: 2, clouds: 1024, cloudTiles: 8, cloudSteps: 64, cloudPeriod: 16, tilesPerFrame: 1, aurora: 384, waves: 256, ripple: 384, oceanA: 160, oceanR: 128, aniso: 4, fogSteps: 12, fogScale: 0.4, reflScale: 0.42, shadowRes: 512, bloomLevels: 6, env: 128, terrainErr: 5, terrainTiles: 8, floes: 1700, bergLod: 240, shadow: 2048, near: 1024, penguins: 160, people: 1, lite: 1, shadowEvery: 2, ao: 6, shafts: 9, ssr: 12, dof: 8, coat: 0, lens: 1, lampN: 3, motes: 600 },
  performance: { name: 'Performance', pr: 0.85, msaa: 0, clouds: 1024, cloudTiles: 8, cloudSteps: 48, cloudPeriod: 18, tilesPerFrame: 1, aurora: 256, waves: 128, ripple: 256, oceanA: 120, oceanR: 96, aniso: 2, fogSteps: 7, fogScale: 0.33, reflScale: 0.34, shadowRes: 512, bloomLevels: 5, env: 128, terrainErr: 8, terrainTiles: 6, floes: 900, bergLod: 140, shadow: 1024, near: 0, penguins: 100, people: 0.6, lite: 1, shadowEvery: 3, ao: 4, shafts: 5, ssr: 0, dof: 0, coat: 0, lens: 0, lampN: 2, motes: 260 },
};
const OLD = { low: 'performance', medium: 'balanced' }, KEY = 'sb.gfx', read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
export const GraphicsSettings = {
  presets: PRESETS, order: ['performance', 'balanced', 'high', 'ultra'],
  /** stages a player can switch off without a reload; every one is safe to lose, play never depends on them */
  switches: { shafts: 'Light shafts', ssr: 'Floor reflections', dof: 'Focus blur', bloom: 'Glow', adapt: 'Eyes adjust to light', film: 'Lens and grain', fps: 'Show frame rate' },
  on: { shafts: true, ssr: true, dof: true, bloom: true, adapt: true, film: true, fps: false, ...read() },
  set(k, v) { this.on[k] = v; localStorage.setItem(KEY, JSON.stringify(this.on)); },
  get saved() { const s = new URLSearchParams(globalThis.location?.search || '').get('q') || localStorage.getItem('sb.quality'); return OLD[s] || s; },
  save(id) { id === 'auto' ? localStorage.removeItem('sb.quality') : localStorage.setItem('sb.quality', id); },
  /** Picks a starting preset from what the device says about itself; the governor does the rest. */
  choose(gl) {
    const ext = gl.getExtension('WEBGL_debug_renderer_info'), gpu = (ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) || '', touch = matchMedia('(pointer: coarse)').matches; let id = PRESETS[this.saved] ? this.saved : null; const forced = !!id;
    if (!id) id = touch || /SwiftShader|llvmpipe|Software/i.test(gpu) ? 'performance' : /Intel/i.test(gpu) && !/Arc/i.test(gpu) ? 'balanced' : /RTX|RX [67-9]\d{3}|M[1-9] (Pro|Max|Ultra)/i.test(gpu) ? 'ultra' : 'high';
    return { ...PRESETS[id], id, forced, gpu, ...(touch ? { msaa: 0 } : {}) };
  },
};
/**
 * Keeps play smooth. Aims for 60: first trims the drawing resolution a little, then drops the dearest stages one at a time, then trims further.
 * ease 1: no floor reflections or focus blur · 2: thinner shafts, sea mirror every other frame · 3: no contact shade, slower shadows · 4: no shafts
 */
export class Governor {
  constructor(q) { this.q = q; this.scale = 1; this.t = this.n = 0; this.cool = 3; this.bad = 0; this.strain = 0; this.good = 0; this.dud = 0; this.fps = 60; this.cap = 0; }
  tick(dt) {
    dt = Math.min(dt, 0.5); this.t += dt; this.n++; if (this.t < 1) return false; const fps = (this.fps = this.n / this.t); this.t = this.n = 0; if (this.cool-- > 0) return false; const old = this.scale; if (this.cap && fps > this.cap * 0.88) return false; this.cap = 0;
    if (fps < 54) {
      // a screen or battery saver that is capped at 30 or 48 gains nothing from trimming: notice, give everything back, and stop
      this.first ||= fps; if (this.last && this.scale > 0.75 && fps < this.last * 1.04) this.dud++; else this.dud = 0; this.good = 0; if (this.dud > 3 && fps < this.first * 1.06) { this.cap = fps; this.dud = 0; this.last = 0; this.scale = 1; this.strain = 0; return old !== 1; } this.last = fps; this.cool = 1; this.bad++;
      if (this.scale > 0.8) this.scale = Math.max(0.78, this.scale * Math.max(0.84, fps / 60)); else if (this.strain < 4) this.strain++; else this.scale = Math.max(0.5, this.scale * 0.88);
    } else { this.last = this.first = 0; if (fps > 57.5 && ++this.good > 6 && this.bad < 9) { this.good = 0; if (this.scale < (this.strain ? 0.78 : 1)) this.scale = Math.min(1, this.scale * 1.08); else if (this.strain > 0) this.strain--; this.cool = 2; } }
    return Math.abs(old - this.scale) > 0.015;
  }
}
