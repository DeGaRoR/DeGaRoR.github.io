#!/usr/bin/env node
// GATE SCENERYED — the scenery editor's HAND, headless (G2890 SCENERY-ED-1, contract v1.35).
//
//   node tools/_scenery_ed_check.js
//
// GATE PREMISES holds the record (the spline road, the round pad, the plots' ground, the trees' regions); this gate
// mounts the editor module itself (src/viewer/premises_ui.js) under a DOM stub and a renderer stub that composes with
// the real core (src/core/27_premises.js), and drives the user's unblockers through its own command surface - the
// entry the mouse's handlers call:
//   1  A POLYGON EDITED: drawn (four corners), a corner added by a click on its edge (the new corner picked), the
//      picked corner removed, the shape subdivided (a corner mid-way on every edge), undone; the record saved and
//      loaded back is the same record at every step.
//   2  THE ROUND PAD: the pad tool's two clicks (the centre, the rim) stand a paved polygon whose circle is the truth;
//      its rim disc dragged sets the radius and the polygon follows; a pad under 3 m is refused.
//   3  THE SMOOTH ROAD: a road traced is a spline (curve 'spline'); a point's handle dragged writes its `tan`; a corner
//      added on the road keeps every handle beside its point; 'corners' in the inspector takes the curve off.
//   4  THE PLOTS' GROUND: the plot pick's click switches one plot's ground off (the zone's noGround), again on.
//   5  NAMES: the module names itself the scenery editor where it names its record.
//   6  THE AREAS (G2910): a tool draws ONE area (the surface tool: gravel wheels AND gravel drawn), it composes as its v1
//      entries; a gravel area without a draw says it draws nothing; a property added / set / removed and undone; the
//      inspector's head and sections; a v1 file loads as areas and composes as the file did.
//   7  THE TABS ARE PALETTES: a tab changes the tools and the palette drawer; the inspector keeps the selection;
//      nothing selected, the inspector is the scenery's outline.
//   8  THE MODEL PLACER (G2914): the bank (a stub registry) by group and search, a drop, a turned and scaled level drop,
//      the scatter (n records, one undo), a drag, the save and the load.
// Exits non-zero on any red; prints GATE SCENERYED: PASS / FAIL.
'use strict';
require('./_core_math_global.js');   // (T41b: CORE_MATH before a core file required alone - 00_registry's)
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const TOOLS = __dirname, ROOT = path.join(TOOLS, '..');
const PG = require(path.join(ROOT, 'src', 'core', '27_premises.js'));

const fail = [];
// the long roads' budgets (row 9, headless): the composition of two island roads, one drag's edit, 25 000 samples
const LONG_BUDGET = { compose: 3000, drag: 3000, samples: 1500 };
let checks = 0;
function check(ok, what, detail) { checks++; if (!ok) fail.push(what + (detail ? ' — ' + detail : '')); return ok; }

// ---- the DOM, as little of it as the module touches ------------------------------------------------------------------
function El(tag) {
  this.tagName = String(tag).toUpperCase(); this.children = []; this.style = { cssText: '', display: '' }; this.attrs = {}; this._text = '';
  const cls = new Set(); this.classList = { add: c => cls.add(c), remove: c => cls.delete(c), toggle: (c, on) => { if (on === undefined ? !cls.has(c) : on) cls.add(c); else cls.delete(c); }, contains: c => cls.has(c) };
  this.listeners = {};
}
El.prototype.appendChild = function (c) { this.children.push(c); return c; };
El.prototype.setAttribute = function (k, v) { this.attrs[k] = v; };
El.prototype.addEventListener = function (k, f) { (this.listeners[k] = this.listeners[k] || []).push(f); };
El.prototype.querySelector = function () { return null; };
El.prototype.blur = function () {};
Object.defineProperty(El.prototype, 'innerHTML', { get() { return ''; }, set() { this.children = []; } });
Object.defineProperty(El.prototype, 'textContent', { get() { return this._text; }, set(v) { this._text = String(v); } });
const document = { createElement: t => new El(t), createElementNS: (ns, t) => new El(t), head: new El('head'), body: new El('body') };

// ---- the world and the renderer: the real composition, no THREE --------------------------------------------------------
const synth = { id: 'synth', terrainH: (x, z) => 2 * Math.sin(x / 50) + 1.5 * Math.cos(z / 40) + 0.01 * z, waterH: () => -6 };
function makeR() {
  let rec = PG.normalise(PG.DEF()), O = PG.compose(rec, synth), sel = null, corner = null;
  const handleKeys = id => {
    const f = PG.findById(rec, id); if (!f) return [];
    const e = f.entry, out = [];
    if (PG.roundOk(e.round)) return [{ key: 'rc', p: [e.round.c[0], 0, e.round.c[1]] }, { key: 'rr', p: [e.round.c[0] + e.round.r, 0, e.round.c[1]], mid: true }];
    if (isFinite(+e.x) && isFinite(+e.z) && !e.poly) return [{ key: 'v0', p: [+e.x, 0, +e.z] }];   // a point object (a model): one disc
    if (e.at && Array.isArray(e.items)) { const SF = PG.siteFrame(e); return [{ key: 'at', p: [e.at.x, 0, e.at.z] }].concat(e.items.map(it => { const q = SF.toLocal(it.x || 0, it.z || 0); return { key: 'i:' + it.id, p: [q[0], 0, q[1]] }; })); }   // (G3005) a site: its anchor, its items
    // (G3091) a STRIP's own discs, as render_premises buildHandles names them: its stand, its ways out's points, its club hangar,
    // its base plots and their stands
    if (f.layer === 'runways') {
      if (e.stand && e.taxiOut) { out.push({ key: 'stand', p: [e.stand.x, 0, e.stand.z] }); e.taxiOut.forEach((q, i) => out.push({ key: 'tx' + i, p: [q[0], 0, q[1]], mid: true })); (e.taxiOut1 || []).forEach((q, i) => out.push({ key: 'ty' + i, p: [q[0], 0, q[1]], mid: true })); }
      if (e.hangar) out.push({ key: 'hangar', p: [e.hangar.x, 0, e.hangar.z] });
      for (const q of e.plots || []) { out.push({ key: 'pl:' + q.id, p: [q.x, 0, q.z] }); if (q.stand) out.push({ key: 'ps:' + q.id, p: [q.stand.x, 0, q.stand.z], mid: true }); }
      return out;
    }
    const arr = e.poly || e.pts; if (!arr) return out;
    arr.forEach((q, i) => { out.push({ key: 'v' + i, p: [q[0], 0, q[1]] }); if (e.poly || i + 1 < arr.length) out.push({ key: 'm' + i, p: [q[0], 0, q[1]], mid: true }); });
    if (e.pts && e.curve === 'spline') PG.roadHandles(e.pts, e.tan).forEach((h, i) => out.push({ key: 'h' + i, p: [e.pts[i][0] + h[0], 0, e.pts[i][1] + h[1]] }));
    return out;
  };
  const R = {
    stats: {}, get overlay() { return O; },
    setRecord(r) { rec = PG.normalise(r); },
    rebuild(d) { R.lastDirty = d === undefined ? null : d; R.rebuilds = (R.rebuilds || 0) + 1; O = PG.compose(rec, synth); return R.stats; },
    // (G3001) the renderer's object edit: counted, and refusable (R.fastOn = false - a renderer that cannot)
    objectEdit(list) { if (R.fastOn === false) return false; R.fastCalls = (R.fastCalls || 0) + 1; R.lastObjs = list; return true; },
    select(id) { if (id !== sel) corner = null; sel = id; },
    corner(i) { if (i !== undefined) corner = i; return corner; },
    ghost() {}, preview() {}, previewEnd() {}, pickHandle() { return null; },
    handles: handleKeys,
    hit(x, z) { const L = O.frame.toLocal(x, z); for (const k of ['areas', 'material', 'surface', 'zones', 'terrain']) for (const e of rec.layers[k]) if (e.poly && PG.inPoly(e.poly, L[0], L[1])) return { id: e.id, layer: k, entry: e }; return null; },
    // (G3006) everything under a point in the renderer's order: the models, the roads, the polygons last (the smallest first)
    hitAll(x, z) { const L = O.frame.toLocal(x, z), out = [];
      for (const ob of rec.layers.objects) if (isFinite(+ob.x) && Math.hypot(ob.x - L[0], ob.z - L[1]) < (PG.objectPickR ? PG.objectPickR(ob) : 2.5)) out.push([0, Math.hypot(ob.x - L[0], ob.z - L[1]), { id: ob.id, layer: 'objects', entry: ob, kind: 'object' }]);
      for (const r of rec.layers.roads) if (r.pts && r.pts.length > 1) { let d = Infinity; for (let i = 0; i + 1 < r.pts.length; i++) d = Math.min(d, PG.distPtSeg(L[0], L[1], r.pts[i], r.pts[i + 1]) - (+r.w || 3.6) / 2); if (d < 1.5) out.push([2, d, { id: r.id, layer: 'roads', entry: r, kind: 'road' }]); }
      for (const k of ['areas', 'material', 'surface', 'zones', 'terrain']) for (const e of rec.layers[k]) if (e.poly && PG.inPoly(e.poly, L[0], L[1])) out.push([4, Math.abs(PG.polyArea(e.poly)), { id: e.id, layer: k, entry: e, kind: 'polygon' }]);
      return out.sort((a, b) => (a[0] - b[0]) || (a[1] - b[1])).map(q => q[2]); },
    ghostModel(sp) { R.ghostAt = sp; },
    grabAt(x, z) { const L = O.frame.toLocal(x, z); return PG.runwayGrab ? PG.runwayGrab(rec, L[0], L[1]) : null; },   // (G2891 c1: the renderer's own rule)
    heightAt: (x, z) => O.terrainAt ? O.terrainAt(x, z) : synth.terrainH(x, z),
    plots: () => O.records.plots, links: () => [], aerodromes: () => O.aerodromes || [], patternOf: () => null,
  };
  return R;
}

// ---- the module, in its own context -------------------------------------------------------------------------------------
const win = { PREMISES_GEN: PG, addEventListener() {}, console };
const ctxG = { window: win, document, console, Math, JSON, Object, Array, Set, Map, Number, String, isFinite, Date, Error, parseInt, parseFloat,
               setTimeout: () => 0, clearTimeout: () => {}, addEventListener: () => {} };
ctxG.globalThis = ctxG;
vm.createContext(ctxG);
const UI_SRC = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'premises_ui.js'), 'utf8');
vm.runInContext(UI_SRC, ctxG, { filename: 'premises_ui.js' });
const UI = win.PREMISES_UI;
check(!!(UI && UI.mount), '0 the module mounts headless');
if (!UI || !UI.mount) { console.log('GATE SCENERYED: FAIL (no module)'); process.exit(1); }

const notes = [];
const noop = () => {};
const rows = { slider: noop, select: noop, check: noop, note: (h, t) => notes.push(String(t)), section: (h, t) => notes.push('§' + t), button: (h, t) => notes.push('[' + t + ']'), pills: (h, t) => notes.push('(' + t + ')') };
const R = makeR();
const view = new El('div');
const ed = UI.mount(new El('div'), { THREE: null, world: synth, R, rows, els: { chk: null, plaque: null, strip: new El('div') }, viewEl: view, storage: null, fresh: true, camera: () => null, redraw: noop });
const rec = () => ed.record();
const roundTrip = () => JSON.stringify(PG.unwrap(PG.envelope('t', rec())).rec.layers) === JSON.stringify(PG.normalise(JSON.parse(JSON.stringify(rec()))).layers);
const find = id => PG.findById(rec(), id);

// 1 A POLYGON EDITED
ed.setSection('terrain'); ed.cmd('tool', { name: 'surface' });
for (const q of [[0, 0], [40, 0], [40, 30], [0, 30]]) ed.cmd('point', { x: q[0], z: q[1] });
const sid = ed.cmd('commit');
const poly = () => find(sid).entry.poly;
check(sid && poly().length === 4, '1 a surface polygon drawn with four corners');
ed.cmd('tool', { name: 'select' }); ed.select(sid);
check(ed.cmd('edge', { x: 20, z: -0.4, tol: 1.5 }) === true && poly().length === 5, '1 a click on an edge adds a corner there', poly().length + ' corners');
const picked = ed.cmd('corner', { i: 1 });
check(picked === 1 && Math.abs(poly()[1][0] - 20) < 0.01, '1 the new corner sits on the edge, picked');
check(roundTrip(), '1 the record round-trips after the insert');
check(ed.cmd('edge', { x: 20, z: 15, tol: 1.5 }) === false, '1 a click inside, off the edge, adds nothing');
check(ed.cmd('removeCorner', { i: 1 }) === true && poly().length === 4, '1 the picked corner removed');
check(roundTrip(), '1 the record round-trips after the removal');
ed.cmd('subdivide', {});
check(poly().length === 8 && PG.polySimple(poly()), '1 subdivide: a corner mid-way on every edge (the closing one too)', poly().length + ' corners');
ed.undo();
check(poly().length === 4, '1 undo takes the subdivision back');
for (let k = 0; k < 2; k++) ed.cmd('removeCorner', { i: 0 });
check(poly().length === 3, '1 a polygon keeps three corners (the last removal refused)', poly().length + ' corners');
// a terrain grade's points carry their height: a corner added on its edge takes the height between
const gid = ed.cmd('add', { layer: 'terrain', entry: { kind: 'grade', pts: [[0, 100, 2], [100, 100, 6]], width: 6, falloff: 8 } });
ed.select(gid);
check(ed.cmd('edge', { x: 25, z: 100.3, tol: 1.5 }) === true && find(gid).entry.pts.length === 3 && Math.abs(find(gid).entry.pts[1][2] - 3) < 0.01, '1 a grade\'s new corner takes the height between its neighbours', JSON.stringify(find(gid).entry.pts[1]));
ed.select(sid);
check(notes.some(t => /^§SHAPE/.test(t)) && notes.some(t => /^\[subdivide/.test(t)), '1 the inspector shows the SHAPE section and its buttons');

// 2 THE ROUND PAD
ed.setSection('airfield'); ed.cmd('tool', { name: 'pad' });
ed.cmd('point', { x: 200, z: 100 }); ed.cmd('point', { x: 201, z: 100 });
check(!rec().layers.areas.some(m => m.round), '2 a pad under 3 m is refused');
ed.cmd('tool', { name: 'pad' });
ed.cmd('point', { x: 200, z: 100 }); ed.cmd('point', { x: 215, z: 100 });
const pad = rec().layers.areas.find(m => m.round);   // (G2910: an AREA - its circle, concrete drawn, the wheels paved)
check(pad && pad.props.draw && pad.props.draw.look === 'concrete' && pad.props.wheels && pad.props.wheels.surface === PG.SURFACE.PAVED && Math.abs(pad.round.r - 15) < 0.01 && pad.poly.length === 48, '2 the pad tool\'s two clicks stand a round concrete pad');
ed.select(pad.id);
ed.cmd('drag', { key: 'rr', x: 225, z: 100 });
const pad2 = find(pad.id).entry;
check(Math.abs(pad2.round.r - 25) < 0.01 && pad2.poly.every(q => Math.abs(Math.hypot(q[0] - 200, q[1] - 100) - 25) < 0.01), '2 its rim disc sets the radius, the polygon follows', 'r ' + pad2.round.r);
ed.cmd('drag', { key: 'rc', x: 210, z: 90 });
check(find(pad.id).entry.round.c[0] === 210 && roundTrip(), '2 its centre disc moves it; the record round-trips');
const Op = PG.compose(rec(), synth), w = Op.frame.toWorld(210, 90);
check(Op.surfaceAt(w[0], w[1]) === PG.SURFACE.PAVED, '2 the wheels feel the pad');

// 3 THE SMOOTH ROAD
ed.setSection('roads'); ed.cmd('tool', { name: 'road' });
for (const q of [[-300, -200], [0, -200], [200, -60]]) ed.cmd('point', { x: q[0], z: q[1] });
const rid = ed.cmd('commit');
const road = () => find(rid).entry;
check(road().curve === 'spline', '3 a road traced is a smooth curve');
ed.cmd('tool', { name: 'select' }); ed.select(rid);
const h1 = R.handles(rid).find(q => q.key === 'h1');
check(!!h1, '3 a spline road shows a handle per point');
ed.cmd('drag', { key: 'h1', x: 60, z: -170 });
check(road().tan && road().tan.length === 3 && road().tan[1][0] === 60 && road().tan[1][1] === 30, '3 a handle dragged writes the point\'s tan', JSON.stringify(road().tan));
const onCurve = PG.roadLine(road())[3];
check(ed.cmd('edge', { x: onCurve[0], z: onCurve[1], tol: 1.5 }) === true && road().pts.length === 4 && road().tan.length === 4 && road().tan[2] && road().tan[2][0] === 60, '3 a point added on the road keeps the handles on their points', JSON.stringify(road().tan));
check(roundTrip(), '3 the road round-trips');
const lineBefore = PG.roadLine(road()).length;
check(lineBefore > road().pts.length * 3, '3 the road is drawn on its curve', lineBefore + ' samples');

// 4 THE PLOTS' GROUND
ed.setSection('roads'); ed.cmd('tool', { name: 'road' });
ed.cmd('point', { x: -150, z: 400 }); ed.cmd('point', { x: 150, z: 400 });
const r2 = ed.cmd('commit');
ed.cmd('set', { id: r2, patch: { curve: undefined } });
ed.setSection('zones'); ed.cmd('tool', { name: 'zone' });
for (const q of [[-140, 360], [140, 360], [140, 440], [-140, 440]]) ed.cmd('point', { x: q[0], z: q[1] });
const zid = ed.cmd('commit');
const plots = R.plots().filter(p => p.zone === zid);
check(plots.length >= 2, '4 the zone sows plots', plots.length + ' plots');
if (plots.length) {
  const c = PG.polyCentroid(plots[0].poly);
  ed.cmd('plotGround', { zone: zid, x: c[0], z: c[1] });
  const ng = () => ((find(zid).entry.rules || {}).noGround || []);
  check(ng().length === 1 && ng()[0] === plots[0].id && R.plots().find(p => p.id === plots[0].id).noGround, '4 the plot pick switches one plot\'s ground off');
  ed.cmd('plotGround', { zone: zid, x: c[0], z: c[1] });
  check(ng().length === 0, '4 ...and on again');
}

// 6 THE AREAS (G2910 SCENERY-ED-2): every polygon a tool draws is ONE area with the tool's properties; a v1 file loads as
//   areas (the migrator; GATE PREMISES holds "the same world"); a property added / removed / set through the inspector's
//   command; a gravel area that draws nothing SAYS so; the inspector's head names the selection
{
  ed.setSection('terrain'); ed.cmd('tool', { name: 'surface' });
  for (const q of [[300, 0], [360, 0], [360, 20], [300, 20]]) ed.cmd('point', { x: q[0], z: q[1] });
  const gid2 = ed.cmd('commit'), A = () => find(gid2).entry;
  check(find(gid2).layer === 'areas' && A().props.wheels.surface === PG.SURFACE.GRAVEL && A().props.draw && A().props.draw.look === 'gravel', '6 the surface tool stands ONE area: the wheels on gravel AND the gravel drawn', JSON.stringify(A().props));
  const Oa = PG.compose(rec(), synth), wc = Oa.frame.toWorld(330, 10);
  check(Oa.surfaceAt(wc[0], wc[1]) === PG.SURFACE.GRAVEL && Oa.excludeAt(wc[0], wc[1], 'trees') && (Oa.pavePolys || []).some(p => p.id === gid2 + '~d'), '6 it composes as its v1 entries: the wheels, the trees kept out, the pavement drawn');
  ed.cmd('removeProp', { id: gid2, prop: 'draw' });
  notes.length = 0; ed.select(null); ed.select(gid2);
  check(!A().props.draw && notes.some(t => /draws NOTHING/.test(t)), '6 a gravel area without a draw says it draws nothing (the user\'s gravel band)');
  check(ed.cmd('addProp', { id: gid2, prop: 'draw' }) && A().props.draw && A().props.draw.look === 'gravel' && A().props.wheels.surface === PG.SURFACE.GRAVEL, '6 + add a property: the draw (its wheels kept, drawn as they feel: ONE SURFACE, 18 Oct)', JSON.stringify(A().props));
  ed.cmd('addProp', { id: gid2, prop: 'marks' });
  check(A().props.marks && A().props.marks.kind === 'parking' && isFinite(A().props.draw.yaw), '6 + marks: parking, the pavement turned to its long side');
  ed.cmd('setProp', { id: gid2, prop: 'marks', patch: { kind: 'hatch' } });
  check(A().props.marks.kind === 'hatch', '6 a property set in place');
  notes.length = 0; ed.select(null); ed.select(gid2);
  const head = ed.cmd('inspector').children[0], hk = head && head.children[0] && head.children[0].textContent, hn = head && head.children[1] && head.children[1].textContent;
  check(hk === 'SELECTED' && /^AREA /.test(hn || '') && hn.indexOf(gid2) >= 0, '6 the inspector\'s head names the selection', hk + ' / ' + hn);
  check(['§WHAT IT DOES', '§TERRAFORM', '§WHEELS', '§DRAW', '§MARKS'].filter(t => notes.some(n => n.indexOf(t) === 0)).length === 4 && notes.some(t => /m²/.test(t)) && notes.some(t => /keeps out: trees, plots/.test(t)), '6 the inspector: its facts, what it does (trees and plots kept out by its wheels), a section per property');
  check(roundTrip(), '6 the area round-trips');
  ed.undo(); ed.undo(); ed.undo();
  check(!A().props.draw && !A().props.marks, '6 undo takes the properties back one by one');
  ed.undo();
  check(A().props.draw && A().props.draw.look === 'gravel', '6 ...to the gravel it drew');
  // a v1 file loads as areas, nothing foldable left; the record composes the same
  const fx = fs.readFileSync(path.join(TOOLS, 'fixtures', 'premises_v1_official.json'), 'utf8');
  const raw = JSON.parse(fx), raw1 = raw.premises || raw;
  ed.load(fx);
  check(rec().layers.areas.length > 0 && PG.AREA_LAYERS.every(k => !(rec().layers[k] || []).some(e => PG.areaFoldable(k, e))), '6 a v1 file loads as areas (' + rec().layers.areas.length + '), no v1 polygon left');
  const O1 = PG.compose(raw1, synth), O2 = PG.compose(rec(), synth);
  let same = true; const ex = O1.extent;
  for (let i = 0; i < 300 && same; i++) { const lx = ex.x0 + (ex.x1 - ex.x0) * ((i * 0.618) % 1), lz = ex.z0 + (ex.z1 - ex.z0) * ((i * 0.377) % 1), w = O1.frame.toWorld(lx, lz); same = Object.is(O1.terrainAt(w[0], w[1]), O2.terrainAt(w[0], w[1])) && O1.surfaceAt(w[0], w[1]) === O2.surfaceAt(w[0], w[1]); }
  check(same && O1.records.plots.length === O2.records.plots.length, '6 ...and the editor\'s record composes as the file did');
  const yArea = rec().layers.areas.find(a => a.props.wheels);
  if (yArea) { R.select && ed.select(yArea.id); check(ed.selected === yArea.id, '6 a migrated area is selectable by its old id (' + yArea.id + ')'); }
}

// 7 THE TABS ARE PALETTES: a tab changes the tools and the palette; the inspector keeps the selection
{
  const keep = ed.selected;
  ed.setSection('file');
  const insp0 = ed.cmd('inspector').children[0];
  check(ed.selected === keep && insp0 && insp0.children[0].textContent === 'SELECTED', '7 FILE lit: the inspector still shows the selection');
  notes.length = 0; ed.setSection('view'); ed.setSection('file');
  check(notes.some(t => t === '§FILE'), '7 the FILE rows are in the palette drawer');
  ed.select(null);
  check(ed.cmd('inspector').children[0].children[0].textContent === 'NOTHING SELECTED' && notes.some(t => t === '§THE SCENERY'), '7 nothing selected: the inspector is the scenery\'s outline');
  ed.setSection('areas');
  check(ed.selected === null && ed.cmd('paletteEl').children.length === 1, '7 AREAS lit: its palette drawer');
}

// 7b THE LIFE SECTION IS REACHED (A0, 12 Oct: GATE LIFE's scan read the pre-palette signature): its tab opens the palette
//    drawer on the LIFE rows (headless: no scenery_life.js, so the drawer says so - under the LIFE heading)
{
  notes.length = 0; ed.setSection('life');
  check(notes.indexOf('§LIFE') >= 0, '7b the LIFE tab opens the LIFE section in the palette drawer', notes.slice(0, 4).join(' | '));
  ed.setSection('roads');
}

// 8 THE MODEL PLACER (G2914): the bank (a stub registry - the page's PROP_REG), a drop, a turned and scaled drop, the
//   scatter (n records, one undo), the save and the load
{
  win.PROP_REG = { groups: [['yard', 'yard kit'], ['dock', 'dock kit']], texs: {}, order: ['crate_a', 'crate_a_lod1', 'bollard', 'drum'],
    props: { crate_a: { key: 'crate_a', group: 'yard', label: 'a crate', dim: [1, 0.8, 1], nt: 240 }, crate_a_lod1: { key: 'crate_a_lod1', group: 'yard', lodOf: 'crate_a', lodDist: 30 },
             bollard: { key: 'bollard', group: 'dock', label: 'a bollard', dim: [0.4, 0.7, 0.4], nt: 300 }, drum: { key: 'drum', group: 'yard', label: 'a drum', dim: [0.6, 0.9, 0.6], nt: 400 } } };
  ed.setSection('assets');
  check(JSON.stringify(ed.cmd('assets', {})) === '["crate_a","bollard","drum"]' && JSON.stringify(ed.cmd('assets', { group: 'dock' })) === '["bollard"]' && JSON.stringify(ed.cmd('assets', { q: 'dru' })) === '["drum"]', '8 the bank: every model but its levels, by group, by search');
  ed.cmd('pick', { key: 'bollard', yaw: 0.5, s: 1 }); ed.cmd('tool', { name: 'place' });
  const n0 = rec().layers.objects.length;
  ed.cmd('click', { x: 40, z: 60 });
  const b1 = rec().layers.objects[rec().layers.objects.length - 1];
  check(rec().layers.objects.length === n0 + 1 && b1.kind === 'prop' && b1.key === 'bollard' && Math.abs(b1.x - 40) < 0.01 && b1.yaw === 0.5 && b1.on === 'ground' && b1.s === undefined, '8 a click drops ONE prop record (turned, on the ground, scale 1 unwritten)', JSON.stringify(b1));
  const b2id = ed.cmd('place', { x: 44, z: 60, key: 'drum', yaw: 1, s: 1.5, level: true });
  const b2 = find(b2id).entry;
  check(b2.s === 1.5 && b2.on === 'flat' && b2.yaw === 1, '8 a scaled, level drop keeps its scale and its stance');
  const ids = ed.cmd('scatter', { x: 0, z: 120, key: 'crate_a', n: 6, r: 10, seed: 3 });
  check(ids.length === 6 && ids.every(i => { const e = find(i); return e && Math.hypot(e.entry.x, e.entry.z - 120) <= 10.01; }) && new Set(ids).size === 6, '8 scatter: six records within the radius, six ids');
  ed.undo();
  check(ids.every(i => !find(i)), '8 the scatter is one undo step');
  ed.redo();
  check(ids.every(i => !!find(i)), '8 ...and one redo');
  ed.select(b2id); ed.cmd('drag', { key: 'v0', x: 50, z: 66 });
  const moved = find(b2id).entry;
  const props0 = JSON.stringify(rec().layers.objects.filter(o => o.kind === 'prop'));
  ed.load(PG.envelope('placer', rec()));
  check(JSON.stringify(rec().layers.objects.filter(o => o.kind === 'prop')) === props0 && JSON.parse(props0).length === 8 && JSON.stringify(find(b2id).entry) === JSON.stringify(moved) && find(b2id).entry.s === 1.5 && Math.abs(moved.x - 50) < 0.01, '8 saved and loaded: the drops, their place, turn and scale', JSON.stringify(find(b2id) && find(b2id).entry));
  check(roundTrip(), '8 the record round-trips');
}

// 9 LONG ROADS (G2917; the user: "a road with 250 points ... constant browser stuck window", "this one goes all around the
//   island, and there's a chance there will be more long roads"): two island-length spline roads of 250 points each. The
//   segment grid answers roadDist exactly as the walk (5 000 points); coverAt, surfaceAt and the trees' exclusion answer
//   the same with the grid and the walk; one point dragged rebuilds its SPAN (a box a few hundred metres across, not the
//   island's), and the times: the composition, 20 000 cover samples, the drag's edit to quiet (the editor's command, the
//   stub renderer composing as the game's does).
//   9b ITS CLEARING (G2918): a road's `clear` keeps the trees (excludeAt) and the grass (coverAt's kill) out to its edge +
//   clear, not past it; the band's regions are pieces of ~200 m keyed by their own line - a drag changes a few of them.
{
  const loop = (cx, cz, R, k, ph) => { const out = []; for (let i = 0; i < 250; i++) { const a = i / 250 * Math.PI * 2; const r = R * (1 + 0.18 * Math.sin(a * k + ph) + 0.05 * Math.sin(a * 23 + ph)); out.push([+(cx + Math.cos(a) * r).toFixed(2), +(cz + Math.sin(a) * r).toFixed(2)]); } return out; };
  const big = PG.normalise({ seed: 4, layers: { roads: [{ id: 'r_isl', pts: loop(0, 0, 7000, 5, 0.3), w: 5, cls: 'paved', graded: true, falloff: 6, curve: 'spline', clear: 3 },
                                                        { id: 'r_isl2', pts: loop(1500, -800, 5200, 7, 1.1), w: 4, cls: 'gravel', graded: true, falloff: 6, curve: 'spline' }] } });
  const lineN = big.layers.roads.map(r => PG.roadLine(r).length);
  const Tm = f => { const t = process.hrtime.bigint(); const r = f(); return [Number(process.hrtime.bigint() - t) / 1e6, r]; };
  const [tC, OB] = Tm(() => PG.compose(big, synth, { raster: false }));
  const rnd9 = PG.mulberry32(17), bb = PG.polyBBox(big.layers.roads[0].pts), qs = [];
  for (let i = 0; i < 20000; i++) { const lx = bb.x0 + rnd9() * (bb.x1 - bb.x0), lz = bb.z0 + rnd9() * (bb.z1 - bb.z0); qs.push(OB.frame.toWorld(lx, lz)); }
  // near the roads too (a sample on the line, off it by up to 30 m) - where the answers are not all "nothing"
  for (const r of OB.roads) for (let i = 0; i < 2500; i++) { const p = r.pts[Math.floor(rnd9() * r.pts.length)], w = OB.frame.toWorld(p[0] + (rnd9() - 0.5) * 60, p[1] + (rnd9() - 0.5) * 60); qs.push(w); }
  const ask = O => qs.map(w => JSON.stringify([O.coverAt(w[0], w[1]), O.surfaceAt(w[0], w[1]), O.excludeAt(w[0], w[1], 'trees')]));
  const [tG, aG] = Tm(() => ask(OB));
  // the walk: roadDist as it was (and the box filing), the same record
  PG.segIdx(false); const OW = PG.compose(big, synth, { raster: false }); const [tW, aW] = Tm(() => ask(OW)); PG.segIdx(true);
  let exact = true, why = '';
  for (const r of OB.roads) for (let i = 0; i < 2500 && exact; i++) { const x = bb.x0 - 500 + rnd9() * (bb.x1 - bb.x0 + 1000), z = bb.z0 - 500 + rnd9() * (bb.z1 - bb.z0 + 1000);
    let d = Infinity; for (let s = 1; s < r.pts.length; s++) { const e = PG.distPtSeg(x, z, r.pts[s - 1], r.pts[s]); if (e < d) d = e; }
    const g = PG.roadDist(r, x, z); if (!Object.is(g, d)) { exact = false; why = x.toFixed(1) + ',' + z.toFixed(1) + ' ' + g + ' vs ' + d; } }
  check(exact, '9 the segment grid answers roadDist bit for bit as the walk (5 000 points over two island roads)', why);
  check(aG.every((v, i) => v === aW[i]), '9 coverAt, surfaceAt and the trees\' exclusion answer the same with the grid and the walk (' + qs.length + ' points)', (aG.findIndex((v, i) => v !== aW[i])));
  // the editor: the big record loaded, a point of the island road dragged 4 m
  ed.load(PG.envelope('long', big));
  ed.select('r_isl');
  const p40 = rec().layers.roads[0].pts[40];
  const [tD] = Tm(() => ed.cmd('drag', { key: 'v40', x: p40[0] + 4, z: p40[1] }));
  const last = R.lastDirty;
  const span = last && last.bbox ? (last.bbox.x1 - last.bbox.x0) * (last.bbox.z1 - last.bbox.z0) : Infinity, isl = (bb.x1 - bb.x0) * (bb.z1 - bb.z0);
  check(span < isl * 0.03, '9 a point dragged rebuilds its span, not the island (' + (Math.sqrt(span) | 0) + ' m across of a ' + ((bb.x1 - bb.x0) / 1000).toFixed(1) + ' km road box)');
  console.log('     9 two island roads (' + lineN.join(' + ') + ' drawn points): compose ' + tC.toFixed(0) + ' ms; ' + qs.length + ' cover / surface / tree samples ' + tG.toFixed(0) + ' ms (the walk ' + tW.toFixed(0) + ' ms); the drag\'s edit ' + tD.toFixed(0) + ' ms');
  check(tW > tG * 4, '9 the grid is the walk\'s cost several times over cheaper (' + (tW / Math.max(1, tG)).toFixed(1) + 'x)');
  check(tC < LONG_BUDGET.compose && tD < LONG_BUDGET.drag && tG < LONG_BUDGET.samples, '9 the times hold their budgets: compose < ' + LONG_BUDGET.compose + ' ms, the drag < ' + LONG_BUDGET.drag + ' ms, the samples < ' + LONG_BUDGET.samples + ' ms', tC.toFixed(0) + ' / ' + tD.toFixed(0) + ' / ' + tG.toFixed(0));
  // 9b the clearing: r_isl clears 3 m past its 2.5 m half width; r_isl2 has none
  const O9 = PG.compose(rec(), synth, { raster: false }), r1 = O9.roads.find(r => r.id === 'r_isl'), r2 = O9.roads.find(r => r.id === 'r_isl2');
  const at = (r, i, off) => { const a = r.pts[i], b = r.pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return O9.frame.toWorld(a[0] - dz / l * off, a[1] + dx / l * off); };
  const idx = (r, k) => Math.floor(k * (r.pts.length - 2) / 100);   // 100 places along the drawn line
  const tr = (r, off) => { let n = 0; for (let k = 0; k < 100; k++) { const w = at(r, idx(r, k), off); if (O9.excludeAt(w[0], w[1], 'trees')) n++; } return n; };
  const gr = (r, off) => { let n = 0; for (let k = 0; k < 100; k++) { const w = at(r, idx(r, k), off), q = O9.coverAt(w[0], w[1]); if (q && q.kill >= 1) n++; } return n; };
  check(tr(r1, 5.0) === 100 && tr(r1, 6.2) < 10 && tr(r2, 3.5) < 5, '9b a road\'s clearing keeps the trees out to its edge + clear (5.0 m from the line: 100 of 100), not past it; a road without one keeps none', tr(r1, 5.0) + ' / ' + tr(r1, 6.2) + ' / ' + tr(r2, 3.5));
  check(gr(r1, 5.0) === 100, '9b ...and the grass: nothing grows within it', String(gr(r1, 5.0)));
  const regs = O => O.treeExRegions().filter(q => q.k[0] === 'x').map(q => q.k);
  const k0 = regs(O9);
  ed.cmd('drag', { key: 'v120', x: rec().layers.roads[0].pts[120][0] + 5, z: rec().layers.roads[0].pts[120][1] });
  const k1 = regs(PG.compose(rec(), synth, { raster: false })), dk = k0.filter(k => k1.indexOf(k) < 0).length + k1.filter(k => k0.indexOf(k) < 0).length;
  check(k0.length > 100 && dk > 0 && dk <= Math.max(12, k0.length / 5), '9b the clearing is filed in pieces: a point dragged changes ' + dk + ' of its ' + k0.length + ' regions (the trees regrow there alone)');
}

// 10 THE USER'S OWN SCENERY (Jolene rev 23, 11 Oct; tools/fixtures/scenery_user_jolene_rev23.json): its 24.9 km island road
//   r1 (244 points, traffic 11) half outside the extent the record carries - the composed extent covers all of it now
//   (the fine patch is drawn over it); its traffic changed is no ground edit; a point of r1 dragged rebuilds its span
{
  const txt = fs.readFileSync(path.join(TOOLS, 'fixtures', 'scenery_user_jolene_rev23.json'), 'utf8');
  const Tm = f => { const t = process.hrtime.bigint(); const r = f(); return [Number(process.hrtime.bigint() - t) / 1e6, r]; };
  const [tL] = Tm(() => ed.load(txt));
  // THE TRACED ROADS ARE THE SOURCE OF TRUTH (the user: "at least the paths I trace manually should be kept safe"): their
  // points and handles come through the v2 migration, the load and a save + reload bit for bit
  const roadsRaw = JSON.stringify(PG.normalise(JSON.parse(txt).premises).layers.roads.map(r => [r.id, r.pts, r.tan || null]));
  const roadsOf = R0 => JSON.stringify(R0.layers.roads.map(r => [r.id, r.pts, r.tan || null]));
  check(roadsOf(rec()) === roadsRaw, '10 the traced roads of the user (points and handles) are bit for bit as in the file after the load (the v2 migration leaves roads alone)');
  check(roadsOf(PG.unwrap(PG.envelope('t', rec())).rec) === roadsRaw, '10 ...and after a save and a reload');
  // the rolling history: a snapshot is a slot holding the same record
  { const M = new Map(), S = { getItem: k => (M.has(k) ? M.get(k) : null), setItem: (k, v) => { M.set(k, String(v)); }, removeItem: k => { M.delete(k); }, key: i => Array.from(M.keys())[i] || null, get length() { return M.size; } };
    const ed2 = UI.mount(new El('div'), { THREE: null, world: synth, R: makeR(), rows, els: { chk: null, plaque: null, strip: new El('div') }, viewEl: new El('div'), storage: S, fresh: true, camera: () => null, redraw: noop });
    ed2.load(txt); const k = ed2.cmd('snapshot');
    check(k && /^flydiy\.premises\.slot\.autosave /.test(k) && roadsOf(PG.unwrap(S.getItem(k)).rec) === roadsRaw, '10 the rolling history keeps the record as a slot (' + String(k).slice(21) + '), its roads the same'); }
  const O10 = PG.compose(rec(), synth, { raster: false }), r1 = rec().layers.roads.find(r => r.id === 'r1'), E = O10.extent;
  check(r1 && r1.pts.every(q => q[0] >= E.x0 && q[0] <= E.x1 && q[1] >= E.z0 && q[1] <= E.z1), '10 the composed extent covers the island road (it ran 12.7 km past the authored one)', JSON.stringify(E));
  const J = PG.unwrap(fs.readFileSync(path.join(TOOLS, 'fixtures', 'island_jolene.json'), 'utf8')).rec, OJ = PG.compose(J, synth, { raster: false });
  // (G2956 / G3014: the shipped record carries the user's features that lie PAST the extent it authors - the island road r1
  //  (7.7 km past), and since rev 26 strip 11 w6 and its roads - the extent grows to cover them, and only for them: without
  //  every entry that has a point outside the authored extent it is the authored one exactly)
  const AE = J.frame.extent, outside = q => q[0] < AE.x0 || q[0] > AE.x1 || q[1] < AE.z0 || q[1] > AE.z1;
  const ptsOf = (L, e) => L === 'runways' ? PG.runwayBox(Object.assign({}, PG.RUNWAY_DEF, e), 0) : (e.pts || e.poly || (e.at ? [[+e.at.x, +e.at.z]] : (isFinite(+e.x) && isFinite(+e.z) ? [[+e.x, +e.z]] : [])));
  const far = []; for (const L of Object.keys(J.layers)) for (const e of J.layers[L] || []) if (e && e.id && ptsOf(L, e).some(outside)) far.push([L, e]);
  const J0 = JSON.parse(JSON.stringify(J)); for (const [L, e] of far) J0.layers[L] = J0.layers[L].filter(q => !q || q.id !== e.id);
  const EJ = OJ.extent, inEJ = q => q[0] >= EJ.x0 && q[0] <= EJ.x1 && q[1] >= EJ.z0 && q[1] <= EJ.z1;
  check(far.some(([L, e]) => e.id === 'r1') && JSON.stringify(PG.compose(J0, synth, { raster: false }).extent) === JSON.stringify(AE), '10 ...and the shipped Jolene record without the ' + far.length + ' features past its extent (' + far.map(([L, e]) => e.id).slice(0, 12).join(' ') + ') keeps its own extent exactly');
  // (the composer grows the extent over what it LAYS - roads, strips, zones, areas; a site or a placed object past it stands on the
  //  world's ground as it did in the user's editor, so it is listed, not held: rev 26's s26 / s28 at r1's far end, object a5)
  const LAID = ['roads', 'runways', 'zones', 'areas', 'terrain', 'surface', 'material', 'exclude', 'ttype'];
  check(EJ.x0 <= AE.x0 && EJ.z0 <= AE.z0 && EJ.x1 >= AE.x1 && EJ.z1 >= AE.z1 && far.filter(([L]) => LAID.includes(L)).every(([L, e]) => L === 'runways' ? inEJ(e.c) : ptsOf(L, e).every(inEJ)), '10 ...with them, its composed extent grows over what they lay (' + JSON.stringify(EJ) + ')');
  { const past = far.filter(([L, e]) => !LAID.includes(L) && !ptsOf(L, e).every(inEJ)).map(([L, e]) => L + ':' + e.id); if (past.length) console.log('     10 placed past the composed extent (they stand on the world ground, as in the editor): ' + past.join(' ')); }
  ed.select('r1');
  const [tT] = Tm(() => ed.cmd('set', { id: 'r1', patch: { traffic: 12 } }));
  check(R.lastDirty && R.lastDirty.ground === false, '10 the traffic changed is no ground edit (no patch, no ground re-sample)', JSON.stringify(R.lastDirty));
  const q = rec().layers.roads.find(r => r.id === 'r1').pts[150];
  const [tD] = Tm(() => ed.cmd('drag', { key: 'v150', x: q[0] + 3, z: q[1] }));
  const b = R.lastDirty && R.lastDirty.bbox, sp = b ? Math.max(b.x1 - b.x0, b.z1 - b.z0) : Infinity;
  check(sp < 3000, '10 a point of r1 dragged rebuilds its span (' + (sp | 0) + ' m across), not the 25 km road');
  console.log('     10 the user scenery: load ' + tL.toFixed(0) + ' ms, traffic changed ' + tT.toFixed(0) + ' ms, a point dragged ' + tD.toFixed(0) + ' ms (headless: the record and its composition)');
}

// 11 THE ROAD GRAPH and THE ROAD BED (G2950-G2953, contract v1.37; the user: roads join ONLY at waypoints, a junction is one
//   shared node, the traced points are never rewritten; "the road is sunk in many places ... ensuring the paved surface is
//   always visible"). On the user's own scenery: a new road's first point clicked by r1's waypoint lands ON it and the two
//   share a junction (r1's points untouched, one undo takes both back); the graph has the junction, r1 split there and a
//   path across; the junction dragged carries r1's waypoint with it (one undo); Alt+drag takes the road out (the lone id
//   goes); a road's end dragged onto a CONNECTION POINT joins it (its name kept, the graph's node named); a roadside apron
//   is made at a waypoint (an area, `roadside` its junction, the graph's node carries it); the bed on r1: its points the
//   same, its surface over the ground across its width where off it is under it; off again, r1 is the file's to the bit.
{
  const txt = fs.readFileSync(path.join(TOOLS, 'fixtures', 'scenery_user_jolene_rev23.json'), 'utf8');
  ed.load(txt);
  const r1File = JSON.stringify(PG.normalise(JSON.parse(txt).premises).layers.roads.find(r => r.id === 'r1'));
  const r1 = () => rec().layers.roads.find(r => r.id === 'r1'), P0 = JSON.stringify(r1().pts), T0 = JSON.stringify(r1().tan || null);
  const r1Same = () => JSON.stringify(r1().pts) === P0 && JSON.stringify(r1().tan || null) === T0;
  const K = 40, base = r1().pts[K].slice(0, 2), nb = r1().pts[K + 1], dl = Math.hypot(nb[0] - base[0], nb[1] - base[1]), n = [-(nb[1] - base[1]) / dl, (nb[0] - base[0]) / dl];
  const at = d => [+(base[0] + n[0] * d).toFixed(2), +(base[1] + n[1] * d).toFixed(2)];
  // 11a a new road's point by r1's waypoint: ON it, one junction, r1 untouched
  ed.setSection('roads'); ed.cmd('tool', { name: 'road' });
  ed.cmd('point', { x: base[0] + 0.8, z: base[1] - 0.6 }); ed.cmd('point', { x: at(60)[0], z: at(60)[1] }); ed.cmd('point', { x: at(120)[0], z: at(120)[1] });
  const rN = ed.cmd('commit'), road = () => find(rN).entry, jid = road().nodes && road().nodes[0];
  check(road().pts[0][0] === base[0] && road().pts[0][1] === base[1], '11a the new road\'s first point clicked by r1\'s waypoint lands exactly on it', JSON.stringify(road().pts[0]) + ' vs ' + JSON.stringify(base));
  check(!!jid && r1().nodes && r1().nodes[K] === jid && r1().nodes.filter(Boolean).length === 1, '11a the two share one junction id (r1\'s waypoint ' + (K + 1) + ')', String(jid));
  check(r1Same(), '11a r1\'s points and handles are bit for bit the file\'s');
  check(road().bed === true, '11a a new road stands on its bed');
  check(roundTrip(), '11a the record with its junction round-trips');
  ed.undo();
  check(!find(rN) && JSON.stringify(r1()) === r1File, '11a one undo takes the road AND r1\'s junction id back (r1 is the file\'s entry)');
  ed.redo();
  check(!!find(rN) && r1().nodes && r1().nodes[K] === jid, '11a ...and redo puts both back');
  // 11b the graph: the junction, r1 split there, a path across
  { const G = PG.compose(rec(), synth, { raster: false }).roadGraph(), J = G.node(jid);
    check(J && J.roads.indexOf('r1') >= 0 && J.roads.indexOf(rN) >= 0, '11b the graph has the junction, r1 and ' + rN + ' through it', J && JSON.stringify(J.roads));
    check(G.edges.filter(e => e.road === 'r1').length === 2, '11b r1 is two spans in the graph (split at the junction)', String(G.edges.filter(e => e.road === 'r1').length));
    const p = G.path(rN + ':1', 'r1:0');
    check(p && p.nodes.indexOf(jid) > 0 && p.len > 0, '11b a path from ' + rN + '\'s end to r1\'s start runs through it', p && (p.nodes.join('>') + ' ' + p.len.toFixed(0) + ' m')); }
  // 11c the junction dragged: r1's waypoint goes with it - one undo
  ed.cmd('tool', { name: 'select' }); ed.select(rN);
  const u0 = JSON.stringify(rec().layers.roads);
  ed.cmd('drag', { key: 'v0', x: at(5)[0], z: at(5)[1] });
  const p1 = JSON.parse(P0);
  check(road().pts[0][0] === at(5)[0] && r1().pts[K][0] === at(5)[0] && r1().pts[K][1] === at(5)[1], '11c the junction dragged carries r1\'s waypoint', JSON.stringify(r1().pts[K]));
  check(r1().pts.every((q, i) => i === K || JSON.stringify(q) === JSON.stringify(p1[i])), '11c ...and no other point of r1');
  ed.undo();
  check(JSON.stringify(rec().layers.roads) === u0 && r1Same(), '11c one undo takes the junction back (both roads)');
  // 11d Alt+drag: the road out of the junction; the lone id goes from r1
  ed.cmd('drag', { key: 'v0', x: at(8)[0], z: at(8)[1], alt: true });
  check(road().pts[0][0] === at(8)[0] && r1Same() && !road().nodes && JSON.stringify(r1()) === r1File, '11d Alt+drag takes ' + rN + ' out: r1 stays, and is the file\'s entry again (its lone junction id gone)');
  ed.undo();
  check(r1().nodes && r1().nodes[K] === jid && road().nodes && road().nodes[0] === jid && r1Same(), '11d undo joins them again');
  // 11e a connection point: a waypoint named, a road's end dragged onto it joins it, the graph's node named
  ed.cmd('tool', { name: 'road' }); ed.cmd('point', { x: at(200)[0], z: at(200)[1] }); ed.cmd('point', { x: at(260)[0], z: at(260)[1] });
  const rQ = ed.cmd('commit'); ed.cmd('tool', { name: 'select' });
  const jc = ed.cmd('connection', { id: rQ, i: 1 }); ed.cmd('junction', { jid: jc, patch: { name: 'the test gate' } });
  ed.cmd('tool', { name: 'road' }); ed.cmd('point', { x: at(300)[0], z: at(300)[1] }); ed.cmd('point', { x: at(330)[0], z: at(330)[1] });
  const rM = ed.cmd('commit'); ed.cmd('tool', { name: 'select' }); ed.select(rM);
  const qEnd = find(rQ).entry.pts[1], qBefore = JSON.stringify(find(rQ).entry.pts);
  ed.cmd('drag', { key: 'v1', x: qEnd[0] + 1, z: qEnd[1] - 0.7 });
  check(find(rM).entry.pts[1][0] === qEnd[0] && find(rM).entry.pts[1][1] === qEnd[1] && JSON.stringify(find(rQ).entry.pts) === qBefore, '11e a road\'s end dragged by a waypoint snaps onto it (the other road\'s points untouched)');
  check(find(rM).entry.nodes && find(rM).entry.nodes[1] === jc, '11e ...and joins the connection point ' + jc, JSON.stringify(find(rM).entry.nodes));
  { const G = PG.compose(rec(), synth, { raster: false }).roadGraph(), J = G.node(jc);
    check(J && J.name === 'the test gate' && J.conn && J.roads.length === 2, '11e the graph\'s node is the named connection point, two roads through it', J && JSON.stringify({ name: J.name, conn: J.conn, roads: J.roads })); }
  // 11f a roadside apron at rN's end: an area whose `roadside` is the waypoint's (new) junction; the graph's node carries it
  const aid = ed.cmd('apron', { id: rN, i: 2 }), A = aid && find(aid), jA = road().nodes && road().nodes[2];
  check(A && A.layer === 'areas' && A.entry.props.roadside && A.entry.props.roadside.node === jA && jA, '11f a roadside apron at a waypoint: an area, its roadside the waypoint\'s junction', aid + ' ' + jA);
  check(!PG.issues(rec()).some(s => /roadside|junction/.test(s)), '11f no issue', PG.issues(rec()).filter(s => /roadside|junction/.test(s)).join('; '));
  { const G = PG.compose(rec(), synth, { raster: false }).roadGraph(), N = G.node(jA);
    check(N && N.aprons.length === 1 && N.aprons[0].area === aid && N.aprons[0].r > 5 && N.aprons[0].use.indexOf('turn') >= 0, '11f the graph\'s node has the apron (room to turn ' + (N && N.aprons[0] ? N.aprons[0].r : '?') + ' m)'); }
  ed.undo();
  check(!find(aid) && !(road().nodes && road().nodes[2]), '11f one undo takes the apron and its junction id back');
  // 11g THE BED on r1: one click; its points the same; its surface over the ground across its width where off it is under it
  notes.length = 0; ed.select('r1');
  check(notes.indexOf('(road bed)') >= 0, '11g the road inspector shows the bed toggle');
  const hw = (+r1().w || 3.6) / 2, line = PG.roadLine(r1());
  const recNo = JSON.parse(JSON.stringify(rec())); recNo.layers.roads = recNo.layers.roads.filter(r => r.id !== 'r1');
  const Og = PG.compose(recNo, synth, { raster: false });
  const under = O => { let k = 0, m = 0; for (let i = 1; i + 1 < line.length; i += 4) { const a = line[i - 1], b = line[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; for (const s of [-hw, 0, hw]) { const lx = line[i][0] - dz / l * s, lz = line[i][1] + dx / l * s, w = O.frame.toWorld(lx, lz); m++; if (O.terrainAt(w[0], w[1]) < Og.terrainAt(w[0], w[1]) - 0.02) k++; } } return [k, m]; };
  const [kOff, m] = under(PG.compose(rec(), synth, { raster: false }));
  ed.cmd('set', { id: 'r1', patch: { bed: true } });
  check(r1Same(), '11g the bed on: r1\'s points and handles bit for bit');
  const [kOn] = under(PG.compose(rec(), synth, { raster: false }));
  check(kOn <= Math.ceil(m * 0.005), '11g the bed on: r1\'s surface over the ground across its width (' + kOn + ' of ' + m + ' samples under it; ' + kOff + ' without the bed)');
  ed.undo();
  check(r1Same() && !('bed' in r1()), '11g one undo: the bed off, r1 its own again');
  ed.select(rN); ed.undo(); ed.undo(); ed.undo(); ed.undo();
  check(r1Same(), '11 through every step of the graph and the bed, r1\'s traced points are the file\'s bit for bit');
}

// 12 THE USER'S OWN SAVED RECORD THROUGH THE v1.37 LOADER (A0, 12 Oct; tools/fixtures/scenery_user_jolene_rev23.json is the
//   user's backup D:/Dev/flydiy-notes/scenery-backups/Jolene_AFB_rev23_2026-10-11.json byte for byte, sha256 277abdfa...):
//   r1's points and handles bit for bit after the editor's load, after the composition and its road graph, after a save
//   round trip; and with Metlakatla's streets put back (the town switch on: restorePlaces, as the game does) its 129
//   junctions' level leaves r1's ground profile as it was without them, sample for sample
{
  const txt = fs.readFileSync(path.join(TOOLS, 'fixtures', 'scenery_user_jolene_rev23.json'), 'utf8');
  check(require('crypto').createHash('sha256').update(txt).digest('hex').slice(0, 16) === '277abdfa66b254bd', '12 the fixture is the user\'s backup of rev 23 byte for byte');
  const raw = JSON.parse(txt), r1raw = (raw.premises || raw).layers.roads.find(r => r.id === 'r1'), P0 = JSON.stringify([r1raw.pts, r1raw.tan || null]);
  const r1of = R0 => { const r = R0.layers.roads.find(q => q.id === 'r1'); return JSON.stringify([r.pts, r.tan || null]); };
  ed.load(txt);
  check(r1of(rec()) === P0, '12 r1\'s ' + r1raw.pts.length + ' points and handles bit for bit after the load');
  const O12 = PG.compose(rec(), synth, { raster: false }), G12 = O12.roadGraph();
  check(r1of(rec()) === P0 && r1of(O12.rec) === P0 && G12.edges.some(e => e.road === 'r1'), '12 ...after the composition and its road graph (r1 ' + G12.edges.filter(e => e.road === 'r1').length + ' span(s) in it)');
  check(r1of(PG.unwrap(PG.envelope('t', rec())).rec) === P0, '12 ...and after a save round trip');
  const J = PG.unwrap(fs.readFileSync(path.join(TOOLS, 'fixtures', 'island_jolene.json'), 'utf8')).rec, cut = PG.dropPlaces(J, ['mk_']).cut;
  const withTown = PG.restorePlaces(PG.unwrap(txt).rec, cut);
  const noIds = JSON.parse(JSON.stringify(withTown)); for (const r of noIds.layers.roads) if (/^mk_/.test(r.id)) delete r.nodes; noIds.layers.junctions = (noIds.layers.junctions || []).filter(j => !/^mk_/.test(j.id));
  check(withTown.layers.roads.filter(r => /^mk_/.test(r.id) && r.nodes).length > 50 && r1of(withTown) === P0, '12 the town put back: its junctioned streets beside r1 untouched');
  const Ot = PG.compose(withTown, synth, { raster: false }), On = PG.compose(noIds, synth, { raster: false }), line = PG.roadLine(r1raw);
  let worst = 0, n = 0; for (let i = 0; i < line.length; i += 2) { const w = Ot.frame.toWorld(line[i][0], line[i][1]); worst = Math.max(worst, Math.abs(Ot.terrainAt(w[0], w[1]) - On.terrainAt(w[0], w[1]))); n++; }
  check(worst === 0, '12 Metlakatla\'s junction level leaves r1\'s ground profile as it was (' + n + ' samples along its 24.9 km, worst ' + worst.toFixed(4) + ' m)');
  console.log('     12 the user\'s rev 23 (sha256 277abdfa66b254bd): r1 ' + r1raw.pts.length + ' points + handles bit for bit through load, compose + road graph (' + G12.edges.filter(e => e.road === 'r1').length + ' span), save; town put back (' + withTown.layers.roads.filter(r => /^mk_/.test(r.id)).length + ' streets, ' + new Set([].concat(...withTown.layers.roads.map(r => r.nodes || [])).filter(Boolean)).size + ' junction ids): r1\'s ground over ' + n + ' samples differs by ' + worst + ' m from the town without junctions');
}

// 13 THE USER'S ROAD SHIPPED (G2956; the user, 11 Oct: "Please extract my long road to put in official"): r1 of their rev 26
//    save (tools/road_ship.py; the entry kept in tools/fixtures/scenery_user_r1_rev26.json with the save's sha256) is the
//    shipped fixture's r1 bit for bit - every field as saved, nothing else of the save shipped (no strip of theirs) -
//    and the shipped record loads, composes and saves it unchanged
{
  // (G3020: the user re-drew r1 in rev 28 - its junction ids, 254 nodes - and rev 28 ships whole (row 15): r1 is rev 28's,
  //  bit for bit; the rev 26 extraction (scenery_user_r1_rev26.json) stays as history; 'strip 8' (w1) the user deleted)
  // (RE-PINNED 30 Nov, SCENERY-SHIP-23: the user's Jolene AFB (23) save joins their new road r50 to r1 at its node 94 (junction id
  //  j12) - r1 is AFB (23)'s now, bit for bit: the save the ship manifest names, row 15's)
  // (AFB39, 10 Dec: the user re-drew r1's south end - it starts on Cedar Harbour's streets now - r1 is AFB (39)'s, bit for bit)
  // (AFB41, map rev 40: the user's AFB (41) save joins strip 29's roads to r1 (j25, j21); made before rev 39, it carries r1 without
  //  (39)'s start on Cedar Harbour's streets - its manifest's fieldPatches.r1 carries it, as SCENERY-SHIP-30's did)
  const M28 = JSON.parse(fs.readFileSync(path.join(TOOLS, 'fixtures', 'scenery_ship_afb41.json'), 'utf8'));
  const S28 = JSON.parse(fs.readFileSync(path.join(TOOLS, 'fixtures', M28.save), 'utf8'));
  // (SCENERY-SHIP-30: a save made on an older island carries r1 without (23)'s join - the manifest's fieldPatches.r1 carries it, as row 15 reads it)
  const K = { road: Object.assign({}, (S28.premises || S28).layers.roads.find(r => r.id === 'r1'), (M28.fieldPatches || {}).r1 || {}), sha256: M28.sha256, save: null };
  if (Array.isArray(K.road.nodes)) K.road.nodes = K.road.nodes.map(n => (n && (M28.renamesJunction || {})[n]) || n);   // (the manifest's junction renames, as row 15 reads them)
  const FX = JSON.parse(fs.readFileSync(path.join(TOOLS, 'fixtures', 'island_jolene.json'), 'utf8')), FL = (FX.premises || FX).layers;
  const shipped = FL.roads.find(r => r.id === 'r1');
  check(shipped && JSON.stringify(shipped) === JSON.stringify(K.road), '13 the shipped r1 is the user\'s save\'s r1 bit for bit (' + (K.road.pts || []).length + ' points, save sha256 ' + String(K.sha256).slice(0, 16) + ')');
  check(!FL.runways.some(w => /^strip 8$/.test(String(w.name || ''))) && FL.roads.filter(r => r.id === 'r1').length === 1, '13 ...and one r1; strip 8 (w1, deleted by the user) not shipped');
  const PJ = PG.unwrap(JSON.stringify(FX)).rec, r1j = PJ.layers.roads.find(r => r.id === 'r1');
  const same = r => JSON.stringify([r.pts, r.tan || null]) === JSON.stringify([K.road.pts, K.road.tan || null]);
  check(r1j && same(r1j) && same(PG.unwrap(PG.envelope('t', PJ)).rec.layers.roads.find(r => r.id === 'r1')) && same(PG.compose(PJ, synth, { raster: false }).rec.layers.roads.find(r => r.id === 'r1')), '13 the shipped record loads, composes and saves r1 unchanged');
  const savePath = K.save ? 'D:/Dev/flydiy-notes/scenery-backups/' + K.save : '';
  if (savePath && fs.existsSync(savePath)) check(require('crypto').createHash('sha256').update(fs.readFileSync(savePath)).digest('hex') === K.sha256, '13 (the save on this machine is the one it was taken from)');
}

// 14 PLACER-FAST (G3000-G3009; the user: "adding assets in the editor is a bit of a pain, really, really long to move,
//    update, rotate"). A placed object's commit - its drop, its drag's release, its turn, a number, its undo - hands the
//    renderer that object alone (R.objectEdit: no composition, no rebuild); anything else, or a renderer that cannot,
//    rebuilds as before. The roads' build keys (PG.roadBuildKeys): a road is drawn again only when ITS key changes or a
//    ground edit's box touches it - one row a way a road must be drawn again (its own change, what it keeps clear of near
//    it, a ground edit, a road taken away / added). The scale of a placed prop reaches its composed record.
{
  const txt = fs.readFileSync(path.join(TOOLS, 'fixtures', 'scenery_user_jolene_rev23.json'), 'utf8');
  ed.load(txt); ed.cmd('tool', { name: 'select' });
  const r0 = () => [R.rebuilds || 0, R.fastCalls || 0];
  // 14a the drop, the release, a turn, a number, the undo: the object alone, no rebuild
  let [b0, f0] = r0();
  const pid = ed.cmd('place', { x: 120, z: -40, key: 'stub|box', yaw: 0.3, s: 1.5 });
  check(pid && R.rebuilds === b0 && R.fastCalls === f0 + 1 && R.lastObjs.length === 1 && R.lastObjs[0].before === null && R.lastObjs[0].after.id === pid, '14a a model dropped: the renderer makes it alone, no rebuild', JSON.stringify(r0()));
  ed.select(pid);
  [b0, f0] = r0();
  ed.cmd('drag', { key: 'v0', x: 131.5, z: -38 });
  check(R.rebuilds === b0 && R.fastCalls === f0 + 1 && R.lastObjs[0].before.x === 120 && R.lastObjs[0].after.x === 131.5, '14a its drag released: that object alone, its before and after', JSON.stringify(R.lastObjs && R.lastObjs[0] && [R.lastObjs[0].before.x, R.lastObjs[0].after.x]));
  [b0, f0] = r0();
  ed.cmd('set', { id: pid, patch: { yaw: 1.2, s: 2 } });
  check(R.rebuilds === b0 && R.fastCalls === f0 + 1 && R.lastObjs[0].after.yaw === 1.2 && R.lastObjs[0].after.s === 2, '14a a turn and a scale set: the object alone');
  [b0, f0] = r0();
  ed.undo();
  check(R.rebuilds === b0 && R.fastCalls === f0 + 1 && R.lastObjs[0].after.yaw === 0.3 && R.lastObjs[0].before.yaw === 1.2, '14a undone: the object alone, back as it was');
  // 14b what is NOT an object's alone: a renderer that cannot, a command with an area in it, an aeroplane (the strips clear it)
  R.fastOn = false; [b0, f0] = r0();
  ed.cmd('set', { id: pid, patch: { yaw: 0.9 } });
  check(R.rebuilds === b0 + 1 && R.fastCalls === f0, '14b a renderer that cannot: the rebuild as before');
  R.fastOn = true;
  [b0, f0] = r0();
  const aid = ed.cmd('place', { x: 300, z: 300, key: 'stub|box' }); ed.cmd('set', { id: aid, patch: { kind: 'aircraft', key: 'arch:cub' } });
  check(R.rebuilds === b0 + 1 && R.fastCalls === f0 + 1, '14b an aeroplane is not an object alone (the strips\' way out clears it): rebuilt', JSON.stringify(r0()) + ' from ' + JSON.stringify([b0, f0]));
  [b0, f0] = r0();
  ed.cmd('set', { id: 'r1', patch: { traffic: 3 } });
  check(R.rebuilds === b0 + 1 && R.fastCalls === f0, '14b a road\'s edit rebuilds as before (its traffic)');
  // 14c the scale reaches the composed record (it was dropped there: the built prop stood at x1 after the first rebuild)
  { const O14 = PG.compose(rec(), synth, { raster: false }), ob = (O14.records.objects || []).find(q => q.id === pid);
    check(ob && ob.s === 1.5 && !(O14.records.objects || []).some(q => q.id !== pid && 's' in q), '14c a placed prop\'s scale is on its composed record (and only a scaled one carries it)', JSON.stringify(ob)); }
  // 14d THE ROADS' BUILD KEYS: one row a way a road is drawn again
  const Ok = () => PG.compose(rec(), synth, { raster: false });
  const K0 = PG.roadBuildKeys(Ok()), ids = Array.from(K0.keys());
  const diff = (A, B) => ids.filter(id => A.get(id) !== B.get(id));
  check(K0.size >= 15 && JSON.stringify(Array.from(PG.roadBuildKeys(Ok()))) === JSON.stringify(Array.from(K0)), '14d every road has a key, the same for the same record (' + K0.size + ' roads)');
  ed.cmd('set', { id: 'r1', patch: { traffic: 4 } });
  { const K1 = PG.roadBuildKeys(Ok()), d1 = diff(K0, K1);
    check(d1.length === 1 && d1[0] === 'r1', '14d its own change (r1\'s traffic): r1 alone drawn again', d1.join()); }
  const K1 = PG.roadBuildKeys(Ok());
  { const near = rec().layers.roads.find(r => r.id === 'r_airport'), q = near.pts[1];
    ed.cmd('tool', { name: 'concrete' }); for (const d of [[-6, -6], [6, -6], [6, 6], [-6, 6]]) ed.cmd('point', { x: q[0] + d[0], z: q[1] + d[1] }); const cid = ed.cmd('commit'); ed.cmd('tool', { name: 'select' });
    const K2 = PG.roadBuildKeys(Ok()), d2 = diff(K1, K2);
    check(cid && d2.indexOf('r_airport') >= 0 && d2.length < ids.length / 2, '14d a pavement laid by it (what its poles and rails keep clear of): r_airport and its neighbours drawn again, not the island (' + d2.length + ' of ' + ids.length + ')', d2.join());
    ed.cmd('setProp', { id: cid, prop: 'marks', patch: { kind: 'hatch' } });
    const K3 = PG.roadBuildKeys(Ok()), d3 = diff(K2, K3);
    check(d3.length === 0, '14d its marks changed (paint, not its shape): no road drawn again - the pavement polygon is drawn again on its own', d3.join()); }
  { // (G2960) a strip moved: the roads near it drawn again, not the island's (a strip was in every road's key)
    const Ka = PG.roadBuildKeys(Ok()), w = rec().layers.runways.find(r => r.id === 'w3');
    ed.cmd('set', { id: 'w3', patch: { c: [w.c[0] + 10, w.c[1]] } });
    const Kb = PG.roadBuildKeys(Ok()), dw = Array.from(Ka.keys()).filter(id => Ka.get(id) !== Kb.get(id));
    check(dw.length < Ka.size / 3, '14d a strip moved (w3): ' + dw.length + ' of ' + Ka.size + ' roads drawn again - those near it, not the island', dw.join());
    ed.undo(); }
  { const rd = Ok().roads.find(r => r.id === 'r_airport'), far = Ok().roads.find(r => r.id === 'mn_main'), q = rd.pts[Math.floor(rd.pts.length / 2)];
    const box = { x0: q[0] - 5, z0: q[1] - 5, x1: q[0] + 5, z1: q[1] + 5 };
    check(PG.roadBoxTouch(rd, box, 30) && !PG.roadBoxTouch(far, box, 30), '14d a ground edit\'s box: the road under it drawn again, a road far from it not'); }
  { const before = PG.roadBuildKeys(Ok());
    const rid = ed.cmd('delete', { id: 'v_west' }) && 'v_west', K4 = PG.roadBuildKeys(Ok());
    check(!K4.has('v_west') && K4.size === before.size - 1, '14d a road taken away: its key gone (its part, line and rail given back)');
    ed.undo();
    const K5 = PG.roadBuildKeys(Ok());
    check(K5.has('v_west') && K5.get('v_west') === before.get('v_west'), '14d ...and put back: its key the same as before (drawn again, as it was)'); }
  // 14d' (G3008) THE GAME'S SIDE of an edit (render_world / app.js; the page only - source scans): a placed object's edit
  //      touches no strip; any other edit re-samples its own box and stands the strips again only when one changed or the
  //      box reaches one (every edit stood every strip of the island: their fine ground, pavement, lights, socks, rocks)
  { const AP = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'app.js'), 'utf8'), RW = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'render_world.js'), 'utf8');
    check(/if \(layer === 'objects'\) return;/.test(AP) && /repaintStrips\(null\)/.test(AP) && /refreshGround\(wb\); if \(window\.WORLD\.repaintStrips\) window\.WORLD\.repaintStrips\(wb\)/.test(AP), '14d\' the game: an object\'s edit no strip, another edit its box and its strips');
    check(/repaintStrips = \(box\) => \{/.test(RW) && /repaintStrips: \(box\) => repaintStrips\(box\)/.test(RW) && /if \(!need\) return false;/.test(RW), '14d\' render_world stands the strips again only when one changed or the box reaches one'); }
  // 14e THE TIMES, headless: an object's release through the editor (the renderer's part is the page's) against what the
  //     whole rebuild composed each time; the keys' own cost on the user's scenery with the town put back (the cache's price)
  { const Tm = f => { const t = process.hrtime.bigint(); f(); return Number(process.hrtime.bigint() - t) / 1e6; };
    ed.select(pid);
    const tFast = Tm(() => ed.cmd('drag', { key: 'v0', x: 140, z: -35 }));
    R.fastOn = false; const tFull = Tm(() => ed.cmd('drag', { key: 'v0', x: 145, z: -35 })); R.fastOn = true;
    const J = PG.unwrap(fs.readFileSync(path.join(TOOLS, 'fixtures', 'island_jolene.json'), 'utf8')).rec, OT = PG.compose(J, synth, { raster: false });
    const tKeys = Tm(() => PG.roadBuildKeys(OT));
    check(tFast < 50 && tKeys < 500, '14e an object released: ' + tFast.toFixed(1) + ' ms through the editor (' + tFull.toFixed(0) + ' ms with the whole rebuild\'s composition); the roads\' keys on the island (' + OT.roads.length + ' roads, the town and r1) ' + tKeys.toFixed(0) + ' ms');
    console.log('     14 PLACER-FAST: an object released ' + tFast.toFixed(1) + ' ms (editor) vs ' + tFull.toFixed(0) + ' ms (editor + the composition a rebuild runs); road keys ' + tKeys.toFixed(0) + ' ms for ' + OT.roads.length + ' roads'); }
}

// 15 THE USER'S SCENERY SHIPPED (G3010 SCENERY-SHIP; the user, 11 Oct 22:45: "I have done a lot of new roads and scenery
//    that should become default. Not the altiport ... until fixed though"): tools/fixtures/scenery_ship_rev26.json names
//    the save (kept byte for byte beside it), what is held back (the altiport's strips), the removals the user confirmed
//    and the record settings. The shipped fixture, migrated, the town cut as a save has it, IS the save entry by entry
//    (normalised) - but for a `stage`, which a save (the sandbox's view, every track at its max) never carries and the
//    shipped record keeps, and the entries only a stage stands (`sg_`) or a removal not yet confirmed keeps.
//    (JOLENE-FOLD 25 Oct, the user: "my new scenery gets folded in right away": the manifest is scenery_ship_afb19.json, the
//    Jolene AFB (19) save; rev 28's stays beside it as the record of that ship - row 13's r1 still reads it)
{
  // (AFB39, 10 Dec: the user's Jolene AFB (39) save ships - made on the shipped island, so every older patch and rename is IN it: its own
  //  manifest, scenery_ship_afb39.json, names only what master changed since and what the landing moved, each with its why. afb19's stays:
  //  GATE AFB0220 and MUDLADDER hold their parts to it. The save was made with the town ON: the town is compared too, entry by entry)
  // (AFB41, map rev 40, 14 Dec: the user's Jolene AFB (41) save ships - made on an OLDER island (3874be80b, before rev 39) and merged item
  //  by item onto rev 39: its manifest, scenery_ship_afb41.json, holds back what rev 39 removed (except), renumbers its new ids rev 39
  //  already held (renames), and patches the fields rev 39 changed after its base (fieldPatches), each with its why; w11's width held at
  //  7 m (the user, 13 Dec: "defaults OK, width 7"). afb39's stays beside it as the record of that ship)
  const M = JSON.parse(fs.readFileSync(path.join(TOOLS, 'fixtures', 'scenery_ship_afb41.json'), 'utf8'));
  const stxt = fs.readFileSync(path.join(TOOLS, 'fixtures', M.save), 'utf8');
  check(require('crypto').createHash('sha256').update(stxt).digest('hex') === M.sha256, '15 the save beside the manifest is the user\'s, byte for byte (' + M.sha256.slice(0, 16) + ')');
  const B = PG.unwrap(stxt).rec, A0 = PG.unwrap(fs.readFileSync(path.join(TOOLS, 'fixtures', 'island_jolene.json'), 'utf8')).rec;
  const townOn = (B.layers.zones || []).some(z => /^mk_/.test(String(z.id))), A = townOn ? A0 : PG.dropPlaces(A0, ['mk_']).rec;
  check(townOn === !!M.town, '15 the manifest says whether the save carries the town (' + (townOn ? 'on: compared too' : 'off') + ')');
  // (SCENERY-SHIP-30, 1 Dec: a save made on an older island and MERGED on the shipped one - its new ids that the shipped record already
  //  held were renumbered: the manifest's `renames` (save id -> shipped id) and `renamesJunction` (a road node's token) put the save's
  //  entries under the ids they ship as, before anything is compared - every one of them still compared whole)
  { const RN = M.renames || {}, RJ = M.renamesJunction || {}; let nR = 0;
    for (const L of Object.keys(B.layers)) for (const e of B.layers[L] || []) { if (e && RN[e.id]) { e.id = RN[e.id]; nR++; } if (e && Array.isArray(e.nodes)) e.nodes = e.nodes.map(n => (n && RJ[n]) || n); }
    if (Object.keys(RN).length) check(nR === Object.keys(RN).length, '15 the save\'s renumbered entries ship under their new ids (' + nR + ' of ' + Object.keys(RN).length + ' renames)'); }
  const EX = new Set(M.except), RM = new Set(M.remove);
  // (G3014) a road the user stopped at a strip: the save's road cut by the same function the ship used
  for (const [rid, wid] of Object.entries(M.trim || {})) { const r = B.layers.roads.find(q => q.id === rid), w = B.layers.runways.find(q => q.id === wid);
    const cut = r && w && PG.roadCutAtPoly(r, PG.runwayBox(Object.assign({}, PG.RUNWAY_DEF, w), 0));
    check(!!cut && cut.pts.length < r.pts.length, '15 ' + rid + ' stops at the edge of ' + wid + ' (' + (r ? r.pts.length : '?') + ' -> ' + (cut ? cut.pts.length : '?') + ' points)');
    if (cut) B.layers.roads[B.layers.roads.indexOf(r)] = cut; }
  const un = e => { const c = JSON.parse(JSON.stringify(e)); delete c.stage; delete c.src; if (Array.isArray(c.items)) for (const it of c.items) if (it) delete it.stage; return JSON.stringify(c); };
  const staged = e => !!(e && (e.stage || (Array.isArray(e.items) && e.items.some(it => it && it.stage)) || /^sg_/.test(String(e.id || ''))));
  // (G3014: the strips the manifest names in clearDefault ship WITHOUT their own `clear` - today's box, as every strip; the rest of
  //  the entry is the save's)
  // (G3014: and the plots the manifest moves - plotMoves {runway: {plot: [x, z]}}: the save's plot taken to where it ships)
  const PMv = M.plotMoves || {};
  // (G3020: and the fields the manifest patches after the ship - fieldPatches {entry id: {field: value}}, SCENERY-ED-1's HOME rework on rev 28)
  const FPa = M.fieldPatches || {};
  // (SCENERY-PLACE, 3 Nov: and one site item's P keys the manifest patches after the ship - itemPatches {site id: {item id:
  //  {P key: value}}} - a field patch would carry the site's whole item list; the mine's air taxi office's sign off its posts)
  const IPa = M.itemPatches || {};
  const CD = new Set(M.clearDefault || []), unC = e => { const c = JSON.parse(un(e)); if (CD.has(c.id)) delete c.clear;
    if (FPa[c.id]) Object.assign(c, JSON.parse(JSON.stringify(FPa[c.id])));
    if (IPa[c.id] && Array.isArray(c.items)) for (const it of c.items) if (it && IPa[c.id][it.id]) it.P = Object.assign({}, it.P || {}, JSON.parse(JSON.stringify(IPa[c.id][it.id])));
    // (MINE-GARAGE-SIDE 26 Oct: a move may turn the plot too - a third number, its heading)
    if (PMv[c.id] && Array.isArray(c.plots)) for (const p of c.plots) if (p && PMv[c.id][p.id]) { p.x = PMv[c.id][p.id][0]; p.z = PMv[c.id][p.id][1]; if (PMv[c.id][p.id].length > 2) p.hdg = PMv[c.id][p.id][2]; }
    return JSON.stringify(c); };
  check([...CD].every(id => { const w = (A.layers.runways || []).find(q => q.id === id); return w && !('clear' in w); }), '15 the strips the manifest names ship with the clearance of today, not their own (' + [...CD].join(', ') + ')');
  // (G3020) an AREA compared by what it composes - its areaEntries, keys sorted: an area the user grew in the editor (rev 28's
  //  tw_t_valley: + wheels + draw; tw_m_parking: + wheels + marks) ships as v1 sources and folds back with its props in the
  //  fold's order and its marks inside its draw - the same ground, another spelling
  const sk = v => Array.isArray(v) ? v.map(sk) : v && typeof v === 'object' ? Object.keys(v).sort().reduce((o, k) => (o[k] = sk(v[k]), o), {}) : v;
  const canA = s => { const c = JSON.parse(s); if (c.props) c.props = PG.areaEntries(Object.assign({}, c, { src: null })).map(q => { const x = Object.assign({}, q.entry); delete x.id; delete x.poly; return [q.layer, sk(x)]; }).sort((p, q) => p[0] < q[0] ? -1 : 1); return JSON.stringify(sk(c)); };
  // (WS-541 ZONES, 24 Dec: and its own keys sorted too, as DIRT-STRIP sorts every other layer's - a field patch the save's area lacks
  //  (a15 / a22 / a23: their zone NAME, which the save never had) lands last in it, second in the shipped one: the same area, another
  //  key order. Every value is still compared, the props through their composed entries as before)
  // (JOLENE-FOLD) a staged item the save has not at all - shown only below its track's max, so not in the sandbox's view - is
  //  the shipped entry's own (the old club hangar, the mine's mill)
  const svItems = (x, y) => { if (!Array.isArray(x.items) || !Array.isArray(y.items)) return x; const ids = new Set(y.items.map(q => q && q.id));
    return Object.assign({}, x, { items: x.items.filter(it => !(it && it.stage) || ids.has(it.id)) }); };
  // (JOLENE-FOLD) a save made below a track's max carries a staged entry at its `stage.vary` variant (AFB (19): tw_ski at
  //  resort<3, nv_strip at survey<1): a field equal to a variant is the stage's - the shipped entry's own value, as the ship
  //  tool's devary and stageRestore put it back
  //  (and the view's own `stageSown` mark never ships: the ship tool drops it)
  const devary = (y0, x) => { const y = y0 && y0.stageSown !== undefined ? Object.assign({}, y0) : y0; if (y !== y0) delete y.stageSown;
    const vs = x && x.stage && Array.isArray(x.stage.vary) ? x.stage.vary : []; if (!vs.length) return y;
    const c = JSON.parse(JSON.stringify(y)), eq = (p, q) => JSON.stringify(p) === JSON.stringify(q);
    for (const q of vs) for (const k of Object.keys(q)) { if (k === 'show') continue;
      if (k === 'P') { if (c.P) for (const pk of Object.keys(q.P || {})) if (eq(c.P[pk], q.P[pk])) { if (x.P && pk in x.P) c.P[pk] = x.P[pk]; else delete c.P[pk]; } continue; }
      if (eq(c[k], q[k])) { if (x[k] === undefined) delete c[k]; else c[k] = JSON.parse(JSON.stringify(x[k])); } }
    return c; };
  // (DIRT-STRIP 10 Nov: an entry compared by its keys, sorted - a field patch the save's entry lacks (w3's micro) lands last
  //  in it and in its place in the shipped one: the same entry, another key order)
  const ord = s => JSON.stringify(sk(JSON.parse(s)));
  const same = (L, x, y) => L === 'areas' ? canA(unC(x)) === canA(unC(y)) : ord(unC(svItems(x, y))) === ord(unC(devary(y, x)));
  // (JOLENE-FOLD) an area the save folded from STAGED v1 entries (the sandbox's view carries no stage, so they fold; the shipped
  //  record's staged entries do not - sg_x_mill, sg_x_lodge): its entries against those sources, stage aside
  const fromStaged = e => !!(e.src && Object.keys(e.src).length) && Object.entries(e.src).every(([k, s]) => (A.layers[k] || []).some(q => q.id === s[0] && q.stage));
  const srcSame = e => PG.areaEntries(e).every(q => { const f = (A.layers[q.layer] || []).find(z => z.id === q.entry.id); return !!f && JSON.stringify(sk(JSON.parse(un(f)))) === JSON.stringify(sk(JSON.parse(un(q.entry)))); });
  const RAWL = JSON.parse(fs.readFileSync(path.join(TOOLS, 'fixtures', 'island_jolene.json'), 'utf8')).layers;
  const srcSameRaw = e => PG.areaEntries(e).every(q => { const f = (RAWL[q.layer] || []).find(z => z.id === q.entry.id); return !!f && JSON.stringify(sk(JSON.parse(un(f)))) === JSON.stringify(sk(JSON.parse(un(q.entry)))); });
  const bad = [], pending = [];
  for (const L of PG.LAYERS) {
    const a = new Map((A.layers[L] || []).map(e => [e.id, e])), b = new Map((B.layers[L] || []).map(e => [e.id, e]));
    for (const [id, e] of b) { if (EX.has(id)) { if (a.has(id)) bad.push(L + ' ' + id + ' held back, but shipped'); continue; }
      if (!a.has(id)) { if (L === 'areas' && fromStaged(e)) { if (!srcSame(e)) bad.push(L + ' ' + id + ' differs from its staged sources'); }
        // (SCENERY-SHIP-30: an area the user grew a NEW source on - tw_m_platform and nv_dance got wheels: their surface '~w' - ships as
        //  its v1 entries, and the loader folds them under another of its sources' ids: each v1 entry it makes, in the shipped record's
        //  raw layers, field for field)
        else if (L === 'areas' && e.src && Object.keys(e.src).length && srcSameRaw(e)) continue;
        else bad.push(L + ' ' + id + ' not shipped'); }
      else if (!same(L, a.get(id), e)) bad.push(L + ' ' + id + ' differs'); }
    for (const [id, e] of a) if (!b.has(id)) { if (RM.has(id)) bad.push(L + ' ' + id + ' removal confirmed, still shipped'); else if (!staged(e)) pending.push(id); }
  }
  check(!bad.length, '15 the shipped record is the save entry by entry (held back: ' + (M.except.join(', ') || 'none') + ')', bad.slice(0, 6).join('; '));
  const FX = JSON.parse(fs.readFileSync(path.join(TOOLS, 'fixtures', 'island_jolene.json'), 'utf8')), FL = (FX.premises || FX).layers;
  let nSt = 0, nIt = 0; for (const L of Object.keys(FL)) for (const e of FL[L] || []) { if (e && e.stage) nSt++; if (e && Array.isArray(e.items)) for (const it of e.items) if (it && it.stage) nIt++; }
  // RE-PINNED 9 Nov (HOME-LAYOUT, the user: the club's long hangar "has no reason to exist"): its construction kit sg_k_hangar and
  // its site item s_club hangar_long left the record on purpose - 17 / 5 -> 16 / 4
  check(nSt >= 16 && nIt >= 4,'15 every stage the shipped record had is still on it (' + nSt + ' entries, ' + nIt + ' site items) - a save never carries them');
  console.log('     15 the user\'s ' + M.save + ' shipped: ' + B.layers.roads.length + ' roads in the save; the removals the save makes and the user has not confirmed (kept): ' + (pending.join(', ') || 'none'));
}

// 16 THE LONE ROAD'S PATCH (G3013; the user's 66 km of graded road made the fine 2 m patch 7x what it was for every
//    player): on the shipped record as a player has it (the town off), the roads' chunks with the lone rule against the
//    margin everywhere - far fewer - and every chunk where a road MEETS something (a segment not lone) the same as
//    before: the patch shrinks only along the lone stretches. The ground is the composition's either way (the patch is
//    how finely it is drawn, not what it is)
{
  const J = PG.dropPlaces(PG.unwrap(fs.readFileSync(path.join(TOOLS, 'fixtures', 'island_jolene.json'), 'utf8')).rec, ['mk_']).rec;
  const flat = { id: 'flat', terrainH: () => 0, waterH: () => -100 }, O16 = PG.compose(J, flat, { raster: false }), F = O16.frame, R = O16.rec, PCH = 64;
  const e = O16.extent, c = [F.toWorld(e.x0, e.z0), F.toWorld(e.x1, e.z0), F.toWorld(e.x1, e.z1), F.toWorld(e.x0, e.z1)];
  const bounds = { i0: Math.floor((Math.min(...c.map(q => q[0])) - 40) / PCH), i1: Math.floor((Math.max(...c.map(q => q[0])) + 40) / PCH), j0: Math.floor((Math.min(...c.map(q => q[1])) - 40) / PCH), j1: Math.floor((Math.max(...c.map(q => q[1])) + 40) / PCH) };
  const t0 = process.hrtime.bigint();
  const NEW = PG.roadPatchChunks(R, F, PCH, bounds, { runways: O16.runways }), ms = Number(process.hrtime.bigint() - t0) / 1e6;
  const OLD = PG.roadPatchChunks(R, F, PCH, bounds, { runways: O16.runways, lone: false });
  const lone = PG.roadLoneSegs(R, O16.runways);
  let segs = 0, nLone = 0; for (const [, s] of lone) { segs += s.length; for (const v of s) nLone += v; }
  check(NEW.size < OLD.size * 0.7, '16 the lone stretches\' patch: ' + NEW.size + ' chunks of 64 m where the margin everywhere made ' + OLD.size + ' (' + nLone + ' of ' + segs + ' road segments lone; ' + ms.toFixed(0) + ' ms)');
  // every chunk the old rule marked and the lone rule does not is a lone stretch's alone: no segment that meets anything
  // marks it by the old rule (its box grown by its margin, its centre within margin + half a diagonal - activeChunks')
  const HALFD = PCH * 0.7072; let miss = 0, near = 0;
  const gone = Array.from(OLD).filter(k => !NEW.has(k)); near = gone.length;
  for (const k of gone) {
    const [ci, cj] = k.split(',').map(Number), cx = (ci + 0.5) * PCH, cz = (cj + 0.5) * PCH, lc = F.toLocal(cx, cz);
    let held = false;
    for (const r of R.layers.roads) { const ls = lone.get(r.id); if (!ls || held) continue; const m = (+r.w || 3.6) / 2 + (+r.falloff || 6) + 6;
      for (let q = 1; q < r.pts.length && !held; q++) { if (ls[q - 1]) continue; const a = r.pts[q - 1], b = r.pts[q];
        const cs = [[Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m], [Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + m], [Math.min(a[0], b[0]) - m, Math.max(a[1], b[1]) + m], [Math.max(a[0], b[0]) + m, Math.min(a[1], b[1]) - m]].map(z => F.toWorld(z[0], z[1]));
        const inBox = ci >= Math.floor(Math.min(...cs.map(z => z[0])) / PCH) && ci <= Math.floor(Math.max(...cs.map(z => z[0])) / PCH) && cj >= Math.floor(Math.min(...cs.map(z => z[1])) / PCH) && cj <= Math.floor(Math.max(...cs.map(z => z[1])) / PCH);
        if (inBox && PG.distPtSeg(lc[0], lc[1], a, b) <= m + HALFD) held = true; } }
    if (held) miss++;
  }
  check(miss === 0 && near > 0, '16 where a road meets anything (its segment not lone), every chunk of the old margin is still drawn finely: the ' + near + ' chunks dropped are on lone stretches only', miss + ' dropped under a segment that meets something');
  // a lone stretch: every chunk whose centre is in its band is still drawn finely
  let bandMiss = 0;
  for (const r of R.layers.roads) { const ls = lone.get(r.id); if (!ls) continue; const m = (+r.w || 3.6) / 2 + (+r.falloff || 6) + 6;
    for (let s = 1; s < r.pts.length; s++) { if (!ls[s - 1]) continue; const a = r.pts[s - 1], b = r.pts[s], mid = F.toWorld((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), k = Math.floor(mid[0] / PCH) + ',' + Math.floor(mid[1] / PCH);
      const lc = F.toLocal((Math.floor(mid[0] / PCH) + 0.5) * PCH, (Math.floor(mid[1] / PCH) + 0.5) * PCH); if (PG.distPtSeg(lc[0], lc[1], a, b) <= m && !NEW.has(k)) bandMiss++; } }
  check(bandMiss === 0, '16 a lone stretch keeps the chunks its band covers', bandMiss + ' missing');
  const RP = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'render_premises.js'), 'utf8');
  check(/PG\.roadPatchChunks\(rec, F, PCH, \{ i0, i1, j0, j1 \}/.test(RP), '16 the game marks its roads\' chunks with the same function');
  console.log('     16 the lone road\'s patch (the town off): ' + OLD.size + ' -> ' + NEW.size + ' chunks of 64 m (' + ((OLD.size - NEW.size) * 33 * 33 / 1e6).toFixed(2) + ' M fewer 2 m samples); ' + nLone + ' of ' + segs + ' segments lone');
}

// 17 A SITE'S ITEMS (G3005; the user: "anything related to placing assets from SITE is painfully slow. Rotate, place, edit,
//    delete, all of it"): each action ONE rebuild, the ground with it (every item stands on a shelf the composer cuts -
//    it was left undrawn: the site was rebuilt with the ground as it was) in a box of what changed - an item moved, its
//    before and after places; never the whole site for one shed; the site's name no ground; never the objects' path
{
  const box = d => (d && d.bbox ? Math.max(d.bbox.x1 - d.bbox.x0, d.bbox.z1 - d.bbox.z0) : Infinity);
  const n0 = () => [R.rebuilds || 0, R.fastCalls || 0];
  let [b0, f0] = n0();
  const sid = ed.cmd('add', { layer: 'sites', entry: { name: 'test harbour', at: { x: 400, z: 400, yaw: 0 }, items: [{ id: 'shed', key: 'stub|shed', x: 0, z: 0 }, { id: 'pier', key: 'stub|pier', x: 160, z: 0 }, { id: 'pens', key: 'stub|pens', x: 320, z: 0 }] } });
  const whole = box(R.lastDirty);
  check(sid && R.rebuilds === b0 + 1 && R.fastCalls === f0 && R.lastDirty && R.lastDirty.ground !== false && whole > 380, '17 a site placed: one rebuild, the ground with it (its shelves), its whole box', JSON.stringify(R.lastDirty && R.lastDirty.bbox));
  ed.cmd('tool', { name: 'select' }); ed.select(sid);
  [b0, f0] = n0();
  const pier = () => find(sid).entry.items.find(it => it.id === 'pier');
  const pw = PG.siteFrame(find(sid).entry).toLocal(pier().x, pier().z);
  ed.cmd('drag', { key: 'i:pier', x: pw[0] + 12, z: pw[1] + 5 });
  check(R.rebuilds === b0 + 1 && R.fastCalls === f0 && R.lastDirty.ground !== false && box(R.lastDirty) < 140, '17 an item moved: one rebuild, the ground under its before and after places only (' + box(R.lastDirty).toFixed(0) + ' m across, the site ' + whole.toFixed(0) + ')');
  [b0, f0] = n0();
  ed.cmd('set', { id: sid, patch: { items: find(sid).entry.items.map(it => (it.id === 'shed' ? Object.assign({}, it, { P: { L: 9 } }) : it)) } });
  check(R.rebuilds === b0 + 1 && R.lastDirty.ground !== false && box(R.lastDirty) < 100, '17 an item edited: one rebuild, its own box (' + box(R.lastDirty).toFixed(0) + ' m)');
  [b0, f0] = n0();
  ed.cmd('set', { id: sid, patch: { at: Object.assign({}, find(sid).entry.at, { yaw: 0.26 }) } });
  check(R.rebuilds === b0 + 1 && R.lastDirty.ground !== false && box(R.lastDirty) > 300, '17 the site turned: one rebuild, all of it (every item moves)');
  [b0, f0] = n0();
  ed.cmd('set', { id: sid, patch: { name: 'the harbour' } });
  check(R.rebuilds === b0 + 1 && R.lastDirty.ground === false, '17 its name: no ground');
  [b0, f0] = n0();
  ed.cmd('delete', { id: sid });
  check(!find(sid) && R.rebuilds === b0 + 1 && R.lastDirty.ground !== false, '17 the site deleted: one rebuild, its ground with it');
  [b0, f0] = n0();
  ed.undo();
  check(find(sid) && R.rebuilds === b0 + 1 && R.lastDirty.ground !== false && R.fastCalls === f0, '17 undone: back, one rebuild');
  const UIs = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'premises_ui.js'), 'utf8');
  check(/'turn ' \+ selected, 'yaw'\);\s+\/\* \(G3005/.test(UIs), '17 R turns a site in one rebuild after the presses stop (coalesced, as a model\'s)');
}

// 18 THE PICK CYCLE (G3006; the user: "issue with overlapping assets, since I can select only one ... cycle through possible
//    selectable assets by clicking a few times on them, and select the polygons last"): a model on a road inside an area -
//    three clicks at one spot pick the three, the polygon last; a fourth comes round again; a click elsewhere starts over;
//    a click again on the selected road never adds it a corner (north of the island's extent: nothing else there)
{
  ed.cmd('tool', { name: 'select' }); ed.select(null);
  const rid = ed.cmd('add', { layer: 'roads', entry: { pts: [[1840, 4000], [2160, 4000]], w: 6, cls: 'gravel', graded: true, falloff: 6 } });
  const aid = ed.cmd('add', { layer: 'areas', entry: { poly: [[1960, 3960], [2040, 3960], [2040, 4040], [1960, 4040]], props: {} } });
  const pid = ed.cmd('place', { x: 2000, z: 4000.6, key: 'stub|lamp', yaw: 0 });
  const nPts = find(rid).entry.pts.length, picks = [];
  for (let k = 0; k < 4; k++) picks.push(ed.cmd('click', { x: 2000, z: 4000 }));
  check(picks[0] === pid && picks[1] === rid && picks[2] === aid, '18 three clicks at one spot: the model, the road, the area - the polygon last', picks.join(' > '));
  check(picks[3] === pid, '18 a fourth click comes round to the first again');
  check(find(rid).entry.pts.length === nPts, '18 a click again on the selected road adds it no corner');
  check(ed.cmd('click', { x: 1980, z: 4030 }) === aid, '18 a click elsewhere starts over (only the area there)');
}

// 19 THE PLOTS' FENCES (G3007; the user: "we need an option to turn off the fencing around the plots too"): a zone's
//    rules.fences false flags every plot it sows noFence, rules.noFence [ids] those alone; none set - every plot record as
//    before, bit for bit (the shipped island's 470 plots); the village generator (GATE VILLAGE) finishes a noFence plot with
//    no fence; the renderer builds a plot again when its fence switches (its seed the same); the inspector's switch and pick
{
  const flat = { id: 'flat', terrainH: () => 0, waterH: () => -100 };
  const J = PG.unwrap(fs.readFileSync(path.join(TOOLS, 'fixtures', 'island_jolene.json'), 'utf8')).rec;
  const key = O => JSON.stringify(O.records.plots);
  const O0 = PG.compose(J, flat, { raster: false }), z = J.layers.zones.find(q => O0.records.plots.some(p => p.zone === q.id && p.kind !== 'park'));
  check(z && !O0.records.plots.some(p => 'noFence' in p), '19 no zone saying so: no plot carries noFence (' + O0.records.plots.length + ' plots)');
  const mine = O0.records.plots.filter(p => p.zone === z.id), one = mine[0];
  const J1 = JSON.parse(JSON.stringify(J)); J1.layers.zones.find(q => q.id === z.id).rules = Object.assign({}, z.rules, { noFence: [one.id] });
  const O1 = PG.compose(J1, flat, { raster: false });
  check(O1.records.plots.filter(p => p.noFence).map(p => p.id).join() === one.id, '19 a plot switched off: it alone carries noFence (' + one.id + ')');
  check(JSON.stringify(O1.records.plots.map(p => { const c = Object.assign({}, p); delete c.noFence; return c; })) === key(O0), '19 ...and every plot otherwise the same, its boundary and seed too');
  const J2 = JSON.parse(JSON.stringify(J)); J2.layers.zones.find(q => q.id === z.id).rules = Object.assign({}, z.rules, { fences: false });
  const O2 = PG.compose(J2, flat, { raster: false });
  check(O2.records.plots.filter(p => p.zone === z.id).every(p => p.noFence) && O2.records.plots.filter(p => p.zone !== z.id).every(p => !p.noFence), '19 the zone\'s fences off: its ' + mine.length + ' plots, and no other');
  const VGs = fs.readFileSync(path.join(TOOLS, '_village_gen.js'), 'utf8'), RPs = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'render_premises.js'), 'utf8');
  check(/plot\.noFence \? new Set\(\) : vil\.fenced/.test(VGs) && /if \(plot\.noFence\) plot\.fences = \[\];/.test(VGs), '19 the village generator keeps no fence for a noFence plot, and claims none of its sides');
  check(/!!p\.noFence !== !!\(h\.plot && h\.plot\.noFence\)/.test(RPs), '19 the renderer builds a plot again when its fence switches (its seed the same)');
  check(/'plot fences'/.test(UI_SRC) && /pick plots: a click switches one plot\\'s fence/.test(UI_SRC) && /name === 'plotFence'/.test(UI_SRC), '19 the zone\'s inspector: the fences switch and the plot pick');
}

// 20 EDITOR-PERF (G3080-G3089; the user, 12 Oct: "If I'm stuck later this week with no credits, I'd rather have a good
//    editor, not as laggy as the current one"). On the user's own scenery (rev 26: 46 roads, 77 km - the island road r1
//    25 km -, 56 areas, 37 sites, 144 objects; tools/fixtures/scenery_user_jolene_rev26.json, their backup byte for byte):
//    20a THE ISLAND ROAD'S QUERIES ARE EXACT (G3081): roadDist with its coarse rings is the walk to the bit, near and
//        far (a point 384 m+ from r1 walked its ~2 500 segments: r1's box is the island); roadDistNear is roadDist within
//        its reach and Infinity past it; roadCrossesPoly is roadInPoly's "any sample inside"; roadInPoly, skipping the
//        samples of segments whose box misses the polygon's, gives the walk's intervals - with Metlakatla put back
//    20b THE TIMES (headless, node, the stub renderer composing on the synthetic ground - the core and the editor's half
//        of each action; the page's half is tools/perf/editor_perf.js's): the composition, alone and with the town; then
//        each action class through the editor's own commands, each under its bound (EP_BUDGET)
//        (the town's composition time REPORTS ONLY since 20 Dec 2026, the user: printed with its old 2500 ms, never failing)
//    20c THE PAGE'S HOOKS (source): the open stands the world as it is (R.editStart) when the record is the renderer's;
//        a select draws the selection's lines only; the outlines kept by entry and ground box; the rebuild timed by
//        step; the editor's actions in the flight log ('edit'), and tools/analyze_log.js's EDITOR section
{
  const EP_BUDGET = { compose: 600, composeTown: 2500, load: 900, select: 60, roadDrag: 700, areaDrag: 700, siteDrag: 700, objectDrag: 30, stripDrag: 700, taxiDrag: 700, traffic: 700, rotate: 30, undo: 700, redo: 700, deleteUndo: 60 };
  const txt = fs.readFileSync(path.join(TOOLS, 'fixtures', 'scenery_user_jolene_rev26.json'), 'utf8');
  check(require('crypto').createHash('sha256').update(txt).digest('hex').slice(0, 16) === 'e75298b709ac09db', '20 the fixture is the user\'s rev 26 backup byte for byte');
  const Tm = f => { const t = process.hrtime.bigint(); const r = f(); return [Number(process.hrtime.bigint() - t) / 1e6, r]; };
  const U = PG.unwrap(txt).rec, J = PG.unwrap(fs.readFileSync(path.join(TOOLS, 'fixtures', 'island_jolene.json'), 'utf8')).rec;
  const withTown = PG.restorePlaces(U, PG.dropPlaces(J, ['mk_']).cut);
  // 20a: a deterministic scatter over the island, every long road, near (on its points, a few metres off) and far
  const walk = (r, x, z) => { let d = Infinity; for (let i = 1; i < r.pts.length; i++) { const e = PG.distPtSeg(x, z, r.pts[i - 1], r.pts[i]); if (e < d) d = e; } return d; };
  const lines = withTown.layers.roads.filter(r => r.pts && r.pts.length >= 2).map(r => ({ id: r.id, pts: r.curve === 'spline' || r.smooth ? PG.roadLine(r) : r.pts, w: +r.w || 3.6 })).filter(r => r.pts.length >= 48);
  let nQ = 0, badDist = 0, badNear = 0;
  for (const r of lines) {
    const P = [];
    for (let i = 0; i < 160; i++) P.push([-14000 + 28000 * ((i * 0.6180339887) % 1), -14000 + 28000 * ((i * 0.7548776662) % 1)]);
    for (let i = 0; i < r.pts.length; i += 7) { const q = r.pts[i]; P.push([q[0] + 3.3, q[1] - 1.7], [q[0] - 40, q[1] + 25], [q[0] + 420, q[1] - 150]); }
    for (const [x, z] of P) {
      nQ++; const D = walk(r, x, z);
      if (!Object.is(PG.roadDist(r, x, z), D)) badDist++;
      for (const lim of [2.3, 12, 150]) { const v = PG.roadDistNear(r, x, z, lim); if (!(D <= lim ? Object.is(v, D) : v === Infinity)) badNear++; }
    }
  }
  check(lines.length >= 3 && badDist === 0, '20a roadDist with the coarse rings is the walk to the bit (' + nQ + ' queries over ' + lines.length + ' long roads, ' + badDist + ' differ)');
  check(badNear === 0, '20a roadDistNear: roadDist within its reach, Infinity past it (' + (nQ * 3) + ' queries, ' + badNear + ' wrong)');
  // the walk roadInPoly was (G3081 keeps its samples and its answers): every 2 m, and the end
  const inPolySlow = (road, poly) => { const out = []; let t0 = null; for (let t = 0; ; t += 2) { const tt = Math.min(t, road.length), p = road.at(tt).p, inside = PG.inPoly(poly, p[0], p[1]);
    if (inside && t0 === null) t0 = tt; if (!inside && t0 !== null) { out.push([t0, tt]); t0 = null; } if (tt >= road.length) break; } if (t0 !== null) out.push([t0, road.length]); return out; };
  let nP = 0, badIn = 0, badAny = 0, hits = 0;
  for (const r of lines) {
    const pr = PG.polyRoad(r.pts, r.w), polys = withTown.layers.zones.map(z => z.poly).filter(Boolean).concat((withTown.layers.areas || []).map(a => a.poly).filter(Boolean));
    for (let i = 0; i < r.pts.length; i += 11) { const q = r.pts[i], s = 4 + (i % 5) * 6; polys.push([[q[0] - s, q[1] - s], [q[0] + s, q[1] - s * 0.5], [q[0] + s, q[1] + s], [q[0] - s * 0.3, q[1] + s]]); polys.push([[q[0] + 30, q[1] + 30], [q[0] + 42, q[1] + 30], [q[0] + 36, q[1] + 44]]); }
    for (const poly of polys) {
      nP++; const a = inPolySlow(pr, poly), b = PG.roadInPoly(pr, poly);
      if (JSON.stringify(a) !== JSON.stringify(b)) badIn++;
      if (PG.roadCrossesPoly(pr, poly) !== a.length > 0) badAny++;
      if (a.length) hits++;
    }
  }
  check(badIn === 0 && hits > 20, '20a roadInPoly skipping the segments that miss the polygon: the walk\'s intervals (' + nP + ' polygons, ' + hits + ' crossed, ' + badIn + ' differ)');
  check(badAny === 0, '20a roadCrossesPoly: roadInPoly\'s answer on every one (' + badAny + ' wrong)');
  // 20b: the times
  const flat20 = { id: 'flat', terrainH: () => 0, waterH: () => -100 };   // (the town sows on level ground - the synthetic one floods it)
  const [tC] = Tm(() => PG.compose(U, synth, { raster: false })), [tCT, OT] = Tm(() => PG.compose(withTown, flat20, { raster: false }));
  check(tC < EP_BUDGET.compose, '20b the user\'s scenery composes under ' + EP_BUDGET.compose + ' ms (' + tC.toFixed(0) + ')');
  // 20b's town time REPORTS ONLY (the user, 20 Dec 2026, about 23:10, via A0: "SCENERYED's timing row reports its time without failing, like HITBOX
  // and DMGLOOK"): it read 2504-3342 ms against 2500 with the machine. Its figure is printed with the old limit beside it; that the town is put back
  // and composed still counts. The other 20b rows, the composition alone (600 ms) and every action class under its bound, are unchanged
  check(OT.records.plots.length > 300 && isFinite(tCT), '20b ...and with Metlakatla put back it composes (' + OT.records.plots.length + ' plots)');
  console.log('  reports only (the user, 20 Dec 2026): 20b with Metlakatla put back ' + tCT.toFixed(0) + ' ms, the old limit ' + EP_BUDGET.composeTown + ' ms' + (tCT < EP_BUDGET.composeTown ? '' : ' [over, printed only]') + ' (3.95 s before G3081 on the flight world)');
  const R20 = makeR(), ed20 = UI.mount(new El('div'), { THREE: null, world: synth, R: R20, rows, els: { chk: null, plaque: null, strip: new El('div') }, viewEl: new El('div'), storage: null, fresh: true, camera: () => null, redraw: noop });
  const r20 = () => ed20.record(), T20 = {};
  const time = (k, f) => { const [ms, v] = Tm(f); T20[k] = ms; return v; };
  time('load', () => ed20.load(txt));
  const len = r => { let s = 0; for (let i = 1; i < r.pts.length; i++) s += Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]); return s; };
  const road = r20().layers.roads.slice().sort((a, b) => len(b) - len(a))[0], area = r20().layers.areas.filter(a => a.poly).sort((a, b) => Math.abs(PG.polyArea(b.poly)) - Math.abs(PG.polyArea(a.poly)))[0];
  const site = r20().layers.sites.find(s => s.at && (s.items || []).length), ob = r20().layers.objects.find(o => o.kind === 'prop' || o.kind === 'tree'), rw = r20().layers.runways.find(r => r.taxiOut && r.taxiOut.length > 1) || r20().layers.runways[0];
  T20.select = Math.max(...[road, area, site, ob].filter(Boolean).map(e => { ed20.select(null); return Tm(() => ed20.select(e.id))[0]; }));
  const dragTo = (e, key, dx) => { ed20.select(e.id); const h = R20.handles(e.id).find(q => q.key === key) || R20.handles(e.id)[0]; if (!h) return undefined; return Tm(() => ed20.cmd('drag', { key: h.key, x: h.p[0] + dx, z: h.p[2] }))[0]; };   // (the stub draws no strip handles: a strip's drags are the page's - editor_perf.js)
  T20.roadDrag = dragTo(road, 'v' + (road.pts.length >> 1), 2.5);
  if (area) T20.areaDrag = dragTo(area, 'v0', 2.5);
  if (site) T20.siteDrag = dragTo(site, 'at', 2.5);
  if (ob) { const n0 = R20.rebuilds || 0; T20.objectDrag = dragTo(ob, 'v0', 1.5); check((R20.rebuilds || 0) === n0, '20b a placed object\'s drag is its own edit (no composition)'); }
  // (a strip's drags are the page's: the stub draws no strip handles, and its inspector draws a profile on a canvas - editor_perf.js)
  ed20.select(road.id); T20.traffic = Tm(() => ed20.cmd('set', { id: road.id, patch: { traffic: (+road.traffic || 0) + 1 } }))[0];
  // (G3089) a road's WEAR (its `pav`: paint age, cracks, wet, moss) moves no ground - no patch, no ground re-sample (r1's were 11.7 s)
  ed20.cmd('set', { id: road.id, patch: { pav: Object.assign({}, road.pav, { crackK: 0.35 }) } });
  check(R20.lastDirty && R20.lastDirty.ground === false, '20b a road\'s wear (pav) is no ground edit (no patch, no ground re-sample)', JSON.stringify(R20.lastDirty));
  if (ob) { ed20.select(ob.id); T20.rotate = Tm(() => ed20.cmd('set', { id: ob.id, patch: { yaw: (+ob.yaw || 0) + 0.3 } }))[0]; T20.deleteUndo = Tm(() => { ed20.cmd('delete', { id: ob.id }); ed20.undo(); })[0]; }
  T20.undo = Tm(() => ed20.undo())[0]; T20.redo = Tm(() => ed20.redo())[0];
  const over = Object.keys(T20).filter(k => !(T20[k] < EP_BUDGET[k]));
  check(over.length === 0, '20b every action class under its bound (headless: the record and its composition)', over.map(k => k + ' ' + T20[k].toFixed(0) + ' > ' + EP_BUDGET[k]).join(', '));
  // the open: R.editStart answers -> no rebuild; it declines -> the rebuild as before
  { const Ra = makeR(); Ra.editStart = () => { Ra.es = (Ra.es || 0) + 1; return true; }; UI.mount(new El('div'), { THREE: null, world: synth, R: Ra, rows, els: { chk: null, plaque: null, strip: new El('div') }, viewEl: new El('div'), storage: null, fresh: true, record: txt, camera: () => null, redraw: noop });
    const Rb = makeR(); Rb.editStart = () => false; UI.mount(new El('div'), { THREE: null, world: synth, R: Rb, rows, els: { chk: null, plaque: null, strip: new El('div') }, viewEl: new El('div'), storage: null, fresh: true, record: txt, camera: () => null, redraw: noop });
    check(Ra.es === 1 && !Ra.rebuilds && Rb.rebuilds === 1, '20b the open: the world as it stands when the renderer says so (no rebuild), else one rebuild', [Ra.es, Ra.rebuilds, Rb.rebuilds].join());
    // ...and the edit after a fast open composes the editor\'s record (one rebuild, the road's point where it was put)
    const edA = UI.mount(new El('div'), { THREE: null, world: synth, R: Ra, rows, els: { chk: null, plaque: null, strip: new El('div') }, viewEl: new El('div'), storage: null, fresh: true, record: txt, camera: () => null, redraw: noop });
    const rA = edA.record().layers.roads.find(r => r.id === road.id), q0 = rA.pts[1].slice(); edA.select(road.id);
    edA.cmd('drag', { key: 'v1', x: q0[0] + 2, z: q0[1] });
    const rB = Ra.overlay.rec.layers.roads.find(r => r.id === road.id);
    check(Ra.rebuilds === 1 && rB && rB.pts[1][0] === +(q0[0] + 2).toFixed(2), '20b ...and the first edit after it composes the editor\'s record (one rebuild, the moved point in it)', [Ra.rebuilds, rB && rB.pts[1][0], q0[0] + 2].join()); }
  // the door's test as render_premises makes it (editStart: JSON of the normalised record the editor mounts === the
  // renderer's): the record the game hands (its world's, through the envelope) - the same; the town put back on one side
  // only, or a stage cut - not the same: the rebuild as before (SCENERY-ED-2: "any such difference makes it decline")
  { const door = (rendRec, editorTxt) => { let r = PG.unwrap(editorTxt).rec; try { if (PG.AREA_LAYERS.some(k => (r.layers[k] || []).some(e => PG.areaFoldable(k, e)))) PG.foldAreas(r); } catch (e) {} return JSON.stringify(PG.normalise(r)) === JSON.stringify(PG.normalise(rendRec)); };
    const W0 = PG.unwrap(txt).rec;
    check(door(W0, PG.envelope(W0.name || null, W0)), '20b the door: the world\'s own record through the envelope - the same (the fast open)');
    check(!door(PG.restorePlaces(W0, PG.dropPlaces(J, ['mk_']).cut), PG.envelope(W0.name || null, W0)), '20b ...Metlakatla on the renderer\'s side only - declined (the rebuild)');
    const W1 = JSON.parse(JSON.stringify(W0)); W1.layers.objects = W1.layers.objects.slice(1);
    check(!door(W1, PG.envelope(W0.name || null, W0)), '20b ...one object more on the editor\'s side - declined'); }
  // 20c: the page's hooks
  const RP = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'render_premises.js'), 'utf8'), AL = fs.readFileSync(path.join(TOOLS, 'analyze_log.js'), 'utf8');
  check(/function editStart\(r\)/.test(RP) && /JSON\.stringify\(PG\.normalise\(r\)\) === JSON\.stringify\(rec\)/.test(RP) && /window\.FLYDIY_EDITFAST === false/.test(RP) && /R\.editStart && R\.editStart\(rec\)/.test(UI_SRC), '20c the open stands the world as it is when the record is the renderer\'s (?editfast=0 the rebuild)');
  check(/selLines\(\);.*\}\s*else buildOutlines\(\);/.test(RP) && /buildOutlines\(dirty\); buildHandles\(\); markDirty\(dirty\);/.test(RP) && /L\.sig === sig && !\(wb && boxesMeet/.test(RP), '20c a select draws the selection\'s lines; an edit\'s outlines kept by entry and ground box');
  // 20d (G3101) the aprons and the merges kept (source: the renderer never runs in node - the browser slot is the proof)
  check(/PC\.map\.clear\(\); PC\.merged = \{ road: null, pave: null \}; \}/.test(RP) && /const touched = RC\.box && !\(b\.x1 \+ pad < RC\.box\.x0/.test(RP) && /PAV\.look \? PAV\.look\(THREE\) : null/.test(RP),
    '20d an apron kept by its key (its entry, the pavement, the theme, the LIVE look, the strips) and the edit\'s ground box; flushed with the roads\' cache');
  check(/PC\.keepMerged\.add\('road'\)/.test(RP) && /PC\.keepMerged\.add\('pave'\)/.test(RP) && /for \(const m of PC\.merged\[k\]\.meshes\) keptObj\.add\(m\);/.test(RP) && /!K\.mesh\.parent && !PC\.keepMerged\.has\('road'\)/.test(RP),
    '20d a bucket\'s merge kept only when every source is kept and the set is the same - never torn down, its sources left out');
  check(/r\.value\.steps = T/.test(RP) && /F\.event\('edit'/.test(UI_SRC) && /EDITOR \(G3082/.test(AL), '20c the rebuild timed by step, the editor\'s actions in the flight log, analyze_log\'s EDITOR section');
  console.log('     20 EDITOR-PERF on the user\'s rev 26: ' + nQ + ' roadDist + ' + (nQ * 3) + ' roadDistNear queries and ' + nP + ' polygons exact; compose ' + tC.toFixed(0) + ' ms, with the town ' + tCT.toFixed(0) + ' ms; ' +
    Object.keys(T20).map(k => k + ' ' + T20[k].toFixed(0)).join(', ') + ' ms (headless)');
}

// 21 ONE STRIP A DRAW (G3016; the user, 12 Oct: two strips added on top of each other - rev 24's w1 + w4, the altiport): the
//    runway tool hands back to SELECT once a strip is placed, so two more clicks add nothing; no two shipped strips stand
//    within 50 m of each other (Jolene's crossing 02/20 x 13/31 is 939 m centre to centre)
{
  ed.select(null); ed.cmd('tool', { name: 'runway' });
  const n0 = ed.record().layers.runways.length;
  ed.cmd('point', { x: 6000, z: 6500 }); ed.cmd('point', { x: 6300, z: 6500 });
  const n1 = ed.record().layers.runways.length;
  try { ed.cmd('point', { x: 6000, z: 6700 }); ed.cmd('point', { x: 6300, z: 6700 }); } catch (e) {}
  const n2 = ed.record().layers.runways.length;
  check(n1 === n0 + 1 && n2 === n1, '21 a strip drawn hands the tool back: two more clicks add no second strip (' + n0 + ' -> ' + n1 + ' -> ' + n2 + ')');
  const FXr = PG.unwrap(fs.readFileSync(path.join(TOOLS, 'fixtures', 'island_jolene.json'), 'utf8')).rec.layers.runways;
  // (AFB39, 10 Dec: ONE pair is side by side on purpose - Pacific Airfield's asphalt w20 and its gravel w21, the user's Jolene AFB (39) save:
  //  parallel, 45 m centre to centre, their edges 1 m apart. Named by its two ids; every other pair keeps the 50 m, w20 and w21 too)
  const PAIR = 'w20/w21', nearOf = L => { const o = []; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (Math.hypot(L[i].c[0] - L[j].c[0], L[i].c[1] - L[j].c[1]) < 50) o.push([L[i].id, L[j].id].sort().join('/')); return o.filter(p => p !== PAIR); };
  const near = nearOf(FXr), w20 = FXr.find(r => r.id === 'w20');
  check(!near.length, '21 no two shipped strips stand within 50 m of each other (' + PAIR + ' declared: side by side on purpose)', near.join(' '));
  const third = w20 ? nearOf(FXr.concat([Object.assign({}, w20, { id: 'third', c: [w20.c[0] + 10, w20.c[1]] })])) : [];
  check(third.includes('third/w20'), '21 (the control: a third strip placed on Pacific Airfield is refused)', third.join(' ') || 'nothing refused');
  ed.cmd('tool', { name: 'select' });
}

// 22 THE ZONES' MEMO (G2960 RUNWAY-ED-PERF): with it, cold and warm, and without it, every composition is the same plots and
//    trees, byte for byte - the shipped Jolene, the user's rev 23 and rev 26, two v1 fixtures - and after scripted edits (a
//    strip moved, a zone's corner moved, a road through a zone moved, a site moved); a warm composition keeps every zone; a
//    change of seed starts the memo over (a new generation); a new world is a new memo
{
  const mkW = () => ({ id: 'zm', terrainH: synth.terrainH, waterH: synth.waterH });
  const out = O => JSON.stringify([O.records.plots, O.records.parks || null, O.records.trees]);
  const load = fn => PG.unwrap(fs.readFileSync(path.join(TOOLS, 'fixtures', fn), 'utf8')).rec;
  const recs = [['island_jolene.json', load('island_jolene.json')], ['scenery_user_jolene_rev23.json', load('scenery_user_jolene_rev23.json')], ['scenery_user_jolene_rev26.json', load('scenery_user_jolene_rev26.json')], ['premises_v1_village.json', load('premises_v1_village.json')], ['premises_v1_official.json', load('premises_v1_official.json')]];
  const t0 = Date.now(); let zonesAll = 0, keptAll = 0;
  for (const [name, r] of recs) {
    const W = mkW(), A = PG.compose(r, W, { raster: false }), B = PG.compose(r, W, { raster: false }), C = PG.compose(r, mkW(), { raster: false, zoneMemo: false });
    const nz = r.layers.zones.filter(z => z.poly && z.poly.length >= 3).length; zonesAll += nz; keptAll += B.zoneMemo ? B.zoneMemo.hits : 0;
    check(!!A.zoneMemo && C.zoneMemo === null && out(A) === out(C) && out(B) === out(C), '22 ' + name + ': the memo cold, warm and off compose the same plots and trees', JSON.stringify([A.zoneMemo, B.zoneMemo]));
    check(!nz || (B.zoneMemo.hits >= 1 && B.zoneMemo.misses === 0), '22 ' + name + ': a warm composition keeps every zone (' + (B.zoneMemo ? B.zoneMemo.hits + ' kept, ' + B.zoneMemo.misses + ' sown' : '-') + ')');
  }
  // the scripted edits, on the user's rev 26 (its zones, its strips): each composed warm against the memo, and without it
  const r26 = recs[2][1], W26 = mkW(); PG.compose(r26, W26, { raster: false });
  const edits = [
    ['a strip moved 40 m', r => { const w = r.layers.runways.find(q => q.id === 'w5'); w.c = [w.c[0] + 40, w.c[1]]; }],
    ['a zone corner moved 6 m', r => { const z = r.layers.zones.find(q => q.poly && q.poly.length >= 3 && /^v|^z/.test(q.id)) || r.layers.zones.find(q => q.poly && q.poly.length >= 3); z.poly = z.poly.map((q, i) => i ? q : [q[0] + 6, q[1]]); }],
    ['a road through a zone moved 4 m', r => { const z = r.layers.zones.find(q => q.poly && q.poly.length >= 3), rd = r.layers.roads.find(q => q.pts && q.pts.some(p => PG.inPoly(z.poly, p[0], p[1]))); if (rd) rd.pts = rd.pts.map(p => [p[0] + 4, p[1]]); }],
    ['a site moved 10 m', r => { const s = r.layers.sites.find(q => q.at); if (s) s.at = Object.assign({}, s.at, { x: s.at.x + 10 }); }],
  ];
  let cur = JSON.parse(JSON.stringify(r26));
  for (const [what, ed2] of edits) {
    ed2(cur); const M = PG.compose(cur, W26, { raster: false }), N = PG.compose(cur, mkW(), { raster: false, zoneMemo: false });
    check(out(M) === out(N), '22 rev 26 after ' + what + ': the memo composes the same plots and trees as none', JSON.stringify(M.zoneMemo));
  }
  { const r = JSON.parse(JSON.stringify(cur)); const g0 = PG.compose(r, W26, { raster: false }).zoneMemo.gen; r.seed = (r.seed || 0) + 1;
    const S = PG.compose(r, W26, { raster: false }).zoneMemo;
    check(S.gen === g0 + 1 && S.hits === 0, '22 a new seed starts the memo over (a new generation, nothing kept)', JSON.stringify(S));
    const F = PG.compose(r, mkW(), { raster: false }).zoneMemo;
    check(F.gen === 1 && F.hits === 0, '22 a new world is a new memo', JSON.stringify(F)); }
  console.log('     22 the zones\' memo: ' + keptAll + ' of ' + zonesAll + ' zones kept warm over ' + recs.length + ' records, ' + edits.length + ' edits identical (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)');
}

// 22b THE STRIPS' PATTERN VIS KEPT (G2961; the renderer never runs in node - source scans, the browser slot is the proof):
//     a kept strip's group skips the take-down and draws nothing new, a drawn one is filed with its key and its reach, the
//     rebuild hands the cache its own ground box, the editor closed empties it
{
  const RP = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'render_premises.js'), 'utf8');
  check(/if \(keepPV\.has\(c\)\) continue;/.test(RP) && /if \(c && keepPV\.has\(c\.grp\)\) return; \}/.test(RP) && /PVC\.map\.set\(r\.id, \{ key: pvKey\(r, A\), grp, bb:/.test(RP)
    && /PVC\.box = \(dirty && dirty\.bbox && groundDirty\)/.test(RP) && /PVC\.map\.clear\(\); PVC\.flush = true;/.test(RP) && /window\.FLYDIY_PVCACHE !== false/.test(RP),
    '22b the strips\' pattern vis: kept by key and ground box, filed when drawn, emptied when the editor closes, ?pvcache=0 / FLYDIY_PVCACHE');
}
// 23 A STRIP'S OWN THINGS TAKE A CLICK (G2891 SCENERY-ED-1 c1; the user, 12 Oct, at HOME: "there is a lot I can't displace"):
//    a press on the club hangar's footprint selects its strip and drags the hangar; on the stand (within 5 m) the stand; a
//    press on nothing of a strip grabs nothing; a parked aeroplane standing on the stand is picked as the object it is
{
  ed.cmd('tool', { name: 'select' }); ed.select(null);
  const rw = ed.cmd('add', { layer: 'runways', entry: Object.assign(JSON.parse(JSON.stringify(PG.RUNWAY_DEF)), { name: 'grab strip', c: [3000, 3000], hdg: 0, len: 500, wid: 20,
    stand: { x: 3000, z: 3060, hdg: null }, taxiOut: [[3000, 3000]], hangar: { x: 3040, z: 3062, hdg: 0 } }) });
  ed.select(null);
  check(ed.cmd('grab', { x: 3051, z: 3068 }) === true && ed.selected === rw, '23 a press on the club hangar\'s footprint selects its strip and grabs it');
  ed.cmd('dragMove', { x: 3090, z: 3100 }); ed.cmd('dragEnd', {});
  const hg = find(rw).entry.hangar;
  check(hg.x === 3090 && hg.z === 3100, '23 ...and the hangar follows the hand', JSON.stringify(hg));
  ed.select(null);
  check(ed.cmd('grab', { x: 3002, z: 3061 }) === true && ed.selected === rw, '23 a press on the stand grabs the stand');
  ed.cmd('dragMove', { x: 3010, z: 3075 }); ed.cmd('dragEnd', {});
  check(find(rw).entry.stand.x === 3010 && find(rw).entry.stand.z === 3075, '23 ...and the stand follows', JSON.stringify(find(rw).entry.stand));
  ed.select(null);
  check(ed.cmd('grab', { x: 3200, z: 3200 }) === false && ed.selected === null, '23 a press on nothing of a strip grabs nothing');
  const ac = ed.cmd('add', { layer: 'objects', entry: { kind: 'aircraft', key: 'arch:cub', x: 3010, z: 3075, yaw: 0 } });
  ed.select(null);
  check(ed.cmd('grab', { x: 3010.5, z: 3075.5 }) === false, '23 a parked aeroplane on the stand is not grabbed through');
  check(roundTrip(), '23 the record round-trips');
  ed.cmd('delete', { id: ac }); ed.cmd('delete', { id: rw });
}
// 24 A PARKED AEROPLANE BY ITS SIZE (G2891 c3): picked within 6 m x its scale (its drawn bounding radius x 0.85 when the
//    page has the group) - a wing's click picked nothing at the old 2.5 m; a prop keeps 2.5 m x its scale; the renderer's
//    hit() and hitAll() read the one rule
{
  check(PG.objectPickR({ kind: 'aircraft' }) === 6 && PG.objectPickR({ kind: 'aircraft' }, 10) === 8.5 && PG.objectPickR({ kind: 'prop' }) === 2.5 && PG.objectPickR({ kind: 'prop', s: 2 }) === 5,
    '24 objectPickR: an aeroplane 6 m (its built radius x 0.85 when known), a prop 2.5 m x its scale');
  const ac = ed.cmd('add', { layer: 'objects', entry: { kind: 'aircraft', key: 'arch:c172', x: 3500, z: 3500, yaw: 0 } });
  const top = R.hitAll(...(() => { const w = R.overlay.frame.toWorld(3504.5, 3500); return [w[0], w[1]]; })())[0];
  check(top && top.id === ac, '24 a click 4.5 m out on a parked aeroplane\'s wing picks it');
  const RPs = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'render_premises.js'), 'utf8');
  check((RPs.match(/d < pickR\(ob\)/g) || []).length === 2 && /PG\.objectPickR\(ob, g \? g\.userData\.pickR : undefined\)/.test(RPs) && /objectEdit, hitAll, grabAt,/.test(RPs), '24 the renderer\'s hit() and hitAll() pick by pickR; grabAt is published');
  ed.cmd('delete', { id: ac });
}
// 25 EVERY SITE CATEGORY HAS ITS PILL (G2891; the user, 12 Oct: "there are many categories of sites that the filters do
//    not cover"): the SITES palette's category pills are the theme's AND every category the catalogue's entries carry -
//    the airfield's 'airport xs / s / m' (19 entries of the real catalogue) were reachable only under 'all'
{
  const E = new Map([['house/cottage', { key: 'house/cottage', cat: 'residential' }], ['tower/field cab', { key: 'tower/field cab', cat: 'airport xs' }],
    ['hangar/club hangar', { key: 'hangar/club hangar', cat: 'airport s' }], ['totem/park', { key: 'totem/park', kind: 'park' }]]);
  const catStub = { entries: E, keys: () => Array.from(E.keys()), byCat: c => Array.from(E.values()).filter(e => (e.cat || (e.kind === 'park' ? 'landmark' : null)) === c), byTag: () => [] };
  let pills = null;
  const rows25 = Object.assign({}, rows, { pills: (h, t, opts) => { if (t === 'category') pills = opts.map(o => o[0]); } });
  const ed25 = UI.mount(new El('div'), { THREE: null, world: synth, R: makeR(), rows: rows25, els: { chk: null, plaque: null, strip: new El('div') }, viewEl: new El('div'), storage: null, fresh: true, camera: () => null, redraw: noop, catalogue: catStub });
  ed25.setSection('sites');
  check(pills && pills.indexOf('airport s') >= 0 && pills.indexOf('airport xs') >= 0 && pills.indexOf('residential') >= 0 && pills[0] === 'all', '25 the SITES palette has a pill for every category the catalogue carries', JSON.stringify(pills));
  check(pills && pills.indexOf('airport s') > pills.indexOf('sports'), '25 the theme\'s categories first, the catalogue\'s others after');
  ed25.close();
}

// 31 THE BASE ZONE EDITABLE (G3090 / G3091, objective 1; the user, 13 Oct: "I am reworking the base zone, and there is a lot I
//    can't displace ... the main hangar rotation, position, taxiways, spawn points and aircraft collection will need to be
//    redone"): a strip's BASE PLOTS take a disc each - a plot's moves it with its stand and its way out (the entry kept on the
//    centreline), its stand's moves the stand alone; the inspector types the stand, the hangar, every point of both ways out (an
//    entry typed lands on the centreline), turns the stand's parked heading and gives it back to the way out, adds a point after
//    any, a way out toward end 1, a plot beside the stand, a plot its own stand, and removes a plot; the record round-trips
{
  const nums = new Map(), btns = new Map(), sliders = new Map();
  const rows31 = Object.assign({}, rows, { number: (h, label, get, set) => { nums.set(label, set); }, button: (h, label, fn) => { btns.set(label, fn); }, slider: (h, label, lo, hi, st, get, set) => { sliders.set(label, { get, set }); } });
  const ed31 = UI.mount(new El('div'), { THREE: null, world: synth, R: makeR(), rows: rows31, els: { chk: null, plaque: null, strip: new El('div') }, viewEl: new El('div'), storage: null, fresh: true, camera: () => null, redraw: noop });
  const rid = ed31.cmd('add', { layer: 'runways', entry: Object.assign(JSON.parse(JSON.stringify(PG.RUNWAY_DEF)), { name: 'base strip', c: [5000, 5000], hdg: 0, len: 600, wid: 20,
    stand: { x: 5000, z: 5060, hdg: null }, taxiOut: [[5000, 5030], [5000, 5000]], hangar: { x: 5040, z: 5070, hdg: 0 },
    plots: [{ id: 'bs.2', x: 5100, z: 5080, hdg: 0, stand: { x: 5100, z: 5060, hdg: null }, taxiOut: [[5100, 5030], [5100, 5000]] }] }) });
  const S = () => PG.findById(ed31.record(), rid).entry, P2 = () => (S().plots || []).find(q => q.id === 'bs.2');
  const re = () => { ed31.select(null); ed31.select(rid); };   // (the inspector drawn again: the stub's setTimeout never fires)
  ed31.select(rid);
  ed31.cmd('drag', { key: 'pl:bs.2', x: 5110, z: 5085 });
  check(P2().x === 5110 && P2().z === 5085 && P2().stand.x === 5110 && P2().stand.z === 5065 && JSON.stringify(P2().taxiOut) === '[[5110,5035],[5100,5000]]', '31 a base plot\'s disc moves the plot, its stand and its way out (the entry stays on the centreline)', JSON.stringify(P2()));
  ed31.select(rid);
  ed31.cmd('drag', { key: 'ps:bs.2', x: 5120, z: 5070 });
  check(P2().x === 5110 && P2().stand.x === 5120 && P2().stand.z === 5070, '31 its stand\'s disc moves the stand alone', JSON.stringify(P2()));
  ed31.select(null); ed31.select(rid);
  nums.get('stand x (m)')(5005); re(); nums.get('hangar z (m)')(5075); re(); nums.get('entry x (m)')(5050); re();
  check(S().stand.x === 5005 && S().hangar.z === 5075 && S().taxiOut[1][0] === 5050 && S().taxiOut[1][1] === 5000, '31 the stand, the hangar and an entry typed (the entry on the centreline)', JSON.stringify([S().stand, S().hangar, S().taxiOut]));
  re(); sliders.get('parked heading (°)').set(90); re();
  check(Math.abs(S().stand.hdg - Math.PI / 2) < 1e-3 && btns.has('parked heading: toward the way out'), '31 the stand\'s parked heading turned', String(S().stand.hdg));
  btns.get('parked heading: toward the way out')(); re();
  check(S().stand.hdg === null, '31 ...and given back to the way out');
  btns.get('add a point after point 1')(); re();
  check(S().taxiOut.length === 3, '31 a point added after point 1 of the way out', JSON.stringify(S().taxiOut));
  btns.get('add a way out toward end 1')(); re();
  const t1 = S().taxiOut1;
  check(Array.isArray(t1) && t1.length === 2 && t1[1][1] === 5000 && t1[1][0] > 5005, '31 a way out toward end 1 added, its entry on the centreline toward end 1', JSON.stringify(t1));
  btns.get('add a base plot beside the stand')(); re();
  check(S().plots.length === 2 && S().plots.some(q => q.id === rid + '.2' || q.id === rid + '.3'), '31 a base plot added beside the stand', JSON.stringify(S().plots.map(q => q.id)));
  const nid = S().plots.find(q => q.id !== 'bs.2').id;
  btns.get(nid + ': give it a stand of its own')(); re();
  check(!!S().plots.find(q => q.id === nid).stand, '31 a plot given a stand of its own');
  btns.get('remove plot bs.2')();
  check(S().plots.length === 1 && !S().plots.some(q => q.id === 'bs.2'), '31 a plot removed');
  const back = PG.unwrap(PG.envelope('b31', ed31.record())).rec, eb = PG.findById(back, rid).entry;
  check(JSON.stringify(eb.plots) === JSON.stringify(S().plots) && JSON.stringify(eb.taxiOut1) === JSON.stringify(S().taxiOut1), '31 the record round-trips');
  ed31.close();
}
// 30 A ROAD'S GUARDRAIL AND POWER LINE OBEY ITS ROW (G2893, SCENERY-ED-1's row 29, objective 1; the user: "no effect of
//    enabling/disabling power lines and guardrails on roads"): the renderer builds both from the COMPOSED road (rd.rail,
//    rd.poles, rd.polesSide), which never carried them - every road 'auto' since the port. The composed road carries what the
//    record says; a road that says nothing composes as before
{
  const r30 = PG.normalise({ layers: { roads: [{ id: 'ra', pts: [[0, 0], [120, 0]], w: 5, cls: 'gravel', rail: 'off', poles: 'off' }, { id: 'rb', pts: [[0, 60], [120, 60]], w: 5, cls: 'gravel', rail: 'on', polesSide: -1 },
    { id: 'rc', pts: [[0, 120], [120, 120]], w: 5, cls: 'gravel' }] } });
  const O30 = PG.compose(r30, synth), rd = id => O30.roads.find(q => q.id === id);
  check(rd('ra').rail === 'off' && rd('ra').poles === 'off' && rd('rb').rail === 'on' && rd('rb').poles === undefined && rd('rb').polesSide === -1, '30 the composed road carries its guardrail and power-line rows');
  check(!('rail' in rd('rc')) && !('poles' in rd('rc')) && !('polesSide' in rd('rc')), '30 a road that says nothing composes as before (no new key)');
  const RP30 = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'render_premises.js'), 'utf8');
  check(/if \(!RAIL \|\| rd\.rail === 'off'\) return null;/.test(RP30) && /if \(!PWR \|\| rd\.poles === 'off'\) return null;/.test(RP30) && /mode: rd\.rail \|\| 'auto'/.test(RP30) && /mode: rd\.poles \|\| 'auto'/.test(RP30), '30 the renderer builds both from those fields');
  // (G3576, the user's explicit permission 26 Oct: a taxiway stands no power line - and the island's taxiways are HOME's two arms)
  check(/if \(rd\.taxiway\) return null;/.test(RP30), '30 a taxiway stands no power line (render_premises buildLine, G3576)');
  { const JT = PG.compose(PG.unwrap(fs.readFileSync(path.join(TOOLS, 'fixtures', 'island_jolene.json'), 'utf8')).rec, synth, { raster: false });
    const tw = (JT.roads || JT.rec.layers.roads).filter(r => r.taxiway).map(r => r.id).sort().join(' ');
    check(tw === 'r_taxi_e r_taxi_ne', '30 ...the island\'s taxiways are HOME\'s two arms', tw); }
  // (and the edit reaches the renderer: a road's own key holds the composed road, so a guardrail row's change draws that road again)
  const K0 = PG.roadBuildKeys(O30), r30b = JSON.parse(JSON.stringify(r30)); r30b.layers.roads[2].rail = 'off';
  const K1 = PG.roadBuildKeys(PG.compose(r30b, synth));
  check(K0.get('rc') !== K1.get('rc') && K0.get('ra') === K1.get('ra'), '30 a guardrail row changed: that road drawn again, the others kept');
}

// 26 ANIMALS IN THE MODEL PLACER (G2893; the user: "I did not succeed placing animals"): the ASSETS tab's bank lists every
//    species as an 'animals' tile; a place drops a herd record (the OBJECTS tool's own defaults), a scatter ONE hotspot of
//    that many within that radius - and the OBJECTS tool still writes the same record
// 27 THE PARTS HIDDEN, THE ASSEMBLY WHOLE (G2893): a prop its pack flags `part`, the groups that are a kit's pieces and an
//    assembly's parts are not tiles; the assembly is ONE tile, and its drop ONE record, its head part's key and the rest in
//    `with` - composed with it (the objects' record carries `with`), so the renderer stands every part at that pose
// 28 THE ZONE DRAWS FROM EVERY CATEGORY (G2893): its 'draws from' pills are the theme's and every category the catalogue carries
{
  const PRs = { groups: [['landmark', 'landmark buildings'], ['knob', 'knobs'], ['vessel', 'drums & bins']], order: ['ant_base', 'ant_fork', 'ant_dish', 'drum', 'knob_a', 'stray', 'bear_l1', 'old_scan'],
    props: { ant_base: { key: 'ant_base', group: 'landmark', label: 'antenna base', asm: 'ant', nt: 10 }, ant_fork: { key: 'ant_fork', group: 'landmark', asm: 'ant', asmParent: 'base', nt: 20 },
             ant_dish: { key: 'ant_dish', group: 'landmark', asm: 'ant', asmParent: 'fork', nt: 30 }, drum: { key: 'drum', group: 'vessel', label: 'drum' }, knob_a: { key: 'knob_a', group: 'knob' },
             stray: { key: 'stray', group: 'vessel', part: true }, bear_l1: { key: 'bear_l1', group: 'animal', lodOf: 'bear', lodDist: 40 },
             old_scan: { key: 'old_scan', group: 'landmark', label: 'a withdrawn scan', withdrawn: 'looks bad' } }, texs: {} };
  win.PROP_REG = PRs;
  win.ANIMALS = { list: k => [{ key: 'bear', kind: 'land', label: 'bear', length: 2.2, nt: 9000, clips: [] }, { key: 'doe', kind: 'land', label: 'doe', length: 1.6, nt: 5000, clips: [] }].filter(a => !k || a.kind === k),
                  reg: k => ({ bear: { key: 'bear', kind: 'land', label: 'bear', length: 2.2, nt: 9000, clips: [] }, doe: { key: 'doe', kind: 'land', label: 'doe', length: 1.6, nt: 5000, clips: [] } })[k] || null };
  const CATZ = new Map([['house/cottage', { key: 'house/cottage', cat: 'residential' }], ['hangar/field shed', { key: 'hangar/field shed', cat: 'airport xs' }]]);
  const rowsZ = Object.assign({}, rows);
  const stripZ = new El('div');
  const edz = UI.mount(new El('div'), { THREE: null, world: synth, R: makeR(), rows: rowsZ, els: { chk: null, plaque: null, strip: stripZ }, viewEl: new El('div'), storage: null, fresh: true, camera: () => null, redraw: noop,
    catalogue: { entries: CATZ, keys: () => Array.from(CATZ.keys()), byCat: c => Array.from(CATZ.values()).filter(e => e.cat === c), byTag: () => [] } });
  const bank = edz.cmd('bank', {}), K = bank.map(t => t.k);
  check(K.indexOf('animal:bear') >= 0 && K.indexOf('animal:doe') >= 0 && bank.find(t => t.k === 'animal:bear').group === 'animals', '26 the placer\'s bank lists every species as an animals tile', K.join(','));
  edz.setSection('assets'); edz.cmd('tool', { name: 'place' }); edz.cmd('pick', { key: 'animal:doe' });
  edz.cmd('click', { x: 200, z: 200 });
  const objs = () => edz.record().layers.objects, herd = objs().find(o => o.kind === 'animal');
  check(herd && herd.key === 'doe' && herd.n === 4 && herd.r === 120, '26 a place drops a herd record with the species\' defaults', JSON.stringify(herd));
  edz.cmd('tool', { name: 'scatter' }); edz.cmd('pick', { key: 'animal:bear' });
  edz.cmd('click', { x: 300, z: 300 });
  const bears = objs().filter(o => o.kind === 'animal' && o.key === 'bear');
  check(bears.length === 1 && bears[0].n >= 2 && bears[0].r >= 2, '26 a scatter of an animal is ONE hotspot of that many within that radius', JSON.stringify(bears));
  edz.setSection('objects'); edz.cmd('tool', { name: 'animal' }); edz.cmd('click', { x: 400, z: 400 });
  check(objs().filter(o => o.kind === 'animal').length === 3, '26 the OBJECTS tool still writes a herd');
  check(K.indexOf('ant_fork') < 0 && K.indexOf('ant_dish') < 0 && K.indexOf('ant_base') < 0 && K.indexOf('knob_a') < 0 && K.indexOf('stray') < 0 && K.indexOf('bear_l1') < 0 && K.indexOf('drum') >= 0,
    '27 parts, flagged pieces, a kit\'s groups and the LOD cuts are no tiles; a whole model is', K.join(','));
  // 27b SCENERY-CLEANUP-2 (the user, 1 Dec: the beach bunker, the derelict 'hotel' and the old factory scans "look really bad. We
  //  can just delete them"): a prop the registry WITHDRAWS is no tile and no key the prop tool offers; the registry flags the three
  //  (their packs and media stay - a record naming one still stands it)
  { const PC = require(path.join(ROOT, 'src', 'core', '51_prop_codec.js')), UIs = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'premises_ui.js'), 'utf8');
    check(K.indexOf('old_scan') < 0 && /!PR\.props\[k\]\.withdrawn\)/.test(UIs), '27b a withdrawn prop is no tile of the bank and no key of the prop tool', K.join(','));
    const W = ['bunker', 'sky_rest', 'heating_plant'], reg = PC.registerPropPack({ groups: [], texs: {}, order: W.concat(['drum_x']), props: { bunker: { key: 'bunker' }, sky_rest: { key: 'sky_rest' }, heating_plant: { key: 'heating_plant' }, drum_x: { key: 'drum_x' } } });
    check(W.every(k => !!reg.props[k].withdrawn) && !reg.props.drum_x.withdrawn && Object.keys(PC.PROP_WITHDRAWN).length === 3, '27b the registry withdraws the bunker, the sky-rest ruin and the heating plant - and nothing else', Object.keys(PC.PROP_WITHDRAWN).join(', ')); }
  const asm = bank.find(t => t.k === 'asm:ant');
  check(asm && asm.key === 'ant_base' && JSON.stringify(asm.with) === '["ant_fork","ant_dish"]', '27 the assembly is ONE tile: its head part and the others with it', JSON.stringify(asm));
  edz.setSection('assets'); edz.cmd('tool', { name: 'place' }); edz.cmd('pick', { key: 'asm:ant' }); edz.cmd('click', { x: 500, z: 500 });
  const ant = objs().find(o => o.kind === 'prop' && o.key === 'ant_base');
  check(ant && JSON.stringify(ant.with) === '["ant_fork","ant_dish"]', '27 the assembly\'s drop is ONE record, its parts in `with`', JSON.stringify(ant));
  const Oz = PG.compose(edz.record(), synth), cr = (Oz.records.objects || []).find(o => o.id === ant.id);
  check(cr && JSON.stringify(cr.with) === '["ant_fork","ant_dish"]' && PG.objScale({ s: 1 }).with === undefined, '27 the composed record carries `with` (and a record without it composes as before)');
  check(PG.unwrap(PG.envelope('z', edz.record())).rec.layers.objects.find(o => o.id === ant.id).with.length === 2, '27 `with` round-trips through the store');
  const RPs27 = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'render_premises.js'), 'utf8');
  check(/for \(const k of Array\.isArray\(ob\.with\) \? ob\.with : \[\]\)/.test(RPs27) && /ob\.with \? \[ob\.with\] : \[\]/.test(RPs27), '27 the renderer stands the `with` parts and a changed `with` builds the object again');
  edz.close(); delete win.PROP_REG; delete win.ANIMALS;
}
{
  // 28 (the source): the zone's pills read zoneCats - the theme's then the catalogue's others
  const UIs = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'premises_ui.js'), 'utf8');
  check(/for \(const c of zoneCats\(TH\)\)/.test(UIs) && /function zoneCats\(TH\)/.test(UIs), '28 the zone\'s draws-from pills cover every category the catalogue carries');
}
// 32 TAXI-ALL (G3092-G3095; the user, 18 Oct: taxiway editing must "work properly for all airstrips, not just home, it is
//    currently a broken promise"): a way out FOLLOWS A ROAD - the composed site's way (what the pilot reads: the site's
//    taxiOut) is the road's points from the stand's end, its last on the centreline; the road moved, the pilot's way moves with
//    it; a way that follows none is its own points; a via to a missing road is an issue. The editor: a strip without a stand
//    gets one and a way out following the road that meets it; 'follows road' unlinks and links; a plot's own way out is given
//    and takes the same rows
{
  const mk = (via, pts) => PG.normalise({ layers: { roads: [{ id: 'tv', pts: pts || [[6010, 6085], [6030, 6050], [6020, 6005]], w: 8, cls: 'paved' }],
    runways: [Object.assign(JSON.parse(JSON.stringify(PG.RUNWAY_DEF)), { id: 'rw32', name: 'r32', c: [6000, 6000], hdg: 0, len: 600, wid: 20,
      stand: { x: 6000, z: 6080, hdg: null }, taxiOut: [[6000, 6040], [6000, 6000]] }, via ? { taxiOutVia: via } : {})] } });
  const wayOf = r => { const O = PG.compose(r, synth), q = (O.runways || []).find(z => z.id === 'rw32');
    return q && q.site && q.site.taxiOut ? JSON.stringify(q.site.taxiOut.map(w => O.frame.toLocal(w[0], w[1]).map(v => +v.toFixed(1)))) : null; };
  check(wayOf(mk('tv')) === '[[6010,6085],[6030,6050],[6020,6000]]', '32 a way that follows a road is the road\'s points from the stand\'s end, its last on the centreline (what the pilot reads)', wayOf(mk('tv')));
  check(wayOf(mk('tv', [[6010, 6085], [6060, 6050], [6020, 6005]])) === '[[6010,6085],[6060,6050],[6020,6000]]', '32 the road moved: the pilot\'s way moves with it', wayOf(mk('tv', [[6010, 6085], [6060, 6050], [6020, 6005]])));
  check(wayOf(mk(null)) === '[[6000,6040],[6000,6000]]', '32 a way that follows none is its own points', wayOf(mk(null)));
  check(PG.issues(mk('nope')).some(t => /follows road nope, which is not there/.test(t)) && !PG.issues(mk('tv')).some(t => /follows road/.test(t)), '32 a via to a missing road is an issue (a present one is not)');
  const nums = new Map(), btns = new Map(), sels = new Map();
  const rows32 = Object.assign({}, rows, { number: (h, label, get, set) => { nums.set(label, set); }, button: (h, label, fn) => { btns.set(label, fn); }, select: (h, label, opts, get, set) => { sels.set(label, { opts, get, set }); } });
  const ed32 = UI.mount(new El('div'), { THREE: null, world: synth, R: makeR(), rows: rows32, els: { chk: null, plaque: null, strip: new El('div') }, viewEl: new El('div'), storage: null, fresh: true, camera: () => null, redraw: noop });
  const tw = ed32.cmd('add', { layer: 'roads', entry: { pts: [[7050, 7008], [7050, 7090]], w: 8, cls: 'paved' } });
  const rs = ed32.cmd('add', { layer: 'runways', entry: Object.assign(JSON.parse(JSON.stringify(PG.RUNWAY_DEF)), { name: 'no stand', c: [7000, 7000], hdg: 0, len: 600, wid: 20,
    plots: [{ id: 'ns.2', x: 7100, z: 7060, hdg: 0, stand: { x: 7100, z: 7040, hdg: null } }] }) });
  const S = () => PG.findById(ed32.record(), rs).entry, re = () => { ed32.select(null); ed32.select(rs); };
  re();
  btns.get('give it a stand and a way out')(); re();
  check(S().stand && S().stand.x === 7050 && S().stand.z === 7090 && S().taxiOutVia === tw && JSON.stringify(S().taxiOut) === '[[7050,7000]]', '32 a strip without a stand gets one and a way out, following the road that meets it (no point on the stand itself)', JSON.stringify([S().stand, S().taxiOutVia, S().taxiOut]));
  sels.get('follows road').set(''); re();
  check(S().taxiOutVia === undefined, '32 \'follows road: none\' unlinks the way');
  sels.get('follows road').set(tw); re();
  check(S().taxiOutVia === tw, '32 ...and a road picked links it again');
  btns.get('ns.2: give it its own way out')(); re();
  const pw = () => S().plots.find(q => q.id === 'ns.2').taxiOut;
  check(Array.isArray(pw()) && pw().length === 2 && pw()[1][1] === 7000, '32 a plot given its own way out (its entry on the centreline)', JSON.stringify(pw()));
  btns.get('ns.2 add a point after point 1')(); re();
  check(pw().length === 3, '32 ...and its rows are the way\'s own (a point added)', JSON.stringify(pw()));
  ed32.close();
}
// 33 THE MAIN HANGAR EDITABLE AS DRAWN (G3096 HANGAR-FIX; the user, 18 Oct: "Your placement of the main hangar is very wrong. You
//    need to let me edit it"): a press grabs it over its DRAWN size (the page's shed dims, not 30 x 25); 'square to the buildings'
//    turns it onto the nearest site building's axes (the drawing's own rotation.y convention), its door toward the stand
{
  const r33 = PG.normalise({ layers: { runways: [Object.assign(JSON.parse(JSON.stringify(PG.RUNWAY_DEF)), { id: 'h33', name: 'h33', c: [8000, 8000], hdg: 0, len: 600, wid: 20,
      stand: { x: 8000, z: 8060, hdg: null }, taxiOut: [[8000, 8000]], hangar: { x: 8000, z: 8110, hdg: 0.7 } })],
    sites: [{ id: 's33', at: { x: 8060, z: 8110, yaw: Math.PI }, items: [{ id: 'b', key: 'hangar/club hangar, long', x: 0, z: 0, yaw: 2.426 }] }] } });
  check(!PG.runwayGrab(r33, 8000 + 21, 8110) && (PG.runwayGrab(r33, 8000 + 21, 8110, { HW: 22.5, HD: 22.5 }) || {}).key === 'hangar', '33 a press 21 m off the hangar\'s centre grabs it at a 45 m drawn shed (missed at 30 x 25)');
  const sq = PG.hangarSquare(r33, r33.layers.runways[0], r33.layers.runways[0].stand, 0), ryS = Math.PI - sq, ryB = Math.PI + Math.PI + 2.426;
  const m90 = a => ((a % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2), dd = Math.min(Math.abs(m90(ryS) - m90(ryB)), Math.PI / 2 - Math.abs(m90(ryS) - m90(ryB)));
  const door = [Math.cos(sq), Math.sin(sq)], toSt = [8000 - 8000, 8060 - 8110];
  check(sq !== null && dd < 1e-3 && door[0] * toSt[0] + door[1] * toSt[1] > 0, '33 square to the buildings: the shell\'s axes on the building\'s (mod 90 deg), its door toward the stand', 'hdg ' + sq + ', off ' + (dd * 180 / Math.PI).toFixed(3) + ' deg');
  const RP33 = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'render_premises.js'), 'utf8'), RW33 = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'render_world.js'), 'utf8');
  // the shipped HOME (the user: "no plane can take off"): the main shed, at the default and at a 45 x 40 m drawn size, stands on
  // neither its stand nor any leg of its two ways out (sampled every 5 %), and its heading is the square rule's already
  { const J = PG.expandAreas(PG.unwrap(fs.readFileSync(path.join(TOOLS, 'fixtures', 'island_jolene.json'), 'utf8')).rec), H = J.layers.runways.find(r => r.id === 'HOME'), h = H.hangar;
    const box = (HW, HD) => { const c = Math.cos(h.hdg), sn = Math.sin(h.hdg); return [[HD, HW], [HD, -HW], [-HD, -HW], [-HD, HW]].map(([u, v]) => [h.x + u * c - v * sn, h.z + u * sn + v * c]); };
    const hits = [];
    for (const [nm, HW, HD] of [['30 x 25', 15, 12.5], ['45 x 40', 22.5, 20]]) { const B = box(HW, HD);
      if (PG.inPoly(B, H.stand.x, H.stand.z)) hits.push(nm + ' the stand');
      for (const k of ['taxiOut', 'taxiOut1']) { const W = [[H.stand.x, H.stand.z]].concat(H[k] || []);
        for (let i = 1; i < W.length; i++) for (let t = 0; t <= 1.0001; t += 0.05) if (PG.inPoly(B, W[i - 1][0] + (W[i][0] - W[i - 1][0]) * t, W[i - 1][1] + (W[i][1] - W[i - 1][1]) * t)) { hits.push(nm + ' ' + k + ' leg ' + i); break; } } }
    const sqH = PG.hangarSquare(J, H, H.stand, 0), off = Math.abs(Math.atan2(Math.sin(sqH - h.hdg), Math.cos(sqH - h.hdg)));
    check(!hits.length && off < 0.01, '33 the shipped HOME: its main shed clears the stand and both ways out (30 x 25 and 45 x 40), square to the buildings', hits.join('; ') + ' | square off ' + (off * 180 / Math.PI).toFixed(2) + ' deg'); }
  check(/PG\.runwayGrab\(rec, L\[0\], L\[1\], o\.shedDims \? o\.shedDims\(\) : null\)/.test(RP33) && (RW33.match(/shedDims: \(\) => shedDims/g) || []).length === 2, '33 the page hands the premises its shed dims (both builds)');
}

{
  // 34 ONE SURFACE (the user, 18 Oct: "remove all options allowing to separately set the surface and wheel feel. That's actually
  // clutter at all levels"): a strip's look, an area's DRAW surface and a road's class are each THE choice - drawn and felt; no
  // row sets the feel alone; an old file's other feel is kept (nothing it rolls on changes) and the inspector says so
  const UIs = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'premises_ui.js'), 'utf8');
  check(!/rows\.select\(insp, '(the )?wheels feel'/.test(UIs) && !/rows\.select\(insp, 'surface', SURF_OPTS/.test(UIs), '34 no inspector row sets the wheels feel alone (strip, area, old surface entry)');
  check(/k !== 'roadside' && k !== 'wheels'\)/.test(UIs) && /if \(k === 'draw' && !x\.props\.wheels\) \{ const L = PG\.RUNWAY_LOOKS\[x\.props\.draw\.look\]/.test(UIs) && /if \(k === 'draw'\) \{   \/\/ \(ONE SURFACE: an area that feels already is drawn as it feels/.test(UIs), '34 the wheels are no property of their own to add: DRAW brings them (its look\'s feel), or is drawn as the wheels already there feel');
  check(/x\.props\.wheels = Object\.assign\(\{\}, x\.props\.wheels \|\| \{\}, \{ surface: \+L\.surface \}\); \}, 'surface'\)\);/.test(UIs), '34 picking DRAW\'s surface sets the wheels (the apron flag kept)');
  check(/PG\.lookFeelsAs\(k, feel\)/.test(UIs) && /if \(x\.look && !PG\.lookFeelsAs\(x\.look, PG\.roadFeel\(x\)\)\) x\.look = null;/.test(UIs), '34 a road\'s look offers only the variants that feel as its class; a new class drops a look that feels otherwise');
  check(PG.roadFeel({ cls: 'paved' }) === PG.SURFACE.PAVED && PG.roadFeel({ cls: 'track' }) === PG.SURFACE.GRASS && PG.roadFeel({}) === PG.SURFACE.GRAVEL && PG.roadFeel({ cls: 'paved', surface: 6 }) === 6 &&
        PG.lookFeelsAs('worn', PG.SURFACE.PAVED) && !PG.lookFeelsAs('concrete', PG.SURFACE.GRAVEL) && PG.lookFeelsAs('dirt', PG.SURFACE.GRAVEL) && PG.lookFeelsAs('none', PG.SURFACE.GRASS),
        '34 roadFeel is the composer\'s rule (its surface, else its class), lookFeelsAs the looks\' table');
  // FEEL FOLLOWS THE LOOK (the user, 19 Oct: "we retire that, feel follows looks"): a split converts where it is read - the
  // shipped Jolene carries none, an old file's (Jolene before the change: a11 a15 a18 a19 a28, two tracks drawn dirt, a gravel
  // road drawn concrete) loads as its looks feel; a look with no feel, a texture, wheels drawing nothing keep theirs; the
  // inspector names no split any more
  const J = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'fixtures', 'island_jolene.json'), 'utf8')), JR = PG.normalise(J.layers ? J : (J.rec || J.premises));
  const splits = R0 => R0.layers.areas.filter(a => a.props && a.props.wheels && a.props.draw && a.props.draw.look && !PG.lookFeelsAs(a.props.draw.look, +a.props.wheels.surface)).map(a => a.id)
    .concat(R0.layers.roads.filter(r => r.look && !PG.lookFeelsAs(r.look, PG.roadFeel(r))).map(r => r.id))
    .concat(R0.layers.runways.filter(r => r.look && +r.surface !== PG.SURFACE.WATER && !PG.lookFeelsAs(r.look, r.surface === undefined ? PG.SURFACE.GRASS : +r.surface)).map(r => r.id));
  const rawSplits = J.layers.areas.filter(a => a.props && a.props.wheels && a.props.draw && a.props.draw.look && !PG.lookFeelsAs(a.props.draw.look, +a.props.wheels.surface)).length;
  check(splits(JR).length === 0 && rawSplits === 0, '34 the shipped Jolene: no look-and-feel split, as shipped and as loaded', splits(JR).join(' '));
  const old = PG.normalise({ layers: {
    areas: [{ id: 'oa', poly: [[0, 0], [20, 0], [20, 20]], props: { wheels: { surface: PG.SURFACE.PAVED, apron: true }, draw: { look: 'grass', z: 0 } } },
            { id: 'ob', poly: [[0, 0], [20, 0], [20, 20]], props: { wheels: { surface: PG.SURFACE.GRAVEL } } },
            { id: 'oc', poly: [[0, 0], [20, 0], [20, 20]], props: { wheels: { surface: PG.SURFACE.PAVED }, draw: { set: 'cracked' } } }],
    roads: [{ id: 'ra', pts: [[0, 0], [50, 0]], w: 4, cls: 'track', look: 'dirt' }, { id: 'rb', pts: [[0, 9], [50, 9]], w: 4, cls: 'gravel', look: 'concrete' }, { id: 'rc', pts: [[0, 19], [50, 19]], w: 4, cls: 'gravel', look: 'sand' }],
    runways: [Object.assign(JSON.parse(JSON.stringify(PG.RUNWAY_DEF)), { id: 'wa', c: [0, 300], len: 400, wid: 20, look: 'concrete', surface: PG.SURFACE.GRASS }),
              Object.assign(JSON.parse(JSON.stringify(PG.RUNWAY_DEF)), { id: 'wb', c: [0, 600], len: 400, wid: 20, look: 'none', surface: PG.SURFACE.GRAVEL })] } });
  const ar = id => old.layers.areas.find(a => a.id === id).props.wheels, rd = id => old.layers.roads.find(r => r.id === id), rw = id => old.layers.runways.find(r => r.id === id);
  check(+ar('oa').surface === PG.SURFACE.GRASS && ar('oa').apron === true && +ar('ob').surface === PG.SURFACE.GRAVEL && +ar('oc').surface === PG.SURFACE.PAVED &&
        rd('ra').cls === 'track' && +rd('ra').surface === PG.SURFACE.GRAVEL && rd('rb').cls === 'gravel' && +rd('rb').surface === PG.SURFACE.PAVED && +rd('rc').surface === PG.SURFACE.SAND && rd('rc').cls === 'gravel' &&
        +rw('wa').surface === PG.SURFACE.PAVED && +rw('wb').surface === PG.SURFACE.GRAVEL && splits(old).length === 0,
        '34 an old file\'s splits load as their looks feel (area, track drawn dirt, gravel drawn concrete, a strip) - a road keeps its class (a track stays a dashed path); no feel of its own, a texture, wheels alone: kept');
  check(JSON.stringify(PG.normalise(JSON.parse(JSON.stringify(old)))) === JSON.stringify(old), '34 ...and a converted record converts to itself (the store round-trips)');
  // the feel follows the look, no new trees grow in: an area that felt hard keeps trees and plots out (its exclude); one that
  // felt soft gains nothing; the shipped a11 (paved, drawn grass) keeps them out too, composed
  const oaP = old.layers.areas.find(a => a.id === 'oa').props;
  check(oaP.exclude && JSON.stringify(oaP.exclude.what) === '["trees","plots"]' && !old.layers.areas.find(a => a.id === 'ob').props.exclude, '34 a hard area converted soft keeps trees and plots out (its exclude)', JSON.stringify(oaP.exclude));
  const a11 = JR.layers.areas.find(a => a.id === 'a11'), OJ = PG.compose(PG.expandAreas(JR), synth), pc = PG.polyCentroid ? PG.polyCentroid(a11.poly) : a11.poly.reduce((s, q) => [s[0] + q[0] / a11.poly.length, s[1] + q[1] / a11.poly.length], [0, 0]), wc = OJ.frame.toWorld(pc[0], pc[1]);
  check(+a11.props.wheels.surface === PG.SURFACE.GRASS && OJ.excludeAt(wc[0], wc[1], 'trees') && OJ.excludeAt(wc[0], wc[1], 'plots'), '34 Jolene\'s a11: drawn grass, felt grass - and no tree or plot inside, as when it was paved');
  check(!/an old file\\'s: drawn/.test(UIs), '34 the inspector names no split any more (none survives a load)');
}
// 35 THE CABIN STRIP (G3097 / G3098; the user, 18 Oct: "we need to place the little hangar atop the flat bit of the new strip ...
//    our second owned hangar ... a storage zone too ... the circuit should ensure to pass the tight zone before manoeuvring"):
//    the shipped w1 is the story's cabin (its name), its top end flat; its base plot 'w1' (the field hangar's place), its stand
//    and its way out's first point stand on the apron; the outside storage carries two painted stands within the fleet's reach
//    of the stand; its drawn flight reaches the pilot in the world (aerodrome.fly), the approach straight in; no issue names it
{
  const J = PG.expandAreas(PG.unwrap(fs.readFileSync(path.join(TOOLS, 'fixtures', 'island_jolene.json'), 'utf8')).rec), w = J.layers.runways.find(r => r.id === 'w1');
  check(!!w && /\bcabin\b/i.test(w.name || '') && JSON.stringify(w.profile[w.profile.length - 1]) === '[1,15.16]' && w.profile[w.profile.length - 2][1] === 15.16, '35 w1 is the story\'s cabin strip (its name), its top end flat', w && JSON.stringify([w.name, w.profile]));
  const ap = (J.layers.terrain || []).concat(J.layers.surface || []).find(e => e.id === 'cab_apron' || /^cab_apron/.test(e.id || ''));
  const P = w && (w.plots || []).find(q => q.id === 'w1');
  check(!!ap && !!P && !!w.stand && PG.inPoly(ap.poly, P.x, P.z) && PG.inPoly(ap.poly, w.stand.x, w.stand.z) && PG.inPoly(ap.poly, w.taxiOut[0][0], w.taxiOut[0][1]),
    '35 the base plot w1, the stand and the way out\'s first point stand on the apron', JSON.stringify([P, w && w.stand]));
  const st = (J.layers.material || []).find(e => /^cab_store/.test(e.id || '') && e.stands);
  const cs = st ? PG.polyCentroid(st.poly) : null;
  check(!!st && st.stands.n >= 2 && Math.hypot(cs[0] - w.stand.x, cs[1] - w.stand.z) <= 150, '35 the outside storage: two painted stands within the fleet\'s reach of the stand', st && JSON.stringify(st.stands));
  const O = PG.compose(J, synth), A = (O.aerodromes || []).find(a => a.id === 'w1');
  check(!!A && A.fly && Array.isArray(A.fly.dep) && A.fly.dep.length >= 2 && Array.isArray(A.fly.appr) && A.fly.appr.length >= 2 && A.fly.terrainOk === true && w.circuit && w.circuit.join === 'straight',
    '35 its drawn flight reaches the pilot (aerodrome.fly: dep, appr, terrainOk) and its circuit joins straight in', A && JSON.stringify(A.fly).slice(0, 160));
  const iss = PG.issues(J).filter(t => /runway w1\b/.test(t));
  check(!iss.length, '35 no issue names w1', iss.join(' / '));
}

// 36 WATER-LANE-ED (the user, 18 Oct: their OWN water runways): 'water' is one of the strip's surface pills - a floats lane
//    (SURFACE.WATER, look 'none', no lights, no profile, no shoulder), composed on the water's level as SEA's; its land rows
//    (altiport, profile, shoulder, lights) not shown; back to grass, the strip's lights back. SEA / mk_sea compose as before
{
  const pills = new Map(), labels = [];
  const rows35 = Object.assign({}, rows, { pills: (h, label, opts, get, set) => { pills.set(label, { opts, get, set }); labels.push(label); }, check: (h, label) => { labels.push(label); },
    slider: (h, label) => { labels.push(label); } });
  const ed35 = UI.mount(new El('div'), { THREE: null, world: synth, R: makeR(), rows: rows35, els: { chk: null, plaque: null, strip: new El('div') }, viewEl: new El('div'), storage: null, fresh: true, camera: () => null, redraw: noop });
  const rid = ed35.cmd('add', { layer: 'runways', entry: Object.assign(JSON.parse(JSON.stringify(PG.RUNWAY_DEF)), { name: 'my lane', c: [9000, 9000], hdg: 0, len: 900, wid: 120 }) });
  const R35 = () => PG.findById(ed35.record(), rid).entry, re = () => { pills.clear(); labels.length = 0; ed35.select(null); ed35.select(rid); };
  re();
  const sp = pills.get('surface');
  check(sp && sp.opts.some(o => o[0] === 'water') && sp.get() === 'grass' && labels.indexOf('altiport: land uphill (warns past 20 %)') >= 0, '36 a new strip is grass, and water is one of its surface pills');
  sp.set('water'); re();
  const w = R35();
  check(+w.surface === PG.SURFACE.WATER && w.look === 'none' && JSON.stringify(w.papi) === '[false,false]' && w.profile === null && !w.altiport && pills.get('surface').get() === 'water', '36 water: a floats lane (surface 4, look none, no lights, no profile)', JSON.stringify({ s: w.surface, look: w.look, papi: w.papi }));
  check(labels.indexOf('altiport: land uphill (warns past 20 %)') < 0 && labels.indexOf('terraformed to (m)') < 0 && !labels.some(l => /^lights at end/.test(l)), '36 ...its land rows not shown (altiport, shoulder, lights)', labels.join(' | '));
  const O35 = PG.compose(ed35.record(), synth), A35 = O35.aerodromes.find(q => q.id === rid);
  check(A35 && A35.kind === 'water' && PG.issues(ed35.record()).filter(t => t.indexOf(rid) >= 0).length === 0, '36 it composes as a water aerodrome (as SEA), no issue', A35 && A35.kind);
  pills.get('surface').set('grass'); re();
  check(+R35().surface === PG.SURFACE.GRASS && R35().look === 'grass' && JSON.stringify(R35().papi) === '[true,true]' && labels.some(l => /^lights at end/.test(l)), '36 back to grass: a land strip, its lights back');
  ed35.close();
  const J = PG.expandAreas(PG.unwrap(fs.readFileSync(path.join(TOOLS, 'fixtures', 'island_jolene.json'), 'utf8')).rec), OJ = PG.compose(J, synth);
  check(['SEA', 'mk_sea'].every(id => { const a = OJ.aerodromes.find(q => q.id === id); return a && a.kind === 'water'; }), '36 SEA and mk_sea compose as water aerodromes, as before');
}
// 37 DROP-JSON (the user, 18 Oct; the scenery side - UX-A has the garage's): a .json dropped anywhere onto the scenery editor
//    imports - a scenery envelope / bare record loads (the paste's path), a world look goes to the world rail's importLook,
//    anything else is refused and said; 'drop to import' while dragging; capture phase, stopped (the garage's drop never sees it)
{
  const st = new El('div'), st36 = { s: '' };
  const ed36 = UI.mount(new El('div'), { THREE: null, world: synth, R: makeR(), rows, els: { chk: null, plaque: null, strip: st }, viewEl: new El('div'), storage: null, fresh: true, camera: () => null, redraw: noop });
  const recIn = PG.normalise({ name: 'dropped', layers: { runways: [Object.assign(JSON.parse(JSON.stringify(PG.RUNWAY_DEF)), { id: 'dz', name: 'dropped strip', c: [100, 100], hdg: 0, len: 400, wid: 20 })] } });
  check(ed36.cmd('importText', { text: PG.envelope('dropped', recIn), name: 'dropped.json' }) === true && !!PG.findById(ed36.record(), 'dz'), '37 a dropped scenery envelope loads (its strip there)');
  check(ed36.cmd('importText', { text: JSON.stringify(recIn), name: 'bare.json' }) === true && !!PG.findById(ed36.record(), 'dz'), '37 ...and a bare record');
  let got = null; win.WORLD_RAIL = { importLook: o => { got = o; } };
  check(ed36.cmd('importText', { text: JSON.stringify({ flydiy_world_look: 1, world: 'jolene', changes: {} }), name: 'look.json' }) === true && got && got.flydiy_world_look === 1, '37 a dropped world look goes to the world rail\'s importLook');
  delete win.WORLD_RAIL;
  const before = JSON.stringify(ed36.record());
  check(ed36.cmd('importText', { text: 'not json {', name: 'x.json' }) === false && JSON.stringify(ed36.record()) === before, '37 a file that is not JSON is refused, the record untouched');
  ed36.close();
  const UIs = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'premises_ui.js'), 'utf8'), WRs = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'world_rail.js'), 'utf8');
  check(['dragenter', 'dragover', 'dragleave', 'drop'].every(k => new RegExp("addEventListener\\('" + k + "', ev => \\{ ?\\n? *if \\(!active \\|\\| !fileDrag\\(ev\\)\\) return;").test(UIs)) && (UIs.match(/stopImmediatePropagation\(\)/g) || []).length >= 4 && /\}, true\);/.test(UIs) &&
        /dropEl\.innerHTML = '<b>drop to import<\/b>/.test(UIs) && /importLook: o => \{ applyLook\(o, true\); saveLook\(\); \}/.test(WRs), '37 the page: capture-phase drag listeners while the editor is open (stopped there), the overlay, the world rail\'s importLook');
}
// 38 TOWN-ROAD-SIDES (the user, 22 Oct, Metlakatla's streets: "a smaller side to the road. The same overall width (including the
//    side), but a higher proportion of the road. The sides should be between a third and a half of their current width"): a street
//    with its 2 m side traded for carriageway (band 0.8, w + 2.4, `lay` = its old w) DRAWS wider and feels paved there, and nothing
//    beside it moves - the plots, the houses' fronts, the graded ground and the trees' clearing are the old street's; the shipped
//    Metlakatla: every street converted, w + 2 band as it was
{
  const zone = { id: 'z38', kind: 'residential', poly: [[9900, 9940], [10300, 9940], [10300, 10060], [9900, 10060]] };
  const street = x => Object.assign({ id: 's38', pts: [[9900, 10000], [10100, 10002], [10300, 10000]], cls: 'paved', look: 'worn', graded: true, falloff: 6, clear: 3 }, x);
  const recOf = x => PG.normalise({ seed: 38, theme: 'alaska', layers: { roads: [street(x)], zones: [JSON.parse(JSON.stringify(zone))] } });
  const before = recOf({ w: 4, band: 2 }), after = recOf({ w: 6.4, band: 0.8, lay: 4 });
  const Ob = PG.compose(before, synth), Oa = PG.compose(after, synth);
  const plotsOf = O => JSON.stringify((O.records.plots || []).map(q => [q.id, q.poly || q.foot || null, q.front || null, q.road || null]));
  const nPl = (Ob.records.plots || []).length;
  check(nPl > 0 && plotsOf(Ob) === plotsOf(Oa), '38 the plots along the street stand where they stood (' + nPl + ' plots)', nPl + ' plots');
  // the ground: identical past the street's footprint (its old half-width + its falloff, 2 + 6 m), flat across all it draws now
  const zc = x => (x < 10100 ? 10000 + (x - 9900) * 0.01 : 10002 - (x - 10100) * 0.01);   // the street's centreline (its three points)
  let dH = 0, dT = 0, flatW = 0; for (let x = 9920; x <= 10280; x += 7) for (let z = 9975; z <= 10025; z += 0.5) { const off = Math.abs(z - zc(x)), w = Ob.frame.toWorld(x, z);
    if (off > 2 + 6 + 0.05) dH = Math.max(dH, Math.abs(Ob.terrainAt(w[0], w[1]) - Oa.terrainAt(w[0], w[1])));
    if (!!Ob.excludeAt(w[0], w[1], 'trees') !== !!Oa.excludeAt(w[0], w[1], 'trees')) dT++; }
  for (let x = 9960; x <= 10240; x += 9) for (const o of [3.1, 4.3]) { const c = Oa.frame.toWorld(x, zc(x)), e = Oa.frame.toWorld(x, zc(x) + o);
    flatW = Math.max(flatW, Math.abs(Oa.terrainAt(c[0], c[1]) - Oa.terrainAt(e[0], e[1]))); }
  check(dH < 1e-9 && dT === 0, '38 the ground past the street\'s footprint and the trees\' clearing are the old street\'s (height ' + dH.toExponential(1) + ' m, clearing ' + dT + ' points differ)');
  check(flatW < 0.005 && PG.ROAD_SIDE_FLAT === 1.2 && PG.roadGradeW({ w: 5 }, 6).width === 5 && PG.roadGradeW({ w: 5 }, 6).falloff === 6, '38 ...and the street is graded flat under all it draws and CONTACT sees (3.1 and 4.3 m out: the carriageway 3.2 + the side 1.2; under 5 mm - the old bed 15 mm), an untraded road as ever: ' + (flatW * 1000).toFixed(1) + ' mm off the centreline)');
  const ra = Oa.roads.find(r => r.id === 's38'), rb = Ob.roads.find(r => r.id === 's38');
  check(ra && rb && ra.w === 6.4 && rb.w === 4 && ra.lay === 4 && rb.lay === 4 && PG.roadLayW({ w: 5 }) === 5 && PG.roadLayW({ w: 6.4, lay: 4 }) === 4, '38 the carriageway drawn is 2.4 m wider, the layout width the old one');
  const w2 = Oa.frame.toWorld(10100, 10002 + 2.9);
  check(Oa.surfaceAt(w2[0], w2[1]) === PG.SURFACE.PAVED, '38 ...and the wheels feel the paved carriageway where the side was (2.9 m out)');
  // the shipped Metlakatla
  const JM = JSON.parse(fs.readFileSync(path.join(TOOLS, 'fixtures', 'island_jolene.json'), 'utf8')), mk = JM.layers.roads.filter(r => /^mk_/.test(r.id) && +r.lay > 0);
  check(mk.length >= 60 && mk.every(r => r.band === 0.8 && Math.abs(r.w - r.lay - 2.4) < 1e-6) && !JM.layers.roads.some(r => /^mk_/.test(r.id) && r.band === 2), '38 the shipped Metlakatla: ' + mk.length + ' streets, side 0.8 m, carriageway + 2.4 m (w + 2 band unchanged), the old width in lay');
  const AU = fs.readFileSync(path.join(TOOLS, 'metlakatla_author.py'), 'utf8');
  check(/if r\.get\('band'\) == 2:\s*\n\s*r\['lay'\] = r\['w'\]\s*\n\s*r\['w'\] = round\(r\['w'\] \+ 2 \* \(2 - 0\.8\), 3\)\s*\n\s*r\['band'\] = 0\.8/.test(AU), '38 the author makes them so (a re-author keeps the sides)');
}
// 39 TOWN-ROAD-SIDES, THE POLES (the 24 Oct stills: at the layout width a traded street's poles stood 0.55 m past its OLD edge -
//    0.65 m inside its new asphalt): the power line plans off the DRAWN pavement - every pole past w / 2 on a traded street
{
  const PL = require(path.join(ROOT, 'src', 'viewer', 'powerline.js'));
  const pts = [[0, 0], [150, 3], [300, 0]], road = PG.polyRoad(pts, 8.9);
  const dOf = q => Math.min(...[0, 1].map(k => { const a = pts[k], b = pts[k + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((q.x - a[0]) * dx + (q.z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(q.x - a[0] - dx * t, q.z - a[1] - dz * t); }));
  const drawn = PL.plan({ path: road, w: 8.9, seed: 3 }), atLay = PL.plan({ path: road, w: 6.5, seed: 3 });
  const dmin = ps => Math.min(...ps.map(dOf));
  check(drawn.poles.length > 3 && dmin(drawn.poles) > 8.9 / 2 + 0.3 && atLay.poles.length > 3 && dmin(atLay.poles) < 8.9 / 2,
        '39 a traded street\'s poles plan off its drawn pavement (nearest ' + dmin(drawn.poles).toFixed(2) + ' m from the centreline, the asphalt to 4.45; at the layout width they stood at ' + dmin(atLay.poles).toFixed(2) + ')');
  const RPs = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'render_premises.js'), 'utf8');
  check(/const g = PWR\.build\(THREE, \{ path: pr, w: rd\.w, mode: rd\.poles \|\| 'auto'/.test(RPs), '39 ...and the page builds them at the drawn width (render_premises)');
}
// 40 A ROAD'S BAND BACK TO NONE (the user, 24 Oct: "a road's side stays very big once set manually, even back at 0; the original look
//    never comes back" - they deleted a whole road): the row reaches its "none" notch; on a road, 0 or less takes the band away
//    and the road draws its own side again (sided); a road loaded with band 0 / null is read so (Jolene's r45); a strip keeps 0
{
  const sl = new Map();
  const rows40 = Object.assign({}, rows, { slider: (h, label, mn, mx, st, get, set, fmt) => { sl.set(label, { mn, get, set, fmt }); } });
  ctxG.PAVEMENT = require(path.join(ROOT, 'src', 'viewer', 'pavement.js'));   // (the band row is a pavement row: the page has PAVEMENT, the harness lends it)
  const ed40 = UI.mount(new El('div'), { THREE: null, world: synth, R: makeR(), rows: rows40, els: { chk: null, plaque: null, strip: new El('div') }, viewEl: new El('div'), storage: null, fresh: true, camera: () => null, redraw: noop });
  const rid = ed40.cmd('add', { layer: 'roads', entry: { pts: [[11000, 11000], [11200, 11000]], w: 6, cls: 'paved' } });
  const R40 = () => PG.findById(ed40.record(), rid).entry, re = () => { sl.clear(); ed40.select(null); ed40.select(rid); };
  re();
  const B = () => sl.get('band (m)');
  check(B() && B().mn <= -0.5 && B().get() === -0.5 && !('band' in R40()), '40 a new road has no band and the row sits at its reachable "none" notch', JSON.stringify(B() && { mn: B().mn, v: B().get() }));
  B().set(12); re();
  check(R40().band === 12, '40 a band set by hand: 12 m');
  B().set(0); re();
  check(!('band' in R40()) && B().get() === -0.5 && /none/.test(B().fmt(-0.5)), '40 ...back to 0: the band is gone - the road\'s own side, as it was', JSON.stringify(R40().band));
  const O40 = PG.compose(ed40.record(), synth), ro = (O40.roads || []).find(q => q.id === rid);
  check(ro && ro.sided === true, '40 ...and it composes sided again (the plain side, not the band\'s fade)', ro && String(ro.sided));
  B().set(5); re(); B().set(-0.5); re();
  check(!('band' in R40()), '40 the "none" notch takes it away too');
  ed40.close(); delete ctxG.PAVEMENT;
  const L40 = PG.normalise({ layers: { roads: [{ id: 'z0', pts: [[0, 0], [50, 0]], w: 5, cls: 'paved', band: 0 }, { id: 'zn', pts: [[0, 9], [50, 9]], w: 5, cls: 'paved', band: null }, { id: 'z3', pts: [[0, 19], [50, 19]], w: 5, cls: 'paved', band: 3 }],
    runways: [Object.assign(JSON.parse(JSON.stringify(PG.RUNWAY_DEF)), { id: 'b0', c: [0, 300], len: 400, wid: 20, band: 0 })] } });
  const lr = id => L40.layers.roads.find(q => q.id === id);
  check(!('band' in lr('z0')) && !('band' in lr('zn')) && lr('z3').band === 3 && L40.layers.runways[0].band === 0, '40 a road loaded with band 0 or null is read with none (its own side), a band 3 kept, a strip\'s band 0 kept');
  const J40 = JSON.parse(fs.readFileSync(path.join(TOOLS, 'fixtures', 'island_jolene.json'), 'utf8')), r45 = PG.normalise(J40.layers ? J40 : (J40.rec || J40.premises)).layers.roads.find(q => q.id === 'r45');
  check(r45 && !('band' in r45), '40 Jolene\'s r45 (band 0 in the file) draws its own side again');
}
// 41 THE USER'S EDITOR ITEMS (24 Oct playtest 40-42): the checks panel says only what is wrong (the long list gone); the editor
//    opens in FLY (WASD) seeded from the flight's eye, the orbit's centre on the aeroplane (not the island-wide extent); a zone's
//    plot cars: rules.cars false flags every plot it sows noCar, rules.noCar [ids] those alone, none set - every plot record as
//    before; the village generator parks no car on a noCar plot (after its draws); the renderer builds a switched plot again
{
  const flat = { id: 'flat', terrainH: () => 0, waterH: () => -100 };
  const J = PG.unwrap(fs.readFileSync(path.join(TOOLS, 'fixtures', 'island_jolene.json'), 'utf8')).rec;
  const key = O => JSON.stringify(O.records.plots);
  const O0 = PG.compose(J, flat, { raster: false }), z = J.layers.zones.find(q => O0.records.plots.some(p => p.zone === q.id && p.kind !== 'park'));
  check(z && !O0.records.plots.some(p => 'noCar' in p), '41 no zone saying so: no plot carries noCar (' + O0.records.plots.length + ' plots)');
  const mine = O0.records.plots.filter(p => p.zone === z.id), one = mine[0];
  const J1 = JSON.parse(JSON.stringify(J)); J1.layers.zones.find(q => q.id === z.id).rules = Object.assign({}, z.rules, { noCar: [one.id] });
  const O1 = PG.compose(J1, flat, { raster: false });
  check(O1.records.plots.filter(p => p.noCar).map(p => p.id).join() === one.id, '41 a plot\'s cars switched off: it alone carries noCar (' + one.id + ')');
  check(JSON.stringify(O1.records.plots.map(p => { const c = Object.assign({}, p); delete c.noCar; return c; })) === key(O0), '41 ...and every plot otherwise the same, its boundary and seed too');
  const J2 = JSON.parse(JSON.stringify(J)); J2.layers.zones.find(q => q.id === z.id).rules = Object.assign({}, z.rules, { cars: false });
  const O2 = PG.compose(J2, flat, { raster: false });
  check(O2.records.plots.filter(p => p.zone === z.id).every(p => p.noCar) && O2.records.plots.filter(p => p.zone !== z.id).every(p => !p.noCar), '41 the zone\'s cars off: its ' + mine.length + ' plots, and no other');
  const VGs = fs.readFileSync(path.join(TOOLS, '_village_gen.js'), 'utf8'), RPs = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'render_premises.js'), 'utf8'), APs = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'app.js'), 'utf8');
  check(/if \(plot\.noCar\) \{ plot\.car = null; if \(plot\.drive\) plot\.drive\.car = null; \}/.test(VGs) && /if \(plot\.lot && plot\.noCar\) plot\.lot\.cars = \[\];/.test(VGs), '41 the village generator parks no car on a noCar plot (a house\'s, its drive\'s, a lot\'s bays)');
  check(/!!p\.noCar !== !!\(h\.plot && h\.plot\.noCar\)/.test(RPs), '41 the renderer builds a plot again when its cars switch');
  check(/'plot cars'/.test(UI_SRC) && /pick plots: a click switches one plot\\'s cars/.test(UI_SRC) && /name === 'plotCar'/.test(UI_SRC), '41 the zone\'s inspector: the cars switch and the plot pick');
  // the pick, end to end: a click in the plot puts it in noCar, a second takes it out
  let zid = null;
  const ed41 = UI.mount(new El('div'), { THREE: null, world: synth, R: Object.assign(makeR(), { plots: () => [{ zone: zid, id: zid + '.1', poly: [[0, 0], [30, 0], [30, 30], [0, 30]] }] }), rows, els: { chk: new El('div'), plaque: null, strip: new El('div') }, viewEl: new El('div'), storage: null, fresh: true, camera: () => null, redraw: noop });
  zid = ed41.cmd('add', { layer: 'zones', entry: { id: 'zc41', kind: 'residential', poly: [[-10, -10], [40, -10], [40, 40], [-10, 40]] } });
  ed41.cmd('plotCar', { zone: zid, x: 15, z: 15 });
  const nc1 = ((PG.findById(ed41.record(), zid).entry.rules || {}).noCar || []).join();
  ed41.cmd('plotCar', { zone: zid, x: 15, z: 15 });
  const nc2 = (PG.findById(ed41.record(), zid).entry.rules || {}).noCar;
  check(nc1 === zid + '.1' && nc2 === undefined, '41 a plot picked: its cars off (noCar ' + nc1 + '), picked again: back (' + JSON.stringify(nc2) + ')');
  // the checks panel: what is wrong, never the list of what is right
  check(!/✓/.test(String(UI_SRC.match(/function checks\(\) \{[\s\S]*?\n  \}/)[0].split('els.chk.innerHTML')[1] || '')), '41 the checks panel lists no passed check (the long list gone): a failed check, the first issue, the warnings\' count');
  ed41.close();
  // (RE-PIN, SCENERY-EDIT-OPEN, A0 24 Dec after the browser proof: the flight's own eye opened the editor ~2 m off the ground, the discs
  //  specks - the eye is now PREM_OPEN_DIST m from the aeroplane looking down; still FLY (the user, 24 Oct: "WASD by default ... where
  //  the world was"), still centred on the aeroplane, never the island-wide extent)
  check(/const eye0 = camera\.position\.clone\(\);/.test(APs) && /cs\.centreOn\(cg\[0\], cg\[2\]\)/.test(APs) && /camera\.position\.set\(ex, ey, ez\); camera\.lookAt\(cg\[0\], gy, cg\[2\]\); cs\.set\('fly'\);/.test(APs)
        && /const PREM_OPEN_DIST = \d+, PREM_OPEN_PITCH = [0-9.]+;/.test(APs) && !/cameras\.frame\(ov\.extent\)/.test(APs),
        '41 the editor opens in FLY (WASD) where the world was, looking down at the aeroplane from PREM_OPEN_DIST m, the orbit centred on it - not framed on the island-wide extent');
}
// 42 SCENERY VERSIONS (41 is EDITOR-ITEMS, ED-1) (ED-2; the user, 24 Oct: "the fact that the game and the player edits can diverge is problematic ... keep some sort
//    of master, so there is no confusion" - and 25 Oct: "the game always loads master. When getting into the scenery editor, there is an
//    option to load a version, and that's the only place where scenery can be loaded"): every named version listed in
//    media/scenery/<island>/index.json is a file of the repo that unwraps and composes (an id once); the boot composes master and never
//    reads (but the rigs' door) nor deletes the editor's copy; the editor opened on master offers master / the last autosave / the
//    versions and loads each, and keeps the last autosave as a slot before its first write overwrites it (once, whatever the writes)
{
  const SCN_DIR = path.join(TOOLS, '..', 'media', 'scenery');
  let n = 0, bad = [];
  for (const isl of (fs.existsSync(SCN_DIR) ? fs.readdirSync(SCN_DIR) : [])) {
    const ixf = path.join(SCN_DIR, isl, 'index.json'); if (!fs.existsSync(ixf)) continue;
    let ix = null; try { ix = JSON.parse(fs.readFileSync(ixf, 'utf8')); } catch (e) { bad.push(isl + ': index.json does not parse'); continue; }
    if (!Array.isArray(ix.versions)) { bad.push(isl + ': index.json has no versions list'); continue; }
    const ids = new Set();
    for (const v of ix.versions) {
      n++;
      if (!v.id || ids.has(v.id)) bad.push(isl + ': version id missing or twice: ' + v.id); ids.add(v.id);
      const f = path.join(SCN_DIR, isl, v.file || '');
      if (!v.file || !fs.existsSync(f)) { bad.push(isl + '/' + v.id + ': no file ' + v.file); continue; }
      try { const R = PG.unwrap(fs.readFileSync(f, 'utf8')).rec; PG.compose(PG.expandAreas ? PG.expandAreas(R) : R, synth); } catch (e) { bad.push(isl + '/' + v.id + ': does not compose (' + e.message.slice(0, 60) + ')'); }
    }
  }
  check(!bad.length, '42 the named scenery versions (' + n + ') are repo files that compose, one id each', bad.slice(0, 4).join('; '));
  const WBsrc = fs.readFileSync(path.join(TOOLS, '..', 'src', 'viewer', 'world_boot.js'), 'utf8'), APsrc = fs.readFileSync(path.join(TOOLS, '..', 'src', 'viewer', 'app.js'), 'utf8');
  const has = (s, t) => s.indexOf(t) >= 0, wipReads = WBsrc.split('getItem(WIP_KEY)').length - 1;
  check(wipReads === 1 && has(WBsrc, 'if (rig) { let t = null; try { t = localStorage.getItem(WIP_KEY)') && has(WBsrc, "getItem('flydiy.premises.bootWip') === '1'") && !has(WBsrc, 'removeItem(WIP_KEY)') && !has(WBsrc, "get('scenery')") && has(WBsrc, '      return fixture;'),
    '42 the game boots master: the editor\'s copy is read only behind the rigs\' door, never deleted; no ?scenery= in the game', 'getItem(WIP_KEY) x' + wipReads);
  check(has(APsrc, 'scenery: WB.SCN ? { island: WB.SCN.island, master: rec0,') && !has(APsrc, 'clear the saved premises (the map') && !has(APsrc, "flSelect(body, 'scenery'"),
    '42 the scenery editor gets the versions (master = what the page composed); the WORLD panel neither picks a scenery nor deletes the editor\'s copy');
  { const M = new Map(), S = { getItem: k => (M.has(k) ? M.get(k) : null), setItem: (k, v) => { M.set(k, String(v)); }, removeItem: k => { M.delete(k); }, key: i => Array.from(M.keys())[i] || null, get length() { return M.size; } };
    const base = fs.readFileSync(path.join(TOOLS, 'fixtures', 'scenery_user_jolene_rev23.json'), 'utf8');
    const named = nm => { const o = JSON.parse(base); o.name = nm; (o.premises || o).name = nm; return JSON.stringify(o); };
    const mineT = named('my edits 38'), verT = named('version 38'), VS = [{ id: 'v38', name: 'Version 38', file: 'v38.json' }];
    S.setItem('K38', mineT);
    let sel = null; const rows38 = Object.assign({}, rows, { select: (h, t, opts, g, set) => { if (t === 'load a version') sel = { opts: opts.map(o => o[0]), set }; } });
    const ed38 = UI.mount(new El('div'), { THREE: null, world: synth, R: makeR(), rows: rows38, els: { chk: null, plaque: null, strip: new El('div') }, viewEl: new El('div'), storage: S, wipKey: 'K38', fresh: true, record: base, camera: () => null, redraw: noop,
      scenery: { island: 'jolene', master: base, versions: () => VS, versionText: v => (v.id === 'v38' ? verT : null), prep: t => t } });
    ed38.setSection('file');
    check(sel && ['master', 'wip', 'v:v38'].every(k => sel.opts.indexOf(k) >= 0), '42 FILE > load a version: master, my edits (the last autosave), the named versions', JSON.stringify(sel && sel.opts));
    const kept = () => Array.from(M.keys()).filter(k => k.indexOf('flydiy.premises.slot.my edits before ') === 0);
    ed38.cmd('saveNow'); ed38.cmd('saveNow');
    check(kept().length === 1 && S.getItem(kept()[0]) === mineT && S.getItem('K38') !== mineT, '42 opened on master, the first autosave keeps the last edits as a slot (once) before it writes', JSON.stringify(kept()));
    const nameOf = () => { const r = ed38.record(); return r && r.name; };
    if (sel) { sel.set('v:v38'); const v1 = nameOf(); sel.set('master'); const m1 = nameOf(); sel.set('wip'); const w1 = PG.unwrap(S.getItem('K38')).rec.name;
      check(v1 === 'version 38' && m1 !== 'version 38' && nameOf() === w1, '42 each loads: the version, master, the last autosave', [v1, m1, nameOf(), w1].join(' / ')); }
    ed38.close(); }
}
// 43 THE STAND'S PAD (STAND-PAD, the user 13 Nov: a pad setting on every stand, automatic only over 2 %): the stand's inspector
//    carries the pad row (auto / never / always at a size, and what the composed field did); a stand edit is a GROUND edit
//    when a pad was there, its setting changed, a forced pad moves, or the new place is steeper than the pad's grade - else it
//    stays G1400's groundless edit (no patch re-sample)
check(/standPadRows\(insp, e, id, ed\);/.test(UI_SRC) && /rows\.select\(p, 'pad under the stand', \[\['auto'/.test(UI_SRC) && /x\.stand\.pad = 'off'/.test(UI_SRC), '43 the stand\'s inspector has its pad row: automatic / never / always at a size');
check(/if \(layer === 'runways' && JSON\.stringify\(a\.stand\) !== JSON\.stringify\(b\.stand\) && standMovesGround\(a, b\)\) return undefined;/.test(UI_SRC)
  && /if \(s && s\.standPad\) return true;/.test(UI_SRC) && /return !\(g <= D\.grade\);/.test(UI_SRC), '43 a stand edit that makes, moves or drops a pad re-samples the ground; any other stays groundless (G1400)');
// 44 NO STRIP LIMIT BLOCKS (WS-145, the user 1 Dec: "restrictions on length, slope, width are useless and should never be
//    blocking"): the runway tool's two clicks 80 m apart draw the strip; set to 4 m wide and 25 % of slope the record keeps
//    every number as given, the checks WARN (short, narrow, steep) and refuse nothing; saved and loaded back, the same numbers;
//    an end dragged and the inspector's rows hold no floor (the thumbs from 10 m and 1 m, typed values kept)
{
  ed.select(null); ed.cmd('tool', { name: 'runway' });
  const n0 = ed.record().layers.runways.length;
  ed.cmd('point', { x: 7000, z: 7400 }); ed.cmd('point', { x: 7080, z: 7400 });
  const L44 = ed.record().layers.runways, w44 = L44.length === n0 + 1 ? L44[L44.length - 1] : null;
  check(!!w44 && Math.abs(w44.len - 80) < 1e-6, '44 the runway tool draws an 80 m strip (no 150 m floor)', w44 ? w44.len + ' m' : 'refused: ' + L44.length + ' strips');
  if (w44) {
    ed.cmd('set', { id: w44.id, patch: { wid: 4, slope: 0.25, profile: null } });
    const w = ed.record().layers.runways.find(r => r.id === w44.id);
    check(w.len === 80 && w.wid === 4 && w.slope === 0.25, '44 set to 4 m wide and 25 %: the record keeps 80 m x 4 m at 25 % exactly', JSON.stringify([w.len, w.wid, w.slope]));
    const iss = PG.issues(ed.record()).filter(t => t.indexOf(w44.id + ':') >= 0), wrn = PG.warnings(ed.record()).filter(t => t.indexOf(w44.id + ':') >= 0);
    check(iss.length === 0 && wrn.some(t => /80 m long/.test(t)) && wrn.some(t => /4\.0 m wide/.test(t)) && wrn.some(t => /25\.0 %/.test(t)), '44 the checks warn (short, narrow, steep) and refuse nothing', 'issues ' + JSON.stringify(iss) + ' warnings ' + wrn.length);
    const back = PG.unwrap(PG.envelope('ws145', ed.record(), null, null)).rec.layers.runways.find(r => r.id === w44.id);
    check(back && back.len === 80 && back.wid === 4 && back.slope === 0.25, '44 saved and loaded back: 80 m x 4 m at 25 %');
    let O44 = null; try { O44 = PG.compose(ed.record(), synth, { raster: false }); } catch (e) { O44 = null; }
    check(!!O44 && O44.runways.some(r => r.id === w44.id && r.len === 80 && r.wid === 4), '44 it composes - a strip of the world at the given size');
  }
  check(/if \(len >= 1\) \{ e\.c = \[/.test(UI_SRC) && !/len >= 150/.test(UI_SRC) && /rows\.slider\(insp, 'length \(m\)', 10, 3000/.test(UI_SRC) && /rows\.slider\(insp, 'width \(m\)', 1, 300/.test(UI_SRC),
    '44 an end dragged keeps any length; the length and width rows have no floor (the thumbs from 10 m and 1 m)');
  ed.cmd('tool', { name: 'select' });
}
// 5 NAMES
check(/rows\.section\(insp, 'THE SCENERY'\)/.test(UI_SRC) && !/rows\.section\(insp, 'THE PREMISES'\)/.test(UI_SRC), '5 the editor names its record the scenery');
const APP = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'app.js'), 'utf8');
check(/t\.textContent = 'scenery editor'/.test(APP) && /'open the scenery editor'/.test(APP) && /flRow\(body, 'the world editor \(F9\)'\)/.test(APP), '5 the game names the scenery editor and the world editor (F9)');

if (fail.length) { for (const f of fail) console.log('  ! ' + f); console.log('GATE SCENERYED: FAIL (' + fail.length + ')'); process.exit(1); }
console.log('  ' + checks + ' checks');
console.log('GATE SCENERYED: PASS');
