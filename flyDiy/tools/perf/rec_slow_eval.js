// REVEAL-HITCH: the flight recorder's rows round every frame over 90 ms (its slots: script, solver, world, prem, cover, fill, scene,
// hud, mirror, render, shadow, shader, other - what the frame's ms went to) and the worldUpdate hook's records after the boot
(() => {
  const F = window.FLIGHT_REC && window.FLIGHT_REC.rec; if (!F || !F.row) return { err: 'no recorder' };
  const n = F.frame, N = F.N, out = [], keep = ['dt', 'work', 'script', 'solver', 'world', 'prem', 'cover', 'fill', 'scene', 'hud', 'mirror', 'render', 'shadow', 'shader', 'other', 'calls', 'phase'];
  const pick = f => { const r = F.row(f), o = { f, t: Math.round(r.t) }; for (const k of keep) o[k] = r[k] === r[k] ? Math.round(r[k] * 10) / 10 : null; return o; };
  for (let f = Math.max(0, n - N + 1); f < n; f++) { if (F.val(f, 0) > 90) { for (let g = Math.max(0, f - 1); g <= Math.min(n - 1, f + 1); g++) out.push(pick(g)); } }
  return { frames: n, slow: out.slice(0, 30), wu: (window.__WU || []).filter(w => w.boot === 'gone').slice(0, 12) };
})()
