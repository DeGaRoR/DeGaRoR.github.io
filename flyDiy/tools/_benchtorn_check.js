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

const t0 = Date.now(), R = [];
for (const f of validatedFiles()) {
  try {
    const def = C.buildGen(LB.loadBuild(f).spec), S = def.spec || {};
    const cfg = { material: (S.fuselage && S.fuselage.material) || undefined, wingMaterial: C.genSurfKey(S, 'wing', 0) };
    const st = C.genLoadStatic(def, cfg), rig = rigOf(def);
    R.push({ k: f, st, rig });
    judge(f, st, rig, '');
  } catch (e) { ok(false, f + ': THROW ' + e.message); }
}
ok(R.length >= (quick ? 4 : 12), 'only ' + R.length + ' validated cards found in the tree');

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

for (const n of notes) console.log('  ' + n);
for (const f of fails) console.log('  FAIL ' + f);
console.log(`  ${checks} checks, ${R.length} cards, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
console.log('GATE BENCHTORN: ' + (fails.length ? 'FAIL (' + fails.length + ')' : 'PASS'));
process.exit(fails.length ? 1 : 0);
