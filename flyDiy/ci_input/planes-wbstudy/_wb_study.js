#!/usr/bin/env node
// SCRATCH (* Planes, WS-571 study, 25 Dec; never merged). Run from OUTSIDE a tree:
//   node /tmp/_wb_study.js <tree>/flyDiy [--json=out.json]
// Per card: every ledger row (the generator's mass sections, 61_gen_frame.js) with its mass and its own centroid
// (mx / mass) in m and in % MAC, unsized and sized (the card's map), for the as-drawn build and the EMPTY build (no crew,
// no fuel, no cargo); then the empty CG, the as-drawn CG and the corners. For the PC-6 and the DC-3 it also turns on
// GEN_MASS_TRACE and lists, per section, the ten heaviest node lumps with their x in % MAC (where each mass is hung).
'use strict';
const path = require('path'), fs = require('fs'), R = path.resolve(process.argv[2] || '.');
const JO = (process.argv.find(a => a.startsWith('--json=')) || '').slice(7);
const C = require(path.join(R, 'tools/flight_core.js'));
let LB = null; try { LB = require(path.join(R, 'tools/_load_build.js')); } catch (e) {}
const CARDS = ['builds/candidates/pc6_drafting_2026-11-11.json', 'builds/candidates/dc3_2026-10.json', 'builds/cessna172r_2026-11-08.json',
  'builds/jodel_2026-09-20_corrected.json', 'builds/candidates/carbon_cub_ss.json', 'builds/cub_2026-09-20_corrected.json',
  'builds/pa18_floats_2026-10-23.json', 'builds/player/beaver_2026-12-04.json', 'builds/candidates/electric_trainer.json',
  'builds/candidates/pc6_floats_2026-11-13.json', 'builds/candidates/ls4_2026-11.json', 'builds/candidates/tigermoth_2026-10.json',
  'builds/candidates/stearman_2026-10.json', 'builds/candidates/camel_2026-10.json', 'builds/candidates/superpetrel_V4_2.json',
  'builds/player/pa28_cherokee_2026-12-04.json', 'builds/player/pipistrel_starter_2026-12-04.json', 'builds/player/garage_touring_prototype_2026-12-04.json'];
const TRACE = { 'builds/candidates/pc6_drafting_2026-11-11.json': 1, 'builds/candidates/dc3_2026-10.json': 1 };
const clone = o => JSON.parse(JSON.stringify(o)), out = {}, n1 = v => (v == null || !isFinite(v)) ? '-' : (+v).toFixed(1);
function load(f) { const p = path.join(R, f); if (LB) try { return clone(LB.loadBuild(p).spec); } catch (e) {} const j = JSON.parse(fs.readFileSync(p, 'utf8')); return clone(j.spec || j); }
function emptySpec(S) { let s = clone(S); try { s = C.genSpecAtFuel(s, 0); } catch (e) {} if (s.fuel) s.fuel.litres = 0;
  s.cabin = s.cabin || {}; s.cabin.pilots = 0; s.cabin.pax = 0; s.cabin.occupied = null; s.cabin.baggage = 0; return s; }
function rows(def, P) { const L = (def.parts && def.parts.ledger) || {}, r = [];
  for (const k in L) { const e = L[k]; if (!e || !(e.mass > 0)) continue; r.push({ sec: k, kg: e.mass, x: e.mx != null ? e.mx / e.mass : null, pct: e.mx != null ? P(e.mx / e.mass) : null, payload: !!e.payload, nodeM: e.nodeM || null }); }
  return r.sort((a, b) => b.kg - a.kg); }
for (const f of CARDS) {
  const o = out[f] = { card: f };
  try {
    const S0 = load(f);
    for (const mode of ['unsized', 'sized']) {
      const S = clone(S0); if (mode === 'unsized') delete S.sizing; else if (!S.sizing) { o[mode] = { none: true }; continue; }
      globalThis.GEN_MASS_TRACE = !!TRACE[f];
      const d = C.buildGen(clone(S)), sh = C.genShakedown(d), w0 = d.spec.wings && d.spec.wings[0], cBar = sh.cBar || (w0 && w0.chord);
      const E = sh.envelope || {}, c0 = E.corners && E.corners[0];
      const xLE = (c0 && c0.cgPct != null) ? (c0.cgX - c0.cgPct * cBar) : (w0 && (w0.xLEmac != null ? w0.xLEmac : w0.xLE));
      const P = x => (x - xLE) / cBar * 100;
      const de = C.buildGen(emptySpec(S)), se = C.genShakedown(de, { slim: true });
      globalThis.GEN_MASS_TRACE = false;
      const m = o[mode] = { xLE, cBar, empty: { kg: se.mass, pct: P(se.cgX) }, drawn: { kg: sh.mass, pct: P(sh.cgX), sm: sh.staticMargin * 100 },
        corners: (E.corners || []).map(c => ({ label: c.label, kg: c.mass, pct: P(c.cgX), sm: c.staticMargin * 100 })), rowsEmpty: rows(de, P), rowsDrawn: rows(d, P) };
      if (TRACE[f]) { const nodes = (de.nodes || de.parts && de.parts.nodes || []); m.lumps = {};
        for (const r of m.rowsEmpty) if (r.nodeM) { const agg = {}; for (const [i, dm] of r.nodeM) agg[i] = (agg[i] || 0) + dm;
          const xs = i => { const nd = nodes[i]; const p = nd && (nd.p || nd.pos || nd); return p && (p[0] != null ? p[0] : p.x); };
          m.lumps[r.sec] = Object.keys(agg).map(i => [+i, agg[i], xs(+i)]).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([i, dm, x]) => ({ node: i, kg: dm, pct: x != null ? P(x) : null })); }
        for (const r of m.rowsEmpty) delete r.nodeM; for (const r of m.rowsDrawn) delete r.nodeM; }
      else { for (const r of m.rowsEmpty) delete r.nodeM; for (const r of m.rowsDrawn) delete r.nodeM; }
      console.log('== ' + f + ' [' + mode + '] xLE ' + n1(xLE * 1000) + ' mm cBar ' + n1(cBar * 1000) + ' mm | EMPTY ' + n1(se.mass) + ' kg ' + n1(m.empty.pct) + ' % | drawn ' + n1(sh.mass) + ' kg ' + n1(m.drawn.pct) + ' % SM ' + n1(m.drawn.sm));
      for (const c of m.corners) console.log('   corner ' + c.label.padEnd(26) + n1(c.kg) + ' kg ' + n1(c.pct) + ' % SM ' + n1(c.sm));
      for (const r of m.rowsEmpty) console.log('   empty row ' + r.sec.padEnd(12) + n1(r.kg).padStart(8) + ' kg at ' + n1(r.pct).padStart(7) + ' % MAC  (moment ' + n1(r.kg * (r.pct || 0) / 100 * cBar) + ' kg.m about the MAC LE)');
      for (const r of m.rowsDrawn.filter(q => q.payload)) console.log('   payload ' + r.sec.padEnd(12) + n1(r.kg).padStart(8) + ' kg at ' + n1(r.pct).padStart(7) + ' % MAC');
      if (m.lumps) for (const k in m.lumps) console.log('   lumps ' + k.padEnd(10) + m.lumps[k].map(l => n1(l.kg) + '@' + n1(l.pct)).join(' '));
    }
  } catch (e) { o.err = String(e && e.stack || e).split('\n').slice(0, 3).join(' | '); console.log('== ' + f + ' ERR ' + o.err); }
}
if (JO) fs.writeFileSync(JO, JSON.stringify(out, null, 1));
