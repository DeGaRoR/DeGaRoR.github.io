// ref_wizard.js — "NEW FROM REF": THE GARAGE'S OWN SLIDERS, A FEW AT A TIME (REF-WIZARD 4, WS-101).
//
// The user 28 Nov: "the new plane from reference is crap. It expects a json starting file"; then 29 Nov, on the first
// guide (a card of its own over the view, its own form, its own buttons): "there's too much UI. In my mind, it's simply
// the blueprint view replacing the 3d view in most cases, and for the new plane wizard, it should probably just present
// selected controls only, but using the normal slider interface. Like a slider sub selection to help newbies."
//
// So the guide builds NO controls. It is one line at the head of the properties column (the step, back / next, and
// "all controls" to leave it) and, per step, a choice of what that column shows:
//   1 start      the aeroplane on the stand, or the garage's own new-plane chooser (new_plane.js)
//   2 numbers    Reference plane > Figures, the form cut to the quick figures (REF_BLOCK.only)
//   3 blueprint  Reference plane > Blueprint, as it is (the library, the desk)
//   4 side       the blueprint view on side, the column cut to the sections' and lengths' rows (EDITOR_GUIDE)
//   5 top        on top: the wing's planform, the stabiliser, the fin
//   6 front      head-on: the wing's height and dihedral, the stabiliser's height, the fin's height, the track
// and at the end the shelf's own Save, the side, top and front views as matched kept with the build first (ref.shots).
// The rows are the panel's own: a figure, a row moved here is the same as moved anywhere else, and leaving the guide
// leaves the build as it stands. The plaque's "against the reference" section compares (app.js, REF_BLOCK.compare).
(function () {
'use strict';

// the guide's subset, one list per matching step: the row keys of the part table (tools/_cage_parts.js). A key the
// aeroplane on the stand has no row for (no boom, no passenger bay) is simply not there.
var ROWS = {
  side: ['roofY', 'keelY', 'noseLen', 'frNoseTopY', 'frNoseBotY', 'pilotLen', 'frWinTopY', 'frCabTopY', 'frCabBotY',
    'paxCount', 'paxLen', 'paxLen2', 'paxLen3', 'paxLen4', 'paxLen5', 'paxLen6', 'frPaxTopY', 'frPaxBotY',
    'boomLen', 'aftRoofY', 'aftKeelY', 'rodY', 'tailLen', 'tailRoofY', 'tailKeelY'],
  top: ['wgSpan', 'wgChord', 'wgChordTip', 'wgCrankAt', 'wgCrankChord', 'wgCrankX', 'wgTipX', 'wgDx',
    'stSpan', 'stChord', 'stChordTip', 'stSweep', 'stZ', 'finChord', 'finChordTip', 'finSweep', 'finZ'],
  front: ['wgDy', 'wgParaH', 'wgDihedral', 'wgDihedralOut', 'stY', 'finHeight', 's1X'],
};
// the figures the numbers step shows (the rest stay in Reference plane > Figures)
var QUICK = ['geometry.span', 'geometry.length', 'geometry.height', 'geometry.wingArea', 'specs.mtow', 'specs.empty',
  'specs.power', 'perf.Vs1', 'perf.cruise'];
// [key, title, one line of help]. The title is one word: the strip is ONE line, on a 375 px phone too (the user 30 Nov:
// "in the phone, the pack of controls takes too much room. It needs to fit on a single line"); the help says the rest.
var STEPS = [
  ['start', 'Start', 'Match the aeroplane on the stand, or start from one of the garage\'s designs.'],
  ['numbers', 'Figures', 'The real aeroplane: its name and the figures you have - any of them, leave the rest empty.'],
  ['sheet', 'Blueprint', 'Pick a prepared sheet, or load your own at the desk: scale it, cut the side, top and front views.'],
  ['side', 'Side', 'Sections and lengths: move the rows until the outline lies on the drawing.'],
  ['top', 'Top', 'The wing\'s planform, the stabiliser and the fin, from above.'],
  ['front', 'Front', 'The wing\'s height and dihedral, the stabiliser\'s height, the fin\'s height, the track.'],
];
// the figure each matching step's line reads off the outline: [figure, word, how]
var NUMS = { side: [['geometry.length', 'length', 'x']], top: [['geometry.span', 'span', 'y']],
  front: [['geometry.track', 'track', 'track']] };

var W = { open: false, i: 0, npWatch: 0 };
var strip = null, hint = null;
function RB() { return window.REF_BLOCK || null; }
function BV() { return window.BP_VIEW || null; }
function EG() { return window.EDITOR_GUIDE || null; }
function E(tag, cls, txt) { var d = document.createElement(tag); if (cls) d.className = cls; if (txt != null) d.textContent = txt; return d; }
function btn(host, label, fn, title, cls) {
  var b = E('button', 'pill' + (cls ? ' ' + cls : ''), label);
  b.type = 'button'; if (title) b.title = title; b.onclick = fn; host.appendChild(b); return b;
}

function build() {
  if (strip) return true;
  var props = document.getElementById('edProps'), head = document.getElementById('edPropHead');
  if (!props || !head) return false;
  strip = E('div'); strip.id = 'rwStrip'; strip.hidden = true;
  hint = E('div'); hint.id = 'rwHint'; hint.hidden = true;
  props.insertBefore(strip, head);
  props.insertBefore(hint, head);
  return true;
}

function paint() {
  var st = STEPS[W.i], last = W.i === STEPS.length - 1;
  strip.innerHTML = '';
  btn(strip, '‹', function () { go(W.i - 1); }, 'The step before').disabled = W.i === 0;
  var t = E('span', 'rwT', st[1]); t.appendChild(E('em', null, (W.i + 1) + ' / ' + STEPS.length)); strip.appendChild(t);
  btn(strip, last ? 'save' : 'next ›', function () { if (last) finish(); else go(W.i + 1); },
    last ? 'Save it on the shelf: the build, its reference and the side, top and front views as matched' : 'The next step', 'on');
  btn(strip, 'all controls', function () { close(); }, 'Leave the guide: every row again, the build as it stands');
  hint.innerHTML = '';
  hint.appendChild(document.createTextNode(st[2]));
  if (st[0] === 'start') {
    var b = E('div');
    btn(b, 'the aeroplane on the stand', function () { go(W.i + 1); }, 'Add the reference to the build you have open');
    btn(b, 'a new design', function () { newDesign(); }, 'The garage\'s new-plane chooser; the guide goes on once it is built');
    hint.appendChild(b);
  }
  if (NUMS[st[0]]) hint.appendChild(E('div', 'rwNum', numbers(st[0])));
  hint.hidden = false;
}
// ours against the reference, off the outline: one line, only what both sides have
function numbers(view) {
  var R = RB(), V = BV(), r = R && R.get(), out = [];
  if (!R || !V) return '';
  var box = V.box ? V.box(view) : null;
  NUMS[view].forEach(function (f) {
    var ref = R.figNum(R.figOf(r, f[0])), ours = null;
    if (box && f[2] === 'x') ours = box[2] - box[0];
    else if (box && f[2] === 'y') ours = box[3] - box[1];
    else if (f[2] === 'track' && V.track) ours = V.track();
    if (ours == null) return;
    var s = f[1] + ' ' + ours.toFixed(2) + ' m';
    if (ref) { var d = (ours - ref) / ref * 100; s += ' · reference ' + ref.toFixed(2) + ' m (' + (d > 0 ? '+' : '') + d.toFixed(1) + ' %)'; }
    out.push(s);
  });
  return out.join(' · ');
}

// THE STEP: what the column shows, and which view is up
function go(j) {
  if (j < 0 || j >= STEPS.length) return;
  W.i = j;
  var k = STEPS[j][0], R = RB(), G = EG(), V = BV(), sel = window.EDITOR_SELECT;
  if (R && R.only) R.only(k === 'numbers' ? QUICK : null);
  if (ROWS[k]) {
    if (window.EDITOR_SET_VIEW) window.EDITOR_SET_VIEW('shape');   // the structure rows (the tabs are hidden in the guide)
    if (sel) sel('craft');
    if (G) G.set(ROWS[k]);
    if (V) { if (V.state && V.state.fitDone) delete V.state.fitDone[k]; V.open(k); }
  } else {
    // the start step shows no rows (the choice is in the hint); the reference's steps build their own column
    if (G) G.set(k === 'start' ? ['-'] : null);
    if (V && V.isOpen()) V.close();
    if (sel && k === 'numbers') sel('ref.fig');
    if (sel && k === 'sheet') sel('ref.bp');
  }
  paint();
}
function newDesign() {
  var N = window.NEW_PLANE;
  if (!N || !N.open || N.open() === false) return;
  clearInterval(W.npWatch);
  W.npWatch = setInterval(function () {
    if (N.isOpen && N.isOpen()) return;
    clearInterval(W.npWatch);
    if (W.open && W.i === 0) go(1);
  }, 400);
}
// the side, top and front views as matched, small JPEGs in the sheet store, named in the block; then the shelf's Save
function shots() {
  var V = BV(), R = RB(), r = R && R.get();
  if (!V || !V.snapshot || !R || !r || !r.views) return Promise.resolve(null);
  var out = [], p = Promise.resolve();
  ['side', 'top', 'front'].forEach(function (k) {
    if (!r.views[k]) return;
    p = p.then(function () { return V.snapshot(k, 960, 540); }).then(function (blob) {
      if (!blob) return null;
      return R.sheetPut(blob).then(function (h) { out.push({ view: k, sha256: h, date: new Date().toISOString().slice(0, 16) }); });
    });
  });
  return p.then(function () { if (out.length) R.edit(function (b) { b.shots = out; }); return out; });
}
function finish() {
  shots().then(function () {
    close();
    var s = document.getElementById('gSave');
    if (s) s.click();
  });
}

// PARKED (WS-551, 23 Dec 2026): the user, "Get rid of new from ref under the plane menu, and Park that whole functionality,
// it did not work well". The file stays in the tree and in the build, unreachable: no button opens it (body.html), and
// open() refuses while this is true. The drafting table's page (drafting.html) and tools/drafting/ are not parked.
var REF_WIZARD_PARKED = true;
function open() {
  if (REF_WIZARD_PARKED) return false;
  if (!build()) return false;
  W.open = true; strip.hidden = false;
  go(0);
  return true;
}
function close() {
  if (!strip) return;
  clearInterval(W.npWatch);
  W.open = false; strip.hidden = true; hint.hidden = true;
  if (RB() && RB().only) RB().only(null);
  if (EG()) EG().set(null);
  if (BV() && BV().isOpen()) BV().close();
}
// the numbers line follows the outline (a read lands after every build)
if (RB()) RB().on(function () { if (W.open) paint(); });
setInterval(function () { if (W.open && NUMS[STEPS[W.i][0]] && document.visibilityState !== 'hidden') {
  var n = hint && hint.querySelector('.rwNum'), t = numbers(STEPS[W.i][0]);
  if (n && n.textContent !== t) n.textContent = t; } }, 700);

window.REF_WIZARD = { open: open, close: close, go: go, isOpen: function () { return W.open; }, state: W, STEPS: STEPS,
  ROWS: ROWS, QUICK: QUICK, shots: shots, parked: REF_WIZARD_PARKED };

})();
