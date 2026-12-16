#!/usr/bin/env node
// _nocones_check.js - GATE NOCONES (WS-171 reopened, World, 7 Dec 2026): THE GAME NEVER DRAWS THE CONE TREES.
//
// Why: the user, 3 Dec and again 7 Dec (build 9956cc041338, the medium computer, sid 20261206T222538-htsl): black polygonal
// trees, "a big nono", "never those polygonal trees, ever". They were not the impostors (WS-171's hold had hidden the two
// empty sheets right) but the tree FILL's stand-ins: the 5-sided open cones and the icosahedra (render_world.js coneF / blobF,
// a flat lambert, 'forest / near trees / canopies (analytic, far)'), which the fill builds from while the tree maps are still
// out. The fill's replant-on-settle hook was registered behind `if (!treesSettled())`, read one build yield ('fill ring')
// after setShapes(): their maps landed inside that yield (240.7 s, the cone bake at 240.6 s), the hook was skipped and the
// fill drew cones for the whole session. Now the hook is always there, and in the browser no cone is ever walked or planted.
//
//   STATIC (node, ~0 s)
//     1 the fill's settle hook is unconditional and replants only while the fill holds no real trees (no `if (!treesSettled())`
//       in front of it), logging a 'tree' event for the flight log
//     2 the fill's walk refuses the cones in the browser (HOSTB && !SHAPE.real: nothing walked, counted)
//     3 the woodland's cone side is refused in the browser (null, as an empty side), counted
//     4 the only `if (!treesSettled())` hook left is the woodland's, straight after its plantWoodland() (no yield between)
//     5 TREE_FILL.coneStat() reports real / fillSkips / woodSkips / drawn (the scene's visible meshes on the cone materials)
//   THE PAGE (the battery's own headless Chrome via page_rig, the served index.html; SKIP without Chrome; CPU token, as the
//   other page gates)
//     THE USER'S PATH, FORCED: an init script holds window.treeMapsReady's promise IN THE PAGE until the fill section stands,
//     samples its cones for 3 s, then lets the maps go by itself (the loader waits for the maps, and its watchdog fails after
//     30 s of nothing landed, so the gate cannot hold them from outside); the maps so land INSIDE the build, after the fill.
//     6 (info) the GL the rig got
//     7 the hold took: the fill section stood with no real trees while the maps were held (coneStat.real false), released
//       by 'the fill stood' (not the 20 s cap) - else the path is not under test
//     8 while the maps were held: NO cone drawn (coneStat.drawn 0 at every 100 ms sample)
//     9 the maps let go inside the build: the fill takes its real trees (coneStat.real true), still no cone drawn
//    10 the boot and fly(): flying, and still real, no cone drawn after the frames
//    11 no page exception from the load through the frames
//
//   node tools/_nocones_check.js [--q gfx=potato] [--frames 8] [--cap 1100] [--no-browser]
// Verdict contract: one final `GATE NOCONES: PASS|FAIL`, exit code to match.
'use strict';
const fs = require('fs'), path = require('path');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] != null ? argv[i + 1] : d; };
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fails++; };
const done = () => { console.log('GATE NOCONES: ' + (fails ? 'FAIL' : 'PASS')); process.exit(fails ? 1 : 0); };

// ---- STATIC
const RW = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'render_world.js'), 'utf8');
const hook = 'treeSettle().then(() => afterBuild(() => { if (!SHAPE.real && setShapes()) { evictAll(); treeRecEvent(';
const hi = RW.indexOf(hook), before = hi > 0 ? RW.slice(Math.max(0, RW.lastIndexOf('\n', hi - 2) - 200), hi) : '';
ok(hi > 0 && !/if \(!treesSettled\(\)\)\s*$/.test(before) && RW.indexOf('if (setShapes()) evictAll(); })).catch') < 0,
  '1 the fill\'s settle hook is always registered, replants only while the fill has no real trees, logs a \'tree\' event');
const wk = RW.indexOf('function walk(cx, cz, recs, g0, g1, part) {');
ok(wk > 0 && /^\s*\/\/[^\n]*\n(\s*\/\/[^\n]*\n)*\s*if \(HOSTB && !SHAPE\.real\) \{ STAT\.coneSkips = \(STAT\.coneSkips \|\| 0\) \+ 1; return; \}/.test(RW.slice(wk + 45, wk + 700)),
  '2 the fill\'s walk refuses the cones in the browser (HOSTB && !SHAPE.real: nothing walked, counted)');
ok(/if \(!P\) \{\s*\/\/ the cone\s*\n(\s*\/\/[^\n]*\n)*\s*if \(HOSTB\) \{ woodConeSkips\+\+; return null; \}/.test(RW),
  '3 the woodland\'s cone side is refused in the browser (null, counted)');
const gates = [...RW.matchAll(/if \(!treesSettled\(\)\)/g)].map(m => m.index);
ok(gates.length === 1 && /plantWoodland\(\);\s*\n(\s*\/\/[^\n]*\n)*\s*$/.test(RW.slice(gates[0] - 700, gates[0])),
  '4 the only `if (!treesSettled())` hook left is the woodland\'s, straight after its plantWoodland() (' + gates.length + ' found)');
ok(/coneStat: \(\) => \{[\s\S]{0,700}?return \{ real: SHAPE\.real, host: HOSTB, fillSkips: STAT\.coneSkips \|\| 0, woodSkips: woodConeSkips, drawn \};/.test(RW)
  && RW.indexOf("indexOf('forest / near trees / canopies (analytic') === 0") > 0,
  '5 TREE_FILL.coneStat() reports real, fillSkips, woodSkips and drawn (the visible meshes on the cone materials)');
// 5b THE THREE TIMINGS, on the hook's own line (cut from render_world.js and run with stubs): the build's 'fill shapes' step
// (setShapes), its one yield ('fill ring'), the hook's registration after it; the settle lands BEFORE the step, INSIDE the
// yield (the user's run) or AFTER the registration. The fill must end on its real trees in all three. The old line (the
// control) must fail INSIDE - else this row cannot see the bug.
const OLD = 'if (!treesSettled())\n        treeSettle().then(() => afterBuild(() => { if (setShapes()) evictAll(); })).catch(() => {});';
const lineOf = src => { const i = src.indexOf(hook); if (i < 0) return null; const j = src.indexOf('.catch(() => {});', i); return j < 0 ? null : src.slice(i, j + 17); };
const timing = async (stmt, when) => {
  let settled = false, res = null; const pr = new Promise(r => { res = r; });
  const S = { real: false }, ev = [];
  const setShapes = () => { S.real = settled; return S.real; };
  const tick = () => new Promise(r => setImmediate(r));   // a build step's end: a task boundary (the microtasks run)
  const land = () => { settled = true; res(); };
  const run = new Function('treesSettled', 'treeSettle', 'afterBuild', 'setShapes', 'evictAll', 'SHAPE', 'treeRecEvent', stmt);
  if (when === 'before') { land(); await tick(); }
  setShapes();                                            // yield 'fill shapes'; setShapes()
  if (when === 'inside') { land(); }
  await tick();                                           // yield 'fill ring' (the slice ends here on a slow box)
  run(() => settled, () => pr, fn => fn(), setShapes, () => ev.push('evict'), S, t => ev.push(t));
  if (when === 'after') land();
  await tick(); await tick();
  return S.real;
};
(async () => {
  const NEW = lineOf(RW), R = {}, C = {};
  if (!NEW) { ok(false, '5b the hook\'s line not found'); }
  else {
    for (const w of ['before', 'inside', 'after']) { R[w] = await timing(NEW, w); C[w] = await timing(OLD, w); }
    ok(R.before && R.inside && R.after && C.before && !C.inside && C.after,
      '5b the settle before / inside / after the build\'s fill yield: the fill ends on real trees in all three (' + JSON.stringify(R)
      + '); the old line, the control, fails inside only (' + JSON.stringify(C) + ')');
  }
  if (argv.includes('--no-browser')) { console.log('  skip the page (--no-browser)'); done(); }
  page();
})();

// ---- THE PAGE: the user's path, forced (the maps held until the gate lets them go)
// The loader waits for the maps (the fill's prewarm reads TREE_STATE 'pending' and the boot's watchdog fails after 30 s of
// nothing landed), so the hold lives IN the page: hold the maps until the fill section stands (TREE_FILL), sample its cones
// for 3 s, then let go by itself (and at 20 s whatever happens); the record waits in window.__NC_REC for the gate
const INIT = "(() => { const R = window.__NC_REC = { held: 0, samples: 0, worst: -1, first: null, last: null, released: null }; let t0 = 0, seen = 0;"
  + " const st = () => { const T = window.TREE_FILL; return T && T.coneStat ? T.coneStat() : null; };"
  + " const go = why => { if (window.__NC_GO) return; R.released = why + ' at ' + Math.round(performance.now() - t0) + ' ms'; window.__NC_GO = true; };"
  + " const tk = setInterval(() => { if (window.__NC_GO || !t0) return; const c = st(); if (c) { R.samples++; R.worst = Math.max(R.worst, c.drawn); if (!R.first) R.first = c; R.last = c; if (!seen) seen = performance.now(); }"
  + " if (seen && performance.now() - seen > 3000) go('the fill stood 3 s'); else if (performance.now() - t0 > 20000) go('the 20 s cap'); }, 100);"
  // the wrap goes in the instant trees.js sets window.treeMapsReady (a setter, before any page script): battery 2
  // (7 Dec) wrapped it on a 1 ms timer and the game had already called the bare one - held 1, samples 0
  + " let cur; Object.defineProperty(window, 'treeMapsReady', { configurable: true, get: () => cur, set: f => {"
  + " if (typeof f !== 'function' || f.__nc) { cur = f; return; }"
  + " const w = function () { if (!t0) t0 = performance.now(); R.calls = (R.calls || 0) + 1; const p = f.apply(this, arguments); return new Promise(res => { const k = setInterval(() => { if (window.__NC_GO) { clearInterval(k); res(); } }, 50); }).then(() => p); };"
  + " w.__nc = true; cur = w; R.held++; } }); })()";
async function page() {
  const P = require('./page_rig.js');
  const N = +opt('frames', 8), cap = +opt('cap', 1100), q = opt('q', 'gfx=potato'), T0 = Date.now();
  let rig = null;
  try {
    rig = await P.start({ needGpu: false, q, cap, size: '960x540', name: 'nocones', init: INIT,
      log: t => console.log('  .    ' + String(t).slice(0, 220)) });
  } catch (e) {
    if (/no Chrome found/.test(String(e && e.message))) { console.log('  SKIP the page: ' + e.message); done(); return; }
    ok(false, '6-10 the boot: ' + String(e && e.message || e).slice(0, 300)); done(); return;
  }
  try {
    console.log('  .    gl ' + rig.gpu + ' (info: the rig runs the battery\'s own headless Chrome)');
    const cs = () => rig.J("(() => { const T = window.TREE_FILL; return T && T.coneStat ? T.coneStat() : null; })()");
    // the world (and its wait on the maps) is built only after Go: battery 3 (8 Dec) read the record at the boot's end,
    // before any world existed (held 1, samples 0) - so fly first, then read what the hold saw
    let flew = true;
    try { await rig.fly(); } catch (e) { flew = false; ok(false, '10 the boot and fly(): ' + String(e && e.message || e).slice(0, 300) + ' - ' + JSON.stringify(await rig.why()).slice(0, 600)); }
    let R = await rig.J('window.__NC_REC || null');
    for (let i = 0; i < 60 && R && !R.released; i++) { await rig.frames(1); R = await rig.J('window.__NC_REC || null'); }
    ok(!!R && R.held > 0 && R.samples > 0 && R.first && R.first.real === false && R.first.host === true && /the fill stood/.test(R.released || ''),
      '7 the hold took: the fill section stood with no real trees while the maps were held (' + JSON.stringify(R) + ')');
    ok(!!R && R.samples > 0 && R.worst === 0, '8 while the maps were held: no cone drawn (the most at any of ' + (R && R.samples) + ' samples: ' + (R && R.worst) + ')');
    let s = null, real = false, k = 0;
    for (; k < 120 && !real; k++) { await rig.frames(1); s = await cs(); real = !!(s && s.real); }
    ok(real && s.drawn === 0, '9 the maps let go inside the build: the fill took its real trees (' + k + ' frame calls after the release), no cone drawn (' + JSON.stringify(s) + ')');
    // info (A0 7 Dec): the sheets by layer - which species each layer is, and its read-back (the user's layers 33 and 57 read
    // EMPTY, drawn 0.46 % / mean byte 49.6, the same on all 5 tries)
    for (let i = 0; i < 20; i++) await rig.frames(1);   // the async read-backs land a few frames after the bakes
    const sheets = await rig.J("(() => { const W = window.WORLD; if (!W || !W.treeAtlases) return null; return W.treeAtlases().filter(a => a && a.layer >= 0).map(a => ({ l: a.layer, k: a.key || 'cone', s: a.series || '', c: a.check ? [+(a.check.cover * 100).toFixed(2), +a.check.mean.toFixed(1)] : null })).sort((x, y) => x.l - y.l); })()");
    if (sheets) { console.log('  info the sheets by layer (' + sheets.length + '): ' + sheets.map(a => a.l + ' ' + a.k + '/' + a.s + (a.c ? ' ' + a.c[0] + '%,' + a.c[1] : '')).join('; '));
      const bad = sheets.filter(a => a.c && (a.c[0] < 0.5 || a.c[1] < 8)); console.log('  info bad sheets here: ' + (bad.length ? bad.map(a => a.l + ' ' + a.k + '/' + a.s + ' ' + a.c[0] + '%,' + a.c[1]).join('; ') : 'none')); }
    if (flew) {
      for (let i = 0; i < N; i++) await rig.frames(1);
      s = await cs();
      ok(!!s && s.real && s.drawn === 0, '10 the boot and fly(): flying, the fill on its real trees, no cone drawn (' + JSON.stringify(s) + ')');
    }
    const exc = rig.errors.filter(t => /^EXC /.test(t)), err = rig.errors.filter(t => /^ERR /.test(t));
    ok(exc.length === 0, '11 no page exception from the load through the frames (' + exc.length + (exc.length ? ': ' + exc[0].slice(0, 260) : '') + ')');
    if (err.length) console.log('  info ' + err.length + ' console error line(s), not judged; first: ' + err[0].slice(0, 200));
  } catch (e) {
    ok(false, 'the page run threw: ' + String(e && e.stack || e).slice(0, 400));
  } finally {
    try { await rig.close(); } catch (e) {}
  }
  console.log('  .    ' + Math.round((Date.now() - T0) / 1000) + ' s');
  done();
}
