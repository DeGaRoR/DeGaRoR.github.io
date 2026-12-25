// ci input dc3edo-trace-1 (not for merging): FLOATSCLASSIC-WATER's DC-3 on EDO 78-28000, built exactly as the gate builds
// it, with its mass / CG / float figures and the hydroplane run sampled every second (the pilot's phase, speed, pitch,
// controls, the floats' wetness, the sim's outputs that name lift / alpha / thrust / drag / hydro)
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const C = require('./flight_core.js'), H = C.HYDRO, LB = require('./_load_build.js');
const f = (v, d = 3) => (typeof v === 'number' && isFinite(v)) ? +v.toFixed(d) : v;
function rowsOfPreset(nm) {
  const Q = H.presetParams(nm);
  return { fltL: Q.L, fltStep: Q.xs / Q.L, fltB: Q.B, fltH: Q.H, fltBeta: Q.beta, fltBetaBow: Q.betaBow, fltBetaA: Q.betaA, fltHs: Q.hs,
           fltAft: Q.aftAngle, fltAftCurve: Q.aftCurve, fltFlat: Q.flatK, fltStem: Q.stemK, fltRake: Q.rake, fltNoseR: Q.noseR,
           fltPlan: Q.planK, fltStern: Q.bStern, fltFlare: Q.flare, fltMass: Q.mFloat, fltSpreadAft: +(0.28 * Q.scale).toFixed(2),
           fltStyle: Q.style === 'edo' ? 1 : 0 };
}
const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds', 'candidates', 'dc3_2026-10.json'), 'utf8'));
delete raw.spec.gear.floats; raw.spec.gear.type = 'floats';
Object.assign(raw.spec.cage, { gearFloats: 1, fltPreset: 16 + H.EDO_PRESET_NAMES.indexOf('EDO 78-28000') }, rowsOfPreset('EDO 78-28000'),
              { fltTrack: 2.6, fltDrop: 2.9, fltStrutR: 0.06, fltZ: 0, fltInc: 0, fltBoard: 1 });
const spec = LB.gameSpec(raw);
const def = C.buildGen(C.genMigrateSpec(spec));
let M = 0, cx = 0, cy = 0, cz = 0;
const q0 = def.nodes[0]; console.log('node keys: ' + Object.keys(q0).join(','));
for (const q of def.nodes) { const p = q.p || q.pos || [q.x, q.y, q.z]; M += q.m; cx += q.m * p[0]; cy += q.m * p[1]; cz += q.m * p[2]; }
console.log('MASS ' + f(M, 1) + ' kg, CG ' + [cx / M, cy / M, cz / M].map(v => f(v, 4)).join(', '));
const L = def.parts && def.parts.ledger; if (L) for (const k of Object.keys(L)) { const r = L[k]; if (r && typeof r === 'object' && typeof r.m === 'number') console.log('  ledger ' + k + ' m ' + f(r.m, 1) + (r.x != null ? ' x ' + f(r.x, 3) : '')); }
const P = def.parts.floats[0].P, adv = H.floatAdvice(M, P);
console.log('FLOATS ' + JSON.stringify({ L: P.L, B: P.B, H: P.H, xs: P.xs, reserve: f(adv.reserve), pair: f(adv.pairKg, 0) }));
for (const k of ['wing', 'tail', 'aero', 'mass', 'cg', 'engines']) if (spec[k] && typeof spec[k] === 'object') { const o = {}; for (const [a, b] of Object.entries(spec[k])) if (typeof b === 'number') o[a] = f(b, 4); console.log('spec.' + k + ' ' + JSON.stringify(o).slice(0, 900)); }
const world = C.makeWorld(), sea = world.aerodromes.find(a => a.kind === 'water');
const s = C.makeSim(def, world); s.reset(0); C.placeAtAerodrome(s, sea);
const ap = C.makePilot(s, def, world); ap.setRoute(sea, sea);
const OK = /alpha|aoa|lift|thrust|drag|hydro|pitch|ele|trim|cl\b|wet|load|q\b/i;
let t = 0, wetLast = 1, lift = null, n = 0;
while (t < 80) {
  ap.update(1 / 60); s.step(1 / 60); t += 1 / 60; n++;
  if (s.stats().bad) { console.log('BAD at ' + f(t, 2)); break; }
  const v = s.cgVel(), V = Math.hypot(v[0], v[2]); let wet = 0; for (const x of s.hydro.floats) wet += x.wet;
  if (wet === 0 && wetLast > 0 && V > 12 && !lift) { lift = t; console.log('LIFT-OFF ' + f(t, 2) + ' s at ' + f(V, 2) + ' m/s'); }
  wetLast = wet;
  if (n % 60 === 0) {
    const [xA] = s.axes(), pitch = Math.asin(Math.max(-1, Math.min(1, -xA[1]))) * 180 / Math.PI;
    const ctl = {}; for (const [a, b] of Object.entries(s.ctl || {})) if (typeof b === 'number') ctl[a] = f(b, 3);
    const out = {}; for (const [a, b] of Object.entries(s.out || {})) if (typeof b === 'number' && OK.test(a)) out[a] = f(b, 3);
    console.log('t ' + f(t, 1) + ' ' + ap.phase + ' V ' + f(V, 2) + ' vy ' + f(v[1], 2) + ' pitch ' + f(pitch, 2) + ' wet ' + f(wet, 3) + ' ctl ' + JSON.stringify(ctl) + ' out ' + JSON.stringify(out).slice(0, 700));
  }
  if (lift && t > lift + 3) break;
  if (ap.phase === 'ABORT' || ap.phase === 'STOPPED') { console.log('PHASE ' + ap.phase + ' at ' + f(t, 1)); break; }
}
console.log(lift ? 'RESULT lift-off ' + f(lift, 1) + ' s' : 'RESULT NO lift-off in ' + f(t, 1) + ' s');
