// GLIDERS (WS-524) repro probe: the game's own glider files (the plane list's, through _load_build's game chain), each
// launch the page offers, the pilot to the Glider Field (w23). Mirrors app.js towTick / pushTick / winch and GATE TOW / WINCH.
// node tools/glider_probe.js <ls4|archae> <cartow|winch|push|self> [to=w23] [--T=900] [--trace]
'use strict';
const path = require('path'), fs = require('fs');
const ROOT = path.join('/workspace/wt/hk-card/flyDiy/tools', '..'), T = '/workspace/wt/hk-card/flyDiy/tools';
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js')), LB = require(path.join(T, '_load_build.js'));
const V = require(path.join(ROOT, 'src/vehicle/vehicle.js')), Dr = require(path.join(ROOT, 'src/vehicle/vehicle_drive.js'));
const VI = require(path.join(ROOT, 'src/vehicle/vehicle_island.js')), TW = require(path.join(ROOT, 'src/vehicle/tow.js')), WI = require(path.join(ROOT, 'src/vehicle/winch.js'));
const [plane, mode, toId0] = process.argv.slice(2).filter(a => !a.startsWith('--'));
const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : null; };
const TRACE = process.argv.includes('--trace'), TRACE_DT = Math.max(1 / 60, +(arg('dt') || 5)), TMAX = +(arg('T') || 900), toId = toId0 || 'w23';
const FILES = { ls4: 'builds/candidates/ls4_2026-11.json', archae: 'builds/archaeopteryx_2026-11-10.json' };
const f = (x, n = 1) => (x == null || !isFinite(x)) ? '-' : (+x).toFixed(n);

const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const aero = id => W.aerodromes.find(a => a.id === id);
const aH = aero('HOME'), aTo = aero(toId);
if (!aTo) throw new Error('no aerodrome ' + toId + ' in the jolene world');
const lb = LB.loadBuild(FILES[plane]);
// (A4 isolation: --hook=N overrides the card's tow hook row, 0 none / 1 nose / 2 CG, the line force row cleared with it; --noline: the lineup and the hands, no line and no car)
if (arg('hook') != null) { const hk = +arg('hook'); lb.spec.gear = Object.assign({}, lb.spec.gear); delete lb.spec.gear.towLineDaN; if (hk > 0) lb.spec.gear.towHook = ['nose', 'cg'][hk - 1]; else delete lb.spec.gear.towHook; if (lb.spec.cage) { lb.spec.cage = Object.assign({}, lb.spec.cage, { towHook: hk, towLine: 0 }); } console.log('OVERRIDE towHook ' + hk + ' (line force row cleared)'); }
const NOLINE = process.argv.includes('--noline');
const def = C.buildGen(C.genMigrateSpec(lb.spec)); 
const sim = C.makeSim(def, W); sim.reset(0);
const sheet = C.machineSheet(def);
// (the user 22 Dec on the LS4's tow: 'a far too high AoA'): the WING's angle of attack (the body's + the wing's incidence) against its stall
const PW = def.params && def.params.polarWing, INC = ((def.spec.wing && def.spec.wing.incidence) || 0) * Math.PI / 180, A_ST = PW ? PW.aStall : null;
const aW = () => (sim.out.alpha || 0) + INC;
console.log('WING stall AoA ' + (A_ST != null ? (A_ST * 57.3).toFixed(1) : '-') + ' deg (incidence ' + (INC * 57.3).toFixed(1) + ' deg), Vs ' + (sheet.Vs || 0).toFixed(1) + ' m/s');
console.log('PLANE ' + plane + ' ' + FILES[plane] + ' mass ' + f(sim.totalM, 0) + ' kg, Vs ' + f(sheet.Vs) + ' m/s, engines ' + (sim.eng ? sim.eng.length : 0) + ', damage ' + (sim.damage ? 'on' : 'n/a') + '; to ' + toId + ' ' + aTo.name + ' (' + aTo.len + ' m ' + (aTo.surf || '') + ', elev ' + f(aTo.elev, 0) + ')');

// the place and the direction (as the page: placeAtLineup on the start field)
function lineUp(a, x, z, hdg) { sim.reset(0); C.placeAtLineup(sim, a, { x, z, hdg }, W, def.refs); for (let i = 0; i < 120; i++) sim.step(1 / 60); }
const ap = C.makePilot(sim, def, W);
let line = null, car = null, D = null, drv = null, hands = null, pushF = null, start = null, x0 = 0, z0 = 0;
const engOff = () => { if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'off' }); };
if (mode === 'self') {
  start = aTo; ap.setRoute(aTo, aTo);
  // the game's lineup pose (the pilot's own) on the Glider Field
  const lp = C.lineupPose ? C.lineupPose(aTo, W) : null;
  if (lp) lineUp(aTo, lp.x, lp.z, lp.hdg); else { const ux = Math.cos(aTo.hdg), uz = Math.sin(aTo.hdg); lineUp(aTo, aTo.x - ux * (aTo.len / 2 - 15), aTo.z - uz * (aTo.len / 2 - 15), aTo.hdg); }
  ap.reEngage ? null : null;
} else if (mode === 'push') {
  const alt = aero('tw_ski'); start = alt;
  const ux = Math.cos(alt.hdg), uz = Math.sin(alt.hdg); x0 = alt.x + ux * (alt.len / 2 - 120); z0 = alt.z + uz * (alt.len / 2 - 120);
  lineUp(alt, x0, z0, alt.hdg + Math.PI); engOff();
  pushF = [-ux, -uz]; hands = TW.makeTowHands(sim, { ground: alt.elev }); ap.setRoute(alt, aTo);
} else {
  start = aH;
  const G = Dr.vehRoadGraph(VI.vehIslandFromWorld(W, { siteOf: C.siteOf, fieldName: C.fieldName, town: null, from: [C.siteOf('HOME').stand.x, C.siteOf('HOME').stand.z] }).spec);
  const P0 = G.places['rwy:HOME:0'], P1 = G.places['rwy:HOME:1'], dl = Math.hypot(P1.x - P0.x, P1.z - P0.z), dx = (P1.x - P0.x) / dl, dz = (P1.z - P0.z) / dl;
  x0 = P0.x; z0 = P0.z;
  let hdg = Math.atan2(dz, dx); lineUp(aH, P0.x, P0.z, hdg);
  let xA = sim.axes()[0]; if (-xA[0] * dx - xA[2] * dz < 0) { hdg += Math.PI; lineUp(aH, P0.x, P0.z, hdg); }
  engOff(); ap.setRoute(aH, aTo);
  if (mode === 'cartow' && NOLINE) { hands = TW.makeTowHands(sim, { ground: W.terrainH(x0, z0) }); console.log('NOLINE: the lineup and the hands, no line, no car'); }
  else if (mode === 'cartow') {
    const plan = TW.towPlan(def, sheet.Vs, sim.totalM);   // (drive_mode.js towStart: the glider's own line force when its card gives one)
    const hook = TW.towHookNodes(sim), hp = [0, 0]; for (const i of hook) { hp[0] += sim.p[i * 3] / hook.length; hp[1] += sim.p[i * 3 + 2] / hook.length; }
    const SHEET = require(path.join(ROOT, 'src/cars/car_conquer.json'));
    car = V.makeVehicle(V.vehicleDef(SHEET), W); const rear = car.def.foot.rear, L0 = 400;
    car.place(hp[0] + dx * (L0 - 2 + rear), hp[1] + dz * (L0 - 2 + rear), Math.atan2(dz, dx)); for (let i = 0; i < 30; i++) car.step(1 / 60);
    D = Dr.makeDriver(car, G, { vCruise: plan.v }); D.setDest('rwy:HOME:1');
    line = TW.makeTowLine(sim, car, { L0, hook, weak: plan.weak, groundAt: (x, z) => W.terrainH(x, z) }); drv = TW.makeTowDriver(D, line, plan, sim);
    hands = TW.makeTowHands(sim, { ground: W.terrainH(hp[0], hp[1]), maxPitch: plan.maxPitch, pull: plan.pull });
    console.log('TOW plan v ' + f(plan.v) + ' m/s, pull ' + f(plan.pull, 2) + ' x W' + (plan.lineN ? ' (the card\'s ' + f(plan.lineN / 10, 0) + ' daN)' : '') + ', weak ' + f(line.weak / 1000, 1) + ' kN, hook nodes ' + hook.length);
  } else if (mode === 'winch') {
    const hook = WI.winchHookNodes(sim); let hx = 0, hz = 0; hook.nodes.forEach((i, k) => { hx += sim.p[i * 3] * hook.w[k]; hz += sim.p[i * 3 + 2] * hook.w[k]; });
    const L = 1000, ax = hx + dx * L, az = hz + dz * L, anchor = [ax, W.terrainH(ax, az) + WI.WINCH_FAIRLEAD.y, az];
    const WL = WI.winchLimits ? WI.winchLimits(def) : {};   // (winch_mode.js winchStart)
    const vT = Math.max(1.6 * sheet.Vs, def.params.ap.VClimb * 1.15), wn = WI.makeWinch({ anchor, Fmax: WL.Fmax });
    line = WI.makeWinchLine(sim, wn, { hook, vTarget: vT, weak: WL.weak, groundAt: (x, z) => W.terrainH(x, z) });
    hands = WI.makeWinchHands(sim, { ground: W.terrainH(hx, hz), vMin: 1.25 * sheet.Vs });
    console.log('WINCH vT ' + f(vT) + ' m/s, weak ' + f(line.weak / 1000, 1) + ' kN, hook nodes ' + hook.nodes.length);
  }
}
const g0 = W.terrainH(sim.cgPos()[0], sim.cgPos()[2]);
// THE GEAR vs THE GROUND at rest: the lowest node and each wheel/skid contact against the terrain under it
{ let lo = Infinity, li = -1; for (let i = 0; i < sim.n; i++) { const h = sim.p[i * 3 + 1] - W.terrainH(sim.p[i * 3], sim.p[i * 3 + 2]); if (h < lo) { lo = h; li = i; } }
  console.log('REST lowest node ' + li + ' at ' + f(lo, 3) + ' m above the ground; wheels on ground ' + sim.wheelsOnGround() + '; pitch ' + f(-Math.asin(sim.axes()[0][1]) * 57.3) + ' deg'); }

const dt = 1 / 60, R = { lift: null, rel: null, handed: null, bad: false, maxH: 0, lineMax: 0, gPk: 0, still: 0 };
let lastPh = null, brk0 = 0;
for (let fr = 0; fr < TMAX * 60; fr++) {
  const t = fr * dt;
  if (line) line.before();
  if (mode === 'self') { if (fr === 0) ap.reEngage ? ap.reEngage({ phase: 'TAKEOFF' }) : 0; ap.update(dt); }
  else {
    if (!R.handed) {
      const cg = sim.cgPos(), agl = cg[1] - W.terrainH(cg[0], cg[2]);
      if (mode === 'push' ? (R.lift && agl > 30) : (line && !line.on && R.rel && t - R.rel.t > 2)) { R.handed = { t, agl }; ap.reEngage({ phase: 'CLIMB' }); }
    }
    if (R.handed) ap.update(dt);
    else if (mode === 'push') { if (t < 4) { const J = 400 / sim.totalM * dt; for (let i = 0; i < sim.n; i++) sim.impulse(i, pushF[0] * J * sim.m[i], 0, pushF[1] * J * sim.m[i]); } hands(null, dt); }
    else hands(line, dt);
  }
  sim.step(dt);
  if (line) line.after(dt);
  if (drv) drv.step(dt);
  if (D) { D.step(dt); car.step(dt); }
  if (sim.stats().bad) { R.bad = true; console.log('SIM BAD at ' + f(t) + ' s'); break; }
  const cg = sim.cgPos(), cv = sim.cgVel(), agl = cg[1] - W.terrainH(cg[0], cg[2]), Vg = Math.hypot(...cv);
  R.maxH = Math.max(R.maxH, agl);
  if (line && line.Tmax) R.lineMax = Math.max(R.lineMax, line.Tmax);
  if (!R.lift && t > 1 && !sim.wheelsOnGround()) { R.lift = { t, V: Vg, x: Math.hypot(cg[0] - x0, cg[2] - z0) }; console.log(f(t).padStart(6) + ' LIFT-OFF ' + f(Vg) + ' m/s, ' + f(R.lift.x, 0) + ' m from the start'); }
  if (line && !line.on && !R.rel) { R.rel = { t, agl, why: line.released }; console.log(f(t).padStart(6) + ' RELEASED ' + f(agl, 0) + ' m (' + line.released + '), line max ' + f(R.lineMax / 1000, 2) + ' kN'); }
  if (A_ST && line && line.on && Vg > 0.8 * (sheet.Vs || 0)) { const q = aW() / A_ST; if (!R.aPk || q > R.aPk.q) R.aPk = { q, t, agl, V: Vg, pitch: -Math.asin(sim.axes()[0][1]) * 57.3, T: line.T }; }   // (the peak wing AoA on the line)
  const Dm = sim.damage ? sim.damage() : null;
  if (Dm && Dm.breaks > brk0) { console.log(f(t).padStart(6) + ' BREAK x' + (Dm.breaks - brk0) + ' (total ' + Dm.breaks + ') agl ' + f(agl, 1) + ' V ' + f(Vg) + ' gPeak ' + f(Dm.gPeak, 1) + ' first ' + JSON.stringify(Dm.firstBreak).slice(0, 200)); brk0 = Dm.breaks; }
  if (ap.phase !== lastPh && (R.handed || mode === 'self')) { console.log(f(t).padStart(6) + ' PHASE ' + ap.phase + ' agl ' + f(agl, 0) + ' V ' + f(Vg)); lastPh = ap.phase; }
  const pNow = -Math.asin(sim.axes()[0][1]) * 57.3, qNow = R.p0 == null ? 0 : (pNow - R.p0) / dt; R.p0 = pNow;   // (the pitch rate, deg/s, frame to frame)
  if (TRACE && fr % Math.max(1, Math.round(TRACE_DT * 60)) === 0) console.log(f(t).padStart(6) + '   h ' + f(agl, 0) + ' V ' + f(Vg) + ' vs ' + f(cv[1]) + ' pitch ' + f(-Math.asin(sim.axes()[0][1]) * 57.3, 0) + ' bank ' + f(Math.asin(sim.axes()[2][1]) * 57.3, 0) + ' aoa ' + f(aW() * 57.3, 1) + (A_ST ? ' (' + f(100 * aW() / A_ST, 0) + '% of stall)' : '') + ' V/Vs ' + f(Vg / (sheet.Vs || 1), 2) + (line ? ' line ' + (line.on ? 'on ' + f((line.T || 0) / 1000, 2) + ' kN' : 'off') : '') + ' q ' + f(qNow, 1) + ' nz ' + f(sim.out && sim.out.nz, 2) + ' de ' + f(sim.ctl.de, 2) + ' thr ' + f(sim.ctl.thr || 0, 2) + (R.handed ? ' ' + ap.phase : '') + ' to ' + f(Math.hypot(cg[0] - aTo.x, cg[2] - aTo.z), 0) + ' m');
  if (TRACE && Dm && Dm.breaks && !R.capShown && sim.damageCaps) { R.capShown = true; const K = sim.damageCaps(), b = Dm.firstBreak.beam; console.log('       first break beam ' + b + ' cap tension ' + f(K.FY[b] / 1000, 2) + ' kN, compression ' + f(K.FC[b] / 1000, 2) + ' kN'); const bm = def.beams && def.beams[b]; if (bm) { const na = def.nodes[bm.a || bm[0]], nb = def.nodes[bm.b || bm[1]]; console.log('       its ends ' + JSON.stringify([bm.a ?? bm[0], na && na.tag, na && na.p.map(v => +v.toFixed(2)), bm.b ?? bm[1], nb && nb.tag, nb && nb.p.map(v => +v.toFixed(2))]) + ' cls ' + bm.cls + ' L ' + f(bm.L, 3)); } }
  if (Dm && Dm.crashed) { console.log(f(t).padStart(6) + ' CRASHED: ' + Dm.reason + ' at ' + JSON.stringify(Dm.at)); break; }
  if (ap.phase === 'STOPPED' && (R.handed || mode === 'self')) break;
  if (t > 10 && sim.wheelsOnGround() && Vg < 0.3) { if (++R.still > 600) { console.log(f(t).padStart(6) + ' STOPPED STILL on its wheels, ' + f(Math.hypot(cg[0] - x0, cg[2] - z0), 0) + ' m from the start'); break; } } else R.still = 0;
}
const cg = sim.cgPos(), near = W.aerodromes.map(a => ({ id: a.id, d: Math.hypot(cg[0] - a.x, cg[2] - a.z) })).sort((a, b) => a.d - b.d)[0];
const surf = W.surface ? W.surface(cg[0], cg[2]) : null, Dm = sim.damage ? sim.damage() : {};
const Ld = ap.report.landing, Gd = ap.report.glider;
if (R.aPk) console.log('AOA PEAK on the line: ' + f(100 * R.aPk.q, 0) + '% of the stall AoA at t ' + f(R.aPk.t) + ' s, agl ' + f(R.aPk.agl, 0) + ' m, V ' + f(R.aPk.V) + ' m/s (' + f(R.aPk.V / (sheet.Vs || 1), 2) + ' Vs), pitch ' + f(R.aPk.pitch, 0) + ' deg, line ' + f(R.aPk.T / 1000, 2) + ' kN');
console.log('END ' + plane + ' ' + mode + ': phase ' + ap.phase + ', outcome ' + ap.report.outcome + '; at ' + near.id + ' (' + f(near.d, 0) + ' m from its centre), surface ' + surf + ', wet ' + (sim.hydro && sim.hydro.wet ? sim.hydro.wet() : '?') +
  '; breaks ' + (Dm.breaks || 0) + ', yields ' + (Dm.yields || 0) + ', crashed ' + !!Dm.crashed + (Dm.reason ? ' (' + Dm.reason + ')' : '') + ', gPeak ' + f(Dm.gPeak, 1) +
  '; glider ' + (Gd ? Gd.field + ' ' + Gd.stages.map(q => q.stage).join('>') : '-') + '; landing ' + (Ld ? (Ld.onStrip ? 'ON ' : 'OFF ') + (Ld.field || '') + ' sink ' + f(Ld.sink, 2) : '-') +
  '; phases ' + (ap.report.phases || []).map(q => q.phase).join('>'));
// ---- WORKER-10 addition (deform-hookcase): at exit, the peak share (peak force / the member's cap) of the hook area, beam 46, the top 10
process.on('exit', () => { try {
  const PK = sim.damagePeak && sim.damagePeak(), CP = sim.damageCaps && sim.damageCaps(), Dm = sim.damage ? sim.damage() : {};
  if (!PK || !CP) { console.log('HOOKSHARE n/a (no damage peaks)'); return; }
  const rf = def.refs || {}, h0 = Array.isArray(rf.towHook) ? rf.towHook[0] : rf.towHook; const gearN = new Set([].concat(rf.mains || [], rf.tw != null ? [rf.tw] : []));
  const hk = new Set(); if (h0 != null && h0 >= 0) { const P0 = def.nodes[h0].p; def.nodes.forEach((nd, i) => { if (!gearN.has(i) && Math.hypot(nd.p[0] - P0[0], nd.p[1] - P0[1], nd.p[2] - P0[2]) <= 0.3) hk.add(i); }); hk.add(h0); }
  const tg = i => def.nodes[i].tag || '';
  const sh = def.beams.map((b, i) => ({ i, tags: tg(b.a) + '-' + tg(b.b), cls: b.cls, st: CP.FY[i] > 0 ? PK.t[i] / CP.FY[i] : 0, sc: CP.FC[i] > 0 ? PK.c[i] / CP.FC[i] : 0, hook: hk.has(b.a) || hk.has(b.b), pt: PK.t[i], pc: PK.c[i], fy: CP.FY[i], fc: CP.FC[i] }));
  const r = x => Math.max(x.st, x.sc), fmt = x => x.i + ' ' + x.tags + ' ' + x.cls + ' t ' + (x.pt / 1000).toFixed(2) + '/' + (x.fy / 1000).toFixed(2) + 'k = ' + x.st.toFixed(3) + ', c ' + (x.pc / 1000).toFixed(2) + '/' + (x.fc / 1000).toFixed(2) + 'k = ' + x.sc.toFixed(3);
  const H = sh.filter(x => x.hook).sort((a, b) => r(b) - r(a));
  console.log('HOOKSHARE hook nodes ' + [...hk].map(i => i + ':' + tg(i)).join(' ') + '; ' + H.length + ' members touch them; damage: breaks ' + (Dm.breaks || 0) + ', yields ' + (Dm.yields || 0) + ', firstBreak ' + JSON.stringify(Dm.firstBreak) + ', firstYield ' + JSON.stringify(Dm.firstYield) + ', broken ' + JSON.stringify((Dm.broken || []).slice(0, 20)));
  console.log('HOOKSHARE beam 46: ' + fmt(sh[46]));
  console.log('HOOKSHARE hook-area peak shares (top 12):'); for (const x of H.slice(0, 12)) console.log('  ' + fmt(x));
  console.log('HOOKSHARE whole airframe peak shares (top 10):'); for (const x of sh.slice().sort((a, b) => r(b) - r(a)).slice(0, 10)) console.log('  ' + fmt(x) + (x.hook ? ' [hook]' : ''));
} catch (e) { console.log('HOOKSHARE threw ' + e.message); } });
process.on('exit', () => { try { const CP = sim.damageCaps(), c = def.cert; console.log('CAPS beam 46 in the sim: FY ' + (CP.FY[46] / 1000).toFixed(3) + 'k FC ' + (CP.FC[46] / 1000).toFixed(3) + 'k KAP ' + (CP.KAP ? CP.KAP[46] : '-') + '; def.cert v ' + (c && c.v) + ' Ft ' + (c ? (c.Ft[46] / 1000).toFixed(3) : '-') + 'k Fc ' + (c ? (c.Fc[46] / 1000).toFixed(3) : '-') + 'k names ' + (c && c.names ? c.names.length : '-')); } catch (e) { console.log('CAPS threw ' + e.message); } });
process.on('exit', () => { try { const b = sim.beams[46], CP = sim.damageCaps(), c = def.cert; const pick = o => { const r = {}; for (const k of ['fy0', 'fyM', 'fc0', 'ecu', 'yielded', 'broken', 'kink', 'cls', 'seam', 'A', 'k']) if (o && o[k] !== undefined) r[k] = o[k]; return r; };
  console.log('B46 sim.beams[46] ' + JSON.stringify(pick(b)) + '; caps FY ' + (CP.FY ? CP.FY[46] : '-') + ' FC ' + (CP.FC ? CP.FC[46] : '-') + ' KAP ' + (CP.KAP ? CP.KAP[46] : '-') + '; def.cert v ' + (c && c.v) + ' Ft ' + (c ? c.Ft[46] : '-') + ' Fc ' + (c ? c.Fc[46] : '-') + ' byC ' + (c && c.byC ? c.names[c.byC[46]] : '-') + ' names ' + (c && c.names ? c.names.length : '-')); } catch (e) { console.log('B46 threw ' + e.message); } });
