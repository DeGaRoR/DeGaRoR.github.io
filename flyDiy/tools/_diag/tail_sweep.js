// tail_sweep.js <flyDiy tree> [n,n,...] - WS-329 (A0 13 Dec): every card whose tail is billed at a stressed-skin row's
// tail.section (glass / carbon / alloy, 0.10), each through its hardest normal flown cases with the running peak read
// per frame on its TAIL members (cls 'tail'; the 'fitting' seams apart):
//   pull  - the certificate's own limit pull-up (genCertFlown: 2.6 Vs, to the limit load factor, GEN_CERT_HOOK per frame)
//   elev  - full elevator at V_A, 0.3 s up, 0.3 s down, 1 s neutral (GEN_CERT.ctlFlown's pattern, written here)
// Per case: peak tail load / strength (fittings and all tail), the largest frame-to-frame swing and how many frames swing
// over 0.15 (a ring: the LS4 on the line swung 0.4-0.7 a frame at ~7 Hz). Prints one line per card + a JSON.
'use strict';
const fs = require('fs'), path = require('path');
const FD = path.resolve(process.argv[2]), TD = path.join(FD, 'tools');
{ const T = TD, src = fs.readFileSync(path.join(TD, 'arch_fly.js'), 'utf8');
  eval(src.slice(src.indexOf('function loadPanel()'), src.indexOf('loadPanel();')).replace(/__dirname/g, JSON.stringify(TD)).replace('function loadPanel()', 'global.loadPanel = function ()')); global.loadPanel(); }
const C = require(path.join(TD, 'flight_core.js')), LB = require(path.join(TD, '_load_build.js'));
const LISTS = JSON.parse(fs.readFileSync(path.join(FD, 'builds/lists/plane_lists.json'), 'utf8')).planes;
const DS = require(path.join(TD, '_cage_design.js'));
const sel = process.argv[3] ? process.argv[3].split(',') : null, only = sel ? new Set(sel) : null;
const rows = LISTS.filter(p => p.file && !p.deleted && !p.shape && !p.stock && !p.gen && (!only || only.has(String(p.n))))
  .concat(DS.ARCHETYPES.filter(a => !only || only.has(a.key)).map(a => ({ n: a.key, name: a.name, arch: a })));
const out = [];
function track(def) {
  const tail = [], fit = [];
  def.beams.forEach((b, i) => { if (b.cls === 'tail') { tail.push(i); if (b.seam === 'fitting') fit.push(i); } });
  const T = { tail, fit, max: 0, maxFit: 0, at: -1, swing: 0, nSwing: 0, prev: null, f: 0 };
  T.frame = sim => {
    const P = sim.damagePeak(); if (!P) return;
    let m = 0, mf = 0;
    for (const i of tail) { const v = Math.max(P.t[i] || 0, P.c[i] || 0); if (v > m) m = v; }
    for (const i of fit) { const v = Math.max(P.t[i] || 0, P.c[i] || 0); if (v > mf) mf = v; }
    if (m > T.max) { T.max = m; T.at = T.f; } if (mf > T.maxFit) T.maxFit = mf;
    if (T.prev != null) { const d = Math.abs(m - T.prev); if (d > T.swing) T.swing = d; if (d > 0.15) T.nSwing++; }
    T.prev = m; T.f++; P.t.fill(0); P.c.fill(0);
  };
  return T;
}
const r2 = x => +(+x).toFixed(2);
for (const p of rows) {
  const rec = { n: p.n, name: p.name, file: p.file };
  try {
    let def;
    if (p.arch) { const s0 = DS.designBake(p.arch.sel, p.arch.over); def = C.buildGen(C.genMigrateSpec(LB.gameSpecFull({ v: s0.v, birth: 1, spec: s0 }).spec)); }
    else { const raw = JSON.parse(fs.readFileSync(path.join(FD, p.file), 'utf8')); def = C.buildGen(C.genMigrateSpec(LB.gameSpecFull(raw).spec)); }
    const S = def.spec || {}, M = S.tail === undefined && !S.wings ? null : C.genSurfMaterial(S, 'stab');
    rec.stab = M ? (M.shop || '?') + '/' + ((M.phys && M.phys.key) || M.key || '') : null;
    rec.tailSec = M && M.tail ? M.tail.section : null;
    if (!(M && M.tail && M.tail.section != null)) { rec.skip = 'not a stressed-skin tail row'; out.push(rec); console.log(p.n + ' ' + p.name + ': skip (' + rec.stab + ')'); continue; }
    const t0 = def.beams.findIndex(b => b.cls === 'tail');
    rec.tailA = t0 >= 0 ? r2(def.beams[t0].A * 1e6) : null; rec.mass = r2(def.mass || 0);
    // pull
    { const T = track(def); C.GEN_CERT_HOOK.frame = (nm, f, sim) => T.frame(sim);
      const R = C.genCertFlown(def); C.GEN_CERT_HOOK.frame = null;
      rec.pull = { nz: r2(R.nz), reached: R.reached, tail: r2(T.max), fit: r2(T.maxFit), swing: r2(T.swing), nSwing: T.nSwing, frames: T.f }; }
    // elev at V_A
    { const d2 = Object.assign({}, def, { cert: null, params: Object.assign({}, def.params, { damage: true, damageProbe: true }) });
      const sim = C.makeSim(d2, null); sim.reset(0); if (sim.setAtmos) sim.setAtmos(null, 400);
      const V = C.genCertSpeeds(def).VA;
      for (let i = 0; i < sim.n; i++) { sim.p[i * 3 + 1] += 400; sim.v[i * 3] = -V; sim.v[i * 3 + 1] = 0; sim.v[i * 3 + 2] = 0; }
      sim.ctl.thr = 1; for (let f = 0; f < 60; f++) sim.step(1 / 60);
      const P0 = sim.damagePeak(); P0.t.fill(0); P0.c.fill(0);
      const T = track(def);
      for (let f = 0; f < 96; f++) { sim.ctl.thr = 0; sim.ctl.de = f < 18 ? 1 : f < 36 ? -1 : 0; sim.step(1 / 60); T.frame(sim); }
      rec.elev = { VA: r2(V), tail: r2(T.max), fit: r2(T.maxFit), swing: r2(T.swing), nSwing: T.nSwing, bad: !!sim.stats().bad }; }
    const worst = Math.max(rec.pull.tail, rec.elev.tail), ring = rec.pull.nSwing + rec.elev.nSwing;
    rec.flag = worst > 0.8 || ring > 0;
    console.log(p.n + ' ' + p.name + ' [' + rec.stab + ', tail A ' + rec.tailA + ' mm2]: pull ' + rec.pull.nz + ' g tail ' + rec.pull.tail + ' fit ' + rec.pull.fit + ' swing ' + rec.pull.swing + ' (' + rec.pull.nSwing + ')' +
      '; elev@VA ' + rec.elev.VA + ' tail ' + rec.elev.tail + ' fit ' + rec.elev.fit + ' swing ' + rec.elev.swing + ' (' + rec.elev.nSwing + ')' + (rec.flag ? '  <-- FLAG' : ''));
  } catch (e) { rec.error = String(e && e.message || e); console.log(p.n + ' ' + p.name + ': ERROR ' + rec.error); }
  out.push(rec);
}
fs.writeFileSync(path.join(__dirname, 'tail_sweep' + (only ? '_' + [...only].join('-').slice(0, 40) : '') + '.json'), JSON.stringify(out, null, 1));
const st = out.filter(r => r.tailSec != null), fl = st.filter(r => r.flag);
console.log('SWEEP: ' + out.length + ' cards, ' + st.length + ' stressed-skin tails, ' + fl.length + ' flagged: ' + fl.map(r => r.n + ' ' + r.name).join('; '));
