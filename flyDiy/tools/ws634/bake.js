#!/usr/bin/env node
// WS-616: the chooser's Cub and C172 on floats, as _new_plane.js bears them (the bake, the birth load, the stance fit) -
// GATE FLOATKIT's own recipe. node bake.js --tree <flyDiy dir> --out specs.json
'use strict';
const path = require('path'), fs = require('fs'), cp = require('child_process');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] != null ? argv[i + 1] : d; };
const TREE = path.resolve(opt('tree', '.')), T = path.join(TREE, 'tools'), OUT = opt('out', 'specs.json');
const child = cp.spawnSync(process.execPath, ['-e', `
  const L = require('./_bake_joined.js').loadPanel(), D = L.D, NP = require('./_new_plane.js');
  const out = {}, keys = D.ARCHETYPES.map(a => a.key);
  for (const k of ['cub', 'c172']) { const a = D.ARCHETYPES.find(x => x.key === k); if (!a) { out[k] = 'no archetype ' + k + ' of ' + keys.join(','); continue; }
    const b = NP.fromArchetype(a); out[k + 'F'] = NP.bake(NP.complete(Object.assign(NP.complete(b).choices, { gear: 'floats' })).choices).spec; out[k + 'L'] = NP.bake(NP.complete(b).choices).spec; }
  process.stdout.write('@@' + JSON.stringify(out) + '@@');`], { cwd: T, encoding: 'utf8', maxBuffer: 1 << 27 });
const said = /@@([\s\S]*)@@/.exec(child.stdout || '');
if (!said) throw new Error('the bake said nothing: ' + String(child.stderr || child.error || '').slice(0, 900));
const baked = JSON.parse(said[1]);
const LB = require(path.join(T, '_load_build.js')), NP = require(path.join(T, '_new_plane.js'));
const clone = o => JSON.parse(JSON.stringify(o));
const res = {};
for (const [k, b] of Object.entries(baked)) {
  if (typeof b === 'string') { console.log(k, b); continue; }
  let s = LB.gameSpecFull({ v: b.v, birth: 1, spec: b }).spec;
  const fits = [];
  for (let p = 0; p < (NP.FIT_PASSES || 3); p++) { const f = NP.stanceFit(s, null); if (!f) break; fits.push(f); s = clone(s); s.cage = Object.assign({}, s.cage, f); s = LB.gameSpecFull({ v: s.v, spec: s }).spec; }
  res[k] = s;
  console.log(k, 'gear', s.gear.type, 'fltKit', s.cage.fltKit, 'pitch', (s.prop || {}).pitch, 'fltDrop', s.cage.fltDrop, 'fits', JSON.stringify(fits));
}
fs.writeFileSync(OUT, JSON.stringify(res));
