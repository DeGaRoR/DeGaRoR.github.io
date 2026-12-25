#!/usr/bin/env node
// WS-616 (* Planes - seaplanes, 25 Dec, for A0): THE GAME'S OWN WATER START, by hand and by the autopilot.
// The route HOME -> CIRCUIT with a float build: sim_host place() puts it on the first water lane (app.js applyRoute's
// own rule, the HUD's "Greywater Dock"); the host started; then, per mode:
//   at0  - thr 1 at t 0, stick neutral          ramp - thr 0 -> 1 over 3 s, stick neutral
//   at0B - thr 1 at t 0, stick full back        rampB - the ramp, stick full back
//   ap   - the autopilot (manual off)
// 20 Hz rows: V, pitch, bank, up (the up axis' y), the CG over the water, the floats' wet fractions; CAPSIZE = up < 0 or
// pitch < -60 deg on the water; LIFT-OFF = no float wet for 1 s with the CG 3 m up.
//   node water_start.js --tree <flyDiy dir> --plane <key> [--mode at0,ramp,at0B,rampB,ap] [--tmax 60] [--out f.json]
//        [--exp k=v,..]  EXPERIMENTS (never a card change): thrY=<m> moves every engine's thrust point (refs) up/down,
//                        noTorque=1 ...
'use strict';
const path = require('path'), fs = require('fs');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] != null ? argv[i + 1] : d; };
const TREE = path.resolve(opt('tree', '.'));
const T = path.join(TREE, 'tools');
const PLANE = opt('plane', 'works');
const MODES = opt('mode', 'at0,ramp,at0B,rampB,ap').split(',');
const TMAX = +opt('tmax', 60);
const OUT = opt('out', null);
const SPECS = opt('specs', null) ? path.resolve(opt('specs')) : null;   // the chooser's bakes, written by bake.js on this tree
process.chdir(T);
const C = require(path.join(T, 'flight_core.js'));
// WS-634: --budget wing,tail sets C.PAR.swirlBudget (read once per makeSim); absent = the old law
const BUD = opt('budget', null); if (BUD) { const [bw, bt] = BUD.split(',').map(Number); C.PAR.swirlBudget = { wing: bw, tail: bt }; }
const LANDP = argv.includes('--land');
const TR = require(path.join(T, '_tour_lib.js'));
const PT = require(path.join(T, 'pilot_trace.js'));
const IN = require(path.join(T, 'island_node.js'));
const LB = require(path.join(T, '_load_build.js'));
const W = TR.tourWorld(C, IN, fs).W;
const FILES = { c172r: 'builds/cessna172r_2026-11-08.json', works: 'bugReports/cessnaFloatsWOrks.json', hcsf: 'builds/cessna172r_floats_2026-11-08.json', pa18: 'builds/pa18_floats_2026-10-23.json' };
function defOf() {
  if (FILES[PLANE]) return TR.defOf(C, PT, path.join(TREE, FILES[PLANE]));
  const S = JSON.parse(fs.readFileSync(SPECS, 'utf8'))[PLANE];
  if (!S) throw new Error('no spec ' + PLANE + ' in ' + SPECS);
  const d = C.buildGen(C.genMigrateSpec(S));
  d.params = Object.assign({}, d.params, { damage: true });
  return d;
}
const HOME = W.aerodromes.find(a => a.id === 'HOME');
// --exp torque=0,gyro=0,pfactor=0,swirl=0 (C.PAR.propFx, read once per makeSim: the solver's own A/B switch)
const EXP = Object.fromEntries((opt('exp', '') || '').split(',').filter(Boolean).map(s => s.split('=')).map(([k, v]) => [k, +v]));
const FXK = ['torque', 'gyro', 'pfactor', 'swirl'].filter(k => k in EXP);
function one(mode) {
  const def = defOf();
  const FX0 = C.PAR.propFx;
  if (FXK.length) C.PAR.propFx = Object.assign({}, FX0 || {}, Object.fromEntries(FXK.map(k => [k, EXP[k]])));
  let H;
  try { H = TR.gameHost(C, W, def, HOME, HOME, LANDP ? { damage: true, lineup: true } : { damage: true }); } finally { C.PAR.propFx = FX0; }
  const sim = H.sim;
  const wet = a => a && (typeof C.stripSurface === 'function' ? C.stripSurface(a).cls === 'water' : a.kind === 'water');
  const lane = W.aerodromes.find(wet);
  const rows = [];
  let t = 0, cap = null, lift = null, dryT = 0;
  H.queueCmd({ cmd: 'start' });
  const hand = mode !== 'ap';
  if (hand) H.queueCmd({ cmd: 'manual', on: true });
  const back = /B/.test(mode) ? 1 : 0, ramp = /^ramp/.test(mode) ? 3 : 0;
  // 'P' in the mode: a pilot's feet and hands - ailerons against the bank (da = -bank/10 deg, clamped), rudder holding
  // the first heading (dr = dHdg/10 deg) - the sign of each found by its own row (printed as daSign / drSign)
  const pil = /P/.test(mode);
  const daS = +(EXP.daSign || 1), drS = +(EXP.drSign || 1);
  const floats = sim.hydro && sim.hydro.floats ? sim.hydro.floats : [];
  const g0 = { mass: H.game.mass, flap: +(sim.ctl.flap || 0).toFixed(2) };
  const hdgOf = () => { const x = sim.axes()[0]; return Math.atan2(x[2], x[0]) * 57.3; };
  const hdg0 = hdgOf();
  let prevH = hdg0, bankNow = 0;
  while (t < TMAX) {
    let da = 0, dr = 0;
    if (pil) { let dh = hdgOf() - hdg0; while (dh > 180) dh -= 360; while (dh < -180) dh += 360;
      da = Math.max(-1, Math.min(1, -daS * bankNow / 10)); dr = Math.max(-1, Math.min(1, drS * dh / 10)); }
    if ('drFix' in EXP) dr = EXP.drFix;
    if (hand) H.queueCmd({ cmd: 'hand', ctl: { thr: ramp ? Math.min(1, t / ramp) : 1, de: back, da, dr, brake: 0, ...('wr' in EXP ? { wr: EXP.wr } : {}) } });
    H.step(); t += 1 / 60;
    { const zA = sim.axes()[2]; bankNow = Math.asin(Math.max(-1, Math.min(1, zA[1]))) * 57.3; }
    if (Math.round(t * 60) % 3) continue;
    const o = sim.out || {}, ax = sim.axes(), xA = ax[0], zA = ax[2];
    const pitch = Math.asin(Math.max(-1, Math.min(1, -xA[1]))) * 57.3, bank = Math.asin(Math.max(-1, Math.min(1, zA[1]))) * 57.3, up = ax[1][1];
    const hd = hdgOf(); let dH = hd - prevH; while (dH > 180) dH -= 360; while (dH < -180) dH += 360; prevH = hd;
    let dh0 = hd - hdg0; while (dh0 > 180) dh0 -= 360; while (dh0 < -180) dh0 += 360;
    const cg = sim.cgPos(), h = LANDP ? (sim.groundH ? cg[1] - sim.groundH(cg[0], cg[2]) : 9) : cg[1] - (W.waterH ? W.waterH(cg[0], cg[2]) : 0);
    const wets = floats.map(f => +(+f.wet || 0).toFixed(2));
    const anyWet = LANDP ? sim.wheelsOnGround() > 0 : wets.some(w => w > 0.01);
    const r = { t: +t.toFixed(2), V: +(+o.V || 0).toFixed(2), pitch: +pitch.toFixed(1), bank: +bank.toFixed(1), up: +up.toFixed(2), h: +h.toFixed(2),
      thr: +(+sim.ctl.thr || 0).toFixed(2), de: +(+sim.ctl.de || 0).toFixed(2), da: +(+sim.ctl.da || 0).toFixed(2), dr: +(+sim.ctl.dr || 0).toFixed(2),
      flap: +(+sim.ctl.flap || 0).toFixed(2), wet: wets, ph: H.ap.phase, dHdg: +dh0.toFixed(1), r: +(dH / 0.05).toFixed(1),
      sw: (o.propFx && o.propFx.swirl) ? +(+o.propFx.swirl[0]).toFixed(2) : null, Rw: (o.propFx && o.propFx.wakeR) ? +(+o.propFx.wakeR[0]).toFixed(3) : null, Q: (o.propFx && o.propFx.Q) ? +(+o.propFx.Q[0]).toFixed(0) : null,
      swSc: (o.propFx && o.propFx.swSc) ? +(+o.propFx.swSc[0]).toFixed(3) : null, swMr: (o.propFx && o.propFx.swMraw) ? +(+o.propFx.swMraw[0]).toFixed(0) : null };
    rows.push(r);
    if (!cap && anyWet && (up < 0 || pitch < -60)) cap = r;
    if (!anyWet && h > 3) { dryT += 0.05; if (dryT >= 1 && !lift) lift = r; } else dryT = 0;
    if (cap && t > cap.t + 3) break;
    if (lift && t > lift.t + 3) break;
  }
  const D = sim.damage ? sim.damage() : null;
  const pre = rows.filter(r => !cap || r.t <= cap.t);
  const minP = pre.length ? pre.reduce((m, r) => r.pitch < m.pitch ? r : m, pre[0]) : null;
  const maxP = pre.length ? pre.reduce((m, r) => r.pitch > m.pitch ? r : m, pre[0]) : null;
  const Vmax = pre.length ? Math.max(...pre.map(r => r.V)) : 0;
  const bins = [10, 20, 30, 40, 50, 60, 80, 100].map(b => { const q = pre.filter(r => Math.abs(r.V * 3.6 - b) <= 5 && r.t > 0.5); if (!q.length) return null; const m = k => +(q.reduce((s, r) => s + (+r[k] || 0), 0) / q.length).toFixed(3); return { kmh: b, n: q.length, dr: m('dr'), da: m('da'), sw: m('sw'), Rw: m('Rw'), Q: m('Q'), r: m('r'), swSc: m('swSc'), swMr: m('swMr'), dHdg: m('dHdg'), bank: m('bank') }; }).filter(Boolean);
  const at4 = rows.find(r => r.t >= 4) || rows[rows.length - 1];
  return { bins, plane: PLANE, mode, exp: opt('exp', ''), at4: at4 ? { bank: at4.bank, dHdg: at4.dHdg, r: at4.r, V: at4.V } : null, lane: lane ? (lane.name || lane.id) : null, mass: g0.mass, flap0: g0.flap,
    capsize: cap ? { t: cap.t, V: cap.V, kmh: +(cap.V * 3.6).toFixed(1), pitch: cap.pitch, bank: cap.bank } : null,
    liftoff: lift ? { t: lift.t, V: lift.V } : null, pitchMin: minP ? { p: minP.pitch, t: minP.t, V: minP.V } : null,
    pitchMax: maxP ? { p: maxP.pitch, t: maxP.t } : null, Vmax: +Vmax.toFixed(1), tEnd: +t.toFixed(1), endPhase: H.ap.phase,
    broken: D ? (D.breaks || 0) : null, rows };
}
const res = [];
for (const m of MODES) {
  const r = one(m);
  const c = r.capsize, l = r.liftoff;
  console.log(['ROW', r.plane.padEnd(6), m.padEnd(6), 'BUD ' + (BUD || 'old'), c ? 'CAPSIZE t ' + c.t + ' s at ' + c.kmh + ' km/h (pitch ' + c.pitch + ', bank ' + c.bank + ')' : l ? 'LIFTOFF t ' + l.t + ' s at ' + (l.V * 3.6).toFixed(0) + ' km/h' : 'neither (' + r.endPhase + ', Vmax ' + (r.Vmax * 3.6).toFixed(0) + ' km/h)',
    '| pitch min ' + (r.pitchMin ? r.pitchMin.p + ' @' + r.pitchMin.t + ' s ' + (r.pitchMin.V * 3.6).toFixed(0) + ' km/h' : '-') + ' max ' + (r.pitchMax ? r.pitchMax.p : '-'),
    '| @4s bank ' + (r.at4 ? r.at4.bank + ' hdg ' + r.at4.dHdg + ' r ' + r.at4.r : '-'),
    '| flap0 ' + r.flap0 + ' mass ' + r.mass + ' broken ' + r.broken + ' lane ' + r.lane + (r.exp ? ' EXP ' + r.exp : '')].join(' '));
  if (argv.includes('--bins')) for (const b of r.bins) console.log('BIN', r.plane, m, r.exp || '-', JSON.stringify(b));
  res.push(r);
}
if (OUT) fs.writeFileSync(OUT, JSON.stringify(res));
