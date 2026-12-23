(() => { const CW = window.COWL_GEN; let pts = null; const o = CW.coolHeads;
  CW.coolHeads = function (R, toCowl) { if (toCowl && R && R.place) { const L = R.place;
      pts = L.ang.map((a, i) => { const s = Math.sin(a), c = Math.cos(a), z = L.zOf(L.stn[i]);
        const f = r => toCowl(s * r, c * r, z).map(v => +v.toFixed(4));
        return { i, tip: f(L.r0 + L.cylLen), mid: f(L.r0 + 0.5 * L.cylLen), base: f(L.r0), headR: +L.headR.toFixed(4) }; }); }
    return o.apply(this, arguments); };
  try { window.CAGE_UI.build(); } finally { CW.coolHeads = o; }
  return { pts, heads: window.CAGE_COOL_HEADS, cut: window.CAGE_COOL_OPEN && window.CAGE_COOL_OPEN.cutouts }; })()
