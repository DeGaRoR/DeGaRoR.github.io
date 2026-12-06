// TOWN-200: the ring log (ring_hook.js) and the recorder rows round every frame over 150 ms (their slots), the reveal mark
(() => {
  const F = window.FLIGHT_REC && window.FLIGHT_REC.rec; const out = { ring: window.__RING || null, wu: window.__WU || null, slow: [] };
  const H0 = window.FLIGHT_REC && window.FLIGHT_REC.header ? window.FLIGHT_REC.header() : null, rev = H0 && H0.revealAt ? H0.revealAt : 0;
  if (F && F.row) { const n = F.frame, keep = ['dt', 'work', 'script', 'solver', 'world', 'prem', 'cover', 'fill', 'scene', 'mirror', 'render', 'shadow', 'shader', 'other', 'calls', 'tris', 'phase'];
    for (let f = Math.max(0, n - F.N + 1); f < n; f++) if (F.val(f, 0) > 150 && F.row(f).t >= rev - 500) { const r = F.row(f), o = { f, t: Math.round(r.t) }; for (const k of keep) o[k] = r[k] === r[k] ? Math.round(r[k] * 10) / 10 : null; out.slow.push(o); if (out.slow.length >= 30) break; } }
  const H = window.FLIGHT_REC && window.FLIGHT_REC.header ? window.FLIGHT_REC.header() : null; out.revealAt = H ? H.revealAt : null;
  return out;
})()
