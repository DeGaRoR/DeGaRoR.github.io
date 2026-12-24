// SCRATCH (WS-561 / WS-582, never lands): every archetype, PRE-JOIN (designBake + the drawn tail, what GATE ARCHETYPES
// flies today) against its JOINED BAKE (tools/_bake_joined.js bakeCard: the page's own layers headless, then the join's
// measure() - "the aeroplane the game flies for that card"). Per card: the static margin drawn and at its worst corner,
// the wing's xLE / place.dx and the first engine's x on each side, the shakedown's circuit verdict, and (--fly) the
// gate's own circuit flown on the JOINED spec at half tanks - so the list of archetypes the gate turns red, once it flies
// what players fly, is measured before the change.
// v2: bakes until two joined bakes in a row agree (WS-563), the bake number printed
// run from flyDiy/: node tools/_scratch_archsweep.js [--fly] [--only=key,key]
'use strict';
// v3 (Garage, WS-563/588): ONE FRESH CHILD PROCESS PER CARD, settled inside it - in one process a card can read its
// predecessor's carried-over value (the Stearman after the Tiger Moth) identically on every bake. The parent only spawns
// and sums; each child (--one=key) bakes, settles, measures and flies one card, and prints one SUMJSON line.
{
  const one0 = process.argv.find(a => a.startsWith('--one='));
  if (!one0) {
    const cp = require('child_process'), D0 = require(require('path').join(__dirname, '_cage_design.js'));
    const only0 = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7), O0 = only0 ? only0.split(',') : null;
    const tot = { n: 0, preNeg: [], joinNeg: [], joinWarn: [], flyRed: [], err: [] };
    console.log('key'.padEnd(16), '| PRE  SM  worst  circ  xLE     pdx     engX    | JOINED SM worst circ  xLE     pdx     engX    | dSM   | joined errs | fly(joined)');
    for (const a of D0.ARCHETYPES) {
      if (O0 && !O0.includes(a.key)) continue;
      const r = cp.spawnSync(process.execPath, ['--max-old-space-size=4096', __filename, '--one=' + a.key].concat(process.argv.includes('--fly') ? ['--fly'] : []), { encoding: 'utf8', maxBuffer: 64 << 20 });
      const out = (r.stdout || '').split('\n');
      for (const l of out) if (l && !l.startsWith('SUMJSON ') && !l.startsWith('key ') && !l.startsWith('SUMMARY') && !/^(JOINED|ERRORS)/.test(l) && l.trim()) console.log(l);
      const sj = out.find(l => l.startsWith('SUMJSON '));
      if (!sj) { console.log(a.key.padEnd(16), '| CHILD FAILED exit', r.status, (r.stderr || '').split('\n').slice(-3).join(' | ')); tot.err.push(a.key); continue; }
      const q = JSON.parse(sj.slice(8)); for (const k of Object.keys(tot)) tot[k] = k === 'n' ? tot.n + q.n : tot[k].concat(q[k]);
    }
    console.log('\nSUMMARY archetypes', tot.n, '| pre-join negative:', tot.preNeg.join(' ') || 'none');
    console.log('JOINED negative (FAIL under the margin row):', tot.joinNeg.join(', ') || 'none');
    console.log('JOINED under +5 % (WARN):', tot.joinWarn.join(', ') || 'none');
    if (process.argv.includes('--fly')) console.log('JOINED circuit RED (the gate flying what players fly):', tot.flyRed.join(' ') || 'none');
    console.log('ERRORS:', tot.err.join(' ') || 'none');
    process.exit(0);
  }
}
const path = require('path'), T = __dirname;
const BJ = require(path.join(T, '_bake_joined.js'));
BJ.loadPanel();
const C = require(path.join(T, 'flight_core.js'));
for (const k of Object.keys(C)) if (!(k in global)) global[k] = C[k];
const D = require(path.join(T, '_cage_design.js'));
const TH = require(path.join(T, '_tail_headless.js'));
const FLY = process.argv.includes('--fly');
const onlyArg = (process.argv.find(a => a.startsWith('--one=')) || '').slice(6);
const ONLY = onlyArg ? onlyArg.split(',') : null;
const clone = o => JSON.parse(JSON.stringify(o));
const pc = v => (Number.isFinite(v) ? (100 * v).toFixed(1) : '-');
const f3 = v => (Number.isFinite(+v) ? (+v).toFixed(3) : '-');

function pre(a) {
  const spec = D.designBake(a.sel, a.over);
  try { const tb = TH.tailBuild(D.designFull(a.sel, a.over).full, { level: 2 }); if (!tb.approx.length) TH.tailApply(spec, TH.tailRows(tb)); } catch (e) {}
  return spec;
}
function meas(spec) {
  try {
    const sh = C.genShakedown(C.buildGen(clone(spec))), E = sh.envelope || {};
    return { sm: sh.staticMargin, aft: E.staticMarginAft, circuit: !!sh.flyableCircuit, climb: sh.climbRate, TO: sh.TORun,
             xLE: spec.wings && spec.wings[0] && spec.wings[0].xLE, pdx: spec.wings && spec.wings[0] && spec.wings[0].place && spec.wings[0].place.dx,
             ex: spec.engines && spec.engines[0] && spec.engines[0].x, xLEmac: sh.xLEmac };
  } catch (e) { return { err: e.message }; }
}
function fly(spec, maxS) {
  const world = makeWorld(), def = buildGen(spec), sim = makeSim(def, world);
  sim.reset(0);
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
  const v = (ap.report.verdicts || []).find(q => /reject|capsiz|nose|give|gave|float/i.test(q.code + ' ' + q.note));
  return { ok: !nan && ap.report.outcome === 'completed' && ap.phase === 'STOPPED' && tEnd < maxS, out: ap.report.outcome, phase: ap.phase, t: tEnd, why: v ? v.code + ' ' + v.note : '' };
}

console.log('key'.padEnd(16), '| PRE  SM  worst  circ  xLE     pdx     engX    | JOINED SM worst circ  xLE     pdx     engX    | dSM   | joined errs | fly(joined)');
const sum = { n: 0, preNeg: [], joinNeg: [], joinWarn: [], flyRed: [], err: [] };
for (const a of D.ARCHETYPES) {
  if (ONLY && !ONLY.includes(a.key)) continue;
  const reason = D.archInactive(a);
  if (reason) { console.log(a.key.padEnd(16), '| SKIP', reason); continue; }
  sum.n++;
  let p, j, r;
  try { p = meas(pre(a)); } catch (e) { p = { err: e.message }; }
  // WS-563 (Garage, 24 Dec): bakeJoined's first bake is unsettled on some cards - bake until two in a row agree (max 4)
  let settle = '';
  try { r = BJ.bakeCard(a.key); let k = 1; for (; k < 4; k++) { const r2 = BJ.bakeCard(a.key); const same = JSON.stringify(r2.spec) === JSON.stringify(r.spec); r = r2; if (same) break; } settle = k === 1 ? '' : ' (settled at bake ' + (k + 1) + ')'; j = meas(r.spec); } catch (e) { j = { err: e.message }; r = null; }
  if (p.err || j.err) { console.log(a.key.padEnd(16), '| ERROR', p.err || '', '|', j.err || ''); sum.err.push(a.key); continue; }
  let fl = '';
  if (FLY) {
    const role = D.optionOf('role', a.sel.role), maxS = role && role.value === 'glider' ? 900 : 700;
    const s0 = r.spec, half = s0.fuel && s0.fuel.litres > 0 ? genSpecAtFuel(s0, s0.fuel.litres / 2) : s0;
    try { const q = fly(half, maxS); fl = q.ok ? 'completed ' + q.t.toFixed(0) + ' s' : 'RED ' + q.out + ' ' + q.phase + ' ' + q.t.toFixed(0) + ' s ' + q.why; if (!q.ok) sum.flyRed.push(a.key); }
    catch (e) { fl = 'RED threw ' + e.message; sum.flyRed.push(a.key); }
  }
  if (p.sm < 0) sum.preNeg.push(a.key);
  if (j.sm < 0) sum.joinNeg.push(a.key + ' ' + pc(j.sm)); else if (j.sm < 0.05) sum.joinWarn.push(a.key + ' ' + pc(j.sm));
  console.log(a.key.padEnd(16), '|', pc(p.sm).padStart(6), pc(p.aft).padStart(6), p.circuit ? ' ok ' : ' NO ', f3(p.xLE).padStart(7), f3(p.pdx).padStart(7), f3(p.ex).padStart(7),
    '|', pc(j.sm).padStart(6), pc(j.aft).padStart(6), j.circuit ? ' ok ' : ' NO ', f3(j.xLE).padStart(7), f3(j.pdx).padStart(7), f3(j.ex).padStart(7),
    '|', pc(j.sm - p.sm).padStart(6), '|', String((r.errors || []).length).padStart(3), (r.errors || []).slice(0, 1).join('').slice(0, 50), '|', fl + settle);
}
console.log('\nSUMMARY archetypes', sum.n, '| pre-join negative:', sum.preNeg.join(' ') || 'none');
console.log('JOINED negative (FAIL under the margin row):', sum.joinNeg.join(', ') || 'none');
console.log('JOINED under +5 % (WARN):', sum.joinWarn.join(', ') || 'none');
if (FLY) console.log('JOINED circuit RED (the gate flying what players fly):', sum.flyRed.join(' ') || 'none');
console.log('ERRORS:', sum.err.join(' ') || 'none');
console.log('SUMJSON ' + JSON.stringify(sum));
