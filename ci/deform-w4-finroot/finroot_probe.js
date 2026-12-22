// ci/deform-w4-finroot/finroot_probe.js - a node PROBE (no gate) on master 8dec759d6. Run from flyDiy/ (built):
//   node <path>/finroot_probe.js drops <file> [<file> ...]      (1) where the fin-root load comes from in the drops
//   node <path>/finroot_probe.js storm <file> <run>              (2) the parked aeroplane in a side wind (run: r25 r35 g18 g43 g60 gale)
// The core: tools/flight_core.js as tools/_treecrash_lib.js loads it (L.core()), unchanged. Nothing on disk is changed.
// THE FIN ROOT and THE BELLY: fleetroot's rules unchanged (ci/deform-w4-fleetroot/fleetroot_probe.js header): root ties =
// members from a VF/VR/VX node on the fin's row 0 (y within 1 mm of the lowest VF node, this fin's z) to a node not tagged
// VF/VR/VX/FIN/HF/HR/HB/HTL/HTR; belly = members with both ends tagged S1BL/S1BR/S2BL/S2BR.
// (1) THE DROPS: genCertDrop (66_gen_cert.js 722) called as genCertifySteps calls it (1144-1160: sink = 10 ft/s, the
//   case's attitude object, Vso = params.gen.VsFlap || Vs || 25, xw = GEN_CERT.gearDrop.xwind Vso, frames = GEN_CERT.win
//   water/wheels, world null as fleetroot's genCertify(def) had it), each member's peak force (t: tension, c: compression)
//   over its OWN cap (fu / fc0 of a damage-on sim with cert null). Three ways:
//   (a) as is; (b) the fin's and the stab's nodes (tags VF VR VX FIN HF HR HB HTL HTR) at MASS_K x their mass (the inertia
//   taken down in steps, MASS_KS below - at 0.3 x and under the sim went NaN on its first substep in a trial, so ~0 is read
//   off the trend; a run whose nz stayed 0 is marked INVALID); (c) the tail wheel's ground contact removed: def.refs.tw
//   (and a second tail wheel tagged TW) given r = -2 m (its contact plane 2 m under the ground, 30_solver reset rC), the
//   settle and the drop then flown on the mains (and whatever else touches).
// (2) THE STORM: tools/_treecrash_lib.js flatWorld(300) (the gates' flat world), the def with damage on and its own
//   certificate (genCertify(def), world null) attached as def.cert (what the gates' certOf does); makeSim, reset, stance,
//   placeAtAerodrome on HOME at 300 m, 2 s settle in calm with ctl.brake = 1; then the wind through world.wind(x, y, z, t)
//   (30_solver reads it per strip / body blob with its own sim time): FROM the right (90 deg off the nose), uniform:
//   r25: 0 -> 25 m/s over 1 s, held 10 s;  r35: the same to 35 m/s;  g18 / g43 / g60: 0 -> 25 m/s over 1 s, then
//   25 + 10 sin(2 pi f t') m/s for 10 s, f = 1.8 / 4.3 / 6.0 Hz;  gale: the climate's own field (09_climate CLIMATE.make,
//   setWind - _dmg_wind_lib.gustField's way) for the weather day 'equinox-gale' at its front (07c_weather_days.js: 18 kt at
//   11:00 x the storm's windK 1.8 = 32.4 kt = 16.7 m/s mean, gust 0.32 x gustK 1.7 = 0.544), from the right, 11 s.
//   Per substep: each root tie's force (k (L - L0), as _dmg_wind_lib) over the live caps (sim.damageCaps FY / FC: the
//   certificate's); the fin cut's peaks from sim.clusterCuts() (pk, pkB: the bending's share of Mu, pkT); sim.damage().
'use strict';
const path = require('path'), fs = require('fs');
const ROOT = process.cwd(), T = path.join(ROOT, 'tools');
const LB = require(path.join(T, '_load_build.js'));
const L = require(path.join(T, '_treecrash_lib.js'));
const C = L.core();
const MASS_KS = (process.env.MASS_KS || '0.7,0.5,0.4').split(',').map(Number);   // (b)'s factors: at 0.3 and under the drop sim's first step went NaN (a trial on the Cub, node 96, t 0.017 s), so the inertia is taken out in steps and the trend read
const FINT = /^(VF|VR|VX)$/, NOTFUS = /^(VF|VR|VX|FIN|HF|HR|HB|HTL|HTR)$/, BELLY = /^S[12]B[LR]$/, EMPT = /^(VF|VR|VX|FIN|HF|HR|HB|HTL|HTR)$/;
const f = (x, n = 3) => (x == null || !isFinite(x)) ? String(x) : (+x).toFixed(n);
const loadDef = file => { const lb = LB.loadBuild(file); return { def: C.buildGen(C.genMigrateSpec(lb.spec)), name: lb.name }; };
const tagOf = (def, b) => b.a + '(' + (def.nodes[b.a].tag || '-') + ')-' + b.b + '(' + (def.nodes[b.b].tag || '-') + ')';
function rootTies(def) {
  const nd = def.nodes, tg = j => nd[j].tag || '-', fins = {};
  nd.forEach((x, j) => { if (tg(j) === 'VF') { const z = Math.round(x.p[2] * 100) / 100; (fins[z] = fins[z] || []).push(j); } });
  const ties = [];
  for (const [z, list] of Object.entries(fins)) {
    const y0 = Math.min(...list.map(j => nd[j].p[1])), zf = +z;
    const row0 = nd.map((x, j) => j).filter(j => FINT.test(tg(j)) && Math.abs(nd[j].p[1] - y0) < 1e-3 && Math.abs(nd[j].p[2] - zf) < 0.6);
    def.beams.forEach((b, bi) => { const ra = row0.includes(b.a), rb = row0.includes(b.b); if (ra === rb) return; if (NOTFUS.test(tg(ra ? b.b : b.a))) return; ties.push(bi); });
  }
  return ties;
}
const bellyOf = def => def.beams.map((b, bi) => bi).filter(bi => BELLY.test(def.nodes[def.beams[bi].a].tag || '') && BELLY.test(def.nodes[def.beams[bi].b].tag || ''));
function ownCaps(def) { const S = C.makeSim(Object.assign({}, def, { cert: null, params: Object.assign({}, def.params, { damage: true }) }), null); S.reset(0); return { fu: S.beams.map(b => b.fu), fc: S.beams.map(b => b.fc0) }; }
const MODE = process.argv[2];
if (MODE === 'drops') {
  for (const file of process.argv.slice(3)) {
    const { def, name } = loadDef(file);
    const ties = rootTies(def), belly = bellyOf(def), cap = ownCaps(def);
    const g = (def.params && def.params.gen) || {}, Vso = g.VsFlap || g.Vs || 25, GC = C.GEN_CERT, FLt = !!(def.parts && def.parts.floats);
    const tw = def.refs && def.refs.tw != null && def.refs.tw >= 0 ? def.refs.tw : -1;
    const xm = def.refs.mains && def.refs.mains.length ? def.refs.mains.reduce((a, i) => a + def.nodes[i].p[0], 0) / def.refs.mains.length : 0;
    const trike = tw >= 0 && def.nodes[tw].p[0] < xm, xw = GC.gearDrop.xwind * Vso, sink = GC.dropCap ? 10 * 0.3048 : C.genCertSink(def);
    const CASES = FLt ? { dropOne: { roll: GC.gearDrop.roll, fwd: Vso }, dropDriftL: { pitch: GC.gearDrop.stepPitch, fwd: Vso, lat: -xw } }
                      : Object.assign(trike ? {} : { dropLevel: { level: true, fwd: Vso } }, { dropOne: { roll: GC.gearDrop.roll, fwd: Vso } });
    const frames = FLt ? GC.win.water : GC.win.wheels;
    console.log('\n######## ' + file + ' (' + name + '): nodes ' + def.nodes.length + ' beams ' + def.beams.length + '; ' + ties.length + ' fin root ties, ' + belly.length + ' belly members; tail wheel node ' + (tw >= 0 ? tw + '(' + def.nodes[tw].tag + ')' : 'none') + (FLt ? ' (floats)' : '') + (trike ? ' (tricycle)' : '') + '; Vso ' + f(Vso, 2) + ' sink ' + f(sink, 3) + ' frames ' + frames + '; cases ' + Object.keys(CASES).join(' '));
    const share = (r, bi) => Math.max(r.t[bi] > 0 ? r.t[bi] / cap.fu[bi] : 0, r.c[bi] > 0 ? r.c[bi] / cap.fc[bi] : 0);
    const variant = (lab) => {
      const d2 = Object.assign({}, def, { nodes: def.nodes.map(x => Object.assign({}, x, { p: x.p.slice() })) });
      if (lab[0] === 'b') { const K = +lab.slice(1); d2.nodes.forEach(x => { if (EMPT.test(x.tag || '')) x.m *= K; }); }
      if (lab === 'c') { const tws = d2.nodes.map((x, j) => j).filter(j => j === tw || (d2.nodes[j].tag || '') === 'TW'); if (!tws.length) return null; tws.forEach(j => { d2.nodes[j].r = -2; }); }
      return d2;
    };
    let mFin = 0, mAll = 0; def.nodes.forEach(x => { mAll += x.m; if (EMPT.test(x.tag || '')) mFin += x.m; });
    console.log('mass: fin + stab nodes ' + f(mFin, 2) + ' kg of ' + f(mAll, 2) + ' kg; (b) multiplies them by ' + MASS_KS.join(' / '));
    for (const lab of ['a'].concat(MASS_KS.map(k => 'b' + k), ['c'])) {
      const d2 = variant(lab); if (!d2) { console.log('(' + lab + ') not run: no tail wheel node'); continue; }
      let settled = null, err = null;
      try { settled = C.genCertSettled(d2, null); } catch (e) { err = e; }
      for (const [nm, o] of Object.entries(CASES)) {
        let r; try { r = C.genCertDrop(d2, sink, null, o, settled, frames); } catch (e) { console.log('(' + lab + ') ' + nm + ': ERROR ' + (e.message || e)); continue; }
        const rows = ties.map(bi => ({ bi, s: share(r, bi), F: (r.t[bi] >= r.c[bi] ? r.t[bi] : -r.c[bi]) })).sort((x, y) => y.s - x.s);
        let bm = 0, bb = -1; for (const bi of belly) { const s = share(r, bi); if (s > bm) { bm = s; bb = bi; } }
        let fin = true; for (let q = 0; q < r.t.length; q++) if (!isFinite(r.t[q]) || !isFinite(r.c[q])) { fin = false; break; }
        console.log('(' + lab + ') ' + nm + ': nz ' + f(r.nz, 2) + (fin ? '' : ' NON-FINITE') + (r.nz > 0 ? '' : ' INVALID (the sim faulted: nz never read)') + ' | fin root top 4: ' + rows.slice(0, 4).map(x => 'beam ' + x.bi + ' ' + tagOf(def, def.beams[x.bi]) + ' ' + f(x.F / 1000, 3) + ' kN share ' + f(x.s, 4)).join('; ') + ' | belly max ' + f(bm, 4) + (bb >= 0 ? ' (' + tagOf(def, def.beams[bb]) + ')' : ''));
      }
    }
  }
  console.log('PROBE-END');
} else if (MODE === 'storm') {
  const file = process.argv[3], run = process.argv[4];
  const { def: d0, name } = loadDef(file);
  const t0c = Date.now(); const cert = C.genCertify(d0, { world: null }); const certMs = Date.now() - t0c;
  const def = Object.assign({}, d0, { cert, params: Object.assign({}, d0.params, { damage: true }) });
  const ties = rootTies(d0);
  const { W, strip } = L.flatWorld(300);
  const fx = Math.cos(strip.hdg), fz = Math.sin(strip.hdg), rx = -fz, rz = fx;   // the nose's way and its right (as _dmg_wind_lib)
  let tW = null, gale = null;
  if (run === 'gale') { const K = C.CLIMATE.make({ terrainH: () => 300, bounds: { x0: -2e4, z0: -2e4, x1: 2e4, z1: 2e4 } });
    const U = 16.7, k = Math.pow(1.48 / 10, C.CLIMATE.WIND_ALPHA); K.setWind({ base: [-U * rx / k, 0, -U * rz / k], gust: 0.544, refH: 10 }); gale = K.wind; }
  const sched = t => { if (t < 0) return 0;
    if (run === 'r25') return 25 * Math.min(1, t); if (run === 'r35') return 35 * Math.min(1, t);
    const fq = run === 'g18' ? 1.8 : run === 'g43' ? 4.3 : 6.0; return t < 1 ? 25 * t : 25 + 10 * Math.sin(2 * Math.PI * fq * (t - 1)); };
  let wMax = 0;
  W.wind = (x, y, z, t) => { if (tW === null) return [0, 0, 0]; if (gale) { const w = gale(x, y, z, t); return w; } const U = sched(t - tW); return [-U * rx, 0, -U * rz]; };
  const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
  C.placeAtAerodrome(sim, Object.assign({}, strip, { elev: 300, spawnElev: 300 }));
  sim.ctl.brake = 1; sim.ctl.thr = 0;
  for (let k = 0; k < 120; k++) sim.step(1 / 60);
  const caps = sim.damageCaps(); const P = sim.damagePeak(); if (P) { P.t.fill(0); P.c.fill(0); if (P.cl) P.cl.fill(0); if (P.tw) P.tw.fill(0); }
  const D0 = sim.damage(); console.log('storm ' + run + ' on ' + file + ' (' + name + '): cert ' + certMs + ' ms limit ' + cert.limit + '; settled 2 s calm, brake 1: yields ' + D0.yields + ' breaks ' + D0.breaks + '; ' + ties.length + ' root ties; sim.t at the wind\'s start ' + f(sim.t, 3));
  tW = sim.t; const cW = sim.cgPos().slice();
  let pk = 0, pkWho = -1, pkT = null; const tieFirstOver = {};
  sim.onSubstep = () => { const p = sim.p, B = sim.beams;
    for (const bi of ties) { const b = B[bi]; if (b.broken) continue; const ia = b.a * 3, ib = b.b * 3, Lb = Math.hypot(p[ib] - p[ia], p[ib+1] - p[ia+1], p[ib+2] - p[ia+2]);
      const Fs = b.k * (Lb - b.L0), q = Fs > 0 ? Fs / caps.FY[bi] : -Fs / caps.FC[bi]; if (q > pk) { pk = q; pkWho = bi; pkT = sim.t - tW; } if (q >= 1 && tieFirstOver[bi] == null) tieFirstOver[bi] = sim.t - tW; } };
  const secs = 11, log = [];
  for (let k = 0; k < secs * 60; k++) {
    sim.step(1 / 60);
    if (gale || k % 6 === 0) { const c = sim.cgPos(); const w = W.wind(c[0], c[1] + 1, c[2], sim.t); const U = Math.hypot(w[0], w[2]); if (U > wMax) wMax = U; }
    if (k % 60 === 59) { const D = sim.damage(), cc = sim.clusterCuts ? sim.clusterCuts() : null, fc = cc ? cc.cuts.filter(x => x.cls === 'fin') : [];
      const c = sim.cgPos(); log.push('t ' + f(sim.t - tW, 2) + ' s: wind ' + f(Math.hypot(...W.wind(c[0], c[1] + 1, c[2], sim.t).filter((v, i) => i !== 1)), 2) + ' m/s; tie peak so far ' + f(pk, 4) + '; fin cut pk ' + fc.map(x => f(x.pk, 4) + ' (B ' + f(x.pkB, 4) + ', T ' + f(x.pkT, 4) + ')' + (x.done ? ' BROKEN' : '')).join(',') + '; yields ' + D.yields + ' breaks ' + D.breaks + ' broken ' + D.broken.length + '; CG moved ' + f(Math.hypot(c[0] - cW[0], c[2] - cW[2]), 3) + ' m across the ground, ' + f(c[1] - cW[1], 3) + ' m up'); }
  }
  log.forEach(l => console.log('  ' + l));
  const D = sim.damage(), cc = sim.clusterCuts ? sim.clusterCuts() : null, fcut = cc ? cc.cuts.filter(x => x.cls === 'fin') : [];
  const yielded = sim.beams.map((b, i) => b.yielded ? i : -1).filter(i => i >= 0);
  console.log('RESULT ' + run + ': wind max seen at the CG + 1 m ' + f(wMax, 2) + ' m/s; peak fin-root tie share (live cert caps) ' + f(pk, 4) + (pkWho >= 0 ? ' at beam ' + pkWho + ' ' + tagOf(d0, d0.beams[pkWho]) + ' t ' + f(pkT, 3) + ' s' : '') +
    '; ties at or over cap: ' + (Object.keys(tieFirstOver).length ? Object.entries(tieFirstOver).map(([bi, t]) => tagOf(d0, d0.beams[bi]) + ' at ' + f(t, 3) + ' s').join(', ') : 'none') +
    '; fin cut: ' + (fcut.length ? fcut.map(x => 'Mu ' + f(x.Mu, 0) + ' N.m, Mv ' + f(x.Mv, 0) + ', T ' + f(x.T, 0) + '; peak pk ' + f(x.pk, 4) + ' pkB ' + f(x.pkB, 4) + ' pkT ' + f(x.pkT, 4) + (x.done ? ' BROKEN' : '')).join(' | ') : 'none') +
    '; damage: yields ' + D.yields + ', breaks ' + D.breaks + ', broken ' + D.broken.length + (D.broken.length ? ' [' + D.broken.slice(0, 8).map(bi => tagOf(d0, d0.beams[bi]) + ' ' + (sim.beams[bi].cls || '')).join('; ') + ']' : '') +
    ', first break ' + (D.firstBreak ? tagOf(d0, d0.beams[D.firstBreak.beam]) + ' ' + D.firstBreak.how + ' at t ' + f(D.firstBreak.t - tW, 3) + ' s' : 'none') + ', yielded members ' + yielded.length + (yielded.length ? ' [' + yielded.slice(0, 8).map(bi => tagOf(d0, d0.beams[bi])).join('; ') + ']' : '') +
    ', groups off ' + ((D.groups || []).map(g => g.key).join(',') || 'none') + ', crashed ' + D.crashed + (D.reason ? ' (' + D.reason + ')' : ''));
  console.log('PROBE-END');
} else throw new Error('mode drops | storm');
