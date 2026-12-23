window.__ws550tab = 2; return (async () => {
  const P = window.PLANE_FICHE, B = window.FICHE_BOARD; if (!P || !B) return { err: 'no PLANE_FICHE / FICHE_BOARD' };
  const n = (window.GARAGE_SPEC && GARAGE_SPEC.name && GARAGE_SPEC.name()) || 'ws550-probe';
  const mem = () => (performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null);
  const m0 = mem(), t0 = performance.now(); let rec = null, err = null;
  try { rec = await P.generate({ name: n, store: false, checkCut: false }); } catch (e) { err = String(e && e.message || e); }
  const ms = Math.round(performance.now() - t0), m1 = mem();
  if (rec) B.show(n, rec);
  await new Promise(r => setTimeout(r, 2500));
  const TAB = +(window.__ws550tab || 0); if (TAB) { const b = [...document.querySelectorAll('#pfBoard .pfTabs button')][TAB]; if (b) b.click(); await new Promise(r => setTimeout(r, 2500)); }
  const el = document.getElementById('pfBoard'), bb = el && el.getBoundingClientRect(), lt = P.lastTime || {};
  return { name: n, err, ms, drawMs: lt.ms, worstTask: lt.worst, heapMB: [m0, m1], pics: rec ? Object.keys(rec.pics || {}) : [], board: el ? { w: Math.round(bb.width), h: Math.round(bb.height), vw: innerWidth, vh: innerHeight, tabs: [...el.querySelectorAll('.pfTabs button')].map(b => b.textContent) } : null };
})();
