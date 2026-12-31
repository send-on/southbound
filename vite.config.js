import { defineConfig } from 'vite'; import { readFileSync } from 'fs'; import { gunzipSync } from 'zlib'; import { createHash } from 'crypto';
// Link previews need absolute addresses; Vercel tells the build which one it will be served from.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || 'localhost:4173';
// PACK names the exact world file this code was built with. BUILD names this version of the game. Both let a stale browser copy notice and heal itself.
const PACK = createHash('sha256').update(gunzipSync(readFileSync(new URL('./public/world.pack', import.meta.url)))).digest('hex').slice(0, 16), BUILD = (process.env.VERCEL_GIT_COMMIT_SHA || '').slice(0, 12) || Date.now().toString(36);
export default defineConfig({ base: '/', define: { __PACK__: JSON.stringify(PACK), __BUILD__: JSON.stringify(BUILD) }, build: { target: 'es2022', chunkSizeWarningLimit: 1500, assetsInlineLimit: 0 }, plugins: [{ name: 'site-host', transformIndexHtml: (h) => h.replaceAll('SITE_HOST', host) }, { name: 'version', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ v: BUILD }) }); } }] });
