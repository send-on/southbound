import * as THREE from 'three'; import { SunLight } from 'three/addons/lights/SunLight.js'; import { U } from './shared.js';
const R = new THREE.Matrix4(), RT = new THREE.Matrix4(), D = new THREE.Vector3(), UP = new THREE.Vector3(), C = new THREE.Vector3(), F = new THREE.Vector3(), Z = new THREE.Vector3();
/**
 * Two soft shadow maps for one sun: a tight one that follows the eye (centimetre-sharp contact under chairs, boots and rails)
 * and a wide one around the ship or boat. three.js blends between them by distance and filters both with a rotating disk.
 */
export function nearFarSun(near) {
  const L = new SunLight(0xffffff, 1), s = L.shadow; s.mapSize.set(near, near); s.bias = -0.00012; s.normalBias = 0.035; s.radius = 2.2; s.camera.near = 1; s.camera.far = 900;
  L.focus = new THREE.Vector3(); L.span = 84; L.reach = 17;
  s.updateMatrices = function (light, cam) {
    const m = this.mapSize.x, inset = Math.min(0.25, (Math.ceil(this.radius) + 1) / m), res = m * (1 - 2 * inset); for (let i = 0; i < 2; i++) this._viewports[i].set(i + inset, inset, 1 - 2 * inset, 1 - 2 * inset);
    D.setFromMatrixPosition(light.matrixWorld).negate().normalize(); UP.set(0, 1, 0); if (Math.abs(D.y) > 0.99) UP.set(0, 0, 1); R.lookAt(C.set(0, 0, 0), D, UP); RT.copy(R).transpose();
    const e = cam.matrixWorld.elements, tan = Math.tan((cam.fov * Math.PI) / 360), hyp = Math.hypot(tan, tan * cam.aspect), d1 = L.reach, mid = Math.min(d1, (d1 / 2) * (1 + hyp * hyp)), r0 = Math.max(d1 - mid, Math.hypot(d1 - mid, d1 * hyp), mid); F.set(-e[8], -e[9], -e[10]);
    this._cascadeData[0].set(-1e10, d1, d1 * 0.82, 0); this._cascadeData[1].set(d1 * 0.82, 1e6, 1e6, 0);
    for (let i = 0; i < 2; i++) {
      const r = (i ? L.span : r0) / (1 - 2 / res), c = i ? C.copy(L.focus) : C.set(e[12], e[13], e[14]).addScaledVector(F, mid); c.sub(L.origin || Z).applyMatrix4(RT); const t = (2 * r) / res; c.x = Math.round(c.x / t) * t; c.y = Math.round(c.y / t) * t; c.z += 330; c.applyMatrix4(R).add(L.origin || Z);
      const k = this._cameras[i]; k.position.copy(c); k.quaternion.setFromRotationMatrix(R); k.left = k.bottom = -r; k.right = k.top = r; k.near = 1; k.far = 330 + Math.max(r, 90) + 60; k.coordinateSystem = this.camera.coordinateSystem; k.updateProjectionMatrix(); k.updateMatrixWorld(); this._updateMatrix(k, this._matrices[i], this._frustums[i], this._viewports[i]);
    }
  };
  return L;
}
const I = new THREE.Matrix4(), N = new THREE.Matrix4(), O = new THREE.Vector3(), T = new THREE.Vector3();
/**
 * Keeps shadows still on something that moves. The shadow picture is redrawn only every few frames on phones; in between, the ship sails and rocks on,
 * so its shadows used to slide off and snap back, which read as flickering light. Here the last shadow picture travels with whatever carries the player.
 * It also steps in whole shadow pixels measured from the carrier, so edges do not crawl. Returns hold(carrier), called once per frame before drawing.
 */
export function steady(L) {
  const s = L.shadow, two = !!L.isSunLight, own = two ? null : s.matrix, live = () => (two ? s._matrices : [own]), base = [new THREE.Matrix4(), new THREE.Matrix4()], from = new THREE.Matrix4(); let now = I, drawn = false; const put = s.updateMatrices;
  s.updateMatrices = function (...a) { put.apply(this, a); live().forEach((m, i) => base[i].copy(m)); from.copy(now); drawn = true; };
  return (carrier) => {
    const c = carrier || I, moved = c !== now && drawn; now = c; O.setFromMatrixPosition(c); L.origin = O;
    if (!two) { D.copy(U.uSunDir.value).negate(); UP.set(0, 1, 0); R.lookAt(C.set(0, 0, 0), D, UP); RT.copy(R).transpose(); const t = (s.camera.right * 2) / s.mapSize.x; T.copy(L.target.position).sub(O).applyMatrix4(RT); T.x = Math.round(T.x / t) * t; T.y = Math.round(T.y / t) * t; T.applyMatrix4(R).add(O); L.target.position.copy(T); L.position.copy(T).addScaledVector(U.uSunDir.value, 320); L.updateMatrixWorld(); L.target.updateMatrixWorld(); }
    if (moved) { from.copy(c); return true; } if (drawn) { N.copy(c).invert().premultiply(from); live().forEach((m, i) => m.multiplyMatrices(base[i], N)); }
    return false;
  };
}
