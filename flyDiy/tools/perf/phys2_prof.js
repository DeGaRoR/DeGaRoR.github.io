#!/usr/bin/env node
// PHYS2 PROF (Perf Lead, 23 Dec: "with the Cub, 100 % real time in flight, 95 % with the DC-3"): WHAT THE PHYSICS
// WORKER RUNS A FRAME, headless, as the Lab's test flight runs it - the test field (makeWorld opts.flat, G3790), the
// worker's own host (sim_host.js makeSimHost: the pilot's update, sim.step, the day's tick), and per frame the
// snapshot the worker publishes (H.write + H.meta: on a slow processor the worker publishes EVERY step, WS-391).
//
//   node tools/perf/phys2_prof.js --build builds/cub_2026-09-20_corrected.json [--secs 150] [--warm 5]
//        [--core <flight_core.js>]  fly another core (the A of an A/B)
//        [--prof [N]]               an in-process V8 profile of the timed frames: the top N by self and by total time
//        [--hash]                   every frame's p, v and readouts into one FNV line (the same line = the same flight)
//        [--nometa]                 no snapshot per frame (the solver and the pilot alone)
//        [--world flat|none|jolene] the test field (default), the analytic world, Jolene with its premises
//        [--lineup]                 start lined up (the skip), else on the runway's spawn
//        [--stand]                  start at HOME's stand (the Lab's flight: TAXI, HOLD, LINEUP before the roll)
//        [--prof] also prints PARTS: every sample put on the part of the step it was in - the child of the deepest
//                 substep / step / H.step frame on its stack (substep > aeroPass, step > ..., H.step > update ...) - with
//                 ms a step (its share of the in-step samples x the profiled frames' mean step; best with --nometa)
//        [--host <sim_host.js>]     another worker host (the A of an A/B); --metahash / --metasize: the snapshot's bytes
//   AB mode: node tools/perf/phys2_prof.js ab <coreA> <coreB> <rounds> -- <args...>   interleaved fresh processes,
//        the median step / meta ms per phase group (ground, air) of each, and B vs A
'use strict';
const path = require('path'), fs = require('fs'), cp = require('child_process');
const T = path.join(__dirname, '..'), ROOT = path.join(T, '..');
const argv = process.argv.slice(2);

if (argv[0] === 'ab') {
  const [, A, B, R] = argv, rest = argv.slice(argv.indexOf('--') + 1);
  const res = { A: [], B: [] };
  for (let r = 0; r < +R; r++) for (const [k, core] of (r % 2 ? [['B', B], ['A', A]] : [['A', A], ['B', B]])) {
    const [cf, hf] = core.split(',');   // a side: <flight_core.js>[,<sim_host.js>]
    const out = cp.execFileSync(process.execPath, [__filename, ...rest, '--core', cf, ...(hf ? ['--host', hf] : []), '--json'], { encoding: 'utf8', maxBuffer: 1 << 26 });
    const j = JSON.parse(out.trim().split('\n').pop()); res[k].push(j); process.stderr.write(k + ' ' + JSON.stringify(j.groups) + '\n');
  }
  const med = x => { x = x.filter(v => v != null).sort((p, q) => p - q); return x.length ? x[x.length >> 1] : NaN; };
  const sum = {};
  for (const k of ['A', 'B']) { sum[k] = {}; for (const g of ['ground', 'air', 'all']) for (const f of ['step', 'meta', 'clone']) sum[k][g + '.' + f] = med(res[k].map(j => j.groups[g] && j.groups[g][f])); }
  console.log('A ' + A + '\nB ' + B);
  for (const key of Object.keys(sum.A)) console.log(key.padEnd(12), 'A ' + sum.A[key].toFixed(3), 'B ' + sum.B[key].toFixed(3), 'B vs A ' + (100 * (sum.B[key] / sum.A[key] - 1)).toFixed(1) + ' %');
  const ms = new Set(res.A.concat(res.B).map(j => j.metaHash).filter(Boolean));
  if (ms.size) console.log('meta hashes: ' + [...ms].join(' ') + (ms.size === 1 ? ' (the same snapshots)' : ' (DIFFERENT)'));
  const hs = new Set(res.A.concat(res.B).map(j => j.hash).filter(Boolean));
  if (hs.size) console.log('hashes: ' + [...hs].join(' ') + (hs.size === 1 ? ' (one flight)' : ' (DIFFERENT)'));
  process.exit(0);
}

const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] != null && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const has = k => argv.includes('--' + k);
if (arg('core', null)) process.env.FLYDIY_CORE = path.resolve(arg('core'));
const LIB = require(path.join(T, '_treecrash_lib.js'));
const C = LIB.core();
const LB = require(path.join(T, '_load_build.js'));
const SH = require(arg('host', null) ? path.resolve(arg('host')) : path.join(ROOT, 'src', 'viewer', 'sim_host.js'));   // --host: another sim_host.js (the A of an A/B)
const buildFile = arg('build', 'builds/cub_2026-09-20_corrected.json');
const spec = LB.loadBuild(path.isAbsolute(buildFile) ? buildFile : path.join(ROOT, buildFile)).spec;
const def = C.buildGen(C.genMigrateSpec(spec));
const worldId = arg('world', 'flat');
let W;
if (worldId === 'flat') W = C.makeWorld(0, { flat: true });
else if (worldId === 'none') W = C.makeWorld();
else {
  const IN = require(path.join(T, 'island_node.js')); const boot = IN.islandBoot(worldId);
  const fx = path.join(T, 'fixtures', 'island_' + worldId + '.json');
  W = C.makeWorld(0, { island: C.ISLAND_GEN.makeIsland(boot), premises: fs.existsSync(fx) ? fs.readFileSync(fx, 'utf8') : null });
}
const sim = C.makeSim(def, W);
const H = SH.makeSimHost(C, { keepSim: { def, sim }, world: {}, withV: true,   // (no `day`: the day ticks, nothing set)
  place: { from: 'HOME', stand: has('stand'), seat: true, lineup: has('lineup') } }, W);
H.queueCmd({ cmd: 'start' });
const secs = +arg('secs', 150), warm = +arg('warm', 5), META = !has('nometa');
const buf = new Float64Array(H.len);
const x = { seq: 0, wall: 0, due: 0, stepMs: 0, dil: 1, droppedS: 0, maxMs: 0, ran: 1, allocs: 0, rate: 1, running: true };
const nowMs = () => Number(process.hrtime.bigint()) / 1e6;
let h = 0x811c9dc5 >>> 0;
const eat = a => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619) >>> 0; };
const ro = new Float64Array(6);
const GROUND = ['DEPART', 'TAXI', 'LINEUP', 'HOLD', 'STOP', 'ROLL', 'LIFTOFF', 'ROLLOUT', 'STOPPED', 'ABORT', 'PUTDOWN'];
const rows = {}, order = [], grp = { ground: { step: [], meta: [], clone: [] }, air: { step: [], meta: [], clone: [] }, all: { step: [], meta: [], clone: [] } };
let prof = null, profSteps = 0, profMs = 0;
// --metahash: every snapshot's meta, as the structured clone writes it (v8.serialize), into one FNV line - what the page receives, to the byte
// --metasize: at each new phase, the biggest keys of the meta and of its pilot fields (serialized bytes)
const V8 = require('v8'), MHASH = has('metahash'), MSIZE = has('metasize');
let mh = 0x811c9dc5 >>> 0, mbytes = 0, lastPh = null;
function metaSizes(M) {
  const sz = o => { try { return V8.serialize(o).length; } catch (e) { return -1; } };
  const top = (o, k) => Object.keys(o).map(j => [j, sz(o[j])]).sort((a, b) => b[1] - a[1]).slice(0, k).map(([j, b]) => j + ' ' + b).join(', ');
  console.log('METASIZE ' + H.ap.phase + ' t ' + sim.t.toFixed(1) + ': all ' + sz(M) + ' B | ' + top(M, 8));
  if (M.ap) console.log('   ap: ' + top(M.ap, 12));
  if (M.out) console.log('   out: ' + top(M.out, 8) + ' (' + Object.keys(M.out).length + ' keys)');
}
const N = (warm + secs) * 60;
function run() {
  for (let s = 0; s < N; s++) {
    if (s === warm * 60 && prof) prof.start();
    const a = nowMs(); H.step();
    const b = nowMs();
    let c1 = b;
    let M = null;
    if (META) { x.seq++; H.write(buf, x); M = H.meta(); c1 = nowMs(); structuredClone({ kind: 'snap', meta: M }); }   // (the clone: what postMessage pays in the worker)
    const c = nowMs();
    if (M && MHASH) { const u = V8.serialize(M); for (let i = 0; i < u.length; i++) mh = Math.imul(mh ^ u[i], 16777619) >>> 0; mbytes += u.length; }
    if (M && MSIZE && H.ap.phase !== lastPh) { lastPh = H.ap.phase; metaSizes(M); }
    if (has('hash')) { eat(sim.p); eat(sim.v); const o = sim.out; ro[0] = o.V; ro[1] = o.alpha; ro[2] = o.alt; ro[3] = o.oatC; ro[4] = o.densityAlt; ro[5] = sim.ctl.thr; eat(ro); }
    if (s < warm * 60) continue;
    const ph = H.ap.phase || '?';
    let r = rows[ph]; if (!r) { r = rows[ph] = { step: [], meta: [], clone: [] }; order.push(ph); }
    r.step.push(b - a); r.meta.push(c1 - b); r.clone.push(c - c1); profSteps++; profMs += b - a;
    const g = GROUND.indexOf(ph) >= 0 ? grp.ground : grp.air;
    g.step.push(b - a); g.meta.push(c1 - b); g.clone.push(c - c1); grp.all.step.push(b - a); grp.all.meta.push(c1 - b); grp.all.clone.push(c - c1);
  }
}
const q = (a, f) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(f * s.length))]; };
function report(profile) {
  const out = { build: buildFile, world: worldId, n: def.nodes.length, beams: def.beams.length, substeps: def.params.substeps, aeroStep: def.params.aeroStep, phases: {}, groups: {} };
  console.log(`${buildFile} · world ${worldId} · ${def.nodes.length} nodes, ${def.beams.length} beams, substeps ${def.params.substeps} · ${secs} s timed after ${warm} s`);
  console.log('phase          frames | step med/p90 ms | meta (write+meta) med/p90 ms | clone med/p90 ms');
  for (const ph of order) { const r = rows[ph]; out.phases[ph] = { n: r.step.length, step: q(r.step, 0.5), meta: q(r.meta, 0.5), clone: q(r.clone, 0.5) };
    console.log(`${ph.padEnd(14)} ${String(r.step.length).padStart(6)} | ${q(r.step, .5).toFixed(3)} ${q(r.step, .9).toFixed(3)} | ${q(r.meta, .5).toFixed(3)} ${q(r.meta, .9).toFixed(3)} | ${q(r.clone, .5).toFixed(3)} ${q(r.clone, .9).toFixed(3)}`); }
  for (const g of Object.keys(grp)) { out.groups[g] = { n: grp[g].step.length, step: q(grp[g].step, 0.5), meta: q(grp[g].meta, 0.5), clone: q(grp[g].clone, 0.5) };
    if (grp[g].step.length) console.log(`GROUP ${g.padEnd(7)} ${String(grp[g].step.length).padStart(6)} frames | step med ${q(grp[g].step, .5).toFixed(3)} ms | meta med ${q(grp[g].meta, .5).toFixed(3)} ms | clone med ${q(grp[g].clone, .5).toFixed(3)} ms`); }
  if (MHASH) { out.metaHash = mh.toString(16).padStart(8, '0'); console.log('METAHASH ' + out.metaHash + ' bytes ' + mbytes); }
  if (has('hash')) { out.hash = h.toString(16).padStart(8, '0'); console.log('HASH ' + out.hash + ' phase ' + H.ap.phase + ' cg ' + sim.cgPos().map(v => v.toFixed(6)).join(',')); }
  if (profile) {
    const TOPN = +arg('prof', 45) || 45;
    const byId = new Map(); profile.nodes.forEach(n => byId.set(n.id, n));
    const parent = new Map(); profile.nodes.forEach(n => (n.children || []).forEach(c => parent.set(c, n.id)));
    const cnt = new Map(); for (const sid of profile.samples) cnt.set(sid, (cnt.get(sid) || 0) + 1);
    const key = n => { const cf = n.callFrame; return cf.functionName + ' ' + (cf.url || '').split(/[\\/]/).pop() + ':' + (cf.lineNumber + 1); };
    const self = new Map(), total = new Map(); let tot = 0;
    for (const [id, c] of cnt) {
      const n = byId.get(id); self.set(key(n), (self.get(key(n)) || 0) + c); tot += c;
      const seen = new Set(); let k = id;
      while (k != null) { const kk = key(byId.get(k)); if (!seen.has(kk)) { seen.add(kk); total.set(kk, (total.get(kk) || 0) + c); } k = parent.get(k); }
    }
    console.log(`PROFILE ${tot} samples (self %, top ${TOPN})`);
    for (const [k, c] of [...self].sort((a, b) => b[1] - a[1]).slice(0, TOPN)) console.log('  self ' + (100 * c / tot).toFixed(2).padStart(6) + ' % ' + k);
    // PARTS: the sample's part of the step - the child of the deepest substep / step / H.step frame on its stack
    {
      const MARK = new Set(['substep', 'step', 'H.step']), part = new Map(); let inStep = 0;
      for (const [id, c] of cnt) {
        const st = []; let k = id; while (k != null) { st.push(byId.get(k).callFrame.functionName || '(anon)'); k = parent.get(k); }
        st.reverse();   // root .. leaf
        let d = -1; for (let i = st.length - 1; i >= 0; i--) if (MARK.has(st[i])) { d = i; break; }
        let kk;
        if (d < 0) kk = '(outside a step: ' + st[st.length - 1] + ')';
        else { inStep += c; const ch = st[d + 1]; kk = st[d] + ' > ' + (ch == null ? '(self)' : /^wasm-function|^js-to-wasm|^\$/.test(ch) ? '(wasm beams)' : ch); }
        part.set(kk, (part.get(kk) || 0) + c);
      }
      const mean = profSteps ? profMs / profSteps : NaN;
      console.log(`PARTS (samples in a step ${(100 * inStep / tot).toFixed(1)} %; mean step ${mean.toFixed(3)} ms over ${profSteps} steps; ms = share of the in-step samples x mean step)`);
      for (const [kk, c] of [...part].sort((a, b) => b[1] - a[1]).slice(0, 40)) console.log('  ' + (100 * c / tot).toFixed(2).padStart(6) + ' %  ' + (kk.startsWith('(outside') ? '      -' : (mean * c / inStep).toFixed(3).padStart(7)) + ' ms  ' + kk);
    }
    console.log(`PROFILE total % (inclusive, top ${TOPN})`);
    for (const [k, c] of [...total].sort((a, b) => b[1] - a[1]).slice(0, TOPN)) console.log('  incl ' + (100 * c / tot).toFixed(2).padStart(6) + ' % ' + k);
    // the hottest LINES of the hottest functions (positionTicks), with the source line, so a site can be found in src/core
    const lines = new Map(), srcOf = new Map();
    for (const n of profile.nodes) if (n.positionTicks) { const k = key(n); let L = lines.get(k); if (!L) lines.set(k, L = new Map());
      for (const pt of n.positionTicks) L.set(pt.line, (L.get(pt.line) || 0) + pt.ticks); if (!srcOf.has(k)) srcOf.set(k, n.callFrame.url); }
    const text = url => { try { const f = url.startsWith('file://') ? require('url').fileURLToPath(url) : url; return fs.readFileSync(f, 'utf8').split('\n'); } catch (e) { return null; } };
    const TX = new Map();
    const LN = +arg('lines', 12) || 12, LF = +arg('linefns', 10) || 10;
    console.log(`PROFILE hot lines (top ${LN} lines of the top ${LF} functions by self; % of all samples)`);
    for (const [k] of [...self].sort((a, b) => b[1] - a[1]).slice(0, LF)) {
      const L = lines.get(k); if (!L) continue; const url = srcOf.get(k); if (!TX.has(url)) TX.set(url, text(url)); const src = TX.get(url);
      console.log('  ' + k);
      for (const [ln, t] of [...L].sort((a, b) => b[1] - a[1]).slice(0, LN)) console.log('    ' + (100 * t / tot).toFixed(2).padStart(6) + ' % L' + ln + '  ' + (src && src[ln - 1] ? src[ln - 1].trim().slice(0, 150) : ''));
    }
  }
  if (has('json')) console.log(JSON.stringify(out));
}
if (arg('prof', null) !== null || has('prof')) {
  const inspector = require('inspector'), S = new inspector.Session(); S.connect();
  const post = (m, p) => new Promise((res, rej) => S.post(m, p || {}, (e, r) => (e ? rej(e) : res(r))));
  (async () => {
    await post('Profiler.enable'); await post('Profiler.setSamplingInterval', { interval: 250 });
    let started = null; prof = { start() { started = post('Profiler.start'); } };
    run(); await started; const { profile } = await post('Profiler.stop');
    report(profile);
  })().catch(e => { console.error(e); process.exit(1); });
} else { run(); report(null); }
