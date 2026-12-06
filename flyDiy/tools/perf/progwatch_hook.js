// APPROACH (A0 22 Oct): THE PROGRAMS THREE MAKES, FRAME BY FRAME - each new entry of renderer.info.programs (made at a first
// draw: its link waited on in that frame unless something compiled it before) with the frame it came in, its name and the
// head of its cache key; and every frame over 100 ms with what was made in it. --pre @...progwatch_hook.js
(function () {
  var P = window.__PW = { made: [], slow: [], seen: new Set(), n0: -1 }, tl = 0;
  function tick(t) {
    try {
      var R = window.WORLD && WORLD.renderer, L = R && R.info && R.info.programs;
      if (L) {
        var fresh = [];
        for (var i = 0; i < L.length; i++) { var p = L[i]; if (P.seen.has(p)) continue; P.seen.add(p);
          if (P.n0 >= 0) fresh.push([String(p.name || '?'), String(p.cacheKey || '').slice(0, 160)]); }
        if (P.n0 < 0) P.n0 = L.length;   // the programs before the watch began are the boot's
        else if (fresh.length) { for (var k = 0; k < fresh.length; k++) if (P.made.length < 600) P.made.push([Math.round(t), fresh[k][0], fresh[k][1]]); }
        var dt = t - tl;
        if (tl && dt > 100 && P.slow.length < 200) P.slow.push([Math.round(t), Math.round(dt), fresh.length, fresh.map(function (f) { return f[0]; }).join(',')]);
      }
    } catch (e) {}
    tl = t; requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
