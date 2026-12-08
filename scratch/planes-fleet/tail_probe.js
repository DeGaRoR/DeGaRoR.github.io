// tail_probe.js <flight_core.js>... : FLEX's TAIL ARM negative control (test_flex.js statTail) at each given core,
// the twin-boom matrix row with the tube, and as the plain truss (twinBoomK 1, twinBoomTube 0).
'use strict';
const path = require('path');
const D2R = 180 / Math.PI;
function statTail(C, def) {
  const sim = C.makeSim(def, null);
  sim.reset(0);
  const SUB = (sim.trueBox && sim.trueBox()) || 24;
  const P = def.parts, S = def.spec;
  if (P.HTL == null || P.HTR == null) return null;
  const free = new Set();
  def.nodes.forEach((n, i) => { if (/^(BM|HT|HF|HR|HB|FIN|VF|VR|VX|TP|F$)/.test(n.tag)) free.add(i); });
  const pin = [];
  const reset = () => {
    pin.length = 0;
    for (let i = 0; i < sim.n; i++) {
      sim.p[i*3] = def.nodes[i].p[0]; sim.p[i*3+1] = def.nodes[i].p[1] + 200; sim.p[i*3+2] = def.nodes[i].p[2];
      sim.v[i*3] = sim.v[i*3+1] = sim.v[i*3+2] = 0;
    }
    def.nodes.forEach((n, i) => { if (!free.has(i)) pin.push([i, sim.p[i*3], sim.p[i*3+1], sim.p[i*3+2]]); });
  };
  const clamp = () => { for (const p of pin) { const i = p[0]*3; sim.p[i] = p[1]; sim.p[i+1] = p[2]; sim.p[i+2] = p[3]; sim.v[i] = sim.v[i+1] = sim.v[i+2] = 0; } };
  let W = 0; for (const n of def.nodes) W += n.m; W *= 9.81;
  const F = W * S.tail.Sh / S.geom.Sw;
  const HTL = P.HTL, HTR = P.HTR, lo = [P.HTBL, P.HTBR];
  const run = (fL, fR, secs) => {
    for (let t = 0; t < secs; t += 1 / 60) {
      const dt = 1 / 60;
      for (let k = 0; k < SUB; k++) {
        sim.impulse(HTL, 0, fL * dt / SUB, 0); sim.impulse(HTR, 0, fR * dt / SUB, 0);
        if (lo[0] != null) { sim.impulse(lo[0], 0, fL * dt / SUB, 0); sim.impulse(lo[1], 0, fR * dt / SUB, 0); }
        sim.step(dt / SUB, 1); clamp();
      }
      for (let i = 0; i < sim.n; i++) { sim.v[i*3] *= 0.9; sim.v[i*3+1] *= 0.9; sim.v[i*3+2] *= 0.9; }
    }
  };
  const share = lo[0] != null ? F / 4 : F / 2;
  const y = i => sim.p[i*3+1];
  reset(); run(0, 0, 3);
  const y0 = y(HTL); run(share, share, 4);
  const rise = y(HTL) - y0;
  reset(); run(0, 0, 3);
  const a0 = y(HTL), b0 = y(HTR); run(share, -share, 4);
  const span = Math.abs(def.nodes[HTL].p[2] - def.nodes[HTR].p[2]);
  const roll = Math.atan(((y(HTL) - a0) - (y(HTR) - b0)) / span) * D2R;
  const xr = S.tail.type === 'twinBoom' && P.BOOMS ? P.BOOMS.x0 : S.fuse.boxRear;
  const arm = def.nodes[HTL].p[0] - xr;
  const nFree = def.nodes.filter((n, i) => free.has(i)).length;
  const bm = def.nodes.filter(n => /^BM/.test(n.tag)).length;
  return { pct: 100 * rise / arm, roll, sub: SUB, nFree, bm, nodes: def.nodes.length, cl: (def.clusters || []).map(c => c.cls + ':' + (c.tag || '')).join(',') };
}
for (const f of process.argv.slice(2)) {
  const C = require(path.resolve(f));
  const tbSpec = () => { const s = JSON.parse(JSON.stringify(C.GEN_DEFAULT));
    s.tail.type = 'twinBoom'; s.tail.boomX = 1.25; s.tail.boomLen = 3.5; return s; };
  const R = C.GEN_RULES;
  const tb = statTail(C, C.buildGen(tbSpec()));
  const K0 = R.twinBoomK, T0 = R.twinBoomTube; R.twinBoomK = 1; R.twinBoomTube = 0;
  const soft = statTail(C, C.buildGen(tbSpec()));
  R.twinBoomK = K0; R.twinBoomTube = T0;
  const fm = r => r ? `rise ${r.pct.toFixed(3)} % roll ${r.roll.toFixed(3)} deg sub ${r.sub} free ${r.nFree} BM ${r.bm}/${r.nodes} [${r.cl}]` : 'null';
  console.log(path.basename(f));
  console.log('  tube : ' + fm(tb));
  console.log('  truss: ' + fm(soft));
  if (tb && soft) console.log(`  ratio rise ${(soft.pct / tb.pct).toFixed(2)}  roll ${(soft.roll / tb.roll).toFixed(2)}  (gate: >= 3 in either)  twinBoomK ${K0}`);
}
