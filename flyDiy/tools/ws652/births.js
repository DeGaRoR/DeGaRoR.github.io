#!/usr/bin/env node
// WS-652 SCRATCH: the new-plane births of every class (+ the nose engine types, a twin), JUDGED (GATE NEWPLANE's judge,
// the hop on) and their joined specs written for quickshot. One JSON line a build: ok, fails, the stance, the nose keel
// against the cabin's.   node tools/ws652/births.js <outdir> [--only id,id]
'use strict';
const path = require('path'), fs = require('fs');
const T = path.join(__dirname, '..'); process.chdir(T);
const OUT = path.resolve(process.argv[2] || '/tmp/ws652'); fs.mkdirSync(OUT, { recursive: true });
const only = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const NL = require(path.join(T, '_newplane_lib.js')); NL.init();
const SET0 = [
  ["ul1", { class: "ul1" }], ["ulm", { class: "ulm" }], ["lsa", { class: "lsa" }], ["eab", { class: "eab" }],
  ["n23", { class: "n23" }], ["sail", { class: "sail" }],
  ["lsa-tail", { class: "lsa", gear: "tail" }], ["ulm-trike", { class: "ulm", gear: "trike" }],
  ["eab-inline", { class: "eab", engType: "inline" }], ["eab-vee", { class: "eab", engType: "vee" }],
  ["eab-electric", { class: "eab", engType: "electric" }], ["n23-radial", { class: "n23", engType: "radial" }],
  ["n23-turbine", { class: "n23", engType: "turbine" }], ["n23-twin", { class: "n23", engArch: "twin" }],
  ["eab-trike-low", { class: "eab", gear: "trike" }],
];
// WS-652 part 2: the Utility / cargo births (--set=util)
const SETU = [
  ["util", { class: "util" }], ["util-turbine", { class: "util", engType: "turbine" }],
  ["util-trike", { class: "util", gear: "trike" }], ["util-cargo", { class: "util", mission: "cargo" }],
  ["util-twin", { class: "util", engArch: "twin" }], ["util-twin-radial", { class: "util", engArch: "twin", engType: "radial" }],
  ["util-three", { class: "util", engArch: "three" }], ["util-twin3", { class: "util", engArch: "twin", bays: 4 }],
  ["util-floats", { class: "util", gear: "floats" }], ["util-low", { class: "util", wing: "low", gear: "trike" }],
];
const SET = process.argv.includes("--set=util") ? SETU : SET0;
for (const [id, ch] of SET) {
  if (only.length && !only.includes(id)) continue;
  let r;
  try { r = NL.judge(ch, { hop: true, keepSpec: true }); } catch (e) { r = { ok: false, fails: ['threw: ' + String(e && e.message || e).slice(0, 200)], m: {} }; }
  if (r.spec) fs.writeFileSync(path.join(OUT, id + '.json'), JSON.stringify({ spec: r.spec }));
  const c = (r.spec && r.spec.cage) || {};
  console.log('BIRTH ' + JSON.stringify({ id, ok: r.ok, fails: r.fails, cowl: r.m.cowl, model: r.m.model, gear: r.m.gear, deck: r.m.deck,
    noseShare: r.m.noseShare, tipBack: r.m.tipBack, sm: r.m.sm, empty: r.m.empty, Vs: r.m.Vs, hop: r.m.hop && (r.m.hop.ok != null ? (r.m.hop.ok ? 'ok ' + r.m.hop.t60 + ' s' : r.m.hop.why) : r.m.hop),
    fit: r.m.fit, rows: { noseH: c.noseH, noseKeelFollow: c.noseKeelFollow, noseW: c.noseW, s1Z: c.s1Z, s2Drop: c.s2Drop, s1Drop: c.s1Drop } }));
}
console.log('BIRTHS DONE');
