// certwin.js <frames.json> : per window armed share as flown (ARM_FRAC 0.5), and at 0.65/0.75/0.85 DERIVED from the same run's per-frame top ratio
const j = JSON.parse(require('fs').readFileSync(process.argv[2], 'utf8')), q = (a, p) => { a = a.slice().sort((x, y) => x - y); return a[Math.floor(p * a.length)]; };
const out = {};
for (const w of ['STAND', 'TAXI', 'ROLL', 'AIR']) { const F = j.frames.filter(f => f.w === w); const o = out[w] = { steps: F.length, msMed: +q(F.map(f => f.ms), 0.5).toFixed(2), msP95: +q(F.map(f => f.ms), 0.95).toFixed(2), armedFlown: F.filter(f => f.t && f.t[1]).length };
  const other = F.filter(f => f.t && f.t[1] && f.why !== 'beam stress').length; o.otherTriggers = other; let mx = null; for (const f of F) if (f.top && (!mx || f.top[0][0] > mx.top[0][0])) mx = f;
  o.ratioMax = mx ? { r: +mx.top[0][0].toFixed(3), beam: mx.top[0][1], frame: mx.k } : null; const per = {}; for (const f of F) if (f.top) for (const [r, bi] of f.top) if (bi >= 0 && (!(bi in per) || r > per[bi])) per[bi] = r;
  o.top3 = Object.entries(per).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([bi, r]) => `#${bi} ${j.beamInfo[bi][0]} ${r.toFixed(3)}`);
  o.derived = {}; for (const fr of [0.5, 0.65, 0.75, 0.85]) { const n = F.filter(f => (f.t && f.t[1] && f.why !== 'beam stress') || (f.top && f.top[0][0] > fr)).length; o.derived[fr] = { frames: n, pct: +(100 * n / F.length).toFixed(3) }; } }
console.log(JSON.stringify({ label: j.label, dmg: j.dmg, taxiEndCg: j.taxiEndCg && j.taxiEndCg.cg, windows: out }));
