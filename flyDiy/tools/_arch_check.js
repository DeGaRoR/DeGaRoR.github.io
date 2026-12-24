#!/usr/bin/env node
// GATE ARCHETYPES — the declared canonical builds (tools/_cage_design.js §7)
// actually fly. The birth flow's whole promise is that every live tile
// combination it OFFERS is an aeroplane; this gate is where that promise is
// paid, on the declared list rather than the 450-build cartesian product.
//
//   node tools/_arch_check.js            -> "GATE ARCHETYPES: PASS|FAIL"
//   node tools/_arch_check.js --selftest -> negative verification
//
// For every archetype whose every option is LIVE (derived by archInactive —
// never declared, so the gate and the greying cannot disagree):
//
//   1 COMPOSE   designBake(sel, over) — the IDENTICAL code path the birth
//               overlay applies, so the aeroplane flown here is the
//               aeroplane the card builds.
//   2 CLAMP     clampSpec must not bite a declared value: "a class that
//               promises a 16 m span and gets 14 is a FAILURE, not a clamp
//               doing its job" (§5.2, gated).
//   3 SHAKEDOWN genShakedown's own circuit verdict must hold — no archetype
//               ships with a red plaque. The role's declared targets are
//               PRINTED beside the measured numbers (distance, not
//               judgement: judging is P5/P6's, §5.1).
//   4 FLY       the test pilot flies the circuit to a full stop, completed,
//               inside the bound — the GATE GEN discipline on the birth spec.
//   3b MARGIN   the static margin at the DRAWN loading (genShakedown's own,
//               the loading the game's sheet judges) is not negative: FAIL
//               below GEN_MARGIN_BANDS.unstable, a WARN line below .comfy;
//               the envelope's worst corner is printed beside it (information).
//
// Archetypes with an inactive option are SKIPPED WITH THEIR REASON PRINTED,
// so the gate log is also the backlog (§7).
//
// THE SPEC FLOWN IS PRE-JOIN, deliberately: the join measures the BUILT cage
// and needs the page; designBake's intent channel states the chosen wing,
// engine and gear type through the join's own verbatim maps, and GATE JOIN
// holds those maps true. What the join would refine (tail arm, stations,
// cabin box) flies here as derived — the same spec the game builds in the
// instant after birth.
'use strict';
const path = require('path');

const T = __dirname;

function loadPanel() {
  const CORE = require(path.join(T, 'flight_core.js'));
  for (const k of Object.keys(CORE)) global[k] = CORE[k];
  const noop = function () { return this; };
  class Obj {
    constructor() {
      this.children = []; this.position = { set: noop };
      this.rotation = {}; this.scale = { set: noop, setScalar: noop };
    }
    add() { return this; } remove() {} traverse() {}
  }
  global.THREE = new Proxy({}, { get: (t, k) => {
    if (k === 'Vector3')
      return function () { return { set: noop, x: 0, y: 0, z: 0 }; };
    return class extends Obj {};
  } });
  global.window = { THREE: global.THREE };
  for (const f of ['_cage_parts.js', '_cage_page5.js', '_cage_gen.js',
    '_cage_crew.js', '_gear_kit.js', '_gear_gen.js', '_gear_page.js',
    '_cage_gear.js', '_float_gen.js', '_cage_float.js', '_fit_site.js', '_fit_gen.js',
    '_eng_gen.js', '_eng_mesh.js', '_eng_page.js',
    '_cowl_gen.js', '_cowl_rows.js', '_cage_cowl.js', '_cage_eng.js',
    '_strut_gen.js', '_boom_gen.js', '_cage_wing.js', '_cage_brace.js', '_fin_gen.js', '_cage_fin.js',
    '_cage_stab.js', '_cage_access.js', '_cage_light.js'])
    require(path.join(T, f));
  // the join's engine map, onto the shim so designBake's fallback finds it
  // exactly where the page's lexical global would be
  global.window.CAGE_JOIN_ENGINES =
    require(path.join(T, '_cage_join.js')).CAGE_JOIN_ENGINES;
  return global.window;
}

loadPanel();
const D = require(path.join(T, '_cage_design.js'));
const TH = require(path.join(T, '_tail_headless.js'));   // P5: the drawn tail, headless
const CORE = require(path.join(T, 'flight_core.js'));
const { makeSim, makePilot, makeWorld, buildGen,
        clampSpec, genShakedown, genSpecAtFuel } = CORE;

const fails = [];
const check = (ok, label, extra) => {
  console.log((ok ? '  ok     ' : '  FAIL   ') + label +
              (ok || !extra ? '' : ' — ' + extra));
  if (!ok) fails.push(label);
  return ok;
};

// THE STOCK CHINOOK IS ITS FILE (8 Dec, * Planes · fleet fixes): _cage_page5's 'chinook' preset and build say they are
// builds/chinook_2026-09-21_corrected.json "verbatim"; they had stayed the 21 Sep copy (305 rows behind: no struts, the
// 0.12 m rod) and the Chinook-alike broke its rod's root bay at rest. Held equal here, so a file that moves on fails
// this row until the stock is re-imported (any equal copy passes). 10 Dec: a row AT its absent value (_cage_gen
// CAGE_DEFAULT_ABSENT, what a save leaves out) is read as absent on both sides; at any other value it still has to match
{
  const PG = global.window && global.window.CAGE_PAGE;
  const file = JSON.parse(require('fs').readFileSync(path.join(T, '..', 'builds/chinook_2026-09-21_corrected.json'), 'utf8'));
  const sp = file.spec || file, pre = Object.assign({}, PG && PG.presets && PG.presets.chinook); delete pre._base;
  const bld = {}; for (const k of Object.keys(sp)) if (k !== 'cage') bld[k] = sp[k];
  const AB = global.window.CAGE2.CAGE_DEFAULT_ABSENT, val = (o, k) => (k in AB && o[k] === AB[k] ? undefined : JSON.stringify(o[k]));
  const diff = Object.keys(Object.assign({}, pre, sp.cage)).filter(k => val(pre, k) !== val(sp.cage, k));
  check(!!PG && diff.length === 0 && JSON.stringify(PG.builds && PG.builds.chinook) === JSON.stringify(bld),
        "the stock 'chinook' is its file, verbatim (cage and build)", diff.length + ' cage rows differ: ' + diff.slice(0, 8).join(', '));
}

// ---------------------------------------------------------------------------
// the checks, as named functions over data — so --selftest can feed each one
// a doctored input and prove it can go red
// ---------------------------------------------------------------------------

// 2 CLAMP — every value the archetype's own class DECLARED must survive
// clampSpec exactly (compared on the clamped clone, the G48 lesson: assert
// post-resolution, never on the export)
function checkClamp(name, spec) {
  const c = clampSpec(spec);
  let ok = true;
  const near = (a, b) => Math.abs(a - b) <= 1e-6;
  ok = check(near(c.wings[0].span, spec.wings[0].span),
    name + ': clamp did not bite the declared span',
    spec.wings[0].span + ' -> ' + c.wings[0].span) && ok;
  ok = check(near(c.wings[0].chord, spec.wings[0].chord),
    name + ': clamp did not bite the declared chord',
    spec.wings[0].chord + ' -> ' + c.wings[0].chord) && ok;
  // (the fuel branch is gone with its probe, 2026-09-08: it was guarded on
  // `spec.fuel.litres`, a field nothing has DECLARED since the energy arc,
  // so it could neither bite nor be shown to bite — see the note by the
  // probes below, and the debt register)
  return ok;
}

// 3 SHAKEDOWN — the plaque's own circuit verdict, plus the role targets
// printed as distances (information, never judgement)
function checkShakedown(name, sh, targets) {
  const ok = check(!!sh.flyableCircuit, name + ': the shakedown clears it ' +
    'for a circuit', 'climbRate ' + (sh.climbRate && sh.climbRate.toFixed
      ? sh.climbRate.toFixed(2) : sh.climbRate) +
    ' m/s, TORun ' + Math.round(sh.TORun || 0) + ' m');
  if (targets) {
    const line = Object.keys(targets).map(k => {
      const v = sh[k];
      return k + ' ' + (Number.isFinite(+v) ? (+v).toFixed(1) : '—') +
             '/' + targets[k];
    }).join(' · ');
    console.log('           role targets (measured/declared): ' + line);
  }
  return ok;
}

// 3b MARGIN (WS-561, 23-24 Dec; A0: "the gates read pitch.sm with GEN_MARGIN_BANDS (WARN < 0.05, FAIL < 0) at the drawn
// loading, printing the worst corner as info"). THE HOLE: the shakedown's circuit verdict is climb and take-off run only
// (64_gen_build: "reported, never enforced") and never reads the margin, so an archetype could fly the card's whole birth
// with its CG aft of the neutral point - the fleet scan of 23 Dec (planes-margins-1) found 26 cards negative at their worst
// corner, every one of them circuit-cleared, the Archaeopteryx-alike at -15.6 % drawn (its rejected take-off, WS-561). The
// bands are the certificate's (genMarginBand / pitch.sm's tier 'safe'), read from the core, never a constant of this gate's
function checkMargin(name, sh) {
  const B = (typeof GEN_MARGIN_BANDS !== 'undefined' && GEN_MARGIN_BANDS) || CORE.GEN_MARGIN_BANDS;
  const sm = sh.staticMargin, E = sh.envelope;
  const pc = v => (Number.isFinite(v) ? (100 * v).toFixed(1) + ' %' : '—');
  const corner = E && Number.isFinite(E.staticMarginAft)
    ? 'worst corner ' + pc(E.staticMarginAft) + (E.worst && E.worst.label ? ' (' + E.worst.label + ')' : '') : 'no envelope';
  const ok = check(Number.isFinite(sm) && sm >= B.unstable,
    name + ': the static margin at the drawn loading is not negative', 'SM ' + pc(sm) + ' MAC; ' + corner);
  if (ok && sm < B.comfy) console.log('  WARN   ' + name + ': static margin ' + pc(sm) + ' MAC, under the comfortable ' + pc(B.comfy) + ' (' + corner + ')');
  else if (ok) console.log('           static margin ' + pc(sm) + ' MAC (' + corner + ')');
  return ok;
}

// 4 FLY — the test pilot's circuit, the GATE GEN discipline
// THE CLOCK IS THE PILOT'S, NOT ONE CIRCUIT'S (2026-09-08). This asked for a
// full stop inside 420 s, which is one clean circuit — but the pilot is
// allowed TWO go-arounds before it commits, and a card that uses them for a
// declared reason is flying the pattern exactly as designed: the Beaver- and
// Caravan-alikes both go around twice for terrain under their home approach
// and then land, at 493 and 537 s. Judging that a failure to fly was the
// clock's fault, not the aeroplane's. `maxS` (below) is the same rule at the
// harness's end, and what still fails is what should: never stopping.
function checkFlight(name, r, maxS) {
  let ok = true;
  const bound = maxS || 700;
  ok = check(!r.nan, name + ': no NaN in flight') && ok;
  ok = check(r.report.outcome === 'completed',
    name + ': the circuit completes', String(r.report.outcome)) && ok;
  ok = check(r.phase === 'STOPPED' && r.t < bound,
    name + ': full stop inside ' + bound + ' s',
    r.phase + ' at ' + r.t.toFixed(0) + ' s') && ok;
  return ok;
}

function fly(spec, maxS) {
  const world = makeWorld();
  const def = buildGen(spec);
  const sim = makeSim(def, world);
  sim.reset(0);
  // A FLOAT CARD DEPARTS FROM THE WATER (G396): the SEA lane, the world's
  // water aerodrome, as the game routes it (app.js applyRoute) and as GATE
  // SEAPLANE flies it — HOME's grass would ground the floats
  const sea = sim.hydro && world.aerodromes.find(a => a.id === 'SEA');
  if (sea) placeAtAerodrome(sim, sea);
  for (let i = 0; i < 600; i++) sim.step(1 / 60);
  const ap = makePilot(sim, def, world);
  if (sea) ap.setRoute(sea, sea);
  let tEnd = maxS, nan = false;
  for (let s = 0; s < maxS * 60; s++) {
    ap.update(1 / 60); sim.step(1 / 60);
    if (sim.stats().bad) { nan = true; tEnd = s / 60; break; }
    if (ap.phase === 'STOPPED' && ap.t > 5) { tEnd = s / 60; break; }
  }
  return { report: ap.report, phase: ap.phase, t: tEnd, nan };
}

// A SAILPLANE IS WINCH-LAUNCHED (REDS 23 Dec; A0's ruling, word for word: "a card whose game birth has no engine flies its
// game birth (gameSpecFull), winch-launched as the game does; A0 23 Dec, the LS4 row flew a motor-glider that doesn't
// exist"). designBake alone left the LS4-alike's E-811 ON (engOn 0 is the join's to read: engines none, "none
// (sailplane)"): 585 kg, L/D 9.3, a 1.64 m propeller - an aeroplane the game never builds, rolled 1.8 km off the strip
// and capsized; the game's LS4 (481.7 kg full of water, L/D 22.8) cannot leave the ground alone, by design. So such a
// card flies the birth the other flying gates use (_load_build.js gameSpecFull, GATE GLIDE / WINCH), set at HOME's
// end and launched on HOME's own length of cable (60 m short of each end) by GATE WINCH's launch (_winch_launch.js, one
// helper), the game's pilot taking it 2 s after the release (the page's handover) for its circuit back to HOME. The
// same checks and the same bound as every card; the water stays aboard as the game launches it (full - the user 23 Dec)
// and the dump before landing is the pilot's (43_pilot.js), not this gate's.
// TODO (A0 23 Dec): on master's pilot today (no dump, no airbrake) the LS4 lands LONG - touched 691 m in, stopped 424 m past
// the end of HOME's 1100 m, on the centreline (reds-ls4arch-1): "completed", by the same rule as every card. Once the
// water dump and the airbrake are on master (glider-airbrake-1, Game / Pilot's glider work), this row REQUIRES ON THE
// STRIP for the sailplane, as the glider trial branch already lands it at w23.
const LB = require(path.join(T, '_load_build.js')), WL = require(path.join(T, '_winch_launch.js'));
const sailplane = s => !!(s && Array.isArray(s.engines) && s.engines.length && s.engines.every(e => e && e.none));
function flyWinch(spec, maxS) {
  const world = makeWorld();
  const def = buildGen(spec);
  const sim = makeSim(def, world);
  sim.reset(0);
  const a = world.aerodromes.find(q => q.id === 'HOME'), ux = Math.cos(+a.hdg || 0), uz = Math.sin(+a.hdg || 0);
  WL.lineUp(world, sim, def, a, a.x - ux * (a.len / 2 - 60), a.z - uz * (a.len / 2 - 60), ux, uz);
  const K = WL.rig(world, sim, def, { L: a.len - 120, dx: ux, dz: uz });
  const ap = makePilot(sim, def, world);
  ap.setRoute(a, a);
  const dt = 1 / 60;
  let tEnd = maxS, nan = false, relT = null;
  for (let s = 0; s < maxS * 60; s++) {
    const t = s * dt;
    WL.drive(K, ap, dt, t, relT);
    sim.step(dt);
    if (K.line) K.line.after(dt);
    if (relT === null && K.line && !K.line.on) relT = t;
    if (sim.stats().bad) { nan = true; tEnd = t; break; }
    if (K.handed && ap.phase === 'STOPPED' && ap.t > 5) { tEnd = t; break; }
  }
  const launch = relT === null ? 'never released' : 'released at ' + relT.toFixed(0) + ' s (' + K.line.released + ')';
  return { report: ap.report, phase: K.handed ? ap.phase : 'ON THE LINE', t: tEnd, nan, launch };
}

// ---------------------------------------------------------------------------
// the run
// ---------------------------------------------------------------------------
if (!process.argv.includes('--selftest')) {
  let flown = 0, skipped = 0, eligible = 0;
  // ONE CARD (G396): `--only=<key>` flies a single archetype, for a card's
  // own author — the whole table is the gate's verdict, this is its bench
  const only = (process.argv.find(x => x.startsWith('--only=')) || '').slice(7);
  // SHARDED (2026-09-14): run_gates spawns this file four times with
  // --shard=i/4 and each process flies every fourth live card (round-robin,
  // so the five-minute biplanes spread); the build/clamp/shakedown of a card
  // ride with its flight. Unsharded, every card flies here as before.
  const SH = require('./_shard.js');
  for (const a of D.ARCHETYPES) {
    if (only && a.key !== only) continue;
    const reason = D.archInactive(a);
    if (reason) {
      skipped++;
      if (SH.first) console.log('  SKIP   ' + a.name + ' — ' + reason);
      continue;
    }
    eligible++;
    if (!SH.take()) continue;
    let spec;
    try { spec = D.designBake(a.sel, a.over); }
    catch (e) { check(false, a.name + ': designBake', e.message); continue; }
    // TAIL CHANTIER 2 P5 (ruling (s)): THE DRAWN TAIL FLIES HERE. The fin
    // and stab layers' build with no page (_tail_headless.js — GATE FIN pins
    // it to the page to the bit) writes the join's own rows into the
    // pre-join spec, so this gate certifies the tail the player flies, not
    // the rule's. A twin-boom card keeps the rule tail and says so (the
    // headless build cannot root its fin on the booms).
    let tailNote = 'rule tail';
    try {
      const full = D.designFull(a.sel, a.over).full;
      const tb = TH.tailBuild(full, { level: 2 });
      if (!tb.approx.length) { TH.tailApply(spec, TH.tailRows(tb)); tailNote = 'DRAWN tail'; }
      else tailNote = 'rule tail — ' + tb.approx.join('; ');
    } catch (e) { tailNote = 'rule tail — the headless build threw: ' + e.message; }
    console.log('  ' + a.name + ': flies the ' + tailNote);
    checkClamp(a.name, spec);
    let sh = null;
    try { sh = genShakedown(buildGen(spec)); }
    catch (e) { check(false, a.name + ': shakedown ran', e.message); continue; }
    const role = D.optionOf('role', a.sel.role);
    checkShakedown(a.name, sh, role && role.targets);
    checkMargin(a.name, sh);
    // a GLIDER cruises at 30 m/s and flies the same circuit the tourers fly at
    // 45 (measured 2026-09-04: the motorglider was still in CRUISE at 420 s,
    // the Archaeopteryx-alike on APPROACH) — the bound scales with the role
    // THE CLOCK ALLOWS THE PILOT ITS GO-AROUNDS (2026-09-08). 420 s times
    // ONE clean circuit, and the pilot is allowed two go-arounds before it
    // commits — a legitimate one (the Beaver-alike's home approach has
    // terrain under it, and it goes around twice for that reason before
    // landing) costs about 140 s each, so a card that flies the pattern
    // exactly as designed ran out of clock and read as a failure to fly.
    // The bound is still a bound: a card that cannot get down says so.
    const maxS = role && role.value === 'glider' ? 900 : 700;
    // G455 (the user's ruling, 2026-09-21: "tank half full is a good
    // compromise"): THE CIRCUIT IS FLOWN AT HALF TANKS. A card's tankage is
    // its DESIGN — the gauge sizes the frame for it (genDesignGross) — but a
    // circuit is not flown with every litre aboard, and the perf study's
    // heavier, cleaner cards (G428-G431) went around for terrain or gave up
    // on final with their full tanks (the Caravan-alike completes at 400 L,
    // goes low at 1000; six cards gave up on 2026-09-21). genSpecAtFuel keeps
    // `designL`, so the frame is still the full-tank frame and only the
    // load changes; a battery card is untouched (no litres to halve).
    // (a glider's game birth is read for its engines - the sailplane's winch launch above; a card with an engine in the
    //  game flies designBake's spec from the strip as before)
    let game = null;
    if (role && role.value === 'glider') {
      try { const g0 = D.designBake(a.sel, a.over); game = LB.gameSpecFull({ v: g0.v, birth: 1, spec: g0 }).spec; }
      catch (e) { check(false, a.name + ': the game birth (gameSpecFull)', e.message); continue; }
      if (!sailplane(game)) game = null;
    }
    const fs0 = game || spec, half = fs0.fuel && fs0.fuel.litres > 0 ? genSpecAtFuel(fs0, fs0.fuel.litres / 2) : fs0;
    const r = game ? flyWinch(half, maxS) : fly(half, maxS);
    if (game) console.log('           the game birth (no engine): winch-launched on HOME, ' + r.launch);
    checkFlight(a.name, r, maxS);
    // G3914: half tanks hid the radial's take-off: at full tanks its tail is lighter, G3800's wheel broke out on the step to full power and it gave up in ROLL
    if (a.key === 'radial') checkFlight(a.name + ' at full tanks', fly(spec, maxS), maxS);
    if (only) for (const v of r.report.verdicts) console.log('           ' + v.t + ' s  ' + v.code + '  ' + v.note);
    flown++;
  }
  if (!only) check(eligible >= 5, 'at least five archetypes are live', String(eligible));
  console.log('  ' + flown + ' archetypes flown' + SH.tag + ', ' + skipped +
              ' skipped with reasons (the backlog above)');
}

// ---------------------------------------------------------------------------
// --selftest: doctored inputs, no sims flown — this verifies the CHECKS
// ---------------------------------------------------------------------------
if (process.argv.includes('--selftest')) {
  const cases = [];
  const probe = (name, fn) => {
    const before = fails.length;
    const silent = { log: console.log };
    console.log = () => {};              // the doctored complaints are noise
    let ok;
    try { ok = fn(); } finally { console.log = silent.log; }
    const caught = fails.length > before || ok === false;
    fails.length = before;
    console.log('  selftest ' + (caught ? 'caught  ' : 'MISSED  ') + name);
    cases.push(caught);
  };
  const goodSpec = D.designBake(D.ARCHETYPES[0].sel, D.ARCHETYPES[0].over);
  // BOTH OF THESE HAD GONE INERT, found 2026-09-08 by running --selftest
  // during TAIL CHANTIER 2 (the battery runs this gate without it, so
  // nothing was red — the checks had simply stopped being able to fail).
  // The span ceiling is `min(18, 20 x chord)` and a 1.6 m chord makes it 18,
  // so a 16 m span has been INSIDE the clamp since the span band was
  // widened for the long-winged cards: 20 m bites. And `spec.fuel.litres`
  // is a field nothing has read since the energy arc gave fuel its own
  // vessels (G98) — checkClamp's fuel branch is guarded on it, so the probe
  // doctored a spec the checker then skipped. A vessel's own capacity is
  // what a builder can over-declare now, so that is what it doctors.
  probe('a declared span the clamp bites', () => {
    const s = JSON.parse(JSON.stringify(goodSpec));
    // (24 Dec: 20 m no longer bites - past 18 m a wing is a BIG aeroplane's, clamped by GEN_WING_ENVELOPE.big, span to 40 m,
    //  so the probe had gone inert again; 45 m is past every envelope the clamp has)
    s.wings[0].span = 45.0;
    return checkClamp('doctored', s);
  });
  // (the fuel probe is RETIRED, not moved: there is no clamp left for it to
  // verify. `spec.fuel.litres` stopped being a declaration when the energy
  // arc gave fuel its vessels, and a VESSEL's capacity is bounded by
  // nothing — 900 litres declared in a 60-litre box resolves to
  // `fuel.litres 900` and flies. That is a real hole and it is the energy
  // arc's, so it is in the debt register rather than papered over with a
  // probe that would pass by testing something else.)
  probe('a shakedown that refuses the circuit', () =>
    checkShakedown('doctored', { flyableCircuit: false, climbRate: 0.1,
                                 TORun: 1400 }, null));
  probe('a negative static margin at the drawn loading', () =>
    checkMargin('doctored', { staticMargin: -0.02, envelope: { staticMarginAft: -0.05, worst: { label: 'solo · reserves' } } }));
  probe('a static margin that is not a number', () =>
    checkMargin('doctored', { staticMargin: NaN }));
  // and the boundary is the band's own: exactly at GEN_MARGIN_BANDS.unstable passes (a WARN line, not a FAIL)
  { const before = fails.length, L = console.log; console.log = () => {};
    let ok; try { ok = checkMargin('doctored', { staticMargin: CORE.GEN_MARGIN_BANDS.unstable }); } finally { console.log = L; }
    fails.length = before; console.log('  selftest ' + (ok ? 'holds   ' : 'BITES   ') + 'a margin exactly at the band edge passes');
    cases.push(!!ok); }
  probe('a flight that never completes', () =>
    checkFlight('doctored', { nan: false, phase: 'CLIMB', t: 420,
                              report: { outcome: 'gave-up' } }));
  probe('a flight that went NaN', () =>
    checkFlight('doctored', { nan: true, phase: 'STOPPED', t: 90,
                              report: { outcome: 'completed' } }));
  if (cases.some(c => !c))
    check(false, 'a rule cannot be broken — that check is inert');
}

// ---------------------------------------------------------------------------
if (fails.length) {
  console.log('GATE ARCHETYPES: FAIL (' + fails.length + ')');
  process.exit(1);
}
console.log('GATE ARCHETYPES: PASS');
