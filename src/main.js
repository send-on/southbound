import './fake.js';
import './net/backup.js'; // first: it also stands in for blocked storage
import '@fontsource/marcellus'; import '@fontsource-variable/jost'; import './style.css'; import * as THREE from 'three'; import { Game } from './game/game.js'; import { U } from './gfx/shared.js'; import { checkVersion, settled } from './fresh.js';
const canvas = document.getElementById('c'), root = document.getElementById('ui'); const oops = (t) => { root.innerHTML = `<div id="oops">${t}</div>`; };
(async () => {
  if (location.search.includes('netcheck')) return (await import('./net/check.js')).check(root);
  const test = document.createElement('canvas').getContext('webgl2'); if (!test || !(test.getExtension('EXT_color_buffer_float') || test.getExtension('EXT_color_buffer_half_float'))) return oops('Southbound needs a browser with WebGL 2.<br>Try a current version of Chrome, Edge, Safari or Firefox.'); test.getExtension('WEBGL_lose_context')?.loseContext();
  const fail = async (e) => { console.error(e); if (await window.heal?.()) return; oops('Something went wrong while loading.<br>Check your connection, then try again.<br><button id="again" style="margin-top:16px;padding:12px 22px;background:#ffd28a;color:#1d1304;border-radius:3px">Try again</button>'); document.getElementById('again').onclick = () => { try { sessionStorage.removeItem('sb.heal'); } catch {} location.reload(); }; };
  checkVersion(); let g; try { g = new Game(canvas, root); } catch (e) { return fail(e); } canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); g.dead = true; oops('The graphics driver took a break.<br><button onclick="location.reload()" style="margin-top:16px;padding:12px 22px;background:#ffd28a;color:#1d1304;border-radius:3px">Reload the voyage</button>'); });
  if (location.search.includes('debug')) Object.assign(window, { G: g, E: g.e, U, THREE });
  try { await g.load(); } catch (e) { return fail(e); }
  if (!location.search.includes('still')) g.run(); window.ready = true; settled(); g.shrunk.then(() => g.kept.start()); if (g.kept.old) g.ui.offer(g.ui.$('#title .sub'), 1); // in place of the line under the name
  // a tab left open for days: look for a newer version when it comes back, but only on the start screen
  const back = () => { if (document.visibilityState === 'visible') checkVersion(() => g.mode === 'title' && !g.online.in && document.activeElement?.tagName !== 'INPUT'); }; document.addEventListener('visibilitychange', back); addEventListener('pageshow', (e) => { if (e.persisted) back(); });
})();
