#!/usr/bin/env node
// ci input noseleg-flown-1 (not for merging): THE FLOWN ROWS of a joined card (pj.js's output), on THIS tree's physics
// (cwd = its flyDiy/), the card's spec as written (FLYDIY_RAW_BUILDS=1: no second join). Per card:
//   STAND   on the flat analytic world, braked 4 s then 0.5 s (GATE PROPCLEAR's rig): the settled pitch (deg, + nose up),
//           the disc's least clearance over the ground (m), any strike
//   GEOM    off the built def (60d_gen_pod's own reads): the nose wheel's axle (gear.twX aft of the firewall, twY) and
//           the tyre's bottom against the mains' contact line, the deck angle that gives at rest (deg, + nose up), and the
//           tail strike: the steepest rotation about the mains the aft keel allows (deg)
//   FLY     GATE TOUR's game flights: HOME > HOME and HOME > w15 (Plateau Wild Strip) > HOME - per leg TOUR's line (lift-off,
//           touchdown sink / speed / run, faults incl. prop strike)
//   FLYDIY_RAW_BUILDS=1 node sf.js <card.json> [<card.json> ...] [--nofly]
'use strict';
process.env.FLYDIY_RAW_BUILDS = '1';
const fs = require('fs'), path = require('path');
const T = path.join(process.cwd(), 'tools');
const PT = require(path.join(T, 'pilot_trace.js')); PT.loadPanel();
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js')), TR = require(path.join(T, '_tour_lib.js'));
const args = process.argv.slice(2), nofly = args.includes('--nofly'), files = args.filter(a => !a.startsWith('--'));
const f3 = v => (typeof v === 'number' && isFinite(v) ? v.toFixed(3) : String(v)), D2 = 180 / Math.PI;
for (const file of files) {
  const lab = path.basename(file, '.json');
  try {
    const def = TR.defOf(C, PT, file), S = def.spec, Pp = def.parts || {};
    // GEOM
    const ground = S.gear.y - S.gear.contactR, gx = Pp.gx;
    const tw = Pp.TW >= 0 ? def.nodes[Pp.TW] : null;
    let deck = null, strike = null;
    if (tw && gx != null) deck = Math.atan2(ground - (tw.p[1] - (S.gear.twR || 0)), gx - tw.p[0]) * D2;
    if (Array.isArray(Pp.ST) && gx != null) { let th = 0.6; for (const s of Pp.ST) if (s.x > gx + 0.3) th = Math.min(th, Math.atan2(s.yb - ground, s.x - gx)); strike = th * D2; }
    console.log('GEOM  ' + lab + ' | gear ' + S.gear.type + ', mains x ' + f3(gx) + ' y ' + f3(S.gear.y) + ' | nose axle x ' + f3(tw ? tw.p[0] : null) + ' y ' + f3(tw ? tw.p[1] : null) + ' (twX ' + f3(S.gear.twX) + ', twY ' + f3(S.gear.twY) + ', twR ' + f3(S.gear.twR) +
      ') | deck at rest ' + f3(deck) + ' deg | tail strike at ' + f3(strike) + ' deg about the mains');
    // STAND
    const s = C.makeSim(Object.assign({}, def, { params: Object.assign({}, def.params, { damage: true }) }), C.makeWorld());
    s.reset(0); if (s.stance) s.stance();
    const dr = (s.damage() && s.damage().drive) || [];
    for (let i = 0; i < 240; i++) { s.ctl.brake = 1; s.step(1 / 60); }
    const settle = dr.map(d => d.gapMin); for (const d of dr) d.gapMin = Infinity;
    for (let i = 0; i < 30; i++) { s.ctl.brake = 1; s.step(1 / 60); }
    const gaps = dr.map((d, k) => Number.isFinite(d.gapMin) ? d.gapMin : settle[k]);
    const ax = s.axes(), pitch = -Math.asin(Math.max(-1, Math.min(1, ax[0][1]))) * D2;
    console.log('STAND ' + lab + ' | settled pitch ' + f3(pitch) + ' deg | disc ' + (gaps.length ? gaps.map(f3).join(' / ') : 'none') + ' m over the ground' + (dr.some(d => d.strike) ? ' | STRUCK ' + dr.map(d => d.strike || '-').join(' / ') : '') + ' (PROPCLEAR needs >= 0.10)');
    if (nofly) continue;
    for (const order of [['HOME', 'HOME'], ['HOME', 'w15', 'HOME']]) {
      const d2 = TR.defOf(C, PT, file), TW = TR.tourWorld(C, IN, fs), t0 = Date.now();
      let R;
      try { R = TR.flyTour(C, TW.W, d2, order, { game: {}, log: L2 => console.log('FLY   ' + lab + ' ' + TR.fmtLeg(L2).trim()) }); }
      catch (e) { console.log('FLY   ' + lab + ' THREW ' + order.join(' > ') + ': ' + String(e && e.stack || e).slice(0, 300)); continue; }
      console.log('FLY   ' + lab + ' ' + order.join(' > ') + ': ' + (R.done ? 'DONE' : 'NOT DONE') + ', ' + R.legs.length + ' legs, ' + R.legs.filter(L => L.ok).length + ' ok (' + ((Date.now() - t0) / 1000).toFixed(0) + ' s)');
    }
  } catch (e) { console.log('ERROR ' + lab + ': ' + String(e && e.stack || e).split('\n').slice(0, 2).join(' | ').slice(0, 300)); }
}
console.log('DONE');
