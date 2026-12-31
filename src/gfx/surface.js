import * as THREE from 'three';
// Eight small tileable materials, painted in code at start-up and packed into one array texture.
// RG = surface slope (a tangent-space normal), B = tone, A = polish / wear. One texture unit covers wood, metal, cloth, plate, rubber, leather, stone and tread.
const S = 256, clamp = (x) => Math.min(1, Math.max(0, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
let seed = 9173; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const P = new Uint8Array(1024).map(() => rnd() * 256), V = new Float32Array(256).map(() => rnd() * 2 - 1);
const hash = (i, j, k = 0) => V[P[(P[(i & 255) + (k & 255)] + (j & 255)) & 1023]];
/** periodic value noise: fx by fy cells across the tile */
const vn = (u, v, fx, fy, k = 0) => { const x = u * fx, y = v * fy, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), h = (p, q) => hash(((p % fx) + fx) % fx, ((q % fy) + fy) % fy, k); return (h(i, j) * (1 - s) + h(i + 1, j) * s) * (1 - t) + (h(i, j + 1) * (1 - s) + h(i + 1, j + 1) * s) * t; };
const fbm = (u, v, fx, fy, o, k = 0) => { let s = 0, a = 1, n = 0; for (let i = 0; i < o; i++) { s += vn(u, v, fx, fy, k + i * 13) * a; n += a; a *= 0.55; fx *= 2; fy *= 2; } return s / n; };
const fr = (x) => x - Math.floor(x), TAU = Math.PI * 2;
// each entry returns [height, tone, wear]
const LAYERS = [
  /* 0 wood: long grain, pores, a few cathedral arches */ (u, v) => { const w = fbm(u, v, 2, 4, 3, 5) * 0.09, g = Math.sin((v + w) * TAU * 9 + fbm(u, v, 1, 6, 2, 9) * 4), f = fbm(u, v, 3, 96, 2, 2), p = ss(0.25, 0.7, vn(u, v, 14, 128, 40)); const t = 0.5 + g * 0.2 + f * 0.26 - p * 0.2; return [g * 0.12 + f * 0.35 - p * 0.55, t, 0.5 + f * 0.4]; },
  /* 1 brushed metal */ (u, v) => { const f = fbm(u, v, 2, 128, 2, 3), d = fbm(u, v, 5, 7, 3, 21); return [f * 0.5 + d * 0.12, 0.5 + f * 0.25 + d * 0.2, 0.5 + f * 0.35 + d * 0.35]; },
  /* 2 woven cloth */ (u, v) => { const n = 32, x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), o = (i + j) & 1, a = fr(x) - 0.5, b = fr(y) - 0.5, h = o ? Math.cos(a * 3.1) * (0.6 + 0.4 * Math.cos(b * 2)) : Math.cos(b * 3.1) * (0.6 + 0.4 * Math.cos(a * 2)); const z = fbm(u, v, 6, 6, 3, 7); return [h * 0.9 + z * 0.3, 0.36 + h * 0.3 + z * 0.2 + hash(i, j, 3) * 0.05, 0.5 + z * 0.3]; },
  /* 3 welded plate: staggered seams, slight buckling between frames, scuffs that run downwards */ (u, v) => { const r = Math.floor(v * 3), U = u * 2 + (r % 2) * 0.5 + (r === 2 ? 0.27 : 0), e = Math.min(Math.abs(fr(U + 0.5) - 0.5) / 2, Math.abs(fr(v * 3 + 0.5) - 0.5) / 3), weld = Math.exp(-((e / 0.0045) ** 2)), pan = Math.cos(u * TAU * 6) * 0.5 + Math.cos(v * TAU * 6) * 0.35, st = fbm(u, v, 40, 2, 3, 11), n = fbm(u, v, 5, 5, 4, 17); return [weld * 0.55 + pan * 0.42 + n * 0.3, 0.5 + n * 0.22 + hash(Math.floor(U) % 2, r, 8) * 0.08 - weld * 0.1, clamp(0.45 + st * 0.55 * ss(-0.1, 0.4, n + 0.1) + weld * 0.3)]; },
  /* 4 rubberised fabric: fine pebble with soft creases */ (u, v) => { const p = vn(u, v, 64, 64, 6) * 0.6 + vn(u, v, 128, 128, 9) * 0.4, c = 1 - Math.abs(fbm(u, v, 3, 5, 3, 31)) * 3.2; return [p * 0.35 + Math.max(0, c) * 0.35, 0.5 + p * 0.12 + fbm(u, v, 4, 4, 3, 3) * 0.3, 0.5 + fbm(u, v, 6, 6, 3, 14) * 0.6]; },
  /* 5 leather: cells between creases */ (u, v) => { let a = 9, b = 9; const n = 22, x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y); for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const X = (((i + p) % n) + n) % n, Y = (((j + q) % n) + n) % n, d = Math.hypot(i + p + 0.5 + hash(X, Y, 1) * 0.42 - x, j + q + 0.5 + hash(X, Y, 2) * 0.42 - y); if (d < a) { b = a; a = d; } else if (d < b) b = d; } const c = ss(0, 0.22, b - a), z = fbm(u, v, 3, 3, 3, 5); return [c * 0.8 + z * 0.4, 0.38 + c * 0.2 + z * 0.24, 0.4 + (1 - c) * 0.3 + z * 0.3]; },
  /* 6 marble */ (u, v) => { const w = fbm(u, v, 3, 3, 5, 2), q = fbm(u, v, 4, 4, 4, 19), a = 1 - Math.abs(Math.sin((u * 2 + v + w * 0.9) * Math.PI * 2)), b = 1 - Math.abs(Math.sin((v * 3 - u + q * 1.2) * Math.PI * 2)); return [0, clamp(0.72 + w * 0.25 - Math.pow(Math.max(0, a), 14) * 0.6 - Math.pow(Math.max(0, b), 26) * 0.4), 0.5]; },
  /* 7 non-slip tread: raised lozenges in a basket pattern */ (u, v) => { const n = 8, x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), o = (i + j) & 1, a = fr(x) - 0.5, b = fr(y) - 0.5, p = (a + b) * 0.7071, q = (a - b) * 0.7071, d = o ? Math.hypot(p / 0.42, q / 0.13) : Math.hypot(q / 0.42, p / 0.13), h = 1 - ss(0.72, 1, d), z = fbm(u, v, 5, 5, 4, 4); return [h * 1.1 + z * 0.2, 0.42 + h * 0.2 + z * 0.3, 0.5 + z * 0.5 - h * 0.25]; },
];
const GAIN = [5, 5, 7, 5, 7, 6, 0, 6];
export function surfaceArray(aniso = 4) {
  const n = LAYERS.length, d = new Uint8Array(S * S * 4 * n), h = new Float32Array(S * S);
  LAYERS.forEach((f, l) => { const o = l * S * S * 4; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = y * S + x, r = f(x / S, y / S); h[k] = r[0]; d[o + k * 4 + 2] = clamp(r[1]) * 255; d[o + k * 4 + 3] = clamp(r[2]) * 255; }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = y * S + x, a = h[y * S + ((x + 1) % S)] - h[y * S + ((x + S - 1) % S)], b = h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x]; d[o + k * 4] = clamp(0.5 - a * GAIN[l] * 0.1) * 255; d[o + k * 4 + 1] = clamp(0.5 - b * GAIN[l] * 0.1) * 255; } });
  const t = new THREE.DataArrayTexture(d, S, S, n); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t;
}
/** surf(): turns a surface number into tone, polish, lacquer and relief. p and n are in the object's own space, metres. */
export const SURF = /* glsl */`
uniform highp sampler2DArray uSurf;
void surf(float id, vec3 p, vec3 n, inout vec3 c, inout float r, inout float cc, out vec3 dn){
  vec3 a=abs(n), T, B; vec2 u; if(a.y>.62){ u=p.xz; T=vec3(1.,0.,0.); B=vec3(0.,0.,1.); } else if(a.x>a.z){ u=p.zy; T=vec3(0.,0.,1.); B=vec3(0.,1.,0.); } else { u=p.xy; T=vec3(1.,0.,0.); B=vec3(0.,1.,0.); }
  dn=vec3(0.); vec4 s; vec2 g; float k=0.; cc=0.;
  if(id==10.){ s=texture(uSurf,vec3(u/vec2(9.6,5.4),3.)); k=.11; c*=.84+.32*s.b; r=mix(r,.42,saturate(s.a-.5)*1.1); cc=1.; }
  else if(id==11.){ s=texture(uSurf,vec3(u/vec2(5.2,2.8),3.)); k=.06; c*=.93+.13*s.b; c=mix(c,c*vec3(.86,.85,.82),saturate(s.a-.56)*.8); r+=(s.a-.5)*.25; cc=.35; }
  else if(id==12.){ s=texture(uSurf,vec3(u.yx/vec2(.9,.45),1.)); k=.05; c*=.93+.14*s.b; r+=(s.a-.45)*.22; }
  else if(id==13.){ s=texture(uSurf,vec3(u/.26,2.)); k=.62; c*=.62+.85*s.b; r=.95; }
  else if(id==14.){ s=texture(uSurf,vec3(u/.42,5.)); k=.5; c*=.7+.75*s.b; r+=(s.a-.5)*.3; cc=.25; }
  else if(id==15.){ s=texture(uSurf,vec3(u/1.7+.13,6.)); c*=mix(vec3(.50,.50,.54),vec3(1.06),smoothstep(.1,.78,s.b)); cc=.8; }
  else if(id==16.){ s=texture(uSurf,vec3(u/.8,4.)); k=.3; c*=.87+.26*s.b; r+=(s.a-.5)*.34; }
  else if(id==17.){ s=texture(uSurf,vec3(u/.62,7.)); k=.8; c*=.7+.62*s.b; r+=(s.a-.5)*.5; }
  else if(id==5.){ vec2 w=a.y>.62?u:u.yx; s=texture(uSurf,vec3(w/vec2(1.9,.52),0.)); k=.16; c*=.42+1.12*s.b; r+=(s.a-.5)*.2; cc=.55; }
  else return;
  g=(s.rg-.5)*2.*k; dn=T*g.x+B*g.y*(id==5.&&a.y<=.62?1.:1.);
}
`;
