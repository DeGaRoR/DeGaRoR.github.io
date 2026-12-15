#!/usr/bin/env node
// SIMWORKER DRIFT (map reds, 15 Dec; from A0 REDS' _simw_first_steps.js) - how far the worker's flight is from the page's, and
// the page's from itself. A measuring tool, no gate.   node tools/_simw_drift.js <outdir> [builds] [secs]
// Three page runs a build, one at a time: inline, inline AGAIN (the control: is the page the same flight twice?), simw.
// Printed for inline|inline2 and inline|simw: the first steps' p / v / out / ctl / eng, both worlds' facts at the
// flight's start (day, wind, ground, obstacles), and the CG's distance at 1 / 5 / 10 / 20 / 30 / 45 / 60 s.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const a = argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const BUILDS = { cub: null, cessna: 'builds/cessna172r_2026-11-08.json' };
const RATE = 2;

const fnv = (h, a) => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619) >>> 0; return h; };
const hx = arr => Buffer.from(Float64Array.from(arr).buffer).toString('hex');

// ============================================================ THE CHILD: one page, one mode
async function child() {
  const mode = arg('child'), build = arg('build', 'cub'), out = arg('out'), fault = arg('fault', '');
  const SECS = +arg('secs', 40), TOTAL = Math.round(SECS * 60);
  const { openPage } = require('./_page_node.js');
  const SH = require(path.join(ROOT, 'src', 'viewer', 'sim_host.js'));
  const S = SH.SIM_SNAP;
  const storage = {};
  if (BUILDS[build]) storage['flydiy.wip'] = fs.readFileSync(path.join(ROOT, BUILDS[build]), 'utf8');
  const DUMP = +(process.env.SIMWP_DUMP || 0);   // debugging: the first N steps' whole p, v, out, ctl, eng (R.dump)
  const R = { mode, build, dump: {}, steps: {}, frames: [], mainSteps: 0, mainStepsFlight: 0, otherSteps: 0, otherWho: {}, errors: [], t: {} };
  let rec = false, FP = null, W = null, flightSim = null, stepN = 0, epoch = null;
  const t0 = Date.now();
  const hooks = {
    beforeScript(name, P) {
      if (name !== 'src/viewer/app.js') return;
      const Wn = P.win, mk = Wn.makeSim;
      // every sim the page makes: its step counted (on the page's thread), and the flight's recorded after each step
      Wn.makeSim = function () {
        const sim = mk.apply(this, arguments), st = sim.step;
        sim.step = function () {
          R.mainSteps++;
          const r = st.apply(this, arguments);
          if (rec && sim !== flightSim) {
            // another sim on the page (a planner's probe, a sheet's shakedown): not the flight's solver - named, counted
            R.otherSteps++;
            if (R.otherSteps % 500 === 1) { const at = (new Error().stack || '').split('\n').slice(2, 7).map(l => l.trim().replace(/^at /, '').replace(/\(.*[\/\\]/, '(')).join(' < ');
              R.otherWho[at] = (R.otherWho[at] || 0) + 1; }
          } else if (rec) {
            R.mainStepsFlight++;
            if (mode === 'inline') {
              stepN++;
              const cg = new Float64Array(sim.cgPos());
              (R.cg = R.cg || {})[stepN] = Array.from(cg); R.steps[stepN] = [fnv(2166136261, sim.p), fnv(2166136261, sim.v), fnv(2166136261, cg), FP.ap().phase];
              if (stepN <= DUMP) R.dump[stepN] = { p: Array.from(sim.p), v: Array.from(sim.v), out: JSON.parse(JSON.stringify(sim.out, (k, x) => (k === 'hydro' ? undefined : x))), ctl: JSON.parse(JSON.stringify(sim.ctl)), eng: JSON.parse(JSON.stringify(sim.eng)) };
            }
          }
          return r;
        };
        return sim;
      };
    },
  };
  // the worker's snapshots, seen before the page takes them (a transferred buffer is read here, then handed on)
  const tap = (w, m) => {
    if (!rec || !m || m.kind !== 'snap') return;
    const f = new Float64Array(m.buf), n = f[S.N], n3 = 3 * n;
    if (epoch == null || f[S.EPOCH] !== epoch) return;
    const k = f[S.STEP];
    if (k < 1) return;
    const p = f.subarray(S.HEAD, S.HEAD + n3), v = f.subarray(S.HEAD + n3, S.HEAD + 2 * n3), cg = f.subarray(S.CG, S.CG + 3);
    const ph = m.meta && m.meta.ap && m.meta.ap.phase;
    (R.cg = R.cg || {})[k] = Array.from(cg); R.steps[k] = [fnv(2166136261, p), fnv(2166136261, v), fnv(2166136261, cg), ph != null ? ph : (R.steps[k - 1] ? R.steps[k - 1][3] : null)];
    if (k <= DUMP) R.dump[k] = { p: Array.from(p), v: Array.from(v), out: m.meta.out, ctl: m.meta.ctl, eng: m.meta.eng };
  };
  // the worker denied the page's obstacles (selftest): the harness strips every `obst` command on its way
  const strip = m => { if (!m) return m; if (m.cmd === 'obst') return null; if (m.cmd === 'batch') return Object.assign({}, m, { list: (m.list || []).filter(c => c.cmd !== 'obst') }); return m; };
  // the start stamped two steps late (selftest): the page's `started` reaching the worker at the wrong boundary
  const late = m => { if (m && m.cmd === 'batch') for (const c of m.list || []) if (c.cmd === 'start' && c.k != null) c.k += 2; return m; };
  const P = await openPage({ quiet: true, storage, hooks, query: mode === 'simw' ? 'simw=1' : 'simw=0', workers: /sim_host\.js/, onWorkerMessage: tap,
                             workerPostFilter: (w, m) => { if (m && m.cmd === 'init') R.init = JSON.parse(JSON.stringify(Object.assign({}, m, { world: m.world === 'keep' ? 'keep' : 'made' }))); if (m && m.cmd === 'mkworld') R.mkworld = JSON.parse(JSON.stringify(Object.assign({}, m.world, { premises: !!m.world.premises }))); return m; } });
  W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  R.t.garage = Date.now() - t0;
  W.document.getElementById('bGo').click();
  // (B8B9: a roll-out with nothing new to do shows no screen - its trip in window.FLYDIY_TRIPS says when it is done)
  const tripDone = () => { const T = W.FLYDIY_TRIPS; const t = T && T[T.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(() => (W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout')), 900000);
  R.t.rollout = Date.now() - t0 - R.t.garage;
  FP = W.FLIGHT_PROBE;
  const RD = FP.renderer();
  RD.render = function () {}; if (RD.shadowMap) RD.shadowMap.render = function () {};
  W.TEST_FLIGHT.rate(RATE);
  const SW = W.FLYDIY_SIMW || null;
  flightSim = FP.sim();
  // the page's world as the flight starts (both modes: is the second page run the same world?)
  const pts0 = (c => [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].map(q => [c[0] + q[0], c[1], c[2] + q[1]]))(Array.from(flightSim.cgPos()));
  const facts = t => { try { return JSON.parse(JSON.stringify(W.SIM_HOST.probe(FP.world(), pts0, t, null, t === 0 ? { grid: 48 } : undefined))); } catch (e) { return { error: String(e) }; } };
  R.start = { conv: FP.world().climate && FP.world().climate.convState ? JSON.parse(JSON.stringify(FP.world().climate.convState())) : null, day: JSON.parse(JSON.stringify(FP.world().day || null, (k, x) => (typeof x === 'function' ? undefined : x))), ctl: JSON.parse(JSON.stringify(flightSim.ctl)), out: JSON.parse(JSON.stringify(flightSim.out, (k, x) => (k === 'hydro' ? undefined : x))), fuel: JSON.parse(JSON.stringify(flightSim.fuel || null)), p: Array.from(flightSim.p), frame: P.frame ? (typeof P.frame === 'function' ? P.frame() : P.frame) : null, steps0: SW ? SW.state().stepsPosted : stepN };
  rec = true;
  const stepsNow = () => (mode === 'simw' ? (SW ? SW.state().stepsPosted : 0) : stepN);
  const shown = () => (mode === 'simw' ? (SW ? SW.state().lastStep : 0) : stepN);
  let strayed = false, lastShown = -1;
  const t1 = Date.now();
  P.onFrame((ph) => {
    if (ph !== 'end' || !rec) return;
    if (mode === 'simw' && SW && epoch == null) { const s = SW.state(); if (s.flight && s.flight.live) epoch = s.flight.epoch; }
    const k = shown();
    if (k > 0 && k !== lastShown) {
      lastShown = k;
      const sim = FP.sim(), ap = FP.ap();
      R.frames.push([k, hx(sim.cgPos()), hx([].concat(...sim.axes())), hx(sim.bodyOrigin()), ap.phase]);
    }
  });
  const until = async (cond, maxFrames) => { for (let i = 0; i < maxFrames && !cond(); i++) await P.frames(1); return cond(); };
  await until(() => {
    if (fault === 'stray' && !strayed && stepsNow() > 120) { strayed = true; FP.sim().step(1 / 60); }
    return shown() >= TOTAL;
  }, Math.ceil(TOTAL / RATE) + 3000);
  R.t.flight = Date.now() - t1;
  R.shownEnd = shown(); R.postedEnd = stepsNow();
  R.phaseEnd = FP.ap().phase;
  if (SW) { const s = SW.state(); R.simw = { phase: s.phase, reason: s.reason, placeOk: s.placeOk, placeDiff: s.placeDiff, wvSent: s.wvSent, wvSeen: s.wvSeen, wvBad: s.wvBad,
    strays: s.strays, snaps: s.snaps, cmds: s.cmds, initMs: s.initMs, bootFetchMs: s.bootFetchMs, bootBytes: s.bootBytes, readyWaitFrames: s.readyWaitFrames, errors: s.errors, flights: s.flights, inline: s.inline }; }
  R.workers = P.workers();
  R.errors = P.errors.filter(e => !/impostor bake/.test(e)).slice(0, 20);
  R.mem = Math.round(process.memoryUsage().rss / 1048576);
  // DIAG: both worlds' facts at the flight's place, and what the page's own sim was made from
  { const cg = Array.from(flightSim.cgPos()), pts = [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]].map(q => [cg[0] + q[0], cg[1], cg[2] + q[1]]);
    R.pageDef = JSON.parse(JSON.stringify({ spec: FP.sim().def && FP.sim().def.spec, n: FP.sim().n }));
    R.genSpec = JSON.parse(JSON.stringify(W.FLIGHT_PROBE.genSpec ? W.FLIGHT_PROBE.genSpec() : null));
    R.factsEnd = facts(0); if (SW) { R.probePage = JSON.parse(JSON.stringify(SW.probe(pts, 0, 'diag', { grid: 48 }))); await until(() => SW.state().probe, 600); R.probeWorker = SW.state().probe; } }
  fs.writeFileSync(out, JSON.stringify(R));
  P.close();
  process.exit(0);
}

function diag() {
  const pos = argv.filter(a => !a.startsWith('--')), dir = path.resolve(pos[0] || 'simw_drift'), builds = (pos[1] || 'cub').split(','), secs = +(pos[2] || 62);
  fs.mkdirSync(dir, { recursive: true });
  const walk = (x, y, p, o) => { if (x === y || (x !== x && y !== y)) return; if (x && y && typeof x === 'object' && typeof y === 'object') { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) walk(x[k], y[k], p + '.' + k, o); return; } o.push(p + ': ' + JSON.stringify(x) + ' | ' + JSON.stringify(y)); };
  const show = (n, x, y) => { const o = []; walk(x, y, n, o); console.log(n + ': ' + o.length + ' differ'); o.slice(0, 40).forEach(l => console.log('    ' + l.slice(0, 260))); };
  for (const b of builds) {
    const R = {};
    for (const m of ['inline', 'inline2', 'simw']) { const out = path.join(dir, b + '_' + m + '.json'), t = Date.now();
      const r = spawnSync(process.execPath, ['--max-old-space-size=6000', __filename, '--child=' + (m === 'simw' ? 'simw' : 'inline'), '--build=' + b, '--secs=' + secs, '--out=' + out], { stdio: 'inherit', env: Object.assign({}, process.env, { SIMWP_DUMP: '6' }) });
      console.log('CHILD ' + b + ' ' + m + ' exit ' + r.status + ' in ' + Math.round((Date.now() - t) / 1000) + ' s'); if (r.status === 0) R[m] = JSON.parse(fs.readFileSync(out, 'utf8')); }
    if (R.simw) { const B = R.simw; console.log('simw ' + JSON.stringify(B.simw) + '\ninit ' + JSON.stringify(Object.assign({}, B.init, { spec: undefined, out: undefined })).slice(0, 4000));
      show('AT THE END, probe page|worker', B.probePage, B.probeWorker && B.probeWorker.facts); }
    for (const [n, A, B] of [['inline|inline2', R.inline, R.inline2], ['inline|simw', R.inline, R.simw]]) {
      if (!A || !B) { console.log('== ' + b + ' ' + n + ': NOT COMPARED, a run is missing'); continue; }
      console.log('\n================ ' + b + ' ' + n + ' phases ' + A.phaseEnd + ' ' + B.phaseEnd + ' errors ' + JSON.stringify(A.errors).slice(0, 400) + ' ' + JSON.stringify(B.errors).slice(0, 400));
      show('the page at the start', A.start, B.start);
      show('the page world at the end', A.factsEnd, B.factsEnd);
      let first = null; for (const k of Object.keys(A.steps).map(Number).sort((x, y) => x - y)) if (B.steps[k] && A.steps[k].slice(0, 2).join() !== B.steps[k].slice(0, 2).join()) { first = k; break; }
      console.log('FIRST STEP THAT DIFFERS: ' + first + ' (steps ' + Object.keys(A.steps).length + ' / ' + Object.keys(B.steps).length + ')');
      for (const t of [1, 2, 5, 10, 20, 30, 45, 60]) { const a = A.cg && A.cg[t * 60], c = B.cg && B.cg[t * 60]; if (a && c) console.log('  CG apart at ' + t + ' s: ' + (1000 * Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2])).toExponential(3) + ' mm  (' + A.steps[t * 60][3] + ' / ' + B.steps[t * 60][3] + ')'); }
      for (const k of Object.keys(A.dump)) { const X = A.dump[k], Y = B.dump[k]; if (!Y) continue;
        for (const f of ['p', 'v']) { const d = X[f].map((x, i) => Math.abs(x - Y[f][i])), top = d.map((x, i) => [x, i]).sort((x, y) => y[0] - x[0]).slice(0, 6);
          console.log('step ' + k + ' ' + f + ' nodes ' + X[f].length / 3 + '/' + Y[f].length / 3 + ' differ ' + d.filter(x => x > 0).length + ' max ' + top.map(q => q[0].toExponential(2) + '@n' + Math.floor(q[1] / 3) + 'xyz'[q[1] % 3]).join(' ')); }
        for (const f of ['out', 'ctl', 'eng']) show('step ' + k + ' ' + f, X[f], Y[f]); }
    }
  }
}
if (argv.some(a => a.startsWith('--child='))) child().catch(e => { console.error(e); process.exit(1); }); else diag();
