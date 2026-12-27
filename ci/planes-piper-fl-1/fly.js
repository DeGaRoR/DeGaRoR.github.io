// fly.js <seed 1-5 | parked> <out.json> - from a built tree's flyDiy/. planes-piper-fl-1's flights (W8).
// The game's own pilot through tools/circuit_harness.js runCircuit (HOME, settleS 10). runCircuit takes perturb {z, v} (no seed): seed k -> the
// harness's own asymmetric start scaled by k: perturb { z: 0.25*k m, v: 0.001*k } (k 1-5). Collectors only (onStep); the gate's own checks unused.
'use strict';
const fs = require('fs'), C = require(process.cwd() + '/tools/flight_core.js'), LB = require(process.cwd() + '/tools/_load_build.js');
const { runCircuit } = require(process.cwd() + '/tools/circuit_harness.js');
const CARD = 'builds/player/pa28_cherokee_2026-12-04.json';
const [arg, out] = process.argv.slice(2);
const mkDef = () => { const r = LB.loadBuild(CARD); const d = C.buildGen(r.spec); return Object.assign({}, d, { params: Object.assign({}, d.params, { damage: true }) }); };
const TAILTAG = /^(HTL|HTR|HF|HR|HB)$/;
if (arg === 'parked') {   // PROPCLEAR's own reading: settled, braked 4 s, then the disc's least clearance for 0.5 s; deck angle = pitch
  const def = mkDef(), s = C.makeSim(def, C.makeWorld()); s.reset(0); if (s.stance) s.stance();
  const dr = s.damage().drive; for (let i = 0; i < 240; i++) { s.ctl.brake = 1; s.step(1/60); }
  const settle = dr.map(d => d.gapMin); for (const d of dr) d.gapMin = Infinity;
  for (let i = 0; i < 30; i++) { s.ctl.brake = 1; s.step(1/60); }
  const gaps = dr.map((d, k) => Number.isFinite(d.gapMin) ? d.gapMin : settle[k]);
  const ax = s.axes(), pitch = -Math.asin(Math.max(-1, Math.min(1, ax[0][1]))) * 180 / Math.PI;
  fs.writeFileSync(out, JSON.stringify({ parked: true, discCm: Math.min(...gaps) * 100, deckDeg: pitch, struck: dr.some(d => d.strike) }));
  process.exit(0);
}
const k = +arg; let def0 = null;
const R = { seed: k, perturb: { z: 0.25 * k, v: 0.001 * k }, tailMax: 0, noseMax: 0, strokeCm: 0, strokeAllCm: 0, gapLand: Infinity, gapRoll: Infinity, gapTO: Infinity, phases: [] };
let tdSeen = false;
const LAND = new Set(['FLARE', 'TOUCHDOWN', 'LANDING', 'ROUND_OUT', 'ROUNDOUT']);
const res = runCircuit({
  id: 'PIPERFL', build: () => (def0 = mkDef()), perturb: R.perturb, settleS: 10, maxS: 420,
  tip: { tag: 'WF', midZ: 2, tipZ: 4.5, tol: 1.5 },
  onStep(ctx) {
    const { sim, ap, def } = ctx, tg = i => def.nodes[i].tag;
    if (!R.tw) { R.tw = def.nodes.findIndex(n => n.tag === 'TW'); }
    for (const b of sim.beams) {
      const ta = tg(b.a), tb = tg(b.b), st = Math.abs(b.strain);
      if (TAILTAG.test(ta) && TAILTAG.test(tb)) R.tailMax = Math.max(R.tailMax, st);
      if (b.gear && (b.a === R.tw || b.b === R.tw)) {
        R.noseMax = Math.max(R.noseMax, st);
        const sh = -b.strain * b.L0 * 100; R.strokeAllCm = Math.max(R.strokeAllCm, sh);
        if (/^MNTB/.test(ta) || /^MNTB/.test(tb)) R.strokeCm = Math.max(R.strokeCm, sh);
      }
    }
    const dr = sim.damage() && sim.damage().drive, ph = ap.phase;
    if (R.phases[R.phases.length - 1] !== ph) R.phases.push(ph);
    if (ap.tdInfo) tdSeen = true;
    if (dr && dr.length) {
      const g = Math.min(...dr.map(d => d.gapMin));
      if (Number.isFinite(g)) {
        if (ph === 'ROLLOUT' || (tdSeen && ph === 'STOPPED')) R.gapRoll = Math.min(R.gapRoll, g);
        else if (LAND.has(ph) || (tdSeen && ph !== 'ROLLOUT')) R.gapLand = Math.min(R.gapLand, g);
        else if (!tdSeen && /TAKEOFF|ROLL|LINEUP|TAXI/.test(ph)) R.gapTO = Math.min(R.gapTO, g);
      }
      for (const d of dr) d.gapMin = Infinity;   // a per-step reading (the drive writes its running least)
    }
  },
  checks: () => ({}),
  uprightCheck: false,
});
const ctx = res.ctx, dm = ctx.sim.damage();
Object.assign(R, { completed: ctx.ap.phase === 'STOPPED' && !!ctx.td, crashed: !!(dm && dm.crashed), crashWhy: dm && dm.reason || null,
  sink: ctx.td ? ctx.td.sink : null, tdV: ctx.td ? ctx.td.V * 3.6 : null, lastPhase: ctx.ap.phase, t: ctx.t,
  chassisMaxPct: ctx.smaxCh * 100, gearMaxPct: ctx.smaxGr * 100, propStrike: !!(dm && (dm.propStrike || dm.strike)), twOleo: ctx.sim.twOleo() });
R.tailMaxPct = R.tailMax * 100; R.noseMaxPct = R.noseMax * 100;
for (const x of ['gapLand', 'gapRoll', 'gapTO']) R[x + 'Cm'] = Number.isFinite(R[x]) ? R[x] * 100 : null;
fs.writeFileSync(out, JSON.stringify(R));
