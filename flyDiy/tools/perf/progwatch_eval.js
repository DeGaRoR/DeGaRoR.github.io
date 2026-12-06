// APPROACH (A0 22 Oct): the eval beside progwatch_hook.js - the programs made after the boot (time, name, cache-key head),
// the frames over 100 ms with the programs made in them, and the town's own state at the end
JSON.stringify((function () {
  var P = window.__PW || { made: [], slow: [], n0: -1 }, R = window.WORLD && WORLD.renderer;
  return { boot: P.n0, now: R && R.info && R.info.programs ? R.info.programs.length : null, made: P.made, slow: P.slow,
    revealAt: window.FLIGHT_REC && FLIGHT_REC.rec && FLIGHT_REC.rec.header ? FLIGHT_REC.rec.header().revealAt : null };
})())
