#!/usr/bin/env node
// GATE LIVERYSTROKE (LIVERY-STROKE, 14 Dec 2026) — the kit's "stroke" pattern and the chequer's wider range.
//
//   node tools/_livery_stroke_check.js [--verbose] [--base=<git ref>]
//      -> "GATE LIVERYSTROKE: PASS|FAIL", non-zero on FAIL
//
// THE USER'S ASK (14 Dec): lines like the dual lines that get NARROWER at one end; a line that makes an ANGLE, sharp
// outside and rounded inside, mirrorable (the fin's base and leading edge, or the rudder); a line that gets MUCH WIDER
// at one end so it ENGULFS the cowl; a typed width function. One pattern, `stroke` (aeroskin.js aeroStrokeGeom), and
// a whitelisted formula parser (aeroFxParse). Plus the chequer's counts 2..64 x 1..32 and the layer's 12 m x 4 m.
//
// WHAT IS PROVEN, in node (the geometry is pure; the draw is run against a recording context, as GATE SKINMAT):
//   1  the kit's order: stroke at index 15, newer patterns after it, every older pattern at the index a saved layer names
//   2  the parser: a whitelist table evaluates to the right numbers, a refuse table is refused whole (and a refused
//      formula draws the linear curve), the parser's source holds no eval / Function / with
//   3  polygons: every point finite and near the page, a straight line's top edge above its bottom edge, the width
//      exact at mid-length and monotone for a monotone curve, the engulfing end fills the layer's end
//   4  the corner: an outer edge's two legs meet on the BISECTOR (the sharp mitre), a fillet is tangent to both inner
//      edges at its radius, r = 0 draws no fillet, a hairpin past the cap is bevelled (no spike off the page)
//   5  mirror across = the same polygons as -angle and 1 - start height, unmirrored; mirror along is the layer's Flip
//      (the canvas transform every pattern uses) and is in the page signature
//   6  OLD SAVES: every saved build in the repo (builds/, bugReports/, fixtures - any `decals` with a kit layer) and a
//      sweep of every older pattern at its old knob ranges resolve and draw BYTE-IDENTICAL to the base (pre-stroke
//      master 06a71cedc; --base= to change it, with a written reason). A saved layer on a pattern NEWER than the base
//      (its index at or past the base's AERO_KIT length: the base cannot draw it) is held to its OWN PIN instead - its
//      recipe and its draw ops, hashed per file and layer (PIN_NEW, with its reason). A newer-pattern layer with no pin
//      is RED, so the next new pattern cannot ride in unpinned; a pin no saved layer uses is RED too. Self-tests (each must
//      come out red): (a) an older-pattern layer altered, against the base; (b) a stroke knob changed on a pinned layer,
//      against its pin; (c) a newer-pattern layer with no pin.
//   7  the chequer 64 x 32 and bands 64 draw that many cells; the old defaults are unchanged
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const VERBOSE = process.argv.includes('--verbose');
const BASE = (process.argv.find(a => a.startsWith('--base=')) || '--base=06a71cedc').slice(7);
const A = require(path.join(ROOT, 'src', 'viewer', 'aeroskin.js'));
let fails = 0, passes = 0;
const check = (ok, msg, info) => {
  if (ok) { passes++; if (VERBOSE) console.log('  ok   ' + msg); return true; }
  fails++; console.log('  FAIL ' + msg + (info !== undefined ? '  [' + (typeof info === 'string' ? info : JSON.stringify(info)) + ']' : ''));
  return false;
};

const ST = A.AERO_KIT.findIndex(k => k.name === 'stroke');
const layerOf = (M, d) => M.aeroKitLayers(M.aeroDecalMerge({ finish: { decals: Object.assign({ m1On: 1 }, d) } }))[0];
const geomOf = d => A.aeroStrokeGeom(A.aeroKitArgs(layerOf(A, Object.assign({ m1Pat: ST }, d))));
// the recording context (GATE SKINMAT's, plus the subpaths kept apart)
function rec() {
  const ops = [];
  const g = {
    ops, fillStyle: '#000', strokeStyle: '#000', globalCompositeOperation: 'source-over', lineWidth: 1,
    lineCap: 'butt', lineJoin: 'miter', miterLimit: 10, _path: [],
    createLinearGradient(x0, y0, x1, y1) { return { lin: [x0, y0, x1, y1], stops: [], addColorStop(t, c) { this.stops.push([t, c]); } }; },
    fillRect(x, y, w, h) { ops.push(['fillRect', x, y, w, h, g.fillStyle, g.globalCompositeOperation]); },
    fill() { ops.push(['fill', g._path, typeof g.fillStyle === 'string' ? g.fillStyle : JSON.stringify(g.fillStyle), g.globalCompositeOperation]); g._path = []; },
    stroke() { ops.push(['stroke', g._path, g.strokeStyle, g.lineWidth, g.globalCompositeOperation]); },
    beginPath() { g._path = []; }, closePath() { g._path.push(['Z']); },
    moveTo(x, y) { g._path.push(['M', x, y]); }, lineTo(x, y) { g._path.push(['L', x, y]); },
    bezierCurveTo(a, b, c, d, e, f) { g._path.push(['C', a, b, c, d, e, f]); },
    quadraticCurveTo(a, b, c, d) { g._path.push(['Q', a, b, c, d]); },
    save() {}, restore() {}, translate() {}, scale() {}, rect() {}, clip() {},
  };
  return g;
}
const drawOps = (M, L) => { const g = rec(); M.AERO_KIT[L.pat].draw(g, 256, M.aeroKitArgs(L)); return g.ops; };
// ROW 6's PINS (25 Dec, * A0 REDS' spec, A0's yes): a saved layer on a pattern newer than the base, held to its own picture -
// sha1 of its recipe (every resolved field the draw reads: the knobs `k` and the formula `fx` too) and of its draw ops. Key:
// the file (repo-relative, '/') + ' layer ' + its index in aeroKitLayers. Pinned from d99873f0c9 (Brutus-3), each layer
// checked first against the card's own values (every knob as saved, nothing clamped). A pin moves only with a written reason.
const PIN_WHY = 'the stroke (pattern 15), user-approved, the first saved build to use it came with REGROUP R1 492d56376a';
const PIN_NEW = {
  'builds/player/twin_otter_v2_2026-12-24.json layer 0': '2509c93fd562e7f50835ca610e7a14b900262633',   // PIN_WHY
  'builds/player/twin_otter_v2_2026-12-24.json layer 3': 'e1af0089cd60d2a86c439392aa0d4f3cec429108',   // PIN_WHY
};
const pinOf = L => crypto.createHash('sha1').update(JSON.stringify({ page: L.page, pat: L.pat, name: L.name, a: L.a, b: L.b,
  d: L.d, p: L.p, q: L.q, r: L.r, s: L.s, k: L.k, fx: L.fx, clr: L.clr, asp: L.asp, flip: L.flip, place: L.place }) + '\n' +
  JSON.stringify(drawOps(A, L))).digest('hex');

// ---- 1 THE ORDER --------------------------------------------------------------------------------------------------
const OLD = ['cheat line', 'twin stripe', 'sweep', 'flash', 'chequer', 'fade', 'gradient', 'sunburst', 'roundel',
             'bands', 'pattern', 'tartan', 'flag', 'sweep stripes', 'mountains'];
check(OLD.every((n, i) => A.AERO_KIT[i] && A.AERO_KIT[i].name === n),
  '1 every older pattern keeps the index a saved layer names', A.AERO_KIT.map(k => k.name).join(','));
// (SHARK MOUTH, 21 Dec: "stroke LAST" held while nothing came after it; what a saved layer needs is that stroke KEEPS
// index 15 and that a newer pattern is appended AFTER it - never inserted before - so the two are checked, not "last")
check(ST === 15 && A.AERO_KIT.findIndex(k => k.name === 'stroke') === 15,
  '1 stroke keeps index 15 (the fifteen older patterns before it)', ST);
check(A.AERO_KIT.slice(16).every(k => k && k.name && k.draw && !OLD.includes(k.name)),
  '1 every pattern newer than stroke is appended after it (index 16 on)', A.AERO_KIT.slice(16).map(k => k.name).join(','));
const SP = A.AERO_KIT[ST] || { k: [] };
check(SP.asp === 1 && SP.fx === 1 && SP.k.length === 11 && SP.k.length <= A.AERO_KIT_KNOBS && SP.cn.length === 2,
  '1 stroke: metric (asp), reads a formula (fx), eleven knobs within AERO_KIT_KNOBS, two colours');
check(SP.k.every(kd => kd.lo <= kd.def && kd.def <= kd.hi && kd.hi > kd.lo), '1 stroke: every knob default inside its range');

// ---- 2 THE PARSER -------------------------------------------------------------------------------------------------
const near = (a, b, e) => Math.abs(a - b) <= (e || 1e-9);
const PASS = [['t', 0.3, 0.3], ['t^3', 0.5, 0.125], ['sqrt(t)', 0.25, 0.5], ['sin(pi*t)', 0.5, 1], ['2*t-1', 0.5, 0],
  ['-t^2', 0.5, -0.25], ['pow(t,2)+max(t,0.5)', 0.5, 0.75], ['exp(3*t)/exp(3)', 1, 1], ['min(1, 2*t)', 0.8, 1],
  ['abs(t-0.5)*2', 0.1, 0.8], ['log(1+t)/log(2)', 1, 1], ['cos(0)', 0.7, 1], ['1.5e-1+t', 0, 0.15],
  ['(t+1)*(t-1)', 0.5, -0.75], ['  T ^ 2 ', 0.5, 0.25], ['t/0', 0.5, 0], ['e', 0, Math.E], ['.5', 0, 0.5]];
for (const [src, t, v] of PASS) {
  const r = A.aeroFxParse(src);
  check(r.ok && near(r.f(t), v, 1e-9), '2 the parser reads ' + JSON.stringify(src) + ' = ' + v + ' at t=' + t, r.ok ? r.f(t) : r.err);
}
const REFUSE = ['', '   ', 'constructor', 'this', 't.constructor', 'alert(1)', '1;2', 'a=1', '"x"', "'x'", '[1]',
  '__proto__', 'Function("1")', 'eval(t)', 'x', 'tt', 't t', 't+', 'sqrt(t', 'min(t)', 'sqrt(t,2)', '()', '2**3',
  't % 2', '`t`', '$', 't\n;1', 'x'.repeat(65), '('.repeat(13) + 't' + ')'.repeat(13),
  Array(30).fill('t').join('+'), 'toString', 'valueOf', 'hasOwnProperty'];
for (const src of REFUSE) {
  const r = A.aeroFxParse(src);
  check(!r.ok && typeof r.err === 'string' && r.err.length > 0, '2 the parser refuses ' + JSON.stringify(src.slice(0, 24)), r.ok ? 'accepted' : r.err);
}
{
  const AS = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'aeroskin.js'), 'utf8');
  const i0 = AS.indexOf('function aeroFxParse('), i1 = AS.indexOf('\n}\n', i0);
  const body = i0 >= 0 && i1 > i0 ? AS.slice(i0, i1) : '';
  check(body.length > 200 && !/\beval\b|\bFunction\b|\bwith\s*\(|\bimport\s*\(|\brequire\b|setTimeout/.test(body),
    '2 the parser\'s source holds no eval / Function / with / import / require / setTimeout');
  // a refused formula draws the linear curve, byte for byte
  const lin = JSON.stringify(geomOf({ m1R: 0.02, m1S: 0.5 }).polys);
  check(JSON.stringify(geomOf({ m1R: 0.02, m1S: 0.5, m1K4: 5, m1Fx: 'alert(1)' }).polys) === lin
        && JSON.stringify(geomOf({ m1R: 0.02, m1S: 0.5, m1K4: 5, m1Fx: '' }).polys) === lin,
    '2 a refused or empty formula draws the linear curve');
  check(JSON.stringify(geomOf({ m1R: 0.02, m1S: 0.5, m1K4: 5, m1Fx: 't' }).polys) === lin,
    '2 the formula t is the linear curve');
  // a formula on a pattern that does not read one is not in its recipe
  const chq = A.AERO_KIT.findIndex(k => k.name === 'chequer');
  check(layerOf(A, { m1Pat: chq, m1Fx: 't^2' }).fx === '', '2 a stray formula on a chequer is not part of its recipe');
}

// ---- 3 POLYGONS ---------------------------------------------------------------------------------------------------
const allPts = G => [].concat.apply([], G.polys.map(p => p.pts));
const finite = G => allPts(G).every(q => Number.isFinite(q[0]) && Number.isFinite(q[1]));
let sweepN = 0, sweepBad = [];
for (const n of [1, 2, 3, 6]) for (const gap of [0, 0.6, 3]) for (const cv of [0, 1, 2, 3, 4, 5])
  for (const ang of [0, 35, -90, 120, 160, -170]) for (const W of [0.8, 6]) {
    const d = { m1P: n, m1Q: gap, m1R: 0.005, m1S: 4, m1K4: cv, m1K5: 12, m1Fx: 'sin(pi*t)', m1K6: 0.1,
                m1K7: ang, m1K8: 0.3, m1K9: 1, m1W: W, m1H: 1 };
    const G = geomOf(d), a = G.a;
    sweepN++;
    // the farthest a point may go: the widest bundle, times the mitre cap, past the box
    const f = A.aeroStrokeCurve(cv, 12, 'sin(pi*t)');
    let wmax = 0; for (let k = 0; k <= 64; k++) wmax = Math.max(wmax, Math.min(A.AERO_KIT[ST].k[3].hi, 0.005 + (4 - 0.005) * f(k / 64)));
    const B = wmax * (n + (n - 1) * gap) / 2 * 6 + 0.1;
    const okb = allPts(G).every(q => q[0] >= -B && q[0] <= a + B && q[1] >= -B && q[1] <= 1 + B);
    if (!finite(G) || !okb || !G.polys.length || G.polys.some(p => p.pts.length < 3)) sweepBad.push(JSON.stringify(d));
  }
check(sweepBad.length === 0, '3 ' + sweepN + ' knob combinations: every point finite and near the page, every polygon >= 3 points',
  sweepBad.slice(0, 3).join(' | '));
{
  // a straight line: one strip a line, top edge above the bottom edge, width exact, monotone, edges parallel when untapered
  const G = geomOf({ m1P: 3, m1Q: 0.5, m1R: 0.2, m1S: 0.05, m1W: 4, m1H: 1 }), N = A.AERO_STROKE_N || 64;
  check(!G.turn && G.polys.length === 3 && G.polys.every(p => p.part === 'strip'), '3 a straight stroke of 3 lines is 3 strips');
  const s0 = G.polys[1].pts, top = s0.slice(0, N + 1), bot = s0.slice(N + 1).reverse();
  check(top.every((q, k) => q[1] > bot[k][1] && near(q[0], bot[k][0])), '3 a strip\'s top edge stays above its bottom edge');
  const wid = top.map((q, k) => q[1] - bot[k][1]);
  check(wid.every((w, k) => k === 0 || w <= wid[k - 1] + 1e-12), '3 a linear narrowing stroke never widens along');
  const mid = top.findIndex(q => near(q[0], G.a / 2, 1e-9));
  check(mid > 0 && near(wid[mid], (0.2 + 0.05) / 2, 1e-9), '3 the width at mid-length is the mean of start and end (linear)', mid > 0 ? wid[mid] : 'no mid sample');
  const P2 = geomOf({ m1P: 2, m1Q: 1, m1R: 0.1, m1S: 0.1, m1W: 4, m1H: 1 }).polys;
  const gapAt = k => P2[1].pts[N + 1 + (N - k)][1] - P2[0].pts[k][1];   // line 1's bottom minus line 0's top
  check([0, 16, 32, 64].every(k => near(gapAt(k), 0.1, 1e-9)), '3 untapered lines stay parallel, the gap a line\'s width x gap');
  // every curve: monotone curves give monotone widths
  for (const cv of [1, 2, 3, 4]) {
    const g = geomOf({ m1R: 0.02, m1S: 0.9, m1K4: cv, m1W: 4, m1H: 1 }).polys[0].pts;
    const w = g.slice(0, N + 1).map((q, k) => q[1] - g[2 * N + 1 - k][1]);
    check(w.every((x, k) => k === 0 || x >= w[k - 1] - 1e-12) && near(w[0], 0.02, 1e-9) && near(w[N], 0.9, 1e-9),
      '3 the ' + A.AERO_STROKE_CURVES[cv] + ' curve widens from start to end, start and end exact');
  }
  // the engulfing end: past a width of 1 the last stretch covers the layer's whole depth
  const E = geomOf({ m1R: 0.03, m1S: 3, m1K4: 3, m1K5: 6, m1W: 6, m1H: 1 }).polys[0].pts;
  check(E[N][1] >= 1 && E[N + 1][1] <= 0, '3 a stroke ending 3 depths wide covers the layer\'s end top to bottom', [E[N][1], E[N + 1][1]]);
}

// ---- 4 THE CORNER -------------------------------------------------------------------------------------------------
{
  const N = A.AERO_STROKE_N || 64;
  for (const ang of [60, 115, -90, 150]) {
    const G = geomOf({ m1R: 0.12, m1S: 0.12, m1K6: 0.3, m1K7: ang, m1K8: 0.4, m1K9: 0, m1W: 3, m1H: 1 });
    const l1 = G.polys.find(p => p.part === 'leg1').pts, l2 = G.polys.find(p => p.part === 'leg2').pts;
    const th = ang * Math.PI / 180, bis = [-Math.sin(th), 1 + Math.cos(th)];           // N1 + N2
    const onBis = q => near((q[0] - G.C[0]) * bis[1] - (q[1] - G.C[1]) * bis[0], 0, 1e-9);
    // leg 1's two edges end where leg 2's begin: hi edge = l1[N] / l2[0], lo edge = l1[N+1] / l2[2N+1]
    const meet = (p, q) => near(p[0], q[0], 1e-9) && near(p[1], q[1], 1e-9);
    check(meet(l1[N], l2[0]) && meet(l1[N + 1], l2[2 * N + 1]) && onBis(l1[N]) && onBis(l1[N + 1]),
      '4 at ' + ang + ' deg both edges of the two legs meet on the bisector (the sharp mitre)');
    check(!G.polys.some(p => p.part === 'fillet'), '4 at ' + ang + ' deg an inner radius of 0 draws no fillet');
  }
  for (const ang of [115, -60]) {
    const G = geomOf({ m1R: 0.1, m1S: 0.1, m1K6: 0.3, m1K7: ang, m1K8: 0.5, m1K9: 0.2, m1W: 3, m1H: 1 });
    const F = G.polys.find(p => p.part === 'fillet');
    if (!check(!!F, '4 at ' + ang + ' deg an inner radius draws a fillet')) continue;
    const th = ang * Math.PI / 180, d2 = [Math.cos(th), Math.sin(th)];
    // the distance from the centre to leg 1's inner edge (horizontal through X) and to leg 2's (through X along d2)
    const dist1 = Math.abs(F.O[1] - F.X[1]);
    const dist2 = Math.abs((F.O[0] - F.X[0]) * d2[1] - (F.O[1] - F.X[1]) * d2[0]);
    check(near(dist1, F.r, 1e-9) && near(dist2, F.r, 1e-9) && near(F.r, 0.2, 1e-9),
      '4 at ' + ang + ' deg the fillet is tangent to both inner edges at its radius', [dist1, dist2, F.r]);
    check(near(F.T1[1], F.X[1], 1e-12) && near((F.T2[0] - F.X[0]) * d2[1] - (F.T2[1] - F.X[1]) * d2[0], 0, 1e-9),
      '4 at ' + ang + ' deg its tangent points lie on the two inner edges');
    // the inner edge's corner X is on the bisector, on the inside (+N1 for a turn up)
    check(Math.sign(F.X[1] - G.C[1]) === Math.sign(ang), '4 at ' + ang + ' deg the fillet sits on the inside of the turn');
  }
  // a fillet is held clear of the next line's sharp corner
  {
    const G = geomOf({ m1P: 3, m1Q: 0.5, m1R: 0.1, m1S: 0.1, m1K6: 0.3, m1K7: 90, m1K8: 0.5, m1K9: 1, m1W: 3, m1H: 1 });
    const fs_ = G.polys.filter(p => p.part === 'fillet');
    const ca = Math.cos(Math.PI / 4);
    check(fs_.length === 3 && fs_.filter(p => p.line !== 2).every(p => p.r * (1 / ca - 1) < 0.5 * G.wc / ca + 1e-9),
      '4 a fillet never reaches the next line inward (r (1/cos - 1) < its gap / cos)', fs_.map(p => p.r));
  }
  // the hairpin past the mitre cap is bevelled, and nothing spikes past cap x half-width from the corner
  {
    const G = geomOf({ m1R: 0.1, m1S: 0.1, m1K6: 0.2, m1K7: 170, m1K8: 0.8, m1K9: 0, m1W: 3, m1H: 1 });
    const legs = G.polys.filter(p => p.part === 'leg1' || p.part === 'leg2');
    const far = Math.max.apply(null, [].concat.apply([], legs.map(p => p.pts)).filter(q => q[0] > G.C[0] - 0.01)
      .map(q => Math.hypot(q[0] - G.C[0], q[1] - G.C[1])));
    check(G.polys.some(p => p.part === 'bevel') && far <= 6 * 0.05 + 1e-9,
      '4 a 170 deg hairpin is bevelled - no point past 6 half-widths from the corner', far);
  }
}

// ---- 5 MIRRORS ----------------------------------------------------------------------------------------------------
{
  // the same polygons, within 1e-9 (order free: a reflection reverses the lines and walks each outline the other way;
  // no rounding to a key, which flips at a rounding boundary)
  const pmatch = (P, Q) => P.length === Q.length && P.every(p => Q.some(q => Math.abs(p[0] - q[0]) < 1e-9 && Math.abs(p[1] - q[1]) < 1e-9))
                                                 && Q.every(q => P.some(p => Math.abs(p[0] - q[0]) < 1e-9 && Math.abs(p[1] - q[1]) < 1e-9));
  const same = (GA, GB) => {
    const PA = GA.polys.map(p => p.pts.map(q => [q[0], 1 - q[1]])), PB = GB.polys.map(p => p.pts), used = new Set();
    return PA.length === PB.length && PA.every(pa => { const j = PB.findIndex((pb, k) => !used.has(k) && pmatch(pa, pb)); if (j < 0) return false; used.add(j); return true; });
  };
  for (const [n, ang, y0] of [[1, 120, 0.2], [3, -70, 0.7], [2, 0, 0.35], [3, 165, 0.1]]) {
    const base = { m1P: n, m1Q: 0.6, m1R: 0.1, m1S: 0.03, m1K8: 0.4, m1K9: 0.2, m1W: 3, m1H: 1 };
    const Mx = geomOf(Object.assign({}, base, { m1K6: y0, m1K7: ang, m1K10: 1 }));
    const Rf = geomOf(Object.assign({}, base, { m1K6: 1 - y0, m1K7: -ang, m1K10: 0 }));
    // the mirrored draw shows y as 1 - y: compare what lands on the page
    check(Mx.mir && !Rf.mir && same(Mx, Rf),
      '5 mirror across (' + n + ' lines, ' + ang + ' deg) = -angle and 1 - start height');
  }
  const AS = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'aeroskin.js'), 'utf8');
  check(AS.indexOf('if (L.flip) { g.translate(P, 0); g.scale(-1, 1); }') > 0 && /const sig = \[L\.pat, L\.a, L\.b, L\.d, L\.p, L\.q, L\.flip,/.test(AS)
        && AS.indexOf("(L.k || []).slice(4).join(','), L.fx || ''].join('|')") > 0,
    '5 mirror along is the layer\'s Flip transform, and the page signature holds Flip, the knobs past four and the formula');
  // the page: the mirrored draw writes y as y*P, the plain one as (1-y)*P
  const L1 = layerOf(A, { m1Pat: ST, m1K10: 1 }), L0 = layerOf(A, { m1Pat: ST, m1K10: 0 });
  const ys = ops => ops.filter(o => o[0] === 'fill').map(o => o[1].filter(c => c[0] !== 'Z').map(c => c[2]));
  const y1 = ys(drawOps(A, L1)), y0 = ys(drawOps(A, L0));
  check(y1.length && y1.every((r, i) => r.every((y, k) => near(y, 256 - y0[i][k], 1e-9))),
    '5 the draw writes the mirrored stroke upside down on the page');
}

// ---- 6 OLD SAVES ----------------------------------------------------------------------------------------------------
let B = null;
try {
  const src = execFileSync('git', ['show', BASE + ':flyDiy/src/viewer/aeroskin.js'], { cwd: ROOT, maxBuffer: 64 << 20 }).toString();
  const tmp = path.join(os.tmpdir(), 'livstroke_base_' + process.pid + '.js');
  fs.writeFileSync(tmp, src);
  B = require(tmp);
  fs.unlinkSync(tmp);
} catch (e) { B = null; }
if (check(!!B, '6 the base aeroskin (' + BASE + ') loads from git - the old-save comparison needs it', 'git show failed')) {
  const strip = L => L && JSON.stringify({ page: L.page, pat: L.pat, name: L.name, a: L.a, b: L.b, d: L.d, p: L.p, q: L.q,
    r: L.r, s: L.s, clr: L.clr, asp: L.asp, flip: L.flip, place: L.place });
  // every decals object in the repo's saved JSON that carries a kit layer
  const found = [];
  const walk = (o, f) => {
    if (!o || typeof o !== 'object') return;
    if (o.decals && typeof o.decals === 'object' && Object.keys(o.decals).some(k => /^m\d+On$/.test(k))) found.push([f, o.decals]);
    for (const k in o) if (o[k] && typeof o[k] === 'object') walk(o[k], f);
  };
  const scan = dir => {
    let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
    for (const e of ents) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (e.name !== 'node_modules' && e.name[0] !== '.') scan(p); }
      else if (e.name.endsWith('.json')) { try { walk(JSON.parse(fs.readFileSync(p, 'utf8')), path.relative(ROOT, p).split(path.sep).join('/')); } catch (x) {} }
    }
  };
  for (const d of ['builds', 'bugReports', 'tools', 'src']) scan(path.join(ROOT, d));
  // one layer against its reference: '' when it holds, else why. A pattern the base knows (index < its AERO_KIT length):
  // the base, byte for byte - the recipe, then the draw ops - as always. A newer pattern: its own pin (PIN_NEW); none = red.
  const NB = B.AERO_KIT.length;
  const cmpLayer = (key, Ln, Lo, pins) => {
    if (Ln.pat >= NB) { const want = pins[key];
      return !want ? ' (pattern ' + Ln.pat + ' is newer than the base and has NO PIN)' : pinOf(Ln) !== want ? ' (pattern ' + Ln.pat + ': moved from its pin)' : ''; }
    if (!Lo || strip(Ln) !== strip(Lo)) return ' (recipe)';
    if (JSON.stringify(drawOps(A, Ln)) !== JSON.stringify(drawOps(B, Lo))) return ' (draw)';
    return '';
  };
  let layers = 0, nOld = 0, nNew = 0; const diff = [], seenPins = new Set(), held = { old: null, pin: null };
  for (const [f, dec] of found) {
    const ln = A.aeroKitLayers(A.aeroDecalMerge({ finish: { decals: dec } }));
    const lo = B.aeroKitLayers(B.aeroDecalMerge({ finish: { decals: dec } }));
    if (ln.length !== lo.length) { diff.push(f + ' (count)'); continue; }
    for (let i = 0; i < ln.length; i++) {
      layers++;
      const key = f + ' layer ' + i, why = cmpLayer(key, ln[i], lo[i], PIN_NEW);
      if (ln[i].pat >= NB) { nNew++; seenPins.add(key); if (!why && !held.pin) held.pin = { key, f, i, dec }; }
      else { nOld++; if (!why && !held.old) held.old = { key, Ln: ln[i], Lo: lo[i] }; }
      if (why) diff.push(key + why);
      // the whole decal list too: the placement the shader gets
    }
    const dn = JSON.stringify(A.aeroDecalMerge({ finish: { decals: dec } }), (k, v) => v);
    const doo = B.aeroDecalMerge({ finish: { decals: dec } });
    for (const k in doo) if (JSON.stringify(doo[k]) !== JSON.stringify(JSON.parse(dn)[k])) { diff.push(f + ' merge ' + k); break; }
  }
  check(found.length >= 20 && layers >= 20, '6 the repo\'s saved builds with kit layers are found (' + found.length + ' saves, ' + layers + ' layers)');
  check(diff.length === 0, '6 every saved build\'s kit layers hold: ' + nOld + ' layers vs the base (byte-identical), ' + nNew +
    ' layers on newer patterns vs their pin', diff.slice(0, 4).join(' | '));
  const unused = Object.keys(PIN_NEW).filter(k => !seenPins.has(k));
  check(unused.length === 0, '6 every pin names a saved layer on a newer pattern (' + Object.keys(PIN_NEW).length + ' pins: ' + PIN_WHY + ')', unused.join(' | '));
  // THE SELF-TESTS: each a change the row must catch
  {
    // (a) an older-pattern layer altered (its first knob one step up, or its colour) still fails against the base
    const o = held.old; let a = '';
    if (o) { const Lm = JSON.parse(JSON.stringify(o.Ln)); const kd = (A.AERO_KIT[Lm.pat].k || [])[0];
      if (kd) Lm.p = +(Lm.p + (Lm.p + kd.st <= kd.hi ? kd.st : -kd.st)).toFixed(6); else Lm.a = (Lm.a ^ 0x010101);
      a = cmpLayer(o.key, Lm, o.Lo, PIN_NEW); }
    check(!!o && a !== '', '6 self-test (a): an older-pattern layer altered fails against the base', o ? o.key + (a || ' held') : 'no older-pattern layer found');
    // (b) a stroke knob changed on a pinned layer (the saved card's own key, through the same resolve) fails against its pin
    const p = held.pin; let b = '';
    if (p) { const dec2 = JSON.parse(JSON.stringify(p.dec)); const ln0 = A.aeroKitLayers(A.aeroDecalMerge({ finish: { decals: p.dec } }));
      // the layer's own slot: the i-th layer that is on (aeroKitLayers keeps the slots' order and skips the off ones)
      const slots = []; for (let m = 1; m <= 32; m++) if (dec2['m' + m + 'On']) slots.push(m);
      const q = 'm' + slots[p.i], k6 = +(dec2[q + 'K6'] != null ? dec2[q + 'K6'] : (ln0[p.i].k || [])[6] || 0);
      dec2[q + 'K6'] = +(k6 + (k6 + 0.05 <= 0.95 ? 0.05 : -0.05)).toFixed(3);
      const ln2 = A.aeroKitLayers(A.aeroDecalMerge({ finish: { decals: dec2 } }));
      b = ln2[p.i] ? cmpLayer(p.key, ln2[p.i], null, PIN_NEW) : ' (no layer)'; }
    // (only 'moved from its pin' proves it: a dropped or re-slotted layer (' (no layer)') fails the row)
    check(!!p && /moved from its pin/.test(b), '6 self-test (b): a stroke knob changed on a pinned layer fails against its pin', p ? p.key + (b || ' held') : 'no pinned layer found');
    // (c) a newer-pattern layer with no pin fails
    let c = '';
    if (p) { const ln3 = A.aeroKitLayers(A.aeroDecalMerge({ finish: { decals: p.dec } })); c = cmpLayer('selftest/unpinned.json layer ' + p.i, ln3[p.i], null, PIN_NEW); }
    check(!!p && /NO PIN/.test(c), '6 self-test (c): a newer-pattern layer with no pin fails', p ? c || 'held' : 'no newer-pattern layer found');
  }
  // the sweep: every older pattern at knob values inside its OLD range (the base's table), colours and transparency
  let sw = 0; const sd = [];
  const rnd = (() => { let x = 12345; return () => ((x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff); })();
  for (let pi = 0; pi < B.AERO_KIT.length; pi++) {
    const pb = B.AERO_KIT[pi];
    for (let rep = 0; rep < 24; rep++) {
      const d = { m1Pat: pi, m1A: (rnd() * 0xffffff) | 0, m1B: (rnd() * 0xffffff) | 0, m1D: (rnd() * 0xffffff) | 0,
                  m1Clr: rep < 18 ? 0 : (rnd() * 8) | 0, m1W: 0.5 + rnd() * 5, m1H: 0.2 + rnd() * 2.5, m1Flip: rep & 1 };
      pb.k.forEach((kd, j) => { if (rep % 5 !== 4) d['m1' + 'PQRS'[j]] = kd.lo + Math.round(rnd() * (kd.hi - kd.lo) / kd.st) * kd.st; });
      const ln = layerOf(A, d), lo = layerOf(B, d);
      sw++;
      if (strip(ln) !== strip(lo) || JSON.stringify(drawOps(A, ln)) !== JSON.stringify(drawOps(B, lo))) sd.push(pb.name + ' ' + JSON.stringify(d));
    }
  }
  check(sw === B.AERO_KIT.length * 24 && sd.length === 0, '6 ' + sw + ' layers of every older pattern (old ranges) draw byte-identical to the base', sd.slice(0, 2).join(' | '));
}

// ---- 7 THE CHEQUER ------------------------------------------------------------------------------------------------
{
  const chq = A.AERO_KIT.findIndex(k => k.name === 'chequer'), bnd = A.AERO_KIT.findIndex(k => k.name === 'bands');
  const C = A.AERO_KIT[chq].k, Bd = A.AERO_KIT[bnd].k;
  check(C[0].lo === 2 && C[0].hi === 64 && C[0].def === 8 && C[1].lo === 1 && C[1].hi === 64 && C[1].def === 2
        && 512 / Math.max(C[0].hi, C[1].hi) >= 8,
    '7 the chequer counts 2..64 along and 1..64 across (8 px a square on potato\'s 512 px page), defaults 8 and 2 unchanged');
  check(Bd[0].hi === 64 && Bd[0].def === 3, '7 the bands count to 64, default 3 unchanged');
  const ops = drawOps(A, layerOf(A, { m1Pat: chq, m1P: 64, m1Q: 64 }));
  check(ops.filter(o => o[0] === 'fillRect').length === 64 * 64, '7 a 64 x 64 chequer draws 4096 squares', ops.length);
  const UI = fs.readFileSync(path.join(ROOT, 'tools', '_cage_ui.js'), 'utf8');
  check(UI.indexOf("num('length', q + 'W', 0.10, 12.0, 0.05,") > 0 && UI.indexOf("num('depth', q + 'H', 0.05, 4.0, 0.02,") > 0,
    '7 a kit layer\'s hand size reaches 12 m long and 4 m deep');
  check(UI.indexOf("for (let j = 4; j < (A.AERO_KIT_KNOBS || 4); j++) DEC[q + 'K' + j] = null;") > 0
        && UI.indexOf("if ((q + 'Fx') in DEC) DEC[q + 'Fx'] = '';") > 0,
    '7 a pattern switch clears the knobs past four and the formula, as it clears P..S');
  check(UI.indexOf('A.aeroFxParse(DEC[q + \'Fx\']') > 0 && UI.indexOf("row('width formula'") > 0,
    '7 the panel has the formula row, checked by the draw\'s own parser');
}

// (the verdict line stands alone: run_gates.js matches the whole line, a count after PASS read as a red)
console.log('livery stroke: ' + passes + ' passed, ' + fails + ' failed');
console.log('GATE LIVERYSTROKE: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
