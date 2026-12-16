// bp_view.js — THE BLUEPRINT VIEW, STRAIGHT FROM THE GARAGE (REF-WIZARD, WS-101; the user 28 Nov: "Right now, plane
// accurate matching remains impossible or very hard. Probably we'll need the ability to switch to blueprint view,
// straight from the garage, as it is often simpler matching the outline than the full plane").
//
// A button on the garage's top bar (and the reference's Blueprint section) lays a flat, orthographic picture
// over the 3D view: the build's blueprint (the CURRENT build's reference block, ref_block.js) and, over it, the build
// drawn as its OUTLINE - side, top or front - in parts (body, glass, wing, tail, cowl, gear ...), live: every editor
// build redraws it, so a row moved in the properties column moves the line on the drawing.
//
// ONE PROJECTION. The outline is the drafting table's own reading of the garage's geometry (tools/drafting/dt_build.js
// collect: the body sheet and the drawing layers, part-tagged, in the table's frame - metres aft of the spinner's tip,
// above the thrust line, to starboard) and the sheet is placed by the table's own map (dt_core.js toPx / fromPx, the
// build's `ref.views`), so the garage, table.js, quickshot --sheet and GATE DRAFTING read one registration.
//
// It is a DISPLAY: it never writes the spec. The one thing it writes is the drawing's nudge against the aeroplane, into
// the reference block - the desk's `bvX` / `bvY` when the desk holds that view, else the table's origin.
//
// LITTLE UI (REF-WIZARD 4, the user 29 Nov: "there's too much UI. In my mind, it's simply the blueprint view replacing
// the 3d view"): over the view only the three tabs (side / top / front) and, when there is nothing to draw, a line
// saying why. The swap is the top bar's Blueprint button (and Esc); a double click or a double tap fits the view; the
// drawing snaps onto the build by itself the first time a desk view is shown; its opacity, its nudge (fore / aft, up /
// down) and a re-snap are slider rows in Reference plane > Blueprint (blueprint.js); the outline is one colour, the
// selected part's brighter.
(function () {
'use strict';

var VIEWS = [['side', 'side'], ['top', 'top'], ['front', 'front']];
var S = { open: false, view: 'side', zoom: 0, panX: 0, panY: 0, opacity: 0.6, hi: 0, autoSnap: {},
          tris: null, partsArr: null, rast: null, rastKey: '', img: null, imgHash: null, imgP: null,
          dirty: true, buildT: 0, rastT: 0, fitDone: {} };
var LS = 'flydiy.bpview';
try { var sv = JSON.parse(localStorage.getItem(LS) || '{}'); if (sv.view) S.view = sv.view;
  if (sv.opacity != null) S.opacity = +sv.opacity; } catch (e) {}
function keep() { try { localStorage.setItem(LS, JSON.stringify({ view: S.view, opacity: S.opacity })); } catch (e) {} }

var layer = null, cv = null, cx = null, bar = null, msg = null;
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
  cv = E('canvas'); cv.id = 'bpvCanvas'; layer.appendChild(cv); S.screenCv = cv;
  cx = cv.getContext('2d');
  // the three tabs, nothing else (the rest is in Reference plane > Blueprint; the way back is the top bar's button)
  bar = E('div'); bar.id = 'bpvBar';
  VIEWS.forEach(function (v) {
    btn(bar, v[1], function () { setView(v[0]); }, 'The ' + v[1] + ' view (double click on the drawing: all of it on screen)', 'bpvTab').dataset.v = v[0];
  });
  layer.appendChild(bar);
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
}
function size() {
  var r = layer.getBoundingClientRect(), d = window.devicePixelRatio || 1;
  var w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
}

// ---- the outline: the garage's own geometry, read the table's way -------------------------------------------------
// THE SWAP IS INSTANT (the user 28 Nov: "We should be able to swap the garage 3d view and the blueprint views without
// any loading or freeze"). Nothing here runs on the swap itself: opening and closing are a layer shown and hidden, the
// 3D scene untouched underneath. The two costly things - READING the aeroplane (dt_build.collectJob over the editor's
// live scene) and RASTERING its outline for the screen (dt_core.raster in slices of triangles, edges and colours in bands
// of rows) - are JOBS run a few milliseconds a frame (BUDGET), never in one go: the view shows the last outline moved
// with the pan and zoom until the next one lands. The read starts after a build settles, also while the view is shut
// when the build has a blueprint, so the first open finds it ready.
var BUDGET = { open: 6, shut: 3 };          // ms of work a frame: while the view is up, and behind the 3D view
var JOB = { read: null, rast: null, raf: 0 };
var RAF = window.requestAnimationFrame ? window.requestAnimationFrame.bind(window) : function (f) { return setTimeout(f, 16); };
function now() { return performance.now(); }
function inputs() {
  var U = window.CAGE_UI, DB = window.DT_BUILD, G2 = window.CAGE2;
  if (!U || !DB || !U.scene || !U.lastSheet) return null;
  var P = U.P || {};
  return { U: U, DB: DB, FS: ((G2 && G2.CAGE_UNIT) || 1) * (P.planeScale || 1) };
}
function took(B) {
  S.tris = B.tris; S.partsArr = B.parts; S.frame = B.frame; S.boxes = {}; S.rastKey = ''; S.dirty = false;
  if (S.snapWanted) { S.snapWanted = false; snap(); }    // a snap asked before the aeroplane was read
  else if (S.open) autoSnap();
}
// the whole read at once - only for a still (the wizard's save), never on the swap
function collect() {
  var I = inputs();
  if (!I) return false;
  try { I.U.scene.updateMatrixWorld(true); took(I.DB.collect({ THREE: window.THREE }, I.U.scene, I.U.lastSheet, I.FS, I.U.scene)); }
  catch (e) { S.tris = null; console.warn('blueprint view: the outline could not be read', e); return false; }
  return true;
}
function startRead() {
  var I = inputs();
  if (!I || !I.DB.collectJob) return false;
  try { I.U.scene.updateMatrixWorld(true); JOB.read = I.DB.collectJob({ THREE: window.THREE }, I.U.scene, I.U.lastSheet, I.FS, I.U.scene); }
  catch (e) { JOB.read = null; return false; }
  pump();
  return true;
}
// the plane's extent in a view's metres (for the fit, the snap), once a read
function planeBox(view) {
  var T = S.tris, Cc = C();
  if (!T || !Cc) return null;
  S.boxes = S.boxes || {};
  if (S.boxes[view] !== undefined) return S.boxes[view];
  var b = [1e9, 1e9, -1e9, -1e9];
  for (var i = 0; i < T.length; i += 3) {
    var q = Cc.proj(view, T[i], T[i + 1], T[i + 2]);
    if (q[0] < b[0]) b[0] = q[0]; if (q[1] < b[1]) b[1] = q[1];
    if (q[0] > b[2]) b[2] = q[0]; if (q[1] > b[3]) b[3] = q[1];
  }
  return (S.boxes[view] = b[2] > b[0] ? b : null);
}
// the screen: view metres -> canvas pixels, pan + zoom (zoom: canvas px a metre; Y up)
function scr(X, Y) { return [S.panX + X * S.zoom, S.panY - Y * S.zoom]; }
function rastKey() {
  return [S.view, cv.width, cv.height, S.zoom.toFixed(4), S.panX.toFixed(1), S.panY.toFixed(1), S.hi, S.tris ? S.tris.length : 0,
    S.frame ? S.frame.tipZ : 0].join('|');
}
// THE SELECTED PART, BRIGHTER: the garage's part (editor.js select) read as the table's part classes; the root, or a
// part the table has no class for, leaves the whole outline in its one colour
var HI_OF = { wings: ['wing', 'strut'], wingCtl: ['wing'], wingPanel2: ['wing', 'strut'], wingCtl2: ['wing'],
  stab: ['stab'], fin: ['fin'], tail: ['fin', 'stab'], gear: ['gear', 'float'], mains: ['gear'], floats: ['float'],
  cowl: ['cowl'], engine: ['engine', 'cowl'], fuselage: ['body', 'glass', 'pillar', 'waist'],
  nose: ['body'], cabin: ['body', 'glass', 'pillar', 'waist'], pax: ['body', 'glass', 'waist'], boom: ['body'], tailcone: ['body'] };
function hiMask(key) {
  var Cc = C(), names = HI_OF[key], m = 0;
  if (!Cc || !names) return 0;
  names.forEach(function (n) { if (Cc.PID[n] != null) m |= 1 << Cc.PID[n]; });
  return m;
}
// a raster job for the screen as it is: the triangles in slices, then the edges and the colours in bands of rows
function startRaster() {
  var Cc = C();
  if (!Cc || !S.tris) return;
  var key = rastKey();
  if ((S.rast && key === S.rastKey) || (JOB.rast && JOB.rast.key === key)) return;
  var W = cv.width, H = cv.height;
  // the grids are kept between rasters of one size (a full-screen allocation a pan was a frame's worth on a desktop);
  // cleared band by band as the job reaches them
  var G = BUF.W === W && BUF.H === H ? BUF : (BUF = { W: W, H: H, id: new Uint8Array(W * H), zb: new Float32Array(W * H), e: new Uint8Array(W * H) });
  JOB.rast = { key: key, W: W, H: H, view: S.view, tris: S.tris, parts: S.partsArr, phase: -1, t: 0, y: 0,
    Vs: { ox: S.panX, oy: S.panY, k: S.zoom, rot: 0, flip: false }, zoom: S.zoom, panX: S.panX, panY: S.panY,
    id: G.id, zb: G.zb, e: G.e, im: null, c: null, g: null, hi: S.hi };
  pump();
}
var BUF = {};
function stepRaster(R, until) {
  var Cc = C(), W = R.W, H = R.H;
  if (R.phase === -1) {                                  // the grids cleared, 64 rows a slice
    while (R.y < H) {
      var a = R.y * W, b = Math.min(H, R.y + 64) * W;
      R.id.fill(0, a, b); R.zb.fill(-1e9, a, b); R.e.fill(0, a, b);
      R.y = Math.min(H, R.y + 64);
      if (now() > until && R.y < H) return false;
    }
    R.phase = 0; R.y = 0;
  }
  if (R.phase === 0) {                                   // the triangles, the clock read every 64 (a big one on screen is slow)
    while (R.t < R.parts.length) {
      Cc.raster(R.view, R.tris, R.parts, R.Vs, W, H, 0, 0, R.zb, R.id, R.t, R.t + 64);
      R.t += 64;
      if (now() > until) return false;
    }
    R.phase = 1; R.y = 0;
    R.c = document.createElement('canvas'); R.c.width = W; R.c.height = H;
    R.g = R.c.getContext('2d');
    R.im = R.g.createImageData(W, H);
  }
  if (R.phase === 1) {                                   // the edges and their colours, 16 rows a band
    var one = [214, 40, 40], dim = [150, 70, 70], lit = [255, 190, 0], D = R.im.data, e = R.e, ins = Cc.PID.inside, hm = R.hi;
    // two pixels wide (the pixel, its right and lower neighbours): a one-pixel edge reads as a dotted line over a drawing
    var lw = Math.max(2, Math.round(1.5 * (window.devicePixelRatio || 1)));
    while (R.y < H) {
      var y1 = Math.min(H, R.y + 16);
      Cc.edges(R.id, W, H, e, R.y, y1);
      for (var i = R.y * W; i < y1 * W; i++) {
        var p = e[i]; if (!p || p === ins) continue;    // the inside is the table's check, not a line to match
        var c3 = hm ? ((hm >> p) & 1 ? lit : dim) : one, x = i % W;   // a part picked: the rest steps back
        for (var dy = 0; dy < lw; dy++) for (var dx = 0; dx < lw; dx++) {
          if (x + dx >= W) continue;
          var j = i + dx + dy * W; if (j >= e.length) continue;
          D[j * 4] = c3[0]; D[j * 4 + 1] = c3[1]; D[j * 4 + 2] = c3[2]; D[j * 4 + 3] = 255;
        }
      }
      // the band onto the canvas as it is done (its last lines again with the next band: the lines are drawn two wide)
      var y0p = Math.max(0, R.y - lw);
      R.g.putImageData(R.im, 0, 0, 0, y0p, W, y1 - y0p);
      R.y = y1;
      if (now() > until && R.y < H) return false;
    }
    S.rast = { cv: R.c, zoom: R.zoom, panX: R.panX, panY: R.panY };
    S.rastKey = R.key;
    return true;
  }
  return true;
}
// THE PUMP: one rAF loop while a job is owed, BUDGET ms of it a frame
function pump() {
  if (JOB.raf) return;
  JOB.raf = RAF(function tick() {
    JOB.raf = 0;
    var until = now() + (S.open ? BUDGET.open : BUDGET.shut), landed = false;
    try {
      if (JOB.read) {
        if (JOB.read.step(Math.max(0, until - now()))) { took(JOB.read.result()); JOB.read = null; if (S.open) { startRaster(); landed = true; } }
      }
      if (!JOB.read && JOB.rast && now() < until) {
        if (JOB.rast.key !== rastKey() && S.open) JOB.rast = null, startRaster();
        if (JOB.rast && stepRaster(JOB.rast, until)) { JOB.rast = null; landed = true; }
      }
    } catch (e) { JOB.read = null; JOB.rast = null; console.warn('blueprint view:', e); }
    if (landed && S.open) paintNow();
    if (JOB.read || JOB.rast) pump();
  });
}
// the raster for the screen once it stands still (a pan or a zoom in progress moves the last one)
function rasterSoon() {
  clearTimeout(S.rastT);
  S.rastT = setTimeout(function () { if (S.open) startRaster(); }, 90);
}
// the whole raster at once - only for a still
function raster() {
  startRaster();
  var R = JOB.rast;
  if (R) { stepRaster(R, Infinity); JOB.rast = null; }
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
  if (Vv && Cc && (Vv.clip || Vv.box)) {
    var bx = Vv.box, pts = Vv.clip && Vv.clip.length >= 3 ? Vv.clip : [[bx[0], bx[1]], [bx[2], bx[1]], [bx[2], bx[3]], [bx[0], bx[3]]];
    box = [1e9, 1e9, -1e9, -1e9];
    pts.forEach(function (p) { var m = Cc.fromPx(Vv, p[0], p[1]);
      box[0] = Math.min(box[0], m[0]); box[1] = Math.min(box[1], m[1]); box[2] = Math.max(box[2], m[0]); box[3] = Math.max(box[3], m[1]); });
  }
  if (b && box) box = [Math.min(b[0], box[0]), Math.min(b[1], box[1]), Math.max(b[2], box[2]), Math.max(b[3], box[3])];
  else box = box || b || [-1, -1, 10, 3];
  var top = cv === S.screenCv ? 150 * (window.devicePixelRatio || 1) : 0;   // the garage's top chrome and the bar (a still has none)
  S.zoom = Math.min(W / (box[2] - box[0]), (H - top) / (box[3] - box[1])) * 0.9;
  S.panX = W / 2 - (box[0] + box[2]) / 2 * S.zoom;
  S.panY = top + (H - top) / 2 + (box[1] + box[3]) / 2 * S.zoom;
  S.fitDone[S.view] = b ? true : 'sheet'; S.moved = false;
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
  // fitted once a view; a fit made before the aeroplane was read is made again when it lands, unless the hand moved it
  if (!S.zoom || !S.fitDone[S.view] || (S.fitDone[S.view] === 'sheet' && S.tris && !S.moved)) fit();
  // the sheet, through the view's map: sheet px -> view metres (affine) -> screen
  if (Vv && Cc) {
    var o = Cc.fromPx(Vv, 0, 0), ax = Cc.fromPx(Vv, 1, 0), ay = Cc.fromPx(Vv, 0, 1);
    var s0 = scr(o[0], o[1]), s1 = scr(ax[0], ax[1]), s2 = scr(ay[0], ay[1]);
    cx.save();
    cx.setTransform(s1[0] - s0[0], s1[1] - s0[1], s2[0] - s0[0], s2[1] - s0[1], s0[0], s0[1]);
    var bx = Vv.box || (S.img ? [0, 0, S.img.naturalWidth, S.img.naturalHeight] : null);
    // the paper: the drawing's own box (`clip`, the desk's extent: straight in the view's frame), else the crop
    var poly = Vv.clip && Vv.clip.length >= 3 ? Vv.clip : bx ? [[bx[0], bx[1]], [bx[2], bx[1]], [bx[2], bx[3]], [bx[0], bx[3]]] : null;
    if (poly) {
      cx.beginPath(); poly.forEach(function (p, i) { if (i) cx.lineTo(p[0], p[1]); else cx.moveTo(p[0], p[1]); }); cx.closePath();
      cx.fillStyle = '#f6f4ee'; cx.fill(); cx.clip();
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
  // the raster follows when the view stands still (a job: pump above)
  if (cv === S.screenCv) rasterSoon();
  paintMsg();
}
function paintNow() { if (drawQ) { cancelAnimationFrame(drawQ); drawQ = 0; } paint(); }
function paintMsg() {
  if (cv !== S.screenCv) return;
  var r = ref(), Vv = V(), t = '';
  if (!r || !(r.views && (r.views.side || r.views.top || r.views.front)))
    t = 'No blueprint on this aeroplane yet: pick one, or load your own, in Reference plane > Blueprint.';
  else if (!Vv) t = 'This aeroplane\'s blueprint has no ' + S.view + ' view: cut one at the desk.';
  else if (!S.img) t = r.image && r.image.sha256 ? 'The sheet is not on this device - add the image at the desk (it is kept here, never uploaded).' : '';
  if (!S.tris) t = (t ? t + ' ' : '') + 'The outline appears with the next build.';
  msg.textContent = t; msg.hidden = !t;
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
  if (!pb && (JOB.read || S.dirty)) { S.snapWanted = true; if (!JOB.read) startRead(); return; }
  if (!E || !pb) { if (msg && S.open) { msg.textContent = 'Nothing to snap: this view is registered on the drafting table\'s marks, or the outline is not read yet.'; msg.hidden = false; } return; }
  var b = E.box, gy = E.ground != null ? E.ground : b[1], dX, dY;
  if (S.view === 'side') { dX = pb[0] - b[0]; dY = pb[1] - gy; }
  else if (S.view === 'top') { dX = pb[0] - b[0]; dY = (pb[1] + pb[3]) / 2 - (b[1] + b[3]) / 2; }
  else { dX = (pb[0] + pb[2]) / 2 - (b[0] + b[2]) / 2; dY = pb[1] - gy; }
  B.api.set(E.id, 'bvX', +(E.bvX + dX).toFixed(4));
  B.api.set(E.id, 'bvY', +(E.bvY + dY).toFixed(4));
  draw();
}

// THE SNAP BY ITSELF: a desk view never snapped nor nudged (no bvX / bvY at all) is snapped the first time it is shown
// with the outline read - once a sheet and view in this page, so a drawing moved back by hand stays where it was put
function autoSnap() {
  var B = window.BLUEPRINT, r = ref(), st = B && B.state ? B.state() : null, dv = null;
  if (!S.open || !r || !r.desk || !st || !st.views) return;
  for (var i = 0; i < st.views.length; i++) if (st.views[i].kind === S.view) { dv = st.views[i]; break; }
  if (!dv || dv.bvX != null || dv.bvY != null) return;
  var k = (r.image && r.image.sha256 || '') + '|' + S.view;
  if (S.autoSnap[k]) return;
  S.autoSnap[k] = true;
  snap();
}

// ---- pointer: drag to pan, wheel / pinch to zoom, a double click or tap to fit -----------------------------------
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
      S.zoom = pinch.z * k; S.panX = mx - (mx - pinch.px) * k; S.panY = my - (my - pinch.py) * k; S.moved = true; draw(); return;
    }
    S.panX += (e.clientX - prev[0]) * d; S.panY += (e.clientY - prev[1]) * d; S.moved = true; draw();
  });
  var tap = { t: 0, x: 0, y: 0 }, down = null;
  cv.addEventListener('pointerdown', function (e) { down = [e.clientX, e.clientY, now()]; });
  var up = function (e) {
    ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null;
    // a double tap (a touch has no dblclick): two short taps in the same place
    if (e.type === 'pointerup' && e.pointerType === 'touch' && down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 12 && now() - down[2] < 300) {
      if (now() - tap.t < 350 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 30) { tap.t = 0; fit(); draw(); }
      else tap = { t: now(), x: e.clientX, y: e.clientY };
    }
  };
  cv.addEventListener('dblclick', function () { fit(); draw(); });
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', function (e) {
    e.preventDefault();
    var r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1;
    var mx = (e.clientX - r.left) * d, my = (e.clientY - r.top) * d, k = Math.exp(-e.deltaY * 0.0015);
    S.zoom *= k; S.panX = mx - (mx - S.panX) * k; S.panY = my - (my - S.panY) * k; S.moved = true; draw();
  }, { passive: false });
}

// ---- the doors ----------------------------------------------------------------------------------------------------
function setView(v) {
  S.view = v; keep(); S.rastKey = ''; paintBar(); draw(); autoSnap();
  // the Blueprint section's rows are the shown view's (its nudge)
  if (window.BLUEPRINT && window.BLUEPRINT.repaint) window.BLUEPRINT.repaint();
}
// THE SWAP: a layer shown or hidden, nothing built, nothing read on the way (the jobs above do that between frames);
// the 3D view keeps drawing underneath, so the way back is as instant as the way in. The framing a view was left at is
// kept for the next open.
function open(view) {
  build();
  if (view) S.view = view;
  S.open = true; layer.hidden = false;
  document.body.classList.add('bpvOpen');
  if (window.BLUEPRINT && window.BLUEPRINT.boot) window.BLUEPRINT.boot();
  size(); paintBar();
  // the outline read afresh when builds ran since the last read (a load, a new aeroplane): a job, between frames
  if ((S.dirty || !S.tris) && !JOB.read) startRead();
  sheet();
  draw();
  autoSnap();
  if (window.EDITOR_SELECTED) window.BP_VIEW.hi(window.EDITOR_SELECTED());
  if (typeof window.REF_ON_CHANGE === 'function') window.REF_ON_CHANGE();
}
function close() {
  if (!layer) return;
  S.open = false; layer.hidden = true;
  JOB.rast = null;                                       // a screen raster is for a screen that is not there now
  document.body.classList.remove('bpvOpen');
  if (typeof window.REF_ON_CHANGE === 'function') window.REF_ON_CHANGE();
}
// every editor build ends here (editor.js applyVis): the outline follows the rows, read once the builds settle - while
// the view is up, and behind the 3D view when the build has a blueprint to be seen over (so the first open is ready)
function after() {
  S.dirty = true;
  clearTimeout(S.buildT);
  if (!S.open && !(RB() && RB().hasViews && RB().hasViews())) return;
  S.buildT = setTimeout(function () { if (S.open || (RB() && RB().hasViews())) startRead(); }, S.open ? 140 : 600);
}
if (RB()) RB().on(function (r, whole) {
  // a blueprint arriving (the desk, a load, the wizard) is a reason to read the aeroplane behind the 3D view too
  if (!S.open) {
    if ((S.dirty || !S.tris) && !JOB.read && RB().hasViews()) {
      clearTimeout(S.buildT); S.buildT = setTimeout(function () { if (!JOB.read && (S.dirty || !S.tris)) startRead(); }, 600);
    }
    return;
  }
  if (whole) S.fitDone = {};
  sheet(); draw(); autoSnap();
});

// THE MAIN WHEELS' TRACK off the outline: the gear's lowest 12 cm, each side's mean span station
function track() {
  var T = S.tris, P = S.partsArr, Cc = C();
  if (!T || !Cc) return null;
  var g = Cc.PID.gear, lo = 1e9, i;
  for (i = 0; i < P.length; i++) if (P[i] === g) for (var e = 0; e < 3; e++) lo = Math.min(lo, T[i * 9 + e * 3 + 1]);
  if (lo > 1e8) return null;
  var sL = 0, nL = 0, sR = 0, nR = 0;
  for (i = 0; i < P.length; i++) {
    if (P[i] !== g) continue;
    for (var f = 0; f < 3; f++) {
      var h = T[i * 9 + f * 3 + 1], s = T[i * 9 + f * 3 + 2];
      if (h > lo + 0.12 || Math.abs(s) < 0.15) continue;      // the wheels' bottoms, not a centreline wheel
      if (s > 0) { sR += s; nR++; } else { sL += s; nL++; }
    }
  }
  return nL && nR ? sR / nR - sL / nL : null;
}
// A VIEW AS MATCHED, for the build's record (the wizard's last step): drawn whole into a canvas of its own, fitted,
// and handed back as a JPEG; the screen's own view is left as it was
function snapshot(view, w, h) {
  build();
  if (S.dirty || !S.tris) { if (collect()) S.dirty = false; }
  var keep = { cv: cv, cx: cx, view: S.view, zoom: S.zoom, panX: S.panX, panY: S.panY, fitDone: S.fitDone, rast: S.rast,
    rastKey: S.rastKey, open: S.open };
  var c = document.createElement('canvas'); c.width = w || 960; c.height = h || 540;
  cv = c; cx = c.getContext('2d'); S.view = view; S.fitDone = {}; S.rastKey = ''; S.open = true;
  var go = function () {
    fit(); S.fitDone[view] = true;
    raster(); paint(); clearTimeout(S.rastT);
    return new Promise(function (res) { c.toBlob(function (b) { res(b); }, 'image/jpeg', 0.85); });
  };
  var done = function (b) {
    cv = keep.cv; cx = keep.cx; S.view = keep.view; S.zoom = keep.zoom; S.panX = keep.panX; S.panY = keep.panY;
    S.fitDone = keep.fitDone; S.rast = keep.rast; S.rastKey = keep.rastKey; S.open = keep.open;
    if (S.open) draw();
    return b;
  };
  return sheet().then(go).then(done, function () { done(null); return null; });
}

window.BP_VIEW = {
  // REF-WIZARD 2: the wizard's handles - the snap, the build's box in a view (metres), the track, a matched still
  snap: snap, box: function (v) { return planeBox(v || S.view); },
  // REF-WIZARD 4: the Blueprint section's rows (the sheet's opacity, the view shown) and the editor's selection
  opacity: function (v) { if (v != null) { S.opacity = +v; keep(); draw(); } return S.opacity; },
  view: function () { return S.view; },
  hi: function (key) { var m = hiMask(key); if (m !== S.hi) { S.hi = m; S.rastKey = ''; draw(); } },
  track: track, snapshot: snapshot,
  open: open, close: close, after: after, sheet: function () { if (S.open) { sheet(); draw(); } },
  toggle: function (v) { if (S.open) close(); else open(v); return S.open; },
  isOpen: function () { return S.open; },
  setView: setView,
  // for a rig and the console: the state, and the outline's last read
  state: S,
};

})();
