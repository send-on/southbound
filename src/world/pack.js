import * as THREE from 'three';
/** Loads the baked world: terrain maps, cloud noise and sculpted meshes. */
export async function loadPack(url, onProgress) {
  const res = await fetch(url); if (!res.ok) throw new Error('world.pack ' + res.status);
  const total = +res.headers.get('content-length') || 6.2e6, rd = res.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onProgress(Math.min(1, n / total)); }
  let blob = new Blob(parts), sig = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
  if (sig[0] === 0x1f && sig[1] === 0x8b) blob = await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).blob();
  const buf = await blob.arrayBuffer(), hl = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), base = 4 + hl;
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
