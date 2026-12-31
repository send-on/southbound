// Served in place of a script from an older version: sends an old saved page to the current one, once.
(() => { try { const t = +sessionStorage.getItem('sb.stale') || 0; if (Date.now() - t < 30000) return; sessionStorage.setItem('sb.stale', Date.now()); } catch { if (location.search.includes('fresh=')) return; } location.replace('/?fresh=' + Date.now().toString(36)); })();
