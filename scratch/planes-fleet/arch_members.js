// arch_trace.js <flyDiy/tools> <key> [secs] : GATE ARCHETYPES' card built and flown exactly as _arch_check.js does
// (designBake + the drawn tail + half tanks + fly()'s 600 settle steps), with the pilot's first seconds printed.
'use strict';
const fs = require('fs'), path = require('path');
const T = path.resolve(process.argv[2]), KEY = process.argv[3] || 'chinook', SECS = +(process.argv[4] || 12);
const src = fs.readFileSync(path.join(T, '_arch_check.js'), 'utf8');
const pre = src.slice(src.indexOf("const path = require('path');"), src.indexOf('const fails = [];'));
const M = new Function('require', '__dirname', pre + '\nreturn { D, TH, CORE };')(require, T);
const { D, TH, CORE } = M;
const a = D.ARCHETYPES.find(x => x.key === KEY);
let spec = D.designBake(a.sel, a.over);
try { const full = D.designFull(a.sel, a.over).full; const tb = TH.tailBuild(full, { level: 2 }); if (!tb.approx.length) TH.tailApply(spec, TH.tailRows(tb)); } catch (e) { console.log('tail threw', e.message); }
if (spec.fuel && spec.fuel.litres > 0) spec = CORE.genSpecAtFuel(spec, spec.fuel.litres / 2);
const world = CORE.makeWorld(), def = CORE.buildGen(spec), sim = CORE.makeSim(def, world);
sim.reset(0);
console.log('engine', JSON.stringify(spec.engine || spec.engines || null).slice(0, 300));
console.log('prop', JSON.stringify(spec.prop || null).slice(0, 200), '| mount', spec.engine && spec.engine.mount, '| refs', JSON.stringify({ mains: def.refs.mains, tw: def.refs.tw }));
const cg = () => sim.cgPos();
const st = () => {
  const e = (sim.eng || [])[0] || {};
  const ek = Object.keys(e).filter(k => typeof e[k] === 'number' || typeof e[k] === 'boolean').slice(0, 14).map(k => k + '=' + (typeof e[k] === 'number' ? (+e[k]).toFixed(2) : e[k])).join(' ');
  const c = sim.ctl || {}, d = sim.damage ? sim.damage() : {};
  return `thr ${c.thr == null ? '-' : (+c.thr).toFixed(2)} brake ${c.brake == null ? '-' : (+c.brake).toFixed(2)} onG ${sim.wheelsOnGround()} cg ${cg().map(x => x.toFixed(2)).join(',')} ` +
         `crashed ${!!d.crashed} propStrike ${d.propStrike || '-'} | eng ${ek}`;
};
const E0 = def.refs.engine || [];
for (let b = 60; b < 74; b++) { const m = def.beams[b] || def.members && def.members[b]; if (!m) continue; const a = def.nodes[m.a != null ? m.a : m[0]], c = def.nodes[m.b != null ? m.b : m[1]];
  console.log("beam", b, JSON.stringify(Object.fromEntries(Object.entries(m).filter(([k, v]) => typeof v !== "object" || Array.isArray(v)).slice(0, 14))).slice(0, 260), "|", a && a.tag, a && a.p.map(x => x.toFixed(2)).join(","), "->", c && c.tag, c && c.p.map(x => x.toFixed(2)).join(",")); }
console.log("fuse", JSON.stringify(spec.fuse).slice(0, 400));
const engY = () => E0.length ? E0.reduce((a, j) => a + sim.p[j*3+1], 0) / E0.length : NaN;
console.log("engine nodes", JSON.stringify(E0), "hub y at rest", engY().toFixed(3), "prop R", ((spec.prop && spec.prop.D) || 0) / 2, "ground under hub", (world && world.groundY ? world.groundY(sim.p[E0[0]*3], sim.p[E0[0]*3+2]) : "?"));
let seen = false;
for (let i = 0; i < 600; i++) { sim.step(1 / 60); const d = sim.damage ? sim.damage() : {};
  if (!seen && (d.crashed || d.propStrike)) { seen = true; console.log("FIRST at step", i, "t", (i/60).toFixed(3), "reason", d.reason, "propAt", JSON.stringify(d.propAt), "noseAt", JSON.stringify(d.noseAt), "at", JSON.stringify(d.at), "hub y", engY().toFixed(3), "broken", d.broken, "firstBreak", JSON.stringify(d.firstBreak)); } }
console.log('settled  ', st());
const ap = CORE.makePilot(sim, def, world);
let last = -1, p0 = cg();
for (let s = 0; s < 0; s++) {
  ap.update(1 / 60); sim.step(1 / 60);
  const t = s / 60;
  if (t - last >= 0.5) { last = t; const c = cg(); console.log(`t ${t.toFixed(1)} ${String(ap.phase).padEnd(10)} moved ${Math.hypot(c[0] - p0[0], c[2] - p0[2]).toFixed(2)} m  ` + st()); }
  if (ap.report && ap.report.outcome && ap.report.outcome !== 'completed' && t > 1) { console.log('outcome', ap.report.outcome, JSON.stringify(ap.report.verdicts.slice(-2)).slice(0, 400)); break; }
}
