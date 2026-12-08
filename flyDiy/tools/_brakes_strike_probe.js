// WS-240: when does the Cub strike its prop in the brakes gate's stops, and does stick-back (de +1) prevent it?
// node strike.js <flyDiy/tools>
'use strict';
const path = require('path');
const T = path.resolve(process.argv[2]);
const C = require(path.join(T, 'flight_core.js'));
require(path.join(T, 'pilot_trace.js')).loadPanel();
const DS = require(path.join(T, '_cage_design.js'));
const L = require(path.join(T, '_treecrash_lib.js'));
const A = DS.ARCHETYPES.find(x => x.key === 'cub'); const baked = JSON.stringify(DS.designBake(A.sel, A.over));
const spec = (b, ex) => { const S = JSON.parse(baked); if (b) S.gear.brakes = b; else delete S.gear.brakes; Object.assign(S.gear, ex || {}); return S; };
function run(def, sc, V0, ctl, label) {
  const { W, strip } = L.flatWorld(0); W.surface = () => sc;
  const s = C.makeSim(def, W); s.reset(0); if (s.stance) s.stance();
  C.placeAtAerodrome(s, Object.assign({}, strip, { elev: 0, spawnElev: 0 }));
  s.ctl.brake = 0; s.ctl.thr = 0;
  let firstStrike = null;
  for (let i = 0; i < 120; i++) { s.step(1 / 60); const d = s.damage(); if (d.propStrike && firstStrike == null) firstStrike = 'settle ' + i; }
  const xA = s.axes()[0], hx = -xA[0], hz = -xA[2], hl = Math.hypot(hx, hz), ux = hx / hl, uz = hz / hl;
  const cg = () => { let M = 0, x = 0, z = 0, vx = 0, vz = 0; for (let i = 0; i < s.n; i++) { const m = s.m[i]; M += m; x += s.p[i*3]*m; z += s.p[i*3+2]*m; vx += s.v[i*3]*m; vz += s.v[i*3+2]*m; } return { x: x/M, z: z/M, vx: vx/M, vz: vz/M }; };
  const c00 = cg();
  for (let i = 0; i < s.n; i++) { s.v[i*3] += ux * V0 - c00.vx; s.v[i*3+2] += uz * V0 - c00.vz; }
  const c0 = cg(); Object.assign(s.ctl, ctl);
  const pitch = () => { const x = s.axes()[0]; return Math.asin(Math.max(-1, Math.min(1, -x[1]))) * 180 / Math.PI; };
  const p0 = pitch(); let pmin = p0, pmax = p0, t = 0, vStrike = null;
  for (; t < 3600; t++) {
    s.step(1 / 60); const c = cg(), v = Math.hypot(c.vx, c.vz); const p = pitch(); if (p < pmin) pmin = p; if (p > pmax) pmax = p;
    const d = s.damage(); if (d.propStrike && firstStrike == null) { firstStrike = 't ' + (t / 60).toFixed(2) + ' s'; vStrike = v; }
    if (v < 0.3) break;
  }
  const c = cg(), d = s.damage();
  console.log(label.padEnd(34), 'dist', Math.hypot(c.x - c0.x, c.z - c0.z).toFixed(1), 'm', (t / 60).toFixed(1), 's  pitch0', p0.toFixed(1), 'min', pmin.toFixed(1), 'max', pmax.toFixed(1),
    ' strike', firstStrike || 'none', vStrike != null ? '@' + vStrike.toFixed(1) + ' m/s' : '', d.propAt ? JSON.stringify(d.propAt) : '');
}
const none = C.buildGen(spec(null)), drum = C.buildGen(spec('drum')), disc = C.buildGen(spec('disc')), dbl = C.buildGen(spec('double'));
run(none, 5, 20, { brake: 0 }, 'none free de0');
run(none, 5, 20, { brake: 0, de: 1 }, 'none free de+1');
run(none, 5, 20, { brake: 1 }, 'none brake de0');
run(none, 5, 20, { brake: 1, de: 1 }, 'none brake de+1');
run(drum, 5, 20, { brake: 1 }, 'drum brake de0');
run(drum, 5, 20, { brake: 1, de: 1 }, 'drum brake de+1');
run(disc, 5, 20, { brake: 1, de: 1 }, 'disc brake de+1');
run(dbl, 5, 20, { brake: 1, de: 1 }, 'double brake de+1');
run(dbl, 13, 20, { brake: 1, de: 1 }, 'double WET brake de+1');
run(disc, 5, 25, { brake: 1, de: 1 }, 'disc 25 brake de+1');
