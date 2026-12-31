import * as THREE from 'three';
/* global __PACK__ */
const tag = async (buf) => (globalThis.crypto?.subtle ? [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 16) : __PACK__);
/** Downloads the world file and makes sure it is whole and the very one this code was built with. */
async function grab(url, onProgress, cache) {
  const res = await fetch(url, { cache }); if (!res.ok) throw new Error('world.pack ' + res.status);
  const total = +res.headers.get('content-length') || 8.4e6, rd = res.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onProgress(Math.min(1, n / total)); }
  let all = new Uint8Array(n), o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
  if (all[0] === 0x1f && all[1] === 0x8b) { const ds = new DecompressionStream('gzip'), w = ds.writable.getWriter(); (async () => { for (let i = 0; i < all.length; i += 65536) await w.write(all.subarray(i, i + 65536)); await w.close(); })().catch((e) => console.error('gz', e)); const L = [], r = ds.readable.getReader(); let m = 0; for (;;) { const { done, value } = await r.read(); if (done) break; L.push(value); m += value.length; } all = new Uint8Array(m); o = 0; for (const p of L) { all.set(p, o); o += p.length; } }
  const buf = all.buffer; if ((await tag(buf)) !== __PACK__) throw new Error('world.pack is from another version'); return buf;
}
/** Loads the baked world: terrain maps, cloud noise and sculpted meshes. A saved copy that is old or broken is fetched again. */
export async function loadPack(url, onProgress) {
  const at = `${url}?v=${__PACK__}`, buf = await grab(at, onProgress, 'default').catch((e) => { console.warn(e.message + ', fetching it again'); return grab(at, onProgress, 'reload'); });
  const hl = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), base = 4 + hl;
  const geo = {};
  for (const m of head.meshes) {
    const q = new Uint16Array(buf.slice(base + m.p, base + m.p + m.nv * 6)), pos = new Float32Array(m.nv * 3);
    for (let i = 0; i < pos.length; i++) { const c = i % 3; pos[i] = m.mn[c] + (q[i] / 65535) * (m.mx[c] - m.mn[c]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf.slice(base + m.n, base + m.n + m.nv * 3)), 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(buf.slice(base + m.c, base + m.c + m.nv * 4)), 4, true));
    g.setAttribute('aux', new THREE.BufferAttribute(new Uint8Array(buf.slice(base + m.a, base + m.a + m.nv * 4)), 4, true));
    g.setIndex(new THREE.BufferAttribute(m.i32 ? new Uint32Array(buf.slice(base + m.i, base + m.i + m.ni * 4)) : new Uint16Array(buf.slice(base + m.i, base + m.i + m.ni * 2)), 1));
    g.boundingBox = new THREE.Box3(new THREE.Vector3(...m.mn), new THREE.Vector3(...m.mx)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    if (m.top != null) g.userData = { top: new Uint8Array(buf.slice(base + m.top, base + m.top + head.topN ** 2)), topH: m.topH, b: m.b, N: head.topN };
    geo[m.name] = g;
  }
  const N = head.mapN, hs = new Uint8Array(buf, base + head.height, N * N * 2), h16 = new Uint16Array(N * N), height = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = y * N + x, z = hs[k] | (hs[N * N + k] << 8), d = (z >> 1) ^ (z & 1 ? 65535 : 0), a = x ? h16[k - 1] : 0, b = y ? h16[k - N] : 0, c = x && y ? h16[k - N - 1] : 0; h16[k] = (d + a + b - c) & 65535; height[k] = (h16[k] / 65535) * 1500 - 100; }
  const ms = new Uint8Array(buf, base + head.mask, N * N * 4), mask = new Uint8Array(N * N * 4);
  for (let c = 0; c < 4; c++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = y * N + x; mask[k * 4 + c] = (ms[c * N * N + k] + (x ? mask[(k - 1) * 4 + c] : y ? mask[(k - N) * 4 + c] : 0)) & 255; }
  return { geo, height, mask, N, vol: new Uint8Array(buf.slice(base + head.vol, base + head.vol + head.volN ** 3 * 2)), volN: head.volN };
}
