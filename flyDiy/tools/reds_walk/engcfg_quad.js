// ENGCONFIG 5: the quad's downwind S-turn. Is it the cruise look-ahead against a slow roll loop?
// usage: node engcfg_quad.js <flyDiy>
const path = require('path');
const ROOT = process.argv[2], T = path.join(ROOT, 'tools');
process.chdir(ROOT);
const C = require(path.join(T, 'flight_core.js'));
const clone = o => JSON.parse(JSON.stringify(o));
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const layout = lay => { const s = clone(C.GEN_DEFAULT); s.engines = C.genEngLayoutEngines(lay, s.engines[0].type); return s; };
function fly(key, lookK, trace) {
  const d = C.buildGen(layout(key)), A = d.params.ap;
  const look0 = A.lookCruise;
  if (lookK !== 1) { A.lookCruise = Math.round(A.lookCruise * lookK); A.lookAppr = Math.round(A.lookCruise / 1.45); }
  const W = C.makeWorld(), sim = C.makeSim(d, W); sim.reset(0);
  const ap = C.makePilot(sim, d, W), o = sim.out;
  const pick = k => A[k] !== undefined ? `${k} ${typeof A[k] === 'number' ? +A[k].toFixed(3) : JSON.stringify(A[k])}` : '';
  if (trace) console.log(`   A: ${['VCruise', 'VTurn', 'bankLim', 'bankSlew', 'rollP', 'rollD', 'hdgP', 'hdgD', 'daMax', 'lookCruise'].map(pick).filter(Boolean).join(' | ')}; look0 ${look0}; mass ${d.params.mass}; Ixx ${d.params.I ? JSON.stringify(d.params.I).slice(0, 60) : d.params.Ixx}`);
  let tDw = -1, lvl = 0;
  for (let f = 0; f < 60 * 420; f++) {
    ap.update(1 / 60); sim.step(1 / 60);
    if (sim.stats().bad) return `diverged ${(f / 60).toFixed(1)} ${ap.phase}`;
    if (ap.phase === 'DOWNWIND' && tDw < 0) tDw = f;
    if (tDw < 0) continue;
    lvl = Math.abs(o.roll) < 2 * D2R ? lvl + 1 : 0;
    if (trace && (f - tDw) % 120 === 0) {
      const L = ap.legs && ap.legs[ap.legI], cg = sim.cgPos();
      let xt = NaN, s = NaN;
      if (L && L.A && L.B) { const ux = L.B[0] - L.A[0], uz = L.B[1] - L.A[1], n = Math.hypot(ux, uz); const rx = cg[0] - L.A[0], rz = cg[2] - L.A[1]; s = (rx * ux + rz * uz) / n; xt = (-rx * uz + rz * ux) / n; }
      const R = o.V * o.V / (9.81 * Math.tan(25 * D2R));
      console.log(`   t+${((f - tDw) / 60).toFixed(0).padStart(3)} ${ap.phase.padEnd(9)} ${(L && L.name || '').padEnd(9)} roll ${(o.roll * R2D).toFixed(1).padStart(6)} hdg ${(o.hdg * R2D).toFixed(0).padStart(4)} xt ${xt.toFixed(0).padStart(5)} s ${s.toFixed(0).padStart(5)} V ${o.V.toFixed(1)} R25 ${R.toFixed(0)} p ${(o.p * R2D || 0).toFixed(1)}`);
    }
    if (lvl > 180) return `LEVEL 3 s at t+${((f - tDw) / 60).toFixed(1)} (look ${A.lookCruise})`;
    if (f - tDw > 60 * 90) return `never level in 90 s (look ${A.lookCruise})`;
  }
  return 'no downwind';
}
for (const key of ['quad', 'tri', 'twin']) {
  if (key === 'twin') continue;
  console.log(`== ${key}`);
  console.log('   default: ' + fly(key, 1, true));
  for (const k of [0.75, 1.5, 2]) console.log(`   look x${k}: ` + fly(key, k, false));
}
