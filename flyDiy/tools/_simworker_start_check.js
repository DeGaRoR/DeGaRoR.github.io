#!/usr/bin/env node
// GATE SIMWORKER-START (15 Dec, the user's 1660 logs) - THE PAGE AND THE WORKER PUT THE AEROPLANE IN THE SAME PLACE, AT EVERY START.
//
//   node tools/_simworker_start_check.js                  -> "GATE SIMWORKER-START: PASS|FAIL"
//   node tools/_simworker_start_check.js --root=<flyDiy>   the same question asked of another tree (its built core, its sources)
//   --builds=cub,c172  --strips=w6,w20                     a part of it;  --show: every start's line
//
// Why: the worker's flight goes live only when its step 0 is the page's placed aeroplane TO THE BIT (sim_link.js placeCheck); if not,
// the flight stays on the page's thread. Hotfix 181 (SPAWN-SEAT) seated the page's starts across the slope and the spawn start at
// all; sim_host.js place(), a copy of those lines, was not changed: every start at another strip then flew its physics on the main
// thread, ~30 ms a frame with the Cub on the user's 1660, and nothing was red. The two now call one function (39c_placement placeStart).
//
// Held here, with nothing copied: THE PAGE is app.js's own text (applyRoute, placeLinedUp, skipStartAllowed, lifted and run on stubs of
// the page around them), THE MESSAGE is sim_link.js's own text (begin's `place`), THE WORKER is sim_host.js makeSimHost itself.
//   1 every land strip of Jolene x { the spawn (a strip with no site), the stand, a parking spot (the front taken), the line-up }, for a tailwheel (cub), two
//     tricycles (c172, the Electric trainer of the log) and a glider (ls4): p to the bit, the engines' state and the pilot's phase (what placeCheck asks)
//   2 the water: the amphibian "on the water" from a land strip (the page's nearest lane), and from a water lane
//   3 the calibration: a worker that seats without the roll is told apart (an aeroplane on a cross-fall)
'use strict';
const fs = require('fs'), path = require('path');
const TPL = require('./_test_planes.js');   // the test planes (archetypes retired, tools only)
const argv = process.argv.slice(2), arg = (k, d) => { const a = argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const ROOT = path.resolve(arg('root', path.join(__dirname, '..'))), T = path.join(ROOT, 'tools'), SHOW = argv.includes('--show');
process.argv = process.argv.slice(0, 2);
process.env.FLYDIY_GROUND_RASTER = process.env.FLYDIY_GROUND_RASTER || '1';   // the page's and the worker's terrainH
require(path.join(T, 'pilot_trace.js')).loadPanel();
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js')), DS = require(path.join(T, '_cage_design.js'));
const SH = require(path.join(ROOT, 'src', 'viewer', 'sim_host.js'));
let fails = 0, n = 0; const bad = {};
const ok = (c, msg, info) => { n++; if (!c) fails++; if (!c || SHOW) console.log((c ? '  ok   ' : '  FAIL ') + msg + (info ? '  (' + info + ')' : '')); };

// ---- THE PAGE'S AND THE LINK'S OWN TEXT
const APP = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'app.js'), 'utf8').replace(/\r\n/g, '\n'), LINK = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'sim_link.js'), 'utf8').replace(/\r\n/g, '\n');
const fn = name => { const i = APP.indexOf('\n  function ' + name + '('), j = APP.indexOf('\n  }\n', i); if (i < 0 || j < 0) throw new Error('app.js: function ' + name + ' not found'); return APP.slice(i, j + 5); };
const i0 = LINK.indexOf('const ls = S.lastStart;'), i1 = LINK.indexOf('let shake = null;', i0);
if (i0 < 0 || i1 < 0) throw new Error("sim_link.js: begin's place not found");
const linkPlace = new Function('S', LINK.slice(i0, i1) + '\nreturn place;');
const pageStart = new Function('E', 'with (E) {' + fn('applyRoute') + fn('placeLinedUp') + fn('skipStartAllowed') + '\napplyRoute(); }');

const REC = fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8'), W = IN.islandWorld('jolene', { premises: REC });
if (!W) { console.log('GATE SIMWORKER-START: FAIL (the island did not load)'); process.exit(1); }
const aeroById = id => W.aerodromes.find(a => a.id === id) || W.aerodromes[0];
const isWater = a => (typeof C.stripSurface === 'function' ? C.stripSurface(a).cls === 'water' : a.kind === 'water');
const buildOf = key => { if (key === 'petrel') { const LB = require(path.join(T, '_load_build.js')); return C.buildGen(LB.loadBuild(LB.VALIDATED.petrel.build).spec); } const a = TPL.of(DS).TEST_PLANES.find(x => x.key === key); if (!a) throw new Error('no archetype ' + key); return C.buildGen(DS.designBake(a.sel, a.over)); };

// one start, both ways. mode: 'spawn' | 'stand' | 'lineup' | 'water'
function both(B, id, mode) {
  const mk = () => { const p = C.makePilot(B.page, B.def, W, { style: 'normal', profile: undefined, shakedown: () => null }); if (C.navMake) { if (!W.__pageNav) W.__pageNav = C.navMake({ waypoints: W.aerodromes.concat(C.NAV_FIXES || []) }); p.setNav(W.__pageNav); } return p; };
  B.page.reset(0);
  const E = Object.assign({}, C, {
    console, window: {}, world: W, def: B.def, sim: B.page, curKey: 'gen', inGarage: false, destWant: 'CIRCUIT', fromId: id, destId: 'CIRCUIT',
    lastStart: null, lastSea: null, skipAir: false, startWhy: null, START_WATER: mode === 'water', ap: null,
    aeroById, mkPilot: mk, routeGear: () => C.stripGear(B.def && B.def.spec && B.def.spec.gear ? B.def : B.page), routeFitted: (g, f) => [f, 'CIRCUIT'], rollFromId: () => id, routeRefresh() {},
    rollHangarId: () => null, playerLoad: () => ({ sheds: {} }), playerPlotSite: undefined, shedDimsAt: () => null, storeStartNow: () => null, slotOnStand: () => null,
    flStartTaxi: () => mode !== 'lineup', startChain: (a, st, front) => mode === 'parked' ? { stand: { x: front.x + 14, z: front.z + 9, hdg: front.hdg + 0.4 }, why: 'parking' } : { stand: front, why: 'front' }, patternVisFor() {}, arriveFor: () => null, arriveSet() {},
  });
  if (mode === 'spawn') E.siteOf = () => null;
  E.ap = mk();
  pageStart(E);
  // (the strip's kind of start is what was asked, or this is another mode's row)
  const L = E.lastStart, got = !L ? 'water' : L.skipped ? 'lineup' : L.taxi ? (mode === 'parked' && E.startWhy === 'parking' ? 'parked' : 'stand') : 'spawn';
  const place = JSON.parse(JSON.stringify(linkPlace({ lastStart: L, lastSea: E.lastSea, fromId: id, destId: 'CIRCUIT' })));
  const H = SH.makeSimHost(C, { place, pilot: { kind: 'auto', nav: true }, withV: true, keepSim: { def: B.def, sim: B.host } }, W);
  const p = B.page.p, q = H.sim.p; let worst = 0, first = -1;
  for (let i = 0; i < B.page.n * 3; i++) if (!Object.is(p[i], q[i])) { if (first < 0) first = i; worst = Math.max(worst, Math.abs(p[i] - q[i])); }
  const eng = s => JSON.stringify((s.eng || []).map(e => ({ running: e.running, key: e.key, crank: e.crank })));
  const why = []; if (first >= 0) why.push('p[' + first + '], the worst ' + (worst * 1000).toFixed(1) + ' mm'); if (eng(B.page) !== eng(H.sim)) why.push('the engines'); if (E.ap.phase !== H.ap.phase) why.push('phase ' + E.ap.phase + ' / ' + H.ap.phase);
  return { got, why, worst };
}
const want = arg('strips', null), strips = W.aerodromes.filter(a => !want || want.split(',').includes(a.id)), land = strips.filter(a => !isWater(a)), lanes = strips.filter(isWater);
const make = key => { const def = buildOf(key); return { key, def, page: C.makeSim(def, W), host: C.makeSim(def, W) }; };

// 1. THE LAND STARTS. How many have a stand: the map RECORD's own (a runway with `stand`), not siteOf's answer, which is what the page reads
const nStand = JSON.parse(REC).layers.runways.filter(r => r.stand && land.some(a => a.id === r.id)).length;
for (const key of arg('builds', 'cub,c172,ls4,etrainer').split(',')) {
  const B = make(key), seen = { spawn: 0, stand: 0, parked: 0, lineup: 0 }, off = [];
  for (const a of land) for (const mode of ['spawn', 'stand', 'parked', 'lineup']) {
    const R = both(B, a.id, mode);
    if (R.got !== mode) { if (SHOW) console.log('       ' + key + ' ' + a.id + ' ' + mode + ': no such start here (' + R.got + ')'); continue; }
    seen[mode]++; if (R.why.length) off.push(a.id + ' ' + mode + ': ' + R.why.join(', '));
    if (SHOW) console.log('       ' + key + ' ' + a.id + ' ' + mode + ': ' + (R.why.join(', ') || 'the same'));
  }
  ok(!off.length, '1 ' + key + ': the page and the worker place it alike at every land start, to the bit', off.length + ' of ' + (seen.spawn + seen.stand + seen.parked + seen.lineup) + ' differ' + (off.length ? ': ' + off.slice(0, 6).join(' | ') : '') );
  if (!want) ok(seen.spawn === land.length && nStand > 0 && seen.stand === nStand && seen.parked === nStand && seen.lineup === nStand, '1 ' + key + ': the starts measured', land.length + ' land strips, ' + nStand + ' with a stand in the map record: ' + seen.spawn + ' spawns, ' + seen.stand + ' stands, ' + seen.parked + ' parking spots, ' + seen.lineup + ' line-ups');
}
// 2. THE WATER
if (!want) {
  const B = make('petrel'), off = []; let m = 0;
  for (const a of land.concat(lanes)) { const R = both(B, a.id, 'water'); if (R.got !== 'water') { off.push(a.id + ': the page did not start it on the water'); continue; } m++; if (R.why.length) off.push(a.id + ': ' + R.why.join(', ')); }
  ok(!off.length && lanes.length > 0, '2 the amphibian on the water, from every strip and lane: placed alike', off.length + ' of ' + m + ' differ' + (off.length ? ': ' + off.slice(0, 5).join(' | ') : ''));
}
// 3. THE CALIBRATION: the old worker's seat (pitched, not rolled) is another place, and this comparison sees it
{
  const B = make('cub'); let told = 0;
  for (const a of land) { for (const [s, o] of [[B.page, { roll: true }], [B.host, undefined]]) { s.reset(0); if (s.stance) s.stance(); C.placeAtAerodrome(s, a); C.seatOnGround(s, (x, z) => W.terrainH(x, z), B.def.refs, o); }
    for (let i = 0; i < B.page.n * 3; i++) if (!Object.is(B.page.p[i], B.host.p[i])) { told++; break; } }
  ok(told > 0, '3 calibration: seated without the roll, the cub stands elsewhere', told + ' of ' + land.length + ' strips');
}
console.log(n + ' checks, ' + fails + ' failed');
console.log('GATE SIMWORKER-START: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));   // (run_gates takes a line that ends here, nothing after PASS)
process.exit(fails ? 1 : 0);
