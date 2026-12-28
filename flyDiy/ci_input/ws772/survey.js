// WS-772 SURVEY (read-only): every boat and floatplane on the plane list, the game's WATER START (sim_host.js place():
// sim.reset(0), placeAtAerodrome on the first water lane, no stance), idle, 5 s at 60 Hz.
//   run D (damage on, as the game): yields, breaks, the broken members' end tags and class, the first break's time
//   run P (damageProbe): every member's peak load over its yield strength - how near each card comes; the top 5 named
// Usage: node survey.js <flyDiy dir> [--one <card file>]
'use strict';
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const FD = path.resolve(process.argv[2]), oi = process.argv.indexOf('--one');
if (oi < 0) {
  const L = JSON.parse(fs.readFileSync(path.join(FD, 'builds/lists/plane_lists.json'), 'utf8')).planes;
  const picks = L.filter(p => { let t = ''; try { t = fs.readFileSync(path.join(FD, p.file), 'utf8'); } catch (e) { return false; }
    return /"type":\s*"(hull|floats)"/.test(t) || /"gearFloats":\s*[1-9]/.test(t); });
  console.log('SURVEY ' + picks.length + ' cards');
  for (const p of picks) {
    const r = spawnSync(process.execPath, ['--max-old-space-size=4096', __filename, FD, '--one', p.file], { encoding: 'utf8', cwd: FD, maxBuffer: 1 << 26, timeout: 600000 });
    const m = String(r.stdout || '').match(/^ROW (.*)$/m);
    console.log('list:' + p.n + ' ' + p.name + ' | ' + (m ? m[1] : 'ERR exit ' + r.status + ' ' + String(r.stderr || '').split('\n').filter(Boolean).slice(-2).join(' / ')));
  }
  process.exit(0);
}
const file = process.argv[oi + 1];
const C = require(path.join(FD, 'tools/flight_core.js')), LB = require(path.join(FD, 'tools/_load_build.js'));
(async () => {
  try {
    let got = LB.loadBuild(file); if (got && typeof got.then === 'function') got = await got;
    const def0 = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(got.spec))));
    const tag = (d, bi) => d.nodes[d.beams[bi].a].tag + '-' + d.nodes[d.beams[bi].b].tag;
    const W = C.makeWorld(); if (W.setWind) W.setWind(null);
    const wet = a => a && (typeof C.stripSurface === 'function' ? C.stripSurface(a).cls === 'water' : a.kind === 'water');
    const sea = (W.aerodromes || []).find(wet) || (W.aerodromes || []).find(a => a.id === 'SEA') || { hdg: Math.PI / 2, spawn: [0, 1285], elev: 0 };
    const run = probe => {
      const d = Object.assign({}, def0, { params: Object.assign({}, def0.params, { damage: true, damageProbe: !!probe }) });
      const sim = C.makeSim(d, W); sim.reset(0);
      C.placeAtAerodrome(sim, sea);
      sim.ctl.thr = 0;
      const cg0 = sim.cgPos ? sim.cgPos()[1] : null;
      let first = null;
      for (let f = 0; f < 300; f++) { sim.step(1 / 60);
        const D = sim.damage && sim.damage(); if (!probe && D && D.breaks > 0 && first == null) first = (f + 1) / 60; }
      return { sim, d, cg0, cg1: sim.cgPos ? sim.cgPos()[1] : null, first };
    };
    const A = run(false), D = A.sim.damage() || {};
    const broken = (D.broken || []).map(bi => bi + ':' + tag(A.d, bi) + ':' + (A.d.beams[bi].cls || '')).slice(0, 8);
    const B = run(true), PK = B.sim.damagePeak();
    const top = [];
    if (PK) for (let bi = 0; bi < B.d.beams.length; bi++) { const r = Math.max(PK.t[bi] || 0, PK.c[bi] || 0); if (r > 0) top.push([r, bi]); }
    top.sort((a, b) => b[0] - a[0]);
    const row = { yields: D.yields || 0, breaks: D.breaks || 0, firstBreak: A.first, broken,
      cg: [A.cg0, A.cg1].map(v => v == null ? null : +v.toFixed(3)), sea: sea.id || null,
      peak: top.slice(0, 5).map(([r, bi]) => bi + ':' + tag(B.d, bi) + ':' + (B.d.beams[bi].cls || '') + ':' + r.toFixed(2) + (PK.t[bi] >= PK.c[bi] ? 't' : 'c')) };
    console.log('ROW ' + JSON.stringify(row));
  } catch (e) { console.log('ROW ' + JSON.stringify({ error: String(e && e.message || e).slice(0, 200) })); }
  process.exit(0);
})();
