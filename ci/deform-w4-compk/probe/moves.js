// deform-w4-compk (2) THE MOVES, probe only. For each build file (args after the shard spec "i/N"):
//  DESIGNCHECK: C.genShakedown(def, { corners: false }).design (as tools/_designcheck_check.js's check()): each row id=value(level);
//  the certificate: C.genCertify(def, { world: a sea world for a floatplane }) - limit, ult, flownNz, flownReached, dropNz
//    (genCertify returns no verdict field of its own);
//  the load test: the garage's rig (C.makeLoadTest with src/viewer/bench_worker.js benchLoadCfg, surface 'wing'), on the
//    certified airframe (def.cert = the certificate, params.damage = true), as tools/_dmg_composite_lib.js bench() runs it
//    (GATE DMGCERT's bench): to 3.8 g (limit 3.8 / ult 3.8) and to 5.7 g (limit 3.8 / ult 5.7), up to 120 s of rig time:
//    its verdict, breaks, members set, the first break (class, material, nodes, how), the rig's worst member if it says one.
// Usage (from a built flyDiy/): node moves.js <i>/<N> file1 file2 ...   (one MOVES JSON line per file of shard i)
const path = require('path');
const L = require(path.resolve('tools/_treecrash_lib.js')), C = L.core(), LB = require(path.resolve('tools/_load_build.js'));
const BW = require(path.resolve('src/viewer/bench_worker.js'));
const [sh, ...files] = process.argv.slice(2), [si, sn] = sh.split('/').map(Number);
let sea = null;
const bench = (def, ult) => { const sim = C.makeSim(def, null); sim.reset(0);
  const cfg = BW.benchLoadCfg({ genSurfKey: C.genSurfKey }, def.spec, { limit: Math.min(C.GEN_LOAD_LIMIT, ult), ult, holdS: 1.5 }); cfg.surface = 'wing';
  const rig = C.makeLoadTest(sim, def, cfg); let f = 0; for (; f < 60 * 120 && !rig.state.done; f++) rig.step(1 / 60);
  const D = sim.damage(), st = rig.state, fb = D.firstBreak, b = fb ? sim.beams[fb.beam] : null, wb = st.worstBeam >= 0 ? def.beams[st.worstBeam] : null;
  return { verdict: st.verdict, done: !!st.done, frames: f, breaks: D.breaks, set: D.members, breakAt: st.breakAt, yieldAt: st.yieldAt,
    fb: fb ? { cls: fb.cls, how: fb.how, mat: b.mat, tags: def.nodes[b.a].tag + '#' + b.a + '-' + def.nodes[b.b].tag + '#' + b.b } : null,
    worst: wb ? { cls: st.worstCls, mat: wb.mat, tags: def.nodes[wb.a].tag + '#' + wb.a + '-' + def.nodes[wb.b].tag + '#' + wb.b, limitYield: st.limitYield, ultYield: st.ultYield, limitPct: st.limitPct, ultPct: st.ultPct } : null,
    finite: L.finite ? L.finite(sim) : null }; };
files.forEach((file, j) => { if (j % sn !== si) return; const o = { file }, t0 = Date.now();
  try { const r = LB.loadBuild(file), def = C.buildGen(r.spec); o.name = r.name;
    try { const shk = C.genShakedown(def, { corners: false }), dc = shk.design; o.dc = dc ? dc.rows.map(x => x.id + '=' + (x.value == null ? '-' : x.value) + (x.level === 'pass' ? '' : '(' + x.level + ')')).join(' ') : null;
      o.dcLevels = dc ? dc.rows.reduce((a, x) => (a[x.level] = (a[x.level] || 0) + 1, a), {}) : null; } catch (e) { o.dcErr = String(e && e.message || e).slice(0, 200); }
    const hydro = !!(def.parts && def.parts.floats); if (hydro && !sea) sea = C.makeWorld();
    const cert = C.genCertify(def, { world: hydro ? sea : null });
    o.cert = { limit: cert.limit, ult: cert.ult, flownNz: cert.flownNz, flownReached: cert.flownReached, dropNz: cert.dropNz, ms: cert.ms && Math.round(cert.ms.total) };
    const cd = Object.assign({}, def, { params: Object.assign({}, def.params, { damage: true }), cert });
    o.g38 = bench(cd, C.GEN_LOAD_LIMIT); o.g57 = bench(cd, C.GEN_LOAD_ULT);
  } catch (e) { o.err = String(e && e.stack || e).slice(0, 400); }
  o.ms = Date.now() - t0; console.log('MOVES ' + JSON.stringify(o)); });
