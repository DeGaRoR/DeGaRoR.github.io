#!/usr/bin/env node
// probe only - planes-dc3fl-1 (helper 8). Never committed to a game branch.
//   node probe_dc3fl.js side <flyDiy/tools dir> <out.json> <trace.tsv>   -> the DC-3 on EDO 78-28000 as GATE
//        FLOATSCLASSIC-WATER builds it (tools/_floatsclassic_check.js WATER block, copied), its numbers, and the gate's
//        hydroplane run (waterRun, the pilot on the sea lane, 1/60 s steps, to 75 s) traced every 1 s
//   node probe_dc3fl.js cmp <A.json> <B.json>                            -> the side-by-side table and the differing leaves
'use strict';
const fs = require('fs'), path = require('path');
const [MODE, ARG1, ARG2, ARG3] = process.argv.slice(2);
const f = (v, d = 3) => (typeof v === 'number' && isFinite(v)) ? +v.toFixed(d) : (v === undefined ? null : v);

if (MODE === 'side') {
  const T = path.resolve(ARG1); process.chdir(T);
  const C = require(path.join(T, 'flight_core.js')), H = C.HYDRO, LB = require(path.join(T, '_load_build.js'));
  // ---- copied from the check's top (rowsOfPreset) ----
  function rowsOfPreset(nm) {
    const Q = H.presetParams(nm);
    return { fltL: Q.L, fltStep: Q.xs / Q.L, fltB: Q.B, fltH: Q.H, fltBeta: Q.beta, fltBetaBow: Q.betaBow, fltBetaA: Q.betaA, fltHs: Q.hs,
             fltAft: Q.aftAngle, fltAftCurve: Q.aftCurve, fltFlat: Q.flatK, fltStem: Q.stemK, fltRake: Q.rake, fltNoseR: Q.noseR,
             fltPlan: Q.planK, fltStern: Q.bStern, fltFlare: Q.flare, fltMass: Q.mFloat, fltSpreadAft: +(0.28 * Q.scale).toFixed(2),
             fltStyle: Q.style === 'edo' ? 1 : 0 };
  }
  // ---- the WATER block's DC-3, as the check builds it ----
  const raw = JSON.parse(fs.readFileSync(path.join(T, '..', 'builds', 'candidates', 'dc3_2026-10.json'), 'utf8'));
  delete raw.spec.gear.floats; raw.spec.gear.type = 'floats';
  Object.assign(raw.spec.cage, { gearFloats: 1, fltPreset: 16 + H.EDO_PRESET_NAMES.indexOf('EDO 78-28000') }, rowsOfPreset('EDO 78-28000'),
                { fltTrack: 2.6, fltDrop: 2.9, fltStrutR: 0.06, fltZ: 0, fltInc: 0, fltBoard: 1 });
  const spec = LB.gameSpec(raw);
  const def = C.buildGen(C.genMigrateSpec(spec));
  const out = { tools: T, numbers: {}, src: {} };
  const put = (k, v, src) => { out.numbers[k] = v; out.src[k] = src; };
  let M = 0; for (const q of def.nodes) M += q.m;
  const cgN = C.defCG(def);
  put('cabin', spec.cabin ? Object.fromEntries(Object.entries(spec.cabin).map(([k, v]) => [k, (Array.isArray(v) || (v && typeof v === 'object')) ? JSON.stringify(v) : v])) : null, 'spec.cabin (gameSpec)');
  put('tail.hX', f(spec.tail && spec.tail.hX), 'spec.tail.hX (stab station)');
  put('tail.vX', f(spec.tail && spec.tail.vX), 'spec.tail.vX (fin station)');
  put('tail.Sh', f(spec.tail && spec.tail.Sh), 'spec.tail.Sh');
  put('gen.plant.lh', f(def.params.gen && def.params.gen.plant && def.params.gen.plant.lh), 'def.params.gen.plant.lh (tail arm)');
  put('fuselage.len', f(spec.fuselage && spec.fuselage.len), 'spec.fuselage.len');
  put('gen.drag.L', f(def.params.gen && def.params.gen.drag && def.params.gen.drag.L), 'def.params.gen.drag.L (body length)');
  put('mass.nodes', f(M, 1), 'sum def.nodes[].m (what waterRun prints)');
  put('gen.mass', f(def.params.gen && def.params.gen.mass, 1), 'def.params.gen.mass');
  put('designGross', f(def.parts.designGross, 1), 'def.parts.designGross');
  put('cg.nodes.x', f(cgN[0]), 'C.defCG(def)[0]'); put('cg.nodes.y', f(cgN[1]), 'C.defCG(def)[1] (height)');
  put('stabTrim', f(def.params.stabTrim, 5), 'def.params.stabTrim');
  const FP = def.parts.floats[0].P;
  put('float.P.x', f(FP.x), 'def.parts.floats[0].P.x'); put('float.P.xs', f(FP.xs), 'def.parts.floats[0].P.xs (step from bow)');
  put('float.P.L', f(FP.L), 'def.parts.floats[0].P.L'); put('float.P.y', f(FP.y), 'def.parts.floats[0].P.y'); put('float.P.track', f(FP.track), 'def.parts.floats[0].P.track');
  let sh = null, t0 = Date.now();
  try { sh = C.genShakedown(def); } catch (e) { out.shErr = String(e && e.message || e); }
  out.shSec = (Date.now() - t0) / 1000;
  if (sh) {
    put('sh.mass', f(sh.mass, 1), 'C.genShakedown(def).mass'); put('sh.cgX', f(sh.cgX), 'genShakedown.cgX'); put('sh.npX', f(sh.npX), 'genShakedown.npX');
    put('sh.staticMargin', f(sh.staticMargin, 4), 'genShakedown.staticMargin'); put('sh.cBar', f(sh.cBar), 'genShakedown.cBar');
    for (const k of Object.keys(sh)) if (/empty/i.test(k)) put('sh.' + k, typeof sh[k] === 'object' ? JSON.stringify(sh[k]).slice(0, 200) : f(sh[k], 3), 'genShakedown.' + k);
  }
  try {
    const A = C.genDesignAids(def, sh ? { cgX: sh.cgX, npX: sh.npX, cBar: sh.cBar } : null, {});
    put('aids.cg.x', f(A.cg[0]), 'genDesignAids.cg[0] (design frame)'); put('aids.cg.y', f(A.cg[1]), 'genDesignAids.cg[1]');
    put('aids.npX', f(A.npX), 'genDesignAids.npX');
    if (A.floats) { const F = A.floats;
      put('aids.floats.stepX', f(F.stepX), 'genDesignAids.floats.stepX (step keel node)'); put('aids.floats.keelY', f(F.keelY), 'genDesignAids.floats.keelY');
      put('aids.floats.stepX-cgX', f(F.stepX - A.cg[0]), 'stepX - aids.cg.x'); put('aids.floats.ang', f(F.ang, 2), 'genDesignAids.floats.ang (deg, + = step aft of CG)');
      put('aids.floats.want', JSON.stringify(F.want), 'genDesignAids.floats.want (GEN_AIDS.stepDeg)'); put('aids.floats.moveX', f(F.moveX), 'genDesignAids.floats.moveX');
      put('aids.floats.bowX', f(F.bowX), 'genDesignAids.floats.bowX'); put('aids.floats.reserve', f(F.reserve), 'genDesignAids.floats.reserve'); }
    if (A.tails) put('aids.tails.Vh', f(A.tails.Vh), 'genDesignAids.tails.Vh');
    const st = (A.lift || []).find(l => l.kind === 'stab'); if (st) put('aids.stab.x', f(st.x), 'genDesignAids.lift[stab].x');
    const rs = (A.rows || []).find(r => r.id === 'aid.step'); if (rs) put('aids.row.step', `${rs.level}: ${rs.value != null ? rs.value : ''} ${rs.why || rs.text || ''}`.slice(0, 200), 'genDesignAids rows aid.step');
  } catch (e) { out.aidsErr = String(e && e.message || e); }
  // ---- leaves for the diff ----
  const leaves = {}, counts = {};
  const walk = (o, p, depth) => {
    if (o === null || typeof o !== 'object') { leaves[p] = o; return; }
    if (Array.isArray(o) && o.length > 24) { counts[p] = o.length; leaves[p + '#len'] = o.length; leaves[p + '#hash'] = require('crypto').createHash('sha1').update(JSON.stringify(o)).digest('hex').slice(0, 10); return; }
    if (depth > 8) { leaves[p] = JSON.stringify(o).slice(0, 80); return; }
    for (const k of Object.keys(o)) walk(o[k], p ? p + '.' + k : k, depth + 1);
  };
  walk(spec, 'spec', 0); walk(def.params, 'params', 0);
  out.leaves = leaves; out.counts = { nodes: def.nodes.length, beams: def.beams.length, strips: def.strips.length, arraysHashed: counts };
  // ---- the hydroplane run, as waterRun does it, traced ----
  const world = C.makeWorld(), sea = world.aerodromes.find(a => a.kind === 'water');
  const s = C.makeSim(def, world); s.reset(0); C.placeAtAerodrome(s, sea);
  const ap = C.makePilot(s, def, world); ap.setRoute(sea, sea);
  let t = 0, lift = null, wetLast = 1, x0 = null, bad = false, step = 0, Vmax = 0, Vmax_t = 0, Vmax_pitch = null;
  const rows = [['t', 'V_kt', 'pitch_deg', 'wet_L', 'wet_R', 'lam_L', 'lam_R', 'h_L', 'h_R', 'thrust_N', 'thr', 'de', 'alpha_deg', 'phase'].join('\t')];
  const pitchOf = () => { const [xA] = s.axes(); return Math.asin(Math.max(-1, Math.min(1, -xA[1]))) * 180 / Math.PI; };
  while (t < 75) {
    ap.update(1 / 60); s.step(1 / 60); t += 1 / 60; step++;
    if (s.stats().bad) { bad = true; break; }
    const cg = s.cgPos(), v = s.cgVel(), V = Math.hypot(v[0], v[2]); if (!x0) x0 = [cg[0], cg[2]];
    let wet = 0; for (const x of s.hydro.floats) wet += x.wet;
    if (wet === 0 && wetLast > 0 && V > 12 && !lift) lift = { t, V, dist: Math.hypot(cg[0] - x0[0], cg[2] - x0[1]) };
    wetLast = wet;
    if (V > Vmax) { Vmax = V; Vmax_t = t; Vmax_pitch = pitchOf(); }
    if (step % 60 === 0) {
      const hf = s.hydro.floats, g = (i, k) => hf[i] ? f(hf[i][k], 4) : '';
      rows.push([f(t, 2), f(V * 1.943844, 2), f(pitchOf(), 2), g(0, 'wet'), g(1, 'wet'), g(0, 'lam'), g(1, 'lam'), g(0, 'h'), g(1, 'h'),
                 f(s.out.thrust, 0), f(s.ctl.thr, 3), f(s.ctl.de, 3), f(s.out.alpha * 180 / Math.PI, 2), ap.phase].join('\t'));
    }
    if (lift && t > lift.t + 3) break;
    if (ap.phase === 'ABORT' || ap.phase === 'STOPPED') break;
  }
  out.run = { bad, endT: f(t, 2), endPhase: ap.phase, lift: lift ? { t: f(lift.t, 2), V_ms: f(lift.V, 2), V_kt: f(lift.V * 1.943844, 1), dist: f(lift.dist, 0) } : null,
              Vmax_ms: f(Vmax, 2), Vmax_kt: f(Vmax * 1.943844, 1), Vmax_t: f(Vmax_t, 2), Vmax_pitch: f(Vmax_pitch, 2), propWet: s.out.propWet || 0,
              hydroWetKeys: Object.keys(s.hydro.floats[0] || {}),
              apReport: JSON.stringify(ap.report || null).slice(0, 1500), apStatus: JSON.stringify(ap.status || null).slice(0, 1500),
              apVRot: f(def.params.ap && def.params.ap.VRot, 2), apTORun: def.params.ap && def.params.ap.TORun };
  fs.writeFileSync(ARG3, rows.join('\n') + '\n');
  fs.writeFileSync(ARG2, JSON.stringify(out, null, 1));
  console.log('side done', T, 'shakedown s', out.shSec, 'lift', JSON.stringify(out.run.lift), 'Vmax kt', out.run.Vmax_kt);
} else if (MODE === 'cmp') {
  const A = JSON.parse(fs.readFileSync(ARG1, 'utf8')), B = JSON.parse(fs.readFileSync(ARG2, 'utf8'));
  console.log('number | A | B | source');
  for (const k of Object.keys(Object.assign({}, A.numbers, B.numbers))) {
    const a = A.numbers[k], b = B.numbers[k];
    if (k === 'cabin') {
      for (const ck of Object.keys(Object.assign({}, a || {}, b || {}))) {
        const x = (a || {})[ck], y = (b || {})[ck];
        console.log(`cabin.${ck} | ${x === undefined ? '(absent)' : x} | ${y === undefined ? '(absent)' : y} | spec.cabin${JSON.stringify(x) === JSON.stringify(y) ? '' : '   <- differs'}`);
      }
      continue;
    }
    console.log(`${k} | ${a === undefined ? '(absent)' : a} | ${b === undefined ? '(absent)' : b} | ${A.src[k] || B.src[k]}${JSON.stringify(a) === JSON.stringify(b) ? '' : '   <- differs'}`);
  }
  console.log(`counts | nodes ${A.counts.nodes} beams ${A.counts.beams} strips ${A.counts.strips} | nodes ${B.counts.nodes} beams ${B.counts.beams} strips ${B.counts.strips} | def`);
  console.log('run A', JSON.stringify(A.run)); console.log('run B', JSON.stringify(B.run));
  const keys = new Set([...Object.keys(A.leaves), ...Object.keys(B.leaves)]), diff = [];
  for (const k of keys) { const a = A.leaves[k], b = B.leaves[k];
    if (JSON.stringify(a) === JSON.stringify(b)) continue;
    if (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a))) continue;
    diff.push([k, a, b]); }
  const fmt = v => v === undefined ? '(absent)' : (typeof v === 'number' ? +v.toPrecision(6) : JSON.stringify(v));
  console.log(`DIFFERING LEAVES (spec.* and def.params.*): ${diff.length} in all; arrays over 24 items are compared by length + hash`);
  for (const [k, a, b] of diff.slice(0, 40)) console.log(`  ${k}: ${fmt(a)} -> ${fmt(b)}`);
  if (diff.length > 40) console.log(`  ... and ${diff.length - 40} more (all in leaves_all.txt)`);
  fs.writeFileSync(path.join(path.dirname(ARG2), 'leaves_all.txt'), diff.map(([k, a, b]) => `${k}: ${fmt(a)} -> ${fmt(b)}`).join('\n') + '\n');
}
