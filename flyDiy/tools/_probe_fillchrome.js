// _probe_fillchrome.js - TREE-ROWS Chrome proof (A0 21 Dec): evaluated IN THE GAME PAGE by tools/bench_eval.js, never committed to the game.
// The page rolled out to HOME's stand (the garage's Go), then every frame until the forest fill has been quiet 120 frames (or 9000 frames):
// TREE_FILL.stat() - the game's own counters (gens = chunk parts built, walkMs = their walk's ms on Chrome's clock, buildMs, maxMs, frameMax).
// Returns JSON: at the stand's opening, at frames 120-140 after it (FRAMECOST's stand window), at the fill's first quiet frame, and the
// walk ms a chunk part over the fill's whole run after the stand opened (walkMs / gens, deltas) - branch vs base, run on each build.
(async () => {
  const w = ms => new Promise(r => setTimeout(r, ms)), raf = () => new Promise(r => requestAnimationFrame(() => r()));
  for (let i = 0; i < 1800 && !(window.BOOT && BOOT.state === 'gone' && document.getElementById('bGo')); i++) await w(500);
  await w(3000);
  const go = document.getElementById('bGo'); if (!go) return JSON.stringify({ err: 'no Go button' });
  go.click();
  const done = () => { const T = window.FLYDIY_TRIPS, t = T && T[T.length - 1]; return !!(t && t.kind === 'rollout' && t.done && BOOT.state === 'gone'); };
  for (let i = 0; i < 2400 && !done(); i++) await w(500);
  if (!done()) return JSON.stringify({ err: 'roll-out never ended' });
  const TF = window.TREE_FILL, st = () => { const s = TF.stat(); return { busy: s.busy, queued: s.queued, live: s.live, gens: s.gens, walkMs: +(+s.walkMs).toFixed(2), buildMs: +(+s.buildMs).toFixed(2), maxMs: +(+s.maxMs).toFixed(2), frameMax: +(+s.frameMax).toFixed(2), frameMs: s.frameMs === undefined ? null : +(+s.frameMs).toFixed(3) }; };
  const open = st(), t0 = performance.now(), win = [], fms = []; let quietAt = null, quiet = 0, f = 0, prev = open;
  for (; f < 9000; f++) {
    await raf(); const s = st();
    if (f >= 120 && f <= 140) win.push({ f, busy: s.busy, queued: s.queued, dWalk: +(s.walkMs - prev.walkMs).toFixed(3), frameMs: s.frameMs });
    if (s.busy) { quiet = 0; if (s.frameMs !== null) fms.push(s.frameMs); } else { if (quietAt === null) quietAt = { f, s: +((performance.now() - t0) / 1000).toFixed(2), stat: s }; if (++quiet >= 120) break; }
    prev = s;
  }
  const end = st(), dG = end.gens - open.gens, dW = end.walkMs - open.walkMs, q = (a, p) => { const b = a.slice().sort((x, y) => x - y); return b.length ? +b[Math.min(b.length - 1, Math.floor(p * b.length))].toFixed(3) : null; };
  return JSON.stringify({ build: window.FLYDIY_BUILD, preset: window.GFX && GFX.get().preset, open, quietAt, end, frames: f,
    afterOpen: { gens: dG, walkMs: +dW.toFixed(2), walkMsPerGen: dG ? +(dW / dG).toFixed(4) : null }, whole: { gens: end.gens, walkMsPerGen: end.gens ? +(end.walkMs / end.gens).toFixed(4) : null },
    fillFrameMs: { n: fms.length, p50: q(fms, 0.5), p95: q(fms, 0.95), max: q(fms, 1) }, standWindow: win });
})()
