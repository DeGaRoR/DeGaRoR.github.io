// ana5.js <outdir> <LABEL> : per-window tables for one plane from its prof / inst / noarm runs
const fs = require('fs'), path = require('path'), [OUT, L] = process.argv.slice(2);
const rd = m => JSON.parse(fs.readFileSync(path.join(OUT, `${L}_${m}_frames.json`), 'utf8'));
const WINS = ['STAND', 'TAXI', 'ROLL', 'AIR'];
const q = (a, f) => { a = a.slice().sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(f * a.length))] : NaN; };
const PARTS = [
  ['SIMD beam (wasm pass)', 'wasm-function[0] js-to-wasm:i:i beamPassFlat beamFlatten'],
  ['torsion + shape', 'twistHold twistGeom rotateRing cen shapeMatch extractRotation shapeGoalReport'],
  ['solver rest (substep / integrate / step; the JS beam loop of an armed frame is inside substep)', 'substep integrate step beamStrains'],
  ['aero (strip / polar / prop / wing)', 'aeroPass applyInduction polar swirlAt weighSources buildAIC vkSegment vkHorseshoe blob bodyRate applyCouple propMoments cpOf bodyAxes measureTailEps wind airNow airOf rho sigma atmosPropScale csThrust burn genShaftRpm driveRpm'],
  ['contact (gear / tyre / terrain)', 'terrainH tV2 baseH treesNear padRamp regSurf h0a groundAt surfAt tyreForce gearPass wheelPass contactPass'],
  ['damage', 'armFrame wetArmFrame cutX clCuts'],
  ['other: harness / GC / program', '(anonymous)@sp5.js (garbage collector) (program) (idle) (root)']];
const HELP = new Set('hyp3 norm3 fpow fsin fcos _fdKCos _fdRem avgP p'.split(' ')), part = {}; for (const [k, v] of PARTS) for (const f of v.split(' ')) part[f] = k;
function parts(files) { const P = {}, M = {}; let tot = 0;
  for (const f of files) { const p = JSON.parse(fs.readFileSync(f, 'utf8')), byId = new Map(p.nodes.map(n => [n.id, n])), par = new Map(); for (const n of p.nodes) for (const c of n.children || []) par.set(c, n.id); const cache = new Map();
    const nm = n => { const cf = n.callFrame, x = cf.functionName || '(anonymous)'; return x === '(anonymous)' && /sp5\.js$/.test(cf.url) ? '(anonymous)@sp5.js' : x; };
    const cls = id => { if (cache.has(id)) return cache.get(id); let qq = id, own = null; while (qq != null) { if (nm(byId.get(qq)) === 'ap.update') { own = 'autopilot'; break; } qq = par.get(qq); }
      if (!own) { qq = id; while (qq != null) { const x = nm(byId.get(qq)); if (!HELP.has(x) && part[x]) { own = part[x]; break; } qq = par.get(qq); } } own = own || 'other: unplaced'; cache.set(id, own); return own; };
    for (let i = 0; i < p.samples.length; i++) { const d = (p.timeDeltas[i] || 0) / 1000; tot += d; const id = p.samples[i], k = cls(id), n = byId.get(id); P[k] = (P[k] || 0) + d; (M[k] = M[k] || {}); const fn = nm(n) + (n.callFrame.url ? ' ' + path.basename(n.callFrame.url) + ':' + (n.callFrame.lineNumber + 1) : ''); M[k][fn] = (M[k][fn] || 0) + d; } }
  return { tot, P, M }; }
const pr = rd('prof'), ins = rd('inst'), na = rd('noarm'), res = { label: L, nodes: pr.nodes, beams: pr.beams, substeps: pr.substeps, substepsTrue: pr.substepsTrue, windows: {} };
const bname = bi => bi < 0 ? '-' : `#${bi} ${ins.beamInfo[bi][0] || '?'}${ins.beamInfo[bi][1] != null ? '/grp ' + ins.beamInfo[bi][1] : ''}${ins.beamInfo[bi][2] ? '/' + (typeof ins.beamInfo[bi][2] === 'object' ? JSON.stringify(ins.beamInfo[bi][2]).slice(0, 30) : ins.beamInfo[bi][2]) : ''}`;
for (const w of WINS) {
  const fp = pr.frames.filter(f => f.w === w), fi = ins.frames.filter(f => f.w === w), fn = na.frames.filter(f => f.w === w); if (!fp.length) { res.windows[w] = null; continue; }
  const files = fs.readdirSync(OUT).filter(f => f.startsWith(`${L}_prof_${w}_`) && f.endsWith('.cpuprofile')).map(f => path.join(OUT, f)); const pa = parts(files);
  const armed = fi.filter(f => f.t && f.t[1]); const block = { BEAM_FLAT_off: 0, armed: 0, postLive: 0, subHook: 0, occRec: 0, flat: 0 };
  for (const f of fi) { if (!f.t) continue; const [bf, ar, pl, sh, oc] = f.t; if (!bf) block.BEAM_FLAT_off++; if (ar) block.armed++; if (pl) block.postLive++; if (!sh) block.subHook++; if (oc) block.occRec++; if (bf && !ar && !pl && sh && !oc) block.flat++; }
  const runs = []; let run = null; for (const f of fi) { const a = f.t && f.t[1]; if (a) { if (!run) { run = { start: f.k, n: 0, why: f.why, bi: f.bi, r: f.r, fy: f.fy }; runs.push(run); } run.n++; } else run = null; }
  const why = {}, beamsHit = {}; for (const r of runs) { why[r.why || '?'] = (why[r.why || '?'] || 0) + 1; if (r.why === 'beam stress') beamsHit[r.bi] = (beamsHit[r.bi] || 0) + 1; }
  const hist = { '1': 0, '2-5': 0, '6-20': 0, '21-100': 0, '>100': 0 }; for (const r of runs) hist[r.n === 1 ? '1' : r.n <= 5 ? '2-5' : r.n <= 20 ? '6-20' : r.n <= 100 ? '21-100' : '>100']++;
  let mx = null; const per = {}; for (const f of fi) if (f.top) { if (!mx || f.top[0][0] > mx.top[0][0]) mx = f; for (const [r, bi] of f.top) if (bi >= 0 && (!(bi in per) || r > per[bi])) per[bi] = r; }
  const top3 = Object.entries(per).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([bi, r]) => `${bname(+bi)} ${r.toFixed(3)}`);
  res.windows[w] = { steps: fp.length, msMed: +q(fp.map(f => f.ms), 0.5).toFixed(3), msP95: +q(fp.map(f => f.ms), 0.95).toFixed(3), apMsMean: +(fp.reduce((s, f) => s + f.apMs, 0) / fp.length).toFixed(3),
    subPerStep: fi.length ? +(fi.reduce((s, f) => s + (f.sub || 0), 0) / fi.length).toFixed(1) : null,
    armedPct: fi.length ? +(100 * armed.length / fi.length).toFixed(2) : null, flatPct: +(100 * block.flat / fi.length).toFixed(2),
    blockPct: Object.fromEntries(Object.entries(block).filter(([k]) => k !== 'flat').map(([k, v]) => [k, +(100 * v / fi.length).toFixed(2)])),
    triggers: runs.length, triggersPer100: +(100 * runs.length / fi.length).toFixed(2), why, topBeams: Object.entries(beamsHit).sort((x, y) => y[1] - x[1]).slice(0, 5).map(([bi, n]) => `${bname(+bi)} x${n}`),
    firstYieldInRuns: runs.filter(r => r.fy).slice(0, 1).map(r => r.fy), runHist: hist, longestRun: runs.reduce((m, r) => Math.max(m, r.n), 0),
    ratioMax: mx ? { r: +mx.top[0][0].toFixed(4), member: bname(mx.top[0][1]), atFrame: mx.k, phase: mx.ph } : null, ratioTop3: top3,
    noarm: fn.length ? { steps: fn.length, msMed: +q(fn.map(f => f.ms), 0.5).toFixed(3), msP95: +q(fn.map(f => f.ms), 0.95).toFixed(3) } : null,
    parts: { totalMs: +pa.tot.toFixed(1), perStep: Object.entries(pa.P).sort((x, y) => y[1] - x[1]).map(([k, ms]) => ({ part: k, msPerStep: +(ms / fp.length).toFixed(4), pct: +(100 * ms / pa.tot).toFixed(2), fns: Object.entries(pa.M[k]).sort((x, y) => y[1] - x[1]).slice(0, 8).map(([f, m]) => `${f} ${(m / fp.length).toFixed(4)}`) })) } };
}
const d3 = (a, b) => a && b ? +Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]).toFixed(4) : null;
res.taxiEnd = { prof: pr.taxiEndCg, inst: ins.taxiEndCg, noarm: na.taxiEndCg, dProfInst_m: d3(pr.taxiEndCg && pr.taxiEndCg.cg, ins.taxiEndCg && ins.taxiEndCg.cg), dInstNoarm_m: d3(ins.taxiEndCg && ins.taxiEndCg.cg, na.taxiEndCg && na.taxiEndCg.cg) };
res.dmgEnd = { prof: pr.dmg, inst: ins.dmg, noarm: na.dmg };
console.log(JSON.stringify(res));
