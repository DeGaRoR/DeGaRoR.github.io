// sp5.js <FD> <card> <LABEL> <OUTDIR> <mode: prof|inst|noarm|frac=X> : the 172/Cub at the Plateau (w15, Jolene), STAND/TAXI/ROLL/AIR windows
const path = require('path'), fs = require('fs'), { performance } = require('perf_hooks'), inspector = require('inspector');
const [FDa, card, label, OUT, mode] = process.argv.slice(2), FD = path.resolve(FDa), T = path.join(FD, 'tools');
const doctored = mode !== 'prof'; process.env.FLYDIY_CORE = doctored ? path.join(T, 'flight_core_sp5.js') : path.join(T, 'flight_core.js');
const H = doctored ? (globalThis.__SP5 = { noArm: mode === 'noarm', armFrac: /^frac=/.test(mode) ? +mode.slice(5) : 0 }) : null;
let cur = null; // the frame's record
if (H) { H.flat = (bf, ar, pl, sh, oc, sub) => { if (cur) { cur.t = [bf, ar, pl, sh, oc]; cur.sub = sub; } };
  H.arm = (pk, pr, ob, sc, y, d, cl, wa, fy) => { if (cur) cur.why = pk ? 'peak' : pr ? 'prop strike' : ob ? 'obstacle' : sc ? 'scrape' : y ? 'yield' : d ? 'dent' : cl ? 'cut' : wa ? 'water' : null; if (cur && y) cur.fy = fy; };
  H.armBeam = (bi, Fs, fy, fc) => { if (cur) { cur.why = 'beam stress'; cur.bi = bi; cur.r = Math.max(Fs / fy, -Fs / fc); } };
  if (mode === 'inst') H.ratio = (r1, i1, r2, i2, r3, i3) => { if (cur) cur.top = [[r1, i1], [r2, i2], [r3, i3]]; }; }
const C = require(path.join(T, '_treecrash_lib.js')).core();
if (doctored) { const real = require.resolve(path.join(T, 'flight_core.js')), doc = require.resolve(process.env.FLYDIY_CORE); require.cache[real] = require.cache[doc]; }   // island_node.js requires ./flight_core.js itself: give it the same (doctored) instance
const { loadBuild } = require(path.join(T, '_load_build.js')), IN = require(path.join(T, 'island_node.js'));
const WI = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const a = WI.aerodromes.find(q => q.id === 'w15'), site = C.siteOf('w15');
const def = C.buildGen(C.genMigrateSpec(loadBuild(path.resolve(card)).spec)); const CERT = process.env.SP5_CERT === '1' ? C.genCertAttach(def) : null; if (process.env.SP5_CERT === '1' && !(CERT && CERT.Ft)) throw new Error('no certificate');;
const sim = C.makeSim(def, WI); sim.reset(0); if (sim.stance) sim.stance(); C.placeAtStand(sim, a, site.stand);
const S = new inspector.Session(); S.connect(); const post = (m, p) => new Promise((res, rej) => S.post(m, p || {}, (e, r) => e ? rej(e) : res(r)));
const winOf = p => p === 'STAND' ? 'STAND' : p === 'TAXI' ? 'TAXI' : p === 'ROLL' ? 'ROLL' : /^(CLIMB|CROSSWIND|DOWNWIND)/.test(p) ? 'AIR' : null;
const frames = []; let seg = null, segN = {}, airSeen = false; const PROF = mode === 'prof';
(async () => {
  if (PROF) { await post('Profiler.enable'); await post('Profiler.setSamplingInterval', { interval: 200 }); }
  const open = async w => { if (PROF) await post('Profiler.start'); seg = w; };
  const close = async () => { if (PROF) { const r = await post('Profiler.stop'); segN[seg] = (segN[seg] || 0) + 1; fs.writeFileSync(path.join(OUT, `${label}_${mode}_${seg}_${segN[seg]}.cpuprofile`), JSON.stringify(r.profile)); } seg = null; };
  let ap = null, taxiEndCg = null, prevPh = null;
  for (let k = 0; k < 900 + 60 * 900; k++) {
    if (k === 900) { ap = C.makePilot(sim, def, WI, { style: 'normal' }); ap.setRoute(a, a); ap.departFrom(a, a, site); }
    const ph = ap ? String(ap.phase) : 'STAND', w = winOf(ph);
    if (prevPh === 'TAXI' && ph !== 'TAXI' && !taxiEndCg) taxiEndCg = { cg: sim.cgPos().map(v => +v.toFixed(4)), axes: sim.axes().map(v => v.map(x => +x.toFixed(5))), atFrame: k };
    if (airSeen && w !== 'AIR' && ph !== 'LIFTOFF') { if (seg) await close(); break; }
    if (w === 'AIR') airSeen = true;
    if (seg && w !== seg) await close(); if (!seg && w) await open(w);
    cur = { k, ph, w }; const t0 = performance.now(); if (ap) ap.update(1 / 60); const t1 = performance.now(); sim.step(1 / 60); const t2 = performance.now(); cur.ms = t2 - t0; cur.apMs = t1 - t0; frames.push(cur); cur = null; prevPh = ph;
    if (ph === 'STOPPED') break;
  }
  if (seg) await close();
  const dmg = sim.damage ? sim.damage() : {};
  fs.writeFileSync(path.join(OUT, `${label}_${mode}_frames.json`), JSON.stringify({ label, mode, nodes: def.nodes.length, beams: def.beams.length, substeps: def.params.substeps, substepsTrue: def.params.substepsTrue,
    beamInfo: def.beams.map(b => [b.cls, b.grp, b.mat]), nodeTags: def.nodes.map(n => n.tag), taxiEndCg, endCg: sim.cgPos(), dmg: { yields: dmg.yields, dents: dmg.dents, breaks: dmg.breaks, armedN: dmg.armedN, firstYield: dmg.firstYield, crashed: dmg.crashed }, frames }));
  console.log(label, mode, 'frames', frames.length, 'taxiEnd', JSON.stringify(taxiEndCg && taxiEndCg.cg), 'armedN', dmg.armedN, 'yields', dmg.yields);
})();
