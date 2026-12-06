// REVEAL-HITCH (21 Oct): WHO CALLS THE WORLD'S UPDATE, AND HOW LONG - every WORLD.worldUpdate call over 25 ms once the boot's screen is gone (the first 40), its
// page time, its ms and the caller's stack (6 frames) - the gate's first world frame spends ~110 ms of worldUpdate with ~37 ms of
// loop: the rest is called from outside the frame loop. rollout_perf --pre @tools/perf/wu_hook.js; read back window.__WU (--eval)
(function () {
  var rec = window.__WU = [];
  var iv = setInterval(function () {
    var W = window.WORLD; if (!W || !W.worldUpdate || W.__wuHook) return;
    var f = W.worldUpdate;
    W.worldUpdate = function () {
      var t = performance.now(), r = f.apply(this, arguments), ms = performance.now() - t;
      if (ms > 25 && rec.length < 40 && window.BOOT && window.BOOT.state === 'gone') rec.push({ t: Math.round(t), ms: Math.round(ms), boot: window.BOOT ? window.BOOT.state : null, stack: (new Error().stack || '').split('\n').slice(2, 8).map(function (s) { return s.trim(); }).join(' | ') });
      return r;
    };
    W.__wuHook = 1; clearInterval(iv);
  }, 50);
})();
