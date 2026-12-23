// nosestol_probe.js - deform-w4-nosestol. Run from flyDiy/ of a BUILT worktree:  node <path>/nosestol_probe.js <out.json>
// Repeats GATE STOL section 1 (tools/_stol_check.js) on THIS tree's core: every card of fixtures/stol_baseline.json.gz
// built C.buildGen(clone(spec)), and every fixture build built C.buildGen(clone(B.spec)) (the gate also loads each through
// _load_build.js to check the join; that part is not repeated: the def / 4 s / drawing / check fingerprints are taken on
// B.spec exactly as the gate takes them). Fingerprints through the gate's own instruments (tools/_stol_fp.js: fpDef, fpFly,
// fpDraw, fpCheck), compared to the fixture's records; the 4-s flight is ALSO re-flown here with the same script as fpFly
// (thr 0.7; flap 1 at step 60; da 0.3, de -0.2 at step 120; 240 steps of 1/60 s, world null) to keep the node positions
// (sim.p) and masses, so two trees' states can be compared. Gear: the spec's gear.type, whether gear.floats is set, and the
// solver's own NOSE-LEG rule (30_solver.js on the noseland card): def.refs.tw ahead of the mains' mean x and no hydro
// (C.HYDRO.hydroBuild(def, p, v) null) - "nose contact" = refs.tw ahead of the mains.
'use strict';
const path = require('path'), fs = require('fs'), zlib = require('zlib');
const T = path.join(process.cwd(), 'tools');
const C = require(path.join(T, 'flight_core.js'));
const FP = require(path.join(T, '_stol_fp.js'));
const FIX = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(T, 'fixtures', 'stol_baseline.json.gz'))));
const clone = o => JSON.parse(JSON.stringify(o));
function gear(spec, def) {
  const g = spec.gear || {}, R = def.refs || {}, tw = R.tw != null && R.tw >= 0 ? R.tw : -1, Mn = R.mains || [];
  const o = { type: g.type || null, floats: !!(g.floats && typeof g.floats === 'object'), tw, mains: Mn.length };
  if (tw >= 0 && Mn.length) {
    const xm = Mn.reduce((a, i) => a + def.nodes[i].p[0], 0) / Mn.length, xt = def.nodes[tw].p[0];
    o.twAhead = xt < xm; o.xTw = +xt.toFixed(3); o.xMains = +xm.toFixed(3);
  } else o.twAhead = false;
  let hy = null;
  try { const n = def.nodes.length, p = new Float64Array(n * 3), v = new Float64Array(n * 3); def.nodes.forEach((nd, i) => { p[3*i] = nd.p[0]; p[3*i+1] = nd.p[1]; p[3*i+2] = nd.p[2]; });
    hy = C.HYDRO && C.HYDRO.hydroBuild ? C.HYDRO.hydroBuild(def, p, v) : 'no HYDRO'; } catch (e) { hy = 'error: ' + e.message; }
  o.hydro = hy === null ? false : (typeof hy === 'string' ? hy : true);
  o.noseLeg = o.twAhead && hy === null;      // the solver's NOSE_OL condition (with masses > 0)
  return o;
}
function fly(def) {
  const sim = C.makeSim(def, null); sim.reset(0); sim.ctl.thr = 0.7;
  for (let i = 0; i < 240; i++) { if (i === 60) sim.ctl.flap = 1; if (i === 120) { sim.ctl.da = 0.3; sim.ctl.de = -0.2; } sim.step(1 / 60); }
  return Array.from(sim.p);
}
const out = { cards: {}, builds: {}, fixtureMaster: FIX.master };
const B50 = FIX.b50 || {};
for (const k of Object.keys(FIX.cards)) {
  const spec = clone(FIX.cards[k].spec), def = C.buildGen(clone(spec)), R = B50[k] || FIX.cards[k];
  const d = FP.fpDef(def), f = FP.fpFly(C, def), w = FP.fpDraw(C, def), P = fly(def);
  out.cards[k] = { gear: gear(spec, def), def: d === R.def, fly: f === R.fly, draw: w === R.draw, flyHash: f, flyRepeat: FP.h(P.join(',')) === f, p: P, m: def.nodes.map(n => n.m) };
  console.log('card', k, out.cards[k].gear.type, 'def', d === R.def, 'fly', f === R.fly, 'draw', w === R.draw);
}
for (const [k, B] of Object.entries(FIX.builds || {})) {
  const def = C.buildGen(clone(B.spec));
  const d = FP.fpDef(def), f = FP.fpFly(C, def), w = FP.fpDraw(C, def), ck = FP.fpCheck(C, C.buildGen(clone(B.spec))), P = fly(def);
  out.builds[k] = { file: B.file, gear: gear(B.spec, def), def: d === B.def, fly: f === B.fly, draw: w === B.draw, check: ck.check === B.check, flyHash: f, flyRepeat: FP.h(P.join(',')) === f, p: P, m: def.nodes.map(n => n.m) };
  console.log('build', k, out.builds[k].gear.type, 'def', d === B.def, 'fly', f === B.fly, 'draw', w === B.draw, 'check', ck.check === B.check);
}
fs.writeFileSync(process.argv[2], JSON.stringify(out));
console.log('PROBE-END');
