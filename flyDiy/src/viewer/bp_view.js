// bp_view.js — THE BLUEPRINT VIEW, STRAIGHT FROM THE GARAGE (REF-WIZARD, WS-101; the user 28 Nov: "Right now, plane
// accurate matching remains impossible or very hard. Probably we'll need the ability to switch to blueprint view,
// straight from the garage, as it is often simpler matching the outline than the full plane").
//
// A switch in the garage (the Indicators menu, the reference's Blueprint section) lays a flat, orthographic picture
// over the 3D view: the build's blueprint (the CURRENT build's reference block, ref_block.js) and, over it, the build
// drawn as its OUTLINE - side, top or front - in parts (body, glass, wing, tail, cowl, gear ...), live: every editor
// build redraws it, so a row moved in the properties column moves the line on the drawing.
//
// ONE PROJECTION. The outline is the drafting table's own reading of the garage's geometry (tools/drafting/dt_build.js
// collect: the body sheet and the drawing layers, part-tagged, in the table's frame - metres aft of the spinner's tip,
// above the thrust line, to starboard) and the sheet is placed by the table's own map (dt_core.js toPx / fromPx, the
// build's `ref.views`), so the garage, table.js, quickshot --sheet and GATE DRAFTING read one registration.
//
// It is a DISPLAY: it never writes the spec. The one thing it writes is the drawing's nudge against the aeroplane (the
// arrows), into the reference block - the desk's `bvX` / `bvY` when the desk holds that view, else the table's origin.
(function () {
'use strict';

var VIEWS = [['side', 'side'], ['top', 'top'], ['front', 'front']];
var S = { open: false, view: 'side', zoom: 0, panX: 0, panY: 0, opacity: 0.6, parts: true,
          tris: null, partsArr: null, rast: null, rastKey: '', img: null, imgHash: null, imgP: null,
          dirty: true, buildT: 0, rastT: 0, fitDone: {} };
var LS = 'flydiy.bpview';
try { var sv = JSON.parse(localStorage.getItem(LS) || '{}'); if (sv.view) S.view = sv.view;
  if (sv.opacity != null) S.opacity = +sv.opacity; if (sv.parts != null) S.parts = !!sv.parts; } catch (e) {}
function keep() { try { localStorage.setItem(LS, JSON.stringify({ view: S.view, opacity: S.opacity, parts: S.parts })); } catch (e) {} }

var layer = null, cv = null, cx = null, bar = null, msg = null, readout = null;
function C() { return window.DT_CORE || null; }
function RB() { return window.REF_BLOCK || null; }
function ref() { var R = RB(); return R ? R.get() : null; }
function V() { var r = ref(); return r && r.views ? r.views[S.view] || null : null; }

// ---- the DOM: a layer under the garage's floating chrome, over the 3D view ---------------------------------------
function E(tag, cls, txt) { var d = document.createElement(tag); if (cls) d.className = cls; if (txt != null) d.textContent = txt; return d; }
function btn(host, label, fn, title, cls) {
  var b = E('button', 'pill' + (cls ? ' ' + cls : ''), label);
  b.type = 'button'; if (title) b.title = title; b.onclick = fn; host.appendChild(b); return b;
}
function build() {
  if (layer) return;
  var host = document.getElementById('edView') || document.body;
  layer = E('div'); layer.id = 'bpvLayer';
  cv = E('canvas'); cv.id = 'bpvCanvas'; layer.appendChild(cv);
  cx = cv.getContext('2d');
  bar = E('div'); bar.id = 'bpvBar';
  VIEWS.forEach(function (v) {
    btn(bar, v[1], function () { setView(v[0]); }, 'The ' + v[1] + ' view', 'bpvTab').dataset.v = v[0];
  });
  var op = E('input'); op.type = 'range'; op.min = 0; op.max = 1; op.step = 0.05; op.value = S.opacity;
  op.title = 'The blueprint\'s opacity'; op.className = 'bpvOp';
  op.oninput = function () { S.opacity = +op.value; keep(); draw(); };
  bar.appendChild(op);
  btn(bar, 'parts', function (e) { S.parts = !S.parts; keep(); S.rastKey = ''; paintBar(); draw(); },
    'The outline in its parts\' colours, or one line', 'bpvParts');
  var nud = E('span', 'bpvNudge');
  [['←', -1, 0], ['→', 1, 0], ['↑', 0, 1], ['↓', 0, -1]].forEach(function (a) {
    btn(nud, a[0], function (e) { nudge(a[1] * (e.shiftKey ? 0.1 : 0.01), a[2] * (e.shiftKey ? 0.1 : 0.01)); },
      'Move the drawing against the aeroplane by 1 cm (shift: 10 cm)');
  });
  bar.appendChild(nud);
  btn(bar, 'snap', function () { snap(); }, 'Line the drawing up with the build: the nose, the ground (or the bottom) and ' +
    'the centreline - then the arrows for the last centimetres');
  btn(bar, 'fit', function () { fit(); draw(); }, 'The whole view on screen');
  btn(bar, 'desk', function () { if (window.BLUEPRINT && window.BLUEPRINT.open) window.BLUEPRINT.open(); },
    'The blueprint desk: load the sheet, scale it, cut the views');
  btn(bar, '✕', function () { close(); }, 'Back to the 3D view', 'bpvClose');
  layer.appendChild(bar);
  readout = E('div'); readout.id = 'bpvRead'; layer.appendChild(readout);
  msg = E('div'); msg.id = 'bpvMsg'; layer.appendChild(msg);
  host.insertBefore(layer, host.firstChild);
  layer.hidden = true;
  bindPointer();
  window.addEventListener('resize', function () { if (S.open) { size(); S.rastKey = ''; draw(); } });
  window.addEventListener('keydown', function (e) {
    if (!S.open) return;
    var t = e.target && e.target.tagName;
    if (t === 'INPUT' || t === 'SELECT' || t === 'TEXTAREA') return;
    var d = e.shiftKey ? 0.1 : 0.01;
    if (e.key === 'Escape') { close(); e.preventDefault(); }
    else if (e.key === 'ArrowLeft') { nudge(-d, 0); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { nudge(d, 0); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { nudge(0, d); e.preventDefault(); }
    else if (e.key === 'ArrowDown') { nudge(0, -d); e.preventDefault(); }
  });
}
function paintBar() {
  if (!bar) return;
  bar.querySelectorAll('.bpvTab').forEach(function (b) { b.classList.toggle('on', b.dataset.v === S.view); });
  var p = bar.querySelector('.bpvParts'); if (p) p.classList.toggle('on', S.parts);
}
function size() {
  var r = layer.getBoundingClientRect(), d = window.devicePixelRatio || 1;
  cv.width = Math.max(1, Math.round(r.width * d)); cv.height = Math.max(1, Math.round(r.height * d));
}

// ---- the outline: the garage's own geometry, read the table's way -------------------------------------------------
function collect() {
  var U = window.CAGE_UI, DB = window.DT_BUILD, G2 = window.CAGE2;
  if (!U || !DB || !U.scene || !U.lastSheet) return false;
  var P = U.P || {}, FS = ((G2 && G2.CAGE_UNIT) || 1) * (P.planeScale || 1);
  try {
    U.scene.updateMatrixWorld(true);
    var B = DB.collect({ THREE: window.THREE }, U.scene, U.lastSheet, FS, U.scene);
    S.tris = B.tris; S.partsArr = B.parts; S.frame = B.frame;
  } catch (e) { S.tris = null; console.warn('blueprint view: the outline could not be read', e); return false; }
  S.rastKey = '';
  return true;
}
// the plane's extent in a view's metres (for the first fit)
function planeBox(view) {
  var T = S.tris, Cc = C();
  if (!T || !Cc) return null;
  var b = [1e9, 1e9, -1e9, -1e9];
  for (var i = 0; i < T.length; i += 3) {
    var q = Cc.proj(view, T[i], T[i + 1], T[i + 2]);
    if (q[0] < b[0]) b[0] = q[0]; if (q[1] < b[1]) b[1] = q[1];
    if (q[0] > b[2]) b[2] = q[0]; if (q[1] > b[3]) b[3] = q[1];
  }
  return b[2] > b[0] ? b : null;
}
// the screen: view metres -> canvas pixels, pan + zoom (zoom: canvas px a metre; Y up)
function scr(X, Y) { return [S.panX + X * S.zoom, S.panY - Y * S.zoom]; }
function raster() {
  var Cc = C(), W = cv.width, H = cv.height;
  if (!Cc || !S.tris) { S.rast = null; return; }
  var key = [S.view, W, H, S.zoom.toFixed(4), S.panX.toFixed(1), S.panY.toFixed(1), S.parts, S.tris.length].join('|');
  if (key === S.rastKey && S.rast) return;
  // the screen as a table view: origin at the pan, k the zoom, no turn
  var Vs = { ox: S.panX, oy: S.panY, k: S.zoom, rot: 0, flip: false };
  var id = Cc.raster(S.view, S.tris, S.partsArr, Vs, W, H, 0, 0);
  var e = Cc.edges(id, W, H);
  var c = document.createElement('canvas'); c.width = W; c.height = H;
  var g = c.getContext('2d'), im = g.createImageData(W, H), D = im.data;
  var col = {};
  Cc.PARTS.forEach(function (p, i) { var h = Cc.COLOURS[p]; if (h) col[i] = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; });
  var one = [214, 40, 40];
  // two pixels wide (the pixel, its right and lower neighbours): a one-pixel edge reads as a dotted line over a drawing
  var lw = Math.max(2, Math.round(1.5 * (window.devicePixelRatio || 1)));
  for (var i = 0; i < e.length; i++) {
    var p = e[i]; if (!p) continue;
    if (p === Cc.PID.inside) continue;               // the inside is the table's check, not a line to match
    var c3 = S.parts ? (col[p] || [0, 0, 0]) : one, x = i % W;
    for (var dy = 0; dy < lw; dy++) for (var dx = 0; dx < lw; dx++) {
      if (x + dx >= W) continue;
      var j = i + dx + dy * W; if (j >= e.length) continue;
      D[j * 4] = c3[0]; D[j * 4 + 1] = c3[1]; D[j * 4 + 2] = c3[2]; D[j * 4 + 3] = 255;
    }
  }
  g.putImageData(im, 0, 0);
  S.rast = { cv: c, zoom: S.zoom, panX: S.panX, panY: S.panY };
  S.rastKey = key;
}

// ---- the sheet: the build's reference image, by hash ---------------------------------------------------------------
function sheet() {
  var r = ref(), h = r && r.image && r.image.sha256, R = RB();
  if (!h || !R) { S.img = null; S.imgHash = null; return Promise.resolve(null); }
  if (h === S.imgHash && (S.img || S.imgP)) return S.imgP || Promise.resolve(S.img);
  S.imgHash = h; S.img = null;
  S.imgP = R.sheetGet(h).then(function (b) {
    if (!b || S.imgHash !== h) return null;
    return new Promise(function (res) {
      var u = URL.createObjectURL(b), im = new Image();
      im.onload = function () { if (S.imgHash === h) S.img = im; res(im); };
      im.onerror = function () { URL.revokeObjectURL(u); res(null); };
      im.src = u;
    });
  }).then(function (im) { S.imgP = null; draw(); return im; });
  return S.imgP;
}

// ---- drawing ------------------------------------------------------------------------------------------------------
function fit() {
  var Cc = C(), Vv = V(), b = planeBox(S.view);
  var W = cv.width, H = cv.height, box = null;
  if (Vv && Cc && Vv.box) {
    var bx = Vv.box, pts = [[bx[0], bx[1]], [bx[2], bx[1]], [bx[2], bx[3]], [bx[0], bx[3]]];
    box = [1e9, 1e9, -1e9, -1e9];
    pts.forEach(function (p) { var m = Cc.fromPx(Vv, p[0], p[1]);
      box[0] = Math.min(box[0], m[0]); box[1] = Math.min(box[1], m[1]); box[2] = Math.max(box[2], m[0]); box[3] = Math.max(box[3], m[1]); });
  }
  if (b && box) box = [Math.min(b[0], box[0]), Math.min(b[1], box[1]), Math.max(b[2], box[2]), Math.max(b[3], box[3])];
  else box = box || b || [-1, -1, 10, 3];
  var top = 150 * (window.devicePixelRatio || 1);          // the garage's top chrome and the bar
  S.zoom = Math.min(W / (box[2] - box[0]), (H - top) / (box[3] - box[1])) * 0.9;
  S.panX = W / 2 - (box[0] + box[2]) / 2 * S.zoom;
  S.panY = top + (H - top) / 2 + (box[1] + box[3]) / 2 * S.zoom;
  S.fitDone[S.view] = true;
}
var drawQ = 0;
function draw() {
  if (!S.open || drawQ) return;
  drawQ = requestAnimationFrame(function () { drawQ = 0; paint(); });
}
function paint() {
  var W = cv.width, H = cv.height, Cc = C(), Vv = V();
  cx.setTransform(1, 0, 0, 1, 0, 0);
  cx.fillStyle = '#16191e'; cx.fillRect(0, 0, W, H);
  if (!S.zoom || !S.fitDone[S.view]) fit();
  // the sheet, through the view's map: sheet px -> view metres (affine) -> screen
  if (Vv && Cc) {
    var o = Cc.fromPx(Vv, 0, 0), ax = Cc.fromPx(Vv, 1, 0), ay = Cc.fromPx(Vv, 0, 1);
    var s0 = scr(o[0], o[1]), s1 = scr(ax[0], ax[1]), s2 = scr(ay[0], ay[1]);
    cx.save();
    cx.setTransform(s1[0] - s0[0], s1[1] - s0[1], s2[0] - s0[0], s2[1] - s0[1], s0[0], s0[1]);
    var bx = Vv.box || (S.img ? [0, 0, S.img.naturalWidth, S.img.naturalHeight] : null);
    if (bx) {
      cx.beginPath(); cx.rect(bx[0], bx[1], bx[2] - bx[0], bx[3] - bx[1]); cx.clip();
      cx.fillStyle = '#f6f4ee'; cx.fillRect(bx[0], bx[1], bx[2] - bx[0], bx[3] - bx[1]);
      if (S.img) { cx.globalAlpha = S.opacity; cx.drawImage(S.img, 0, 0); cx.globalAlpha = 1; }
    }
    cx.restore();
  }
  // the outline: the last raster, moved with the pan / zoom until the next one lands
  if (S.rast) {
    var k = S.zoom / S.rast.zoom;
    cx.imageSmoothingEnabled = false;
    cx.setTransform(k, 0, 0, k, S.panX - S.rast.panX * k, S.panY - S.rast.panY * k);
    cx.drawImage(S.rast.cv, 0, 0);
    cx.setTransform(1, 0, 0, 1, 0, 0);
  }
  // the origin: the spinner's tip (the hub head-on) - what the drawing is registered on
  var oc = scr(0, 0), d = window.devicePixelRatio || 1;
  cx.strokeStyle = '#e03131'; cx.lineWidth = 1.5 * d;
  cx.beginPath(); cx.arc(oc[0], oc[1], 6 * d, 0, 7); cx.stroke();
  // the raster follows when the view stands still
  clearTimeout(S.rastT);
  // (a raster that lands repaints once; the next pass finds the same key and stops)
  S.rastT = setTimeout(function () { if (!S.open) return; var key0 = S.rastKey; raster(); if (S.rastKey !== key0) paint(); }, 90);
  paintMsg();
}
function paintMsg() {
  var r = ref(), Vv = V(), t = '';
  if (!r || !(r.views && (r.views.side || r.views.top || r.views.front)))
    t = 'No blueprint on this aeroplane yet: load and scale one at the desk (Reference plane > Blueprint), then come back.';
  else if (!Vv) t = 'This aeroplane\'s blueprint has no ' + S.view + ' view: cut one at the desk.';
  else if (!S.img) t = r.image && r.image.sha256 ? 'The sheet is not on this device - add the image at the desk (it is kept here, never uploaded).' : '';
  if (!S.tris) t = (t ? t + ' ' : '') + 'The outline appears with the next build.';
  msg.textContent = t; msg.hidden = !t;
  var I = (r && r.identity) || {};
  readout.textContent = (I.variant || I.name || '') + (Vv && Vv.from === 'desk' ? '' : Vv ? ' · the drafting table\'s registration' : '');
}

// ---- the nudge: the drawing against the aeroplane, in metres ------------------------------------------------------
function nudge(dX, dY) {
  var r = ref(), B = window.BLUEPRINT, Cc = C(), R = RB();
  if (!r || !R || !Cc || !r.views || !r.views[S.view]) return;
  var st = B && B.state ? B.state() : null, dv = null;
  if (r.desk && st && st.views) for (var i = 0; i < st.views.length; i++) if (st.views[i].kind === S.view) { dv = st.views[i]; break; }
  if (dv && B.api && B.api.set) {
    B.api.set(dv.id, 'bvX', +((dv.bvX || 0) + dX).toFixed(4));
    B.api.set(dv.id, 'bvY', +((dv.bvY || 0) + dY).toFixed(4));
  } else {
    // a table registration (no desk view): the origin moves against the drawing
    R.edit(function (b) {
      var T = b.views[S.view], p = Cc.toPx(T, -dX, -dY);
      Cc.placeOrigin(T, +p[0].toFixed(3), +p[1].toFixed(3));
    });
  }
  draw();
}

// THE SNAP: the drawing's extent (the desk's, the box the ink fills) laid on the build's - the side view's nose and
// ground line (else its bottom), the plan's nose and centreline, the front view's centreline and ground - through the
// same nudge the arrows write. A table registration (no desk view) is already placed on its marks: nothing to snap.
function snap() {
  var B = window.BLUEPRINT, E = B && B.extentM ? B.extentM(S.view) : null, pb = planeBox(S.view);
  if (!E || !pb) { msg.textContent = 'Nothing to snap: this view is registered on the drafting table\'s marks, or the outline is not read yet.'; msg.hidden = false; return; }
  var b = E.box, gy = E.ground != null ? E.ground : b[1], dX, dY;
  if (S.view === 'side') { dX = pb[0] - b[0]; dY = pb[1] - gy; }
  else if (S.view === 'top') { dX = pb[0] - b[0]; dY = (pb[1] + pb[3]) / 2 - (b[1] + b[3]) / 2; }
  else { dX = (pb[0] + pb[2]) / 2 - (b[0] + b[2]) / 2; dY = pb[1] - gy; }
  B.api.set(E.id, 'bvX', +(E.bvX + dX).toFixed(4));
  B.api.set(E.id, 'bvY', +(E.bvY + dY).toFixed(4));
  draw();
}

// ---- pointer: drag to pan, wheel / pinch to zoom ------------------------------------------------------------------
function bindPointer() {
  var ptrs = new Map(), pinch = null;
  cv.addEventListener('pointerdown', function (e) {
    cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 2) { var a = Array.from(ptrs.values()); pinch = { d: Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]), z: S.zoom, px: S.panX, py: S.panY, mx: (a[0][0] + a[1][0]) / 2, my: (a[0][1] + a[1][1]) / 2 }; }
  });
  cv.addEventListener('pointermove', function (e) {
    if (!ptrs.has(e.pointerId)) return;
    var prev = ptrs.get(e.pointerId), d = window.devicePixelRatio || 1;
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 2 && pinch) {
      var a = Array.from(ptrs.values()), dd = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]);
      var r = cv.getBoundingClientRect(), k = dd / pinch.d, mx = (pinch.mx - r.left) * d, my = (pinch.my - r.top) * d;
      S.zoom = pinch.z * k; S.panX = mx - (mx - pinch.px) * k; S.panY = my - (my - pinch.py) * k; draw(); return;
    }
    S.panX += (e.clientX - prev[0]) * d; S.panY += (e.clientY - prev[1]) * d; draw();
  });
  var up = function (e) { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', function (e) {
    e.preventDefault();
    var r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1;
    var mx = (e.clientX - r.left) * d, my = (e.clientY - r.top) * d, k = Math.exp(-e.deltaY * 0.0015);
    S.zoom *= k; S.panX = mx - (mx - S.panX) * k; S.panY = my - (my - S.panY) * k; draw();
  }, { passive: false });
}

// ---- the doors ----------------------------------------------------------------------------------------------------
function setView(v) { S.view = v; keep(); S.rastKey = ''; paintBar(); draw(); }
function open(view) {
  build();
  if (view) S.view = view;
  S.open = true; layer.hidden = false;
  document.body.classList.add('bpvOpen');
  if (window.BLUEPRINT && window.BLUEPRINT.boot) window.BLUEPRINT.boot();
  size(); paintBar();
  // the outline read afresh: builds that ran while the view was shut (a load, a new aeroplane) are not in the last one
  if (S.dirty || !S.tris) { if (collect()) S.dirty = false; }
  sheet(); S.fitDone = {};
  draw();
  if (typeof window.REF_ON_CHANGE === 'function') window.REF_ON_CHANGE();
}
function close() {
  if (!layer) return;
  S.open = false; layer.hidden = true;
  document.body.classList.remove('bpvOpen');
  if (typeof window.REF_ON_CHANGE === 'function') window.REF_ON_CHANGE();
}
// every editor build ends here (editor.js applyVis): the outline follows the rows, read once the builds settle
function after() {
  S.dirty = true;
  if (!S.open) return;
  clearTimeout(S.buildT);
  S.buildT = setTimeout(function () { if (S.open && collect()) { S.dirty = false; draw(); } }, 140);
}
if (RB()) RB().on(function (r, whole) {
  if (!S.open) return;
  if (whole) S.fitDone = {};
  sheet(); draw();
});

window.BP_VIEW = {
  open: open, close: close, after: after, sheet: function () { if (S.open) { sheet(); draw(); } },
  toggle: function (v) { if (S.open) close(); else open(v); return S.open; },
  isOpen: function () { return S.open; },
  setView: setView,
  // for a rig and the console: the state, and the outline's last read
  state: S,
};

})();
