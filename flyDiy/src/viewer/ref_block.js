// ref_block.js — THE REFERENCE BLOCK, ONE OBJECT (REF-WIZARD, WS-101; the user 28 Nov: "it should unify the
// blueprints interface. Blueprints loaded from new plane from ref, or loaded via the reference section should be the
// same thing. The reference section on the part list should also hold the reference numbers, editable.").
//
// A build's REFERENCE is the drafting table's `ref` block (tools/DRAFTING_TABLE.md, "The reference block"), carried
// in the build's envelope BESIDE the spec, like the plaque, the log and the liveries (garage.js envelope): the game's
// join never reads it, and a build without one writes the bytes it always wrote (the key is absent).
//
//   identity   { name, maker, variant, engine, year }
//   figures    { 'geometry.span': { v, unit, src, cond }, ... }   the published numbers; PARTIAL is fine - a figure
//              nobody entered is absent, never a guess (FIGS below is the form's list; any other key is kept as is)
//   image      { sha256, file, size: [w, h] }   the sheet, by its content hash; the pixels stay on the device, in ONE
//              IndexedDB store shared by the garage and drafting.html ('drafting-table' / 'sheets'), never in a file
//   desk       the blueprint desk's state (blueprint.js: scale, the views' cuts, orientation, extent, ground, the 3D
//              pin-up) - the desk the reference section opens and the wizard opens are this one object
//   views      { side, top, front }: each view's projection, sheet pixels <-> the table's metres (dt_core.js toPx /
//              fromPx). DERIVED from `desk` whenever the desk has the view (deskToViews), so table.js, quickshot and
//              the garage's blueprint view (bp_view.js) all read one projection
//   marks, lines, architecture, gaps, history, ...   the drafting table's own; carried untouched
//
// This file never writes the spec (GATE REF scans it like refplane.js and blueprint.js): the reference is a display
// and a yardstick, not an input to the aeroplane.
(function () {
'use strict';

// ===========================================================================
// THE NODE HALF — pure. tools/_ref_block_check.js (GATE REFBLOCK) holds it.
// ===========================================================================

// THE FIGURES THE FORM ASKS FOR, in the drafting table's keys (refs/pc6.json), with the unit a new entry takes. A
// figure already in a block keeps its own unit (the PC-6's power is in shp). `alias`: a key that answers for this one
// when it is absent (the PC-6's empty mass is its basic operating mass).
var FIGS = [
  ['geometry.span', 'span', 'm'], ['geometry.length', 'length', 'm'], ['geometry.height', 'height', 'm'],
  ['geometry.wingArea', 'wing area', 'm2'], ['geometry.chord', 'wing chord', 'm'],
  ['geometry.stabSpan', 'stabiliser span', 'm'], ['geometry.track', 'wheel track', 'm'],
  ['geometry.propDia', 'propeller', 'm'],
  ['specs.mtow', 'MTOW', 'kg'], ['specs.empty', 'empty mass', 'kg', 'specs.basicOperating'],
  ['specs.power', 'power', 'hp'], ['specs.seats', 'seats', ''], ['specs.fuel', 'fuel', 'l'],
  ['perf.Vs0', 'stall, flaps down', 'km/h'], ['perf.Vs1', 'stall, clean', 'km/h'],
  ['perf.cruise', 'cruise', 'km/h'], ['perf.Vmax', 'top speed', 'km/h'], ['perf.VNE', 'VNE', 'km/h'],
  ['perf.roc', 'climb', 'm/s'], ['perf.TO50', 'take-off over 15 m', 'm'], ['perf.LDG50', 'landing over 15 m', 'm'],
  ['perf.TOroll', 'take-off roll', 'm'], ['perf.LDGroll', 'landing roll', 'm'],
];
var FIG_GROUPS = [['geometry', 'geometry'], ['specs', 'masses and engine'], ['perf', 'performance']];
var IDENT = [['name', 'name'], ['maker', 'maker'], ['variant', 'variant'], ['engine', 'engine'], ['year', 'year']];

// a figure's number: a value, or the middle of a range; null when it is not a number
function figNum(f) {
  if (!f) return null;
  var v = f.v;
  if (Array.isArray(v) && v.length === 2 && isFinite(v[0]) && isFinite(v[1])) return (+v[0] + +v[1]) / 2;
  return typeof v === 'number' && isFinite(v) ? v : null;
}
function figOf(ref, key) {
  var F = ref && ref.figures;
  if (!F) return null;
  if (F[key]) return F[key];
  for (var i = 0; i < FIGS.length; i++) if (FIGS[i][0] === key && FIGS[i][3] && F[FIGS[i][3]]) return F[FIGS[i][3]];
  return null;
}
// the form's text -> a figure value: '15.87' a number, '2.5-2.6' a range, '' nothing (the figure goes), anything else
// kept as the words typed (the PC-6's CG envelope is a sentence)
function parseFig(txt) {
  var s = String(txt == null ? '' : txt).trim().replace(/,/g, '.');
  if (!s) return null;
  var m = /^(-?\d+(?:\.\d+)?)\s*(?:-|–|\.\.)\s*(-?\d+(?:\.\d+)?)$/.exec(s);
  if (m) return [+m[1], +m[2]];
  if (/^-?\d+(?:\.\d+)?$/.test(s)) return +s;
  return s;
}
function fmtFig(v) {
  if (v == null) return '';
  if (Array.isArray(v)) return v.join(' - ');
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}
// set (or clear, v null) one figure; returns the block. A new figure gets the form's unit and `src: 'user'`
function setFig(ref, key, v, unit) {
  ref.figures = ref.figures || {};
  if (v == null) { delete ref.figures[key]; return ref; }
  var f = ref.figures[key] || {};
  f.v = v;
  if (unit != null && unit !== '') f.unit = unit;
  else if (f.unit == null) for (var i = 0; i < FIGS.length; i++) if (FIGS[i][0] === key && FIGS[i][2]) f.unit = FIGS[i][2];
  if (!f.src) f.src = 'user';
  ref.figures[key] = f;
  return ref;
}

// ---- THE DESK'S VIEWS AS THE TABLE'S PROJECTION --------------------------------------------------------------------
// The desk (blueprint.js) knows a view as a cut of the sheet turned, mirrored and registered by its extent, at the
// sheet's one scale x the view's own `size`. The table (dt_core.js) knows it as a map: the sheet pixel of its ORIGIN
// (the spinner's tip; the hub head-on), pixels a metre, a turn and a mirror. The two describe one affine map, so the
// table's form is FOUND numerically (every candidate turn and mirror tried, the one that maps three sheet points the
// way the desk does kept) rather than derived by hand - the desk's turn is about its crop's centre and applied before
// its mirror, the table's about its origin and after - and GATE REFBLOCK holds the round trip.
//
// THE ORIGIN, in the view's oriented pixels: `anchor` when the view has one (a view seeded from a table projection
// keeps the table's origin exactly), else off the extent - the side view's nose at the middle of its leading edge, the
// plan's on the centreline, the front view's hub on the centreline at the side view's height above its ground line.
// `bvX` / `bvY` (metres) nudge the drawing against the aeroplane (+X moves it aft in side and plan, to starboard
// head-on; +Y up) - the garage's blueprint view writes them.
function deskMps(desk, v, B) {
  var m = B.bpMpp(desk.scale);
  return m ? m * (v.size > 0 ? v.size : 1) : null;
}
function deskBottom(v, d, B) {          // the oriented v of the view's ground: its ground line, else its extent's bottom
  var e = B.bpExt(v, d), g = v.ground;
  if (g && g.a) {
    var a = B.bpToOriented(v, g.a, d);
    if (!g.b) return a[1];
    var b = B.bpToOriented(v, g.b, d);
    return (a[1] + b[1]) / 2;
  }
  return e[3];
}
function deskAnchor(desk, v, B) {
  var d = B.bpDims(v);
  if (!d) return null;
  if (v.anchor && v.anchor.length === 2) return v.anchor.slice();
  var e = B.bpExt(v, d);
  var face = v.kind === 'top' ? 'top' : v.kind === 'front' ? 'front' : 'side';
  if (face === 'side') return [e[0], (e[1] + e[3]) / 2];
  if (face === 'top') return [e[0], (e[1] + e[3]) / 2];
  // front: the hub at the side view's own height above the ground, in this view's metres
  var u0 = (e[0] + e[2]) / 2, side = null;
  for (var i = 0; i < desk.views.length; i++) if (desk.views[i].kind === 'side') { side = desk.views[i]; break; }
  var mF = deskMps(desk, v, B);
  if (side && mF) {
    var sd = B.bpDims(side), sa = deskAnchor(desk, side, B), mS = deskMps(desk, side, B);
    if (sd && sa && mS) {
      var hS = (deskBottom(side, sd, B) - sa[1]) * mS;           // the side origin's height over its ground, metres
      return [u0, deskBottom(v, d, B) - hS / mF];
    }
  }
  return [u0, (e[1] + e[3]) / 2];
}
// a sheet pixel -> the view's metres, the desk's way
function deskMetres(desk, v, p, B) {
  var d = B.bpDims(v), a = deskAnchor(desk, v, B), mps = deskMps(desk, v, B);
  var q = B.bpToOriented(v, p, d);
  return [(q[0] - a[0]) * mps + (v.bvX || 0), -(q[1] - a[1]) * mps + (v.bvY || 0)];
}
// the table's projection of one desk view, or null (no scale, no cut)
function deskView(desk, v, B, C) {
  var d = B.bpDims(v), mps = deskMps(desk, v, B);
  if (!d || !mps) return null;
  var box = B.bpBox(v.pts), k = 1 / mps, kyR = v.kyR > 0 ? v.kyR : 1;
  // the sheet pixel of the metres' origin (the nudge moves the drawing, so the origin moves against it)
  var a = deskAnchor(desk, v, B);
  var o = B.bpFromOriented(v, [a[0] - (v.bvX || 0) / mps, a[1] + (v.bvY || 0) / mps], d);
  var cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2, s = Math.max(box[2] - box[0], box[3] - box[1]) / 3;
  var probes = [[cx, cy], [cx + s, cy], [cx, cy + s]], want = probes.map(function (p) { return deskMetres(desk, v, p, B); });
  var r = v.rot || 0, best = null, bestE = Infinity;
  var cands = [-r, r, 180 - r, 180 + r, -r + 90, -r - 90, r + 90, r - 90];
  for (var i = 0; i < cands.length; i++) for (var f = 0; f < 2; f++) {
    var rot = +(((cands[i] % 360) + 540) % 360 - 180).toFixed(9);
    var V = { box: box, ox: o[0], oy: o[1], k: k, rot: rot, flip: !!f };
    if (kyR !== 1) V.ky = k * kyR;
    var err = 0;
    for (var j = 0; j < probes.length; j++) {
      var m = C.fromPx(V, probes[j][0], probes[j][1]);
      err += Math.hypot(m[0] - want[j][0], m[1] - want[j][1]);
    }
    if (err < bestE) { bestE = err; best = V; }
  }
  if (best) {
    best.from = 'desk';
    // THE DRAWING'S OWN BOX (A0 28 Nov, on the first stills: a top view cut tilted on the sheet stood as a diamond): the
    // view's EXTENT - the straight box its ink fills, what the desk registers it by - as four sheet pixels, so the view
    // shows the drawing in its own frame and not the tilted crop around it (nor a neighbour's ink inside that crop)
    var e = B.bpExt(v, d), cl = [[e[0], e[1]], [e[2], e[1]], [e[2], e[3]], [e[0], e[3]]];
    best.clip = cl.map(function (q) { var p = B.bpFromOriented(v, q, d); return [+p[0].toFixed(2), +p[1].toFixed(2)]; });
  }
  return best;
}
// every desk view the table has a name for (side, top, front; the first of each kind)
function deskToViews(desk, B, C) {
  var out = {};
  if (!desk || !desk.views) return out;
  for (var i = 0; i < desk.views.length; i++) {
    var v = desk.views[i];
    if ((v.kind !== 'side' && v.kind !== 'top' && v.kind !== 'front') || out[v.kind]) continue;
    var V = deskView(desk, v, B, C);
    if (V) out[v.kind] = V;
  }
  return out;
}
// THE OTHER WAY: a table projection (drafting.html, table.js, a candidate's ref) seeded into a desk, so the reference
// section shows that sheet, pins it up in 3D and edits it. The desk's scale is the side view's (else the first);
// each view's `size` carries its own; its `anchor` keeps the table's origin exactly; a stretched sheet's `ky` rides as
// `kyR` (the desk's 3D pin-up ignores it, the projection keeps it).
function viewsToDesk(views, sheet, B, C) {
  var names = ['side', 'top', 'front'].filter(function (n) { return views && views[n] && views[n].k > 0; });
  if (!names.length) return null;
  var k0 = views[names.indexOf('side') >= 0 ? 'side' : names[0]].k;
  var desk = { v: 1, on: true, sheet: sheet || null, scale: { a: [0, 0], b: [k0, 0], len: 1, unit: 'm' },
    views: [], nextId: 1, sel: null, step: 'place',
    rig: { fore: 0, lat: 0, up: 0, pitch: 0, yaw: 0, alpha: 0.85, attitude: 'ground', over: false, placed: false } };
  for (var i = 0; i < names.length; i++) {
    var T = views[names[i]], box = T.box || (sheet ? [0, 0, sheet.w, sheet.h] : null);
    if (!box) continue;
    var dv = { id: desk.nextId++, kind: names[i], label: names[i], faces: 'side', shape: 'box',
      pts: [[box[0], box[1]], [box[2], box[1]], [box[2], box[3]], [box[0], box[3]]],
      rot: 0, flipH: false, flipV: false, ext: null, extAuto: true, ground: null, on: true, alpha: 1,
      paper: 'clear', cut: 0.12, ink: 'cyan', dx: 0, dy: 0, dz: 0, spin: 0, size: k0 / T.k };
    if (T.ky && T.ky !== T.k) dv.kyR = T.ky / T.k;
    // the desk's turn and mirror that reproduce the table's: tried, as deskView does the other way
    var o = C.toPx(T, 0, 0), best = null, bestE = Infinity;
    var r = T.rot || 0, cands = [-r, r, 180 - r, 180 + r];
    for (var c = 0; c < cands.length; c++) for (var fh = 0; fh < 2; fh++) for (var fv = 0; fv < 2; fv++) {
      var t = { pts: dv.pts, rot: B.bpNormDeg(cands[c]), flipH: !!fh, flipV: !!fv };
      var d = B.bpDims(t), a = B.bpToOriented(t, o, d), mps = 1 / T.k, err = 0;
      for (var j = 0; j < 3; j++) {
        var p = C.toPx(T, [1, 0, 0][j] + 0.5, [0, 1, 0][j] + 0.3);
        var q = B.bpToOriented(t, p, d);
        var X = (q[0] - a[0]) * mps, Y = -(q[1] - a[1]) * mps;
        err += Math.hypot(X - ([1, 0, 0][j] + 0.5), Y - ([0, 1, 0][j] + 0.3));
      }
      if (err < bestE) { bestE = err; best = { rot: t.rot, flipH: t.flipH, flipV: t.flipV, anchor: a }; }
    }
    dv.rot = best.rot; dv.flipH = best.flipH; dv.flipV = best.flipV; dv.anchor = best.anchor;
    desk.views.push(dv);
  }
  desk.sel = desk.views.length ? desk.views[0].id : null;
  return desk;
}
// the desk's state as the block keeps it: the session's own fields (the selected view, the step) left out
function deskForBlock(BP) {
  var o = JSON.parse(JSON.stringify(BP));
  delete o.sel; delete o.step;
  return o;
}

// ---- THE PLAQUE'S COMPARISON (REF-WIZARD 2; the user: "have a new plaque function compare quickly to ref figures") ----
// Only the figures the reference GIVES are compared (partial is the rule); a range is a match anywhere inside it. `ours`:
// the plaque's own numbers (genShakedown's sheet: Sw, empty, Vs, VCruise, climbRate) and the build's dimensions as the
// reference section measures them (span, length, height off the floor). A figure in another unit is converted when
// the unit is a common one, else left out (never guessed).
var CMP = [
  ['geometry.span', 'span', 'm', function (o) { return o.span; }, 0.02, 0.05],
  ['geometry.length', 'length', 'm', function (o) { return o.len; }, 0.02, 0.05],
  ['geometry.height', 'height', 'm', function (o) { return o.hgt; }, 0.03, 0.08],
  ['geometry.wingArea', 'wing area', 'm2', function (o) { return o.Sw; }, 0.03, 0.08],
  ['specs.empty', 'empty mass', 'kg', function (o) { return o.empty; }, 0.05, 0.12],
  ['perf.Vs1', 'stall, clean', 'km/h', function (o) { return o.Vs != null ? o.Vs * 3.6 : null; }, 0.05, 0.12],
  ['perf.cruise', 'cruise', 'km/h', function (o) { return o.VCruise != null ? o.VCruise * 3.6 : null; }, 0.05, 0.12],
  ['perf.roc', 'climb', 'm/s', function (o) { return o.climbRate; }, 0.10, 0.25],
];
var UNIT = { 'm': ['m', 1], 'ft': ['m', 0.3048], 'in': ['m', 0.0254], 'm2': ['m2', 1], 'ft2': ['m2', 0.09290304],
  'kg': ['kg', 1], 'lb': ['kg', 0.45359237], 'lbs': ['kg', 0.45359237], 'km/h': ['km/h', 1], 'kt': ['km/h', 1.852],
  'kts': ['km/h', 1.852], 'mph': ['km/h', 1.609344], 'm/s': ['m/s', 1], 'ft/min': ['m/s', 0.00508], 'fpm': ['m/s', 0.00508] };
function compare(ref, ours) {
  var out = [];
  for (var i = 0; i < CMP.length; i++) {
    var c = CMP[i], f = figOf(ref, c[0]);
    if (!f) continue;
    var u = UNIT[f.unit || c[2]], o = c[3](ours || {});
    if (!u || u[0] !== c[2] || o == null || !isFinite(o)) continue;
    var lo, hi;
    if (Array.isArray(f.v) && f.v.length === 2 && isFinite(f.v[0]) && isFinite(f.v[1])) { lo = Math.min(f.v[0], f.v[1]) * u[1]; hi = Math.max(f.v[0], f.v[1]) * u[1]; }
    else if (typeof f.v === 'number' && isFinite(f.v)) lo = hi = f.v * u[1];
    else continue;
    var near = o < lo ? lo : o > hi ? hi : o, d = near ? (o - near) / near : 0;
    out.push({ key: c[0], label: c[1], unit: c[2], ours: o, lo: lo, hi: hi, d: d,
      cls: Math.abs(d) <= c[4] ? 'ok' : Math.abs(d) <= c[5] ? 'warn' : 'bad', src: f.src || '' });
  }
  return out;
}

var NODE_API = { compare: compare, CMP: CMP, FIGS: FIGS, FIG_GROUPS: FIG_GROUPS, IDENT: IDENT, figNum: figNum, figOf: figOf, parseFig: parseFig,
  fmtFig: fmtFig, setFig: setFig, deskAnchor: deskAnchor, deskMetres: deskMetres, deskView: deskView,
  deskToViews: deskToViews, viewsToDesk: viewsToDesk, deskForBlock: deskForBlock };
if (typeof module !== 'undefined' && module.exports) { module.exports = NODE_API; return; }

// ===========================================================================
// THE VIEWER HALF: the CURRENT build's block, the sheet store, the change hook
// ===========================================================================
// garage.js binds the holder ({ get, set }: its own `ref` beside the spec, written into the autosave on set); before it
// binds, or in a page without a garage, the block is a plain variable here. Listeners hear every change: a load (the
// whole block replaced: `whole` true) or an edit.
var holder = null, local = null, fns = [];
function get() { return holder ? holder.get() : local; }
function put(r, whole) {
  if (holder) holder.set(r); else local = r;
  for (var i = 0; i < fns.length; i++) { try { fns[i](r, !!whole); } catch (e) {} }
}
// an edit: `fn(block)` changes a COPY of the block (one made when there is none), which then replaces it - so the
// envelope never shares an object with a closure that edits it later
function edit(fn) {
  var cur = get(), r = cur ? JSON.parse(JSON.stringify(cur)) : { what: 'flydiy-ref', v: 1 };
  var out = fn(r);
  put(out === undefined ? r : out, false);
  return get();
}

// ---- THE SHEET STORE: one IndexedDB store, by SHA-256, shared with drafting.html ----------------------------------
var DBN = 'drafting-table', ST = 'sheets';
function idb() {
  return new Promise(function (res) {
    try {
      var q = indexedDB.open(DBN, 1);
      q.onupgradeneeded = function () { q.result.createObjectStore(ST); };
      q.onsuccess = function () { res(q.result); };
      q.onerror = function () { res(null); };
    } catch (e) { res(null); }
  });
}
function sheetGet(hash) {
  if (!hash) return Promise.resolve(null);
  return idb().then(function (db) {
    if (!db) return null;
    return new Promise(function (res) {
      try {
        var t = db.transaction(ST).objectStore(ST).get(hash);
        t.onsuccess = function () { res(t.result || null); };
        t.onerror = function () { res(null); };
      } catch (e) { res(null); }
    });
  });
}
function sha256(blob) {
  return blob.arrayBuffer().then(function (buf) { return crypto.subtle.digest('SHA-256', buf); })
    .then(function (h) {
      return Array.prototype.map.call(new Uint8Array(h), function (b) { return (b < 16 ? '0' : '') + b.toString(16); }).join('');
    });
}
// keep a sheet; resolves its hash
function sheetPut(blob) {
  return sha256(blob).then(function (hash) {
    return idb().then(function (db) {
      if (!db) return hash;
      return new Promise(function (res) {
        try {
          var tx = db.transaction(ST, 'readwrite');
          tx.objectStore(ST).put(blob, hash);
          tx.oncomplete = function () { res(hash); };
          tx.onerror = function () { res(hash); };
        } catch (e) { res(hash); }
      });
    });
  });
}

// ---- THE REFERENCE SECTION'S FIGURES (the parts list's Reference > Figures; refplane.js hosts it) ------------------
// The identity and the published numbers, typed. Partial is the rule: a box left empty is a figure nobody has, and it
// is absent from the block (compared nowhere). A number, a range ('2.51-2.57') or words; the unit a figure was entered
// with is kept (the PC-6's power is in shp). `U`: REFPLANE.ui, the panel's own row grammar.
var figFolds = {}, figPaint = null;
fns.push(function (r, whole) { if (whole && figPaint) figPaint(); });
function textRow(U, host, label, val, onSet, title, unit) {
  var d = U.row(host, label, title);
  var i = document.createElement('input');
  i.type = 'text'; i.className = 'v refFigIn'; i.value = val; i.spellcheck = false;
  i.onchange = function () { onSet(i.value); };
  i.onkeydown = function (e) { if (e.key === 'Enter') i.blur(); };
  d.appendChild(i);
  if (unit != null) { var u = document.createElement('small'); u.className = 'refFigU'; u.textContent = unit; d.appendChild(u); }
  return i;
}
function summary() {
  var r = get();
  if (!r) return 'none';
  var n = r.figures ? Object.keys(r.figures).length : 0, I = r.identity || {};
  return (I.variant || I.name || 'unnamed') + ' · ' + n + ' figure' + (n === 1 ? '' : 's');
}
// THE GUIDE'S SUBSET (ref_wizard.js, the user 29 Nov: "present selected controls only, but using the normal slider
// interface"): a list of figure keys the form shows, or null for the whole form (the default)
var figOnly = null;
function panel(U) {
  var host = U.el('div', 'refFigs');
  var paint = function () {
    host.innerHTML = '';
    var r = get() || {}, I = r.identity || {};
    U.note(host, figOnly ? 'The figures you have, any of them - leave a box empty when it is not known. The plaque ' +
      'compares the build against them.' : 'The real aeroplane this build matches: its published numbers, any of them - leave a box empty when ' +
      'the figure is not known. They ride with the build and the plaque compares against them.');
    var idf = U.fold(host, 'identity', I.variant || I.name || '', figFolds.id !== false,
      function (o) { figFolds.id = o; });
    IDENT.forEach(function (p) {
      if (figOnly && p[0] !== 'name' && p[0] !== 'variant') return;
      textRow(U, idf, p[1], I[p[0]] == null ? '' : String(I[p[0]]), function (t) {
        edit(function (b) {
          b.identity = b.identity || {};
          var s = String(t).trim();
          if (s) b.identity[p[0]] = s; else delete b.identity[p[0]];
        });
      });
    });
    FIG_GROUPS.forEach(function (g) {
      var mine = FIGS.filter(function (f) { return f[0].indexOf(g[0] + '.') === 0 && (!figOnly || figOnly.indexOf(f[0]) >= 0); });
      if (!mine.length) return;
      var have = mine.filter(function (f) { return figOf(r, f[0]); }).length;
      var fb = U.fold(host, g[1], have ? have + ' given' : '', figFolds[g[0]] !== false,
        function (o) { figFolds[g[0]] = o; });
      mine.forEach(function (f) {
        var cur = figOf(r, f[0]);
        textRow(U, fb, f[1], cur ? fmtFig(cur.v) : '', function (t) {
          var v = parseFig(t);
          edit(function (b) {
            // an alias answering for this figure (the PC-6's basic operating mass) is edited where it lives
            var key = (b.figures && !b.figures[f[0]] && f[3] && b.figures[f[3]]) ? f[3] : f[0];
            setFig(b, key, v, null);
          });
          paint();
        }, (cur && cur.cond) || (cur && cur.src ? 'source: ' + cur.src : ''), (cur && cur.unit) || f[2]);
      });
    });
    // the figures the form has no box for (a drafting file's CG envelope, its seat stations ...): shown, kept
    var extra = Object.keys(r.figures || {}).filter(function (k) {
      for (var i = 0; i < FIGS.length; i++) if (FIGS[i][0] === k || FIGS[i][3] === k) return false;
      return true;
    });
    if (extra.length && !figOnly) {
      var xf = U.fold(host, 'other figures', extra.length + '', !!figFolds.x, function (o) { figFolds.x = o; });
      extra.forEach(function (k) {
        var f = r.figures[k];
        textRow(U, xf, k.replace(/^\w+\./, ''), fmtFig(f.v), function (t) {
          var v = parseFig(t);
          edit(function (b) { setFig(b, k, v, null); });
          paint();
        }, f.cond || '', f.unit || '');
      });
    }
  };
  paint();
  // a load (another build, the wizard's new reference) repaints the form
  figPaint = function () { if (host.isConnected) paint(); };
  return host;
}

window.REF_BLOCK = {
  panel: panel, summary: summary, compare: compare,
  FIGS: FIGS, FIG_GROUPS: FIG_GROUPS, IDENT: IDENT,
  figNum: figNum, figOf: figOf, parseFig: parseFig, fmtFig: fmtFig, setFig: setFig,
  deskToViews: deskToViews, viewsToDesk: viewsToDesk, deskForBlock: deskForBlock, deskMetres: deskMetres,
  // garage.js: the holder of the current build's block (`ref` beside its spec), and the load's news
  bind: function (h) { holder = h; },
  loaded: function () { var r = get(); for (var i = 0; i < fns.length; i++) { try { fns[i](r, true); } catch (e) {} } },
  get: get,
  // the whole block replaced (the wizard's new reference; null takes the reference away)
  set: function (r) { put(r ? JSON.parse(JSON.stringify(r)) : null, true); },
  edit: edit,
  on: function (fn) { if (typeof fn === 'function') fns.push(fn); },
  sheetGet: sheetGet, sheetPut: sheetPut,
  // has the build a projection a view can be drawn through?
  // the guide's subset of the form (null: the whole form), repainted where it stands
  only: function (keys) { figOnly = keys && keys.length ? keys.slice() : null; if (figPaint) figPaint(); },
  hasViews: function () { var r = get(); return !!(r && r.views && (r.views.side || r.views.top || r.views.front)); },
};

})();
