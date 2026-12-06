// COMPOSE-ONCE (A0 24 Oct): every PREMISES_GEN.compose of the boot - when, how long, the catalogue's size at the call (the zones'
// memo resets when its key list moves), the options it had (raster, build, pool) and the memo's hits / misses in its answer.
// The first compose runs in the world's own boot, right after the core loads: the hook wraps the API the moment the core
// publishes it (a setter on window.PREMISES_GEN, configurable - the core's own `const` shadows it), a poll as the fallback.
// --pre @...compose_hook.js ; read with compose_eval.js
(function () {
  var L = window.__CMP = [];
  function wrap(G) {
    if (!G || !G.compose || G.__cmpHook) return;
    var f = G.compose;
    G.compose = function (rec, world, o) {
      var t = performance.now(), nCat = -1;
      try { var C = (o && o.catalogue) || (G.collect ? G.collect(window) : null); nCat = C ? (C.entries ? C.entries.size : Object.keys(C).length) : -1; } catch (e) {}
      var O = f.apply(this, arguments), ms = performance.now() - t;
      try { L.push({ t: Math.round(t), ms: Math.round(ms), cat: nCat, raster: !!(o && o.raster), build: !!(o && o.build), pool: !!(o && o.pool), world: (world && world.id) || null,
        memo: O && O.zoneMemo ? O.zoneMemo : null, plots: O && O.records ? O.records.plots.length : null, boot: window.BOOT ? String(window.BOOT.state) : null,
        stack: (new Error().stack || '').split(String.fromCharCode(10)).slice(2, 5).map(function (x) { return x.trim(); }).join(' | ') }); } catch (e) {}
      return O;
    };
    G.__cmpHook = 1;
  }
  try {
    Object.defineProperty(window, 'PREMISES_GEN', { configurable: true, enumerable: true,
      get: function () { return undefined; },
      set: function (v) { wrap(v); Object.defineProperty(window, 'PREMISES_GEN', { value: v, writable: true, configurable: true, enumerable: true }); } });
  } catch (e) {}
  var iv = setInterval(function () { var G = window.PREMISES_GEN; if (G && G.compose) { wrap(G); clearInterval(iv); } }, 5);
})();
