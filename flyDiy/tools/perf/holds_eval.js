// REVEAL (A0 22 Oct): the eval beside holds_hook.js - the frames round the shot's end (where inGarage flips), the last
// trip's steps (what ran, how long), the worldUpdate calls the ring hook kept
JSON.stringify((function () {
  var H = window.__HF || [], i = -1;
  for (var k = 1; k < H.length; k++) if (H[k - 1][3] === 1 && H[k][3] === 0) i = k;
  var around = i < 0 ? [] : H.slice(Math.max(0, i - 6), i + 14).map(function (r, j, A) { return r.concat([j ? r[0] - A[j - 1][0] : 0]); });
  var T = window.FLYDIY_TRIPS || [], t = T[T.length - 1];
  return { flipAt: i < 0 ? null : H[i][0], cols: 't holdRender rollHold inGarage running boot shotBusy dt', around: around,
    trip: t ? { kind: t.kind, anim: t.anim, ms: t.ms, steps: (t.steps || []).map(function (s) { return [s.id, s.ran ? 1 : 0, s.why || '', s.ms != null ? Math.round(s.ms) : null]; }) } : null,
    wu: (window.__WU || []).slice(-12) };
})())
