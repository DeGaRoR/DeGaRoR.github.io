// ci/deform-w4-stormlog/stormlog_probe.js - a node PROBE (no gate) on master 8dec759d6. From flyDiy/ (built):
//   node <path>/stormlog_probe.js <run> <out.csv> [seconds=300]      run: steady | switch | switchgame
// THE WORLD: the game's island 'jolene' as tools/pilot_trace.js --world jolene loads it (tools/island_node.js islandWorld
//   with tools/fixtures/island_jolene.json as its premises): its terrain, premises and its own climate (world.wind, the
//   rich field: relief, the front's hand, the gusts). The aeroplane: builds/candidates/pc6_drafting_2026-11-11.json
//   (PC-6/B2-H4), def.params.damage = true, def.cert = genCertify(def) (world null, as the gates' certOf).
// PLACING: as pilot_trace: makeSim(def, world), reset(0), stance(), placeAtAerodrome(sim, HOME) (Jolene AFB 13/31), then
//   ctl.brake = 1, ctl.thr = 0 and 2 s (120 x step(1/60)) to settle; t = 0 of the log is the end of that settle.
// THE WEATHER: the game's season plan (07d_weather_plan; a day chosen by its date, the way day_clock's plan does):
//   world.setDay({ date, utc, rate: 1, plan: { id: 'season' } }); then each frame world.dayTick(1/60, sim.t, x, z), as
//   day_clock.tick does in the game (the solver never calls it). 'equinox-gale' is the late block's day 12 -> 2026-08-28;
//   its front (storm at 12.5 h local, I = 1 from 12:30 to 13:30 AKDT, windK 1.8, gustK 1.7) -> utc 20.5 h.
//   steady: the gale's front from t = -2 s (utc 20.5 h on 08-28) for <seconds>.
//   switch: 'still-and-fair' (2026-08-23, the late block's day 7, utc 20.5 h: 12:30 AKDT) from t = -2 s; at t = 60 s the
//     day jumps to the gale's front: world.setDay({ date: '2026-08-28', utc: 20.5*3600 }) - DAY_CLOCK's jump, a plain
//     world.setDay with the time keys (the plan kept): the plan's wind key moves and world.planWind -> setWind re-resolves
//     the climate at once (20_world.js setDay / planWind). HITCHES: every 10 s (t = 10, 20, ...) one sim.step(0.25) in
//     place of the frame's step(1/60), and dayTick(0.25): the solver does not clamp a frame (30_solver step: dt =
//     dtFrame / substeps, so 24 substeps of 10.4 ms in place of 0.69 ms). NB the game's own loop never hands the solver
//     a 0.25 s frame: app.js PACE.frame caps the real dt at 0.25 s and owes n = floor(acc*60) <= 4 steps of 1/60 s each.
//   switchgame: the same switch, the hitch as the game's loop makes it: that frame flies 4 x step(1/60) (PACE's n capped
//     at 4, the rest of the owed time dropped) and the day clock takes the frame's real dt (day_clock.tick(P.dt = 0.25)).
// LOG (20 Hz, every 3rd frame): t, the wind vector world.wind(x, y, z, sim.t) at the CG + 1 m and at the fin's centroid
//   (the mean of the VF/VR/VX/FIN nodes' live positions), its horizontal speed, the largest fin-root tie share over the
//   live caps (sim.damageCaps FY/FC) seen in any substep since the last row (root ties: fleetroot's rule), the fin cut's
//   pkB (sim.clusterCuts(), cls 'fin': its running peak of the bending over Mu), yields, breaks; events (switch, hitch).
'use strict';
const path = require('path'), fs = require('fs');
const ROOT = process.cwd(), T = path.join(ROOT, 'tools');
const LB = require(path.join(T, '_load_build.js'));
const C = require(path.join(T, 'flight_core.js'));
const IN = require(path.join(T, 'island_node.js'));
const run = process.argv[2], outF = process.argv[3], SECS = +(process.argv[4] || 300);
if (!/^(steady|switch|switchgame)$/.test(run || '') || !outF) throw new Error('usage: <steady|switch|switchgame> <out.csv> [seconds]');
const FILE = 'builds/candidates/pc6_drafting_2026-11-11.json';
const FINT = /^(VF|VR|VX)$/, NOTFUS = /^(VF|VR|VX|FIN|HF|HR|HB|HTL|HTR)$/, FINN = /^(VF|VR|VX|FIN)$/;
const f = (x, n = 3) => (x == null || !isFinite(x)) ? String(x) : (+x).toFixed(n);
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
const tagOf = (def, bi) => { const b = def.beams[bi]; return b.a + '(' + (def.nodes[b.a].tag || '-') + ')-' + b.b + '(' + (def.nodes[b.b].tag || '-') + ')'; };
const t00 = Date.now();
const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const HOME = W.aerodromes.find(a => a.id === 'HOME');
const lb = LB.loadBuild(FILE); const d0 = C.buildGen(C.genMigrateSpec(lb.spec));
const tc = Date.now(); const cert = C.genCertify(d0, { world: null }); const certMs = Date.now() - tc;
const def = Object.assign({}, d0, { cert, params: Object.assign({}, d0.params, { damage: true }) });
const ties = rootTies(d0), finNodes = d0.nodes.map((x, j) => FINN.test(x.tag || '') ? j : -1).filter(j => j >= 0);
const FRONT = 20.5 * 3600;
W.setDay(run === 'steady' ? { date: '2026-08-28', utc: FRONT, rate: 1, plan: { id: 'season' } } : { date: '2026-08-23', utc: FRONT, rate: 1, plan: { id: 'season' } });
const dayStr = () => W.day.local + ' ' + (W.day.plan ? W.day.plan.id : '-') + ' storm I ' + f(W.day.storm ? W.day.storm.I : 0, 3) + ' wind ' + JSON.stringify({ kts: W.day.wind && W.day.wind.kts, dir: W.day.wind && W.day.wind.dirDeg, gust: W.day.wind && W.day.wind.gust });
const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
C.placeAtAerodrome(sim, HOME);
sim.ctl.brake = 1; sim.ctl.thr = 0;
const tick = dt => { const c = sim.cgPos(); W.dayTick(dt, sim.t, c[0], c[2]); };
for (let k = 0; k < 120; k++) { sim.step(1 / 60); tick(1 / 60); }
const caps = sim.damageCaps(); const P = sim.damagePeak(); if (P) { P.t.fill(0); P.c.fill(0); if (P.cl) P.cl.fill(0); if (P.tw) P.tw.fill(0); }
const D0 = sim.damage(), c0 = sim.cgPos().slice(), tW = sim.t;
// the nose's way in the world (placeAtAerodrome's heading, as _dmg_wind_lib reads it), for the wind's angle off the nose
const fx = Math.cos(HOME.hdg), fz = Math.sin(HOME.hdg);
console.log('stormlog ' + run + ': jolene loaded + cert in ' + (Date.now() - t00) + ' ms (cert ' + certMs + ' ms, limit ' + cert.limit + '); HOME ' + HOME.name + ' hdg ' + f(HOME.hdg, 4) + ' elev ' + f(HOME.elev, 2) + '; placed CG ' + c0.map(v => f(v, 2)).join(',') + '; settle 2 s brake 1: yields ' + D0.yields + ' breaks ' + D0.breaks + '; ' + ties.length + ' root ties, ' + finNodes.length + ' fin nodes; day: ' + dayStr());
let pkRow = 0, pkAll = 0, pkWho = -1, pkT = 0; const over = {};
sim.onSubstep = () => { const p = sim.p, B = sim.beams;
  for (const bi of ties) { const b = B[bi]; if (b.broken) continue; const ia = b.a * 3, ib = b.b * 3, Lb = Math.hypot(p[ib] - p[ia], p[ib+1] - p[ia+1], p[ib+2] - p[ia+2]);
    const Fs = b.k * (Lb - b.L0), q = Fs > 0 ? Fs / caps.FY[bi] : -Fs / caps.FC[bi];
    if (q > pkRow) pkRow = q; if (q > pkAll) { pkAll = q; pkWho = bi; pkT = sim.t - tW; } if (q >= 1 && over[bi] == null) over[bi] = sim.t - tW; } };
const out = fs.openSync(outF, 'w');
fs.writeSync(out, 't,ev,cg_wx,cg_wy,cg_wz,cg_U,fin_wx,fin_wy,fin_wz,fin_U,offNose_deg,tie_pk,cut_pkB,cut_Mb_Mu,yields,breaks,cg_moved_m,day_kts,storm_I\n');
const N = Math.round(SECS * 60); let ev = '', buf = '', lastFlush = Date.now(), switched = false, nanAt = null;
for (let k = 1; k <= N; k++) {
  const tNow = sim.t - tW;
  if (run !== 'steady' && !switched && tNow >= 60 - 1e-9) { W.setDay({ date: '2026-08-28', utc: FRONT }); switched = true; ev += 'switch;'; console.log('t ' + f(tNow, 3) + ' SWITCH: ' + dayStr()); }
  const hitch = run !== 'steady' && k % 600 === 0;
  if (hitch && run === 'switch') { sim.step(0.25); tick(0.25); ev += 'hitch;'; }
  else if (hitch) { for (let q = 0; q < 4; q++) sim.step(1 / 60); tick(0.25); ev += 'hitch4;'; } else { sim.step(1 / 60); tick(1 / 60); }
  if (k % 3 === 0 || hitch) {
    const c = sim.cgPos(), p = sim.p; let ax = 0, ay = 0, az = 0; for (const j of finNodes) { ax += p[j*3]; ay += p[j*3+1]; az += p[j*3+2]; } ax /= finNodes.length; ay /= finNodes.length; az /= finNodes.length;
    const wc = W.wind(c[0], c[1] + 1, c[2], sim.t).slice(), wf = W.wind(ax, ay, az, sim.t).slice();   // (.slice: world.wind hands back ONE shared array)
    const Uc = Math.hypot(wc[0], wc[2]), Uf = Math.hypot(wf[0], wf[2]);
    // the wind's FROM angle off the nose (0 = on the nose, 90 = from the right): the air moves along -from
    const ang = Uc > 0.01 ? (Math.atan2(-(wc[0] * (-fz) + wc[2] * fx), -(wc[0] * fx + wc[2] * fz)) * 180 / Math.PI) : 0;
    const cc = sim.clusterCuts ? sim.clusterCuts() : null, fc = cc ? cc.cuts.filter(x => x.cls === 'fin')[0] : null, D = sim.damage();
    if (nanAt == null && !(isFinite(c[0]) && isFinite(c[1]))) nanAt = sim.t - tW;
    buf += [f(sim.t - tW, 4), ev, f(wc[0]), f(wc[1]), f(wc[2]), f(Uc), f(wf[0]), f(wf[1]), f(wf[2]), f(Uf), f(ang, 1), f(pkRow, 4), fc ? f(fc.pkB, 4) : '', fc ? f(fc.Mb / fc.Mu, 4) : '', D.yields, D.breaks, f(Math.hypot(c[0] - c0[0], c[2] - c0[2]), 3), f(W.day.wind ? W.day.wind.kts : 0, 2), f(W.day.storm ? W.day.storm.I : 0, 3)].join(',') + '\n';
    pkRow = 0; ev = '';
  }
  if (Date.now() - lastFlush > 20000 || k === N) { fs.writeSync(out, buf); buf = ''; lastFlush = Date.now(); }
  if (k % 3600 === 0) { const D = sim.damage(); console.log('  t ' + f(sim.t - tW, 1) + ' s (wall ' + Math.round((Date.now() - t00) / 1000) + ' s): tie peak so far ' + f(pkAll, 4) + ', yields ' + D.yields + ', breaks ' + D.breaks + ', ' + dayStr()); }
}
fs.closeSync(out);
const D = sim.damage(), cc = sim.clusterCuts ? sim.clusterCuts() : null, fc = cc ? cc.cuts.filter(x => x.cls === 'fin') : [];
const yielded = sim.beams.map((b, i) => b.yielded ? i : -1).filter(i => i >= 0);
console.log('RESULT ' + run + ': ' + SECS + ' s; peak fin-root tie share ' + f(pkAll, 4) + (pkWho >= 0 ? ' at ' + tagOf(d0, pkWho) + ' t ' + f(pkT, 3) + ' s' : '') + '; ties at or over cap: ' + (Object.keys(over).length ? Object.entries(over).map(([bi, t]) => tagOf(d0, +bi) + ' at ' + f(t, 3)).join(', ') : 'none') +
  '; fin cut: ' + fc.map(x => 'Mu ' + f(x.Mu, 0) + ' pk ' + f(x.pk, 4) + ' pkB ' + f(x.pkB, 4) + ' pkT ' + f(x.pkT, 4) + (x.done ? ' BROKEN' : '')).join(' | ') +
  '; damage: yields ' + D.yields + ', breaks ' + D.breaks + ', broken ' + D.broken.length + (D.broken.length ? ' [' + D.broken.slice(0, 8).map(bi => tagOf(d0, bi)).join('; ') + ']' : '') + ', first break ' + (D.firstBreak ? tagOf(d0, D.firstBreak.beam) + ' ' + D.firstBreak.how + ' at t ' + f(D.firstBreak.t - tW, 3) : 'none') +
  ', yielded members ' + yielded.length + (yielded.length ? ' [' + yielded.slice(0, 8).map(bi => tagOf(d0, bi)).join('; ') + ']' : '') + ', crashed ' + D.crashed + (D.reason ? ' (' + D.reason + ')' : '') + '; non-finite CG ' + (nanAt == null ? 'never' : 'at ' + f(nanAt, 3)) + '; fault ' + JSON.stringify(sim.fault ? sim.fault() : null) + '; wall ' + Math.round((Date.now() - t00) / 1000) + ' s');
console.log('PROBE-END');
