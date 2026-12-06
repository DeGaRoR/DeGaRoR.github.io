// TOWN-200 (A0 22 Oct): the town's rings, frame by frame - each frame where premises.ring()'s rebuild counters move, with the
// frame's dt; the regular 200-217 ms frames every 2-3 s of a town-on flight line up against them (or not). --pre @...ring_hook.js
(function () {
  var log = window.__RING = [], last = null, tl = 0;
  function tick(t) {
    try {
      var W = window.WORLD, PR = W && W.premises, R = PR && PR.ring ? PR.ring() : null;
      if (R && window.BOOT && window.BOOT.state === 'gone') {
        var cur = {}, moved = [];
        for (var k in R) if (R[k] && typeof R[k].rebuilds === 'number') { cur[k] = R[k].rebuilds; if (last && last[k] !== undefined && cur[k] !== last[k]) moved.push(k + '+' + (cur[k] - last[k])); }
        if (moved.length && log.length < 400) log.push([Math.round(t), Math.round(t - tl), moved.join(',')]);
        last = cur;
      }
    } catch (e) {}
    tl = t; requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  // and every WORLD.worldUpdate over 25 ms, in any boot state (the trip's HOLDING frame is not 'gone' yet), the LAST 60 with their
  // caller and the top of their own stack is what the profile names - here only who called and when
  var wu = window.__WU = [];
  var iv = setInterval(function () {
    var W = window.WORLD; if (!W || !W.worldUpdate || W.__wuHook) return;
    var f = W.worldUpdate;
    W.worldUpdate = function () {
      var t = performance.now(), r = f.apply(this, arguments), ms = performance.now() - t;
      if (ms > 25) { wu.push({ t: Math.round(t), ms: Math.round(ms), boot: window.BOOT ? window.BOOT.state : null, stack: (new Error().stack || '').split(String.fromCharCode(10)).slice(2, 6).map(function (x) { return x.trim(); }).join(' | ') }); if (wu.length > 60) wu.shift(); }
      return r;
    };
    W.__wuHook = 1; clearInterval(iv);
  }, 50);
})();
