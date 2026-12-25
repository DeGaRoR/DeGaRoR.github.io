#!/usr/bin/env node
// FLEET SCAN (PETREL-LS, 10 Nov 2026; a tool since 12 Nov): every build in the tree through the game's load path
// (LB.loadBuild -> buildGen -> genShakedown), one line each - mass, static margin, CG and neutral point, the tail's
// fitted taper and the post gap. Run it on the base tree and on the changed one, then diff: the fleet impact of a physics
// or join change, before it lands (FIT_AND_VALIDATE.md section 8; 43 builds, ~2 min a tree).
//
//   node tools/fleet_scan.js --json=<out.json> [--only=<substring>]   scan this tree (VALIDATED, builds/, builds/candidates/)
//   node tools/fleet_scan.js --diff=<base.json>,<new.json> [--sm=0.5]   the builds whose margin moved more than --sm points,
//                                                                       or whose mass moved more than 0.5 kg, or that fail
//   --full (PHYSICS TABLE, A0 for the user 24 Dec): also the stall (the shakedown's measured Vs), the climb rate at VClimb,
//     the best glide, and the CERTIFICATE (genCertAttach: limit / ultimate g, and what the card's spec.sizing added, kg) -
//     the certificate is ~10-60 s a build; --full-nocert leaves it out
//     and from the Performance page (66d genPerfCharts, sea level): the top speed (Vmax, level, full throttle) and the
//     best climb rate (roc at Vy) - a glider has neither
//   --diff=... --md [--trees=<baseRoot>,<newRoot>] [--notes=<file.json>]   with --trees, each moved build's CARD is read in
//     both trees and its changed settings listed (spec leaves; the sizing map as one 'sizing' word); --notes { "<build
//     path>": "what changed, in plain words" } fills the 'what changed' column first (tools/physics_table.sh runs it all)
//   --diff=... --md   the diff as a markdown table, one row per build that moved on ANY column (mass over 0.5 kg, margin
//     over --sm, the stall over 0.2 m/s, the climb over 0.1 m/s, the glide over 0.3, either load factor over 0.05 g,
//     the sizing's kg over 0.05), before -> after in every cell
//   --list[=<sel>] (A0 25 Dec: the table's fleet is the PLANE LIST, not the folders - an archived plane or a test copy is no
//     player's): the files of builds/lists/plane_lists.json's rows, each tree its own list. <sel> is a comma list: 'cls' = every
//     row that carries a cls (the Fleet's Real / Fantasy since the regroup, GATE PLANELISTS' CLS table: what a player sees -
//     the DEFAULT), a list's name = its rows, '!<list>' leaves that list's rows out (e.g. cls,!boatlab). Every scanned row
//     carries its cls / list. In --md a plane the new tree flies
//     with no sizing map reads 'not strengthened yet' (a stale map: 'not strengthened yet (map out of date)'), and the footer
//     names every such plane, moved or not
// A base tree: a clean worktree at the base commit (`git worktree add <dir> <commit>`), built (node tools/build.js), and
// this file copied in if it is not there yet.
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, ROOT = path.join(T, '..');
const args = process.argv.slice(2), opt = (k, d) => { const a = args.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const f2 = (v, d = 2) => (typeof v === 'number' && isFinite(v) ? v.toFixed(d) : '-');
if (opt('diff')) {
  const [a, b] = opt('diff').split(',').map(f => JSON.parse(fs.readFileSync(f, 'utf8')));
  const tol = +opt('sm', 0.5), rows = [];
  // (--full's columns, each with its own threshold; a column absent on both sides never moves)
  const MORE = [['Vs', 0.2, 'stall'], ['climb', 0.1, 'climb'], ['roc', 0.1, 'climb'], ['Vmax', 0.3, 'top speed'], ['LD', 0.3, 'glide'], ['lim', 0.05, 'cert'], ['ult', 0.05, 'cert'], ['sizeKg', 0.05, 'sizing'], ['keelS', 0.005, 'fin keel'], ['standY', 0.5, 'yields standing']];
  const moved = (x, y, c, t) => (typeof x[c] === 'number' || typeof y[c] === 'number') && !(Math.abs((y[c] || 0) - (x[c] || 0)) <= t);
  for (const k of new Set(Object.keys(a).concat(Object.keys(b)))) {
    const x = a[k] || {}, y = b[k] || {};
    const why = x.err !== y.err ? 'error: ' + (y.err || 'fixed (was ' + x.err + ')') : !a[k] ? 'new' : !b[k] ? 'gone'
      : Math.abs((y.sm || 0) - (x.sm || 0)) > tol ? 'margin' : Math.abs((y.mass || 0) - (x.mass || 0)) > 0.5 ? 'mass'
      : (MORE.find(([c, t]) => moved(x, y, c, t)) || [])[2] || null;
    if (why) rows.push([k, why, x, y]);
  }
  if (args.includes('--md')) {
    const ba = (x, y, c, d) => f2(x[c], d) === f2(y[c], d) ? f2(y[c], d) : f2(x[c], d) + ' -> ' + f2(y[c], d);
    // (what changed: the notes' plain words first, else the card's changed settings read in both trees)
    const NOTES = opt('notes') ? JSON.parse(fs.readFileSync(opt('notes'), 'utf8')) : {};
    const TREES = opt('trees') ? opt('trees').split(',') : null;
    const cardDiff = k => {
      if (!TREES) return '';
      const rd = r => { try { return JSON.parse(fs.readFileSync(path.join(r, k), 'utf8')); } catch (e) { return null; } };
      const A = rd(TREES[0]), B = rd(TREES[1]); if (!A && !B) return ''; if (!A) return 'new card'; if (!B) return 'card gone';
      const out = new Set();
      const walk = (a, b, p) => {
        if (/\.sizing$/.test(p)) { if (JSON.stringify(a) !== JSON.stringify(b)) out.add(a && b ? 'sizing re-cut' : b ? 'sizing added' : 'sizing removed'); return; }
        if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) { for (const q of new Set(Object.keys(a).concat(Object.keys(b)))) walk(a[q], b[q], p + '.' + q); }
        else if (JSON.stringify(a) !== JSON.stringify(b)) out.add(p.replace(/^\.spec\./, '').replace(/^cage\./, ''));
      };
      walk(A, B, ''); const L = [...out]; return L.length ? L.slice(0, 12).join(', ') + (L.length > 12 ? ' (+' + (L.length - 12) + ')' : '') : 'card unchanged (the physics moved)';
    };
    // (a note is the card's own change: it stands only when the card moved between the trees - tab3: PHYSICS vs finkeel-2 printed
    //  the gliders' design notes on cards finkeel never touched)
    const what = k => { const cd = cardDiff(k); return NOTES[k] && !/^card unchanged/.test(cd) ? NOTES[k] : (cd || NOTES[k] || ''); };
    // (A0 25 Dec: a plane the new tree flies without a map reads 'not strengthened yet'; a stale map flies unsized too)
    const unsz = o => !!o && (o.sizing === 'none' || o.sizing === 'STALE' || o.sizing === '-');
    const szCell = (x, y) => unsz(y) ? 'not strengthened yet' + (y.sizing === 'STALE' ? ' (map out of date)' : '') + (unsz(x) || typeof x.sizeKg !== 'number' ? '' : ' (was ' + f2(x.sizeKg, 2) + ')') : ba(x, y, 'sizeKg', 2);
    const st = o => !o || !o.stand ? '-' : o.stand.err ? 'ERR' : !o.stand.yields && !o.stand.breaks ? 'none' : o.stand.yields + ' yields' + (o.stand.breaks ? ', ' + o.stand.breaks + ' breaks' : '') + (o.stand.first ? ' (first ' + o.stand.first + ')' : '');
    const standCell = (x, y) => st(x) === st(y) ? st(y) : st(x) + ' -> ' + st(y);
    console.log('| build | why | mass kg | margin % MAC | stall m/s | best climb m/s | top speed m/s | best glide | cert limit / ult g | sizing kg | fin keel m2 / yaw stiffness | yields standing (12 s parked) | what changed |');
    console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
    for (const [k, why, x, y] of rows) console.log('| ' + k.replace(/^builds\//, '') + ' | ' + why + ' | ' + ba(x, y, 'mass', 1) + ' | ' + ba(x, y, 'sm', 1) +
      ' | ' + ba(x, y, 'Vs', 1) + ' | ' + ba(x, y, 'roc', 2) + ' | ' + ba(x, y, 'Vmax', 1) + ' | ' + ba(x, y, 'LD', 1) + ' | ' + ba(x, y, 'lim', 2) + ' / ' + ba(x, y, 'ult', 2) +
      ' | ' + szCell(x, y) + (y.err ? ' ' + y.err : '') + ' | ' + ba(x, y, 'keelS', 3) + ' / ' + ba(x, y, 'cnB', 3) + ' | ' + standCell(x, y) + ' | ' + String(what(k)).replace(/\|/g, '/') + ' |');
    console.log('\n' + rows.length + ' of ' + Object.keys(b).length + ' builds moved');
    { const U = Object.keys(b).filter(k => unsz(b[k])).sort(); if (U.length) console.log('Not strengthened yet (' + U.length + ' of ' + Object.keys(b).length + ', flown as drawn): ' + U.map(k => k.replace(/^builds\//, '') + (b[k].sizing === 'STALE' ? ' (map out of date)' : '')).join(', ') + '.'); }
    { const Y = Object.keys(b).filter(k => b[k] && b[k].stand && (b[k].stand.yields || b[k].stand.breaks)).sort(), N = Object.keys(b).filter(k => b[k] && b[k].stand).length;
      if (N) console.log('Yield while standing (12 s parked, damage on; ' + Y.length + ' of ' + N + '): ' + (Y.length ? Y.map(k => k.replace(/^builds\//, '') + ' ' + st(b[k]) + (a[k] && a[k].stand ? ' [before: ' + st(a[k]) + ']' : '')).join('; ') : 'none') + '.'); }
    // (FIN-KEEL: the release either flies keel tabs or it does not - said in one line, whichever)
    { const kN = o => Object.values(o).filter(r => r && r.keelS > 0).length, kA = kN(a), kB = kN(b);
      console.log(kA || kB ? 'Fin keel (WS-448): ' + kA + ' builds fly a keel tab before, ' + kB + ' after.' : 'Fin keel (WS-448): not in this release - no build flies a keel tab, before or after.'); }
    process.exit(0);
  }
  rows.sort((p, q) => Math.abs((q[3].sm || 0) - (q[2].sm || 0)) - Math.abs((p[3].sm || 0) - (p[2].sm || 0)));
  for (const [k, why, x, y] of rows) console.log(k.padEnd(56) + ' ' + why.padEnd(8) + ' SM ' + f2(x.sm, 1).padStart(6) + ' -> ' + f2(y.sm, 1).padStart(6) +
    '  mass ' + f2(x.mass, 1) + ' -> ' + f2(y.mass, 1) + (y.err ? '  ' + y.err : ''));
  console.log(rows.length + ' of ' + Object.keys(b).length + ' builds moved (margin over ' + tol + ' pt, mass over 0.5 kg, or an error)');
  process.exit(0);
}
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const ls = d => fs.existsSync(path.join(ROOT, d)) ? fs.readdirSync(path.join(ROOT, d)).filter(f => f.endsWith('.json')).map(f => d + '/' + f) : [];
let files = [...new Set([...Object.values(LB.VALIDATED || {}).map(v => v.build).filter(Boolean), ...ls('builds'), ...ls('builds/candidates'),
  ...(args.includes('--full') || args.includes('--full-nocert') ? ls('builds/player') : [])])];   // (--full: the player cards too - the fleet cut sizes them)
const LISTARG = args.find(x => x === '--list' || x.startsWith('--list='));
const LISTOF = {};
if (LISTARG) {   // (the plane list's files, this tree's own list)
  const sel = (LISTARG.includes('=') ? LISTARG.split('=')[1] : 'cls').split(','), want = sel.filter(w => w[0] !== '!'), not = sel.filter(w => w[0] === '!').map(w => w.slice(1));
  const PL = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8'));
  for (const r of (PL.planes || [])) if (r && r.file && !r.deleted && ((want.includes('cls') && r.cls) || want.includes(r.list)) && !not.includes(r.list) && !(r.file in LISTOF))
    LISTOF[r.file] = (r.cls ? r.cls + ' / ' : '') + r.list;
  console.log('fleet: the plane list, ' + sel.join(',') + ': ' + Object.keys(LISTOF).length + ' files (' + ['real', 'fantasy'].map(c => c + ' ' + Object.values(LISTOF).filter(v => v.startsWith(c + ' ')).length).join(', ') + ')');
  files = Object.keys(LISTOF);
}
if (opt('only')) files = files.filter(f => f.includes(opt('only')));
function standOf(def0) {
  const def = Object.assign({}, def0, { params: Object.assign({}, def0.params, { damage: true }) });
  const W0 = C.makeWorld(0, {}), strip = W0.aerodromes.find(a => a.id === 'HOME') || W0.aerodromes[0];
  const W = Object.assign({}, W0, { terrainH: () => 0, obstacles: C.OBSTACLES.make(), trees: [], treesNear: (x, z, q) => { q.length = 0; return q; }, treeHits: C.TREE_HITS.make() });
  let s = C.makeSim(def, W), water = false; s.reset(0);
  if (s.hydro) { water = true; const WS = C.makeWorld(); s = C.makeSim(def, WS); s.reset(0); C.placeAtAerodrome(s, WS.aerodromes.find(a => a.id === 'SEA')); }
  else C.placeAtAerodrome(s, Object.assign({}, strip, { elev: 0, spawnElev: 0 }));
  for (let f = 0; f < 120; f++) s.step(1 / 60);
  const y2 = s.damage().yields;
  for (let f = 0; f < 600; f++) s.step(1 / 60);
  const X = s.damage(), fy = X.firstYield, b = fy ? s.beams[fy.beam] : null;
  return { yields: X.yields, breaks: X.breaks, settle: y2, water, first: fy ? (fy.cls || (b && (b.tag || b.part)) || 'member') + ' at ' + (+fy.t).toFixed(2) + ' s' : null };
}
const out = {}, t0 = Date.now(), FULL = args.includes('--full') || args.includes('--full-nocert'), CERT = args.includes('--full');
for (const f of files) {
  try {
    const S = LB.loadBuild(f).spec, def = C.buildGen(S), sh = C.genShakedown(def, { slim: true }), t = S.tail || {};
    out[f] = { mass: def.nodes.reduce((a, n) => a + n.m, 0), sm: sh.staticMargin * 100, cgX: sh.cgX, npX: sh.npX,
               vTaper: t.vTaper, hTaper: t.hTaper, postGap: S.fuselage && S.fuselage.postGap };
    if (FULL) {   // (--full: the stall, the climb, the glide, the certificate)
      const o = out[f]; o.Vs = sh.Vs; o.climb = sh.climbRate; o.LD = sh.LDbest;
      // (FIN-KEEL, WS-448: the keel tab's area flown under the post - its own fin strip, part 'keel' - and the measured yaw stiffness)
      o.keelS = (def.strips || []).filter(st => st && st.part === 'keel').reduce((p, st) => p + (+st.area || 0), 0); o.cnB = sh.cnBeta;
      if (typeof C.genPerfCharts === 'function') { try { const PM = (C.genPerfCharts(def) || {}).marks || {}; o.Vmax = PM.Vmax; o.roc = PM.Vmax != null ? PM.roc : null; /* no top speed = the thrust never meets the drag (a glider, or a dummy engine): its 'best climb' is a sink, left out */ } catch (e) { o.perfErr = String(e.message).slice(0, 80); } }
      if (CERT && typeof C.genCertAttach === 'function') { const CC = C.genCertAttach(def); if (CC) { o.lim = +CC.limit; o.ult = +CC.ult; } }
      // (A0 25 Dec, the noon decision: DOES IT YIELD STANDING? the user's Twin Otter v2 does. Parked 12 s on flat ground (a float
      //  plane on the sea lane), damage ON (the game's GEN_DAMAGE_DEFAULT), the certificate the game flies: _dmg_members_check's
      //  PARKED rule (7.), the settling's first 2 s counted too - a yield there is the bug the user sees)
      if (!args.includes('--no-stand')) { try { o.stand = standOf(def); } catch (e) { o.stand = { err: String(e.message).slice(0, 80) }; } o.standY = o.stand.yields; }
      const Z = def.parts && def.parts.sizing; if (Z) { o.sizeKg = Z.kg ? (Z.kg.total != null ? +Z.kg.total : Object.entries(Z.kg).reduce((p, [k, q]) => p + (k === 'total' ? 0 : +q || 0), 0)) : 0;   /* (gliders-sz1: the parts AND the total were summed - 3.43 kg for the Archaeopteryx's 1.72) */ o.sizing = Z.applied ? 'applied' : Z.stale ? 'STALE' : '-'; }
    }
    const o = out[f];
    if (LISTOF[f]) o.list = LISTOF[f];
    if (FULL && !o.sizing) o.sizing = 'none';
    console.log(f.padEnd(56) + ' ' + f2(o.mass, 1).padStart(7) + ' kg  SM ' + f2(o.sm, 1).padStart(6) + '  cg ' + f2(o.cgX, 3) + ' np ' + f2(o.npX, 3) +
                '  vTaper ' + f2(o.vTaper) + ' hTaper ' + f2(o.hTaper) + ' postGap ' + f2(o.postGap) +
                (FULL ? '  Vs ' + f2(o.Vs, 1) + ' climb ' + f2(o.climb) + ' roc ' + f2(o.roc) + ' Vmax ' + f2(o.Vmax, 1) + ' L/D ' + f2(o.LD, 1) + ' cert ' + f2(o.lim) + ' / ' + f2(o.ult) + (o.sizing ? ' sizing ' + o.sizing + ' ' + f2(o.sizeKg) + ' kg' : '') + (o.stand ? ' stand ' + (o.stand.err ? 'ERR ' + o.stand.err : o.stand.yields + 'y/' + o.stand.breaks + 'b' + (o.stand.first ? ' first ' + o.stand.first : '')) : '') : ''));
  } catch (e) { out[f] = { err: String(e.message).slice(0, 120) }; console.log(f.padEnd(56) + ' ERR ' + out[f].err); }
}
if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify(out, null, 1));
console.log(files.length + ' builds in ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s');
