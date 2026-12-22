#!/usr/bin/env node
// GATE BENCHTORN - WS-505 (A0 22 Dec): THE BENCH CHECK NEVER TEARS A MEMBER BELOW ITS OWN LIMIT. The garage's bench check
// (66_gen_cert genLoadStatic) re-solves the ultimate with every member capped at its own yield / crush force and calls a
// member torn once it runs past its travel. The capped Newton, started from nothing, could overshoot a cap, take the plastic
// tangent and wander off unconverged - the user's Baron read "BROKE UP at 2.2 g, the left engine mount" with that fitting at
// 1.7 kN of its 49.5 kN (38 members "at their caps" in the wander). The rule held here, on the user's validated set (the 13
// Nov rule: every REAL-FIGURES card, tools/real_refs.js PLANES, the Archaeopteryx and the PC-6s among them; and the gates' five,
// tools/_load_build.js VALIDATED), each through the game's load door:
//   TORN     a BROKE UP that names a member is at a load the ELASTIC frame cannot carry: the plain solve at that g has at
//            least one member past its own yield or crush force (else the capped problem's answer is the elastic one, and
//            nothing goes)
//   HELD     a plane whose plain solve at the ultimate keeps every member inside its limits is never BROKE UP by a member
//   COLLAPSE "the wing gives way" at g is a load with NO equilibrium: this gate's own continuation (the capped member law,
//            increments of 0.05 g down to 0.005 g, warm-started) cannot reach it either (the Baron past the false tear read
//            "gives way by 3.3 g" off an unconverged capped solve where the rig to destruction held 5.96 g)
//   THREAD   WS-513 (the bench check's wing line off the page): bench_worker.js's Blob source in a REAL thread (worker_threads,
//            the browser's structured clone; GATE SHEETWORKER's harness) answers the 'static' job with the main thread's
//            genLoadStatic TO THE BIT (verdict, breakAt, the first member, the ultimate's yield) on the gates' five and the
//            first BROKE UP card, and the 'fiche' job with pages (it answered null: the core list never carried them)
//   PAGE     app.js's api offers loadStaticAsync (the worker, the page's damage switch, the page as the fallback) and the
//            bench check's quick path waits for it; benchLines takes the line it is given
// --selftest: the rows proven able to go red (a planted tear and a planted collapse at 1 g on the first card that held)
// Run: node tools/_benchtorn_check.js [--selftest] [--quick]   (--quick: the gates' five only; one final `GATE BENCHTORN: PASS|FAIL`)
'use strict';
const path = require('path'), fs = require('fs');
const T = __dirname, FLY = path.join(T, '..');
process.chdir(FLY);
const C = require(path.join(T, 'flight_core.js'));
const LB = require(path.join(T, '_load_build.js'));
const argv = process.argv.slice(2), self = argv.includes('--selftest'), quick = argv.includes('--quick');

// the validated set's files (real_refs.js PLANES' file rows, read as text: requiring it would load its whole table of refs)
function validatedFiles() {
  const files = new Set(Object.values(LB.VALIDATED).map(v => v.build));
  if (!quick) {
    const src = fs.readFileSync(path.join(T, 'real_refs.js'), 'utf8'), at = src.indexOf('const PLANES = {');
    if (at >= 0) for (const m of src.slice(at).matchAll(/file: '([^']+)'/g)) files.add(m[1]);
  }
  return [...files].filter(f => fs.existsSync(path.join(FLY, f)));
}

const fails = [], notes = [];
let checks = 0;
const ok = (c, what) => { checks++; if (!c) fails.push(what); return !!c; };
const kN = x => (x / 1e3).toFixed(1);

// the bench's own inputs for one card: its system on the true box, the members' own caps (genLoadStatic's)
function rigOf(def) {
  const kT = b => (b.kTrue != null ? b.kTrue : b.k), b0 = C.genCertBench(def, 0);
  if (!b0) return null;
  const sub = (def.params && (def.params.substepsTrue || def.params.substeps)) || 24;
  let Sy = null;
  const sys = () => Sy || (Sy = C.genCertSystem(def, { kOf: kT, sub, pinned: b0.pinned, pos: b0.pos }));
  const DS = C.makeSim(Object.assign({}, def, { cert: null, params: Object.assign({}, def.params, { damage: true }) }), null);
  const cap = DS.beams.map(b => [b.fy0 > 0 && isFinite(b.fy0) ? b.fy0 : Infinity, b.fc0 > 0 && isFinite(b.fc0) ? b.fc0 : Infinity]);
  // the members past their own limits in the plain solve at nz (null: the plain solve did not converge)
  const over = nz => { const bc = C.genCertBench(def, nz), o = bc && C.genCertForces(sys, bc.F);
    if (!o || !(o.conv < 1e-3)) return null;
    const L = []; def.beams.forEach((bm, bi) => { if (o[bi] > cap[bi][0] || -o[bi] > cap[bi][1]) L.push(bi); }); return { list: L, F: o }; };
  // this gate's own continuation to nz on the capped law: true when an equilibrium is found there
  const capA = new Float64Array(cap.length * 2); cap.forEach((c, i) => { capA[i * 2] = c[0]; capA[i * 2 + 1] = c[1]; });
  const reaches = nz => {
    let g = 0, u = null, h = 0.05;
    while (g < nz - 1e-9) {
      const gn = Math.min(nz, g + h), bc = C.genCertBench(def, gn), o = bc && C.genCertForces(sys, bc.F, capA, u);
      if (o && o.conv < 1e-3) { g = gn; u = o.u ? o.u.slice() : null; h = Math.min(0.05, h * 2); if (!u) return null; }
      else { h *= 0.5; if (h < 0.005) return false; }
    }
    return true;
  };
  return { over, cap, reaches };
}
function judge(k, st, R, tag) {
  if (!st || !st.ok || !R) { notes.push(tag + k + ': no static answer (' + (st && st.why) + '), not judged'); return; }
  const f = st.breakFirst, ult = st.ult || C.GEN_LOAD_ULT || 5.7;
  if (st.verdict === 'BROKE UP' && f && f.bi >= 0) {
    const o = R.over(st.breakAt);
    // (an elastic solve that does not converge at that g is not judged here: a mechanism is the capped solve's to say)
    if (o) ok(o.list.length > 0, tag + k + ' TORN #' + f.bi + ' (' + f.cls + (f.seam ? ', ' + f.seam : '') + ') called torn at ' + st.breakAt + ' g where every member is inside its own limit (it carries '
      + kN(Math.abs(o.F[f.bi])) + ' kN of ' + kN(f.how === 'tension' ? R.cap[f.bi][0] : R.cap[f.bi][1]) + ' kN)');
  }
  if (st.verdict === 'BROKE UP' && f && f.bi < 0 && f.how === 'collapse') {
    const r = R.reaches(st.breakAt);
    // (null: this core's genCertForces gives no warm start - not judged)
    if (r !== null) ok(r === false, tag + k + ' COLLAPSE "the wing gives way by ' + st.breakAt + ' g", yet a finer continuation finds the wing in equilibrium there');
  }
  const oU = R.over(ult);
  if (oU && oU.list.length === 0) ok(!(st.verdict === 'BROKE UP' && f && f.bi >= 0), tag + k + ' HELD every member inside its limit at ' + ult + ' g, yet BROKE UP by #' + (f && f.bi));
  notes.push(`${tag}${k.padEnd(52)} ${st.verdict}${st.breakAt != null ? ' at ' + st.breakAt + ' g' : ''}${f && f.bi >= 0 ? ', #' + f.bi + ' ' + f.cls + (f.seam ? ' ' + f.seam : '') + ' ' + f.how : ''}; at ${ult} g ${oU ? oU.list.length + ' members past their limits (elastic)' : 'the elastic solve does not converge'}`);
}

// ---- THREAD: GATE SHEETWORKER's harness (the Blob's source in a real thread: self, importScripts, postMessage) ----------
const THREAD_BOOT = `
const { parentPort, workerData } = require('worker_threads');
const fs = require('fs'), path = require('path'), vm = require('vm');
globalThis.self = globalThis;
globalThis.importScripts = u => { const rel = u.replace(workerData.base, '').split('?')[0];
  vm.runInThisContext(fs.readFileSync(path.join(workerData.root, ...rel.split('/')), 'utf8'), { filename: rel }); };
globalThis.postMessage = (m, tr) => parentPort.postMessage(m, tr || []);
parentPort.on('message', d => { if (self.onmessage) self.onmessage({ data: d }); });
vm.runInThisContext(workerData.src, { filename: 'bench_worker_blob.js' });
`;
function startThread() {
  const { Worker } = require('worker_threads');
  const BW = require(path.join(FLY, 'src', 'viewer', 'bench_worker.js')), base = 'https://page/flyDiy/';
  const w = new Worker(THREAD_BOOT, { eval: true, workerData: { src: BW.benchWorkerSource(base), base, root: FLY } });
  const waits = [];
  w.on('message', m => { const f = waits.shift(); if (f) f(m); });
  w.on('error', e => { const f = waits.shift(); if (f) f({ error: 'thread: ' + (e && e.message) }); });
  return { ask: m => new Promise(r => { waits.push(r); w.postMessage(m); }), kill: () => w.terminate() };
}
const same = (a, b) => Object.is(a, b) || (a != null && b != null && typeof a === 'object' && JSON.stringify(a) === JSON.stringify(b));
function staticSame(A, B) {
  const ks = ['ok', 'verdict', 'breakAt', 'ultYield', 'limitYield', 'limitPct', 'ultPct', 'worstBeam'];
  const bad = ks.filter(k => !Object.is(A && A[k], B && B[k]));
  const fa = A && A.breakFirst, fb = B && B.breakFirst;
  if (!same(fa && { bi: fa.bi, how: fa.how, at: fa.at }, fb && { bi: fb.bi, how: fb.how, at: fb.at })) bad.push('breakFirst');
  return bad;
}

const t0 = Date.now(), R = [];
for (const f of validatedFiles()) {
  try {
    const spec = LB.loadBuild(f).spec, def = C.buildGen(JSON.parse(JSON.stringify(spec))), S = def.spec || {};
    const cfg = { material: (S.fuselage && S.fuselage.material) || undefined, wingMaterial: C.genSurfKey(S, 'wing', 0) };
    const st = C.genLoadStatic(def, cfg), rig = rigOf(def);
    R.push({ k: f, st, rig, spec, cfg });
    judge(f, st, rig, '');
  } catch (e) { ok(false, f + ': THROW ' + e.message); }
}
ok(R.length >= (quick ? 4 : 12), 'only ' + R.length + ' validated cards found in the tree');

// ---- THREAD and PAGE (WS-513) ----------------------------------------------------------------------------------------
const threadRows = async () => {
  const five = new Set(Object.values(LB.VALIDATED).map(v => v.build));
  const pick = R.filter(r => five.has(r.k)).concat(R.filter(r => r.st && r.st.verdict === 'BROKE UP').slice(0, 1));
  const th = startThread();
  try {
    let n = 0;
    for (const r of pick) {
      const m = await th.ask({ kind: 'static', seq: ++n, spec: JSON.parse(JSON.stringify(r.spec)), cfg: r.cfg, damage: true });
      const bad = m && m.L ? staticSame(m.L, r.st) : ['no answer' + (m && m.error ? ': ' + String(m.error).slice(0, 200) : '')];
      ok(bad.length === 0, 'THREAD ' + r.k + ': the worker\'s static answer differs from the main thread\'s in ' + bad.join(', '));
      notes.push('THREAD ' + r.k.padEnd(48) + ' ' + (m && m.L ? m.L.verdict + (m.L.breakAt != null ? ' at ' + m.L.breakAt + ' g' : '') : 'no answer'));
    }
    const r0 = pick[0];
    if (r0) { const m = await th.ask({ kind: 'fiche', seq: ++n, spec: JSON.parse(JSON.stringify(r0.spec)) });
      ok(!!(m && m.data && m.data.load && m.data.load.verdict), 'THREAD the fiche job answers no pages (' + (m && m.error ? String(m.error).slice(0, 200) : 'data ' + (m && m.data)) + ')'); }
  } finally { th.kill(); }
  if (self && pick[0]) {   // (the THREAD row's comparison must see a last-bit difference and a moved first member)
    const st = pick[0].st, f2 = Object.assign({}, st, { ultYield: st.ultYield == null ? 1 : st.ultYield * (1 + 1e-15) || 1e-300 });
    ok(staticSame(f2, st).length > 0 && staticSame(Object.assign({}, st, { breakFirst: { bi: 7, how: 'tension', at: 1 } }), st).length > 0,
       'SELFTEST the THREAD comparison does not see a last-bit or first-member difference');
  }
  const app = fs.readFileSync(path.join(FLY, 'src', 'viewer', 'app.js'), 'utf8'), bench = fs.readFileSync(path.join(FLY, 'src', 'viewer', 'bench.js'), 'utf8');
  ok(/loadStaticAsync: cb => loadStaticOff\(cb\)/.test(app) && /kind: 'static', seq: \+\+loadStaticSeq, spec, cfg, damage/.test(app) && /onPage\(\)/.test(app),
     'PAGE app.js\'s api does not ask the bench worker for the wing line (with the page as the fallback)');
  ok(/typeof api\.loadStaticAsync === 'function'/.test(bench) && /benchLines\(api, r, L\)/.test(bench) && /if \(Lin !== undefined\) L = Lin;/.test(bench),
     'PAGE the bench check\'s quick path does not wait for the line off the page');
};

if (self) {
  const r = R.find(x => x.st && x.st.ok && x.st.verdict !== 'BROKE UP' && x.rig);
  if (!r) ok(false, 'SELFTEST no card held');
  else {
    const n0 = fails.length, c0 = checks;
    judge(r.k, Object.assign({}, r.st, { verdict: 'BROKE UP', breakAt: 1, breakFirst: { at: 1, bi: 0, cls: 'planted', how: 'tension', seam: 'fitting' } }), r.rig, 'SELFTEST ');
    const caught = fails.length > n0;
    fails.length = n0; checks = c0;
    judge(r.k, Object.assign({}, r.st, { verdict: 'BROKE UP', breakAt: 1, breakFirst: { at: 1, bi: -1, cls: 'wing', how: 'collapse', seam: null } }), r.rig, 'SELFTEST ');
    const caught2 = fails.length > n0;
    fails.length = n0; checks = c0;
    ok(caught, 'SELFTEST the TORN row did not catch a member torn at 1 g on ' + r.k);
    ok(caught2, 'SELFTEST the COLLAPSE row did not catch a planted "gives way at 1 g" on ' + r.k);
    notes.push('selftest: ' + (caught && caught2 ? 'the planted tear and collapse at 1 g caught' : 'a planted fault went unseen'));
  }
}

(async () => {
try { await threadRows(); } catch (e) { ok(false, 'THREAD threw: ' + (e && e.stack || e)); }
for (const n of notes) console.log('  ' + n);
for (const f of fails) console.log('  FAIL ' + f);
console.log(`  ${checks} checks, ${R.length} cards, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
console.log('GATE BENCHTORN: ' + (fails.length ? 'FAIL (' + fails.length + ')' : 'PASS'));
process.exit(fails.length ? 1 : 0);
})();
