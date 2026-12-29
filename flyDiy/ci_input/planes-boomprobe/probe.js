// planes-boomprobe-1 (WS-786, A0 29 Dec): the carbon Mosquito's boom, the shell's share and the truss's share, before and
// after HULL-B50 (4ab3c819d2: carbon lin x0.45, k x0.55, c x0.50). Reads only: the material row is swapped in memory.
// Each case: GATE DESIGNCHECK's own post test (200 N sideways at TPT/TPB, the cabin pinned ahead of boxRear), shell on and
// shell off (GEN_RULES.shellBoom 0 = the truss alone), plus the boom's mass, the shell's Kt and omega, and a free
// stability run (1200 substep frames from reset, every coordinate finite, the largest speed).
// Usage (from flyDiy/): node ci_input/planes-boomprobe/probe.js
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const C = require(path.join(ROOT, 'tools', 'flight_core.js'));
const BJ = require(path.join(ROOT, 'tools', '_bake_joined.js'));
BJ.loadPanel();
const rd = f => { const j = JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')); return j.spec || j; };
const mq = BJ.bakeJoined(rd('tools/fixtures/test_copies/mosquito_3.json')).spec;

const post = (def, dir) => {          // GATE DESIGNCHECK's post(), word for word
  const sim = C.makeSim(def, null); sim.reset(0); if (sim.trueBox) sim.trueBox();
  const xc = def.spec.fuse.boxRear, pin = [];
  def.nodes.forEach((n, i) => { if (n.p[0] < xc - 0.05) pin.push([i, sim.p[i*3], sim.p[i*3+1], sim.p[i*3+2]]); });
  const clamp = () => { for (const q of pin) { const i = q[0]*3; sim.p[i] = q[1]; sim.p[i+1] = q[2]; sim.p[i+2] = q[3]; sim.v[i] = sim.v[i+1] = sim.v[i+2] = 0; } };
  const ids = ['TPT', 'TPB'].map(t => def.nodes.findIndex(n => n.tag === t)), dt = 1 / 240, F = 200;
  const run = (load, n) => { for (let k = 0; k < n; k++) { if (load) for (const i of ids) sim.impulse(i, dir[0]*F/2*dt, dir[1]*F/2*dt, dir[2]*F/2*dt);
    sim.step(dt); clamp(); for (let i = 0; i < sim.n * 3; i++) sim.v[i] *= 0.98; } };
  run(false, 1200); const p0 = ids.map(i => [0, 1, 2].map(k => sim.p[i*3+k])); run(true, 2400);
  return ids.reduce((a, i, j) => a + [0, 1, 2].reduce((b, k) => b + (sim.p[i*3+k] - p0[j][k]) * dir[k], 0), 0) / 2;
};
const free = def => {                 // stability: the free aeroplane from reset, no load
  const sim = C.makeSim(def, null); sim.reset(0); let vmax = 0, fin = true;
  for (let k = 0; k < 1200; k++) { sim.step(1 / 240);
    for (let i = 0; i < sim.n * 3; i++) { if (!isFinite(sim.p[i]) || !isFinite(sim.v[i])) { fin = false; break; } }
    if (!fin) return { fin, at: k, vmax };
  }
  for (let i = 0; i < sim.n; i++) vmax = Math.max(vmax, Math.hypot(sim.v[i*3], sim.v[i*3+1], sim.v[i*3+2]));
  return { fin, at: -1, vmax };
};
const boomMass = def => { const xc = def.spec.fuse.boxRear; let m = 0; def.nodes.forEach(n => { if (n.p[0] >= xc - 0.05) m += n.m || 0; }); return m; };

const CB = C.GEN_MATERIALS.carbon, LIVE = JSON.parse(JSON.stringify({ lin: CB.lin, k: CB.k, c: CB.c }));
const PRE = { lin: { fus: 0.38, wing: 0.44, gear: 0.85 }, k: { fus: 1.21e6, wing: 3.60e6, gear: 1.55e5 }, c: { fus: 275, wing: 900, gear: 1866 } };
const CASES = [
  ['B50 (live): lin, k, c x0.45 / 0.55 / 0.50', LIVE],
  ['pre-B50: the 11 Oct row',                    PRE],
  ['B50 mass, pre-B50 k and c (the cure target)', { lin: LIVE.lin, k: PRE.k, c: PRE.c }],
  ['B50 mass, pre-B50 k, B50 c',                 { lin: LIVE.lin, k: PRE.k, c: LIVE.c }],
  ['pre-B50 mass, B50 k and c',                  { lin: PRE.lin, k: LIVE.k, c: LIVE.c }],
];
const keepShell = C.GEN_RULES.shellBoom;
console.log('planes-boomprobe-1: mosquito_3 (carbon fuselage), node ' + process.version);
for (const [name, row] of CASES) {
  CB.lin = JSON.parse(JSON.stringify(row.lin)); CB.k = JSON.parse(JSON.stringify(row.k)); CB.c = JSON.parse(JSON.stringify(row.c));
  let line = '== ' + name + '\n';
  try {
    C.GEN_RULES.shellBoom = keepShell;
    const dS = C.buildGen(mq), sh = (dS.clusters || []).find(c => c.cls === 'shell');
    const ref = sh ? 200 / sh.shell.Kt : NaN;
    const dShell = post(dS, [0, 0, 1]), stS = free(dS);
    C.GEN_RULES.shellBoom = 0;
    const dL = C.buildGen(mq), dLat = post(dL, [0, 0, 1]), stL = free(dL);
    C.GEN_RULES.shellBoom = keepShell;
    line += `   shell on : ${(dShell * 1000).toFixed(2)} mm  (drawn shell ${(ref * 1000).toFixed(2)} mm, ratio ${(dShell / ref).toFixed(2)}, gate band < 2.00)` +
            `  Kt ${sh ? sh.shell.Kt.toFixed(0) : '-'} N/m  omega ${sh ? sh.omega.toFixed(0) : '-'} rad/s  boom mass ${boomMass(dS).toFixed(2)} kg` +
            `  free run ${stS.fin ? 'finite, vmax ' + stS.vmax.toFixed(3) + ' m/s' : 'NaN at frame ' + stS.at}\n`;
    line += `   truss    : ${(dLat * 1000).toFixed(2)} mm  boom mass ${boomMass(dL).toFixed(2)} kg  free run ${stL.fin ? 'finite, vmax ' + stL.vmax.toFixed(3) + ' m/s' : 'NaN at frame ' + stL.at}\n`;
    if (isFinite(dShell) && isFinite(dLat) && dShell > 0 && dLat > 0) {
      const kS = 200 / dShell, kL = 200 / dLat;
      line += `   stiffness: total ${kS.toFixed(0)} N/m = truss ${kL.toFixed(0)} + shell's share ${(kS - kL).toFixed(0)} (the shell's own Kt ${sh ? sh.shell.Kt.toFixed(0) : '-'})\n`;
    }
  } catch (e) { line += '   ERROR ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e) + '\n'; }
  process.stdout.write(line);
}
CB.lin = LIVE.lin; CB.k = LIVE.k; CB.c = LIVE.c; C.GEN_RULES.shellBoom = keepShell;
console.log('DONE');
