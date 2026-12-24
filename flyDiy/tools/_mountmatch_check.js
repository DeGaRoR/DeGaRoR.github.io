#!/usr/bin/env node
// GATE MOUNTMATCH (ENGUNITS E1m, 15 Dec; the user: the engine's mount in the flight model must be right, and the drawn one the
// same): every leg of an engine mount the garage draws ends on the structure the flown frame hangs that engine on. Builds
// go through the game's own load chain (_load_build.js); a probe hands back the members the engine layer drew
// (CAGE_ENG.mounts) and the frame is built from the very spec that chain gives. For each drawn leg and brace: its airframe end
// against the lines between the nodes the engine's own nodes are tied to (a spar, a longeron, a root fitting, the fin's spars).
//   node tools/_mountmatch_check.js [--only <part of a name>] [--verbose]
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..');
process.chdir(ROOT);
const A = process.argv.slice(2), ONLY = A.includes('--only') ? A[A.indexOf('--only') + 1] : null, VERB = A.includes('--verbose');
const probe = path.join(os.tmpdir(), 'mountmatch_probe_' + process.pid + '.js');
fs.writeFileSync(probe, 'var E=window.CAGE_ENG;return E?{mounts:E.mounts||[],units:E.units.map(function(u){return {kind:u.kind,at:u.at}})}:null;');
process.env.FLYDIY_JOIN_PROBE = probe;
const LB = require('./_load_build.js'), C = require('./flight_core.js');
const FLOATS = 'bugReports/cessnaFloatsWOrks.json', LAZ = 'builds/player/lazair_2026-12-04.json';
const PYL = { wgPos: 0, cowlOn: 0, engPylonH: 1.0 }, BL = { engPylonForm: 1, engPylonTube: 1 };
// [name, build, rows, legs drawn, the farthest a leg may end from the line it stands for (m)]
// (the frame's lines run in the members' middles and the legs end on the skin over them: the tolerance is the depth between)
// SPAR: a wing engine's fittings are bolted to a spar's FACE, 0.62 of its half depth above and below its middle, so the height is
// the spar's own and the fault to catch is fore and aft (the drawn spar 54 mm ahead of the frame's, 16 Dec): measured against
// the spar nodes' own lines alone, at most 20 mm fore or aft and 100 mm up or down. (One 60 mm distance for both, the first cut of
// this check, 15 Dec: it refused a bolt on the spar for standing 85 mm over its middle, where the fitting belongs.) WAS: that 54 mm,
// put back on every fitting of the case, must be refused each time
const SPAR = { x: 0.02, y: 0.10 }, WAS = 0.054;
const CASES = [
  ['the Lazair on its spar', LAZ, { engSparMount: 1 }, 8, SPAR],
  ['a wing pair on the spar', FLOATS, { engMount: 3, cowlOn: 0, engSparMount: 1 }, 8, SPAR],
  ['a wing pair pushing, on the rear spar', FLOATS, { engMount: 3, cowlOn: 0, engAim: 2, engSparMount: 1 }, 8, Object.assign({ rear: 1 }, SPAR)],
  ['two pylon legs on the wing', FLOATS, Object.assign({ engMount: 2 }, PYL), 4, 0.20],
  ['one pillar on the wing, tubes', FLOATS, Object.assign({ engMount: 2 }, PYL, BL), 4, 0.20],
  ['two pylon legs on the fuselage', FLOATS, Object.assign({ engMount: 2, engPylonAt: 1 }, PYL), 4, 0.20],
  ['one pillar on the fuselage, tubes', FLOATS, Object.assign({ engMount: 2, engPylonAt: 1 }, PYL, BL), 4, 0.20],
  ['a lifted wing pair', FLOATS, { engMount: 3, cowlOn: 0, engNacOver: 1, engNacLift: 0.3 }, 8, 0.20],
  ['rear fuselage stubs, tubes', FLOATS, { engMount: 3, cowlOn: 0, engNacOver: 2, engPylonTube: 1 }, 8, 0.20],
].filter(c => !ONLY || c[0].includes(ONLY));
let bad = 0;
const check = (ok, what, why) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + what + (ok || !why ? '' : ' - ' + why)); return ok; };
const segD = (p, a, b) => {
  const d = [0, 1, 2].map(i => b[i] - a[i]), q = [0, 1, 2].map(i => p[i] - a[i]), l2 = d.reduce((s, x) => s + x * x, 0);
  const t = l2 > 1e-12 ? Math.max(0, Math.min(1, d.reduce((s, x, i) => s + x * q[i], 0) / l2)) : 0;
  const v = q.map((x, i) => x - t * d[i]);
  return { d: Math.hypot(...v), v };
};
for (const [name, file, rows, legs, tol] of CASES) {
  let B;
  try {
    const j = JSON.parse(fs.readFileSync(file, 'utf8')), sp = j.spec || j;
    sp.cage = Object.assign({}, sp.cage, rows);
    B = LB.loadBuild(j);
  } catch (e) { check(false, name, e.message.slice(0, 300)); continue; }
  const R = B.probe, def = C.buildGen(B.spec), N = def.nodes.map(n => n.p);
  if (!R || !R.mounts) { check(false, name, 'the engine layer drew nothing: ' + JSON.stringify(R)); continue; }
  const EN = def.refs.engine, engs = B.spec.engines;
  const mem = (def.members || def.beams).map(m => m.a != null ? [m.a, m.b] : [m[0], m[1]]);
  const drawn = R.mounts.filter(m => m.role === 'leg'), out = [];
  for (const m of R.mounts) {
    if (m.role === 'rail') continue;
    const at = R.units[m.unit].at, e = engs[Math.min(m.unit, engs.length - 1)];
    const p = [e.x + at[2] - m.b[2], e.y - at[1] + m.b[1], m.b[0]];             // the layer's metres into the frame's
    // the unit's own nodes BY PLACE, as the game binds a propeller to its engine (app.js engNodesFor): the frame lists a pair's
    // port node first, the garage its +x unit, so the two indices name opposite sides
    const zd = n => Math.abs(N[n][2] - at[0]), zn = Math.min(...EN.map(zd));
    const mine = R.units.length === 1 ? EN : EN.filter(n => zd(n) < zn + 0.02);
    const anc = new Set();
    let ring = new Set(mine);
    for (let hop = 0; hop < 2; hop++) { const next = new Set();                  // (a foot under the spar is one hop, its own anchors the next)
      for (const [a, b] of mem) for (const [x, y] of [[a, b], [b, a]]) if (ring.has(x) && !mine.includes(y)) { anc.add(y); if (/MNT|PYB/.test(def.nodes[y].tag || def.nodes[y].name || '')) next.add(y); }
      ring = next; }
    let L = [...anc];
    if (tol.x) L = L.filter(n => (def.nodes[n].tag || def.nodes[n].name || '').startsWith(tol.rear ? 'WR' : 'WF'));   // (the one spar it is bolted to)
    const near = p => { let best = { d: Infinity, v: [Infinity, Infinity, Infinity] };
      for (let i = 0; i < L.length; i++) for (let k = i; k < L.length; k++) { const s = segD(p, N[L[i]], N[L[k]]); if (s.d < best.d) best = s; }
      return best; };
    const best = near(p);
    out.push({ role: m.role, d: best.d, v: best.v, p, was: tol.x ? [-WAS, WAS].map(o => near([p[0] + o, p[1], p[2]])) : null });
  }
  const worst = out.reduce((s, o) => Math.max(s, o.d), 0), far = i => out.reduce((s, o) => Math.max(s, Math.abs(o.v[i])), 0), mm = v => (1000 * v).toFixed(0);
  if (VERB) for (const o of out) console.log('     ' + o.role + ' ' + o.p.map(v => v.toFixed(3)).join(', ') + '  ' + mm(o.d) + ' mm (' + o.v.map(mm).join(', ') + ')');
  if (tol.x) { check(drawn.length === legs && isFinite(worst) && far(0) <= tol.x && far(1) <= tol.y && far(2) <= 0.005, name + ': ' + drawn.length + ' legs drawn on the ' + (tol.rear ? 'rear' : 'front') + ' spar, at most '
      + mm(far(0)) + ' mm fore or aft of it (' + mm(tol.x) + ' allowed) and ' + mm(far(1)) + ' mm above or below its middle (' + mm(tol.y) + ' allowed)', drawn.length !== legs ? legs + ' legs expected' : 'far along ' + mm(far(2)) + ' mm');
    check(out.length && out.every(o => o.was.every(w => isFinite(w.d) && Math.abs(w.v[0]) > tol.x)), name + ': the same fittings ' + mm(WAS) + ' mm ahead of the spar, or behind it, are refused', 'a shifted fitting passes'); continue; }
  check(drawn.length === legs && worst <= tol, name + ': ' + drawn.length + ' legs drawn, the farthest end ' + (1000 * worst).toFixed(0) + ' mm from the structure that holds the engine (at most ' + 1000 * tol + ')',
    drawn.length !== legs ? legs + ' legs expected' : '');
}
try { fs.unlinkSync(probe); } catch (e) {}
console.log('\nGATE MOUNTMATCH: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
process.exit(bad ? 1 : 0);
