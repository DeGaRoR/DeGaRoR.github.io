// WS-772 SURVEY 2 (read-only, A0 29 Dec): every boat and floatplane on the plane list, WITH THE CERTIFICATE STAMPED AS THE GAME
// DOES (the page's bench worker: CORE.genCertAttach(def, { world: def.parts.floats ? makeWorld() : null }), bench_worker.js:68;
// makeSim then stamps def.cert, 30_solver.js:1134 - the page's own sim.certStamp on its first frame, ws772-9). ws772-1 ran
// without it and saw 0 breaks on all 21; the game breaks be103's sponson root tie 591 (gear-class, stamped as a wheel leg's lug).
// Per card, the game's WATER START (sim.reset(0), placeAtAerodrome on the first water lane, wind off), 5 s at 60 Hz:
//   IDLE   controls neutral
//   CTL    the controls through their travel: flaps full, the elevator and the rudder swept +-1 (1.5 s period), gear cycled
// each: yields, breaks, the first break (member, end tags, class), the broken members; and the certificate's PAPER-THIN
// members: stamped under 10 % of their physics yield (damageCaps FY / PHY), by class, the six lowest named (tags, class, kN).
// v2 (Deform): parts.floats' shape, the certificate's Ft / Fc on each float entry's members, the ground/water cases per entry.
// v3 (ws772-12): the FULL thin list per card (was the six lowest); SURVEY2_CERTWATEROLD=1 = params.certWaterOld (the old certificate)
// Usage: node survey2.js <flyDiy dir> [--one <card file>]
'use strict';
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const FD = path.resolve(process.argv[2]), oi = process.argv.indexOf('--one');
if (oi < 0) {
  const L = JSON.parse(fs.readFileSync(path.join(FD, 'builds/lists/plane_lists.json'), 'utf8')).planes;
  const picks = L.filter(p => { let t = ''; try { t = fs.readFileSync(path.join(FD, p.file), 'utf8'); } catch (e) { return false; }
    return /"type":\s*"(hull|floats)"/.test(t) || /"gearFloats":\s*[1-9]/.test(t); });
  console.log('SURVEY2 ' + picks.length + ' cards (certificate stamped as the game)');
  for (const p of picks) {
    const r = spawnSync(process.execPath, ['--max-old-space-size=4096', __filename, FD, '--one', p.file], { encoding: 'utf8', cwd: FD, maxBuffer: 1 << 26, timeout: 900000 });
    const m = String(r.stdout || '').match(/^ROW (.*)$/m);
    console.log('list:' + p.n + ' ' + p.name + ' | ' + (m ? m[1] : 'ERR exit ' + r.status + ' ' + String(r.stderr || '').split('\n').filter(Boolean).slice(-2).join(' / ')));
  }
  process.exit(0);
}
const file = process.argv[oi + 1];
const C = require(path.join(FD, 'tools/flight_core.js')), LB = require(path.join(FD, 'tools/_load_build.js'));
const r2 = v => v == null ? null : Math.round(v * 100) / 100;
(async () => {
  try {
    let got = LB.loadBuild(file); if (got && typeof got.then === 'function') got = await got;
    const def0 = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(got.spec))));
    const tag = bi => def0.nodes[def0.beams[bi].a].tag + '-' + def0.nodes[def0.beams[bi].b].tag;
    const W = C.makeWorld(); if (W.setWind) W.setWind(null);
    const wet = a => a && (typeof C.stripSurface === 'function' ? C.stripSurface(a).cls === 'water' : a.kind === 'water');
    const sea = (W.aerodromes || []).find(wet) || (W.aerodromes || []).find(a => a.id === 'SEA') || { hdg: Math.PI / 2, spawn: [0, 1285], elev: 0 };
    // v3 (ws772-12): SURVEY2_CERTWATEROLD=1 runs the certificate as it was before WS-772 (params.certWaterOld, Deform's control)
    const wOld = process.env.SURVEY2_CERTWATEROLD === '1';
    const d = Object.assign({}, def0, { params: Object.assign({}, def0.params, { damage: true }, wOld ? { certWaterOld: 1 } : {}) });
    const t0 = Date.now();
    const on = typeof C.genDamageOn !== 'function' || C.genDamageOn(d);
    const Cc = on ? C.genCertAttach(d, { world: d.parts && d.parts.floats ? C.makeWorld() : null }) : null;
    const certMs = Date.now() - t0, certOk = !!(d.cert && d.cert.Ft && d.cert.Ft.length === d.beams.length);
    const run = mode => {
      const sim = C.makeSim(d, W); sim.reset(0); C.placeAtAerodrome(sim, sea); sim.ctl.thr = 0;
      let first = null;
      for (let f = 0; f < 300; f++) {
        if (mode === 'CTL') { const t = f / 60, sw = Math.sin(2 * Math.PI * t / 1.5);
          sim.ctl.flap = 1; sim.ctl.de = sw; sim.ctl.dr = sw; if ('gear' in sim.ctl) sim.ctl.gear = (Math.floor(t / 2) % 2) ? 0 : 1; }
        sim.step(1 / 60);
        const D = sim.damage && sim.damage(); if (D && D.breaks > 0 && first == null) first = r2((f + 1) / 60);
      }
      const D = sim.damage() || {};
      const fb = D.firstBreak ? D.firstBreak.beam + ':' + tag(D.firstBreak.beam) + ':' + (d.beams[D.firstBreak.beam].cls || '') + ':' + (D.firstBreak.how || '') : null;
      return { sim, out: { yields: D.yields || 0, breaks: D.breaks || 0, at: first, fb, broken: (D.broken || []).slice(0, 6).map(bi => bi + ':' + tag(bi) + ':' + (d.beams[bi].cls || '')) } };
    };
    const A = run('IDLE'), B = run('CTL');
    // paper-thin: stamped under 10 % of the member's physics yield
    let thin = [], byCls = {};
    try { const K = A.sim.damageCaps(), PHY = K.PHY;
      if (PHY) for (let bi = 0; bi < d.beams.length; bi++) { const fyP = PHY[bi * 4]; if (!(fyP > 0 && fyP < Infinity)) continue;
        const r = K.FY[bi] / fyP; if (r < 0.1) { const c = d.beams[bi].cls || '?'; byCls[c] = (byCls[c] || 0) + 1; thin.push([r, bi, K.FY[bi]]); } }
    } catch (e) { byCls = { err: e.message }; }
    thin.sort((a, b) => a[0] - b[0]);
    // (Deform 29 Dec) THE CERTIFICATE'S WATER CASES: parts.floats' shape (genCertGroundLoads runs them only when it holds
    // exactly 2 entries), the certificate's own Ft / Fc on every member touching a float entry's nodes (K / DL / DR), and
    // which ground/water cases load which entry beyond its own weight
    const FL = (d.parts && d.parts.floats) || [];
    const kind = e => e.hull ? 'hull' : e.spon ? (e.root ? 'sponRoot' : 'spon') : e.tip ? 'tip' : 'float';
    const entN = FL.map(e => new Set([...(e.K || []), ...(e.DL || []), ...(e.DR || [])]));
    const water = { n: FL.length, kinds: FL.map(kind), twinBranch: FL.length === 2 };
    if (certOk) {
      const per = FL.map((e, k) => { let n = 0, z = 0, ftM = 0, fcM = 0, worst = null;
        for (let bi = 0; bi < d.beams.length; bi++) { const b = d.beams[bi]; if (!entN[k].has(b.a) && !entN[k].has(b.b)) continue;
          n++; const ft = d.cert.Ft[bi] || 0, fc = d.cert.Fc[bi] || 0; if (ft < 1 && fc < 1) z++;
          if (ft > ftM) { ftM = ft; worst = bi + ':' + tag(bi); } if (fc > fcM) fcM = fc; }
        return kind(e) + (e.side ? (e.side < 0 ? 'L' : 'R') : '') + ': ' + n + ' members, ' + z + ' unloaded, Ft max ' + r2(ftM / 1000) + ' kN (' + worst + '), Fc max ' + r2(fcM / 1000) + ' kN'; });
      water.certLoads = per;
      water.tie591 = d.beams.length > 591 ? { tag: tag(591), Ft: r2(d.cert.Ft[591]), Fc: r2(d.cert.Fc[591]) } : null;
    }
    try { if (typeof C.genCertGroundLoads === 'function') {
      const cs = C.genCertGroundLoads(d), gv = new Float64Array(d.nodes.length * 3); for (let i = 0; i < d.nodes.length; i++) gv[i * 3 + 1] = -d.nodes[i].m * 9.81;
      water.cases = cs.map(([nm, F]) => nm + ':' + FL.map((e, k) => { let s = 0; for (const i of entN[k]) s += Math.abs(F[i * 3] - gv[i * 3]) + Math.abs(F[i * 3 + 1] - gv[i * 3 + 1]) + Math.abs(F[i * 3 + 2] - gv[i * 3 + 2]); return s > 1 ? kind(e) : null; }).filter(Boolean).join('+'));
    } else water.cases = 'genCertGroundLoads not exported'; } catch (e) { water.cases = 'err ' + e.message; }
    const row = { cert: certOk ? 'stamped ' + certMs + ' ms' : (on ? 'NOT stamped' : 'damage off (not certified)'), sea: sea.id || null,
      IDLE: A.out, CTL: B.out, thinN: thin.length, thinByCls: byCls, water,
      thin: thin.map(([r, bi, fy]) => bi + ':' + tag(bi) + ':' + (d.beams[bi].cls || '') + (d.beams[bi].seam ? '/' + d.beams[bi].seam : '') + ':' + r2(fy / 1000) + 'kN:' + (Math.round(r * 1000) / 10) + '%') };
    console.log('ROW ' + JSON.stringify(row));
  } catch (e) { console.log('ROW ' + JSON.stringify({ error: String(e && e.message || e).slice(0, 200) })); }
  process.exit(0);
})();
