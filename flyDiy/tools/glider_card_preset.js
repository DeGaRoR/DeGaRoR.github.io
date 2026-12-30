// GLIDERS (WS-524) the Engine model tile's write, headless, for a card: which cage rows the preset sets (the load chain's
// 'engPreset:<name>' door, tools/_load_build.js), and whether the build then flies the registry row (no custom engine:
// the dials ARE the preset - _cage_join's identity ruling) - the rows to write into the card file.
// node tools/glider_card_preset.js <archae|ls4> "<engine page preset name>" [--out=<file.json>]
'use strict';
const path = require('path'), fs = require('fs');
const T = __dirname + '/';
const FILES = { ls4: 'builds/candidates/ls4_2026-11.json', archae: 'builds/archaeopteryx_2026-11-10.json' };
const [plane, name] = process.argv.slice(2).filter(a => !a.startsWith('--'));
const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=').slice(1).join('=') : null; };
const LB = require(T + '_load_build.js');
const raw = JSON.parse(fs.readFileSync(path.join(T, '..', FILES[plane]), 'utf8')), rs = raw.spec || raw;
const before = LB.loadBuild(JSON.parse(JSON.stringify(raw)));
const after = LB.loadBuild(Object.assign(JSON.parse(JSON.stringify(raw)), { afters: ['engPreset:' + name] }));
const c0 = rs.cage || {}, c1 = (after.spec && after.spec.cage) || {}, cb = (before.spec && before.spec.cage) || {};
const diff = {};
for (const k of new Set([...Object.keys(c0), ...Object.keys(c1)])) if (JSON.stringify(c0[k]) !== JSON.stringify(c1[k]) && JSON.stringify(cb[k]) !== JSON.stringify(c1[k])) diff[k] = c1[k];
const eng = s => s && s.engines && s.engines[0] ? { type: s.engines[0].type, custom: s.engines[0].custom ? { powerW: s.engines[0].custom.powerW, rpm: s.engines[0].custom.rpm } : null } : null;
console.log('BEFORE engine ' + JSON.stringify(eng(before.spec)) + ' engPreset ' + cb.engPreset);
console.log('AFTER  engine ' + JSON.stringify(eng(after.spec)) + ' engPreset ' + c1.engPreset);
console.log('THE ROWS THE PRESET SET (' + Object.keys(diff).length + '): ' + JSON.stringify(diff));
if (after.errors && after.errors.length) console.log('ERRORS ' + JSON.stringify(after.errors).slice(0, 600));
if (arg('out')) { fs.writeFileSync(arg('out'), JSON.stringify(diff, null, 1) + '\n'); console.log('wrote ' + arg('out')); }
