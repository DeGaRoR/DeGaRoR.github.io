// perf_charts.js - PERF_CHARTS (WS-547, the user 23 Dec: "add them to the fiche graphics, do a new page ... Keep these
// graphs ready, because I plan to reuse them in the garage at some point ... Try to issue the typical graphs used in
// aviation"). The aviation charts as SVG STRINGS: the data in (66d genPerfCharts, 66c genFicheCooling), a box and a
// palette in, an svg fragment out - no DOM, no ids, no state, so the fiche's Performance and Cooling pages, the phone's
// column and (later) the garage draw the same chart from the same call, and node draws it too (GATE FICHEPERF).
//
// THE API (every chart: (data, box { x, y, w, h }, palette, opts) -> svg fragment string)
//   PERF_CHARTS.power(perf, box, P, o)   power required and available against airspeed, sea level solid and the second
//                                        height dashed; the stall, the back side (slower than minimum power), Vy's excess
//                                        power, the top speed where the curves cross
//   PERF_CHARTS.climb(perf, box, P, o)   rate of climb against airspeed at both heights; Vy at the top of the curve, Vx
//                                        where the line from the origin touches it (the steepest climb)
//   PERF_CHARTS.engine(perf, box, P, o)  full-throttle power against engine rpm (the game's law: torque flat with rpm),
//                                        the same at the second height, the operating points (standing, Vy, top speed);
//                                        torque as a second line for an electric motor or a turbine
//   PERF_CHARTS.thrust(perf, box, P, o)  the propeller's full-throttle thrust and the drag against airspeed
//   PERF_CHARTS.table(perf, box, P, o)   the handbook's table by height, and the ceilings
//   PERF_CHARTS.polar(perf, box, P, o)   a glider's speed polar: the sink against airspeed, best glide, minimum sink
//   PERF_CHARTS.cool(cooling, box, P, o) the heat balance by phase: each phase's air margin against the pass and warn
//                                        lines, what limits it, and the oil against its red line
//   PERF_CHARTS.headline(perf)           -> { title, sub } the page's words
//   PERF_CHARTS.caveat                   the model's caveat, printed under every chart set
// The palette is FICHE_KIT.palette's: { paper, ink, dim, faint, line, acc, dark } (plus optional ok / warn / bad).
// o.sz scales the text (1 = the desktop sheet's 12.5 px), o.units 'metric' (km/h, m/s, kW, m; the fiche's) - one set.
'use strict';
(function (root) {
  const V = 1;
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const f1 = x => (+x).toFixed(1), r0 = x => String(Math.round(x)), r1 = x => (Math.round(x * 10) / 10).toFixed(1);
  const kmh = v => v * 3.6, fpm = v => v * 196.85;
  const caveat = 'The game\'s own model: at a throttle setting the engine\'s torque is flat with rpm, so its power rises ' +
    'with rpm in a straight line; makers\' part-throttle curves are not in the data. Level flight, standard day, design gross.';
  // ---- the drawing kit ------------------------------------------------------------------------------------------------
  function kit(P, o) {
    const k = (o && o.sz) || 1;
    const T = (x, y, s, q) => { q = q || {}; return `<text x="${f1(x)}" y="${f1(y)}" font-size="${f1((q.sz || 12.5) * k)}" fill="${q.c || P.ink}"` +
      (q.w ? ` font-weight="${q.w}"` : '') + (q.a ? ` text-anchor="${q.a}"` : '') + (q.ls ? ` letter-spacing="${q.ls}"` : '') + `>${esc(s)}</text>`; };
    const L = (x1, y1, x2, y2, c, w, d) => `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${c}" stroke-width="${w || 1}"` +
      (d ? ` stroke-dasharray="${d}"` : '') + ' stroke-linecap="round"/>';
    const tw = (s, sz, w) => String(s).length * (sz || 12.5) * k * ((w || 400) >= 600 ? 0.585 : 0.55);
    const dot = (x, y, r, c, hollow) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${hollow ? P.paper : c}" stroke="${c}" stroke-width="${hollow ? 1.8 : 0}"/>`;
    return { k, T, L, tw, dot };
  }
  // a nice step for n ticks over a range: 1, 2, 2.5, 5 x 10^k
  function niceStep(range, n) {
    const raw = range / Math.max(1, n), p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
    return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
  }
  // the plot frame: margins for the title and the axes' labels, the scales, the grid
  function frame(K, P, box, xr, yr, q) {
    const lgW = (q.legend || []).reduce((a, l) => a + 30 + K.tw(l[2], 11), 0), tW = q.title ? K.tw(q.title.toUpperCase(), 11, 600) + 1.2 * q.title.length : 0;
    const lgOwn = lgW > 0 && (!q.title || tW + lgW + 24 > box.w), top = (q.title ? 26 * K.k : 8) + (lgOwn ? 18 * K.k : 0), left = (q.yw != null ? q.yw : 44) * K.k, right = (q.right || 10) * K.k, bottom = 30 * K.k;
    const x0 = box.x + left, x1 = box.x + box.w - right, y0 = box.y + top, y1 = box.y + box.h - bottom;
    const X = v => x0 + (x1 - x0) * (v - xr[0]) / (xr[1] - xr[0]), Y = v => y1 - (y1 - y0) * (v - yr[0]) / (yr[1] - yr[0]);
    const s = [];
    if (q.title) s.push(K.T(box.x, box.y + 13 * K.k, q.title.toUpperCase(), { sz: 11, c: P.faint, w: 600, ls: 1.2 }));
    if (lgW > 0) { let lx = box.x + box.w - lgW; const ly = box.y + (q.title ? 13 : 4) * K.k + (lgOwn ? (q.title ? 18 : 10) * K.k : 0);
      if (lgOwn) lx = Math.max(box.x, x0 - 0);
      for (const [c, d, t] of q.legend) { s.push(K.L(lx, ly - 4, lx + 22, ly - 4, c, d ? 1.6 : 2.4, d) + K.T(lx + 27, ly, t, { sz: 11, c: P.dim })); lx += 30 + K.tw(t, 11); } }
    const xs = q.xStep || niceStep(xr[1] - xr[0], q.xN || 6), ys = q.yStep || niceStep(yr[1] - yr[0], q.yN || 4);
    for (let v = Math.ceil(xr[0] / xs - 1e-9) * xs; v <= xr[1] + 1e-9; v += xs) {
      s.push(K.L(X(v), y0, X(v), y1, P.line, 0.7));
      s.push(K.T(X(v), y1 + 15 * K.k, q.xFmt ? q.xFmt(v) : r0(v), { sz: 10.5, c: P.dim, a: 'middle' }));
    }
    for (let v = Math.ceil(yr[0] / ys - 1e-9) * ys; v <= yr[1] + 1e-9; v += ys) {
      s.push(K.L(x0, Y(v), x1, Y(v), Math.abs(v) < 1e-9 ? P.dim : P.line, Math.abs(v) < 1e-9 ? 1 : 0.7));
      s.push(K.T(x0 - 6, Y(v) + 4, q.yFmt ? q.yFmt(v) : (ys < 1 ? r1(v) : r0(v)), { sz: 10.5, c: P.dim, a: 'end' }));
    }
    if (q.xLab) s.push(K.T(x1, y1 + 27 * K.k, q.xLab, { sz: 10.5, c: P.faint, a: 'end' }));
    if (q.yLab) s.push(`<text transform="translate(${f1(box.x + 9 * K.k)} ${f1((y0 + y1) / 2)}) rotate(-90)" font-size="${f1(10.5 * K.k)}" fill="${P.faint}" text-anchor="middle">${esc(q.yLab)}</text>`);
    return { X, Y, x0, x1, y0, y1, xr, yr, svg: s.join('') };
  }
  // a polyline kept inside [ylo, yhi] (cut where it leaves, the crossing interpolated) - no clip path, so no ids
  function line(pts0, F, c, w, d, ylo, yhi) {
    const segs = []; let cur = [], pts = [];
    const xa = F.xr ? F.xr[0] : -Infinity, xb = F.xr ? F.xr[1] : Infinity;
    for (let i = 0; i < pts0.length; i++) { const p = pts0[i], q = pts0[i - 1];
      if (q && (q[0] < xa) !== (p[0] < xa)) { const t = (xa - q[0]) / (p[0] - q[0]); pts.push([xa, q[1] + (p[1] - q[1]) * t]); }
      if (q && (q[0] > xb) !== (p[0] > xb)) { const t = (xb - q[0]) / (p[0] - q[0]); pts.push([xb, q[1] + (p[1] - q[1]) * t]); }
      if (p[0] >= xa && p[0] <= xb) pts.push(p); }
    const lo = ylo == null ? -Infinity : ylo, hi = yhi == null ? Infinity : yhi;
    for (let i = 0; i < pts.length; i++) {
      const [x, y] = pts[i], inside = y >= lo && y <= hi;
      if (i > 0) { const [xp, yp] = pts[i - 1], wasIn = yp >= lo && yp <= hi;
        if (inside !== wasIn) { const yb = (inside ? yp : y) > hi ? hi : lo, t = (yb - yp) / (y - yp); cur.push([xp + (x - xp) * t, yb]);
          if (!inside) { segs.push(cur); cur = []; } } }
      if (inside) cur.push([x, y]);
    }
    if (cur.length) segs.push(cur);
    return segs.filter(sg => sg.length > 1).map(sg => `<polyline points="${sg.map(p => f1(F.X(p[0])) + ',' + f1(F.Y(p[1]))).join(' ')}" fill="none" stroke="${c}" stroke-width="${w}"` +
      (d ? ` stroke-dasharray="${d}"` : '') + ' stroke-linejoin="round" stroke-linecap="round"/>').join('');
  }
  // labels along the top of a plot, one per vertical mark, stacked down where they would touch
  function topLabels(K, F, items, P) {
    const placed = [], s = [];
    for (const it of items.slice().sort((a, b) => a.x - b.x)) {
      const x = F.X(it.x), w = K.tw(it.text, 11), a = x + w + 4 > F.x1 ? 'end' : 'start', xa = a === 'end' ? x - w - 3 : x + 3;
      let row = 0; while (placed.some(p => p.row === row && xa < p.x1 + 6 && xa + w > p.x0 - 6)) row++;
      placed.push({ row, x0: xa, x1: xa + w });
      const y = F.y0 + (12 + 13 * row) * K.k;
      s.push(K.T(a === 'end' ? x - 3 : x + 3, y, it.text, { sz: 11, c: it.c || P.dim, a, w: it.w }));
    }
    return s.join('');
  }
  // a list of notes in a corner of the plot ('br' bottom right, 'bl' bottom left): [marker 'dot' | 'ring' | 'line' | null, colour, text, bold]
  function notes(K, F, P, corner, list, y0) {
    const s = [], lh = 14 * K.k, n = list.length, right = corner === 'br';
    const yb = (y0 != null ? y0 : F.y1 - 8 * K.k) - (n - 1) * lh;
    list.forEach(([mk, c, t, b], i) => { const y = yb + i * lh, w = K.tw(t, 11, b ? 600 : 400), xt = right ? F.x1 - 6 - w : F.x0 + 22 * K.k, xm = xt - 12 * K.k;
      if (mk === 'dot') s.push(K.dot(xm, y - 4, 3.5, c)); else if (mk === 'ring') s.push(K.dot(xm, y - 4, 3.5, c, true)); else if (mk === 'line') s.push(K.L(xm - 6, y - 4, xm + 6, y - 4, c, 1.4, '3 3'));
      s.push(K.T(xt, y, t, { sz: 11, c: b ? P.ink : P.dim, w: b ? 600 : null })); });
    return s.join('');
  }
  // the words a chart's corner carries, [marker, colour, text, bold] - noteList.power / .climb (the phone's column prints
  // them under its chart, the chart drawn with o.notes false)
  const noteList = {
    power(perf, P) { const M = perf.marks || {}, sl = rows(perf, 'sl'), nt = [];
      if (M.Vy && sl.length) { const r = sl.reduce((b, q) => (Math.abs(q[0] - M.Vy) < Math.abs(b[0] - M.Vy) ? q : b)); nt.push([null, P.ink, 'Vy ' + r0(kmh(M.Vy)) + ' km/h · ' + r0(r[2] - r[1]) + ' kW spare to climb with', true]); }
      if (M.Vmp) nt.push([null, P.dim, 'slower than ' + r0(kmh(M.Vmp)) + ': the back side, more power for less speed']);
      if (M.VmaxAlt) nt.push(['ring', P.acc, 'top speed at ' + altLab(perf) + ': ' + r0(kmh(M.VmaxAlt)) + ' km/h']);
      return nt; },
    climb(perf, P) { const M = perf.marks || {}, nt = [];
      if (M.Vy && M.roc != null) nt.push(['dot', P.acc, 'Vy, best rate: ' + r1(M.roc) + ' m/s (' + r0(fpm(M.roc)) + ' ft/min) at ' + r0(kmh(M.Vy)) + ' km/h', true]);
      if (M.Vx && M.gradX > 0) nt.push(['dot', P.ink, 'Vx, steepest: ' + r1(100 * M.gradX) + ' % at ' + r0(kmh(M.Vx)) + ' km/h (the line from the origin)']);
      if (M.VyAlt && M.rocAlt != null) nt.push(['ring', P.acc, 'at ' + altLab(perf) + ': ' + r1(M.rocAlt) + ' m/s at ' + r0(kmh(M.VyAlt)) + ' km/h']);
      return nt; } };
  const col = (P, k) => P[k] || ({ ok: P.dark ? '#a3c96f' : '#4e7d3a', warn: P.dark ? '#e0a070' : '#c58a2b', bad: P.dark ? '#ec6f49' : '#b8432f' })[k];
  // the rows of a height, as numbers: [V m/s, Preq kW, Pav kW, roc m/s, D N, T N]
  const rows = (perf, k) => (perf[k] || []).filter(r => r.every(Number.isFinite));
  const span = (vals, pad) => { const lo = Math.min(...vals), hi = Math.max(...vals), d = (hi - lo) || 1; return [lo - d * (pad || 0), hi + d * (pad || 0)]; };
  const vRange = perf => { const M = perf.marks || {}, all = rows(perf, 'sl').concat(rows(perf, 'alt')).map(r => kmh(r[0])).concat(M.Vs ? [kmh(M.Vs) * 0.97] : []);
    const top = M.Vmax ? Math.min(Math.max(...all), kmh(Math.max(M.Vmax, M.VmaxAlt || 0)) * 1.3) : Math.max(...all);
    const st = niceStep(top - Math.min(...all), 6); return [Math.floor(Math.min(...all) / st) * st, Math.ceil(top / st) * st]; };
  // a chart's title: o.title, or its own; o.title false: none (the phone's column prints its own label)
  const wrapW = (t, w, K, sz) => { const out = []; let a = ''; for (const x of String(t).split(' ')) { const b = a ? a + ' ' + x : x; if (a && K.tw(b, sz) > w) { out.push(a); a = x; } else a = b; } if (a) out.push(a); return out; };
  const ttl = (o, d) => (o && o.title === false ? null : (o && o.title) || d);
  const altLab = perf => (perf.altM >= 1000 ? (perf.altM / 1000).toLocaleString('en-US') + ',000' : r0(perf.altM)) + ' m';

  // ---- POWER REQUIRED AND AVAILABLE ------------------------------------------------------------------------------------
  function power(perf, box, P, o) {
    const K = kit(P, o), sl = rows(perf, 'sl'), hi = rows(perf, 'alt'), M = perf.marks || {};
    if (!sl.length) return '';
    const pavMax = Math.max(...sl.map(r => r[2]), 1), yTop = Math.ceil(pavMax * 1.25 / niceStep(pavMax * 1.25, 4)) * niceStep(pavMax * 1.25, 4);
    const xr = vRange(perf), F = frame(K, P, box, xr, [0, yTop], { title: ttl(o, 'Power required and available'), xLab: 'airspeed, km/h (true)', yLab: 'power, kW',
      legend: [[P.acc, null, 'available'], [P.ink, null, 'required'], [P.dim, '6 4', 'at ' + altLab(perf)]] });
    const s = [F.svg];
    // the back side: slower than minimum power, more power for less speed
    if (M.Vmp) { const xa = F.X(Math.max(xr[0], kmh(sl[0][0]))), xb = F.X(kmh(M.Vmp));
      s.push(`<rect x="${f1(xa)}" y="${f1(F.y0)}" width="${f1(Math.max(0, xb - xa))}" height="${f1(F.y1 - F.y0)}" fill="${P.ink}" fill-opacity="${P.dark ? 0.07 : 0.05}"/>`);
    }
    const pts = (R, j) => R.map(r => [kmh(r[0]), r[j]]);
    s.push(line(pts(hi, 1), F, P.ink, 1.6, '6 4', 0, yTop) + line(pts(hi, 2), F, P.acc, 1.6, '6 4', 0, yTop));
    s.push(line(pts(sl, 1), F, P.ink, 2.4, null, 0, yTop) + line(pts(sl, 2), F, P.acc, 2.4, null, 0, yTop));
    // Vy: the widest gap, the excess power drawn between the curves
    const labs = [];
    if (M.Vs && kmh(M.Vs) > xr[0]) { s.push(K.L(F.X(kmh(M.Vs)), F.y0, F.X(kmh(M.Vs)), F.y1, P.faint, 0.9, '3 4')); labs.push({ x: kmh(M.Vs), text: 'stall ' + r0(kmh(M.Vs)) }); }
    if (M.Vmp) { s.push(K.L(F.X(kmh(M.Vmp)), F.y0, F.X(kmh(M.Vmp)), F.y1, P.faint, 0.9, '3 4')); labs.push({ x: kmh(M.Vmp), text: 'min power' }); }
    if (M.Vy) { const r = sl.reduce((b, q) => (Math.abs(q[0] - M.Vy) < Math.abs(b[0] - M.Vy) ? q : b)), x = F.X(kmh(r[0]));
      s.push(K.L(x, F.Y(r[1]), x, F.Y(r[2]), P.acc, 1.4) + K.dot(x, F.Y(r[1]), 3, P.ink) + K.dot(x, F.Y(r[2]), 3, P.acc));
      s.push(K.T(x, F.Y(r[2]) - 10, 'Vy', { sz: 11.5, w: 600, a: 'middle' })); }
    if (M.Vmax) { const x = kmh(M.Vmax), r = sl.reduce((b, q) => (Math.abs(q[0] - M.Vmax) < Math.abs(b[0] - M.Vmax) ? q : b));
      s.push(K.L(F.X(x), F.y0 + 4, F.X(x), F.Y(r[2]), P.faint, 0.9, '3 4') + K.dot(F.X(x), F.Y(r[2]), 4.5, P.acc)); labs.push({ x, text: 'top speed ' + r0(x), c: P.ink, w: 600 }); }
    if (M.VmaxAlt) { const x = kmh(M.VmaxAlt), r = hi.reduce((b, q) => (Math.abs(q[0] - M.VmaxAlt) < Math.abs(b[0] - M.VmaxAlt) ? q : b));
      s.push(K.dot(F.X(x), F.Y(r[2]), 4, P.acc, true)); }
    s.push(topLabels(K, F, labs, P));
    if (!o || o.notes !== false) s.push(notes(K, F, P, 'br', noteList.power(perf, P)));
    return s.join('');
  }

  // ---- RATE OF CLIMB ----------------------------------------------------------------------------------------------------
  function climb(perf, box, P, o) {
    const K = kit(P, o), sl = rows(perf, 'sl'), hi = rows(perf, 'alt'), M = perf.marks || {};
    if (!sl.length) return '';
    const top = Math.max(...sl.map(r => r[3]), 0.5), st = niceStep(top * 1.2, 4), yTop = Math.ceil(top * 1.2 / st) * st, yLo = (o && o.notes === false ? -0.6 : -1.6) * st;
    const xr = vRange(perf), F = frame(K, P, box, xr, [yLo, yTop], { title: ttl(o, 'Rate of climb'), xLab: 'airspeed, km/h (true)', yLab: 'climb, m/s', yStep: st,
      legend: [[P.acc, null, 'sea level'], [P.acc, '6 4', altLab(perf)]] });
    const s = [F.svg], pts = R => R.map(r => [kmh(r[0]), r[3]]);
    s.push(line(pts(hi), F, P.acc, 1.6, '6 4', yLo, yTop) + line(pts(sl), F, P.acc, 2.4, null, yLo, yTop));
    // Vx: the line from the origin that touches the curve (the steepest climb: the largest climb per metre forward)
    if (M.Vx && M.gradX > 0) {
      const g = M.gradX / 3.6, xe = Math.min(xr[1], kmh(M.Vx) * 1.5), xs = Math.max(xr[0], 0);
      s.push(line([[xs, g * xs], [xe, g * xe]], F, P.dim, 1.1, '4 4', yLo, yTop));
      const r = sl.reduce((b, q) => (Math.abs(q[0] - M.Vx) < Math.abs(b[0] - M.Vx) ? q : b));
      s.push(K.dot(F.X(kmh(r[0])), F.Y(r[3]), 3.5, P.ink));
      s.push(K.T(F.X(kmh(r[0])) - 7, F.Y(r[3]) - 7, 'Vx', { sz: 11.5, w: 600, a: 'end' }));
    }
    if (M.Vy && M.roc != null) { const x = F.X(kmh(M.Vy)), y = F.Y(M.roc);
      s.push(K.dot(x, y, 4.5, P.acc) + K.T(x, y - 10, 'Vy', { sz: 11.5, w: 600, a: 'middle' })); }
    if (M.VyAlt && M.rocAlt != null) { const r = hi.reduce((b, q) => (Math.abs(q[0] - M.VyAlt) < Math.abs(b[0] - M.VyAlt) ? q : b)), x = F.X(kmh(r[0])), y = F.Y(M.rocAlt);
      s.push(K.dot(x, y, 4, P.acc, true)); }
    if (!o || o.notes !== false) s.push(notes(K, F, P, 'bl', noteList.climb(perf, P)));
    return s.join('');
  }

  // ---- THE ENGINE: POWER AGAINST RPM ---------------------------------------------------------------------------------------
  function engine(perf, box, P, o) {
    const K = kit(P, o), E = perf.engine;
    if (!E || !E.curve || !E.curve.length) return '';
    const n0 = E.curve[0][0], n1 = E.curve[E.curve.length - 1][0], kW = E.kW, tq = E.aspiration === 'electric' || E.aspiration === 'turbine';
    const yTop = Math.ceil(kW * 1.15 / niceStep(kW * 1.15, 4)) * niceStep(kW * 1.15, 4);
    const xs = niceStep(n1 - n0, 5), xr = [Math.floor(n0 / xs) * xs, Math.ceil(n1 / xs) * xs];
    const F = frame(K, P, box, xr, [0, yTop], { title: ttl(o, 'The engine at full throttle' + (E.nEng > 1 ? ' (each)' : '')),
      xLab: 'engine rpm', yLab: 'power, kW', xStep: xs, right: tq ? 44 : 10,
      legend: E.pkAlt > 0 && E.pkAlt < 0.999 ? [[P.acc, null, 'sea level'], [P.acc, '6 4', altLab(perf)]] : null });
    const s = [F.svg];
    s.push(line(E.curve.map(c => [c[0], c[1]]), F, P.acc, 2.4, null, 0, yTop));
    if (E.pkAlt > 0 && E.pkAlt < 0.999) s.push(line(E.curve.map(c => [c[0], c[1] * E.pkAlt]), F, P.acc, 1.4, '6 4', 0, yTop));
    s.push(K.T(F.X(n1) - 4, F.Y(kW) - 8, r0(kW) + ' kW at ' + r0(E.rpm) + ' rpm', { sz: 11.5, w: 600, a: 'end' }));
    // torque, where it is the motor's story (an electric motor, a turbine): its own axis on the right, flat by the law
    if (tq && E.Nm > 0) { const tTop = E.Nm / 0.93, YT = v => F.y1 - (F.y1 - F.y0) * v / tTop;
      s.push(K.L(F.x0, YT(E.Nm), F.x1, YT(E.Nm), P.ink, 1.4, '2 4') + K.T(F.x1 + 6, YT(E.Nm) + 4, r0(E.Nm) + ' N·m', { sz: 10.5, c: P.dim }));
      s.push(K.T(F.x0 + 6, YT(E.Nm) + 14 * K.k, 'torque, flat with rpm (the game\'s law)', { sz: 10.5, c: P.dim })); }
    // the operating points: where the propeller lets the engine turn
    const ops = [['static', 'standing'], ['climb', 'at Vy'], ['top', 'top speed']].filter(([k]) => E.ops && E.ops[k]);
    ops.forEach(([k, nm], i) => { const op = E.ops[k], x = F.X(op.rpm), y = F.Y(op.kW), same = ops.slice(0, i).some(([k2]) => Math.abs(E.ops[k2].rpm - op.rpm) < 1);
      s.push(K.dot(x, y, 4, P.ink) + (same ? '' : K.T(x, y + 17 * K.k, String(i + 1), { sz: 10.5, w: 600, a: 'middle' })));
      s.push(K.T(F.x1 - 4, F.y1 - (8 + 14 * (ops.length - 1 - i)) * K.k, (i + 1) + '  ' + nm + ' · ' + r0(op.rpm) + ' rpm · ' + r0(op.kW) + ' kW, ' + r0(op.pct) + ' %', { sz: 10.5, c: P.dim, a: 'end' })); });
    if (E.cs) s.push(K.T(F.x0 + 6, F.y0 + 12 * K.k, 'a governed propeller: it holds ' + r0(E.rpm) + ' rpm', { sz: 10.5, c: P.dim }));
    return s.join('');
  }

  // ---- THRUST AND DRAG ---------------------------------------------------------------------------------------------------
  function thrust(perf, box, P, o) {
    const K = kit(P, o), sl = rows(perf, 'sl'), Tc = (perf.thrust && perf.thrust.curve) || [], M = perf.marks || {};
    if (!sl.length || !Tc.length) return '';
    const tMax = Math.max(...Tc.map(c => c[1])) / 1000, st = niceStep(tMax * 1.15, 4), yTop = Math.ceil(tMax * 1.15 / st) * st;
    const vMax = vRange(perf)[1], xs = niceStep(vMax, 5), xr = [0, vMax];
    const F = frame(K, P, box, xr, [0, yTop], { title: ttl(o, 'Thrust and drag'), xLab: 'airspeed, km/h', yLab: 'force, kN',
      legend: [[P.acc, null, 'thrust, full throttle'], [P.ink, null, 'drag']], xStep: xs, yStep: st, yFmt: v => (st < 1 ? r1(v) : r0(v)) });
    const s = [F.svg];
    s.push(line(Tc.map(c => [kmh(c[0]), c[1] / 1000]), F, P.acc, 2.4, null, 0, yTop));
    s.push(line(sl.map(r => [kmh(r[0]), r[4] / 1000]), F, P.ink, 2.4, null, 0, yTop));
    s.push(K.dot(F.X(0), F.Y(Tc[0][1] / 1000), 4, P.acc) + K.T(F.X(0) + 8, F.Y(Tc[0][1] / 1000) + 18 * K.k, 'standing ' + r1(Tc[0][1] / 1000) + ' kN', { sz: 11, w: 600 }));
    if (M.Vmax) { const r = sl.reduce((b, q) => (Math.abs(q[0] - M.Vmax) < Math.abs(b[0] - M.Vmax) ? q : b));
      const xm = F.X(kmh(M.Vmax)), ym = F.Y(r[4] / 1000);
      s.push(K.L(xm, ym + 6, xm, F.y1 - 18 * K.k, P.faint, 0.9, '3 4') + K.dot(xm, ym, 4.5, P.ink) + K.T(xm, F.y1 - 6 * K.k, 'they meet: top speed ' + r0(kmh(M.Vmax)) + ' km/h', { sz: 11, a: 'middle' })); }
    return s.join('');
  }

  // ---- THE TABLE BY HEIGHT -----------------------------------------------------------------------------------------------
  function table(perf, box, P, o) {
    const K = kit(P, o), Tb = perf.table || [];
    if (!Tb.length) return '';
    const s = [K.T(box.x, box.y + 13 * K.k, (ttl(o, 'By height, full throttle') || '').toUpperCase(), { sz: 11, c: P.faint, w: 600, ls: 1.2 })];
    const cols = [['height', 0, 'start'], ['top speed', 0.36, 'end'], ['rpm', 0.52, 'end'], ['power', 0.66, 'end'], ['best climb', 0.88, 'end'], ['at', 1, 'end']];
    let y = box.y + 34 * K.k;
    for (const [h, fx, a] of cols) s.push(K.T(box.x + box.w * fx, y, h, { sz: 10.5, c: P.dim, a }));
    s.push(K.L(box.x, y + 6, box.x + box.w, y + 6, P.line, 1));
    const lh = Math.min(19 * K.k, (box.h - 62 * K.k) / Tb.length);
    for (const r of Tb) {
      y += lh;
      const v = [r0(r.h) + ' m', r.Vmax != null ? r0(kmh(r.Vmax)) + ' km/h' : '—', r.rpm != null ? r0(r.rpm) : '—', r.pct != null ? r0(r.pct) + ' %' : '—',
                 r.roc != null ? (r.roc > 0 ? r1(r.roc) + ' m/s' : 'none') : '—', r.Vy != null && r.roc > 0 ? r0(kmh(r.Vy)) + ' km/h' : ''];
      cols.forEach(([, fx, a], i) => s.push(K.T(box.x + box.w * fx, y, v[i], { sz: 12, a, w: i === 1 || i === 4 ? 600 : 400, c: r.roc != null && r.roc <= 0 ? P.dim : P.ink })));
    }
    const C = perf.ceil || {};
    y += 22 * K.k;
    const cl = c => (c == null ? 'above ' + r0(9000) + ' m' : r0(c) + ' m (' + Math.round(c * 3.2808 / 100) * 100 + ' ft)');
    s.push(K.T(box.x, y, 'service ceiling (0.5 m/s, 100 ft/min left) ' + cl(C.service) + ' · absolute ' + cl(C.absolute), { sz: 11, c: P.dim }));
    s.push(K.T(box.x, y + 15 * K.k, 'top speed true, best climb at its indicated (equivalent) speed', { sz: 10.5, c: P.faint }));
    return s.join('');
  }

  // ---- A GLIDER'S POLAR ---------------------------------------------------------------------------------------------------
  function polar(perf, box, P, o) {
    const K = kit(P, o), sl = rows(perf, 'sl'), M = perf.marks || {}, W = (perf.kg || 1) * 9.81;
    if (!sl.length) return '';
    const sink = r => -r[1] * 1000 / W, worst = Math.min(...sl.map(sink)), st = niceStep(-worst, 4), yLo = Math.max(-6 * st, Math.floor(worst / st) * st);
    const all = sl.map(r => kmh(r[0])), xs = niceStep(Math.max(...all), 6), xr = [0, Math.ceil(Math.max(...all) / xs) * xs];
    const F = frame(K, P, box, xr, [yLo, 0], { title: ttl(o, 'Speed polar: the sink at each speed'), xLab: 'airspeed, km/h', yLab: 'sink, m/s', xStep: xs, yStep: st, yFmt: v => r1(v) });
    const s = [F.svg];
    s.push(line(sl.map(r => [kmh(r[0]), sink(r)]), F, P.acc, 2.4, null, yLo, 0));
    if (M.Vbg && M.LD) { const g = -1 / M.LD / 3.6, xe = Math.min(xr[1], kmh(M.Vbg) * 1.6);
      s.push(line([[0, 0], [xe, g * xe]], F, P.dim, 1.1, '4 4', yLo, 0));
      const x = F.X(kmh(M.Vbg)), y = F.Y(-kmh(M.Vbg) / 3.6 / M.LD);
      s.push(K.dot(x, y, 4.5, P.ink) + K.T(x + 8, y + 16, 'best glide ' + r1(M.LD) + ' : 1 at ' + r0(kmh(M.Vbg)) + ' km/h', { sz: 11.5, w: 600 })); }
    if (M.Vmp && M.sinkMin != null) { const x = F.X(kmh(M.Vmp)), y = F.Y(-M.sinkMin);
      s.push(K.dot(x, y, 4, P.acc) + K.T(x - 6, y - 10, 'minimum sink ' + r1(M.sinkMin) + ' m/s at ' + r0(kmh(M.Vmp)), { sz: 11, a: 'end' })); }
    return s.join('');
  }

  // ---- THE HEAT BALANCE BY PHASE -----------------------------------------------------------------------------------------
  // each phase a bar: the air the openings pass over the air the engine needs (1 = just enough), against the pass and warn
  // lines, the zones coloured; what limits it under the bar; the oil against its red line beside it. c: genFicheCooling's
  // record (cases taxi / hot / cruise, lines). An optional c.advice (the new air model, advisory) prints a line under it.
  function cool(c, box, P, o) {
    const K = kit(P, o), L = (c && c.lines) || {}, out = [];
    if (!c || !c.cases) return '';
    const okC = col(P, 'ok'), warnC = col(P, 'warn'), badC = col(P, 'bad'), mMax = 3;
    const phases = [['taxi', 'Taxi', 'on the ground, ' + r0((c.cases.taxi || {}).oatC || 38) + ' °C, 20 % power'],
                    ['hot', 'Climb', r0((c.cases.hot || {}).oatC || 38) + ' °C day, full power'],
                    ['cruise', 'Cruise', r0((c.cases.cruise || {}).oatC || 15) + ' °C, 75 % power']].filter(([k]) => c.cases[k]);
    if (ttl(o, 'x')) out.push(K.T(box.x, box.y + 13 * K.k, ttl(o, 'The air each phase gets, against what it needs').toUpperCase(), { sz: 11, c: P.faint, w: 600, ls: 1.2 }));
    const lw = (o && o.labelW != null ? o.labelW : 150) * K.k, oilW = (o && o.oilW != null ? o.oilW : 0) * K.k;
    const bx0 = box.x + lw, bx1 = box.x + box.w - oilW - (oilW ? 24 * K.k : 0), X = m => bx0 + (bx1 - bx0) * Math.min(m, mMax) / mMax;
    const rh = (box.h - 40 * K.k) / Math.max(1, phases.length);
    phases.forEach(([k, nm, cond], i) => {
      const C = c.cases[k], m = C.margin === 'inf' ? Infinity : +C.margin, y = box.y + 34 * K.k + i * rh, bh = Math.min(18 * K.k, rh * 0.3), yb = y + 10 * K.k;
      const mc = m < L.pass ? badC : m < L.warn ? warnC : okC;
      out.push(K.T(box.x, yb + bh * 0.75, nm, { sz: 15, w: 600 }));
      wrapW(cond + (C.V > 0 ? ', ' + r0(kmh(C.V)) + ' km/h' : ''), lw - 12, K, 10.5).slice(0, 3).forEach((l, j) => out.push(K.T(box.x, yb + bh * 0.75 + (15 + 13 * j) * K.k, l, { sz: 10.5, c: P.dim })));
      // the zones: short of air, just enough, enough
      out.push(`<rect x="${f1(bx0)}" y="${f1(yb)}" width="${f1(X(L.pass) - bx0)}" height="${f1(bh)}" fill="${badC}" fill-opacity=".16"/>` +
        `<rect x="${f1(X(L.pass))}" y="${f1(yb)}" width="${f1(X(L.warn) - X(L.pass))}" height="${f1(bh)}" fill="${warnC}" fill-opacity=".16"/>` +
        `<rect x="${f1(X(L.warn))}" y="${f1(yb)}" width="${f1(bx1 - X(L.warn))}" height="${f1(bh)}" fill="${okC}" fill-opacity=".12"/>`);
      // the bar, to its margin (an arrow past the end of the scale)
      const xe = X(Number.isFinite(m) ? m : mMax);
      out.push(`<rect x="${f1(bx0)}" y="${f1(yb + bh * 0.25)}" width="${f1(Math.max(2, xe - bx0))}" height="${f1(bh * 0.5)}" rx="2" fill="${mc}"/>`);
      if (!Number.isFinite(m) || m > mMax) out.push(`<path d="M${f1(bx1 - 2)} ${f1(yb + bh * 0.05)} L${f1(bx1 + 8)} ${f1(yb + bh / 2)} L${f1(bx1 - 2)} ${f1(yb + bh * 0.95)} Z" fill="${mc}"/>`);
      if (i === 0) out.push(K.T(X(L.pass) - 3, yb - 5 * K.k, 'just enough ' + L.pass + ' ×', { sz: 10, c: P.dim, a: 'end' }) + K.T(X(L.warn) + 3, yb - 5 * K.k, 'passes ' + L.warn + ' ×', { sz: 10, c: P.dim }));
      for (const v of [L.pass, L.warn]) out.push(K.L(X(v), yb - 2, X(v), yb + bh + 2, P.ink, 1));
      const txt = !Number.isFinite(m) || m > 99 ? 'all the air it needs' : r1(m) + ' × the air it needs';
      const lim = !Number.isFinite(m) ? '' : 'limited by ' + (C.limit === 'outlet' ? 'the outlet' : C.limit === 'engine' ? 'the engine\'s own passages' : c.kind === 'bare' ? 'the heads\' own area' : 'the inlet');
      out.push(K.T(bx0, yb + bh + 16 * K.k, txt, { sz: 13, w: 600, c: mc }) + K.T(bx0, yb + bh + 31 * K.k, (lim ? lim + ' · ' : '') + r1(C.Q) + ' kW of heat', { sz: 11, c: P.dim }));
      // the oil, against its red line
      if (oilW && C.oilC != null && L.oilRed) { const ox0 = bx1 + 24 * K.k, ox1 = box.x + box.w, t0 = 40, t1 = Math.max(140, L.oilRed + 15), OX = t => ox0 + (ox1 - ox0) * Math.max(0, Math.min(1, (t - t0) / (t1 - t0)));
        out.push(`<rect x="${f1(ox0)}" y="${f1(yb + bh * 0.3)}" width="${f1(ox1 - ox0)}" height="${f1(bh * 0.4)}" rx="3" fill="${P.line}"/>` +
          `<rect x="${f1(OX(L.oilRed))}" y="${f1(yb + bh * 0.3)}" width="${f1(ox1 - OX(L.oilRed))}" height="${f1(bh * 0.4)}" fill="${badC}" fill-opacity=".55"/>` +
          K.dot(OX(C.oilC), yb + bh / 2, 5.5, C.oilC >= L.oilRed ? badC : P.ink) +
          K.T(ox0, yb + bh + 15 * K.k, 'oil ' + r0(C.oilC) + ' °C', { sz: 12, w: 600, c: C.oilC >= L.oilRed ? badC : P.ink }) +
          K.T(ox1, yb + bh + 15 * K.k, 'red ' + L.oilRed, { sz: 10.5, c: badC, a: 'end' })); }
    });
    if (c.advice && c.advice.margin != null) { const A = c.advice, y = box.y + box.h - 4;
      out.push(K.T(box.x, y, 'New air model (advisory): ' + (A.margin === 'inf' ? 'all the air it needs' : r1(A.margin) + ' ×') + (A.limit ? ', limited by the ' + A.limit : '') + (A.hint ? ' · ' + A.hint : ''), { sz: 11, c: P.dim })); }
    return out.join('');
  }

  // ---- THE WORDS ----------------------------------------------------------------------------------------------------------
  function headline(perf) {
    const M = (perf && perf.marks) || {};
    if (!perf) return { title: 'No performance to show', sub: '' };
    const sub = 'At its design gross, ' + r0(perf.kg) + ' kg · sea level and ' + altLab(perf) + ', standard day';
    if (perf.kind === 'glider') return { title: (M.LD ? 'Glides ' + r1(M.LD) + ' : 1 at ' + r0(kmh(M.Vbg)) + ' km/h' : 'A glider'), sub };
    const t = [];
    if (M.roc != null) t.push(M.roc > 0 ? 'Climbs ' + r1(M.roc) + ' m/s at ' + r0(kmh(M.Vy)) + ' km/h' : 'Cannot climb at full load');
    if (M.Vmax) t.push('tops out at ' + r0(kmh(M.Vmax)) + ' km/h');
    return { title: t.join(', ') || 'Performance', sub };
  }

  const API = { V, noteList, power, climb, engine, thrust, table, polar, cool, headline, caveat, niceStep, kmh, fpm };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (root) root.PERF_CHARTS = API;
})(typeof window !== 'undefined' ? window : null);
