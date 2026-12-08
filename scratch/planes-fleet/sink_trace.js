// node sink_trace.js <flyDiy/tools dir> [build] : WS-174 - the wreck's sinking flag over time (when it breaks, and why)
const path = require('path'), T = process.argv[2], B = process.argv[3] || 'cub';
const O = require(path.join(T, 'ditch_osc.js'));
let prev = null, over = null, last = -1;
const r = O.run(B, { V: 28, sink: 3, gap: 0.3, thr: 0, damage: 1, secs: 40, each: (sim, t) => {
  const D = sim.damage();
  if (over == null && D.over) over = t;
  const st = (D.over ? 'O' : '-') + (D.sinking ? 'S' : '-') + (D.sunk != null ? 'X' : '-');
  if (st !== prev || t - last >= 2) {
    const c = sim.cgPos();
    console.log(`t ${t.toFixed(2)} ${st} cg.y ${c[1].toFixed(2)} deep ${D.deep == null ? '-' : (+D.deep).toFixed(3)} deepAt ${D.deepAt == null ? '-' : (+D.deepAt).toFixed(2)} rest ${D.rest == null ? '-' : (+D.rest).toFixed(2)} keys ${prev == null ? Object.keys(D).join(',') : ''}`);
    prev = st; last = t;
  }
} });
console.log('finite', r.finite, 'crashed', r.sim.damage().crashed, 'over', over);
