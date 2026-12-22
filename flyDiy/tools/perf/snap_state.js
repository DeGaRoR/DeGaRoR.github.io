// snap_state.js - read in the page at every still of boot_perf --snap-eval-file (PERF-LEAD, 29 Nov 2026: the black stand-ins).
// What is drawn, what is held, what is still linking, at that moment: the draw guard's held draws (FLYDIY_GUARD.stats), the
// programs three has made that are not yet linked (with their owners from the program recorder when it has them), the garage
// state, the world build's step, the stand cards and the forest's impostor array. One JSON string.
JSON.stringify((() => {
  const R = window.FLYDIY_RENDERER || (window.WORLD && WORLD.renderer), o = { t: Math.round(performance.now()) };
  try { const G = window.FLYDIY_LAB && FLYDIY_LAB.gfS; o.gf = G ? { running: G.running, done: G.done, step: G.step } : null; } catch (e) {}
  try { const D = window.FLYDIY_GUARD; o.guard = D ? { held: D.stats.held, heldNow: D.heldNow, heldGround: D.heldGround, compiles: D.stats.compiles, pend: D.pend ? D.pend.size : null, what: (D.stats.what || []).slice(-12) } : null; } catch (e) { o.guard = 'ERR ' + e.message; }
  try { const ps = R && R.info && R.info.programs ? R.info.programs : [];
    const nr = ps.filter(p => typeof p.isReady === 'function' && !p.isReady());
    o.programs = ps.length; o.linking = nr.length; o.linkingNames = nr.slice(0, 20).map(p => p.name || p.type || p.id); } catch (e) { o.programs = 'ERR ' + e.message; }
  try { o.inGarage = !!document.body.classList.contains('inGarage') || !!(window.FLYDIY_LAB && FLYDIY_LAB.inGarage); } catch (e) {}
  try { const S = window.WORLD && WORLD.standCards; o.stand = S && S.stat ? S.stat() : null; } catch (e) {}
  try { o.ring = window.TREE_FILL && TREE_FILL.ringStat ? TREE_FILL.ringStat() : null; } catch (e) {}
  try { o.farslots = window.FLYDIY_FARSLOTS ? Object.assign({}, FLYDIY_FARSLOTS) : null; } catch (e) {}
  try { const gl = R.getContext(); o.glError = gl.getError(); } catch (e) {}
  try { const W = window.WORLD, F = W && W.farLod; o.farlod = F && F.stats ? Object.assign({}, F.stats) : null; } catch (e) {}
  return o;
})())
