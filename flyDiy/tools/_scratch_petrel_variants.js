// SCRATCH, never for master. The Super Petrel V4.2 with one garage row (or two) changed: the garage's wing check, the g it holds to, the weight, the shakedown's figures. Nothing written.
// node tools/_scratch_petrel_variants.js [build.json]     (from flyDiy/)
'use strict';
const fs = require('fs'), path = require('path'), C = require('./flight_core.js'), LB = require('./_load_build.js'), R = path.join(__dirname, '..');
const J = JSON.parse(fs.readFileSync(path.join(R, (process.argv[2] && !process.argv[2].startsWith('--') ? path.relative(R, path.resolve(process.argv[2])) : '') || 'builds/candidates/superpetrel_V4_2.json'), 'utf8')), S0 = J.spec || J, cl = o => JSON.parse(JSON.stringify(o)), f = (x, n) => x == null || !isFinite(x) ? '?' : (+x).toFixed(n == null ? 2 : n);
// wing construction rows: 1 carbon 2 steel 3 fabric (wood) 4 alloy 5 aluFabric (the card's) 6 glass 7 fabricAlu 8 dtube
const V = [['as the card', {}], ['both wings carbon (the real one has carbon spars in both)', { wgCons: 1, w2Cons: 1 }], ['lower wing carbon', { w2Cons: 1 }], ['upper wing carbon', { wgCons: 1 }],
  ['both aluminium spar + fabric', { wgCons: 7, w2Cons: 7 }], ['lower aluminium spar + fabric', { w2Cons: 7 }], ['upper aluminium spar + fabric', { wgCons: 7 }],
  ['both glass', { wgCons: 6, w2Cons: 6 }], ['both 13 % thick', { wgThick: 13, w2Thick: 13 }], ['both 14 % thick', { wgThick: 14, w2Thick: 14 }], ['lower 14 % thick', { w2Thick: 14 }], ['construction strong', { certCat: 2 }],
  ['carbon wings, 13 % thick', { wgCons: 1, w2Cons: 1, wgThick: 13, w2Thick: 13 }], ['flying wires (the real one has none)', { bpWires: 2 }]];
for (const [name, rows] of process.argv.includes('--asis') ? [['the build as given', {}]] : V) { const t = Date.now(); try {
  const s = cl(S0); const miss = Object.keys(rows).filter(k => !(k in s.cage)); Object.assign(s.cage, rows);
  const g = LB.gameSpecFull({ v: s.v, spec: s }), sp = g.spec, mk = () => C.buildGen(C.genMigrateSpec(cl(sp))), def = mk(), cfg = { material: sp.fuselage && sp.fuselage.material, wingMaterial: C.genSurfKey(def.spec, 'wing', 0) };
  const nz = C.genCatNz ? C.genCatNz(def.spec) : 3.8, run = u => C.genLoadStatic(mk(), Object.assign({}, cfg, { limit: u / 1.5, ult: u }));
  const r = run(1.5 * nz), holds = x => x.ok && !/BROKE|FAIL|BUCK/i.test(x.verdict || ''); let lo = 3, hi = 10, note = ''; if (!holds(run(lo))) note = 'under ' + lo; else if (holds(run(hi))) note = 'over ' + hi; else { for (let i = 0; i < 7; i++) { const m = (lo + hi) / 2; if (holds(run(m))) lo = m; else hi = m; } }
  const kg = def.nodes.reduce((a, n) => a + (n.m || 0), 0), sh = C.genShakedown(def, { corners: false });
  // A0's five figures: fuel, weight, g, ROLL RATE (the bench's own 'Aileron roll power' row: steady, full aileron, at its own speed; the wing taken as stiff), take-off from water (the book job)
  let five = ''; try { const dc = C.genDesignCheck(def, sh), q = (dc.rows || dc).filter(x => x.id === 'ctl.aileron' || x.id === 'roll.mode'), T = (sp.energy && sp.energy.vessels || []).reduce((a, v) => a + (+v.capacity || 0), 0); five = 'FIVE tanks ' + T + ' L, ' + q.map(x => x.id + ' ' + x.value + ' ' + x.unit + ' ' + x.level + (x.id === 'ctl.aileron' ? ' (' + x.why + ')' : '')).join(', '); } catch (e) { five = 'FIVE not read: ' + e.message; }
  console.log([name, 'rows ' + JSON.stringify(rows) + (miss.length ? ' (NOT ON THE CARD: ' + miss + ')' : ''), 'wings ' + sp.wings.map(w => w.material), 'bracing wires ' + (sp.bracing || {}).wires, 'kg ' + f(kg, 1), 'check at ' + f(1.5 * nz, 1) + ' g: ' + r.verdict + ' ' + (r.why || ''), 'limit ' + f(r.limitYield, 0) + ' % ult ' + f(r.ultYield, 0) + ' %',
    'first ' + JSON.stringify(r.breakFirst || null), 'holds to ' + (note || f(lo) + ' g'), 'climb ' + f(sh.climbRate) + ' take-off ' + f(sh.TORun, 0) + ' Vs ' + f(sh.Vs) + ' cruise ' + f(sh.VCruise) + ' margin ' + f(sh.staticMargin != null ? sh.staticMargin : sh.SM, 3),
    'substeps ' + (def.params && def.params.sub || '?'), five, 'refusals ' + JSON.stringify(g.errors), ((Date.now() - t) / 1000).toFixed(0) + ' s'].join(' | '));
} catch (e) { console.log(name + ' | THREW ' + String(e.stack || e).slice(0, 400)); } }
console.log('JOB END petrel-variants');
