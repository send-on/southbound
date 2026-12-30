import * as THREE from 'three'; import { U } from './shared.js'; import { Sky } from './sky.js'; import { Ocean, sea } from './ocean.js'; import { Pipeline } from './pipeline.js'; import { chooseQuality, Governor } from './quality.js';
import { loadPack } from '../world/pack.js'; import { Terrain, detailTexture } from '../world/terrain.js'; import { Ice } from '../world/ice.js'; import { Daylight } from '../world/daylight.js';
const nap = () => new Promise((r) => setTimeout(r, 0));
export class Engine {
  constructor(canvas) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false })); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false; r.debug.checkShaderErrors = location.search.includes('debug');
    this.q = chooseQuality(r.getContext()); this.gov = new Governor(this.q); this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(55, 1, 0.12, 40000); this.time = 0; this.day = new Daylight(); this.wind = new THREE.Vector2(9, 4);
  }
  async load(step) {
    const q = this.q, sc = this.scene; const pack = (this.pack = await loadPack('/world.pack', (p) => step(p * 0.6, 'Charting the peninsula'))); step(0.62, 'Raising mountains'); await nap();
    const v = new THREE.Data3DTexture(pack.vol, pack.volN, pack.volN, pack.volN); v.format = THREE.RGFormat; v.type = THREE.UnsignedByteType; v.minFilter = THREE.LinearMipmapLinearFilter; v.magFilter = THREE.LinearFilter; v.wrapS = v.wrapT = v.wrapR = THREE.RepeatWrapping; v.generateMipmaps = true; v.unpackAlignment = 1; v.needsUpdate = true; U.uVol.value = v; U.uDetail.value = detailTexture(512, q.aniso);
    this.terrain = new Terrain(pack, q); sc.add(this.terrain.group); step(0.7, 'Filling the ocean'); await nap(); this.ocean = new Ocean(this.r, q); this.sky = new Sky(this.r, q); this.sky.dome.layers.set(0); sc.add(this.sky.dome); step(0.75, 'Calving icebergs'); await nap();
    this.ice = new Ice(pack, this.terrain, this.ocean, q); sc.add(this.ice.group, this.ice.small); const L = this.day.sun; L.castShadow = true; L.shadow.mapSize.set(q.shadow, q.shadow); L.shadow.bias = -0.0004; L.shadow.normalBias = 0.05; L.shadow.radius = 2; const c = L.shadow.camera; c.near = 10; c.far = 700; sc.add(L, L.target); this.shadowSpan(85);
    this.pipe = new Pipeline(this.r, q, sc, this.ocean); this.pipe.noReflect.push(this.ice.small); this.day.update(0); step(0.8, 'Lighting the sky'); await nap();
  }
  async warm(step) { this.day.update(0); this.sky.renderLut(); this.pipe.terrainShadow(true); let n = 0; await this.sky.prime(async () => { step(0.82 + Math.min(0.13, ++n * 0.004), 'Gathering clouds'); await nap(); }); this.sky.environment(this.scene); this.envStamp = this.day.stamp; this.envT = 0; }
  shadowSpan(s) { const c = this.day.sun.shadow.camera; if (c.right === s) return; c.left = c.bottom = -s; c.right = c.top = s; c.updateProjectionMatrix(); }
  resize() { const w = innerWidth, h = innerHeight; this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); const pr = Math.min(devicePixelRatio || 1, 2.5) >= 2 && w < 1100 ? Math.max(this.q.pr, this.q.pr * 1.25) : Math.min(this.q.pr, Math.max(1, (devicePixelRatio || 1) * 0.9)); this.pipe.resize(w, h, pr * this.gov.scale); }
  frame(dt, focus, raw = dt) {
    this.time += dt; U.uTime.value = this.time; U.uCloudOff.value.addScaledVector(this.wind, dt); this.day.update(dt); this.sky.renderLut(); this.sky.clouds(dt); this.sky.aurora(); this.pipe.terrainShadow(false);
    this.envT += dt; if (this.day.stamp !== this.envStamp && this.envT > 0.7) { this.envStamp = this.day.stamp; this.envT = 0; this.sky.environment(this.scene); } this.scene.environmentIntensity = 1;
    this.ocean.simulate(dt, focus.x, focus.z); this.ice.update(this.cam); this.n = (this.n || 0) + 1; const st = this.gov.strain || 0; this.r.shadowMap.autoUpdate = false; this.r.shadowMap.needsUpdate = this.n % ((this.q.shadowEvery || 1) + (st > 1 ? 3 : 0)) === 0 || this.n < 4; this.pipe.skipMirror = st > 0 && this.n % 2 === 1; if (st > 2) this.pipe.fogU.uSteps.value = 6; const L = this.day.sun; const g = 0.5; L.target.position.set(Math.round(focus.x / g) * g, focus.y || 6, Math.round(focus.z / g) * g); L.position.copy(L.target.position).addScaledVector(U.uSunDir.value, 320); L.target.updateMatrixWorld();
    this.pipe.exposure = this.day.exposure * (this.exposureMul || 1); this.pipe.render(this.cam); if (this.gov.tick(raw)) this.resize();
  }
}
export { sea };
