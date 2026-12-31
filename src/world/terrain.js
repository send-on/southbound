import * as THREE from 'three'; import { U, patch } from '../gfx/shared.js'; import { WORLD, BEACH, nearest } from './route.js';
export class Terrain {
  constructor(pack, q) {
    this.H = pack.height; this.N = pack.N; const N = this.N, C = WORLD / N, H = this.H; this.C = C;
    // light-occlusion height field (icebergs get stamped into it later)
    this.field = H.slice(); const half = new Uint16Array(N * N); this.half = half; this.tex = new THREE.DataTexture(half, N, N, THREE.RedFormat, THREE.HalfFloatType); this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; U.uHeightMap.value = this.tex;
    const nm = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = y * N + x, a = (H[y * N + Math.min(N - 1, x + 1)] - H[y * N + Math.max(0, x - 1)]) / (2 * C), b = (H[Math.min(N - 1, y + 1) * N + x] - H[Math.max(0, y - 1) * N + x]) / (2 * C), l = 1 / Math.hypot(a, 1, b); nm[k * 4] = (-a * l * 0.5 + 0.5) * 255; nm[k * 4 + 1] = (-b * l * 0.5 + 0.5) * 255; nm[k * 4 + 2] = l * 255; nm[k * 4 + 3] = 255; }
    const T = (d) => { const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.UnsignedByteType); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = q.aniso; t.needsUpdate = true; return t; };
    this.uni = { uNrm: { value: T(nm) }, uMask: { value: T(pack.mask) } };
    this.mat = patch(new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 }), { keyName: 'terrain', rim: 0.001, uniforms: this.uni, fragPars: 'uniform sampler2D uNrm,uMask; float gA,gR; vec3 gN,gE;',
      albedo: `{ vec2 uv=vWPos.xz/uWorld+.5; vec4 nt=texture2D(uNrm,uv,.6), mk=texture2D(uMask,uv,1.); vec3 n; n.xz=nt.xy*2.-1.; n.y=nt.z; n=normalize(n); float D=length(vWPos-uCam);
        // on a wall the map is stretched top to bottom, so read it softer there and let true 3D rock take over
        float cliff=smoothstep(.30,.58,1.-n.y); vec4 ns=texture2D(uNrm,uv,3.); vec3 nb=normalize(vec3(ns.x*2.-1.,ns.z,ns.y*2.-1.)); n=normalize(mix(n,nb,cliff*.72)); mk=mix(mk,texture2D(uMask,uv,3.4),cliff);
        vec3 aw=pow(abs(n),vec3(4.)); aw/=aw.x+aw.y+aw.z;
        #define TRI(s) (texture2D(uDetail,vWPos.zy*s)*aw.x+texture2D(uDetail,vWPos.xz*s)*aw.y+texture2D(uDetail,vWPos.xy*s)*aw.z)
        vec4 d0=TRI(.0041), d1=TRI(.031), d2=TRI(.19), d3=TRI(.083);
        #ifdef LOW
        vec4 dm=mix(d0,d1,.4);
        #else
        vec4 dm=TRI(.0117);
        #endif
        float nf=smoothstep(140.,20.,D);
        float slope=1.-n.y; float br=(d0.b-.5)*.5+(d1.b-.5)*.34+(mk.g-.5)*-.55*(1.-cliff*.8); float br2=(d2.b-.5)*smoothstep(500.,60.,D); float aspect=dot(n.xz,vec2(.6,-.5)); float rock=smoothstep(.36,.47,slope+br*.62+br2*.16+aspect*.05-smoothstep(200.,900.,vWPos.y)*.03); rock*=smoothstep(4.,14.,vWPos.y);
        // dipping beds: broad bands, thin courses, and the snow that settles on each ledge
        float dip=vWPos.y+vWPos.x*.16+vWPos.z*.10+(d0.b-.5)*20.+(dm.b-.5)*13.; float strata=texture2D(uDetail,vec2(vWPos.x*.0021+vWPos.z*.0017,dip*.0125),1.6).b; float course=texture2D(uDetail,vec2((vWPos.x+vWPos.z)*.004,dip*.051),1.).b; float ledge=smoothstep(.50,.62,strata+(d1.b-.5)*.5); float shelf=smoothstep(.52,.62,course*.40+dm.b*.34+d1.b*.26+(.60-slope)*.45); rock*=mix(1.,.12,ledge*smoothstep(.72,.42,slope)); rock*=1.-.86*shelf*smoothstep(.80,.50,slope)*smoothstep(2600.,900.,D+200.*d1.b);
        float bd=length((vWPos.xz-vec2(${BEACH.x.toFixed(1)},${BEACH.z.toFixed(1)}))); float peb=smoothstep(3.1,.9,vWPos.y+(d1.b-.5)*3.6)*smoothstep(330.,230.,bd);
        float ice=mk.b*smoothstep(.24,.5,slope+(d1.b-.5)*.24); vec3 rc=mix(vec3(.030,.031,.036),vec3(.135,.125,.122),d1.b*.6+strata*.45); rc*=.62+.76*course; rc*=.66+.72*smoothstep(.3,.7,dm.b); rc*=mix(1.,.62+.8*smoothstep(.3,.7,mix(d3.b,d2.b,.4*nf)),smoothstep(700.,90.,D)); 
        #ifndef LOW
        float gully=smoothstep(.60,.72,texture2D(uDetail,vec2((aw.x>aw.z?vWPos.z:vWPos.x)*.011+dm.r*.12,vWPos.y*.0016)).b); rc*=1.-.45*gully*cliff;
        #endif
         rc=mix(rc,vec3(.17,.115,.085),smoothstep(.55,.75,d0.b)*.3); rc=mix(rc,vec3(.7,.76,.84),smoothstep(.56,.8,d1.b*.5+n.y*.55+br2*.4)*.55); vec3 sc=mix(vec3(.80,.86,.93),vec3(.93,.95,.97),smoothstep(.35,.65,d0.b)); vec3 ic=mix(vec3(.17,.46,.63),vec3(.60,.79,.88),smoothstep(.25,.75,d1.b*.75+strata*.4)); 
        vec3 c=mix(sc,ic,ice); c=mix(c,rc,rock*(1.-ice)); vec3 pc=mix(vec3(.09,.085,.085),vec3(.24,.22,.21),smoothstep(.3,.7,d2.b)); pc*=mix(.55,1.,smoothstep(.1,1.2,vWPos.y)); c=mix(c,pc,peb); rock=max(rock,peb); diffuseColor.rgb=c;
        vec3 dn=vec3(0.); vec2 a0=(d0.rg-.5), a1=(d1.rg-.5), a2=(d2.rg-.5); float kk=mix(.34,2.1,max(rock,ice*.6)); vec3 tx=normalize(cross(n,vec3(0.,0.,1.))), tz=cross(tx,n); vec2 g=a0*1.0*kk+(dm.rg-.5)*rock*2.3+a1*(.9+rock*.5)*kk*smoothstep(3200.,400.,D)+a2*nf*(.3+rock*.8)+(d3.rg-.5)*rock*1.5*smoothstep(900.,80.,D); g.y+=(course-.5)*rock*1.5;  gN=normalize(n+tx*g.x+tz*g.y);
        gA=mk.r*mk.r*mix(1.,.72+.5*dm.b,rock); gR=mix(mix(.78,.93,rock),.38,ice*.8); float back=pow(saturate(dot(normalize(vWPos-uCam),uSunDir)),4.); gE=ic*ice*(uAmb*.16+uSunCol*.10*gSun*(.4+back))*vec3(.35,.75,1.);
        
        #ifndef LOW
        { vec2 w=texture2D(uDetail,vWPos.xz*.055).rg-.5; float rp=sin(dot(vWPos.xz,vec2(1.3,2.3))+(d1.r-.5)*26.+w.x*17.+w.y*9.)*smoothstep(.40,.62,texture2D(uDetail,vWPos.xz*.013).b); gN=normalize(gN+vec3(.52,0.,.85)*rp*.075*smoothstep(48.,10.,D)*(1.-rock)*smoothstep(.2,.05,slope)); }
        #endif
        float sp=h12(floor(vWPos.xz*22.)); vec3 hv=normalize(uSunDir-normalize(vWPos-uCam)); float gl=step(.985,sp)*pow(saturate(dot(normalize(gN+(vec3(h12(floor(vWPos.xz*22.)+3.),.5,h12(floor(vWPos.xz*22.)+7.))-.5)*1.1),hv)),90.)*smoothstep(60.,6.,D)*(1.-rock); gE+=uSunCol*gl*gSun*6.; }`,
      normal: 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);', rough: 'roughnessFactor=gR;', emissive: 'totalEmissiveRadiance+=gE;', ao: 'reflectedLight.indirectDiffuse*=mix(.35,1.,gA); reflectedLight.indirectSpecular*=gA; reflectedLight.indirectDiffuse+=diffuseColor.rgb*uSunCol*(1.-gA)*.018;' });
    this.group = new THREE.Group(); this.build(q.terrainErr, q.terrainTiles);
  }
  height(x, z) { const N = this.N, u = (x + WORLD / 2) / this.C - 0.5, v = (z + WORLD / 2) / this.C - 0.5; if (u < 0 || v < 0 || u >= N - 1 || v >= N - 1) return -70; const i = u | 0, j = v | 0, a = u - i, b = v - j, H = this.H, k = j * N + i; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + N] * (1 - a) + H[k + N + 1] * a) * b; }
  /** right-triangulated irregular mesh: big triangles where it is flat, fine ones along ridges and coast */
  build(err, tiles) {
    const N = this.N, S = N + 1, H = this.H, E = new Float32Array(S * S), h = (x, y) => H[Math.min(y, N - 1) * N + Math.min(x, N - 1)], tri = N * N * 2 - 2, par = tri - N * N, C = this.C;
    const co = new Uint16Array(tri * 4); for (let i = 0; i < tri; i++) { let id = i + 2, ax = 0, ay = 0, bx = 0, by = 0, cx = 0, cy = 0; if (id & 1) bx = by = cx = N; else ax = ay = cy = N; while ((id >>= 1) > 1) { const mx = (ax + bx) >> 1, my = (ay + by) >> 1; if (id & 1) { bx = ax; by = ay; ax = cx; ay = cy; } else { ax = bx; ay = by; bx = cx; by = cy; } cx = mx; cy = my; } co[i * 4] = ax; co[i * 4 + 1] = ay; co[i * 4 + 2] = bx; co[i * 4 + 3] = by; }
    const DG = 64, dg = new Float32Array(DG * DG); for (let j = 0; j < DG; j++) for (let i = 0; i < DG; i++) { const r = nearest(((i + 0.5) / DG - 0.5) * WORLD, ((j + 0.5) / DG - 0.5) * WORLD); dg[j * DG + i] = 1 / (0.75 + Math.max(0, r.d - r.hw) / 420); }
    const near = (x, y) => Math.hypot((x + 0.5) * C - WORLD / 2 - BEACH.x, (y + 0.5) * C - WORLD / 2 - BEACH.z) < 330;
    for (let i = tri - 1; i >= 0; i--) { const k = i * 4, ax = co[k], ay = co[k + 1], bx = co[k + 2], by = co[k + 3], mx = (ax + bx) >> 1, my = (ay + by) >> 1, cx = mx + my - ay, cy = my + ax - mx, m = my * S + mx; const ha = h(ax, ay), hb = h(bx, by), hm = h(mx, my); let e = Math.abs((ha + hb) / 2 - hm); const lo = Math.min(ha, hb, hm), hi = Math.max(ha, hb, hm); if (hi < -14) e *= 0.05; else if (lo < 2 && hi > -2) e *= 2.2; e *= dg[Math.min(DG - 1, (my / N * DG) | 0) * DG + Math.min(DG - 1, (mx / N * DG) | 0)]; if (near(mx, my)) e += 50; const dc = Math.hypot(mx - N / 2, my - N / 2) / (N / 2); if (dc > 0.95) e *= 0.4; if (e > E[m]) E[m] = e; if (i < par) { const l = ((ay + cy) >> 1) * S + ((ax + cx) >> 1), r = ((by + cy) >> 1) * S + ((bx + cx) >> 1); E[m] = Math.max(E[m], E[l], E[r]); } }
    const buckets = [...Array(tiles * tiles)].map(() => ({ m: new Map(), p: [], i: [] })); const B = N / tiles;
    const emit = (...t) => { const mx = (t[0] + t[2] + t[4]) / 3, my = (t[1] + t[3] + t[5]) / 3; if (Math.max(h(t[0], t[1]), h(t[2], t[3]), h(t[4], t[5])) < -26) return; const b = buckets[Math.min(tiles - 1, (my / B) | 0) * tiles + Math.min(tiles - 1, (mx / B) | 0)]; for (let q = 0; q < 6; q += 2) { const k = t[q + 1] * S + t[q]; let v = b.m.get(k); if (v === undefined) { v = b.p.length / 3; b.m.set(k, v); b.p.push((t[q] + 0.5) * C - WORLD / 2, h(t[q], t[q + 1]), (t[q + 1] + 0.5) * C - WORLD / 2); } b.i.push(v); } };
    const go = (ax, ay, bx, by, cx, cy) => { const mx = (ax + bx) >> 1, my = (ay + by) >> 1; if (Math.abs(ax - cx) + Math.abs(ay - cy) > 1 && E[my * S + mx] > err) { go(cx, cy, ax, ay, mx, my); go(bx, by, cx, cy, mx, my); } else emit(ax, ay, bx, by, cx, cy); }; go(0, 0, N, N, N, 0); go(N, N, 0, 0, 0, N);
    let n = 0; for (const b of buckets) { if (!b.i.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b.p.length).map((_, i) => (i % 3 === 1 ? 127 : 0)), 3, true)); const ix = b.i; if (ix.length) { const [a, c, d] = ix; const P = b.p, cr = (P[c * 3 + 2] - P[a * 3 + 2]) * (P[d * 3] - P[a * 3]) - (P[c * 3] - P[a * 3]) * (P[d * 3 + 2] - P[a * 3 + 2]); if (cr < 0) for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]]; } g.setIndex(ix); n += ix.length / 3; const m = new THREE.Mesh(g, this.mat); m.receiveShadow = true; m.matrixAutoUpdate = false; this.group.add(m); }
    this.tris = n;
  }
  /** let an iceberg cast its shadow into the air and onto the sea */
  stamp(geo, x, z, s, rot, sink) { const { top, topH, b, N: tn } = geo.userData, R = Math.hypot(b[3], b[5]) * s, C = this.C, N = this.N, c = Math.cos(rot), q = Math.sin(rot); for (let j = Math.floor((z - R + WORLD / 2) / C); j <= (z + R + WORLD / 2) / C; j++) for (let i = Math.floor((x - R + WORLD / 2) / C); i <= (x + R + WORLD / 2) / C; i++) { if (i < 0 || j < 0 || i >= N || j >= N) continue; const dx = (i + 0.5) * C - WORLD / 2 - x, dz = (j + 0.5) * C - WORLD / 2 - z, lx = (dx * c - dz * q) / s, lz = (dx * q + dz * c) / s, u = ((lx - b[0]) / (b[3] - b[0])) * tn, v = ((lz - b[2]) / (b[5] - b[2])) * tn; if (u < 0 || v < 0 || u >= tn || v >= tn) continue; const h = (top[(v | 0) * tn + (u | 0)] / 255) * topH * s - sink; const k = j * N + i; if (h > this.field[k]) this.field[k] = h; } }
  upload() { const f = THREE.DataUtils.toHalfFloat; for (let i = 0; i < this.field.length; i++) this.half[i] = f(this.field[i]); this.tex.needsUpdate = true; }
}
/** tileable detail texture: RG slope, B height, A fine grain */
export function detailTexture(S = 512, aniso = 4) {
  const h = new Float32Array(S * S), P = new Uint8Array(512); let s = 77; const rn = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 512; i++) P[i] = rn() * 256; const G = [...Array(256)].map(() => { const a = rn() * 6.283; return [Math.cos(a), Math.sin(a)]; });
  let amp = 1, tot = 0; for (let f = 4; f <= 128; f *= 2) { const c = S / f; for (let y = 0; y < S; y++) { const v = y / c, Y = Math.floor(v), b = v - Y, sb = b * b * b * (b * (b * 6 - 15) + 10); for (let x = 0; x < S; x++) { const u = x / c, X = Math.floor(u), a = u - X, sa = a * a * a * (a * (a * 6 - 15) + 10), g = (i, j, dx, dy) => { const q = G[P[(P[((i % f) + f) & 255] + (j % f) + f * 3) & 511]]; return q[0] * dx + q[1] * dy; }; const n = (g(X, Y, a, b) * (1 - sa) + g(X + 1, Y, a - 1, b) * sa) * (1 - sb) + (g(X, Y + 1, a, b - 1) * (1 - sa) + g(X + 1, Y + 1, a - 1, b - 1) * sa) * sb; h[y * S + x] += (f > 8 ? n * 0.55 + (0.28 - Math.abs(n)) * 0.6 : n) * amp; } } tot += amp; amp *= 0.55; }
  const d = new Uint8Array(S * S * 4), c = (v) => Math.max(0, Math.min(255, v * 255)); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = y * S + x, dx = h[y * S + ((x + 1) % S)] - h[y * S + ((x - 1 + S) % S)], dy = h[((y + 1) % S) * S + x] - h[((y - 1 + S) % S) * S + x]; d[k * 4] = c(0.5 - dx * 2.6); d[k * 4 + 1] = c(0.5 - dy * 2.6); d[k * 4 + 2] = c(0.5 + h[k] * 0.75); d[k * 4 + 3] = c(rn()); }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t;
}
