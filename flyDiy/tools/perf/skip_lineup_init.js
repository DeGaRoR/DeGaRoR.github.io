// skip_lineup_init.js - boot_perf --init-file (PERF-LEAD, 29 Nov 2026): once the roll-out screen has lifted, press "Skip to
// line-up" (#bSkip) the first time it shows, so an autopilot departure is airborne in seconds rather than after a minute's taxi
// (the far terrain's proof wants stills of the climb past the hills). One press; the press is a flight-recorder event.
(function () {
  const t0 = Date.now();
  const tick = () => {
    try {
      const B = window.BOOT, b = document.getElementById('bSkip');
      if (B && B.set === 'rollout' && B.state === 'gone' && b && !b.hidden && b.offsetParent) {
        b.click(); if (window.FLIGHT_REC && FLIGHT_REC.event) FLIGHT_REC.event('rigskip', 0, { t: Math.round(performance.now()) }); return;
      }
    } catch (e) {}
    if (Date.now() - t0 < 600000) setTimeout(tick, 400);
  };
  setTimeout(tick, 1000);
})();
