#!/usr/bin/env node
// WS-652 SCRATCH (never lands): THE UTILITY BALANCE MAP. For each Utility birth (the fit on), the design check's pitch and
// control rows with their reasons, the loading corners and the masses; then a sweep over the drawn aeroplane (no fit):
// the wing fore/aft (wgDx), the bays, the baggage, the stab chord - what passes pitch.sm (every corner >= 0) AND
// ctl.flare (<= 1.30) together.   node tools/ws652/diag.js
'use strict';
const path = require('path');
const T = path.join(__dirname, '..'); process.chdir(T);
const NL = require(path.join(T, '_newplane_lib.js')); NL.init();
const BJ = require(path.join(T, '_bake_joined.js'));
const C = require(path.join(T, 'flight_core.js'));
const SH = require(path.join(T, '_scene_headless.js'));
const r3 = v => (v == null || !isFinite(v)) ? null : Math.round(v * 1000) / 1000;
function evalSpec(spec) {
  const W = SH.context().ctx;
  if (W.CAGE_PAGE && W.CAGE_PAGE.load) { try { W.CAGE_PAGE.load(spec); } catch (e) {} }
  const j = BJ.bakeJoined(spec);
  const def = C.buildGen(JSON.parse(JSON.stringify(j.spec)));
  const sh = C.genShakedown(def, { corners: true });
  const rows = (sh.design && sh.design.rows) || [];
  const R = id => rows.find(r => r.id === id) || {};
  const env = sh.envelope || {};
  return {
    sm0: r3(sh.staticMargin), smA: r3(R('pitch.sm').value), flare: R('ctl.flare').value, elev: R('ctl.elevator').value,
    worst: env.worst && env.worst.label, corners: (env.corners || []).map(k => (k.label || '?') + ' ' + r3(k.staticMargin)).join(' / '),
    empty: Math.round(sh.empty), gross: Math.round(sh.gross || sh.mass), seats: def.spec && def.spec.seats,
    Vh: R('pitch.Vh').value, fails: rows.filter(r => r.level === 'fail').map(r => r.id).join(','),
    pass: !rows.some(r => r.level === 'fail' && /^(pitch|ctl)\./.test(r.id)),
  };
}
const SET = [
  ['util', { class: 'util' }], ['util-turbine', { class: 'util', engType: 'turbine' }],
  ['util-twin', { class: 'util', engArch: 'twin' }], ['util-three', { class: 'util', engArch: 'three' }],
];
for (const [id, ch] of SET) {
  let base;
  try { base = NL.joinedOf(ch, {}); } catch (e) { console.log('DIAG ' + id + ' threw ' + e.message); continue; }
  const s0 = base.j.spec, c0 = s0.cage || {};
  console.log('DIAG ' + id + ' fit ' + JSON.stringify(base.fit) + ' :: ' + JSON.stringify(evalSpec(JSON.parse(JSON.stringify(s0)))));
  const dx0 = +c0.wgDx || 0;
  const variants = [];
  for (const ddx of [-0.6, -0.3, 0, 0.3, 0.6]) variants.push({ wgDx: +(dx0 + ddx).toFixed(2) });
  for (const bays of [1, 2, 3]) for (const ddx of [-0.3, 0, 0.3]) variants.push({ paxCount: bays, wgDx: +(dx0 + ddx).toFixed(2) });
  for (const st of [1.2, 1.4, 1.6]) for (const ddx of [0, 0.3]) variants.push({ stChord: st, wgDx: +(dx0 + ddx).toFixed(2) });
  for (const v of variants) {
    const s = JSON.parse(JSON.stringify(s0));
    s.cage = Object.assign({}, s.cage, v);
    let r;
    try { r = evalSpec(s); } catch (e) { r = { threw: String(e.message).slice(0, 120) }; }
    console.log('  VAR ' + id + ' ' + JSON.stringify(v) + ' -> ' + JSON.stringify(r));
  }
  for (const bag of [20, 40]) {
    const s = JSON.parse(JSON.stringify(s0)); s.cabin = Object.assign({}, s.cabin, { baggage: bag });
    let r; try { r = evalSpec(s); } catch (e) { r = { threw: String(e.message).slice(0, 120) }; }
    console.log('  VAR ' + id + ' {"baggage":' + bag + '} -> ' + JSON.stringify(r));
  }
}
console.log('DIAG DONE');
