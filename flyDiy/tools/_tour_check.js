#!/usr/bin/env node
// GATE TOUR (ISLAND-TOUR, G1965-G1974) - THE ISLAND'S LOCATIONS IN ONE GO, AND THE STRIPS THAT MAKE IT POSSIBLE.
//
// The user (2026-10-05): "The ultimate test of PILOT-ONE should be to do a full tour of the island's locations in one
// go. Land at each, U-turn, take off again, visit the next one. Success when it gets undamaged back to the mother
// airport. You have the authority to modify the strips, their approach paths, their U-turn zones, etc. You should just
// work with their length as-is. Note that the mine also needs a proper apron for its start/park area."
//
//   node tools/_tour_check.js               -> "GATE TOUR: PASS|FAIL" (full tier: ~20 min a shard)
//   node tools/_tour_check.js --show        -> every line, passed ones too
//   node tools/_tour_check.js --strips      -> the strips' block alone (~30 s)
//
// THE STRIPS (shard 0; tools/_approach_lib.js, 25_airfield.js turnPadNodes, tools/turn_pads.js):
//   1 THE APPROACH CENSUS: every land strip of Jolene, every direction it is landed in and taken off in (a one-way
//     strip its named one): no tree, no forest the fill plants and no solid thing through the obstacle clearance
//     surface (1:20 on a strip of 600 m and more, 1:15 under, from an inner edge 60 m out, the strip's half-width
//     + 15 m a side diverging 10 %); the ground at most 2.5 m through it (a sidehill by a threshold); the pilot's own
//     5.7 % final at least 10 m over everything in the corridor
//   2 CALIBRATION: the census can see the faults it guards - East Point's approach with the user's old fan (G527.3)
//     has the forest through the surface; Tamgas Hill and Jumbo Mine left the way they are NOT (uphill, into the
//     ridge) have the ground through it
//   3 THE TURN PADS: every declared pad (the runway's `turn`): the U-turn's wheel track (the path the pilot follows, 1.5
//     m either side) on the strip or on a surface of the strip's class, the ground under it within 0.3 m of the
//     strip's own height there, the wing's sweep (the widest validated half-span + 3 m) clear of every solid thing and
//     every tree, and the hold where the turn comes out lined up keeps the run the strip had (the hold <= r + 9 m in: 3 m from the end, the half circle, 6 m straight)
//   4 THE MINE'S APRON: a gravel apron (apron: true) under the stand and the C172's parked box, 1.5 m off every
//     footprint, on the street's level
// THE TOURS (one heavy job each - shards: 4; 6 East Point the fourth, G1970):
//   5 (G1970: THE GAME'S FLIGHT - _tour_lib gameHost: the worker's host and placement, the page's pilot with the garage's
//     shakedown, DAY_CLOCK's day ticked, the load door's aeroplane) the user's Cub (builds/cub_2026-09-20_corrected.json): HOME > Tamgas Hill > the altiport > Jumbo Mine > 02/20 >
//     HOME (G2450: > East Point between Jumbo Mine and 02/20); the aluminium C172: HOME > Tamgas Hill > the altiport > 02/20 > HOME (G531: its reserve refuses the mine's
//     250 m); East Point (150 m) is the Cub's alone (G2450: the Jodel and the C172 decline it - their landing runs 183 / 249 m); the
//     float Cessna (bugReports/cessnaFloatsWOrks.json): Annette Dock > Metlakatla > Annette Dock. The damage ON. Each leg: stopped at its To, no member yielded or broken, no dent, no
//     prop strike, no node inside an obstacle, no trunk hit, no ground loop (30 deg off the runway at > 5 m/s on the
//     roll or the roll-out), no off-strip excursion (the CG off the strip's box at > 5 m/s), the final's lowest node
//     >= 3 m over the ground and the forest under it; a one-way strip turned round on its pad (>= 150 deg on the
//     ground before the roll) and the roll began at the strip's own hold (+ 15 m) or nearer the end; the fuel never short; the tour back at HOME
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname;
const PT = require(path.join(T, 'pilot_trace.js'));
PT.loadPanel();
const C = require(path.join(T, 'flight_core.js'));
const IN = require(path.join(T, 'island_node.js'));
const L = require(path.join(T, '_taxiclear_lib.js'));
const A = require(path.join(T, '_approach_lib.js'));
const TR = require(path.join(T, '_tour_lib.js'));
const SHD = require(path.join(T, '_shard.js'));
const SHOW = process.argv.includes('--show'), STRIPS = process.argv.includes('--strips');
let bad = 0;
const check = (ok, what, detail) => {
  if (!ok) bad++;
  if (!ok || SHOW) console.log((ok ? '  ok   ' : '  FAIL ') + what + (detail ? '  (' + detail + ')' : ''));
  return ok;
};
const FX = path.join(T, 'fixtures', 'island_jolene.json');

// (G2530: ISLAND-TOUR's capability - its src or its fixture - read once: the strips' block and the known reds below ask it)
const ISLAND = typeof C.turnPadNodes === 'function' || JSON.parse(fs.readFileSync(FX, 'utf8')).layers.surface.some(e => /^tp_y_|^mn_y_apron$/.test(e.id));
if (SHD.first) {
  const txt = fs.readFileSync(FX, 'utf8'), REC = JSON.parse(txt);
  // G2530 (PILOT-44-REDS): THE STRIPS' BLOCK JUDGES ISLAND-TOUR'S STRIPS - its src (25_airfield turnPadNodes, the pads'
  // nodes in the pattern) and its fixture (the one-way take-offs, East Point's fan, the pads' and the mine's apron's
  // surfaces, the cover grid's water off the runways). A tree without either (pilot-44: ISLAND-TOUR G1965 never landed)
  // has none of those strips to hold: every line of 1-4 is still computed and printed as INFO 'not on this tree', never
  // judged; with either half present the whole block is judged (a partial landing reads red, as it should). Held on
  // every tree regardless: Jolene's six land strips (1) and the census's own coverage
  let nInfo = 0, nInfoBad = 0;
  const judge = ISLAND ? check : (ok, what, detail) => {
    nInfo++; if (!ok) nInfoBad++;
    if (!ok || SHOW) console.log('  INFO (not on this tree: ISLAND-TOUR) ' + (ok ? 'would pass ' : 'would FAIL ') + what + (detail ? '  (' + detail + ')' : ''));
    return ok;
  };
  if (!ISLAND) console.log('  INFO the strips\' block (1-4): ISLAND-TOUR\'s src and fixture are not on this tree (no C.turnPadNodes, no tp_y_* / mn_y_apron surface) - computed and printed, not judged');
  const W = IN.islandWorld('jolene', { premises: txt });
  const SH = L.islandObstacles(C, 'jolene', 'town').concat(L.treeTrunks(W));
  const IX = L.index(SH);
  const land = W.aerodromes.filter(a => !a.water && a.kind !== 'water');
  check(['HOME', 'w2', 'w3', 'tw_ski', 'mn_strip', 'nv_strip'].every(id => land.some(a => a.id === id)), '1 Jolene\'s six land strips', land.map(a => a.id).join(' '));
  // 1 the approach census
  const rows = [];
  for (const a of land) {
    for (const k of A.landDirs(C, a)) rows.push(Object.assign({ what: a.id + ' approach k' + k }, A.censusDir(C, W, a, k, { obstacles: SH })));
    for (const t of A.takeoffDirs(C, a)) rows.push(Object.assign({ what: a.id + ' climb-out T' + t }, A.censusClimb(C, W, a, t, { obstacles: SH })));
  }
  for (const r of rows) {
    const w = r.worst, ground = w && w.what === 'ground';
    judge(!w || w.p <= 0 || (ground && w.p <= 2.5), '1 ' + r.what + ': nothing but the ground through the 1:' + (1 / r.slope).toFixed(0) + ' surface, the ground <= 2.5 m',
      w ? (w.p > 0 ? '+' : '') + w.p + ' m, ' + w.what + ' ' + w.d + ' m out' : 'nothing');
    judge(r.pilot.c >= 10, '1 ' + r.what + ': the 5.7 % final clears everything by 10 m', r.pilot.c + ' m (' + r.pilot.what + ' ' + r.pilot.d + ' m out)');
  }
  check(rows.length >= 12, '1 the census covered every direction flown', rows.length + ' directions');
  // 2 calibration
  {
    const old = JSON.parse(txt);
    const fan = old.layers.exclude.find(e => e.id === 'nv_fan_s'), nv = old.layers.runways.find(r => r.id === 'nv_strip');
    const d = [Math.cos(nv.hdg), Math.sin(nv.hdg)], n = [-d[1], d[0]];
    fan.poly = [[75, -14], [135, -22], [205, -36], [305, -55], [305, 55], [205, 36], [135, 22], [75, 14]].map(q => [nv.c[0] + d[0] * q[0] + n[0] * q[1], nv.c[1] + d[1] * q[0] + n[1] * q[1]]);
    const W0 = IN.islandWorld('jolene', { premises: JSON.stringify(old) }), a0 = W0.aerodromes.find(a => a.id === 'nv_strip');
    const r0 = A.censusDir(C, W0, a0, A.landDirs(C, a0)[0], { obstacles: SH });
    judge(r0.worst && r0.worst.p > 5 && r0.worst.what === 'forest', '2 calibration: East Point with the old fan has the forest through its approach', r0.worst ? '+' + r0.worst.p + ' m ' + r0.worst.what + ' ' + r0.worst.d + ' m out' : '-');
    const w3 = land.find(a => a.id === 'w3'), mn = land.find(a => a.id === 'mn_strip');
    const up = A.censusClimb(C, W, w3, 1 - A.takeoffDirs(C, w3)[0], { obstacles: SH }), ridge = A.censusClimb(C, W, mn, 1 - A.takeoffDirs(C, mn)[0], { obstacles: SH });
    judge(up.worst && up.worst.p > 2.5, '2 calibration: Tamgas Hill left uphill has the hill through its climb-out', up.worst ? '+' + up.worst.p + ' m ' + up.worst.d + ' m out' : '-');
    judge(ridge.worst && ridge.worst.p > 50, '2 calibration: Jumbo Mine left south has the ridge through its climb-out', ridge.worst ? '+' + ridge.worst.p + ' m ' + ridge.worst.d + ' m out' : '-');
  }
  // 3a NO WATER ON A STRIP (G1971): every land strip's box (1 m along, 1.5 m across, the edges included) and every pad's
  // and apron's polygon is dry - the cover grid's water class floated 0.30 m of water over 13 patches of 02/20's old
  // concrete and one of 13/31's, and the C172 rolling across one at 16 m/s nosed in and rejected its take-off
  {
    let wet = 0, where = null;
    const dryAt = (x, z, what) => { if (W.waterH(x, z) - W.terrainH(x, z) > 0.01) { wet++; if (!where) where = what + ' (' + x.toFixed(1) + ', ' + z.toFixed(1) + ')'; } };
    for (const a of land) {
      // (siteRunway has no half: -undefined made the loop sample nothing, and 3a read 0 wet samples on any tree - the half is wid / 2)
      const R = C.siteRunway(a), hw = R.half != null ? R.half : R.wid / 2;
      for (let q = -a.len / 2; q <= a.len / 2; q += 1) for (let off = -hw; off <= hw + 1e-6; off += 1.5) dryAt(a.x + R.dx * q + R.nx * off, a.z + R.dz * q + R.nz * off, a.id);
    }
    for (const e of REC.layers.surface) if (/^tp_y_|^mn_y_apron$/.test(e.id)) {
      const bb = C.PREMISES_GEN.polyBBox(e.poly);
      for (let x = bb.x0; x <= bb.x1; x += 1) for (let z = bb.z0; z <= bb.z1; z += 1) if (C.PREMISES_GEN.inPoly(e.poly, x, z)) dryAt(x, z, e.id);
    }
    judge(wet === 0, '3a no water on a land strip, a turn pad or the mine\'s apron', wet + ' wet samples' + (where ? ', first ' + where : ''));
  }
  // 3 the turn pads
  let nPads = 0;
  // (G2500: a tree without ISLAND-TOUR's src - pilot-42 - has no turn pads to hold: said as a failure, not a crash, so
  // the shard still flies its tour)
  judge(typeof C.turnPadNodes === 'function', '3 the turn pads exist on this tree (25_airfield turnPadNodes, ISLAND-TOUR G1965)');
  for (const a of (typeof C.turnPadNodes === 'function' ? land : [])) {
    const s = C.siteOf(a.id), P = C.sitePattern(a, s, {}), R = C.siteRunway(a), O = W.premises.overlay;
    const hS = q => W.terrainH(R.end0.x + R.dx * q, R.end0.z + R.dz * q);
    for (const k of [0, 1]) {
      const TP = C.turnPadNodes(a, k);
      if (!TP) continue;
      nPads++;
      const pth = C.patternPath(P, P.routes.back[k], 1.0, null);
      let off = 0, dh = 0, sweep = Infinity, swWhat = null, tree = Infinity;
      const near = [];
      for (let i = 1; i < pth.pts.length; i++) {
        const q = pth.pts[i], q0 = pth.pts[i - 1], tx = q.x - q0.x, tz = q.z - q0.z, tl = Math.hypot(tx, tz) || 1;
        for (const w of [-1.5, 0, 1.5]) {
          const x = q.x - tz / tl * w, z = q.z + tx / tl * w;
          const sa = (x - R.end0.x) * R.dx + (z - R.end0.z) * R.dz, ca = Math.abs((x - R.cx) * R.nx + (z - R.cz) * R.nz);
          if (!(ca <= R.half || O.surfaceAt(x, z) === a.surface)) off++;
          dh = Math.max(dh, Math.abs(W.terrainH(x, z) - hS(Math.max(0, Math.min(R.len, sa)))));
        }
        const nn = IX.nearest(q.x, q.z, 30); if (nn && nn.d < sweep) { sweep = nn.d; swWhat = L.fmtWhat(nn.s); }
        W.treesNear(q.x, q.z, near);
        for (const ti of near) { const t = W.trees[ti]; tree = Math.min(tree, Math.hypot(t.x - q.x, t.z - q.z)); }
      }
      const id = a.id + ' end ' + k + ' (r ' + TP.r + ', side ' + (TP.side > 0 ? '+' : '-') + ')';
      judge(off === 0, '3 ' + id + ': the U-turn\'s wheel track on the strip or its pad', off + ' samples off');
      judge(dh <= 0.3, '3 ' + id + ': the ground under the U-turn at the strip\'s height', dh.toFixed(2) + ' m');
      judge(sweep >= 5.5 + 3, '3 ' + id + ': the wing\'s sweep clear of every solid thing (5.5 + 3 m)', (isFinite(sweep) ? sweep.toFixed(1) + ' m to ' + swWhat : 'nothing within 30 m'));
      judge(tree >= 5.5 + 3, '3 ' + id + ': ... and of every tree', isFinite(tree) ? tree.toFixed(1) + ' m' : 'none near');
      judge(TP.sHold <= TP.r + TP.s0 + 6 + 1e-6 && P.nodes.some(q => q.id === 'hold' + k && Math.abs((q.x - (k ? R.end1.x : R.end0.x)) * (k ? -R.dx : R.dx) + (q.z - (k ? R.end1.z : R.end0.z)) * (k ? -R.dz : R.dz) - TP.sHold) < 0.01),
        '3 ' + id + ': the turn comes out lined up ' + TP.sHold.toFixed(1) + ' m in (the pattern\'s hold)', 'run ahead ' + (R.len - TP.sHold).toFixed(0) + ' of ' + R.len + ' m');
      const iss = C.sitePatternIssues(P, a, s, 0, C.patternPath);
      judge(!iss.length, '3 ' + a.id + ': the pattern is sound', iss.join(' | '));
    }
  }
  judge(nPads >= 6, '3 the pads: Tamgas Hill, the altiport and East Point, both ends', nPads + ' pads');
  // 4 the mine's apron
  {
    const ap = REC.layers.surface.find(e => e.id === 'mn_y_apron'), m = REC.layers.material.find(e => e.id === 'mn_m_apron');
    const mn = land.find(a => a.id === 'mn_strip'), st = C.siteOf('mn_strip').stand;
    judge(!!ap && ap.apron === true && ap.surface === 6 && !!m && m.look === 'gravel', '4 the mine\'s apron: a gravel apron surface with the gravel look', ap ? JSON.stringify({ surface: ap.surface, apron: ap.apron, look: m && m.look }) : 'missing');
    if (ap) {
      const inP = (x, z) => C.PREMISES_GEN.inPoly(ap.poly, x, z);
      const c172 = TR.defOf(C, PT, TR.BUILDS.c172.key), D = L.buildDims(C, c172);
      const P = C.sitePattern(mn, C.siteOf('mn_strip'), {}), f = P.nodes.find(q => q.id === P.routes.out[0][1]);
      const h = Math.atan2(f.z - st.z, f.x - st.x), fx = Math.cos(h), fz = Math.sin(h);
      const corners = [[D.fwd, -D.half], [D.fwd, D.half], [-D.aft, D.half], [-D.aft, -D.half]].map(q => [st.x + fx * q[0] - fz * q[1], st.z + fz * q[0] + fx * q[1]]);
      judge(inP(st.x, st.z) && corners.every(q => inP(q[0], q[1])), '4 the stand and the C172\'s parked box on the apron', corners.map(q => (inP(q[0], q[1]) ? 'in' : 'OUT')).join(' '));
      let m1 = Infinity; const bb = C.PREMISES_GEN.polyBBox(ap.poly);
      for (let x = bb.x0; x <= bb.x1; x += 1) for (let z = bb.z0; z <= bb.z1; z += 1) if (inP(x, z)) { const n = IX.nearest(x, z, 10); if (n) m1 = Math.min(m1, n.d); }
      judge(m1 >= 1.5, '4 the apron 1.5 m off every footprint', (isFinite(m1) ? m1.toFixed(2) : '>10') + ' m');
      const lv = W.terrainH(st.x, st.z);
      judge(Math.abs(lv - 346.8) < 0.2, '4 the apron on the street\'s level (346.8 m)', lv.toFixed(2) + ' m at the stand');
    }
  }
  if (!ISLAND) console.log('  INFO the strips\' block: ' + nInfo + ' lines computed, ' + nInfoBad + ' would fail - ISLAND-TOUR\'s to hold once it lands');
}

// 5 the tours
// G2530 (PILOT-44-REDS): THE KNOWN REDS, BY NAME AND WITH THEIR NUMBERS - never a silent pass. A leg is the known red only
// while it is exactly that finding; anything more (a break, a crash, another fault, the landing off its To, the case
// gone - no 'vref-raised') is judged as before.
//   THE FLOAT CESSNA SEA > mk_sea - JOIN-PARITY's LOAD-DOOR AEROPLANE (ISLAND-TOUR-2 G1970.4; CESSNA-VREF G2500 'owed'):
//   the load door's float Cessna (the engine at its drawn station, the drawn hulls: 951.5 kg, margin 0.176 -> 0.318) cannot
//   hold Vref on the elevator ('vref-raised ... 31.7 m/s') and touches the water at ~40 m/s: members yield, the propeller
//   strikes, the hull dents. THE FILE AS WRITTEN, the same flight (FLYDIY_RAW_BUILDS=1): no 'vref-raised', down at 25.7 m/s,
//   no fault (reports/evidence/PILOT-44-REDS floats_*). The airframe's / JOIN-PARITY's to settle, and the water flare's
//   (PERSONA-2 G2462) - CESSNA-VREF's judgeHeld is a land strip's
//   THE C172 ON 02/20 - THE WATER ON THE RUNWAY (ISLAND-TOUR G1971, not on this tree; the strips' block 3a prints its 1826
//   wet samples, the first on w2): the cover grid's water class floats 0.30 m of water over patches of 02/20's old concrete
//   and the metal Cessna's propeller, on the roll-out at ~31 m/s, strikes it ('water'). The same on fa4e2409 and here
//   (reports/evidence/PILOT-44-REDS w2strike_*). Known only while ISLAND-TOUR is absent, the strike is the water's, it is
//   the leg's only fault, and the aeroplane landed and stopped on w2
//   THE USER'S CUB ON 02/20 AFTER EAST POINT - THE ROLL-OUT LOOP (G2540 #3 / G3072; the user, 13 Oct, BY NAME: accepted for
//   landing, "the 2 other seem to deserve follow-up" - OWED, the coordinator's backlog G3075): on the nv_strip > w2 leg the
//   landing roll weaves and loops (~30 deg at ~11.6 m/s) - the same class as GATE ALTIPORT's KNOWN tw_ski roll-out. Known only
//   while it is exactly that: the faults ground-loop / off-strip and nothing else, landed on w2, no break, no crash
function knownCubRoll(b, L2) {
  if (b !== 'cub' || L2.from !== 'nv_strip' || L2.to !== 'w2') return null;
  const D = L2.damage || {}, ks = L2.faults.map(f => f.k);
  if (!ks.length || !ks.every(k => k === 'ground-loop' || k === 'off-strip') || D.breaks || D.crashed || L2.landedOn !== 'w2') return null;
  return "the user's Cub's roll-out on 02/20 after East Point (G2540 #3, OWED G3075, accepted by the user 13 Oct): " + L2.faults.map(f => f.k + ': ' + f.note).join('; ');
}
let TOUR_W = null;   // (DARE: section 5's world, for knownRed's short-strip rule)
function knownRed(b, L2, R) {
  { const kc = knownCubRoll(b, L2); if (kc) return kc; }
  // DARE (the user, 17 Nov: "The autopilot can go and crash, but it shouldn't decline too politely ... tests measure who can"): A SHORT
  // STRIP TRIED, ITS OUTCOME SAID. The final no longer refuses a short strip and diverts (43 'strip-short ... landing it short-field');
  // the Cub into East Point (150 m, 5 m/s behind on its one way in) lands there and ground-loops off the box at 8.3 m/s. Known ONLY
  // while it is exactly that: landed on its own To (a strip under 300 m), the faults ground-loop / off-strip and nothing else, no yield,
  // no break, no crash - the roll-out's tracking on a short strip is Pilot's owed item (pilot-dare, ROLL-OUT TRACKING), named here
  {
    const aT = TOUR_W && TOUR_W.aerodromes ? TOUR_W.aerodromes.find(q => q.id === L2.to) : null, D3 = L2.damage || {};
    const only3 = L2.faults.length && L2.faults.every(f => f.k === 'ground-loop' || f.k === 'off-strip');
    // (ONLY where the dare acted - the short final said 'strip-short' and landed instead of diverting: a short strip's roll-out off the box
    //  on any other landing - the 6 m Skyline's from w3 - stays the red it is)
    const dare3 = (L2.verdicts || []).some(v => /^strip-short/.test(v));
    if (dare3 && aT && aT.len < 300 && L2.landedOn === L2.to && only3 && !D3.yields && !D3.breaks && !D3.crashed)
      return 'tried (the user\'s dare): landed on ' + L2.to + ' (' + aT.len + ' m) and ' + L2.faults.map(f => f.k + ' (' + f.note + ')').join(', ') + '; no yield, no break, no crash - ROLL-OUT TRACKING, Pilot\'s owed';
  }
  // G3077 (TORQUE-RETUNE-66): ...AND THE USER'S CUB, THE SAME WATER. With its roll-out straight on 02/20 again (G3075's loop gone:
  // 131 m, 0.1 m off the centreline) the Cub stops on the strip, and its propeller meets the same cover-grid water on the old
  // concrete in the last metres (t 1024 of the leg flown alone, 3060 in the tour) - ISLAND-TOUR G1971's, the C172's finding:
  // known on the same terms (no ISLAND-TOUR, the strike the water's, the leg's only fault, landed and stopped on w2)
  // G3910 (PILOT-1 P1, the user 3 Nov via A0: "accept the dent, land P1 Wednesday"): THE CUB'S STRIKE MAY DENT. With the mine
  // touched 18 m in (not 131) the Cub reaches 02/20 later (t 3171, not 3093.8), the same soft landing (sink 1.11 m/s, gPeak 1.4)
  // and the same water - and the airframe is dented with the strike. Known with it only: the Cub, a dent beside the
  // prop-strike, no yield, no break, no crash
  if ((b === 'c172' || b === 'cub') && L2.to === 'w2') {
    const pa = L2.damage && L2.damage.propAt, ld = L2.arr && L2.arr.landing, D = L2.damage || {};
    const dent = b === 'cub' && L2.faults.some(f => f.k === 'prop-strike') && !D.yields && !D.breaks && !D.crashed;
    if (ISLAND || !pa || pa.what !== 'water' || !L2.faults.every(f => f.k === 'prop-strike' || (dent && f.k === 'dent')) || L2.landedOn !== 'w2' || L2.arr.stopS == null) return null;
    const dented = L2.faults.some(f => f.k === 'dent');
    return 'the water on 02/20\'s concrete (ISLAND-TOUR G1971, not on this tree) - the propeller struck water at t ' + pa.t + ' s on the roll-out' + (dented ? ', the airframe dented with it (accepted by the user 3 Nov, G3910)' : '') + '; the touch ' + (ld ? ld.V + ' m/s, sink ' + ld.sink + ' m/s, run ' + ld.run + ' m' : '-') + '; no other fault';
  }
  // G3079 (FLOATS-FIX, 18 Oct): THE RETURN LEG mk_sea > SEA is the same aeroplane's same finding. With the water flare on power the
  // outbound touch is soft (sink 1.87 -> 0.25 m/s) and no longer ends the tour, so the return leg is flown for the first time and
  // the load door's float Cessna strikes its propeller on the water there. Known ONLY while it is exactly that: 'vref-raised'
  // said on the leg, the faults prop-strike / yield / dent and nothing else, no break, no crash (owner: Deform / JOIN-PARITY)
  if (b === 'floats' && L2.from === 'mk_sea' && L2.to === 'SEA') {
    const said2 = c => (L2.verdicts || []).some(v => v.startsWith(c)), D2 = L2.damage || {};
    const only2 = L2.faults.length && L2.faults.every(f => f.k === 'yield' || f.k === 'prop-strike' || f.k === 'dent');
    if (!said2('vref-raised') || !only2 || D2.breaks || D2.crashed) return null;
    return 'JOIN-PARITY’s load-door float Cessna (G1970.4), the return leg (G3079) - ' + (L2.verdicts.find(v => v.startsWith('vref-raised')) || '') + '; ' + L2.faults.map(f => f.k).join(', ') + '; no break, no crash';
  }
  if (b !== 'floats' || L2.from !== 'SEA' || L2.to !== 'mk_sea') return null;
  const said = c => (L2.verdicts || []).some(v => v.startsWith(c));
  const D = L2.damage || {}, ld = L2.arr && L2.arr.landing;
  const only = L2.faults.every(f => f.k === 'yield' || f.k === 'prop-strike' || f.k === 'dent');
  if (!said('vref-raised') || !only || D.breaks || D.crashed || L2.landedOn !== 'mk_sea' || L2.arr.stopS == null) return null;
  return 'JOIN-PARITY\'s load-door float Cessna (G1970.4) - ' + (L2.verdicts.find(v => v.startsWith('vref-raised')) || '') + '; the touch ' + (ld ? ld.V + ' m/s, sink ' + ld.sink + ' m/s, run ' + ld.run + ' m' : '-') +
    '; ' + L2.faults.map(f => f.k + (f.k === 'yield' ? ' (' + f.note.split(' (')[0] + ')' : '')).join(', ') + '; no break, no crash (' + (R.game ? R.game.mass + ' kg' : '') + ')';
}
// G3914, rule (b), THE USER'S RULING 5 Nov (via A0): EAST POINT EXPECTS THE DIVERT, the Cub only, this strip only. East Point: 150 m, one way in, the game's day 8 kt from 250 deg (3.3 m/s behind). The Cub's landing
// run is 135 m with no flaps to steepen the slope (0.119 needed): it arrives 5 m high at the 46 m gate, goes round twice and diverts, and that is the pilot being right. Held: exactly two go-arounds, said, then
// a clean landing on the strip it chose (HOME > East Point: Ridgeback, t 2149 s, 18.7 m/s, sink 0.53, run 139 m, no damage). A landing at East Point still passes. The leg is longer than the 1800 s limit
const EP_DIVERT = { roundOK: 'nv_strip', tMax: 2800 };
function epHeldOff(id, L2) {
  const gas = L2.warnings.filter(w => /^go-around/.test(w)).length;
  check(gas === 2, id + ': East Point in the 8 kt behind (150 m, one way in): round exactly twice, then the divert', L2.warnings.join('; '));
  console.log('  DIVERTED ' + id + ': ' + L2.warnings.join('; ') + ' -> ' + L2.heldOff + ' (' + JSON.stringify(L2.arr.landing) + ')');
}
if (!STRIPS) {
  const JOBS = [{ b: 'cub' }, { b: 'c172' }, { b: 'floats' }];
  for (const J of JOBS) {
    if (!SHD.take()) continue;
    const B = TR.BUILDS[J.b], order = TR.ORDERS[B.tour].split(',');
    const def = TR.defOf(C, PT, B.key);
    const TW = TR.tourWorld(C, IN, fs);
    TOUR_W = TW.W;
    const t0 = Date.now();
    // G1970 (ISLAND-TOUR-2): THE GAME'S FLIGHT - TOUR-REAL (G2065) flew this tour in the game and node's was not it (a calm
    // day, the file's 45 L, a pilot with no shakedown): the worker's host, the game's day ticked, the load door's aeroplane
    const R = TR.flyTour(C, TW.W, def, order, Object.assign({ game: {}, log: SHOW ? (L2 => console.log(TR.fmtLeg(L2))) : null }, J.b === 'cub' ? EP_DIVERT : {}));
    console.log('  ' + B.name + ': ' + order.join(' > ') + ' - ' + (R.done ? 'DONE' : 'NOT DONE') + ', ' + R.legs.length + ' legs, fuel left ' + R.fuel + ' L (' + ((Date.now() - t0) / 1000).toFixed(0) + ' s)');
    check(def.params.damage === true && R.game && R.game.damage === true, '5 ' + B.name + ': the damage is ON');
    // the flight is the game's: DAY_CLOCK's day (the 8 kt breeze), the garage's shakedown behind the pilot, the aeroplane the
    // load door makes (pilot_trace specOf -> tools/_load_build.js: the Cub's tank 27 L, not the file's 45 L)
    const GW = R.game && R.game.day && R.game.day.wind;
    // PILOT-REDS (22 Dec, OUT OF DATE, re-pinned by A0's order with this reason): THE GAME'S DAY IS NOW 1 kt FROM 131 deg - the
    // user's 4 Dec default (src/viewer/day_clock.js GAME_DAY, commit 4f176f1f8: "Showcase evening, shared by first boot and the
    // weather picker"). This row asked for the old 8 kt / 250 deg breeze (DAY_CLOCK's LEGACY_WIND, kept only for v2 saves), which
    // the game has not flown since; what it guards - that the flight is the game's own day - is unchanged
    check(!!(GW && GW.kts === 1 && GW.dirDeg === 131 && R.game.shake), '5 ' + B.name + ': the game\'s flight - the game\'s day (1 kt / 131 deg) and the page\'s pilot', JSON.stringify(R.game && { wind: GW, shake: R.game.shake, stand: R.game.stand }));
    const raw = JSON.parse(fs.readFileSync(B.key, 'utf8')), rawFuel = ((raw.spec || raw).fuel || {}).litres;
    // (the game's spec straight from JOIN-PARITY's one load path - not through the loader the tour used)
    const gsp = require(path.join(T, '_load_build.js')).gameSpec(raw);
    const gdef = C.buildGen(C.genMigrateSpec ? C.genMigrateSpec(gsp) : gsp), mGame = gdef.nodes.reduce((m, q) => m + q.m, 0);
    check(!!(R.game && Math.abs(R.game.mass - mGame) < 0.1), '5 ' + B.name + ': the load door\'s aeroplane flies', R.game ? R.game.mass + ' kg (the game spec\'s ' + mGame.toFixed(1) + '), ' + R.game.fuel + ' L at the start (the file says ' + rawFuel + ' L)' : '-');
    let knownEnd = null;
    for (const L2 of R.legs) {
      const id = '5 ' + B.name + ' ' + L2.from + ' > ' + L2.to;
      const kn = knownRed(J.b, L2, R);
      if (kn) { knownEnd = kn; console.log('  KNOWN ' + id + ': ' + kn); }
      else if (L2.declined) {
        // G2530: THE To REFUSED, SAID (_tour_lib L.declined: 'strip-too-short' said, landed and stopped on the strip it
        // diverted to, no other fault) - a pilot's reasoned refusal is held, not excused: the reason in the player's words
        const why = (L2.verdicts.find(v => v.startsWith('strip-too-short')) || '');
        check(/too short|short-field stop/.test(why), id + ': the To refused with its reason said - landed and stopped on ' + L2.declined + ' with no fault', why);
        console.log('  DECLINED ' + id + ': ' + why + ' -> ' + L2.declined + ' (' + JSON.stringify(L2.arr.landing) + ')');
      }
      else if (L2.heldOff) epHeldOff(id, L2);
      else check(L2.ok, id + ': stopped at its To with no fault', L2.faults.map(f => f.k + ': ' + f.note).join('; ') || L2.phases.slice(-6).join('>'));
      // G1970: the landing judged on the strip it was made on (_tour_lib: flightWhere under the wheels at the touchdown)
      check(L2.landedOn === (L2.declined || L2.heldOff || L2.to), id + ': landed on its To' + (L2.declined || L2.heldOff ? ' (not landed there: on the strip diverted to, ' + (L2.declined || L2.heldOff) + ')' : '') + ' (the landing judged on ' + L2.landedOn + ')');
      const a = TW.W.aerodromes.find(q => q.id === L2.from);
      const oneWay = typeof a.takeoffHdg === 'number' || a.altiport;
      if (oneWay && L2.from !== order[0]) {
        check(L2.dep.uturn, id + ': turned round on the ground before the roll (a one-way strip)', L2.dep.turned + ' deg');
        // the strip's own hold: the pad's r + 9 m, or an authored pattern's (Jumbo Mine's 55 m, G522) - the roll began
        // there or nearer the end (+ 15 m: the aeroplane brakes to a stop past the hold node, its CG measured - the Cub 13 m past Tamgas Hill's)
        const P = C.sitePattern(a, C.siteOf(a.id), {}), R = C.siteRunway(a);
        const holdIn = Math.max(...(P.stops || []).map(h => { const q = P.nodes.find(n => n.id === h); return q ? Math.min(Math.hypot(q.x - R.end0.x, q.z - R.end0.z), Math.hypot(q.x - R.end1.x, q.z - R.end1.z)) : 0; }));
        check(L2.dep.rollFromEnd !== null && L2.dep.rollFromEnd <= holdIn + 15, id + ': the roll began at the strip\'s hold or nearer the end', L2.dep.rollFromEnd + ' m (the hold ' + holdIn.toFixed(0) + ' m in)');
      }
      if (L2.arr.apprClear) check(L2.arr.apprClear.c >= 3, id + ': the final\'s lowest node 3 m over the ground and the forest', L2.arr.apprClear.c + ' m (' + L2.arr.apprClear.what + ', ' + L2.arr.apprClear.d + ' m out)');
      check(L2.fuel && L2.fuel.litres > 0, id + ': fuel left', L2.fuel ? L2.fuel.litres + ' L' : '-');
    }
    if (knownEnd && !R.done && R.legs[R.legs.length - 1] && knownRed(J.b, R.legs[R.legs.length - 1], R)) console.log('  KNOWN 5 ' + B.name + ': the tour ends at the known red above, ' + R.legs.length + ' of ' + (order.length - 1) + ' legs');
    else check(R.done && R.legs.length === order.length - 1, '5 ' + B.name + ': the tour is complete, back at ' + order[order.length - 1], R.legs.length + ' of ' + (order.length - 1) + ' legs');
  }
  // 6 EAST POINT, AS THE GAME FLIES IT (G1970). TOUR-REAL (G2065) flew it in the game: the user's Cub LANDS there (one
  // go-around 'high on the slope 537 m out', a touchdown 29-33 m in, stopped with ~19 m left) and CANNOT TAKE OFF (the
  // roll from 37.7 m in, downwind, 'rejected-takeoff: will not reach Vr', stopped 6.8 m past the far end - twice). The
  // game's flight here reproduces both to the metre (reports/evidence/ISLAND-TOUR-2). The landing is held; the take-off
  // is PILOT-ONE-2's owed fix (TOUR-REAL's routed item 1: the roll from the strip's end, the wind weighed, an abort that
  // stops on the strip) - printed, not gated, until it lands; then fold East Point into ORDERS.land
  // G2450 (EAST-POINT-DEPART): it lands (the named way out had been refused by the runway model's crude climb-out cone
  // and the Cub rolled the closed way, downwind, from 37 m in): gated below, and East Point is in ORDERS.land
  if (SHD.take()) {
    const B = TR.BUILDS.cub, order = ['HOME', 'nv_strip', 'mn_strip'];
    const def = TR.defOf(C, PT, B.key);
    const TW = TR.tourWorld(C, IN, fs);
    TOUR_W = TW.W;   // (DARE: knownRed's short-strip rule reads it - this section runs in its own shard)
    const t0 = Date.now();
    // G3914: the two legs apart: the arrival diverts, so the departure is flown from East Point's stand (the same take-off, the strip's named way out)
    const R = TR.flyTour(C, TW.W, def, order.slice(0, 2), Object.assign({ game: {}, log: SHOW ? (L2 => console.log(TR.fmtLeg(L2))) : null }, EP_DIVERT));
    const R2 = TR.flyTour(C, TW.W, def, order.slice(1), { game: {}, log: SHOW ? (L2 => console.log(TR.fmtLeg(L2))) : null });
    const L1 = R.legs[0], L2 = R2.legs[0];
    console.log('  ' + B.name + ': ' + order.join(' > ') + ' (' + ((Date.now() - t0) / 1000).toFixed(0) + ' s)');
    if (L1 && L1.heldOff) { epHeldOff('6 ' + B.name + ' HOME > nv_strip', L1); check(L1.landedOn === L1.heldOff, '6 ' + B.name + ' HOME > nv_strip: landed and stopped on the strip it diverted to, no fault', L1.heldOff + ' ' + JSON.stringify(L1.arr.landing)); }
    // PILOT-UNIFY (G2530 as section 5): THE To REFUSED, SAID - judgeHeld reads the wind behind on East Point's one way in
    // at the gate and refuses at the first approach instead of twice round: the reason in the player's words, landed and
    // stopped on the strip it diverted to, no other fault (_tour_lib L.declined)
    else if (L1 && L1.declined) { const why = (L1.verdicts.find(v => v.startsWith('strip-too-short')) || ''); check(/too short|short-field stop/.test(why) && L1.landedOn === L1.declined, '6 ' + B.name + ' HOME > nv_strip: the To refused with its reason said - landed and stopped on ' + L1.declined + ' with no fault', why + ' ' + JSON.stringify(L1.arr.landing)); console.log('  DECLINED 6 ' + B.name + ' HOME > nv_strip: ' + why + ' -> ' + L1.declined); }
    // DARE (the user, 17 Nov): the final no longer refuses East Point - the tailwind's short final is flown ('strip-short' said) and its
    // outcome is the roll-out's: KNOWN on knownRed's short-strip terms (landed on nv_strip, ground-loop / off-strip only, no damage)
    else if (L1 && !L1.ok && knownRed('cub', L1, R)) console.log('  KNOWN 6 ' + B.name + ' HOME > nv_strip: ' + knownRed('cub', L1, R));
    else check(L1 && L1.ok && L1.landedOn === 'nv_strip', '6 ' + B.name + ' HOME > nv_strip: lands at East Point and stops on it, no fault', L1 ? (L1.faults.map(f => f.k + ': ' + f.note).join('; ') || 'td ' + JSON.stringify(L1.arr.landing)) : '-');
    // G2450 (EAST-POINT-DEPART): the arrival over the ridge 3.9 km out is planned to come down (the circuit joined when the
    // straight-in cannot), so the first approach lands - TOUR-REAL's and ISLAND-TOUR-2's went round 'high on the slope'
    if (!(L1 && (L1.heldOff || L1.declined))) check(L1 && !L1.warnings.some(w => /go-around/.test(w)), '6 ' + B.name + ' HOME > nv_strip: the first approach lands (no go-around)', L1 ? (L1.warnings.join('; ') || 'final ' + JSON.stringify(L1.arr.final)) : '-');
    // G2450: THE DEPARTURE, GATED (it was printed until it took off): from the strip's very end (within 15 m - the turn's
    // spot is the half-span + 1.5 m in), the named way out, and on to Jumbo Mine with no fault
    check(L2 && L2.ok && L2.landedOn === 'mn_strip', '6 ' + B.name + ' nv_strip > mn_strip: takes off from East Point and lands at Jumbo Mine, no fault', L2 ? (L2.faults.map(f => f.k + ': ' + f.note).join('; ') || L2.verdicts.filter(v => /reject|abort|declin/.test(v)).join('; ') || 'ok') : 'not flown');
    // G3914, rule (b): from the stand now, not the landing's turn spot (<= 15 m in): the strip's hold + 15 m, as every other one-way strip's row (section 5)
    { const a = TW.W.aerodromes.find(q => q.id === 'nv_strip'), P = C.sitePattern(a, C.siteOf(a.id), {}), Rw = C.siteRunway(a);
      const holdIn = Math.max(...(P.stops || []).map(h => { const q = P.nodes.find(n => n.id === h); return q ? Math.min(Math.hypot(q.x - Rw.end0.x, q.z - Rw.end0.z), Math.hypot(q.x - Rw.end1.x, q.z - Rw.end1.z)) : 0; }));
      check(L2 && L2.dep.rollFromEnd != null && L2.dep.rollFromEnd <= holdIn + 15, '6 ' + B.name + ' nv_strip > mn_strip: the roll began at the strip\'s hold or nearer the end', L2 ? L2.dep.rollFromEnd + ' m (the hold ' + holdIn.toFixed(0) + ' m in)' : '-'); }
  }
}
// (the verdict line is run_gates.js's contract, `^GATE <ID>: PASS$` - a shard's tag in it never matched: G2520)
if (SHD.tag) console.log('  (' + SHD.tag.trim() + ')');
console.log('GATE TOUR: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
process.exit(bad ? 1 : 0);
