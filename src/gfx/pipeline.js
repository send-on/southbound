import * as THREE from 'three'; import { U, pass, draw, rt } from './shared.js';
export const LAYER = { MAIN: 0, GLASS: 1, NOREFLECT: 2 };
export class Pipeline {
  constructor(r, q, scene, ocean) {
    this.r = r; this.q = q; this.scene = scene; this.ocean = ocean; this.exposure = 1; this.fx = { flash: 0, under: 0, frost: 0, vig: 1, fade: 1 };
    this.refCam = new THREE.PerspectiveCamera(); this.glass = new THREE.Scene(); this.glass.matrixWorldAutoUpdate = true;
    this.mCopy = pass('uniform sampler2D uC,uDp; void main(){ o=texture(uC,vUv); gl_FragDepth=texture(uDp,vUv).r; }', { uC: { value: null }, uDp: { value: null } }, { depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth });
    const fogU = { uDp: { value: null }, uPInv: { value: new THREE.Matrix4() }, uSteps: { value: q.fogSteps }, uUnder: { value: 0 }, uFar: { value: 5200 } };
    this.mFog = pass(`uniform sampler2D uDp; uniform mat4 uPInv; uniform float uSteps,uUnder,uFar;
      vec3 wp(vec2 uv,float z){ vec4 p=uPInv*vec4(vec3(uv,z)*2.-1.,1.); return (uViewInv*vec4(p.xyz/p.w,1.)).xyz; }
      void main(){ float z=texture(uDp,vUv).r; vec3 P=wp(vUv,z), rd=P-uCam; float D=length(rd); rd/=D; bool sky=z>=.999995; if(sky) D=uFar*1.6;
        ivec2 pc=ivec2(gl_FragCoord.xy)&3; int bi=pc.x+pc.y*4; const float B[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); float j=(B[bi]+.5)/16.;
        if(uUnder>.5){ float L=min(D,60.); vec3 S=vec3(0.); float st=L/uSteps; for(float i=0.;i<uSteps;i++){ vec3 p=uCam+rd*st*(i+j); vec2 q=p.xz-uSunDir.xz/max(uSunDir.y,.3)*p.y; float r=texture(uVol,vec3(q/9.,uTime*.06).xzy).g*texture(uVol,vec3(q/23.,uTime*.03).xzy).g; S+=vec3(.05,.5,.55)*pow(r,2.2)*3.*exp(p.y*.09)*exp(-st*i*vec3(.12,.05,.045))*st*.05; } vec3 T=exp(-L*vec3(.22,.06,.05)); vec3 am=mix(vec3(.004,.05,.085),vec3(.03,.2,.24),smoothstep(-.8,.9,rd.y))*(uAmb*2.+uSunCol*.12); o=vec4(am*(1.-T)+S*uSunCol*.35,T.g); return; }
        float L=min(D,uFar); vec3 S=vec3(0.); float T=1.; float mu=dot(rd,uSunDir); float ph=hg(mu,.76)*.75+hg(mu,.25)*.3+.02; vec3 sun=uSunCol*ph*3.1; vec3 amb=uAmb*.55+uHorizon*.3; float pr=0.;
        for(float i=0.;i<uSteps;i++){ float f=(i+1.)/uSteps; float t=L*f*f; float dt=t-pr; float tm=mix(pr,t,j); pr=t; vec3 p=uCam+rd*tm; float y=max(p.y,0.);
          float n=texture(uVol,vec3((p.xz+uCloudOff*.35)/1400.,p.y/900.+uTime*.002).xzy).r; float d=.000085*exp(-y/420.)*(.35+1.3*n)*uFog; if(y<130.){ float m=texture(uVol,vec3((p.xz+uCloudOff*.8)/430.,y/160.).xzy).r; d+=.00042*uMist*exp(-y/20.)*smoothstep(.42,.8,m); }
          d+=uSnowfall*.00055; float v=sunVis(p+vec3(0.,2.,0.)); float a=exp(-d*dt); S+=T*(1.-a)*(sun*v+amb); T*=a; if(T<.01) break; }
        o=vec4(S,T); }`, fogU); this.fogU = fogU;
    this.mBlur = pass(`uniform sampler2D uC,uDp; uniform vec2 uPx; void main(){ float z=texture(uDp,vUv).r; float l=1./(1.-z+2e-5); vec4 s=vec4(0.); float w=0.; for(int y=-2;y<2;y++) for(int x=-2;x<2;x++){ vec2 u=vUv+vec2(x,y)*uPx; float k=1./(1.-texture(uDp,u).r+2e-5); float g=exp(-abs(k-l)/(l*.18+1.)); s+=texture(uC,u)*g; w+=g; } o=s/max(w,1e-4); }`, { uC: { value: null }, uDp: { value: null }, uPx: { value: new THREE.Vector2() } });
    this.mComp = pass(`uniform sampler2D uC,uDp,uF; uniform mat4 uPInv; uniform float uUnder; uniform vec2 uFpx;
      void main(){ float z=texture(uDp,vUv).r; vec4 p=uPInv*vec4(vec3(vUv,z)*2.-1.,1.); vec3 P=(uViewInv*vec4(p.xyz/p.w,1.)).xyz, rd=P-uCam; float D=length(rd); rd/=D; vec3 c=texture(uC,vUv).rgb; float l=1./(1.-z+2e-5); vec4 f=vec4(0.); float w=0.; for(int i=0;i<4;i++){ vec2 u=vUv+(vec2(i&1,i>>1)-.5)*uFpx; float k=1./(1.-texture(uDp,u).r+2e-5); float g=exp(-abs(k-l)/(l*.15+.6))+1e-4; f+=texture(uF,u)*g; w+=g; } f/=w;
        if(uUnder<.5){ if(z<.999995) c=aerial(c,uCam,rd,D); c=c*f.a+f.rgb; } else { vec3 T=exp(-min(D,90.)*vec3(.3,.062,.05)); c=c*T+f.rgb; } o=vec4(min(c,vec3(80.)),1.); }`, { uC: { value: null }, uDp: { value: null }, uF: { value: null }, uPInv: fogU.uPInv, uUnder: fogU.uUnder, uFpx: { value: new THREE.Vector2() } });
    this.mDown = pass(`uniform sampler2D uC; uniform vec2 uPx; uniform float uFirst; void main(){ vec3 s=vec3(0.); float w=0.; vec2 O[5]=vec2[5](vec2(0.),vec2(-1.,-1.),vec2(1.,-1.),vec2(-1.,1.),vec2(1.,1.)); for(int i=0;i<5;i++){ vec3 c=texture(uC,vUv+O[i]*uPx).rgb; float k=(i==0?.5:.125)*(uFirst>.5?1./(1.+max(c.r,max(c.g,c.b))*.35):1.); s+=c*k; w+=k; } o=vec4(s/w,1.); }`, { uC: { value: null }, uPx: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
    this.mUp = pass(`uniform sampler2D uC; uniform vec2 uPx; uniform float uK; void main(){ vec3 s=texture(uC,vUv).rgb*4.; for(int i=0;i<4;i++){ vec2 d=vec2(i<2?float(i*2-1):0.,i<2?0.:float(i*2-5)); s+=texture(uC,vUv+d*uPx).rgb*2.; vec2 e=vec2(i&1,i>>1)*2.-1.; s+=texture(uC,vUv+e*uPx).rgb; } o=vec4(s/16.,uK); }`, { uC: { value: null }, uPx: { value: new THREE.Vector2() }, uK: { value: 0.7 } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation });
    this.mFinal = pass(`uniform sampler2D uC,uB; uniform float uEx,uFlash,uFrost,uVig,uFade,uAsp,uUnder; uniform vec2 uPx;
      vec3 aces(vec3 v){ v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.); }
      void main(){ vec2 u=vUv; vec2 q=(vUv-.5)*vec2(uAsp,1.); float r=length(q); if(uUnder>.5) u+=vec2(sin(vUv.y*18.+uTime*2.1),cos(vUv.x*15.+uTime*1.7))*.0022; float fr=0.; if(uFrost>.01){ float n=texture(uVol,vec3(vUv*vec2(uAsp,1.)*1.7,.2)).g*.6+texture(uVol,vec3(vUv*vec2(uAsp,1.)*5.,.6)).g*.4; fr=smoothstep(1.15-uFrost*.75,1.35-uFrost*.4,r*1.15+n*.55)*uFrost; u+=(n-.5)*.05*fr; }
        vec3 c=texture(uC,u).rgb; c=mix(c,texture(uB,u).rgb,.085+fr*.5); c+=texture(uB,u).rgb*.012; c*=uEx; c=mix(c,vec3(.75,.87,.95)*(.4+dot(c,vec3(.33))),fr*.45);
        c*=mix(1.,smoothstep(1.35,.25,r),.42*uVig); c=aces(c*1.45); float l=dot(c,vec3(.25,.6,.15)); c=mix(vec3(l),c,1.1); c=mix(c,c*vec3(.96,1.,1.05),(1.-l)*.35); c=pow(max(c,0.),vec3(1./2.2)); c+=(h12(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.018; c=mix(c,vec3(1.),uFlash); o=vec4(c*uFade,1.); }`, { uC: { value: null }, uB: { value: null }, uEx: { value: 1 }, uFlash: { value: 0 }, uFrost: { value: 0 }, uVig: { value: 1 }, uFade: { value: 1 }, uAsp: { value: 1 }, uUnder: fogU.uUnder, uPx: { value: new THREE.Vector2() } });
    // terrain light occlusion: for each spot on the map, the altitude below which it is in shadow
    const S = q.shadowRes; this.sh = [rt(S, S), rt(S, S)]; this.shi = 0; this.shStrip = 0; this.shDir = new THREE.Vector3(); this.mSh = pass(`uniform vec3 uDir; void main(){ vec2 d=normalize(uDir.xz)/uWorld; float tn=uDir.y/length(uDir.xz); float m=-1e3; float t=14.; for(int i=0;i<72;i++){ vec2 u=gl_FragCoord.xy/float(${S})+d*t; if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) break; m=max(m,texture(uHeightMap,u).r-t*tn); t+=10.+t*.062; } o=vec4(m,0.,0.,1.); }`, { uDir: { value: new THREE.Vector3(0, 1, 0) } });
    U.uShadowMap.value = this.sh[0].texture;
  }
  terrainShadow(all) { const S = this.q.shadowRes, N = 8, b = this.sh[this.shi ^ 1]; if (this.shStrip === 0) { if (!all && this.shDir.dot(U.uSunDir.value) > 0.99998) return; this.shDir.copy(U.uSunDir.value); this.mSh.uniforms.uDir.value.copy(this.shDir); this.mSh.uniforms.uDir.value.y = Math.max(0.02, this.shDir.y); } const go = () => { b.viewport.set(0, (this.shStrip * S) / N, S, S / N); b.scissor.copy(b.viewport); b.scissorTest = true; draw(this.r, this.mSh, b); this.shStrip++; }; do go(); while (all && this.shStrip < N); if (this.shStrip >= N) { this.shStrip = 0; this.shi ^= 1; U.uShadowMap.value = this.sh[this.shi].texture; } }
  resize(w, h, pr) {
    const W = Math.max(2, Math.round(w * pr)), H = Math.max(2, Math.round(h * pr)); if (W === this.W && H === this.H) return; this.W = W; this.H = H; const q = this.q; for (const t of [this.A, this.B, this.C, this.F, this.F2, this.R, ...(this.bl || [])]) t?.dispose();
    const depth = () => { const d = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; return d; };
    this.A = rt(W, H, { depthBuffer: true, samples: q.msaa, depthTexture: depth() }); this.B = rt(W, H, { depthBuffer: true, depthTexture: depth() }); this.C = rt(W, H); const fw = Math.max(2, Math.round(W * q.fogScale)), fh = Math.max(2, Math.round(H * q.fogScale)); this.F = rt(fw, fh); this.F2 = rt(fw, fh);
    this.R = rt(Math.max(2, Math.round(W * q.reflScale)), Math.max(2, Math.round(H * q.reflScale)), { depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.bl = []; let a = W >> 1, b = H >> 1; for (let i = 0; i < q.bloomLevels && a > 4 && b > 4; i++) { this.bl.push(rt(a, b)); a >>= 1; b >>= 1; }
    this.r.setPixelRatio(1); this.r.setSize(W, H, false);
  }
  render(cam) {
    const r = this.r, sc = this.scene, oc = this.ocean, ou = oc.uni; r.autoClear = false; r.info.reset();
    cam.updateMatrixWorld(); U.uViewInv.value.copy(cam.matrixWorld); cam.getWorldPosition(U.uCam.value); this.fogU.uPInv.value.copy(cam.projectionMatrixInverse); const under = this.fx.under; this.fogU.uUnder.value = under;
    // 1. mirrored view for the sea surface
    if (!under && this.q.reflScale > 0 && !this.skipMirror) {
      const rc = this.refCam, e = cam.matrixWorld.elements; rc.projectionMatrix.copy(cam.projectionMatrix); const p = U.uCam.value.clone(), d = new THREE.Vector3(-e[8], -e[9], -e[10]), up = new THREE.Vector3(e[4], e[5], e[6]); rc.position.set(p.x, -p.y, p.z); rc.up.set(-up.x, up.y, -up.z).multiplyScalar(1); rc.up.set(up.x, -up.y, up.z).negate(); rc.lookAt(p.x + d.x, -p.y - d.y, p.z + d.z); rc.updateMatrixWorld(); rc.near = cam.near; rc.far = cam.far;
      ou.uReflM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(rc.projectionMatrix).multiply(rc.matrixWorldInverse);
      const sv = U.uViewInv.value, sc0 = U.uCam.value; U.uViewInv.value = rc.matrixWorld.clone(); U.uCam.value = rc.position.clone(); U.uInline.value = 1; U.uClipY.value = -0.25; for (const o of this.noReflect) { o.__v = o.visible; o.visible = false; }
      const sm = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false; rc.projectionMatrixInverse.copy(rc.projectionMatrix).invert(); r.setRenderTarget(this.R); r.clear(true, true, false); r.render(sc, rc); r.shadowMap.needsUpdate = sm; for (const o of this.noReflect) o.visible = o.__v; U.uViewInv.value = sv; U.uCam.value = sc0; U.uInline.value = 0; U.uClipY.value = -1e5;
    }
    // 2. solid world
    r.setRenderTarget(this.A); r.clear(true, true, false); r.render(sc, cam);
    // 3. water reads the solid world for refraction, then glass and spray on top
    this.mCopy.uniforms.uC.value = this.A.texture; this.mCopy.uniforms.uDp.value = this.A.depthTexture; draw(r, this.mCopy, this.B);
    ou.uRefl.value = this.R.texture; ou.uScene.value = this.A.texture; ou.uDepth.value = this.A.depthTexture; ou.uRes.value.set(this.W, this.H); ou.uPInv.value.copy(cam.projectionMatrixInverse); ou.uUnder.value = under;
    r.setRenderTarget(this.B); r.render(this.waterScene || (this.waterScene = (() => { const s = new THREE.Scene(); s.add(oc.mesh); return s; })()), cam); r.render(this.glass, cam);
    // 4. volumetric light
    this.fogU.uDp.value = this.B.depthTexture; draw(r, this.mFog, this.F); this.mBlur.uniforms.uC.value = this.F.texture; this.mBlur.uniforms.uDp.value = this.B.depthTexture; this.mBlur.uniforms.uPx.value.set(1 / this.F.width, 1 / this.F.height); draw(r, this.mBlur, this.F2);
    const c = this.mComp.uniforms; c.uC.value = this.B.texture; c.uDp.value = this.B.depthTexture; c.uF.value = this.F2.texture; c.uFpx.value.set(1 / this.F.width, 1 / this.F.height); draw(r, this.mComp, this.C);
    // 5. bloom and film
    let src = this.C; const dn = this.mDown.uniforms, up = this.mUp.uniforms; this.bl.forEach((t, i) => { dn.uC.value = src.texture; dn.uPx.value.set(1 / src.width, 1 / src.height); dn.uFirst.value = i ? 0 : 1; draw(r, this.mDown, t); src = t; }); for (let i = this.bl.length - 1; i > 0; i--) { up.uC.value = this.bl[i].texture; up.uPx.value.set(1 / this.bl[i].width, 1 / this.bl[i].height); up.uK.value = 0.62; draw(r, this.mUp, this.bl[i - 1]); }
    const f = this.mFinal.uniforms; f.uC.value = this.C.texture; f.uB.value = this.bl[0].texture; f.uEx.value = this.exposure; f.uFlash.value = this.fx.flash; f.uFrost.value = this.fx.frost; f.uVig.value = this.fx.vig; f.uFade.value = this.fx.fade; f.uAsp.value = this.W / this.H; draw(r, this.mFinal, null);
  }
  noReflect = [];
}
