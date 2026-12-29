// deform-clampread-1 (WS-786, A0 29 Dec, via Planes): WOULD A PER-MEMBER CLAMP BITE THE BOOM? Reads only: the carbon
// row is swapped in memory (as planes-boomprobe-1), nothing in the sources changes.
// The step a build flies is set by its springs (62_gen_aero genSubstepsTrue: N = max over members of omega / (60 * 0.45),
// at dry mass, floor 24, cap 200), then G610's flight box softens WING springs only (kTrue kept for the gates). So a
// stiffer carbon row costs SUBSTEPS (step time) unless the members past the line are softened in flight, G610's way.
// This asks, per card, for the live HULL-B50 row and the CURE row (B50 mass, pre-B50 k and c):
//   - the substeps the build flies (substeps) and its true step (substepsTrue), and the beams G610 softened, by class
//   - AT THE LIVE ROW'S FLYING STEP (no step cost): every member of the cure build past omega dt 0.45 (with its TRUE k)
//     = the members a per-member clamp would soften, by class, how many on the BOOM (both ends aft of boxRear - 0.05),
//     the worst 15 with their nodes' tags, and the softest the clamp would leave each (k_clamp / k_true, G610's floor
//     0.25); the network's margin with the clamp applied (genNetEig, G580 / G610's <= 3.0), and with nothing clamped
//   - GATE DESIGNCHECK's boom post (Mosquito only), true box, as the gate reads it
//   - a free run AT THE GAME'S STEP (sim.step(1/60), 600 frames, as built, no trueBox): finite, the largest speed, ms a step
// Usage (from flyDiy/, after tools/build.js): node ci_input/deform-clampread/probe.js
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const C = require(path.join(ROOT, 'tools', 'flight_core.js'));
const BJ = require(path.join(ROOT, 'tools', '_bake_joined.js'));
const LB = require(path.join(ROOT, 'tools', '_load_build.js'));
BJ.loadPanel();
const rd = f => { const j = JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')); return j.spec || j; };
const CARDS = [
  ['mosquito_3 (planes-boomprobe-1\'s path)', () => BJ.bakeJoined(rd('tools/fixtures/test_copies/mosquito_3.json')).spec, true],
  ['Super Petrel (the validated build, loadValidated petrel)', () => LB.loadValidated('petrel').spec, false],
];
const WDT = 0.45, NETMAX = 3.0, KMIN = C.GEN_BOX_KMIN != null ? C.GEN_BOX_KMIN : 0.25;
const CB = C.GEN_MATERIALS.carbon, LIVE = JSON.parse(JSON.stringify({ lin: CB.lin, k: CB.k, c: CB.c }));
const PRE = { lin: { fus: 0.38, wing: 0.44, gear: 0.85 }, k: { fus: 1.21e6, wing: 3.60e6, gear: 1.55e5 }, c: { fus: 275, wing: 900, gear: 1866 } };
const ROWS = [['LIVE (B50)', LIVE], ['CURE (B50 mass, pre-B50 k and c)', { lin: LIVE.lin, k: PRE.k, c: PRE.c }]];
const setRow = r => { CB.lin = JSON.parse(JSON.stringify(r.lin)); CB.k = JSON.parse(JSON.stringify(r.k)); CB.c = JSON.parse(JSON.stringify(r.c)); };
const f3 = x => (x == null || !isFinite(x)) ? String(x) : x.toFixed(3);

const dryOf = nodes => i => ((nodes[i].mFuel || nodes[i].mWater) ? Math.max(0.5, nodes[i].m - (nodes[i].mFuel || 0) - (nodes[i].mWater || 0)) : nodes[i].m);
const kT = b => (b.kTrue != null ? b.kTrue : b.k), cT = b => (b.cTrue != null ? b.cTrue : b.c);
const tagOf = (def, i) => def.nodes[i].tag || ('#' + i);
const rigidFloat = (nodes, clusters) => {   // G790's network (62_gen_aero genRigidFloatOf): members inside one rigid float cluster left out
  const tag = new Int32Array(nodes.length); let t = 0;
  for (const Cl of clusters || []) if (Cl && Cl.cls === 'float' && !(Cl.omega > 0) && Cl.nodes) { t++; for (const i of Cl.nodes) tag[i] = t; }
  return t ? b => tag[b.a] !== 0 && tag[b.a] === tag[b.b] : null;
};

function post(def, dir) {                  // GATE DESIGNCHECK's post(), word for word (as planes-boomprobe-1)
  const sim = C.makeSim(def, null); sim.reset(0); if (sim.trueBox) sim.trueBox();
  const xc = def.spec.fuse.boxRear, pin = [];
  def.nodes.forEach((n, i) => { if (n.p[0] < xc - 0.05) pin.push([i, sim.p[i*3], sim.p[i*3+1], sim.p[i*3+2]]); });
  const clamp = () => { for (const q of pin) { const i = q[0]*3; sim.p[i] = q[1]; sim.p[i+1] = q[2]; sim.p[i+2] = q[3]; sim.v[i] = sim.v[i+1] = sim.v[i+2] = 0; } };
  const ids = ['TPT', 'TPB'].map(t => def.nodes.findIndex(n => n.tag === t)), dt = 1 / 240, F = 200;
  if (ids.some(i => i < 0)) return NaN;
  const run = (load, n) => { for (let k = 0; k < n; k++) { if (load) for (const i of ids) sim.impulse(i, dir[0]*F/2*dt, dir[1]*F/2*dt, dir[2]*F/2*dt);
    sim.step(dt); clamp(); for (let i = 0; i < sim.n * 3; i++) sim.v[i] *= 0.98; } };
  run(false, 1200); const p0 = ids.map(i => [0, 1, 2].map(k => sim.p[i*3+k])); run(true, 2400);
  return ids.reduce((a, i, j) => a + [0, 1, 2].reduce((b, k) => b + (sim.p[i*3+k] - p0[j][k]) * dir[k], 0), 0) / 2;
}
function freeGame(def) {                   // the game's step: 1/60 a frame at the build's own substeps, as built
  const sim = C.makeSim(def, null); sim.reset(0);
  const t0 = process.hrtime.bigint();
  for (let k = 0; k < 600; k++) { sim.step(1 / 60);
    for (let i = 0; i < sim.n * 3; i++) if (!isFinite(sim.p[i]) || !isFinite(sim.v[i])) return { fin: false, at: k };
  }
  const ms = Number(process.hrtime.bigint() - t0) / 1e6 / 600;
  let vmax = 0; for (let i = 0; i < sim.n; i++) vmax = Math.max(vmax, Math.hypot(sim.v[i*3], sim.v[i*3+1], sim.v[i*3+2]));
  return { fin: true, at: -1, vmax, ms };
}

console.log('deform-clampread-1 (WS-786): node ' + process.version + ', omega dt line ' + WDT + ', network line ' + NETMAX + ', k floor ' + KMIN);
for (const [label, load, isMq] of CARDS) {
  let spec;
  try { spec = load(); } catch (e) { console.log('== ' + label + '\n   LOAD ERROR ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e)); continue; }
  console.log('== ' + label);
  let Nlive = null;
  for (const [rname, row] of ROWS) {
    setRow(row);
    try {
      const def = C.buildGen(JSON.parse(JSON.stringify(spec)));
      const Np = def.params.substeps, Nt = def.params.substepsTrue || Np;
      if (Nlive == null) Nlive = Np;
      const soft = {}; for (const b of def.beams) if (b.kTrue != null) soft[b.cls || '?'] = (soft[b.cls || '?'] || 0) + 1;
      console.log('  -- ' + rname + ': flies ' + Np + ' substeps, true step ' + Nt + ', G610 softened ' + JSON.stringify(soft) + ', beams ' + def.beams.length + ', nodes ' + def.nodes.length);
      // the clamp at the LIVE row's flying step
      const N = Nlive, dt = 1 / (60 * N), dry = dryOf(def.nodes), inv = b => 1 / dry(b.a) + 1 / dry(b.b);
      const hull = rigidFloat(def.nodes, def.clusters), net = hull ? def.beams.filter(b => !hull(b)) : def.beams;
      const xc = def.spec && def.spec.fuse && def.spec.fuse.boxRear != null ? def.spec.fuse.boxRear : null;
      const boom = b => xc != null && def.nodes[b.a].p[0] >= xc - 0.05 && def.nodes[b.b].p[0] >= xc - 0.05;
      const wLim = WDT / dt;
      const over = [];
      for (const b of net) { const w = Math.sqrt(kT(b) * inv(b)); if (w > wLim) over.push({ b, wdt: w * dt, kc: wLim * wLim / inv(b) / kT(b) }); }
      const byCls = {}, boomN = { n: 0, cls: {} };
      for (const o of over) { const c = o.b.cls || '?'; byCls[c] = (byCls[c] || 0) + 1; if (boom(o.b)) { boomN.n++; boomN.cls[c] = (boomN.cls[c] || 0) + 1; } }
      const kfClamp = b => Math.min(kT(b), wLim * wLim / inv(b)), cfClamp = b => (hull && hull(b) ? cT(b) : Math.min(cT(b) * Math.sqrt(kfClamp(b) / kT(b)), 0.65 / dt / inv(b)));
      const margin = (kf, cf) => C.genNetEig(def.nodes, net, kf, dry) * dt * dt + 2 * C.genNetEig(def.nodes, net, cf, dry) * dt;
      const mTrue = margin(kT, cT), mClamp = margin(kfClamp, cfClamp), mFly = margin(b => b.k, b => b.c);
      const minKc = over.reduce((a, o) => Math.min(a, o.kc), 1);
      console.log('     AT THE LIVE STEP ' + N + ' (dt ' + dt.toExponential(3) + ' s): members past omega dt ' + WDT + ' with their true k: ' + over.length +
        ' ' + JSON.stringify(byCls) + '; on the BOOM (aft of boxRear ' + (xc != null ? xc.toFixed(3) : '-') + '): ' + boomN.n + ' ' + JSON.stringify(boomN.cls) +
        '; the softest the clamp leaves: k x' + f3(minKc) + (minKc < KMIN ? ' (UNDER the floor ' + KMIN + ')' : '') +
        '; network margin: as built ' + f3(mFly) + ', true k ' + f3(mTrue) + ', clamped ' + f3(mClamp) + ' (holds <= ' + NETMAX + ': ' + (mClamp <= NETMAX ? 'YES' : 'NO') + ')');
      over.sort((x, y) => y.wdt - x.wdt);
      for (const o of over.slice(0, 15)) console.log('       ' + tagOf(def, o.b.a) + '-' + tagOf(def, o.b.b) + '  cls ' + (o.b.cls || '?') + (boom(o.b) ? '  BOOM' : '') +
        '  omega dt ' + f3(o.wdt) + '  k_true ' + kT(o.b).toFixed(0) + '  clamp k x' + f3(o.kc));
      if (isMq) { const d = post(def, [0, 0, 1]); const sh = (def.clusters || []).find(c => c.cls === 'shell'); const ref = sh ? 200 / sh.shell.Kt : NaN;
        console.log('     DESIGNCHECK boom post (true box): ' + f3(d * 1000) + ' mm, drawn shell ' + f3(ref * 1000) + ' mm, ratio ' + f3(d / ref) + ' (band < 2.00)'); }
      const fr = freeGame(def);
      console.log('     free run at the game step (1/60, ' + Np + ' substeps, 600 frames): ' + (fr.fin ? 'finite, vmax ' + f3(fr.vmax) + ' m/s, ' + f3(fr.ms) + ' ms a step (this worker)' : 'NaN at frame ' + fr.at));
    } catch (e) { console.log('     ERROR ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e)); }
  }
}
setRow(LIVE);
console.log('DONE');
