import '@fontsource/marcellus'; import '@fontsource-variable/jost'; import './style.css'; import * as THREE from 'three'; import { Game } from './game/game.js'; import { U } from './gfx/shared.js';
const canvas = document.getElementById('c'), root = document.getElementById('ui'); const oops = (t) => { root.innerHTML = `<div id="oops">${t}</div>`; };
(async () => {
  const test = document.createElement('canvas').getContext('webgl2'); if (!test || !(test.getExtension('EXT_color_buffer_float') || test.getExtension('EXT_color_buffer_half_float'))) return oops('Southbound needs a browser with WebGL 2.<br>Try a current version of Chrome, Edge, Safari or Firefox.'); test.getExtension('WEBGL_lose_context')?.loseContext();
  const g = new Game(canvas, root); canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); g.dead = true; oops('The graphics driver took a break.<br><button onclick="location.reload()" style="margin-top:16px;padding:12px 22px;background:#ffd28a;color:#1d1304;border-radius:3px">Reload the voyage</button>'); });
  if (location.search.includes('debug')) Object.assign(window, { G: g, E: g.e, U, THREE });
  try { await g.load(); } catch (e) { console.error(e); return oops('Something went wrong while loading.<br>Check your connection and reload the page.'); }
  if (!location.search.includes('still')) g.run(); window.ready = true;
})();
