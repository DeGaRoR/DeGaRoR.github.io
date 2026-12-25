#!/usr/bin/env node
// GATE PANELRULES (WS-553 Part A, the user 23 Dec 2026 through A0): THE DASH'S V2 LAYOUT RULES, on real cards.
//
//   node tools/_panelrules_check.js             -> "GATE PANELRULES: PASS|FAIL"
//   node tools/_panelrules_check.js --selftest  -> the rules fail a layout that breaks them (negative verification)
//   node tools/_panelrules_check.js --show      -> each card's placements, one line an item
//
// The user's words: "It should give priority to the GPS screens though, then fit the other dials ... pilot side prefers
// flight instruments, co-pilot side prefers engine readings and navigation; external lights, internal lights, keys and
// push pull buttons do not have to line up ... mostly placed at the bottom; the magnetic compass should be off by
// default; flaps should be pilot accessible; priority order is GPS, controls then dials ... If boards are very large,
// like the DC3, arrange in clusters rather than spanning the whole width." Plan: flydiy-notes/plans/DASH-EDITOR-2026-12-23.md.
//
// What is protected, and how each failure would read if nothing said so:
//   1. ORDER: the v2 layout loses no screen and no control the v1 layout of the same card placed (a screen 1000, a
//      control 100, a dial 10: the user's priority), and no control at all on these cards
//   2. SIDES (a side-by-side cabin): the flight group's middle is on the pilot's side of the panel (on a glass panel the
//      PFD is the flight group: the dials are its standbys, wherever they fit), the engine group's on the passenger's; a glass pair's PFD nearer the pilot's line than its MFD, and the MFD and a navigator within 0.30 m of the co-pilot's
//      line, on his side (the user, 23 Dec ~11:50: "PFD in front of the pilot, MFD in front of co pilot"); a one-seat or
//      tandem panel's navigator in front of the pilot (no co-pilot: the pilot's own GPS)
//   3. CONTROLS LOW: the switches sit lower than the dials, on average, and every switch in the plate's lower half
//      unless the plate is a single short band (under 0.16 m)
//   4. FLAPS IN REACH: the flap switch within V2.reach of the pilot's line, never past the middle of a two-seat panel
//   5. LAYOUT ONLY (A0, 23 Dec): the v2 layout changes WHERE things are, never WHAT is fitted - the same list resolved
//      (the compass included) as v1 on the same card, so a card moved to v2 keeps its mass; the compass is off only on a
//      NEW build's tier (`noCompass`, written at birth), and a list of the player's own keeps what it names
//   6. CLUSTERS (a board wider than V2.wide with a seat beside the pilot): the flight group inside the pilot's cluster,
//      the engine group inside the passenger's, each cluster at most V2.cluster wide
//   7. DETERMINISM: the same card laid out twice is the same layout, to the bit
//   0. A v2 layout that would leave off more than v1 stands down to v1's (v2fallback): judged by row 1 and 5 only
//   8. THE KEY: layoutV survives the clamp only at 2; a card without it lays out through v1 (the dispatch is the only
//      door - GATE PANEL / GPSFACE / DASH hold v1's bytes)
// ~1 min (five cards and a variant, each built headless twice).
'use strict';
const path = require('path');
const T = __dirname;
const SELFTEST = process.argv.includes('--selftest');
const SHOW = process.argv.includes('--show');
const SH = require(path.join(T, '_scene_headless.js'));
for (const f of ['_bay_site.js', '_vessel_gen.js', '_vessel_mesh.js', '_cage_energy.js', '_cage_crew.js', '_cage_char.js', '_panel_gen.js', '_cage_panel.js']) SH.EXCLUDE.delete(f);
const BJ = require(path.join(T, '_bake_joined.js'));
const { C: CC } = BJ.loadPanel();
const LB = require(path.join(T, '_load_build.js'));
const W = SH.context().ctx; SH.stubCanvas();
const cl = o => JSON.parse(JSON.stringify(o));
const B = f => path.join(T, '..', 'builds', f);
// the cards: a tandem single line (the Cub), a short side-by-side plate (the Jodel), a steam 172, the STOL 172's glass
// pair, the 172 with a panel navigator (a variant), the DC-3's wide board (clusters)
const CARDS = [
  { file: B('cub_2026-09-20_corrected.json') },
  { file: B('jodel_2026-09-20_corrected.json') },
  { file: B('cessna172r_2026-11-08.json') },
  { file: B('cessna_stol_2026-12-07.json') },
  { file: B('cessna172r_2026-11-08.json'), name: 'cessna172r+navigator', sys: { avionics: { gps: 'panel' } } },
  { file: B('candidates/dc3_2026-10.json') },
  // ENGUNITS E3's engine selector (above four engines only): the 172's plate told it six engines, so v2 must place the
  // knob v1 draws (no roster card has five or more: without this row a v2 that drops it passes)
  { file: B('cessna172r_2026-11-08.json'), name: 'cessna172r+engine selector', o: { engSel: 6 } },
];
const T_SET = new Set(['asi', 'alt', 'turn', 'dg', 'vsi', 'ai', 'aiE']);
const ENG_SET = new Set(['tacho', 'oilP', 'oilT', 'fuel', 'volts', 'hobbs']);

// one card, laid out as the game does (GATE GPSFACE --dash's recipe): the layout and the plate and options it was given
function layOut(card, v2) {
  const s0 = LB.loadBuild(card.file).spec;
  const spec = cl(s0);
  spec.systems = Object.assign({}, spec.systems || {});
  delete spec.systems.noRoom;
  if (card.sys) for (const [k, v] of Object.entries(card.sys))
    spec.systems[k] = v && typeof v === 'object' ? Object.assign({}, spec.systems[k] || {}, v) : v;
  if (v2) spec.systems.layoutV = 2; else delete spec.systems.layoutV;
  const cerr = console.error; console.error = () => {};
  let args = null, err = null, def = null;
  try {
    def = CC.buildGen(cl(spec));
    W.CAGE_ENERGY.fromSpec(spec.energy, spec);
    W.CAGE_PANEL.fromSpec(spec.systems);
    const lay0 = W.PANEL_GEN.layout;
    W.PANEL_GEN.layout = (A, o) => { if (card.o) o = Object.assign({}, o, card.o); args = { A, o }; return lay0(A, o); };
    try { SH.sceneBuild(spec, { garage: spec, resolved: () => def.spec, inGame: true }); }
    finally { W.PANEL_GEN.layout = lay0; }
  } catch (e) { err = String(e && e.stack || e); }
  console.error = cerr;
  const last = W.CAGE_PANEL.last && W.CAGE_PANEL.last();
  if (err || !args || !last) return { err: err || 'no layout' };
  return { L: last.layout, A: args.A, o: args.o, R: W.CAGE_PANEL.resolve(null, true), R0: W.CAGE_PANEL.resolve(null, false), spec };
}

// the rules on one v2 layout (and its v1 twin); returns the failures, each a line
function judge(name, v1, v2, G) {
  const out = [];
  const bad = (ok, what) => { if (!ok) out.push(name + ': ' + what); };
  const L = v2.L, o = v2.o, PG = W.PANEL_GEN, V = PG.V2;
  const info = L.v2 || {};
  bad(!!L.v2 || !!L.v2fallback, 'the layout is a v2 one, or v1\'s standing in (o.layoutV reached the dispatch)');
  if (L.v2fallback) G.notes.push(name + ': v2 left more off than v1 - v1\'s layout stands (v2fallback)');
  // 1. ORDER
  const lostOf = Lx => new Set((Lx.overflow || []).concat(Lx.extraOverflow || [], Lx.swLost || []));
  const l1 = lostOf(v1.L), l2 = lostOf(L);
  const scrOf = Lx => (Lx.screens || []).length;
  bad(scrOf(L) >= scrOf(v1.L), 'no screen lost that v1 placed (' + scrOf(v1.L) + ' -> ' + scrOf(L) + ')');
  bad(!(L.swLost || []).length, 'every control placed (lost: ' + (L.swLost || []).join(',') + ')');
  const sw1 = new Set((v1.L.switches || []).map(s => s.k)), sw2 = new Set((L.switches || []).map(s => s.k));
  for (const k of sw1) bad(sw2.has(k), 'the control ' + k + ' v1 placed is placed');
  bad(!l2.has('gear') || l1.has('gear'), 'the gear selector placed where v1 placed it');
  // (a dial v1 placed and v2 lost is reported with its cost, never silently: the dial's rank is under the controls')
  const dLost = [...l2].filter(k => !l1.has(k) && !/^breaker:/.test(k) && k !== 'gear' && !sw1.has(k));
  if (dLost.length) G.notes.push(name + ': v2 has no room for ' + dLost.join(',') + ' (v1 placed it)');
  bad(dLost.filter(k => k === 'gps' || k === 'gps2').length === 0, 'no GPS screen lost');
  // 2. SIDES (not on a fallback: that is v1's layout, judged by rows 1 and 5)
  const fb = !!L.v2fallback;
  const dials = (L.dials || []).filter(d => !d.coaming);
  const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
  const sP = info.xP > 1e-9 ? 1 : info.xP < -1e-9 ? -1 : 1;
  const tD = dials.filter(d => T_SET.has(d.k)), eD = dials.filter(d => ENG_SET.has(d.k));
  const pfd0 = (L.screens || []).find(q => q.k === 'gps' && !q.coaming && !q.side);
  const asked0 = (o.screens || []).find(S => S.k === 'gps');
  const glassPfd = !!(pfd0 && asked0 && asked0.kind && asked0.kind !== 'panel' && asked0.kind !== 'portable' && (asked0.line || 'pilot') === 'pilot');
  if (fb) { /* v1's */ } else if (info.twoSeat) {
    if (glassPfd) bad(sP * pfd0.cx > 0, 'the PFD on the pilot\'s side (x ' + pfd0.cx.toFixed(3) + ')');
    else if (tD.length) bad(sP * mean(tD.map(d => d.cx)) > 0, 'the flight group on the pilot\'s side (mean x ' + mean(tD.map(d => d.cx)).toFixed(3) + ', pilot at ' + info.xP.toFixed(3) + ')');
    if (eD.length) bad(sP * mean(eD.map(d => d.cx)) < 0.02, 'the engine group on the passenger\'s side (mean x ' + mean(eD.map(d => d.cx)).toFixed(3) + ')');
    const pfd = (L.screens || []).find(q => q.k === 'gps'), mfd = (L.screens || []).find(q => q.k === 'gps2');
    if (pfd && mfd) bad(Math.abs(pfd.cx - info.xP) <= Math.abs(mfd.cx - info.xP) + 1e-9, 'the PFD nearer the pilot\'s line than the MFD');
    const xCo = info.xCo != null ? info.xCo : -info.xP;
    if (mfd) bad(Math.abs(mfd.cx - xCo) <= 0.30 && sP * mfd.cx < 0, 'the MFD in front of the co-pilot, within 0.30 m of his line (x ' + mfd.cx.toFixed(3) + ', co-pilot at ' + xCo.toFixed(3) + ')');
    const asked = (o.screens || []).find(S => S.k === 'gps');
    if (pfd && asked && (asked.kind === 'panel' || asked.kind === 'portable') && !pfd.coaming && !pfd.side)
      bad(Math.abs(pfd.cx - xCo) <= 0.30 && sP * pfd.cx < 0, 'the navigator in front of the co-pilot, within 0.30 m of his line (x ' + pfd.cx.toFixed(3) + ', co-pilot at ' + xCo.toFixed(3) + ')');
  } else {
    if (tD.length) bad(Math.abs(mean(tD.map(d => d.cx)) - info.xP) < 0.12, 'the flight group in front of the pilot');
    const pfd = (L.screens || []).find(q => q.k === 'gps' && !q.coaming && !q.side);
    if (!fb && pfd && asked0 && (asked0.kind === 'panel' || asked0.kind === 'portable'))
      bad(Math.abs(pfd.cx - info.xP) <= 0.0026, 'a one-seat panel\'s navigator in front of the pilot (x ' + pfd.cx.toFixed(3) + ', pilot at ' + info.xP.toFixed(3) + ')');
  }
  // 3. CONTROLS LOW
  const sws = L.switches || [];
  if (!fb && sws.length && dials.length)
    bad(mean(sws.map(s => s.y)) < mean(dials.map(d => d.cy)), 'the switches lower than the dials on average');
  if (!fb && L.yTop - L.yBot >= 0.16) for (const s of sws) bad(s.y <= (L.yTop + L.yBot) / 2 + 1e-9, 'the control ' + s.k + ' in the plate\'s lower half');
  // 4. FLAPS IN REACH
  const fl = sws.find(s => s.kind === 'flap');
  if (o.flapSwitch && !fb) {
    bad(!!fl, 'the flap switch placed');
    if (fl) {
      bad(Math.abs(fl.x - info.xP) <= V.reach + 1e-9, 'the flap switch within ' + V.reach + ' m of the pilot (' + Math.abs(fl.x - info.xP).toFixed(3) + ')');
      if (info.twoSeat) bad(sP * fl.x >= -0.02 - 1e-9, 'the flap switch not past the middle');
    }
  }
  // 5. LAYOUT ONLY: the same fit resolved (before what the dash had no room for), the compass drawn when fitted
  const fitOf = Rx => JSON.stringify([(Rx.items || []).slice().sort(), Rx.elec, Rx.avionics]);
  bad(fitOf(v2.R0) === fitOf(v1.R0), 'the v2 layout fits what v1 fits (layout only: the list, the electrics, the radios)');
  bad((v2.R0.items || []).includes('compass') === (L.dials || []).some(d => d.k === 'compass'), 'the compass drawn exactly when fitted');
  // 6. CLUSTERS
  if (info.wide && !fb) {
    const zP = info.zone.pilot, zC = info.zone.copilot;
    bad(zP[1] - zP[0] <= V.cluster + 1e-9 && zC[1] - zC[0] <= V.cluster + 1e-9, 'each cluster at most ' + V.cluster + ' m');
    for (const d of tD) bad(d.cx - d.r >= zP[0] - 1e-6 && d.cx + d.r <= zP[1] + 1e-6, 'the ' + d.k + ' inside the pilot\'s cluster');
    for (const d of eD) bad(d.cx - d.r >= zC[0] - 1e-6 && d.cx + d.r <= zC[1] + 1e-6, 'the ' + d.k + ' inside the passenger\'s cluster');
  }
  return out;
}

function run() {
  const G = { fails: [], notes: [], lines: [] };
  const PG = W.PANEL_GEN;
  if (!PG || typeof PG.layoutV2 !== 'function' || !PG.V2) { G.fails.push('PANEL_GEN.layoutV2 / V2 exported'); return G; }
  let nWide = 0, nTwo = 0, nFlap = 0;
  for (const card of CARDS) {
    const name = card.name || path.basename(card.file, '.json');
    const v1 = layOut(card, false), v2 = layOut(card, true);
    if (v1.err || v2.err) { G.fails.push(name + ': laid out (' + (v1.err || v2.err).split('\n')[0] + ')'); continue; }
    if (card.o && card.o.engSel && !(v1.L.switches || []).some(s => s.k === 'engSel'))
      G.fails.push(name + ': v1 draws the engine selector (else the row proves nothing)');
    G.fails.push(...judge(name, v1, v2, G));
    // 7. DETERMINISM: the same plate and options, laid out again
    const again = PG.layout(v2.A, v2.o);
    if (JSON.stringify(again) !== JSON.stringify(v2.L)) G.fails.push(name + ': the same card laid out twice is the same layout');
    // 8. the dispatch: without the key, layout() is not the v2 one
    const o1 = Object.assign({}, v2.o); delete o1.layoutV;
    if (PG.layout(v2.A, o1).v2) G.fails.push(name + ': a fit without layoutV lays out through v1');
    const info = v2.L.v2 || {};
    if (info.wide) nWide++;
    if (info.twoSeat) nTwo++;
    if (v2.o.flapSwitch) nFlap++;
    G.lines.push(name + ': v1 ' + v1.L.dials.length + 'd/' + v1.L.switches.length + 's/' + (v1.L.screens || []).length + 'g lost [' +
      (v1.L.overflow || []).concat(v1.L.extraOverflow || []).join(',') + ']  v2 ' + v2.L.dials.length + 'd/' + v2.L.switches.length + 's/' +
      (v2.L.screens || []).length + 'g lost [' + (v2.L.overflow || []).concat(v2.L.extraOverflow || [], v2.L.swLost || []).join(',') + ']' +
      (info.twoSeat ? ' two-seat' : '') + (info.wide ? ' wide' : ''));
    if (SHOW) {
      for (const d of v2.L.dials) G.lines.push('    dial ' + d.k + ' x ' + d.cx.toFixed(3) + ' y ' + d.cy.toFixed(3));
      for (const s of v2.L.switches) G.lines.push('    ctl  ' + s.k + ' x ' + s.x.toFixed(3) + ' y ' + s.y.toFixed(3));
      for (const q of v2.L.screens || []) G.lines.push('    scr  ' + q.k + ' x ' + q.cx.toFixed(3) + ' y ' + q.cy.toFixed(3));
    }
  }
  // (not vacuous: the set holds a wide board, side-by-side cabins and a flap switch)
  if (!nWide) G.fails.push('the card set holds a wide board (clusters tested)');
  if (nTwo < 2) G.fails.push('the card set holds side-by-side cabins (' + nTwo + ')');
  if (!nFlap) G.fails.push('the card set holds a flap switch');
  // 8. the key through the clamp
  const C = CC;
  const sp = s => C.resolveSpec(Object.assign(cl(C.GEN_DEFAULT), { systems: Object.assign({ fit: 'basic' }, s) })).spec.systems;
  if (sp({ layoutV: 2 }).layoutV !== 2) G.fails.push('layoutV 2 survives the clamp');
  if ('layoutV' in sp({ layoutV: 3 }) || 'layoutV' in sp({ layoutV: '2' }) || 'layoutV' in sp({})) G.fails.push('layoutV is dropped unless it is 2');
  const has = (sy) => {
    const S = Object.assign(cl(C.GEN_DEFAULT), { systems: sy });
    const R = C.genSystemsResolve(C.resolveSpec(S).spec);
    return R.items.includes('compass');
  };
  if (!has({ fit: 'basic' })) G.fails.push('a basic fit keeps its compass (old cards unchanged)');
  if (!has({ fit: 'basic', layoutV: 2 })) G.fails.push('a card moved to v2 keeps its compass (layout only)');
  if (has({ fit: 'basic', layoutV: 2, noCompass: true })) G.fails.push('a new build\'s tier has no compass');
  if (!has({ fit: 'custom', items: ['asi', 'alt', 'compass'], noCompass: true })) G.fails.push('a list of the player\'s own keeps its compass');
  if (sp({ noCompass: true }).noCompass !== true || 'noCompass' in sp({ noCompass: 1 }) || 'noCompass' in sp({})) G.fails.push('noCompass survives the clamp only when true');
  return G;
}

function selftest() {
  // a v2 layout broken on purpose, rule by rule: each must be caught
  const card = CARDS[2];
  const v1 = layOut(card, false), v2 = layOut(card, true);
  if (v1.err || v2.err) return ['the selftest card laid out'];
  const misses = [];
  const breakIt = (what, mut) => {
    const b = { L: cl(v2.L), A: v2.A, o: v2.o, R: cl(v2.R), R0: cl(v2.R0), spec: cl(v2.spec) };
    mut(b);
    const G = { notes: [] };
    if (!judge('selftest', v1, b, G).length) misses.push(what);
  };
  const xP = v2.L.v2.xP;
  breakIt('a flap switch out of reach', b => { const f = b.L.switches.find(s => s.kind === 'flap'); if (f) f.x = xP + Math.sign(xP || 1) * 0.6; else b.o = Object.assign({}, b.o, { flapSwitch: true }); });
  breakIt('a flap switch past the middle', b => { const f = b.L.switches.find(s => s.kind === 'flap'); if (f) f.x = -Math.sign(xP || 1) * 0.10; else b.o = Object.assign({}, b.o, { flapSwitch: true }); });
  breakIt('a dial fitted by the layout', b => { b.R0 = Object.assign({}, b.R0, { items: b.R0.items.filter(k => k !== 'asi') }); });
  breakIt('the T on the passenger\'s side', b => { for (const d of b.L.dials) if (T_SET.has(d.k)) d.cx = -d.cx; });
  breakIt('a control lost', b => { b.L.swLost = ['master']; });
  breakIt('the switches above the dials', b => { for (const s of b.L.switches) s.y = b.L.yTop; });
  breakIt('a screen lost', b => { b.L.screens = []; b.L.extraOverflow = (b.L.extraOverflow || []).concat('gps'); v1.L.screens = v1.L.screens && v1.L.screens.length ? v1.L.screens : [{ k: 'gps' }]; });
  return misses;
}

if (SELFTEST) {
  const m = selftest();
  console.log(m.length ? 'GATE PANELRULES selftest: FAIL - not caught: ' + m.join('; ') : 'GATE PANELRULES selftest: PASS (7 broken layouts caught)');
  process.exit(m.length ? 1 : 0);
}
const t0 = Date.now();
const G = run();
for (const l of G.lines) console.log('  ' + l);
for (const n of G.notes) console.log('  note: ' + n);
for (const f of G.fails) console.log('  FAIL ' + f);
// (the verdict line exactly as run_gates reads it - /^GATE PANELRULES: PASS$/ - the time on its own line before it)
console.log('  ran in ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
console.log('GATE PANELRULES: ' + (G.fails.length ? 'FAIL (' + G.fails.length + ')' : 'PASS'));
process.exit(G.fails.length ? 1 : 0);
