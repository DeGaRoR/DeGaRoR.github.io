#!/usr/bin/env node
// _contact_check.js — GATE CONTACT (A6-GROUND G1000-G1004, the Jolene playtest: "the planes feel floaty when taxiing").
//
// The wheels stand on terrainH (30_solver.js). What the eye sees under a tyre is the drawn tyre on the drawn ground.
// This gate holds the three things A6-GROUND made agree, on the shipped sources (pavement.js, contact_shadow.js, the
// core), never a copy:
//   1. THE PAVEMENT IS DRAWN AT terrainH WHERE THE WHEELS ROLL (G1001, pavement.js). On the game's patch (sinkD0 given)
//      the lift is the side's: liftK 1 at the edge and outside, 0 from SINK.liftIn in; a row pinned there on strips and
//      roads; the ground patch drops SINK.pre by the same law (sinkAt), so the pavement stands over the ground by what
//      it always did. Measured on Jolene's own strips, roads and aprons (built with the page's arguments, the premises
//      composed off tools/fixtures/island_jolene.json): the drawn surface past liftIn within 10 mm of terrainH at p95,
//      and never a point of it within 5 mm of the drawn ground patch where it was not already on master (a ratchet).
//      The analytic world's strips (no sinkD0) keep their constant lift.
//   2. THE DRAWN TYRE IS ON ITS NODE (G1000, tools/ground_gap.js's arithmetic): the stock build at rest on flat ground,
//      every wheel's drawn bottom within 8 mm of the ground (the join's snapshot posed by poseModel's law).
//      [only with --drawn: ~15 s of the headless editor; the battery row runs the rest]
//   3. THE CONTACT SHADOWS (G1002 + G2055 WHEEL-AO, contact_shadow.js): at rest a blob (core + halo) under each wheel and one under
//      the body; lifted, the strength falls with the height and is gone at `reach`; none on floats; update() writes
//      the instance on the ground's plane at the wheel; one InstancedMesh, depthWrite off, drawn after the pavement;
//      app.js poses them after poseModel, build.js ships the module.
//
//   4. NOTHING LOOSE ON A PAVEMENT (G1003): pavedNear and its three dressers.
//   5. THE DRAWN GROUND UNDER THE WHEELS (GROUND-LATTICE G1540-G1543, tools/ground_drawn.js): the premises' patch at
//      terrainH where the wheels roll (its 2 cm only inside the lots' zones), no pit past a dead-end road (pavedAt's
//      roads end square, as their ribbons), TW_DRAW_DROP 0, the stock build's tyres on the drawn ground at every stand.
//
//   node tools/_contact_check.js [--drawn]   -> "GATE CONTACT: PASS|FAIL", exit 1 on FAIL
'use strict';
const fs = require('fs');
const path = require('path');
const T = __dirname, ROOT = path.join(T, '..');
let fails = 0;
const ok = (c, msg, extra) => { console.log((c ? '  ok   ' : '  FAIL ') + msg + (extra !== undefined ? '  (' + extra + ')' : '')); if (!c) fails++; };
const THREE = require(path.join(ROOT, 'vendor', 'three.min.js'));
const PAV = require(path.join(ROOT, 'src', 'viewer', 'pavement.js'));
const CS = require(path.join(ROOT, 'src', 'viewer', 'contact_shadow.js'));
const C = require(path.join(T, 'flight_core.js'));

// ---- 1. the lift law -------------------------------------------------------------------------------------------
{
  const L = PAV.SINK.liftIn;
  ok(L > 0 && L <= 2, 'SINK.liftIn is a metre or two', L);
  ok(PAV.liftK(-0.5, 0.5) === 1 && PAV.liftK(0, 0.5) === 1, 'the side and the edge keep the whole lift');
  ok(PAV.liftK(L, 0.5) === 0 && PAV.liftK(L + 3, Infinity) === 0 && PAV.liftK(L, 6.6) === 0, 'from liftIn in the lift is 0 on every class (concrete, grass, gravel)');
  let pairOk = true;
  for (let d = 0; d <= L; d += 0.05) { const lost = 0.07 * (1 - PAV.liftK(d, 0.5)), sunk = PAV.sinkAt(d, 0.5); if (sunk + 1e-9 < lost) pairOk = false; }
  ok(pairOk, 'the ground sinks at least what the pavement lost (SINK.pre by the same law), 0..liftIn');
  ok(PAV.sinkAt(0.5 + 3, 0.5) === PAV.SINK.S, 'the deep sink still reaches S past d0 + ramp');
  const flat = (x, z) => 0.3 * Math.sin(x / 40) + 0.2 * Math.cos(z / 55);
  const g = PAV.stripGeometry(THREE, { len: 400, wid: 24, hdg: 0.7, cx: 10, cz: -20, heightAt: flat, lift: 0.07, resU: 6, resV: 4, sinkD0: 0.5 });
  const P = g.attributes.position.array, A = g.attributes.aPav.array;
  let worst = 0, pinned = false;
  for (let i = 0; i < P.length / 3; i++) { const dE = A[i * 4 + 2]; if (Math.abs(dE - L) < 1e-3) pinned = true; if (dE >= L - 1e-6) worst = Math.max(worst, Math.abs(P[i * 3 + 1] - flat(P[i * 3], P[i * 3 + 2]))); }
  ok(pinned, 'a strip on the patch pins a row at liftIn inside its edge');
  ok(worst < 1e-5, 'every strip vertex from liftIn in is AT heightAt', worst.toExponential(1));
  const g0 = PAV.stripGeometry(THREE, { len: 400, wid: 24, hdg: 0.7, cx: 10, cz: -20, heightAt: flat, lift: 0.07, resU: 6, resV: 4 });
  const P0 = g0.attributes.position.array; let lift0 = Infinity;
  for (let i = 0; i < P0.length / 3; i++) lift0 = Math.min(lift0, P0[i * 3 + 1] - flat(P0[i * 3], P0[i * 3 + 2]));
  ok(Math.abs(lift0 - 0.07) < 1e-5, 'off the patch (no sinkD0) a strip keeps its constant lift', lift0.toFixed(4));
  // Jolene, as the page draws it: tools/ground_surface.js's survey (the same builders, the same arguments)
  const { execFileSync } = require('child_process');
  const grid = execFileSync(process.execPath, [path.join(T, 'ground_surface.js'), '--grid'], { encoding: 'utf8', maxBuffer: 1 << 24 });
  const row = k => { const m = new RegExp('^\\s+' + k.replace(/[:.]/g, '\\$&') + '\\s+n\\s+(\\d+)\\s+mean\\s+(\\S+)\\s+p5\\s+(\\S+)\\s+p95\\s+(\\S+)', 'm').exec(grid); return m ? { n: +m[1], mean: +m[2], p5: +m[3], p95: +m[4] } : null; };
  // (MAPREDS-d, 6 Dec, A NAMED COST - USER CONTENT, as GATE TERRAINMATCH's BUMPINESS rows (A0's ruling, DIRT-STRIP): the gravel
  //  strips are the user's bumpiest - w6 at micro chaos 0.8 (c22b52c1c AFB-0220-B2 + BUMPINESS, the user 16 Nov ~23:00) and
  //  xw_rough at 0.55 (AFB-0220): a ribbon draped over its own bumps leaves mm between its rows and terrainH - w6's |gap| p95
  //  61.5 mm, the class's p5 -17.0 / p95 11.8 mm on master 1e57761cf. The gravel class only; every other class keeps 10 mm)
  const BOUND = { 'strip:gravel': { p5: -18, p95: 12.5, why: 'BUMPINESS: w6 at chaos 0.8 (c22b52c1c, user content), xw_rough 0.55' } };
  for (const k of ['road', 'apron', 'strip:concrete', 'strip:gravel', 'strip:grass']) {
    const r = row(k), Bd = BOUND[k] || { p5: -10, p95: 10 };
    ok(r && r.n > 1000 && Math.abs(r.mean) < 5 && r.p95 < Bd.p95 && r.p5 > Bd.p5, 'Jolene ' + k + ' past liftIn: the drawn surface within ' + (Bd.why ? Bd.p5 + '..' + Bd.p95 : '10') + ' mm of terrainH (p5..p95)' + (Bd.why ? ' [ALLOW: ' + Bd.why + ']' : ''), r ? 'n ' + r.n + ', mean ' + r.mean + ', p5 ' + r.p5 + ', p95 ' + r.p95 + ' mm' : 'no row');
  }
  const sep = execFileSync(process.execPath, [path.join(T, 'ground_surface.js'), '--sep'], { encoding: 'utf8', maxBuffer: 1 << 24 });
  // master b78f8d0c's counts of pavement points within 5 mm of the drawn ground (the 0.5 m grid), +10 % and +20 slack
  // (G3020, 13 Oct: RE-TAKEN on the user's rev 28 (train 52-ab's run) - their own pavement: roads r39-r45, areas a24-a30, r1-r6
  //  and tw_r_access paved, y_pad reshaped; master's were 6 / 98 / 19 / 257 / 2862 with G1001's allowances 30 (apron edge) and
  //  90 (road band). The class's n is printed beside the count: read it as a rate when the record grows again)
  // (MAPREDS-d, 6 Dec: RE-TAKEN ON MASTER 1e57761cf - USER CONTENT since rev 28 (13 Oct): the aprons added since and their points
  //  within 5 mm, measured by mesh (ground_surface.js --sep, GS_DUMP): apron side - the user's AFB 30 save 705591966's a41 161, the
  //  mine pads mn_y_stand_d / mn_y_garage_d 149 (LOT-CLEAR 5b186ab2b, MINE-GARAGE-PAD 6eb5db30f), the AFB-0220-B2 slabs xw_a_slab* 114
  //  (c22b52c1c), CABIN STRIP's a31 37 (eb451c6ce), SKYLINE-RESORT's tw_m_park 37 (2ccdb8007): 498 against the class's +430 (1779 ->
  //  2209); apron edge 663 -> 879 (the same aprons: xw_a_slab* 51, mn_y_* 50); grass edge 0 -> 57 (the user's AFB 30 strips
  //  w16-w18, 705591966, 56, and nv_strip 1). The rates: apron side 2209 of 118 897, apron edge 879 of 197 389)
  const BASE = { 'apron edge': 879, 'apron side': 2209, 'road band': 196, 'road edge': 331, 'road side': 7528, 'concrete edge': 0, 'concrete band': 0, 'concrete side': 0, 'gravel edge': 0, 'grass edge': 57 };
  const ALLOW = {};
  for (const k in BASE) {
    const m = new RegExp('^\\s+' + k + '\\s+n.*under 5 mm (\\d+)', 'm').exec(sep), n = m ? +m[1] : NaN;
    const mn = new RegExp('^\\s+' + k + '\\s+n\\s*(\\d+)', 'm').exec(sep), of = mn ? ' of ' + mn[1] : '';
    const lim = ALLOW[k] != null ? ALLOW[k] : Math.round(BASE[k] * 1.1) + 20;
    ok(n <= lim, 'Jolene ' + k + ': pavement points within 5 mm of the ground no more than rev 28\'s ' + BASE[k] + ' (+ slack)', n + of + ' <= ' + lim);
  }
}

// ---- 2. the drawn tyre on its node (headless editor, opt-in) ----------------------------------------------------
if (process.argv.includes('--drawn')) {
  const { execFileSync } = require('child_process');
  const out = JSON.parse(execFileSync(process.execPath, [path.join(T, 'ground_gap.js'), '--build', 'stock', '--json'], { encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n').filter(l => l.trim()).slice(-1)[0] === ']' ? execFileSync(process.execPath, [path.join(T, 'ground_gap.js'), '--build', 'stock', '--json'], { encoding: 'utf8', maxBuffer: 1 << 26 }) : '[]');
  const w = out[0] ? out[0].wheels : [];
  ok(w.length === 3, 'the stock build has three drawn wheels', w.length);
  // G1383 drew a taildragger's tail gear app.js's TW_DRAW_DROP (20 mm) under its node; G1543 put the dial back to 0
  for (const x of w)
    ok(Math.abs(x.drawnMm) < 8, 'stock ' + x.kind + ': the drawn tyre on the ground at rest (TW_DRAW_DROP 0: G1543)', x.drawnMm + ' mm');
}

// ---- 3. the contact shadows -----------------------------------------------------------------------------------
{
  const def = C.buildGen(JSON.parse(JSON.stringify(C.GEN_DEFAULT)));
  const flat = { terrainH: () => 0, waterH: () => -Infinity };
  const sim = C.makeSim(def, null);
  sim.reset(0); if (sim.stance) sim.stance();
  for (let i = 0; i < 360; i++) sim.step(1 / 60);
  const xa = sim.axes()[0], ax = [xa[0], xa[2]];
  const b0 = CS.blobsFor(sim, def, flat, { axis: ax });
  const nW = def.refs.mains.length + (def.refs.tw >= 0 ? 1 : 0);
  ok(b0.length === nW + 1, 'at rest: a blob under each wheel and one under the body', b0.length + ' for ' + nW + ' wheels');
  ok(b0.slice(0, nW).every(b => b.a > 0.9 * CS.S.a * CS.S.halo && b.core > 0.9 * CS.S.a * CS.S.core), 'at rest the wheels\' blobs are at full strength (halo and core, G2055)', b0.map(b => b.a.toFixed(2) + '/' + b.core.toFixed(2)).join(' '));
  const wIds = def.refs.mains.concat([def.refs.tw]);
  ok(b0.slice(0, nW).every((b, i) => Math.hypot(b.x - sim.p[wIds[i] * 3], b.z - sim.p[wIds[i] * 3 + 2]) < 1e-9 && b.gy === 0), 'each wheel\'s blob is straight under its node, on the ground');
  // lifted: the same pose raised by h
  const lifted = h => { const p = Float64Array.from(sim.p); for (let i = 1; i < p.length; i += 3) p[i] += h; return CS.blobsFor({ p, hydro: null }, def, flat, { axis: ax }); };
  const b1 = lifted(0.2), b2 = lifted(CS.S.reach + 0.01);
  ok(b1.length && b1[0].a < b0[0].a && b1[0].a > 0, '20 cm up the blobs are fainter', b1[0] && b1[0].a.toFixed(3));
  // G2055 (WHEEL-AO): the core is the footprint - gone in the first coreReach of lift; the halo spreads as it fades; a
  // tyre pressed in (the solver's deflection) prints a longer footprint; the drawn tyre's width widens it
  const b3 = lifted(CS.S.coreReach + 0.005);
  ok(b3.length && b3[0].core < 0.002 && b3[0].a > 0.5 * b0[0].a, 'lifted past coreReach: the core is gone, the halo stays', b3[0] && (b3[0].core.toFixed(3) + ' / ' + b3[0].a.toFixed(3)));
  ok(b1[0].len > b0[0].len && b1[0].wid > b0[0].wid, 'lifted, the halo spreads', b0[0].len.toFixed(3) + ' -> ' + b1[0].len.toFixed(3) + ' m');
  const R0 = def.nodes[wIds[0]].r, wb = (h, W) => CS.wheelBlob({ R: R0, W }, h, 0, 0, 0, [0, 1, 0], [1, 0]);
  const fp = b => b.cu * b.len;                                // the core's full length
  ok(fp(wb(-0.02)) > 1.3 * fp(wb(0)) && fp(wb(0)) > 0, 'pressed 2 cm in, the footprint lengthens', fp(wb(0)).toFixed(3) + ' -> ' + fp(wb(-0.02)).toFixed(3) + ' m');
  ok(wb(0, 0.30).wid > wb(0, 0.10).wid && Math.abs(wb(0, 0.30).cv * wb(0, 0.30).wid - CS.S.coreWid * 0.30) < 1e-9, 'the core is as wide as the drawn tyre');
  ok(wb(CS.S.reach + 0.001) === null, 'past reach: no blob');
  // the shed's floor: blobsAt over a flat ground at the floor's height (app.js shedContacts)
  const fl = CS.blobsAt(wIds.map(i => ({ x: sim.p[i * 3], y: sim.p[i * 3 + 1] + 3, z: sim.p[i * 3 + 2], R: def.nodes[i].r })), { h: () => 3 }, { axis: ax });
  ok(fl.filter(b => b.kind === 'wheel').length === nW && fl.every(b => b.gy === 3 && b.n[1] === 1), 'on a floor 3 m up: the same blobs, on the floor', fl.length);
  ok(b2.filter(b => b.kind === 'wheel').length === 0, 'past `reach` the wheels cast no blob', b2.length + ' left (the body\'s fades by bodyReach)');
  ok(CS.blobsFor({ p: sim.p, hydro: {} }, def, flat, { axis: ax }).length === 0, 'on floats (sim.hydro) no blob');
  const wet = { terrainH: () => 0, waterH: () => 0.5 };
  ok(CS.blobsFor(sim, def, wet, { axis: ax }).filter(b => b.kind === 'wheel').length === 0, 'over drawn water no wheel blob');
  // update(): the instances on the ground's plane
  const mesh = CS.make(THREE);
  ok(mesh.isInstancedMesh && mesh.material.depthWrite === false && mesh.material.transparent && mesh.renderOrder > 3 && !mesh.castShadow, 'one InstancedMesh, transparent, no depth write, after the pavement (renderOrder ' + mesh.renderOrder + '), casting nothing');
  ok(/mvPosition\.xyz \*= max\(0\.0, 1\.0 - [0-9.]+ \/ max\(dE/.test(CS.VS) && /1\.0 - \(1\.0 - vS\.x \* fh\) \* \(1\.0 - vS\.y \* fc\)/.test(CS.FS) && /gl_FragColor = vec4\(0\.0, 0\.0, 0\.0, a\)/.test(CS.FS),
     'the shader: pulled toward the eye on its ray, halo and core composed as occlusions, black (the ground multiplied)');
  const slope = { terrainH: (x, z) => 0.1 * x, waterH: () => -Infinity };
  const bs = CS.blobsFor(sim, def, slope, { axis: ax });
  CS.update(THREE, mesh, bs);
  ok(mesh.count === bs.length && mesh.visible, 'update writes one instance a blob', mesh.count);
  const m4 = new THREE.Matrix4().fromArray(mesh.instanceMatrix.array, 0), c = new THREE.Vector3().setFromMatrixPosition(m4);
  const up = new THREE.Vector3(0, 1, 0).transformDirection(m4), want = new THREE.Vector3(-0.1, 1, 0).normalize();
  ok(Math.abs(c.y - (slope.terrainH(bs[0].x, bs[0].z) + CS.S.lift * want.y)) < 1e-4 && up.angleTo(want) < 1e-3, 'the first blob sits on the sloped ground, on its plane', 'y ' + c.y.toFixed(4) + ', tilt ' + (up.angleTo(want) * 57.3).toFixed(3) + ' deg');
  // G2055: THE INSTANCE IS NOT MIRRORED. G1002 wrote a left-handed basis (across = n x fwd): every quad faced down and
  // was culled as a back face - the blobs never drew a pixel live from 28 Sep to 6 Oct while this gate was green. Every
  // instance's determinant > 0, and the quad's front face (its +y, the material's FrontSide) looks up the ground's normal
  let mirrored = 0, facing = 0;
  for (let k = 0; k < mesh.count; k++) {
    const mk = new THREE.Matrix4().fromArray(mesh.instanceMatrix.array, k * 16);
    if (!(mk.determinant() > 0)) mirrored++;
    // the quad's first triangle, wound as drawn, its normal through the instance
    const g = mesh.geometry, P = g.attributes.position, I = g.index;
    const v = j => new THREE.Vector3().fromBufferAttribute(P, I ? I.getX(j) : j).applyMatrix4(mk);
    const nTri = new THREE.Vector3().subVectors(v(1), v(0)).cross(new THREE.Vector3().subVectors(v(2), v(0)));
    if (nTri.y > 0) facing++;
  }
  ok(mirrored === 0 && facing === mesh.count && mesh.material.side === THREE.FrontSide, 'every instance right-handed, its front face up the normal (G1002\'s were mirrored and culled)', (mesh.count - mirrored) + '/' + mesh.count + ' unmirrored, ' + facing + ' facing up');
  ok(Math.abs(mesh.userData.aS.array[0] - bs[0].a) < 1e-6 && Math.abs(mesh.userData.aS.array[1] - bs[0].core) < 1e-6 && Math.abs(mesh.userData.aS.array[2] - bs[0].cu) < 1e-6, 'its halo, core and footprint ride the instance attribute');
  CS.update(THREE, mesh, []);
  ok(mesh.count === 0 && !mesh.visible, 'no blob: nothing drawn');
  // the wiring
  const app = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'app.js'), 'utf8'), build = fs.readFileSync(path.join(T, 'build.js'), 'utf8');
  const contactPoseOrder = text => {
    const frameApp = text.replace('    if (sceneSample) FR.sceneDetail.lap(0);\n', '');
    const iPose = frameApp.indexOf('    poseModel();\n    // G1002'), iCs = frameApp.indexOf('contactShadows();', iPose);
    return iPose > 0 && iCs > iPose && iCs - iPose < 200;
  };
  ok(contactPoseOrder(app), 'app.js poses the contact shadows right after poseModel in the frame');
  const poseFirst = '    poseModel();', contactLast = "    if (typeof CONTACT_SHADOW !== 'undefined') contactShadows();";
  const reversedContact = app.replace(poseFirst, '__PERF_POSE__').replace(contactLast, poseFirst).replace('__PERF_POSE__', contactLast);
  ok(!contactPoseOrder(reversedContact), 'contact negative: moving contact shadow before pose is rejected');
  ok(contactPoseOrder(app.replace('    if (sceneSample) FR.sceneDetail.lap(0);\n', '')), 'contact: removing optional pose timing preserves the wiring');
  ok(/'contact_shadow\.js'/.test(build) && build.indexOf("'contact_shadow.js'") < build.indexOf("'app.js'"), 'build.js ships contact_shadow.js before app.js');
  // G2055: both meshes made at load and left in their scenes (the compile steps link the one program), the shed's floor
  const iMk = app.indexOf('  function contactMeshes() {'), iCall = app.indexOf('\n  contactMeshes();\n', iMk);
  ok(iMk > 0 && iCall > iMk && /scene\.add\(contactMesh\)/.test(app) && /hangarScene\.add\(contactMeshG\)/.test(app), 'app.js makes the world\'s and the shed\'s blob meshes at load, in their scenes');
  ok(/if \(inGarage\) \{[\s\S]{0,200}CS\.update\(THREE, contactMeshG, shedContacts\(\)\)/.test(app) && /CAGE_GEAR/.test(app.slice(app.indexOf('function shedContacts'), app.indexOf('function contactShadows'))), 'in the shed: the cage\'s contacts or the flown wheels, on the floor');
}

// ---- 4. nothing loose on a pavement (G1003) ---------------------------------------------------------------------
{
  const IN = require(path.join(T, 'island_node.js'));
  const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
  const O = W.premises.overlay, H = W.aerodromes.find(a => a.id === 'HOME'), w2 = W.aerodromes.find(a => a.id === 'w2');
  ok(typeof O.pavedNear === 'function', 'the premises answer pavedNear');
  const at = (a, u, v) => { const c = Math.cos(a.hdg), sn = Math.sin(a.hdg); return [a.x + c * (u - a.len / 2) + sn * v, a.z + sn * (u - a.len / 2) - c * v]; };
  const c0 = at(H, H.len * 0.3, 0), q0 = O.pavedNear(c0[0], c0[1], 0, null), q1 = O.pavedNear(c0[0], c0[1], 0, 'HOME');
  ok(q0 && q0.id === 'HOME' && q0.kind === 'strip', "13/31's centre is 13/31", q0 && q0.id);
  ok(q1 === null || q1.id !== 'HOME', 'skipped by its own id, 13/31 does not answer for itself', q1 && q1.id);
  const e0 = at(H, H.len * 0.3, H.wid / 2 + 0.3);
  ok(O.pavedNear(e0[0], e0[1], 0.5, null) && !O.pavedNear(e0[0], e0[1], 0, null), '0.3 m off its edge: near within 0.5 m, not on it');
  ok(!O.pavedNear(e0[0], e0[1], 0.5, 'HOME'), "...and its own band stones there are not refused by their own strip");
  // the crossing: 02/20's band stones that stand on 13/31 (or within 0.5 m of it) are refused
  const F = PAV.field({ len: w2.len, wid: w2.wid, hdg: w2.hdg, cx: w2.x, cz: w2.z, shoulderW: 8 });
  // (MAPREDS-d, 6 Dec - USER CONTENT: the user's AFB-0220-B2 (c22b52c1c, 16 Nov) laid 02/20's own twin, 02R/20L (xw_rough, 18 m wide,
  //  beside it) and its crumbled edges (48 xw_a_crumble* polygons) along the band: 25 309 of the band's 38 764 points stand on them on
  //  master 1e57761cf. They are 02/20's own dressing, counted apart; "few" holds for every OTHER pavement (HOME 240, m_turn_ne 198)
  //  as before, and the twin refuses its band stones, a row of its own)
  let cand = 0, onOther = 0, onOwn = 0, onTwin = 0;
  for (let u = -2; u < w2.len + 2; u += 1) for (const sg of [-1, 1]) for (let dv = 0.3; dv < 5.5; dv += 0.5) {
    const w = F.frame.toWorld(u, sg * (w2.wid / 2 + dv)), q = O.pavedNear(w[0], w[1], 0.5, 'w2'); cand++;
    if (!q) continue;
    if (q.id === 'xw_rough') onTwin++;
    if (/^xw_a_crumble\d+~d$/.test(q.id) || q.id === 'xw_rough') onOwn++; else onOther++;
  }
  ok(onOther > 20 && onOther < cand * 0.2, "02/20's band holds points on or by another pavement (the crossing, the turnarounds, the taxiways), and they are few", onOther + ' of ' + cand + " (02/20's own twin and crumble apart: " + onOwn + ')');
  ok(onTwin > 20, "02/20's band stones are refused on its twin 02R/20L (xw_rough)", onTwin + ' of ' + cand);
  // the shoulders: the surface layer's GRAVEL polygons (y_sh13_*) were the band's own ground, not a pavement - (G3020 rev 28) A0
  // dropped them with the user's rev 28 (never in a save; they cut HOME's trees at 40 m): none is shipped
  ok(!(O.rec.layers.surface || []).some(s => /^y_sh/.test(s.id)), "13/31's gravel shoulders are gone (rev 28): no y_sh surface shipped");
  // the surface layer's PAVED apron (y_pad) is
  // (G3020 rev 28: the user reshaped y_pad - -58, 685 is its deepest point, where -175, 690 was on the old one)
  ok(!!O.pavedNear(-58, 685, 0, null), 'the pad (a PAVED surface polygon and its look polygon) answers');
  // the dressers ask it
  const rw = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'render_world.js'), 'utf8');
  const iS = rw.indexOf('const standRocks = '), iE = rw.indexOf('rows.push(', iS);
  ok(iS > 0 && /pavedNear\(w\[0\], w\[1\], size \+ 0\.5, o\.id\)\) continue/.test(rw.slice(iS, iE)), 'render_world standRocks refuses a stone on or within its size + 0.5 m of another pavement');
  const sl = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'scenery_life.js'), 'utf8');
  ok(/host\.pavedNear\(px, pz, 0\.2, null\)\) continue/.test(sl), 'scenery_life: litter never lies on a pavement');
  ok(/PAVE_SKIP = rd\.id/.test(sl) && /PAVE_SKIP = null/.test(sl) && /paved && PAVE_SKIP !== undefined && host\.pavedNear/.test(sl), "scenery_life: a road's things keep off every pavement but their road, an apron's off every pavement");
  ok(/if \(PG\.inPoly\(poly, lx, lz\) \|\| !offRoad\(lx, lz, 1\)\) continue/.test(sl) && /if \(!PG\.inPoly\(poly, lx, lz\) && clear\(wp\[0\], wp\[1\], 0\.25, true\)/.test(sl), "scenery_life: the apron's clutter and cones stand outside it");
  const rp = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'render_premises.js'), 'utf8');
  ok(/pavedNear: O\.pavedNear \?/.test(rp), 'render_premises hands the life its pavedNear');
}

// ---- 5. the drawn ground under the wheels (GROUND-LATTICE G1540-G1543) -------------------------------------------
// tools/ground_drawn.js stacks what the page draws (the pavement, the premises' patch, the fine tiles) and reads the one
// on top under each wheel. Held here: the patch at terrainH where the wheels roll (its 2 cm only where a lot can be), no
// pit past a dead-end road, TW_DRAW_DROP 0, and the stock build's tyres on the drawn ground at every Jolene stand.
{
  const GD = (() => { const a = process.argv; a.push('--none'); try { return require(path.join(T, 'ground_drawn.js')); } finally { a.pop(); } })();
  const W = GD.W, O = W.premises.overlay, PL = GD.PATCH;
  const app = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'app.js'), 'utf8');
  ok(/const TW_DRAW_DROP = 0;/.test(app), 'app.js TW_DRAW_DROP is 0 (G1543: the drawn tail gear on its node)');
  ok(typeof PL.patchDrop === 'function', 'render_premises.js drops the patch by patchDrop (G1541), not a flat 2 cm');
  // the drop: 0 on the patch's open grass round every aerodrome (3 m and more off any pavement, outside the lots' zones);
  // the 2 cm kept under a pavement and its side (the translucent fade drawn over it) and in a village zone (the lots)
  const C2 = require(path.join(T, 'flight_core.js'));
  let open = 0, openBad = 0, under = 0, underBad = 0;
  for (const a of W.aerodromes) {
    if (!a.len || a.kind === 'water') continue;
    const c = Math.cos(a.hdg), sn = Math.sin(a.hdg);
    for (let u = -0.5; u <= 0.5; u += 0.05) for (const v of [0, a.wid / 2 + 6, a.wid / 2 + 12, a.wid / 2 + 25, -(a.wid / 2 + 6), -(a.wid / 2 + 12), -(a.wid / 2 + 25)]) {
      const x = a.x + c * u * a.len + sn * v, z = a.z + sn * u * a.len - c * v;
      if (!GD.covers(x, z) || PL.patchDepth(x, z) < PL.PATCH_TUCK.tuckW) continue;
      const q = O.pavedAt(x, z, PL.PATCH_TUCK.sideR1 + 0.01), dr = PL.dropAt(x, z);
      // (G2115: under a grass road - PAVEMENT.translucent - no 2 cm: its own 1 cm margin, sinkAt's tl, is the gap)
      if (q && q.d > 0) { under++; if (Math.abs(dr - (PAV.translucent && PAV.translucent(q.cls, q.kind) ? 0 : PL.PATCH_TUCK.drop)) > 1e-12) underBad++; }
      else if (!q) { open++; if (dr !== 0) openBad++; }
    }
  }
  ok(open > 100 && openBad === 0, 'the patch at terrainH on the open grass round Jolene\'s aerodromes (no drop 3 m and more off a pavement)', open + ' points, ' + openBad + ' dropped');
  ok(under > 100 && underBad === 0, '...and 2 cm under a pavement, where its interior and side are drawn over it (none under a grass road: its own 1 cm, G2115)', under + ' points, ' + underBad + ' not');
  const vz = O.rec.layers.zones.find(z => z.kind === 'residential' && z.poly && z.poly.length >= 3);
  if (vz) { let cx = 0, cz = 0; for (const q of vz.poly) { cx += q[0]; cz += q[1]; } const w = O.frame.toWorld(cx / vz.poly.length, cz / vz.poly.length);
    ok(Math.abs(PL.dropAt(w[0], w[1]) - PL.PATCH_TUCK.drop) < 1e-12, 'inside a residential zone (' + vz.id + ') the lots keep the patch 2 cm under them (G434.2)', (PL.dropAt(w[0], w[1]) * 1000).toFixed(1) + ' mm'); }
  // the mine's stand: the START of mn_stand_lane, on its own drawn pad since LOT-CLEAR (it was a dead end on grass: G1542)
  const mn = C2.siteOf('mn_strip').stand, lane = O.roads.find(r => r.id === 'mn_stand_lane');
  if (lane && mn) {
    const P0 = O.frame.toWorld(lane.pts[0][0], lane.pts[0][1]), P1 = O.frame.toWorld(lane.pts[1][0], lane.pts[1][1]);
    ok(Math.hypot(P0[0] - mn.x, P0[1] - mn.z) < 0.5, 'mn_strip\'s stand is the start of mn_stand_lane', Math.hypot(P0[0] - mn.x, P0[1] - mn.z).toFixed(2) + ' m');
    // (LOT-CLEAR, 24 Oct, the user's "a surface for the starting zone": the stand is a drawn gravel PAD now, mn_y_stand_d - the
    //  lane no longer dead-ends on grass, it starts on the pad. G1542's pit is held at the PAD's open edge - the first edge with
    //  unpaved ground 1.5 m out - with the three readings the dead end had)
    const padE = O.rec.layers.material.find(m => m.id === 'mn_y_stand_d');
    ok(!!padE && !!O.pavedAt(mn.x, mn.z), 'mn_strip\'s stand stands on its drawn pad (mn_y_stand_d)', padE ? 'paved ' + !!O.pavedAt(mn.x, mn.z) : 'no pad');
    if (padE) {
      const PP = padE.poly.map(q => O.frame.toWorld(q[0], q[1]));
      let cx = 0, cz = 0; for (const q of PP) { cx += q[0] / PP.length; cz += q[1] / PP.length; }
      let edge = null;
      for (let i = 0; i < PP.length && !edge; i++) { const A = PP[i], B = PP[(i + 1) % PP.length], mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2;
        let nx = -(B[1] - A[1]), nz = B[0] - A[0]; const L = Math.hypot(nx, nz) || 1; nx /= L; nz /= L; if (nx * (mx - cx) + nz * (mz - cz) < 0) { nx = -nx; nz = -nz; }
        if (!O.pavedAt(mx + nx * 1.5, mz + nz * 1.5)) edge = { mx, mz, nx, nz }; }
      ok(!!edge, 'the pad has an open edge (grass 1.5 m out)');
      if (edge) {
        // (the bound is the patch's side tuck, render_premises PATCH_TUCK.drop: grass within sideR1 = 3 m of a pavement's edge is drawn
        //  2 cm under the ground on purpose, + 1 cm for the patch's vertex spacing - 21.2 mm read on 25 Oct; the dead end's pit was 0.4-0.6 m)
        const at2 = k => [edge.mx + edge.nx * k, edge.mz + edge.nz * k], past = at2(1.5), last = at2(-1), deep = at2(-6);
        ok(!O.pavedAt(past[0], past[1]) && PL.sinkOf(past[0], past[1]) === 0 && Math.abs(PL.at(past[0], past[1]) - W.terrainHBuild(past[0], past[1])) < 0.03,
          'G1542: 1.5 m off the stand pad\'s open edge nothing is paved, nothing sunk, the drawn patch within 3 cm of the ground (the side tuck, no pit at the pad\'s edge)', (1000 * (PL.at(past[0], past[1]) - W.terrainHBuild(past[0], past[1]))).toFixed(1) + ' mm');
        const sL = PL.sinkOf(last[0], last[1]), sD = PL.sinkOf(deep[0], deep[1]);
        ok(sL > 0.03 && sL <= 0.0701, '...1 m inside the pad the patch takes the edge\'s 7 cm, not the deep sink', (sL * 100).toFixed(1) + ' cm');
        ok(sD > 0.5, '...6 m inside, the deep sink', sD.toFixed(2) + ' m');
      }
    }
  } else ok(false, 'mn_stand_lane and mn_strip\'s stand found');
  // the stock build at every stand: its tyres (node - r) on the drawn ground, and the physics contact on terrainH
  const def0 = C2.buildGen(JSON.parse(JSON.stringify(C2.GEN_DEFAULT)));
  const wheels = def0.refs.mains.concat(def0.refs.tw >= 0 ? [def0.refs.tw] : []);
  for (const a of W.aerodromes) {
    const site = C2.siteOf(a.id); if (!site || !site.stand || a.kind === 'water') continue;
    const sim = C2.makeSim(def0, W); sim.reset(0); if (sim.stance) sim.stance();
    C2.placeAtStand(sim, a, site.stand); for (let i = 0; i < 360; i++) sim.step(1 / 60);
    const rows = wheels.map(i => { const x = sim.p[i * 3], z = sim.p[i * 3 + 2], d = GD.drawnAt(x, z); return { on: d.kind, mm: 1000 * (sim.p[i * 3 + 1] - def0.nodes[i].r - d.y), g: 1000 * (d.y - W.terrainH(x, z)) }; });
    // (15 mm: mn_strip's mains stand 0.4-1.5 m past a dead end, where the patch's 2 m cell carries the last 2 m's 2 + 7 cm
    // a little way out - 10-13 mm; the 2 cm drop back reads 20 at w3, the pit 400 at mn_strip)
    ok(rows.every(r => Math.abs(r.mm) < 15 && Math.abs(r.g) < 15), a.id + ': the stock build\'s tyres on the drawn ground at the stand (|tyre - drawn|, |drawn - terrainH| < 15 mm)',
      rows.map(r => r.on + ' ' + r.mm.toFixed(1) + '/' + r.g.toFixed(1)).join(', '));
  }
}

// ---- 6. THE THREE-POINT STANCE (TRICYCLE-STANCE, 23 Nov: the refit 172's tail post on the ground at every spawn) -------
// sim.stance() (30_solver.js: the game's placement step after reset) stands a build on its three wheels before the first
// step. Its small root was the tailwheel's alone: a nosewheel lies forward, the root came out ~3 rad, the 34 deg guard
// refused it, and no tricycle was ever stood - the refit 172 fell level onto its nosewheel, rocked back and struck its
// tail post (15 J, DMGSCAR / DMGSCUFF / DMGWRECK). Asserted on a tricycle (the metal Cessna) and a taildragger (the Cub),
// parked (brakes on) on flat ground: stance turns the airframe (not refused); the stance HOLDS - two seconds later the
// third wheel stands where it stood against the mains (2 cm, the tyres' settle; the rock it replaced was 12 cm on the 172); nothing but a
// wheel ever comes within 10 cm of the ground (the tail post came to -2.5 cm); the lowest contact where reset left it.
{
  const TL = require('./_treecrash_lib.js');
  for (const [k, label] of [['metal', 'the metal Cessna (tricycle)'], ['cub', 'the Cub (taildragger)']]) {
    const def = TL.defOf(k), sim = C.makeSim(def, null), M = def.refs.mains, tw = def.refs.tw, r = i => def.nodes[i].r || 0;
    sim.reset(0);
    const low = () => { let m = Infinity; for (let i = 0; i < sim.n; i++) m = Math.min(m, sim.p[i * 3 + 1] - r(i)); return m; };
    const lean = () => (sim.p[tw * 3 + 1] - r(tw)) - M.reduce((a, i) => a + sim.p[i * 3 + 1] - r(i), 0) / M.length;
    const m0 = low(), th = sim.stance ? sim.stance() : 0, m1 = low(), l0 = lean();
    const wheels = new Set(M.concat([tw])); let airLow = Infinity;
    sim.ctl.brake = 1;
    for (let f = 0; f < 120; f++) { sim.step(1 / 60); let gy = Infinity; for (const i of wheels) gy = Math.min(gy, sim.p[i * 3 + 1] - r(i));
      for (let i = 0; i < sim.n; i++) if (!wheels.has(i) && !def.nodes[i].gear) airLow = Math.min(airLow, sim.p[i * 3 + 1] - r(i) - gy); }
    const l1 = lean();
    ok(Math.abs(th) > 1e-4 && Math.abs(th) < 0.6, label + ': stance turns the airframe onto its three wheels (not refused)', (th * 180 / Math.PI).toFixed(2) + ' deg');
    ok(Math.abs(l1 - l0) < 0.02, label + ': the stance holds - parked 2 s, the third wheel where it stood against the mains', ((l1 - l0) * 1000).toFixed(1) + ' mm');
    ok(airLow > 0.10, label + ': nothing but a wheel within 10 cm of the ground', (airLow * 100).toFixed(1) + ' cm the lowest');
    ok(m1 <= m0 + 0.002, label + ': the lowest contact no higher than reset left it (no drop at the first step)', ((m1 - m0) * 1000).toFixed(1) + ' mm');
  }
}

console.log('GATE CONTACT: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
