import * as THREE from 'three';
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** One uniform bag shared by every material, so light and weather stay in agreement everywhere. */
export const U = {
  uTime: { value: 0 }, uSunDir: { value: v3(0.4, 0.2, 0.3) }, uSunCol: { value: v3(1, 1, 1) }, uSunTrue: { value: v3(0, 1, 0) }, uSunHigh: { value: v3(1, 1, 1) },
  uAmb: { value: v3(0.3, 0.4, 0.6) }, uHorizon: { value: v3(0.4, 0.5, 0.6) }, uCover: { value: 0.45 }, uFog: { value: 1 }, uMist: { value: 1 }, uNight: { value: 0 }, uAurora: { value: 0 },
  uShadowMap: { value: null }, uHeightMap: { value: null }, uVol: { value: null }, uSky: { value: null }, uClouds: { value: null }, uCloudsB: { value: null }, uCloudMix: { value: 0 }, uAuroraMap: { value: null }, uDetail: { value: null },
  uViewInv: { value: new THREE.Matrix4() }, uCam: { value: v3() }, uInline: { value: 0 }, uWorld: { value: 8192 }, uCloudOff: { value: new THREE.Vector2() }, uClipY: { value: -1e5 }, uSnowfall: { value: 0 },
};
export const COMMON = /* glsl */`
precision highp float; precision highp sampler3D;
uniform float uTime, uCover, uFog, uMist, uNight, uAurora, uInline, uWorld, uCloudMix, uClipY, uSnowfall; uniform vec3 uSunDir, uSunCol, uSunTrue, uSunHigh, uAmb, uHorizon, uCam; uniform vec2 uCloudOff;
uniform sampler2D uShadowMap, uHeightMap, uSky, uClouds, uCloudsB, uAuroraMap, uDetail; uniform sampler3D uVol; uniform mat4 uViewInv;
#define PI 3.14159265
#ifndef saturate
#define saturate(a) clamp(a,0.,1.)
#endif
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
vec2 skyUV(vec3 d){ float e=asin(clamp(d.y,-1.,1.))/(PI*.5); return vec2(atan(d.z,d.x)/(2.*PI)+.5, .5+.5*sign(e)*sqrt(abs(e))); }
vec3 skyCol(vec3 d){ return textureLod(uSky, skyUV(d), 0.).rgb; }
vec2 hemiUV(vec3 d){ return d.xz/(1.+max(d.y,0.))*.5*.995+.5; }
float hg(float c,float g){ float g2=g*g; return (1.-g2)/(4.*PI*pow(1.+g2-2.*g*c,1.5)); }
float cloudShade(vec3 p){ vec3 q=p+uSunDir*(1500.-p.y)/max(uSunDir.y,.09); float n=texture(uVol,vec3((q.xz+uCloudOff)/9000.,.35).xzy).r; n=smoothstep(1.02-uCover*.78,1.12-uCover*.55,n+.18); return 1.-n*.82; }
float groundShade(vec3 p){ vec2 uv=p.xz/uWorld+.5; if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.)))) return 1.; float s=texture(uShadowMap,uv).r; return smoothstep(-5.,9.,p.y-s+1.5); }
float sunVis(vec3 p){ return groundShade(p)*cloudShade(p); }
const vec3 BR=vec3(5.8,13.5,33.1)*2.1e-6;
vec3 aerial(vec3 col, vec3 ro, vec3 rd, float dist){ vec3 b=BR*1.35+vec3(1.15e-5)*uFog; vec3 T=exp(-b*dist*exp(-max(ro.y+rd.y*dist*.5,0.)/2600.)); vec3 d=normalize(vec3(rd.x,max(rd.y,.0)*.35+.045,rd.z)); return col*T+skyCol(d)*(1.-T); }
`;
/** Injects shared light occlusion (mountain + cloud shadows) into any lit three.js material. */
export function patch(mat, { vert = '', vertPars = '', fragPars = '', albedo = '', normal = '', rough = '', emissive = '', ao = '', keyName = '', uniforms = {} } = {}) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWPos; uniform float uTime;\n${vertPars}`)
      .replace('#include <project_vertex>', `${vert}\n#include <project_vertex>\n{ vec4 wp4=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp4=instanceMatrix*wp4;\n#endif\nvWPos=(modelMatrix*wp4).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWPos;\n${COMMON.replace(/precision[^;]*;/g, '').replace('#define PI 3.14159265', '')}\nfloat gSun=1.;\n${fragPars}`)
      .replace('#include <clipping_planes_fragment>', `if(vWPos.y<uClipY) discard; gSun=sunVis(vWPos);\n#include <clipping_planes_fragment>`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${albedo}`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${rough}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normal}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${emissive}`)
      .replace('#include <aomap_fragment>', `${ao}\n#include <aomap_fragment>`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(/getDirectionalLightInfo\( directionalLight, directLight \);/g, 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=gSun;'))
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>\nif(uInline>.5){ vec3 q=vWPos-uCam; float L=length(q); gl_FragColor.rgb=aerial(gl_FragColor.rgb,uCam,q/L,L); }`);
  };
  mat.customProgramCacheKey = () => keyName || 'sb' + (vert + vertPars + fragPars + albedo + normal + rough + emissive + ao).length;
  return mat;
}
const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), null); quad.frustumCulled = false;
const qs = new THREE.Scene(), qc = new THREE.Camera(); qs.add(quad); qs.matrixWorldAutoUpdate = false;
export function pass(frag, uniforms = {}, { mrt, ...opts } = {}) {
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { ...U, ...uniforms }, ...opts,
    vertexShader: 'out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `${COMMON}\nin vec2 vUv;\n${mrt ? '' : 'layout(location=0) out vec4 o;'}\n${frag}` });
}
export function draw(r, mat, target) { quad.material = mat; const a = r.autoClear; r.autoClear = false; r.setRenderTarget(target); r.render(qs, qc); r.autoClear = a; }
export const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, ...o });
