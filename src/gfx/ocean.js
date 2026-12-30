import * as THREE from 'three'; import { U, COMMON, pass, draw, rt } from './shared.js'; import { DOME_FN } from './sky.js';
const TAU = Math.PI * 2; let seed = 1337; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
// Three periodic patches of real dispersive waves. The same waves are summed on the CPU so boats sit on the water they are drawn on.
const TILES = [391, 97, 17.3], NW = 28, WIND = 0.65;
const CASC = TILES.map((L, c) => { const out = []; const lo = [2, 5, 6][c], hi = [11, 19, 26][c]; while (out.length < NW) { const m = lo * Math.pow(hi / lo, rnd()), th = WIND + (rnd() + rnd() + rnd() - 1.5) * [1.5, 2.1, 3.4][c]; const n = Math.round(Math.cos(th) * m), k = Math.round(Math.sin(th) * m), q = Math.hypot(n, k); if (q < lo * 0.8) continue; const kk = (TAU / L) * q, lam = TAU / kk; const w = Math.sqrt(9.81 * kk), sl = [0.0145, 0.026, 0.033][c] * (0.6 + rnd() * 0.8); out.push([n, k, (sl * lam) / TAU, rnd() * TAU, w, kk]); } return out; });
export const sea = { amp: 0.5 };
export const openness = (x) => { const t = Math.min(1, Math.max(0, (-1900 - x) / 1500)); return 0.42 + 0.9 * t * t * (3 - 2 * t); };
/** water height (and optional slope) at a world position */
export function waterAt(x, z, t, out) { let y = 0, sx = 0, sz = 0; for (let c = 0; c < 2; c++) { const k0 = TAU / TILES[c]; for (const w of CASC[c]) { const p = (w[0] * x + w[1] * z) * k0 + w[3] - w[4] * t, a = w[2]; y += a * Math.cos(p); const s = -a * Math.sin(p) * k0; sx += s * w[0]; sz += s * w[1]; } } const A = sea.amp * openness(x); if (out) { out.x = sx * A; out.z = sz * A; } return y * A; }

export class Ocean {
  constructor(r, q) {
    this.r = r; const S = q.waves; this.maps = TILES.map(() => rt(S, S, { count: 2, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: q.aniso }));
    this.maps.forEach((m) => m.textures.forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = q.aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; }));
    this.mats = CASC.map((c, i) => pass(`layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform vec4 uW[${NW}]; uniform float uOm[${NW}]; uniform float uL;
      void main(){ vec2 g=vUv*2.*PI; vec3 d=vec3(0.); vec2 s=vec2(0.); float jx=0.,jz=0.,jxz=0.; float k0=2.*PI/uL; for(int i=0;i<${NW};i++){ vec4 w=uW[i]; float p=dot(g,w.xy)+w.w-uOm[i]*uTime, c=cos(p), n=sin(p); float q=length(w.xy); vec2 h=w.xy/q; d.y+=w.z*c; d.xz-=h*w.z*n*1.1; s-=w.xy*k0*w.z*n; float e=w.z*k0*q*c*1.1; jx+=h.x*h.x*e; jz+=h.y*h.y*e; jxz+=h.x*h.y*e; }
      float J=(1.-jx)*(1.-jz)-jxz*jxz; o0=vec4(d,J); o1=vec4(s,dot(s,s),1.-J); }`, { uW: { value: c.map((w) => new THREE.Vector4(w[0], w[1], w[2], w[3])) }, uOm: { value: c.map((w) => w[4]) }, uL: { value: TILES[i] } }, { mrt: true }));
    // interactive ripple field: a real 2-D wave equation that hulls and whales push on, plus a foam channel
    this.R = q.ripple; this.span = q.ripple * (q.ripple > 400 ? 0.85 : 1.5); const o = { minFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping }; this.rip = [rt(this.R, this.R, o), rt(this.R, this.R, o)]; this.center = new THREE.Vector2(1e9, 0); this.src = [...Array(8)].map(() => new THREE.Vector4(0, 0, 0, 0)); this.src2 = [...Array(8)].map(() => new THREE.Vector4(1, 0, 1, 0));
    this.mRip = pass(`uniform sampler2D uPrev; uniform vec2 uShift; uniform float uTx, uSpan, uDecay; uniform vec2 uCtr; uniform vec4 uSrc[8], uSrc2[8];
      void main(){ vec2 uv=vUv+uShift; float inb=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.); vec4 c=texture(uPrev,uv)*inb; float e=uTx; float l=texture(uPrev,uv-vec2(e,0.)).r,r=texture(uPrev,uv+vec2(e,0.)).r,b=texture(uPrev,uv-vec2(0.,e)).r,t=texture(uPrev,uv+vec2(0.,e)).r; float lb=texture(uPrev,uv+vec2(-e,-e)).r,rb=texture(uPrev,uv+vec2(e,-e)).r,lt=texture(uPrev,uv+vec2(-e,e)).r,rt_=texture(uPrev,uv+vec2(e,e)).r;
       float lap=((l+r+b+t)*4.+(lb+rb+lt+rt_)-20.*c.r)/6.; float h=(2.*c.r-c.g+lap*.32)*uDecay; float fo=(l==0.?c.b:mix(c.b,(texture(uPrev,uv-vec2(e,0.)).b+texture(uPrev,uv+vec2(e,0.)).b+texture(uPrev,uv-vec2(0.,e)).b+texture(uPrev,uv+vec2(0.,e)).b)*.25,.05))*.9962;
       vec2 P=(vUv-.5)*uSpan+uCtr; for(int i=0;i<8;i++){ vec4 s=uSrc[i], q=uSrc2[i]; if(s.w==0.&&q.w==0.) continue; vec2 d=P-s.xy; vec2 f=q.xy; vec2 L=vec2(dot(d,f),dot(d,vec2(-f.y,f.x))); float hl=q.z, hb=s.z; L.y/=mix(1.,smoothstep(1.,.45,L.x/hl),step(4.,hl)); float k=length(max(abs(vec2(L.x/hl,L.y/hb))-vec2(.0),0.)); float m=smoothstep(1.25,.75,k); h+=s.w*m*(hl>4.?(smoothstep(.55,.95,L.x/hl)-smoothstep(-.7,-.98,L.x/hl)*.8):1.); if(q.w>0.){ float edge=smoothstep(1.35,1.02,k)*smoothstep(.72,1.,k); float st=smoothstep(-.8,-1.02,L.x/hl)*smoothstep(1.4,.6,abs(L.y/hb))*step(L.x/hl,-.8)*smoothstep(-1.3,-1.1,L.x/hl); fo=max(fo,q.w*max(edge*smoothstep(-.6,.9,L.x/hl)*.75,max(st,hl<=4.?m:0.))); } }
       float bd=smoothstep(0.,.04,min(min(vUv.x,vUv.y),min(1.-vUv.x,1.-vUv.y))); o=vec4(clamp(h,-3.,3.)*bd,c.r*bd,fo*bd,1.); }`,
      { uPrev: { value: null }, uShift: { value: new THREE.Vector2() }, uTx: { value: 1 / this.R }, uSpan: { value: this.span }, uCtr: { value: new THREE.Vector2() }, uSrc: { value: this.src }, uSrc2: { value: this.src2 }, uDecay: { value: 0.994 } });
    // camera-centred polar grid out to the horizon
    const A = q.oceanA, B = q.oceanR, p = new Float32Array(A * (B + 1) * 2), ix = []; for (let j = 0; j <= B; j++) { const t = j / B, rad = j === 0 ? 0 : 0.35 * Math.pow(26000 / 0.35, Math.pow(t, 0.92)); for (let i = 0; i < A; i++) { const a = ((i + (j & 1) * 0.5) / A) * TAU, k = (j * A + i) * 2; p[k] = Math.cos(a) * rad; p[k + 1] = Math.sin(a) * rad; } }
    for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = j * A + i, b = j * A + ((i + 1) % A), c = a + A, d = b + A; if (j & 1) ix.push(a, b, c, b, d, c); else ix.push(a, d, c, a, b, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 2)); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3e4);
    this.uni = { ...U, uD0: { value: this.maps[0].textures[0] }, uD1: { value: this.maps[1].textures[0] }, uD2: { value: this.maps[2].textures[0] }, uS0: { value: this.maps[0].textures[1] }, uS1: { value: this.maps[1].textures[1] }, uS2: { value: this.maps[2].textures[1] }, uAmp: { value: 0.5 }, uRip: { value: null }, uRipC: { value: new THREE.Vector2() }, uRipS: { value: this.span }, uRipT: { value: 1 / this.R }, uRefl: { value: null }, uScene: { value: null }, uDepth: { value: null }, uRes: { value: new THREE.Vector2() }, uPInv: { value: new THREE.Matrix4() }, uReflM: { value: new THREE.Matrix4() }, uUnder: { value: 0 }, uHole: { value: new THREE.Vector4(0, 0, 0, 0) }, uHoleS: { value: new THREE.Vector4(0, 0, 0, 0) } };
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.uni, side: THREE.DoubleSide, vertexShader: `precision highp float; uniform vec3 uCam; uniform sampler2D uD0,uD1,uD2,uRip; uniform float uAmp,uRipS; uniform vec2 uRipC; out vec3 vP; out vec2 vG; out float vA;
      void main(){ vec2 g=position.xy+uCam.xz; float d=length(position.xy); float t=clamp((-1900.-g.x)/1500.,0.,1.); float A=uAmp*(.42+.9*t*t*(3.-2.*t)); vA=A; vec3 p=vec3(g.x,0.,g.y); p+=(textureLod(uD0,g/${TILES[0].toFixed(1)},clamp(log2(d/220.),0.,6.)).xyz*smoothstep(9000.,2000.,d)+textureLod(uD1,g/${TILES[1].toFixed(1)},clamp(log2(d/70.),0.,6.)).xyz*smoothstep(900.,250.,d)+textureLod(uD2,g/${TILES[2].toFixed(1)},clamp(log2(d/14.),0.,6.)).xyz*smoothstep(90.,30.,d))*A; vec2 ru=(g-uRipC)/uRipS+.5; if(all(greaterThan(ru,vec2(0.)))&&all(lessThan(ru,vec2(1.)))) p.y+=textureLod(uRip,ru,0.).r; vG=g; vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `${COMMON}\n${DOME_FN}
      in vec3 vP; in vec2 vG; in float vA; layout(location=0) out vec4 o; uniform sampler2D uS0,uS1,uS2,uRip,uRefl,uScene,uDepth; uniform vec2 uRes,uRipC; uniform float uRipS,uRipT,uUnder; uniform mat4 uPInv,uReflM; uniform vec4 uHole,uHoleS;
      vec3 wpos(vec2 uv,float z){ vec4 p=uPInv*vec4(vec3(uv,z)*2.-1.,1.); return (uViewInv*vec4(p.xyz/p.w,1.)).xyz; }
      void main(){ vec3 V=uCam-vP; float D=length(V); V/=D; vec2 g=vG; vec2 suv=gl_FragCoord.xy/uRes;
        if(uHoleS.x>0.){ vec2 q=vP.xz-uHole.xy; vec2 L=vec2(dot(q,uHole.zw),dot(q,vec2(-uHole.w,uHole.z))); float b=uHoleS.y*(L.x>0.?sqrt(max(0.,1.-pow(L.x/uHoleS.x,2.2))):1.); if(abs(L.x)<uHoleS.x&&abs(L.y)<b&&wpos(suv,texture(uDepth,suv).r).y>vP.y-.14) discard; }
        vec4 a=texture(uS0,g/${TILES[0].toFixed(1)}), b=texture(uS1,g/${TILES[1].toFixed(1)}), c=texture(uS2,g/${TILES[2].toFixed(1)}); vec4 c2=texture(uS2,g.yx/5.13+.3);
        float gust=.55+.9*smoothstep(.35,.7,texture(uVol,vec3(g/1300.+uTime*.0011,.3).xzy).r); vec2 s=a.xy+b.xy+(c.xy+c2.yx*.55)*gust; s*=vA; float var=max(0.,a.z-dot(a.xy,a.xy))+max(0.,b.z-dot(b.xy,b.xy))+max(0.,c.z-dot(c.xy,c.xy))*gust*gust*1.3; var*=vA*vA;
        float foam=0.; vec2 ru=(g-uRipC)/uRipS+.5; if(all(greaterThan(ru,vec2(.002)))&&all(lessThan(ru,vec2(.998)))){ float e=uRipT; vec2 rs=vec2(texture(uRip,ru+vec2(e,0.)).r-texture(uRip,ru-vec2(e,0.)).r,texture(uRip,ru+vec2(0.,e)).r-texture(uRip,ru-vec2(0.,e)).r)/(2.*e*uRipS); s+=rs*1.2; foam=texture(uRip,ru).b; }
        vec3 N=normalize(vec3(-s.x,1.,-s.y)); bool under=!gl_FrontFacing; 
        if(under){ N=-N; vec3 R=refract(-V,N,1.33); vec3 cc=dot(R,R)<.01?vec3(.01,.09,.12)*(uAmb*2.+uSunCol*.05):dome(normalize(R),false)*.9+uSunCol*pow(saturate(dot(normalize(R+.0001),uSunDir)),60.)*.4; o=vec4(cc,1.); return; }
        float nv=max(dot(N,V),.02); float rough2=clamp(var*2.+.00035,.0003,.09); float F=.02+.98*pow(1.-nv,5.)/(1.+rough2*14.);
        // what lies below
        float z0=texture(uDepth,suv).r; vec2 off=N.xz*clamp(1.6/D,.0,.12)*vec2(1.,-1.)*1.6; vec2 ruv=clamp(suv+off,.001,.999); float zr=texture(uDepth,ruv).r; vec3 bp=wpos(ruv,zr); if(dot(bp-uCam,-V)<D-.05*D*.2||bp.y>vP.y+.6){ ruv=suv; bp=wpos(suv,z0); } float path=min(length(bp-vP),400.); float deep=max(vP.y-bp.y,0.); vec3 below=texture(uScene,ruv).rgb;
        const vec3 AB=vec3(.33,.072,.047); vec3 Tr=exp(-AB*(path*.62+deep*.55)); float sv=sunVis(vP+vec3(0.,1.,0.)); vec3 Es=uSunCol*max(uSunDir.y,.0)*sv*1.25+uAmb*2.2; vec3 scat=vec3(.0042,.0265,.034)*Es; vec3 milk=vec3(.02,.115,.125)*Es*exp(-deep*.09)*step(deep,60.)*(1.-exp(-path*.1))*.35;
        vec3 body=below*Tr+(scat)*(1.-Tr)+milk*(1.-Tr.g);
        // light glowing through wave crests
        float cr=max(0.,(vP.y+.12)*1.4); body+=vec3(.02,.14,.13)*uSunCol*sv*pow(saturate(dot(V,-normalize(vec3(uSunDir.x,-.05,uSunDir.z)))),3.)*cr*.16*(1.-exp(-path));
        // mirror world
        vec3 R=reflect(-V,N); R.y=abs(R.y)+.002; vec4 rp=uReflM*vec4(vP.x,0.,vP.z,1.); vec2 q=rp.xy/rp.w; vec2 rd=N.xz*vec2(1.,1.); vec3 vr=(viewMatrix*vec4(N.x,0.,N.z,0.)).xyz; q+=vec2(vr.x,-abs(vr.y)*.4+vr.z*-.25)*(.16+.1*saturate(D/600.)); float lod=clamp(log2(1.+sqrt(rough2)*30.),0.,4.5); vec3 refl=textureLod(uRefl,clamp(q,.002,.998),lod).rgb; vec3 sk=skyCol(R); refl=mix(refl,sk,smoothstep(.02,.0,min(min(q.x,1.-q.x),min(q.y,1.-q.y)))*.8);
        vec3 col=mix(body,refl,F);
        // sun glitter
        vec3 H=normalize(V+uSunDir); float nh=max(dot(N,H),0.), al=max(rough2*2.+.0006,.0012), dn=nh*nh*(al-1.)+1.; float Dg=al/(PI*dn*dn); float FH=.02+.98*pow(1.-max(dot(V,H),0.),5.); float gg=.25/max(.12,nv+.1); col+=min(uSunCol*sv*Dg*FH*gg*max(dot(N,uSunDir),0.)*1.4,vec3(60.));
        // foam and brash
        float J=(texture(uS0,g/${TILES[0].toFixed(1)}).w+texture(uS1,g/${TILES[1].toFixed(1)}).w)*vA; float n1=texture(uVol,vec3(g/7.3,uTime*.02).xzy).g, n3=texture(uVol,vec3(g/2.1,uTime*.05).xzy).g; float pat=n1*.6+n3*.4; float fm=smoothstep(.62,.92,J*.9+pat*.38)*.8; float ff=saturate(foam*1.5); fm=max(fm,smoothstep(1.02-ff*.72,1.22-ff*.42,pat*.8+n1*.25+.04)*min(1.,ff*1.4)*.85); float shore=smoothstep(1.6,.1,deep+pat*.9)*step(path,60.)*.75; fm=max(fm,shore*step(z0,.99999)); vec3 fc=(uSunCol*max(uSunDir.y+.12,0.)*sv+uAmb*3.)*.26; col=mix(col,fc,saturate(fm)*.88);
        o=vec4(col,1.); }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.acc = 0; this.i = 0;
  }
  simulate(dt, cx, cz) {
    const r = this.r; this.uni.uAmp.value = sea.amp; for (let i = 0; i < 3; i++) draw(r, this.mats[i], this.maps[i]);
    const tx = this.span / this.R; this.acc = Math.min(this.acc + dt, 0.05); let n = 0; while (this.acc > 1 / 60 && n++ < 3) { this.acc -= 1 / 60; const nx = Math.round(cx / tx) * tx, nz = Math.round(cz / tx) * tx, u = this.mRip.uniforms; if (Math.abs(nx - this.center.x) > this.span) this.center.set(nx, nz); u.uShift.value.set((nx - this.center.x) / this.span, (nz - this.center.y) / this.span); this.center.set(nx, nz); u.uCtr.value.copy(this.center); u.uPrev.value = this.rip[this.i].texture; this.i ^= 1; draw(r, this.mRip, this.rip[this.i]); }
    this.uni.uRip.value = this.rip[this.i].texture; this.uni.uRipC.value.copy(this.center); if (n) for (let i = 0; i < 8; i++) { this.src[i].set(0, 0, 0, 0); this.src2[i].set(1, 0, 1, 0); }
  }
  /** push on the water: slot, position, half-width, strength, heading, half-length, foam */
  push(i, x, z, hb, str, fx = 1, fz = 0, hl = hb, foam = 0) { this.src[i].set(x, z, hb, str); this.src2[i].set(fx, fz, hl, foam); }
}
