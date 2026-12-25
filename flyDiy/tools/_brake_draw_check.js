#!/usr/bin/env node
// GATE BRAKEDRAW (WS-241, the user via A0, 7 Dec 2026: "do not forget professional 3d models for the brake systems, most
// important") - the brakes AS DRAWN, one model per option, on the wheel, up the leg and in the cockpit.
//
//   node tools/_brake_draw_check.js             -> "GATE BRAKEDRAW: PASS|FAIL" (1-4 below, then the self-test)
//   node tools/_brake_draw_check.js --selftest  -> the stub half run on BROKEN COPIES of _gear_gen.js; each must go red
//   node tools/_brake_draw_check.js --stub      -> the stub half only (seconds)
//
// 1. THE PARTS PER OPTION (the wheel alone, _gear_gen.js through a THREE stub as GATE GEAR reads it, on the bags the
//    cage's proxy hands a main wheel: the wheel unit's tyre / hub / brake / alloy / dark, the leg's brakefix / brakehw /
//    brakeline - each its own bag here, so where a part went is measured, not assumed), for three wheels (an 8" tail-
//    wheel size, a 6.00-6, a 26" tundra) and every option - the disc and drum as they were drawn (brkHold absent:
//    whBrake), heel drums, single and double discs, the sailplane drum (on a plain wheel and on the bicycle wheel), each
//    line (hydraulic, cable):
//    - disc / double: a ROTOR (a turned annulus in `brake`, centred on the axle, <= 12 mm thick, out to 1.2-1.3 x the
//      rim); CALIPERS astride its rim - the fixed parts beyond the rotor's edge fall in exactly 1 (disc) or 2 (double)
//      clusters round the axle, each reaching both faces of the rotor (the housing inboard, the back plate outboard); a
//      TORQUE PLATE (fixed parts round the axle, inside 0.07 m); the hardware (bolts, the bleeder) and the line's pigtail
//    - drum: no rotor; a DRUM cast in the wheel half (the `hub` bag grows by a barrel centred on the axle, out to >= 0.8
//      x the rim); its BACKING PLATE (fixed parts round the axle out to the drum); a cable line works a CAM LEVER (its
//      clevis stands past the plate's rim), a hydraulic one a WHEEL CYLINDER (no part past the rim)
//    - sail: HIDDEN IN THE HUB - the drum inside 0.32 R of the axle, no rotor, its lever and cable
//    - the wheel's record: a port 0.70-0.90 R off the axle, inboard of the tyre (where the leg's line starts)
// 2. THE ROUTING: what turns is axisymmetric about the axle (rotor, drum, rotor bolts - their centroid within 1 mm of
//    it); nothing fixed rides a spinning bag; the write-set is exactly the eight bags the cage routes (a ninth is a draw
//    call nobody made)
// 3. THE TRIANGLE BUDGET per wheel, the brake's own triangles (its bags and what it added to hub / alloy): disc <= 2600,
//    double <= 4200, drum <= 2600, sail <= 1400; and >= 300 (that is hardware)
// 4. THE CAGE (the real layers, tools/_scene_headless.js, the crew included): the Cub, the C172 (discs as drawn), the
//    Ruckus (single discs), the Chinook STOL (double), the MiniMax (heel drums), the LS4 (the sailplane's drum) - each
//    built as filed and with its brakes off (s1Brake 0), and the Cub again with the heel and the hand controls:
//    - NO NEW DRAWS: per unit (edWheel*, edLeg*) the materials the braked build draws are the unbraked build's plus at
//      most `brake` (the rotor) and `brakefix` (the cast parts) - the two bags a braked wheel always drew; the crew's
//      moving parts (each pedal) draw the same meshes, its static meshes no new material
//    - THE LINE UP THE LEG: the leg's own meshes grow by the brake's run, reaching >= half way from the axle to the leg's
//      top (a sunk monowheel's stays in its well)
//    - THE COCKPIT matches the control: toe -> every pedal part grows (its master cylinder); heel and hand -> the
//      pedals do not, the static cabin does; the sailplane -> its handle's cable; no brakes -> none of them
//    - the brake's triangles per braked main within the budget + the run (disc 3300, double 4900, drum 3300)
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const TOOLS = __dirname, ROOT = path.join(TOOLS, '..');
const argv = process.argv.slice(2);
const SELFTEST = argv.includes('--selftest'), STUB_ONLY = argv.includes('--stub');

// ---- the THREE stub (GATE GEAR's) -----------------------------------------------------------------------------------
function makeTHREE() {
  function Mat(o) { Object.assign(this, { isMat: 1 }, o || {}); }
  class BufferAttribute { constructor(a, n) { this.array = a; this.itemSize = n; } }
  class BufferGeometry { constructor() { this.attributes = {}; this.index = null; }
    setAttribute(k, a) { this.attributes[k] = a; } setIndex(i) { this.index = i; } computeVertexNormals() {} }
  class Mesh { constructor(g, m) { this.geometry = g; this.material = m; } }
  return { BufferAttribute, BufferGeometry, Mesh, LineSegments: Mesh, LineBasicMaterial: Mat, MeshLambertMaterial: Mat,
           MeshBasicMaterial: Mat, DoubleSide: 2, FrontSide: 0 };
}
function loadGear(mutate) {
  const win = {};
  const ctx = { window: win, THREE: makeTHREE(), console, Math, JSON, Float32Array, Object, Array, Set, Map, Number,
                String, isFinite, parseInt, parseFloat };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of ['_gear_kit.js', '_gear_gen.js', '_gear_page.js']) {
    let src = fs.readFileSync(path.join(TOOLS, f), 'utf8');
    if (f === '_gear_gen.js' && mutate) src = mutate(src);
    vm.runInContext(src, ctx, { filename: f });
  }
  return { GG: win.GEAR_GEN, GP: win.GEAR_PAGE };
}
const readBag = bag => { const m = bag.mesh({ add() {} }, {}); if (!m) return null;
  return { pos: m.geometry.attributes.position.array, nt: m.geometry.index.length / 3 }; };

// ---- 1-3: THE WHEEL ALONE -------------------------------------------------------------------------------------------
const WHEEL_BAGS = ['tyre', 'hub', 'brake', 'alloy', 'dark'], LEG_BAGS = ['brakefix', 'brakehw', 'brakeline'];
const OPTIONS = [
  ['disc (as drawn)', { whBrake: 0 }, 'disc'], ['drum (as drawn)', { whBrake: 1 }, 'drum'],
  ['heel drums', { brkHold: 1 }, 'drum'], ['heel drums, cable', { brkHold: 1, brkLine: 1 }, 'drum'],
  ['single discs', { brkHold: 2 }, 'disc'], ['single discs, cable', { brkHold: 2, brkLine: 1 }, 'disc'],
  ['double discs', { brkHold: 3 }, 'double'], ['sailplane drum', { brkHold: 4 }, 'sail'],
  ['sailplane drum, bicycle wheel', { brkHold: 4, whProfile: 3 }, 'sail'],
];
const WHEELS = [['8" (R 0.10)', 0.10, {}], ['6.00-6 (R 0.21)', 0.21, {}], ['26" tundra (R 0.33)', 0.33, { whProfile: 1 }]];
const BUDGET = { disc: 2600, double: 4200, drum: 2600, sail: 1400 };

function stubChecks(G, say) {
  const { GG, GP } = G;
  let fails = 0;
  const check = (ok, msg) => { if (!ok) fails++; if (say || !ok) console.log((ok ? '  ok    ' : '  FAIL  ') + msg); return ok; };
  const P0 = GP.gearDefaults();
  const ctr = [0.8, -1.0, 2.0], ax = [1, 0, 0];
  // the radial distance off the axle and the axial position (+ outboard) of a vertex
  const rad = (p, i) => Math.hypot(p[i + 1] - ctr[1], p[i + 2] - ctr[2]), axl = (p, i) => p[i] - ctr[0];
  const ang = (p, i) => Math.atan2(p[i + 1] - ctr[1], -(p[i + 2] - ctr[2]));     // 0 = aft, + up
  const draw = (P, brake) => {
    const bags = {}; for (const k of WHEEL_BAGS.concat(LEG_BAGS)) bags[k] = GG.Bag();
    const rec = GG.wheel(bags, ctr, ax, P.R, { brake, inboard: 1, P });
    const out = {}; for (const k in bags) out[k] = readBag(bags[k]);
    return { rec, g: out, bags };
  };
  const tris = g => g ? g.nt : 0;
  for (const [wl, R, wp] of WHEELS) for (const [ol, op, kind] of OPTIONS) {
    if (op.whProfile === 3 && R > 0.25) continue;                   // (a bicycle wheel is a glider's, not a tundra)
    const P = Object.assign({}, P0, wp, op, { R });
    const lab = `${ol} on ${wl}`;
    const A = draw(P, true), B = draw(P, false);
    // THE RIM, MEASURED: the bead seat (the tyre's least radius), and the tyre's band per 2 mm across the wheel
    const g = A.g, T = B.g.tyre.pos, band = {};
    let rimR = 1e9;
    for (let i = 0; i < T.length; i += 3) { const r = rad(T, i), k = Math.round(axl(T, i) / 0.002);
      rimR = Math.min(rimR, r); const b = band[k] || (band[k] = [1e9, 0]); b[0] = Math.min(b[0], r); b[1] = Math.max(b[1], r); }
    // NOTHING OF THE BRAKE IN THE TYRE: no vertex of it (turning or fixed) inside the tyre's band at its place across the wheel
    { let worst = null;
      for (const k of ['brake', 'brakefix', 'brakehw', 'brakeline']) for (let i = 0; g[k] && i < g[k].pos.length; i += 3) {
        const r = rad(g[k].pos, i), b = band[Math.round(axl(g[k].pos, i) / 0.002)];
        if (b && r > b[0] - 0.001 && r < b[1] + 0.001 && (!worst || r - b[0] > worst[0])) worst = [r - b[0], k, axl(g[k].pos, i)]; }
      for (const [k0, gA, gB] of [['hub', g.hub, B.g.hub], ['alloy', g.alloy, B.g.alloy]]) for (let i = gB ? gB.pos.length : 0; gA && i < gA.pos.length; i += 3) {
        const r = rad(gA.pos, i), b = band[Math.round(axl(gA.pos, i) / 0.002)];
        if (b && r > b[0] - 0.001 && r < b[1] + 0.001 && (!worst || r - b[0] > worst[0])) worst = [r - b[0], k0, axl(gA.pos, i)]; }
      check(!worst, `${lab}: nothing of the brake inside the tyre` + (worst ? ` (${worst[1]} ${(worst[0] * 1000).toFixed(1)} mm into it, ${(worst[2] * 1000).toFixed(0)} mm across)` : '')); }
    // ROUTING: the write-set (the bags themselves: a ninth key would have been created by the drawing)
    const extra = Object.keys(A.bags).filter(k => !WHEEL_BAGS.includes(k) && !LEG_BAGS.includes(k));
    check(!extra.length, `${lab}: writes only the eight routed bags` + (extra.length ? ' (also ' + extra.join(', ') + ')' : ''));
    // the record
    const rec = A.rec;
    const pr = rec && rec.port ? Math.hypot(rec.port[1] - ctr[1], rec.port[2] - ctr[2]) / R : NaN;
    check(!!rec && rec.kind === kind && pr >= 0.70 && pr <= 0.90 && rec.port[0] < ctr[0],
          `${lab}: the brake's record (${rec ? rec.kind : '-'}, its port ${isFinite(pr) ? pr.toFixed(2) : '-'} R off the axle, inboard)`);
    // what the brake drew, per bag (hub and alloy: what it ADDED to the wheel's own)
    const fixed = LEG_BAGS.reduce((s, k) => s + tris(g[k]), 0);
    const addHub = tris(g.hub) - tris(B.g.hub), addAlloy = tris(g.alloy) - tris(B.g.alloy);
    const total = fixed + tris(g.brake) + addHub + addAlloy;
    check(total >= 300 && total <= BUDGET[kind], `${lab}: ${total} triangles (budget ${BUDGET[kind]})`);
    check(tris(g.dark) === tris(B.g.dark) && tris(g.tyre) === tris(B.g.tyre), `${lab}: nothing of the brake in the tyre or the spinning rubber`);
    if (kind === 'sail') check(!tris(g.brakefix) && tris(g.brakehw) > 0 && tris(g.brakeline) > 0, `${lab}: plate, lever and the cable's pigtail with the leg's hardware (a sailplane's wheel never drew a cast bag: none now)`);
    else check(tris(g.brakefix) > 0 && tris(g.brakehw) > 0 && tris(g.brakeline) > 0, `${lab}: cast parts, hardware and the line's pigtail all drawn on the leg's side`);
    // the spinning additions are axisymmetric about the axle
    const centroidOff = (G2, from) => { let sy = 0, sz = 0, n = 0;
      for (let i = (from || 0) * 3; i < G2.pos.length; i += 3) { sy += G2.pos[i + 1] - ctr[1]; sz += G2.pos[i + 2] - ctr[2]; n++; }
      return n ? Math.hypot(sy / n, sz / n) : 0; };
    if (g.brake) check(centroidOff(g.brake) < 0.001, `${lab}: the rotor turns true (its centroid ${(centroidOff(g.brake) * 1000).toFixed(2)} mm off the axle)`);
    if (addHub > 0) check(centroidOff(g.hub, B.g.hub.pos.length / 3) < 0.001, `${lab}: the drum turns true (${(centroidOff(g.hub, B.g.hub.pos.length / 3) * 1000).toFixed(2)} mm)`);
    if (addAlloy > 0) check(centroidOff(g.alloy, B.g.alloy.pos.length / 3) < 0.001, `${lab}: the rotor's bolts turn true`);
    // the parts, by kind
    const fxPts = []; for (const k of ['brakefix', 'brakehw']) if (g[k]) for (let i = 0; i < g[k].pos.length; i += 3) fxPts.push([rad(g[k].pos, i), axl(g[k].pos, i), ang(g[k].pos, i)]);
    if (kind === 'disc' || kind === 'double') {
      let rMin = 1e9, rMax = 0, a0 = 1e9, a1 = -1e9;
      for (let i = 0; g.brake && i < g.brake.pos.length; i += 3) { const r = rad(g.brake.pos, i), a = axl(g.brake.pos, i);
        rMin = Math.min(rMin, r); rMax = Math.max(rMax, r); a0 = Math.min(a0, a); a1 = Math.max(a1, a); }
      // (a Cleveland's disc 1.27 x the rim's bead seat: 7.6" on a 6" wheel - 1.10 to 1.45 here, the tyre's own law above)
      check(!!g.brake && a1 - a0 <= 0.012 && rMax >= 1.10 * rimR && rMax <= 1.45 * rimR && rMin > 0.2 * rMax,
            `${lab}: the rotor - a turned annulus ${((a1 - a0) * 1000).toFixed(1)} mm thick, ${(rMin * 1000).toFixed(0)}-${(rMax * 1000).toFixed(0)} mm (the rim's seat ${(rimR * 1000).toFixed(0)})`);
      // the calipers: the fixed parts past the rotor's rim, clustered by angle round the axle
      const out = fxPts.filter(q => q[0] > rMax + 0.0005).map(q => q[2]).sort((x, y) => x - y);
      let nC = out.length ? 1 : 0; for (let i = 1; i < out.length; i++) if (out[i] - out[i - 1] > 0.35) nC++;
      if (out.length > 1 && (out[0] + 2 * Math.PI) - out[out.length - 1] < 0.35 && nC > 1) nC--;
      const want = kind === 'double' ? 2 : 1;
      check(nC === want, `${lab}: ${nC} caliper${nC === 1 ? '' : 's'} astride the rotor's rim (${want} wanted)`);
      const straddle = fxPts.some(q => q[0] > rMax * 0.80 && q[1] > a1 + 0.002) && fxPts.some(q => q[0] > rMax * 0.80 && q[1] < a0 - 0.010);
      check(straddle, `${lab}: the caliper reaches both faces (the back plate outboard, the housing inboard)`);
      check(fxPts.some(q => q[0] < rMin && q[1] < a0 - 0.002), `${lab}: the torque plate on the axle flange, inboard of the rotor and inside its bore`);
    } else {
      check(!g.brake, `${lab}: no rotor`);
      let hMax = 0; for (let i = B.g.hub.pos.length; i < g.hub.pos.length; i += 3) hMax = Math.max(hMax, rad(g.hub.pos, i));
      check(addHub > 0, `${lab}: the drum is cast in the wheel's hub (${addHub} triangles)`);
      if (kind === 'drum') {
        check(hMax >= 0.80 * rimR && hMax <= 1.00 * rimR, `${lab}: the drum fills the rim (${(hMax * 1000).toFixed(0)} mm, the rim's seat ${(rimR * 1000).toFixed(0)})`);
        const plate = Math.max(...fxPts.filter(q => q[1] < 0).map(q => q[0]));
        // the cam lever's clevis stands past the plate's rim; the wheel cylinder does not
        const Hy = draw(Object.assign({}, P, { brkLine: 0 }), true), hyMax = Math.max(...[].concat(...['brakefix', 'brakehw'].map(k => {
          const o = []; for (let i = 0; Hy.g[k] && i < Hy.g[k].pos.length; i += 3) o.push(rad(Hy.g[k].pos, i)); return o; })));
        if (+P.brkLine === 1) check(plate > hyMax + 0.006, `${lab}: the cam lever on the backing plate (${(plate * 1000).toFixed(0)} mm vs the plate's ${(hyMax * 1000).toFixed(0)})`);
        else check(plate <= hMax + 0.012 && plate >= hMax, `${lab}: the backing plate over the drum's mouth, the wheel cylinder on it (${(plate * 1000).toFixed(0)} mm)`);
      } else {
        check(hMax <= 0.32 * R, `${lab}: hidden in the hub (${(hMax / R).toFixed(2)} R)`);
        check(fxPts.some(q => q[0] > hMax + 0.01), `${lab}: its cam lever for the handle's cable`);
      }
    }
  }
  // THE NEGATIVE CONTROL OF THE STUB: no brake asked -> nothing drawn, and the record is null
  { const P = Object.assign({}, P0, { R: 0.2, brkHold: 2 }), A = draw(P, false);
    check(!A.rec && !A.g.brake && !A.g.brakefix, 'no brake asked: nothing drawn, no record'); }
  return fails;
}

// ---- 4: THE CAGE ----------------------------------------------------------------------------------------------------
const CARDS_ALL = [
  ['Cub', 'builds/cub_2026-09-20_corrected.json', {}, 'toe', 'disc'],
  ['C172', 'builds/cessna172r_2026-11-08.json', {}, 'toe', 'disc'],
  ['Ruckus (single discs)', 'builds/candidates/ruckus_2026-11-09.json', {}, 'toe', 'disc'],
  ['Chinook STOL (double discs)', 'builds/player/chinook_stol_2026-12-04.json', {}, 'toe', 'double'],
  ['MiniMax (heel drums)', 'builds/player/minimax_2026-12-04.json', {}, 'heel', 'drum'],
  ['LS4 (sailplane drum)', 'builds/candidates/ls4_2026-11.json', {}, 'sail', 'sail'],
  ['Cub, heel brakes', 'builds/cub_2026-09-20_corrected.json', { brkCtl: 1 }, 'heel', 'disc'],
  ['Cub, hand lever', 'builds/cub_2026-09-20_corrected.json', { brkCtl: 2 }, 'hand', 'disc'],
];
const CARDS = CARDS_ALL.filter(c => !process.env.BRAKEDRAW_ONLY || c[0].includes(process.env.BRAKEDRAW_ONLY));   // (a look at one card)
function cageChecks() {
  let fails = 0;
  const check = (ok, msg) => { if (!ok) fails++; console.log((ok ? '  ok    ' : '  FAIL  ') + msg); return ok; };
  const SH = require(path.join(TOOLS, '_scene_headless.js'));
  const C0 = SH.context({ include: SH.WHOLE_LAYERS });   // (the crew, the characters, the panel: the cockpit's controls)
  SH.stubCanvas();
  const ce = console.error; console.error = () => {};
  check(!C0.errors.length, 'the headless layers load (the crew included)' + (C0.errors.length ? ': ' + C0.errors[0] : ''));
  const W = C0.ctx;
  const BUD = { disc: 3300, double: 4900, drum: 3300, sail: 2000 };
  const census = (spec, over) => {
    const r = SH.sceneBuild(spec, { over, garage: spec });
    const units = {}, crewMove = {};
    let crewStatic = 0;
    let crewTris = 0, gear = null, crew = null;
    r.scene.traverse(o => { if (o.name === 'cageLayer:gear') gear = o; if (o.name === 'cageLayer:crew') crew = o; });
    const triOf = o => o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3;
    const unitOf = o => { let a = o; while (a && a !== gear) { if (/^ed(Wheel|Leg)/.test(a.name)) return a.name; a = a.parent; } return null; };
    if (gear) gear.traverse(o => { if (!o.isMesh) return; const u = unitOf(o); if (!u) return;
      const U = units[u] || (units[u] = { mats: new Map(), tris: 0, meshes: [] });
      U.mats.set(o.material, (U.mats.get(o.material) || 0) + 1); U.tris += triOf(o); U.meshes.push(o); });
    const pedOf = o => { let a = o; while (a && a !== crew) { if (/^edCtl_pedal/.test(a.name)) return a.name; a = a.parent; } return null; };
    // WS-494 (the user 22 Dec, the cockpit study: a control only with its counterpart): THE PARKING BRAKE KNOB comes WITH
    // the brakes now (before it hung under every dash, braked or not), so the build without brakes lacks its three
    // meshes (the bracket in its shift group, the rod and the T under edCtl_brake). It is counted apart: the cabin's
    // other brake parts still go in the cabin's own bags (crewStatic, unchanged rule), and the knob is checked below
    const parkOf = o => { for (let a = o; a && a !== crew; a = a.parent) if (a.name === 'edCtl_brake') return true;
      return !!(o.parent && o.parent.children.some(c => c.name === 'edCtl_brake')); };
    let crewPark = 0, crewParkTris = 0;
    if (crew) crew.traverse(o => { if (!o.isMesh) return; const t = triOf(o); crewTris += t; const p = pedOf(o);
      if (p) { const C = crewMove[p] || (crewMove[p] = { n: 0, tris: 0 }); C.n++; C.tris += t; } else if (parkOf(o)) { crewPark++; crewParkTris += t; } else crewStatic++; });
    return { r, units, crewMove, crewStatic, crewPark, crewParkTris, crewTris, errors: r.errors };
  };
  for (const [label, file, over, ctl, kind] of CARDS) {
    // (through the load door, as the game loads the card: GATE JOINPARITY "no tool flies a validated build raw")
    const spec = require('./_load_build.js').gameSpec(JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8')));
    if (spec.ref) delete spec.ref;
    const A = census(spec, Object.assign({}, over)), B = census(spec, Object.assign({}, over, { s1Brake: 0 }));
    check(!A.errors.length && !B.errors.length, `${label}: the layers build clean` + (A.errors.length ? ': ' + A.errors[0].split('\n')[0] : ''));
    const GG = W.GEAR_GEN, BM = GG.brakeModel(A.r.P);
    check(BM.kind === kind, `${label}: the brake as built is ${BM.kind} (${kind} wanted)`);
    // NO NEW DRAWS, per unit: braked materials = unbraked + at most the rotor's and the cast parts'
    const bm = GG.gearMat('brake'), fm = GG.gearMat('brakefix');
    let newMats = [], mains = 0, worst = 0, runOk = true, runs = 0;
    for (const u of Object.keys(A.units)) {
      const a = A.units[u], b = B.units[u] || { mats: new Map(), tris: 0, meshes: [] };
      for (const m of a.mats.keys()) if (!b.mats.has(m) && (kind === 'sail' || (m !== bm && m !== fm))) newMats.push(u + ':' + ((m.userData && m.userData.progOwner) || m.name || m.type || '?'));
      for (const [m, n] of a.mats) if (b.mats.has(m) && n > b.mats.get(m)) newMats.push(u + ': a second mesh in one material');
    }
    check(!newMats.length, `${label}: no new draw call (each unit's materials as without brakes, + the rotor's and the cast parts')` + (newMats.length ? ' - ' + newMats.slice(0, 4).join(', ') : ''));
    // the brake's triangles per braked main, and its line up the leg
    for (const side of ['L', 'R', 'T']) {
      const wA = A.units['edWheel' + side], wB = B.units['edWheel' + side], lA = A.units['edLeg' + side], lB = B.units['edLeg' + side];
      if (!wA || !wB || !lA || !lB) continue;
      const add = (wA.tris - wB.tris) + (lA.tris - lB.tris);
      if (add <= 0) continue;
      mains++; worst = Math.max(worst, add);
      // the run: the leg's own meshes' vertices past the unbraked build's (the bags append), their highest point
      let top = -1e9, ax = null, legTop = -1e9;
      for (const m of wA.meshes) { m.geometry.computeBoundingBox(); const bb = m.geometry.boundingBox; ax = ax == null ? (bb.min.y + bb.max.y) / 2 : ax; }
      for (const m of lB.meshes) { m.geometry.computeBoundingBox(); legTop = Math.max(legTop, m.geometry.boundingBox.max.y); }
      for (const m of lA.meshes) {
        const twin = lB.meshes.find(q => q.material === m.material);
        const n0 = twin ? twin.geometry.attributes.position.count : 0, p = m.geometry.attributes.position.array;
        for (let i = n0 * 3; i < p.length; i += 3) top = Math.max(top, p[i + 1]);
      }
      const sunk = +(A.r.P.s1Sink || 0) > 0;
      if (!sunk) { runs++; if (!(ax != null && top >= ax + 0.5 * (legTop - ax))) runOk = false; }
    }
    check(mains >= 1 && worst <= BUD[kind], `${label}: ${mains} braked wheel${mains === 1 ? '' : 's'}, at most ${worst} triangles each with the line (budget ${BUD[kind]})`);
    if (runs) check(runOk, `${label}: the brake's line climbs the leg (past half way from the axle to the leg's top)`);
    // THE COCKPIT: the control as built
    const pedA = A.crewMove, pedB = B.crewMove, peds = Object.keys(pedB);
    const pedGrow = peds.length && peds.every(p => pedA[p] && pedA[p].n === pedB[p].n && pedA[p].tris > pedB[p].tris + 150);
    const pedSame = peds.every(p => pedA[p] && pedA[p].n === pedB[p].n && pedA[p].tris === pedB[p].tris);
    // (a crew build makes its materials afresh: its draws are counted, its meshes - each bag one mesh, one material)
    check(A.crewStatic === B.crewStatic, `${label}: the cabin's brake parts in the cabin's own bags (${A.crewStatic} static meshes, ${B.crewStatic} without brakes: no new draw)`);
    const parkA = !!(W.CAGE_CREW_PARK && W.CAGE_CREW_PARK(A.r.P)), parkB = !!(W.CAGE_CREW_PARK && W.CAGE_CREW_PARK(B.r.P));
    check(W.CAGE_CREW_PARK && parkA === (kind !== 'sail') && !parkB && A.crewPark === (parkA ? 3 : 0) && B.crewPark === 0,
      `${label}: the parking brake knob with the brakes only (WS-494: ${A.crewPark} meshes braked, ${B.crewPark} without brakes)`);
    const grew = (A.crewTris - A.crewParkTris) - (B.crewTris - B.crewParkTris);   // (the knob apart, as before WS-494 when both had it)
    if (ctl === 'toe') check(pedGrow, `${label}: toe brakes - a master cylinder on each of ${peds.length} pedals, the pedals' meshes unchanged in number (` + peds.map(p => p.slice(6) + ' ' + (pedA[p] ? pedA[p].n + '/' + pedA[p].tris : '-') + ' vs ' + pedB[p].n + '/' + pedB[p].tris).join(', ') + ')');
    else if (ctl === 'sail') check(pedSame && grew > 60, `${label}: the airbrake handle's link to the wheel's drum (${grew} triangles), the pedals untouched`);
    else check(pedSame && grew > 150, `${label}: ${ctl} brake${ctl === 'heel' ? 's' : ' lever'} in the cabin (${grew} triangles), the pedals untouched`);
  }
  console.error = ce;
  return fails;
}

// ---- the run --------------------------------------------------------------------------------------------------------
function selftest() {
  // each mutant breaks one rule in a COPY of _gear_gen.js; the stub half must go red on each
  const MUT = [
    ['the double draws one caliper', s => s.replace('const ths = n > 1 ? [TH - 0.62, TH + 0.62] : [TH]', 'const ths = [TH]')],
    ['the caliper rides the spinning bag', s => s.replace('const fix = bags.brakefix || bags.brake;\n  const hwb', 'const fix = bags.brake;\n  const hwb')],
    ['the rotor blows the budget', s => s.replace('[dR - ch, h1], [dI, h1], [dI, h0]], 40);', '[dR - ch, h1], [dI, h1], [dI, h0]], 400);')],
    ['the hardware in a new bag (a new draw)', s => s.replace('const hwb = bags.brakehw || bags.brakefix || bags.alloy;\n  const lineB', 'const hwb = (bags.brakepad = bags.brakepad || Bag());\n  const lineB')],
    ['the cable drum has no cam lever', s => s.replace('if (BM.line) port = camLever(F, fix, hwb, rA, hAc, TH,', 'if (false) port = camLever(F, fix, hwb, rA, hAc, TH,')],
    ['the sailplane drum is not in the hub', s => s.replace('rS: Math.max(0.02, Rh * 0.22)', 'rS: Math.max(0.02, Rh * 0.62)')],
    ['the line\'s port low on the wheel', s => s.replace('const want = 0.78 * R,', 'const want = 0.50 * R,')],
  ];
  let ok = 0;
  const base = stubChecks(loadGear(null), false);
  console.log((base === 0 ? '  ok    ' : '  FAIL  ') + 'the unbroken copy is green (' + base + ' failures)');
  for (const [lab, m] of MUT) {
    let src0 = fs.readFileSync(path.join(TOOLS, '_gear_gen.js'), 'utf8');
    const changed = m(src0) !== src0;
    let f = 0;
    try { f = changed ? stubChecks(loadGear(m), false) : 0; } catch (e) { f = 1; }
    const red = changed && f > 0;
    if (red) ok++;
    console.log((red ? '  ok    ' : '  FAIL  ') + `mutant "${lab}": ${changed ? f + ' failures' : 'its text was not found'}`);
  }
  const pass = base === 0 && ok === MUT.length;
  console.log('SELFTEST: ' + ok + '/' + MUT.length + ' mutants red');
  return pass;
}
if (SELFTEST) { const pass = selftest(); console.log('GATE BRAKEDRAW: ' + (pass ? 'PASS' : 'FAIL')); process.exit(pass ? 0 : 1); }
console.log('1-3. the brakes on the wheel alone: the parts per option, the routing, the triangle budget');
let fails = stubChecks(loadGear(null), true);
if (!STUB_ONLY) {
  console.log('4. the brakes in the cage: no new draw, the line up the leg, the cockpit\'s control');
  fails += cageChecks();
  console.log('5. the self-test: each broken copy of _gear_gen.js red');
  if (!selftest()) fails++;
}
console.log('GATE BRAKEDRAW: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
