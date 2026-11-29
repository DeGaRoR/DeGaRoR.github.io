// ref_wizard.js — NEW PLANE FROM A REFERENCE, AS A GUIDED FLOW IN THE GARAGE (REF-WIZARD, WS-101; the user 28 Nov: "the
// new plane from reference is crap. It expects a json starting file. It should work as user interfaces for - registering
// the reference properties - uploading and treating the blueprints, using the existing blueprint matching interface
// available from the reference item of the parts list. Then it should simply offer simplified views, projected against
// the blueprints and allow matching first the different sections and their length, then the top profile, wing profile
// and fins and stabs, then the front profile wing height, stabs height, wheel track, then simply get the build into the
// garage together with the screenshots, have a new plaque function compare quickly to ref figures and we're good. The
// original references should be accepted partial.").
//
// A card in the garage's view, step by step, over the garage's own parts: nothing here makes geometry or keeps a copy
// of anything. The reference is the build's block (ref_block.js), the blueprint is the desk's (blueprint.js, the same
// desk the parts list's Reference > Blueprint opens), the views are the blueprint view's (bp_view.js), the rows are the
// properties column's (the step selects the part), the save is the shelf's (GARAGE_SPEC.save), the comparison is the
// plaque's (REF_BLOCK.compare). Every step can be skipped and come back to: partial is the rule.
(function () {
'use strict';

var STEPS = [
  ['ref', 'The real aeroplane', 'Its name and the published numbers you have - any of them. Leave a box empty when ' +
    'the figure is not known; more figures wait in Reference plane > Figures.'],
  ['start', 'Start from', 'The aeroplane on the stand, or the closest of the garage\'s designs - matched from there.'],
  ['sheet', 'The blueprint', 'Load the three-view at the desk: scale it on a figure, cut the side, top and front ' +
    'views, mark the ground line.'],
  ['sections', 'Sections and lengths', 'From the side: the nose, the cabin, the passenger bays, the boom and the tail ' +
    'post, each where the drawing has it. Move a section\'s rows - the outline follows.'],
  ['top', 'Top: wing, fins and stabs', 'From above: the wing\'s planform (span, chords, sweep), the stabiliser and the ' +
    'fin\'s station.'],
  ['front', 'Front: heights and track', 'Head-on: the wing\'s height and dihedral, the stabiliser\'s height, the wheel ' +
    'track.'],
  ['done', 'Into the garage', 'Name it and save it: the build keeps its reference and the three matched views; the ' +
    'plaque compares it with the figures you gave.'],
];
// the figures the first step asks (the rest are in the Figures section)
var QUICK = ['geometry.span', 'geometry.length', 'geometry.height', 'geometry.wingArea', 'specs.mtow', 'specs.empty',
  'specs.power', 'perf.Vs1', 'perf.cruise'];
// each matching step: the view, the parts it opens, and the figure its numbers line reads
var MATCH = {
  sections: { view: 'side', parts: [['nose', 'Nose'], ['cabin', 'Cabin'], ['pax', 'Passenger bay'], ['boom', 'Boom'],
    ['tailcone', 'Tail cone'], ['fuselage', 'Fuselage section']], fig: [['geometry.length', 'length', 'x']] },
  top: { view: 'top', parts: [['wings', 'Wing'], ['stab', 'Stabiliser'], ['fin', 'Fin']],
    fig: [['geometry.span', 'span', 'y'], ['geometry.length', 'length', 'x']] },
  front: { view: 'front', parts: [['wings', 'Wing (placement)'], ['stab', 'Stabiliser (seat)'], ['mains', 'Main gear (track)']],
    fig: [['geometry.span', 'span', 'x'], ['geometry.track', 'track', 'track']] },
};

var W = { open: false, i: 0, draft: null, snapped: {} };
var card = null;
function RB() { return window.REF_BLOCK || null; }
function GS() { return window.GARAGE_SPEC || null; }
function D() { return window.CAGE_DESIGN || null; }
function E(tag, cls, txt) { var d = document.createElement(tag); if (cls) d.className = cls; if (txt != null) d.textContent = txt; return d; }
function btn(host, label, fn, title, cls) {
  var b = E('button', 'pill' + (cls ? ' ' + cls : ''), label); b.type = 'button';
  if (title) b.title = title; b.onclick = fn; host.appendChild(b); return b;
}
function cur() { var R = RB(); return R ? R.get() : null; }

// ---- the card --------------------------------------------------------------------------------------------------
function build() {
  if (card) return;
  var host = document.getElementById('edView') || document.body;
  card = E('div'); card.id = 'rwCard';
  host.appendChild(card);
  if (RB()) RB().on(function () { if (W.open && STEPS[W.i][0] === 'sheet') paint(); });
}
function paint() {
  if (!card) return;
  var st = STEPS[W.i];
  card.innerHTML = '';
  var head = E('div', 'rwHead');
  head.appendChild(E('b', null, 'New plane from a reference'));
  var dots = E('span', 'rwDots');
  STEPS.forEach(function (s, j) {
    var d = E('button', 'rwDot' + (j === W.i ? ' on' : '') + (j < W.i ? ' done' : ''), String(j + 1));
    d.type = 'button'; d.title = s[1]; d.onclick = function () { go(j); }; dots.appendChild(d);
  });
  head.appendChild(dots);
  btn(head, '✕', close, 'Close the guide (the build and its reference stay as they are)', 'rwX');
  card.appendChild(head);
  // the matching steps are a compact strip on a phone (phone.css: the drawing keeps the view, the rows keep the sheet)
  card.classList.toggle('rwCompact', !!MATCH[st[0]]);
  card.appendChild(E('h3', null, st[1]));
  card.appendChild(E('p', 'rwWhat', st[2]));
  var body = E('div', 'rwBody');
  card.appendChild(body);
  ({ ref: stepRef, start: stepStart, sheet: stepSheet, sections: stepMatch, top: stepMatch, front: stepMatch,
     done: stepDone })[st[0]](body, st[0]);
  var nav = E('div', 'rwNav');
  btn(nav, '‹ back', function () { go(W.i - 1); }).disabled = W.i === 0;
  var sp = E('span'); sp.style.flex = '1'; nav.appendChild(sp);
  if (W.i < STEPS.length - 1) btn(nav, st[0] === 'ref' || st[0] === 'start' ? 'next ›' : 'next step ›', function () { go(W.i + 1); }, null, 'on');
  card.appendChild(nav);
}
function go(j) {
  if (j < 0 || j >= STEPS.length) return;
  var leaving = STEPS[W.i][0];
  if (leaving === 'ref') keepDraft();
  W.i = j;
  var s = STEPS[j][0], M = MATCH[s];
  // the matching steps are the blueprint view's; the others give the 3D view back
  if (M && window.BP_VIEW) {
    // framed afresh for the step, above this card (bp_view's fit keeps it clear)
    if (window.BP_VIEW.state && window.BP_VIEW.state.fitDone) delete window.BP_VIEW.state.fitDone[M.view];
    window.BP_VIEW.open(M.view);
    if (!W.snapped[M.view]) { W.snapped[M.view] = true; setTimeout(function () { if (window.BP_VIEW.snap) window.BP_VIEW.snap(); }, 400); }
    if (M.parts[0] && window.EDITOR_SELECT) { try { window.EDITOR_SELECT(M.parts[0][0]); } catch (e) {} }
  } else if (window.BP_VIEW && window.BP_VIEW.isOpen()) window.BP_VIEW.close();
  paint();
}

// ---- 1. the reference: identity and the quick figures, held as a draft until the build is chosen ---------------
function draftBlock() {
  if (!W.draft) W.draft = JSON.parse(JSON.stringify(cur() || { what: 'flydiy-ref', v: 1 }));
  return W.draft;
}
function keepDraft() {
  // the draft goes into the build on the start step; if the build already carries this reference, at once
  if (W.started && W.draft) { var d = W.draft; RB().edit(function (r) { r.identity = d.identity; r.figures = d.figures; }); }
}
function stepRef(body) {
  var R = RB(), d = draftBlock(), I = d.identity || (d.identity = {});
  var t = E('div', 'rwForm');
  [['name', 'name', 'Pilatus PC-6 Turbo-Porter'], ['variant', 'exact variant', 'PC-6/B2-H4'], ['engine', 'engine', 'PT6A-27, 550 shp']].forEach(function (p) {
    var l = E('label', null, p[1]); var i = E('input'); i.type = 'text'; i.value = I[p[0]] || ''; i.placeholder = p[2];
    i.onchange = function () { var s = i.value.trim(); if (s) I[p[0]] = s; else delete I[p[0]]; keepDraft(); };
    l.appendChild(i); t.appendChild(l);
  });
  QUICK.forEach(function (k) {
    var f = R.FIGS.filter(function (x) { return x[0] === k; })[0], fv = R.figOf(d, k);
    var l = E('label', null, f[1]); var i = E('input'); i.type = 'text'; i.inputMode = 'decimal';
    i.value = fv ? R.fmtFig(fv.v) : ''; i.placeholder = (fv && fv.unit) || f[2];
    i.onchange = function () { R.setFig(d, k, R.parseFig(i.value), null); keepDraft(); };
    l.appendChild(i); l.appendChild(E('small', null, (fv && fv.unit) || f[2])); t.appendChild(l);
  });
  body.appendChild(t);
  body.appendChild(E('p', 'rwNote', 'The span or the length scales the blueprint; the rest is compared on the plaque.'));
}

// ---- 2. start from: the stand, or one of the garage's designs ---------------------------------------------------
function stepStart(body) {
  var d = D(), list = E('div', 'rwCards');
  var keep = btn(list, 'the aeroplane on the stand', function () { startFrom(null); },
    'Match the build you have open: the reference is added to it');
  if (W.startKey === '_stand') keep.classList.add('on');
  ((d && d.ARCHETYPES) || []).forEach(function (a) {
    if (d.archInactive && d.archInactive(a)) return;
    var b = btn(list, a.name || a.key, function () { startFrom(a); }, 'A fresh ' + (a.name || a.key) + ' to match from');
    if (W.startKey === a.key) b.classList.add('on');
  });
  body.appendChild(list);
}
function startFrom(a) {
  var d = draftBlock();
  if (a) {
    var spec = D().designBake(a.sel, a.over);
    if (window.CAGE_COWL_FIT_NEXT) window.CAGE_COWL_FIT_NEXT();
    GS().set(spec);                                    // a new aeroplane: no reference of its own ...
    RB().set(d);                                       // ... it gets this one
    W.startKey = a.key;
  } else {
    RB().edit(function (r) { r.identity = d.identity; r.figures = d.figures; });
    W.startKey = '_stand';
  }
  W.started = true; W.draft = null; W.snapped = {};
  go(W.i + 1);
}

// ---- 3. the blueprint: the desk, and what it has done so far -----------------------------------------------------
function stepSheet(body) {
  var r = cur() || {}, v = r.views || {}, B = window.BLUEPRINT;
  var st = E('div', 'rwChecks');
  var row = function (ok, txt) { st.appendChild(E('div', ok ? 'ok' : '', (ok ? '✓ ' : '· ') + txt)); };
  row(!!(r.image && r.image.sha256), 'the sheet loaded');
  row(!!(r.desk && r.desk.scale), 'scaled' + (r.desk && r.desk.scale && r.desk.scale.len ? ' (' + r.desk.scale.len + ' ' + (r.desk.scale.unit || 'm') + ')' : ''));
  ['side', 'top', 'front'].forEach(function (k) { row(!!v[k], 'the ' + k + ' view'); });
  row(!!(r.desk && (r.desk.views || []).some(function (x) { return x.kind === 'side' && x.ground; })), 'the ground line (side view)');
  body.appendChild(st);
  var b = E('div', 'rwBtns');
  btn(b, r.image ? 'open the desk' : 'load the blueprint', function () { if (B) B.open(r.image ? undefined : 'scale'); }, null, 'on');
  body.appendChild(b);
  var span = RB().figNum(RB().figOf(r, 'geometry.span')), len = RB().figNum(RB().figOf(r, 'geometry.length'));
  if (span || len) body.appendChild(E('p', 'rwNote', 'Scale on ' + (len ? 'the length, ' + len + ' m' : 'the span, ' + span + ' m') +
    ': two clicks at its ends on the sheet, then the figure.'));
}

// ---- 4-6. the matching steps: a view, its parts, its numbers ------------------------------------------------------
function stepMatch(body, key) {
  var M = MATCH[key], parts = E('div', 'rwBtns');
  M.parts.forEach(function (p) {
    btn(parts, p[1], function () { if (window.EDITOR_SELECT) window.EDITOR_SELECT(p[0]); }, 'Its rows in the properties column');
  });
  body.appendChild(parts);
  var tools = E('div', 'rwBtns rwTools');
  btn(tools, 'snap the drawing', function () { if (window.BP_VIEW && window.BP_VIEW.snap) window.BP_VIEW.snap(); },
    'Line the drawing up on the build again (nose, ground, centreline); the arrows move it by 1 cm');
  btn(tools, 'show in 3D', function () { if (window.BP_VIEW) window.BP_VIEW.close(); }, 'Back to the 3D view for a look; the step\'s view returns on next');
  body.appendChild(tools);
  var nums = E('div', 'rwNums');
  var r = cur(), box = window.BP_VIEW && window.BP_VIEW.box ? window.BP_VIEW.box(M.view) : null;
  M.fig.forEach(function (f) {
    var ref = RB().figNum(RB().figOf(r, f[0])), ours = null;
    if (box && f[2] === 'x') ours = box[2] - box[0];
    else if (box && f[2] === 'y') ours = box[3] - box[1];
    else if (f[2] === 'track' && window.BP_VIEW && window.BP_VIEW.track) ours = window.BP_VIEW.track();
    if (ref == null && ours == null) return;
    var d = ours != null && ref ? (ours - ref) / ref * 100 : null;
    nums.appendChild(E('div', d != null && Math.abs(d) <= 1 ? 'ok' : d != null && Math.abs(d) > 3 ? 'bad' : '',
      f[1] + ': ours ' + (ours != null ? ours.toFixed(2) : '-') + ' m · reference ' + (ref != null ? ref.toFixed(2) : '-') + ' m' +
      (d != null ? ' (' + (d > 0 ? '+' : '') + d.toFixed(1) + ' %)' : '')));
  });
  body.appendChild(nums);
}

// ---- 7. into the garage: a name, the save, the three matched views -------------------------------------------------
function stepDone(body) {
  var r = cur() || {}, I = r.identity || {};
  var l = E('label', 'rwName', 'name'); var i = E('input'); i.type = 'text';
  i.value = (GS() && GS().name && GS().name()) || I.variant || I.name || ''; l.appendChild(i); body.appendChild(l);
  var b = E('div', 'rwBtns');
  btn(b, 'save into the garage', function () {
    var n = i.value.trim(); if (!n) { i.focus(); return; }
    shots().then(function () { GS().save(n); paint(); });
  }, 'Saves the build, its reference and the side, top and front views as matched', 'on');
  body.appendChild(b);
  var sh = (r.shots || []);
  if (sh.length) body.appendChild(E('p', 'rwNote', sh.length + ' matched view' + (sh.length === 1 ? '' : 's') + ' kept with the build (' +
    sh.map(function (s) { return s.view; }).join(', ') + ').'));
  body.appendChild(E('p', 'rwNote', 'Then the bench: its plaque has a section against the reference - only the figures you gave.'));
}
// the side, top and front views as matched, small JPEGs in the sheet store, named in the block
function shots() {
  var V = window.BP_VIEW, R = RB(), r = cur();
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

function open() {
  build();
  W.open = true; card.hidden = false;
  // the figures typed in step 1 reach a build at step 2 (a fresh design, or the one on the stand) - never before, so a
  // reference begun here never lands on whichever aeroplane happened to be open
  W.i = 0; W.draft = null; W.started = false; W.startKey = null; W.snapped = {};
  paint();
}
function close() {
  if (!card) return;
  keepDraft();
  W.open = false; card.hidden = true;
}

window.REF_WIZARD = { open: open, close: close, go: go, isOpen: function () { return W.open; }, state: W, STEPS: STEPS };
})();
