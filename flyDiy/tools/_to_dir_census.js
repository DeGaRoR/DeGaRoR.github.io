// _to_dir_census.js (Pilot, 25 Dec; A0's census for TO-NEAR-GROUND / LIFTOFF-GROUND 2) - NO FLYING. Every land strip x
// the user's Cub, the C172 F-HCSN, the Jodel, the DC-3 (candidate) - calm, and 10 kt (5.14 m/s) down the strip from each
// end: the take-off way the pilot chooses (ap.takeoffDir after setRoute, ap.dirWhy) and, where the tree has it, the
// refusal's own test (ap.toNearRefuse: the ground 0-300 m past the end, from a lift-off at the strip's 90 %). One JSON
// line per case; run it on two trees and diff (`--diff a.jsonl b.jsonl` prints the ways that change and the new refusals).
//   node tools/_to_dir_census.js > out.jsonl          (needs tools/flight_core.js built)
//   node tools/_to_dir_census.js --diff base.jsonl p.jsonl
'use strict';
const fs = require('fs'), path = require('path');
if (process.argv[2] === '--diff') {
  const rd = f => new Map(fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)).map(r => [r.id, r]));
  const A = rd(process.argv[3]), B = rd(process.argv[4]);
  let nW = 0, nR = 0, n = 0;
  for (const [id, b] of B) { const a = A.get(id); n++;
    if (!a) { console.log('ONLY-P  ' + id); continue; }
    const turned = a.hdg != null && b.hdg != null && Math.abs(((b.hdg - a.hdg + 540) % 360) - 180) > 90;
    if (turned) { nW++; console.log('WAY     ' + id + ': ' + a.hdg + ' -> ' + b.hdg + ' deg | base: ' + (a.why || '') + ' | P: ' + (b.why || '')); }
    if (b.ref && b.ref.refuse) { nR++; console.log('REFUSE  ' + id + ': needs ' + (b.ref.g * 100).toFixed(1) + '% from the lift-off, climbs ' + (b.ref.climb * 100).toFixed(1) + '% (way ' + b.hdg + ' deg' + (turned ? ', turned' : '') + ')'); }
    if (a.err || b.err) console.log('ERROR   ' + id + ': base ' + (a.err || '-') + ' | P ' + (b.err || '-'));
  }
  console.log('CENSUS ' + n + ' cases: ' + nW + ' ways change, ' + nR + ' refusals');
  process.exit(0);
}
const C = require('./flight_core.js'), LB = require('./_load_build.js');
const ROOT = path.join(__dirname, '..');
const PLANES = [['cub', 'builds/cub_2026-09-20_corrected.json'], ['c172', 'builds/cessna172r_2026-11-08.json'],
                ['jodel', 'builds/jodel_2026-09-20_corrected.json'], ['dc3', 'builds/candidates/dc3_2026-10.json']];
// THE GAME'S WORLD (_tour_lib tourWorld: the island's premises, its obstacles and trunks) - C.makeWorld() is the bare test field
const IN = require('./island_node.js'), TR = require('./_tour_lib.js');
const mkW = () => TR.tourWorld(C, IN, fs).W;
const W0 = mkW();
const strips = W0.aerodromes.filter(a => a && a.kind !== 'meadow' && !(a.surface && a.surface.cls === 'water') && !a.hydro && a.len > 0);
const home = W0.aerodromes.find(a => a.id === 'HOME');
const defs = PLANES.map(([k, f]) => { try { const spec = LB.loadBuild(path.join(ROOT, f)).spec; return [k, C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(spec))))]; } catch (e) { return [k, null, e.message]; } });
for (const wk of ['calm', 'w0', 'w1']) {
  const W = mkW();
  for (const a of strips) {
    const u = [Math.cos(a.hdg), Math.sin(a.hdg)], ws = 5.14;
    const wv = wk === 'calm' ? [0, 0] : wk === 'w0' ? [u[0] * ws, u[1] * ws] : [-u[0] * ws, -u[1] * ws];
    if (W.setWind) W.setWind({ base: [wv[0], 0, wv[1]], gust: 0 });
    for (const [k, def, e0] of defs) {
      const id = a.id + ':' + k + ':' + wk, row = { id };
      if (!def) { row.err = 'build: ' + e0; console.log(JSON.stringify(row)); continue; }
      try {
        const sim = C.makeSim(def, W); sim.reset(0);
        C.placeAtAerodrome(sim, a);
        const ap = C.makePilot(sim, def, W);
        const b = a.id === 'HOME' ? (W.aerodromes.find(x => x.id === 'w3') || home) : home;
        // (the flight's first departure, _tour_lib flyLeg's way: off the stand, the site's way out; the way is planned on the pilot's
        //  first steps - planDeparture - so it is stepped until ap.takeoffDir is set, 20 s at most, the engine's own taxi)
        ap.setRoute(a, b); if (typeof ap.departFrom === 'function') ap.departFrom(a, b, C.siteOf ? C.siteOf(a.id) : null);
        for (let i = 0; i < 1200 && !ap.takeoffDir; i++) { ap.update(1 / 60); sim.step(1 / 60); }
        const t = ap.takeoffDir;
        row.hdg = t ? Math.round(((Math.atan2(t[1], t[0]) * 180 / Math.PI) + 360) % 360) : null;
        row.why = ap.dirWhy || null;
        row.ref = typeof ap.toNearRefuse === 'function' ? ap.toNearRefuse() : null;
      } catch (e) { row.err = String(e && e.message || e).slice(0, 160); }
      console.log(JSON.stringify(row));
    }
  }
}
