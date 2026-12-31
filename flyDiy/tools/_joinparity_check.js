#!/usr/bin/env node
// GATE JOINPARITY (G1985-G1989, JOIN-PARITY) - NODE FLIES THE GAME'S AEROPLANE.
//
// DMG-D4b (the Deform Coordinator, 5 Oct) found the page and node building DIFFERENT structures from the same saved
// file: the game runs a load chain over every build it opens (garage.js loadSpec -> the editor's layers -> the join ->
// the energy layer's write-back) and node's loaders ran buildGen on the file as written. The metal Cessna's engine sat
// 65 cm apart (spec.engines[0].x, the drawn flange G445.1 measures), the Cub's nose tank was 45 L in node and shaped to
// its bay and the pilot's feet in the game. tools/_load_build.js is now node's one load path - the page's own code, in
// the page's order. This gate holds it, on the user's VALIDATED aeroplanes only:
//
//   1. THE GAME'S OWN ANSWER. tools/fixtures/join_parity_page.json is the real page's spec for each build (booted
//      headless from the autosave, tools/join_parity_page.js). The def node's path builds and the def the page's spec
//      builds are compared field by field: n, nb, every node (position, mass, radius, tag), every member (ends, rest
//      length, stiffness, class...), the refs, the total mass - exact to 1e-9 (relative past 1). A floatplane's float
//      station is DECLARED page-timed (the CG handshake's worker answer, see check 1): held to 5 mm, then carried.
//   2. THE OLD PATH WAS WRONG, AND THIS GATE WOULD SAY SO: the file as written (buildGen on it, the pre-G1985 loaders)
//      must differ from the page on the metal Cessna's engine station and the Cub's tank, the two findings.
//      G1985 fixed at the source by CESSNA-REFIT 5a34dcfca4 (16 Nov); A0 23 Dec: the refit wrote the join's engine
//      station into builds/cessna172r_2026-11-08.json (engines[0].x -1.1015 -> -0.6035), so the metal half of the
//      demonstration flies the FROZEN pre-refit file (tools/fixtures/test_copies/cessna172r_pre_refit_2026-11-08.json, the file as
//      at 6925fc91e, verbatim - and the selftest's "flown as written" with it), and a GUARD row holds today's file as
//      written at the game's station within 0.3 m, so a regression of the refit turns it red. Both directions held.
//   3. THE CHAIN IS A PURE FUNCTION: computed afresh (no cache) it equals the cached answer, twice.
//   4. A SAVE IS A FIXED POINT (the finding's question 4): the game's spec, saved and opened again, flies the same
//      def, and carries the engine station the join measured (engines[0].x) - the old saves lack it only because they
//      predate G445.1 (2026-09-20); the load's join writes it on every open, and a save after an open keeps it.
//   5. THE CENSUS: every tool that names a validated build file loads it through tools/_load_build.js, or is declared
//      below with the door it uses (the real page, a spec-level reader, a join under test). A new loader that reads a
//      validated file and flies it raw fails here.
//   6. A BATTERY PLACED BY HAND (WS-252, spec.systems.battPlace) RIDES THE CHAIN: on the Super Petrel (unplaced node =
//      page) the placed build is node = page outright, to TOL; the metal Cessna's placed line is a report (see check 6).
//   7. THE PAGE'S CG HANDSHAKE WHATEVER THE WORKER'S TIMING (WS-552): the energy layer's own handshake, replayed on the
//      twin floatplane with a stand-in worker answering at once (FAST) and an older aeroplane's answer arriving after the
//      load (SLOW), stands the floats where node's handshake does, to FLOAT_TOL (tools/_floatcg_race_probe.js).
//
//   node tools/_joinparity_check.js [--selftest] [--show]
// NEGATIVE-VERIFIED: --selftest feeds check 1 the file as written (must FAIL), plants a raw loader in the census (must
// FAIL), and perturbs one member's rest length by 1e-6 (must FAIL).
'use strict';
const fs = require('fs');
const path = require('path');
const T = __dirname, FLY = path.join(T, '..');
const C = require(path.join(T, 'flight_core.js'));
const LB = require(path.join(T, '_load_build.js'));
const SELF = process.argv.includes('--selftest');
const SHOW = process.argv.includes('--show');
const FIXTURE = path.join(T, 'fixtures', 'join_parity_page.json');
const TOL = 1e-9;
const FLOAT_TOL = 0.005;          // m - the declared float station (see check 1)

let fails = 0;
const ok = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) fails++; return c; };
const clone = o => JSON.parse(JSON.stringify(o));

// ---- the def comparison: every field of every node and member, the refs, the mass -----------------------------------
function defDiff(da, db) {
  const out = { n: [da.nodes.length, db.nodes.length], nb: [da.beams.length, db.beams.length], worst: 0, where: null, first: null };
  const num = (x, y, at) => {
    if (typeof x === 'number' && typeof y === 'number') {
      // relative past 1 (a member's stiffness is ~1e6 N/m): 1e-9 of the quantity, never looser than 1e-9 absolute
      const e = Math.abs(x - y) / Math.max(1, Math.abs(x), Math.abs(y)); if (e > out.worst) { out.worst = e; out.where = at; }
      if (e > TOL && !out.first) out.first = at + ' ' + x + ' vs ' + y;
      return;
    }
    if (Array.isArray(x) && Array.isArray(y)) {
      if (x.length !== y.length) { if (!out.first) out.first = at + ' length ' + x.length + ' vs ' + y.length; return; }
      for (let i = 0; i < x.length; i++) num(x[i], y[i], at + '[' + i + ']');
      return;
    }
    if (x && y && typeof x === 'object' && typeof y === 'object') {
      for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) num(x[k], y[k], at + '.' + k);
      return;
    }
    if (x !== y && !out.first) out.first = at + ' ' + JSON.stringify(x) + ' vs ' + JSON.stringify(y);
  };
  if (da.nodes.length !== db.nodes.length || da.beams.length !== db.beams.length) { out.first = out.first || 'n/nb differ'; return out; }
  for (let i = 0; i < da.nodes.length; i++) num(da.nodes[i], db.nodes[i], 'node ' + i + ' (' + (da.nodes[i].tag || '') + ')');
  const len = (d, b) => { const A = d.nodes[b.a].p, B = d.nodes[b.b].p; return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]); };
  for (let i = 0; i < da.beams.length; i++) {
    num(da.beams[i], db.beams[i], 'member ' + i);
    num(len(da, da.beams[i]), len(db, db.beams[i]), 'member ' + i + ' rest length');
  }
  num(da.refs, db.refs, 'refs');
  const M = d => d.nodes.reduce((s, n) => s + n.m, 0);
  out.mass = [M(da), M(db)];
  num(out.mass[0], out.mass[1], 'total mass');
  return out;
}
const same = d => !d.first && d.worst <= TOL;
const fmtD = d => 'n ' + d.n.join('/') + ' nb ' + d.nb.join('/') + ' mass ' + (d.mass ? d.mass.map(x => x.toFixed(3)).join('/') : '?') +
  ' kg, worst ' + d.worst.toExponential(2) + (d.first ? ' - FIRST: ' + d.first : '');

const PAGE = (() => { try { return JSON.parse(fs.readFileSync(FIXTURE, 'utf8')); } catch (e) { return null; } })();
const KEYS = Object.keys(LB.VALIDATED);
const rawSpec = k => { const B = LB.VALIDATED[k]; let j = JSON.parse(fs.readFileSync(path.join(FLY, B.build), 'utf8'));
  if (B.patch) j = B.patch(j); return C.genMigrateSpec(j.spec || j); };
// (the metal Cessna's file BEFORE CESSNA-REFIT 5a34dcfca4 - the finding's file, frozen: check 2's demonstration and the
//  selftest fly it; today's file carries the join's station - see the header's check 2)
const PRE_REFIT = path.join(T, 'fixtures', 'test_copies', 'cessna172r_pre_refit_2026-11-08.json');   // (PLANELISTS: a test copy lives in test_copies/ with its row, list:127)
const rawPreRefit = () => { const B = LB.VALIDATED.metal; let j = JSON.parse(fs.readFileSync(PRE_REFIT, 'utf8'));
  if (B.patch) j = B.patch(j); return C.genMigrateSpec(j.spec || j); };

// ---- 1. the game's own answer ---------------------------------------------------------------------------------------
console.log('== 1. node\'s load path against the page\'s own spec (tools/fixtures/join_parity_page.json) ==');
ok(!!PAGE && PAGE.builds && KEYS.every(k => PAGE.builds[k] && PAGE.builds[k].spec), 'the page capture holds every validated build (' + KEYS.join(', ') + ')');
const NODE = {};
if (PAGE) {
  const stale = PAGE.chainSig !== LB.chainSig();
  if (stale) console.log('     (the load chain\'s files changed since the capture of ' + PAGE.at + ': a FAIL below means the game\'s ' +
    'aeroplane moved - re-capture with node tools/join_parity_page.js if that move is meant, and say so in the HANDOVER)');
  for (const k of KEYS) {
    const P = PAGE.builds[k]; if (!P) continue;
    const r = LB.loadValidated(k);
    NODE[k] = r;
    // THE DECLARED PAGE-TIMED ROWS: a floatplane's step stands on the flown CG the balance WORKER answers (G396), and
    // the page rebuilds when that answer moved > 2 cm - the answer it acts on is whichever arrives, so the page's own
    // float station varies inside that deadband from run to run. Node runs the handshake deterministically
    // (tools/_load_build.js 3c); the two rows are held to FLOAT_TOL and then carried from the page, so every other
    // number of the def is still compared exactly.
    const ns = clone(r.spec);
    if (P.spec.gear && P.spec.gear.type === 'floats' && P.spec.gear.floats && ns.gear && ns.gear.floats) {
      const dx = Math.abs(ns.gear.floats.x - P.spec.gear.floats.x), dy = Math.abs(ns.gear.floats.y - P.spec.gear.floats.y);
      ok(dx <= FLOAT_TOL && dy <= FLOAT_TOL, LB.VALIDATED[k].label.padEnd(16) + ' the float station (the page\'s CG handshake, declared): x ' +
        ns.gear.floats.x.toFixed(5) + ' / page ' + P.spec.gear.floats.x.toFixed(5) + ', y ' + ns.gear.floats.y.toFixed(5) + ' / page ' +
        P.spec.gear.floats.y.toFixed(5) + ' (within ' + (FLOAT_TOL * 1000) + ' mm)');
      ns.gear.floats.x = P.spec.gear.floats.x; ns.gear.floats.y = P.spec.gear.floats.y;
      // G2809 / G2815 (AVIONICS-GPS): the drawn cabin floor billed by its area (tools/_cage_furnish.js, r4 of the crew
      // layer's floor less the holes the float struts pass through) follows that page-timed station: inside its deadband
      // the 4th decimal can turn (the twin floatplane: 0.3295 / page 0.3294 m2). Held to 1e-3 m2, then carried too
      const dn0 = ns.outfit && ns.outfit.drawn, dp0 = P.spec.outfit && P.spec.outfit.drawn;
      if (dn0 && dp0 && dn0.floor != null && dp0.floor != null) {
        ok(Math.abs(dn0.floor - dp0.floor) <= 1e-3, LB.VALIDATED[k].label.padEnd(16) + ' the drawn floor under the float station (page-timed with it): ' +
          dn0.floor + ' / page ' + dp0.floor + ' m2 (within 0.001)');
        dn0.floor = dp0.floor;
      }
    }
    let dn = C.buildGen(ns);
    if (SELF && k === 'metal') { dn = C.buildGen(rawPreRefit()); console.log('     (selftest: the metal Cessna flown as written, the pre-refit file)'); }
    if (SELF && k === 'cub') { dn.beams[0] = Object.assign({}, dn.beams[0], { k: dn.beams[0].k * (1 + 1e-6) }); console.log('     (selftest: one member of the Cub 1e-6 stiffer)'); }
    const d = defDiff(dn, C.buildGen(clone(P.spec)));
    ok(same(d), LB.VALIDATED[k].label.padEnd(16) + ' node = page: ' + fmtD(d) + (r.cached ? '' : '  [chain computed]'));
  }
}

// ---- 2. the old path differs where the finding said ---------------------------------------------------------------
console.log('== 2. the file as written is NOT the game\'s aeroplane (the pre-G1985 loaders) ==');
if (PAGE) {
  const engX = d => { const e = d.refs.engine || []; return e.length ? d.nodes[e[0]].p[0] : null; };
  // (G1985 fixed at the source by CESSNA-REFIT 5a34dcfca4 (16 Nov); A0 23 Dec: the demonstration flies the frozen
  //  pre-refit file, and today's file is guarded to stay at the game's station)
  const dRaw = C.buildGen(rawPreRefit()), dNow = C.buildGen(rawSpec('metal')), dPage = C.buildGen(clone(PAGE.builds.metal.spec));
  ok(Math.abs(engX(dRaw) - engX(dPage)) > 0.3,
    'metal Cessna: the engine nodes as written (the pre-refit file) at x ' + engX(dRaw).toFixed(3) + ' m, in the game at ' + engX(dPage).toFixed(3) +
    ' (the join\'s engines[0].x = ' + (PAGE.builds.metal.spec.engines[0].x != null ? PAGE.builds.metal.spec.engines[0].x.toFixed(4) : 'none') + ')');
  ok(Math.abs(engX(dNow) - engX(dPage)) <= 0.3,
    'metal Cessna: GUARD - today\'s file as written holds the game\'s engine station: x ' + engX(dNow).toFixed(3) + ' m, in the game at ' +
    engX(dPage).toFixed(3) + ' (within 0.3 m; CESSNA-REFIT 5a34dcfca4 wrote it)');
  const tag = (d, t) => d.nodes.find(n => n.tag === t);
  const vy = d => { const v = tag(d, 'VSNL'), b = tag(d, 'S0BL'); return v && b ? v.p[1] - b.p[1] : null; };
  const cRaw = C.buildGen(rawSpec('cub')), cPage = C.buildGen(clone(PAGE.builds.cub.spec));
  const M = d => d.nodes.reduce((s, n) => s + n.m, 0);
  // G2814 (TANK-SPLIT, rule b - the finding moved with a meant change): since TANK-FIT (3 Nov, the user's "Yes": the saves'
  // nose tanks take the auto shape) the game no longer drops the Cub's tank 0.7 m under the file's station - it shapes a
  // deck to the nose (44 L) where the file holds its 45 L box at the same station. The old path is still not the game's:
  // the file as written flies the box, the game the deck, and the masses differ (476.19 / 476.45 kg on 8 Nov)
  const vf = sp => ((sp.energy || {}).vessels || [])[0] || {};
  const cRawS = rawSpec('cub'), cPageS = PAGE.builds.cub.spec;
  const shaped = vf(cPageS).form === 'deck' && vf(cRawS).form !== 'deck' && Math.abs(M(cRaw) - M(cPage)) > 0.1;
  ok(shaped || (vy(cPage) != null && vy(cPage) < 0.2 && vy(cRaw) > 0.5 && Math.abs(M(cRaw) - M(cPage)) > 5),
    'Cub: the nose tank\'s nodes as written ' + vy(cRaw).toFixed(3) + ' m over the firewall\'s foot, in the game ' + vy(cPage).toFixed(3) +
    '; ' + M(cRaw).toFixed(2) + ' kg as written (' + (vf(cRawS).form || 'box') + '), ' + M(cPage).toFixed(2) + ' in the game (' + (vf(cPageS).form || 'box') + ', the tank ' +
    PAGE.builds.cub.spec.energy.vessels.map(v => v.capacity + ' L').join(', ') + ')');
}

// ---- 3. a pure function -------------------------------------------------------------------------------------------
console.log('== 3. the chain is a pure function of its inputs ==');
{
  const keep = process.env.FLYDIY_JOIN_NOCACHE;
  process.env.FLYDIY_JOIN_NOCACHE = '1';
  for (const k of ['metal', 'cub']) {
    const a = LB.loadValidated(k), b = LB.loadValidated(k);
    const cached = NODE[k] || a;
    ok(JSON.stringify(a.spec) === JSON.stringify(b.spec) && JSON.stringify(a.spec) === JSON.stringify(cached.spec),
      LB.VALIDATED[k].label + ': two fresh computations and the cache agree to the byte');
  }
  if (keep === undefined) delete process.env.FLYDIY_JOIN_NOCACHE; else process.env.FLYDIY_JOIN_NOCACHE = keep;
}

// ---- 4. a save is a fixed point ------------------------------------------------------------------------------------
console.log('== 4. the game\'s spec saved and opened again (question 4) ==');
for (const k of KEYS) {
  const s1 = (NODE[k] || LB.loadValidated(k)).spec;
  // the save: garage.js's envelope carries the spec as it stands (JSON); the open: the same chain
  const env = JSON.parse(JSON.stringify({ what: 'flydiy-build', v: C.GEN_SPEC_V, name: k, spec: s1 }));
  const s2 = LB.gameSpec(env);
  const d = defDiff(C.buildGen(clone(s1)), C.buildGen(clone(s2)));
  const e1 = s1.engines[0], e2 = s2.engines[0];
  const xOk = e1.mount !== 'nose' || (typeof e2.x === 'number' && Math.abs(e2.x - e1.x) <= TOL);
  ok(same(d) && xOk, LB.VALIDATED[k].label.padEnd(16) + ' save -> open: ' + fmtD(d) + (e1.mount === 'nose' ? ', engines[0].x ' + (e2.x != null ? e2.x.toFixed(4) : 'MISSING') + ' carried' : ''));
}

// ---- 5. the census ------------------------------------------------------------------------------------------------
console.log('== 5. every loader of a validated build goes through tools/_load_build.js ==');
// the validated files and the metal Cessna's fixture copy (the same spec, byte for byte - checked below)
const FILES = KEYS.map(k => LB.VALIDATED[k].build).concat(['builds/cessna172r_2026-11-08.json']);
// (ONE-CESSNA 15 Nov: the tour's fixture copy of the metal Cessna was a copy and is gone; its byte check went with it)
// THE DECLARED DOORS. Anything else naming a validated file must require tools/_load_build.js.
const DOORS = {
  // the real page loads the build itself (flydiy.wip / the shelf): its own chain, nothing to align
  page: ['_framecost_check', '_instant_check', '_roundtrip_check', '_sheyes_probe', '_simworker_edges_check',
    '_simworker_page_check', '_simworker_place_check', 'craft_order_probe', 'master_bench', 'rollout_perf',
    'rollout_ratchet', 'dmg_skin_stills', 'surface_shot', 'join_parity_page',
    // (CARD CONTRACT 22 Dec: GATES CARDFUTURE / CARDFUZZ / CARDNAME hand the Cub's FILE to the garage's own import door
    // (garage.js readFile booted by tools/_card_shelf.js: cardRead, the trial build, loadSpec) and judge the door - what
    // a player's file becomes there; the poisoned copies are made from it. Never flown)
    '_cardfuture_check', '_cardfuzz_check', '_cardname_check',
    // G2034 (DMG-RECAL): the bundle's (DMG-WALL's census drives the real page through tools/live_driver.js)
    'dmg_wall_census',
    // G2365 (DMG-BUNDLE-GREEN): DMG-WALL's GATE DMGWALLPATH (merged with claude/dmg-wall-cowl) boots the page under node
    // (_page_node.js) with the file as its autosave (flydiy.wip): the page's own load chain
    '_dmg_wallpath_check',
    // DMG-D4b (train 41): GATE DMGCRASHUI boots the page under node (_page_node.js) with the file as its autosave (flydiy.wip)
    '_dmg_crash_ui_check',
    // (master train 42's: the hidden-pose check boots the page with the file as its autosave - the page's own chain)
    '_posehidden_check',
    // WS-124: GATE LINKFLEX boots the page under node (_page_node.js) with the T-RUEX as its autosave (flydiy.wip)
    '_linkflex_check',
    // (MWFIX, REDS 16 Dec: GATE WALKSKIP boots the page under node (_page_node.js) with the Cub's file as its autosave
    // (flydiy.wip) and judges the scenery's matrices - the page's own load chain; node only hands the bytes over)
    '_walkskip_check',
    // (WS-596, declared 28 Dec on A0's word: GATE POSETOL boots the page under node (_page_node.js) with the Cub's file as its
    // autosave (flydiy.wip) - the game's page and the reference ?posetol=0, flown in lockstep - and judges the drawn skin against the exact
    // pose on what the page's OWN load door made of the file. Through _load_build each page would be handed an already-joined
    // spec and join it again: not the file through the page's door any more. Node reads nothing of the card itself)
    '_posetol_check',
    // (G2799, the census of 20 Oct: the tour flown in the real page from the WIP slot, the storage screen's shelf, the
    // garage's clock bake under _page_node with the file as its autosave - the page's own chain each time)
    'tour_real', 'storage_shot', '_clockbake_check',
    // (WS-247, 7 Dec: GATE SKISEL boots the page under node (_page_node.js) with the Cub's file, its skis row set, as the
    // autosave (flydiy.wip) - the page's own load chain, in the worker and inline)
    '_skisel_check',
    // (EDIT-FAST, REDS 25 Dec: GATE EDITFASTEQ boots the page under node (_page_node.js) with each build's file as its autosave
    // (flydiy.wip) and moves the page's own sliders - the page's own load chain. Through _load_build the page would be handed
    // an already-joined spec and join it again: not the user's file through the page's door any more)
    '_editfast_eq_check',
    // (DRAGPAUSE, * Garage 27 Dec; declared 28 Dec on A0's word: GATE DRAGPAUSE boots the page under node (_page_node.js) with the
    // metal Cessna's file as its autosave (flydiy.wip) and drags the page's own roof-y slider - EDITFASTEQ's case: it judges the
    // garage's drag and build path on what the page's OWN load door made of the file, and holds every build against the page's
    // long way. Through _load_build the page would be handed an already-joined spec and join it again: not the file through the
    // page's door any more. Never flown)
    '_dragpause_check',
    // (PLANE-RENDERS 10 Nov: LISTS-SHOT pictures every plane list; its three validated files are seeded into the real page's
    // storage shelf (localStorage flydiy.build.<name>), as storage_shot's - the page's own load chain; never flown)
    'lists_shot',
    // (BETA, 3 Dec: GATE BETA hands the Cub's file to plane_shot.js - the real page's still, its own load chain; never flown)
    '_beta_check',
    // (COWL-RES G3713/G3716: the eye variants' stills and the entry/exit probe hand the file to the real page's
    // GARAGE_SPEC.set - the page's own load chain - and judge what it draws)
    'cowl_res_stills', 'cowl_res_probe',
    // (HOME-DERELICT, REDS 9 Dec: the large hangar's room shot fetches the Cub's file in the real page and hands it to
    // GARAGE_SPEC.set - the page's own load chain - and only pictures it; never flown in node; its store twin seeds the
    // Cub and the Jodel into the page's shelf (localStorage flydiy.build.<name>) and stands them through GARAGE_SPEC.set)
    'large_hangar_shot', 'large_hangar_store_shot',
    // (GARAGE-PHONE-4, REDS 9 Dec: GATE PHONETAP taps the phone garage in the real page (page_rig.js) with the metal
    // Cessna's file seeded as its autosave (flydiy.wip) - the page's own load chain; node only hands the bytes over, never
    // flies or builds them)
    '_phonetap_check',
    // (CABIN-FIRST, World 28 Dec: GATE CABINFIRST's P rows boot the page under node (_page_node.js) with the C172's and the Cub's
    // files as the autosave (flydiy.wip) and read the main picture's opaque order from the seat - the page's own load chain, CABINFAR's
    // case; its M rows load app.js's sort text and three alone, no card. Never flown)
    '_cabinfirst_check',
    // (SEAT-CULL, World 28 Dec: GATE SEATCULL's P rows boot the page under node (_page_node.js) with the C172's and the Cub's files as the
    // autosave (flydiy.wip) and read which parts the main picture leaves out from the seat - the page's own load chain, CABINFIRST's case;
    // its M rows load app.js's SEAT-CULL text and three alone, no card. Never flown)
    '_seatcull_check',
    // (DMG-OCCUPANT G2373-G2377: GATE DMGOCCUPANT's crash-card row boots the page under node (_page_node.js) with the
    // Cub's file as its autosave (flydiy.wip) - the page's own chain; its node rows fly through _treecrash_lib.js defOf)
    '_dmg_occupant_check',
    // (AVIONICS-PFD-LAND 8 Nov: the PFD/MFD stills hand the file to tools/live_driver.js - the real page's own load chain)
    'avionics_pfd_stills',
    // (DIRT-STRIP 9 Nov: the strip stills hand the Cub's file to the real page as its autosave (flydiy.wip) - the page's
    // own load chain)
    'dirt_strip_stills',
    // (G2818 MASTER-GREEN, the census of 8 Nov: the real page with the file as its autosave (flydiy.wip) - soft_still /
    // live_driver for DMG-GLASS's and DMG-SCUFF's stills, TERRAIN-MATCH's headless still; LIVERY-5's fleet Import on the real
    // dev.html; FLOAT-DUP's GARAGE_SPEC.set in Chrome, as cowl_res_probe)
    'dmg_glass_stills', 'dmg_scuff_evidence', 'terrain_still', 'livery5_shot', '_floatdup_check',
    // (ONE-CESSNA 15 Nov: list:50 joins the load door's validated set; the frames stills plant the file as the page's
    // autosave (flydiy.wip) - the page's own load chain)
    'frames_shot',
    // (* Garage, 9 Dec, for REDS: GATE GARAGETAPS (WS-239) and GATE PRECISE (EDITOR-WINS 1b) give plane_shot.js only the
    // Cub's PATH; plane_shot boots the real garage and brings the file in through the fleet's Import button (#gFile ->
    // garage.js readFile -> loadSpec), the player's own door - no GARAGE_SPEC.set, no storage seeding, nothing built in node)
    '_garagetaps_check', '_precise_check',
    // (CABIN-FAR, WS-299: GATE CABINFAR and its counter boot the page under node (_page_node.js) with the file as its autosave
    // (flydiy.wip) - the page's own load chain)
    '_cabinfar_check', 'cabin_draws',
    // (GAUGECULL, WS-299: GATE GAUGECULL boots the page under node (_page_node.js) with the file as its autosave (flydiy.wip) -
    // the page's own load chain)
    '_gaugecull_check',
    // (GLARE-SEAT, World 28 Dec; declared on A0's word, JOINPARITY red on the 933949d592 release: GATE GLARESEAT's S4 boots the page
    // under node (_page_node.js) with each validated file as its autosave (flydiy.wip) and counts the glare rays from the cockpit
    // eye the page's OWN load door made of it - GAUGECULL's and CABINFAR's case. Through _load_build the page would be handed an
    // already-joined spec and join it again: not the file through the page's door any more. Its node rows (S1-S3) load
    // sky_glare.js and three alone, no card. Never flown)
    '_glareseat_check',
    // (NOSELEG, b01 26 Dec: GATE NOSELEG boots the page under node (_page_node.js) with the file as its autosave (flydiy.wip) -
    // the page's own load chain - and judges the gear layer it draws, its save opened again the same way; never flown)
    '_noseleg_check'],
  // through a loader that is itself on the chain: pilot_trace.js specOf (a .json key; pilot_matrix.js flies its cells
  // through it), _treecrash_lib.js defOf
  // WS-109 (ws109-final, L40U tie): tools/final_probe.js spawns pilot_trace.js on each cell's build file - its door is pilot_trace's
  viaPilotTrace: ['final_probe', '_pilotact_check', '_plan_check', '_rwytrees_check', '_taxiclear_check', 'pilot_matrix',
    // G2034 (DMG-RECAL): the bundle's - GATE DMGTYRE and its evidence spawn pilot_trace.js on the Cub's file, MILL-TAXI's
    // build list is flown through PT.specOf by _taxiclear_check / taxi_census
    '_dmgtyre_check', 'dmgtyre_evidence', '_taxiclear_lib',
    // (STEER-2, 28 Dec: GATE STEERNEW flies the C172 and Archaeopteryx files through PT.specOf, the game's join)
    '_steernew_check',
    '_travel_check',                                 // WS-904: the validated set and the C172 / Cub through PT.specOf
    // (G2799, the census of 20 Oct: ALTIPORT-ARRIVAL's trace and gate, FLOAT-AP's probe, TOUR-REAL's node twin, PILOT-PROFILE)
    'altiport_trace', '_altiport_check', 'floats_probe', 'tour_real_node', '_profile_check'],
  viaTreecrash: ['_dmg_instruments_check', '_destto_check',
    // (G2799: ROUTE's flights, L.defOf)
    '_route_check',
    // (G2818: ENGINE-TORQUE's gate flies L.BUILDS = LB.VALIDATED through L.defOf, its twinFloatsLand row too)
    '_engtorque_check'],
  // THROUGH tools/_tour_lib.js's defOf (G2818, the census of 8 Nov: = LB.gameSpec, the load door): PILOT-CANFLY's gate calls
  // TR.defOf; APSMOOTH hands the file to ap_smooth_probe / ap_lineup_probe, which call it; PILOT-UNIFY flies its Cub, metal
  // Cessna and Archaeopteryx through TR.defOf (tour(), the C172's and the glider's rows) - REDS 9 Dec, JOINPARITY 5
  viaTourLib: ['_canfly_check', '_apsmooth_check', '_unify_check'],
  // never flies it: the stock designs' source (_cage_page5 rows were imported from these files), a comment, a paint
  // round trip at the spec level
  spec: ['_cage_page5', '_cage_stab', '_livery_check',
    // (G2799, the census of 20 Oct) GEOM-FIXES's wing rows (the join's export and resolveSpec, spec-level); GARAGE-SHEET's
    // worker against the main thread on the SAME spec, to the bit - a parity of two threads, not the game's aeroplane
    '_wingrows_check', '_sheetworker_check',
    // (G2818: CERT-GATES's procurement fingerprint and save hook, on the spec - never built)
    '_certgates_check',
    // (G2818: PLANE-LISTS lists the files (the chooser's rows, the client's storyClientSpec) - never builds them; QUADWIN's
    // old-window reference is the Cub's file through the cage generator's own geometry (cageFromSpec), never flown)
    '_planelists_check', '_quadwin_check',
    // (ONE-CESSNA 15 Nov: list:50 joins the load door's validated set; PHYSICS-PAGES' reference bake names its file as
    // the key of REAL-FIGURES' scores - never reads or builds it)
    'fiche_reference_bake'],
  // THE DRAWING, NOT THE FLIGHT (G2799, DASH-REDESIGN's): the file seeds the editor's own layers headless
  // (_scene_headless.js sceneBuild, the load door's seeding) and what is judged is what they draw - the dash, a tank
  // through it, the stills; its physics rows bake the joined card (_bake_joined.js)
  scene: ['dash_stills', '_dash_check',
    // (G2818: FITTINGS-MANUAL seeds SH.sceneBuild headless with the file and judges the drawn triangles - never flown)
    '_fit_manual_check'],
  // a JOIN UNDER TEST (the fixpoint of the join's own merge; the drawn ground against the flown): tools/_bake_joined.js
  join: ['_specfix_check', 'ground_drawn', 'ground_gap',
    // (G2799, the census of 20 Oct: DESIGN-CHECK, GEOPARITY and NACELLE-LAG fly the joined bake, _bake_joined.js)
    '_designcheck_check', '_geoparity_check', '_naclag_check',
    // (G2818, the census of 8 Nov: DESIGN-AIDS's rows on the joined bake as _designcheck_check's, and the bake's own engine
    // record (W.CAGE_ENG, propOff) the load door does not return; TERRAIN-MATCH's settle of the joined bake, ground_gap's BJ)
    '_aids_check', 'terrain_match',
    // (G2818: GATE TERRAINMATCH runs terrain_match.js above; it names the Cub's file in its header only)
    '_terrainmatch_check'],
  // THE LEGACY LIST (train 41, the user 8 Oct: 'let's not have different ways to build things, it's unmaintainable'):
  // the tools that predate JOIN-PARITY and read a validated file raw. Named, SHRINK-ONLY (owner Deform): at most these 19,
  // and an entry that no longer reads a validated file raw (moved to tools/_load_build.js, or gone) must be struck off.
  legacy: ['_dmg_composite_lib', '_dmg_heal_check', '_dmg_page_worker_check', '_dmg_settle_check', '_dmg_strut_probe',
    '_dmg_upload_check', '_dmg_wreck_check', '_fin_check', '_hinge_check', '_parked_check', '_roommerge_check', '_shedshadow_check',
    '_wetfx_page_check', 'ditch_osc', 'dmg_skingpu_box', 'dmg_wreck_stills', 'pilot_persona', 'prem_s2_page', 'water_look_shots'],
  // THE INCOMING LIST (T41b, 11 Oct): tools that came with master trains 42.1 / 43 AFTER the legacy list closed, reading a
  // validated file raw. Not legacy: an OPEN row each with its owner - printed, never counted - until it loads through
  // tools/_load_build.js; shrink-only (at most 5). Owners: GAME (the belly pod's tools - the pod is paused by the user),
  // RADIAL-DIVERGE (_radialdiv_check)
  incoming: ['pod_still', 'pod_trials', '_pod_check', '_pod_fly', '_radialdiv_check'],
};
const LEGACY_MAX = 19, INCOMING_MAX = 5, INCOMING_OWNER = { pod_still: 'GAME', pod_trials: 'GAME', _pod_check: 'GAME', _pod_fly: 'GAME', _radialdiv_check: 'RADIAL-DIVERGE' };
const declared = new Map();
for (const [door, list] of Object.entries(DOORS)) for (const f of list) declared.set(f, door);
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const RX = new RegExp(FILES.map(f => esc(path.basename(f))).join('|'));
let rogue = [];
const files = fs.readdirSync(T).filter(f => /\.js$/.test(f) && f !== 'flight_core.js' && f !== '_joinparity_check.js' && f !== '_load_build.js');
if (SELF) files.push('__selftest_raw_loader.js');
for (const f of files) {
  const src = f === '__selftest_raw_loader.js'
    ? "const j = JSON.parse(fs.readFileSync('builds/cub_2026-09-20_corrected.json')); C.buildGen(j.spec);"
    : fs.readFileSync(path.join(T, f), 'utf8');
  if (!RX.test(src)) continue;
  const base = f.replace(/\.js$/, '');
  if (/_load_build/.test(src)) continue;
  const door = declared.get(base);
  if (door === 'viaPilotTrace' && !/pilot_trace|pilot_matrix|PT\.specOf|specOf/.test(src)) { rogue.push(f + ' (declared via pilot_trace, does not call it)'); continue; }
  if (door === 'viaTreecrash' && !/_treecrash_lib/.test(src)) { rogue.push(f + ' (declared via _treecrash_lib, does not load it)'); continue; }
  if (door === 'viaTourLib' && !/TR\.defOf|_tour_lib|ap_smooth_probe|ap_lineup_probe/.test(src)) { rogue.push(f + ' (declared via _tour_lib, does not use it)'); continue; }
  if (!door) rogue.push(f);
}
{ const stale = DOORS.legacy.filter(n => { const p = path.join(T, n + '.js'); if (!fs.existsSync(p)) return true; const src = fs.readFileSync(p, 'utf8'); return !RX.test(src) || /_load_build/.test(src); });
  ok(DOORS.legacy.length <= LEGACY_MAX && !stale.length, 'the legacy list only shrinks: ' + DOORS.legacy.length + ' of at most ' + LEGACY_MAX + (stale.length ? '; strike off (no longer raw, or gone): ' + stale.join(', ') : ', every one still raw (owner Deform)')); }
ok(DOORS.incoming.length <= INCOMING_MAX, 'the incoming list only shrinks: ' + DOORS.incoming.length + ' of at most ' + INCOMING_MAX);
for (const n of DOORS.incoming) { const p2 = path.join(T, n + '.js'); const raw = fs.existsSync(p2) && RX.test(fs.readFileSync(p2, 'utf8')) && !/_load_build/.test(fs.readFileSync(p2, 'utf8'));
  console.log((raw ? '  OPEN ' : '  ok   ') + n + '.js ' + (raw ? 'reads a validated build raw [owner ' + INCOMING_OWNER[n] + ', opened 2026-10-11: through tools/_load_build.js, then strike it off]' : 'no longer raw: strike it off the incoming list')); }
ok(!rogue.length, 'no tool flies a validated build raw' + (rogue.length ? ': ' + rogue.join(', ') : ' (' + Object.values(DOORS).flat().length + ' declared doors)'));
for (const via of ['pilot_trace.js', '_treecrash_lib.js', '_tour_lib.js'])
  ok(/_load_build/.test(fs.readFileSync(path.join(T, via), 'utf8')), via + ' loads saved builds through tools/_load_build.js');

// ---- 6. a battery placed by hand rides the chain (WS-252) ---------------------------------------------------------------
// spec.systems.battPlace (the Instruments column's rows): node's load path carries it through the panel's toSpec and the
// join's merge, and NODE = PAGE OUTRIGHT with the battery placed by hand - node's path on the saved file with the rows
// set against the page's own spec with the same rows, every node and member field, the refs and the total mass, to this
// gate's TOL (1e-9, relative past 1); the frame bills the battery on the same ring on both paths, and not where the
// unplaced build bills it.
// JUDGED ON THE SUPER PETREL: a validated build with a battery (lead, a starter) whose UNPLACED node = page holds exactly
// (check 1's own line). WHY NOT THE METAL CESSNA: its unplaced build is not node = page today (check 1's line, node 0
// (S0BL).m 8.48475 vs 8.47722, the total 1069.48 / 1061.80 kg: a gap master carries, owned and reported by check 1), and
// the placement redistributes the battery over masses that already differ, so neither the placed builds outright nor
// their hand-minus-base delta can be equal at TOL (the delta's first node moved -3.4955131 vs -3.4954859 kg: the base
// gap, not the placement). Its placed line is PRINTED as a report, not judged; loosening TOL to swallow it would hide a
// real chain error on every other build.
console.log('== 6. a battery placed by hand rides the load chain (WS-252) ==');
const BPX = { st: 0.45, y: 0.5, x: 0.4 };
const placedPair = k => {
  const B = LB.VALIDATED[k];
  let env = JSON.parse(fs.readFileSync(path.join(FLY, B.build), 'utf8'));
  if (B.patch) env = B.patch(env);
  const sp = env.spec || env;
  sp.systems = Object.assign({}, sp.systems, { battPlace: BPX });
  const sN = LB.gameSpec(env);
  const sP = clone(PAGE.builds[k].spec);
  sP.systems = Object.assign({}, sP.systems, { battPlace: BPX });
  const dN = C.buildGen(clone(sN)), dP = C.buildGen(sP), dP0 = C.buildGen(clone(PAGE.builds[k].spec));
  return { sN, dN, dP, d: defDiff(dN, dP), moved: !same(defDiff(dP, dP0)), bN: dN.parts.battAt, bP: dP.parts.battAt,
           carried: JSON.stringify((sN.systems || {}).battPlace) === JSON.stringify(BPX) };
};
const ringOf = b => b ? b.ring + ' (' + b.role + ')' : 'NONE';
if (PAGE && PAGE.builds.petrel) {
  const r = placedPair('petrel');
  ok(r.carried, 'Super Petrel, battery placed by hand ' + JSON.stringify(BPX) + ': the rows ride node\'s load chain (carried ' +
    JSON.stringify((r.sN.systems || {}).battPlace) + ')');
  ok(!!r.bN && !!r.bP && r.bN.ring === r.bP.ring && r.bN.role === r.bP.role && r.moved,
    'Super Petrel, battery placed by hand: billed on the same ring on both paths, node ' + ringOf(r.bN) + ' / page ' + ringOf(r.bP) +
    (r.moved ? ', moved from the unplaced build' : ' - NOT MOVED from the unplaced build'));
  ok(same(r.d), 'Super Petrel, battery placed by hand: node = page: ' + fmtD(r.d));
}
if (PAGE && PAGE.builds.metal) {
  let line;
  try { const r = placedPair('metal');
    line = 'node vs page ' + fmtD(r.d) + ', carried ' + JSON.stringify((r.sN.systems || {}).battPlace) + ', billed on ring ' + ringOf(r.bN) + ' / page ' + ringOf(r.bP); }
  catch (e) { line = 'ERR ' + e.message; }
  console.log('     (REPORT, not judged - the unplaced build\'s own gap is check 1\'s) metal Cessna, battery placed by hand ' +
    JSON.stringify(BPX) + ': ' + line);
}

// ---- 7. the page's CG handshake whatever the worker's timing (WS-552) -----------------------------------------------------
// REDS (reds-jp6-bis-1): the page's float station for the twin floatplane came out at 1.219 or 1.292 m (once 1.208) from
// the SAME build, node always 1.219 - the energy layer's balance handshake acted on whichever worker answer arrived, an
// answer about a spec the page had already left included. The page's own code (_cage_energy.js balanceRequest /
// balanceAnswer / balanceApply) is replayed here with a stand-in worker (tools/_floatcg_race_probe.js, on node's load
// with its own handshake left out: FLYDIY_LOAD_HANDSHAKE=page): FAST, the load's answer comes back at once; SLOW, an
// older aeroplane's job is still out when the load commits and its answer comes back after the load. Both stand the
// floats where node's handshake (3c) does, to the declared FLOAT_TOL.
console.log('== 7. the page\'s CG handshake whatever the worker\'s timing (WS-552) ==');
{
  const ENVK = ['FLYDIY_JOIN_PROBE', 'FLYDIY_LOAD_HANDSHAKE', 'FLYDIY_PROBE_CASE'], env0 = ENVK.map(k => process.env[k]);
  const pageRun = c => {
    process.env.FLYDIY_JOIN_PROBE = path.join(T, '_floatcg_race_probe.js'); process.env.FLYDIY_LOAD_HANDSHAKE = 'page'; process.env.FLYDIY_PROBE_CASE = c;
    try { return LB.loadValidated('twinFloats').probe || { error: 'no probe answer' }; }
    catch (e) { return { error: e.message }; }
    finally { ENVK.forEach((k, i) => { if (env0[i] == null) delete process.env[k]; else process.env[k] = env0[i]; }); }
  };
  const nf = ((NODE.twinFloats || LB.loadValidated('twinFloats')).spec.gear || {}).floats;
  const f5 = s => s ? s[0].toFixed(5) + ' / ' + s[1].toFixed(5) : 'none';
  const R = { fast: pageRun('fast'), slow: pageRun('slow') };
  for (const c of ['fast', 'slow']) {
    const r = R[c], s = r.station;
    ok(!r.error && !!s && !!nf && Math.abs(s[0] - nf.x) <= FLOAT_TOL && Math.abs(s[1] - nf.y) <= FLOAT_TOL,
      'twin floatplane, the worker ' + (c === 'fast' ? 'FAST (the load\'s answer at once)' : 'SLOW (an older aeroplane\'s answer after the load)') +
      ': the page\'s float station x/y ' + f5(s) + ' vs node ' + (nf ? f5([nf.x, nf.y]) : 'none') + ' (within ' + (FLOAT_TOL * 1000) + ' mm; ' +
      r.answers + ' answers, ' + r.builds + ' builds, stood on ' + JSON.stringify(r.stood) + ')' + (r.error ? ' ERR ' + r.error : ''));
  }
  // (...and builds nothing on it: the older answer is about another aeroplane - master stood the twin on its CG and
  // built once more, 4 answers / 2 builds, landing on the same station only because the next answer corrected it)
  // (...and A SAVE OR A FLY IN THE WINDOW, on the real page: tools/join_parity_page.js saves at once after the load - garage.js
  // saveAs's settleFloatCg, then the join's export - and that station is node's. Before WS-552 a save there wrote the
  // load's first station, x 1.292, which the next load then held, G3700. A capture from before the row has no `early`:
  // re-capture, as every row of check 1 asks)
  { const P = PAGE && PAGE.builds.twinFloats, e = P && P.early, s = e && e.floats;
    ok(!!s && !!nf && Math.abs(s[0] - nf.x) <= FLOAT_TOL && Math.abs(s[1] - nf.y) <= FLOAT_TOL,
      'twin floatplane, a SAVE at once after the load (the real page, tools/fixtures/join_parity_page.json): the float station x/y ' +
      f5(s) + ' vs node ' + (nf ? f5([nf.x, nf.y]) : 'none') + ' (within ' + (FLOAT_TOL * 1000) + ' mm; ' +
      (e ? 'the handshake settled with ' + e.settled + ' build(s)' + (e.why ? ', ' + e.why : '') : 'no early capture: re-capture with node tools/join_parity_page.js') + ')'); }
  ok(R.slow.answers >= 2 && R.slow.builds === 1, 'twin floatplane, SLOW: the older aeroplane\'s answer was handed in (' + R.slow.answers + ' answers) and built nothing (' + R.slow.builds + ' build, the load\'s own CG rebuild only) - the row tests the race');
}

if (SHOW && PAGE) for (const k of KEYS) {
  const s = PAGE.builds[k] && PAGE.builds[k].spec;
  if (s) console.log('   ' + k + ': engines ' + JSON.stringify(s.engines.map(e => ({ mount: e.mount, x: e.x }))) + ' vessels ' +
    JSON.stringify(s.energy.vessels.map(v => ({ bay: v.bay, cap: v.capacity, along: v.along, lv: v.lv, dims: v.dims }))) + ' glazedM2 ' + s.cabin.glazedM2);
}

if (SELF) {
  // the three planted faults must each have failed: check 1 on the metal Cessna and on the Cub, and the census
  const want = 3;
  console.log(fails >= want ? 'PASS selftest: the planted faults were caught (' + fails + ' FAIL lines)' : 'FAIL selftest: only ' + fails + ' of ' + want + ' planted faults caught');
  process.exit(fails >= want ? 0 : 1);
}
console.log(fails ? 'GATE JOINPARITY: ' + fails + ' FAIL' : 'GATE JOINPARITY: PASS');
process.exit(fails ? 1 : 0);
