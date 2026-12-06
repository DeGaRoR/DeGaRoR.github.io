// REVEAL-FLASH (A0 21 Oct): every frame-catcher event in full - the state it was drawn with and, under flydiy.rec.catch='shots',
// its 64 x 36 picture (a JPEG data URL) - and the recorder's reveal mark; rollout_perf --eval @tools/perf/catch_full_eval.js
(() => {
  const R = window.FLIGHT_REC && window.FLIGHT_REC.rec, ev = (R && (R.events || (R.rec && R.rec.events))) || [];
  const H = window.FLIGHT_REC && window.FLIGHT_REC.header ? window.FLIGHT_REC.header() : null;
  return { catches: ev.filter(e => e[1] === 'catch').map(e => Object.assign({ t: e[0] }, e[3] || {})),
    reveal: ev.filter(e => /reveal/.test(String(e[1]))).slice(0, 3), revealAt: H && H.revealAt !== undefined ? H.revealAt : null,
    gfx: window.GFX && window.GFX.get ? window.GFX.get() : null };
})()
