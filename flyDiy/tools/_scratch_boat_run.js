// SCRATCH, never for master (WS-527): one boat-lab card's run from the water on THE GAME'S PATH (tools/_tour_lib.js gameHost, as
// ap_smooth_probe flies it), printing a line every 5 s of flight AS IT GOES, with the wall clock, so a run that never ends shows where.
//   node _scratch_boat_run.js <flyDiy root> <build.json> [--order SEA,w22] [--max 300] [--wall 1500] [--nocap] [--porp off|rate]
// --nocap: the take-off roll's ground power cap (43_pilot ROLL: `capT = V < VTailUp ? GP.cap : 1`, genGroundPowerCap, a WHEEL
// nose-over rule) is not applied on the water. Patched as flight_core.js is read; the text must be there once.
'use strict';
const path = require('path'), fs = require('fs');
const [ROOT, BUILD] = process.argv.slice(2), argv = process.argv.slice(4), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
process.chdir(ROOT); const T = path.resolve("tools"), core = path.join(T, "flight_core.js");
// --porp off|rate: the servos' porpoise damper (39b S.porpoise, G1880). off = its throttle ceiling is not applied; rate = its
// attitude term (porpKth x the degrees under porpTh0) is dropped, the nose-down-rate term kept.
const PATCH = [];
if (argv.includes("--nocap")) PATCH.push(["let capT = V < (A.VTailUp ?? 0) ? GP.cap : 1;", "let capT = (V < (A.VTailUp ?? 0) && !sim.hydro) ? GP.cap : 1;"]);
if (opt("porp") === "off") PATCH.push(["if (S.thrCap < 1) c.thr = Math.min(c.thr, S.thrCap);", ";"]);
if (opt("porp") === "rate") PATCH.push([" - PP.kth * Math.max(0, PP.th0 - thD)", ""]);
if (PATCH.length) {
  const X = require("module")._extensions, js0 = X[".js"];
  X[".js"] = (m, f) => { if (path.resolve(f) !== path.resolve(core)) return js0(m, f); let s = fs.readFileSync(f, "utf8");
    for (const [A0, A1] of PATCH) { const n = s.split(A0).length - 1; if (n !== 1) throw new Error("patch text there " + n + " times: " + A0); s = s.replace(A0, A1); }
    m._compile(s, f); };
}
const PT = require(path.join(T, 'pilot_trace.js')); PT.loadPanel();
const C = require(core), IN = require(path.join(T, 'island_node.js')), TR = require(path.join(T, '_tour_lib.js'));
const r = (v, n = 2) => v == null || !isFinite(v) ? null : +(+v).toFixed(n), D = 57.29578, t0 = Date.now(), MAX = +opt('max', 300), WALL = +opt('wall', 1500);
const def = TR.defOf(C, PT, path.resolve(BUILD)); def.params = Object.assign({}, def.params, { damage: false });
const W = TR.tourWorld(C, IN, fs).W, [a, b] = opt('order', 'SEA,w22').split(',').map(id => W.aerodromes.find(x => x.id === id));
const H = TR.gameHost(C, W, def, a, b, { day: null, damage: false }), sim = H.sim;
const gp = typeof C.genGroundPowerCap === 'function' ? C.genGroundPowerCap(H.def, sim.thrustAt(0), sim.totalM * 9.81) : null;
console.log('HEAD ' + JSON.stringify({ build: path.basename(BUILD), nocap: argv.includes('--nocap'), porp: opt('porp', null), mass: r(sim.totalM, 1), staticThrustN: r(sim.thrustAt(0), 0), groundCap: gp && { ratio: r(gp.ratio, 3), cap: r(gp.cap, 3), hT: r(gp.hT, 3), hCg: r(gp.hCg, 3), d: r(gp.d, 3) },
  substeps: H.def.params.substeps, nodes: sim.n, refs: { mains: (H.def.refs.mains || []).length, tw: H.def.refs.tw } }));
H.queueCmd({ cmd: 'start' });
let t = 0, ph0 = null, last = Date.now(), end = 'max';
const line = tag => { const m = H.ap._m || {}, c = sim.ctl || {}, v = sim.cgVel(), [xA, yU] = sim.axes(), fl = sim.hydro ? sim.hydro.floats.map(x => r(x.wet, 2)) : null;
  console.log(tag + ' ' + JSON.stringify({ t: r(t, 1), wall: r((Date.now() - t0) / 1000, 1), ph: H.ap.phase, V: r(Math.hypot(v[0], v[2])), vy: r(v[1]), pitch: r(-Math.asin(Math.max(-1, Math.min(1, xA[1]))) * D, 1), up: r(yU[1], 3),
    agl: r(m.agl), thr: r(c.thr), cap: r(H.ap.thrCap), de: r(c.de, 3), wet: fl, bad: sim.stats ? !!sim.stats().bad : null })); };
for (let k = 0; k < MAX * 60; k++) {
  H.step(); t += 1 / 60; const ph = H.ap.phase;
  if (ph !== ph0) { line('PHASE'); ph0 = ph; }
  if (k % 300 === 0) line('AT');
  if (!isFinite(sim.cgPos()[0])) { end = 'NaN'; break; }
  if ((Date.now() - t0) / 1000 > WALL) { end = 'wall'; break; }
  if (ph === 'ABORT' || ph === 'STOPPED' || ph === 'CLIMB') { end = ph; break; }
}
line('END'); console.log('VERDICTS ' + JSON.stringify(((H.ap.report || {}).verdicts || []).map(x => r(x.t, 0) + ' ' + x.code + ': ' + (x.note || '')), null, 0) + ' end=' + end);
