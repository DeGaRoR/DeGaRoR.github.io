// prof_ad.js <FD> <aerodrome> <card> <OUTDIR> <label>   (env FLYDIY_GROUND_RASTER=1) - surfid-4c (* Engines · heat, 28 Dec): WHAT A
// DEPARTURE'S STEP IS MADE OF at any aerodrome (A0: the Plateau's 14.2 ms on the 1060 and the 3080's 0.95 low after lift-off).
// The bench's camp leg in node: islandWorld('jolene') + the premises fixture, the card at the aerodrome's stand, 900 frames
// standing, then the pilot's departure to the end of the crosswind; per frame ms, phase, the ground pass's counts; a CPU
// profile (inspector, 200 us) per 10 s of the taxi, per other phase: self time per function. Read only, INFO.
const path = require('path'), fs = require('fs'), { performance } = require('perf_hooks'), inspector = require('inspector');
const [FDa, AD, card, OUT, labelA] = process.argv.slice(2), FD = path.resolve(FDa), T = path.join(FD, 'tools');
const label = labelA || 'C172', PROF = true;
fs.mkdirSync(OUT, { recursive: true });
const C = require(path.join(T, '_treecrash_lib.js')).core();
const { loadBuild } = require(path.join(T, '_load_build.js')), IN = require(path.join(T, 'island_node.js'));
const tw = Date.now();
const WI = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const worldS = (Date.now() - tw) / 1000;
const a = WI.aerodromes.find(q => q.id === AD), site = C.siteOf(AD);
if (!a) throw new Error('no aerodrome ' + AD + ': ' + WI.aerodromes.map(q => q.id).join(','));
const def = C.buildGen(C.genMigrateSpec(loadBuild(path.resolve(FD, card)).spec));
const sim = C.makeSim(def, WI); sim.reset(0); if (sim.stance) sim.stance(); C.placeAtStand(sim, a, site.stand);
const OV = WI.premises && WI.premises.overlay;
const sess = PROF ? new inspector.Session() : null; if (sess) sess.connect();
const post = (m, p) => new Promise((res, rej) => sess.post(m, p || {}, (e, r) => e ? rej(e) : res(r)));
(async () => {
  if (sess) { await post('Profiler.enable'); await post('Profiler.setSamplingInterval', { interval: 200 }); }
  const frames = []; let ap = null, prevPh = null, airSeen = false, taxiK0 = -1, profOn = null; const profs = [];
  const t0all = Date.now();
  for (let k = 0; k < 900 + 60 * 600; k++) {
    if (k === 900) { ap = C.makePilot(sim, def, WI, { style: 'normal' }); ap.setRoute(a, a); ap.departFrom(a, a, site); }
    const ph = ap ? String(ap.phase) : 'STAND';
    if (ph === 'TAXI' && taxiK0 < 0) taxiK0 = k;
    // a profile per 10 s (600 frames) of the taxi, and one of the stand
    const win = ph === 'TAXI' ? 'taxi' + String(Math.floor((k - taxiK0) / 600) * 10).padStart(3, '0') : ph === 'STAND' ? (k >= 300 && k < 900 ? 'stand' : null) : ph;
    if (sess && win !== profOn) {
      if (profOn) { const r = await post('Profiler.stop'); profs.push({ win: profOn, profile: r.profile }); }
      if (win) await post('Profiler.start');
      profOn = win;
    }
    if (/^(CLIMB|CROSSWIND|DOWNWIND)/.test(ph)) airSeen = true;
    if (airSeen && /CROSSWIND/.test(prevPh || '') && !/CROSSWIND/.test(ph)) break;
    const t0 = performance.now(); if (ap) ap.update(1 / 60); sim.step(1 / 60); const ms = performance.now() - t0;
    const cg = sim.cgPos(), o = sim.out;
    const gs = frames.length ? Math.hypot(cg[0] - frames[frames.length - 1][3], cg[2] - frames[frames.length - 1][4]) * 60 : 0;
    frames.push([k, ph, +ms.toFixed(3), +cg[0].toFixed(2), +cg[2].toFixed(2), +gs.toFixed(2), o.gndSampled || 0, o.gndSkipped || 0]);
    prevPh = ph;
    if (k > 900 + 60 * 300) break;
  }
  if (sess && profOn) { const r = await post('Profiler.stop'); profs.push({ win: profOn, profile: r.profile }); }
  // self time per function per window
  const tab = {};
  for (const { win, profile } of profs) {
    const self = new Map(), byId = new Map(profile.nodes.map(n => [n.id, n]));
    const dts = profile.timeDeltas, smp = profile.samples; let tot = 0;
    for (let i = 0; i < smp.length; i++) { const n = byId.get(smp[i]), cf = n.callFrame, key = (cf.functionName || '(anon)') + ' ' + path.basename(cf.url || '') + ':' + (cf.lineNumber + 1);
      const d = dts[i] || 0; tot += d; self.set(key, (self.get(key) || 0) + d); }
    tab[win] = { totMs: +(tot / 1000).toFixed(1), frames: 0, top: [...self.entries()].sort((p, q) => q[1] - p[1]).slice(0, 40).map(([k2, v]) => [k2, +(v / 1000).toFixed(1)]) };
  }
  const out = { label, raster: process.env.FLYDIY_GROUND_RASTER === '1', rasterInfo: OV && OV.raster ? { on: OV.raster.on } : null, worldS,
    home: { x: a.x, z: a.z, elev: a.elev }, nodes: def.nodes.length, substeps: def.params.substeps, wallS: (Date.now() - t0all) / 1000,
    cols: ['k', 'ph', 'ms', 'x', 'z', 'gs', 'sampled', 'skipped'], frames, prof: tab };
  fs.writeFileSync(path.join(OUT, label + '_r' + (out.raster ? 1 : 0) + '.json'), JSON.stringify(out));
  // the summary: per 10 s of taxi, ms med / p95, where, the ground reads
  const med = v => { const s = v.slice().sort((p, q) => p - q); return s.length ? s[Math.floor(s.length / 2)] : 0; }, p95 = v => { const s = v.slice().sort((p, q) => p - q); return s.length ? s[Math.floor(s.length * 0.95)] : 0; };
  const groups = new Map(); for (const f of frames) { const g = f[1] === 'TAXI' ? 'taxi' + String(Math.floor((f[0] - taxiK0) / 600) * 10).padStart(3, '0') : f[1]; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(f); }
  console.log(label, 'raster', out.raster, 'world', worldS + ' s', 'HOME', JSON.stringify(out.home), 'nodes', out.nodes, 'substeps', out.substeps, 'frames', frames.length, 'wall', out.wallS + ' s');
  for (const [g, F] of groups) { const ms = F.map(f => f[2]); console.log('  ' + g.padEnd(10), String(F.length).padStart(5), 'ms med', med(ms).toFixed(2).padStart(6), 'p95', p95(ms).toFixed(2).padStart(6),
    ' at x', F[0][3], 'z', F[0][4], '->', F[F.length - 1][3], F[F.length - 1][4], ' sampled/f', med(F.map(f => f[6])), 'skipped/f', med(F.map(f => f[7]))); }
  for (const w of Object.keys(tab)) console.log('PROF', w, tab[w].totMs + ' ms', tab[w].top.slice(0, 12).map(([k2, v]) => k2 + '=' + v).join(' | '));
})().catch(e => { console.error('ERR', e.stack); process.exit(1); });
