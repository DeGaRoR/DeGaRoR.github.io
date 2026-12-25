#!/usr/bin/env node
// SCRATCH (* Planes, WS-627 / A0's PC-6 corner question, 25 Dec; never merged).
// Per card: the four shakedown corners as the game computes them, then a sweep of 1..seats occupants (first N seats,
// front to back, as the corners load them) at full fuel and at reserves, sized (the card's own map) and unsized
// (spec.sizing removed). For each: mass, CG x, % MAC, static margin, and for a card with a published envelope
// (ref.cgEnvelope + ref.datumLE, mm from datum) the CG in mm from datum and whether the loading is legal.
// Also every payload line of the full-cabin build (name, mass, any position field) and the derived empty CG.
// Run from flyDiy/ after node tools/build.js:  node tools/_wb_sweep.js [card.json ...]
'use strict';
const path = require('path'), T = __dirname, ROOT = path.join(T, '..');
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const CARDS = process.argv.slice(2).length ? process.argv.slice(2) : ['builds/candidates/pc6_drafting_2026-11-11.json',
  'builds/player/beaver_2026-12-04.json', 'builds/player/garage_touring_prototype_2026-12-04.json', 'builds/cessna172r_2026-11-08.json'];
const clone = o => JSON.parse(JSON.stringify(o));
const f1 = v => (v == null || !isFinite(v)) ? '-' : (+v).toFixed(1), f3 = v => (v == null || !isFinite(v)) ? '-' : (+v).toFixed(3);
for (const f of CARDS) {
  let raw = null; try { raw = require(path.join(ROOT, f)); } catch (e) {}
  const ref = raw && raw.ref || null, env = ref && ref.cgEnvelope, datumLE = ref && ref.datumLE;
  const mtow = ref && ref.figures && ref.figures.specs && ref.figures.specs.mtow && ref.figures.specs.mtow.v;
  const legal = (kg, pct) => { if (!env || env.length < 2) return '';
    const a = env[0], b = env[env.length - 1], t = Math.max(0, Math.min(1, (kg - a.kg) / (b.kg - a.kg)));
    const fwd = a.fwd + t * (b.fwd - a.fwd), aft = a.aft + t * (b.aft - a.aft);
    const ok = pct * 100 >= fwd - 1e-9 && pct * 100 <= aft + 1e-9 && (!mtow || kg <= mtow + 1e-6);
    return ok ? 'LEGAL' : ('OUT (' + fwd.toFixed(1) + '-' + aft.toFixed(1) + ' %' + (mtow && kg > mtow ? ', over MTOW ' + mtow : '') + ')'); };
  console.log('==== ' + f + (env ? '  envelope ' + JSON.stringify(env) + ' datumLE ' + datumLE + ' mm, MTOW ' + mtow : '  (no published envelope)'));
  try {
    const J = LB.loadBuild(path.join(ROOT, f)).spec;
    for (const mode of ['sized', 'unsized']) {
      const S = clone(J); if (mode === 'unsized') delete S.sizing;
      const d = C.buildGen(clone(S)), sh = C.genShakedown(d);
      const w0 = d.spec.wings && d.spec.wings[0], cBar = sh.cBar;
      const E = sh.envelope || {}, xLE = (E.corners && E.corners[0] && E.corners[0].cgPct != null) ? (E.corners[0].cgX - E.corners[0].cgPct * cBar) : (w0 && w0.xLE);
      const mm = x => datumLE != null && xLE != null ? Math.round((x - xLE) * 1000 + datumLE) + ' mm' : '';
      console.log('-- ' + mode + ': sizing applied ' + !!(d.spec.sizing && d.spec.sizing.map && mode === 'sized') + ' | xLE ' + f3(xLE) + ' cBar ' + f3(cBar) +
        ' | seats ' + (d.spec.seats | 0) + ' | baggage ' + (d.spec.cabin && d.spec.cabin.baggage) + ' kg | fuel ' + (d.spec.fuel && d.spec.fuel.litres) + ' L' +
        ' | as drawn: mass ' + f1(sh.mass) + ' cg ' + f1(sh.cgX != null && xLE != null ? (sh.cgX - xLE) / cBar * 100 : null) + ' % ' + mm(sh.cgX) + ' SM ' + f1(sh.staticMargin * 100) + ' %');
      for (const c of E.corners || []) console.log('   corner ' + c.label.padEnd(26) + ' mass ' + f1(c.mass) + ' cg ' + f1(c.cgPct * 100) + ' % ' + mm(c.cgX) + ' SM ' + f1(c.staticMargin * 100) + ' % ' + legal(c.mass, c.cgPct));
      const seats = Math.max(1, d.spec.seats | 0), Lf = (S.fuel && S.fuel.litres > 0) ? S.fuel.litres : 0, Lr = Lf > 10 ? Math.max(4, 0.15 * Lf) : Lf;
      for (const [lab, L] of [['full fuel', Lf], ['reserves', Lr]]) for (let n = 1; n <= seats; n++) {
        const cs = C.genSpecAtFuel(clone(S), L); cs.cabin.pilots = 1; cs.cabin.pax = n - 1; cs.cabin.occupied = null;
        const s2 = C.genShakedown(C.buildGen(cs), { slim: true }), p = xLE != null ? (s2.cgX - xLE) / cBar : null;
        console.log('   sweep ' + lab.padEnd(9) + ' ' + String(n).padStart(2) + ' aboard: mass ' + f1(s2.mass) + ' cg ' + f1(p * 100) + ' % ' + mm(s2.cgX) + ' SM ' + f1(s2.staticMargin * 100) + ' % ' + legal(s2.mass, p));
      }
      if (mode === 'sized') {   // payload lines of the full-cabin, full-fuel build: who sits where
        const cs = C.genSpecAtFuel(clone(S), Lf); cs.cabin.pilots = 1; cs.cabin.pax = seats - 1; cs.cabin.occupied = null;
        const dd = C.buildGen(cs), Lg = (dd.parts && dd.parts.ledger) || {}; let pm = 0;
        for (const k in Lg) { const r = Lg[k]; if (!r.payload) continue; pm += r.mass;
          const pos = Object.keys(r).filter(q => /^(x|cx|cgX|at|pos|arm|station)$/i.test(q)).map(q => q + ' ' + JSON.stringify(r[q])).join(' ');
          console.log('   payload ' + k.padEnd(22) + ' ' + f1(r.mass) + ' kg ' + pos); }
        let em = 0; for (const k in Lg) if (!Lg[k].payload) em += Lg[k].mass;
        console.log('   empty (ledger, non-payload) ' + f1(em) + ' kg; payload ' + f1(pm) + ' kg');
      }
    }
  } catch (e) { console.log('ERROR ' + f + ': ' + (e && e.stack || e)); }
}
