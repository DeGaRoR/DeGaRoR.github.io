// sweep5b.js <outdir> : armed share and ms per window for each plane x ARM_FRAC (the frac=X runs, no profiler, no ratio scan)
const fs = require('fs'), path = require('path'), OUT = process.argv[2], q = (a, f) => { a = a.slice().sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(f * a.length))] : NaN; };
const rows = [], out = {};
for (const L of ['C172', 'CUB']) for (const fr of ['0.5', '0.65', '0.75', '0.85']) { const p = path.join(OUT, `${L}f${fr}_frac=${fr}_frames.json`); if (!fs.existsSync(p)) continue; const j = JSON.parse(fs.readFileSync(p, 'utf8'));
  const o = out[L + ' ' + fr] = { dmg: j.dmg, taxiEndCg: j.taxiEndCg && j.taxiEndCg.cg, windows: {} };
  for (const w of ['STAND', 'TAXI', 'ROLL', 'AIR']) { const F = j.frames.filter(f => f.w === w); const ar = F.filter(f => f.t && f.t[1]).length; const why = {}; for (const f of F) if (f.why) why[f.why + (f.bi != null ? ' #' + f.bi : '')] = (why[f.why + (f.bi != null ? ' #' + f.bi : '')] || 0) + 1;
    o.windows[w] = { steps: F.length, armedPct: +(100 * ar / (F.length || 1)).toFixed(2), msMed: +q(F.map(f => f.ms), 0.5).toFixed(2), msP95: +q(F.map(f => f.ms), 0.95).toFixed(2), why };
    rows.push(`${L.padEnd(5)} ${fr.padEnd(5)} ${w.padEnd(6)} steps ${String(F.length).padStart(5)}  armed ${String(o.windows[w].armedPct).padStart(5)} %  ms ${o.windows[w].msMed.toFixed(2).padStart(6)} / ${o.windows[w].msP95.toFixed(2).padStart(6)}  ${JSON.stringify(why)}`); }
  rows.push(`${L.padEnd(5)} ${fr.padEnd(5)} end: armedN ${j.dmg.armedN} yields ${j.dmg.yields} dents ${j.dmg.dents} breaks ${j.dmg.breaks}; taxi-end cg ${JSON.stringify(o.taxiEndCg)}`); }
fs.writeFileSync(path.join(OUT, 'sweep.json'), JSON.stringify(out, null, 1)); console.log(rows.join('\n'));
