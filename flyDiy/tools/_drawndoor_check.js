// GATE DRAWNDOOR — THE DRAWN DOORS, step 1 (25 Dec; plans/DRAWN-DOORS-STUDY.md; the user: "Shut doors first, allow
// crossing a frame, yes keep the one now, like we do for drawn windows")
//
//   node tools/_drawndoor_check.js            -> "GATE DRAWNDOOR: PASS|FAIL"
//   node tools/_drawndoor_check.js --selftest -> prove every check can go red
//
// 1 ABSENT    no saved aeroplane carries a drawn door: no listed plane's card (every row a player can see, and every
//             card under builds/) has a dd* key, its spec has no `drawnDoors`, its sheet no door-tagged face and its
//             door records no drawn one - so nothing a player owns moves (the sheets themselves: GATE KNIFE's corpus).
// 2 SEAM      a drawn door on a metal cabin (the 172) and a fabric one (the Cub, its pilot glass a panel), each with a
//             window inside: one closed seam loop a flank, the sheet watertight (no edge owned three times), the
//             panel KEPT as skin, flush (its faces tagged with the door, none knife-marked), the seal strip drawn on it,
//             the window cut into the door's own panel.
// 3 RECORDS   each drawn door reports its four runs on both flanks (CAGE2.cageDoorEdges, what the hinge layer and
//             the handle read), and the handle stands on the door's own panel, under its window.
// 4 REFUSAL   a door drawn over band glass is refused with its reason (never cut), and the lattice door stays.
// 5 OVER      a door drawn over the pilot's lattice door switches it off (as a drawn window turns its band to skin).
'use strict';
const path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, '..'), T = __dirname;
const SELFTEST = process.argv.includes('--selftest');

// --struct <card> <over-json>: THE STRUCTURE the drawing layers stand (a child process: the real three, the page's
// chain - _scene_headless - never mixed with the stub this gate's sheets load): the lift struts' pins and tips, the
// gear's contacts, the wing's anchor, in cage metres to the micron
if (process.argv.includes('--struct')) {
  const i = process.argv.indexOf('--struct'), file = process.argv[i + 1], over = JSON.parse(process.argv[i + 2] || '{}');
  const SH = require(path.join(T, '_scene_headless.js'));
  const S = SH.sceneBuild(JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8')), { over });
  const r6 = v => Array.isArray(v) ? v.map(r6) : typeof v === 'number' ? +v.toFixed(6) : v;
  const Wg = S.W || {}, WG = Wg.CAGE_WING || {}, GR = Wg.CAGE_GEAR || {};
  const out = { struts: (WG.struts || []).map(m => r6([m.pin, m.tip])), strutPil: WG.strutPil || null,
                gear: (GR.contacts || []).map(c => r6(c.p || null)), anchor: WG.anchor ? r6([WG.anchor.zCab, WG.anchor.yAnchor, WG.anchor.dx, WG.anchor.dy]) : null,
                errors: (S.errors || []).length };
  process.stdout.write('STRUCT ' + JSON.stringify(out) + '\n');
  process.exit(0);
}

function loadPanel() {
  const CORE = require(path.join(T, 'flight_core.js'));
  for (const k of Object.keys(CORE)) global[k] = CORE[k];
  const noop = function () { return this; };
  class Obj { constructor() { this.children = []; this.position = { set: noop }; this.rotation = {}; this.scale = { set: noop, setScalar: noop }; }
    add() { return this; } remove() {} traverse() {} }
  global.THREE = new Proxy({}, { get: (t, k) => k === 'Vector3' ? function () { return { set: noop, x: 0, y: 0, z: 0 }; } : class extends Obj {} });
  global.window = { THREE: global.THREE };
  for (const f of ['_cage_parts.js', '_cage_page5.js', '_cage_gen.js', '_knife_gen.js']) require(path.join(T, f));
  return global.window;
}
const W = loadPanel();
const G = require(path.join(T, '_cage_gen.js'));
const SITE = require(path.join(T, '_fit_site.js'));
const BASE = Object.assign({}, G.CAGE_PARAMS, (W.CAGE_PAGE && W.CAGE_PAGE.defaults) || {});
const card = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const pOf = (f, over) => Object.assign({}, BASE, (card(f).spec || {}).cage || {}, over || {});
const sheet = P => G.cageSheet(Object.assign({}, P), { step: 'crease', level: 2 }).mesh;

// ---------------------------------------------------------------------------
// the cases
// ---------------------------------------------------------------------------
const C172 = 'builds/cessna172r_2026-11-08.json', CUB = 'builds/cub_2026-09-20_corrected.json';
const D172 = { dd1On: 1, dd1Z: 2.6, dd1Y: 0.17, dd1W: 1.02, dd1H: 1.58, dd1R: 0.08 };            // round its own pilot window
const DCUB = { dd1On: 1, dd1Z: 2.25, dd1Y: 0.02, dd1W: 0.82, dd1H: 1.5, dd1R: 0.07, winPilotPanel: 1,
               win6N: 1, win6Z: 2.25, win6Y: 0.45, win6W: 0.5, win6H: 0.4, win6R: 0.05 };
const DGLASS = { dd1On: 1, dd1Z: 2.25, dd1Y: 0.02, dd1W: 0.82, dd1H: 1.5, dd1R: 0.07 };              // the Cub's band glass left

// ---------------------------------------------------------------------------
// the checks: each a function of what was built, so the selftest can feed it a broken copy
// ---------------------------------------------------------------------------
function absentRows(cards) {
  const bad = [];
  for (const c of cards) {
    if (c.keys.length) bad.push(c.file + ' carries ' + c.keys.join(','));
    if (c.specHas) bad.push(c.file + ': its spec has drawnDoors');
    if (c.ddFaces) bad.push(c.file + ': ' + c.ddFaces + ' door-tagged faces on its sheet');
    if (c.drawnRecs) bad.push(c.file + ': ' + c.drawnRecs + ' drawn door records');
  }
  return bad;
}
function seamRows(name, m) {
  const bad = [];
  const loops = (m.knifeLoops || []).filter(l => l.door != null);
  for (const side of [1, -1]) if (loops.filter(l => l.side === side).length !== 1) bad.push(name + ': ' + loops.filter(l => l.side === side).length + ' seam loops on flank ' + side + ' (one wanted)');
  const E = new Map();
  for (const f of m.F) for (let i = 0; i < f.v.length; i++) { const a = f.v[i], b = f.v[(i + 1) % f.v.length], k = a < b ? a + '_' + b : b + '_' + a; E.set(k, (E.get(k) || 0) + 1); }
  let over = 0; for (const v of E.values()) if (v > 2) over++;
  if (over) bad.push(name + ': ' + over + ' edges owned three times (the seam is not watertight)');
  const panel = m.F.filter(f => f.dd != null && f.m !== 'drawnPane' && f.m !== 'reveal');
  if (panel.length < 20) bad.push(name + ': the panel is not kept (' + panel.length + ' door faces)');
  if (panel.some(f => f.knife)) bad.push(name + ': panel faces carry the knife mark (cut out as a pane, not kept as skin)');
  if (!m.F.some(f => f.m === 'doorSeal' && !f.knife)) bad.push(name + ': no seal strip drawn on the seam');
  if (!m.F.some(f => f.dd != null && f.m === 'drawnPane')) bad.push(name + ': the window is not cut into the door\'s panel');
  return bad;
}
function recordRows(name, m, ps) {
  const bad = [];
  const dr = G.cageDoorEdges(m).filter(r => r.drawn);
  if (dr.length !== 2) bad.push(name + ': ' + dr.length + ' drawn door records (two flanks wanted)');
  for (const r of dr) {
    for (const k of ['fwd', 'aft', 'top', 'bot']) if (!r[k] || !(r[k].pts || []).length) bad.push(name + ' ' + r.key + ': no ' + k + ' run');
    if (r.fwd && r.aft && !(r.fwd.A[2] > r.aft.A[2])) bad.push(name + ' ' + r.key + ': the forward run is not forward of the aft one');
    const s = SITE.doorHandleSite(r, { edge: 0, inset: 0.06 / ps, mesh: m, FS: ps });
    if (!s) bad.push(name + ' ' + r.key + ': no handle site');
    else {
      if (s.mat !== 'door') bad.push(name + ' ' + r.key + ': the handle is off the door (' + s.mat + ')');
      if (r.winLo != null && s.p[1] > r.winLo) bad.push(name + ' ' + r.key + ': the handle is on the window');
      if (r.fwd && r.aft && !(Math.abs(s.p[2] - r.aft.A[2]) < Math.abs(s.p[2] - r.fwd.A[2]))) bad.push(name + ' ' + r.key + ': the handle is on the hinge side');
    }
  }
  return bad;
}
function refusalRows(m) {
  const bad = [], R = m.doorsRefused || [];
  if (!R.some(r => r.door === 'd1' && r.why === 'glass')) bad.push('a door over the band glass is not refused');
  if ((m.knifeLoops || []).some(l => l.door != null)) bad.push('a refused door was cut');
  if (!G.cageDoorEdges(m).some(r => r.doorKey === 'pilot')) bad.push('a refused door switched the pilot\'s lattice door off');
  return bad;
}
function structRows(name, a, b) {
  const bad = [];
  if (!a || !b) return [name + ': the structure could not be read'];
  for (const k of ['struts', 'strutPil', 'gear', 'anchor'])
    if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) bad.push(name + ': the ' + k + ' moved with a drawn door');
  if (!(a.struts || []).length && name === '172') bad.push(name + ': no lift strut read (the instrument is blind)');
  return bad;
}
function overRows(name, m) {
  const bad = [];
  if (G.cageDoorEdges(m).some(r => r.doorKey === 'pilot')) bad.push(name + ': the pilot\'s lattice door is still there under the drawn door');
  return bad;
}

// ---------------------------------------------------------------------------
// the run
// ---------------------------------------------------------------------------
function cardsToCheck() {
  const L = card('builds/lists/plane_lists.json').planes || [], files = new Set();
  for (const p of L) if (p && !p.deleted && p.file) files.add(p.file);
  const walk = d => { for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
    const r = d + '/' + e.name;
    if (e.isDirectory()) { if (!/^(lists|test_copies)$/.test(e.name)) walk(r); }
    else if (/\.json$/.test(e.name)) files.add(r);
  } };
  walk('builds');
  // (the 7 Dec STOL card stays out of every job, by the house rule: the gates run on the cloud workers too)
  return [...files].filter(f => fs.existsSync(path.join(ROOT, f)) && !/cessna_stol_2026-12-07\.json$/.test(f));
}
const fails = [];
const report = (what, bad) => { console.log((bad.length ? '  FAIL   ' : '  ok     ') + what + (bad.length ? ' — ' + bad.slice(0, 6).join('; ') + (bad.length > 6 ? ' (+' + (bad.length - 6) + ')' : '') : '')); if (bad.length) fails.push(what); };

// 1 ABSENT: the keys over every card; the spec, the sheet and the records over the listed planes (the ones a player sees)
const listed = new Set(((card('builds/lists/plane_lists.json').planes) || []).filter(p => p && !p.deleted && p.file).map(p => p.file));
const absent = [];
let nCards = 0, nSheets = 0;
for (const f of cardsToCheck()) {
  let c; try { c = card(f); } catch (e) { continue; }
  const cg = (c.spec || c).cage;
  if (!cg || typeof cg !== 'object') continue;
  nCards++;
  const keys = Object.keys(cg).filter(k => /^dd\d/.test(k));
  const row = { file: f, keys, specHas: false, ddFaces: 0, drawnRecs: 0 };
  if (listed.has(f)) {
    try {
      const P = Object.assign({}, BASE, cg);
      row.specHas = 'drawnDoors' in G.cageSpec(Object.assign({}, P));
      const m = sheet(P);
      row.ddFaces = m.F.filter(x => x.dd != null).length;
      row.drawnRecs = G.cageDoorEdges(m).filter(r => r.drawn).length;
      nSheets++;
    } catch (e) { /* a card the cage cannot build is other gates' business */ }
  }
  absent.push(row);
}
report('ABSENT: no saved aeroplane carries a drawn door (' + nCards + ' cards, ' + nSheets + ' listed sheets)', absentRows(absent));

const m172 = sheet(pOf(C172, D172)), mCub = sheet(pOf(CUB, DCUB)), mGlass = sheet(pOf(CUB, DGLASS));
const ps172 = pOf(C172).planeScale || 1, psCub = pOf(CUB).planeScale || 1;
report('SEAM: the 172 (metal), its own window in the door', seamRows('172', m172));
report('SEAM: the Cub (fabric), a window drawn in the door', seamRows('Cub', mCub));
report('RECORDS: four runs a flank, the handle on the panel (172)', recordRows('172', m172, ps172));
report('RECORDS: four runs a flank, the handle on the panel (Cub)', recordRows('Cub', mCub, psCub));
report('REFUSAL: a door over the band glass, named, not cut, the lattice door kept', refusalRows(mGlass));
// 6 STRUCTURE: the struts' feet, the gear, the wing's anchor equal to the micron with and without the drawn door
const { execFileSync } = require('child_process');
const structOf = (file, over) => { try { const o = execFileSync(process.execPath, [__filename, '--struct', file, JSON.stringify(over || {})], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] });
  const l = o.split('\n').find(x => x.startsWith('STRUCT ')); return l ? JSON.parse(l.slice(7)) : null; } catch (e) { return null; } };
const st172 = [structOf(C172, {}), structOf(C172, D172)];
const stCub = [structOf(CUB, { winPilotPanel: 1 }), structOf(CUB, DCUB)];
report('STRUCTURE: struts, gear and wing anchor unmoved by a drawn door (172)', structRows('172', st172[0], st172[1]));
report('STRUCTURE: struts, gear and wing anchor unmoved by a drawn door (Cub)', structRows('Cub', stCub[0], stCub[1]));
report('OVER: the pilot\'s lattice door switched off under a drawn one', overRows('172', m172).concat(overRows('Cub', mCub)));

if (SELFTEST) {
  const red = (what, bad) => { console.log('  selftest ' + what + ': ' + (bad.length ? 'red (ok)' : 'GREEN')); if (!bad.length) fails.push('selftest inert: ' + what); };
  const copy = m => Object.assign({}, m, { F: m.F.map(f => Object.assign({}, f)), knifeLoops: (m.knifeLoops || []).map(l => Object.assign({}, l)) });
  red('a saved card with a door key', absentRows([{ file: 'x.json', keys: ['dd1On'], specHas: false, ddFaces: 0, drawnRecs: 0 }]));
  red('the panel cut out as a pane', (() => { const c = copy(mCub); for (const f of c.F) if (f.dd != null) f.knife = 1; return seamRows('Cub', c); })());
  red('two seam loops on a flank', (() => { const c = copy(m172); c.knifeLoops.push(Object.assign({}, c.knifeLoops.find(l => l.door != null))); return seamRows('172', c); })());
  red('no window in the door', (() => { const c = copy(mCub); for (const f of c.F) if (f.dd != null && f.m === 'drawnPane') delete f.dd; return seamRows('Cub', c); })());
  red('no drawn door record', (() => { const c = copy(m172); c.knifeLoops = c.knifeLoops.filter(l => l.door == null); return recordRows('172', c, ps172); })());
  red('the handle with nowhere on the panel', (() => { const c = copy(m172); for (const f of c.F) delete f.dd; return recordRows('172', c, ps172); })());
  red('a door over the glass cut anyway', (() => { const c = copy(mGlass); c.doorsRefused = []; return refusalRows(c); })());
  red('the lattice door left under a drawn one', overRows('Cub', mGlass));
  red('a strut foot moved', (() => { const b = JSON.parse(JSON.stringify(stCub[1] || {})); if (b.struts && b.struts[0]) b.struts[0][0][2] += 0.05; else b.struts = [[[0, 0, 1], [0, 0, 0]]]; return structRows('Cub', stCub[0], b); })());
}
console.log('GATE DRAWNDOOR: ' + (fails.length ? 'FAIL' : 'PASS'));
process.exit(fails.length ? 1 : 0);
