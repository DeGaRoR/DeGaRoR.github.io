#!/usr/bin/env node
// GATE TREECRASH (G1470-G1479, TREE-CRASH) - the airframe yields, breaks and crashes against a trunk, and never in
// what it was built to carry.
//
// The user (2026-10-04): "The crash should be as realistic as possible. No soft body for trunks now, but I hope the nodes
// and beam mesh from the plane can deform." Every beam was elastic: a trunk stopped the aeroplane and the airframe
// sprang it back 5-10 m. Now (30_solver.js, G1470) a member yields at its material's sigY x A (GEN_CRASH, 60_gen_spec)
// and takes a set, breaks past its ultimate, a trunk bends it sideways past its collapse load; a break of anything but
// the nose, 9 g at the contacts or 1.5 kJ of plastic work is a crash (sim.damage()), and the game ends the flight there.
//
// On the user's validated aeroplanes (the Cub, the Jodel, the metal Cessna, the Cessna on floats, the twin on floats):
//   1. THE TABLE: every member of every build has a section and a material GEN_CRASH carries
//   2. NOTHING YIELDS IN WHAT IT WAS BUILT FOR (under the probe: every member's peak force over its yield, per
//      substep - a peak under 1 is a run in which nothing would have yielded):
//        the load test to its ultimate 5.7 g (the garage's own rig), a flown 3.8 g pull, a drop onto the wheels (the
//        floats onto the water) at FAR 23.473's limit sink and at its 10 ft/s cap, a whole circuit with the pilot
//      G1833 (DMG-D2a): on THE CERTIFICATE's limits (66_gen_cert.js; `--physics` for D1a's): the load test clean to its
//      3.8 g limit and HELD at 5.7 g with nothing broken (its first set is just past the limit, by design); the pull read
//      up to the step its applied load factor (the aero force over the weight) first reaches the limit
//   3. A TAXI INTO A TRUNK (3 m/s, the throttle shut, on the centreline): the nose dents round it, the prop strikes and
//      the engine stops - NOT a crash; the aeroplane stays within 2 m of where it stopped (it sprang back 5-10 m)
//      A WINGTIP BRUSH at walking pace: no crash
//   4. A FLIGHT INTO A TRUNK at 30 m/s, 4 m AGL (the centreline, and the wing 2.5 m out): a crash, a wing member broken,
//      every number finite, no energy from nowhere (the kinetic energy never above the impact's)
//   5. reset() makes the aeroplane whole: the same taxi after a crash flies the fresh sim's bits
//   6. THE WATER (A0, with GEAR-WATER 2's wet body - the wheeled cases skip without 32_hydro's wetBuild): a 5 m/s level
//      pancake and a 100 km/h nose-in ditch (4 m/s, 10 deg) on the Cub, a float nose-in (90 km/h, 5 m/s, 20 deg) on the
//      twin; and a severe nose-in on each (the Cub 180 km/h / 10 m/s / 60 deg, the twin 150 / 10 / 60) that must yield and
//      break. The water reaches the beams through the nodes as the ground does: in every case the damage model yields
//      exactly when the probe's peak passes 1 (the same beam-load path), finite; a holed hull slice is skin damage
//
//   7. G2354 (DMG-DETERMINISM): THE 30 M/S CRASH AS AN ENSEMBLE. One 30 m/s run is one draw of a wreck that depends on its
//      start (a millimetre on every node moves the Jodel's centreline over 135-196 members broken, the metal Cessna's
//      single 215 sits in its tail: _treecrash_lib's ENSEMBLE note), so its counts are read as a distribution: on the Cub, the Jodel and the metal Cessna, the trunk on the centreline and 2.5 m out (DMG-TUNE's
//      standard crashes, the certificate stamped), ENS members (member 0 the run as it was, the others every node's start
//      nudged by up to 1 mm, seeded) - every member crashed, a wing member broken, finite, no energy from nowhere; and the
//      distribution of the members broken, the pieces, the member work, the engine mount off and the cowl off against the
//      stored reference (tools/fixtures/treecrash_ensemble_ref.json): a REGRESSION only when it MOVES - a two-sided
//      Mann-Whitney rank test at p < 0.01 (_treecrash_lib rankTest). A deliberate change of the physics moves it: rewrite
//      the reference (--write-ref) and say so in the HANDOVER.
//      RE-PINNED 17 Nov 2026, 08:5x on the final G4103 (JOINT-TETHER, on L40e master 2157a2f98 - which had itself moved it since the last pin:
//      L40d's train log reads cub/trunk0 work and jodel/trunk0 broken + pieces MOVED): a kinked tube keeps a tension tether
//      and joints tear late, and the census counts pieces by the pieces' rule (a live tether joins). Medians old -> new:
//      pieces cub/trunk0 9.5 -> 5, cub/trunk25 4 -> 2, jodel/trunk0 13 -> 8, jodel/trunk25 5 -> 5, metal/trunk0 14 -> 8,
//      metal/trunk25 5 -> 5; broken cub/trunk0 117.5 -> 122, metal/trunk0 150.5 -> 111.5, metal/trunk25 33 -> 49; work
//      jodel/trunk0 19724 -> 17344 J; mount and cowl off unchanged (the user, 13 Nov: "more bending, less disintegrating")
// Run: node tools/_treecrash_check.js [--ens N] [--write-ref]   (one final `GATE TREECRASH: PASS|FAIL`; the builds in
// parallel child processes)
//
// THREE SHARDS (REDS 13 Dec, A0: the gate hit run_gates' 1800 s wall on the box AND in the cloud, on both sides of
// Planes' fold and Deform's twist - 900-2054 s for the six builds 3 at once, then 218-434 s of ensembles: a timeout is
// not a verdict). run_gates spawns it as `--shard=i/3` (tools/_shard.js); twenty-four heavy jobs dealt round-robin, every
// shard calling take() in the same order: the six builds' circuits, then their a parts, then their b parts (keys in L.BUILDS order, 2 of each a shard; a = 1 and 2 but the circuit,
// c = the circuit with the pilot, b = 3-6, the trunk runs, reset and the water - the Super Petrel whole took 1117 s on
// the box, its a and c together 1001 s; 2054 s the six builds 3 at once in the cloud), then the six ensemble rows: 8 a
// shard. Every check prints once, in its shard; no check changed. --write-ref runs unsharded (one file holds every row).
// Each part's own seconds are said with its build's name.
'use strict';
const path = require('path');
const argv = process.argv.slice(2);
// G1833 (DMG-D2a): the damage layer is flown with THE CERTIFICATE (66_gen_cert.js: what the game stamps when the layer
// is on); `--physics` flies D1a's physics limits as before (the base's gate)
const PHYS = argv.includes('--physics');
if (!PHYS) process.env.FLYDIY_CERT = '1';
const L = require('./_treecrash_lib.js');
const SH = require('./_shard.js');   // (REDS 13 Dec: three shards - the header)

// ---- a child: one build's numbers, JSON on its last line ----
if (argv[0] === '--build') {
  // (REDS 13 Dec: `--part a` = 1 and 2 but the circuit (the table, the load test, the pull, the drops); `--part c` = 2's
  // circuit with the pilot; `--part b` = 3-6, the trunk runs, reset and the water; no --part = all three. Each part is its
  // own heavy job - the Super Petrel whole took 1117 s, and 1001 s for a and c together)
  const ip = argv.indexOf('--part'), part = ip >= 0 ? argv[ip + 1] : 'acb', A = part.includes('a'), B = part.includes('b'), CI = part.includes('c');
  const k = argv[1], C = L.core(), out = { key: k, part };
  const def = L.defOf(k), g = def.params.gen, Vs = g.Vs;
  const yld = p => (p && p.max >= 1 ? 1 : 0);
  if (A) {
  out.table = { n: def.beams.length, noA: def.beams.filter(b => !(b.A > 0)).length, noMat: def.beams.filter(b => !b.mat || !C.GEN_CRASH[b.mat]).length,
    mats: [...new Set(def.beams.map(b => b.mat))] };
  // (each under the PROBE: nothing yields and every member's peak force over its yield is read per substep - the very
  // comparison the damage model makes, so a peak under 1 is a run in which nothing would have yielded or broken)
  const ltP = L.loadTest(k, { probe: true });
  out.load = { yields: yld(ltP.ult.peak), verdict: ltP.ult.verdict, limit: ltP.limit && ltP.limit.peak, ult: ltP.ult.peak, finite: ltP.finite };
  // under the certificate the airframe takes its first set just past its limit (by design): the load test's limit is
  // where nothing may yield, and at its ultimate (the bench, damage on, no probe) it holds - set, nothing broken
  if (!PHYS) { const lt = L.loadTest(k, {}); out.load.cert = true; out.load.yieldsLim = yld(ltP.limit && ltP.limit.peak); out.load.ultBreaks = lt.ult.dmg.breaks; out.load.ultSet = lt.ult.dmg.members; out.load.verdict = lt.ult.verdict; }
  const V0 = 2.6 * Vs;   // 1.33 x the speed 3.8 g stalls at (Vs root 3.8)
  // (under the certificate the pull is read up to the step it first reaches the limit: its PI overshoots to 4-5.3 g,
  // an over-g, where the certificate's set is the point)
  const pu = L.pull(k, PHYS ? { V: V0, sgn: 1, probe: true } : { V: V0, sgn: 1, probe: true, toLimit: 3.8 });
  out.pull = { V0, nzMax: pu.nzMax, naMax: PHYS ? null : pu.naMax, held: pu.held, yields: yld(pu.peak), peak: pu.peak, finite: pu.finite };
  const s473 = L.far473(k);
  out.drop = [s473, 0.3048 * 10].map(sink => { const rp = L.hardLanding(k, { sink, probe: true });
    return { sink, yields: yld(rp.peak), crashed: rp.dmg.crashed, nz: rp.gMax, peak: rp.peak, finite: rp.finite }; });
  }   // (part a)
  if (CI) {
  const ciP = L.circuit(k, { probe: true });
  out.circuit = { outcome: ciP.outcome, t: ciP.t, yields: yld(ciP.peak), crashed: ciP.dmg.crashed, nzMax: ciP.nzMax, peak: ciP.peak, finite: ciP.finite };
  }   // (part c)
  if (B && !/floats/i.test(k)) {
    const KE = r => r.trace.reduce((m, x) => Math.max(m, x.ke || 0), 0);
    const tx = L.atTrunk(k, { D: 4, V: 3, thr: 0, secs: 8 });
    out.taxi = { dmg: tx.dmg, reach: tx.reach, end: tx.end, finite: tx.finite, eng: tx.eng,
      crush: ((tx.sim.damage().drive || [])[0] || {}).crush || 0,   // G2015 (DMG-NOSE): the nose's crush (m) - the dent's home now
      crushLayer: ((tx.sim.damage().drive || [])[0] || {}).crushLayer || null };   // G2035 (DMG-DRIVE2): how far it went
    const br = L.atTrunk(k, { D: 6, V: 1.4, walk: 1.4, secs: 12, off: 0.85 * g.span / 2 });
    out.brush = { dmg: br.dmg, hits: br.hits, finite: br.finite };
    out.fly = [0, 2.5].map(off => { const r = L.atTrunk(k, { D: 40, agl: 4, V: 30, thr: 0, secs: 5, off });
      return { off, dmg: r.dmg, reach: r.reach, finite: r.finite, ke0: r.ke0, keMax: r.keMax, spread: r.spread }; });
    // reset heals: after the centreline flight's crash, reset and taxi; the fresh sim the same taxi - the same bits
    const a = L.atTrunk(k, { D: 4, V: 3, thr: 0, secs: 3 }), b = L.atTrunk(k, { D: 40, agl: 4, V: 30, thr: 0, secs: 3, then: { D: 4, V: 3, thr: 0, secs: 3 } });
    out.reset = { same: a.hash === b.hash, a: a.hash, b: b.hash, crashedBefore: b.crashedBefore };
  }
  // 6. the water
  const WATER = { cub: [['a 5 m/s level pancake', { V: 0.3, sink: 5, pitch: 0 }, 'wet'], ['a 100 km/h nose-in ditch (4 m/s, 10 deg)', { V: 100 / 3.6, sink: 4, pitch: 10 }, 'wet'],
                        ['SEVERE: 180 km/h, 10 m/s, 60 deg nose-in', { V: 180 / 3.6, sink: 10, pitch: 60, severe: true }, 'wet']],
                  twinFloats: [['a float nose-in (90 km/h, 5 m/s, 20 deg)', { V: 90 / 3.6, sink: 5, pitch: 20 }, 'floats'],
                               ['SEVERE: 150 km/h, 10 m/s, 60 deg nose-in', { V: 150 / 3.6, sink: 10, pitch: 60, severe: true }, 'floats']] };
  if (B && WATER[k]) out.water =WATER[k].map(([lab, o, kind]) => {
    if (kind === 'wet' && !(C.HYDRO && typeof C.HYDRO.wetBuild === 'function')) return { lab, skip: true };
    const r = L.waterCase(k, Object.assign({ secs: 4 }, o)), p = L.waterCase(k, Object.assign({ secs: 4, probe: true }, o)).peak;
    return { lab, severe: !!o.severe, peak: p, dmg: r.dmg, holed: r.holed, slam: r.slamKPa, finite: r.finite, yieldedCls: r.yieldedCls };
  });
  console.log('RESULT ' + JSON.stringify(out));
  process.exit(0);
}

// ---- the gate ----
let checks = 0, fails = 0;
const yes = (ok, msg) => { checks++; if (!ok) fails++; console.log('  ' + (ok ? 'ok  ' : 'FAIL') + '  ' + msg); };
const f2 = x => (x == null ? '-' : x.toFixed(2));
const pk = p => (p ? f2(p.max) + ' (' + (p.t >= p.c ? p.clsT + ', tension' : p.clsC + ', compression') + ')' : '-');
(async () => {
  const { spawn } = require('child_process');
  if (SH.S && argv.includes('--write-ref')) { console.error('--write-ref runs unsharded (the reference file holds every row)'); process.exit(2); }
  const all = Object.keys(L.BUILDS), jobs = [], t0 = Date.now();
  for (const p of ['c', 'a', 'b']) for (const k of all) if (SH.take()) jobs.push([k, p]);   // heavy jobs 1-18: the six circuits, then the six a parts, then the six b parts (2 of each a shard)
  const keys = all.filter(k => jobs.some(j => j[0] === k));
  const run = (k, p) => new Promise(res => {
    const c = spawn(process.execPath, [__filename, '--build', k, '--part', p].concat(PHYS ? ['--physics'] : []), { stdio: ['ignore', 'pipe', 'pipe'] }), tk = Date.now();
    let so = '', se = ''; c.stdout.on('data', d => { so += d; }); c.stderr.on('data', d => { se += d; });
    c.on('close', () => { const l = so.split('\n').reverse().find(x => x.indexOf('RESULT ') === 0); const r = l ? JSON.parse(l.slice(7)) : { key: k, err: se.slice(-800) }; r.secs = (Date.now() - tk) / 1000; res(r); });
  });
  // at most 3 at once (each is one core)
  const R = {}; const q = jobs.slice();
  await Promise.all([0, 1, 2].map(async () => { while (q.length) { const [k, p] = q.shift(); R[k + ':' + p] = await run(k, p); } }));
  console.log('(' + ((Date.now() - t0) / 1000).toFixed(0) + ' s, ' + jobs.length + (SH.S ? ' of ' + 3 * all.length : '') + ' build parts of ' + keys.length + ' builds' + SH.tag + '; ' + (PHYS ? 'the members\' physics limits (--physics)' : 'the certificate\'s limits (DMG-D2a, 66_gen_cert.js)') + ')');
  for (const k of keys) {
    const ra = R[k + ':a'], rc = R[k + ':c'], rb = R[k + ':b'], lab = L.BUILDS[k].label;
    console.log(lab + ' (' + [['a', ra], ['c', rc], ['b', rb]].filter(x => x[1]).map(x => x[0] + ' ' + x[1].secs.toFixed(0) + ' s').join(', ') + '):');
    for (const [half, r] of [['a', ra], ['c', rc], ['b', rb]]) {   // (each part where its shard ran it)
    if (!r) continue;
    if (r.err) { yes(false, 'the child ran (' + half + '): ' + r.err); continue; }
    if (half === 'a') {
    console.log('1. the table');
    yes(r.table.noA === 0 && r.table.noMat === 0, r.table.n + ' members, every one with a section and a GEN_CRASH material (' + r.table.mats.join(', ') + ')');
    console.log('2. nothing yields in what it was built for (the margin: the worst member\'s peak force over its yield)');
    if (r.load.cert) yes(r.load.yieldsLim === 0 && r.load.ultBreaks === 0 && r.load.finite && /HELD/.test(r.load.verdict), 'the load test (the certificate): nothing yields to its 3.8 g limit (the worst member ' + pk(r.load.limit) + '); at 5.7 g ' + r.load.verdict + ', ' + r.load.ultSet + ' members set (its first set is past the limit, by design), ' + (r.load.ultBreaks ? r.load.ultBreaks + ' BROKEN' : 'nothing broken') + '; the worst member at 5.7 g ' + pk(r.load.ult));
    else yes(r.load.yields === 0 && r.load.finite && /HELD/.test(r.load.verdict), 'the load test to 5.7 g: ' + r.load.verdict + ', nothing yields; the worst member at 3.8 g ' + pk(r.load.limit) + ', at 5.7 g ' + pk(r.load.ult));
    if (r.pull.naMax != null) yes(r.pull.naMax >= 3.8 && r.pull.yields === 0 && r.pull.finite, 'a flown pull from ' + r.pull.V0.toFixed(0) + ' m/s to the limit (the wing\'s load ' + f2(r.pull.naMax) + ' W; the CG then reading ' + f2(r.pull.nzMax) + ' g): nothing yields; the worst member ' + pk(r.pull.peak));
    else yes(r.pull.nzMax >= 3.8 && r.pull.yields === 0 && r.pull.finite, 'a flown pull from ' + r.pull.V0.toFixed(0) + ' m/s to ' + f2(r.pull.nzMax) + ' g (held ' + f2(r.pull.held) + ' s over 3.7): nothing yields; the worst member ' + pk(r.pull.peak));
    for (const d of r.drop) yes(d.yields === 0 && !d.crashed && d.finite, 'a drop at ' + f2(d.sink) + ' m/s (' + f2(d.sink / 0.3048) + ' ft/s' + (d === r.drop[0] ? ', FAR 23.473' : ', its cap') + '): ' + f2(d.nz) + ' g, nothing yields; the worst member ' + pk(d.peak));
    continue; }   // (half a)
    if (half === 'c') {
    if (!ra) console.log('2. nothing yields in what it was built for (the circuit)');
    yes(r.circuit.yields === 0 && !r.circuit.crashed && r.circuit.finite, 'a circuit with the pilot (' + r.circuit.outcome + ', ' + r.circuit.t.toFixed(0) + ' s, ' + f2(r.circuit.nzMax) + ' g at the most): nothing yields; the worst member ' + pk(r.circuit.peak));
    continue; }   // (part c)
    if (!r.taxi) { console.log('   (a floatplane: the trunk runs are the land builds\')'); continue; }
    console.log('3. a taxi into a trunk, a wingtip brush');
    const tx = r.taxi;
    // (G2015, DMG-NOSE: the dent is the crushable nose's - the spinner crushed - or a member's set; with the nose the 3 m/s
    // taxi sets no member at all: the crush takes it before the engine's lattice is reached)
    // (G2035, DMG-DRIVE2: the prop strikes where its blades are - the base graded it with the trunk 0.9 m out. One physics with
    // DMG-NOSE: the prop struck, and the engine stopped, exactly when the crush passed the spinner; a taxi the spinner takes whole
    // leaves the blades clear of the trunk and the engine idling)
    const struck = !!tx.dmg.propStrike, pastSpinner = !!tx.crushLayer && tx.crushLayer !== 'spinner';
    yes(tx.finite && (tx.dmg.members > 0 || tx.crush > 0) && !tx.dmg.crashed && struck === pastSpinner && (!struck || tx.eng.every(e => !e.running)) && tx.reach - tx.end < 2,
      'taxied at 3 m/s into a trunk: a dent (the nose crushed ' + (100 * (tx.crush || 0)).toFixed(0) + ' cm, its ' + tx.crushLayer + '; ' + tx.dmg.members + ' members set, ' + tx.dmg.breaks + ' of the nose broken, ' + tx.dmg.work.toFixed(0) + ' J), no crash; ' +
      (struck ? 'the prop struck, the engine stopped' : 'the spinner took it - the blades never met the trunk, the engine ' + (tx.eng.every(e => e.running) ? 'idling' : 'stopped')) + '; back ' + (tx.reach - tx.end).toFixed(2) + ' m from where it stopped');
    yes(r.brush.finite && r.brush.hits > 0 && !r.brush.dmg.crashed, 'a wingtip into a trunk at walking pace (1.4 m/s): touched (' + r.brush.hits + ' contacts), ' + r.brush.dmg.members + ' members set, no crash');
    console.log('4. a flight into a trunk at 30 m/s');
    for (const fl of r.fly) {
      const wing = fl.dmg.brokenCls.filter(c => c === 'wing').length;
      yes(fl.finite && fl.dmg.crashed && wing > 0 && fl.keMax <= fl.ke0 * 1.001,
        (fl.off ? 'the wing ' + fl.off + ' m out' : 'the centreline') + ': CRASHED (' + fl.dmg.reason + ' at ' + f2(fl.dmg.at) + ' s), ' + fl.dmg.breaks + ' members broken (' + wing + ' of the wing), ' + (fl.dmg.work / 1000).toFixed(1) + ' kJ of plastic work, ' + f2(fl.dmg.gPeak) + ' g; finite; the kinetic energy at most ' + (100 * fl.keMax / fl.ke0).toFixed(1) + ' % of the impact\'s');
    }
    console.log('5. reset heals');
    yes(r.reset.same && r.reset.crashedBefore, 'after a crash, reset() and the same taxi: the fresh sim\'s bits (' + r.reset.a + ' / ' + r.reset.b + ')');
    }   // (the halves)
  }
  for (const k of keys) {
    const r = R[k + ':b']; if (!r || r.err || !r.water) continue;
    console.log('6. the water - ' + L.BUILDS[k].label);
    for (const w of r.water) {
      if (w.skip) { console.log('  --    ' + w.lab + ': needs GEAR-WATER 2\'s wet body (32_hydro.js wetBuild), not in this core - skipped'); continue; }
      // G2369 (DMG-BUNDLE-GREEN): a member past its limit SETS where it is ductile and BREAKS where it is brittle (a lug, a
      // fitting: no set) - the twin's float nose-in on the certificate breaks its float struts' lugs (1.12) and its boom's
      // root bay (a cluster cut) and sets nothing. Under 1, nothing sets (a cluster's cut may still part: D3's own limit)
      const d = w.dmg, same = w.peak.max >= 1 ? (d.members > 0 || d.breaks > 0) : d.members === 0;
      const what = w.lab + ': the worst member ' + pk(w.peak) + '; ' + d.members + ' set' + (d.members ? ' ' + JSON.stringify(w.yieldedCls) : '') + ', ' + d.breaks + ' broken'
        + (w.slam != null ? ', the slam ' + w.slam.toFixed(0) + ' kPa, ' + w.holed + ' hull slice(s) holed' : '') + ', ' + f2(d.gPeak) + ' g, '
        + (d.crashed ? 'CRASHED (' + d.reason + ')' : d.dented ? 'dented, no crash' : 'no damage');
      yes(w.finite && same && (!w.severe || (d.members > 0 && d.breaks > 0 && d.crashed)), what + (w.severe ? ' - must yield, break and crash' : '') + '; the damage follows the beams\' own loads');
    }
  }
  // 7. the 30 m/s ensemble (G2354)
  {
    const ia = argv.indexOf('--ens'), N = ia >= 0 ? +argv[ia + 1] : 16, WRITE = argv.includes('--write-ref');
    const refF = path.join(__dirname, 'fixtures', 'treecrash_ensemble_ref.json'), fs = require('fs'), os = require('os');
    const ref = fs.existsSync(refF) ? JSON.parse(fs.readFileSync(refF, 'utf8')) : null, out = { n: N, amp: L.ENS_AMP, rows: {} };
    const certDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tcens-')), te = Date.now();
    console.log('7. the 30 m/s crash as an ensemble of ' + N + ' (the start nudged by up to ' + L.ENS_AMP + ' m; a regression = the distribution moves, Mann-Whitney p < ' + L.ENS_P + ')');
    for (const k of ['cub', 'jodel', 'metal']) for (const id of ['trunk0', 'trunk25']) {
      if (!SH.take()) continue;   // heavy jobs 19-24: the ensemble rows
      let E; try { E = await L.ensemble(k, id, { n: N, jobs: 3, certDir }); } catch (e) { yes(false, k + ' ' + id + ': the ensemble ran - ' + e.message); continue; }
      const tag = k + '/' + id, M = E.members;
      out.rows[tag] = { stats: E.stats, members: M.map(m => ({ seed: m.seed, hash: m.hash, broken: m.broken, pieces: m.pieces, work: +m.work.toFixed(1), mountOff: m.mountOff, cowlOff: m.cowlOff })) };
      const desc = L.ENS_FIELDS.map(f => f + ' ' + L.ensLine(E, f)).join(', ');
      yes(M.every(m => m.finite && m.crashed && m.wing > 0 && m.keMax <= m.ke0 * 1.001), L.BUILDS[k].label + ', ' + L.STANDARD[id].label + ': every member crashed, a wing member broken, finite, the energy bounded - ' + desc + ' (kJ for the work)');
      const R0 = ref && ref.rows && ref.rows[tag];
      if (!R0 || WRITE) { console.log('        (no reference' + (WRITE ? ': --write-ref' : '') + ')'); if (!WRITE) yes(false, tag + ': a stored reference distribution'); continue; }
      const cmp = L.ensCompare({ members: R0.members }, { members: out.rows[tag].members });   // (both as stored: the work to 0.1 J)
      const moved = L.ENS_FIELDS.filter(f => cmp[f].moved);
      yes(!moved.length, tag + ' against the reference: ' + L.ENS_FIELDS.map(f => f + ' ' + (cmp[f].moved ? 'MOVED ' : '') + 'p ' + cmp[f].p.toFixed(3)).join(', ') +
        (moved.length ? ' - ' + moved.map(f => f + ' median ' + cmp[f].a.median + ' -> ' + cmp[f].b.median + ' (pooled p10-p90 spread ' + cmp[f].pooled.toFixed(1) + ')').join('; ') : ''));
    }
    try { fs.rmSync(certDir, { recursive: true, force: true }); } catch (e) { /* stays */ }
    console.log('        (the ensembles: ' + ((Date.now() - te) / 1000).toFixed(0) + ' s)');
    if (WRITE) { fs.writeFileSync(refF, JSON.stringify(out)); console.log('        the reference written: ' + path.relative(path.join(__dirname, '..'), refF)); }
  }
  console.log('  ' + (checks - fails) + '/' + checks + ' checks');
  console.log('GATE TREECRASH: ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
})();
