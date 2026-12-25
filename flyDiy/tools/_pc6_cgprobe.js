#!/usr/bin/env node
// SCRATCH (* Planes, WS-571 prep + A0's WS-553 balance check, 25 Dec; never merged).
// Run from OUTSIDE a tree:  node /tmp/_pc6_cgprobe.js <tree>/flyDiy [--all] [--json=out.json]
// Per card (the PC-6 alone, or with --all the 36 cards WS-553 moved to layoutV 2): empty mass and empty CG (no crew,
// no fuel, no cargo), the as-drawn CG and the four shakedown corners, all unsized (spec.sizing removed), in % MAC.
// Works on old trees: only buildGen + genShakedown, with fallbacks. The PC-6 also prints its heaviest ledger lines.
'use strict';
const path = require('path'), fs = require('fs'), R = path.resolve(process.argv[2] || '.');
const ALL = process.argv.includes('--all'), JO = (process.argv.find(a => a.startsWith('--json=')) || '').slice(7);
const C = require(path.join(R, 'tools/flight_core.js'));
let LB = null; try { LB = require(path.join(R, 'tools/_load_build.js')); } catch (e) {}
const PC6 = 'builds/candidates/pc6_drafting_2026-11-11.json';
const WS553 = ['builds/archaeopteryx_2026-11-10.json', 'builds/candidates/B-ITES.json', 'builds/candidates/Twin_busher_floats_4b.json',
  'builds/candidates/build_v7_ultralight_2026-09-05_floats.json', 'builds/candidates/build_v8_pusher_2026-09-11.json', 'builds/candidates/carbon_cub_ss.json',
  'builds/candidates/dc3_2026-10.json', 'builds/candidates/electric_trainer.json', 'builds/candidates/flydiy-build (4).json', 'builds/candidates/ls4_2026-11.json',
  'builds/candidates/mosquito.json', PC6, 'builds/candidates/pc6_floats_2026-11-13.json', 'builds/candidates/ruckus_2026-11-09.json',
  'builds/candidates/ruckus_std_2026-11-09.json', 'builds/candidates/stearman_2026-10.json', 'builds/candidates/stol_cub_showcase.json',
  'builds/candidates/superpetrel_V4_2.json', 'builds/candidates/tigermoth_2026-10.json', 'builds/candidates/ugly_bi.json', 'builds/cessna172r_2026-11-08.json',
  'builds/cub_2026-09-20.json', 'builds/cub_2026-09-20_corrected.json', 'builds/jodel_2026-09-20_corrected.json', 'builds/pa18_floats_2026-10-23.json',
  'builds/player/beaver_2026-12-04.json', 'builds/player/chinook_modified_2026-12-04.json', 'builds/player/chinook_stol_2026-12-04.json',
  'builds/player/christen_eagle_2026-12-04.json', 'builds/player/garage_touring_prototype_2026-12-04.json', 'builds/player/lazair_2026-12-04.json',
  'builds/player/minimax_2026-12-04.json', 'builds/player/pa28_cherokee_2026-12-04.json', 'builds/player/pipistrel_starter_2026-12-04.json',
  'builds/player/risen_2026-12-04.json', 'builds/player/spitfire_wip_2026-12-04.json'];
const clone = o => JSON.parse(JSON.stringify(o)), out = {};
function load(f) { const p = path.join(R, f); if (LB) try { return clone(LB.loadBuild(p).spec); } catch (e) {} const j = JSON.parse(fs.readFileSync(p, 'utf8')); return clone(j.spec || j); }
function emptySpec(S) { let s = clone(S); try { if (C.genSpecAtFuel) s = C.genSpecAtFuel(s, 0); } catch (e) {} if (s.fuel) s.fuel.litres = 0;
  s.cabin = s.cabin || {}; s.cabin.pilots = 0; s.cabin.pax = 0; s.cabin.occupied = null; s.cabin.baggage = 0; return s; }
for (const f of (ALL ? WS553 : [PC6])) {
  const r = { card: f };
  try {
    const S = load(f); delete S.sizing; r.layoutV = S.layoutV || 1;
    const d = C.buildGen(clone(S)), sh = C.genShakedown(d), w0 = d.spec.wings && d.spec.wings[0];
    const cBar = sh.cBar || sh.mac || (w0 && w0.chord), E = sh.envelope || {}, c0 = E.corners && E.corners[0];
    const xLE = (c0 && c0.cgPct != null) ? (c0.cgX - c0.cgPct * cBar) : (w0 && (w0.xLEmac != null ? w0.xLEmac : w0.xLE));
    const P = x => (x - xLE) / cBar * 100;
    r.drawn = { mass: sh.mass, cg: P(sh.cgX), sm: sh.staticMargin * 100 };
    r.corners = (E.corners || []).map(c => ({ label: c.label, mass: c.mass, cg: P(c.cgX), sm: c.staticMargin * 100 }));
    const w = r.corners.slice().sort((a, b) => a.sm - b.sm)[0]; r.worst = w || null;
    r.aft = r.corners.length ? Math.max.apply(null, r.corners.map(c => c.cg)) : null;
    try { const de = C.buildGen(emptySpec(S)), se = C.genShakedown(de, { slim: true }); r.empty = { mass: se.mass, cg: P(se.cgX) }; }
    catch (e) { r.empty = { err: String(e && e.message || e).slice(0, 120) }; }
    if (f === PC6) { const Lg = (d.parts && d.parts.ledger) || {}, rows = [];
      for (const k in Lg) { const q = Lg[k], x = q.x != null ? q.x : (q.cx != null ? q.cx : q.cgX); rows.push([k, q.mass, x, !!q.payload]); }
      rows.sort((a, b) => b[1] - a[1]); r.ledger = rows.slice(0, 25).map(q => q[0] + ' ' + (+q[1]).toFixed(1) + ' kg' + (q[2] != null ? ' at ' + P(q[2]).toFixed(1) + ' % MAC' : '') + (q[3] ? ' (payload)' : '')); }
  } catch (e) { r.err = String(e && e.stack || e).split('\n').slice(0, 3).join(' | '); }
  out[f] = r;
  const n = v => (v == null || !isFinite(v)) ? '-' : (+v).toFixed(1);
  console.log(f.padEnd(62) + ' L' + r.layoutV + ' | empty ' + (r.empty ? n(r.empty.mass) + ' kg ' + n(r.empty.cg) + ' %' + (r.empty.err ? ' ERR ' + r.empty.err : '') : '-') +
    ' | drawn ' + (r.drawn ? n(r.drawn.mass) + ' kg ' + n(r.drawn.cg) + ' % SM ' + n(r.drawn.sm) : '-') + ' | most aft ' + n(r.aft) + ' %' +
    ' | worst ' + (r.worst ? r.worst.label + ' SM ' + n(r.worst.sm) : '-') + (r.err ? ' | ERR ' + r.err : ''));
  if (r.ledger) for (const l of r.ledger) console.log('    ledger ' + l);
}
if (JO) fs.writeFileSync(JO, JSON.stringify(out, null, 1));
