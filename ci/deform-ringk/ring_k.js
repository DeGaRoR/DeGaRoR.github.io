const L = require('./arch_lib.js'), C = L.C, VAR = process.argv[2] || 'base';
const def = L.newDef();
const tc = L.trimCapture(def, { V: 17.8, h: 600, motor: false, Tcap: 30, Tavg: 6 }); const sim = tc.sim;
let nk = 0;
if (VAR === 'fit4') for (const bi of [535, 536, 581, 582]) { sim.beams[bi].k *= 4; nk++; }
if (VAR === 'fit10') for (const bi of [535, 536, 581, 582]) { sim.beams[bi].k *= 10; nk++; }
if (VAR === 'tail4') sim.beams.forEach((b, i) => { if (def.beams[i].cls === 'tail') { b.k *= 4; nk++; } });
if (VAR === 'wash0') def.strips.forEach(st => { if (st.kind === 'stab') { st.wash = 0; nk++; } });
for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true });
sim.ctl.thr = 1; const y0 = sim.damage().yields; let mx = 0, row = [], ks = 0;
sim.onSubstep = () => { if (++ks % 10) return; const a = (L.axialF(sim, 536) - L.axialF(sim, 582)) / 2; mx = Math.max(mx, Math.abs(a)); };
for (let fr = 1; fr <= 180; fr++) { sim.step(1 / 60); if (fr % 30 === 0) { row.push(mx.toFixed(0)); mx = 0; } if (sim.stats().bad) { row.push('BAD'); break; } }
console.log(VAR, 'changed', nk, '| antisym max per 0.5 s:', row.join(' '), 'N; yields', sim.damage().yields - y0, 'broken', sim.damage().broken.length);
