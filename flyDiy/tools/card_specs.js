#!/usr/bin/env node
// card_specs.js (WS-464) - THE AEROPLANE EVERY PLANE FILE BECOMES, as one line a file: a sha1 of the spec the game flies (the
// page's own load chain, tools/_load_build.js), its mass and its structural certificate's key. Two trees that print the same
// lines fly the same fleet. For an A/B of any change to the file door, the join or the editor's rows. Read-only.
//
//   node tools/card_specs.js --out=a.txt            on one tree; copy this file into the other tree and run it there
//   node tools/card_specs.js --diff a.txt b.txt     -> "SPECS: SAME (n)" or every line that differs, exit 1
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const di = process.argv.indexOf('--diff');
if (di >= 0) {
  const [a, b] = process.argv.slice(di + 1, di + 3).map(f => new Map(fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => [l.split(' | ')[0], l])));
  const bad = [...new Set([...a.keys(), ...b.keys()])].filter(k => a.get(k) !== b.get(k));
  for (const k of bad) console.log('- ' + (a.get(k) || k + ' | not there') + '\n+ ' + (b.get(k) || k + ' | not there'));
  console.log(bad.length ? 'SPECS: ' + bad.length + ' DIFFER of ' + a.size : 'SPECS: SAME (' + a.size + ')');
  process.exit(bad.length || !a.size ? 1 : 0);
}
const C = require('./flight_core.js'), LB = require('./_load_build.js');
const OUT = (process.argv.find(x => x.startsWith('--out=')) || '').slice(6);
const L = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')), set = new Set();
for (const p of L.planes || []) if (typeof p.file === 'string' && !p.rides) set.add(p.file);
for (const k of Object.keys(LB.VALIDATED)) set.add(LB.VALIDATED[k].build);
const canon = v => (Array.isArray(v) ? '[' + v.map(canon).join() + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join() + '}' : JSON.stringify(v === undefined ? null : v));
const lines = [];
for (const f of set) {
  let l;
  try {
    const s = LB.gameSpecFull(JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'))).spec, sha = crypto.createHash('sha1').update(canon(s)).digest('hex').slice(0, 16);
    const def = C.buildGen(JSON.parse(JSON.stringify(s)));
    let key = '-'; try { key = crypto.createHash('sha1').update(String(C.genCertKey(def.spec || s))).digest('hex').slice(0, 12); } catch (e) { key = 'no key'; }
    l = f + ' | ' + sha + ' | ' + def.params.gen.mass.toFixed(6) + ' kg | ' + key;
  } catch (e) { l = f + ' | ERR ' + String(e && e.message || e).slice(0, 160); }
  lines.push(l); console.log(l);
}
if (OUT) fs.writeFileSync(OUT, lines.join('\n') + '\n');
