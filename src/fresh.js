/* global __BUILD__ */
/** Is a newer version of the game out than the one running here? Reloads into it, once per version. Never during play: ask `idle` first. */
export async function checkVersion(idle = () => true) {
  try { const r = await fetch('/version.json', { cache: 'no-store' }); if (!r.ok) return; const { v } = await r.json(); if (!v || v === __BUILD__ || !idle()) return; if (sessionStorage.getItem('sb.seen') === v) return; sessionStorage.setItem('sb.seen', v); await window.heal?.(); } catch {}
}
/** The game loaded: forget earlier attempts and tidy the address. */
export function settled() { try { sessionStorage.removeItem('sb.heal'); } catch {} const u = new URL(location.href); if (u.searchParams.has('fresh')) { u.searchParams.delete('fresh'); history.replaceState(null, '', u); } }
