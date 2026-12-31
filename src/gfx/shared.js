import * as THREE from 'three'; import { SURF } from './surface.js'; import { ROOMLIGHT } from './roomlight.js';
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** One uniform bag shared by every material, so light and weather stay in agreement everywhere. */
export const U = {
  uTime: { value: 0 }, uSunDir: { value: v3(0.4, 0.2, 0.3) }, uSunCol: { value: v3(1, 1, 1) }, uSunTrue: { value: v3(0, 1, 0) }, uSunHigh: { value: v3(1, 1, 1) },
  uAmb: { value: v3(0.3, 0.4, 0.6) }, uHorizon: { value: v3(0.4, 0.5, 0.6) }, uCover: { value: 0.45 }, uFog: { value: 1 }, uMist: { value: 1 }, uNight: { value: 0 }, uAurora: { value: 0 },
  uShadowMap: { value: null }, uHeightMap: { value: null }, uVol: { value: null }, uSky: { value: null }, uClouds: { value: null }, uCloudsB: { value: null }, uCloudMix: { value: 0 }, uAuroraMap: { value: null }, uDetail: { value: null },
  uViewInv: { value: new THREE.Matrix4() }, uCam: { value: v3() }, uInline: { value: 0 }, uWorld: { value: 8192 }, uCloudOff: { value: new THREE.Vector2() }, uClipY: { value: -1e5 }, uSnowfall: { value: 0 }, uSurf: { value: null },
  // up to four practical lamps near the camera (fire, lanterns, helm, bar), and the thing the player is about to use
  uPt: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -999, 0, 0)) }, uPtC: { value: [0, 1, 2, 3].map(() => v3()) }, uHot: { value: new THREE.Vector4(0, -999, 0, 0) }, uKey: { value: v3() },
  // the sun's own shadow maps, so haze and dust can tell lit air from shaded air
  // lamplight indoors, worked out once per deck: strength by day, extra strength after dark; and the way from the world into the ship
  uRoom: { value: null }, uRoomK: { value: new THREE.Vector2() }, uShipInv: { value: new THREE.Matrix4() },
  uSunMap: { value: null }, uSunM: { value: [new THREE.Matrix4(), new THREE.Matrix4()] }, uSunK: { value: 0 },
};
export const COMMON = /* glsl */`
precision highp float; precision highp sampler3D;
uniform float uTime, uCover, uFog, uMist, uNight, uAurora, uInline, uWorld, uCloudMix, uClipY, uSnowfall; uniform vec3 uSunDir, uSunCol, uSunTrue, uSunHigh, uAmb, uHorizon, uCam; uniform vec2 uCloudOff;
uniform sampler2D uShadowMap, uHeightMap, uSky, uClouds, uCloudsB, uAuroraMap, uDetail; uniform sampler3D uVol; uniform mat4 uViewInv;
#define PI 3.14159265
#ifndef saturate
#define saturate(a) clamp(a,0.,1.)
#endif
// some phone chips turn odd sums into 'not a number', and one such pixel spreads through the glow until the whole picture is black
float ok1(float x){ return (floatBitsToUint(x)&0x7f800000u)==0x7f800000u?0.:x; }
vec3 ok3(vec3 c){ return max(vec3(ok1(c.x),ok1(c.y),ok1(c.z)),vec3(0.)); }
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
/** is this point in the air in direct sun, or behind part of the ship? */
export const SUNSEEN = /* glsl */`
uniform highp sampler2DShadow uSunMap; uniform mat4 uSunM[2]; uniform float uSunK;
float sunSeen(vec3 p){ if(uSunK<.5) return 1.; vec3 s=(uSunM[0]*vec4(p,1.)).xyz; float w=uSunK>1.5?.5:1.; if(s.x>.004&&s.x<w-.004&&s.y>.004&&s.y<.996&&s.z<1.) return textureLod(uSunMap,s,0.);
  if(w>.9) return 1.; s=(uSunM[1]*vec4(p,1.)).xyz; if(s.x<.504||s.x>.996||s.y<.004||s.y>.996||s.z>=1.) return 1.; return textureLod(uSunMap,s,0.); }
`;
/** how mirror-like a surface is, tucked into the unused alpha of solid things: 1 = dull, 0 = polished metal */
const SHINE = 'float shine(float r,float m){ float g=saturate(1.-r/.52); return g*g*(.36+.64*m); }';
/** wear: smudges in the polish, grime in sheltered places, rubbed edges, and fine relief for anything that had none */
export const WEATHER = /* glsl */`
void weather(vec3 p, vec3 n, float occ, float metal, bool plain, inout vec3 c, inout float r, inout float cc, inout vec3 dn){
  #ifndef LOW
  float k=length(fwidth(n))/max(length(fwidth(p)),2e-4);
  #endif
  float D=length(vWPos-uCam), nr=smoothstep(26.,5.,D); if(D>90.) return;
  vec2 u=abs(n.y)>.62?p.xz:abs(n.x)>abs(n.z)?p.zy:p.xy; float a=texture(uVol,p*.19+.31).r, b=texture2D(uDetail,u*.83+p.y*.11).b, s=texture2D(uDetail,u*.31+.4).b;
  float shiny=1.-smoothstep(.16,.5,r); r+=((a-.5)*.14+(b-.5)*.12*nr)*(1.-.4*shiny); r=mix(r,r+.20*smoothstep(.40,.72,s*.7+b*.3),shiny); cc*=1.-.35*smoothstep(.42,.7,b);
  float g=smoothstep(.38,.78,a*.62+b*.38)*(.34+.3*(1.-occ))*(n.y>.6?.8:n.y<-.5?.5:1.); g*=mix(.42,1.,smoothstep(.6,.95,occ)); c*=1.-.18*g; c=mix(c,c*vec3(1.02,1.,.95),g*.5); r+=g*.07;
  if(plain){ vec4 m=texture(uSurf,vec3(u/.31,4.)); dn+=(abs(n.y)>.62?vec3(m.r-.5,0.,m.g-.5):abs(n.x)>abs(n.z)?vec3(0.,m.g-.5,m.r-.5):vec3(m.r-.5,m.g-.5,0.))*.20*nr*(1.-.7*shiny); c*=.95+.10*m.b; }
  #ifndef LOW
  float e=smoothstep(9.,30.,k)*smoothstep(.30,.62,b+.1)*smoothstep(9.,3.,D); c=mix(c,mix(c*1.5+.03,vec3(.62,.6,.56),.25),e*.45*(1.-metal*.5)); r=mix(r,.30,e*.4);
  #endif
}
`;
/** settings that change how materials compile, filled in from the quality tier before anything is built */
export const TIER = { lampN: 4, coat: true, low: false };
/** practical lamps, edge light and the gold accent on whatever can be used next */
const LAMPS = /* glsl */`
uniform vec4 uPt[4]; uniform vec3 uPtC[4]; uniform vec4 uHot; uniform vec3 uKey;
vec3 lamps(vec3 p, vec3 n, vec3 v, vec3 alb, float ro){ vec3 s=vec3(0.); for(int i=0;i<LAMP_N;i++){ vec4 q=uPt[i]; vec3 d=q.xyz-p; float l=length(d); if(l>=q.w) continue; d/=l+1e-4; float a=1.-l/q.w; a=a*a/(1.+l*l*.16); float sp=pow(saturate(dot(n,normalize(d+v))),mix(120.,6.,ro))*(1.05-ro); s+=uPtC[i]*a*(alb*(saturate(dot(n,d))*.85+.15)+sp*.5); }
  return s; }
vec3 indoors(vec3 p, vec3 n, vec3 v, vec3 alb, float ro){ if(uRoomK.x+uRoomK.y<=0.) return vec3(0.); vec3 q=(uShipInv*vec4(p,1.)).xyz, m=(uShipInv*vec4(n,0.)).xyz; if(abs(q.z)>10.4||q.y<7.||q.y>19.) return vec3(0.); float h; vec4 c=roomLight(q,m,h); vec3 L=c.rgb*uRoomK.x+vec3(1.,.58,.26)*c.a*uRoomK.y; float sp=pow(saturate(dot(n,normalize(v+vec3(0.,1.,0.)))),mix(60.,4.,ro))*(1.-ro)*(1.-ro); return L*(alb+sp*.35); }
vec3 edgeLight(vec3 p, vec3 n, vec3 v, vec3 alb, float k){ float f=1.-saturate(dot(n,v)); float r=f*f*f; vec3 c=(alb*.75+.05)*(uSunCol*gSun*r*(pow(saturate(dot(-v,uSunDir)),2.)*.5+.05)+uHorizon*r*(.45+.55*n.y)*.22)*k; if(uHot.w>.01){ float l=length(p-uHot.xyz); c+=uKey*uHot.w*(f*f+.05)*smoothstep(1.7,.25,l); } return c; }
`;
/** Injects shared light occlusion (mountain + cloud shadows) into any lit three.js material. */
/** a lacquered material where the tier can afford the extra layer, a plain physically based one otherwise */
export const coated = (o) => (TIER.coat ? new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: 0.07, ...o }) : new THREE.MeshStandardMaterial(o));
export const COAT = ['#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat=gCC;\n#endif'];
export function patch(mat, { vert = '', vertPars = '', fragPars = '', albedo = '', normal = '', rough = '', emissive = '', ao = '', keyName = '', uniforms = {}, rim = 0, lampK = 1, roomK = 1 } = {}) {
  if (rim) emissive += `{ vec3 lv=normalize(uCam-vWPos), ln=normalize(normal*mat3(viewMatrix)); totalEmissiveRadiance+=lamps(vWPos,ln,lv,diffuseColor.rgb,roughnessFactor)*${lampK.toFixed(2)}+indoors(vWPos,ln,lv,diffuseColor.rgb,roughnessFactor)*${roomK.toFixed(2)}+edgeLight(vWPos,ln,lv,diffuseColor.rgb,${rim.toFixed(2)}); }`;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWPos; uniform float uTime;\n${vertPars}`)
      .replace('#include <project_vertex>', `${vert}\n#include <project_vertex>\n{ vec4 wp4=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp4=instanceMatrix*wp4;\n#endif\nvWPos=(modelMatrix*wp4).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWPos;\n${COMMON.replace(/precision[^;]*;/g, '').replace('#define PI 3.14159265', '')}\nfloat gSun=1.;\n${TIER.low ? '#define LOW' : ''}\n${rim ? `#define LAMP_N ${TIER.lampN}\n${ROOMLIGHT}${LAMPS}${SURF}${WEATHER}` : ''}${SHINE}\n${fragPars}`)
      .replace('#include <clipping_planes_fragment>', `if(vWPos.y<uClipY) discard; gSun=sunVis(vWPos);\n#include <clipping_planes_fragment>`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${albedo}`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${rough}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normal}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${emissive}`)
      .replace('#include <aomap_fragment>', `${ao}\n#include <aomap_fragment>`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(/getDirectionalLightInfo\( directionalLight, directLight \);/g, 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=gSun;').replace('getSunLightInfo( sunLight, directLight );', 'getSunLightInfo( sunLight, directLight ); directLight.color*=gSun;'))
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>\nif(uInline>.5){ vec3 q=vWPos-uCam; float L=length(q); gl_FragColor.rgb=aerial(gl_FragColor.rgb,uCam,q/L,L); }\n#ifdef OPAQUE\nelse gl_FragColor.a=1.-shine(roughnessFactor,metalnessFactor);\n#endif`);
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
