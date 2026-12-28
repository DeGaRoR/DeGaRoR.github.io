// REDS (28 Dec): node -r this - counts every sim.step(dt) of every makeSim the core hands out, and at exit prints the simulated
// seconds, the steps and the wall time: ms of wall per simulated second. Reads only (the step itself is called unchanged).
const M = require('module'), o = M.prototype.require; let simS = 0, steps = 0; const t0 = Date.now();
M.prototype.require = function (id) { const r = o.apply(this, arguments);
  if (r && typeof r.makeSim === 'function' && !r.__simclock) { r.__simclock = 1; const mk = r.makeSim;
    r.makeSim = function () { const s = mk.apply(this, arguments);
      if (s && typeof s.step === 'function') { const st = s.step; s.step = function (dt) { steps++; simS += (+dt || 0); return st.apply(this, arguments); }; }
      return s; }; }
  return r; };
process.on('exit', () => { const w = Date.now() - t0; console.log('SIMCLOCK sim ' + simS.toFixed(1) + ' s, ' + steps + ' steps, wall ' + (w / 1000).toFixed(1) + ' s, ' + (simS > 0 ? (w / simS).toFixed(2) : '?') + ' ms per simulated second'); });
