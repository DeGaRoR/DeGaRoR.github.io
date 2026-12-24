#!/usr/bin/env node
// _skidrag_probe.js (Deform, 24 Dec; a PROBE, never a gate, never to land) = Pilot's _skiroll_probe.js + --drag: the take-off's
// snow drag BY SPEED BAND - per band of ground speed, the mean acceleration, the skis' load share of the weight, the sole's
// sliding (mu x the ski loads), the snow's plough (out.softF: SNOW-MUD's resist + the tyres' bulldozing) and the sink. A0's
// item: a powder take-off nearly free (PC-6 83 m vs 78 m off grass wheels) - where does the snow's resistance fade?
//   node tools/_skidrag_probe.js --to --drag --case pc6_powder,pc6_packed,pc6_grass_wheels,cub_powder,cub_packed
// _skiroll_probe.js (Pilot, 24 Dec - A0's ski check before ALTI-UPRUN 3; a PROBE, never to land): THE SIMULATOR'S OWN
// LANDING ROLL ON SKIS. Each case settles the aeroplane on a flat field of one surface (SNOW-MUD's codes over HOME, as
// GATE SKIS' softWorld), its wheel-skis set (down for the snow, up for the wheels), then hands it a touchdown: the speed
// 1.15 Vs0 of its own sheet along the nose, three-point, power at idle, landing flap, the brake held (nothing on skis),
// the elevator neutral (and a second run with it full back where asked). It then slides out to a stop with no pilot,
// and the probe prints the run, the time, the mean deceleration and its split by speed band - the friction and the
// snow's drag the flight model actually applies, to set beside the published figures.
//   node tools/_skiroll_probe.js [--case all|cub_packed,...] [--back]   -> SKIROLL {json} per case + a table
'use strict';
const path = require('path');
const T = __dirname;
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] != null ? argv[i + 1] : d; };
const C = require(path.join(T, 'flight_core.js'));
// --set 9.vP=12,9.bullS=0 (the sweep): a GROUND_SOFT row's ski field set before any run (code.field=value)
// --chock: SKI-CHOCK on (SKI_RULES.chock, the parking brake as chocks; OFF in the game until the user says)
if (argv.includes('--chock')) { C.SKI_RULES.chock = true; console.log('SET SKI_RULES.chock = true'); }
for (const kv of (opt('set', '') || '').split(',').filter(Boolean)) { const m = kv.match(/^(\d+)\.(\w+)=([-\d.eE]+)$/); if (!m) { console.error('bad --set ' + kv); process.exit(2); } C.GROUND_SOFT[+m[1]][m[2]] = +m[3]; console.log('SET GROUND_SOFT[' + m[1] + '].' + m[2] + ' = ' + m[3]); }
const LB = require(path.join(T, '_load_build.js'));
const CC = 'tools/fixtures/test_copies/carbon_cub_ss_skis.json', PC6 = 'tools/fixtures/test_copies/pc6_skis.json';
const SURF = { packed: 8, powder: 9, wet: 10, grass: null };
const CASES = {
  cub_packed:   { card: CC, surf: 'packed', ski: 1 },
  cub_powder:   { card: CC, surf: 'powder', ski: 1 },
  pc6_packed:   { card: PC6, surf: 'packed', ski: 1 },
  pc6_powder:   { card: PC6, surf: 'powder', ski: 1 },
  pc6_wet:      { card: PC6, surf: 'wet', ski: 1 },
  pc6_grass_wheels: { card: PC6, surf: 'grass', ski: 0 },   // the wheel reference: skis up, the wheel brakes held
  // THE SLOPE (A0's chain, after Deform's ski-normal fix): a uniform grade along the aeroplane's own nose - landed UP it,
  // taken off DOWN it, and parked on it (does it slide?)
  pc6_packed_up8:   { card: PC6, surf: 'packed', ski: 1, grade: 0.08 },
  pc6_powder_up8:   { card: PC6, surf: 'powder', ski: 1, grade: 0.08 },
  cub_packed_up8:   { card: CC, surf: 'packed', ski: 1, grade: 0.08 },
  pc6_packed_down8: { card: PC6, surf: 'packed', ski: 1, grade: -0.08 },
  pc6_powder_down8: { card: PC6, surf: 'powder', ski: 1, grade: -0.08 },
};
const BACK = argv.includes('--back');
const pick = opt('case', 'all'), names = pick === 'all' ? Object.keys(CASES) : pick.split(',');
// the field: one surface everywhere; with `grade`, the ground rises along `ax` (unit, horizontal) through (x0, z0)
function world(code, grade, ax, x0, z0) {
  const W0 = C.makeWorld();
  if (code == null && !grade) return W0;
  const o = {};
  if (code != null) o.surface = () => code;
  if (grade) { const h0 = W0.terrainH.bind(W0), hx = h0(x0, z0); o.terrainH = (x, z) => hx + grade * ((x - x0) * ax[0] + (z - z0) * ax[1]); }
  return Object.assign(Object.create(Object.getPrototypeOf(W0)), W0, o);
}
// a case's field: on a slope, the axis is the nose of a first settle on the flat (the placement is the same each time)
function fieldOf(cs, def) {
  if (!cs.grade) return world(SURF[cs.surf]);
  const W1 = world(SURF[cs.surf]), s1 = C.makeSim(def, W1); s1.reset(0); if (s1.stance) s1.stance();
  const [xA] = s1.axes(), nl = Math.hypot(xA[0], xA[2]) || 1e-9, c = s1.cgPos();
  return world(SURF[cs.surf], cs.grade, [-xA[0] / nl, -xA[2] / nl], c[0], c[2]);
}
// PARKED on the slope: settled with no power, the brake held, 60 s - how far it slid (a ski on 8 % of packed snow at mu 0.04
// slides; at a breakout over the grade it holds)
function parked(name) {
  const cs = CASES[name], spec = LB.loadBuild(cs.card).spec;
  const def = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(spec))));
  const W = fieldOf(cs, def), sim = C.makeSim(def, W); sim.reset(0);
  if ('ski' in sim.ctl) sim.ctl.ski = cs.ski;
  if (sim.stance) sim.stance();
  Object.assign(sim.ctl, { thr: 0, brake: 1 });
  for (let k = 0; k < 60 * 20; k++) sim.step(1 / 60);
  const c0 = sim.cgPos();
  for (let k = 0; k < 60 * 60; k++) sim.step(1 / 60);
  const c = sim.cgPos(), v = sim.cgVel();
  const r = { case: name + '_parked', grade: cs.grade, slid60s: +Math.hypot(c[0] - c0[0], c[2] - c0[2]).toFixed(2), Vend: +Math.hypot(v[0], v[2]).toFixed(2) };
  console.log('SKIROLL ' + JSON.stringify(r));
  return r;
}
function run(name, back) {
  const cs = CASES[name], spec = LB.loadBuild(cs.card).spec;
  const def = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(spec))));
  const W = fieldOf(cs, def);
  const sim = C.makeSim(def, W); sim.reset(0);
  if ('ski' in sim.ctl) sim.ctl.ski = cs.ski;
  if (sim.stance) sim.stance();
  for (let k = 0; k < 60 * 25; k++) sim.step(1 / 60);            // the kit's cycle (15 s) and the settle
  const sh = C.machineSheet(def), Vs0 = sh.Vs0 || sh.Vs, V0 = (+opt('v0f', '1.15')) * Vs0;   // --v0f f: the touchdown speed in Vs0 (a three-point full-stall landing is ~1.0; 1.15 at the three-point attitude balloons)
  const [xA] = sim.axes(), nl = Math.hypot(xA[0], xA[2]) || 1e-9, nose = [-xA[0] / nl, -xA[2] / nl];
  const n = sim.p.length / 3;
  for (let i = 0; i < n; i++) { sim.v[i * 3] += nose[0] * V0; sim.v[i * 3 + 2] += nose[1] * V0; }
  // --lift h: the touchdown from h metres up (the plane lifted out of the ruts it pressed parked: a landing comes from the air)
  { const lh = +opt('lift', '0'); if (lh > 0) for (let i = 0; i < n; i++) sim.p[i * 3 + 1] += lh; }
  Object.assign(sim.ctl, { thr: 0, brake: 1, de: back ? 0.8 : 0, da: 0, dr: 0, flap: def.params.flaps ? 1 : 0 });
  const c0 = sim.cgPos(); let t = 0, d = 0, band = [], vPrev = V0, tPrev = 0, dPrev = 0, capsized = false, maxPitch = 0;
  const bands = [[V0, 0.8 * V0], [0.8 * V0, 0.5 * V0], [0.5 * V0, 0.2 * V0]], bi = { k: 0, t0: 0, v0: V0 };
  for (let k = 0; k < 60 * 180; k++) {
    sim.step(1 / 60); t += 1 / 60;
    const c = sim.cgPos(), v = sim.cgVel(), Vg = Math.hypot(v[0], v[2]);
    d = Math.hypot(c[0] - c0[0], c[2] - c0[2]);
    const p = sim.out && Number.isFinite(sim.out.pitch) ? sim.out.pitch : 0, r = sim.out && Number.isFinite(sim.out.roll) ? sim.out.roll : 0;
    maxPitch = Math.max(maxPitch, Math.abs(p));
    if (Math.abs(r) > 1.2 || Math.abs(p) > 1.2) capsized = true;
    // --ltrace: the landing's frames every 0.25 s (the Cub's powder nose-over: what tips it)
    if (argv.includes('--ltrace') && k % 15 === 0) { const o = sim.out || {}, f1 = a => a ? a.map(x => (+x).toFixed(0)).join('/') : '-', f2 = a => a ? a.map(x => (100 * x).toFixed(1)).join('/') : '-';
      console.log('  LT ' + name + (back ? '_back' : '') + ' t ' + t.toFixed(2) + ' V ' + Vg.toFixed(1) + ' d ' + d.toFixed(1) + ' pitch ' + (57.3 * p).toFixed(1) + ' roll ' + (57.3 * r).toFixed(1) +
        ' | load N ' + f1(o.skiLoad) + ' | sink cm ' + f2(o.skiSink) + ' | skiPitch deg ' + (o.skiPitch ? o.skiPitch.map(x => (57.3 * x).toFixed(1)).join('/') : '-') + ' | softF ' + (o.softF || 0).toFixed(0) + ' softZ ' + (100 * (o.softZ || 0)).toFixed(1)); }
    while (bi.k < bands.length && Vg <= bands[bi.k][1]) {
      band.push({ from: +bands[bi.k][0].toFixed(1), to: +bands[bi.k][1].toFixed(1), a: +((bi.v0 - Vg) / Math.max(1e-6, t - bi.t0)).toFixed(3) });
      bi.k++; bi.t0 = t; bi.v0 = Vg;
    }
    if (Vg < 0.3 || capsized) break;
  }
  const r = { case: name + (back ? '_back' : ''), grade: cs.grade || 0, surf: cs.surf, ski: cs.ski, mass: +sim.totalM.toFixed(0), Vs0: +Vs0.toFixed(2), V0: +V0.toFixed(2),
              run: +d.toFixed(1), t: +t.toFixed(1), aMean: +(V0 * V0 / (2 * Math.max(1, d))).toFixed(3), muEff: +(V0 * V0 / (2 * Math.max(1, d)) / 9.81).toFixed(3),
              bands: band, sheetLDGrun: sh.LDGrun != null ? +sh.LDGrun.toFixed(0) : null,
              muTable: SURF[cs.surf] != null && C.GROUND_SKI_MU[SURF[cs.surf]] ? C.GROUND_SKI_MU[SURF[cs.surf]] : null,
              maxSinkCm: sim.out && sim.out.skiSink ? +(100 * Math.max(...sim.out.skiSink)).toFixed(1) : null, capsized, maxPitchDeg: +(maxPitch * 57.3).toFixed(1) };
  console.log('SKIROLL ' + JSON.stringify(r));
  return r;
}
// THE TAKE-OFF (A0: more friction lengthens a ski take-off): from rest on the same field, the game's own pilot (makePilot, the
// HOME world's field as GATE SKIS' takeoff: it sets the skis by the snow, full power, its rotation) - the run to LIFTOFF
function takeoff(name) {
  const cs = CASES[name], spec = LB.loadBuild(cs.card).spec;
  const def = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(spec))));
  const W = fieldOf(cs, def);
  const sim = C.makeSim(def, W); sim.reset(0);
  if ('ski' in sim.ctl) sim.ctl.ski = cs.ski;
  if (sim.stance) sim.stance();
  for (let k = 0; k < 60 * 25; k++) sim.step(1 / 60);
  const ap = C.makePilot(sim, def, W), c0 = sim.cgPos();
  let ph = '', tRoll = null, out = null;
  const DB = [0, 5, 10, 15, 20, 25, 99].map((v, j, a) => j < a.length - 1 ? { lo: v, hi: a[j + 1], n: 0, a: 0, load: 0, sole: 0, plough: 0, sink: 0, V: 0, pitch: 0, netF: 0, per: null, elev: 0, beta: 0, dr: 0 } : null).filter(Boolean);
  const mg = sim.totalM * 9.81, muK = SURF[cs.surf] != null && C.GROUND_SKI_MU[SURF[cs.surf]] ? C.GROUND_SKI_MU[SURF[cs.surf]][0] : null;
  let vPrev = 0;
  for (let k = 0; k < 60 * 90; k++) {
    ap.update(1 / 60); sim.step(1 / 60); const t = k / 60; ph = ap.phase;
    const c = sim.cgPos(), d = Math.hypot(c[0] - c0[0], c[2] - c0[2]);
    if (argv.includes('--drag') && tRoll != null) {
      const Vg = Math.hypot(sim.cgVel()[0], sim.cgVel()[2]), a = (Vg - vPrev) * 60, o = sim.out || {};
      const L = o.skiLoad ? o.skiLoad.reduce((x, y) => x + (y || 0), 0) : 0, b = DB.find(q => Vg >= q.lo && Vg < q.hi);
      if (b) { b.n++; b.V += Vg; b.a += a; b.load += L; b.sole += (muK != null && cs.ski ? muK * L : 0); b.plough += (o.softF || 0); b.sink += (o.skiSink ? Math.max(...o.skiSink) : (o.softZ || 0));
        b.pitch += Number.isFinite(o.pitch) ? o.pitch : 0; b.netF += (o.propFx && Number.isFinite(o.propFx.netF) ? o.propFx.netF : 0); b.elev += (sim.ctl.elev != null ? sim.ctl.elev : (sim.ctl.de || 0)); b.dr += Math.abs(sim.ctl.dr || 0);
        { const vv = sim.cgVel(), hd = typeof sim.heading === 'function' ? null : (Number.isFinite(o.hdg) ? o.hdg : null);
          if (hd != null && Vg > 1) { let db = Math.atan2(vv[2], vv[0]) - hd; while (db > Math.PI) db -= 2 * Math.PI; while (db < -Math.PI) db += 2 * Math.PI; b.beta += Math.abs(db); } }
        if (o.skiLoad) { if (!b.per) b.per = o.skiLoad.map(() => 0); o.skiLoad.forEach((x, j) => { b.per[j] += (x || 0); }); } }
    }
    vPrev = Math.hypot(sim.cgVel()[0], sim.cgVel()[2]);
    if (tRoll == null && (sim.ctl.thr || 0) > 0.5 && d > 0.5) tRoll = t;
    if (ph === 'LIFTOFF' || ph === 'CLIMB') { out = { d: +d.toFixed(1), t: +t.toFixed(1), V: +Math.hypot(sim.cgVel()[0], sim.cgVel()[2]).toFixed(1) }; break; }
    if (ph === 'ABORT' || ph === 'STOPPED') { out = { d: null, moved: +d.toFixed(1), t: +t.toFixed(1), ph }; break; }
  }
  const r = { case: name + '_to', surf: cs.surf, ski: cs.ski, mass: +sim.totalM.toFixed(0), to: out || { d: null, ph }, sheetTORun: (C.machineSheet(def).TORun != null ? +C.machineSheet(def).TORun.toFixed(0) : null),
              muTable: SURF[cs.surf] != null && C.GROUND_SKI_MU[SURF[cs.surf]] ? C.GROUND_SKI_MU[SURF[cs.surf]] : null, says: (ap.report.verdicts || []).slice(0, 4).map(v => v.code + (v.note ? ': ' + v.note.slice(0, 90) : '')) };
  if (argv.includes('--drag')) r.drag = DB.filter(q => q.n).map(q => ({ band: q.lo + '-' + q.hi, V: +(q.V / q.n).toFixed(1), a: +(q.a / q.n).toFixed(2),
    loadPct: +(100 * q.load / q.n / mg).toFixed(0), soleN: +(q.sole / q.n).toFixed(0), soleG: +(q.sole / q.n / mg).toFixed(3), ploughN: +(q.plough / q.n).toFixed(0), ploughG: +(q.plough / q.n / mg).toFixed(3), sinkCm: +(100 * q.sink / q.n).toFixed(1),
    pitchDeg: +(57.2958 * q.pitch / q.n).toFixed(1), netFN: +(q.netF / q.n).toFixed(0), elev: +(q.elev / q.n).toFixed(2), dr: +(q.dr / q.n).toFixed(2), betaDeg: +(57.2958 * q.beta / q.n).toFixed(1), perPct: q.per ? q.per.map(x => +(100 * x / q.n / mg).toFixed(0)) : null }));
  console.log('SKIROLL ' + JSON.stringify(r));
  if (r.drag) { console.log('  DRAG ' + name + ' (mass ' + r.mass + ' kg, mu ' + muK + ')'); for (const q of r.drag) console.log('    ' + q.band.padEnd(7) + ' V ' + q.V + ' a ' + q.a + ' m/s2 | skis carry ' + q.loadPct + ' % | sole ' + q.soleN + ' N (' + q.soleG + ' g) | plough ' + q.ploughN + ' N (' + q.ploughG + ' g) | sink ' + q.sinkCm + ' cm | pitch ' + q.pitchDeg + ' deg | elev ' + q.elev + ' | |rudder| ' + q.dr + ' | |track-heading| ' + q.betaDeg + ' deg' + ' | prop netF ' + q.netFN + ' N | per ski % ' + (q.perPct ? q.perPct.join('/') : '-')); }
  return r;
}
const R = [], TO = [];
if (!argv.includes('--drag')) for (const nm of names) { if (!CASES[nm]) { console.error('no case ' + nm); continue; } R.push(run(nm, false)); if (BACK && CASES[nm].ski) R.push(run(nm, true)); }
if (argv.includes('--to')) for (const nm of names) if (CASES[nm]) TO.push(takeoff(nm));
const PK = argv.includes('--parked') ? names.filter(nm => CASES[nm] && CASES[nm].grade).map(parked) : [];
console.log('\n| case | mass kg | V0 m/s | run m | t s | mean decel m/s2 (mu eff) | table mu | bands (from->to: a) | sink cm | capsized |');
console.log('|---|---|---|---|---|---|---|---|---|---|');
for (const r of R) console.log(`| ${r.case} | ${r.mass} | ${r.V0} | ${r.run} | ${r.t} | ${r.aMean} (${r.muEff}) | ${r.muTable ? r.muTable[0] : '-'} | ${r.bands.map(b => b.from + '->' + b.to + ': ' + b.a).join('; ')} | ${r.maxSinkCm ?? '-'} | ${r.capsized} |`);
if (TO.length) { console.log('\n| take-off | mass kg | lift-off at m | t s | V m/s | sheet TORun (flat, firm) | table mu | says |'); console.log('|---|---|---|---|---|---|---|---|');
  for (const r of TO) console.log(`| ${r.case} | ${r.mass} | ${r.to.d ?? ('none: ' + (r.to.ph || '') + ' moved ' + (r.to.moved ?? '-'))} | ${r.to.t ?? '-'} | ${r.to.V ?? '-'} | ${r.sheetTORun ?? '-'} | ${r.muTable ? r.muTable[0] : '-'} | ${r.says.join(' / ')} |`); }
if (PK.length) { console.log('\n| parked | grade | slid in 60 s m | V at the end m/s |'); console.log('|---|---|---|---|'); for (const r of PK) console.log(`| ${r.case} | ${r.grade} | ${r.slid60s} | ${r.Vend} |`); }
