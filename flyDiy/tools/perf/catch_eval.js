// DEPART-HITCH: the run's frame-catcher events (post_fx G1357) and its summary - rollout_perf --eval @tools/perf/catch_eval.js
(() => {
  const R = window.FLIGHT_REC && window.FLIGHT_REC.rec, ev = (R && (R.events || (R.rec && R.rec.events))) || [];
  const P = window.POST_FX && window.POST_FX.catcher;
  return { catches: ev.filter(e => e[1] === 'catch').map(e => { const d = e[3] || {}; return { t: e[0], why: d.why, f: d.f, mean: d.mean, prev: d.prev, next: d.next, sky: d.sky, eyeK: d.eyeK, camY: d.camY, jpeg: !!d.jpeg }; }),
    catcher: P && P.summary ? P.summary() : null, shotsPref: (() => { try { return localStorage.getItem('flydiy.rec.catch'); } catch (e) { return 'n/a'; } })() };
})()
