// (3) AMPHIBIOUS FLOATS UNDER THE AUTOPILOT (A0 26 Dec, INTAKE item 4) - diagnose only.
// usage: node amph_probe.js <flyDiy/tools> <arm A|B> [to] [maxS] [world] [from]
//  A: the c172 design bake on Wipline amphibious floats (gearFloats 1, fltAmph 1, fltPreset 2) through the join
//  B: the listed float Cessna (list:4 bugReports/cessnaFloatsWOrks.json) with the garage's 'amphibian: Wipline' (cage.fltAmph 1),
//     loaded the game's way (_load_build.gameSpec: the join over its drawing) - as the user builds it
const path = require('path'), fs = require('fs');
const T = path.resolve(process.argv[2]), arm = process.argv[3] || 'A', to = process.argv[4] || 'HOME', maxS = +process.argv[5] || 480, world = process.argv[6] || null, from = process.argv[7] || null;
const out = path.join(process.cwd(), 'amph_' + arm + '.json');
if (arm === 'A') {
  const BJ = require(path.join(T, '_bake_joined.js')); BJ.loadPanel(); const D = require(path.join(T, '_cage_design.js')); const LB = require(path.join(T, '_load_build.js'));
  const ac = D.ARCHETYPES.find(x => x.key === 'c172');
  const spec0 = LB.gameSpecFull({ v: 0, birth: 1, spec: D.designBake(ac.sel, Object.assign({}, ac.over, { gearFloats: 1, fltAmph: 1, fltPreset: 2 })) }).spec;
  const r = BJ.bakeJoined(spec0); fs.writeFileSync(out, JSON.stringify({ v: 10, name: 'c172 amph (A)', spec: r.spec }));
  console.log('JOIN errors', (r.errors || []).length);
} else {
  const raw = JSON.parse(fs.readFileSync(path.join(T, '..', 'bugReports', 'cessnaFloatsWOrks.json'), 'utf8'));
  raw.spec.cage.fltAmph = 1; fs.writeFileSync(out, JSON.stringify(raw));
}
const LB = require(path.join(T, '_load_build.js'));
const S = LB.gameSpec(JSON.parse(fs.readFileSync(out, 'utf8')));
console.log('ARM', arm, 'BUILD gear.type', S.gear.type, '| floats.amph', !!(S.gear.floats && S.gear.floats.amph), '| gear.retract', JSON.stringify(S.gear.retract || null));
const PT = require(path.join(T, 'pilot_trace.js'));
let lastS = -1, lastSig = '', ups = 0, downs = 0, prevH = null;
const res = PT.runTrace({ key: out, to, max: maxS, ...(world ? { world } : {}), ...(from ? { from } : {}), probeEvery: true, probe: (ap, sim, t) => {
  const c = sim.ctl, g = typeof sim.gear === 'function' ? sim.gear() : null;
  if (prevH !== null && c.gear !== prevH) { if (c.gear === 0) ups++; else downs++; }
  prevH = c.gear;
  const s = Math.floor(t); if (s === lastS) return; lastS = s;
  const sig = ap.phase + '|' + c.gear + '|' + (g ? [g.up, g.locked, g.wow].join() : '-');
  if (sig !== lastSig || s % 20 === 0) console.log('t', s, ap.phase.padEnd(9), 'agl', (sim.cgPos ? '' : ''), 'handle', c.gear, 'gear', g ? JSON.stringify({ up: g.up, locked: g.locked, wow: g.wow, handle: g.handle }) : 'NONE (no sim.gear: params.retract missing)', 'onG', sim.wheelsOnGround ? sim.wheelsOnGround() : '?');
  lastSig = sig;
} });
console.log('SUMMARY', JSON.stringify({ outcome: res.outcome, verdicts: res.verdicts, takeoff: res.takeoff, landing: res.landing, says: res.says, reason: res.reason, why: res.why }).slice(0, 2500));
console.log('RESULT arm', arm, 'outcome', res.outcome, 't', res.t, 'handle up/down changes', ups, '/', downs, 'phases', (res.phases || []).map(p => p.ph).join('>'));
