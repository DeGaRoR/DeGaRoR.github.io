#!/usr/bin/env node
// GATE TESTFIELD (G3790-G3794, PHONE-TESTFLIGHT): THE TEST FIELD - the flat world the phone's test flight flies on and the
// desktop's GRAPHICS > World pills offer ("Test field"). The user, 27 Oct: "On the phone, I think I'd still like a test
// flight ... 1 building, 1 runway, and some infinite thing. Only ability is to do a circuit ... We should also be able to
// run the checks."
//
// What is held:
//   THE WORLD     makeWorld(0, { flat: true }): the ground 0 at the strip, at the domain's corners and past them; HOME
//                 alone (the analytic record: the same place, heading, length, touchdown zone and site, whose hangar is
//                 the one building); no water anywhere but the Lab's water lane (WS-476: waterH -Infinity off it, no reach, no
//                 lake), no settlement, road or
//                 building box, no generated strip, no tree; every surface off the strip GRASS; world.flat says so.
//                 SMALL: made in < 100 ms with < 8 MB of heap (the phone's ceiling - the island's ~2 GB killed Chrome
//                 on the S20, 2 Oct); the analytic world's made beside it for the number.
//   THE TRUNK     without the switch the analytic world is untouched (its HOME, its SEA lane, its trees, its water:
//                 GATE WORLD holds the goldens; this checks the switch is not on by default).
//   THE CIRCUITS  the Cub, the Jodel and the Cessna 172 (the validated builds, as the game loads them) each fly the
//                 pilot's own circuit off HOME on the flat world and ARRIVE: STOPPED, outcome completed, stopped at HOME,
//                 no crash, a touchdown under 3 m/s. And the Cub flies the SAME circuit on the analytic world: the
//                 (WS-476) and the Cessna on floats (the stock card, as the game loads it) flies the pilot's water circuit off
//                 the Lab's water lane: off the water, around, back onto the lane's water, STOPPED on it, no crash.
//                 flat field flies as the field the pilot was tuned on (arrival time within 3 s, the same phases).
//   THE WATER     (WS-476, the user 22 Dec: "what about floats? ... a simple blue surface and markers, and proper physics as
//                 always"): a water body beside the strip on the side away from the apron, beyond the painted name: the ground
//                 under 0 inside it, waterH 0 over it, its surface WATER; the SEA record (kind water) on it with its spawn on
//                 the water 35 m inside its near end; clear of HOME's box and of the name's band.
//   THE PAGE      the loader publishes { id: 'testfield', name: 'Test field' } and boots it (no island fetched); the
//                 world's boot passes flat; the physics worker makes the same flat world (sim_link's world message);
//                 the phone profile's flight variant boots the test field.
//
//   node tools/_testfield_check.js            the gate
//   node tools/_testfield_check.js --fly <k>  one flight, as a JSON line (the gate's child process; k: cub, jodel, c172, cubA)
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const T = __dirname, ROOT = path.join(T, '..');

const FILES = { cub: 'builds/cub_2026-09-20_corrected.json', jodel: 'builds/jodel_2026-09-20_corrected.json',
                c172: 'builds/cessna172r_2026-11-08.json' };
const FLIGHTS = { cub: { build: 'cub', flat: true }, jodel: { build: 'jodel', flat: true }, c172: { build: 'c172', flat: true },
                  cubA: { build: 'cub', flat: false }, cubS: { build: 'cub', flat: true, analyticStrip: true },
                  c172f: { validated: 'floats', flat: true, sea: true } };
// (cubS, 22 Dec 2026: the test field with HOME put back to the analytic record's strip - place, length, touchdown zone - so the A/B
//  against cubA compares the SAME strip, flat ground vs the analytic world, as the check did before the test strip became 2325 m)

// ONE FLIGHT: the pilot's own circuit off HOME, as GATE ACCEPT's flight starts one (settled 10 s, makePilot)
function fly(name) {
  const K = FLIGHTS[name];
  if (!K) throw new Error('unknown flight ' + name);
  const L = require(path.join(T, '_treecrash_lib.js')), LB = require(path.join(T, '_load_build.js')), C = L.core();
  const wall0 = Date.now();
  const def = C.buildGen(C.genMigrateSpec((K.validated ? LB.loadValidated(K.validated) : LB.loadBuild(FILES[K.build])).spec));
  const W = K.flat ? C.makeWorld(0, { flat: true }) : C.makeWorld();
  if (K.sea) return flySea(name, K, C, def, W, wall0);
  if (K.analyticStrip) { const hA = C.makeWorld().aerodromes.find(a => a.id === 'HOME'), h = W.aerodromes[0];
    h.x = hA.x; h.len = hA.len; h.tdz = hA.tdz.slice(); }
  const sim = C.makeSim(def, W); sim.reset(0);
  for (let i = 0; i < 600; i++) sim.step(1 / 60);
  const ap = C.makePilot(sim, def, W);
  const phases = [];
  let n = 0, last = '', bad = false;
  while (ap.phase !== 'STOPPED' && n++ < 60 * 900) {
    ap.update(1 / 60); sim.step(1 / 60);
    if (sim.stats().bad) { bad = true; break; }
    if (ap.phase !== last) { last = ap.phase; phases.push([Math.round(ap.t), last]); }
  }
  const cg = sim.cgPos(), td = ap.tdInfo, D = sim.damage ? sim.damage() : null;
  return { name, flat: K.flat, bad, phase: ap.phase, outcome: (ap.report && ap.report.outcome) || null, t: Math.round(ap.t),
           at: C.acceptStopAt ? C.acceptStopAt(W, cg[0], cg[2]) : null, sink: td ? +td.sink.toFixed(2) : null,
           V: td ? +(td.V * 3.6).toFixed(0) : null, crashed: !!(D && D.crashed), reason: D ? D.reason : null, phases,
           wallMs: Date.now() - wall0 };
}

// WS-476: THE WATER CIRCUIT - as GATE SEAPLANE flies one (placed on the lane's spawn, the route lane to lane, no settle): the run on the
// water (spawn to the aeroplane two whole seconds dry), the touch back on the water, the stop
function flySea(name, K, C, def, W, wall0) {
  const sea = W.aerodromes.find(a => a.kind === 'water');
  if (!sea) return { name, error: 'no water lane on the field' };
  const sim = C.makeSim(def, W); sim.reset(0); C.placeAtAerodrome(sim, sea);
  const ap = C.makePilot(sim, def, W); ap.setRoute(sea, sea);
  const phases = [], wetOf = () => sim.hydro.floats.reduce((a, x) => a + x.wet, 0) > 0;
  const p0 = sim.cgPos().slice();
  let n = 0, last = '', bad = false, dryFrom = null, lift = null, touch = null, airborne = false, maxOff = 0, maxAlt = 0, T = 0;
  const offOf = (x, z) => Math.abs(-(x - sea.x) * Math.sin(sea.hdg) + (z - sea.z) * Math.cos(sea.hdg));
  while (ap.phase !== 'STOPPED' && n++ < 60 * 900) {
    ap.update(1 / 60); sim.step(1 / 60); T += 1 / 60;
    if (sim.stats().bad) { bad = true; break; }
    if (ap.phase !== last) { last = ap.phase; phases.push([Math.round(ap.t), last]); }
    const cg = sim.cgPos(), wet = wetOf();
    maxAlt = Math.max(maxAlt, cg[1]);
    if (wet) maxOff = Math.max(maxOff, offOf(cg[0], cg[2]));
    if (!airborne) { if (!wet && dryFrom == null && T > 2) dryFrom = { t: T, x: cg[0], z: cg[2] }; if (wet) dryFrom = null;
      if (dryFrom && T - dryFrom.t >= 2) { airborne = true; lift = dryFrom; } }
    else if (!touch && wet) touch = { t: T, x: cg[0], z: cg[2], depth: W.waterH(cg[0], cg[2]) - W.terrainH(cg[0], cg[2]) };
  }
  const cg = sim.cgPos(), D = sim.damage ? sim.damage() : null, td = ap.tdInfo, r1 = v => Math.round(v * 10) / 10;
  return { name, flat: K.flat, sea: true, bad, phase: ap.phase, outcome: (ap.report && ap.report.outcome) || null, t: Math.round(ap.t),
           at: C.acceptStopAt ? C.acceptStopAt(W, cg[0], cg[2]) : null, sink: td ? +td.sink.toFixed(2) : null, V: td ? +(td.V * 3.6).toFixed(0) : null,
           crashed: !!(D && D.crashed), reason: D ? D.reason : null, phases, start: [r1(p0[0]), r1(p0[2])],
           lift: lift ? { t: r1(lift.t), x: r1(lift.x), z: r1(lift.z), run: r1(Math.hypot(lift.x - p0[0], lift.z - p0[2])) } : null,
           touch: touch ? { t: r1(touch.t), x: r1(touch.x), z: r1(touch.z), depth: r1(touch.depth) } : null,
           stop: [r1(cg[0]), r1(cg[2])], stopWet: W.waterH(cg[0], cg[2]) > W.terrainH(cg[0], cg[2]), maxOff: r1(maxOff), maxAlt: Math.round(maxAlt),
           wallMs: Date.now() - wall0 };
}

function flyAll() {
  const names = Object.keys(FLIGHTS), out = {};
  return Promise.all(names.map(name => new Promise(res => {
    const p = cp.spawn(process.execPath, [__filename, '--fly', name], { stdio: ['ignore', 'pipe', 'pipe'] });
    let so = '', se = '';
    p.stdout.on('data', d => { so += d; }); p.stderr.on('data', d => { se += d; });
    p.on('close', code => {
      const line = so.trim().split('\n').filter(s => s.startsWith('{')).pop();
      try { out[name] = JSON.parse(line); } catch (e) { out[name] = { name, error: 'exit ' + code + ': ' + (se || so).trim().split('\n').slice(-3).join(' | ') }; }
      res();
    });
  }))).then(() => out);
}

async function main() {
  const L = require(path.join(T, '_treecrash_lib.js')), C = L.core();
  let checks = 0, fails = 0;
  const check = (ok, what) => { checks++; if (!ok) fails++; console.log('  ' + (ok ? 'ok  ' : 'FAIL') + ' ' + what); };

  // ---- THE WORLD
  console.log('THE WORLD');
  const flights = flyAll();   // the four in their own processes meanwhile
  if (global.gc) global.gc();
  const h0 = process.memoryUsage().heapUsed, t0 = Date.now();
  const F = C.makeWorld(0, { flat: true });
  const msF = Date.now() - t0, mbF = (process.memoryUsage().heapUsed - h0) / 1e6;
  const t1 = Date.now(), A = C.makeWorld(), msA = Date.now() - t1;
  console.log('  made in ' + msF + ' ms, ' + mbF.toFixed(1) + ' MB of heap (the analytic world: ' + msA + ' ms)');
  check(F.flat === true && A.flat === false, 'world.flat: true on the test field, false on the analytic world');
  check(msF < 100, 'the test field is made in < 100 ms (' + msF + ')');
  check(mbF < 8, 'the test field takes < 8 MB of heap (' + mbF.toFixed(1) + ')');
  const pts = [[-520, 0], [0, 0], [3000, -5000], [-6460, -2680], [0, 2000], [11999, 11999], [-12000, 12000], [30000, -40000]];
  check(pts.every(([x, z]) => F.terrainH(x, z) === 0), 'the ground is 0 at the strip, the old peak, the old sea, the corners and past them');
  // (re-pinned 22 Dec 2026, WS-476: the user asked for water on the test field - "what about floats? ... a simple blue surface and markers, and
  //  proper physics" - so the field is dry everywhere BUT the Lab's water lane; these points are all off it, and THE WATER below holds the lane's
  //  rectangle exactly: water at 0 strictly inside it, none outside)
  check(pts.every(([x, z]) => F.waterH(x, z) === -Infinity), 'no water off the Lab\'s lane: the strip, the old peak, the old sea, the corners (waterH -Infinity)');
  // (re-pinned 22 Dec 2026, WS-476: the user asked for water on the test field - "what about floats? ... a simple blue surface and markers"; the
  // registry is HOME and the Lab's water lane, SEA, and nothing else)
  check(F.aerodromes.length === 2 && F.aerodromes[0].id === 'HOME' && F.aerodromes[1].id === 'SEA' && F.aerodromes[1].kind === 'water',
        'HOME and the Lab\'s water lane (SEA) alone in the registry (' + F.aerodromes.map(a => a.id).join(', ') + ')');
  const hA = A.aerodromes.find(a => a.id === 'HOME'), hF = F.aerodromes[0];
  // (re-pinned 22 Dec 2026, A0: the user asked "give the test runway the same length as 13/31" - Jolene's 13/31, 2325 m - then "the apron
  //  is not at the start of the runway anymore... Should be at the start", validated live "looks good. all agreed" (7affbc945, 3d278f7d6):
  //  the strip keeps the analytic record's apron end (x + len/2), its line (z), heading, width and elevation, is 2325 m long, grows away from
  //  the apron, and its touchdown target stays 20 % in (G381). Every field is still checked exactly.)
  const endA = hA.x + hA.len / 2, endF = hF.x + hF.len / 2, tdzF = [hF.x - hF.len / 2 + 0.2 * hF.len, hF.z];
  check(Math.abs(endF - endA) < 1e-9 && ['z', 'hdg', 'wid', 'elev'].every(k => hF[k] === hA[k]) && hF.len === 2325 && hF.len > hA.len
        && JSON.stringify(hF.tdz) === JSON.stringify(tdzF),
        'HOME is the analytic record at its apron end (place, line, heading, width, elevation), 2325 m long (13/31), touchdown 20 % in (' + hA.len + ' -> ' + hF.len + ' m)');
  // (re-pinned 19 Dec 2026, WS-391: the user asked for a paved strip on the test field - "one runway as simple as possible ... preferably paved")
  check(hF.surface === F.SURFACE.PAVED, 'HOME is paved on the test field (surface ' + hF.surface + ')');
  const site = typeof C.siteOf === 'function' ? C.siteOf('HOME') : (typeof C.AIRFIELD_SITE !== 'undefined' ? C.AIRFIELD_SITE : null);
  if (site) check(!!site.hangar && (site.buildings || []).length === 0, 'its site: the hangar, the one building');
  check(F.trees.length === 0 && F.treesNear(-520, 0, []).length === 0, 'no tree (' + F.trees.length + ')');
  check(F.settlements.length === 0 && F.roadNet.roads.length === 0 && F.roadNet.buildings.length === 0, 'no settlement, road or building box');
  // (WS-476: the Lab's lane is not a bake lake - the bake stays empty, the lane is its own rectangle, held in THE WATER)
  check(F.genStrips.n === 0 && F.hydro.rivers.length === 0 && F.hydro.lakeCount === 0, 'no generated strip, no river, no bake lake (the Lab\'s lane is its own rectangle)');
  const onHome = (x, z) => Math.abs(x - hF.x) <= hF.len / 2 && Math.abs(z - hF.z) <= hF.wid / 2;   // (HOME lies along x)
  check(pts.every(([x, z]) => F.surface(x, z) === (onHome(x, z) ? F.SURFACE.PAVED : F.SURFACE.GRASS)), 'grass everywhere off the strip, paved on it');
  // ---- THE WATER (WS-476)
  console.log('THE WATER');
  const S = F.aerodromes.find(a => a.kind === 'water');
  if (S) {
    const inS = (x, z, m) => Math.abs(x - S.x) <= S.len / 2 + m && Math.abs(z - S.z) <= S.wid / 2 + m;   // (the lane lies along x)
    console.log('  the lane: ' + S.len + ' x ' + S.wid + ' m, centre ' + S.x + ', ' + S.z + ', spawn ' + S.spawn + ', touchdown target ' + S.tdz);
    check(F.waterH(S.x, S.z) === 0 && F.terrainH(S.x, S.z) < -2 && F.surface(S.x, S.z) === F.SURFACE.WATER, 'its middle: water at 0 over a bed under 2 m, surface WATER');
    check(F.waterH(S.spawn[0], S.spawn[1]) === 0 && F.waterH(S.spawn[0], S.spawn[1]) - F.terrainH(S.spawn[0], S.spawn[1]) > 2, 'its spawn on the water, over 2 m deep');
    // THE RECTANGLE, EXACTLY: a 5 m lattice over the lane and 40 m round it (offset 0.5 m off every edge line), and points 1 cm either side of
    // each edge: water at level 0 over a bed under 0 strictly inside the box (the registry box: 20 m ends, 6 m sides), none and dry ground at 0 outside
    { const hl = S.len / 2 + 20, hw = S.wid / 2 + 6; let n = 0, badP = null;
      const test = (x, z) => { n++; const inside = Math.abs(x - S.x) < hl && Math.abs(z - S.z) < hw, w = F.waterH(x, z), t = F.terrainH(x, z);
        const ok = inside ? (w === 0 && t < 0) : (w === -Infinity && t === 0); if (!ok && !badP) badP = [x, z, w, t]; };
      for (let x = S.x - hl - 40.5; x <= S.x + hl + 40; x += 5) for (let z = S.z - hw - 40.5; z <= S.z + hw + 40; z += 5) test(x, z);
      for (const e of [-0.01, 0.01]) { for (const sx of [-1, 1]) test(S.x + sx * (hl + e), S.z); for (const sz of [-1, 1]) test(S.x, S.z + sz * (hw + e)); }
      check(!badP, 'the water is the rectangle ' + (2 * hl) + ' x ' + (2 * hw) + ' m at level 0 exactly (' + n + ' points' + (badP ? '; wrong at ' + badP.join(', ') : '') + ')'); }
    const corners = [[S.len / 2 + 19, S.wid / 2 + 5], [-(S.len / 2 + 19), -(S.wid / 2 + 5)]].map(([u, v]) => [S.x + u, S.z + v]);
    check(corners.every(([x, z]) => F.waterH(x, z) === 0 && F.surface(x, z) === F.SURFACE.WATER), 'water to its registry box\'s margin (20 m ends, 6 m sides)');
    const outs = [[S.x + S.len / 2 + 22, S.z], [S.x, S.z + S.wid / 2 + 8], [S.x, S.z - S.wid / 2 - 8]];
    check(outs.every(([x, z]) => F.waterH(x, z) === -Infinity && F.terrainH(x, z) === 0 && F.surface(x, z) === F.SURFACE.GRASS), 'dry grass at 0 just past it');
    check(!inS(hF.x + hF.len / 2, hF.z, 60) && !inS(hF.x - hF.len / 2, hF.z, 60) && Math.abs(S.z - hF.z) - S.wid / 2 - 6 > hF.wid / 2 + 110,
          'clear of HOME and of the painted name (its band to 110 m off the centreline; the water\'s edge ' + (Math.abs(S.z - hF.z) - S.wid / 2 - 6) + ' m off)');
    const site2 = site && site.apron ? site.apron : null;
    if (site2) check(Math.sign((site2.z0 + site2.z1) / 2 - hF.z) !== Math.sign(S.z - hF.z), 'on the side away from the apron');
  } else check(false, 'the Lab\'s water lane: none on the field');
  // ---- THE TRUNK
  console.log('THE TRUNK');
  check(!!A.aerodromes.find(a => a.id === 'SEA') && A.trees.length > 1000 && A.hydro.rivers.length > 0 && A.terrainH(-6460, -2680) > 100,
        'without the switch the analytic world stands whole (SEA, ' + A.trees.length + ' trees, ' + A.hydro.rivers.length + ' reaches, the peak)');
  const B = C.makeWorld(0, {});
  check(B.flat === false && B.aerodromes.length === A.aerodromes.length, 'makeWorld(0, {}) is the analytic world');

  // ---- THE PAGE (the source the page runs)
  console.log('THE PAGE');
  const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
  const build = rd('tools/build.js'), wb = rd('src/viewer/world_boot.js'), link = rd('src/viewer/sim_link.js'), prof = rd('src/viewer/profile.js');
  check(/\{ id: 'testfield', name: 'Test field' \}/.test(build), 'the loader publishes the Test field in FLYDIY_WORLDS');
  check(/name === 'testfield'/.test(build), 'the loader boots the test field (no island fetched)');
  check(/flat: window\.FLYDIY_WORLD === 'testfield'/.test(wb), 'the world\'s boot passes flat on the test field');
  check(/flat: !!world\.flat/.test(link), 'the physics worker makes the same flat world');
  check(/boot: 'testfield'/.test(prof) && /flydiy\.phone\.fly/.test(prof), 'the phone\'s flight variant boots the test field (the sessionStorage intent)');

  // ---- THE CIRCUITS
  console.log('THE CIRCUITS');
  const R = await flights;
  for (const k of ['cub', 'jodel', 'c172']) {
    const f = R[k];
    if (f.error) { check(false, k + ': ' + f.error); continue; }
    console.log('  ' + k + ': ' + f.phase + ' ' + f.outcome + ' at ' + f.at + ', ' + f.t + ' s, touchdown ' + f.sink + ' m/s at ' + f.V + ' km/h (' + (f.wallMs / 1000).toFixed(0) + ' s wall)');
    check(!f.bad && !f.crashed && f.phase === 'STOPPED' && f.outcome === 'completed' && f.at === 'HOME' && f.sink != null && f.sink < 3,
          k + ' flies the circuit on the test field and arrives' + (f.crashed ? ' (crashed: ' + f.reason + ')' : ''));
  }
  { const w = R.c172f;
    if (!w || w.error) check(false, 'c172f: ' + ((w && w.error) || 'no flight'));
    else {
      console.log('  c172f (floats, the water lane): ' + w.phase + ' ' + w.outcome + ' at ' + w.at + ', ' + w.t + ' s; run on the water ' + (w.lift ? w.lift.run + ' m (' + w.lift.t + ' s)' : 'none') +
                  ', touch ' + (w.touch ? w.touch.x + ', ' + w.touch.z + ' (' + w.touch.depth + ' m deep) at ' + w.sink + ' m/s' : 'none') + ', stop ' + w.stop + ', widest ' + w.maxOff + ' m off the centreline afloat, top ' + w.maxAlt + ' m');
      check(!w.bad && !w.crashed && w.phase === 'STOPPED' && !!w.lift && !!w.touch && w.stopWet && w.touch.depth > 1 && w.maxOff < 100,
            'the Cessna on floats flies the water circuit off the Lab\'s lane and stops on it' + (w.crashed ? ' (crashed: ' + w.reason + ')' : ''));
    }
  }
  const a = R.cubA, f = R.cub;
  if (a && !a.error && f && !f.error) {
    console.log('  cub on the analytic world: ' + a.phase + ' ' + a.outcome + ' at ' + a.at + ', ' + a.t + ' s');
    // (re-pinned 22 Dec 2026, A0: the test strip is 2325 m now (13/31, the user 22 Dec) while HOME on the analytic world keeps its own
    //  length, so cub (the 2325 m strip) and cubA no longer fly the same strip. The A/B keeps its old bounds - within 3 s, the same phases
    //  one for one - between cubA and cubS, the test field with HOME put back to the analytic strip: flat ground vs the analytic world on
    //  the SAME strip, the question this check always asked. The 2325 m circuit is checked above (flies and arrives).)
    const s2 = R.cubS;
    if (s2 && !s2.error) {
      console.log('  cub on the test field, analytic strip: ' + s2.phase + ' ' + s2.outcome + ' at ' + s2.at + ', ' + s2.t + ' s');
      check(Math.abs(a.t - s2.t) <= 3 && a.phases.map(p => p[1]).join() === s2.phases.map(p => p[1]).join(),
            'the Cub flies the same circuit on the analytic world as on the flat field, same strip (' + a.t + ' s vs ' + s2.t + ' s, the same phases)');
    } else check(false, 'the Cub same-strip A/B: ' + ((s2 && s2.error) || 'no flight'));
    check(a.phases.map(p => p[1]).join() === f.phases.map(p => p[1]).join(),
          'the 2325 m circuit has the same phases as the analytic one (' + f.t + ' s vs ' + a.t + ' s)');
  } else check(false, 'the Cub A/B: ' + ((a && a.error) || (f && f.error) || 'no flight'));
  try { fs.mkdirSync(path.join(ROOT, 'reports', 'evidence', 'TESTFIELD'), { recursive: true });
        fs.writeFileSync(path.join(ROOT, 'reports', 'evidence', 'TESTFIELD', 'flights.json'), JSON.stringify(R, null, 1)); } catch (e) {}

  console.log('  ' + checks + ' checks, ' + fails + ' failed');
  console.log('GATE TESTFIELD: ' + (fails === 0 ? 'PASS' : 'FAIL'));
  process.exitCode = fails === 0 ? 0 : 1;
}

if (process.argv[2] === '--fly') { console.log(JSON.stringify(fly(process.argv[3]))); }
else main().catch(e => { console.log(String(e && e.stack || e)); console.log('GATE TESTFIELD: FAIL'); process.exitCode = 1; });
