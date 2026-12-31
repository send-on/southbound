const TIERS = {
  ultra: { name: 'Ultra', pr: 1.75, msaa: 4, clouds: 2048, cloudTiles: 16, cloudSteps: 96, cloudPeriod: 14, tilesPerFrame: 2, aurora: 768, waves: 256, ripple: 640, oceanA: 288, oceanR: 200, aniso: 8, fogSteps: 28, fogScale: 0.5, reflScale: 0.6, shadowRes: 1024, bloomLevels: 7, env: 256, terrainErr: 2.2, terrainTiles: 10, floes: 3400, bergLod: 520, shadow: 2048, penguins: 260, people: 1, ao: 14, near: 2048, coat: 1, lens: 1, lampN: 4, motes: 900 },
  high: { name: 'High', pr: 1.35, msaa: 4, clouds: 2048, cloudTiles: 16, cloudSteps: 80, cloudPeriod: 16, tilesPerFrame: 1, aurora: 512, waves: 256, ripple: 512, oceanA: 224, oceanR: 160, aniso: 8, fogSteps: 20, fogScale: 0.5, reflScale: 0.5, shadowRes: 1024, bloomLevels: 6, env: 256, terrainErr: 3.2, terrainTiles: 8, floes: 2600, bergLod: 380, shadow: 2048, penguins: 220, people: 1, ao: 10, near: 2048, coat: 1, lens: 1, lampN: 4, motes: 700 },
  medium: { name: 'Medium', pr: 1.1, msaa: 2, clouds: 1024, cloudTiles: 8, cloudSteps: 64, cloudPeriod: 16, tilesPerFrame: 1, aurora: 384, waves: 256, ripple: 384, oceanA: 160, oceanR: 128, aniso: 4, fogSteps: 14, fogScale: 0.4, reflScale: 0.42, shadowRes: 512, bloomLevels: 6, env: 128, terrainErr: 5, terrainTiles: 8, floes: 1700, bergLod: 240, shadow: 2048, penguins: 160, people: 1, lite: 1, shadowEvery: 2, ao: 6, near: 1024, coat: 0, lens: 0, lampN: 3, motes: 350 },
  low: { name: 'Low', pr: 0.85, msaa: 0, clouds: 1024, cloudTiles: 8, cloudSteps: 48, cloudPeriod: 18, tilesPerFrame: 1, aurora: 256, waves: 128, ripple: 256, oceanA: 120, oceanR: 96, aniso: 2, fogSteps: 9, fogScale: 0.33, reflScale: 0.34, shadowRes: 512, bloomLevels: 5, env: 128, terrainErr: 8, terrainTiles: 6, floes: 900, bergLod: 140, shadow: 1024, penguins: 100, people: 0.6, lite: 1, shadowEvery: 3, ao: 0, near: 0, coat: 0, lens: 0, lampN: 2, motes: 140 },
};
export const ORDER = ['low', 'medium', 'high', 'ultra'];
/** Picks a starting tier from what the device says about itself; the frame-time governor does the rest. */
export function chooseQuality(gl) {
  const ext = gl.getExtension('WEBGL_debug_renderer_info'), gpu = (ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) || '';
  const forced = new URLSearchParams(location.search).get('q') || localStorage.getItem('sb.quality'); if (TIERS[forced]) return { id: forced, forced: true, gpu, ...TIERS[forced] };
  const touch = matchMedia('(pointer: coarse)').matches; let id = 'high';
  if (touch) { const strong = /Adreno \(TM\) (7[3-9]|8)\d|Apple|Immortalis|Mali-G7[1-9]\d|Xclipse 9/i.test(gpu); id = strong ? 'medium' : 'low'; return { id, forced: false, gpu, ...TIERS[id], msaa: 0 }; }
  else if (/SwiftShader|llvmpipe|Software/i.test(gpu)) id = 'low'; else if (/Intel/i.test(gpu) && !/Arc/i.test(gpu)) id = 'medium'; else if (/RTX|RX [67-9]\d{3}|M[1-9] (Pro|Max|Ultra)/i.test(gpu)) id = 'ultra';
  return { id, forced: false, gpu, ...TIERS[id] };
}
/** Nudges render resolution so the picture stays smooth. */
export class Governor {
  constructor(q) { this.q = q; this.scale = 1; this.t = 0; this.n = 0; this.cool = 3; this.bad = 0; }
  tick(dt) { dt = Math.min(dt, 0.5); this.t += dt; this.n++; if (this.t < 1.1) return false; const fps = this.n / this.t; this.fps = fps; this.t = this.n = 0; if (this.cool-- > 0) return false; const lo = 40, old = this.scale; if (fps < lo) { const at = this.scale <= 0.56; this.scale = Math.max(0.55, this.scale * Math.max(0.78, Math.sqrt(fps / 52))); this.bad++; this.cool = 1; if (at && fps < 34) this.strain = Math.min(3, (this.strain || 0) + 1); } else if (fps > 57 && this.scale < 1 && this.bad < 5) { this.scale = Math.min(1, this.scale * 1.07); this.cool = 4; } return Math.abs(old - this.scale) > 0.02; }
}
