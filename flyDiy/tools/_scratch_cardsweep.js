'use strict';
// SCRATCH (ARCHETYPES RETIRED, 24 Dec; never lands): every DEFAULT-LIST card (builds/lists/official_planes.json's rows, then
// every other visible row the normal game's Fleet shows: reproduction/story/original/wip/boatlab) loaded as the GAME flies it
// (tools/_load_build.js loadBuild: the page's own load door + join + energy write-back, one child per build, cached; GATE
// JOINPARITY holds it to the page) - the static margin drawn and at the worst corner, the shakedown's circuit, and (--fly)
// the ARCHETYPES gate's circuit at half tanks. The predicted reds of moving GATE ARCHETYPES + the margin row onto the cards.
// run from flyDiy/:  node --max-old-space-size=4096 tools/_scratch_cardsweep.js [--fly] [--rows=1,2,50]
const path = require('path'), fs = require('fs'), T = __dirname, ROOT = path.join(T, '..');
const C = require(path.join(T, 'flight_core.js'));
for (const k of Object.keys(C)) if (!(k in global)) global[k] = C[k];
const LB = require(path.join(T, '_load_build.js'));
const FLY = process.argv.includes('--fly');
const rowsArg = (process.argv.find(a => a.startsWith('--rows=')) || '').slice(7);
const clone = o => JSON.parse(JSON.stringify(o));
const pc = v => (Number.isFinite(v) ? (100 * v).toFixed(1) : '-');
const f3 = v => (Number.isFinite(+v) ? (+v).toFixed(3) : '-');
const L = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')).planes;
const OFF = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/official_planes.json'), 'utf8')).rows;
const byN = new Map(L.map(r => [r.n, r]));
const SHOWN = ['reproduction', 'story', 'original', 'wip', 'boatlab'];
let rows = OFF.map(n => byN.get(n)).filter(Boolean).map(r => Object.assign({ off: 1 }, r));
for (const r of L) if (!OFF.includes(r.n) && !r.hidden && SHOWN.includes(r.list)) rows.push(r);
if (rowsArg) { const W = rowsArg.split(',').map(Number); rows = rows.filter(r => W.includes(r.n)); }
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

console.log('row  off list          name                          | SM     worst  circ | flown (gate circuit, half tanks) | join errs | file');
const sum = { n: 0, neg: [], warn: [], circNo: [], flyRed: [], err: [], nofile: [] };
for (const r of rows) {
  const head = String(r.n).padEnd(4) + (r.off ? ' *  ' : '    ') + String(r.list).padEnd(13) + ' ' + String(r.name).slice(0, 29).padEnd(29);
  if (!r.file || !fs.existsSync(path.join(ROOT, r.file))) { console.log(head, '| NO FILE', r.file || '(shape row)'); sum.nofile.push(r.n); continue; }
  sum.n++;
  let b, j;
  try { b = LB.loadBuild(r.file); j = meas(b.spec); } catch (e) { j = { err: e.message }; }
  if (j.err) { console.log(head, '| ERROR', String(j.err).slice(0, 160)); sum.err.push(r.n); continue; }
  let fl = '';
  if (FLY) {
    const s0 = b.spec, glider = !(s0.engines || []).some(e => e && e.engOn !== 0 && (e.power || e.kW || e.hp || e.model)) || /glider|sailplane/i.test(r.name), maxS = glider ? 900 : 700;
    const half = s0.fuel && s0.fuel.litres > 0 ? genSpecAtFuel(s0, s0.fuel.litres / 2) : s0;
    try { const q = fly(half, maxS); fl = q.ok ? 'completed ' + q.t.toFixed(0) + ' s' : 'RED ' + q.out + ' ' + q.phase + ' ' + q.t.toFixed(0) + ' s ' + q.why; if (!q.ok) sum.flyRed.push(r.n + ' ' + r.name); }
    catch (e) { fl = 'RED threw ' + e.message; sum.flyRed.push(r.n + ' ' + r.name); }
  }
  const tag = r.n + ' ' + r.name + ' ' + pc(j.sm);
  if (j.sm < 0) sum.neg.push(tag); else if (j.sm < 0.05) sum.warn.push(tag);
  if (!j.circuit) sum.circNo.push(r.n + ' ' + r.name);
  console.log(head, '|', pc(j.sm).padStart(6), pc(j.aft).padStart(6), j.circuit ? ' ok ' : ' NO ', '|', fl.slice(0, 120), '|', String((b.errors || []).length), '|', r.file);
}
console.log('\nSUMMARY cards', sum.n, '| no file:', sum.nofile.join(' ') || 'none');
console.log('NEGATIVE static margin drawn (margin row FAIL):', sum.neg.join(', ') || 'none');
console.log('under +5 % (WARN):', sum.warn.join(', ') || 'none');
console.log('shakedown circuit NO:', sum.circNo.join(', ') || 'none');
if (FLY) console.log('gate circuit RED:', sum.flyRed.join(', ') || 'none');
console.log('ERRORS:', sum.err.join(' ') || 'none');
