window.__DK_AT = 110000;
// decal_knockout_init.js - THE LIVERY'S COST ON THE GRAPHICS CARD (PERF-LEAD, 29 Nov 2026; the user: "and the liveries cost?").
// Injected before the page (boot_perf --init-file). Once the garage is up and the page has settled (40 s after the boot screen
// goes), the skin's marking slots are switched OFF (aeroskin's shared uDecN to 0: every skin pixel leaves the marking loop at
// once) for 25 s, then back ON; each edge is a flight-recorder event ('decalko', on / off) so tools/perf/decal_cost.py compares
// the GPU's scene pass in the windows before, during and after. Run with ?recgpu=pass:1 (every frame's passes timed).
(function () {
  const t0 = Date.now();
  const tick = () => {
    try {
      const B = window.BOOT, FR = window.FLIGHT_REC, U = typeof aeroDecUniforms === 'function' && window.THREE ? aeroDecUniforms(window.THREE) : null;
      if (!B || B.state !== 'gone' || !FR || !U) { if (Date.now() - t0 < 300000) setTimeout(tick, 500); return; }
      if (!window.__dk) window.__dk = { gone: Date.now() };
      const K = window.__dk, age = Date.now() - K.gone;
      if (!K.off && age > (window.__DK_AT || 40000)) { K.n = U.uDecN.value; U.uDecN.value = 0; K.off = Date.now(); FR.event && FR.event('decalko', 0, { on: false, slots: K.n }); }
      if (K.off && !K.back && Date.now() - K.off > 25000) { U.uDecN.value = K.n; K.back = Date.now(); FR.event && FR.event('decalko', 0, { on: true, slots: K.n }); return; }
    } catch (e) {}
    setTimeout(tick, 250);
  };
  setTimeout(tick, 1000);
})();
// init_longtasks.js - boot_perf --init-file: every long task of the page with its start, and the moment the boot's screen
// is gone, kept in window.__LT for load_matrix_eval.js (PERF-LEAD, 22 Nov: "what does the garage pay in the seconds
// AFTER the reveal" - the row of ?latelinks=bg, whose links run there). A long task is 50 ms or more by the browser's rule.
(() => {
  const L = window.__LT = { tasks: [], reveal: 0 };
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) L.tasks.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch (e) { L.err = String(e && e.message); }
  const t = setInterval(() => { const B = window.BOOT; if (B && B.state === 'gone' && !L.reveal) { L.reveal = performance.now(); clearInterval(t); } }, 100);
})();
