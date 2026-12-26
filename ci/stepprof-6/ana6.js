// ana6.js <outdir> : per run x window: ms, cone/hb, sampled/skipped per frame, hbH over the ground under the cg, nodes under hbH; the ceiling's parts; cures vs pristine
const fs = require('fs'), path = require('path'), OUT = process.argv[2], q = (a, p) => { a = a.filter(Number.isFinite).sort((x, y) => x - y); return a.length ? a[Math.floor(p * a.length)] : NaN; };
const files = fs.readdirSync(OUT).filter(f => /_(pristine|tight|memo)_r[01]\.json$/.test(f)).sort(), runs = {}, L = [];
for (const f of files) runs[f.replace('.json', '')] = JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8'));
const res = {};
for (const [k, j] of Object.entries(runs)) { const o = res[k] = { label: j.label, mode: j.mode, raster: j.raster, slopeMax: j.slopeMax, typeofGMR: j.typeofGMR, gmrOfIsTerrainH: j.gmrOfIsTerrainH, nodes: j.nodes, substeps: j.substeps, wallS: j.wallS, taxiEnd: j.taxiEnd, endCg: j.endCg, tight: j.mode === 'tight' ? { margin: j.margin, grid: j.grid, calls: j.tightCalls, lowered: j.tightLower, samplesPerCall: j.tightSamplesPerCall } : undefined, windows: {} };
  for (const w of ['STAND', 'TAXI', 'ROLL', 'AIR']) { const F = j.frames.filter(f => f.w === w); if (!F.length) continue; const hb = F.filter(f => f.hb);
    const sm = F.reduce((a, f) => a + f.samp, 0), sk = F.reduce((a, f) => a + f.skip, 0);
    o.windows[w] = { steps: F.length, msMed: +q(F.map(f => f.ms), 0.5).toFixed(2), msP95: +q(F.map(f => f.ms), 0.95).toFixed(2), coneLivePct: +(100 * F.filter(f => f.cone).length / F.length).toFixed(1), hbLivePct: +(100 * hb.length / F.length).toFixed(1),
      sampledPerFrame: +(sm / F.length).toFixed(0), skippedPerFrame: +(sk / F.length).toFixed(0), skipPct: +(100 * sk / Math.max(1, sm + sk)).toFixed(1), sampledPerSubstep: +(sm / F.length / j.substeps).toFixed(1),
      hbOverCgGround: hb.length ? { med: +q(hb.map(f => f.hbOverCg), 0.5).toFixed(2), min: +Math.min(...hb.map(f => f.hbOverCg)).toFixed(2), max: +Math.max(...hb.map(f => f.hbOverCg)).toFixed(2) } : null,
      nodesUnderHb: hb.length ? { med: q(hb.map(f => f.below), 0.5), min: Math.min(...hb.map(f => f.below)), max: Math.max(...hb.map(f => f.below)) } : null,
      memo: j.mode === 'memo' ? { hit: F.reduce((a, f) => a + (f.hit || 0), 0), miss: F.reduce((a, f) => a + (f.miss || 0), 0) } : undefined };
    if (o.windows[w].memo) o.windows[w].memo.hitPct = +(100 * o.windows[w].memo.hit / Math.max(1, o.windows[w].memo.hit + o.windows[w].memo.miss)).toFixed(1);
    if (j.mode === 'pristine') { const S = j.samples.filter(s => s.w === w && s.parts); o.windows[w].ceilingParts = S.map(s => ({ k: s.k, ph: s.ph, hbH: +s.hbH.toFixed(3), GM: +s.parts.GM.toFixed(3), finishedMax: +s.parts.finishedMax.toFixed(3), finishedMin: +s.parts.finishedMin.toFixed(3), cgY: +s.cgY.toFixed(3),
      over: +(s.parts.GM - s.parts.finishedMax).toFixed(3), modsOnly: s.parts.modsOnly != null ? +s.parts.modsOnly.toFixed(3) : null, wear: s.parts.wear, mods: (s.parts.mods || []).map(m => `${m.id}(${m.kind}${m.covers ? ', COVERS' : ''}) t ${m.t} add ${typeof m.add === 'number' ? m.add.toFixed(3) : m.add} feather ${m.feather}`) })); } } }
// cures vs pristine
const cmp = {}; const hx = v => Buffer.from(new Float64Array([v]).buffer).toString('hex');
for (const [k, j] of Object.entries(runs)) { if (j.mode === 'pristine') continue; const p = runs[`${j.label}_pristine_r${j.raster ? 1 : 0}`]; if (!p) continue;
  const a = j.taxiEnd, b = p.taxiEnd; cmp[k] = { taxiEndSameFrame: a && b && a.frame === b.frame, taxiEndBitIdentical: !!(a && b && a.cgHex.join() === b.cgHex.join()), taxiEndDiffM: a && b ? Math.hypot(...a.cg.map((v, i) => v - b.cg[i])) : null, endDiffM: Math.hypot(...j.endCg.map((v, i) => v - p.endCg[i])), endBitIdentical: j.endCg.map(hx).join() === p.endCg.map(hx).join(), framesPristine: p.frames.length, framesCure: j.frames.length,
    msMed: Object.fromEntries(['STAND', 'TAXI', 'ROLL', 'AIR'].map(w => [w, [res[`${j.label}_pristine_r${j.raster ? 1 : 0}`].windows[w] && res[`${j.label}_pristine_r${j.raster ? 1 : 0}`].windows[w].msMed, res[k].windows[w] && res[k].windows[w].msMed]])) }; }
fs.writeFileSync(path.join(OUT, 'ana6.json'), JSON.stringify({ res, cmp }, null, 1)); console.log(JSON.stringify(cmp, null, 1));
