// REVEAL (A0 22 Oct): every animation frame's holds - FLYDIY_HOLDS() (holdRender, rollHold, inGarage, running), BOOT's
// state, the shot busy - the last 900, so the frames at the shot's end say what held them. --pre @...holds_hook.js
(function () {
  var L = window.__HF = [];
  function tick(t) {
    try {
      var H = window.FLYDIY_HOLDS ? window.FLYDIY_HOLDS() : null, B = window.BOOT;
      L.push([Math.round(t), H ? (H.holdRender ? 1 : 0) : -1, H ? (H.rollHold ? 1 : 0) : -1, H ? (H.inGarage ? 1 : 0) : -1, H ? (H.running ? 1 : 0) : -1,
        B ? B.state : '', window.ROLLANIM && ROLLANIM.busy ? (ROLLANIM.busy() ? 1 : 0) : -1]);
      if (L.length > 900) L.shift();
    } catch (e) {}
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
