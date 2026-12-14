// SCRATCH, never for master. Our floats towed as NACA TN 716 towed models 57-A/B/C: trim held, heave free, a constant load, still water.
// Water force on the hull only: no aeroplane, no wind, no air drag. The report's own figure at the true hump (C_V 3.5): load over resistance 5.1 at a load coefficient of 0.9 falling about linearly to 4.4 at 1.8,
// at best trim and at zero moment alike. C_V = V / sqrt(g b), C_load = load / (rho b^3), one float.
//   node tools/_scratch_float_tow.js --spec=<joined spec json>[,...] [--kg=590] [--cv=2,2.5,...] [--trim=4,6,...]
'use strict';
const fs = require('fs'), path = require('path'), C = require('./flight_core.js'), H = C.HYDRO, G = 9.81;
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const KG = arg('kg', '590').split(',').map(Number), CV = arg('cv', '2,2.4,2.7,3,3.3,3.5,3.8,4.2').split(',').map(Number), TR = arg('trim', '5,7,9,11').split(',').map(Number);
const r3 = v => +(+v).toFixed(3);
// a spec may carry its own weight and a change of size: <file>[@kg][@B*1.05|@L*0.95]; @C1.25 loads it to that load coefficient instead
for (const item of arg('spec', '').split(',').filter(Boolean)) for (const kg0 of KG) {
  const [file, ...mods] = item.split('@'), def = C.buildGen(C.genMigrateSpec(JSON.parse(fs.readFileSync(file, 'utf8')))), P0 = Object.assign({}, def.parts.floats[0].P); let kg = kg0;
  for (const m of mods) { if (/^C/.test(m)) kg = 2 * +m.slice(1) * (P0.rho || 1000) * P0.B ** 3; else if (/^[BL]\*/.test(m)) { const k = +m.slice(2); P0[m[0]] *= k; if (m[0] === 'L') P0.xs *= k; } else if (m === 'own') kg = def.nodes.reduce((a, n) => a + n.m, 0); else kg = +m; }
  const b = P0.B, load = kg / 2;
  const cL = load / ((P0.rho || 1000) * b ** 3), ref = 1 / (5.1 + (4.4 - 5.1) * (cL - 0.9) / 0.9);
  console.log('HULL ' + path.basename(file, '.json') + (mods.length ? ' [' + mods.join(' ') + ']' : '') + ' L ' + r3(P0.L) + ' b ' + r3(b) + ' deadrise ' + r3(P0.beta) + ' | ' + Math.round(kg) + ' kg aeroplane, C_load ' + r3(cL) + ' | TN 716 at C_V 3.5: R/load ' + r3(ref));
  for (const cv of CV) { const V = cv * Math.sqrt(G * b), row = [];
    for (const tau of TR) {
      const P = Object.assign({}, P0, { mLoad: load - P0.mFloat, cgLoad: [-0.3, 1.2, 0], loadI: [80, 160, 160] }); delete P._keel;
      const F = H.makeFloat(P), out = H.makeScratch(F), S = H.makeBody(F, { keelY: -0.28, trim: tau, lockPitch: true, lockRoll: true, lockYaw: true }), dt = 1 / (60 * 45);
      let r = 0, l = 0, n = 0, f = 0, p = 0, s0 = 0, k = 0;
      for (let s = 0; s < 45 * 60 * 5; s++) { H.bodyStep(F, S, dt, H.stillWater, out, { vxHold: V, F: [0, -S.v[1] * F.m * 4, 0] }, { mNode: 50, dt });
        if (s > 45 * 60 * 3.5) { const T = out.terms; r += out.F[0]; l += out.F[1]; f += T.fric[0]; p += T.plan[0]; s0 += T.static[0]; k += T.suck[0]; n++; } }
      const W = F.m * G; row.push({ tau, R: r3(Math.abs(r / n / W)), L: r3(l / n / W), fric: r3(Math.abs(f / n / W)), plan: r3(p / n / W), stat: r3(s0 / n / W), suck: r3(k / n / W) });
    }
    const ok = row.filter(q => Math.abs(q.L - 1) < 0.05), best = ok.length ? ok.reduce((a, q) => q.R < a.R ? q : a) : null;
    console.log('  C_V ' + cv + ' V ' + V.toFixed(2) + ' best ' + (best ? 'R/load ' + best.R + ' at ' + best.tau + ' deg (friction ' + best.fric + ', planing ' + best.plan + ', static ' + best.stat + ', suction ' + best.suck + ')' : 'none settled') + ' | ' + row.map(q => q.tau + 'deg ' + q.R + (Math.abs(q.L - 1) < 0.05 ? '' : ' (L/W ' + q.L + ')')).join(', '));
  }
}
console.log('DONE');
