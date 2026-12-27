#!/usr/bin/env node
// ci input skisdiag-1 (not for merging): the ultralight through THIS tree's load door, no cache, with a probe that calls
// PAGE.load again and says whether it throws (the load door swallows a throw: the layers chained after it skip their load).
//   FLYDIY_JOIN_NOCACHE=1 FLYDIY_JOIN_PROBE=<probe.js> node spec.js <out.json>      (cwd = the tree's flyDiy/)
'use strict';
const path = require('path'), fs = require('fs');
const LB = require(path.join(process.cwd(), 'tools', '_load_build.js'));
const r = LB.gameSpecFull(JSON.parse(fs.readFileSync(path.join(process.cwd(), 'tools/fixtures/build_v7_ultralight_2026-09-05.json'), 'utf8')));
fs.writeFileSync(process.argv[2], JSON.stringify(r.spec));
console.log('probe: ' + r.probe); console.log('errors: ' + JSON.stringify(r.errors).slice(0, 600)); console.log('steps: ' + JSON.stringify(r.steps).slice(0, 600));
